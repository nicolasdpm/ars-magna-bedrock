import type { WorldConfig } from '../domain/types.js';
import {
  AUTO_SMELT_MAP,
  isProtectedBlock,
  LOG_TO_SAPLING_MAP,
  NATURAL_LEAF_IDS,
  NATURAL_LOG_IDS,
  SOIL_BLOCK_IDS,
  VALUABLE_ORE_IDS,
  type Vec3,
  type WorldActionPort,
} from './worldTables.js';

export const MIN_NATURAL_LEAVES_FOR_TREE = 4;
export const MAX_LOGS_PER_FELL = 48;
export const MAX_VEIN_BLOCKS = 16;

function vecKey(v: Vec3): string {
  return `${Math.floor(v.x)},${Math.floor(v.y)},${Math.floor(v.z)}`;
}

export interface TreeFellResult {
  readonly felled: number;
  readonly leavesFound: number;
  readonly replanted: boolean;
  readonly blockedReason: 'disabled' | 'not_a_log' | 'missing_leaves' | null;
}

/**
 * Safely fells a natural tree using bounded BFS.
 * Requires >= 4 connected natural leaves when config.requireNaturalLeaves is enabled
 * so wooden houses and decorative beams are never destroyed.
 */
export function fellNaturalTreeBFS(
  seed: Vec3,
  config: WorldConfig,
  port: WorldActionPort,
  replant: boolean,
  preBrokenLogType?: string,
): TreeFellResult {
  if (!config.allowTreeFelling || !config.allowTerrainModification) {
    return { felled: 0, leavesFound: 0, replanted: false, blockedReason: 'disabled' };
  }
  const baseLoc: Vec3 = { x: Math.floor(seed.x), y: Math.floor(seed.y), z: Math.floor(seed.z) };
  const seedBlock = port.getBlock(baseLoc);
  let targetLogType: string;
  let seedAlreadyBroken = false;

  if (preBrokenLogType && NATURAL_LOG_IDS.has(preBrokenLogType)) {
    targetLogType = preBrokenLogType;
    seedAlreadyBroken = seedBlock?.typeId !== preBrokenLogType;
  } else if (seedBlock && NATURAL_LOG_IDS.has(seedBlock.typeId)) {
    targetLogType = seedBlock.typeId;
  } else {
    return { felled: 0, leavesFound: 0, replanted: false, blockedReason: 'not_a_log' };
  }

  const visitedLogs = new Set<string>([vecKey(baseLoc)]);
  const logs: Vec3[] = [baseLoc];
  const queue: Vec3[] = [baseLoc];
  const visitedLeaves = new Set<string>();
  let lowestLog = baseLoc;

  while (queue.length > 0 && logs.length < MAX_LOGS_PER_FELL) {
    const current = queue.shift();
    if (!current) break;
    if (current.y < lowestLog.y) lowestLog = current;

    for (let dx = -1; dx <= 1; dx += 1) {
      for (let dy = -1; dy <= 1; dy += 1) {
        for (let dz = -1; dz <= 1; dz += 1) {
          if (dx === 0 && dy === 0 && dz === 0) continue;
          const next: Vec3 = { x: current.x + dx, y: current.y + dy, z: current.z + dz };
          const key = vecKey(next);
          if (visitedLogs.has(key) || visitedLeaves.has(key)) continue;
          const block = port.getBlock(next);
          if (!block) continue;
          if (block.typeId === targetLogType && logs.length < MAX_LOGS_PER_FELL) {
            visitedLogs.add(key);
            logs.push(next);
            queue.push(next);
          } else if (NATURAL_LEAF_IDS.has(block.typeId) && block.isPersistent !== true) {
            visitedLeaves.add(key);
          }
        }
      }
    }
  }

  // Also check canopy leaves around the highest logs (supports spruce, dark oak, cherry, jungle)
  if (visitedLeaves.size < MIN_NATURAL_LEAVES_FOR_TREE) {
    const topLogs = logs.slice(-8);
    for (const top of topLogs) {
      for (let dx = -3; dx <= 3; dx += 1) {
        for (let dy = -1; dy <= 3; dy += 1) {
          for (let dz = -3; dz <= 3; dz += 1) {
            const next: Vec3 = { x: top.x + dx, y: top.y + dy, z: top.z + dz };
            const key = vecKey(next);
            if (visitedLeaves.has(key)) continue;
            const b = port.getBlock(next);
            if (b && NATURAL_LEAF_IDS.has(b.typeId) && b.isPersistent !== true) {
              visitedLeaves.add(key);
            }
          }
        }
      }
    }
  }

  if (config.requireNaturalLeaves && visitedLeaves.size < MIN_NATURAL_LEAVES_FOR_TREE) {
    return {
      felled: 0,
      leavesFound: visitedLeaves.size,
      replanted: false,
      blockedReason: 'missing_leaves',
    };
  }

  const remainingLogs = seedAlreadyBroken ? logs.slice(1) : logs;
  let felled = seedAlreadyBroken ? 1 : 0;
  const immediateLogs = remainingLogs.slice(0, 8);
  const deferredLogs = remainingLogs.slice(8);
  for (const logPos of immediateLogs) {
    if (port.breakBlockWithDrop(logPos, null)) {
      felled += 1;
    }
  }
  if (deferredLogs.length > 0) {
    const tasks = deferredLogs.map((logPos) => () => {
      port.breakBlockWithDrop(logPos, null);
    });
    port.enqueueBlockWork(tasks);
    felled += deferredLogs.length;
  }

  let replanted = false;
  if (replant && felled > 0) {
    const saplingId = LOG_TO_SAPLING_MAP[targetLogType];
    const below = port.getBlock({ x: lowestLog.x, y: lowestLog.y - 1, z: lowestLog.z });
    const baseNow = port.getBlock(lowestLog);
    if (
      saplingId &&
      below &&
      SOIL_BLOCK_IDS.has(below.typeId) &&
      baseNow &&
      baseNow.typeId === 'minecraft:air'
    ) {
      replanted = port.setBlockType(lowestLog, saplingId);
    }
  }

  return { felled, leavesFound: visitedLeaves.size, replanted, blockedReason: null };
}

