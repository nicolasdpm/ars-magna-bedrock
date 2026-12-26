import type { Player } from '@minecraft/server';
import {
  ActionFormData,
  type ActionFormResponse,
  FormCancelationReason,
} from '@minecraft/server-ui';
import type { BedrockSpellSpec } from '../domain/types.js';
import {
  getDefaultSpell,
  getSpellById,
  invertSpellPolarity,
} from '../engine/combinatorialEngine.js';
import { MAX_QUICK_SLOTS } from '../persistence/grimoireStorage.js';
import { openAstrolabeMenu, openSpellPreview } from './astrolabeMenu.js';
import type { UiSessionContext } from './uiCallbacks.js';

const ICON_ASTROLABE = 'textures/items/lullian_astrolabe';
const ICON_CODEX = 'textures/items/kircher_codex';
const ICON_WAND = 'textures/items/focus_wand';
const ICON_LENS = 'textures/items/epistemic_lens';
const ICON_CRYSTAL = 'textures/items/quintessence_crystal';

function notifyPlayer(player: Player, message: string): void {
  if (player.isValid) {
    player.sendMessage(message);
  }
}

function formatErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

async function showActionForm(
  player: Player,
  form: ActionFormData,
  contextLabel: string,
): Promise<ActionFormResponse | null> {
  try {
    const response = await form.show(player);
    if (response.canceled) {
      if (response.cancelationReason === FormCancelationReason.UserBusy) {
        return null;
      }
      return null;
    }
    return response;
  } catch (error: unknown) {
    console.warn(`[ArsMagna UI] Falha ao exibir ${contextLabel}: ${formatErrorMessage(error)}`);
    notifyPlayer(player, `§cNão foi possível abrir ${contextLabel}. Tente novamente.`);
    return null;
  }
}

function getActiveSpell(ctx: UiSessionContext): BedrockSpellSpec {
  return getSpellById(ctx.grimoire.activeSpellId) ?? getDefaultSpell();
}

async function openSlotActionMenu(
  player: Player,
  ctx: UiSessionContext,
  slotIndex: number,
  slotSpell: BedrockSpellSpec | null,
): Promise<void> {
  const active = getActiveSpell(ctx);
  const slotNumber = slotIndex + 1;

  if (slotSpell === null) {
    const form = new ActionFormData()
      .title(`§6Slot Rápido ${slotNumber}`)
      .body(
        `§7Este slot está vazio.\n§7Feitiço ativo no cajado: §e${active.chamberCode} §7(${active.ptName})`,
      )
      .button(`§aGravar Feitiço Ativo (${active.chamberCode})`, ICON_ASTROLABE)
      .button('§7Voltar aos Slots Rápidos', ICON_CODEX);

    const response = await showActionForm(player, form, `slot rápido ${slotNumber}`);
    if (response === null || response.selection === undefined) {
      return;
    }

    if (response.selection === 0) {
      ctx.onAssignQuickSlot(slotIndex, active.id);
      notifyPlayer(
        player,
        `§aSlot §e${slotNumber}§a configurado com §6${active.chamberCode}§a (${active.kircherNotation}).`,
      );
    }
    await openQuickCastMenu(player, ctx);
    return;
  }

  const form = new ActionFormData()
    .title(`§6Slot Rápido ${slotNumber}: ${slotSpell.chamberCode}`)
    .body(
      [
        `§e${slotSpell.ptName}`,
        `§7${slotSpell.latinName}`,
        `§bCusto: §f${slotSpell.focusCost} Foco  §7|  §eKircher: §b${slotSpell.kircherNotation}`,
        `§7Feitiço ativo atual: §f${active.chamberCode}`,
      ].join('\n'),
    )
    .button('§aConjurar Agora', ICON_WAND)
    .button('§bEquipar no Cajado', ICON_WAND)
    .button(`§6Trocar para Feitiço Ativo (${active.chamberCode})`, ICON_ASTROLABE)
    .button('§eVer Detalhes da Câmara', ICON_CODEX)
    .button('§cLimpar Slot', ICON_LENS)
    .button('§7Voltar', ICON_CODEX);

  const response = await showActionForm(player, form, `ações do slot ${slotNumber}`);
  if (response === null || response.selection === undefined) {
    return;
  }

  switch (response.selection) {
    case 0: {
      ctx.onCastSpell(slotSpell);
      return;
    }
    case 1: {
      ctx.onEquipSpell(slotSpell);
      notifyPlayer(
        player,
        `§bEquipado no cajado: §e${slotSpell.chamberCode} §7(${slotSpell.kircherNotation})`,
      );
      return;
    }
    case 2: {
      ctx.onAssignQuickSlot(slotIndex, active.id);
      notifyPlayer(
        player,
        `§6Slot §e${slotNumber}§6 atualizado para o feitiço ativo §e${active.chamberCode}§6.`,
      );
      await openQuickCastMenu(player, ctx);
      return;
    }
    case 3: {
      await openSpellPreview(player, ctx, slotSpell, () => openQuickCastMenu(player, ctx));
      return;
    }
    case 4: {
      ctx.onAssignQuickSlot(slotIndex, null);
      notifyPlayer(player, `§7Slot §e${slotNumber}§7 limpo.`);
      await openQuickCastMenu(player, ctx);
      return;
    }
    case 5: {
      await openQuickCastMenu(player, ctx);
      return;
    }
    default: {
      return;
    }
  }
}

