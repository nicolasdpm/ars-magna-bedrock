import { describe, expect, it } from 'vitest';
import { HERMETIC_SYNERGIES } from '../src/domain/synergies.js';
import { getSpellById } from '../src/engine/combinatorialEngine.js';

describe('The 39 synergies are the spells of their chambers', () => {
  it('aligns all 39 HERMETIC_SYNERGIES 1-to-1 with spell ptName and latinName', () => {
    expect(HERMETIC_SYNERGIES).toHaveLength(39);
    for (const syn of HERMETIC_SYNERGIES) {
      const spell = getSpellById(`IV:${syn.code}`);
      expect(spell, `Missing spell IV:${syn.code}`).not.toBeNull();
      expect(spell?.ptName, `ptName mismatch for ${syn.code}`).toBe(syn.ptTitle);
      expect(spell?.latinName, `latinName mismatch for ${syn.code}`).toBe(syn.latinTitle);
    }
  });
});
