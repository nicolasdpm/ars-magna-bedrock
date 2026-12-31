import {
  type Block,
  BlockComponentTypes,
  type BlockInventoryComponent,
  BlockPermutation,
  BlockTypes,
  BlockVolume,
  CommandPermissionLevel,
  type Entity,
  type EntityColorComponent,
  EntityComponentTypes,
  EntityDamageCause,
  type EntityEquippableComponent,
  type EntityHealthComponent,
  type EntityHungerComponent,
  type EntityInventoryComponent,
  type EntityItemComponent,
  type EntityProjectileComponent,
  type EntityTameableComponent,
  type EntityTypeFamilyComponent,
  EquipmentSlot,
  ItemComponentTypes,
  type ItemDurabilityComponent,
  ItemStack,
  LocationInUnloadedChunkError,
  MolangVariableMap,
  type Player,
  PlayerPermissionLevel,
  system,
  WeatherType,
  world,
} from '@minecraft/server';
import type { ActiveEffect, Being, HeldItem, SparkKind, Vec } from '../domain/arcana.js';
import type { MolangPresetId } from '../domain/types.js';
import type { PropertyStore } from '../persistence/grimoireStorage.js';
import {
  loadTempBlocks,
  saveTempBlocks,
  type TempBlockRecord,
} from '../persistence/tempBlockStorage.js';
import type { ArcanaPort, EquipSlot } from './arcana/arcanaPort.js';
import type { ParticleVariables } from './particleBridge.js';
import {
  BLAST_FURNACE_SMELT_RECIPES,
  type BlockSnapshot,
  CROP_MAX_GROWTH,
  type EntitySnapshot,
  FURNACE_BLOCK_IDS,
  FURNACE_SMELT_RECIPES,
  type FurnaceAccelerationResult,
  HOSTILE_FAMILIES,
  type ItemSnapshot,
  isProtectedBlock,
  NATURAL_LEAF_IDS,
  NEGATIVE_EFFECT_IDS,
  RAW_DROP_MAP,
  SHEEP_COLOR_TO_WOOL,
  SMOKER_SMELT_RECIPES,
  UNDEAD_FAMILIES,
  type Vec3,
} from './worldTables.js';

export const MAX_TEMP_ALLIES = 12;
export const MAX_TEMP_BLOCKS = 320;
export const MAX_DORMANT_BLOCKS = 704;
export const DORMANT_CHECKS_PER_PASS = 16;
export const RELOAD_GRACE_TICKS = 200; // 10s, so nobody logs in onto a platform that vanishes at once
/** Saved with the entity itself, so a leftover ally is recognized whenever its chunk loads again. */
export const TEMP_ALLY_TAG = 'ars_magna_temp_ally';
const TEMP_ALLY_NAME_PREFIX = '§eSentinela · ';
const ALL_EQUIP_SLOTS: readonly EquipmentSlot[] = [
  EquipmentSlot.Head,
  EquipmentSlot.Chest,
  EquipmentSlot.Legs,
  EquipmentSlot.Feet,
  EquipmentSlot.Mainhand,
  EquipmentSlot.Offhand,
];
const VANILLA_DIMENSION_IDS = [
  'minecraft:overworld',
  'minecraft:nether',
  'minecraft:the_end',
] as const;

function logBridgeWarning(op: string, error: unknown): void {
  const detail = error instanceof Error ? error.message : String(error);
  console.warn(`[ArsMagna:${op}] ${detail}`);
}

interface TrackedAlly {
  readonly entityId: string;
  readonly expiresAtTick: number;
}

interface TrackedTempBlock extends TempBlockRecord {
  readonly expiresAtTick: number;
}

/**
 * Amortizes bulk block operations via system.runJob with <= 8 operations per tick
 * to safeguard the 20 TPS (50ms) frame budget.
 */
export function scheduleAmortizedWork(tasks: readonly (() => void)[], opsPerTick = 8): void {
  if (tasks.length === 0) return;
  const safeOps = Math.max(1, Math.min(8, Math.floor(opsPerTick)));
  system.runJob(
    (function* () {
      let count = 0;
      for (const task of tasks) {
        try {
          task();
        } catch (err) {
          logBridgeWarning('runJobTask', err);
        }
        count += 1;
        if (count >= safeOps) {
          count = 0;
          yield;
        }
      }
    })(),
  );
}

export class WorldRuntimeScheduler {
  readonly trackedAllies: TrackedAlly[] = [];
  readonly trackedBlocks: TrackedTempBlock[] = [];
  /** Overdue blocks whose chunk is not loaded: they wait here, however long it takes. */
  readonly dormantBlocks: TempBlockRecord[] = [];
  private dormantReadyTick = 0;
  private savePending = false;
  /** The API has no getter for the weather, so main.ts keeps this up to date. */
  weather: 'Clear' | 'Rain' | 'Thunder' = 'Clear';
  /** True while a spell itself wounds or adds an effect, so that it does not answer itself. */
  quiet = false;

  constructor(private readonly store: PropertyStore = createWorldPropertyStore()) {}

  /** Picks up what the previous session left behind. Call once, on worldLoad. */
  resumeFromPreviousSession(currentTick: number): void {
    const maxReload = MAX_DORMANT_BLOCKS + MAX_TEMP_BLOCKS;
    this.dormantBlocks.push(...loadTempBlocks(this.store).slice(-maxReload));
    this.dormantReadyTick = currentTick + RELOAD_GRACE_TICKS;
    for (const dimensionId of VANILLA_DIMENSION_IDS) {
      try {
        const leftovers = world.getDimension(dimensionId).getEntities({ tags: [TEMP_ALLY_TAG] });
        for (const entity of leftovers) this.reclaimAlly(entity);
      } catch (err) {
        logBridgeWarning('sweepTempAllies', err);
      }
    }
  }

  /** Never delete a mob that a player tamed or custom-renamed; drop gear placed on an armor stand. */
  private safelyRemoveTempAlly(entity: Entity): void {
    const isTamed =
      entity.hasComponent(EntityComponentTypes.IsTamed) ||
      (entity.getComponent(EntityComponentTypes.Tameable) as EntityTameableComponent | undefined)
        ?.isTamed === true;
    const isRenamed =
      entity.nameTag.length > 0 && !entity.nameTag.startsWith(TEMP_ALLY_NAME_PREFIX);
    if (isTamed || isRenamed) {
      try {
        entity.removeTag(TEMP_ALLY_TAG);
      } catch (err) {
        logBridgeWarning('preserveTempAlly', err);
      }
      return;
    }
    if (entity.typeId === 'minecraft:armor_stand') {
      try {
        const eq = entity.getComponent(EntityComponentTypes.Equippable) as
          | EntityEquippableComponent
          | undefined;
        if (eq) {
          for (const slot of ALL_EQUIP_SLOTS) {
            const stack = eq.getEquipment(slot);
            if (!stack) continue;
            entity.dimension.spawnItem(stack, entity.location);
            eq.setEquipment(slot, undefined);
          }
        }
      } catch (err) {
        logBridgeWarning('dropTempArmorStandGear', err);
      }
    }
    entity.remove();
  }

