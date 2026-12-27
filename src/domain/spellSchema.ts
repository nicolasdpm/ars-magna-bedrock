import type { ArborId, ArborPart } from './arborScientiae.js';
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

export type TerrainVariant =
  | 'bridge_offhand'
  | 'stair_up'
  | 'stair_down'
  | 'wall_shield'
  | 'glass_dome'
  | 'ice_dome'
  | 'flatten_ground'
  | 'fill_crater'
  | 'tunnel_1x2'
  | 'tunnel_3x3'
  | 'drain_water'
  | 'drain_lava'
  | 'pave_road'
  | 'elevate_pillar'
  | 'air_platform'
  | 'light_beacon'
  | 'extinguish_hazards'
  | 'clean_webs_magma'
  | 'arch_frame'
  | 'step_terrace';

export type BotanyVariant =
  | 'fell_tree_bfs'
  | 'prune_underbrush'
  | 'graft_insertio'
  | 'grow_sapling'
  | 'till_soil'
  | 'irrigate_soil'
  | 'ripen_crops'
  | 'harvest_replant'
  | 'charcoal_burn'
  | 'sporulate_moss'
  | 'sporulate_mycelium'
  | 'aquatic_kelp'
  | 'herbal_extract'
  | 'living_hedge'
  | 'clear_crop_snow'
  | 'propagate_flowers'
  | 'nether_fungus_garden'
  | 'bamboo_reeds_surge'
  | 'berry_bloom'
  | 'dry_farmland_cover';

export type AlchemyVariant =
  | 'furnace_accelerate'
  | 'vein_mine_smelt'
  | 'vein_mine_raw'
  | 'transmute_rock_forward'
  | 'transmute_rock_reverse'
  | 'vitrify_sand'
  | 'bake_clay_brick'
  | 'copper_oxidize'
  | 'copper_deoxidize'
  | 'concrete_harden'
  | 'distill_offhand'
  | 'freeze_water'
  | 'solidify_lava'
  | 'melt_ice'
  | 'purify_food_digestion'
  | 'extract_quintessence'
  | 'sonar_metals'
  | 'sonar_gems'
  | 'sonar_salts'
  | 'sonar_cavities';

export type CombatMoralVariant =
  | 'catoptric_beam'
  | 'solar_flash_blind'
  | 'chain_lightning'
  | 'focused_thunder'
  | 'centripetal_vortex'
  | 'centrifugal_push'
  | 'hostile_levitate'
  | 'frost_cage_trap'
  | 'vice_strike'
  | 'exorcise_undead'
  | 'teleologic_execute'
  | 'chronos_stasis'
  | 'weakness_mark'
  | 'elemental_scorch'
  | 'elemental_chill'
  | 'refraction_zone'
  | 'deflect_projectiles'
  | 'vital_drain'
  | 'armor_shatter'
  | 'sonic_daze';

export type SpaceTimeVariant =
  | 'blink_forward'
  | 'dash_front'
  | 'evasive_retreat'
  | 'vertical_ascend'
  | 'swap_position'
  | 'save_anchor'
  | 'recall_anchor'
  | 'water_walk_ice'
  | 'lava_walk_basalt'
  | 'aquatic_surge'
  | 'precision_leap'
  | 'time_dawn_aer'
  | 'time_noon_ignis'
  | 'time_dusk_terra'
  | 'time_night_aqua'
  | 'weather_clear'
  | 'weather_rain'
  | 'weather_thunder'
  | 'extend_buffs'
  | 'micro_step_phase';

export type LifeSocialVariant =
  | 'purge_to_absorption'
  | 'sanctuary_aura'
  | 'aqua_fatua_clear_sight'
  | 'thermal_aquatic_ward'
  | 'discern_spirits'
  | 'affatus_pacify'
  | 'pastoral_care_shear'
  | 'herd_gather'
  | 'civic_villager_bless'
  | 'satiety_banquet'
  | 'summon_allay'
  | 'summon_snow_golem'
  | 'summon_wolf'
  | 'summon_bee'
  | 'summon_iron_golem'
  | 'cleanse_curses'
  | 'mend_poison_wither'
  | 'heal_burst'
  | 'vital_shield_regen'
  | 'calm_bees_wolves';

