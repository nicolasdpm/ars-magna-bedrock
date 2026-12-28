import { type PlayerHudPrefs, TOTAL_SPELL_COUNT, type WorldConfig } from '../domain/types.js';
import { getDefaultSpell, getSpellById } from '../engine/combinatorialEngine.js';
import { createPlayerArcaneState, type PlayerArcaneState } from '../engine/focusSystem.js';
import {
  DEFAULT_HUD_PREFS,
  DEFAULT_WORLD_CONFIG,
  sanitizeHudPrefs,
  sanitizeWorldConfig,
} from '../engine/worldConfig.js';

// v3.0: 819 spells -> ceil(819/8) = 103 bytes -> ceil(103/3)*4 = 140 Base64 chars
export const BITSET_BYTE_LENGTH = Math.ceil(TOTAL_SPELL_COUNT / 8); // 103 bytes
export const BITSET_V2_BYTE_LENGTH = 102; // 810 bits (legacy v1/v2)
export const BITSET_V2_BASE64_LENGTH = 136;
export const BITSET_BASE64_LENGTH = Math.ceil(BITSET_BYTE_LENGTH / 3) * 4; // 140 chars

export const MAX_QUICK_SLOTS = 8;
export const MAX_FAVORITES = 32;
export const MAX_ANCHORS = 3;
export const TOTAL_CISTA_PARADOXA = 8;

export const STORAGE_KEYS = {
  discovered: 'ars_magna:discovered_v3',
  discoveredLegacy: 'ars_magna:discovered_v1',
  discoveredLegacyV2: 'ars_magna:discovered_v2',
  quickSlots: 'ars_magna:quickslots_v1',
  favorites: 'ars_magna:favorites_v1',
  activeSpell: 'ars_magna:active_spell_v1',
  anchor: 'ars_magna:anchor_v1',
  anchorsV3: 'ars_magna:anchors_v3',
  cistaV3: 'ars_magna:cista_v3',
  epistemicTier: 'ars_magna:epistemic_tier_v1',
  inspectedKinds: 'ars_magna:inspected_kinds_v1',
  starterKitGiven: 'ars_magna:starter_kit_v1',
  worldConfig: 'ars_magna:world_config_v2',
  hudPrefs: 'ars_magna:hud_prefs_v2',
  arcaneState: 'ars_magna:arcane_state_v1',
} as const;

export const DEFAULT_QUICK_SLOT_IDS: readonly string[] = [
  'IV:HBC',
  'IV:EEF',
  'IV:DEI',
  'IV:FEG',
  'IV:BBB',
  'IV:BCE',
  'IV:EEE',
  'IV:IHI',
];

export interface DimensionAnchor {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly dimensionId: string;
  readonly name?: string;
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
  anchors: DimensionAnchor[];
  unlockedParadoxa: number[];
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
  if (code >= 65 && code <= 90) return code - 65;
  if (code >= 97 && code <= 122) return code - 71;
  if (code >= 48 && code <= 57) return code + 4;
  if (code === 43) return 62;
  if (code === 47) return 63;
  return -1;
}

function decodeBase64Fixed(encoded: string, expectedBytes: number): Uint8Array | null {
  const trimmed = encoded.trim();
  const expectedChars = Math.ceil(expectedBytes / 3) * 4;
  if (trimmed.length !== expectedChars) return null;

  const result = new Uint8Array(expectedBytes);
  let bytePos = 0;
  for (let i = 0; i < trimmed.length; i += 4) {
    const c0 = trimmed[i] ?? '';
    const c1 = trimmed[i + 1] ?? '';
    const c2 = trimmed[i + 2] ?? '';
    const c3 = trimmed[i + 3] ?? '';

    const v0 = base64CharValue(c0);
    const v1 = base64CharValue(c1);
    const isPad2 = c2 === '=';
    const isPad3 = c3 === '=';
    const v2 = isPad2 ? 0 : base64CharValue(c2);
    const v3 = isPad3 ? 0 : base64CharValue(c3);

    if (v0 < 0 || v1 < 0 || v2 < 0 || v3 < 0) return null;
    if (isPad2 && !isPad3) return null;
    if ((isPad2 || isPad3) && i + 4 < trimmed.length) return null;

    const triple = (v0 << 18) | (v1 << 12) | (v2 << 6) | v3;
    if (bytePos < expectedBytes) {
      result[bytePos] = (triple >> 16) & 0xff;
      bytePos += 1;
    }
    if (!isPad2 && bytePos < expectedBytes) {
      result[bytePos] = (triple >> 8) & 0xff;
      bytePos += 1;
    }
    if (!isPad3 && bytePos < expectedBytes) {
      result[bytePos] = triple & 0xff;
      bytePos += 1;
    }
  }
  return bytePos === expectedBytes ? result : null;
}

