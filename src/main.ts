// Ars Magna — Minecraft Bedrock Add-on (Llull, Lavinheta & Kircher)
// Copyright (C) 2026 Nicolas (Puer Reductionis Terminorum)
// SPDX-License-Identifier: GPL-3.0-only

import {
  EntityComponentTypes,
  type EntityEquippableComponent,
  type EntityInventoryComponent,
  EquipmentSlot,
  GameMode,
  ItemStack,
  type Player,
  system,
  world,
} from '@minecraft/server';
import { ITEM_IDS_V31, V31_HELD_ARTIFACT_IDS } from './domain/arcaneGearCanon.js';
import type { BedrockSpellSpec, PlayerHudPrefs, WorldConfig } from './domain/types.js';
import {
  getDefaultSpell,
  getSpellById,
  invertSpellPolarity,
} from './engine/combinatorialEngine.js';
import {
  getMaxFocus,
  markPlayerDamaged,
  type PlayerArcaneState,
  pruneExpiredCooldowns,
  regenerateFocus,
} from './engine/focusSystem.js';
import {
  DEFAULT_WORLD_CONFIG,
  getEffectiveDifficultyModifiers,
  sanitizeHudPrefs,
  sanitizeWorldConfig,
} from './engine/worldConfig.js';
import {
  assignQuickSlot,
  countDiscovered,
  encodeArcaneState,
  type GrimoireState,
  loadArcaneState,
  loadGrimoireState,
  loadPlayerHudPrefs,
  loadWorldConfig,
  STORAGE_KEYS,
  saveActiveSpellId,
  savePlayerHudPrefs,
  saveWorldConfig,
  toggleFavoriteSpell,
} from './persistence/grimoireStorage.js';
import { subscribeArcanaEvents } from './runtime/arcana/arcanaEvents.js';
import { WardBook } from './runtime/arcana/wardBook.js';
import {
  clearArcaneGearPlayerState,
  getCrownManaRegenBonus,
  handleArcaneGearUse,
  handleArcaneToolBreakBlock,
  handleArcaneWeaponHit,
  handleBootsBeforeHurt,
  readChronosAnchor,
  tickArcaneArmorPassives,
} from './runtime/arcaneGear.js';
import { inspectWithEpistemicLens } from './runtime/epistemicLens.js';
import { PlayerHudQueue, shouldShowManaBar } from './runtime/hudBridge.js';
import { ensureItemLore, syncPlayerInventoryLore } from './runtime/itemLoreBridge.js';
import {
  cleanupPlayerCloak,
  convertLegacyCloakItems,
  createConsecratedCloakItem,
  handleCloakBeforeHurt,
  handleCloakButtonInput,
  isCloakDrainingMana,
  isPlayerCloakAirborne,
  reconcileCloakOnSpawn,
  syncCloakWearerState,
} from './runtime/levitationCloak.js';
import {
  createPlayerPropertyStore,
  createWorldPropertyStore,
  MinecraftWorldPort,
  WorldRuntimeScheduler,
} from './runtime/minecraftPort.js';
import { executeSpell } from './runtime/spellExecutor.js';
import { openAstrolabeMenu, openSpellPreview } from './ui/astrolabeMenu.js';
import { openConfigMenu } from './ui/configMenu.js';
import { openGrimoireMenu } from './ui/grimoireMenu.js';
import { openQuickCastMenu } from './ui/quickCastMenu.js';
import { openEntityScholasticStudyMenu } from './ui/scholasticStudyMenu.js';
import type { UiSessionContext } from './ui/uiCallbacks.js';

const ITEM_IDS = {
  astrolabe: 'ars_magna:lullian_astrolabe',
  codex: 'ars_magna:kircher_codex',
  wand: 'ars_magna:focus_wand',
  lens: 'ars_magna:epistemic_lens',
  crystal: 'ars_magna:quintessence_crystal',
  regula: 'ars_magna:regula_artis',
} as const;

const ARS_ITEM_SET: ReadonlySet<string> = new Set(Object.values(ITEM_IDS));
const LOOP_INTERVAL_TICKS = 10; // Single 2 Hz budget-safe loop (never 1 tick!)
const ACTIONBAR_CAST_GRACE_TICKS = 35;
const ARCANE_SAVE_INTERVAL_TICKS = 20; // At most one small write per second, only when it changed

