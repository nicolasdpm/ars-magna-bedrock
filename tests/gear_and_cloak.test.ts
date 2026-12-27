import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { describe, expect, it } from 'vitest';
import {
  ALL_V31_ITEM_IDS,
  CHALICE_TRANSMUTATION_MAP,
  computeCloakMitigatedDamage,
  computeElytraBoostVector,
  createCloakFlightState,
  evaluateNativeCloakJump,
  stepNativeCloakTick,
} from '../src/domain/arcaneGearCanon.js';
import { ALL_ARS_ITEM_IDS, ITEM_LORE_CATALOG } from '../src/domain/itemLoreCatalog.js';
import { DEFAULT_WORLD_CONFIG, sanitizeWorldConfig } from '../src/engine/worldConfig.js';
import type { BlockSnapshot, Vec3, WorldActionPort } from '../src/runtime/worldTables.js';
import { fellNaturalTreeBFS, veinMineBFS } from '../src/runtime/worldUtilities.js';

const ROOT = path.resolve(import.meta.dirname, '..');

function decodePngAlphaValues(filePath: string): number[] {
  const buf = fs.readFileSync(filePath);
  let pos = 8;
  let width = 0;
  let height = 0;
  const idatChunks: Buffer[] = [];
  while (pos < buf.length) {
    const len = buf.readUInt32BE(pos);
    const type = buf.subarray(pos + 4, pos + 8).toString('ascii');
    const data = buf.subarray(pos + 8, pos + 8 + len);
    if (type === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
    } else if (type === 'IDAT') {
      idatChunks.push(data);
    } else if (type === 'IEND') {
      break;
    }
    pos += 12 + len;
  }
  const raw = zlib.inflateSync(Buffer.concat(idatChunks));
  const stride = width * 4;
  const alphas: number[] = [];
  for (let y = 0; y < height; y += 1) {
    const rowStart = y * (1 + stride);
    expect(raw[rowStart]).toBe(0); // filter None
    for (let x = 0; x < width; x += 1) {
      alphas.push(raw[rowStart + 1 + x * 4 + 3] ?? 0);
    }
  }
  return alphas;
}

function createFakeBlockPort(blocks: Map<string, BlockSnapshot>) {
  const broken: { loc: Vec3; smelted: string | null }[] = [];
  const placed: { loc: Vec3; typeId: string }[] = [];
  const queued: (() => void)[] = [];
  const key = (v: Vec3) => `${Math.floor(v.x)},${Math.floor(v.y)},${Math.floor(v.z)}`;

  const port = {
    getBlock(loc: Vec3): BlockSnapshot | null {
      return blocks.get(key(loc)) ?? { typeId: 'minecraft:air', location: loc };
    },
    breakBlockWithDrop(loc: Vec3, smeltedItemId: string | null): boolean {
      const k = key(loc);
      const b = blocks.get(k);
      if (!b || b.typeId === 'minecraft:air') return false;
      broken.push({ loc, smelted: smeltedItemId });
      blocks.set(k, { typeId: 'minecraft:air', location: loc });
      return true;
    },
    setBlockType(loc: Vec3, typeId: string): boolean {
      placed.push({ loc, typeId });
      blocks.set(key(loc), { typeId, location: loc });
      return true;
    },
    enqueueBlockWork(tasks: readonly (() => void)[]): void {
      queued.push(...tasks);
    },
  } as unknown as WorldActionPort;

  return { port, broken, placed, queued };
}

