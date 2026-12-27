// Ars Magna v3.1.1 — Commercial-Grade Procedural Gear Assets Extension:
// - 12 crisp 32×32 pixel-art item icons (ZERO translucent halo pixels, 1px dark silhouette outline)
// - 3 detailed 64×32 entity/armor PNG textures (seraphic Elytra wings + armor layers 1 & 2)
// - Corrected 3D Elytra wing geometry (RP/models/entity/levitation_cloak.geo.json)
// - Animation Controller (RP/animation_controllers/levitation_cloak.animation_controllers.json)
// - Smooth grounded/flying Elytra wing animations (RP/animations/levitation_cloak.animation.json)
// - 4 attachables (levitation_cloak wired to animation controller, plus 3 armor pieces)
// - 12 Behavior Pack items (format_version 1.21.50) + 12 balanced recipes (2× Elytra for cloak)

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function mixRgb(a, b, t) {
  const u = clamp(t, 0, 1);
  return [
    Math.round(a[0] + (b[0] - a[0]) * u),
    Math.round(a[1] + (b[1] - a[1]) * u),
    Math.round(a[2] + (b[2] - a[2]) * u),
  ];
}

function metallicGold(nx, ny, boost = 0) {
  const shade = clamp(0.5 - nx * 0.42 - ny * 0.42 + boost, 0, 1);
  if (shade > 0.72) return mixRgb([214, 174, 52], [255, 244, 180], (shade - 0.72) / 0.28);
  if (shade > 0.35) return mixRgb([152, 110, 22], [214, 174, 52], (shade - 0.35) / 0.37);
  return mixRgb([82, 54, 10], [152, 110, 22], shade / 0.35);
}

function metallicSteel(nx, ny, boost = 0) {
  const shade = clamp(0.52 - nx * 0.4 - ny * 0.4 + boost, 0, 1);
  if (shade > 0.75) return mixRgb([178, 198, 224], [244, 250, 255], (shade - 0.75) / 0.25);
  if (shade > 0.38) return mixRgb([102, 122, 152], [178, 198, 224], (shade - 0.38) / 0.37);
  return mixRgb([46, 56, 78], [102, 122, 152], shade / 0.38);
}

function sapphireFacet(nx, ny, boost = 0) {
  const shade = clamp(0.52 - nx * 0.42 - ny * 0.42 + boost, 0, 1);
  if (shade > 0.72) return mixRgb([68, 176, 248], [190, 248, 255], (shade - 0.72) / 0.28);
  if (shade > 0.35) return mixRgb([24, 86, 188], [68, 176, 248], (shade - 0.35) / 0.37);
  return mixRgb([14, 34, 96], [24, 86, 188], shade / 0.35);
}

function emeraldFacet(nx, ny, boost = 0) {
  const shade = clamp(0.52 - nx * 0.42 - ny * 0.42 + boost, 0, 1);
  if (shade > 0.72) return mixRgb([56, 212, 134], [198, 255, 220], (shade - 0.72) / 0.28);
  if (shade > 0.35) return mixRgb([22, 132, 74], [56, 212, 134], (shade - 0.35) / 0.37);
  return mixRgb([12, 62, 36], [22, 132, 74], shade / 0.35);
}

function obsidianShade(nx, ny, boost = 0) {
  const shade = clamp(0.5 - nx * 0.4 - ny * 0.4 + boost, 0, 1);
  if (shade > 0.7) return mixRgb([76, 62, 108], [128, 106, 168], (shade - 0.7) / 0.3);
  if (shade > 0.35) return mixRgb([36, 28, 56], [76, 62, 108], (shade - 0.35) / 0.35);
  return mixRgb([18, 14, 28], [36, 28, 56], shade / 0.35);
}

function fillRect(c, x0, y0, w, h, rgb, a = 255) {
  for (let y = y0; y < y0 + h; y += 1) {
    for (let x = x0; x < x0 + w; x += 1) {
      if (x >= 0 && y >= 0 && x < c.width && y < c.height) {
        c.setPixel(x, y, rgb[0], rgb[1], rgb[2], a);
      }
    }
  }
}

function setOpaque(c, x, y, rgb) {
  c.setPixel(x, y, rgb[0], rgb[1], rgb[2], 255);
}

/**
 * Hard-thresholds alpha so ZERO semi-transparent halo pixels ever exist on icons,
 * then adds a crisp 1px dark silhouette outline matching vanilla/original Ars Magna items.
 */
function finalizeCrispIcon(c, outlineRgb = [18, 14, 26]) {
  const w = c.width;
  const h = c.height;
  const opaque = new Uint8Array(w * h);

  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const idx = (y * w + x) * 4;
      const a = c.data[idx + 3] ?? 0;
      if (a >= 170) {
        c.data[idx + 3] = 255;
        opaque[y * w + x] = 1;
      } else {
        c.data[idx] = 0;
        c.data[idx + 1] = 0;
        c.data[idx + 2] = 0;
        c.data[idx + 3] = 0;
      }
    }
  }

  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      if (opaque[y * w + x]) continue;
      const touches =
        (x > 0 && opaque[y * w + (x - 1)]) ||
        (x < w - 1 && opaque[y * w + (x + 1)]) ||
        (y > 0 && opaque[(y - 1) * w + x]) ||
        (y < h - 1 && opaque[(y + 1) * w + x]);
      if (touches) {
        c.setPixel(x, y, outlineRgb[0], outlineRgb[1], outlineRgb[2], 255);
      }
    }
  }
}

// ---------------------------------------------------------------------------
// 12 Commercial-Grade 32×32 Crisp Icons (Full 2..29 Silhouette, No Halos)
// ---------------------------------------------------------------------------

