import { type PlayerHudPrefs, TOTAL_SPELL_COUNT, type WorldConfig } from '../domain/types.js';
import { getDefaultSpell, getSpellById } from '../engine/combinatorialEngine.js';
import {
  DEFAULT_HUD_PREFS,
  DEFAULT_WORLD_CONFIG,
  sanitizeHudPrefs,
  sanitizeWorldConfig,
} from '../engine/worldConfig.js';

export const BITSET_BYTE_LENGTH = Math.ceil(TOTAL_SPELL_COUNT / 8); // 102 bytes
export const MAX_QUICK_SLOTS = 8;
export const MAX_FAVORITES = 32;

export const STORAGE_KEYS = {
  discovered: 'ars_magna:discovered_v1',
  quickSlots: 'ars_magna:quickslots_v1',
  favorites: 'ars_magna:favorites_v1',
  activeSpell: 'ars_magna:active_spell_v1',
  anchor: 'ars_magna:anchor_v1',
  epistemicTier: 'ars_magna:epistemic_tier_v1',
  inspectedKinds: 'ars_magna:inspected_kinds_v1',
  starterKitGiven: 'ars_magna:starter_kit_v1',
  worldConfig: 'ars_magna:world_config_v2',
  hudPrefs: 'ars_magna:hud_prefs_v2',
} as const;

export const DEFAULT_QUICK_SLOT_IDS: readonly string[] = [
  'IV:HBC', // Securis Sylvarum (Corte Silvestre Seguro)
  'IV:EEF', // Furnus Ignis Celer (Acelerar Fornalha)
  'IV:DEI', // Athanor Ferrarius (Mineração/Auto-Smelt)
  'IV:FEG', // Transmutatio Cupri (Cobre/Concreto)
  'IV:BBB', // Bonitas Infinita (Cura/Santuário)
  'IV:BCE', // Alae Angeli (Voo Aer)
  'IV:EEE', // Fulmen Potestatis (Relâmpago)
  'IV:IHI', // Scala Metallorum (Radar Mineral)
];

export interface DimensionAnchor {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly dimensionId: string;
}

export interface PropertyStore {
  get(key: string): string | number | boolean | undefined;
  set(key: string, value: string | number | boolean | undefined): void;
}

export interface GrimoireState {
  discovered: Uint8Array;
  quickSlots: (string | null)[];
  favorites: number[];
  activeSpellId: string;
  anchor: DimensionAnchor | null;
  epistemicTier: number;
  inspectedKinds: string[];
}

const BASE64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

export function encodeBitsetBase64(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i] ?? 0;
    const hasB1 = i + 1 < bytes.length;
    const hasB2 = i + 2 < bytes.length;
    const b1 = hasB1 ? (bytes[i + 1] ?? 0) : 0;
    const b2 = hasB2 ? (bytes[i + 2] ?? 0) : 0;

    const triple = (b0 << 16) | (b1 << 8) | b2;
    out += BASE64_CHARS[(triple >> 18) & 0x3f] ?? 'A';
    out += BASE64_CHARS[(triple >> 12) & 0x3f] ?? 'A';
    out += hasB1 ? (BASE64_CHARS[(triple >> 6) & 0x3f] ?? 'A') : '=';
    out += hasB2 ? (BASE64_CHARS[triple & 0x3f] ?? 'A') : '=';
  }
  return out;
}

function base64CharValue(ch: string): number {
  const code = ch.charCodeAt(0);
  if (code >= 65 && code <= 90) return code - 65; // A-Z
  if (code >= 97 && code <= 122) return code - 71; // a-z
  if (code >= 48 && code <= 57) return code + 4; // 0-9
  if (code === 43) return 62; // +
  if (code === 47) return 63; // /
  return -1;
}

export const BITSET_BASE64_LENGTH = Math.ceil(BITSET_BYTE_LENGTH / 3) * 4; // 136 chars

export function decodeBitsetBase64(encoded: string): Uint8Array {
  const result = new Uint8Array(BITSET_BYTE_LENGTH);
  const trimmed = encoded.trim();
  if (trimmed.length !== BITSET_BASE64_LENGTH || trimmed.includes('=')) {
    return result;
  }

  let bytePos = 0;
  for (let i = 0; i < trimmed.length; i += 4) {
    const c0 = trimmed[i] ?? '';
    const c1 = trimmed[i + 1] ?? '';
    const c2 = trimmed[i + 2] ?? '';
    const c3 = trimmed[i + 3] ?? '';

    const v0 = base64CharValue(c0);
    const v1 = base64CharValue(c1);
    const v2 = base64CharValue(c2);
    const v3 = base64CharValue(c3);

    if (v0 < 0 || v1 < 0 || v2 < 0 || v3 < 0) {
      return new Uint8Array(BITSET_BYTE_LENGTH);
    }

    const triple = (v0 << 18) | (v1 << 12) | (v2 << 6) | v3;
    result[bytePos] = (triple >> 16) & 0xff;
    bytePos += 1;
    result[bytePos] = (triple >> 8) & 0xff;
    bytePos += 1;
    result[bytePos] = triple & 0xff;
    bytePos += 1;
  }
  result[BITSET_BYTE_LENGTH - 1] = (result[BITSET_BYTE_LENGTH - 1] ?? 0) & 0x03;
  return result;
}

