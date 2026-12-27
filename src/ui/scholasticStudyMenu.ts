import type { Player } from '@minecraft/server';
import { ActionFormData } from '@minecraft/server-ui';
import type { BedrockSpellSpec, ScalaEntiumEntry } from '../domain/types.js';
import { buildEntityScholasticStudy } from '../runtime/epistemicLens.js';
import type { UiSessionContext } from './uiCallbacks.js';
import { showActionForm, UI_ICONS } from './uiHelpers.js';

export async function openScholasticStudyMenu(
  player: Player,
  ctx: UiSessionContext,
  spell: BedrockSpellSpec,
  onBack?: () => Promise<void>,
): Promise<void> {
  const s = spell.scholasticStudy;
  const lines: string[] = [
    `§6§lEstudo Escolástico — Câmara ${spell.chamberCode}`,
    `§7Fonte: ${s.sourceCitation}`,
    '',
    `§eTriângulo Real da Figura T: §f${s.figureTTriangleCode} §7(${s.figureTTriangleLabel})`,
    `§eLeitura In Recto / In Obliquo:`,
    `§f  • Recto: ${s.inRectoTerm}`,
    `§f  • Obliquo: ${s.inObliquoTerm}`,
    `§7  ${s.binaryReadingPt}`,
    '',
    `§bTermos Redutíveis de Kircher (AMS I pp. 372–379):`,
    `§f  • Natural: ${s.kircherReducibleNatural}`,
    `§f  • Moral: ${s.kircherReducibleMoral}`,
    '',
    `§dCorrelativos Lulianos (-tivum / -bile / -are):`,
    `§f  ${s.correlativesPt}`,
    '',
    `§eEvacuação da Terceira Figura (Cap. ${s.evacuationChapter}):`,
    `§7  ${s.evacuationSummaryPt}`,
    '',
    `§eQualidades Elementares (${spell.element}):`,
    `§f  • Própria: ${s.elementProperPt}`,
    `§f  • Apropriada: ${s.elementAppropriatedPt}`,
    '',
    `§aEpizeucticon: §f${s.epizeucticonFormulaLatin}`,
    `§7${s.readingModeDoctrinePt}`,
  ];

  if (s.synergyDoctrinePt !== null) {
    lines.push('', `§6★ Doutrina da Sinergia Magna: §f${s.synergyDoctrinePt}`);
  }

  const form = new ActionFormData()
    .title(`§6Estudo · ${spell.chamberCode}`)
    .body(lines.join('\n'))
    .button('§aConjurar Esta Câmara', UI_ICONS.wand)
    .button('§7Voltar', UI_ICONS.codex);

  const response = await showActionForm(player, form, `estudo escolástico ${spell.chamberCode}`);
  if (response === null || response.selection === undefined) return;

  if (response.selection === 0) {
    ctx.onCastSpell(spell);
    return;
  }
  if (onBack) {
    await onBack();
  }
}

export async function openEntityScholasticStudyMenu(
  player: Player,
  scala: ScalaEntiumEntry,
  activeSpell?: BedrockSpellSpec,
): Promise<void> {
  const lines = buildEntityScholasticStudy(scala, activeSpell);
  const form = new ActionFormData()
    .title(`§6Escala dos Seres · ${scala.displayPt}`)
    .body(lines.join('\n'))
    .button('§7Fechar Estudo', UI_ICONS.lens);

  await showActionForm(player, form, `estudo de ${scala.displayPt}`);
}
