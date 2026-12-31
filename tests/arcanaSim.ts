import type { ActiveEffect, ArcanaEvent, Being, HeldItem, Vec } from '../src/domain/arcana.js';
import { lettersOf, type SpellScript } from '../src/domain/arcana.js';
import type { BedrockSpellSpec } from '../src/domain/types.js';
import { createPlayerArcaneState, MAX_FOCUS } from '../src/engine/focusSystem.js';
import { DEFAULT_WORLD_CONFIG } from '../src/engine/worldConfig.js';
import type { GrimoireState } from '../src/persistence/grimoireStorage.js';
import { ArcanaContext } from '../src/runtime/arcana/arcanaContext.js';
import type { ArcanaPort, EquipSlot } from '../src/runtime/arcana/arcanaPort.js';
import { WardBook } from '../src/runtime/arcana/wardBook.js';
import {
  type BlockSnapshot,
  CROP_MAX_GROWTH,
  type FurnaceAccelerationResult,
  type ItemSnapshot,
  isProtectedBlock,
} from '../src/runtime/worldTables.js';
import { InMemoryPropertyStore } from './mockWorldPort.js';

/**
 * A small simulated world: flat ground, a farm, trees, water, lava, a wall, chests, creatures
 * with life and effects. It writes down everything a spell does to it, in order.
 */
interface Mob {
  readonly id: string;
  readonly typeId: string;
  location: Vec;
  hp: number;
  readonly max: number;
  readonly families: readonly string[];
  readonly hostile: boolean;
  baby?: boolean;
  tamed?: boolean;
  onFire?: boolean;
  airborne?: boolean;
  sneaking?: boolean;
  item?: { readonly typeId: string; readonly amount: number };
  readonly effects: Map<string, ActiveEffect>;
}

export interface Setup {
  readonly name: string;
  readonly aim: 'foe' | 'friend' | 'beast' | 'none';
  readonly look: Vec;
  readonly aimBlock: string;
  /** Where that block is; by default it stands nine blocks ahead. */
  readonly aimAt?: Vec;
  readonly time: number;
  readonly sky: 'Clear' | 'Rain' | 'Thunder';
  readonly hand: string;
  readonly off: string;
  readonly hp: number;
  readonly food: number;
  readonly sneaking: boolean;
  readonly light: number;
  readonly skylight: number;
  readonly y: number;
  readonly mana: number;
  readonly moon: number;
  readonly day: number;
  readonly effects: readonly string[];
  readonly foes: number;
  readonly onFire?: boolean;
  readonly inWater?: boolean;
  readonly dim?: string;
  /** Extra blocks around the caster: [x, height above the feet, z, block]. */
  readonly extra?: readonly (readonly [number, number, number, string])[];
  /** The caster walks this much every half second. */
  readonly walk?: Vec;
  /** Distance of the nearest foe and life of the biggest one. */
  readonly foesFrom?: number;
  readonly foeMax?: number;
  /** Height of the foes above the caster. */
  readonly foeY?: number;
  /** Casts again after a few seconds, standing if it was sneaking. */
  readonly twice?: boolean;
  /** How far the engraved place (anchor) is; none by default. */
  readonly anchor?: number;
  readonly barefoot?: boolean;
  /** Keeps kneeling through the first quiet stretch and far into the scene. */
  readonly stillSneaking?: boolean;
  readonly more?: readonly (readonly [string, number])[];
  /** Items this caster does not carry. */
  readonly lacks?: readonly string[];
  /** More creatures: [type, x, height, z]; people among them carry a good effect. */
  readonly guests?: readonly (readonly [string, number, number, number])[];
  // ── Only in the scenes written for one spell (spellScenes.ts) ──
  /** What happens to the caster, in place of LIFE. */
  readonly life?: readonly Step[];
  readonly seconds?: number;
  /** Where the caster stands from a given half second on: [step, x, height, z]. */
  readonly path?: readonly (readonly [number, number, number, number])[];
  /** Where the caster is when casting. */
  readonly start?: readonly [number, number, number];
  /** Blocks that change by themselves: [step, x, height, z, block]. */
  readonly later?: readonly (readonly [number, number, number, number, string])[];
  readonly foeWalk?: Vec;
  readonly foeHp?: number;
  readonly foeEffect?: string;
  readonly friendEffect?: string;
  /** Half seconds during which the caster is in the air, in the water or on fire. */
  readonly aloft?: readonly [number, number];
  readonly wet?: readonly [number, number];
  readonly burning?: readonly [number, number];
  readonly armor?: readonly [string, string, string, string];
  readonly wear?: number;
  /** Items lying on the ground: [type, x, z]. */
  readonly loot?: readonly (readonly [string, number, number])[];
  /** What is held from a given step on. */
  readonly hold?: readonly (readonly [number, string])[];
  /** Turns the look this many radians every half second. */
  readonly turn?: number;
  /** Fixed value for Math.random. */
  readonly luck?: number;
  /** Casts the plain spell just before the inverted one. */
  readonly plainFirst?: boolean;
  readonly doorsOpen?: boolean;
  /** The caster's life changes by itself: [step, life]. */
  readonly mends?: readonly (readonly [number, number])[];
}

function box(x: readonly number[], y: readonly number[], z: readonly number[], t: string) {
  return x.flatMap((a) => y.flatMap((b) => z.map((d) => [a, b, d, t] as const)));
}
const SPAN = (from: number, to: number): number[] =>
  Array.from({ length: to - from + 1 }, (_, i) => from + i);

const BASE: Setup = {
  name: 'dia, inimigo na mira',
  aim: 'foe',
  look: { x: 0, y: -0.2, z: 1 },
  aimBlock: 'minecraft:stone',
  time: 3000,
  sky: 'Clear',
  hand: 'minecraft:iron_sword',
  off: 'minecraft:iron_ingot',
  hp: 11,
  food: 12,
  sneaking: false,
  light: 12,
  skylight: 15,
  y: 64,
  mana: 90,
  moon: 0,
  day: 7,
  effects: ['speed'],
  foes: 4,
};

