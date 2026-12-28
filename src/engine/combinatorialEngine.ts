import { getAlphabetEntry, isLullLetter } from '../domain/lullianCanon.js';
import {
  type BedrockSpellSpec,
  type EvacuationPolarity,
  type FigureKind,
  type KircherReadingMode,
  LULL_LETTERS,
  type LullLetter,
  type SpellInput,
} from '../domain/types.js';
import {
  deriveCanonicalId,
  deriveReadingMode,
  getRegistrySpells,
  lookupSpellByCode,
  lookupSpellById,
  lookupSpellByOrdinal,
} from './spellRegistry.js';

export { deriveCanonicalId, deriveReadingMode } from './spellRegistry.js';

const DEFAULT_SPELL_ID = 'IV:BCE';

export function applyReadingMode(
  spell: BedrockSpellSpec,
  readingMode: KircherReadingMode,
): BedrockSpellSpec {
  if (readingMode === spell.readingMode) return spell;

  const powerMult =
    readingMode === 'diagonios' ? 1.15 : readingMode === 'perpendiculariter' ? 1.05 : 1.0;
  const rangeBonus =
    readingMode === 'perpendiculariter' ? 3 : readingMode === 'transversim' ? 2 : 0;
  const radiusBonus =
    readingMode === 'transversim' ? 1.0 : readingMode === 'diagonios' ? 0.25 : -0.25;
  const durationBonus =
    readingMode === 'perpendiculariter' ? 40 : readingMode === 'diagonios' ? 20 : 0;

  const doctrine =
    readingMode === 'perpendiculariter'
      ? 'Leitura Perpendicular (Epizeucticon): aprofunda a coluna vertical com maior alcance e duração.'
      : readingMode === 'transversim'
        ? 'Leitura Transversal: atravessa horizontalmente a matriz do Ábaco combinando integralmente operação primária e secundária.'
        : 'Leitura Diagonal (Equiparância): evita tautologia via 162 termos redutíveis de Kircher (AMS I p. 379), elevando potência e eco harmônico.';

  const id = deriveCanonicalId(spell.figure, spell.letters, spell.polarity, readingMode);

  return {
    ...spell,
    id,
    readingMode,
    power: Number((spell.power * powerMult).toFixed(2)),
    range: Number(Math.max(4, Math.min(26, spell.range + rangeBonus)).toFixed(2)),
    radius: Number(Math.max(2, Math.min(10, spell.radius + radiusBonus)).toFixed(2)),
    durationTicks: Math.max(40, spell.durationTicks + durationBonus),
    scholasticStudy: {
      ...spell.scholasticStudy,
      readingModeDoctrinePt: doctrine,
    },
    mechanicalSignature: [
      spell.figure,
      spell.polarity,
      readingMode,
      spell.resonance,
      spell.behavioralSignature,
    ].join('|'),
  };
}

export function enumerateAllSpellInputs(): readonly SpellInput[] {
  return getRegistrySpells().map((s) => ({
    figure: s.figure,
    letters: s.letters,
    polarity: s.polarity,
    readingMode: s.readingMode,
  }));
}

export function getAllSpells(): readonly BedrockSpellSpec[] {
  return getRegistrySpells();
}

export function getSpellByOrdinal(ordinal: number): BedrockSpellSpec | null {
  return lookupSpellByOrdinal(ordinal);
}

export function resolveSpellByIndex(ordinal: number): BedrockSpellSpec | null {
  return lookupSpellByOrdinal(ordinal);
}

export function resolveFigureA(letter: LullLetter): BedrockSpellSpec | null {
  return lookupSpellById(`A:${letter}`);
}

export function resolveFigureT(letter: LullLetter): BedrockSpellSpec | null {
  return lookupSpellById(`T:${letter}`);
}

export function resolveFigureIII(a: LullLetter, b: LullLetter): BedrockSpellSpec | null {
  if (a === b) return null;
  const isDescending = getAlphabetEntry(a).index > getAlphabetEntry(b).index;
  const polarity: EvacuationPolarity = isDescending ? 'reverse' : 'forward';
  return lookupSpellById(deriveCanonicalId('III', [a, b], polarity));
}

/** The chamber as authored in the Abacus, whatever its polarity (74 of the 729 are reverse). */
function lookupFigureIV(letters: readonly LullLetter[]): BedrockSpellSpec | null {
  return lookupSpellByCode(`IV:${letters.join('')}`);
}

export function resolveFigureIV(
  outer: LullLetter,
  medium: LullLetter,
  inner: LullLetter,
  readingMode?: KircherReadingMode,
): BedrockSpellSpec | null {
  const base = lookupFigureIV([outer, medium, inner]);
  if (!base) return null;
  return readingMode ? applyReadingMode(base, readingMode) : base;
}

