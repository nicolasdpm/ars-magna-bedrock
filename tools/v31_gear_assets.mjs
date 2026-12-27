// Ars Magna v3.1.0 — Procedural Gear Assets Extension:
// - 12 handcrafted 32×32 pixel-art item icons
// - 3 handcrafted 64×32 entity/armor PNG textures (Elytra-UV levitation cloak + armor layers 1 & 2)
// - 3D Elytra wing geometry (RP/models/entity/levitation_cloak.geo.json)
// - Smooth wing spread/fold animation (RP/animations/levitation_cloak.animation.json)
// - 4 attachables (levitation_cloak, crown_of_dignities, greaves_of_scale, boots_of_quintessence)
// - 12 Behavior Pack items (format_version 1.21.50) + 12 balanced recipes (2× Elytra for Levitation Cloak!)

const GOLD_HI = [255, 240, 162];
const GOLD_MID = [212, 168, 48];
const GOLD_LO = [132, 92, 18];
const SAPPHIRE_HI = [120, 228, 255];
const SAPPHIRE_MID = [38, 122, 224];
const SAPPHIRE_LO = [18, 46, 118];
const AMETHYST_HI = [232, 168, 255];
const AMETHYST_MID = [152, 72, 212];
const EMERALD_HI = [138, 255, 186];
const EMERALD_MID = [36, 168, 92];
const EMERALD_LO = [16, 84, 46];
const OBSIDIAN_HI = [94, 86, 118];
const OBSIDIAN_LO = [24, 20, 34];
const MAGMA_HI = [255, 218, 92];
const MAGMA_MID = [238, 102, 24];

function fillRect(c, x0, y0, w, h, rgb, a = 255) {
  for (let y = y0; y < y0 + h; y += 1) {
    for (let x = x0; x < x0 + w; x += 1) {
      if (x >= 0 && y >= 0 && x < c.width && y < c.height) {
        c.setPixel(x, y, rgb[0], rgb[1], rgb[2], a);
      }
    }
  }
}

function drawLevitationCloakIcon(c) {
  c.drawGlow(16, 16, 13, SAPPHIRE_HI, 0.32, 2.0);
  // Left & Right sweeping wings
  const leftWing = [
    [15, 7],
    [4, 9],
    [2, 20],
    [6, 28],
    [12, 23],
    [14, 15],
  ];
  const rightWing = leftWing.map(([x, y]) => [31 - x, y]);
  c.fillPolygon(leftWing, (x, y) => (y < 14 ? SAPPHIRE_HI : x < 7 ? SAPPHIRE_MID : SAPPHIRE_LO), 1);
  c.fillPolygon(
    rightWing,
    (x, y) => (y < 14 ? SAPPHIRE_HI : x > 24 ? SAPPHIRE_MID : SAPPHIRE_LO),
    1,
  );
  c.drawPolygonOutline(leftWing, 0.85, GOLD_MID, 1, 0.55);
  c.drawPolygonOutline(rightWing, 0.85, GOLD_MID, 1, 0.55);
  // Inner gold wing ribs
  c.drawSegment(14, 10, 5, 13, 0.7, GOLD_HI, 0.9, 0.45);
  c.drawSegment(14, 13, 4, 20, 0.7, GOLD_MID, 0.85, 0.45);
  c.drawSegment(17, 10, 26, 13, 0.7, GOLD_HI, 0.9, 0.45);
  c.drawSegment(17, 13, 27, 20, 0.7, GOLD_MID, 0.85, 0.45);
  // Central sapphire clasp & shoulder mantle
  c.drawCircle(16, 8.5, 3.2, GOLD_MID, 1, 0.5);
  c.drawCircle(16, 8.5, 1.8, SAPPHIRE_HI, 1, 0.45);
  c.setPixel(15, 7, 255, 255, 255, 255);
}

