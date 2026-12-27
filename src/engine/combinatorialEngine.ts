import { getArchetypeFor } from '../domain/archetypes.js';
import { getEpizeucticon, getKircherEntry, getReducibleTermPair } from '../domain/kircherCanon.js';
import {
  ELEMENT_QUALITIES,
  getAlphabetEntry,
  getEvacuationSummary,
  getFigureTTriangleOfLetter,
  HARMONIC_SCALES,
  isLullLetter,
} from '../domain/lullianCanon.js';
import { getSynergyByCode } from '../domain/synergies.js';
import {
  type BedrockSpellSpec,
  type DeliveryTopology,
  type EvacuationPolarity,
  type FigureKind,
  type KircherReadingMode,
  LULL_LETTERS,
  type LullLetter,
  type ResonanceTier,
  type RgbColor,
  type ScholasticStudyData,
  type SpellInput,
  type TargetConsequence,
} from '../domain/types.js';

const READING_MODES: readonly KircherReadingMode[] = [
  'perpendiculariter',
  'transversim',
  'diagonios',
];

const DEFAULT_SPELL_ID = 'IV:BCE';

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

function deriveReadingMode(letters: readonly LullLetter[]): KircherReadingMode {
  if (letters.length === 3 && letters[0] === letters[1] && letters[1] === letters[2]) {
    return 'diagonios';
  }
  if (letters.length >= 2 && letters[0] === letters[1]) {
    return 'diagonios';
  }
  let sum = 0;
  for (const letter of letters) {
    sum += getAlphabetEntry(letter).index;
  }
  return READING_MODES[sum % READING_MODES.length] ?? 'perpendiculariter';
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
  if (figure === 'III') {
    return `III:${code}:${polarity === 'forward' ? 'F' : 'R'}`;
  }
  const base = polarity === 'forward' ? `IV:${code}` : `IV:${code}:R`;
  if (readingMode !== undefined && readingMode !== deriveReadingMode(letters)) {
    const modeCode =
      readingMode === 'perpendiculariter' ? 'P' : readingMode === 'transversim' ? 'T' : 'D';
    return `${base}:${modeCode}`;
  }
  return base;
}

export function enumerateAllSpellInputs(): readonly SpellInput[] {
  const inputs: SpellInput[] = [];

  // Figure A: 9 primordial dignities (ordinals 0..8)
  for (const letter of LULL_LETTERS) {
    inputs.push({
      figure: 'A',
      letters: [letter],
      polarity: 'forward',
      readingMode: 'perpendiculariter',
    });
  }

  // Figure III polarized: 36 pairs * 2 polarities = 72 spells (ordinals 9..80)
  for (let i = 0; i < LULL_LETTERS.length; i += 1) {
    const a = LULL_LETTERS[i];
    if (!a) continue;
    for (let j = i + 1; j < LULL_LETTERS.length; j += 1) {
      const b = LULL_LETTERS[j];
      if (!b) continue;
      inputs.push({
        figure: 'III',
        letters: [a, b],
        polarity: 'forward',
        readingMode: deriveReadingMode([a, b]),
      });
      inputs.push({
        figure: 'III',
        letters: [b, a],
        polarity: 'reverse',
        readingMode: deriveReadingMode([b, a]),
      });
    }
  }

  // Kircher 9-Abacus / Figure IV: 9 * 9 * 9 = 729 triads (ordinals 81..809)
  for (const outer of LULL_LETTERS) {
    for (const medium of LULL_LETTERS) {
      for (const inner of LULL_LETTERS) {
        inputs.push({
          figure: 'IV',
          letters: [outer, medium, inner],
          polarity: 'forward',
          readingMode: deriveReadingMode([outer, medium, inner]),
        });
      }
    }
  }

  return inputs;
}

const ORDINAL_BY_ID = new Map<string, number>();
let cachedAllInputs: readonly SpellInput[] | null = null;
let cachedAllSpells: readonly BedrockSpellSpec[] | null = null;
let cachedSpellsById: Map<string, BedrockSpellSpec> | null = null;

function ensureOrdinalIndex(): readonly SpellInput[] {
  if (cachedAllInputs !== null) return cachedAllInputs;
  const inputs = enumerateAllSpellInputs();
  inputs.forEach((input, idx) => {
    ORDINAL_BY_ID.set(deriveCanonicalId(input.figure, input.letters, input.polarity), idx);
  });
  cachedAllInputs = inputs;
  return inputs;
}