/** Different scenes, so that a spell with a condition meets it at least once. */
export const SETUPS: readonly Setup[] = [
  BASE,
  {
    ...BASE,
    name: 'noite de chuva, agachado, amigo na mira',
    aim: 'friend',
    time: 18000,
    sky: 'Thunder',
    sneaking: true,
    light: 3,
    skylight: 4,
    hp: 5,
    food: 6,
    hand: 'minecraft:iron_pickaxe',
    off: 'minecraft:bread',
    effects: ['poison', 'slowness'],
    moon: 4,
    day: 3,
    mana: 100,
  },
  {
    ...BASE,
    name: 'manhã, minério na mira, sem inimigos',
    aim: 'none',
    aimBlock: 'minecraft:iron_ore',
    foes: 0,
    hand: 'minecraft:wheat',
    off: 'minecraft:cobblestone',
    light: 15,
    time: 200,
    hp: 20,
    food: 20,
    y: 150,
    effects: [],
    day: 14,
  },
  {
    ...BASE,
    name: 'animal na mira, fundo da mina',
    aim: 'beast',
    aimBlock: 'minecraft:wheat',
    y: 20,
    light: 1,
    skylight: 0,
    foes: 1,
    hp: 3,
    food: 19,
    onFire: true,
    hand: 'minecraft:iron_axe',
    off: 'minecraft:torch',
    time: 12400,
    sky: 'Rain',
    effects: ['blindness', 'regeneration', 'weakness'],
    moon: 2,
    mana: 45,
  },
  {
    ...BASE,
    name: 'dentro da água, baú na mira',
    aim: 'none',
    aimBlock: 'minecraft:chest',
    inWater: true,
    foes: 2,
    hand: 'minecraft:bow',
    off: 'minecraft:stick',
    time: 6000,
    hp: 15,
    food: 9,
    look: { x: 0.1, y: -0.9, z: 0.4 },
  },
  {
    ...BASE,
    name: 'nether, tronco na mira, muitos inimigos',
    aim: 'foe',
    aimBlock: 'minecraft:oak_log',
    dim: 'minecraft:nether',
    foes: 7,
    hand: '',
    off: '',
    time: 23600,
    look: { x: 0, y: 0.8, z: 0.6 },
    sneaking: true,
  },
  {
    ...BASE,
    name: 'sala fechada na mina, parede à frente, mãos vazias',
    aim: 'friend',
    dim: 'minecraft:overworld',
    time: 13500,
    light: 0,
    skylight: 0,
    y: 40,
    hand: '',
    off: '',
    foes: 5,
    foesFrom: 2,
    hp: 9,
    twice: true,
    sneaking: true,
    extra: [
      ...box(SPAN(-5, 6), [3], SPAN(-5, 6), 'stone'),
      ...box(SPAN(-4, 6), [0, 1, 2], [2, 3], 'stone'),
      [1, 0, -1, 'gravel'],
      [2, 3, -1, 'gravel'],
      [0, 1, 2, 'gold_ore'],
      [-1, 0, 1, 'web'],
      [2, 0, 1, 'stone_button'],
      [-2, 0, 0, 'chest'],
      [1, -1, 1, 'lava'],
    ],
  },
  {
    ...BASE,
    name: 'corrida pelo campo, água à frente',
    aim: 'none',
    aimBlock: 'minecraft:oak_leaves',
    look: { x: 0.1, y: -0.1, z: 1 },
    walk: { x: 0, y: 0, z: 1.6 },
    foes: 6,
    foesFrom: 9,
    foeMax: 80,
    hand: 'minecraft:iron_sword',
    off: 'minecraft:iron_ingot',
    effects: ['speed', 'poison'],
    time: 5000,
    twice: true,
    extra: [
      ...box(SPAN(-3, 3), [-1], SPAN(1, 5), 'water'),
      ...box(SPAN(-2, 2), [-1], SPAN(6, 8), 'farmland'),
      ...box([0, 1], [0], [10, 11], 'oak_leaves'),
      [0, 0, 14, 'stone'],
      ...box([-1, 0, 1], [-1, -2, -3], [16, 17], 'air'),
      [1, 0, 3, 'air'],
    ],
  },
  {
    ...BASE,
    name: 'noite clara de lua cheia, parado',
    aim: 'foe',
    time: 14000,
    moon: 0,
    light: 5,
    foes: 3,
    foeY: 4,
    foesFrom: 10,
    hand: 'minecraft:bow',
    off: 'minecraft:book',
    twice: true,
    look: { x: 1, y: 0, z: 0.1 },
    extra: [
      [2, 0, 0, 'wheat'],
      [3, 0, 0, 'stone'],
      [0, 0, 8, 'lantern'],
      [0, 0, 9, 'dirt'],
      [0, 1, 9, 'oak_planks'],
      [1, 1, 9, 'glass'],
    ],
  },
  {
    ...BASE,
    name: 'madrugada, junto a uma árvore no alto, enxada na mão',
    aim: 'friend',
    aimBlock: 'minecraft:grass_block',
    aimAt: { x: 1, y: -1, z: -3 },
    time: 21500,
    light: 6,
    foes: 3,
    foesFrom: 6,
    hp: 13,
    hand: 'minecraft:iron_hoe',
    off: 'minecraft:shears',
    twice: true,
    effects: ['regeneration', 'strength'],
    lacks: ['torch', 'iron_sword', 'rotten_flesh', 'cobblestone'],
    look: { x: 0, y: -0.1, z: 1 },
    guests: [
      ['minecraft:villager_v2', 2, -9, 3],
      ['minecraft:villager_v2', 0, 0, 13],
      ['minecraft:villager_v2', 1, 0, 3],
      ['minecraft:cat', -1, 0, 1],
      ['minecraft:horse', -3, 0, 0],
      ['minecraft:cow', 4, 0, 8],
      ['minecraft:cow', 5, 0, 8],
      ['minecraft:rabbit', 0, 0, 2],
    ],
    extra: [
      ...box([1], [0, 1, 2, 3], [1], 'oak_log'),
      ...box([0, 1, 2], [4], [0, 1, 2], 'oak_leaves'),
      [0, 5, 1, 'cherry_leaves'],
      [-2, 0, 2, 'dirt'],
      [-1, -1, 3, 'air'],
      ...box([0], [0], SPAN(4, 7), 'wheat'),
      ...box([0], [-1], SPAN(4, 7), 'farmland'),
      [-3, 0, -1, 'red_bed'],
      [-3, 0, 1, 'crafting_table'],
      [2, 0, -2, 'snow_layer'],
      [-1, 0, -2, 'campfire'],
      [-4, 0, 1, 'anvil'],
      ...box([0], [-4, -3], [0], 'air'),
      [1, -1, -1, 'air'],
    ],
  },
  {
    ...BASE,
    name: 'entardecer, só um inimigo grande e muito perto',
    aim: 'foe',
    time: 11000,
    hp: 7,
    food: 17,
    foes: 2,
    foesFrom: 1,
    foeMax: 60,
    foeY: -2,
    hand: 'minecraft:diamond_pickaxe',
    off: 'minecraft:shield',
    sky: 'Rain',
    light: 9,
    mana: 60,
    day: 0,
    moon: 1,
    look: { x: 0, y: -1, z: 0.05 },
    lacks: ['arrow', 'bread', 'apple', 'wheat', 'emerald'],
  },
  {
    ...BASE,
    name: 'porta na mira, longe de casa, dois dias',
    aim: 'none',
    aimBlock: 'minecraft:wooden_door',
    aimAt: { x: 0, y: 0, z: 4 },
    anchor: 700,
    twice: true,
    foes: 3,
    foesFrom: 3,
    hand: 'minecraft:shears',
    off: 'minecraft:emerald',
    hp: 4,
    food: 3,
    effects: ['weakness', 'hunger'],
    extra: [[1, 0, 4, 'lever']],
  },
  {
    ...BASE,
    name: 'obra de pedra junto à água, perto de casa, alavanca na mira',
    aim: 'none',
    aimBlock: 'minecraft:lever',
    aimAt: { x: 2, y: 0, z: 4 },
    anchor: 20,
    twice: true,
    foes: 4,
    foesFrom: 2,
    hand: 'minecraft:stone_pickaxe',
    off: 'minecraft:gold_ingot',
    extra: [
      ...box(SPAN(-1, 1), [0, 1, 2], [4], 'stone_bricks'),
      ...box([2, 3], [0, 1], [6], 'cobblestone'),
      ...box([1, 2], [0], [5], 'mossy_cobblestone'),
      [3, 0, 4, 'mossy_stone_bricks'],
      ...box([4], [-1], [2, 3], 'water'),
      ...box(SPAN(-1, 1), [-1], [2], 'stone'),
    ],
  },
  {
    ...BASE,
    name: 'pedra na mira junto a água e lava, horta madura',
    aim: 'none',
    aimBlock: 'minecraft:stone',
    aimAt: { x: 2, y: -1, z: 3 },
    foes: 1,
    foesFrom: 6,
    twice: true,
    hand: 'minecraft:stick',
    off: 'minecraft:glass_bottle',
    hp: 18,
    extra: [
      [3, -1, 3, 'water'],
      [1, -1, 4, 'lava'],
      [2, 0, 4, 'wheat'],
      [2, -1, 2, 'stone'],
      [1, -1, 3, 'stone'],
    ],
  },
  {
    ...BASE,
    name: 'oficina antiga: cobre, pós, armadilhas, gerador; ferro na mão, ouro na outra',
    aim: 'beast',
    aimBlock: 'minecraft:gravel',
    aimAt: { x: 2, y: -1, z: 3 },
    foes: 3,
    foesFrom: 5,
    twice: true,
    hand: 'minecraft:iron_ingot',
    off: 'minecraft:gold_ingot',
    more: [
      ['copper_ingot', 9],
      ['spruce_sapling', 4],
      ['granite', 12],
      ['potion', 1],
    ],
    guests: [
      ['minecraft:chicken', 3, 0, -2],
      ['minecraft:chicken', 3, 0, 9],
    ],
    extra: [
      [2, 0, 2, 'copper_block'],
      [3, 0, 2, 'exposed_copper'],
      [2, 0, 4, 'red_concrete_powder'],
      [1, 0, 5, 'trip_wire'],
      [1, 0, 6, 'tnt'],
      [-2, 0, 3, 'mob_spawner'],
      [-2, 1, 3, 'beehive'],
      [1, -1, 3, 'gravel'],
      [3, -1, 3, 'cobblestone'],
      [-1, 0, 2, 'crafting_table'],
      [-1, 0, 3, 'anvil'],
      [2, 0, -1, 'wheat'],
      [3, 0, -1, 'wheat'],
      [-3, 0, 2, 'sea_lantern'],
      [0, 0, 4, 'white_wool'],
      [0, 0, 5, 'red_carpet'],
      [-1, 0, 5, 'bookshelf'],
    ],
  },
  {
    ...BASE,
    name: 'construtor: tábuas na mira, pedregulho na mão, folhas em volta',
    aim: 'friend',
    aimBlock: 'minecraft:oak_planks',
    aimAt: { x: 0, y: 0, z: 2 },
    foes: 3,
    foesFrom: 3,
    look: { x: 0, y: 0.5, z: 0.85 },
    hand: 'minecraft:cobblestone',
    off: 'minecraft:emerald',
    effects: [],
    time: 20000,
    light: 2,
    hp: 16,
    extra: [
      ...box([-1, 0, 1], [0, 1, 2], [2], 'oak_planks'),
      [0, 0, 1, 'oak_planks'],
      [0, 1, 1, 'oak_planks'],
      [-1, 0, 0, 'oak_leaves'],
      [1, 0, -1, 'diorite'],
    ],
  },
  {
    ...BASE,
    name: 'feirante descalço na relva, trigo na mão, granito e poça na mira',
    aim: 'friend',
    aimBlock: 'minecraft:granite',
    aimAt: { x: 1, y: 0, z: 2 },
    foes: 2,
    foesFrom: 7,
    hand: 'minecraft:wheat',
    off: 'minecraft:writable_book',
    barefoot: true,
    lacks: ['stick'],
    extra: [
      [1, 0, 1, 'brown_mushroom'],
      [2, -1, 1, 'water'],
      [2, 0, 1, 'air'],
      [2, -1, 0, 'air'],
    ],
  },
  {
    ...BASE,
    name: 'comprador, esmeralda e livro',
    aim: 'friend',
    aimBlock: 'minecraft:water',
    aimAt: { x: 2, y: -1, z: 2 },
    foes: 3,
    foesFrom: 2,
    sneaking: true,
    stillSneaking: true,
    hand: 'minecraft:book',
    off: 'minecraft:emerald',
    food: 14,
    extra: [
      [3, -1, 2, 'air'],
      [2, -1, 3, 'air'],
    ],
  },
];

