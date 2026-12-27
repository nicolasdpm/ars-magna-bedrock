import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { describe, expect, it } from 'vitest';
import {
  ALL_V31_ITEM_IDS,
  CHALICE_TRANSMUTATION_MAP,
  computeCloakFlightVector,
  computeCloakMitigatedDamage,
  createCloakFlightState,
  evaluateCloakInput,
  stepCloakFlightTick,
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

describe('Ars Magna v3.1.1 — Levitation Cloak, Hermetic Arsenal, Lore & Pixel Integrity', () => {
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

  it('NEVER activates gliding on a normal jump from ground; only on falling double-press or high fall', () => {
    const s = createCloakFlightState();

    // Jump pressed right as player lifts off (isOnGround already false, vy = +0.42!)
    const j1 = evaluateCloakInput(
      s,
      'jump_pressed',
      false,
      10,
      100,
      'mana',
      'fluxus_naturalis',
      0.42,
    );
    expect(j1.startedGliding).toBe(false);
    expect(s.mode).toBe('grounded');

    // Slight fall while still holding jump on a 1-block jump (vy = -0.25 > -0.52) -> still grounded!
    const hop = stepCloakFlightTick(s, 2, false, 100, 'mana', 'fluxus_naturalis', false, 12, -0.25);
    expect(hop.nextMode).toBe('grounded');
    expect(s.mode).toBe('grounded');

    // Releasing jump and pressing again too early while rising does NOT glide
    evaluateCloakInput(s, 'jump_released', false, 13, 100, 'mana', 'fluxus_naturalis', 0.2);
    const early = evaluateCloakInput(
      s,
      'jump_pressed',
      false,
      25,
      100,
      'mana',
      'fluxus_naturalis',
      0.05,
    );
    expect(early.startedGliding).toBe(false);
    expect(s.mode).toBe('grounded');

    // Pressing jump again after >= 5 ticks airborne while genuinely falling (vy = -0.22) opens glide!
    evaluateCloakInput(s, 'jump_released', false, 26, 100, 'mana', 'fluxus_naturalis', -0.05);
    const glide = evaluateCloakInput(
      s,
      'jump_pressed',
      false,
      38,
      100,
      'mana',
      'fluxus_naturalis',
      -0.22,
    );
    expect(glide.startedGliding).toBe(true);
    expect(s.mode).toBe('gliding');

    // High fall (>2 blocks, vy = -0.60) while holding jump auto-opens gliding safely
    const s2 = createCloakFlightState();
    evaluateCloakInput(s2, 'jump_pressed', true, 10, 100, 'mana', 'fluxus_naturalis', 0.0);
    const autoGlide = stepCloakFlightTick(
      s2,
      2,
      false,
      100,
      'mana',
      'fluxus_naturalis',
      false,
      30,
      -0.6,
    );
    expect(autoGlide.nextMode).toBe('gliding');
    expect(s2.mode).toBe('gliding');
  });

  it('implements full hybrid Creative + Elytra flight state machine with native mayfly mana drain & launch grace', () => {
    const s = createCloakFlightState();

    // Double-tap jump enters Creative standing_flight
    evaluateCloakInput(s, 'jump_pressed', true, 10, 100, 'mana', 'fluxus_naturalis', 0);
    evaluateCloakInput(s, 'jump_released', true, 12, 100, 'mana', 'fluxus_naturalis', 0);
    const dbl = evaluateCloakInput(
      s,
      'jump_pressed',
      false,
      15,
      100,
      'mana',
      'fluxus_naturalis',
      0.3,
    );
    expect(dbl.toggledStandingFlight).toBe(true);
    expect(s.mode).toBe('standing_flight');

    // Launch grace window keeps standing_flight even if player is still briefly onGround
    const grace = stepCloakFlightTick(s, 2, true, 100, 'mana', 'fluxus_naturalis', false, 20, 0);
    expect(grace.nextMode).toBe('standing_flight');

    // Native mayfly flight ALWAYS captures standing_flight and drains mana in 'mana' mode
    const sNative = createCloakFlightState();
    const nativeDrain = stepCloakFlightTick(
      sNative,
      20,
      false,
      100,
      'mana',
      'fluxus_naturalis',
      true,
      50,
      0,
    );
    expect(nativeDrain.nextMode).toBe('standing_flight');
    expect(nativeDrain.manaDrained).toBe(4);
    expect(nativeDrain.exhaustedMana).toBe(false);

    // Native flight drains 0 in 'infinite' mode
    const nativeFree = stepCloakFlightTick(
      sNative,
      20,
      false,
      100,
      'infinite',
      'fluxus_naturalis',
      true,
      70,
      0,
    );
    expect(nativeFree.manaDrained).toBe(0);

    // Standing flight exhaustion falls back safely to gliding with slow_falling safety
    const exhaust = stepCloakFlightTick(s, 20, false, 1, 'mana', 'fluxus_naturalis', true, 90, 0);
    expect(exhaust.exhaustedMana).toBe(true);
    expect(exhaust.applySlowFallingSafety).toBe(true);
    expect(s.mode).toBe('gliding');

    // Touching ground after launch grace resets to grounded
    const land = stepCloakFlightTick(s, 2, true, 50, 'mana', 'fluxus_naturalis', false, 200, 0);
    expect(land.nextMode).toBe('grounded');
  });

  it('computes strafe vectors correctly (move.x = +1 LEFT, move.x = -1 RIGHT)', () => {
    const zero = { x: 0, y: 0, z: 0 };

    // Facing South (+Z): left is East (+X), right is West (-X)
    const southLeft = computeCloakFlightVector(
      { x: 0, y: 0, z: 1 },
      { x: 1, y: 0 },
      'standing_flight',
      false,
      false,
      zero,
    );
    expect(southLeft.horizontal.x).toBeGreaterThan(0);

    const southRight = computeCloakFlightVector(
      { x: 0, y: 0, z: 1 },
      { x: -1, y: 0 },
      'standing_flight',
      false,
      false,
      zero,
    );
    expect(southRight.horizontal.x).toBeLessThan(0);

    // Facing North (-Z): left is West (-X), right is East (+X)
    const northLeft = computeCloakFlightVector(
      { x: 0, y: 0, z: -1 },
      { x: 1, y: 0 },
      'standing_flight',
      false,
      false,
      zero,
    );
    expect(northLeft.horizontal.x).toBeLessThan(0);

    const northRight = computeCloakFlightVector(
      { x: 0, y: 0, z: -1 },
      { x: -1, y: 0 },
      'standing_flight',
      false,
      false,
      zero,
    );
    expect(northRight.horizontal.x).toBeGreaterThan(0);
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
