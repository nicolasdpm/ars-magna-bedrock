import { getVirtueViceCell } from '../domain/kircherCanon.js';
import { getAlphabetEntry } from '../domain/lullianCanon.js';
import type { BedrockSpellSpec, LullLetter } from '../domain/types.js';
import {
  type CastEvaluation,
  commitCast,
  evaluateCast,
  type PlayerArcaneState,
} from '../engine/focusSystem.js';
import {
  countDiscovered,
  type GrimoireState,
  markSpellDiscovered,
  type PropertyStore,
  saveAnchor,
} from '../persistence/grimoireStorage.js';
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
  REVERSE_ALCHEMY_MAP,
  VALUABLE_ORE_IDS,
  type Vec3,
  type WorldActionPort,
} from './worldTables.js';

const MAX_BLOCKS_PER_CAST = 24;
const MAX_ORES_REPORTED = 4;

export interface SpellExecutionResult {
  readonly castOk: boolean;
  readonly reason: 'ok' | 'insufficient_focus' | 'on_cooldown';
  readonly spellId: string;
  readonly newlyDiscovered: boolean;
  readonly epizeucticonTriggered: boolean;
  readonly synergyTriggered: boolean;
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

function planDelivery(spec: BedrockSpellSpec, port: WorldActionPort): DeliveryPlan {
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

  const effectiveRadius =
    spec.delivery === 'amplified_dome'
      ? Number((spec.radius * 1.35).toFixed(2))
      : spec.delivery === 'radial_repulsor'
        ? Number((spec.radius * 1.2).toFixed(2))
        : spec.radius;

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
      if (e.isPlayer || e.isItem) return false;
      const hitPos = { x: e.location.x, y: e.location.y + 0.6, z: e.location.z };
      const seg = distancePointToSegment(hitPos, eyeOrigin, beamEnd);
      return seg.proj >= 0 && seg.proj <= spec.range && seg.distance <= 1.6;
    });
  } else {
    const nearby = port.getEntitiesInRadius(focalPoint, effectiveRadius);
    if (spec.delivery === 'precision_siphon') {
      const single =
        entityHit ??
        nearby.find((e) => !e.isPlayer && e.isHostile) ??
        nearby.find((e) => !e.isPlayer && !e.isItem) ??
        null;
      targets = single !== null ? [single] : [];
    } else if (spec.delivery === 'harmonic_chain') {
      const sorted = nearby
        .filter((e) => !e.isPlayer && e.isHostile)
        .sort(
          (a, b) => distanceVec3(a.location, focalPoint) - distanceVec3(b.location, focalPoint),
        );
      targets = sorted.slice(0, 4);
    } else {
      targets = nearby.filter((e) => !e.isPlayer);
    }
  }

  return { focalPoint, direction, targets, secondaryPoints, effectiveRadius };
}

