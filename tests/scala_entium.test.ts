import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  ELEMENT_CONCORDANCE_MULT,
  ELEMENT_CONTRARIETY_MULT,
  getElementalMultiplier,
} from '../src/domain/lullianCanon.js';
import {
  lookupBlockScala,
  lookupEntityScala,
  SCALA_ENTIUM_ENTITY_COUNT,
} from '../src/domain/scalaEntium.js';
import {
  BLAST_FURNACE_SMELT_RECIPES,
  BUILDING_BLOCK_ALLOWLIST,
  CONCRETE_HARDEN_MAP,
  isProtectedBlock,
  PROTECTED_BLOCK_IDS,
  SHEEP_COLOR_TO_WOOL,
  SMOKER_SMELT_RECIPES,
  SOIL_BLOCK_IDS,
} from '../src/runtime/worldTables.js';

const VANILLA_DATA_DIR = path.resolve(
  import.meta.dirname,
  '..',
  'node_modules',
  '@minecraft',
  'vanilla-data',
  'lib',
);

function loadEnumValues(fileName: string): Set<string> {
  const raw = fs.readFileSync(path.join(VANILLA_DATA_DIR, fileName), 'utf8');
  const values = new Set<string>();
  const re = /=\s*"(minecraft:[a-z0-9_]+)"/g;
  for (let match = re.exec(raw); match !== null; match = re.exec(raw)) {
    if (match[1]) values.add(match[1]);
  }
  return values;
}

describe('Scala Entium (60+ vanilla mobs, block taxonomy & 4 Elements)', () => {
  it('catalogs >= 60 authentic vanilla Bedrock mobs with complete rungs and qualities', () => {
    expect(SCALA_ENTIUM_ENTITY_COUNT).toBeGreaterThanOrEqual(60);

    expect(lookupEntityScala('minecraft:allay').rung).toBe('C');
    expect(lookupEntityScala('minecraft:enderman').rung).toBe('D');
    expect(lookupEntityScala('minecraft:villager').rung).toBe('E');
    expect(lookupEntityScala('minecraft:creeper').rung).toBe('F');
    expect(lookupEntityScala('minecraft:cow').rung).toBe('G');
    expect(lookupEntityScala('minecraft:sniffer').rung).toBe('H');
    expect(lookupEntityScala('minecraft:iron_golem').rung).toBe('I');
    expect(lookupEntityScala('minecraft:zombie').rung).toBe('K');
  });

  it('falls back safely via typeFamilies for unlisted mobs', () => {
    const undead = lookupEntityScala('minecraft:custom_lich', ['undead']);
    expect(undead.rung).toBe('K');
    const illager = lookupEntityScala('minecraft:iceologer', ['illager']);
    expect(illager.rung).toBe('E');
    const fish = lookupEntityScala('minecraft:tropical_fish', ['aquatic']);
    expect(fish.rung).toBe('G');
  });

  it('enforces authentic Lullian Contrarietas (1.35x) and Concordantia (1.12x)', () => {
    expect(getElementalMultiplier('Ignis', 'Aqua')).toBe(ELEMENT_CONTRARIETY_MULT);
    expect(getElementalMultiplier('Aqua', 'Ignis')).toBe(1.35);
    expect(getElementalMultiplier('Aer', 'Terra')).toBe(1.35);
    expect(getElementalMultiplier('Terra', 'Aer')).toBe(1.35);
    expect(getElementalMultiplier('Ignis', 'Aer')).toBe(ELEMENT_CONCORDANCE_MULT);
    expect(getElementalMultiplier('Caelum', 'Ignis')).toBe(1.12);
    expect(getElementalMultiplier('Ignis', 'Ignis')).toBe(1.0);
  });

  it('classifies key vanilla blocks accurately for Lens and utilities', () => {
    expect(lookupBlockScala('minecraft:furnace').recommendedCounter).toBe('EEF');
    expect(lookupBlockScala('minecraft:oak_log').recommendedCounter).toBe('HBC');
    expect(lookupBlockScala('minecraft:copper_block').recommendedCounter).toBe('FEG');
    expect(lookupBlockScala('minecraft:red_concrete_powder').recommendedCounter).toBe('FEG');
    expect(lookupBlockScala('minecraft:diamond_ore').recommendedCounter).toBe('DEI');
    expect(lookupBlockScala('minecraft:sculk_sensor').rung).toBe('F');
    expect(lookupBlockScala('minecraft:amethyst_block').rung).toBe('D');
  });

  it('validates Bedrock-native IDs against @minecraft/vanilla-data and guards light_block_0..15', () => {
    const blocks = loadEnumValues('mojang-block.d.ts');
    const items = loadEnumValues('mojang-item.d.ts');
    const entities = loadEnumValues('mojang-entity.d.ts');

    for (const id of PROTECTED_BLOCK_IDS) {
      expect(blocks.has(id) || id === 'minecraft:bed', `Invalid protected block ID: ${id}`).toBe(
        true,
      );
    }
    expect(isProtectedBlock('minecraft:light_block_15')).toBe(true);
    expect(isProtectedBlock('minecraft:crafter')).toBe(true);
    expect(isProtectedBlock('minecraft:chiseled_bookshelf')).toBe(true);
    expect(isProtectedBlock('minecraft:dragon_egg')).toBe(true);

    for (const id of SOIL_BLOCK_IDS) expect(blocks.has(id)).toBe(true);
    for (const id of BUILDING_BLOCK_ALLOWLIST) expect(blocks.has(id)).toBe(true);
    for (const [k, v] of Object.entries(CONCRETE_HARDEN_MAP)) {
      expect(blocks.has(k)).toBe(true);
      expect(blocks.has(v)).toBe(true);
    }
    for (const wool of SHEEP_COLOR_TO_WOOL) expect(items.has(wool)).toBe(true);
    expect(SHEEP_COLOR_TO_WOOL).toHaveLength(16);

    expect(BLAST_FURNACE_SMELT_RECIPES['minecraft:beef']).toBeUndefined();
    expect(SMOKER_SMELT_RECIPES['minecraft:iron_ore']).toBeUndefined();

    for (const mobId of [
      'minecraft:evocation_illager',
      'minecraft:zombie_pigman',
      'minecraft:villager_v2',
      'minecraft:zombie_villager_v2',
    ]) {
      expect(entities.has(mobId)).toBe(true);
      expect(lookupEntityScala(mobId).id).toBe(mobId);
    }
  });
});
