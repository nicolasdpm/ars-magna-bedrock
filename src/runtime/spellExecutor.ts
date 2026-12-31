import { up } from '../domain/arcana.js';
import { getElementalHour } from '../domain/lavinhetaCycle.js';
import type { BedrockSpellSpec, PlayerHudPrefs, WorldConfig } from '../domain/types.js';
import { isInverted } from '../engine/combinatorialEngine.js';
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
import { ArcanaContext, type CastModifiers } from './arcana/arcanaContext.js';
import type { ArcanaPort } from './arcana/arcanaPort.js';
import { WardBook } from './arcana/wardBook.js';
import { type PlayerHudQueue, shouldShowManaBar } from './hudBridge.js';
import { buildParticleVariables } from './particleBridge.js';
import {
  normalizeVector,
  OFFHAND_CATALYST_MAP,
  type OffhandCatalystSpec,
  type WorldActionPort,
} from './worldTables.js';

export interface ExecuteSpellOptions {
  readonly config?: WorldConfig;
  readonly hudPrefs?: PlayerHudPrefs;
  readonly hudQueue?: PlayerHudQueue;
  /** Where the triggers and timers of each cast live. */
  readonly book?: WardBook;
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
  /** There was nothing to act on: mana and cooldown were given back. */
  readonly fizzled: boolean;
  readonly summary: string;
  readonly evaluation: CastEvaluation;
}

function resolveOffhandCatalyst(port: WorldActionPort): OffhandCatalystSpec | null {
  const item = port.getOffhandItem();
  if (!item) return null;
  return OFFHAND_CATALYST_MAP[item.typeId] ?? null;
}

/** The action bar holds about two lines: the whole text lives in the menus. */
function clip(text: string, max: number): string {
  return text.length <= max ? text : `${text.slice(0, text.lastIndexOf(' ', max))}…`;
}

export function executeSpell(
  spec: BedrockSpellSpec,
  state: PlayerArcaneState,
  grimoire: GrimoireState,
  store: PropertyStore,
  port: ArcanaPort,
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
      fizzled: false,
      summary: reasonPt,
      evaluation,
    };
  }

  const epizeucticonTriggered = evaluation.epizeucticonTriggered;
  commitCast(state, spec, evaluation, nowTick);

  const catalystUsed = catalyst?.labelPt ?? null;
  const { readingMode } = spec;
  const mods: CastModifiers = {
    power:
      spec.power *
      (1 + (catalyst?.powerBonus ?? 0)) *
      (readingMode === 'diagonios' ? 1.15 : readingMode === 'perpendiculariter' ? 1.05 : 1) *
      (hourMatches ? activeHour.powerBonusMult : 1) *
      (epizeucticonTriggered ? 1.18 : 1),
    rangeBonus: readingMode === 'perpendiculariter' ? 3 : readingMode === 'transversim' ? 2 : 0,
    radiusBonus: Math.min(3, catalyst?.radiusBonus ?? 0) + (readingMode === 'transversim' ? 1 : 0),
    durationMult: readingMode === 'perpendiculariter' ? 1.2 : 1,
  };

  const book = options?.book ?? new WardBook();
  book.emit(
    port.getPlayerId(),
    'cast',
    {
      n: evaluation.effectiveCost,
      e: null,
      by: null,
      at: port.getPlayerLocation(),
      type: spec.chamberCode,
      kind: spec.figure,
      stop: () => undefined,
    },
    nowTick,
  );
  const arcana = new ArcanaContext({
    spec,
    inverted: isInverted(spec),
    mods,
    port,
    book,
    config,
    arcane: state,
    maxMana: getMaxFocus(discoveredCount, config),
    manaSpent: evaluation.effectiveCost,
    grimoire,
    store,
  });
  const origin = port.getPlayerLocation();
  const direction = normalizeVector(port.getPlayerViewDirection());
  const focalPoint =
    spec.figure === 'A' ? up(origin, 0.5) : (arcana.aim?.location ?? up(arcana.top, 0.2));
  try {
    spec.body(arcana);
  } catch (err) {
    console.warn(`[ArsMagna:${spec.id}]`, err);
    arcana.fail('A câmara não se abriu.');
  }
  arcana.settle();

  const particleVars = buildParticleVariables(
    { ...spec, radius: spec.radius + mods.radiusBonus },
    direction,
  );
  const { entities: entitiesAffected, blocks: blocksModified, notes } = arcana.tally;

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
  if (catalystUsed) tags.push(catalystUsed);
  if (epizeucticonTriggered) tags.push('Epizeucticon');
  if (newlyDiscovered) tags.push('NOVO!');

  const tagSuffix = tags.length > 0 ? ` §e[${tags.join(' | ')}]` : '';
  const summary = `§b[${spec.chamberCode}] §f${spec.ptName}§7: ${notes.length > 0 ? notes.slice(0, 2).join(' • ') : clip(spec.effectSummary, 110)}${tagSuffix}`;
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
    fizzled: arcana.tally.failed,
    summary,
    evaluation,
  };
}
