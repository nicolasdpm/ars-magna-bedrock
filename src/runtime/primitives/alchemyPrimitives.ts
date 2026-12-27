import type { AlchemyVariant } from '../../domain/spellSchema.js';
import {
  ALCHEMY_TRANSMUTATION_MAP,
  AUTO_SMELT_MAP,
  isProtectedBlock,
  MINEABLE_BLOCK_IDS,
  REVERSE_ALCHEMY_MAP,
  type Vec3,
} from '../worldTables.js';
import {
  accelerateFurnacesInArea,
  applyCopperAndConcreteAlchemy,
  applyOffhandItemAlchemy,
  veinMineBFS,
} from '../worldUtilities.js';
import type { PrimitiveContext, PrimitiveResult } from './primitiveContext.js';

const FOOD_PURIFY_MAP: Readonly<Record<string, string>> = {
  'minecraft:rotten_flesh': 'minecraft:cooked_beef',
  'minecraft:poisonous_potato': 'minecraft:baked_potato',
  'minecraft:spider_eye': 'minecraft:sugar',
  'minecraft:beef': 'minecraft:cooked_beef',
  'minecraft:porkchop': 'minecraft:cooked_porkchop',
  'minecraft:chicken': 'minecraft:cooked_chicken',
  'minecraft:mutton': 'minecraft:cooked_mutton',
  'minecraft:rabbit': 'minecraft:cooked_rabbit',
  'minecraft:cod': 'minecraft:cooked_cod',
  'minecraft:salmon': 'minecraft:cooked_salmon',
  'minecraft:potato': 'minecraft:baked_potato',
  'minecraft:kelp': 'minecraft:dried_kelp',
};

const METAL_ORES: ReadonlySet<string> = new Set([
  'minecraft:iron_ore',
  'minecraft:deepslate_iron_ore',
  'minecraft:gold_ore',
  'minecraft:deepslate_gold_ore',
  'minecraft:copper_ore',
  'minecraft:deepslate_copper_ore',
  'minecraft:ancient_debris',
  'minecraft:nether_gold_ore',
]);

const GEM_ORES: ReadonlySet<string> = new Set([
  'minecraft:diamond_ore',
  'minecraft:deepslate_diamond_ore',
  'minecraft:emerald_ore',
  'minecraft:deepslate_emerald_ore',
  'minecraft:lapis_ore',
  'minecraft:deepslate_lapis_ore',
  'minecraft:amethyst_block',
  'minecraft:budding_amethyst',
]);

const SALT_ORES: ReadonlySet<string> = new Set([
  'minecraft:coal_ore',
  'minecraft:deepslate_coal_ore',
  'minecraft:redstone_ore',
  'minecraft:deepslate_redstone_ore',
  'minecraft:quartz_ore',
]);

function scanBySet(
  center: Vec3,
  targetSet: ReadonlySet<string>,
  radius: number,
  port: PrimitiveContext['port'],
): string[] {
  const r = Math.min(4, Math.max(2, Math.floor(radius)));
  const found: string[] = [];
  const bx = Math.floor(center.x);
  const by = Math.floor(center.y);
  const bz = Math.floor(center.z);
  for (let dx = -r; dx <= r && found.length < 4; dx += 1) {
    for (let dy = -2; dy <= 2 && found.length < 4; dy += 1) {
      for (let dz = -r; dz <= r && found.length < 4; dz += 1) {
        const b = port.getBlock({ x: bx + dx, y: by + dy, z: bz + dz });
        if (b && targetSet.has(b.typeId)) {
          found.push(b.typeId.replace('minecraft:', '').replace('deepslate_', ''));
        }
      }
    }
  }
  return found;
}

