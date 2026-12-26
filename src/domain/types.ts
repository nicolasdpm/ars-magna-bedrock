export const LULL_LETTERS = ['B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'K'] as const;

export type LullLetter = (typeof LULL_LETTERS)[number];

export type FigureKind = 'A' | 'III' | 'IV';

export type EvacuationPolarity = 'forward' | 'reverse';

export type KircherReadingMode = 'perpendiculariter' | 'transversim' | 'diagonios';

export type ResonanceTier = 'simplex' | 'duplicatio' | 'triplicatio';

export type LullElement = 'Ignis' | 'Aer' | 'Aqua' | 'Terra' | 'Caelum';

export type DomainOperation =
  | 'sanctify_heal'
  | 'aer_mobility'
  | 'chronos_stasis'
  | 'potestas_mining_strike'
  | 'sapientia_alchemy'
  | 'voluntas_gravity_aqua'
  | 'virtus_flora_drain'
  | 'veritas_summon_prospect'
  | 'gloria_utility_nova';

export type DeliveryTopology =
  | 'trident_split'
  | 'harmonic_chain'
  | 'radial_repulsor'
  | 'kircher_beam'
  | 'refraction_field'
  | 'focal_detonation'
  | 'amplified_dome'
  | 'mirror_self'
  | 'precision_siphon';

export type TargetConsequence =
  | 'purify_undead'
  | 'aerial_haste'
  | 'temporal_extend'
  | 'impact_stagger'
  | 'epistemic_scan'
  | 'magnetic_pull'
  | 'vital_bloom'
  | 'terrain_focus'
  | 'artifact_construct';

export type MolangPresetId =
  | 'ars_magna:lullian_wheel'
  | 'ars_magna:hermetic_polygon'
  | 'ars_magna:kircher_beam'
  | 'ars_magna:epilogism_wave'
  | 'ars_magna:double_helix'
  | 'ars_magna:glyph_sigil_burst';

export type EpilogismAction =
  | 'generatio_construct'
  | 'corruptio_dissolve'
  | 'accretio_expand'
  | 'decretio_compress'
  | 'alteratio_transmute'
  | 'latio_recta_sursum'
  | 'latio_recta_deorsum'
  | 'latio_circularis_orbit'
  | 'latio_mixta_helix';

export type RelativeOperator =
  | 'differentia_split'
  | 'concordantia_tether'
  | 'contrarietas_repel'
  | 'principium_ignite'
  | 'medium_refract'
  | 'finis_detonate'
  | 'maioritas_amplify'
  | 'aequalitas_mirror'
  | 'minoritas_siphon';

export type KircherAutomationTier =
  'manual_disks' | 'tabula_combinatoria' | 'abacus_kircherianus' | 'arca_combinatoria';

export interface RgbColor {
  readonly r: number;
  readonly g: number;
  readonly b: number;
}

export interface SpellInput {
  readonly figure: FigureKind;
  readonly letters: readonly LullLetter[];
  readonly polarity: EvacuationPolarity;
  readonly readingMode?: KircherReadingMode;
}

export interface AlphabetEntry {
  readonly index: number;
  readonly letter: LullLetter;
  readonly principlePt: string;
  readonly principleLatin: string;
  readonly absAdjPt: string;
  readonly absAdjLatin: string;
  readonly relativePt: string;
  readonly relativeLatin: string;
  readonly relAdjPt: string;
  readonly relAdjLatin: string;
  readonly questionLatin: string;
  readonly questionPt: string;
  readonly subjectPt: string;
  readonly subjectLatin: string;
  readonly virtuePt: string;
  readonly virtueLatin: string;
  readonly vicePt: string;
  readonly viceLatin: string;
  readonly principleDef: string;
  readonly element: LullElement;
  readonly domainOp: DomainOperation;
  readonly delivery: DeliveryTopology;
  readonly targetMod: TargetConsequence;
  readonly domainSummary: string;
  readonly deliverySummary: string;
  readonly targetSummary: string;
  readonly primaryRgb: RgbColor;
  readonly secondaryRgb: RgbColor;
  readonly particlePreset: MolangPresetId;
  readonly soundId: string;
  readonly baseFocusCost: number;
  readonly baseCooldownTicks: number;
  readonly baseRange: number;
  readonly baseRadius: number;
  readonly basePower: number;
  readonly baseDurationTicks: number;
}

export interface FigureTTriangle {
  readonly id: 1 | 2 | 3;
  readonly code: string;
  readonly label: string;
  readonly latinTerms: readonly [string, string, string];
  readonly letters: readonly [LullLetter, LullLetter, LullLetter];
}

export interface KircherAlphabetEntry {
  readonly lullLetter: LullLetter;
  readonly kircherSymbol: string;
  readonly relativeSymbol: string;
  readonly kircherSubject: string;
  readonly kircherScience: string;
  readonly activeVerbLatin: string;
  readonly epilogismAction: EpilogismAction;
  readonly relativeOperator: RelativeOperator;
}

export interface KircherEpizeucticon {
  readonly index: number;
  readonly anchorLetter: LullLetter;
  readonly kircherSymbol: string;
  readonly nextAbacusLetter: LullLetter;
  readonly latinFormula: string;
  readonly chainRulePt: string;
}

export interface KircherQuestionEntry {
  readonly order: number;
  readonly letter: LullLetter;
  readonly latin: string;
  readonly portuguese: string;
  readonly perceptionLayer: string;
  readonly description: string;
}

export interface VirtueViceCell {
  readonly cellKey: string;
  readonly viceLetter: LullLetter;
  readonly virtueLetter: LullLetter;
  readonly viceName: string;
  readonly virtueName: string;
  readonly isDirectOpposition: boolean;
  readonly damageMultiplier: number;
  readonly effectName: string;
  readonly counterChamberCode: string;
}

export interface AutomationTierSpec {
  readonly tier: KircherAutomationTier;
  readonly minDiscovered: number;
  readonly title: string;
  readonly latinSource: string;
  readonly focusCostMultiplier: number;
  readonly focusRegenPerSecond: number;
  readonly quickSlotsUnlocked: number;
  readonly description: string;
}

export type SynergySpecialKey =
  | 'bonitas_infinita'
  | 'magnitudo_caelestis'
  | 'aeternitas_stasis'
  | 'fulmen_potestatis'
  | 'lapis_philosophorum'
  | 'abyssus_voluntatis'
  | 'viriditas_magna'
  | 'speculum_veritatis'
  | 'gloria_consummatio'
  | 'alae_angeli'
  | 'translatio_loci'
  | 'athanor_ferrarius'
  | 'glacies_aeterna'
  | 'purificatio_mundi'
  | 'tuba_ignis'
  | 'triangulum_causae'
  | 'triangulum_relationis'
  | 'triangulum_mensurae'
  | 'transmutatio_vera'
  | 'fons_aquae_vivae'
  | 'horologium_vitae'
  | 'currus_caeli'
  | 'sigillum_lucis'
  | 'malleus_elementorum'
  | 'pons_temporis'
  | 'speculum_diafanum'
  | 'pyrophilia_artis';

export interface SynergyOverride {
  readonly id: SynergySpecialKey;
  readonly code: string;
  readonly latinTitle: string;
  readonly ptTitle: string;
  readonly description: string;
  readonly particlePreset: MolangPresetId;
  readonly soundId: string;
  readonly powerMultiplier: number;
  readonly radiusBonus: number;
  readonly focusDiscount: number;
}

export interface BedrockSpellSpec {
  readonly ordinalIndex: number;
  readonly id: string;
  readonly chamberCode: string;
  readonly kircherNotation: string;
  readonly figure: FigureKind;
  readonly letters: readonly LullLetter[];
  readonly polarity: EvacuationPolarity;
  readonly readingMode: KircherReadingMode;
  readonly resonance: ResonanceTier;
  readonly latinName: string;
  readonly ptName: string;
  readonly propositionLatin: string;
  readonly propositionPt: string;
  readonly effectSummary: string;
  readonly domainOp: DomainOperation;
  readonly delivery: DeliveryTopology;
  readonly targetMod: TargetConsequence;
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
  readonly particlePreset: MolangPresetId;
  readonly particleArms: number;
  readonly particleSpinDeg: number;
  readonly particleHeight: number;
  readonly soundId: string;
  readonly soundPitch: number;
  readonly epizeucticonNextLetter: LullLetter;
  readonly moralVirtue: LullLetter;
  readonly moralVice: LullLetter;
  readonly epistemicQuestion: string;
  readonly mechanicalSignature: string;
}

export const TOTAL_SPELL_COUNT = 810;
export const FIGURE_A_COUNT = 9;
export const FIGURE_III_POLARIZED_COUNT = 72;
export const ABACUS_729_COUNT = 729;
