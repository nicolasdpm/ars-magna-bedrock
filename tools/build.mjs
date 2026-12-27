import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import esbuild from 'esbuild';

const ROOT = path.resolve(import.meta.dirname, '..');
const BP_DIR = path.join(ROOT, 'BP');
const RP_DIR = path.join(ROOT, 'RP');
const DIST_DIR = path.join(ROOT, 'dist');
const OUT_SCRIPT = path.join(BP_DIR, 'scripts', 'main.js');
const OUT_MCADDON = path.join(DIST_DIR, 'ArsLulliana_Kircher.mcaddon');

const UUID_V4_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function crc32Table() {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let c = i;
    for (let k = 0; k < 8; k += 1) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
}

const CRC_TABLE = crc32Table();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    const byte = buf[i] ?? 0;
    c = (CRC_TABLE[(c ^ byte) & 0xff] ?? 0) ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function collectFilesRecursive(dir, baseDir = dir) {
  const results = [];
  if (!fs.existsSync(dir)) return results;
  const entries = fs
    .readdirSync(dir, { withFileTypes: true })
    .sort((a, b) => a.name.localeCompare(b.name));
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFilesRecursive(full, baseDir));
    } else if (entry.isFile()) {
      results.push({
        absPath: full,
        relPath: path.relative(baseDir, full).replaceAll('\\', '/'),
      });
    }
  }
  return results;
}

function createZipBuffer(entries) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.zipPath, 'utf8');
    const raw = entry.data;
    const compressed = zlib.deflateRawSync(raw, { level: 9 });
    const checksum = crc32(raw);

    // Local File Header (30 bytes + name)
    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4); // version needed
    localHeader.writeUInt16LE(0x0800, 6); // UTF-8 filename flag
    localHeader.writeUInt16LE(8, 8); // deflate
    localHeader.writeUInt16LE(0, 10); // mod time (fixed deterministic)
    localHeader.writeUInt16LE(0x5421, 12); // mod date (fixed deterministic)
    localHeader.writeUInt32LE(checksum, 14);
    localHeader.writeUInt32LE(compressed.length, 18);
    localHeader.writeUInt32LE(raw.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);

    localParts.push(localHeader, nameBuf, compressed);

    // Central Directory Header (46 bytes + name)
    const cdHeader = Buffer.alloc(46);
    cdHeader.writeUInt32LE(0x02014b50, 0);
    cdHeader.writeUInt16LE(20, 4); // version made by
    cdHeader.writeUInt16LE(20, 6); // version needed
    cdHeader.writeUInt16LE(0x0800, 8); // UTF-8 filename flag
    cdHeader.writeUInt16LE(8, 10); // deflate
    cdHeader.writeUInt16LE(0, 12); // mod time
    cdHeader.writeUInt16LE(0x5421, 14); // mod date
    cdHeader.writeUInt32LE(checksum, 16);
    cdHeader.writeUInt32LE(compressed.length, 20);
    cdHeader.writeUInt32LE(raw.length, 24);
    cdHeader.writeUInt16LE(nameBuf.length, 28);
    cdHeader.writeUInt16LE(0, 30); // extra len
    cdHeader.writeUInt16LE(0, 32); // comment len
    cdHeader.writeUInt16LE(0, 34); // disk start
    cdHeader.writeUInt16LE(0, 36); // internal attrs
    cdHeader.writeUInt32LE(0, 38); // external attrs
    cdHeader.writeUInt32LE(offset, 42);

    centralParts.push(cdHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + compressed.length;
  }

  const centralDirBuf = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralDirBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralDirBuf, eocd]);
}

function assertValidPng(filePath, expectedWidth, expectedHeight) {
  if (!fs.existsSync(filePath)) {
    throw new Error(`Missing texture PNG: ${filePath}`);
  }
  const buf = fs.readFileSync(filePath);
  if (buf.length < 24 || !buf.subarray(0, 8).equals(PNG_MAGIC)) {
    throw new Error(`Invalid PNG header: ${filePath}`);
  }
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  if (expectedWidth !== undefined && width !== expectedWidth) {
    throw new Error(
      `Unexpected PNG width for ${filePath}: got ${width}, expected ${expectedWidth}`,
    );
  }
  if (expectedHeight !== undefined && height !== expectedHeight) {
    throw new Error(
      `Unexpected PNG height for ${filePath}: got ${height}, expected ${expectedHeight}`,
    );
  }
}

