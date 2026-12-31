import {
  type ActiveEffect,
  type Arcana,
  type ArcanaEvent,
  type Bag,
  type Being,
  type BlockGroup,
  bare,
  cell,
  type DamageKind,
  dist,
  type Ev,
  type HeldItem,
  type Maybe,
  plus,
  type Slot,
  type SparkKind,
  up,
  type Vec,
  type ZoneRules,
} from '../../domain/arcana.js';
import { BLOCK_GROUPS, inGroup, isOpen, isPlain } from '../../domain/blockGroups.js';
import { getVirtueViceCell } from '../../domain/kircherCanon.js';
import { getElementalMultiplier } from '../../domain/lullianCanon.js';
import { lookupEntityScala } from '../../domain/scalaEntium.js';
import type { BedrockSpellSpec, WorldConfig } from '../../domain/types.js';
import { legible } from '../../domain/vernacular.js';
import type { PlayerArcaneState } from '../../engine/focusSystem.js';
import {
  type GrimoireState,
  type PropertyStore,
  saveAnchor,
} from '../../persistence/grimoireStorage.js';
import { CROP_MAX_GROWTH, isProtectedBlock, normalizeVector } from '../worldTables.js';
import { fellNaturalTreeBFS, veinMineBFS } from '../worldUtilities.js';
import type { ArcanaPort, EquipSlot } from './arcanaPort.js';
import { LiveCast, MAX_TIMERS_PER_CAST, MAX_WARDS_PER_CAST, type WardBook } from './wardBook.js';

const LOCKED_IRON_DOORS: ReadonlySet<string> = new Set([
  'minecraft:iron_door',
  'minecraft:iron_trapdoor',
]);
const MAX_FINDS_PER_CAST = 24;

const HARMFUL: ReadonlySet<string> = new Set([
  'poison',
  'fatal_poison',
  'wither',
  'weakness',
  'slowness',
  'mining_fatigue',
  'blindness',
  'darkness',
  'nausea',
  'hunger',
  'levitation',
]);
/** The only harmful effects that an animal or villager may briefly suffer from a spell. */
const HARMLESS_TO_THE_MEEK: ReadonlySet<string> = new Set(['slowness', 'levitation', 'blindness']);
const HELPER_FAMILIES: ReadonlySet<string> = new Set([
  'villager',
  'irongolem',
  'snowgolem',
  'wandering_trader',
  'allay',
]);
const LIQUIDS: ReadonlySet<string> = new Set([
  ...BLOCK_GROUPS.water,
  ...BLOCK_GROUPS.lava,
  'minecraft:bubble_column',
]);
const MAX_BLOCKS_PER_CAST = 64;
const MAX_ALLIES_PER_CAST = 3;
const MAX_SPARKS_PER_CAST = 24;
const SLOTS: Readonly<Record<Slot, readonly EquipSlot[]>> = {
  hand: ['hand'],
  off: ['off'],
  armor: ['head', 'chest', 'legs', 'feet'],
  all: ['hand', 'off', 'head', 'chest', 'legs', 'feet'],
  worst: ['hand', 'off', 'head', 'chest', 'legs', 'feet'],
};

/** A creature stands up from its feet: a ray at eye height must find it too. */
const BODY = 1.8;
function nearestPart(e: Being, at: Vec): Vec {
  const { x, y, z } = e.location;
  return e.isItem ? e.location : { x, y: Math.min(Math.max(at.y, y), y + BODY), z };
}

export function isHelper(e: Being): boolean {
  return (
    !e.isItem &&
    (e.isPlayer || e.isTamed === true || e.typeFamilies.some((f) => HELPER_FAMILIES.has(f)))
  );
}

export interface CastModifiers {
  readonly power: number;
  readonly rangeBonus: number;
  readonly radiusBonus: number;
  readonly durationMult: number;
}

export interface CastParts {
  readonly spec: BedrockSpellSpec;
  readonly inverted: boolean;
  readonly mods: CastModifiers;
  readonly port: ArcanaPort;
  readonly book: WardBook;
  readonly config: WorldConfig;
  readonly arcane: PlayerArcaneState;
  readonly maxMana: number;
  readonly manaSpent: number;
  readonly grimoire: GrimoireState;
  readonly store: PropertyStore;
}

export interface CastTally {
  entities: number;
  blocks: number;
  notes: string[];
  failed: boolean;
}

