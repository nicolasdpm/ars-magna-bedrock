import { getAlphabetEntry, getSharedFigureTTriangle } from './lullianCanon.js';
import type {
  AutomationTierSpec,
  KircherAlphabetEntry,
  KircherEpizeucticon,
  KircherQuestionEntry,
  LullLetter,
  VirtueViceCell,
} from './types.js';

export const KIRCHER_ALPHABET: readonly KircherAlphabetEntry[] = [
  {
    lullLetter: 'B',
    kircherSymbol: 'B',
    relativeSymbol: '=',
    kircherSubject: 'Deus',
    kircherScience: 'Theologia',
    activeVerbLatin: 'B. agit Bonum',
    epilogismAction: 'generatio_construct',
    relativeOperator: 'differentia_split',
  },
  {
    lullLetter: 'C',
    kircherSymbol: 'M',
    relativeSymbol: '≈',
    kircherSubject: 'Angelus',
    kircherScience: 'Jurisprudentia',
    activeVerbLatin: 'M. augmentum procurare',
    epilogismAction: 'accretio_expand',
    relativeOperator: 'concordantia_tether',
  },
  {
    lullLetter: 'D',
    kircherSymbol: 'D',
    relativeSymbol: '≠',
    kircherSubject: 'Coelum',
    kircherScience: 'Ethica',
    activeVerbLatin: 'D. conservare et perseverare',
    epilogismAction: 'decretio_compress',
    relativeOperator: 'contrarietas_repel',
  },
  {
    lullLetter: 'E',
    kircherSymbol: 'P',
    relativeSymbol: 'α',
    kircherSubject: 'Elementa',
    kircherScience: 'Dialectica',
    activeVerbLatin: 'P. corroborare',
    epilogismAction: 'latio_recta_sursum',
    relativeOperator: 'principium_ignite',
  },
  {
    lullLetter: 'F',
    kircherSymbol: 'S',
    relativeSymbol: 'M',
    kircherSubject: 'Homo',
    kircherScience: 'Rhetorica',
    activeVerbLatin: 'S. lumen ad manifestandum',
    epilogismAction: 'alteratio_transmute',
    relativeOperator: 'medium_refract',
  },
  {
    lullLetter: 'G',
    kircherSymbol: 'Vo.',
    relativeSymbol: 'ω',
    kircherSubject: 'Bruta',
    kircherScience: 'Physica',
    activeVerbLatin: 'Vo. appetitus ad finem',
    epilogismAction: 'latio_recta_deorsum',
    relativeOperator: 'finis_detonate',
  },
  {
    lullLetter: 'H',
    kircherSymbol: 'Vi.',
    relativeSymbol: 'Maj.',
    kircherSubject: 'Vegetabilia',
    kircherScience: 'Medicina',
    activeVerbLatin: 'Vi. unire et fortificare',
    epilogismAction: 'corruptio_dissolve',
    relativeOperator: 'maioritas_amplify',
  },
  {
    lullLetter: 'I',
    kircherSymbol: 'Ve.',
    relativeSymbol: 'Ae.',
    kircherSubject: 'Mineralia',
    kircherScience: 'Mathesis',
    activeVerbLatin: 'Ve. clarificare per aequalitatem',
    epilogismAction: 'latio_circularis_orbit',
    relativeOperator: 'aequalitas_mirror',
  },
  {
    lullLetter: 'K',
    kircherSymbol: 'G',
    relativeSymbol: 'Min.',
    kircherSubject: 'Praedicamenta',
    kircherScience: 'Jus Canonicum',
    activeVerbLatin: 'G. delectare et quiescere',
    epilogismAction: 'latio_mixta_helix',
    relativeOperator: 'minoritas_siphon',
  },
];

