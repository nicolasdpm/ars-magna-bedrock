import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import {
  buildUiFiles,
  generateGlyphAtlas256,
  generateParticles18,
  generateRegulaArtisTexture,
  generateUiTextures,
} from './v2_assets_ext.mjs';
import { generateParticlesExtra18, stampExtendedAtlasCells } from './v3_particles_ext.mjs';
import {
  buildV31ItemTexturesMap,
  generateV31GearAssets,
  V31_LANG_EN,
  V31_LANG_PT,
} from './v31_gear_assets.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const BP_DIR = path.join(ROOT, 'BP');
const RP_DIR = path.join(ROOT, 'RP');
const UUIDS_PATH = path.join(ROOT, 'tools', 'manifest_uuids.json');

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const UUID_V4_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const DEG = Math.PI / 180;

// ---------------------------------------------------------------------------
// Deterministic Pure PNG RGBA Encoder
// ---------------------------------------------------------------------------

function buildCrc32Table() {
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

const CRC_TABLE = buildCrc32Table();

function crc32(buffer) {
  let c = 0xffffffff;
  for (let i = 0; i < buffer.length; i += 1) {
    const byte = buffer[i] ?? 0;
    c = (CRC_TABLE[(c ^ byte) & 0xff] ?? 0) ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makePngChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function encodePngRgba(width, height, rgba) {
  const stride = width * 4;
  const raw = Buffer.alloc(height * (1 + stride));
  for (let y = 0; y < height; y += 1) {
    const rowOut = y * (1 + stride);
    raw[rowOut] = 0; // filter type: None
    const rowIn = y * stride;
    raw.set(rgba.subarray(rowIn, rowIn + stride), rowOut + 1);
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // color type: RGBA
  ihdr[10] = 0; // compression method
  ihdr[11] = 0; // filter method
  ihdr[12] = 0; // interlace method

  const compressed = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    PNG_SIGNATURE,
    makePngChunk('IHDR', ihdr),
    makePngChunk('IDAT', compressed),
    makePngChunk('IEND', Buffer.alloc(0)),
  ]);
}

// ---------------------------------------------------------------------------
// Rasterizer Helpers
// ---------------------------------------------------------------------------

function clamp(value, min, max) {
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function mixRgb(c1, c2, t) {
  const u = clamp(t, 0, 1);
  return [
    Math.round(lerp(c1[0], c2[0], u)),
    Math.round(lerp(c1[1], c2[1], u)),
    Math.round(lerp(c1[2], c2[2], u)),
  ];
}

function distToSegment(px, py, ax, ay, bx, by) {
  const abx = bx - ax;
  const aby = by - ay;
  const lenSq = abx * abx + aby * aby;
  if (lenSq <= 1e-8) return Math.hypot(px - ax, py - ay);
  const t = clamp(((px - ax) * abx + (py - ay) * aby) / lenSq, 0, 1);
  const qx = ax + abx * t;
  const qy = ay + aby * t;
  return Math.hypot(px - qx, py - qy);
}

function pointInPolygon(px, py, verts) {
  let inside = false;
  for (let i = 0, j = verts.length - 1; i < verts.length; j = i, i += 1) {
    const vi = verts[i];
    const vj = verts[j];
    const intersect =
      vi[1] > py !== vj[1] > py && px < ((vj[0] - vi[0]) * (py - vi[1])) / (vj[1] - vi[1]) + vi[0];
    if (intersect) inside = !inside;
  }
  return inside;
}

function regularPolygon(cx, cy, radius, sides, startDeg = -90) {
  const pts = [];
  for (let i = 0; i < sides; i += 1) {
    const a = (startDeg + (i * 360) / sides) * DEG;
    pts.push([cx + Math.cos(a) * radius, cy + Math.sin(a) * radius]);
  }
  return pts;
}

function metallicGold(nx, ny, boost = 0) {
  // Top-left directional light: [-0.7, -0.7]
  const shade = clamp(0.5 - nx * 0.42 - ny * 0.42 + boost, 0, 1);
  if (shade > 0.72) return mixRgb([212, 175, 55], [255, 243, 176], (shade - 0.72) / 0.28);
  if (shade > 0.35) return mixRgb([152, 114, 24], [212, 175, 55], (shade - 0.35) / 0.37);
  return mixRgb([84, 58, 12], [152, 114, 24], shade / 0.35);
}

class Canvas {
  constructor(width, height) {
    this.width = width;
    this.height = height;
    this.data = new Uint8ClampedArray(width * height * 4);
  }

  setPixel(x, y, r, g, b, a = 255) {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    if (ix < 0 || iy < 0 || ix >= this.width || iy >= this.height) return;
    const idx = (iy * this.width + ix) * 4;
    this.data[idx] = clamp(Math.round(r), 0, 255);
    this.data[idx + 1] = clamp(Math.round(g), 0, 255);
    this.data[idx + 2] = clamp(Math.round(b), 0, 255);
    this.data[idx + 3] = clamp(Math.round(a), 0, 255);
  }

  blendPixel(x, y, r, g, b, alphaNorm) {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    if (ix < 0 || iy < 0 || ix >= this.width || iy >= this.height) return;
    const sa = clamp(alphaNorm, 0, 1);
    if (sa <= 0.001) return;
    const idx = (iy * this.width + ix) * 4;
    const da = (this.data[idx + 3] ?? 0) / 255;
    const outA = sa + da * (1 - sa);
    if (outA <= 0.001) return;
    this.data[idx] = Math.round((r * sa + (this.data[idx] ?? 0) * da * (1 - sa)) / outA);
    this.data[idx + 1] = Math.round((g * sa + (this.data[idx + 1] ?? 0) * da * (1 - sa)) / outA);
    this.data[idx + 2] = Math.round((b * sa + (this.data[idx + 2] ?? 0) * da * (1 - sa)) / outA);
    this.data[idx + 3] = Math.round(outA * 255);
  }

  drawSegment(ax, ay, bx, by, width, color, alpha = 1, feather = 0.7) {
    const half = width * 0.5;
    const pad = Math.ceil(half + feather + 1);
    const x0 = Math.max(0, Math.floor(Math.min(ax, bx) - pad));
    const x1 = Math.min(this.width - 1, Math.ceil(Math.max(ax, bx) + pad));
    const y0 = Math.max(0, Math.floor(Math.min(ay, by) - pad));
    const y1 = Math.min(this.height - 1, Math.ceil(Math.max(ay, by) + pad));
    for (let y = y0; y <= y1; y += 1) {
      for (let x = x0; x <= x1; x += 1) {
        const d = distToSegment(x + 0.5, y + 0.5, ax, ay, bx, by);
        const cov = clamp((half + feather * 0.5 - d) / feather, 0, 1);
        if (cov > 0) this.blendPixel(x, y, color[0], color[1], color[2], cov * alpha);
      }
    }
  }

  drawCircle(cx, cy, radius, color, alpha = 1, feather = 0.8) {
    const pad = Math.ceil(radius + feather + 1);
    const x0 = Math.max(0, Math.floor(cx - pad));
    const x1 = Math.min(this.width - 1, Math.ceil(cx + pad));
    const y0 = Math.max(0, Math.floor(cy - pad));
    const y1 = Math.min(this.height - 1, Math.ceil(cy + pad));
    for (let y = y0; y <= y1; y += 1) {
      for (let x = x0; x <= x1; x += 1) {
        const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
        const cov = clamp((radius + feather * 0.5 - d) / feather, 0, 1);
        if (cov > 0) this.blendPixel(x, y, color[0], color[1], color[2], cov * alpha);
      }
    }
  }

  drawRing(cx, cy, innerR, outerR, colorFn, alpha = 1, feather = 0.7) {
    const pad = Math.ceil(outerR + feather + 1);
    const x0 = Math.max(0, Math.floor(cx - pad));
    const x1 = Math.min(this.width - 1, Math.ceil(cx + pad));
    const y0 = Math.max(0, Math.floor(cy - pad));
    const y1 = Math.min(this.height - 1, Math.ceil(cy + pad));
    for (let y = y0; y <= y1; y += 1) {
      for (let x = x0; x <= x1; x += 1) {
        const dx = x + 0.5 - cx;
        const dy = y + 0.5 - cy;
        const d = Math.hypot(dx, dy);
        if (d < innerR - feather || d > outerR + feather) continue;
        const cIn = clamp((d - (innerR - feather * 0.5)) / feather, 0, 1);
        const cOut = clamp((outerR + feather * 0.5 - d) / feather, 0, 1);
        const cov = Math.min(cIn, cOut);
        if (cov > 0) {
          const c = typeof colorFn === 'function' ? colorFn(dx, dy, d) : colorFn;
          this.blendPixel(x, y, c[0], c[1], c[2], cov * alpha);
        }
      }
    }
  }

  drawGlow(cx, cy, radius, color, strength = 1, power = 2.0) {
    const pad = Math.ceil(radius + 1);
    const x0 = Math.max(0, Math.floor(cx - pad));
    const x1 = Math.min(this.width - 1, Math.ceil(cx + pad));
    const y0 = Math.max(0, Math.floor(cy - pad));
    const y1 = Math.min(this.height - 1, Math.ceil(cy + pad));
    for (let y = y0; y <= y1; y += 1) {
      for (let x = x0; x <= x1; x += 1) {
        const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
        if (d >= radius) continue;
        const t = 1 - d / radius;
        const a = t ** power * strength;
        this.blendPixel(x, y, color[0], color[1], color[2], a);
      }
    }
  }

  drawPolygonOutline(verts, width, color, alpha = 1, feather = 0.7) {
    for (let i = 0; i < verts.length; i += 1) {
      const a = verts[i];
      const b = verts[(i + 1) % verts.length];
      this.drawSegment(a[0], a[1], b[0], b[1], width, color, alpha, feather);
    }
  }

  fillPolygon(verts, colorFn, alpha = 1) {
    let minX = this.width;
    let maxX = 0;
    let minY = this.height;
    let maxY = 0;
    for (const v of verts) {
      minX = Math.min(minX, Math.floor(v[0]));
      maxX = Math.max(maxX, Math.ceil(v[0]));
      minY = Math.min(minY, Math.floor(v[1]));
      maxY = Math.max(maxY, Math.ceil(v[1]));
    }
    minX = Math.max(0, minX);
    minY = Math.max(0, minY);
    maxX = Math.min(this.width - 1, maxX);
    maxY = Math.min(this.height - 1, maxY);
    for (let y = minY; y <= maxY; y += 1) {
      for (let x = minX; x <= maxX; x += 1) {
        if (pointInPolygon(x + 0.5, y + 0.5, verts)) {
          const c = typeof colorFn === 'function' ? colorFn(x, y) : colorFn;
          this.blendPixel(x, y, c[0], c[1], c[2], alpha);
        }
      }
    }
  }

  toPngBuffer() {
    return encodePngRgba(this.width, this.height, this.data);
  }
}

// ---------------------------------------------------------------------------
// Texture Generators
// ---------------------------------------------------------------------------

function generateAstrolabeTexture() {
  const c = new Canvas(32, 32);
  const cx = 16;
  const cy = 17.5;

  // Suspension ring (throne) at top
  c.drawRing(cx, 3.8, 1.3, 3.0, (dx, dy) => metallicGold(dx / 3.2, dy / 3.2, 0.08), 1, 0.55);
  c.drawRing(cx, 3.8, 2.8, 3.55, [58, 39, 9], 0.9, 0.55);

  // Dark outer bevel rim
  c.drawRing(cx, cy, 12.6, 13.7, [58, 39, 9], 1, 0.55);

  // Deep celestial blue interior
  for (let y = 0; y < 32; y += 1) {
    for (let x = 0; x < 32; x += 1) {
      const dx = x + 0.5 - cx;
      const dy = y + 0.5 - cy;
      const d = Math.hypot(dx, dy);
      if (d <= 12.8) {
        const radial = d / 12.8;
        let base = mixRgb([29, 75, 143], [9, 22, 52], radial ** 1.15);
        // Subtle celestial grid curves inside inner disc
        if (d < 10.2) {
          const ringHint = Math.abs(d - 5.2) < 0.35 || Math.abs(d - 8.4) < 0.32;
          const crossHint = Math.abs(dx) < 0.35 || Math.abs(dy) < 0.35;
          if (ringHint || crossHint) base = mixRgb(base, [64, 132, 204], 0.35);
        }
        // Subtle inner rim ambient occlusion right beneath outer brass ring
        if (d > 9.3 && d < 10.6) {
          base = mixRgb(base, [4, 10, 26], ((d - 9.3) / 1.3) * 0.65);
        }
        c.setPixel(x, y, base[0], base[1], base[2], 255);
      }
    }
  }

  // Subtle Figura T engraved triangle inside blue field
  const triVerts = regularPolygon(cx, cy, 7.6, 3, -90);
  c.drawPolygonOutline(triVerts, 0.9, [196, 162, 62], 0.72, 0.65);

  // Outer golden brass ring with chamfered highlight & inner shadow
  c.drawRing(
    cx,
    cy,
    10.1,
    12.9,
    (dx, dy, d) => {
      const nx = dx / Math.max(d, 0.001);
      const ny = dy / Math.max(d, 0.001);
      const bevel = d > 11.9 ? 0.14 : d < 10.9 ? -0.18 : 0.04;
      return metallicGold(nx, ny, bevel);
    },
    1,
    0.55,
  );
  c.drawRing(cx, cy, 9.8, 10.3, [76, 52, 12], 0.85, 0.5);

  // 9 radial markings (B..K every 40 degrees)
  for (let i = 0; i < 9; i += 1) {
    const ang = (-90 + i * 40) * DEG;
    const x1 = cx + Math.cos(ang) * 10.4;
    const y1 = cy + Math.sin(ang) * 10.4;
    const x2 = cx + Math.cos(ang) * 12.5;
    const y2 = cy + Math.sin(ang) * 12.5;
    c.drawSegment(x1, y1, x2, y2, 0.7, [72, 48, 10], 0.9, 0.45);
    // Bright cardinal pip on inner celestial track
    const px = cx + Math.cos(ang) * 8.4;
    const py = cy + Math.sin(ang) * 8.4;
    c.drawCircle(px, py, 0.85, i % 3 === 0 ? [168, 245, 255] : [255, 243, 176], 1, 0.5);
  }

  // Inner concentric brass ring
  c.drawRing(
    cx,
    cy,
    5.6,
    6.9,
    (dx, dy, d) => metallicGold(dx / Math.max(d, 0.001), dy / Math.max(d, 0.001), 0.08),
    1,
    0.55,
  );

  // Central luminous core & bezel
  c.drawGlow(cx, cy, 5.2, [110, 224, 255], 0.65, 2.0);
  c.drawRing(
    cx,
    cy,
    2.4,
    3.5,
    (dx, dy, d) => metallicGold(dx / Math.max(d, 0.001), dy / Math.max(d, 0.001), 0.16),
    1,
    0.5,
  );
  c.drawCircle(cx, cy, 2.35, [120, 232, 255], 1, 0.55);
  c.drawCircle(cx, cy, 1.45, [255, 250, 220], 1, 0.5);
  c.setPixel(15, 17, 255, 255, 255, 255);
  c.setPixel(16, 17, 255, 255, 255, 255);
  c.setPixel(15, 18, 225, 252, 255, 255);

  return c.toPngBuffer();
}

function generateCodexTexture() {
  const c = new Canvas(32, 32);

  // Outer silhouette shadow border (x: 4..27, y: 3..29)
  for (let y = 3; y <= 29; y += 1) {
    for (let x = 4; x <= 27; x += 1) {
      if ((x === 4 || x === 27) && (y === 3 || y === 29)) continue;
      c.setPixel(x, y, 36, 12, 16, 255);
    }
  }

  // Aged parchment page block along bottom (y: 26..28) & thin right edge (x: 25..26)
  for (let y = 26; y <= 28; y += 1) {
    for (let x = 6; x <= 26; x += 1) {
      const tone = y === 27 ? [232, 214, 172] : y === 26 ? [184, 162, 120] : [206, 186, 144];
      const lineMod = x % 3 === 0 ? -8 : 0;
      c.setPixel(x, y, tone[0] + lineMod, tone[1] + lineMod, tone[2] + lineMod, 255);
    }
  }
  for (let y = 5; y <= 27; y += 1) {
    const shade = y % 2 === 0 ? [224, 206, 164] : [196, 176, 134];
    c.setPixel(26, y, shade[0], shade[1], shade[2], 255);
  }

  // Reinforced crimson spine (x: 5..8, y: 4..27)
  for (let y = 4; y <= 27; y += 1) {
    for (let x = 5; x <= 8; x += 1) {
      const col =
        x === 5 ? [64, 12, 22] : x === 6 ? [112, 22, 38] : x === 7 ? [136, 28, 46] : [56, 10, 18];
      c.setPixel(x, y, col[0], col[1], col[2], 255);
    }
  }
  // Raised gold binding ribs on spine
  for (const ry of [7, 12, 17, 22]) {
    for (let x = 5; x <= 8; x += 1) {
      const g = x === 7 ? [255, 240, 168] : x === 6 ? [212, 175, 55] : [132, 96, 20];
      c.setPixel(x, ry, g[0], g[1], g[2], 255);
      c.setPixel(x, ry + 1, 92, 62, 12, 255);
    }
  }

  // Crimson leather front cover (x: 9..25, y: 4..25)
  for (let y = 4; y <= 25; y += 1) {
    for (let x = 9; x <= 25; x += 1) {
      const nx = (x - 17) / 8;
      const ny = (y - 14.5) / 10.5;
      const distEdge = Math.min(x - 9, 25 - x, y - 4, 25 - y);
      const radial = clamp(Math.hypot(nx, ny), 0, 1.3);
      let col = mixRgb([146, 30, 50], [78, 12, 25], radial / 1.3);
      if (nx < -0.2 && ny < -0.2) col = mixRgb(col, [172, 42, 62], 0.25);
      if (distEdge === 0) col = mixRgb(col, [48, 8, 16], 0.5);
      c.setPixel(x, y, col[0], col[1], col[2], 255);
    }
  }

  // Inner gold cover border
  for (let x = 10; x <= 24; x += 1) {
    const topCol = metallicGold((x - 17) / 12, -0.7, 0.14);
    const botCol = metallicGold((x - 17) / 12, 0.7, -0.05);
    c.setPixel(x, 5, topCol[0], topCol[1], topCol[2], 255);
    c.setPixel(x, 24, botCol[0], botCol[1], botCol[2], 255);
  }
  for (let y = 5; y <= 24; y += 1) {
    const leftCol = metallicGold(-0.5, (y - 14.5) / 12, 0.06);
    const rightCol = metallicGold(0.7, (y - 14.5) / 12, -0.04);
    c.setPixel(10, y, leftCol[0], leftCol[1], leftCol[2], 255);
    c.setPixel(24, y, rightCol[0], rightCol[1], rightCol[2], 255);
  }

  // Gold corner protectors (cantoneiras)
  const corners = [
    [9, 4, 1, 1],
    [25, 4, -1, 1],
    [9, 25, 1, -1],
    [25, 25, -1, -1],
  ];
  for (const [cx, cy, dx, dy] of corners) {
    const col = dx < 0 && dy < 0 ? [178, 138, 34] : [245, 214, 108];
    const shade = [132, 96, 20];
    c.setPixel(cx, cy, 255, 243, 176, 255);
    c.setPixel(cx + dx, cy, col[0], col[1], col[2], 255);
    c.setPixel(cx + dx * 2, cy, shade[0], shade[1], shade[2], 255);
    c.setPixel(cx, cy + dy, col[0], col[1], col[2], 255);
    c.setPixel(cx, cy + dy * 2, shade[0], shade[1], shade[2], 255);
    c.setPixel(cx + dx, cy + dy, 212, 175, 55, 255);
  }

  // Two gold clasps along right edge
  for (const cy of [10, 19]) {
    for (let x = 23; x <= 27; x += 1) {
      c.setPixel(x, cy, 255, 243, 176, 255);
      c.setPixel(x, cy + 1, 212, 175, 55, 255);
      c.setPixel(x, cy + 2, 118, 84, 16, 255);
    }
    c.setPixel(25, cy + 1, 255, 248, 205, 255);
  }

  // Centered Figura T triangle diagram & inscribed circle
  const triCenterX = 17;
  const triCenterY = 14.8;
  c.drawRing(triCenterX, triCenterY, 4.9, 5.75, [212, 175, 55], 0.95, 0.55);
  const tri = regularPolygon(triCenterX, triCenterY + 0.35, 4.9, 3, -90);
  c.drawPolygonOutline(tri, 1.05, [255, 232, 130], 1, 0.55);
  // Central dot and 3 vertex jewels
  c.drawCircle(triCenterX, triCenterY + 0.35, 1.05, [152, 242, 255], 1, 0.5);
  for (const pt of tri) {
    c.drawCircle(pt[0], pt[1], 0.95, [255, 248, 200], 1, 0.45);
  }

  return c.toPngBuffer();
}

function generateFocusWandTexture() {
  const c = new Canvas(32, 32);

  // Diagonal ebony & bronze shaft from bottom-left (4.5, 27.5) to upper-right (21.5, 10.5)
  c.drawSegment(4.5, 27.5, 20.5, 11.5, 3.6, [14, 10, 20], 1, 0.5);
  for (let i = 0; i <= 36; i += 1) {
    const t = i / 36;
    const x = lerp(4.8, 20.2, t);
    const y = lerp(27.2, 11.8, t);
    // Slight cross-section bevel: lit top-left side, dark bottom-right side
    c.drawCircle(x - 0.55, y - 0.55, 0.85, [58, 48, 72], 0.95, 0.45);
    c.drawCircle(x + 0.1, y + 0.1, 0.8, [26, 20, 34], 1, 0.45);
  }

  // Bronze & gold collar wraps along shaft
  for (const t of [0.22, 0.52, 0.82]) {
    const bx = lerp(4.8, 20.2, t);
    const by = lerp(27.2, 11.8, t);
    c.drawSegment(bx - 1.35, by - 1.35, bx + 1.35, by + 1.35, 1.4, [156, 106, 36], 1, 0.45);
    c.drawSegment(bx - 1.1, by - 1.1, bx + 0.45, by + 0.45, 0.85, [255, 232, 138], 1, 0.4);
  }

  // Pommel cap with cyan gem
  c.drawCircle(4.4, 27.6, 2.1, [88, 56, 18], 1, 0.5);
  c.drawCircle(4.2, 27.4, 1.5, [212, 175, 55], 1, 0.45);
  c.drawCircle(4.1, 27.3, 0.75, [120, 240, 255], 1, 0.4);

  // Flared crown cradle below armillary sphere
  c.drawSegment(18.0, 9.8, 22.2, 14.0, 2.0, [212, 175, 55], 1, 0.5);
  c.drawSegment(18.0, 9.8, 20.5, 12.3, 1.1, [255, 243, 176], 1, 0.45);

  // Armillary sphere centered at (22.5, 8.5)
  const sx = 22.5;
  const sy = 8.5;
  c.drawGlow(sx, sy, 8.2, [68, 196, 255], 0.45, 2.1);

  // Back tilted orbital ring (darker bronze-gold behind core)
  for (let i = 0; i < 72; i += 1) {
    const a = (i / 72) * Math.PI * 2;
    const ex = Math.cos(a) * 6.0;
    const ey = Math.sin(a) * 2.5;
    const rx = ex * Math.cos(38 * DEG) - ey * Math.sin(38 * DEG);
    const ry = ex * Math.sin(38 * DEG) + ey * Math.cos(38 * DEG);
    if (Math.sin(a) < 0) {
      c.drawCircle(sx + rx, sy + ry, 0.58, [148, 108, 22], 1, 0.4);
    }
  }

  // Deep dark celestial void rim for clean separation around armillary rings
  c.drawRing(sx, sy, 5.9, 6.5, [48, 32, 8], 0.9, 0.45);
  // Crisp thin outer golden armillary meridian ring
  c.drawRing(
    sx,
    sy,
    5.0,
    6.0,
    (dx, dy, d) => metallicGold(dx / Math.max(d, 0.001), dy / Math.max(d, 0.001), 0.12),
    1,
    0.45,
  );

  // Luminous blue-gold core orb suspended in open armillary void
  c.drawGlow(sx, sy, 4.4, [42, 168, 255], 0.65, 1.9);
  c.drawCircle(sx, sy, 2.65, [22, 114, 212], 1, 0.5);
  c.drawCircle(sx - 0.25, sy - 0.25, 1.9, [104, 232, 255], 1, 0.45);
  c.drawCircle(sx - 0.35, sy - 0.35, 1.05, [255, 248, 205], 1, 0.4);
  c.setPixel(22, 8, 255, 255, 255, 255);

  // Front tilted orbital rings (slender crisp gold hoops framing the orb)
  for (let i = 0; i < 72; i += 1) {
    const a = (i / 72) * Math.PI * 2;
    const ex1 = Math.cos(a) * 6.0;
    const ey1 = Math.sin(a) * 2.5;
    const rx1 = ex1 * Math.cos(38 * DEG) - ey1 * Math.sin(38 * DEG);
    const ry1 = ex1 * Math.sin(38 * DEG) + ey1 * Math.cos(38 * DEG);
    if (Math.sin(a) >= 0) {
      c.drawCircle(sx + rx1, sy + ry1, 0.58, [255, 236, 152], 1, 0.38);
    }

    const ex2 = Math.cos(a) * 2.2;
    const ey2 = Math.sin(a) * 5.7;
    const rx2 = ex2 * Math.cos(28 * DEG) - ey2 * Math.sin(28 * DEG);
    const ry2 = ex2 * Math.sin(28 * DEG) + ey2 * Math.cos(28 * DEG);
    if (Math.cos(a) >= 0.05) {
      c.drawCircle(sx + rx2, sy + ry2, 0.52, [242, 204, 92], 0.92, 0.38);
    }
  }

  // Tiny star glint near crown top-right
  c.setPixel(28, 3, 255, 252, 220, 255);
  c.setPixel(27, 3, 168, 245, 255, 190);
  c.setPixel(29, 3, 168, 245, 255, 190);
  c.setPixel(28, 2, 168, 245, 255, 190);
  c.setPixel(28, 4, 168, 245, 255, 190);

  return c.toPngBuffer();
}

function generateEpistemicLensTexture() {
  const c = new Canvas(32, 32);
  const cx = 16;
  const cy = 16;
  const outerOct = regularPolygon(cx, cy, 13.0, 8, 22.5);
  const bevelOct = regularPolygon(cx, cy, 12.1, 8, 22.5);
  const innerOct = regularPolygon(cx, cy, 9.2, 8, 22.5);

  // Dark bronze outline
  c.fillPolygon(outerOct, [64, 44, 10], 1);

  // Beveled octagonal gold frame
  c.fillPolygon(
    bevelOct,
    (x, y) => {
      const dx = x + 0.5 - cx;
      const dy = y + 0.5 - cy;
      return metallicGold(dx / 12, dy / 12, 0.08);
    },
    1,
  );

  // Inner dark shadow groove separating glass from frame
  c.drawPolygonOutline(innerOct, 1.35, [34, 72, 88], 1, 0.5);

  // Diaphanous cyan/silver crystal glass interior
  c.fillPolygon(
    innerOct,
    (x, y) => {
      const nx = (x + 0.5 - cx) / 9.2;
      const ny = (y + 0.5 - cy) / 9.2;
      const diag = clamp((nx + ny) * 0.5 + 0.5, 0, 1);
      const radial = clamp(Math.hypot(nx, ny), 0, 1);
      let col = mixRgb([216, 250, 255], [46, 132, 168], diag * 0.85 + radial * 0.25);
      // Soft inner silver ring rim
      if (radial > 0.78) col = mixRgb(col, [186, 214, 228], (radial - 0.78) * 1.6);
      // Diagonal specular reflection bands
      const bandCoord = nx * 0.7 + ny * 0.7;
      if (Math.abs(bandCoord + 0.25) < 0.21) {
        col = mixRgb(col, [255, 255, 255], 0.58);
      } else if (Math.abs(bandCoord - 0.22) < 0.09) {
        col = mixRgb(col, [235, 252, 255], 0.45);
      }
      return col;
    },
    1,
  );

  // Crisp subtle reticle cross inside mirror
  c.drawSegment(cx - 4.2, cy, cx + 4.2, cy, 0.55, [255, 255, 255], 0.35, 0.45);
  c.drawSegment(cx, cy - 4.2, cx, cy + 4.2, 0.55, [255, 255, 255], 0.35, 0.45);
  c.drawRing(cx, cy, 3.8, 4.3, [230, 252, 255], 0.42, 0.45);

  // Upper-left crisp glint star on the crystal face
  c.setPixel(12, 11, 255, 255, 255, 255);
  c.setPixel(11, 11, 230, 254, 255, 235);
  c.setPixel(13, 11, 230, 254, 255, 235);
  c.setPixel(12, 10, 230, 254, 255, 235);
  c.setPixel(12, 12, 230, 254, 255, 235);

  // 8 corner silver-cyan studs on the golden octagon frame
  for (let i = 0; i < 8; i += 1) {
    const a = (22.5 + i * 45) * DEG;
    const vx = cx + Math.cos(a) * 10.6;
    const vy = cy + Math.sin(a) * 10.6;
    c.drawCircle(vx, vy, 0.9, i % 2 === 0 ? [184, 246, 255] : [255, 246, 198], 1, 0.4);
  }

  return c.toPngBuffer();
}

function generateCrystalTexture() {
  const c = new Canvas(16, 16);
  const top = [8, 1.3];
  const right = [13.7, 7.8];
  const bottom = [8, 14.7];
  const left = [2.3, 7.8];
  const peak = [8.0, 7.0];
  const outline = [top, right, bottom, left];

  // Crisp dark border around faceted crystal
  c.fillPolygon(outline, [28, 46, 56], 1);

  // Four inner prismatic golden-cyan facets
  const t = [8, 2.5];
  const r = [12.5, 7.8];
  const b = [8, 13.5];
  const l = [3.5, 7.8];

  c.fillPolygon([t, l, peak], (x, y) => mixRgb([255, 250, 206], [255, 214, 92], (x + y) / 20), 1);
  c.fillPolygon([t, peak, r], (x, y) => mixRgb([168, 252, 255], [74, 214, 232], (x + y) / 22), 1);
  c.fillPolygon([l, b, peak], (_x, y) => mixRgb([214, 168, 44], [148, 98, 20], (y - 6) / 8), 1);
  c.fillPolygon([peak, b, r], (_x, y) => mixRgb([36, 152, 184], [20, 86, 114], (y - 6) / 8), 1);

  // Bright facet ridges
  c.drawSegment(t[0], t[1], peak[0], peak[1], 0.65, [255, 255, 255], 0.88, 0.4);
  c.drawSegment(l[0], l[1], peak[0], peak[1], 0.6, [255, 245, 198], 0.78, 0.4);
  c.drawSegment(r[0], r[1], peak[0], peak[1], 0.6, [182, 254, 255], 0.75, 0.4);
  c.drawSegment(b[0], b[1], peak[0], peak[1], 0.6, [110, 224, 242], 0.65, 0.4);

  // Symmetrical radiant central diamond core
  c.drawGlow(peak[0], peak[1], 3.0, [255, 255, 255], 0.55, 2.1);
  c.setPixel(7, 6, 255, 255, 255, 255);
  c.setPixel(8, 6, 255, 255, 255, 255);
  c.setPixel(7, 7, 255, 250, 222, 255);
  c.setPixel(8, 7, 220, 254, 255, 255);

  // Corner micro sparkles
  c.setPixel(12, 3, 255, 250, 212, 235);
  c.setPixel(3, 12, 168, 245, 255, 220);

  return c.toPngBuffer();
}

function makeStarPolygon(cx, cy, outerR, innerR, points, startDeg = -90) {
  const pts = [];
  for (let i = 0; i < points * 2; i += 1) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (startDeg + (i * 180) / points) * DEG;
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  return pts;
}
function generatePackIconTexture() {
  const c = new Canvas(64, 64);
  const cx = 32;
  const cy = 32;

  // Obsidian background (#110E18) with subtle radial violet vignette
  for (let y = 0; y < 64; y += 1) {
    for (let x = 0; x < 64; x += 1) {
      const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / 44;
      const bg = mixRgb([34, 24, 52], [17, 14, 24], clamp(d, 0, 1));
      c.setPixel(x, y, bg[0], bg[1], bg[2], 255);
    }
  }

  // Subtle decorative golden border frame
  for (let i = 2; i < 62; i += 1) {
    const edgeGold = [104, 78, 22];
    c.setPixel(i, 2, edgeGold[0], edgeGold[1], edgeGold[2], 255);
    c.setPixel(i, 61, edgeGold[0], edgeGold[1], edgeGold[2], 255);
    c.setPixel(2, i, edgeGold[0], edgeGold[1], edgeGold[2], 255);
    c.setPixel(61, i, edgeGold[0], edgeGold[1], edgeGold[2], 255);
  }

  // Radiant inner backdrop halo
  c.drawGlow(cx, cy, 26, [44, 96, 152], 0.35, 1.8);
  c.drawGlow(cx, cy, 16, [118, 224, 255], 0.28, 2.0);

  // 3 concentric golden rings of the Wheel of Llull
  c.drawRing(
    cx,
    cy,
    24.4,
    27.4,
    (dx, dy, d) => metallicGold(dx / Math.max(d, 0.001), dy / Math.max(d, 0.001), 0.1),
    1,
    0.75,
  );
  c.drawRing(
    cx,
    cy,
    18.8,
    21.0,
    (dx, dy, d) => metallicGold(dx / Math.max(d, 0.001), dy / Math.max(d, 0.001), 0.05),
    1,
    0.7,
  );
  c.drawRing(
    cx,
    cy,
    11.4,
    13.2,
    (dx, dy, d) => metallicGold(dx / Math.max(d, 0.001), dy / Math.max(d, 0.001), 0.14),
    1,
    0.65,
  );

  // 9 radial chamber dividers (B..K every 40°)
  for (let i = 0; i < 9; i += 1) {
    const a = (-90 + i * 40) * DEG;
    c.drawSegment(
      cx + Math.cos(a) * 13.0,
      cy + Math.sin(a) * 13.0,
      cx + Math.cos(a) * 24.6,
      cy + Math.sin(a) * 24.6,
      0.9,
      [196, 156, 46],
      0.7,
      0.6,
    );
  }

  // Figura T triple triangle weave (secondary faint triangles + bright primary BEH triangle)
  c.drawPolygonOutline(regularPolygon(cx, cy, 18.7, 3, -50), 1.0, [96, 186, 214], 0.65, 0.7);
  c.drawPolygonOutline(regularPolygon(cx, cy, 18.7, 3, -10), 1.0, [186, 146, 54], 0.65, 0.7);
  c.drawPolygonOutline(regularPolygon(cx, cy, 18.7, 3, -90), 1.9, [255, 240, 168], 1, 0.7);

  // 9 cardinal points for B..K
  for (let i = 0; i < 9; i += 1) {
    const a = (-90 + i * 40) * DEG;
    const px = cx + Math.cos(a) * 22.8;
    const py = cy + Math.sin(a) * 22.8;
    const color = i % 3 === 0 ? [168, 245, 255] : [255, 243, 176];
    c.drawGlow(px, py, 3.6, color, 0.5, 2.0);
    c.drawCircle(px, py, 1.8, color, 1, 0.55);
  }

  // Radiant central core star
  c.drawGlow(cx, cy, 10.5, [130, 232, 255], 0.62, 1.9);
  c.drawGlow(cx, cy, 6.2, [255, 240, 170], 0.78, 1.8);
  c.drawSegment(cx, cy - 8.5, cx, cy + 8.5, 1.3, [255, 252, 230], 0.95, 0.6);
  c.drawSegment(cx - 8.5, cy, cx + 8.5, cy, 1.3, [255, 252, 230], 0.95, 0.6);
  c.drawSegment(cx - 4.8, cy - 4.8, cx + 4.8, cy + 4.8, 0.9, [168, 245, 255], 0.85, 0.55);
  c.drawSegment(cx - 4.8, cy + 4.8, cx + 4.8, cy - 4.8, 0.9, [168, 245, 255], 0.85, 0.55);
  c.drawCircle(cx, cy, 2.6, [255, 255, 255], 1, 0.6);

  return c.toPngBuffer();
}

// Manifests, Items, Recipes, Atlas & Localization
// ---------------------------------------------------------------------------

function loadOrCreateUuids() {
  if (fs.existsSync(UUIDS_PATH)) {
    const parsed = JSON.parse(fs.readFileSync(UUIDS_PATH, 'utf8'));
    const existing4 = [
      parsed?.bpHeader,
      parsed?.bpScriptModule,
      parsed?.rpHeader,
      parsed?.rpResourcesModule,
    ];
    if (
      existing4.every((v) => typeof v === 'string' && UUID_V4_RE.test(v)) &&
      new Set(existing4).size === 4
    ) {
      const hasValidData =
        typeof parsed?.bpDataModule === 'string' &&
        UUID_V4_RE.test(parsed.bpDataModule) &&
        !existing4.includes(parsed.bpDataModule);
      if (hasValidData) {
        return parsed;
      }
      const upgraded = {
        bpHeader: parsed.bpHeader,
        bpDataModule: crypto.randomUUID(),
        bpScriptModule: parsed.bpScriptModule,
        rpHeader: parsed.rpHeader,
        rpResourcesModule: parsed.rpResourcesModule,
      };
      writeJson(UUIDS_PATH, upgraded);
      return upgraded;
    }
  }
  const fresh = {
    bpHeader: crypto.randomUUID(),
    bpDataModule: crypto.randomUUID(),
    bpScriptModule: crypto.randomUUID(),
    rpHeader: crypto.randomUUID(),
    rpResourcesModule: crypto.randomUUID(),
  };
  writeJson(UUIDS_PATH, fresh);
  return fresh;
}

function buildManifests(uuids) {
  const bpManifest = {
    format_version: 2,
    header: {
      name: 'Ars Magna — Llull & Kircher (BP)',
      description:
        'Edição Comercial v3.1.2: Capa de Levitação (Elytra real consagrada + voo criativo nativo mayfly + dreno real de mana), Arsenal Hermético (18 itens com lore), 819 feitiços únicos e 36 partículas Molang em GPU.',
      uuid: uuids.bpHeader,
      version: [3, 1, 2],
      min_engine_version: [1, 26, 70],
    },
    metadata: {
      authors: ['Nicolas (Puer Reductionis Terminorum)'],
      license: 'GPL-3.0-only',
      url: 'https://github.com/nicolasdpm/ars-magna-bedrock',
    },
    modules: [
      {
        description: 'Ars Magna Data Module (Items & Recipes)',
        type: 'data',
        uuid: uuids.bpDataModule,
        version: [3, 1, 2],
      },
      {
        description: 'Ars Magna Script Module',
        type: 'script',
        language: 'javascript',
        uuid: uuids.bpScriptModule,
        version: [3, 1, 2],
        entry: 'scripts/main.js',
      },
    ],
    dependencies: [
      {
        uuid: uuids.rpHeader,
        version: [3, 1, 2],
      },
      {
        module_name: '@minecraft/server',
        version: '2.12.0',
      },
      {
        module_name: '@minecraft/server-ui',
        version: '2.4.0',
      },
    ],
  };

  const rpManifest = {
    format_version: 2,
    header: {
      name: 'pack.name',
      description: 'pack.description',
      uuid: uuids.rpHeader,
      version: [3, 1, 2],
      min_engine_version: [1, 26, 70],
    },
    metadata: {
      authors: ['Nicolas (Puer Reductionis Terminorum)'],
      license: 'GPL-3.0-only',
      url: 'https://github.com/nicolasdpm/ars-magna-bedrock',
    },
    modules: [
      {
        description: 'Ars Magna Resource Module',
        type: 'resources',
        uuid: uuids.rpResourcesModule,
        version: [3, 1, 2],
      },
    ],
  };

  return { bpManifest, rpManifest };
}

function buildItems() {
  const makeItem = (id, iconKey, category, maxStack, extraComponents = {}) => ({
    format_version: '1.21.0',
    'minecraft:item': {
      description: {
        identifier: `ars_magna:${id}`,
        menu_category: { category },
      },
      components: {
        'minecraft:icon': {
          textures: {
            default: iconKey,
          },
        },
        'minecraft:max_stack_size': maxStack,
        'minecraft:display_name': {
          value: `item.ars_magna:${id}.name`,
        },
        ...extraComponents,
      },
    },
  });

  return {
    'lullian_astrolabe.json': makeItem('lullian_astrolabe', 'ars_magna_astrolabe', 'equipment', 1),
    'kircher_codex.json': makeItem('kircher_codex', 'ars_magna_codex', 'equipment', 1),
    'focus_wand.json': makeItem('focus_wand', 'ars_magna_wand', 'equipment', 1, {
      'minecraft:hand_equipped': true,
    }),
    'epistemic_lens.json': makeItem('epistemic_lens', 'ars_magna_lens', 'equipment', 1),
    'regula_artis.json': makeItem('regula_artis', 'ars_magna_regula', 'equipment', 1),
    'quintessence_crystal.json': makeItem(
      'quintessence_crystal',
      'ars_magna_crystal',
      'items',
      64,
      { 'minecraft:glint': true },
    ),
  };
}

function buildRecipes() {
  const makeRecipe = (
    id,
    pattern,
    key,
    resultId,
    count = 1,
    unlockItem = 'minecraft:gold_ingot',
  ) => ({
    format_version: '1.20.10',
    'minecraft:recipe_shaped': {
      description: {
        identifier: `ars_magna:recipe_${id}`,
      },
      tags: ['crafting_table'],
      pattern,
      key,
      unlock: [{ item: unlockItem }],
      result: {
        item: `ars_magna:${resultId}`,
        count,
      },
    },
  });

  return {
    'quintessence_crystal.json': makeRecipe(
      'quintessence_crystal',
      [' G ', 'AQA', ' L '],
      {
        G: { item: 'minecraft:glowstone_dust' },
        A: { item: 'minecraft:amethyst_shard' },
        Q: { item: 'minecraft:quartz' },
        L: { item: 'minecraft:lapis_lazuli' },
      },
      'quintessence_crystal',
      2,
      'minecraft:amethyst_shard',
    ),
    'lullian_astrolabe.json': makeRecipe(
      'lullian_astrolabe',
      ['GLG', 'QCQ', 'GLG'],
      {
        G: { item: 'minecraft:gold_ingot' },
        L: { item: 'minecraft:lapis_lazuli' },
        Q: { item: 'minecraft:quartz' },
        C: { item: 'ars_magna:quintessence_crystal' },
      },
      'lullian_astrolabe',
      1,
      'ars_magna:quintessence_crystal',
    ),
    'kircher_codex.json': makeRecipe(
      'kircher_codex',
      ['GCG', 'ABA', 'GLG'],
      {
        G: { item: 'minecraft:gold_ingot' },
        C: { item: 'ars_magna:quintessence_crystal' },
        A: { item: 'minecraft:amethyst_shard' },
        B: { item: 'minecraft:book' },
        L: { item: 'minecraft:lapis_lazuli' },
      },
      'kircher_codex',
      1,
      'ars_magna:quintessence_crystal',
    ),
    'focus_wand.json': makeRecipe(
      'focus_wand',
      [' AC', ' SG', 'S  '],
      {
        A: { item: 'minecraft:amethyst_shard' },
        C: { item: 'ars_magna:quintessence_crystal' },
        S: { item: 'minecraft:stick' },
        G: { item: 'minecraft:gold_ingot' },
      },
      'focus_wand',
      1,
      'ars_magna:quintessence_crystal',
    ),
    'epistemic_lens.json': makeRecipe(
      'epistemic_lens',
      ['GQG', 'PCP', 'GQG'],
      {
        G: { item: 'minecraft:gold_ingot' },
        Q: { item: 'minecraft:quartz' },
        P: { item: 'minecraft:glass_pane' },
        C: { item: 'ars_magna:quintessence_crystal' },
      },
      'epistemic_lens',
      1,
      'ars_magna:quintessence_crystal',
    ),
    'regula_artis.json': makeRecipe(
      'regula_artis',
      [' G ', 'RLR', ' G '],
      {
        G: { item: 'minecraft:gold_ingot' },
        R: { item: 'minecraft:redstone' },
        L: { item: 'minecraft:lapis_lazuli' },
      },
      'regula_artis',
      1,
      'minecraft:lapis_lazuli',
    ),
  };
}

function buildItemTextureAtlas() {
  return {
    resource_pack_name: 'ars_magna_rp',
    texture_name: 'atlas.items',
    texture_data: {
      ars_magna_astrolabe: { textures: 'textures/items/lullian_astrolabe' },
      ars_magna_codex: { textures: 'textures/items/kircher_codex' },
      ars_magna_wand: { textures: 'textures/items/focus_wand' },
      ars_magna_lens: { textures: 'textures/items/epistemic_lens' },
      ars_magna_regula: { textures: 'textures/items/regula_artis' },
      ars_magna_crystal: { textures: 'textures/items/quintessence_crystal' },
      ...buildV31ItemTexturesMap(),
    },
  };
}

function buildLangFiles() {
  const ptBr = [
    'pack.name=Ars Magna v3.1 — Llull, Lavinheta & Kircher',
    'pack.description=Edição Comercial v3.1: Capa de Levitação (voo criativo + animação Elytra), Arsenal Hermético (18 itens), 819 feitiços com efeito próprio, 16 Árvores e 36 partículas Molang em GPU.',
    'item.ars_magna:lullian_astrolabe.name=Astrolábio Lulliano',
    'item.ars_magna:kircher_codex.name=Códice de Kircher',
    'item.ars_magna:focus_wand.name=Cajado de Foco Hermético',
    'item.ars_magna:epistemic_lens.name=Espelho Diáfano (Lente Epistemológica)',
    'item.ars_magna:regula_artis.name=Regula Artis (Configurações)',
    'item.ars_magna:quintessence_crystal.name=Cristal de Quintessência',
    ...V31_LANG_PT,
    '',
  ].join('\n');

  const enUs = [
    'pack.name=Ars Magna v3.1 — Llull, Lavinheta & Kircher',
    'pack.description=Commercial Edition v3.1: Levitation Cloak (creative flight + Elytra wings), Hermetic Arsenal (18 items), 819 spells with an effect of their own, 16 Trees, and 36 GPU Molang particles.',
    'item.ars_magna:lullian_astrolabe.name=Lullian Astrolabe',
    'item.ars_magna:kircher_codex.name=Codex of Kircher',
    'item.ars_magna:focus_wand.name=Hermetic Focus Wand',
    'item.ars_magna:epistemic_lens.name=Epistemic Lens',
    'item.ars_magna:regula_artis.name=Regula Artis (Config)',
    'item.ars_magna:quintessence_crystal.name=Quintessence Crystal',
    ...V31_LANG_EN,
    '',
  ].join('\n');

  return { ptBr, enUs };
}

// ---------------------------------------------------------------------------
// File Writers & Orchestration
// ---------------------------------------------------------------------------

function writeBinary(filePath, buffer) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, buffer);
}

function writeJson(filePath, value) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
}