export class ArcanaContext implements Arcana {
  readonly inv: boolean;
  readonly k: number;
  readonly aim: Being | null;
  readonly block: string;
  readonly spot: Vec;
  readonly bag: Bag;
  readonly prior: Bag | null;
  readonly tally: CastTally = { entities: 0, blocks: 0, notes: [], failed: false };
  readonly live: LiveCast;

  private readonly port: ArcanaPort;
  private readonly casterId: string;
  private readonly touched = new Set<string>();
  private blocksLeft = MAX_BLOCKS_PER_CAST;
  private alliesLeft = MAX_ALLIES_PER_CAST;
  private sparksLeft = MAX_SPARKS_PER_CAST;
  private findsLeft = MAX_FINDS_PER_CAST;
  private refilledAt = 0;
  private running = true;

  constructor(private readonly parts: CastParts) {
    const { port, mods, spec } = parts;
    this.port = port;
    this.inv = parts.inverted;
    this.k = mods.power;
    this.casterId = port.getPlayerId();
    this.refilledAt = port.getCurrentTick();
    const range = 16 + mods.rangeBonus;
    const aimed = port.aimedBeing(range);
    this.aim = aimed && !aimed.isItem ? aimed : null;
    const hit = port.raycastBlock(range);
    this.block = hit?.typeId ?? '';
    this.spot = hit
      ? cell(hit.location)
      : this.aim
        ? cell(up(this.aim.location, -0.5))
        : cell(up(this.ground(this.ahead(8)) ?? this.ahead(8), -1));
    this.live = new LiveCast(spec.id, this.casterId, () => ({
      at: port.getPlayerLocation(),
      dimensionId: port.getDimensionId(),
    }));
    this.prior = parts.book.begin(this.live);
    this.bag = this.live.bag;
  }

  /** The spell body has run; from here on only its wards act. */
  settle(): void {
    this.running = false;
    this.parts.book.settle(this.live);
  }

  // ── The caster ───────────────────────────────────────────────────────────

  get me(): Being {
    return (
      this.port.snapshot(this.casterId) ?? {
        id: this.casterId,
        typeId: 'minecraft:player',
        location: this.port.getPlayerLocation(),
        isPlayer: true,
        isHostile: false,
        isUndead: false,
        isItem: false,
        typeFamilies: ['player'],
      }
    );
  }
  get at(): Vec {
    return this.port.getPlayerLocation();
  }
  get look(): Vec {
    return normalizeVector(this.port.getPlayerViewDirection());
  }
  get sneak(): boolean {
    return this.port.isSneaking();
  }
  get top(): Vec {
    return up(this.spot);
  }
  get hp(): number {
    return this.me.health?.current ?? 20;
  }
  get maxHp(): number {
    return this.me.health?.max ?? 20;
  }
  get food(): number {
    return this.port.hunger();
  }
  get level(): number {
    return this.port.level();
  }
  get mana(): number {
    return this.parts.arcane.focus;
  }
  get time(): number {
    return this.port.getTimeOfDay?.() ?? 6000;
  }
  get clock(): number {
    return this.port.getCurrentTick();
  }
  get isDay(): boolean {
    return this.time < 12500 || this.time > 23500;
  }
  get day(): number {
    return this.port.dayNumber();
  }
  get moon(): number {
    return this.port.moonPhase();
  }
  get sky(): 'Clear' | 'Rain' | 'Thunder' {
    return this.port.currentWeather();
  }
  get dim(): 'overworld' | 'nether' | 'the_end' {
    const id = this.port.getDimensionId();
    return id.endsWith('nether') ? 'nether' : id.endsWith('end') ? 'the_end' : 'overworld';
  }
  get hand(): HeldItem | null {
    return this.port.held('hand');
  }
  get off(): HeldItem | null {
    return this.port.held('off');
  }
  get armor(): readonly HeldItem[] {
    return SLOTS.armor.flatMap((s) => this.port.held(s) ?? []);
  }

  // ── Looking ──────────────────────────────────────────────────────────────

  ahead(distance: number, height = 0): Vec {
    const { x, z } = this.look;
    const len = Math.hypot(x, z) || 1;
    return plus(this.at, (x / len) * distance, height, (z / len) * distance);
  }

