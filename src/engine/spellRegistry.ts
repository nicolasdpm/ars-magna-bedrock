import { getEpizeucticon, getKircherEntry, getReducibleTermPair } from '../domain/kircherCanon.js';
import {
  ELEMENT_QUALITIES,
  getAlphabetEntry,
  getEvacuationSummary,
  getFigureTTriangleOfLetter,
  HARMONIC_SCALES,
} from '../domain/lullianCanon.js';
import { type CanonicalSpellAuthorEntry, formatSpellOpSignature } from '../domain/spellSchema.js';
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
  type LullLetter,
  type ResonanceTier,
  type RgbColor,
  type ScholasticStudyData,
  TOTAL_SPELL_COUNT,
} from '../domain/types.js';
import { ABACUS_1_SPELLS } from '../spells/abacus1_bonitas.js';
import { ABACUS_2_SPELLS } from '../spells/abacus2_magnitudo.js';
import { ABACUS_3_SPELLS } from '../spells/abacus3_duratio.js';
import { ABACUS_4_SPELLS } from '../spells/abacus4_potestas.js';
import { ABACUS_5_SPELLS } from '../spells/abacus5_sapientia.js';
import { ABACUS_6_SPELLS } from '../spells/abacus6_voluntas.js';
import { ABACUS_7_SPELLS } from '../spells/abacus7_virtus.js';
import { ABACUS_8_SPELLS } from '../spells/abacus8_veritas.js';
import { ABACUS_9_SPELLS } from '../spells/abacus9_gloria.js';
import { FIGURE_A_SPELLS } from '../spells/figureA_dignities.js';
import { FIGURE_III_SPELLS } from '../spells/figureIII_evacuation.js';
import { FIGURE_T_SPELLS } from '../spells/figureT_relatives.js';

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

function readingModeDoctrine(readingMode: KircherReadingMode): string {
  switch (readingMode) {
    case 'perpendiculariter':
      return 'Leitura Perpendicular (Epizeucticon): aprofunda a coluna vertical com maior alcance/duração e foco no efeito estrutural.';
    case 'transversim':
      return 'Leitura Transversal: atravessa horizontalmente a matriz do Ábaco combinando integralmente operação primária e secundária.';
    case 'diagonios':
      return 'Leitura Diagonal (Equiparância): evita tautologia via 162 termos redutíveis de Kircher (AMS I p. 379), elevando potência e eco harmônico.';
  }
}

