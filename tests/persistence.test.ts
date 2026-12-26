import { describe, expect, it } from 'vitest';
import { TOTAL_SPELL_COUNT } from '../src/domain/types.js';
import {
  assignQuickSlot,
  BITSET_BYTE_LENGTH,
  countDiscovered,
  decodeBitsetBase64,
  encodeBitsetBase64,
  isBitSet,
  loadGrimoireState,
  MAX_FAVORITES,
  MAX_QUICK_SLOTS,
  markSpellDiscovered,
  STORAGE_KEYS,
  saveAnchor,
  setBit,
  toggleFavoriteSpell,
} from '../src/persistence/grimoireStorage.js';
import { InMemoryPropertyStore } from './mockWorldPort.js';

describe('Grimoire DynamicProperties Persistence (Bitset Base64)', () => {
  it('round-trips empty, boundary (0, 809), sparse, and full 810-bit bitsets compactly', () => {
    const empty = new Uint8Array(BITSET_BYTE_LENGTH);
    const emptyEnc = encodeBitsetBase64(empty);
    expect(emptyEnc.length).toBeLessThan(200);
    expect(countDiscovered(decodeBitsetBase64(emptyEnc))).toBe(0);

    const bounds = new Uint8Array(BITSET_BYTE_LENGTH);
    setBit(bounds, 0);
    setBit(bounds, 405);
    setBit(bounds, TOTAL_SPELL_COUNT - 1);
    const boundsDec = decodeBitsetBase64(encodeBitsetBase64(bounds));
    expect(isBitSet(boundsDec, 0)).toBe(true);
    expect(isBitSet(boundsDec, 1)).toBe(false);
    expect(isBitSet(boundsDec, 405)).toBe(true);
    expect(isBitSet(boundsDec, 809)).toBe(true);
    expect(countDiscovered(boundsDec)).toBe(3);

    const full = new Uint8Array(BITSET_BYTE_LENGTH);
    for (let i = 0; i < TOTAL_SPELL_COUNT; i += 1) {
      setBit(full, i);
    }
    const fullEnc = encodeBitsetBase64(full);
    expect(fullEnc.length).toBe(136);
    expect(countDiscovered(decodeBitsetBase64(fullEnc))).toBe(810);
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
    expect(loaded.epistemicTier).toBe(9);
    expect(loaded.activeSpellId).toBe('IV:BCE');

    // Reject internal padding, oversized strings, and mask unused high bits (810..815)
    expect(countDiscovered(decodeBitsetBase64('QQ==AAAA'.padEnd(136, 'A')))).toBe(0);
    expect(countDiscovered(decodeBitsetBase64('A'.repeat(140)))).toBe(0);
    const allOnes = decodeBitsetBase64('/'.repeat(136));
    expect(allOnes[BITSET_BYTE_LENGTH - 1]).toBe(0x03);
    expect(countDiscovered(allOnes)).toBe(810);

    // Empty quickSlots array restores defaults
    store.set(STORAGE_KEYS.quickSlots, '[]');
    const restored = loadGrimoireState(store);
    expect(restored.quickSlots.some((s) => s !== null)).toBe(true);
  });

  it('persists discoveries, quick slots, favorites cap (32), and dimensional anchor', () => {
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

    const reloaded = loadGrimoireState(store);
    expect(isBitSet(reloaded.discovered, 12)).toBe(true);
    expect(reloaded.quickSlots[0]).toBe('IV:EEE');
    expect(reloaded.favorites).toHaveLength(MAX_FAVORITES);
    expect(reloaded.anchor).toEqual({
      x: 10.5,
      y: 70,
      z: -20.5,
      dimensionId: 'minecraft:overworld',
    });
  });
});