export function synthesizeBedrockSpell(
  input: SpellInput,
  _explicitOrdinal?: number,
): BedrockSpellSpec {
  const { figure, letters, polarity } = input;
  const readingMode = input.readingMode ?? deriveReadingMode(letters);

  if (figure === 'A') {
    if (letters.length !== 1) {
      throw new Error(`Figure A requires exactly 1 letter, got ${letters.length}.`);
    }
    const base = lookupSpellById(`A:${letters[0]}`);
    if (!base) throw new Error(`Unknown Figure A spell: ${letters.join('')}`);
    const polarized = polarity === base.polarity ? base : invertSpellPolarity(base);
    return applyReadingMode(polarized, readingMode);
  }

  if (figure === 'T') {
    if (letters.length !== 1) {
      throw new Error(`Figure T requires exactly 1 letter, got ${letters.length}.`);
    }
    const base = lookupSpellById(`T:${letters[0]}`);
    if (!base) throw new Error(`Unknown Figure T spell: ${letters.join('')}`);
    const polarized = polarity === base.polarity ? base : invertSpellPolarity(base);
    return applyReadingMode(polarized, readingMode);
  }

  if (figure === 'III') {
    if (letters.length !== 2 || letters[0] === letters[1]) {
      throw new Error(`Figure III requires 2 distinct letters, got ${letters.join('')}.`);
    }
    const [a, b] = letters;
    if (!a || !b) throw new Error(`Invalid Figure III letters: ${letters.join('')}`);
    const direct = lookupSpellById(`III:${a}${b}:${polarity === 'forward' ? 'F' : 'R'}`);
    if (direct) return applyReadingMode(direct, readingMode);
    const natural = resolveFigureIII(a, b);
    if (!natural) throw new Error(`Unknown Figure III spell: ${a}${b}`);
    const polarized = polarity === natural.polarity ? natural : invertSpellPolarity(natural);
    return applyReadingMode(polarized, readingMode);
  }

  if (letters.length !== 3) {
    throw new Error(`Figure IV/Abacus requires exactly 3 letters, got ${letters.length}.`);
  }
  const base = lookupFigureIV(letters);
  if (!base) throw new Error(`Unknown Figure IV spell: ${letters.join('')}`);
  const polarized = polarity === base.polarity ? base : invertSpellPolarity(base);
  return applyReadingMode(polarized, readingMode);
}

export function getSpellById(id: string): BedrockSpellSpec | null {
  const exact = lookupSpellById(id) ?? lookupSpellByCode(id);
  if (exact) return exact;
  return parseSpellCode(id);
}

export function resolveSpellByCode(code: string): BedrockSpellSpec | null {
  return parseSpellCode(code);
}

export function getDefaultSpell(): BedrockSpellSpec {
  return lookupSpellById(DEFAULT_SPELL_ID) ?? (getRegistrySpells()[0] as BedrockSpellSpec);
}

export function invertSpellPolarity(spell: BedrockSpellSpec): BedrockSpellSpec {
  const nextPolarity: EvacuationPolarity = spell.polarity === 'forward' ? 'reverse' : 'forward';

  if (spell.figure === 'III') {
    const [a, b] = spell.letters;
    if (!a || !b) return spell;
    const swapped = lookupSpellById(deriveCanonicalId('III', [b, a], nextPolarity));
    if (swapped) return applyReadingMode(swapped, spell.readingMode);
  }

  // Always start from the registered spell, so inverting twice gives back exactly the original.
  const base = lookupSpellByOrdinal(spell.ordinalIndex) ?? spell;
  if (base.polarity === nextPolarity) return applyReadingMode(base, spell.readingMode);

  // 74 chambers of Figure IV are authored in reverse; their inversion is the direct one.
  const [ptSuffix, latinSuffix] =
    nextPolarity === 'reverse' ? ['(Inversa)', '[Inversa]'] : ['(Direta)', '[Directa]'];
  const inverted: BedrockSpellSpec = {
    ...base,
    id: deriveCanonicalId(base.figure, base.letters, nextPolarity),
    polarity: nextPolarity,
    ptName: `${base.ptName} ${ptSuffix}`,
    latinName: `${base.latinName} ${latinSuffix}`,
    power: Number((base.power * 1.06).toFixed(2)),
    particleSpinDeg: base.particleSpinDeg === 0 ? -60 : -base.particleSpinDeg,
    mechanicalSignature: [
      base.figure,
      nextPolarity,
      base.readingMode,
      base.resonance,
      base.behavioralSignature,
    ].join('|'),
  };
  return applyReadingMode(inverted, spell.readingMode);
}

