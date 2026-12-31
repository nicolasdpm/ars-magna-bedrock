import { describe, expect, it } from 'vitest';
import { ARBOR_SCIENTIAE_16 } from '../src/domain/arborScientiae.js';
import { ALL_MOLANG_PRESETS_36 } from '../src/domain/spellSchema.js';
import { TOTAL_SPELL_COUNT } from '../src/domain/types.js';
import { getAllSpells } from '../src/engine/combinatorialEngine.js';
import { createPlayerArcaneState } from '../src/engine/focusSystem.js';
import { loadGrimoireState } from '../src/persistence/grimoireStorage.js';
import { executeSpell } from '../src/runtime/spellExecutor.js';
import { isProtectedBlock } from '../src/runtime/worldTables.js';
import { InMemoryPropertyStore, MockWorldPort } from './mockWorldPort.js';

const FORBIDDEN_PATTERNS: readonly RegExp[] = [
  /filtra apenas/i,
  /somente em mobs/i,
  /apenas animais/i,
  /placeholder/i,
  /\bTODO\b/,
  /\bFIXME\b/,
];

describe('Ars Magna v3.0.0 — Permanent Anti-Shortcut Uniqueness Audit (819/819)', () => {
  const all = getAllSpells();

  it('registers exactly 819 spells across Figures A (9), T (9), III (72), and IV (729)', () => {
    expect(TOTAL_SPELL_COUNT).toBe(819);
    expect(all).toHaveLength(819);
    expect(all.filter((s) => s.figure === 'A')).toHaveLength(9);
    expect(all.filter((s) => s.figure === 'T')).toHaveLength(9);
    expect(all.filter((s) => s.figure === 'III')).toHaveLength(72);
    expect(all.filter((s) => s.figure === 'IV')).toHaveLength(729);
  });

  it('guarantees 819/819 unique id, ordinalIndex, chamberCode, ptName, latinName, effect and reason', () => {
    expect(new Set(all.map((s) => s.id)).size).toBe(819);
    expect(new Set(all.map((s) => s.ordinalIndex)).size).toBe(819);
    expect(new Set(all.map((s) => s.chamberCode)).size).toBe(819);
    expect(new Set(all.map((s) => s.ptName)).size).toBe(819);
    expect(new Set(all.map((s) => s.latinName)).size).toBe(819);
    expect(new Set(all.map((s) => s.effectSummary)).size).toBe(819);
    expect(new Set(all.map((s) => s.propositionPt)).size).toBe(819);
    const inversions = all.filter((s) => s.figure !== 'III').map((s) => s.inversePt);
    expect(new Set([...inversions, ...all.map((s) => s.effectSummary)]).size).toBe(819 + 747);
  });

  it('contains zero forbidden shortcut/placeholder strings in any spell text', () => {
    for (const spell of all) {
      const text = [
        spell.ptName,
        spell.latinName,
        spell.propositionPt,
        spell.propositionLatin,
        spell.effectSummary,
        spell.offhandHintPt,
      ].join(' ');
      for (const pattern of FORBIDDEN_PATTERNS) {
        expect(pattern.test(text), `${spell.id} matched ${pattern}`).toBe(false);
      }
    }
  });

  it('covers 16/16 Arbores, 7/7 Parts, 36/36 GPU Molang emitters, and >= 80/100 Formae', () => {
    const arbors = new Set(all.map((s) => s.arborId));
    const parts = new Set(all.map((s) => s.arborPart));
    const presets = new Set(all.map((s) => s.particlePreset));
    const formae = new Set(all.map((s) => s.formaId));

    expect(arbors.size).toBe(ARBOR_SCIENTIAE_16.length);
    expect(arbors.size).toBe(16);
    expect(parts.size).toBe(7);
    expect(presets.size).toBe(ALL_MOLANG_PRESETS_36.length);
    expect(presets.size).toBe(36);
    expect(formae.size).toBeGreaterThanOrEqual(80);
  });

  it('executes all 819/819 spells cleanly in MockWorldPort without protected-block mutations', () => {
    const port = new MockWorldPort();
    port.blocks.set('0,63,0', { typeId: 'minecraft:bedrock', location: { x: 0, y: 63, z: 0 } });
    port.blocks.set('1,64,0', { typeId: 'minecraft:chest', location: { x: 1, y: 64, z: 0 } });
    port.blocks.set('0,64,5', { typeId: 'minecraft:stone', location: { x: 0, y: 64, z: 5 } });

    const store = new InMemoryPropertyStore();
    const grimoire = loadGrimoireState(store);

    for (const spell of all) {
      const state = createPlayerArcaneState();
      const res = executeSpell(spell, state, grimoire, store, port);
      expect(res.castOk, `Spell ${spell.id} failed to cast: ${res.summary}`).toBe(true);
      expect(res.particlesSpawned, `Spell ${spell.id} particle count`).toBeGreaterThanOrEqual(1);
      expect(res.particlesSpawned, `Spell ${spell.id} exceeded GPU burst cap`).toBeLessThanOrEqual(
        2,
      );
      port.currentTick += 200;
    }

    expect(port.getBlock({ x: 0, y: 63, z: 0 })?.typeId).toBe('minecraft:bedrock');
    expect(isProtectedBlock(port.getBlock({ x: 0, y: 63, z: 0 })?.typeId ?? '')).toBe(true);
    expect(port.getBlock({ x: 1, y: 64, z: 0 })?.typeId).toBe('minecraft:chest');
  });
});
