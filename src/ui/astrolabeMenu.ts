import type { Player } from '@minecraft/server';
import { ActionFormData, ModalFormData } from '@minecraft/server-ui';
import { ARBOR_SCIENTIAE_16 } from '../domain/arborScientiae.js';
import { getEpizeucticon } from '../domain/kircherCanon.js';
import { getAlphabetEntry, getLetterIndex, LULL_ALPHABET } from '../domain/lullianCanon.js';
import {
  type BedrockSpellSpec,
  type EvacuationPolarity,
  type KircherReadingMode,
  LULL_LETTERS,
  type LullLetter,
} from '../domain/types.js';
import {
  getAllSpells,
  getSpellById,
  invertSpellPolarity,
  isInverted,
  parseSpellCode,
  resolveFigureIV,
  synthesizeBedrockSpell,
} from '../engine/combinatorialEngine.js';
import { isBitSet, MAX_QUICK_SLOTS } from '../persistence/grimoireStorage.js';
import { openConfigMenu } from './configMenu.js';
import { openGrimoireMenu } from './grimoireMenu.js';
import { openQuickCastMenu } from './quickCastMenu.js';
import { openScholasticStudyMenu } from './scholasticStudyMenu.js';
import type { UiSessionContext } from './uiCallbacks.js';
import {
  formatFigureCategory,
  formatReadingModeLabel,
  getActiveSpell,
  getLetterAt,
  notifyPlayer,
  PRINCIPLE_DROPDOWN_ITEMS,
  READING_MODE_OPTIONS,
  readDropdownIndex,
  showActionForm,
  showModalForm,
  UI_ICONS,
} from './uiHelpers.js';

async function openQuickSlotPicker(
  player: Player,
  ctx: UiSessionContext,
  spell: BedrockSpellSpec,
  onBack?: () => Promise<void>,
): Promise<void> {
  const form = new ActionFormData()
    .title('§6Gravar em Slot Rápido')
    .body(
      `§7Escolha o slot (§f1–${MAX_QUICK_SLOTS}§7) para §e${spell.chamberCode}§7 (${spell.ptName}):`,
    );

  for (let i = 0; i < MAX_QUICK_SLOTS; i += 1) {
    const existingId = ctx.grimoire.quickSlots[i] ?? null;
    const existingSpell = existingId !== null ? getSpellById(existingId) : null;
    const slotLabel =
      existingSpell !== null
        ? `§6${i + 1}. §f[${existingSpell.chamberCode}] ${existingSpell.ptName}`
        : `§7${i + 1}. [Slot Vazio]`;
    form.button(slotLabel, existingSpell !== null ? UI_ICONS.wand : UI_ICONS.astrolabe);
  }
  form.button('§7Voltar', UI_ICONS.codex);

  const response = await showActionForm(player, form, 'seletor de slots rápidos');
  if (response === null || response.selection === undefined) {
    return;
  }

  if (response.selection === MAX_QUICK_SLOTS) {
    await openSpellPreview(player, ctx, spell, onBack);
    return;
  }

  if (response.selection >= 0 && response.selection < MAX_QUICK_SLOTS) {
    ctx.onAssignQuickSlot(response.selection, spell.id);
    notifyPlayer(
      player,
      `§aSlot rápido §e${response.selection + 1}§a gravado com §6${spell.chamberCode}§a (${spell.ptName}).`,
    );
  }

  await openSpellPreview(player, ctx, spell, onBack);
}

