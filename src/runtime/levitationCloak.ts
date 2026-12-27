import {
  ButtonState,
  EntityComponentTypes,
  EntityDamageCause,
  type EntityHurtBeforeEvent,
  EquipmentSlot,
  GameMode,
  InputButton,
  ItemStack,
  type Player,
  type PlayerButtonInputAfterEvent,
  system,
  world,
} from '@minecraft/server';
import {
  type CloakFlightState,
  CONSECRATED_CLOAK_LORE_TAG,
  CONSECRATED_CLOAK_NAME,
  CONSECRATED_CLOAK_PROP,
  computeCloakMitigatedDamage,
  computeElytraBoostVector,
  createCloakFlightState,
  evaluateNativeCloakJump,
  ITEM_IDS_V31,
  stepNativeCloakTick,
} from '../domain/arcaneGearCanon.js';
import { ITEM_LORE_CATALOG } from '../domain/itemLoreCatalog.js';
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
const FLIGHT_INTERVAL_TICKS = 4; // 5 Hz (200ms) — smooth native Elytra boost, minimal TPS cost
const MAYFLY_GRANTED_PROP = 'ars_magna:cloak_mayfly_granted';

export function getOrCreateCloakState(playerId: string): CloakFlightState {
  let state = cloakStates.get(playerId);
  if (!state) {
    state = createCloakFlightState();
    cloakStates.set(playerId, state);
  }
  return state;
}

export function createConsecratedCloakItem(): ItemStack {
  const elytra = new ItemStack('minecraft:elytra', 1);
  elytra.nameTag = CONSECRATED_CLOAK_NAME;
  elytra.setDynamicProperty(CONSECRATED_CLOAK_PROP, true);
  elytra.setLore([...(ITEM_LORE_CATALOG[ITEM_IDS_V31.levitationCloak] ?? [])]);
  return elytra;
}

export function isConsecratedCloakItem(item: ItemStack | undefined): boolean {
  if (item?.typeId !== 'minecraft:elytra') return false;
  try {
    if (item.getDynamicProperty(CONSECRATED_CLOAK_PROP) === true) return true;
    return item.getLore().some((line) => line.includes(CONSECRATED_CLOAK_LORE_TAG));
  } catch (err) {
    console.warn('[ArsMagna:cloak] Failed to inspect cloak metadata:', err);
    return false;
  }
}

/**
 * Seamlessly upgrades any crafted/legacy `ars_magna:levitation_cloak` in chest or
 * inventory into the real consecrated `minecraft:elytra` (Option 1).
 */
export function convertLegacyCloakItems(player: Player): boolean {
  if (!player.isValid) return false;
  let converted = false;

  try {
    const equip = player.getComponent(EntityComponentTypes.Equippable);
    const chest = equip?.getEquipment(EquipmentSlot.Chest);
    if (equip && chest?.typeId === ITEM_IDS_V31.levitationCloak) {
      equip.setEquipment(EquipmentSlot.Chest, createConsecratedCloakItem());
      converted = true;
    }
  } catch (err) {
    console.warn('[ArsMagna:cloak] Failed to convert legacy cloak in chest slot:', err);
  }

  try {
    const container = player.getComponent(EntityComponentTypes.Inventory)?.container;
    if (container) {
      for (let slot = 0; slot < container.size; slot += 1) {
        const item = container.getItem(slot);
        if (item?.typeId === ITEM_IDS_V31.levitationCloak) {
          container.setItem(slot, createConsecratedCloakItem());
          converted = true;
        }
      }
    }
  } catch (err) {
    console.warn('[ArsMagna:cloak] Failed to convert legacy cloak in inventory:', err);
  }

  if (converted) {
    player.onScreenDisplay.setActionBar(
      '§b[Capa] Pallium Levitationis consagrado (Elytra real ativa!)',
    );
    try {
      player.playSound('block.amethyst_block.chime', { pitch: 1.35, volume: 0.7 });
    } catch (err) {
      console.warn('[ArsMagna:cloak] Failed to play consecration sound:', err);
    }
  }

  return converted;
}

export function isWearingLevitationCloak(player: Player): boolean {
  if (!player.isValid) return false;
  const equip = player.getComponent(EntityComponentTypes.Equippable);
  return isConsecratedCloakItem(equip?.getEquipment(EquipmentSlot.Chest));
}

export function isCloakDrainingMana(playerId: string, config: WorldConfig): boolean {
  if (config.cloakFlightMode === 'infinite' || config.manaMode === 'infinitus') return false;
  const state = cloakStates.get(playerId);
  return state?.mode === 'standing_flight' || state?.mode === 'glide_boost';
}

