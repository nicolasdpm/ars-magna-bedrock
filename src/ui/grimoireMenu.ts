import type { Player } from '@minecraft/server';
import {
  ActionFormData,
  type ActionFormResponse,
  FormCancelationReason,
  ModalFormData,
  type ModalFormResponse,
} from '@minecraft/server-ui';
import {
  getAutomationTierForCount,
  getEpizeucticon,
  getKircherEntry,
  getVirtueViceCell,
  KIRCHER_QUESTIONS,
} from '../domain/kircherCanon.js';
import { getAlphabetEntry, LULL_ALPHABET } from '../domain/lullianCanon.js';
import { HERMETIC_SYNERGIES } from '../domain/synergies.js';
import {
  type BedrockSpellSpec,
  FIGURE_A_COUNT,
  FIGURE_III_POLARIZED_COUNT,
  LULL_LETTERS,
  type LullLetter,
  TOTAL_SPELL_COUNT,
} from '../domain/types.js';
import {
  getAllSpells,
  getSpellById,
  getSpellByOrdinal,
  parseSpellCode,
} from '../engine/combinatorialEngine.js';
import { countDiscovered, isBitSet } from '../persistence/grimoireStorage.js';
import { openAstrolabeMenu, openSpellPreview } from './astrolabeMenu.js';
import type { UiSessionContext } from './uiCallbacks.js';

const ICON_ASTROLABE = 'textures/items/lullian_astrolabe';
const ICON_CODEX = 'textures/items/kircher_codex';
const ICON_WAND = 'textures/items/focus_wand';
const ICON_LENS = 'textures/items/epistemic_lens';
const ICON_CRYSTAL = 'textures/items/quintessence_crystal';

const PAGE_SIZE = 15;
const MAX_SEARCH_RESULTS = 20;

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