interface PlayerSession {
  readonly arcane: PlayerArcaneState;
  readonly grimoire: GrimoireState;
  readonly hudQueue: PlayerHudQueue;
  hudPrefs: PlayerHudPrefs;
  lastActionBarFeedbackTick: number;
  lastArcaneSaveTick: number;
  savedArcane: string;
}

const sessions = new Map<string, PlayerSession>();
const scheduler = new WorldRuntimeScheduler();
const wards = new WardBook();
let cachedWorldConfig: WorldConfig = DEFAULT_WORLD_CONFIG;
let loopHandle: number | null = null;

function getOrCreateSession(player: Player): PlayerSession {
  const existing = sessions.get(player.id);
  if (existing) return existing;
  const store = createPlayerPropertyStore(player);
  const created: PlayerSession = {
    arcane: loadArcaneState(store, system.currentTick),
    grimoire: loadGrimoireState(store),
    hudQueue: new PlayerHudQueue(),
    hudPrefs: loadPlayerHudPrefs(store),
    lastActionBarFeedbackTick: -100,
    lastArcaneSaveTick: system.currentTick,
    savedArcane: '',
  };
  sessions.set(player.id, created);
  return created;
}

function saveArcaneIfChanged(player: Player, session: PlayerSession): void {
  session.lastArcaneSaveTick = system.currentTick;
  const encoded = encodeArcaneState(session.arcane, system.currentTick);
  if (encoded === session.savedArcane) return;
  try {
    createPlayerPropertyStore(player).set(STORAGE_KEYS.arcaneState, encoded);
    session.savedArcane = encoded;
  } catch (err) {
    console.warn('[ArsMagna] Failed to save mana and cooldowns:', err);
  }
}

function getActiveSpell(session: PlayerSession): BedrockSpellSpec {
  return getSpellById(session.grimoire.activeSpellId) ?? getDefaultSpell();
}

function flushHudNow(player: Player, session: PlayerSession): void {
  if (!player.isValid) return;
  const discoveredCount = countDiscovered(session.grimoire.discovered);
  const maxMana = getMaxFocus(discoveredCount, cachedWorldConfig);
  const port = new MinecraftWorldPort(player, scheduler);
  session.hudQueue.tick(
    system.currentTick,
    session.hudPrefs,
    port,
    `§bMana ${Math.floor(session.arcane.focus)}/${maxMana} §7| [${getActiveSpell(session).chamberCode}]`,
  );
}

function createUiContext(player: Player, session: PlayerSession): UiSessionContext {
  const store = createPlayerPropertyStore(player);
  const worldStore = createWorldPropertyStore();
  const port = new MinecraftWorldPort(player, scheduler);
  const discoveredCount = countDiscovered(session.grimoire.discovered);
  const maxMana = getMaxFocus(discoveredCount, cachedWorldConfig);

  return {
    grimoire: session.grimoire,
    currentFocus: session.arcane.focus,
    maxMana,
    worldConfig: cachedWorldConfig,
    hudPrefs: session.hudPrefs,
    isOperator: port.isOperator(),
    onCastSpell(spell: BedrockSpellSpec): void {
      if (!player.isValid) return;
      const castPort = new MinecraftWorldPort(player, scheduler);
      const res = executeSpell(spell, session.arcane, session.grimoire, store, castPort, {
        config: cachedWorldConfig,
        hudPrefs: session.hudPrefs,
        hudQueue: session.hudQueue,
        book: wards,
      });
      if (res.castOk || res.reason !== 'ok') {
        session.lastActionBarFeedbackTick = system.currentTick;
        flushHudNow(player, session);
      }
    },
    onEquipSpell(spell: BedrockSpellSpec): void {
      if (!player.isValid) return;
      session.grimoire.activeSpellId = spell.id;
      saveActiveSpellId(store, spell.id);
      session.lastActionBarFeedbackTick = system.currentTick;
      player.onScreenDisplay.setActionBar(`§6Equipado: §f[${spell.chamberCode}] ${spell.ptName}`);
      try {
        player.playSound('random.orb', { pitch: spell.soundPitch, volume: 0.65 });
      } catch (err) {
        console.warn('[ArsMagna] Failed to play equip sound:', err);
      }
    },
    onToggleFavorite(spell: BedrockSpellSpec): boolean {
      return toggleFavoriteSpell(store, session.grimoire, spell.ordinalIndex);
    },
    onAssignQuickSlot(slotIndex: number, spellId: string | null): void {
      assignQuickSlot(store, session.grimoire, slotIndex, spellId);
    },
    onTeleportAnchor(): void {
      if (!player.isValid || !session.grimoire.anchor) return;
      const tpPort = new MinecraftWorldPort(player, scheduler);
      const anchor = session.grimoire.anchor;
      const ok = tpPort.teleportPlayer(
        { x: anchor.x, y: anchor.y, z: anchor.z },
        anchor.dimensionId,
      );
      session.lastActionBarFeedbackTick = system.currentTick;
      player.onScreenDisplay.setActionBar(
        ok
          ? `§bTranslocado à Âncora (${Math.floor(anchor.x)}, ${Math.floor(anchor.y)}, ${Math.floor(anchor.z)})`
          : '§cFalha ao translocar para a âncora.',
      );
      try {
        player.playSound(ok ? 'mob.endermen.portal' : 'note.bass', {
          pitch: ok ? 1.1 : 0.7,
          volume: 0.8,
        });
      } catch (err) {
        console.warn('[ArsMagna] Failed to play anchor sound:', err);
      }
    },
    onSaveWorldConfig(next: WorldConfig): void {
      if (!port.isOperator()) return;
      const sanitized = sanitizeWorldConfig(next);
      cachedWorldConfig = sanitized;
      saveWorldConfig(worldStore, sanitized);
    },
    onSaveHudPrefs(next: PlayerHudPrefs): void {
      const prevStyle = session.hudPrefs.hudStyle;
      const sanitized = sanitizeHudPrefs(next);
      session.hudPrefs = sanitized;
      savePlayerHudPrefs(store, sanitized);
      if (prevStyle === 'json_ui' && sanitized.hudStyle === 'actionbar_fallback') {
        session.hudQueue.queueClearAll();
      } else if (!sanitized.lensFloatingCard) {
        session.hudQueue.clearLensCard(true, system.currentTick);
      }
      if (session.hudQueue.hasPending()) {
        flushHudNow(player, session);
      }
    },
  };
}

