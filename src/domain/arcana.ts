/**
 * Vocabulary in which every spell of the Ars Magna is written.
 *
 * Each spell is one small function over `Arcana`: it reads the scene, acts on it and may leave
 * wards (triggers and timers) behind. Nothing here knows about `@minecraft/server`.
 */
import type { LullLetter } from './types.js';

export interface Vec {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface Being {
  readonly id: string;
  readonly typeId: string;
  readonly location: Vec;
  readonly isPlayer: boolean;
  readonly isHostile: boolean;
  readonly isUndead: boolean;
  readonly isItem: boolean;
  readonly typeFamilies: readonly string[];
  readonly health?: { readonly current: number; readonly max: number };
  readonly isBaby?: boolean;
  readonly isTamed?: boolean;
  readonly onFire?: boolean;
  readonly onGround?: boolean;
  readonly inWater?: boolean;
  /** A sneaking player consents to being moved by others. */
  readonly sneaking?: boolean;
  /** Only for dropped items. */
  readonly item?: { readonly typeId: string; readonly amount: number };
}

export interface HeldItem {
  readonly typeId: string;
  readonly amount: number;
  /** 0 = intact, 1 = about to break; 0 when it has no durability. */
  readonly wear: number;
  readonly maxDurability: number;
}

export interface ActiveEffect {
  readonly id: string;
  readonly seconds: number;
  readonly level: number;
}

export type Maybe<T> = T | null | undefined;

export type ArcanaEvent =
  /** Before the caster's blow or arrow wounds someone: `n` can be changed, `stop()` cancels it. */
  | 'strike'
  /** Before the caster is wounded: `e` is the attacker, `kind` the cause. */
  | 'hurt'
  /** The caster killed `e`. */
  | 'kill'
  /** Some creature other than the caster died within 24 blocks. */
  | 'die'
  /** Some creature other than the caster was wounded within 24 blocks (`by` wounded it). */
  | 'wound'
  | 'mine'
  | 'place'
  | 'eat'
  | 'sneak'
  | 'stand'
  | 'jump'
  /** The caster's projectile landed at `at`, on `e` if it hit a creature. */
  | 'shot'
  | 'pick'
  | 'drop'
  /** The caster used a block. */
  | 'touch'
  /** The caster used a creature. */
  | 'meet'
  /** Before an effect is added to the caster: `type` is the effect. */
  | 'effect'
  /** Before the caster is healed. */
  | 'mend'
  /** The caster cast another spell: `type` is its chamber code. */
  | 'cast'
  /** Before an explosion within 24 blocks. */
  | 'boom'
  /** A creature appeared within 24 blocks. */
  | 'spawn'
  | 'slot'
  | 'swing'
  | 'emote'
  | 'craft'
  /** The caster hit a block without breaking it. */
  | 'tap';

export interface Ev {
  /** Damage or healing; writable in 'strike', 'hurt' and 'mend'. */
  n: number;
  readonly e: Being | null;
  readonly by: Being | null;
  readonly at: Vec;
  /** Block, item, effect or spell involved. */
  readonly type: string;
  /** Cause of the damage. */
  readonly kind: string;
  stop(): void;
}

export type DamageKind = 'magic' | 'fire' | 'lightning';
/** 'worst' is the single most worn piece among all of them. */
export type Slot = 'hand' | 'off' | 'armor' | 'all' | 'worst';
export type SparkKind =
  | 'heart'
  | 'leaf'
  | 'flame'
  | 'star'
  | 'crit'
  | 'drop'
  | 'smoke'
  | 'note'
  | 'soul'
  | 'snow'
  | 'dust'
  | 'spell';

export type BlockGroup =
  | 'ore'
  | 'log'
  | 'leaf'
  | 'crop'
  | 'flower'
  | 'water'
  | 'lava'
  | 'fire'
  | 'stone'
  | 'soil'
  | 'sand'
  | 'ice'
  | 'snow'
  | 'plant'
  | 'web'
  | 'chest'
  | 'furnace'
  | 'light'
  | 'bell'
  | 'spawner'
  | 'thorn'
  | 'mushroom'
  | 'wool'
  | 'glass'
  | 'metal'
  | 'door'
  | 'switch'
  | 'farmland'
  | 'cauldron'
  | 'bed'
  | 'book';

export interface ZoneRules {
  readonly enter?: (e: Being) => void;
  readonly leave?: (e: Being) => void;
  readonly stay?: (inside: readonly Being[], beat: number) => void;
}

/** What a cast can remember while its wards live. */
export type Bag = Record<string, number | string | boolean | Vec | readonly string[] | undefined>;

export interface Arcana {
  /** True when the chamber was evacuated (inverted). */
  readonly inv: boolean;
  /** Strength of this cast: catalyst, reading mode, hour, chain, element and moral contrariety. */
  readonly k: number;
  readonly me: Being;
  readonly at: Vec;
  readonly look: Vec;
  readonly sneak: boolean;
  /** Creature in the crosshair when the spell was cast (players only when they may be helped). */
  readonly aim: Being | null;
  /** Block in the crosshair when the spell was cast, '' if none. */
  readonly block: string;
  /** Cell of that block, else of the aimed creature, else the ground some 8 blocks ahead. */
  readonly spot: Vec;
  /** Free cell on top of `spot`. */
  readonly top: Vec;
  readonly hp: number;
  readonly maxHp: number;
  readonly food: number;
  readonly level: number;
  readonly mana: number;
  /** Hour of the day, 0 to 23999: it stops when the world's clock is stopped. */
  readonly time: number;
  /** Ticks since the world opened, to measure how long ago something happened. */
  readonly clock: number;
  readonly isDay: boolean;
  readonly day: number;
  /** 0 = full moon, 4 = new moon. */
  readonly moon: number;
  readonly sky: 'Clear' | 'Rain' | 'Thunder';
  readonly dim: 'overworld' | 'nether' | 'the_end';
  readonly hand: HeldItem | null;
  readonly off: HeldItem | null;
  readonly armor: readonly HeldItem[];
  /** Memory shared by this cast's wards. */
  readonly bag: Bag;
  /** Memory of the previous cast of this same spell if its wards were still alive. */
  readonly prior: Bag | null;