export async function openSpellPreview(
  player: Player,
  ctx: UiSessionContext,
  spell: BedrockSpellSpec,
  onBack?: () => Promise<void>,
): Promise<void> {
  const outerLetter = spell.letters[0] ?? 'B';
  const epizeucticon = getEpizeucticon(outerLetter);
  const isFavorite = ctx.grimoire.favorites.includes(spell.ordinalIndex);
  const isDiscovered = isBitSet(ctx.grimoire.discovered, spell.ordinalIndex);
  const cooldownSeconds = (spell.cooldownTicks / 20).toFixed(1);
  const polarityLabel = spell.polarity === 'reverse' ? 'Inversa (BA / −)' : 'Direta (AB / +)';

  const bodyLines: string[] = [
    `§6§l${spell.ptName}`,
    `§7${spell.latinName}`,
    '',
    `§eÁrvore: §f${spell.arborId} §7(${spell.arborPart})  §7|  §eFigura T: §b${spell.scholasticStudy.figureTTriangleCode}`,
    `§eCódigo: §f${spell.id}  §7|  §eKircher: §b${spell.kircherNotation}  §7|  §eElemento: §f${spell.element}`,
    `§ePolaridade: §f${polarityLabel}  §7|  §eLeitura: §f${formatReadingModeLabel(spell.readingMode)}`,
    `§eEstado: ${isDiscovered ? '§a✦ Descoberto' : '§7☆ Não descoberto'}  §7|  ${isFavorite ? '§e★ Favorito' : '§7☆ Comum'}`,
  ];

  if (spell.synergyTitle !== null) {
    bodyLines.push(`§6§l★ Sinergia Magna: §e${spell.synergyTitle}`);
  }

  bodyLines.push(
    '',
    `§eProposição: §f"${spell.propositionPt}"`,
    `§bEfeito: §f${spell.effectSummary}`,
    `§dCatalisador (mão sec.): §f${spell.offhandHintPt}`,
    '',
    `§eRecarga: §f${cooldownSeconds}s  §7|  §ePotência: §f${spell.power}  §7|  §eRaio: §f${spell.radius}m  §7|  §eAlcance: §f${spell.range}m`,
    `§dEpizeucticon → Próximo: §f${epizeucticon.nextAbacusLetter} §7(${epizeucticon.latinFormula})`,
  );

  const form = new ActionFormData()
    .title(`§6Câmara ${spell.chamberCode}`)
    .body(bodyLines.join('\n'))
    .button('§aConjurar Agora', UI_ICONS.wand)
    .button('§bEquipar no Cajado', UI_ICONS.wand)
    .button('§eEstudo Escolástico\n§7Lúlio, Kircher & Citações', UI_ICONS.codex)
    .button('§6Gravar em Slot Rápido', UI_ICONS.astrolabe)
    .button(isFavorite ? '§eDesfavoritar' : '§7Favoritar', UI_ICONS.crystal)
    .button('§dInverter Evacuação', UI_ICONS.lens)
    .button('§7Voltar', UI_ICONS.codex);

  const response = await showActionForm(player, form, `prévia da câmara ${spell.chamberCode}`);
  if (response === null || response.selection === undefined) {
    return;
  }

  switch (response.selection) {
    case 0:
      ctx.onCastSpell(spell);
      return;
    case 1:
      ctx.onEquipSpell(spell);
      notifyPlayer(player, `§bEquipado no cajado: §e${spell.chamberCode} §7(${spell.ptName})`);
      return;
    case 2:
      await openScholasticStudyMenu(player, ctx, spell, () =>
        openSpellPreview(player, ctx, spell, onBack),
      );
      return;
    case 3:
      await openQuickSlotPicker(player, ctx, spell, onBack);
      return;
    case 4: {
      const nowFavorite = ctx.onToggleFavorite(spell);
      notifyPlayer(
        player,
        nowFavorite
          ? `§e★ ${spell.chamberCode} adicionado aos Favoritos.`
          : `§7☆ ${spell.chamberCode} removido dos Favoritos.`,
      );
      await openSpellPreview(player, ctx, spell, onBack);
      return;
    }
    case 5: {
      const inverted = invertSpellPolarity(spell);
      notifyPlayer(player, `§dEvacuação invertida: §f${spell.id} §7→ §e${inverted.id}`);
      await openSpellPreview(player, ctx, inverted, onBack);
      return;
    }
    case 6:
      if (onBack !== undefined) {
        await onBack();
      } else {
        await openAstrolabeMenu(player, ctx);
      }
      return;
    default:
      return;
  }
}

