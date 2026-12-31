import { describe, expect, it } from 'vitest';
import { getAllSpells } from '../src/engine/combinatorialEngine.js';

type Profile = { readonly grams: ReadonlyMap<string, number>; readonly size: number };

/**
 * The skeleton of a spell: its code with every number and every word in quotes erased. Two spells
 * that differ only in strength, duration, color, effect or summoned creature have equal skeletons.
 */
function skeleton(body: (...args: never[]) => unknown): Profile {
  const bare = body
    .toString()
    .replace(/"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`(?:[^`\\]|\\.)*`/g, 'S')
    .replace(/\b\d+(?:\.\d+)?\b/g, 'N');
  const tokens = bare.match(/[A-Za-z_]\w*|=>|&&|\|\||[^\s\w]/g) ?? [];
  const grams = new Map<string, number>();
  for (let i = 0; i + 4 <= tokens.length; i += 1) {
    const gram = tokens.slice(i, i + 4).join(' ');
    grams.set(gram, (grams.get(gram) ?? 0) + 1);
  }
  return { grams, size: Math.max(1, tokens.length - 3) };
}

/** 1 = the same skeleton, 0 = nothing in common. */
function likeness(a: Profile, b: Profile): number {
  const [small, large] = a.grams.size <= b.grams.size ? [a, b] : [b, a];
  let shared = 0;
  for (const [gram, n] of small.grams) shared += Math.min(n, large.grams.get(gram) ?? 0);
  return (2 * shared) / (a.size + b.size);
}

describe('No two spells are the same spell with other numbers', () => {
  const spells = getAllSpells().map((s) => ({ id: s.chamberCode, profile: skeleton(s.body) }));

  it('keeps every pair of the 819 far apart once numbers, colors and names are erased', {
    timeout: 60_000,
  }, () => {
    const twins: string[] = [];
    spells.forEach((a, i) => {
      for (const b of spells.slice(i + 1)) {
        const r = likeness(a.profile, b.profile);
        if (r > 0.7) twins.push(`${a.id} ~ ${b.id}: ${r.toFixed(2)}`);
      }
    });
    expect(twins).toEqual([]);
  });

  it('would catch a copy that only changes the numbers and the effect', () => {
    const one = skeleton((c: { fx(a: string, n: number): void }) => c.fx('speed', 30));
    const other = skeleton((c: { fx(a: string, n: number): void }) => c.fx('strength', 60));
    expect(likeness(one, other)).toBe(1);
  });
});