  private beings(radius: number, at: Vec): Being[] {
    const reach = Math.min(64, radius + this.parts.mods.radiusBonus);
    return this.port
      .beingsNear(at, reach + BODY)
      .filter((e) => dist(nearestPart(e, at), at) <= reach)
      .sort((a, b) => dist(a.location, at) - dist(b.location, at));
  }
  private isFoe(e: Being): boolean {
    if (e.id === this.casterId || e.isItem || e.isTamed) return false;
    return e.isPlayer ? this.parts.config.allowPvP : e.isHostile;
  }
  foes(radius = 8, at: Vec = this.at): Being[] {
    return this.beings(radius, at).filter((e) => this.isFoe(e));
  }
  foe(radius = 12): Being | null {
    const aimed = this.now(this.aim);
    return aimed && this.isFoe(aimed) ? aimed : (this.foes(radius)[0] ?? null);
  }
  folk(radius = 8, at: Vec = this.at): Being[] {
    const others = this.beings(radius, at).filter((e) => e.id !== this.casterId && isHelper(e));
    return [this.me, ...others];
  }
  beasts(radius = 8, at: Vec = this.at): Being[] {
    return this.beings(radius, at).filter(
      (e) => !e.isItem && !e.isPlayer && !e.isHostile && !isHelper(e),
    );
  }
  drops(radius = 8, at: Vec = this.at): Being[] {
    return this.beings(radius, at).filter((e) => e.isItem);
  }
  now(e: Maybe<Being>): Being | null {
    return e ? this.port.snapshot(e.id) : null;
  }
  sight(range = 12): Being | null {
    const e = this.port.aimedBeing(range);
    return e && !e.isItem ? e : null;
  }
  gaze(range = 12): Vec | null {
    const b = this.port.raycastBlock(range);
    return b ? cell(b.location) : null;
  }
  find(what: BlockGroup | readonly string[], radius = 6, at: Vec = this.at, max = 32): Vec[] {
    this.refill();
    if (this.findsLeft <= 0) return [];
    this.findsLeft -= 1;
    const ids = typeof what === 'string' ? BLOCK_GROUPS[what] : what;
    const centre = cell(at);
    return this.port
      .findBlocks(centre, Math.min(10, Math.round(radius)), ids, max)
      .sort((a, b) => dist(a, centre) - dist(b, centre));
  }
  type(at: Maybe<Vec>): string {
    return at ? (this.port.getBlock(at)?.typeId ?? '') : '';
  }
  is(at: Maybe<Vec>, group: BlockGroup): boolean {
    return inGroup(this.type(at), group);
  }
  free(at: Maybe<Vec>): boolean {
    return isOpen(this.type(at));
  }
  ground(at: Vec, reach = 6): Vec | null {
    const base = cell(at);
    for (let step = 0; step <= reach * 2; step += 1) {
      const dy = step % 2 === 0 ? -(step / 2) : (step + 1) / 2;
      const spot = up(base, dy);
      const below = this.type(up(spot, -1));
      if (
        this.free(spot) &&
        this.free(up(spot)) &&
        below !== '' &&
        !isOpen(below) &&
        !LIQUIDS.has(below)
      ) {
        return { x: spot.x + 0.5, y: spot.y, z: spot.z + 0.5 };
      }
    }
    return null;
  }
  light(at: Vec): number {
    return this.port.lightAt(cell(at));
  }
  skylight(at: Vec): number {
    return this.port.skyLightAt(cell(at));
  }
  growth(at: Vec): number {
    return this.port.getBlock(at)?.growth ?? -1;
  }
  ripe(at: Vec): boolean {
    const b = this.port.getBlock(at);
    const max = CROP_MAX_GROWTH[b?.typeId ?? '']?.max;
    return max !== undefined && (b?.growth ?? 0) >= max;
  }
  count(item: string): number {
    return this.port.countItem(item);
  }
  effects(e: Maybe<Being>): readonly ActiveEffect[] {
    return e ? this.port.effectsOf(e.id) : [];
  }
  inside(at: Vec): readonly { readonly typeId: string; readonly amount: number }[] {
    return this.port.containerItems(cell(at));
  }
  state(at: Vec, name: string): string | number | boolean | undefined {
    return this.port.blockState(cell(at), name);
  }

  // ── Acting ───────────────────────────────────────────────────────────────

  /** "Before" events forbid changing the world, so there the act waits for the next tick. */
  private act(deed: () => void): void {
    if (this.parts.book.readOnly) this.port.defer(deed);
    else deed();
  }
  private onBeing(e: Being, deed: () => void): void {
    if (!this.touched.has(e.id)) {
      this.touched.add(e.id);
      this.tally.entities += 1;
    }
    this.act(deed);
  }
  /** Other players may only be moved or shoved when PvP is enabled. */
  private mayMove(e: Being): boolean {
    if (!e.isPlayer || e.id === this.casterId) return true;
    return this.parts.config.allowPvP;
  }