  /** Removes a temporary ally that outlived its spell (its chunk or the world was closed). */
  reclaimAlly(entity: Entity): void {
    try {
      if (!entity.isValid || !entity.hasTag(TEMP_ALLY_TAG)) return;
      if (this.trackedAllies.some((a) => a.entityId === entity.id)) return;
      this.safelyRemoveTempAlly(entity);
    } catch (err) {
      logBridgeWarning('reclaimAlly', err);
    }
  }

  /** Coalesces every change of the same tick into one DynamicProperty write. */
  private scheduleSave(): void {
    if (this.savePending) return;
    this.savePending = true;
    system.run(() => {
      this.savePending = false;
      try {
        saveTempBlocks(this.store, [...this.dormantBlocks, ...this.trackedBlocks]);
      } catch (err) {
        logBridgeWarning('saveTempBlocks', err);
      }
    });
  }

  trackAlly(entity: Entity, expiresAtTick: number): void {
    entity.addTag(TEMP_ALLY_TAG);
    if (this.trackedAllies.length >= MAX_TEMP_ALLIES) {
      const oldest = this.trackedAllies.shift();
      if (oldest) this.removeAlly(oldest);
    }
    this.trackedAllies.push({ entityId: entity.id, expiresAtTick });
  }

  /** An ally in an unloaded chunk is out of reach now; reclaimAlly gets it when the chunk loads. */
  private removeAlly(ally: TrackedAlly): void {
    try {
      const entity = world.getEntity(ally.entityId);
      if (entity?.isValid) this.safelyRemoveTempAlly(entity);
    } catch (err) {
      logBridgeWarning('removeTempAlly', err);
    }
  }

  trackBlock(
    dimensionId: string,
    location: Vec3,
    previousTypeId: string,
    expectedTypeId: string,
    expiresAtTick: number,
  ): void {
    const key = `${dimensionId}:${location.x},${location.y},${location.z}`;
    const i = this.trackedBlocks.findIndex(
      (b) => `${b.dimensionId}:${b.location.x},${b.location.y},${b.location.z}` === key,
    );
    const old = this.trackedBlocks[i];
    if (old) {
      // Placed again over our own temporary block: it still goes back to what was there first.
      const ours = previousTypeId === old.expectedTypeId;
      this.trackedBlocks[i] = {
        ...old,
        previousTypeId: ours ? old.previousTypeId : previousTypeId,
        expectedTypeId,
        expiresAtTick,
      };
      this.scheduleSave();
      return;
    }
    if (this.trackedBlocks.length >= MAX_TEMP_BLOCKS) {
      const oldest = this.trackedBlocks.shift();
      if (oldest) this.restoreOrPostpone(oldest);
    }
    this.trackedBlocks.push({
      dimensionId,
      location,
      previousTypeId,
      expectedTypeId,
      expiresAtTick,
    });
    this.scheduleSave();
  }

  private restoreOrPostpone(entry: TempBlockRecord): void {
    if (!this.restoreBlock(entry)) {
      if (this.dormantBlocks.length >= MAX_DORMANT_BLOCKS) {
        this.dormantBlocks.shift();
        logBridgeWarning('dropTempBlock', `More than ${MAX_DORMANT_BLOCKS} unloaded blocks`);
      }
      this.dormantBlocks.push({
        dimensionId: entry.dimensionId,
        location: entry.location,
        previousTypeId: entry.previousTypeId,
        expectedTypeId: entry.expectedTypeId,
      });
    }
    this.scheduleSave();
  }

  /** Returns false only when the chunk is unloaded, that is, when it is worth trying again. */
  private restoreBlock(entry: TempBlockRecord): boolean {
    try {
      const dim = world.getDimension(entry.dimensionId);
      const block = dim.getBlock(entry.location);
      if (!block) return false;
      // Only restore if the block is still the temporary block we placed (never overwrite player builds).
      // No isProtectedBlock check here: light_block_15 is protected from spells, but this one is ours.
      if (block.typeId === entry.expectedTypeId) {
        putBlock(block, entry.previousTypeId);
      }
      return true;
    } catch (err) {
      if (err instanceof LocationInUnloadedChunkError) return false;
      logBridgeWarning('restoreBlock', err);
      return true;
    }
  }

  tick(currentTick: number): void {
    for (let i = this.trackedAllies.length - 1; i >= 0; i -= 1) {
      const entry = this.trackedAllies[i];
      if (!entry || currentTick < entry.expiresAtTick) continue;
      this.trackedAllies.splice(i, 1);
      this.removeAlly(entry);
    }

    for (let i = this.trackedBlocks.length - 1; i >= 0; i -= 1) {
      const entry = this.trackedBlocks[i];
      if (!entry || currentTick < entry.expiresAtTick) continue;
      this.trackedBlocks.splice(i, 1);
      this.restoreOrPostpone(entry);
    }

    if (currentTick >= this.dormantReadyTick) this.checkDormantBlocks();
  }

  /** Round-robin over a few dormant blocks per pass, to stay within the 20 TPS budget. */
  private checkDormantBlocks(): void {
    const checks = Math.min(DORMANT_CHECKS_PER_PASS, this.dormantBlocks.length);
    for (let i = 0; i < checks; i += 1) {
      const entry = this.dormantBlocks.shift();
      if (!entry) return;
      if (this.restoreBlock(entry)) {
        this.scheduleSave();
      } else {
        this.dormantBlocks.push(entry);
      }
    }
  }
}

/** Leaves placed by a spell are marked as placed by hand; otherwise they would wither away. */
function putBlock(block: Block, typeId: string): void {
  if (typeId.endsWith('_leaves') || typeId.endsWith('_leaves_flowered')) {
    block.setPermutation(BlockPermutation.resolve(typeId, { persistent_bit: true }));
  } else block.setType(typeId);
}

export function toMolangVariableMap(vars: ParticleVariables): MolangVariableMap {
  const map = new MolangVariableMap();
  map.setFloat('variable.custom_color', vars.custom_color);
  map.setFloat('variable.r', vars.r);
  map.setFloat('variable.g', vars.g);
  map.setFloat('variable.b', vars.b);
  map.setFloat('variable.r2', vars.r2);
  map.setFloat('variable.g2', vars.g2);
  map.setFloat('variable.b2', vars.b2);
  map.setFloat('variable.radius', vars.radius);
  map.setFloat('variable.spin', vars.spin);
  map.setFloat('variable.arms', vars.arms);
  map.setFloat('variable.range', vars.range);
  map.setFloat('variable.dir_x', vars.dir_x);
  map.setFloat('variable.dir_y', vars.dir_y);
  map.setFloat('variable.dir_z', vars.dir_z);
  map.setFloat('variable.height', vars.height);
  map.setFloat('variable.glyph_u', vars.glyph_u);
  map.setFloat('variable.glyph_v', vars.glyph_v);
  return map;
}

