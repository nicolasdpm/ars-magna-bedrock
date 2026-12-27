import type { WorldConfig } from '../domain/types.js';
import {
  AUTO_SMELT_MAP,
  BUILDING_BLOCK_ALLOWLIST,
  CONCRETE_HARDEN_MAP,
  COPPER_OXIDATION_NEXT,
  COPPER_OXIDATION_PREV,
  CROP_MAX_GROWTH,
  type EntitySnapshot,
  FURNACE_BLOCK_IDS,
  ITEM_ALCHEMY_MAP,
  isProtectedBlock,
  LOG_TO_SAPLING_MAP,
  NATURAL_LEAF_IDS,
  NATURAL_LOG_IDS,
  REDSTONE_TOGGLE_IDS,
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

export function accelerateFurnacesInArea(
  center: Vec3,
  radius: number,
  maxItemsPerFurnace: number,
  config: WorldConfig,
  port: WorldActionPort,
): { readonly furnacesHit: number; readonly itemsSmelted: number } {
  if (!config.allowFurnaceAcceleration) {
    return { furnacesHit: 0, itemsSmelted: 0 };
  }
  const bx = Math.floor(center.x);
  const by = Math.floor(center.y);
  const bz = Math.floor(center.z);
  const r = Math.min(3, Math.max(1, Math.floor(radius)));
  let furnacesHit = 0;
  let itemsSmelted = 0;

  for (let dx = -r; dx <= r; dx += 1) {
    for (let dy = -1; dy <= 1; dy += 1) {
      for (let dz = -r; dz <= r; dz += 1) {
        const loc = { x: bx + dx, y: by + dy, z: bz + dz };
        const block = port.getBlock(loc);
        if (!block || !FURNACE_BLOCK_IDS.has(block.typeId)) continue;
        const res = port.accelerateFurnace(loc, maxItemsPerFurnace);
        if (res.smelted > 0) {
          furnacesHit += 1;
          itemsSmelted += res.smelted;
        }
      }
    }
  }
  return { furnacesHit, itemsSmelted };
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

export function harvestAndReplantCrops(
  center: Vec3,
  radius: number,
  harvestMature: boolean,
  port: WorldActionPort,
  maxOps: number,
): { readonly grown: number; readonly harvested: number } {
  const bx = Math.floor(center.x);
  const by = Math.floor(center.y);
  const bz = Math.floor(center.z);
  const r = Math.min(6, Math.max(2, Math.floor(radius)));
  let grown = 0;
  let harvested = 0;
  let ops = 0;

  for (let dx = -r; dx <= r && ops < maxOps; dx += 1) {
    for (let dy = -1; dy <= 1 && ops < maxOps; dy += 1) {
      for (let dz = -r; dz <= r && ops < maxOps; dz += 1) {
        const loc = { x: bx + dx, y: by + dy, z: bz + dz };
        const block = port.getBlock(loc);
        if (!block) continue;
        const spec = CROP_MAX_GROWTH[block.typeId];
        if (!spec) continue;
        const curStage = block.growth ?? 0;
        if (curStage < spec.max) {
          if (port.setBlockGrowth(loc, block.typeId, spec.max)) {
            grown += 1;
            ops += 1;
          }
        } else if (harvestMature) {
          if (
            port.spawnItemDrop(
              spec.dropItemId,
              { x: loc.x + 0.5, y: loc.y + 0.4, z: loc.z + 0.5 },
              spec.dropCount,
            ) &&
            port.setBlockGrowth(loc, block.typeId, 0)
          ) {
            harvested += 1;
            ops += 1;
          }
        }
      }
    }
  }
  return { grown, harvested };
}

export function applyCopperAndConcreteAlchemy(
  center: Vec3,
  radius: number,
  reverse: boolean,
  config: WorldConfig,
  port: WorldActionPort,
  maxOps: number,
): { readonly copperChanged: number; readonly concreteHardened: number } {
  if (!config.allowTerrainModification) {
    return { copperChanged: 0, concreteHardened: 0 };
  }
  const bx = Math.floor(center.x);
  const by = Math.floor(center.y);
  const bz = Math.floor(center.z);
  const r = Math.min(3, Math.max(1, Math.floor(radius)));
  const copperTable = reverse ? COPPER_OXIDATION_PREV : COPPER_OXIDATION_NEXT;
  let copperChanged = 0;
  let concreteHardened = 0;
  let ops = 0;

  for (let dx = -r; dx <= r && ops < maxOps; dx += 1) {
    for (let dy = -1; dy <= 1 && ops < maxOps; dy += 1) {
      for (let dz = -r; dz <= r && ops < maxOps; dz += 1) {
        const loc = { x: bx + dx, y: by + dy, z: bz + dz };
        const block = port.getBlock(loc);
        if (!block || isProtectedBlock(block.typeId)) continue;
        const nextCopper = copperTable[block.typeId];
        if (nextCopper && port.setBlockType(loc, nextCopper)) {
          copperChanged += 1;
          ops += 1;
          continue;
        }
        const hardened = CONCRETE_HARDEN_MAP[block.typeId];
        if (hardened && port.setBlockType(loc, hardened)) {
          concreteHardened += 1;
          ops += 1;
        }
      }
    }
  }
  return { copperChanged, concreteHardened };
}

export function applyOffhandItemAlchemy(port: WorldActionPort): {
  readonly transformed: boolean;
  readonly resultId: string | null;
} {
  const offhand = port.getOffhandItem();
  if (!offhand) return { transformed: false, resultId: null };
  const target = ITEM_ALCHEMY_MAP[offhand.typeId];
  if (!target) return { transformed: false, resultId: null };
  const ok = port.replaceOffhandItem(target, offhand.amount);
  return { transformed: ok, resultId: ok ? target : null };
}

export function applyHarmonicRedstonePulse(
  center: Vec3,
  radius: number,
  port: WorldActionPort,
): number {
  const bx = Math.floor(center.x);
  const by = Math.floor(center.y);
  const bz = Math.floor(center.z);
  const r = Math.min(5, Math.max(2, Math.floor(radius)));
  let triggered = 0;

  for (let dx = -r; dx <= r && triggered < 12; dx += 1) {
    for (let dy = -2; dy <= 2 && triggered < 12; dy += 1) {
      for (let dz = -r; dz <= r && triggered < 12; dz += 1) {
        const loc = { x: bx + dx, y: by + dy, z: bz + dz };
        const block = port.getBlock(loc);
        if (!block || !REDSTONE_TOGGLE_IDS.has(block.typeId)) continue;
        if (port.triggerBlockPulse(loc)) {
          triggered += 1;
        }
      }
    }
  }
  return triggered;
}

export function buildBridgeFromOffhand(
  origin: Vec3,
  direction: Vec3,
  stepUp: boolean,
  config: WorldConfig,
  port: WorldActionPort,
): number {
  if (!config.allowTerrainModification) return 0;
  const offhand = port.getOffhandItem();
  if (!offhand || !BUILDING_BLOCK_ALLOWLIST.has(offhand.typeId)) return 0;

  const flatLen = Math.sqrt(direction.x * direction.x + direction.z * direction.z);
  const fx = flatLen > 0.01 ? direction.x / flatLen : 0;
  const fz = flatLen > 0.01 ? direction.z / flatLen : 1;
  const maxSteps = Math.min(6, offhand.amount);
  let placed = 0;

  for (let step = 1; step <= maxSteps; step += 1) {
    const loc: Vec3 = {
      x: Math.floor(origin.x + fx * step),
      y: Math.floor(origin.y) - 1 + (stepUp ? step : 0),
      z: Math.floor(origin.z + fz * step),
    };
    const existing = port.getBlock(loc);
    if (!existing) continue;
    if (
      existing.typeId === 'minecraft:air' ||
      existing.typeId === 'minecraft:water' ||
      existing.typeId === 'minecraft:flowing_water'
    ) {
      if (port.setBlockType(loc, offhand.typeId) && port.consumeOffhandItem(1)) {
        placed += 1;
      }
    }
  }
  return placed;
}

export function applyPastoralCare(
  targets: readonly EntitySnapshot[],
  healAmount: number,
  port: WorldActionPort,
): { readonly healed: number; readonly sheared: number } {
  const hasShears = port.getOffhandItem()?.typeId === 'minecraft:shears';
  let healed = 0;
  let sheared = 0;
  for (const e of targets) {
    if (e.isPlayer || e.isHostile || e.isItem) continue;
    if (port.healEntity(e.id, healAmount)) healed += 1;
    if (hasShears && e.typeId === 'minecraft:sheep' && port.shearSheepEntity(e.id)) {
      sheared += 1;
    }
  }
  return { healed, sheared };
}
