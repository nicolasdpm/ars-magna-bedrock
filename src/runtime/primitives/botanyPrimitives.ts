import type { BotanyVariant } from '../../domain/spellSchema.js';
import { CROP_MAX_GROWTH, NATURAL_LOG_IDS, SOIL_BLOCK_IDS } from '../worldTables.js';
import { fellNaturalTreeBFS, harvestAndReplantCrops } from '../worldUtilities.js';
import type { PrimitiveContext, PrimitiveResult } from './primitiveContext.js';

const UNDERBRUSH_IDS: ReadonlySet<string> = new Set([
  'minecraft:short_grass',
  'minecraft:tall_grass',
  'minecraft:vine',
  'minecraft:snow_layer',
]);

const HERB_FLOWER_IDS: ReadonlySet<string> = new Set([
  'minecraft:poppy',
  'minecraft:dandelion',
  'minecraft:brown_mushroom',
  'minecraft:red_mushroom',
  'minecraft:azalea',
  'minecraft:glow_lichen',
]);

const SAPLING_GRAFT_CYCLE: Readonly<Record<string, string>> = {
  'minecraft:oak_sapling': 'minecraft:birch_sapling',
  'minecraft:birch_sapling': 'minecraft:spruce_sapling',
  'minecraft:spruce_sapling': 'minecraft:jungle_sapling',
  'minecraft:jungle_sapling': 'minecraft:acacia_sapling',
  'minecraft:acacia_sapling': 'minecraft:dark_oak_sapling',
  'minecraft:dark_oak_sapling': 'minecraft:cherry_sapling',
  'minecraft:cherry_sapling': 'minecraft:mangrove_propagule',
  'minecraft:mangrove_propagule': 'minecraft:oak_sapling',
  'minecraft:oak_log': 'minecraft:birch_log',
  'minecraft:birch_log': 'minecraft:spruce_log',
  'minecraft:spruce_log': 'minecraft:dark_oak_log',
  'minecraft:dark_oak_log': 'minecraft:cherry_log',
  'minecraft:cherry_log': 'minecraft:oak_log',
};