export function createPlayerPropertyStore(player: Player): PropertyStore {
  return {
    get(key: string): string | number | boolean | undefined {
      const val = player.getDynamicProperty(key);
      if (
        typeof val === 'string' ||
        typeof val === 'number' ||
        typeof val === 'boolean' ||
        val === undefined
      ) {
        return val;
      }
      return undefined;
    },
    set(key: string, value: string | number | boolean | undefined): void {
      if (!player.isValid) return;
      player.setDynamicProperty(key, value);
    },
  };
}

export function createWorldPropertyStore(): PropertyStore {
  return {
    get(key: string): string | number | boolean | undefined {
      const val = world.getDynamicProperty(key);
      if (
        typeof val === 'string' ||
        typeof val === 'number' ||
        typeof val === 'boolean' ||
        val === undefined
      ) {
        return val;
      }
      return undefined;
    },
    set(key: string, value: string | number | boolean | undefined): void {
      world.setDynamicProperty(key, value);
    },
  };
}

export function snapshotBeing(entity: Entity): Being {
  const base = snapshotEntity(entity);
  const stack = base.isItem
    ? (entity.getComponent(EntityComponentTypes.Item) as EntityItemComponent | undefined)?.itemStack
    : undefined;
  const tamed =
    entity.hasComponent(EntityComponentTypes.IsTamed) ||
    (entity.getComponent(EntityComponentTypes.Tameable) as EntityTameableComponent | undefined)
      ?.isTamed === true;
  return {
    ...base,
    isBaby: entity.hasComponent(EntityComponentTypes.IsBaby),
    isTamed: tamed,
    onFire: entity.hasComponent(EntityComponentTypes.OnFire),
    onGround: entity.isOnGround,
    inWater: entity.isInWater,
    sneaking: entity.isSneaking,
    ...(stack ? { item: { typeId: stack.typeId, amount: stack.amount } } : {}),
  };
}

function snapshotEntity(entity: Entity): EntitySnapshot {
  let typeFamilies: string[] = [];
  try {
    const fam = entity.getComponent(EntityComponentTypes.TypeFamily) as
      | EntityTypeFamilyComponent
      | undefined;
    if (fam) {
      typeFamilies = fam.getTypeFamilies();
    }
  } catch (err) {
    logBridgeWarning('snapshotEntity.typeFamily', err);
    typeFamilies = [];
  }

  let health: { readonly current: number; readonly max: number } | undefined;
  try {
    const hp = entity.getComponent(EntityComponentTypes.Health) as
      | EntityHealthComponent
      | undefined;
    if (hp) {
      health = { current: Math.round(hp.currentValue), max: Math.round(hp.effectiveMax) };
    }
  } catch (err) {
    logBridgeWarning('snapshotEntity.health', err);
    health = undefined;
  }

  const base: Omit<EntitySnapshot, 'health'> = {
    id: entity.id,
    typeId: entity.typeId,
    location: { x: entity.location.x, y: entity.location.y, z: entity.location.z },
    isPlayer: entity.typeId === 'minecraft:player',
    isHostile: typeFamilies.some((f) => HOSTILE_FAMILIES.has(f)),
    isUndead: typeFamilies.some((f) => UNDEAD_FAMILIES.has(f)),
    isItem: entity.typeId === 'minecraft:item',
    typeFamilies,
  };
  return health !== undefined ? { ...base, health } : base;
}

function readLeafPersistent(
  typeId: string,
  getState: (name: string) => unknown,
): boolean | undefined {
  if (!NATURAL_LEAF_IDS.has(typeId)) return undefined;
  const val = getState('persistent_bit');
  return typeof val === 'boolean' ? val : undefined;
}

function readCropStage(typeId: string, getState: (name: string) => unknown): number | undefined {
  const cropSpec = CROP_MAX_GROWTH[typeId];
  const stateName = cropSpec?.state ?? 'growth';
  const val = getState(stateName);
  return typeof val === 'number' ? val : undefined;
}

export class MinecraftWorldPort implements ArcanaPort {
  private readonly entityCache = new Map<string, Entity>();

  constructor(
    private readonly player: Player,
    private readonly scheduler: WorldRuntimeScheduler,
  ) {}

  getPlayerId(): string {
    return this.player.id;
  }

  getDimensionId(): string {
    return this.player.dimension.id;
  }

  getPlayerLocation(): Vec3 {
    const loc = this.player.location;
    return { x: loc.x, y: loc.y, z: loc.z };
  }

  getPlayerViewDirection(): Vec3 {
    const dir = this.player.getViewDirection();
    return { x: dir.x, y: dir.y, z: dir.z };
  }

  getCurrentTick(): number {
    return system.currentTick;
  }

  isSneaking(): boolean {
    return this.player.isSneaking;
  }

  isOperator(): boolean {
    if (!this.player.isValid) return false;
    try {
      return (
        this.player.playerPermissionLevel === PlayerPermissionLevel.Operator ||
        this.player.commandPermissionLevel >= CommandPermissionLevel.GameDirectors
      );
    } catch (err) {
      logBridgeWarning('isOperator', err);
      return false;
    }
  }

  setActionBar(message: string): void {
    if (!this.player.isValid) return;
    this.player.onScreenDisplay.setActionBar(message);
  }

  setTitle(rawTitle: string, rawSubtitle?: string): void {
    if (!this.player.isValid) return;
    try {
      const options =
        rawSubtitle !== undefined
          ? { fadeInDuration: 0, stayDuration: 100000, fadeOutDuration: 0, subtitle: rawSubtitle }
          : { fadeInDuration: 0, stayDuration: 100000, fadeOutDuration: 0 };
      this.player.onScreenDisplay.setTitle(rawTitle, options);
    } catch (err) {
      logBridgeWarning('setTitle', err);
    }
  }

  sendMessage(message: string): void {
    if (!this.player.isValid) return;
    this.player.sendMessage(message);
  }

  playSound(soundId: string, pitch: number, volume = 0.85): void {
    if (!this.player.isValid) return;
    try {
      this.player.playSound(soundId, { pitch, volume });
    } catch (err) {
      logBridgeWarning(`playSound(${soundId})`, err);
    }
  }

  spawnParticle(presetId: MolangPresetId, location: Vec3, vars: ParticleVariables): void {
    try {
      this.player.dimension.spawnParticle(presetId, location, toMolangVariableMap(vars));
    } catch (err) {
      logBridgeWarning(`spawnParticle(${presetId})`, err);
    }
  }

