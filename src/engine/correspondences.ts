import type { ArborId, ArborPart } from '../domain/arborScientiae.js';
import { getAlphabetEntry } from '../domain/lullianCanon.js';
import type { MolangPresetId36 } from '../domain/spellSchema.js';
import type { LullLetter } from '../domain/types.js';

/**
 * What each letter brings to a chamber besides its deed: tree, form, emitter and glyph follow
 * from the subject (last letter) and from the relation (middle letter).
 */
const TREE_OF_SUBJECT: Readonly<Record<LullLetter, ArborId>> = {
  B: 'divinalis',
  C: 'angelicalis',
  D: 'coelestialis',
  E: 'humanalis',
  F: 'imaginalis',
  G: 'sensualis',
  H: 'vegetalis',
  I: 'elementalis',
  K: 'moralis',
};
/** When deed and subject share the letter, the chamber climbs to one of the higher trees. */
const TREE_OF_RETURN: Readonly<Partial<Record<LullLetter, ArborId>>> = {
  B: 'christianalis',
  C: 'aeviternalis',
  E: 'imperialis',
  F: 'quaestionalis',
  G: 'maternalis',
  H: 'apostolicalis',
  K: 'exemplificalis',
};
const PART_OF_RELATION: Readonly<Record<LullLetter, ArborPart>> = {
  B: 'branchae',
  C: 'truncus',
  D: 'rami',
  E: 'radices',
  F: 'truncus',
  G: 'fructus',
  H: 'flores',
  I: 'folia',
  K: 'folia',
};
/** Rows: subject B..K. Columns: relation B..K. Numbers of the Centum Formae. */
const FORMAE: readonly (readonly number[])[] = [
  [97, 64, 59, 57, 99, 65, 69, 3, 10],
  [7, 98, 94, 38, 63, 66, 71, 76, 42],
  [52, 62, 68, 23, 83, 58, 32, 46, 36],
  [8, 90, 89, 60, 95, 73, 93, 91, 92],
  [70, 100, 50, 39, 31, 61, 86, 53, 88],
  [17, 21, 35, 27, 30, 20, 28, 37, 54],
  [6, 75, 79, 41, 34, 51, 33, 5, 9],
  [11, 14, 26, 13, 24, 25, 47, 55, 15],
  [56, 85, 87, 19, 82, 78, 72, 45, 84],
];
const EMITTERS: Readonly<Record<LullLetter, readonly MolangPresetId36[]>> = {
  B: [
    'ars_magna:solar_sanctuary',
    'ars_magna:gloria_crown',
    'ars_magna:lullian_wheel',
    'ars_magna:point_line_plane',
  ],
  C: [
    'ars_magna:seraphic_vortex',
    'ars_magna:angelic_wings',
    'ars_magna:kircher_beam',
    'ars_magna:epilogism_wave',
  ],
  D: [
    'ars_magna:temporal_astrolabe',
    'ars_magna:planetary_orrery',
    'ars_magna:compass_rose',
    'ars_magna:thunder_lance',
  ],
  E: [
    'ars_magna:hermetic_polygon',
    'ars_magna:glyph_sigil_burst',
    'ars_magna:double_helix',
    'ars_magna:cista_matrix',
  ],
  F: [
    'ars_magna:optical_prism_fan',
    'ars_magna:catoptric_mirror',
    'ars_magna:alchemical_prism',
    'ars_magna:quadrature_squares',
  ],
  G: [
    'ars_magna:magnetic_well',
    'ars_magna:magnetic_dipole',
    'ars_magna:sylvan_cyclone',
    'ars_magna:bell_resonance',
  ],
  H: [
    'ars_magna:verdant_canopy',
    'ars_magna:botanical_spiral',
    'ars_magna:graft_helix',
    'ars_magna:arbor_canopy',
  ],
  I: [
    'ars_magna:tidal_surge',
    'ars_magna:aquatic_gyre',
    'ars_magna:seismic_ring',
    'ars_magna:frost_cage',
  ],
  K: [
    'ars_magna:athanor_furnace',
    'ars_magna:harmonic_staff',
    'ars_magna:mineral_sonar',
    'ars_magna:subterranean_pillar',
  ],
};

export interface Correspondences {
  readonly arborId: ArborId;
  readonly arborPart: ArborPart;
  readonly formaId: number;
  readonly emitter: MolangPresetId36;
  readonly glyphRow: 0 | 1 | 2 | 3;
  readonly glyphCol: number;
  readonly arms: number;
  readonly spinDeg: number;
  readonly height: number;
}

export function correspondencesOf(
  deed: LullLetter,
  relation: LullLetter,
  subject: LullLetter,
): Correspondences {
  const d = getAlphabetEntry(deed).index;
  const r = getAlphabetEntry(relation).index;
  const s = getAlphabetEntry(subject).index;
  return {
    arborId: (deed === subject ? TREE_OF_RETURN[deed] : undefined) ?? TREE_OF_SUBJECT[subject],
    arborPart: PART_OF_RELATION[relation],
    formaId: FORMAE[s]?.[r] ?? 1,
    emitter: EMITTERS[subject][r % 4] ?? 'ars_magna:lullian_wheel',
    glyphRow: (d % 4) as 0 | 1 | 2 | 3,
    glyphCol: s,
    arms: 3 + (r % 7),
    spinDeg: (d % 2 === 0 ? 1 : -1) * (30 + r * 14),
    height: Number((1.4 + s * 0.35).toFixed(2)),
  };
}
