import { expect, it } from 'vitest';
import type { SpellScript } from '../src/domain/arcana.js';
import { SETUPS, type SimRun, simulate } from './arcanaSim.js';
import { sceneOf } from './spellScenes.js';

/** Did something in the world, or, for the spells that only inform, told or showed something. */
function answered(run: SimRun): boolean {
  if (run.log.some((l) => !l.startsWith('»'))) return true;
  return !run.failed && (run.said.length > 0 || run.shown > 0);
}

/**
 * Runs each spell, as written and inverted, in every simulated situation and in its own scene:
 * none may throw, leave wards behind forever or stay idle everywhere.
 */
export function proveSpells(
  name: string,
  scripts: readonly SpellScript[],
  hasInversion = true,
): void {
  it(`${name}: every spell runs everywhere and acts at least somewhere`, {
    timeout: 120_000,
  }, () => {
    const troubles: string[] = [];
    for (const script of scripts) {
      for (const inverted of hasInversion ? [false, true] : [false]) {
        const label = `${script[0]}${inverted ? '-' : ''}`;
        const own = sceneOf(script[0], inverted);
        let acted = false;
        for (const setup of own ? [own, ...SETUPS] : SETUPS) {
          try {
            acted = answered(simulate(script, inverted, setup)) || acted;
          } catch (err) {
            troubles.push(`${label} [${setup.name}]: ${String(err)}`);
          }
        }
        if (!acted) troubles.push(`${label}: never did anything`);
        // What the text promises happens in the scene made for it, not by accident elsewhere.
        if (own && !answered(simulate(script, inverted, own)))
          troubles.push(`${label}: idle in its own scene`);
      }
    }
    expect(troubles).toEqual([]);
  });
}
