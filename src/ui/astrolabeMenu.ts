import type { Player } from '@minecraft/server';
import {
  ActionFormData,
  type ActionFormResponse,
  FormCancelationReason,
  ModalFormData,
  type ModalFormResponse,
} from '@minecraft/server-ui';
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
  getDefaultSpell,
  getSpellById,
  invertSpellPolarity,
  parseSpellCode,
  synthesizeBedrockSpell,
} from '../engine/combinatorialEngine.js';
import { isBitSet, MAX_QUICK_SLOTS } from '../persistence/grimoireStorage.js';
import { openGrimoireMenu } from './grimoireMenu.js';
import { openQuickCastMenu } from './quickCastMenu.js';
import type { UiSessionContext } from './uiCallbacks.js';

const ICON_ASTROLABE = 'textures/items/lullian_astrolabe';
const ICON_CODEX = 'textures/items/kircher_codex';
const ICON_WAND = 'textures/items/focus_wand';
const ICON_LENS = 'textures/items/epistemic_lens';
const ICON_CRYSTAL = 'textures/items/quintessence_crystal';

const READING_MODE_OPTIONS: readonly {
  readonly value: KircherReadingMode;
  readonly label: string;
}[] = [
  { value: 'perpendiculariter', label: 'Perpendicular (perpendiculariter)' },
  { value: 'transversim', label: 'Transversal (transversim)' },
  { value: 'diagonios', label: 'Diagonal (diagonios)' },
];

const PRINCIPLE_DROPDOWN_ITEMS: readonly string[] = LULL_ALPHABET.map(
  (entry) => `${entry.letter} — ${entry.principlePt} (${entry.principleLatin})`,
);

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

function formatFigureCategory(spell: BedrockSpellSpec): string {
  if (spell.figure === 'A') return 'Figura A (Dignidade Primordial)';
  if (spell.figure === 'III') {
    return spell.polarity === 'reverse'
      ? 'Figura III (Câmara Binária · Inversa)'
      : 'Figura III (Câmara Binária · Direta)';
  }
  const resonanceLabel =
    spell.resonance === 'triplicatio'
      ? 'Triplicatio'
      : spell.resonance === 'duplicatio'
        ? 'Duplicatio'
        : 'Simplex';
  return `Figura IV / Ábaco (${resonanceLabel})`;
}

function formatReadingModeLabel(mode: KircherReadingMode): string {
  const match = READING_MODE_OPTIONS.find((item) => item.value === mode);
  return match?.label ?? 'Perpendicular (perpendiculariter)';
}

function readDropdownIndex(value: boolean | number | string | undefined, max: number): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value >= max) {
    return 0;
  }
  return value;
}

function getLetterAt(index: number): LullLetter {
  return LULL_LETTERS[index] ?? 'B';
}