/** True when the spell is the opposite of how its chamber was authored. */
export function isInverted(spell: BedrockSpellSpec): boolean {
  return lookupSpellByOrdinal(spell.ordinalIndex)?.polarity !== spell.polarity;
}

function parseModeToken(token: string | undefined): KircherReadingMode | undefined | 'invalid' {
  if (token === undefined) return undefined;
  if (token === 'P' || token === 'PERPENDICULARITER') return 'perpendiculariter';
  if (token === 'T' || token === 'TRANSVERSIM') return 'transversim';
  if (token === 'D' || token === 'DIAGONIOS') return 'diagonios';
  return 'invalid';
}

export function parseSpellCode(raw: string): BedrockSpellSpec | null {
  const cleaned = raw.trim().toUpperCase().replace(/\s+/g, '');
  if (!cleaned) return null;

  const parts = cleaned.split(':');
  if (parts.length >= 2) {
    const fig = parts[0] as FigureKind | string;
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
      const base = lookupSpellById(`A:${parsedLetters[0]}`);
      if (!base) return null;
      return polPart === 'R' || polPart === 'REV' ? invertSpellPolarity(base) : base;
    }

    if (fig === 'T' && parsedLetters.length === 1) {
      if (parts.length > 3) return null;
      if (polPart !== undefined && polPart !== 'F' && polPart !== 'R' && polPart !== 'REV') {
        return null;
      }
      const base = lookupSpellById(`T:${parsedLetters[0]}`);
      if (!base) return null;
      return polPart === 'R' || polPart === 'REV' ? invertSpellPolarity(base) : base;
    }

    if (fig === 'III' && parsedLetters.length === 2) {
      if (parts.length > 3) return null;
      const [a, b] = parsedLetters;
      if (!a || !b || a === b) return null;
      const isDescending = getAlphabetEntry(a).index > getAlphabetEntry(b).index;
      if (polPart === 'F' && isDescending) return null;
      if ((polPart === 'R' || polPart === 'REV') && !isDescending) return null;
      return resolveFigureIII(a, b);
    }

    if (fig === 'IV' && parsedLetters.length === 3) {
      if (parts.length > 4) return null;
      const base = lookupFigureIV(parsedLetters);
      if (!base) return null;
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
      const parsedMode = parseModeToken(modeToken);
      if (parsedMode === 'invalid') return null;
      // Without F or R, the code means the chamber as authored.
      const polarity: EvacuationPolarity =
        polPart === 'F'
          ? 'forward'
          : polPart === 'R' || polPart === 'REV'
            ? 'reverse'
            : base.polarity;
      const polarized = polarity === base.polarity ? base : invertSpellPolarity(base);
      return parsedMode ? applyReadingMode(polarized, parsedMode) : polarized;
    }

    return null;
  }

  // Shorthand Figura T: TB..TK (with optional trailing '-')
  if (
    cleaned.startsWith('T') &&
    (cleaned.length === 2 || (cleaned.length === 3 && cleaned.endsWith('-')))
  ) {
    const ch = cleaned[1];
    if (ch && isLullLetter(ch)) {
      const base = lookupSpellById(`T:${ch}`);
      if (!base) return null;
      return cleaned.endsWith('-') ? invertSpellPolarity(base) : base;
    }
  }

  const hasReverseSuffix = cleaned.endsWith('-');
  const letterStr = hasReverseSuffix ? cleaned.slice(0, -1) : cleaned;
  if (letterStr.length < 1 || letterStr.length > 3) return null;

  const letters: LullLetter[] = [];
  for (const ch of letterStr) {
    if (!isLullLetter(ch)) return null;
    letters.push(ch);
  }

  if (letters.length === 1) {
    const base = lookupSpellById(`A:${letters[0]}`);
    if (!base) return null;
    return hasReverseSuffix ? invertSpellPolarity(base) : base;
  }

  if (letters.length === 2) {
    const [a, b] = letters;
    if (!a || !b || a === b) return null;
    const isDescending = getAlphabetEntry(a).index > getAlphabetEntry(b).index;
    const pair: readonly [LullLetter, LullLetter] =
      hasReverseSuffix && !isDescending ? [b, a] : [a, b];
    return resolveFigureIII(pair[0], pair[1]);
  }

  // Bare letters mean the chamber as authored; the "-" suffix asks for the reverse one.
  const base = lookupFigureIV(letters);
  if (!base) return null;
  return hasReverseSuffix && base.polarity === 'forward' ? invertSpellPolarity(base) : base;
}

export { LULL_LETTERS };
