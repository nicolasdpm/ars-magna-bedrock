import { getAlphabetEntry } from '../../domain/lullianCanon.js';
import type { InstrumentMusicVariant } from '../../domain/spellSchema.js';
import { applyHarmonicRedstonePulse } from '../worldUtilities.js';
import type { PrimitiveContext, PrimitiveResult } from './primitiveContext.js';

const COMPACT_RECIPES: Readonly<
  Record<string, { readonly result: string; readonly cost: number }>
> = {
  'minecraft:iron_nugget': { result: 'minecraft:iron_ingot', cost: 9 },
  'minecraft:gold_nugget': { result: 'minecraft:gold_ingot', cost: 9 },
  'minecraft:iron_ingot': { result: 'minecraft:iron_block', cost: 9 },
  'minecraft:gold_ingot': { result: 'minecraft:gold_block', cost: 9 },
  'minecraft:copper_ingot': { result: 'minecraft:copper_block', cost: 9 },
  'minecraft:diamond': { result: 'minecraft:diamond_block', cost: 9 },
  'minecraft:emerald': { result: 'minecraft:emerald_block', cost: 9 },
  'minecraft:lapis_lazuli': { result: 'minecraft:lapis_block', cost: 9 },
  'minecraft:redstone': { result: 'minecraft:redstone_block', cost: 9 },
  'minecraft:coal': { result: 'minecraft:coal_block', cost: 9 },
  'minecraft:wheat': { result: 'minecraft:hay_block', cost: 9 },
};

const UNPACK_RECIPES: Readonly<
  Record<string, { readonly result: string; readonly yieldCount: number }>
> = {
  'minecraft:iron_block': { result: 'minecraft:iron_ingot', yieldCount: 9 },
  'minecraft:gold_block': { result: 'minecraft:gold_ingot', yieldCount: 9 },
  'minecraft:copper_block': { result: 'minecraft:copper_ingot', yieldCount: 9 },
  'minecraft:diamond_block': { result: 'minecraft:diamond', yieldCount: 9 },
  'minecraft:emerald_block': { result: 'minecraft:emerald', yieldCount: 9 },
  'minecraft:lapis_block': { result: 'minecraft:lapis_lazuli', yieldCount: 9 },
  'minecraft:redstone_block': { result: 'minecraft:redstone', yieldCount: 9 },
  'minecraft:coal_block': { result: 'minecraft:coal', yieldCount: 9 },
  'minecraft:hay_block': { result: 'minecraft:wheat', yieldCount: 9 },
};