  raycastBlock(maxDistance: number): BlockSnapshot | null {
    try {
      const hit = this.player.getBlockFromViewDirection({ maxDistance });
      if (!hit) return null;
      const b = hit.block;
      const growth = readCropStage(b.typeId, (name) =>
        b.permutation.getState(name as Parameters<typeof b.permutation.getState>[0]),
      );
      const base: Omit<BlockSnapshot, 'growth'> = {
        typeId: b.typeId,
        location: { x: b.location.x, y: b.location.y, z: b.location.z },
      };
      return growth !== undefined ? { ...base, growth } : base;
    } catch (err) {
      logBridgeWarning('raycastBlock', err);
      return null;
    }
  }

  raycastEntity(maxDistance: number): EntitySnapshot | null {
    try {
      const hits = this.player.getEntitiesFromViewDirection({ maxDistance });
      const first = hits[0]?.entity;
      if (!first?.isValid) return null;
      this.entityCache.set(first.id, first);
      return snapshotEntity(first);
    } catch (err) {
      logBridgeWarning('raycastEntity', err);
      return null;
    }
  }

  getBlock(location: Vec3): BlockSnapshot | null {
    try {
      const block = this.player.dimension.getBlock({
        x: Math.floor(location.x),
        y: Math.floor(location.y),
        z: Math.floor(location.z),
      });
      if (!block) return null;
      const growth = readCropStage(block.typeId, (name) =>
        block.permutation.getState(name as Parameters<typeof block.permutation.getState>[0]),
      );
      const isPersistent = readLeafPersistent(block.typeId, (name) =>
        block.permutation.getState(name as Parameters<typeof block.permutation.getState>[0]),
      );
      const base: Omit<BlockSnapshot, 'growth' | 'isPersistent'> = {
        typeId: block.typeId,
        location: { x: block.location.x, y: block.location.y, z: block.location.z },
      };
      return {
        ...base,
        ...(growth !== undefined ? { growth } : {}),
        ...(isPersistent !== undefined ? { isPersistent } : {}),
      };
    } catch (err) {
      logBridgeWarning('getBlock', err);
      return null;
    }
  }

  setBlockType(location: Vec3, typeId: string): boolean {
    try {
      const block = this.player.dimension.getBlock({
        x: Math.floor(location.x),
        y: Math.floor(location.y),
        z: Math.floor(location.z),
      });
      if (!block || isProtectedBlock(block.typeId)) return false;
      putBlock(block, typeId);
      return true;
    } catch (err) {
      logBridgeWarning(`setBlockType(${typeId})`, err);
      return false;
    }
  }

  setBlockGrowth(location: Vec3, cropTypeId: string, growth: number): boolean {
    try {
      const block = this.player.dimension.getBlock({
        x: Math.floor(location.x),
        y: Math.floor(location.y),
        z: Math.floor(location.z),
      });
      if (!block || block.typeId !== cropTypeId) return false;
      const cropSpec = CROP_MAX_GROWTH[cropTypeId];
      const stateName = cropSpec?.state ?? 'growth';
      const perm = BlockPermutation.resolve(cropTypeId, { [stateName]: growth });
      block.setPermutation(perm);
      return true;
    } catch (err) {
      logBridgeWarning(`setBlockGrowth(${cropTypeId})`, err);
      return false;
    }
  }

  breakBlockWithDrop(location: Vec3, smeltedItemId: string | null): boolean {
    try {
      const floored = {
        x: Math.floor(location.x),
        y: Math.floor(location.y),
        z: Math.floor(location.z),
      };
      const block = this.player.dimension.getBlock(floored);
      if (!block || block.typeId === 'minecraft:air' || isProtectedBlock(block.typeId)) {
        return false;
      }
      const prevType = block.typeId;
      const dropId = smeltedItemId ?? RAW_DROP_MAP[prevType] ?? prevType;
      block.setType('minecraft:air');
      const dropped = this.spawnItemDrop(
        dropId,
        { x: floored.x + 0.5, y: floored.y + 0.5, z: floored.z + 0.5 },
        1,
      );
      if (!dropped) {
        block.setType(prevType);
        logBridgeWarning('breakBlockWithDrop', `Rolled back ${prevType} after drop failure`);
        return false;
      }
      return true;
    } catch (err) {
      logBridgeWarning('breakBlockWithDrop', err);
      return false;
    }
  }

  spawnItemDrop(typeId: string, location: Vec3, amount = 1): boolean {
    try {
      const stack = new ItemStack(typeId, Math.max(1, Math.min(64, Math.floor(amount))));
      this.player.dimension.spawnItem(stack, location);
      return true;
    } catch (err) {
      logBridgeWarning(`spawnItemDrop(${typeId})`, err);
      return false;
    }
  }

  getEntitiesInRadius(center: Vec3, radius: number): readonly EntitySnapshot[] {
    try {
      const entities = this.player.dimension.getEntities({
        location: center,
        maxDistance: Math.max(1, radius),
      });
      const out: EntitySnapshot[] = [];
      for (const e of entities) {
        if (!e.isValid) continue;
        this.entityCache.set(e.id, e);
        out.push(snapshotEntity(e));
      }
      return out;
    } catch (err) {
      logBridgeWarning('getEntitiesInRadius', err);
      return [];
    }
  }

  private resolveEntity(entityId: string): Entity | null {
    const cached = this.entityCache.get(entityId);
    if (cached?.isValid) return cached;
    try {
      const live = world.getEntity(entityId);
      if (live?.isValid) {
        this.entityCache.set(entityId, live);
        return live;
      }
    } catch (err) {
      logBridgeWarning('resolveEntity', err);
      return null;
    }
    return null;
  }

  damageEntity(entityId: string, amount: number, cause: 'magic' | 'fire' | 'lightning'): boolean {
    const entity = this.resolveEntity(entityId);
    if (!entity?.isValid) return false;
    const damageCause =
      cause === 'fire'
        ? EntityDamageCause.fire
        : cause === 'lightning'
          ? EntityDamageCause.lightning
          : EntityDamageCause.magic;
    try {
      return this.quietly(() =>
        entity.applyDamage(Math.max(1, Math.round(amount)), {
          cause: damageCause,
          damagingEntity: this.player,
        }),
      );
    } catch (err) {
      logBridgeWarning('damageEntity', err);
      return false;
    }
  }

  healPlayer(amount: number): boolean {
    if (!this.player.isValid) return false;
    try {
      const hp = this.player.getComponent(EntityComponentTypes.Health) as
        | EntityHealthComponent
        | undefined;
      if (!hp) return false;
      hp.setCurrentValue(Math.min(hp.effectiveMax, hp.currentValue + amount));
      return true;
    } catch (err) {
      logBridgeWarning('healPlayer', err);
      return false;
    }
  }

