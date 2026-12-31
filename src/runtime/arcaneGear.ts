import {
  EntityComponentTypes,
  EntityDamageCause,
  type EntityHitEntityAfterEvent,
  type EntityHurtBeforeEvent,
  EquipmentSlot,
  GameMode,
  ItemStack,
  type Player,
  type PlayerBreakBlockAfterEvent,
  world,
} from '@minecraft/server';
import { ActionFormData } from '@minecraft/server-ui';
import {
  CHALICE_COMMON_MANA_COST,
  CHALICE_NOBLE_COOLDOWN_TICKS,
  CHALICE_NOBLE_INPUTS,
  CHALICE_NOBLE_MANA_COST,
  CHALICE_TRANSMUTATION_MAP,
  ITEM_IDS_V31,
} from '../domain/arcaneGearCanon.js';
import { getElementalHour } from '../domain/lavinhetaCycle.js';
import type { WorldConfig } from '../domain/types.js';
import type { PlayerArcaneState } from '../engine/focusSystem.js';
import { getEffectiveDifficultyModifiers } from '../engine/worldConfig.js';
import type { MinecraftWorldPort } from './minecraftPort.js';
import { toMolangVariableMap } from './minecraftPort.js';
import { buildParticleVariables } from './particleBridge.js';
import { isProtectedBlock, NATURAL_LOG_IDS, VALUABLE_ORE_IDS } from './worldTables.js';
import { fellNaturalTreeBFS, veinMineBFS } from './worldUtilities.js';

const CHRONOS_ANCHOR_PROP = 'ars_magna:chronos_anchor_v1';
const bladeComboCount = new Map<string, number>();
/** Kept in PlayerArcaneState.cooldowns, so it is saved together with the spell cooldowns. */
const CHALICE_ELIXIR_COOLDOWN = 'gear:chalice_elixir';
const CHALICE_NOBLE_COOLDOWN = 'gear:chalice_noble';

export interface ChronosAnchor {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly dimId: string;
}

export function readChronosAnchor(player: Player): ChronosAnchor | null {
  if (!player.isValid) return null;
  const raw = player.getDynamicProperty(CHRONOS_ANCHOR_PROP);
  if (typeof raw !== 'string' || raw.length === 0) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<ChronosAnchor>;
    if (
      typeof parsed.x === 'number' &&
      typeof parsed.y === 'number' &&
      typeof parsed.z === 'number' &&
      typeof parsed.dimId === 'string' &&
      parsed.dimId.length > 0
    ) {
      return { x: parsed.x, y: parsed.y, z: parsed.z, dimId: parsed.dimId };
    }
    return null;
  } catch (err) {
    console.warn('[ArsMagna:chronos] Corrupted anchor property:', err);
    return null;
  }
}

function writeChronosAnchor(player: Player, anchor: ChronosAnchor): void {
  if (!player.isValid) return;
  player.setDynamicProperty(CHRONOS_ANCHOR_PROP, JSON.stringify(anchor));
}

function markChronosAnchorNow(player: Player, port: MinecraftWorldPort): void {
  const pos = player.location;
  const anchor: ChronosAnchor = {
    x: Number(pos.x.toFixed(1)),
    y: Number(pos.y.toFixed(1)),
    z: Number(pos.z.toFixed(1)),
    dimId: player.dimension.id,
  };
  writeChronosAnchor(player, anchor);
  port.spawnParticle(
    'ars_magna:planetary_orrery',
    { x: pos.x, y: pos.y + 0.5, z: pos.z },
    buildParticleVariables(
      {
        glyphCellIndex: 2,
        primaryRgb: { r: 1, g: 0.85, b: 0.25 },
        secondaryRgb: { r: 0.45, g: 0.9, b: 1 },
        radius: 2.2,
        particleSpinDeg: 90,
        particleArms: 6,
        range: 4,
        particleHeight: 2.0,
      },
      player.getViewDirection(),
    ),
  );
  player.playSound('block.bell.hit', { pitch: 1.2, volume: 0.75 });
  player.onScreenDisplay.setActionBar(
    `§6[Relógio Chronos] §eÂncora marcada em (${Math.floor(anchor.x)}, ${Math.floor(anchor.y)}, ${Math.floor(anchor.z)}) — Use sem agachar para voltar!`,
  );
}