/**
 * Decodes a v3 819-bit (103-byte / 140-char) Base64 bitset.
 * Returns an empty zeroed bitset on invalid input.
 */
export function decodeBitsetBase64(encoded: string): Uint8Array {
  const raw = decodeBase64Fixed(encoded, BITSET_BYTE_LENGTH);
  if (!raw) return new Uint8Array(BITSET_BYTE_LENGTH);
  // 819 % 8 = 3 valid bits in byte 102 (mask 0x07)
  raw[BITSET_BYTE_LENGTH - 1] = (raw[BITSET_BYTE_LENGTH - 1] ?? 0) & 0x07;
  return raw;
}

/**
 * Losslessly migrates a legacy v1/v2 810-bit (102-byte / 136-char) bitset to v3 819-bit layout:
 * - old 0..8   (Fig A)   -> new 0..8
 * - (new 9..17 Fig T remain 0)
 * - old 9..80  (Fig III) -> new 18..89
 * - old 81..809 (Fig IV) -> new 90..818
 */
export function migrateLegacyV2Bitset(encoded: string): Uint8Array | null {
  const legacy = decodeBase64Fixed(encoded, BITSET_V2_BYTE_LENGTH);
  if (!legacy) return null;
  const migrated = new Uint8Array(BITSET_BYTE_LENGTH);
  for (let oldOrd = 0; oldOrd < 810; oldOrd += 1) {
    const byteIdx = oldOrd >> 3;
    const bitMask = 1 << (oldOrd & 7);
    if (((legacy[byteIdx] ?? 0) & bitMask) === 0) continue;
    const newOrd = oldOrd <= 8 ? oldOrd : oldOrd + 9;
    setBit(migrated, newOrd);
  }
  return migrated;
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

function parseSingleAnchor(parsed: unknown): DimensionAnchor | null {
  if (typeof parsed !== 'object' || parsed === null) return null;
  const record = parsed as Record<string, unknown>;
  const x = record.x;
  const y = record.y;
  const z = record.z;
  const dimensionId = record.dimensionId;
  const name = typeof record.name === 'string' && record.name.length > 0 ? record.name : undefined;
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
    return name ? { x, y, z, dimensionId, name } : { x, y, z, dimensionId };
  }
  return null;
}

function parseAnchor(raw: unknown): DimensionAnchor | null {
  if (typeof raw !== 'string') return null;
  try {
    return parseSingleAnchor(JSON.parse(raw));
  } catch (err) {
    console.warn('[ArsMagna:storage] Failed to parse anchor:', err);
    return null;
  }
}

function parseAnchorsV3(raw: unknown, fallback: DimensionAnchor | null): DimensionAnchor[] {
  if (typeof raw !== 'string') return fallback ? [fallback] : [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return fallback ? [fallback] : [];
    const list: DimensionAnchor[] = [];
    for (const item of parsed) {
      const valid = parseSingleAnchor(item);
      if (valid) list.push(valid);
      if (list.length >= MAX_ANCHORS) break;
    }
    return list;
  } catch (err) {
    console.warn('[ArsMagna:storage] Failed to parse anchorsV3:', err);
    return fallback ? [fallback] : [];
  }
}