  healEntity(entityId: string, amount: number): boolean {
    const entity = this.resolveEntity(entityId);
    if (!entity?.isValid) return false;
    try {
      const hp = entity.getComponent(EntityComponentTypes.Health) as
        | EntityHealthComponent
        | undefined;
      if (!hp) return false;
      hp.setCurrentValue(Math.min(hp.effectiveMax, hp.currentValue + amount));
      return true;
    } catch (err) {
      logBridgeWarning('healEntity', err);
      return false;
    }
  }

  restorePlayerHunger(amount: number): boolean {
    if (!this.player.isValid) return false;
    try {
      const hunger = this.player.getComponent(EntityComponentTypes.Hunger) as
        | EntityHungerComponent
        | undefined;
      if (!hunger) return false;
      hunger.setCurrentValue(Math.min(hunger.effectiveMax, hunger.currentValue + amount));
      return true;
    } catch (err) {
      logBridgeWarning('restorePlayerHunger', err);
      return false;
    }
  }

  clearNegativePlayerEffects(): number {
    if (!this.player.isValid) return 0;
    let cleared = 0;
    for (const eff of NEGATIVE_EFFECT_IDS) {
      try {
        if (this.player.removeEffect(eff)) cleared += 1;
      } catch (err) {
        logBridgeWarning(`removeEffect(${eff})`, err);
      }
    }
    return cleared;
  }

  addEntityEffect(
    entityId: string,
    effectId: string,
    durationTicks: number,
    amplifier: number,
  ): boolean {
    const entity = this.resolveEntity(entityId);
    if (!entity?.isValid) return false;
    try {
      entity.addEffect(effectId, Math.max(20, Math.round(durationTicks)), {
        amplifier: Math.max(0, Math.min(4, Math.floor(amplifier))),
        showParticles: false,
      });
      return true;
    } catch (err) {
      logBridgeWarning(`addEntityEffect(${effectId})`, err);
      return false;
    }
  }

  igniteEntity(entityId: string, seconds: number): boolean {
    const entity = this.resolveEntity(entityId);
    if (!entity?.isValid) return false;
    try {
      return entity.setOnFire(Math.max(1, Math.min(12, Math.round(seconds))), true);
    } catch (err) {
      logBridgeWarning('igniteEntity', err);
      return false;
    }
  }

  teleportEntity(entityId: string, location: Vec3): boolean {
    const entity = this.resolveEntity(entityId);
    if (!entity?.isValid) return false;
    try {
      return entity.tryTeleport(location, { checkForBlocks: true });
    } catch (err) {
      logBridgeWarning('teleportEntity', err);
      return false;
    }
  }

  teleportPlayer(location: Vec3, dimensionId?: string): boolean {
    if (!this.player.isValid) return false;
    try {
      const targetDim = dimensionId ? world.getDimension(dimensionId) : this.player.dimension;
      return this.player.tryTeleport(location, {
        dimension: targetDim,
        checkForBlocks: true,
      });
    } catch (err) {
      logBridgeWarning('teleportPlayer', err);
      return false;
    }
  }

  spawnLightning(location: Vec3): boolean {
    try {
      this.player.dimension.spawnEntity('minecraft:lightning_bolt', location);
      return true;
    } catch (err) {
      logBridgeWarning('spawnLightning', err);
      return false;
    }
  }

  summonTemporaryAlly(typeId: string, location: Vec3, ttlTicks: number): string | null {
    try {
      const entity = this.player.dimension.spawnEntity(typeId, location);
      if (!entity.isValid) return null;
      entity.nameTag = `§eSentinela · ${this.player.name}`;
      this.entityCache.set(entity.id, entity);
      this.scheduler.trackAlly(entity, system.currentTick + Math.max(100, ttlTicks));
      return entity.id;
    } catch (err) {
      logBridgeWarning(`summonTemporaryAlly(${typeId})`, err);
      return null;
    }
  }

  setWeather(weather: 'Clear' | 'Rain' | 'Thunder'): boolean {
    try {
      const wType =
        weather === 'Clear'
          ? WeatherType.Clear
          : weather === 'Rain'
            ? WeatherType.Rain
            : WeatherType.Thunder;
      this.player.dimension.setWeather(wType, 3600);
      return true;
    } catch (err) {
      logBridgeWarning(`setWeather(${weather})`, err);
      return false;
    }
  }

  shiftTimeOfDay(deltaTicks: number): boolean {
    return this.setTimeOfDay(this.getTimeOfDay() + deltaTicks);
  }

  setTimeOfDay(timeOfDayTicks: number): boolean {
    try {
      world.setTimeOfDay(((Math.round(timeOfDayTicks) % 24000) + 24000) % 24000);
      return true;
    } catch (err) {
      logBridgeWarning('setTimeOfDay', err);
      return false;
    }
  }

  getTimeOfDay(): number {
    try {
      return world.getTimeOfDay();
    } catch (err) {
      logBridgeWarning('getTimeOfDay', err);
      return 6000;
    }
  }

  getOffhandItem(): ItemSnapshot | null {
    if (!this.player.isValid) return null;
    try {
      const eq = this.player.getComponent(EntityComponentTypes.Equippable) as
        | EntityEquippableComponent
        | undefined;
      const stack = eq?.getEquipment(EquipmentSlot.Offhand);
      if (!stack) return null;
      return { typeId: stack.typeId, amount: stack.amount };
    } catch (err) {
      logBridgeWarning('getOffhandItem', err);
      return null;
    }
  }

  consumeOffhandItem(amount: number): boolean {
    if (!this.player.isValid || amount <= 0) return false;
    try {
      const eq = this.player.getComponent(EntityComponentTypes.Equippable) as
        | EntityEquippableComponent
        | undefined;
      const stack = eq?.getEquipment(EquipmentSlot.Offhand);
      if (!eq || !stack || stack.amount < amount) return false;
      if (stack.amount === amount) {
        eq.setEquipment(EquipmentSlot.Offhand, undefined);
      } else {
        stack.amount -= amount;
        eq.setEquipment(EquipmentSlot.Offhand, stack);
      }
      return true;
    } catch (err) {
      logBridgeWarning('consumeOffhandItem', err);
      return false;
    }
  }

  replaceOffhandItem(newTypeId: string, amount: number): boolean {
    if (!this.player.isValid) return false;
    try {
      const eq = this.player.getComponent(EntityComponentTypes.Equippable) as
        | EntityEquippableComponent
        | undefined;
      if (!eq) return false;
      const stack = new ItemStack(newTypeId, Math.max(1, Math.min(64, Math.floor(amount))));
      eq.setEquipment(EquipmentSlot.Offhand, stack);
      return true;
    } catch (err) {
      logBridgeWarning(`replaceOffhandItem(${newTypeId})`, err);
      return false;
    }
  }

