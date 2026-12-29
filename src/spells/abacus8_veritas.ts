import {
  type Being,
  type BlockGroup,
  bare,
  cell,
  dist,
  mid,
  plus,
  precious,
  ring,
  SIDES,
  type SpellScript,
  sameCell,
  share,
  square,
  up,
  type Vec,
} from '../domain/arcana.js';

const HARMFUL = /poison|wither|slowness|weakness|blind|dark|fatigue|hunger|nausea|levit/;
const CROPS = /^minecraft:(wheat|carrots|potatoes|beetroot|nether_wart)$/;
const HANDMADE = [
  'oak_planks',
  'spruce_planks',
  'birch_planks',
  'dark_oak_planks',
  'oak_fence',
  'rail',
  'torch',
  'lantern',
  'bookshelf',
  'stone_bricks',
  'brick_block',
  'glass',
  'chest',
  'cobblestone',
  'mossy_cobblestone',
  'ladder',
  'crafting_table',
  'furnace',
  'hay_block',
].map((t) => `minecraft:${t}`);

/** Points of light that draw the edges of what is measured. */
const flat = (v: Vec): Vec => {
  const n = Math.max(0.01, Math.hypot(v.x, v.z));
  return { x: v.x / n, y: 0, z: v.z / n };
};
/** East is where the sun is born; +1 looking at it, -1 looking away. */
const eastward = (look: Vec): number => flat(look).x;

/**
 * Abacus 8, Veritas (I··): to reveal, to mirror, to unmask, to give a thing back its form.
 * Middle letter: by which logic. Last letter: whom or what.
 */