  // ── Looking ──────────────────────────────────────────────────────────────
  ahead(distance: number, up?: number): Vec;
  foes(radius?: number, at?: Vec): Being[];
  foe(radius?: number): Being | null;
  /** The caster first, then players, villagers, golems and tamed animals. */
  folk(radius?: number, at?: Vec): Being[];
  beasts(radius?: number, at?: Vec): Being[];
  drops(radius?: number, at?: Vec): Being[];
  now(e: Maybe<Being>): Being | null;
  /** Who is in the crosshair right now. */
  sight(range?: number): Being | null;
  /** Which block is in the crosshair right now. */
  gaze(range?: number): Vec | null;
  find(what: BlockGroup | readonly string[], radius?: number, at?: Vec, max?: number): Vec[];
  type(at: Maybe<Vec>): string;
  is(at: Maybe<Vec>, group: BlockGroup): boolean;
  free(at: Maybe<Vec>): boolean;
  /** Lowest free cell standing on something solid near this column. */
  ground(at: Vec, reach?: number): Vec | null;
  light(at: Vec): number;
  skylight(at: Vec): number;
  growth(at: Vec): number;
  ripe(at: Vec): boolean;
  count(item: string): number;
  effects(e: Maybe<Being>): readonly ActiveEffect[];
  /** Chests, barrels and the like. */
  inside(at: Vec): readonly { readonly typeId: string; readonly amount: number }[];
  state(at: Vec, name: string): string | number | boolean | undefined;