const PLAYER = 'caster';

export class SimPort implements ArcanaPort {
  tick = 1000;
  readonly log: string[] = [];
  readonly mobs = new Map<string, Mob>();
  readonly blocks = new Map<string, BlockSnapshot>();
  readonly states = new Map<string, string | number | boolean>();
  readonly pack = new Map<string, number>();
  readonly box = new Map<string, number>();
  readonly wearBySlot = new Map<EquipSlot, number>();
  readonly temps: { at: Vec; was: string; until: number }[] = [];
  readonly deferred: (() => void)[] = [];
  time: number;
  weather: 'Clear' | 'Rain' | 'Thunder';
  sneaking: boolean;
  food: number;
  xp = 200;
  private next = 0;
  private last: Mob | null = null;

  constructor(readonly setup: Setup) {
    this.time = setup.time;
    this.weather = setup.sky;
    this.sneaking = setup.sneaking;
    this.food = setup.food;
    this.populate();
  }

  private key(at: Vec): string {
    return `${Math.floor(at.x)},${Math.floor(at.y)},${Math.floor(at.z)}`;
  }
  note(verb: string, what = ''): void {
    this.log.push(what ? `${verb}:${what}` : verb);
  }
  kindOf(id: string): string {
    if (id === PLAYER) return 'self';
    const m = this.mobs.get(id);
    if (!m) return 'gone';
    if (m.item) return 'item';
    return m.hostile ? 'foe' : m.tamed || m.families.includes('villager') ? 'friend' : 'beast';
  }

  private add(typeId: string, at: Vec, families: readonly string[], extra: Partial<Mob> = {}): Mob {
    this.next += 1;
    const id = `${typeId.replace('minecraft:', '')}_${this.next}`;
    const mob: Mob = {
      id,
      typeId,
      location: at,
      hp: 20,
      max: 20,
      families,
      hostile: families.includes('monster'),
      effects: new Map(),
      ...extra,
    };
    this.mobs.set(id, mob);
    this.last = mob;
    return mob;
  }