function drawCatoptricBladeIcon(c) {
  // Full-diagonal sweeping prismatic sword (2,29) -> (29,2)
  for (let i = 0; i <= 18; i += 1) {
    const x = 11 + i;
    const y = 20 - i;
    // Wide 5px faceted crystal blade tapering cleanly at the tip
    if (i < 16) {
      setOpaque(c, x - 2, y, sapphireFacet(-0.7, -0.6, 0.25));
      setOpaque(c, x, y + 2, sapphireFacet(0.7, 0.7, -0.25));
    }
    if (i < 17) {
      setOpaque(c, x - 1, y, sapphireFacet(-0.4, -0.4, 0.35));
      setOpaque(c, x, y + 1, sapphireFacet(0.4, 0.4, -0.05));
    }
    setOpaque(c, x, y, i > 13 ? [255, 255, 255] : [224, 250, 255]);
    if (i < 15) {
      setOpaque(c, x - 1, y + 1, sapphireFacet(-0.2, 0.1, 0.1));
    }
  }
  // Ornate winged golden crossguard
  const guard = [
    [6, 15],
    [10, 17],
    [15, 22],
    [17, 26],
    [14, 26],
    [11, 22],
    [8, 19],
    [6, 18],
  ];
  c.fillPolygon(guard, (x, y) => metallicGold((x - 11) / 8, (y - 20) / 8, 0.1), 1);
  // Central amethyst prism gem
  setOpaque(c, 10, 20, [242, 188, 255]);
  setOpaque(c, 11, 20, [196, 106, 248]);
  setOpaque(c, 10, 21, [196, 106, 248]);
  setOpaque(c, 11, 21, [132, 48, 196]);
  // Ebony grip with golden collar wraps
  for (let i = 0; i <= 5; i += 1) {
    const x = 9 - i;
    const y = 22 + i;
    const col = i === 2 ? metallicGold(-0.4, -0.4, 0.15) : obsidianShade(-0.3, 0.3, 0.1);
    setOpaque(c, x, y, col);
    setOpaque(
      c,
      x - 1,
      y,
      i === 2 ? metallicGold(0.2, 0.2, 0.05) : obsidianShade(-0.5, -0.2, 0.25),
    );
    setOpaque(c, x, y + 1, obsidianShade(0.5, 0.5, -0.2));
  }
  // Heavy golden diamond pommel
  const pommel = [
    [2, 26],
    [5, 26],
    [6, 29],
    [2, 29],
  ];
  c.fillPolygon(pommel, (x, y) => metallicGold((x - 4) / 3, (y - 27) / 3, 0.12), 1);
  setOpaque(c, 3, 27, [152, 242, 255]);
  finalizeCrispIcon(c);
}

function drawAthanorWarhammerIcon(c) {
  // Long reinforced bronze-and-ebony shaft (3,29) -> (20,12)
  for (let i = 0; i <= 16; i += 1) {
    const x = 3 + i;
    const y = 28 - i;
    const isBand = i % 5 === 0 || i === 1;
    setOpaque(c, x, y, isBand ? metallicGold(-0.3, -0.3, 0.15) : obsidianShade(-0.2, -0.2, 0.2));
    setOpaque(c, x + 1, y, isBand ? metallicGold(0.3, 0.3, -0.1) : [88, 58, 32]);
    setOpaque(c, x, y + 1, [48, 32, 18]);
  }
  // Heavy beveled obsidian warhammer head
  const head = [
    [11, 7],
    [18, 2],
    [29, 13],
    [24, 20],
    [17, 15],
  ];
  c.fillPolygon(head, (x, y) => obsidianShade((x - 20) / 10, (y - 11) / 10, 0.05), 1);
  // Gold forged steel brackets flanking both faces
  const faceTop = [
    [11, 7],
    [18, 2],
    [21, 5],
    [14, 10],
  ];
  const faceBot = [
    [21, 17],
    [26, 10],
    [29, 13],
    [24, 20],
  ];
  c.fillPolygon(faceTop, (x, y) => metallicGold((x - 16) / 6, (y - 6) / 5, 0.18), 1);
  c.fillPolygon(faceBot, (x, y) => metallicGold((x - 25) / 6, (y - 15) / 5, -0.04), 1);
  // Inner recessed furnace grate with blazing magma core
  const core = [
    [17, 9],
    [21, 7],
    [24, 11],
    [20, 14],
  ];
  c.fillPolygon(
    core,
    (x, y) => {
      const d = Math.hypot(x - 20.5, y - 10.5);
      return d < 1.8 ? [255, 246, 158] : d < 3.0 ? [255, 146, 32] : [204, 62, 18];
    },
    1,
  );
  // Golden pommel spike
  fillRect(c, 2, 27, 3, 3, metallicGold(-0.4, -0.4, 0.1));
  finalizeCrispIcon(c);
}

function drawMagneticHalberdIcon(c) {
  // Long straight polearm shaft (2,29) -> (24,7) — NO black circle!
  for (let i = 0; i <= 22; i += 1) {
    const x = 3 + i;
    const y = 28 - i;
    const isWrap = i === 3 || i === 9 || i === 15 || i === 20;
    setOpaque(c, x, y, isWrap ? metallicGold(-0.4, -0.4, 0.2) : [118, 78, 38]);
    setOpaque(c, x + 1, y, isWrap ? metallicGold(0.3, 0.3, -0.1) : [74, 46, 22]);
  }
  // Sharp diamond spear tip extending to (29,2)
  const spear = [
    [22, 6],
    [29, 2],
    [26, 9],
    [23, 8],
  ];
  c.fillPolygon(spear, (x, y) => metallicSteel((x - 25) / 5, (y - 5) / 5, 0.2), 1);
  setOpaque(c, 27, 4, [215, 248, 255]);
  setOpaque(c, 28, 3, [255, 255, 255]);
  // Sweeping crescent axe blade on the lower-right side ONLY
  const blade = [
    [21, 9],
    [25, 11],
    [28, 17],
    [25, 21],
    [21, 18],
    [19, 13],
  ];
  c.fillPolygon(
    blade,
    (x, y) => {
      const edgeDist = Math.hypot(x - 27, y - 16);
      if (edgeDist < 2.8) return [218, 250, 255];
      return sapphireFacet((x - 23) / 6, (y - 14) / 7, 0.08);
    },
    1,
  );
  // Reverse steel hook-fluke on the upper-left side
  const hook = [
    [17, 10],
    [13, 7],
    [11, 10],
    [16, 13],
  ];
  c.fillPolygon(hook, (x, y) => metallicSteel((x - 14) / 5, (y - 10) / 5, 0.05), 1);
  // Golden magnetic clasp & amethyst polarity core at junction
  const hub = [
    [17, 10],
    [22, 7],
    [23, 12],
    [18, 15],
  ];
  c.fillPolygon(hub, (x, y) => metallicGold((x - 20) / 4, (y - 11) / 4, 0.14), 1);
  setOpaque(c, 19, 11, [238, 172, 255]);
  setOpaque(c, 20, 11, [172, 76, 240]);
  // Pommel cap
  fillRect(c, 2, 27, 3, 3, metallicGold(-0.3, -0.3, 0.08));
  finalizeCrispIcon(c);
}

