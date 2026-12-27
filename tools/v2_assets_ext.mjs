// Commercial v2.0 asset generators: Regula Artis icon, UI PNGs, 256×256 glyph atlas,
// 18 Molang GPU particle emitters, and native Bedrock JSON UI (HUD Mana bar + Lens card).

const DEG = Math.PI / 180;

// Clean 5×7 pixel-art letter bitmaps for Lullian alphabet B..K (without J)
const LETTER_BITMAPS = {
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01111', '10000', '10000', '10000', '10000', '10000', '01111'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01111', '10000', '10000', '10111', '10001', '10001', '01110'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['11111', '00100', '00100', '00100', '00100', '00100', '11111'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
};

const LULL_ORDER = ['B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'K'];

export function generateRegulaArtisTexture(Canvas, metallicGold, mixRgb) {
  const c = new Canvas(32, 32);
  const cx = 16;
  const cy = 16;

  // Dark bronze gear silhouette with 8 notches
  for (let i = 0; i < 8; i += 1) {
    const a = i * 45 * DEG;
    const tx = cx + Math.cos(a) * 12.2;
    const ty = cy + Math.sin(a) * 12.2;
    c.drawCircle(tx, ty, 2.3, [58, 39, 9], 1, 0.45);
    c.drawCircle(tx, ty, 1.55, metallicGold(Math.cos(a) * 0.7, Math.sin(a) * 0.7, 0.08), 1, 0.4);
  }
  c.drawRing(cx, cy, 9.2, 11.4, [58, 39, 9], 1, 0.45);
  c.drawRing(
    cx,
    cy,
    8.2,
    10.6,
    (dx, dy, d) => metallicGold(dx / Math.max(d, 0.001), dy / Math.max(d, 0.001), 0.12),
    1,
    0.45,
  );

  // Deep lapis-azure enamel interior (matching the Blue Mana Bar!)
  c.drawCircle(cx, cy, 8.2, [14, 34, 72], 1, 0.45);
  c.drawGlow(cx, cy, 7.6, [38, 152, 240], 0.55, 1.8);

  // Engraved precision rule cross & slider bead
  c.drawSegment(cx - 6.0, cy - 2.4, cx + 6.0, cy - 2.4, 1.0, [212, 175, 55], 0.9, 0.4);
  c.drawSegment(cx - 6.0, cy + 2.4, cx + 6.0, cy + 2.4, 1.0, [212, 175, 55], 0.9, 0.4);
  c.drawCircle(cx - 2.0, cy - 2.4, 1.6, mixRgb([120, 232, 255], [255, 255, 255], 0.5), 1, 0.4);
  c.drawCircle(cx + 2.2, cy + 2.4, 1.6, mixRgb([255, 224, 108], [255, 255, 255], 0.4), 1, 0.4);
  c.drawCircle(cx, cy, 1.15, [255, 255, 255], 1, 0.4);
  return c.toPngBuffer();
}

export function generateUiTextures(Canvas, mixRgb) {
  // 1. Mana Bar Outer Frame (182×7 px, dark obsidian bezel with subtle gold corners)
  const frame = new Canvas(182, 7);
  for (let y = 0; y < 7; y += 1) {
    for (let x = 0; x < 182; x += 1) {
      const isBorder = x === 0 || x === 181 || y === 0 || y === 6;
      if (isBorder) {
        const isCorner = (x <= 1 || x >= 180) && (y <= 1 || y >= 5);
        if (isCorner) frame.setPixel(x, y, 212, 175, 55, 240);
        else frame.setPixel(x, y, 24, 34, 58, 235);
      } else {
        const shade = y === 1 ? 18 : y === 5 ? 8 : 12;
        frame.setPixel(x, y, shade, shade + 6, shade + 20, 195);
      }
    }
  }

  // 2. Single Radiant Blue Mana Segment (5×5 px)
  const seg = new Canvas(5, 5);
  for (let y = 0; y < 5; y += 1) {
    for (let x = 0; x < 5; x += 1) {
      const t = y / 4;
      const topHighlight = y === 0 ? [152, 236, 255] : [58, 178, 252];
      const col = mixRgb(topHighlight, [18, 92, 196], t);
      const edgeDim = x === 4 ? 0.85 : 1.0;
      seg.setPixel(x, y, col[0] * edgeDim, col[1] * edgeDim, col[2] * edgeDim, 255);
    }
  }

  // 3. Lens Floating Card 9-slice Panel (16×16 px)
  const lensPanel = new Canvas(16, 16);
  for (let y = 0; y < 16; y += 1) {
    for (let x = 0; x < 16; x += 1) {
      const isOuter = x === 0 || x === 15 || y === 0 || y === 15;
      const isInnerGold =
        (x === 1 || x === 14 || y === 1 || y === 14) && x >= 1 && x <= 14 && y >= 1 && y <= 14;
      if (isOuter) {
        lensPanel.setPixel(x, y, 16, 12, 24, 225);
      } else if (isInnerGold) {
        const corner = (x <= 2 || x >= 13) && (y <= 2 || y >= 13);
        if (corner) lensPanel.setPixel(x, y, 255, 224, 118, 235);
        else lensPanel.setPixel(x, y, 184, 146, 52, 210);
      } else {
        lensPanel.setPixel(x, y, 14, 18, 32, 200);
      }
    }
  }

  // 4. Minimalist Active Spell Badge 9-slice (16×16 px)
  const badgeBg = new Canvas(16, 16);
  for (let y = 0; y < 16; y += 1) {
    for (let x = 0; x < 16; x += 1) {
      const isBorder = x === 0 || x === 15 || y === 0 || y === 15;
      if (isBorder) badgeBg.setPixel(x, y, 92, 142, 212, 180);
      else badgeBg.setPixel(x, y, 12, 16, 28, 175);
    }
  }

  const nineSliceMeta = {
    nineslice_size: 3,
    base_size: [16, 16],
  };

  return {
    'ars_mana_frame.png': frame.toPngBuffer(),
    'ars_mana_seg.png': seg.toPngBuffer(),
    'ars_lens_panel.png': lensPanel.toPngBuffer(),
    'ars_lens_panel.json': nineSliceMeta,
    'ars_badge_bg.png': badgeBg.toPngBuffer(),
    'ars_badge_bg.json': nineSliceMeta,
  };
}

/**
 * Generates a crisp 256×256 particle atlas (16×16 grid of 16×16 white-RGB cells).
 * Row 0 cols 0..8: crisp letter glyphs B, C, D, E, F, G, H, I, K (selected via variable.glyph_u).
 * Row 0 cols 9..15: geometric sacred symbols (orb, ring, 9-star, triangle, cross, diamond, hexagram).
 * Row 1 cols 0..7: secondary sacred glyphs (spiral, crescent, double seal, leaf, bolt, wave, crown, reticle).
 */
export function generateGlyphAtlas256(Canvas, regularPolygon, makeStarPolygon, extendFn) {
  const atlas = new Canvas(256, 256);
  const WHITE = [255, 255, 255];
  const m = 8.0;

  const stampCell = (col, row, drawFn) => {
    const cell = new Canvas(16, 16);
    drawFn(cell);
    const ox = col * 16;
    const oy = row * 16;
    for (let y = 1; y < 15; y += 1) {
      for (let x = 1; x < 15; x += 1) {
        const a = cell.data[(y * 16 + x) * 4 + 3] ?? 0;
        if (a > 0) atlas.setPixel(ox + x, oy + y, 255, 255, 255, a);
      }
    }
  };

  // Row 0, cols 0..8: Lullian letter glyphs B..K inside soft luminous ring
  LULL_ORDER.forEach((letter, idx) => {
    const bmp = LETTER_BITMAPS[letter];
    stampCell(idx, 0, (g) => {
      g.drawRing(m, m, 6.2, 6.9, WHITE, 0.55, 0.5);
      for (let r = 0; r < bmp.length; r += 1) {
        const line = bmp[r];
        for (let c = 0; c < line.length; c += 1) {
          if (line[c] === '1') {
            const px = 3 + c * 2;
            const py = 2 + r * 1.7;
            g.drawCircle(px, py, 0.95, WHITE, 1, 0.4);
          }
        }
      }
    });
  });

  // Row 0, cols 9..15: core geometric primitives
  stampCell(9, 0, (g) => g.drawGlow(m, m, 6.4, WHITE, 1.0, 1.9));
  stampCell(10, 0, (g) => g.drawRing(m, m, 4.1, 5.8, WHITE, 1, 0.65));
  stampCell(11, 0, (g) =>
    g.drawPolygonOutline(makeStarPolygon(m, m, 6.2, 3.0, 9), 1.05, WHITE, 1, 0.6),
  );
  stampCell(12, 0, (g) =>
    g.drawPolygonOutline(regularPolygon(m, m + 0.5, 5.9, 3, -90), 1.25, WHITE, 1, 0.6),
  );
  stampCell(13, 0, (g) => {
    g.drawSegment(m, m - 5.6, m, m + 5.6, 1.4, WHITE, 1, 0.6);
    g.drawSegment(m - 5.6, m, m + 5.6, m, 1.4, WHITE, 1, 0.6);
  });
  stampCell(14, 0, (g) =>
    g.drawPolygonOutline(regularPolygon(m, m, 5.8, 4, -90), 1.25, WHITE, 1, 0.6),
  );
  stampCell(15, 0, (g) => {
    g.drawPolygonOutline(regularPolygon(m, m, 5.8, 3, -90), 1.0, WHITE, 1, 0.55);
    g.drawPolygonOutline(regularPolygon(m, m, 5.8, 3, 90), 1.0, WHITE, 1, 0.55);
  });

  // Row 1, cols 0..7: themed glyphs (spiral, orb-ring, leaf, bolt, wave, crown, reticle, shard)
  stampCell(0, 1, (g) => {
    let prev = null;
    for (let i = 0; i <= 36; i += 1) {
      const t = i / 36;
      const a = t * 720 * DEG;
      const r = 0.6 + t * 5.6;
      const pt = [m + Math.cos(a) * r, m + Math.sin(a) * r];
      if (prev) g.drawSegment(prev[0], prev[1], pt[0], pt[1], 1.15, WHITE, 1, 0.55);
      prev = pt;
    }
  });
  stampCell(1, 1, (g) => {
    g.drawRing(m, m, 4.9, 6.0, WHITE, 1, 0.6);
    g.drawCircle(m, m, 1.9, WHITE, 1, 0.5);
  });
  stampCell(2, 1, (g) => {
    g.drawSegment(3.5, 12.5, 12.5, 3.5, 1.1, WHITE, 1, 0.5);
    g.drawPolygonOutline(
      [
        [3.5, 12.5],
        [6.5, 5.0],
        [12.5, 3.5],
        [11.0, 9.5],
      ],
      1.05,
      WHITE,
      1,
      0.55,
    );
  });
  stampCell(3, 1, (g) => {
    g.drawSegment(9.5, 2.2, 5.4, 8.2, 1.5, WHITE, 1, 0.5);
    g.drawSegment(5.4, 8.2, 9.8, 8.0, 1.4, WHITE, 1, 0.5);
    g.drawSegment(9.8, 8.0, 6.0, 13.8, 1.45, WHITE, 1, 0.5);
  });
  stampCell(4, 1, (g) => {
    let prev = null;
    for (let x = 2; x <= 14; x += 1) {
      const y = m + Math.sin(((x - 2) / 12) * Math.PI * 2) * 3.0;
      if (prev) g.drawSegment(prev[0], prev[1], x, y, 1.35, WHITE, 1, 0.5);
      prev = [x, y];
    }
  });
  stampCell(5, 1, (g) => {
    g.drawPolygonOutline(
      [
        [3, 12],
        [3, 6],
        [6, 9],
        [8, 4],
        [10, 9],
        [13, 6],
        [13, 12],
      ],
      1.15,
      WHITE,
      1,
      0.55,
    );
  });
  stampCell(6, 1, (g) => {
    g.drawRing(m, m, 3.8, 4.7, WHITE, 1, 0.5);
    g.drawSegment(m, 2, m, 14, 0.9, WHITE, 0.9, 0.45);
    g.drawSegment(2, m, 14, m, 0.9, WHITE, 0.9, 0.45);
  });
  stampCell(7, 1, (g) => {
    g.drawPolygonOutline(
      [
        [8, 2.2],
        [11.8, 8],
        [8, 13.8],
        [4.2, 8],
      ],
      1.2,
      WHITE,
      1,
      0.5,
    );
    g.drawGlow(m, m, 3.6, WHITE, 0.7, 1.8);
  });

  if (typeof extendFn === 'function') {
    extendFn(atlas, Canvas, regularPolygon);
  }
  return atlas.toPngBuffer();
}

function buildCommonInit256() {
  return [
    'v.eff_r = (v.custom_color > 0.5) ? v.r : 0.96;',
    'v.eff_g = (v.custom_color > 0.5) ? v.g : 0.84;',
    'v.eff_b = (v.custom_color > 0.5) ? v.b : 0.35;',
    'v.eff_r2 = (v.custom_color > 0.5) ? v.r2 : 0.25;',
    'v.eff_g2 = (v.custom_color > 0.5) ? v.g2 : 0.86;',
    'v.eff_b2 = (v.custom_color > 0.5) ? v.b2 : 1.0;',
    'v.eff_rad = (v.radius > 0.1) ? v.radius : 3.2;',
    'v.eff_spin = (v.custom_color > 0.5) ? v.spin : 60.0;',
    'v.eff_arms = (v.arms >= 3.0) ? math.clamp(math.floor(v.arms + 0.5), 3, 9) : 6;',
    'v.eff_range = (v.range > 0.5) ? v.range : 12.0;',
    'v.eff_h = (v.height > 0.2) ? v.height : 3.0;',
    'v.eff_gu = (v.custom_color > 0.5) ? math.floor(v.glyph_u * 256.0 + 0.5) : 0.0;',
    'v.eff_gv = (v.custom_color > 0.5) ? math.floor(v.glyph_v * 256.0 + 0.5) : 0.0;',
  ].join(' ');
}

function makeParticle256({
  identifier,
  numParticles,
  lifetime,
  emitterInit,
  particleUpdate,
  relativePosition,
  billboardSize,
  uvExpr,
}) {
  const t = 'math.clamp(v.particle_age / math.max(v.particle_lifetime, 0.001), 0.0, 1.0)';
  const alpha = `math.clamp(math.min(${t} * 8.0, (1.0 - ${t}) * 2.4), 0.0, 1.0)`;
  return {
    format_version: '1.10.0',
    particle_effect: {
      description: {
        identifier,
        basic_render_parameters: {
          material: 'particles_blend',
          texture: 'textures/particle/ars_glyphs',
        },
      },
      components: {
        'minecraft:emitter_local_space': {
          position: true,
          rotation: false,
        },
        'minecraft:emitter_initialization': {
          creation_expression: emitterInit,
        },
        'minecraft:emitter_rate_instant': {
          num_particles: numParticles,
        },
        'minecraft:emitter_lifetime_once': {
          active_time: lifetime,
        },
        'minecraft:emitter_shape_point': {
          offset: [0, 0, 0],
        },
        'minecraft:particle_lifetime_expression': {
          max_lifetime: lifetime,
        },
        'minecraft:particle_initialization': {
          per_update_expression: particleUpdate,
          per_render_expression: particleUpdate,
        },
        'minecraft:particle_motion_parametric': {
          relative_position: relativePosition,
        },
        'minecraft:particle_appearance_billboard': {
          size: billboardSize,
          facing_camera_mode: 'rotate_xyz',
          uv: {
            texture_width: 256,
            texture_height: 256,
            uv: uvExpr,
            uv_size: [16, 16],
          },
        },
        'minecraft:particle_appearance_tinting': {
          color: [
            `v.eff_r * (1.0 - ${t}) + v.eff_r2 * ${t}`,
            `v.eff_g * (1.0 - ${t}) + v.eff_g2 * ${t}`,
            `v.eff_b * (1.0 - ${t}) + v.eff_b2 * ${t}`,
            alpha,
          ],
        },
      },
    },
  };
}

/** All 18 distinct Molang GPU Particle Emitters (256×256 atlas, zero input var overwrite). */
export function generateParticles18() {
  const baseInit = buildCommonInit256();
  const beamInit = [
    baseInit,
    'v.raw_dx = (v.custom_color > 0.5) ? v.dir_x : 0.0;',
    'v.raw_dy = (v.custom_color > 0.5) ? v.dir_y : 0.0;',
    'v.raw_dz = (v.custom_color > 0.5) ? v.dir_z : 1.0;',
    'v.dir_len = math.sqrt(v.raw_dx * v.raw_dx + v.raw_dy * v.raw_dy + v.raw_dz * v.raw_dz);',
    'v.eff_dx = (v.dir_len > 0.001) ? (v.raw_dx / v.dir_len) : 0.0;',
    'v.eff_dy = (v.dir_len > 0.001) ? (v.raw_dy / v.dir_len) : 0.0;',
    'v.eff_dz = (v.dir_len > 0.001) ? (v.raw_dz / v.dir_len) : 1.0;',
    'v.ref_x = (math.abs(v.eff_dy) < 0.9) ? -v.eff_dz : 0.0;',
    'v.ref_y = (math.abs(v.eff_dy) < 0.9) ? 0.0 : v.eff_dz;',
    'v.ref_z = (math.abs(v.eff_dy) < 0.9) ? v.eff_dx : -v.eff_dy;',
    'v.ref_len = math.sqrt(v.ref_x * v.ref_x + v.ref_y * v.ref_y + v.ref_z * v.ref_z);',
    'v.eff_px = (v.ref_len > 0.001) ? (v.ref_x / v.ref_len) : 1.0;',
    'v.eff_py = (v.ref_len > 0.001) ? (v.ref_y / v.ref_len) : 0.0;',
    'v.eff_pz = (v.ref_len > 0.001) ? (v.ref_z / v.ref_len) : 0.0;',
    'v.eff_qx = v.eff_dy * v.eff_pz - v.eff_dz * v.eff_py;',
    'v.eff_qy = v.eff_dz * v.eff_px - v.eff_dx * v.eff_pz;',
    'v.eff_qz = v.eff_dx * v.eff_py - v.eff_dy * v.eff_px;',
  ].join(' ');

  const normT = '(v.particle_age / math.max(v.particle_lifetime, 0.001))';

  return {
    'lullian_wheel.json': makeParticle256({
      identifier: 'ars_magna:lullian_wheel',
      numParticles: 90,
      lifetime: 1.8,
      emitterInit: baseInit,
      particleUpdate:
        'v.p_ring = math.clamp(math.floor(v.particle_random_2 * 3.0), 0, 2); v.p_rad = (v.p_ring == 0) ? v.eff_rad : ((v.p_ring == 1) ? v.eff_rad * 0.68 : v.eff_rad * 0.36); v.p_dir = (v.p_ring == 1) ? -1.35 : ((v.p_ring == 2) ? 1.8 : 1.0); v.p_ang = v.particle_random_1 * 360.0;',
      relativePosition: [
        'v.p_rad * math.cos(v.p_ang + v.particle_age * v.eff_spin * v.p_dir)',
        '0.22 + v.p_ring * 0.25 + 0.08 * math.sin(v.p_ang * 3.0 + v.particle_age * 180.0)',
        'v.p_rad * math.sin(v.p_ang + v.particle_age * v.eff_spin * v.p_dir)',
      ],
      billboardSize: ['0.24', '0.24'],
      uvExpr: ['(v.particle_random_3 > 0.72) ? v.eff_gu : 160', 0],
    }),
    'hermetic_polygon.json': makeParticle256({
      identifier: 'ars_magna:hermetic_polygon',
      numParticles: 72,
      lifetime: 1.6,
      emitterInit: baseInit,
      particleUpdate:
        'v.p_edge = math.floor(v.particle_random_1 * v.eff_arms); v.p_step = (v.eff_arms >= 5) ? 2 : 1; v.p_a1 = v.p_edge * (360.0 / v.eff_arms); v.p_a2 = (v.p_edge + v.p_step) * (360.0 / v.eff_arms); v.p_u = v.particle_random_2; v.p_lx = math.cos(v.p_a1) * (1.0 - v.p_u) + math.cos(v.p_a2) * v.p_u; v.p_lz = math.sin(v.p_a1) * (1.0 - v.p_u) + math.sin(v.p_a2) * v.p_u;',
      relativePosition: [
        'v.eff_rad * (v.p_lx * math.cos(v.particle_age * v.eff_spin * 0.65) - v.p_lz * math.sin(v.particle_age * v.eff_spin * 0.65))',
        `0.35 + 0.55 * ${normT}`,
        'v.eff_rad * (v.p_lx * math.sin(v.particle_age * v.eff_spin * 0.65) + v.p_lz * math.cos(v.particle_age * v.eff_spin * 0.65))',
      ],
      billboardSize: ['0.23', '0.23'],
      uvExpr: ['(v.particle_random_3 > 0.68) ? 224 : 144', 0],
    }),
    'kircher_beam.json': makeParticle256({
      identifier: 'ars_magna:kircher_beam',
      numParticles: 52,
      lifetime: 0.9,
      emitterInit: beamInit,
      particleUpdate:
        'v.p_t = v.particle_random_1; v.p_is_spiral = (v.particle_random_3 >= 0.35) ? 1.0 : 0.0; v.p_strand = (v.particle_random_2 >= 0.5) ? 180.0 : 0.0; v.p_sr = v.p_is_spiral * (0.24 + 0.14 * math.sin(v.p_t * 180.0));',
      relativePosition: [
        'v.eff_dx * (v.p_t * v.eff_range) + v.p_sr * (v.eff_px * math.cos(v.p_t * 720.0 + v.p_strand + v.particle_age * v.eff_spin * 2.5) + v.eff_qx * math.sin(v.p_t * 720.0 + v.p_strand + v.particle_age * v.eff_spin * 2.5))',
        'v.eff_dy * (v.p_t * v.eff_range) + v.p_sr * (v.eff_py * math.cos(v.p_t * 720.0 + v.p_strand + v.particle_age * v.eff_spin * 2.5) + v.eff_qy * math.sin(v.p_t * 720.0 + v.p_strand + v.particle_age * v.eff_spin * 2.5))',
        'v.eff_dz * (v.p_t * v.eff_range) + v.p_sr * (v.eff_pz * math.cos(v.p_t * 720.0 + v.p_strand + v.particle_age * v.eff_spin * 2.5) + v.eff_qz * math.sin(v.p_t * 720.0 + v.p_strand + v.particle_age * v.eff_spin * 2.5))',
      ],
      billboardSize: ['0.24', '0.24'],
      uvExpr: [144, 0],
    }),
    'epilogism_wave.json': makeParticle256({
      identifier: 'ars_magna:epilogism_wave',
      numParticles: 64,
      lifetime: 1.3,
      emitterInit: baseInit,
      particleUpdate:
        'v.p_ang = v.particle_random_1 * 360.0; v.p_band = (v.particle_random_2 >= 0.5) ? 1.0 : 0.72;',
      relativePosition: [
        `v.eff_rad * v.p_band * (0.18 + 0.82 * ${normT}) * math.cos(v.p_ang)`,
        `0.18 + 0.42 * math.sin(v.p_ang * v.eff_arms + v.particle_age * v.eff_spin * 2.0) * (1.0 - 0.45 * ${normT})`,
        `v.eff_rad * v.p_band * (0.18 + 0.82 * ${normT}) * math.sin(v.p_ang)`,
      ],
      billboardSize: ['0.26', '0.26'],
      uvExpr: ['(v.particle_random_3 > 0.65) ? 64 : 160', '(v.particle_random_3 > 0.65) ? 16 : 0'],
    }),
    'double_helix.json': makeParticle256({
      identifier: 'ars_magna:double_helix',
      numParticles: 56,
      lifetime: 1.7,
      emitterInit: baseInit,
      particleUpdate:
        'v.p_u0 = v.particle_random_1; v.p_phase = (v.particle_random_2 >= 0.5) ? 180.0 : 0.0;',
      relativePosition: [
        `v.eff_rad * 0.42 * math.cos(v.p_u0 * 540.0 + v.p_phase + v.particle_age * v.eff_spin)`,
        `math.clamp(v.p_u0 * 0.7 + 0.3 * ${normT}, 0.0, 1.0) * v.eff_h`,
        `v.eff_rad * 0.42 * math.sin(v.p_u0 * 540.0 + v.p_phase + v.particle_age * v.eff_spin)`,
      ],
      billboardSize: ['0.23', '0.23'],
      uvExpr: ['(v.p_phase > 90.0) ? v.eff_gu : 144', 0],
    }),
    'glyph_sigil_burst.json': makeParticle256({
      identifier: 'ars_magna:glyph_sigil_burst',
      numParticles: 24,
      lifetime: 1.4,
      emitterInit: baseInit,
      particleUpdate:
        'v.p_ang = v.particle_random_1 * 360.0; v.p_phi = (v.particle_random_3 - 0.5) * 90.0; v.p_u_cell = (v.particle_random_4 > 0.45) ? v.eff_gu : (math.clamp(math.floor(v.particle_random_2 * 7.0), 0, 6) + 9) * 16;',
      relativePosition: [
        `v.eff_rad * (0.25 + 0.75 * ${normT}) * math.cos(v.p_phi) * math.cos(v.p_ang + v.particle_age * v.eff_spin * 0.85)`,
        `0.8 + v.eff_rad * 0.55 * (0.2 + 0.8 * ${normT}) * math.sin(v.p_phi)`,
        `v.eff_rad * (0.25 + 0.75 * ${normT}) * math.cos(v.p_phi) * math.sin(v.p_ang + v.particle_age * v.eff_spin * 0.85)`,
      ],
      billboardSize: ['0.42', '0.42'],
      uvExpr: ['v.p_u_cell', 0],
    }),
    // 12 New Commercial Archetype GPU Emitters
    'solar_sanctuary.json': makeParticle256({
      identifier: 'ars_magna:solar_sanctuary',
      numParticles: 72,
      lifetime: 1.9,
      emitterInit: baseInit,
      particleUpdate:
        'v.p_ang = v.particle_random_1 * 360.0; v.p_is_halo = (v.particle_random_2 > 0.5) ? 1.0 : 0.0;',
      relativePosition: [
        'v.eff_rad * (0.55 + 0.4 * v.p_is_halo) * math.cos(v.p_ang + v.particle_age * 45.0)',
        `v.p_is_halo * 2.4 + (1.0 - v.p_is_halo) * (${normT} * v.eff_h)`,
        'v.eff_rad * (0.55 + 0.4 * v.p_is_halo) * math.sin(v.p_ang + v.particle_age * 45.0)',
      ],
      billboardSize: ['0.28', '0.28'],
      uvExpr: ['(v.p_is_halo > 0.5) ? 208 : v.eff_gu', 0],
    }),
    'seraphic_vortex.json': makeParticle256({
      identifier: 'ars_magna:seraphic_vortex',
      numParticles: 68,
      lifetime: 1.4,
      emitterInit: baseInit,
      particleUpdate: 'v.p_ang = v.particle_random_1 * 360.0; v.p_h = v.particle_random_2;',
      relativePosition: [
        `(0.35 + v.p_h * v.eff_rad * 0.65) * math.cos(v.p_ang + v.particle_age * v.eff_spin * 2.2)`,
        `v.p_h * v.eff_h + 0.4 * ${normT}`,
        `(0.35 + v.p_h * v.eff_rad * 0.65) * math.sin(v.p_ang + v.particle_age * v.eff_spin * 2.2)`,
      ],
      billboardSize: ['0.26', '0.26'],
      uvExpr: [0, 16],
    }),
    'temporal_astrolabe.json': makeParticle256({
      identifier: 'ars_magna:temporal_astrolabe',
      numParticles: 76,
      lifetime: 2.0,
      emitterInit: baseInit,
      particleUpdate:
        'v.p_ring = math.floor(v.particle_random_2 * 3.0); v.p_ang = v.particle_random_1 * 360.0;',
      relativePosition: [
        'v.eff_rad * (0.45 + 0.25 * v.p_ring) * math.cos(v.p_ang + v.particle_age * ((v.p_ring == 1) ? -80.0 : 50.0))',
        '1.2 + ((v.p_ring == 1) ? 0.65 : 0.0) * math.sin(v.p_ang + v.particle_age * 60.0)',
        'v.eff_rad * (0.45 + 0.25 * v.p_ring) * math.sin(v.p_ang + v.particle_age * ((v.p_ring == 1) ? -80.0 : 50.0))',
      ],
      billboardSize: ['0.25', '0.25'],
      uvExpr: [96, 16],
    }),
    'thunder_lance.json': makeParticle256({
      identifier: 'ars_magna:thunder_lance',
      numParticles: 48,
      lifetime: 0.75,
      emitterInit: beamInit,
      particleUpdate:
        'v.p_t = v.particle_random_1; v.p_zig = math.sin(v.p_t * 1440.0 + v.particle_age * 720.0) * 0.28;',
      relativePosition: [
        'v.eff_dx * (v.p_t * v.eff_range) + v.eff_px * v.p_zig',
        'v.eff_dy * (v.p_t * v.eff_range) + v.eff_py * v.p_zig',
        'v.eff_dz * (v.p_t * v.eff_range) + v.eff_pz * v.p_zig',
      ],
      billboardSize: ['0.32', '0.32'],
      uvExpr: [48, 16],
    }),
    'athanor_furnace.json': makeParticle256({
      identifier: 'ars_magna:athanor_furnace',
      numParticles: 64,
      lifetime: 1.5,
      emitterInit: baseInit,
      particleUpdate:
        'v.p_ang = v.particle_random_1 * 360.0; v.p_r = (0.25 + 0.75 * v.particle_random_2) * v.eff_rad * 0.65;',
      relativePosition: [
        'v.p_r * math.cos(v.p_ang + v.particle_age * 160.0)',
        `${normT} * v.eff_h * 0.9`,
        'v.p_r * math.sin(v.p_ang + v.particle_age * 160.0)',
      ],
      billboardSize: ['0.24', '0.24'],
      uvExpr: [112, 16],
    }),
    'alchemical_prism.json': makeParticle256({
      identifier: 'ars_magna:alchemical_prism',
      numParticles: 60,
      lifetime: 1.6,
      emitterInit: baseInit,
      particleUpdate:
        'v.p_edge = math.floor(v.particle_random_1 * 3.0); v.p_a1 = v.p_edge * 120.0; v.p_a2 = (v.p_edge + 1.0) * 120.0; v.p_u = v.particle_random_2; v.p_tier = (v.particle_random_3 > 0.5) ? 1.8 : 0.4;',
      relativePosition: [
        'v.eff_rad * 0.65 * (math.cos(v.p_a1 + v.particle_age * 90.0) * (1.0 - v.p_u) + math.cos(v.p_a2 + v.particle_age * 90.0) * v.p_u)',
        'v.p_tier + 0.15 * math.sin(v.particle_age * 180.0 + v.p_a1)',
        'v.eff_rad * 0.65 * (math.sin(v.p_a1 + v.particle_age * 90.0) * (1.0 - v.p_u) + math.sin(v.p_a2 + v.particle_age * 90.0) * v.p_u)',
      ],
      billboardSize: ['0.26', '0.26'],
      uvExpr: [192, 0],
    }),
    'magnetic_well.json': makeParticle256({
      identifier: 'ars_magna:magnetic_well',
      numParticles: 68,
      lifetime: 1.5,
      emitterInit: baseInit,
      particleUpdate:
        'v.p_ang = v.particle_random_1 * 360.0; v.p_r0 = (0.65 + 0.55 * v.particle_random_2) * v.eff_rad;',
      relativePosition: [
        `v.p_r0 * (1.0 - 0.85 * ${normT}) * math.cos(v.p_ang + v.particle_age * 210.0)`,
        `0.45 + 0.6 * math.sin(v.p_ang) * (1.0 - ${normT})`,
        `v.p_r0 * (1.0 - 0.85 * ${normT}) * math.sin(v.p_ang + v.particle_age * 210.0)`,
      ],
      billboardSize: ['0.24', '0.24'],
      uvExpr: [16, 16],
    }),
    'tidal_surge.json': makeParticle256({
      identifier: 'ars_magna:tidal_surge',
      numParticles: 64,
      lifetime: 1.35,
      emitterInit: baseInit,
      particleUpdate:
        'v.p_ang = v.particle_random_1 * 360.0; v.p_r = 0.25 + 0.75 * v.particle_random_2;',
      relativePosition: [
        `v.eff_rad * v.p_r * ${normT} * math.cos(v.p_ang)`,
        `0.15 + 0.9 * math.sin(${normT} * 180.0)`,
        `v.eff_rad * v.p_r * ${normT} * math.sin(v.p_ang)`,
      ],
      billboardSize: ['0.28', '0.28'],
      uvExpr: [64, 16],
    }),
    'verdant_canopy.json': makeParticle256({
      identifier: 'ars_magna:verdant_canopy',
      numParticles: 60,
      lifetime: 1.75,
      emitterInit: baseInit,
      particleUpdate:
        'v.p_ang = v.particle_random_1 * 360.0; v.p_r = (0.35 + 0.65 * v.particle_random_2) * v.eff_rad;',
      relativePosition: [
        'v.p_r * math.cos(v.p_ang + v.particle_age * 70.0)',
        `0.2 + ${normT} * 2.3 + 0.18 * math.sin(v.p_ang * 2.0 + v.particle_age * 160.0)`,
        'v.p_r * math.sin(v.p_ang + v.particle_age * 70.0)',
      ],
      billboardSize: ['0.27', '0.27'],
      uvExpr: [32, 16],
    }),
    'sylvan_cyclone.json': makeParticle256({
      identifier: 'ars_magna:sylvan_cyclone',
      numParticles: 64,
      lifetime: 1.35,
      emitterInit: baseInit,
      particleUpdate: 'v.p_ang = v.particle_random_1 * 360.0; v.p_h = v.particle_random_2;',
      relativePosition: [
        'v.eff_rad * 0.52 * math.cos(v.p_ang + v.particle_age * 260.0)',
        'v.p_h * 2.8',
        'v.eff_rad * 0.52 * math.sin(v.p_ang + v.particle_age * 260.0)',
      ],
      billboardSize: ['0.28', '0.28'],
      uvExpr: [32, 16],
    }),
    'mineral_sonar.json': makeParticle256({
      identifier: 'ars_magna:mineral_sonar',
      numParticles: 56,
      lifetime: 1.6,
      emitterInit: baseInit,
      particleUpdate:
        'v.p_ang = v.particle_random_1 * 360.0; v.p_pulse = math.floor(v.particle_random_2 * 2.0) * 0.35;',
      relativePosition: [
        `v.eff_rad * (0.2 + 0.9 * math.clamp(${normT} + v.p_pulse * 0.4, 0.0, 1.0)) * math.cos(v.p_ang)`,
        '0.35',
        `v.eff_rad * (0.2 + 0.9 * math.clamp(${normT} + v.p_pulse * 0.4, 0.0, 1.0)) * math.sin(v.p_ang)`,
      ],
      billboardSize: ['0.26', '0.26'],
      uvExpr: [224, 0],
    }),
    'gloria_crown.json': makeParticle256({
      identifier: 'ars_magna:gloria_crown',
      numParticles: 64,
      lifetime: 1.8,
      emitterInit: baseInit,
      particleUpdate:
        'v.p_ang = v.particle_random_1 * 360.0; v.p_peak = 0.25 * math.abs(math.sin(v.p_ang * 4.0));',
      relativePosition: [
        'v.eff_rad * 0.48 * math.cos(v.p_ang + v.particle_age * 65.0)',
        `1.65 + v.p_peak + 0.45 * ${normT}`,
        'v.eff_rad * 0.48 * math.sin(v.p_ang + v.particle_age * 65.0)',
      ],
      billboardSize: ['0.3', '0.3'],
      uvExpr: [80, 16],
    }),
  };
}

/**
 * Generates native Bedrock JSON UI:
 * - RP/ui/_ui_defs.json
 * - RP/ui/ars_magna_hud.json (36-segment Blue Mana Bar + floating Lens Card + active Spell Badge)
 * - RP/ui/hud_screen.json (mounts ars_magna_hud & suppresses 'ars_hud:' inside vanilla title text)
 */
export function buildUiFiles() {
  const manaSegments = [];
  for (let i = 1; i <= 36; i += 1) {
    const tok = `~${i < 10 ? `0${i}` : `${i}`}`;
    manaSegments.push({
      [`seg_${i}`]: {
        type: 'image',
        texture: 'textures/ui/ars_mana_seg',
        size: [5, 5],
        layer: 3,
        bindings: [
          {
            binding_type: 'view',
            source_control_name: 'ars_mana_data',
            source_property_name: `(not ((#preserved_text - '${tok}') = #preserved_text))`,
            target_property_name: '#visible',
          },
        ],
      },
    });
  }

  const arsMagnaHud = {
    namespace: 'ars_magna_hud',
    ars_mana_data: {
      type: 'panel',
      size: [0, 0],
      visible: false,
      property_bag: { '#preserved_text': '' },
      bindings: [
        { binding_name: '#hud_title_text_string' },
        {
          binding_name: '#hud_title_text_string',
          binding_name_override: '#preserved_text',
          binding_condition: 'visibility_changed',
        },
        {
          binding_type: 'view',
          source_property_name:
            "(not (#hud_title_text_string = #preserved_text) and not ((#hud_title_text_string - 'ars_m:') = #hud_title_text_string))",
          target_property_name: '#visible',
        },
      ],
    },
    ars_lens_data: {
      type: 'panel',
      size: [0, 0],
      visible: false,
      property_bag: { '#preserved_text': '' },
      bindings: [
        { binding_name: '#hud_subtitle_text_string' },
        {
          binding_name: '#hud_subtitle_text_string',
          binding_name_override: '#preserved_text',
          binding_condition: 'visibility_changed',
        },
        {
          binding_type: 'view',
          source_property_name:
            "(not (#hud_subtitle_text_string = #preserved_text) and not ((#hud_subtitle_text_string - 'ars_l:') = #hud_subtitle_text_string))",
          target_property_name: '#visible',
        },
      ],
    },
    mana_bar_panel: {
      type: 'panel',
      anchor_from: 'bottom_middle',
      anchor_to: 'bottom_middle',
      offset: [0, -56],
      size: [182, 7],
      layer: 10,
      bindings: [
        {
          binding_type: 'view',
          source_control_name: 'ars_mana_data',
          source_property_name: "(not ((#preserved_text - 'ars_m:SHOW') = #preserved_text))",
          target_property_name: '#visible',
        },
      ],
      controls: [
        {
          frame: {
            type: 'image',
            texture: 'textures/ui/ars_mana_frame',
            size: [182, 7],
            layer: 1,
          },
        },
        {
          segments: {
            type: 'stack_panel',
            orientation: 'horizontal',
            anchor_from: 'left_middle',
            anchor_to: 'left_middle',
            offset: [1, 0],
            size: [180, 5],
            layer: 2,
            controls: manaSegments,
          },
        },
      ],
    },
    lens_floating_card: {
      type: 'image',
      texture: 'textures/ui/ars_lens_panel',
      anchor_from: 'top_right',
      anchor_to: 'top_right',
      offset: [-8, 8],
      size: [176, '100%c + 12px'],
      layer: 15,
      bindings: [
        {
          binding_type: 'view',
          source_control_name: 'ars_lens_data',
          source_property_name: "(not ((#preserved_text - 'ars_l:SHOW') = #preserved_text))",
          target_property_name: '#visible',
        },
      ],
      controls: [
        {
          lens_text_label: {
            type: 'label',
            text: '#text',
            color: [0.95, 0.96, 1.0],
            shadow: true,
            font_scale_factor: 0.78,
            size: [164, 'default'],
            anchor_from: 'center',
            anchor_to: 'center',
            bindings: [
              {
                binding_type: 'view',
                source_control_name: 'ars_lens_data',
                source_property_name: "(#preserved_text - 'ars_l:SHOW')",
                target_property_name: '#text',
              },
            ],
          },
        },
      ],
    },
    root: {
      type: 'panel',
      size: ['100%', '100%'],
      controls: [
        { 'ars_mana_data@ars_magna_hud.ars_mana_data': {} },
        { 'ars_lens_data@ars_magna_hud.ars_lens_data': {} },
        { 'mana_bar_panel@ars_magna_hud.mana_bar_panel': {} },
        { 'lens_floating_card@ars_magna_hud.lens_floating_card': {} },
      ],
    },
  };

  const hudScreen = {
    namespace: 'hud',
    root_panel: {
      modifications: [
        {
          array_name: 'controls',
          operation: 'insert_front',
          value: { 'ars_magna_hud_root@ars_magna_hud.root': {} },
        },
      ],
    },
    hud_title_text: {
      modifications: [
        {
          array_name: 'bindings',
          operation: 'insert_back',
          value: { binding_name: '#hud_title_text_string' },
        },
        {
          array_name: 'bindings',
          operation: 'insert_back',
          value: { binding_name: '#hud_subtitle_text_string' },
        },
        {
          array_name: 'bindings',
          operation: 'insert_back',
          value: {
            binding_type: 'view',
            source_property_name:
              "(((#hud_title_text_string - 'ars_m:') = #hud_title_text_string) and ((#hud_subtitle_text_string - 'ars_l:') = #hud_subtitle_text_string))",
            target_property_name: '#visible',
          },
        },
      ],
    },
  };

  return {
    '_ui_defs.json': { ui_defs: ['ui/ars_magna_hud.json'] },
    'ars_magna_hud.json': arsMagnaHud,
    'hud_screen.json': hudScreen,
  };
}
