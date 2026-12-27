import type { LullLetter } from './types.js';

/**
 * Kircher's Cista Mathematica & 8 Paradoxa (AMS II, pp. 480–481),
 * 9 Mnemonic Hieroglyphs (AMS II, pp. 478–479), and Scientia Puncti (AMS I, pp. 236–245).
 */
export interface CistaParadoxSpec {
  readonly id:
    | 'polygraphia'
    | 'steganographia'
    | 'physiognomicum'
    | 'nova_musurgia'
    | 'arca_mathematica'
    | 'rhetoricum'
    | 'poeticum'
    | 'chymico_medicum';
  readonly index: number;
  readonly latinTitle: string;
  readonly ptTitle: string;
  readonly minDiscovered: number;
  readonly passiveBenefitPt: string;
  readonly sourceRef: string;
}

export const CISTA_PARADOXA_8: readonly CistaParadoxSpec[] = [
  {
    id: 'polygraphia',
    index: 0,
    latinTitle: 'Polygraphia Nova',
    ptTitle: 'Poligrafia Nova',
    minDiscovered: 9,
    passiveBenefitPt: 'Desbloqueia a busca rápida por notação de Kircher e Lúlio no Códice.',
    sourceRef: 'AMS II, p. 480',
  },
  {
    id: 'steganographia',
    index: 1,
    latinTitle: 'Steganographia Universalis',
    ptTitle: 'Esteganografia Universal',
    minDiscovered: 27,
    passiveBenefitPt: 'Estende o tempo de sigilo e invisibilidade tática de feitiços de F/C.',
    sourceRef: 'AMS II, p. 480',
  },
  {
    id: 'physiognomicum',
    index: 2,
    latinTitle: 'Arcanum Physiognomicum',
    ptTitle: 'Arcano Fisionômico',
    minDiscovered: 54,
    passiveBenefitPt:
      'Revela automaticamente os 8 graus de temperamento e fraqueza moral na Lente.',
    sourceRef: 'AMS II, p. 481',
  },
  {
    id: 'nova_musurgia',
    index: 3,
    latinTitle: 'Arca Musarithmica',
    ptTitle: 'Arca Musarítmica',
    minDiscovered: 90,
    passiveBenefitPt: 'Converte acordes harmônicos (Musurgia) em bônus de cadência e velocidade.',
    sourceRef: 'AMS II, p. 481',
  },
  {
    id: 'arca_mathematica',
    index: 4,
    latinTitle: 'Organum Mathematicum',
    ptTitle: 'Organum Matemático',
    minDiscovered: 162,
    passiveBenefitPt: 'Ativa o modo 3 Colunas Móveis (Abacus Polysophus) com +1m de alcance.',
    sourceRef: 'AMS II, p. 481',
  },
  {
    id: 'rhetoricum',
    index: 5,
    latinTitle: 'Artificium Rhetoricum',
    ptTitle: 'Artifício Retórico',
    minDiscovered: 243,
    passiveBenefitPt: 'Amplifica a voz Affatus na pacificação de hostis e bênçãos a aldeões.',
    sourceRef: 'AMS II, p. 481',
  },
  {
    id: 'poeticum',
    index: 6,
    latinTitle: 'Artificium Poeticum',
    ptTitle: 'Artifício Poético',
    minDiscovered: 405,
    passiveBenefitPt: 'Harmoniza recargas Epizeucticon em cadeia circular (-15% custo).',
    sourceRef: 'AMS II, p. 481',
  },
  {
    id: 'chymico_medicum',
    index: 7,
    latinTitle: 'Arcanum Chymico-Medicum',
    ptTitle: 'Arcano Químico-Médico',
    minDiscovered: 600,
    passiveBenefitPt: 'Intensifica a Quinta Essência, a 2ª Digestão e a purificação em +20%.',
    sourceRef: 'AMS II, p. 481',
  },
];

export interface MnemonicHieroglyph {
  readonly letter: LullLetter;
  readonly latinName: string;
  readonly ptName: string;
  readonly meaningPt: string;
  readonly atlasCol: number;
  readonly atlasRow: number;
}

export const KIRCHER_HIEROGLYPHS_9: readonly MnemonicHieroglyph[] = [
  {
    letter: 'B',
    latinName: 'Manus explicata',
    ptName: 'Mão Aberta',
    meaningPt: 'Difusão generosa da Bondade',
    atlasCol: 0,
    atlasRow: 2,
  },
  {
    letter: 'C',
    latinName: 'Brachia extensa',
    ptName: 'Braços Estendidos',
    meaningPt: 'Amplitude e abraço da Magnitude',
    atlasCol: 1,
    atlasRow: 2,
  },
  {
    letter: 'D',
    latinName: 'Clepsydra',
    ptName: 'Clepsidra',
    meaningPt: 'Medida serena do Tempo e Duração',
    atlasCol: 2,
    atlasRow: 2,
  },
  {
    letter: 'E',
    latinName: 'Brachium sceptro',
    ptName: 'Braço com Cetro',
    meaningPt: 'Força operativa do Poder',
    atlasCol: 3,
    atlasRow: 2,
  },
  {
    letter: 'F',
    latinName: 'Oculus',
    ptName: 'Olho',
    meaningPt: 'Visão penetrante da Sabedoria',
    atlasCol: 4,
    atlasRow: 2,
  },
  {
    letter: 'G',
    latinName: 'Pomum',
    ptName: 'Maçã',
    meaningPt: 'Apetite e escolha da Vontade',
    atlasCol: 5,
    atlasRow: 2,
  },
  {
    letter: 'H',
    latinName: 'Bilanx',
    ptName: 'Balança',
    meaningPt: 'Justa união e vigor da Virtude',
    atlasCol: 6,
    atlasRow: 2,
  },
  {
    letter: 'I',
    latinName: 'Pectus apertum',
    ptName: 'Peito Aberto',
    meaningPt: 'Transparência da Verdade',
    atlasCol: 7,
    atlasRow: 2,
  },
  {
    letter: 'K',
    latinName: 'Caput coronatum',
    ptName: 'Cabeça Coroada',
    meaningPt: 'Repouso e triunfo da Glória',
    atlasCol: 8,
    atlasRow: 2,
  },
];

export const SCIENTIA_PUNCTI_LEVELS = [
  {
    degree: 1,
    geometryLatin: 'Punctum',
    geometryPt: 'Ponto',
    ontologyPt: 'Unidade indivisível e foco cirúrgico (Deus)',
  },
  {
    degree: 2,
    geometryLatin: 'Linea minima',
    geometryPt: 'Linha Mínima',
    ontologyPt: 'Vetor direto e luz espiritual (Anjo)',
  },
  {
    degree: 3,
    geometryLatin: 'Superficies',
    geometryPt: 'Superfície',
    ontologyPt: 'Plano discursivo, arquitetônico e humano (Homem)',
  },
  {
    degree: 4,
    geometryLatin: 'Corpus solidum',
    geometryPt: 'Sólido Tridimensional',
    ontologyPt: 'Cúpula, volume mineral e ação elementar',
  },
] as const;

export function getHieroglyphFor(letter: LullLetter): MnemonicHieroglyph {
  const found = KIRCHER_HIEROGLYPHS_9.find((h) => h.letter === letter);
  if (!found) throw new Error(`Missing hieroglyph for ${letter}`);
  return found;
}
