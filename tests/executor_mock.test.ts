import { describe, expect, it } from 'vitest';
import { getAllSpells, getSpellById } from '../src/engine/combinatorialEngine.js';
import { createPlayerArcaneState, MAX_FOCUS } from '../src/engine/focusSystem.js';
import { DEFAULT_HUD_PREFS, DEFAULT_WORLD_CONFIG } from '../src/engine/worldConfig.js';
import { countDiscovered, loadGrimoireState } from '../src/persistence/grimoireStorage.js';
import { inspectWithEpistemicLens } from '../src/runtime/epistemicLens.js';
import { PlayerHudQueue } from '../src/runtime/hudBridge.js';
import { executeSpell } from '../src/runtime/spellExecutor.js';
import { InMemoryPropertyStore, MockWorldPort } from './mockWorldPort.js';

describe('Spell Executor v3.0 & Epistemic Lens ', () => {
  it('executes all 819 spells safely, protects critical blocks, emits 1-2 GPU particles and 2-layer audio', {
    timeout: 15_000,
  }, () => {
    const store = new InMemoryPropertyStore();
    const grimoire = loadGrimoireState(store);
    const arcane = createPlayerArcaneState();
    const port = new MockWorldPort();

    const allSpells = getAllSpells();
    expect(allSpells).toHaveLength(819);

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
      expect(result.summary).not.toContain('A câmara não se abriu.');
      expect(result.particlesSpawned).toBeGreaterThanOrEqual(1);
      expect(result.particlesSpawned).toBeLessThanOrEqual(2);
      expect(port.spawnedParticles).toHaveLength(result.particlesSpawned);
      expect(port.sounds.length).toBeGreaterThanOrEqual(2); // 2-layer harmonic audio + optional musical note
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
        expect(p0.vars.glyph_u).toBeLessThanOrEqual(15 / 16);
      }
    }

    expect(countDiscovered(grimoire.discovered)).toBe(819);
  });

  it('applies offhand catalyst cost discount, elemental Contrarietas, and omits redundant mana text in JSON UI mode', () => {
    const store = new InMemoryPropertyStore();
    const grimoire = loadGrimoireState(store);
    const arcane = createPlayerArcaneState();
    const port = new MockWorldPort();
    const hudQueue = new PlayerHudQueue();

    const spell = getSpellById('IV:EBC'); // Desafio ao Capitão (Ignis)
    expect(spell).not.toBeNull();
    if (!spell) return;

    // Without catalyst
    const rBase = executeSpell(spell, arcane, grimoire, store, port, { hudQueue });
    expect(rBase.castOk).toBe(true);

    // With Feather (-20% cost)
    arcane.focus = MAX_FOCUS;
    port.currentTick += 700;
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

  it('strikes the enemies along the whole ray, not only the aimed one', () => {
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
    port.blocks.clear();
    port.openAir = true;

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
});
