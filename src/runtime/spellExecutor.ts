import { getVirtueViceCell } from '../domain/kircherCanon.js';
import { getElementalHour } from '../domain/lavinhetaCycle.js';
import { getElementalMultiplier } from '../domain/lullianCanon.js';
import { lookupEntityScala } from '../domain/scalaEntium.js';
import type { BedrockSpellSpec, PlayerHudPrefs, WorldConfig } from '../domain/types.js';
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
} from '../persistence/grimoireStorage.js';
import { type PlayerHudQueue, shouldShowManaBar } from './hudBridge.js';
import { buildParticleVariables } from './particleBridge.js';
import { dispatchSpellOp, type PrimitiveContext } from './primitives/index.js';
import {
  distanceVec3,
  type EntitySnapshot,
  normalizeVector,
  OFFHAND_CATALYST_MAP,
  type OffhandCatalystSpec,
  type Vec3,
  type WorldActionPort,
} from './worldTables.js';

const MAX_BLOCKS_PER_CAST = 24;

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

function addVec3(a: Vec3, b: Vec3, scale = 1): Vec3 {
  return {
    x: a.x + b.x * scale,
    y: a.y + b.y * scale,
    z: a.z + b.z * scale,
  };
}

function resolveOffhandCatalyst(port: WorldActionPort): OffhandCatalystSpec | null {
  const item = port.getOffhandItem();
  if (!item) return null;
  return OFFHAND_CATALYST_MAP[item.typeId] ?? null;
}

function resolveFocalPoint(
  spec: BedrockSpellSpec,
  port: WorldActionPort,
  origin: Vec3,
  direction: Vec3,
  range: number,
): {
  readonly focalPoint: Vec3;
  readonly targetBlock: Vec3;
  readonly hitEntity: EntitySnapshot | null;
} {
  const eyeOrigin: Vec3 = { x: origin.x, y: origin.y + 1.2, z: origin.z };
  const entityHit = port.raycastEntity(range);
  const blockHit = port.raycastBlock(range);

  if (spec.figure === 'A') {
    return {
      focalPoint: { x: origin.x, y: origin.y + 0.5, z: origin.z },
      targetBlock: {
        x: Math.floor(origin.x),
        y: Math.floor(origin.y),
        z: Math.floor(origin.z),
      },
      hitEntity: entityHit,
    };
  }

  if (entityHit !== null) {
    const pos = {
      x: entityHit.location.x,
      y: entityHit.location.y + 0.6,
      z: entityHit.location.z,
    };
    return {
      focalPoint: pos,
      targetBlock: {
        x: Math.floor(entityHit.location.x),
        y: Math.floor(entityHit.location.y),
        z: Math.floor(entityHit.location.z),
      },
      hitEntity: entityHit,
    };
  }

  if (blockHit !== null) {
    return {
      focalPoint: {
        x: blockHit.location.x + 0.5,
        y: blockHit.location.y + 0.5,
        z: blockHit.location.z + 0.5,
      },
      targetBlock: {
        x: Math.floor(blockHit.location.x),
        y: Math.floor(blockHit.location.y),
        z: Math.floor(blockHit.location.z),
      },
      hitEntity: null,
    };
  }

  const end = addVec3(eyeOrigin, direction, Math.min(range, 10));
  return {
    focalPoint: end,
    targetBlock: { x: Math.floor(end.x), y: Math.floor(end.y), z: Math.floor(end.z) },
    hitEntity: null,
  };
}

function getMoralMultiplier(spell: BedrockSpellSpec, target: EntitySnapshot): number {
  const scala = lookupEntityScala(target.typeId, target.typeFamilies);
  const cell = getVirtueViceCell(scala.viceLetter, spell.moralVirtue);
  return cell.damageMultiplier;
}