  accelerateFurnace(location: Vec3, maxItems: number): FurnaceAccelerationResult {
    try {
      const floored = {
        x: Math.floor(location.x),
        y: Math.floor(location.y),
        z: Math.floor(location.z),
      };
      const block = this.player.dimension.getBlock(floored);
      if (!block || !FURNACE_BLOCK_IDS.has(block.typeId)) {
        return { smelted: 0, outputId: null };
      }
      const inv = block.getComponent(BlockComponentTypes.Inventory) as
        | BlockInventoryComponent
        | undefined;
      const container = inv?.container;
      if (!container || container.size < 3) {
        return { smelted: 0, outputId: null };
      }
      const input = container.getItem(0);
      if (!input) return { smelted: 0, outputId: null };
      const recipeTable = block.typeId.includes('smoker')
        ? SMOKER_SMELT_RECIPES
        : block.typeId.includes('blast_furnace')
          ? BLAST_FURNACE_SMELT_RECIPES
          : FURNACE_SMELT_RECIPES;
      const outputId = recipeTable[input.typeId];
      if (!outputId) return { smelted: 0, outputId: null };

      const existingOut = container.getItem(2);
      if (existingOut && existingOut.typeId !== outputId) {
        return { smelted: 0, outputId: null };
      }
      const outMax = existingOut ? existingOut.maxAmount : 64;
      const availableSpace = outMax - (existingOut?.amount ?? 0);
      const count = Math.min(Math.max(1, maxItems), input.amount, availableSpace);
      if (count <= 0) return { smelted: 0, outputId: null };

      const newOut = new ItemStack(outputId, (existingOut?.amount ?? 0) + count);
      container.setItem(2, newOut);
      if (input.amount <= count) {
        container.setItem(0, undefined);
      } else {
        input.amount -= count;
        container.setItem(0, input);
      }
      // Also grant slight furnace XP reward directly
      try {
        this.player.addExperience(Math.max(1, Math.min(8, Math.ceil(count * 0.5))));
      } catch (err) {
        logBridgeWarning('accelerateFurnace.xp', err);
      }
      return { smelted: count, outputId };
    } catch (err) {
      logBridgeWarning('accelerateFurnace', err);
      return { smelted: 0, outputId: null };
    }
  }

  shearSheepEntity(entityId: string): boolean {
    const entity = this.resolveEntity(entityId);
    if (!entity?.isValid || entity.typeId !== 'minecraft:sheep') return false;
    try {
      if (
        entity.getComponent(EntityComponentTypes.IsSheared) !== undefined ||
        entity.getComponent(EntityComponentTypes.IsBaby) !== undefined
      ) {
        return false;
      }
      entity.triggerEvent('minecraft:on_sheared');
      const colorComp = entity.getComponent(EntityComponentTypes.Color) as
        | EntityColorComponent
        | undefined;
      const woolId =
        SHEEP_COLOR_TO_WOOL[Math.max(0, Math.min(15, Math.floor(colorComp?.value ?? 0)))] ??
        'minecraft:white_wool';
      return this.spawnItemDrop(woolId, entity.location, 2);
    } catch (err) {
      logBridgeWarning('shearSheepEntity', err);
      return false;
    }
  }

  triggerBlockPulse(location: Vec3): boolean {
    try {
      const floored = {
        x: Math.floor(location.x),
        y: Math.floor(location.y),
        z: Math.floor(location.z),
      };
      const block = this.player.dimension.getBlock(floored);
      if (!block || isProtectedBlock(block.typeId)) return false;
      if (block.typeId === 'minecraft:redstone_lamp') {
        block.setType('minecraft:lit_redstone_lamp');
        return true;
      }
      if (block.typeId === 'minecraft:lit_redstone_lamp') {
        block.setType('minecraft:redstone_lamp');
        return true;
      }
      if (block.typeId === 'minecraft:bell') {
        this.player.playSound('block.bell.hit', { pitch: 1.0, volume: 1.0 });
        return true;
      }
      if (block.typeId === 'minecraft:noteblock') {
        this.player.playSound('note.harp', { pitch: 1.25, volume: 0.9 });
        return true;
      }
      if (block.typeId.includes('copper_bulb')) {
        const perm = block.permutation;
        const litVal = perm.getState('lit' as Parameters<typeof perm.getState>[0]);
        const nextLit = litVal !== true;
        block.setPermutation(
          perm.withState('lit' as Parameters<typeof perm.withState>[0], nextLit),
        );
        return true;
      }
      return false;
    } catch (err) {
      logBridgeWarning('triggerBlockPulse', err);
      return false;
    }
  }

  enqueueBlockWork(tasks: readonly (() => void)[]): void {
    scheduleAmortizedWork(tasks, 8);
  }

  registerTempBlock(
    location: Vec3,
    previousTypeId: string,
    expectedTypeId: string,
    ttlTicks: number,
  ): void {
    this.scheduler.trackBlock(
      this.player.dimension.id,
      { x: Math.floor(location.x), y: Math.floor(location.y), z: Math.floor(location.z) },
      previousTypeId,
      expectedTypeId,
      system.currentTick + Math.max(60, ttlTicks),
    );
  }

  // ── What the spells need on top of the basic port ──────────────────────────

  private attempt<T>(op: string, fallback: T, deed: () => T): T {
    try {
      return deed();
    } catch (err) {
      logBridgeWarning(op, err);
      return fallback;
    }
  }
  private onEntity<T>(op: string, entityId: string, fallback: T, deed: (e: Entity) => T): T {
    const entity = this.resolveEntity(entityId);
    return entity?.isValid ? this.attempt(op, fallback, () => deed(entity)) : fallback;
  }
  private quietly<T>(deed: () => T): T {
    this.scheduler.quiet = true;
    try {
      return deed();
    } finally {
      this.scheduler.quiet = false;
    }
  }
  private blockAt(at: Vec) {
    return this.player.dimension.getBlock({
      x: Math.floor(at.x),
      y: Math.floor(at.y),
      z: Math.floor(at.z),
    });
  }

