import { lettersOf, type SpellScript } from '../domain/arcana.js';
import { OFFHAND_CATALYST_MAP } from '../domain/catalysts.js';
import { getEpizeucticon, getKircherEntry, getReducibleTermPair } from '../domain/kircherCanon.js';
import {
  ELEMENT_QUALITIES,
  getAlphabetEntry,
  getEvacuationSummary,
  getFigureTTriangleOfLetter,
  HARMONIC_SCALES,
} from '../domain/lullianCanon.js';
import { getSynergyByCode } from '../domain/synergies.js';
import {
  ABACUS_729_COUNT,
  type BedrockSpellSpec,
  type EvacuationPolarity,
  FIGURE_A_COUNT,
  FIGURE_III_POLARIZED_COUNT,
  FIGURE_T_COUNT,
  type FigureKind,
  type KircherReadingMode,
  type LullElement,
  type LullLetter,
  type ResonanceTier,
  type RgbColor,
  type ScholasticStudyData,
  TOTAL_SPELL_COUNT,
} from '../domain/types.js';
import { ABACUS_1 } from '../spells/abacus1_bonitas.js';
import { ABACUS_2 } from '../spells/abacus2_magnitudo.js';
import { ABACUS_3 } from '../spells/abacus3_duratio.js';
import { ABACUS_4 } from '../spells/abacus4_potestas.js';
import { ABACUS_5 } from '../spells/abacus5_sapientia.js';
import { ABACUS_6 } from '../spells/abacus6_voluntas.js';
import { ABACUS_7 } from '../spells/abacus7_virtus.js';
import { ABACUS_8 } from '../spells/abacus8_veritas.js';
import { ABACUS_9 } from '../spells/abacus9_gloria.js';
import { FIGURE_A } from '../spells/figureA_dignities.js';
import { FIGURE_III } from '../spells/figureIII_evacuation.js';
import { FIGURE_T } from '../spells/figureT_relatives.js';
import { correspondencesOf } from './correspondences.js';

/** Crosshair reach of every spell, in blocks, before the reading mode. */
export const BASE_AIM_RANGE = 16;

const READING_MODES: readonly KircherReadingMode[] = [
  'perpendiculariter',
  'transversim',
  'diagonios',
];

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, Number(value.toFixed(3))));
}

function mixRgb(a: RgbColor, b: RgbColor, t: number): RgbColor {
  const k = clamp01(t);
  return {
    r: clamp01(a.r + (b.r - a.r) * k),
    g: clamp01(a.g + (b.g - a.g) * k),
    b: clamp01(a.b + (b.b - a.b) * k),
  };
}

function computeResonance(letters: readonly LullLetter[]): ResonanceTier {
  const unique = new Set(letters).size;
  if (letters.length === 3 && unique === 1) return 'triplicatio';
  if (unique < letters.length) return 'duplicatio';
  return 'simplex';
}

export function deriveReadingMode(letters: readonly LullLetter[]): KircherReadingMode {
  if (letters.length >= 2 && letters[0] === letters[1]) return 'diagonios';
  let sum = 0;
  for (const letter of letters) {
    sum += getAlphabetEntry(letter).index;
  }
  return READING_MODES[sum % READING_MODES.length] ?? 'perpendiculariter';
}

export function deriveCanonicalId(
  figure: FigureKind,
  letters: readonly LullLetter[],
  polarity: EvacuationPolarity,
  readingMode?: KircherReadingMode,
): string {
  const code = letters.join('');
  if (figure === 'A') {
    return polarity === 'forward' ? `A:${code}` : `A:${code}:R`;
  }
  if (figure === 'T') {
    return polarity === 'forward' ? `T:${code}` : `T:${code}:R`;
  }
  if (figure === 'III') {
    return `III:${code}:${polarity === 'forward' ? 'F' : 'R'}`;
  }
  // "IV:CBD" already means the authored spell, so the direct form of a chamber authored in
  // reverse needs its own id ("IV:CBD:F") to be told apart when it is saved and loaded.
  const forwardId = REVERSE_FIGURE_IV_CODES.has(code) ? `IV:${code}:F` : `IV:${code}`;
  const base = polarity === 'forward' ? forwardId : `IV:${code}:R`;
  if (readingMode !== undefined && readingMode !== deriveReadingMode(letters)) {
    const modeCode =
      readingMode === 'perpendiculariter' ? 'P' : readingMode === 'transversim' ? 'T' : 'D';
    return `${base}:${modeCode}`;
  }
  return base;
}

