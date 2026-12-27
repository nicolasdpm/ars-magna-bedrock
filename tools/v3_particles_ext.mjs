// v3.0 GPU Particle Extension: expanded 256×256 glyph atlas (rows 0..3)
// + 18 additional pure-Molang GPU particle emitters (total = 36 emitters).

const WHITE = [255, 255, 255];

/**
 * Stamps Rows 2 and 3 + missing Row 1 cols 8..15 onto the 256×256 glyph atlas:
 * - Row 1 cols 8..15: flame, drop, wind, rock, note, shield, optical eye, compass
 * - Row 2 cols 0..8: 9 Kircher Mnemonic Hieroglyphs (AMS II pp. 478–479)
 * - Row 2 cols 9..15: 7 Planetary Symbols (Sol, Luna, Mars, Mercurius, Iupiter, Venus, Saturnus)
 * - Row 3 cols 0..8: 9 Kircher Relative Sigils (=, ♡, ●—○, α, ⊙, ω, MA, Æ, Mi)
 * - Row 3 cols 9..12: 4 Elemental Triangles (Ignis, Aer, Aqua, Terra)
 * - Row 3 cols 13..15: 3 Figure T Triangles (BCD, EFG, HIK)
 */
export function stampExtendedAtlasCells(atlas, Canvas, regularPolygon) {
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

  // Row 1 cols 8..15: themed icons
  stampCell(8, 1, (g) => {
    // Flame
    g.drawPolygonOutline(
      [
        [8, 2],
        [12, 8.5],
        [10.2, 13],
        [5.8, 13],
        [4, 8.5],
      ],
      1.15,
      WHITE,
      1,
      0.5,
    );
    g.drawGlow(8, 9.5, 3.0, WHITE, 0.8, 1.7);
  });
  stampCell(9, 1, (g) => {
    // Water drop
    g.drawPolygonOutline(
      [
        [8, 2.2],
        [12, 9],
        [10.5, 13],
        [5.5, 13],
        [4, 9],
      ],
      1.15,
      WHITE,
      1,
      0.5,
    );
  });
  stampCell(10, 1, (g) => {
    // Wind lines
    g.drawSegment(2.5, 5, 12.5, 5, 1.15, WHITE, 1, 0.45);
    g.drawSegment(3.5, 8, 13.5, 8, 1.15, WHITE, 1, 0.45);
    g.drawSegment(2.5, 11, 10.5, 11, 1.15, WHITE, 1, 0.45);
  });
  stampCell(11, 1, (g) => {
    // Rock hexagon
    g.drawPolygonOutline(regularPolygon(m, m, 5.5, 6, 30), 1.25, WHITE, 1, 0.5);
  });
  stampCell(12, 1, (g) => {
    // Musical note
    g.drawCircle(5.8, 11.2, 2.0, WHITE, 1, 0.45);
    g.drawSegment(7.5, 11.2, 7.5, 3.2, 1.25, WHITE, 1, 0.45);
    g.drawSegment(7.5, 3.5, 12.5, 5.2, 1.35, WHITE, 1, 0.45);
  });
  stampCell(13, 1, (g) => {
    // Shield
    g.drawPolygonOutline(
      [
        [4, 3],
        [12, 3],
        [12, 8.5],
        [8, 13.5],
        [4, 8.5],
      ],
      1.15,
      WHITE,
      1,
      0.5,
    );
  });
  stampCell(14, 1, (g) => {
    // Optical eye
    g.drawSegment(2.2, 8, 8, 4.2, 1.1, WHITE, 1, 0.45);
    g.drawSegment(8, 4.2, 13.8, 8, 1.1, WHITE, 1, 0.45);
    g.drawSegment(13.8, 8, 8, 11.8, 1.1, WHITE, 1, 0.45);
    g.drawSegment(8, 11.8, 2.2, 8, 1.1, WHITE, 1, 0.45);
    g.drawCircle(m, m, 1.75, WHITE, 1, 0.4);
  });
  stampCell(15, 1, (g) => {
    // Compass rose
    g.drawPolygonOutline(
      [
        [8, 2],
        [9.5, 6.5],
        [14, 8],
        [9.5, 9.5],
        [8, 14],
        [6.5, 9.5],
        [2, 8],
        [6.5, 6.5],
      ],
      1.0,
      WHITE,
      1,
      0.45,
    );
  });

  // Row 2 cols 0..8: 9 Kircher Mnemonic Hieroglyphs
  stampCell(0, 2, (g) => {
    // B: Open hand (Manus explicata)
    g.drawCircle(8, 10.5, 2.6, WHITE, 1, 0.45);
    for (const [fx, fy] of [
      [4, 5.5],
      [6, 3.2],
      [8, 2.8],
      [10, 3.5],
      [12, 6.2],
    ]) {
      g.drawSegment(8, 9.5, fx, fy, 1.0, WHITE, 1, 0.4);
    }
  });
  stampCell(1, 2, (g) => {
    // C: Extended arms (Brachia extensa)
    g.drawCircle(8, 4.5, 1.7, WHITE, 1, 0.4);
    g.drawSegment(2.2, 7.5, 13.8, 7.5, 1.25, WHITE, 1, 0.45);
    g.drawSegment(8, 6.2, 8, 13.5, 1.25, WHITE, 1, 0.45);
  });
  stampCell(2, 2, (g) => {
    // D: Clepsydra / hourglass
    g.drawPolygonOutline(
      [
        [4, 3],
        [12, 3],
        [4, 13],
        [12, 13],
      ],
      1.15,
      WHITE,
      1,
      0.45,
    );
  });
  stampCell(3, 2, (g) => {
    // E: Arm with scepter
    g.drawSegment(4, 12.5, 11.5, 4.0, 1.35, WHITE, 1, 0.45);
    g.drawCircle(11.8, 3.8, 1.9, WHITE, 1, 0.45);
  });
  stampCell(4, 2, (g) => {
    // F: Eye (Oculus)
    g.drawRing(m, m, 3.0, 4.1, WHITE, 1, 0.45);
    g.drawCircle(m, m, 1.5, WHITE, 1, 0.4);
    g.drawSegment(2.2, 8, 5, 5.2, 0.9, WHITE, 0.9, 0.4);
    g.drawSegment(13.8, 8, 11, 5.2, 0.9, WHITE, 0.9, 0.4);
  });
  stampCell(5, 2, (g) => {
    // G: Apple / Fruit (Pomum)
    g.drawCircle(m, 9.0, 4.2, WHITE, 1, 0.45);
    g.drawSegment(8, 4.8, 9.8, 2.5, 1.15, WHITE, 1, 0.4);
  });
  stampCell(6, 2, (g) => {
    // H: Balance / Scales (Bilanx)
    g.drawSegment(8, 3, 8, 13, 1.1, WHITE, 1, 0.45);
    g.drawSegment(3, 5.5, 13, 5.5, 1.15, WHITE, 1, 0.45);
    g.drawSegment(3, 5.5, 4.5, 9.5, 0.95, WHITE, 1, 0.4);
    g.drawSegment(13, 5.5, 11.5, 9.5, 0.95, WHITE, 1, 0.4);
    g.drawSegment(2.2, 9.8, 6.2, 9.8, 1.1, WHITE, 1, 0.4);
    g.drawSegment(9.8, 9.8, 13.8, 9.8, 1.1, WHITE, 1, 0.4);
  });
  stampCell(7, 2, (g) => {
    // I: Open chest / radiant diamond heart (Pectus apertum)
    g.drawPolygonOutline(regularPolygon(m, m, 5.4, 4, -90), 1.15, WHITE, 1, 0.45);
    g.drawCircle(m, m, 1.7, WHITE, 1, 0.4);
  });
  stampCell(8, 2, (g) => {
    // K: Crowned head (Caput coronatum)
    g.drawPolygonOutline(
      [
        [3, 9],
        [4.5, 4],
        [8, 7],
        [11.5, 4],
        [13, 9],
      ],
      1.1,
      WHITE,
      1,
      0.45,
    );
    g.drawRing(8, 11.2, 1.8, 2.7, WHITE, 1, 0.4);
  });

  // Row 2 cols 9..15: 7 Planetary Symbols
  stampCell(9, 2, (g) => {
    // Sol
    g.drawRing(m, m, 4.3, 5.4, WHITE, 1, 0.45);
    g.drawCircle(m, m, 1.6, WHITE, 1, 0.4);
  });
  stampCell(10, 2, (g) => {
    // Luna crescent
    g.drawRing(m, m, 3.6, 5.2, (dx) => (dx < 1.5 ? WHITE : [0, 0, 0]), 1, 0.45);
  });
  stampCell(11, 2, (g) => {
    // Mars
    g.drawRing(6.8, 9.2, 2.8, 3.8, WHITE, 1, 0.45);
    g.drawSegment(9.2, 6.8, 13, 3, 1.15, WHITE, 1, 0.4);
    g.drawSegment(10, 3, 13, 3, 1.1, WHITE, 1, 0.4);
    g.drawSegment(13, 3, 13, 6, 1.1, WHITE, 1, 0.4);
  });
  stampCell(12, 2, (g) => {
    // Mercurius
    g.drawRing(8, 6.8, 2.2, 3.1, WHITE, 1, 0.4);
    g.drawSegment(8, 9.9, 8, 13.8, 1.1, WHITE, 1, 0.4);
    g.drawSegment(5.5, 11.8, 10.5, 11.8, 1.1, WHITE, 1, 0.4);
    g.drawSegment(5.5, 3.2, 8, 4.2, 1.0, WHITE, 1, 0.4);
    g.drawSegment(10.5, 3.2, 8, 4.2, 1.0, WHITE, 1, 0.4);
  });
  stampCell(13, 2, (g) => {
    // Iupiter
    g.drawSegment(4.5, 4, 8, 7.5, 1.15, WHITE, 1, 0.4);
    g.drawSegment(4, 10.5, 12.5, 10.5, 1.15, WHITE, 1, 0.4);
    g.drawSegment(10, 4, 10, 13.5, 1.15, WHITE, 1, 0.4);
  });
  stampCell(14, 2, (g) => {
    // Venus
    g.drawRing(8, 6.0, 2.6, 3.6, WHITE, 1, 0.4);
    g.drawSegment(8, 9.6, 8, 13.8, 1.15, WHITE, 1, 0.4);
    g.drawSegment(5.5, 11.8, 10.5, 11.8, 1.15, WHITE, 1, 0.4);
  });
  stampCell(15, 2, (g) => {
    // Saturnus
    g.drawSegment(5.5, 2.8, 5.5, 11.8, 1.15, WHITE, 1, 0.4);
    g.drawSegment(3.5, 5.0, 8.2, 5.0, 1.15, WHITE, 1, 0.4);
    g.drawSegment(5.5, 9.2, 11.5, 9.2, 1.15, WHITE, 1, 0.4);
    g.drawSegment(11.5, 9.2, 10.2, 13.5, 1.15, WHITE, 1, 0.4);
  });

  // Row 3 cols 0..8: 9 Kircher Relative Sigils
  stampCell(0, 3, (g) => {
    // = Differentia
    g.drawSegment(3.2, 6.0, 12.8, 6.0, 1.35, WHITE, 1, 0.45);
    g.drawSegment(3.2, 10.0, 12.8, 10.0, 1.35, WHITE, 1, 0.45);
  });
  stampCell(1, 3, (g) => {
    // ≈ Concordantia
    g.drawSegment(3, 6.5, 6, 4.5, 1.2, WHITE, 1, 0.4);
    g.drawSegment(6, 4.5, 10, 7.5, 1.2, WHITE, 1, 0.4);
    g.drawSegment(10, 7.5, 13, 5.5, 1.2, WHITE, 1, 0.4);
    g.drawSegment(3, 11, 6, 9, 1.2, WHITE, 1, 0.4);
    g.drawSegment(6, 9, 10, 12, 1.2, WHITE, 1, 0.4);
    g.drawSegment(10, 12, 13, 10, 1.2, WHITE, 1, 0.4);
  });
  stampCell(2, 3, (g) => {
    // ●—○ Contrarietas
    g.drawCircle(4.2, 8, 2.0, WHITE, 1, 0.4);
    g.drawSegment(6.2, 8, 9.8, 8, 1.15, WHITE, 1, 0.4);
    g.drawRing(11.8, 8, 1.3, 2.1, WHITE, 1, 0.4);
  });
  stampCell(3, 3, (g) => {
    // α Principium
    g.drawRing(6.8, 8, 2.3, 3.2, WHITE, 1, 0.4);
    g.drawSegment(8.8, 6, 13, 11, 1.15, WHITE, 1, 0.4);
    g.drawSegment(8.8, 10, 13, 5, 1.15, WHITE, 1, 0.4);
  });
  stampCell(4, 3, (g) => {
    // ⊙ Medium
    g.drawRing(m, m, 4.4, 5.5, WHITE, 1, 0.45);
    g.drawCircle(m, m, 1.8, WHITE, 1, 0.4);
  });
  stampCell(5, 3, (g) => {
    // ω Finis
    g.drawSegment(3, 11.5, 6.2, 11.5, 1.2, WHITE, 1, 0.4);
    g.drawSegment(9.8, 11.5, 13, 11.5, 1.2, WHITE, 1, 0.4);
    g.drawRing(8, 7.8, 2.8, 3.9, WHITE, 1, 0.4);
  });
  stampCell(6, 3, (g) => {
    // > Maioritas
    g.drawSegment(4, 3.5, 12, 8, 1.4, WHITE, 1, 0.45);
    g.drawSegment(12, 8, 4, 12.5, 1.4, WHITE, 1, 0.45);
  });
  stampCell(7, 3, (g) => {
    // Æ Aequalitas
    g.drawSegment(3.5, 12.5, 8, 3.5, 1.15, WHITE, 1, 0.4);
    g.drawSegment(8, 3.5, 12.5, 3.5, 1.15, WHITE, 1, 0.4);
    g.drawSegment(5.5, 8, 12, 8, 1.15, WHITE, 1, 0.4);
    g.drawSegment(8, 12.5, 12.5, 12.5, 1.15, WHITE, 1, 0.4);
  });
  stampCell(8, 3, (g) => {
    // < Minoritas
    g.drawSegment(12, 3.5, 4, 8, 1.4, WHITE, 1, 0.45);
    g.drawSegment(4, 8, 12, 12.5, 1.4, WHITE, 1, 0.45);
  });

  // Row 3 cols 9..12: 4 Elemental Triangles
  stampCell(9, 3, (g) =>
    // Ignis (upward)
    g.drawPolygonOutline(regularPolygon(m, 9, 5.6, 3, -90), 1.25, WHITE, 1, 0.45),
  );
  stampCell(10, 3, (g) => {
    // Aer (upward with bar)
    g.drawPolygonOutline(regularPolygon(m, 9, 5.6, 3, -90), 1.15, WHITE, 1, 0.45);
    g.drawSegment(3.2, 6.2, 12.8, 6.2, 1.15, WHITE, 1, 0.4);
  });
  stampCell(11, 3, (g) =>
    // Aqua (downward)
    g.drawPolygonOutline(regularPolygon(m, 7, 5.6, 3, 90), 1.25, WHITE, 1, 0.45),
  );
  stampCell(12, 3, (g) => {
    // Terra (downward with bar)
    g.drawPolygonOutline(regularPolygon(m, 7, 5.6, 3, 90), 1.15, WHITE, 1, 0.45);
    g.drawSegment(3.2, 9.8, 12.8, 9.8, 1.15, WHITE, 1, 0.4);
  });

  // Row 3 cols 13..15: 3 Figure T Triangles (nested circles + triangles)
  for (const [col, rot] of [
    [13, -90],
    [14, -50],
    [15, -10],
  ]) {
    stampCell(col, 3, (g) => {
      g.drawRing(m, m, 5.4, 6.2, WHITE, 0.85, 0.45);
      g.drawPolygonOutline(regularPolygon(m, m, 5.0, 3, rot), 1.15, WHITE, 1, 0.45);
    });
  }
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

/** 18 New v3.0 GPU Molang Particle Emitters (total 36 with generateParticles18). */
export function generateParticlesExtra18() {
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
    'catoptric_mirror.json': makeParticle256({
      identifier: 'ars_magna:catoptric_mirror',
      numParticles: 64,
      lifetime: 1.5,
      emitterInit: beamInit,
      particleUpdate: 'v.p_ang = v.particle_random_1 * 360.0; v.p_r = v.particle_random_2;',
      relativePosition: [
        `v.eff_px * (v.eff_rad * 0.55 * v.p_r * math.cos(v.p_ang)) + v.eff_dx * (0.6 + 1.2 * ${normT})`,
        '1.2 + v.eff_rad * 0.55 * v.p_r * math.sin(v.p_ang)',
        `v.eff_pz * (v.eff_rad * 0.55 * v.p_r * math.cos(v.p_ang)) + v.eff_dz * (0.6 + 1.2 * ${normT})`,
      ],
      billboardSize: ['0.28', '0.28'],
      uvExpr: ['v.eff_gu', 'v.eff_gv'],
    }),
    'optical_prism_fan.json': makeParticle256({
      identifier: 'ars_magna:optical_prism_fan',
      numParticles: 60,
      lifetime: 1.2,
      emitterInit: beamInit,
      particleUpdate:
        'v.p_fan = (v.particle_random_1 - 0.5) * 70.0; v.p_d = v.particle_random_2 * v.eff_range * 0.85;',
      relativePosition: [
        `(v.eff_dx * math.cos(v.p_fan) - v.eff_dz * math.sin(v.p_fan)) * v.p_d * (0.35 + 0.65 * ${normT})`,
        `0.8 + v.eff_dy * v.p_d * 0.5 + 0.25 * math.sin(v.p_fan * 3.0)`,
        `(v.eff_dx * math.sin(v.p_fan) + v.eff_dz * math.cos(v.p_fan)) * v.p_d * (0.35 + 0.65 * ${normT})`,
      ],
      billboardSize: ['0.24', '0.24'],
      uvExpr: [224, 16],
    }),
    'planetary_orrery.json': makeParticle256({
      identifier: 'ars_magna:planetary_orrery',
      numParticles: 70,
      lifetime: 2.2,
      emitterInit: baseInit,
      particleUpdate:
        'v.p_orb = math.floor(v.particle_random_2 * 7.0); v.p_ang = v.particle_random_1 * 360.0; v.p_r = 0.5 + v.p_orb * (v.eff_rad * 0.14); v.p_spd = v.eff_spin * (1.8 - v.p_orb * 0.18);',
      relativePosition: [
        'v.p_r * math.cos(v.p_ang + v.particle_age * v.p_spd)',
        '1.2 + 0.32 * v.p_orb * math.sin(v.p_ang * 0.5 + v.particle_age * 40.0)',
        'v.p_r * math.sin(v.p_ang + v.particle_age * v.p_spd)',
      ],
      billboardSize: ['0.26', '0.26'],
      uvExpr: ['(math.floor(v.particle_random_3 * 7.0) + 9) * 16', 32],
    }),
    'quadrature_squares.json': makeParticle256({
      identifier: 'ars_magna:quadrature_squares',
      numParticles: 64,
      lifetime: 1.8,
      emitterInit: baseInit,
      particleUpdate:
        'v.p_tier = math.floor(v.particle_random_3 * 3.0); v.p_side = math.floor(v.particle_random_1 * 4.0); v.p_u = v.particle_random_2 * 2.0 - 1.0; v.p_s = (v.p_tier == 0) ? 0.55 : ((v.p_tier == 1) ? 0.8 : 1.05); v.p_lx = (v.p_side == 0) ? v.p_u : ((v.p_side == 1) ? 1.0 : ((v.p_side == 2) ? -v.p_u : -1.0)); v.p_lz = (v.p_side == 0) ? 1.0 : ((v.p_side == 1) ? -v.p_u : ((v.p_side == 2) ? -1.0 : v.p_u));',
      relativePosition: [
        'v.eff_rad * v.p_s * (v.p_lx * math.cos(v.particle_age * v.eff_spin * 0.45) - v.p_lz * math.sin(v.particle_age * v.eff_spin * 0.45))',
        '0.35 + v.p_tier * 0.65',
        'v.eff_rad * v.p_s * (v.p_lx * math.sin(v.particle_age * v.eff_spin * 0.45) + v.p_lz * math.cos(v.particle_age * v.eff_spin * 0.45))',
      ],
      billboardSize: ['0.22', '0.22'],
      uvExpr: [224, 0],
    }),
    'botanical_spiral.json': makeParticle256({
      identifier: 'ars_magna:botanical_spiral',
      numParticles: 68,
      lifetime: 1.9,
      emitterInit: baseInit,
      particleUpdate: 'v.p_idx = v.particle_random_1; v.p_ang = v.p_idx * 137.5 * 8.0;',
      relativePosition: [
        `v.eff_rad * 0.72 * math.sqrt(v.p_idx) * math.cos(v.p_ang + v.particle_age * v.eff_spin)`,
        `0.25 + v.p_idx * v.eff_h * (0.5 + 0.5 * ${normT})`,
        `v.eff_rad * 0.72 * math.sqrt(v.p_idx) * math.sin(v.p_ang + v.particle_age * v.eff_spin)`,
      ],
      billboardSize: ['0.28', '0.28'],
      uvExpr: [32, 16],
    }),
    'graft_helix.json': makeParticle256({
      identifier: 'ars_magna:graft_helix',
      numParticles: 64,
      lifetime: 1.8,
      emitterInit: baseInit,
      particleUpdate:
        'v.p_u = v.particle_random_1; v.p_br = math.floor(v.particle_random_2 * 3.0) * 120.0;',
      relativePosition: [
        'v.eff_rad * 0.55 * v.p_u * math.cos(v.p_br + v.p_u * 360.0 + v.particle_age * v.eff_spin)',
        '0.15 + v.p_u * v.eff_h',
        'v.eff_rad * 0.55 * v.p_u * math.sin(v.p_br + v.p_u * 360.0 + v.particle_age * v.eff_spin)',
      ],
      billboardSize: ['0.25', '0.25'],
      uvExpr: ['v.eff_gu', 'v.eff_gv'],
    }),
    'subterranean_pillar.json': makeParticle256({
      identifier: 'ars_magna:subterranean_pillar',
      numParticles: 64,
      lifetime: 1.5,
      emitterInit: baseInit,
      particleUpdate:
        'v.p_ang = v.particle_random_1 * 360.0; v.p_h = v.particle_random_2; v.p_r = 0.35 + (1.0 - v.p_h) * 0.55;',
      relativePosition: [
        'v.eff_rad * 0.48 * v.p_r * math.cos(v.p_ang + v.particle_age * v.eff_spin * 1.4)',
        `v.p_h * v.eff_h * math.clamp(${normT} * 1.8, 0.0, 1.0)`,
        'v.eff_rad * 0.48 * v.p_r * math.sin(v.p_ang + v.particle_age * v.eff_spin * 1.4)',
      ],
      billboardSize: ['0.27', '0.27'],
      uvExpr: [176, 16],
    }),
    'seismic_ring.json': makeParticle256({
      identifier: 'ars_magna:seismic_ring',
      numParticles: 68,
      lifetime: 1.25,
      emitterInit: baseInit,
      particleUpdate:
        'v.p_ang = v.particle_random_1 * 360.0; v.p_ring = math.floor(v.particle_random_2 * 2.0);',
      relativePosition: [
        `v.eff_rad * math.clamp(${normT} * 1.2 - v.p_ring * 0.25, 0.05, 1.0) * math.cos(v.p_ang)`,
        `0.12 + 0.5 * math.sin(math.clamp(${normT} * 2.0, 0.0, 1.0) * 180.0)`,
        `v.eff_rad * math.clamp(${normT} * 1.2 - v.p_ring * 0.25, 0.05, 1.0) * math.sin(v.p_ang)`,
      ],
      billboardSize: ['0.3', '0.3'],
      uvExpr: [176, 16],
    }),
    'harmonic_staff.json': makeParticle256({
      identifier: 'ars_magna:harmonic_staff',
      numParticles: 55,
      lifetime: 1.8,
      emitterInit: baseInit,
      particleUpdate:
        'v.p_line = math.floor(v.particle_random_2 * 5.0); v.p_ang = v.particle_random_1 * 360.0;',
      relativePosition: [
        'v.eff_rad * 0.65 * math.cos(v.p_ang + v.particle_age * v.eff_spin)',
        '0.5 + v.p_line * 0.36 + 0.12 * math.sin(v.p_ang * 2.0 + v.particle_age * 200.0)',
        'v.eff_rad * 0.65 * math.sin(v.p_ang + v.particle_age * v.eff_spin)',
      ],
      billboardSize: ['0.27', '0.27'],
      uvExpr: [192, 16],
    }),
    'bell_resonance.json': makeParticle256({
      identifier: 'ars_magna:bell_resonance',
      numParticles: 64,
      lifetime: 1.7,
      emitterInit: baseInit,
      particleUpdate:
        'v.p_ang = v.particle_random_1 * 360.0; v.p_tier = math.floor(v.particle_random_2 * 3.0);',
      relativePosition: [
        `v.eff_rad * (0.28 + 0.62 * ${normT} + v.p_tier * 0.18) * math.cos(v.p_ang)`,
        '1.6 - v.p_tier * 0.45 + 0.18 * math.sin(v.particle_age * 360.0 + v.p_ang)',
        `v.eff_rad * (0.28 + 0.62 * ${normT} + v.p_tier * 0.18) * math.sin(v.p_ang)`,
      ],
      billboardSize: ['0.26', '0.26'],
      uvExpr: [192, 16],
    }),
    'magnetic_dipole.json': makeParticle256({
      identifier: 'ars_magna:magnetic_dipole',
      numParticles: 72,
      lifetime: 1.8,
      emitterInit: baseInit,
      particleUpdate:
        'v.p_phi = v.particle_random_1 * 360.0; v.p_t = (v.particle_random_2 * 160.0) - 80.0; v.p_r = v.eff_rad * 0.72 * math.cos(v.p_t) * math.cos(v.p_t);',
      relativePosition: [
        'v.p_r * math.cos(v.p_phi + v.particle_age * v.eff_spin)',
        '1.2 + v.eff_rad * 0.55 * math.sin(v.p_t)',
        'v.p_r * math.sin(v.p_phi + v.particle_age * v.eff_spin)',
      ],
      billboardSize: ['0.22', '0.22'],
      uvExpr: [16, 16],
    }),
    'compass_rose.json': makeParticle256({
      identifier: 'ars_magna:compass_rose',
      numParticles: 64,
      lifetime: 1.8,
      emitterInit: baseInit,
      particleUpdate:
        'v.p_arm = math.floor(v.particle_random_1 * 8.0); v.p_d = v.particle_random_2; v.p_ang = v.p_arm * 45.0; v.p_len = ((v.p_arm - math.floor(v.p_arm / 2.0) * 2.0) < 0.5) ? 1.0 : 0.62;',
      relativePosition: [
        'v.eff_rad * v.p_len * v.p_d * math.cos(v.p_ang + v.particle_age * v.eff_spin * 0.35)',
        `0.25 + 0.18 * math.sin(v.particle_age * 180.0)`,
        'v.eff_rad * v.p_len * v.p_d * math.sin(v.p_ang + v.particle_age * v.eff_spin * 0.35)',
      ],
      billboardSize: ['0.26', '0.26'],
      uvExpr: [240, 16],
    }),
    'aquatic_gyre.json': makeParticle256({
      identifier: 'ars_magna:aquatic_gyre',
      numParticles: 72,
      lifetime: 1.65,
      emitterInit: baseInit,
      particleUpdate:
        'v.p_ang = v.particle_random_1 * 360.0; v.p_s = v.particle_random_2; v.p_r = v.eff_rad * (0.2 + 0.8 * v.p_s);',
      relativePosition: [
        'v.p_r * math.cos(v.p_ang + v.p_s * 180.0 + v.particle_age * v.eff_spin * 1.9)',
        `0.18 + 0.55 * math.sin(v.p_ang * 2.0 + v.particle_age * 190.0) * (1.0 - 0.5 * ${normT})`,
        'v.p_r * math.sin(v.p_ang + v.p_s * 180.0 + v.particle_age * v.eff_spin * 1.9)',
      ],
      billboardSize: ['0.27', '0.27'],
      uvExpr: [144, 16],
    }),
    'frost_cage.json': makeParticle256({
      identifier: 'ars_magna:frost_cage',
      numParticles: 64,
      lifetime: 1.75,
      emitterInit: baseInit,
      particleUpdate:
        'v.p_bar = math.floor(v.particle_random_1 * 6.0) * 60.0; v.p_h = v.particle_random_2;',
      relativePosition: [
        'v.eff_rad * 0.55 * math.cos(v.p_bar + v.particle_age * v.eff_spin * 0.25)',
        'v.p_h * v.eff_h',
        'v.eff_rad * 0.55 * math.sin(v.p_bar + v.particle_age * v.eff_spin * 0.25)',
      ],
      billboardSize: ['0.26', '0.26'],
      uvExpr: [112, 16],
    }),
    'angelic_wings.json': makeParticle256({
      identifier: 'ars_magna:angelic_wings',
      numParticles: 68,
      lifetime: 1.65,
      emitterInit: beamInit,
      particleUpdate:
        'v.p_side = (v.particle_random_1 >= 0.5) ? 1.0 : -1.0; v.p_u = v.particle_random_2;',
      relativePosition: [
        'v.eff_px * (v.p_side * (0.4 + v.p_u * v.eff_rad * 0.85)) - v.eff_dx * (v.p_u * 0.7)',
        `1.0 + v.p_u * 1.3 + 0.35 * math.sin(v.p_u * 180.0 + v.particle_age * 240.0)`,
        'v.eff_pz * (v.p_side * (0.4 + v.p_u * v.eff_rad * 0.85)) - v.eff_dz * (v.p_u * 0.7)',
      ],
      billboardSize: ['0.28', '0.28'],
      uvExpr: [160, 16],
    }),
    'point_line_plane.json': makeParticle256({
      identifier: 'ars_magna:point_line_plane',
      numParticles: 60,
      lifetime: 1.9,
      emitterInit: baseInit,
      particleUpdate:
        'v.p_lvl = math.floor(v.particle_random_3 * 3.0); v.p_ang = v.particle_random_1 * 360.0; v.p_r = v.particle_random_2 * v.eff_rad * 0.7;',
      relativePosition: [
        '(v.p_lvl == 0) ? 0.0 : ((v.p_lvl == 1) ? v.p_r * math.cos(v.particle_age * v.eff_spin) : v.p_r * math.cos(v.p_ang))',
        '0.4 + v.p_lvl * 1.1',
        '(v.p_lvl == 0) ? 0.0 : ((v.p_lvl == 1) ? v.p_r * math.sin(v.particle_age * v.eff_spin) : v.p_r * math.sin(v.p_ang))',
      ],
      billboardSize: ['0.25', '0.25'],
      uvExpr: ['v.eff_gu', 'v.eff_gv'],
    }),
    'cista_matrix.json': makeParticle256({
      identifier: 'ars_magna:cista_matrix',
      numParticles: 81,
      lifetime: 2.0,
      emitterInit: baseInit,
      particleUpdate:
        'v.p_ix = math.floor(v.particle_random_1 * 3.0) - 1.0; v.p_iy = math.floor(v.particle_random_2 * 3.0); v.p_iz = math.floor(v.particle_random_3 * 3.0) - 1.0;',
      relativePosition: [
        `v.p_ix * 0.9 * math.cos(v.particle_age * v.eff_spin * 0.5) - v.p_iz * 0.9 * math.sin(v.particle_age * v.eff_spin * 0.5)`,
        '0.5 + v.p_iy * 0.85',
        `v.p_ix * 0.9 * math.sin(v.particle_age * v.eff_spin * 0.5) + v.p_iz * 0.9 * math.cos(v.particle_age * v.eff_spin * 0.5)`,
      ],
      billboardSize: ['0.22', '0.22'],
      uvExpr: ['v.eff_gu', 'v.eff_gv'],
    }),
    'arbor_canopy.json': makeParticle256({
      identifier: 'ars_magna:arbor_canopy',
      numParticles: 72,
      lifetime: 2.0,
      emitterInit: baseInit,
      particleUpdate:
        'v.p_is_top = (v.particle_random_2 > 0.32) ? 1.0 : 0.0; v.p_ang = v.particle_random_1 * 360.0; v.p_rad = v.particle_random_3;',
      relativePosition: [
        '((v.p_is_top > 0.5) ? (0.35 + v.p_rad * v.eff_rad * 0.72) : 0.25) * math.cos(v.p_ang + v.particle_age * v.eff_spin * 0.45)',
        '((v.p_is_top > 0.5) ? (2.1 + 0.9 * math.sin(v.p_rad * 180.0)) : (v.p_rad * 2.1))',
        '((v.p_is_top > 0.5) ? (0.35 + v.p_rad * v.eff_rad * 0.72) : 0.25) * math.sin(v.p_ang + v.particle_age * v.eff_spin * 0.45)',
      ],
      billboardSize: ['0.27', '0.27'],
      uvExpr: [32, 16],
    }),
  };
}
