import { describe } from 'vitest';
import { ABACUS_9 } from '../src/spells/abacus9_gloria.js';
import { FIGURE_A } from '../src/spells/figureA_dignities.js';
import { FIGURE_III } from '../src/spells/figureIII_evacuation.js';
import { FIGURE_T } from '../src/spells/figureT_relatives.js';
import { proveSpells } from './spellSuite.js';

describe('Spells in the simulated world', () => {
  proveSpells('Ábaco K', ABACUS_9);
  proveSpells('Figura A', FIGURE_A);
  proveSpells('Figura T', FIGURE_T);
  proveSpells('Figura III', FIGURE_III, false);
});
