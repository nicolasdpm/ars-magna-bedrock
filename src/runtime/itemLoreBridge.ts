import {
  EntityComponentTypes,
  EquipmentSlot,
  type ItemStack,
  type Player,
} from '@minecraft/server';
import { CONSECRATED_CLOAK_PROP, ITEM_IDS_V31 } from '../domain/arcaneGearCanon.js';
import { ITEM_LORE_CATALOG } from '../domain/itemLoreCatalog.js';

const ARMOR_SLOTS: readonly EquipmentSlot[] = [
  EquipmentSlot.Head,
  EquipmentSlot.Chest,
  EquipmentSlot.Legs,
  EquipmentSlot.Feet,
];

function loreMatches(current: readonly string[], target: readonly string[]): boolean {
  if (current.length !== target.length) return false;
  for (let i = 0; i < current.length; i += 1) {
    if (current[i] !== target[i]) return false;
  }
  return true;
}

/**
 * Applies canonical Ars Magna lore to an ItemStack if missing or outdated.
 * Returns true if the ItemStack was mutated and must be written back to its slot.
 */
export function ensureItemLore(item: ItemStack | undefined): boolean {
  if (!item) return false;
  let canonical = ITEM_LORE_CATALOG[item.typeId];
  if (!canonical && item.typeId === 'minecraft:elytra') {
    try {
      if (item.getDynamicProperty(CONSECRATED_CLOAK_PROP) === true) {
        canonical = ITEM_LORE_CATALOG[ITEM_IDS_V31.levitationCloak];
      }
    } catch (err) {
      console.warn('[ArsMagna:lore] Failed to inspect elytra property:', err);
    }
  }
  if (!canonical) return false;
  try {
    const existing = item.getLore();
    if (loreMatches(existing, canonical)) return false;
    item.setLore([...canonical]);
    return true;
  } catch (err) {
    console.warn(`[ArsMagna:lore] Failed to apply lore to ${item.typeId}:`, err);
    return false;
  }
}

/**
 * Synchronizes lore on all Ars Magna items already in a player's main inventory
 * and armor slots. Only writes back slots that actually changed.
 */
export function syncPlayerInventoryLore(player: Player): void {
  if (!player.isValid) return;

  try {
    const inv = player.getComponent(EntityComponentTypes.Inventory)?.container;
    if (inv) {
      for (let slot = 0; slot < inv.size; slot += 1) {
        const item = inv.getItem(slot);
        if (item && ensureItemLore(item)) {
          inv.setItem(slot, item);
        }
      }
    }
  } catch (err) {
    console.warn('[ArsMagna:lore] Failed to sync main inventory lore:', err);
  }

  try {
    const equip = player.getComponent(EntityComponentTypes.Equippable);
    if (equip) {
      for (const slot of ARMOR_SLOTS) {
        const item = equip.getEquipment(slot);
        if (item && ensureItemLore(item)) {
          equip.setEquipment(slot, item);
        }
      }
    }
  } catch (err) {
    console.warn('[ArsMagna:lore] Failed to sync armor slot lore:', err);
  }
}
