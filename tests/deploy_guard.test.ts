import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = path.resolve(import.meta.dirname, '..');
const DEPLOY_SCRIPT = path.join(ROOT, 'tools', 'deploy_local.mjs');

describe('Opt-In Local Deploy Guard', () => {
  it('blocks tools/deploy_local.mjs unless --confirm-mojang is explicitly passed', () => {
    const res = spawnSync(process.execPath, [DEPLOY_SCRIPT], {
      cwd: ROOT,
      encoding: 'utf8',
      timeout: 10000,
      shell: false,
    });
    expect(res.status).toBe(0);
    expect(res.stdout).toContain('BLOQUEADO (modo opt-in)');
  });
});