  private populate(): void {
    const { y } = this.setup;
    this.mobs.set(PLAYER, {
      id: PLAYER,
      typeId: 'minecraft:player',
      location: { x: 0.5, y, z: 0.5 },
      hp: this.setup.hp,
      max: 20,
      families: ['player'],
      hostile: false,
      ...(this.setup.onFire ? { onFire: true } : {}),
      effects: new Map(
        this.setup.effects.map((id) => [id, { id, seconds: 30, level: 1 }] as const),
      ),
    });
    const wild = ['zombie', 'skeleton', 'spider', 'creeper', 'zombie', 'enderman', 'phantom'];
    wild.slice(0, this.setup.foes).forEach((t, i) => {
      const undead = /zombie|skeleton|phantom/.test(t);
      this.add(
        `minecraft:${t}`,
        {
          x: 0.5 + (i % 3) * 1.5,
          y: t === 'phantom' ? y + 5 : y + (this.setup.foeY ?? 0),
          z: (this.setup.foesFrom ?? 4) + 0.5 + i,
        },
        ['monster', ...(undead ? ['undead', t] : [t])],
        i === 0 && this.setup.foeMax
          ? { hp: this.setup.foeMax, max: this.setup.foeMax }
          : { hp: this.setup.foeHp ?? 20 - i * 3, airborne: t === 'phantom' },
      );
      const { foeEffect } = this.setup;
      if (foeEffect) this.last?.effects.set(foeEffect, { id: foeEffect, seconds: 30, level: 1 });
    });
    this.add('minecraft:cow', { x: -3, y, z: 3 }, ['cow'], { max: 10, hp: 4 });
    this.add('minecraft:cow', { x: -5, y, z: 2 }, ['cow'], { max: 10, hp: 10 });
    this.add('minecraft:sheep', { x: -4, y, z: -2 }, ['sheep'], { max: 8, hp: 8 });
    this.add('minecraft:chicken', { x: -2, y, z: -3 }, ['chicken'], { max: 4, hp: 4, baby: true });
    this.add('minecraft:bee', { x: -6, y: y + 1, z: 0 }, ['bee'], { max: 10, hp: 9 });
    this.add('minecraft:wolf', { x: 2, y, z: -1 }, ['wolf'], { tamed: true, hp: 4 }).effects.set(
      'speed',
      { id: 'speed', seconds: 40, level: 2 },
    );
    const { friendEffect } = this.setup;
    if (friendEffect) {
      this.last?.effects.set(friendEffect, { id: friendEffect, seconds: 40, level: 1 });
    }
    this.add('minecraft:villager_v2', { x: 3, y, z: 1 }, ['villager'], { hp: 9, sneaking: true });
    this.add('minecraft:iron_golem', { x: 6, y, z: -4 }, ['irongolem'], { max: 100, hp: 40 });
    for (const [t, x, z] of this.setup.loot ?? []) {
      this.add('minecraft:item', { x, y, z }, [], {
        item: { typeId: `minecraft:${t}`, amount: 3 },
      });
    }
    this.add('minecraft:item', { x: 1, y, z: 2 }, [], {
      item: { typeId: 'minecraft:iron_ingot', amount: 3 },
    });
    this.add('minecraft:item', { x: -1, y, z: 5 }, [], {
      item: { typeId: 'minecraft:rotten_flesh', amount: 2 },
    });
    this.add('minecraft:item', { x: -2, y, z: 1 }, [], {
      item: { typeId: 'minecraft:gunpowder', amount: 1 },
    });
    for (const [t, x, dy, z] of this.setup.guests ?? []) {
      const kind = t.replace('minecraft:', '').replace('_v2', '');
      const wild = /zombie|skeleton|spider|creeper/.test(kind);
      const guest = this.add(t, { x, y: y + dy, z }, wild ? ['monster', kind] : [kind], {
        max: 20,
        hp: 12,
      });
      if (kind === 'villager') guest.effects.set('speed', { id: 'speed', seconds: 40, level: 2 });
      if (kind === 'cat') guest.tamed = true;
    }
    const put = (x: number, dy: number, z: number, t: string, growth?: number): void => {
      const at = { x, y: y + dy, z };
      const id = `minecraft:${t}`;
      this.blocks.set(
        this.key(at),
        growth === undefined ? { typeId: id, location: at } : { typeId: id, location: at, growth },
      );
    };
    for (let i = 0; i < 9; i += 1) {
      put(4 + (i % 3), -1, 4 + Math.floor(i / 3), 'farmland');
      put(
        4 + (i % 3),
        0,
        4 + Math.floor(i / 3),
        i % 2 ? 'wheat' : 'carrots',
        i % 4 === 0 ? 7 : i % 5,
      );
    }
    for (let h = 0; h < 5; h += 1) put(-6, h, 6, 'oak_log');
    for (let i = 0; i < 12; i += 1)
      put(-7 + (i % 3), 4 + (i > 8 ? 1 : 0), 5 + (Math.floor(i / 3) % 3), 'oak_leaves');
    put(-3, 3, 7, 'birch_leaves');
    for (let i = 0; i < 6; i += 1) put(-3 + (i % 3), -1, -5 - Math.floor(i / 3), 'water');
    put(3, -1, -5, 'lava');
    put(4, -1, -5, 'lava');
    put(5, 0, -5, 'fire');
    put(1, 0, -3, 'short_grass');
    put(2, 0, -3, 'tall_grass');
    put(-1, 0, -4, 'fern');
    put(3, 0, -2, 'deadbush');
    put(3, -1, -2, 'coarse_dirt');
    put(0, 0, -4, 'poppy');
    put(-2, 0, -4, 'dandelion');
    put(2, 1, 2, 'web');
    put(5, 0, 0, 'chest');
    put(5, 0, 1, 'furnace');
    put(5, 0, 2, 'bookshelf');
    put(5, 1, 2, 'bookshelf');
    put(4, 0, -1, 'torch');
    put(6, 0, 1, 'wooden_door');
    put(6, 0, 2, 'lever');
    put(6, 0, 3, 'redstone_lamp');
    put(-5, 0, -1, 'bell');
    put(-5, 0, -3, 'cauldron');
    put(-6, 0, -3, 'red_mushroom');
    put(-6, 0, -4, 'cactus');
    put(-4, 0, -4, 'sand');
    put(-4, 1, -4, 'gravel');
    put(-3, 0, -6, 'ice');
    put(-5, 0, 4, 'white_wool');
    put(2, -2, 2, 'iron_ore');
    put(2, -3, 2, 'iron_ore');
    put(-2, -3, 2, 'diamond_ore');
    put(1, -4, 1, 'coal_ore');
    put(3, 0, 9, 'oak_leaves');
    put(4, 0, 9, 'oak_leaves');
    const spot = this.setup.aimAt ?? { x: 0, y: 0, z: 9 };
    put(
      spot.x,
      spot.y,
      spot.z,
      this.setup.aimBlock.replace('minecraft:', ''),
      this.setup.aimBlock.endsWith('wheat') ? 7 : undefined,
    );
    if (this.setup.aimBlock.endsWith('_ore'))
      put(0, 1, 9, this.setup.aimBlock.replace('minecraft:', ''));
    if (this.setup.aimBlock.endsWith('_log')) {
      put(0, 1, 9, 'oak_log');
      for (let i = 0; i < 6; i += 1) put((i % 3) - 1, 2, 8 + Math.floor(i / 3), 'oak_leaves');
    }
    for (const [x, dy, z, t] of this.setup.extra ?? []) {
      // 'wheat@3' is wheat at its third stage.
      const [kind = t, stage] = t.split('@');
      put(x, dy, z, kind, stage ? Number(stage) : t === 'wheat' ? 7 : undefined);
    }
    for (const [at, b] of this.blocks) {
      if (b.typeId.endsWith('farmland')) this.states.set(`${at}/moisturized_amount`, 0);
      if (b.typeId.endsWith('lantern')) this.states.set(`${at}/hanging`, false);
    }
    for (const at of ['6,0,1', '6,0,2']) {
      const [x = 0, dy = 0, z = 0] = at.split(',').map(Number);
      this.states.set(`${x},${y + dy},${z}/open_bit`, false);
    }
    for (const [at, b] of this.blocks) {
      if (/door|gate/.test(b.typeId))
        this.states.set(`${at}/open_bit`, this.setup.doorsOpen === true);
    }
    this.states.set(`-5,${y},-3/fill_level`, 2);
    for (const [k, n] of [
      ['bread', 6],
      ['wheat', 20],
      ['wheat_seeds', 12],
      ['cobblestone', 40],
      ['dirt', 20],
      ['iron_ingot', 9],
      ['iron_nugget', 20],
      ['gold_ingot', 3],
      ['coal', 12],
      ['torch', 5],
      ['arrow', 16],
      ['stick', 10],
      ['emerald', 6],
      ['bone_meal', 8],
      ['apple', 3],
      ['oak_log', 8],
      ['redstone', 10],
      ['string', 6],
      ['feather', 6],
      ['paper', 4],
      ['book', 2],
      ['iron_sword', 1],
      ['bucket', 1],
      ['sand', 8],
      ['beef', 4],
      ['rotten_flesh', 5],
      ['oak_sapling', 3],
      ['oak_planks', 12],
      ['lapis_lazuli', 8],
      ['flint', 4],
      ['bone', 5],
      ['glass_bottle', 3],
      ['clay_ball', 8],
      ['snowball', 6],
      ['raw_iron', 7],
      ['iron_hoe', 1],
      ['grass_block', 3],
    ] as const) {
      if (!this.setup.lacks?.includes(k)) this.pack.set(`minecraft:${k}`, n);
    }
    for (const [k, n] of this.setup.more ?? []) this.pack.set(`minecraft:${k}`, n);
    this.box.set('minecraft:cobblestone', 30);
    this.box.set('minecraft:diamond', 2);
    this.box.set('minecraft:bread', 5);
    this.box.set('minecraft:bow', 1);
  }