async function openFigureIVDisks(player: Player, ctx: UiSessionContext): Promise<void> {
  const active = getActiveSpell(ctx);
  const outerDefault = getLetterIndex(active.letters[0] ?? 'B');
  const medDefault = getLetterIndex(active.letters[1] ?? active.letters[0] ?? 'C');
  const innerDefault = getLetterIndex(
    active.letters[2] ?? active.letters[1] ?? active.letters[0] ?? 'E',
  );
  const modeIndexRaw = READING_MODE_OPTIONS.findIndex((item) => item.value === active.readingMode);
  const modeDefault = Math.max(modeIndexRaw, 0);

  const form = new ModalFormData()
    .title('§6Quarta Figura — 729 Ábacos')
    .dropdown('Anel Externo (Domínio B–K)', [...PRINCIPLE_DROPDOWN_ITEMS], {
      defaultValueIndex: outerDefault,
    })
    .dropdown('Anel Médio (Triângulo Figura T: BCD / EFG / HIK)', [...PRINCIPLE_DROPDOWN_ITEMS], {
      defaultValueIndex: medDefault,
    })
    .dropdown('Anel Interno (Consequência & Alvo)', [...PRINCIPLE_DROPDOWN_ITEMS], {
      defaultValueIndex: innerDefault,
    })
    .toggle('Inverter Evacuação (Polaridade Contrária)', {
      defaultValue: isInverted(active),
    })
    .dropdown(
      'Modo de Leitura Kircheriano',
      READING_MODE_OPTIONS.map((item) => item.label),
      { defaultValueIndex: modeDefault },
    );

  const response = await showModalForm(player, form, 'discos concêntricos da Quarta Figura');
  if (response === null || response.formValues === undefined) {
    return;
  }

  const outerLetter = getLetterAt(readDropdownIndex(response.formValues[0], LULL_LETTERS.length));
  const mediumLetter = getLetterAt(readDropdownIndex(response.formValues[1], LULL_LETTERS.length));
  const innerLetter = getLetterAt(readDropdownIndex(response.formValues[2], LULL_LETTERS.length));
  const invertPolarity = response.formValues[3] === true;
  const readingModeEntry =
    READING_MODE_OPTIONS[readDropdownIndex(response.formValues[4], READING_MODE_OPTIONS.length)];
  const readingMode: KircherReadingMode = readingModeEntry?.value ?? 'perpendiculariter';
  const chamber = resolveFigureIV(outerLetter, mediumLetter, innerLetter);
  if (chamber === null) return;
  const spell = synthesizeBedrockSpell({
    figure: 'IV',
    letters: chamber.letters,
    polarity: invertPolarity ? invertSpellPolarity(chamber).polarity : chamber.polarity,
    readingMode,
  });

  await openSpellPreview(player, ctx, spell, () => openAstrolabeMenu(player, ctx));
}

async function openFigureIIIMenu(player: Player, ctx: UiSessionContext): Promise<void> {
  const active = getActiveSpell(ctx);
  const firstDefault = getLetterIndex(active.letters[0] ?? 'B');
  const rawSecondDefault = getLetterIndex(active.letters[1] ?? 'C');
  const secondDefault =
    rawSecondDefault === firstDefault ? (firstDefault + 1) % LULL_LETTERS.length : rawSecondDefault;

  const form = new ModalFormData()
    .title('§6Figura III — 36 Câmaras')
    .dropdown('Primeira Dignidade (in recto)', [...PRINCIPLE_DROPDOWN_ITEMS], {
      defaultValueIndex: firstDefault,
    })
    .dropdown('Segunda Dignidade (in obliquo — distinta)', [...PRINCIPLE_DROPDOWN_ITEMS], {
      defaultValueIndex: secondDefault,
    })
    .toggle('Inverter Evacuação (AB ↔ BA)', { defaultValue: false });

  const response = await showModalForm(player, form, 'seletor da Figura III');
  if (response === null || response.formValues === undefined) {
    return;
  }

  const firstIdx = readDropdownIndex(response.formValues[0], LULL_LETTERS.length);
  const secondIdx = readDropdownIndex(response.formValues[1], LULL_LETTERS.length);
  const invert = response.formValues[2] === true;

  if (firstIdx === secondIdx) {
    notifyPlayer(player, '§cA Figura III exige duas letras distintas (ex.: B e C).');
    await openAstrolabeMenu(player, ctx);
    return;
  }

  const firstLetter = getLetterAt(firstIdx);
  const secondLetter = getLetterAt(secondIdx);
  const isNaturalReverse = firstIdx > secondIdx;
  const letters: readonly [LullLetter, LullLetter] = invert
    ? [secondLetter, firstLetter]
    : [firstLetter, secondLetter];
  const polarity: EvacuationPolarity = invert
    ? isNaturalReverse
      ? 'forward'
      : 'reverse'
    : isNaturalReverse
      ? 'reverse'
      : 'forward';

  const spell = synthesizeBedrockSpell({
    figure: 'III',
    letters,
    polarity,
  });

  await openSpellPreview(player, ctx, spell, () => openAstrolabeMenu(player, ctx));
}