function computeHarmonicPitch(
  letters: readonly LullLetter[],
  polarity: EvacuationPolarity,
): number {
  const firstIdx = getAlphabetEntry(letters[0] ?? 'B').index;
  const secondIdx = getAlphabetEntry(letters[1] ?? letters[0] ?? 'B').index;
  const thirdIdx = getAlphabetEntry(letters[2] ?? letters[0] ?? 'B').index;

  const s0 = HARMONIC_SCALES.diatonic[firstIdx % HARMONIC_SCALES.diatonic.length] ?? 0;
  const s1 = HARMONIC_SCALES.fifths[secondIdx % HARMONIC_SCALES.fifths.length] ?? 0;
  const s2 = HARMONIC_SCALES.thirds[thirdIdx % HARMONIC_SCALES.thirds.length] ?? 0;

  const semitoneOffset = polarity === 'forward' ? s0 + s1 * 0.25 + s2 * 0.1 : -(s0 * 0.35);
  const rawPitch = 2 ** ((semitoneOffset - 4) / 12);
  return Number(Math.max(0.55, Math.min(1.85, rawPitch)).toFixed(3));
}

export function readingModeDoctrine(readingMode: KircherReadingMode): string {
  switch (readingMode) {
    case 'perpendiculariter':
      return 'Leitura Perpendicular (Epizeucticon): aprofunda a coluna: mira 3 blocos mais longe, 5% mais força e gatilhos 20% mais longos.';
    case 'transversim':
      return 'Leitura Transversal: atravessa a tábua na largura: mira 2 blocos mais longe e alarga o raio em 1 bloco.';
    case 'diagonios':
      return 'Leitura Diagonal (Equiparância): evita a tautologia pelos termos redutíveis de Kircher (AMS I p. 379): 15% mais força.';
  }
}

function buildScholasticStudy(
  figure: FigureKind,
  element: LullElement,
  outerLetter: LullLetter,
  mediumLetter: LullLetter,
  innerLetter: LullLetter,
  readingMode: KircherReadingMode,
  synergyDoctrinePt: string | null,
): ScholasticStudyData {
  const outer = getAlphabetEntry(outerLetter);
  const med = getAlphabetEntry(mediumLetter);
  const inner = getAlphabetEntry(innerLetter);
  const kOuter = getKircherEntry(outerLetter);
  const kMed = getKircherEntry(mediumLetter);
  const kInner = getKircherEntry(innerLetter);
  const triangle = getFigureTTriangleOfLetter(mediumLetter);
  const evac = getEvacuationSummary(outerLetter, innerLetter);
  const epi = getEpizeucticon(outerLetter);
  const elSpec = ELEMENT_QUALITIES[element];

  const outerTerms = getReducibleTermPair(outerLetter, med.index);
  const innerTerms = getReducibleTermPair(innerLetter, outer.index + med.index);

  const inRectoTerm = `${outer.principlePt} (${kOuter.kircherSymbol}: ${outerTerms.natural})`;
  const inObliquoTerm = `${inner.principlePt} (${kInner.kircherSymbol}: ${innerTerms.moral})`;
  const binaryReadingPt =
    figure === 'T'
      ? `Figura T (${triangle.colorName} — ${triangle.label}): ${med.relativePt} (${kMed.relativeSymbol}) opera como princípio relacional puro.`
      : outerLetter === innerLetter
        ? `Diagonal não-tautológica (${outer.principlePt} × ${outerTerms.natural}): ${outer.correlatives.activePt}, ${outer.correlatives.passivePt} e ${outer.correlatives.actPt}.`
        : `In recto: ${outer.principlePt} (${kOuter.kircherSymbol}) aplicada in obliquo a ${inner.principlePt} (${kInner.kircherSymbol}) por meio de ${med.relativePt} (${kMed.relativeSymbol}).`;

  return {
    sourceCitation: `${outerTerms.sourceRef} | AGU Cap. ${evac.chapter} (${evac.paragraphRange})`,
    figureTTriangleCode: triangle.code,
    figureTTriangleLabel: `${triangle.colorName} — ${triangle.label}`,
    inRectoTerm,
    inObliquoTerm,
    binaryReadingPt,
    kircherReducibleNatural: `${outerTerms.natural} → ${innerTerms.natural}`,
    kircherReducibleMoral: `${outerTerms.moral} → ${innerTerms.moral}`,
    correlativesPt: `${outer.correlatives.activePt} (${outer.correlatives.activeLatin}) / ${outer.correlatives.passivePt} (${outer.correlatives.passiveLatin}) / ${outer.correlatives.actPt} (${outer.correlatives.actLatin})`,
    evacuationChapter: evac.chapter,
    evacuationSummaryPt: `${evac.formulaPt} ${evac.summaryPt}`,
    epizeucticonFormulaLatin: epi.latinFormula,
    elementProperPt: elSpec.properQualityPt,
    elementAppropriatedPt: elSpec.appropriatedQualityPt,
    readingModeDoctrinePt: readingModeDoctrine(readingMode),
    synergyDoctrinePt,
  };
}

