import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { describe, expect, it } from 'vitest';

const ROOT = path.resolve(import.meta.dirname, '..');
const BP_DIR = path.join(ROOT, 'BP');
const RP_DIR = path.join(ROOT, 'RP');
const MCADDON_PATH = path.join(ROOT, 'dist', 'ArsLulliana_Kircher.mcaddon');
const UUID_V4_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function readZipEntries(buf: Buffer): Map<string, Buffer> {
  let eocdOffset = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i -= 1) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  expect(eocdOffset).toBeGreaterThanOrEqual(0);
  const totalEntries = buf.readUInt16LE(eocdOffset + 10);
  const cdSize = buf.readUInt32LE(eocdOffset + 12);
  const cdOffset = buf.readUInt32LE(eocdOffset + 16);
  expect(cdOffset + cdSize).toBe(eocdOffset);

  const entries = new Map<string, Buffer>();
  let cursor = cdOffset;
  for (let i = 0; i < totalEntries; i += 1) {
    expect(buf.readUInt32LE(cursor)).toBe(0x02014b50);
    const method = buf.readUInt16LE(cursor + 10);
    const expectedCrc = buf.readUInt32LE(cursor + 16);
    const compSize = buf.readUInt32LE(cursor + 20);
    const uncompSize = buf.readUInt32LE(cursor + 24);
    const nameLen = buf.readUInt16LE(cursor + 28);
    const extraLen = buf.readUInt16LE(cursor + 30);
    const commentLen = buf.readUInt16LE(cursor + 32);
    const localOffset = buf.readUInt32LE(cursor + 42);
    const name = buf.subarray(cursor + 46, cursor + 46 + nameLen).toString('utf8');

    expect(buf.readUInt32LE(localOffset)).toBe(0x04034b50);
    const lNameLen = buf.readUInt16LE(localOffset + 26);
    const lExtraLen = buf.readUInt16LE(localOffset + 28);
    const dataStart = localOffset + 30 + lNameLen + lExtraLen;
    const rawComp = buf.subarray(dataStart, dataStart + compSize);
    const data = method === 8 ? zlib.inflateRawSync(rawComp) : rawComp;
    expect(data.length).toBe(uncompSize);
    expect(zlib.crc32(data) >>> 0).toBe(expectedCrc);

    entries.set(name, data);
    cursor += 46 + nameLen + extraLen + commentLen;
  }
  expect(cursor).toBe(cdOffset + cdSize);
  return entries;
}

