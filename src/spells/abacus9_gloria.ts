import {
  type Being,
  bare,
  cell,
  dist,
  mid,
  plus,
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
const STONES = [
  'cobblestone',
  'stone',
  'granite',
  'diorite',
  'andesite',
  'polished_granite',
  'polished_diorite',
  'polished_andesite',
  'cobbled_deepslate',
  'tuff',
  'sandstone',
  'smooth_stone',
  'stone_bricks',
  'brick_block',
  'quartz_block',
];
const GLASS = ['red', 'yellow', 'blue', 'purple', 'white'].map((t) => `${t}_stained_glass`);
const toPlane = (v: Vec): Vec => {
  const n = Math.max(0.01, Math.hypot(v.x, v.z));
  return { x: v.x / n, y: 0, z: v.z / n };
};
/** Nearest of the four walls' directions to where one looks. */
const cardinal = (v: Vec): { x: number; z: number } =>
  Math.abs(v.x) > Math.abs(v.z) ? { x: Math.sign(v.x), z: 0 } : { x: 0, z: Math.sign(v.z) || 1 };

/**
 * Abacus 9, Gloria (K··): to finish, to crown, to repair, to shine, to sing, to rest.
 * Middle letter: by which logic. Last letter: whom or what.
 */
export const ABACUS_9: readonly SpellScript[] = [
  // ── KB·: glory by Difference ──────────────────────────────────────────────
  [
    'KBB',
    'Não a Nós, Senhor',
    'Non Nobis, Domine',
    'Por 3 min, depois de cada inimigo derrotado você tem 4 s para se inclinar (agachar) e dar a glória a quem é devida: 8 de mana, e 4 de cura a você e aos seus a até 12 blocos. Quem guarda a glória para si ganha Força por 10 s, mas na terceira vez cai: fraco e lento por 20 s.',
    'Não a nós, Senhor, não a nós, mas ao vosso nome dai glória.',
    'A soberba até o fim: cada vitória guardada soma 2 ao seu golpe, até três; a quarta o derruba, fraco, lento e cego por 15 s, e zera a conta.',
    12,
    130,
    (c) => {
      let owed = 0;
      let pride = 0;
      c.when('kill', 180, () => {
        if (c.inv) {
          pride += 1;
          if (pride < 4) return c.say(`Glória minha: +${pride * 2}.`);
          pride = 0;
          c.say('A soberba precede a queda.');
          for (const x of ['weakness', 'slowness', 'blindness']) c.fx(c.me, x, 15, 2);
          return;
        }
        owed += 1;
        const mine = owed;
        c.say('Non nobis?');
        c.after(4, () => {
          if (owed !== mine) return;
          owed = 0;
          pride += 1;
          c.fx(c.me, 'strength', 10);
          if (pride < 3) return;
          pride = 0;
          c.say('A soberba precede a queda.');
          c.fx(c.me, 'weakness', 20, 2);
          c.fx(c.me, 'slowness', 20, 2);
        });
      });
      if (c.inv) {
        return c.when('strike', 180, (ev) => {
          ev.n += pride * 2;
        });
      }
      return c.when('sneak', 180, () => {
        if (owed === 0) return;
        owed = 0;
        c.addMana(8);
        for (const f of c.folk(12)) c.heal(f, 4);
        c.beam('star', c.at, up(c.at, 6));
      });
    },
  ],
  [
    'KBC',
    'Restauração do Artífice',
    'Restauratio Fabri',
    'Um anjo ferreiro dá dez marteladas, uma por segundo. Cada uma conserta 22 pontos da peça que estiver mais gasta naquele instante, entre o que você segura e veste.',
    'Diante de muitas peças, o bom artífice sabe qual pede a mão primeiro.',
    'As marteladas vão para os golens de ferro a até 12 blocos: gasta uma barra de ferro por golem, até três, e cada um se cura por inteiro.',
    18,
    30,
    (c) => {
      if (c.inv) {
        const golems = c.folk(12).filter((f) => f.typeId.endsWith('iron_golem') && share(f) < 1);
        let n = 0;
        for (const g of golems.slice(0, 3)) {
          if (!c.take('iron_ingot')) break;
          c.heal(g, 100);
          c.circle('crit', g.location, 1);
          n += 1;
        }
        return n > 0
          ? c.sound('random.anvil_use')
          : c.fail('Falta golem ferido ou barra de ferro.');
      }
      return c.every(1, 10, (beat) => {
        c.sound('random.anvil_land', 1 + beat / 12);
        c.spark('crit', c.ahead(1, 1));
        return c.repair(22, 'worst') || beat === 0;
      });
    },
  ],
  [
    'KBD',
    'Fogos de Artifício',
    'Ignes Festivi',
    'Oito rojões sobem do ponto mirado, um a cada 1,5 s. Todo inimigo a até 12 blocos dali, a cada estouro, levanta a cabeça para olhar e fica 1 s sem andar nem bater.',
    'Cada um de uma cor, e por um instante o céu inteiro é festa.',
    'Os rojões saem deitados, na direção do seu olhar, um por segundo, seis: cada um queima e fere 5 o primeiro inimigo do caminho, a até 14 blocos.',
    14,
    26,
    (c) => {
      if (c.inv) {
        return c.every(1, 6, () => {
          const from = c.ahead(1, 1.4);
          c.shoot('fireworks_rocket', from, {
            x: c.look.x * 1.5,
            y: c.look.y * 1.5,
            z: c.look.z * 1.5,
          });
          for (let d = 1; d <= 14; d += 1.5) {
            const p = plus(up(c.at, 1), c.look.x * d, c.look.y * d, c.look.z * d);
            c.spark('flame', p);
            const e = c.foes(1.6, p)[0];
            if (!e) continue;
            c.hurt(e, 5, 'fire');
            c.burn(e, 3);
            break;
          }
        });
      }
      const pad = up(c.top, 0.5);
      return c.every(1.5, 8, () => {
        c.shoot('fireworks_rocket', pad, { x: 0, y: 1, z: 0 });
        for (const e of c.foes(12, pad)) {
          c.halt(e);
          c.fx(e, 'slowness', 1, 9);
          c.fx(e, 'weakness', 1, 9);
          c.face(e, up(pad, 20));
        }
      });
    },
  ],
  [
    'KBE',
    'Alcunha',
    'Cognomen',
    'Por 60 s, os seus atos falam por você. No fim, o que você mais fez lhe dá um nome e um dom de 3 min: Mineiro, Pressa 2; Guerreiro, Força; Saltador, Salto 2; Construtor, Resistência; Humilde (agachar), Regeneração.',
    'Entre os homens, cada um fica conhecido por aquilo em que difere.',
    'O nome vem do que você nunca fez: ganha, por 90 s, o dom de cada coisa que evitou o minuto todo.',
    9,
    150,
    (c) => {
      const deeds = [
        ['mine', 'o Mineiro', 'haste', 2],
        ['strike', 'o Guerreiro', 'strength', 1],
        ['jump', 'o Saltador', 'jump_boost', 2],
        ['place', 'o Construtor', 'resistance', 1],
        ['sneak', 'o Humilde', 'regeneration', 1],
      ] as const;
      const count = deeds.map(() => 0);
      deeds.forEach(([deed], i) => {
        c.when(deed, 59, () => {
          count[i] = (count[i] ?? 0) + 1;
        });
      });
      return c.after(60, () => {
        const most = Math.max(...count);
        deeds.forEach(([, name, gift, grade], i) => {
          const won = c.inv ? count[i] === 0 : most > 0 && i === count.indexOf(most);
          if (!won) return;
          c.fx(c.me, gift, c.inv ? 90 : 180, grade);
          if (!c.inv) c.tell(`De hoje em diante, ${name}.`);
        });
      });
    },
  ],
  [
    'KBF',
    'Vitral',
    'Fenestra Picta',
    'O vidro mirado e os que estão a até 2 blocos viram vitral de cinco cores, em losangos, para sempre. E por 2 min, de dia, quem de vocês ficar a até 5 blocos dele cura 1 a cada 3 s.',
    'A mesma luz, passando por vidros diferentes, conta uma história inteira.',
    'Limpa o vitral: volta a ser vidro claro, a até 3 blocos do mirado.',
    12,
    20,
    (c) => {
      if (c.inv) {
        const panes = c.find(
          GLASS.map((g) => `minecraft:${g}`),
          3,
          c.spot,
          50,
        );
        const n = panes.filter((p) => c.turn(p, 'glass')).length;
        return n > 0 ? undefined : c.fail('Não há vitral ali.');
      }
      const panes = c.find(['minecraft:glass'], 2, c.spot, 40);
      if (panes.length === 0) return c.fail('Mire uma parede de vidro.');
      const heart = cell(c.spot);
      for (const p of panes) {
        const far = Math.abs(p.x - heart.x) + Math.abs(p.y - heart.y) + Math.abs(p.z - heart.z);
        c.turn(p, GLASS[far % GLASS.length] ?? 'white_stained_glass');
      }
      return c.every(3, 40, () => {
        if (!c.isDay) return;
        for (const f of c.folk(5, heart)) if (dist(f.location, heart) <= 5) c.heal(f, 1);
      });
    },
  ],
  [
    'KBG',
    'Presépio',
    'Praesepium',
    'De noite, com animais de ao menos três espécies a até 12 blocos: uma estrela se acende sobre o ponto mirado, os animais vêm e ficam em volta, e por 60 s nenhum inimigo se aproxima a menos de 10 blocos. Quem estiver ali cura 1 a cada 3 s.',
    'O boi, o jumento e a ovelha: cada um a seu modo, os primeiros a ver a glória.',
    'Vão-se os pastores: os animais dali partem curados por inteiro, e cada espécie lhe dá 3 de experiência.',
    16,
    80,
    (c) => {
      const herd = [...c.beasts(12), ...c.folk(12).filter((f) => f.isTamed)];
      const kinds = new Set(herd.map((e) => e.typeId));
      if (c.inv) {
        if (herd.length === 0) return c.fail('Não há animais.');
        for (const e of herd) {
          c.heal(e, 60);
          c.push(e, c.at, 0.6);
        }
        return c.xp(kinds.size * 3);
      }
      if (c.isDay) return c.fail('Só de noite.');
      if (kinds.size < 3) return c.fail(`Faltam ${3 - kinds.size} espécie(s) de animal.`);
      const crib = c.top;
      c.temp(up(crib, 4), 'light_block_15', 60);
      return c.every(1, 60, (beat) => {
        c.beam('star', up(crib, 6), up(crib, 1));
        for (const e of herd) {
          const n = c.now(e);
          if (n && dist(n.location, crib) > 4) c.pull(n, crib, 0.4);
        }
        for (const e of c.foes(10, crib)) c.push(e, crib, 1);
        if (beat % 3 === 0)
          for (const f of [...c.folk(6, crib), ...c.beasts(6, crib)]) {
            if (dist(f.location, crib) <= 6) c.heal(f, 1);
          }
      });
    },
  ],
  [
    'KBH',
    'Ramalhete',
    'Fasciculus Florum',
    'Junta uma flor de cada espécie que você traz na mochila, até seis, e as oferece a quem você mirar: cura 3 por flor. Se for um aldeão, ele retribui com uma esmeralda a cada duas.',
    'Uma flor é uma flor; muitas, diferentes, são um presente.',
    'Tece uma coroa e a põe em você: Absorção por 2 min, um grau a cada duas espécies.',
    7,
    45,
    (c) => {
      const kinds = [
        'poppy',
        'dandelion',
        'cornflower',
        'blue_orchid',
        'allium',
        'azure_bluet',
        'red_tulip',
        'orange_tulip',
        'white_tulip',
        'pink_tulip',
        'oxeye_daisy',
        'lily_of_the_valley',
      ].filter((k) => c.count(`minecraft:${k}`) > 0);
      if (kinds.length === 0) return c.fail('Não há flores na sua mochila.');
      const friend = c.aim && !c.aim.isHostile ? c.aim : (c.folk(6)[1] ?? c.beasts(6)[0]);
      if (!c.inv && !friend) return c.fail('Falta a quem oferecer.');
      const n = kinds.slice(0, 6).filter((k) => c.take(k)).length;
      if (c.inv) return c.fx(c.me, 'absorption', 120, Math.max(1, Math.floor(n / 2)));
      c.heal(friend, n * 3);
      c.circle('heart', up(friend?.location ?? c.at), 0.8);
      if (friend?.typeId.includes('villager') && n >= 2) c.give('emerald', Math.floor(n / 2));
      return undefined;
    },
  ],
  [
    'KBI',
    'Mosaico',
    'Opus Tessellatum',
    'O chão de 5 por 5 em volta do ponto mirado vira mosaico, em anéis, com as pedras diferentes que você carrega: são precisas ao menos duas qualidades. O chão antigo vem para a mochila.',
    'Pedras que sozinhas não dizem nada, postas em ordem, formam um rosto.',
    'Assenta as mesmas pedras em faixas, e não em anéis, na direção em que você olha.',
    13,
    6,
    (c) => {
      const stock = STONES.filter((k) => c.count(`minecraft:${k}`) >= 4);
      if (stock.length < 2) return c.fail('São precisas duas qualidades de pedra, quatro de cada.');
      const heart = up(cell(c.top), -1);
      const way = cardinal(c.look);
      let n = 0;
      for (const p of square(heart, 2)) {
        const dx = Math.abs(p.x - heart.x);
        const dz = Math.abs(p.z - heart.z);
        const lane = c.inv
          ? way.x !== 0
            ? p.z - heart.z + 2
            : p.x - heart.x + 2
          : Math.max(dx, dz) + (dx === dz ? 1 : 0);
        const kind = stock[lane % stock.length] ?? 'cobblestone';
        const old = bare(c.type(p));
        if (c.free(p) || c.is(p, 'water') || old === kind || !c.take(kind)) continue;
        if (c.turn(p, kind)) {
          c.give(old === 'grass_block' ? 'dirt' : old);
          n += 1;
        } else c.give(kind);
      }
      return n > 0 ? c.say(`${n} pedra(s).`) : c.fail('Esse chão não aceita mosaico.');
    },
  ],
  [
    'KBK',
    'Sinfonia da Oficina',
    'Symphonia Fabrilis',
    'Por 3 min, cada tipo de ferramenta que você usar para quebrar ou golpear (espada, picareta, machado, pá, enxada) entra como uma voz. Com as cinco, a sinfonia se fecha: 60 pontos em tudo que você segura e veste, e 25 de experiência.',
    'Cinco instrumentos, cinco vozes, e uma obra só.',
    'Solo: se em 90 s você usar uma só ferramenta, ao menos vinte vezes, ela recebe 120 pontos no fim.',
    9,
    120,
    (c) => {
      const voices = new Set<string>();
      let uses = 0;
      const play = (): void => {
        const voice = /_(sword|pickaxe|axe|shovel|hoe)$/.exec(c.hand?.typeId ?? '')?.[1];
        if (!voice) return;
        uses += 1;
        if (voices.has(voice)) return;
        voices.add(voice);
        c.sound('note.harp', 0.6 + voices.size * 0.25);
        if (c.inv) return;
        c.say(`${voices.size} de 5 vozes.`);
        if (voices.size < 5) return;
        c.after(0, () => {
          c.repair(60, 'all');
          c.xp(25);
          c.end();
        });
      };
      const secs = c.inv ? 90 : 180;
      c.when('mine', secs, play);
      c.when('strike', secs, play);
      if (c.inv) {
        c.after(90, () => {
          if (voices.size !== 1 || uses < 20) return c.say('O solo não se completou.');
          c.repair(120);
          return c.say('Bravo.');
        });
      }
    },
  ],

  // ── KC·: glory by Concordance ─────────────────────────────────────────────
  [
    'KCB',
    'Te Deum',
    'Te Deum Laudamus',
    'Por 2 min, quando cair o último inimigo a até 20 blocos, sobe o hino: você e os seus a até 20 blocos se curam 3 por inimigo derrotado desde que conjurou, até 24, e você ganha 2 de experiência por cada um.',
    'Depois da batalha, a uma só voz: a ti, ó Deus, louvamos.',
    'De Profundis: por 2 min, sozinho e com 6 de vida ou menos, ajoelhar-se cura 2 por segundo.',
    14,
    100,
    (c) => {
      if (c.inv) {
        return c.every(1, 120, () => {
          if (c.sneak && c.hp <= 6 && c.folk(12).length < 2) c.heal(c.me, 2);
        });
      }
      let fallen = 0;
      const seen = new Set<string>();
      const count = (e: Being | null): void => {
        if (!e?.isHostile || seen.has(e.id)) return;
        seen.add(e.id);
        fallen += 1;
        c.after(1, () => {
          if (fallen === 0 || c.foes(20).length > 0) return;
          for (const f of c.folk(20)) c.heal(f, Math.min(24, fallen * 3));
          c.xp(fallen * 2);
          c.sound('block.bell.hit', 0.8);
          c.say('Te Deum laudamus.');
          fallen = 0;
        });
      };
      c.when('kill', 119, (ev) => count(ev.e));
      return c.when('die', 119, (ev) => count(ev.e));
    },
  ],
  [
    'KCC',
    'Fita de Luz',
    'Vinculum Lucis',
    'Por 40 s, uma fita de luz liga você ao aliado mais próximo, a até 16 blocos, e se move com os dois: o inimigo que ela tocar sofre 4 por segundo e é empurrado.',
    'Dois que concordam deixam entre si uma linha que não se atravessa.',
    'A fita alimenta: os dois se curam 1 a cada 2 s enquanto ela não se romper (mais de 16 blocos).',
    14,
    38,
    (c) => {
      const mate = c.folk(16)[1];
      if (!mate) return c.fail('Falta um aliado para segurar a outra ponta.');
      return c.every(1, 40, (beat) => {
        const n = c.now(mate);
        if (!n || dist(n.location, c.at) > 16) return !c.inv && n !== null;
        c.beam('star', c.at, n.location);
        if (c.inv) {
          if (beat % 2 === 0) for (const f of [c.me, n]) c.heal(f, 1);
          return true;
        }
        const far = Math.max(1, dist(n.location, c.at));
        for (const e of c.foes(16)) {
          const t = Math.min(1, dist(e.location, c.at) / far);
          const near = mid(c.at, n.location, t);
          if (dist(near, e.location) > 1.7) continue;
          c.hurt(e, 4);
          c.push(e, near, 0.7);
        }
        return true;
      });
    },
  ],
  [
    'KCD',
    'Aurora',
    'Aurora Borealis',
    'Uma cortina de luz de 24 blocos de largura nasce atrás de você e varre o campo para a frente, 2 blocos por segundo, por 16 s. Cada ser que ela cruza, uma vez: os seus curam 8 e se limpam; os inimigos ficam cegos por 7 s.',
    'O céu inteiro se dobra e desdobra como um só tecido.',
    'A cortina vem de longe para você, como vassoura, e traz à sua frente os inimigos e os itens do caminho.',
    16,
    30,
    (c) => {
      const way = toPlane(c.look);
      const from = c.at;
      const touched = new Set<string>();
      return c.every(0.5, 32, (beat) => {
        const d = c.inv ? 26 - beat : beat - 6;
        const heart = plus(from, way.x * d, 1, way.z * d);
        for (let s = -12; s <= 12; s += 4) c.spark('spell', plus(heart, way.z * s, 1, -way.x * s));
        const crossed = (e: Being): boolean => {
          const x = e.location.x - from.x;
          const z = e.location.z - from.z;
          return Math.abs(x * way.x + z * way.z - d) <= 1 && Math.abs(x * way.z - z * way.x) <= 12;
        };
        if (c.inv) {
          if (d < 2) return;
          for (const e of [...c.foes(28, from), ...c.drops(28, from)]) {
            if (crossed(e)) c.pull(e, from, 0.8, 0.1);
          }
          return;
        }
        for (const e of [...c.foes(28, from), ...c.folk(28, from)]) {
          if (touched.has(e.id) || !crossed(e)) continue;
          touched.add(e.id);
          if (e.isHostile) c.fx(e, 'blindness', 7);
          else {
            c.heal(e, 8);
            c.cleanse(e);
          }
        }
      });
    },
  ],
  [
    'KCE',
    'Palmas!',
    'Plausus',
    'Por 2 min, cada gesto de emote que você fizer diante de alguém (aldeão, animal ou aliado a até 8 blocos) é aplaudido: cura 3 de todos ali e dá 3 de experiência. Até oito.',
    'A alegria de um homem se completa na dos outros.',
    'Vaia: cada emote seu faz rir os que estão em volta dos inimigos a até 10 blocos, que perdem a força por 5 s.',
    7,
    90,
    (c) => {
      let n = 0;
      return c.when('emote', 120, () => {
        if (n >= 8) return;
        const crowd = [...c.folk(8).slice(1), ...c.beasts(8)];
        if (c.inv) {
          const foes = c.foes(10);
          if (foes.length > 0) n += 1;
          for (const e of foes) c.fx(e, 'weakness', 5, 4);
          return;
        }
        if (crowd.length === 0) return;
        n += 1;
        c.heal(c.me, 3);
        for (const f of crowd) c.heal(f, 3);
        c.xp(3);
        c.circle('note', c.at, 1.5);
      });
    },
  ],
  [
    'KCF',
    'Cantiga de Ninar',
    'Lallatio',
    'Embale: enquanto você continuar gesticulando (golpe no ar), ao menos um gesto a cada 2 s, todos os inimigos a até 9 blocos dormem. Parou, acordam. Até 30 s; ferir um deles acorda todos.',
    'Uma voz, um ritmo, e o sonho de todos é o mesmo.',
    'Embala os seus: cada gesto, um por segundo no máximo, cura 1 de cada aliado e animal a até 9 blocos, e nada de você.',
    15,
    35,
    (c) => {
      let last = c.clock;
      let awake = false;
      if (c.inv) {
        return c.when('swing', 30, () => {
          if (Math.abs(c.clock - last) < 20) return;
          last = c.clock;
          for (const f of [...c.folk(9).slice(1), ...c.beasts(9)]) c.heal(f, 1);
          c.sound('note.flute', 1);
        });
      }
      c.when('swing', 30, () => {
        last = c.clock;
        c.sound('note.flute', 0.8 + Math.random() * 0.4);
      });
      c.when('strike', 30, (ev) => {
        if (ev.e?.isHostile) awake = true;
      });
      return c.every(0.5, 60, () => {
        if (awake || Math.abs(c.clock - last) > 40) {
          c.say('Acordaram.');
          return false;
        }
        for (const e of c.foes(9)) {
          c.halt(e);
          c.fx(e, 'weakness', 1, 9);
          c.fx(e, 'slowness', 1, 9);
          c.spark('note', up(e.location, 2));
        }
        return true;
      });
    },
  ],
  [
    'KCG',
    'Músicos de Bremen',
    'Musici Bremenses',
    'Até quatro animais a até 10 blocos sobem uns nos outros à sua frente e cantam todos juntos: os inimigos a até 14 blocos fogem por 6 s, e cada espécie diferente na pilha fere 3 de cada um.',
    'Um burro, um cão, um gato e um galo, velhos demais para o serviço, puseram os ladrões para correr.',
    'Cantam baixo: em vez de assustar, cada espécie da pilha cura 2 dos seus a até 8 blocos.',
    13,
    30,
    (c) => {
      const band = [...c.beasts(10), ...c.folk(10).filter((f) => f.isTamed)]
        .sort((a, b) => (b.health?.max ?? 0) - (a.health?.max ?? 0))
        .slice(0, 4);
      if (band.length < 2) return c.fail('São precisos ao menos dois animais.');
      const stage = c.ground(c.ahead(2.5), 3) ?? c.ahead(2.5);
      const voices = new Set(band.map((e) => e.typeId)).size;
      band.forEach((e, i) => {
        c.move(e, up(stage, i * 1.1));
        c.fx(e, 'slow_falling', 4);
      });
      return c.after(1, () => {
        band.forEach((_, i) => {
          c.sound('note.bit', 0.6 + i * 0.3);
        });
        c.circle('note', up(stage, 2), 2);
        if (c.inv) {
          for (const f of c.folk(8)) c.heal(f, voices * 2);
          return;
        }
        for (const e of c.foes(14)) c.hurt(e, voices * 3);
        c.every(1, 6, () => {
          for (const e of c.foes(14, stage)) c.push(e, stage, 0.9, 0.15);
        });
      });
    },
  ],
  [
    'KCH',
    'Florada',
    'Floratio',
    'Todas as copas a até 8 blocos florescem em rosa por 60 s. Quem de vocês estiver sob elas, a até 5 blocos de uma folha, cura 1 a cada 3 s e anda mais leve.',
    'Quando uma cerejeira abre, todas abrem.',
    'Chove pétala: sob as copas a até 8 blocos, por 30 s, os inimigos se perdem na nuvem, cegos e lentos.',
    12,
    55,
    (c) => {
      const leaves = c.find('leaf', 8, up(c.at, 3), 60);
      if (leaves.length === 0) return c.fail('Não há copa por perto.');
      const under = (e: Being): boolean =>
        leaves.some((p) => p.y > e.location.y && dist(p, e.location) < 6);
      if (c.inv) {
        return c.every(2, 15, () => {
          for (const e of c.foes(12)) {
            if (!under(e)) continue;
            c.fx(e, 'blindness', 3);
            c.fx(e, 'slowness', 3, 2);
          }
          for (const p of leaves.slice(0, 8)) c.spark('heart', up(p, -1));
        });
      }
      for (const p of leaves) c.veil(p, 'cherry_leaves', 60);
      return c.every(3, 20, () => {
        for (const f of c.folk(12)) {
          if (!under(f)) continue;
          c.heal(f, 1);
          c.fx(f, 'speed', 4);
        }
      });
    },
  ],
  [
    'KCI',
    'Chafariz',
    'Fons Hortensis',
    'Constrói para sempre um chafariz no ponto mirado: bacia de pedra de 3 por 3 com água correndo do alto. Gasta 9 pedregulhos. Por 3 min, a sua música devolve 1 de mana a cada 3 s a quem estiver a até 5 blocos.',
    'A pedra guarda, a água canta: juntas fazem uma praça.',
    'Desmonta o chafariz mirado e devolve as pedras.',
    13,
    40,
    (c) => {
      const foot = cell(c.top);
      if (c.inv) {
        const parts = c.find(['minecraft:cobblestone', 'minecraft:water'], 2, c.spot, 40);
        let n = 0;
        for (const p of parts) {
          const stone = c.type(p).endsWith('cobblestone');
          if (c.wipe(p) && stone) {
            c.give('cobblestone');
            n += 1;
          }
        }
        return n > 0 ? undefined : c.fail('Não há chafariz ali.');
      }
      const rim = square(foot, 1).filter((p) => !sameCell(p, foot));
      if (![...rim, foot, up(foot)].every((p) => c.free(p)))
        return c.fail('Falta espaço: 3 por 3.');
      if (!c.take('cobblestone', 9)) return c.fail('São precisos 9 pedregulhos.');
      for (const p of rim) c.turn(p, 'cobblestone');
      c.turn(foot, 'cobblestone');
      c.turn(up(foot), 'water');
      return c.every(3, 60, () => {
        if (dist(c.at, foot) > 5) return;
        c.addMana(1);
        c.spark('drop', up(foot, 2));
      });
    },
  ],
  [
    'KCK',
    'Jogo Completo',
    'Armatura Consors',
    'Vista as quatro peças do mesmo material, e o conjunto responde por 3 min: couro, Velocidade 2; malha, Força; ferro, Resistência; ouro, Regeneração; diamante, Absorção 4; netherita, fogo não queima e Resistência 2.',
    'Peças feitas umas para as outras valem mais do que a soma.',
    'Remendos: cada material diferente que você vestir soma 2 aos seus golpes por 60 s.',
    12,
    120,
    (c) => {
      const kinds = c.armor.map((a) => bare(a.typeId).split('_')[0] ?? '');
      if (c.inv) {
        const n = new Set(kinds).size;
        if (n < 2) return c.fail('Vista peças de materiais diferentes.');
        return c.when('strike', 60, (ev) => {
          ev.n += n * 2;
        });
      }
      if (kinds.length < 4 || new Set(kinds).size > 1)
        return c.fail('Faltam quatro peças do mesmo material.');
      const gifts: Readonly<Record<string, readonly (readonly [string, number])[]>> = {
        leather: [['speed', 2]],
        chainmail: [['strength', 1]],
        iron: [['resistance', 1]],
        golden: [['regeneration', 1]],
        diamond: [['absorption', 4]],
        netherite: [
          ['fire_resistance', 1],
          ['resistance', 2],
        ],
      };
      for (const [gift, grade] of gifts[kinds[0] ?? ''] ?? [['resistance', 1]])
        c.fx(c.me, gift, 180, grade);
      return undefined;
    },
  ],

  // ── KD·: glory by Contrariety ─────────────────────────────────────────────
  [
    'KDB',
    'Quando Sou Fraco',
    'Cum Infirmor',
    'Por 45 s, cada mal que você carrega (veneno, lentidão, fraqueza, fome, cegueira) soma 5 aos seus golpes. São, você não ganha nada.',
    'Quando sou fraco, então é que sou forte.',
    'Cada mal que você carrega o cura: 1 por mal, a cada 2 s.',
    11,
    40,
    (c) => {
      const ills = (): number => c.effects(c.me).filter((x) => HARMFUL.test(x.id)).length;
      if (c.inv) {
        return c.every(2, 22, () => {
          if (ills() > 0) c.heal(c.me, ills());
        });
      }
      c.say(`${ills()} mal(es).`);
      return c.when('strike', 45, (ev) => {
        ev.n += ills() * 5;
      });
    },
  ],
  [
    'KDC',
    'Retirada com Honra',
    'Receptus Honestus',
    'Por 30 s, enquanto você estiver se afastando do inimigo mais próximo, corre mais e nenhum golpe ou flecha o alcança. Se atacar, a honra acaba.',
    'Há mais glória em trazer todos de volta do que em ficar no campo.',
    'Avanço temerário: enquanto você estiver indo na direção do inimigo mais próximo, cada golpe seu soma 6, e cada ferida também.',
    13,
    40,
    (c) => {
      let last = c.at;
      let gap = 0;
      const update = (): void => {
        const e = c.foes(20)[0];
        gap = e ? dist(c.at, e.location) - dist(last, e.location) : 0;
        last = c.at;
        if (!c.inv && gap > 0.2) c.fx(c.me, 'speed', 2, 2);
      };
      c.every(0.5, 60, update);
      c.when('hurt', 30, (ev) => {
        if (!ev.e) return;
        if (c.inv) {
          if (gap < -0.2) ev.n += 6;
        } else if (gap > 0.2) ev.stop();
      });
      return c.when('strike', 30, (ev) => {
        if (c.inv) {
          if (gap < -0.2) ev.n += 6;
          return;
        }
        if (!ev.e?.isHostile) return;
        c.say('A retirada acabou.');
        c.after(0, () => c.end());
      });
    },
  ],
  [
    'KDD',
    'Sol da Meia-Noite',
    'Sol Nocturnus',
    'No meio da noite, o meio-dia volta por 25 s, com o seu sol inteiro, que queima mortos-vivos e sossega aranhas. Depois a noite continua de onde parou.',
    'A luz é mais gloriosa onde menos se espera.',
    'No meio do dia, a meia-noite volta por 25 s, e você enxerga nela.',
    22,
    150,
    (c) => {
      if (c.dim !== 'overworld') return c.fail('Aqui não há sol.');
      if (c.isDay !== c.inv) return c.fail(c.inv ? 'Só de dia.' : 'Só de noite.');
      const old = c.time;
      c.hour(c.inv ? 18000 : 6000);
      if (c.inv) c.fx(c.me, 'night_vision', 30);
      c.after(25, () => undefined);
      return c.last(() => c.hour(old + 500));
    },
  ],
  [
    'KDE',
    'Nas Termópilas',
    'Ad Thermopylas',
    'Por 60 s, enquanto houver parede dos seus dois lados (a até 2 blocos) e três ou mais inimigos por perto, você sofre só um terço, e seus golpes somam 2 por inimigo, até 12.',
    'Trezentos contra um império, porque escolheram o lugar.',
    'O desfiladeiro é deles: o inimigo que tiver parede dos dois lados sofre 7 a mais de você.',
    15,
    50,
    (c) => {
      const walled = (p: Vec): boolean => {
        const shut = (x: number, z: number): boolean =>
          [1, 2].some((d) => !c.free(plus(p, x * d, 1, z * d)));
        return (shut(1, 0) && shut(-1, 0)) || (shut(0, 1) && shut(0, -1));
      };
      if (c.inv) {
        return c.when('strike', 60, (ev) => {
          if (ev.e && walled(ev.e.location)) ev.n += 7;
        });
      }
      c.when('hurt', 60, (ev) => {
        if (ev.e && walled(c.at) && c.foes(12).length >= 3) ev.n /= 3;
      });
      return c.when('strike', 60, (ev) => {
        const n = c.foes(12).length;
        if (n >= 3 && walled(c.at)) ev.n += Math.min(12, n * 2);
      });
    },
  ],
  [
    'KDF',
    'De Ponta-Cabeça',
    'Mundus Inversus',
    'Por 20 s, o teto é o seu chão: você sobe até encostar nele e anda por baixo dele, fora do alcance de quem luta de perto. Agachar desce, planando. Precisa de teto a até 16 blocos.',
    'A imaginação vira o mundo ao contrário e descobre que ele tem graça.',
    'Os inimigos a até 9 blocos é que sobem ao teto, por 5 s, e depois caem dele.',
    14,
    30,
    (c) => {
      const roof = Array.from({ length: 15 }, (_, i) => i + 2).find((h) => !c.free(up(c.at, h)));
      if (!roof) return c.fail('Falta teto a até 16 blocos.');
      if (c.inv) {
        const all = c.foes(9);
        if (all.length === 0) return c.fail('Não há a quem virar.');
        for (const e of all) c.fx(e, 'levitation', 5, 6);
        return;
      }
      c.fx(c.me, 'levitation', 20, 5);
      return c.after(1, () => {
        c.when(
          'sneak',
          19,
          () => {
            c.unfx(c.me, 'levitation');
            c.fx(c.me, 'slow_falling', 6);
            c.end();
          },
          1,
        );
        c.after(19, () => c.fx(c.me, 'slow_falling', 6));
      });
    },
  ],
  [
    'KDG',
    'Olé!',
    'Taurorum Lusor',
    'Por 40 s, se você estiver andando de lado quando o golpe de perto vier, ele não acerta: o inimigo passa direto, 5 blocos adiante, e fica 2 s tonto.',
    'A fera investe reto, e a glória do toureiro é um passo para o lado.',
    'Dom Tancredo: enquanto você ficar imóvel feito estátua, nenhum golpe de perto o toca. Mexeu, valeu.',
    14,
    36,
    (c) => {
      let last = c.at;
      let step = { x: 0, z: 0 };
      c.every(0.5, 80, () => {
        step = { x: c.at.x - last.x, z: c.at.z - last.z };
        last = c.at;
      });
      return c.when('hurt', 40, (ev) => {
        const bull = ev.e;
        if (!bull || ev.kind !== 'entityAttack') return;
        const speed = Math.hypot(step.x, step.z);
        if (c.inv) {
          if (speed < 0.1) ev.stop();
          return;
        }
        const way = toPlane(plus(c.at, -bull.location.x, 0, -bull.location.z));
        const side = Math.abs(step.x * way.z - step.z * way.x);
        if (speed < 0.4 || side / speed < 0.6) return;
        ev.stop();
        c.after(0, () => {
          c.fling(bull, way, 1.6, 0.2);
          c.fx(bull, 'slowness', 2, 6);
          c.fx(bull, 'nausea', 2);
          c.say('Olé!');
        });
      });
    },
  ],
  [
    'KDH',
    'Do Espinho, a Rosa',
    'Ex Spina Rosa',
    'Por 60 s, cada ferida que você sofrer faz avançar um estágio das plantas a até 6 blocos e abre uma flor na relva perto de você. No fim, cada ferida cura 2, até 16.',
    'Há uma coroa que foi de espinhos antes de ser de glória.',
    'A ferida é deles: cada inimigo que você derrotar deixa uma roseira de espinhos, por 20 s, que prende quem a tocar.',
    12,
    55,
    (c) => {
      if (c.inv) {
        return c.when('kill', 60, (ev) => {
          const foot = c.ground(ev.at, 3);
          if (!foot || !c.temp(foot, 'sweet_berry_bush', 20)) return;
          c.zone(foot, 1.8, 20, {
            enter: (e) => {
              if (!e.isHostile) return;
              c.fx(e, 'slowness', 4, 6);
              c.hurt(e, 3);
            },
          });
        });
      }
      let wounds = 0;
      c.when('hurt', 60, () => {
        wounds += 1;
        c.after(0, () => {
          for (const p of c.find('crop', 6, c.at, 40)) c.ripen(p, 1);
          const bed = c
            .find(['minecraft:grass_block'], 3, up(c.at, -1), 30)
            .find((p) => c.type(up(p)) === 'minecraft:air' && !sameCell(up(p), c.at));
          if (bed) c.turn(up(bed), 'poppy');
        });
      });
      return c.after(60.5, () => c.heal(c.me, Math.min(16, wounds * 2)));
    },
  ],
  [
    'KDI',
    'Bodas de Caná',
    'Nuptiae Canae',
    'Até seis blocos de água a até 6 blocos de você viram vinho, um a cada 2 s, e a água some. Cada um é melhor que o anterior: cura 1, depois 2, 3, até 6, de todos os seus a até 10 blocos, e sacia 1.',
    'A água se fez vinho, e o melhor ficou para o fim; assim manifestou a sua glória.',
    'Os que não foram convidados bebem demais: cada água tonteia os inimigos a até 10 blocos por 2 s, e no fim eles tropeçam.',
    15,
    40,
    (c) => {
      const jars = c.find('water', 6, c.at, 6);
      if (jars.length === 0) return c.fail('Falta água para as talhas.');
      return c.every(2, jars.length, (beat) => {
        const jar = jars[beat];
        if (jar) c.wipe(jar);
        c.beam('heart', jar, c.at);
        c.sound('random.fizz', 1.4);
        if (c.inv) {
          for (const e of c.foes(10)) {
            c.fx(e, 'nausea', 4);
            c.fx(e, 'weakness', 2, 2);
            if (beat === jars.length - 1) c.fx(e, 'slowness', 8, 5);
          }
          return;
        }
        for (const f of c.folk(10)) c.heal(f, beat + 1);
        c.feed(1);
        c.fx(c.me, 'regeneration', 2);
      });
    },
  ],
  [
    'KDK',
    'Panelaço',
    'Strepitus',
    'Com um metal na mão (balde, barra, bigorna, escudo), por 30 s cada gesto é uma batida: o barulho empurra os inimigos a até 7 blocos e fere 1. Quem tem mais de 40 de vida não se incomoda.',
    'O contrário da música também serve, contra quem não gosta de festa.',
    'O sino do jantar: cada batida chama para perto os animais e aliados a até 20 blocos.',
    9,
    25,
    (c) => {
      const loud = (): boolean =>
        /ingot|bucket|anvil|shield|cauldron|bell|iron_|gold|copper/.test(c.hand?.typeId ?? '');
      if (!loud()) return c.fail('Segure alguma coisa de metal.');
      return c.when('swing', 30, () => {
        if (!loud()) return;
        c.sound('random.anvil_land', 0.6 + Math.random());
        if (c.inv) {
          for (const e of [...c.beasts(20), ...c.folk(20).slice(1)]) c.pull(e, c.at, 0.7);
          return;
        }
        for (const e of c.foes(7)) {
          if ((e.health?.current ?? 0) > 40) continue;
          c.hurt(e, 1);
          c.push(e, c.at, 0.8);
        }
      });
    },
  ],

  // ── KE·: glory at the Beginning ───────────────────────────────────────────
  [
    'KEB',
    'Ouro, Incenso e Mirra',
    'Aurum, Tus et Myrrha',
    'Oferece de uma vez três presentes da mochila: uma barra de ouro, um carvão (para o incenso) e um favo de mel ou açúcar (pela mirra). Em troca, 45 de experiência, e você e os seus a até 12 blocos recebem Regeneração e Absorção 2 por 90 s.',
    'No princípio, os sábios abriram seus tesouros.',
    'Um só presente, o que houver: ouro dá Absorção 2, carvão dá Resistência ao Fogo, mel ou açúcar dá Velocidade, por 60 s.',
    8,
    120,
    (c) => {
      const sweet = ['honeycomb', 'sugar'].find((k) => c.count(`minecraft:${k}`) > 0);
      if (c.inv) {
        const one = (
          [
            ['gold_ingot', 'absorption', 2],
            ['coal', 'fire_resistance', 1],
            [sweet ?? 'sugar', 'speed', 1],
          ] as const
        ).find(([k]) => c.count(`minecraft:${k}`) > 0);
        if (!one || !c.take(one[0])) return c.fail('Falta o que oferecer.');
        return c.fx(c.me, one[1], 60, one[2]);
      }
      if (c.count('minecraft:gold_ingot') < 1 || c.count('minecraft:coal') < 1 || !sweet) {
        return c.fail('Faltam ouro, carvão ou favo de mel (ou açúcar).');
      }
      for (const k of ['gold_ingot', 'coal', sweet]) c.take(k);
      c.xp(45);
      for (const f of c.folk(12)) {
        c.fx(f, 'regeneration', 90);
        c.fx(f, 'absorption', 90, 2);
      }
      return c.beam('star', up(c.at, 12), c.at);
    },
  ],
  [
    'KEC',
    'Entrada Triunfal',
    'Introitus Triumphalis',
    'Ao chegar a uma aldeia (três aldeões ou mais a até 20 blocos), uma vez por dia: soa a fanfarra, cada aldeão dá 3 de experiência, os golens se curam por inteiro, e você é recebido como herói por 3 min, com preços melhores.',
    'O arauto vai à frente e anuncia quem começa a chegar.',
    'A despedida: uma vez por dia, cada aldeão a até 20 blocos, até seis, lhe dá um pão para a viagem.',
    8,
    60,
    (c) => {
      const people = c.folk(20).filter((f) => f.typeId.includes('villager'));
      if (people.length < 3) return c.fail('Faltam aldeões: três ao menos.');
      const key = c.inv ? 'adeus' : 'chegada';
      if (c.recall(key) === c.day) return c.fail('Uma vez por dia.');
      c.store(key, c.day);
      if (c.inv) return c.give('bread', Math.min(6, people.length));
      c.sound('random.levelup');
      c.xp(people.length * 3);
      for (const g of c.folk(20)) if (g.typeId.endsWith('golem')) c.heal(g, 100);
      return c.fx(c.me, 'village_hero', 180);
    },
  ],
  [
    'KED',
    'A Primeira Estrela',
    'Prima Stella',
    'De noite, a céu aberto: uma estrela nova se acende em algum lugar do céu por 25 s. Ache-a e ponha os olhos nela: 10 de experiência e 15 de mana, e logo outra se acende. Até três.',
    'Quem vê primeiro a primeira estrela tem direito a um pedido.',
    'A estrela se move: siga-a com os olhos por 8 s seguidos e receba 35 de mana.',
    7,
    45,
    (c) => {
      if (c.isDay || c.skylight(up(c.at)) < 14) return c.fail('Só de noite, a céu aberto.');
      const hang = (): Vec => {
        const a = Math.random() * Math.PI * 2;
        const h = 0.4 + Math.random() * 0.9;
        return { x: Math.cos(a) * Math.cos(h), y: Math.sin(h), z: Math.sin(a) * Math.cos(h) };
      };
      let star = hang();
      let found = 0;
      let held = 0;
      let born = 0;
      return c.every(0.5, 150, (beat) => {
        if (c.inv) {
          const a = 0.06;
          star = {
            x: star.x * Math.cos(a) - star.z * Math.sin(a),
            y: star.y,
            z: star.x * Math.sin(a) + star.z * Math.cos(a),
          };
        }
        c.spark('star', plus(up(c.at, 1.6), star.x * 14, star.y * 14, star.z * 14));
        const seen = c.look.x * star.x + c.look.y * star.y + c.look.z * star.z > 0.985;
        if (c.inv) {
          held = seen ? held + 1 : 0;
          if (held < 16) return beat < 80;
          c.addMana(35);
          c.say('Você a seguiu.');
          return false;
        }
        if (!seen) return beat - born < 50;
        found += 1;
        born = beat;
        c.xp(10);
        c.addMana(15);
        c.say(`${found}ª estrela.`);
        star = hang();
        return found < 3;
      });
    },
  ],
  [
    'KEE',
    'Habite-se',
    'Domus Inaugurata',
    'Vistoria a casa a até 8 blocos: precisa de porta, cama, luz, baú, fornalha e bancada. Se tiver tudo, é inaugurada: 30 de experiência e Regeneração e Resistência por 3 min. Cada casa, uma só vez.',
    'A obra acaba quando o homem começa a morar nela.',
    'Só vistoria: diz o que ainda falta à casa.',
    7,
    10,
    (c) => {
      const needs = [
        ['porta', c.find('door', 8, c.at, 1).length > 0],
        ['cama', c.find('bed', 8, c.at, 1).length > 0],
        ['luz', c.find('light', 8, c.at, 1).length > 0],
        ['baú', c.find('chest', 8, c.at, 1).length > 0],
        ['fornalha', c.find('furnace', 8, c.at, 1).length > 0],
        ['bancada', c.find(['minecraft:crafting_table'], 8, c.at, 1).length > 0],
      ] as const;
      const lacking = needs.filter(([, ok]) => !ok).map(([name]) => name);
      if (lacking.length > 0) return c.say(`Falta: ${lacking.join(', ')}.`);
      if (c.inv) return c.say('Não falta nada.');
      const lot = `casa ${Math.round(c.at.x / 24)} ${Math.round(c.at.z / 24)}`;
      if (c.recall(lot)) return c.fail('Esta casa já foi inaugurada.');
      c.store(lot, 1);
      c.xp(30);
      c.fx(c.me, 'regeneration', 180);
      c.fx(c.me, 'resistance', 180);
      return c.say('Habite-se!');
    },
  ],
  [
    'KEF',
    'Sino Harmônico',
    'Campana Harmonica',
    'Por 36 s, um sino invisível bate a cada 3 s. O golpe dado junto com a badalada (meio segundo para mais ou para menos) vale o dobro e cura 2 de vocês a até 8 blocos.',
    'O som começa no bronze e se completa em quem o escuta.',
    'O silêncio junto com o sino: se você estiver imóvel no instante da badalada, recebe 3 de mana e 1 de vida.',
    14,
    32,
    (c) => {
      let toll = -100;
      let last = c.at;
      c.every(3, 12, () => {
        toll = c.clock;
        c.sound('block.bell.hit');
        c.circle('note', c.at, 2);
        if (c.inv && dist(c.at, last) < 0.15) {
          c.addMana(3);
          c.heal(c.me, 1);
        }
      });
      if (c.inv) {
        return c.every(0.5, 72, () => {
          last = c.at;
        });
      }
      return c.when('strike', 36, (ev) => {
        const off = Math.abs(c.clock - toll);
        if (off > 10 && Math.abs(off - 60) > 10) return;
        ev.n *= 2;
        c.after(0, () => {
          for (const f of c.folk(8)) c.heal(f, 2);
        });
      });
    },
  ],
  [
    'KEG',
    'O Galo Canta',
    'Gallus Cantat',
    'Com uma galinha a até 8 blocos e a noite já passada da metade, o galo canta e o dia começa.',
    'O mais humilde dos arautos é quem anuncia o sol.',
    'A coruja: com o dia já passado da metade e uma galinha por perto, recolhe-se o galinheiro e a noite começa.',
    20,
    200,
    (c) => {
      if (c.dim !== 'overworld') return c.fail('Aqui nenhum galo canta.');
      if (!c.beasts(8).some((e) => e.typeId.endsWith('chicken')))
        return c.fail('Falta uma galinha por perto.');
      const late = c.inv ? c.time > 6000 && c.time < 12500 : c.time > 18000 && c.time < 23400;
      if (!late)
        return c.fail(c.inv ? 'Ainda não passou do meio-dia.' : 'Ainda não passou da meia-noite.');
      c.sound('mob.chicken.say', 1.6);
      return c.hour(c.inv ? 13000 : 23500);
    },
  ],
  [
    'KEH',
    'Árvore de Natal',
    'Arbor Nativitatis',
    'Enfeita a árvore mirada por 5 min: até doze luzes entre as folhas e uma estrela no alto. E, uma vez por dia, há um presente ao pé dela para cada um dos seus a até 12 blocos.',
    'A noite mais comprida do ano é o princípio da luz.',
    'As luzes se veem de longe: cada luz acesa a até 8 blocos do ponto mirado, até dezesseis, lança um facho ao céu por 20 s.',
    11,
    60,
    (c) => {
      if (c.inv) {
        const lamps = c.find('light', 8, c.spot, 16);
        if (lamps.length === 0) return c.fail('Não há luz ali.');
        return c.every(1, 20, () => {
          for (const p of lamps) c.beam('star', p, up(p, 12));
        });
      }
      const leaves = c.find('leaf', 5, c.spot, 60);
      if (leaves.length < 4) return c.fail('Mire a copa de uma árvore.');
      const top = [...leaves].sort((a, b) => b.y - a.y)[0] ?? c.spot;
      let n = 0;
      for (const p of leaves) {
        const side = SIDES.map((s) => plus(p, s.x, 0, s.z)).find((q) => c.free(q));
        if (n < 12 && side && (p.x + p.y + p.z) % 2 === 0 && c.temp(side, 'light_block_12', 300))
          n += 1;
      }
      c.temp(up(top), 'light_block_15', 300);
      const foot = c.ground({ ...top, y: c.at.y + 1 }, 8) ?? c.at;
      if (c.recall('natal') !== c.day) {
        c.store('natal', c.day);
        const gifts = [
          'cookie',
          'apple',
          'honey_bottle',
          'pumpkin_pie',
          'emerald',
          'cake',
          'candle',
        ];
        c.folk(12)
          .slice(0, 6)
          .forEach(() => {
            c.item(gifts[Math.floor(Math.random() * gifts.length)] ?? 'cookie', up(foot, 0.5));
          });
      }
      return c.every(2, 150, (beat) => {
        c.circle('star', up(top, 1), 0.6);
        c.spark(beat % 2 === 0 ? 'flame' : 'heart', leaves[beat % leaves.length]);
      });
    },
  ],
  [
    'KEI',
    'Marco Miliário',
    'Miliarium',
    'Ergue no ponto mirado, para sempre, um marco: quatro pedregulhos e uma tocha no alto. O livro guarda onde fica o último que você ergueu.',
    'A estrada romana começava numa pedra.',
    'Aponta, por 15 s, o último marco que você ergueu, e diz a distância.',
    8,
    6,
    (c) => {
      if (c.inv) {
        const [x, y, z] = String(c.recall('marco') ?? '')
          .split(' ')
          .map(Number);
        if (x === undefined || y === undefined || z === undefined)
          return c.fail('Você ainda não ergueu marco algum.');
        const goal = { x, y, z };
        c.say(`O marco está a ${Math.round(dist(goal, c.at))} blocos.`);
        return c.every(1, 15, () => {
          const far = Math.max(1, dist(goal, c.at));
          c.beam('star', c.at, mid(c.at, goal, Math.min(1, 7 / far)));
        });
      }
      const foot = cell(c.top);
      if (![0, 1, 2, 3, 4].every((h) => c.free(up(foot, h))))
        return c.fail('Falta altura para o marco.');
      if (c.count('minecraft:cobblestone') < 4 || !c.take('torch'))
        return c.fail('São precisos 4 pedregulhos e uma tocha.');
      c.take('cobblestone', 4);
      for (let h = 0; h < 4; h += 1) c.turn(up(foot, h), 'cobblestone');
      c.turn(up(foot, 4), 'torch');
      c.store('marco', `${foot.x} ${foot.y} ${foot.z}`);
      return c.say(`Marco em ${foot.x}, ${foot.y}, ${foot.z}.`);
    },
  ],
  [
    'KEK',
    'Afinar o Instrumento',
    'Instrumentum Temperare',
    'O feitiço toca uma nota, e a ferramenta na sua mão outra. Cada gesto sobe um pouco a sua; depois da mais aguda, volta à grave. Quando as duas soarem iguais, agache-se: certo, 90 pontos de conserto; por um triz, 30; errado, nada. 40 s.',
    'Antes da música, o ouvido.',
    'Sem ajuda: a nota do feitiço soa uma só vez, e acertar paga também 15 de experiência.',
    8,
    35,
    (c) => {
      if ((c.hand?.maxDurability ?? 0) === 0) return c.fail('Segure uma ferramenta.');
      const goal = 1 + Math.floor(Math.random() * 7);
      let mine = 0;
      let over = false;
      const pitch = (n: number): number => 0.6 + n * 0.2;
      c.sound('note.flute', pitch(goal));
      if (!c.inv) {
        c.every(3, 13, () => {
          if (over) return false;
          c.sound('note.flute', pitch(goal));
          return true;
        });
      }
      c.when('swing', 40, () => {
        if (over) return;
        mine = (mine + 1) % 8;
        c.after(0.5, () => c.sound('note.harp', pitch(mine)));
      });
      return c.when('sneak', 40, () => {
        if (over) return;
        over = true;
        const miss = Math.abs(mine - goal);
        if (miss === 0) c.repair(90);
        else if (miss === 1) c.repair(30);
        if (miss === 0 && c.inv) c.xp(15);
        c.say(
          miss === 0
            ? 'Afinado!'
            : miss === 1
              ? 'Por um triz.'
              : mine < goal
                ? 'Ficou grave.'
                : 'Ficou agudo.',
        );
      });
    },
  ],

  // ── KF·: glory in the Middle ──────────────────────────────────────────────
  [
    'KFB',
    'Graças à Mesa',
    'Benedictio Mensae',
    'Por 5 min, inclinar-se (agachar) até 5 s antes de comer abençoa a refeição: ela sacia 4 a mais e cura 5 de você e de quem estiver a até 6 blocos.',
    'Entre a fome e o pão, há uma palavra a dizer.',
    'A ação de graças vem depois: agachar até 5 s após comer dá 12 de mana.',
    7,
    150,
    (c) => {
      let bowed = -1000;
      let ate = -1000;
      c.when('sneak', 300, () => {
        bowed = c.clock;
        if (!c.inv || Math.abs(c.clock - ate) > 100) return;
        ate = -1000;
        c.addMana(12);
      });
      return c.when('eat', 300, () => {
        ate = c.clock;
        if (c.inv || Math.abs(c.clock - bowed) > 100) return;
        bowed = -1000;
        c.feed(4);
        for (const f of c.folk(6)) c.heal(f, 5);
        c.spark('star', up(c.at, 2));
      });
    },
  ],
  [
    'KFC',
    'Lustre no Centro',
    'Lychnuchus Pensilis',
    'Acha o meio exato da sala em que você está (até 10 blocos para cada lado) e pendura no teto, ali, uma lanterna da sua mochila; ou põe no chão uma tocha, se só houver tocha.',
    'A luz posta no meio serve a todos os cantos.',
    'Leva você ao meio exato da sala e diz as medidas dela.',
    6,
    4,
    (c) => {
      const foot = up(cell(c.at), 1);
      const reach = (x: number, z: number): number => {
        for (let d = 1; d <= 10; d += 1) if (!c.free(plus(foot, x * d, 0, z * d))) return d - 1;
        return -1;
      };
      const [east, west, south, north] = [reach(1, 0), reach(-1, 0), reach(0, 1), reach(0, -1)];
      if ([east, west, south, north].some((d) => d < 0))
        return c.fail('Isto não é uma sala: falta parede.');
      const heart = plus(foot, Math.floor((east - west) / 2), 0, Math.floor((south - north) / 2));
      const high = Array.from({ length: 12 }, (_, i) => i + 1).find((h) => !c.free(up(heart, h)));
      if (c.inv) {
        c.move(c.me, plus(heart, 0.5, -1, 0.5));
        return c.say(
          `Sala de ${east + west + 1} por ${south + north + 1}, altura ${high ? high + 1 : 'aberta'}.`,
        );
      }
      if (high && c.take('lantern')) {
        const hook = up(heart, high - 1);
        c.turn(hook, 'lantern');
        c.setState(hook, 'hanging', true);
        return;
      }
      const ground = c.ground(heart, 3);
      if (ground && c.free(ground) && c.take('torch')) return void c.turn(ground, 'torch');
      return c.fail('Falta uma lanterna ou uma tocha.');
    },
  ],
  [
    'KFD',
    'Arco da Aliança',
    'Arcus Foederis',
    'Só vale sob chuva ou trovoada: ela para, um arco de sete cores se abre no céu à sua frente por 30 s, e todos os seus a até 24 blocos que estavam ao relento curam 10.',
    'Pus o meu arco nas nuvens, entre mim e a terra, e as águas não voltarão a ser dilúvio.',
    'Só vale sob céu limpo e de noite: um arco pálido, de lua, guarda quem de vocês estiver a até 8 blocos: Resistência por 30 s.',
    15,
    60,
    (c) => {
      if (c.dim !== 'overworld') return c.fail('Aqui não há céu.');
      if (c.inv ? c.sky !== 'Clear' || c.isDay : c.sky === 'Clear') {
        return c.fail(c.inv ? 'Só à noite, sem nuvens.' : 'Só depois de alguma chuva.');
      }
      const way = toPlane(c.look);
      const heart = c.ahead(14);
      if (c.inv) for (const f of c.folk(8)) c.fx(f, 'resistance', 30);
      else {
        for (const f of c.folk(24)) if (c.skylight(up(f.location)) > 13) c.heal(f, 10);
        c.weather('Clear');
      }
      const colours = ['flame', 'crit', 'star', 'leaf', 'drop', 'spell', 'soul'] as const;
      return c.every(1.5, 20, () => {
        colours.forEach((kind, i) => {
          if (c.inv && i > 1) return;
          for (let t = 0.1; t < 3.1; t += 0.3) {
            const r = 11 - i * 0.6;
            c.spark(
              c.inv ? 'snow' : kind,
              plus(heart, way.z * Math.cos(t) * r, Math.sin(t) * r, -way.x * Math.cos(t) * r),
            );
          }
        });
      });
    },
  ],
  [
    'KFE',
    'O Rei no Centro',
    'Rex in Medio',
    'Coroa o aliado, golem ou animal domado mirado por 60 s. Enquanto a vida do rei estiver acima da metade, você e os outros a até 10 blocos dele têm Força 2 e Resistência. Se ele cair abaixo dela, tudo acaba.',
    'O rei quase não anda: vale porque os outros estão em volta.',
    'Xeque-mate: marca o rei deles, o inimigo mirado. Se ele cair em 60 s, os outros a até 16 blocos largam as armas por 20 s.',
    15,
    55,
    (c) => {
      if (c.inv) {
        const e = c.foe();
        if (!e) return c.fail('Qual deles é o rei?');
        c.title(e, '§6Rei', 60);
        const end = (ev: { e: Being | null }): void => {
          if (ev.e?.id !== e.id) return;
          for (const x of c.foes(16, ev.e.location)) {
            c.fx(x, 'weakness', 20, 9);
            c.fx(x, 'slowness', 20, 2);
          }
          c.say('Xeque-mate.');
          c.after(0, () => c.end());
        };
        c.when('kill', 60, end);
        return c.when('die', 60, end);
      }
      const king = c.aim && !c.aim.isHostile && !c.aim.isPlayer ? c.aim : c.folk(12)[1];
      if (!king) return c.fail('Falta a quem coroar.');
      c.title(king, '§6Rei', 60);
      return c.every(2, 30, () => {
        const n = c.now(king);
        if (!n || share(n) < 0.5) {
          c.say('O rei caiu.');
          return false;
        }
        c.circle('star', up(n.location, 2.2), 0.4);
        for (const f of c.folk(10, n.location)) {
          if (f.id === n.id || dist(f.location, n.location) > 10) continue;
          c.fx(f, 'strength', 3, 2);
          c.fx(f, 'resistance', 3);
        }
        return true;
      });
    },
  ],
  [
    'KFF',
    'Caixinha de Música',
    'Capsula Canora',
    'Componha: por 8 s, cada gesto seu grava uma nota, no tempo em que você o fez. Depois a caixinha toca a melodia três vezes, e a cada nota os inimigos a até 7 blocos sofrem 2.',
    'Quem compõe ouve primeiro por dentro, e o que toca depois é a lembrança.',
    'A cada nota, os seus a até 7 blocos curam 1.',
    14,
    32,
    (c) => {
      const notes: number[] = [];
      let beat = 0;
      c.say('Componha!');
      c.when('swing', 8, () => {
        if (notes.length < 12) notes.push(beat);
        c.sound('note.harp', 0.8 + (notes.length % 5) * 0.2);
      });
      c.every(0.5, 16, () => {
        beat += 1;
      });
      return c.after(9, () => {
        if (notes.length === 0) return c.say('Silêncio também é música, mas não toca.');
        return c.every(0.5, 48, (n) => {
          const played = notes.filter((x) => x === n % 16).length;
          if (played === 0) return;
          c.sound('note.harp', 0.8 + (n % 5) * 0.2);
          c.circle('note', c.at, 2);
          if (c.inv) for (const f of c.folk(7)) c.heal(f, played);
          else for (const e of c.foes(7)) c.hurt(e, 2 * played);
        });
      });
    },
  ],
  [
    'KFG',
    'O Flautista de Hamelin',
    'Tibicen Hamelensis',
    'Por 25 s, enquanto você andar, os inimigos a até 12 blocos com 24 de vida ou menos o seguem encantados, em fila, sem bater. Se você parar por mais de 1 s, o encanto acaba. Leve-os para onde quiser: um rio, um penhasco.',
    'No meio do caminho entre a música e o abismo, eles só ouviam a música.',
    'São os animais que o seguem, pelo mesmo tempo, e cada um se cura 1 a cada 2 s de passeio.',
    15,
    35,
    (c) => {
      let last = c.at;
      let idle = 0;
      return c.every(0.5, 50, (beat) => {
        idle = dist(c.at, last) > 0.35 ? 0 : idle + 1;
        const tail = last;
        last = c.at;
        if (idle > 2 && beat > 4) {
          c.say('A flauta se calou.');
          return false;
        }
        if (beat % 2 === 0) c.sound('note.flute', 0.9 + (beat % 6) * 0.12);
        const crowd = c.inv
          ? c.beasts(12)
          : c.foes(12).filter((e) => (e.health?.current ?? 99) <= 24);
        crowd.forEach((e, i) => {
          const goal = mid(c.at, tail, 1 + i * 0.8);
          if (dist(e.location, goal) > 1.5) c.pull(e, goal, 0.55, 0.12);
          if (!c.inv) c.fx(e, 'weakness', 1, 9);
          else if (beat % 4 === 0) c.heal(e, 1);
        });
        return true;
      });
    },
  ],
  [
    'KFH',
    'Rede entre Duas Árvores',
    'Lectulus Pensilis',
    'Fique no meio de duas árvores, com um tronco de cada lado a até 5 blocos, e quieto por 8 s: a rede balança, e você recebe 10 de vida, 25 de mana e 4 de saciedade.',
    'Entre um tronco e outro há um lugar feito para não fazer nada.',
    'Um cipó esticado entre os dois troncos: por 40 s, o inimigo que passar entre as duas árvores tropeça, com 5 de dano e 4 s no chão.',
    8,
    60,
    (c) => {
      const pairs = (
        [
          [1, 0],
          [0, 1],
          [1, 1],
          [1, -1],
        ] as const
      )
        .map(([x, z]) => {
          const find = (s: number): Vec | null => {
            for (let d = 1; d <= 5; d += 1) {
              const p = plus(cell(c.at), x * d * s, 1, z * d * s);
              if (c.is(p, 'log')) return p;
            }
            return null;
          };
          return [find(1), find(-1)] as const;
        })
        .find(([a, b]) => a !== null && b !== null);
      const [a, b] = pairs ?? [null, null];
      if (!a || !b) return c.fail('Fique entre dois troncos.');
      if (c.inv) {
        const down = new Set<string>();
        return c.every(0.5, 80, () => {
          c.beam('leaf', a, b);
          for (const e of c.foes(6, mid(a, b))) {
            const t = Math.min(1, dist(e.location, a) / Math.max(1, dist(a, b)));
            if (down.has(e.id) || dist(mid(a, b, t), up(e.location)) > 1.4) continue;
            down.add(e.id);
            c.hurt(e, 5);
            c.fx(e, 'slowness', 4, 9);
          }
        });
      }
      const seat = c.at;
      return c.every(1, 8, (beat) => {
        if (dist(c.at, seat) > 0.7) {
          c.say('A rede virou.');
          return false;
        }
        c.beam('leaf', a, b);
        if (beat < 7) return true;
        c.heal(c.me, 10);
        c.addMana(25);
        c.feed(4);
        return false;
      });
    },
  ],
  [
    'KFI',
    'Abóbada',
    'Fornix',
    'Fecha sobre a sua cabeça, para sempre, uma abóbada de 5 por 5 com os seus pedregulhos (até 29), a 4 blocos do chão, e uma luz na pedra do meio.',
    'Cem pedras caem sozinhas; é a do meio que as sustenta todas.',
    'Tira a pedra do meio: a abóbada sobre a sua cabeça se desmonta, e os pedregulhos a até 3 blocos, acima de você, voltam para a mochila.',
    14,
    15,
    (c) => {
      const heart = cell(c.at);
      if (c.inv) {
        const vault = c
          .find(['minecraft:cobblestone'], 3, up(heart, 5), 60)
          .filter((p) => p.y > heart.y + 1);
        const n = vault.filter((p) => c.wipe(p)).length;
        return n > 0 ? c.give('cobblestone', n) : c.fail('Não há abóbada sobre você.');
      }
      let n = 0;
      const lay = (p: Vec): void => {
        if (!c.free(p) || c.count('minecraft:cobblestone') < 1) return;
        if (c.turn(p, 'cobblestone')) {
          c.take('cobblestone');
          n += 1;
        }
      };
      for (const p of square(up(heart, 4), 2)) {
        if (Math.max(Math.abs(p.x - heart.x), Math.abs(p.z - heart.z)) === 2) lay(p);
      }
      for (const p of square(up(heart, 5), 1)) lay(p);
      if (n === 0) return c.fail('Falta pedregulho ou espaço acima.');
      c.take('torch');
      const lamp = up(heart, 4);
      if (c.free(lamp)) c.turn(lamp, 'light_block_15');
      return c.say(`${n} pedra(s).`);
    },
  ],
  [
    'KFK',
    'Batuta do Maestro',
    'Virgula Magistri',
    'Com um graveto na mão, reja por 40 s: a cada gesto, quem você estiver olhando, a até 20 blocos, entra ou se cala. O aliado ganha Força e Velocidade por 5 s; o inimigo perde a força por 5 s.',
    'O maestro não toca nada: fica no meio, e por ele passa tudo.',
    'Tutti: cada gesto rege todos ao mesmo tempo, a até 8 blocos, mas por 1 s só.',
    12,
    35,
    (c) => {
      const baton = (): boolean => c.hand?.typeId === 'minecraft:stick';
      if (!baton()) return c.fail('Falta a batuta: um graveto na mão.');
      return c.when('swing', 40, () => {
        if (!baton()) return;
        const secs = c.inv ? 1 : 5;
        const seen = c.sight(20);
        const players = c.inv ? [...c.foes(8), ...c.folk(8)] : seen ? [seen] : [];
        for (const e of players) {
          c.spark('note', up(e.location, 2));
          if (e.isHostile) c.fx(e, 'weakness', secs, 6);
          else {
            c.fx(e, 'strength', secs, 2);
            c.fx(e, 'speed', secs);
          }
        }
      });
    },
  ],

  // ── KG·: glory at the End ─────────────────────────────────────────────────
  [
    'KGB',
    'Coroa da Vida',
    'Corona Vitae',
    'Prova de 60 s: se nesse tempo sua vida descer a 5 ou menos e você chegar vivo ao fim, sem fugir a mais de 30 blocos, recebe a coroa: vida cheia, Absorção 4 por 3 min e 30 de experiência. Sem prova, sem coroa.',
    'Sê fiel até a morte, e eu te darei a coroa da vida.',
    'A prova é do aliado mirado ou mais próximo: a mesma coroa, para ele.',
    11,
    120,
    (c) => {
      const who = c.inv ? (c.aim && !c.aim.isHostile ? c.aim : c.folk(12)[1]) : c.me;
      if (!who) return c.fail('Falta de quem seja a prova.');
      const field = who.location;
      let tried = false;
      return c.every(1, 60, (beat) => {
        const n = c.now(who);
        if (!n) return false;
        if ((n.health?.current ?? 20) <= 5 && !tried) {
          tried = true;
          c.say('A prova começou.');
        }
        if (dist(n.location, field) > 30) {
          c.say('A prova ficou para trás.');
          return false;
        }
        if (beat < 59 || !tried) return true;
        c.heal(n, 200);
        c.fx(n, 'absorption', 180, 4);
        if (!c.inv) c.xp(30);
        c.circle('star', up(n.location, 2), 0.6);
        return false;
      });
    },
  ],
  [
    'KGC',
    'Escolta até Casa',
    'Usque Domum',
    'Por 3 min, enquanto cada passo o aproximar da sua âncora (o lugar que você gravou), nenhum inimigo chega a menos de 4 blocos de você, e as flechas não o alcançam. Parar ou desviar suspende.',
    'O anjo acompanha até o fim do caminho, e o fim é a porta de casa.',
    'Escolta de partida: vale para cada passo que o afasta dela.',
    13,
    120,
    (c) => {
      const home = c.anchor;
      if (!home || home.dim !== c.dim) return c.fail('Falta uma âncora gravada neste mundo.');
      let last = dist(c.at, home);
      let going = false;
      c.every(0.5, 360, () => {
        const now = dist(c.at, home);
        going = c.inv ? now - last > 0.2 : last - now > 0.2;
        last = now;
        if (!c.inv && now < 4) {
          c.say('Em casa.');
          return false;
        }
        if (going) for (const e of c.foes(4)) c.push(e, c.at, 1);
        return true;
      });
      return c.when('hurt', 180, (ev) => {
        if (going && ev.kind === 'projectile') ev.stop();
      });
    },
  ],
  [
    'KGD',
    'Desenhar no Céu',
    'In Caelo Pingere',
    'Por 60 s, cada gesto prega uma estrela a 16 blocos, para onde você olha, ligada à anterior por um traço. O desenho, de até doze estrelas, fica no céu por 4 min, e cada uma dá 1 de mana.',
    'No fim do dia, quem olha para cima ainda pode acrescentar uma figura.',
    'O desenho cai: os inimigos a até 3 blocos sob cada estrela, no fim dos 60 s ou ao agachar, sofrem 3 por estrela.',
    8,
    60,
    (c) => {
      const stars: Vec[] = [];
      c.when('swing', 60, () => {
        if (stars.length >= 12) return;
        stars.push(plus(up(c.at, 1.6), c.look.x * 16, c.look.y * 16, c.look.z * 16));
        if (!c.inv) c.addMana(1);
      });
      let fell = false;
      const fall = (): void => {
        if (fell) return;
        fell = true;
        for (const s of stars) {
          const foot = c.ground(s, 24) ?? s;
          c.beam('star', s, foot);
          for (const e of c.foes(3, foot)) c.hurt(e, 3);
        }
        c.end();
      };
      if (c.inv) {
        c.when('sneak', 60, () => stars.length > 0 && fall());
        c.after(60, fall);
      }
      return c.every(2, c.inv ? 30 : 150, () => {
        stars.forEach((s, i) => {
          c.spark('star', s);
          const before = stars[i - 1];
          if (before) c.beam('dust', before, s);
        });
      });
    },
  ],
  [
    'KGE',
    'Arco do Triunfo',
    'Arcus Triumphalis',
    'Um arco de quartzo de 5 por 5 se ergue no ponto mirado por 60 s. Cada um dos seus que passar sob ele, uma vez, sai com Força, Absorção 2 e Velocidade por 60 s, e você ganha 5 de experiência.',
    'O homem passa uma vez pelo arco, e a cidade se lembra.',
    'As Forcas Caudinas: cada inimigo que passar sob o arco sai humilhado, fraco e lento por 25 s, com 6 de dano.',
    16,
    55,
    (c) => {
      const foot = cell(c.top);
      const way = cardinal(c.look);
      const side = { x: way.z === 0 ? 0 : 1, z: way.z === 0 ? 1 : 0 };
      let n = 0;
      for (const s of [-2, -1, 0, 1, 2]) {
        for (let h = 0; h < 5; h += 1) {
          if (Math.abs(s) < 2 && h < (s === 0 ? 4 : 3)) continue;
          if (c.temp(plus(foot, side.x * s, h, side.z * s), 'quartz_block', 60)) n += 1;
        }
      }
      if (n < 8) return c.fail('Falta espaço para o arco.');
      const passed = new Set<string>();
      return c.every(0.5, 120, () => {
        const crowd = c.inv ? c.foes(2, foot) : c.folk(2, foot);
        for (const e of crowd) {
          if (passed.has(e.id) || dist(e.location, plus(foot, 0.5, 0, 0.5)) > 1.7) continue;
          passed.add(e.id);
          if (c.inv) {
            c.hurt(e, 6);
            c.fx(e, 'weakness', 25, 3);
            c.fx(e, 'slowness', 25, 2);
            continue;
          }
          c.fx(e, 'strength', 60);
          c.fx(e, 'absorption', 60, 2);
          c.fx(e, 'speed', 60);
          c.xp(5);
        }
      });
    },
  ],
  [
    'KGF',
    'Moral da História',
    'Fabula Docet',
    'Por 2 min, cada inimigo derrotado deixa a moral da sua fábula e o dom que ela ensina, por 40 s: o zumbi, devagar se vai longe (Resistência); o creeper, quem guarda raiva estoura (Regeneração); a aranha, mais vale jeito (Salto 2); o esqueleto, de longe todos são valentes (Velocidade 2); os outros, a união faz a força (Força).',
    'A fábula só vale pelo que diz no fim.',
    'A moral é para os outros: o dom vai para os aliados a até 14 blocos, e não para você.',
    13,
    100,
    (c) => {
      const fables: readonly (readonly [RegExp, string, string, number])[] = [
        [/zombie|husk|drowned/, 'Devagar se vai longe.', 'resistance', 1],
        [/creeper/, 'Quem guarda raiva um dia estoura.', 'regeneration', 1],
        [/spider/, 'Mais vale jeito que força.', 'jump_boost', 2],
        [/skeleton|stray|bogged/, 'De longe, todos são valentes.', 'speed', 2],
        [/./, 'A união faz a força.', 'strength', 1],
      ];
      return c.when('kill', 120, (ev) => {
        const fable = fables.find(([kind]) => kind.test(ev.e?.typeId ?? '-'));
        if (!fable) return;
        c.say(fable[1]);
        for (const f of c.inv ? c.folk(14).slice(1) : [c.me]) c.fx(f, fable[2], 40, fable[3]);
      });
    },
  ],
  [
    'KGG',
    'O Lobo e o Cordeiro',
    'Lupus et Agnus',
    'Por 40 s, a até 14 blocos daqui, ninguém fere ninguém: cada inimigo vai deitar-se ao lado do animal mais próximo, e você também não consegue bater. Cada par que durar até o fim dá 4 de experiência.',
    'O lobo habitará com o cordeiro, e não haverá mal em todo o meu santo monte.',
    'Aconchego: os animais dali se deitam dois a dois, e cada par se cura por inteiro.',
    18,
    70,
    (c) => {
      const mount = c.at;
      const lambs = c.beasts(14);
      if (lambs.length === 0) return c.fail('Falta o cordeiro.');
      const nearest = (at: Vec, but = ''): Being | undefined =>
        c
          .beasts(16, mount)
          .filter((e) => e.id !== but)
          .sort((a, b) => dist(a.location, at) - dist(b.location, at))[0];
      if (c.inv) {
        for (const e of lambs) {
          const mate = nearest(e.location, e.id);
          if (!mate) return c.fail('Falta o par.');
          c.pull(e, mate.location, 0.7);
          c.heal(e, 60);
        }
        return;
      }
      c.when('strike', 40, (ev) => ev.stop());
      c.when('hurt', 40, (ev) => ev.e && ev.stop());
      return c.every(1, 40, (beat) => {
        let pairs = 0;
        for (const e of c.foes(14, mount)) {
          const lamb = nearest(e.location);
          c.fx(e, 'weakness', 2, 9);
          if (!lamb) continue;
          if (dist(lamb.location, e.location) > 2.5) c.pull(e, lamb.location, 0.5);
          else {
            c.halt(e);
            pairs += 1;
          }
        }
        if (beat === 39) c.xp(Math.min(40, pairs * 4));
      });
    },
  ],
  [
    'KGH',
    'Cornucópia',
    'Cornu Copiae',
    'Conta as plantas maduras a até 8 blocos, sem colher nenhuma, e derrama aos seus pés um alimento diferente a cada 2 s, um para cada duas delas, até oito.',
    'No fim da estação, o chifre se vira e não para de dar.',
    'Derrama para os bichos: um alimento a cada 2 s cura 8 do animal mais ferido a até 12 blocos.',
    13,
    90,
    (c) => {
      const ripe = c.find('crop', 8, c.at, 60).filter((p) => c.ripe(p)).length;
      const n = Math.min(8, Math.ceil(ripe / 2));
      if (n === 0) return c.fail('Nada maduro por perto.');
      const food = [
        'apple',
        'bread',
        'melon_slice',
        'baked_potato',
        'pumpkin_pie',
        'sweet_berries',
        'cookie',
        'honey_bottle',
      ];
      return c.every(2, n, (beat) => {
        if (!c.inv) return c.item(food[beat % food.length] ?? 'apple', c.ahead(1, 1));
        const beast = c.beasts(12).sort((a, b) => share(a) - share(b))[0];
        c.beam('leaf', c.at, beast?.location);
        return c.heal(beast, 8);
      });
    },
  ],
  [
    'KGI',
    'Última Demão',
    'Cera Extrema',
    'Encera o cobre a até 4 blocos do ponto mirado: ele fica para sempre na cor em que está. Um favo de mel para cada oito blocos.',
    'O acabamento é o que faz a obra resistir ao tempo.',
    'Tira a cera, e o cobre volta a envelhecer.',
    8,
    8,
    (c) => {
      const plain = ['copper_block', 'exposed_copper', 'weathered_copper', 'oxidized_copper'];
      const waxed = [
        'waxed_copper',
        'waxed_exposed_copper',
        'waxed_weathered_copper',
        'waxed_oxidized_copper',
      ];
      const [from, to] = c.inv ? [waxed, plain] : [plain, waxed];
      let n = 0;
      for (const p of c.find(
        from.map((k) => `minecraft:${k}`),
        4,
        c.spot,
        60,
      )) {
        if (!c.inv && n % 8 === 0 && !c.take('honeycomb')) break;
        if (c.turn(p, to[from.indexOf(bare(c.type(p)))] ?? 'copper_block')) n += 1;
      }
      return n > 0
        ? c.say(`${n} bloco(s).`)
        : c.fail(c.inv ? 'Não há cobre encerado ali.' : 'Falta cobre ali, ou favo de mel.');
    },
  ],
  [
    'KGK',
    'Cumeeira',
    'Culmen Tecti',
    'Cobre a casa: sobre o retângulo entre você e o ponto mirado, ergue um telhado de duas águas com as tábuas da sua mochila, a partir de 3 blocos acima dos seus pés. Até 60 tábuas.',
    'O pau da cumeeira é o último a subir, e nesse dia os pedreiros fazem festa.',
    'Laje: em vez de duas águas, um teto plano, à mesma altura.',
    12,
    8,
    (c) => {
      const a = cell(c.at);
      const b = cell(c.spot);
      const [x0, x1] = [Math.min(a.x, b.x), Math.max(a.x, b.x)];
      const [z0, z1] = [Math.min(a.z, b.z), Math.max(a.z, b.z)];
      if (x1 - x0 < 2 || z1 - z0 < 2) return c.fail('Mire o canto oposto da casa.');
      const planks = [
        'oak',
        'spruce',
        'birch',
        'dark_oak',
        'jungle',
        'acacia',
        'cherry',
        'mangrove',
        'pale_oak',
      ]
        .map((w) => `${w}_planks`)
        .find((k) => c.count(`minecraft:${k}`) > 0);
      if (!planks) return c.fail('Faltam tábuas.');
      const across = x1 - x0 <= z1 - z0;
      let n = 0;
      for (let x = x0; x <= x1; x += 1) {
        for (let z = z0; z <= z1; z += 1) {
          const rise = across ? Math.min(x - x0, x1 - x) : Math.min(z - z0, z1 - z);
          const p = { x, y: a.y + 3 + (c.inv ? 0 : rise), z };
          if (n >= 60 || !c.free(p) || !c.take(planks)) continue;
          if (c.turn(p, planks)) n += 1;
          else c.give(planks);
        }
      }
      return n > 0 ? c.say(`${n} tábua(s).`) : c.fail('Não há onde assentar o telhado.');
    },
  ],

  // ── KH·: glory ever greater ───────────────────────────────────────────────
  [
    'KHB',
    'Para a Maior Glória de Deus',
    'Ad Maiorem Dei Gloriam',
    'Uma escada de obras: derrote 1 inimigo, depois 2, depois 3, depois 4, cada degrau em até 60 s. Cada degrau vencido cura 4, 8, 12, 16 dos seus a até 16 blocos e dá 4, 8, 12, 16 de experiência.',
    'O lema de Inácio: não o bom, mas o maior.',
    'A mesma escada, de trabalho: 10, 20, 30, 40 blocos quebrados, com mana em vez de vida.',
    12,
    100,
    (c) => {
      let step = 1;
      let done = 0;
      let since = 0;
      const size = c.inv ? 10 : 1;
      c.say(`1º degrau: ${size}.`);
      c.when(c.inv ? 'mine' : 'kill', 240, () => {
        done += 1;
        if (done < step * size) return;
        done = 0;
        since = 0;
        c.xp(step * 4);
        if (c.inv) c.addMana(step * 4);
        else for (const f of c.folk(16)) c.heal(f, step * 4);
        step += 1;
        if (step > 4) {
          c.say('Magis!');
          c.after(0, () => c.end());
        } else c.say(`${step}º degrau: ${step * size}.`);
      });
      return c.every(1, 240, () => {
        since += 1;
        if (since < 60) return;
        c.say('A escada parou.');
        c.end();
      });
    },
  ],
  [
    'KHC',
    'À Sombra das Asas',
    'Sub Umbra Alarum',
    'Por 45 s, nenhuma flecha ou projétil o fere, e cada um que chega abre mais as asas: começam em 2 blocos e crescem 1 por projétil, até 10. Inimigo que estiver debaixo delas é soprado para fora a cada 2 s.',
    'Ele te cobrirá com as suas penas.',
    'As asas se abrem com os golpes de perto, que ferem metade; e quem de vocês estiver debaixo delas cura 1 a cada 2 s.',
    15,
    42,
    (c) => {
      let r = 2;
      c.when('hurt', 45, (ev) => {
        const arrow = ev.kind === 'projectile';
        if (!ev.e || arrow === c.inv) return;
        if (arrow) ev.stop();
        else ev.n /= 2;
        r = Math.min(10, r + 1);
      });
      return c.every(2, 22, () => {
        c.circle('snow', up(c.at), r);
        if (c.inv) {
          for (const f of c.folk(r)) if (dist(f.location, c.at) <= r) c.heal(f, 1);
        } else for (const e of c.foes(r)) c.push(e, c.at, 1.1, 0.25);
      });
    },
  ],
  [
    'KHD',
    'Fogueira de São João',
    'Ignis Sancti Ioannis',
    'Acende uma fogueira no ponto mirado por 90 s. Cada tronco que você jogar perto dela a faz crescer: começa aquecendo a 4 blocos e ganha 2 por tronco, até 16; quem de vocês estiver no calor cura 1 a cada 3 s. Pular junto dela dá 5 de experiência, uma vez.',
    'Na noite mais curta, o fogo sobe até perto das estrelas.',
    'O fogo cresce do mesmo modo, mas queima: 2 por segundo aos inimigos a até a metade daquele alcance.',
    13,
    80,
    (c) => {
      const hearth = c.top;
      if (!c.temp(hearth, 'campfire', 90)) return c.fail('Não há onde acender a fogueira.');
      let r = 4;
      let jumped = false;
      c.when('drop', 90, (ev) => {
        const log = ev.e;
        if (!log?.item || !/_log|_wood|planks/.test(log.item.typeId)) return;
        c.after(1, () => {
          const n = c.now(log);
          if (!n || dist(n.location, hearth) > 5 || r >= 16 || !c.collect(n)) return;
          r = Math.min(16, r + 2 * Math.min(6, n.item?.amount ?? 1));
          c.say(`O calor chega a ${c.inv ? r / 2 : r} blocos.`);
        });
      });
      c.when('jump', 90, () => {
        if (jumped || dist(c.at, hearth) > 2.2) return;
        jumped = true;
        c.xp(5);
        c.say('Viva São João!');
      });
      return c.every(1, 90, (beat) => {
        c.beam('flame', hearth, up(hearth, 1 + r / 4));
        if (c.inv) {
          for (const e of c.foes(r / 2, hearth)) c.hurt(e, 2, 'fire');
        } else if (beat % 3 === 0) {
          for (const f of c.folk(r, hearth)) if (dist(f.location, hearth) <= r) c.heal(f, 1);
        }
      });
    },
  ],
  [
    'KHE',
    'Do Alto do Palanque',
    'E Rostris',
    'Suba ao menos 2 blocos acima do povo e fale por 6 s sem sair do lugar: cada aldeão, golem ou aliado a até 16 blocos e abaixo de você ganha Força e Resistência por 60 s, e você 3 de experiência por ouvinte, até 30.',
    'Quanto maior o público, maior deve ser o que se diz.',
    'Do banco do ouvinte: se houver alguém dos seus ao menos 2 blocos acima, a até 16, 6 s parado dão a você Pressa e Velocidade por 60 s.',
    9,
    80,
    (c) => {
      const crowd = (): Being[] =>
        c
          .folk(16)
          .slice(1)
          .filter((f) => (c.inv ? f.location.y - c.at.y : c.at.y - f.location.y) >= 2);
      if (crowd().length === 0)
        return c.fail(c.inv ? 'Ninguém fala do alto.' : 'Falta altura, ou falta público.');
      const seat = c.at;
      return c.every(1, 6, (beat) => {
        if (dist(c.at, seat) > 1) {
          c.say('O discurso foi interrompido.');
          return false;
        }
        c.spark('note', up(c.at, 2));
        if (beat < 5) return true;
        if (c.inv) {
          c.fx(c.me, 'haste', 60);
          c.fx(c.me, 'speed', 60);
          return false;
        }
        const all = crowd();
        for (const f of all) {
          c.fx(f, 'strength', 60);
          c.fx(f, 'resistance', 60);
        }
        c.xp(Math.min(30, all.length * 3));
        return false;
      });
    },
  ],
  [
    'KHF',
    'Gabolice',
    'Iactantia',
    'Por 45 s, cada golpe no ar é uma bravata: soma 2 ao seu próximo golpe certeiro, até 16, e o mesmo tanto à próxima ferida que você levar. Quem se gaba, que acerte primeiro.',
    'A glória que alguém dá a si mesmo cresce depressa e cobra depressa.',
    'Modéstia: cada golpe no ar que você evitar por 5 s soma 2 ao próximo certeiro, até 10, e não cobra nada.',
    10,
    36,
    (c) => {
      let boast = 0;
      let quiet = 0;
      c.when('swing', 45, () => {
        quiet = 0;
        if (!c.inv) boast = Math.min(16, boast + 2);
      });
      if (c.inv) {
        c.every(1, 45, () => {
          quiet += 1;
          if (quiet % 5 === 0) boast = Math.min(10, boast + 2);
        });
      }
      c.when('strike', 45, (ev) => {
        ev.n += boast;
        boast = 0;
      });
      return c.when('hurt', 45, (ev) => {
        if (c.inv || boast === 0) return;
        ev.n += boast;
        boast = 0;
        c.say('A bravata custou caro.');
      });
    },
  ],
  [
    'KHG',
    'Lançai a Rede à Direita',
    'Mittite in Dexteram',
    'A rede só se enche do lado certo: por 30 s, faça um gesto quando houver água à sua direita, a até 5 blocos, e nenhuma à esquerda. Uma vez, vêm sete peixes.',
    'Lançai a rede à direita da barca: e já não a podiam puxar, de tantos peixes.',
    'O peixe com a moeda: com água à sua esquerda, um gesto traz um só peixe e, uma vez por dia, uma esmeralda na boca dele.',
    10,
    60,
    (c) => {
      let done = false;
      const wet = (s: number): boolean => {
        const way = toPlane(c.look);
        // The right hand of one who looks along (x, z) is (-z, x).
        const heart = plus(c.at, -way.z * 3 * s, -1, way.x * 3 * s);
        return c.find('water', 2, heart, 1).length > 0;
      };
      return c.when('swing', 30, () => {
        if (done) return;
        const right = wet(1);
        const left = wet(-1);
        if (c.inv ? !left : !right || left) return c.say('A rede voltou vazia.');
        done = true;
        c.sound('random.splash');
        if (!c.inv) {
          c.give('cod', 4);
          return c.give('salmon', 3);
        }
        c.give('cod');
        if (c.recall('moeda') === c.day) return;
        c.store('moeda', c.day);
        c.give('emerald');
      });
    },
  ],
  [
    'KHH',
    'Carruagem de Abóbora',
    'Cucurbita Magna',
    'De noite, uma abóbora de 3 por 3 por 3 cresce em volta de você, oca e iluminada: abrigo que dura exatamente até a meia-noite. Dentro dela você cura 1 a cada 3 s.',
    'O que cresceu por encanto acaba na última badalada.',
    'Colhe todas as abóboras e melancias a até 8 blocos, sem arrancar os pés.',
    15,
    60,
    (c) => {
      if (c.inv) {
        const fruit = c.find(['minecraft:pumpkin', 'minecraft:melon_block'], 8, c.at, 40);
        const n = fruit.filter((p) => c.dig(p)).length;
        return n > 0 ? c.say(`${n} fruto(s).`) : c.fail('Não há abóbora nem melancia.');
      }
      const left = Math.floor((18000 - c.time) / 20);
      if (c.dim !== 'overworld' || c.time < 12500 || left < 10)
        return c.fail('Só entre o anoitecer e a meia-noite.');
      const heart = cell(c.at);
      let n = 0;
      for (const h of [0, 1, 2]) {
        for (const p of square(up(heart, h), 1)) {
          if (h < 2 && p.x === heart.x && p.z === heart.z) continue;
          if (c.temp(p, 'pumpkin', left)) n += 1;
        }
      }
      if (n < 8) return c.fail('Falta espaço para ela crescer.');
      c.temp(up(heart), 'light_block_10', left);
      c.say(`Até a meia-noite: ${Math.floor(left / 60)} min ${left % 60} s.`);
      return c.every(3, Math.floor(left / 3), () => {
        if (dist(c.at, plus(heart, 0.5, 0, 0.5)) < 1.2) c.heal(c.me, 1);
      });
    },
  ],
  [
    'KHI',
    'Pirâmide',
    'Pyramis',
    'Ergue no ponto mirado, para sempre, uma pirâmide com a pedra ou a areia que você segura, tão grande quanto a pilha permitir: 10 blocos fazem uma de 3 de base; 35, uma de 5.',
    'Quarenta séculos: a forma que melhor aguenta crescer.',
    'Ao contrário, uma pedreira em degraus: escava no ponto mirado 5 por 5, depois 3 por 3, depois 1, e recolhe tudo.',
    14,
    12,
    (c) => {
      const foot = cell(c.top);
      if (c.inv) {
        let n = 0;
        for (const [h, half] of [
          [-1, 2],
          [-2, 1],
          [-3, 0],
        ] as const) {
          for (const p of square(up(foot, h), half)) {
            if ((c.is(p, 'stone') || c.is(p, 'soil') || c.is(p, 'sand')) && c.dig(p)) n += 1;
          }
        }
        return n > 0 ? void c.wear(Math.ceil(n / 4)) : c.fail('Não há o que escavar.');
      }
      const kind = bare(c.hand?.typeId ?? '');
      const good =
        STONES.includes(kind) ||
        /^(sand|red_sand|red_sandstone|cobbled_deepslate|mossy_cobblestone)$/.test(kind);
      const stock = c.count(`minecraft:${kind}`);
      if (!good || stock < 10) return c.fail('Segure ao menos 10 blocos de pedra ou areia.');
      const half = stock >= 35 ? 2 : 1;
      let n = 0;
      for (let h = 0; h <= half; h += 1) {
        for (const p of square(up(foot, h), half - h)) {
          if (!c.free(p) || !c.take(kind)) continue;
          if (c.turn(p, kind)) n += 1;
          else c.give(kind);
        }
      }
      return n > 0 ? undefined : c.fail('Falta espaço.');
    },
  ],
  [
    'KHK',
    'Trabuco',
    'Trebuchet',
    'Monte guarda no lugar: a cada 3 s, por 30 s, uma pedra voa até onde você estiver olhando, a até 48 blocos, e cai 1,5 s depois. A primeira fere 6 a até 3 blocos, e cada seguinte 2 a mais. Gasta 2 pedregulhos por tiro. Sair do lugar desmonta.',
    'Quanto mais tiros, mais certa a mira e maior a pedra.',
    'Lança coisas em vez de pedras: cada tiro leva até lá, inteira, uma peça do que você segura.',
    16,
    30,
    (c) => {
      const post = c.at;
      return c.every(3, 10, (beat) => {
        if (dist(c.at, post) > 2) {
          c.say('O trabuco foi desmontado.');
          return false;
        }
        const goal = c.gaze(48);
        if (!goal || dist(goal, c.at) < 5) return true;
        const held = bare(c.hand?.typeId ?? '');
        if (c.inv ? !held || !c.take(held) : !c.take('cobblestone', 2)) {
          c.say('Acabou a munição.');
          return false;
        }
        const arch = up(mid(c.at, goal), 10);
        c.sound('random.bow', 0.5);
        c.beam('dust', c.at, arch);
        c.after(1.5, () => {
          c.beam('dust', arch, goal);
          if (c.inv) return c.item(held, up(goal, 1.2));
          for (const e of c.foes(3, up(goal))) c.hurt(e, 6 + beat * 2);
          return c.circle('crit', up(goal), 2);
        });
        return true;
      });
    },
  ],

  // ── KI·: glory as Equality ────────────────────────────────────────────────
  [
    'KIB',
    'Rosácea',
    'Rosa Vitrea',
    'Abre na parede mirada, para sempre, uma rosácea de 5 por 5: vidro de cinco cores em perfeita simetria, com cantos de pedra. Gasta até 21 vidros da mochila, e a parede tirada volta para você.',
    'Todos os raios iguais, todos vindos do mesmo centro.',
    'Uma seteira: abre só uma fenda de luz, 1 por 3, no lugar mirado.',
    13,
    8,
    (c) => {
      if (c.free(c.spot)) return c.fail('Mire uma parede.');
      const way = cardinal(c.look);
      const side = { x: way.z === 0 ? 0 : 1, z: way.z === 0 ? 1 : 0 };
      const heart = cell(c.spot);
      let n = 0;
      for (let s = -2; s <= 2; s += 1) {
        for (let h = -2; h <= 2; h += 1) {
          const far = Math.abs(s) + Math.abs(h);
          if (c.inv ? s !== 0 || Math.abs(h) > 1 : far === 4) continue;
          const p = plus(heart, side.x * s, h, side.z * s);
          const old = bare(c.type(p));
          if (c.free(p) || !c.take('glass')) continue;
          if (
            c.turn(
              p,
              c.inv
                ? 'glass'
                : (GLASS[Math.max(Math.abs(s), Math.abs(h)) + (s === 0 || h === 0 ? 2 : 0)] ??
                    'white_stained_glass'),
            )
          ) {
            c.give(old);
            n += 1;
          } else c.give('glass');
        }
      }
      return n > 0 ? c.say(`${n} vidro(s).`) : c.fail('Falta vidro na mochila.');
    },
  ],
  [
    'KIC',
    'Querubins à Porta',
    'Cherubim ad Portam',
    'Duas luzes iguais guardam, uma de cada lado, a porta mirada por 3 min: a cada 2 s, o inimigo que estiver a até 4 blocos dela sofre 6 e recua. Os seus, ao passar, curam 5, uma vez cada.',
    'Pôs querubins ao oriente do jardim, para guardar o caminho.',
    'Eles saem da porta e vão com você, um de cada lado: por 25 s, o inimigo que chegar pelos seus flancos (a até 3 blocos) sofre 6 a cada 2 s; pela frente e pelas costas, nada.',
    15,
    80,
    (c) => {
      if (c.inv) {
        return c.every(2, 12, () => {
          const way = toPlane(c.look);
          for (const s of [-2, 2]) {
            const p = plus(c.at, way.z * s, 0, -way.x * s);
            c.circle('flame', up(p), 0.5);
            for (const e of c.foes(1.8, p)) if (dist(e.location, p) <= 2) c.hurt(e, 6, 'fire');
          }
        });
      }
      const door = c.is(c.spot, 'door') ? cell(c.spot) : c.find('door', 4, c.spot, 1)[0];
      if (!door) return c.fail('Falta uma porta na mira.');
      const blessed = new Set<string>();
      return c.every(2, 90, () => {
        for (const s of [-1.2, 1.2]) c.circle('star', plus(door, 0.5 + s, 1.5, 0.5), 0.3);
        for (const e of c.foes(4, door)) {
          c.hurt(e, 6, 'fire');
          c.push(e, door, 1);
        }
        for (const f of c.folk(2, door)) {
          if (blessed.has(f.id) || dist(f.location, door) > 2) continue;
          blessed.add(f.id);
          c.heal(f, 5);
        }
      });
    },
  ],
  [
    'KID',
    'Castor e Pólux',
    'Castor et Pollux',
    'Por 3 min, você e o aliado mais próximo são gêmeos: quando um dos dois descer a 5 de vida ou menos, o outro lhe dá, na hora, metade da vida que tiver. Uma vez a cada 10 s, a até 32 blocos.',
    'Pólux repartiu a sua imortalidade com o irmão, e os dois estão lá em cima.',
    'O gêmeo é o inimigo mirado: quando você descer a 5 ou menos, toma metade da vida que ele tiver, até 20. Uma vez.',
    15,
    110,
    (c) => {
      const twin = c.inv ? c.foe() : (c.folk(16)[1] ?? null);
      if (!twin) return c.fail('Falta o gêmeo.');
      let rest = 0;
      return c.every(1, 180, () => {
        rest -= 1;
        const n = c.now(twin);
        if (!n) return false;
        const his = n.health?.current ?? 0;
        if (rest > 0 || dist(n.location, c.at) > 32) return true;
        if (c.inv) {
          if (c.hp > 5) return true;
          const half = Math.min(20, his / 2);
          c.hurt(n, half);
          c.heal(c.me, half);
          return false;
        }
        const low = c.hp <= 5 ? c.me : his <= 5 ? n : null;
        if (!low || (low.id === n.id && c.hp <= 5)) return true;
        const mine = low.id === c.me.id;
        if (mine) {
          c.heal(c.me, his / 2);
          c.beam('heart', n.location, c.at);
          c.fx(n, 'weakness', 5);
        } else c.heal(n, c.bleed(c.hp / 2));
        rest = 10;
        return true;
      });
    },
  ],
  [
    'KIE',
    'Távola Redonda',
    'Mensa Rotunda',
    'Todo efeito benéfico que qualquer um de vocês tiver, a até 10 blocos, passa a ser de todos, no mesmo grau, por 30 s.',
    'Mesa redonda não tem cabeceira.',
    'Todo mal que qualquer inimigo tiver, a até 10 blocos, passa a ser de todos eles, por 15 s.',
    15,
    40,
    (c) => {
      const table = c.inv ? c.foes(10) : c.folk(10);
      if (table.length < 2) return c.fail('A mesa está vazia.');
      const shared = new Map<string, number>();
      for (const f of table) {
        for (const x of c.effects(f)) {
          if (HARMFUL.test(x.id) === c.inv)
            shared.set(x.id, Math.max(shared.get(x.id) ?? 0, x.level));
        }
      }
      if (shared.size === 0)
        return c.fail(c.inv ? 'Nenhum deles está doente.' : 'Ninguém tem o que partilhar.');
      for (const f of table) for (const [id, level] of shared) c.fx(f, id, c.inv ? 15 : 30, level);
      return c.circle('star', c.at, 4);
    },
  ],
  [
    'KIF',
    'Origami',
    'Charta Plicata',
    'Gasta um papel. Dobre-o agachando, nos próximos 6 s, e ele vira o que o número de dobras disser: uma, avião (queda suave e Velocidade); duas, barco (respirar e nadar); três, sapo (Salto 3); quatro ou mais, garça (cura 12). 60 s.',
    'De metades iguais em metades iguais, o papel chega a ser pássaro.',
    'Desdobra: faz papel. Cada três canas da mochila viram quatro folhas, até doze canas.',
    8,
    20,
    (c) => {
      if (c.inv) {
        const n = Math.min(4, Math.floor(c.count('minecraft:sugar_cane') / 3));
        if (n === 0 || !c.take('sugar_cane', n * 3)) return c.fail('São precisas três canas.');
        return c.give('paper', n * 4);
      }
      if (!c.take('paper')) return c.fail('Falta um papel.');
      let folds = 0;
      c.say('Dobre!');
      c.when('sneak', 6, () => {
        folds += 1;
        c.say(`${folds} dobra(s).`);
      });
      return c.after(6.5, () => {
        if (folds === 0) {
          c.give('paper');
          return c.say('O papel ficou liso.');
        }
        if (folds >= 4) return c.heal(c.me, 12);
        const shapes = [
          ['slow_falling', 'speed'],
          ['water_breathing', 'conduit_power'],
          ['jump_boost', 'jump_boost'],
        ] as const;
        for (const gift of shapes[folds - 1] ?? []) c.fx(c.me, gift, 60, folds === 3 ? 3 : 1);
        return undefined;
      });
    },
  ],
  [
    'KIG',
    'Truques Ensaiados',
    'Artes Doctae',
    'Por 60 s, o animal domado mais próximo faz conforme os seus gestos: golpe no ar, busca o item caído mais próximo dele, a até 16 blocos, e o traz; pulo, salta sobre o inimigo mais próximo dele, com 5 de dano; agachar, volta para o seu lado e se cura 2.',
    'O gesto do dono e o do bicho ficam iguais de tanto ensaio.',
    'Pega-pega: ele corre para um canto a até 9 blocos, e você tem 8 s para chegar a 2 blocos dele. Cinco vezes; cada uma dá 3 de experiência e cura 2 dos dois.',
    12,
    45,
    (c) => {
      const pet = c.folk(16).find((f) => f.isTamed);
      if (!pet) return c.fail('Falta um animal domado.');
      if (c.inv) {
        let round = 0;
        let since = 99;
        return c.every(1, 45, () => {
          const n = c.now(pet);
          if (!n) return false;
          since += 1;
          if (since <= 8 && dist(n.location, c.at) <= 2.2) {
            c.xp(3);
            for (const f of [c.me, n]) c.heal(f, 2);
            c.say(`Peguei! ${round} de 5.`);
            since = 99;
          }
          if (since <= 8) return true;
          if (round >= 5) return false;
          round += 1;
          since = 0;
          const corners = ring(c.at, 8, 8)
            .map((p) => c.ground(p, 3))
            .filter((p): p is Vec => p !== null);
          return c.move(n, corners[(round * 3) % Math.max(1, corners.length)]);
        });
      }
      c.when('swing', 60, () => {
        const n = c.now(pet);
        const toy = n && c.drops(16, n.location)[0];
        if (!n || !toy) return;
        c.move(n, toy.location);
        c.move(toy, c.at);
      });
      c.when('jump', 60, () => {
        const n = c.now(pet);
        const e = n && c.foes(14, n.location)[0];
        if (!n || !e) return;
        c.move(n, up(e.location, 1));
        c.hurt(e, 5);
      });
      return c.when('sneak', 60, () => {
        const n = c.now(pet);
        c.move(n, c.ground(c.ahead(-1.5), 2) ?? c.at);
        c.heal(n, 2);
      });
    },
  ],
  [
    'KIH',
    'Topiaria',
    'Ars Topiaria',
    'Poda a copa mirada até virar uma bola perfeita, de 5 blocos de diâmetro: tira a folha que sobra em volta e completa a que falta.',
    'O jardineiro acha a esfera que a árvore já queria ser.',
    'Poda em cubo, de 3 por 3 por 3.',
    10,
    8,
    (c) => {
      const leaf = c.is(c.spot, 'leaf') ? cell(c.spot) : c.find('leaf', 4, c.spot, 1)[0];
      if (!leaf) return c.fail('Mire a copa de uma árvore.');
      const kind = bare(c.type(leaf));
      const crown = c.find('leaf', 4, leaf, 60);
      const sum = crown.reduce((a, p) => plus(a, p.x, p.y, p.z), { x: 0, y: 0, z: 0 });
      const n = Math.max(1, crown.length);
      const heart = {
        x: Math.round(sum.x / n),
        y: Math.round(sum.y / n),
        z: Math.round(sum.z / n),
      };
      const inside = (p: Vec): boolean =>
        c.inv
          ? Math.max(Math.abs(p.x - heart.x), Math.abs(p.y - heart.y), Math.abs(p.z - heart.z)) <= 1
          : dist(p, heart) <= 2.3;
      let done = 0;
      for (const p of square(heart, 2)) {
        for (const h of [-2, -1, 0, 1, 2]) {
          const q = up(p, h);
          if (inside(q) && c.free(q) && !c.is(q, 'leaf') && c.turn(q, kind)) done += 1;
        }
      }
      for (const p of crown) if (!inside(p) && dist(p, heart) < 4.5 && c.wipe(p)) done += 1;
      return done > 0 ? undefined : c.fail('Já está perfeita.');
    },
  ],
  [
    'KII',
    'Duas Metades Iguais',
    'In Partes Aequas',
    'Corta ao meio, sem perder nada, até 16 dos blocos que você segura (pedra, tijolo, tábua ou arenito): cada um vira duas lajes.',
    'Cortar bem é achar o ponto em que os dois lados são o mesmo.',
    'Junta as metades: cada duas lajes na mão voltam a ser um bloco inteiro, até 32.',
    5,
    4,
    (c) => {
      const pairs: Readonly<Record<string, string>> = {
        cobblestone: 'cobblestone_slab',
        stone_bricks: 'stone_brick_slab',
        smooth_stone: 'smooth_stone_slab',
        stone: 'normal_stone_slab',
        sandstone: 'sandstone_slab',
        brick_block: 'brick_slab',
        oak_planks: 'oak_slab',
        spruce_planks: 'spruce_slab',
        birch_planks: 'birch_slab',
        jungle_planks: 'jungle_slab',
        acacia_planks: 'acacia_slab',
        dark_oak_planks: 'dark_oak_slab',
      };
      const held = bare(c.hand?.typeId ?? '');
      if (c.inv) {
        const whole = Object.keys(pairs).find((k) => pairs[k] === held);
        const n = Math.min(16, Math.floor(c.count(`minecraft:${held}`) / 2));
        if (!whole || n === 0 || !c.take(held, n * 2)) return c.fail('Segure ao menos duas lajes.');
        return c.give(whole, n);
      }
      const half = pairs[held];
      const n = Math.min(16, c.count(`minecraft:${held}`));
      if (!half || n === 0 || !c.take(held, n)) return c.fail('Isto não se corta ao meio.');
      return c.give(half, n * 2);
    },
  ],
  [
    'KIK',
    'Pêndulo',
    'Pendulum',
    'Um peso enorme balança diante do ponto mirado por 24 s, de um lado ao outro, 10 blocos, sempre no mesmo tempo: 2 s para ir, 2 para voltar. Quem estiver no caminho sofre 8 e é levado para o lado.',
    'Galileu, na catedral de Pisa: os tempos são iguais, grande ou pequeno o balanço.',
    'O pêndulo embala os seus: cada vez que passa por um de vocês, cura 3.',
    14,
    26,
    (c) => {
      const way = toPlane(c.look);
      const heart = c.top;
      return c.every(0.5, 48, (beat) => {
        const t = Math.cos((beat * Math.PI) / 4);
        const speed = -Math.sin((beat * Math.PI) / 4);
        const bob = plus(heart, way.z * t * 5, 0.3 + t * t * 1.5, -way.x * t * 5);
        c.circle('crit', bob, 0.6);
        c.beam('dust', up(heart, 9), bob);
        if (c.inv) {
          for (const f of c.folk(2, bob))
            if (dist(f.location, bob) <= 2 && beat % 2 === 0) c.heal(f, 3);
          return;
        }
        for (const e of c.foes(1.8, bob)) {
          c.hurt(e, 8);
          c.fling(e, { x: way.z * speed, y: 0, z: -way.x * speed }, 1.2, 0.3);
        }
      });
    },
  ],

  // ── KK·: glory in the Least ───────────────────────────────────────────────
  [
    'KKB',
    'Chuva de Rosas',
    'Pluvia Rosarum',
    'Oito flores caem do céu em volta, a até 8 blocos. Por 45 s, cada uma que você apanhar cura 3 de você e dos seus a até 16 blocos e devolve 4 de mana.',
    'Teresinha prometeu passar o céu fazendo o bem na terra, e uma chuva de rosas.',
    'As rosas são dos outros: cada uma que você apanhar tira também um mal de cada aliado, e não cura você.',
    12,
    45,
    (c) => {
      const spots = [...ring(c.at, 7, 5), ...ring(c.at, 4, 3)]
        .map((p) => c.ground(p, 4))
        .filter((p): p is Vec => p !== null);
      if (spots.length === 0) return c.fail('Falta céu ou chão em volta.');
      for (const p of spots) {
        c.item('poppy', up(p, 2));
        c.beam('heart', up(p, 8), p);
      }
      let left = spots.length;
      return c.when('pick', 45, (ev) => {
        if (left <= 0 || !ev.type.endsWith('poppy')) return;
        left -= 1;
        c.addMana(4);
        for (const f of c.folk(16)) {
          if (c.inv && f.id === c.me.id) continue;
          c.heal(f, 3);
          const ill = c.inv ? c.effects(f).find((x) => HARMFUL.test(x.id)) : undefined;
          if (ill) c.unfx(f, ill.id);
        }
      });
    },
  ],
  [
    'KKC',
    'Efeito Borboleta',
    'Papilionis Ala',
    'Por 10 s, cada gesto seu é um bater de asa. Depois, muito longe, o vento chega: o inimigo mais distante, a até 40 blocos, é erguido e sofre 3 por gesto, até 27.',
    'O menor sopro, no lugar certo, muda o tempo do outro lado do mundo.',
    'O vento volta para casa: a mesma conta vira impulso, e você é lançado para cima, até 20 blocos, planando.',
    14,
    26,
    (c) => {
      let wings = 0;
      c.when('swing', 10, () => {
        wings = Math.min(9, wings + 1);
        c.spark('snow', c.ahead(1, 1.5));
      });
      return c.after(10.5, () => {
        if (wings === 0) return c.say('Nada se moveu.');
        if (c.inv) {
          c.fling(c.me, { x: 0, y: 1, z: 0 }, 0, 0.4 + wings * 0.16);
          return c.fx(c.me, 'slow_falling', 12);
        }
        const all = c.foes(40);
        const e = all[all.length - 1];
        if (!e) return c.say('O vento não achou ninguém.');
        c.hurt(e, wings * 3);
        c.fling(e, { x: 0, y: 1, z: 0 }, 0, 1);
        return c.circle('snow', e.location, 3);
      });
    },
  ],
  [
    'KKD',
    'Nesga de Sol',
    'Rima Caeli',
    'Só vale sob chuva ou trovoada, de dia ou de noite: por 90 s, uma fresta nas nuvens anda sobre a sua cabeça. Nela, a até 6 blocos de você, os seus curam 1 a cada 4 s, e os mortos-vivos ardem, 2 por segundo.',
    'Um pedaço de céu do tamanho de um lenço basta.',
    'A nuvenzinha: sob céu limpo, uma só nuvem o segue por 90 s e apaga o fogo de vocês; quem de vocês estiver debaixo dela não queima.',
    13,
    75,
    (c) => {
      if ((c.sky === 'Clear') !== c.inv)
        return c.fail(c.inv ? 'Já há nuvens demais.' : 'O céu já está aberto.');
      return c.every(1, 90, (beat) => {
        c.circle(c.inv ? 'drop' : 'star', up(c.at, 5), 2);
        for (const f of c.folk(6)) {
          if (dist(f.location, c.at) > 6) continue;
          if (c.inv) {
            c.douse(f);
            c.fx(f, 'fire_resistance', 2);
          } else if (beat % 4 === 0) c.heal(f, 1);
        }
        if (!c.inv) for (const e of c.foes(6)) if (e.isUndead) c.hurt(e, 2, 'fire');
      });
    },
  ],
  [
    'KKE',
    'Bom-Dia a Todos',
    'Salve Omnibus',
    'Conta os aldeões a até 24 blocos (dois, ao menos). Cumprimente cada um, tocando-o, em até 3 min: 2 de experiência por bom-dia; e, se não esquecer ninguém, mais 20, e a aldeia o trata como herói por 5 min.',
    'A cortesia é a menor das glórias, e a única que se dá a todos.',
    'Boa-noite: depois do pôr do sol, cada aldeão tocado se cura por inteiro, e todos juntos lhe dão Regeneração por 60 s.',
    6,
    120,
    (c) => {
      const people = c.folk(24).filter((f) => f.typeId.includes('villager'));
      if (people.length < 2) return c.fail('Faltam aldeões a quem cumprimentar.');
      if (c.inv && c.isDay) return c.fail('Ainda não é noite.');
      const greeted = new Set<string>();
      c.say(`${people.length} por cumprimentar.`);
      return c.when('meet', 180, (ev) => {
        const who = ev.e;
        if (!who || greeted.has(who.id) || !people.some((p) => p.id === who.id)) return;
        greeted.add(who.id);
        if (c.inv) c.heal(who, 40);
        else c.xp(2);
        const left = people.length - greeted.size;
        c.say(left > 0 ? `Faltam ${left}.` : 'Ninguém foi esquecido.');
        if (left > 0) return;
        if (c.inv) return c.fx(c.me, 'regeneration', 60);
        c.xp(20);
        return c.fx(c.me, 'village_hero', 300);
      });
    },
  ],
  [
    'KKF',
    'A Vendedora de Fósforos',
    'Puella cum Sulphuratis',
    'No escuro (luz até 7), você tem três fósforos, um por gesto, e cada um arde 4 s: o primeiro mostra um fogão, e cura 5; o segundo, uma mesa posta, e sacia 5; o terceiro, a avó no meio da luz, e dá 14 de experiência. Gasta um graveto.',
    'Andersen: uma chama mínima, e nela tudo o que faltava.',
    'Os fósforos acesos todos de uma vez: um clarão que cega por 6 s os inimigos a até 10 blocos e fere 6 os que vivem no escuro.',
    8,
    50,
    (c) => {
      if (c.light(up(c.at)) > 7) return c.fail('Está claro demais para fósforos.');
      if (!c.take('stick')) return c.fail('Falta um graveto.');
      const flame = (): boolean => c.temp(up(c.at, 1), 'light_block_12', 4);
      if (c.inv) {
        flame();
        for (const e of c.foes(10)) {
          c.fx(e, 'blindness', 6);
          if (e.isUndead) c.hurt(e, 6, 'fire');
        }
        return;
      }
      let lit = 0;
      let last = -1000;
      return c.when('swing', 40, () => {
        if (lit >= 3 || Math.abs(c.clock - last) < 80) return;
        last = c.clock;
        lit += 1;
        flame();
        c.spark('flame', c.ahead(0.8, 1.4));
        if (lit === 1) c.heal(c.me, 5);
        else if (lit === 2) c.feed(5);
        else c.xp(14);
        c.say(['Um fogão de ferro.', 'Uma mesa posta.', 'A avó.'][lit - 1] ?? '');
      });
    },
  ],
  [
    'KKG',
    'O Guizo no Gato',
    'Tintinnabulum Felis',
    'Pendura um guizo na criatura mirada por 4 min: enquanto ela estiver a até 24 blocos, cada vez que se mexer você a ouve, mais agudo quanto mais perto. Se for inimiga e chegar a 5 blocos, você é avisado.',
    'Todos os ratos votaram a favor; faltava só quem pendurasse.',
    'O guizo vai no seu animal domado: por 4 min, ele tilinta quando estiver abaixo da metade da vida, e você vê onde ele está.',
    7,
    15,
    (c) => {
      const cat = c.inv ? c.folk(16).find((f) => f.isTamed) : (c.aim ?? c.foe());
      if (!cat || cat.isPlayer) return c.fail('Em quem pendurar o guizo?');
      let last = cat.location;
      let near = false;
      return c.every(1, 240, () => {
        const n = c.now(cat);
        if (!n) return false;
        const far = dist(n.location, c.at);
        if (c.inv) {
          if (share(n) >= 0.5) return true;
          c.sound('note.chime', 1.5);
          c.beam('heart', c.at, n.location);
          return true;
        }
        const moved = dist(n.location, last) > 0.3;
        last = n.location;
        if (far > 24) return true;
        if (moved) c.sound('note.chime', 2 - far / 20);
        if (n.isHostile && far <= 5 && !near) c.say('O guizo está perto!');
        near = far <= 5;
        return true;
      });
    },
  ],
  [
    'KKH',
    'Jardim que Alumia',
    'Hortus Lucens',
    'Até dezesseis plantinhas a até 8 blocos (mato, flor, cogumelo, samambaia) acendem por 4 min, cada uma com a sua luz.',
    'Nem os lírios do campo se vestiam assim, e ninguém os plantou.',
    'A luz é o alimento: num lugar claro (12 ou mais), as mesmas plantinhas se dobram em semente: uma a cada duas, sem sumir.',
    9,
    60,
    (c) => {
      const small = (['flower', 'plant', 'mushroom'] as const)
        .flatMap((g) => c.find(g, 8, c.at, 16))
        .slice(0, 16);
      if (small.length === 0) return c.fail('Não há plantinhas por perto.');
      if (c.inv) {
        const n = small.filter((p) => c.light(p) >= 12).length;
        if (n < 2) return c.fail('Falta claridade.');
        return c.give('wheat_seeds', Math.floor(n / 2));
      }
      const n = small.filter((p) => c.temp(up(p), 'light_block_10', 240)).length;
      return n > 0 ? undefined : c.fail('Falta espaço acima delas.');
    },
  ],
  [
    'KKI',
    'Pedrinha na Lagoa',
    'Lapillus Saliens',
    'Atira um pedregulho para quicar na água à sua frente. Quanto mais rente a mira, mais ele quica, até sete vezes, 3 blocos cada; no terceiro quique já há prêmio, e cada um paga o seu número em experiência.',
    'A glória da pedrinha é não afundar logo.',
    'Pula você: a pedra vira os seus pés, e você quica sobre a água, três vezes, 5 blocos cada, sem afundar.',
    6,
    5,
    (c) => {
      const way = toPlane(c.look);
      const wetAt = (d: number): Vec | undefined =>
        [0, -1, -2, -3]
          .map((h) => plus(c.at, way.x * d, h, way.z * d))
          .find((p) => c.is(p, 'water'));
      if (![2, 3, 4, 5].some((d) => wetAt(d))) return c.fail('Falta água à sua frente.');
      if (c.inv) {
        return c.every(1, 3, () => {
          c.fling(c.me, way, 1.1, 0.45);
          c.sound('random.splash', 1.4);
          c.fx(c.me, 'slow_falling', 2);
        });
      }
      if (!c.take('cobblestone')) return c.fail('Falta um pedregulho.');
      const slope = Math.abs(c.look.y + 0.12);
      const most = Math.max(1, 7 - Math.floor(slope * 14));
      let sum = 0;
      return c.every(0.5, most, (beat) => {
        const p = wetAt(3 + beat * 3);
        if (!p) {
          c.say(`${beat} quique(s).`);
          c.xp(sum);
          return false;
        }
        c.circle('drop', up(p), 0.5 + beat / 5);
        c.sound('random.splash', 1 + beat / 8);
        if (beat >= 2) sum += beat + 1;
        if (beat === most - 1) {
          c.say(`${most} quique(s)!`);
          c.xp(sum);
        }
        return true;
      });
    },
  ],
  [
    'KKK',
    'Consumação da Glória',
    'Gloria Consummatio',
    'Tudo o que está pela metade se completa, a até 12 blocos: a planta verde amadurece (até 8 blocos), o filhote cresce, a fornalha termina o que assava, quem de vocês estava ferido sara, e o inimigo com menos da metade da vida cai.',
    'Três vezes glória: a obra chega ao fim para que foi começada.',
    'Uma coisa só, a sua: vida, fome e mana se completam, e tudo o que você segura e veste volta a novo. Em seguida, 5 s de repouso, sem andar.',
    45,
    120,
    (c) => {
      if (c.inv) {
        c.heal(c.me, 200);
        c.feed(20);
        c.addMana(60);
        c.repair(5000, 'all');
        return c.fx(c.me, 'slowness', 5, 9);
      }
      for (const p of c.find('crop', 8, c.at, 40)) c.ripen(p, 7);
      for (const p of c.find('furnace', 10, c.at, 6)) c.smelt(p, 64);
      for (const e of c.beasts(12)) if (e.isBaby) c.grow(e);
      for (const f of c.folk(12)) c.heal(f, 200);
      for (const e of c.foes(12)) if (share(e) < 0.5) c.hurt(e, (e.health?.current ?? 0) + 2);
      c.circle('star', c.at, 6);
      return c.sound('block.bell.hit', 0.7);
    },
  ],
];
