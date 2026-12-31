import { describe, expect, it } from 'vitest';
import type { Being } from '../src/domain/arcana.js';
import type { WorldConfig } from '../src/domain/types.js';
import { getSpellById } from '../src/engine/combinatorialEngine.js';
import { createPlayerArcaneState, MAX_FOCUS } from '../src/engine/focusSystem.js';
import { DEFAULT_WORLD_CONFIG } from '../src/engine/worldConfig.js';
import { loadGrimoireState } from '../src/persistence/grimoireStorage.js';
import { ArcanaContext } from '../src/runtime/arcana/arcanaContext.js';
import { WardBook } from '../src/runtime/arcana/wardBook.js';
import { executeSpell } from '../src/runtime/spellExecutor.js';
import { InMemoryPropertyStore, MockWorldPort } from './mockWorldPort.js';

function caster(port: MockWorldPort, config: Partial<WorldConfig> = {}) {
  const store = new InMemoryPropertyStore();
  const state = createPlayerArcaneState();
  const grimoire = loadGrimoireState(store);
  const book = new WardBook();
  port.openAir = true;
  return {
    state,
    book,
    cast(id: string) {
      const spell = getSpellById(id);
      if (!spell) throw new Error(`Missing ${id}`);
      port.currentTick += 20;
      return executeSpell(spell, state, grimoire, store, port, {
        config: { ...DEFAULT_WORLD_CONFIG, ...config },
        book,
      });
    },
  };
}

function aimedAt(typeId: string, families: readonly string[]): Being {
  return {
    id: 'aimed',
    typeId,
    location: { x: 0, y: 64, z: 6 },
    isPlayer: typeId === 'minecraft:player',
    isHostile: families.includes('monster'),
    isUndead: false,
    isItem: false,
    health: { current: 20, max: 20 },
    typeFamilies: families,
  };
}