function drawMusurgiaLyreIcon(c) {
  // Curved Renaissance golden yoke arms
  const leftArm = [
    [9, 21],
    [6, 15],
    [6, 8],
    [9, 4],
    [11, 6],
    [9, 10],
    [9, 16],
    [12, 20],
  ];
  const rightArm = leftArm.map(([x, y]) => [31 - x, y]);
  c.fillPolygon(leftArm, (x, y) => metallicGold((x - 9) / 6, (y - 12) / 10, 0.15), 1);
  c.fillPolygon(rightArm, (x, y) => metallicGold((x - 22) / 6, (y - 12) / 10, 0.0), 1);
  // Top crossbar with ivory pegs
  fillRect(c, 7, 5, 18, 3, metallicGold(0, -0.6, 0.18));
  fillRect(c, 7, 7, 18, 1, metallicGold(0, 0.6, -0.18));
  for (const px of [11, 13, 16, 18, 20]) {
    setOpaque(c, px, 4, [255, 248, 208]);
  }
  // 5 crisp harmonic strings (sapphire-gold gleam)
  for (const [i, sx] of [11, 13, 16, 18, 20].entries()) {
    const col = i === 2 ? [255, 252, 210] : [138, 232, 255];
    for (let y = 8; y <= 19; y += 1) {
      setOpaque(c, sx, y, col);
    }
  }
  // Sculpted soundbox resonator at base
  const box = [
    [9, 19],
    [22, 19],
    [24, 24],
    [20, 29],
    [11, 29],
    [7, 24],
  ];
  c.fillPolygon(
    box,
    (x, y) => {
      const d = Math.hypot(x - 15.5, y - 24);
      if (d < 3.1) return sapphireFacet((x - 15.5) / 3, (y - 24) / 3, 0.25);
      return metallicGold((x - 16) / 8, (y - 24) / 6, 0.06);
    },
    1,
  );
  setOpaque(c, 15, 23, [225, 252, 255]);
  finalizeCrispIcon(c);
}

function drawPhilosopherPickaxeIcon(c) {
  // Long ebony & gold shaft (3,29) -> (21,11)
  for (let i = 0; i <= 18; i += 1) {
    const x = 3 + i;
    const y = 28 - i;
    const isBand = i === 2 || i === 9 || i === 16;
    setOpaque(c, x, y, isBand ? metallicGold(-0.4, -0.4, 0.16) : [118, 76, 36]);
    setOpaque(c, x + 1, y, isBand ? metallicGold(0.3, 0.3, -0.1) : [72, 44, 20]);
  }
  // Wide sweeping crystal sapphire pickaxe head (spanning upper-left to lower-right)
  const pickLeft = [
    [6, 6],
    [13, 4],
    [21, 7],
    [19, 11],
    [12, 8],
    [7, 9],
  ];
  const pickRight = [
    [21, 7],
    [25, 13],
    [27, 21],
    [24, 23],
    [21, 16],
    [19, 11],
  ];
  c.fillPolygon(pickLeft, (x, y) => sapphireFacet((x - 13) / 8, (y - 7) / 5, 0.18), 1);
  c.fillPolygon(pickRight, (x, y) => sapphireFacet((x - 23) / 5, (y - 15) / 8, 0.04), 1);
  // Crisp highlight edge on outer arc
  c.drawSegment(7, 6, 20, 7, 1.0, [212, 250, 255], 1, 0.3);
  c.drawSegment(20, 7, 26, 20, 1.0, [198, 246, 255], 1, 0.3);
  // Golden alchemical socket collar + amethyst keystone
  const socket = [
    [16, 8],
    [21, 5],
    [24, 9],
    [19, 13],
  ];
  c.fillPolygon(socket, (x, y) => metallicGold((x - 20) / 4, (y - 9) / 4, 0.14), 1);
  setOpaque(c, 19, 8, [238, 172, 255]);
  setOpaque(c, 20, 9, [168, 74, 238]);
  // Gold pommel
  fillRect(c, 2, 27, 3, 3, metallicGold(-0.3, -0.3, 0.1));
  finalizeCrispIcon(c);
}

function drawSylvanHatchetIcon(c) {
  // Sturdy oak & gold handle (3,29) -> (20,12)
  for (let i = 0; i <= 17; i += 1) {
    const x = 3 + i;
    const y = 28 - i;
    const isWrap = i === 3 || i === 10;
    setOpaque(c, x, y, isWrap ? metallicGold(-0.4, -0.4, 0.16) : [126, 84, 42]);
    setOpaque(c, x + 1, y, isWrap ? metallicGold(0.3, 0.3, -0.1) : [76, 48, 22]);
  }
  // Wide battle-hatchet crescent blade in faceted emerald
  const blade = [
    [13, 7],
    [21, 3],
    [28, 9],
    [27, 17],
    [21, 21],
    [16, 15],
  ];
  c.fillPolygon(
    blade,
    (x, y) => {
      const d = Math.hypot(x - 28, y - 13);
      if (d < 3.6) return [214, 255, 226];
      return emeraldFacet((x - 21) / 8, (y - 12) / 9, 0.08);
    },
    1,
  );
  // Gold mounting spine & leaf vein filigree
  const spine = [
    [13, 7],
    [18, 12],
    [16, 16],
    [12, 12],
  ];
  c.fillPolygon(spine, (x, y) => metallicGold((x - 15) / 4, (y - 11) / 5, 0.14), 1);
  c.drawSegment(17, 11, 22, 8, 1.0, metallicGold(0, -0.5, 0.2), 1, 0.3);
  c.drawSegment(18, 13, 23, 14, 1.0, metallicGold(0.3, 0.2, 0.1), 1, 0.3);
  setOpaque(c, 20, 11, [255, 246, 178]);
  // Gold pommel cap
  fillRect(c, 2, 27, 3, 3, metallicGold(-0.3, -0.3, 0.1));
  finalizeCrispIcon(c);
}

function drawChronosPocketwatchIcon(c) {
  const cx = 16;
  const cy = 17.5;
  // Top chain bow ring & winding crown
  c.drawRing(cx, 4.2, 1.4, 2.9, (dx, dy) => metallicGold(dx / 3, dy / 3, 0.14), 1, 0.45);
  fillRect(c, 13, 6, 6, 3, metallicGold(-0.2, -0.6, 0.12));
  // Beveled golden watch casing
  c.drawCircle(cx, cy, 11.4, [152, 110, 22], 1, 0.45);
  c.drawRing(
    cx,
    cy,
    8.6,
    11.4,
    (dx, dy, d) => metallicGold(dx / Math.max(d, 0.01), dy / Math.max(d, 0.01), 0.1),
    1,
    0.45,
  );
  // Deep celestial navy dial
  for (let y = 7; y <= 28; y += 1) {
    for (let x = 5; x <= 27; x += 1) {
      const dx = x + 0.5 - cx;
      const dy = y + 0.5 - cy;
      const d = Math.hypot(dx, dy);
      if (d <= 8.8) {
        const col = mixRgb([28, 66, 132], [10, 20, 48], d / 8.8);
        setOpaque(c, x, y, col);
      }
    }
  }
  // 4 cardinal elemental gems (Fire, Air, Water, Earth)
  fillRect(c, 15, 10, 2, 2, [255, 148, 42]);
  fillRect(c, 22, 16, 2, 2, [118, 242, 178]);
  fillRect(c, 15, 23, 2, 2, [92, 208, 255]);
  fillRect(c, 8, 16, 2, 2, [255, 226, 102]);
  // Crisp golden & cyan hands
  c.drawSegment(cx, cy, cx, 11.2, 1.3, [255, 238, 148], 1, 0.35);
  c.drawSegment(cx, cy, 21.8, cy + 0.2, 1.2, [120, 238, 255], 1, 0.35);
  c.drawCircle(cx, cy, 1.5, [255, 255, 255], 1, 0.35);
  finalizeCrispIcon(c);
}

