import { describe, expect, it } from 'vitest';
import { ARBOR_SCIENTIAE_16 } from '../src/domain/arborScientiae.js';
import {
  getVirtueViceCell,
  KIRCHER_ALPHABET,
  KIRCHER_EPIZEUCTICA,
  KIRCHER_QUESTIONS,
  KIRCHER_REDUCIBLE_TERMS_162,
} from '../src/domain/kircherCanon.js';
import {
  EVACUATION_SUMMARIES_36,
  FIGURE_T_RING_ORDER,
  FIGURE_T_TRIANGLES,
  LULL_ALPHABET,
} from '../src/domain/lullianCanon.js';
import { HERMETIC_SYNERGIES } from '../src/domain/synergies.js';
import {
  ABACUS_729_COUNT,
  FIGURE_A_COUNT,
  FIGURE_III_POLARIZED_COUNT,
  FIGURE_T_COUNT,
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

describe('Ars Magna v3.0 Combinatorial Engine (819 spells)', () => {
  it('enforces authentic B-K alphabet, REAL Figura T (BCD/EFG/HIK), 162 Kircher reducible terms, and 36 Evacuation chapters', () => {
    expect(LULL_LETTERS).toEqual(['B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'K']);
    expect(LULL_ALPHABET).toHaveLength(9);
    expect(LULL_ALPHABET.some((e) => (e.letter as string) === 'J')).toBe(false);
    expect(FIGURE_T_RING_ORDER).toEqual(['B', 'E', 'H', 'C', 'F', 'I', 'D', 'G', 'K']);
    expect(FIGURE_T_TRIANGLES.map((t) => t.code)).toEqual(['BCD', 'EFG', 'HIK']);
    expect(KIRCHER_ALPHABET).toHaveLength(9);
    expect(KIRCHER_QUESTIONS).toHaveLength(9);
    expect(KIRCHER_EPIZEUCTICA).toHaveLength(9);
    expect(KIRCHER_EPIZEUCTICA[8]?.nextAbacusLetter).toBe('B');

    // 162 Kircher Reducible Terms (9 × (9 natural + 9 moral))
    expect(KIRCHER_REDUCIBLE_TERMS_162).toHaveLength(9);
    let totalTerms = 0;
    for (const block of KIRCHER_REDUCIBLE_TERMS_162) {
      expect(block.natural).toHaveLength(9);
      expect(block.moral).toHaveLength(9);
      totalTerms += block.natural.length + block.moral.length;
    }
    expect(totalTerms).toBe(162);

    // 36 Evacuation chapters from Ars Generalis Ultima
    expect(Object.keys(EVACUATION_SUMMARIES_36)).toHaveLength(36);
    expect(EVACUATION_SUMMARIES_36.BC?.chapter).toBe(1);
    expect(EVACUATION_SUMMARIES_36.IK?.chapter).toBe(36);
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

  it('enumerates 819 spells with strict injectivity, 16 Arbores, 36 GPU emitters, and zero tautologies', () => {
    const inputs = enumerateAllSpellInputs();
    expect(inputs).toHaveLength(TOTAL_SPELL_COUNT);

    const spells = getAllSpells();
    expect(spells).toHaveLength(819);
    expect(spells.filter((s) => s.figure === 'A')).toHaveLength(FIGURE_A_COUNT);
    expect(spells.filter((s) => s.figure === 'T')).toHaveLength(FIGURE_T_COUNT);
    expect(spells.filter((s) => s.figure === 'III')).toHaveLength(FIGURE_III_POLARIZED_COUNT);
    expect(spells.filter((s) => s.figure === 'IV')).toHaveLength(ABACUS_729_COUNT);

    expect(ARBOR_SCIENTIAE_16).toHaveLength(16);
    const uniqueIds = new Set(spells.map((s) => s.id));
    const uniquePtNames = new Set(spells.map((s) => s.ptName));
    const uniqueLatinNames = new Set(spells.map((s) => s.latinName));
    const uniqueBodies = new Set(spells.map((s) => s.body));
    const uniqueEffects = new Set(spells.map((s) => s.effectSummary));
    const uniqueArborsUsed = new Set(spells.map((s) => s.arborId));
    const uniqueEmittersUsed = new Set(spells.map((s) => s.particlePreset));

    expect(uniqueIds.size).toBe(819);
    expect(uniquePtNames.size).toBe(819);
    expect(uniqueLatinNames.size).toBe(819);
    expect(uniqueBodies.size).toBe(819);
    expect(uniqueEffects.size).toBe(819);
    expect(uniqueArborsUsed.size).toBe(16);
    expect(uniqueEmittersUsed.size).toBe(36);

    for (const spell of spells) {
      expect(spell.propositionLatin).not.toMatch(/Omne bonum est bonum/i);
      expect(spell.scholasticStudy.sourceCitation.length).toBeGreaterThan(5);
      expect(spell.scholasticStudy.correlativesPt.length).toBeGreaterThan(5);
      expect(spell.offhandHintPt.length).toBeGreaterThan(5);
      expect(spell.glyphCol).toBeGreaterThanOrEqual(0);
      expect(spell.glyphCol).toBeLessThanOrEqual(15);
    }
  });

  it('resolves all 39 unique Hermetic Great Synergies including BCD/EFG/HIK and utility combos', () => {
    expect(HERMETIC_SYNERGIES).toHaveLength(39);
    const seenIds = new Set<string>();
    const seenCodes = new Set<string>();
    for (const syn of HERMETIC_SYNERGIES) {
      const spell = getSpellById(`IV:${syn.code}`);
      expect(spell).not.toBeNull();
      expect(spell?.synergyId).toBe(syn.id);
      expect(spell?.synergyTitle).toBe(syn.ptTitle);
      seenIds.add(syn.id);
      seenCodes.add(syn.code);
    }
    expect(seenIds.size).toBe(39);
    expect(seenCodes.size).toBe(39);
    expect(getSpellById('IV:BCD')?.synergyId).toBe('triangulum_differentiae');
    expect(getSpellById('IV:EFG')?.synergyId).toBe('triangulum_causae');
    expect(getSpellById('IV:HIK')?.synergyId).toBe('triangulum_mensurae');
    expect(getSpellById('IV:BEH')?.synergyId).toBe('transversum_relationis');
    expect(getSpellById('IV:HBC')?.synergyId).toBe('securis_sylvarum');
    expect(getSpellById('IV:EEF')?.synergyId).toBe('furnus_ignis_celer');
  });

  it('parses shorthand and canonical codes and rejects invalid inputs (including J)', () => {
    expect(parseSpellCode('b')?.id).toBe('A:B');
    expect(parseSpellCode('TB')?.id).toBe('T:B');
    expect(parseSpellCode('T:K')?.id).toBe('T:K');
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