function scanValuableOres(center: Vec3, radius: number, port: WorldActionPort): readonly string[] {
  const r = Math.min(5, Math.max(2, Math.floor(radius)));
  const found: string[] = [];
  const baseX = Math.floor(center.x);
  const baseY = Math.floor(center.y);
  const baseZ = Math.floor(center.z);

  for (let dx = -r; dx <= r && found.length < MAX_ORES_REPORTED; dx += 2) {
    for (let dy = -r; dy <= r && found.length < MAX_ORES_REPORTED; dy += 2) {
      for (let dz = -r; dz <= r && found.length < MAX_ORES_REPORTED; dz += 2) {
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

interface BlockBudget {
  remaining: number;
}

function applyAlchemyArea(
  center: Vec3,
  radius: number,
  reverse: boolean,
  port: WorldActionPort,
  budget: BlockBudget,
): number {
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
  port: WorldActionPort,
  budget: BlockBudget,
): number {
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

function applySynergySpecial(
  spec: BedrockSpellSpec,
  plan: DeliveryPlan,
  store: PropertyStore,
  grimoire: GrimoireState,
  port: WorldActionPort,
  budget: BlockBudget,
): { entities: number; blocks: number; note: string } {
  const origin = port.getPlayerLocation();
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
        if (e.isHostile) port.addEntityEffect(e.id, 'slowness', 240, 3);
      }
      return { entities: plan.targets.length, blocks: 0, note: 'Estase eterna + céu limpo' };
    case 'fulmen_potestatis': {
      port.spawnLightning(plan.focalPoint);
      const sideLeft = addVec3(plan.focalPoint, rotateYawXZ(plan.direction, -90), 2.0);
      const sideRight = addVec3(plan.focalPoint, rotateYawXZ(plan.direction, 90), 2.0);
      const extras =
        plan.secondaryPoints.length >= 2 ? plan.secondaryPoints.slice(0, 2) : [sideLeft, sideRight];
      for (const p of extras) {
        port.spawnLightning(p);
      }
      return { entities: plan.targets.length, blocks: 0, note: 'Triplo relâmpago' };
    }
    case 'lapis_philosophorum': {
      port.addPlayerEffect('night_vision', 600, 0);
      const count = applyAlchemyArea(
        plan.focalPoint,
        plan.effectiveRadius,
        spec.polarity === 'reverse',
        port,
        budget,
      );
      return { entities: 0, blocks: count, note: `Alquimia (${count} blocos)` };
    }
    case 'abyssus_voluntatis': {
      let pulled = 0;
      for (const e of plan.targets) {
        if (e.isItem || e.isHostile) {
          port.teleportEntity(e.id, {
            x: plan.focalPoint.x,
            y: plan.focalPoint.y + 0.5,
            z: plan.focalPoint.z,
          });
          pulled += 1;
        }
      }
      return { entities: pulled, blocks: 0, note: `Vórtice (${pulled} alvos)` };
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
        note: safe ? 'Translação executada' : 'Destino obstruído',
      };
    }
    case 'athanor_ferrarius': {
      const broken = applyMiningArea(plan.focalPoint, 2.5, true, port, budget);
      return { entities: 0, blocks: broken, note: `Auto-Smelt (${broken} blocos)` };
    }
    case 'glacies_aeterna': {
      let frozen = 0;
      const bx = Math.floor(plan.focalPoint.x);
      const by = Math.floor(plan.focalPoint.y);
      const bz = Math.floor(plan.focalPoint.z);
      for (let dx = -2; dx <= 2 && budget.remaining > 0; dx += 1) {
        for (let dz = -2; dz <= 2 && budget.remaining > 0; dz += 1) {
          const loc = { x: bx + dx, y: by - 1, z: bz + dz };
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
      return { entities: 0, blocks: frozen, note: `Congelado (${frozen} blocos)` };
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
      return { entities: purged, blocks: 0, note: `Exorcismo (${purged} mortos-vivos)` };
    }
    case 'tuba_ignis': {
      let hit = 0;
      for (const e of plan.targets) {
        if (!e.isHostile) continue;
        port.damageEntity(e.id, spec.power * 1.4, 'fire');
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
    case 'triangulum_causae': {
      port.addPlayerEffect('speed', 180, 1);
      port.addPlayerEffect('night_vision', 240, 0);
      const ores = scanValuableOres(origin, 4, port);
      return {
        entities: 1,
        blocks: 0,
        note: ores.length > 0 ? `CFI · ${ores[0]}` : 'CFI · Figura T',
      };
    }
    case 'triangulum_relationis': {
      port.healPlayer(8);
      port.addPlayerEffect('strength', 140, 0);
      return { entities: 1, blocks: 0, note: 'BEH · Figura T' };
    }
    case 'triangulum_mensurae': {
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
      const blocks = applyAlchemyArea(plan.focalPoint, plan.effectiveRadius, false, port, budget);
      return { entities: 0, blocks, note: `Transmutação (${blocks})` };
    }
    case 'fons_aquae_vivae':
      port.healPlayer(10);
      port.addPlayerEffect('fire_resistance', 300, 0);
      return { entities: 1, blocks: 0, note: 'Fonte Viva' };
    case 'horologium_vitae': {
      port.addPlayerEffect('regeneration', 200, 0);
      const crops = applyCropGrowthArea(origin, 3, port, budget);
      return { entities: 1, blocks: crops, note: `Horologium (${crops} safras)` };
    }
    case 'currus_caeli':
      port.applyPlayerKnockback({ x: plan.direction.x * 1.8, z: plan.direction.z * 1.8 }, 0.65);
      return { entities: 1, blocks: 0, note: 'Dash Celeste' };
    case 'sigillum_lucis': {
      port.addPlayerEffect('night_vision', 300, 0);
      const lightLoc = {
        x: Math.floor(origin.x),
        y: Math.floor(origin.y) + 2,
        z: Math.floor(origin.z),
      };
      const existing = port.getBlock(lightLoc);
      if (budget.remaining > 0 && existing && existing.typeId === 'minecraft:air') {
        if (port.setBlockType(lightLoc, 'minecraft:glowstone')) {
          port.registerTempBlock(lightLoc, 'minecraft:air', 400);
          budget.remaining -= 1;
          return { entities: 1, blocks: 1, note: 'Luz temporária (20s)' };
        }
      }
      return { entities: 1, blocks: 0, note: 'Visão luminosa' };
    }
    case 'malleus_elementorum': {
      const mined = applyMiningArea(plan.focalPoint, 2, true, port, budget);
      return { entities: 0, blocks: mined, note: `Martelo (${mined} blocos)` };
    }
    case 'pons_temporis': {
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
              port.registerTempBlock(p, b.typeId, 400);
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
        note: ores.length > 0 ? `Speculum: ${ores[0]}` : 'Speculum: área limpa',
      };
    }
    case 'pyrophilia_artis': {
      let drained = 0;
      for (const e of plan.targets) {
        if (!e.isHostile) continue;
        port.damageEntity(e.id, spec.power * 1.15, 'fire');
        port.igniteEntity(e.id, 4);
        drained += 1;
      }
      if (drained > 0) port.healPlayer(Math.min(10, drained * 2));
      return { entities: drained, blocks: 0, note: `Pirofilia (${drained})` };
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
): SpellExecutionResult {
  const discoveredCount = countDiscovered(grimoire.discovered);
  const nowTick = port.getCurrentTick();
  const evaluation = evaluateCast(arcaneState, spec, discoveredCount, nowTick);

  if (!evaluation.allowed) {
    const msg =
      evaluation.reason === 'insufficient_focus'
        ? `§cContemplatio insuficiente (${Math.floor(arcaneState.focus)}/${evaluation.effectiveCost}) · [${spec.chamberCode}]`
        : `§eRecarga de [${spec.chamberCode}]: ${(evaluation.remainingCooldownTicks / 20).toFixed(1)}s`;
    port.setActionBar(msg);
    port.playSound('note.bass', 0.65, 0.5);
    return {
      castOk: false,
      reason: evaluation.reason,
      spellId: spec.id,
      newlyDiscovered: false,
      epizeucticonTriggered: evaluation.epizeucticonTriggered,
      synergyTriggered: false,
      particlesSpawned: 0,
      entitiesAffected: 0,
      blocksModified: 0,
      summary: msg,
      evaluation,
    };
  }

  commitCast(arcaneState, spec, evaluation, nowTick);
  const newlyDiscovered = markSpellDiscovered(store, grimoire, spec.ordinalIndex);

  const plan = planDelivery(spec, port);
  const origin = port.getPlayerLocation();
  const power = spec.power * evaluation.effectivePowerMult;
  const reverse = spec.polarity === 'reverse';
  const moralClash = getVirtueViceCell(spec.moralVice, spec.moralVirtue);
  let entitiesAffected = 0;
  let blocksModified = 0;
  let domainNote = '';
  const blockBudget: BlockBudget = { remaining: MAX_BLOCKS_PER_CAST };
  const skipDuplicateDomainArea =
    spec.synergyId === 'lapis_philosophorum' ||
    spec.synergyId === 'transmutatio_vera' ||
    spec.synergyId === 'athanor_ferrarius' ||
    spec.synergyId === 'malleus_elementorum' ||
    spec.synergyId === 'viriditas_magna' ||
    spec.synergyId === 'horologium_vitae';
  const skipDuplicateLight = spec.synergyId === 'sigillum_lucis';

  // 1. Primary Domain Operation
  switch (spec.domainOp) {
    case 'sanctify_heal': {
      const healAmount = Math.max(4, Math.round(power * 0.9));
      if (!reverse) {
        port.healPlayer(healAmount);
        port.clearNegativePlayerEffects();
        port.addPlayerEffect('regeneration', Math.round(spec.durationTicks * 0.7), 0);
        entitiesAffected += 1;
      }
      for (const e of plan.targets) {
        if (e.isUndead) {
          port.damageEntity(e.id, power * moralClash.damageMultiplier, 'magic');
          entitiesAffected += 1;
        } else if (!e.isHostile && !reverse) {
          port.healEntity(e.id, Math.round(healAmount * 0.6));
          entitiesAffected += 1;
        }
      }
      domainNote = reverse ? 'Exorcismo radiante' : `+${healAmount} HP`;
      break;
    }
    case 'aer_mobility': {
      if (spec.delivery === 'precision_siphon' || spec.delivery === 'kircher_beam') {
        const dest = addVec3(origin, plan.direction, Math.min(10, spec.range * 0.6));
        const ok = port.teleportPlayer({ x: dest.x, y: dest.y + 0.5, z: dest.z });
        domainNote = ok ? 'Blink aéreo' : 'Destino sólido';
      } else {
        const impulseSign = reverse ? -1 : 1;
        port.applyPlayerKnockback(
          { x: plan.direction.x * 1.15 * impulseSign, z: plan.direction.z * 1.15 * impulseSign },
          0.95,
        );
        port.addPlayerEffect('slow_falling', spec.durationTicks, 0);
        domainNote = reverse ? 'Recuo aéreo' : 'Impulso Aer';
      }
      entitiesAffected += 1;
      break;
    }
    case 'chronos_stasis': {
      for (const e of plan.targets) {
        if (!e.isHostile) continue;
        port.addEntityEffect(e.id, 'slowness', spec.durationTicks, reverse ? 1 : 2);
        port.addEntityEffect(e.id, 'weakness', Math.round(spec.durationTicks * 0.75), 0);
        entitiesAffected += 1;
      }
      if (spec.readingMode === 'diagonios') {
        port.shiftTimeOfDay(reverse ? -2000 : 2000);
        domainNote = reverse ? 'Recuo solar' : 'Avanço solar';
      } else if (spec.readingMode === 'transversim') {
        port.setWeather(reverse ? 'Rain' : 'Clear');
        domainNote = reverse ? 'Chuva invocada' : 'Céu sereno';
      } else {
        domainNote = `Estase (${entitiesAffected})`;
      }
      break;
    }
    case 'potestas_mining_strike': {
      for (const e of plan.targets) {
        if (!e.isHostile) continue;
        port.damageEntity(e.id, power * (reverse ? 0.9 : 1.15), reverse ? 'fire' : 'magic');
        entitiesAffected += 1;
      }
      if (!skipDuplicateDomainArea) {
        const mined = applyMiningArea(
          plan.focalPoint,
          spec.radius * 0.85,
          !reverse,
          port,
          blockBudget,
        );
        blocksModified += mined;
        domainNote = mined > 0 ? `Mineração (${mined})` : `Golpe (${entitiesAffected})`;
      } else {
        domainNote = `Golpe (${entitiesAffected})`;
      }
      if (spec.resonance === 'triplicatio' && spec.synergyId !== 'fulmen_potestatis') {
        port.spawnLightning(plan.focalPoint);
      }
      break;
    }
    case 'sapientia_alchemy': {
      if (!skipDuplicateDomainArea) {
        const converted = applyAlchemyArea(
          plan.focalPoint,
          spec.radius,
          reverse,
          port,
          blockBudget,
        );
        blocksModified += converted;
        domainNote = `Alquimia (${converted} blocos)`;
      } else {
        domainNote = 'Alquimia magna';
      }
      port.addPlayerEffect('night_vision', spec.durationTicks * 2, 0);
      break;
    }
    case 'voluntas_gravity_aqua': {
      for (const e of plan.targets) {
        if (reverse) {
          const push = normalizeVector({
            x: e.location.x - plan.focalPoint.x,
            y: 0.35,
            z: e.location.z - plan.focalPoint.z,
          });
          port.applyEntityImpulse(e.id, { x: push.x * 1.1, y: 0.45, z: push.z * 1.1 });
          entitiesAffected += 1;
        } else if (e.isItem) {
          port.teleportEntity(e.id, { x: origin.x, y: origin.y + 0.4, z: origin.z });
          entitiesAffected += 1;
        } else if (e.isHostile) {
          port.teleportEntity(e.id, {
            x: plan.focalPoint.x,
            y: plan.focalPoint.y + 0.4,
            z: plan.focalPoint.z,
          });
          entitiesAffected += 1;
        }
      }
      domainNote = reverse ? `Repulsão (${entitiesAffected})` : `Vórtice (${entitiesAffected})`;
      break;
    }
    case 'virtus_flora_drain': {
      const grown = skipDuplicateDomainArea
        ? 0
        : applyCropGrowthArea(plan.focalPoint, spec.radius, port, blockBudget);
      blocksModified += grown;
      let drained = 0;
      for (const e of plan.targets) {
        if (!e.isHostile) continue;
        port.damageEntity(e.id, power * 0.85, 'magic');
        drained += 1;
        entitiesAffected += 1;
      }
      if (drained > 0) {
        port.healPlayer(Math.min(8, drained * 2));
      }
      domainNote = grown > 0 ? `Flora (${grown} safras)` : `Dreno (${drained})`;
      break;
    }
    case 'veritas_summon_prospect': {
      const ores = scanValuableOres(origin, spec.radius, port);
      if (ores.length > 0) {
        domainNote = `Veios: ${ores[0]}`;
      } else {
        const allyId = port.summonTemporaryAlly(
          'minecraft:allay',
          { x: origin.x + 1, y: origin.y + 1, z: origin.z },
          400,
        );
        if (allyId !== null) entitiesAffected += 1;
        domainNote = allyId !== null ? 'Sentinela invocada' : 'Sem veios próximos';
      }
      port.addPlayerEffect('resistance', Math.round(spec.durationTicks * 0.7), 0);
      break;
    }
    case 'gloria_utility_nova': {
      if (reverse) {
        for (const e of plan.targets) {
          if (!e.isHostile) continue;
          port.damageEntity(e.id, power * 1.1, 'magic');
          entitiesAffected += 1;
        }
        domainNote = `Gloria Nova (${entitiesAffected})`;
      } else {
        const repaired = port.repairEquippedItem(18 + Math.round(power));
        port.restorePlayerHunger(6);
        entitiesAffected += 1;
        domainNote = repaired ? 'Artefato reparado' : 'Vigor restaurado';
      }
      break;
    }
  }

  // 2. Secondary Target Consequence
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
      port.addPlayerEffect('speed', Math.round(spec.durationTicks * 0.65), 0);
      break;
    case 'temporal_extend':
      for (const e of plan.targets) {
        if (e.isHostile)
          port.addEntityEffect(e.id, 'slowness', Math.round(spec.durationTicks * 0.6), 1);
      }
      break;
    case 'impact_stagger':
      for (const e of plan.targets) {
        if (!e.isHostile) continue;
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
      if (!skipDuplicateDomainArea) {
        blocksModified += applyCropGrowthArea(plan.focalPoint, 2, port, blockBudget);
      }
      port.healPlayer(2);
      break;
    case 'terrain_focus':
      if (!skipDuplicateDomainArea) {
        blocksModified += applyMiningArea(plan.focalPoint, 1.5, true, port, blockBudget);
      }
      break;
    case 'artifact_construct': {
      if (skipDuplicateLight) break;
      const lightPos = {
        x: Math.floor(origin.x),
        y: Math.floor(origin.y) + 2,
        z: Math.floor(origin.z),
      };
      const block = port.getBlock(lightPos);
      if (
        blockBudget.remaining > 0 &&
        block &&
        block.typeId === 'minecraft:air' &&
        port.setBlockType(lightPos, 'minecraft:glowstone')
      ) {
        port.registerTempBlock(lightPos, 'minecraft:air', 300);
        blocksModified += 1;
        blockBudget.remaining -= 1;
      }
      break;
    }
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

  // 4. Hermetic Great Synergy Override (27 synergies)
  let synergyTriggered = false;
  if (spec.synergyId !== null) {
    synergyTriggered = true;
    const synRes = applySynergySpecial(spec, plan, store, grimoire, port, blockBudget);
    entitiesAffected += synRes.entities;
    blocksModified += synRes.blocks;
    if (synRes.note.length > 0) {
      domainNote = synRes.note;
    }
  }

  // 5. GPU Particle Emission (1 base call, +1 optional glyph sigil burst for Synergy/Triplicatio)
  const particleOrigin =
    spec.particlePreset === 'ars_magna:kircher_beam'
      ? { x: origin.x, y: origin.y + 1.25, z: origin.z }
      : plan.focalPoint;
  port.spawnParticle(spec.particlePreset, particleOrigin, particleVars);
  let particlesSpawned = 1;

  if (synergyTriggered || spec.resonance === 'triplicatio') {
    port.spawnParticle('ars_magna:glyph_sigil_burst', particleOrigin, particleVars);
    particlesSpawned = 2;
  }

  // 6. Harmonic Sound & ActionBar Feedback
  port.playSound(spec.soundId, spec.soundPitch, 0.9);
  const tags: string[] = [];
  if (synergyTriggered && spec.synergyTitle !== null) tags.push(`§6★ ${spec.synergyTitle}`);
  if (evaluation.epizeucticonTriggered) tags.push('§b⚡ Epizeucticon (-35%)');
  if (newlyDiscovered) tags.push('§a✦ Descoberto!');

  const nextHint: LullLetter = spec.epizeucticonNextLetter;
  const bar = `§f[${spec.chamberCode}] §e${domainNote} ${tags.join(' ')} §7| Foco ${Math.floor(arcaneState.focus)} | Próx: ${nextHint}`;
  port.setActionBar(bar.trim());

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
    particlesSpawned,
    entitiesAffected,
    blocksModified,
    summary: domainNote,
    evaluation,
  };
}
