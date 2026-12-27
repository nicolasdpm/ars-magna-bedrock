import type { Player } from '@minecraft/server';
import { ActionFormData } from '@minecraft/server-ui';
import type { BedrockSpellSpec } from '../domain/types.js';
import { getSpellById, invertSpellPolarity } from '../engine/combinatorialEngine.js';
import { MAX_QUICK_SLOTS } from '../persistence/grimoireStorage.js';
import { openAstrolabeMenu, openSpellPreview } from './astrolabeMenu.js';
import type { UiSessionContext } from './uiCallbacks.js';
import { getActiveSpell, notifyPlayer, showActionForm, UI_ICONS } from './uiHelpers.js';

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
      .button(`§aGravar Feitiço Ativo (${active.chamberCode})`, UI_ICONS.astrolabe)
      .button('§7Voltar aos Slots Rápidos', UI_ICONS.codex);

    const response = await showActionForm(player, form, `slot rápido ${slotNumber}`);
    if (response === null || response.selection === undefined) return;

    if (response.selection === 0) {
      ctx.onAssignQuickSlot(slotIndex, active.id);
      notifyPlayer(
        player,
        `§aSlot §e${slotNumber}§a configurado com §6${active.chamberCode}§a (${active.ptName}).`,
      );
    }
    await openQuickCastMenu(player, ctx);
    return;
  }

  const form = new ActionFormData()
    .title(`§6Slot ${slotNumber}: ${slotSpell.chamberCode}`)
    .body(
      [
        `§e${slotSpell.ptName}`,
        `§f${slotSpell.effectSummary}`,
        `§7${slotSpell.latinName}`,
        `§bKircher: §f${slotSpell.kircherNotation}  §7|  §eFigura T: §f${slotSpell.scholasticStudy.figureTTriangleCode}`,
        `§dCatalisador: §f${slotSpell.offhandHintPt}`,
      ].join('\n'),
    )
    .button('§bEquipar no Cajado', UI_ICONS.wand)
    .button('§aConjurar Agora', UI_ICONS.wand)
    .button('§eVer Detalhes da Câmara', UI_ICONS.codex)
    .button(
      `§6Substituir este Slot pelo Feitiço do Cajado (${active.chamberCode})`,
      UI_ICONS.astrolabe,
    )
    .button('§cLimpar Slot', UI_ICONS.lens)
    .button('§7Voltar', UI_ICONS.codex);

  const response = await showActionForm(player, form, `ações do slot ${slotNumber}`);
  if (response === null || response.selection === undefined) return;

  switch (response.selection) {
    case 0:
      ctx.onEquipSpell(slotSpell);
      notifyPlayer(
        player,
        `§bEquipado no cajado: §e${slotSpell.chamberCode} §7(${slotSpell.ptName})`,
      );
      return;
    case 1:
      ctx.onCastSpell(slotSpell);
      return;
    case 2:
      await openSpellPreview(player, ctx, slotSpell, () => openQuickCastMenu(player, ctx));
      return;
    case 3:
      ctx.onAssignQuickSlot(slotIndex, active.id);
      notifyPlayer(player, `§6Slot §e${slotNumber}§6 atualizado para §e${active.chamberCode}§6.`);
      await openQuickCastMenu(player, ctx);
      return;
    case 4:
      ctx.onAssignQuickSlot(slotIndex, null);
      notifyPlayer(player, `§7Slot §e${slotNumber}§7 limpo.`);
      await openQuickCastMenu(player, ctx);
      return;
    case 5:
      await openQuickCastMenu(player, ctx);
      return;
    default:
      return;
  }
}

export async function openQuickCastMenu(player: Player, ctx: UiSessionContext): Promise<void> {
  const active = getActiveSpell(ctx);
  const anchor = ctx.grimoire.anchor;

  const bodyLines: string[] = [
    '§6§lArca Combinatoria — Slots Rápidos',
    `§eAtivo: §f[${active.chamberCode}] ${active.ptName}`,
    `§7Polaridade: §f${active.polarity === 'reverse' ? 'Inversa' : 'Direta'}  §7|  Elemento: §f${active.element}`,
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
      const shortName = spell.ptName;
      form.button(
        `${mark}${i + 1}. §f[${spell.chamberCode}] ${shortName}`,
        isActive ? UI_ICONS.crystal : UI_ICONS.wand,
      );
    } else {
      form.button(`§7${i + 1}. [Slot Vazio]`, UI_ICONS.astrolabe);
    }
  }

  const invertBtnIndex = MAX_QUICK_SLOTS;
  form.button(
    `§dInverter Evacuação\n§7${active.chamberCode} (${active.polarity === 'reverse' ? 'Inversa → Direta' : 'Direta → Inversa'})`,
    UI_ICONS.lens,
  );

  const anchorBtnIndex = anchor !== null ? MAX_QUICK_SLOTS + 1 : -1;
  if (anchor !== null) {
    form.button(
      `§5Teleportar à Âncora\n§7${Math.floor(anchor.x)}, ${Math.floor(anchor.y)}, ${Math.floor(anchor.z)}`,
      UI_ICONS.crystal,
    );
  }

  const astrolabeBtnIndex = anchor !== null ? MAX_QUICK_SLOTS + 2 : MAX_QUICK_SLOTS + 1;
  form.button('§7Abrir Astrolábio Luliano', UI_ICONS.astrolabe);

  const response = await showActionForm(player, form, 'menu de slots rápidos');
  if (response === null || response.selection === undefined) return;

  if (response.selection >= 0 && response.selection < MAX_QUICK_SLOTS) {
    const slotSpell = slotSpells[response.selection] ?? null;
    await openSlotActionMenu(player, ctx, response.selection, slotSpell);
    return;
  }

  if (response.selection === invertBtnIndex) {
    const inverted = invertSpellPolarity(active);
    ctx.onEquipSpell(inverted);
    notifyPlayer(player, `§dEvacuação invertida: §f${active.id} §7→ §e${inverted.id}`);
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
