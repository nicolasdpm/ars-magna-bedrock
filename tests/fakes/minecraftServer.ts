/**
 * Minimal in-memory stand-in for `@minecraft/server`, aliased in vitest.config.ts.
 * It lets tests run the real src/runtime code (restoreBlock, scheduler, gear) outside the game.
 */
export class LocationInUnloadedChunkError extends Error {}

export const BlockComponentTypes = { Inventory: 'minecraft:inventory' } as const;
export const EntityComponentTypes = {
  Color: 'minecraft:color',
  Equippable: 'minecraft:equippable',
  Health: 'minecraft:health',
  Hunger: 'minecraft:player.hunger',
  Inventory: 'minecraft:inventory',
  IsBaby: 'minecraft:is_baby',
  IsSheared: 'minecraft:is_sheared',
  IsTamed: 'minecraft:is_tamed',
  Tameable: 'minecraft:tameable',
  TypeFamily: 'minecraft:type_family',
} as const;
export const GameMode = {
  Adventure: 'Adventure',
  Creative: 'Creative',
  Spectator: 'Spectator',
  Survival: 'Survival',
} as const;
export const EntityDamageCause = {
  fall: 'fall',
  fire: 'fire',
  lightning: 'lightning',
  magic: 'magic',
} as const;
export const EquipmentSlot = {
  Chest: 'Chest',
  Feet: 'Feet',
  Head: 'Head',
  Legs: 'Legs',
  Mainhand: 'Mainhand',
  Offhand: 'Offhand',
} as const;
export const ItemComponentTypes = { Durability: 'minecraft:durability' } as const;
export const PlayerPermissionLevel = { Operator: 2 } as const;
export const CommandPermissionLevel = { GameDirectors: 1 } as const;
export const WeatherType = { Clear: 'Clear', Rain: 'Rain', Thunder: 'Thunder' } as const;
export const BlockPermutation = {
  resolve: (typeId: string, states: Record<string, unknown>) => ({ typeId, states }),
};

export class MolangVariableMap {
  setFloat(): void {
    // Particles are not simulated.
  }
}

export class ItemStack {
  constructor(
    readonly typeId: string,
    public amount = 1,
  ) {}
}

interface Loc {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export class FakeEntity {
  readonly tags = new Set<string>();
  nameTag = '';
  removed = false;
  loaded = true;

  constructor(
    readonly id: string,
    readonly typeId: string,
    readonly location: Loc,
  ) {}

  get isValid(): boolean {
    return this.loaded && !this.removed;
  }
  /** Families decide who counts as hostile; other components are not simulated. */
  families: readonly string[] = [];
  tamed = false;
  readonly dimension = { id: 'minecraft:overworld' };
  getComponent(name: string): unknown {
    if (name === EntityComponentTypes.TypeFamily) {
      return { getTypeFamilies: () => [...this.families] };
    }
    if (name === EntityComponentTypes.Tameable) {
      return { isTamed: this.tamed };
    }
    return undefined;
  }
  hasComponent(name: string): boolean {
    return name === EntityComponentTypes.IsTamed && this.tamed;
  }
  addTag(tag: string): boolean {
    this.tags.add(tag);
    return true;
  }
  hasTag(tag: string): boolean {
    return this.tags.has(tag);
  }
  removeTag(tag: string): boolean {
    return this.tags.delete(tag);
  }
  remove(): void {
    if (!this.isValid) throw new Error('Entity is not loaded');
    if (world.restrictedExecution) {
      throw new Error('Cannot call remove() in restricted-execution mode');
    }
    this.removed = true;
  }
}

export class FakeDimension {
  readonly blocks = new Map<string, string>();
  readonly unloaded = new Set<string>();
  readonly entities: FakeEntity[] = [];
  /** When true, unloaded chunks throw instead of returning undefined (the API may do either). */
  throwOnUnloaded = false;

  constructor(readonly id: string) {}

