const fs = require('fs'),
  es = require('esbuild'),
  ts = require('typescript');
process.chdir(__dirname);
const ports = ['worldTables', 'arcana/arcanaPort']
  .flatMap((f) =>
    [...fs.readFileSync('../src/runtime/' + f + '.ts', 'utf8').matchAll(/^ {2}(\w+)\??\(/gm)].map(
      (m) => m[1],
    ),
  )
  .filter((n) => !['getPlayerId', 'getCurrentTick', 'defer', 'enqueueBlockWork'].includes(n));
const test = process.argv.includes('--test');
const src = test
  ? fs.readFileSync('check.ts', 'utf8')
  : fs.readFileSync('bridge.ts', 'utf8').replace('__PORT__', ports.join(' '));
const pack = es.buildSync({
  stdin: { contents: src, loader: 'ts', resolveDir: process.cwd() },
  bundle: true,
  write: false,
  format: 'iife',
  globalName: 'Magna',
  target: 'es2020',
}).outputFiles[0].text;
const js = ts.transpileModule(pack, {
  compilerOptions: { target: ts.ScriptTarget.ES5, downlevelIteration: true, removeComments: true },
}).outputText;
if (test) {
  fs.mkdirSync('build', { recursive: true });
  fs.writeFileSync('build/check.js', js);
  process.exit(0);
}
const dir = 'build/generated/arcana/';
fs.rmSync(dir, { recursive: true, force: true });
fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(dir + 'magna.js', js);
const ctx = {};
require('vm').runInNewContext(js, ctx);
fs.writeFileSync(dir + 'codex.json', ctx.Magna.catalog());
function write(file, data) {
  fs.mkdirSync(require('node:path').dirname(dir + file), { recursive: true });
  fs.writeFileSync(dir + file, JSON.stringify(data, null, 2));
}
for (const file of fs.readdirSync('../BP/recipes').filter((x) => x.endsWith('.json'))) {
  const recipe = JSON.parse(fs.readFileSync('../BP/recipes/' + file, 'utf8'))[
    'minecraft:recipe_shaped'
  ];
  if (!recipe) throw Error('Unrecognized recipe ' + file);
  const { pattern, key, result } = recipe;
  const name = file.slice(0, -5);
  write('data/ars_magna/recipe/' + file, {
    type: 'minecraft:crafting_shaped',
    pattern,
    key,
    result: { id: result.item, count: result.count },
  });
  const ingredient = recipe.unlock[0].item;
  write('data/ars_magna/advancement/recipes/' + file, {
    parent: 'minecraft:recipes/root',
    criteria: {
      ingredient: {
        trigger: 'minecraft:inventory_changed',
        conditions: { items: [{ items: ingredient }] },
      },
    },
    rewards: { recipes: ['ars_magna:' + name] },
  });
  const parent = /wand|axe|hatchet|blade|halberd|warhammer/.test(name) ? 'handheld' : 'generated';
  write('assets/ars_magna/models/item/' + file, {
    parent: 'minecraft:item/' + parent,
    textures: { layer0: 'ars_magna:item/' + name },
  });
}
require('node:child_process').execFileSync(
  'java',
  ['-Djava.awt.headless=true', 'tools/Icons.java'],
  { stdio: 'inherit' },
);
