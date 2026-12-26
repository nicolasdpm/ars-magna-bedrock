import { describe, expect, it } from 'vitest';
import {
  getVirtueViceCell,
  KIRCHER_ALPHABET,
  KIRCHER_EPIZEUCTICA,
  KIRCHER_QUESTIONS,
} from '../src/domain/kircherCanon.js';
import { FIGURE_T_TRIANGLES, LULL_ALPHABET } from '../src/domain/lullianCanon.js';
import { HERMETIC_SYNERGIES } from '../src/domain/synergies.js';
import {
  ABACUS_729_COUNT,
  FIGURE_A_COUNT,
  FIGURE_III_POLARIZED_COUNT,
  LULL_LETTERS,
  TOTAL_SPELL_COUNT,
} from '../src/domain/types.js';
import {
  enumerateAllSpellInputs,
  getAllSpells,
  getSpellById,
  invertSpellPolarity,
  parseSpellCode,
} from '../src/engine/combinatorialEngine.js';

describe('Ars Magna Combinatorial Engine (810 spells)', () => {
  it('enforces authentic 9-letter alphabet B-K (without J), Figure T, Kircher Questions and Epizeuctica', () => {
    expect(LULL_LETTERS).toEqual(['B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'K']);
    expect(LULL_ALPHABET).toHaveLength(9);
    expect(LULL_ALPHABET.some((e) => (e.letter as string) === 'J')).toBe(false);
    expect(FIGURE_T_TRIANGLES.map((t) => t.code)).toEqual(['BEH', 'CFI', 'DGK']);
    expect(KIRCHER_ALPHABET).toHaveLength(9);
    expect(KIRCHER_QUESTIONS).toHaveLength(9);
    expect(KIRCHER_QUESTIONS[0]?.latin).toBe('Utrum?');
    expect(KIRCHER_QUESTIONS[8]?.latin).toBe('Quomodo / Cum quo?');
    expect(KIRCHER_EPIZEUCTICA).toHaveLength(9);
    expect(KIRCHER_EPIZEUCTICA[8]?.nextAbacusLetter).toBe('B');
  });

  it('validates the full 9x9 Virtue x Vice Matrix', () => {
    const keys = new Set<string>();
    for (const vice of LULL_LETTERS) {
      for (const virtue of LULL_LETTERS) {
        const cell = getVirtueViceCell(vice, virtue);
        keys.add(cell.cellKey);
        expect(cell.damageMultiplier).toBeGreaterThanOrEqual(1.15);
        if (vice === virtue) {
          expect(cell.isDirectOpposition).toBe(true);
          expect(cell.damageMultiplier).toBe(1.75);
        }
      }
    }
    expect(keys.size).toBe(81);
  });

  it('enumerates exactly 810 spells (9 + 72 + 729) with strict mechanical injectivity', () => {
    const inputs = enumerateAllSpellInputs();
    expect(inputs).toHaveLength(TOTAL_SPELL_COUNT);

    const spells = getAllSpells();
    expect(spells).toHaveLength(810);
    expect(spells.filter((s) => s.figure === 'A')).toHaveLength(FIGURE_A_COUNT);
    expect(spells.filter((s) => s.figure === 'III')).toHaveLength(FIGURE_III_POLARIZED_COUNT);
    expect(spells.filter((s) => s.figure === 'IV')).toHaveLength(ABACUS_729_COUNT);

    const uniqueIds = new Set(spells.map((s) => s.id));
    const uniquePtNames = new Set(spells.map((s) => s.ptName));
    const uniqueLatinNames = new Set(spells.map((s) => s.latinName));
    const uniqueSignatures = new Set(spells.map((s) => s.mechanicalSignature));

    expect(uniqueIds.size).toBe(810);
    expect(uniquePtNames.size).toBe(810);
    expect(uniqueLatinNames.size).toBe(810);
    expect(uniqueSignatures.size).toBe(810);

    for (const spell of spells) {
      expect(spell.id.length).toBeGreaterThanOrEqual(3);
      expect(spell.ptName.length).toBeGreaterThan(5);
      expect(spell.latinName.length).toBeGreaterThan(5);
      expect(spell.focusCost).toBeGreaterThan(0);
      expect(spell.cooldownTicks).toBeGreaterThan(0);
      expect(Number.isFinite(spell.power) && spell.power > 0).toBe(true);
      expect(Number.isFinite(spell.range) && spell.range > 0).toBe(true);
      expect(Number.isFinite(spell.radius) && spell.radius > 0).toBe(true);
      expect(
        Number.isFinite(spell.soundPitch) && spell.soundPitch >= 0.5 && spell.soundPitch <= 2,
      ).toBe(true);

      for (const rgb of [spell.primaryRgb, spell.secondaryRgb]) {
        expect(rgb.r).toBeGreaterThanOrEqual(0);
        expect(rgb.r).toBeLessThanOrEqual(1);
        expect(rgb.g).toBeGreaterThanOrEqual(0);
        expect(rgb.g).toBeLessThanOrEqual(1);
        expect(rgb.b).toBeGreaterThanOrEqual(0);
        expect(rgb.b).toBeLessThanOrEqual(1);
      }
    }
  });

  it('resolves all 27 Hermetic Great Synergies accurately', () => {
    expect(HERMETIC_SYNERGIES).toHaveLength(27);
    const seen = new Set<string>();
    for (const syn of HERMETIC_SYNERGIES) {
      const spell = getSpellById(`IV:${syn.code}`);
      expect(spell).not.toBeNull();
      expect(spell?.synergyId).toBe(syn.id);
      expect(spell?.synergyTitle).toBe(syn.ptTitle);
      seen.add(syn.id);
    }
    expect(seen.size).toBe(27);
  });

  it('parses shorthand and canonical codes and rejects invalid inputs (including J)', () => {
    expect(parseSpellCode('b')?.id).toBe('A:B');
    expect(parseSpellCode('BC')?.id).toBe('III:BC:F');
    expect(parseSpellCode('CB')?.id).toBe('III:CB:R');
    expect(parseSpellCode('BCE')?.synergyId).toBe('alae_angeli');
    expect(parseSpellCode('IV:BCD:R')?.polarity).toBe('reverse');

    expect(parseSpellCode('J')).toBeNull();
    expect(parseSpellCode('BB')).toBeNull();
    expect(parseSpellCode('BCDE')).toBeNull();
    expect(parseSpellCode('III:CB:F')).toBeNull();
    expect(parseSpellCode('III:BC:R')).toBeNull();
    expect(parseSpellCode('IV:BCE:F:D:EXTRA')).toBeNull();
    expect(parseSpellCode('III:BC:F:EXTRA')).toBeNull();
    expect(parseSpellCode('A:B:R:EXTRA')).toBeNull();
    expect(parseSpellCode('')).toBeNull();

    const modeRoundTrip = parseSpellCode('IV:BCE:F:D');
    expect(modeRoundTrip?.readingMode).toBe('diagonios');
    expect(getSpellById(modeRoundTrip?.id ?? '')?.readingMode).toBe('diagonios');

    const bc = getSpellById('III:BC:F');
    expect(bc).not.toBeNull();
    if (bc) {
      const inverted = invertSpellPolarity(bc);
      expect(inverted.id).toBe('III:CB:R');
      expect(inverted.polarity).toBe('reverse');
    }
  });
});
