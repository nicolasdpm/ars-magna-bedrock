import type { BlockGroup } from './arcana.js';

const WOODS = ['oak', 'spruce', 'birch', 'jungle', 'acacia', 'dark_oak', 'mangrove', 'cherry'];
const COLORS = [
  'white',
  'orange',
  'magenta',
  'light_blue',
  'yellow',
  'lime',
  'pink',
  'gray',
  'light_gray',
  'cyan',
  'purple',
  'blue',
  'brown',
  'green',
  'red',
  'black',
];
const ORES = ['coal', 'iron', 'copper', 'gold', 'lapis', 'redstone', 'diamond', 'emerald'];

const list = (...names: string[]): readonly string[] => names.map((n) => `minecraft:${n}`);

export const BLOCK_GROUPS: Readonly<Record<BlockGroup, readonly string[]>> = {
  ore: list(
    ...ORES.map((o) => `${o}_ore`),
    ...ORES.map((o) => `deepslate_${o}_ore`),
    'nether_gold_ore',
    'quartz_ore',
    'ancient_debris',
  ),
  log: list(...WOODS.map((w) => `${w}_log`), 'crimson_stem', 'warped_stem'),
  leaf: list(...WOODS.map((w) => `${w}_leaves`), 'azalea_leaves', 'azalea_leaves_flowered'),
  crop: list('wheat', 'carrots', 'potatoes', 'beetroot', 'nether_wart', 'sweet_berry_bush'),
  flower: list(
    'dandelion',
    'poppy',
    'blue_orchid',
    'allium',
    'azure_bluet',
    'red_tulip',
    'orange_tulip',
    'white_tulip',
    'pink_tulip',
    'oxeye_daisy',
    'cornflower',
    'lily_of_the_valley',
    'wither_rose',
  ),
  water: list('water', 'flowing_water'),
  lava: list('lava', 'flowing_lava'),
  fire: list('fire', 'soul_fire'),
  stone: list(
    'stone',
    'cobblestone',
    'deepslate',
    'cobbled_deepslate',
    'andesite',
    'diorite',
    'granite',
    'tuff',
    'calcite',
    'netherrack',
    'basalt',
    'blackstone',
    'end_stone',
    'sandstone',
    'dripstone_block',
  ),
  soil: list('dirt', 'grass_block', 'podzol', 'coarse_dirt', 'dirt_with_roots', 'mud', 'mycelium'),
  sand: list('sand', 'red_sand', 'gravel'),
  ice: list('ice', 'packed_ice', 'blue_ice', 'frosted_ice'),
  snow: list('snow_layer', 'snow'),
  plant: list(
    'short_grass',
    'tall_grass',
    'fern',
    'large_fern',
    'deadbush',
    'short_dry_grass',
    'tall_dry_grass',
    'leaf_litter',
    'vine',
  ),
  web: list('web'),
  chest: list('chest', 'trapped_chest', 'barrel'),
  furnace: list(
    'furnace',
    'lit_furnace',
    'blast_furnace',
    'lit_blast_furnace',
    'smoker',
    'lit_smoker',
  ),
  light: list(
    'torch',
    'soul_torch',
    'lantern',
    'soul_lantern',
    'glowstone',
    'sea_lantern',
    'campfire',
    'soul_campfire',
    'shroomlight',
    'lit_redstone_lamp',
  ),
  bell: list('bell', 'noteblock'),
  spawner: list('mob_spawner', 'trial_spawner'),
  thorn: list('cactus', 'sweet_berry_bush', 'wither_rose', 'magma', 'pointed_dripstone'),
  mushroom: list('brown_mushroom', 'red_mushroom', 'crimson_fungus', 'warped_fungus'),
  wool: list(...COLORS.map((c) => `${c}_wool`)),
  glass: list('glass', 'glass_pane', ...COLORS.map((c) => `${c}_stained_glass`)),
  metal: list('iron_block', 'gold_block', 'copper_block', 'raw_iron_block', 'iron_bars', 'anvil'),
  door: list(
    ...['wooden', ...WOODS.slice(1)].map((w) => `${w}_door`),
    'iron_door',
    'fence_gate',
    ...WOODS.slice(1).map((w) => `${w}_fence_gate`),
    'trapdoor',
    ...WOODS.slice(1).map((w) => `${w}_trapdoor`),
    'iron_trapdoor',
  ),
  switch: list(
    'lever',
    'stone_button',
    'wooden_button',
    'redstone_lamp',
    'lit_redstone_lamp',
    'redstone_wire',
    'copper_bulb',
  ),
  farmland: list('farmland'),
  cauldron: list('cauldron'),
  bed: list('bed'),
  book: list('bookshelf', 'chiseled_bookshelf', 'lectern', 'enchanting_table'),
};

const SETS: ReadonlyMap<string, ReadonlySet<string>> = new Map(
  Object.entries(BLOCK_GROUPS).map(([name, ids]) => [name, new Set(ids)]),
);

export function inGroup(typeId: string, group: BlockGroup): boolean {
  return SETS.get(group)?.has(typeId) === true;
}

/** Cells a body can stand in and a temporary block may take. */
export function isOpen(typeId: string): boolean {
  return (
    typeId === 'minecraft:air' ||
    inGroup(typeId, 'plant') ||
    inGroup(typeId, 'fire') ||
    typeId === 'minecraft:snow_layer' ||
    typeId.startsWith('minecraft:light_block')
  );
}

/** Plain full blocks that lose nothing when they are changed and put back. */
export function isPlain(typeId: string): boolean {
  return (
    inGroup(typeId, 'stone') ||
    inGroup(typeId, 'soil') ||
    inGroup(typeId, 'sand') ||
    inGroup(typeId, 'wool') ||
    inGroup(typeId, 'leaf') ||
    typeId.endsWith('_planks') ||
    typeId === 'minecraft:glass' ||
    typeId === 'minecraft:stone_bricks' ||
    typeId === 'minecraft:brick_block' ||
    typeId === 'minecraft:snow' ||
    typeId === 'minecraft:ice' ||
    typeId === 'minecraft:packed_ice'
  );
}