  // ── Creatures ────────────────────────────────────────────────────────────
  /** Never harms villagers, pets or animals, nor players unless PvP is on. */
  hurt(e: Maybe<Being>, amount: number, kind?: DamageKind): boolean;
  heal(e: Maybe<Being>, amount: number): void;
  /** Pays with the caster's own life, never below half a heart. */
  bleed(amount: number): number;
  feed(amount: number): void;
  fx(e: Maybe<Being>, effect: string, seconds: number, level?: number): void;
  unfx(e: Maybe<Being>, effect: string): boolean;
  /** Removes the harmful effects and says which they were. */
  cleanse(e: Maybe<Being>): readonly ActiveEffect[];
  burn(e: Maybe<Being>, seconds: number): void;
  douse(e: Maybe<Being>): void;
  pull(e: Maybe<Being>, to: Vec, force?: number, up?: number): void;
  push(e: Maybe<Being>, from: Vec, force?: number, up?: number): void;
  /** Throws along a direction. */
  fling(e: Maybe<Being>, direction: Vec, force?: number, up?: number): void;
  halt(e: Maybe<Being>): void;
  move(e: Maybe<Being>, to: Maybe<Vec>): boolean;
  face(e: Maybe<Being>, at: Vec): void;
  /** Makes `e` turn against `target`. */
  provoke(e: Maybe<Being>, target: Maybe<Being>): void;
  tame(e: Maybe<Being>): boolean;
  grow(e: Maybe<Being>): void;
  /** Starts turning a zombie villager back into who it was. */
  restore(e: Maybe<Being>): boolean;
  shear(e: Maybe<Being>): boolean;
  title(e: Maybe<Being>, name: string, seconds: number): void;
  ally(type: string, at: Maybe<Vec>, seconds: number): Being | null;
  shoot(type: string, from: Vec, velocity: Vec): void;

  // ── World ────────────────────────────────────────────────────────────────
  /** Places a block that goes back to what was there. Only on air, plants or liquid. */
  temp(at: Maybe<Vec>, block: string, seconds: number): boolean;
  /** Changes a plain full block for a while. */
  veil(at: Maybe<Vec>, block: string, seconds: number): boolean;
  /** Changes a block for good. */
  turn(at: Maybe<Vec>, block: string): boolean;
  dig(at: Maybe<Vec>, smelt?: boolean): boolean;
  wipe(at: Maybe<Vec>): boolean;
  ripen(at: Maybe<Vec>, stages: number): boolean;
  /** Harvests a ripe crop and leaves it replanted. */
  reap(at: Maybe<Vec>): boolean;
  setState(at: Maybe<Vec>, name: string, value: string | number | boolean): boolean;
  smelt(at: Maybe<Vec>, amount: number): number;
  /** Fells a whole natural tree (never a house); returns the logs cut. */
  fell(at: Maybe<Vec>): number;
  /** Mines the connected ore of one kind; returns how many blocks. */
  vein(at: Maybe<Vec>, max: number, smelt?: boolean): number;
  pulse(at: Maybe<Vec>): boolean;
  bolt(at: Vec): void;
  weather(sky: 'Clear' | 'Rain' | 'Thunder'): void;
  hour(time: number): void;
  item(type: string, at: Vec, amount?: number): void;
  xpAt(at: Vec, amount: number): void;
  /** Takes away a dropped item. */
  collect(e: Maybe<Being>): boolean;

  // ── The caster's things ──────────────────────────────────────────────────
  give(type: string, amount?: number): void;
  take(type: string, amount?: number): boolean;
  /** Moves items from the caster into a container; returns how many. */
  stash(at: Vec, type: string, amount: number): number;
  fetch(at: Vec, type: string, amount: number): number;
  repair(amount: number, slot?: Slot): boolean;
  wear(amount: number, slot?: Slot): boolean;
  xp(amount: number): void;
  addMana(amount: number): void;
  /** Ends the waiting time of every spell. */
  refresh(): void;
  readonly anchor: (Vec & { readonly dim: string }) | null;
  setAnchor(): void;
  toAnchor(): boolean;
  /** Kept between sessions, one small value per key. */
  recall(key: string): string | number | null;
  store(key: string, value: string | number | null): void;

  // ── Time ─────────────────────────────────────────────────────────────────
  when(event: ArcanaEvent, seconds: number, act: (ev: Ev) => void, uses?: number): void;
  after(seconds: number, act: () => void): void;
  /** Return false to stop early. */
  every(seconds: number, times: number, act: (beat: number) => unknown): void;
  zone(at: Vec, radius: number, seconds: number, rules: ZoneRules): void;
  /** Runs once when the last ward of this cast ends, however it ends. */
  last(act: () => void): void;
  /** Ends this cast's wards now. */
  end(): void;

  /** Nothing to act on: says why and gives mana and cooldown back. */
  fail(message: string): void;

