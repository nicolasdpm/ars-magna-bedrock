import type { LullElement, PrimaryElement } from './types.js';

/**
 * Lavinheta's 24-Hour Elemental Cycle (Hortulus Medicus, Bernardus de Lavinheta, Opera Omnia, fól. 351)
 * mapped cleanly to Minecraft's 24000-tick solar clock (0 = 06:00 sunrise):
 * - 21000..2999  (03:00–09:00): Aer / Sangue
 * - 3000..8999   (09:00–15:00): Ignis / Cólera
 * - 9000..14999  (15:00–21:00): Terra / Melancolia
 * - 15000..20999 (21:00–03:00): Aqua / Fleuma
 */
export interface ElementalHourSpec {
  readonly element: PrimaryElement;
  readonly humorPt: string;
  readonly windowLabelPt: string;
  readonly planetLatin: string;
  readonly powerBonusMult: number;
  readonly notePt: string;
}

export const ELEMENTAL_HOURS: Readonly<Record<PrimaryElement, ElementalHourSpec>> = {
  Aer: {
    element: 'Aer',
    humorPt: 'Sangue (Sanguíneo)',
    windowLabelPt: '03h–09h (Alvorada)',
    planetLatin: 'Iupiter',
    powerBonusMult: 1.15,
    notePt: 'Hora do Ar: potencializa mobilidade, fala Affatus e sopros.',
  },
  Ignis: {
    element: 'Ignis',
    humorPt: 'Cólera (Colérico)',
    windowLabelPt: '09h–15h (Meio-Dia)',
    planetLatin: 'Sol',
    powerBonusMult: 1.15,
    notePt: 'Hora do Fogo: potencializa forjas, digestão, raios e óptica solar.',
  },
  Terra: {
    element: 'Terra',
    humorPt: 'Melancolia (Melancólico)',
    windowLabelPt: '15h–21h (Pôr-do-Sol)',
    planetLatin: 'Saturnus',
    powerBonusMult: 1.15,
    notePt: 'Hora da Terra: potencializa mineração, arquitetura, flora e raízes.',
  },
  Aqua: {
    element: 'Aqua',
    humorPt: 'Fleuma (Fleumático)',
    windowLabelPt: '21h–03h (Noite)',
    planetLatin: 'Luna',
    powerBonusMult: 1.15,
    notePt: 'Hora da Água: potencializa águas alquímicas, gelo, marés e cura.',
  },
};

/** Exact clock time each "hour" spell goes to (all inside the matching elemental window). */
export const ELEMENTAL_HOUR_TICKS: Readonly<Record<PrimaryElement, number>> = {
  Aer: 0, // 06h, alvorada
  Ignis: 6000, // 12h, meio-dia
  Terra: 12000, // 18h, pôr-do-sol
  Aqua: 18000, // 00h, meia-noite
};

export function getElementalHour(timeOfDayTicks: number): ElementalHourSpec {
  const t = ((Math.round(timeOfDayTicks) % 24000) + 24000) % 24000;
  if (t >= 3000 && t < 9000) return ELEMENTAL_HOURS.Ignis;
  if (t >= 9000 && t < 15000) return ELEMENTAL_HOURS.Terra;
  if (t >= 15000 && t < 21000) return ELEMENTAL_HOURS.Aqua;
  return ELEMENTAL_HOURS.Aer;
}

export function getElementalHourBonus(spellElement: LullElement, timeOfDayTicks: number): number {
  if (spellElement === 'Caelum') return 1.05;
  const active = getElementalHour(timeOfDayTicks);
  return active.element === spellElement ? active.powerBonusMult : 1.0;
}

export interface VegetativePowerSpec {
  readonly id: 'appetitiva' | 'retentiva' | 'digestiva' | 'expulsiva';
  readonly ptName: string;
  readonly element: PrimaryElement;
  readonly planetLatin: string;
  readonly signsPt: string;
  readonly functionPt: string;
}

export const VEGETATIVE_POWERS_4: readonly VegetativePowerSpec[] = [
  {
    id: 'appetitiva',
    ptName: 'Apetitiva',
    element: 'Aer',
    planetLatin: 'Iupiter',
    signsPt: 'Gêmeos, Libra, Aquário',
    functionPt: 'Atrai alimento, chuva, luz solar e conserva a espécie.',
  },
  {
    id: 'retentiva',
    ptName: 'Retentiva',
    element: 'Aqua',
    planetLatin: 'Luna',
    signsPt: 'Escorpião, Câncer, Peixes',
    functionPt: 'Retém a umidade e estabiliza a matéria vital.',
  },
  {
    id: 'digestiva',
    ptName: 'Digestiva',
    element: 'Ignis',
    planetLatin: 'Sol',
    signsPt: 'Áries, Leão, Sagitário',
    functionPt: 'Separa o puro do impuro e transubstancia nutriente em vigor.',
  },
  {
    id: 'expulsiva',
    ptName: 'Expulsiva',
    element: 'Terra',
    planetLatin: 'Mercurius',
    signsPt: 'Touro, Virgem, Capricórnio',
    functionPt: 'Expele excessos, venenos, cascas e resíduos nocivos.',
  },
];

export interface PlanetaryMetalSpec {
  readonly planetLatin: string;
  readonly ptName: string;
  readonly dayPt: string;
  readonly metalPt: string;
  readonly element: PrimaryElement;
  readonly facultyPt: string;
  readonly atlasCol: number;
}

export const PLANETARY_METALS_7: readonly PlanetaryMetalSpec[] = [
  {
    planetLatin: 'Sol',
    ptName: 'Sol',
    dayPt: 'Domingo',
    metalPt: 'Ouro',
    element: 'Ignis',
    facultyPt: 'Intelecto & Visão',
    atlasCol: 9,
  },
  {
    planetLatin: 'Luna',
    ptName: 'Lua',
    dayPt: 'Segunda-feira',
    metalPt: 'Prata',
    element: 'Aqua',
    facultyPt: 'Imaginação & Marés',
    atlasCol: 10,
  },
  {
    planetLatin: 'Mars',
    ptName: 'Marte',
    dayPt: 'Terça-feira',
    metalPt: 'Ferro',
    element: 'Ignis',
    facultyPt: 'Vigor & Milícia',
    atlasCol: 11,
  },
  {
    planetLatin: 'Mercurius',
    ptName: 'Mercúrio',
    dayPt: 'Quarta-feira',
    metalPt: 'Mercúrio',
    element: 'Aer',
    facultyPt: 'Comunicação & Transmutação',
    atlasCol: 12,
  },
  {
    planetLatin: 'Iupiter',
    ptName: 'Júpiter',
    dayPt: 'Quinta-feira',
    metalPt: 'Estanho',
    element: 'Aer',
    facultyPt: 'Vontade & Expansão',
    atlasCol: 13,
  },
  {
    planetLatin: 'Venus',
    ptName: 'Vênus',
    dayPt: 'Sexta-feira',
    metalPt: 'Cobre',
    element: 'Aqua',
    facultyPt: 'Harmonia & Condução',
    atlasCol: 14,
  },
  {
    planetLatin: 'Saturnus',
    ptName: 'Saturno',
    dayPt: 'Sábado',
    metalPt: 'Chumbo',
    element: 'Terra',
    facultyPt: 'Memória & Audição',
    atlasCol: 15,
  },
];