function grantStarterKitOnce(player: Player): void {
  if (!player.isValid) return;
  const alreadyGiven = player.getDynamicProperty(STORAGE_KEYS.starterKitGiven);
  if (alreadyGiven === true) return;

  const inv = player.getComponent(EntityComponentTypes.Inventory) as
    | EntityInventoryComponent
    | undefined;
  const container = inv?.container;
  if (!container) return;

  try {
    const starterItems = [
      new ItemStack(ITEM_IDS.astrolabe, 1),
      new ItemStack(ITEM_IDS.codex, 1),
      new ItemStack(ITEM_IDS.wand, 1),
      new ItemStack(ITEM_IDS.lens, 1),
      new ItemStack(ITEM_IDS.regula, 1),
      new ItemStack(ITEM_IDS.crystal, 4),
    ];
    player.setDynamicProperty(STORAGE_KEYS.starterKitGiven, true);
    for (const item of starterItems) {
      ensureItemLore(item);
      const remainder = container.addItem(item);
      if (remainder !== undefined) {
        try {
          player.dimension.spawnItem(remainder, player.location);
        } catch (dropErr) {
          console.warn('[ArsMagna] Failed to drop overflow starter item:', dropErr);
        }
      }
    }
    player.sendMessage(
      '§6[Ars Magna v3.2.0] §eVocê recebeu os 6 artefatos herméticos: §fAstrolábio Lulliano§e, §fCódice de Kircher§e, §fCajado Hermético§e, §fEspelho Diáfano§e, §fRegula Artis §e(Config) e §bCristais de Quinta Essência§e.',
    );
  } catch (err) {
    console.warn('[ArsMagna] Failed to grant starter kit:', err);
  }
}

