import type { Player } from '@minecraft/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  type BedrockSpellSpec,
  type KircherReadingMode,
  LULL_LETTERS,
  type LullLetter,
} from '../src/domain/types.js';
import {
  getAllSpells,
  getSpellById,
  invertSpellPolarity,
  isInverted,
  parseSpellCode,
  resolveFigureIV,
  synthesizeBedrockSpell,
} from '../src/engine/combinatorialEngine.js';
import { DEFAULT_HUD_PREFS, DEFAULT_WORLD_CONFIG } from '../src/engine/worldConfig.js';
import {
  assignQuickSlot,
  loadGrimoireState,
  saveActiveSpellId,
} from '../src/persistence/grimoireStorage.js';
import { openAstrolabeMenu } from '../src/ui/astrolabeMenu.js';
import type { UiSessionContext } from '../src/ui/uiCallbacks.js';
import { ActionFormData, ModalFormData } from './fakes/minecraftServerUi.js';
import { InMemoryPropertyStore } from './mockWorldPort.js';

const MODES = ['perpendiculariter', 'transversim', 'diagonios'] as const;
const MODE_CODES: Record<KircherReadingMode, string> = {
  perpendiculariter: 'P',
  transversim: 'T',
  diagonios: 'D',
};
const CHAMBERS = LULL_LETTERS.flatMap((a) =>
  LULL_LETTERS.flatMap((b) =>
    LULL_LETTERS.map((c): [LullLetter, LullLetter, LullLetter] => [a, b, c]),
  ),
);
const REVERSE_CHAMBERS = getAllSpells().filter(
  (s) => s.figure === 'IV' && s.polarity === 'reverse',
);

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Figure IV: 729 chambers in both polarities and all reading modes', () => {
  it('resolves every combination by rings and by typed code, and every id leads back to it', {
    timeout: 15_000,
  }, () => {
    expect(CHAMBERS).toHaveLength(729);
    const ids = new Set<string>();
    for (const letters of CHAMBERS) {
      const code = letters.join('');
      const authored = resolveFigureIV(...letters);
      expect(authored?.chamberCode).toBe(code);
      expect(parseSpellCode(code)).toEqual(authored);
      for (const polarity of ['forward', 'reverse'] as const) {
        for (const readingMode of MODES) {
          const spell = synthesizeBedrockSpell({ figure: 'IV', letters, polarity, readingMode });
          expect(spell).toMatchObject({ chamberCode: code, polarity, readingMode });
          expect(spell.ordinalIndex).toBe(authored?.ordinalIndex);
          expect(getSpellById(spell.id)).toEqual(spell);
          const typed = `iv:${code}:${polarity === 'forward' ? 'F' : 'R'}:${MODE_CODES[readingMode]}`;
          expect(parseSpellCode(typed)).toEqual(spell);

          const inverted = invertSpellPolarity(spell);
          expect(inverted.polarity).not.toBe(polarity);
          expect(isInverted(inverted)).toBe(!isInverted(spell));
          expect(getSpellById(inverted.id)).toEqual(inverted);
          expect(invertSpellPolarity(inverted)).toEqual(spell);
          ids.add(spell.id);
        }
      }
    }
    expect(ids.size).toBe(729 * 2 * 3);
  });

  it('keeps equipped inversions, quick slots and ordinals of the 74 reverse chambers', () => {
    expect(REVERSE_CHAMBERS).toHaveLength(74);
    for (const spell of REVERSE_CHAMBERS) {
      const inverted = invertSpellPolarity(spell);
      expect(inverted.ptName).toBe(`${spell.ptName} (Direta)`);
      expect(inverted.id).toBe(`IV:${spell.chamberCode}:F`);
      // What earlier versions saved keeps meaning the same spell.
      expect(getSpellById(`IV:${spell.chamberCode}`)).toBe(spell);
      const store = new InMemoryPropertyStore();
      saveActiveSpellId(store, inverted.id);
      expect(assignQuickSlot(store, loadGrimoireState(store), 0, spell.id)).toBe(true);
      const loaded = loadGrimoireState(store);
      expect(getSpellById(loaded.activeSpellId)).toEqual(inverted);
      expect(getSpellById(loaded.quickSlots[0] ?? '')).toBe(spell);
      expect(inverted.ordinalIndex).toBe(spell.ordinalIndex);
    }
  });
});

describe('Rings screen', () => {
  /** Opens the rings with `active` equipped, submits them, and returns what the player sees. */
  async function turnRings(active: BedrockSpellSpec, letters: string, invert?: boolean) {
    const store = new InMemoryPropertyStore();
    const grimoire = loadGrimoireState(store);
    grimoire.activeSpellId = active.id;
    const player = {
      isValid: true,
      sendMessage: () => undefined,
      playSound: () => undefined,
      onScreenDisplay: { setActionBar: () => undefined },
    } as unknown as Player;
    const cast: BedrockSpellSpec[] = [];
    const ctx = {
      grimoire,
      hudPrefs: DEFAULT_HUD_PREFS,
      worldConfig: DEFAULT_WORLD_CONFIG,
      onCastSpell: (spell: BedrockSpellSpec) => cast.push(spell),
    } as unknown as UiSessionContext;

    let toggleDefault: boolean | undefined;
    vi.spyOn(ModalFormData.prototype, 'toggle').mockImplementation(function (
      this: ModalFormData,
      _label,
      options,
    ) {
      toggleDefault = options?.defaultValue;
      return this;
    });
    vi.spyOn(ActionFormData.prototype, 'show').mockResolvedValue({ canceled: false, selection: 0 });
    vi.spyOn(ModalFormData.prototype, 'show').mockImplementation(async () => ({
      canceled: false,
      formValues: [
        ...[...letters].map((l) => LULL_LETTERS.indexOf(l as LullLetter)),
        invert ?? toggleDefault ?? false,
        MODES.indexOf(active.readingMode),
      ],
    }));
    // First button of the astrolabe opens the rings; first button of the preview casts.
    await openAstrolabeMenu(player, ctx);
    return { toggleDefault, spell: cast[0] };
  }

  it('gives the authored chamber with the switch off and its opposite with it on', async () => {
    const start = getSpellById('IV:BCE');
    if (!start) throw new Error('Missing IV:BCE');
    for (const code of ['CBD', 'KFK', 'BCD']) {
      const authored = parseSpellCode(code);
      const off = await turnRings(start, code, false);
      expect(off.spell?.polarity).toBe(authored?.polarity);
      const on = await turnRings(start, code, true);
      expect(on.spell?.polarity).not.toBe(authored?.polarity);
    }
  });

  it('opens with the switch matching the equipped spell, so submitting unchanged keeps it', async () => {
    for (const code of ['CBD', 'KFK', 'BCD']) {
      const authored = parseSpellCode(code);
      if (!authored) throw new Error(`Missing ${code}`);
      for (const active of [authored, invertSpellPolarity(authored)]) {
        const { toggleDefault, spell } = await turnRings(active, code);
        expect(toggleDefault).toBe(active !== authored);
        expect(spell?.id).toBe(active.id);
      }
    }
  });
});