export type InstrumentMusicVariant =
  | 'repair_offhand'
  | 'repair_armor'
  | 'redstone_pulse'
  | 'musurgia_haste_chord'
  | 'musurgia_sonic_disrupt'
  | 'compact_items'
  | 'unpack_items'
  | 'magnet_all_drops'
  | 'magnet_xp_only'
  | 'magnet_ores_only'
  | 'collect_to_inventory'
  | 'lens_deep_scan'
  | 'compass_mark'
  | 'bell_rally_ward'
  | 'lamp_illumination_wave'
  | 'note_scale_diatonic'
  | 'note_scale_fifths'
  | 'repair_mainhand'
  | 'furnace_fuel_spark'
  | 'inventory_condense_food';

export type SpellOpSpec =
  | { readonly kind: 'terrain'; readonly variant: TerrainVariant; readonly param?: number }
  | { readonly kind: 'botany'; readonly variant: BotanyVariant; readonly param?: number }
  | { readonly kind: 'alchemy'; readonly variant: AlchemyVariant; readonly param?: number }
  | { readonly kind: 'combat_moral'; readonly variant: CombatMoralVariant; readonly param?: number }
  | { readonly kind: 'space_time'; readonly variant: SpaceTimeVariant; readonly param?: number }
  | { readonly kind: 'life_social'; readonly variant: LifeSocialVariant; readonly param?: number }
  | {
      readonly kind: 'instrument_music';
      readonly variant: InstrumentMusicVariant;
      readonly param?: number;
    };

export function formatSpellOpSignature(op: SpellOpSpec): string {
  return `${op.kind}:${op.variant}`;
}

export interface SpellVisualSpec {
  readonly preset: MolangPresetId36;
  readonly glyphRow: 0 | 1 | 2 | 3;
  readonly glyphCol: number; // 0..15
  readonly arms: number; // 3..9
  readonly spinDeg: number; // -180..180 (nonzero)
  readonly height: number; // 1.0..6.0
  readonly primaryRgb?: RgbColor;
  readonly secondaryRgb?: RgbColor;
}

export interface SpellSoundSpec {
  readonly primarySoundId: string;
  readonly secondarySoundId: string;
  readonly pitchOffset?: number;
}

/**
 * Hand-authored canonical definition for one single spell chamber.
 * Zero archetypes collapse, zero target-filter-only cloning.
 */
export interface CanonicalSpellAuthorEntry {
  readonly figure: FigureKindV3;
  readonly code: string; // 'B', 'TB', 'BC', 'CB', 'BBB', etc.
  readonly letters: readonly LullLetter[];
  readonly defaultPolarity: EvacuationPolarity;
  readonly titlePt: string;
  readonly titleLatin: string;
  readonly propositionPt: string;
  readonly propositionLatin: string;
  readonly effectSummaryPt: string;
  readonly offhandHintPt: string;
  readonly arborId: ArborId;
  readonly arborPart: ArborPart;
  readonly formaId: number; // 1..100
  readonly element: LullElement;
  readonly primaryOp: SpellOpSpec;
  readonly secondaryOp: SpellOpSpec;
  readonly polarityOp: SpellOpSpec;
  readonly visual: SpellVisualSpec;
  readonly sound: SpellSoundSpec;
  readonly baseFocusCost?: number;
  readonly baseCooldownTicks?: number;
  readonly baseRange?: number;
  readonly baseRadius?: number;
  readonly basePower?: number;
  readonly baseDurationTicks?: number;
  readonly doctrineNotePt?: string;
}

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
  readonly primaryOp: SpellOpSpec;
  readonly secondaryOp: SpellOpSpec;
  readonly polarityOp: SpellOpSpec;
  readonly synergyId: SynergySpecialKey | null;
  readonly synergyTitle: string | null;
  readonly element: LullElement;
  readonly focusCost: number;
  readonly cooldownTicks: number;
  readonly range: number;
  readonly radius: number;
  readonly power: number;
  readonly durationTicks: number;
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
  readonly behavioralSignature: string;
}