  // ── Signs ────────────────────────────────────────────────────────────────
  say(message: string): void;
  tell(message: string): void;
  sound(id: string, pitch?: number): void;
  spark(kind: SparkKind, at: Maybe<Vec>): void;
  beam(kind: SparkKind, from: Maybe<Vec>, to: Maybe<Vec>): void;
  circle(kind: SparkKind, at: Vec, radius: number): void;
}

export type SpellBody = (c: Arcana) => void;

/**
 * [chamber, title, Latin title, what it does, why it fits the letters,
 *  what the inversion does, mana, cooldown in seconds, body]
 */
export type SpellScript = readonly [
  code: string,
  titlePt: string,
  titleLatin: string,
  effectPt: string,
  reasonPt: string,
  inversePt: string,
  mana: number,
  cooldown: number,
  body: SpellBody,
];

export function lettersOf(code: string): LullLetter[] {
  return [...code.replace(/^T/, '')] as LullLetter[];
}

// ── Small geometry ───────────────────────────────────────────────────────────

export function plus(a: Vec, x: number, y: number, z: number): Vec {
  return { x: a.x + x, y: a.y + y, z: a.z + z };
}

export function up(a: Vec, y = 1): Vec {
  return { x: a.x, y: a.y + y, z: a.z };
}

export function cell(a: Vec): Vec {
  return { x: Math.floor(a.x), y: Math.floor(a.y), z: Math.floor(a.z) };
}

export function dist(a: Vec, b: Vec): number {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

export function mid(a: Vec, b: Vec, t = 0.5): Vec {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t };
}

/** Point reflected through a centre, at the same height. */
export function mirror(a: Vec, centre: Vec): Vec {
  return { x: 2 * centre.x - a.x, y: a.y, z: 2 * centre.z - a.z };
}

export function ring(at: Vec, radius: number, points: number): Vec[] {
  return Array.from({ length: points }, (_, i) => {
    const a = (i / points) * Math.PI * 2;
    return { x: at.x + Math.cos(a) * radius, y: at.y, z: at.z + Math.sin(a) * radius };
  });
}

/** Whole cells of a flat square. */
export function square(at: Vec, half: number): Vec[] {
  const o = cell(at);
  const out: Vec[] = [];
  for (let x = -half; x <= half; x += 1) {
    for (let z = -half; z <= half; z += 1) out.push({ x: o.x + x, y: o.y, z: o.z + z });
  }
  return out;
}

export function sameCell(a: Vec, b: Vec): boolean {
  const p = cell(a);
  const q = cell(b);
  return p.x === q.x && p.y === q.y && p.z === q.z;
}

export function share(e: Maybe<Being>): number {
  return e?.health ? e.health.current / Math.max(1, e.health.max) : 1;
}

export const SIDES: readonly Vec[] = [
  { x: 1, y: 0, z: 0 },
  { x: -1, y: 0, z: 0 },
  { x: 0, y: 0, z: 1 },
  { x: 0, y: 0, z: -1 },
];

/** 'cow' for 'minecraft:cow'. */
export function bare(typeId: string): string {
  return typeId.replace('minecraft:', '');
}

/** Ores, metals, gems and rare works: a spell never copies them, or wealth would breed by itself. */
export function precious(typeId: string): boolean {
  return /_ore$|debris|ingot|nugget|diamond|emerald|gold|iron_|copper|netherite|lapis|coal|redstone|quartz|amethyst|beacon|shulker|skull|_head$|sponge|obsidian|enchant|anvil|lodestone/.test(
    typeId,
  );
}

/** What an ore gives when it is mined, '' for anything else. */
export function yieldOf(oreId: string): string {
  const kind = bare(oreId).replace('deepslate_', '').replace('lit_', '').replace('nether_', '');
  const gifts: Readonly<Record<string, string>> = {
    coal_ore: 'coal',
    iron_ore: 'raw_iron',
    copper_ore: 'raw_copper',
    gold_ore: 'raw_gold',
    lapis_ore: 'lapis_lazuli',
    redstone_ore: 'redstone',
    diamond_ore: 'diamond',
    emerald_ore: 'emerald',
    quartz_ore: 'quartz',
  };
  return gifts[kind] ?? '';
}
