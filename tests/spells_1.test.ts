import { describe } from 'vitest';
import { ABACUS_1 } from '../src/spells/abacus1_bonitas.js';
import { ABACUS_2 } from '../src/spells/abacus2_magnitudo.js';
import { proveSpells } from './spellSuite.js';

describe('Spells in the simulated world', () => {
  proveSpells('Ábaco B', ABACUS_1);
  proveSpells('Ábaco C', ABACUS_2);
});