async function showModalForm(
  player: Player,
  form: ModalFormData,
  contextLabel: string,
): Promise<ModalFormResponse | null> {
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

function countDiscoveredSynergies(ctx: UiSessionContext): number {
  let discovered = 0;
  for (const synergy of HERMETIC_SYNERGIES) {
    const spell = getSpellById(`IV:${synergy.code}`);
    if (spell !== null && isBitSet(ctx.grimoire.discovered, spell.ordinalIndex)) {
      discovered += 1;
    }
  }
  return discovered;
}

function formatSpellButtonLabel(ctx: UiSessionContext, spell: BedrockSpellSpec): string {
  const discoveredMark = isBitSet(ctx.grimoire.discovered, spell.ordinalIndex) ? '§a✦' : '§7·';
  const synergyMark = spell.synergyId !== null ? '§e★ ' : '';
  const suffix = spell.figure === 'III' && spell.polarity === 'reverse' ? '−' : '';
  const shortTitle =
    spell.synergyTitle !== null
      ? spell.synergyTitle
      : spell.ptName.length > 26
        ? `${spell.ptName.slice(0, 26)}…`
        : spell.ptName;
  return `${discoveredMark} ${synergyMark}§f[${spell.chamberCode}${suffix}] ${shortTitle} §b${spell.focusCost}F`;
}

async function openSynergiesMenu(player: Player, ctx: UiSessionContext): Promise<void> {
  const discoveredCount = countDiscoveredSynergies(ctx);
  const form = new ActionFormData()
    .title('§6Sinergias Magnas (27)')
    .body(
      `§7Descobertas: §e${discoveredCount} / ${HERMETIC_SYNERGIES.length}\n§7Selecione uma sinergia para inspecionar sua câmara:`,
    );

  const synergySpells: BedrockSpellSpec[] = [];
  for (const synergy of HERMETIC_SYNERGIES) {
    const spell = getSpellById(`IV:${synergy.code}`);
    if (spell === null) {
      continue;
    }
    synergySpells.push(spell);
    const unlocked = isBitSet(ctx.grimoire.discovered, spell.ordinalIndex);
    const label = unlocked
      ? `§6★ §e${synergy.code} §f— ${synergy.ptTitle}`
      : `§8☆ ${synergy.code} — ${synergy.ptTitle} §7(Oculta)`;
    form.button(label, unlocked ? ICON_CRYSTAL : ICON_CODEX);
  }
  form.button('§7Voltar ao Grimório', ICON_CODEX);

  const response = await showActionForm(player, form, 'lista de Sinergias Magnas');
  if (response === null || response.selection === undefined) {
    return;
  }

  if (response.selection === synergySpells.length) {
    await openGrimoireMenu(player, ctx);
    return;
  }

  const chosen = synergySpells[response.selection];
  if (chosen !== undefined) {
    await openSpellPreview(player, ctx, chosen, () => openSynergiesMenu(player, ctx));
  }
}

async function openFavoritesMenu(player: Player, ctx: UiSessionContext): Promise<void> {
  const spells: BedrockSpellSpec[] = [];
  for (const ordinal of ctx.grimoire.favorites) {
    const spell = getSpellByOrdinal(ordinal);
    if (spell !== null) {
      spells.push(spell);
    }
  }

  const body =
    spells.length === 0
      ? '§7Você ainda não favoritou nenhuma câmara.\n§7Abra a prévia de um feitiço e toque em §eFavoritar§7.'
      : `§7Total de favoritos: §e${spells.length} / 32`;

  const form = new ActionFormData().title('§6Câmaras Favoritas').body(body);
  for (const spell of spells) {
    form.button(formatSpellButtonLabel(ctx, spell), ICON_CRYSTAL);
  }
  form.button('§7Voltar ao Grimório', ICON_CODEX);

  const response = await showActionForm(player, form, 'lista de favoritos');
  if (response === null || response.selection === undefined) {
    return;
  }

  if (response.selection === spells.length) {
    await openGrimoireMenu(player, ctx);
    return;
  }

  const chosen = spells[response.selection];
  if (chosen !== undefined) {
    await openSpellPreview(player, ctx, chosen, () => openFavoritesMenu(player, ctx));
  }
}

async function openPaginatedSpellList(
  player: Player,
  ctx: UiSessionContext,
  title: string,
  subtitle: string,
  spells: readonly BedrockSpellSpec[],
  page: number,
  onBack: () => Promise<void>,
): Promise<void> {
  const totalPages = Math.max(1, Math.ceil(spells.length / PAGE_SIZE));
  const safePage = Math.max(0, Math.min(totalPages - 1, page));
  const start = safePage * PAGE_SIZE;
  const pageItems = spells.slice(start, start + PAGE_SIZE);

  const form = new ActionFormData()
    .title(title)
    .body(`${subtitle}\n§7Página §e${safePage + 1} / ${totalPages} §7(${spells.length} câmaras)`);

  for (const spell of pageItems) {
    form.button(
      formatSpellButtonLabel(ctx, spell),
      spell.synergyId !== null ? ICON_CRYSTAL : ICON_ASTROLABE,
    );
  }

  const actions: ('prev' | 'next' | 'back')[] = [];
  if (safePage > 0) {
    form.button('§b← Página Anterior', ICON_LENS);
    actions.push('prev');
  }
  if (safePage < totalPages - 1) {
    form.button('§bPróxima Página →', ICON_LENS);
    actions.push('next');
  }
  form.button('§7Voltar', ICON_CODEX);
  actions.push('back');

  const response = await showActionForm(player, form, title);
  if (response === null || response.selection === undefined) {
    return;
  }

  if (response.selection < pageItems.length) {
    const selectedSpell = pageItems[response.selection];
    if (selectedSpell !== undefined) {
      await openSpellPreview(player, ctx, selectedSpell, () =>
        openPaginatedSpellList(player, ctx, title, subtitle, spells, safePage, onBack),
      );
    }
    return;
  }

  const action = actions[response.selection - pageItems.length];
  if (action === 'prev') {
    await openPaginatedSpellList(player, ctx, title, subtitle, spells, safePage - 1, onBack);
    return;
  }
  if (action === 'next') {
    await openPaginatedSpellList(player, ctx, title, subtitle, spells, safePage + 1, onBack);
    return;
  }
  await onBack();
}

async function openAbacusSelector(player: Player, ctx: UiSessionContext): Promise<void> {
  const allSpells = getAllSpells();
  const form = new ActionFormData()
    .title('§6Ábacos de Kircher (9×81)')
    .body('§7Selecione um dos 9 ábacos (§eB–K§7) para explorar suas 81 tríades:');

  for (const entry of LULL_ALPHABET) {
    let foundInAbacus = 0;
    for (const spell of allSpells) {
      if (
        spell.figure === 'IV' &&
        spell.letters[0] === entry.letter &&
        isBitSet(ctx.grimoire.discovered, spell.ordinalIndex)
      ) {
        foundInAbacus += 1;
      }
    }
    form.button(
      `§6Ábaco ${entry.letter} §f— ${entry.principlePt} §7(${foundInAbacus}/81)`,
      ICON_ASTROLABE,
    );
  }
  form.button('§7Voltar ao Grimório', ICON_CODEX);

  const response = await showActionForm(player, form, 'seletor de ábacos');
  if (response === null || response.selection === undefined) {
    return;
  }

  if (response.selection === LULL_ALPHABET.length) {
    await openGrimoireMenu(player, ctx);
    return;
  }

  const entry = LULL_ALPHABET[response.selection];
  if (entry === undefined) {
    return;
  }

  const abacusSpells = allSpells.filter(
    (spell) => spell.figure === 'IV' && spell.letters[0] === entry.letter,
  );
  await openPaginatedSpellList(
    player,
    ctx,
    `§6Ábaco ${entry.letter} — ${entry.principlePt}`,
    `§7${entry.principleLatin} · ${entry.domainSummary}`,
    abacusSpells,
    0,
    () => openAbacusSelector(player, ctx),
  );
}

async function openFiguresAAndIIIMenu(player: Player, ctx: UiSessionContext): Promise<void> {
  const allSpells = getAllSpells();
  const figASpells = allSpells.filter((spell) => spell.figure === 'A');
  const figIIISpells = allSpells.filter((spell) => spell.figure === 'III');

  const figADiscovered = figASpells.filter((s) =>
    isBitSet(ctx.grimoire.discovered, s.ordinalIndex),
  ).length;
  const figIIIDiscovered = figIIISpells.filter((s) =>
    isBitSet(ctx.grimoire.discovered, s.ordinalIndex),
  ).length;

  const form = new ActionFormData()
    .title('§6Figuras A e III')
    .body(
      `§7Figura A (Dignidades Primordiais): §e${figADiscovered} / ${FIGURE_A_COUNT}\n§7Figura III Polarizada (AB/BA): §e${figIIIDiscovered} / ${FIGURE_III_POLARIZED_COUNT}`,
    )
    .button(`§eFigura A — 9 Dignidades (${figADiscovered}/${FIGURE_A_COUNT})`, ICON_CRYSTAL)
    .button(
      `§bFigura III — 72 Câmaras Polarizadas (${figIIIDiscovered}/${FIGURE_III_POLARIZED_COUNT})`,
      ICON_LENS,
    )
    .button('§7Voltar ao Grimório', ICON_CODEX);

  const response = await showActionForm(player, form, 'menu Figuras A e III');
  if (response === null || response.selection === undefined) {
    return;
  }

  switch (response.selection) {
    case 0: {
      await openPaginatedSpellList(
        player,
        ctx,
        '§6Figura A — 9 Dignidades',
        '§7Princípios absolutos primordiais (B–K):',
        figASpells,
        0,
        () => openFiguresAAndIIIMenu(player, ctx),
      );
      return;
    }
    case 1: {
      await openPaginatedSpellList(
        player,
        ctx,
        '§6Figura III Polarizada',
        '§736 pares binários em evacuação direta (+) e inversa (−):',
        figIIISpells,
        0,
        () => openFiguresAAndIIIMenu(player, ctx),
      );
      return;
    }
    case 2: {
      await openGrimoireMenu(player, ctx);
      return;
    }
    default: {
      return;
    }
  }
}

async function openDignityDetail(
  player: Player,
  ctx: UiSessionContext,
  letter: LullLetter,
): Promise<void> {
  const entry = getAlphabetEntry(letter);
  const kircher = getKircherEntry(letter);
  const epizeucticon = getEpizeucticon(letter);
  const question = KIRCHER_QUESTIONS[entry.index];
  const directOpposition = getVirtueViceCell(letter, letter);

  const lines: string[] = [
    `§6§l${entry.letter} — ${entry.principlePt} (${entry.principleLatin})`,
    `§7${entry.principleDef}`,
    '',
    `§eAdjetivos: §f${entry.absAdjPt} (${entry.absAdjLatin}) §7| Relativo: §f${entry.relativePt} (${entry.relativeLatin})`,
    `§eElemento: §f${entry.element}  §7|  §eSímbolo Kircher: §b${kircher.kircherSymbol} (${kircher.relativeSymbol})`,
    `§eSujeito / Ciência: §f${kircher.kircherSubject} / ${kircher.kircherScience}`,
    `§eVerbo Ativo: §o§f${kircher.activeVerbLatin}`,
    '',
    `§bQuestão: §f${question?.latin ?? entry.questionLatin} — ${question?.portuguese ?? entry.questionPt} §7(${question?.perceptionLayer ?? ''})`,
    `§7${question?.description ?? ''}`,
    '',
    `§aVirtude: §f${entry.virtuePt} (${entry.virtueLatin})`,
    `§cVício: §f${entry.vicePt} (${entry.viceLatin})`,
    `§6Oposição Direta (Diagonal 9×9): §e${directOpposition.damageMultiplier}× §7(${directOpposition.effectName} · Câmara §f${directOpposition.counterChamberCode}§7)`,
    `§dEpizeucticon: §f${letter} → ${epizeucticon.nextAbacusLetter} §7(${epizeucticon.latinFormula})`,
  ];

  const form = new ActionFormData()
    .title(`§6Dignidade ${entry.letter} — ${entry.principlePt}`)
    .body(lines.join('\n'))
    .button(`§eAbrir Câmara A:${letter}`, ICON_CRYSTAL)
    .button('§7Voltar às 9 Dignidades', ICON_CODEX);

  const response = await showActionForm(player, form, `dignidade ${letter}`);
  if (response === null || response.selection === undefined) {
    return;
  }

  if (response.selection === 0) {
    const spell = getSpellById(`A:${letter}`);
    if (spell !== null) {
      await openSpellPreview(player, ctx, spell, () => openDignityDetail(player, ctx, letter));
      return;
    }
  }
  await openDignitiesList(player, ctx);
}

async function openDignitiesList(player: Player, ctx: UiSessionContext): Promise<void> {
  const form = new ActionFormData()
    .title('§6Enciclopédia das 9 Dignidades')
    .body(
      '§7Selecione uma letra (B–K) para ler Dignidade, Questão, Virtude/Vício e oposição direta:',
    );

  for (const entry of LULL_ALPHABET) {
    form.button(
      `§6${entry.letter} §f${entry.principlePt} §7| §a${entry.virtuePt} §7× §c${entry.vicePt}`,
      ICON_CODEX,
    );
  }
  form.button('§7Voltar à Enciclopédia', ICON_CODEX);

  const response = await showActionForm(player, form, 'lista das 9 dignidades');
  if (response === null || response.selection === undefined) {
    return;
  }

  if (response.selection === LULL_ALPHABET.length) {
    await openEncyclopediaMenu(player, ctx);
    return;
  }

  const entry = LULL_ALPHABET[response.selection];
  if (entry !== undefined) {
    await openDignityDetail(player, ctx, entry.letter);
  }
}

async function openMoralMatrixRow(
  player: Player,
  ctx: UiSessionContext,
  viceLetter: LullLetter,
): Promise<void> {
  const viceEntry = getAlphabetEntry(viceLetter);
  const form = new ActionFormData()
    .title(`§6Matriz 9×9 — Vício: ${viceEntry.vicePt}`)
    .body(
      `§7Vício §c${viceLetter} (${viceEntry.vicePt} / ${viceEntry.viceLatin})\n§7A oposição direta na diagonal rende §e1.75×§7. Clique em uma linha para ver a contra-câmara:`,
    );

  const cells = LULL_LETTERS.map((virtueLetter) => getVirtueViceCell(viceLetter, virtueLetter));
  for (const cell of cells) {
    const highlight = cell.isDirectOpposition
      ? '§6★ '
      : cell.damageMultiplier >= 1.4
        ? '§b◆ '
        : '§7· ';
    form.button(
      `${highlight}§a${cell.virtueLetter} ${cell.virtueName.split(' [')[0] ?? ''} §e${cell.damageMultiplier}× §7[${cell.counterChamberCode}]`,
      cell.isDirectOpposition ? ICON_CRYSTAL : ICON_LENS,
    );
  }
  form.button('§7Voltar à Seleção de Vício', ICON_CODEX);

  const response = await showActionForm(player, form, 'linha da Matriz Moral 9x9');
  if (response === null || response.selection === undefined) {
    return;
  }

  if (response.selection === cells.length) {
    await openMoralMatrixMenu(player, ctx);
    return;
  }

  const chosen = cells[response.selection];
  if (chosen === undefined) {
    return;
  }
  const counterSpell = parseSpellCode(chosen.counterChamberCode);
  if (counterSpell !== null) {
    await openSpellPreview(player, ctx, counterSpell, () =>
      openMoralMatrixRow(player, ctx, viceLetter),
    );
    return;
  }
  await openMoralMatrixRow(player, ctx, viceLetter);
}

async function openMoralMatrixMenu(player: Player, ctx: UiSessionContext): Promise<void> {
  const form = new ActionFormData()
    .title('§6Matriz Moral 9×9')
    .body(
      '§7Escolha um Vício (§cB–K§7) para consultar sua virtude oposta (diagonal §e1.75×§7) e os cruzamentos:',
    );

  for (const entry of LULL_ALPHABET) {
    form.button(`§c${entry.letter} ${entry.vicePt} §7vs §a${entry.virtuePt} §e(1.75×)`, ICON_LENS);
  }
  form.button('§7Voltar à Enciclopédia', ICON_CODEX);

  const response = await showActionForm(player, form, 'Matriz Moral 9x9');
  if (response === null || response.selection === undefined) {
    return;
  }

  if (response.selection === LULL_ALPHABET.length) {
    await openEncyclopediaMenu(player, ctx);
    return;
  }

  const entry = LULL_ALPHABET[response.selection];
  if (entry !== undefined) {
    await openMoralMatrixRow(player, ctx, entry.letter);
  }
}

async function openEncyclopediaMenu(player: Player, ctx: UiSessionContext): Promise<void> {
  const form = new ActionFormData()
    .title('§6Enciclopédia & Matriz 9×9')
    .body(
      '§7Consulte as 9 Dignidades Primordiais (B–K), as 9 Questões de Kircher e a Matriz Moral Virtude × Vício:',
    )
    .button('§6As 9 Dignidades (B–K)\n§7Latim/PT, Questões e Epizeucticon', ICON_CODEX)
    .button('§cMatriz Moral 9×9\n§7Virtude × Vício (Oposição 1.75×)', ICON_LENS)
    .button('§7Voltar ao Grimório', ICON_CODEX);

  const response = await showActionForm(player, form, 'Enciclopédia');
  if (response === null || response.selection === undefined) {
    return;
  }

  switch (response.selection) {
    case 0: {
      await openDignitiesList(player, ctx);
      return;
    }
    case 1: {
      await openMoralMatrixMenu(player, ctx);
      return;
    }
    case 2: {
      await openGrimoireMenu(player, ctx);
      return;
    }
    default: {
      return;
    }
  }
}

async function openSearchResults(
  player: Player,
  ctx: UiSessionContext,
  query: string,
  matches: readonly BedrockSpellSpec[],
  totalMatches: number,
): Promise<void> {
  const form = new ActionFormData()
    .title('§6Resultados da Busca')
    .body(
      `§7Termo: §e"${query}"\n§7Mostrando §f${matches.length}§7 de §e${totalMatches}§7 resultados (máx. ${MAX_SEARCH_RESULTS}).`,
    );

  for (const spell of matches) {
    form.button(formatSpellButtonLabel(ctx, spell), ICON_LENS);
  }
  form.button('§bNova Busca', ICON_LENS);
  form.button('§7Voltar ao Grimório', ICON_CODEX);

  const response = await showActionForm(player, form, 'resultados da busca');
  if (response === null || response.selection === undefined) {
    return;
  }

  if (response.selection < matches.length) {
    const chosen = matches[response.selection];
    if (chosen !== undefined) {
      await openSpellPreview(player, ctx, chosen, () =>
        openSearchResults(player, ctx, query, matches, totalMatches),
      );
    }
    return;
  }

  if (response.selection === matches.length) {
    await openSearchPrompt(player, ctx);
    return;
  }
  await openGrimoireMenu(player, ctx);
}

async function openSearchPrompt(player: Player, ctx: UiSessionContext): Promise<void> {
  const form = new ModalFormData()
    .title('§6Buscar no Grimório')
    .textField('Código ou Nome (Latim/PT)', 'Ex.: BCE, EEE, Raio, cura, III:BC:F', {
      defaultValue: '',
    });

  const response = await showModalForm(player, form, 'busca no grimório');
  if (response === null || response.formValues === undefined) {
    return;
  }

  const rawQuery = response.formValues[0];
  if (typeof rawQuery !== 'string' || rawQuery.trim().length === 0) {
    notifyPlayer(player, '§cDigite um código ou termo para buscar.');
    await openGrimoireMenu(player, ctx);
    return;
  }

  const query = rawQuery.trim();
  const normalized = query.toLowerCase();
  const results: BedrockSpellSpec[] = [];
  const seenIds = new Set<string>();

  const exact = parseSpellCode(query);
  if (exact !== null) {
    results.push(exact);
    seenIds.add(exact.id);
  }

  let totalMatches = results.length;
  for (const spell of getAllSpells()) {
    if (seenIds.has(spell.id)) {
      continue;
    }
    const haystack = [
      spell.chamberCode,
      spell.id,
      spell.kircherNotation,
      spell.ptName,
      spell.latinName,
      spell.synergyTitle ?? '',
      spell.element,
      spell.effectSummary,
    ]
      .join(' ')
      .toLowerCase();

    if (haystack.includes(normalized)) {
      totalMatches += 1;
      if (results.length < MAX_SEARCH_RESULTS) {
        results.push(spell);
        seenIds.add(spell.id);
      }
    }
  }

  if (results.length === 0) {
    notifyPlayer(player, `§7Nenhuma câmara encontrada para "${query}".`);
    await openGrimoireMenu(player, ctx);
    return;
  }

  await openSearchResults(player, ctx, query, results, totalMatches);
}

export async function openGrimoireMenu(player: Player, ctx: UiSessionContext): Promise<void> {
  const discoveredCount = countDiscovered(ctx.grimoire.discovered);
  const discoveredPercent = ((discoveredCount / TOTAL_SPELL_COUNT) * 100).toFixed(1);
  const tier = getAutomationTierForCount(discoveredCount);
  const discoveredSynergies = countDiscoveredSynergies(ctx);
  const focusReductionPct = Math.round((1 - tier.focusCostMultiplier) * 100);

  const headerLines: string[] = [
    `§6§lTabula Generalis — Códice de Kircher`,
    `§eDescobertos: §f${discoveredCount} / ${TOTAL_SPELL_COUNT} §7(${discoveredPercent}%)`,
    `§bAutomação: §f${tier.title} §7(−${focusReductionPct}% Foco · ${tier.focusRegenPerSecond}/s)`,
    `§dLente Epistemológica: §f${ctx.grimoire.epistemicTier} / 9`,
    `§6Sinergias Magnas: §e${discoveredSynergies} / ${HERMETIC_SYNERGIES.length}`,
  ];

  const form = new ActionFormData()
    .title('§6Grimório — Tabula Generalis')
    .body(headerLines.join('\n'))
    .button(
      `§6Sinergias Herméticas Magnas\n§7${discoveredSynergies}/${HERMETIC_SYNERGIES.length} descobertas`,
      ICON_CRYSTAL,
    )
    .button(`§eFavoritos\n§7${ctx.grimoire.favorites.length} câmaras salvas`, ICON_WAND)
    .button('§bExplorar por Ábaco (B–K)\n§79 ábacos × 81 tríades (paginado)', ICON_ASTROLABE)
    .button('§aFigura A & Figura III\n§79 Dignidades e 72 câmaras polarizadas', ICON_LENS)
    .button('§6Enciclopédia & Matriz 9×9\n§7Dignidades, Questões e Virtude × Vício', ICON_CODEX)
    .button('§dBuscar por Código ou Nome\n§7Filtro rápido (até 20 resultados)', ICON_LENS)
    .button('§7Voltar ao Astrolábio', ICON_ASTROLABE);

  const response = await showActionForm(player, form, 'Grimório Tabula Generalis');
  if (response === null || response.selection === undefined) {
    return;
  }

  switch (response.selection) {
    case 0: {
      await openSynergiesMenu(player, ctx);
      return;
    }
    case 1: {
      await openFavoritesMenu(player, ctx);
      return;
    }
    case 2: {
      await openAbacusSelector(player, ctx);
      return;
    }
    case 3: {
      await openFiguresAAndIIIMenu(player, ctx);
      return;
    }
    case 4: {
      await openEncyclopediaMenu(player, ctx);
      return;
    }
    case 5: {
      await openSearchPrompt(player, ctx);
      return;
    }
    case 6: {
      await openAstrolabeMenu(player, ctx);
      return;
    }
    default: {
      return;
    }
  }
}