function drawCrownIcon(c) {
  c.drawGlow(16, 15, 12, GOLD_HI, 0.28, 2.0);
  // Base band
  fillRect(c, 5, 19, 22, 6, GOLD_MID, 255);
  fillRect(c, 5, 19, 22, 2, GOLD_HI, 255);
  fillRect(c, 5, 24, 22, 2, GOLD_LO, 255);
  // 5 tall spires (representing Lullian dignities)
  const spires = [6, 11, 16, 21, 25];
  spires.forEach((sx, i) => {
    const h = i === 2 ? 11 : i === 1 || i === 3 ? 8 : 6;
    const poly = [
      [sx - 2, 19],
      [sx, 19 - h],
      [sx + 2, 19],
    ];
    c.fillPolygon(poly, (_x, y) => (y < 14 ? GOLD_HI : GOLD_MID), 1);
    c.drawCircle(sx, 19 - h, 1.1, i === 2 ? SAPPHIRE_HI : AMETHYST_HI, 1, 0.4);
  });
  // Gems on band
  c.drawCircle(10, 22, 1.3, AMETHYST_HI, 1, 0.35);
  c.drawCircle(16, 22, 1.7, SAPPHIRE_HI, 1, 0.35);
  c.drawCircle(22, 22, 1.3, AMETHYST_HI, 1, 0.35);
}

function drawGreavesIcon(c) {
  c.drawGlow(16, 16, 11, SAPPHIRE_MID, 0.25, 2.0);
  // Waist belt
  fillRect(c, 8, 5, 16, 4, GOLD_MID, 255);
  fillRect(c, 8, 5, 16, 1, GOLD_HI, 255);
  c.drawCircle(16, 7, 1.5, SAPPHIRE_HI, 1, 0.35);
  // Left & right leg guards
  fillRect(c, 8, 9, 6, 18, SAPPHIRE_MID, 255);
  fillRect(c, 9, 9, 2, 17, SAPPHIRE_HI, 210);
  fillRect(c, 18, 9, 6, 18, SAPPHIRE_MID, 255);
  fillRect(c, 21, 9, 2, 17, SAPPHIRE_HI, 210);
  // Gold knee & ankle trim
  fillRect(c, 8, 17, 6, 2, GOLD_MID, 255);
  fillRect(c, 18, 17, 6, 2, GOLD_MID, 255);
  fillRect(c, 8, 25, 6, 2, GOLD_LO, 255);
  fillRect(c, 18, 25, 6, 2, GOLD_LO, 255);
}

function drawBootsIcon(c) {
  c.drawGlow(16, 19, 11, SAPPHIRE_HI, 0.28, 2.0);
  for (const offset of [0, 14]) {
    fillRect(c, 4 + offset, 12, 7, 12, SAPPHIRE_MID, 255);
    fillRect(c, 3 + offset, 21, 10, 5, SAPPHIRE_LO, 255);
    fillRect(c, 4 + offset, 12, 7, 2, GOLD_HI, 255);
    fillRect(c, 3 + offset, 25, 10, 2, GOLD_MID, 255);
    // Tiny crystal wings
    const wx = offset === 0 ? 4 : 11 + offset;
    const dir = offset === 0 ? -1 : 1;
    c.drawSegment(wx, 15, wx + dir * 3, 12, 0.85, SAPPHIRE_HI, 1, 0.4);
    c.drawSegment(wx, 17, wx + dir * 2.5, 15, 0.7, GOLD_HI, 0.9, 0.4);
  }
}

function drawCatoptricBladeIcon(c) {
  c.drawGlow(19, 12, 11, SAPPHIRE_HI, 0.34, 2.0);
  // Prismatic diagonal blade
  c.drawSegment(11, 21, 26, 6, 2.4, SAPPHIRE_MID, 1, 0.45);
  c.drawSegment(12, 20, 27, 5, 1.1, SAPPHIRE_HI, 1, 0.45);
  c.drawSegment(13, 19, 26, 6, 0.55, [255, 255, 255], 0.95, 0.4);
  // Gold crossguard
  c.drawSegment(7, 17, 15, 25, 1.5, GOLD_MID, 1, 0.45);
  c.drawCircle(11, 21, 1.6, AMETHYST_HI, 1, 0.4);
  // Hilt & pommel
  c.drawSegment(10, 22, 5, 27, 1.4, OBSIDIAN_HI, 1, 0.4);
  c.drawCircle(5, 27, 1.6, GOLD_HI, 1, 0.4);
}

