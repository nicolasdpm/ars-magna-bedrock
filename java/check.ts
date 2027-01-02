import { getAllSpells, getSpellById, invertSpellPolarity } from '../src/engine/combinatorialEngine';
import { SETUPS, simulate } from '../tests/arcanaSim';
import { sceneOf } from '../tests/spellScenes';
export function check() {
  let n = 0;
  const errors: string[] = [];
  const base = SETUPS[0];
  if (!base) throw Error('missing setup');
  for (const s of getAllSpells()) {
    for (const inv of s.figure === 'III' ? [false] : [false, true]) {
      const a = inv ? invertSpellPolarity(s) : s;
      if (getSpellById(a.id)?.id !== a.id) errors.push('id ' + a.id);
      try {
        simulate(
          [s.chamberCode, '', '', '', '', '', 0, 0, s.body],
          inv,
          { ...base, ...(sceneOf(s.chamberCode, inv) || {}) },
          4,
        );
        n++;
      } catch (e) {
        if (errors.length < 20)
          errors.push(s.id + ' ' + e + ' ' + (e instanceof Error ? e.stack?.slice(0, 200) : ''));
      }
    }
  }
  return JSON.stringify({ n, errors });
}
