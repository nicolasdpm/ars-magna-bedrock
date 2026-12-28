import type { MolangPresetId } from '../src/domain/types.js';
import type { PropertyStore } from '../src/persistence/grimoireStorage.js';
import type { ParticleVariables } from '../src/runtime/particleBridge.js';
import {
  type BlockSnapshot,
  distanceVec3,
  type EntitySnapshot,
  FURNACE_BLOCK_IDS,
  FURNACE_SMELT_RECIPES,
  type FurnaceAccelerationResult,
  type ItemSnapshot,
  isProtectedBlock,
  type RefractionZoneRequest,
  type Vec3,
  type WorldActionPort,
} from '../src/runtime/worldTables.js';

export class InMemoryPropertyStore implements PropertyStore {
  private readonly data = new Map<string, string | number | boolean>();

  get(key: string): string | number | boolean | undefined {
    return this.data.get(key);
  }

  set(key: string, value: string | number | boolean | undefined): void {
    if (value === undefined) {
      this.data.delete(key);
    } else {
      this.data.set(key, value);
    }
  }
}

export interface SpawnedParticleRecord {
  readonly presetId: MolangPresetId;
  readonly location: Vec3;
  readonly vars: ParticleVariables;
}

export interface FurnaceState {
  input: ItemSnapshot | null;
  output: ItemSnapshot | null;
}

export class MockWorldPort implements WorldActionPort {
  currentTick = 100;
  playerLocation: Vec3 = { x: 0, y: 64, z: 0 };
  viewDirection: Vec3 = { x: 0, y: 0, z: 1 };
  dimensionId = 'minecraft:overworld';
  sneaking = false;
  operator = true;
  playerHp = 14;
  playerHunger = 12;
  weather: 'Clear' | 'Rain' | 'Thunder' = 'Rain';
  timeOfDay = 6000;
  itemDamage = 40;
  offhandItem: ItemSnapshot | null = null;
  furnaces = new Map<string, FurnaceState>();
  blocks = new Map<string, BlockSnapshot>();
  entities: EntitySnapshot[] = [];
  spawnedParticles: SpawnedParticleRecord[] = [];
  actionBars: string[] = [];
  titles: string[] = [];
  subtitles: string[] = [];
  messages: string[] = [];
  sounds: Array<{ id: string; pitch: number }> = [];
  refractionZones: RefractionZoneRequest[] = [];
  tempBlocks: Array<{
    location: Vec3;
    previousTypeId: string;
    expectedTypeId: string;
    ttlTicks: number;
  }> = [];
  protectedBlockMutations = 0;
  lightningCount = 0;
  summonedAllies = 0;
  shearedCount = 0;
  pulsedBlocks: string[] = [];
  damagedEntities: string[] = [];
  damageAmounts: Array<{ id: string; amount: number }> = [];
  dropsSpawned: string[] = [];
  teleportedEntities: string[] = [];
  playerEffects: string[] = [];
  private allyCounter = 0;

  constructor() {
    this.seedDefaultWorld();
  }

  private blockKey(loc: Vec3): string {
    return `${Math.floor(loc.x)},${Math.floor(loc.y)},${Math.floor(loc.z)}`;
  }

  seedDefaultWorld(): void {
    this.blocks.clear();
    this.furnaces.clear();
    this.setSeedBlock({ x: 0, y: 66, z: 0 }, 'minecraft:air');
    this.setSeedBlock({ x: 0, y: 63, z: 0 }, 'minecraft:air');
    this.setSeedBlock({ x: 1, y: 63, z: 0 }, 'minecraft:water');
    this.setSeedBlock({ x: 2, y: 63, z: 0 }, 'minecraft:lava');
    this.setSeedBlock({ x: 0, y: 64, z: 4 }, 'minecraft:cobblestone');
    this.setSeedBlock({ x: 1, y: 64, z: 4 }, 'minecraft:iron_ore');
    this.setSeedBlock({ x: 2, y: 64, z: 4 }, 'minecraft:sand');
    this.setSeedBlock({ x: 0, y: 64, z: 5 }, 'minecraft:wheat', 2);
    this.setSeedBlock({ x: -1, y: 64, z: 4 }, 'minecraft:bedrock');
    this.setSeedBlock({ x: -2, y: 64, z: 4 }, 'minecraft:chest');
    this.setSeedBlock({ x: 3, y: 64, z: 3 }, 'minecraft:diamond_ore');
    this.setSeedBlock({ x: 0, y: 64, z: 6 }, 'minecraft:stone');

    this.entities = [
      {
        id: 'ent_zombie_1',
        typeId: 'minecraft:zombie',
        location: { x: 0, y: 64, z: 5 },
        isPlayer: false,
        isHostile: true,
        isUndead: true,
        isItem: false,
        health: { current: 20, max: 20 },
        typeFamilies: ['monster', 'undead', 'zombie'],
      },
      {
        id: 'ent_creeper_1',
        typeId: 'minecraft:creeper',
        location: { x: 1.5, y: 64, z: 5.5 },
        isPlayer: false,
        isHostile: true,
        isUndead: false,
        isItem: false,
        health: { current: 20, max: 20 },
        typeFamilies: ['monster', 'creeper'],
      },
      {
        id: 'ent_item_1',
        typeId: 'minecraft:item',
        location: { x: 2, y: 64, z: 4.5 },
        isPlayer: false,
        isHostile: false,
        isUndead: false,
        isItem: true,
        typeFamilies: ['item'],
      },
      {
        id: 'ent_wolf_1',
        typeId: 'minecraft:wolf',
        location: { x: -1, y: 64, z: 2 },
        isPlayer: false,
        isHostile: false,
        isUndead: false,
        isItem: false,
        health: { current: 16, max: 20 },
        typeFamilies: ['wolf', 'mob'],
      },
    ];
  }

