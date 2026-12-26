import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const confirmed = process.argv.includes('--confirm-mojang');
if (!confirmed) {
  process.stdout.write(
    `${[
      '[deploy_local] BLOQUEADO (modo opt-in).',
      'Este script não escreve automaticamente na pasta com.mojang do sistema.',
      'Para instalar localmente após revisar o pacote, execute:',
      '  node tools/deploy_local.mjs --confirm-mojang',
    ].join('\n')}\n`,
  );
  process.exit(0);
}

const root = path.resolve(import.meta.dirname, '..');
const bpSrc = path.join(root, 'BP');
const rpSrc = path.join(root, 'RP');

const localAppData = process.env.LOCALAPPDATA ?? path.join(os.homedir(), 'AppData', 'Local');
const mojangBase = path.join(
  localAppData,
  'Packages',
  'Microsoft.MinecraftUWP_8wekyb3d8bbwe',
  'LocalState',
  'games',
  'com.mojang',
);

if (!fs.existsSync(mojangBase)) {
  process.stderr.write(`[deploy_local] Pasta com.mojang não encontrada em: ${mojangBase}\n`);
  process.exit(1);
}

const bpDst = path.join(mojangBase, 'development_behavior_packs', 'ArsMagna_BP');
const rpDst = path.join(mojangBase, 'development_resource_packs', 'ArsMagna_RP');

fs.rmSync(bpDst, { recursive: true, force: true });
fs.rmSync(rpDst, { recursive: true, force: true });
fs.cpSync(bpSrc, bpDst, { recursive: true });
fs.cpSync(rpSrc, rpDst, { recursive: true });

process.stdout.write(`[deploy_local] Copiado com sucesso:\n  ${bpDst}\n  ${rpDst}\n`);
