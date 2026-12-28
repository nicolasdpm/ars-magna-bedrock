import { ELEMENTAL_HOUR_TICKS } from '../../domain/lavinhetaCycle.js';
import type { SpaceTimeVariant } from '../../domain/spellSchema.js';
import { saveAnchor } from '../../persistence/grimoireStorage.js';
import {
  canDamage,
  flatDir,
  type PrimitiveContext,
  type PrimitiveResult,
  tryPlaceTempBlock,
} from './primitiveContext.js';

export function runSpaceTimePrimitive(
  variant: SpaceTimeVariant,
  ctx: PrimitiveContext,
  param = 0,
): PrimitiveResult {
  const { port, origin, direction, range, durationTicks, grimoire, store, config, targets } = ctx;
  const { fx, fz } = flatDir(direction);
  const bx = Math.floor(origin.x);
  const by = Math.floor(origin.y);
  const bz = Math.floor(origin.z);

  switch (variant) {
    case 'blink_forward': {
      const bonus = port.getOffhandItem()?.typeId === 'minecraft:ender_pearl' ? 4 : 0;
      const dist = Math.min(14, Math.max(4, range * 0.65 + bonus));
      const ok = port.teleportPlayer({
        x: origin.x + direction.x * dist,
        y: origin.y + Math.max(0.4, direction.y * dist),
        z: origin.z + direction.z * dist,
      });
      return {
        entities: ok ? 1 : 0,
        blocks: 0,
        note: ok ? 'Blink translacional' : 'Destino sólido',
      };
    }
    case 'dash_front': {
      port.applyPlayerKnockback({ x: direction.x * 1.55, z: direction.z * 1.55 }, 0.45);
      port.addPlayerEffect('slow_falling', Math.max(80, durationTicks), 0);
      return { entities: 1, blocks: 0, note: 'Impulso frontal' };
    }
    case 'evasive_retreat': {
      port.applyPlayerKnockback({ x: -direction.x * 1.4, z: -direction.z * 1.4 }, 0.5);
      port.addPlayerEffect('slow_falling', Math.max(80, durationTicks), 0);
      return { entities: 1, blocks: 0, note: 'Recuo evasivo' };
    }
    case 'vertical_ascend': {
      port.applyPlayerKnockback({ x: fx * 0.45, z: fz * 0.45 }, 1.25);
      port.addPlayerEffect('slow_falling', Math.max(140, durationTicks), 0);
      return { entities: 1, blocks: 0, note: 'Ascensão angélica' };
    }
    case 'swap_position': {
      const target = port.raycastEntity(range) ?? targets.find((e) => canDamage(e, config));
      if (!target) return { entities: 0, blocks: 0, note: 'Sem alvo para troca' };
      // Animals and villagers may be swapped on purpose; other players only when PvP is on.
      if (target.isPlayer && !config.allowPvP) {
        return { entities: 0, blocks: 0, note: 'Troca com jogador exige PvP' };
      }
      const tLoc = target.location;
      const ok1 = port.teleportEntity(target.id, { x: origin.x, y: origin.y + 0.2, z: origin.z });
      const ok2 = port.teleportPlayer({ x: tLoc.x, y: tLoc.y + 0.2, z: tLoc.z });
      return {
        entities: ok1 && ok2 ? 2 : 0,
        blocks: 0,
        note: ok1 && ok2 ? 'Transpositio executada' : 'Bloqueado',
      };
    }
    case 'save_anchor': {
      grimoire.anchor = {
        x: Math.floor(origin.x) + 0.5,
        y: Math.floor(origin.y),
        z: Math.floor(origin.z) + 0.5,
        dimensionId: port.getDimensionId(),
      };
      saveAnchor(store, grimoire.anchor);
      return { entities: 1, blocks: 0, note: 'Âncora gravada' };
    }
    case 'recall_anchor': {
      if (!grimoire.anchor) return { entities: 0, blocks: 0, note: 'Nenhuma âncora gravada' };
      const ok = port.teleportPlayer(
        { x: grimoire.anchor.x, y: grimoire.anchor.y, z: grimoire.anchor.z },
        grimoire.anchor.dimensionId,
      );
      return {
        entities: ok ? 1 : 0,
        blocks: 0,
        note: ok ? 'Retorno à âncora' : 'Falha no retorno',
      };
    }
    case 'water_walk_ice': {
      let placed = 0;
      const waterSet = new Set(['minecraft:water', 'minecraft:flowing_water']);
      for (let dx = -1; dx <= 1; dx += 1) {
        for (let dz = -1; dz <= 1; dz += 1) {
          if (
            tryPlaceTempBlock(
              ctx,
              { x: bx + dx, y: by - 1, z: bz + dz },
              'minecraft:packed_ice',
              240,
              waterSet,
            )
          ) {
            placed += 1;
          }
        }
      }
      return { entities: 1, blocks: placed, note: `Passos glaciais (${placed})` };
    }
    case 'lava_walk_basalt': {
      let placed = 0;
      const lavaSet = new Set(['minecraft:lava', 'minecraft:flowing_lava']);
      for (let dx = -1; dx <= 1; dx += 1) {
        for (let dz = -1; dz <= 1; dz += 1) {
          if (
            tryPlaceTempBlock(
              ctx,
              { x: bx + dx, y: by - 1, z: bz + dz },
              'minecraft:basalt',
              240,
              lavaSet,
            )
          ) {
            placed += 1;
          }
        }
      }
      port.addPlayerEffect('fire_resistance', 160, 0);
      return { entities: 1, blocks: placed, note: `Passos de basalto (${placed})` };
    }
    case 'aquatic_surge': {
      port.addPlayerEffect('water_breathing', Math.max(240, durationTicks * 2), 0);
      port.addPlayerEffect('speed', Math.max(160, durationTicks), 1);
      port.applyPlayerKnockback({ x: fx * 1.15, z: fz * 1.15 }, 0.25);
      return { entities: 1, blocks: 0, note: 'Impulso aquático' };
    }
    case 'precision_leap': {
      port.addPlayerEffect('jump_boost', Math.max(160, durationTicks), 1);
      port.addPlayerEffect('slow_falling', Math.max(120, durationTicks), 0);
      return { entities: 1, blocks: 0, note: 'Salto preciso' };
    }
    case 'time_dawn_aer':
      port.setTimeOfDay(ELEMENTAL_HOUR_TICKS.Aer);
      return { entities: 1, blocks: 0, note: 'Alvorada (Hora do Ar)' };
    case 'time_noon_ignis':
      port.setTimeOfDay(ELEMENTAL_HOUR_TICKS.Ignis);
      return { entities: 1, blocks: 0, note: 'Sol elevado (Hora Ignis)' };
    case 'time_dusk_terra':
      port.setTimeOfDay(ELEMENTAL_HOUR_TICKS.Terra);
      return { entities: 1, blocks: 0, note: 'Pôr-do-sol (Hora Terra)' };
    case 'time_night_aqua':
      port.setTimeOfDay(ELEMENTAL_HOUR_TICKS.Aqua);
      return { entities: 1, blocks: 0, note: 'Vigília lunar (Hora Aqua)' };
    case 'weather_clear':
      port.setWeather('Clear');
      return { entities: 1, blocks: 0, note: 'Céu sereno' };
    case 'weather_rain':
      port.setWeather('Rain');
      return { entities: 1, blocks: 0, note: 'Chuva benéfica' };
    case 'weather_thunder':
      port.setWeather('Thunder');
      return { entities: 1, blocks: 0, note: 'Tempestade invocada' };
    case 'extend_buffs': {
      port.addPlayerEffect('resistance', Math.max(200, durationTicks * 2), 0);
      port.addPlayerEffect('regeneration', Math.max(120, durationTicks), 0);
      return { entities: 1, blocks: 0, note: 'Eco temporal (+vigor)' };
    }
    case 'micro_step_phase': {
      const stepDist = Math.max(2, Math.min(5, param > 0 ? param : 3));
      const ok = port.teleportPlayer({
        x: origin.x + fx * stepDist,
        y: origin.y + 0.1,
        z: origin.z + fz * stepDist,
      });
      return {
        entities: ok ? 1 : 0,
        blocks: 0,
        note: ok ? `Passo etéreo (${stepDist}m)` : 'Bloqueado',
      };
    }
  }
}