/**
 * Chambers authored in reverse since v3.0. Players have their ids saved, so "IV:CBD" keeps
 * meaning the authored spell and "IV:CBD:F" its inversion.
 */
const REVERSE_FIGURE_IV_CODES: ReadonlySet<string> = new Set(
  (
    'CBD CBE CBG CBH CBI CDB CDC CDD CDE CDF CDG CDH CDI CDK CGD CGE CHH CHI CIC CKD CKE CKF ' +
    'CKH EDB EDC EDD EDE EDF EDG EDH EDI EDK EKD FDB FDC FDD FDE FDF FDG FDH FDI FDK GDB GDC ' +
    'GDD GDE GDF GDG GDH GDI GDK HDB HDC HDD HDE HDF HDG HDH HDI HDK IDB IDC IDD IDE IDF IDG ' +
    'IDH IDI IDK IHD IKD KDC KDK KFK'
  ).split(' '),
);

function authoredPolarity(figure: FigureKind, letters: readonly LullLetter[]): EvacuationPolarity {
  if (figure === 'III') {
    const [a, b] = letters;
    return getAlphabetEntry(a ?? 'B').index > getAlphabetEntry(b ?? 'B').index
      ? 'reverse'
      : 'forward';
  }
  return figure === 'IV' && REVERSE_FIGURE_IV_CODES.has(letters.join('')) ? 'reverse' : 'forward';
}

/** Llull's own way of evacuating a chamber: principles and relations said of one another. */
function propositionLatin(figure: FigureKind, letters: readonly LullLetter[]): string {
  const [a, b, c] = letters.map((l) => getAlphabetEntry(l));
  if (!a) return '';
  if (figure === 'A') return `${a.principleLatin} est ${a.absAdjLatin.toLowerCase()} in se.`;
  if (figure === 'T') return `${a.relativeLatin} inter omnia versatur.`;
  if (!b) return '';
  if (figure === 'III' || !c) {
    return `${a.principleLatin} est ${b.absAdjLatin.toLowerCase()} per ${b.relativeLatin}.`;
  }
  return `${c.questionLatin} ${a.principleLatin} per ${b.relativeLatin} circa ${c.subjectLatin}.`;
}

