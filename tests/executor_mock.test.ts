import { describe, expect, it } from 'vitest';
import { getAllSpells, getSpellById } from '../src/engine/combinatorialEngine.js';
import { createPlayerArcaneState, MAX_FOCUS } from '../src/engine/focusSystem.js';
import { DEFAULT_HUD_PREFS, DEFAULT_WORLD_CONFIG } from '../src/engine/worldConfig.js';
import { countDiscovered, loadGrimoireState } from '../src/persistence/grimoireStorage.js';
import { inspectWithEpistemicLens } from '../src/runtime/epistemicLens.js';
import { PlayerHudQueue } from '../src/runtime/hudBridge.js';
import { executeSpell } from '../src/runtime/spellExecutor.js';
import { InMemoryPropertyStore, MockWorldPort } from './mockWorldPort.js';

describe('Spell Executor v2.0 & Epistemic Lens (810/810 mock execution)', () => {
  it('executes all 810 spells safely, protects critical blocks, emits 1-2 GPU particles and 2-layer audio', () => {
    const store = new InMemoryPropertyStore();
    const grimoire = loadGrimoireState(store);
    const arcane = createPlayerArcaneState();
    const port = new MockWorldPort();

    const allSpells = getAllSpells();
    expect(allSpells).toHaveLength(810);

    for (const spell of allSpells) {
      port.seedDefaultWorld();
      port.spawnedParticles = [];
      port.sounds = [];
      port.protectedBlockMutations = 0;
      arcane.focus = MAX_FOCUS;
      port.currentTick += 200;

      const result = executeSpell(spell, arcane, grimoire, store, port, {
        config: DEFAULT_WORLD_CONFIG,
        hudPrefs: DEFAULT_HUD_PREFS,
      });
      expect(result.castOk).toBe(true);
      expect(result.particlesSpawned).toBeGreaterThanOrEqual(1);
      expect(result.particlesSpawned).toBeLessThanOrEqual(2);
      expect(port.spawnedParticles).toHaveLength(result.particlesSpawned);
      expect(port.sounds.length).toBe(2); // 2-layer harmonic audio
      expect(port.protectedBlockMutations).toBe(0);

      expect(port.getBlock({ x: -1, y: 64, z: 4 })?.typeId).toBe('minecraft:bedrock');
      expect(port.getBlock({ x: -2, y: 64, z: 4 })?.typeId).toBe('minecraft:chest');

      const p0 = port.spawnedParticles[0];
      expect(p0).toBeDefined();
      if (p0) {
        expect(p0.vars.custom_color).toBe(1);
        for (const val of Object.values(p0.vars)) {
          expect(Number.isFinite(val)).toBe(true);
        }
        expect(p0.vars.glyph_u).toBeGreaterThanOrEqual(0);
        expect(p0.vars.glyph_u).toBeLessThanOrEqual(0.5);
      }
    }

    expect(countDiscovered(grimoire.discovered)).toBe(810);
  });

  it('applies offhand catalyst cost discount, elemental Contrarietas, and omits redundant mana text in JSON UI mode', () => {
    const store = new InMemoryPropertyStore();
    const grimoire = loadGrimoireState(store);
    const arcane = createPlayerArcaneState();
    const port = new MockWorldPort();
    const hudQueue = new PlayerHudQueue();

    const spell = getSpellById('IV:EBC'); // Storm Strike (Ignis)
    expect(spell).not.toBeNull();
    if (!spell) return;

    // Without catalyst
    const rBase = executeSpell(spell, arcane, grimoire, store, port, { hudQueue });
    expect(rBase.castOk).toBe(true);

    // With Feather (-20% cost)
    arcane.focus = MAX_FOCUS;
    port.currentTick += 200;
    port.offhandItem = { typeId: 'minecraft:feather', amount: 1 };
    const rCat = executeSpell(spell, arcane, grimoire, store, port, { hudQueue });
    expect(rCat.castOk).toBe(true);
    expect(rCat.catalystUsed).toBe('Pena');
    expect(rCat.evaluation.effectiveCost).toBeLessThan(rBase.evaluation.effectiveCost);

    // ActionBar must not contain "Foco " / "Mana " when hudStyle=json_ui
    const lastBar = port.actionBars.at(-1) ?? '';
    expect(lastBar).not.toContain('Foco');
    expect(lastBar).not.toContain('Mana');
  });

  it('executes key Hermetic Synergy behaviors (DEI, EEE, DFG, HHH, BFK, EEF)', () => {
    const store = new InMemoryPropertyStore();
    const grimoire = loadGrimoireState(store);
    const arcane = createPlayerArcaneState();
    const port = new MockWorldPort();

    const dei = getSpellById('IV:DEI');
    const eee = getSpellById('IV:EEE');
    const dfg = getSpellById('IV:DFG');
    const hhh = getSpellById('IV:HHH');
    const bfk = getSpellById('IV:BFK');
    const eef = getSpellById('IV:EEF');
    if (!dei || !eee || !dfg || !hhh || !bfk || !eef) throw new Error('Missing synergy spell');

    executeSpell(dei, arcane, grimoire, store, port);
    expect(port.dropsSpawned).toContain('minecraft:iron_ingot');

    arcane.focus = MAX_FOCUS;
    port.currentTick += 200;
    port.lightningCount = 0;
    // Physical lightning only spawns when both allowTerrainModification and allowPvP are true
    executeSpell(eee, arcane, grimoire, store, port, {
      config: { ...DEFAULT_WORLD_CONFIG, allowPvP: false },
    });
    expect(port.lightningCount).toBe(0);
    arcane.focus = MAX_FOCUS;
    port.currentTick += 200;
    executeSpell(eee, arcane, grimoire, store, port, {
      config: { ...DEFAULT_WORLD_CONFIG, allowPvP: true, allowTerrainModification: true },
    });
    expect(port.lightningCount).toBe(3);

    arcane.focus = MAX_FOCUS;
    port.currentTick += 200;
    port.setSeedBlock({ x: 0, y: 63, z: 4 }, 'minecraft:water');
    port.setSeedBlock({ x: 1, y: 63, z: 4 }, 'minecraft:lava');
    executeSpell(dfg, arcane, grimoire, store, port);
    expect(port.getBlock({ x: 0, y: 63, z: 4 })?.typeId).toBe('minecraft:packed_ice');
    expect(port.getBlock({ x: 1, y: 63, z: 4 })?.typeId).toBe('minecraft:obsidian');

    arcane.focus = MAX_FOCUS;
    port.currentTick += 200;
    port.setSeedBlock({ x: 0, y: 64, z: 5 }, 'minecraft:wheat', 1);
    executeSpell(hhh, arcane, grimoire, store, port);
    expect(port.getBlock({ x: 0, y: 64, z: 5 })?.growth).toBe(7);

    arcane.focus = MAX_FOCUS;
    port.currentTick += 200;
    port.setSeedBlock({ x: 0, y: 66, z: 0 }, 'minecraft:air');
    const bfkRes = executeSpell(bfk, arcane, grimoire, store, port);
    expect(bfkRes.summary).toBe('Luz temporária (20s)');
    expect(port.getBlock({ x: 0, y: 66, z: 0 })?.typeId).toBe('minecraft:glowstone');

    arcane.focus = MAX_FOCUS;
    port.currentTick += 200;
    port.seedFurnace({ x: 0, y: 64, z: 4 }, { typeId: 'minecraft:raw_iron', amount: 12 });
    const eefRes = executeSpell(eef, arcane, grimoire, store, port);
    expect(eefRes.summary).toContain('12 itens');
    expect(port.furnaces.get('0,64,4')?.output).toEqual({
      typeId: 'minecraft:iron_ingot',
      amount: 12,
    });
  });

  it('hits enemies along the full mid-segment of kircher_beam', () => {
    const store = new InMemoryPropertyStore();
    const grimoire = loadGrimoireState(store);
    const arcane = createPlayerArcaneState();
    const port = new MockWorldPort();
    port.entities = [
      {
        id: 'ent_mid_beam',
        typeId: 'minecraft:zombie',
        location: { x: 0, y: 64, z: 4 },
        isPlayer: false,
        isHostile: true,
        isUndead: true,
        isItem: false,
        health: { current: 20, max: 20 },
        typeFamilies: ['monster', 'undead', 'zombie'],
      },
    ];
    port.raycastEntity = () => null;
    port.raycastBlock = () => null;

    const beamSpell = getSpellById('IV:EEE');
    if (!beamSpell) throw new Error('Missing IV:EEE');
    executeSpell(beamSpell, arcane, grimoire, store, port);
    expect(port.damagedEntities).toContain('ent_mid_beam');
  });

  it('advances Epistemic Lens tier and pushes floating JSON UI card packets', () => {
    const store = new InMemoryPropertyStore();
    const grimoire = loadGrimoireState(store);
    const port = new MockWorldPort();
    const hudQueue = new PlayerHudQueue();

    const rep1 = inspectWithEpistemicLens(grimoire, store, port, undefined, {
      hudQueue,
      hudPrefs: DEFAULT_HUD_PREFS,
    });
    expect(rep1.targetKind).toBe('entity');
    expect(rep1.tierUsed).toBe(1);
    expect(rep1.cardTitle).toContain('Zumbi');
    expect(rep1.scala?.rung).toBe('K');

    hudQueue.tick(port.currentTick, DEFAULT_HUD_PREFS, port);
    expect(port.titles.some((t) => t.startsWith('ars_m:'))).toBe(true);
    expect(port.subtitles.some((s) => s.startsWith('ars_l:SHOW'))).toBe(true);
    expect(port.titles.some((t) => t.includes('ars_l:'))).toBe(false);

    port.entities = [
      {
        id: 'ent_skeleton',
        typeId: 'minecraft:skeleton',
        location: { x: 0, y: 64, z: 4 },
        isPlayer: false,
        isHostile: true,
        isUndead: true,
        isItem: false,
        health: { current: 20, max: 20 },
        typeFamilies: ['monster', 'undead', 'skeleton'],
      },
    ];
    const rep2 = inspectWithEpistemicLens(grimoire, store, port);
    expect(rep2.tierUsed).toBe(2);
    expect(rep2.advancedTier).toBe(true);
  });

  it('enforces allowTerrainModification=false on temp glowstone and allowPvP=true on AoE/beam targets', () => {
    const store = new InMemoryPropertyStore();
    const grimoire = loadGrimoireState(store);
    const arcane = createPlayerArcaneState();
    const port = new MockWorldPort();
    port.setSeedBlock({ x: 0, y: 66, z: 0 }, 'minecraft:air');

    const bfk = getSpellById('IV:BFK');
    if (!bfk) throw new Error('Missing IV:BFK');
    executeSpell(bfk, arcane, grimoire, store, port, {
      config: { ...DEFAULT_WORLD_CONFIG, allowTerrainModification: false },
    });
    expect(port.getBlock({ x: 0, y: 66, z: 0 })?.typeId).toBe('minecraft:air');

    // PvP target inclusion in kircher_beam when allowPvP=true (caster excluded!)
    arcane.focus = MAX_FOCUS;
    port.currentTick += 200;
    port.damagedEntities = [];
    port.entities = [
      {
        id: 'player_mock_1', // caster
        typeId: 'minecraft:player',
        location: { x: 0, y: 64, z: 2 },
        isPlayer: true,
        isHostile: false,
        isUndead: false,
        isItem: false,
        health: { current: 20, max: 20 },
        typeFamilies: ['player'],
      },
      {
        id: 'player_rival_2',
        typeId: 'minecraft:player',
        location: { x: 0, y: 64, z: 5 },
        isPlayer: true,
        isHostile: false,
        isUndead: false,
        isItem: false,
        health: { current: 20, max: 20 },
        typeFamilies: ['player'],
      },
    ];
    port.raycastEntity = () => null;
    port.raycastBlock = () => null;
    const eee = getSpellById('IV:EEE');
    if (!eee) throw new Error('Missing IV:EEE');
    executeSpell(eee, arcane, grimoire, store, port, {
      config: { ...DEFAULT_WORLD_CONFIG, allowPvP: true },
    });
    expect(port.damagedEntities).toContain('player_rival_2');
    expect(port.damagedEntities).not.toContain('player_mock_1');
  });
});
