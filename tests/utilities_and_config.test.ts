import { describe, expect, it } from 'vitest';
import { getSpellById, parseSpellCode } from '../src/engine/combinatorialEngine.js';
import {
  createPlayerArcaneState,
  evaluateCast,
  getMaxFocus,
  markPlayerDamaged,
  regenerateFocus,
} from '../src/engine/focusSystem.js';
import { DEFAULT_HUD_PREFS, DEFAULT_WORLD_CONFIG } from '../src/engine/worldConfig.js';
import {
  loadGrimoireState,
  loadPlayerHudPrefs,
  loadWorldConfig,
  savePlayerHudPrefs,
  saveWorldConfig,
} from '../src/persistence/grimoireStorage.js';
import { inspectWithEpistemicLens } from '../src/runtime/epistemicLens.js';
import {
  formatLensPayload,
  formatManaTokens,
  HUD_LENS_HIDE,
  HUD_MANA_HIDE,
  HUD_MANA_SHOW,
  PlayerHudQueue,
  shouldShowManaBar,
} from '../src/runtime/hudBridge.js';
import {
  accelerateFurnacesInArea,
  applyCopperAndConcreteAlchemy,
  applyHarmonicRedstonePulse,
  applyOffhandItemAlchemy,
  applyPastoralCare,
  buildBridgeFromOffhand,
  fellNaturalTreeBFS,
  harvestAndReplantCrops,
  veinMineBFS,
} from '../src/runtime/worldUtilities.js';
import { InMemoryPropertyStore, MockWorldPort } from './mockWorldPort.js';