export function getEquippedArmorIds(player: Player): {
  readonly head: string | undefined;
  readonly chest: string | undefined;
  readonly legs: string | undefined;
  readonly feet: string | undefined;
} {
  const equip = player.getComponent(EntityComponentTypes.Equippable);
  if (!equip) return { head: undefined, chest: undefined, legs: undefined, feet: undefined };
  return {
    head: equip.getEquipment(EquipmentSlot.Head)?.typeId,
    chest: equip.getEquipment(EquipmentSlot.Chest)?.typeId,
    legs: equip.getEquipment(EquipmentSlot.Legs)?.typeId,
    feet: equip.getEquipment(EquipmentSlot.Feet)?.typeId,
  };
}

export function getCrownManaRegenBonus(player: Player): number {
  const armor = getEquippedArmorIds(player);
  return armor.head === ITEM_IDS_V31.crownOfDignities ? 1.25 : 1.0;
}

export function handleBootsBeforeHurt(event: EntityHurtBeforeEvent): boolean {
  const target = event.hurtEntity;
  if (!target.isValid || target.typeId !== 'minecraft:player') return false;
  if (event.damageSource.cause !== EntityDamageCause.fall) return false;
  const armor = getEquippedArmorIds(target as Player);
  if (armor.feet !== ITEM_IDS_V31.bootsOfQuintessence) return false;
  if (event.damage <= 9) {
    event.cancel = true;
    return true;
  }
  event.damage = Number(Math.max(1, event.damage - 9).toFixed(2));
  return true;
}

/**
 * Passive armor tick piggybacked on the existing 10-tick periodic loop (zero extra intervals).
 */
export function tickArcaneArmorPassives(
  player: Player,
  port: MinecraftWorldPort,
  _nowTick: number,
  config: WorldConfig,
): void {
  if (!player.isValid) return;
  const armor = getEquippedArmorIds(player);

  // Crown of Dignities: auto Night Vision underground or at night
  if (armor.head === ITEM_IDS_V31.crownOfDignities) {
    const t = world.getTimeOfDay();
    if (player.location.y < 52 || (t >= 13000 && t <= 23000)) {
      player.addEffect('night_vision', 260, { amplifier: 0, showParticles: false });
    }
  }

  // Greaves of Scale: Speed while sprinting + magnetic drop/XP pull while sneaking
  if (armor.legs === ITEM_IDS_V31.greavesOfScale) {
    if (player.isSprinting) {
      player.addEffect('speed', 40, { amplifier: 1, showParticles: false });
    }
    if (player.isSneaking) {
      const items = player.dimension.getEntities({
        location: player.location,
        maxDistance: 6,
        type: 'minecraft:item',
      });
      for (const e of items.slice(0, 10)) {
        if (e.isValid) {
          e.teleport({ x: player.location.x, y: player.location.y + 0.5, z: player.location.z });
        }
      }
    }
  }

  // Boots of Quintessence: Jump Boost + temporary frost/basalt stride
  if (armor.feet === ITEM_IDS_V31.bootsOfQuintessence) {
    player.addEffect('jump_boost', 40, { amplifier: 0, showParticles: false });
    if (config.allowTerrainModification && !player.isFlying) {
      const bx = Math.floor(player.location.x);
      const by = Math.floor(player.location.y) - 1;
      const bz = Math.floor(player.location.z);
      for (let dx = -1; dx <= 1; dx += 1) {
        for (let dz = -1; dz <= 1; dz += 1) {
          const loc = { x: bx + dx, y: by, z: bz + dz };
          const b = player.dimension.getBlock(loc);
          if (!b) continue;
          if (b.typeId === 'minecraft:water' || b.typeId === 'minecraft:flowing_water') {
            port.registerTempBlock(loc, b.typeId, 'minecraft:packed_ice', 160);
            b.setType('minecraft:packed_ice');
          } else if (
            player.isSneaking &&
            (b.typeId === 'minecraft:lava' || b.typeId === 'minecraft:flowing_lava')
          ) {
            port.registerTempBlock(loc, b.typeId, 'minecraft:basalt', 160);
            b.setType('minecraft:basalt');
          }
        }
      }
    }
  }
}