function offhandHint(element: LullElement, seed: number): string {
  const fitting = Object.values(OFFHAND_CATALYST_MAP).filter((o) => o.preferredElement === element);
  const pick = fitting[seed % Math.max(1, fitting.length)];
  if (!pick) return 'Qualquer catalisador da mão secundária barateia e fortalece a conjuração.';
  const parts = [
    pick.costDiscount > 0 ? `-${Math.round(pick.costDiscount * 100)}% de Mana` : '',
    pick.powerBonus > 0 ? `+${Math.round(pick.powerBonus * 100)}% de força` : '',
    pick.radiusBonus > 0 ? `+${pick.radiusBonus} de raio` : '',
  ].filter((p) => p !== '');
  return `${pick.labelPt} (afim a ${element}): ${parts.join(', ')}.`;
}

function compileScript(
  figure: FigureKind,
  script: SpellScript,
  ordinalIndex: number,
): BedrockSpellSpec {
  const [code, ptName, latinName, effect, reason, inversePt, mana, cooldown, body] = script;
  const letters = lettersOf(code);
  const outerLetter = letters[0] ?? 'B';
  const mediumLetter: LullLetter = letters[1] ?? outerLetter;
  const innerLetter: LullLetter = letters[2] ?? mediumLetter;

  const outerEntry = getAlphabetEntry(outerLetter);
  const medEntry = getAlphabetEntry(mediumLetter);
  const innerEntry = getAlphabetEntry(innerLetter);
  const kOuter = getKircherEntry(outerLetter);
  const kMed = getKircherEntry(mediumLetter);
  const kInner = getKircherEntry(innerLetter);

  const polarity = authoredPolarity(figure, letters);
  const readingMode = deriveReadingMode(letters);
  const chamberCode = figure === 'T' ? `T${outerLetter}` : letters.join('');
  const synergy = figure === 'IV' ? getSynergyByCode(letters.join('')) : null;
  const traits = correspondencesOf(outerLetter, mediumLetter, innerLetter);
  const element = outerEntry.element;

  const kircherNotation =
    figure === 'A'
      ? kOuter.kircherSymbol
      : figure === 'T'
        ? kOuter.relativeSymbol
        : figure === 'III'
          ? `${kOuter.kircherSymbol}.${kMed.kircherSymbol}`
          : `${kOuter.kircherSymbol}.${kMed.kircherSymbol}.${kInner.kircherSymbol}`;

  const primaryRgb = mixRgb(outerEntry.primaryRgb, medEntry.primaryRgb, 0.25);
  const secondaryRgb = mixRgb(medEntry.secondaryRgb, innerEntry.secondaryRgb, 0.45);
  const soundPitch = computeHarmonicPitch(letters, polarity);

  return {
    ordinalIndex,
    id: deriveCanonicalId(figure, letters, polarity),
    chamberCode,
    kircherNotation,
    figure,
    letters: [...letters],
    polarity,
    readingMode,
    resonance: computeResonance(letters),
    latinName,
    ptName,
    propositionLatin: propositionLatin(figure, letters),
    propositionPt: reason,
    effectSummary: effect,
    inversePt: figure === 'III' ? `Abre a câmara gêmea, ${letters[1]}${letters[0]}.` : inversePt,
    offhandHintPt: offhandHint(element, medEntry.index + innerEntry.index),
    arborId: traits.arborId,
    arborPart: traits.arborPart,
    formaId: traits.formaId,
    body,
    synergyId: synergy?.id ?? null,
    synergyTitle: synergy?.ptTitle ?? null,
    element,
    focusCost: mana,
    cooldownTicks: Math.max(20, Math.round(cooldown * 20)),
    range: BASE_AIM_RANGE,
    radius: Number((3 + innerEntry.index * 0.4).toFixed(2)),
    power: 1,
    primaryRgb,
    secondaryRgb,
    particlePreset: traits.emitter,
    glyphRow: traits.glyphRow,
    glyphCol: traits.glyphCol,
    glyphCellIndex: traits.glyphCol,
    particleArms: traits.arms,
    particleSpinDeg: traits.spinDeg,
    particleHeight: traits.height,
    soundId: synergy?.soundId ?? outerEntry.soundId,
    secondarySoundId: synergy?.secondarySoundId ?? innerEntry.soundId,
    soundPitch,
    secondarySoundPitch: Number(
      Math.max(0.5, Math.min(2.0, soundPitch + 0.04 * (1 + medEntry.index))).toFixed(3),
    ),
    epizeucticonNextLetter: getEpizeucticon(outerLetter).nextAbacusLetter,
    moralVirtue: medEntry.letter,
    moralVice: innerEntry.letter,
    epistemicQuestion: innerEntry.questionLatin,
    scholasticStudy: buildScholasticStudy(
      figure,
      element,
      outerLetter,
      mediumLetter,
      innerLetter,
      readingMode,
      synergy?.doctrineNotePt ?? null,
    ),
  };
}