function getActiveSpell(ctx: UiSessionContext): BedrockSpellSpec {
  return getSpellById(ctx.grimoire.activeSpellId) ?? getDefaultSpell();
}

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
        ? `§6${i + 1}. §f[${existingSpell.chamberCode}] ${existingSpell.ptName.slice(0, 26)}`
        : `§7${i + 1}. [Slot Vazio]`;
    form.button(slotLabel, existingSpell !== null ? ICON_WAND : ICON_ASTROLABE);
  }
  form.button('§7Voltar', ICON_CODEX);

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
      `§aSlot rápido §e${response.selection + 1}§a gravado com §6${spell.chamberCode}§a (${spell.kircherNotation}).`,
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
  const mediumLetter = spell.letters[1] ?? outerLetter;
  const innerLetter = spell.letters[2] ?? mediumLetter;

  const outerEntry = getAlphabetEntry(outerLetter);
  const mediumEntry = getAlphabetEntry(mediumLetter);
  const innerEntry = getAlphabetEntry(innerLetter);
  const deliverySummary =
    spell.figure === 'A' ? getAlphabetEntry('I').deliverySummary : mediumEntry.deliverySummary;
  const targetSummary = spell.figure === 'A' ? outerEntry.targetSummary : innerEntry.targetSummary;

  const epizeucticon = getEpizeucticon(outerLetter);
  const isFavorite = ctx.grimoire.favorites.includes(spell.ordinalIndex);
  const isDiscovered = isBitSet(ctx.grimoire.discovered, spell.ordinalIndex);
  const cooldownSeconds = (spell.cooldownTicks / 20).toFixed(1);
  const polarityLabel = spell.polarity === 'reverse' ? 'Inversa (BA / −)' : 'Direta (AB / +)';

  const bodyLines: string[] = [
    `§6§l${spell.ptName}`,
    `§7${spell.latinName}`,
    '',
    `§eCódigo: §f${spell.id}  §7|  §eKircher: §b${spell.kircherNotation}`,
    `§eCategoria: §f${formatFigureCategory(spell)}`,
    `§ePolaridade: §f${polarityLabel}  §7|  §eLeitura: §f${formatReadingModeLabel(spell.readingMode)}`,
    `§eEstado: ${isDiscovered ? '§a✦ Descoberto' : '§7☆ Não descoberto'}  §7|  ${isFavorite ? '§e★ Favorito' : '§7☆ Comum'}`,
  ];

  if (spell.synergyTitle !== null) {
    bodyLines.push(`§6§l★ Sinergia Hermética Magna: §e${spell.synergyTitle}`);
  }

  bodyLines.push(
    '',
    `§eProposição (Latim): §o§f"${spell.propositionLatin}"`,
    `§eProposição (PT): §f"${spell.propositionPt}"`,
    '',
    `§bOperação (${spell.domainOp}): §f${outerEntry.domainSummary}`,
    `§bEntrega (${spell.delivery}): §f${deliverySummary}`,
    `§bConsequência (${spell.targetMod}): §f${targetSummary}`,
    '',
    `§eCusto de Foco: §b${spell.focusCost} §7(Atual: ${Math.floor(ctx.currentFocus)})`,
    `§eCooldown: §f${cooldownSeconds}s  §7|  §ePotência: §f${spell.power}  §7|  §eRaio: §f${spell.radius}m  §7|  §eAlcance: §f${spell.range}m`,
    `§dEpizeucticon → Próximo Ábaco: §f${epizeucticon.nextAbacusLetter} §7(${epizeucticon.latinFormula})`,
  );

  const form = new ActionFormData()
    .title(`§6Câmara ${spell.chamberCode}`)
    .body(bodyLines.join('\n'))
    .button('§aConjurar Agora', ICON_WAND)
    .button('§bEquipar no Cajado', ICON_WAND)
    .button('§6Gravar em Slot Rápido', ICON_ASTROLABE)
    .button(isFavorite ? '§eDesfavoritar' : '§7Favoritar', ICON_CRYSTAL)
    .button('§dInverter Evacuação', ICON_LENS)
    .button('§7Voltar', ICON_CODEX);

  const response = await showActionForm(player, form, `prévia da câmara ${spell.chamberCode}`);
  if (response === null || response.selection === undefined) {
    return;
  }

  switch (response.selection) {
    case 0: {
      ctx.onCastSpell(spell);
      return;
    }
    case 1: {
      ctx.onEquipSpell(spell);
      notifyPlayer(
        player,
        `§bFeitiço equipado no cajado: §e${spell.chamberCode} §7(${spell.kircherNotation})`,
      );
      return;
    }
    case 2: {
      await openQuickSlotPicker(player, ctx, spell, onBack);
      return;
    }
    case 3: {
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
    case 4: {
      const inverted = invertSpellPolarity(spell);
      notifyPlayer(player, `§dEvacuação invertida: §f${spell.id} §7→ §e${inverted.id}`);
      await openSpellPreview(player, ctx, inverted, onBack);
      return;
    }
    case 5: {
      if (onBack !== undefined) {
        await onBack();
      } else {
        await openAstrolabeMenu(player, ctx);
      }
      return;
    }
    default: {
      return;
    }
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
    .dropdown('Anel Externo (Operação de Domínio)', [...PRINCIPLE_DROPDOWN_ITEMS], {
      defaultValueIndex: outerDefault,
    })
    .dropdown('Anel Médio (Topologia de Entrega)', [...PRINCIPLE_DROPDOWN_ITEMS], {
      defaultValueIndex: medDefault,
    })
    .dropdown('Anel Interno (Consequência no Alvo)', [...PRINCIPLE_DROPDOWN_ITEMS], {
      defaultValueIndex: innerDefault,
    })
    .toggle('Inverter Evacuação (Polaridade Reversa)', {
      defaultValue: active.polarity === 'reverse',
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
  const polarity: EvacuationPolarity = invertPolarity ? 'reverse' : 'forward';

  const spell = synthesizeBedrockSpell({
    figure: 'IV',
    letters: [outerLetter, mediumLetter, innerLetter],
    polarity,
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
    .title('§6Figura III — Câmaras Binárias')
    .dropdown('Primeira Dignidade (A)', [...PRINCIPLE_DROPDOWN_ITEMS], {
      defaultValueIndex: firstDefault,
    })
    .dropdown('Segunda Dignidade (B — distinta de A)', [...PRINCIPLE_DROPDOWN_ITEMS], {
      defaultValueIndex: secondDefault,
    })
    .toggle('Inverter Evacuação (AB ↔ BA)', {
      defaultValue: false,
    });

  const response = await showModalForm(player, form, 'seletor da Figura III');
  if (response === null || response.formValues === undefined) {
    return;
  }

  const firstIdx = readDropdownIndex(response.formValues[0], LULL_LETTERS.length);
  const secondIdx = readDropdownIndex(response.formValues[1], LULL_LETTERS.length);
  const invert = response.formValues[2] === true;

  if (firstIdx === secondIdx) {
    notifyPlayer(
      player,
      '§cA Figura III exige duas letras distintas (ex.: B e C). Escolha princípios diferentes.',
    );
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
      ICON_CRYSTAL,
    );
  }
  form.button('§7Voltar ao Astrolábio', ICON_ASTROLABE);

  const response = await showActionForm(player, form, 'menu da Figura A');
  if (response === null || response.selection === undefined) {
    return;
  }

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
    .textField('Código da Câmara (B–K, sem J)', 'Ex.: BCD, EEE, BC-, III:CB:R, A:B', {
      defaultValue: active.chamberCode,
    });

  const response = await showModalForm(player, form, 'entrada direta por código');
  if (response === null || response.formValues === undefined) {
    return;
  }

  const rawCode = response.formValues[0];
  if (typeof rawCode !== 'string' || rawCode.trim().length === 0) {
    notifyPlayer(player, '§cInforme um código válido (ex.: BCD, EEE, BC-, III:CB:R).');
    await openAstrolabeMenu(player, ctx);
    return;
  }

  const parsed = parseSpellCode(rawCode);
  if (parsed === null) {
    notifyPlayer(
      player,
      `§cCódigo inválido: "${rawCode.trim()}". Use letras B, C, D, E, F, G, H, I, K (ex.: BCD, EEE, BC-, III:CB:R).`,
    );
    await openAstrolabeMenu(player, ctx);
    return;
  }

  await openSpellPreview(player, ctx, parsed, () => openAstrolabeMenu(player, ctx));
}

export async function openAstrolabeMenu(player: Player, ctx: UiSessionContext): Promise<void> {
  const active = getActiveSpell(ctx);
  const bodyLines: string[] = [
    '§6§lCâmara Alinhada no Cajado',
    `§eCódigo: §f${active.chamberCode} §7(${active.id})  §eKircher: §b${active.kircherNotation}`,
    `§f${active.ptName}`,
    `§7§o${active.latinName}`,
    `§eCusto: §b${active.focusCost} Foco §7(Atual: ${Math.floor(ctx.currentFocus)})  §7|  §eCategoria: §f${formatFigureCategory(active)}`,
  ];

  if (active.synergyTitle !== null) {
    bodyLines.push(`§6★ Sinergia Magna: §e${active.synergyTitle}`);
  }

  const form = new ActionFormData()
    .title('§6Astrolábio Luliano')
    .body(bodyLines.join('\n'))
    .button('§6Girar Discos Concêntricos\n§7Quarta Figura / 729 Ábacos', ICON_ASTROLABE)
    .button('§bFigura III — 36 Câmaras\n§7Evacuação Direta/Inversa (AB/BA)', ICON_LENS)
    .button('§eFigura A — 9 Dignidades\n§7Princípios Primordiais (B–K)', ICON_CRYSTAL)
    .button('§aSlots Rápidos\n§7Arca Combinatoria (1–8)', ICON_WAND)
    .button('§dEntrada Direta por Código\n§7BCD, EEE, BC-, III:CB:R', ICON_LENS)
    .button('§6Abrir Grimório\n§7Tabula Generalis', ICON_CODEX);

  const response = await showActionForm(player, form, 'menu do Astrolábio Luliano');
  if (response === null || response.selection === undefined) {
    return;
  }

  switch (response.selection) {
    case 0: {
      await openFigureIVDisks(player, ctx);
      return;
    }
    case 1: {
      await openFigureIIIMenu(player, ctx);
      return;
    }
    case 2: {
      await openFigureAMenu(player, ctx);
      return;
    }
    case 3: {
      await openQuickCastMenu(player, ctx);
      return;
    }
    case 4: {
      await openDirectCodeInput(player, ctx);
      return;
    }
    case 5: {
      await openGrimoireMenu(player, ctx);
      return;
    }
    default: {
      return;
    }
  }
}
