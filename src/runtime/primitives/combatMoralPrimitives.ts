import { getVirtueViceCell } from '../../domain/kircherCanon.js';
import { getElementalHourBonus } from '../../domain/lavinhetaCycle.js';
import { getElementalMultiplier } from '../../domain/lullianCanon.js';
import { lookupEntityScala } from '../../domain/scalaEntium.js';
import type { CombatMoralVariant } from '../../domain/spellSchema.js';
import { normalizeVector } from '../worldTables.js';
import {
  canDamage,
  type PrimitiveContext,
  type PrimitiveResult,
  tryPlaceTempBlock,
} from './primitiveContext.js';

function scaledDamage(
  base: number,
  ctx: PrimitiveContext,
  entity: PrimitiveContext['targets'][number],
): number {
  const scala = lookupEntityScala(entity.typeId, entity.typeFamilies);
  const elMult = getElementalMultiplier(ctx.spec.element, scala.element);
  const hourMult = getElementalHourBonus(ctx.spec.element, ctx.port.getTimeOfDay?.() ?? 6000);
  return Math.max(1, Number((base * elMult * hourMult).toFixed(2)));
}

export function runCombatMoralPrimitive(
  variant: CombatMoralVariant,
  ctx: PrimitiveContext,
): PrimitiveResult {
  const {
    port,
    config,
    targets,
    focalPoint,
    origin,
    power,
    durationTicks,
    particleVars,
    spec,
    nowTick,
  } = ctx;

  switch (variant) {
    case 'catoptric_beam': {
      let hits = 0;
      for (const e of targets) {
        if (!canDamage(e, config)) continue;
        port.damageEntity(e.id, scaledDamage(power * 1.2, ctx, e), 'magic');
        hits += 1;
      }
      return { entities: hits, blocks: 0, note: `Feixe catóptrico (${hits})` };
    }
    case 'solar_flash_blind': {
      let hits = 0;
      for (const e of targets) {
        if (!canDamage(e, config)) continue;
        port.addEntityEffect(e.id, 'blindness', Math.max(60, durationTicks), 1);
        port.damageEntity(e.id, scaledDamage(power * 0.65, ctx, e), 'fire');
        hits += 1;
      }
      return { entities: hits, blocks: 0, note: `Clarão solar (${hits})` };
    }
    case 'chain_lightning': {
      let hits = 0;
      for (const e of targets.slice(0, 4)) {
        if (!canDamage(e, config)) continue;
        port.damageEntity(e.id, scaledDamage(power * 1.15, ctx, e), 'lightning');
        hits += 1;
      }
      return { entities: hits, blocks: 0, note: `Cadeia elétrica (${hits})` };
    }
    case 'focused_thunder': {
      let hits = 0;
      for (const e of targets) {
        if (!canDamage(e, config)) continue;
        port.damageEntity(e.id, scaledDamage(power * 1.35, ctx, e), 'lightning');
        hits += 1;
      }
      if (config.allowTerrainModification && config.allowPvP) {
        port.spawnLightning(focalPoint);
      }
      return { entities: hits, blocks: 0, note: `Raio focal (${hits})` };
    }
    case 'centripetal_vortex': {
      let moved = 0;
      for (const e of targets) {
        if (e.isItem || canDamage(e, config)) {
          port.teleportEntity(e.id, { x: focalPoint.x, y: focalPoint.y + 0.4, z: focalPoint.z });
          if (e.isHostile) port.damageEntity(e.id, scaledDamage(power * 0.7, ctx, e), 'magic');
          moved += 1;
        }
      }
      return { entities: moved, blocks: 0, note: `Vórtice (${moved})` };
    }
    case 'centrifugal_push': {
      let pushed = 0;
      for (const e of targets) {
        if (!canDamage(e, config)) continue;
        const dir = normalizeVector({
          x: e.location.x - origin.x,
          y: 0.35,
          z: e.location.z - origin.z,
        });
        port.applyEntityImpulse(e.id, { x: dir.x * 1.35, y: 0.5, z: dir.z * 1.35 });
        pushed += 1;
      }
      return { entities: pushed, blocks: 0, note: `Repulsão (${pushed})` };
    }
    case 'hostile_levitate': {
      let lifted = 0;
      for (const e of targets) {
        if (!canDamage(e, config)) continue;
        port.addEntityEffect(
          e.id,
          'levitation',
          Math.min(120, Math.max(40, durationTicks * 0.6)),
          1,
        );
        lifted += 1;
      }
      return { entities: lifted, blocks: 0, note: `Levitação (${lifted})` };
    }
    case 'frost_cage_trap': {
      const target = targets.find((e) => canDamage(e, config));
      let placed = 0;
      if (target) {
        const tx = Math.floor(target.location.x);
        const ty = Math.floor(target.location.y);
        const tz = Math.floor(target.location.z);
        for (const [dx, dz] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          if (
            tryPlaceTempBlock(
              ctx,
              { x: tx + (dx ?? 0), y: ty, z: tz + (dz ?? 0) },
              'minecraft:ice',
              200,
            )
          ) {
            placed += 1;
          }
        }
        port.addEntityEffect(target.id, 'slowness', 120, 2);
        return { entities: 1, blocks: placed, note: `Jaula glacial (${placed})` };
      }
      return { entities: 0, blocks: 0, note: 'Sem alvo hostil' };
    }
    case 'vice_strike': {
      const cell = getVirtueViceCell(spec.moralVice, spec.moralVirtue);
      let hits = 0;
      for (const e of targets) {
        if (!canDamage(e, config)) continue;
        port.damageEntity(e.id, scaledDamage(power * cell.damageMultiplier, ctx, e), 'magic');
        port.addEntityEffect(e.id, 'weakness', Math.max(60, durationTicks), 0);
        hits += 1;
      }
      return { entities: hits, blocks: 0, note: `${cell.effectName} (${hits})` };
    }
    case 'exorcise_undead': {
      let purged = 0;
      for (const e of targets) {
        if (!e.isUndead) continue;
        port.damageEntity(e.id, scaledDamage(power * 1.9, ctx, e), 'magic');
        port.igniteEntity(e.id, 5);
        purged += 1;
      }
      return { entities: purged, blocks: 0, note: `Exorcismo (${purged})` };
    }
    case 'teleologic_execute': {
      let hits = 0;
      for (const e of targets) {
        if (!canDamage(e, config)) continue;
        const lowHp = e.health ? e.health.current / Math.max(1, e.health.max) < 0.45 : false;
        port.damageEntity(e.id, scaledDamage(power * (lowHp ? 1.85 : 0.9), ctx, e), 'magic');
        hits += 1;
      }
      return { entities: hits, blocks: 0, note: `Golpe teleológico (${hits})` };
    }
    case 'chronos_stasis': {
      let slowed = 0;
      for (const e of targets) {
        if (!canDamage(e, config)) continue;
        port.addEntityEffect(e.id, 'slowness', Math.max(80, durationTicks), 3);
        port.addEntityEffect(e.id, 'mining_fatigue', Math.max(80, durationTicks), 1);
        slowed += 1;
      }
      return { entities: slowed, blocks: 0, note: `Estase (${slowed})` };
    }
    case 'weakness_mark': {
      let marked = 0;
      for (const e of targets) {
        if (!canDamage(e, config)) continue;
        port.addEntityEffect(e.id, 'weakness', Math.max(100, durationTicks), 1);
        marked += 1;
      }
      return { entities: marked, blocks: 0, note: `Marca de fraqueza (${marked})` };
    }
    case 'elemental_scorch': {
      let hits = 0;
      for (const e of targets) {
        if (!canDamage(e, config)) continue;
        port.damageEntity(e.id, scaledDamage(power * 1.1, ctx, e), 'fire');
        port.igniteEntity(e.id, 5);
        hits += 1;
      }
      return { entities: hits, blocks: 0, note: `Combustão (${hits})` };
    }
    case 'elemental_chill': {
      let hits = 0;
      for (const e of targets) {
        if (!canDamage(e, config)) continue;
        port.damageEntity(e.id, scaledDamage(power * 0.95, ctx, e), 'magic');
        port.addEntityEffect(e.id, 'slowness', Math.max(80, durationTicks), 2);
        hits += 1;
      }
      return { entities: hits, blocks: 0, note: `Geada (${hits})` };
    }
    case 'refraction_zone': {
      port.registerRefractionZone({
        center: focalPoint,
        radius: ctx.radius,
        remainingPulses: 3,
        nextPulseTick: nowTick + 30,
        pulseIntervalTicks: 30,
        damagePerPulse: Math.max(2, Math.round(power * 0.45)),
        healPerPulse: 1,
        slowDurationTicks: 40,
        spellPreset: spec.particlePreset,
        vars: particleVars,
      });
      return { entities: 1, blocks: 0, note: 'Campo refratário (3 pulsos)' };
    }
    case 'deflect_projectiles': {
      let deflected = 0;
      for (const e of targets) {
        if (
          e.typeId.includes('arrow') ||
          e.typeId.includes('fireball') ||
          e.typeId.includes('skull') ||
          e.typeId.includes('bullet')
        ) {
          port.applyEntityImpulse(e.id, {
            x: ctx.direction.x * 1.5,
            y: 0.3,
            z: ctx.direction.z * 1.5,
          });
          deflected += 1;
        }
      }
      return { entities: deflected, blocks: 0, note: `Desvio (${deflected} projéteis)` };
    }
    case 'vital_drain': {
      let drained = 0;
      for (const e of targets) {
        if (!canDamage(e, config)) continue;
        port.damageEntity(e.id, scaledDamage(power * 0.9, ctx, e), 'magic');
        drained += 1;
      }
      if (drained > 0) port.healPlayer(Math.min(10, drained * 2));
      return { entities: drained, blocks: 0, note: `Dreno vital (${drained})` };
    }
    case 'armor_shatter': {
      let hits = 0;
      for (const e of targets) {
        if (!canDamage(e, config)) continue;
        port.damageEntity(e.id, scaledDamage(power * 1.05, ctx, e), 'magic');
        port.addEntityEffect(e.id, 'weakness', 120, 1);
        hits += 1;
      }
      return { entities: hits, blocks: 0, note: `Quebra de postura (${hits})` };
    }
    case 'sonic_daze': {
      let hits = 0;
      for (const e of targets) {
        if (!canDamage(e, config)) continue;
        port.addEntityEffect(e.id, 'nausea', 100, 0);
        port.addEntityEffect(e.id, 'slowness', 100, 1);
        hits += 1;
      }
      port.playSound('block.bell.hit', 0.65, 0.85);
      return { entities: hits, blocks: 0, note: `Atordoamento sônico (${hits})` };
    }
  }
}
