import type { LullElement, MolangPresetId } from '../domain/types.js';
import type { ParticleVariables } from './particleBridge.js';

export interface Vec3 {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface ItemSnapshot {
  readonly typeId: string;
  readonly amount: number;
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
  readonly isPersistent?: boolean;
}

export interface OffhandCatalystSpec {
  readonly itemId: string;
  readonly labelPt: string;
  readonly preferredElement: LullElement | null;
  readonly costDiscount: number; // 0..0.35
  readonly powerBonus: number; // 0..0.4
  readonly radiusBonus: number; // 0..3
  readonly durationBonusTicks: number;
  readonly effectNotePt: string;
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

export interface FurnaceAccelerationResult {
  readonly smelted: number;
  readonly outputId: string | null;
}

export interface WorldActionPort {
  getPlayerId(): string;
  getPlayerName(): string;
  getDimensionId(): string;
  getPlayerLocation(): Vec3;
  getPlayerViewDirection(): Vec3;
  getCurrentTick(): number;
  isSneaking(): boolean;
  isOperator(): boolean;
  setActionBar(message: string): void;
  setTitle(rawTitle: string, rawSubtitle?: string): void;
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
  setTimeOfDay(timeOfDayTicks: number): boolean;
  getTimeOfDay?(): number;
  repairEquippedItem(amount: number): boolean;
  getPlayerEffectsSummary(): readonly string[];
  getOffhandItem(): ItemSnapshot | null;
  consumeOffhandItem(amount: number): boolean;
  replaceOffhandItem(newTypeId: string, amount: number): boolean;
  accelerateFurnace(location: Vec3, maxItems: number): FurnaceAccelerationResult;
  shearSheepEntity(entityId: string): boolean;
  triggerBlockPulse(location: Vec3): boolean;
  enqueueBlockWork(tasks: readonly (() => void)[]): void;
  registerRefractionZone(zone: RefractionZoneRequest): void;
  registerTempBlock(
    location: Vec3,
    previousTypeId: string,
    expectedTypeId: string,
    ttlTicks: number,
  ): void;
}

export const PROTECTED_BLOCK_IDS: ReadonlySet<string> = new Set([
  'minecraft:bedrock',
  'minecraft:barrier',
  'minecraft:light_block_0',
  'minecraft:light_block_1',
  'minecraft:light_block_2',
  'minecraft:light_block_3',
  'minecraft:light_block_4',
  'minecraft:light_block_5',
  'minecraft:light_block_6',
  'minecraft:light_block_7',
  'minecraft:light_block_8',
  'minecraft:light_block_9',
  'minecraft:light_block_10',
  'minecraft:light_block_11',
  'minecraft:light_block_12',
  'minecraft:light_block_13',
  'minecraft:light_block_14',
  'minecraft:light_block_15',
  'minecraft:border_block',
  'minecraft:allow',
  'minecraft:deny',
  'minecraft:portal',
  'minecraft:end_portal',
  'minecraft:end_portal_frame',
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
  'minecraft:undyed_shulker_box',
  'minecraft:hopper',
  'minecraft:dropper',
  'minecraft:dispenser',
  'minecraft:crafter',
  'minecraft:furnace',
  'minecraft:lit_furnace',
  'minecraft:blast_furnace',
  'minecraft:lit_blast_furnace',
  'minecraft:smoker',
  'minecraft:lit_smoker',
  'minecraft:brewing_stand',
  'minecraft:enchanting_table',
  'minecraft:chiseled_bookshelf',
  'minecraft:decorated_pot',
  'minecraft:lectern',
  'minecraft:conduit',
  'minecraft:dragon_egg',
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

export const FURNACE_BLOCK_IDS: ReadonlySet<string> = new Set([
  'minecraft:furnace',
  'minecraft:lit_furnace',
  'minecraft:blast_furnace',
  'minecraft:lit_blast_furnace',
  'minecraft:smoker',
  'minecraft:lit_smoker',
]);

export const FURNACE_FUEL_ITEMS: ReadonlySet<string> = new Set([
  'minecraft:coal',
  'minecraft:charcoal',
  'minecraft:coal_block',
  'minecraft:blaze_rod',
  'minecraft:blaze_powder',
  'minecraft:lava_bucket',
  'minecraft:dried_kelp_block',
  'minecraft:bamboo',
  'minecraft:stick',
  'minecraft:oak_planks',
  'minecraft:spruce_planks',
  'minecraft:birch_planks',
  'minecraft:jungle_planks',
  'minecraft:acacia_planks',
  'minecraft:dark_oak_planks',
]);

/** 58 authentic vanilla Bedrock smelting recipes (slot 0 -> slot 2). */
export const FURNACE_SMELT_RECIPES: Readonly<Record<string, string>> = {
  'minecraft:raw_iron': 'minecraft:iron_ingot',
  'minecraft:raw_gold': 'minecraft:gold_ingot',
  'minecraft:raw_copper': 'minecraft:copper_ingot',
  'minecraft:iron_ore': 'minecraft:iron_ingot',
  'minecraft:deepslate_iron_ore': 'minecraft:iron_ingot',
  'minecraft:gold_ore': 'minecraft:gold_ingot',
  'minecraft:deepslate_gold_ore': 'minecraft:gold_ingot',
  'minecraft:copper_ore': 'minecraft:copper_ingot',
  'minecraft:deepslate_copper_ore': 'minecraft:copper_ingot',
  'minecraft:nether_gold_ore': 'minecraft:gold_ingot',
  'minecraft:ancient_debris': 'minecraft:netherite_scrap',
  'minecraft:coal_ore': 'minecraft:coal',
  'minecraft:deepslate_coal_ore': 'minecraft:coal',
  'minecraft:diamond_ore': 'minecraft:diamond',
  'minecraft:deepslate_diamond_ore': 'minecraft:diamond',
  'minecraft:emerald_ore': 'minecraft:emerald',
  'minecraft:deepslate_emerald_ore': 'minecraft:emerald',
  'minecraft:lapis_ore': 'minecraft:lapis_lazuli',
  'minecraft:deepslate_lapis_ore': 'minecraft:lapis_lazuli',
  'minecraft:redstone_ore': 'minecraft:redstone',
  'minecraft:deepslate_redstone_ore': 'minecraft:redstone',
  'minecraft:quartz_ore': 'minecraft:quartz',
  'minecraft:cobblestone': 'minecraft:stone',
  'minecraft:cobbled_deepslate': 'minecraft:deepslate',
  'minecraft:stone': 'minecraft:smooth_stone',
  'minecraft:sand': 'minecraft:glass',
  'minecraft:red_sand': 'minecraft:glass',
  'minecraft:sandstone': 'minecraft:smooth_sandstone',
  'minecraft:red_sandstone': 'minecraft:smooth_red_sandstone',
  'minecraft:clay_ball': 'minecraft:brick',
  'minecraft:clay': 'minecraft:hardened_clay',
  'minecraft:netherrack': 'minecraft:netherbrick',
  'minecraft:basalt': 'minecraft:smooth_basalt',
  'minecraft:quartz_block': 'minecraft:smooth_quartz',
  'minecraft:stone_bricks': 'minecraft:cracked_stone_bricks',
  'minecraft:deepslate_bricks': 'minecraft:cracked_deepslate_bricks',
  'minecraft:nether_brick': 'minecraft:cracked_nether_bricks',
  'minecraft:beef': 'minecraft:cooked_beef',
  'minecraft:porkchop': 'minecraft:cooked_porkchop',
  'minecraft:chicken': 'minecraft:cooked_chicken',
  'minecraft:mutton': 'minecraft:cooked_mutton',
  'minecraft:rabbit': 'minecraft:cooked_rabbit',
  'minecraft:cod': 'minecraft:cooked_cod',
  'minecraft:salmon': 'minecraft:cooked_salmon',
  'minecraft:potato': 'minecraft:baked_potato',
  'minecraft:kelp': 'minecraft:dried_kelp',
  'minecraft:cactus': 'minecraft:green_dye',
  'minecraft:sea_pickle': 'minecraft:lime_dye',
  'minecraft:wet_sponge': 'minecraft:sponge',
  'minecraft:chorus_fruit': 'minecraft:popped_chorus_fruit',
  'minecraft:oak_log': 'minecraft:charcoal',
  'minecraft:spruce_log': 'minecraft:charcoal',
  'minecraft:birch_log': 'minecraft:charcoal',
  'minecraft:jungle_log': 'minecraft:charcoal',
  'minecraft:acacia_log': 'minecraft:charcoal',
  'minecraft:dark_oak_log': 'minecraft:charcoal',
  'minecraft:mangrove_log': 'minecraft:charcoal',
  'minecraft:cherry_log': 'minecraft:charcoal',
};

export const BLAST_FURNACE_SMELT_RECIPES: Readonly<Record<string, string>> = {
  'minecraft:raw_iron': 'minecraft:iron_ingot',
  'minecraft:raw_gold': 'minecraft:gold_ingot',
  'minecraft:raw_copper': 'minecraft:copper_ingot',
  'minecraft:iron_ore': 'minecraft:iron_ingot',
  'minecraft:deepslate_iron_ore': 'minecraft:iron_ingot',
  'minecraft:gold_ore': 'minecraft:gold_ingot',
  'minecraft:deepslate_gold_ore': 'minecraft:gold_ingot',
  'minecraft:copper_ore': 'minecraft:copper_ingot',
  'minecraft:deepslate_copper_ore': 'minecraft:copper_ingot',
  'minecraft:nether_gold_ore': 'minecraft:gold_ingot',
  'minecraft:ancient_debris': 'minecraft:netherite_scrap',
  'minecraft:coal_ore': 'minecraft:coal',
  'minecraft:deepslate_coal_ore': 'minecraft:coal',
  'minecraft:diamond_ore': 'minecraft:diamond',
  'minecraft:deepslate_diamond_ore': 'minecraft:diamond',
  'minecraft:emerald_ore': 'minecraft:emerald',
  'minecraft:deepslate_emerald_ore': 'minecraft:emerald',
  'minecraft:lapis_ore': 'minecraft:lapis_lazuli',
  'minecraft:deepslate_lapis_ore': 'minecraft:lapis_lazuli',
  'minecraft:redstone_ore': 'minecraft:redstone',
  'minecraft:deepslate_redstone_ore': 'minecraft:redstone',
  'minecraft:quartz_ore': 'minecraft:quartz',
};

export const SMOKER_SMELT_RECIPES: Readonly<Record<string, string>> = {
  'minecraft:beef': 'minecraft:cooked_beef',
  'minecraft:porkchop': 'minecraft:cooked_porkchop',
  'minecraft:chicken': 'minecraft:cooked_chicken',
  'minecraft:mutton': 'minecraft:cooked_mutton',
  'minecraft:rabbit': 'minecraft:cooked_rabbit',
  'minecraft:cod': 'minecraft:cooked_cod',
  'minecraft:salmon': 'minecraft:cooked_salmon',
  'minecraft:potato': 'minecraft:baked_potato',
  'minecraft:kelp': 'minecraft:dried_kelp',
};

export const SHEEP_COLOR_TO_WOOL: readonly string[] = [
  'minecraft:white_wool',
  'minecraft:orange_wool',
  'minecraft:magenta_wool',
  'minecraft:light_blue_wool',
  'minecraft:yellow_wool',
  'minecraft:lime_wool',
  'minecraft:pink_wool',
  'minecraft:gray_wool',
  'minecraft:light_gray_wool',
  'minecraft:cyan_wool',
  'minecraft:purple_wool',
  'minecraft:blue_wool',
  'minecraft:brown_wool',
  'minecraft:green_wool',
  'minecraft:red_wool',
  'minecraft:black_wool',
];

export const NATURAL_LOG_IDS: ReadonlySet<string> = new Set([
  'minecraft:oak_log',
  'minecraft:spruce_log',
  'minecraft:birch_log',
  'minecraft:jungle_log',
  'minecraft:acacia_log',
  'minecraft:dark_oak_log',
  'minecraft:mangrove_log',
  'minecraft:cherry_log',
  'minecraft:crimson_stem',
  'minecraft:warped_stem',
]);

export const NATURAL_LEAF_IDS: ReadonlySet<string> = new Set([
  'minecraft:oak_leaves',
  'minecraft:spruce_leaves',
  'minecraft:birch_leaves',
  'minecraft:jungle_leaves',
  'minecraft:acacia_leaves',
  'minecraft:dark_oak_leaves',
  'minecraft:mangrove_leaves',
  'minecraft:cherry_leaves',
  'minecraft:azalea_leaves',
  'minecraft:azalea_leaves_flowered',
  'minecraft:nether_wart_block',
  'minecraft:warped_wart_block',
]);

export const LOG_TO_SAPLING_MAP: Readonly<Record<string, string>> = {
  'minecraft:oak_log': 'minecraft:oak_sapling',
  'minecraft:spruce_log': 'minecraft:spruce_sapling',
  'minecraft:birch_log': 'minecraft:birch_sapling',
  'minecraft:jungle_log': 'minecraft:jungle_sapling',
  'minecraft:acacia_log': 'minecraft:acacia_sapling',
  'minecraft:dark_oak_log': 'minecraft:dark_oak_sapling',
  'minecraft:cherry_log': 'minecraft:cherry_sapling',
  'minecraft:mangrove_log': 'minecraft:mangrove_propagule',
  'minecraft:crimson_stem': 'minecraft:crimson_fungus',
  'minecraft:warped_stem': 'minecraft:warped_fungus',
};

export const SOIL_BLOCK_IDS: ReadonlySet<string> = new Set([
  'minecraft:dirt',
  'minecraft:grass_block',
  'minecraft:podzol',
  'minecraft:mycelium',
  'minecraft:coarse_dirt',
  'minecraft:dirt_with_roots',
  'minecraft:moss_block',
  'minecraft:mud',
  'minecraft:crimson_nylium',
  'minecraft:warped_nylium',
]);

/** 22+ vanilla offhand catalysts powering Ars Magna v2.0 spells. */
export const OFFHAND_CATALYST_MAP: Readonly<Record<string, OffhandCatalystSpec>> = {
  'minecraft:amethyst_shard': {
    itemId: 'minecraft:amethyst_shard',
    labelPt: 'Fragmento de Ametista',
    preferredElement: 'Caelum',
    costDiscount: 0.12,
    powerBonus: 0.15,
    radiusBonus: 1,
    durationBonusTicks: 40,
    effectNotePt: 'Ressonância cristalina (-12% Mana, +15% poder).',
  },
  'minecraft:quartz': {
    itemId: 'minecraft:quartz',
    labelPt: 'Quartzo do Nether',
    preferredElement: 'Caelum',
    costDiscount: 0.1,
    powerBonus: 0.12,
    radiusBonus: 0,
    durationBonusTicks: 60,
    effectNotePt: 'Clareza ótica (+3s duração).',
  },
  'minecraft:lapis_lazuli': {
    itemId: 'minecraft:lapis_lazuli',
    labelPt: 'Lápis-Lazúli',
    preferredElement: 'Aqua',
    costDiscount: 0.18,
    powerBonus: 0.08,
    radiusBonus: 1,
    durationBonusTicks: 20,
    effectNotePt: 'Economia arcana (-18% Mana).',
  },
  'minecraft:redstone': {
    itemId: 'minecraft:redstone',
    labelPt: 'Pó de Redstone',
    preferredElement: 'Ignis',
    costDiscount: 0.05,
    powerBonus: 0.2,
    radiusBonus: 2,
    durationBonusTicks: 20,
    effectNotePt: 'Amplificação elétrica (+20% poder, +2 raio).',
  },
  'minecraft:glowstone_dust': {
    itemId: 'minecraft:glowstone_dust',
    labelPt: 'Pó de Pedra Luminosa',
    preferredElement: 'Caelum',
    costDiscount: 0.08,
    powerBonus: 0.25,
    radiusBonus: 1,
    durationBonusTicks: 60,
    effectNotePt: 'Brilho solar (+25% cura/luz).',
  },
  'minecraft:blaze_powder': {
    itemId: 'minecraft:blaze_powder',
    labelPt: 'Pó de Blaze',
    preferredElement: 'Ignis',
    costDiscount: 0,
    powerBonus: 0.3,
    radiusBonus: 1,
    durationBonusTicks: 0,
    effectNotePt: 'Calor extremo (+30% poder ígneo / fornalha).',
  },
  'minecraft:blaze_rod': {
    itemId: 'minecraft:blaze_rod',
    labelPt: 'Vareta de Blaze',
    preferredElement: 'Ignis',
    costDiscount: 0.1,
    powerBonus: 0.35,
    radiusBonus: 1,
    durationBonusTicks: 20,
    effectNotePt: 'Fornalha suprema (+35% potência).',
  },
  'minecraft:coal': {
    itemId: 'minecraft:coal',
    labelPt: 'Carvão',
    preferredElement: 'Ignis',
    costDiscount: 0.08,
    powerBonus: 0.15,
    radiusBonus: 0,
    durationBonusTicks: 0,
    effectNotePt: 'Combustível da Forja de Athanor.',
  },
  'minecraft:feather': {
    itemId: 'minecraft:feather',
    labelPt: 'Pena',
    preferredElement: 'Aer',
    costDiscount: 0.2,
    powerBonus: 0.05,
    radiusBonus: 0,
    durationBonusTicks: 80,
    effectNotePt: 'Leveza aérea (-20% Mana, +4s queda suave).',
  },
  'minecraft:ender_pearl': {
    itemId: 'minecraft:ender_pearl',
    labelPt: 'Pérola do End',
    preferredElement: 'Aer',
    costDiscount: 0.1,
    powerBonus: 0.1,
    radiusBonus: 2,
    durationBonusTicks: 0,
    effectNotePt: 'Alcance dimensional (+4m em Translação).',
  },
  'minecraft:clock': {
    itemId: 'minecraft:clock',
    labelPt: 'Relógio',
    preferredElement: 'Terra',
    costDiscount: 0.1,
    powerBonus: 0.08,
    radiusBonus: 1,
    durationBonusTicks: 100,
    effectNotePt: 'Precisão de Chronos (+5s duração).',
  },
  'minecraft:compass': {
    itemId: 'minecraft:compass',
    labelPt: 'Bússola',
    preferredElement: 'Terra',
    costDiscount: 0.1,
    powerBonus: 0.05,
    radiusBonus: 3,
    durationBonusTicks: 20,
    effectNotePt: 'Sonar ampliado (+3 raio mineral).',
  },
  'minecraft:shears': {
    itemId: 'minecraft:shears',
    labelPt: 'Tesoura',
    preferredElement: 'Terra',
    costDiscount: 0.1,
    powerBonus: 0,
    radiusBonus: 1,
    durationBonusTicks: 0,
    effectNotePt: 'Ativa tosquia segura em área na Bênção Pastoral.',
  },
  'minecraft:bone_meal': {
    itemId: 'minecraft:bone_meal',
    labelPt: 'Farinha de Osso',
    preferredElement: 'Terra',
    costDiscount: 0.12,
    powerBonus: 0.1,
    radiusBonus: 2,
    durationBonusTicks: 0,
    effectNotePt: 'Amplia raio de florescimento agrário (+2).',
  },
  'minecraft:emerald': {
    itemId: 'minecraft:emerald',
    labelPt: 'Esmeralda',
    preferredElement: 'Caelum',
    costDiscount: 0.15,
    powerBonus: 0.2,
    radiusBonus: 2,
    durationBonusTicks: 40,
    effectNotePt: 'Bênção cívica em aldeões e aliados.',
  },
  'minecraft:golden_apple': {
    itemId: 'minecraft:golden_apple',
    labelPt: 'Maçã Dourada',
    preferredElement: 'Caelum',
    costDiscount: 0.15,
    powerBonus: 0.3,
    radiusBonus: 1,
    durationBonusTicks: 80,
    effectNotePt: 'Cura soberana (+30% potência).',
  },
  'minecraft:iron_ingot': {
    itemId: 'minecraft:iron_ingot',
    labelPt: 'Barra de Ferro',
    preferredElement: 'Terra',
    costDiscount: 0.08,
    powerBonus: 0.15,
    radiusBonus: 1,
    durationBonusTicks: 20,
    effectNotePt: 'Dobra reparo de durabilidade e atração magnética.',
  },
  'minecraft:gold_ingot': {
    itemId: 'minecraft:gold_ingot',
    labelPt: 'Barra de Ouro',
    preferredElement: 'Ignis',
    costDiscount: 0.12,
    powerBonus: 0.18,
    radiusBonus: 1,
    durationBonusTicks: 40,
    effectNotePt: 'Nobreza alquímica e proteção de sentinelas.',
  },
  'minecraft:honeycomb': {
    itemId: 'minecraft:honeycomb',
    labelPt: 'Favo de Mel',
    preferredElement: 'Terra',
    costDiscount: 0.1,
    powerBonus: 0.1,
    radiusBonus: 1,
    durationBonusTicks: 0,
    effectNotePt: 'Reverte oxidação de cobre na Alquimia Mineral.',
  },
  'minecraft:water_bucket': {
    itemId: 'minecraft:water_bucket',
    labelPt: 'Balde de Água',
    preferredElement: 'Aqua',
    costDiscount: 0.12,
    powerBonus: 0.15,
    radiusBonus: 2,
    durationBonusTicks: 0,
    effectNotePt: 'Amplia endurecimento de concreto e chuva.',
  },
  'minecraft:snowball': {
    itemId: 'minecraft:snowball',
    labelPt: 'Bola de Neve',
    preferredElement: 'Aqua',
    costDiscount: 0.1,
    powerBonus: 0.15,
    radiusBonus: 2,
    durationBonusTicks: 40,
    effectNotePt: 'Congelamento rápido de água e lava.',
  },
  'minecraft:obsidian': {
    itemId: 'minecraft:obsidian',
    labelPt: 'Obsidiana',
    preferredElement: 'Terra',
    costDiscount: 0.05,
    powerBonus: 0.25,
    radiusBonus: 1,
    durationBonusTicks: 60,
    effectNotePt: 'Gravidade e resistência amplificadas.',
  },
  'minecraft:ghast_tear': {
    itemId: 'minecraft:ghast_tear',
    labelPt: 'Lágrima de Ghast',
    preferredElement: 'Aqua',
    costDiscount: 0.12,
    powerBonus: 0.28,
    radiusBonus: 2,
    durationBonusTicks: 60,
    effectNotePt: 'Reforça vórtices e regeneração vital.',
  },
  'minecraft:copper_ingot': {
    itemId: 'minecraft:copper_ingot',
    labelPt: 'Barra de Cobre',
    preferredElement: 'Ignis',
    costDiscount: 0.1,
    powerBonus: 0.12,
    radiusBonus: 2,
    durationBonusTicks: 0,
    effectNotePt: 'Condutividade harmônica para redstone e sinos.',
  },
};

export const ITEM_ALCHEMY_MAP: Readonly<Record<string, string>> = {
  'minecraft:raw_iron': 'minecraft:iron_ingot',
  'minecraft:raw_gold': 'minecraft:gold_ingot',
  'minecraft:raw_copper': 'minecraft:copper_ingot',
  'minecraft:sand': 'minecraft:glass',
  'minecraft:cobblestone': 'minecraft:stone',
  'minecraft:clay_ball': 'minecraft:brick',
  'minecraft:rotten_flesh': 'minecraft:leather',
  'minecraft:coal': 'minecraft:charcoal',
  'minecraft:iron_ingot': 'minecraft:gold_nugget',
  'minecraft:gravel': 'minecraft:flint',
  'minecraft:netherrack': 'minecraft:netherbrick',
  'minecraft:cactus': 'minecraft:green_dye',
  'minecraft:kelp': 'minecraft:dried_kelp',
  'minecraft:potato': 'minecraft:baked_potato',
  'minecraft:beef': 'minecraft:cooked_beef',
  'minecraft:porkchop': 'minecraft:cooked_porkchop',
  'minecraft:chicken': 'minecraft:cooked_chicken',
};

export const COPPER_OXIDATION_NEXT: Readonly<Record<string, string>> = {
  'minecraft:copper_block': 'minecraft:exposed_copper',
  'minecraft:exposed_copper': 'minecraft:weathered_copper',
  'minecraft:weathered_copper': 'minecraft:oxidized_copper',
  'minecraft:cut_copper': 'minecraft:exposed_cut_copper',
  'minecraft:exposed_cut_copper': 'minecraft:weathered_cut_copper',
  'minecraft:weathered_cut_copper': 'minecraft:oxidized_cut_copper',
  'minecraft:chiseled_copper': 'minecraft:exposed_chiseled_copper',
  'minecraft:exposed_chiseled_copper': 'minecraft:weathered_chiseled_copper',
  'minecraft:weathered_chiseled_copper': 'minecraft:oxidized_chiseled_copper',
  'minecraft:copper_grate': 'minecraft:exposed_copper_grate',
  'minecraft:exposed_copper_grate': 'minecraft:weathered_copper_grate',
  'minecraft:weathered_copper_grate': 'minecraft:oxidized_copper_grate',
  'minecraft:copper_bulb': 'minecraft:exposed_copper_bulb',
  'minecraft:exposed_copper_bulb': 'minecraft:weathered_copper_bulb',
  'minecraft:weathered_copper_bulb': 'minecraft:oxidized_copper_bulb',
};

export const COPPER_OXIDATION_PREV: Readonly<Record<string, string>> = Object.fromEntries(
  Object.entries(COPPER_OXIDATION_NEXT).map(([k, v]) => [v, k]),
);

export const CONCRETE_HARDEN_MAP: Readonly<Record<string, string>> = {
  'minecraft:white_concrete_powder': 'minecraft:white_concrete',
  'minecraft:orange_concrete_powder': 'minecraft:orange_concrete',
  'minecraft:magenta_concrete_powder': 'minecraft:magenta_concrete',
  'minecraft:light_blue_concrete_powder': 'minecraft:light_blue_concrete',
  'minecraft:yellow_concrete_powder': 'minecraft:yellow_concrete',
  'minecraft:lime_concrete_powder': 'minecraft:lime_concrete',
  'minecraft:pink_concrete_powder': 'minecraft:pink_concrete',
  'minecraft:gray_concrete_powder': 'minecraft:gray_concrete',
  'minecraft:light_gray_concrete_powder': 'minecraft:light_gray_concrete',
  'minecraft:cyan_concrete_powder': 'minecraft:cyan_concrete',
  'minecraft:purple_concrete_powder': 'minecraft:purple_concrete',
  'minecraft:blue_concrete_powder': 'minecraft:blue_concrete',
  'minecraft:brown_concrete_powder': 'minecraft:brown_concrete',
  'minecraft:green_concrete_powder': 'minecraft:green_concrete',
  'minecraft:red_concrete_powder': 'minecraft:red_concrete',
  'minecraft:black_concrete_powder': 'minecraft:black_concrete',
};

export const REDSTONE_TOGGLE_IDS: ReadonlySet<string> = new Set([
  'minecraft:redstone_lamp',
  'minecraft:lit_redstone_lamp',
  'minecraft:bell',
  'minecraft:noteblock',
  'minecraft:copper_bulb',
  'minecraft:exposed_copper_bulb',
  'minecraft:weathered_copper_bulb',
  'minecraft:oxidized_copper_bulb',
]);

export const BUILDING_BLOCK_ALLOWLIST: ReadonlySet<string> = new Set([
  'minecraft:cobblestone',
  'minecraft:stone',
  'minecraft:stone_bricks',
  'minecraft:deepslate_bricks',
  'minecraft:cobbled_deepslate',
  'minecraft:oak_planks',
  'minecraft:spruce_planks',
  'minecraft:birch_planks',
  'minecraft:jungle_planks',
  'minecraft:acacia_planks',
  'minecraft:dark_oak_planks',
  'minecraft:dirt',
  'minecraft:glass',
  'minecraft:andesite',
  'minecraft:diorite',
  'minecraft:granite',
  'minecraft:sandstone',
  'minecraft:brick_block',
  'minecraft:netherrack',
  'minecraft:end_stone',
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
  readonly dropItemId: string;
  readonly dropCount: number;
}

export const CROP_MAX_GROWTH: Readonly<Record<string, CropGrowthSpec>> = {
  'minecraft:wheat': { state: 'growth', max: 7, dropItemId: 'minecraft:wheat', dropCount: 2 },
  'minecraft:carrots': { state: 'growth', max: 7, dropItemId: 'minecraft:carrot', dropCount: 3 },
  'minecraft:potatoes': { state: 'growth', max: 7, dropItemId: 'minecraft:potato', dropCount: 3 },
  'minecraft:beetroot': { state: 'growth', max: 7, dropItemId: 'minecraft:beetroot', dropCount: 2 },
  'minecraft:nether_wart': {
    state: 'age',
    max: 3,
    dropItemId: 'minecraft:nether_wart',
    dropCount: 2,
  },
  'minecraft:sweet_berry_bush': {
    state: 'growth',
    max: 3,
    dropItemId: 'minecraft:sweet_berries',
    dropCount: 2,
  },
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
  'minecraft:copper_ore',
  'minecraft:deepslate_copper_ore',
  'minecraft:coal_ore',
  'minecraft:deepslate_coal_ore',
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
    PROTECTED_BLOCK_IDS.has(typeId) ||
    typeId.startsWith('minecraft:light_block_') ||
    typeId.endsWith('_shulker_box') ||
    typeId.endsWith('_bed')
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
