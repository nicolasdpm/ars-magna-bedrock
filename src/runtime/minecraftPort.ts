import {
  BlockComponentTypes,
  type BlockInventoryComponent,
  BlockPermutation,
  CommandPermissionLevel,
  type Entity,
  type EntityColorComponent,
  EntityComponentTypes,
  EntityDamageCause,
  type EntityEquippableComponent,
  type EntityHealthComponent,
  type EntityHungerComponent,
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
import type { MolangPresetId } from '../domain/types.js';
import type { PropertyStore } from '../persistence/grimoireStorage.js';
import {
  loadTempBlocks,
  saveTempBlocks,
  type TempBlockRecord,
} from '../persistence/tempBlockStorage.js';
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
  type RefractionZoneRequest,
  SHEEP_COLOR_TO_WOOL,
  SMOKER_SMELT_RECIPES,
  UNDEAD_FAMILIES,
  type Vec3,
  type WorldActionPort,
} from './worldTables.js';

export const MAX_TEMP_ALLIES = 12;
export const MAX_TEMP_BLOCKS = 96;
export const MAX_DORMANT_BLOCKS = 384;
export const DORMANT_CHECKS_PER_PASS = 16;
export const RELOAD_GRACE_TICKS = 200; // 10s, so nobody logs in onto a platform that vanishes at once
export const MAX_REFRACTION_ZONES = 16;
/** Saved with the entity itself, so a leftover ally is recognized whenever its chunk loads again. */
export const TEMP_ALLY_TAG = 'ars_magna_temp_ally';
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
  readonly activeZones: Array<RefractionZoneRequest & { readonly dimensionId: string }> = [];
  readonly trackedAllies: TrackedAlly[] = [];
  readonly trackedBlocks: TrackedTempBlock[] = [];
  /** Overdue blocks whose chunk is not loaded: they wait here, however long it takes. */
  readonly dormantBlocks: TempBlockRecord[] = [];
  private dormantReadyTick = 0;
  private savePending = false;

  constructor(private readonly store: PropertyStore = createWorldPropertyStore()) {}

  /** Picks up what the previous session left behind. Call once, on worldLoad. */
  resumeFromPreviousSession(currentTick: number): void {
    this.dormantBlocks.push(...loadTempBlocks(this.store).slice(-MAX_DORMANT_BLOCKS));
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

  /** Removes a temporary ally that outlived its spell (its chunk or the world was closed). */
  reclaimAlly(entity: Entity): void {
    try {
      if (!entity.isValid || !entity.hasTag(TEMP_ALLY_TAG)) return;
      if (this.trackedAllies.some((a) => a.entityId === entity.id)) return;
      entity.remove();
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

  registerZone(dimensionId: string, zone: RefractionZoneRequest): void {
    if (this.activeZones.length >= MAX_REFRACTION_ZONES) {
      this.activeZones.shift();
    }
    this.activeZones.push({ ...zone, dimensionId });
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
      if (entity?.isValid) entity.remove();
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
    const alreadyTracked = this.trackedBlocks.some(
      (b) => `${b.dimensionId}:${b.location.x},${b.location.y},${b.location.z}` === key,
    );
    if (alreadyTracked) return;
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
        block.setType(entry.previousTypeId);
      }
      return true;
    } catch (err) {
      if (err instanceof LocationInUnloadedChunkError) return false;
      logBridgeWarning('restoreBlock', err);
      return true;
    }
  }

  tick(currentTick: number): void {
    for (let i = this.activeZones.length - 1; i >= 0; i -= 1) {
      const zone = this.activeZones[i];
      if (!zone) continue;
      if (currentTick < zone.nextPulseTick) continue;
      try {
        const dim = world.getDimension(zone.dimensionId);
        const entities = dim.getEntities({
          location: zone.center,
          maxDistance: zone.radius,
        });
        for (const entity of entities) {
          if (!entity.isValid) continue;
          if (entity.typeId === 'minecraft:player') {
            if (zone.healPerPulse > 0) {
              const hp = entity.getComponent(EntityComponentTypes.Health) as
                | EntityHealthComponent
                | undefined;
              if (hp) {
                hp.setCurrentValue(Math.min(hp.effectiveMax, hp.currentValue + zone.healPerPulse));
              }
            }
            continue;
          }
          if (entity.typeId === 'minecraft:item') continue;
          const fam = entity.getComponent(EntityComponentTypes.TypeFamily) as
            | EntityTypeFamilyComponent
            | undefined;
          const isHostile = fam?.getTypeFamilies().some((f) => HOSTILE_FAMILIES.has(f));
          if (!isHostile) continue;
          if (zone.damagePerPulse > 0) {
            entity.applyDamage(zone.damagePerPulse, { cause: EntityDamageCause.magic });
          }
          if (zone.slowDurationTicks > 0 && entity.isValid) {
            entity.addEffect('slowness', zone.slowDurationTicks, {
              amplifier: 1,
              showParticles: false,
            });
          }
        }
        dim.spawnParticle(zone.spellPreset, zone.center, toMolangVariableMap(zone.vars));
      } catch (err) {
        logBridgeWarning('refractionZonePulse', err);
        this.activeZones.splice(i, 1);
        continue;
      }

      const remaining = zone.remainingPulses - 1;
      if (remaining <= 0) {
        this.activeZones.splice(i, 1);
      } else {
        this.activeZones[i] = {
          ...zone,
          remainingPulses: remaining,
          nextPulseTick: currentTick + zone.pulseIntervalTicks,
        };
      }
    }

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

export class MinecraftWorldPort implements WorldActionPort {
  private readonly entityCache = new Map<string, Entity>();

  constructor(
    private readonly player: Player,
    private readonly scheduler: WorldRuntimeScheduler,
  ) {}

  getPlayerId(): string {
    return this.player.id;
  }

  getPlayerName(): string {
    return this.player.name;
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
      block.setType(typeId);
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
      return entity.applyDamage(Math.max(1, Math.round(amount)), {
        cause: damageCause,
        damagingEntity: this.player,
      });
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

  addPlayerEffect(effectId: string, durationTicks: number, amplifier: number): boolean {
    if (!this.player.isValid) return false;
    try {
      this.player.addEffect(effectId, Math.max(20, Math.round(durationTicks)), {
        amplifier: Math.max(0, Math.min(4, Math.floor(amplifier))),
        showParticles: false,
      });
      return true;
    } catch (err) {
      logBridgeWarning(`addPlayerEffect(${effectId})`, err);
      return false;
    }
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

  applyEntityImpulse(entityId: string, velocity: Vec3): boolean {
    const entity = this.resolveEntity(entityId);
    if (!entity?.isValid) return false;
    try {
      entity.applyImpulse(velocity);
      return true;
    } catch (err) {
      logBridgeWarning('applyEntityImpulse', err);
      return false;
    }
  }

  applyPlayerKnockback(
    horizontal: { readonly x: number; readonly z: number },
    vertical: number,
  ): boolean {
    if (!this.player.isValid) return false;
    try {
      this.player.applyKnockback({ x: horizontal.x, z: horizontal.z }, vertical);
      return true;
    } catch (err) {
      logBridgeWarning('applyPlayerKnockback', err);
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

  repairEquippedItem(amount: number): boolean {
    if (!this.player.isValid) return false;
    try {
      const eq = this.player.getComponent(EntityComponentTypes.Equippable) as
        | EntityEquippableComponent
        | undefined;
      if (!eq) return false;
      const slots: readonly EquipmentSlot[] = [
        EquipmentSlot.Mainhand,
        EquipmentSlot.Offhand,
        EquipmentSlot.Head,
        EquipmentSlot.Chest,
        EquipmentSlot.Legs,
        EquipmentSlot.Feet,
      ];
      let repairedAny = false;
      for (const slot of slots) {
        const stack = eq.getEquipment(slot);
        if (!stack) continue;
        const dur = stack.getComponent(ItemComponentTypes.Durability) as
          | ItemDurabilityComponent
          | undefined;
        if (dur && dur.damage > 0) {
          dur.damage = Math.max(0, dur.damage - Math.max(1, Math.round(amount)));
          eq.setEquipment(slot, stack);
          repairedAny = true;
        }
      }
      return repairedAny;
    } catch (err) {
      logBridgeWarning('repairEquippedItem', err);
      return false;
    }
  }

  getPlayerEffectsSummary(): readonly string[] {
    if (!this.player.isValid) return [];
    try {
      return this.player
        .getEffects()
        .map((eff) => `${eff.typeId.replace('minecraft:', '')}:${Math.round(eff.duration / 20)}s`);
    } catch (err) {
      logBridgeWarning('getPlayerEffectsSummary', err);
      return [];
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
      if (!block) return false;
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

  registerRefractionZone(zone: RefractionZoneRequest): void {
    this.scheduler.registerZone(this.player.dimension.id, zone);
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
}
