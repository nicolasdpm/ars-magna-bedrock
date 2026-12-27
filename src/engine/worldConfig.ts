import type {
  CloakFlightMode,
  DifficultyPreset,
  HudStyle,
  ManaBarVisibility,
  ManaMode,
  PlayerHudPrefs,
  WorldConfig,
} from '../domain/types.js';

export interface DifficultyPresetSpec {
  readonly id: DifficultyPreset;
  readonly labelPt: string;
  readonly costMultiplier: number;
  readonly regenMultiplier: number;
  readonly cooldownMultiplier: number;
  readonly crystalRestoreAmount: number;
  readonly combatNoRegenTicks: number;
  readonly descriptionPt: string;
}

export const DIFFICULTY_PRESETS: Record<DifficultyPreset, DifficultyPresetSpec> = {
  novitius: {
    id: 'novitius',
    labelPt: 'Novitius (Acessível)',
    costMultiplier: 0.75,
    regenMultiplier: 1.4,
    cooldownMultiplier: 0.8,
    crystalRestoreAmount: 65,
    combatNoRegenTicks: 0,
    descriptionPt: 'Custo reduzido (-25%), regeneração rápida (+40%) e recarga curta.',
  },
  scholasticus: {
    id: 'scholasticus',
    labelPt: 'Scholasticus (Padrão)',
    costMultiplier: 1.0,
    regenMultiplier: 1.0,
    cooldownMultiplier: 1.0,
    crystalRestoreAmount: 45,
    combatNoRegenTicks: 0,
    descriptionPt: 'Equilíbrio comercial entre estudo, combate e utilidades.',
  },
  magister: {
    id: 'magister',
    labelPt: 'Magister (Tático)',
    costMultiplier: 1.25,
    regenMultiplier: 0.75,
    cooldownMultiplier: 1.2,
    crystalRestoreAmount: 35,
    combatNoRegenTicks: 100, // 5 seconds without natural regen after taking damage
    descriptionPt: 'Regeneração suspensa por 5s após dano; exige cadeia Epizeucticon.',
  },
  asceta: {
    id: 'asceta',
    labelPt: 'Asceta (Extrema)',
    costMultiplier: 1.5,
    regenMultiplier: 0.45,
    cooldownMultiplier: 1.4,
    crystalRestoreAmount: 30,
    combatNoRegenTicks: 120,
    descriptionPt: 'Custo +50%, regen mínima e gestão severa de Cristais de Quinta Essência.',
  },
};

export const MANA_MODE_LABELS: Record<ManaMode, string> = {
  fluxus_naturalis: 'Fluxus Naturalis (Regen contínua)',
  lapis_tantum: 'Lapis Tantum (Somente Cristais)',
  contemplatio: 'Contemplatio (Regen ao agachar)',
  infinitus: 'Infinitus (Sem custo — Criativo/Estudo)',
};

export const CLOAK_FLIGHT_MODE_LABELS: Record<CloakFlightMode, string> = {
  mana: 'Consome Mana (Padrão)',
  infinite: 'Voo Infinito (Sem Custo)',
};

export const DEFAULT_WORLD_CONFIG: WorldConfig = {
  manaMode: 'fluxus_naturalis',
  difficulty: 'scholasticus',
  costMultiplier: 1.0,
  regenMultiplier: 1.0,
  cooldownMultiplier: 1.0,
  crystalRestoreAmount: 45,
  allowTerrainModification: true,
  allowTreeFelling: true,
  requireNaturalLeaves: true,
  allowFurnaceAcceleration: true,
  allowPvP: false,
  masteryMaxManaEnabled: true,
  cloakFlightMode: 'mana',
};

export const DEFAULT_HUD_PREFS: PlayerHudPrefs = {
  hudStyle: 'json_ui',
  manaBarVisibility: 'smart',
  lensFloatingCard: true,
  lensContinuousMode: true,
  showActiveSpellBadge: true,
  harmonicAudioLayer: true,
};

const VALID_MANA_MODES = new Set<string>([
  'fluxus_naturalis',
  'lapis_tantum',
  'contemplatio',
  'infinitus',
]);

const VALID_DIFFICULTIES = new Set<string>(['novitius', 'scholasticus', 'magister', 'asceta']);
const VALID_HUD_STYLES = new Set<string>(['json_ui', 'actionbar_fallback']);
const VALID_VISIBILITIES = new Set<string>(['smart', 'always', 'artifact_only', 'hidden']);
const VALID_CLOAK_MODES = new Set<string>(['mana', 'infinite']);

function clampNum(value: unknown, fallback: number, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Number(Math.max(min, Math.min(max, value)).toFixed(2));
}