describe('v3.1 Manifests, Native JSON UI, 256×256 Atlas, 36 Molang Particles, 18 Items & .mcaddon', () => {
  it('validates 5 unique UUID v4 entries, version [3,1,2], BP data+script modules, and 18 items/recipes', () => {
    const bp = JSON.parse(fs.readFileSync(path.join(BP_DIR, 'manifest.json'), 'utf8')) as {
      header: { uuid: string; version: number[] };
      modules: Array<{ uuid: string; type: string }>;
      dependencies: Array<{ uuid?: string; module_name?: string; version: string | number[] }>;
    };
    const rp = JSON.parse(fs.readFileSync(path.join(RP_DIR, 'manifest.json'), 'utf8')) as {
      header: { uuid: string; version: number[] };
      modules: Array<{ uuid: string; type: string }>;
    };

    expect(bp.header.version).toEqual([3, 1, 2]);
    expect(rp.header.version).toEqual([3, 1, 2]);
    expect(bp.modules.some((m) => m.type === 'data')).toBe(true);
    expect(bp.modules.some((m) => m.type === 'script')).toBe(true);

    const uuids = [
      bp.header.uuid,
      ...bp.modules.map((m) => m.uuid),
      rp.header.uuid,
      ...rp.modules.map((m) => m.uuid),
    ];
    expect(uuids).toHaveLength(5);
    for (const u of uuids) expect(UUID_V4_RE.test(u)).toBe(true);
    expect(new Set(uuids).size).toBe(5);

    const items = fs.readdirSync(path.join(BP_DIR, 'items')).filter((f) => f.endsWith('.json'));
    const recipes = fs.readdirSync(path.join(BP_DIR, 'recipes')).filter((f) => f.endsWith('.json'));
    expect(items).toContain('regula_artis.json');
    expect(recipes).toContain('regula_artis.json');
    expect(items).toContain('levitation_cloak.json');
    expect(recipes).toContain('levitation_cloak.json');
    expect(items.length).toBe(18);
    expect(recipes.length).toBe(18);
  });

  it('validates UI PNG dimensions, 256×256 atlas, native JSON UI files, and all 36 Molang GPU particles', () => {
    const checkPng = (relPath: string, expectedW?: number, expectedH?: number): void => {
      const buf = fs.readFileSync(path.join(ROOT, relPath));
      expect(buf.subarray(0, 8).equals(PNG_MAGIC)).toBe(true);
      if (expectedW !== undefined) expect(buf.readUInt32BE(16)).toBe(expectedW);
      if (expectedH !== undefined) expect(buf.readUInt32BE(20)).toBe(expectedH);
    };

    checkPng('BP/pack_icon.png', 64, 64);
    checkPng('RP/pack_icon.png', 64, 64);
    checkPng('RP/textures/items/regula_artis.png', 32, 32);
    checkPng('RP/textures/particle/ars_glyphs.png', 256, 256);
    checkPng('RP/textures/ui/ars_mana_frame.png', 182, 7);
    checkPng('RP/textures/ui/ars_mana_seg.png', 5, 5);
    checkPng('RP/textures/ui/ars_lens_panel.png', 16, 16);
    checkPng('RP/textures/ui/ars_badge_bg.png', 16, 16);

    const uiDefs = JSON.parse(
      fs.readFileSync(path.join(RP_DIR, 'ui', '_ui_defs.json'), 'utf8'),
    ) as {
      ui_defs: string[];
    };
    expect(uiDefs.ui_defs).toContain('ui/ars_magna_hud.json');
    const hudRaw = fs.readFileSync(path.join(RP_DIR, 'ui', 'ars_magna_hud.json'), 'utf8');
    expect(hudRaw).toContain('~01');
    expect(hudRaw).toContain('~36');
    expect(hudRaw).toContain('visibility_changed');
    expect(hudRaw).not.toContain('always_when_visible');
    expect(hudRaw).toContain('#hud_title_text_string');
    expect(hudRaw).toContain('#hud_subtitle_text_string');
    expect(hudRaw).toContain('ars_m:SHOW');
    expect(hudRaw).toContain('ars_l:SHOW');
    expect(hudRaw).not.toContain('active_spell_badge');
    const hudScreenRaw = fs.readFileSync(path.join(RP_DIR, 'ui', 'hud_screen.json'), 'utf8');
    expect(hudScreenRaw).toContain('ars_m:');
    expect(hudScreenRaw).toContain('ars_l:');
    expect(hudScreenRaw).toContain('#hud_subtitle_text_string');

    const particleFiles = fs
      .readdirSync(path.join(RP_DIR, 'particles'))
      .filter((f) => f.endsWith('.json'));
    expect(particleFiles).toHaveLength(36);

    for (const name of particleFiles) {
      const raw = fs.readFileSync(path.join(RP_DIR, 'particles', name), 'utf8');
      expect(raw).not.toMatch(/\bMath\.(sin|cos|floor|abs|pow|sqrt)\b/);
      const parsed = JSON.parse(raw) as {
        format_version: string;
        particle_effect: {
          description: { identifier: string };
          components: Record<string, unknown>;
        };
      };
      expect(parsed.format_version).toBe('1.10.0');
      expect(parsed.particle_effect.description.identifier.startsWith('ars_magna:')).toBe(true);
      const pInit = parsed.particle_effect.components['minecraft:particle_initialization'] as
        | Record<string, unknown>
        | undefined;
      expect(pInit).toBeDefined();
      expect(pInit).not.toHaveProperty('creation_expression');
      expect(typeof pInit?.per_update_expression).toBe('string');
      expect(typeof pInit?.per_render_expression).toBe('string');
    }
  });

  it('validates decompressible dist/ArsLulliana_Kircher.mcaddon archive with v2.0 UI and particles', () => {
    expect(fs.existsSync(MCADDON_PATH)).toBe(true);
    const zipBuf = fs.readFileSync(MCADDON_PATH);
    expect(zipBuf.readUInt32LE(0)).toBe(0x04034b50);
    const entries = readZipEntries(zipBuf);
    expect(entries.has('ArsMagna_BP/manifest.json')).toBe(true);
    expect(entries.has('ArsMagna_BP/items/regula_artis.json')).toBe(true);
    expect(entries.has('ArsMagna_BP/scripts/main.js')).toBe(true);
    expect(entries.has('ArsMagna_RP/ui/hud_screen.json')).toBe(true);
    expect(entries.has('ArsMagna_RP/ui/ars_magna_hud.json')).toBe(true);
    expect(entries.has('ArsMagna_RP/textures/ui/ars_mana_seg.png')).toBe(true);
    expect(entries.has('ArsMagna_RP/particles/solar_sanctuary.json')).toBe(true);
    expect(entries.has('ArsMagna_RP/particles/athanor_furnace.json')).toBe(true);
  });
});
