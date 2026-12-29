import { describe } from 'vitest';
import { ABACUS_3 } from '../src/spells/abacus3_duratio.js';
import { ABACUS_4 } from '../src/spells/abacus4_potestas.js';
import { proveSpells } from './spellSuite.js';

describe('Spells in the simulated world', () => {
  proveSpells('Ábaco D', ABACUS_3);
  proveSpells('Ábaco E', ABACUS_4);
});