export function handleArcaneWeaponHit(event: EntityHitEntityAfterEvent): void {
  const damager = event.damagingEntity;
  const target = event.hitEntity;
  if (!damager.isValid || damager.typeId !== 'minecraft:player' || !target.isValid) return;
  const player = damager as Player;
  const equip = player.getComponent(EntityComponentTypes.Equippable);
  const heldId = equip?.getEquipment(EquipmentSlot.Mainhand)?.typeId;

  if (heldId === ITEM_IDS_V31.catoptricBlade) {
    const families = target.getComponent(EntityComponentTypes.TypeFamily)?.getTypeFamilies() ?? [];
    if (families.includes('undead') || families.includes('nether')) {
      target.applyDamage(5, { cause: EntityDamageCause.magic, damagingEntity: player });
    }
    const count = (bladeComboCount.get(player.id) ?? 0) + 1;
    bladeComboCount.set(player.id, count);
    if (count % 3 === 0) {
      target.addEffect('blindness', 60, { amplifier: 0, showParticles: true });
      player.playSound('block.amethyst_block.chime', { pitch: 1.5, volume: 0.65 });
    }
    return;
  }

  if (heldId === ITEM_IDS_V31.athanorWarhammer) {
    const dir = player.getViewDirection();
    target.applyKnockback({ x: dir.x * 1.15, z: dir.z * 1.15 }, 0.45);
    target.setOnFire(3, true);
    player.playSound('block.anvil.land', { pitch: 0.7, volume: 0.5 });
    return;
  }

  if (heldId === ITEM_IDS_V31.magneticHalberd) {
    const dir = player.getViewDirection();
    const mult = player.isSneaking ? 1.5 : -0.9;
    target.applyKnockback({ x: dir.x * mult, z: dir.z * mult }, 0.35);
    player.playSound('block.lodestone.lock', { pitch: player.isSneaking ? 0.7 : 1.3, volume: 0.5 });
  }
}

export function handleArcaneToolBreakBlock(
  event: PlayerBreakBlockAfterEvent,
  port: MinecraftWorldPort,
  config: WorldConfig,
): void {
  const player = event.player;
  if (!player.isValid || player.isSneaking || !config.allowTerrainModification) return;
  const heldId = event.itemStackBeforeBreak?.typeId;
  const brokenId = event.brokenBlockPermutation.type.id;
  const loc = event.block.location;

  if (heldId === ITEM_IDS_V31.philosopherPickaxe && VALUABLE_ORE_IDS.has(brokenId)) {
    const mined = veinMineBFS(loc, true, 12, config, port, brokenId);
    if (mined > 0) {
      player.playSound('block.amethyst_block.chime', { pitch: 1.25, volume: 0.55 });
      player.onScreenDisplay.setActionBar(`§b[Picareta Filosofal] Veio extraído (+${mined})`);
    }
    return;
  }

  if (heldId === ITEM_IDS_V31.sylvanHatchet && NATURAL_LOG_IDS.has(brokenId)) {
    const res = fellNaturalTreeBFS(loc, config, port, true, brokenId);
    if (res.felled > 0) {
      player.playSound('item.bone_meal.use', { pitch: 0.95, volume: 0.6 });
      player.onScreenDisplay.setActionBar(
        `§a[Machado Silvestre] Árvore derrubada (+${res.felled} toras${res.replanted ? ', muda replantada' : ''})`,
      );
    } else if (res.blockedReason === 'missing_leaves') {
      player.onScreenDisplay.setActionBar(
        '§e[Machado Silvestre] Nenhuma copa natural ligada (proteção de construções)',
      );
    }
  }
}

function trySpendMana(
  arcane: PlayerArcaneState,
  baseCost: number,
  config: WorldConfig,
  player: Player,
): boolean {
  if (config.manaMode === 'infinitus') return true;
  if (typeof player.getGameMode === 'function' && player.getGameMode() === GameMode.Creative) {
    return true;
  }
  const cost = Math.max(1, Math.round(baseCost * getEffectiveDifficultyModifiers(config).costMult));
  if (arcane.focus < cost) {
    player.onScreenDisplay.setActionBar(
      `§cMana insuficiente (${Math.floor(arcane.focus)}/${cost})`,
    );
    player.playSound('note.bass', { pitch: 0.7, volume: 0.5 });
    return false;
  }
  arcane.focus = Math.max(0, Number((arcane.focus - cost).toFixed(2)));
  return true;
}