function trySetMayfly(player: Player, state: CloakFlightState, enabled: boolean): boolean {
  if (!player.isValid || player.getGameMode() === GameMode.Creative) return false;
  if (enabled && state.mayflyUnavailable) return false;
  try {
    player.runCommand(`ability @s mayfly ${enabled ? 'true' : 'false'}`);
    player.setDynamicProperty(MAYFLY_GRANTED_PROP, enabled);
    if (enabled) state.mayflyUnavailable = false;
    return enabled;
  } catch (err) {
    if (enabled) {
      state.mayflyUnavailable = true;
    }
    console.warn('[ArsMagna:cloak] mayfly unavailable (requires Cheats + Education Edition):', err);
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
    trySetMayfly(player, state, false);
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

/**
 * Called from the existing 10-tick periodic loop to keep consecrated Elytra conversion,
 * native `mayfly`, and active flight tracking in sync without adding any extra idle interval.
 */
export function syncCloakWearerState(player: Player, hooks: CloakRuntimeHooks): void {
  if (!player.isValid) return;
  convertLegacyCloakItems(player);

  if (player.getGameMode() === GameMode.Creative) {
    activeFlyers.delete(player.id);
    stopFlightLoopIfIdle();
    return;
  }

  const state = getOrCreateCloakState(player.id);
  const wearing = isWearingLevitationCloak(player);
  const config = hooks.getWorldConfig();
  const arcane = hooks.getArcaneState(player);
  const freeFlight = config.cloakFlightMode === 'infinite' || config.manaMode === 'infinitus';

  if (!wearing) {
    if (state.hasMayflyGranted || player.getDynamicProperty(MAYFLY_GRANTED_PROP) === true) {
      trySetMayfly(player, state, false);
      state.hasMayflyGranted = false;
    }
    state.mode = 'grounded';
    state.jumpHeld = false;
    if (activeFlyers.delete(player.id)) {
      stopFlightLoopIfIdle();
    }
    return;
  }

  if (freeFlight || arcane.focus >= 2) {
    if (!state.hasMayflyGranted && !state.mayflyUnavailable) {
      state.hasMayflyGranted = trySetMayfly(player, state, true);
    }
  } else if (!freeFlight && arcane.focus < 1 && state.hasMayflyGranted) {
    trySetMayfly(player, state, false);
    state.hasMayflyGranted = false;
    if (player.isFlying || !player.isOnGround) {
      player.addEffect('slow_falling', 100, { amplifier: 0, showParticles: false });
      player.onScreenDisplay.setActionBar('§e[Capa] Mana esgotada — use Planar da Elytra (0 mana)');
    }
  }

  if (player.isFlying || player.isGliding) {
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
          trySetMayfly(player, state, false);
          state.hasMayflyGranted = false;
        }
        state.mode = 'grounded';
        state.jumpHeld = false;
        activeFlyers.delete(player.id);
        player.addEffect('slow_falling', 80, { amplifier: 0, showParticles: false });
        continue;
      }

      const arcane = hooks.getArcaneState(player);
      const holdingJump = state.jumpHeld || player.isJumping;
      const tickRes = stepNativeCloakTick(
        state,
        FLIGHT_INTERVAL_TICKS,
        player.isFlying,
        player.isGliding,
        holdingJump,
        arcane.focus,
        config.cloakFlightMode,
        config.manaMode,
      );

      if (tickRes.manaDrained > 0) {
        arcane.focus = Math.max(0, Number((arcane.focus - tickRes.manaDrained).toFixed(2)));
        hooks.onManaChanged(player);
      }

      if (tickRes.exhaustedMana) {
        if (tickRes.revokeMayfly) {
          if (state.hasMayflyGranted) {
            trySetMayfly(player, state, false);
            state.hasMayflyGranted = false;
          }
          player.addEffect('slow_falling', 100, { amplifier: 0, showParticles: false });
          player.onScreenDisplay.setActionBar(
            '§e[Capa] Mana esgotada — use Planar da Elytra (0 mana)',
          );
        } else {
          player.onScreenDisplay.setActionBar(
            '§e[Capa] Mana esgotada — planando sem impulso (0 mana)',
          );
        }
        try {
          player.playSound('block.beacon.deactivate', { pitch: 1.1, volume: 0.5 });
        } catch (err) {
          console.warn('[ArsMagna:cloak] Failed to play mana-empty sound:', err);
        }
      }

      // Strictly apply boost ONLY during native Elytra gliding — NEVER during standing/creative flight!
      if (player.isGliding && tickRes.applyBoost) {
        const boost = computeElytraBoostVector(player.getViewDirection());
        player.applyKnockback(boost.horizontal, boost.vertical);
      }

      if (!player.isFlying && !player.isGliding) {
        state.mode = 'grounded';
        activeFlyers.delete(player.id);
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

  const outcome = evaluateNativeCloakJump(
    state,
    inputType,
    player.isGliding,
    player.isFlying,
    system.currentTick,
    arcane.focus,
    config.cloakFlightMode,
    config.manaMode,
  );

  if (player.isFlying || player.isGliding || outcome.startedBoost) {
    activeFlyers.add(player.id);
    ensureFlightLoopRunning(hooks);
  }

  if (outcome.startedBoost) {
    try {
      player.playSound('mob.breeze.jump', { pitch: 1.25, volume: 0.35 });
    } catch (err) {
      console.warn('[ArsMagna:cloak] Failed to play boost sound:', err);
    }
  }

  if (
    outcome.attemptedStandingFlight &&
    state.mayflyUnavailable &&
    !state.warnedMayflyUnavailable &&
    !player.isFlying &&
    !player.isGliding
  ) {
    state.warnedMayflyUnavailable = true;
    player.sendMessage(
      '§e[Capa de Levitação] §7Voo Criativo (2× Pulo) requer §fCheats + Education Edition §7ativados no mundo. O §aPlanar Elytra nativo §7e o §bImpulso sem fogos (segurar Pulo planando) §7funcionam normalmente!',
    );
  }
}

/**
 * Called inside `world.beforeEvents.entityHurt` (restricted-execution safe!):
 * - Cancels ALL fall damage while wearing the Consecrated Elytra.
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
    event.damage = computeCloakMitigatedDamage(event.damage, 'projectile');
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
