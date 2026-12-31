import { describe, expect, it } from 'vitest';
import { TOTAL_SPELL_COUNT } from '../src/domain/types.js';
import { getDefaultSpell } from '../src/engine/combinatorialEngine.js';
import {
  commitCast,
  createPlayerArcaneState,
  evaluateCast,
  MAX_FOCUS,
} from '../src/engine/focusSystem.js';
import {
  assignQuickSlot,
  BITSET_BASE64_LENGTH,
  BITSET_BYTE_LENGTH,
  BITSET_V2_BYTE_LENGTH,
  countDiscovered,
  decodeBitsetBase64,
  encodeArcaneState,
  encodeBitsetBase64,
  isBitSet,
  loadArcaneState,
  loadGrimoireState,
  MAX_ANCHORS,
  MAX_FAVORITES,
  MAX_QUICK_SLOTS,
  markSpellDiscovered,
  STORAGE_KEYS,
  saveAnchor,
  saveNamedAnchor,
  setBit,
  toggleFavoriteSpell,
  unlockCistaParadox,
} from '../src/persistence/grimoireStorage.js';
import { InMemoryPropertyStore } from './mockWorldPort.js';

describe('Grimoire v3.0 DynamicProperties Persistence (819-bit Base64 + v2 Migration)', () => {
  it('round-trips empty, boundary (0, 818), sparse, and full 819-bit bitsets compactly', () => {
    expect(BITSET_BYTE_LENGTH).toBe(103);
    expect(BITSET_BASE64_LENGTH).toBe(140);

    const empty = new Uint8Array(BITSET_BYTE_LENGTH);
    const emptyEnc = encodeBitsetBase64(empty);
    expect(emptyEnc.length).toBe(140);
    expect(countDiscovered(decodeBitsetBase64(emptyEnc))).toBe(0);

    const bounds = new Uint8Array(BITSET_BYTE_LENGTH);
    setBit(bounds, 0);
    setBit(bounds, 405);
    setBit(bounds, TOTAL_SPELL_COUNT - 1);
    const boundsDec = decodeBitsetBase64(encodeBitsetBase64(bounds));
    expect(isBitSet(boundsDec, 0)).toBe(true);
    expect(isBitSet(boundsDec, 1)).toBe(false);
    expect(isBitSet(boundsDec, 405)).toBe(true);
    expect(isBitSet(boundsDec, 818)).toBe(true);
    expect(countDiscovered(boundsDec)).toBe(3);

    const full = new Uint8Array(BITSET_BYTE_LENGTH);
    for (let i = 0; i < TOTAL_SPELL_COUNT; i += 1) {
      setBit(full, i);
    }
    const fullEnc = encodeBitsetBase64(full);
    expect(fullEnc.length).toBe(140);
    expect(countDiscovered(decodeBitsetBase64(fullEnc))).toBe(819);
  });

  it('losslessly migrates legacy v2 (810-bit / 102-byte) saves into v3 (819-bit) layout', () => {
    const legacy = new Uint8Array(BITSET_V2_BYTE_LENGTH);
    setBit(legacy, 0); // Fig A first -> 0
    setBit(legacy, 8); // Fig A last  -> 8
    setBit(legacy, 9); // Fig III first -> 18
    setBit(legacy, 80); // Fig III last  -> 89
    setBit(legacy, 81); // Fig IV first -> 90
    setBit(legacy, 809); // Fig IV last  -> 818

    const store = new InMemoryPropertyStore();
    store.set(STORAGE_KEYS.discoveredLegacy, encodeBitsetBase64(legacy));

    const migrated = loadGrimoireState(store);
    expect(countDiscovered(migrated.discovered)).toBe(6);
    expect(isBitSet(migrated.discovered, 0)).toBe(true);
    expect(isBitSet(migrated.discovered, 8)).toBe(true);
    // New Figure T bits (9..17) start undiscovered
    for (let t = 9; t <= 17; t += 1) {
      expect(isBitSet(migrated.discovered, t)).toBe(false);
    }
    expect(isBitSet(migrated.discovered, 18)).toBe(true);
    expect(isBitSet(migrated.discovered, 89)).toBe(true);
    expect(isBitSet(migrated.discovered, 90)).toBe(true);
    expect(isBitSet(migrated.discovered, 818)).toBe(true);
    // Migrated bitset is persisted under the v3 key
    expect(typeof store.get(STORAGE_KEYS.discovered)).toBe('string');
  });

  it('recovers safely from corrupted or truncated strings', () => {
    const store = new InMemoryPropertyStore();
    store.set(STORAGE_KEYS.discovered, '!!!NOT_BASE64!!!');
    store.set(STORAGE_KEYS.quickSlots, '{broken json');
    store.set(STORAGE_KEYS.favorites, 'not-an-array');
    store.set(STORAGE_KEYS.anchor, '{"x": "bad"}');
    store.set(STORAGE_KEYS.epistemicTier, 999);
    store.set(STORAGE_KEYS.activeSpell, 'INVALID:JJJ');

    const loaded = loadGrimoireState(store);
    expect(countDiscovered(loaded.discovered)).toBe(0);
    expect(loaded.quickSlots).toHaveLength(MAX_QUICK_SLOTS);
    expect(loaded.favorites).toEqual([]);
    expect(loaded.anchor).toBeNull();
    expect(loaded.anchors).toEqual([]);
    expect(loaded.unlockedParadoxa).toEqual([]);
    expect(loaded.epistemicTier).toBe(9);
    expect(loaded.activeSpellId).toBe('IV:BCE');

    // Reject internal padding, oversized strings, and mask unused high bits (819..823)
    expect(countDiscovered(decodeBitsetBase64('QQ==AAAA'.padEnd(140, 'A')))).toBe(0);
    expect(countDiscovered(decodeBitsetBase64('A'.repeat(144)))).toBe(0);
    const allOnes = decodeBitsetBase64(`${'/'.repeat(138)}==`);
    expect(allOnes[BITSET_BYTE_LENGTH - 1]).toBe(0x07);
    expect(countDiscovered(allOnes)).toBe(819);

    store.set(STORAGE_KEYS.quickSlots, '[]');
    const restored = loadGrimoireState(store);
    expect(restored.quickSlots.some((s) => s !== null)).toBe(true);
  });

  it('persists discoveries, quick slots, favorites cap, 3 named anchors, and 8 Cista Paradoxa', () => {
    const store = new InMemoryPropertyStore();
    const state = loadGrimoireState(store);

    expect(markSpellDiscovered(store, state, 12)).toBe(true);
    expect(markSpellDiscovered(store, state, 12)).toBe(false);

    expect(assignQuickSlot(store, state, 0, 'IV:EEE')).toBe(true);
    expect(assignQuickSlot(store, state, 9, 'IV:EEE')).toBe(false);
    expect(assignQuickSlot(store, state, 1, 'INVALID')).toBe(false);

    for (let i = 0; i < 40; i += 1) {
      toggleFavoriteSpell(store, state, i);
    }
    expect(state.favorites.length).toBe(MAX_FAVORITES);

    saveAnchor(store, { x: 10.5, y: 70, z: -20.5, dimensionId: 'minecraft:overworld' });
    saveNamedAnchor(
      store,
      state,
      { x: 10.5, y: 70, z: -20.5, dimensionId: 'minecraft:overworld', name: 'Torre' },
      0,
    );
    saveNamedAnchor(
      store,
      state,
      { x: -40, y: 64, z: 12, dimensionId: 'minecraft:overworld', name: 'Forja' },
      1,
    );
    saveNamedAnchor(
      store,
      state,
      { x: 8, y: 50, z: 8, dimensionId: 'minecraft:nether', name: 'Athanor' },
      2,
    );

    expect(unlockCistaParadox(store, state, 1)).toBe(true);
    expect(unlockCistaParadox(store, state, 1)).toBe(false);
    expect(unlockCistaParadox(store, state, 8)).toBe(true);
    expect(unlockCistaParadox(store, state, 9)).toBe(false);

    const reloaded = loadGrimoireState(store);
    expect(isBitSet(reloaded.discovered, 12)).toBe(true);
    expect(reloaded.quickSlots[0]).toBe('IV:EEE');
    expect(reloaded.favorites).toHaveLength(MAX_FAVORITES);
    expect(reloaded.anchors).toHaveLength(MAX_ANCHORS);
    expect(reloaded.anchors[2]?.name).toBe('Athanor');
    expect(reloaded.unlockedParadoxa).toEqual([1, 8]);
  });
});

