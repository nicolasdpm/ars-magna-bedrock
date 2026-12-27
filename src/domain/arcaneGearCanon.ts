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

export const CLOAK_DOUBLE_TAP_WINDOW_TICKS = 7;
export const CLOAK_STANDING_MANA_PER_SEC = 4.0;
export const CLOAK_BOOST_MANA_PER_SEC = 3.0;
export const CLOAK_PROJECTILE_DAMAGE_MULT = 0.35; // 65% projectile reduction

export type CloakFlightModeState = 'grounded' | 'standing_flight' | 'gliding' | 'glide_boost';

export interface CloakFlightState {
  mode: CloakFlightModeState;
  lastJumpPressTick: number;
  jumpHeld: boolean;
  hasMayflyGranted: boolean;
}

export function createCloakFlightState(): CloakFlightState {
  return {
    mode: 'grounded',
    lastJumpPressTick: -100,
    jumpHeld: false,
    hasMayflyGranted: false,
  };
}

export interface CloakInputOutcome {
  readonly nextMode: CloakFlightModeState;
  readonly toggledStandingFlight: boolean;
  readonly startedGliding: boolean;
  readonly startedBoost: boolean;
  readonly stoppedBoost: boolean;
}

/**
 * Pure state machine for the Pallium Levitationis (Capa de Levitação):
 * - Double-tap Jump (<= 7 ticks) toggles Creative-style `standing_flight` (costs mana in 'mana' mode).
 * - Single Jump while airborne (not standing_flight) opens Elytra `gliding` (0 mana cost!).
 * - Holding Jump while `gliding` enters `glide_boost` (ascends like Creative Elytra, costs mana).
 * - Releasing Jump while `glide_boost` returns to free `gliding` (0 mana cost!).
 */
export function evaluateCloakInput(
  state: CloakFlightState,
  event: 'jump_pressed' | 'jump_released',
  isOnGround: boolean,
  currentTick: number,
  currentMana: number,
  cloakFlightMode: CloakFlightMode,
  manaMode: ManaMode,
): CloakInputOutcome {
  const freeFlight = cloakFlightMode === 'infinite' || manaMode === 'infinitus';
  const prev = state.mode;

  if (event === 'jump_released') {
    state.jumpHeld = false;
    if (state.mode === 'glide_boost') {
      state.mode = 'gliding';
      return {
        nextMode: 'gliding',
        toggledStandingFlight: false,
        startedGliding: false,
        startedBoost: false,
        stoppedBoost: true,
      };
    }
    return {
      nextMode: state.mode,
      toggledStandingFlight: false,
      startedGliding: false,
      startedBoost: false,
      stoppedBoost: false,
    };
  }

  // event === 'jump_pressed'
  state.jumpHeld = true;
  const dt = currentTick - state.lastJumpPressTick;
  const isDoubleTap = dt > 0 && dt <= CLOAK_DOUBLE_TAP_WINDOW_TICKS;
  state.lastJumpPressTick = currentTick;

  if (isDoubleTap) {
    // Consume the double-tap so a rapid 3rd press never double-triggers
    state.lastJumpPressTick = -100;
    if (state.mode === 'standing_flight') {
      state.mode = isOnGround ? 'grounded' : 'gliding';
      return {
        nextMode: state.mode,
        toggledStandingFlight: true,
        startedGliding: state.mode === 'gliding',
        startedBoost: false,
        stoppedBoost: false,
      };
    }
    if (freeFlight || currentMana >= 2) {
      state.mode = 'standing_flight';
      return {
        nextMode: 'standing_flight',
        toggledStandingFlight: true,
        startedGliding: false,
        startedBoost: false,
        stoppedBoost: false,
      };
    }
    state.mode = isOnGround ? 'grounded' : 'gliding';
    return {
      nextMode: state.mode,
      toggledStandingFlight: false,
      startedGliding: state.mode === 'gliding',
      startedBoost: false,
      stoppedBoost: false,
    };
  }

  if (state.mode === 'gliding') {
    if (freeFlight || currentMana >= 1) {
      state.mode = 'glide_boost';
      return {
        nextMode: 'glide_boost',
        toggledStandingFlight: false,
        startedGliding: false,
        startedBoost: true,
        stoppedBoost: false,
      };
    }
    return {
      nextMode: 'gliding',
      toggledStandingFlight: false,
      startedGliding: false,
      startedBoost: false,
      stoppedBoost: false,
    };
  }

  if (!isOnGround && state.mode === 'grounded') {
    state.mode = 'gliding';
    return {
      nextMode: 'gliding',
      toggledStandingFlight: false,
      startedGliding: true,
      startedBoost: false,
      stoppedBoost: false,
    };
  }

  return {
    nextMode: prev,
    toggledStandingFlight: false,
    startedGliding: false,
    startedBoost: false,
    stoppedBoost: false,
  };
}

export interface CloakTickOutcome {
  readonly nextMode: CloakFlightModeState;
  readonly manaDrained: number;
  readonly exhaustedMana: boolean;
  readonly applySlowFallingSafety: boolean;
}

export function stepCloakFlightTick(
  state: CloakFlightState,
  elapsedTicks: number,
  isOnGround: boolean,
  currentMana: number,
  cloakFlightMode: CloakFlightMode,
  manaMode: ManaMode,
): CloakTickOutcome {
  if (isOnGround && state.mode !== 'grounded') {
    state.mode = 'grounded';
    state.jumpHeld = false;
    return {
      nextMode: 'grounded',
      manaDrained: 0,
      exhaustedMana: false,
      applySlowFallingSafety: false,
    };
  }

  if (state.mode === 'grounded' || state.mode === 'gliding') {
    return {
      nextMode: state.mode,
      manaDrained: 0,
      exhaustedMana: false,
      applySlowFallingSafety: false,
    };
  }

  const freeFlight = cloakFlightMode === 'infinite' || manaMode === 'infinitus';
  if (freeFlight) {
    return {
      nextMode: state.mode,
      manaDrained: 0,
      exhaustedMana: false,
      applySlowFallingSafety: false,
    };
  }

  const perSec =
    state.mode === 'standing_flight' ? CLOAK_STANDING_MANA_PER_SEC : CLOAK_BOOST_MANA_PER_SEC;
  const cost = Number(((perSec * Math.max(0, elapsedTicks)) / 20).toFixed(2));
  if (currentMana <= cost) {
    state.mode = 'gliding';
    state.jumpHeld = false;
    return {
      nextMode: 'gliding',
      manaDrained: Math.max(0, currentMana),
      exhaustedMana: true,
      applySlowFallingSafety: true,
    };
  }

  return {
    nextMode: state.mode,
    manaDrained: cost,
    exhaustedMana: false,
    applySlowFallingSafety: false,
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
