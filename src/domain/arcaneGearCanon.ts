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

export const CLOAK_DOUBLE_TAP_WINDOW_TICKS = 10;
export const CLOAK_LAUNCH_GRACE_TICKS = 10;
export const CLOAK_GLIDE_MIN_FALL_VEL = -0.12;
export const CLOAK_AUTO_HOLD_GLIDE_FALL_VEL = -0.52;
export const CLOAK_GLIDE_MIN_AIR_TICKS = 5;
export const CLOAK_STANDING_MANA_PER_SEC = 4.0;
export const CLOAK_BOOST_MANA_PER_SEC = 3.0;
export const CLOAK_PROJECTILE_DAMAGE_MULT = 0.35; // 65% projectile reduction

export type CloakFlightModeState = 'grounded' | 'standing_flight' | 'gliding' | 'glide_boost';

export interface CloakFlightState {
  mode: CloakFlightModeState;
  lastJumpPressTick: number;
  lastGroundJumpTick: number;
  modeChangedTick: number;
  jumpHeld: boolean;
  hasMayflyGranted: boolean;
}

export function createCloakFlightState(): CloakFlightState {
  return {
    mode: 'grounded',
    lastJumpPressTick: -100,
    lastGroundJumpTick: -100,
    modeChangedTick: -100,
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
 * - Normal jump from ground (isOnGround or verticalVelocity > 0.15) NEVER activates gliding!
 * - Double-tap Jump (<= 10 ticks) toggles Creative-style `standing_flight` (costs mana in 'mana' mode).
 * - Pressing Jump again while genuinely falling (verticalVelocity <= -0.12 after >= 5 ticks airborne)
 *   opens Elytra `gliding` (0 mana cost!).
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
  verticalVelocity = 0,
): CloakInputOutcome {
  const freeFlight = cloakFlightMode === 'infinite' || manaMode === 'infinitus';
  const prev = state.mode;

  if (event === 'jump_released') {
    state.jumpHeld = false;
    if (state.mode === 'glide_boost') {
      state.mode = 'gliding';
      state.modeChangedTick = currentTick;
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
  if (isOnGround || verticalVelocity > 0.15) {
    state.lastGroundJumpTick = currentTick;
  }
  const dt = currentTick - state.lastJumpPressTick;
  const isDoubleTap = dt > 0 && dt <= CLOAK_DOUBLE_TAP_WINDOW_TICKS;
  state.lastJumpPressTick = currentTick;

  if (isDoubleTap) {
    // Consume the double-tap so a rapid 3rd press never double-triggers
    state.lastJumpPressTick = -100;
    if (state.mode === 'standing_flight') {
      state.mode = isOnGround ? 'grounded' : 'gliding';
      state.modeChangedTick = currentTick;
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
      state.modeChangedTick = currentTick;
      return {
        nextMode: 'standing_flight',
        toggledStandingFlight: true,
        startedGliding: false,
        startedBoost: false,
        stoppedBoost: false,
      };
    }
    const canFallbackGlide = !isOnGround && verticalVelocity <= CLOAK_GLIDE_MIN_FALL_VEL;
    state.mode = canFallbackGlide ? 'gliding' : 'grounded';
    state.modeChangedTick = currentTick;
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
      state.modeChangedTick = currentTick;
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

  const genuinelyFalling =
    !isOnGround &&
    verticalVelocity <= CLOAK_GLIDE_MIN_FALL_VEL &&
    currentTick - state.lastGroundJumpTick >= CLOAK_GLIDE_MIN_AIR_TICKS;

  if (genuinelyFalling && state.mode === 'grounded') {
    state.mode = 'gliding';
    state.modeChangedTick = currentTick;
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
  isNativeFlying = false,
  currentTick = 1000,
  verticalVelocity = 0,
): CloakTickOutcome {
  // Capture native mayfly Creative flight so mana drains accurately every tick!
  if (isNativeFlying) {
    if (state.mode !== 'standing_flight') {
      state.mode = 'standing_flight';
      state.modeChangedTick = currentTick;
    }
  } else {
    // Open gliding automatically only during a real high fall while holding Jump
    if (
      state.mode === 'grounded' &&
      state.jumpHeld &&
      !isOnGround &&
      verticalVelocity <= CLOAK_AUTO_HOLD_GLIDE_FALL_VEL
    ) {
      state.mode = 'gliding';
      state.modeChangedTick = currentTick;
      return {
        nextMode: 'gliding',
        manaDrained: 0,
        exhaustedMana: false,
        applySlowFallingSafety: false,
      };
    }

    if (isOnGround && state.mode !== 'grounded') {
      const withinLaunchGrace =
        state.mode === 'standing_flight' &&
        currentTick - state.modeChangedTick <= CLOAK_LAUNCH_GRACE_TICKS;
      if (!withinLaunchGrace) {
        state.mode = 'grounded';
        state.jumpHeld = false;
        state.modeChangedTick = currentTick;
        return {
          nextMode: 'grounded',
          manaDrained: 0,
          exhaustedMana: false,
          applySlowFallingSafety: false,
        };
      }
    }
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
    state.modeChangedTick = currentTick;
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
 * Pure aerodynamic & directional vector calculator for Script API flight/gliding.
 * Fixes Bedrock getMovementVector() strafe sign: x > 0 is LEFT (A), x < 0 is RIGHT (D).
 * In Minecraft right-handed coords (+X East, +Z South), left vector is (fz, -fx).
 */
export function computeCloakFlightVector(
  viewDir: CloakVec3,
  moveInput: { readonly x: number; readonly y: number },
  mode: CloakFlightModeState,
  jumpHeld: boolean,
  isSneaking: boolean,
  currentVel: CloakVec3,
): CloakFlightVector {
  const hLen = Math.sqrt(viewDir.x * viewDir.x + viewDir.z * viewDir.z);
  const fx = hLen > 0.001 ? viewDir.x / hLen : 0;
  const fz = hLen > 0.001 ? viewDir.z / hLen : 1;

  if (mode === 'standing_flight') {
    // Left vector = (fz, -fx); moveInput.x > 0 means LEFT, moveInput.y > 0 means FORWARD
    const wishX = fx * moveInput.y + fz * moveInput.x;
    const wishZ = fz * moveInput.y - fx * moveInput.x;
    const wLen = Math.sqrt(wishX * wishX + wishZ * wishZ);
    const nx = wLen > 1 ? wishX / wLen : wishX;
    const nz = wLen > 1 ? wishZ / wLen : wishZ;
    const targetVx = nx * 0.58;
    const targetVz = nz * 0.58;
    const targetVy = jumpHeld ? 0.38 : isSneaking ? -0.35 : 0.04;
    return {
      horizontal: {
        x: currentVel.x + (targetVx - currentVel.x) * 0.55,
        z: currentVel.z + (targetVz - currentVel.z) * 0.55,
      },
      vertical: currentVel.y + (targetVy - currentVel.y) * 0.55,
    };
  }

  if (mode === 'gliding') {
    // Free aerodynamic Elytra glide (0 mana): dive accelerates, level cruises, pitch-up slows
    const pitch = Math.max(-1, Math.min(1, viewDir.y));
    const speed =
      pitch < -0.1
        ? Math.min(1.1, 0.78 + -pitch * 0.35)
        : pitch > 0.15
          ? Math.max(0.48, 0.78 - pitch * 0.3)
          : 0.78;
    const targetVx = fx * speed;
    const targetVz = fz * speed;
    const targetVy =
      pitch > 0.15 ? Math.min(0.08, pitch * 0.12) : Math.max(-0.28, pitch * 0.35 - 0.04);
    return {
      horizontal: {
        x: currentVel.x + (targetVx - currentVel.x) * 0.35,
        z: currentVel.z + (targetVz - currentVel.z) * 0.35,
      },
      vertical: currentVel.y + (targetVy - currentVel.y) * 0.35,
    };
  }

  if (mode === 'glide_boost') {
    // Creative Elytra boost while holding Jump (3 mana/s, zero fireworks!)
    const speed = 0.92;
    const targetVx = fx * speed;
    const targetVz = fz * speed;
    const targetVy = Math.max(0.24, Math.min(0.68, viewDir.y * 0.65 + 0.34));
    return {
      horizontal: {
        x: currentVel.x + (targetVx - currentVel.x) * 0.45,
        z: currentVel.z + (targetVz - currentVel.z) * 0.45,
      },
      vertical: currentVel.y + (targetVy - currentVel.y) * 0.45,
    };
  }

  return { horizontal: { x: 0, z: 0 }, vertical: currentVel.y };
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