describe('Mana and cooldowns survive leaving the world', () => {
  it('restores spent mana and the remaining cooldown even when currentTick restarts', () => {
    const store = new InMemoryPropertyStore();
    const spell = getDefaultSpell();
    const state = createPlayerArcaneState();
    const evaluation = evaluateCast(state, spell, 0, 90_000);
    commitCast(state, spell, evaluation, 90_000);
    store.set(STORAGE_KEYS.arcaneState, encodeArcaneState(state, 90_005));

    const back = loadArcaneState(store, 3);
    expect(back.focus).toBe(MAX_FOCUS - evaluation.effectiveCost);
    const again = evaluateCast(back, spell, 0, 3);
    expect(again.reason).toBe('on_cooldown');
    expect(again.remainingCooldownTicks).toBe(evaluation.effectiveCooldownTicks - 5);
  });

  it('gives new players the full reserve and ignores expired or corrupted data', () => {
    const store = new InMemoryPropertyStore();
    expect(loadArcaneState(store, 0).focus).toBe(MAX_FOCUS);

    const state = createPlayerArcaneState();
    state.cooldowns.set('IV:BBB', 50);
    expect(encodeArcaneState(state, 50)).toBe('{"focus":100,"cooldowns":{}}');

    for (const bad of ['{oops', '3', '{"focus":"x","cooldowns":{"IV:BBB":"y"}}']) {
      store.set(STORAGE_KEYS.arcaneState, bad);
      const loaded = loadArcaneState(store, 0);
      expect(loaded.focus).toBe(MAX_FOCUS);
      expect(loaded.cooldowns.size).toBe(0);
    }
    store.set(STORAGE_KEYS.arcaneState, '{"focus":-7}');
    expect(loadArcaneState(store, 0).focus).toBe(0);
  });
});