function drawTransmutationChaliceIcon(c) {
  // Sculpted wide golden goblet bowl
  const bowl = [
    [6, 6],
    [25, 6],
    [23, 15],
    [19, 19],
    [12, 19],
    [8, 15],
  ];
  c.fillPolygon(bowl, (x, y) => metallicGold((x - 15.5) / 9, (y - 12) / 7, 0.08), 1);
  // Luminous sapphire elixir STRICTLY inside the goblet rim
  const elixir = [
    [8, 7],
    [23, 7],
    [22, 10],
    [9, 10],
  ];
  c.fillPolygon(elixir, (x, y) => sapphireFacet((x - 15.5) / 8, (y - 8.5) / 2, 0.32), 1);
  c.drawSegment(10, 8, 16, 8, 1.0, [225, 252, 255], 1, 0.3);
  // Ornate ruby/amethyst jewel set in front of cup
  fillRect(c, 14, 12, 4, 4, [186, 86, 244]);
  setOpaque(c, 15, 13, [242, 206, 255]);
  // Fluted stem with golden knop ring
  fillRect(c, 14, 19, 4, 7, metallicGold(-0.2, 0, 0.05));
  fillRect(c, 12, 21, 8, 2, metallicGold(-0.4, -0.3, 0.16));
  // Heavy stepped base
  const base = [
    [10, 26],
    [21, 26],
    [24, 29],
    [7, 29],
  ];
  c.fillPolygon(base, (x, y) => metallicGold((x - 15.5) / 8, (y - 27.5) / 2, -0.02), 1);
  finalizeCrispIcon(c);
}

function drawLevitationCloakIcon(c) {
  // Majestic symmetrical seraphic wings with 4 feather tiers (2..29 wide)
  const leftOuter = [
    [15, 6],
    [7, 4],
    [2, 9],
    [2, 20],
    [5, 28],
    [11, 26],
    [14, 18],
    [15, 12],
  ];
  const rightOuter = leftOuter.map(([x, y]) => [31 - x, y]);
  const shadeWing = (x, y, side) => {
    const t = clamp((y - 5) / 23, 0, 1);
    const tier = Math.floor(y / 5) % 2 === 0 ? 0.14 : -0.08;
    const edge = side < 0 ? (x < 6 ? 0.12 : 0) : x > 25 ? 0.12 : 0;
    return sapphireFacet(side * 0.25, t - 0.35, 0.28 - t * 0.38 + tier + edge);
  };
  c.fillPolygon(leftOuter, (x, y) => shadeWing(x, y, -1), 1);
  c.fillPolygon(rightOuter, (x, y) => shadeWing(x, y, 1), 1);
  // Crisp golden wing framing & primary feather quills
  c.drawSegment(15, 6, 7, 4, 1.4, metallicGold(-0.3, -0.6, 0.16), 1, 0.35);
  c.drawSegment(7, 4, 2, 9, 1.4, metallicGold(-0.6, -0.3, 0.1), 1, 0.35);
  c.drawSegment(16, 6, 24, 4, 1.4, metallicGold(0.3, -0.6, 0.16), 1, 0.35);
  c.drawSegment(24, 4, 29, 9, 1.4, metallicGold(0.6, -0.3, 0.1), 1, 0.35);
  for (const [y1, y2] of [
    [10, 13],
    [14, 18],
    [18, 23],
  ]) {
    c.drawSegment(13, y1, 4, y2, 1.0, [214, 248, 255], 1, 0.3);
    c.drawSegment(18, y1, 27, y2, 1.0, [214, 248, 255], 1, 0.3);
  }
  // Central golden clasp & radiant quintessence gem
  c.drawCircle(16, 7.5, 3.6, metallicGold(0, -0.4, 0.16), 1, 0.4);
  c.drawCircle(16, 7.5, 2.0, sapphireFacet(-0.3, -0.4, 0.38), 1, 0.35);
  setOpaque(c, 15, 6, [255, 255, 255]);
  finalizeCrispIcon(c);
}

function drawCrownIcon(c) {
  // Royal blue velvet inner liner
  const velvet = [
    [6, 17],
    [11, 12],
    [16, 9],
    [21, 12],
    [26, 17],
    [26, 23],
    [6, 23],
  ];
  c.fillPolygon(velvet, (x, y) => sapphireFacet((x - 16) / 10, (y - 16) / 8, -0.2), 1);
  // 5 tall golden spires
  const spires = [
    [3, 19, 6, 10, 9, 19],
    [8, 19, 11, 8, 14, 19],
    [12, 19, 16, 5, 20, 19],
    [18, 19, 21, 8, 24, 19],
    [23, 19, 26, 10, 29, 19],
  ];
  for (const [x1, y1, x2, y2, x3, y3] of spires) {
    c.fillPolygon(
      [
        [x1, y1],
        [x2, y2],
        [x3, y3],
      ],
      (x, y) => metallicGold((x - x2) / 5, (y - 14) / 8, 0.12),
      1,
    );
    fillRect(c, x2 - 1, y2 - 1, 2, 2, [255, 248, 192]);
  }
  // Wide sculpted golden band
  fillRect(c, 3, 19, 26, 7, metallicGold(0, 0, 0.04));
  fillRect(c, 3, 19, 26, 2, metallicGold(0, -0.7, 0.2));
  fillRect(c, 3, 25, 26, 2, metallicGold(0, 0.7, -0.18));
  // 3 inlaid facet jewels
  fillRect(c, 8, 21, 3, 3, [196, 106, 248]);
  setOpaque(c, 8, 21, [246, 214, 255]);
  fillRect(c, 14, 20, 4, 4, [78, 212, 255]);
  setOpaque(c, 15, 21, [230, 252, 255]);
  fillRect(c, 21, 21, 3, 3, [196, 106, 248]);
  setOpaque(c, 21, 21, [246, 214, 255]);
  finalizeCrispIcon(c);
}

