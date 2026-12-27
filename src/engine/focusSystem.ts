import { getAutomationTierForCount } from '../domain/kircherCanon.js';
import type { BedrockSpellSpec, LullLetter, WorldConfig } from '../domain/types.js';
import { DEFAULT_WORLD_CONFIG, getEffectiveDifficultyModifiers } from './worldConfig.js';

export const BASE_MAX_FOCUS = 100;
export const MAX_FOCUS = BASE_MAX_FOCUS;
export const EPIZEUCTICON_WINDOW_TICKS = 160; // 8 seconds at 20 TPS
export const EPIZEUCTICON_COST_MULT = 0.65; // -35% Mana cost
export const EPIZEUCTICON_POWER_MULT = 1.25; // +25% Power

export interface PlayerArcaneState {
  focus: number;
  lastCastTick: number;
  lastDamagedTick: number;
  expectedNextLetter: LullLetter | null;
  cooldowns: Map<string, number>;
}

export interface CastEvaluation {
  readonly allowed: boolean;
  readonly reason: 'ok' | 'insufficient_focus' | 'on_cooldown';
  readonly effectiveCost: number;
  readonly effectiveCooldownTicks: number;
  readonly effectivePowerMult: number;
  readonly epizeucticonTriggered: boolean;
  readonly remainingCooldownTicks: number;
}

export function createPlayerArcaneState(): PlayerArcaneState {
  return {
    focus: BASE_MAX_FOCUS,
    lastCastTick: -1000,
    lastDamagedTick: -10000,
    expectedNextLetter: null,
    cooldowns: new Map<string, number>(),
  };
}

export function getMaxFocus(
  discoveredCount: number,
  config: WorldConfig = DEFAULT_WORLD_CONFIG,
): number {
  if (!config.masteryMaxManaEnabled) return BASE_MAX_FOCUS;
  return getAutomationTierForCount(discoveredCount).maxMana;
}

export function markPlayerDamaged(state: PlayerArcaneState, currentTick: number): void {
  state.lastDamagedTick = currentTick;
}

export function regenerateFocus(
  state: PlayerArcaneState,
  discoveredCount: number,
  elapsedTicks: number,
  config: WorldConfig = DEFAULT_WORLD_CONFIG,
  options?: { readonly isSneaking?: boolean; readonly currentTick?: number },
): void {
  if (elapsedTicks <= 0) return;
  const maxFocus = getMaxFocus(discoveredCount, config);
  if (config.manaMode === 'infinitus') {
    state.focus = maxFocus;
    return;
  }
  if (config.manaMode === 'lapis_tantum') {
    if (state.focus > maxFocus) state.focus = maxFocus;
    return;
  }
  if (config.manaMode === 'contemplatio' && options?.isSneaking !== true) {
    if (state.focus > maxFocus) state.focus = maxFocus;
    return;
  }

  const mods = getEffectiveDifficultyModifiers(config);
  if (
    mods.combatNoRegenTicks > 0 &&
    options?.currentTick !== undefined &&
    options.currentTick - state.lastDamagedTick < mods.combatNoRegenTicks
  ) {
    return;
  }

  const tier = getAutomationTierForCount(discoveredCount);
  const contemplationBoost = config.manaMode === 'contemplatio' ? 1.5 : 1.0;
  const gained =
    tier.focusRegenPerSecond * mods.regenMult * contemplationBoost * (elapsedTicks / 20);
  state.focus = Math.min(maxFocus, Number((state.focus + gained).toFixed(2)));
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
  config: WorldConfig = DEFAULT_WORLD_CONFIG,
  offhandCostDiscount = 0,
): CastEvaluation {
  const mods = getEffectiveDifficultyModifiers(config);
  const effectiveCooldownTicks = Math.max(10, Math.round(spell.cooldownTicks * mods.cooldownMult));
  const readyTick = state.cooldowns.get(spell.id) ?? 0;
  if (currentTick < readyTick) {
    return {
      allowed: false,
      reason: 'on_cooldown',
      effectiveCost: spell.focusCost,
      effectiveCooldownTicks,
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

  const discountFactor = Math.max(0.5, 1 - Math.max(0, Math.min(0.45, offhandCostDiscount)));
  const effectiveCost =
    config.manaMode === 'infinitus'
      ? 0
      : Math.max(
          2,
          Math.round(
            spell.focusCost *
              tier.focusCostMultiplier *
              mods.costMult *
              discountFactor *
              (epizeucticonTriggered ? EPIZEUCTICON_COST_MULT : 1.0),
          ),
        );

  if (config.manaMode !== 'infinitus' && state.focus < effectiveCost) {
    return {
      allowed: false,
      reason: 'insufficient_focus',
      effectiveCost,
      effectiveCooldownTicks,
      effectivePowerMult: epizeucticonTriggered ? EPIZEUCTICON_POWER_MULT : 1.0,
      epizeucticonTriggered,
      remainingCooldownTicks: 0,
    };
  }

  return {
    allowed: true,
    reason: 'ok',
    effectiveCost,
    effectiveCooldownTicks,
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
  state.cooldowns.set(spell.id, currentTick + evaluation.effectiveCooldownTicks);
}