  hurt(e: Maybe<Being>, amount: number, kind: DamageKind = 'magic'): boolean {
    if (!e || !this.isFoe(e)) return false;
    const { spec } = this.parts;
    const scala = lookupEntityScala(e.typeId, [...e.typeFamilies]);
    const elemental = getElementalMultiplier(spec.element, scala.element);
    const moral = getVirtueViceCell(scala.viceLetter, spec.moralVirtue).damageMultiplier;
    const total = amount * this.k * Math.max(0.85, elemental * 0.5 + moral * 0.5);
    this.onBeing(e, () => this.port.damageEntity(e.id, total, kind));
    return true;
  }
  heal(e: Maybe<Being>, amount: number): void {
    if (!e || amount <= 0) return;
    this.onBeing(e, () => {
      if (e.id === this.casterId) this.port.healPlayer(amount * this.k);
      else this.port.healEntity(e.id, amount * this.k);
    });
  }
  bleed(amount: number): number {
    const paid = Math.max(0, Math.min(amount, this.hp - 1));
    if (paid > 0) {
      const left = this.hp - paid;
      this.onBeing(this.me, () => this.port.setHealth(this.casterId, left));
    }
    return paid;
  }
  feed(amount: number): void {
    this.onBeing(this.me, () => this.port.addHunger(amount));
  }
  fx(e: Maybe<Being>, effect: string, seconds: number, level = 1): void {
    if (!e) return;
    if (HARMFUL.has(effect) && e.id !== this.casterId && !this.isFoe(e)) {
      if (e.isPlayer || !HARMLESS_TO_THE_MEEK.has(effect)) return;
    }
    const ticks = Math.max(20, Math.round(seconds * 20 * this.parts.mods.durationMult));
    this.onBeing(e, () => this.port.applyEffect(e.id, effect, ticks, Math.max(0, level - 1)));
  }
  unfx(e: Maybe<Being>, effect: string): boolean {
    if (!e || !this.effects(e).some((f) => f.id === effect)) return false;
    this.onBeing(e, () => this.port.removeEffect(e.id, effect));
    return true;
  }
  cleanse(e: Maybe<Being>): readonly ActiveEffect[] {
    const bad = this.effects(e).filter((f) => HARMFUL.has(f.id));
    for (const f of bad) this.unfx(e, f.id);
    return bad;
  }
  burn(e: Maybe<Being>, seconds: number): void {
    if (e && this.isFoe(e)) this.onBeing(e, () => this.port.igniteEntity(e.id, seconds));
  }
  douse(e: Maybe<Being>): void {
    if (e) this.onBeing(e, () => this.port.extinguish(e.id));
  }
  fling(e: Maybe<Being>, direction: Vec, force = 1, lift = 0.3): void {
    if (!e || !this.mayMove(e)) return;
    const d = normalizeVector({ x: direction.x, y: 0, z: direction.z });
    const still = Math.hypot(direction.x, direction.z) < 0.001;
    const v = still ? { x: 0, y: lift, z: 0 } : { x: d.x * force, y: lift, z: d.z * force };
    this.onBeing(e, () => this.port.knock(e.id, v));
  }
  pull(e: Maybe<Being>, to: Vec, force = 1, lift = 0.25): void {
    if (e) this.fling(e, plus(to, -e.location.x, 0, -e.location.z), force, lift);
  }
  push(e: Maybe<Being>, from: Vec, force = 1, lift = 0.3): void {
    if (e) this.fling(e, plus(e.location, -from.x, 0, -from.z), force, lift);
  }
  halt(e: Maybe<Being>): void {
    if (e && this.mayMove(e)) this.onBeing(e, () => this.port.clearVelocity(e.id));
  }
  move(e: Maybe<Being>, to: Maybe<Vec>): boolean {
    if (!e || !to || !this.mayMove(e)) return false;
    if (this.parts.book.readOnly) {
      this.port.defer(() => this.move(e, to));
      return true;
    }
    const ok =
      e.id === this.casterId ? this.port.teleportPlayer(to) : this.port.teleportEntity(e.id, to);
    if (ok) this.onBeing(e, () => undefined);
    return ok;
  }
  face(e: Maybe<Being>, at: Vec): void {
    if (e && !e.isPlayer) this.onBeing(e, () => this.port.lookAt(e.id, at));
  }
  provoke(e: Maybe<Being>, target: Maybe<Being>): void {
    if (!e || !target || e.isPlayer || e.id === target.id) return;
    if (target.isPlayer && target.id !== this.casterId && !this.parts.config.allowPvP) return;
    this.onBeing(e, () => this.port.provoke(e.id, target.id));
  }
  tame(e: Maybe<Being>): boolean {
    if (!e || e.isPlayer || e.isTamed) return false;
    this.onBeing(e, () => this.port.tame(e.id));
    return true;
  }
  restore(e: Maybe<Being>): boolean {
    if (!e?.typeId.includes('zombie_villager')) return false;
    this.onBeing(e, () => this.port.cureVillager(e.id));
    return true;
  }
  grow(e: Maybe<Being>): void {
    if (e?.isBaby) this.onBeing(e, () => this.port.growUp(e.id));
  }
  shear(e: Maybe<Being>): boolean {
    if (e?.typeId !== 'minecraft:sheep') return false;
    if (this.parts.book.readOnly) {
      this.port.defer(() => this.port.shearSheepEntity(e.id));
      return true;
    }
    return this.port.shearSheepEntity(e.id);
  }
  title(e: Maybe<Being>, name: string, seconds: number): void {
    if (e && !e.isPlayer) {
      this.onBeing(e, () => this.port.nameFor(e.id, name, Math.round(seconds * 20)));
    }
  }
  ally(type: string, at: Maybe<Vec>, seconds: number): Being | null {
    if (!at || this.alliesLeft <= 0 || this.parts.book.readOnly) return null;
    this.alliesLeft -= 1;
    const id = this.port.summonTemporaryAlly(`minecraft:${type}`, at, Math.round(seconds * 20));
    if (!id) return null;
    this.tally.entities += 1;
    return (
      this.port.snapshot(id) ?? {
        id,
        typeId: `minecraft:${type}`,
        location: at,
        isPlayer: false,
        isHostile: false,
        isUndead: false,
        isItem: false,
        typeFamilies: [],
      }
    );
  }
  shoot(type: string, from: Vec, velocity: Vec): void {
    if (!this.parts.config.allowPvP) {
      const dir = normalizeVector(velocity);
      const hitsPlayer = this.beings(18, from).some((e) => {
        if (!e.isPlayer || e.id === this.casterId) return false;
        const dx = e.location.x - from.x;
        const dy = e.location.y + 0.9 - from.y;
        const dz = e.location.z - from.z;
        const along = dx * dir.x + dy * dir.y + dz * dir.z;
        if (along <= 0 || along > 18) return false;
        const perp = Math.hypot(dx - dir.x * along, dy - dir.y * along, dz - dir.z * along);
        return perp <= 1.8;
      });
      if (hitsPlayer) return;
    }
    this.act(() => this.port.launch(`minecraft:${type}`, from, velocity));
  }

