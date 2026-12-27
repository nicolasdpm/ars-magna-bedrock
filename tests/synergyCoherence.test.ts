import { describe, expect, it } from 'vitest';
import { HERMETIC_SYNERGIES } from '../src/domain/synergies.js';
import { getSpellById } from '../src/engine/combinatorialEngine.js';
import { createPlayerArcaneState, MAX_FOCUS } from '../src/engine/focusSystem.js';
import { DEFAULT_WORLD_CONFIG } from '../src/engine/worldConfig.js';
import { loadGrimoireState } from '../src/persistence/grimoireStorage.js';
import { executeSpell } from '../src/runtime/spellExecutor.js';
import { InMemoryPropertyStore, MockWorldPort } from './mockWorldPort.js';

describe('Ars Magna v3.0.1 — Semantic Coherence Gate (39 Synergies & Zero polarityOp Leak)', () => {
  it('aligns all 39 HERMETIC_SYNERGIES 1-to-1 with spell ptName and latinName', () => {
    expect(HERMETIC_SYNERGIES).toHaveLength(39);
    for (const syn of HERMETIC_SYNERGIES) {
      const spell = getSpellById(`IV:${syn.code}`);
      expect(spell, `Missing spell IV:${syn.code}`).not.toBeNull();
      expect(spell?.ptName, `ptName mismatch for ${syn.code}`).toBe(syn.ptTitle);
      expect(spell?.latinName, `latinName mismatch for ${syn.code}`).toBe(syn.latinTitle);
    }
  });

  it('never executes polarityOp on forward casts even in diagonios mode (EEE, EEF)', () => {
    const store = new InMemoryPropertyStore();
    const grimoire = loadGrimoireState(store);
    const arcane = createPlayerArcaneState();
    const port = new MockWorldPort();

    const eee = getSpellById('IV:EEE');
    const eef = getSpellById('IV:EEF');
    expect(eee).not.toBeNull();
    expect(eef).not.toBeNull();
    if (!eee || !eef) return;

    expect(eee.readingMode).toBe('diagonios');
    expect(eef.readingMode).toBe('diagonios');

    const timeBefore = port.timeOfDay;
    port.lightningCount = 0;
    executeSpell(eee, arcane, grimoire, store, port, {
      config: { ...DEFAULT_WORLD_CONFIG, allowPvP: true, allowTerrainModification: true },
    });
    expect(port.timeOfDay).toBe(timeBefore);
    expect(port.lightningCount).toBeGreaterThanOrEqual(1);

    arcane.focus = MAX_FOCUS;
    port.currentTick += 200;
    port.seedFurnace({ x: 0, y: 64, z: 4 }, { typeId: 'minecraft:raw_iron', amount: 8 });
    executeSpell(eef, arcane, grimoire, store, port);
    expect(port.timeOfDay).toBe(timeBefore);
    expect(port.furnaces.get('0,64,4')?.output).toEqual({
      typeId: 'minecraft:iron_ingot',
      amount: 8,
    });
  });

  it('executes exact promised behaviors for HBC, BCE, DEI, FEG, DFG, HHH, and BFK', () => {
    const store = new InMemoryPropertyStore();
    const grimoire = loadGrimoireState(store);
    const arcane = createPlayerArcaneState();
    const port = new MockWorldPort();

    // HBC — Machado das Florestas: fells natural oak tree with leaves, never blesses villagers
    const hbc = getSpellById('IV:HBC');
    expect(hbc?.primaryOp).toEqual({ kind: 'botany', variant: 'fell_tree_bfs' });
    port.entities = [];
    port.setSeedBlock({ x: 0, y: 64, z: 4 }, 'minecraft:oak_log');
    port.setSeedBlock({ x: 0, y: 65, z: 4 }, 'minecraft:oak_log');
    port.setSeedBlock({ x: 1, y: 65, z: 4 }, 'minecraft:oak_leaves');
    port.setSeedBlock({ x: -1, y: 65, z: 4 }, 'minecraft:oak_leaves');
    port.setSeedBlock({ x: 0, y: 65, z: 5 }, 'minecraft:oak_leaves');
    port.setSeedBlock({ x: 0, y: 65, z: 3 }, 'minecraft:oak_leaves');
    if (hbc) {
      const res = executeSpell(hbc, arcane, grimoire, store, port);
      expect(res.summary).not.toContain('Bênção cívica');
      expect(port.dropsSpawned).toContain('minecraft:oak_log');
    }

    // BCE — Asas do Anjo: vertical ascend + slow_falling + heal, never civic_villager_bless
    arcane.focus = MAX_FOCUS;
    port.currentTick += 200;
    port.playerEffects = [];
    const bce = getSpellById('IV:BCE');
    expect(bce?.primaryOp).toEqual({ kind: 'space_time', variant: 'vertical_ascend' });
    if (bce) {
      const res = executeSpell(bce, arcane, grimoire, store, port);
      expect(res.summary).not.toContain('Bênção cívica');
      expect(port.playerEffects.includes('slow_falling')).toBe(true);
    }

    // DEI — Athanor Ferreiro: vein mines & drops iron ingot
    arcane.focus = MAX_FOCUS;
    port.currentTick += 200;
    port.dropsSpawned = [];
    const dei = getSpellById('IV:DEI');
    expect(dei?.primaryOp).toEqual({ kind: 'alchemy', variant: 'vein_mine_smelt' });
    if (dei) {
      executeSpell(dei, arcane, grimoire, store, port);
      expect(port.dropsSpawned).toContain('minecraft:iron_ingot');
    }

    // FEG — Alquimia do Cobre e Concreto: oxidizes copper & hardens concrete
    arcane.focus = MAX_FOCUS;
    port.currentTick += 200;
    port.setSeedBlock({ x: 0, y: 64, z: 4 }, 'minecraft:copper_block');
    port.setSeedBlock({ x: 1, y: 64, z: 4 }, 'minecraft:white_concrete_powder');
    const feg = getSpellById('IV:FEG');
    expect(feg?.primaryOp).toEqual({ kind: 'alchemy', variant: 'copper_oxidize' });
    if (feg) {
      executeSpell(feg, arcane, grimoire, store, port);
      expect(port.getBlock({ x: 0, y: 64, z: 4 })?.typeId).toBe('minecraft:weathered_copper');
      expect(port.getBlock({ x: 1, y: 64, z: 4 })?.typeId).toBe('minecraft:white_concrete');
    }

    // DFG — Gelo Eterno: freezes water & solidifies lava
    arcane.focus = MAX_FOCUS;
    port.currentTick += 200;
    port.setSeedBlock({ x: 0, y: 63, z: 4 }, 'minecraft:water');
    port.setSeedBlock({ x: 1, y: 63, z: 4 }, 'minecraft:lava');
    const dfg = getSpellById('IV:DFG');
    if (dfg) {
      executeSpell(dfg, arcane, grimoire, store, port);
      expect(port.getBlock({ x: 0, y: 63, z: 4 })?.typeId).toBe('minecraft:packed_ice');
      expect(port.getBlock({ x: 1, y: 63, z: 4 })?.typeId).toBe('minecraft:obsidian');
    }

    // HHH — Grande Viriditas: ripens wheat to 7, then harvests & replants at growth 0
    arcane.focus = MAX_FOCUS;
    port.currentTick += 200;
    port.dropsSpawned = [];
    port.setSeedBlock({ x: 0, y: 64, z: 5 }, 'minecraft:wheat', 1);
    const hhh = getSpellById('IV:HHH');
    if (hhh) {
      executeSpell(hhh, arcane, grimoire, store, port);
      expect(port.dropsSpawned).toContain('minecraft:wheat');
      expect(port.getBlock({ x: 0, y: 64, z: 5 })?.growth).toBe(0);
    }

    // BFK — Selo da Luz: places temporary glowstone beacon
    arcane.focus = MAX_FOCUS;
    port.currentTick += 200;
    port.setSeedBlock({ x: 0, y: 66, z: 0 }, 'minecraft:air');
    const bfk = getSpellById('IV:BFK');
    if (bfk) {
      executeSpell(bfk, arcane, grimoire, store, port);
      const placed = port.getBlock({ x: 0, y: 66, z: 0 })?.typeId;
      expect(placed === 'minecraft:glowstone' || placed === 'minecraft:light_block_15').toBe(true);
    }
  });
});