function parseParadoxa(raw: unknown): number[] {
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
        item >= 1 &&
        item <= TOTAL_CISTA_PARADOXA &&
        !seen.has(item)
      ) {
        seen.add(item);
        out.push(item);
      }
    }
    return out;
  } catch (err) {
    console.warn('[ArsMagna:storage] Failed to parse cistaV3:', err);
    return [];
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
  const rawV3 = store.get(STORAGE_KEYS.discovered);
  let discovered: Uint8Array;
  if (typeof rawV3 === 'string') {
    discovered = decodeBitsetBase64(rawV3);
  } else {
    const rawLegacy =
      store.get(STORAGE_KEYS.discoveredLegacyV2) ?? store.get(STORAGE_KEYS.discoveredLegacy);
    const migrated = typeof rawLegacy === 'string' ? migrateLegacyV2Bitset(rawLegacy) : null;
    if (migrated) {
      discovered = migrated;
      store.set(STORAGE_KEYS.discovered, encodeBitsetBase64(migrated));
    } else {
      discovered = new Uint8Array(BITSET_BYTE_LENGTH);
    }
  }

  const quickSlots = parseQuickSlots(store.get(STORAGE_KEYS.quickSlots));
  const favorites = parseFavorites(store.get(STORAGE_KEYS.favorites));

  const rawActive = store.get(STORAGE_KEYS.activeSpell);
  const activeSpellId =
    typeof rawActive === 'string' && getSpellById(rawActive) !== null
      ? rawActive
      : getDefaultSpell().id;

  const anchor = parseAnchor(store.get(STORAGE_KEYS.anchor));
  const anchors = parseAnchorsV3(store.get(STORAGE_KEYS.anchorsV3), anchor);
  const effectiveAnchor = anchor ?? anchors[0] ?? null;
  const unlockedParadoxa = parseParadoxa(store.get(STORAGE_KEYS.cistaV3));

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
    anchor: effectiveAnchor,
    anchors,
    unlockedParadoxa,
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

export function saveNamedAnchor(
  store: PropertyStore,
  state: GrimoireState,
  anchor: DimensionAnchor,
  slotIndex = 0,
): void {
  const clamped = Math.max(0, Math.min(MAX_ANCHORS - 1, Math.floor(slotIndex)));
  const idx = Math.min(state.anchors.length, clamped);
  if (idx < state.anchors.length) {
    state.anchors[idx] = anchor;
  } else {
    state.anchors.push(anchor);
  }
  if (idx === 0 || state.anchor === null) {
    state.anchor = anchor;
    saveAnchor(store, anchor);
  }
  store.set(STORAGE_KEYS.anchorsV3, JSON.stringify(state.anchors.slice(0, MAX_ANCHORS)));
}

export function unlockCistaParadox(
  store: PropertyStore,
  state: GrimoireState,
  paradoxId: number,
): boolean {
  if (!Number.isInteger(paradoxId) || paradoxId < 1 || paradoxId > TOTAL_CISTA_PARADOXA) {
    return false;
  }
  if (state.unlockedParadoxa.includes(paradoxId)) return false;
  state.unlockedParadoxa.push(paradoxId);
  store.set(STORAGE_KEYS.cistaV3, JSON.stringify(state.unlockedParadoxa));
  return true;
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

/**
 * Mana and cooldowns as a string. Cooldowns are saved as remaining ticks, because
 * system.currentTick is not guaranteed to continue from the same value in the next session.
 */
export function encodeArcaneState(state: PlayerArcaneState, currentTick: number): string {
  const cooldowns: Record<string, number> = {};
  for (const [id, readyTick] of state.cooldowns) {
    if (readyTick > currentTick) cooldowns[id] = readyTick - currentTick;
  }
  return JSON.stringify({ focus: state.focus, cooldowns });
}

/** First-time players (nothing saved) start with the default full reserve. */
export function loadArcaneState(store: PropertyStore, currentTick: number): PlayerArcaneState {
  const state = createPlayerArcaneState();
  const raw = store.get(STORAGE_KEYS.arcaneState);
  if (typeof raw !== 'string') return state;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return state;
    const { focus, cooldowns } = parsed as Record<string, unknown>;
    if (typeof focus === 'number' && Number.isFinite(focus)) {
      state.focus = Math.max(0, focus); // regenerateFocus clamps to the current maximum
    }
    if (typeof cooldowns === 'object' && cooldowns !== null) {
      for (const [id, remaining] of Object.entries(cooldowns)) {
        if (typeof remaining === 'number' && Number.isFinite(remaining) && remaining > 0) {
          state.cooldowns.set(id, currentTick + remaining);
        }
      }
    }
  } catch (err) {
    console.warn('[ArsMagna:storage] Failed to parse arcaneState:', err);
  }
  return state;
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