function validateJsonTree(dir) {
  const files = collectFilesRecursive(dir).filter((f) => f.relPath.endsWith('.json'));
  for (const file of files) {
    const raw = fs.readFileSync(file.absPath, 'utf8');
    try {
      JSON.parse(raw);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      throw new Error(`Invalid JSON in ${file.absPath}: ${msg}`);
    }
  }
  return files.length;
}

function validateManifests() {
  const bpManifestPath = path.join(BP_DIR, 'manifest.json');
  const rpManifestPath = path.join(RP_DIR, 'manifest.json');
  const bp = JSON.parse(fs.readFileSync(bpManifestPath, 'utf8'));
  const rp = JSON.parse(fs.readFileSync(rpManifestPath, 'utf8'));

  const bpModules = Array.isArray(bp?.modules) ? bp.modules : [];
  if (!bpModules.some((m) => m?.type === 'data')) {
    throw new Error('BP manifest missing required "data" module for custom items and recipes.');
  }
  if (!bpModules.some((m) => m?.type === 'script')) {
    throw new Error('BP manifest missing required "script" module.');
  }

  const uuids = [
    bp?.header?.uuid,
    ...bpModules.map((m) => m?.uuid),
    rp?.header?.uuid,
    ...(rp?.modules ?? []).map((m) => m?.uuid),
  ];

  if (uuids.length !== 5) {
    throw new Error(`Expected 5 UUID v4 entries across BP/RP manifests, got ${uuids.length}`);
  }
  for (const u of uuids) {
    if (typeof u !== 'string' || !UUID_V4_RE.test(u)) {
      throw new Error(`Invalid UUID v4 in manifests: ${String(u)}`);
    }
  }
  if (new Set(uuids).size !== uuids.length) {
    throw new Error('Duplicate UUID found across BP/RP manifests.');
  }

  const rpDep = (bp?.dependencies ?? []).find((d) => d?.uuid === rp?.header?.uuid);
  if (!rpDep) {
    throw new Error('BP manifest does not reference RP header UUID in dependencies.');
  }
  if (JSON.stringify(rpDep.version) !== JSON.stringify(rp.header.version)) {
    throw new Error('BP -> RP dependency version mismatch.');
  }
  return uuids.length;
}

