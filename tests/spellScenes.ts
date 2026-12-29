import { SETUPS, type Setup, type Step } from './arcanaSim.js';

/**
 * Many spells answer only to one situation: a creek beside you, three walls, the seventh kneeling.
 * Here is that situation for each of them. The key is the chamber code, with "-" when inverted.
 */
export type Scene = Partial<Setup>;

const times = (n: number, ...steps: readonly Step[]): readonly Step[] =>
  Array.from({ length: n }, () => steps).flat();
const box = (xs: readonly number[], ys: readonly number[], zs: readonly number[], t: string) =>
  xs.flatMap((x) => ys.flatMap((y) => zs.map((z) => [x, y, z, t] as const)));
const span = (from: number, to: number): number[] =>
  Array.from({ length: to - from + 1 }, (_, i) => from + i);

const quiet: readonly Step[] = [];
const wait: Step = ['stand'];
const NORTH = { x: 0, y: -0.1, z: 1 };
const item = (t: string): string => `minecraft:${t}`;
const sideways = span(0, 30).map((t) => [t, t * 0.8, 0, 0] as const);
const house = [
  [2, 0, -1, 'bed'],
  [3, 0, -3, 'crafting_table'],
] as const;
const room = [
  ...box([-3, 3], [0, 1, 2, 3], span(-3, 3), 'oak_planks'),
  ...box(span(-3, 3), [0, 1, 2, 3], [-3, 3], 'oak_planks'),
  ...box(span(-3, 3), [4], span(-3, 3), 'oak_planks'),
];