  setSeedBlock(loc: Vec3, typeId: string, growth?: number): void {
    const base: Omit<BlockSnapshot, 'growth'> = {
      typeId,
      location: { x: Math.floor(loc.x), y: Math.floor(loc.y), z: Math.floor(loc.z) },
    };
    this.blocks.set(this.blockKey(loc), growth !== undefined ? { ...base, growth } : base);
  }

  seedFurnace(loc: Vec3, input: ItemSnapshot, output: ItemSnapshot | null = null): void {
    this.setSeedBlock(loc, 'minecraft:furnace');
    this.furnaces.set(this.blockKey(loc), { input, output });
  }

  getPlayerId(): string {
    return 'player_mock_1';
  }
  getPlayerName(): string {
    return 'Raimundus';
  }
  getDimensionId(): string {
    return this.dimensionId;
  }
  getPlayerLocation(): Vec3 {
    return this.playerLocation;
  }
  getPlayerViewDirection(): Vec3 {
    return this.viewDirection;
  }
  getCurrentTick(): number {
    return this.currentTick;
  }
  isSneaking(): boolean {
    return this.sneaking;
  }
  isOperator(): boolean {
    return this.operator;
  }
  setActionBar(message: string): void {
    this.actionBars.push(message);
  }
  setTitle(rawTitle: string, rawSubtitle?: string): void {
    this.titles.push(rawTitle);
    this.subtitles.push(rawSubtitle ?? '');
  }
  sendMessage(message: string): void {
    this.messages.push(message);
  }
  playSound(soundId: string, pitch: number): void {
    this.sounds.push({ id: soundId, pitch });
  }
  spawnParticle(presetId: MolangPresetId, location: Vec3, vars: ParticleVariables): void {
    this.spawnedParticles.push({ presetId, location, vars });
  }
  raycastBlock(maxDistance: number): BlockSnapshot | null {
    if (maxDistance < 1) return null;
    return this.blocks.get('0,64,4') ?? null;
  }
  raycastEntity(maxDistance: number): EntitySnapshot | null {
    if (maxDistance < 1) return null;
    return this.entities[0] ?? null;
  }
  getBlock(location: Vec3): BlockSnapshot | null {
    return this.blocks.get(this.blockKey(location)) ?? null;
  }
  setBlockType(location: Vec3, typeId: string): boolean {
    const existing = this.blocks.get(this.blockKey(location));
    if (existing && isProtectedBlock(existing.typeId)) {
      this.protectedBlockMutations += 1;
      return false;
    }
    this.setSeedBlock(location, typeId);
    return true;
  }
  setBlockGrowth(location: Vec3, cropTypeId: string, growth: number): boolean {
    const existing = this.blocks.get(this.blockKey(location));
    if (!existing || existing.typeId !== cropTypeId) return false;
    this.setSeedBlock(location, cropTypeId, growth);
    return true;
  }
  breakBlockWithDrop(location: Vec3, smeltedItemId: string | null): boolean {
    const existing = this.blocks.get(this.blockKey(location));
    if (!existing || existing.typeId === 'minecraft:air') return false;
    if (isProtectedBlock(existing.typeId)) {
      this.protectedBlockMutations += 1;
      return false;
    }
    this.dropsSpawned.push(smeltedItemId ?? existing.typeId);
    this.setSeedBlock(location, 'minecraft:air');
    return true;
  }
  spawnItemDrop(typeId: string, _location: Vec3): boolean {
    this.dropsSpawned.push(typeId);
    return true;
  }
  getEntitiesInRadius(center: Vec3, radius: number): readonly EntitySnapshot[] {
    return this.entities.filter((e) => distanceVec3(e.location, center) <= radius);
  }
  damageEntity(entityId: string, amount: number): boolean {
    this.damagedEntities.push(entityId);
    this.damageAmounts.push({ id: entityId, amount });
    return true;
  }
  healPlayer(amount: number): boolean {
    this.playerHp = Math.min(20, this.playerHp + amount);
    return true;
  }
  healEntity(): boolean {
    return true;
  }
  restorePlayerHunger(amount: number): boolean {
    this.playerHunger = Math.min(20, this.playerHunger + amount);
    return true;
  }
  clearNegativePlayerEffects(): number {
    return 1;
  }
  addPlayerEffect(effectId: string): boolean {
    this.playerEffects.push(effectId);
    return true;
  }
  addEntityEffect(): boolean {
    return true;
  }
  igniteEntity(): boolean {
    return true;
  }
  applyEntityImpulse(): boolean {
    return true;
  }
  applyPlayerKnockback(): boolean {
    return true;
  }
  teleportEntity(entityId: string): boolean {
    this.teleportedEntities.push(entityId);
    return true;
  }
  teleportPlayer(location: Vec3): boolean {
    this.playerLocation = location;
    return true;
  }
  spawnLightning(): boolean {
    this.lightningCount += 1;
    return true;
  }
  summonTemporaryAlly(): string | null {
    this.summonedAllies += 1;
    this.allyCounter += 1;
    return `ally_${this.allyCounter}`;
  }
  setWeather(weather: 'Clear' | 'Rain' | 'Thunder'): boolean {
    this.weather = weather;
    return true;
  }
  shiftTimeOfDay(deltaTicks: number): boolean {
    return this.setTimeOfDay(this.timeOfDay + deltaTicks);
  }
  setTimeOfDay(timeOfDayTicks: number): boolean {
    this.timeOfDay = ((timeOfDayTicks % 24000) + 24000) % 24000;
    return true;
  }
  getTimeOfDay(): number {
    return this.timeOfDay;
  }
  repairEquippedItem(amount: number): boolean {
    const before = this.itemDamage;
    this.itemDamage = Math.max(0, this.itemDamage - amount);
    return this.itemDamage < before;
  }
  getPlayerEffectsSummary(): readonly string[] {
    return this.playerEffects;
  }
  getOffhandItem(): ItemSnapshot | null {
    return this.offhandItem;
  }
  consumeOffhandItem(amount: number): boolean {
    if (!this.offhandItem || this.offhandItem.amount < amount) return false;
    this.offhandItem =
      this.offhandItem.amount === amount
        ? null
        : { typeId: this.offhandItem.typeId, amount: this.offhandItem.amount - amount };
    return true;
  }
  replaceOffhandItem(newTypeId: string, amount: number): boolean {
    this.offhandItem = { typeId: newTypeId, amount };
    return true;
  }
  accelerateFurnace(location: Vec3, maxItems: number): FurnaceAccelerationResult {
    const key = this.blockKey(location);
    const block = this.blocks.get(key);
    if (!block || !FURNACE_BLOCK_IDS.has(block.typeId)) return { smelted: 0, outputId: null };
    const state = this.furnaces.get(key);
    if (!state?.input) return { smelted: 0, outputId: null };
    const outputId = FURNACE_SMELT_RECIPES[state.input.typeId];
    if (!outputId) return { smelted: 0, outputId: null };
    if (state.output && state.output.typeId !== outputId) return { smelted: 0, outputId: null };
    const count = Math.min(maxItems, state.input.amount, 64 - (state.output?.amount ?? 0));
    if (count <= 0) return { smelted: 0, outputId: null };
    state.output = { typeId: outputId, amount: (state.output?.amount ?? 0) + count };
    state.input =
      state.input.amount <= count
        ? null
        : { typeId: state.input.typeId, amount: state.input.amount - count };
    return { smelted: count, outputId };
  }
  shearSheepEntity(entityId: string): boolean {
    const target = this.entities.find((e) => e.id === entityId);
    if (target?.typeId !== 'minecraft:sheep') return false;
    this.shearedCount += 1;
    this.dropsSpawned.push('minecraft:white_wool');
    return true;
  }
  triggerBlockPulse(location: Vec3): boolean {
    const key = this.blockKey(location);
    if (!this.blocks.has(key)) return false;
    this.pulsedBlocks.push(key);
    return true;
  }
  enqueueBlockWork(tasks: readonly (() => void)[]): void {
    for (const task of tasks) {
      task();
    }
  }
  registerRefractionZone(zone: RefractionZoneRequest): void {
    this.refractionZones.push(zone);
  }
  registerTempBlock(
    location: Vec3,
    previousTypeId: string,
    expectedTypeId: string,
    ttlTicks: number,
  ): void {
    this.tempBlocks.push({ location, previousTypeId, expectedTypeId, ttlTicks });
  }
}