export function executeSpell(
  spec: BedrockSpellSpec,
  state: PlayerArcaneState,
  grimoire: GrimoireState,
  store: PropertyStore,
  port: WorldActionPort,
  options?: ExecuteSpellOptions,
): SpellExecutionResult {
  const nowTick = port.getCurrentTick();
  const config = options?.config ?? DEFAULT_WORLD_CONFIG;
  const hudPrefs = options?.hudPrefs ?? DEFAULT_HUD_PREFS;
  const hudQueue = options?.hudQueue;

  const discoveredCount = countDiscovered(grimoire.discovered);
  const catalyst = resolveOffhandCatalyst(port);
  const activeHour = getElementalHour(port.getTimeOfDay?.() ?? 6000);
  const hourMatches = spec.element === 'Caelum' || spec.element === activeHour.element;

  const offhandDiscount = Math.min(0.45, (catalyst?.costDiscount ?? 0) + (hourMatches ? 0.15 : 0));
  const evaluation = evaluateCast(state, spec, discoveredCount, nowTick, config, offhandDiscount);

  if (!evaluation.allowed) {
    if (hudQueue) {
      const maxFocus = getMaxFocus(discoveredCount, config);
      hudQueue.enqueueMana(
        state.focus,
        maxFocus,
        shouldShowManaBar(hudPrefs.manaBarVisibility, true, state.focus, maxFocus),
      );
    }
    const reasonPt =
      evaluation.reason === 'on_cooldown'
        ? `§eRecarga: ${(evaluation.remainingCooldownTicks / 20).toFixed(1)}s`
        : `§cMana insuficiente (${Math.floor(state.focus)}/${evaluation.effectiveCost})`;
    port.playSound('note.bass', 0.7, 0.55);
    port.setActionBar(reasonPt);
    return {
      castOk: false,
      reason: evaluation.reason,
      spellId: spec.id,
      newlyDiscovered: false,
      epizeucticonTriggered: false,
      synergyTriggered: false,
      catalystUsed: null,
      particlesSpawned: 0,
      entitiesAffected: 0,
      blocksModified: 0,
      summary: reasonPt,
      evaluation,
    };
  }

  const epizeucticonTriggered = evaluation.epizeucticonTriggered;
  commitCast(state, spec, evaluation, nowTick);

  const catalystUsed = catalyst?.labelPt ?? null;
  const catalystPowerMult = 1 + (catalyst?.powerBonus ?? 0);
  const catalystRadiusBonus = catalyst?.radiusBonus ?? 0;

  // Reading Mode real mechanical modulation
  const modePowerMult =
    spec.readingMode === 'diagonios' ? 1.15 : spec.readingMode === 'perpendiculariter' ? 1.05 : 1.0;
  const modeRangeBonus =
    spec.readingMode === 'perpendiculariter' ? 3 : spec.readingMode === 'transversim' ? 2 : 0;
  const modeRadiusBonus =
    spec.readingMode === 'transversim' ? 1.0 : spec.readingMode === 'diagonios' ? 0.25 : 0;
  const modeDurationMult = spec.readingMode === 'perpendiculariter' ? 1.2 : 1.0;

  // Lavinheta 24h Elemental Cycle bonus
  const hourPowerMult = hourMatches ? activeHour.powerBonusMult : 1.0;
  const epiMult = epizeucticonTriggered ? 1.18 : 1.0;

  const origin = port.getPlayerLocation();
  const direction = normalizeVector(port.getPlayerViewDirection());
  const effectiveRange = Math.max(4, Math.min(26, spec.range + modeRangeBonus));
  const effectiveRadius = Math.max(
    2,
    Math.min(10, spec.radius + catalystRadiusBonus + modeRadiusBonus),
  );
  const { focalPoint, targetBlock, hitEntity } = resolveFocalPoint(
    spec,
    port,
    origin,
    direction,
    effectiveRange,
  );

  const casterId = port.getPlayerId();
  const nearbyEntities = port.getEntitiesInRadius(focalPoint, effectiveRadius);
  const targets = nearbyEntities.filter(
    (e) => e.id !== casterId && (!e.isPlayer || config.allowPvP),
  );
  if (hitEntity && hitEntity.id !== casterId && !targets.some((t) => t.id === hitEntity.id)) {
    targets.unshift(hitEntity);
  }
  targets.sort(
    (a, b) => distanceVec3(a.location, focalPoint) - distanceVec3(b.location, focalPoint),
  );

  // Sample elemental & moral multiplier against primary target (if any) for display note
  const firstLiving = targets.find((e) => !e.isItem && !e.isPlayer) ?? null;
  let elementalMult = 1.0;
  let moralMult = 1.0;
  if (firstLiving) {
    const scala = lookupEntityScala(firstLiving.typeId, firstLiving.typeFamilies);
    elementalMult = getElementalMultiplier(spec.element, scala.element);
    moralMult = getMoralMultiplier(spec, firstLiving);
  }

  const totalPower = Number(
    (
      spec.power *
      catalystPowerMult *
      modePowerMult *
      hourPowerMult *
      epiMult *
      Math.max(0.85, elementalMult * 0.5 + moralMult * 0.5)
    ).toFixed(2),
  );
  const totalDuration = Math.max(40, Math.round(spec.durationTicks * modeDurationMult));

  const particleVars = buildParticleVariables(
    {
      glyphCellIndex: spec.glyphCol,
      glyphRow: spec.glyphRow,
      glyphCol: spec.glyphCol,
      primaryRgb: spec.primaryRgb,
      secondaryRgb: spec.secondaryRgb,
      radius: effectiveRadius,
      particleSpinDeg: spec.particleSpinDeg,
      particleArms: spec.particleArms,
      range: effectiveRange,
      particleHeight: spec.particleHeight,
    },
    direction,
  );

  const budget = { remaining: MAX_BLOCKS_PER_CAST };
  const ctx: PrimitiveContext = {
    spec,
    power: totalPower,
    durationTicks: totalDuration,
    radius: effectiveRadius,
    range: effectiveRange,
    origin,
    direction,
    focalPoint,
    targetBlock,
    targets,
    config,
    port,
    budget,
    grimoire,
    store,
    nowTick,
    particleVars,
  };

  // Dispatch unique hand-authored primitives for THIS exact spell (zero 27-archetype collapse!)
  let entitiesAffected = 0;
  let blocksModified = 0;
  const notes: string[] = [];

  const primaryRes = dispatchSpellOp(spec.primaryOp, ctx);
  entitiesAffected += primaryRes.entities;
  blocksModified += primaryRes.blocks;
  if (primaryRes.note) notes.push(primaryRes.note);

  // Reading Mode determines whether secondaryOp or polarityOp fires as companion:
  // - forward + perpendiculariter/transversim: secondaryOp (full synergy)
  // - reverse polarity: polarityOp (evacuation / inverse consequence)
  // - diagonios: secondaryOp AND half-budget polarityOp boost
  if (spec.polarity === 'reverse') {
    const revRes = dispatchSpellOp(spec.polarityOp, ctx);
    entitiesAffected += revRes.entities;
    blocksModified += revRes.blocks;
    if (revRes.note) notes.push(revRes.note);
  } else {
    const secRes = dispatchSpellOp(spec.secondaryOp, ctx);
    entitiesAffected += secRes.entities;
    blocksModified += secRes.blocks;
    if (secRes.note) notes.push(secRes.note);

    if (spec.readingMode === 'diagonios' && budget.remaining > 0) {
      const diagRes = dispatchSpellOp(spec.polarityOp, ctx);
      entitiesAffected += diagRes.entities;
      blocksModified += diagRes.blocks;
      if (diagRes.note) notes.push(diagRes.note);
    }
  }

  // GPU Molang particles: 1 primary call + max 1 extra burst on Synergy/Triplicatio
  let particlesSpawned = 0;
  port.spawnParticle(spec.particlePreset, focalPoint, particleVars);
  particlesSpawned += 1;

  const synergyTriggered = spec.synergyId !== null || spec.resonance === 'triplicatio';
  if (synergyTriggered) {
    port.spawnParticle('ars_magna:glyph_sigil_burst', origin, particleVars);
    particlesSpawned += 1;
  }

  // Dual-layer harmonic audio (pitch first, volume second per WorldActionPort)
  port.playSound(spec.soundId, spec.soundPitch, 0.72);
  if (hudPrefs.harmonicAudioLayer) {
    port.playSound(spec.secondarySoundId, spec.secondarySoundPitch, 0.42);
  }

  // Persistent discovery bitset (819 bits / 103 bytes)
  const newlyDiscovered = markSpellDiscovered(store, grimoire, spec.ordinalIndex);

  // Update mana bar cleanly via isolated HUD channel
  if (hudQueue) {
    const maxFocus = getMaxFocus(countDiscovered(grimoire.discovered), config);
    hudQueue.enqueueMana(
      state.focus,
      maxFocus,
      shouldShowManaBar(hudPrefs.manaBarVisibility, true, state.focus, maxFocus),
    );
  }

  const tags: string[] = [];
  if (hourMatches) tags.push(`Hora ${activeHour.element}`);
  if (elementalMult >= 1.3) tags.push('Contrariedade 1.35×');
  if (catalystUsed) tags.push(catalystUsed);
  if (epizeucticonTriggered) tags.push('Epizeucticon');
  if (newlyDiscovered) tags.push('NOVO!');

  const tagSuffix = tags.length > 0 ? ` §e[${tags.join(' | ')}]` : '';
  const summary = `§b[${spec.chamberCode}] §f${spec.ptName}§7: ${notes.slice(0, 2).join(' • ')}${tagSuffix}`;
  port.setActionBar(summary);

  return {
    castOk: true,
    reason: 'ok',
    spellId: spec.id,
    newlyDiscovered,
    epizeucticonTriggered,
    synergyTriggered,
    catalystUsed,
    particlesSpawned,
    entitiesAffected,
    blocksModified,
    summary,
    evaluation,
  };
}