  // ── World ────────────────────────────────────────────────────────────────

  /** Long spells get a little more to spend with every second that passes. */
  private refill(): void {
    const seconds = Math.floor((this.port.getCurrentTick() - this.refilledAt) / 20);
    if (seconds < 1) return;
    this.refilledAt += seconds * 20;
    this.blocksLeft = Math.min(MAX_BLOCKS_PER_CAST, this.blocksLeft + seconds * 6);
    this.sparksLeft = Math.min(MAX_SPARKS_PER_CAST, this.sparksLeft + seconds * 8);
    this.findsLeft = Math.min(MAX_FINDS_PER_CAST, this.findsLeft + seconds * 4);
  }
  private changeBlock(
    at: Maybe<Vec>,
    test: (typeId: string) => boolean,
    deed: (cellAt: Vec, before: string) => void,
  ): boolean {
    this.refill();
    if (!at || this.blocksLeft <= 0 || !this.parts.config.allowTerrainModification) return false;
    const spot = cell(at);
    const before = this.type(spot);
    if (before === '' || isProtectedBlock(before) || !test(before)) return false;
    this.blocksLeft -= 1;
    this.tally.blocks += 1;
    this.act(() => deed(spot, before));
    return true;
  }
  private placeFor(spot: Vec, before: string, block: string, seconds: number): void {
    const id = `minecraft:${block}`;
    if (this.port.setBlockType(spot, id)) {
      const ticks = Math.round(seconds * 20 * this.parts.mods.durationMult);
      this.port.registerTempBlock(spot, before, id, ticks);
    }
  }
  temp(at: Maybe<Vec>, block: string, seconds: number): boolean {
    return this.changeBlock(
      at,
      (t) => isOpen(t) || LIQUIDS.has(t),
      (spot, before) => this.placeFor(spot, before, block, seconds),
    );
  }
  veil(at: Maybe<Vec>, block: string, seconds: number): boolean {
    return this.changeBlock(at, isPlain, (spot, before) =>
      this.placeFor(spot, before, block, seconds),
    );
  }
  turn(at: Maybe<Vec>, block: string): boolean {
    return this.changeBlock(
      at,
      (t) => t !== `minecraft:${block}`,
      (spot) => this.port.setBlockType(spot, `minecraft:${block}`),
    );
  }
  dig(at: Maybe<Vec>, smelt = false): boolean {
    return this.changeBlock(
      at,
      (t) => t !== 'minecraft:air' && !LIQUIDS.has(t),
      (spot, before) => this.port.breakBlockWithDrop(spot, smelt ? smeltedForm(before) : null),
    );
  }
  wipe(at: Maybe<Vec>): boolean {
    return this.changeBlock(
      at,
      (t) => t !== 'minecraft:air',
      (spot) => this.port.setBlockType(spot, 'minecraft:air'),
    );
  }
  ripen(at: Maybe<Vec>, stages: number): boolean {
    this.refill();
    if (!at || this.blocksLeft <= 0 || !this.parts.config.allowTerrainModification) return false;
    const b = this.port.getBlock(at);
    const max = CROP_MAX_GROWTH[b?.typeId ?? '']?.max;
    if (!b || max === undefined) return false;
    const next = Math.max(0, Math.min(max, (b.growth ?? 0) + stages));
    if (next === b.growth) return false;
    this.blocksLeft -= 1;
    this.tally.blocks += 1;
    this.act(() => this.port.setBlockGrowth(at, b.typeId, next));
    return true;
  }
  reap(at: Maybe<Vec>): boolean {
    if (!at || !this.ripe(at)) return false;
    const crop = CROP_MAX_GROWTH[this.type(at)];
    if (!crop) return false;
    if (!this.ripen(at, -crop.max)) return false;
    this.item(crop.dropItemId, at, crop.dropCount);
    return true;
  }
  setState(at: Maybe<Vec>, name: string, value: string | number | boolean): boolean {
    this.refill();
    if (!at || this.blocksLeft <= 0 || !this.parts.config.allowTerrainModification) return false;
    const spot = cell(at);
    const typeId = this.type(spot);
    if (typeId === '' || isProtectedBlock(typeId)) return false;
    if (name === 'open_bit' && LOCKED_IRON_DOORS.has(typeId)) return false;
    if (this.port.blockState(spot, name) === undefined) return false;
    this.blocksLeft -= 1;
    this.tally.blocks += 1;
    this.act(() => this.port.setBlockState(spot, name, value));
    return true;
  }
  smelt(at: Maybe<Vec>, amount: number): number {
    if (!at || !this.parts.config.allowFurnaceAcceleration || this.parts.book.readOnly) return 0;
    return this.port.accelerateFurnace(cell(at), amount).smelted;
  }
  fell(at: Maybe<Vec>): number {
    if (!at || this.parts.book.readOnly) return 0;
    const cut = fellNaturalTreeBFS(cell(at), this.parts.config, this.port, false).felled;
    this.tally.blocks += cut;
    return cut;
  }
  vein(at: Maybe<Vec>, max: number, smelt = false): number {
    if (!at || this.parts.book.readOnly) return 0;
    const mined = veinMineBFS(cell(at), smelt, max, this.parts.config, this.port);
    this.tally.blocks += mined;
    return mined;
  }
  pulse(at: Maybe<Vec>): boolean {
    if (!at || !this.parts.config.allowTerrainModification) return false;
    const spot = cell(at);
    if (isProtectedBlock(this.type(spot))) return false;
    this.act(() => this.port.triggerBlockPulse(spot));
    return true;
  }
  /** Real lightning burns and wounds anyone, so it needs both permissions; else only its flash. */
  bolt(at: Vec): void {
    const { allowTerrainModification, allowPvP } = this.parts.config;
    if (allowTerrainModification && allowPvP) this.act(() => this.port.spawnLightning(at));
    else this.beam('star', up(at, 6), at);
    this.sound('ambient.weather.lightning.impact', 1.2);
  }
  weather(sky: 'Clear' | 'Rain' | 'Thunder'): void {
    this.act(() => this.port.setWeather(sky));
  }
  hour(time: number): void {
    this.act(() => this.port.setTimeOfDay(time));
  }
  item(type: string, at: Vec, amount = 1): void {
    if (amount > 0) this.act(() => this.port.spawnItemDrop(full(type), at, amount));
  }
  xpAt(at: Vec, amount: number): void {
    this.act(() => this.port.spawnXp(at, amount));
  }
  collect(e: Maybe<Being>): boolean {
    if (!e?.isItem) return false;
    if (this.parts.book.readOnly) {
      this.port.defer(() => this.port.removeItemEntity(e.id));
      return true;
    }
    return this.port.removeItemEntity(e.id);
  }