function drawGreavesIcon(c) {
  // Golden waist belt with central sapphire buckle
  fillRect(c, 6, 4, 20, 4, metallicGold(0, -0.4, 0.12));
  fillRect(c, 13, 4, 6, 5, metallicGold(0, -0.2, 0.2));
  fillRect(c, 14, 5, 4, 3, [96, 224, 255]);
  // Sculpted armored thigh/shin plates
  for (const [x0, side] of [
    [6, -1],
    [18, 1],
  ]) {
    for (let y = 8; y <= 27; y += 1) {
      for (let x = x0; x < x0 + 8; x += 1) {
        const col = sapphireFacet(((x - x0 - 3.5) / 4) * (side < 0 ? 1 : -1), (y - 16) / 10, 0.04);
        setOpaque(c, x, y, col);
      }
    }
    // Gold knee boss & shin trim
    fillRect(c, x0, 15, 8, 3, metallicGold(0, -0.3, 0.14));
    fillRect(c, x0 + 2, 16, 4, 1, [255, 248, 198]);
    fillRect(c, x0, 25, 8, 3, metallicGold(0, 0.5, -0.06));
  }
  finalizeCrispIcon(c);
}

function drawBootsIcon(c) {
  for (const [x0, wingDir] of [
    [4, -1],
    [18, 1],
  ]) {
    // Winged ankle feather ornament
    const wx = wingDir < 0 ? x0 : x0 + 9;
    c.drawSegment(wx, 12, wx + wingDir * 3, 8, 1.8, [186, 242, 255], 1, 0.35);
    c.drawSegment(wx, 16, wx + wingDir * 3, 13, 1.4, metallicGold(0, -0.3, 0.12), 1, 0.35);
    // Boot cuff & armored foot
    fillRect(c, x0, 9, 10, 3, metallicGold(0, -0.5, 0.18));
    for (let y = 12; y <= 23; y += 1) {
      for (let x = x0; x < x0 + 10; x += 1) {
        setOpaque(c, x, y, sapphireFacet((x - (x0 + 5)) / 5, (y - 18) / 8, 0.04));
      }
    }
    const footX = wingDir < 0 ? x0 - 2 : x0;
    fillRect(c, footX, 22, 12, 5, sapphireFacet(0, 0.4, -0.14));
    fillRect(c, footX, 26, 12, 2, metallicGold(0, 0.6, -0.1));
  }
  finalizeCrispIcon(c);
}

// ---------------------------------------------------------------------------
// 64×32 Entity & Armor Textures
// ---------------------------------------------------------------------------

function drawElytraCloakTexture(c) {
  // High-detail seraphic wing UV (x=22..45, y=0..22)
  for (let y = 0; y < 22; y += 1) {
    for (let x = 22; x < 46; x += 1) {
      const ny = y / 22;
      const nx = (x - 34) / 12;
      const isBorder = x <= 23 || x >= 44 || y <= 1 || y >= 20;
      if (isBorder) {
        setOpaque(c, x, y, metallicGold(nx, ny - 0.5, 0.1));
      } else {
        const featherRow = y % 4 === 0 ? 0.18 : y % 4 === 3 ? -0.16 : 0;
        setOpaque(c, x, y, sapphireFacet(nx * 0.5, ny - 0.4, featherRow));
      }
    }
  }
  // Luminous primary feather chevrons & golden star crest
  for (const y of [4, 8, 12, 16]) {
    fillRect(c, 25, y, 16, 1, [168, 244, 255]);
    fillRect(c, 26, y + 1, 12, 1, [242, 214, 118]);
  }
  c.drawCircle(34, 10, 3.2, metallicGold(0, -0.3, 0.16), 1, 0.4);
  c.drawCircle(34, 10, 1.6, [218, 148, 255], 1, 0.4);
}

function drawArmorLayer1(c) {
  fillRect(c, 0, 8, 32, 8, [212, 168, 48]);
  fillRect(c, 0, 8, 32, 2, [255, 242, 172]);
  fillRect(c, 8, 0, 16, 8, [22, 54, 128]);
  fillRect(c, 10, 2, 4, 4, [120, 228, 255]);
  fillRect(c, 0, 24, 16, 8, [34, 112, 212]);
  fillRect(c, 0, 24, 16, 2, [255, 242, 172]);
  fillRect(c, 0, 30, 16, 2, [132, 92, 18]);
  fillRect(c, 16, 20, 24, 12, [22, 54, 128]);
  fillRect(c, 20, 21, 8, 10, [38, 122, 224]);
  fillRect(c, 16, 20, 24, 2, [212, 168, 48]);
  fillRect(c, 40, 20, 16, 12, [34, 112, 212]);
  fillRect(c, 40, 20, 16, 2, [255, 242, 172]);
}

function drawArmorLayer2(c) {
  fillRect(c, 0, 16, 16, 16, [34, 112, 212]);
  fillRect(c, 0, 16, 16, 3, [255, 242, 172]);
  fillRect(c, 0, 24, 16, 2, [212, 168, 48]);
  fillRect(c, 16, 16, 24, 16, [22, 54, 128]);
  fillRect(c, 16, 16, 24, 3, [212, 168, 48]);
}

export function buildV31ItemTexturesMap() {
  return {
    ars_magna_levitation_cloak: { textures: 'textures/items/levitation_cloak' },
    ars_magna_crown_of_dignities: { textures: 'textures/items/crown_of_dignities' },
    ars_magna_greaves_of_scale: { textures: 'textures/items/greaves_of_scale' },
    ars_magna_boots_of_quintessence: { textures: 'textures/items/boots_of_quintessence' },
    ars_magna_catoptric_blade: { textures: 'textures/items/catoptric_blade' },
    ars_magna_athanor_warhammer: { textures: 'textures/items/athanor_warhammer' },
    ars_magna_magnetic_halberd: { textures: 'textures/items/magnetic_halberd' },
    ars_magna_musurgia_lyre: { textures: 'textures/items/musurgia_lyre' },
    ars_magna_philosopher_pickaxe: { textures: 'textures/items/philosopher_pickaxe' },
    ars_magna_sylvan_hatchet: { textures: 'textures/items/sylvan_hatchet' },
    ars_magna_chronos_pocketwatch: { textures: 'textures/items/chronos_pocketwatch' },
    ars_magna_transmutation_chalice: { textures: 'textures/items/transmutation_chalice' },
  };
}