export async function openQuickCastMenu(player: Player, ctx: UiSessionContext): Promise<void> {
  const active = getActiveSpell(ctx);
  const anchor = ctx.grimoire.anchor;

  const bodyLines: string[] = [
    '§6§lArca Combinatoria — Slots Rápidos',
    `§eFeitiço Ativo: §f[${active.chamberCode}] ${active.ptName}`,
    `§bFoco Atual: §f${Math.floor(ctx.currentFocus)}  §7|  §eCusto Ativo: §b${active.focusCost}F  §7|  §ePolaridade: §f${active.polarity === 'reverse' ? 'Inversa' : 'Direta'}`,
  ];

  if (anchor !== null) {
    bodyLines.push(
      `§dÂncora Cartográfica: §f(${Math.floor(anchor.x)}, ${Math.floor(anchor.y)}, ${Math.floor(anchor.z)}) §7[${anchor.dimensionId.replace('minecraft:', '')}]`,
    );
  }

  const form = new ActionFormData().title('§6Slots Rápidos (1–8)').body(bodyLines.join('\n'));

  const slotSpells: (BedrockSpellSpec | null)[] = [];
  for (let i = 0; i < MAX_QUICK_SLOTS; i += 1) {
    const id = ctx.grimoire.quickSlots[i] ?? null;
    const spell = id !== null ? getSpellById(id) : null;
    slotSpells.push(spell);

    if (spell !== null) {
      const isActive = spell.id === active.id;
      const mark = isActive ? '§a✦ ' : '§6';
      const shortName =
        spell.synergyTitle !== null
          ? spell.synergyTitle
          : spell.ptName.length > 22
            ? `${spell.ptName.slice(0, 22)}…`
            : spell.ptName;
      form.button(
        `${mark}${i + 1}. §f[${spell.chamberCode}] ${shortName} §b${spell.focusCost}F`,
        isActive ? ICON_CRYSTAL : ICON_WAND,
      );
    } else {
      form.button(`§7${i + 1}. [Slot Vazio]`, ICON_ASTROLABE);
    }
  }

  const invertBtnIndex = MAX_QUICK_SLOTS;
  form.button(
    `§dInverter Evacuação do Feitiço Ativo\n§7${active.chamberCode} (${active.polarity === 'reverse' ? 'Inversa → Direta' : 'Direta → Inversa'})`,
    ICON_LENS,
  );

  const anchorBtnIndex = anchor !== null ? MAX_QUICK_SLOTS + 1 : -1;
  if (anchor !== null) {
    form.button(
      `§5Teleportar à Âncora Cartográfica\n§7${Math.floor(anchor.x)}, ${Math.floor(anchor.y)}, ${Math.floor(anchor.z)}`,
      ICON_CRYSTAL,
    );
  }

  const astrolabeBtnIndex = anchor !== null ? MAX_QUICK_SLOTS + 2 : MAX_QUICK_SLOTS + 1;
  form.button('§7Abrir Astrolábio Luliano', ICON_ASTROLABE);

  const response = await showActionForm(player, form, 'menu de slots rápidos');
  if (response === null || response.selection === undefined) {
    return;
  }

  if (response.selection >= 0 && response.selection < MAX_QUICK_SLOTS) {
    const slotSpell = slotSpells[response.selection] ?? null;
    await openSlotActionMenu(player, ctx, response.selection, slotSpell);
    return;
  }

  if (response.selection === invertBtnIndex) {
    const inverted = invertSpellPolarity(active);
    ctx.onEquipSpell(inverted);
    notifyPlayer(player, `§dEvacuação invertida no cajado: §f${active.id} §7→ §e${inverted.id}`);
    await openQuickCastMenu(player, ctx);
    return;
  }

  if (anchor !== null && response.selection === anchorBtnIndex) {
    ctx.onTeleportAnchor();
    return;
  }

  if (response.selection === astrolabeBtnIndex) {
    await openAstrolabeMenu(player, ctx);
  }
}
