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
  share,
  square,
  up,
  type Vec,
} from '../domain/arcana.js';

const STILL: Vec = { x: 0, y: 0, z: 0 };
const HARMFUL = /poison|wither|slowness|weakness|blind|dark|fatigue|hunger|nausea|levit/;

/**
 * Abacus 6, Voluntas (G··): to draw, to bind, to lead, to want.
 * Middle letter: by which logic. Last letter: whom or what.
 */
export const ABACUS_6: readonly SpellScript[] = [
  // ── GB·: will by Difference: to choose ────────────────────────────────────
  [
    'GBB',
    'Muitos os Chamados',
    'Multi Vocati',
    'Chama todos os aliados e animais a até 24 blocos. Os três primeiros que chegarem a 4 blocos de você, em 15 s, recebem 12 de vida, Regeneração e Resistência por 30 s.',
    'Muitos são os chamados e poucos os escolhidos: escolhe-se quem atende.',
    'Os últimos serão os primeiros: quem recebe é o que estava mais longe e chegou.',
    13,
    40,
    (c) => {
      const called = [...c.folk(24).slice(1), ...c.beasts(24)];
      if (called.length === 0) return c.fail('Ninguém ouviu.');
      const chosen = new Set<string>();
      const far = called.reduce((a, b) =>
        dist(b.location, c.at) > dist(a.location, c.at) ? b : a,
      );
      c.sound('block.bell.hit', 1.4);
      c.every(1, 15, () => {
        for (const e of called) {
          const n = c.now(e);
          if (!n || chosen.has(e.id)) continue;
          if (dist(n.location, c.at) > 4) {
            c.pull(n, c.at, 0.6);
            continue;
          }
          if (c.inv && e.id !== far.id) continue;
          chosen.add(e.id);
          c.heal(n, 12);
          c.fx(n, 'regeneration', 30);
          c.fx(n, 'resistance', 30);
        }
        return chosen.size < (c.inv ? 1 : 3);
      });
    },
  ],
  [
    'GBC',
    'Um de Cada Vez',
    'Singuli Accedant',
    'Por 20 s, só o inimigo mais próximo consegue chegar a você; os outros são mantidos a 7 blocos, à espera da vez.',
    'O anjo à porta escolhe quem passa.',
    'Só o mais distante é trazido: arqueiros e bruxas perdem a distância; os de perto são deixados em paz.',
    16,
    28,
    (c) =>
      c.every(0.5, 40, () => {
        const line = c.foes(c.inv ? 20 : 8);
        if (c.inv) {
          const last = line.at(-1);
          if (last && dist(last.location, c.at) > 3) c.pull(last, c.at, 0.6, 0.1);
          return;
        }
        for (const e of line.slice(1)) if (dist(e.location, c.at) < 7) c.push(e, c.at, 0.6, 0.1);
      }),
  ],
  [
    'GBD',
    'Tirar da Toca',
    'Ex Antro Extrahere',
    'Arranca para fora os inimigos a até 16 blocos que estão sob teto e os traz para onde você está; os que já estão a céu aberto ficam pregados por 5 s.',
    'O céu escolhe os seus e não deixa que se escondam dele.',
    'Você é que escolhe o céu: se estiver sob teto, é levado ao lugar aberto mais próximo, a até 16 blocos.',
    15,
    16,
    (c) => {
      if (c.inv) {
        const open = [4, 8, 12, 16]
          .flatMap((r) => ring(c.at, r, 10))
          .map((p) => c.ground(p, 5))
          .find((p) => p !== null && c.skylight(up(p)) > 14);
        return open && c.move(c.me, open) ? undefined : c.fail('Nenhum céu aberto por perto.');
      }
      const all = c.foes(16);
      if (all.length === 0) return c.fail('Ninguém na toca.');
      for (const e of all) {
        if (c.skylight(up(e.location)) > 14) c.fx(e, 'slowness', 5, 9);
        else c.move(e, c.ground(c.ahead(3), 3));
      }
      return undefined;
    },
  ],
  [
    'GBE',
    'Não Era para Cair',
    'Non Erat Cadendum',
    'Por 5 min, o item que você soltar sem querer volta para a mochila em 2 s; soltar agachado é de propósito, e ele fica.',
    'O homem distingue o que quis do que só lhe aconteceu.',
    'O que você soltar agachado se consome no fogo, e cada pilha dá 2 de experiência.',
    6,
    60,
    (c) =>
      c.when('drop', 300, (ev) => {
        const meant = c.sneak;
        if (meant !== c.inv) return;
        const { e } = ev;
        c.after(c.inv ? 0.5 : 2, () => {
          const item = c.now(e)?.item;
          if (!item || !c.collect(e)) return;
          if (c.inv) c.xp(2);
          else c.give(item.typeId, item.amount);
        });
      }),
  ],
  [
    'GBF',
    'Isca do Orgulho',
    'Esca Superbiae',
    'Um brilho no ponto mirado atrai por 10 s só os inimigos que se acham inteiros (acima de 80% da vida). Quem o alcança leva 10; os feridos nem olham.',
    'A imaginação mostra a cada um o que ele já quer, e o soberbo quer brilhar.',
    'Atrai só os feridos (abaixo da metade), que vêm em busca de alívio.',
    14,
    16,
    (c) => {
      const lure = c.top;
      const bitten = new Set<string>();
      c.every(0.5, 20, (beat) => {
        if (beat % 2 === 0) c.circle('star', up(lure), 0.5);
        for (const e of c.foes(14, lure)) {
          if (bitten.has(e.id) || (c.inv ? share(e) >= 0.5 : share(e) <= 0.8)) continue;
          if (dist(e.location, lure) > 1.6) c.pull(e, lure, 0.5, 0.1);
          else {
            bitten.add(e.id);
            c.hurt(e, 10);
          }
        }
      });
    },
  ],
  [
    'GBG',
    'Sineiro do Rebanho',
    'Dux Gregis',
    'O animal mirado vira guia por 90 s: ele segue você, e todos os da sua espécie, a até 20 blocos, seguem a ele.',
    'O rebanho não segue qualquer um: segue aquele que escolheu seguir.',
    'O guia fica onde está e segura os outros à volta dele, a menos de 5 blocos.',
    10,
    40,
    (c) => {
      const lead = c.aim && !c.aim.isHostile && !c.aim.isPlayer ? c.aim : c.beasts(6)[0];
      if (!lead) return c.fail('Mire o guia.');
      c.title(lead, '§6Guia', 90);
      c.every(1, 90, () => {
        const n = c.now(lead);
        if (!n) return false;
        if (!c.inv && dist(n.location, c.at) > 3) c.pull(n, c.at, 0.55, 0.12);
        for (const e of c.beasts(20, n.location)) {
          const reach = c.inv ? 5 : 3;
          if (e.id === n.id || e.typeId !== n.typeId || dist(e.location, n.location) < reach)
            continue;
          c.pull(e, n.location, 0.5, 0.12);
        }
        return true;
      });
      return undefined;
    },
  ],
  [
    'GBH',
    'As Sementes Querem a Terra',
    'Semina Terram Petunt',
    'As sementes e mudas caídas no chão a até 12 blocos se plantam sozinhas no lugar certo mais próximo: semente em terra arada, muda em relva.',
    'Cada semente escolhe a terra que lhe convém.',
    'Por 60 s, cada semente ou muda que você soltar se planta onde você estiver olhando.',
    9,
    10,
    (c) => {
      const crops: Record<string, string> = {
        wheat_seeds: 'wheat',
        carrot: 'carrots',
        potato: 'potatoes',
        beetroot_seeds: 'beetroot',
      };
      const bedFor = (kind: string, near: Vec): Vec | undefined =>
        kind in crops
          ? c
              .find('farmland', 7, near, 60)
              .map((p) => up(p))
              .find((p) => c.free(p))
          : c
              .find('soil', 4, near, 60)
              .map((p) => up(p))
              .find((p) => c.free(p) && c.free(up(p, 2)));
      const sow = (kind: string, n: number, near: Vec): number => {
        let left = n;
        while (left > 0) {
          const bed = bedFor(kind, near);
          if (!bed || !c.turn(bed, crops[kind] ?? kind)) break;
          left -= 1;
        }
        return left;
      };
      const isSeed = (t: string): boolean => bare(t) in crops || t.endsWith('_sapling');
      if (c.inv) {
        return c.when('drop', 60, (ev) => {
          const { e } = ev;
          const item = e?.item;
          if (!item || !isSeed(item.typeId)) return;
          c.after(0.5, () => {
            if (!c.collect(c.now(e))) return;
            const left = sow(bare(item.typeId), item.amount, c.gaze(10) ?? c.at);
            if (left > 0) c.give(item.typeId, left);
          });
        });
      }
      const seeds = c.drops(12).filter((d) => d.item && isSeed(d.item.typeId));
      if (seeds.length === 0) return c.fail('Nenhuma semente no chão.');
      for (const d of seeds) {
        if (!d.item || !c.collect(d)) continue;
        const left = sow(bare(d.item.typeId), Math.min(12, d.item.amount), d.location);
        const rest = left + Math.max(0, d.item.amount - 12);
        if (rest > 0) c.item(d.item.typeId, d.location, rest);
      }
    },
  ],
  [
    'GBI',
    'Ímã de Veio',
    'Magnes Venae',
    'Por 24 s, o minério de ferro a até 7 blocos caminha por dentro da pedra na sua direção, um bloco a cada 2 s, e ao chegar ao ar cai inteiro aos seus pés.',
    'O ímã distingue o ferro de tudo o mais, e só a ele chama.',
    'O chamado é para o ouro e o cobre.',
    16,
    30,
    (c) => {
      const kinds = c.inv ? ['gold_ore', 'copper_ore'] : ['iron_ore'];
      const ids = kinds.flatMap((k) => [`minecraft:${k}`, `minecraft:deepslate_${k}`]);
      if (c.find(ids, 7, c.at, 1).length === 0) return c.fail('O ímã não sente nada.');
      c.every(2, 12, () => {
        const here = cell(c.at);
        for (const p of c.find(ids, 7, here, 4).map(cell)) {
          const kind = bare(c.type(p));
          const d = plus(here, -p.x, -p.y, -p.z);
          const far = Math.max(Math.abs(d.x), Math.abs(d.y), Math.abs(d.z));
          const next =
            Math.abs(d.x) === far
              ? plus(p, Math.sign(d.x), 0, 0)
              : Math.abs(d.z) === far
                ? plus(p, 0, 0, Math.sign(d.z))
                : plus(p, 0, Math.sign(d.y), 0);
          const rock = bare(c.type(next));
          if (far <= 2 || c.free(next)) {
            if (c.wipe(p)) c.item(kind, c.at);
          } else if (c.is(next, 'stone') || c.is(next, 'soil')) {
            if (c.turn(next, kind)) c.turn(p, rock);
          }
        }
      });
    },
  ],
  [
    'GBK',
    'Mão Invisível',
    'Manus Invisibilis',
    'Por 40 s, um gesto aciona de longe a porta, alavanca ou botão que você estiver olhando, a até 24 blocos.',
    'A vontade escolhe o mecanismo, e ele obedece sem que ninguém o toque.',
    'Um gesto tranca: a porta olhada se fecha e não abre por 30 s.',
    10,
    30,
    (c) =>
      c.when('swing', 40, () => {
        const p = c.gaze(24);
        if (!p) return;
        const door = c.is(p, 'door');
        if (c.inv) {
          if (door)
            c.every(1, 30, () =>
              c.state(p, 'open_bit') === true && c.setState(p, 'open_bit', false)
                ? true
                : undefined,
            );
          return;
        }
        if (door) c.setState(p, 'open_bit', c.state(p, 'open_bit') !== true);
        else if (c.is(p, 'switch')) c.pulse(p);
        else return;
        c.sound('random.click', 1.2);
      }),
  ],

  // ── GC·: will in Concordance ──────────────────────────────────────────────
  [
    'GCB',
    'Onde Está o Teu Tesouro',
    'Ubi Thesaurus Tuus',
    'Seu coração fica no bloco mirado por 4 min: enquanto você estiver a até 14 blocos dele, tem Força, Resistência e cura 1 a cada 5 s. Longe, nada.',
    'Onde está o teu tesouro, aí está também o teu coração.',
    'Coração livre: por 4 min, enquanto não houver baú algum a 10 blocos, você tem Velocidade e Salto.',
    17,
    120,
    (c) => {
      const home = c.spot;
      if (!c.inv) c.circle('heart', c.top, 1);
      c.every(5, 48, () => {
        if (c.inv) {
          if (c.find('chest', 10, c.at, 1).length > 0) return;
          c.fx(c.me, 'speed', 6);
          return c.fx(c.me, 'jump_boost', 6);
        }
        if (dist(c.at, home) > 14) return;
        c.fx(c.me, 'strength', 6);
        c.fx(c.me, 'resistance', 6);
        c.heal(c.me, 1);
      });
    },
  ],
  [
    'GCC',
    'Comboio',
    'Agmen',
    'Por 90 s, aldeões, golens e animais domados a até 20 blocos vêm atrás de você em fila, sem se ferir em quedas.',
    'Um guia, muitos que confiam nele, um só caminho.',
    'O comboio para: ninguém sai do lugar por 30 s, e todos resistem mais.',
    12,
    50,
    (c) => {
      const band = c
        .folk(20)
        .slice(1)
        .filter((f) => !f.isPlayer);
      if (band.length === 0) return c.fail('Não há quem guiar.');
      if (c.inv) {
        const posts = band.map((f) => ({ f, at: f.location }));
        return c.every(1, 30, () => {
          for (const { f, at } of posts) {
            if (dist(c.now(f)?.location ?? at, at) > 1) c.move(f, at);
            c.fx(f, 'resistance', 2, 3);
          }
        });
      }
      c.every(1, 90, () => {
        band.forEach((f, i) => {
          const n = c.now(f);
          const gap = n ? dist(n.location, c.at) : 0;
          if (!n || gap < 3 + i) return;
          c.fx(n, 'slow_falling', 2);
          if (gap > 16) c.move(n, c.ground(c.ahead(-2), 3));
          else c.pull(n, c.at, 0.6, 0.2);
        });
      });
      return undefined;
    },
  ],
  [
    'GCD',
    'Vento Constante',
    'Ventus Constans',
    'Por 20 s sopra um vento na direção em que você olhou: empurra de leve, sem parar, tudo o que estiver a até 12 blocos, amigos e inimigos. Contra ele, ninguém avança.',
    'O céu inteiro quer ir para um lado, e tudo concorda.',
    'O vento sopra de todos os lados para você.',
    15,
    28,
    (c) => {
      const way = { x: c.look.x, y: 0, z: c.look.z };
      c.every(0.5, 40, (beat) => {
        for (const e of [...c.foes(12), ...c.beasts(12), ...c.drops(12)].slice(0, 16)) {
          if (c.inv) c.pull(e, c.at, 0.3, 0.05);
          else c.fling(e, way, 0.32, 0.06);
        }
        if (beat % 2 === 0) c.beam('snow', c.ahead(-6, 1), c.ahead(6, 1));
      });
      if (!c.inv) c.fx(c.me, 'speed', 20);
    },
  ],
  [
    'GCE',
    'Cordada',
    'Funis Communis',
    'Você e o aliado mais próximo ficam presos pela mesma corda por 3 min: quem cair é seguro pelo outro e desce devagar, e quem se afastar 12 blocos é trazido.',
    'Dois homens numa parede de gelo querem a mesma coisa.',
    'Algemas: por 15 s, você e o inimigo mirado não conseguem ficar a mais de 5 blocos um do outro.',
    11,
    60,
    (c) => {
      const mate = c.inv ? c.foe(12) : c.folk(12)[1];
      if (!mate) return c.fail(c.inv ? 'Mire a quem algemar.' : 'Falta um companheiro de corda.');
      const reach = c.inv ? 5 : 12;
      let highest = c.at.y;
      c.every(0.5, c.inv ? 30 : 360, (beat) => {
        const n = c.now(mate);
        if (!n) return false;
        if (beat % 4 === 0) c.beam('dust', c.at, n.location);
        if (dist(n.location, c.at) > reach) c.pull(n, c.at, 0.9, 0.3);
        if (c.inv) return true;
        for (const e of [c.me, n]) {
          if (e.onGround === false && highest - e.location.y > 3) c.fx(e, 'slow_falling', 2);
        }
        highest = Math.max(c.at.y, n.location.y);
        return true;
      });
      return undefined;
    },
  ],
  [
    'GCF',
    'Sinal Combinado',
    'Signum Constitutum',
    'Por 3 min, agachar duas vezes em 1 s é o sinal: todos os aliados e animais domados a até 32 blocos aparecem no lugar para onde você olha.',
    'Quem tem na mente a mesma imagem não precisa de palavras.',
    'O sinal é de retirada: eles aparecem 12 blocos atrás de você.',
    13,
    70,
    (c) => {
      let last = -1000;
      c.when('sneak', 180, () => {
        const quick = Math.abs(c.clock - last) <= 20;
        last = c.clock;
        if (!quick) return;
        const p = c.inv ? c.ahead(-12) : c.gaze(24);
        const goal = p && c.ground(up(p), 5);
        if (!goal) return c.say('O sinal não achou lugar.');
        for (const f of c.folk(32).slice(1)) c.move(f, goal);
      });
    },
  ],
  [
    'GCG',
    'Pastorear com o Olhar',
    'Oculis Pascere',
    'Por 25 s, os animais a até 16 blocos vão todos para onde você olha, como um só corpo.',
    'O cão de pastor não morde: olha, e o rebanho quer o que ele quer.',
    'O rebanho roda em volta de você, a 5 blocos, e ninguém passa por ele.',
    9,
    22,
    (c) => {
      const herd = c.beasts(16);
      if (herd.length === 0) return c.fail('Não há rebanho.');
      c.every(1, 25, (beat) => {
        const goal = c.inv ? null : (c.gaze(20) ?? c.ahead(12));
        herd.slice(0, 16).forEach((e, i) => {
          const slot = ring(c.at, 5, 16)[(beat + i) % 16];
          const n = c.now(e);
          const to = goal ?? slot;
          if (n && to && dist(n.location, to) > 2) c.pull(n, to, 0.55, 0.15);
        });
        if (c.inv) for (const e of c.foes(6)) if (dist(e.location, c.at) > 4) c.push(e, c.at, 0.7);
      });
      return undefined;
    },
  ],
  [
    'GCH',
    'Curral Vivo',
    'Saeptum Vivum',
    'Uma cerca de folhas de 2 de altura nasce em círculo, a 4 blocos do ponto mirado, por 60 s, e fecha quem estiver dentro.',
    'Muitos ramos querem o mesmo círculo.',
    'A cerca se fecha: os inimigos dentro do círculo são levados para o centro, cada vez mais apertados, por 9 s.',
    14,
    26,
    (c) => {
      const heart = c.top;
      if (c.inv) {
        return c.every(1, 9, (beat) => {
          const r = 5 - beat * 0.45;
          c.circle('leaf', heart, r);
          for (const e of c.foes(6, heart))
            if (dist(e.location, heart) > r) c.pull(e, heart, 0.8, 0.1);
        });
      }
      let n = 0;
      for (const p of ring(heart, 4, 28)) {
        for (const h of [0, 1]) if (c.temp(up(p, h), 'oak_leaves', 60)) n += 1;
      }
      return n > 10 ? undefined : c.fail('Falta espaço para a cerca.');
    },
  ],
  [
    'GCI',
    'Muralha de Grãos',
    'Murus Granorum',
    'Chama a areia e o cascalho soltos a até 7 blocos e os junta numa muralha de 5 por 3 à sua frente. Precisa de haver grãos por perto.',
    'Um grão não é nada; todos de acordo são um muro.',
    'Os grãos se juntam sob seus pés numa coluna que o ergue, até 8 blocos.',
    13,
    12,
    (c) => {
      const grains = c.find('sand', 7, c.at, 15).filter((p) => dist(p, c.at) > 1.5);
      if (grains.length === 0) return c.fail('Falta areia ou cascalho por perto.');
      const base = c.ground(c.ahead(3), 2) ?? c.ahead(3);
      const alongX = Math.abs(c.look.z) >= Math.abs(c.look.x);
      const foot = cell(c.at);
      const slots = c.inv
        ? Array.from({ length: 8 }, (_, h) => up(foot, h))
        : [0, 1, 2].flatMap((h) =>
            [-2, -1, 0, 1, 2].map((w) => plus(base, alongX ? w : 0, h, alongX ? 0 : w)),
          );
      const load = grains.slice(0, slots.length).map((p) => {
        const kind = bare(c.type(p));
        return c.wipe(p) ? kind : '';
      });
      if (c.inv && !c.move(c.me, up(plus(foot, 0.5, 0, 0.5), load.length))) c.say('Teto baixo.');
      load.forEach((kind, i) => {
        const p = slots[i];
        if (kind && p && c.free(p)) c.turn(p, kind);
        else if (kind) c.item(kind, c.at);
      });
      return undefined;
    },
  ],
  [
    'GCK',
    'Portas Irmãs',
    'Ianuae Sorores',
    'Por 5 min, ao tocar uma porta, todas as portas a até 12 blocos fazem o mesmo que ela.',
    'Muitos instrumentos, uma vontade: a casa inteira se abre de uma vez.',
    'Eclusa: ao tocar uma porta, todas as outras se fecham.',
    9,
    40,
    (c) =>
      c.when('touch', 300, (ev) => {
        if (!c.is(ev.at, 'door')) return;
        c.after(0.5, () => {
          const open = c.state(ev.at, 'open_bit') === true;
          for (const p of c.find('door', 10, ev.at, 24)) {
            if (dist(p, ev.at) < 1.2) continue;
            if (c.state(p, 'open_bit') !== undefined)
              c.setState(p, 'open_bit', c.inv ? false : open);
          }
        });
      }),
  ],

  // ── GD·: will by Contrariety ──────────────────────────────────────────────
  [
    'GDB',
    'Queda do Cavalo',
    'Saulus Cadens',
    'O inimigo mirado cai cego por 3 s e se levanta do seu lado: por 20 s combate contra os que eram seus, e nem você nem ele se ferem.',
    'Saulo ia num sentido e acordou no contrário.',
    'Cai cego, larga a luta e vai embora: por 20 s não ataca ninguém e se afasta de todos.',
    19,
    36,
    (c) => {
      const e = c.foe();
      if (!e) return c.fail('Mire o perseguidor.');
      c.fx(e, 'blindness', 3);
      c.halt(e);
      c.when('strike', 20, (ev) => ev.e?.id === e.id && ev.stop());
      c.when('hurt', 20, (ev) => ev.e?.id === e.id && ev.stop());
      c.after(3, () =>
        c.every(2, 9, () => {
          const n = c.now(e);
          if (!n) return false;
          const old = c.foes(12, n.location).find((f) => f.id !== n.id);
          if (c.inv) {
            c.fx(n, 'weakness', 3, 6);
            c.push(n, old?.location ?? c.at, 0.9);
          } else {
            c.provoke(n, old);
            c.hurt(old, 3);
            c.beam('star', n.location, old?.location);
          }
          return true;
        }),
      );
      return undefined;
    },
  ],
  [
    'GDC',
    'Rapto da Águia',
    'Raptus Aquilae',
    'Agarra o inimigo mirado, a até 6 blocos, e sobe com ele 10 blocos: lá em cima o solta. Você desce planando; ele, não.',
    'A águia quer para cima; a presa, para baixo.',
    'Põe a salvo: agarra o aliado ou animal domado mais ferido, a até 16 blocos, e o larga no lugar, a até 14 blocos, mais longe de qualquer inimigo, curado em 4.',
    17,
    14,
    (c) => {
      if (c.inv) {
        const own = c
          .folk(16)
          .slice(1)
          .sort((a, b) => share(a) - share(b))[0];
        if (!own) return c.fail('Não há a quem levar.');
        const foes = c.foes(30);
        const danger = (p: Vec): number => Math.min(40, ...foes.map((x) => dist(x.location, p)));
        const nest = [...ring(c.at, 13, 12), ...ring(c.at, 7, 6)]
          .map((p) => c.ground(p, 6))
          .filter((p): p is Vec => p !== null)
          .sort((a, b) => danger(b) - danger(a))[0];
        if (!nest || !c.move(own, nest)) return c.fail('Não há lugar seguro por perto.');
        c.beam('snow', c.at, nest);
        return c.heal(own, 4);
      }
      const e = c.foe(6);
      if (!e) return c.fail('Ninguém ao alcance das garras.');
      const top = up(c.at, 10);
      if (![4, 7, 10, 11].every((h) => c.free(up(c.at, h)))) return c.fail('Falta céu para subir.');
      c.move(e, plus(top, 1, 0, 0));
      c.move(c.me, top);
      c.fx(c.me, 'slow_falling', 12);
      return undefined;
    },
  ],
  [
    'GDD',
    'Maré Cheia, Maré Vazante',
    'Fluxus et Refluxus',
    'Por 3 s puxa para você tudo o que é hostil a até 12 blocos; então a maré vira, lança todos para longe e fere 9.',
    'A lua quer a água e depois a recusa, duas vezes por dia.',
    'Vaza primeiro: afasta todos, e 3 s depois os traz de volta, exaustos, com fraqueza por 8 s.',
    17,
    18,
    (c) => {
      if (c.foes(12).length === 0) return c.fail('A praia está vazia.');
      const out = (): void => {
        for (const e of c.foes(c.inv ? 12 : 6)) {
          c.push(e, c.at, 2, 0.4);
          if (!c.inv) c.hurt(e, 9);
        }
        c.circle('drop', c.at, 6);
      };
      const back = (): void => {
        for (const e of c.foes(16)) c.pull(e, c.at, 0.8, 0.1);
      };
      if (!c.inv) {
        c.every(0.5, 6, back);
        return c.after(3.5, out);
      }
      out();
      return c.after(3, () => {
        c.every(0.5, 4, back);
        for (const e of c.foes(20)) c.fx(e, 'weakness', 8, 4);
      });
    },
  ],
  [
    'GDE',
    'Vontade de Ferro',
    'Voluntas Ferrea',
    'Por 90 s, sempre que sua vida estiver abaixo de um terço, a vontade contraria o corpo: Força 2, Resistência 2 e nenhuma lentidão. Curar-se desliga.',
    'O corpo diz que não pode mais; o homem diz que vai.',
    'Vale para a fome: com menos de 6 de saciedade, Velocidade e Pressa, e a fome não fere.',
    14,
    70,
    (c) => {
      const pressed = (): boolean => (c.inv ? c.food < 6 : c.hp < c.maxHp / 3);
      c.every(1, 90, () => {
        if (!pressed()) return;
        const gifts = c.inv ? ['speed', 'haste'] : ['strength', 'resistance'];
        for (const g of gifts) c.fx(c.me, g, 2, 2);
        c.unfx(c.me, 'slowness');
      });
      if (c.inv) c.when('hurt', 90, (ev) => ev.kind === 'starve' && ev.stop());
    },
  ],
  [
    'GDF',
    'Solidão',
    'Solitudo',
    'Por 14 s, o inimigo mirado foge dos seus: a cada segundo é repelido do companheiro mais próximo, até ficar sozinho; e sozinho (10 blocos) sofre 2 por segundo.',
    'O pior sonho da vontade é querer companhia e não a suportar.',
    'Os companheiros é que grudam nele: a cada segundo o mais próximo é puxado, e juntos mal se movem.',
    14,
    20,
    (c) => {
      const e = c.foe();
      if (!e) return c.fail('Mire a quem isolar.');
      c.every(1, 14, () => {
        const n = c.now(e);
        if (!n) return false;
        const mate = c.foes(10, n.location).find((f) => f.id !== n.id);
        if (c.inv) {
          if (mate) {
            c.pull(mate, n.location, 0.7);
            c.fx(mate, 'slowness', 2, 3);
            c.fx(n, 'slowness', 2, 3);
          }
        } else if (mate) c.push(n, mate.location, 0.9);
        else c.hurt(n, 2);
        return true;
      });
      return undefined;
    },
  ],
  [
    'GDG',
    'Cheiro Ruim',
    'Foetor',
    'Por 15 s, o inimigo mirado fede: os companheiros se afastam dele 5 blocos, e todo lobo, gato e golem a até 20 blocos corre para atacá-lo.',
    'O sentido decide antes da vontade de quem gostar e de quem fugir.',
    'Perfume: por 15 s os animais a até 14 blocos se juntam em volta de você e se curam 1 a cada 3 s.',
    12,
    20,
    (c) => {
      if (c.inv) {
        return c.every(1, 15, (beat) => {
          for (const e of c.beasts(14)) {
            if (dist(e.location, c.at) > 3) c.pull(e, c.at, 0.5, 0.12);
            if (beat % 3 === 0) c.heal(e, 1);
          }
        });
      }
      const e = c.foe();
      if (!e) return c.fail('Mire em quem pôr o cheiro.');
      c.every(1, 15, (beat) => {
        const n = c.now(e);
        if (!n) return false;
        c.circle('smoke', up(n.location), 0.6);
        for (const f of c.foes(5, n.location)) if (f.id !== n.id) c.push(f, n.location, 0.8);
        if (beat % 3 === 0) {
          for (const f of c.folk(20, n.location).slice(1)) {
            if (!f.typeFamilies.includes('villager')) c.provoke(f, n);
          }
        }
        return true;
      });
      return undefined;
    },
  ],
  [
    'GDH',
    'Planta Carnívora',
    'Planta Carnivora',
    'Abre-se no ponto mirado, por 20 s, uma boca de folhas: puxa os inimigos a até 5 blocos e, a cada 2 s, morde 6 o que estiver no meio.',
    'A planta que come o animal: a vontade da natureza virada ao contrário.',
    'O que ela morde vira alimento: morde 3, e cada mordida faz crescer um estágio das plantas a até 5 blocos.',
    16,
    28,
    (c) => {
      const mouth = c.top;
      c.temp(mouth, 'fern', 20);
      c.every(1, 20, (beat) => {
        for (const e of c.foes(5, mouth)) c.pull(e, mouth, 0.35, 0.05);
        if (beat % 2 === 0) return;
        const prey = c.foes(1.8, mouth)[0];
        if (!prey) return;
        c.circle('leaf', mouth, 1);
        c.hurt(prey, c.inv ? 3 : 6);
        if (c.inv) for (const p of c.find('crop', 5, mouth, 24)) c.ripen(p, 1);
      });
    },
  ],
  [
    'GDI',
    'Bolha Seca',
    'Bulla Sicca',
    'Por 40 s, a água recusa você: afasta-se 3 blocos à sua volta e volta a se fechar atrás, e você anda no fundo do rio como em terra.',
    'O elemento quer entrar; a vontade, contrária, não deixa.',
    'É a lava que recusa você: afasta-se 3 blocos, e o fogo não o queima.',
    19,
    40,
    (c) => {
      if (c.inv) c.fx(c.me, 'fire_resistance', 42);
      c.every(1, 40, () => {
        for (const p of c.find(c.inv ? 'lava' : 'water', 3, up(c.at), 60)) c.temp(p, 'air', 3);
      });
      if (!c.inv) c.fx(c.me, 'water_breathing', 40);
    },
  ],
  [
    'GDK',
    'Bumerangue',
    'Telum Rediens',
    'A arma da mão vai e volta: gira 14 blocos na direção do olhar, fere 7 quem estiver no caminho e, na volta, 7 outra vez.',
    'O que você manda embora quer voltar: o instrumento contraria o próprio lançamento.',
    'A arma para no fim do caminho e gira ali por 5 s: 3 por segundo a até 2,5 blocos.',
    14,
    9,
    (c) => {
      if (!c.hand || c.hand.maxDurability === 0) return c.fail('Segure uma arma ou ferramenta.');
      const lane = Array.from({ length: 7 }, (_, i) => c.ahead((i + 1) * 2, 0.5));
      const stop = lane.findIndex((p) => !c.free(p) && !c.free(up(p)));
      const path = stop < 0 ? lane : lane.slice(0, Math.max(1, stop));
      const cut = (p: Vec | undefined, n: number, r = 1.7): void => {
        if (!p) return;
        c.circle('crit', p, 0.7);
        for (const e of c.foes(r, p)) c.hurt(e, n);
      };
      const n = path.length;
      c.every(0.5, c.inv ? n : n * 2, (beat) =>
        cut(beat < n ? path[beat] : path[2 * n - 1 - beat], 7),
      );
      if (c.inv) c.after(n / 2, () => c.every(1, 5, () => cut(path[n - 1], 3, 2.5)));
      c.wear(2);
      return undefined;
    },
  ],

  // ── GE·: will at the Beginning ────────────────────────────────────────────
  [
    'GEB',
    'Como o Cervo',
    'Sicut Cervus',
    'Desperta em você a sede: aponta a água mais próxima, a até 10 blocos, ou espera que você a ache. Se tocar água em 90 s, recebe 45 de mana e 10 de vida.',
    'Como suspira a corça pelas águas vivas: o desejo é o princípio do encontro.',
    'A sede é repartida: ao tocar a água, cada aliado a até 8 blocos é que cura 10, e fica limpo de todo mal.',
    8,
    100,
    (c) => {
      if (c.me.inWater) return c.fail('Você já está na água.');
      const well = c.find('water', 10, c.at, 1)[0];
      c.say(well ? `Água a ${Math.round(dist(well, c.at))} blocos.` : 'Procure as águas.');
      c.every(1, 90, (beat) => {
        if (well && beat % 3 === 0 && beat < 30) c.beam('drop', c.at, well);
        if (!c.me.inWater) return true;
        if (c.inv) {
          for (const f of c.folk(8).slice(1)) {
            c.heal(f, 10);
            c.cleanse(f);
          }
        } else {
          c.addMana(45);
          c.heal(c.me, 10);
        }
        return false;
      });
      return undefined;
    },
  ],
  [
    'GEC',
    'Cadeia das Águas',
    'Catena Aquae',
    'Uma corrente de água salta do inimigo mirado ao mais próximo, até cinco elos, e arrasta todos para o primeiro. Molhados e presos, mal andam por 6 s.',
    'O primeiro elo quer, e os outros vêm atrás.',
    'A corrente passa pelos aliados: apaga o fogo, cura 5 e traz cada um para o seguinte.',
    17,
    16,
    (c) => {
      const pool = c.inv ? c.folk(20).slice(1) : c.foes(20);
      let link: Being | undefined = c.inv ? pool[0] : (c.foe() ?? undefined);
      if (!link) return c.fail('Falta o primeiro elo.');
      const head = link;
      const chain = [link];
      while (chain.length < 5) {
        const last: Being = link;
        const next: Being | undefined = pool
          .filter((e) => !chain.some((x) => x.id === e.id) && dist(e.location, last.location) < 9)
          .sort((a, b) => dist(a.location, last.location) - dist(b.location, last.location))[0];
        if (!next) break;
        c.beam('drop', last.location, next.location);
        chain.push(next);
        link = next;
      }
      for (const e of chain) {
        c.temp(cell(e.location), 'water', 2);
        if (c.inv) {
          c.douse(e);
          c.heal(e, 5);
        } else c.fx(e, 'slowness', 6, 5);
        if (e.id !== head.id) c.pull(e, head.location, 1.4, 0.3);
      }
      return undefined;
    },
  ],
  [
    'GED',
    'Seguir a Estrela',
    'Stellam Sequi',
    'Uma estrela se acende à sua frente e o leva, por até 3 min, à aldeia ou ao aldeão mais próximo, a até 64 blocos. Ao chegar, 10 de experiência.',
    'Os magos viram a estrela no princípio e quiseram segui-la.',
    'A estrela leva ao animal domado seu mais afastado, a até 64 blocos.',
    10,
    40,
    (c) => {
      const goal = c
        .folk(64)
        .slice(1)
        .filter((f) => (c.inv ? f.isTamed : f.typeFamilies.includes('villager')))
        .sort((a, b) => (c.inv ? -1 : 1) * (dist(a.location, c.at) - dist(b.location, c.at)))[0];
      const bell = c.inv ? undefined : c.find(['minecraft:bell'], 10, c.at, 1)[0];
      if (!goal && !bell) return c.fail('Nenhuma estrela hoje.');
      c.every(1, 180, () => {
        const at = (goal && c.now(goal)?.location) ?? bell;
        if (!at) return false;
        const d = dist(at, c.at);
        if (d < 5) {
          if (!c.inv) c.xp(10);
          c.circle('star', at, 1.5);
          return false;
        }
        const star = up(mid(c.at, at, Math.min(1, 6 / d)), 3);
        c.spark('star', star);
        c.spark('star', up(star, 0.4));
        return true;
      });
      return undefined;
    },
  ],
  [
    'GEE',
    'Primeira Decisão',
    'Prima Electio',
    'O primeiro ato que você fizer em 15 s, e só ele, sai grande: o pulo sobe 9 blocos, o golpe soma 12, o bloco quebrado leva mais oito iguais, a comida sacia tudo.',
    'O homem é livre, e a primeira escolha fecha as outras portas.',
    'Todos os quatro atos, uma vez cada, pela metade.',
    13,
    14,
    (c) => {
      const done = new Set<string>();
      const open = (deed: string): boolean => {
        if (done.has(deed) || (!c.inv && done.size > 0)) return false;
        done.add(deed);
        return true;
      };
      const half = c.inv ? 0.5 : 1;
      c.when('jump', 15, () => {
        if (!open('jump')) return;
        c.fling(c.me, STILL, 0, c.inv ? 0.8 : 1.35);
        c.fx(c.me, 'slow_falling', 5);
      });
      c.when('strike', 15, (ev) => {
        if (open('strike')) ev.n += 12 * half;
      });
      c.when('mine', 15, (ev) => {
        if (!open('mine')) return;
        for (const p of c.find([ev.type], 2, ev.at, 8 * half)) if (c.dig(p)) c.wear(1);
      });
      c.when('eat', 15, () => {
        if (open('eat')) c.feed(20 * half);
      });
    },
  ],
  [
    'GEF',
    'Castelo de Ar',
    'Castellum in Aere',
    'Ergue 14 blocos acima de você um terraço de vidro de 5 por 5, com parapeito, e o põe lá em cima por 40 s. Ao se desfazer, você desce planando.',
    'A imaginação começa sempre por um castelo nas nuvens.',
    'Um porão: abre sob seus pés um quarto de 3 por 3 com luz, por 40 s, e o fecha em cima.',
    20,
    60,
    (c) => {
      const foot = cell(c.at);
      if (c.inv) {
        const floor = up(foot, -5);
        let n = 0;
        for (const h of [0, 1])
          for (const p of square(up(floor, h), 1)) if (c.veil(p, 'air', 40)) n += 1;
        if (n < 14) return c.fail('O chão aqui não é maciço.');
        c.temp(up(floor, 1), 'light_block_15', 40);
        c.move(c.me, plus(floor, 0.5, 0.1, 0.5));
        return c.after(38.5, () => {
          if (dist(c.at, floor) < 3) c.move(c.me, plus(foot, 0.5, 0.1, 0.5));
        });
      }
      const deck = up(foot, 14);
      if (![4, 8, 12, 14, 15, 16].every((h) => c.free(up(foot, h)))) return c.fail('Falta céu.');
      for (const p of square(deck, 2)) c.temp(p, 'glass', 40);
      for (const p of square(up(deck), 2)) {
        const edge = Math.abs(p.x - deck.x) === 2 || Math.abs(p.z - deck.z) === 2;
        if (edge) c.temp(p, 'glass_pane', 40);
      }
      c.move(c.me, plus(deck, 0.5, 1.1, 0.5));
      return c.after(38, () => c.fx(c.me, 'slow_falling', 12));
    },
  ],
  [
    'GEG',
    'A Ovelha Perdida',
    'Ovis Perdita',
    'Acha, a até 32 blocos, o animal que está mais longe dos da sua espécie, traz esse para junto de você e o cura por inteiro.',
    'Deixa as noventa e nove e vai atrás da que se perdeu: o amor começa pela que falta.',
    'Cuida das noventa e nove: junta todas as outras da espécie num só lugar, à sua frente.',
    11,
    18,
    (c) => {
      const all = c.beasts(32);
      const apart = (e: Being): number =>
        Math.min(
          99,
          ...all
            .filter((x) => x.id !== e.id && x.typeId === e.typeId)
            .map((x) => dist(x.location, e.location)),
        );
      const herds = all.filter((e) => apart(e) < 99);
      const lost = (herds.length > 0 ? herds : all).reduce<Being | null>(
        (a, b) => (!a || apart(b) > apart(a) ? b : a),
        null,
      );
      if (!lost) return c.fail('Nenhum animal por perto.');
      const goal = c.ground(c.ahead(2), 2) ?? c.at;
      if (c.inv) {
        const rest = all.filter((e) => e.typeId === lost.typeId && e.id !== lost.id);
        if (rest.length === 0) return c.fail('Só há uma.');
        for (const e of rest.slice(0, 16)) c.move(e, goal);
        return undefined;
      }
      c.move(lost, goal);
      c.heal(lost, 40);
      c.circle('heart', goal, 1);
      return c.say(`Estava a ${Math.round(dist(lost.location, c.at))} blocos.`);
    },
  ],
  [
    'GEH',
    'A Semente Quer Ser Árvore',
    'Semen Arbor Fieri Vult',
    'A muda mirada vira árvore na hora: tronco de 5 e copa. Precisa de céu livre acima.',
    'No princípio da árvore já está inteira a vontade dela.',
    'A árvore quer voltar a ser semente: a mirada, até 48 troncos, some e deixa no lugar uma muda e a madeira no chão.',
    15,
    14,
    (c) => {
      if (c.inv) {
        const base = c.is(c.spot, 'log') ? c.spot : c.find('log', 2, c.spot, 1)[0];
        if (!base) return c.fail('Mire uma árvore.');
        const wood = bare(c.type(base)).replace('_log', '');
        let foot = cell(base);
        while (c.is(up(foot, -1), 'log')) foot = up(foot, -1);
        if (c.fell(foot) === 0) return c.fail('Isso não é uma árvore solta.');
        return c.after(1, () => c.free(foot) && c.turn(foot, `${wood}_sapling`));
      }
      const kind = bare(c.type(c.spot));
      const near = c.find(
        ['oak', 'birch', 'spruce', 'jungle', 'acacia', 'dark_oak', 'cherry'].map(
          (w) => `minecraft:${w}_sapling`,
        ),
        1,
        c.spot,
        1,
      )[0];
      const root = kind.endsWith('_sapling') ? cell(c.spot) : near && cell(near);
      if (!root) return c.fail('Mire uma muda.');
      if (![1, 2, 3, 4, 5].every((h) => c.free(up(root, h)))) return c.fail('Falta céu para ela.');
      const wood = bare(c.type(root)).replace('_sapling', '');
      for (const [h, r] of [
        [3, 2],
        [4, 2],
        [5, 1],
      ] as const) {
        for (const p of square(up(root, h), r)) {
          const corner = Math.abs(p.x - root.x) === r && Math.abs(p.z - root.z) === r;
          if (!corner && c.free(p)) c.turn(p, `${wood}_leaves`);
        }
      }
      for (let h = 0; h < 5; h += 1) c.turn(up(root, h), `${wood}_log`);
      return undefined;
    },
  ],
  [
    'GEI',
    'Quente ou Frio',
    'Calidum aut Frigidum',
    'Por 2 min, seu desejo esquenta perto do que é nobre: diz frio, morno, quente ou fervendo conforme a distância do diamante, esmeralda ou ouro mais próximo, a até 10 blocos.',
    'A pedra chama antes de ser vista, e a vontade começa a andar.',
    'Esquenta perto da lava: serve para fugir dela.',
    13,
    60,
    (c) => {
      const gems = ['diamond', 'emerald', 'gold'].flatMap((g) => [
        `minecraft:${g}_ore`,
        `minecraft:deepslate_${g}_ore`,
      ]);
      let last = '';
      c.every(1, 120, () => {
        const p = c.find(c.inv ? 'lava' : gems, 10, c.at, 1)[0];
        const d = p ? dist(p, c.at) : 99;
        const word =
          d < 3
            ? '§cFervendo'
            : d < 5.5
              ? '§6Quente'
              : d < 8
                ? '§eMorno'
                : d < 18
                  ? '§bFrio'
                  : '§7Nada';
        if (word !== last) {
          c.say(word);
          c.sound('note.pling', d < 3 ? 2 : d < 5.5 ? 1.5 : d < 8 ? 1 : 0.6);
        }
        last = word;
      });
    },
  ],
  [
    'GEK',
    'Aprendiz de Feiticeiro',
    'Discipulus Magi',
    'A ferramenta vai trabalhar sozinha: por 24 s, quebra uma a uma as pedras e terras mais próximas do ponto mirado, um bloco por segundo, e se gasta como se fosse a sua mão.',
    'A vassoura começou a querer por conta própria.',
    'Constrói em vez de quebrar: tapa com seus pedregulhos, um por segundo, os vãos mais próximos do ponto mirado, no nível dele.',
    14,
    30,
    (c) => {
      const site = c.spot;
      if (!c.inv && (c.hand?.maxDurability ?? 0) === 0)
        return c.fail('Segure a ferramenta que irá.');
      c.every(1, 24, () => {
        if (c.inv) {
          const gap = square(site, 3)
            .filter((p) => c.free(p))
            .sort((a, b) => dist(a, site) - dist(b, site))[0];
          return gap ? c.take('cobblestone') && c.turn(gap, 'cobblestone') : false;
        }
        const next = [...c.find('stone', 4, site, 1), ...c.find('soil', 4, site, 1)].sort(
          (a, b) => dist(a, site) - dist(b, site),
        )[0];
        if (!next || !c.dig(next)) return false;
        c.spark('crit', next);
        return c.wear(1);
      });
      return undefined;
    },
  ],

  // ── GF·: will through a Middle ────────────────────────────────────────────
  [
    'GFB',
    'Intercessão dos Muitos',
    'Multorum Intercessio',
    'Todos os aliados a até 12 blocos pedem pelo mais ferido, você inclusive: ele cura 4 por cada um que pede.',
    'Entre quem precisa e quem dá, os santos se põem no meio.',
    'Todos pedem por você: cada um leva embora um dos seus males, do mais longo ao mais curto.',
    13,
    18,
    (c) => {
      const choir = c.folk(12);
      if (choir.length < 2) return c.fail('Falta quem interceda.');
      if (c.inv) {
        const ills = c
          .effects(c.me)
          .filter((x) => HARMFUL.test(x.id))
          .sort((a, b) => b.seconds - a.seconds);
        if (ills.length === 0) return c.fail('Você não tem males.');
        choir.slice(1).forEach((f, i) => {
          const ill = ills[i];
          if (!ill) return;
          c.beam('star', f.location, c.at);
          c.unfx(c.me, ill.id);
        });
        return;
      }
      const weakest = choir.reduce((a, b) => (share(b) < share(a) ? b : a));
      for (const f of choir) if (f.id !== weakest.id) c.beam('heart', f.location, weakest.location);
      c.heal(weakest, Math.min(24, (choir.length - 1) * 4));
    },
  ],
  [
    'GFC',
    'Encomenda',
    'Mandatum',
    'O que você segura, a pilha inteira, vai pelo ar até o baú mirado, a até 48 blocos.',
    'O mensageiro é o meio entre a mão que manda e a casa que recebe.',
    'Do baú mirado, a até 48 blocos, vem uma pilha do que houver em maior quantidade.',
    7,
    5,
    (c) => {
      const p = c.gaze(48);
      const box = p && (c.is(p, 'chest') ? p : c.find('chest', 1, p, 1)[0]);
      if (!box) return c.fail('Mire um baú.');
      if (c.inv) {
        const most = [...c.inside(box)].sort((a, b) => b.amount - a.amount)[0];
        if (!most || c.fetch(box, most.typeId, 64) === 0) return c.fail('O baú está vazio.');
        return c.beam('spell', box, c.at);
      }
      const held = c.hand;
      if (!held) return c.fail('Segure o que enviar.');
      const sent = c.stash(box, held.typeId, held.amount);
      if (sent === 0) return c.fail('O baú está cheio.');
      c.beam('spell', c.at, box);
      return c.say(`${sent} enviado(s).`);
    },
  ],
  [
    'GFD',
    'Vento nas Velas',
    'Ventus in Velis',
    'Por 60 s, na água, o vento o leva na direção do olhar, rápido como um golfinho; junto, você respira.',
    'Entre o céu e o mar, a vela: ela quer aonde o piloto quer.',
    'Leva os aliados que estiverem na água, a até 12 blocos, para onde você olha.',
    11,
    40,
    (c) =>
      c.every(0.5, 120, () => {
        const crew = c.inv
          ? c
              .folk(12)
              .slice(1)
              .filter((f) => f.inWater)
          : c.me.inWater
            ? [c.me]
            : [];
        for (const f of crew) {
          c.fling(f, c.look, 0.75, c.look.y * 0.6);
          c.fx(f, 'water_breathing', 3);
        }
      }),
  ],
  [
    'GFE',
    'Tributo',
    'Tributum',
    'Compra a paz: cada inimigo a até 10 blocos aceita uma pepita de ouro ou duas de ferro da sua mochila e vai embora por 20 s, sem vontade de brigar.',
    'Entre dois que querem coisas contrárias, a moeda é o meio.',
    'Cobra o tributo: cada inimigo a até 10 blocos larga uma pepita de ferro e fica furioso, com Força por 10 s.',
    7,
    24,
    (c) => {
      const all = c.foes(10);
      if (all.length === 0) return c.fail('Não há com quem tratar.');
      let n = 0;
      for (const e of all) {
        if (c.inv) {
          c.item('iron_nugget', e.location);
          c.fx(e, 'strength', 10);
          c.provoke(e, c.me);
          n += 1;
          continue;
        }
        const gold = c.count('minecraft:gold_nugget') > 0 && c.take('gold_nugget');
        if (!gold && !(c.count('minecraft:iron_nugget') > 1 && c.take('iron_nugget', 2))) break;
        n += 1;
        c.fx(e, 'weakness', 20, 6);
        c.push(e, c.at, 1.8);
      }
      if (n === 0) return c.fail('Faltam pepitas.');
      return c.say(`${n} tributo(s).`);
    },
  ],
  [
    'GFF',
    'Fonte dos Desejos',
    'Fons Votorum',
    'Por 60 s, jogue uma moeda na água: pepita de ferro pede vigor (Pressa e Velocidade por 60 s), pepita de ouro pede saúde (cura tudo), esmeralda pede saber (25 de experiência). Um desejo.',
    'Entre o desejo e a imagem dele há a água, e uma moeda que afunda.',
    'O desejo é pelos outros: o mesmo dom vai para cada aliado a até 10 blocos, menos o saber.',
    8,
    60,
    (c) => {
      let asked = false;
      c.when('drop', 60, (ev) => {
        const kind = bare(ev.e?.item?.typeId ?? '');
        if (asked || !['iron_nugget', 'gold_nugget', 'emerald'].includes(kind)) return;
        const coin = ev.e;
        c.after(1, () => {
          const n = c.now(coin);
          if (!n || asked || c.find('water', 1, n.location, 1).length === 0 || !c.collect(n))
            return;
          asked = true;
          if (n.item && n.item.amount > 1) c.give(kind, n.item.amount - 1);
          c.circle('drop', n.location, 1);
          for (const f of c.inv ? c.folk(10).slice(1) : [c.me]) {
            if (kind === 'gold_nugget') c.heal(f, 40);
            else if (kind === 'emerald') {
              if (!c.inv) c.xp(25);
            } else {
              c.fx(f, 'haste', 60);
              c.fx(f, 'speed', 60);
            }
          }
          c.say('Concedido.');
        });
      });
    },
  ],
  [
    'GFG',
    'Marionete',
    'Pupa Mobilis',
    'Por 12 s, o inimigo mirado repete cada passo seu, na mesma direção: ande, e ele anda; dê com ele na parede ou no abismo.',
    'O fio é o meio entre a mão e o boneco.',
    'Repete ao contrário: você avança, ele recua; você vai à direita, ele vai à esquerda.',
    16,
    20,
    (c) => {
      const e = c.foe();
      if (!e) return c.fail('Mire a marionete.');
      let last = c.at;
      c.fx(e, 'weakness', 12, 5);
      c.every(0.5, 24, () => {
        const n = c.now(e);
        if (!n) return false;
        const way = c.inv ? -1 : 1;
        const dx = (c.at.x - last.x) * way;
        const dz = (c.at.z - last.z) * way;
        last = c.at;
        c.halt(n);
        const step = Math.hypot(dx, dz);
        if (step > 0.2) c.fling(n, { x: dx, y: 0, z: dz }, Math.min(1.4, step * 0.6), 0.12);
        c.beam('dust', up(n.location, 4), n.location);
        return true;
      });
      return undefined;
    },
  ],
  [
    'GFH',
    'O Boi no Arado',
    'Bos in Aratro',
    'Cada animal a até 12 blocos vai até a plantação mais próxima e a aduba: a planta e as vizinhas avançam dois estágios.',
    'Entre a terra e o fruto está o animal, que quer sem saber que trabalha.',
    'A planta serve ao animal: cada um come uma planta madura, cura-se por inteiro e, se for filhote, cresce.',
    13,
    26,
    (c) => {
      const herd = c.beasts(12).slice(0, 10);
      const crops = c.find('crop', 10, c.at, 60);
      let n = 0;
      for (const e of herd) {
        const p = crops
          .filter((q) => c.ripe(q) === c.inv)
          .sort((a, b) => dist(a, e.location) - dist(b, e.location))[0];
        if (!p) continue;
        n += 1;
        c.pull(e, p, 0.7);
        if (c.inv) {
          c.ripen(p, -7);
          c.heal(e, 40);
          c.grow(e);
        } else for (const q of [p, ...SIDES.map((s) => plus(p, s.x, 0, s.z))]) c.ripen(q, 2);
      }
      return n > 0 ? undefined : c.fail('Falta animal ou falta plantação.');
    },
  ],
  [
    'GFI',
    'Acéquia',
    'Fossa Aquaria',
    'Conduz a água: abre um rego do ponto de água mais próximo, a até 9 blocos, até o ponto mirado, e o enche. Fica para sempre.',
    'A água quer descer; o canal, posto no meio, faz com que ela queira aonde você quer.',
    'Aterra o rego: a água rasa a até 4 blocos do ponto mirado vira terra.',
    14,
    12,
    (c) => {
      if (c.inv) {
        const wet = c.find('water', 4, c.spot, 24).filter((p) => !c.is(up(p, -1), 'water'));
        if (wet.length === 0) return c.fail('Não há rego ali.');
        for (const p of wet) c.turn(p, 'dirt');
        return;
      }
      const source = c.find('water', 9, c.spot, 1)[0];
      if (!source) return c.fail('Não há água a 9 blocos dali.');
      const from = cell(source);
      const to = cell(c.spot);
      const steps = Math.max(Math.abs(to.x - from.x), Math.abs(to.z - from.z));
      let n = 0;
      for (let i = 1; i <= steps; i += 1) {
        const p = cell(plus(mid(from, to, i / steps), 0.5, 0, 0.5));
        const q = { ...p, y: from.y };
        if (c.is(q, 'water')) continue;
        if (c.free(up(q, -1)) || !(c.is(q, 'soil') || c.is(q, 'stone') || c.is(q, 'sand')))
          continue;
        if (c.turn(q, 'water')) n += 1;
      }
      return n > 0 ? undefined : c.fail('O terreno não deixa a água passar.');
    },
  ],
  [
    'GFK',
    'Elevador',
    'Machina Ascensoria',
    'Uma plataforma de 3 por 3 nasce sob seus pés e sobe com quem estiver nela, dois blocos por segundo, até você agachar ou chegar a 24. Fica no alto por 30 s.',
    'O instrumento que está entre o chão e o alto, e vai até onde você quer.',
    'Desce: abre o chão em volta de você e baixa a plataforma, até agachar ou 24 blocos.',
    15,
    22,
    (c) => {
      const riders = c.folk(2.5).filter((f) => dist(f.location, c.at) < 2.5);
      const foot = cell(c.at);
      let floor = foot.y - 1;
      const step = c.inv ? -1 : 1;
      c.every(0.5, 24, (beat) => {
        const deck = { ...foot, y: floor + step };
        const cells = square(deck, 1);
        if (c.sneak && beat > 1) return false;
        if (c.inv) {
          const shaft = square(up(deck, 1), 1);
          if (!shaft.every((p) => c.free(p) || c.is(p, 'stone') || c.is(p, 'soil'))) return false;
          for (const p of shaft) if (!c.free(p)) c.veil(p, 'air', 30);
        } else {
          if (!square(up(deck, 3), 1).every((p) => c.free(p))) return false;
          for (const p of square({ ...foot, y: floor }, 1))
            if (c.type(p).endsWith('glass')) c.wipe(p);
        }
        for (const f of riders) c.move(f, plus(foot, 0.5, deck.y + 1.05 - foot.y, 0.5));
        if (!c.inv) for (const p of cells) c.temp(p, 'glass', 30);
        floor += step;
        return true;
      });
    },
  ],

  // ── GG·: will at its End ──────────────────────────────────────────────────
  [
    'GGB',
    'Coração Inquieto',
    'Cor Inquietum',
    'Por 90 s, a inquietação o faz correr (Velocidade 2) e lhe tira 1 de vida a cada 10 s; quando você se ajoelhar e ficar 4 s quieto, tudo o que ela tirou volta em triplo, com 20 de mana, e ela cessa.',
    'Fizeste-nos para ti, e inquieto está o nosso coração enquanto não repousa em ti.',
    'Coração em paz: por 60 s, enquanto você andar sem correr, cura 1 a cada 4 s.',
    9,
    80,
    (c) => {
      let last = c.at;
      if (c.inv) {
        return c.every(4, 15, () => {
          const walked = dist(c.at, last);
          last = c.at;
          if (walked > 1 && walked < 20) c.heal(c.me, 1);
        });
      }
      let paid = 0;
      let rest = 0;
      c.every(1, 90, (beat) => {
        const still = dist(c.at, last) < 0.3;
        last = c.at;
        rest = c.sneak && still ? rest + 1 : 0;
        if (rest >= 4) {
          c.heal(c.me, Math.max(6, paid * 3));
          c.addMana(20);
          c.unfx(c.me, 'speed');
          c.say('Repouso.');
          return false;
        }
        c.fx(c.me, 'speed', 2, 2);
        if (beat % 10 === 9) paid += c.bleed(1);
        return true;
      });
      return undefined;
    },
  ],
  [
    'GGC',
    'Acudir',
    'Succurrere',
    'Põe você ao lado do aliado mais ferido, a até 48 blocos, afasta os inimigos dele e o cura 6.',
    'O anjo já está onde a vontade dele termina.',
    'É ele que vem para o seu lado, e recebe Resistência por 10 s.',
    18,
    20,
    (c) => {
      const others = c.folk(48).slice(1);
      if (others.length === 0) return c.fail('Não há a quem acudir.');
      const f = others.reduce((a, b) => (share(b) < share(a) ? b : a));
      if (c.inv) {
        if (!c.move(f, c.ground(c.ahead(1.5), 2))) return c.fail('Ele não pôde vir.');
        c.heal(f, 6);
        return c.fx(f, 'resistance', 10, 3);
      }
      if (!c.move(c.me, c.ground(plus(f.location, 1, 0, 0), 2) ?? f.location)) {
        return c.fail('O caminho não se abriu.');
      }
      c.heal(f, 6);
      for (const e of c.foes(6, f.location)) c.push(e, f.location, 1.6);
      return undefined;
    },
  ],
  [
    'GGD',
    'Atrás do Sol',
    'Post Solem',
    'Por 3 min, andar na direção do sol (de manhã para leste, à tarde para oeste) dá Velocidade e Pressa. De noite vale a lua, que faz o mesmo caminho.',
    'Toda coisa quer chegar aonde a luz está.',
    'Andar de costas para a luz dá Resistência e Salto.',
    8,
    60,
    (c) => {
      let last = c.at.x;
      c.every(1, 180, () => {
        const east = c.time % 12000 < 6000;
        const step = c.at.x - last;
        last = c.at.x;
        if (Math.abs(step) < 1.5) return;
        if ((step > 0 === east) === c.inv) return;
        c.fx(c.me, c.inv ? 'resistance' : 'speed', 2, 2);
        c.fx(c.me, c.inv ? 'jump_boost' : 'haste', 2, 2);
      });
    },
  ],
  [
    'GGE',
    'Espólio',
    'Spolia',
    'Por 60 s, o que cada inimigo derrotado por você deixa cair vem em dobro.',
    'O fim da luta é o que se traz dela.',
    'Renúncia ao espólio: o que eles deixam cair se desfaz, e cada pilha vira 3 de vida e 4 de experiência.',
    17,
    70,
    (c) =>
      c.when('kill', 60, (ev) => {
        c.after(0.5, () => {
          for (const d of c.drops(2.5, ev.at).slice(0, 8)) {
            if (!d.item) continue;
            if (!c.inv) c.item(d.item.typeId, d.location, d.item.amount);
            else if (c.collect(d)) {
              c.heal(c.me, 3);
              c.xp(4);
            }
          }
        });
      }),
  ],
  [
    'GGF',
    'Ninguém Ficou para Trás',
    'Nemo Relictus',
    'Você promete: por 60 s, nenhum aliado a até 20 blocos vai morrer. Cumprida a promessa, todos se curam por inteiro e você ganha 5 de experiência por cada um.',
    'O final feliz é uma imagem que a vontade se obriga a realizar.',
    'Se algum cair, a promessa vira ira: Força 3 e Velocidade por 30 s.',
    11,
    90,
    (c) => {
      const band = c.folk(20).slice(1);
      if (band.length === 0) return c.fail('Não há a quem prometer.');
      let broken = false;
      c.when('die', 60, (ev) => {
        if (!band.some((f) => f.id === ev.e?.id)) return;
        broken = true;
        if (!c.inv) return c.say('A promessa se quebrou.');
        c.fx(c.me, 'strength', 30, 3);
        c.fx(c.me, 'speed', 30, 2);
      });
      c.after(59, () => {
        if (broken || c.inv) return;
        for (const f of band) c.heal(f, 100);
        c.xp(Math.min(40, band.length * 5));
        c.say('Todos em casa.');
      });
      return undefined;
    },
  ],
  [
    'GGG',
    'Abismo da Vontade',
    'Abyssus Voluntatis',
    'Um abismo se abre no ponto mirado por 6 s e quer tudo: puxa inimigos e itens a até 10 blocos, cada vez mais forte, e ao se fechar fere 18 quem estiver a até 2,5 blocos do centro.',
    'Três vezes vontade: desejo que não tem fundo e que acaba por engolir o que ama.',
    'O abismo devolve: por 6 s nada consegue ficar a menos de 7 blocos do ponto, e o que chegar é atirado longe.',
    30,
    34,
    (c) => {
      const pit = up(c.top, 0.5);
      c.every(0.5, 12, (beat) => {
        c.circle('soul', pit, c.inv ? 1 + beat / 2 : Math.max(0.5, 5 - beat * 0.4));
        for (const e of [...c.foes(c.inv ? 7 : 10, pit), ...c.drops(10, pit)].slice(0, 20)) {
          if (c.inv) c.push(e, pit, 1.1, 0.25);
          else c.pull(e, pit, 0.25 + beat * 0.06, 0.08);
        }
      });
      if (!c.inv)
        c.after(6, () => {
          c.sound('random.explode', 0.6);
          for (const e of c.foes(2.5, pit)) c.hurt(e, 18);
        });
    },
  ],
  [
    'GGH',
    'Dafne',
    'Daphne in Laurum',
    'O inimigo mirado vira loureiro por 10 s: fecha-se em folhas e não anda, não bate nem é ferido. Quando a casca cai, ele sai com um terço a menos da vida que tinha.',
    'Dafne pediu para não ser alcançada, e a vontade dela acabou em árvore.',
    'Você é que se fecha em folhas por 10 s: invisível, imóvel e curando 1 por segundo.',
    16,
    20,
    (c) => {
      const e = c.inv ? c.me : c.foe();
      if (!e) return c.fail('Mire quem há de virar árvore.');
      const root = cell(e.location);
      const before = e.health?.current ?? 20;
      for (const s of SIDES)
        for (const h of [0, 1]) c.temp(plus(root, s.x, h, s.z), 'oak_leaves', 10);
      c.temp(up(root, 2), 'oak_leaves', 10);
      c.fx(e, 'slowness', 10, 10);
      c.fx(e, 'weakness', 10, 10);
      if (c.inv) {
        c.fx(c.me, 'invisibility', 10);
        return c.every(1, 10, () => c.heal(c.me, 1));
      }
      c.when('strike', 10, (ev) => ev.e?.id === e.id && ev.stop());
      return c.after(10, () => c.hurt(c.now(e), Math.min(30, before / 3)));
    },
  ],
  [
    'GGI',
    'Gravidade Dobrada',
    'Gravitas Duplex',
    'Por 12 s, a terra quer mais: nenhum inimigo a até 10 blocos consegue pular nem voar. Os que estão no ar são postos no chão com 4 de dano, e todos se arrastam.',
    'O fim de todo corpo pesado é o centro.',
    'Gravidade pela metade para os seus: por 20 s, você e os aliados a até 10 blocos pulam alto e caem devagar.',
    16,
    22,
    (c) => {
      if (c.inv) {
        for (const f of c.folk(10)) {
          c.fx(f, 'jump_boost', 20, 3);
          c.fx(f, 'slow_falling', 20);
        }
        return;
      }
      c.every(1, 12, () => {
        for (const e of c.foes(10)) {
          c.fx(e, 'slowness', 2, 3);
          if (e.onGround !== false) continue;
          c.fling(e, STILL, 0, -1.4);
          c.hurt(e, 4);
        }
      });
    },
  ],
  [
    'GGK',
    'Completar a Obra',
    'Opus Complere',
    'Fecha os buracos da parede, do piso ou do teto mirado, a até 4 blocos: todo vão que tenha o mesmo bloco dos dois lados é preenchido com ele, da sua mochila.',
    'A obra quer estar inteira, e o vão é um desejo dela.',
    'Apara as pontas: tira os blocos iguais ao mirado que sobram sozinhos, presos por um lado só.',
    12,
    6,
    (c) => {
      const kind = c.type(c.spot);
      if (!kind || c.free(c.spot) || /chest|furnace|door|bed|water|lava/.test(kind))
        return c.fail('Mire a obra.');
      const same = (p: Vec): boolean => c.type(p) === kind;
      let n = 0;
      if (c.inv) {
        const all = [...SIDES, up(STILL), up(STILL, -1)];
        for (const p of c.find([kind], 4, c.spot, 80)) {
          const held = all.filter((s) => !c.free(plus(p, s.x, s.y, s.z))).length;
          if (held <= 1 && c.wipe(p)) {
            c.give(kind);
            n += 1;
          }
        }
        return n > 0 ? c.say(`${n} ponta(s) aparada(s).`) : c.fail('Nada sobra.');
      }
      const spots = [-4, -3, -2, -1, 0, 1, 2, 3, 4].flatMap((h) => square(up(c.spot, h), 4));
      for (const p of spots) {
        if (n >= 32 || !c.free(p)) continue;
        const between =
          (same(plus(p, 1, 0, 0)) && same(plus(p, -1, 0, 0))) ||
          (same(plus(p, 0, 0, 1)) && same(plus(p, 0, 0, -1))) ||
          (same(up(p)) && same(up(p, -1)));
        if (between && c.take(kind) && c.turn(p, bare(kind))) n += 1;
      }
      return n > 0
        ? c.say(`${n} vão(s) fechado(s).`)
        : c.fail('A obra já está inteira, ou falta material.');
    },
  ],

  // ── GH·: will by the Greater ──────────────────────────────────────────────
  [
    'GHB',
    'Fogo que se Comunica',
    'Ignis Communicans',
    'O bem que você tiver de mais forte passa de um em um: a cada 2 s salta ao aliado mais próximo que ainda não o tem, até oito, com 30 s para cada.',
    'O zelo cresce quando se reparte: uma vela acende outra e não perde nada.',
    'O desânimo é que se comunica: começa no inimigo mirado e passa de um a outro, fraqueza por 10 s.',
    15,
    30,
    (c) => {
      const lit = new Set<string>();
      let last: Being | null = c.inv ? c.foe() : c.me;
      const gift = c
        .effects(c.me)
        .filter((x) => !HARMFUL.test(x.id))
        .sort((a, b) => b.level - a.level)[0];
      if (!last || (!c.inv && !gift))
        return c.fail(c.inv ? 'Mire o primeiro.' : 'Você não tem bem a comunicar.');
      if (!c.inv) lit.add(c.me.id);
      c.every(2, 8, () => {
        const from = c.now(last)?.location ?? c.at;
        const pool = c.inv ? c.foes(12, from) : c.folk(12, from);
        const next = pool.find((e) => !lit.has(e.id));
        if (!next) return false;
        lit.add(next.id);
        c.beam(c.inv ? 'smoke' : 'flame', from, next.location);
        if (c.inv) c.fx(next, 'weakness', 10, 3);
        else if (gift) c.fx(next, gift.id, 30, gift.level);
        last = next;
        return true;
      });
      return undefined;
    },
  ],
  [
    'GHC',
    'Precipício',
    'Praecipitium',
    'Procura o abismo mais próximo de cada inimigo, a até 6 blocos dele (queda de 4 ou mais, ou lava), e o empurra para lá.',
    'Quem quis subir demais encontra em volta de si a altura.',
    'Afasta da beira: nenhum aliado ou animal a até 12 blocos fica a menos de 3 blocos de uma queda ou de lava.',
    13,
    12,
    (c) => {
      const edge = (at: Vec, reach: number): Vec | undefined =>
        [2, 4, 6]
          .filter((r) => r <= reach)
          .flatMap((r) => ring(at, r, 8))
          .find((p) => {
            const drop = [0, -1, -2, -3, -4].every((h) => c.free(up(p, h)));
            return drop || c.is(up(p, -1), 'lava');
          });
      let n = 0;
      for (const e of c.inv ? [...c.folk(12).slice(1), ...c.beasts(12)] : c.foes(14)) {
        const p = edge(e.location, c.inv ? 2 : 6);
        if (!p) continue;
        n += 1;
        if (c.inv) c.push(e, p, 1.2, 0.2);
        else c.pull(e, p, 0.7 + dist(e.location, p) / 6, 0.3);
      }
      return n > 0 ? undefined : c.fail('Não há beira por perto.');
    },
  ],
  [
    'GHD',
    'Olhos no Alto',
    'Oculi in Altum',
    'Olhe para o céu, até 6 s: cada segundo aumenta a força. Ao baixar os olhos, puxa os inimigos a até 4 blocos por segundo olhado e os fere 3 por segundo.',
    'O desejo cresce enquanto olha para cima.',
    'Ao baixar os olhos, é você que sobe: 2 blocos por segundo olhado, e plana.',
    14,
    14,
    (c) => {
      let gaze = 0;
      c.every(1, 14, () => {
        if (c.look.y > 0.6 && gaze < 6) {
          gaze += 1;
          c.say('✦'.repeat(gaze));
          return true;
        }
        if (gaze === 0) return true;
        if (c.look.y > 0.6) return true;
        if (c.inv) {
          c.fling(c.me, STILL, 0, 0.35 + gaze * 0.2);
          c.fx(c.me, 'slow_falling', 4 + gaze);
        } else {
          for (const e of c.foes(gaze * 4)) {
            c.pull(e, c.at, 1 + gaze * 0.15);
            c.hurt(e, gaze * 3);
          }
        }
        return false;
      });
    },
  ],
  [
    'GHE',
    'Emulação',
    'Aemulatio',
    'Por 60 s, você e os aliados disputam quem fere mais vezes, a até 24 blocos. Se você vencer, Força por 60 s e 15 de experiência; se perder, eles curam 10.',
    'Um homem corre mais quando outro corre ao lado.',
    'Disputam quem apanha menos: se você sair com menos feridas do que eles, Resistência 2 por 60 s.',
    12,
    100,
    (c) => {
      if (c.folk(24).length < 2) return c.fail('Falta com quem competir.');
      let mine = 0;
      let theirs = 0;
      const ours = (e: Being | null): boolean =>
        e !== null && !e.isHostile && (e.isTamed === true || e.isPlayer || /golem/.test(e.typeId));
      c.when(c.inv ? 'hurt' : 'strike', 60, () => {
        mine += 1;
      });
      c.when('wound', 60, (ev) => {
        if (c.inv ? ours(ev.e) : ours(ev.by)) theirs += 1;
      });
      c.after(59, () => {
        c.say(`${mine} a ${theirs}.`);
        if (c.inv) {
          if (mine < theirs) c.fx(c.me, 'resistance', 60, 2);
        } else if (mine > theirs) {
          c.fx(c.me, 'strength', 60);
          c.xp(15);
        } else for (const f of c.folk(24).slice(1)) c.heal(f, 10);
      });
      return undefined;
    },
  ],
  [
    'GHF',
    'Cada Qual com Seu Igual',
    'Pares cum Paribus',
    'Por 5 s, cada inimigo a até 16 blocos vai para junto do mais próximo da sua espécie; os que se encontram se atrapalham e ficam lentos.',
    'A imagem de si mesmo é a que mais atrai.',
    'Cada um foge do seu igual, e a espécie se espalha.',
    13,
    16,
    (c) => {
      if (c.foes(16).length < 2) return c.fail('Não há iguais.');
      c.every(0.5, 10, () => {
        const all = c.foes(16);
        for (const e of all) {
          const twin = all
            .filter((f) => f.id !== e.id && f.typeId === e.typeId)
            .sort((a, b) => dist(a.location, e.location) - dist(b.location, e.location))[0];
          if (!twin) continue;
          const d = dist(twin.location, e.location);
          if (c.inv) c.push(e, twin.location, 0.5, 0.1);
          else if (d > 1.8) c.pull(e, twin.location, 0.5, 0.1);
          else c.fx(e, 'slowness', 4, 4);
        }
      });
      return undefined;
    },
  ],
  [
    'GHG',
    'Apetite',
    'Appetitus',
    'Por 3 min, cada refeição aumenta a vontade da seguinte e a força do braço: 2 de dano a mais por refeição, até 8, enquanto a fome não cair abaixo da metade.',
    'Comendo é que o apetite cresce.',
    'Cada refeição sua dá de comer aos animais domados a até 12 blocos: curam 6 e ganham Força por 20 s.',
    11,
    100,
    (c) => {
      let meals = 0;
      c.when('eat', 180, () => {
        if (!c.inv) {
          meals = Math.min(4, meals + 1);
          return c.say(`${meals}ª refeição.`);
        }
        for (const f of c.folk(12).filter((x) => x.isTamed)) {
          c.heal(f, 6);
          c.fx(f, 'strength', 20);
        }
      });
      if (!c.inv)
        c.when('strike', 180, (ev) => {
          if (c.food < 10) meals = 0;
          ev.n += meals * 2;
        });
    },
  ],
  [
    'GHH',
    'Mato sem Freio',
    'Herba Effrenata',
    'O mato brota no ponto mirado e avança 1 bloco por segundo, até 7, por 25 s, por onde houver terra: os inimigos que o pisam se enredam e sofrem 1 por segundo.',
    'A erva, deixada à vontade dela, toma tudo.',
    'O mato recua diante de você: por 25 s abre-se um caminho nas plantas a 2 blocos, e andar nele dá Velocidade.',
    14,
    28,
    (c) => {
      if (c.inv) {
        return c.every(0.5, 50, () => {
          let n = 0;
          for (const g of ['plant', 'leaf'] as const) {
            for (const p of c.find(g, 2, up(c.at), 6))
              if (c.is(p, 'plant') ? c.wipe(p) : c.dig(p)) n += 1;
          }
          if (n > 0) c.fx(c.me, 'speed', 3, 2);
        });
      }
      const seed = c.top;
      const grown: Vec[] = [];
      c.every(1, 25, (beat) => {
        const r = Math.min(7, beat + 1);
        for (const p of ring(seed, r, 8 + r)) {
          if (grown.length >= 60 || beat >= 7) break;
          const g = c.ground(p, 2);
          if (g && c.is(up(g, -1), 'soil') && c.temp(g, 'short_grass', 25 - beat)) grown.push(g);
        }
        for (const e of c.foes(r, seed)) {
          if (!grown.some((g) => dist(g, e.location) < 1.6)) continue;
          c.fx(e, 'slowness', 2, 4);
          c.hurt(e, 1);
        }
      });
      return undefined;
    },
  ],
  [
    'GHI',
    'Geodo',
    'Geodes',
    'Na pedra mirada brotam cristais de ametista em cada face livre. Se já houver cristais ali, crescem um tamanho; o maior, quebrado, dá quatro lascas.',
    'O cristal é a vontade da pedra, crescendo devagar para fora.',
    'Colhe todos os cristais crescidos a até 8 blocos: quatro lascas de cada.',
    14,
    40,
    (c) => {
      const sizes = [
        'small_amethyst_bud',
        'medium_amethyst_bud',
        'large_amethyst_bud',
        'amethyst_cluster',
      ];
      if (c.inv) {
        const ripe = c.find(['minecraft:amethyst_cluster'], 8, c.at, 24);
        if (ripe.length === 0) return c.fail('Nenhum cristal maduro.');
        for (const p of ripe) if (c.wipe(p)) c.item('amethyst_shard', p, 4);
        return;
      }
      if (!c.is(c.spot, 'stone') && !c.type(c.spot).includes('amethyst'))
        return c.fail('Mire a pedra.');
      const buds = c.find(
        sizes.map((s) => `minecraft:${s}`),
        2,
        c.spot,
        12,
      );
      let n = 0;
      for (const p of buds) {
        const next = sizes[sizes.indexOf(bare(c.type(p))) + 1];
        if (next && c.turn(p, next)) n += 1;
      }
      const top = up(cell(c.spot));
      if (n === 0 && c.free(top) && c.turn(top, 'small_amethyst_bud')) n = 1;
      return n > 0 ? undefined : c.fail('Os cristais já cresceram tudo.');
    },
  ],
  [
    'GHK',
    'Ferramenta Insaciável',
    'Instrumentum Insatiabile',
    'Por 45 s, quanto mais você quebra do mesmo bloco, mais a ferramenta quer: a cada quatro seguidos, leva um vizinho igual a mais por golpe, até cinco. Mudar de bloco recomeça.',
    'O instrumento que prova da obra pede mais dela.',
    'Começa faminta: o primeiro golpe leva cinco vizinhos, o seguinte quatro, até se fartar.',
    15,
    40,
    (c) => {
      let kind = '';
      let run = 0;
      c.when('mine', 45, (ev) => {
        if (/chest|furnace|spawner|bed$/.test(ev.type)) return;
        run = ev.type === kind || c.inv ? run + 1 : 1;
        kind = ev.type;
        const extra = c.inv ? Math.max(0, 6 - run) : Math.min(5, Math.floor(run / 4));
        if (extra === 0) return;
        for (const p of c.find([kind], 2, ev.at, extra)) if (c.dig(p)) c.wear(1);
      });
    },
  ],

  // ── GI·: will by Equality: reciprocity ────────────────────────────────────
  [
    'GIB',
    'Amai os Vossos Inimigos',
    'Diligite Inimicos',
    'Cura 20 do inimigo mirado. Por 40 s ele não levanta a mão contra você, e você recebe 15 de experiência. Se você o ferir, a paz acaba.',
    'Fazei o bem aos que vos odeiam: querer bem a quem quer mal é o único jeito de igualar por cima.',
    'Orai pelos que vos perseguem: por 20 s, cada golpe que você sofrer cura você em 2 e quem o deu em 2.',
    11,
    40,
    (c) => {
      if (c.inv) {
        return c.when('hurt', 20, (ev) => {
          if (!ev.e) return;
          c.heal(ev.e, 2);
          c.heal(c.me, 2);
        });
      }
      const e = c.foe();
      if (!e) return c.fail('Mire um inimigo.');
      c.heal(e, 20);
      c.xp(15);
      c.circle('heart', up(e.location), 0.8);
      let peace = true;
      c.when('strike', 40, (ev) => {
        if (ev.e?.id !== e.id) return;
        peace = false;
        c.unfx(e, 'weakness');
      });
      c.when('hurt', 40, (ev) => peace && ev.e?.id === e.id && ev.stop());
      return c.every(5, 8, () => {
        if (peace) c.fx(c.now(e), 'weakness', 6, 8);
        return peace;
      });
    },
  ],
  [
    'GIC',
    'Um por Todos',
    'Unus pro Omnibus',
    'Por 60 s, quem ferir um dos seus, a até 20 blocos, leva de volta 2 por cada aliado presente, você incluído, até 12.',
    'Os anjos de uma mesma legião sentem juntos.',
    'Todos por um: quando você é ferido, cada animal domado e golem a até 20 blocos corre contra quem bateu.',
    14,
    50,
    (c) => {
      if (c.inv) {
        return c.when('hurt', 60, (ev) => {
          for (const f of c.folk(20).slice(1)) {
            if (!f.typeFamilies.includes('villager')) c.provoke(f, ev.e);
          }
        });
      }
      c.when('wound', 60, (ev) => {
        const band = c.folk(20);
        if (!ev.by?.isHostile || !band.some((f) => f.id === ev.e?.id)) return;
        c.hurt(ev.by, Math.min(12, band.length * 2));
        c.beam('star', ev.e?.location, ev.by.location);
      });
    },
  ],
  [
    'GID',
    'Gangorra',
    'Oscillum',
    'Por 20 s, você e o inimigo mirado estão nas pontas de uma gangorra: você pula, ele é esmagado no chão com 5 de dano; você agacha, ele sobe.',
    'O céu e a terra em dois pratos iguais: um desce quando o outro sobe.',
    'Os dois na mesma ponta: você pula, ele pula; você agacha, ele se prende por 2 s.',
    14,
    22,
    (c) => {
      const e = c.foe(20);
      if (!e) return c.fail('Falta quem sente do outro lado.');
      c.when('jump', 20, () => {
        const n = c.now(e);
        if (c.inv) return c.fling(n, STILL, 0, 0.6);
        c.fling(n, STILL, 0, -1.2);
        c.hurt(n, 5);
      });
      c.when('sneak', 20, () => {
        const n = c.now(e);
        if (c.inv) c.fx(n, 'slowness', 2, 9);
        else c.fling(n, STILL, 0, 1);
      });
      return undefined;
    },
  ],
  [
    'GIE',
    'Não Pisque',
    'Ne Conniveas',
    'Por 20 s, enquanto você mantiver o inimigo mirado bem no centro da vista, ele é estátua. Desviou o olhar, ele corre para você, mais rápido.',
    'Dois olhares iguais se prendem; quem desvia primeiro perde.',
    'Só se move quando é visto: longe do seu olhar, fica parado.',
    12,
    22,
    (c) => {
      const e = c.foe(24);
      if (!e) return c.fail('Encare alguém.');
      c.every(0.5, 40, () => {
        const n = c.now(e);
        if (!n) return false;
        const seen = c.sight(32)?.id === e.id;
        if (seen !== c.inv) {
          c.halt(n);
          c.fx(n, 'slowness', 1, 10);
          c.fx(n, 'weakness', 1, 6);
        } else {
          c.unfx(n, 'slowness');
          if (!c.inv) c.fx(n, 'speed', 1, 2);
        }
        return true;
      });
      return undefined;
    },
  ],
  [
    'GIF',
    'Desejo Mimético',
    'Desiderium Mimeticum',
    'Por 30 s, o inimigo que você ferir passa a ser cobiçado: todos os outros, a até 14 blocos, largam o que faziam e vão contra ele.',
    'Deseja-se o que o outro deseja: basta mostrar que se quer alguém.',
    'Quem o ferir passa a ser o cobiçado.',
    17,
    30,
    (c) => {
      let idol = '';
      c.when(c.inv ? 'hurt' : 'strike', 30, (ev) => {
        const { e } = ev;
        if (!e?.isHostile || e.id === idol) return;
        idol = e.id;
        c.title(e, '§e★', 6);
        for (const f of c.foes(14, e.location)) if (f.id !== e.id) c.provoke(f, e);
      });
    },
  ],
  [
    'GIG',
    'Patinhos em Fila',
    'Pulli in Ordine',
    'Por 2 min, os filhotes a até 14 blocos tomam você por mãe e o seguem em fila, um atrás do outro, sem sofrer dano de queda.',
    'O filhote quer aquilo que vê primeiro, e vai igual ao da frente.',
    'São os adultos que fazem fila.',
    7,
    40,
    (c) => {
      const line = [
        ...c.beasts(14),
        ...c
          .folk(14)
          .slice(1)
          .filter((f) => f.isTamed),
      ]
        .filter((e) => (e.isBaby === true) !== c.inv)
        .slice(0, 12);
      if (line.length === 0) return c.fail(c.inv ? 'Não há adultos.' : 'Não há filhotes.');
      c.every(1, 120, () => {
        let front = c.at;
        for (const e of line) {
          const n = c.now(e);
          if (!n) continue;
          if (dist(n.location, front) > 1.8) c.pull(n, front, 0.5, 0.18);
          c.fx(n, 'slow_falling', 2);
          front = n.location;
        }
      });
      return undefined;
    },
  ],
  [
    'GIH',
    'Simbiose',
    'Symbiosis',
    'Por 90 s, toda cura que você receber faz crescer um estágio das plantas a até 6 blocos, até dez vezes.',
    'A planta e o homem respiram um para o outro.',
    'Por 3 min, é o crescer delas que o cura: cada estágio que uma plantação a até 6 blocos daqui ganhar, por si ou por adubo, cura 1 de você.',
    12,
    60,
    (c) => {
      let n = 0;
      if (c.inv) {
        const field = c.find('crop', 6, c.at, 40);
        if (field.length === 0) return c.fail('Não há plantação por perto.');
        const before = field.map((p) => c.growth(p));
        return c.every(3, 60, () => {
          let grown = 0;
          field.forEach((p, i) => {
            const now = c.growth(p);
            grown += Math.max(0, now - (before[i] ?? 0));
            before[i] = now;
          });
          if (grown > 0) c.heal(c.me, grown);
        });
      }
      let last = c.hp;
      c.every(1, 90, () => {
        const healed = c.hp > last;
        last = c.hp;
        if (!healed) return true;
        n += 1;
        for (const p of c.find('crop', 6, c.at, 40)) c.ripen(p, 1);
        c.circle('leaf', c.at, 3);
        return n < 10;
      });
    },
  ],
  [
    'GII',
    'Trocar Dois Blocos',
    'Lapides Permutare',
    'Por 90 s, bata num bloco e depois noutro, de pedra, terra, areia ou madeira: os dois trocam de lugar.',
    'Dois corpos iguais em dignidade podem ocupar um o lugar do outro.',
    'O segundo bloco vira igual ao primeiro, à custa da sua mochila, e o antigo lhe é devolvido.',
    9,
    30,
    (c) => {
      let first: { at: Vec; type: string } | null = null;
      const plain = (p: Vec): boolean =>
        (['stone', 'soil', 'sand', 'log', 'wool', 'glass'] as const).some((g) => c.is(p, g)) ||
        /planks|brick/.test(c.type(p));
      c.when('tap', 90, (ev) => {
        if (!plain(ev.at)) return;
        const kind = c.type(ev.at);
        const old = first;
        if (!old || dist(old.at, ev.at) < 0.5) {
          first = { at: cell(ev.at), type: kind };
          return c.spark('star', up(ev.at));
        }
        first = null;
        if (old.type === kind) return;
        if (c.inv) {
          if (!c.take(old.type)) return c.say('Falta o bloco na mochila.');
          c.turn(ev.at, bare(old.type));
          return c.give(kind);
        }
        if (c.turn(ev.at, bare(old.type))) c.turn(old.at, bare(kind));
      });
    },
  ],
  [
    'GIK',
    'Escambo com o Baú',
    'Permutatio',
    'Troca com o baú mirado ou mais próximo, a até 6 blocos: até 16 do que você segura por outro tanto do que nele houver mais. Um por um.',
    'Tanto por tanto: a vontade de cada lado fica igual.',
    'Entrega ao baú um de cada coisa que ele já tem e você carrega, e nada pede.',
    7,
    6,
    (c) => {
      const box = c.is(c.spot, 'chest') ? c.spot : c.find('chest', 6, c.at, 1)[0];
      if (!box) return c.fail('Nenhum baú por perto.');
      const goods = [...c.inside(box)].sort((a, b) => b.amount - a.amount);
      if (c.inv) {
        let n = 0;
        for (const kind of new Set(goods.map((g) => g.typeId)))
          if (c.count(kind) > 0) n += c.stash(box, kind, 1);
        return n > 0 ? undefined : c.fail('Vocês não têm nada em comum.');
      }
      const held = c.hand;
      const theirs = goods.find((g) => g.typeId !== held?.typeId);
      if (!held || !theirs) return c.fail('Falta o que trocar.');
      const n = Math.min(16, held.amount, theirs.amount);
      const got = c.fetch(box, theirs.typeId, n);
      if (got === 0) return c.fail('A troca não se fez.');
      c.stash(box, held.typeId, got);
      return c.say(`${got} ${bare(held.typeId)} por ${got} ${bare(theirs.typeId)}.`);
    },
  ],

  // ── GK·: will in the Least ────────────────────────────────────────────────
  [
    'GKB',
    'Oferta',
    'Oblatio',
    'Oferece uma peça do que você segura, e a oferta sobe: pepita de ferro 3 de mana, barra de ferro 12, ouro 25, esmeralda 40, diamante 80. Outras coisas não valem.',
    'Larga-se um pouco do que se quer, por amor de quem se quer mais.',
    'Oferece mantimento: um pão, uma maçã ou um trigo cura 5 de cada aliado a até 10 blocos.',
    2,
    8,
    (c) => {
      const worth: Record<string, number> = {
        iron_nugget: 3,
        gold_nugget: 5,
        copper_ingot: 6,
        iron_ingot: 12,
        lapis_lazuli: 10,
        gold_ingot: 25,
        emerald: 40,
        diamond: 80,
      };
      const kind = bare(c.hand?.typeId ?? '');
      if (c.inv) {
        if (!['bread', 'apple', 'wheat'].includes(kind) || c.folk(10).length < 2) {
          return c.fail('Segure pão, maçã ou trigo, e tenha a quem dar.');
        }
        if (!c.take(kind)) return c.fail('A oferta não foi aceita.');
        for (const f of c.folk(10).slice(1)) c.heal(f, 5);
        return;
      }
      const gain = worth[kind];
      if (!gain || !c.take(kind)) return c.fail('Segure um metal ou uma gema.');
      c.addMana(gain);
      c.spark('star', up(c.at, 2.5));
      return undefined;
    },
  ],
  [
    'GKC',
    'Aquiles e a Tartaruga',
    'Achilles et Testudo',
    'Por 15 s, nenhum inimigo a até 10 blocos consegue alcançá-lo: a cada meio segundo, perde metade do que avançou, e sempre falta um pouco.',
    'Dividindo sempre o menor em dois, o caminho não acaba: Zenão ficaria contente.',
    'Você é que sempre alcança: a cada meio segundo a distância até o inimigo mirado cai pela metade.',
    15,
    24,
    (c) => {
      if (c.inv) {
        const e = c.foe(24);
        if (!e) return c.fail('Mire a tartaruga.');
        c.fx(c.me, 'slow_falling', 5);
        return c.every(0.5, 8, () => {
          const n = c.now(e);
          if (!n || dist(n.location, c.at) < 2) return false;
          c.move(c.me, c.ground(mid(c.at, n.location), 3));
          return true;
        });
      }
      const near = new Map<string, number>();
      c.every(0.5, 30, () => {
        for (const e of c.foes(10)) {
          const d = dist(e.location, c.at);
          const before = near.get(e.id) ?? d;
          if (d < before) {
            const back = mid(c.at, e.location, (d + (before - d) / 2) / Math.max(0.5, d));
            c.push(e, c.at, 0.25 + (before - d) / 2, 0.08);
            if (d < 2.5) c.move(e, c.ground(mid(c.at, back, 1.6), 2));
          }
          near.set(e.id, Math.min(before, Math.max(2.5, d)));
        }
      });
      return undefined;
    },
  ],
  [
    'GKD',
    'Estrela no Fim do Fio',
    'Stella in Filo',
    'Prende uma estrelinha no ponto mirado, a até 24 blocos, por 60 s: cada vez que você agachar, um fio o puxa para ela. Quatro vezes.',
    'A menor das estrelas basta para dar direção.',
    'O fio puxa para ela o que você estiver olhando.',
    12,
    20,
    (c) => {
      const p = c.gaze(24);
      const star = p ? up(p, 1) : null;
      if (!star) return c.fail('A estrela não tem onde se prender.');
      c.every(2, 30, () => c.circle('star', star, 0.4));
      c.when(
        'sneak',
        60,
        () => {
          const e = c.inv ? c.sight(24) : c.me;
          if (!e) return;
          c.beam('star', e.location, star);
          c.pull(e, star, Math.min(2.4, 0.6 + dist(e.location, star) / 8), 0.4);
          c.fx(e, 'slow_falling', 3);
        },
        4,
      );
      return undefined;
    },
  ],
  [
    'GKE',
    'Contar Sementes',
    'Semina Numerare',
    'Derrama no ponto mirado quatro sementes de trigo da mochila: os inimigos a até 4 blocos param por 8 s, sem poder deixar de contá-las.',
    'Diz a tradição que o mal não resiste a contar grãos: a menor mania o segura.',
    'As sementes chamam as galinhas e outros animais pequenos a até 14 blocos, que comem e se curam.',
    7,
    14,
    (c) => {
      const spill = c.top;
      const guests = c.inv
        ? c.beasts(14, spill).filter((e) => (e.health?.max ?? 0) <= 10)
        : c.foes(4, spill);
      if (guests.length === 0) return c.fail('Ninguém para contar.');
      if (!c.take('wheat_seeds', 4)) return c.fail('Faltam sementes de trigo.');
      c.circle('crit', spill, 1);
      for (const e of guests) {
        if (c.inv) {
          c.pull(e, spill, 1);
          c.heal(e, 10);
          continue;
        }
        c.halt(e);
        c.face(e, spill);
        c.fx(e, 'slowness', 8, 9);
        c.fx(e, 'weakness', 8, 6);
      }
      return undefined;
    },
  ],
  [
    'GKF',
    'Capricho',
    'Libido Levis',
    'Realiza um capricho pequeno, ao acaso: dois biscoitos, um pulinho, uma flor aos seus pés, 6 de mana, uma nota de música ou 3 de experiência.',
    'A fantasia quer pouco e quer agora.',
    'O capricho cai sobre o inimigo mirado: um tropeço, um soluço, um susto ou um cisco no olho.',
    3,
    4,
    (c) => {
      const roll = Math.floor(Math.random() * (c.inv ? 4 : 6));
      if (c.inv) {
        const e = c.foe();
        if (!e) return c.fail('Falta a vítima.');
        if (roll === 0) c.fling(e, c.look, 0.6, 0.2);
        else if (roll === 1) c.fling(e, STILL, 0, 0.45);
        else if (roll === 2) c.push(e, c.at, 1);
        else c.fx(e, 'blindness', 2);
        return;
      }
      const flowers = ['poppy', 'dandelion', 'cornflower', 'oxeye_daisy'];
      const bed = c.ground(c.ahead(1), 1);
      if (roll === 0) c.give('cookie', 2);
      else if (roll === 1) c.fling(c.me, STILL, 0, 0.6);
      else if (roll === 2 && bed && c.is(up(bed, -1), 'soil')) {
        c.turn(bed, flowers[Math.floor(Math.random() * 4)] ?? 'poppy');
      } else if (roll === 3) c.addMana(6);
      else if (roll === 4) c.sound('note.flute', 0.6 + Math.random());
      else c.xp(3);
      return undefined;
    },
  ],
  [
    'GKG',
    'Ronrom',
    'Murmur Felis',
    'Por 60 s, enquanto você ficar parado, cada bichinho manso (até 10 de vida máxima) a até 5 blocos ronrona e cura 1 de você a cada 4 s, até quatro deles.',
    'O contentamento do menor dos animais acalma o dono.',
    'O ronrom adormece: em vez de vida, 4 de mana.',
    8,
    50,
    (c) => {
      const small = (): Being[] =>
        [...c.beasts(5), ...c.folk(5).slice(1)]
          .filter((e) => (e.health?.max ?? 99) <= 10)
          .slice(0, 4);
      if (small().length === 0) return c.fail('Falta um bichinho por perto.');
      let last = c.at;
      c.every(4, 15, () => {
        const still = dist(c.at, last) < 0.6;
        last = c.at;
        if (!still) return;
        const n = small();
        for (const e of n) c.spark('note', up(e.location));
        if (c.inv) c.addMana(n.length * 4);
        else c.heal(c.me, n.length);
      });
      return undefined;
    },
  ],
  [
    'GKH',
    'Trevo de Quatro Folhas',
    'Trifolium Quadrifolium',
    'Num campo de mato, a até 9 blocos, um trevo raro brilha por 40 s: arranque-o com a mão e ganhe 12 de experiência, Regeneração e Salto por 20 s.',
    'O menor desejo escondido no meio de mil iguais.',
    'O trevo é para um animal: o mais próximo dele o come, fica são e vem até você.',
    6,
    20,
    (c) => {
      const field = c.find('plant', 9, c.at, 60);
      if (field.length < 4) return c.fail('Falta um campo de mato.');
      const clover = field[Math.floor(Math.random() * field.length)];
      if (!clover) return;
      c.say('Há um trevo por aqui.');
      if (c.inv) {
        const e = c.beasts(20, clover)[0];
        if (!e || !c.wipe(clover)) return c.fail('Nenhum animal por perto.');
        c.move(e, c.ground(clover, 1));
        c.heal(e, 40);
        return c.after(2, () => c.pull(e, c.at, 1.2));
      }
      c.every(1, 40, () => c.spark('leaf', up(clover, 0.5)));
      c.when('mine', 40, (ev) => {
        if (dist(cell(ev.at), cell(clover)) > 0.5) return;
        c.xp(12);
        c.fx(c.me, 'regeneration', 20);
        c.fx(c.me, 'jump_boost', 20, 2);
        c.say('Quatro folhas!');
        c.end();
      });
      return undefined;
    },
  ],
  [
    'GKI',
    'Balde Cheio',
    'Situla Plena',
    'Enche de água um balde vazio da mochila com a poça mais próxima, a até 10 blocos, sem ir até ela.',
    'Um gole do elemento, só o que cabe na mão.',
    'Enche de lava, e tira do lugar o bloco de lava que usou.',
    5,
    3,
    (c) => {
      const p = c.find(c.inv ? ['minecraft:lava'] : 'water', 10, c.at, 1)[0];
      if (!p) return c.fail(c.inv ? 'Nenhuma lava por perto.' : 'Nenhuma água por perto.');
      if (!c.take('bucket')) return c.fail('Falta um balde vazio.');
      c.beam(c.inv ? 'flame' : 'drop', p, c.at);
      if (c.inv) c.wipe(p);
      return c.give(c.inv ? 'lava_bucket' : 'water_bucket');
    },
  ],
  [
    'GKK',
    'Um de Cada',
    'Singula Singulis',
    'De todos os baús a até 10 blocos, traz uma só peça de cada coisa que você não carrega.',
    'O colecionador quer pouco, mas quer de tudo.',
    'Guarda o excesso: do que há em algum baú próximo, fica com você uma peça de cada, e o resto vai para lá.',
    9,
    12,
    (c) => {
      const boxes = c.find('chest', 10, c.at, 12);
      let n = 0;
      const seen = new Set<string>();
      for (const b of boxes) {
        for (const { typeId } of c.inside(b)) {
          if (seen.has(typeId)) continue;
          const have = c.count(typeId);
          if (!c.inv && have === 0) n += c.fetch(b, typeId, 1);
          else if (c.inv && have > 1) n += c.stash(b, typeId, have - 1);
          else continue;
          seen.add(typeId);
        }
      }
      return n > 0 ? c.say(`${n} peça(s).`) : c.fail('Nada a mover.');
    },
  ],
];
