import type { ArborId, ArborPart } from './arborScientiae.js';
import type { SpellBody } from './arcana.js';
import type {
  EvacuationPolarity,
  KircherReadingMode,
  LullElement,
  LullLetter,
  ResonanceTier,
  RgbColor,
  ScholasticStudyData,
  SynergySpecialKey,
} from './types.js';

export type FigureKindV3 = 'A' | 'T' | 'III' | 'IV';

export const TOTAL_SPELL_COUNT_V3 = 819;
export const FIGURE_A_COUNT_V3 = 9;
export const FIGURE_T_COUNT_V3 = 9;
export const FIGURE_III_COUNT_V3 = 72;
export const ABACUS_729_COUNT_V3 = 729;

export type MolangPresetId36 =
  | 'ars_magna:lullian_wheel'
  | 'ars_magna:hermetic_polygon'
  | 'ars_magna:kircher_beam'
  | 'ars_magna:epilogism_wave'
  | 'ars_magna:double_helix'
  | 'ars_magna:glyph_sigil_burst'
  | 'ars_magna:solar_sanctuary'
  | 'ars_magna:seraphic_vortex'
  | 'ars_magna:temporal_astrolabe'
  | 'ars_magna:thunder_lance'
  | 'ars_magna:athanor_furnace'
  | 'ars_magna:alchemical_prism'
  | 'ars_magna:magnetic_well'
  | 'ars_magna:tidal_surge'
  | 'ars_magna:verdant_canopy'
  | 'ars_magna:sylvan_cyclone'
  | 'ars_magna:mineral_sonar'
  | 'ars_magna:gloria_crown'
  // 18 new v3.0 GPU Molang emitters
  | 'ars_magna:catoptric_mirror'
  | 'ars_magna:optical_prism_fan'
  | 'ars_magna:planetary_orrery'
  | 'ars_magna:quadrature_squares'
  | 'ars_magna:botanical_spiral'
  | 'ars_magna:graft_helix'
  | 'ars_magna:subterranean_pillar'
  | 'ars_magna:seismic_ring'
  | 'ars_magna:harmonic_staff'
  | 'ars_magna:bell_resonance'
  | 'ars_magna:magnetic_dipole'
  | 'ars_magna:compass_rose'
  | 'ars_magna:aquatic_gyre'
  | 'ars_magna:frost_cage'
  | 'ars_magna:angelic_wings'
  | 'ars_magna:point_line_plane'
  | 'ars_magna:cista_matrix'
  | 'ars_magna:arbor_canopy';

export const ALL_MOLANG_PRESETS_36: readonly MolangPresetId36[] = [
  'ars_magna:lullian_wheel',
  'ars_magna:hermetic_polygon',
  'ars_magna:kircher_beam',
  'ars_magna:epilogism_wave',
  'ars_magna:double_helix',
  'ars_magna:glyph_sigil_burst',
  'ars_magna:solar_sanctuary',
  'ars_magna:seraphic_vortex',
  'ars_magna:temporal_astrolabe',
  'ars_magna:thunder_lance',
  'ars_magna:athanor_furnace',
  'ars_magna:alchemical_prism',
  'ars_magna:magnetic_well',
  'ars_magna:tidal_surge',
  'ars_magna:verdant_canopy',
  'ars_magna:sylvan_cyclone',
  'ars_magna:mineral_sonar',
  'ars_magna:gloria_crown',
  'ars_magna:catoptric_mirror',
  'ars_magna:optical_prism_fan',
  'ars_magna:planetary_orrery',
  'ars_magna:quadrature_squares',
  'ars_magna:botanical_spiral',
  'ars_magna:graft_helix',
  'ars_magna:subterranean_pillar',
  'ars_magna:seismic_ring',
  'ars_magna:harmonic_staff',
  'ars_magna:bell_resonance',
  'ars_magna:magnetic_dipole',
  'ars_magna:compass_rose',
  'ars_magna:aquatic_gyre',
  'ars_magna:frost_cage',
  'ars_magna:angelic_wings',
  'ars_magna:point_line_plane',
  'ars_magna:cista_matrix',
  'ars_magna:arbor_canopy',
];

export interface BedrockSpellSpecV3 {
  readonly ordinalIndex: number;
  readonly id: string;
  readonly chamberCode: string;
  readonly kircherNotation: string;
  readonly figure: FigureKindV3;
  readonly letters: readonly LullLetter[];
  readonly polarity: EvacuationPolarity;
  readonly readingMode: KircherReadingMode;
  readonly resonance: ResonanceTier;
  readonly latinName: string;
  readonly ptName: string;
  readonly propositionLatin: string;
  readonly propositionPt: string;
  readonly effectSummary: string;
  readonly offhandHintPt: string;
  readonly arborId: ArborId;
  readonly arborPart: ArborPart;
  readonly formaId: number;
  /** What the spell does. The same function serves both polarities (`Arcana.inv`). */
  readonly body: SpellBody;
  /** What the evacuated (inverted) chamber does. Figure III inverts into its twin instead. */
  readonly inversePt: string;
  readonly synergyId: SynergySpecialKey | null;
  readonly synergyTitle: string | null;
  readonly element: LullElement;
  readonly focusCost: number;
  readonly cooldownTicks: number;
  readonly range: number;
  readonly radius: number;
  readonly power: number;
  readonly primaryRgb: RgbColor;
  readonly secondaryRgb: RgbColor;
  readonly particlePreset: MolangPresetId36;
  readonly glyphRow: 0 | 1 | 2 | 3;
  readonly glyphCol: number;
  readonly particleArms: number;
  readonly particleSpinDeg: number;
  readonly particleHeight: number;
  readonly soundId: string;
  readonly secondarySoundId: string;
  readonly soundPitch: number;
  readonly secondarySoundPitch: number;
  readonly epizeucticonNextLetter: LullLetter;
  readonly moralVirtue: LullLetter;
  readonly moralVice: LullLetter;
  readonly epistemicQuestion: string;
  readonly scholasticStudy: ScholasticStudyData;
}
