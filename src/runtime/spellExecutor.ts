import { getVirtueViceCell } from '../domain/kircherCanon.js';
import { getAlphabetEntry, getElementalMultiplier } from '../domain/lullianCanon.js';
import { lookupEntityScala } from '../domain/scalaEntium.js';
import type { BedrockSpellSpec, LullLetter, PlayerHudPrefs, WorldConfig } from '../domain/types.js';
import {
  type CastEvaluation,
  commitCast,
  evaluateCast,
  getMaxFocus,
  type PlayerArcaneState,
} from '../engine/focusSystem.js';
import { DEFAULT_HUD_PREFS, DEFAULT_WORLD_CONFIG } from '../engine/worldConfig.js';
import {
  countDiscovered,
  type GrimoireState,
  markSpellDiscovered,
  type PropertyStore,
  saveAnchor,
} from '../persistence/grimoireStorage.js';
import { type PlayerHudQueue, shouldShowManaBar } from './hudBridge.js';
import { buildParticleVariables } from './particleBridge.js';
import {
  ALCHEMY_TRANSMUTATION_MAP,
  AUTO_SMELT_MAP,
  CROP_MAX_GROWTH,
  distanceVec3,
  type EntitySnapshot,
  isProtectedBlock,
  MINEABLE_BLOCK_IDS,
  normalizeVector,
  OFFHAND_CATALYST_MAP,
  type OffhandCatalystSpec,
  REVERSE_ALCHEMY_MAP,
  VALUABLE_ORE_IDS,
  type Vec3,
  type WorldActionPort,
} from './worldTables.js';
import {
  accelerateFurnacesInArea,
  applyCopperAndConcreteAlchemy,
  applyHarmonicRedstonePulse,
  applyOffhandItemAlchemy,
  applyPastoralCare,
  buildBridgeFromOffhand,
  fellNaturalTreeBFS,
  harvestAndReplantCrops,
  veinMineBFS,
} from './worldUtilities.js';

const MAX_BLOCKS_PER_CAST = 24;
const MAX_ORES_REPORTED = 4;

export interface ExecuteSpellOptions {
  readonly config?: WorldConfig;
  readonly hudPrefs?: PlayerHudPrefs;
  readonly hudQueue?: PlayerHudQueue;
}

export interface SpellExecutionResult {
  readonly castOk: boolean;
  readonly reason: 'ok' | 'insufficient_focus' | 'on_cooldown';
  readonly spellId: string;
  readonly newlyDiscovered: boolean;
  readonly epizeucticonTriggered: boolean;
  readonly synergyTriggered: boolean;
  readonly catalystUsed: string | null;
  readonly particlesSpawned: number;
  readonly entitiesAffected: number;
  readonly blocksModified: number;
  readonly summary: string;
  readonly evaluation: CastEvaluation;
}

interface DeliveryPlan {
  readonly focalPoint: Vec3;
  readonly direction: Vec3;
  readonly targets: readonly EntitySnapshot[];
  readonly secondaryPoints: readonly Vec3[];
  readonly effectiveRadius: number;
}

interface BlockBudget {
  remaining: number;
}

function addVec3(a: Vec3, b: Vec3, scale = 1): Vec3 {
  return {
    x: a.x + b.x * scale,
    y: a.y + b.y * scale,
    z: a.z + b.z * scale,
  };
}