export function runAlchemyPrimitive(
  variant: AlchemyVariant,
  ctx: PrimitiveContext,
): PrimitiveResult {
  const { port, config, origin, targetBlock, focalPoint, radius, budget } = ctx;
  const tx = Math.floor(targetBlock.x);
  const ty = Math.floor(targetBlock.y);
  const tz = Math.floor(targetBlock.z);

  switch (variant) {
    case 'furnace_accelerate': {
      const off = port.getOffhandItem()?.typeId;
      const batch = off === 'minecraft:coal' || off === 'minecraft:blaze_powder' ? 16 : 8;
      const forged = accelerateFurnacesInArea(targetBlock, 3, batch, config, port);
      return {
        entities: 0,
        blocks: forged.furnacesHit,
        note:
          forged.itemsSmelted > 0
            ? `Forja: ${forged.itemsSmelted} itens`
            : 'Nenhuma fornalha ativa',
      };
    }
    case 'vein_mine_smelt':
    case 'vein_mine_raw': {
      const auto = variant === 'vein_mine_smelt';
      const mined = veinMineBFS(targetBlock, auto, 16, config, port);
      if (mined > 0) return { entities: 0, blocks: mined, note: `Veio (${mined})` };
      if (!config.allowTerrainModification)
        return { entities: 0, blocks: 0, note: 'Terreno protegido' };
      let broken = 0;
      for (let dx = -1; dx <= 1 && budget.remaining > 0; dx += 1) {
        for (let dz = -1; dz <= 1 && budget.remaining > 0; dz += 1) {
          const p = { x: tx + dx, y: ty, z: tz + dz };
          const b = port.getBlock(p);
          if (b && !isProtectedBlock(b.typeId) && MINEABLE_BLOCK_IDS.has(b.typeId)) {
            const sm = auto ? (AUTO_SMELT_MAP[b.typeId] ?? null) : null;
            if (port.breakBlockWithDrop(p, sm)) {
              broken += 1;
              budget.remaining -= 1;
            }
          }
        }
      }
      return { entities: 0, blocks: broken, note: `Mineração (${broken})` };
    }
    case 'transmute_rock_forward':
    case 'transmute_rock_reverse': {
      if (!config.allowTerrainModification)
        return { entities: 0, blocks: 0, note: 'Terreno protegido' };
      const table =
        variant === 'transmute_rock_forward' ? ALCHEMY_TRANSMUTATION_MAP : REVERSE_ALCHEMY_MAP;
      let changed = 0;
      const r = Math.min(3, Math.max(1, Math.floor(radius * 0.55)));
      for (let dx = -r; dx <= r && budget.remaining > 0; dx += 1) {
        for (let dy = -1; dy <= 1 && budget.remaining > 0; dy += 1) {
          for (let dz = -r; dz <= r && budget.remaining > 0; dz += 1) {
            const p = {
              x: Math.floor(focalPoint.x) + dx,
              y: Math.floor(focalPoint.y) + dy,
              z: Math.floor(focalPoint.z) + dz,
            };
            const b = port.getBlock(p);
            const target = b && !isProtectedBlock(b.typeId) ? table[b.typeId] : undefined;
            if (target && port.setBlockType(p, target)) {
              changed += 1;
              budget.remaining -= 1;
            }
          }
        }
      }
      return { entities: 0, blocks: changed, note: `Transmutação (${changed})` };
    }
    case 'vitrify_sand': {
      if (!config.allowTerrainModification)
        return { entities: 0, blocks: 0, note: 'Terreno protegido' };
      let changed = 0;
      for (let dx = -2; dx <= 2 && budget.remaining > 0; dx += 1) {
        for (let dz = -2; dz <= 2 && budget.remaining > 0; dz += 1) {
          const p = { x: tx + dx, y: ty, z: tz + dz };
          const b = port.getBlock(p);
          if (b && (b.typeId === 'minecraft:sand' || b.typeId === 'minecraft:red_sand')) {
            if (port.setBlockType(p, 'minecraft:glass')) {
              changed += 1;
              budget.remaining -= 1;
            }
          }
        }
      }
      return { entities: 0, blocks: changed, note: `Vitrificação (${changed})` };
    }
    case 'bake_clay_brick': {
      if (!config.allowTerrainModification)
        return { entities: 0, blocks: 0, note: 'Terreno protegido' };
      let changed = 0;
      for (let dx = -2; dx <= 2 && budget.remaining > 0; dx += 1) {
        for (let dz = -2; dz <= 2 && budget.remaining > 0; dz += 1) {
          const p = { x: tx + dx, y: ty, z: tz + dz };
          const b = port.getBlock(p);
          if (b && b.typeId === 'minecraft:clay' && port.setBlockType(p, 'minecraft:brick_block')) {
            changed += 1;
            budget.remaining -= 1;
          } else if (
            b &&
            b.typeId === 'minecraft:mud' &&
            port.setBlockType(p, 'minecraft:mud_bricks')
          ) {
            changed += 1;
            budget.remaining -= 1;
          }
        }
      }
      return { entities: 0, blocks: changed, note: `Cozedura cerâmica (${changed})` };
    }
    case 'copper_oxidize':
    case 'copper_deoxidize': {
      const res = applyCopperAndConcreteAlchemy(
        targetBlock,
        3,
        variant === 'copper_deoxidize',
        config,
        port,
        budget.remaining,
      );
      const tot = res.copperChanged + res.concreteHardened;
      budget.remaining = Math.max(0, budget.remaining - tot);
      return {
        entities: 0,
        blocks: tot,
        note: `Cobre:${res.copperChanged} Conc:${res.concreteHardened}`,
      };
    }
    case 'concrete_harden': {
      const res = applyCopperAndConcreteAlchemy(
        targetBlock,
        3,
        false,
        config,
        port,
        budget.remaining,
      );
      budget.remaining = Math.max(0, budget.remaining - res.concreteHardened - res.copperChanged);
      return {
        entities: 0,
        blocks: res.concreteHardened,
        note: `Concreto (${res.concreteHardened})`,
      };
    }
    case 'distill_offhand': {
      const res = applyOffhandItemAlchemy(port);
      return {
        entities: res.transformed ? 1 : 0,
        blocks: 0,
        note: res.resultId
          ? `Destilado → ${res.resultId.replace('minecraft:', '')}`
          : 'Segure item destilável',
      };
    }
    case 'freeze_water':
    case 'solidify_lava':
    case 'melt_ice': {
      if (!config.allowTerrainModification)
        return { entities: 0, blocks: 0, note: 'Terreno protegido' };
      let changed = 0;
      for (let dx = -2; dx <= 2 && budget.remaining > 0; dx += 1) {
        for (let dy = -1; dy <= 0 && budget.remaining > 0; dy += 1) {
          for (let dz = -2; dz <= 2 && budget.remaining > 0; dz += 1) {
            const p = { x: tx + dx, y: ty + dy, z: tz + dz };
            const b = port.getBlock(p);
            if (!b) continue;
            if (
              variant === 'freeze_water' &&
              (b.typeId === 'minecraft:water' || b.typeId === 'minecraft:flowing_water')
            ) {
              if (port.setBlockType(p, 'minecraft:packed_ice')) {
                changed += 1;
                budget.remaining -= 1;
              }
            } else if (
              variant === 'solidify_lava' &&
              (b.typeId === 'minecraft:lava' || b.typeId === 'minecraft:flowing_lava')
            ) {
              if (port.setBlockType(p, 'minecraft:obsidian')) {
                changed += 1;
                budget.remaining -= 1;
              }
            } else if (
              variant === 'melt_ice' &&
              (b.typeId === 'minecraft:ice' ||
                b.typeId === 'minecraft:packed_ice' ||
                b.typeId === 'minecraft:snow_layer')
            ) {
              if (
                port.setBlockType(
                  p,
                  b.typeId === 'minecraft:snow_layer' ? 'minecraft:air' : 'minecraft:water',
                )
              ) {
                changed += 1;
                budget.remaining -= 1;
              }
            }
          }
        }
      }
      return { entities: 0, blocks: changed, note: `Estado (${changed})` };
    }
    case 'purify_food_digestion': {
      const off = port.getOffhandItem();
      const target = off ? FOOD_PURIFY_MAP[off.typeId] : undefined;
      if (off && target && port.replaceOffhandItem(target, off.amount)) {
        port.restorePlayerHunger(4);
        return {
          entities: 1,
          blocks: 0,
          note: `2ª Digestão → ${target.replace('minecraft:', '')}`,
        };
      }
      port.restorePlayerHunger(6);
      return { entities: 1, blocks: 0, note: 'Nutrição restaurada' };
    }
    case 'extract_quintessence': {
      port.addPlayerEffect('absorption', 300, 1);
      port.addPlayerEffect('regeneration', 160, 0);
      return { entities: 1, blocks: 0, note: 'Quinta Essência extraída' };
    }
    case 'sonar_metals': {
      const found = scanBySet(origin, METAL_ORES, radius, port);
      return {
        entities: 0,
        blocks: 0,
        note: found.length ? `Metais: ${found.join(', ')}` : 'Sem metais próximos',
      };
    }
    case 'sonar_gems': {
      const found = scanBySet(origin, GEM_ORES, radius, port);
      return {
        entities: 0,
        blocks: 0,
        note: found.length ? `Gemas: ${found.join(', ')}` : 'Sem gemas próximas',
      };
    }
    case 'sonar_salts': {
      const found = scanBySet(origin, SALT_ORES, radius, port);
      return {
        entities: 0,
        blocks: 0,
        note: found.length ? `Sais: ${found.join(', ')}` : 'Sem sais próximos',
      };
    }
    case 'sonar_cavities': {
      let voids = 0;
      const bx = Math.floor(origin.x);
      const by = Math.floor(origin.y);
      const bz = Math.floor(origin.z);
      for (let dx = -3; dx <= 3; dx += 1) {
        for (let dy = -3; dy <= -1; dy += 1) {
          for (let dz = -3; dz <= 3; dz += 1) {
            if (port.getBlock({ x: bx + dx, y: by + dy, z: bz + dz })?.typeId === 'minecraft:air')
              voids += 1;
          }
        }
      }
      return {
        entities: 0,
        blocks: 0,
        note: voids > 0 ? `Cavidades abaixo: ${voids}` : 'Rocha compacta',
      };
    }
  }
}
