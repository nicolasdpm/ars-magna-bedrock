import type { ActiveEffect, Being, HeldItem, SparkKind, Vec } from '../../domain/arcana.js';
import type { ItemSnapshot, WorldActionPort } from '../worldTables.js';

export type EquipSlot = 'hand' | 'off' | 'head' | 'chest' | 'legs' | 'feet';

/** What the spells need from the game beyond the basic world port. */
export interface ArcanaPort extends WorldActionPort {
  snapshot(entityId: string): Being | null;
  beingsNear(center: Vec, radius: number): readonly Being[];
  aimedBeing(maxDistance: number): Being | null;
  findBlocks(center: Vec, radius: number, typeIds: readonly string[], max: number): Vec[];
  lightAt(at: Vec): number;
  skyLightAt(at: Vec): number;
  moonPhase(): number;
  dayNumber(): number;
  currentWeather(): 'Clear' | 'Rain' | 'Thunder';
  blockState(at: Vec, name: string): string | number | boolean | undefined;
  setBlockState(at: Vec, name: string, value: string | number | boolean): boolean;
  containerItems(at: Vec): readonly ItemSnapshot[];
  /** Positive: player to container. Negative: container to player. Returns how many moved. */
  transfer(at: Vec, typeId: string, amount: number): number;
  effectsOf(entityId: string): readonly ActiveEffect[];
  applyEffect(entityId: string, effect: string, ticks: number, amplifier: number): void;
  removeEffect(entityId: string, effect: string): boolean;
  setHealth(entityId: string, value: number): void;
  extinguish(entityId: string): void;
  knock(entityId: string, velocity: Vec): void;
  clearVelocity(entityId: string): void;
  lookAt(entityId: string, at: Vec): void;
  provoke(entityId: string, byId: string): void;
  tame(entityId: string): boolean;
  growUp(entityId: string): void;
  /** Fires the vanilla cure of a zombie villager. */
  cureVillager(entityId: string): boolean;
  nameFor(entityId: string, name: string, ticks: number): void;
  launch(typeId: string, from: Vec, velocity: Vec): void;
  spawnXp(at: Vec, amount: number): void;
  removeItemEntity(entityId: string): boolean;
  countItem(typeId: string): number;
  takeItem(typeId: string, amount: number): boolean;
  giveItem(typeId: string, amount: number): void;
  held(slot: EquipSlot): HeldItem | null;
  /** Positive repairs, negative wears out. */
  mendSlot(slot: EquipSlot, amount: number): boolean;
  hunger(): number;
  addHunger(amount: number): void;
  level(): number;
  addXp(amount: number): void;
  spark(kind: SparkKind, at: Vec): void;
  /** Runs after the current event, when the world can be changed again. */
  defer(act: () => void): void;
}
