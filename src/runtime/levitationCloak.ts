import {
  ButtonState,
  EntityComponentTypes,
  EntityDamageCause,
  type EntityHurtBeforeEvent,
  EquipmentSlot,
  GameMode,
  InputButton,
  type Player,
  type PlayerButtonInputAfterEvent,
  system,
  world,
} from '@minecraft/server';
import {
  type CloakFlightState,
  computeCloakFlightVector,
  computeCloakMitigatedDamage,
  createCloakFlightState,
  evaluateCloakInput,
  ITEM_IDS_V31,
  stepCloakFlightTick,
} from '../domain/arcaneGearCanon.js';
import type { WorldConfig } from '../domain/types.js';
import type { PlayerArcaneState } from '../engine/focusSystem.js';

export interface CloakRuntimeHooks {
  readonly getArcaneState: (player: Player) => PlayerArcaneState;
  readonly getWorldConfig: () => WorldConfig;
  readonly getMaxMana: (player: Player) => number;
  readonly onManaChanged: (player: Player) => void;
}

const cloakStates = new Map<string, CloakFlightState>();
const activeFlyers = new Set<string>();
let flightLoopId: number | null = null;
const FLIGHT_INTERVAL_TICKS = 2;
const MAYFLY_GRANTED_PROP = 'ars_magna:cloak_mayfly_granted';

export function getOrCreateCloakState(playerId: string): CloakFlightState {
  let state = cloakStates.get(playerId);
  if (!state) {
    state = createCloakFlightState();
    cloakStates.set(playerId, state);
  }
  return state;
}

export function isWearingLevitationCloak(player: Player): boolean {
  if (!player.isValid) return false;
  const equip = player.getComponent(EntityComponentTypes.Equippable);
  const chest = equip?.getEquipment(EquipmentSlot.Chest);
  return chest?.typeId === ITEM_IDS_V31.levitationCloak;
}

function trySetMayfly(player: Player, enabled: boolean): boolean {
  if (!player.isValid || player.getGameMode() === GameMode.Creative) return false;
  try {
    player.runCommand(`ability @s mayfly ${enabled ? 'true' : 'false'}`);
    player.setDynamicProperty(MAYFLY_GRANTED_PROP, enabled);
    return enabled;
  } catch (err) {
    console.warn('[ArsMagna:cloak] mayfly command unavailable (using Script API flight):', err);
    return false;
  }
}

export function reconcileCloakOnSpawn(player: Player): void {
  if (!player.isValid || player.getGameMode() === GameMode.Creative) return;
  const granted = player.getDynamicProperty(MAYFLY_GRANTED_PROP);
  if (granted === true && !isWearingLevitationCloak(player)) {
    try {
      player.runCommand('ability @s mayfly false');
    } catch (err) {
      console.warn('[ArsMagna:cloak] Failed to revoke stale mayfly on spawn:', err);
    }
    player.setDynamicProperty(MAYFLY_GRANTED_PROP, false);
  }
}

export function cleanupPlayerCloak(player: Player | undefined, playerId: string): void {
  activeFlyers.delete(playerId);
  const state = cloakStates.get(playerId);
  if (state?.hasMayflyGranted && player?.isValid) {
    trySetMayfly(player, false);
    state.hasMayflyGranted = false;
  }
  if (state) {
    state.mode = 'grounded';
    state.jumpHeld = false;
  }
  cloakStates.delete(playerId);
  stopFlightLoopIfIdle();
}

function stopFlightLoopIfIdle(): void {
  if (activeFlyers.size === 0 && flightLoopId !== null) {
    system.clearRun(flightLoopId);
    flightLoopId = null;
  }
}

function applyVectorFlightStep(player: Player, state: CloakFlightState): void {
  // Native creative/mayfly flight handles 60 FPS motion seamlessly — never fight it!
  if (player.isFlying) return;

  const dir = player.getViewDirection();
  const move = player.inputInfo.getMovementVector();
  const currentVel = player.getVelocity();
  const vec = computeCloakFlightVector(
    dir,
    move,
    state.mode,
    state.jumpHeld,
    player.isSneaking,
    currentVel,
  );
  player.applyKnockback(vec.horizontal, vec.vertical);
}