export const KIRCHER_EPIZEUCTICA: readonly KircherEpizeucticon[] = [
  {
    index: 1,
    anchorLetter: 'B',
    kircherSymbol: 'B',
    nextAbacusLetter: 'C',
    latinFormula: 'Per B iungitur ad M (C).',
    chainRulePt: 'Encadeie com um feitiço iniciado por C em até 8s (-35% Foco, +25% Potência).',
  },
  {
    index: 2,
    anchorLetter: 'C',
    kircherSymbol: 'M',
    nextAbacusLetter: 'D',
    latinFormula: 'Per M iungitur ad D.',
    chainRulePt: 'Encadeie com um feitiço iniciado por D em até 8s (-35% Foco, +25% Potência).',
  },
  {
    index: 3,
    anchorLetter: 'D',
    kircherSymbol: 'D',
    nextAbacusLetter: 'E',
    latinFormula: 'Per D iungitur ad P (E).',
    chainRulePt: 'Encadeie com um feitiço iniciado por E em até 8s (-35% Foco, +25% Potência).',
  },
  {
    index: 4,
    anchorLetter: 'E',
    kircherSymbol: 'P',
    nextAbacusLetter: 'F',
    latinFormula: 'Per P iungitur ad S (F).',
    chainRulePt: 'Encadeie com um feitiço iniciado por F em até 8s (-35% Foco, +25% Potência).',
  },
  {
    index: 5,
    anchorLetter: 'F',
    kircherSymbol: 'S',
    nextAbacusLetter: 'G',
    latinFormula: 'Per S iungitur ad Vo. (G).',
    chainRulePt: 'Encadeie com um feitiço iniciado por G em até 8s (-35% Foco, +25% Potência).',
  },
  {
    index: 6,
    anchorLetter: 'G',
    kircherSymbol: 'Vo.',
    nextAbacusLetter: 'H',
    latinFormula: 'Per Vo. iungitur ad Vi. (H).',
    chainRulePt: 'Encadeie com um feitiço iniciado por H em até 8s (-35% Foco, +25% Potência).',
  },
  {
    index: 7,
    anchorLetter: 'H',
    kircherSymbol: 'Vi.',
    nextAbacusLetter: 'I',
    latinFormula: 'Per Vi. iungitur ad Ve. (I).',
    chainRulePt: 'Encadeie com um feitiço iniciado por I em até 8s (-35% Foco, +25% Potência).',
  },
  {
    index: 8,
    anchorLetter: 'I',
    kircherSymbol: 'Ve.',
    nextAbacusLetter: 'K',
    latinFormula: 'Per Ve. iungitur ad G (K).',
    chainRulePt: 'Encadeie com um feitiço iniciado por K em até 8s (-35% Foco, +25% Potência).',
  },
  {
    index: 9,
    anchorLetter: 'K',
    kircherSymbol: 'G',
    nextAbacusLetter: 'B',
    latinFormula: 'Per G iungitur ad B.',
    chainRulePt: 'Encadeie com um feitiço iniciado por B em até 8s (-35% Foco, +25% Potência).',
  },
];

export const KIRCHER_QUESTIONS: readonly KircherQuestionEntry[] = [
  {
    order: 1,
    letter: 'B',
    latin: 'Utrum?',
    portuguese: 'Se é?',
    perceptionLayer: 'Existência',
    description: 'Confirma a presença e o identificador técnico real do alvo.',
  },
  {
    order: 2,
    letter: 'C',
    latin: 'Quid?',
    portuguese: 'Que é?',
    perceptionLayer: 'Essência',
    description: 'Revela espécie, família ontológica ou natureza do bloco.',
  },
  {
    order: 3,
    letter: 'D',
    latin: 'De quo?',
    portuguese: 'De quê?',
    perceptionLayer: 'Matéria',
    description: 'Expõe composição material, estados e equipamentos.',
  },
  {
    order: 4,
    letter: 'E',
    latin: 'Quare?',
    portuguese: 'Por quê?',
    perceptionLayer: 'Causa',
    description: 'Distingue agressividade, função ecológica e causa final.',
  },
  {
    order: 5,
    letter: 'F',
    latin: 'Quantum?',
    portuguese: 'Quanto?',
    perceptionLayer: 'Quantidade',
    description: 'Mede vida atual/máxima, distância e magnitude.',
  },
  {
    order: 6,
    letter: 'G',
    latin: 'Quale?',
    portuguese: 'Qual?',
    perceptionLayer: 'Qualidade Moral',
    description: 'Aponta Virtude/Vício e o multiplicador da Matriz 9×9.',
  },
  {
    order: 7,
    letter: 'H',
    latin: 'Quando?',
    portuguese: 'Quando?',
    perceptionLayer: 'Tempo',
    description: 'Mostra efeitos temporais ativos ou estágio de maturação.',
  },
  {
    order: 8,
    letter: 'I',
    latin: 'Ubi?',
    portuguese: 'Onde?',
    perceptionLayer: 'Lugar',
    description: 'Exibe coordenadas exatas, dimensão e minérios adjacentes.',
  },
  {
    order: 9,
    letter: 'K',
    latin: 'Quomodo / Cum quo?',
    portuguese: 'Como e Com quê?',
    perceptionLayer: 'Silogismo & Alquimia',
    description: 'Recomenda a câmara exata para contra-silogismo ou transmutação.',
  },
];

