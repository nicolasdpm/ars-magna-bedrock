import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  ALL_V31_ITEM_IDS,
  CHALICE_TRANSMUTATION_MAP,
  computeCloakMitigatedDamage,
  createCloakFlightState,
  evaluateCloakInput,
  stepCloakFlightTick,
} from '../src/domain/arcaneGearCanon.js';
import { DEFAULT_WORLD_CONFIG, sanitizeWorldConfig } from '../src/engine/worldConfig.js';

const ROOT = path.resolve(import.meta.dirname, '..');

describe('Ars Magna v3.1.0 — Levitation Cloak & Hermetic Arsenal', () => {
  it('sanitizes cloakFlightMode cleanly with default "mana"', () => {
    expect(DEFAULT_WORLD_CONFIG.cloakFlightMode).toBe('mana');
    expect(sanitizeWorldConfig({ cloakFlightMode: 'infinite' }).cloakFlightMode).toBe('infinite');
    expect(sanitizeWorldConfig({ cloakFlightMode: 'mana' }).cloakFlightMode).toBe('mana');
    expect(sanitizeWorldConfig({ cloakFlightMode: 'invalid' }).cloakFlightMode).toBe('mana');
  });

  it('implements full hybrid Creative + Elytra flight state machine with mana & infinite modes', () => {
    const s = createCloakFlightState();

    // Double-tap jump enters Creative standing_flight
    evaluateCloakInput(s, 'jump_pressed', true, 10, 100, 'mana', 'fluxus_naturalis');
    evaluateCloakInput(s, 'jump_released', true, 12, 100, 'mana', 'fluxus_naturalis');
    const dbl = evaluateCloakInput(s, 'jump_pressed', false, 15, 100, 'mana', 'fluxus_naturalis');
    expect(dbl.toggledStandingFlight).toBe(true);
    expect(s.mode).toBe('standing_flight');

    // Standing flight drains mana in 'mana' mode
    const drain1 = stepCloakFlightTick(s, 20, false, 100, 'mana', 'fluxus_naturalis');
    expect(drain1.manaDrained).toBe(4);
    expect(drain1.exhaustedMana).toBe(false);

    // Standing flight drains 0 mana in 'infinite' mode
    const free1 = stepCloakFlightTick(s, 20, false, 100, 'infinite', 'fluxus_naturalis');
    expect(free1.manaDrained).toBe(0);

    // Double-tap again exits standing_flight to free gliding (0 mana!)
    evaluateCloakInput(s, 'jump_released', false, 18, 100, 'mana', 'fluxus_naturalis');
    const exit = evaluateCloakInput(s, 'jump_pressed', false, 20, 100, 'mana', 'fluxus_naturalis');
    evaluateCloakInput(s, 'jump_released', false, 21, 100, 'mana', 'fluxus_naturalis');
    const exit2 = evaluateCloakInput(s, 'jump_pressed', false, 23, 100, 'mana', 'fluxus_naturalis');
    expect(exit.startedBoost).toBe(false);
    expect(exit2.toggledStandingFlight).toBe(true);
    expect(s.mode).toBe('gliding');

    const glideTick = stepCloakFlightTick(s, 20, false, 100, 'mana', 'fluxus_naturalis');
    expect(glideTick.manaDrained).toBe(0);

    // Hold Jump while gliding -> glide_boost (costs 3 mana/s)
    const boost = evaluateCloakInput(s, 'jump_pressed', false, 40, 100, 'mana', 'fluxus_naturalis');
    expect(boost.startedBoost).toBe(true);
    expect(s.mode).toBe('glide_boost');
    const boostTick = stepCloakFlightTick(s, 20, false, 100, 'mana', 'fluxus_naturalis');
    expect(boostTick.manaDrained).toBe(3);

    // Mana exhaustion drops safely to gliding with slow_falling safety
    const exhaust = stepCloakFlightTick(s, 20, false, 1, 'mana', 'fluxus_naturalis');
    expect(exhaust.exhaustedMana).toBe(true);
    expect(exhaust.applySlowFallingSafety).toBe(true);
    expect(s.mode).toBe('gliding');

    // Touching ground resets to grounded
    const land = stepCloakFlightTick(s, 2, true, 50, 'mana', 'fluxus_naturalis');
    expect(land.nextMode).toBe('grounded');
    expect(s.mode).toBe('grounded');
  });

  it('cancels 100% of fall damage and mitigates 65% of projectile damage', () => {
    expect(computeCloakMitigatedDamage(12, 'fall')).toBe(0);
    expect(computeCloakMitigatedDamage(10, 'projectile')).toBe(3.5);
    expect(computeCloakMitigatedDamage(8, 'other')).toBe(8);
  });

  it('defines endgame Levitation Cloak recipe requiring 2x Elytra, Nether Star, Netherite & Quintessence', () => {
    const recipe = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'BP', 'recipes', 'levitation_cloak.json'), 'utf8'),
    ) as {
      'minecraft:recipe_shaped': {
        pattern: string[];
        key: Record<string, { item: string }>;
        result: { item: string; count: number };
      };
    };
    const r = recipe['minecraft:recipe_shaped'];
    expect(r.result.item).toBe('ars_magna:levitation_cloak');
    const grid = r.pattern.join('');
    const countItem = (itemId: string): number =>
      [...grid].filter((ch) => r.key[ch]?.item === itemId).length;

    expect(countItem('minecraft:elytra')).toBe(2);
    expect(countItem('minecraft:nether_star')).toBe(1);
    expect(countItem('minecraft:netherite_ingot')).toBe(2);
    expect(countItem('ars_magna:quintessence_crystal')).toBe(2);
    expect(countItem('minecraft:phantom_membrane')).toBe(2);
  });

  it('registers all 12 new v3.1 items and chalice transmutations cleanly', () => {
    expect(ALL_V31_ITEM_IDS).toHaveLength(12);
    expect(CHALICE_TRANSMUTATION_MAP['minecraft:raw_iron']).toBe('minecraft:iron_ingot');
    expect(CHALICE_TRANSMUTATION_MAP['minecraft:amethyst_shard']).toBe(
      'ars_magna:quintessence_crystal',
    );
    expect(
      fs.existsSync(path.join(ROOT, 'RP', 'models', 'entity', 'levitation_cloak.geo.json')),
    ).toBe(true);
    expect(
      fs.existsSync(path.join(ROOT, 'RP', 'animations', 'levitation_cloak.animation.json')),
    ).toBe(true);
    expect(fs.existsSync(path.join(ROOT, 'RP', 'attachables', 'levitation_cloak.json'))).toBe(true);
  });
});
