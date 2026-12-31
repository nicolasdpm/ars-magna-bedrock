import type { Player } from '@minecraft/server';
import { describe, expect, it } from 'vitest';
import {
  CHALICE_COMMON_MANA_COST,
  CHALICE_NOBLE_COOLDOWN_TICKS,
  CHALICE_NOBLE_INPUTS,
  CHALICE_NOBLE_MANA_COST,
  CHALICE_TRANSMUTATION_MAP,
  ITEM_IDS_V31,
} from '../src/domain/arcaneGearCanon.js';
import { ITEM_LORE_CATALOG } from '../src/domain/itemLoreCatalog.js';
import { createPlayerArcaneState } from '../src/engine/focusSystem.js';
import { DEFAULT_WORLD_CONFIG } from '../src/engine/worldConfig.js';
import { handleArcaneGearUse } from '../src/runtime/arcaneGear.js';
import type { MinecraftWorldPort } from '../src/runtime/minecraftPort.js';
import { MockWorldPort } from './mockWorldPort.js';

function setup(offhand: string, amount = 64) {
  const received: string[] = [];
  const port = new MockWorldPort();
  port.offhandItem = { typeId: offhand, amount };
  const player = {
    id: 'p1',
    isSneaking: true,
    location: { x: 0, y: 64, z: 0 },
    getViewDirection: () => ({ x: 0, y: 0, z: 1 }),
    getComponent: () => ({
      container: { addItem: (item: { typeId: string }) => void received.push(item.typeId) },
    }),
    playSound: () => undefined,
    onScreenDisplay: { setActionBar: (msg: string) => port.setActionBar(msg) },
  } as unknown as Player;
  const arcane = createPlayerArcaneState();
  const use = (tick: number) =>
    handleArcaneGearUse(
      ITEM_IDS_V31.transmutationChalice,
      player,
      arcane,
      port as unknown as MinecraftWorldPort,
      DEFAULT_WORLD_CONFIG,
      tick,
      100,
    );
  return { arcane, port, received, use };
}

describe('Chalice transmutation is paid for', () => {
  it('charges noble mana and makes the player wait before the next golden apple', () => {
    const { arcane, port, received, use } = setup('minecraft:apple');
    use(1000);
    expect(received).toEqual(['minecraft:golden_apple']);
    expect(arcane.focus).toBe(100 - CHALICE_NOBLE_MANA_COST);

    arcane.focus = 100;
    use(1000 + CHALICE_NOBLE_COOLDOWN_TICKS - 1);
    expect(received).toHaveLength(1);
    expect(port.offhandItem?.amount).toBe(63);
    expect(arcane.focus).toBe(100);

    use(1000 + CHALICE_NOBLE_COOLDOWN_TICKS);
    expect(received).toHaveLength(2);
  });

  it('keeps the item when mana is short, and common transmutations have no wait', () => {
    const { arcane, port, received, use } = setup('minecraft:raw_iron');
    arcane.focus = CHALICE_COMMON_MANA_COST * 2 + 5;
    use(1);
    use(2);
    use(3);
    expect(received).toEqual(['minecraft:iron_ingot', 'minecraft:iron_ingot']);
    expect(port.offhandItem?.amount).toBe(62);
    expect(arcane.focus).toBe(5);
  });

  it('only prices known inputs, and the item lore quotes the current prices', () => {
    for (const id of CHALICE_NOBLE_INPUTS) expect(CHALICE_TRANSMUTATION_MAP[id]).toBeDefined();
    const lore = (ITEM_LORE_CATALOG[ITEM_IDS_V31.transmutationChalice] ?? []).join('\n');
    expect(lore).toContain(`Comum: ${CHALICE_COMMON_MANA_COST} Mana`);
    expect(lore).toContain(
      `Nobre: ${CHALICE_NOBLE_MANA_COST} Mana, ${CHALICE_NOBLE_COOLDOWN_TICKS / 20}s`,
    );
  });

  it('costs zero mana in Creative mode and refunds mana if offhand consumption fails', () => {
    const port = new MockWorldPort();
    port.offhandItem = { typeId: 'minecraft:apple', amount: 1 };
    const received: string[] = [];
    const creativePlayer = {
      id: 'p_creative',
      isSneaking: true,
      location: { x: 0, y: 64, z: 0 },
      getGameMode: () => 'Creative',
      getViewDirection: () => ({ x: 0, y: 0, z: 1 }),
      getComponent: () => ({
        container: { addItem: (item: { typeId: string }) => void received.push(item.typeId) },
      }),
      playSound: () => undefined,
      onScreenDisplay: { setActionBar: (msg: string) => port.setActionBar(msg) },
    } as unknown as Player;
    const arcane = createPlayerArcaneState();
    arcane.focus = 0;
    handleArcaneGearUse(
      ITEM_IDS_V31.transmutationChalice,
      creativePlayer,
      arcane,
      port as unknown as MinecraftWorldPort,
      DEFAULT_WORLD_CONFIG,
      100,
      100,
    );
    expect(received).toEqual(['minecraft:golden_apple']);
    expect(arcane.focus).toBe(0);

    // Refund if consumeOffhandItem fails
    const survivalPort = new MockWorldPort();
    survivalPort.offhandItem = { typeId: 'minecraft:raw_iron', amount: 1 };
    survivalPort.consumeOffhandItem = () => false;
    const survivalReceived: string[] = [];
    const survivalPlayer = {
      id: 'p_surv',
      isSneaking: true,
      location: { x: 0, y: 64, z: 0 },
      getGameMode: () => 'Survival',
      getViewDirection: () => ({ x: 0, y: 0, z: 1 }),
      getComponent: () => ({
        container: {
          addItem: (item: { typeId: string }) => void survivalReceived.push(item.typeId),
        },
      }),
      playSound: () => undefined,
      onScreenDisplay: { setActionBar: (msg: string) => survivalPort.setActionBar(msg) },
    } as unknown as Player;
    const survArcane = createPlayerArcaneState();
    survArcane.focus = 40;
    handleArcaneGearUse(
      ITEM_IDS_V31.transmutationChalice,
      survivalPlayer,
      survArcane,
      survivalPort as unknown as MinecraftWorldPort,
      DEFAULT_WORLD_CONFIG,
      100,
      100,
    );
    expect(survivalReceived).toEqual([]);
    expect(survArcane.focus).toBe(40);
  });
});