function drawAthanorWarhammerIcon(c) {
  c.drawGlow(20, 11, 12, MAGMA_MID, 0.36, 2.0);
  // Shaft
  c.drawSegment(6, 26, 22, 10, 1.8, GOLD_LO, 1, 0.45);
  c.drawSegment(6, 26, 11, 21, 2.0, GOLD_MID, 1, 0.45);
  // Heavy obsidian hammer head
  const head = [
    [13, 7],
    [22, 2],
    [29, 9],
    [20, 16],
  ];
  c.fillPolygon(head, (x, y) => (x + y < 29 ? OBSIDIAN_HI : OBSIDIAN_LO), 1);
  c.drawPolygonOutline(head, 0.8, GOLD_MID, 1, 0.45);
  // Glowing magma forge core
  c.drawCircle(21, 9, 2.8, MAGMA_MID, 1, 0.5);
  c.drawCircle(21, 9, 1.4, MAGMA_HI, 1, 0.45);
}

function drawMagneticHalberdIcon(c) {
  c.drawGlow(21, 11, 11, AMETHYST_HI, 0.3, 2.0);
  // Long pole
  c.drawSegment(5, 27, 24, 8, 1.4, GOLD_LO, 1, 0.45);
  // Spear tip
  c.drawSegment(22, 10, 28, 4, 1.6, SAPPHIRE_HI, 1, 0.4);
  // Crescent magnetic blade
  c.drawRing(
    21,
    12,
    4.5,
    6.8,
    (dx, dy) => (dx > -1 && dy > -1 ? SAPPHIRE_MID : [0, 0, 0]),
    1,
    0.45,
  );
  c.drawSegment(20, 13, 25, 18, 1.3, AMETHYST_HI, 0.9, 0.45);
  c.drawCircle(20, 12, 1.9, GOLD_HI, 1, 0.4);
}

function drawMusurgiaLyreIcon(c) {
  c.drawGlow(16, 16, 12, GOLD_HI, 0.3, 2.0);
  // Base resonator
  c.drawCircle(16, 22, 5.2, GOLD_MID, 1, 0.5);
  c.drawCircle(16, 22, 3.0, AMETHYST_MID, 1, 0.45);
  // Curved lyre arms
  c.drawSegment(11, 21, 8, 9, 1.6, GOLD_MID, 1, 0.45);
  c.drawSegment(21, 21, 24, 9, 1.6, GOLD_MID, 1, 0.45);
  c.drawSegment(7, 9, 25, 9, 1.6, GOLD_HI, 1, 0.45);
  // Glowing harmonic strings
  for (const sx of [12.5, 14.8, 17.2, 19.5]) {
    c.drawSegment(sx, 9.5, sx, 19.5, 0.45, SAPPHIRE_HI, 0.95, 0.35);
  }
}

function drawPhilosopherPickaxeIcon(c) {
  c.drawGlow(19, 11, 11, SAPPHIRE_HI, 0.3, 2.0);
  c.drawSegment(6, 26, 21, 11, 1.5, GOLD_LO, 1, 0.45);
  // Curved diamond-gold pick head
  c.drawSegment(11, 8, 21, 9, 2.1, SAPPHIRE_MID, 1, 0.45);
  c.drawSegment(21, 9, 25, 20, 2.1, SAPPHIRE_MID, 1, 0.45);
  c.drawSegment(12, 7, 22, 8, 1.0, SAPPHIRE_HI, 1, 0.4);
  c.drawSegment(22, 8, 26, 19, 1.0, SAPPHIRE_HI, 1, 0.4);
  c.drawCircle(20, 10, 2.2, GOLD_HI, 1, 0.4);
  c.drawCircle(20, 10, 1.0, AMETHYST_HI, 1, 0.4);
}

