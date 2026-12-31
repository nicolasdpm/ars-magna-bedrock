import type { Entity } from '@minecraft/server';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  loadTempBlocks,
  MAX_TEMP_CHUNK_BYTES,
  saveTempBlocks,
  TEMP_BLOCKS_KEY,
} from '../src/persistence/tempBlockStorage.js';
import {
  MAX_DORMANT_BLOCKS,
  MAX_TEMP_BLOCKS,
  RELOAD_GRACE_TICKS,
  WorldRuntimeScheduler,
} from '../src/runtime/minecraftPort.js';
import { type FakeEntity, resetFakeMinecraft, system, world } from './fakes/minecraftServer.js';
import { InMemoryPropertyStore } from './mockWorldPort.js';

const OVERWORLD = 'minecraft:overworld';
const LOC = { x: 0, y: 66, z: 0 };

describe('Temporary blocks — real restoreBlock path', () => {
  beforeEach(() => {
    resetFakeMinecraft();
  });

  it('removes the light_block_15 beacon when it expires (protected id, but placed by us)', () => {
    const dim = world.getDimension(OVERWORLD);
    const scheduler = new WorldRuntimeScheduler();
    dim.blocks.set('0,66,0', 'minecraft:light_block_15');
    scheduler.trackBlock(OVERWORLD, LOC, 'minecraft:air', 'minecraft:light_block_15', 600);

    scheduler.tick(590);
    expect(dim.typeAt(LOC)).toBe('minecraft:light_block_15');
    scheduler.tick(600);
    expect(dim.typeAt(LOC)).toBe('minecraft:air');
  });

  it('never overwrites a block the player put in place of the temporary one', () => {
    const dim = world.getDimension(OVERWORLD);
    const scheduler = new WorldRuntimeScheduler();
    scheduler.trackBlock(OVERWORLD, LOC, 'minecraft:air', 'minecraft:light_block_15', 600);
    dim.blocks.set('0,66,0', 'minecraft:chest');
    scheduler.tick(600);
    expect(dim.typeAt(LOC)).toBe('minecraft:chest');
  });
});

describe('Temporary blocks placed twice on the same spot', () => {
  it('keeps the first original and the new time', () => {
    resetFakeMinecraft();
    const dim = world.getDimension(OVERWORLD);
    const scheduler = new WorldRuntimeScheduler();
    dim.blocks.set('0,66,0', 'minecraft:ice');
    scheduler.trackBlock(OVERWORLD, LOC, 'minecraft:water', 'minecraft:ice', 100);
    dim.blocks.set('0,66,0', 'minecraft:glass');
    scheduler.trackBlock(OVERWORLD, LOC, 'minecraft:ice', 'minecraft:glass', 300);
    scheduler.tick(100);
    expect(dim.typeAt(LOC)).toBe('minecraft:glass');
    scheduler.tick(300);
    expect(dim.typeAt(LOC)).toBe('minecraft:water');
  });
});

/** Tests drive the real scheduler with fake entities. */
const asEntity = (e: FakeEntity): Entity => e as unknown as Entity;