describe('Commercial v2.0 World Utilities, Config & Native HUD Bridge', () => {
  it('protects wooden houses (<4 leaves) and safely fells + replants natural trees (>=4 leaves)', () => {
    const port = new MockWorldPort();
    // Wooden house beam: 3 logs, ZERO leaves
    port.setSeedBlock({ x: 5, y: 64, z: 5 }, 'minecraft:oak_log');
    port.setSeedBlock({ x: 5, y: 65, z: 5 }, 'minecraft:oak_log');
    port.setSeedBlock({ x: 5, y: 66, z: 5 }, 'minecraft:oak_log');

    const houseAttempt = fellNaturalTreeBFS(
      { x: 5, y: 64, z: 5 },
      DEFAULT_WORLD_CONFIG,
      port,
      true,
    );
    expect(houseAttempt.blockedReason).toBe('missing_leaves');
    expect(houseAttempt.felled).toBe(0);
    expect(port.getBlock({ x: 5, y: 64, z: 5 })?.typeId).toBe('minecraft:oak_log');

    // Player-placed persistent leaves touching logs must NOT count as natural tree canopy
    port.setSeedBlock({ x: 15, y: 64, z: 15 }, 'minecraft:oak_log');
    port.setSeedBlock({ x: 15, y: 65, z: 15 }, 'minecraft:oak_log');
    port.blocks.set('16,65,15', {
      typeId: 'minecraft:oak_leaves',
      location: { x: 16, y: 65, z: 15 },
      isPersistent: true,
    });
    port.blocks.set('14,65,15', {
      typeId: 'minecraft:oak_leaves',
      location: { x: 14, y: 65, z: 15 },
      isPersistent: true,
    });
    port.blocks.set('15,65,16', {
      typeId: 'minecraft:oak_leaves',
      location: { x: 15, y: 65, z: 16 },
      isPersistent: true,
    });
    port.blocks.set('15,66,15', {
      typeId: 'minecraft:oak_leaves',
      location: { x: 15, y: 66, z: 15 },
      isPersistent: true,
    });
    const decoAttempt = fellNaturalTreeBFS(
      { x: 15, y: 64, z: 15 },
      DEFAULT_WORLD_CONFIG,
      port,
      true,
    );
    expect(decoAttempt.blockedReason).toBe('missing_leaves');

    // Natural tree: soil + 3 logs + 4 leaves
    port.setSeedBlock({ x: 10, y: 63, z: 10 }, 'minecraft:grass_block');
    port.setSeedBlock({ x: 10, y: 64, z: 10 }, 'minecraft:oak_log');
    port.setSeedBlock({ x: 10, y: 65, z: 10 }, 'minecraft:oak_log');
    port.setSeedBlock({ x: 10, y: 66, z: 10 }, 'minecraft:oak_log');
    port.setSeedBlock({ x: 11, y: 66, z: 10 }, 'minecraft:oak_leaves');
    port.setSeedBlock({ x: 9, y: 66, z: 10 }, 'minecraft:oak_leaves');
    port.setSeedBlock({ x: 10, y: 66, z: 11 }, 'minecraft:oak_leaves');
    port.setSeedBlock({ x: 10, y: 67, z: 10 }, 'minecraft:oak_leaves');

    const treeAttempt = fellNaturalTreeBFS(
      { x: 10, y: 64, z: 10 },
      DEFAULT_WORLD_CONFIG,
      port,
      true,
    );
    expect(treeAttempt.blockedReason).toBeNull();
    expect(treeAttempt.felled).toBe(3);
    expect(treeAttempt.replanted).toBe(true);
    expect(port.getBlock({ x: 10, y: 64, z: 10 })?.typeId).toBe('minecraft:oak_sapling');
  });

  it('accelerates furnaces, respects config toggle, vein-mines, harvests+replants, and transforms copper/concrete/items', () => {
    const port = new MockWorldPort();
    port.seedFurnace({ x: 1, y: 64, z: 1 }, { typeId: 'minecraft:raw_gold', amount: 10 });

    const disabledRes = accelerateFurnacesInArea(
      { x: 1, y: 64, z: 1 },
      2,
      16,
      { ...DEFAULT_WORLD_CONFIG, allowFurnaceAcceleration: false },
      port,
    );
    expect(disabledRes.itemsSmelted).toBe(0);

    const enabledRes = accelerateFurnacesInArea(
      { x: 1, y: 64, z: 1 },
      2,
      16,
      DEFAULT_WORLD_CONFIG,
      port,
    );
    expect(enabledRes.furnacesHit).toBe(1);
    expect(enabledRes.itemsSmelted).toBe(10);
    expect(port.furnaces.get('1,64,1')?.output?.typeId).toBe('minecraft:gold_ingot');

    // Vein mine + auto-smelt
    port.setSeedBlock({ x: 20, y: 64, z: 20 }, 'minecraft:iron_ore');
    port.setSeedBlock({ x: 21, y: 64, z: 20 }, 'minecraft:iron_ore');
    port.dropsSpawned = [];
    const mined = veinMineBFS({ x: 20, y: 64, z: 20 }, true, 8, DEFAULT_WORLD_CONFIG, port);
    expect(mined).toBe(2);
    expect(port.dropsSpawned).toEqual(['minecraft:iron_ingot', 'minecraft:iron_ingot']);

    // Harvest + replant
    port.setSeedBlock({ x: 30, y: 64, z: 30 }, 'minecraft:wheat', 7);
    port.setSeedBlock({ x: 31, y: 64, z: 30 }, 'minecraft:wheat', 2);
    const farm = harvestAndReplantCrops({ x: 30, y: 64, z: 30 }, 2, true, port, 10);
    expect(farm.harvested).toBe(1);
    expect(farm.grown).toBe(1);
    expect(port.getBlock({ x: 30, y: 64, z: 30 })?.growth).toBe(0);

    // Copper oxidation & concrete hardening
    port.setSeedBlock({ x: 40, y: 64, z: 40 }, 'minecraft:copper_block');
    port.setSeedBlock({ x: 41, y: 64, z: 40 }, 'minecraft:blue_concrete_powder');
    const alch = applyCopperAndConcreteAlchemy(
      { x: 40, y: 64, z: 40 },
      2,
      false,
      DEFAULT_WORLD_CONFIG,
      port,
      10,
    );
    expect(alch.copperChanged).toBe(1);
    expect(alch.concreteHardened).toBe(1);
    expect(port.getBlock({ x: 40, y: 64, z: 40 })?.typeId).toBe('minecraft:exposed_copper');
    expect(port.getBlock({ x: 41, y: 64, z: 40 })?.typeId).toBe('minecraft:blue_concrete');

    // Offhand item alchemy
    port.offhandItem = { typeId: 'minecraft:raw_copper', amount: 5 };
    const itemRes = applyOffhandItemAlchemy(port);
    expect(itemRes.transformed).toBe(true);
    expect(port.offhandItem?.typeId).toBe('minecraft:copper_ingot');

    // Redstone pulse
    port.setSeedBlock({ x: 50, y: 64, z: 50 }, 'minecraft:bell');
    expect(applyHarmonicRedstonePulse({ x: 50, y: 64, z: 50 }, 2, port)).toBe(1);

    // Bridge from offhand
    port.playerLocation = { x: 60, y: 64, z: 60 };
    port.setSeedBlock({ x: 60, y: 63, z: 61 }, 'minecraft:air');
    port.setSeedBlock({ x: 60, y: 63, z: 62 }, 'minecraft:air');
    port.offhandItem = { typeId: 'minecraft:cobblestone', amount: 2 };
    expect(
      buildBridgeFromOffhand(
        port.playerLocation,
        { x: 0, y: 0, z: 1 },
        false,
        DEFAULT_WORLD_CONFIG,
        port,
      ),
    ).toBe(2);
    expect(port.offhandItem).toBeNull();

    // Pastoral care + shearing
    port.offhandItem = { typeId: 'minecraft:shears', amount: 1 };
    const sheep = {
      id: 'sheep_1',
      typeId: 'minecraft:sheep',
      location: { x: 0, y: 64, z: 0 },
      isPlayer: false,
      isHostile: false,
      isUndead: false,
      isItem: false,
      typeFamilies: ['sheep'],
    };
    port.entities.push(sheep);
    const care = applyPastoralCare([sheep], 6, port);
    expect(care.sheared).toBe(1);
  });

  it('enforces Regula Artis 4 mana modes, magister combat lock, mastery max mana scaling, and persistence', () => {
    const store = new InMemoryPropertyStore();
    const customConfig = {
      ...DEFAULT_WORLD_CONFIG,
      manaMode: 'lapis_tantum' as const,
      difficulty: 'magister' as const,
    };
    saveWorldConfig(store, customConfig);
    expect(loadWorldConfig(store).manaMode).toBe('lapis_tantum');
    expect(loadWorldConfig(store).difficulty).toBe('magister');

    savePlayerHudPrefs(store, { ...DEFAULT_HUD_PREFS, hudStyle: 'actionbar_fallback' });
    expect(loadPlayerHudPrefs(store).hudStyle).toBe('actionbar_fallback');

    const arcane = createPlayerArcaneState();
    arcane.focus = 20;
    regenerateFocus(arcane, 0, 40, customConfig);
    expect(arcane.focus).toBe(20); // zero natural regen in lapis_tantum!

    // contemplatio: only regens while sneaking
    const contConfig = { ...DEFAULT_WORLD_CONFIG, manaMode: 'contemplatio' as const };
    regenerateFocus(arcane, 0, 40, contConfig, { isSneaking: false, currentTick: 100 });
    expect(arcane.focus).toBe(20);
    regenerateFocus(arcane, 0, 40, contConfig, { isSneaking: true, currentTick: 100 });
    expect(arcane.focus).toBeGreaterThan(20);

    // magister: no regen for 5s (100 ticks) after taking damage
    const magConfig = { ...DEFAULT_WORLD_CONFIG, difficulty: 'magister' as const };
    const before = arcane.focus;
    markPlayerDamaged(arcane, 200);
    regenerateFocus(arcane, 0, 20, magConfig, { currentTick: 240 });
    expect(arcane.focus).toBe(before);
    regenerateFocus(arcane, 0, 20, magConfig, { currentTick: 320 });
    expect(arcane.focus).toBeGreaterThan(before);

    // infinitus: 0 mana cost
    const spell = getSpellById('IV:EEE');
    expect(spell).not.toBeNull();
    if (spell) {
      const infEval = evaluateCast(arcane, spell, 0, 500, {
        ...DEFAULT_WORLD_CONFIG,
        manaMode: 'infinitus',
      });
      expect(infEval.allowed).toBe(true);
      expect(infEval.effectiveCost).toBe(0);
    }

    // Mastery maxMana scaling 100 -> 125 -> 160 -> 200
    expect(getMaxFocus(0, DEFAULT_WORLD_CONFIG)).toBe(100);
    expect(getMaxFocus(15, DEFAULT_WORLD_CONFIG)).toBe(125);
    expect(getMaxFocus(50, DEFAULT_WORLD_CONFIG)).toBe(160);
    expect(getMaxFocus(120, DEFAULT_WORLD_CONFIG)).toBe(200);
    expect(getMaxFocus(120, { ...DEFAULT_WORLD_CONFIG, masteryMaxManaEnabled: false })).toBe(100);
  });

  it('formats collision-free ~01..~36 Mana tokens, isolates atomic title/subtitle HUD channels, and computes eye-to-center lens distance', () => {
    expect(formatManaTokens(0, 100, true)).toBe(HUD_MANA_SHOW);
    expect(formatManaTokens(50, 100, false)).toBe(HUD_MANA_HIDE);
    const half = formatManaTokens(50, 100, true);
    expect(half).toContain('ars_m:SHOW');
    expect(half).toContain('~01');
    expect(half).toContain('~18');
    expect(half).not.toContain('~19');
    const full = formatManaTokens(100, 100, true);
    expect(full).toContain('~36');

    expect(formatLensPayload('', '')).toBe(HUD_LENS_HIDE);
    const lensPayload = formatLensPayload('Elementativa · I', 'Frio (própria)\nUso: DFG');
    expect(lensPayload.startsWith('ars_l:SHOW§e§lElementativa')).toBe(true);
    expect(lensPayload).toContain('\n§r§fFrio (própria)');

    expect(shouldShowManaBar('smart', false, 100, 100)).toBe(false);
    expect(shouldShowManaBar('smart', true, 100, 100)).toBe(true);
    expect(shouldShowManaBar('smart', false, 80, 100)).toBe(true);
    expect(shouldShowManaBar('always', false, 100, 100)).toBe(true);
    expect(shouldShowManaBar('hidden', true, 10, 100)).toBe(false);

    // Atomic single call updates both title (mana) and subtitle (lens) simultaneously
    const queue = new PlayerHudQueue();
    const port = new MockWorldPort();
    queue.enqueueMana(75, 100, true);
    queue.enqueueLensCard('Neve · I', 'Frio (própria)', 10, 60, true);
    queue.tick(10, DEFAULT_HUD_PREFS, port);
    expect(port.titles).toHaveLength(1);
    expect(port.titles[0]).toContain('ars_m:SHOW');
    expect(port.subtitles[0]).toContain('ars_l:SHOW');

    // No redundant re-send if unchanged
    queue.tick(12, DEFAULT_HUD_PREFS, port);
    expect(port.titles).toHaveLength(1);

    // Force clear when switching off the lens immediately hides the card
    queue.clearLensCard(true, 15);
    queue.tick(15, DEFAULT_HUD_PREFS, port);
    expect(port.titles).toHaveLength(2);
    expect(port.subtitles[1]).toBe(HUD_LENS_HIDE);

    // Switching to actionbar_fallback must flush atomic hide packets
    const clearQueue = new PlayerHudQueue();
    const clearPort = new MockWorldPort();
    clearQueue.queueClearAll();
    const fallbackPrefs = { ...DEFAULT_HUD_PREFS, hudStyle: 'actionbar_fallback' as const };
    clearQueue.tick(10, fallbackPrefs, clearPort);
    expect(clearPort.titles).toEqual([HUD_MANA_HIDE]);
    expect(clearPort.subtitles).toEqual([HUD_LENS_HIDE]);

    // Eye-to-block-center distance for a block directly beneath feet must be > 1.0m (not 0.2m!)
    const lensPort = new MockWorldPort();
    lensPort.playerLocation = { x: 0.5, y: 64, z: 0.5 };
    lensPort.setSeedBlock({ x: 0, y: 63, z: 0 }, 'minecraft:snow');
    lensPort.raycastEntity = () => null;
    lensPort.raycastBlock = () => ({
      typeId: 'minecraft:snow',
      location: { x: 0, y: 63, z: 0 },
    });
    const store = new InMemoryPropertyStore();
    const grimoire = loadGrimoireState(store);
    const report = inspectWithEpistemicLens(grimoire, store, lensPort, undefined, {
      hudPrefs: DEFAULT_HUD_PREFS,
      hudQueue: new PlayerHudQueue(),
      silent: true,
    });
    expect(report.cardBody).toContain('2.1m');

    // Shorthand 'BC-' must normalize to canonical 'III:CB:R' (never alias 'III:BC:F' ordinal)
    const bcDash = parseSpellCode('BC-');
    expect(bcDash?.id).toBe('III:CB:R');
    expect(bcDash?.ordinalIndex).toBe(getSpellById('III:CB:R')?.ordinalIndex);
  });
});