function buildDeliveryModifier(delivery: DeliveryTopology): {
  rangeMult: number;
  radiusMult: number;
  powerMult: number;
} {
  switch (delivery) {
    case 'trident_split':
      return { rangeMult: 1.0, radiusMult: 0.9, powerMult: 0.92 };
    case 'harmonic_chain':
      return { rangeMult: 1.15, radiusMult: 1.1, powerMult: 0.95 };
    case 'radial_repulsor':
      return { rangeMult: 0.75, radiusMult: 1.25, powerMult: 0.95 };
    case 'kircher_beam':
      return { rangeMult: 1.45, radiusMult: 0.8, powerMult: 1.15 };
    case 'refraction_field':
      return { rangeMult: 1.05, radiusMult: 1.15, powerMult: 0.85 };
    case 'focal_detonation':
      return { rangeMult: 1.2, radiusMult: 1.1, powerMult: 1.1 };
    case 'amplified_dome':
      return { rangeMult: 0.85, radiusMult: 1.35, powerMult: 0.95 };
    case 'mirror_self':
      return { rangeMult: 0.65, radiusMult: 1.05, powerMult: 1.05 };
    case 'precision_siphon':
      return { rangeMult: 1.25, radiusMult: 0.7, powerMult: 1.4 };
  }
}

function buildReadingModeModifier(readingMode: KircherReadingMode): {
  rangeBonus: number;
  radiusBonus: number;
  durationBonus: number;
  label: string;
  doctrinePt: string;
} {
  switch (readingMode) {
    case 'perpendiculariter':
      return {
        rangeBonus: 0,
        radiusBonus: 0,
        durationBonus: 20,
        label: 'Perpendicular',
        doctrinePt:
          'Leitura Perpendicular (Epizeucticon): encadeia a coluna do Ábaco ao próximo princípio.',
      };
    case 'transversim':
      return {
        rangeBonus: 2,
        radiusBonus: 0.5,
        durationBonus: 0,
        label: 'Transversal',
        doctrinePt:
          'Leitura Transversal: atravessa o ábaco em linha horizontal reunindo nove provas sobre o mesmo efeito.',
      };
    case 'diagonios':
      return {
        rangeBonus: 3,
        radiusBonus: -0.25,
        durationBonus: 40,
        label: 'Diagonal',
        doctrinePt:
          'Leitura Diagonal (Equiparância): evita tautologia mediante os 162 termos redutíveis de Kircher (AMS I p. 379).',
      };
  }
}

function buildScholasticStudy(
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
  const elSpec = ELEMENT_QUALITIES[outer.element];
  const readingMod = buildReadingModeModifier(readingMode);

  const outerTerms = getReducibleTermPair(outerLetter, med.index);
  const innerTerms = getReducibleTermPair(innerLetter, outer.index + med.index);

  const inRectoTerm = `${outer.principlePt} (${kOuter.kircherSymbol}: ${outerTerms.natural})`;
  const inObliquoTerm = `${inner.principlePt} (${kInner.kircherSymbol}: ${innerTerms.moral})`;
  const binaryReadingPt =
    outerLetter === innerLetter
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
    readingModeDoctrinePt: readingMod.doctrinePt,
    synergyDoctrinePt,
  };
}