describe('Temporary blocks and allies survive closing the world', () => {
  beforeEach(() => {
    resetFakeMinecraft();
  });

  it('restores blocks left by a closed world, after the grace period, even if ticks restart', () => {
    const dim = world.getDimension(OVERWORLD);
    const before = new WorldRuntimeScheduler();
    dim.blocks.set('0,66,0', 'minecraft:packed_ice');
    before.trackBlock(OVERWORLD, LOC, 'minecraft:water', 'minecraft:packed_ice', 50_240);
    system.flush();

    // World closes and reopens: new scheduler, currentTick starts over.
    const after = new WorldRuntimeScheduler();
    after.resumeFromPreviousSession(0);
    after.tick(RELOAD_GRACE_TICKS - 10);
    expect(dim.typeAt(LOC)).toBe('minecraft:packed_ice');
    after.tick(RELOAD_GRACE_TICKS);
    expect(dim.typeAt(LOC)).toBe('minecraft:water');
    system.flush();
    expect(world.properties.has(TEMP_BLOCKS_KEY)).toBe(false);
  });

  it.each([false, true])(
    'waits as long as needed for an unloaded chunk (throwOnUnloaded=%s)',
    (throws) => {
      const dim = world.getDimension(OVERWORLD);
      dim.throwOnUnloaded = throws;
      const scheduler = new WorldRuntimeScheduler();
      dim.blocks.set('0,66,0', 'minecraft:glass');
      scheduler.trackBlock(OVERWORLD, LOC, 'minecraft:air', 'minecraft:glass', 100);
      dim.unloaded.add('0,66,0');
      for (let t = 100; t <= 72_000; t += 10) scheduler.tick(t);
      expect(dim.typeAt(LOC)).toBe('minecraft:glass');
      dim.unloaded.clear();
      scheduler.tick(72_010);
      expect(dim.typeAt(LOC)).toBe('minecraft:air');
    },
  );

  it('writes once per tick however many blocks change, and nothing while idle', () => {
    const scheduler = new WorldRuntimeScheduler();
    for (let x = 0; x < 24; x += 1) {
      scheduler.trackBlock(OVERWORLD, { x, y: 60, z: 0 }, 'minecraft:air', 'minecraft:glass', 400);
    }
    system.flush();
    expect(world.propertyWrites).toBe(1);
    for (let t = 10; t < 400; t += 10) {
      scheduler.tick(t);
      system.flush();
    }
    expect(world.propertyWrites).toBe(1);
  });

  it('keeps the worst case under the 32767-byte property limit and survives corrupted data', () => {
    const store = new InMemoryPropertyStore();
    const placed = ['glass', 'packed_ice', 'ice', 'basalt', 'quartz_bricks', 'light_block_15'];
    const records = Array.from({ length: MAX_DORMANT_BLOCKS + MAX_TEMP_BLOCKS }, (_, i) => ({
      dimensionId: OVERWORLD,
      location: { x: -29_999_999 + i, y: -64, z: -29_999_999 },
      previousTypeId: 'minecraft:flowing_water',
      expectedTypeId: `minecraft:${placed[i % placed.length]}`,
    }));
    saveTempBlocks(store, records);
    expect(Buffer.byteLength(String(store.get(TEMP_BLOCKS_KEY)), 'utf8')).toBeLessThanOrEqual(
      MAX_TEMP_CHUNK_BYTES,
    );
    expect(loadTempBlocks(store)).toHaveLength(records.length);

    store.set(TEMP_BLOCKS_KEY, '{oops');
    expect(loadTempBlocks(store)).toEqual([]);
    store.set(TEMP_BLOCKS_KEY, '{"a|b":[1,2,3],"a|b|c":[1,null,3,4,5,6,7]}');
    expect(loadTempBlocks(store)).toHaveLength(1);
  });

  it('removes allies on expiry, on reopening the world, and when their chunk loads later', () => {
    const dim = world.getDimension(OVERWORLD);
    const before = new WorldRuntimeScheduler();
    const onTime = dim.spawnEntity('minecraft:wolf', LOC);
    const nearby = dim.spawnEntity('minecraft:iron_golem', LOC);
    const faraway = dim.spawnEntity('minecraft:snow_golem', LOC);
    const pet = dim.spawnEntity('minecraft:wolf', LOC);
    before.trackAlly(asEntity(onTime), 100);
    before.trackAlly(asEntity(nearby), 5000);
    before.trackAlly(asEntity(faraway), 5000);
    before.reclaimAlly(asEntity(nearby)); // still within its time
    before.tick(100);
    expect(onTime.removed).toBe(true);
    expect(nearby.removed).toBe(false);

    faraway.loaded = false;
    const after = new WorldRuntimeScheduler();
    after.resumeFromPreviousSession(0);
    expect(nearby.removed).toBe(true);
    expect(faraway.removed).toBe(false);
    faraway.loaded = true;
    after.reclaimAlly(asEntity(faraway));
    after.reclaimAlly(asEntity(pet));
    expect(faraway.removed).toBe(true);
    expect(pet.removed).toBe(false);
  });

  it('shards 704 unique temp block keys safely under 32767 bytes per property and clears stale chunks', () => {
    const store = new InMemoryPropertyStore();
    const records = Array.from({ length: 704 }, (_, i) => ({
      dimensionId: OVERWORLD,
      location: { x: -29_999_999 + i, y: -64, z: -29_999_999 + i },
      previousTypeId: `minecraft:waxed_weathered_cut_copper_stairs_${i}`,
      expectedTypeId: 'minecraft:light_block_15',
    }));
    saveTempBlocks(store, records);
    const chunk0 = store.get(TEMP_BLOCKS_KEY);
    const chunk1 = store.get(`${TEMP_BLOCKS_KEY}_1`);
    expect(typeof chunk0).toBe('string');
    expect(typeof chunk1).toBe('string');
    for (let i = 0; i < 16; i += 1) {
      const k = i === 0 ? TEMP_BLOCKS_KEY : `${TEMP_BLOCKS_KEY}_${i}`;
      const val = store.get(k);
      if (typeof val === 'string') {
        expect(Buffer.byteLength(val, 'utf8')).toBeLessThanOrEqual(MAX_TEMP_CHUNK_BYTES);
      }
    }
    expect(loadTempBlocks(store)).toHaveLength(704);

    // Saving a smaller list clears leftover overflow chunks
    saveTempBlocks(store, records.slice(0, 2));
    expect(store.get(`${TEMP_BLOCKS_KEY}_1`)).toBeUndefined();
    expect(loadTempBlocks(store)).toHaveLength(2);
  });

  it('preserves tamed wolves and custom-renamed mobs instead of deleting them on reclaimAlly', () => {
    const dim = world.getDimension(OVERWORLD);
    const scheduler = new WorldRuntimeScheduler();
    const tamedWolf = dim.spawnEntity('minecraft:wolf', LOC);
    tamedWolf.tamed = true;
    const renamedGolem = dim.spawnEntity('minecraft:iron_golem', LOC);
    renamedGolem.nameTag = 'Guardião da Vila';
    const tempSentinel = dim.spawnEntity('minecraft:iron_golem', LOC);
    tempSentinel.nameTag = '§eSentinela · Tester';

    scheduler.trackAlly(asEntity(tamedWolf), 10);
    scheduler.trackAlly(asEntity(renamedGolem), 10);
    scheduler.trackAlly(asEntity(tempSentinel), 10);
    scheduler.tick(10);

    expect(tamedWolf.removed).toBe(false);
    expect(tamedWolf.hasTag('ars_magna_temp_ally')).toBe(false);
    expect(renamedGolem.removed).toBe(false);
    expect(renamedGolem.hasTag('ars_magna_temp_ally')).toBe(false);
    expect(tempSentinel.removed).toBe(true);
  });

  it('reloads more than MAX_DORMANT_BLOCKS without silently dropping saved blocks', () => {
    const store = new InMemoryPropertyStore();
    const total = MAX_DORMANT_BLOCKS + 100;
    const records = Array.from({ length: total }, (_, i) => ({
      dimensionId: OVERWORLD,
      location: { x: i, y: 64, z: 0 },
      previousTypeId: 'minecraft:air',
      expectedTypeId: 'minecraft:glass',
    }));
    saveTempBlocks(store, records);
    const scheduler = new WorldRuntimeScheduler(store);
    scheduler.resumeFromPreviousSession(0);
    expect(scheduler.dormantBlocks).toHaveLength(total);
  });
});