function consumeQuintessenceCrystal(player: Player, session: PlayerSession): void {
  if (!player.isValid) return;
  const discoveredCount = countDiscovered(session.grimoire.discovered);
  const maxMana = getMaxFocus(discoveredCount, cachedWorldConfig);
  if (session.arcane.focus >= maxMana) {
    player.onScreenDisplay.setActionBar('§eReserva de Mana já está plena.');
    return;
  }
  const eq = player.getComponent(EntityComponentTypes.Equippable) as
    | EntityEquippableComponent
    | undefined;
  const mainhand = eq?.getEquipment(EquipmentSlot.Mainhand);
  if (!eq || !mainhand || mainhand.typeId !== ITEM_IDS.crystal) return;

  const restoreAmt = getEffectiveDifficultyModifiers(cachedWorldConfig).crystalRestore;
  session.arcane.focus = Math.min(maxMana, session.arcane.focus + restoreAmt);
  session.lastActionBarFeedbackTick = system.currentTick;
  if (player.getGameMode() !== GameMode.Creative) {
    if (mainhand.amount > 1) {
      mainhand.amount -= 1;
      eq.setEquipment(EquipmentSlot.Mainhand, mainhand);
    } else {
      eq.setEquipment(EquipmentSlot.Mainhand, undefined);
    }
  }
  session.hudQueue.enqueueMana(
    session.arcane.focus,
    maxMana,
    shouldShowManaBar(session.hudPrefs.manaBarVisibility, true, session.arcane.focus, maxMana),
  );
  flushHudNow(player, session);
  player.onScreenDisplay.setActionBar(`§b✦ Quintessentia absorvida (+${restoreAmt} Mana)`);
  try {
    player.playSound('block.amethyst_block.chime', { pitch: 1.35, volume: 0.85 });
  } catch (err) {
    console.warn('[ArsMagna] Failed to play crystal sound:', err);
  }
}

function getHeldItemTypeId(player: Player): string | null {
  try {
    const eq = player.getComponent(EntityComponentTypes.Equippable) as
      | EntityEquippableComponent
      | undefined;
    return eq?.getEquipment(EquipmentSlot.Mainhand)?.typeId ?? null;
  } catch (err) {
    console.warn('[ArsMagna] Failed to inspect mainhand item:', err);
    return null;
  }
}

function startPeriodicLoop(): void {
  if (loopHandle !== null) return;
  loopHandle = system.runInterval(() => {
    const nowTick = system.currentTick;
    scheduler.tick(nowTick);
    wards.tick(nowTick);

    for (const player of world.getAllPlayers()) {
      if (!player.isValid) continue;
      const session = getOrCreateSession(player);
      const discoveredCount = countDiscovered(session.grimoire.discovered);
      const maxMana = getMaxFocus(discoveredCount, cachedWorldConfig);

      if (!isCloakDrainingMana(player.id, cachedWorldConfig)) {
        regenerateFocus(
          session.arcane,
          discoveredCount,
          LOOP_INTERVAL_TICKS * getCrownManaRegenBonus(player),
          cachedWorldConfig,
          {
            isSneaking: player.isSneaking,
            currentTick: nowTick,
          },
        );
      }
      pruneExpiredCooldowns(session.arcane, nowTick);
      if (nowTick - session.lastArcaneSaveTick >= ARCANE_SAVE_INTERVAL_TICKS) {
        saveArcaneIfChanged(player, session);
      }

      const heldId = getHeldItemTypeId(player);
      const holdingArtifact =
        heldId !== null && (ARS_ITEM_SET.has(heldId) || V31_HELD_ARTIFACT_IDS.has(heldId));
      const port = new MinecraftWorldPort(player, scheduler);
      tickArcaneArmorPassives(player, port, nowTick, cachedWorldConfig);
      syncCloakWearerState(player, cloakHooks);

      if (session.hudPrefs.hudStyle === 'json_ui') {
        const showBar = shouldShowManaBar(
          session.hudPrefs.manaBarVisibility,
          holdingArtifact || isPlayerCloakAirborne(player.id),
          session.arcane.focus,
          maxMana,
        );
        session.hudQueue.enqueueMana(session.arcane.focus, maxMana, showBar);

        const active = getActiveSpell(session);
        if (heldId !== ITEM_IDS.lens) {
          session.hudQueue.clearLensCard(true, nowTick);
        } else if (session.hudPrefs.lensFloatingCard && session.hudPrefs.lensContinuousMode) {
          const store = createPlayerPropertyStore(player);
          inspectWithEpistemicLens(session.grimoire, store, port, active, {
            hudPrefs: session.hudPrefs,
            hudQueue: session.hudQueue,
            silent: true,
            ttlTicks: 30,
          });
        }

        if (
          heldId === ITEM_IDS_V31.chronosPocketwatch &&
          nowTick - session.lastActionBarFeedbackTick >= ACTIONBAR_CAST_GRACE_TICKS
        ) {
          const anchor = readChronosAnchor(player);
          player.onScreenDisplay.setActionBar(
            anchor
              ? `§6[Chronos] §7Âncora: ${Math.floor(anchor.x)},${Math.floor(anchor.y)},${Math.floor(anchor.z)} | Shift+Usar: Marcar | Usar: Voltar`
              : '§6[Chronos] §7Sem âncora | Shift+Usar: Marcar',
          );
        } else if (
          holdingArtifact &&
          session.hudPrefs.showActiveSpellBadge &&
          nowTick - session.lastActionBarFeedbackTick >= ACTIONBAR_CAST_GRACE_TICKS
        ) {
          player.onScreenDisplay.setActionBar(`§7[${active.chamberCode}] §f${active.ptName}`);
        }

        session.hudQueue.tick(nowTick, session.hudPrefs, port);
      } else if (
        holdingArtifact &&
        nowTick - session.lastActionBarFeedbackTick >= ACTIONBAR_CAST_GRACE_TICKS
      ) {
        const active = getActiveSpell(session);
        player.onScreenDisplay.setActionBar(
          `§f[${active.chamberCode}] §bMana ${Math.floor(session.arcane.focus)}/${maxMana} §7| ${active.ptName}`,
        );
      }
    }
  }, LOOP_INTERVAL_TICKS);
}

