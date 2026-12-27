import type { BedrockSpellSpec, PlayerHudPrefs, WorldConfig } from '../domain/types.js';
import type { GrimoireState } from '../persistence/grimoireStorage.js';

export interface UiSessionContext {
  readonly grimoire: GrimoireState;
  readonly currentFocus: number;
  readonly maxMana: number;
  readonly worldConfig: WorldConfig;
  readonly hudPrefs: PlayerHudPrefs;
  readonly isOperator: boolean;
  readonly onCastSpell: (spell: BedrockSpellSpec) => void;
  readonly onEquipSpell: (spell: BedrockSpellSpec) => void;
  readonly onToggleFavorite: (spell: BedrockSpellSpec) => boolean;
  readonly onAssignQuickSlot: (slotIndex: number, spellId: string | null) => void;
  readonly onTeleportAnchor: () => void;
  readonly onSaveWorldConfig: (config: WorldConfig) => void;
  readonly onSaveHudPrefs: (prefs: PlayerHudPrefs) => void;
}
