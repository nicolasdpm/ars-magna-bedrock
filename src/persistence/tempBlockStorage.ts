import type { PropertyStore } from './grimoireStorage.js';

export const TEMP_BLOCKS_KEY = 'ars_magna:temp_blocks_v1';

/** A block a spell placed and still has to put back to what was there before. */
export interface TempBlockRecord {
  readonly dimensionId: string;
  readonly location: { readonly x: number; readonly y: number; readonly z: number };
  readonly previousTypeId: string;
  readonly expectedTypeId: string;
}

/**
 * Coordinates are grouped by "dimension|previous|placed", so ~500 blocks stay around 15 KB,
 * well under the 32767-byte limit of a single DynamicProperty string.
 * Expiry ticks are not saved: whatever is still listed when the world reopens is overdue.
 */
export function saveTempBlocks(store: PropertyStore, records: readonly TempBlockRecord[]): void {
  if (records.length === 0) {
    store.set(TEMP_BLOCKS_KEY, undefined);
    return;
  }
  const groups: Record<string, number[]> = {};
  for (const r of records) {
    const key = `${r.dimensionId}|${r.previousTypeId}|${r.expectedTypeId}`;
    const coords = groups[key] ?? [];
    coords.push(r.location.x, r.location.y, r.location.z);
    groups[key] = coords;
  }
  store.set(TEMP_BLOCKS_KEY, JSON.stringify(groups));
}

export function loadTempBlocks(store: PropertyStore): TempBlockRecord[] {
  const raw = store.get(TEMP_BLOCKS_KEY);
  if (typeof raw !== 'string') return [];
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
