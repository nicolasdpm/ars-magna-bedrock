import type { PropertyStore } from './grimoireStorage.js';

export const TEMP_BLOCKS_KEY = 'ars_magna:temp_blocks_v1';
/** Safe ceiling per DynamicProperty string (Bedrock hard limit is 32,767 UTF-8 bytes). */
export const MAX_TEMP_CHUNK_BYTES = 28_000;
const MAX_TEMP_CHUNKS = 16;

/** A block a spell placed and still has to put back to what was there before. */
export interface TempBlockRecord {
  readonly dimensionId: string;
  readonly location: { readonly x: number; readonly y: number; readonly z: number };
  readonly previousTypeId: string;
  readonly expectedTypeId: string;
}

function utf8Bytes(str: string): number {
  let bytes = 0;
  for (let i = 0; i < str.length; i += 1) {
    const code = str.charCodeAt(i);
    if (code <= 0x7f) bytes += 1;
    else if (code <= 0x7ff) bytes += 2;
    else if (code >= 0xd800 && code <= 0xdbff) {
      bytes += 4;
      i += 1;
    } else bytes += 3;
  }
  return bytes;
}

function chunkKey(index: number): string {
  return index === 0 ? TEMP_BLOCKS_KEY : `${TEMP_BLOCKS_KEY}_${index}`;
}

function clearChunksFrom(store: PropertyStore, startIndex: number): void {
  for (let i = startIndex; i < MAX_TEMP_CHUNKS; i += 1) {
    const key = chunkKey(i);
    if (store.get(key) === undefined) break;
    store.set(key, undefined);
  }
}

function parseGroupPayload(raw: string): TempBlockRecord[] {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return [];
    const out: TempBlockRecord[] = [];
    for (const [key, coords] of Object.entries(parsed)) {
      const [dimensionId, previousTypeId, expectedTypeId] = key.split('|');
      if (!dimensionId || !previousTypeId || !expectedTypeId || !Array.isArray(coords)) continue;
      for (let i = 0; i + 2 < coords.length; i += 3) {
        const [x, y, z]: unknown[] = coords.slice(i, i + 3);
        if (!Number.isInteger(x) || !Number.isInteger(y) || !Number.isInteger(z)) continue;
        out.push({
          dimensionId,
          location: { x: Number(x), y: Number(y), z: Number(z) },
          previousTypeId,
          expectedTypeId,
        });
      }
    }
    return out;
  } catch (err) {
    console.warn('[ArsMagna:storage] Failed to parse tempBlocks:', err);
    return [];
  }
}

/**
 * Coordinates are grouped by "dimension|previous|placed" and sharded across sequential
 * DynamicProperty chunks so even hundreds of unique block pairs stay strictly under
 * Bedrock's 32,767-byte string limit.
 * Expiry ticks are not saved: whatever is still listed when the world reopens is overdue.
 */
export function saveTempBlocks(store: PropertyStore, records: readonly TempBlockRecord[]): void {
  if (records.length === 0) {
    clearChunksFrom(store, 0);
    return;
  }

  const chunks: string[] = [];
  let current: Record<string, number[]> = {};
  let currentBytes = 2; // "{}"

  const flushCurrent = (): void => {
    if (Object.keys(current).length > 0) {
      chunks.push(JSON.stringify(current));
      current = {};
      currentBytes = 2;
    }
  };

  for (const r of records) {
    const key = `${r.dimensionId}|${r.previousTypeId}|${r.expectedTypeId}`;
    const tripleStr = `${r.location.x},${r.location.y},${r.location.z}`;
    const isNewKey = current[key] === undefined;
    const addedBytes = isNewKey
      ? utf8Bytes(JSON.stringify(key)) + 4 + tripleStr.length // ,"key":[x,y,z]
      : 1 + tripleStr.length; // ,x,y,z

    if (currentBytes + addedBytes > MAX_TEMP_CHUNK_BYTES && Object.keys(current).length > 0) {
      flushCurrent();
    }

    const list = current[key];
    if (list) {
      list.push(r.location.x, r.location.y, r.location.z);
      currentBytes += 1 + tripleStr.length;
    } else {
      current[key] = [r.location.x, r.location.y, r.location.z];
      currentBytes += utf8Bytes(JSON.stringify(key)) + 4 + tripleStr.length;
    }
  }
  flushCurrent();

  const writable = Math.min(chunks.length, MAX_TEMP_CHUNKS);
  if (chunks.length > MAX_TEMP_CHUNKS) {
    console.warn(
      `[ArsMagna:storage] Temp blocks exceeded ${MAX_TEMP_CHUNKS} chunks; truncating tail.`,
    );
  }
  for (let i = 0; i < writable; i += 1) {
    store.set(chunkKey(i), chunks[i]);
  }
  clearChunksFrom(store, writable);
}

export function loadTempBlocks(store: PropertyStore): TempBlockRecord[] {
  const out: TempBlockRecord[] = [];
  for (let i = 0; i < MAX_TEMP_CHUNKS; i += 1) {
    const raw = store.get(chunkKey(i));
    if (typeof raw !== 'string') break;
    out.push(...parseGroupPayload(raw));
  }
  return out;
}