const CHAPTERS: readonly (readonly [FigureKind, readonly SpellScript[]])[] = [
  ['A', FIGURE_A], // 0..8 (9)
  ['T', FIGURE_T], // 9..17 (9)
  ['III', FIGURE_III], // 18..89 (72)
  ['IV', ABACUS_1], // 90..170 (81)
  ['IV', ABACUS_2], // 171..251 (81)
  ['IV', ABACUS_3], // 252..332 (81)
  ['IV', ABACUS_4], // 333..413 (81)
  ['IV', ABACUS_5], // 414..494 (81)
  ['IV', ABACUS_6], // 495..575 (81)
  ['IV', ABACUS_7], // 576..656 (81)
  ['IV', ABACUS_8], // 657..737 (81)
  ['IV', ABACUS_9], // 738..818 (81)
];

let cachedSpells: readonly BedrockSpellSpec[] | null = null;
let cachedById: Map<string, BedrockSpellSpec> | null = null;
let cachedByCode: Map<string, BedrockSpellSpec> | null = null;

function ensureRegistry(): readonly BedrockSpellSpec[] {
  if (cachedSpells !== null) return cachedSpells;

  const expectedTotal =
    FIGURE_A_COUNT + FIGURE_T_COUNT + FIGURE_III_POLARIZED_COUNT + ABACUS_729_COUNT;
  const scripts = CHAPTERS.flatMap(([figure, list]) => list.map((s) => [figure, s] as const));
  if (scripts.length !== TOTAL_SPELL_COUNT || expectedTotal !== TOTAL_SPELL_COUNT) {
    throw new Error(
      `[ArsMagna:spellRegistry] Expected ${TOTAL_SPELL_COUNT} spells, found ${scripts.length}.`,
    );
  }

  const compiled = scripts.map(([figure, script], idx) => compileScript(figure, script, idx));
  const byId = new Map<string, BedrockSpellSpec>();
  const byCode = new Map<string, BedrockSpellSpec>();

  for (const spell of compiled) {
    byId.set(spell.id, spell);
    byCode.set(spell.chamberCode, spell);
    if (spell.figure === 'A') {
      byCode.set(`A:${spell.chamberCode}`, spell);
    } else if (spell.figure === 'T') {
      byCode.set(`T:${spell.letters[0] ?? ''}`, spell);
      byCode.set(spell.chamberCode, spell);
    } else if (spell.figure === 'III') {
      byCode.set(`III:${spell.chamberCode}`, spell);
    } else {
      byCode.set(`IV:${spell.chamberCode}`, spell);
    }
  }

  cachedSpells = compiled;
  cachedById = byId;
  cachedByCode = byCode;
  return compiled;
}

export function getRegistrySpells(): readonly BedrockSpellSpec[] {
  return ensureRegistry();
}

export function lookupSpellByOrdinal(ordinal: number): BedrockSpellSpec | null {
  const all = ensureRegistry();
  if (!Number.isInteger(ordinal) || ordinal < 0 || ordinal >= all.length) return null;
  return all[ordinal] ?? null;
}

export function lookupSpellById(id: string): BedrockSpellSpec | null {
  ensureRegistry();
  return cachedById?.get(id) ?? null;
}

export function lookupSpellByCode(code: string): BedrockSpellSpec | null {
  ensureRegistry();
  return cachedByCode?.get(code) ?? null;
}
