import type { BedrockSpellSpec } from '../domain/types.js';
import type { GrimoireState } from '../persistence/grimoireStorage.js';

export interface UiSessionContext {
  readonly grimoire: GrimoireState;
  readonly currentFocus: number;
  readonly onCastSpell: (spell: BedrockSpellSpec) => void;
  readonly onEquipSpell: (spell: BedrockSpellSpec) => void;
  readonly onToggleFavorite: (spell: BedrockSpellSpec) => boolean;
  readonly onAssignQuickSlot: (slotIndex: number, spellId: string | null) => void;
  readonly onTeleportAnchor: () => void;
}
