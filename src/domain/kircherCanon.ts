import { getAlphabetEntry, getSharedFigureTTriangle } from './lullianCanon.js';
import type {
  AutomationTierSpec,
  KircherAlphabetEntry,
  KircherEpizeucticon,
  KircherQuestionEntry,
  KircherReducibleTerms,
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

/**
 * 162 Reducible Terms from Athanasius Kircher, Ars Magna Sciendi Tomo I, pp. 372–379.
 * Eliminates tautologies ("Omne bonum est bonum") when combining principles.
 */
export const KIRCHER_REDUCIBLE_TERMS_162: readonly KircherReducibleTerms[] = [
  {
    letter: 'B',
    kircherSymbol: 'B',
    sourceRef: 'AMS I, p. 372',
    natural: [
      'Ente',
      'Ser',
      'Essência',
      'Ação',
      'Uno',
      'Substância',
      'Perfeição',
      'Simplicidade',
      'Comunhão',
    ],
    moral: [
      'Aceitável',
      'Justo',
      'Bem-aventurado',
      'Apetecível',
      'Comunicativo',
      'Digno',
      'Difusivo',
      'Nobre',
      'Belo e Útil',
    ],
  },
  {
    letter: 'C',
    kircherSymbol: 'M',
    sourceRef: 'AMS I, p. 373',
    natural: [
      'Extenso',
      'Amplo',
      'Copioso',
      'Essência',
      'Imenso',
      'Infinito',
      'Capaz',
      'Uno',
      'Substância',
    ],
    moral: [
      'Exuberante',
      'Excelente',
      'Liberal',
      'Magnífico',
      'Multidão',
      'Digno',
      'Opulento',
      'Copioso',
      'Sublime',
    ],
  },
  {
    letter: 'D',
    kircherSymbol: 'D',
    sourceRef: 'AMS I, p. 374',
    natural: [
      'Eterno',
      'Eviterno',
      'Temporal',
      'Sucessivo',
      'Idade',
      'Essência',
      'Existência',
      'Perpétuo',
      'Permanente',
    ],
    moral: [
      'Fidelidade',
      'Constância',
      'Paciência',
      'Perseverança',
      'Esperança',
      'Leis e Decretos',
      'Firmeza',
      'Tempo',
      'Lugar',
    ],
  },
  {
    letter: 'E',
    kircherSymbol: 'P',
    sourceRef: 'AMS I, p. 375',
    natural: [
      'Forças das Coisas',
      'Violência',
      'Simpatia e Antipatia',
      'Ativo',
      'Vigor',
      'Propriedades',
      'Faculdades',
      'Virtude Natural',
      'Lei da Natureza',
    ],
    moral: [
      'Autoridade',
      'Dignidade',
      'Domínio',
      'Principado',
      'Jurisdição',
      'Riqueza',
      'Vigor',
      'Leis',
      'Preceitos',
    ],
  },
  {
    letter: 'F',
    kircherSymbol: 'S',
    sourceRef: 'AMS I, p. 376',
    natural: [
      'Cognição',
      'Inteligência',
      'Intelectual',
      'Racional',
      'Ciência',
      'Perícia',
      'Indústria',
      'Experiência',
      'Artes',
    ],
    moral: [
      'Perito',
      'Ciente',
      'Conforme à Razão',
      'Prudência',
      'Razão',
      'Sagacidade',
      'Estudo',
      'Doutrina',
      'Graus das Artes',
    ],
  },
  {
    letter: 'G',
    kircherSymbol: 'Vo.',
    sourceRef: 'AMS I, p. 377',
    natural: [
      'Apetite Intelectual',
      'Apetite Racional',
      'Apetite Natural',
      'Apetite Sensual',
      'Instinto',
      'Vis Apetitiva',
      'Regulada pelo Intelecto',
      'Apetite do Bem',
      'Inclinações',
    ],
    moral: [
      'Amor',
      'Desejo',
      'Concupiscência',
      'Liberdade',
      'Cobiça',
      'Dileção',
      'Livre-Arbítrio',
      'Benevolência',
      'Leis',
    ],
  },
  {
    letter: 'H',
    kircherSymbol: 'Vi.',
    sourceRef: 'AMS I, p. 377–378',
    natural: [
      'Ativo',
      'Vis Generativa',
      'Potência',
      'Faculdade Nativa',
      'Eficácia',
      'Simpatia e Antipatia',
      'Engenho',
      'Propriedades',
      'Natureza',
    ],
    moral: [
      'Eficaz',
      'Robusto',
      'Generoso',
      'Estudioso',
      'Intenção',
      'Zelo',
      'Glória',
      'Ações Virtuosas',
      'Veemência',
    ],
  },
  {
    letter: 'I',
    kircherSymbol: 'Ve.',
    sourceRef: 'AMS I, p. 378',
    natural: [
      'Ente',
      'Ser',
      'Essência',
      'Conformidade do Intelecto',
      'Adequação',
      'Quididade',
      'Propriedade',
      'Virtudes Naturais',
      'Proporcionado',
    ],
    moral: [
      'Adequação',
      'Conformidade',
      'Conformação',
      'Aprovação',
      'Fé',
      'Lei',
      'Constituição',
      'Decretos',
      'Aprovações',
    ],
  },
  {
    letter: 'K',
    kircherSymbol: 'G',
    sourceRef: 'AMS I, p. 379',
    natural: [
      'Glória Intelectual',
      'Glória Racional',
      'Glória Instintiva',
      'Beatitude',
      'Júbilo',
      'Honra',
      'Majestade Natural',
      'Beleza',
      'Esplendor das Coisas',
    ],
    moral: [
      'Júbilo',
      'Triunfo',
      'Honra',
      'Dignidade',
      'Nobreza',
      'Louvor',
      'Fama',
      'Felicidade',
      'Festivo',
    ],
  },
];

export const KIRCHER_EPIZEUCTICA: readonly KircherEpizeucticon[] = [
  {
    index: 1,
    anchorLetter: 'B',
    kircherSymbol: 'B',
    nextAbacusLetter: 'C',
    latinFormula: 'Per B iungitur ad M (C).',
    chainRulePt: 'Encadeie com um feitiço iniciado por C em até 8s (-35% Mana, +25% Potência).',
  },
  {
    index: 2,
    anchorLetter: 'C',
    kircherSymbol: 'M',
    nextAbacusLetter: 'D',
    latinFormula: 'Per M iungitur ad D.',
    chainRulePt: 'Encadeie com um feitiço iniciado por D em até 8s (-35% Mana, +25% Potência).',
  },
  {
    index: 3,
    anchorLetter: 'D',
    kircherSymbol: 'D',
    nextAbacusLetter: 'E',
    latinFormula: 'Per D iungitur ad P (E).',
    chainRulePt: 'Encadeie com um feitiço iniciado por E em até 8s (-35% Mana, +25% Potência).',
  },
  {
    index: 4,
    anchorLetter: 'E',
    kircherSymbol: 'P',
    nextAbacusLetter: 'F',
    latinFormula: 'Per P iungitur ad S (F).',
    chainRulePt: 'Encadeie com um feitiço iniciado por F em até 8s (-35% Mana, +25% Potência).',
  },
  {
    index: 5,
    anchorLetter: 'F',
    kircherSymbol: 'S',
    nextAbacusLetter: 'G',
    latinFormula: 'Per S iungitur ad Vo. (G).',
    chainRulePt: 'Encadeie com um feitiço iniciado por G em até 8s (-35% Mana, +25% Potência).',
  },
  {
    index: 6,
    anchorLetter: 'G',
    kircherSymbol: 'Vo.',
    nextAbacusLetter: 'H',
    latinFormula: 'Per Vo. iungitur ad Vi. (H).',
    chainRulePt: 'Encadeie com um feitiço iniciado por H em até 8s (-35% Mana, +25% Potência).',
  },
  {
    index: 7,
    anchorLetter: 'H',
    kircherSymbol: 'Vi.',
    nextAbacusLetter: 'I',
    latinFormula: 'Per Vi. iungitur ad Ve. (I).',
    chainRulePt: 'Encadeie com um feitiço iniciado por I em até 8s (-35% Mana, +25% Potência).',
  },
  {
    index: 8,
    anchorLetter: 'I',
    kircherSymbol: 'Ve.',
    nextAbacusLetter: 'K',
    latinFormula: 'Per Ve. iungitur ad G (K).',
    chainRulePt: 'Encadeie com um feitiço iniciado por K em até 8s (-35% Mana, +25% Potência).',
  },
  {
    index: 9,
    anchorLetter: 'K',
    kircherSymbol: 'G',
    nextAbacusLetter: 'B',
    latinFormula: 'Per G iungitur ad B.',
    chainRulePt: 'Encadeie com um feitiço iniciado por B em até 8s (-35% Mana, +25% Potência).',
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
    description: 'Revela espécie, degrau da Escala dos Seres e elemento.',
  },
  {
    order: 3,
    letter: 'D',
    latin: 'De quo?',
    portuguese: 'De quê?',
    perceptionLayer: 'Matéria',
    description: 'Expõe qualidades próprias/apropriadas e estados do bloco.',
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
    maxMana: 100,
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
    maxMana: 125,
    quickSlotsUnlocked: 8,
    description: 'Destaca o Termo Médio, reduz custo em 10% e eleva a Mana Máxima.',
  },
  {
    tier: 'abacus_kircherianus',
    minDiscovered: 50,
    title: 'Abacus Polysophus',
    latinSource: 'Ars Magna Sciendi, Cap. VI–VII',
    focusCostMultiplier: 0.8,
    focusRegenPerSecond: 8.8,
    maxMana: 160,
    quickSlotsUnlocked: 8,
    description: 'Colunas móveis sincronizadas: -20% custo e reserva ampliada.',
  },
  {
    tier: 'arca_combinatoria',
    minDiscovered: 120,
    title: 'Arca Combinatoria',
    latinSource: 'Ars Magna Sciendi, Tomo II',
    focusCostMultiplier: 0.7,
    focusRegenPerSecond: 10.5,
    maxMana: 200,
    quickSlotsUnlocked: 8,
    description: 'Automação suprema de Kircher: -30% custo e máxima capacidade.',
  },
];

const KIRCHER_BY_LETTER = new Map<LullLetter, KircherAlphabetEntry>(
  KIRCHER_ALPHABET.map((entry) => [entry.lullLetter, entry]),
);

const REDUCIBLE_BY_LETTER = new Map<LullLetter, KircherReducibleTerms>(
  KIRCHER_REDUCIBLE_TERMS_162.map((entry) => [entry.letter, entry]),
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

export function getReducibleTerms(letter: LullLetter): KircherReducibleTerms {
  const found = REDUCIBLE_BY_LETTER.get(letter);
  if (!found) {
    throw new Error(`Invalid reducible terms letter: ${letter}`);
  }
  return found;
}

export function getReducibleTermPair(
  letter: LullLetter,
  slotIndex: number,
): { readonly natural: string; readonly moral: string; readonly sourceRef: string } {
  const terms = getReducibleTerms(letter);
  const idx = Math.abs(Math.floor(slotIndex)) % 9;
  return {
    natural: terms.natural[idx] ?? terms.natural[0] ?? 'Ente',
    moral: terms.moral[idx] ?? terms.moral[0] ?? 'Digno',
    sourceRef: terms.sourceRef,
  };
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
