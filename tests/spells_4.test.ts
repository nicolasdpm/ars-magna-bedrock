import { describe } from 'vitest';
import { ABACUS_7 } from '../src/spells/abacus7_virtus.js';
import { ABACUS_8 } from '../src/spells/abacus8_veritas.js';
import { proveSpells } from './spellSuite.js';

describe('Spells in the simulated world', () => {
  proveSpells('Ábaco H', ABACUS_7);
  proveSpells('Ábaco I', ABACUS_8);
});
