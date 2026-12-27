import type { TerrainVariant } from '../../domain/spellSchema.js';
import { isProtectedBlock, MINEABLE_BLOCK_IDS, type Vec3 } from '../worldTables.js';
import { buildBridgeFromOffhand } from '../worldUtilities.js';
import {
  flatDir,
  type PrimitiveContext,
  type PrimitiveResult,
  tryPlaceTempBlock,
} from './primitiveContext.js';

const AIR_OR_FLUID: ReadonlySet<string> = new Set([
  'minecraft:air',
  'minecraft:water',
  'minecraft:flowing_water',
  'minecraft:lava',
  'minecraft:flowing_lava',
]);

const HAZARD_SURFACE_IDS: ReadonlySet<string> = new Set([
  'minecraft:fire',
  'minecraft:soul_fire',
  'minecraft:powder_snow',
  'minecraft:snow_layer',
]);

const WEB_MAGMA_IDS: Readonly<Record<string, string>> = {
  'minecraft:web': 'minecraft:air',
  'minecraft:magma': 'minecraft:basalt',
  'minecraft:soul_sand': 'minecraft:sand',
  'minecraft:soul_soil': 'minecraft:dirt',
  'minecraft:sweet_berry_bush': 'minecraft:air',
};

export function runTerrainPrimitive(
  variant: TerrainVariant,
  ctx: PrimitiveContext,
  param = 0,
): PrimitiveResult {
  const { port, config, origin, direction, targetBlock, budget } = ctx;
  const { fx, fz } = flatDir(direction);
  const bx = Math.floor(origin.x);
  const by = Math.floor(origin.y);
  const bz = Math.floor(origin.z);
  const tx = Math.floor(targetBlock.x);
  const ty = Math.floor(targetBlock.y);
  const tz = Math.floor(targetBlock.z);

  switch (variant) {
    case 'bridge_offhand': {
      const placed = buildBridgeFromOffhand(origin, direction, false, config, port);
      budget.remaining = Math.max(0, budget.remaining - placed);
      if (placed > 0) return { entities: 0, blocks: placed, note: `Ponte (${placed})` };
      let temp = 0;
      for (let step = 1; step <= 5; step += 1) {
        const p = {
          x: Math.floor(origin.x + fx * step),
          y: by - 1,
          z: Math.floor(origin.z + fz * step),
        };
        if (tryPlaceTempBlock(ctx, p, 'minecraft:glass', 360)) temp += 1;
      }
      return { entities: 0, blocks: temp, note: `Ponte vítrea (${temp})` };
    }
    case 'stair_up': {
      const placed = buildBridgeFromOffhand(origin, direction, true, config, port);
      budget.remaining = Math.max(0, budget.remaining - placed);
      if (placed > 0) return { entities: 0, blocks: placed, note: `Escada ↑ (${placed})` };
      let temp = 0;
      for (let step = 1; step <= 5; step += 1) {
        const p = {
          x: Math.floor(origin.x + fx * step),
          y: by - 1 + step,
          z: Math.floor(origin.z + fz * step),
        };
        if (tryPlaceTempBlock(ctx, p, 'minecraft:smooth_stone', 400)) temp += 1;
      }
      return { entities: 0, blocks: temp, note: `Escada aérea (${temp})` };
    }
    case 'stair_down': {
      if (!config.allowTerrainModification)
        return { entities: 0, blocks: 0, note: 'Terreno protegido' };
      let carved = 0;
      for (let step = 1; step <= 5 && budget.remaining > 0; step += 1) {
        for (let dy = 0; dy <= 2 && budget.remaining > 0; dy += 1) {
          const p = {
            x: Math.floor(origin.x + fx * step),
            y: by - step + dy,
            z: Math.floor(origin.z + fz * step),
          };
          const b = port.getBlock(p);
          if (b && !isProtectedBlock(b.typeId) && MINEABLE_BLOCK_IDS.has(b.typeId)) {
            if (port.breakBlockWithDrop(p, null)) {
              carved += 1;
              budget.remaining -= 1;
            }
          }
        }
      }
      return { entities: 0, blocks: carved, note: `Escada ↓ (${carved})` };
    }
    case 'wall_shield': {
      const perpX = -fz;
      const perpZ = fx;
      let placed = 0;
      const blockId = param >= 1 ? 'minecraft:cobblestone' : 'minecraft:stone_bricks';
      for (let w = -2; w <= 2; w += 1) {
        for (let h = 0; h <= 2; h += 1) {
          const p = {
            x: Math.floor(origin.x + fx * 2.5 + perpX * w),
            y: by + h,
            z: Math.floor(origin.z + fz * 2.5 + perpZ * w),
          };
          if (tryPlaceTempBlock(ctx, p, blockId, 320, AIR_OR_FLUID)) placed += 1;
        }
      }
      return { entities: 0, blocks: placed, note: `Muralha (${placed})` };
    }
    case 'glass_dome':
    case 'ice_dome': {
      const blockId = variant === 'ice_dome' ? 'minecraft:packed_ice' : 'minecraft:glass';
      let placed = 0;
      for (let dx = -2; dx <= 2; dx += 1) {
        for (let dy = 0; dy <= 3; dy += 1) {
          for (let dz = -2; dz <= 2; dz += 1) {
            const dSq = dx * dx + dy * dy + dz * dz;
            if (dSq >= 3.5 && dSq <= 7.5) {
              if (
                tryPlaceTempBlock(
                  ctx,
                  { x: bx + dx, y: by + dy, z: bz + dz },
                  blockId,
                  300,
                  AIR_OR_FLUID,
                )
              ) {
                placed += 1;
              }
            }
          }
        }
      }
      return {
        entities: 0,
        blocks: placed,
        note: variant === 'ice_dome' ? `Cúpula glacial (${placed})` : `Cúpula vítrea (${placed})`,
      };
    }
    case 'flatten_ground': {
      if (!config.allowTerrainModification)
        return { entities: 0, blocks: 0, note: 'Terreno protegido' };
      let cleared = 0;
      for (let dx = -2; dx <= 2 && budget.remaining > 0; dx += 1) {
        for (let dz = -2; dz <= 2 && budget.remaining > 0; dz += 1) {
          const upper: Vec3 = { x: bx + dx, y: by, z: bz + dz };
          const b = port.getBlock(upper);
          if (b && !isProtectedBlock(b.typeId) && MINEABLE_BLOCK_IDS.has(b.typeId)) {
            if (port.breakBlockWithDrop(upper, null)) {
              cleared += 1;
              budget.remaining -= 1;
            }
          }
        }
      }
      return { entities: 0, blocks: cleared, note: `Nivelamento (${cleared})` };
    }
    case 'fill_crater': {
      if (!config.allowTerrainModification)
        return { entities: 0, blocks: 0, note: 'Terreno protegido' };
      let filled = 0;
      for (let dx = -2; dx <= 2 && budget.remaining > 0; dx += 1) {
        for (let dz = -2; dz <= 2 && budget.remaining > 0; dz += 1) {
          const p = { x: bx + dx, y: by - 1, z: bz + dz };
          const b = port.getBlock(p);
          if (b && AIR_OR_FLUID.has(b.typeId) && port.setBlockType(p, 'minecraft:dirt')) {
            filled += 1;
            budget.remaining -= 1;
          }
        }
      }
      return { entities: 0, blocks: filled, note: `Aterro (${filled})` };
    }
    case 'tunnel_1x2': {
      if (!config.allowTerrainModification)
        return { entities: 0, blocks: 0, note: 'Terreno protegido' };
      let dug = 0;
      for (let step = 1; step <= 6 && budget.remaining > 0; step += 1) {
        for (let dy = 0; dy <= 1 && budget.remaining > 0; dy += 1) {
          const p = {
            x: Math.floor(origin.x + fx * step),
            y: by + dy,
            z: Math.floor(origin.z + fz * step),
          };
          const b = port.getBlock(p);
          if (b && !isProtectedBlock(b.typeId) && MINEABLE_BLOCK_IDS.has(b.typeId)) {
            if (port.breakBlockWithDrop(p, null)) {
              dug += 1;
              budget.remaining -= 1;
            }
          }
        }
      }
      return { entities: 0, blocks: dug, note: `Túnel 1×2 (${dug})` };
    }
    case 'tunnel_3x3': {
      if (!config.allowTerrainModification)
        return { entities: 0, blocks: 0, note: 'Terreno protegido' };
      const perpX = -fz;
      const perpZ = fx;
      let dug = 0;
      for (let step = 1; step <= 2 && budget.remaining > 0; step += 1) {
        for (let w = -1; w <= 1 && budget.remaining > 0; w += 1) {
          for (let h = 0; h <= 2 && budget.remaining > 0; h += 1) {
            const p = {
              x: Math.floor(origin.x + fx * step + perpX * w),
              y: by + h,
              z: Math.floor(origin.z + fz * step + perpZ * w),
            };
            const b = port.getBlock(p);
            if (b && !isProtectedBlock(b.typeId) && MINEABLE_BLOCK_IDS.has(b.typeId)) {
              if (port.breakBlockWithDrop(p, null)) {
                dug += 1;
                budget.remaining -= 1;
              }
            }
          }
        }
      }
      return { entities: 0, blocks: dug, note: `Galeria 3×3 (${dug})` };
    }
    case 'drain_water':
    case 'drain_lava': {
      if (!config.allowTerrainModification)
        return { entities: 0, blocks: 0, note: 'Terreno protegido' };
      const ids =
        variant === 'drain_water'
          ? new Set(['minecraft:water', 'minecraft:flowing_water'])
          : new Set(['minecraft:lava', 'minecraft:flowing_lava']);
      let drained = 0;
      for (let dx = -2; dx <= 2 && budget.remaining > 0; dx += 1) {
        for (let dy = -1; dy <= 1 && budget.remaining > 0; dy += 1) {
          for (let dz = -2; dz <= 2 && budget.remaining > 0; dz += 1) {
            const p = { x: tx + dx, y: ty + dy, z: tz + dz };
            const b = port.getBlock(p);
            if (b && ids.has(b.typeId) && port.setBlockType(p, 'minecraft:air')) {
              drained += 1;
              budget.remaining -= 1;
            }
          }
        }
      }
      return {
        entities: 0,
        blocks: drained,
        note: variant === 'drain_water' ? `Drenado (${drained} água)` : `Drenado (${drained} lava)`,
      };
    }
    case 'pave_road': {
      if (!config.allowTerrainModification)
        return { entities: 0, blocks: 0, note: 'Terreno protegido' };
      let paved = 0;
      for (let step = 0; step <= 6 && budget.remaining > 0; step += 1) {
        for (let w = -1; w <= 1 && budget.remaining > 0; w += 1) {
          const p = {
            x: Math.floor(origin.x + fx * step - fz * w),
            y: by - 1,
            z: Math.floor(origin.z + fz * step + fx * w),
          };
          const b = port.getBlock(p);
          if (b && (b.typeId === 'minecraft:grass_block' || b.typeId === 'minecraft:dirt')) {
            const roadBlock = param >= 1 ? 'minecraft:cobblestone' : 'minecraft:grass_path';
            if (port.setBlockType(p, roadBlock)) {
              paved += 1;
              budget.remaining -= 1;
            }
          }
        }
      }
      return { entities: 0, blocks: paved, note: `Estrada (${paved})` };
    }
    case 'elevate_pillar': {
      let placed = 0;
      for (let h = 0; h < 4; h += 1) {
        if (
          tryPlaceTempBlock(
            ctx,
            { x: bx, y: by + h, z: bz },
            'minecraft:quartz_block',
            300,
            AIR_OR_FLUID,
          )
        ) {
          placed += 1;
        }
      }
      port.teleportPlayer({ x: origin.x, y: by + Math.max(1, placed) + 0.2, z: origin.z });
      return { entities: 1, blocks: placed, note: `Pilastra (${placed})` };
    }
    case 'air_platform': {
      let placed = 0;
      for (let dx = -1; dx <= 1; dx += 1) {
        for (let dz = -1; dz <= 1; dz += 1) {
          if (
            tryPlaceTempBlock(
              ctx,
              { x: bx + dx, y: by - 1, z: bz + dz },
              'minecraft:glass',
              360,
              AIR_OR_FLUID,
            )
          ) {
            placed += 1;
          }
        }
      }
      return { entities: 0, blocks: placed, note: `Plataforma aérea (${placed})` };
    }
    case 'light_beacon': {
      const p = { x: bx, y: by + 2, z: bz };
      const lightId = param >= 1 ? 'minecraft:glowstone' : 'minecraft:light_block_15';
      const placed = tryPlaceTempBlock(ctx, p, lightId, 600, new Set(['minecraft:air'])) ? 1 : 0;
      port.addPlayerEffect('night_vision', Math.max(200, ctx.durationTicks), 0);
      return { entities: 1, blocks: placed, note: placed ? 'Farol luminoso' : 'Visão luminosa' };
    }
    case 'extinguish_hazards': {
      if (!config.allowTerrainModification)
        return { entities: 0, blocks: 0, note: 'Terreno protegido' };
      let cleared = 0;
      for (let dx = -3; dx <= 3 && budget.remaining > 0; dx += 1) {
        for (let dy = -1; dy <= 2 && budget.remaining > 0; dy += 1) {
          for (let dz = -3; dz <= 3 && budget.remaining > 0; dz += 1) {
            const p = { x: bx + dx, y: by + dy, z: bz + dz };
            const b = port.getBlock(p);
            if (b && HAZARD_SURFACE_IDS.has(b.typeId) && port.setBlockType(p, 'minecraft:air')) {
              cleared += 1;
              budget.remaining -= 1;
            }
          }
        }
      }
      return { entities: 0, blocks: cleared, note: `Extinção (${cleared})` };
    }
    case 'clean_webs_magma': {
      if (!config.allowTerrainModification)
        return { entities: 0, blocks: 0, note: 'Terreno protegido' };
      let cleaned = 0;
      for (let dx = -3; dx <= 3 && budget.remaining > 0; dx += 1) {
        for (let dy = -1; dy <= 1 && budget.remaining > 0; dy += 1) {
          for (let dz = -3; dz <= 3 && budget.remaining > 0; dz += 1) {
            const p = { x: bx + dx, y: by + dy, z: bz + dz };
            const b = port.getBlock(p);
            const rep = b ? WEB_MAGMA_IDS[b.typeId] : undefined;
            if (rep && port.setBlockType(p, rep)) {
              cleaned += 1;
              budget.remaining -= 1;
            }
          }
        }
      }
      return { entities: 0, blocks: cleaned, note: `Solo purificado (${cleaned})` };
    }
    case 'arch_frame': {
      const perpX = -fz;
      const perpZ = fx;
      let placed = 0;
      for (let w = -2; w <= 2; w += 1) {
        const isEdge = Math.abs(w) === 2;
        const heights = isEdge ? [0, 1, 2] : [2, 3];
        for (const h of heights) {
          const p = {
            x: Math.floor(origin.x + fx * 3 + perpX * w),
            y: by + h,
            z: Math.floor(origin.z + fz * 3 + perpZ * w),
          };
          if (tryPlaceTempBlock(ctx, p, 'minecraft:quartz_bricks', 480, AIR_OR_FLUID)) placed += 1;
        }
      }
      return { entities: 0, blocks: placed, note: `Arco (${placed})` };
    }
    case 'step_terrace': {
      if (!config.allowTerrainModification)
        return { entities: 0, blocks: 0, note: 'Terreno protegido' };
      let placed = 0;
      for (let dx = -2; dx <= 2 && budget.remaining > 0; dx += 1) {
        for (let dz = -2; dz <= 2 && budget.remaining > 0; dz += 1) {
          const p = { x: tx + dx, y: ty, z: tz + dz };
          const b = port.getBlock(p);
          if (b && b.typeId === 'minecraft:air' && port.setBlockType(p, 'minecraft:cobblestone')) {
            placed += 1;
            budget.remaining -= 1;
          }
        }
      }
      return { entities: 0, blocks: placed, note: `Terraço (${placed})` };
    }
  }
}