function writeText(filePath, content) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content, 'utf8');
}

function main() {
  const uuids = loadOrCreateUuids();
  const { bpManifest, rpManifest } = buildManifests(uuids);

  const written = [];

  // Manifests
  writeJson(path.join(BP_DIR, 'manifest.json'), bpManifest);
  written.push('BP/manifest.json');
  writeJson(path.join(RP_DIR, 'manifest.json'), rpManifest);
  written.push('RP/manifest.json');

  // PNG textures
  const packIcon = generatePackIconTexture();
  writeBinary(path.join(BP_DIR, 'pack_icon.png'), packIcon);
  written.push('BP/pack_icon.png');
  writeBinary(path.join(RP_DIR, 'pack_icon.png'), packIcon);
  written.push('RP/pack_icon.png');

  const itemPngs = {
    'lullian_astrolabe.png': generateAstrolabeTexture(),
    'kircher_codex.png': generateCodexTexture(),
    'focus_wand.png': generateFocusWandTexture(),
    'epistemic_lens.png': generateEpistemicLensTexture(),
    'regula_artis.png': generateRegulaArtisTexture(Canvas, metallicGold, mixRgb),
    'quintessence_crystal.png': generateCrystalTexture(),
  };
  for (const [name, buf] of Object.entries(itemPngs)) {
    writeBinary(path.join(RP_DIR, 'textures', 'items', name), buf);
    written.push(`RP/textures/items/${name}`);
  }

  // v2.0 UI PNGs + 9-slice metadata
  const uiAssets = generateUiTextures(Canvas, mixRgb);
  for (const [name, content] of Object.entries(uiAssets)) {
    const outPath = path.join(RP_DIR, 'textures', 'ui', name);
    if (name.endsWith('.json')) {
      writeJson(outPath, content);
    } else {
      writeBinary(outPath, content);
    }
    written.push(`RP/textures/ui/${name}`);
  }

  // v2.0 Native JSON UI (Mana Bar + Lens Card + Spell Badge)
  const uiJsonFiles = buildUiFiles();
  for (const [name, content] of Object.entries(uiJsonFiles)) {
    writeJson(path.join(RP_DIR, 'ui', name), content);
    written.push(`RP/ui/${name}`);
  }

  // 256×256 Glyph Atlas (B-K letter glyphs + 9 Kircher Hieroglyphs + 7 Planets + 9 Sigils + Elements)
  writeBinary(
    path.join(RP_DIR, 'textures', 'particle', 'ars_glyphs.png'),
    generateGlyphAtlas256(Canvas, regularPolygon, makeStarPolygon, stampExtendedAtlasCells),
  );
  written.push('RP/textures/particle/ars_glyphs.png');

  // 36 Molang GPU Particles (18 base + 18 v3.0)
  const particles = { ...generateParticles18(), ...generateParticlesExtra18() };
  for (const [name, spec] of Object.entries(particles)) {
    writeJson(path.join(RP_DIR, 'particles', name), spec);
    written.push(`RP/particles/${name}`);
  }

  // BP Items
  const items = buildItems();
  for (const [name, spec] of Object.entries(items)) {
    writeJson(path.join(BP_DIR, 'items', name), spec);
    written.push(`BP/items/${name}`);
  }

  // BP Survival Recipes
  const recipes = buildRecipes();
  for (const [name, spec] of Object.entries(recipes)) {
    writeJson(path.join(BP_DIR, 'recipes', name), spec);
    written.push(`BP/recipes/${name}`);
  }

  // RP Item Texture Atlas
  writeJson(path.join(RP_DIR, 'textures', 'item_texture.json'), buildItemTextureAtlas());
  written.push('RP/textures/item_texture.json');

  // v3.1.0 Arsenal Hermético & Capa de Levitação (12 icons, 3D cloak, attachables, items, recipes)
  const v31Count = generateV31GearAssets(
    Canvas,
    (fp, canvas) => writeBinary(fp, canvas.toPngBuffer()),
    writeJson,
    RP_DIR,
    BP_DIR,
    path,
  );

  // RP Texts & Languages
  writeJson(path.join(RP_DIR, 'texts', 'languages.json'), ['pt_BR', 'en_US']);
  written.push('RP/texts/languages.json');
  const { ptBr, enUs } = buildLangFiles();
  writeText(path.join(RP_DIR, 'texts', 'pt_BR.lang'), ptBr);
  written.push('RP/texts/pt_BR.lang');
  writeText(path.join(RP_DIR, 'texts', 'en_US.lang'), enUs);
  written.push('RP/texts/en_US.lang');

  process.stdout.write(
    `[generate_assets] Gerados ${written.length + v31Count} arquivos em BP/ e RP/ (UUIDs preservados em tools/manifest_uuids.json).\n`,
  );
}

main();
