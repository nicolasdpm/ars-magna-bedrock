import {
  type Being,
  bare,
  cell,
  dist,
  mid,
  mirror,
  plus,
  ring,
  type SpellScript,
  share,
  square,
  up,
  type Vec,
} from '../domain/arcana.js';

const STILL: Vec = { x: 0, y: 0, z: 0 };

function towards(from: Vec, to: Vec, speed: number): Vec {
  const d = Math.max(0.5, dist(from, to));
  return {
    x: ((to.x - from.x) / d) * speed,
    y: ((to.y - from.y) / d) * speed + d * 0.01,
    z: ((to.z - from.z) / d) * speed,
  };
}

/**
 * Abacus 4, Potestas (E··): the blow, the fire, the breaking of stone.
 * Middle letter: by which logic. Last letter: to whom or with what.
 */
export const ABACUS_4: readonly SpellScript[] = [
  // ── EB·: power with discernment ───────────────────────────────────────────
  [
    'EBB',
    'Justo Juízo',
    'Iustum Iudicium',
    'Por 60 s, anota cada golpe que um inimigo der em você ou nos seus. Ao agachar, cada culpado sofre 4 por golpe dado; o inocente, nada.',
    'O poder de Deus distingue: a cada um segundo as suas obras.',
    'Ao agachar, cada golpe anotado vira cura de 2 para todos os seus, a até 10 blocos, e os culpados ficam sem força por 8 s.',
    16,
    50,
    (c) => {
      const guilt = new Map<string, { e: Being; n: number }>();
      const note = (by: Being | null): void => {
        if (by?.isHostile) guilt.set(by.id, { e: by, n: (guilt.get(by.id)?.n ?? 0) + 1 });
      };
      c.when('hurt', 60, (ev) => note(ev.e));
      c.when('wound', 60, (ev) => {
        if (!ev.e?.isHostile) note(ev.by);
      });
      c.when('sneak', 60, () => {
        if (guilt.size === 0) return;
        let sum = 0;
        for (const { e, n } of guilt.values()) {
          sum += n;
          if (c.inv) c.fx(e, 'weakness', 8, 4);
          else c.hurt(c.now(e), Math.min(32, n * 4));
        }
        if (c.inv) for (const f of c.folk(10)) c.heal(f, Math.min(20, sum * 2));
        c.end();
      });
    },
  ],
  [
    'EBC',
    'Desafio ao Capitão',
    'Provocatio Ducis',
    'O inimigo de maior vida a até 16 blocos é desafiado: por 20 s, só ele pode ferir você, e seus golpes nele valem metade a mais; nos outros, nada.',
    'Miguel não combate a multidão: procura o chefe dela.',
    'O capitão é que fica de fora: por 20 s ele não o fere, e seus golpes nos outros valem metade a mais.',
    16,
    30,
    (c) => {
      const all = c.foes(16);
      if (all.length === 0) return c.fail('Não há capitão a desafiar.');
      const chief = all.reduce((a, b) => ((b.health?.max ?? 0) > (a.health?.max ?? 0) ? b : a));
      c.provoke(chief, c.me);
      c.circle('flame', chief.location, 1.5);
      const inDuel = (e: Being | null): boolean => (e?.id === chief.id) !== c.inv;
      c.when('hurt', 20, (ev) => {
        if (ev.e && !inDuel(ev.e)) ev.stop();
      });
      c.when('strike', 20, (ev) => {
        ev.n *= inDuel(ev.e) ? 1.5 : c.inv ? 1 : 0;
      });
    },
  ],
  [
    'EBD',
    'O Raio Procura o Alto',
    'Fulmen Alta Petit',
    'Um raio cai sobre o inimigo que estiver no lugar mais alto, a até 24 blocos: 6 de dano, e mais 1 por bloco que ele estiver acima do mais baixo, até 20.',
    'O céu distingue o que se eleva: é na torre que o raio cai.',
    'O raio procura o mais fundo: cai sobre o inimigo que estiver mais baixo.',
    18,
    12,
    (c) => {
      const all = c.foes(24).sort((a, b) => a.location.y - b.location.y);
      const low = all[0];
      const high = all.at(-1);
      if (!low || !high) return c.fail('O raio não acha onde cair.');
      const e = c.inv ? low : high;
      c.bolt(e.location);
      c.hurt(e, Math.min(20, 6 + high.location.y - low.location.y), 'lightning');
    },
  ],
  [
    'EBE',
    'Cabeça, Braço, Perna',
    'Caput, Brachium, Crus',
    'Por 40 s, sua postura escolhe onde bater: no ar, na cabeça (soma 5 e cega 3 s); de pé, no braço (enfraquece 5 s); agachado, na perna (trava 5 s).',
    'O corpo do homem tem partes distintas, e a força sabe qual procura.',
    'A postura escolhe a guarda: agachado, você sofre metade; no ar, nenhum projétil o acerta.',
    14,
    36,
    (c) => {
      const airborne = (): boolean => c.me.onGround === false;
      if (c.inv) {
        return c.when('hurt', 40, (ev) => {
          if (c.sneak) ev.n /= 2;
          else if (airborne() && ev.kind === 'projectile') ev.stop();
        });
      }
      c.when('strike', 40, (ev) => {
        if (airborne()) {
          ev.n += 5;
          c.fx(ev.e, 'blindness', 3);
        } else c.fx(ev.e, c.sneak ? 'slowness' : 'weakness', 5, c.sneak ? 4 : 3);
      });
    },
  ],
  [
    'EBF',
    'Finta',
    'Ictus Simulatus',
    'Por 40 s, seus golpes vão aos pares: o primeiro é fingido e não fere, o segundo vale duas vezes e meia.',
    'A imaginação do outro se defende da imagem, e o golpe verdadeiro entra pelo outro lado.',
    'Fingir a ferida: depois de cada golpe que você sofre, o próximo que lhe derem em 5 s não acerta.',
    12,
    36,
    (c) => {
      let feint = true;
      if (c.inv) {
        let down = false;
        return c.when('hurt', 40, (ev) => {
          if (down) {
            down = false;
            return ev.stop();
          }
          down = true;
          c.after(5, () => {
            down = false;
          });
        });
      }
      c.when('strike', 40, (ev) => {
        ev.n *= feint ? 0 : 2.5;
        feint = !feint;
      });
    },
  ],
  [
    'EBG',
    'A Cada Bicho, sua Arma',
    'Suum Cuique Telum',
    'Por 60 s, a arma certa soma 7: espada no zumbi, machado ou picareta no esqueleto, enxada ou tocha na aranha, flecha no creeper; nos demais, a pá.',
    'O sentido distingue a carne, o osso, a casca e o pó, e bate em cada um como convém.',
    'A arma errada atordoa: não soma dano, mas trava o inimigo por 2 s.',
    13,
    50,
    (c) => {
      const right = (e: Being | null, thrown: boolean): boolean => {
        const tool = c.hand?.typeId ?? '';
        const kind = e?.typeId ?? '';
        if (/creeper/.test(kind)) return thrown;
        if (/zombie|husk|drowned|pig|villager|vindic|pillag|witch/.test(kind)) {
          return tool.includes('sword');
        }
        if (/skeleton|stray|bogged|golem/.test(kind)) return /_axe|pickaxe/.test(tool);
        if (/spider|silverfish|endermite/.test(kind)) return /_hoe|torch/.test(tool);
        return tool.includes('shovel');
      };
      c.when('strike', 60, (ev) => {
        const good = right(ev.e, ev.kind === 'projectile');
        if (good && !c.inv) {
          ev.n += 7;
          c.spark('crit', up(ev.e?.location ?? c.at));
        } else if (!good && c.inv) c.fx(ev.e, 'slowness', 2, 8);
      });
      c.when('shot', 60, (ev) => {
        if (ev.e?.typeId.includes('creeper') && !c.inv) c.hurt(ev.e, 7);
      });
    },
  ],
  [
    'EBH',
    'Golpe de Foice',
    'Falcis Ictus',
    'Por 30 s, cada gesto seu ceifa num leque de 4 blocos: o mato cai, a plantação madura é colhida, a verde fica de pé.',
    'O braço corre livre porque a lâmina distingue o maduro do verde.',
    'Por 30 s, cada gesto derruba, do alto para baixo, um tronco da árvore mirada e o traz a você.',
    10,
    26,
    (c) =>
      c.when('swing', 30, () => {
        if (c.inv) {
          const p = c.gaze(14);
          const logs = p ? c.find('log', 5, p, 40) : [];
          if (logs.length === 0) return;
          const top = logs.reduce((a, b) => (b.y > a.y ? b : a));
          const kind = bare(c.type(top));
          if (c.wipe(top)) c.give(kind);
          return;
        }
        for (let d = 1; d <= 4; d += 1) {
          for (const p of ring(c.ahead(d), d / 2, 5)) {
            for (const q of [p, up(p, -1)]) if (!c.reap(q) && c.is(q, 'plant')) c.wipe(q);
          }
        }
      }),
  ],
  [
    'EBI',
    'Pederneira',
    'Pyrites',
    'Por 40 s, bater com ferro na pedra solta faíscas: cada toque num bloco de pedra lança fogo nos inimigos a até 7 blocos à sua frente, 3 de dano.',
    'O fogo se esconde na pedra, e só o golpe certo o separa dela.',
    'Bater na água levanta uma onda: cada toque junto dela empurra os inimigos à frente e apaga quem queima.',
    12,
    34,
    (c) =>
      c.when('tap', 40, (ev) => {
        const wet = c.inv && c.find('water', 2, ev.at, 1).length > 0;
        const struck =
          !c.inv && c.is(ev.at, 'stone') && /iron|flint|steel/.test(c.hand?.typeId ?? '');
        if (!wet && !struck) return;
        c.beam(wet ? 'drop' : 'flame', c.at, c.ahead(6));
        for (const e of c.foes(4, c.ahead(4))) {
          if (wet) c.push(e, c.at, 1.2);
          else {
            c.hurt(e, 3, 'fire');
            c.burn(e, 3);
          }
        }
        if (wet) for (const f of c.folk(4)) c.douse(f);
      }),
  ],
  [
    'EBK',
    'Toda Ferramenta é Arma',
    'Omne Instrumentum Telum',
    'Por 45 s, cada ferramenta fere a seu modo: o machado racha (enfraquece), a picareta fura (soma 5), a pá ergue, a enxada puxa, a espada varre os vizinhos.',
    'Cada instrumento tem um poder próprio, distinto dos outros.',
    'Por 45 s, toda arma é ferramenta: com a espada na mão, quebrar uma folha, teia ou lã leva todas a 2 blocos.',
    14,
    40,
    (c) => {
      if (c.inv) {
        return c.when('mine', 45, (ev) => {
          if (!c.hand?.typeId.includes('sword')) return;
          for (const g of ['leaf', 'web', 'wool'] as const) {
            for (const p of c.find(g, 2, ev.at, 24)) if (c.type(p) === ev.type) c.dig(p);
          }
        });
      }
      c.when('strike', 45, (ev) => {
        const tool = /pickaxe|axe|shovel|hoe|sword/.exec(c.hand?.typeId ?? '')?.[0];
        if (tool === 'axe') c.fx(ev.e, 'weakness', 5, 3);
        else if (tool === 'pickaxe') ev.n += 5;
        else if (tool === 'shovel') c.fling(ev.e, STILL, 0, 0.9);
        else if (tool === 'hoe') c.pull(ev.e, c.at, 0.9);
        else if (tool === 'sword') {
          for (const e of c.foes(3, ev.at)) if (e.id !== ev.e?.id) c.hurt(e, ev.n / 2);
        }
      });
    },
  ],

  // ── EC·: power in Concordance ─────────────────────────────────────────────
  [
    'ECB',
    'As Mãos de Moisés',
    'Manus Moysi',
    'Por 60 s, enquanto você mantiver os olhos no alto, os aliados a até 16 blocos têm Força e os inimigos fraquejam. Baixar os olhos interrompe.',
    'Quando Moisés erguia as mãos, Israel vencia: a oração de um e o braço de muitos são uma só força.',
    'Enquanto olhar para o chão, em humildade, são os aliados que resistem e você que se cura.',
    14,
    50,
    (c) =>
      c.every(1, 60, () => {
        const raised = c.inv ? c.look.y < -0.6 : c.look.y > 0.6;
        if (!raised) return;
        for (const f of c.folk(16).slice(1)) c.fx(f, c.inv ? 'resistance' : 'strength', 2, 2);
        if (c.inv) c.heal(c.me, 0.5);
        else for (const e of c.foes(16)) c.fx(e, 'weakness', 2, 2);
      }),
  ],
  [
    'ECC',
    'Convergência',
    'Convergentia',
    'Oito setas de luz nascem em roda, a 6 blocos do inimigo mirado, e chegam a ele todas juntas.',
    'Muitos mensageiros, vindos de todos os lados, concordam num só ponto.',
    'As oito setas partem de você, para os oito lados.',
    17,
    10,
    (c) => {
      const e = c.foe(24);
      if (!c.inv && !e) return c.fail('Mire para onde convergir.');
      const centre = up(c.inv || !e ? c.at : e.location, 1.2);
      for (const p of ring(centre, c.inv ? 1.5 : 6, 8)) {
        if (c.inv) c.shoot('arrow', p, towards(centre, p, 2));
        else if (c.free(p)) c.shoot('arrow', p, towards(p, centre, 2.2));
      }
      c.circle('star', centre, 6);
    },
  ],
  [
    'ECD',
    'Arco Voltaico',
    'Arcus Voltaicus',
    'Conjure duas vezes para marcar dois pontos, a até 16 blocos um do outro: por 25 s corre entre eles uma linha de relâmpago que fere 8 quem a cruzar.',
    'Dois polos que concordam, e o céu inteiro passa entre eles.',
    'A linha dá em vez de tirar: quem dos seus a cruzar ganha Velocidade e Pressa por 10 s.',
    12,
    2,
    (c) => {
      const post = c.prior?.post as Vec | undefined;
      const here = c.top;
      if (!post) {
        c.bag.post = here;
        c.say('Primeiro polo.');
        return c.every(2, 20, () => c.spark('star', up(here)));
      }
      const span = dist(post, here);
      if (span > 16) return c.fail('Os polos estão longe demais.');
      const crossed = (e: Being): boolean =>
        dist(post, e.location) + dist(e.location, here) - span < 0.5;
      c.every(0.5, 50, (beat) => {
        if (beat % 4 === 0) c.beam('star', post, here);
        const centre = mid(post, here);
        for (const e of (c.inv ? c.folk(9, centre) : c.foes(9, centre)).filter(crossed)) {
          if (c.inv) {
            c.fx(e, 'speed', 10, 2);
            c.fx(e, 'haste', 10, 2);
          } else {
            c.hurt(e, 8, 'lightning');
            c.push(e, mid(post, here), 0.8);
          }
        }
      });
    },
  ],
  [
    'ECE',
    'Carga!',
    'Impetum Facite!',
    'Você e os aliados a até 8 blocos arrancam juntos para a frente; onde chegarem, cada inimigo sofre 4 por participante, até 20.',
    'A força dos homens se soma quando correm na mesma direção.',
    'Retirada em ordem: todos recuam juntos, e os inimigos a até 8 blocos perdem o passo por 6 s.',
    15,
    18,
    (c) => {
      const band = c.folk(8);
      const way = { x: c.look.x, y: 0, z: c.look.z };
      for (const f of band) c.fling(f, way, c.inv ? -1.6 : 1.8, 0.25);
      if (c.inv) for (const e of c.foes(8)) c.fx(e, 'slowness', 6, 4);
      else
        c.after(1, () => {
          for (const e of c.foes(4, c.ahead(1))) {
            c.hurt(e, Math.min(20, band.length * 4));
            c.push(e, c.at, 1);
          }
        });
    },
  ],
  [
    'ECF',
    'Cinco Marcas',
    'Quinque Notae',
    'Por 40 s, cada ferida que o inimigo mirado receber, sua ou de outro, deixa uma marca. Na quinta, as marcas estouram: 18.',
    'Muitas mãos, um só pensamento: a força se acumula onde todos concordam em bater.',
    'As marcas ficam em você: na quinta ferida sofrida, o estouro sai para fora e fere 9 a até 5 blocos.',
    14,
    30,
    (c) => {
      let marks = 0;
      const e = c.foe();
      if (!c.inv && !e) return c.fail('Mire a quem marcar.');
      const add = (): void => {
        marks += 1;
        if (marks < 5) return;
        marks = 0;
        c.sound('random.explode', 1.5);
        if (!c.inv) return void c.hurt(c.now(e), 18);
        c.circle('crit', c.at, 5);
        for (const f of c.foes(5)) c.hurt(f, 9);
      };
      if (c.inv) return c.when('hurt', 40, add);
      c.when('strike', 40, (ev) => ev.e?.id === e?.id && add());
      c.when('wound', 40, (ev) => ev.e?.id === e?.id && add());
    },
  ],
  [
    'ECG',
    'Mordida que Segue',
    'Morsus Sequens',
    'Por 30 s, a cada golpe seu, o animal domado mais próximo salta sobre o mesmo inimigo e morde 4.',
    'O cão e o dono concordam na presa.',
    'Por 60 s, quando um animal seu for ferido, você aparece ao lado dele e quem o feriu é lançado longe.',
    13,
    26,
    (c) => {
      if (c.inv) {
        return c.when('wound', 60, (ev) => {
          if (!ev.e?.isTamed || !ev.by?.isHostile) return;
          c.move(c.me, c.ground(plus(ev.e.location, 1, 0, 0), 2));
          c.push(ev.by, ev.e.location, 1.8, 0.4);
        });
      }
      c.when('strike', 30, (ev) => {
        const pet = c.folk(16).find((f) => f.isTamed);
        if (!pet || !ev.e?.isHostile) return;
        c.pull(pet, ev.at, 1.2, 0.3);
        const prey = ev.e;
        c.after(0.5, () => c.hurt(c.now(prey), 4));
      });
    },
  ],
  [
    'ECH',
    'Tronco Rolante',
    'Truncus Volubilis',
    'Gasta um tronco da sua mochila e o faz rolar pelo chão, 12 blocos adiante: derruba quem encontrar, com 8 de dano, e para na primeira parede.',
    'O peso da árvore e a ladeira se entendem.',
    'O tronco vem do fim do caminho até você, trazendo na frente quem encontrar, e volta para a mochila.',
    11,
    8,
    (c) => {
      const wood = ['oak', 'spruce', 'birch', 'jungle', 'acacia', 'dark_oak'].find(
        (w) => c.count(`minecraft:${w}_log`) > 0,
      );
      if (!wood || !c.take(`${wood}_log`)) return c.fail('Falta um tronco na mochila.');
      const lane = Array.from({ length: 12 }, (_, i) => c.ahead(i + 1));
      if (c.inv) lane.reverse();
      const home = c.at;
      c.every(0.5, 6, (beat) => {
        for (const p of lane.slice(beat * 2, beat * 2 + 2)) {
          const g = c.ground(p, 1);
          if (!g) return false;
          c.temp(g, `${wood}_log`, 0.6);
          for (const e of c.foes(1.8, g)) {
            c.hurt(e, 8);
            if (c.inv) c.pull(e, home, 1);
            else c.push(e, home, 0.9);
          }
        }
        return true;
      });
      if (c.inv) c.after(3.5, () => c.give(`${wood}_log`));
    },
  ],
  [
    'ECI',
    'Vapor',
    'Vapor',
    'Fogo e água juntos: todo inimigo molhado (na água, na chuva ou junto dela) a até 10 blocos se escalda em 11; o seco só arde por 3 s.',
    'O fogo não apaga a água nem a água o fogo: concordam em vapor.',
    'O vapor vira névoa: quem estiver molhado perde a vista por 10 s.',
    16,
    12,
    (c) => {
      const all = c.foes(10);
      if (all.length === 0) return c.fail('Ninguém para escaldar.');
      for (const e of all) {
        const rained = c.sky !== 'Clear' && c.skylight(e.location) > 14;
        const wet = e.inWater === true || rained || c.find('water', 1, e.location, 1).length > 0;
        if (wet) c.spark('smoke', up(e.location));
        if (wet && c.inv) c.fx(e, 'blindness', 10);
        else if (wet) c.hurt(e, 11, 'fire');
        else if (!c.inv) c.burn(e, 3);
      }
    },
  ],
  [
    'ECK',
    'Cantaria',
    'Lapidum Caesura',
    'Corta da parede mirada um painel de 3 por 3 e entrega os blocos inteiros, sem virar pedregulho.',
    'O malho e o cinzel, de acordo, tiram a pedra sem a quebrar.',
    'Assenta um painel de 3 por 3 sobre a face mirada, com a pedra que você carrega.',
    14,
    8,
    (c) => {
      const flat = Math.abs(c.look.y) > 0.7;
      const alongX = Math.abs(c.look.z) >= Math.abs(c.look.x);
      const face = (base: Vec): Vec[] =>
        [-1, 0, 1].flatMap((a) =>
          [-1, 0, 1].map((b) =>
            flat ? plus(base, a, 0, b) : alongX ? plus(base, a, b, 0) : plus(base, 0, b, a),
          ),
        );
      let n = 0;
      if (c.inv) {
        const stuff = ['stone', 'stone_bricks', 'cobblestone', 'deepslate'].find(
          (s) => c.count(`minecraft:${s}`) > 0,
        );
        if (!stuff) return c.fail('Falta pedra na mochila.');
        const back = flat
          ? up(c.spot)
          : plus(c.spot, alongX ? 0 : -Math.sign(c.look.x), 0, alongX ? -Math.sign(c.look.z) : 0);
        for (const p of face(back)) if (c.free(p) && c.take(stuff) && c.turn(p, stuff)) n += 1;
      } else {
        for (const p of face(c.spot)) {
          const kind = bare(c.type(p));
          if (!c.is(p, 'stone') || !c.wipe(p)) continue;
          c.give(kind);
          n += 1;
        }
        c.wear(n);
      }
      if (n === 0) c.fail(c.inv ? 'Não há onde assentar.' : 'Mire uma parede de pedra.');
    },
  ],

  // ── ED·: power by Contrariety ─────────────────────────────────────────────
  [
    'EDB',
    'Sem a Armadura de Saul',
    'Sine Armatura Saul',
    'Por 40 s, cada peça de armadura que lhe falta soma 3 aos seus golpes: 12 para quem combate sem nenhuma.',
    'Davi tirou a armadura do rei: não era nela que estava a força.',
    'Cada peça que você veste vale Resistência, uma por duas peças, mas pesa: você anda devagar.',
    12,
    36,
    (c) => {
      if (c.inv) {
        const worn = c.armor.length;
        if (worn < 2) return c.fail('Vista ao menos duas peças.');
        c.fx(c.me, 'resistance', 40, Math.floor(worn / 2));
        return c.fx(c.me, 'slowness', 40, 1);
      }
      c.when('strike', 40, (ev) => {
        ev.n += (4 - c.armor.length) * 3;
      });
    },
  ],
  [
    'EDC',
    'Contra o Movimento',
    'Contra Motum',
    'Observa por 1 s e contraria: quem vinha para você, a até 12 blocos, é lançado para trás com 7 de dano; quem fugia é puxado de volta.',
    'O anjo toma o vento de cada um e o vira ao avesso.',
    'Favorece o movimento: quem fugia vai mais longe, quem vinha chega de uma vez, tonto e sem força.',
    14,
    12,
    (c) => {
      const before = c.foes(12).map((e) => ({ e, d: dist(e.location, c.at) }));
      if (before.length === 0) return c.fail('Nada se move por aqui.');
      c.after(1, () => {
        for (const { e, d } of before) {
          const n = c.now(e);
          if (!n) continue;
          const coming = dist(n.location, c.at) <= d;
          if (c.inv) {
            if (coming) {
              c.pull(n, c.at, 1.5);
              c.fx(n, 'weakness', 5, 4);
            } else c.push(n, c.at, 1.5);
          } else if (coming) {
            c.hurt(n, 7);
            c.push(n, c.at, 1.6);
          } else c.pull(n, c.at, 1.6);
        }
      });
    },
  ],
  [
    'EDD',
    'Contra o Céu',
    'Contra Caelum',
    'Por 12 s cai o contrário do tempo que faz sobre os inimigos a até 12 blocos: granizo sob céu limpo (2 de dano e lentidão), brasa sob chuva, silêncio e fraqueza sob trovoada.',
    'O poder que não segue o céu mostra que não vem dele.',
    'Segue o céu: calor sob céu limpo, granizo sob chuva, raio sob trovoada.',
    18,
    22,
    (c) => {
      const kinds = { Clear: 'ice', Rain: 'fire', Thunder: 'hush' } as const;
      const agree = { Clear: 'fire', Rain: 'ice', Thunder: 'bolt' } as const;
      const fall = c.inv ? agree[c.sky] : kinds[c.sky];
      if (c.foes(12).length === 0) return c.fail('Não há sobre quem cair.');
      c.every(2, 6, (beat) => {
        const all = c.foes(12);
        for (const e of all) {
          if (fall === 'ice') {
            c.hurt(e, 2);
            c.fx(e, 'slowness', 3, 3);
          } else if (fall === 'fire') c.burn(e, 3);
          else if (fall === 'hush') c.fx(e, 'weakness', 3, 5);
        }
        const target = all[beat % Math.max(1, all.length)];
        if (fall === 'bolt' && target) c.hurt(target, 9, 'lightning');
        c.beam(
          fall === 'ice' ? 'snow' : 'flame',
          up(target?.location ?? c.at, 6),
          target?.location,
        );
      });
    },
  ],
  [
    'EDE',
    'A Força do Outro',
    'Vis Aliena',
    'Por 30 s, quem o golpear de perto é tomado pelo próprio impulso: você sofre metade, ele voa por cima do seu ombro e cai com o dano que quis dar.',
    'O homem mais fraco vence o mais forte quando não lhe resiste, mas o acompanha.',
    'Ao golpear, é você que usa o peso dele: cada golpe seu o deixa às suas costas, a 4 blocos.',
    14,
    30,
    (c) => {
      if (c.inv) {
        return c.when('strike', 30, (ev) => {
          const far = ev.e && mirror(ev.e.location, c.at);
          if (far) c.fling(ev.e, { x: far.x - c.at.x, y: 0, z: far.z - c.at.z }, 1.3, 0.4);
        });
      }
      c.when('hurt', 30, (ev) => {
        if (!ev.e || ev.kind !== 'entityAttack' || dist(ev.e.location, c.at) > 4) return;
        const force = ev.n;
        ev.n /= 2;
        const thrown = ev.e;
        c.pull(thrown, c.at, 1.4, 0.5);
        c.after(1, () => c.hurt(c.now(thrown), force));
      });
    },
  ],
  [
    'EDF',
    'De Olhos Vendados',
    'Oculis Velatis',
    'Você fica cego por 12 s, e nesse tempo seus golpes valem o dobro.',
    'Quando a vista se cala, a mão vê melhor: a força contra a imagem.',
    'O inimigo mirado é que fica cego por 12 s, e seus golpes nele valem metade a mais.',
    12,
    20,
    (c) => {
      const e = c.foe();
      if (c.inv && !e) return c.fail('Mire a quem vendar.');
      c.fx(c.inv ? e : c.me, 'blindness', 12);
      c.when('strike', 12, (ev) => {
        if (!c.inv) ev.n *= 2;
        else if (ev.e?.id === e?.id) ev.n *= 1.5;
      });
    },
  ],
  [
    'EDG',
    'Espinho na Carne',
    'Stimulus Carnis',
    'Por 30 s, cada golpe seu custa meio coração e fere 5 a mais.',
    'A dor própria, contrariada, vira força contra a do outro.',
    'Cada golpe seu fere metade e cura 1,5.',
    11,
    28,
    (c) =>
      c.when('strike', 30, (ev) => {
        if (c.inv) {
          ev.n /= 2;
          c.heal(c.me, 1.5);
        } else if (c.bleed(1) > 0) ev.n += 5;
      }),
  ],
  [
    'EDH',
    'Queimada',
    'Incendium Agri',
    'Todo mato e folhagem rasteira a até 7 blocos do ponto mirado se consome de uma vez; quem estiver a 2 blocos de uma dessas moitas arde por 5 s.',
    'O fogo é o contrário da erva e vive dela.',
    'Aceiro: limpa um anel sem mato a 5 blocos de você e apaga o fogo dentro dele.',
    13,
    12,
    (c) => {
      const bushes = c.inv
        ? c.find('plant', 7, c.at, 60).filter((p) => dist(p, c.at) > 4)
        : c.find('plant', 7, c.spot, 40);
      const flames = c.inv ? c.find('fire', 5, c.at, 30) : [];
      if (bushes.length + flames.length === 0) return c.fail('Não há mato a queimar.');
      const burnt = new Set<string>();
      for (const p of bushes) {
        c.wipe(p);
        if (c.inv) continue;
        c.spark('flame', p);
        for (const e of c.foes(2, p)) {
          if (burnt.has(e.id)) continue;
          burnt.add(e.id);
          c.burn(e, 5);
        }
      }
      for (const p of flames) c.wipe(p);
    },
  ],
  [
    'EDI',
    'O Elemento Contrário',
    'Elementum Contrarium',
    'Bate em cada inimigo a até 9 blocos com o contrário da sua natureza: água nos de fogo, fogo nos da água e do gelo, luz nos mortos-vivos. A eles, 14; aos demais, 4.',
    'Cada mistura tem no contrário a sua ruína: basta saber de que é feita.',
    'Veste você com o contrário do inimigo mirado: fogo não o queima, água não o afoga, veneno não pega, conforme quem ele for.',
    18,
    14,
    (c) => {
      const hot = /blaze|magma|strider|ghast|wither_skeleton|piglin|hoglin/;
      const cold = /drowned|guardian|stray|squid|axolotl/;
      if (c.inv) {
        const id = c.foe()?.typeId ?? '';
        if (!id) return c.fail('Mire de quem se proteger.');
        const gift = hot.test(id)
          ? 'fire_resistance'
          : cold.test(id)
            ? 'water_breathing'
            : /spider|witch|bogged/.test(id)
              ? 'regeneration'
              : 'resistance';
        return c.fx(c.me, gift, 60);
      }
      const all = c.foes(9);
      if (all.length === 0) return c.fail('Falta contra quem.');
      for (const e of all) {
        const opposed = hot.test(e.typeId) || cold.test(e.typeId) || e.isUndead;
        c.hurt(e, opposed ? 14 : 4, cold.test(e.typeId) ? 'fire' : 'magic');
        c.spark(hot.test(e.typeId) ? 'drop' : e.isUndead ? 'star' : 'flame', up(e.location));
      }
    },
  ],
  [
    'EDK',
    'Bigorna',
    'Incus Cadens',
    'Uma bigorna cai sobre o inimigo mirado: 3 de dano por bloco livre acima da cabeça dele, até 21. Sob teto baixo, quase nada.',
    'O instrumento mais pesado contra quem está embaixo: o peso é contrário ao alto.',
    'A bigorna não cai: ele é que sobe, 1 bloco por bloco livre, até 10, e cai por si.',
    15,
    11,
    (c) => {
      const e = c.foe(16);
      if (!e) return c.fail('Mire quem está embaixo.');
      let h = 0;
      while (h < 8 && c.free(up(e.location, 2 + h))) h += 1;
      if (h === 0) return c.fail('O teto é baixo demais.');
      if (c.inv) return c.fling(e, STILL, 0, 0.5 + h * 0.15);
      c.beam('dust', up(e.location, 2 + h), e.location);
      c.after(0.5, () => {
        c.sound('random.anvil_land', 0.8);
        c.hurt(c.now(e), Math.min(21, h * 3));
      });
    },
  ],

  // ── EE·: power at the Beginning ───────────────────────────────────────────
  [
    'EEB',
    'Sarça Ardente',
    'Rubus Ardens',
    'Por 20 s você arde sem se consumir: o fogo não o fere, tudo a 3 blocos se ilumina, e quem o golpear de perto pega fogo.',
    'A sarça ardia e não se consumia: poder primeiro, que não gasta aquilo em que habita.',
    'A sarça arde no ponto mirado por 20 s: os inimigos que chegarem a 3 blocos queimam; quem de vocês se ajoelhar ali cura 1 por segundo.',
    17,
    32,
    (c) => {
      if (c.inv) {
        const bush = c.top;
        return c.every(1, 20, () => {
          c.circle('flame', bush, 1.5);
          for (const e of c.foes(3, bush)) c.burn(e, 3);
          for (const f of c.folk(3, bush)) {
            if (f.sneaking && dist(f.location, bush) <= 3) c.heal(f, 1);
          }
        });
      }
      c.fx(c.me, 'fire_resistance', 20);
      c.every(1, 20, () => {
        c.temp(up(c.at, 2), 'light_block_15', 1.5);
        c.circle('flame', c.at, 1);
      });
      c.when('hurt', 20, (ev) => {
        if (ev.e && dist(ev.e.location, c.at) < 5) c.burn(ev.e, 6);
      });
    },
  ],
  [
    'EEC',
    'Investida',
    'Primus Impetus',
    'Por 40 s, o golpe dado depois de correr soma 1,5 por bloco percorrido no último segundo e meio, até 12, e lança o inimigo longe.',
    'O ímpeto do anjo é todo no começo: chega já ferindo.',
    'Raiz: o golpe dado sem ter saído do lugar por 2 s soma 8.',
    13,
    34,
    (c) => {
      const trail: Vec[] = [c.at];
      c.every(0.5, 80, () => {
        trail.push(c.at);
        if (trail.length > 5) trail.shift();
      });
      c.when('strike', 40, (ev) => {
        const run = dist(c.at, trail[c.inv ? 0 : Math.max(0, trail.length - 3)] ?? c.at);
        if (c.inv) {
          if (run < 0.4 && trail.length >= 4) ev.n += 8;
          return;
        }
        ev.n += Math.min(12, run * 1.5);
        if (run > 4) c.push(ev.e, c.at, 1.5);
      });
    },
  ],
  [
    'EED',
    'Convocar a Tempestade',
    'Tempestatem Convocare',
    'Traz a trovoada por 40 s: a cada 5 s, um raio cai sobre um inimigo ao relento a até 24 blocos, 10 de dano. Depois o céu limpa.',
    'A tempestade tem um princípio, e alguém o chamou.',
    'Já sob chuva ou trovoada, recolhe a tempestade inteira num só golpe: 30 no inimigo mirado, e o céu fica limpo.',
    40,
    180,
    (c) => {
      if (c.dim !== 'overworld') return c.fail('Aqui não há céu que convocar.');
      if (c.inv) {
        const e = c.foe(24);
        if (c.sky === 'Clear' || !e) return c.fail('Falta tempestade ou falta alvo.');
        c.weather('Clear');
        c.bolt(e.location);
        return void c.hurt(e, c.sky === 'Rain' ? 24 : 30, 'lightning');
      }
      c.weather('Thunder');
      c.every(5, 8, () => {
        const open = c.foes(24).filter((e) => c.skylight(e.location) > 13);
        const e = open[Math.floor(Math.random() * open.length)];
        if (!e) return;
        c.bolt(e.location);
        c.hurt(e, 10, 'lightning');
      });
      c.after(41, () => c.weather('Clear'));
    },
  ],
  [
    'EEE',
    'Raio da Potência',
    'Fulmen Potestatis',
    'Um raio reto de 20 blocos sai dos seus olhos: atravessa todos os inimigos na linha (14 em cada um) e fura até 6 blocos de pedra.',
    'Três vezes poder: a força sem rodeio, do princípio ao alvo.',
    'O raio corre para dentro: cada inimigo na linha perde 5, e você ganha um grau de Força por cada um, até quatro, por 12 s.',
    28,
    16,
    (c) => {
      const from = up(c.at, 1);
      const way = c.look;
      const hit = new Set<string>();
      let holes = 0;
      for (let d = 1; d <= 20; d += 1) {
        const p = plus(from, way.x * d, way.y * d, way.z * d);
        for (const e of c.foes(1.6, p)) {
          if (hit.has(e.id)) continue;
          hit.add(e.id);
          c.hurt(e, c.inv ? 5 : 14, 'lightning');
        }
        if (c.free(p) || c.inv) continue;
        if (!c.is(p, 'stone') || holes >= 6 || !c.dig(p)) break;
        holes += 1;
      }
      c.beam('star', from, plus(from, way.x * 20, way.y * 20, way.z * 20));
      if (c.inv) {
        if (hit.size === 0) return c.fail('Ninguém na linha do raio.');
        c.fx(c.me, 'strength', 12, Math.min(4, hit.size));
      }
    },
  ],
  [
    'EEF',
    'Fornalha Acelerada',
    'Furnus Ignis Celer',
    'Aviva a fornalha mais próxima, a até 8 blocos: funde na hora até 16 do que estiver nela.',
    'O fogo da arte, posto no princípio da obra, faz num instante o que levaria minutos.',
    'Reparte o fogo: todas as fornalhas a até 8 blocos fundem 4 cada uma.',
    14,
    15,
    (c) => {
      const all = c.find('furnace', 8, c.at, 8);
      if (all.length === 0) return c.fail('Nenhuma fornalha por perto.');
      let n = 0;
      for (const p of c.inv ? all : all.slice(0, 1)) {
        const made = c.smelt(p, c.inv ? 4 : 16);
        n += made;
        if (made > 0) c.circle('flame', p, 1);
      }
      if (n === 0) return c.fail('A fornalha está vazia.');
      c.say(`${n} fundido(s).`);
    },
  ],
  [
    'EEG',
    'Bote',
    'Saltus Ferae',
    'Você salta sobre o inimigo mirado, a até 14 blocos, e o primeiro golpe em 3 s o derruba: soma 9 e o trava por 4 s.',
    'O bicho junta toda a força no começo e a gasta num salto.',
    'Recuo de gato: por 15 s, cada golpe seu o põe 4 blocos para trás, fora do alcance.',
    12,
    9,
    (c) => {
      if (c.inv) {
        return c.when('strike', 15, () =>
          c.fling(c.me, { x: c.look.x, y: 0, z: c.look.z }, -1, 0.3),
        );
      }
      const e = c.foe(14);
      if (!e) return c.fail('Mire a presa.');
      c.pull(c.me, e.location, 0.5 + dist(c.at, e.location) / 8, 0.45);
      c.fx(c.me, 'slow_falling', 2);
      c.when(
        'strike',
        3,
        (ev) => {
          ev.n += 9;
          c.fx(ev.e, 'slowness', 4, 7);
        },
        1,
      );
    },
  ],
  [
    'EEH',
    'Tronco Repentino',
    'Truncus Subitus',
    'Um tronco brota de repente sob o inimigo mirado: 7 de dano, e ele fica no alto de 5 blocos por 12 s.',
    'O broto racha a pedra: há na semente uma força de princípio.',
    'O tronco brota sob você e o ergue 5 blocos, por 12 s.',
    13,
    11,
    (c) => {
      const e = c.inv ? c.me : c.foe(16);
      if (!e) return c.fail('Mire onde brotar.');
      const foot = cell(e.location);
      let h = 0;
      while (h < 5 && c.free(up(foot, h + 2))) h += 1;
      if (h < 2) return c.fail('Falta altura para o tronco.');
      if (!c.move(e, plus(foot, 0.5, h + 0.1, 0.5))) return c.fail('Não se deixou erguer.');
      for (let i = 0; i < h; i += 1) c.temp(up(foot, i), 'oak_log', 12);
      if (!c.inv) c.hurt(e, 7);
      return undefined;
    },
  ],
  [
    'EEI',
    'Erupção',
    'Eruptio',
    'O chão mirado incha por 2 s e irrompe três vezes: cada vez lança para o alto e queima quem estiver a até 3 blocos, 6 de dano.',
    'Antes da montanha houve o fogo que a empurrou.',
    'Gêiser: três jatos de água que erguem também os seus, sem ferir, e apagam o fogo.',
    18,
    16,
    (c) => {
      const mouth = c.top;
      c.circle('smoke', mouth, 3);
      const ground = square(up(mouth, -1), 1);
      if (!c.inv) for (const p of ground) c.veil(p, 'magma', 5);
      c.every(1.5, 4, (beat) => {
        if (beat === 0) return;
        c.beam(c.inv ? 'drop' : 'flame', mouth, up(mouth, 6));
        for (const e of c.foes(3, mouth)) {
          c.fling(e, STILL, 0, 1);
          if (c.inv) continue;
          c.hurt(e, 6, 'fire');
          c.burn(e, 4);
        }
        if (!c.inv) return;
        for (const f of c.folk(3, mouth)) {
          if (dist(f.location, mouth) > 3) continue;
          c.douse(f);
          c.fling(f, STILL, 0, 1.1);
          c.fx(f, 'slow_falling', 6);
        }
      });
    },
  ],
  [
    'EEK',
    'Fio Novo',
    'Acies Nova',
    'Fabrique uma arma nos próximos 3 min: os dez primeiros golpes seus depois disso somam 7.',
    'O primeiro corte da lâmina que saiu da forja não se repete.',
    'Fabrique uma ferramenta nos próximos 3 min: Pressa forte por 2 min para quem a estreia.',
    13,
    150,
    (c) =>
      c.when(
        'craft',
        180,
        (ev) => {
          const kind = c.inv ? /pickaxe|_axe|shovel|hoe/ : /sword|_axe|mace|trident|bow|stick/;
          if (!kind.test(ev.type)) return;
          c.say('Estreia.');
          if (c.inv) return c.fx(c.me, 'haste', 120, 3);
          c.when(
            'strike',
            300,
            (blow) => {
              blow.n += 7;
            },
            10,
          );
        },
        4,
      ),
  ],

  // ── EF·: power through a Middle ───────────────────────────────────────────
  [
    'EFB',
    'Deu-lhe a Sua Força',
    'Virtutem Suam Dedit',
    'Por 25 s, você entrega sua força ao aliado mirado ou mais próximo: ele ganha Força tripla e Resistência; você mal consegue ferir.',
    'O poder de Deus passa por mãos alheias, e quem o dá não o perde.',
    'O aliado mais próximo é que empresta a dele: você ganha Força dupla, e ele descansa, lento e protegido.',
    14,
    30,
    (c) => {
      const f = c.aim && !c.aim.isHostile ? c.aim : c.folk(12)[1];
      if (!f) return c.fail('Falta a quem dar.');
      const [strong, weak] = c.inv ? [c.me, f] : [f, c.me];
      c.fx(strong, 'strength', 25, c.inv ? 2 : 3);
      c.fx(f, 'resistance', 25, 2);
      c.fx(weak, c.inv ? 'slowness' : 'weakness', 25, 2);
      c.beam('star', weak.location, strong.location);
    },
  ],
  [
    'EFC',
    'Flecha que Atravessa',
    'Sagitta Transfigens',
    'Por 40 s, a flecha que acerta um inimigo passa por ele e fere 8 nos que estiverem atrás, na mesma linha, a até 8 blocos.',
    'O primeiro alvo é só o meio por onde a seta chega aos outros.',
    'A flecha que cai no chão estoura ali: 6 a até 3 blocos.',
    14,
    32,
    (c) =>
      c.when('shot', 40, (ev) => {
        if (c.inv) {
          if (ev.e) return;
          c.circle('smoke', ev.at, 3);
          for (const e of c.foes(3, ev.at)) c.hurt(e, 6);
          return;
        }
        if (!ev.e) return;
        const d = Math.max(1, dist(c.at, ev.at));
        const end = mid(c.at, ev.at, (d + 8) / d);
        c.beam('crit', ev.at, end);
        for (const e of c.foes(9, mid(ev.at, end))) {
          if (e.id === ev.e.id) continue;
          if (dist(ev.at, e.location) + dist(e.location, end) - 8 < 0.9) c.hurt(e, 8);
        }
      }),
  ],
  [
    'EFD',
    'A Nuvem que Persegue',
    'Nubes Persequens',
    'Uma nuvem se põe sobre o inimigo mirado e o segue por 15 s: chove nele 2 por segundo, e o passo dele pesa.',
    'Entre o céu e a terra, a nuvem é o meio: leva o alto aonde quiser.',
    'A nuvem segue um aliado, ou você se não houver nenhum: não deixa que pegue fogo e o cura 1 a cada 2 s.',
    15,
    20,
    (c) => {
      const e = c.inv ? (c.folk(12)[1] ?? c.me) : c.foe();
      if (!e) return c.fail('A nuvem não sabe a quem seguir.');
      c.every(1, 15, (beat) => {
        const n = c.now(e);
        if (!n) return false;
        c.circle('drop', up(n.location, 3), 1);
        if (c.inv) {
          if (n.onFire) c.douse(n);
          if (beat % 2 === 0) c.heal(n, 1);
        } else {
          c.hurt(n, 2);
          c.fx(n, 'slowness', 2, 2);
        }
        return true;
      });
    },
  ],
  [
    'EFE',
    'O Inimigo por Projétil',
    'Hostis pro Telo',
    'Arremessa o inimigo mais próximo, a até 5 blocos, na direção do olhar: ele sofre 6, e quem estiver onde ele cair, 9.',
    'O homem engenhoso faz do próprio adversário o meio da sua força.',
    'Você é o projétil: atira-se na direção do olhar e fere 9 a até 3 blocos de onde pousa, sem se ferir.',
    14,
    11,
    (c) => {
      const e = c.inv ? c.me : c.foes(5)[0];
      if (!e) return c.fail('Ninguém ao alcance do braço.');
      c.fling(e, c.look, 2.2, 0.6);
      if (c.inv) c.fx(c.me, 'slow_falling', 2);
      c.after(1.5, () => {
        const n = c.now(e);
        const at = n?.location ?? c.ahead(8);
        c.circle('dust', at, 2.5);
        for (const f of c.foes(3, at)) c.hurt(f, f.id === e.id ? 6 : 9);
      });
    },
  ],
  [
    'EFF',
    'Três Espadas de Luz',
    'Tres Gladii Lucis',
    'Três espadas imaginadas o acompanham por 24 s: a cada 2 s, uma delas sai e fere 5 no inimigo mais próximo, a até 9 blocos.',
    'A imaginação põe entre você e o inimigo armas que a mão não segura.',
    'As três espadas ficam de guarda: cada uma para um golpe e se desfaz.',
    17,
    26,
    (c) => {
      if (c.inv) {
        c.every(4, 15, () => c.circle('star', up(c.at), 1));
        return c.when('hurt', 60, (ev) => ev.e && ev.stop(), 3);
      }
      c.every(2, 12, () => {
        const e = c.foes(9)[0];
        c.circle('star', up(c.at), 1);
        if (!e) return;
        c.beam('star', up(c.at), e.location);
        c.hurt(e, 5);
      });
    },
  ],
  [
    'EFG',
    'Triângulo da Causa (EFG)',
    'Triangulum Causae',
    'Três conjurações marcam três vértices, a até 14 blocos um do outro. Fechado o triângulo, quem estiver dentro dele sofre 22.',
    'Princípio, meio e fim: só quando os três estão postos a causa produz o efeito.',
    'Fechado o triângulo, quem de vocês estiver dentro cura 12.',
    11,
    1,
    (c) => {
      const old = (c.prior?.corners as readonly string[] | undefined) ?? [];
      const here = c.top;
      const corners = [...old, `${here.x} ${here.y} ${here.z}`];
      const points = corners.map((s) => {
        const [x = 0, y = 0, z = 0] = s.split(' ').map(Number);
        return { x, y, z };
      });
      const [a, b, d] = points;
      if (old[0] && a && points.some((p) => dist(p, a) > 14))
        return c.fail('Vértice longe demais.');
      if (!a || !b || !d) {
        c.bag.corners = corners;
        c.say(`Vértice ${corners.length} de 3.`);
        return c.every(2, 15, () => {
          for (const p of points) c.spark('star', up(p));
        });
      }
      const side = (p: Vec, q: Vec, r: Vec): number =>
        (p.x - r.x) * (q.z - r.z) - (q.x - r.x) * (p.z - r.z);
      const inside = (e: Being): boolean => {
        const s = [side(e.location, a, b), side(e.location, b, d), side(e.location, d, a)];
        return s.every((v) => v >= -0.8) || s.every((v) => v <= 0.8);
      };
      c.beam('star', a, b);
      c.beam('star', b, d);
      c.beam('star', d, a);
      const centre = {
        x: (a.x + b.x + d.x) / 3,
        y: (a.y + b.y + d.y) / 3,
        z: (a.z + b.z + d.z) / 3,
      };
      for (const e of (c.inv ? c.folk(14, centre) : c.foes(14, centre)).filter(inside)) {
        if (c.inv) c.heal(e, 12);
        else c.hurt(e, 22);
      }
      return undefined;
    },
  ],
  [
    'EFH',
    'Lenha no Fogo',
    'Ligna Igni',
    'Por 2 min, seus golpes incendeiam por 5 s, enquanto houver troncos na mochila: cada dez segundos consomem um.',
    'A madeira é o meio pelo qual o fogo dura.',
    'Carvoaria: transforma até 12 troncos da mochila em carvão vegetal, sem fornalha.',
    12,
    40,
    (c) => {
      const log = (): string | undefined =>
        ['oak', 'spruce', 'birch', 'jungle', 'acacia', 'dark_oak', 'mangrove', 'cherry']
          .map((w) => `${w}_log`)
          .find((l) => c.count(`minecraft:${l}`) > 0);
      if (!log()) return c.fail('Falta lenha.');
      if (c.inv) {
        let made = 0;
        for (let kind = log(); kind && made < 12; kind = log()) {
          const n = Math.min(12 - made, c.count(`minecraft:${kind}`));
          if (!c.take(kind, n)) break;
          made += n;
        }
        return c.give('charcoal', made);
      }
      let alight = true;
      c.every(10, 12, () => {
        const fuel = log();
        alight = fuel !== undefined && c.take(fuel);
        return alight;
      });
      c.when('strike', 120, (ev) => {
        if (alight) c.burn(ev.e, 5);
      });
    },
  ],
  [
    'EFI',
    'Onda no Chão',
    'Unda Terrae',
    'Uma onda corre por dentro da terra, 16 blocos adiante: fere 9 e ergue quem estiver com os pés no chão. Quem estiver no ar não sente; água ou vazio a detêm.',
    'O golpe chega longe porque a terra serve de meio.',
    'A onda sai em círculos à sua volta, até 8 blocos, com 5 de dano.',
    16,
    12,
    (c) => {
      const from = c.at;
      const way = c.look;
      const hit = new Set<string>();
      c.every(0.5, 8, (beat) => {
        const d = (beat + 1) * (c.inv ? 1 : 2);
        const front = c.inv ? from : plus(from, way.x * d, 0, way.z * d);
        const under = up(front, -1);
        if (!c.inv && (c.free(under) || c.is(under, 'water'))) return false;
        c.circle('dust', front, c.inv ? d : 1.2);
        for (const e of c.foes(c.inv ? d : 2, front)) {
          if (e.onGround === false || hit.has(e.id)) continue;
          hit.add(e.id);
          c.hurt(e, c.inv ? 5 : 9);
          c.fling(e, STILL, 0, 0.6);
        }
        return true;
      });
    },
  ],
  [
    'EFK',
    'Besta Invisível',
    'Ballista Invisibilis',
    'Por 25 s, cada gesto seu dispara uma flecha da sua mochila, sem arco e sem espera.',
    'O instrumento some, e resta o que ele fazia: ser meio entre a mão e o alvo.',
    'Cada gesto dispara uma bola de neve que não fere, mas empurra o alvo e apaga fogo.',
    12,
    24,
    (c) =>
      c.when('swing', 25, () => {
        const from = c.ahead(1, 1.5);
        const { x, y, z } = c.look;
        if (!c.inv) {
          if (c.take('arrow')) c.shoot('arrow', from, { x: x * 3, y: y * 3, z: z * 3 });
          return;
        }
        c.shoot('snowball', from, { x: x * 2, y: y * 2, z: z * 2 });
        const e = c.sight(12);
        if (e?.isHostile) c.push(e, c.at, 0.7);
        else c.douse(e);
      }),
  ],

  // ── EG·: power at the End ─────────────────────────────────────────────────
  [
    'EGB',
    'As Colunas de Sansão',
    'Columnae Samson',
    'Desaba o teto de pedra que estiver até 6 blocos acima dos inimigos, a até 8 blocos: cada um recebe a pedra na cabeça, 13.',
    'Sansão pediu a Deus a força uma última vez, e a casa caiu.',
    'Escora o teto: areia e cascalho a até 8 blocos acima de você viram pedra firme.',
    17,
    14,
    (c) => {
      if (c.inv) {
        const loose = c.find('sand', 8, up(c.at, 6), 40).filter((p) => p.y > c.at.y + 1);
        if (loose.length === 0) return c.fail('O teto já é firme.');
        for (const p of loose) c.turn(p, 'cobblestone');
        return;
      }
      let n = 0;
      for (const e of c.foes(8)) {
        const roof = [2, 3, 4, 5, 6].map((h) => up(cell(e.location), h)).find((p) => !c.free(p));
        if (!roof || !c.is(roof, 'stone') || !c.dig(roof)) continue;
        n += 1;
        c.beam('dust', roof, e.location);
        c.hurt(e, 13);
      }
      if (n === 0) c.fail('Não há teto de pedra sobre eles.');
    },
  ],
  [
    'EGC',
    'Últimas Flechas',
    'Ultimae Sagittae',
    'Por 60 s, quanto menos flechas você tiver, mais elas ferem: com 5 ou menos, 5 a mais; com uma só, 14; quando a aljava esvazia, 20.',
    'O mensageiro que sabe ser o último põe tudo na mensagem.',
    'A aljava cheia: com 64 flechas ou mais, cada acerto gasta outra e fere 7 a mais.',
    12,
    45,
    (c) =>
      c.when('shot', 60, (ev) => {
        if (!ev.e) return;
        const left = c.count('minecraft:arrow');
        if (c.inv) {
          if (left >= 64 && c.take('arrow')) c.hurt(ev.e, 7);
          return;
        }
        if (left <= 5) c.hurt(ev.e, left === 0 ? 20 : left === 1 ? 14 : 5);
      }),
  ],
  [
    'EGD',
    'Estrela Cadente',
    'Stella Cadens',
    'Você sobe 9 blocos e, 1,5 s depois, cai como estrela sobre o ponto mirado: 13 de dano a até 4 blocos, e você sai ileso.',
    'O fim da estrela é o chão, e ele estremece.',
    'Os inimigos a até 4 blocos do ponto mirado é que sobem 9 blocos, e a queda faz o resto.',
    18,
    15,
    (c) => {
      const mark = c.top;
      if (c.inv) {
        const all = c.foes(4, mark);
        if (all.length === 0) return c.fail('Não há quem levantar ali.');
        for (const e of all) if (c.free(up(e.location, 9))) c.move(e, up(e.location, 9));
        return;
      }
      if (!c.free(up(c.at, 9)) || !c.free(up(c.at, 5))) return c.fail('Falta céu acima de você.');
      c.move(c.me, up(c.at, 9));
      c.fx(c.me, 'slow_falling', 4);
      c.when('hurt', 4, (ev) => ev.kind === 'fall' && ev.stop());
      c.after(1.5, () => {
        c.beam('flame', c.at, mark);
        c.move(c.me, c.ground(mark, 3) ?? mark);
        c.sound('random.explode', 0.8);
        for (const e of c.foes(4, mark)) {
          c.hurt(e, 13);
          c.push(e, mark, 1.3);
        }
      });
    },
  ],
  [
    'EGE',
    'Tudo no Terceiro',
    'Omnia in Tertio',
    'Os próximos três golpes: o primeiro vale metade, o segundo o normal, o terceiro quatro vezes. Depois, 6 s de cansaço.',
    'Quem sabe como vai terminar mede o fôlego desde o começo.',
    'O fôlego todo no primeiro: vale três vezes; o segundo, o normal; o terceiro não fere.',
    12,
    20,
    (c) => {
      const weights = c.inv ? [3, 1, 0] : [0.5, 1, 4];
      let n = 0;
      c.when(
        'strike',
        30,
        (ev) => {
          ev.n *= weights[n] ?? 1;
          n += 1;
          if (n === 3 && !c.inv) c.fx(c.me, 'weakness', 6, 2);
        },
        3,
      );
    },
  ],
  [
    'EGF',
    'O Último da Lista',
    'Postremus in Indice',
    'Escolha seu alvo: por 60 s, cada outro inimigo que você derrotar soma 6 ao próximo golpe contra ele, até 30.',
    'Quem tem um fim na mente faz de tudo o mais um passo para ele.',
    'Enquanto o alvo escolhido viver, seus golpes contra os outros somam 4.',
    13,
    45,
    (c) => {
      const boss = c.foe(24);
      if (!boss) return c.fail('Mire o alvo.');
      let owed = 0;
      c.title(boss, '§cO último', 60);
      c.when('kill', 60, (ev) => {
        if (ev.e?.id !== boss.id) owed = Math.min(30, owed + 6);
      });
      c.when('strike', 60, (ev) => {
        const chosen = ev.e?.id === boss.id;
        if (c.inv) {
          if (!chosen && c.now(boss)) ev.n += 4;
        } else if (chosen) {
          ev.n += owed;
          owed = 0;
        }
      });
    },
  ],
  [
    'EGG',
    'Embriaguez da Caçada',
    'Venationis Ardor',
    'Por 60 s, cada vitória abre 8 s para a seguinte: a cada uma em seguida, sobe um grau de Força e Velocidade, até quatro. Demorar apaga tudo.',
    'O instinto do predador se acende com o fim da presa e quer outra.',
    'A caça farta: cada vitória sacia 3 de fome e aquieta os inimigos a até 6 blocos.',
    15,
    50,
    (c) => {
      let run = 0;
      let last = -1000;
      c.when('kill', 60, () => {
        if (c.inv) {
          c.feed(3);
          for (const e of c.foes(6)) c.fx(e, 'weakness', 5, 4);
          return;
        }
        run = Math.abs(c.clock - last) <= 160 ? Math.min(4, run + 1) : 1;
        last = c.clock;
        c.fx(c.me, 'strength', 8, run);
        c.fx(c.me, 'speed', 8, run);
      });
    },
  ],
  [
    'EGH',
    'Do Fim, um Broto',
    'Ex Fine Germen',
    'Por 90 s, onde cada inimigo cair nascem flores, e a plantação a até 5 blocos dali cresce dois estágios.',
    'O que acaba alimenta o que começa.',
    'Por 90 s, cada plantação madura que você colher soma 1 ao seu próximo golpe, até 12.',
    12,
    60,
    (c) => {
      if (c.inv) {
        let sap = 0;
        c.when('mine', 90, (ev) => {
          if (/wheat|carrots|potatoes|beetroot|nether_wart/.test(ev.type))
            sap = Math.min(12, sap + 1);
        });
        return c.when('strike', 90, (ev) => {
          ev.n += sap;
          sap = 0;
        });
      }
      c.when('kill', 90, (ev) => {
        for (const p of ring(ev.at, 1.5, 4)) {
          const g = c.ground(p, 2);
          if (g && c.is(up(g, -1), 'soil')) c.turn(g, 'poppy');
        }
        for (const p of c.find('crop', 5, ev.at, 24)) c.ripen(p, 2);
      });
    },
  ],
  [
    'EGI',
    'Cratera',
    'Crater',
    'Abre no ponto mirado uma cratera redonda de 3 blocos de raio na pedra e na terra; quem estiver sobre ela cai com 6 de dano. Gasta a ferramenta.',
    'Onde a força termina, a terra guarda a forma dela.',
    'Um monte redondo de terra se ergue no ponto mirado por 40 s, para subir ou se abrigar.',
    20,
    20,
    (c) => {
      const heart = c.spot;
      let n = 0;
      for (let y = 0; y <= 2; y += 1) {
        const r = c.inv ? 2 - y : 3 - y;
        for (const p of square(up(heart, c.inv ? y + 1 : -y), r)) {
          if (Math.hypot(p.x - heart.x, p.z - heart.z) > r + 0.3) continue;
          if (c.inv ? c.temp(p, 'dirt', 40) : (c.is(p, 'stone') || c.is(p, 'soil')) && c.dig(p))
            n += 1;
        }
      }
      if (n === 0) return c.fail('A terra ali não cede.');
      if (c.inv) return;
      c.wear(Math.ceil(n / 3));
      c.sound('random.explode', 0.7);
      for (const e of c.foes(3, c.top)) c.hurt(e, 6);
    },
  ],
  [
    'EGK',
    'Martelo dos Elementos',
    'Malleus Elementorum',
    'Por 40 s, seus golpes giram pelos quatro elementos: fogo queima, água empurra, ar ergue, terra trava. Os quatro seguidos no mesmo inimigo o quebram: 14.',
    'O martelo chega ao fim da obra quando os quatro elementos passaram por ele.',
    'As feridas é que giram: a primeira lhe dá Resistência ao Fogo, a segunda Velocidade, a terceira Salto, a quarta Resistência.',
    20,
    34,
    (c) => {
      let turn = 0;
      let same = 0;
      let last = '';
      if (c.inv) {
        const gifts = ['fire_resistance', 'speed', 'jump_boost', 'resistance'];
        return c.when('hurt', 40, () => {
          c.fx(c.me, gifts[turn % 4] ?? 'speed', 12, 2);
          turn += 1;
        });
      }
      c.when('strike', 40, (ev) => {
        const { e } = ev;
        if (!e) return;
        same = e.id === last ? same + 1 : 1;
        last = e.id;
        const element = turn % 4;
        turn += 1;
        if (element === 0) c.burn(e, 4);
        else if (element === 1) c.push(e, c.at, 1);
        else if (element === 2) c.fling(e, STILL, 0, 0.7);
        else c.fx(e, 'slowness', 4, 5);
        if (same % 4 === 0) ev.n += 14;
      });
    },
  ],

  // ── EH·: power by the Greater ─────────────────────────────────────────────
  [
    'EHB',
    'Cova dos Leões',
    'Lacus Leonum',
    'Por 45 s, todo inimigo que chegar a 3 blocos de você se deita e não faz nada, e você passa entre eles. Se você golpear qualquer um, todos se levantam e acaba.',
    'O Deus de Daniel, maior que as feras, fechou a boca dos leões; ele não precisou de espada.',
    'As feras se voltam contra quem o acusou: por 30 s, o inimigo que chegar a 3 blocos de você passa a atacar outro inimigo.',
    18,
    60,
    (c) => {
      if (!c.inv) {
        c.when('strike', 45, (ev) => {
          if (!ev.e?.isHostile) return;
          c.say('A cova acordou.');
          c.end();
        });
      }
      c.every(0.5, c.inv ? 60 : 90, (beat) => {
        for (const e of c.foes(3.5)) {
          if (!c.inv) {
            c.halt(e);
            if (beat % 2 > 0) continue;
            c.fx(e, 'weakness', 2, 9);
            c.fx(e, 'slowness', 2, 6);
            continue;
          }
          const other = c.foes(12, e.location).find((x) => x.id !== e.id);
          if (beat % 4 === 0 && other) c.provoke(e, other);
        }
      });
    },
  ],
  [
    'EHC',
    'De Cima para Baixo',
    'Desuper Deorsum',
    'Por 40 s, cada bloco que você estiver acima do inimigo soma 2 ao golpe ou à flecha, até 14.',
    'Quanto mais alto o lugar de onde vem, maior a força.',
    'De baixo para cima: cada bloco que ele estiver acima de você soma 2.',
    12,
    34,
    (c) =>
      c.when('strike', 40, (ev) => {
        const above = c.at.y - (ev.e?.location.y ?? c.at.y);
        ev.n += Math.max(0, Math.min(14, (c.inv ? -above : above) * 2));
      }),
  ],
  [
    'EHD',
    'O Trovão se Aproxima',
    'Tonitrus Appropinquat',
    'Clarões caem em roda do ponto mirado, cada vez mais perto e mais fortes: 3 a 9 blocos dele, 6 a 6, 9 a 3, e no centro 16.',
    'O céu cresce em voz antes de falar.',
    'O trovão se afasta: começa no centro com 9 e vai abrindo a roda, limpando em volta.',
    22,
    20,
    (c) => {
      const heart = c.top;
      const steps = c.inv ? [0, 3, 6, 9] : [9, 6, 3, 0];
      c.every(1.5, 4, (beat) => {
        const r = steps[beat] ?? 0;
        const force = c.inv ? 9 - beat * 2 : beat === 3 ? 16 : 3 + beat * 3;
        for (const p of r === 0 ? [heart] : ring(heart, r, 4)) c.beam('star', up(p, 7), p);
        c.sound('ambient.weather.thunder', 0.6 + beat * 0.2);
        for (const e of c.foes(11, heart)) {
          if (Math.abs(dist(e.location, heart) - r) > 1.8) continue;
          c.hurt(e, force, 'lightning');
          if (c.inv) c.push(e, heart, 0.8);
        }
      });
    },
  ],
  [
    'EHE',
    'Braço de Mineiro',
    'Bracchium Metallarii',
    'Por 4 min, cada dez blocos quebrados somam 1 aos seus golpes, até 8.',
    'O trabalho faz crescer o braço, e o braço serve a outras coisas.',
    'Cada cinco golpes dados aumentam a Pressa: um grau, até três, por 60 s.',
    12,
    200,
    (c) => {
      let work = 0;
      c.when(c.inv ? 'strike' : 'mine', 240, () => {
        work += 1;
        if (c.inv && work % 5 === 0) c.fx(c.me, 'haste', 60, Math.min(3, work / 5));
        if (!c.inv && work % 10 === 0) c.say(`Braço: +${Math.min(8, work / 10)}`);
      });
      if (!c.inv)
        c.when('strike', 240, (ev) => {
          ev.n += Math.min(8, Math.floor(work / 10));
        });
    },
  ],
  [
    'EHF',
    'Moinhos de Vento',
    'Molae Ventosae',
    'O inimigo mirado, a até 16 blocos, vira gigante aos seus olhos e de verdade: cura-se, ganha 20 de vida e Força por 60 s. Se você o derrotar assim, são 30 de experiência e vida cheia.',
    'Dom Quixote fez maior o inimigo com a imaginação, e foi buscá-lo.',
    'Sancho tinha razão, era um moinho: por 8 s o inimigo mirado gira sem sair do lugar, e as pás ferem 4 e atiram longe os outros inimigos a até 3 blocos dele.',
    14,
    60,
    (c) => {
      const e = c.foe(16);
      if (!e) return c.fail('Mire um inimigo.');
      if (!c.inv) {
        c.fx(e, 'health_boost', 60, 5);
        c.fx(e, 'strength', 60);
        c.after(0.5, () => c.heal(c.now(e), 60));
        c.title(e, 'O Gigante Briareu', 60);
        return c.when('kill', 60, (ev) => {
          if (ev.e?.id !== e.id) return;
          c.xp(30);
          c.heal(c.me, 60);
          c.end();
        });
      }
      return c.every(1, 8, (beat) => {
        const mill = c.now(e);
        if (!mill) return false;
        c.halt(mill);
        c.fx(mill, 'slowness', 2, 6);
        c.fx(mill, 'weakness', 2, 9);
        c.face(mill, ring(mill.location, 3, 4)[beat % 4] ?? c.at);
        for (const x of c.foes(3, mill.location)) {
          if (x.id === mill.id) continue;
          c.hurt(x, 4);
          c.push(x, mill.location, 1, 0.3);
        }
        return true;
      });
    },
  ],
  [
    'EHG',
    'Dor que Cresce',
    'Dolor Crescens',
    'Uma dor se instala no inimigo mirado e cresce: 1, 1, 2, 3, 5, 8, uma vez por segundo.',
    'O sentido se cansa do que é igual, nunca do que aumenta.',
    'A dor começa grande e míngua: 8, 5, 3, 2, 1, 1, e passa ao mais próximo se ele cair.',
    15,
    11,
    (c) => {
      let e = c.foe();
      if (!e) return c.fail('Mire em quem instalar a dor.');
      const steps = [1, 1, 2, 3, 5, 8];
      if (c.inv) steps.reverse();
      let last = e.location;
      c.every(1, 6, (beat) => {
        const n = c.now(e) ?? (c.inv ? (c.foes(6, last)[0] ?? null) : null);
        if (!n) return false;
        e = n;
        last = n.location;
        c.hurt(n, steps[beat] ?? 1);
        return true;
      });
    },
  ],
  [
    'EHH',
    'Força do Bosque',
    'Robur Nemoris',
    'Fere o inimigo mirado com a força das árvores em volta: 1 por tronco a até 8 blocos, até 24. No deserto, nada.',
    'Uma árvore é forte; o bosque é mais.',
    'A força do bosque o reveste: um grau de Resistência a cada oito troncos, até três, por 25 s.',
    13,
    12,
    (c) => {
      const logs = c.find('log', 8, c.at, 64).length;
      if (logs === 0) return c.fail('Não há árvores por perto.');
      if (c.inv)
        return c.fx(c.me, 'resistance', 25, Math.max(1, Math.min(3, Math.floor(logs / 8))));
      const e = c.foe();
      if (!e) return c.fail('Mire contra quem.');
      c.hurt(e, Math.min(24, logs));
      c.beam('leaf', c.at, e.location);
    },
  ],
  [
    'EHI',
    'Pirofilia da Arte',
    'Pyrophilia Artis',
    'Junto do fogo (lava, fogueira ou chama a até 7 blocos), arranca o veio mirado, até 10 blocos, já fundido em barras.',
    'O fogo amado e servido faz de uma vez o que a mina e a forja fariam em duas.',
    'Leva o fogo aonde falta: acende uma fogueira no ponto mirado por 2 min.',
    20,
    15,
    (c) => {
      if (c.inv) {
        return c.temp(c.top, 'campfire', 120) ? undefined : c.fail('A fogueira não cabe ali.');
      }
      const near = (['fire', 'lava'] as const).some((g) => c.find(g, 7, c.at, 1).length > 0);
      const hearth = c.find(['minecraft:campfire', 'minecraft:soul_campfire'], 7, c.at, 1);
      if (!near && hearth.length === 0) return c.fail('Falta fogo por perto.');
      if (!c.is(c.spot, 'ore')) return c.fail('Mire um minério.');
      const n = c.vein(c.spot, 10, true);
      c.wear(n);
      return c.say(`${n} fundido(s) do veio.`);
    },
  ],
  [
    'EHK',
    'Trombeta de Fogo',
    'Tuba Ignis',
    'Três toques, cada um mais longo: um cone de fogo à sua frente chega a 4, depois 8, depois 12 blocos, com 5 de dano e chama.',
    'A trombeta começa grave e perto, e cresce até encher o vale.',
    'Aspira: três sorvos puxam para você os inimigos à frente e engolem o fogo do caminho.',
    20,
    15,
    (c) =>
      c.every(1, 3, (beat) => {
        const reach = 4 * (beat + 1);
        c.sound('mob.enderdragon.growl', 1.4 - beat * 0.3);
        for (let d = 2; d <= reach; d += 3) {
          const p = c.ahead(d);
          c.circle('flame', p, d / 4);
          for (const e of c.foes(0.8 + d / 4, p)) {
            if (c.inv) c.pull(e, c.at, 0.9);
            else {
              c.hurt(e, 5, 'fire');
              c.burn(e, 4);
            }
          }
          if (c.inv) for (const f of c.find('fire', 2, p, 6)) c.wipe(f);
        }
      }),
  ],

  // ── EI·: power by Equality: action and reaction ───────────────────────────
  [
    'EIB',
    'Fiel da Balança',
    'Examen Trutinae',
    'Pesa os seus e os inimigos a até 12 blocos, um por um. Se os seus forem mais, cada inimigo sofre 5 por diferença, até 25; se forem menos, você ganha um grau de Resistência por diferença, até quatro.',
    'Pesado foste na balança: o poder justo só completa o que falta a um dos pratos.',
    'Se os inimigos forem mais, os que sobram ficam travados por 10 s, até restar um para cada um dos seus.',
    16,
    16,
    (c) => {
      const foes = c.foes(12);
      if (foes.length === 0) return c.fail('O outro prato está vazio.');
      const diff = c.folk(12).length - foes.length;
      if (c.inv) {
        if (diff >= 0) return c.fail('Os inimigos não são mais que os seus.');
        for (const e of foes.slice(diff)) c.fx(e, 'slowness', 10, 9);
        return;
      }
      if (diff > 0) for (const e of foes) c.hurt(e, Math.min(25, diff * 5));
      else c.fx(c.me, 'resistance', 15, Math.min(4, 1 - diff));
    },
  ],
  [
    'EIC',
    'Ação e Reação',
    'Actio et Reactio',
    'Um golpe no ar entre você e o inimigo mirado: os dois são lançados para lados opostos com a mesma força, e ele sofre 10.',
    'A toda força se opõe outra igual: quem empurra a nuvem anda para trás.',
    'Os dois são puxados um para o outro e se encontram no meio, onde só ele sofre: 12.',
    13,
    9,
    (c) => {
      const e = c.foe(14);
      if (!e) return c.fail('Falta quem reaja.');
      const half = mid(c.at, e.location);
      if (c.inv) {
        c.pull(e, half, 1.3);
        c.pull(c.me, half, 1.3);
        return c.after(0.5, () => c.hurt(c.now(e), 12));
      }
      c.hurt(e, 10);
      c.push(e, half, 1.7, 0.35);
      c.push(c.me, half, 1.7, 0.35);
      c.fx(c.me, 'slow_falling', 3);
      return undefined;
    },
  ],
  [
    'EID',
    'Para-Raios',
    'Fulminis Conductor',
    'Chama um raio sobre você mesmo, a céu aberto: nada sofre, e a carga fica nos seus próximos quatro golpes, 9 a mais em cada um.',
    'O que o céu dá, a terra devolve igual.',
    'Descarrega no chão: a carga sai por seus pés e fere 7 dos inimigos a até 6 blocos que pisam a terra.',
    18,
    20,
    (c) => {
      if (c.skylight(up(c.at)) < 14) return c.fail('Falta céu aberto sobre você.');
      c.when('hurt', 2, (ev) => ev.stop());
      c.beam('star', up(c.at, 10), c.at);
      c.sound('ambient.weather.thunder', 1.3);
      if (c.inv) {
        for (const e of c.foes(6)) if (e.onGround !== false) c.hurt(e, 7, 'lightning');
        return;
      }
      c.when(
        'strike',
        40,
        (ev) => {
          ev.n += 9;
          c.spark('star', up(ev.at));
        },
        4,
      );
    },
  ],
  [
    'EIE',
    'Queda de Braço',
    'Certamen Bracchiorum',
    'Por 5 s você e o inimigo mirado medem forças: cada gesto seu conta. Com oito ou mais, ele é derrubado, 24; com menos, você é que é empurrado.',
    'Dois homens iguais, uma mesa, e vence quem insiste.',
    'Medem paciência: por 5 s, quem ficar sem gesto nenhum vence. Se for você, ele perde a força por 15 s.',
    14,
    16,
    (c) => {
      const e = c.foe(8);
      if (!e) return c.fail('Falta adversário.');
      let effort = 0;
      c.when('swing', 5, () => {
        effort += 1;
        c.say('▮'.repeat(Math.min(8, effort)));
      });
      c.every(0.5, 10, () => c.halt(c.now(e)));
      c.after(5, () => {
        const n = c.now(e);
        if (c.inv) {
          if (effort === 0) c.fx(n, 'weakness', 15, 5);
          else c.push(c.me, n?.location ?? c.at, 1.2);
        } else if (effort >= 8) c.hurt(n, 24);
        else c.push(c.me, n?.location ?? c.ahead(1), 1.4);
      });
    },
  ],
  [
    'EIF',
    'Responder na Mesma Língua',
    'Eadem Lingua Respondere',
    'Por 40 s, cada ataque é respondido no mesmo gênero: flecha com três flechas, explosão com explosão, fogo com fogo, golpe com golpe.',
    'A imaginação aprende o gesto do outro e o devolve igual.',
    'Responde no gênero contrário: a flecha é puxada para perto, o golpe para longe, o fogo se apaga, a explosão acalma.',
    16,
    36,
    (c) =>
      c.when('hurt', 40, (ev) => {
        const { e } = ev;
        const from = up(c.at, 1.5);
        if (ev.kind === 'projectile') {
          if (c.inv) return c.pull(e, c.at, 1.6);
          if (e) c.every(0.5, 3, () => c.shoot('arrow', from, towards(from, up(e.location), 2.4)));
        } else if (ev.kind.includes('xplosion')) {
          for (const f of c.foes(5)) {
            if (c.inv) c.fx(f, 'weakness', 6, 5);
            else c.hurt(f, 9);
          }
        } else if (/fire|lava/.test(ev.kind)) {
          if (c.inv) c.douse(c.me);
          else for (const f of c.foes(6)) c.burn(f, 4);
        } else if (c.inv) c.push(e, c.at, 1.4);
        else c.hurt(e, ev.n);
      }),
  ],
  [
    'EIG',
    'Laço de Dor',
    'Vinculum Doloris',
    'Por 20 s, tudo o que ferir você fere igual o inimigo mirado, esteja onde estiver: queda, fogo, fome, golpe.',
    'Dois corpos, um só sentir.',
    'O que o ferir a ele cura metade em você.',
    15,
    26,
    (c) => {
      const e = c.foe(20);
      if (!e) return c.fail('Mire a quem se ligar.');
      c.every(2, 10, () => c.beam('soul', c.at, c.now(e)?.location));
      if (!c.inv) return c.when('hurt', 20, (ev) => c.hurt(c.now(e), ev.n));
      const drink = (n: number): void => c.heal(c.me, n / 2);
      c.when('strike', 20, (ev) => ev.e?.id === e.id && drink(ev.n));
      c.when('wound', 20, (ev) => ev.e?.id === e.id && drink(ev.n));
      return undefined;
    },
  ],
  [
    'EIH',
    'As Árvores Batem',
    'Arbores Verberant',
    'Por 20 s, a cada 2 s, toda árvore a até 12 blocos golpeia com seus galhos o inimigo que estiver a até 4 blocos dela: 5.',
    'O ramo que se dobra volta com força igual.',
    'As árvores seguram: o inimigo a 4 blocos de uma delas fica preso no lugar.',
    15,
    26,
    (c) => {
      const trees = c.find('log', 12, c.at, 16);
      if (trees.length === 0) return c.fail('Não há árvores por perto.');
      c.every(2, 10, () => {
        for (const e of c.foes(14)) {
          const tree = trees.find((t) => dist(t, e.location) <= 4);
          if (!tree) continue;
          c.beam('leaf', tree, e.location);
          if (c.inv) {
            c.pull(e, tree, 0.4, 0);
            c.fx(e, 'slowness', 2, 8);
          } else c.hurt(e, 5);
        }
      });
    },
  ],
  [
    'EII',
    'Arremesso de Pedregulho',
    'Saxi Iactus',
    'Arranca a pedra mirada e a atira no inimigo mais próximo dela, a até 14 blocos: 12, e a pedra fica caída onde bateu.',
    'Pedra contra corpo: o elemento devolve o peso que tem.',
    'Tira a pedra de baixo dos pés dele e a deixa cair em cima: 7, e um buraco sob ele.',
    15,
    8,
    (c) => {
      const e = c.foe(14) ?? c.foes(14, c.spot)[0];
      if (!e) return c.fail('Falta contra quem atirar.');
      const rock = c.inv ? up(cell(e.location), -1) : c.spot;
      const kind = bare(c.type(rock));
      if (!(c.is(rock, 'stone') || (c.inv && c.is(rock, 'soil'))) || !c.wipe(rock)) {
        return c.fail('Mire uma pedra solta.');
      }
      c.beam('dust', rock, c.inv ? up(e.location, 3) : e.location);
      c.after(0.5, () => {
        c.hurt(c.now(e), c.inv ? 7 : 12);
        c.item(kind, e.location);
      });
      return undefined;
    },
  ],
  [
    'EIK',
    'Peso por Peso',
    'Pondus pro Pondere',
    'Despeja sobre o inimigo mirado as pedras da sua mochila: 1 de dano para cada 4 pedregulhos, até 80 deles.',
    'O que você carrega de peso, ele recebe de pancada.',
    'Metralha de pepitas: gasta até 16 de ferro e fere 1 por pepita, repartido entre os inimigos à frente.',
    11,
    9,
    (c) => {
      const stuff = c.inv ? 'iron_nugget' : 'cobblestone';
      const n = Math.min(c.inv ? 16 : 80, c.count(`minecraft:${stuff}`));
      const targets = c.inv ? c.foes(5, c.ahead(5)) : [c.foe(12)].filter((e) => e !== null);
      if (targets.length === 0) return c.fail('Falta em quem despejar.');
      if (n < 4 || !c.take(stuff, n))
        return c.fail(c.inv ? 'Faltam pepitas.' : 'Faltam pedregulhos.');
      for (const e of targets) c.hurt(e, c.inv ? (n * 1.5) / targets.length : n / 4);
      c.sound('random.anvil_land', 1.4);
      return undefined;
    },
  ],

  // ── EK·: power in the Least ───────────────────────────────────────────────
  [
    'EKB',
    'Brisa Suave',
    'Sibilus Aurae Tenuis',
    'Passa um vento forte (empurra), depois um tremor (4 de dano), depois um fogo (queima), a até 8 blocos. E depois do fogo uma brisa: cura 10 de você.',
    'O Senhor não estava no vento, nem no terremoto, nem no fogo.',
    'Só a brisa, e mais nada: por 12 s, se você não golpear, cura 2 por segundo.',
    19,
    24,
    (c) => {
      if (c.inv) {
        c.when('strike', 12, () => c.end());
        return c.every(1, 12, () => {
          c.heal(c.me, 2);
          c.spark('leaf', up(c.at));
        });
      }
      c.every(1.5, 4, (beat) => {
        const all = c.foes(8);
        if (beat === 0) for (const e of all) c.push(e, c.at, 1.2);
        else if (beat === 1) for (const e of all) c.hurt(e, 4);
        else if (beat === 2) for (const e of all) c.burn(e, 5);
        else c.heal(c.me, 10);
        c.circle(beat === 2 ? 'flame' : beat === 3 ? 'leaf' : 'dust', c.at, 7 - beat * 2);
      });
    },
  ],
  [
    'EKC',
    'Basta um Sopro',
    'Sufficit Flatus',
    'Os inimigos a até 16 blocos que tiverem 6 de vida ou menos caem todos de uma vez. Aos outros, nada acontece.',
    'Ao anjo basta uma pena para derrubar o que já ia cair.',
    'Os que estiverem intactos é que sentem: cada um perde 4 e a segurança, com fraqueza por 8 s.',
    12,
    12,
    (c) => {
      const all = c
        .foes(16)
        .filter((e) => (c.inv ? share(e) >= 0.99 : (e.health?.current ?? 99) <= 6));
      if (all.length === 0)
        return c.fail(c.inv ? 'Ninguém está intacto.' : 'Ninguém está por um fio.');
      for (const e of all) {
        c.hurt(e, c.inv ? 4 : 10);
        if (c.inv) c.fx(e, 'weakness', 8, 3);
      }
    },
  ],
  [
    'EKD',
    'Meteorito',
    'Aerolithus',
    'Uma pedrinha do céu cai sobre o inimigo mirado e nada a detém: fura até 8 blocos de teto num poço de um bloco e fere 15. Deixa um ferro bruto.',
    'O corpo mais pequeno do céu, com a velocidade que traz, racha a terra.',
    'O poço se abre sobre você, do alto até a luz, para que o ar e o dia desçam.',
    17,
    14,
    (c) => {
      const e = c.foe(20);
      if (!c.inv && !e) return c.fail('Mire onde há de cair.');
      const foot = cell(c.inv || !e ? c.at : e.location);
      let holes = 0;
      for (let h = 20; h >= 2; h -= 1) {
        const p = up(foot, h);
        if (c.free(p) || holes >= (c.inv ? 16 : 8)) continue;
        if ((c.is(p, 'stone') || c.is(p, 'soil')) && c.dig(p)) holes += 1;
      }
      if (c.inv) return holes > 0 ? undefined : c.fail('Não há teto que furar.');
      c.beam('flame', up(foot, 12), foot);
      c.hurt(e, 15, 'fire');
      c.item('raw_iron', foot);
      return undefined;
    },
  ],
  [
    'EKE',
    'Peteleco',
    'Talitrum',
    'Um peteleco: 1 de dano, e o inimigo mirado voa uns 15 blocos.',
    'Um dedo basta, se for posto no lugar certo.',
    'Um beliscão: 1 de dano, e o inimigo mirado, a até 20 blocos, vem parar diante de você.',
    9,
    7,
    (c) => {
      const e = c.foe(c.inv ? 20 : 8);
      if (!e) return c.fail('Falta em quem.');
      c.hurt(e, 1);
      if (c.inv) c.move(e, c.ground(c.ahead(2), 2));
      else c.push(e, c.at, 3.2, 0.7);
      c.sound('random.pop', 1.6);
    },
  ],
  [
    'EKF',
    'O Número Certo',
    'Numerus Rectus',
    'Por 40 s mostra a vida do inimigo em mira; golpeá-lo quando ela for múltiplo de 5 fere o triplo.',
    'Quem sabe contar precisa de menos força.',
    'Quando a vida dele for ímpar, o golpe cura 3 de você.',
    12,
    34,
    (c) => {
      const life = (e: Being | null): number => Math.round(e?.health?.current ?? 1);
      c.every(1, 40, () => {
        const e = c.sight(12);
        if (e?.isHostile) c.say(`${life(e)}${!c.inv && life(e) % 5 === 0 ? ' ← agora' : ''}`);
      });
      c.when('strike', 40, (ev) => {
        if (c.inv) {
          if (life(ev.e) % 2 === 1) c.heal(c.me, 3);
        } else if (life(ev.e) % 5 === 0) ev.n *= 3;
      });
    },
  ],
  [
    'EKG',
    'Coceira',
    'Pruritus',
    'Por 16 s, o inimigo mirado se coça: a cada 2 s vira as costas para você e perde a força por 1 s.',
    'Uma cócega governa o gigante.',
    'A coceira faz dançar: a cada 2 s, todos os inimigos a até 7 blocos dão um pulinho.',
    11,
    18,
    (c) => {
      const e = c.foe();
      if (!c.inv && !e) return c.fail('Falta a quem coçar.');
      c.every(2, 8, () => {
        if (c.inv) {
          for (const f of c.foes(7)) c.fling(f, STILL, 0, 0.4);
          return true;
        }
        const n = c.now(e);
        if (!n) return false;
        c.face(n, mirror(c.at, n.location));
        c.fx(n, 'weakness', 1, 5);
        c.hurt(n, 0.5);
        return true;
      });
    },
  ],
  [
    'EKH',
    'Abrolhos',
    'Tribuli',
    'Espalha nove espinhos num quadrado de 5 blocos em volta do ponto mirado, por 60 s: cada um fere 5 e trava por 3 s o primeiro inimigo que o pisar.',
    'O espinho é a menor arma da planta, e detém um exército descalço.',
    'Por 20 s, os espinhos caem atrás de você enquanto anda, um por segundo.',
    12,
    24,
    (c) => {
      const thorns = new Map<number, Vec>();
      let next = 0;
      const sow = (p: Vec | null): void => {
        if (p) thorns.set(next, p);
        next += 1;
      };
      if (!c.inv) {
        for (const p of square(c.top, 2)) {
          if ((p.x - c.top.x) % 2 === 0 && (p.z - c.top.z) % 2 === 0) sow(c.ground(p, 2));
        }
        if (thorns.size === 0) return c.fail('Não há chão onde espalhar.');
      }
      c.every(1, 60, (beat) => {
        if (c.inv && beat < 20) sow(c.ground(c.ahead(-1), 2));
        for (const [i, p] of thorns) {
          if (beat % 5 === 0) c.spark('crit', p);
          const e = c.foes(1, p)[0];
          if (!e) continue;
          thorns.delete(i);
          c.hurt(e, 5);
          c.fx(e, 'slowness', 3, 5);
        }
        return thorns.size > 0;
      });
      return undefined;
    },
  ],
  [
    'EKI',
    'Areia nos Olhos',
    'Arena in Oculos',
    'Atira um punhado de areia da sua mochila: cega por 7 s e fere 2 de todos os inimigos a até 5 blocos à frente.',
    'O menor grão, no lugar em que mais dói.',
    'Uma pedra no sapato: gasta um pedregulho, e o inimigo mirado manca por 20 s.',
    8,
    8,
    (c) => {
      const e = c.foe();
      const all = c.inv ? (e ? [e] : []) : c.foes(3.5, c.ahead(3));
      if (all.length === 0) return c.fail('Ninguém à frente.');
      if (!c.take(c.inv ? 'cobblestone' : 'sand')) {
        return c.fail(c.inv ? 'Falta um pedregulho.' : 'Falta areia.');
      }
      for (const f of all) {
        if (c.inv) c.fx(f, 'slowness', 20, 2);
        else {
          c.fx(f, 'blindness', 7);
          c.hurt(f, 2);
        }
      }
      c.beam('dust', c.at, c.ahead(4));
      return undefined;
    },
  ],
  [
    'EKK',
    'Quebrar a Espada',
    'Gladium Frangere',
    'Quebra de propósito a ferramenta da mão: o que lhe restava de uso vira um estouro de até 32 de dano a até 4 blocos.',
    'O instrumento mais humilde dá ainda uma coisa: a si mesmo.',
    'Com um graveto na mão, por 30 s, seus golpes somam 9.',
    12,
    22,
    (c) => {
      if (c.inv) {
        return c.when('strike', 30, (ev) => {
          if (c.hand?.typeId === 'minecraft:stick') ev.n += 9;
        });
      }
      const held = c.hand;
      if (!held || held.maxDurability === 0) return c.fail('Segure uma ferramenta ou arma.');
      const left = held.maxDurability * (1 - held.wear);
      if (!c.take(held.typeId)) return c.fail('Ela resistiu.');
      c.sound('random.break', 0.7);
      c.circle('crit', c.at, 4);
      for (const e of c.foes(4)) c.hurt(e, Math.max(4, Math.min(32, left / 10)));
      return undefined;
    },
  ],
];