export function synthesizeBedrockSpell(
  input: SpellInput,
  explicitOrdinal?: number,
): BedrockSpellSpec {
  ensureOrdinalIndex();
  const { figure, letters, polarity } = input;

  if (figure === 'A' && letters.length !== 1) {
    throw new Error(`Figure A requires exactly 1 letter, got ${letters.length}.`);
  }
  if (figure === 'III' && (letters.length !== 2 || letters[0] === letters[1])) {
    throw new Error(`Figure III requires 2 distinct letters, got ${letters.join('')}.`);
  }
  if (figure === 'IV' && letters.length !== 3) {
    throw new Error(`Figure IV/Abacus requires exactly 3 letters, got ${letters.length}.`);
  }

  const outerLetter = letters[0];
  if (!outerLetter) {
    throw new Error('Spell input must contain at least one letter.');
  }
  const mediumLetter: LullLetter = letters[1] ?? outerLetter;
  const innerLetter: LullLetter = letters[2] ?? mediumLetter;

  const outerEntry = getAlphabetEntry(outerLetter);
  const medEntry = getAlphabetEntry(mediumLetter);
  const innerEntry = getAlphabetEntry(innerLetter);
  const kOuter = getKircherEntry(outerLetter);
  const kMed = getKircherEntry(mediumLetter);
  const kInner = getKircherEntry(innerLetter);

  const triangle = getFigureTTriangleOfLetter(mediumLetter);
  const archetype = getArchetypeFor(outerLetter, triangle.id);

  const chamberCode = letters.join('');
  const readingMode = input.readingMode ?? deriveReadingMode(letters);
  const resonance = computeResonance(letters);
  const id = deriveCanonicalId(figure, letters, polarity, readingMode);
  const canonicalLookupId = deriveCanonicalId(figure, letters, 'forward');
  const resolvedOrdinal =
    explicitOrdinal ?? ORDINAL_BY_ID.get(id) ?? ORDINAL_BY_ID.get(canonicalLookupId);
  if (resolvedOrdinal === undefined) {
    throw new Error(`Unable to resolve canonical ordinal for spell ${id}.`);
  }
  const ordinalIndex = resolvedOrdinal;

  const synergy = figure === 'IV' ? getSynergyByCode(chamberCode) : null;

  const domainOp = outerEntry.domainOp;
  const delivery: DeliveryTopology = figure === 'A' ? 'mirror_self' : medEntry.delivery;
  const targetMod: TargetConsequence = figure === 'A' ? outerEntry.targetMod : innerEntry.targetMod;

  const deliveryMod = buildDeliveryModifier(delivery);
  const readingMod = buildReadingModeModifier(readingMode);
  const resonanceMult =
    resonance === 'triplicatio' ? 1.35 : resonance === 'duplicatio' ? 1.18 : 1.0;
  const figureMult = figure === 'IV' ? 1.12 : figure === 'III' ? 1.0 : 0.9;
  const polarityPowerBonus = polarity === 'reverse' ? 1.06 : 1.0;
  const synergyPowerMult = synergy?.powerMultiplier ?? 1.0;

  const power = Number(
    (
      ((outerEntry.basePower + medEntry.basePower * 0.3 + innerEntry.basePower * 0.2) / 1.5) *
      deliveryMod.powerMult *
      resonanceMult *
      figureMult *
      polarityPowerBonus *
      synergyPowerMult
    ).toFixed(2),
  );

  const range = Number(
    Math.max(
      4,
      Math.min(
        26,
        (outerEntry.baseRange * 0.6 + medEntry.baseRange * 0.4) * deliveryMod.rangeMult +
          readingMod.rangeBonus,
      ),
    ).toFixed(2),
  );

  const radius = Number(
    Math.max(
      2,
      Math.min(
        10,
        (outerEntry.baseRadius * 0.65 + innerEntry.baseRadius * 0.35) * deliveryMod.radiusMult +
          readingMod.radiusBonus +
          (synergy?.radiusBonus ?? 0) +
          (targetMod === 'terrain_focus' ? 1.0 : 0),
      ),
    ).toFixed(2),
  );

  const durationTicks = Math.max(
    40,
    Math.round(
      ((outerEntry.baseDurationTicks + innerEntry.baseDurationTicks) * 0.5 +
        readingMod.durationBonus) *
        (targetMod === 'temporal_extend' ? 1.35 : 1.0),
    ),
  );

  const rawFocus =
    outerEntry.baseFocusCost * 0.55 +
    medEntry.baseFocusCost * 0.25 +
    innerEntry.baseFocusCost * 0.2 +
    (figure === 'IV' ? 4 : figure === 'III' ? 1 : -2) +
    (resonance === 'triplicatio' ? 3 : 0);
  const focusCost = Math.max(8, Math.round(rawFocus * (1 - (synergy?.focusDiscount ?? 0))));

  const cooldownTicks = Math.max(
    20,
    Math.round(
      outerEntry.baseCooldownTicks * 0.6 +
        medEntry.baseCooldownTicks * 0.4 +
        (synergy !== null ? 10 : 0),
    ),
  );

  const kircherNotation =
    figure === 'A'
      ? kOuter.kircherSymbol
      : figure === 'III'
        ? `${kOuter.kircherSymbol}.${kMed.kircherSymbol}`
        : `${kOuter.kircherSymbol}.${kMed.kircherSymbol}.${kInner.kircherSymbol}`;

  const polarityTagPt = polarity === 'reverse' ? ' (Inversa)' : '';
  const polarityTagLat = polarity === 'reverse' ? ' [Inversa]' : '';

  const outerRed = getReducibleTermPair(outerLetter, medEntry.index);
  const innerRed = getReducibleTermPair(innerLetter, outerEntry.index + medEntry.index * 2);

  let latinName: string;
  let ptName: string;
  let propositionLatin: string;
  let propositionPt: string;

  if (figure === 'A') {
    latinName = `${outerEntry.principleLatin} Primordialis [${chamberCode}]`;
    ptName = `${outerEntry.principlePt} Primordial [${chamberCode}]`;
    propositionLatin = `${outerEntry.correlatives.activeLatin} agit ${outerEntry.correlatives.passiveLatin} per ${outerEntry.correlatives.actLatin}.`;
    propositionPt = `O ${outerEntry.correlatives.activePt} realiza ${outerEntry.correlatives.actPt} sobre o ${outerEntry.correlatives.passivePt}.`;
  } else if (figure === 'III') {
    latinName = `${outerEntry.principleLatin} (${medEntry.relativeLatin}) [${chamberCode}]${polarityTagLat}`;
    ptName = `${archetype.titlePt}: ${outerEntry.principlePt} → ${medEntry.principlePt} [${chamberCode}]${polarityTagPt}`;
    propositionLatin = `${outerEntry.principleLatin} in recto, ${medEntry.principleLatin} in obliquo (${polarity === 'reverse' ? 'inversa' : 'directa'}).`;
    propositionPt = `${outerEntry.principlePt} (${outerRed.natural}) opera sobre ${medEntry.principlePt} (${medEntry.correlatives.passivePt}) via ${medEntry.relativePt}.`;
  } else {
    const synPrefix = synergy !== null ? `${synergy.ptTitle} — ` : `${archetype.titlePt} — `;
    const synLatPrefix =
      synergy !== null ? `${synergy.latinTitle} — ` : `${archetype.latinTitle} — `;
    const nonTautologicalTag =
      outerLetter === innerLetter
        ? `${outerRed.natural} / ${innerRed.moral}`
        : innerEntry.principlePt;
    latinName = `${synLatPrefix}${outerEntry.principleLatin} per ${medEntry.relativeLatin} ad ${innerEntry.principleLatin} [${chamberCode}]${polarityTagLat}`;
    ptName = `${synPrefix}${outerEntry.principlePt} (${medEntry.relativePt}) → ${nonTautologicalTag} [${chamberCode}]${polarityTagPt}`;
    propositionLatin = `${outerEntry.correlatives.activeLatin} per ${medEntry.relAdjLatin} ad ${innerEntry.principleLatin} (${readingMode}).`;
    propositionPt = `${outerEntry.principlePt} (${outerRed.natural}) mediada por ${medEntry.relativePt} manifesta ${innerRed.moral} [${readingMod.label}].`;
  }

  const primaryRgb =
    polarity === 'forward'
      ? mixRgb(outerEntry.primaryRgb, medEntry.primaryRgb, 0.25)
      : mixRgb(medEntry.secondaryRgb, outerEntry.primaryRgb, 0.35);
  const secondaryRgb =
    polarity === 'forward'
      ? mixRgb(medEntry.secondaryRgb, innerEntry.secondaryRgb, 0.45)
      : mixRgb(innerEntry.primaryRgb, outerEntry.secondaryRgb, 0.4);

  const particlePreset = synergy?.particlePreset ?? archetype.particlePreset;
  const particleArms =
    3 +
    ((outerEntry.index + medEntry.index + innerEntry.index) % 6) +
    (resonance === 'duplicatio' ? 1 : resonance === 'triplicatio' ? 2 : 0);
  const particleSpinDeg =
    (polarity === 'forward' ? 1 : -1) *
    (45 + ((outerEntry.index * 17 + medEntry.index * 13 + innerEntry.index * 11) % 95));
  const particleHeight = Number(
    (2.2 + (innerEntry.index % 4) * 0.55 + (resonance === 'triplicatio' ? 0.8 : 0)).toFixed(2),
  );

  const soundId = synergy?.soundId ?? archetype.primarySoundId;
  const secondarySoundId = synergy?.secondarySoundId ?? archetype.secondarySoundId;
  const soundPitch = computeHarmonicPitch(letters, polarity);
  const secondarySoundPitch = Number(
    Math.max(0.5, Math.min(2.0, soundPitch + archetype.secondarySoundPitchOffset)).toFixed(3),
  );

  const epizeucticonNextLetter = getEpizeucticon(outerLetter).nextAbacusLetter;
  const effectSummary =
    synergy !== null
      ? `${synergy.description} | Arquétipo: ${archetype.titlePt}. ${innerEntry.targetSummary}.`
      : `${archetype.practicalSummaryPt} Entrega: ${medEntry.deliverySummary}. Alvo: ${innerEntry.targetSummary}.`;

  const scholasticStudy = buildScholasticStudy(
    outerLetter,
    mediumLetter,
    innerLetter,
    readingMode,
    synergy?.doctrineNotePt ?? null,
  );

  const mechanicalSignature = [
    figure,
    archetype.id,
    domainOp,
    delivery,
    targetMod,
    polarity,
    resonance,
    readingMode,
    power,
    radius,
    range,
    durationTicks,
    synergy?.id ?? 'none',
  ].join('|');

  return {
    ordinalIndex,
    id,
    chamberCode,
    kircherNotation,
    figure,
    letters: [...letters],
    polarity,
    readingMode,
    resonance,
    latinName,
    ptName,
    propositionLatin,
    propositionPt,
    effectSummary,
    domainOp,
    delivery,
    targetMod,
    archetypeId: archetype.id,
    archetypeTitlePt: archetype.titlePt,
    offhandHintPt: archetype.offhandHintPt,
    glyphCellIndex: outerEntry.index,
    synergyId: synergy?.id ?? null,
    synergyTitle: synergy?.ptTitle ?? null,
    element: outerEntry.element,
    focusCost,
    cooldownTicks,
    range,
    radius,
    power,
    durationTicks,
    primaryRgb,
    secondaryRgb,
    particlePreset,
    particleArms,
    particleSpinDeg,
    particleHeight,
    soundId,
    secondarySoundId,
    soundPitch,
    secondarySoundPitch,
    epizeucticonNextLetter,
    moralVirtue: medEntry.letter,
    moralVice: innerEntry.letter,
    epistemicQuestion: outerEntry.questionLatin,
    scholasticStudy,
    mechanicalSignature,
  };
}