async function openFigureAMenu(player: Player, ctx: UiSessionContext): Promise<void> {
  const form = new ActionFormData()
    .title('§6Figura A — 9 Dignidades')
    .body('§7Selecione uma das nove Dignidades Absolutas primordiais (B–K):');

  for (const entry of LULL_ALPHABET) {
    form.button(
      `§6${entry.letter} §f— ${entry.principlePt} §7(${entry.principleLatin})`,
      UI_ICONS.crystal,
    );
  }
  form.button('§7Voltar ao Astrolábio', UI_ICONS.astrolabe);

  const response = await showActionForm(player, form, 'menu da Figura A');
  if (response === null || response.selection === undefined) return;

  if (response.selection === LULL_ALPHABET.length) {
    await openAstrolabeMenu(player, ctx);
    return;
  }

  const entry = LULL_ALPHABET[response.selection];
  if (!entry) {
    await openAstrolabeMenu(player, ctx);
    return;
  }

  const spell = synthesizeBedrockSpell({
    figure: 'A',
    letters: [entry.letter],
    polarity: 'forward',
  });

  await openSpellPreview(player, ctx, spell, () => openFigureAMenu(player, ctx));
}

async function openDirectCodeInput(player: Player, ctx: UiSessionContext): Promise<void> {
  const active = getActiveSpell(ctx);
  const form = new ModalFormData()
    .title('§6Entrada Direta por Código')
    .textField('Código da Câmara (B–K, sem J)', 'Ex.: HBC, EEF, BCD, EEE, BC-', {
      defaultValue: active.chamberCode,
    });

  const response = await showModalForm(player, form, 'entrada direta por código');
  if (response === null || response.formValues === undefined) return;

  const rawCode = response.formValues[0];
  if (typeof rawCode !== 'string' || rawCode.trim().length === 0) {
    notifyPlayer(player, '§cInforme um código válido (ex.: HBC, EEF, BCD, EEE).');
    await openAstrolabeMenu(player, ctx);
    return;
  }

  const parsed = parseSpellCode(rawCode);
  if (parsed === null) {
    notifyPlayer(
      player,
      `§cCódigo inválido: "${rawCode.trim()}". Use letras B, C, D, E, F, G, H, I, K.`,
    );
    await openAstrolabeMenu(player, ctx);
    return;
  }

  await openSpellPreview(player, ctx, parsed, () => openAstrolabeMenu(player, ctx));
}

async function openFigureTMenu(player: Player, ctx: UiSessionContext): Promise<void> {
  const form = new ActionFormData()
    .title('§6Figura T — 9 Princípios Relativos')
    .body('§7Os 3 Triângulos Reais entrelaçados (BCD, EFG, HIK):');

  const tSpells = LULL_LETTERS.map((l) => getSpellById(`T:${l}`));
  for (const spell of tSpells) {
    if (!spell) continue;
    form.button(`§b[${spell.chamberCode}] ${spell.ptName}\n§7${spell.latinName}`, UI_ICONS.lens);
  }
  form.button('§7Voltar', UI_ICONS.astrolabe);

  const response = await showActionForm(player, form, 'Figura T');
  if (response === null || response.selection === undefined) return;
  if (response.selection === tSpells.length) {
    await openAstrolabeMenu(player, ctx);
    return;
  }
  const chosen = tSpells[response.selection] ?? null;
  if (chosen) {
    await openSpellPreview(player, ctx, chosen, () => openFigureTMenu(player, ctx));
  }
}

