import type { CloakFlightMode, ManaMode } from './types.js';

/**
 * Ars Magna v3.1.0 — Pure Domain Canon for the 12 New Hermetic Items
 * (4 Armors, 4 Weapons, 4 Tools/Artifacts) + Levitation Cloak Flight State Machine.
 * Zero dependency on @minecraft/server.
 */

export const ITEM_IDS_V31 = {
  // Armors (4)
  levitationCloak: 'ars_magna:levitation_cloak',
  crownOfDignities: 'ars_magna:crown_of_dignities',
  greavesOfScale: 'ars_magna:greaves_of_scale',
  bootsOfQuintessence: 'ars_magna:boots_of_quintessence',
  // Weapons (4)
  catoptricBlade: 'ars_magna:catoptric_blade',
  athanorWarhammer: 'ars_magna:athanor_warhammer',
  magneticHalberd: 'ars_magna:magnetic_halberd',
  musurgiaLyre: 'ars_magna:musurgia_lyre',
  // Tools & Artifacts (4)
  philosopherPickaxe: 'ars_magna:philosopher_pickaxe',
  sylvanHatchet: 'ars_magna:sylvan_hatchet',
  chronosPocketwatch: 'ars_magna:chronos_pocketwatch',
  transmutationChalice: 'ars_magna:transmutation_chalice',
} as const;

export const ALL_V31_ITEM_IDS: readonly string[] = Object.values(ITEM_IDS_V31);

export const V31_HELD_ARTIFACT_IDS: ReadonlySet<string> = new Set([
  ITEM_IDS_V31.catoptricBlade,
  ITEM_IDS_V31.athanorWarhammer,
  ITEM_IDS_V31.magneticHalberd,
  ITEM_IDS_V31.musurgiaLyre,
  ITEM_IDS_V31.philosopherPickaxe,
  ITEM_IDS_V31.sylvanHatchet,
  ITEM_IDS_V31.chronosPocketwatch,
  ITEM_IDS_V31.transmutationChalice,
]);

export const CONSECRATED_CLOAK_PROP = 'ars_magna:pallium_levitationis_v1';
export const CONSECRATED_CLOAK_LORE_TAG = 'Pallium Levitationis';
export const CONSECRATED_CLOAK_NAME = '§b§lCapa de Levitação §r§7(Pallium Levitationis)';

export const CLOAK_DOUBLE_TAP_WINDOW_TICKS = 10;
export const CLOAK_STANDING_MANA_PER_SEC = 8.0;
export const CLOAK_BOOST_MANA_PER_SEC = 6.0;
export const CLOAK_PROJECTILE_DAMAGE_MULT = 0.35; // 65% projectile reduction

export type CloakFlightModeState = 'grounded' | 'standing_flight' | 'gliding' | 'glide_boost';

export interface CloakFlightState {
  mode: CloakFlightModeState;
  lastJumpPressTick: number;
  jumpHeld: boolean;
  hasMayflyGranted: boolean;
  mayflyUnavailable: boolean;
  warnedMayflyUnavailable: boolean;
}

export function createCloakFlightState(): CloakFlightState {
  return {
    mode: 'grounded',
    lastJumpPressTick: -100,
    jumpHeld: false,
    hasMayflyGranted: false,
    mayflyUnavailable: false,
    warnedMayflyUnavailable: false,
  };
}

export interface CloakJumpOutcome {
  readonly nextMode: CloakFlightModeState;
  readonly attemptedStandingFlight: boolean;
  readonly startedBoost: boolean;
  readonly stoppedBoost: boolean;
}

/**
 * Pure input state machine for Option 1 (Consecrated Native Elytra + native `mayfly`):
 * - NEVER emulates standing flight or gliding via applyKnockback on non-gliding players.
 * - Tracks double-tap Jump ONLY to detect attempts when `mayfly` is unavailable (so runtime warns cleanly).
 * - When natively gliding (`isGliding`), holding Jump activates `glide_boost` (6 Mana/s, zero fireworks!).
 * - Releasing Jump while boosting returns to free native Elytra `gliding` (0 Mana/s).
 */