function validateParticlesAndTextures() {
  const itemTexPath = path.join(RP_DIR, 'textures', 'item_texture.json');
  const itemTex = JSON.parse(fs.readFileSync(itemTexPath, 'utf8'));
  const texData = itemTex?.texture_data ?? {};
  const texKeys = Object.keys(texData);
  if (texKeys.length < 6) {
    throw new Error(`Expected >= 6 item textures in item_texture.json, got ${texKeys.length}`);
  }
  for (const key of texKeys) {
    const texRel = texData[key]?.textures;
    if (typeof texRel !== 'string') {
      throw new Error(`Invalid texture entry for ${key}`);
    }
    assertValidPng(path.join(RP_DIR, `${texRel}.png`));
  }

  assertValidPng(path.join(BP_DIR, 'pack_icon.png'));
  assertValidPng(path.join(RP_DIR, 'pack_icon.png'));
  assertValidPng(path.join(RP_DIR, 'textures', 'particle', 'ars_glyphs.png'), 256, 256);
  assertValidPng(path.join(RP_DIR, 'textures', 'ui', 'ars_mana_frame.png'), 182, 7);
  assertValidPng(path.join(RP_DIR, 'textures', 'ui', 'ars_mana_seg.png'), 5, 5);
  assertValidPng(path.join(RP_DIR, 'textures', 'ui', 'ars_lens_panel.png'), 16, 16);
  assertValidPng(path.join(RP_DIR, 'textures', 'ui', 'ars_badge_bg.png'), 16, 16);

  const uiDefsPath = path.join(RP_DIR, 'ui', '_ui_defs.json');
  const hudPath = path.join(RP_DIR, 'ui', 'ars_magna_hud.json');
  const hudScreenPath = path.join(RP_DIR, 'ui', 'hud_screen.json');
  if (!fs.existsSync(uiDefsPath) || !fs.existsSync(hudPath) || !fs.existsSync(hudScreenPath)) {
    throw new Error('Missing native JSON UI files in RP/ui/.');
  }
  const hudRaw = fs.readFileSync(hudPath, 'utf8');
  const hudScreenRaw = fs.readFileSync(hudScreenPath, 'utf8');
  if (
    !hudRaw.includes('~01') ||
    !hudRaw.includes('~36') ||
    !hudRaw.includes('visibility_changed') ||
    hudRaw.includes('always_when_visible') ||
    !hudRaw.includes('ars_m:SHOW') ||
    !hudRaw.includes('ars_l:SHOW') ||
    !hudRaw.includes('#hud_title_text_string') ||
    !hudRaw.includes('#hud_subtitle_text_string') ||
    !hudScreenRaw.includes('#hud_subtitle_text_string')
  ) {
    throw new Error(
      'RP/ui/ars_magna_hud.json or hud_screen.json failed isolated title/subtitle HUD validation.',
    );
  }

  const bpItemCount = collectFilesRecursive(path.join(BP_DIR, 'items')).filter((f) =>
    f.relPath.endsWith('.json'),
  ).length;
  const bpRecipeCount = collectFilesRecursive(path.join(BP_DIR, 'recipes')).filter((f) =>
    f.relPath.endsWith('.json'),
  ).length;
  if (bpItemCount < 18 || bpRecipeCount < 18) {
    throw new Error(
      `Expected >= 18 items & recipes, got items=${bpItemCount}, recipes=${bpRecipeCount}`,
    );
  }
  assertValidPng(path.join(RP_DIR, 'textures', 'entity', 'levitation_cloak.png'), 64, 32);
  assertValidPng(
    path.join(RP_DIR, 'textures', 'models', 'armor', 'ars_magna_armor_layer_1.png'),
    64,
    32,
  );
  assertValidPng(
    path.join(RP_DIR, 'textures', 'models', 'armor', 'ars_magna_armor_layer_2.png'),
    64,
    32,
  );
  const attachableCount = collectFilesRecursive(path.join(RP_DIR, 'attachables')).filter((f) =>
    f.relPath.endsWith('.json'),
  ).length;
  if (attachableCount < 4) {
    throw new Error(`Expected >= 4 attachables, got ${attachableCount}`);
  }
  const cloakAnimPath = path.join(RP_DIR, 'animations', 'levitation_cloak.animation.json');
  if (!fs.existsSync(cloakAnimPath)) {
    throw new Error('Missing RP/animations/levitation_cloak.animation.json');
  }
  const cloakAnimRaw = fs.readFileSync(cloakAnimPath, 'utf8');
  if (/\bMath\.(sin|cos|floor|abs|pow|sqrt)\b/.test(cloakAnimRaw)) {
    throw new Error('Capitalized JS Math.* found in levitation_cloak.animation.json');
  }
  const cloakCtrlPath = path.join(
    RP_DIR,
    'animation_controllers',
    'levitation_cloak.animation_controllers.json',
  );
  if (!fs.existsSync(cloakCtrlPath)) {
    throw new Error('Missing RP/animation_controllers/levitation_cloak.animation_controllers.json');
  }
  const cloakCtrlRaw = fs.readFileSync(cloakCtrlPath, 'utf8');
  if (!cloakCtrlRaw.includes('query.is_flying')) {
    throw new Error('Animation controller missing query.is_flying transition');
  }
  if (/\bMath\.(sin|cos|floor|abs|pow|sqrt)\b/.test(cloakCtrlRaw)) {
    throw new Error('Capitalized JS Math.* found in levitation_cloak.animation_controllers.json');
  }

  const particleDir = path.join(RP_DIR, 'particles');
  const particleFiles = collectFilesRecursive(particleDir).filter((f) =>
    f.relPath.endsWith('.json'),
  );
  if (particleFiles.length < 36) {
    throw new Error(`Expected >= 36 Molang GPU particles, got ${particleFiles.length}`);
  }

  for (const pf of particleFiles) {
    const raw = fs.readFileSync(pf.absPath, 'utf8');
    if (/\bMath\.(sin|cos|floor|abs|pow|sqrt)\b/.test(raw)) {
      throw new Error(`Capitalized JS Math.* found in Molang particle ${pf.relPath}`);
    }
    const parsed = JSON.parse(raw);
    const tex = parsed?.particle_effect?.description?.basic_render_parameters?.texture;
    if (typeof tex !== 'string') {
      throw new Error(`Missing particle texture reference in ${pf.relPath}`);
    }
    assertValidPng(path.join(RP_DIR, `${tex}.png`));

    const particleInit = parsed?.particle_effect?.components?.['minecraft:particle_initialization'];
    if (particleInit && Object.hasOwn(particleInit, 'creation_expression')) {
      throw new Error(
        `Particle ${pf.relPath} uses unsupported creation_expression inside minecraft:particle_initialization (use per_update_expression/per_render_expression).`,
      );
    }

    if (/\bmath\.pi\b|\b3\.14159\b/i.test(raw)) {
      throw new Error(`Suspicious radian/pi literal found in Molang particle ${pf.relPath}`);
    }
    const exprSources = [
      parsed?.particle_effect?.components?.['minecraft:emitter_initialization']
        ?.creation_expression ?? '',
      particleInit?.per_update_expression ?? '',
      particleInit?.per_render_expression ?? '',
    ];
    for (const expr of exprSources) {
      if (typeof expr !== 'string') continue;
      for (const inputVar of [
        'custom_color',
        'r',
        'g',
        'b',
        'r2',
        'g2',
        'b2',
        'radius',
        'spin',
        'arms',
        'range',
        'dir_x',
        'dir_y',
        'dir_z',
        'height',
        'glyph_u',
        'glyph_v',
      ]) {
        const overwriteRe = new RegExp(`(?:variable|v)\\.${inputVar}\\s*=[^=]`);
        if (overwriteRe.test(expr)) {
          throw new Error(
            `Particle ${pf.relPath} overwrites MolangVariableMap input variable.${inputVar}`,
          );
        }
      }
    }
  }
  return { textures: texKeys.length, particles: particleFiles.length };
}