export function isBitSet(bytes: Uint8Array, ordinal: number): boolean {
  if (!Number.isInteger(ordinal) || ordinal < 0 || ordinal >= TOTAL_SPELL_COUNT) {
    return false;
  }
  const byteIndex = ordinal >> 3;
  const bitMask = 1 << (ordinal & 7);
  return ((bytes[byteIndex] ?? 0) & bitMask) !== 0;
}

export function setBit(bytes: Uint8Array, ordinal: number): boolean {
  if (!Number.isInteger(ordinal) || ordinal < 0 || ordinal >= TOTAL_SPELL_COUNT) {
    return false;
  }
  const byteIndex = ordinal >> 3;
  const bitMask = 1 << (ordinal & 7);
  const current = bytes[byteIndex] ?? 0;
  if ((current & bitMask) !== 0) return false;
  bytes[byteIndex] = current | bitMask;
  return true;
}

export function countDiscovered(bytes: Uint8Array): number {
  let count = 0;
  for (let ord = 0; ord < TOTAL_SPELL_COUNT; ord += 1) {
    if (isBitSet(bytes, ord)) count += 1;
  }
  return count;
}

function createDefaultQuickSlots(): (string | null)[] {
  const slots: (string | null)[] = [];
  for (let i = 0; i < MAX_QUICK_SLOTS; i += 1) {
    slots.push(DEFAULT_QUICK_SLOT_IDS[i] ?? null);
  }
  return slots;
}

function parseQuickSlots(raw: unknown): (string | null)[] {
  if (typeof raw !== 'string') return createDefaultQuickSlots();
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return createDefaultQuickSlots();
    const slots: (string | null)[] = [];
    for (let i = 0; i < MAX_QUICK_SLOTS; i += 1) {
      const entry = parsed[i];
      if (typeof entry === 'string' && getSpellById(entry) !== null) {
        slots.push(entry);
      } else {
        slots.push(null);
      }
    }
    return slots;
  } catch (err) {
    console.warn('[ArsMagna:storage] Failed to parse quickSlots:', err);
    return createDefaultQuickSlots();
  }
}

function parseFavorites(raw: unknown): number[] {
  if (typeof raw !== 'string') return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<number>();
    const out: number[] = [];
    for (const item of parsed) {
      if (
        typeof item === 'number' &&
        Number.isInteger(item) &&
        item >= 0 &&
        item < TOTAL_SPELL_COUNT &&
        !seen.has(item)
      ) {
        seen.add(item);
        out.push(item);
        if (out.length >= MAX_FAVORITES) break;
      }
    }
    return out;
  } catch (err) {
    console.warn('[ArsMagna:storage] Failed to parse favorites:', err);
    return [];
  }
}

function parseAnchor(raw: unknown): DimensionAnchor | null {
  if (typeof raw !== 'string') return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return null;
    const record = parsed as Record<string, unknown>;
    const x = record.x;
    const y = record.y;
    const z = record.z;
    const dimensionId = record.dimensionId;
    if (
      typeof x === 'number' &&
      Number.isFinite(x) &&
      typeof y === 'number' &&
      Number.isFinite(y) &&
      typeof z === 'number' &&
      Number.isFinite(z) &&
      typeof dimensionId === 'string' &&
      dimensionId.length > 0
    ) {
      return { x, y, z, dimensionId };
    }
    return null;
  } catch (err) {
    console.warn('[ArsMagna:storage] Failed to parse anchor:', err);
    return null;
  }
}

function parseInspectedKinds(raw: unknown): string[] {
  if (typeof raw !== 'string') return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((entry): entry is string => typeof entry === 'string' && entry.length > 0)
      .slice(0, 64);
  } catch (err) {
    console.warn('[ArsMagna:storage] Failed to parse inspectedKinds:', err);
    return [];
  }
}

export function loadGrimoireState(store: PropertyStore): GrimoireState {
  const rawDiscovered = store.get(STORAGE_KEYS.discovered);
  const discovered =
    typeof rawDiscovered === 'string'
      ? decodeBitsetBase64(rawDiscovered)
      : new Uint8Array(BITSET_BYTE_LENGTH);

  const quickSlots = parseQuickSlots(store.get(STORAGE_KEYS.quickSlots));
  const favorites = parseFavorites(store.get(STORAGE_KEYS.favorites));

  const rawActive = store.get(STORAGE_KEYS.activeSpell);
  const activeSpellId =
    typeof rawActive === 'string' && getSpellById(rawActive) !== null
      ? rawActive
      : getDefaultSpell().id;

  const anchor = parseAnchor(store.get(STORAGE_KEYS.anchor));

  const rawTier = store.get(STORAGE_KEYS.epistemicTier);
  const epistemicTier =
    typeof rawTier === 'number' && Number.isFinite(rawTier)
      ? Math.max(1, Math.min(9, Math.floor(rawTier)))
      : 1;

  const inspectedKinds = parseInspectedKinds(store.get(STORAGE_KEYS.inspectedKinds));

  return {
    discovered,
    quickSlots,
    favorites,
    activeSpellId,
    anchor,
    epistemicTier,
    inspectedKinds,
  };
}