describe('Ars Magna v3.1.2 — Consecrated Native Elytra, Hermetic Arsenal, Lore & Pixel Integrity', () => {
  it('sanitizes cloakFlightMode cleanly with default "mana"', () => {
    expect(DEFAULT_WORLD_CONFIG.cloakFlightMode).toBe('mana');
    expect(sanitizeWorldConfig({ cloakFlightMode: 'infinite' }).cloakFlightMode).toBe('infinite');
    expect(sanitizeWorldConfig({ cloakFlightMode: 'mana' }).cloakFlightMode).toBe('mana');
    expect(sanitizeWorldConfig({ cloakFlightMode: 'invalid' }).cloakFlightMode).toBe('mana');
  });

  it('covers all 18 Ars Magna items in ITEM_LORE_CATALOG with >= 3 non-empty lines', () => {
    expect(ALL_ARS_ITEM_IDS).toHaveLength(18);
    for (const id of ALL_ARS_ITEM_IDS) {
      const lines = ITEM_LORE_CATALOG[id];
      expect(lines).toBeDefined();
      expect(lines?.length ?? 0).toBeGreaterThanOrEqual(3);
      for (const line of lines ?? []) {
        expect(line.trim().length).toBeGreaterThan(0);
      }
    }
  });

  it('tracks native Elytra gliding (0 mana), Jump boost (6 mana/s), and native mayfly flight (8 mana/s)', () => {
    const s = createCloakFlightState();

    // Grounded double-tap flags attemptedStandingFlight ONLY (never fakes gliding/flying!)
    const t1 = evaluateNativeCloakJump(
      s,
      'jump_pressed',
      false,
      false,
      10,
      100,
      'mana',
      'fluxus_naturalis',
    );
    expect(t1.attemptedStandingFlight).toBe(false);
    expect(t1.startedBoost).toBe(false);
    evaluateNativeCloakJump(s, 'jump_released', false, false, 12, 100, 'mana', 'fluxus_naturalis');
    const t2 = evaluateNativeCloakJump(
      s,
      'jump_pressed',
      false,
      false,
      15,
      100,
      'mana',
      'fluxus_naturalis',
    );
    expect(t2.attemptedStandingFlight).toBe(true);
    expect(s.mode).toBe('grounded');

    // Non-flying/non-gliding tick returns grounded, 0 mana, no boost
    const idleTick = stepNativeCloakTick(
      s,
      4,
      false,
      false,
      false,
      100,
      'mana',
      'fluxus_naturalis',
    );
    expect(idleTick.nextMode).toBe('grounded');
    expect(idleTick.manaDrained).toBe(0);
    expect(idleTick.applyBoost).toBe(false);

    // Native mayfly flight drains 8 Mana/s in 'mana' mode and 0 in 'infinite' / 'infinitus'
    const flyDrain = stepNativeCloakTick(
      s,
      20,
      true,
      false,
      false,
      100,
      'mana',
      'fluxus_naturalis',
    );
    expect(flyDrain.nextMode).toBe('standing_flight');
    expect(flyDrain.manaDrained).toBe(8);
    expect(flyDrain.exhaustedMana).toBe(false);
    expect(flyDrain.applyBoost).toBe(false);
    expect(flyDrain.revokeMayfly).toBe(false);

    const flyFree = stepNativeCloakTick(
      s,
      20,
      true,
      false,
      false,
      100,
      'infinite',
      'fluxus_naturalis',
    );
    expect(flyFree.manaDrained).toBe(0);

    const flyInfinitus = stepNativeCloakTick(s, 20, true, false, false, 100, 'mana', 'infinitus');
    expect(flyInfinitus.manaDrained).toBe(0);

    // Native mayfly exhaustion revokes mayfly cleanly
    const flyExhaust = stepNativeCloakTick(
      s,
      20,
      true,
      false,
      false,
      4,
      'mana',
      'fluxus_naturalis',
    );
    expect(flyExhaust.exhaustedMana).toBe(true);
    expect(flyExhaust.revokeMayfly).toBe(true);
    expect(s.mode).toBe('grounded');

    // Native Elytra gliding without holding Jump costs 0 Mana and applies NO boost
    const glideFree = stepNativeCloakTick(
      s,
      20,
      false,
      true,
      false,
      100,
      'mana',
      'fluxus_naturalis',
    );
    expect(glideFree.nextMode).toBe('gliding');
    expect(glideFree.manaDrained).toBe(0);
    expect(glideFree.applyBoost).toBe(false);

    // Native Elytra gliding WITH Jump held boosts and drains 6 Mana/s
    const boostStart = evaluateNativeCloakJump(
      s,
      'jump_pressed',
      true,
      false,
      40,
      100,
      'mana',
      'fluxus_naturalis',
    );
    expect(boostStart.startedBoost).toBe(true);
    expect(s.mode).toBe('glide_boost');

    const boostTick = stepNativeCloakTick(
      s,
      20,
      false,
      true,
      true,
      100,
      'mana',
      'fluxus_naturalis',
    );
    expect(boostTick.nextMode).toBe('glide_boost');
    expect(boostTick.manaDrained).toBe(6);
    expect(boostTick.applyBoost).toBe(true);
    expect(boostTick.exhaustedMana).toBe(false);

    // Boost exhaustion drops cleanly back to free native Elytra gliding (no mayfly revoke)
    const boostExhaust = stepNativeCloakTick(
      s,
      20,
      false,
      true,
      true,
      2,
      'mana',
      'fluxus_naturalis',
    );
    expect(boostExhaust.exhaustedMana).toBe(true);
    expect(boostExhaust.revokeMayfly).toBe(false);
    expect(boostExhaust.applyBoost).toBe(false);
    expect(boostExhaust.nextMode).toBe('gliding');

    // Releasing Jump during boost stops boost back to gliding
    evaluateNativeCloakJump(s, 'jump_pressed', true, false, 60, 50, 'mana', 'fluxus_naturalis');
    const boostStop = evaluateNativeCloakJump(
      s,
      'jump_released',
      true,
      false,
      65,
      50,
      'mana',
      'fluxus_naturalis',
    );
    expect(boostStop.stoppedBoost).toBe(true);
    expect(s.mode).toBe('gliding');
  });

  it('computes native Elytra boost vector aligned with viewDir and clamped vertical [0.08, 0.56]', () => {
    const level = computeElytraBoostVector({ x: 0, y: 0, z: 1 });
    expect(level.horizontal.x).toBe(0);
    expect(level.horizontal.z).toBeCloseTo(0.72, 4);
    expect(level.vertical).toBeCloseTo(0.16, 4);

    const dive = computeElytraBoostVector({ x: 1, y: -1, z: 0 });
    expect(dive.horizontal.x).toBeCloseTo(0.72, 4);
    expect(dive.vertical).toBe(0.08);

    const climb = computeElytraBoostVector({ x: 0, y: 1, z: 0 });
    expect(climb.vertical).toBe(0.56);
  });

  it('fells natural tree and replants sapling even when playerBreakBlock seed is already air', () => {
    const blocks = new Map<string, BlockSnapshot>();
    const set = (x: number, y: number, z: number, typeId: string) =>
      blocks.set(`${x},${y},${z}`, { typeId, location: { x, y, z } });

    set(0, -1, 0, 'minecraft:dirt');
    set(0, 0, 0, 'minecraft:air'); // already broken by playerBreakBlock!
    set(0, 1, 0, 'minecraft:oak_log');
    set(0, 2, 0, 'minecraft:oak_log');
    set(0, 3, 0, 'minecraft:oak_log');
    set(1, 3, 0, 'minecraft:oak_leaves');
    set(-1, 3, 0, 'minecraft:oak_leaves');
    set(0, 3, 1, 'minecraft:oak_leaves');
    set(0, 4, 0, 'minecraft:oak_leaves');

    const { port, broken, placed } = createFakeBlockPort(blocks);
    const res = fellNaturalTreeBFS(
      { x: 0, y: 0, z: 0 },
      DEFAULT_WORLD_CONFIG,
      port,
      true,
      'minecraft:oak_log',
    );
    expect(res.blockedReason).toBeNull();
    expect(broken).toHaveLength(3);
    expect(res.felled).toBe(4);
    expect(res.replanted).toBe(true);
    expect(placed[0]?.typeId).toBe('minecraft:oak_sapling');
  });

  it('vein-mines 26-connected diagonal ores with auto-smelt even when seed is already air', () => {
    const blocks = new Map<string, BlockSnapshot>();
    const set = (x: number, y: number, z: number, typeId: string) =>
      blocks.set(`${x},${y},${z}`, { typeId, location: { x, y, z } });

    set(0, 0, 0, 'minecraft:air'); // already broken by playerBreakBlock!
    set(1, 1, 0, 'minecraft:iron_ore'); // diagonal neighbor!
    set(2, 1, 1, 'minecraft:iron_ore'); // second diagonal neighbor!

    const { port, broken } = createFakeBlockPort(blocks);
    const count = veinMineBFS(
      { x: 0, y: 0, z: 0 },
      true,
      12,
      DEFAULT_WORLD_CONFIG,
      port,
      'minecraft:iron_ore',
    );
    expect(count).toBe(2);
    expect(broken.every((b) => b.smelted === 'minecraft:iron_ingot')).toBe(true);
  });

  it('cancels 100% of fall damage and mitigates 65% of projectile damage', () => {
    expect(computeCloakMitigatedDamage(12, 'fall')).toBe(0);
    expect(computeCloakMitigatedDamage(10, 'projectile')).toBe(3.5);
    expect(computeCloakMitigatedDamage(8, 'other')).toBe(8);
  });

  it('defines endgame Levitation Cloak recipe, animation controller, and zero translucent halo pixels on all 12 v3.1 icons', () => {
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

    expect(ALL_V31_ITEM_IDS).toHaveLength(12);
    expect(CHALICE_TRANSMUTATION_MAP['minecraft:raw_iron']).toBe('minecraft:iron_ingot');

    // Verify Animation Controller exists and checks query.is_flying
    const ctrlPath = path.join(
      ROOT,
      'RP',
      'animation_controllers',
      'levitation_cloak.animation_controllers.json',
    );
    expect(fs.existsSync(ctrlPath)).toBe(true);
    const ctrlRaw = fs.readFileSync(ctrlPath, 'utf8');
    expect(() => JSON.parse(ctrlRaw)).not.toThrow();
    expect(ctrlRaw).toContain('query.is_flying');

    // Verify ZERO semi-transparent halo pixels (0 < alpha < 255) on all 12 v3.1 PNG icons
    for (const fullId of ALL_V31_ITEM_IDS) {
      const slug = fullId.replace('ars_magna:', '');
      const iconPath = path.join(ROOT, 'RP', 'textures', 'items', `${slug}.png`);
      expect(fs.existsSync(iconPath)).toBe(true);
      const alphas = decodePngAlphaValues(iconPath);
      const translucent = alphas.filter((a) => a > 0 && a < 255);
      expect(translucent.length, `${slug}.png must have zero translucent halo pixels`).toBe(0);
    }
  });
});