function buildScholasticStudy(
  entry: CanonicalSpellAuthorEntry,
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
  const elSpec = ELEMENT_QUALITIES[entry.element];

  const outerTerms = getReducibleTermPair(outerLetter, med.index);
  const innerTerms = getReducibleTermPair(innerLetter, outer.index + med.index);

  const inRectoTerm = `${outer.principlePt} (${kOuter.kircherSymbol}: ${outerTerms.natural})`;
  const inObliquoTerm = `${inner.principlePt} (${kInner.kircherSymbol}: ${innerTerms.moral})`;
  const binaryReadingPt =
    entry.figure === 'T'
      ? `Figura T (${triangle.colorName} — ${triangle.label}): ${med.relativePt} (${kMed.relativeSymbol}) opera como princípio relacional puro.`
      : outerLetter === innerLetter
        ? `Diagonal não-tautológica (${outer.principlePt} × ${outerTerms.natural}): ${outer.correlatives.activePt}, ${outer.correlatives.passivePt} e ${outer.correlatives.actPt}.`
        : `In recto: ${outer.principlePt} (${kOuter.kircherSymbol}) aplicada in obliquo a ${inner.principlePt} (${kInner.kircherSymbol}) por meio de ${med.relativePt} (${kMed.relativeSymbol}).`;

  return {
    sourceCitation:
      entry.doctrineNotePt ??
      `${outerTerms.sourceRef} | AGU Cap. ${evac.chapter} (${evac.paragraphRange})`,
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

export function getBehavioralSignature(
  entry: Pick<BedrockSpellSpec, 'primaryOp' | 'secondaryOp' | 'polarityOp'>,
): string {
  return [
    formatSpellOpSignature(entry.primaryOp),
    formatSpellOpSignature(entry.secondaryOp),
    formatSpellOpSignature(entry.polarityOp),
  ].join('|');
}

function compileEntry(entry: CanonicalSpellAuthorEntry, ordinalIndex: number): BedrockSpellSpec {
  const letters = entry.letters;
  const outerLetter = letters[0] ?? 'B';
  const mediumLetter: LullLetter = letters[1] ?? outerLetter;
  const innerLetter: LullLetter = letters[2] ?? mediumLetter;

  const outerEntry = getAlphabetEntry(outerLetter);
  const medEntry = getAlphabetEntry(mediumLetter);
  const innerEntry = getAlphabetEntry(innerLetter);
  const kOuter = getKircherEntry(outerLetter);
  const kMed = getKircherEntry(mediumLetter);
  const kInner = getKircherEntry(innerLetter);

  const polarity = entry.defaultPolarity;
  const readingMode = deriveReadingMode(letters);
  const resonance = computeResonance(letters);
  const chamberCode = entry.figure === 'T' ? `T${outerLetter}` : letters.join('');
  const id = deriveCanonicalId(entry.figure, letters, polarity);
  const synergy = entry.figure === 'IV' ? getSynergyByCode(letters.join('')) : null;

  const kircherNotation =
    entry.figure === 'A'
      ? kOuter.kircherSymbol
      : entry.figure === 'T'
        ? kOuter.relativeSymbol
        : entry.figure === 'III'
          ? `${kOuter.kircherSymbol}.${kMed.kircherSymbol}`
          : `${kOuter.kircherSymbol}.${kMed.kircherSymbol}.${kInner.kircherSymbol}`;

  const primaryRgb =
    entry.visual.primaryRgb ??
    (polarity === 'forward'
      ? mixRgb(outerEntry.primaryRgb, medEntry.primaryRgb, 0.25)
      : mixRgb(medEntry.secondaryRgb, outerEntry.primaryRgb, 0.35));
  const secondaryRgb =
    entry.visual.secondaryRgb ??
    (polarity === 'forward'
      ? mixRgb(medEntry.secondaryRgb, innerEntry.secondaryRgb, 0.45)
      : mixRgb(innerEntry.primaryRgb, outerEntry.secondaryRgb, 0.4));

  const soundPitch = computeHarmonicPitch(letters, polarity);
  const secondarySoundPitch = Number(
    Math.max(0.5, Math.min(2.0, soundPitch + (entry.sound.pitchOffset ?? 0.1))).toFixed(3),
  );

  const baseFocus =
    entry.baseFocusCost ??
    Math.max(
      8,
      Math.round(
        outerEntry.baseFocusCost * 0.55 +
          medEntry.baseFocusCost * 0.25 +
          innerEntry.baseFocusCost * 0.2 +
          (entry.figure === 'IV' ? 3 : entry.figure === 'III' ? 1 : -1),
      ),
    );
  const focusCost = Math.max(8, Math.round(baseFocus * (1 - (synergy?.focusDiscount ?? 0))));
  const cooldownTicks = Math.max(
    20,
    entry.baseCooldownTicks ??
      Math.round(outerEntry.baseCooldownTicks * 0.6 + medEntry.baseCooldownTicks * 0.4),
  );
  const range = Number(
    Math.max(4, Math.min(26, entry.baseRange ?? outerEntry.baseRange)).toFixed(2),
  );
  const radius = Number(
    Math.max(
      2,
      Math.min(10, (entry.baseRadius ?? outerEntry.baseRadius) + (synergy?.radiusBonus ?? 0)),
    ).toFixed(2),
  );
  const power = Number(
    ((entry.basePower ?? outerEntry.basePower) * (synergy?.powerMultiplier ?? 1)).toFixed(2),
  );
  const durationTicks = Math.max(40, entry.baseDurationTicks ?? outerEntry.baseDurationTicks);

  const behavioralSignature = getBehavioralSignature(entry);
  const mechanicalSignature = [
    entry.figure,
    polarity,
    readingMode,
    resonance,
    behavioralSignature,
  ].join('|');

  const scholasticStudy = buildScholasticStudy(
    entry,
    outerLetter,
    mediumLetter,
    innerLetter,
    readingMode,
    synergy?.doctrineNotePt ?? null,
  );

  return {
    ordinalIndex,
    id,
    chamberCode,
    kircherNotation,
    figure: entry.figure,
    letters: [...letters],
    polarity,
    readingMode,
    resonance,
    latinName: entry.titleLatin,
    ptName: entry.titlePt,
    propositionLatin: entry.propositionLatin,
    propositionPt: entry.propositionPt,
    effectSummary: entry.effectSummaryPt,
    offhandHintPt: entry.offhandHintPt,
    arborId: entry.arborId,
    arborPart: entry.arborPart,
    formaId: entry.formaId,
    primaryOp: entry.primaryOp,
    secondaryOp: entry.secondaryOp,
    polarityOp: entry.polarityOp,
    synergyId: synergy?.id ?? null,
    synergyTitle: synergy?.ptTitle ?? null,
    element: entry.element,
    focusCost,
    cooldownTicks,
    range,
    radius,
    power,
    durationTicks,
    primaryRgb,
    secondaryRgb,
    particlePreset: entry.visual.preset,
    glyphRow: entry.visual.glyphRow,
    glyphCol: entry.visual.glyphCol,
    glyphCellIndex: entry.visual.glyphCol,
    particleArms: entry.visual.arms,
    particleSpinDeg: entry.visual.spinDeg,
    particleHeight: entry.visual.height,
    soundId: synergy?.soundId ?? entry.sound.primarySoundId,
    secondarySoundId: synergy?.secondarySoundId ?? entry.sound.secondarySoundId,
    soundPitch,
    secondarySoundPitch,
    epizeucticonNextLetter: getEpizeucticon(outerLetter).nextAbacusLetter,
    moralVirtue: medEntry.letter,
    moralVice: innerEntry.letter,
    epistemicQuestion: outerEntry.questionLatin,
    scholasticStudy,
    behavioralSignature,
    domainOp: outerEntry.domainOp,
    delivery: entry.figure === 'A' ? 'mirror_self' : medEntry.delivery,
    targetMod: entry.figure === 'A' ? outerEntry.targetMod : innerEntry.targetMod,
    mechanicalSignature,
  };
}

const RAW_ENTRIES: readonly CanonicalSpellAuthorEntry[] = [
  ...FIGURE_A_SPELLS, // 0..8 (9)
  ...FIGURE_T_SPELLS, // 9..17 (9)
  ...FIGURE_III_SPELLS, // 18..89 (72)
  ...ABACUS_1_SPELLS, // 90..170 (81)
  ...ABACUS_2_SPELLS, // 171..251 (81)
  ...ABACUS_3_SPELLS, // 252..332 (81)
  ...ABACUS_4_SPELLS, // 333..413 (81)
  ...ABACUS_5_SPELLS, // 414..494 (81)
  ...ABACUS_6_SPELLS, // 495..575 (81)
  ...ABACUS_7_SPELLS, // 576..656 (81)
  ...ABACUS_8_SPELLS, // 657..737 (81)
  ...ABACUS_9_SPELLS, // 738..818 (81)
];

const REVERSE_FIGURE_IV_CODES: ReadonlySet<string> = new Set(
  RAW_ENTRIES.filter((e) => e.figure === 'IV' && e.defaultPolarity === 'reverse').map((e) =>
    e.letters.join(''),
  ),
);

let cachedSpells: readonly BedrockSpellSpec[] | null = null;
let cachedById: Map<string, BedrockSpellSpec> | null = null;
let cachedByCode: Map<string, BedrockSpellSpec> | null = null;

function ensureRegistry(): readonly BedrockSpellSpec[] {
  if (cachedSpells !== null) return cachedSpells;

  const expectedTotal =
    FIGURE_A_COUNT + FIGURE_T_COUNT + FIGURE_III_POLARIZED_COUNT + ABACUS_729_COUNT;
  if (RAW_ENTRIES.length !== TOTAL_SPELL_COUNT || expectedTotal !== TOTAL_SPELL_COUNT) {
    throw new Error(
      `[ArsMagna:spellRegistry] Expected ${TOTAL_SPELL_COUNT} spells, found ${RAW_ENTRIES.length}.`,
    );
  }

  const compiled = RAW_ENTRIES.map((entry, idx) => compileEntry(entry, idx));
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