export function saveDiscovered(store: PropertyStore, discovered: Uint8Array): void {
  store.set(STORAGE_KEYS.discovered, encodeBitsetBase64(discovered));
}

export function saveQuickSlots(store: PropertyStore, quickSlots: readonly (string | null)[]): void {
  const normalized: (string | null)[] = [];
  for (let i = 0; i < MAX_QUICK_SLOTS; i += 1) {
    normalized.push(quickSlots[i] ?? null);
  }
  store.set(STORAGE_KEYS.quickSlots, JSON.stringify(normalized));
}

export function saveFavorites(store: PropertyStore, favorites: readonly number[]): void {
  store.set(STORAGE_KEYS.favorites, JSON.stringify(favorites.slice(0, MAX_FAVORITES)));
}

export function saveActiveSpellId(store: PropertyStore, spellId: string): void {
  store.set(STORAGE_KEYS.activeSpell, spellId);
}

export function saveAnchor(store: PropertyStore, anchor: DimensionAnchor | null): void {
  store.set(STORAGE_KEYS.anchor, anchor === null ? undefined : JSON.stringify(anchor));
}

export function saveEpistemicState(
  store: PropertyStore,
  epistemicTier: number,
  inspectedKinds: readonly string[],
): void {
  store.set(STORAGE_KEYS.epistemicTier, Math.max(1, Math.min(9, Math.floor(epistemicTier))));
  store.set(STORAGE_KEYS.inspectedKinds, JSON.stringify(inspectedKinds.slice(0, 64)));
}

export function markSpellDiscovered(
  store: PropertyStore,
  state: GrimoireState,
  ordinal: number,
): boolean {
  const newlyDiscovered = setBit(state.discovered, ordinal);
  if (newlyDiscovered) {
    saveDiscovered(store, state.discovered);
  }
  return newlyDiscovered;
}

export function toggleFavoriteSpell(
  store: PropertyStore,
  state: GrimoireState,
  ordinal: number,
): boolean {
  const existingIdx = state.favorites.indexOf(ordinal);
  if (existingIdx >= 0) {
    state.favorites.splice(existingIdx, 1);
    saveFavorites(store, state.favorites);
    return false;
  }
  if (state.favorites.length >= MAX_FAVORITES) {
    state.favorites.shift();
  }
  state.favorites.push(ordinal);
  saveFavorites(store, state.favorites);
  return true;
}

export function assignQuickSlot(
  store: PropertyStore,
  state: GrimoireState,
  slotIndex: number,
  spellId: string | null,
): boolean {
  if (!Number.isInteger(slotIndex) || slotIndex < 0 || slotIndex >= MAX_QUICK_SLOTS) {
    return false;
  }
  if (spellId !== null && getSpellById(spellId) === null) {
    return false;
  }
  state.quickSlots[slotIndex] = spellId;
  saveQuickSlots(store, state.quickSlots);
  return true;
}

export function loadWorldConfig(worldStore: PropertyStore): WorldConfig {
  const raw = worldStore.get(STORAGE_KEYS.worldConfig);
  if (typeof raw !== 'string') return DEFAULT_WORLD_CONFIG;
  try {
    return sanitizeWorldConfig(JSON.parse(raw));
  } catch (err) {
    console.warn('[ArsMagna:storage] Failed to parse worldConfig:', err);
    return DEFAULT_WORLD_CONFIG;
  }
}

export function saveWorldConfig(worldStore: PropertyStore, config: WorldConfig): void {
  worldStore.set(STORAGE_KEYS.worldConfig, JSON.stringify(sanitizeWorldConfig(config)));
}

export function loadPlayerHudPrefs(playerStore: PropertyStore): PlayerHudPrefs {
  const raw = playerStore.get(STORAGE_KEYS.hudPrefs);
  if (typeof raw !== 'string') return DEFAULT_HUD_PREFS;
  try {
    return sanitizeHudPrefs(JSON.parse(raw));
  } catch (err) {
    console.warn('[ArsMagna:storage] Failed to parse hudPrefs:', err);
    return DEFAULT_HUD_PREFS;
  }
}

export function savePlayerHudPrefs(playerStore: PropertyStore, prefs: PlayerHudPrefs): void {
  playerStore.set(STORAGE_KEYS.hudPrefs, JSON.stringify(sanitizeHudPrefs(prefs)));
}