async function openArborBrowserMenu(player: Player, ctx: UiSessionContext): Promise<void> {
  const form = new ActionFormData()
    .title('§6Arbor Scientiae — 16 Árvores')
    .body('§7Selecione uma das 16 Árvores da Ciência de Raimundo Lúlio:');

  for (const arbor of ARBOR_SCIENTIAE_16) {
    form.button(`§a${arbor.ptName}\n§7${arbor.latinName}`, UI_ICONS.codex);
  }
  form.button('§7Voltar', UI_ICONS.astrolabe);

  const response = await showActionForm(player, form, 'Arbor Scientiae');
  if (response === null || response.selection === undefined) return;
  if (response.selection === ARBOR_SCIENTIAE_16.length) {
    await openAstrolabeMenu(player, ctx);
    return;
  }
  const arbor = ARBOR_SCIENTIAE_16[response.selection];
  if (!arbor) return;

  const matches = getAllSpells()
    .filter((s) => s.arborId === arbor.id)
    .slice(0, 24);
  const sub = new ActionFormData()
    .title(`§6${arbor.ptName}`)
    .body(`§7${arbor.latinName}\n§f${arbor.minecraftDomainPt}`);
  for (const sp of matches) {
    sub.button(`§e[${sp.chamberCode}] ${sp.ptName}\n§7${sp.arborPart}`, UI_ICONS.wand);
  }
  sub.button('§7Voltar', UI_ICONS.codex);

  const subResp = await showActionForm(player, sub, arbor.ptName);
  if (subResp === null || subResp.selection === undefined) return;
  if (subResp.selection === matches.length) {
    await openArborBrowserMenu(player, ctx);
    return;
  }
  const chosen = matches[subResp.selection];
  if (chosen) {
    await openSpellPreview(player, ctx, chosen, () => openArborBrowserMenu(player, ctx));
  }
}

export async function openAstrolabeMenu(player: Player, ctx: UiSessionContext): Promise<void> {
  const active = getActiveSpell(ctx);
  const bodyLines: string[] = [
    '§6§lCâmara Alinhada no Cajado (v3.0 · 819 Feitiços)',
    `§e[${active.chamberCode}] §f${active.ptName} §7(${active.kircherNotation})`,
    `§7${formatFigureCategory(active)} · Figura T: §b${active.scholasticStudy.figureTTriangleCode}`,
    `§7§o${getAlphabetEntry(active.letters[0] ?? 'B').principlePt} · ${active.element}`,
  ];

  if (active.synergyTitle !== null) {
    bodyLines.push(`§6★ Sinergia Magna: §e${active.synergyTitle}`);
  }

  const form = new ActionFormData()
    .title('§6Astrolábio Luliano')
    .body(bodyLines.join('\n'))
    .button('§6Girar Discos Concêntricos\n§7Quarta Figura / 729 Ábacos', UI_ICONS.astrolabe)
    .button('§bFigura III — 72 Câmaras\n§7Evacuação Direta & Inversa', UI_ICONS.lens)
    .button('§3Figura T — 9 Relativos\n§7BCD · EFG · HIK', UI_ICONS.lens)
    .button('§eFigura A — 9 Dignidades\n§7Princípios Primordiais (B–K)', UI_ICONS.crystal)
    .button('§2Arbor Scientiae\n§716 Árvores da Ciência', UI_ICONS.codex)
    .button('§aSlots Rápidos\n§7Arca Combinatoria (1–8)', UI_ICONS.wand)
    .button('§dEntrada Direta por Código\n§7HBC, EEF, TB, BC-', UI_ICONS.lens)
    .button('§6Abrir Grimório\n§7Tabula Generalis (819)', UI_ICONS.codex)
    .button('§7Configurações\n§7Regula Artis', UI_ICONS.regula);

  const response = await showActionForm(player, form, 'menu do Astrolábio Luliano');
  if (response === null || response.selection === undefined) return;

  switch (response.selection) {
    case 0:
      await openFigureIVDisks(player, ctx);
      return;
    case 1:
      await openFigureIIIMenu(player, ctx);
      return;
    case 2:
      await openFigureTMenu(player, ctx);
      return;
    case 3:
      await openFigureAMenu(player, ctx);
      return;
    case 4:
      await openArborBrowserMenu(player, ctx);
      return;
    case 5:
      await openQuickCastMenu(player, ctx);
      return;
    case 6:
      await openDirectCodeInput(player, ctx);
      return;
    case 7:
      await openGrimoireMenu(player, ctx);
      return;
    case 8:
      await openConfigMenu(player, ctx);
      return;
    default:
      return;
  }
}
