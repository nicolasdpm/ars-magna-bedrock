import { describe, expect, it } from 'vitest';
import { getAllSpells, getSpellById } from '../src/engine/combinatorialEngine.js';
import { createPlayerArcaneState, MAX_FOCUS } from '../src/engine/focusSystem.js';
import { countDiscovered, loadGrimoireState } from '../src/persistence/grimoireStorage.js';
import { inspectWithEpistemicLens } from '../src/runtime/epistemicLens.js';
import { executeSpell } from '../src/runtime/spellExecutor.js';
import { InMemoryPropertyStore, MockWorldPort } from './mockWorldPort.js';

describe('Spell Executor & Epistemic Lens (810/810 mock execution)', () => {
  it('executes all 810 spells without exceptions, protects critical blocks, and emits 1-2 GPU particles', () => {
    const store = new InMemoryPropertyStore();
    const grimoire = loadGrimoireState(store);
    const arcane = createPlayerArcaneState();
    const port = new MockWorldPort();

    const allSpells = getAllSpells();
    expect(allSpells).toHaveLength(810);

    for (const spell of allSpells) {
      port.seedDefaultWorld();
      port.spawnedParticles = [];
      port.protectedBlockMutations = 0;
      arcane.focus = MAX_FOCUS;
      port.currentTick += 200;

      const result = executeSpell(spell, arcane, grimoire, store, port);
      expect(result.castOk).toBe(true);
      expect(result.particlesSpawned).toBeGreaterThanOrEqual(1);
      expect(result.particlesSpawned).toBeLessThanOrEqual(2);
      expect(port.spawnedParticles).toHaveLength(result.particlesSpawned);
      expect(port.protectedBlockMutations).toBe(0);

      // Verify critical protected blocks remain intact
      expect(port.getBlock({ x: -1, y: 64, z: 4 })?.typeId).toBe('minecraft:bedrock');
      expect(port.getBlock({ x: -2, y: 64, z: 4 })?.typeId).toBe('minecraft:chest');

      // Validate MolangVariableMap values are finite and bounded
      const p0 = port.spawnedParticles[0];
      expect(p0).toBeDefined();
      if (p0) {
        expect(p0.vars.custom_color).toBe(1);
        for (const val of Object.values(p0.vars)) {
          expect(Number.isFinite(val)).toBe(true);
        }
        expect(p0.vars.r).toBeGreaterThanOrEqual(0);
        expect(p0.vars.r).toBeLessThanOrEqual(1);
        expect(p0.vars.arms).toBeGreaterThanOrEqual(3);
        expect(p0.vars.arms).toBeLessThanOrEqual(9);
      }
    }

    // All 810 spells must now be persisted as discovered in the bitset
    expect(countDiscovered(grimoire.discovered)).toBe(810);
  });

  it('enforces Focus cost, cooldowns, and Epizeucticon chaining (-35% cost, +25% power)', () => {
    const store = new InMemoryPropertyStore();
    const grimoire = loadGrimoireState(store);
    const arcane = createPlayerArcaneState();
    const port = new MockWorldPort();

    const first = getSpellById('IV:BCE');
    const chained = getSpellById('IV:CDE'); // Starts with C (next after B!)
    expect(first).not.toBeNull();
    expect(chained).not.toBeNull();
    if (!first || !chained) return;

    const r1 = executeSpell(first, arcane, grimoire, store, port);
    expect(r1.castOk).toBe(true);
    expect(r1.epizeucticonTriggered).toBe(false);

    // Immediate re-cast of same spell hits cooldown
    const rCooldown = executeSpell(first, arcane, grimoire, store, port);
    expect(rCooldown.castOk).toBe(false);
    expect(rCooldown.reason).toBe('on_cooldown');

    // Chain next Abacus letter within 8s (160 ticks)
    port.currentTick += 20;
    const rChain = executeSpell(chained, arcane, grimoire, store, port);
    expect(rChain.castOk).toBe(true);
    expect(rChain.epizeucticonTriggered).toBe(true);
    expect(rChain.evaluation.effectivePowerMult).toBe(1.25);

    // Insufficient Focus check
    arcane.focus = 1;
    port.currentTick += 300;
    const rLow = executeSpell(first, arcane, grimoire, store, port);
    expect(rLow.castOk).toBe(false);
    expect(rLow.reason).toBe('insufficient_focus');
  });

  it('executes key Hermetic Synergy behaviors (DEI auto-smelt, EEE triple lightning, DFG ice, HHH crops, BFK light)', () => {
    const store = new InMemoryPropertyStore();
    const grimoire = loadGrimoireState(store);
    const arcane = createPlayerArcaneState();
    const port = new MockWorldPort();

    const dei = getSpellById('IV:DEI');
    const eee = getSpellById('IV:EEE');
    const dfg = getSpellById('IV:DFG');
    const hhh = getSpellById('IV:HHH');
    const bfk = getSpellById('IV:BFK');
    expect(dei && eee && dfg && hhh && bfk).toBeTruthy();
    if (!dei || !eee || !dfg || !hhh || !bfk) return;

    executeSpell(dei, arcane, grimoire, store, port);
    expect(port.dropsSpawned).toContain('minecraft:iron_ingot');

    arcane.focus = MAX_FOCUS;
    port.currentTick += 200;
    port.lightningCount = 0;
    executeSpell(eee, arcane, grimoire, store, port);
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
  });

  it('hits enemies along the entire mid-segment of kircher_beam', () => {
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
    expect(beamSpell?.delivery).toBe('kircher_beam');
    if (!beamSpell) return;
    executeSpell(beamSpell, arcane, grimoire, store, port);
    expect(port.damagedEntities).toContain('ent_mid_beam');
  });

  it('advances Epistemic Lens tier progressively across distinct inspections', () => {
    const store = new InMemoryPropertyStore();
    const grimoire = loadGrimoireState(store);
    const port = new MockWorldPort();

    const rep1 = inspectWithEpistemicLens(grimoire, store, port);
    expect(rep1.targetKind).toBe('entity');
    expect(rep1.tierUsed).toBe(1);

    // Inspect a second distinct entity type -> advances to tier 2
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
});