export function generateV31GearAssets(Canvas, writePng, writeJson, rpDir, bpDir, path) {
  const iconSpecs = [
    ['levitation_cloak', drawLevitationCloakIcon],
    ['crown_of_dignities', drawCrownIcon],
    ['greaves_of_scale', drawGreavesIcon],
    ['boots_of_quintessence', drawBootsIcon],
    ['catoptric_blade', drawCatoptricBladeIcon],
    ['athanor_warhammer', drawAthanorWarhammerIcon],
    ['magnetic_halberd', drawMagneticHalberdIcon],
    ['musurgia_lyre', drawMusurgiaLyreIcon],
    ['philosopher_pickaxe', drawPhilosopherPickaxeIcon],
    ['sylvan_hatchet', drawSylvanHatchetIcon],
    ['chronos_pocketwatch', drawChronosPocketwatchIcon],
    ['transmutation_chalice', drawTransmutationChaliceIcon],
  ];

  let count = 0;
  for (const [name, fn] of iconSpecs) {
    const canvas = new Canvas(32, 32);
    fn(canvas);
    writePng(path.join(rpDir, 'textures', 'items', `${name}.png`), canvas);
    count += 1;
  }

  // 3× 64×32 textures
  const cloakTex = new Canvas(64, 32);
  drawElytraCloakTexture(cloakTex);
  writePng(path.join(rpDir, 'textures', 'entity', 'levitation_cloak.png'), cloakTex);

  const armor1 = new Canvas(64, 32);
  drawArmorLayer1(armor1);
  writePng(path.join(rpDir, 'textures', 'models', 'armor', 'ars_magna_armor_layer_1.png'), armor1);

  const armor2 = new Canvas(64, 32);
  drawArmorLayer2(armor2);
  writePng(path.join(rpDir, 'textures', 'models', 'armor', 'ars_magna_armor_layer_2.png'), armor2);
  count += 3;

  // Corrected 3D Elytra Wing Geometry (symmetric, separated on player's back)
  writeJson(path.join(rpDir, 'models', 'entity', 'levitation_cloak.geo.json'), {
    format_version: '1.12.0',
    'minecraft:geometry': [
      {
        description: {
          identifier: 'geometry.ars_magna.levitation_cloak',
          texture_width: 64,
          texture_height: 32,
          visible_bounds_width: 3,
          visible_bounds_height: 3,
          visible_bounds_offset: [0, 1.5, 0],
        },
        bones: [
          { name: 'body', pivot: [0, 24, 0] },
          {
            name: 'left_wing',
            parent: 'body',
            pivot: [5, 22, 2],
            rotation: [12, 0, -14],
            cubes: [{ origin: [0, 2, 2], size: [10, 20, 2], inflate: 0.4, uv: [22, 0] }],
          },
          {
            name: 'right_wing',
            parent: 'body',
            pivot: [-5, 22, 2],
            rotation: [12, 0, 14],
            mirror: true,
            cubes: [{ origin: [-10, 2, 2], size: [10, 20, 2], inflate: 0.4, uv: [22, 0] }],
          },
        ],
      },
    ],
  });
  count += 1;

  // Animation Controller — opens wings for native Creative flight, gliding, and high falls!
  writeJson(
    path.join(rpDir, 'animation_controllers', 'levitation_cloak.animation_controllers.json'),
    {
      format_version: '1.10.0',
      animation_controllers: {
        'controller.animation.ars_magna.levitation_cloak': {
          initial_state: 'grounded',
          states: {
            grounded: {
              animations: ['grounded'],
              blend_transition: 0.25,
              transitions: [
                {
                  flying:
                    'query.is_flying || query.is_gliding || (!query.is_on_ground && (query.ground_speed > 7.5 || query.vertical_speed < -6.0))',
                },
              ],
            },
            flying: {
              animations: ['flying'],
              blend_transition: 0.25,
              transitions: [
                {
                  grounded: 'query.is_on_ground && !query.is_flying && !query.is_gliding',
                },
              ],
            },
          },
        },
      },
    },
  );
  count += 1;

  // Smooth Elytra Wing Animations (lowercase math.*, degrees only)
  writeJson(path.join(rpDir, 'animations', 'levitation_cloak.animation.json'), {
    format_version: '1.8.0',
    animations: {
      'animation.ars_magna.levitation_cloak.grounded': {
        loop: true,
        bones: {
          left_wing: {
            rotation: [12, 0, -14],
          },
          right_wing: {
            rotation: [12, 0, 14],
          },
        },
      },
      'animation.ars_magna.levitation_cloak.flying': {
        loop: true,
        bones: {
          left_wing: {
            rotation: [
              '20 + math.sin(query.anim_time * 220) * 6',
              -18,
              '-72 - math.sin(query.anim_time * 220) * 9',
            ],
          },
          right_wing: {
            rotation: [
              '20 + math.sin(query.anim_time * 220) * 6',
              18,
              '72 + math.sin(query.anim_time * 220) * 9',
            ],
          },
        },
      },
    },
  });
  count += 1;

  // 4 Attachables
  writeJson(path.join(rpDir, 'attachables', 'levitation_cloak.json'), {
    format_version: '1.10.0',
    'minecraft:attachable': {
      description: {
        identifier: 'ars_magna:levitation_cloak',
        materials: {
          default: 'entity_alphatest',
          enchanted: 'entity_alphatest_glint',
        },
        textures: {
          default: 'textures/entity/levitation_cloak',
          enchanted: 'textures/misc/enchanted_actor_glint',
        },
        geometry: {
          default: 'geometry.ars_magna.levitation_cloak',
        },
        animations: {
          controller: 'controller.animation.ars_magna.levitation_cloak',
          grounded: 'animation.ars_magna.levitation_cloak.grounded',
          flying: 'animation.ars_magna.levitation_cloak.flying',
        },
        scripts: {
          animate: ['controller'],
        },
        render_controllers: ['controller.render.armor'],
      },
    },
  });

  const makeArmorAttachable = (id, geom, layer, setupVar) => ({
    format_version: '1.10.0',
    'minecraft:attachable': {
      description: {
        identifier: `ars_magna:${id}`,
        materials: { default: 'armor', enchanted: 'armor_enchanted' },
        textures: {
          default: `textures/models/armor/ars_magna_armor_layer_${layer}`,
          enchanted: 'textures/misc/enchanted_actor_glint',
        },
        geometry: { default: geom },
        scripts: { parent_setup: `${setupVar} = 0.0;` },
        render_controllers: ['controller.render.armor'],
      },
    },
  });

  writeJson(
    path.join(rpDir, 'attachables', 'crown_of_dignities.json'),
    makeArmorAttachable(
      'crown_of_dignities',
      'geometry.humanoid.armor.helmet',
      1,
      'variable.helmet_layer_visible',
    ),
  );
  writeJson(
    path.join(rpDir, 'attachables', 'greaves_of_scale.json'),
    makeArmorAttachable(
      'greaves_of_scale',
      'geometry.humanoid.armor.leggings',
      2,
      'variable.leg_layer_visible',
    ),
  );
  writeJson(
    path.join(rpDir, 'attachables', 'boots_of_quintessence.json'),
    makeArmorAttachable(
      'boots_of_quintessence',
      'geometry.humanoid.armor.boots',
      1,
      'variable.boot_layer_visible',
    ),
  );
  count += 4;

  // 12 Behavior Pack Items (format_version 1.21.50)
  const makeItem = (id, group, components) => ({
    format_version: '1.21.50',
    'minecraft:item': {
      description: {
        identifier: `ars_magna:${id}`,
        menu_category: group ? { category: 'equipment', group } : { category: 'equipment' },
      },
      components: {
        'minecraft:icon': { textures: { default: `ars_magna_${id}` } },
        'minecraft:display_name': { value: `item.ars_magna:${id}.name` },
        'minecraft:max_stack_size': 1,
        ...components,
      },
    },
  });

  const bpItems = {
    'levitation_cloak.json': makeItem('levitation_cloak', 'minecraft:itemGroup.name.chestplate', {
      'minecraft:durability': { max_durability: 920 },
      'minecraft:wearable': { slot: 'slot.armor.chest', protection: 7 },
      'minecraft:enchantable': { value: 18, slot: 'armor_torso' },
      'minecraft:repairable': {
        repair_items: [
          { items: ['minecraft:phantom_membrane'], repair_amount: 230 },
          { items: ['ars_magna:quintessence_crystal'], repair_amount: 320 },
        ],
      },
      'minecraft:glint': true,
    }),
    'crown_of_dignities.json': makeItem('crown_of_dignities', 'minecraft:itemGroup.name.helmet', {
      'minecraft:durability': { max_durability: 620 },
      'minecraft:wearable': { slot: 'slot.armor.head', protection: 4 },
      'minecraft:enchantable': { value: 20, slot: 'armor_head' },
      'minecraft:repairable': {
        repair_items: [{ items: ['ars_magna:quintessence_crystal'], repair_amount: 200 }],
      },
    }),
    'greaves_of_scale.json': makeItem('greaves_of_scale', 'minecraft:itemGroup.name.leggings', {
      'minecraft:durability': { max_durability: 720 },
      'minecraft:wearable': { slot: 'slot.armor.legs', protection: 6 },
      'minecraft:enchantable': { value: 16, slot: 'armor_legs' },
      'minecraft:repairable': {
        repair_items: [{ items: ['ars_magna:quintessence_crystal'], repair_amount: 220 }],
      },
    }),
    'boots_of_quintessence.json': makeItem(
      'boots_of_quintessence',
      'minecraft:itemGroup.name.boots',
      {
        'minecraft:durability': { max_durability: 640 },
        'minecraft:wearable': { slot: 'slot.armor.feet', protection: 4 },
        'minecraft:enchantable': { value: 16, slot: 'armor_feet' },
        'minecraft:repairable': {
          repair_items: [{ items: ['ars_magna:quintessence_crystal'], repair_amount: 200 }],
        },
      },
    ),
    'catoptric_blade.json': makeItem('catoptric_blade', 'minecraft:itemGroup.name.sword', {
      'minecraft:damage': { value: 8 },
      'minecraft:durability': { max_durability: 1650 },
      'minecraft:hand_equipped': true,
      'minecraft:enchantable': { value: 18, slot: 'sword' },
      'minecraft:repairable': {
        repair_items: [{ items: ['ars_magna:quintessence_crystal'], repair_amount: 450 }],
      },
    }),
    'athanor_warhammer.json': makeItem('athanor_warhammer', 'minecraft:itemGroup.name.sword', {
      'minecraft:damage': { value: 10 },
      'minecraft:durability': { max_durability: 1800 },
      'minecraft:hand_equipped': true,
      'minecraft:enchantable': { value: 16, slot: 'sword' },
      'minecraft:digger': {
        use_efficiency: true,
        destroy_speeds: [{ speed: 7, block: { tags: "query.any_tag('stone', 'metal')" } }],
      },
    }),
    'magnetic_halberd.json': makeItem('magnetic_halberd', 'minecraft:itemGroup.name.sword', {
      'minecraft:damage': { value: 9 },
      'minecraft:durability': { max_durability: 1600 },
      'minecraft:hand_equipped': true,
      'minecraft:enchantable': { value: 16, slot: 'sword' },
    }),
    'musurgia_lyre.json': makeItem('musurgia_lyre', null, {
      'minecraft:durability': { max_durability: 900 },
      'minecraft:hand_equipped': true,
      'minecraft:glint': true,
    }),
    'philosopher_pickaxe.json': makeItem(
      'philosopher_pickaxe',
      'minecraft:itemGroup.name.pickaxe',
      {
        'minecraft:damage': { value: 5 },
        'minecraft:durability': { max_durability: 2200 },
        'minecraft:hand_equipped': true,
        'minecraft:enchantable': { value: 20, slot: 'pickaxe' },
        'minecraft:digger': {
          use_efficiency: true,
          destroy_speeds: [
            {
              speed: 10,
              block: { tags: "query.any_tag('stone', 'metal', 'diamond_pick_diggable')" },
            },
          ],
        },
      },
    ),
    'sylvan_hatchet.json': makeItem('sylvan_hatchet', 'minecraft:itemGroup.name.axe', {
      'minecraft:damage': { value: 7 },
      'minecraft:durability': { max_durability: 1650 },
      'minecraft:hand_equipped': true,
      'minecraft:enchantable': { value: 18, slot: 'axe' },
      'minecraft:digger': {
        use_efficiency: true,
        destroy_speeds: [{ speed: 10, block: { tags: "query.any_tag('wood', 'log')" } }],
      },
    }),
    'chronos_pocketwatch.json': makeItem('chronos_pocketwatch', null, {
      'minecraft:durability': { max_durability: 256 },
      'minecraft:glint': true,
    }),
    'transmutation_chalice.json': makeItem('transmutation_chalice', null, {
      'minecraft:glint': true,
    }),
  };

  for (const [filename, content] of Object.entries(bpItems)) {
    writeJson(path.join(bpDir, 'items', filename), content);
    count += 1;
  }

  // 12 Balanced Recipes
  const makeRecipe = (id, pattern, key, resultId, unlockItem) => ({
    format_version: '1.20.10',
    'minecraft:recipe_shaped': {
      description: { identifier: `ars_magna:recipe_${id}` },
      tags: ['crafting_table'],
      pattern,
      key,
      unlock: [{ item: unlockItem }],
      result: { item: `ars_magna:${resultId}`, count: 1 },
    },
  });

  const bpRecipes = {
    'levitation_cloak.json': makeRecipe(
      'levitation_cloak',
      ['PNP', 'ECE', 'ICI'],
      {
        P: { item: 'minecraft:phantom_membrane' },
        N: { item: 'minecraft:nether_star' },
        E: { item: 'minecraft:elytra' },
        C: { item: 'ars_magna:quintessence_crystal' },
        I: { item: 'minecraft:netherite_ingot' },
      },
      'levitation_cloak',
      'minecraft:elytra',
    ),
    'crown_of_dignities.json': makeRecipe(
      'crown_of_dignities',
      ['ACA', 'GDG', '   '],
      {
        A: { item: 'minecraft:amethyst_shard' },
        C: { item: 'ars_magna:quintessence_crystal' },
        G: { item: 'minecraft:gold_ingot' },
        D: { item: 'minecraft:diamond_helmet' },
      },
      'crown_of_dignities',
      'ars_magna:quintessence_crystal',
    ),
    'greaves_of_scale.json': makeRecipe(
      'greaves_of_scale',
      ['GCG', 'GLG', 'I I'],
      {
        G: { item: 'minecraft:gold_ingot' },
        C: { item: 'ars_magna:quintessence_crystal' },
        L: { item: 'minecraft:diamond_leggings' },
        I: { item: 'minecraft:iron_ingot' },
      },
      'greaves_of_scale',
      'ars_magna:quintessence_crystal',
    ),
    'boots_of_quintessence.json': makeRecipe(
      'boots_of_quintessence',
      ['FCF', 'GBG', '   '],
      {
        F: { item: 'minecraft:feather' },
        C: { item: 'ars_magna:quintessence_crystal' },
        G: { item: 'minecraft:gold_ingot' },
        B: { item: 'minecraft:diamond_boots' },
      },
      'boots_of_quintessence',
      'ars_magna:quintessence_crystal',
    ),
    'catoptric_blade.json': makeRecipe(
      'catoptric_blade',
      [' C ', 'ASA', ' G '],
      {
        C: { item: 'ars_magna:quintessence_crystal' },
        A: { item: 'minecraft:amethyst_shard' },
        S: { item: 'minecraft:diamond_sword' },
        G: { item: 'minecraft:gold_ingot' },
      },
      'catoptric_blade',
      'ars_magna:quintessence_crystal',
    ),
    'athanor_warhammer.json': makeRecipe(
      'athanor_warhammer',
      ['OBO', 'OCO', ' S '],
      {
        O: { item: 'minecraft:obsidian' },
        B: { item: 'minecraft:blaze_rod' },
        C: { item: 'ars_magna:quintessence_crystal' },
        S: { item: 'minecraft:iron_ingot' },
      },
      'athanor_warhammer',
      'ars_magna:quintessence_crystal',
    ),
    'magnetic_halberd.json': makeRecipe(
      'magnetic_halberd',
      [' CI', ' SI', 'S  '],
      {
        C: { item: 'minecraft:compass' },
        I: { item: 'minecraft:iron_ingot' },
        S: { item: 'minecraft:stick' },
      },
      'magnetic_halberd',
      'minecraft:compass',
    ),
    'musurgia_lyre.json': makeRecipe(
      'musurgia_lyre',
      ['GSG', 'ACA', 'GGG'],
      {
        G: { item: 'minecraft:gold_ingot' },
        S: { item: 'minecraft:string' },
        A: { item: 'minecraft:amethyst_shard' },
        C: { item: 'ars_magna:quintessence_crystal' },
      },
      'musurgia_lyre',
      'ars_magna:quintessence_crystal',
    ),
    'philosopher_pickaxe.json': makeRecipe(
      'philosopher_pickaxe',
      ['GCG', ' P ', ' S '],
      {
        G: { item: 'minecraft:gold_ingot' },
        C: { item: 'ars_magna:quintessence_crystal' },
        P: { item: 'minecraft:diamond_pickaxe' },
        S: { item: 'minecraft:blaze_rod' },
      },
      'philosopher_pickaxe',
      'ars_magna:quintessence_crystal',
    ),
    'sylvan_hatchet.json': makeRecipe(
      'sylvan_hatchet',
      ['EC ', 'EA ', ' S '],
      {
        E: { item: 'minecraft:emerald' },
        C: { item: 'ars_magna:quintessence_crystal' },
        A: { item: 'minecraft:diamond_axe' },
        S: { item: 'minecraft:stick' },
      },
      'sylvan_hatchet',
      'ars_magna:quintessence_crystal',
    ),
    'chronos_pocketwatch.json': makeRecipe(
      'chronos_pocketwatch',
      ['GCG', 'GKG', 'GAG'],
      {
        G: { item: 'minecraft:gold_ingot' },
        C: { item: 'ars_magna:quintessence_crystal' },
        K: { item: 'minecraft:clock' },
        A: { item: 'minecraft:amethyst_shard' },
      },
      'chronos_pocketwatch',
      'minecraft:clock',
    ),
    'transmutation_chalice.json': makeRecipe(
      'transmutation_chalice',
      ['GCG', 'GAG', ' G '],
      {
        G: { item: 'minecraft:gold_ingot' },
        C: { item: 'ars_magna:quintessence_crystal' },
        A: { item: 'minecraft:amethyst_shard' },
      },
      'transmutation_chalice',
      'ars_magna:quintessence_crystal',
    ),
  };

  for (const [filename, content] of Object.entries(bpRecipes)) {
    writeJson(path.join(bpDir, 'recipes', filename), content);
    count += 1;
  }

  return count;
}