  // ── The caster's things ──────────────────────────────────────────────────

  give(type: string, amount = 1): void {
    if (amount > 0) this.act(() => this.port.giveItem(full(type), amount));
  }
  take(type: string, amount = 1): boolean {
    if (this.count(full(type)) < amount) return false;
    this.act(() => this.port.takeItem(full(type), amount));
    return true;
  }
  stash(at: Vec, type: string, amount: number): number {
    return this.parts.book.readOnly ? 0 : this.port.transfer(cell(at), full(type), amount);
  }
  fetch(at: Vec, type: string, amount: number): number {
    return this.parts.book.readOnly ? 0 : this.port.transfer(cell(at), full(type), -amount);
  }
  private onSlots(slot: Slot, amount: number): boolean {
    const wearOf = (s: EquipSlot): number => this.port.held(s)?.wear ?? 0;
    const usable = SLOTS[slot].filter((s) => {
      const item = this.port.held(s);
      return item !== null && item.maxDurability > 0 && (amount < 0 || item.wear > 0);
    });
    const slots =
      slot === 'worst' ? usable.sort((a, b) => wearOf(b) - wearOf(a)).slice(0, 1) : usable;
    if (slots.length > 0) {
      this.act(() => {
        for (const s of slots) this.port.mendSlot(s, amount);
      });
    }
    return slots.length > 0;
  }
  repair(amount: number, slot: Slot = 'hand'): boolean {
    return this.onSlots(slot, Math.max(1, Math.round(amount)));
  }
  wear(amount: number, slot: Slot = 'hand'): boolean {
    return this.onSlots(slot, -Math.max(1, Math.round(amount)));
  }
  xp(amount: number): void {
    this.act(() => this.port.addXp(Math.round(amount)));
  }
  addMana(amount: number): void {
    const { arcane, maxMana } = this.parts;
    arcane.focus = Math.max(0, Math.min(maxMana, Number((arcane.focus + amount).toFixed(2))));
  }
  refresh(): void {
    const { cooldowns } = this.parts.arcane;
    const own = cooldowns.get(this.parts.spec.id);
    cooldowns.clear();
    if (own !== undefined) cooldowns.set(this.parts.spec.id, own);
  }
  get anchor(): (Vec & { readonly dim: string }) | null {
    const a = this.parts.grimoire.anchor;
    return a ? { x: a.x, y: a.y, z: a.z, dim: bare(a.dimensionId) } : null;
  }
  setAnchor(): void {
    const here = cell(this.at);
    this.parts.grimoire.anchor = {
      x: here.x + 0.5,
      y: here.y,
      z: here.z + 0.5,
      dimensionId: this.port.getDimensionId(),
    };
    saveAnchor(this.parts.store, this.parts.grimoire.anchor);
  }
  toAnchor(): boolean {
    const a = this.parts.grimoire.anchor;
    if (!a || this.parts.book.readOnly) return false;
    return this.port.teleportPlayer({ x: a.x, y: a.y, z: a.z }, a.dimensionId);
  }
  private memoryKey(key: string): string {
    return `ars_magna:mem:${this.parts.spec.chamberCode}:${key}`;
  }
  recall(key: string): string | number | null {
    const v = this.parts.store.get(this.memoryKey(key));
    return typeof v === 'string' || typeof v === 'number' ? v : null;
  }
  store(key: string, value: string | number | null): void {
    this.act(() => this.parts.store.set(this.memoryKey(key), value ?? undefined));
  }

