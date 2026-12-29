import { describe } from 'vitest';
import { ABACUS_5 } from '../src/spells/abacus5_sapientia.js';
import { ABACUS_6 } from '../src/spells/abacus6_voluntas.js';
import { proveSpells } from './spellSuite.js';

describe('Spells in the simulated world', () => {
  proveSpells('Ábaco F', ABACUS_5);
  proveSpells('Ábaco G', ABACUS_6);
});