export const SCENES: Readonly<Record<string, Scene>> = {
  'BEE-': { life: quiet },
  BE: { life: [['strike', 'friend']] },
  DB: { life: quiet, hp: 5 },
  EB: { life: [['strike', 'x 60']] },
  'BCC-': { life: [['wound', 'fall']] },
  CGG: { foeWalk: { x: 0.6, y: 0, z: 0.6 }, life: quiet },
  DBE: { food: 20, life: [['eat', 'minecraft:bread']] },
  DBK: { wear: 0.97, life: times(3, ['strike']) },
  'DBK-': { wear: 0.95, life: times(3, ['hurt', 'entityAttack']) },
  DDE: { life: [['effect', 'slowness']] },
  'DEK-': {
    aimBlock: 'minecraft:wooden_door',
    aimAt: { x: 0, y: 0, z: 4 },
    aim: 'none',
    doorsOpen: true,
    foes: 1,
    foesFrom: 2,
    foeWalk: { x: 0, y: 0, z: 0.4 },
  },
  DFB: { life: [['strike', 'x 60']] },
  'DFB-': { foeHp: 4, life: [['strike', 'x 1']] },
  'DGH-': {
    life: quiet,
    later: box(span(4, 6), [0], span(4, 6), 'wheat@7').map((b) => [20, ...b]),
  },
  'EBK-': {
    life: [['mine', 'minecraft:oak_leaves']],
    extra: box([1, 2, 3], [0, 1], [0, 1], 'oak_leaves'),
  },
  'EGC-': { hand: item('bow'), more: [['arrow', 80]], life: [['shot', 'foe']] },
  'FCH-': {
    extra: [...box(span(-3, -1), [-1], [3], 'farmland'), ...box(span(-3, -1), [0], [3], 'wheat@2')],
  },
  FGF: {
    foes: 5,
    guests: [['minecraft:zombie', 3, 0, 5]],
    life: [
      ['strike', 'foe0'],
      ['strike', 'foe4'],
    ],
  },
  'FHE-': { hand: item('emerald'), life: [['meet', 'villager']] },
  FIE: { seconds: 330, life: times(45, ['mine', 'minecraft:stone']) },
  'FIE-': { seconds: 330, life: times(14, ['mine', 'minecraft:wheat']) },
  GBH: { loot: [['wheat_seeds', 4, 2]], extra: [[3, -1, 3, 'farmland']] },
  'GBH-': {
    loot: [['wheat_seeds', 1, 1]],
    aim: 'none',
    aimBlock: 'minecraft:farmland',
    aimAt: { x: 0, y: -1, z: 3 },
    life: [['drop', 'minecraft:wheat_seeds']],
  },
  'GBK-': {
    aim: 'none',
    aimBlock: 'minecraft:wooden_door',
    aimAt: { x: 0, y: 0, z: 6 },
    doorsOpen: true,
    life: [['swing']],
  },
  GCF: { life: [['sneak'], ['stand'], ['sneak']] },
  'GCF-': { life: [['sneak'], ['stand'], ['sneak']] },
  GEB: { life: quiet, wet: [10, 60] },
  'GEB-': { life: quiet, wet: [10, 60] },
  GEH: { aim: 'none', aimBlock: 'minecraft:oak_sapling', aimAt: { x: 0, y: 0, z: 5 } },
  GFC: { aim: 'none', aimBlock: 'minecraft:chest', hand: item('cobblestone') },
  'GFD-': { extra: [[3, 0, 1, 'water']], inWater: true },
  GFF: {
    loot: [['gold_nugget', -2, -5]],
    extra: [[-2, 0, -5, 'water']],
    life: [['drop', 'minecraft:gold_nugget']],
  },
  'GFF-': {
    loot: [['gold_nugget', -2, -5]],
    extra: [[-2, 0, -5, 'water']],
    life: [['drop', 'minecraft:gold_nugget']],
  },
  'GGF-': { life: [['die', 'friend']] },
  'GHE-': { life: times(3, ['wound', 'friend']) },
  GHG: { food: 20, life: [['eat', 'minecraft:bread'], ['eat', 'minecraft:bread'], ['strike']] },
  'GHI-': {
    extra: [
      [2, 0, 3, 'amethyst_cluster'],
      [3, 0, 3, 'amethyst_cluster'],
    ],
  },
  GHK: { life: times(9, ['mine', 'minecraft:stone']) },
  'GIH-': { life: quiet, later: [[20, 4, 0, 5, 'wheat@6']] },
  HCE: {
    life: [['strike'], ['hurt', 'entityAttack']],
    guests: [['minecraft:villager_v2', 0, 0, -2]],
    look: NORTH,
  },
  'HCE-': { life: quiet, look: NORTH },
  HHE: { life: [...times(12, ['mine', 'minecraft:stone']), ['eat', 'minecraft:bread']] },
  'KFI-': { extra: box(span(-1, 1), [5], span(-1, 1), 'cobblestone') },
  'KIG-': {
    life: quiet,
    path: span(1, 40).map(
      (i) => [i, Math.round(Math.cos(i) * 8), 0, Math.round(Math.sin(i) * 8)] as const,
    ),
  },
  GIH: {
    life: quiet,
    mends: [
      [10, 14],
      [20, 18],
    ],
  },
  'HBH-': {
    extra: [
      ...box([1, 2, 3], [-1], [3], 'farmland'),
      [1, 0, 3, 'wheat@3'],
      [3, 0, 3, 'wheat@3'],
      [2, 0, 3, 'air'],
    ],
  },
  'HBI-': { extra: [[1, 0, 2, 'campfire']], more: [['raw_gold', 6]] },
  'HCB-': { friendEffect: 'poison' },
  HCC: { aloft: [0, 20], extra: [[0, -1, 0, 'air']], life: times(3, ['stand'], ['sneak']) },
  'HCC-': { aloft: [0, 20], extra: [[0, -1, 0, 'air']], life: times(3, ['stand'], ['sneak']) },
  HCH: { more: [['sugar_cane', 2]] },
  'HCH-': {
    extra: [
      [2, 0, -4, 'reeds'],
      [2, 1, -4, 'reeds'],
      [2, 2, -4, 'reeds'],
    ],
  },
  'HCI-': { more: [['snow', 5]], life: times(3, ['hurt', 'entityAttack']) },
  'HCK-': { extra: [[2, 0, 1, 'crafting_table']], life: times(6, ['swing'], wait) },
  'HDG-': { foeHp: 4, foes: 1, life: [['strike', 'x 1']] },
  HDI: { life: [...times(24, wait), ['strike']], burning: [2, 8], wet: [12, 20] },
  'HDI-': { life: quiet, wet: [2, 8], burning: [12, 20] },
  'HDK-': {
    off: item('shield'),
    sneaking: true,
    stillSneaking: true,
    life: [['hurt', 'projectile']],
  },
  HEB: {
    life: [
      ['meet', 'beast'],
      ['place', 'minecraft:oak_sapling'],
      ['place', 'minecraft:torch'],
    ],
  },
  HEC: {
    life: quiet,
    path: [
      [6, 0, 3, 0],
      [12, 0, 7, 0],
    ],
  },
  'HEC-': {
    life: quiet,
    path: [
      [6, 0, -7, 0],
      [12, 0, -9, 0],
    ],
  },
  HEH: { life: [['place', 'minecraft:wheat']] },
  'HEH-': { life: [['place', 'minecraft:wheat']] },
  'HEI-': { hand: item('oak_planks'), aim: 'none', aimAt: { x: 4, y: -1, z: 4 } },
  HEK: { life: [['slot'], ['strike']] },
  HFB: { life: times(22, ['sneak'], ['stand']) },
  'HFB-': { friendEffect: 'poison', life: times(12, ['sneak'], ['stand']) },
  HFC: { life: quiet, path: [[6, 0, -8, 0]], aloft: [6, 8] },
  'HFC-': { life: quiet, extra: box([0], [-1, -2, -3, -4, -5], [1], 'air'), look: NORTH },
  HFK: { off: '', life: times(3, ['strike']) },
  HGG: { life: times(10, ['wound', 'ours']) },
  'HGG-': { life: times(10, ['wound', 'friend']) },
  'HGH-': { aim: 'none', aimBlock: 'minecraft:stripped_oak_log' },
  HGI: { y: -20, more: [['coal', 40]], sneaking: true, life: quiet },
  'HGI-': { aim: 'none', aimBlock: 'minecraft:ice' },
  HIE: { life: [...times(5, ['strike']), ['kill']] },
  'HKC-': {
    life: quiet,
    extra: [
      [0, -1, 0, 'farmland'],
      [0, 0, 0, 'wheat@4'],
    ],
    later: [
      [4, 0, -1, 0, 'dirt'],
      [4, 0, 0, 0, 'air'],
    ],
  },
  HII: {
    life: [['mine', 'minecraft:stone']],
    wet: [4, 6],
    extra: [
      [12, 0, 0, 'water'],
      [12, 1, 0, 'water'],
      [24, 0, 0, 'campfire'],
      [24, 0, 1, 'lava'],
    ],
    path: [
      [4, 12, 0, 0],
      [8, 0, 6, 0],
      [9, 0, 6, 0],
      [10, 0, 6, 0],
      [11, 0, 6, 0],
      [14, 23, 0, 0],
    ],
  },
  'HII-': {
    life: quiet,
    extra: [
      [12, 0, 0, 'water'],
      [12, 1, 0, 'water'],
      [24, 0, 0, 'lava'],
    ],
    path: [
      [4, 12, 0, 0],
      [10, 23, 0, 0],
    ],
  },
  EHF: { life: [wait, wait, ['kill']] },
  'BFD-': { day: 6 },
  BFD: { food: 8, life: times(4, ['pick', 'minecraft:bread']) },
  BHC: {
    life: quiet,
    extra: [
      [4, 0, 0, 'water'],
      [4, 1, 0, 'water'],
    ],
    path: [[1, 4, 0, 0]],
    hp: 6,
  },
  FCE: { life: times(4, ['craft', 'minecraft:bread']) },
  HKF: { aim: 'none', aimBlock: 'minecraft:oak_log', later: [[20, 0, 0, 9, 'air']], life: quiet },
  'HKF-': { seconds: 330, life: quiet },
  'HKH-': { life: quiet, path: [[4, 4, 0, 4]] },
  HKI: { life: times(4, ['tap', 'minecraft:stone']) },
  'HKI-': {
    extra: [[1, -1, 1, 'stone_bricks']],
    life: times(4, ['tap', 'minecraft:stone_bricks']),
  },
  'IBB-': { life: times(7, ['sneak'], ['stand']) },
  'IBC-': {
    aim: 'none',
    aimAt: { x: 0, y: -1, z: 6 },
    extra: box([0], [-1, 0], span(1, 5), 'cobblestone'),
  },
  'IBH-': { aim: 'none', aimBlock: 'minecraft:white_wool', aimAt: { x: 1, y: 0, z: -4 } },
  ICB: { life: [['place', 'minecraft:torch']] },
  'ICB-': { life: [['mine', 'minecraft:torch']] },
  ICF: { off: item('cobblestone'), life: times(3, ['mine', 'minecraft:cobblestone']) },
  ICG: { hand: item('bone') },
  'ICG-': { hand: item('bone') },
  'ICH-': {
    extra: [...box([1], [0, 1, 2], [0], 'oak_log'), ...box([0], [0, 1, 2], [14], 'birch_log')],
  },
  'IDH-': { aim: 'none', aimBlock: 'minecraft:moss_block' },
  'IED-': { look: { x: -1, y: 0, z: 0.05 }, foesFrom: 1, foes: 4, life: quiet },
  IEI: { life: [['place', 'minecraft:cobblestone'], ['boom']] },
  IFB: { life: quiet, extra: box([-1, 1], [-1, -2], [0], 'air') },
  'IFD-': { start: [2500, 0, 0] },
  IFF: {
    life: quiet,
    path: span(0, 24).map((i) => {
      const a = (i / 12) * Math.PI * 2;
      return [i * 2 + 2, Math.cos(a) * 6, 0, Math.sin(a) * 6] as const;
    }),
  },
  IFH: {
    extra: [
      [3, 0, 3, 'poppy'],
      [6, 0, 7, 'dandelion'],
    ],
  },
  IGC: { aim: 'none', aimAt: { x: 0, y: -1, z: 14 }, life: quiet, path: [[6, 0, 0, 13]] },
  'IGC-': { aim: 'none', aimAt: { x: 0, y: -1, z: 14 }, life: quiet, path: [[13, 0, 0, 13]] },
  IGD: { time: 12100, look: { x: -1, y: 0, z: 0 } },
  'IGD-': { time: 500, look: { x: 1, y: 0, z: 0 } },
  'IGH-': { extra: [[2, 0, 3, 'sweet_berry_bush']] },
  IHD: {
    life: [wait, wait, wait, wait, wait, wait, ['sneak']],
    aim: 'none',
    aimAt: { x: 0, y: -1, z: 5 },
  },
  IHI: { hand: item('copper_ingot') },
  'IHI-': { hand: item('diamond') },
  'IIB-': { life: [['hurt', 'entityAttack 14'], ['strike']] },
  IIK: { off: item('iron_axe'), life: [['strike']] },
  'IIK-': { off: item('iron_axe'), life: times(3, ['mine', 'minecraft:stone']) },
  IKB: { life: [['place', 'minecraft:torch']] },
  IKD: { life: quiet, skylight: 8, extra: [[0, 3, 0, 'stone']] },
  'IKD-': { life: quiet, skylight: 8, foeY: 21, foesFrom: 2, extra: [[0, 3, 0, 'stone']] },
  'IKE-': { foeEffect: 'speed' },
  'KBE-': { life: quiet },
  'KBF-': { aim: 'none', aimBlock: 'minecraft:red_stained_glass' },
  KBH: {
    aim: 'friend',
    more: [
      ['poppy', 1],
      ['dandelion', 2],
      ['allium', 1],
    ],
  },
  'KBH-': {
    more: [
      ['poppy', 1],
      ['dandelion', 2],
      ['allium', 1],
    ],
  },
  KBK: {
    life: times(5, ['mine', 'minecraft:stone']),
    hold: ['sword', 'pickaxe', 'axe', 'shovel', 'hoe'].map(
      (t, i) => [i, item(`iron_${t}`)] as const,
    ),
  },
  KCK: {
    armor: [
      item('iron_helmet'),
      item('iron_chestplate'),
      item('iron_leggings'),
      item('iron_boots'),
    ],
  },
  'KCK-': { armor: [item('iron_helmet'), item('leather_chestplate'), '', item('golden_boots')] },
  KDE: { extra: box([-1, 1], [0, 1, 2], [-1, 0, 1], 'stone'), foes: 5 },
  KDG: { life: times(4, ['hurt', 'entityAttack']), path: sideways },
  KEB: { more: [['honeycomb', 1]] },
  KED: { time: 15000, look: { x: 0.921, y: 0.389, z: 0 }, luck: 0, life: quiet },
  'KED-': { time: 15000, look: { x: 0.921, y: 0.389, z: 0 }, luck: 0, turn: 0.06, life: quiet },
  KEE: { extra: house },
  'KEI-': { plainFirst: true, aim: 'none', aimAt: { x: 0, y: -1, z: 5 } },
  KFB: { life: [['sneak'], ['eat', 'minecraft:bread']] },
  'KFB-': { life: [['eat', 'minecraft:bread'], ['sneak']] },
  KFC: { extra: room, more: [['lantern', 1]] },
  'KFC-': { extra: room },
  KFH: { life: quiet, extra: box([-3, 3], [0, 1, 2], [0], 'oak_log') },
  'KFH-': { life: quiet, foesFrom: 0, extra: box([-3, 3], [0, 1, 2], [0], 'oak_log') },
  KFK: { hand: item('stick'), life: times(3, ['swing']) },
  KGI: { aim: 'none', aimBlock: 'minecraft:copper_block', more: [['honeycomb', 2]] },
  'KGI-': { aim: 'none', aimBlock: 'minecraft:waxed_copper' },
  'KHE-': { guests: [['minecraft:villager_v2', 1, 3, 1]], life: quiet },
  KHG: { life: [['swing']], extra: box([-4, -3, -2], [-1], [0, 1], 'water') },
  'KHG-': { life: [['swing']], extra: box([4, 3, 2], [-1], [0, 1], 'water') },
  'KHH-': {
    extra: [
      [2, 0, 3, 'pumpkin'],
      [3, 0, -6, 'melon_block'],
    ],
  },
  KIB: {
    aim: 'none',
    aimBlock: 'minecraft:stone',
    aimAt: { x: 0, y: 2, z: 5 },
    extra: box(span(-2, 2), span(0, 4), [5], 'stone'),
    more: [['glass', 25]],
    look: NORTH,
  },
  'KIB-': {
    aim: 'none',
    aimBlock: 'minecraft:stone',
    aimAt: { x: 0, y: 2, z: 5 },
    extra: box(span(-2, 2), span(0, 4), [5], 'stone'),
    more: [['glass', 25]],
    look: NORTH,
  },
  'KIC-': { look: NORTH, foesFrom: 0, life: quiet },
  'KIE-': { foeEffect: 'poison' },
  'KIF-': { more: [['sugar_cane', 6]] },
  'KII-': { hand: item('cobblestone_slab'), more: [['cobblestone_slab', 8]] },
  KKG: { aim: 'foe', life: quiet, foeWalk: { x: 0, y: 0, z: -0.4 } },
};

/** The scene of a spell: the ordinary day, with what that spell needs. */
export function sceneOf(code: string, inverted: boolean): Setup | null {
  const scene = SCENES[`${code}${inverted ? '-' : ''}`];
  const base = SETUPS[0];
  return scene && base ? { ...base, name: 'cena própria', ...scene } : null;
}