  // ── Time ─────────────────────────────────────────────────────────────────

  private span(seconds: number): number {
    return Math.max(10, Math.round(seconds * 20));
  }
  when(
    event: ArcanaEvent,
    seconds: number,
    act: (ev: Ev) => void,
    uses = Number.POSITIVE_INFINITY,
  ): void {
    if (this.live.over || this.live.wards.length >= MAX_WARDS_PER_CAST) return;
    const until = this.port.getCurrentTick() + this.span(seconds * this.parts.mods.durationMult);
    this.live.wards.push({ event, until, act, uses });
  }
  after(seconds: number, act: () => void): void {
    this.every(seconds, 1, act);
  }
  every(seconds: number, times: number, act: (beat: number) => unknown): void {
    if (this.live.over || this.live.timers.length >= MAX_TIMERS_PER_CAST) return;
    const period = this.span(seconds);
    const next = this.port.getCurrentTick() + period;
    this.live.timers.push({ next, period, left: Math.max(1, Math.round(times)), beat: 0, act });
  }
  zone(at: Vec, radius: number, seconds: number, rules: ZoneRules): void {
    let before = new Map<string, Being>();
    this.every(1, seconds, (beat) => {
      const inside = this.beings(radius, at).filter((e) => !e.isItem);
      const current = new Map(inside.map((e) => [e.id, e]));
      for (const e of inside) if (!before.has(e.id)) rules.enter?.(e);
      for (const [id, e] of before) if (!current.has(id)) rules.leave?.(this.now(e) ?? e);
      before = current;
      rules.stay?.(inside, beat);
      if (beat % 3 === 0) this.circle('star', at, Math.min(radius, 8));
    });
  }
  last(act: () => void): void {
    this.live.endings.push(act);
  }
  end(): void {
    this.parts.book.finish(this.live, (act) => this.port.defer(act));
  }
  fail(message: string): void {
    this.tally.failed = true;
    this.tally.notes.push(message);
    const hadSideEffects = this.tally.entities > 0 || this.tally.blocks > 0;
    this.end();
    if (this.running && !hadSideEffects) {
      this.addMana(this.parts.manaSpent);
      this.parts.arcane.cooldowns.delete(this.parts.spec.id);
    }
  }

