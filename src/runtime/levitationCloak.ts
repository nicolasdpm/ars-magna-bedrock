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
  const dir = player.getViewDirection();
  const hLen = Math.sqrt(dir.x * dir.x + dir.z * dir.z);
  const fx = hLen > 0.01 ? dir.x / hLen : 0;
  const fz = hLen > 0.01 ? dir.z / hLen : 1;

  if (state.mode === 'standing_flight') {
    if (player.isFlying) return; // Native creative/mayfly flight handles motion seamlessly
    const move = player.inputInfo.getMovementVector();
    // Forward vector (move.y) and strafe vector (move.x)
    const rightX = -fz;
    const rightZ = fx;
    const vx = (fx * move.y + rightX * move.x) * 0.62;
    const vz = (fz * move.y + rightZ * move.x) * 0.62;
    const vy = state.jumpHeld ? 0.42 : player.isSneaking ? -0.38 : 0.06;
    player.applyKnockback({ x: vx, z: vz }, vy);
    player.addEffect('slow_falling', 12, { amplifier: 0, showParticles: false });
    return;
  }

  if (state.mode === 'gliding') {
    // Free Elytra gliding: smooth steering along view direction, zero mana cost
    const vx = fx * 0.62;
    const vz = fz * 0.62;
    const vy = Math.max(-0.18, Math.min(0.12, dir.y * 0.35));
    player.applyKnockback({ x: vx, z: vz }, vy);
    player.addEffect('slow_falling', 12, { amplifier: 0, showParticles: false });
    return;
  }

  if (state.mode === 'glide_boost') {
    // Creative Elytra boost while holding Jump — zero fireworks required!
    const vx = fx * 0.88;
    const vz = fz * 0.88;
    const vy = Math.max(0.32, Math.min(0.75, dir.y * 0.55 + 0.36));
    player.applyKnockback({ x: vx, z: vz }, vy);
    player.addEffect('slow_falling', 12, { amplifier: 0, showParticles: false });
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
    for (const player of world.getAllPlayers()) {
      if (!player.isValid || !activeFlyers.has(player.id)) continue;
      const state = getOrCreateCloakState(player.id);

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
      const tickRes = stepCloakFlightTick(
        state,
        FLIGHT_INTERVAL_TICKS,
        player.isOnGround,
        arcane.focus,
        config.cloakFlightMode,
        config.manaMode,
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

      if (state.mode === 'grounded') {
        activeFlyers.delete(player.id);
        continue;
      }

      applyVectorFlightStep(player, state);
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
  if (!player.isValid || !isWearingLevitationCloak(player)) return;

  const state = getOrCreateCloakState(player.id);
  const config = hooks.getWorldConfig();
  const arcane = hooks.getArcaneState(player);
  const inputType = event.newButtonState === ButtonState.Pressed ? 'jump_pressed' : 'jump_released';

  const outcome = evaluateCloakInput(
    state,
    inputType,
    player.isOnGround,
    system.currentTick,
    arcane.focus,
    config.cloakFlightMode,
    config.manaMode,
  );

  if (outcome.toggledStandingFlight) {
    if (outcome.nextMode === 'standing_flight') {
      state.hasMayflyGranted = trySetMayfly(player, true);
      activeFlyers.add(player.id);
      ensureFlightLoopRunning(hooks);
      player.playSound('mob.enderdragon.flap', { pitch: 1.35, volume: 0.45 });
      player.onScreenDisplay.setActionBar(
        config.cloakFlightMode === 'infinite'
          ? '§b[Capa] Voo Criativo Ativo §7(Infinito)'
          : '§b[Capa] Voo Criativo Ativo §7(Consome Mana)',
      );
    } else {
      if (state.hasMayflyGranted) {
        trySetMayfly(player, false);
        state.hasMayflyGranted = false;
      }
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
