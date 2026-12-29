import type { Player } from '@minecraft/server';
import { ActionFormData, ModalFormData } from '@minecraft/server-ui';
import {
  getAutomationTierForCount,
  getEpizeucticon,
  getKircherEntry,
  getReducibleTerms,
  getVirtueViceCell,
  KIRCHER_QUESTIONS,
} from '../domain/kircherCanon.js';
import {
  ELEMENT_QUALITIES,
  FIGURE_T_TRIANGLES,
  getAlphabetEntry,
  LULL_ALPHABET,
} from '../domain/lullianCanon.js';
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
import { openConfigMenu } from './configMenu.js';
import type { UiSessionContext } from './uiCallbacks.js';
import { notifyPlayer, showActionForm, showModalForm, UI_ICONS } from './uiHelpers.js';

const PAGE_SIZE = 15;
const MAX_SEARCH_RESULTS = 20;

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
  const title = spell.ptName;
  return `${discoveredMark} ${synergyMark}§f[${spell.chamberCode}${suffix}] ${title}`;
}

async function openSynergiesMenu(player: Player, ctx: UiSessionContext): Promise<void> {
  const discoveredCount = countDiscoveredSynergies(ctx);
  const form = new ActionFormData()
    .title(`§6Sinergias Magnas (${HERMETIC_SYNERGIES.length})`)
    .body(
      `§7Descobertas: §e${discoveredCount} / ${HERMETIC_SYNERGIES.length}\n§7Inclui os 3 Triângulos Reais da Figura T (§bBCD / EFG / HIK§7) e eixos transversais:`,
    );

  const synergySpells: BedrockSpellSpec[] = [];
  for (const synergy of HERMETIC_SYNERGIES) {
    const spell = getSpellById(`IV:${synergy.code}`);
    if (spell === null) continue;
    synergySpells.push(spell);
    const unlocked = isBitSet(ctx.grimoire.discovered, spell.ordinalIndex);
    const label = unlocked
      ? `§6★ §e${synergy.code} §f— ${synergy.ptTitle}`
      : `§8☆ ${synergy.code} — ${synergy.ptTitle} §7(Oculta)`;
    form.button(label, unlocked ? UI_ICONS.crystal : UI_ICONS.codex);
  }
  form.button('§7Voltar ao Grimório', UI_ICONS.codex);

  const response = await showActionForm(player, form, 'lista de Sinergias Magnas');
  if (response === null || response.selection === undefined) return;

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
    if (spell !== null) spells.push(spell);
  }

  const body =
    spells.length === 0
      ? '§7Você ainda não favoritou nenhuma câmara.\n§7Abra a prévia de um feitiço e toque em §eFavoritar§7.'
      : `§7Total de favoritos: §e${spells.length} / 32`;

  const form = new ActionFormData().title('§6Câmaras Favoritas').body(body);
  for (const spell of spells) {
    form.button(formatSpellButtonLabel(ctx, spell), UI_ICONS.crystal);
  }
  form.button('§7Voltar ao Grimório', UI_ICONS.codex);

  const response = await showActionForm(player, form, 'lista de favoritos');
  if (response === null || response.selection === undefined) return;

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
      spell.synergyId !== null ? UI_ICONS.crystal : UI_ICONS.astrolabe,
    );
  }

  const actions: ('prev' | 'next' | 'back')[] = [];
  if (safePage > 0) {
    form.button('§b← Página Anterior', UI_ICONS.lens);
    actions.push('prev');
  }
  if (safePage < totalPages - 1) {
    form.button('§bPróxima Página →', UI_ICONS.lens);
    actions.push('next');
  }
  form.button('§7Voltar', UI_ICONS.codex);
  actions.push('back');

  const response = await showActionForm(player, form, title);
  if (response === null || response.selection === undefined) return;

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
    .body(
      '§7A 1ª letra diz o que o feitiço faz; a 2ª, de que modo; a 3ª, em que ou por meio de quê.\nSelecione um dos 9 ábacos (§eB–K§7) para explorar suas 81 tríades:',
    );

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
      UI_ICONS.astrolabe,
    );
  }
  form.button('§7Voltar ao Grimório', UI_ICONS.codex);

  const response = await showActionForm(player, form, 'seletor de ábacos');
  if (response === null || response.selection === undefined) return;

  if (response.selection === LULL_ALPHABET.length) {
    await openGrimoireMenu(player, ctx);
    return;
  }

  const entry = LULL_ALPHABET[response.selection];
  if (entry === undefined) return;

  const abacusSpells = allSpells.filter(
    (spell) => spell.figure === 'IV' && spell.letters[0] === entry.letter,
  );
  await openPaginatedSpellList(
    player,
    ctx,
    `§6Ábaco ${entry.letter} — ${entry.principlePt}`,
    `§7${entry.principleLatin} · em primeiro lugar: ${entry.deedPt}`,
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
      `§7Figura A: §e${figADiscovered} / ${FIGURE_A_COUNT}\n§7Figura III Polarizada (in recto/obliquo): §e${figIIIDiscovered} / ${FIGURE_III_POLARIZED_COUNT}`,
    )
    .button(`§eFigura A — 9 Dignidades (${figADiscovered}/${FIGURE_A_COUNT})`, UI_ICONS.crystal)
    .button(
      `§bFigura III — 72 Câmaras (${figIIIDiscovered}/${FIGURE_III_POLARIZED_COUNT})`,
      UI_ICONS.lens,
    )
    .button('§7Voltar ao Grimório', UI_ICONS.codex);

  const response = await showActionForm(player, form, 'menu Figuras A e III');
  if (response === null || response.selection === undefined) return;

  switch (response.selection) {
    case 0:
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
    case 1:
      await openPaginatedSpellList(
        player,
        ctx,
        '§6Figura III Polarizada',
        '§736 pares binários em leitura direta (+) e inversa (−):',
        figIIISpells,
        0,
        () => openFiguresAAndIIIMenu(player, ctx),
      );
      return;
    case 2:
      await openGrimoireMenu(player, ctx);
      return;
    default:
      return;
  }
}