  // ── Reading ──
  getPlayerId(): string {
    return PLAYER;
  }
  getPlayerName(): string {
    return 'Raimundus';
  }
  getDimensionId(): string {
    return this.setup.dim ?? 'minecraft:overworld';
  }
  getPlayerLocation(): Vec {
    return this.mobs.get(PLAYER)?.location ?? { x: 0, y: 64, z: 0 };
  }
  getPlayerViewDirection(): Vec {
    const { look, turn = 0 } = this.setup;
    if (turn === 0) return look;
    const a = turn * this.beat;
    return {
      x: look.x * Math.cos(a) - look.z * Math.sin(a),
      y: look.y,
      z: look.x * Math.sin(a) + look.z * Math.cos(a),
    };
  }
  getCurrentTick(): number {
    return this.tick;
  }
  isSneaking(): boolean {
    return this.sneaking;
  }
  isOperator(): boolean {
    return true;
  }
  getBlock(at: Vec): BlockSnapshot | null {
    const known = this.blocks.get(this.key(at));
    if (known) return known;
    const { y } = this.setup;
    const location = { x: Math.floor(at.x), y: Math.floor(at.y), z: Math.floor(at.z) };
    const typeId =
      location.y >= y
        ? 'minecraft:air'
        : location.y === y - 1
          ? 'minecraft:grass_block'
          : location.y < y - 6 && location.y > y - 10
            ? 'minecraft:air'
            : 'minecraft:stone';
    return { typeId, location };
  }
  raycastBlock(maxDistance: number): BlockSnapshot | null {
    const { x, y, z } = this.aimNow ?? this.setup.aimAt ?? { x: 0, y: 0, z: 9 };
    return maxDistance >= Math.hypot(x, y, z) ? this.getBlock({ x, y: this.setup.y + y, z }) : null;
  }
  private being(m: Mob): Being {
    return {
      id: m.id,
      typeId: m.typeId,
      location: m.location,
      isPlayer: m.typeId === 'minecraft:player',
      isHostile: m.hostile,
      isUndead: m.families.includes('undead'),
      isItem: m.item !== undefined,
      typeFamilies: m.families,
      ...(m.item ? { item: m.item } : { health: { current: m.hp, max: m.max } }),
      isBaby: m.baby === true,
      isTamed: m.tamed === true,
      onFire: m.onFire === true || (m.id === PLAYER && this.within(this.setup.burning)),
      onGround: m.airborne !== true && !(m.id === PLAYER && this.within(this.setup.aloft)),
      inWater:
        m.id === PLAYER
          ? this.setup.inWater === true || this.within(this.setup.wet)
          : this.getBlock(m.location)?.typeId === 'minecraft:water',
      sneaking: m.id === PLAYER ? this.sneaking : m.sneaking === true,
    };
  }
  snapshot(id: string): Being | null {
    const m = this.mobs.get(id);
    return m ? this.being(m) : null;
  }
  beingsNear(center: Vec, radius: number): readonly Being[] {
    return [...this.mobs.values()]
      .filter(
        (m) =>
          Math.hypot(m.location.x - center.x, m.location.y - center.y, m.location.z - center.z) <=
          radius,
      )
      .map((m) => this.being(m));
  }
  getEntitiesInRadius(center: Vec, radius: number): readonly Being[] {
    return this.beingsNear(center, radius);
  }
  first(kind: string): Mob | undefined {
    return [...this.mobs.values()].find((m) => this.kindOf(m.id) === kind);
  }
  aimedBeing(_maxDistance: number): Being | null {
    const m = this.setup.aim === 'none' ? undefined : this.first(this.setup.aim);
    return m ? this.being(m) : null;
  }
  raycastEntity(maxDistance: number): Being | null {
    return this.aimedBeing(maxDistance);
  }
  findBlocks(center: Vec, radius: number, ids: readonly string[], max: number): Vec[] {
    const out: Vec[] = [];
    for (let x = -radius; x <= radius; x += 1) {
      for (let y = -radius; y <= radius; y += 1) {
        for (let z = -radius; z <= radius; z += 1) {
          const at = { x: center.x + x, y: center.y + y, z: center.z + z };
          if (ids.includes(this.getBlock(at)?.typeId ?? '')) out.push(at);
        }
      }
    }
    const d = (p: Vec): number => Math.hypot(p.x - center.x, p.y - center.y, p.z - center.z);
    return out.sort((a, b) => d(a) - d(b)).slice(0, max);
  }
  lightAt(at: Vec): number {
    return this.getBlock(at)?.typeId.includes('light_block') ? 15 : this.setup.light;
  }
  skyLightAt(at: Vec): number {
    return at.y > this.setup.y + 20 ? 15 : this.setup.skylight;
  }
  moonPhase(): number {
    return this.setup.moon;
  }
  dayNumber(): number {
    return this.setup.day + this.dayOffset;
  }
  getTimeOfDay(): number {
    return this.time;
  }
  currentWeather(): 'Clear' | 'Rain' | 'Thunder' {
    return this.weather;
  }
  blockState(at: Vec, name: string): string | number | boolean | undefined {
    return this.states.get(`${this.key(at)}/${name}`);
  }
  containerItems(at: Vec): readonly ItemSnapshot[] {
    const t = this.getBlock(at)?.typeId ?? '';
    if (!/chest|barrel|furnace/.test(t)) return [];
    this.note('read-box');
    return [...this.box].map(([typeId, amount]) => ({ typeId, amount }));
  }
  effectsOf(id: string): readonly ActiveEffect[] {
    return [...(this.mobs.get(id)?.effects.values() ?? [])];
  }
  countItem(typeId: string): number {
    return this.pack.get(typeId) ?? 0;
  }
  held(slot: EquipSlot): HeldItem | null {
    const taken = (this.setup.hold ?? []).filter(([step]) => this.beat >= step).pop();
    const [head, chest, legs, feet] = this.setup.armor ?? [
      'minecraft:iron_helmet',
      'minecraft:iron_chestplate',
      '',
      this.setup.barefoot ? '' : 'minecraft:iron_boots',
    ];
    const worn: Record<EquipSlot, string> = {
      hand: taken?.[1] ?? this.setup.hand,
      off: this.setup.off,
      head,
      chest,
      legs,
      feet,
    };
    const typeId = worn[slot];
    if (!typeId) return null;
    const tool = /sword|axe|bow|helmet|chestplate|leggings|boots|shovel|hoe/.test(typeId);
    return {
      typeId,
      amount: 1,
      maxDurability: tool ? 250 : 0,
      wear: tool
        ? (this.wearBySlot.get(slot) ?? this.setup.wear ?? (slot === 'hand' ? 0.8 : 0.3))
        : 0,
    };
  }
  hunger(): number {
    return this.food;
  }
  level(): number {
    return 8;
  }
  getPlayerEffectsSummary(): readonly string[] {
    return [];
  }
  getOffhandItem(): ItemSnapshot | null {
    return this.setup.off ? { typeId: this.setup.off, amount: 16 } : null;
  }

  // ── Acting ──
  private forbid(): void {
    if (this.frozen) throw new Error('The world was changed inside a "before" event');
  }
  frozen = false;
  /** Half seconds since the cast. */
  beat = 0;
  within(span: readonly [number, number] | undefined): boolean {
    return span !== undefined && this.beat >= span[0] && this.beat < span[1];
  }