export function evaluateNativeCloakJump(
  state: CloakFlightState,
  event: 'jump_pressed' | 'jump_released',
  isGliding: boolean,
  isFlying: boolean,
  currentTick: number,
  currentMana: number,
  cloakFlightMode: CloakFlightMode,
  manaMode: ManaMode,
): CloakJumpOutcome {
  const freeFlight = cloakFlightMode === 'infinite' || manaMode === 'infinitus';

  if (event === 'jump_released') {
    state.jumpHeld = false;
    if (state.mode === 'glide_boost') {
      state.mode = isGliding ? 'gliding' : isFlying ? 'standing_flight' : 'grounded';
      return {
        nextMode: state.mode,
        attemptedStandingFlight: false,
        startedBoost: false,
        stoppedBoost: true,
      };
    }
    return {
      nextMode: state.mode,
      attemptedStandingFlight: false,
      startedBoost: false,
      stoppedBoost: false,
    };
  }

  // event === 'jump_pressed'
  state.jumpHeld = true;
  const dt = currentTick - state.lastJumpPressTick;
  const isDoubleTap = dt > 0 && dt <= CLOAK_DOUBLE_TAP_WINDOW_TICKS;
  state.lastJumpPressTick = isDoubleTap ? -100 : currentTick;

  if (isGliding) {
    if (freeFlight || currentMana >= 1) {
      state.mode = 'glide_boost';
      return {
        nextMode: 'glide_boost',
        attemptedStandingFlight: false,
        startedBoost: true,
        stoppedBoost: false,
      };
    }
    state.mode = 'gliding';
    return {
      nextMode: 'gliding',
      attemptedStandingFlight: false,
      startedBoost: false,
      stoppedBoost: false,
    };
  }

  if (isFlying) {
    state.mode = 'standing_flight';
    return {
      nextMode: 'standing_flight',
      attemptedStandingFlight: false,
      startedBoost: false,
      stoppedBoost: false,
    };
  }

  return {
    nextMode: state.mode,
    attemptedStandingFlight: isDoubleTap,
    startedBoost: false,
    stoppedBoost: false,
  };
}

export interface CloakTickOutcome {
  readonly nextMode: CloakFlightModeState;
  readonly manaDrained: number;
  readonly exhaustedMana: boolean;
  readonly applyBoost: boolean;
  readonly revokeMayfly: boolean;
}

/**
 * Pure per-tick mana & boost calculator for the Consecrated Native Elytra.
 * - Native `mayfly` flight (`isNativeFlying`): drains 8 Mana/s (0 in infinite mode).
 * - Native Elytra gliding (`isNativeGliding`): 0 Mana/s; holding Jump drains 6 Mana/s + applies clean forward/up boost.
 * - Otherwise: grounded, 0 Mana/s, zero knockback.
 */