async function openDignityDetail(
  player: Player,
  ctx: UiSessionContext,
  letter: LullLetter,
): Promise<void> {
  const entry = getAlphabetEntry(letter);
  const kircher = getKircherEntry(letter);
  const reducible = getReducibleTerms(letter);
  const epizeucticon = getEpizeucticon(letter);
  const question = KIRCHER_QUESTIONS[entry.index];
  const directOpposition = getVirtueViceCell(letter, letter);
  const el = ELEMENT_QUALITIES[entry.element];

  const lines: string[] = [
    `§6§l${entry.letter} — ${entry.principlePt} (${entry.principleLatin})`,
    `§7${entry.principleDef}`,
    '',
    `§dCorrelativos: §f${entry.correlatives.activePt} / ${entry.correlatives.passivePt} / ${entry.correlatives.actPt}`,
    `§6Na 1ª posição, §f${entry.deedPt}`,
    `§6Na 2ª posição, §f${entry.relationPt}`,
    `§6Na 3ª posição, §f${entry.subjectRolePt}`,
    '',
    `§eSujeito (Escala dos Seres): §f${entry.subjectPt} (${entry.subjectLatin})`,
    `§eElemento: §f${entry.element} — ${el.properQualityPt}, ${el.appropriatedQualityPt}`,
    `§eKircher (${reducible.sourceRef}): §b${kircher.kircherSymbol} (${kircher.relativeSymbol}) · ${kircher.kircherScience}`,
    `§7Redutíveis naturais: §f${reducible.natural.slice(0, 5).join(', ')}...`,
    `§7Redutíveis morais: §f${reducible.moral.slice(0, 5).join(', ')}...`,
    '',
    `§bQuestão: §f${question?.latin ?? entry.questionLatin} — ${question?.portuguese ?? entry.questionPt}`,
    `§aVirtude: §f${entry.virtuePt} (${entry.virtueLatin})  §7×  §cVício: §f${entry.vicePt} (${entry.viceLatin})`,
    `§6Oposição Direta: §e${directOpposition.damageMultiplier}× §7(${directOpposition.counterChamberCode})`,
    `§dEpizeucticon: §f${letter} → ${epizeucticon.nextAbacusLetter}`,
  ];

  const form = new ActionFormData()
    .title(`§6Dignidade ${entry.letter} — ${entry.principlePt}`)
    .body(lines.join('\n'))
    .button(`§eAbrir Câmara A:${letter}`, UI_ICONS.crystal)
    .button('§7Voltar às 9 Dignidades', UI_ICONS.codex);

  const response = await showActionForm(player, form, `dignidade ${letter}`);
  if (response === null || response.selection === undefined) return;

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
    .body('§7Selecione uma letra (B–K) para ler Dignidade, Correlativos, Redutíveis e Escala:');

  for (const entry of LULL_ALPHABET) {
    form.button(`§6${entry.letter} §f${entry.principlePt} §7(${entry.subjectPt})`, UI_ICONS.codex);
  }
  form.button('§7Voltar à Enciclopédia', UI_ICONS.codex);

  const response = await showActionForm(player, form, 'lista das 9 dignidades');
  if (response === null || response.selection === undefined) return;

  if (response.selection === LULL_ALPHABET.length) {
    await openEncyclopediaMenu(player, ctx);
    return;
  }

  const entry = LULL_ALPHABET[response.selection];
  if (entry !== undefined) {
    await openDignityDetail(player, ctx, entry.letter);
  }
}