  damageEntity(id: string, amount: number, cause: string): boolean {
    this.forbid();
    const m = this.mobs.get(id);
    if (!m) return false;
    if (!m.hostile) throw new Error(`A spell wounded ${m.typeId}`);
    if (!Number.isFinite(amount) || amount < 0) throw new Error(`Bad damage ${amount}`);
    this.note(`hurt-${this.kindOf(id)}`, cause);
    m.hp -= amount;
    if (m.hp <= 0) this.mobs.delete(id);
    return true;
  }
  private setHp(id: string, value: number): void {
    const m = this.mobs.get(id);
    if (m) m.hp = Math.max(1, Math.min(m.max, value));
  }
  healPlayer(amount: number): boolean {
    this.forbid();
    if (!Number.isFinite(amount)) throw new Error('Bad heal');
    this.note('heal-self');
    this.setHp(PLAYER, (this.mobs.get(PLAYER)?.hp ?? 0) + amount);
    return true;
  }
  healEntity(id: string, amount: number): boolean {
    this.forbid();
    if (!Number.isFinite(amount)) throw new Error('Bad heal');
    this.note(`heal-${this.kindOf(id)}`);
    this.setHp(id, (this.mobs.get(id)?.hp ?? 0) + amount);
    return true;
  }
  setHealth(id: string, value: number): void {
    this.forbid();
    this.note(`bleed-${this.kindOf(id)}`);
    this.setHp(id, value);
  }
  applyEffect(id: string, effect: string, ticks: number, level: number): void {
    this.forbid();
    if (!Number.isFinite(ticks) || !Number.isFinite(level)) throw new Error(`Bad effect ${effect}`);
    this.note(`fx-${this.kindOf(id)}`, effect);
    this.mobs.get(id)?.effects.set(effect, { id: effect, seconds: ticks / 20, level: level + 1 });
  }
  removeEffect(id: string, effect: string): boolean {
    this.forbid();
    this.note(`unfx-${this.kindOf(id)}`, effect);
    return this.mobs.get(id)?.effects.delete(effect) ?? false;
  }
  extinguish(id: string): void {
    this.forbid();
    this.note(`douse-${this.kindOf(id)}`);
    const m = this.mobs.get(id);
    if (m) m.onFire = false;
  }
  igniteEntity(id: string): boolean {
    this.forbid();
    this.note(`burn-${this.kindOf(id)}`);
    return true;
  }
  knock(id: string, v: Vec): void {
    this.forbid();
    if (![v.x, v.y, v.z].every(Number.isFinite)) throw new Error('Bad velocity');
    const m = this.mobs.get(id);
    if (!m) return;
    this.note(`push-${this.kindOf(id)}`, v.y > 0.7 ? 'up' : v.y < -0.5 ? 'down' : 'side');
    m.location = { x: m.location.x + v.x, y: m.location.y, z: m.location.z + v.z };
  }
  clearVelocity(id: string): void {
    this.forbid();
    this.note(`halt-${this.kindOf(id)}`);
  }
  private place(id: string, at: Vec): boolean {
    this.forbid();
    const m = this.mobs.get(id);
    if (!m) return false;
    if (![at.x, at.y, at.z].every(Number.isFinite)) throw new Error('Bad teleport');
    this.note(`move-${this.kindOf(id)}`);
    m.location = at;
    return true;
  }
  teleportEntity(id: string, at: Vec): boolean {
    return this.place(id, at);
  }
  teleportPlayer(at: Vec): boolean {
    return this.place(PLAYER, at);
  }
  lookAt(id: string): void {
    this.forbid();
    this.note(`turn-${this.kindOf(id)}`);
  }
  provoke(id: string, by: string): void {
    this.forbid();
    this.note(`provoke-${this.kindOf(id)}`, this.kindOf(by));
  }
  tame(id: string): boolean {
    this.forbid();
    this.note(`tame-${this.kindOf(id)}`);
    return true;
  }
  cureVillager(id: string): boolean {
    this.note(`cure-${this.kindOf(id)}`);
    return true;
  }
  growUp(id: string): void {
    this.forbid();
    this.note(`grow-${this.kindOf(id)}`);
  }
  nameFor(id: string): void {
    this.forbid();
    this.note(`name-${this.kindOf(id)}`);
  }
  launch(typeId: string, _from: Vec, v: Vec): void {
    this.forbid();
    if (![v.x, v.y, v.z].every(Number.isFinite)) throw new Error('Bad shot');
    this.note('shoot', typeId);
  }
  summonTemporaryAlly(typeId: string, at: Vec): string | null {
    this.forbid();
    this.note('ally', typeId);
    return this.add(typeId, at, [typeId.replace('minecraft:', '')], { tamed: true }).id;
  }
  setBlockType(at: Vec, typeId: string): boolean {
    this.forbid();
    const before = this.getBlock(at)?.typeId ?? '';
    if (isProtectedBlock(before)) throw new Error(`A spell changed ${before}`);
    this.note('block', typeId);
    const location = { x: Math.floor(at.x), y: Math.floor(at.y), z: Math.floor(at.z) };
    this.blocks.set(this.key(at), { typeId, location });
    return true;
  }
  registerTempBlock(at: Vec, was: string, _now: string, ttl: number): void {
    this.note('temp');
    this.temps.push({ at, was, until: this.tick + ttl });
  }
  setBlockGrowth(at: Vec, cropTypeId: string, growth: number): boolean {
    this.forbid();
    const b = this.getBlock(at);
    const max = CROP_MAX_GROWTH[cropTypeId]?.max ?? 7;
    if (!b || growth < 0 || growth > max) throw new Error('Bad growth');
    this.note('grow-crop', growth > (b.growth ?? 0) ? 'more' : 'less');
    this.blocks.set(this.key(at), { ...b, growth });
    return true;
  }
  setBlockState(at: Vec, name: string, value: string | number | boolean): boolean {
    this.forbid();
    this.note('state', name);
    this.states.set(`${this.key(at)}/${name}`, value);
    return true;
  }
  breakBlockWithDrop(at: Vec, smelted: string | null): boolean {
    this.forbid();
    const t = this.getBlock(at)?.typeId ?? '';
    if (isProtectedBlock(t)) throw new Error(`A spell broke ${t}`);
    if (t === 'minecraft:air' || t === '') return false;
    this.note('dig', smelted ? 'smelted' : t);
    this.blocks.set(this.key(at), { typeId: 'minecraft:air', location: at });
    return true;
  }
  spawnItemDrop(typeId: string, _at: Vec, amount = 1): boolean {
    this.forbid();
    if (!Number.isFinite(amount)) throw new Error('Bad amount');
    this.note('item', typeId);
    return true;
  }
  spawnXp(): void {
    this.forbid();
    this.note('xp-orb');
  }
  removeItemEntity(id: string): boolean {
    this.forbid();
    this.note('collect');
    return this.mobs.delete(id);
  }
  transfer(at: Vec, typeId: string, amount: number): number {
    this.forbid();
    if (!/chest|barrel/.test(this.getBlock(at)?.typeId ?? '')) return 0;
    const [from, to] = amount > 0 ? [this.pack, this.box] : [this.box, this.pack];
    const n = Math.min(Math.abs(amount), from.get(typeId) ?? 0);
    if (n > 0) this.note(amount > 0 ? 'stash' : 'fetch', typeId);
    from.set(typeId, (from.get(typeId) ?? 0) - n);
    to.set(typeId, (to.get(typeId) ?? 0) + n);
    return n;
  }
  takeItem(typeId: string, amount: number): boolean {
    this.forbid();
    this.note('take', typeId);
    this.pack.set(typeId, (this.pack.get(typeId) ?? 0) - amount);
    return true;
  }
  giveItem(typeId: string, amount: number): void {
    this.forbid();
    if (!Number.isFinite(amount) || typeId === 'minecraft:') throw new Error(`Bad gift ${typeId}`);
    this.note('give', typeId);
    this.pack.set(typeId, (this.pack.get(typeId) ?? 0) + amount);
  }
  mendSlot(slot: EquipSlot, amount: number): boolean {
    this.forbid();
    if (!Number.isFinite(amount)) throw new Error('Bad repair');
    const item = this.held(slot);
    this.note(amount > 0 ? 'repair' : 'wear', slot);
    if (item) this.wearBySlot.set(slot, Math.max(0, Math.min(1, item.wear - amount / 250)));
    return true;
  }
  addHunger(amount: number): void {
    this.forbid();
    this.note(amount >= 0 ? 'feed' : 'starve');
    this.food = Math.max(0, Math.min(20, this.food + amount));
  }
  addXp(amount: number): void {
    this.forbid();
    if (!Number.isFinite(amount)) throw new Error('Bad xp');
    this.note(amount >= 0 ? 'xp' : 'spend-xp');
  }
  accelerateFurnace(at: Vec, max: number): FurnaceAccelerationResult {
    this.forbid();
    if (!this.getBlock(at)?.typeId.includes('furnace')) return { smelted: 0, outputId: null };
    this.note('smelt');
    return { smelted: Math.min(8, max), outputId: 'minecraft:iron_ingot' };
  }
  shearSheepEntity(): boolean {
    this.forbid();
    this.note('shear');
    return true;
  }
  triggerBlockPulse(): boolean {
    this.forbid();
    this.note('pulse');
    return true;
  }
  spawnLightning(): boolean {
    this.forbid();
    this.note('lightning');
    return true;
  }
  setWeather(w: 'Clear' | 'Rain' | 'Thunder'): boolean {
    this.forbid();
    this.note('weather', w);
    this.weather = w;
    return true;
  }
  setTimeOfDay(t: number): boolean {
    this.forbid();
    this.note('time');
    this.time = ((t % 24000) + 24000) % 24000;
    return true;
  }
  shiftTimeOfDay(d: number): boolean {
    return this.setTimeOfDay(this.time + d);
  }
  defer(act: () => void): void {
    this.deferred.push(act);
  }
  readonly said: string[] = [];
  setActionBar(m: string): void {
    this.said.push(m);
  }
  sendMessage(m: string): void {
    this.note('tell');
    this.said.push(m);
  }
  setTitle(): void {
    // Not simulated.
  }
  playSound(): void {
    // Not simulated.
  }
  spawnParticle(): void {
    // Not simulated.
  }
  spark(): void {
    this.shown += 1;
  }
  shown = 0;
  dayOffset = 0;
  /** A caster who casts again looks somewhere else. */
  aimNow: Vec | null = null;
  addPlayerEffect(): boolean {
    return true;
  }
  addEntityEffect(): boolean {
    return true;
  }
  applyEntityImpulse(): boolean {
    return true;
  }
  applyPlayerKnockback(): boolean {
    return true;
  }
  restorePlayerHunger(): boolean {
    return true;
  }
  clearNegativePlayerEffects(): number {
    return 0;
  }
  repairEquippedItem(): boolean {
    return true;
  }
  consumeOffhandItem(): boolean {
    return true;
  }
  replaceOffhandItem(): boolean {
    return true;
  }
  enqueueBlockWork(tasks: readonly (() => void)[]): void {
    for (const t of tasks) t();
  }
  registerRefractionZone(): void {
    // Not simulated.
  }
}