// EarlyExecution-safe event subscriptions (zero world mutations at top-level!)
world.afterEvents.worldLoad.subscribe(() => {
  cachedWorldConfig = loadWorldConfig(createWorldPropertyStore());
  scheduler.resumeFromPreviousSession(system.currentTick);
  startPeriodicLoop();
});

world.afterEvents.entityLoad.subscribe(({ entity }) => {
  scheduler.reclaimAlly(entity);
});

world.afterEvents.playerSpawn.subscribe(({ player, initialSpawn }) => {
  if (!player.isValid) return;
  reconcileCloakOnSpawn(player);
  getOrCreateSession(player);
  system.run(() => {
    convertLegacyCloakItems(player);
    syncPlayerInventoryLore(player);
    if (initialSpawn) {
      grantStarterKitOnce(player);
    }
  });
});

world.afterEvents.playerInventoryItemChange.subscribe(({ player, slot, itemStack }) => {
  if (!player.isValid || !itemStack) return;
  if (itemStack.typeId === ITEM_IDS_V31.levitationCloak) {
    try {
      const container = player.getComponent(EntityComponentTypes.Inventory)?.container;
      if (!container || slot < 0 || slot >= container.size) return;
      if (container.getItem(slot)?.typeId !== ITEM_IDS_V31.levitationCloak) return;
      container.setItem(slot, createConsecratedCloakItem());
      player.onScreenDisplay.setActionBar(
        '§b[Capa] Pallium Levitationis consagrado (Elytra real ativa!)',
      );
      player.playSound('block.amethyst_block.chime', { pitch: 1.35, volume: 0.7 });
    } catch (err) {
      console.warn('[ArsMagna:cloak] Failed to consecrate crafted cloak:', err);
    }
    return;
  }
  if (!ensureItemLore(itemStack)) return;
  try {
    const container = player.getComponent(EntityComponentTypes.Inventory)?.container;
    if (!container || slot < 0 || slot >= container.size) return;
    if (container.getItem(slot)?.typeId !== itemStack.typeId) return;
    container.setItem(slot, itemStack);
  } catch (err) {
    console.warn('[ArsMagna:lore] Failed to update slot lore:', err);
  }
});

world.beforeEvents.playerLeave.subscribe(({ player }) => {
  const session = sessions.get(player.id);
  if (session) saveArcaneIfChanged(player, session);
});

subscribeArcanaEvents(wards, scheduler);

world.afterEvents.playerLeave.subscribe(({ playerId }) => {
  cleanupPlayerCloak(undefined, playerId);
  clearArcaneGearPlayerState(playerId);
  sessions.delete(playerId);
});

const cloakHooks = {
  getArcaneState: (player: Player) => getOrCreateSession(player).arcane,
  getWorldConfig: () => cachedWorldConfig,
  getMaxMana: (player: Player) =>
    getMaxFocus(countDiscovered(getOrCreateSession(player).grimoire.discovered), cachedWorldConfig),
  onManaChanged: (player: Player) => {
    const session = sessions.get(player.id);
    if (!session) return;
    const discoveredCount = countDiscovered(session.grimoire.discovered);
    const maxMana = getMaxFocus(discoveredCount, cachedWorldConfig);
    session.hudQueue.enqueueMana(
      session.arcane.focus,
      maxMana,
      shouldShowManaBar(session.hudPrefs.manaBarVisibility, true, session.arcane.focus, maxMana),
    );
    flushHudNow(player, session);
  },
};