/**
 * Called from the existing 10-tick periodic loop to keep native `mayfly` and
 * mana-draining flight tracking in sync without adding any extra interval.
 */
export function syncCloakWearerState(player: Player, hooks: CloakRuntimeHooks): void {
  if (!player.isValid || player.getGameMode() === GameMode.Creative) return;
  const state = getOrCreateCloakState(player.id);
  const wearing = isWearingLevitationCloak(player);
  const config = hooks.getWorldConfig();
  const arcane = hooks.getArcaneState(player);
  const freeFlight = config.cloakFlightMode === 'infinite' || config.manaMode === 'infinitus';

  if (!wearing) {
    if (state.hasMayflyGranted || player.getDynamicProperty(MAYFLY_GRANTED_PROP) === true) {
      trySetMayfly(player, false);
      state.hasMayflyGranted = false;
    }
    if (activeFlyers.delete(player.id)) {
      stopFlightLoopIfIdle();
    }
    return;
  }

  // Player IS wearing the Levitation Cloak in non-Creative mode
  if (freeFlight || arcane.focus >= 2) {
    if (!state.hasMayflyGranted) {
      state.hasMayflyGranted = trySetMayfly(player, true);
    }
  } else if (!freeFlight && arcane.focus < 1 && state.hasMayflyGranted) {
    trySetMayfly(player, false);
    state.hasMayflyGranted = false;
    if (player.isFlying || !player.isOnGround) {
      player.addEffect('slow_falling', 100, { amplifier: 0, showParticles: false });
      player.onScreenDisplay.setActionBar('§e[Capa] Mana esgotada — modo Planar seguro (0 mana)');
    }
  }

  if (player.isFlying || (state.jumpHeld && !player.isOnGround)) {
    activeFlyers.add(player.id);
    ensureFlightLoopRunning(hooks);
  }
}

function ensureFlightLoopRunning(hooks: CloakRuntimeHooks): void {
  if (flightLoopId !== null) return;
  flightLoopId = system.runInterval(() => {
    if (activeFlyers.size === 0) {
      stopFlightLoopIfIdle();
      return;
    }

    const config = hooks.getWorldConfig();
    const nowTick = system.currentTick;
    for (const player of world.getAllPlayers()) {
      if (!player.isValid || !activeFlyers.has(player.id)) continue;
      const state = getOrCreateCloakState(player.id);

      if (player.getGameMode() === GameMode.Creative) {
        state.mode = 'grounded';
        state.jumpHeld = false;
        activeFlyers.delete(player.id);
        continue;
      }

      if (!isWearingLevitationCloak(player)) {
        if (state.hasMayflyGranted) {
          trySetMayfly(player, false);
          state.hasMayflyGranted = false;
        }
        state.mode = 'grounded';
        state.jumpHeld = false;
        activeFlyers.delete(player.id);
        player.addEffect('slow_falling', 80, { amplifier: 0, showParticles: false });
        continue;
      }

      const arcane = hooks.getArcaneState(player);
      const isNativeFlying = player.isFlying;
      const velY = player.getVelocity().y;
      const tickRes = stepCloakFlightTick(
        state,
        FLIGHT_INTERVAL_TICKS,
        player.isOnGround,
        arcane.focus,
        config.cloakFlightMode,
        config.manaMode,
        isNativeFlying,
        nowTick,
        velY,
      );

      if (tickRes.manaDrained > 0) {
        arcane.focus = Math.max(0, Number((arcane.focus - tickRes.manaDrained).toFixed(2)));
        hooks.onManaChanged(player);
      }

      if (tickRes.exhaustedMana) {
        if (state.hasMayflyGranted) {
          trySetMayfly(player, false);
          state.hasMayflyGranted = false;
        }
        player.addEffect('slow_falling', 100, { amplifier: 0, showParticles: false });
        player.onScreenDisplay.setActionBar('§e[Capa] Mana esgotada — modo Planar seguro (0 mana)');
        player.playSound('block.beacon.deactivate', { pitch: 1.1, volume: 0.5 });
      }

      if (state.mode === 'grounded' && !state.jumpHeld) {
        activeFlyers.delete(player.id);
        continue;
      }

      if (state.mode !== 'grounded') {
        applyVectorFlightStep(player, state);
      }
    }

    stopFlightLoopIfIdle();
  }, FLIGHT_INTERVAL_TICKS);
}