async function openFigureTAndElementsGuide(player: Player, ctx: UiSessionContext): Promise<void> {
  const lines: string[] = [
    '§6§lFigura T Real (cod. M3 clm 10522 fol. 1v)',
    '§7Ordem intercalada no anel: §fB - E - H - C - F - I - D - G - K',
    '',
  ];
  for (const tri of FIGURE_T_TRIANGLES) {
    lines.push(`§e• ${tri.code} (${tri.colorName}): §f${tri.label}`);
  }
  lines.push(
    '',
    '§6§lQuatro Elementos & Contrariedade (1.35×)',
    '§c• Ignis (Calor/Secura) §7× §bAqua (Frio/Umidade)',
    '§f• Aer (Umidade/Calor) §7× §6Terra (Secura/Frio)',
    '§d• Caelum (Quinta Essência): §7harmoniza sem contrário (1.12×)',
  );

  const form = new ActionFormData()
    .title('§6Figura T & 4 Elementos')
    .body(lines.join('\n'))
    .button('§7Voltar à Enciclopédia', UI_ICONS.codex);

  await showActionForm(player, form, 'guia Figura T e elementos');
  await openEncyclopediaMenu(player, ctx);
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
      `§7Vício §c${viceLetter} (${viceEntry.vicePt} / ${viceEntry.viceLatin})\n§7A oposição direta na diagonal rende §e1.75×§7:`,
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
      cell.isDirectOpposition ? UI_ICONS.crystal : UI_ICONS.lens,
    );
  }
  form.button('§7Voltar à Seleção de Vício', UI_ICONS.codex);

  const response = await showActionForm(player, form, 'linha da Matriz Moral 9x9');
  if (response === null || response.selection === undefined) return;

  if (response.selection === cells.length) {
    await openMoralMatrixMenu(player, ctx);
    return;
  }

  const chosen = cells[response.selection];
  if (chosen === undefined) return;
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
    .body('§7Escolha um Vício (§cB–K§7) para consultar a virtude oposta (diagonal §e1.75×§7):');

  for (const entry of LULL_ALPHABET) {
    form.button(
      `§c${entry.letter} ${entry.vicePt} §7vs §a${entry.virtuePt} §e(1.75×)`,
      UI_ICONS.lens,
    );
  }
  form.button('§7Voltar à Enciclopédia', UI_ICONS.codex);

  const response = await showActionForm(player, form, 'Matriz Moral 9x9');
  if (response === null || response.selection === undefined) return;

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
    .title('§6Enciclopédia Escolástica')
    .body('§7Fontes primárias de Raimundo Lúlio (AGU) e Athanasius Kircher (AMS):')
    .button('§6As 9 Dignidades (B–K)\n§7Correlativos, Redutíveis & Escala', UI_ICONS.codex)
    .button(
      '§bFigura T Real & 4 Elementos\n§7BCD / EFG / HIK & Contrariedade 1.35×',
      UI_ICONS.astrolabe,
    )
    .button('§cMatriz Moral 9×9\n§7Virtude × Vício (Oposição 1.75×)', UI_ICONS.lens)
    .button('§7Voltar ao Grimório', UI_ICONS.codex);

  const response = await showActionForm(player, form, 'Enciclopédia');
  if (response === null || response.selection === undefined) return;

  switch (response.selection) {
    case 0:
      await openDignitiesList(player, ctx);
      return;
    case 1:
      await openFigureTAndElementsGuide(player, ctx);
      return;
    case 2:
      await openMoralMatrixMenu(player, ctx);
      return;
    case 3:
      await openGrimoireMenu(player, ctx);
      return;
    default:
      return;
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
      `§7Termo: §e"${query}"\n§7Mostrando §f${matches.length}§7 de §e${totalMatches}§7 resultados:`,
    );

  for (const spell of matches) {
    form.button(formatSpellButtonLabel(ctx, spell), UI_ICONS.lens);
  }
  form.button('§bNova Busca', UI_ICONS.lens);
  form.button('§7Voltar ao Grimório', UI_ICONS.codex);

  const response = await showActionForm(player, form, 'resultados da busca');
  if (response === null || response.selection === undefined) return;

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
    .textField('Código ou Utilidade', 'Ex.: árvore, fornalha, cobre, HBC, EEF', {
      defaultValue: '',
    });

  const response = await showModalForm(player, form, 'busca no grimório');
  if (response === null || response.formValues === undefined) return;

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
    if (seenIds.has(spell.id)) continue;
    const haystack = [
      spell.chamberCode,
      spell.id,
      spell.ptName,
      spell.latinName,
      spell.arborId,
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

  const headerLines: string[] = [
    '§6§lTabula Generalis — Códice de Kircher',
    `§eDescobertos: §f${discoveredCount} / ${TOTAL_SPELL_COUNT} §7(${discoveredPercent}%)`,
    `§bAutomação: §f${tier.title} §7(Mana máx. ${ctx.maxMana})`,
    `§dLente Epistemológica: §f${ctx.grimoire.epistemicTier} / 9`,
    `§6Sinergias Magnas: §e${discoveredSynergies} / ${HERMETIC_SYNERGIES.length}`,
  ];

  const form = new ActionFormData()
    .title('§6Grimório — Tabula Generalis')
    .body(headerLines.join('\n'))
    .button(
      `§6Sinergias Herméticas Magnas\n§7${discoveredSynergies}/${HERMETIC_SYNERGIES.length} descobertas`,
      UI_ICONS.crystal,
    )
    .button(`§eFavoritos\n§7${ctx.grimoire.favorites.length} câmaras salvas`, UI_ICONS.wand)
    .button('§bExplorar por Ábaco (B–K)\n§79 ábacos × 81 tríades (paginado)', UI_ICONS.astrolabe)
    .button('§aFigura A & Figura III\n§79 Dignidades e 72 câmaras polarizadas', UI_ICONS.lens)
    .button('§6Enciclopédia Escolástica\n§7Figura T, Escala, 4 Elementos & 9×9', UI_ICONS.codex)
    .button('§dBuscar por Código ou Utilidade\n§7Ex.: árvore, fornalha, cobre', UI_ICONS.lens)
    .button('§7Configurações (Regula Artis)', UI_ICONS.regula)
    .button('§7Voltar ao Astrolábio', UI_ICONS.astrolabe);

  const response = await showActionForm(player, form, 'Grimório Tabula Generalis');
  if (response === null || response.selection === undefined) return;

  switch (response.selection) {
    case 0:
      await openSynergiesMenu(player, ctx);
      return;
    case 1:
      await openFavoritesMenu(player, ctx);
      return;
    case 2:
      await openAbacusSelector(player, ctx);
      return;
    case 3:
      await openFiguresAAndIIIMenu(player, ctx);
      return;
    case 4:
      await openEncyclopediaMenu(player, ctx);
      return;
    case 5:
      await openSearchPrompt(player, ctx);
      return;
    case 6:
      await openConfigMenu(player, ctx);
      return;
    case 7:
      await openAstrolabeMenu(player, ctx);
      return;
    default:
      return;
  }
}