export function runBotanyPrimitive(variant: BotanyVariant, ctx: PrimitiveContext): PrimitiveResult {
  const { port, config, origin, targetBlock, radius, budget } = ctx;
  const bx = Math.floor(origin.x);
  const by = Math.floor(origin.y);
  const bz = Math.floor(origin.z);
  const tx = Math.floor(targetBlock.x);
  const ty = Math.floor(targetBlock.y);
  const tz = Math.floor(targetBlock.z);

  switch (variant) {
    case 'fell_tree_bfs': {
      const tree = fellNaturalTreeBFS(targetBlock, config, port, true);
      if (tree.felled > 0) {
        return {
          entities: 0,
          blocks: tree.felled,
          note: `Árvore: ${tree.felled} toras${tree.replanted ? ' + muda' : ''}`,
        };
      }
      if (tree.blockedReason === 'missing_leaves') {
        return { entities: 0, blocks: 0, note: 'Proteção: <4 folhas naturais' };
      }
      return { entities: 0, blocks: 0, note: 'Nenhuma árvore natural' };
    }
    case 'prune_underbrush': {
      if (!config.allowTerrainModification)
        return { entities: 0, blocks: 0, note: 'Terreno protegido' };
      let pruned = 0;
      for (let dx = -3; dx <= 3 && budget.remaining > 0; dx += 1) {
        for (let dy = -1; dy <= 2 && budget.remaining > 0; dy += 1) {
          for (let dz = -3; dz <= 3 && budget.remaining > 0; dz += 1) {
            const p = { x: bx + dx, y: by + dy, z: bz + dz };
            const b = port.getBlock(p);
            if (b && UNDERBRUSH_IDS.has(b.typeId) && port.setBlockType(p, 'minecraft:air')) {
              pruned += 1;
              budget.remaining -= 1;
            }
          }
        }
      }
      return { entities: 0, blocks: pruned, note: `Poda seletiva (${pruned})` };
    }
    case 'graft_insertio': {
      if (!config.allowTerrainModification)
        return { entities: 0, blocks: 0, note: 'Terreno protegido' };
      let grafted = 0;
      for (let dx = -2; dx <= 2 && budget.remaining > 0; dx += 1) {
        for (let dy = -1; dy <= 2 && budget.remaining > 0; dy += 1) {
          for (let dz = -2; dz <= 2 && budget.remaining > 0; dz += 1) {
            const p = { x: tx + dx, y: ty + dy, z: tz + dz };
            const b = port.getBlock(p);
            const nextId = b ? SAPLING_GRAFT_CYCLE[b.typeId] : undefined;
            if (nextId && port.setBlockType(p, nextId)) {
              grafted += 1;
              budget.remaining -= 1;
            }
          }
        }
      }
      return { entities: 0, blocks: grafted, note: `Insertio (${grafted} enxertos)` };
    }
    case 'grow_sapling': {
      let grown = 0;
      for (let dx = -2; dx <= 2 && budget.remaining > 0; dx += 1) {
        for (let dz = -2; dz <= 2 && budget.remaining > 0; dz += 1) {
          const p = { x: tx + dx, y: ty, z: tz + dz };
          const b = port.getBlock(p);
          if (b?.typeId.endsWith('_sapling')) {
            const trunk = b.typeId.replace('_sapling', '_log');
            for (let h = 0; h < 4 && budget.remaining > 0; h += 1) {
              const up = { x: p.x, y: p.y + h, z: p.z };
              const ub = port.getBlock(up);
              if (
                ub &&
                (h === 0 || ub.typeId === 'minecraft:air') &&
                port.setBlockType(up, trunk)
              ) {
                grown += 1;
                budget.remaining -= 1;
              }
            }
          }
        }
      }
      return { entities: 0, blocks: grown, note: `Tronco germinado (${grown})` };
    }
    case 'till_soil': {
      if (!config.allowTerrainModification)
        return { entities: 0, blocks: 0, note: 'Terreno protegido' };
      let tilled = 0;
      for (let dx = -2; dx <= 2 && budget.remaining > 0; dx += 1) {
        for (let dz = -2; dz <= 2 && budget.remaining > 0; dz += 1) {
          const p = { x: tx + dx, y: ty, z: tz + dz };
          const b = port.getBlock(p);
          const above = port.getBlock({ x: p.x, y: p.y + 1, z: p.z });
          if (
            b &&
            (b.typeId === 'minecraft:dirt' || b.typeId === 'minecraft:grass_block') &&
            above?.typeId === 'minecraft:air' &&
            port.setBlockType(p, 'minecraft:farmland')
          ) {
            tilled += 1;
            budget.remaining -= 1;
          }
        }
      }
      return { entities: 0, blocks: tilled, note: `Solo arado (${tilled})` };
    }
    case 'irrigate_soil': {
      if (!config.allowTerrainModification || budget.remaining <= 0)
        return { entities: 0, blocks: 0, note: 'Terreno protegido' };
      const p = { x: tx, y: ty, z: tz };
      const existing = port.getBlock(p);
      const allowed =
        existing !== null &&
        (existing.typeId === 'minecraft:air' ||
          existing.typeId === 'minecraft:dirt' ||
          existing.typeId === 'minecraft:grass_block' ||
          existing.typeId === 'minecraft:sand' ||
          existing.typeId === 'minecraft:gravel' ||
          existing.typeId === 'minecraft:water');
      if (!allowed) {
        return { entities: 0, blocks: 0, note: 'Bloco não irrigável' };
      }
      const ok = port.setBlockType(p, 'minecraft:water');
      if (ok) budget.remaining -= 1;
      return { entities: 0, blocks: ok ? 1 : 0, note: ok ? 'Fonte de irrigação' : 'Bloqueado' };
    }
    case 'ripen_crops': {
      const r = Math.min(6, Math.max(2, Math.floor(radius)));
      let grown = 0;
      for (let dx = -r; dx <= r && budget.remaining > 0; dx += 1) {
        for (let dy = -1; dy <= 1 && budget.remaining > 0; dy += 1) {
          for (let dz = -r; dz <= r && budget.remaining > 0; dz += 1) {
            const p = { x: bx + dx, y: by + dy, z: bz + dz };
            const b = port.getBlock(p);
            const spec = b ? CROP_MAX_GROWTH[b.typeId] : undefined;
            if (
              b &&
              spec &&
              (b.growth ?? 0) < spec.max &&
              port.setBlockGrowth(p, b.typeId, spec.max)
            ) {
              grown += 1;
              budget.remaining -= 1;
            }
          }
        }
      }
      return { entities: 0, blocks: grown, note: `Safras maduras (${grown})` };
    }
    case 'harvest_replant': {
      const res = harvestAndReplantCrops(
        origin,
        Math.min(6, Math.floor(radius)),
        true,
        port,
        budget.remaining,
      );
      const total = res.grown + res.harvested;
      budget.remaining = Math.max(0, budget.remaining - total);
      return { entities: 0, blocks: total, note: `Colh:${res.harvested} Cresc:${res.grown}` };
    }
    case 'charcoal_burn': {
      const off = port.getOffhandItem();
      if (off && NATURAL_LOG_IDS.has(off.typeId)) {
        const ok = port.replaceOffhandItem('minecraft:charcoal', off.amount);
        return {
          entities: ok ? 1 : 0,
          blocks: 0,
          note: ok ? `Carvoaria: ${off.amount} carvão` : 'Falhou',
        };
      }
      port.spawnItemDrop('minecraft:charcoal', { x: origin.x, y: origin.y + 0.5, z: origin.z }, 1);
      return { entities: 1, blocks: 0, note: 'Carvão vegetal destilado' };
    }
    case 'sporulate_moss':
    case 'sporulate_mycelium': {
      if (!config.allowTerrainModification)
        return { entities: 0, blocks: 0, note: 'Terreno protegido' };
      const targetMat =
        variant === 'sporulate_moss' ? 'minecraft:moss_block' : 'minecraft:mycelium';
      let changed = 0;
      for (let dx = -2; dx <= 2 && budget.remaining > 0; dx += 1) {
        for (let dz = -2; dz <= 2 && budget.remaining > 0; dz += 1) {
          const p = { x: tx + dx, y: ty, z: tz + dz };
          const b = port.getBlock(p);
          if (
            b &&
            (SOIL_BLOCK_IDS.has(b.typeId) ||
              b.typeId === 'minecraft:stone' ||
              b.typeId === 'minecraft:cobblestone')
          ) {
            if (port.setBlockType(p, targetMat)) {
              changed += 1;
              budget.remaining -= 1;
            }
          }
        }
      }
      return { entities: 0, blocks: changed, note: `Esporulação (${changed})` };
    }
    case 'aquatic_kelp': {
      let placed = 0;
      for (let dx = -2; dx <= 2 && budget.remaining > 0; dx += 1) {
        for (let dz = -2; dz <= 2 && budget.remaining > 0; dz += 1) {
          const p = { x: bx + dx, y: by, z: bz + dz };
          const b = port.getBlock(p);
          const below = port.getBlock({ x: p.x, y: p.y - 1, z: p.z });
          if (
            b?.typeId === 'minecraft:air' &&
            below?.typeId === 'minecraft:water' &&
            port.setBlockType(p, 'minecraft:waterlily')
          ) {
            placed += 1;
            budget.remaining -= 1;
          }
        }
      }
      return { entities: 0, blocks: placed, note: `Flora aquática (${placed})` };
    }
    case 'herbal_extract': {
      let herbs = 0;
      for (let dx = -3; dx <= 3 && budget.remaining > 0; dx += 1) {
        for (let dy = -1; dy <= 1 && budget.remaining > 0; dy += 1) {
          for (let dz = -3; dz <= 3 && budget.remaining > 0; dz += 1) {
            const p = { x: bx + dx, y: by + dy, z: bz + dz };
            const b = port.getBlock(p);
            if (b && HERB_FLOWER_IDS.has(b.typeId) && port.breakBlockWithDrop(p, null)) {
              herbs += 1;
              budget.remaining -= 1;
            }
          }
        }
      }
      const heal = Math.min(12, 2 + herbs * 2);
      port.healPlayer(heal);
      return { entities: 1, blocks: herbs, note: `Extração herbal (+${heal} HP)` };
    }
    case 'living_hedge': {
      if (!config.allowTerrainModification)
        return { entities: 0, blocks: 0, note: 'Terreno protegido' };
      let placed = 0;
      for (let dx = -2; dx <= 2 && budget.remaining > 0; dx += 1) {
        for (let dz = -2; dz <= 2 && budget.remaining > 0; dz += 1) {
          if (Math.abs(dx) !== 2 && Math.abs(dz) !== 2) continue;
          const p = { x: bx + dx, y: by, z: bz + dz };
          const b = port.getBlock(p);
          if (b?.typeId === 'minecraft:air' && port.setBlockType(p, 'minecraft:azalea')) {
            placed += 1;
            budget.remaining -= 1;
          }
        }
      }
      return { entities: 0, blocks: placed, note: `Sebe viva (${placed})` };
    }
    case 'clear_crop_snow': {
      if (!config.allowTerrainModification)
        return { entities: 0, blocks: 0, note: 'Terreno protegido' };
      let cleared = 0;
      for (let dx = -3; dx <= 3 && budget.remaining > 0; dx += 1) {
        for (let dz = -3; dz <= 3 && budget.remaining > 0; dz += 1) {
          const p = { x: bx + dx, y: by, z: bz + dz };
          const b = port.getBlock(p);
          if (b && (b.typeId === 'minecraft:snow_layer' || b.typeId === 'minecraft:ice')) {
            const rep = b.typeId === 'minecraft:ice' ? 'minecraft:water' : 'minecraft:air';
            if (port.setBlockType(p, rep)) {
              cleared += 1;
              budget.remaining -= 1;
            }
          }
        }
      }
      return { entities: 0, blocks: cleared, note: `Degelo agrário (${cleared})` };
    }
    case 'propagate_flowers': {
      let planted = 0;
      for (let dx = -2; dx <= 2 && budget.remaining > 0; dx += 1) {
        for (let dz = -2; dz <= 2 && budget.remaining > 0; dz += 1) {
          if ((dx + dz) % 2 !== 0) continue;
          const p = { x: bx + dx, y: by, z: bz + dz };
          const b = port.getBlock(p);
          const below = port.getBlock({ x: p.x, y: p.y - 1, z: p.z });
          if (b?.typeId === 'minecraft:air' && below?.typeId === 'minecraft:grass_block') {
            const flower = dx >= 0 ? 'minecraft:poppy' : 'minecraft:dandelion';
            if (port.setBlockType(p, flower)) {
              planted += 1;
              budget.remaining -= 1;
            }
          }
        }
      }
      return { entities: 0, blocks: planted, note: `Florada (${planted})` };
    }
    case 'nether_fungus_garden': {
      let placed = 0;
      for (let dx = -1; dx <= 1 && budget.remaining > 0; dx += 1) {
        for (let dz = -1; dz <= 1 && budget.remaining > 0; dz += 1) {
          const p = { x: tx + dx, y: ty + 1, z: tz + dz };
          const b = port.getBlock(p);
          if (b?.typeId === 'minecraft:air') {
            const fung =
              (dx + dz) % 2 === 0 ? 'minecraft:crimson_fungus' : 'minecraft:warped_fungus';
            if (port.setBlockType(p, fung)) {
              placed += 1;
              budget.remaining -= 1;
            }
          }
        }
      }
      return { entities: 0, blocks: placed, note: `Micélio ígneo (${placed})` };
    }
    case 'bamboo_reeds_surge': {
      let grown = 0;
      for (let dx = -2; dx <= 2 && budget.remaining > 0; dx += 1) {
        for (let dz = -2; dz <= 2 && budget.remaining > 0; dz += 1) {
          const p = { x: tx + dx, y: ty, z: tz + dz };
          const b = port.getBlock(p);
          if (b && (b.typeId === 'minecraft:bamboo' || b.typeId === 'minecraft:reeds')) {
            const up = { x: p.x, y: p.y + 1, z: p.z };
            if (port.getBlock(up)?.typeId === 'minecraft:air' && port.setBlockType(up, b.typeId)) {
              grown += 1;
              budget.remaining -= 1;
            }
          }
        }
      }
      return { entities: 0, blocks: grown, note: `Colmos elevados (${grown})` };
    }
    case 'berry_bloom': {
      let bloom = 0;
      for (let dx = -3; dx <= 3 && budget.remaining > 0; dx += 1) {
        for (let dz = -3; dz <= 3 && budget.remaining > 0; dz += 1) {
          const p = { x: bx + dx, y: by, z: bz + dz };
          const b = port.getBlock(p);
          if (b?.typeId === 'minecraft:sweet_berry_bush' && port.setBlockGrowth(p, b.typeId, 3)) {
            bloom += 1;
            budget.remaining -= 1;
          }
        }
      }
      port.restorePlayerHunger(3);
      return { entities: 1, blocks: bloom, note: `Bagas maduras (${bloom})` };
    }
    case 'dry_farmland_cover': {
      port.addPlayerEffect('regeneration', Math.min(200, ctx.durationTicks), 0);
      let boosted = 0;
      for (let dx = -2; dx <= 2 && budget.remaining > 0; dx += 1) {
        for (let dz = -2; dz <= 2 && budget.remaining > 0; dz += 1) {
          const p = { x: tx + dx, y: ty, z: tz + dz };
          const b = port.getBlock(p);
          if (b?.typeId === 'minecraft:farmland' && port.setBlockType(p, 'minecraft:moss_block')) {
            boosted += 1;
            budget.remaining -= 1;
          }
        }
      }
      return { entities: 1, blocks: boosted, note: `Cobertura fértil (${boosted})` };
    }
  }
}
