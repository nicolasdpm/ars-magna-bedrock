import type { PlayerHudPrefs } from '../domain/types.js';
import type { WorldActionPort } from './worldTables.js';

export const HUD_SEGMENTS = 36;
export const HUD_PREFIX_MANA = 'ars_m:';
export const HUD_MANA_SHOW = 'ars_m:SHOW';
export const HUD_MANA_HIDE = 'ars_m:HIDE';
export const HUD_PREFIX_LENS = 'ars_l:';
export const HUD_LENS_SHOW = 'ars_l:SHOW';
export const HUD_LENS_HIDE = 'ars_l:HIDE';
export const HUD_REFRESH_INTERVAL_TICKS = 40000;

/**
 * Formats a 36-segment Mana token string using unique tokens '~01'..'~36'
 * strictly on the dedicated '#hud_title_text_string' channel ('ars_m:').
 * Even at 0 mana, 'ars_m:SHOW' keeps the bezel visible with zero flicker.
 */
export function formatManaTokens(current: number, max: number, visible = true): string {
  if (!visible) return HUD_MANA_HIDE;
  const safeMax = Math.max(1, max);
  const ratio = Math.max(0, Math.min(1, current / safeMax));
  const filled = Math.round(ratio * HUD_SEGMENTS);
  let tokens = '';
  for (let i = 1; i <= HUD_SEGMENTS; i += 1) {
    if (i <= filled) {
      tokens += `~${i < 10 ? `0${i}` : `${i}`}`;
    }
  }
  return `${HUD_MANA_SHOW}${tokens}`;
}

function truncatePreservingSection(text: string, maxLen: number): string {
  const sliced = text.slice(0, maxLen);
  return sliced.endsWith('§') ? sliced.slice(0, -1) : sliced;
}

/**
 * Formats a single unified Lens card payload for the dedicated
 * '#hud_subtitle_text_string' channel ('ars_l:'), eliminating title/body duplication.
 */
export function formatLensPayload(title: string, body: string): string {
  const cleanTitle = truncatePreservingSection(title.trim(), 64);
  const cleanBody = truncatePreservingSection(body.trim(), 240);
  if (!cleanTitle && !cleanBody) return HUD_LENS_HIDE;
  if (!cleanBody) return `${HUD_LENS_SHOW}§e§l${cleanTitle}`;
  return `${HUD_LENS_SHOW}§e§l${cleanTitle}\n§r§f${cleanBody}`;
}

/**
 * Atomic dual-channel HUD state manager:
 * - '#hud_title_text_string'    <- exclusively Mana bar ('ars_m:')
 * - '#hud_subtitle_text_string' <- exclusively Epistemic Lens card ('ars_l:')
 * Updates both atomically via one setTitle(title, subtitle) call with long stayDuration.
 */
export class PlayerHudQueue {
  private desiredMana = HUD_MANA_HIDE;
  private desiredLens = HUD_LENS_HIDE;
  private lastSentMana: string | null = null;
  private lastSentLens: string | null = null;
  private lastDispatchTick = -HUD_REFRESH_INTERVAL_TICKS;
  private lensClearAtTick = -1;
  private lensPinnedUntilTick = -1;
  private forceClearFlush = false;

  enqueueMana(current: number, max: number, visible: boolean): void {
    this.desiredMana = formatManaTokens(current, max, visible);
  }

  enqueueLensCard(
    title: string,
    body: string,
    currentTick: number,
    ttlTicks = 120,
    pinned = false,
  ): void {
    const safeTtl = Math.max(20, ttlTicks);
    this.desiredLens = formatLensPayload(title, body);
    this.lensClearAtTick = currentTick + safeTtl;
    if (pinned) {
      this.lensPinnedUntilTick = currentTick + safeTtl;
    }
  }

  clearLensCard(force = false, currentTick = 0): void {
    if (!force && this.lensPinnedUntilTick > 0 && currentTick < this.lensPinnedUntilTick) {
      return;
    }
    this.desiredLens = HUD_LENS_HIDE;
    this.lensClearAtTick = -1;
    this.lensPinnedUntilTick = -1;
  }

  queueClearAll(): void {
    this.forceClearFlush = true;
    this.desiredMana = HUD_MANA_HIDE;
    this.desiredLens = HUD_LENS_HIDE;
    this.lensClearAtTick = -1;
    this.lensPinnedUntilTick = -1;
  }

  hasPending(): boolean {
    return (
      this.forceClearFlush ||
      this.desiredMana !== this.lastSentMana ||
      this.desiredLens !== this.lastSentLens
    );
  }

  tick(
    currentTick: number,
    prefs: PlayerHudPrefs,
    port: WorldActionPort,
    manaSummaryForFallback?: string,
  ): void {
    if (this.lensClearAtTick > 0 && currentTick >= this.lensClearAtTick) {
      this.clearLensCard(true, currentTick);
    }

    if (prefs.hudStyle === 'actionbar_fallback' && !this.forceClearFlush) {
      if (manaSummaryForFallback) {
        port.setActionBar(manaSummaryForFallback);
      }
      return;
    }

    const changed =
      this.desiredMana !== this.lastSentMana || this.desiredLens !== this.lastSentLens;
    const needsRefresh = currentTick - this.lastDispatchTick >= HUD_REFRESH_INTERVAL_TICKS;

    if (!this.forceClearFlush && !changed && !needsRefresh) {
      return;
    }

    port.setTitle(this.desiredMana, this.desiredLens);
    this.lastSentMana = this.desiredMana;
    this.lastSentLens = this.desiredLens;
    this.lastDispatchTick = currentTick;
    this.forceClearFlush = false;
  }
}

export function shouldShowManaBar(
  visibility: PlayerHudPrefs['manaBarVisibility'],
  holdingArtifact: boolean,
  currentMana: number,
  maxMana: number,
): boolean {
  switch (visibility) {
    case 'hidden':
      return false;
    case 'always':
      return true;
    case 'artifact_only':
      return holdingArtifact;
    case 'smart':
      return holdingArtifact || currentMana < maxMana - 0.5;
  }
}