export function getAllSpells(): readonly BedrockSpellSpec[] {
  if (cachedAllSpells !== null) return cachedAllSpells;
  const inputs = ensureOrdinalIndex();
  const spells = inputs.map((input, idx) => synthesizeBedrockSpell(input, idx));
  const map = new Map<string, BedrockSpellSpec>();
  for (const spell of spells) {
    map.set(spell.id, spell);
  }
  cachedAllSpells = spells;
  cachedSpellsById = map;
  return spells;
}

export function getSpellByOrdinal(ordinal: number): BedrockSpellSpec | null {
  const all = getAllSpells();
  if (!Number.isInteger(ordinal) || ordinal < 0 || ordinal >= all.length) {
    return null;
  }
  return all[ordinal] ?? null;
}

export function getSpellById(id: string): BedrockSpellSpec | null {
  getAllSpells();
  const exact = cachedSpellsById?.get(id);
  if (exact) return exact;
  return parseSpellCode(id);
}

export function getDefaultSpell(): BedrockSpellSpec {
  return (
    getSpellById(DEFAULT_SPELL_ID) ??
    synthesizeBedrockSpell({
      figure: 'IV',
      letters: ['B', 'C', 'E'],
      polarity: 'forward',
    })
  );
}

export function invertSpellPolarity(spell: BedrockSpellSpec): BedrockSpellSpec {
  const nextPolarity: EvacuationPolarity = spell.polarity === 'forward' ? 'reverse' : 'forward';
  if (spell.figure === 'A') {
    return synthesizeBedrockSpell(
      {
        figure: 'A',
        letters: spell.letters,
        polarity: nextPolarity,
        readingMode: spell.readingMode,
      },
      spell.ordinalIndex,
    );
  }
  if (spell.figure === 'III') {
    const [a, b] = spell.letters;
    if (!a || !b) return spell;
    const swapped: readonly LullLetter[] = [b, a];
    const swappedId = deriveCanonicalId('III', swapped, nextPolarity);
    const ord = ORDINAL_BY_ID.get(swappedId);
    return ord !== undefined
      ? (getSpellByOrdinal(ord) ?? spell)
      : synthesizeBedrockSpell({
          figure: 'III',
          letters: swapped,
          polarity: nextPolarity,
          readingMode: spell.readingMode,
        });
  }
  return synthesizeBedrockSpell(
    {
      figure: 'IV',
      letters: spell.letters,
      polarity: nextPolarity,
      readingMode: spell.readingMode,
    },
    spell.ordinalIndex,
  );
}