  static key(l: Loc): string {
    return `${l.x},${l.y},${l.z}`;
  }
  typeAt(l: Loc): string {
    return this.blocks.get(FakeDimension.key(l)) ?? 'minecraft:air';
  }
  getBlock(l: Loc): { typeId: string; location: Loc; setType(typeId: string): void } | undefined {
    const key = FakeDimension.key(l);
    if (this.unloaded.has(key)) {
      if (this.throwOnUnloaded) throw new LocationInUnloadedChunkError('unloaded');
      return undefined;
    }
    return {
      typeId: this.typeAt(l),
      location: l,
      setType: (typeId: string) => {
        this.blocks.set(key, typeId);
      },
    };
  }
  spawnEntity(typeId: string, location: Loc): FakeEntity {
    const entity = new FakeEntity(`entity_${world.nextEntityId}`, typeId, location);
    world.nextEntityId += 1;
    this.entities.push(entity);
    return entity;
  }
  getEntities(options?: { readonly tags?: readonly string[] }): FakeEntity[] {
    return this.entities.filter(
      (e) => e.isValid && (options?.tags ?? []).every((tag) => e.hasTag(tag)),
    );
  }
  spawnItem(): void {
    // Dropped items are not simulated.
  }
  spawnParticle(): void {
    // Particles are not simulated.
  }
}

/** `world.afterEvents.x.subscribe(f)` on one side, `fire('after.x', event)` on the other. */
class FakeSignals {
  private readonly listeners = new Map<string, ((event: never) => void)[]>();

  side(prefix: string): Record<string, { subscribe(act: (event: never) => void): void }> {
    return new Proxy(
      {},
      {
        get: (_target, name) => ({
          subscribe: (act: (event: never) => void) => {
            const key = `${prefix}.${String(name)}`;
            this.listeners.set(key, [...(this.listeners.get(key) ?? []), act]);
          },
        }),
      },
    );
  }
  fire<T>(name: string, event: T): T {
    const isBefore = name.startsWith('before.');
    const prev = world.restrictedExecution;
    if (isBefore) world.restrictedExecution = true;
    try {
      for (const act of this.listeners.get(name) ?? []) act(event as never);
    } finally {
      world.restrictedExecution = prev;
    }
    return event;
  }
  clear(): void {
    this.listeners.clear();
  }
}

class FakeWorld {
  readonly signals = new FakeSignals();
  readonly afterEvents = this.signals.side('after');
  readonly beforeEvents = this.signals.side('before');
  nextEntityId = 1;
  timeOfDay = 0;
  propertyWrites = 0;
  restrictedExecution = false;
  readonly properties = new Map<string, unknown>();
  readonly dimensions = new Map<string, FakeDimension>();

  constructor() {
    this.reset();
  }
  reset(): void {
    this.signals.clear();
    this.nextEntityId = 1;
    this.timeOfDay = 0;
    this.propertyWrites = 0;
    this.restrictedExecution = false;
    this.properties.clear();
    this.dimensions.clear();
    for (const id of ['minecraft:overworld', 'minecraft:nether', 'minecraft:the_end']) {
      this.dimensions.set(id, new FakeDimension(id));
    }
  }
  getDimension(id: string): FakeDimension {
    const dim = this.dimensions.get(id);
    if (!dim) throw new Error(`Unknown dimension ${id}`);
    return dim;
  }
  getEntity(id: string): FakeEntity | undefined {
    for (const dim of this.dimensions.values()) {
      const found = dim.entities.find((e) => e.id === id && e.isValid);
      if (found) return found;
    }
    return undefined;
  }
  getTimeOfDay(): number {
    return this.timeOfDay;
  }
  setTimeOfDay(t: number): void {
    this.timeOfDay = t;
  }
  getDynamicProperty(key: string): unknown {
    return this.properties.get(key);
  }
  setDynamicProperty(key: string, value?: unknown): void {
    this.propertyWrites += 1;
    if (value === undefined) this.properties.delete(key);
    else this.properties.set(key, value);
  }
}

class FakeSystem {
  currentTick = 0;
  private queue: (() => void)[] = [];

  reset(): void {
    this.currentTick = 0;
    this.queue = [];
  }
  run(callback: () => void): number {
    this.queue.push(callback);
    return this.queue.length;
  }
  runJob(job: Generator<void, void, void>): number {
    while (!job.next().done) {
      // Drain synchronously.
    }
    return 0;
  }
  /** Runs what the game would run on the next tick. */
  flush(): void {
    const pending = this.queue;
    this.queue = [];
    for (const callback of pending) callback();
  }
}

export const world = new FakeWorld();
export const system = new FakeSystem();

export function resetFakeMinecraft(): void {
  world.reset();
  system.reset();
}