/** What happens to the caster after the cast, in order; half a second between steps. */
export type Step = readonly [event: ArcanaEvent, detail?: string];
export const LIFE: readonly Step[] = [
  ['swing'],
  ['strike'],
  ['strike'],
  ['strike', 'other'],
  ['kill'],
  ['hurt', 'entityAttack 3'],
  ['hurt', 'entityAttack 14'],
  ['sneak'],
  ['hurt', 'entityAttack'],
  ['stand'],
  ['jump'],
  ['hurt', 'entityAttack'],
  ['sneak'],
  ['jump'],
  ['strike'],
  ['jump'],
  ['sneak'],
  ['stand'],
  ['wound', 'ours'],
  ['strike'],
  ['tap', 'minecraft:grass_block'],
  ['tap', 'minecraft:stone'],
  ['sneak'],
  ['jump'],
  ['stand'],
  ['hurt', 'entityAttack'],
  ['hurt', 'entityAttack'],
  ['hurt', 'projectile'],
  ['hurt', 'fall'],
  ['hurt', 'contact'],
  ['hurt', 'fire'],
  ['hurt', 'entityExplosion'],
  ['mine', 'minecraft:stone'],
  ['mine', 'minecraft:stone'],
  ['mine', 'minecraft:iron_ore'],
  ['mine', 'minecraft:oak_log'],
  ['mine', 'minecraft:wheat'],
  ['place', 'minecraft:cobblestone'],
  ['place', 'minecraft:oak_sapling'],
  ['eat', 'minecraft:bread'],
  ['eat', 'minecraft:apple'],
  ['touch', 'minecraft:chest'],
  ['touch', 'minecraft:wooden_door'],
  ['meet', 'beast'],
  ['meet', 'friend'],
  ['meet', 'villager'],
  ['shot', 'foe'],
  ['shot', 'ground'],
  ['pick', 'minecraft:iron_ingot'],
  ['drop', 'minecraft:rotten_flesh'],
  ['effect', 'poison'],
  ['effect', 'speed'],
  ['mend'],
  ['cast', 'BCD'],
  ['cast', 'KGE'],
  ['wound', 'friend'],
  ['wound', 'beast'],
  ['wound', 'foe'],
  ['spawn'],
  ['slot'],
  ['slot', 'x 8'],
  ['eat', 'minecraft:rotten_flesh'],
  ['meet', 'friend'],
  ...Array.from({ length: 5 }, () => ['mine', 'minecraft:short_grass'] as const),
  ...Array.from({ length: 12 }, () => ['mine', 'minecraft:dirt'] as const),
  ['craft', 'minecraft:stick'],
  ['craft', 'minecraft:iron_pickaxe'],
  ['craft', 'minecraft:iron_sword'],
  ['mine', 'minecraft:oak_leaves'],
  ['emote'],
  ['boom'],
  ['jump'],
  ['sneak'],
  ['kill'],
  ['die'],
  ['kill'],
  ['hurt', 'entityAttack'],
  ['strike'],
  ['strike', 'friend'],
  ['strike', 'beast'],
  ['cast', 'BCD'],
  ['cast', 'BCD'],
  ['wound', 'fall'],
  ...Array.from({ length: 20 }, () => ['mine', 'minecraft:stone'] as const),
  ...Array.from({ length: 8 }, () => ['place', 'minecraft:cobblestone'] as const),
  ['effect', 'weakness'],
  ['mine', 'minecraft:wheat'],
  ['touch', 'minecraft:furnace'],
  ['touch', 'minecraft:bell'],
  ['meet', 'beast'],
  ['tap', 'minecraft:grass_block'],
  ['shot', 'foe'],
  ['shot', 'foe'],
  ['strike'],
  ['strike'],
  ['strike'],
  ['kill'],
];
const BEFORE: ReadonlySet<ArcanaEvent> = new Set(['strike', 'hurt', 'effect', 'mend', 'boom']);

function cellKey(at: Vec): string {
  return `${Math.floor(at.x)},${Math.floor(at.y)},${Math.floor(at.z)}`;
}

function placeOf(event: ArcanaEvent, detail: string, me: Vec): Vec {
  const spot = (x: number, y: number, z: number): Vec => ({
    x: me.x + x,
    y: me.y + y,
    z: me.z + z,
  });
  if (event === 'mine') return spot(2, /log|wheat|leaves|torch/.test(detail) ? 0 : -3, 0);
  if (event === 'tap') return spot(1, detail.endsWith(':stone') ? -2 : -1, 1);
  if (event === 'place') return spot(2, 0, 0);
  if (event === 'touch') return detail.includes('chest') ? spot(5, 0, 0) : spot(6, 0, 1);
  if (event === 'shot') return spot(1, 0, 7);
  return me;
}

export interface SimRun {
  /** Signs shown (sparks and beams) and values kept between casts. */
  readonly shown: number;
  readonly setup: string;
  readonly log: readonly string[];
  readonly failed: boolean;
  readonly said: readonly string[];
  readonly leftovers: number;
}

export function specFor(script: SpellScript): BedrockSpellSpec {
  const letters = lettersOf(script[0]);
  return {
    id: script[0],
    chamberCode: script[0],
    letters,
    element: 'Caelum',
    moralVirtue: letters[1] ?? 'B',
    moralVice: letters[2] ?? 'B',
    power: 1,
    body: script[8],
  } as unknown as BedrockSpellSpec;
}