function rotateYawXZ(dir: Vec3, angleDeg: number): Vec3 {
  const rad = (angleDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  return normalizeVector({
    x: dir.x * cos - dir.z * sin,
    y: dir.y,
    z: dir.x * sin + dir.z * cos,
  });
}

function distancePointToSegment(
  point: Vec3,
  start: Vec3,
  end: Vec3,
): {
  readonly distance: number;
  readonly proj: number;
} {
  const vx = end.x - start.x;
  const vy = end.y - start.y;
  const vz = end.z - start.z;
  const segLenSq = vx * vx + vy * vy + vz * vz;
  if (segLenSq < 0.0001) {
    return { distance: distanceVec3(point, start), proj: 0 };
  }
  const wx = point.x - start.x;
  const wy = point.y - start.y;
  const wz = point.z - start.z;
  const t = Math.max(0, Math.min(1, (wx * vx + wy * vy + wz * vz) / segLenSq));
  const closest = { x: start.x + vx * t, y: start.y + vy * t, z: start.z + vz * t };
  return { distance: distanceVec3(point, closest), proj: t * Math.sqrt(segLenSq) };
}

function resolveOffhandCatalyst(port: WorldActionPort): OffhandCatalystSpec | null {
  const item = port.getOffhandItem();
  if (!item) return null;
  return OFFHAND_CATALYST_MAP[item.typeId] ?? null;
}

function canDamageTarget(entity: EntitySnapshot, config: WorldConfig): boolean {
  if (entity.isItem) return false;
  if (entity.isPlayer) return config.allowPvP;
  return entity.isHostile;
}

function computeElementalDamage(
  baseDamage: number,
  spell: BedrockSpellSpec,
  entity: EntitySnapshot,
): number {
  const scala = lookupEntityScala(entity.typeId, entity.typeFamilies);
  const mult = getElementalMultiplier(spell.element, scala.element);
  return Math.max(1, Number((baseDamage * mult).toFixed(2)));
}

function planDelivery(
  spec: BedrockSpellSpec,
  port: WorldActionPort,
  radiusBonus: number,
  config: WorldConfig,
): DeliveryPlan {
  const casterId = port.getPlayerId();
  const isTargetablePlayer = (e: EntitySnapshot): boolean =>
    e.isPlayer && config.allowPvP && e.id !== casterId;
  const origin = port.getPlayerLocation();
  const eyeOrigin: Vec3 = { x: origin.x, y: origin.y + 1.2, z: origin.z };
  const direction = normalizeVector(port.getPlayerViewDirection());
  const blockHit = port.raycastBlock(spec.range);
  const entityHit = port.raycastEntity(spec.range);

  let focalPoint: Vec3;
  if (
    spec.delivery === 'mirror_self' ||
    spec.delivery === 'radial_repulsor' ||
    spec.delivery === 'amplified_dome'
  ) {
    focalPoint = { x: origin.x, y: origin.y + 0.5, z: origin.z };
  } else if (entityHit !== null) {
    focalPoint = {
      x: entityHit.location.x,
      y: entityHit.location.y + 0.6,
      z: entityHit.location.z,
    };
  } else if (blockHit !== null) {
    focalPoint = {
      x: blockHit.location.x + 0.5,
      y: blockHit.location.y + 0.5,
      z: blockHit.location.z + 0.5,
    };
  } else {
    focalPoint = addVec3(eyeOrigin, direction, Math.min(spec.range, 10));
  }

  const baseRad = spec.radius + radiusBonus;
  const effectiveRadius =
    spec.delivery === 'amplified_dome'
      ? Number((baseRad * 1.35).toFixed(2))
      : spec.delivery === 'radial_repulsor'
        ? Number((baseRad * 1.2).toFixed(2))
        : Number(baseRad.toFixed(2));

  const secondaryPoints: Vec3[] = [];
  if (spec.delivery === 'trident_split') {
    secondaryPoints.push(
      addVec3(eyeOrigin, rotateYawXZ(direction, -25), Math.min(spec.range, 9)),
      addVec3(eyeOrigin, rotateYawXZ(direction, 25), Math.min(spec.range, 9)),
    );
  }

  let targets: EntitySnapshot[];
  if (spec.delivery === 'kircher_beam') {
    const beamEnd = addVec3(eyeOrigin, direction, spec.range);
    const beamCandidates = port.getEntitiesInRadius(eyeOrigin, spec.range);
    targets = beamCandidates.filter((e) => {
      if (e.isItem || (e.isPlayer && !isTargetablePlayer(e))) return false;
      const hitPos = { x: e.location.x, y: e.location.y + 0.6, z: e.location.z };
      const seg = distancePointToSegment(hitPos, eyeOrigin, beamEnd);
      return seg.proj >= 0 && seg.proj <= spec.range && seg.distance <= 1.6;
    });
  } else {
    const nearby = port.getEntitiesInRadius(focalPoint, effectiveRadius);
    if (spec.delivery === 'precision_siphon') {
      const single =
        entityHit ??
        nearby.find((e) => (!e.isPlayer && e.isHostile) || isTargetablePlayer(e)) ??
        nearby.find((e) => !e.isPlayer && !e.isItem) ??
        null;
      targets = single !== null ? [single] : [];
    } else if (spec.delivery === 'harmonic_chain') {
      const sorted = nearby
        .filter((e) => (!e.isPlayer && e.isHostile) || isTargetablePlayer(e))
        .sort(
          (a, b) => distanceVec3(a.location, focalPoint) - distanceVec3(b.location, focalPoint),
        );
      targets = sorted.slice(0, 4);
    } else {
      targets = nearby.filter((e) => !e.isPlayer || isTargetablePlayer(e));
    }
  }

  return { focalPoint, direction, targets, secondaryPoints, effectiveRadius };
}

function scanValuableOres(center: Vec3, radius: number, port: WorldActionPort): readonly string[] {
  const r = Math.min(3, Math.max(2, Math.floor(radius)));
  const found: string[] = [];
  const baseX = Math.floor(center.x);
  const baseY = Math.floor(center.y);
  const baseZ = Math.floor(center.z);

  for (let dx = -r; dx <= r && found.length < MAX_ORES_REPORTED; dx += 1) {
    for (let dy = -2; dy <= 2 && found.length < MAX_ORES_REPORTED; dy += 1) {
      for (let dz = -r; dz <= r && found.length < MAX_ORES_REPORTED; dz += 1) {
        const block = port.getBlock({ x: baseX + dx, y: baseY + dy, z: baseZ + dz });
        if (block && VALUABLE_ORE_IDS.has(block.typeId)) {
          const shortName = block.typeId.replace('minecraft:', '').replace('deepslate_', '');
          found.push(`${shortName}@${dx},${dy},${dz}`);
        }
      }
    }
  }
  return found;
}

function applyAlchemyArea(
  center: Vec3,
  radius: number,
  reverse: boolean,
  config: WorldConfig,
  port: WorldActionPort,
  budget: BlockBudget,
): number {
  if (!config.allowTerrainModification) return 0;
  const table = reverse ? REVERSE_ALCHEMY_MAP : ALCHEMY_TRANSMUTATION_MAP;
  const r = Math.min(3, Math.max(1, Math.floor(radius * 0.55)));
  let modified = 0;
  const bx = Math.floor(center.x);
  const by = Math.floor(center.y);
  const bz = Math.floor(center.z);

  for (let dx = -r; dx <= r && budget.remaining > 0; dx += 1) {
    for (let dy = -1; dy <= 1 && budget.remaining > 0; dy += 1) {
      for (let dz = -r; dz <= r && budget.remaining > 0; dz += 1) {
        const loc = { x: bx + dx, y: by + dy, z: bz + dz };
        const block = port.getBlock(loc);
        if (!block || isProtectedBlock(block.typeId)) continue;
        const target = table[block.typeId];
        if (target && port.setBlockType(loc, target)) {
          modified += 1;
          budget.remaining -= 1;
        }
      }
    }
  }
  return modified;
}

function applyMiningArea(
  center: Vec3,
  radius: number,
  autoSmelt: boolean,
  config: WorldConfig,
  port: WorldActionPort,
  budget: BlockBudget,
): number {
  if (!config.allowTerrainModification) return 0;
  const r = Math.min(2, Math.max(1, Math.floor(radius * 0.4)));
  let broken = 0;
  const bx = Math.floor(center.x);
  const by = Math.floor(center.y);
  const bz = Math.floor(center.z);

  for (let dx = -r; dx <= r && broken < 12 && budget.remaining > 0; dx += 1) {
    for (let dy = -1; dy <= 1 && broken < 12 && budget.remaining > 0; dy += 1) {
      for (let dz = -r; dz <= r && broken < 12 && budget.remaining > 0; dz += 1) {
        const loc = { x: bx + dx, y: by + dy, z: bz + dz };
        const block = port.getBlock(loc);
        if (!block || isProtectedBlock(block.typeId)) continue;
        if (!MINEABLE_BLOCK_IDS.has(block.typeId)) continue;
        const smelted = autoSmelt ? (AUTO_SMELT_MAP[block.typeId] ?? null) : null;
        if (port.breakBlockWithDrop(loc, smelted)) {
          broken += 1;
          budget.remaining -= 1;
        }
      }
    }
  }
  return broken;
}

function applyCropGrowthArea(
  center: Vec3,
  radius: number,
  port: WorldActionPort,
  budget: BlockBudget,
): number {
  const r = Math.min(7, Math.max(2, Math.floor(radius)));
  let grown = 0;
  const bx = Math.floor(center.x);
  const by = Math.floor(center.y);
  const bz = Math.floor(center.z);

  for (let dx = -r; dx <= r && budget.remaining > 0; dx += 1) {
    for (let dy = -1; dy <= 1 && budget.remaining > 0; dy += 1) {
      for (let dz = -r; dz <= r && budget.remaining > 0; dz += 1) {
        const loc = { x: bx + dx, y: by + dy, z: bz + dz };
        const block = port.getBlock(loc);
        if (!block) continue;
        const cropSpec = CROP_MAX_GROWTH[block.typeId];
        if (cropSpec === undefined) continue;
        if (
          (block.growth ?? 0) < cropSpec.max &&
          port.setBlockGrowth(loc, block.typeId, cropSpec.max)
        ) {
          grown += 1;
          budget.remaining -= 1;
        }
      }
    }
  }
  return grown;
}

function freezeFluidsArea(
  center: Vec3,
  radius: number,
  config: WorldConfig,
  port: WorldActionPort,
  budget: BlockBudget,
): number {
  if (!config.allowTerrainModification) return 0;
  let frozen = 0;
  const bx = Math.floor(center.x);
  const by = Math.floor(center.y);
  const bz = Math.floor(center.z);
  const r = Math.min(3, Math.max(2, Math.floor(radius * 0.55)));
  for (let dx = -r; dx <= r && budget.remaining > 0; dx += 1) {
    for (let dy = -1; dy <= 0 && budget.remaining > 0; dy += 1) {
      for (let dz = -r; dz <= r && budget.remaining > 0; dz += 1) {
        const loc = { x: bx + dx, y: by + dy, z: bz + dz };
        const b = port.getBlock(loc);
        if (!b) continue;
        if (b.typeId === 'minecraft:water' || b.typeId === 'minecraft:flowing_water') {
          if (port.setBlockType(loc, 'minecraft:packed_ice')) {
            frozen += 1;
            budget.remaining -= 1;
          }
        } else if (b.typeId === 'minecraft:lava' || b.typeId === 'minecraft:flowing_lava') {
          if (port.setBlockType(loc, 'minecraft:obsidian')) {
            frozen += 1;
            budget.remaining -= 1;
          }
        }
      }
    }
  }
  return frozen;
}

function applyArchetypeBehavior(
  spec: BedrockSpellSpec,
  plan: DeliveryPlan,
  power: number,
  durationTicks: number,
  config: WorldConfig,
  port: WorldActionPort,
  budget: BlockBudget,
): { entities: number; blocks: number; note: string } {
  const origin = port.getPlayerLocation();
  const reverse = spec.polarity === 'reverse';
  const moralClash = getVirtueViceCell(spec.moralVice, spec.moralVirtue);
  const hitBlock = port.raycastBlock(spec.range);
  const targetPoint = hitBlock?.location ?? plan.focalPoint;

  switch (spec.archetypeId) {
    case 'exorcism_radiance': {
      const healAmount = Math.max(4, Math.round(power * 0.9));
      let entities = 0;
      if (!reverse) {
        port.healPlayer(healAmount);
        port.clearNegativePlayerEffects();
        entities += 1;
      }
      for (const e of plan.targets) {
        if (e.isUndead) {
          port.damageEntity(
            e.id,
            computeElementalDamage(power * moralClash.damageMultiplier, spec, e),
            'magic',
          );
          entities += 1;
        }
      }
      return { entities, blocks: 0, note: reverse ? 'Exorcismo radiante' : `+${healAmount} HP` };
    }
    case 'sanctuary_ward': {
      port.healPlayer(Math.max(4, Math.round(power * 0.7)));
      port.addPlayerEffect('regeneration', Math.round(durationTicks * 0.8), 0);
      port.addPlayerEffect('resistance', Math.round(durationTicks * 0.6), 0);
      let allies = 1;
      for (const e of plan.targets) {
        if (!e.isHostile && !e.isItem && !e.isPlayer) {
          port.addEntityEffect(e.id, 'resistance', Math.round(durationTicks * 0.7), 0);
          allies += 1;
        }
      }
      return { entities: allies, blocks: 0, note: `Santuário (${allies})` };
    }
    case 'pastoral_benediction': {
      const care = applyPastoralCare(plan.targets, Math.max(4, Math.round(power * 0.8)), port);
      return {
        entities: care.healed,
        blocks: 0,
        note: care.sheared > 0 ? `Tosquia (${care.sheared})` : `Cura pastoral (${care.healed})`,
      };
    }
    case 'blink_translocation': {
      const bonus = port.getOffhandItem()?.typeId === 'minecraft:ender_pearl' ? 4 : 0;
      const dest = addVec3(origin, plan.direction, Math.min(14, spec.range * 0.65 + bonus));
      const ok = port.teleportPlayer({ x: dest.x, y: dest.y + 0.5, z: dest.z });
      return { entities: ok ? 1 : 0, blocks: 0, note: ok ? 'Blink aéreo' : 'Destino sólido' };
    }
    case 'celestial_dash': {
      const s = reverse ? -1 : 1;
      port.applyPlayerKnockback(
        { x: plan.direction.x * 1.45 * s, z: plan.direction.z * 1.45 * s },
        0.55,
      );
      port.addPlayerEffect('slow_falling', durationTicks, 0);
      return { entities: 1, blocks: 0, note: reverse ? 'Recuo celeste' : 'Dash celeste' };
    }
    case 'aerial_levitation': {
      port.applyPlayerKnockback({ x: plan.direction.x * 0.65, z: plan.direction.z * 0.65 }, 1.15);
      port.addPlayerEffect('slow_falling', Math.round(durationTicks * 1.25), 0);
      return { entities: 1, blocks: 0, note: 'Ascensão aérea' };
    }
    case 'chronos_lock': {
      let slowed = 0;
      for (const e of plan.targets) {
        if (!canDamageTarget(e, config)) continue;
        port.addEntityEffect(e.id, 'slowness', durationTicks, reverse ? 1 : 2);
        port.addEntityEffect(e.id, 'weakness', Math.round(durationTicks * 0.75), 0);
        slowed += 1;
      }
      return { entities: slowed, blocks: 0, note: `Estase (${slowed})` };
    }
    case 'climate_equilibrium': {
      const wantRain = reverse || port.getOffhandItem()?.typeId === 'minecraft:water_bucket';
      port.setWeather(wantRain ? 'Rain' : 'Clear');
      return { entities: 1, blocks: 0, note: wantRain ? 'Chuva invocada' : 'Céu sereno' };
    }
    case 'temporal_echo': {
      port.shiftTimeOfDay(reverse ? -2000 : 2000);
      for (const e of plan.targets) {
        if (canDamageTarget(e, config)) {
          port.addEntityEffect(e.id, 'slowness', Math.round(durationTicks * 0.6), 1);
        }
      }
      return { entities: 1, blocks: 0, note: reverse ? 'Recuo solar' : 'Avanço solar' };
    }
    case 'storm_strike': {
      let hits = 0;
      for (const e of plan.targets) {
        if (!canDamageTarget(e, config)) continue;
        port.damageEntity(
          e.id,
          computeElementalDamage(power * (reverse ? 0.95 : 1.2), spec, e),
          reverse ? 'fire' : 'lightning',
        );
        hits += 1;
      }
      if (config.allowTerrainModification && config.allowPvP) {
        port.spawnLightning(plan.focalPoint);
      }
      return { entities: hits, blocks: 0, note: `Lança elétrica (${hits})` };
    }
    case 'athanor_forge': {
      const offId = port.getOffhandItem()?.typeId;
      const maxBatch = offId === 'minecraft:coal' || offId === 'minecraft:blaze_powder' ? 16 : 8;
      const forged = accelerateFurnacesInArea(targetPoint, 3, maxBatch, config, port);
      if (forged.itemsSmelted > 0) {
        return {
          entities: 0,
          blocks: forged.furnacesHit,
          note: `Fornalha: ${forged.itemsSmelted} itens`,
        };
      }
      const mined = applyMiningArea(
        plan.focalPoint,
        spec.radius * 0.85,
        true,
        config,
        port,
        budget,
      );
      return { entities: 0, blocks: mined, note: `Auto-Smelt (${mined})` };
    }
    case 'vein_breaker': {
      const vein = hitBlock ? veinMineBFS(hitBlock.location, !reverse, 16, config, port) : 0;
      if (vein > 0) {
        return { entities: 0, blocks: vein, note: `Veio extraído (${vein})` };
      }
      const area = applyMiningArea(
        plan.focalPoint,
        spec.radius * 0.85,
        !reverse,
        config,
        port,
        budget,
      );
      return { entities: 0, blocks: area, note: `Mineração (${area})` };
    }
    case 'block_transmutation': {
      const count = applyAlchemyArea(
        plan.focalPoint,
        plan.effectiveRadius,
        reverse,
        config,
        port,
        budget,
      );
      port.addPlayerEffect('night_vision', Math.round(durationTicks * 1.5), 0);
      return { entities: 0, blocks: count, note: `Alquimia (${count} blocos)` };
    }
    case 'copper_concrete_alchemy': {
      const useReverse = reverse || port.getOffhandItem()?.typeId === 'minecraft:honeycomb';
      const res = applyCopperAndConcreteAlchemy(
        targetPoint,
        Math.min(3, Math.ceil(plan.effectiveRadius * 0.6)),
        useReverse,
        config,
        port,
        budget.remaining,
      );
      const total = res.copperChanged + res.concreteHardened;
      budget.remaining = Math.max(0, budget.remaining - total);
      return {
        entities: 0,
        blocks: total,
        note: `Cobre:${res.copperChanged} Concreto:${res.concreteHardened}`,
      };
    }
    case 'item_refinement': {
      const refined = applyOffhandItemAlchemy(port);
      if (refined.transformed && refined.resultId) {
        return {
          entities: 1,
          blocks: 0,
          note: `Refinado → ${refined.resultId.replace('minecraft:', '')}`,
        };
      }
      const count = applyAlchemyArea(plan.focalPoint, 2, reverse, config, port, budget);
      return { entities: 0, blocks: count, note: `Transmutação (${count})` };
    }
    case 'fluid_dominion': {
      const frozen = freezeFluidsArea(targetPoint, plan.effectiveRadius, config, port, budget);
      let hit = 0;
      for (const e of plan.targets) {
        if (!canDamageTarget(e, config)) continue;
        port.damageEntity(e.id, computeElementalDamage(power * 0.85, spec, e), 'magic');
        hit += 1;
      }
      return { entities: hit, blocks: frozen, note: `Fluidos (${frozen})` };
    }
    case 'gravity_vortex': {
      let moved = 0;
      for (const e of plan.targets) {
        if (reverse && canDamageTarget(e, config)) {
          const push = normalizeVector({
            x: e.location.x - plan.focalPoint.x,
            y: 0.35,
            z: e.location.z - plan.focalPoint.z,
          });
          port.applyEntityImpulse(e.id, { x: push.x * 1.2, y: 0.45, z: push.z * 1.2 });
          moved += 1;
        } else if (e.isItem || canDamageTarget(e, config)) {
          port.teleportEntity(e.id, {
            x: plan.focalPoint.x,
            y: plan.focalPoint.y + 0.4,
            z: plan.focalPoint.z,
          });
          if (e.isHostile) {
            port.damageEntity(e.id, computeElementalDamage(power * 0.75, spec, e), 'magic');
          }
          moved += 1;
        }
      }
      return {
        entities: moved,
        blocks: 0,
        note: reverse ? `Repulsão (${moved})` : `Vórtice (${moved})`,
      };
    }
    case 'magnet_harvest': {
      let pulled = 0;
      for (const e of plan.targets) {
        if (e.isItem) {
          port.teleportEntity(e.id, { x: origin.x, y: origin.y + 0.4, z: origin.z });
          pulled += 1;
        }
      }
      return { entities: pulled, blocks: 0, note: `Ímã (${pulled} itens)` };
    }
    case 'sylvan_felling': {
      const seed = hitBlock?.location ?? plan.focalPoint;
      const tree = fellNaturalTreeBFS(seed, config, port, !reverse);
      if (tree.felled > 0) {
        return {
          entities: 0,
          blocks: tree.felled,
          note: `Árvore: ${tree.felled} toras${tree.replanted ? ' + muda' : ''}`,
        };
      }
      if (tree.blockedReason === 'missing_leaves') {
        return {
          entities: 0,
          blocks: 0,
          note: 'Proteção: não é árvore natural (<4 folhas)',
        };
      }
      const grown = applyCropGrowthArea(plan.focalPoint, spec.radius, port, budget);
      return { entities: 0, blocks: grown, note: grown > 0 ? `Flora (${grown})` : 'Sem árvore' };
    }
    case 'agrarian_bloom': {
      const res = harvestAndReplantCrops(
        origin,
        Math.min(6, Math.floor(plan.effectiveRadius)),
        !reverse,
        port,
        budget.remaining,
      );
      const total = res.grown + res.harvested;
      budget.remaining = Math.max(0, budget.remaining - total);
      return {
        entities: 0,
        blocks: total,
        note: `Colhidas:${res.harvested} Crescidas:${res.grown}`,
      };
    }
    case 'vital_siphon': {
      let drained = 0;
      for (const e of plan.targets) {
        if (!canDamageTarget(e, config)) continue;
        port.damageEntity(e.id, computeElementalDamage(power * 0.9, spec, e), 'magic');
        drained += 1;
      }
      if (drained > 0) port.healPlayer(Math.min(10, drained * 2));
      return { entities: drained, blocks: 0, note: `Dreno vital (${drained})` };
    }
    case 'ore_prospect': {
      const ores = scanValuableOres(origin, plan.effectiveRadius, port);
      return {
        entities: 0,
        blocks: 0,
        note: ores.length > 0 ? `Veios: ${ores.slice(0, 2).join(' ')}` : 'Sem veios próximos',
      };
    }
    case 'warden_summon': {
      const allyId = port.summonTemporaryAlly(
        reverse ? 'minecraft:snow_golem' : 'minecraft:allay',
        { x: origin.x + 1, y: origin.y + 1, z: origin.z },
        450,
      );
      port.addPlayerEffect('resistance', Math.round(durationTicks * 0.7), 0);
      return {
        entities: allyId ? 1 : 0,
        blocks: 0,
        note: allyId ? 'Sentinela invocada' : 'Limite de sentinelas',
      };
    }
    case 'tectonic_sculpt': {
      const placed = buildBridgeFromOffhand(origin, plan.direction, reverse, config, port);
      if (placed > 0) {
        budget.remaining = Math.max(0, budget.remaining - placed);
        return {
          entities: 0,
          blocks: placed,
          note: reverse ? `Escada (${placed})` : `Ponte (${placed})`,
        };
      }
      const ores = scanValuableOres(origin, spec.radius, port);
      return {
        entities: 0,
        blocks: 0,
        note: ores.length > 0 ? `Veio: ${ores[0]}` : 'Segure blocos na mão sec.',
      };
    }
    case 'artifact_mend': {
      const hasMetal =
        port.getOffhandItem()?.typeId === 'minecraft:iron_ingot' ||
        port.getOffhandItem()?.typeId === 'minecraft:gold_ingot';
      const repairAmt = Math.round((18 + power) * (hasMetal ? 2 : 1));
      const repaired = port.repairEquippedItem(repairAmt);
      port.restorePlayerHunger(6);
      return {
        entities: 1,
        blocks: 0,
        note: repaired ? `Reparo (+${repairAmt})` : 'Vigor restaurado',
      };
    }
    case 'harmonic_redstone': {
      const pulsed = applyHarmonicRedstonePulse(targetPoint, plan.effectiveRadius, port);
      return { entities: 0, blocks: pulsed, note: `Pulso harmônico (${pulsed})` };
    }
    case 'luminal_beacon': {
      port.addPlayerEffect('night_vision', Math.round(durationTicks * 1.5), 0);
      if (!config.allowTerrainModification) {
        return { entities: 1, blocks: 0, note: 'Visão luminosa' };
      }
      const lightLoc = {
        x: Math.floor(origin.x),
        y: Math.floor(origin.y) + 2,
        z: Math.floor(origin.z),
      };
      const block = port.getBlock(lightLoc);
      if (
        budget.remaining > 0 &&
        block &&
        block.typeId === 'minecraft:air' &&
        port.setBlockType(lightLoc, 'minecraft:glowstone')
      ) {
        port.registerTempBlock(lightLoc, 'minecraft:air', 'minecraft:glowstone', 400);
        budget.remaining -= 1;
        return { entities: 1, blocks: 1, note: 'Farol luminoso (20s)' };
      }
      return { entities: 1, blocks: 0, note: 'Visão luminosa' };
    }
  }
}

function applySynergySpecial(
  spec: BedrockSpellSpec,
  plan: DeliveryPlan,
  store: PropertyStore,
  grimoire: GrimoireState,
  config: WorldConfig,
  port: WorldActionPort,
  budget: BlockBudget,
): { entities: number; blocks: number; note: string } {
  const origin = port.getPlayerLocation();
  const hitBlock = port.raycastBlock(spec.range);
  const targetPoint = hitBlock?.location ?? plan.focalPoint;

  switch (spec.synergyId) {
    case 'bonitas_infinita':
      port.healPlayer(20);
      port.clearNegativePlayerEffects();
      port.addPlayerEffect('regeneration', 200, 1);
      return { entities: 1, blocks: 0, note: 'Cura plena e purificação' };
    case 'magnitudo_caelestis':
      port.applyPlayerKnockback({ x: plan.direction.x * 1.4, z: plan.direction.z * 1.4 }, 1.15);
      port.addPlayerEffect('slow_falling', 240, 0);
      return { entities: 1, blocks: 0, note: 'Ascensão celeste' };
    case 'aeternitas_stasis':
      port.setWeather('Clear');
      for (const e of plan.targets) {
        if (canDamageTarget(e, config)) port.addEntityEffect(e.id, 'slowness', 240, 3);
      }
      return { entities: plan.targets.length, blocks: 0, note: 'Estase eterna + céu limpo' };
    case 'fulmen_potestatis': {
      let struck = 0;
      for (const e of plan.targets) {
        if (!canDamageTarget(e, config)) continue;
        port.damageEntity(e.id, computeElementalDamage(spec.power * 1.35, spec, e), 'lightning');
        struck += 1;
      }
      if (config.allowTerrainModification && config.allowPvP) {
        port.spawnLightning(plan.focalPoint);
        const sideLeft = addVec3(plan.focalPoint, rotateYawXZ(plan.direction, -90), 2.0);
        const sideRight = addVec3(plan.focalPoint, rotateYawXZ(plan.direction, 90), 2.0);
        const extras =
          plan.secondaryPoints.length >= 2
            ? plan.secondaryPoints.slice(0, 2)
            : [sideLeft, sideRight];
        for (const p of extras) {
          port.spawnLightning(p);
        }
      }
      return { entities: struck, blocks: 0, note: 'Triplo relâmpago' };
    }
    case 'lapis_philosophorum': {
      port.addPlayerEffect('night_vision', 600, 0);
      const count = applyAlchemyArea(
        plan.focalPoint,
        plan.effectiveRadius,
        spec.polarity === 'reverse',
        config,
        port,
        budget,
      );
      return { entities: 0, blocks: count, note: `Pedra Filosofal (${count})` };
    }
    case 'abyssus_voluntatis': {
      let pulled = 0;
      for (const e of plan.targets) {
        if (e.isItem || canDamageTarget(e, config)) {
          port.teleportEntity(e.id, {
            x: plan.focalPoint.x,
            y: plan.focalPoint.y + 0.5,
            z: plan.focalPoint.z,
          });
          pulled += 1;
        }
      }
      return { entities: pulled, blocks: 0, note: `Vórtice (${pulled})` };
    }
    case 'viriditas_magna': {
      port.addPlayerEffect('regeneration', 180, 1);
      const crops = applyCropGrowthArea(origin, plan.effectiveRadius + 1, port, budget);
      return { entities: 1, blocks: crops, note: `Viriditas (${crops} safras)` };
    }
    case 'speculum_veritatis': {
      const ores = scanValuableOres(origin, 5, port);
      const ally = port.summonTemporaryAlly(
        'minecraft:allay',
        { x: origin.x + 1, y: origin.y + 1, z: origin.z + 1 },
        600,
      );
      return {
        entities: ally ? 1 : 0,
        blocks: 0,
        note: ores.length > 0 ? `Minérios: ${ores.join(' ')}` : 'Sentinela invocada',
      };
    }
    case 'gloria_consummatio':
      port.repairEquippedItem(60);
      port.restorePlayerHunger(12);
      port.addPlayerEffect('resistance', 240, 1);
      return { entities: 1, blocks: 0, note: 'Glória plena + reparo' };
    case 'alae_angeli':
      port.applyPlayerKnockback({ x: plan.direction.x * 1.1, z: plan.direction.z * 1.1 }, 1.25);
      port.addPlayerEffect('slow_falling', 260, 0);
      port.healPlayer(4);
      return { entities: 1, blocks: 0, note: 'Asas do Anjo' };
    case 'translatio_loci': {
      const dest = addVec3(origin, plan.direction, Math.min(12, spec.range * 0.7));
      const safe = port.teleportPlayer({ x: dest.x, y: dest.y + 0.5, z: dest.z });
      return {
        entities: safe ? 1 : 0,
        blocks: 0,
        note: safe ? 'Translação executada' : 'Obstruído',
      };
    }
    case 'athanor_ferrarius': {
      const broken = applyMiningArea(plan.focalPoint, 2.5, true, config, port, budget);
      return { entities: 0, blocks: broken, note: `Auto-Smelt (${broken})` };
    }
    case 'glacies_aeterna': {
      const frozen = freezeFluidsArea(plan.focalPoint, 3, config, port, budget);
      return { entities: 0, blocks: frozen, note: `Gelo Eterno (${frozen})` };
    }
    case 'purificatio_mundi': {
      let purged = 0;
      for (const e of plan.targets) {
        if (e.isUndead) {
          port.damageEntity(e.id, spec.power * 2.2, 'magic');
          port.igniteEntity(e.id, 6);
          purged += 1;
        }
      }
      port.clearNegativePlayerEffects();
      return { entities: purged, blocks: 0, note: `Exorcismo (${purged})` };
    }
    case 'tuba_ignis': {
      let hit = 0;
      for (const e of plan.targets) {
        if (!canDamageTarget(e, config)) continue;
        port.damageEntity(e.id, computeElementalDamage(spec.power * 1.4, spec, e), 'fire');
        port.igniteEntity(e.id, 5);
        const push = normalizeVector({
          x: e.location.x - origin.x,
          y: 0.35,
          z: e.location.z - origin.z,
        });
        port.applyEntityImpulse(e.id, { x: push.x * 1.2, y: 0.55, z: push.z * 1.2 });
        hit += 1;
      }
      return { entities: hit, blocks: 0, note: `Trombeta Ígnea (${hit})` };
    }
    case 'triangulum_differentiae': {
      port.clearNegativePlayerEffects();
      port.healPlayer(10);
      for (const e of plan.targets) {
        if (canDamageTarget(e, config)) port.addEntityEffect(e.id, 'slowness', 180, 2);
      }
      return { entities: 1, blocks: 0, note: 'Figura T · BCD' };
    }
    case 'triangulum_causae': {
      const f = accelerateFurnacesInArea(targetPoint, 3, 12, config, port);
      return {
        entities: 1,
        blocks: f.furnacesHit,
        note: f.itemsSmelted > 0 ? `EFG · ${f.itemsSmelted} itens fundidos` : 'Figura T · EFG',
      };
    }
    case 'triangulum_mensurae': {
      port.repairEquippedItem(40);
      const ores = scanValuableOres(origin, 5, port);
      return {
        entities: 1,
        blocks: 0,
        note: ores.length > 0 ? `HIK · ${ores[0]}` : 'Figura T · HIK',
      };
    }
    case 'transversum_relationis':
      port.healPlayer(8);
      port.addPlayerEffect('strength', 140, 0);
      return { entities: 1, blocks: 0, note: 'Eixo BEH' };
    case 'transversum_medii': {
      port.addPlayerEffect('speed', 180, 1);
      port.addPlayerEffect('night_vision', 240, 0);
      return { entities: 1, blocks: 0, note: 'Eixo CFI' };
    }
    case 'transversum_magnitudinis': {
      port.repairEquippedItem(35);
      grimoire.anchor = {
        x: Math.floor(origin.x) + 0.5,
        y: Math.floor(origin.y),
        z: Math.floor(origin.z) + 0.5,
        dimensionId: port.getDimensionId(),
      };
      saveAnchor(store, grimoire.anchor);
      return { entities: 1, blocks: 0, note: 'DGK · Âncora gravada' };
    }
    case 'transmutatio_vera': {
      const blocks = applyAlchemyArea(
        plan.focalPoint,
        plan.effectiveRadius,
        false,
        config,
        port,
        budget,
      );
      return { entities: 0, blocks, note: `Transmutação (${blocks})` };
    }
    case 'fons_aquae_vivae':
      port.healPlayer(10);
      port.addPlayerEffect('fire_resistance', 300, 0);
      return { entities: 1, blocks: 0, note: 'Fonte Viva' };
    case 'horologium_vitae': {
      port.addPlayerEffect('regeneration', 200, 0);
      const crops = applyCropGrowthArea(origin, 3, port, budget);
      return { entities: 1, blocks: crops, note: `Horologium (${crops})` };
    }
    case 'currus_caeli':
      port.applyPlayerKnockback({ x: plan.direction.x * 1.8, z: plan.direction.z * 1.8 }, 0.65);
      return { entities: 1, blocks: 0, note: 'Carro do Céu' };
    case 'sigillum_lucis': {
      port.addPlayerEffect('night_vision', 300, 0);
      if (!config.allowTerrainModification) {
        return { entities: 1, blocks: 0, note: 'Visão luminosa' };
      }
      const lightLoc = {
        x: Math.floor(origin.x),
        y: Math.floor(origin.y) + 2,
        z: Math.floor(origin.z),
      };
      const existing = port.getBlock(lightLoc);
      if (budget.remaining > 0 && existing && existing.typeId === 'minecraft:air') {
        if (port.setBlockType(lightLoc, 'minecraft:glowstone')) {
          port.registerTempBlock(lightLoc, 'minecraft:air', 'minecraft:glowstone', 400);
          budget.remaining -= 1;
          return { entities: 1, blocks: 1, note: 'Luz temporária (20s)' };
        }
      }
      return { entities: 1, blocks: 0, note: 'Visão luminosa' };
    }
    case 'malleus_elementorum': {
      const mined = applyMiningArea(plan.focalPoint, 2, true, config, port, budget);
      return { entities: 0, blocks: mined, note: `Martelo (${mined})` };
    }
    case 'pons_temporis': {
      if (!config.allowTerrainModification)
        return { entities: 0, blocks: 0, note: 'Terreno protegido' };
      const footLoc = {
        x: Math.floor(origin.x),
        y: Math.floor(origin.y) - 1,
        z: Math.floor(origin.z),
      };
      let placed = 0;
      for (let dx = -1; dx <= 1 && budget.remaining > 0; dx += 1) {
        for (let dz = -1; dz <= 1 && budget.remaining > 0; dz += 1) {
          const p = { x: footLoc.x + dx, y: footLoc.y, z: footLoc.z + dz };
          const b = port.getBlock(p);
          if (b && (b.typeId === 'minecraft:air' || b.typeId === 'minecraft:water')) {
            if (port.setBlockType(p, 'minecraft:glass')) {
              port.registerTempBlock(p, b.typeId, 'minecraft:glass', 400);
              placed += 1;
              budget.remaining -= 1;
            }
          }
        }
      }
      return { entities: 0, blocks: placed, note: `Ponte temporária (${placed})` };
    }
    case 'speculum_diafanum': {
      port.clearNegativePlayerEffects();
      const ores = scanValuableOres(origin, 5, port);
      return {
        entities: 1,
        blocks: 0,
        note: ores.length > 0 ? `Speculum: ${ores[0]}` : 'Área limpa',
      };
    }
    case 'pyrophilia_artis': {
      let drained = 0;
      for (const e of plan.targets) {
        if (!canDamageTarget(e, config)) continue;
        port.damageEntity(e.id, computeElementalDamage(spec.power * 1.15, spec, e), 'fire');
        port.igniteEntity(e.id, 4);
        drained += 1;
      }
      if (drained > 0) port.healPlayer(Math.min(10, drained * 2));
      return { entities: drained, blocks: 0, note: `Pirofilia (${drained})` };
    }
    case 'securis_sylvarum': {
      const res = fellNaturalTreeBFS(targetPoint, config, port, true);
      return {
        entities: 0,
        blocks: res.felled,
        note: res.felled > 0 ? `Árvore: ${res.felled} toras` : 'Sem árvore natural',
      };
    }
    case 'furnus_ignis_celer': {
      const res = accelerateFurnacesInArea(targetPoint, 3, 16, config, port);
      return { entities: 0, blocks: res.furnacesHit, note: `Fornalha: ${res.itemsSmelted} itens` };
    }
    case 'transmutatio_cuprum': {
      const res = applyCopperAndConcreteAlchemy(
        targetPoint,
        3,
        spec.polarity === 'reverse',
        config,
        port,
        budget.remaining,
      );
      return {
        entities: 0,
        blocks: res.copperChanged + res.concreteHardened,
        note: `Cobre:${res.copperChanged} Concreto:${res.concreteHardened}`,
      };
    }
    case 'catena_aquae': {
      const frozen = freezeFluidsArea(targetPoint, 3, config, port, budget);
      let doused = 0;
      for (const e of plan.targets) {
        if (!canDamageTarget(e, config)) continue;
        port.damageEntity(e.id, computeElementalDamage(spec.power * 1.0, spec, e), 'magic');
        doused += 1;
      }
      return { entities: doused, blocks: frozen, note: `Águas (${frozen})` };
    }
    case 'campana_harmonica': {
      const pulsed = applyHarmonicRedstonePulse(targetPoint, 5, port);
      return { entities: 0, blocks: pulsed, note: `Sino Harmônico (${pulsed})` };
    }
    case 'scala_metallorum': {
      const ores = scanValuableOres(origin, 5, port);
      return {
        entities: 0,
        blocks: 0,
        note: ores.length > 0 ? `Metais: ${ores.join(' ')}` : 'Sem veios próximos',
      };
    }
    case 'messis_perennis': {
      const res = harvestAndReplantCrops(origin, 5, true, port, budget.remaining);
      return {
        entities: 0,
        blocks: res.grown + res.harvested,
        note: `Colhidas:${res.harvested} Crescidas:${res.grown}`,
      };
    }
    case 'pons_geometriae': {
      const placed = buildBridgeFromOffhand(origin, plan.direction, false, config, port);
      return { entities: 0, blocks: placed, note: `Ponte Geométrica (${placed})` };
    }
    case 'restauratio_fabri': {
      port.repairEquippedItem(45);
      return { entities: 1, blocks: 0, note: 'Restauração do Artífice' };
    }
    case null:
      return { entities: 0, blocks: 0, note: '' };
  }
}

export function executeSpell(
  spec: BedrockSpellSpec,
  arcaneState: PlayerArcaneState,
  grimoire: GrimoireState,
  store: PropertyStore,
  port: WorldActionPort,
  options?: ExecuteSpellOptions,
): SpellExecutionResult {
  const config = options?.config ?? DEFAULT_WORLD_CONFIG;
  const hudPrefs = options?.hudPrefs ?? DEFAULT_HUD_PREFS;
  const discoveredCount = countDiscovered(grimoire.discovered);
  const nowTick = port.getCurrentTick();
  const catalyst = resolveOffhandCatalyst(port);
  const evaluation = evaluateCast(
    arcaneState,
    spec,
    discoveredCount,
    nowTick,
    config,
    catalyst?.costDiscount ?? 0,
  );

  if (!evaluation.allowed) {
    const msg =
      evaluation.reason === 'insufficient_focus'
        ? `§cMana insuficiente · [${spec.chamberCode}]`
        : `§eRecarga [${spec.chamberCode}]: ${(evaluation.remainingCooldownTicks / 20).toFixed(1)}s`;
    port.setActionBar(msg);
    port.playSound('note.bass', 0.65, 0.5);
    return {
      castOk: false,
      reason: evaluation.reason,
      spellId: spec.id,
      newlyDiscovered: false,
      epizeucticonTriggered: evaluation.epizeucticonTriggered,
      synergyTriggered: false,
      catalystUsed: catalyst?.labelPt ?? null,
      particlesSpawned: 0,
      entitiesAffected: 0,
      blocksModified: 0,
      summary: msg,
      evaluation,
    };
  }

  commitCast(arcaneState, spec, evaluation, nowTick);
  const newlyDiscovered = markSpellDiscovered(store, grimoire, spec.ordinalIndex);

  const plan = planDelivery(spec, port, catalyst?.radiusBonus ?? 0, config);
  const origin = port.getPlayerLocation();
  const power = spec.power * evaluation.effectivePowerMult * (1 + (catalyst?.powerBonus ?? 0));
  const durationTicks = spec.durationTicks + (catalyst?.durationBonusTicks ?? 0);
  const blockBudget: BlockBudget = { remaining: MAX_BLOCKS_PER_CAST };

  let entitiesAffected = 0;
  let blocksModified = 0;
  let domainNote = '';
  let synergyTriggered = false;

  // 1. Primary Synergy or Archetype execution (never double-fire identical terrain edits)
  if (spec.synergyId !== null) {
    synergyTriggered = true;
    const synRes = applySynergySpecial(spec, plan, store, grimoire, config, port, blockBudget);
    entitiesAffected += synRes.entities;
    blocksModified += synRes.blocks;
    domainNote = synRes.note;
  } else {
    const archRes = applyArchetypeBehavior(
      spec,
      plan,
      power,
      durationTicks,
      config,
      port,
      blockBudget,
    );
    entitiesAffected += archRes.entities;
    blocksModified += archRes.blocks;
    domainNote = archRes.note;
  }

  // 2. Secondary Target Consequence (non-terrain effects only if synergy already handled blocks)
  switch (spec.targetMod) {
    case 'purify_undead':
      for (const e of plan.targets) {
        if (e.isUndead) {
          port.damageEntity(e.id, Math.max(2, power * 0.45), 'magic');
          entitiesAffected += 1;
        }
      }
      break;
    case 'aerial_haste':
      port.addPlayerEffect('speed', Math.round(durationTicks * 0.65), 0);
      break;
    case 'temporal_extend':
      for (const e of plan.targets) {
        if (canDamageTarget(e, config)) {
          port.addEntityEffect(e.id, 'slowness', Math.round(durationTicks * 0.6), 1);
        }
      }
      break;
    case 'impact_stagger':
      for (const e of plan.targets) {
        if (!canDamageTarget(e, config)) continue;
        port.igniteEntity(e.id, 3);
        const push = normalizeVector({
          x: e.location.x - origin.x,
          y: 0.25,
          z: e.location.z - origin.z,
        });
        port.applyEntityImpulse(e.id, { x: push.x * 0.65, y: 0.3, z: push.z * 0.65 });
      }
      break;
    case 'epistemic_scan': {
      const inspected = port.raycastEntity(spec.range) ?? plan.targets[0] ?? null;
      if (inspected) {
        const entry = getAlphabetEntry(spec.letters[0] ?? 'B');
        domainNote = `${domainNote} · ${inspected.typeId.replace('minecraft:', '')} [${entry.questionLatin}]`;
      }
      break;
    }
    case 'magnetic_pull':
      for (const e of plan.targets) {
        if (e.isItem) {
          port.teleportEntity(e.id, { x: origin.x, y: origin.y + 0.4, z: origin.z });
        }
      }
      break;
    case 'vital_bloom':
      if (!synergyTriggered && spec.archetypeId !== 'sylvan_felling') {
        blocksModified += applyCropGrowthArea(plan.focalPoint, 2, port, blockBudget);
      }
      port.healPlayer(2);
      break;
    case 'terrain_focus':
    case 'artifact_construct':
      break;
  }

  // 3. Refraction field persistent zone (2 Hz scheduled — zero 1-tick spam!)
  const particleVars = buildParticleVariables(spec, plan.direction);
  if (spec.delivery === 'refraction_field') {
    port.registerRefractionZone({
      center: plan.focalPoint,
      radius: plan.effectiveRadius,
      remainingPulses: 3,
      nextPulseTick: nowTick + 30,
      pulseIntervalTicks: 30,
      damagePerPulse: Math.max(2, Math.round(power * 0.45)),
      healPerPulse:
        spec.domainOp === 'sanctify_heal' || spec.domainOp === 'virtus_flora_drain' ? 2 : 0,
      slowDurationTicks: 40,
      spellPreset: spec.particlePreset,
      vars: particleVars,
    });
  }

  // 4. GPU Particle Emission (1 base call, +1 optional glyph sigil burst for Synergy/Triplicatio)
  const particleOrigin =
    spec.particlePreset === 'ars_magna:kircher_beam' ||
    spec.particlePreset === 'ars_magna:thunder_lance'
      ? { x: origin.x, y: origin.y + 1.25, z: origin.z }
      : plan.focalPoint;
  port.spawnParticle(spec.particlePreset, particleOrigin, particleVars);
  let particlesSpawned = 1;

  if (synergyTriggered || spec.resonance === 'triplicatio') {
    port.spawnParticle('ars_magna:glyph_sigil_burst', particleOrigin, particleVars);
    particlesSpawned = 2;
  }

  // 5. 2-Layer Harmonic Sound
  port.playSound(spec.soundId, spec.soundPitch, 0.9);
  if (hudPrefs.harmonicAudioLayer) {
    port.playSound(spec.secondarySoundId, spec.secondarySoundPitch, 0.42);
  }

  // 6. Clean HUD/ActionBar Feedback (Mana lives in the Blue Bar in JSON UI mode)
  const tags: string[] = [];
  if (synergyTriggered && spec.synergyTitle !== null) tags.push(`§6★ ${spec.synergyTitle}`);
  if (evaluation.epizeucticonTriggered) tags.push('§b⚡ Epizeucticon');
  if (catalyst !== null) tags.push(`§d+ ${catalyst.labelPt}`);
  if (newlyDiscovered) tags.push('§a✦ Descoberto!');

  const nextHint: LullLetter = spec.epizeucticonNextLetter;
  const maxFocus = getMaxFocus(discoveredCount, config);
  if (options?.hudQueue && hudPrefs.hudStyle === 'json_ui') {
    options.hudQueue.enqueueMana(
      arcaneState.focus,
      maxFocus,
      shouldShowManaBar(hudPrefs.manaBarVisibility, true, arcaneState.focus, maxFocus),
    );
    port.setActionBar(`§f[${spec.chamberCode}] §e${domainNote} ${tags.join(' ')}`.trim());
  } else {
    port.setActionBar(
      `§f[${spec.chamberCode}] §e${domainNote} ${tags.join(' ')} §7| Próx: ${nextHint}`.trim(),
    );
  }

  if (newlyDiscovered && synergyTriggered && spec.synergyTitle !== null) {
    port.sendMessage(
      `§6[Ars Magna] §eSinergia Magna descoberta: §f${spec.synergyTitle} §7(${spec.kircherNotation})`,
    );
  }

  return {
    castOk: true,
    reason: 'ok',
    spellId: spec.id,
    newlyDiscovered,
    epizeucticonTriggered: evaluation.epizeucticonTriggered,
    synergyTriggered,
    catalystUsed: catalyst?.labelPt ?? null,
    particlesSpawned,
    entitiesAffected,
    blocksModified,
    summary: domainNote,
    evaluation,
  };
}