export const V31_LANG_PT = [
  'item.ars_magna:levitation_cloak.name=Capa de Levitação (Pallium Levitationis)',
  'item.ars_magna:crown_of_dignities.name=Coroa das Dignidades',
  'item.ars_magna:greaves_of_scale.name=Grevas da Escala',
  'item.ars_magna:boots_of_quintessence.name=Botas da Quinta Essência',
  'item.ars_magna:catoptric_blade.name=Lâmina Catóptrica',
  'item.ars_magna:athanor_warhammer.name=Martelo do Athanor',
  'item.ars_magna:magnetic_halberd.name=Alabarda Magnética',
  'item.ars_magna:musurgia_lyre.name=Lira da Musurgia',
  'item.ars_magna:philosopher_pickaxe.name=Picareta do Filósofo',
  'item.ars_magna:sylvan_hatchet.name=Machado Silvestre',
  'item.ars_magna:chronos_pocketwatch.name=Relógio de Chronos',
  'item.ars_magna:transmutation_chalice.name=Cálice da Transmutação',
];

export const V31_LANG_EN = [
  'item.ars_magna:levitation_cloak.name=Levitation Cloak (Pallium Levitationis)',
  'item.ars_magna:crown_of_dignities.name=Crown of Dignities',
  'item.ars_magna:greaves_of_scale.name=Greaves of the Scale',
  'item.ars_magna:boots_of_quintessence.name=Boots of Quintessence',
  'item.ars_magna:catoptric_blade.name=Catoptric Blade',
  'item.ars_magna:athanor_warhammer.name=Athanor Warhammer',
  'item.ars_magna:magnetic_halberd.name=Magnetic Halberd',
  'item.ars_magna:musurgia_lyre.name=Musurgia Lyre',
  'item.ars_magna:philosopher_pickaxe.name=Philosopher Pickaxe',
  'item.ars_magna:sylvan_hatchet.name=Sylvan Hatchet',
  'item.ars_magna:chronos_pocketwatch.name=Chronos Pocketwatch',
  'item.ars_magna:transmutation_chalice.name=Chalice of Transmutation',
];