async function runBuild() {
  fs.mkdirSync(path.dirname(OUT_SCRIPT), { recursive: true });
  fs.mkdirSync(DIST_DIR, { recursive: true });

  const buildResult = await esbuild.build({
    entryPoints: [path.join(ROOT, 'src', 'main.ts')],
    outfile: OUT_SCRIPT,
    bundle: true,
    format: 'esm',
    target: 'es2022',
    platform: 'neutral',
    external: ['@minecraft/server', '@minecraft/server-ui'],
    sourcemap: false,
    minify: true,
    legalComments: 'none',
    logLevel: 'warning',
  });

  if (buildResult.warnings.length > 0) {
    throw new Error(`esbuild emitted ${buildResult.warnings.length} warning(s).`);
  }

  const bpJsonCount = validateJsonTree(BP_DIR);
  const rpJsonCount = validateJsonTree(RP_DIR);
  const uuidCount = validateManifests();
  const assets = validateParticlesAndTextures();

  const bpFiles = collectFilesRecursive(BP_DIR).map((f) => ({
    zipPath: `ArsMagna_BP/${f.relPath}`,
    data: fs.readFileSync(f.absPath),
  }));
  const rpFiles = collectFilesRecursive(RP_DIR).map((f) => ({
    zipPath: `ArsMagna_RP/${f.relPath}`,
    data: fs.readFileSync(f.absPath),
  }));

  const zipBuffer = createZipBuffer([...bpFiles, ...rpFiles]);
  fs.writeFileSync(OUT_MCADDON, zipBuffer);

  const sha256 = crypto.createHash('sha256').update(zipBuffer).digest('hex').slice(0, 16);
  const scriptSize = fs.statSync(OUT_SCRIPT).size;
  process.stdout.write(
    `${[
      '[build] Ars Magna Bedrock Add-on empacotado com sucesso!',
      `  Bundle JS : BP/scripts/main.js (${scriptSize} bytes, 0 warnings)`,
      `  JSONs     : BP=${bpJsonCount}, RP=${rpJsonCount}`,
      `  UUIDs v4  : ${uuidCount} distintos (BP -> RP validado)`,
      `  Assets    : ${assets.textures} item PNGs, ${assets.particles} partículas Molang GPU`,
      `  Pacote    : dist/ArsLulliana_Kircher.mcaddon (${zipBuffer.length} bytes, sha256:${sha256}...)`,
    ].join('\n')}\n`,
  );
}

runBuild().catch((err) => {
  const msg = err instanceof Error ? err.message : String(err);
  process.stderr.write(`[build] FAILED: ${msg}\n`);
  process.exit(1);
});