export function parseSpellCode(raw: string): BedrockSpellSpec | null {
  const cleaned = raw.trim().toUpperCase().replace(/\s+/g, '');
  if (!cleaned) return null;

  const parts = cleaned.split(':');
  if (parts.length >= 2) {
    const fig = parts[0];
    const lettersPart = parts[1] ?? '';
    const polPart = parts[2];
    const modePart = parts[3];
    const parsedLetters: LullLetter[] = [];
    for (const ch of lettersPart) {
      if (!isLullLetter(ch)) return null;
      parsedLetters.push(ch);
    }
    if (fig === 'A' && parsedLetters.length === 1) {
      if (parts.length > 3) return null;
      if (polPart !== undefined && polPart !== 'F' && polPart !== 'R' && polPart !== 'REV') {
        return null;
      }
      const aPol: EvacuationPolarity = polPart === 'R' || polPart === 'REV' ? 'reverse' : 'forward';
      return synthesizeBedrockSpell({ figure: 'A', letters: parsedLetters, polarity: aPol });
    }
    if (fig === 'III' && parsedLetters.length === 2) {
      if (parts.length > 3) return null;
      const [a, b] = parsedLetters;
      if (!a || !b || a === b) return null;
      const isDescending = getAlphabetEntry(a).index > getAlphabetEntry(b).index;
      if (polPart === 'F' && isDescending) return null;
      if ((polPart === 'R' || polPart === 'REV') && !isDescending) return null;
      const effectivePol: EvacuationPolarity = isDescending ? 'reverse' : 'forward';
      return synthesizeBedrockSpell({
        figure: 'III',
        letters: parsedLetters,
        polarity: effectivePol,
      });
    }
    if (fig === 'IV' && parsedLetters.length === 3) {
      if (parts.length > 4) return null;
      if (
        polPart !== undefined &&
        polPart !== 'F' &&
        polPart !== 'R' &&
        polPart !== 'REV' &&
        polPart !== 'P' &&
        polPart !== 'T' &&
        polPart !== 'D'
      ) {
        return null;
      }
      const modeToken = polPart === 'P' || polPart === 'T' || polPart === 'D' ? polPart : modePart;
      let readingMode: KircherReadingMode | undefined;
      if (modeToken === 'P') readingMode = 'perpendiculariter';
      else if (modeToken === 'T') readingMode = 'transversim';
      else if (modeToken === 'D') readingMode = 'diagonios';
      else if (modeToken !== undefined) return null;
      const ivPol: EvacuationPolarity =
        polPart === 'R' || polPart === 'REV' ? 'reverse' : 'forward';
      return synthesizeBedrockSpell(
        readingMode !== undefined
          ? { figure: 'IV', letters: parsedLetters, polarity: ivPol, readingMode }
          : { figure: 'IV', letters: parsedLetters, polarity: ivPol },
      );
    }
    return null;
  }

  const hasReverseSuffix = cleaned.endsWith('-');
  const letterStr = hasReverseSuffix ? cleaned.slice(0, -1) : cleaned;
  if (letterStr.length < 1 || letterStr.length > 3) return null;

  const letters: LullLetter[] = [];
  for (const ch of letterStr) {
    if (!isLullLetter(ch)) return null;
    letters.push(ch);
  }

  const polarity: EvacuationPolarity = hasReverseSuffix ? 'reverse' : 'forward';
  if (letters.length === 1) {
    return synthesizeBedrockSpell({ figure: 'A', letters, polarity });
  }
  if (letters.length === 2) {
    const [a, b] = letters;
    if (!a || !b || a === b) return null;
    const isDescending = getAlphabetEntry(a).index > getAlphabetEntry(b).index;
    if (hasReverseSuffix) {
      const normalizedLetters: readonly [LullLetter, LullLetter] = isDescending ? [a, b] : [b, a];
      return synthesizeBedrockSpell({
        figure: 'III',
        letters: normalizedLetters,
        polarity: 'reverse',
      });
    }
    const effectivePol: EvacuationPolarity = isDescending ? 'reverse' : 'forward';
    return synthesizeBedrockSpell({ figure: 'III', letters, polarity: effectivePol });
  }
  return synthesizeBedrockSpell({ figure: 'IV', letters, polarity });
}