describe('Spells obey the rules of the world', () => {
  it.each([
    ['minecraft:player', ['player'], false, false],
    ['minecraft:player', ['player'], true, true],
    ['minecraft:cow', ['cow'], false, true],
  ])(
    'changing places with %s (%s) while allowPvP=%s works: %s',
    (typeId, families, allowPvP, swaps) => {
      const port = new MockWorldPort();
      port.entities = [aimedAt(typeId, families)];
      caster(port, { allowPvP }).cast('III:GI:F');
      expect(port.teleportedEntities.includes('aimed')).toBe(swaps);
    },
  );

  it.each([
    [false, false],
    [true, true],
  ])('another player is wounded only when allowPvP=%s', (allowPvP, wounded) => {
    const port = new MockWorldPort();
    port.blocks.clear();
    port.entities = [aimedAt('minecraft:player', ['player'])];
    caster(port, { allowPvP }).cast('IV:EEE');
    expect(port.damagedEntities.includes('aimed')).toBe(wounded);
    expect(port.damagedEntities).not.toContain(port.getPlayerId());
  });

  it('never wounds villagers', () => {
    const port = new MockWorldPort();
    port.entities = [aimedAt('minecraft:villager_v2', ['villager'])];
    caster(port, { allowPvP: true }).cast('IV:EEE');
    expect(port.damagedEntities).toEqual([]);
  });

  it('changes no block when the world forbids it', () => {
    for (const allowed of [false, true]) {
      const port = new MockWorldPort();
      port.setSeedBlock({ x: 0, y: 64, z: 4 }, 'minecraft:oak_sapling');
      for (let y = 65; y < 72; y += 1) port.setSeedBlock({ x: 0, y, z: 4 }, 'minecraft:air');
      port.raycastBlock = () => port.getBlock({ x: 0, y: 64, z: 4 });
      port.entities = [];
      caster(port, { allowTerrainModification: allowed }).cast('IV:GEH');
      expect(port.getBlock({ x: 0, y: 64, z: 4 })?.typeId).toBe(
        allowed ? 'minecraft:oak_log' : 'minecraft:oak_sapling',
      );
    }
  });

  it('speeds up furnaces only when the world allows it', () => {
    for (const allowed of [false, true]) {
      const port = new MockWorldPort();
      port.seedFurnace({ x: 0, y: 64, z: 4 }, { typeId: 'minecraft:raw_iron', amount: 8 });
      caster(port, { allowFurnaceAcceleration: allowed }).cast('IV:EEF');
      expect(port.furnaces.get('0,64,4')?.output?.amount ?? 0).toBe(allowed ? 8 : 0);
    }
  });

  it('gives mana and waiting time back when there was nothing to act on', () => {
    const port = new MockWorldPort();
    port.entities = [];
    port.raycastEntity = () => null;
    const { cast, state } = caster(port);
    const res = cast('III:CE:F');
    expect(res.fizzled).toBe(true);
    expect(state.focus).toBe(MAX_FOCUS);
    expect(state.cooldowns.size).toBe(0);
  });

  it('blocks sneaking player shoves, player-targeted provoke, iron door toggling, and post-mutation fail refunds', () => {
    const spell = getSpellById('A:B');
    if (!spell) throw new Error('Missing A:B');
    const store = new InMemoryPropertyStore();
    const port = new MockWorldPort();
    const arcane = createPlayerArcaneState();
    arcane.focus = 60;
    arcane.cooldowns.set(spell.id, 999);
    const book = new WardBook();
    const ctx = new ArcanaContext({
      spec: spell,
      inverted: false,
      mods: { power: 1, rangeBonus: 0, radiusBonus: 0, durationMult: 1 },
      port,
      book,
      config: { ...DEFAULT_WORLD_CONFIG, allowPvP: false, allowTerrainModification: true },
      arcane,
      maxMana: 100,
      manaSpent: 20,
      grimoire: loadGrimoireState(store),
      store,
    });
    const sneakingOtherPlayer: Being = {
      id: 'other_p',
      typeId: 'minecraft:player',
      location: { x: 2, y: 64, z: 2 },
      isPlayer: true,
      isHostile: false,
      isUndead: false,
      isItem: false,
      sneaking: true,
      typeFamilies: ['player'],
    };
    expect(ctx.move(sneakingOtherPlayer, { x: 9, y: 64, z: 9 })).toBe(false);
    expect(port.teleportedEntities).toEqual([]);

    const wolf: Being = {
      id: 'wolf_1',
      typeId: 'minecraft:wolf',
      location: { x: 0, y: 64, z: 2 },
      isPlayer: false,
      isHostile: false,
      isUndead: false,
      isItem: false,
      isTamed: true,
      typeFamilies: ['wolf'],
    };
    ctx.provoke(wolf, sneakingOtherPlayer);
    expect(ctx.tally.entities).toBe(0);

    port.setSeedBlock({ x: 3, y: 64, z: 3 }, 'minecraft:iron_door');
    expect(ctx.setState({ x: 3, y: 64, z: 3 }, 'open_bit', true)).toBe(false);

    // fail() after a mutation must end timers and must NOT refund mana
    ctx.every(5, 3, () => undefined);
    ctx.tally.blocks = 1;
    ctx.fail('tarde demais');
    expect(ctx.live.over).toBe(true);
    expect(arcane.focus).toBe(60);
    expect(arcane.cooldowns.get(spell.id)).toBe(999);

    // Dynamic shoot() PvP guard catches players even when tick-0 aim was null
    const launched: string[] = [];
    const shootPort = new MockWorldPort();
    shootPort.raycastEntity = () => null;
    shootPort.entities = [{ ...sneakingOtherPlayer, location: { x: 0, y: 64, z: 8 } }];
    shootPort.launch = (typeId) => {
      launched.push(typeId);
    };
    const shootCtx = new ArcanaContext({
      spec: spell,
      inverted: false,
      mods: { power: 1, rangeBonus: 0, radiusBonus: 0, durationMult: 1 },
      port: shootPort,
      book: new WardBook(),
      config: { ...DEFAULT_WORLD_CONFIG, allowPvP: false },
      arcane: createPlayerArcaneState(),
      maxMana: 100,
      manaSpent: 10,
      grimoire: loadGrimoireState(store),
      store,
    });
    expect(shootCtx.aim).toBeNull();
    shootCtx.shoot('arrow', { x: 0, y: 65, z: 0 }, { x: 0, y: 0, z: 2 });
    expect(launched).toEqual([]);
    // Firing perpendicular away from the player is still allowed
    shootCtx.shoot('arrow', { x: 0, y: 65, z: 0 }, { x: 2, y: 0, z: 0 });
    expect(launched).toEqual(['minecraft:arrow']);
  });
});