function drawSylvanHatchetIcon(c) {
  c.drawGlow(18, 12, 11, EMERALD_HI, 0.3, 2.0);
  c.drawSegment(6, 26, 21, 11, 1.6, GOLD_LO, 1, 0.45);
  const blade = [
    [15, 7],
    [25, 6],
    [27, 15],
    [20, 18],
    [16, 13],
  ];
  c.fillPolygon(blade, (x, y) => (x > 22 ? EMERALD_HI : y < 12 ? EMERALD_MID : EMERALD_LO), 1);
  c.drawPolygonOutline(blade, 0.8, GOLD_MID, 1, 0.45);
  c.drawCircle(19, 12, 1.5, GOLD_HI, 1, 0.4);
}

function drawChronosPocketwatchIcon(c) {
  c.drawGlow(16, 17, 12, GOLD_HI, 0.3, 2.0);
  // Top crown ring
  c.drawRing(16, 5.5, 1.6, 3.0, GOLD_HI, 1, 0.4);
  fillRect(c, 14, 7, 4, 3, GOLD_MID, 255);
  // Watch body
  c.drawCircle(16, 18, 9.8, GOLD_MID, 1, 0.5);
  c.drawCircle(16, 18, 7.6, [18, 24, 48], 1, 0.45);
  // 4 elemental quadrant ticks
  c.setPixel(16, 11, MAGMA_HI[0], MAGMA_HI[1], MAGMA_HI[2], 255);
  c.setPixel(23, 18, EMERALD_HI[0], EMERALD_HI[1], EMERALD_HI[2], 255);
  c.setPixel(16, 25, SAPPHIRE_HI[0], SAPPHIRE_HI[1], SAPPHIRE_HI[2], 255);
  c.setPixel(9, 18, GOLD_HI[0], GOLD_HI[1], GOLD_HI[2], 255);
  // Hands
  c.drawSegment(16, 18, 16, 12.5, 0.8, GOLD_HI, 1, 0.35);
  c.drawSegment(16, 18, 21, 18, 0.7, SAPPHIRE_HI, 1, 0.35);
  c.drawCircle(16, 18, 1.1, [255, 255, 255], 1, 0.35);
}

function drawTransmutationChaliceIcon(c) {
  c.drawGlow(16, 12, 11, SAPPHIRE_HI, 0.35, 2.0);
  // Glowing azure elixir brimming at top
  c.drawCircle(16, 9, 5.5, SAPPHIRE_HI, 0.9, 0.5);
  // Golden cup bowl
  const cup = [
    [9, 8],
    [23, 8],
    [20, 17],
    [12, 17],
  ];
  c.fillPolygon(cup, (x) => (x < 14 ? GOLD_HI : x < 19 ? GOLD_MID : GOLD_LO), 1);
  // Stem & base
  fillRect(c, 14, 17, 4, 8, GOLD_MID, 255);
  fillRect(c, 10, 25, 12, 3, GOLD_LO, 255);
  fillRect(c, 11, 24, 10, 2, GOLD_HI, 255);
  c.drawCircle(16, 12, 1.6, AMETHYST_HI, 1, 0.4);
}

function drawElytraCloakTexture(c) {
  // 64×32 UV compatible with left_wing / right_wing elytra layout
  // Main wing body: x=22..45, y=0..22
  fillRect(c, 22, 0, 24, 22, SAPPHIRE_LO, 255);
  fillRect(c, 24, 2, 20, 18, SAPPHIRE_MID, 255);
  // Gold wing border
  fillRect(c, 22, 0, 24, 2, GOLD_HI, 255);
  fillRect(c, 22, 20, 24, 2, GOLD_MID, 255);
  fillRect(c, 22, 0, 2, 22, GOLD_MID, 255);
  fillRect(c, 44, 0, 2, 22, GOLD_MID, 255);
  // Luminous cyan/gold feather ribs
  for (let y = 5; y <= 17; y += 4) {
    fillRect(c, 25, y, 18, 1, SAPPHIRE_HI, 220);
    fillRect(c, 25, y + 1, 12, 1, GOLD_HI, 160);
  }
  // Lullian star emblem
  c.drawCircle(34, 10, 3.2, GOLD_HI, 0.9, 0.4);
  c.drawCircle(34, 10, 1.6, AMETHYST_HI, 1, 0.4);
}