export function stepNativeCloakTick(
  state: CloakFlightState,
  elapsedTicks: number,
  isNativeFlying: boolean,
  isNativeGliding: boolean,
  jumpHeld: boolean,
  currentMana: number,
  cloakFlightMode: CloakFlightMode,
  manaMode: ManaMode,
): CloakTickOutcome {
  const freeFlight = cloakFlightMode === 'infinite' || manaMode === 'infinitus';

  if (isNativeFlying) {
    state.mode = 'standing_flight';
    if (freeFlight) {
      return {
        nextMode: 'standing_flight',
        manaDrained: 0,
        exhaustedMana: false,
        applyBoost: false,
        revokeMayfly: false,
      };
    }
    const cost = Number(
      ((CLOAK_STANDING_MANA_PER_SEC * Math.max(0, elapsedTicks)) / 20).toFixed(2),
    );
    if (currentMana <= cost) {
      state.mode = 'grounded';
      state.jumpHeld = false;
      return {
        nextMode: 'grounded',
        manaDrained: Math.max(0, currentMana),
        exhaustedMana: true,
        applyBoost: false,
        revokeMayfly: true,
      };
    }
    return {
      nextMode: 'standing_flight',
      manaDrained: cost,
      exhaustedMana: false,
      applyBoost: false,
      revokeMayfly: false,
    };
  }

  if (isNativeGliding) {
    if (jumpHeld) {
      if (freeFlight) {
        state.mode = 'glide_boost';
        return {
          nextMode: 'glide_boost',
          manaDrained: 0,
          exhaustedMana: false,
          applyBoost: true,
          revokeMayfly: false,
        };
      }
      const cost = Number(((CLOAK_BOOST_MANA_PER_SEC * Math.max(0, elapsedTicks)) / 20).toFixed(2));
      if (currentMana <= cost) {
        state.mode = 'gliding';
        state.jumpHeld = false;
        return {
          nextMode: 'gliding',
          manaDrained: Math.max(0, currentMana),
          exhaustedMana: true,
          applyBoost: false,
          revokeMayfly: false,
        };
      }
      state.mode = 'glide_boost';
      return {
        nextMode: 'glide_boost',
        manaDrained: cost,
        exhaustedMana: false,
        applyBoost: true,
        revokeMayfly: false,
      };
    }
    state.mode = 'gliding';
    return {
      nextMode: 'gliding',
      manaDrained: 0,
      exhaustedMana: false,
      applyBoost: false,
      revokeMayfly: false,
    };
  }

  state.mode = 'grounded';
  return {
    nextMode: 'grounded',
    manaDrained: 0,
    exhaustedMana: false,
    applyBoost: false,
    revokeMayfly: false,
  };
}

export interface CloakVec3 {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface CloakFlightVector {
  readonly horizontal: { readonly x: number; readonly z: number };
  readonly vertical: number;
}

/**
 * Pure boost vector strictly for native `player.isGliding` boost (never used on ground or standing).
 */
export function computeElytraBoostVector(viewDir: CloakVec3): CloakFlightVector {
  return {
    horizontal: {
      x: viewDir.x * 0.72,
      z: viewDir.z * 0.72,
    },
    vertical: Math.max(0.08, Math.min(0.56, viewDir.y * 0.52 + 0.16)),
  };
}

export function computeCloakMitigatedDamage(
  rawDamage: number,
  cause: 'fall' | 'projectile' | 'other',
): number {
  if (cause === 'fall') return 0;
  if (cause === 'projectile') {
    return Math.max(0.5, Number((rawDamage * CLOAK_PROJECTILE_DAMAGE_MULT).toFixed(2)));
  }
  return rawDamage;
}

/**
 * Pure transmutation table for the Calix Transmutationis (Cálice da Transmutação) sneak-use.
 */
export const CHALICE_TRANSMUTATION_MAP: Readonly<Record<string, string>> = {
  'minecraft:raw_iron': 'minecraft:iron_ingot',
  'minecraft:raw_gold': 'minecraft:gold_ingot',
  'minecraft:raw_copper': 'minecraft:copper_ingot',
  'minecraft:iron_ingot': 'minecraft:gold_ingot',
  'minecraft:copper_ingot': 'minecraft:iron_ingot',
  'minecraft:coal': 'minecraft:amethyst_shard',
  'minecraft:amethyst_shard': 'ars_magna:quintessence_crystal',
  'minecraft:rotten_flesh': 'minecraft:leather',
  'minecraft:poisonous_potato': 'minecraft:golden_carrot',
  'minecraft:apple': 'minecraft:golden_apple',
  'minecraft:sand': 'minecraft:glass',
  'minecraft:cobblestone': 'minecraft:stone',
  'minecraft:gravel': 'minecraft:flint',
};

/** Sneak-use price of the chalice. Change the balance here (and the item lore, which quotes it). */
export const CHALICE_COMMON_MANA_COST = 10;
export const CHALICE_NOBLE_MANA_COST = 50;
export const CHALICE_NOBLE_COOLDOWN_TICKS = 300; // 15s, same as the elixir

/** Transmutations that raise the value of the item instead of just smelting or refining it. */
export const CHALICE_NOBLE_INPUTS: ReadonlySet<string> = new Set([
  'minecraft:iron_ingot',
  'minecraft:copper_ingot',
  'minecraft:amethyst_shard',
  'minecraft:poisonous_potato',
  'minecraft:apple',
]);