  snapshot(entityId: string): Being | null {
    return this.onEntity<Being | null>('snapshot', entityId, null, snapshotBeing);
  }
  beingsNear(center: Vec, radius: number): readonly Being[] {
    return this.attempt<readonly Being[]>('beingsNear', [], () => {
      const found = this.player.dimension.getEntities({
        location: center,
        maxDistance: Math.max(1, radius),
      });
      return found.flatMap((e) => {
        if (!e.isValid) return [];
        this.entityCache.set(e.id, e);
        return [snapshotBeing(e)];
      });
    });
  }
  aimedBeing(maxDistance: number): Being | null {
    return this.attempt<Being | null>('aimedBeing', null, () => {
      const hit = this.player
        .getEntitiesFromViewDirection({ maxDistance })
        .find((h) => h.entity.isValid && h.entity.id !== this.player.id);
      if (!hit) return null;
      this.entityCache.set(hit.entity.id, hit.entity);
      return snapshotBeing(hit.entity);
    });
  }
  findBlocks(center: Vec, radius: number, typeIds: readonly string[], max: number): Vec[] {
    return this.attempt<Vec[]>('findBlocks', [], () => {
      const known = typeIds.filter((id) => isKnownBlock(id));
      if (known.length === 0) return [];
      const { min, max: top } = this.player.dimension.heightRange;
      const volume = new BlockVolume(
        { x: center.x - radius, y: Math.max(min, center.y - radius), z: center.z - radius },
        { x: center.x + radius, y: Math.min(top - 1, center.y + radius), z: center.z + radius },
      );
      return this.player.dimension
        .getBlocks(volume, { includeTypes: known }, true)
        .getClosest(max, center)
        .map(({ x, y, z }) => ({ x, y, z }));
    });
  }
  lightAt(at: Vec): number {
    return this.attempt('lightAt', 15, () => this.player.dimension.getLightLevel(at));
  }
  skyLightAt(at: Vec): number {
    return this.attempt('skyLightAt', 15, () => this.player.dimension.getSkyLightLevel(at));
  }
  moonPhase(): number {
    return this.attempt('moonPhase', 0, () => Number(world.getMoonPhase()));
  }
  dayNumber(): number {
    return this.attempt('dayNumber', 0, () => world.getDay());
  }
  currentWeather(): 'Clear' | 'Rain' | 'Thunder' {
    return this.scheduler.weather;
  }
  blockState(at: Vec, name: string): string | number | boolean | undefined {
    return this.attempt<string | number | boolean | undefined>('blockState', undefined, () => {
      const states: Record<string, string | number | boolean> =
        this.blockAt(at)?.permutation.getAllStates() ?? {};
      return states[name];
    });
  }
  setBlockState(at: Vec, name: string, value: string | number | boolean): boolean {
    return this.attempt('setBlockState', false, () => {
      const block = this.blockAt(at);
      if (!block || isProtectedBlock(block.typeId)) return false;
      const states = { ...block.permutation.getAllStates(), [name]: value };
      block.setPermutation(BlockPermutation.resolve(block.typeId, states));
      return true;
    });
  }
  private containerAt(at: Vec) {
    const inv = this.blockAt(at)?.getComponent(BlockComponentTypes.Inventory) as
      | BlockInventoryComponent
      | undefined;
    return inv?.container;
  }
  private get pockets() {
    const inv = this.player.getComponent(EntityComponentTypes.Inventory) as
      | EntityInventoryComponent
      | undefined;
    return inv?.container;
  }
  containerItems(at: Vec): readonly ItemSnapshot[] {
    return this.attempt<readonly ItemSnapshot[]>('containerItems', [], () => {
      const box = this.containerAt(at);
      if (!box) return [];
      return Array.from({ length: box.size }, (_, i) => box.getItem(i)).flatMap((s) =>
        s ? [{ typeId: s.typeId, amount: s.amount }] : [],
      );
    });
  }
  transfer(at: Vec, typeId: string, amount: number): number {
    return this.attempt('transfer', 0, () => {
      const box = this.containerAt(at);
      const bag = this.pockets;
      if (!box || !bag) return 0;
      const [from, to] = amount > 0 ? [bag, box] : [box, bag];
      let left = Math.abs(amount);
      for (let i = 0; i < from.size && left > 0; i += 1) {
        const stack = from.getItem(i);
        if (stack?.typeId !== typeId) continue;
        const count = Math.min(left, stack.amount);
        const part = stack.clone();
        part.amount = count;
        const refused = to.addItem(part)?.amount ?? 0;
        const moved = count - refused;
        if (moved <= 0) break;
        if (moved === stack.amount) from.setItem(i, undefined);
        else {
          stack.amount -= moved;
          from.setItem(i, stack);
        }
        left -= moved;
      }
      return Math.abs(amount) - left;
    });
  }
  effectsOf(entityId: string): readonly ActiveEffect[] {
    return this.onEntity<readonly ActiveEffect[]>('effectsOf', entityId, [], (e) =>
      e.getEffects().map((f) => ({
        id: f.typeId.replace('minecraft:', ''),
        seconds: f.duration / 20,
        level: f.amplifier + 1,
      })),
    );
  }
  applyEffect(entityId: string, effect: string, ticks: number, amplifier: number): void {
    this.onEntity('applyEffect', entityId, undefined, (e) => {
      this.quietly(() =>
        e.addEffect(effect, ticks, { amplifier: Math.min(9, amplifier), showParticles: false }),
      );
    });
  }
  removeEffect(entityId: string, effect: string): boolean {
    return this.onEntity('removeEffect', entityId, false, (e) => e.removeEffect(effect));
  }
  setHealth(entityId: string, value: number): void {
    this.onEntity('setHealth', entityId, undefined, (e) => {
      const hp = e.getComponent(EntityComponentTypes.Health) as EntityHealthComponent | undefined;
      hp?.setCurrentValue(Math.max(1, Math.min(hp.effectiveMax, value)));
    });
  }
  extinguish(entityId: string): void {
    this.onEntity('extinguish', entityId, false, (e) => e.extinguishFire(true));
  }
  /** applyKnockback works on players and mobs alike; heavy mobs resist it on their own. */
  knock(entityId: string, velocity: Vec): void {
    this.onEntity('knock', entityId, undefined, (e) => {
      if (e.typeId === 'minecraft:player') {
        e.applyKnockback({ x: velocity.x * 1.6, z: velocity.z * 1.6 }, velocity.y);
      } else {
        e.applyImpulse(velocity);
      }
    });
  }
  clearVelocity(entityId: string): void {
    this.onEntity('clearVelocity', entityId, undefined, (e) => {
      if (e.typeId === 'minecraft:player') e.applyKnockback({ x: 0, z: 0 }, 0);
      else e.clearVelocity();
    });
  }
  lookAt(entityId: string, at: Vec): void {
    this.onEntity('lookAt', entityId, undefined, (e) => e.lookAt(at));
  }
  /** A mob turns on whoever wounded it last. Wrapped in quietly() so it never triggers recursive wards. */
  provoke(entityId: string, byId: string): void {
    const by = this.resolveEntity(byId);
    if (!by?.isValid) return;
    this.onEntity('provoke', entityId, false, (e) =>
      this.quietly(() =>
        e.applyDamage(1, { cause: EntityDamageCause.entityAttack, damagingEntity: by }),
      ),
    );
  }
  tame(entityId: string): boolean {
    return this.onEntity('tame', entityId, false, (e) => {
      const t = e.getComponent(EntityComponentTypes.Tameable) as
        | EntityTameableComponent
        | undefined;
      return t?.tame(this.player) ?? false;
    });
  }
  growUp(entityId: string): void {
    this.onEntity('growUp', entityId, undefined, (e) =>
      e.triggerEvent('minecraft:ageable_grow_up'),
    );
  }
  cureVillager(entityId: string): boolean {
    return this.onEntity('cureVillager', entityId, false, (e) => {
      e.triggerEvent('villager_converted');
      return true;
    });
  }
  nameFor(entityId: string, name: string, ticks: number): void {
    this.onEntity('nameFor', entityId, undefined, (e) => {
      if (e.nameTag !== '') return; // Never overwrite a name someone gave.
      e.nameTag = name;
      system.runTimeout(
        () => {
          if (e.isValid && e.nameTag === name) e.nameTag = '';
        },
        Math.max(20, ticks),
      );
    });
  }
  launch(typeId: string, from: Vec, velocity: Vec): void {
    this.attempt('launch', undefined, () => {
      const entity = this.player.dimension.spawnEntity(typeId, from);
      const shot = entity.getComponent(EntityComponentTypes.Projectile) as
        | EntityProjectileComponent
        | undefined;
      if (!shot) {
        entity.applyImpulse(velocity);
        return;
      }
      shot.owner = this.player;
      shot.shoot(velocity);
    });
  }
  spawnXp(at: Vec, amount: number): void {
    this.attempt('spawnXp', undefined, () =>
      this.player.dimension.spawnXp(at, Math.max(1, Math.min(50, Math.round(amount)))),
    );
  }
  removeItemEntity(entityId: string): boolean {
    return this.onEntity('removeItemEntity', entityId, false, (e) => {
      if (e.typeId !== 'minecraft:item') return false;
      e.remove();
      return true;
    });
  }
  countItem(typeId: string): number {
    return this.attempt('countItem', 0, () => {
      const bag = this.pockets;
      let total = 0;
      for (let i = 0; bag && i < bag.size; i += 1) {
        const stack = bag.getItem(i);
        if (stack?.typeId === typeId) total += stack.amount;
      }
      return total;
    });
  }
  takeItem(typeId: string, amount: number): boolean {
    return this.attempt('takeItem', false, () => {
      const bag = this.pockets;
      if (!bag || this.countItem(typeId) < amount) return false;
      let left = amount;
      for (let i = 0; i < bag.size && left > 0; i += 1) {
        const stack = bag.getItem(i);
        if (stack?.typeId !== typeId) continue;
        const part = Math.min(left, stack.amount);
        left -= part;
        if (part === stack.amount) bag.setItem(i, undefined);
        else {
          stack.amount -= part;
          bag.setItem(i, stack);
        }
      }
      return true;
    });
  }
  giveItem(typeId: string, amount: number): void {
    this.attempt('giveItem', undefined, () => {
      const stack = new ItemStack(typeId, Math.max(1, Math.min(64, Math.floor(amount))));
      const over = this.pockets?.addItem(stack);
      if (over) this.player.dimension.spawnItem(over, this.player.location);
    });
  }
  private get equipment(): EntityEquippableComponent | undefined {
    return this.player.getComponent(EntityComponentTypes.Equippable) as
      | EntityEquippableComponent
      | undefined;
  }
  held(slot: EquipSlot): HeldItem | null {
    return this.attempt<HeldItem | null>('held', null, () => {
      const stack = this.equipment?.getEquipment(EQUIP_SLOTS[slot]);
      if (!stack) return null;
      const dur = stack.getComponent(ItemComponentTypes.Durability) as
        | ItemDurabilityComponent
        | undefined;
      return {
        typeId: stack.typeId,
        amount: stack.amount,
        wear: dur ? dur.damage / Math.max(1, dur.maxDurability) : 0,
        maxDurability: dur?.maxDurability ?? 0,
      };
    });
  }
  mendSlot(slot: EquipSlot, amount: number): boolean {
    return this.attempt('mendSlot', false, () => {
      const eq = this.equipment;
      const stack = eq?.getEquipment(EQUIP_SLOTS[slot]);
      const dur = stack?.getComponent(ItemComponentTypes.Durability) as
        | ItemDurabilityComponent
        | undefined;
      if (!eq || !stack || !dur) return false;
      // A spell may wear a tool down but never breaks it.
      dur.damage = Math.max(0, Math.min(dur.maxDurability - 1, dur.damage - Math.round(amount)));
      eq.setEquipment(EQUIP_SLOTS[slot], stack);
      return true;
    });
  }
  hunger(): number {
    return this.attempt('hunger', 20, () => {
      const h = this.player.getComponent(EntityComponentTypes.Hunger) as
        | EntityHungerComponent
        | undefined;
      return h?.currentValue ?? 20;
    });
  }
  addHunger(amount: number): void {
    this.attempt('addHunger', undefined, () => {
      const h = this.player.getComponent(EntityComponentTypes.Hunger) as
        | EntityHungerComponent
        | undefined;
      h?.setCurrentValue(Math.max(0, Math.min(h.effectiveMax, h.currentValue + amount)));
    });
  }
  level(): number {
    return this.attempt('level', 0, () => this.player.level);
  }
  addXp(amount: number): void {
    this.attempt('addXp', 0, () => this.player.addExperience(amount));
  }
  spark(kind: SparkKind, at: Vec): void {
    this.attempt('spark', undefined, () =>
      this.player.dimension.spawnParticle(SPARK_PARTICLES[kind], at),
    );
  }
  defer(act: () => void): void {
    system.run(() => {
      if (this.player.isValid) this.attempt('defer', undefined, act);
    });
  }
}

