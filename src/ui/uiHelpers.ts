import type { Player } from '@minecraft/server';
import {
  type ActionFormData,
  type ActionFormResponse,
  FormCancelationReason,
  type ModalFormData,
  type ModalFormResponse,
} from '@minecraft/server-ui';
import { LULL_ALPHABET } from '../domain/lullianCanon.js';
import {
  type BedrockSpellSpec,
  type KircherReadingMode,
  LULL_LETTERS,
  type LullLetter,
} from '../domain/types.js';
import { getDefaultSpell, getSpellById } from '../engine/combinatorialEngine.js';
import type { UiSessionContext } from './uiCallbacks.js';

export const UI_ICONS = {
  astrolabe: 'textures/items/lullian_astrolabe',
  codex: 'textures/items/kircher_codex',
  wand: 'textures/items/focus_wand',
  lens: 'textures/items/epistemic_lens',
  crystal: 'textures/items/quintessence_crystal',
  regula: 'textures/items/regula_artis',
} as const;

export const READING_MODE_OPTIONS: readonly {
  readonly value: KircherReadingMode;
  readonly label: string;
}[] = [
  { value: 'perpendiculariter', label: 'Perpendicular (perpendiculariter)' },
  { value: 'transversim', label: 'Transversal (transversim)' },
  { value: 'diagonios', label: 'Diagonal (diagonios)' },
];

export const PRINCIPLE_DROPDOWN_ITEMS: readonly string[] = LULL_ALPHABET.map(
  (entry) => `${entry.letter} — ${entry.principlePt} (${entry.principleLatin})`,
);

export function notifyPlayer(player: Player, message: string): void {
  if (player.isValid) {
    player.sendMessage(message);
  }
}

export function formatErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export async function showActionForm(
  player: Player,
  form: ActionFormData,
  contextLabel: string,
): Promise<ActionFormResponse | null> {
  try {
    const response = await form.show(player);
    if (response.canceled) {
      if (response.cancelationReason === FormCancelationReason.UserBusy) {
        return null;
      }
      return null;
    }
    return response;
  } catch (error: unknown) {
    console.warn(`[ArsMagna UI] Falha ao exibir ${contextLabel}: ${formatErrorMessage(error)}`);
    notifyPlayer(player, `§cNão foi possível abrir ${contextLabel}. Tente novamente.`);
    return null;
  }
}

export async function showModalForm(
  player: Player,
  form: ModalFormData,
  contextLabel: string,
): Promise<ModalFormResponse | null> {
  try {
    const response = await form.show(player);
    if (response.canceled) {
      if (response.cancelationReason === FormCancelationReason.UserBusy) {
        return null;
      }
      return null;
    }
    return response;
  } catch (error: unknown) {
    console.warn(`[ArsMagna UI] Falha ao exibir ${contextLabel}: ${formatErrorMessage(error)}`);
    notifyPlayer(player, `§cNão foi possível abrir ${contextLabel}. Tente novamente.`);
    return null;
  }
}

export function formatFigureCategory(spell: BedrockSpellSpec): string {
  if (spell.figure === 'A') return 'Figura A (Dignidade Primordial)';
  if (spell.figure === 'T') return 'Figura T (Princípio Relativo)';
  if (spell.figure === 'III') {
    return spell.polarity === 'reverse'
      ? 'Figura III (Câmara Binária · Inversa)'
      : 'Figura III (Câmara Binária · Direta)';
  }
  const resonanceLabel =
    spell.resonance === 'triplicatio'
      ? 'Triplicatio'
      : spell.resonance === 'duplicatio'
        ? 'Duplicatio'
        : 'Simplex';
  return `Figura IV / Ábaco (${resonanceLabel})`;
}

export function formatReadingModeLabel(mode: KircherReadingMode): string {
  const match = READING_MODE_OPTIONS.find((item) => item.value === mode);
  return match?.label ?? 'Perpendicular (perpendiculariter)';
}

export function readDropdownIndex(
  value: boolean | number | string | undefined,
  max: number,
): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value >= max) {
    return 0;
  }
  return value;
}

export function getLetterAt(index: number): LullLetter {
  return LULL_LETTERS[index] ?? 'B';
}

export function getActiveSpell(ctx: UiSessionContext): BedrockSpellSpec {
  return getSpellById(ctx.grimoire.activeSpellId) ?? getDefaultSpell();
}
