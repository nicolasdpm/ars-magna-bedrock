import type { MolangPresetId } from '../domain/types.js';
import type { ParticleVariables } from './particleBridge.js';

export interface Vec3 {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface EntitySnapshot {
  readonly id: string;
  readonly typeId: string;
  readonly location: Vec3;
  readonly isPlayer: boolean;
  readonly isHostile: boolean;
  readonly isUndead: boolean;
  readonly isItem: boolean;
  readonly health?: {
    readonly current: number;
    readonly max: number;
  };
  readonly typeFamilies: readonly string[];
}

export interface BlockSnapshot {
  readonly typeId: string;
  readonly location: Vec3;
  readonly growth?: number;
}

export interface RefractionZoneRequest {
  readonly center: Vec3;
  readonly radius: number;
  readonly remainingPulses: number;
  readonly nextPulseTick: number;
  readonly pulseIntervalTicks: number;
  readonly damagePerPulse: number;
  readonly healPerPulse: number;
  readonly slowDurationTicks: number;
  readonly spellPreset: MolangPresetId;
  readonly vars: ParticleVariables;
}

export interface WorldActionPort {
  getPlayerId(): string;
  getPlayerName(): string;
  getDimensionId(): string;
  getPlayerLocation(): Vec3;
  getPlayerViewDirection(): Vec3;
  getCurrentTick(): number;
  isSneaking(): boolean;
  setActionBar(message: string): void;
  sendMessage(message: string): void;
  playSound(soundId: string, pitch: number, volume?: number): void;
  spawnParticle(presetId: MolangPresetId, location: Vec3, vars: ParticleVariables): void;
  raycastBlock(maxDistance: number): BlockSnapshot | null;
  raycastEntity(maxDistance: number): EntitySnapshot | null;
  getBlock(location: Vec3): BlockSnapshot | null;
  setBlockType(location: Vec3, typeId: string): boolean;
  setBlockGrowth(location: Vec3, cropTypeId: string, growth: number): boolean;
  breakBlockWithDrop(location: Vec3, smeltedItemId: string | null): boolean;
  spawnItemDrop(typeId: string, location: Vec3, amount?: number): boolean;
  getEntitiesInRadius(center: Vec3, radius: number): readonly EntitySnapshot[];
  damageEntity(entityId: string, amount: number, cause: 'magic' | 'fire' | 'lightning'): boolean;
  healPlayer(amount: number): boolean;
  healEntity(entityId: string, amount: number): boolean;
  restorePlayerHunger(amount: number): boolean;
  clearNegativePlayerEffects(): number;
  addPlayerEffect(effectId: string, durationTicks: number, amplifier: number): boolean;
  addEntityEffect(
    entityId: string,
    effectId: string,
    durationTicks: number,
    amplifier: number,
  ): boolean;
  igniteEntity(entityId: string, seconds: number): boolean;
  applyEntityImpulse(entityId: string, velocity: Vec3): boolean;
  applyPlayerKnockback(
    horizontal: { readonly x: number; readonly z: number },
    vertical: number,
  ): boolean;
  teleportEntity(entityId: string, location: Vec3): boolean;
  teleportPlayer(location: Vec3, dimensionId?: string): boolean;
  spawnLightning(location: Vec3): boolean;
  summonTemporaryAlly(typeId: string, location: Vec3, ttlTicks: number): string | null;
  setWeather(weather: 'Clear' | 'Rain' | 'Thunder'): boolean;
  shiftTimeOfDay(deltaTicks: number): boolean;
  repairEquippedItem(amount: number): boolean;
  getPlayerEffectsSummary(): readonly string[];
  registerRefractionZone(zone: RefractionZoneRequest): void;
  registerTempBlock(location: Vec3, previousTypeId: string, ttlTicks: number): void;
}

export const PROTECTED_BLOCK_IDS: ReadonlySet<string> = new Set([
  'minecraft:bedrock',
  'minecraft:barrier',
  'minecraft:light_block',
  'minecraft:border_block',
  'minecraft:allow',
  'minecraft:deny',
  'minecraft:portal',
  'minecraft:end_portal',
  'minecraft:end_portal_frame',
  'minecraft:end_gateway',
  'minecraft:command_block',
  'minecraft:repeating_command_block',
  'minecraft:chain_command_block',
  'minecraft:structure_block',
  'minecraft:jigsaw',
  'minecraft:mob_spawner',
  'minecraft:trial_spawner',
  'minecraft:vault',
  'minecraft:chest',
  'minecraft:trapped_chest',
  'minecraft:ender_chest',
  'minecraft:barrel',
  'minecraft:shulker_box',
  'minecraft:undyed_shulker_box',
  'minecraft:hopper',
  'minecraft:dropper',
  'minecraft:dispenser',
  'minecraft:furnace',
  'minecraft:lit_furnace',
  'minecraft:blast_furnace',
  'minecraft:lit_blast_furnace',
  'minecraft:smoker',
  'minecraft:lit_smoker',
  'minecraft:brewing_stand',
  'minecraft:enchanting_table',
  'minecraft:anvil',
  'minecraft:chipped_anvil',
  'minecraft:damaged_anvil',
  'minecraft:beacon',
  'minecraft:bed',
  'minecraft:respawn_anchor',
  'minecraft:lodestone',
  'minecraft:reinforced_deepslate',
  'minecraft:budding_amethyst',
]);

export const ALCHEMY_TRANSMUTATION_MAP: Readonly<Record<string, string>> = {
  'minecraft:cobblestone': 'minecraft:stone_bricks',
  'minecraft:stone': 'minecraft:polished_andesite',
  'minecraft:cobbled_deepslate': 'minecraft:deepslate_bricks',
  'minecraft:sand': 'minecraft:glass',
  'minecraft:red_sand': 'minecraft:orange_stained_glass',
  'minecraft:dirt': 'minecraft:grass_block',
  'minecraft:coarse_dirt': 'minecraft:dirt',
  'minecraft:gravel': 'minecraft:clay',
  'minecraft:water': 'minecraft:packed_ice',
  'minecraft:flowing_water': 'minecraft:ice',
  'minecraft:lava': 'minecraft:obsidian',
  'minecraft:flowing_lava': 'minecraft:basalt',
  'minecraft:netherrack': 'minecraft:magma',
  'minecraft:soul_sand': 'minecraft:soul_soil',
  'minecraft:oak_log': 'minecraft:coal_block',
  'minecraft:andesite': 'minecraft:diorite',
  'minecraft:diorite': 'minecraft:granite',
  'minecraft:granite': 'minecraft:calcite',
  'minecraft:ice': 'minecraft:packed_ice',
};

export const REVERSE_ALCHEMY_MAP: Readonly<Record<string, string>> = {
  'minecraft:stone_bricks': 'minecraft:cobblestone',
  'minecraft:polished_andesite': 'minecraft:stone',
  'minecraft:deepslate_bricks': 'minecraft:cobbled_deepslate',
  'minecraft:glass': 'minecraft:sand',
  'minecraft:grass_block': 'minecraft:dirt',
  'minecraft:clay': 'minecraft:gravel',
  'minecraft:packed_ice': 'minecraft:water',
  'minecraft:ice': 'minecraft:water',
  'minecraft:obsidian': 'minecraft:magma',
  'minecraft:magma': 'minecraft:netherrack',
  'minecraft:soul_soil': 'minecraft:soul_sand',
  'minecraft:calcite': 'minecraft:granite',
  'minecraft:granite': 'minecraft:diorite',
  'minecraft:diorite': 'minecraft:andesite',
};

export const AUTO_SMELT_MAP: Readonly<Record<string, string>> = {
  'minecraft:iron_ore': 'minecraft:iron_ingot',
  'minecraft:deepslate_iron_ore': 'minecraft:iron_ingot',
  'minecraft:gold_ore': 'minecraft:gold_ingot',
  'minecraft:deepslate_gold_ore': 'minecraft:gold_ingot',
  'minecraft:copper_ore': 'minecraft:copper_ingot',
  'minecraft:deepslate_copper_ore': 'minecraft:copper_ingot',
  'minecraft:nether_gold_ore': 'minecraft:gold_nugget',
  'minecraft:ancient_debris': 'minecraft:netherite_scrap',
  'minecraft:cobblestone': 'minecraft:stone',
  'minecraft:sand': 'minecraft:glass',
  'minecraft:clay': 'minecraft:brick',
};

export const MINEABLE_BLOCK_IDS: ReadonlySet<string> = new Set([
  'minecraft:stone',
  'minecraft:cobblestone',
  'minecraft:deepslate',
  'minecraft:cobbled_deepslate',
  'minecraft:andesite',
  'minecraft:diorite',
  'minecraft:granite',
  'minecraft:tuff',
  'minecraft:netherrack',
  'minecraft:basalt',
  'minecraft:sandstone',
  'minecraft:red_sandstone',
  'minecraft:dirt',
  'minecraft:gravel',
  'minecraft:sand',
  'minecraft:coal_ore',
  'minecraft:deepslate_coal_ore',
  'minecraft:iron_ore',
  'minecraft:deepslate_iron_ore',
  'minecraft:copper_ore',
  'minecraft:deepslate_copper_ore',
  'minecraft:gold_ore',
  'minecraft:deepslate_gold_ore',
  'minecraft:nether_gold_ore',
  'minecraft:lapis_ore',
  'minecraft:deepslate_lapis_ore',
  'minecraft:redstone_ore',
  'minecraft:deepslate_redstone_ore',
  'minecraft:diamond_ore',
  'minecraft:deepslate_diamond_ore',
  'minecraft:emerald_ore',
  'minecraft:deepslate_emerald_ore',
  'minecraft:quartz_ore',
  'minecraft:ancient_debris',
]);

export const RAW_DROP_MAP: Readonly<Record<string, string>> = {
  'minecraft:stone': 'minecraft:cobblestone',
  'minecraft:deepslate': 'minecraft:cobbled_deepslate',
  'minecraft:coal_ore': 'minecraft:coal',
  'minecraft:deepslate_coal_ore': 'minecraft:coal',
  'minecraft:iron_ore': 'minecraft:raw_iron',
  'minecraft:deepslate_iron_ore': 'minecraft:raw_iron',
  'minecraft:copper_ore': 'minecraft:raw_copper',
  'minecraft:deepslate_copper_ore': 'minecraft:raw_copper',
  'minecraft:gold_ore': 'minecraft:raw_gold',
  'minecraft:deepslate_gold_ore': 'minecraft:raw_gold',
  'minecraft:nether_gold_ore': 'minecraft:gold_nugget',
  'minecraft:lapis_ore': 'minecraft:lapis_lazuli',
  'minecraft:deepslate_lapis_ore': 'minecraft:lapis_lazuli',
  'minecraft:redstone_ore': 'minecraft:redstone',
  'minecraft:deepslate_redstone_ore': 'minecraft:redstone',
  'minecraft:diamond_ore': 'minecraft:diamond',
  'minecraft:deepslate_diamond_ore': 'minecraft:diamond',
  'minecraft:emerald_ore': 'minecraft:emerald',
  'minecraft:deepslate_emerald_ore': 'minecraft:emerald',
  'minecraft:quartz_ore': 'minecraft:quartz',
};

export interface CropGrowthSpec {
  readonly state: 'growth' | 'age';
  readonly max: number;
}

export const CROP_MAX_GROWTH: Readonly<Record<string, CropGrowthSpec>> = {
  'minecraft:wheat': { state: 'growth', max: 7 },
  'minecraft:carrots': { state: 'growth', max: 7 },
  'minecraft:potatoes': { state: 'growth', max: 7 },
  'minecraft:beetroot': { state: 'growth', max: 7 },
  'minecraft:nether_wart': { state: 'age', max: 3 },
  'minecraft:sweet_berry_bush': { state: 'growth', max: 3 },
};

export const VALUABLE_ORE_IDS: ReadonlySet<string> = new Set([
  'minecraft:diamond_ore',
  'minecraft:deepslate_diamond_ore',
  'minecraft:emerald_ore',
  'minecraft:deepslate_emerald_ore',
  'minecraft:gold_ore',
  'minecraft:deepslate_gold_ore',
  'minecraft:iron_ore',
  'minecraft:deepslate_iron_ore',
  'minecraft:lapis_ore',
  'minecraft:deepslate_lapis_ore',
  'minecraft:redstone_ore',
  'minecraft:deepslate_redstone_ore',
  'minecraft:quartz_ore',
  'minecraft:ancient_debris',
]);

export const NEGATIVE_EFFECT_IDS: readonly string[] = [
  'poison',
  'wither',
  'weakness',
  'slowness',
  'mining_fatigue',
  'blindness',
  'darkness',
  'nausea',
  'hunger',
  'levitation',
];

export const HOSTILE_FAMILIES: ReadonlySet<string> = new Set([
  'monster',
  'undead',
  'skeleton',
  'zombie',
  'arthropod',
  'illager',
  'piglin',
  'blaze',
  'ghast',
  'enderman',
  'creeper',
  'witch',
]);

export const UNDEAD_FAMILIES: ReadonlySet<string> = new Set(['undead', 'skeleton', 'zombie']);

export function isProtectedBlock(typeId: string): boolean {
  return (
    PROTECTED_BLOCK_IDS.has(typeId) || typeId.endsWith('_shulker_box') || typeId.endsWith('_bed')
  );
}

export function normalizeVector(v: Vec3): Vec3 {
  const len = Math.sqrt(v.x * v.x + v.y * v.y + v.z * v.z);
  if (!Number.isFinite(len) || len < 0.0001) {
    return { x: 0, y: 0, z: 1 };
  }
  return {
    x: Number((v.x / len).toFixed(4)),
    y: Number((v.y / len).toFixed(4)),
    z: Number((v.z / len).toFixed(4)),
  };
}

export function distanceVec3(a: Vec3, b: Vec3): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const dz = a.z - b.z;
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}