const EQUIP_SLOTS: Readonly<Record<EquipSlot, EquipmentSlot>> = {
  hand: EquipmentSlot.Mainhand,
  off: EquipmentSlot.Offhand,
  head: EquipmentSlot.Head,
  chest: EquipmentSlot.Chest,
  legs: EquipmentSlot.Legs,
  feet: EquipmentSlot.Feet,
};

const SPARK_PARTICLES: Readonly<Record<SparkKind, string>> = {
  heart: 'minecraft:heart_particle',
  leaf: 'minecraft:villager_happy',
  flame: 'minecraft:basic_flame_particle',
  star: 'minecraft:endrod',
  crit: 'minecraft:basic_crit_particle',
  drop: 'minecraft:water_splash_particle_manual',
  smoke: 'minecraft:basic_smoke_particle',
  note: 'minecraft:note_particle',
  soul: 'minecraft:soul_particle',
  snow: 'minecraft:snowflake_particle',
  dust: 'minecraft:redstone_wire_dust_particle',
  spell: 'minecraft:enchanting_table_particle',
};

const knownBlocks = new Map<string, boolean>();
/** An unknown id makes a whole block query throw, so ids are checked once each. */
function isKnownBlock(typeId: string): boolean {
  const cached = knownBlocks.get(typeId);
  if (cached !== undefined) return cached;
  const known = BlockTypes.get(typeId) !== undefined;
  knownBlocks.set(typeId, known);
  return known;
}