export function veinMineBFS(
  seed: Vec3,
  autoSmelt: boolean,
  maxBlocks: number,
  config: WorldConfig,
  port: WorldActionPort,
  preBrokenOreType?: string,
): number {
  if (!config.allowTerrainModification) return 0;
  const start: Vec3 = { x: Math.floor(seed.x), y: Math.floor(seed.y), z: Math.floor(seed.z) };
  const seedBlock = port.getBlock(start);
  let targetType: string;
  let seedAlreadyBroken = false;

  if (
    preBrokenOreType &&
    VALUABLE_ORE_IDS.has(preBrokenOreType) &&
    !isProtectedBlock(preBrokenOreType)
  ) {
    targetType = preBrokenOreType;
    seedAlreadyBroken = seedBlock?.typeId !== preBrokenOreType;
  } else if (
    seedBlock &&
    VALUABLE_ORE_IDS.has(seedBlock.typeId) &&
    !isProtectedBlock(seedBlock.typeId)
  ) {
    targetType = seedBlock.typeId;
  } else {
    return 0;
  }

  const cap = Math.min(MAX_VEIN_BLOCKS, Math.max(1, maxBlocks));
  const visited = new Set<string>([vecKey(start)]);
  const queue: Vec3[] = [start];
  const matched: Vec3[] = [start];

  while (queue.length > 0 && matched.length < cap) {
    const curr = queue.shift();
    if (!curr) break;
    // 26-connected neighbor search catches diagonal ore veins
    for (let dx = -1; dx <= 1; dx += 1) {
      for (let dy = -1; dy <= 1; dy += 1) {
        for (let dz = -1; dz <= 1; dz += 1) {
          if (dx === 0 && dy === 0 && dz === 0) continue;
          if (matched.length >= cap) break;
          const next: Vec3 = { x: curr.x + dx, y: curr.y + dy, z: curr.z + dz };
          const key = vecKey(next);
          if (visited.has(key)) continue;
          const b = port.getBlock(next);
          if (b && b.typeId === targetType) {
            visited.add(key);
            matched.push(next);
            queue.push(next);
          }
        }
      }
    }
  }

  const smelted = autoSmelt ? (AUTO_SMELT_MAP[targetType] ?? null) : null;
  const remaining = seedAlreadyBroken ? matched.slice(1) : matched;
  let broken = 0;
  const immediate = remaining.slice(0, 8);
  const deferred = remaining.slice(8);
  for (const loc of immediate) {
    if (port.breakBlockWithDrop(loc, smelted)) {
      broken += 1;
    }
  }
  if (deferred.length > 0) {
    const tasks = deferred.map((loc) => () => {
      port.breakBlockWithDrop(loc, smelted);
    });
    port.enqueueBlockWork(tasks);
    broken += deferred.length;
  }
  return broken;
}
