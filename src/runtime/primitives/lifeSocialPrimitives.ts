import type { LifeSocialVariant } from '../../domain/spellSchema.js';
import { normalizeVector } from '../worldTables.js';
import { applyPastoralCare } from '../worldUtilities.js';
import type { PrimitiveContext, PrimitiveResult } from './primitiveContext.js';

export function runLifeSocialPrimitive(
  variant: LifeSocialVariant,
  ctx: PrimitiveContext,
): PrimitiveResult {
  const { port, targets, origin, power, durationTicks } = ctx;

  switch (variant) {
    case 'purge_to_absorption': {
      const cleared = port.clearNegativePlayerEffects();
      port.addPlayerEffect('absorption', Math.max(200, durationTicks), cleared > 1 ? 1 : 0);
      port.healPlayer(Math.max(4, Math.round(power * 0.6)));
      return { entities: 1, blocks: 0, note: `Purga→Absorção (${cleared})` };
    }
    case 'sanctuary_aura': {
      port.addPlayerEffect('regeneration', Math.max(160, durationTicks), 0);
      port.addPlayerEffect('resistance', Math.max(160, durationTicks), 0);
      let allies = 1;
      for (const e of targets) {
        if (!e.isHostile && !e.isItem && !e.isPlayer) {
          port.addEntityEffect(e.id, 'resistance', Math.max(120, durationTicks), 0);
          allies += 1;
        }
      }
      return { entities: allies, blocks: 0, note: `Santuário (${allies})` };
    }
    case 'aqua_fatua_clear_sight': {
      port.clearNegativePlayerEffects();
      port.addPlayerEffect('night_vision', Math.max(400, durationTicks * 3), 0);
      return { entities: 1, blocks: 0, note: 'Aqua Fatua: visão límpida' };
    }
    case 'thermal_aquatic_ward': {
      port.addPlayerEffect('fire_resistance', Math.max(240, durationTicks * 2), 0);
      port.addPlayerEffect('water_breathing', Math.max(240, durationTicks * 2), 0);
      return { entities: 1, blocks: 0, note: 'Escudo térmico/aquático' };
    }
    case 'discern_spirits': {
      let seen = 0;
      for (const e of targets) {
        if (e.isHostile) {
          port.addEntityEffect(e.id, 'weakness', 140, 0);
          seen += 1;
        }
      }
      port.addPlayerEffect('slow_falling', 140, 0);
      return { entities: seen + 1, blocks: 0, note: `Espíritos discernidos (${seen})` };
    }
    case 'affatus_pacify': {
      let calmed = 0;
      for (const e of targets) {
        if (e.typeId === 'minecraft:creeper' || e.isHostile) {
          const away = normalizeVector({
            x: e.location.x - origin.x,
            y: 0.25,
            z: e.location.z - origin.z,
          });
          port.applyEntityImpulse(e.id, { x: away.x * 1.1, y: 0.35, z: away.z * 1.1 });
          port.addEntityEffect(e.id, 'slowness', 100, 1);
          calmed += 1;
        }
      }
      return { entities: calmed, blocks: 0, note: `Voz Affatus (${calmed})` };
    }
    case 'pastoral_care_shear': {
      const care = applyPastoralCare(targets, Math.max(4, Math.round(power * 0.8)), port);
      return {
        entities: care.healed,
        blocks: 0,
        note: care.sheared > 0 ? `Tosquia (${care.sheared})` : `Cura pastoral (${care.healed})`,
      };
    }
    case 'herd_gather': {
      let gathered = 0;
      for (const e of targets) {
        if (e.isHostile || e.isItem || e.isPlayer) continue;
        if (port.teleportEntity(e.id, { x: origin.x + 1, y: origin.y + 0.2, z: origin.z + 1 })) {
          gathered += 1;
        }
      }
      return { entities: gathered, blocks: 0, note: `Rebanho reunido (${gathered})` };
    }
    case 'civic_villager_bless': {
      let blessed = 0;
      for (const e of targets) {
        if (
          e.typeId.includes('villager') ||
          e.typeId === 'minecraft:wandering_trader' ||
          e.typeId === 'minecraft:iron_golem'
        ) {
          port.healEntity(e.id, 10);
          port.addEntityEffect(e.id, 'resistance', 300, 1);
          blessed += 1;
        }
      }
      port.playSound('block.bell.hit', 1.1, 0.7);
      return { entities: Math.max(1, blessed), blocks: 0, note: `Bênção cívica (${blessed})` };
    }
    case 'satiety_banquet': {
      port.restorePlayerHunger(10);
      port.healPlayer(4);
      return { entities: 1, blocks: 0, note: 'Banquete de saciedade' };
    }
    case 'summon_allay':
    case 'summon_snow_golem':
    case 'summon_wolf':
    case 'summon_bee':
    case 'summon_iron_golem': {
      const entityMap = {
        summon_allay: { id: 'minecraft:allay', ttl: 450, label: 'Allay' },
        summon_snow_golem: { id: 'minecraft:snow_golem', ttl: 400, label: 'Golem de Neve' },
        summon_wolf: { id: 'minecraft:wolf', ttl: 420, label: 'Lobo' },
        summon_bee: { id: 'minecraft:bee', ttl: 360, label: 'Abelha' },
        summon_iron_golem: { id: 'minecraft:iron_golem', ttl: 300, label: 'Golem de Ferro' },
      } as const;
      const spec = entityMap[variant];
      const allyId = port.summonTemporaryAlly(
        spec.id,
        { x: origin.x + 1, y: origin.y + 1, z: origin.z },
        spec.ttl,
      );
      return {
        entities: allyId ? 1 : 0,
        blocks: 0,
        note: allyId ? `${spec.label} invocado` : 'Limite de aliados',
      };
    }
    case 'cleanse_curses': {
      const c = port.clearNegativePlayerEffects();
      port.addPlayerEffect('speed', 120, 0);
      return { entities: 1, blocks: 0, note: `Malefícios limpos (${c})` };
    }
    case 'mend_poison_wither': {
      const c = port.clearNegativePlayerEffects();
      port.addPlayerEffect('regeneration', 200, 1);
      return { entities: 1, blocks: 0, note: `Antídoto vital (${c})` };
    }
    case 'heal_burst': {
      const amt = Math.max(6, Math.round(power * 0.95));
      port.healPlayer(amt);
      return { entities: 1, blocks: 0, note: `Cura radiante (+${amt} HP)` };
    }
    case 'vital_shield_regen': {
      port.addPlayerEffect('resistance', Math.max(200, durationTicks), 1);
      port.addPlayerEffect('regeneration', Math.max(120, durationTicks), 0);
      return { entities: 1, blocks: 0, note: 'Égide vital' };
    }
    case 'calm_bees_wolves': {
      let healed = 0;
      for (const e of targets) {
        if (e.typeId === 'minecraft:bee' || e.typeId === 'minecraft:wolf') {
          port.healEntity(e.id, 8);
          port.addEntityEffect(e.id, 'regeneration', 160, 0);
          healed += 1;
        }
      }
      return { entities: Math.max(1, healed), blocks: 0, note: `Harmonia animal (${healed})` };
    }
  }
}