export function sanitizeWorldConfig(raw: unknown): WorldConfig {
  if (typeof raw !== 'object' || raw === null) return DEFAULT_WORLD_CONFIG;
  const r = raw as Record<string, unknown>;
  const manaMode =
    typeof r.manaMode === 'string' && VALID_MANA_MODES.has(r.manaMode)
      ? (r.manaMode as ManaMode)
      : DEFAULT_WORLD_CONFIG.manaMode;
  const difficulty =
    typeof r.difficulty === 'string' && VALID_DIFFICULTIES.has(r.difficulty)
      ? (r.difficulty as DifficultyPreset)
      : DEFAULT_WORLD_CONFIG.difficulty;
  return {
    manaMode,
    difficulty,
    costMultiplier: clampNum(r.costMultiplier, DEFAULT_WORLD_CONFIG.costMultiplier, 0.25, 3.0),
    regenMultiplier: clampNum(r.regenMultiplier, DEFAULT_WORLD_CONFIG.regenMultiplier, 0, 4.0),
    cooldownMultiplier: clampNum(
      r.cooldownMultiplier,
      DEFAULT_WORLD_CONFIG.cooldownMultiplier,
      0.25,
      3.0,
    ),
    crystalRestoreAmount: clampNum(
      r.crystalRestoreAmount,
      DEFAULT_WORLD_CONFIG.crystalRestoreAmount,
      10,
      200,
    ),
    allowTerrainModification:
      typeof r.allowTerrainModification === 'boolean'
        ? r.allowTerrainModification
        : DEFAULT_WORLD_CONFIG.allowTerrainModification,
    allowTreeFelling:
      typeof r.allowTreeFelling === 'boolean'
        ? r.allowTreeFelling
        : DEFAULT_WORLD_CONFIG.allowTreeFelling,
    requireNaturalLeaves:
      typeof r.requireNaturalLeaves === 'boolean'
        ? r.requireNaturalLeaves
        : DEFAULT_WORLD_CONFIG.requireNaturalLeaves,
    allowFurnaceAcceleration:
      typeof r.allowFurnaceAcceleration === 'boolean'
        ? r.allowFurnaceAcceleration
        : DEFAULT_WORLD_CONFIG.allowFurnaceAcceleration,
    allowPvP: typeof r.allowPvP === 'boolean' ? r.allowPvP : DEFAULT_WORLD_CONFIG.allowPvP,
    masteryMaxManaEnabled:
      typeof r.masteryMaxManaEnabled === 'boolean'
        ? r.masteryMaxManaEnabled
        : DEFAULT_WORLD_CONFIG.masteryMaxManaEnabled,
    cloakFlightMode:
      typeof r.cloakFlightMode === 'string' && VALID_CLOAK_MODES.has(r.cloakFlightMode)
        ? (r.cloakFlightMode as CloakFlightMode)
        : DEFAULT_WORLD_CONFIG.cloakFlightMode,
  };
}

export function sanitizeHudPrefs(raw: unknown): PlayerHudPrefs {
  if (typeof raw !== 'object' || raw === null) return DEFAULT_HUD_PREFS;
  const r = raw as Record<string, unknown>;
  const hudStyle =
    typeof r.hudStyle === 'string' && VALID_HUD_STYLES.has(r.hudStyle)
      ? (r.hudStyle as HudStyle)
      : DEFAULT_HUD_PREFS.hudStyle;
  const manaBarVisibility =
    typeof r.manaBarVisibility === 'string' && VALID_VISIBILITIES.has(r.manaBarVisibility)
      ? (r.manaBarVisibility as ManaBarVisibility)
      : DEFAULT_HUD_PREFS.manaBarVisibility;
  return {
    hudStyle,
    manaBarVisibility,
    lensFloatingCard:
      typeof r.lensFloatingCard === 'boolean'
        ? r.lensFloatingCard
        : DEFAULT_HUD_PREFS.lensFloatingCard,
    lensContinuousMode:
      typeof r.lensContinuousMode === 'boolean'
        ? r.lensContinuousMode
        : DEFAULT_HUD_PREFS.lensContinuousMode,
    showActiveSpellBadge:
      typeof r.showActiveSpellBadge === 'boolean'
        ? r.showActiveSpellBadge
        : DEFAULT_HUD_PREFS.showActiveSpellBadge,
    harmonicAudioLayer:
      typeof r.harmonicAudioLayer === 'boolean'
        ? r.harmonicAudioLayer
        : DEFAULT_HUD_PREFS.harmonicAudioLayer,
  };
}

export function getEffectiveDifficultyModifiers(config: WorldConfig): {
  readonly costMult: number;
  readonly regenMult: number;
  readonly cooldownMult: number;
  readonly combatNoRegenTicks: number;
  readonly crystalRestore: number;
} {
  const preset = DIFFICULTY_PRESETS[config.difficulty];
  return {
    costMult: preset.costMultiplier * config.costMultiplier,
    regenMult: preset.regenMultiplier * config.regenMultiplier,
    cooldownMult: preset.cooldownMultiplier * config.cooldownMultiplier,
    combatNoRegenTicks: preset.combatNoRegenTicks,
    crystalRestore: Math.max(10, Math.round(config.crystalRestoreAmount)),
  };
}