  // ── Signs ────────────────────────────────────────────────────────────────

  say(message: string): void {
    const said = legible(message);
    if (this.running) this.tally.notes.push(said);
    else this.act(() => this.port.setActionBar(`§b[${this.parts.spec.chamberCode}] §f${said}`));
  }
  tell(message: string): void {
    this.port.sendMessage(`§b[${this.parts.spec.chamberCode}] §f${legible(message)}`);
  }
  sound(id: string, pitch = 1): void {
    this.act(() => this.port.playSound(id, pitch, 0.7));
  }
  spark(kind: SparkKind, at: Maybe<Vec>): void {
    this.refill();
    if (!at || this.sparksLeft <= 0) return;
    this.sparksLeft -= 1;
    this.act(() => this.port.spark(kind, at));
  }
  beam(kind: SparkKind, from: Maybe<Vec>, to: Maybe<Vec>): void {
    if (!from || !to) return;
    const steps = Math.max(2, Math.min(6, Math.ceil(dist(from, to) / 2)));
    for (let i = 0; i <= steps; i += 1) {
      const t = i / steps;
      this.spark(kind, {
        x: from.x + (to.x - from.x) * t,
        y: from.y + (to.y - from.y) * t + 1,
        z: from.z + (to.z - from.z) * t,
      });
    }
  }
  circle(kind: SparkKind, at: Vec, radius: number): void {
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      this.spark(kind, plus(at, Math.cos(a) * radius, 0.3, Math.sin(a) * radius));
    }
  }
}

function full(type: string): string {
  return type.includes(':') ? type : `minecraft:${type}`;
}

const SMELTED: Readonly<Record<string, string>> = {
  'minecraft:iron_ore': 'minecraft:iron_ingot',
  'minecraft:deepslate_iron_ore': 'minecraft:iron_ingot',
  'minecraft:gold_ore': 'minecraft:gold_ingot',
  'minecraft:deepslate_gold_ore': 'minecraft:gold_ingot',
  'minecraft:copper_ore': 'minecraft:copper_ingot',
  'minecraft:deepslate_copper_ore': 'minecraft:copper_ingot',
  'minecraft:ancient_debris': 'minecraft:netherite_scrap',
  'minecraft:cobblestone': 'minecraft:stone',
  'minecraft:stone': 'minecraft:stone',
  'minecraft:sand': 'minecraft:glass',
  'minecraft:red_sand': 'minecraft:glass',
  'minecraft:clay': 'minecraft:hardened_clay',
};
function smeltedForm(typeId: string): string | null {
  if (inGroup(typeId, 'log')) return 'minecraft:charcoal';
  return SMELTED[typeId] ?? null;
}