export function runInstrumentMusicPrimitive(
  variant: InstrumentMusicVariant,
  ctx: PrimitiveContext,
): PrimitiveResult {
  const { port, targets, origin, targetBlock, radius, power, durationTicks, spec } = ctx;

  switch (variant) {
    case 'repair_offhand':
    case 'repair_armor':
    case 'repair_mainhand': {
      const hasMetal =
        port.getOffhandItem()?.typeId === 'minecraft:iron_ingot' ||
        port.getOffhandItem()?.typeId === 'minecraft:gold_ingot';
      const amt = Math.round((20 + power) * (hasMetal ? 2 : 1));
      const repaired = port.repairEquippedItem(amt);
      return {
        entities: 1,
        blocks: 0,
        note: repaired ? `Reparo (+${amt})` : 'Equipamento íntegro',
      };
    }
    case 'redstone_pulse': {
      const pulsed = applyHarmonicRedstonePulse(targetBlock, Math.max(4, radius), port);
      return { entities: 0, blocks: pulsed, note: `Pulso redstone (${pulsed})` };
    }
    case 'musurgia_haste_chord': {
      port.playSound('note.harp', 1.0, 0.85);
      port.playSound('note.harp', 1.5, 0.65); // Pythagorean fifth 3:2
      port.addPlayerEffect('haste', Math.max(200, durationTicks), 1);
      port.addPlayerEffect('speed', Math.max(160, durationTicks), 0);
      return { entities: 1, blocks: 0, note: 'Acorde 3:2 (Celeridade)' };
    }
    case 'musurgia_sonic_disrupt': {
      port.playSound('block.bell.hit', 0.75, 0.9);
      let dazed = 0;
      for (const e of targets) {
        if (e.isHostile) {
          port.addEntityEffect(e.id, 'slowness', 120, 1);
          port.damageEntity(e.id, Math.max(2, power * 0.5), 'magic');
          dazed += 1;
        }
      }
      return { entities: dazed, blocks: 0, note: `Dissonância sônica (${dazed})` };
    }
    case 'compact_items': {
      const off = port.getOffhandItem();
      const recipe = off ? COMPACT_RECIPES[off.typeId] : undefined;
      if (off && recipe && off.amount >= recipe.cost) {
        const blocks = Math.floor(off.amount / recipe.cost);
        const rem = off.amount % recipe.cost;
        port.replaceOffhandItem(recipe.result, blocks);
        if (rem > 0) port.spawnItemDrop(off.typeId, origin, rem);
        return { entities: 1, blocks, note: `Compactado: ${blocks}×` };
      }
      return { entities: 0, blocks: 0, note: 'Requer 9 itens compactáveis' };
    }
    case 'unpack_items': {
      const off = port.getOffhandItem();
      const recipe = off ? UNPACK_RECIPES[off.typeId] : undefined;
      if (off && recipe && off.amount >= 1) {
        port.consumeOffhandItem(1);
        port.spawnItemDrop(
          recipe.result,
          { x: origin.x, y: origin.y + 0.5, z: origin.z },
          recipe.yieldCount,
        );
        return { entities: 1, blocks: 0, note: `Descompactado → ${recipe.yieldCount}` };
      }
      return { entities: 0, blocks: 0, note: 'Requer bloco compactado' };
    }
    case 'magnet_all_drops':
    case 'magnet_xp_only':
    case 'magnet_ores_only':
    case 'collect_to_inventory': {
      let pulled = 0;
      for (const e of targets) {
        const match =
          variant === 'magnet_xp_only'
            ? e.typeId === 'minecraft:xp_orb'
            : e.isItem || e.typeId === 'minecraft:xp_orb';
        if (match && port.teleportEntity(e.id, { x: origin.x, y: origin.y + 0.35, z: origin.z })) {
          pulled += 1;
        }
      }
      return { entities: pulled, blocks: 0, note: `Atração (${pulled})` };
    }
    case 'lens_deep_scan': {
      const target = port.raycastEntity(18) ?? targets[0];
      const letter = getAlphabetEntry(spec.letters[0] ?? 'B');
      return {
        entities: target ? 1 : 0,
        blocks: 0,
        note: target
          ? `Speculum: ${target.typeId.replace('minecraft:', '')} [${letter.questionLatin}]`
          : `Sem alvo [${letter.questionLatin}]`,
      };
    }
    case 'compass_mark': {
      return {
        entities: 1,
        blocks: 0,
        note: `Locus: ${Math.floor(origin.x)}, ${Math.floor(origin.y)}, ${Math.floor(origin.z)}`,
      };
    }
    case 'bell_rally_ward': {
      port.playSound('block.bell.hit', 1.2, 0.9);
      port.addPlayerEffect('resistance', 180, 0);
      return { entities: 1, blocks: 0, note: 'Sino de vigília' };
    }
    case 'lamp_illumination_wave': {
      const pulsed = applyHarmonicRedstonePulse(origin, Math.max(5, radius), port);
      port.addPlayerEffect('night_vision', 300, 0);
      return { entities: 1, blocks: pulsed, note: `Onda luminosa (${pulsed})` };
    }
    case 'note_scale_diatonic': {
      port.playSound('note.chime', 1.0, 0.8);
      port.playSound('note.chime', 1.125, 0.65); // 9:8 tone
      port.addPlayerEffect('speed', 160, 0);
      return { entities: 1, blocks: 0, note: 'Razão 9:8 (Tonus)' };
    }
    case 'note_scale_fifths': {
      port.playSound('note.harp', 1.0, 0.8);
      port.playSound('note.harp', 1.333, 0.65); // 4:3 diatessaron
      port.addPlayerEffect('haste', 180, 0);
      return { entities: 1, blocks: 0, note: 'Razão 4:3 (Diatessaron)' };
    }
    case 'furnace_fuel_spark': {
      port.addPlayerEffect('fire_resistance', 120, 0);
      return { entities: 1, blocks: 0, note: 'Centelha ígnea preparada' };
    }
    case 'inventory_condense_food': {
      port.restorePlayerHunger(6);
      port.addPlayerEffect('saturation', 60, 0);
      return { entities: 1, blocks: 0, note: 'Provisões condensadas' };
    }
  }
}
