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
import type { BedrockSpellSpec } from './domain/types.js';
import { TOTAL_SPELL_COUNT } from './domain/types.js';
import {
  getDefaultSpell,
  getSpellById,
  invertSpellPolarity,
} from './engine/combinatorialEngine.js';
import {
  createPlayerArcaneState,
  MAX_FOCUS,
  type PlayerArcaneState,
  pruneExpiredCooldowns,
  regenerateFocus,
} from './engine/focusSystem.js';
import {
  assignQuickSlot,
  countDiscovered,
  type GrimoireState,
  loadGrimoireState,
  STORAGE_KEYS,
  saveActiveSpellId,
  toggleFavoriteSpell,
} from './persistence/grimoireStorage.js';
import { inspectWithEpistemicLens } from './runtime/epistemicLens.js';
import {
  createPlayerPropertyStore,
  MinecraftWorldPort,
  WorldRuntimeScheduler,
} from './runtime/minecraftPort.js';
import { executeSpell } from './runtime/spellExecutor.js';
import { openAstrolabeMenu, openSpellPreview } from './ui/astrolabeMenu.js';
import { openGrimoireMenu } from './ui/grimoireMenu.js';
import { openQuickCastMenu } from './ui/quickCastMenu.js';
import type { UiSessionContext } from './ui/uiCallbacks.js';

const ITEM_IDS = {
  astrolabe: 'ars_magna:lullian_astrolabe',
  codex: 'ars_magna:kircher_codex',
  wand: 'ars_magna:focus_wand',
  lens: 'ars_magna:epistemic_lens',
  crystal: 'ars_magna:quintessence_crystal',
} as const;

const ARS_ITEM_SET: ReadonlySet<string> = new Set(Object.values(ITEM_IDS));
const LOOP_INTERVAL_TICKS = 10; // 2 Hz budget-safe loop (never 1 tick!)
const ACTIONBAR_CAST_GRACE_TICKS = 35;

interface PlayerSession {
  readonly arcane: PlayerArcaneState;
  readonly grimoire: GrimoireState;
  lastActionBarFeedbackTick: number;
}

const sessions = new Map<string, PlayerSession>();
const scheduler = new WorldRuntimeScheduler();
let loopHandle: number | null = null;

function getOrCreateSession(player: Player): PlayerSession {
  const existing = sessions.get(player.id);
  if (existing) return existing;
  const store = createPlayerPropertyStore(player);
  const created: PlayerSession = {
    arcane: createPlayerArcaneState(),
    grimoire: loadGrimoireState(store),
    lastActionBarFeedbackTick: -100,
  };
  sessions.set(player.id, created);
  return created;
}

function getActiveSpell(session: PlayerSession): BedrockSpellSpec {
  return getSpellById(session.grimoire.activeSpellId) ?? getDefaultSpell();
}

