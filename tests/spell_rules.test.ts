import { describe, expect, it } from 'vitest';
import { getAllSpells } from '../src/engine/combinatorialEngine.js';
import { createPlayerArcaneState } from '../src/engine/focusSystem.js';
import { DEFAULT_WORLD_CONFIG } from '../src/engine/worldConfig.js';
import { loadGrimoireState } from '../src/persistence/grimoireStorage.js';
import { executeSpell } from '../src/runtime/spellExecutor.js';
import type { EntitySnapshot } from '../src/runtime/worldTables.js';
import { InMemoryPropertyStore, MockWorldPort } from './mockWorldPort.js';

function castPrimary(variant: string, port: MockWorldPort, allowPvP = false) {
  const spell = getAllSpells().find(
    (s) => s.polarity === 'forward' && s.primaryOp.variant === variant,
  );
  if (!spell) throw new Error(`No spell with primaryOp ${variant}`);
  const store = new InMemoryPropertyStore();
  return executeSpell(spell, createPlayerArcaneState(), loadGrimoireState(store), store, port, {
    config: { ...DEFAULT_WORLD_CONFIG, allowPvP },
  });
}

function aimedAt(typeId: string): EntitySnapshot {
  return {
    id: 'aimed',
    typeId,
    location: { x: 0, y: 64, z: 6 },
    isPlayer: typeId === 'minecraft:player',
    isHostile: false,
    isUndead: false,
    isItem: false,
    typeFamilies: [],
  };
}

describe('swap_position respects allowPvP', () => {
  it.each([
    ['minecraft:player', false, false],
    ['minecraft:player', true, true],
    ['minecraft:cow', false, true],
    ['minecraft:villager_v2', false, true],
  ])('aiming at %s with allowPvP=%s swaps: %s', (typeId, allowPvP, swaps) => {
    const port = new MockWorldPort();
    port.entities = [aimedAt(typeId)];
    castPrimary('swap_position', port, allowPvP);
    expect(port.teleportedEntities.includes('aimed')).toBe(swaps);
    expect(port.playerLocation.z === 6).toBe(swaps);
  });
});