export function handleCloakButtonInput(
  event: PlayerButtonInputAfterEvent,
  hooks: CloakRuntimeHooks,
): void {
  if (event.button !== InputButton.Jump) return;
  const player = event.player;
  if (
    !player.isValid ||
    player.getGameMode() === GameMode.Creative ||
    !isWearingLevitationCloak(player)
  ) {
    return;
  }

  const state = getOrCreateCloakState(player.id);
  const config = hooks.getWorldConfig();
  const arcane = hooks.getArcaneState(player);
  const inputType = event.newButtonState === ButtonState.Pressed ? 'jump_pressed' : 'jump_released';
  const velY = player.getVelocity().y;

  // If native mayfly flight is active, track mana loop without fighting native double-tap
  if (player.isFlying) {
    state.jumpHeld = inputType === 'jump_pressed';
    activeFlyers.add(player.id);
    ensureFlightLoopRunning(hooks);
    return;
  }

  const outcome = evaluateCloakInput(
    state,
    inputType,
    player.isOnGround,
    system.currentTick,
    arcane.focus,
    config.cloakFlightMode,
    config.manaMode,
    velY,
  );

  if (outcome.toggledStandingFlight) {
    if (outcome.nextMode === 'standing_flight') {
      if (!state.hasMayflyGranted) {
        state.hasMayflyGranted = trySetMayfly(player, true);
      }
      activeFlyers.add(player.id);
      ensureFlightLoopRunning(hooks);
      player.playSound('mob.enderdragon.flap', { pitch: 1.35, volume: 0.45 });
      player.onScreenDisplay.setActionBar(
        config.cloakFlightMode === 'infinite'
          ? '§b[Capa] Voo Criativo Ativo §7(Infinito)'
          : '§b[Capa] Voo Criativo Ativo §7(Consome Mana)',
      );
    } else {
      // Keep native mayfly enabled while wearing cloak with mana; only clear flight loop state
      if (outcome.nextMode === 'grounded') {
        activeFlyers.delete(player.id);
        stopFlightLoopIfIdle();
      } else {
        activeFlyers.add(player.id);
        ensureFlightLoopRunning(hooks);
      }
      player.addEffect('slow_falling', 60, { amplifier: 0, showParticles: false });
      player.onScreenDisplay.setActionBar('§7[Capa] Voo desativado');
    }
    return;
  }

  if (outcome.startedGliding) {
    activeFlyers.add(player.id);
    ensureFlightLoopRunning(hooks);
    player.playSound('mob.enderdragon.flap', { pitch: 1.15, volume: 0.38 });
    player.onScreenDisplay.setActionBar('§a[Capa] Planar Elytra §7(0 mana)');
  } else if (outcome.startedBoost) {
    activeFlyers.add(player.id);
    ensureFlightLoopRunning(hooks);
    player.playSound('mob.breeze.jump', { pitch: 1.25, volume: 0.4 });
  } else if (outcome.stoppedBoost && state.mode === 'gliding') {
    activeFlyers.add(player.id);
    ensureFlightLoopRunning(hooks);
  }
}

/**
 * Called inside `world.beforeEvents.entityHurt` (restricted-execution safe!):
 * - Cancels ALL fall damage while wearing the Levitation Cloak.
 * - Reduces projectile damage by 65% and defers crystalline sound via system.run().
 */
export function handleCloakBeforeHurt(event: EntityHurtBeforeEvent): boolean {
  const target = event.hurtEntity;
  if (!target.isValid || target.typeId !== 'minecraft:player') return false;
  const player = target as Player;
  if (!isWearingLevitationCloak(player)) return false;

  const cause = event.damageSource.cause;
  if (cause === EntityDamageCause.fall) {
    event.cancel = true;
    return true;
  }
  if (cause === EntityDamageCause.projectile) {
    const reduced = computeCloakMitigatedDamage(event.damage, 'projectile');
    event.damage = reduced;
    system.run(() => {
      if (player.isValid) {
        player.playSound('block.amethyst_block.chime', { pitch: 1.45, volume: 0.6 });
      }
    });
    return true;
  }
  return false;
}

export function isPlayerCloakAirborne(playerId: string): boolean {
  return activeFlyers.has(playerId);
}
