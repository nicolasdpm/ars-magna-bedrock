import { beforeEach, describe, expect, it } from 'vitest';
import { WorldRuntimeScheduler } from '../src/runtime/minecraftPort.js';
import { resetFakeMinecraft, world } from './fakes/minecraftServer.js';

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
