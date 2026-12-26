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
  // Locate EOCD record from the end and validate Central Directory + CRC32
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
    // Validate CRC32 using zlib's built-in crc32 (Node 22.2+)
    expect(zlib.crc32(data) >>> 0).toBe(expectedCrc);

    entries.set(name, data);
    cursor += 46 + nameLen + extraLen + commentLen;
  }
  expect(cursor).toBe(cdOffset + cdSize);
  return entries;
}

describe('Manifests, Assets, Molang GPU Particles & .mcaddon Package', () => {
  it('validates 5 unique UUID v4 entries, BP data+script modules, and BP -> RP cross-dependency', () => {
    const bp = JSON.parse(fs.readFileSync(path.join(BP_DIR, 'manifest.json'), 'utf8')) as {
      header: { uuid: string; version: number[]; min_engine_version: number[] };
      modules: Array<{ uuid: string; type: string; entry?: string }>;
      dependencies: Array<{ uuid?: string; module_name?: string; version: string | number[] }>;
    };
    const rp = JSON.parse(fs.readFileSync(path.join(RP_DIR, 'manifest.json'), 'utf8')) as {
      header: { uuid: string; version: number[] };
      modules: Array<{ uuid: string; type: string }>;
    };

    expect(bp.modules.some((m) => m.type === 'data')).toBe(true);
    expect(bp.modules.some((m) => m.type === 'script')).toBe(true);

    const uuids = [
      bp.header.uuid,
      ...bp.modules.map((m) => m.uuid),
      rp.header.uuid,
      ...rp.modules.map((m) => m.uuid),
    ];
    expect(uuids).toHaveLength(5);
    for (const u of uuids) {
      expect(UUID_V4_RE.test(u)).toBe(true);
    }
    expect(new Set(uuids).size).toBe(5);

    const rpDep = bp.dependencies.find((d) => d.uuid === rp.header.uuid);
    expect(rpDep).toBeDefined();
    expect(rpDep?.version).toEqual(rp.header.version);
    expect(bp.dependencies.some((d) => d.module_name === '@minecraft/server')).toBe(true);
    expect(bp.dependencies.some((d) => d.module_name === '@minecraft/server-ui')).toBe(true);
  });

  it('validates PNG signatures and all 6 Molang GPU particles', () => {
    const requiredPngs = [
      path.join(BP_DIR, 'pack_icon.png'),
      path.join(RP_DIR, 'pack_icon.png'),
      path.join(RP_DIR, 'textures', 'items', 'lullian_astrolabe.png'),
      path.join(RP_DIR, 'textures', 'items', 'kircher_codex.png'),
      path.join(RP_DIR, 'textures', 'items', 'focus_wand.png'),
      path.join(RP_DIR, 'textures', 'items', 'epistemic_lens.png'),
      path.join(RP_DIR, 'textures', 'items', 'quintessence_crystal.png'),
      path.join(RP_DIR, 'textures', 'particle', 'ars_glyphs.png'),
    ];
    for (const file of requiredPngs) {
      const buf = fs.readFileSync(file);
      expect(buf.subarray(0, 8).equals(PNG_MAGIC)).toBe(true);
    }

    const requiredParticles = [
      'lullian_wheel.json',
      'hermetic_polygon.json',
      'kircher_beam.json',
      'epilogism_wave.json',
      'double_helix.json',
      'glyph_sigil_burst.json',
    ];
    for (const name of requiredParticles) {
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
      if (name === 'kircher_beam.json') {
        expect(typeof pInit?.per_render_expression).toBe('string');
      }
    }
  });

  it('validates compiled BP/scripts/main.js and decompressible dist/ArsLulliana_Kircher.mcaddon archive', () => {
    expect(fs.existsSync(MCADDON_PATH)).toBe(true);
    const zipBuf = fs.readFileSync(MCADDON_PATH);
    expect(zipBuf.readUInt32LE(0)).toBe(0x04034b50);
    const entries = readZipEntries(zipBuf);
    expect(entries.has('ArsMagna_BP/manifest.json')).toBe(true);
    expect(entries.has('ArsMagna_BP/scripts/main.js')).toBe(true);
    expect(entries.has('ArsMagna_RP/manifest.json')).toBe(true);
    expect(entries.has('ArsMagna_RP/texts/pt_BR.lang')).toBe(true);
    expect(entries.has('ArsMagna_RP/particles/lullian_wheel.json')).toBe(true);

    const bpManifestText = entries.get('ArsMagna_BP/manifest.json')?.toString('utf8') ?? '';
    expect(() => JSON.parse(bpManifestText)).not.toThrow();
    const rpManifestText = entries.get('ArsMagna_RP/manifest.json')?.toString('utf8') ?? '';
    expect(() => JSON.parse(rpManifestText)).not.toThrow();
    const mainJs = entries.get('ArsMagna_BP/scripts/main.js')?.toString('utf8') ?? '';
    expect(mainJs.length).toBeGreaterThan(10000);
    expect(mainJs).toContain('@minecraft/server');
    expect(mainJs).toContain('@minecraft/server-ui');
  });
});