function drawArmorLayer1(c) {
  // 64×32 humanoid armor layer 1 (helmet, chestplate, boots)
  // Helmet (0..32, 0..16)
  fillRect(c, 0, 8, 32, 8, GOLD_MID, 255);
  fillRect(c, 0, 8, 32, 2, GOLD_HI, 255);
  fillRect(c, 8, 0, 16, 8, SAPPHIRE_LO, 255);
  fillRect(c, 10, 2, 4, 4, SAPPHIRE_HI, 255);
  // Boots (0..16, 16..32)
  fillRect(c, 0, 24, 16, 8, SAPPHIRE_MID, 255);
  fillRect(c, 0, 24, 16, 2, GOLD_HI, 255);
  fillRect(c, 0, 30, 16, 2, GOLD_LO, 255);
  // Chest / arms (16..56, 16..32)
  fillRect(c, 16, 20, 24, 12, SAPPHIRE_LO, 255);
  fillRect(c, 20, 21, 8, 10, SAPPHIRE_MID, 255);
  fillRect(c, 16, 20, 24, 2, GOLD_MID, 255);
  fillRect(c, 40, 20, 16, 12, SAPPHIRE_MID, 255);
  fillRect(c, 40, 20, 16, 2, GOLD_HI, 255);
}

function drawArmorLayer2(c) {
  // 64×32 humanoid armor layer 2 (leggings)
  fillRect(c, 0, 16, 16, 16, SAPPHIRE_MID, 255);
  fillRect(c, 0, 16, 16, 3, GOLD_HI, 255);
  fillRect(c, 0, 24, 16, 2, GOLD_MID, 255);
  fillRect(c, 16, 16, 24, 16, SAPPHIRE_LO, 255);
  fillRect(c, 16, 16, 24, 3, GOLD_MID, 255);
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

  // 3× 64×32 textures (Elytra-UV winged cloak + humanoid armor layers)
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

  // 3D Elytra Wing Geometry (format_version 1.12.0)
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
            pivot: [5, 24, 2],
            rotation: [15, 0, -15],
            cubes: [{ origin: [-5, 4, 2], size: [10, 20, 2], inflate: 0.6, uv: [22, 0] }],
          },
          {
            name: 'right_wing',
            parent: 'body',
            pivot: [-5, 24, 2],
            rotation: [15, 0, 15],
            mirror: true,
            cubes: [{ origin: [-5, 4, 2], size: [10, 20, 2], inflate: 0.6, uv: [22, 0] }],
          },
        ],
      },
    ],
  });
  count += 1;

  // Smooth Elytra Wing Animation (lowercase math.*, degrees only)
  writeJson(path.join(rpDir, 'animations', 'levitation_cloak.animation.json'), {
    format_version: '1.8.0',
    animations: {
      'animation.ars_magna.levitation_cloak.wings': {
        loop: true,
        bones: {
          left_wing: {
            rotation: [
              '(query.is_gliding || !query.is_on_ground) ? 18 + math.sin(query.anim_time * 240) * 6 : 12',
              0,
              '(query.is_gliding || !query.is_on_ground) ? -68 - math.sin(query.anim_time * 240) * 8 : -14',
            ],
          },
          right_wing: {
            rotation: [
              '(query.is_gliding || !query.is_on_ground) ? 18 + math.sin(query.anim_time * 240) * 6 : 12',
              0,
              '(query.is_gliding || !query.is_on_ground) ? 68 + math.sin(query.anim_time * 240) * 8 : 14',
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
          wings: 'animation.ars_magna.levitation_cloak.wings',
        },
        scripts: {
          animate: ['wings'],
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