world.afterEvents.playerButtonInput.subscribe((event) => {
  handleCloakButtonInput(event, cloakHooks);
});

world.beforeEvents.entityHurt.subscribe((event) => {
  if (handleCloakBeforeHurt(event)) return;
  handleBootsBeforeHurt(event);
});

world.afterEvents.entityHitEntity.subscribe((event) => {
  handleArcaneWeaponHit(event);
});

world.afterEvents.playerBreakBlock.subscribe((event) => {
  const player = event.player;
  if (!player.isValid) return;
  const port = new MinecraftWorldPort(player, scheduler);
  handleArcaneToolBreakBlock(event, port, cachedWorldConfig);
});

world.afterEvents.entityHurt.subscribe(({ hurtEntity }) => {
  if (hurtEntity.typeId !== 'minecraft:player') return;
  const session = sessions.get(hurtEntity.id);
  if (session) {
    markPlayerDamaged(session.arcane, system.currentTick);
  }
});

world.afterEvents.itemUse.subscribe(({ source, itemStack }) => {
  if (!source.isValid) return;
  if (V31_HELD_ARTIFACT_IDS.has(itemStack.typeId)) {
    const session = getOrCreateSession(source);
    system.run(() => {
      if (!source.isValid) return;
      const port = new MinecraftWorldPort(source, scheduler);
      const maxMana = getMaxFocus(countDiscovered(session.grimoire.discovered), cachedWorldConfig);
      if (
        handleArcaneGearUse(
          itemStack.typeId,
          source,
          session.arcane,
          port,
          cachedWorldConfig,
          system.currentTick,
          maxMana,
        )
      ) {
        session.lastActionBarFeedbackTick = system.currentTick;
        session.hudQueue.enqueueMana(
          session.arcane.focus,
          maxMana,
          shouldShowManaBar(
            session.hudPrefs.manaBarVisibility,
            true,
            session.arcane.focus,
            maxMana,
          ),
        );
        flushHudNow(source, session);
      }
    });
    return;
  }
  if (!ARS_ITEM_SET.has(itemStack.typeId)) return;
  const session = getOrCreateSession(source);
  const store = createPlayerPropertyStore(source);
  const ctx = createUiContext(source, session);

  system.run(() => {
    if (!source.isValid) return;
    switch (itemStack.typeId) {
      case ITEM_IDS.wand: {
        if (source.isSneaking) {
          void openQuickCastMenu(source, ctx);
        } else {
          const active = getActiveSpell(session);
          const port = new MinecraftWorldPort(source, scheduler);
          executeSpell(active, session.arcane, session.grimoire, store, port, {
            config: cachedWorldConfig,
            hudPrefs: session.hudPrefs,
            hudQueue: session.hudQueue,
            book: wards,
          });
          session.lastActionBarFeedbackTick = system.currentTick;
          flushHudNow(source, session);
        }
        break;
      }
      case ITEM_IDS.astrolabe: {
        if (source.isSneaking) {
          const inverted = invertSpellPolarity(getActiveSpell(session));
          ctx.onEquipSpell(inverted);
        } else {
          void openAstrolabeMenu(source, ctx);
        }
        break;
      }
      case ITEM_IDS.codex: {
        if (source.isSneaking) {
          void openSpellPreview(source, ctx, getActiveSpell(session));
        } else {
          void openGrimoireMenu(source, ctx);
        }
        break;
      }
      case ITEM_IDS.lens: {
        const port = new MinecraftWorldPort(source, scheduler);
        const report = inspectWithEpistemicLens(
          session.grimoire,
          store,
          port,
          getActiveSpell(session),
          {
            hudPrefs: session.hudPrefs,
            hudQueue: session.hudQueue,
            ttlTicks: 120,
          },
        );
        session.lastActionBarFeedbackTick = system.currentTick;
        flushHudNow(source, session);
        if (source.isSneaking && report.scala !== null) {
          void openEntityScholasticStudyMenu(source, report.scala, getActiveSpell(session));
        }
        break;
      }
      case ITEM_IDS.regula: {
        void openConfigMenu(source, ctx);
        break;
      }
      case ITEM_IDS.crystal: {
        consumeQuintessenceCrystal(source, session);
        break;
      }
    }
  });
});