function createUiContext(player: Player, session: PlayerSession): UiSessionContext {
  const store = createPlayerPropertyStore(player);
  return {
    grimoire: session.grimoire,
    currentFocus: session.arcane.focus,
    onCastSpell(spell: BedrockSpellSpec): void {
      if (!player.isValid) return;
      const port = new MinecraftWorldPort(player, scheduler);
      const res = executeSpell(spell, session.arcane, session.grimoire, store, port);
      if (res.castOk || res.reason !== 'ok') {
        session.lastActionBarFeedbackTick = system.currentTick;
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
      const port = new MinecraftWorldPort(player, scheduler);
      const anchor = session.grimoire.anchor;
      const ok = port.teleportPlayer({ x: anchor.x, y: anchor.y, z: anchor.z }, anchor.dimensionId);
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
      new ItemStack(ITEM_IDS.crystal, 4),
    ];
    let deliveredAll = true;
    for (const item of starterItems) {
      const remainder = container.addItem(item);
      if (remainder !== undefined) {
        try {
          player.dimension.spawnItem(remainder, player.location);
        } catch (dropErr) {
          deliveredAll = false;
          console.warn('[ArsMagna] Failed to drop overflow starter item:', dropErr);
        }
      }
    }
    if (deliveredAll) {
      player.setDynamicProperty(STORAGE_KEYS.starterKitGiven, true);
    }
    player.sendMessage(
      '§6[Ars Magna] §eBem-vindo, erudito! Você recebeu o §fAstrolábio Lulliano§e, o §fCódice de Kircher§e, o §fCajado Hermético§e e o §fEspelho Diáfano§e. Use o Astrolábio para alinhar qualquer um dos §b810 feitiços§e.',
    );
  } catch (err) {
    console.warn('[ArsMagna] Failed to grant starter kit:', err);
  }
}

function consumeQuintessenceCrystal(player: Player, session: PlayerSession): void {
  if (!player.isValid) return;
  if (session.arcane.focus >= MAX_FOCUS) {
    player.onScreenDisplay.setActionBar('§eContemplatio já está plena (100/100).');
    return;
  }
  const eq = player.getComponent(EntityComponentTypes.Equippable) as
    | EntityEquippableComponent
    | undefined;
  const mainhand = eq?.getEquipment(EquipmentSlot.Mainhand);
  if (!eq || !mainhand || mainhand.typeId !== ITEM_IDS.crystal) return;

  session.arcane.focus = Math.min(MAX_FOCUS, session.arcane.focus + 45);
  session.lastActionBarFeedbackTick = system.currentTick;
  if (player.getGameMode() !== GameMode.Creative) {
    if (mainhand.amount > 1) {
      mainhand.amount -= 1;
      eq.setEquipment(EquipmentSlot.Mainhand, mainhand);
    } else {
      eq.setEquipment(EquipmentSlot.Mainhand, undefined);
    }
  }
  player.onScreenDisplay.setActionBar(
    `§b✦ Quintessentia absorvida! §fFoco: ${Math.floor(session.arcane.focus)}/${MAX_FOCUS}`,
  );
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

    for (const player of world.getAllPlayers()) {
      if (!player.isValid) continue;
      const session = getOrCreateSession(player);
      const discoveredCount = countDiscovered(session.grimoire.discovered);
      regenerateFocus(session.arcane, discoveredCount, LOOP_INTERVAL_TICKS);
      pruneExpiredCooldowns(session.arcane, nowTick);

      if (nowTick - session.lastActionBarFeedbackTick < ACTIONBAR_CAST_GRACE_TICKS) {
        continue;
      }
      const heldId = getHeldItemTypeId(player);
      if (heldId === null || !ARS_ITEM_SET.has(heldId)) continue;

      const active = getActiveSpell(session);
      const synergyMark = active.synergyId !== null ? '§6★' : '§7';
      const hint =
        heldId === ITEM_IDS.wand
          ? 'Agachar: Atalhos'
          : heldId === ITEM_IDS.astrolabe
            ? 'Agachar: Evacuação'
            : heldId === ITEM_IDS.codex
              ? 'Agachar: Ficha'
              : heldId === ITEM_IDS.lens
                ? 'Inspecionar 18m'
                : '+45 Foco';
      player.onScreenDisplay.setActionBar(
        `${synergyMark}[${active.chamberCode}] §fFoco §b${Math.floor(session.arcane.focus)}/${MAX_FOCUS} §7| ${discoveredCount}/${TOTAL_SPELL_COUNT} | ${hint}`,
      );
    }
  }, LOOP_INTERVAL_TICKS);
}

// Register subscriptions safely (EarlyExecution compliant — zero world mutations at top-level!)
world.afterEvents.worldLoad.subscribe(() => {
  startPeriodicLoop();
});

world.afterEvents.playerSpawn.subscribe(({ player, initialSpawn }) => {
  if (!player.isValid) return;
  getOrCreateSession(player);
  if (initialSpawn) {
    system.run(() => grantStarterKitOnce(player));
  }
});

world.afterEvents.playerLeave.subscribe(({ playerId }) => {
  sessions.delete(playerId);
});

world.afterEvents.itemUse.subscribe(({ source, itemStack }) => {
  if (!source.isValid || !ARS_ITEM_SET.has(itemStack.typeId)) return;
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
          executeSpell(active, session.arcane, session.grimoire, store, port);
          session.lastActionBarFeedbackTick = system.currentTick;
        }
        break;
      }
      case ITEM_IDS.astrolabe: {
        if (source.isSneaking) {
          const inverted = invertSpellPolarity(getActiveSpell(session));
          ctx.onEquipSpell(inverted);
          source.onScreenDisplay.setActionBar(
            `§dEvacuação invertida: §f[${inverted.chamberCode}] (${inverted.polarity === 'reverse' ? 'Inversa' : 'Direta'})`,
          );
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
        inspectWithEpistemicLens(session.grimoire, store, port, getActiveSpell(session));
        session.lastActionBarFeedbackTick = system.currentTick;
        break;
      }
      case ITEM_IDS.crystal: {
        consumeQuintessenceCrystal(source, session);
        break;
      }
    }
  });
});