export const AUTOMATION_TIERS: readonly AutomationTierSpec[] = [
  {
    tier: 'manual_disks',
    minDiscovered: 0,
    title: 'Discos Manuais (Figura IV)',
    latinSource: 'Ars Brevis',
    focusCostMultiplier: 1.0,
    focusRegenPerSecond: 6.5,
    quickSlotsUnlocked: 8,
    description: 'Rotação direta dos anéis de Raimundo Lúlio.',
  },
  {
    tier: 'tabula_combinatoria',
    minDiscovered: 15,
    title: 'Tabula Combinatoria I–II',
    latinSource: 'Ars Magna Sciendi, Tomo I',
    focusCostMultiplier: 0.9,
    focusRegenPerSecond: 7.5,
    quickSlotsUnlocked: 8,
    description: 'Destaca o Termo Médio e reduz o custo de Foco em 10%.',
  },
  {
    tier: 'abacus_kircherianus',
    minDiscovered: 50,
    title: 'Abacus Polysophus',
    latinSource: 'Ars Magna Sciendi, Cap. VI–VII',
    focusCostMultiplier: 0.8,
    focusRegenPerSecond: 8.8,
    quickSlotsUnlocked: 8,
    description: 'Colunas móveis sincronizadas: -20% custo de Foco.',
  },
  {
    tier: 'arca_combinatoria',
    minDiscovered: 120,
    title: 'Arca Combinatoria',
    latinSource: 'Ars Magna Sciendi, Tomo II',
    focusCostMultiplier: 0.7,
    focusRegenPerSecond: 10.5,
    quickSlotsUnlocked: 8,
    description: 'Automação suprema de Kircher: -30% custo de Foco e máxima fluência.',
  },
];

const KIRCHER_BY_LETTER = new Map<LullLetter, KircherAlphabetEntry>(
  KIRCHER_ALPHABET.map((entry) => [entry.lullLetter, entry]),
);

const EPIZEUCTICON_BY_LETTER = new Map<LullLetter, KircherEpizeucticon>(
  KIRCHER_EPIZEUCTICA.map((entry) => [entry.anchorLetter, entry]),
);

export function getKircherEntry(letter: LullLetter): KircherAlphabetEntry {
  const found = KIRCHER_BY_LETTER.get(letter);
  if (!found) {
    throw new Error(`Invalid Kircher letter: ${letter}`);
  }
  return found;
}

export function getEpizeucticon(letter: LullLetter): KircherEpizeucticon {
  const found = EPIZEUCTICON_BY_LETTER.get(letter);
  if (!found) {
    throw new Error(`Invalid Epizeucticon anchor: ${letter}`);
  }
  return found;
}

export function getAutomationTierForCount(discoveredCount: number): AutomationTierSpec {
  const safeCount = Math.max(0, discoveredCount);
  let active = AUTOMATION_TIERS[0];
  if (!active) {
    throw new Error('AUTOMATION_TIERS must not be empty');
  }
  for (const tier of AUTOMATION_TIERS) {
    if (safeCount >= tier.minDiscovered) {
      active = tier;
    }
  }
  return active;
}

const DIALECTIC_EFFECT_NAMES = [
  'Aniquilação Dialética',
  'Concordância Magnânima',
  'Resistência Categórica',
  'Subjugação por Prioridade',
  'Mediação Epistêmica',
  'Conversão Teleológica',
  'Juízo de Maioridade',
  'Retificação pela Igualdade',
  'Refutação por Minoridade',
] as const;

export function getVirtueViceCell(
  viceLetter: LullLetter,
  virtueLetter: LullLetter,
): VirtueViceCell {
  const viceEntry = getAlphabetEntry(viceLetter);
  const virtueEntry = getAlphabetEntry(virtueLetter);
  const isDirectOpposition = viceLetter === virtueLetter;
  const sharedTriangle = getSharedFigureTTriangle(viceLetter, virtueLetter);
  const distance = Math.abs(viceEntry.index - virtueEntry.index);

  let damageMultiplier: number;
  if (isDirectOpposition) {
    damageMultiplier = 1.75;
  } else if (sharedTriangle !== null) {
    damageMultiplier = 1.4;
  } else {
    damageMultiplier = Number((1.15 + (distance % 5) * 0.05).toFixed(2));
  }

  const effectName = DIALECTIC_EFFECT_NAMES[virtueEntry.index] ?? 'Equilíbrio Dialético';
  const counterChamberCode = isDirectOpposition
    ? `${viceLetter}${virtueLetter}${viceLetter}`
    : `${virtueLetter}${viceLetter}`;

  return {
    cellKey: `${viceLetter}_vs_${virtueLetter}`,
    viceLetter,
    virtueLetter,
    viceName: `${viceEntry.vicePt} [${viceEntry.viceLatin}]`,
    virtueName: `${virtueEntry.virtuePt} [${virtueEntry.virtueLatin}]`,
    isDirectOpposition,
    damageMultiplier,
    effectName,
    counterChamberCode,
  };
}
