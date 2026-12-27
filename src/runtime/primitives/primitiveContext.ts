import type { BedrockSpellSpecV3 } from '../../domain/spellSchema.js';
import type { WorldConfig } from '../../domain/types.js';
import type { GrimoireState, PropertyStore } from '../../persistence/grimoireStorage.js';
import type { ParticleVariables } from '../particleBridge.js';
import type { EntitySnapshot, Vec3, WorldActionPort } from '../worldTables.js';

export interface PrimitiveResult {
  readonly entities: number;
  readonly blocks: number;
  readonly note: string;
}

export interface PrimitiveContext {
  readonly spec: BedrockSpellSpecV3;
  readonly power: number;
  readonly durationTicks: number;
  readonly radius: number;
  readonly range: number;
  readonly origin: Vec3;
  readonly direction: Vec3;
  readonly focalPoint: Vec3;
  readonly targetBlock: Vec3;
  readonly targets: readonly EntitySnapshot[];
  readonly config: WorldConfig;
  readonly port: WorldActionPort;
  readonly budget: { remaining: number };
  readonly grimoire: GrimoireState;
  readonly store: PropertyStore;
  readonly nowTick: number;
  readonly particleVars: ParticleVariables;
}

export function canDamage(entity: EntitySnapshot, config: WorldConfig): boolean {
  if (entity.isItem) return false;
  if (entity.isPlayer) return config.allowPvP;
  return entity.isHostile;
}

export function flatDir(direction: Vec3): { readonly fx: number; readonly fz: number } {
  const len = Math.sqrt(direction.x * direction.x + direction.z * direction.z);
  if (len < 0.01) return { fx: 0, fz: 1 };
  return { fx: direction.x / len, fz: direction.z / len };
}

export function tryPlaceTempBlock(
  ctx: PrimitiveContext,
  loc: Vec3,
  blockId: string,
  ttlTicks: number,
  allowedPrev?: ReadonlySet<string>,
): boolean {
  if (!ctx.config.allowTerrainModification || ctx.budget.remaining <= 0) return false;
  const existing = ctx.port.getBlock(loc);
  if (!existing) return false;
  const okPrev = allowedPrev
    ? allowedPrev.has(existing.typeId)
    : existing.typeId === 'minecraft:air' ||
      existing.typeId === 'minecraft:water' ||
      existing.typeId === 'minecraft:flowing_water';
  if (!okPrev) return false;
  if (ctx.port.setBlockType(loc, blockId)) {
    ctx.port.registerTempBlock(loc, existing.typeId, blockId, ttlTicks);
    ctx.budget.remaining -= 1;
    return true;
  }
  return false;
}