export const ABACUS_8: readonly SpellScript[] = [
  // ── IB·: truth by Difference ──────────────────────────────────────────────
  [
    'IBB',
    'Fogo do Carmelo',
    'Ignis Carmeli',
    'Faça o impossível primeiro: o ponto mirado precisa estar encharcado (água a até 2 blocos, ou chuva). Então o fogo do céu cai ali, fere 22 a até 4 blocos e consome até a água. No seco, não vem.',
    'Elias mandou derramar água sobre o altar, para que se soubesse quem é Deus e quem é ídolo.',
    'A prece pela chuva: ajoelhe-se (agachar) sete vezes em 60 s, e na sétima o céu se fecha e chove.',
    22,
    20,
    (c) => {
      if (c.inv) {
        let n = 0;
        return c.when(
          'sneak',
          60,
          () => {
            n += 1;
            c.say(n < 7 ? `${n}ª vez: ainda nada no céu.` : 'Uma nuvem pequena sobe do mar.');
            if (n === 7) c.weather('Rain');
          },
          7,
        );
      }
      const pools = c.find('water', 2, c.spot, 30);
      const rain = c.sky !== 'Clear' && c.skylight(c.top) > 13;
      if (pools.length === 0 && !rain) return c.fail('O altar está seco: falta a água.');
      c.beam('flame', up(c.top, 16), c.top);
      c.sound('ambient.weather.thunder');
      c.after(1, () => {
        c.circle('flame', c.top, 3);
        for (const e of c.foes(4, c.top)) {
          c.hurt(e, 22, 'fire');
          c.burn(e, 5);
        }
        for (const p of pools) c.wipe(p);
      });
      return undefined;
    },
  ],
  [
    'IBC',
    'Ponte Geométrica',
    'Pons Geometriae',
    'Constrói para sempre, com os seus pedregulhos, uma ponte em arco perfeito de você ao ponto mirado, de até 24 blocos, com um degrau a cada bloco de subida.',
    'Entre duas margens diferentes, a geometria acha a linha que serve às duas.',
    'Desmonta a ponte: o pedregulho em linha entre você e o ponto mirado volta à mochila.',
    16,
    10,
    (c) => {
      const a = up(cell(c.at), -1);
      const b = cell(c.spot);
      const n = Math.round(Math.hypot(b.x - a.x, b.z - a.z));
      if (n < 4 || n > 24) return c.fail('Mire a outra margem, entre 4 e 24 blocos.');
      let laid = 0;
      for (let i = 1; i < n; i += 1) {
        const t = i / n;
        const p = cell(plus(mid(a, b, t), 0.5, Math.sin(Math.PI * t) * Math.min(4, n / 6), 0.5));
        if (c.inv) {
          for (const h of [0, 1, -1]) {
            if (c.type(up(p, h)).endsWith(':cobblestone') && c.wipe(up(p, h))) {
              c.give('cobblestone');
              laid += 1;
            }
          }
          continue;
        }
        if (!c.free(p) && !c.is(p, 'water') && !c.is(p, 'lava')) continue;
        if (!c.take('cobblestone')) break;
        if (c.turn(p, 'cobblestone')) laid += 1;
        else c.give('cobblestone');
      }
      if (laid === 0) return c.fail(c.inv ? 'Não há ponte ali.' : 'Falta pedregulho ou falta vão.');
      return c.say(`${laid} de ${n - 1} pedras.`);
    },
  ],
  [
    'IBD',
    'Toda Luz é Sol',
    'Omne Lumen Sol',
    'Por 40 s, a luz de tochas e lanternas vale como a do dia: os mortos-vivos a até 20 blocos que estiverem num lugar claro (luz 10 ou mais) ardem, 3 a cada 2 s.',
    'A verdade distingue a luz da treva, e pouco lhe importa de que lâmpada ela vem.',
    'É a sombra que os denuncia: os inimigos em lugar escuro (luz 4 ou menos) ficam lentos e fracos.',
    16,
    45,
    (c) =>
      c.every(2, 20, () => {
        for (const e of c.foes(20)) {
          const light = c.light(e.location);
          if (c.inv) {
            if (light > 4) continue;
            c.fx(e, 'slowness', 3, 3);
            c.fx(e, 'weakness', 3, 2);
          } else if (e.isUndead && light >= 10) {
            c.hurt(e, 3, 'fire');
            c.burn(e, 2);
          }
        }
      }),
  ],
  [
    'IBE',
    'O Estranho no Grupo',
    'Alienus inter Eos',
    'Entre os inimigos a até 14 blocos, descobre quem não tem par: cada um que for o único da sua espécie sofre 13. Se todos forem iguais, ou todos diferentes, ninguém se denuncia.',
    'Um de vós: o olhar que compara acha o que destoa.',
    'Os que têm par é que respondem: cada um sofre 5.',
    13,
    9,
    (c) => {
      const all = c.foes(14);
      const kinds = new Map<string, number>();
      for (const e of all) kinds.set(e.typeId, (kinds.get(e.typeId) ?? 0) + 1);
      const lone = all.filter((e) => kinds.get(e.typeId) === 1);
      const paired = all.filter((e) => (kinds.get(e.typeId) ?? 0) > 1);
      if (lone.length === 0 || paired.length === 0) return c.fail('Ninguém destoa.');
      for (const e of c.inv ? paired : lone) {
        c.beam('star', c.at, e.location);
        c.hurt(e, c.inv ? 5 : 13);
      }
      return undefined;
    },
  ],
  [
    'IBF',
    'Sombras na Caverna',
    'Umbrae in Spelunca',
    'Por 40 s, a parede que você olhar, a até 8 blocos, mostra as sombras de quem está atrás dela, a até 20: brasa para inimigo, coração para aliado, folha para animal, cada uma no seu lugar.',
    'Platão: na parede só há sombras, mas quem sabe disso já começou a ver.',
    'Sair da caverna: se em 90 s você passar do escuro (luz abaixo de 5) para o céu aberto, fica 3 s ofuscado e recebe 18 de experiência e 10 de vida.',
    11,
    50,
    (c) => {
      if (c.inv) {
        let inside = false;
        return c.every(1, 90, () => {
          if (c.light(c.at) < 5) inside = true;
          if (!inside || c.skylight(up(c.at)) < 14) return true;
          c.fx(c.me, 'blindness', 3);
          c.xp(18);
          c.heal(c.me, 10);
          c.say('Você viu o sol.');
          return false;
        });
      }
      return c.every(1, 40, () => {
        const wall = c.gaze(8);
        if (!wall) return;
        const eye = up(c.at, 1.6);
        const near = Math.max(1, dist(wall, eye));
        const show = (e: Being, kind: 'flame' | 'heart' | 'leaf'): void => {
          const far = dist(e.location, eye);
          if (far <= near) return;
          const p = mid(eye, up(e.location), (near - 0.4) / far);
          if (dist(p, wall) < 5) c.spark(kind, p);
        };
        for (const e of c.foes(20)) show(e, 'flame');
        for (const e of c.folk(20).slice(1)) show(e, 'heart');
        for (const e of c.beasts(20)) show(e, 'leaf');
      });
    },
  ],
  [
    'IBG',
    'Lobo em Pele de Ovelha',
    'Lupus sub Pelle Ovis',
    'Descobre o inimigo infiltrado entre os mansos: cada um que estiver a até 4 blocos de um animal sofre 9 e é posto para fora do rebanho. Os que andam sós não são tocados.',
    'Vêm vestidos de ovelha; a verdade os aparta do redil.',
    'Ovelha em pele de lobo: aranha, enderman, piglin e outros que nem sempre atacam se acalmam por 25 s, a até 16 blocos.',
    12,
    12,
    (c) => {
      if (c.inv) {
        const shy = c
          .foes(16)
          .filter((e) => /spider|enderman|piglin|slime|silverfish/.test(e.typeId));
        if (shy.length === 0) return c.fail('Todos ali são lobos mesmo.');
        for (const e of shy) {
          c.fx(e, 'weakness', 25, 9);
          c.fx(e, 'slowness', 25, 3);
          c.spark('heart', up(e.location, 2));
        }
        return;
      }
      const flock = c.beasts(16);
      let n = 0;
      for (const e of c.foes(16)) {
        const sheep = flock.find((b) => dist(b.location, e.location) <= 4);
        if (!sheep) continue;
        n += 1;
        c.hurt(e, 9);
        c.push(e, sheep.location, 1.4, 0.4);
      }
      return n > 0 ? undefined : c.fail('Não há lobo no meio do rebanho.');
    },
  ],
  [
    'IBH',
    'Tintureiro',
    'Tinctor',
    'Cada espécie de flor a até 7 blocos dá uma medida da sua tinta, sem ser colhida.',
    'A cor é a verdade da flor, e cada espécie tem a sua.',
    'Pinta: a lã a até 2 blocos do ponto mirado toma a cor da flor mais próxima dela, a até 7 blocos.',
    7,
    45,
    (c) => {
      const dyes: Readonly<Record<string, string>> = {
        poppy: 'red',
        red_tulip: 'red',
        rose_bush: 'red',
        dandelion: 'yellow',
        sunflower: 'yellow',
        blue_orchid: 'light_blue',
        cornflower: 'blue',
        allium: 'magenta',
        lilac: 'magenta',
        orange_tulip: 'orange',
        pink_tulip: 'pink',
        peony: 'pink',
        azure_bluet: 'light_gray',
        oxeye_daisy: 'light_gray',
        white_tulip: 'light_gray',
        lily_of_the_valley: 'white',
        wither_rose: 'black',
      };
      const flowers = Object.keys(dyes).map((f) => `minecraft:${f}`);
      if (c.inv) {
        const wool = c.find('wool', 2, c.spot, 27);
        let n = 0;
        for (const p of wool) {
          const flower = c.find(flowers, 7, p, 1)[0];
          const dye = flower && dyes[bare(c.type(flower))];
          if (dye && c.turn(p, `${dye}_wool`)) n += 1;
        }
        return n > 0 ? undefined : c.fail('Falta lã na mira ou flor por perto.');
      }
      const kinds = new Set(c.find(flowers, 7, c.at, 60).map((p) => bare(c.type(p))));
      if (kinds.size === 0) return c.fail('Não há flores por perto.');
      for (const k of kinds) c.give(`${dyes[k]}_dye`);
      return c.say(`${kinds.size} cor(es).`);
    },
  ],
  [
    'IBI',
    'Auscultar a Parede',
    'Parietem Auscultare',
    'Por 60 s, bata numa parede e ouça: som grave é rocha maciça, som agudo é oco. Diz a quantos blocos, até 12, começa o vão do outro lado.',
    'O cheio e o vazio respondem de modos diferentes a quem bate.',
    'Bater diz outra coisa: qual é o primeiro material diferente atrás daquele, e a que distância.',
    7,
    20,
    (c) =>
      c.when('tap', 60, (ev) => {
        const from = cell(ev.at);
        const eye = up(c.at, 1.6);
        const way = { x: from.x + 0.5 - eye.x, y: from.y + 0.5 - eye.y, z: from.z + 0.5 - eye.z };
        const most = Math.max(Math.abs(way.x), Math.abs(way.y), Math.abs(way.z));
        const step = {
          x: Math.abs(way.x) === most ? Math.sign(way.x) : 0,
          y: Math.abs(way.y) === most ? Math.sign(way.y) : 0,
          z: Math.abs(way.z) === most ? Math.sign(way.z) : 0,
        };
        const first = c.type(from);
        for (let i = 1; i <= 12; i += 1) {
          const p = plus(from, step.x * i, step.y * i, step.z * i);
          const found = c.inv
            ? c.type(p) !== first
            : c.free(p) || c.is(p, 'water') || c.is(p, 'lava');
          if (!found) continue;
          c.sound('note.harp', 2 - i / 12);
          return c.say(
            c.inv ? `${bare(c.type(p)) || '?'} a ${i} bloco(s).` : `Oco a ${i} bloco(s).`,
          );
        }
        c.sound('note.bass', 0.5);
        return c.say(c.inv ? 'É tudo igual por 12 blocos.' : 'Maciço por 12 blocos.');
      }),
  ],
  [
    'IBK',
    'Vestígio de Gente',
    'Vestigium Hominis',
    'Distingue a obra da natureza: acha, a até 10 blocos e fora da sua vista, o que foi feito por mãos (tábuas, trilhos, tochas, tijolos, baús) e aponta por 12 s para o mais distante.',
    'Quem vê a ferramenta sabe que houve um artífice.',
    'Conta quantos blocos feitos à mão há a até 10 blocos e de quais tipos: serve para saber se o lugar é casa, mina ou masmorra.',
    8,
    12,
    (c) => {
      const works = c.find(HANDMADE, 10, c.at, 200);
      if (works.length === 0) return c.fail('Aqui, só a natureza.');
      if (c.inv) {
        const kinds = new Map<string, number>();
        for (const p of works) kinds.set(bare(c.type(p)), (kinds.get(bare(c.type(p))) ?? 0) + 1);
        const top = [...kinds].sort((a, b) => b[1] - a[1]).slice(0, 5);
        return c.tell(`Obra humana: ${top.map(([t, n]) => `${n} ${t}`).join(', ')}.`);
      }
      const far = works[works.length - 1];
      if (!far || dist(far, c.at) < 4) return c.fail('Só o que já está à vista.');
      c.say(`${bare(c.type(far))}, a ${Math.round(dist(far, c.at))} blocos.`);
      return c.every(1, 12, () => c.beam('star', c.at, far));
    },
  ],

  // ── IC·: truth by Concordance ─────────────────────────────────────────────
  [
    'ICB',
    'Assim na Terra como no Céu',
    'Sicut in Caelo et in Terra',
    'Por 2 min, cada luz que você acender na terra (tocha, lanterna, vela) é respondida do alto: cura 4 de vocês a até 8 blocos dela e lhe devolve 5 de mana. Até oito luzes.',
    'O que se faz embaixo concorda com o que se quer em cima.',
    'Cada luz que você apagar (quebrar) deixa os inimigos a até 10 blocos dela cegos por 5 s, com 4 de dano.',
    11,
    100,
    (c) => {
      const lamp = /torch|lantern|candle|glowstone|campfire/;
      if (c.inv) {
        return c.when(
          'mine',
          120,
          (ev) => {
            if (!lamp.test(ev.type)) return;
            for (const e of c.foes(10, ev.at)) {
              c.hurt(e, 4);
              c.fx(e, 'blindness', 5);
            }
          },
          200,
        );
      }
      let lit = 0;
      return c.when('place', 120, (ev) => {
        if (lit >= 8 || !lamp.test(ev.type)) return;
        lit += 1;
        c.beam('star', up(ev.at, 8), ev.at);
        for (const f of c.folk(8, ev.at)) if (dist(f.location, ev.at) <= 8) c.heal(f, 4);
        c.addMana(5);
      });
    },
  ],
  [
    'ICC',
    'Cruzar os Olhares',
    'Visus Concurrentes',
    'Mire ao longe e conjure; ande de lado e mire o mesmo alvo outra vez, em até 2 min. As duas linhas se cruzam, e você fica sabendo onde ele está: distância, coordenadas e um facho de luz por 40 s.',
    'Duas testemunhas concordes bastam para fixar a verdade.',
    'O cruzamento é uma arma: onde as duas linhas se encontram, a até 48 blocos, os inimigos a até 4 blocos sofrem 18.',
    12,
    2,
    (c) => {
      const look = flat(c.look);
      const old = c.prior?.ray as string | undefined;
      if (!old) {
        c.bag.ray = `${c.at.x} ${c.at.y} ${c.at.z} ${look.x} ${look.z}`;
        c.after(120, () => undefined);
        return c.say('Primeira linha. Ande de lado e mire de novo.');
      }
      const [x = 0, , z = 0, dx = 0, dz = 0] = old.split(' ').map(Number);
      const cross = dx * look.z - dz * look.x;
      const t =
        ((c.at.x - x) * look.z - (c.at.z - z) * look.x) / (Math.abs(cross) < 1e-3 ? NaN : cross);
      const p = { x: x + dx * t, y: c.at.y, z: z + dz * t };
      const mine = (p.x - c.at.x) * look.x + (p.z - c.at.z) * look.z;
      if (!(t > 0 && mine > 0 && t < 400)) {
        c.bag.ray = old;
        c.after(60, () => undefined);
        return c.say('As linhas não se cruzam. Afaste-se mais do primeiro lugar.');
      }
      if (c.inv) {
        if (mine > 48) return c.say('Longe demais para ferir.');
        const heart = c.ground(p, 8) ?? p;
        c.beam('flame', c.at, heart);
        c.beam('flame', { x, y: c.at.y, z }, heart);
        for (const e of c.foes(4, heart)) c.hurt(e, 18);
        return;
      }
      c.tell(`Está a ${Math.round(mine)} blocos, em x ${Math.round(p.x)}, z ${Math.round(p.z)}.`);
      return c.every(2, 20, () => c.beam('star', p, up(p, 20)));
    },
  ],
  [
    'ICD',
    'Na Hora Exata',
    'Ipsa Hora',
    'Acerte o relógio do céu: conjurado a menos de 10 s do nascer do sol, do meio-dia, do pôr do sol ou da meia-noite, enche a mana e dá 25 de experiência. Fora da hora, só diz quanto falta.',
    'Verdade é o dito concordar com o céu na hora em que se diz.',
    'A hora de dentro: acerte, a menos de 10 s, o meio de um desses quartos (meio da manhã, da tarde, das duas metades da noite) e receba 12 de vida e fome cheia.',
    4,
    30,
    (c) => {
      if (c.dim !== 'overworld') return c.fail('Aqui o céu não marca horas.');
      const now = c.inv ? c.time + 3000 : c.time;
      const off = ((now % 6000) + 6000) % 6000;
      const miss = Math.min(off, 6000 - off) / 20;
      if (miss > 10) {
        const wait = Math.ceil((6000 - off) / 20);
        return c.say(`Faltam ${Math.floor(wait / 60)} min ${wait % 60} s.`);
      }
      c.sound('block.bell.hit');
      if (c.inv) {
        c.heal(c.me, 12);
        return c.feed(20);
      }
      c.addMana(100);
      return c.xp(25);
    },
  ],
  [
    'ICE',
    'Duelo de Honra',
    'Certamen Honestum',
    'Você e o inimigo mirado combatem com a mesma arma: por 30 s, cada golpe, seu nele ou dele em você, vale exatamente 6. Nem espada de diamante, nem força de gigante contam.',
    'Dois homens de palavra concordam nas regras antes de lutar.',
    'Duelo por turnos: o seu golpe dado logo depois de um dele vale o dobro; dois seus seguidos, e o segundo vale metade.',
    11,
    35,
    (c) => {
      const e = c.foe();
      if (!e) return c.fail('Escolha o adversário.');
      let mine = false;
      c.when('strike', 30, (ev) => {
        if (ev.e?.id !== e.id) return;
        if (!c.inv) ev.n = 6;
        else ev.n *= mine ? 0.5 : 2;
        mine = true;
      });
      c.when('hurt', 30, (ev) => {
        if (ev.e?.id !== e.id) return;
        if (!c.inv) ev.n = 6;
        mine = false;
      });
      return undefined;
    },
  ],
  [
    'ICF',
    'A Ideia e a Coisa',
    'Adaequatio',
    'Segure na outra mão a ideia, um bloco comum (nem minério, nem metal): por 90 s, cada vez que você quebrar uma coisa igual à ideia, ganha mais uma dela. Depois de dezesseis, a ideia se gasta e some da mão.',
    'A verdade é a concordância entre a coisa e a imagem que dela se tem.',
    'Quando a coisa quebrada é diferente da ideia, ela ensina: 1 de experiência, uma vez para cada tipo e mais uma a cada dez.',
    11,
    70,
    (c) => {
      const idea = c.off?.typeId;
      if (!idea || precious(idea)) return c.fail('Falta a ideia: um bloco comum na outra mão.');
      let n = 0;
      const seen = new Set<string>();
      return c.when('mine', 90, (ev) => {
        const same = ev.type === idea;
        if (c.inv) {
          if (same) return;
          n += 1;
          if (!seen.has(ev.type) || n % 10 === 0) c.xp(1);
          seen.add(ev.type);
          return;
        }
        if (!same || n >= 16 || c.off?.typeId !== idea) return;
        n += 1;
        c.give(bare(idea));
        if (n === 16) c.take(bare(idea));
      });
    },
  ],
  [
    'ICG',
    'Dar a Cheirar',
    'Odorem Praebere',
    'O que você segura tem dono, e o faro o acha a até 48 blocos: osso, esqueleto; carne podre, zumbi; linha, aranha; pólvora, creeper; couro, vaca; lã, ovelha; pena, galinha; pérola, enderman. Um rastro o leva até lá por 30 s.',
    'O cheiro concorda com o bicho, e o faro não mente.',
    'O dono é que perde o seu cheiro: por 25 s, os bichos daquela espécie a até 20 blocos não o acham e param onde estão.',
    9,
    25,
    (c) => {
      const scents: readonly (readonly [RegExp, RegExp])[] = [
        [/bone|arrow/, /skeleton|stray|bogged/],
        [/rotten_flesh/, /zombie|husk|drowned/],
        [/string|spider_eye/, /spider/],
        [/gunpowder/, /creeper/],
        [/leather|beef/, /cow|mooshroom/],
        [/wool|mutton/, /sheep/],
        [/feather|egg|chicken/, /chicken/],
        [/porkchop|carrot/, /pig$|hoglin/],
        [/ender_pearl/, /enderman/],
        [/slime_ball/, /slime/],
        [/emerald/, /villager/],
      ];
      const held = c.hand?.typeId ?? '';
      const kind = scents.find(([thing]) => thing.test(held))?.[1];
      if (!kind) return c.fail('Isto não tem cheiro de bicho.');
      const pack = [...c.foes(48), ...c.beasts(48), ...c.folk(48).slice(1)].filter((e) =>
        kind.test(e.typeId),
      );
      if (c.inv) {
        const near = pack.filter((e) => dist(e.location, c.at) <= 20);
        if (near.length === 0) return c.fail('Nenhum deles por perto.');
        return c.every(1, 25, () => {
          for (const e of near) c.halt(c.now(e));
        });
      }
      const goal = pack.sort((a, b) => dist(a.location, c.at) - dist(b.location, c.at))[0];
      if (!goal) return c.fail('O faro não achou nada.');
      return c.every(1, 30, () => {
        const e = c.now(goal);
        if (!e) return false;
        const far = dist(e.location, c.at);
        c.say(`${bare(e.typeId)}: ${Math.round(far)} blocos.`);
        for (let i = 1; i <= 4; i += 1)
          c.spark('dust', mid(c.at, e.location, Math.min(1, (i * 2) / far)));
        return true;
      });
    },
  ],
  [
    'ICH',
    'Rede das Raízes',
    'Rete Radicum',
    'Encoste num tronco: você entra por ele e sai na árvore irmã, da mesma madeira, mais distante que houver na direção do seu olhar, a até 32 blocos.',
    'Debaixo da terra, as árvores da mesma espécie se dão as mãos.',
    'Sai na árvore estranha: a mais próxima, a até 32 blocos naquela direção, que seja de outra madeira.',
    12,
    8,
    (c) => {
      const trunk = c.find('log', 3, c.at, 1)[0];
      if (!trunk) return c.fail('Falta um tronco ao alcance da mão.');
      const wood = c.type(trunk);
      const way = flat(c.look);
      const seen: Vec[] = [];
      for (const d of [8, 16, 24]) {
        seen.push(...c.find('log', 8, plus(c.at, way.x * d, 0, way.z * d), 40));
      }
      const others = seen
        .filter(
          (p) => Math.hypot(p.x - trunk.x, p.z - trunk.z) > 3 && (c.type(p) === wood) !== c.inv,
        )
        .sort((a, b) => dist(b, c.at) - dist(a, c.at));
      const door = c.inv ? others[others.length - 1] : others[0];
      if (!door)
        return c.fail(
          c.inv ? 'Não há outra madeira naquela direção.' : 'Não há árvore irmã naquela direção.',
        );
      const exit = SIDES.map((s) => c.ground(plus(door, s.x, 0, s.z), 6)).find((p) => p !== null);
      if (!exit || !c.move(c.me, exit)) return c.fail('A saída está fechada.');
      return c.circle('leaf', exit, 1);
    },
  ],
  [
    'ICI',
    'Maquete do Terreno',
    'Exemplar Terrae',
    'Diante de você se acende, por 20 s, uma maquete do terreno: um quadrado de 48 blocos de lado em pontos de luz, dez vezes menor, com morros e vales no lugar. Você é a estrela do meio.',
    'O mapa verdadeiro concorda com a terra em tudo, menos no tamanho.',
    'A maquete é do subsolo: os vãos a até 10 blocos em volta, e abaixo de você.',
    12,
    40,
    (c) => {
      const heart = up(c.ahead(3), 1);
      const dots: Vec[] = [];
      if (c.inv) {
        for (let x = -10; x <= 10; x += 4) {
          for (let z = -10; z <= 10; z += 4) {
            for (let y = -14; y <= -2; y += 3) {
              const p = plus(c.at, x, y, z);
              if (c.free(p)) dots.push(plus(heart, x / 8, (y + 8) / 8, z / 8));
            }
          }
        }
        if (dots.length === 0) return c.fail('Embaixo é tudo maciço.');
      } else {
        for (let x = -24; x <= 24; x += 6) {
          for (let z = -24; z <= 24; z += 6) {
            const g = c.ground(plus(c.at, x, 0, z), 12);
            if (g) dots.push(plus(heart, x / 10, (g.y - c.at.y) / 10, z / 10));
          }
        }
      }
      return c.every(1, 20, () => {
        for (const p of dots.slice(0, 81)) c.spark(c.inv ? 'soul' : 'dust', p);
        c.spark('star', c.inv ? up(heart, 1) : heart);
      });
    },
  ],
  [
    'ICK',
    'A Prumo e a Nível',
    'Ad Perpendiculum',
    'Por 3 min, assente blocos em linha reta: cada um na mesma reta e encostado ao anterior conta, e a cada cinco seguidos um volta à mochila com 2 de experiência. Sair da linha recomeça.',
    'O fio de prumo não opina: ou concorda, ou está torto.',
    'Alinha a si mesmo: põe você no centro exato do bloco e o vira para o ponto cardeal mais próximo.',
    6,
    20,
    (c) => {
      if (c.inv) {
        const mine = cell(c.at);
        const way = flat(c.look);
        const face =
          Math.abs(way.x) > Math.abs(way.z)
            ? { x: Math.sign(way.x), z: 0 }
            : { x: 0, z: Math.sign(way.z) };
        c.move(c.me, plus(mine, 0.5, 0, 0.5));
        return c.face(c.me, plus(mine, 0.5 + face.x * 8, 1.6, 0.5 + face.z * 8));
      }
      let last: Vec | null = null;
      let way = '';
      let row = 0;
      return c.when('place', 180, (ev) => {
        const p = cell(ev.at);
        const step = last ? `${p.x - last.x} ${p.y - last.y} ${p.z - last.z}` : '';
        const near = last !== null && dist(p, last) < 1.1;
        row = near && (way === '' || way === step) ? row + 1 : near ? 2 : 1;
        way = near ? step : '';
        last = p;
        if (row < 5) return;
        row = 0;
        if (!precious(ev.type)) c.give(bare(ev.type));
        c.xp(2);
        c.sound('random.anvil_land', 1.8);
      });
    },
  ],

  // ── ID·: truth by Contrariety ─────────────────────────────────────────────
  [
    'IDB',
    'Os Cegos Verão',
    'Ut Caeci Videant',
    'Tira a cegueira e a escuridão de você e dos aliados a até 12 blocos, que passam a ver no escuro por 90 s; e quem se cega são os inimigos ali, 5 s, e mais 4 por cego curado.',
    'Vim para que os que não veem vejam, e os que veem se tornem cegos.',
    'Você se faz cego por 8 s; enquanto isso, nenhum inimigo a até 12 blocos o enxerga, e você cura 1 por segundo.',
    13,
    24,
    (c) => {
      if (c.inv) {
        c.fx(c.me, 'blindness', 8);
        return c.every(1, 8, () => {
          c.heal(c.me, 1);
          for (const e of c.foes(12)) {
            c.halt(e);
            c.fx(e, 'weakness', 2, 9);
          }
        });
      }
      let healed = 0;
      for (const f of c.folk(12)) {
        const blind = ['blindness', 'darkness'].filter((x) => c.effects(f).some((y) => y.id === x));
        for (const x of blind) c.unfx(f, x);
        if (blind.length > 0) healed += 1;
        c.fx(f, 'night_vision', 90);
      }
      for (const e of c.foes(12)) c.fx(e, 'blindness', 5 + healed * 4);
      return undefined;
    },
  ],
  [
    'IDC',
    'Luta de Jacó',
    'Lucta Iacob',
    'Agarre-se ao inimigo mirado e não o deixe ir: fique a até 3 blocos dele por 20 s, sem que ele morra. Se aguentar, a bênção é sua: vida máxima maior em 8 por 5 min, e um manquejar de 20 s.',
    'Não te deixarei ir se não me abençoares: o adversário era quem abençoava.',
    'Mantenha-o longe: se ele não chegar a 3 blocos por 20 s, desiste, exausto, fraco e lento por 30 s.',
    11,
    60,
    (c) => {
      const e = c.foe();
      if (!e) return c.fail('Falta com quem lutar.');
      return c.every(1, 21, (beat) => {
        const n = c.now(e);
        if (!n) {
          c.say('Ele se foi antes da aurora.');
          return false;
        }
        const near = dist(n.location, c.at) <= 3.5;
        if (beat > 3 && near === c.inv) {
          c.say(c.inv ? 'Ele chegou.' : 'Você o soltou.');
          return false;
        }
        c.say(`${20 - beat}`);
        if (beat < 20) return true;
        if (c.inv) {
          c.fx(n, 'weakness', 30, 5);
          c.fx(n, 'slowness', 30, 4);
        } else {
          c.fx(c.me, 'health_boost', 300, 2);
          c.fx(c.me, 'slowness', 20);
        }
        return false;
      });
    },
  ],
  [
    'IDD',
    'O Sol nas Costas',
    'Sole Averso',
    'De dia e a céu aberto, por 40 s: o golpe dado com o sol às suas costas soma 7, porque o inimigo o tem nos olhos. De manhã, fique a leste dele; à tarde, a oeste. Ao meio-dia não vale.',
    'A luz que mostra a um cega o outro: depende de onde se está.',
    'O sol nos seus olhos o põe em guarda: o golpe que vier do lado dele fere metade.',
    11,
    34,
    (c) => {
      const side = (): number =>
        !c.isDay || c.time > 11500 || Math.abs(c.time - 6000) < 1000 ? 0 : c.time < 6000 ? 1 : -1;
      if (side() === 0 || c.skylight(up(c.at)) < 14)
        return c.fail('O sol não está de lado nenhum.');
      if (c.inv) {
        return c.when('hurt', 40, (ev) => {
          if (ev.e && Math.sign(ev.e.location.x - c.at.x) === side()) ev.n /= 2;
        });
      }
      return c.when('strike', 40, (ev) => {
        if (ev.e && Math.sign(c.at.x - ev.e.location.x) === side()) ev.n += 7;
      });
    },
  ],
  [
    'IDE',
    'Desmentido',
    'Negatio',
    'Por 60 s, agachar até 1,5 s depois de levar um golpe o desmente: a vida que ele tirou volta. Cinco vezes.',
    'Contra a mentira basta dizer não, contanto que seja logo.',
    'Pular até 1,5 s depois de um golpe o devolve: quem o deu sofre o mesmo e mais 3. Cinco vezes.',
    13,
    45,
    (c) => {
      let blow = 0;
      let at = -1000;
      let who: Being | null = null;
      let left = 5;
      c.when('hurt', 60, (ev) => {
        blow = ev.n;
        who = ev.e;
        at = c.clock;
      });
      return c.when(c.inv ? 'jump' : 'sneak', 60, () => {
        if (blow <= 0 || left <= 0 || Math.abs(c.clock - at) > 30) return;
        left -= 1;
        if (c.inv) c.hurt(c.now(who), blow + 3);
        else c.heal(c.me, blow);
        blow = 0;
        c.say(`Não. Restam ${left}.`);
      });
    },
  ],
  [
    'IDF',
    'Fingir-se de Morto',
    'Mortem Simulare',
    'Por 60 s, a próxima ferida que você levar de alguém parecerá a última: você some da vista por 6 s, e os inimigos a até 14 blocos dão as costas e vão embora. Ao se levantar, seu primeiro golpe em 5 s vale o triplo.',
    'A imagem diz uma coisa, a verdade diz a contrária, e se levanta.',
    'O inimigo mirado é que parece morto: por 10 s os outros o abandonam, e ele, sozinho, não sai do lugar.',
    15,
    50,
    (c) => {
      if (c.inv) {
        const e = c.foe();
        if (!e) return c.fail('Falta a quem dar por morto.');
        return c.every(1, 10, () => {
          const n = c.now(e);
          c.halt(n);
          if (n)
            for (const x of c.foes(8, n.location)) if (x.id !== n.id) c.push(x, n.location, 0.6);
          return n !== null;
        });
      }
      return c.when(
        'hurt',
        60,
        (ev) => {
          if (!ev.e) return;
          c.after(0, () => {
            c.fx(c.me, 'invisibility', 6);
            c.fx(c.me, 'slowness', 6, 5);
            c.every(1, 6, () => {
              for (const e of c.foes(14)) {
                c.fx(e, 'weakness', 2, 9);
                c.push(e, c.at, 0.5, 0.05);
              }
            });
            c.after(6, () => {
              c.say('De pé.');
              c.when(
                'strike',
                5,
                (blow) => {
                  blow.n *= 3;
                },
                1,
              );
            });
          });
        },
        1,
      );
    },
  ],
  [
    'IDG',
    'Serpente de Bronze',
    'Serpens Aeneus',
    'Ergue no ponto mirado, por 60 s, uma serpente de cobre num mastro. Quem de vocês estiver doente e a até 16 blocos cura-se ao olhar para ela: você, pondo os olhos nela; os outros, chegando a 5 blocos. Limpa todo mal e cura 6.',
    'Quem era mordido olhava para a serpente e vivia: o remédio tem a forma contrária do mal.',
    'A serpente morde: por 30 s, os inimigos a até 4 blocos do mastro são envenenados.',
    14,
    50,
    (c) => {
      const foot = c.top;
      if (
        !c.temp(foot, 'oak_fence', c.inv ? 30 : 60) ||
        !c.temp(up(foot), 'cut_copper', c.inv ? 30 : 60)
      ) {
        return c.fail('Não há onde erguer o mastro.');
      }
      if (c.inv) {
        return c.every(2, 15, () => {
          for (const e of c.foes(4, foot)) c.fx(e, 'poison', 4, 2);
        });
      }
      const save = (f: Being): void => {
        if (!c.effects(f).some((x) => HARMFUL.test(x.id))) return;
        c.cleanse(f);
        c.heal(f, 6);
      };
      return c.every(1, 60, () => {
        const eye = c.gaze(16);
        if (eye && dist(eye, up(foot)) < 1.8) save(c.me);
        for (const f of c.folk(5, foot)) if (f.id !== c.me.id) save(f);
      });
    },
  ],
  [
    'IDH',
    'A Pedra Dá Musgo',
    'Saxum Muscosum',
    'A vida desmente a pedra: a rocha nua a até 2 blocos do ponto mirado se cobre de musgo, que se pode adubar e plantar.',
    'Onde se esperava o seco, o verde: o contrário também é verdade.',
    'O musgo a até 3 blocos do ponto mirado volta a ser pedra, e cada quatro devolvem 1 pó de osso.',
    10,
    12,
    (c) => {
      if (c.inv) {
        const moss = c.find(['minecraft:moss_block'], 3, c.spot, 40);
        const n = moss.filter((p) => c.turn(p, 'stone')).length;
        if (n === 0) return c.fail('Não há musgo ali.');
        return c.give('bone_meal', Math.ceil(n / 4));
      }
      const rock = c.find(
        ['minecraft:stone', 'minecraft:cobblestone', 'minecraft:deepslate'],
        2,
        c.spot,
        60,
      );
      const skin = rock.filter(
        (p) => c.free(up(p)) || SIDES.some((s) => c.free(plus(p, s.x, 0, s.z))),
      );
      const n = skin.filter((p) => c.turn(p, 'moss_block')).length;
      return n > 0 ? undefined : c.fail('Não há rocha nua ali.');
    },
  ],
  [
    'IDI',
    'O Negativo',
    'Imago Inversa',
    'Um cubo de 3 blocos em volta do ponto mirado se vê ao contrário por 15 s: o que era cheio fica vazio, e o que era vazio fica cheio de vidro.',
    'Cheio e vazio trocam de lugar, e a forma continua a mesma.',
    'Só o vazio toma corpo: o ar do cubo endurece em vidro por 15 s e prende quem estiver nele.',
    12,
    15,
    (c) => {
      let n = 0;
      const full: Vec[] = [];
      const hollow: Vec[] = [];
      for (const h of [-1, 0, 1]) {
        for (const p of square(up(c.spot, h), 1)) (c.free(p) ? hollow : full).push(p);
      }
      for (const p of hollow) {
        if (!c.inv && sameCell(p, c.at)) continue;
        if (c.temp(p, 'glass', 15)) n += 1;
      }
      if (!c.inv) for (const p of full) if (c.veil(p, 'air', 15)) n += 1;
      return n > 0 ? undefined : c.fail('Nada ali aceita inverter-se.');
    },
  ],
  [
    'IDK',
    'Espada de Pau',
    'Gladius Ligneus',
    'Por 45 s, quanto mais humilde a arma, mais ela fere: a de madeira soma 9 (graveto e osso também), a de pedra 6, a de ferro 3; ouro, diamante e netherita, nada.',
    'O instrumento parece uma coisa e é o contrário: já se venceu gigante com menos.',
    'Quanto mais humilde a ferramenta, mais depressa ela trabalha: Pressa 4 com madeira, 3 com pedra, 2 com ferro.',
    12,
    40,
    (c) => {
      const humble = (): number => {
        const t = bare(c.hand?.typeId ?? '');
        if (/^wooden_|^stick$|^bone$/.test(t)) return 3;
        if (t.startsWith('stone_')) return 2;
        return t.startsWith('iron_') && c.hand?.maxDurability ? 1 : 0;
      };
      if (humble() === 0) return c.fail('Segure algo mais humilde.');
      if (c.inv) {
        return c.every(2, 22, () => {
          if (humble() > 0) c.fx(c.me, 'haste', 3, humble() + 1);
        });
      }
      return c.when('strike', 45, (ev) => {
        ev.n += humble() * 3;
      });
    },
  ],

  // ── IE·: truth at the Beginning ───────────────────────────────────────────
  [
    'IEB',
    'Seis Dias',
    'Hexaemeron',
    'No ponto mirado, um pequeno mundo se faz em seis tempos, um a cada 2 s, e fica: luz; água; terra enxuta com relva; o céu limpo; vida em cada animal a até 8 blocos; e por fim você, curado por inteiro.',
    'No princípio, em ordem, e em cada dia se viu que era bom.',
    'O sétimo: depois de conjurar, 7 s sem se mover dão 35 de mana e tiram todo cansaço.',
    24,
    60,
    (c) => {
      if (c.inv) {
        const seat = c.at;
        return c.every(1, 7, (beat) => {
          if (dist(c.at, seat) > 0.7) {
            c.say('O descanso foi quebrado.');
            return false;
          }
          if (beat < 6) return true;
          c.addMana(35);
          for (const x of ['slowness', 'mining_fatigue', 'weakness']) c.unfx(c.me, x);
          return false;
        });
      }
      const heart = c.ground(c.top, 3);
      if (!heart || c.is(up(heart, -1), 'water')) return c.fail('Falta chão para começar.');
      const bed = up(cell(heart), -1);
      const days: readonly (() => void)[] = [
        () => c.temp(up(heart, 2), 'light_block_15', 120),
        () => {
          if (SIDES.every((s) => !c.free(plus(bed, s.x, 0, s.z))) && !c.free(up(bed, -1)))
            c.turn(bed, 'water');
        },
        () => {
          square(bed, 2).forEach((p, i) => {
            if (sameCell(p, bed) || !c.free(up(p)) || c.is(p, 'water')) return;
            c.turn(p, 'grass_block');
            if (i % 3 === 0) c.turn(up(p), i % 2 === 0 ? 'dandelion' : 'short_grass');
          });
        },
        () => c.sky !== 'Clear' && c.weather('Clear'),
        () => {
          for (const e of c.beasts(8, heart)) c.heal(e, 40);
        },
        () => c.heal(c.me, 40),
      ];
      return c.every(2, 6, (beat) => {
        days[beat]?.();
        c.circle('star', heart, 2);
        c.say(`${beat + 1}º dia.`);
      });
    },
  ],
  [
    'IEC',
    'À Primeira Vista',
    'Primo Aspectu',
    'Por 60 s, a primeira vez que você põe os olhos em cada criatura, a até 24 blocos, ensina 2 de experiência. A segunda, nada.',
    'O anjo conhece de um só olhar, e no primeiro já sabe tudo.',
    'O primeiro olhar pega de surpresa: cada inimigo visto pela primeira vez fica parado por 3 s.',
    9,
    60,
    (c) => {
      const seen = new Set<string>();
      return c.every(0.5, 120, () => {
        const e = c.sight(24);
        if (!e || seen.has(e.id) || e.isItem) return;
        seen.add(e.id);
        c.spark('star', up(e.location, 2));
        if (!c.inv) c.xp(2);
        else if (e.isHostile) {
          c.halt(e);
          c.fx(e, 'slowness', 3, 9);
          c.fx(e, 'weakness', 3, 9);
        }
      });
    },
  ],
  [
    'IED',
    'Voltado para o Oriente',
    'Ad Orientem',
    'Por 2 min, ajoelhe-se (agachar) virado para o leste, onde o sol nasce: a cada 2 s, 1 de vida e 2 de mana, e 1 de vida a cada um dos seus a até 6 blocos. Para outro lado, nada.',
    'As igrejas antigas se voltavam para a aurora, princípio do dia e sinal de quem vem.',
    'Virado para o ocidente, de pé, como na renúncia do batismo: a cada 3 s, os inimigos à sua frente, a até 10 blocos, sofrem 3 e fraquejam.',
    11,
    90,
    (c) => {
      if (c.inv) {
        return c.every(3, 40, () => {
          if (c.sneak || eastward(c.look) > -0.9) return;
          for (const e of c.foes(6, c.ahead(5))) {
            c.hurt(e, 3);
            c.fx(e, 'weakness', 4, 2);
          }
        });
      }
      return c.every(2, 60, () => {
        if (!c.sneak || eastward(c.look) < 0.9) return;
        c.addMana(2);
        for (const f of c.folk(6)) c.heal(f, 1);
        c.spark('star', c.ahead(2, 1));
      });
    },
  ],
  [
    'IEE',
    'Quem Começou?',
    'Quis Incepit?',
    'Por 60 s, o primeiro que o ferir é o culpado da briga: daí em diante, cada ferida que qualquer um lhe fizer custa 6 a ele também, onde estiver a até 32 blocos.',
    'Toda briga tem um primeiro golpe, e um homem que o deu.',
    'Se o primeiro golpe for seu, a culpa é sua, e nada acontece; se for deles, todos os seus golpes somam 5.',
    12,
    50,
    (c) => {
      let first = '';
      let culprit: Being | null = null;
      if (c.inv) {
        c.when('hurt', 60, (ev) => {
          if (!first && ev.e) {
            first = 'eles';
            c.say('Foram eles.');
          }
        });
        return c.when('strike', 60, (ev) => {
          if (!first && ev.e?.isHostile) {
            first = 'você';
            c.say('Foi você.');
          }
          if (first === 'eles') ev.n += 5;
        });
      }
      return c.when('hurt', 60, (ev) => {
        if (!culprit) {
          culprit = ev.e;
          if (ev.e) c.say(`Foi ele: ${bare(ev.e.typeId)}.`);
          return;
        }
        const guilty = c.now(culprit);
        if (guilty && dist(guilty.location, c.at) <= 32) c.after(0, () => c.hurt(guilty, 6));
      });
    },
  ],
  [
    'IEF',
    'Já Estive Aqui',
    'Iam Hic Fui',
    'Por 3 min, cada vez que você pisar num lugar em que já pisou há mais de 15 s, uma lembrança volta: 3 de mana. Cada lugar lembra uma vez.',
    'Conhecer, dizia Platão, é reconhecer o que se viu no princípio.',
    'Terra nova: a cada vinte e cinco lugares em que você pisa pela primeira vez, 4 de experiência.',
    8,
    100,
    (c) => {
      const steps = new Map<string, number>();
      let fresh = 0;
      return c.every(0.5, 360, (beat) => {
        const p = cell(c.at);
        const key = `${p.x} ${p.z}`;
        const old = steps.get(key);
        if (old === undefined) {
          steps.set(key, beat);
          fresh += 1;
          if (c.inv && fresh % 25 === 0) c.xp(4);
          return;
        }
        if (c.inv || old < 0 || beat - old < 30) return;
        steps.set(key, -1);
        c.addMana(3);
        c.spark('star', up(c.at, 2));
      });
    },
  ],
  [
    'IEG',
    'Adão Dá Nome aos Bichos',
    'Adam Nomina Dat',
    'Por 5 min, cada animal que você tocar recebe um nome, e atende por ele: agachar traz para junto de você, a até 24 blocos, todos os que têm nome.',
    'No princípio os animais foram levados ao homem, para ver como os chamaria.',
    'O bicho é que ensina o nome da sua espécie: cada espécie nova que você tocar rende 5 de experiência.',
    8,
    120,
    (c) => {
      if (c.inv) {
        const known = new Set<string>();
        return c.when('meet', 300, (ev) => {
          if (!ev.e || known.has(ev.e.typeId)) return;
          known.add(ev.e.typeId);
          c.xp(5);
          c.say(`${known.size}ª espécie: ${bare(ev.e.typeId)}.`);
        });
      }
      const names = [
        'Bento',
        'Clara',
        'Dimas',
        'Elói',
        'Flor',
        'Gil',
        'Helena',
        'Inácio',
        'Jacinta',
        'Lino',
      ];
      const called: Being[] = [];
      c.when('meet', 300, (ev) => {
        const pet = ev.e;
        if (!pet || pet.isPlayer || pet.typeId.includes('villager')) return;
        if (called.some((x) => x.id === pet.id)) return;
        const name = names[called.length % names.length] ?? 'Bento';
        called.push(pet);
        c.title(pet, name, 300);
        c.say(`${name}.`);
      });
      return c.when('sneak', 300, () => {
        for (const x of called) {
          const n = c.now(x);
          if (n && dist(n.location, c.at) < 24) c.pull(n, c.at, 0.9, 0.3);
        }
      });
    },
  ],
  [
    'IEH',
    'Primícias',
    'Primitiae',
    'Por 4 min, a primeira planta madura de cada espécie que você colher é oferecida: some, com 6 de experiência. E as doze colheitas seguintes da mesma espécie rendem uma a mais cada.',
    'O primeiro fruto se dá, e nele se reconhece de quem é o resto.',
    'Guarda o primeiro: cada primeira colheita de uma espécie rende seis a mais, e as outras, nada.',
    9,
    120,
    (c) => {
      const fruit: Record<string, string> = {
        wheat: 'wheat',
        carrots: 'carrot',
        potatoes: 'potato',
        beetroot: 'beetroot',
        nether_wart: 'nether_wart',
        pumpkin: 'pumpkin',
        melon_block: 'melon_slice',
      };
      const taken = new Map<string, number>();
      return c.when('mine', 240, (ev) => {
        const kind = fruit[bare(ev.type)];
        if (!kind) return;
        const n = taken.get(kind) ?? 0;
        taken.set(kind, n + 1);
        if (c.inv) {
          if (n === 0) c.give(kind, 6);
          return;
        }
        if (n > 0) {
          if (n <= 12) c.give(kind);
          return;
        }
        c.xp(6);
        c.after(0.5, () => {
          const gift = c.drops(3, ev.at).find((d) => d.item?.typeId.endsWith(kind));
          c.collect(gift);
          c.spark('star', up(ev.at));
        });
      });
    },
  ],
  [
    'IEI',
    'Pedra Angular',
    'Lapis Angularis',
    'O primeiro bloco que você assentar em 60 s vira a pedra angular. Enquanto ela estiver de pé, por 10 min, nenhuma explosão a até 16 blocos quebra nada nem fere você.',
    'A pedra que se põe primeiro sustenta tudo o que vem depois.',
    'Tirar a pedra: o próximo bloco que você quebrar em 60 s derruba a coluna de blocos iguais que se apoia nele, até 16.',
    15,
    120,
    (c) => {
      if (c.inv) {
        return c.when(
          'mine',
          60,
          (ev) => {
            for (let i = 1; i <= 16; i += 1) {
              const p = up(ev.at, i);
              if (c.type(p) !== ev.type || !c.dig(p)) break;
            }
          },
          1,
        );
      }
      return c.when(
        'place',
        60,
        (ev) => {
          const stone = ev.at;
          const kind = ev.type;
          c.say('Pedra angular assentada.');
          c.circle('star', stone, 1);
          c.when('boom', 600, (blast) => {
            if (dist(blast.at, stone) <= 16 && c.type(stone) === kind) blast.stop();
          });
        },
        1,
      );
    },
  ],
  [
    'IEK',
    'Como Saiu da Forja',
    'Ut e Fornace',
    'O que você segura volta ao estado do primeiro dia, inteiro, seja qual for o desgaste. Custa 1 de experiência para cada 8 pontos.',
    'Restituir a forma é lembrar à coisa o que ela era no princípio.',
    'Paga com vida em vez de saber: 1 de vida para cada 30 pontos, até onde ela der.',
    14,
    20,
    (c) => {
      const tool = c.hand;
      const lost = Math.round((tool?.maxDurability ?? 0) * (tool?.wear ?? 0));
      if (!tool || lost < 1) return c.fail('Nada na sua mão pede reparo.');
      if (c.inv) {
        const paid = c.bleed(Math.min(c.hp - 2, Math.ceil(lost / 30)));
        if (paid <= 0) return c.fail('Falta vida para pagar.');
        return void c.repair(paid * 30);
      }
      const price = Math.ceil(lost / 8);
      if (c.level < 1 || !payXp(c.level, price))
        return c.fail(`Falta experiência: custa ${price}.`);
      c.xp(-price);
      return void c.repair(lost);
    },
  ],

  // ── IF·: truth in the Middle ──────────────────────────────────────────────
  [
    'IFB',
    'O Caminho Estreito',
    'Arta Via',
    'Por 90 s, enquanto você andar por um caminho de um só bloco de largura, com vazio dos dois lados, tem Resistência 2 e cura 1 a cada 2 s.',
    'Estreito é o caminho que leva à vida, e ele passa no meio.',
    'Largo é o caminho que leva à perdição: os inimigos a até 14 blocos que pisam chão largo dos quatro lados andam devagar.',
    12,
    60,
    (c) => {
      const narrow = (p: Vec): boolean => {
        const under = up(cell(p), -1);
        if (c.free(under)) return false;
        const gap = (x: number, z: number): boolean =>
          c.free(plus(under, x, 0, z)) && c.free(plus(under, x, -1, z));
        return (gap(1, 0) && gap(-1, 0)) || (gap(0, 1) && gap(0, -1));
      };
      return c.every(2, 45, () => {
        if (!c.inv) {
          if (!narrow(c.at)) return;
          c.fx(c.me, 'resistance', 3, 2);
          return c.heal(c.me, 1);
        }
        for (const e of c.foes(14)) {
          const under = up(cell(e.location), -1);
          if (SIDES.every((s) => !c.free(plus(under, s.x, 0, s.z)))) c.fx(e, 'slowness', 3, 3);
        }
        return undefined;
      });
    },
  ],
  [
    'IFC',
    'Luz Refletida',
    'Lux Repercussa',
    'Um raio sai dos seus olhos e, ao bater na parede, no chão ou no teto, reflete e segue, até cinco vezes, 48 blocos ao todo: cada inimigo a menos de 2 blocos do caminho sofre 10, uma vez.',
    'O anjo recebe a luz e a passa adiante: ele é o meio, não a fonte.',
    'O raio refletido cura 6 de cada um dos seus que encontrar.',
    16,
    9,
    (c) => {
      let p = up(c.at, 1.6);
      let way = { ...c.look };
      let bounces = 0;
      const lit = new Set<string>([c.inv ? '' : c.me.id]);
      for (let i = 0; i < 96 && bounces <= 5; i += 1) {
        const next = plus(p, way.x / 2, way.y / 2, way.z / 2);
        if (!c.free(next)) {
          bounces += 1;
          way = {
            x: c.free(plus(p, way.x / 2, 0, 0)) ? way.x : -way.x,
            y: c.free(plus(p, 0, way.y / 2, 0)) ? way.y : -way.y,
            z: c.free(plus(p, 0, 0, way.z / 2)) ? way.z : -way.z,
          };
          if (!c.free(plus(p, way.x / 2, way.y / 2, way.z / 2))) {
            way = { x: -way.x, y: -way.y, z: -way.z };
          }
          c.spark('star', p);
          continue;
        }
        p = next;
        if (i % 2 === 0) c.spark('crit', p);
        const near = c.inv
          ? c.folk(1.8, p).filter((f) => dist(f.location, p) < 2.2)
          : c.foes(1.8, p);
        for (const e of near) {
          if (lit.has(e.id) || (c.inv && i < 8 && e.id === c.me.id)) continue;
          lit.add(e.id);
          if (c.inv) c.heal(e, 6);
          else c.hurt(e, 10);
        }
      }
    },
  ],
  [
    'IFD',
    'Centro do Mundo',
    'Umbilicus Mundi',
    'O mundo tem um centro (x 0, z 0), e quanto mais perto dele, mais mana o eixo do céu lhe dá: 50 a menos de 100 blocos, e 5 a menos a cada 200, nunca menos de 6. Diz também a distância e o lado.',
    'Todo mapa verdadeiro tem um meio, e o céu gira em torno dele.',
    'Quanto mais longe do centro, mais leve: Velocidade e Salto por 60 s, um grau a cada 1000 blocos, até três.',
    4,
    90,
    (c) => {
      if (c.dim !== 'overworld') return c.fail('Este lugar não tem centro.');
      const far = Math.hypot(c.at.x, c.at.z);
      if (c.inv) {
        const grade = Math.min(3, Math.floor(far / 1000));
        if (grade < 1) return c.fail(`Faltam ${Math.ceil(1000 - far)} blocos.`);
        c.fx(c.me, 'speed', 60, grade);
        return c.fx(c.me, 'jump_boost', 60, grade);
      }
      c.addMana(Math.max(6, 50 - Math.floor(Math.max(0, far - 100) / 200) * 5));
      const ns = c.at.z > 0 ? 'norte' : 'sul';
      const ew = c.at.x > 0 ? 'oeste' : 'leste';
      return c.say(
        `O centro fica a ${Math.round(far)} blocos, ${Math.abs(c.at.z) > Math.abs(c.at.x) ? ns : ew}.`,
      );
    },
  ],
  [
    'IFE',
    'Quem Está no Meio Apanha',
    'Medius Vapulat',
    'Por 40 s, se houver outro inimigo entre você e quem o fere, é o do meio que leva o golpe ou a flecha, inteiro, no seu lugar.',
    'O homem que se mete entre dois outros acaba sabendo a verdade dos dois.',
    'O seu golpe é que passa pelo do meio: o primeiro inimigo atrás do golpeado, a até 6 blocos, sofre o mesmo.',
    14,
    38,
    (c) => {
      const between = (a: Vec, b: Vec, e: Being): boolean => {
        const all = dist(a, b);
        const d = dist(a, e.location);
        return d > 0.5 && d < all && dist(mid(a, b, d / Math.max(0.1, all)), e.location) < 1.6;
      };
      if (c.inv) {
        return c.when('strike', 40, (ev) => {
          const hit = ev.e;
          if (!hit) return;
          const far = Math.max(0.5, dist(hit.location, c.at));
          const end = mid(c.at, hit.location, (far + 6) / far);
          const next = c
            .foes(6, hit.location)
            .filter((e) => e.id !== hit.id && between(hit.location, end, e))[0];
          const { n } = ev;
          if (next) c.after(0, () => c.hurt(next, n));
        });
      }
      return c.when('hurt', 40, (ev) => {
        const from = ev.e;
        if (!from) return;
        const shield = c.foes(16).find((e) => e.id !== from.id && between(c.at, from.location, e));
        if (!shield) return;
        ev.stop();
        const { n } = ev;
        c.after(0, () => c.hurt(shield, n));
      });
    },
  ],
  [
    'IFF',
    'Anamorfose',
    'Anamorphosis',
    'Uma imagem aparece despedaçada no ar, e só de um lugar ela se vê inteira. Ache esse lugar em 45 s (o texto diz se ela se junta ou se desfaz) e receba 22 de experiência e 30 de mana.',
    'A imagem está certa: quem precisa se mover até o ponto de vista certo é você.',
    'Você é que fica despedaçado: por 20 s, enquanto estiver em movimento, nenhum golpe dado de mais de 4 blocos o acerta.',
    8,
    50,
    (c) => {
      if (c.inv) {
        let last = c.at;
        let moving = false;
        c.every(0.5, 40, () => {
          moving = dist(c.at, last) > 0.3;
          last = c.at;
        });
        return c.when('hurt', 20, (ev) => {
          if (moving && ev.e && dist(ev.e.location, c.at) > 4) ev.stop();
        });
      }
      const spots = ring(c.at, 6, 12)
        .map((p) => c.ground(p, 3))
        .filter((p): p is Vec => p !== null);
      const secret = spots[Math.floor(Math.random() * spots.length)];
      if (!secret) return c.fail('Falta espaço em volta.');
      const eye = up(secret, 1.6);
      const heart = up(c.at, 2);
      const picture = ring(heart, 1.2, 10).map((p, i) => mid(eye, p, 0.5 + ((i * 7) % 10) / 12));
      let last = dist(c.at, secret);
      return c.every(1, 45, () => {
        for (const p of picture) c.spark('star', p);
        const now = dist(c.at, secret);
        if (now < 1.6) {
          c.xp(22);
          c.addMana(30);
          c.say('Inteira!');
          return false;
        }
        if (Math.abs(now - last) > 0.3) c.say(now < last ? '§aEla se junta.' : '§cEla se desfaz.');
        last = now;
        return true;
      });
    },
  ],
  [
    'IFG',
    'No Meio do Rebanho',
    'In Medio Gregis',
    'Por 60 s, enquanto houver animais ou aliados em três dos quatro lados à sua volta, a até 7 blocos, você sofre só um quarto de cada golpe.',
    'O lobo nunca alcança a ovelha do centro.',
    'O cerco: se os seus animais e aliados cercarem o inimigo mirado por três lados, a até 7 blocos dele, ele não se move, e seus golpes nele somam 6. Dura 30 s.',
    11,
    50,
    (c) => {
      const sides = (heart: Vec): number => {
        const quarters = new Set<number>();
        for (const e of [...c.beasts(7, heart), ...c.folk(7, heart)]) {
          const x = e.location.x - heart.x;
          const z = e.location.z - heart.z;
          if (Math.hypot(x, z) < 0.6 || Math.hypot(x, z) > 7) continue;
          quarters.add(Math.floor(((Math.atan2(z, x) / Math.PI + 1) * 2) % 4));
        }
        return quarters.size;
      };
      if (!c.inv) {
        return c.when('hurt', 60, (ev) => {
          if (ev.e && sides(c.at) >= 3) ev.n /= 4;
        });
      }
      const e = c.foe();
      if (!e) return c.fail('A quem cercar?');
      let shut = false;
      c.every(1, 30, () => {
        const n = c.now(e);
        shut = n !== null && sides(n.location) >= 3;
        if (shut) c.halt(n);
        return n !== null;
      });
      return c.when('strike', 30, (ev) => {
        if (shut && ev.e?.id === e.id) ev.n += 6;
      });
    },
  ],
  [
    'IFH',
    'Pólen no Vento',
    'Pollen in Vento',
    'Cada flor a até 8 blocos manda seu pólen à plantação verde mais próxima dela, a até 6 blocos, que amadurece por inteiro: uma flor, uma planta.',
    'Entre a flor e o fruto há um meio que quase ninguém vê.',
    'Cada planta madura a até 8 blocos faz abrir uma flor na relva livre mais próxima, até dez.',
    13,
    25,
    (c) => {
      if (c.inv) {
        const kinds = ['poppy', 'dandelion', 'azure_bluet', 'oxeye_daisy', 'cornflower'];
        const beds = c
          .find(['minecraft:grass_block'], 8, up(c.at, -1), 90)
          .filter((p) => c.type(up(p)) === 'minecraft:air');
        const ripe = c.find('crop', 8, c.at, 40).filter((p) => c.ripe(p));
        let n = 0;
        for (const p of ripe.slice(0, 10)) {
          beds.sort((a, b) => dist(a, p) - dist(b, p));
          const bed = beds.shift();
          if (bed && c.turn(up(bed), kinds[n % kinds.length] ?? 'poppy')) n += 1;
        }
        return n > 0 ? undefined : c.fail('Falta planta madura ou relva livre.');
      }
      const flowers = c.find('flower', 8, c.at, 30);
      const done = new Set<string>();
      for (const f of flowers) {
        const p = c
          .find('crop', 6, f, 40)
          .find((x) => !c.ripe(x) && !done.has(`${x.x} ${x.y} ${x.z}`));
        if (!p) continue;
        done.add(`${p.x} ${p.y} ${p.z}`);
        c.beam('dust', f, p);
        c.ripen(p, 7);
      }
      return done.size > 0 ? undefined : c.fail('Falta flor perto de planta verde.');
    },
  ],
  [
    'IFI',
    'Prisma',
    'Prisma',
    'Mire um vidro: a luz o atravessa e se abre em sete cores, uma para cada um dos sete seres mais próximos dele, a até 14 blocos. Aos inimigos, vermelho queima, laranja fere, amarelo cega, verde envenena, azul trava, anil enfraquece, violeta ergue; aos seus, toda cor cura 6.',
    'Newton pôs um vidro no meio do caminho, e a luz contou o que era.',
    'As sete cores voltam ao branco: cada bloco de vidro a até 4 blocos do mirado, até sete, cura 2 de você.',
    15,
    14,
    (c) => {
      const glass = c.is(c.spot, 'glass') ? c.spot : c.find('glass', 3, c.spot, 1)[0];
      if (!glass) return c.fail('Falta um vidro na mira.');
      if (c.inv) {
        const panes = c.find('glass', 4, glass, 7);
        for (const p of panes) c.beam('star', p, c.at);
        return c.heal(c.me, panes.length * 2);
      }
      const near = [...c.foes(14, glass), ...c.folk(14, glass)]
        .filter((e) => dist(e.location, glass) <= 14)
        .sort((a, b) => dist(a.location, glass) - dist(b.location, glass))
        .slice(0, 7);
      if (near.length === 0) return c.fail('Não há ninguém para receber a luz.');
      const colours: readonly ((e: Being) => void)[] = [
        (e) => c.burn(e, 6),
        (e) => c.hurt(e, 9),
        (e) => c.fx(e, 'blindness', 8),
        (e) => c.fx(e, 'poison', 8, 2),
        (e) => c.fx(e, 'slowness', 8, 6),
        (e) => c.fx(e, 'weakness', 10, 4),
        (e) => c.fx(e, 'levitation', 3, 3),
      ];
      near.forEach((e, i) => {
        c.beam('star', glass, e.location);
        if (e.isHostile) colours[i]?.(e);
        else c.heal(e, 6);
      });
      return undefined;
    },
  ],
  [
    'IFK',
    'Entre o Martelo e a Bigorna',
    'Inter Malleum et Incudem',
    'Por 45 s, o golpe dado num inimigo que tenha parede ou bloco logo atrás de si soma 9: não há para onde a força escape.',
    'O ferro diz a verdade quando está no meio dos dois.',
    'Você é a bigorna: com parede logo atrás de você, cada golpe fere só um terço.',
    12,
    38,
    (c) => {
      const backed = (from: Vec, e: Vec): boolean => {
        const way = flat({ x: e.x - from.x, y: 0, z: e.z - from.z });
        return [1, 1.6].some((d) => !c.free(plus(e, way.x * d, 0.5, way.z * d)));
      };
      if (c.inv) {
        return c.when('hurt', 45, (ev) => {
          if (ev.e && backed(ev.e.location, c.at)) ev.n /= 3;
        });
      }
      return c.when('strike', 45, (ev) => {
        if (!ev.e || !backed(c.at, ev.e.location)) return;
        ev.n += 9;
        c.sound('random.anvil_land', 1.1);
      });
    },
  ],

  // ── IG·: truth at the End ─────────────────────────────────────────────────
  [
    'IGB',
    'O Véu se Rasgou',
    'Velum Scissum Est',
    'A parede mirada se rasga de alto a baixo: uma fenda de um bloco de largura, até 10 de altura e 4 de fundo, por 20 s. Vê-se e passa-se do outro lado.',
    'Consumado tudo, o véu do templo se partiu em dois, de alto a baixo.',
    'Desce um véu: uma cortina de lã branca, de 7 por 4, separa você do que está à sua frente, por 25 s.',
    13,
    15,
    (c) => {
      const way = flat(c.look);
      const deep =
        Math.abs(way.x) > Math.abs(way.z)
          ? { x: Math.sign(way.x), z: 0 }
          : { x: 0, z: Math.sign(way.z) };
      let n = 0;
      if (c.inv) {
        const foot = cell(c.ahead(3));
        for (let s = -3; s <= 3; s += 1) {
          for (let h = 0; h < 4; h += 1) {
            if (c.temp(plus(foot, deep.z * s, h, deep.x * s), 'white_wool', 25)) n += 1;
          }
        }
        return n > 0 ? undefined : c.fail('Não há lugar para o véu.');
      }
      if (c.free(c.spot)) return c.fail('Mire a parede.');
      let top = cell(c.spot);
      for (let i = 0; i < 9 && !c.free(up(top)); i += 1) top = up(top);
      for (let h = 0; h < 10; h += 1) {
        for (let d = 0; d < 4; d += 1) {
          const p = plus(top, deep.x * d, -h, deep.z * d);
          if (p.y >= Math.floor(c.at.y) && c.veil(p, 'air', 20)) n += 1;
        }
      }
      return n > 0 ? undefined : c.fail('Essa parede não se rasga.');
    },
  ],
  [
    'IGC',
    'Recado Urgente',
    'Nuntius Properans',
    'Mire longe, entre 12 e 48 blocos: há um recado a entregar lá, e o tempo é curto (1 s a cada 4 blocos, mais 3). Se chegar a 3 blocos do lugar no prazo, 1 de experiência por 2 blocos e Velocidade 2 por 30 s.',
    'O mensageiro só é verdadeiro quando chega.',
    'Nem antes, nem depois: dê o mesmo passeio e chegue no segundo exato em que a conta acaba, com folga de 1 s, para o dobro do prêmio.',
    8,
    25,
    (c) => {
      const goal = c.gaze(48);
      const far = goal ? dist(goal, c.at) : 0;
      if (!goal || far < 12) return c.fail('Mire um lugar entre 12 e 48 blocos.');
      const limit = Math.ceil(far / 4) + 3;
      const prize = (): void => {
        c.xp(Math.floor(far / 2) * (c.inv ? 2 : 1));
        c.fx(c.me, 'speed', 30, 2);
        c.say('Entregue!');
      };
      return c.every(0.5, limit * 2 + 3, (beat) => {
        const left = limit - (beat + 1) / 2;
        const there = dist(c.at, goal) <= 3;
        c.beam('star', goal, up(goal, 6));
        c.say(`${Math.max(0, Math.ceil(left))} s`);
        if (!there) {
          if (left <= (c.inv ? -1 : 0)) c.say('O recado chegou tarde.');
          return left > (c.inv ? -1 : 0);
        }
        if (c.inv && left > 1) return true;
        prize();
        return false;
      });
    },
  ],
  [
    'IGD',
    'O Raio Verde',
    'Radius Viridis',
    'No instante em que o sol se põe (o último minuto do dia), olhe para ele no horizonte, a oeste, e conjure: o raio verde dá 30 de experiência e Regeneração por 60 s. Uma vez por dia.',
    'Dizem que quem vê o último raio do sol não se engana mais sobre o próprio coração.',
    'O primeiro raio: no primeiro minuto do dia, olhando para leste, cura tudo e dá Força por 2 min.',
    5,
    10,
    (c) => {
      const right = c.inv ? c.time < 1200 || c.time > 23200 : c.time >= 11800 && c.time <= 13000;
      if (!right || c.dim !== 'overworld')
        return c.fail(c.inv ? 'Só ao nascer do sol.' : 'Só ao pôr do sol.');
      if (eastward(c.look) * (c.inv ? 1 : -1) < 0.85)
        return c.fail(c.inv ? 'Olhe para leste.' : 'Olhe para oeste.');
      if (c.sky !== 'Clear' || c.skylight(up(c.at)) < 14)
        return c.fail('O horizonte está coberto.');
      if (c.recall('raio') === c.day) return c.fail('Só uma vez por dia.');
      c.store('raio', c.day);
      c.beam(c.inv ? 'star' : 'leaf', c.ahead(16), c.at);
      if (c.inv) {
        c.heal(c.me, 40);
        return c.fx(c.me, 'strength', 120);
      }
      c.xp(30);
      return c.fx(c.me, 'regeneration', 60);
    },
  ],
  [
    'IGE',
    'Balanço Final',
    'Rationes Extremae',
    'Por 2 min, soma o dano que você dá e o que recebe. No fim, diz os dois números, e a diferença a seu favor vira experiência: 1 para cada 3, até 40.',
    'No fim se fecham as contas, e o homem fica sabendo o que fez.',
    'Se a diferença for contra você, é ela que volta: 1 de vida para cada 2, até 20.',
    8,
    110,
    (c) => {
      let gave = 0;
      let took = 0;
      c.when('strike', 119, (ev) => {
        if (ev.e?.isHostile) gave += ev.n;
      });
      c.when('hurt', 119, (ev) => {
        took += ev.n;
      });
      return c.after(120, () => {
        c.tell(`Balanço: você deu ${Math.round(gave)} e recebeu ${Math.round(took)}.`);
        if (c.inv) c.heal(c.me, Math.min(20, Math.max(0, (took - gave) / 2)));
        else c.xp(Math.min(40, Math.max(0, Math.floor((gave - took) / 3))));
      });
    },
  ],
  [
    'IGF',
    'Três Finais',
    'Tres Exitus',
    'A história do inimigo mirado acaba em 12 s, e o fim depende de onde ele estiver: na água, afoga-se em 18; no escuro (luz abaixo de 6), o medo o trava por 20 s; no claro, arde em 9 por 6 s. Empurre-o para o fim que você quer.',
    'O fim de uma história diz do que ela tratava.',
    'A história é a sua: em 12 s, na água você cura 12; no escuro fica invisível por 30 s; no claro ganha Força por 30 s.',
    13,
    22,
    (c) => {
      const e = c.inv ? c.me : c.foe();
      if (!e) return c.fail('De quem é a história?');
      return c.every(1, 12, (beat) => {
        const n = c.inv ? c.me : c.now(e);
        if (!n) return false;
        const wet = n.inWater === true || c.is(n.location, 'water');
        const dark = c.light(n.location) < 6;
        c.say(`${11 - beat}: ${wet ? 'água' : dark ? 'escuro' : 'claro'}`);
        if (beat < 11) return true;
        if (c.inv) {
          if (wet) c.heal(n, 12);
          else c.fx(n, dark ? 'invisibility' : 'strength', 30);
        } else if (wet) c.hurt(n, 18);
        else if (dark) c.fx(n, 'slowness', 20, 7);
        else {
          c.hurt(n, 9, 'fire');
          c.burn(n, 6);
        }
        return false;
      });
    },
  ],
  [
    'IGG',
    'Cada Bicho Dá do Seu',
    'Suum Quisque Animal Dat',
    'Cada animal adulto a até 10 blocos entrega aquilo para que serve, sem ser ferido: a vaca, couro; o porco, um cogumelo que desenterrou; o coelho, uma cenoura escondida; a cabra e o cavalo, trigo; o gato, linha; a abelha, favo.',
    'O fim de cada criatura diz a verdade sobre ela, e não é a faca.',
    'Cada animal recebe do seu: gasta um trigo da mochila por animal, até oito, e cada um se cura por inteiro.',
    10,
    90,
    (c) => {
      const herd = c.beasts(10).filter((e) => !e.isBaby);
      if (c.inv) {
        let n = 0;
        for (const e of herd.filter((x) => share(x) < 1)) {
          if (n >= 8 || !c.take('wheat')) break;
          c.heal(e, 60);
          n += 1;
        }
        return n > 0 ? undefined : c.fail('Falta trigo, ou ninguém precisa.');
      }
      const gifts: readonly (readonly [RegExp, string])[] = [
        [/cow|mooshroom/, 'leather'],
        [/pig$/, 'brown_mushroom'],
        [/rabbit/, 'carrot'],
        [/goat|horse|donkey|mule/, 'wheat'],
        [/cat|ocelot|fox/, 'string'],
        [/bee$/, 'honeycomb'],
      ];
      let n = 0;
      for (const e of [...herd, ...c.folk(10).filter((f) => f.isTamed)]) {
        const gift = gifts.find(([kind]) => kind.test(e.typeId))?.[1];
        if (!gift) continue;
        c.item(gift, e.location);
        n += 1;
      }
      return n > 0 ? undefined : c.fail('Nenhum animal ali tem o que dar.');
    },
  ],
  [
    'IGH',
    'Da Flor, o Fruto',
    'Ex Flore Fructus',
    'Toda flor quer dar fruto: as flores a até 5 blocos, até seis, viram pés de fruta vermelha.',
    'Só no fim se sabe o que a flor prometia.',
    'O pé de fruta volta à flor: os que houver a até 5 blocos viram papoulas, e cada um dá duas frutas.',
    11,
    30,
    (c) => {
      if (c.inv) {
        const bushes = c.find(['minecraft:sweet_berry_bush'], 5, c.at, 12);
        if (bushes.length === 0) return c.fail('Não há pé de fruta.');
        for (const p of bushes) if (c.turn(p, 'poppy')) c.give('sweet_berries', 2);
        return;
      }
      const flowers = c.find('flower', 5, c.at, 6);
      const n = flowers.filter((p) => c.turn(p, 'sweet_berry_bush')).length;
      return n > 0 ? undefined : c.fail('Não há flores por perto.');
    },
  ],
  [
    'IGI',
    'Queda dos Corpos',
    'Casus Corporum',
    'O que está solto no ar, sem nada embaixo, cai: cada bloco de pedra, terra, madeira ou folha a até 6 do ponto mirado que não toque chão nem parede desce até o primeiro apoio.',
    'Todo corpo procura o seu fim, que é o lugar de baixo.',
    'O contrário por 20 s: um bloco de chão, 3 por 3, sobe 4 blocos no ponto mirado, com quem estiver em cima.',
    12,
    15,
    (c) => {
      if (c.inv) {
        const floor = square(up(c.top, -1), 1);
        const riders = [...c.foes(2, c.top), ...c.folk(2, c.top)].filter(
          (e) => dist(e.location, c.top) < 2.2,
        );
        let n = 0;
        for (const p of floor) {
          const kind = bare(c.type(p));
          if (!kind || c.free(p) || c.is(p, 'water')) continue;
          for (let h = 1; h <= 4; h += 1) if (c.temp(up(p, h), 'dirt', 20)) n += 1;
        }
        if (n === 0) return c.fail('Esse chão não sobe.');
        for (const e of riders) c.move(e, up(e.location, 4.2));
        return;
      }
      const groups: readonly BlockGroup[] = ['stone', 'soil', 'log', 'leaf', 'sand'];
      const loose = groups
        .flatMap((g) => c.find(g, 6, c.spot, 60))
        .filter(
          (p) =>
            c.free(up(p, -1)) && c.free(up(p)) && SIDES.every((s) => c.free(plus(p, s.x, 0, s.z))),
        );
      let n = 0;
      for (const p of loose) {
        let down = up(p, -1);
        while (c.free(up(down, -1)) && p.y - down.y < 24) down = up(down, -1);
        const kind = bare(c.type(p));
        if (c.wipe(p) && c.turn(down, kind)) n += 1;
      }
      return n > 0 ? c.say(`${n} bloco(s) caíram.`) : c.fail('Nada está solto ali.');
    },
  ],
  [
    'IGK',
    'Causa Final',
    'Causa Finalis',
    'O que você segura cumpre sozinho o fim para que foi feito, no melhor lugar a até 7 blocos: a tocha ilumina o canto mais escuro, a semente se planta, a picareta tira o minério, a espada fere, o machado derruba, a enxada colhe, a tesoura tosquia, a comida alimenta, o pó de osso aduba.',
    'Pergunte a cada instrumento para que serve, e ele dirá o que é.',
    'É o que está na outra mão que cumpre o seu fim.',
    9,
    3,
    (c) => {
      const tool = c.inv ? c.off : c.hand;
      const slot = c.inv ? 'off' : 'hand';
      const kind = bare(tool?.typeId ?? '');
      if (!kind) return c.fail('A mão está vazia.');
      const none = (): void => c.fail('Aqui não há em que usá-lo.');
      if (/torch|lantern/.test(kind)) {
        const spots = ring(c.at, 5, 12)
          .concat(ring(c.at, 2.5, 6))
          .map((p) => c.ground(p, 3))
          .filter((p): p is Vec => p !== null)
          .sort((a, b) => c.light(a) - c.light(b));
        return spots[0] && c.take(kind) ? void c.turn(spots[0], kind) : none();
      }
      const sown = {
        wheat_seeds: 'wheat',
        carrot: 'carrots',
        potato: 'potatoes',
        beetroot_seeds: 'beetroot',
      }[kind];
      if (sown) {
        const bed = c.find('farmland', 7, up(c.at, -1), 60).find((p) => c.free(up(p)));
        if (bed && c.take(kind)) return void c.turn(up(bed), sown);
      }
      if (/bread|apple|cooked|carrot|potato|cookie|melon_slice|beef|cod|salmon/.test(kind)) {
        return c.food < 20 && c.take(kind) ? c.feed(6) : none();
      }
      if (kind === 'bone_meal') {
        const p = c.find('crop', 7, c.at, 60).find((x) => !c.ripe(x));
        return p && c.take(kind) ? void c.ripen(p, 3) : none();
      }
      if (kind === 'shears') {
        const sheep = c.beasts(7).find((e) => c.shear(e));
        return sheep ? void c.wear(1, slot) : none();
      }
      if (kind.endsWith('_pickaxe')) {
        const ore = c.find('ore', 7, c.at, 1)[0];
        return ore && c.dig(ore) ? void c.wear(1, slot) : none();
      }
      if (kind.endsWith('_axe')) {
        const n = c.fell(c.find('log', 7, c.at, 1)[0]);
        return n > 0 ? void c.wear(n, slot) : none();
      }
      if (kind.endsWith('_hoe')) {
        const ripe = c.find('crop', 7, c.at, 60).filter((p) => c.reap(p));
        return ripe.length > 0 ? void c.wear(1, slot) : none();
      }
      if (kind.endsWith('_sword')) {
        const e = c.foes(7)[0];
        return e && c.hurt(e, 9) ? void c.wear(1, slot) : none();
      }
      if (kind === 'bow' || kind === 'arrow') {
        const e = c.foes(7)[0];
        return e && c.take('arrow') ? void c.hurt(e, 8) : none();
      }
      return c.fail('Não sei para que isto serve.');
    },
  ],

  // ── IH·: truth ever greater ───────────────────────────────────────────────
  [
    'IHB',
    'Convém que Ele Cresça',
    'Illum Oportet Crescere',
    'Um círculo de luz de 3 blocos nasce em você por 30 s. Cada vez que você se inclina (agachar), diminui 2 de vida, e o círculo cresce 2 blocos, até 15: quem nele for inimigo sofre 3 por segundo.',
    'João disse: convém que Ele cresça e que eu diminua.',
    'O círculo cresce do mesmo modo, mas cura: 1 por segundo para cada aliado dentro dele, menos você.',
    16,
    40,
    (c) => {
      let r = 3;
      const heart = c.at;
      c.when('sneak', 30, () => {
        if (r < 15 && c.bleed(2) > 0) r += 2;
      });
      return c.every(1, 30, () => {
        c.circle('star', heart, r);
        if (c.inv) {
          for (const f of c.folk(r, heart).slice(1)) c.heal(f, 1);
        } else for (const e of c.foes(r, heart)) c.hurt(e, 3);
      });
    },
  ],
  [
    'IHC',
    'Calcar o Dragão',
    'Conculcabis Draconem',
    'Por 60 s, cair em cima de um inimigo o esmaga: 4 de dano por bloco de queda, até 32, e a queda não fere você. Errando o alvo, vale o chão.',
    'Miguel, de pé sobre o dragão; e o salmo: calcarás o leão e a serpente.',
    'Cair em cima de um animal ou aliado o devolve ao ar, dois terços da altura, sem ferir ninguém.',
    14,
    45,
    (c) => {
      let peak = c.at.y;
      let foot = false;
      c.every(0.5, 120, () => {
        const grounded = c.me.onGround !== false;
        if (!grounded) {
          peak = Math.max(peak, c.at.y);
          foot = true;
          return;
        }
        const fall = peak - c.at.y;
        if (foot && fall >= 2) {
          if (c.inv) {
            const soft = [...c.beasts(2), ...c.folk(2).slice(1)][0];
            if (soft) c.fling(c.me, { x: 0, y: 1, z: 0 }, 0, Math.min(2, 0.35 + fall * 0.09));
          } else {
            const under = c.foes(2.2)[0];
            if (under) {
              c.hurt(under, Math.min(32, Math.floor(fall) * 4));
              c.circle('crit', under.location, 1.2);
            }
          }
        }
        foot = false;
        peak = c.at.y;
      });
      return c.when('hurt', 60, (ev) => {
        if (ev.kind !== 'fall') return;
        const soft = c.inv ? [...c.beasts(2.2), ...c.folk(2.2).slice(1)] : c.foes(2.2);
        if (soft.length > 0) ev.stop();
      });
    },
  ],
  [
    'IHD',
    'Estrela Nova',
    'Stella Nova',
    'Uma estrela se acende 6 blocos acima do ponto mirado e cresce por até 10 s. Agache-se para soltá-la: 4 de dano por segundo esperado, a até 6 blocos. Mas, se você for ferido antes, ela se apaga.',
    'Tycho viu uma estrela onde não havia: a verdade cresce no céu à vista de todos.',
    'A estrela cresce para iluminar: cada segundo de espera acende mais um lugar em volta, por 3 min.',
    16,
    18,
    (c) => {
      const star = up(c.top, 6);
      let n = 0;
      let out = false;
      const burst = (): void => {
        if (out) return;
        out = true;
        if (c.inv) {
          for (const p of ring(c.top, 5, Math.max(1, n)))
            c.temp(up(c.ground(p, 4) ?? p), 'light_block_15', 180);
        } else {
          c.beam('flame', star, c.top);
          for (const e of c.foes(6, c.top)) c.hurt(e, n * 4);
        }
        c.end();
      };
      c.every(1, 10, () => {
        n += 1;
        c.circle('star', star, n / 5);
        c.say(`${n}`);
        if (n === 10) burst();
      });
      c.when('sneak', 11, burst);
      if (!c.inv)
        c.when('hurt', 11, () => {
          if (out) return;
          out = true;
          c.say('A estrela se apagou.');
          c.end();
        });
    },
  ],
  [
    'IHE',
    'O Rei Está Nu',
    'Rex Nudus Est',
    'Diz em voz alta a verdade sobre o maior: o inimigo de mais vida, a até 16 blocos, perde todos os efeitos bons, e por 15 s os outros fogem dele e o deixam sozinho.',
    'No conto, bastou uma criança dizer o que todos os homens viam.',
    'A corte se revolta: por 15 s, os outros inimigos ali atacam o maior.',
    14,
    45,
    (c) => {
      const court = c.foes(16);
      const king = [...court].sort(
        (a, b) => (b.health?.current ?? 0) - (a.health?.current ?? 0),
      )[0];
      if (!king || court.length < 2) return c.fail('Falta o rei ou falta a corte.');
      for (const x of c.effects(king)) if (!HARMFUL.test(x.id)) c.unfx(king, x.id);
      c.title(king, 'O Rei Nu', 15);
      return c.every(1.5, 10, () => {
        const now = c.now(king);
        if (!now) return false;
        for (const e of c.foes(16, now.location)) {
          if (e.id === king.id) continue;
          if (c.inv) c.provoke(e, now);
          else if (dist(e.location, now.location) < 12) c.push(e, now.location, 0.9, 0.2);
        }
        return true;
      });
    },
  ],
  [
    'IHF',
    'História de Pescador',
    'Fabula Piscatoris',
    'Por 40 s, a cada agachada o peixe da sua história cresce um; pule para encerrar e levá-los. Mas, a cada aumento, cresce um décimo a chance de ninguém acreditar mais, e aí você fica sem nada.',
    'Quem aumenta um ponto por conto acaba perdendo o peixe.',
    'Contar a menos: começa com oito peixes; cada agachada desiste de um e rende 2 de experiência; pular leva o resto.',
    7,
    50,
    (c) => {
      let fish = c.inv ? 8 : 0;
      let over = false;
      c.when('sneak', 40, () => {
        if (over) return;
        if (c.inv) {
          fish -= 1;
          c.xp(2);
          c.say(`${fish} peixe(s).`);
          if (fish <= 0) over = true;
          return;
        }
        fish += 1;
        if (Math.random() < (fish - 1) / 10) {
          over = true;
          return c.say('Ninguém acreditou. Lá se foi o peixe.');
        }
        c.say(`${fish} peixe(s), deste tamanho!`);
      });
      return c.when('jump', 40, () => {
        if (over || fish <= 0) return;
        over = true;
        c.give('cod', fish);
        c.say(`${fish} peixe(s) no cesto.`);
      });
    },
  ],
  [
    'IHG',
    'O Grande Come o Pequeno',
    'Maior Minorem Vorat',
    'Por 18 s, a cada 3 s o maior inimigo a até 14 blocos devora um pedaço do menor: 8 de dano. E a cada bocado fica mais pesado e lento.',
    'Peixe grande come peixe pequeno, e essa verdade todo bicho conhece.',
    'Os pequenos se juntam contra o grande: a cada 3 s, ele sofre 2 por cada outro inimigo ali.',
    14,
    30,
    (c) => {
      const size = (e: Being): number => e.health?.current ?? 0;
      if (c.foes(14).length < 2) return c.fail('São precisos ao menos dois.');
      let bites = 0;
      return c.every(3, 6, () => {
        const all = c.foes(14).sort((a, b) => size(b) - size(a));
        const big = all[0];
        const small = all[all.length - 1];
        if (!big || !small || big.id === small.id) return false;
        if (c.inv) {
          c.hurt(big, (all.length - 1) * 2);
          for (const e of all.slice(1)) c.beam('crit', e.location, big.location);
          return true;
        }
        bites += 1;
        c.beam('crit', big.location, small.location);
        c.pull(small, big.location, 0.6);
        c.hurt(small, 8);
        c.fx(big, 'slowness', 8, Math.min(6, bites));
        return true;
      });
    },
  ],
  [
    'IHH',
    'Árvore Maior',
    'Arbor Maior',
    'A árvore mirada cresce 4 blocos de tronco e ganha copa nova no alto, para sempre. Gasta 2 pós de osso. Pode ser repetido até 24 de altura.',
    'A árvore verdadeira nunca acaba de crescer.',
    'Cresce para os lados: a copa ganha uma volta a mais de folhas, à altura do topo.',
    12,
    8,
    (c) => {
      const base = c.is(c.spot, 'log') ? cell(c.spot) : c.find('log', 3, c.spot, 1)[0];
      if (!base) return c.fail('Mire uma árvore.');
      let foot = base;
      while (c.is(up(foot, -1), 'log')) foot = up(foot, -1);
      let top = base;
      while (c.is(up(top), 'log') && top.y - foot.y < 40) top = up(top);
      const wood = bare(c.type(base));
      const leaf = bare(c.type(c.find('leaf', 4, top, 1)[0])) || 'oak_leaves';
      if (c.count('minecraft:bone_meal') < 2) return c.fail('São precisos 2 pós de osso.');
      let n = 0;
      if (c.inv) {
        for (const r of [3, 4]) {
          for (const p of ring(top, r, r * 8)) if (c.free(p) && c.turn(cell(p), leaf)) n += 1;
        }
      } else {
        if (top.y - foot.y >= 24) return c.fail('Ela já alcançou a sua altura.');
        for (let h = 1; h <= 4; h += 1) {
          const p = up(top, h);
          if (!c.free(p) && !c.is(p, 'leaf')) break;
          if (c.is(p, 'leaf')) c.wipe(p);
          if (c.turn(p, wood)) n += 1;
        }
        const crown = up(top, n);
        for (const [h, half] of [
          [-1, 2],
          [0, 1],
          [1, 1],
        ] as const) {
          for (const p of square(up(crown, h), half)) {
            const corner = Math.abs(p.x - crown.x) + Math.abs(p.z - crown.z) === half * 2;
            if (!corner && c.free(p)) c.turn(p, leaf);
          }
        }
      }
      if (n === 0) return c.fail('Falta espaço para ela crescer.');
      c.take('bone_meal', 2);
      return undefined;
    },
  ],
  [
    'IHI',
    'Escala dos Metais',
    'Scala Metallorum',
    'Suba a escala conjurando com cada metal na mão, na ordem, em até 2 min entre um e outro: cobre dá Pressa, ferro Resistência, ouro Regeneração, esmeralda Velocidade 2, e o diamante dá tudo de uma vez. Cada degrau dura 60 s. Fora de ordem, recomeça.',
    'Do metal mais baixo ao mais alto, cada degrau supõe o anterior.',
    'Desce a escala: do diamante ao cobre, cada degrau devolve mana: 10, 15, 20, 25 e 30.',
    9,
    3,
    (c) => {
      const scale = ['copper_ingot', 'iron_ingot', 'gold_ingot', 'emerald', 'diamond'];
      const gifts = [
        ['haste', 1],
        ['resistance', 1],
        ['regeneration', 1],
        ['speed', 2],
      ] as const;
      const here = scale.indexOf(bare(c.hand?.typeId ?? ''));
      if (here < 0) return c.fail('Segure cobre, ferro, ouro, esmeralda ou diamante.');
      const step = c.inv ? 4 - here : here;
      const due = Number(c.prior?.step ?? 0);
      if (step !== due) {
        return step === 0
          ? climb()
          : c.fail(
              due > 0
                ? 'Não é esse o próximo degrau.'
                : `Comece por ${c.inv ? 'diamante' : 'cobre'}.`,
            );
      }
      return climb();

      function climb(): void {
        c.bag.step = step === 4 ? 0 : step + 1;
        c.after(120, () => undefined);
        c.sound('note.harp', 0.8 + step * 0.25);
        if (c.inv) c.addMana(10 + step * 5);
        const won = step === 4 ? gifts : gifts.slice(step, step + 1);
        if (!c.inv) for (const [gift, grade] of won) c.fx(c.me, gift, 60, grade);
      }
    },
  ],
  [
    'IHK',
    'Bater o Recorde',
    'Se Ipsum Superare',
    'Quantos blocos você quebra em 30 s? O livro guarda para sempre a sua maior marca. Superá-la dá 10 de experiência e mais 2 por bloco acima dela, até 60.',
    'A medida verdadeira do artífice é ele mesmo, ontem.',
    'O recorde é de golpes: o maior dano num só golpe, em 30 s, com o mesmo prêmio.',
    6,
    40,
    (c) => {
      const key = c.inv ? 'golpe' : 'blocos';
      const best = Number(c.recall(key) ?? 0);
      let now = 0;
      c.say(`Sua marca: ${best}. Valendo!`);
      if (c.inv) {
        c.when('strike', 29, (ev) => {
          if (ev.e?.isHostile) now = Math.max(now, Math.round(ev.n));
        });
      } else {
        c.when('mine', 29, () => {
          now += 1;
        });
      }
      return c.after(30, () => {
        if (now <= best) return c.say(`${now}. A marca continua ${best}.`);
        c.store(key, now);
        c.xp(Math.min(60, 10 + (now - best) * 2));
        return c.say(`§a${now}! Nova marca.`);
      });
    },
  ],

  // ── II·: truth as Equality: the mirror ────────────────────────────────────
  [
    'IIB',
    'Com a Mesma Medida',
    'Eadem Mensura',
    'Por 40 s, cada golpe que você sofrer fere exatamente tanto quanto o último que você deu. Quem bate leve, apanha leve.',
    'Com a medida com que medirdes, sereis medidos.',
    'Cada golpe seu fere exatamente tanto quanto o último que você sofreu, se este foi maior.',
    12,
    38,
    (c) => {
      let gave = 0;
      let took = 0;
      c.when('strike', 40, (ev) => {
        if (c.inv) ev.n = Math.max(ev.n, took);
        gave = ev.n;
      });
      return c.when('hurt', 40, (ev) => {
        if (!c.inv && gave > 0 && ev.e) ev.n = gave;
        took = ev.n;
      });
    },
  ],
  [
    'IIC',
    'Bilocação',
    'Bilocatio',
    'Você passa a estar em dois lugares, aqui e no ponto mirado, a até 40 blocos: por 30 s, cada vez que se agachar, troca de um para o outro.',
    'De alguns santos se conta que foram vistos, à mesma hora, em dois lugares.',
    'A criatura mirada é que é trocada: cada vez que você se agachar, ela passa do lugar onde estava para junto de você, e de volta.',
    16,
    35,
    (c) => {
      if (c.inv) {
        const e = c.aim ?? c.foe();
        if (!e || e.isPlayer) return c.fail('Mire a criatura.');
        const home = e.location;
        let near = false;
        return c.when('sneak', 30, () => {
          near = !near;
          c.move(c.now(e), near ? c.ground(c.ahead(2), 2) : home);
        });
      }
      const goal = c.gaze(40);
      const there = goal ? c.ground(up(goal), 3) : null;
      if (!there) return c.fail('Mire um chão a até 40 blocos.');
      const places: [Vec, Vec] = [c.at, there];
      let here = 0;
      c.every(1, 30, () => c.circle('soul', places[1 - here] ?? there, 0.7));
      return c.when('sneak', 30, () => {
        places[here] = c.at;
        const next = 1 - here;
        if (c.move(c.me, places[next])) here = next;
      });
    },
  ],
  [
    'IID',
    'Espelhos de Siracusa',
    'Specula Syracusana',
    'De dia e a céu aberto, cada espelho a até 8 blocos de você (água, gelo ou vidro ao sol) manda sua luz ao inimigo mirado: 1 de dano por espelho, até 24, e fogo por 6 s se forem dez ou mais.',
    'Arquimedes: o ângulo que chega é igual ao que sai, e muitos espelhos fazem um sol.',
    'De noite, cada espelho reflete uma estrela: 2 de mana cada, até 30.',
    14,
    16,
    (c) => {
      if (c.isDay === c.inv) return c.fail(c.inv ? 'Só à noite.' : 'Só de dia.');
      const e = c.foe();
      if (!c.inv && !e) return c.fail('Falta o alvo.');
      const groups: readonly BlockGroup[] = ['water', 'ice', 'glass'];
      const mirrors = groups
        .flatMap((g) => c.find(g, 8, c.at, 40))
        .filter((p) => c.free(up(p)) && c.skylight(up(p)) > 13)
        .slice(0, 24);
      if (mirrors.length === 0) return c.fail('Não há espelho algum em volta.');
      if (c.inv || !e) return c.addMana(Math.min(30, mirrors.length * 2));
      mirrors.slice(0, 12).forEach((p) => {
        c.beam('star', p, e.location);
      });
      c.hurt(e, mirrors.length, 'fire');
      if (mirrors.length >= 10) c.burn(e, 6);
      return undefined;
    },
  ],
  [
    'IIE',
    'Na Pele do Outro',
    'In Alterius Persona',
    'Por 40 s, os da espécie do inimigo mirado o tomam por um deles: não o ferem. Se você ferir qualquer um deles, a máscara cai.',
    'Ponha-se no lugar do outro, e ele não terá em quem bater.',
    'Os animais é que o tomam por um deles: por 40 s, os que estiverem a até 14 blocos o acompanham, e, com três em volta, inimigo a mais de 5 blocos não o distingue.',
    13,
    45,
    (c) => {
      if (c.inv) {
        return c.every(1, 40, () => {
          const herd = c.beasts(14);
          for (const e of herd) if (dist(e.location, c.at) > 4) c.pull(e, c.at, 0.35);
          if (herd.filter((e) => dist(e.location, c.at) < 6).length < 3) return;
          for (const e of c.foes(20)) if (dist(e.location, c.at) > 5) c.halt(e);
        });
      }
      const e = c.foe();
      if (!e) return c.fail('A máscara de quem?');
      c.say(`Para eles, você é ${bare(e.typeId)}.`);
      c.when('hurt', 40, (ev) => {
        if (ev.e?.typeId === e.typeId) ev.stop();
      });
      return c.when('strike', 40, (ev) => {
        if (ev.e?.typeId !== e.typeId) return;
        c.say('A máscara caiu.');
        c.after(0, () => c.end());
      });
    },
  ],
  [
    'IIF',
    'Caleidoscópio',
    'Caleidoscopium',
    'Por 25 s, cada golpe que você acerta aparece repetido em cinco outros lugares, em roda, à mesma distância de você: os inimigos a até 2 blocos de cada um sofrem o mesmo.',
    'Uma imagem e seis espelhos fazem uma flor.',
    'O golpe acertado é que vira flor de cura: cada ponta cura 2 dos seus que estiverem a até 3 blocos dela.',
    15,
    28,
    (c) =>
      c.when('strike', 25, (ev) => {
        const hit = ev.e;
        if (!hit) return;
        const x = hit.location.x - c.at.x;
        const z = hit.location.z - c.at.z;
        const { n } = ev;
        c.after(0, () => {
          for (let i = 1; i < 6; i += 1) {
            const t = (i * Math.PI) / 3;
            const p = plus(
              c.at,
              x * Math.cos(t) - z * Math.sin(t),
              0,
              x * Math.sin(t) + z * Math.cos(t),
            );
            c.spark('crit', up(p));
            if (c.inv) for (const f of c.folk(3, p)) if (dist(f.location, p) <= 3) c.heal(f, 2);
            if (!c.inv) for (const e of c.foes(2, p)) if (e.id !== hit.id) c.hurt(e, n);
          }
        });
      }),
  ],
  [
    'IIG',
    'A Fera Diante do Espelho',
    'Fera coram Speculo',
    'Por 12 s, o inimigo mirado vê a si mesmo e se ataca: a cada 2 s, sofre 4 dos próprios golpes, e não dá um passo.',
    'O basilisco morria do próprio olhar.',
    'O animal domado mais próximo se vê no espelho e luta por dois: Força 3 e Velocidade por 25 s.',
    13,
    24,
    (c) => {
      if (c.inv) {
        const pet = c.folk(12).find((f) => f.isTamed);
        if (!pet) return c.fail('Falta um animal domado.');
        c.fx(pet, 'strength', 25, 3);
        return c.fx(pet, 'speed', 25);
      }
      const e = c.foe();
      if (!e) return c.fail('Falta a fera.');
      return c.every(1, 12, (beat) => {
        const n = c.now(e);
        c.halt(n);
        if (n) c.spark('star', plus(n.location, 1, 1, 0));
        if (beat % 2 === 1) c.hurt(n, 4);
        return n !== null;
      });
    },
  ],
  [
    'IIH',
    'Jardim Espelhado',
    'Hortus Specularis',
    'As flores, folhagens e plantações à sua frente, a até 6 blocos, nascem iguais do outro lado de você, como num espelho, onde houver terra que as aceite. Um pó de osso para cada quatro.',
    'A natureza gosta de ter dois lados iguais: a folha, a borboleta, o jardim.',
    'Recolhe o jardim: todas as flores a até 6 blocos vêm, inteiras, para a sua mochila.',
    11,
    18,
    (c) => {
      if (c.inv) {
        let n = 0;
        for (const p of c.find('flower', 6, c.at, 40)) {
          const kind = bare(c.type(p));
          if (!c.wipe(p)) continue;
          c.give(kind);
          n += 1;
        }
        return n > 0 ? c.say(`${n} flor(es).`) : c.fail('Não há flores por perto.');
      }
      const way = flat(c.look);
      const axis = Math.abs(way.x) > Math.abs(way.z) ? 'x' : 'z';
      const me = cell(c.at);
      const garden = (['flower', 'crop', 'plant'] as const)
        .flatMap((g) => c.find(g, 6, me, 40))
        .filter((p) => (p[axis] - me[axis]) * way[axis] > 0);
      let n = 0;
      for (const p of garden) {
        const twin = { ...p, [axis]: 2 * me[axis] - p[axis] };
        const kind = bare(c.type(p));
        const under = up(twin, -1);
        const bed = CROPS.test(c.type(p)) ? c.is(under, 'farmland') : c.is(under, 'soil');
        if (!bed || !c.free(twin)) continue;
        if (n % 4 === 0 && !c.take('bone_meal')) break;
        if (c.turn(twin, kind)) n += 1;
      }
      return n > 0 ? undefined : c.fail('Falta planta à frente, terra atrás ou pó de osso.');
    },
  ],
  [
    'III',
    'Espelho da Verdade',
    'Speculum Veritatis',
    'Diante do espelho, tudo a até 10 blocos volta a ser o que é: o aldeão zumbi começa a voltar a ser aldeão, a pedra infestada vira pedra, os invisíveis aparecem, e todo efeito, bom ou mau, cai de cada inimigo, aliado e de você.',
    'Três vezes verdade, três vezes igual: a coisa e a sua imagem coincidem.',
    'O espelho troca os lados: cada inimigo a até 10 blocos passa para o lugar exatamente oposto a ele em relação a você, e fica 2 s sem se achar.',
    26,
    35,
    (c) => {
      if (c.inv) {
        let n = 0;
        for (const e of c.foes(10)) {
          const goal = c.ground(plus(c.at, c.at.x - e.location.x, 0, c.at.z - e.location.z), 5);
          if (!goal || !c.move(e, goal)) continue;
          c.fx(e, 'slowness', 2, 9);
          c.fx(e, 'weakness', 2, 9);
          n += 1;
        }
        return n > 0 ? undefined : c.fail('Não há a quem espelhar.');
      }
      c.circle('star', c.at, 10);
      let n = 0;
      const lies: Record<string, string> = {
        infested_stone: 'stone',
        infested_cobblestone: 'cobblestone',
        infested_stone_bricks: 'stone_bricks',
        infested_mossy_stone_bricks: 'mossy_stone_bricks',
        infested_cracked_stone_bricks: 'cracked_stone_bricks',
        infested_deepslate: 'deepslate',
      };
      for (const p of c.find(
        Object.keys(lies).map((t) => `minecraft:${t}`),
        10,
        c.at,
        40,
      )) {
        if (c.turn(p, lies[bare(c.type(p))] ?? 'stone')) n += 1;
      }
      for (const e of [...c.foes(10), ...c.folk(10)]) {
        if (c.restore(e)) {
          n += 1;
          c.say('Havia um homem ali dentro.');
        }
        for (const x of c.effects(e)) {
          c.unfx(e, x.id);
          n += 1;
        }
      }
      return n > 0 ? undefined : c.fail('Aqui tudo já é o que parece.');
    },
  ],
  [
    'IIK',
    'Ambidestro',
    'Utraque Dextra',
    'Por 45 s, com arma ou ferramenta nas duas mãos, cada golpe seu é dado também com a outra: soma 5 e gasta as duas.',
    'Duas mãos iguais, dois instrumentos, um só gesto.',
    'A mão que trabalha ensina a que descansa: cada bloco que você quebra conserta 1 ponto do que está na outra.',
    11,
    38,
    (c) => {
      const both = (): boolean =>
        (c.off?.maxDurability ?? 0) > 0 && (c.inv || (c.hand?.maxDurability ?? 0) > 0);
      if (!both()) return c.fail('Falta uma ferramenta na outra mão.');
      if (c.inv) return c.when('mine', 45, () => void c.repair(1, 'off'));
      return c.when('strike', 45, (ev) => {
        if (!both()) return;
        ev.n += 5;
        c.after(0, () => c.wear(1, 'off'));
      });
    },
  ],

  // ── IK·: truth in the Least ───────────────────────────────────────────────
  [
    'IKB',
    'Candeia no Candelabro',
    'Lucerna super Candelabrum',
    'A próxima tocha ou lanterna que você puser em 60 s é a candeia: por 4 min, nenhum inimigo se aproxima dela. O alcance é de 3 blocos, e mais 2 por bloco de altura em que ela estiver acima do chão, até 13.',
    'Não se acende uma candeia para pô-la debaixo do alqueire.',
    'Debaixo do alqueire: por 60 s, enquanto houver teto a até 3 blocos sobre a sua cabeça, inimigos a mais de 5 blocos não o percebem.',
    13,
    90,
    (c) => {
      if (c.inv) {
        return c.every(1, 60, () => {
          if (![2, 3, 4].some((h) => !c.free(up(c.at, h)))) return;
          for (const e of c.foes(20)) if (dist(e.location, c.at) > 5) c.halt(e);
        });
      }
      return c.when('place', 60, (ev) => {
        if (c.bag.lit || !/torch|lantern|candle/.test(ev.type)) return;
        c.bag.lit = 1;
        const lamp = ev.at;
        const kind = ev.type;
        let drop = 0;
        // Height over the open floor beside its post.
        for (const s of SIDES) {
          let h = 0;
          while (h < 6 && c.free(plus(lamp, s.x, -h - 1, s.z))) h += 1;
          drop = Math.max(drop, h);
        }
        const r = Math.min(13, 3 + drop * 2);
        c.say(`A candeia alcança ${r} blocos.`);
        c.circle('flame', lamp, r);
        c.every(1, 240, () => {
          if (c.type(lamp) !== kind) return false;
          for (const e of c.foes(r, lamp)) c.push(e, lamp, 0.8, 0.15);
          return true;
        });
      });
    },
  ],
  [
    'IKC',
    'Na Ponta da Agulha',
    'In Acus Cuspide',
    'Quantos cabem na ponta de uma agulha? Todos: por 8 s, os aliados e animais domados a até 16 blocos se recolhem ao ponto onde você está, sem sofrer nada; depois voltam, curados em 6, cada um ao seu lugar.',
    'O anjo não ocupa lugar: cabe inteiro no menor ponto.',
    'Os inimigos a até 10 blocos do ponto mirado é que são postos nele, uns sobre os outros, por 4 s; o golpe dado num fere todos.',
    16,
    35,
    (c) => {
      if (c.inv) {
        const crowd = c.foes(10, c.top);
        if (crowd.length < 2) return c.fail('São precisos ao menos dois.');
        c.every(0.5, 8, () => {
          for (const e of crowd) c.move(c.now(e), c.top);
        });
        return c.when('strike', 4, (ev) => {
          if (!crowd.some((e) => e.id === ev.e?.id)) return;
          const { n, e: hit } = ev;
          c.after(0, () => {
            for (const e of crowd) if (e.id !== hit?.id) c.hurt(c.now(e), n);
          });
        });
      }
      const own = c
        .folk(16)
        .slice(1)
        .filter((f) => f.isTamed || !f.isPlayer || f.sneaking);
      if (own.length === 0) return c.fail('Não há quem recolher.');
      const homes = own.map((f) => [f, f.location] as const);
      c.every(0.5, 16, () => {
        for (const f of own) {
          const n = c.now(f);
          c.move(n, c.at);
          c.fx(n, 'resistance', 2, 5);
          c.fx(n, 'invisibility', 2);
        }
      });
      return c.last(() => {
        for (const [f, home] of homes) {
          const n = c.now(f);
          c.move(n, home);
          c.heal(n, 6);
        }
      });
    },
  ],
  [
    'IKD',
    'Sentar-se à Janela',
    'Ad Fenestram',
    'Por 60 s, de dia, enquanto você estiver parado perto de uma abertura (com teto sobre a cabeça, mas com luz do céu chegando de lado), cada 2 s dão 3 de mana.',
    'Uma nesga de céu basta para ler.',
    'Da janela se vê a rua: enquanto você estiver ali, de dia ou de noite, cada inimigo a até 24 blocos que esteja ao relento é mostrado.',
    6,
    50,
    (c) => {
      let last = c.at;
      const window = (): boolean => {
        const sky = c.skylight(up(c.at));
        return sky >= 3 && sky <= 14 && [2, 3, 4, 5, 6].some((h) => !c.free(up(c.at, h)));
      };
      if (!window()) return c.fail('Falta teto, ou falta janela.');
      return c.every(2, 30, () => {
        const still = dist(c.at, last) < 0.5;
        last = c.at;
        if (!still || !window()) return;
        if (!c.inv) {
          if (c.isDay) c.addMana(3);
          return;
        }
        for (const e of c.foes(24))
          if (c.skylight(up(e.location)) > 14) c.beam('star', c.at, e.location);
      });
    },
  ],
  [
    'IKE',
    'O Cisco e a Trave',
    'Festuca et Trabs',
    'Primeiro tira um mal do seu próprio olho. Só quando você não tiver mais nenhum, o feitiço limpa por inteiro os aliados a até 12 blocos e cura 5 de cada um.',
    'Tira primeiro a trave do teu olho, e então verás para tirar o cisco do olho do teu irmão.',
    'Apontar o cisco alheio: cada inimigo a até 12 blocos sofre 4 por efeito que traga consigo, bom ou mau.',
    8,
    5,
    (c) => {
      if (c.inv) {
        const marked = c.foes(12).filter((e) => c.effects(e).length > 0);
        if (marked.length === 0) return c.fail('Nenhum deles traz cisco.');
        for (const e of marked) c.hurt(e, c.effects(e).length * 4);
        return;
      }
      const beam = c.effects(c.me).find((x) => HARMFUL.test(x.id));
      if (beam) {
        c.unfx(c.me, beam.id);
        return c.say('A trave primeiro.');
      }
      const others = c.folk(12).slice(1);
      if (others.length === 0) return c.fail('Você está limpo, e não há mais ninguém.');
      for (const f of others) {
        c.cleanse(f);
        c.heal(f, 5);
      }
      return undefined;
    },
  ],
  [
    'IKF',
    'Jogo dos Três Erros',
    'Tria Menda',
    'Três blocos do chão, da parede ou da relva a até 7 blocos são trocados por outros parecidos. Ache-os em 40 s e bata em cada um: 7 de experiência por erro, e mais 10 se achar os três.',
    'O olho treinado vê o detalhe mínimo que não combina.',
    'Cinco erros em 30 s, e só vale achando todos: 50 de experiência.',
    7,
    50,
    (c) => {
      const fake: Record<string, string> = {
        grass_block: 'moss_block',
        stone: 'andesite',
        dirt: 'coarse_dirt',
        cobblestone: 'mossy_cobblestone',
        sand: 'sandstone',
        oak_planks: 'birch_planks',
        stone_bricks: 'cracked_stone_bricks',
        deepslate: 'tuff',
        netherrack: 'red_sandstone',
      };
      const total = c.inv ? 5 : 3;
      const secs = c.inv ? 30 : 40;
      const seen = c
        .find(
          Object.keys(fake).map((t) => `minecraft:${t}`),
          7,
          c.at,
          200,
        )
        .filter((p) => c.free(up(p)) && dist(p, c.at) > 2.5);
      const wrong: Vec[] = [];
      while (wrong.length < total && seen.length > 0) {
        const p = seen.splice(Math.floor(Math.random() * seen.length), 1)[0];
        if (p && c.veil(p, fake[bare(c.type(p))] ?? 'andesite', secs)) wrong.push(p);
      }
      if (wrong.length < total) return c.fail('Falta cenário para o jogo.');
      c.say(`${total} erros. ${secs} s.`);
      let found = 0;
      return c.when('tap', secs, (ev) => {
        const i = wrong.findIndex((p) => sameCell(p, ev.at));
        if (i < 0) return;
        wrong.splice(i, 1);
        found += 1;
        c.spark('star', up(ev.at));
        c.say(`${found} de ${total}.`);
        if (!c.inv) c.xp(found === total ? 17 : 7);
        else if (found === total) c.xp(50);
      });
    },
  ],
  [
    'IKG',
    'Grilo Falante',
    'Gryllus Loquens',
    'Por 5 min, um grilo canta a cada 4 s enquanto não houver inimigo a até 24 blocos. Quando ele se cala, há.',
    'O menor dos bichos diz a verdade até quando fica quieto.',
    'O grilo muda de lado: só canta quando há inimigo, e o canto vem de onde ele está.',
    7,
    100,
    (c) => {
      let quiet = false;
      return c.every(4, 75, () => {
        const e = c.foes(24)[0];
        if (c.inv) {
          if (!e) return;
          c.sound('note.bit', 1.8);
          return c.beam(
            'note',
            c.at,
            mid(c.at, e.location, Math.min(1, 5 / Math.max(1, dist(c.at, e.location)))),
          );
        }
        if (!e) {
          c.sound('note.bit', 1.8);
          c.spark('note', up(c.at, 2));
        } else if (!quiet) c.say('...');
        quiet = e !== undefined;
        return undefined;
      });
    },
  ],
  [
    'IKH',
    'Gota a Gota',
    'Guttatim',
    'Por 5 min, a terra arada a até 7 blocos daqui fica úmida sem água por perto, e a cada minuto uma planta ali, a mais verde, ganha um estágio.',
    'A menor gota, no lugar e na hora certos, vale a chuva.',
    'Recolhe a umidade: seca a terra arada a até 7 blocos, e cada duas dão 1 de mana, até 25.',
    9,
    120,
    (c) => {
      const field = up(c.at, -1);
      const beds = c.find('farmland', 7, field, 80);
      if (beds.length === 0) return c.fail('Falta terra arada.');
      if (c.inv) {
        const wet = beds.filter((p) => c.setState(p, 'moisturized_amount', 0)).length;
        return c.addMana(Math.min(25, Math.ceil(wet / 2)));
      }
      return c.every(5, 60, (beat) => {
        for (const p of beds) if (c.is(p, 'farmland')) c.setState(p, 'moisturized_amount', 7);
        if (beat % 12 !== 0) return;
        const green = beds
          .map((p) => up(p))
          .filter((p) => CROPS.test(c.type(p)) && !c.ripe(p))
          .sort((a, b) => c.growth(a) - c.growth(b))[0];
        c.ripen(green, 1);
      });
    },
  ],
  [
    'IKI',
    'Agulha no Palheiro',
    'Acus in Faeno',
    'De todos os blocos a até 5 de você, dentro e fora da vista, acha o tipo de que só há um, ou o de que há menos, e aponta para ele por 12 s.',
    'O que é mínimo e único se esconde no meio do que é muito.',
    'Diz de que é feito o palheiro: os quatro tipos mais comuns ali, em porcentagem.',
    8,
    12,
    (c) => {
      const kinds = new Map<string, { n: number; at: Vec }>();
      const heart = cell(c.at);
      let all = 0;
      for (let x = -5; x <= 5; x += 1) {
        for (let y = -5; y <= 5; y += 1) {
          for (let z = -5; z <= 5; z += 1) {
            const p = plus(heart, x, y, z);
            const kind = c.type(p);
            if (kind === '' || c.free(p)) continue;
            const old = kinds.get(kind);
            kinds.set(kind, { n: (old?.n ?? 0) + 1, at: p });
            all += 1;
          }
        }
      }
      const list = [...kinds].sort((a, b) => a[1].n - b[1].n);
      const first = list[0];
      if (!first || list.length < 2) return c.fail('É tudo de uma coisa só.');
      if (c.inv) {
        const top = list.reverse().slice(0, 4);
        return c.tell(
          top.map(([t, x]) => `${bare(t)} ${Math.round((x.n / all) * 100)}%`).join(', '),
        );
      }
      c.say(`${bare(first[0])}: ${first[1].n}.`);
      return c.every(1, 12, () => c.beam('star', c.at, first[1].at));
    },
  ],
  [
    'IKK',
    'Navalha de Ockham',
    'Novacula Occami',
    'Corta o supérfluo: de todos os seus efeitos fica um só, o benéfico de grau mais alto, que sobe dois graus e dura 45 s.',
    'Não se multipliquem os entes sem necessidade.',
    'Muitos e pequenos: todos os seus efeitos benéficos descem ao grau 1 e duram o dobro.',
    12,
    30,
    (c) => {
      const all = c.effects(c.me);
      const good = all.filter((x) => !HARMFUL.test(x.id));
      const best = [...good].sort((a, b) => b.level - a.level || b.seconds - a.seconds)[0];
      if (!best) return c.fail('Não há efeito benéfico a poupar.');
      if (c.inv) {
        for (const x of good) {
          c.unfx(c.me, x.id);
          c.fx(c.me, x.id, Math.min(1200, x.seconds * 2), 1);
        }
        return;
      }
      for (const x of all) c.unfx(c.me, x.id);
      return c.fx(c.me, best.id, 45, Math.min(5, best.level + 2));
    },
  ],
];

/** Rough points held at a level (vanilla table up to 16), enough to know if a price can be paid. */
function payXp(level: number, price: number): boolean {
  return level * level + 6 * level >= price;
}
