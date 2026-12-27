import { type Player, world } from '@minecraft/server';
import { ActionFormData } from '@minecraft/server-ui';
import { ARBOR_PART_LABELS_PT, getArborById } from '../domain/arborScientiae.js';
import { getFormaById } from '../domain/centumFormae.js';
import { getElementalHour } from '../domain/lavinhetaCycle.js';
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
  const arbor = getArborById(spell.arborId);
  const partLabel = ARBOR_PART_LABELS_PT[spell.arborPart];
  const forma = getFormaById(spell.formaId);
  const activeHour = getElementalHour(world.getTimeOfDay());

  const lines: string[] = [
    `§6§lEstudo Escolástico — Câmara ${spell.chamberCode}`,
    `§f${spell.ptName} §7(${spell.latinName})`,
    `§7Fonte: ${s.sourceCitation}`,
    '',
    `§aÁrvore da Ciência: §f${arbor.ptName} §7(${arbor.latinName})`,
    `§aParte Botânica: §f${partLabel}`,
    `§bForma #${spell.formaId}: §f${forma ? `${forma.pt} (${forma.latin})` : `Forma #${spell.formaId}`}`,
    `§eHora Elemental (Lavinheta): §f${activeHour.element} · ${activeHour.humorPt} (${activeHour.windowLabelPt})`,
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
    `§7Assinatura única: §8${spell.behavioralSignature}`,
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