export function simulate(
  script: SpellScript,
  inverted: boolean,
  setup: Setup,
  seconds = 200,
): SimRun {
  const port = new SimPort(setup);
  const book = new WardBook();
  const store = new InMemoryPropertyStore();
  const arcane = createPlayerArcaneState();
  arcane.focus = Math.min(MAX_FOCUS, setup.mana);
  const waiting = (): void => void arcane.cooldowns.set('IV:KKK', 1e9);
  waiting();
  const parts = {
    spec: specFor(script),
    inverted,
    mods: { power: 1, rangeBonus: 0, radiusBonus: 0, durationMult: 1 },
    port,
    book,
    config: { ...DEFAULT_WORLD_CONFIG, allowPvP: false, allowTerrainModification: true },
    arcane,
    maxMana: MAX_FOCUS,
    manaSpent: 0,
    grimoire: {
      anchor: setup.anchor
        ? { x: setup.anchor, y: setup.y, z: 0, dimensionId: setup.dim ?? 'minecraft:overworld' }
        : null,
    } as unknown as GrimoireState,
    store,
  };
  const before = arcane.focus;
  const casts: ArcanaContext[] = [];
  const caster = port.mobs.get(PLAYER);
  if (setup.start && caster) {
    const [x, dy, z] = setup.start;
    caster.location = { x: x + 0.5, y: setup.y + dy, z: z + 0.5 };
  }
  const luck = Math.random;
  if (setup.luck !== undefined) Math.random = () => setup.luck ?? 0;
  if (setup.plainFirst) {
    script[8](new ArcanaContext({ ...parts, inverted: false }));
    port.log.length = 0;
  }
  const cast = (): void => {
    const ctx = new ArcanaContext(parts);
    casts.push(ctx);
    script[8](ctx);
    ctx.settle();
  };
  cast();
  if (arcane.focus !== before) port.note('mana', arcane.focus > before ? 'more' : 'less');

  const emit = (event: ArcanaEvent, told = ''): void => {
    const [detail = '', force] = told.split(' ');
    const ofKind = (kind: string, nth = 0): Being | null => {
      const all = [...port.mobs.values()].filter((m) => port.kindOf(m.id) === kind);
      const m = all[Math.min(nth, all.length - 1)];
      return m ? port.snapshot(m.id) : null;
    };
    const me = port.getPlayerLocation();
    const nth = /^foe(\d)$/.exec(detail)?.[1];
    const foe = ofKind('foe', nth ? Number(nth) : detail === 'other' ? 1 : 0);
    const ours = detail === 'ours';
    const lying = (typeId: string): Being | null => {
      const m = [...port.mobs.values()].find((x) => x.item?.typeId === typeId);
      return m ? port.snapshot(m.id) : null;
    };
    const villager = [...port.mobs.values()].find((m) => m.families.includes('villager'));
    const creature =
      detail === 'villager' && villager
        ? port.snapshot(villager.id)
        : ours
          ? foe
          : /^(foe|friend|beast)$/.test(detail)
            ? ofKind(detail)
            : null;
    const attacked = event === 'hurt' && /Attack|projectile|xplosion/.test(detail);
    const e =
      event === 'strike' || attacked || ['kill', 'die', 'spawn', 'boom'].includes(event)
        ? (creature ?? foe)
        : detail === 'fall'
          ? ofKind('friend')
          : event === 'drop'
            ? (lying(detail) ?? ofKind('item'))
            : creature;
    let stopped = false;
    const ev = {
      n:
        event === 'cast'
          ? 15
          : event === 'effect'
            ? 10
            : event === 'slot' && !force
              ? 3
              : Number(force ?? 5),
      e,
      by: ours
        ? ofKind('friend')
        : event === 'wound' && detail !== 'foe' && detail !== 'fall'
          ? foe
          : null,
      at: e?.location ?? placeOf(event, detail, me),
      type:
        detail === 'ground' || detail === 'fall' || event === 'hurt' || creature
          ? (creature?.typeId ?? 'minecraft:grass_block')
          : detail,
      kind:
        event === 'hurt' || detail === 'fall'
          ? detail
          : event === 'mend'
            ? 'Regeneration'
            : 'entityAttack',
      stop: () => {
        stopped = true;
      },
    };
    const start = ev.n;
    const focus = arcane.focus;
    port.note('»', event);
    if (event === 'mine')
      port.blocks.set(cellKey(ev.at), { typeId: 'minecraft:air', location: ev.at });
    if (event === 'place') port.blocks.set(cellKey(ev.at), { typeId: detail, location: ev.at });
    book.readOnly = BEFORE.has(event);
    port.frozen = book.readOnly;
    book.emit(PLAYER, event, ev, port.tick);
    book.readOnly = false;
    port.frozen = false;
    if (stopped) port.note('stop', event);
    else if (ev.n !== start) port.note(ev.n > start ? 'raise' : 'lower', event);
    if (!Number.isFinite(ev.n)) throw new Error(`Bad ${event} value`);
    for (const act of port.deferred.splice(0)) act();
    if (arcane.focus !== focus) port.note('mana', arcane.focus > focus ? 'more' : 'less');
  };

  // A first quiet stretch lets timers show themselves before events come.
  let step = -4;
  const life = setup.life ?? LIFE;
  if (setup.life) step = 0;
  for (let t = 0; t < (setup.seconds ?? seconds) * 2; t += 1) {
    port.beat = t;
    port.tick += 10;
    port.time = (port.time + 10) % 24000;
    const { walk } = setup;
    const self = port.mobs.get(PLAYER);
    for (const [when, x, dy, z] of setup.path ?? []) {
      if (when === t && self) self.location = { x: x + 0.5, y: setup.y + dy, z: z + 0.5 };
    }
    for (const [when, life] of setup.mends ?? []) if (when === t && self) self.hp = life;
    for (const [when, x, dy, z, kind] of setup.later ?? []) {
      if (when !== t) continue;
      const at = { x, y: setup.y + dy, z };
      const [typeId = kind, stage] = `minecraft:${kind}`.split('@');
      port.blocks.set(cellKey(at), {
        typeId,
        location: at,
        ...(stage ? { growth: Number(stage) } : {}),
      });
    }
    const prey = setup.foeWalk && port.first('foe');
    if (prey && setup.foeWalk) {
      const { x, y, z } = setup.foeWalk;
      prey.location = { x: prey.location.x + x, y: prey.location.y + y, z: prey.location.z + z };
    }
    if (walk && self && t % 60 < 40) {
      const way = t % 120 < 60 ? 1 : -1;
      self.location = { ...self.location, z: self.location.z + walk.z * way };
    }
    if (setup.anchor && self && (t === 90 || t === 130)) {
      self.location = { ...self.location, x: self.location.x + (t === 90 ? 40 : -40) };
    }
    const runner = walk && port.first('foe');
    if (runner && t > 4 && t < 40) {
      runner.location = { ...runner.location, x: runner.location.x + 0.6 };
    }
    if (setup.twice && (t === 6 || t === 10)) {
      port.sneaking = false;
      port.dayOffset += 1;
      port.aimNow = t === 6 ? { x: 5, y: -1, z: 8 } : { x: 0, y: -1, z: 1 };
      cast();
    }
    if (t % 8 === 7 && port.food > 1) port.food -= 1;
    const focus = arcane.focus;
    book.tick(port.tick);
    for (const act of port.deferred.splice(0)) act();
    if (arcane.focus !== focus) port.note('mana', arcane.focus > focus ? 'more' : 'less');
    if (arcane.cooldowns.size === 0) {
      port.note('refresh');
      waiting();
    }
    const next = step >= 0 ? life[step] : undefined;
    step += 1;
    if (!next) continue;
    if (next[0] === 'sneak' || setup.stillSneaking) port.sneaking = true;
    else if (next[0] === 'jump' || next[0] === 'stand') port.sneaking = false;
    emit(next[0], next[1]);
  }
  Math.random = luck;
  const leftovers = book.liveCasts(PLAYER).length;
  book.drop(PLAYER);
  return {
    setup: setup.name,
    log: port.log,
    failed: casts.every((c) => c.tally.failed),
    said: [...casts.flatMap((c) => (c.tally.failed ? [] : c.tally.notes)), ...port.said],
    shown: port.shown,
    leftovers,
  };
}
