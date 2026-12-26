import { getAutomationTierForCount } from '../domain/kircherCanon.js';
import type { BedrockSpellSpec, LullLetter } from '../domain/types.js';

export const MAX_FOCUS = 100;
export const EPIZEUCTICON_WINDOW_TICKS = 160; // 8 seconds at 20 TPS
export const EPIZEUCTICON_COST_MULT = 0.65; // -35% Focus cost
export const EPIZEUCTICON_POWER_MULT = 1.25; // +25% Power

export interface PlayerArcaneState {
  focus: number;
  lastCastTick: number;
  expectedNextLetter: LullLetter | null;
  cooldowns: Map<string, number>;
}

export interface CastEvaluation {
  readonly allowed: boolean;
  readonly reason: 'ok' | 'insufficient_focus' | 'on_cooldown';
  readonly effectiveCost: number;
  readonly effectivePowerMult: number;
  readonly epizeucticonTriggered: boolean;
  readonly remainingCooldownTicks: number;
}

export function createPlayerArcaneState(): PlayerArcaneState {
  return {
    focus: MAX_FOCUS,
    lastCastTick: -1000,
    expectedNextLetter: null,
    cooldowns: new Map<string, number>(),
  };
}

export function regenerateFocus(
  state: PlayerArcaneState,
  discoveredCount: number,
  elapsedTicks: number,
): void {
  if (elapsedTicks <= 0) return;
  const tier = getAutomationTierForCount(discoveredCount);
  const gained = tier.focusRegenPerSecond * (elapsedTicks / 20);
  state.focus = Math.min(MAX_FOCUS, Number((state.focus + gained).toFixed(2)));
}

export function pruneExpiredCooldowns(state: PlayerArcaneState, currentTick: number): void {
  for (const [spellId, readyTick] of state.cooldowns.entries()) {
    if (currentTick >= readyTick) {
      state.cooldowns.delete(spellId);
    }
  }
}

export function evaluateCast(
  state: PlayerArcaneState,
  spell: BedrockSpellSpec,
  discoveredCount: number,
  currentTick: number,
): CastEvaluation {
  const readyTick = state.cooldowns.get(spell.id) ?? 0;
  if (currentTick < readyTick) {
    return {
      allowed: false,
      reason: 'on_cooldown',
      effectiveCost: spell.focusCost,
      effectivePowerMult: 1,
      epizeucticonTriggered: false,
      remainingCooldownTicks: readyTick - currentTick,
    };
  }

  const tier = getAutomationTierForCount(discoveredCount);
  const firstLetter = spell.letters[0] ?? 'B';
  const epizeucticonTriggered =
    state.expectedNextLetter !== null &&
    firstLetter === state.expectedNextLetter &&
    currentTick - state.lastCastTick <= EPIZEUCTICON_WINDOW_TICKS;

  const effectiveCost = Math.max(
    4,
    Math.round(
      spell.focusCost *
        tier.focusCostMultiplier *
        (epizeucticonTriggered ? EPIZEUCTICON_COST_MULT : 1.0),
    ),
  );

  if (state.focus < effectiveCost) {
    return {
      allowed: false,
      reason: 'insufficient_focus',
      effectiveCost,
      effectivePowerMult: epizeucticonTriggered ? EPIZEUCTICON_POWER_MULT : 1.0,
      epizeucticonTriggered,
      remainingCooldownTicks: 0,
    };
  }

  return {
    allowed: true,
    reason: 'ok',
    effectiveCost,
    effectivePowerMult: epizeucticonTriggered ? EPIZEUCTICON_POWER_MULT : 1.0,
    epizeucticonTriggered,
    remainingCooldownTicks: 0,
  };
}

export function commitCast(
  state: PlayerArcaneState,
  spell: BedrockSpellSpec,
  evaluation: CastEvaluation,
  currentTick: number,
): void {
  state.focus = Math.max(0, Number((state.focus - evaluation.effectiveCost).toFixed(2)));
  state.lastCastTick = currentTick;
  state.expectedNextLetter = spell.epizeucticonNextLetter;
  state.cooldowns.set(spell.id, currentTick + spell.cooldownTicks);
}