export function handleArcaneGearUse(
  itemId: string,
  player: Player,
  arcane: PlayerArcaneState,
  port: MinecraftWorldPort,
  config: WorldConfig,
  nowTick: number,
  maxMana: number,
): boolean {
  const dir = player.getViewDirection();
  const origin = player.location;

  switch (itemId) {
    case ITEM_IDS_V31.catoptricBlade: {
      if (!trySpendMana(arcane, 12, config, player)) return true;
      const target = port.raycastEntity(12);
      if (target && !target.isPlayer && !target.isItem) {
        port.damageEntity(target.id, 10, 'magic');
      }
      player.addEffect('resistance', 40, { amplifier: 1, showParticles: false });
      port.spawnParticle(
        'ars_magna:optical_prism_fan',
        { x: origin.x, y: origin.y + 1.1, z: origin.z },
        buildParticleVariables(
          {
            glyphCellIndex: 0,
            primaryRgb: { r: 0.45, g: 0.88, b: 1 },
            secondaryRgb: { r: 0.9, g: 0.65, b: 1 },
            radius: 4,
            particleSpinDeg: 90,
            particleArms: 6,
            range: 12,
            particleHeight: 2.5,
          },
          dir,
        ),
      );
      player.playSound('block.amethyst_block.resonate', { pitch: 1.3, volume: 0.65 });
      player.onScreenDisplay.setActionBar('§b[Lâmina Catóptrica] Raio óptico + Parry (2s)');
      return true;
    }

    case ITEM_IDS_V31.athanorWarhammer: {
      if (!trySpendMana(arcane, 16, config, player)) return true;
      const enemies = player.dimension.getEntities({
        location: origin,
        maxDistance: 5.5,
        excludeFamilies: ['player'],
      });
      let hits = 0;
      for (const e of enemies.slice(0, 8)) {
        if (!e.isValid) continue;
        e.applyDamage(8, { cause: EntityDamageCause.magic, damagingEntity: player });
        e.applyKnockback({ x: dir.x * 1.1, z: dir.z * 1.1 }, 0.65);
        hits += 1;
      }
      port.spawnParticle(
        'ars_magna:seismic_ring',
        { x: origin.x, y: origin.y + 0.3, z: origin.z },
        buildParticleVariables(
          {
            glyphCellIndex: 2,
            primaryRgb: { r: 1, g: 0.45, b: 0.1 },
            secondaryRgb: { r: 1, g: 0.85, b: 0.3 },
            radius: 5.5,
            particleSpinDeg: 60,
            particleArms: 6,
            range: 6,
            particleHeight: 2.0,
          },
          dir,
        ),
      );
      player.playSound('block.anvil.land', { pitch: 0.65, volume: 0.7 });
      player.onScreenDisplay.setActionBar(`§6[Martelo Athanor] Onda sísmica (${hits} alvos)`);
      return true;
    }

    case ITEM_IDS_V31.magneticHalberd: {
      if (!trySpendMana(arcane, 10, config, player)) return true;
      const hitEntity = port.raycastEntity(16);
      if (hitEntity && !hitEntity.isItem && (!hitEntity.isPlayer || config.allowPvP)) {
        port.teleportEntity(hitEntity.id, {
          x: origin.x + dir.x * 2,
          y: origin.y + 0.3,
          z: origin.z + dir.z * 2,
        });
        player.onScreenDisplay.setActionBar('§d[Alabarda] Alvo atraído magneticamente');
      } else {
        player.applyKnockback({ x: dir.x * 1.35, z: dir.z * 1.35 }, 0.55);
        player.onScreenDisplay.setActionBar('§d[Alabarda] Impulso magnético frontal');
      }
      player.playSound('block.lodestone.lock', { pitch: 1.2, volume: 0.6 });
      return true;
    }

    case ITEM_IDS_V31.musurgiaLyre: {
      if (player.isSneaking) {
        if (!trySpendMana(arcane, 14, config, player)) return true;
        const foes = port.getEntitiesInRadius(origin, 10).filter((e) => e.isHostile);
        for (const e of foes.slice(0, 6)) {
          port.damageEntity(e.id, 6, 'magic');
          port.addEntityEffect(e.id, 'slowness', 80, 2);
        }
        player.playSound('mob.warden.sonic_boom', { pitch: 1.2, volume: 0.4 });
        player.onScreenDisplay.setActionBar(`§d[Lira Musurgia] Dissonância (${foes.length})`);
      } else {
        if (!trySpendMana(arcane, 10, config, player)) return true;
        port.healPlayer(6);
        player.addEffect('speed', 160, { amplifier: 0, showParticles: false });
        player.playSound('note.harp', { pitch: 1.2, volume: 0.7 });
        player.onScreenDisplay.setActionBar('§e[Lira Musurgia] Acorde restaurador (+Cura/Pressa)');
      }
      return true;
    }

    case ITEM_IDS_V31.philosopherPickaxe: {
      if (!trySpendMana(arcane, 8, config, player)) return true;
      const bx = Math.floor(origin.x);
      const by = Math.floor(origin.y);
      const bz = Math.floor(origin.z);
      const found: string[] = [];
      for (let dx = -4; dx <= 4 && found.length < 4; dx += 1) {
        for (let dy = -3; dy <= 3 && found.length < 4; dy += 1) {
          for (let dz = -4; dz <= 4 && found.length < 4; dz += 1) {
            const b = player.dimension.getBlock({ x: bx + dx, y: by + dy, z: bz + dz });
            if (b && VALUABLE_ORE_IDS.has(b.typeId) && !isProtectedBlock(b.typeId)) {
              found.push(b.typeId.replace('minecraft:', '').replace('deepslate_', ''));
            }
          }
        }
      }
      player.playSound('block.amethyst_block.chime', { pitch: 1.15, volume: 0.6 });
      player.onScreenDisplay.setActionBar(
        found.length > 0
          ? `§b[Sonar Mineral] §f${found.join(', ')}`
          : '§7[Sonar Mineral] Nenhum veio próximo',
      );
      return true;
    }

    case ITEM_IDS_V31.sylvanHatchet: {
      if (!trySpendMana(arcane, 6, config, player)) return true;
      const hit = port.raycastBlock(6);
      if (hit?.typeId.endsWith('_sapling')) {
        port.spawnParticle(
          'ars_magna:botanical_spiral',
          { x: hit.location.x + 0.5, y: hit.location.y + 0.5, z: hit.location.z + 0.5 },
          buildParticleVariables(
            {
              glyphCellIndex: 3,
              primaryRgb: { r: 0.25, g: 0.9, b: 0.45 },
              secondaryRgb: { r: 0.95, g: 0.85, b: 0.35 },
              radius: 3,
              particleSpinDeg: 75,
              particleArms: 6,
              range: 6,
              particleHeight: 2.5,
            },
            dir,
          ),
        );
      }
      player.playSound('item.bone_meal.use', { pitch: 1.1, volume: 0.65 });
      player.onScreenDisplay.setActionBar('§a[Machado Silvestre] Quebre uma tora para corte BFS!');
      return true;
    }

    case ITEM_IDS_V31.chronosPocketwatch: {
      if (player.isSneaking) {
        markChronosAnchorNow(player, port);
        return true;
      }

      const anchor = readChronosAnchor(player);
      if (anchor) {
        if (!trySpendMana(arcane, 15, config, player)) return true;
        const pVars = buildParticleVariables(
          {
            glyphCellIndex: 2,
            primaryRgb: { r: 0.45, g: 0.9, b: 1 },
            secondaryRgb: { r: 1, g: 0.85, b: 0.25 },
            radius: 2.2,
            particleSpinDeg: 110,
            particleArms: 6,
            range: 4,
            particleHeight: 2.0,
          },
          dir,
        );
        port.spawnParticle('ars_magna:planetary_orrery', origin, pVars);
        try {
          const targetDim = world.getDimension(anchor.dimId);
          player.teleport(
            { x: anchor.x, y: anchor.y + 0.15, z: anchor.z },
            { dimension: targetDim },
          );
          targetDim.spawnParticle(
            'ars_magna:planetary_orrery',
            {
              x: anchor.x,
              y: anchor.y + 0.5,
              z: anchor.z,
            },
            toMolangVariableMap(pVars),
          );
        } catch (err) {
          if (config.manaMode !== 'infinitus') {
            arcane.focus = Number((arcane.focus + 15).toFixed(2));
          }
          console.warn('[ArsMagna:chronos] Teleport failed:', err);
          player.onScreenDisplay.setActionBar('§c[Relógio Chronos] Falha ao retornar à âncora.');
          return true;
        }
        player.playSound('mob.endermen.portal', { pitch: 1.3, volume: 0.65 });
        player.onScreenDisplay.setActionBar('§b[Relógio Chronos] Retorno temporal executado!');
        return true;
      }

      // No anchor marked yet: show clear 2-button modal
      const form = new ActionFormData()
        .title('§6Relógio de Bolso Chronos')
        .body(
          '§7Nenhuma âncora temporal marcada.\n\n§eDica: §fUse §eShift+Usar §fa qualquer momento para marcar uma nova âncora e §eUsar §fsem agachar para voltar.',
        )
        .button('§eMarcar Âncora Temporal Aqui')
        .button('§6Avançar Hora Elementar (+6000 ticks)\n§7Custo: 20 Mana');

      void form
        .show(player)
        .then((res) => {
          if (res.canceled || !player.isValid) return;
          if (res.selection === 0) {
            markChronosAnchorNow(player, port);
          } else if (res.selection === 1) {
            if (!trySpendMana(arcane, 20, config, player)) return;
            port.shiftTimeOfDay(6000);
            const h = getElementalHour(world.getTimeOfDay());
            player.playSound('block.bell.hit', { pitch: 1.0, volume: 0.7 });
            player.onScreenDisplay.setActionBar(
              `§6[Relógio Chronos] Hora avançada: §e${h.element} (${h.windowLabelPt})`,
            );
          }
        })
        .catch((err) => {
          console.warn('[ArsMagna:chronos] Form error:', err);
        });
      return true;
    }

    case ITEM_IDS_V31.transmutationChalice: {
      if (player.isSneaking) {
        const off = port.getOffhandItem();
        const targetId = off ? CHALICE_TRANSMUTATION_MAP[off.typeId] : undefined;
        if (!off || !targetId) {
          player.onScreenDisplay.setActionBar('§7[Cálice] Coloque item transmutável na mão sec.');
          return true;
        }
        const isNoble = CHALICE_NOBLE_INPUTS.has(off.typeId);
        const nobleReadyAt = arcane.cooldowns.get(CHALICE_NOBLE_COOLDOWN) ?? 0;
        if (isNoble && nowTick < nobleReadyAt) {
          player.onScreenDisplay.setActionBar(
            `§e[Cálice] Recarga nobre: ${((nobleReadyAt - nowTick) / 20).toFixed(1)}s`,
          );
          return true;
        }
        const cost = isNoble ? CHALICE_NOBLE_MANA_COST : CHALICE_COMMON_MANA_COST;
        const focusBefore = arcane.focus;
        if (!trySpendMana(arcane, cost, config, player)) return true;
        if (!port.consumeOffhandItem(1)) {
          arcane.focus = focusBefore;
          return true;
        }
        if (isNoble) {
          arcane.cooldowns.set(CHALICE_NOBLE_COOLDOWN, nowTick + CHALICE_NOBLE_COOLDOWN_TICKS);
        }
        const inv = player.getComponent(EntityComponentTypes.Inventory)?.container;
        const remainder = inv?.addItem(new ItemStack(targetId, 1));
        if (remainder) player.dimension.spawnItem(remainder, origin);
        player.playSound('block.enchanting_table.use', { pitch: 1.25, volume: 0.65 });
        player.onScreenDisplay.setActionBar(
          `§d[Cálice] Transmutado em §f${targetId.replace('minecraft:', '')}`,
        );
        return true;
      }

      const readyAt = arcane.cooldowns.get(CHALICE_ELIXIR_COOLDOWN) ?? 0;
      if (nowTick < readyAt) {
        player.onScreenDisplay.setActionBar(
          `§e[Cálice] Recarga: ${((readyAt - nowTick) / 20).toFixed(1)}s`,
        );
        return true;
      }
      arcane.cooldowns.set(CHALICE_ELIXIR_COOLDOWN, nowTick + 300);
      arcane.focus = Math.min(maxMana, Number((arcane.focus + 40).toFixed(2)));
      port.restorePlayerHunger(4);
      port.clearNegativePlayerEffects();
      player.playSound('random.drink', { pitch: 1.05, volume: 0.7 });
      player.onScreenDisplay.setActionBar('§b[Cálice] Elixir: +40 Mana, +Fome, Purificado!');
      return true;
    }

    default:
      return false;
  }
}

export function clearArcaneGearPlayerState(playerId: string): void {
  bladeComboCount.delete(playerId);
}
