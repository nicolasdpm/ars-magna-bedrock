import {
  type Being,
  bare,
  cell,
  dist,
  mid,
  plus,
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

/**
 * Abacus 7, Virtus (H··): to strengthen, to train, to cultivate, to give oneself.
 * Middle letter: by which logic. Last letter: whom or what.
 */
export const ABACUS_7: readonly SpellScript[] = [
  // ── HB·: virtue by Difference ─────────────────────────────────────────────
  [
    'HBB',
    'Fé, Esperança, Caridade',
    'Fides, Spes, Caritas',
    'Por 90 s, cada virtude age na sua hora: no escuro, a fé dá Visão e Resistência; com menos da metade da vida, a esperança dá Regeneração; com alguém ferido a 8 blocos, a caridade o cura 1 a cada 2 s.',
    'Três virtudes que vêm de Deus, distintas, e uma só vida nelas.',
    'As quatro cardeais: fortaleza (Resistência com três ou mais inimigos perto), temperança (Velocidade com a fome entre 8 e 15), prudência (Invisibilidade ao agachar), justiça (3 a mais no golpe contra quem já o feriu).',
    16,
    75,
    (c) => {
      const debtors = new Set<string>();
      if (c.inv) {
        c.when('hurt', 90, (ev) => ev.e && debtors.add(ev.e.id));
        c.when('strike', 90, (ev) => {
          if (debtors.has(ev.e?.id ?? '')) ev.n += 3;
        });
      }
      c.every(2, 45, () => {
        if (c.inv) {
          if (c.foes(8).length >= 3) c.fx(c.me, 'resistance', 3, 2);
          if (c.food >= 8 && c.food <= 15) c.fx(c.me, 'speed', 3);
          if (c.sneak) c.fx(c.me, 'invisibility', 2);
          return;
        }
        if (c.light(c.at) < 6) {
          c.fx(c.me, 'night_vision', 13);
          c.fx(c.me, 'resistance', 3);
        }
        if (c.hp < c.maxHp / 2) c.fx(c.me, 'regeneration', 4);
        c.heal(
          c
            .folk(8)
            .slice(1)
            .find((f) => share(f) < 0.99),
          1,
        );
      });
    },
  ],
  [
    'HBC',
    'Machado das Florestas',
    'Securis Sylvarum',
    'Derruba de uma vez a árvore mirada, do pé à copa, e deixa os troncos no chão. Casa de madeira ele não toca: só árvore.',
    'Força que sabe distinguir a árvore da casa, e alcança até o último galho.',
    'A árvore tomba inteira para onde você olha: fica deitada no chão, tronco a tronco, e quem estiver no caminho sofre 2 por tronco, até 24.',
    16,
    8,
    (c) => {
      const base = c.is(c.spot, 'log') ? cell(c.spot) : c.find('log', 3, c.spot, 1)[0];
      if (!base) return c.fail('Mire uma árvore.');
      const wood = bare(c.type(base)).replace(/_log|_stem/, '');
      const crushed = new Set<string>();
      if (!c.inv) {
        const n = c.fell(base);
        if (n === 0) return c.fail('Isso não é uma árvore solta.');
        c.wear(n);
        return c.say(`${n} tronco(s).`);
      }
      let foot = cell(base);
      while (c.is(up(foot, -1), 'log')) foot = up(foot, -1);
      let h = 0;
      while (c.is(up(foot, h), 'log') && h < 24) h += 1;
      if (c.find('leaf', 4, up(foot, h), 1).length === 0) return c.fail('Isso não é uma árvore.');
      const x = Math.abs(c.look.x) > Math.abs(c.look.z);
      const step = x ? { x: Math.sign(c.look.x), z: 0 } : { x: 0, z: Math.sign(c.look.z) || 1 };
      for (let i = 0; i < h; i += 1) c.wipe(up(foot, i));
      for (let i = 0; i < h; i += 1) {
        const p = c.ground(plus(foot, step.x * i, 0, step.z * i), 3);
        for (const e of c.foes(1.8, plus(foot, step.x * i, 0, step.z * i))) {
          if (crushed.has(e.id)) continue;
          crushed.add(e.id);
          c.hurt(e, Math.min(24, h * 2));
        }
        if (!p || !c.turn(p, `${wood}_log`)) c.item(`${wood}_log`, up(foot));
        else c.after(0.5, () => c.setState(p, 'pillar_axis', x ? 'x' : 'z'));
      }
      c.sound('random.explode', 1.4);
      return undefined;
    },
  ],
  [
    'HBD',
    'Aclimatação',
    'Assuefactio Caelo',
    'Por 5 min, 15 s seguidos num ambiente o acostumam a ele por 4 min: na água, respirar; junto da lava, não queimar; no alto (acima de 120), cair devagar; no escuro, enxergar.',
    'O corpo aprende o céu sob o qual vive, e não outro.',
    'Acostuma os aliados a até 6 blocos ao ambiente em que você já está, na hora, por 60 s.',
    11,
    150,
    (c) => {
      const climate = (): string =>
        c.me.inWater
          ? 'water_breathing'
          : c.find('lava', 5, c.at, 1).length > 0
            ? 'fire_resistance'
            : c.at.y > 120
              ? 'slow_falling'
              : c.light(c.at) < 4
                ? 'night_vision'
                : '';
      if (c.inv) {
        const gift = climate();
        if (!gift) return c.fail('O ambiente aqui é ameno.');
        for (const f of c.folk(6)) c.fx(f, gift, 60);
        return;
      }
      let last = '';
      let stay = 0;
      c.every(3, 100, () => {
        const now = climate();
        stay = now !== '' && now === last ? stay + 1 : 0;
        last = now;
        if (stay !== 5) return;
        c.fx(c.me, now, 240);
        c.say(`Acostumado: ${now}.`);
      });
      return undefined;
    },
  ],
  [
    'HBE',
    'Exercício',
    'Exercitatio',
    'Por 3 min, treina a parte do corpo que você usar: a cada 8 pulos, Salto; a cada 8 golpes, Força; a cada 10 blocos quebrados, Pressa. Cada treino dura 40 s e sobe um grau por série, até três.',
    'O homem se fortalece por partes, e cada parte pelo seu próprio esforço.',
    'Descanso por partes: ficar sem pular, golpear e quebrar por 10 s cura 2, e assim por diante.',
    12,
    120,
    (c) => {
      if (c.inv) {
        let rest = 0;
        for (const deed of ['jump', 'strike', 'mine'] as const) {
          c.when(deed, 180, () => {
            rest = 0;
          });
        }
        return c.every(1, 180, () => {
          rest += 1;
          if (rest % 10 === 0) c.heal(c.me, 2);
        });
      }
      const drills = [
        ['jump', 8, 'jump_boost'],
        ['strike', 8, 'strength'],
        ['mine', 10, 'haste'],
      ] as const;
      for (const [deed, series, gift] of drills) {
        let n = 0;
        c.when(deed, 180, () => {
          n += 1;
          if (n % series === 0) c.fx(c.me, gift, 40, Math.min(3, n / series));
        });
      }
    },
  ],
  [
    'HBF',
    'Dar a Face ao Medo',
    'Metui Obviam',
    'Por 30 s, o que vem de frente mal o fere: golpe de quem você está olhando tira só um terço. Pelas costas, tira tudo.',
    'A coragem distingue: do medo que se encara sobra pouco, do que se foge sobra inteiro.',
    'Guarda das costas: o golpe que vem de trás é que tira só um terço.',
    14,
    28,
    (c) =>
      c.when('hurt', 30, (ev) => {
        if (!ev.e) return;
        const x = ev.e.location.x - c.at.x;
        const z = ev.e.location.z - c.at.z;
        const facing = (x * c.look.x + z * c.look.z) / Math.max(0.5, Math.hypot(x, z));
        if (c.inv ? facing < -0.2 : facing > 0.5) {
          ev.n /= 3;
          c.sound('random.anvil_land', 1.7);
        }
      }),
  ],
  [
    'HBG',
    'Ofício do Cão',
    'Canis Officium',
    'Ensina um ofício ao animal domado mais próximo, por 3 min, conforme o que você segura: espada, ataque (Força 2); escudo ou lingote, guarda (Resistência 3 e chama os inimigos); comida, enfermeiro (cura você 1 a cada 3 s se estiver a 6 blocos); outra coisa, batedor (Velocidade 2).',
    'Cada animal tem uma força, e o bom dono distingue para que serve.',
    'Dá folga a todos: os animais domados a até 12 blocos curam 10 e não atraem mais ninguém por 30 s, invisíveis.',
    11,
    60,
    (c) => {
      const pets = c.folk(12).filter((f) => f.isTamed);
      const pet = pets[0];
      if (!pet) return c.fail('Falta um animal domado.');
      if (c.inv) {
        for (const p of pets) {
          c.heal(p, 10);
          c.fx(p, 'invisibility', 30);
        }
        return;
      }
      const held = c.hand?.typeId ?? '';
      if (/sword|axe/.test(held)) {
        c.title(pet, '§cAtaque', 180);
        return c.fx(pet, 'strength', 180, 2);
      }
      if (/shield|ingot/.test(held)) {
        c.title(pet, '§9Guarda', 180);
        c.fx(pet, 'resistance', 180, 3);
        return c.every(4, 45, () => {
          const n = c.now(pet);
          for (const e of c.foes(8, n?.location ?? c.at)) c.provoke(e, n);
          return n !== null;
        });
      }
      if (/bread|apple|beef|pork|chicken|mutton|cod|carrot|wheat/.test(held)) {
        c.title(pet, '§aEnfermeiro', 180);
        return c.every(3, 60, () => {
          const n = c.now(pet);
          if (n && dist(n.location, c.at) < 6) c.heal(c.me, 1);
          return n !== null;
        });
      }
      c.title(pet, '§eBatedor', 180);
      c.fx(pet, 'speed', 180, 2);
      return undefined;
    },
  ],
  [
    'HBH',
    'Desbaste',
    'Raritas Sationis',
    'Na plantação a até 6 blocos, arranca uma planta verde sim, outra não, devolvendo a semente, e as que ficam amadurecem por inteiro.',
    'Quem quer fruto forte escolhe o que deixar e o que tirar.',
    'Preenche as falhas: nas fileiras a até 6 blocos, toda terra arada vazia entre duas plantas iguais recebe outra igual.',
    13,
    22,
    (c) => {
      const crops = c.find('crop', 6, c.at, 80).filter((p) => CROPS.test(c.type(p)));
      const seeds: Record<string, string> = {
        wheat: 'wheat_seeds',
        carrots: 'carrot',
        potatoes: 'potato',
        beetroot: 'beetroot_seeds',
      };
      if (c.inv) {
        let n = 0;
        for (const f of c.find('farmland', 6, up(c.at, -1), 80)) {
          const p = up(cell(f));
          if (!c.free(p)) continue;
          const twin = [
            [plus(p, 1, 0, 0), plus(p, -1, 0, 0)],
            [plus(p, 0, 0, 1), plus(p, 0, 0, -1)],
          ].find(([a, b]) => CROPS.test(c.type(a)) && c.type(a) === c.type(b));
          if (twin && c.turn(p, bare(c.type(twin[0])))) n += 1;
        }
        return n > 0
          ? c.say(`${n} falha(s) preenchida(s).`)
          : c.fail('Não há falhas entre iguais.');
      }
      const green = crops.filter((p) => !c.ripe(p));
      if (green.length < 2) return c.fail('Não há o que desbastar.');
      for (const p of green) {
        const q = cell(p);
        if (Math.abs(q.x + q.z) % 2 === 0) c.ripen(p, 7);
        else {
          const seed = seeds[bare(c.type(p))];
          if (c.wipe(p) && seed) c.give(seed);
        }
      }
      return undefined;
    },
  ],
  [
    'HBI',
    'Provado no Fogo',
    'Igne Probatum',
    'Junto do fogo ou da lava, a até 6 blocos, e com um carvão: quatro ferros brutos da mochila saem em cinco barras. O fogo separa a escória, e nada se perde.',
    'O ouro se prova no fogo, e o homem no cadinho da tribulação.',
    'Prova o ouro: três ouros brutos saem em quatro barras.',
    13,
    8,
    (c) => {
      const hearth = (['fire', 'lava', 'furnace'] as const).some(
        (g) => c.find(g, 6, c.at, 1).length > 0,
      );
      const camp = c.find(['minecraft:campfire', 'minecraft:magma'], 6, c.at, 1).length > 0;
      if (!hearth && !camp) return c.fail('Falta fogo por perto.');
      const [raw, n, out] = c.inv
        ? (['raw_gold', 3, 'gold_ingot'] as const)
        : (['raw_iron', 4, 'iron_ingot'] as const);
      const fuel = ['coal', 'charcoal'].find((f) => c.count(`minecraft:${f}`) > 0);
      if (!fuel || c.count(`minecraft:${raw}`) < n)
        return c.fail(`Falta carvão ou ${n} de ${raw}.`);
      c.take(fuel);
      c.take(raw, n);
      c.give(out, n + 1);
      c.circle('flame', c.at, 1);
      return undefined;
    },
  ],
  [
    'HBK',
    'Pedra de Amolar',
    'Cos',
    'Por 60 s, bata com a arma na pedra para afiá-la: cada batida soma 2 de dano aos próximos golpes, até 10. O fio dura oito golpes e se refaz na pedra.',
    'O instrumento se torna melhor pelo contato com o que é mais duro que ele.',
    'Bater com a ferramenta na pedra a endireita: 4 pontos por batida, até quinze vezes.',
    12,
    45,
    (c) => {
      let edge = 0;
      let left = 0;
      let taps = 0;
      c.when('tap', 60, (ev) => {
        if (!c.is(ev.at, 'stone') || (c.hand?.maxDurability ?? 0) === 0) return;
        c.spark('crit', up(ev.at));
        if (c.inv) {
          taps += 1;
          if (taps <= 15) c.repair(4);
          return;
        }
        edge = Math.min(10, edge + 2);
        left = 8;
        c.say(`Fio: +${edge}`);
      });
      if (!c.inv)
        c.when('strike', 60, (ev) => {
          if (left <= 0) return;
          ev.n += edge;
          left -= 1;
          if (left === 0) edge = 0;
        });
    },
  ],

  // ── HC·: virtue by Concordance ────────────────────────────────────────────
  [
    'HCB',
    'Levai as Cargas uns dos Outros',
    'Alter Alterius Onera',
    'Por 60 s, todo mal que chegar a você é dividido com o aliado mais próximo, a até 10 blocos: cada um o sofre pela metade do tempo.',
    'Levai as cargas uns dos outros, e assim cumprireis a lei de Cristo.',
    'Você leva sozinho: tira os males do aliado mais próximo e os toma para si, pela metade do tempo, e cura 6 dele.',
    12,
    45,
    (c) => {
      if (c.inv) {
        const f = c
          .folk(10)
          .slice(1)
          .find((x) => c.effects(x).some((y) => HARMFUL.test(y.id)));
        if (!f) return c.fail('Nenhum aliado carrega males.');
        for (const x of c.cleanse(f)) c.fx(c.me, x.id, Math.max(1, x.seconds / 2), x.level);
        return c.heal(f, 6);
      }
      let sharing = false;
      c.when('effect', 60, (ev) => {
        if (sharing || !HARMFUL.test(ev.type)) return;
        const f = c.folk(10)[1];
        if (!f) return;
        ev.stop();
        const { type } = ev;
        const half = Math.max(1, ev.n / 2);
        c.after(0, () => {
          sharing = true;
          c.fx(c.me, type, half);
          c.fx(f, type, half);
          sharing = false;
        });
      });
      return undefined;
    },
  ],
  [
    'HCC',
    'Segundo Salto',
    'Saltus Alter',
    'Por 90 s, agachar no ar dá um segundo salto, tão alto quanto o primeiro. Um por queda.',
    'A asa treinada concorda com o pé: onde um acaba, a outra começa.',
    'Agachar no ar arranca para a frente, rente, 8 blocos. Um por queda.',
    12,
    50,
    (c) => {
      let ready = true;
      c.every(0.5, 180, () => {
        if (c.me.onGround !== false) ready = true;
      });
      c.when('sneak', 90, () => {
        if (!ready || (c.me.onGround !== false && c.free(up(c.at, -1)) === false)) return;
        ready = false;
        if (c.inv) c.fling(c.me, { x: c.look.x, y: 0, z: c.look.z }, 1.7, 0.2);
        else c.fling(c.me, c.look, 0.25, 0.75);
        c.circle('snow', c.at, 0.8);
      });
    },
  ],
  [
    'HCD',
    'Banho de Sol',
    'Solis Lavacrum',
    'Fique 8 s parado ao sol, a céu aberto: a vida máxima cresce 8 por 5 min.',
    'O corpo e o céu se põem de acordo, e um guarda o que o outro dá.',
    'Banho de lua: 8 s parado ao luar dão Força 2 por 4 min.',
    11,
    150,
    (c) => {
      if (c.isDay === c.inv || c.skylight(up(c.at)) < 14 || c.sky !== 'Clear') {
        return c.fail(c.inv ? 'Falta luar sobre você.' : 'Falta sol sobre você.');
      }
      const bed = c.at;
      c.every(1, 9, (beat) => {
        if (dist(c.at, bed) > 0.6) {
          c.say('O banho foi interrompido.');
          return false;
        }
        c.spark('star', up(c.at, 2));
        if (beat < 8) return true;
        if (c.inv) c.fx(c.me, 'strength', 240, 2);
        else c.fx(c.me, 'health_boost', 300, 2);
        return false;
      });
      return undefined;
    },
  ],
  [
    'HCE',
    'Costas com Costas',
    'Tergo ad Tergum',
    'Por 60 s, com um aliado a até 4 blocos às suas costas, nada do que vem de trás o fere, e o que você golpeia à frente sofre 4 a mais. Virar-se para ele desfaz a guarda, até você se virar de novo.',
    'Dois homens de acordo não têm costas.',
    'Lado a lado: com um aliado a até 4 blocos ao seu lado, à direita ou à esquerda, os dois se curam 1 a cada 2 s.',
    14,
    55,
    (c) => {
      const mateAt = (behind: boolean): Being | undefined =>
        c
          .folk(4)
          .slice(1)
          .find((f) => {
            const x = f.location.x - c.at.x;
            const z = f.location.z - c.at.z;
            const far = Math.max(0.5, Math.hypot(x, z));
            const front = (x * c.look.x + z * c.look.z) / far;
            return far <= 4 && (behind ? front < -0.5 : Math.abs(front) <= 0.5);
          });
      if (c.inv) {
        return c.every(2, 30, () => {
          const mate = mateAt(false);
          if (mate) for (const f of [c.me, mate]) c.heal(f, 1);
        });
      }
      c.when('hurt', 60, (ev) => {
        if (!ev.e || !mateAt(true)) return;
        const x = ev.e.location.x - c.at.x;
        const z = ev.e.location.z - c.at.z;
        if (x * c.look.x + z * c.look.z < 0) ev.stop();
      });
      return c.when('strike', 60, (ev) => {
        if (mateAt(true)) ev.n += 4;
      });
    },
  ],
  [
    'HCF',
    'Ladainha',
    'Litaniae',
    'Por 90 s, cada feitiço que você conjurar é uma invocação, e os aliados a até 12 blocos respondem: todos curam 1 na primeira, 2 na segunda, 3 na terceira, até 6.',
    'A repetição comum grava na memória e fortalece a vontade.',
    'Cada invocação dura: os efeitos benéficos dos aliados ganham 10 s por feitiço que você conjurar.',
    13,
    90,
    (c) => {
      let n = 0;
      c.when('cast', 90, () => {
        n = Math.min(6, n + 1);
        for (const f of c.folk(12)) {
          if (!c.inv) c.heal(f, n);
          else
            for (const x of c.effects(f))
              if (!HARMFUL.test(x.id)) c.fx(f, x.id, x.seconds + 10, x.level);
        }
      });
    },
  ],
  [
    'HCG',
    'Junta de Bois',
    'Iugum Boum',
    'Cada par de animais da mesma espécie a até 10 blocos puxa com você: um grau de Pressa por par, até três, por 60 s.',
    'Dois bois sob o mesmo jugo puxam mais do que dois bois.',
    'Os animais sem par é que puxam: cada um dá Velocidade, um grau, até três, por 40 s.',
    11,
    50,
    (c) => {
      const herds = new Map<string, number>();
      for (const e of [...c.beasts(10), ...c.folk(10).filter((f) => f.isTamed)]) {
        herds.set(e.typeId, (herds.get(e.typeId) ?? 0) + 1);
      }
      const all = [...herds.values()];
      const n = all.reduce((sum, k) => sum + (c.inv ? k % 2 : Math.floor(k / 2)), 0);
      if (n === 0) return c.fail(c.inv ? 'Todos têm par.' : 'Falta um par de animais iguais.');
      c.fx(c.me, c.inv ? 'speed' : 'haste', c.inv ? 40 : 60, Math.min(3, n));
    },
  ],
  [
    'HCH',
    'Canavial',
    'Harundinetum',
    'Com uma cana da mochila, planta até oito pés na beira da água, a até 6 blocos: cana e água se querem, e pegam todos.',
    'A planta certa no lugar certo cresce por dez.',
    'Corta o canavial: colhe toda cana a até 7 blocos acima do primeiro nó, e o pé fica.',
    9,
    12,
    (c) => {
      const cane = 'minecraft:reeds';
      if (c.inv) {
        const cut = c.find([cane], 7, c.at, 60).filter((p) => c.type(up(p, -1)) === cane);
        if (cut.length === 0) return c.fail('Não há cana a cortar.');
        cut.sort((a, b) => b.y - a.y);
        for (const p of cut) if (c.wipe(p)) c.give('sugar_cane');
        return;
      }
      if (c.count('minecraft:sugar_cane') < 1) return c.fail('Falta uma cana.');
      const beds: Vec[] = [];
      for (const g of ['soil', 'sand'] as const) {
        for (const p of c.find(g, 6, up(c.at, -1), 80)) {
          const wet = SIDES.some((s) => c.is(plus(p, s.x, 0, s.z), 'water'));
          if (wet && c.free(up(p)) && beds.length < 8) beds.push(up(p));
        }
      }
      if (beds.length === 0) return c.fail('Falta beira de água livre.');
      c.take('sugar_cane');
      for (const p of beds) c.turn(p, 'reeds');
      return undefined;
    },
  ],
  [
    'HCI',
    'Couraça de Rocha',
    'Lorica Saxea',
    'Veste-se com os seus pedregulhos: gasta até 32 e cada oito viram dois corações de Absorção por 2 min. A cada golpe sofrido, uma pedra cai no chão.',
    'O corpo e a pedra concordam no peso.',
    'Couraça de gelo: gasta até quatro blocos de neve ou gelo da mochila, e quem o golpear por 60 s fica lento.',
    13,
    60,
    (c) => {
      if (c.inv) {
        const cold = ['snow', 'ice', 'packed_ice'].find((k) => c.count(`minecraft:${k}`) > 0);
        if (!cold) return c.fail('Falta neve ou gelo na mochila.');
        const n = Math.min(4, c.count(`minecraft:${cold}`));
        c.take(cold, n);
        return c.when('hurt', 60, (ev) => c.fx(ev.e, 'slowness', 3 + n, n + 1));
      }
      const n = Math.min(4, Math.floor(c.count('minecraft:cobblestone') / 8));
      if (n === 0 || !c.take('cobblestone', n * 8))
        return c.fail('São precisos ao menos 8 pedregulhos.');
      c.fx(c.me, 'absorption', 120, n);
      c.when('hurt', 120, () => c.item('cobblestone', c.at), n * 4);
      return undefined;
    },
  ],
  [
    'HCK',
    'Martelar no Compasso',
    'Malleus ad Numerum',
    'Junto de uma bigorna, a até 5 blocos, cada gesto é uma martelada por 25 s. Mantendo o compasso (perto de um segundo entre uma e outra), cada uma conserta 14 pontos do que você segura; fora dele, 2.',
    'O ferreiro bom não bate forte: bate igual.',
    'Junto de uma mesa de trabalho, o compasso é outro: cada gesto certo dá 1 de experiência.',
    12,
    30,
    (c) => {
      const post = c.inv ? ['minecraft:crafting_table'] : ['minecraft:anvil'];
      if (c.find(post, 5, c.at, 1).length === 0) {
        return c.fail(c.inv ? 'Falta uma bancada por perto.' : 'Falta uma bigorna por perto.');
      }
      let last = -1000;
      c.when('swing', 25, () => {
        const gap = Math.abs(c.clock - last);
        last = c.clock;
        const good = gap >= 14 && gap <= 28;
        c.sound('random.anvil_land', good ? 1.6 : 0.8);
        if (c.inv) {
          if (good) c.xp(1);
        } else c.repair(good ? 14 : 2);
      });
      return undefined;
    },
  ],

  // ── HD·: virtue against the grain ─────────────────────────────────────────
  [
    'HDB',
    'Subir com a Cruz',
    'Crucem Tollere',
    'Você carrega um peso: por até 3 min anda devagar. Se percorrer 50 blocos assim, ele cai, e você recebe 12 de vida, Resistência e Regeneração por 60 s.',
    'Quem quiser vir após mim tome a sua cruz: o contrário do alívio é o caminho para ele.',
    'O Cireneu: com um aliado a até 4 blocos, o peso não atrasa, bastam 25 blocos, e o dom é dos dois.',
    8,
    150,
    (c) => {
      let last = c.at;
      let way = 0;
      c.every(1, 180, () => {
        const mate = c.inv ? c.folk(4)[1] : undefined;
        if (c.inv && !mate) c.fx(c.me, 'slowness', 2, 2);
        if (!c.inv) c.fx(c.me, 'slowness', 2, 2);
        way += Math.min(8, dist(c.at, last)) * (mate ? 2 : 1);
        last = c.at;
        if (way < 50) return true;
        for (const f of mate ? [c.me, mate] : [c.me]) {
          c.heal(f, 12);
          c.fx(f, 'resistance', 60);
          c.fx(f, 'regeneration', 60);
        }
        c.unfx(c.me, 'slowness');
        c.say('Está cumprido o caminho.');
        return false;
      });
    },
  ],
  [
    'HDC',
    'A Humildade Desarma',
    'Humilitas Exarmat',
    'Por 40 s, inclinar-se (agachar) diante de um inimigo a até 6 blocos tira a força dele por 6 s; dois seguidos, também o passo.',
    'O anjo soberbo caiu por não se inclinar; o contrário da soberba vence o soberbo.',
    'Erguer-se depois de inclinado (levantar) empurra os inimigos a até 4 blocos com 4 de dano.',
    12,
    32,
    (c) => {
      let bows = 0;
      if (c.inv) {
        return c.when('stand', 40, () => {
          for (const e of c.foes(4)) {
            c.hurt(e, 4);
            c.push(e, c.at, 1.1);
          }
        });
      }
      c.when('sneak', 40, () => {
        const near = c.foes(6);
        if (near.length === 0) return;
        bows += 1;
        for (const e of near) {
          c.fx(e, 'weakness', 6, 4);
          if (bows % 2 === 0) c.fx(e, 'slowness', 6, 4);
        }
      });
    },
  ],
  [
    'HDD',
    'O Céu Contra Você',
    'Caelum Adversum',
    'Por 40 s, a cada 4 s o céu marca o chão onde você está, e 1,5 s depois um raio de luz cai ali. Saia a tempo: cada um evitado dá 2 de experiência, e os dez, mais 20. Ficar custa 4 de vida; e ao inimigo que estiver na marca, 10.',
    'A virtude se prova quando até o céu parece contrário.',
    'O céu mira nos outros: a cada 4 s, dez vezes, a marca aparece sob o inimigo mais próximo, a até 16 blocos. Quem ficar nela sofre 10; segure-o ali.',
    12,
    60,
    (c) => {
      let dodged = 0;
      c.every(4, 10, (beat) => {
        const prey = c.inv ? c.foes(16)[0]?.location : c.at;
        const at = prey && (c.ground(prey, 4) ?? prey);
        if (!at) return;
        c.circle('flame', at, 2);
        c.sound('note.bell', 0.6 + beat * 0.08);
        c.after(1.5, () => {
          c.beam('star', up(at, 14), at);
          for (const e of c.foes(2.2, at)) c.hurt(e, 10);
          if (c.inv) return;
          if (dist(c.at, at) <= 2.2) {
            c.bleed(4);
            return;
          }
          dodged += 1;
          c.xp(2);
          if (dodged === 10) c.xp(20);
        });
      });
    },
  ],
  [
    'HDE',
    'Punho Limpo',
    'Pugnis',
    'Por 40 s, de mão vazia, seu punho vale uma espada: 8 a mais, e cada terceiro golpe seguido derruba.',
    'O homem sem instrumento descobre que o corpo já era um.',
    'De mão vazia, você apara: cada golpe de perto fere 4 a menos.',
    12,
    34,
    (c) => {
      if (c.inv) {
        return c.when('hurt', 40, (ev) => {
          if (c.hand === null && ev.kind === 'entityAttack') ev.n = Math.max(0, ev.n - 4);
        });
      }
      let n = 0;
      c.when('strike', 40, (ev) => {
        if (c.hand !== null) return;
        ev.n += 8;
        n += 1;
        if (n % 3 === 0) {
          c.push(ev.e, c.at, 1.2, 0.5);
          c.fx(ev.e, 'slowness', 2, 8);
        }
      });
    },
  ],
  [
    'HDF',
    'Sete Vitórias',
    'Septem Victoriae',
    'Por 5 min, cada espécie diferente de inimigo que você vencer é um vício a menos: soma 1 aos seus golpes, até 7. Na sétima, 60 de experiência e vida cheia.',
    'A cada vício, a virtude contrária; e não se vence dois com o mesmo golpe.',
    'Cada espécie vencida o fere 1 a menos enquanto durar.',
    16,
    240,
    (c) => {
      const beaten = new Set<string>();
      c.when('kill', 300, (ev) => {
        const kind = bare(ev.e?.typeId ?? '');
        if (!kind || beaten.has(kind) || beaten.size >= 7) return;
        beaten.add(kind);
        c.say(`${beaten.size} de 7: ${kind}.`);
        if (beaten.size < 7) return;
        c.xp(60);
        c.heal(c.me, 40);
      });
      if (c.inv)
        c.when('hurt', 300, (ev) => {
          if (beaten.has(bare(ev.e?.typeId ?? ''))) ev.n = Math.max(0.5, ev.n - beaten.size);
        });
      else
        c.when('strike', 300, (ev) => {
          ev.n += beaten.size;
        });
    },
  ],
  [
    'HDG',
    'Domar pela Paciência',
    'Patientia Domare',
    'Escolha um inimigo e sofra dele três golpes sem revidar, em até 40 s: no terceiro ele desiste, e por 2 min anda ao seu lado e ataca os seus inimigos.',
    'A fera espera medo ou raiva; o contrário dos dois a desarma.',
    'Doma pela força: leve o inimigo mirado abaixo de um quarto da vida, em até 40 s, e ele se rende por 2 min.',
    17,
    60,
    (c) => {
      const e = c.foe();
      if (!e) return c.fail('Escolha a fera.');
      let blows = 0;
      let won = false;
      const win = (): void => {
        if (won) return;
        won = true;
        c.say('Manso.');
        c.circle('heart', up(c.now(e)?.location ?? c.at), 0.8);
        c.heal(c.now(e), 10);
        c.when('hurt', 120, (ev) => ev.e?.id === e.id && ev.stop());
        c.when('strike', 120, (ev) => ev.e?.id === e.id && ev.stop());
        c.every(3, 40, () => {
          const n = c.now(e);
          if (!n) return false;
          const foe = c.foes(12).find((f) => f.id !== e.id);
          if (foe) {
            c.provoke(n, foe);
            if (dist(n.location, foe.location) < 4) c.hurt(foe, 4);
          } else if (dist(n.location, c.at) > 5) c.pull(n, c.at, 0.7);
          return true;
        });
      };
      c.when('strike', 40, (ev) => {
        if (won || ev.e?.id !== e.id) return;
        if (c.inv && share(ev.e) < 0.25) {
          ev.stop();
          win();
        } else if (!c.inv) {
          blows = 0;
          c.say('Você perdeu a paciência.');
        }
      });
      if (!c.inv)
        c.when('hurt', 40, (ev) => {
          if (won || ev.e?.id !== e.id) return;
          blows += 1;
          if (blows >= 3) win();
        });
      return undefined;
    },
  ],
  [
    'HDH',
    'O Deserto Florescerá',
    'Florebit Solitudo',
    'A areia e a terra seca a até 5 blocos do ponto mirado viram relva, e nela brotam mato e flores.',
    'O deserto e a terra árida se alegrarão: a vida posta contra a secura.',
    'A relva a até 4 blocos seca: vira terra dura e mato morto, e quem andar ali não terá onde se esconder.',
    16,
    18,
    (c) => {
      const dry = c.inv
        ? c.find(['minecraft:grass_block'], 4, c.spot, 40)
        : c.find(
            [
              'minecraft:sand',
              'minecraft:red_sand',
              'minecraft:coarse_dirt',
              'minecraft:dirt',
              'minecraft:deadbush',
            ],
            5,
            c.spot,
            48,
          );
      let n = 0;
      dry.forEach((p, i) => {
        if (c.type(p).endsWith('deadbush')) {
          c.wipe(p);
          return;
        }
        if (!c.free(up(p)) || !c.turn(p, c.inv ? 'coarse_dirt' : 'grass_block')) return;
        n += 1;
        if (c.inv) {
          if (i % 6 === 0) c.turn(up(p), 'deadbush');
        } else if (i % 3 === 0)
          c.turn(up(p), i % 9 === 0 ? 'poppy' : i % 9 === 3 ? 'dandelion' : 'short_grass');
      });
      return n > 0 ? undefined : c.fail(c.inv ? 'Não há relva ali.' : 'Não há deserto ali.');
    },
  ],
  [
    'HDI',
    'Aço Temperado',
    'Chalybs Temperatus',
    'Em 60 s, passe pelo fogo (estar em chamas ou a 3 blocos da lava) e depois entre na água em até 12 s: a arma sai temperada e fere 7 a mais por 2 min.',
    'Do quente para o frio, sem meio termo: assim o ferro vira aço.',
    'Da água para o fogo: a ferramenta sai flexível, com Pressa 2 por 2 min.',
    12,
    90,
    (c) => {
      let step = -1000;
      c.say(c.inv ? 'Primeiro a água.' : 'Primeiro o fogo.');
      c.every(0.5, 120, () => {
        const hot = c.me.onFire === true || c.find('lava', 3, c.at, 1).length > 0;
        const wet = c.me.inWater === true;
        const [first, second] = c.inv ? [wet, hot] : [hot, wet];
        if (first) {
          step = c.clock;
          if (!second) return true;
        }
        if (!second || Math.abs(c.clock - step) > 240) return true;
        c.sound('random.fizz');
        c.say('Temperado.');
        if (c.inv) c.fx(c.me, 'haste', 120, 2);
        else {
          c.when('strike', 120, (ev) => {
            ev.n += 7;
          });
        }
        return false;
      });
    },
  ],
  [
    'HDK',
    'Golpe de Escudo',
    'Scuti Ictus',
    'Por 45 s, com o escudo na mão secundária, cada gesto é uma pancada com ele: 5 de dano e tontura de 3 s em quem estiver a até 3 blocos à frente.',
    'O instrumento de defender, virado ao contrário, também ataca.',
    'Com o escudo na mão secundária, agachar devolve o próximo projétil, a cada vez.',
    12,
    38,
    (c) => {
      const shielded = (): boolean => c.off?.typeId === 'minecraft:shield';
      if (!shielded()) return c.fail('Falta o escudo na outra mão.');
      if (c.inv) {
        return c.when('hurt', 45, (ev) => {
          if (ev.kind !== 'projectile' || !c.sneak || !shielded()) return;
          ev.stop();
          c.hurt(ev.e, ev.n * 1.5);
          c.sound('random.anvil_land', 2);
        });
      }
      c.when('swing', 45, () => {
        if (!shielded()) return;
        for (const e of c.foes(2.4, c.ahead(2))) {
          c.hurt(e, 5);
          c.fx(e, 'slowness', 3, 5);
          c.fx(e, 'nausea', 3);
        }
        c.wear(1, 'off');
      });
      return undefined;
    },
  ],

  // ── HE·: virtue at its Beginning ──────────────────────────────────────────
  [
    'HEB',
    'Três Boas Obras',
    'Tria Bona Opera',
    'Um propósito para os próximos 5 min: tocar um animal ou aldeão, plantar alguma coisa e pôr uma tocha. Cumpridas as três, 40 de experiência, vida cheia e 40 de mana.',
    'A virtude começa por um propósito pequeno e cumprido hoje.',
    'Três renúncias por 2 min: não golpear, não pular, não comer. Cada uma guardada até o fim dá 12 de experiência.',
    7,
    300,
    (c) => {
      const left = c.inv
        ? new Set(['golpear', 'pular', 'comer'])
        : new Set(['tocar', 'plantar', 'iluminar']);
      const mark = (deed: string): void => {
        if (!left.delete(deed)) return;
        c.say(c.inv ? `Perdida: ${deed}.` : `Feito: ${deed}. Falta(m) ${left.size}.`);
        if (c.inv || left.size > 0) return;
        c.xp(40);
        c.heal(c.me, 40);
        c.addMana(40);
      };
      if (c.inv) {
        c.when('strike', 120, () => mark('golpear'));
        c.when('jump', 120, () => mark('pular'));
        c.when('eat', 120, () => mark('comer'));
        return c.after(119, () => {
          c.xp(left.size * 12);
          c.say(`${left.size} guardada(s).`);
        });
      }
      c.when('meet', 300, () => mark('tocar'));
      c.when('place', 300, (ev) => {
        if (/sapling|wheat|carrots|potatoes|beetroot|flower|poppy|dandelion/.test(ev.type))
          mark('plantar');
        if (/torch|lantern/.test(ev.type)) mark('iluminar');
      });
    },
  ],
  [
    'HEC',
    'Cada Vez Mais Alto',
    'Excelsior',
    'Por 4 min, cada bloco que você subir acima do ponto mais alto já alcançado dá 1 de experiência e cura meio ponto. Descer não tira nada; repetir não dá nada.',
    'A escada dos anjos tem um primeiro degrau, e todos os outros são ele de novo.',
    'Cada vez mais fundo: conta os blocos descidos abaixo do ponto mais baixo.',
    10,
    150,
    (c) => {
      let best = c.at.y;
      let sum = 0;
      c.every(1, 240, () => {
        const gain = Math.floor(c.inv ? best - c.at.y : c.at.y - best);
        if (gain < 1 || c.me.onGround === false) return;
        best = c.at.y;
        sum += gain;
        c.xp(Math.min(20, gain));
        c.heal(c.me, gain / 2);
        c.say(`${sum} bloco(s).`);
      });
    },
  ],
  [
    'HED',
    'Chuva Criadeira',
    'Pluvia Fecunda',
    'Por 90 s, enquanto chover, toda planta sob o céu aberto a até 8 blocos avança um estágio a cada 15 s. Com o céu limpo, espera a chuva por até 90 s.',
    'O céu dá a primeira água, e a força da planta começa ali.',
    'Vale o sol: de dia e sem nuvens, um estágio a cada 20 s às que estão a céu aberto.',
    13,
    80,
    (c) => {
      const field = c.at;
      c.every(c.inv ? 20 : 15, c.inv ? 5 : 6, () => {
        const good = c.inv ? c.isDay && c.sky === 'Clear' : c.sky !== 'Clear';
        if (!good) return;
        for (const p of c.find('crop', 8, field, 60)) if (c.skylight(up(p)) > 13) c.ripen(p, 1);
      });
      if (c.find('crop', 8, field, 1).length === 0) return c.fail('Não há plantas aqui.');
      return undefined;
    },
  ],
  [
    'HEE',
    'Boneco de Treino',
    'Palus Exercitatorius',
    'Ergue à sua frente um boneco por 45 s. Cada golpe nele ensina 1 de experiência, e a cada dez seguidos você ganha 60 s de Força, um grau por série, até três.',
    'Antes da guerra, a estaca: o soldado começa batendo na madeira.',
    'O boneco bate de volta: por 45 s, estar a 3 blocos dele e agachar 1 s antes de cada batida (a cada 4 s) dá Resistência; errar custa 1 de vida.',
    12,
    60,
    (c) => {
      const post = c.ally('armor_stand', c.ground(c.ahead(2), 2), 45);
      if (!post) return c.fail('Não há onde fincar o boneco.');
      if (c.inv) {
        let good = 0;
        return c.every(4, 11, (beat) => {
          if (beat === 0 || dist(c.at, post.location) > 3.5) return;
          c.sound('random.anvil_land', 1.2);
          if (c.sneak) {
            good = Math.min(3, good + 1);
            c.fx(c.me, 'resistance', 30, good);
          } else c.bleed(1);
        });
      }
      let n = 0;
      c.when('strike', 45, (ev) => {
        if (ev.e?.id !== post.id) return;
        ev.stop();
        n += 1;
        c.xp(1);
        c.spark('crit', up(post.location));
        if (n % 10 === 0) c.fx(c.me, 'strength', 60, Math.min(3, n / 10));
      });
      return undefined;
    },
  ],
  [
    'HEF',
    'História ao Pé do Fogo',
    'Fabula ad Focum',
    'Junto de uma fogueira, a até 5 blocos, fique 10 s parado contando uma história: você e todos os que estiverem em volta dela levam Força, Velocidade e Resistência por 2 min.',
    'A primeira escola da coragem foi uma história ouvida no escuro.',
    'História de assombração: ao fim dos 10 s, todo inimigo a até 16 blocos fica com medo: fraco e lento por 15 s.',
    11,
    100,
    (c) => {
      const fires = ['minecraft:campfire', 'minecraft:soul_campfire'];
      const hearth = c.find(fires, 5, c.at, 1)[0];
      if (!hearth) return c.fail('Falta uma fogueira por perto.');
      const seat = c.at;
      c.every(1, 11, (beat) => {
        if (dist(c.at, seat) > 1) {
          c.say('A história ficou pela metade.');
          return false;
        }
        if (beat % 2 === 0) c.spark('note', up(c.at, 2));
        if (beat < 10) return true;
        if (c.inv) {
          for (const e of c.foes(16)) {
            c.fx(e, 'weakness', 15, 3);
            c.fx(e, 'slowness', 15, 3);
          }
        } else {
          for (const f of c.folk(7, hearth)) {
            for (const g of ['strength', 'speed', 'resistance']) c.fx(f, g, 120);
          }
        }
        return false;
      });
      return undefined;
    },
  ],
  [
    'HEG',
    'Colheita Perene',
    'Messis Perennis',
    'Colhe tudo o que está maduro a até 7 blocos, e a planta não volta à semente: recua só até a metade, e a próxima colheita vem em metade do tempo.',
    'O que nasce de boa raiz recomeça sempre do meio, nunca do nada.',
    'Colheita de uma vez: tira o dobro de cada planta madura, mas arranca a raiz.',
    15,
    16,
    (c) => {
      const fruit: Record<string, readonly [string, number]> = {
        wheat: ['wheat', 1],
        carrots: ['carrot', 2],
        potatoes: ['potato', 2],
        beetroot: ['beetroot', 1],
        nether_wart: ['nether_wart', 3],
        sweet_berry_bush: ['sweet_berries', 3],
      };
      let n = 0;
      for (const p of c.find('crop', 7, c.at, 60)) {
        const kind = bare(c.type(p));
        const yields = fruit[kind];
        if (!yields || !c.ripe(p)) continue;
        if (c.inv) {
          if (!c.wipe(p)) continue;
        } else if (!c.ripen(p, kind === 'nether_wart' || kind.includes('berry') ? -1 : -3))
          continue;
        c.item(yields[0], p, yields[1] * (c.inv ? 2 : 1));
        n += 1;
      }
      return n > 0 ? c.say(`${n} colhida(s).`) : c.fail('Nada maduro por perto.');
    },
  ],
  [
    'HEH',
    'Bom Começo',
    'Bonum Principium',
    'Por 3 min, as próximas doze sementes que você plantar já nascem crescidas pela metade.',
    'Metade da obra é começar bem.',
    'Cada uma das próximas doze que você plantar cura 1 de você e dá 1 de experiência.',
    10,
    60,
    (c) => {
      let left = 12;
      c.when('place', 180, (ev) => {
        if (left <= 0 || !CROPS.test(ev.type)) return;
        left -= 1;
        if (c.inv) {
          c.heal(c.me, 1);
          c.xp(1);
        } else c.after(0.5, () => c.ripen(ev.at, 3));
      });
    },
  ],
  [
    'HEI',
    'Alicerce',
    'Fundamentum',
    'Risca com seus pedregulhos o alicerce de uma casa: um retângulo no chão, com você num canto e o ponto mirado no outro.',
    'A casa sobre a rocha começa pela primeira fiada.',
    'Preenche o piso do mesmo retângulo, com as tábuas ou pedras que você segura, até 60 blocos.',
    9,
    5,
    (c) => {
      const a = cell(c.at);
      const b = cell(c.spot);
      const [x0, x1] = [Math.min(a.x, b.x), Math.max(a.x, b.x)];
      const [z0, z1] = [Math.min(a.z, b.z), Math.max(a.z, b.z)];
      if (x1 - x0 < 2 || z1 - z0 < 2) return c.fail('Mire o canto oposto, em diagonal.');
      const stuff = c.inv ? bare(c.hand?.typeId ?? '') : 'cobblestone';
      if (
        !/planks|stone|brick|slate|andesite|diorite|granite/.test(stuff) ||
        /slab|stairs|wall|pickaxe|sword|axe|hoe|shovel/.test(stuff)
      ) {
        return c.fail('Segure tábuas ou pedras.');
      }
      let n = 0;
      for (let x = x0; x <= x1; x += 1) {
        for (let z = z0; z <= z1; z += 1) {
          const edge = x === x0 || x === x1 || z === z0 || z === z1;
          if (n >= 60 || (!edge && !c.inv)) continue;
          const g = c.ground({ x, y: a.y, z }, 3);
          const p = g && (c.inv ? up(cell(g), -1) : cell(g));
          if (!p || sameCell(p, a) || c.type(p).endsWith(stuff)) continue;
          if (c.inv && !(c.is(p, 'soil') || c.is(p, 'stone') || c.is(p, 'sand'))) continue;
          if (!c.take(stuff))
            return n > 0 ? c.say('Acabou o material.') : c.fail('Falta material.');
          if (c.turn(p, stuff)) n += 1;
          else c.give(stuff);
        }
      }
      return n > 0 ? c.say(`${n} bloco(s) assentado(s).`) : c.fail('Não há onde assentar.');
    },
  ],
  [
    'HEK',
    'Saque Rápido',
    'Ensis Celeriter Stringere',
    'Por 60 s, o golpe dado até 1 s depois de trocar de item na barra soma 7: é a lâmina que sai da bainha já cortando.',
    'A força do instrumento está toda no primeiro instante de uso.',
    'Guardar com cuidado: cada vez que você troca de item, o que passa para a mão recupera 2 pontos.',
    11,
    50,
    (c) => {
      let drawn = -1000;
      let n = 0;
      c.when('slot', 60, () => {
        drawn = c.clock;
        n += 1;
        if (c.inv && n <= 25) c.after(0.5, () => c.repair(2));
      });
      if (!c.inv)
        c.when('strike', 60, (ev) => {
          if (Math.abs(c.clock - drawn) > 20) return;
          ev.n += 7;
          drawn = -1000;
          c.spark('crit', up(ev.at));
        });
    },
  ],

  // ── HF·: virtue in the Mean ───────────────────────────────────────────────
  [
    'HFB',
    'Contas do Terço',
    'Grana Rosarii',
    'Por 5 min, cada vez que você se inclina (agachar) passa uma conta. A cada dez contas, você e os aliados a até 10 blocos curam 6; ao fim de cinco dezenas, Regeneração 2 e Resistência por 2 min.',
    'Entre o pedido e a graça, a Mãe; entre uma conta e outra, a constância.',
    'Reza por quem não reza: cada dezena tira um mal de cada aliado e dá 8 de experiência a você.',
    10,
    240,
    (c) => {
      let beads = 0;
      c.when('sneak', 300, () => {
        beads += 1;
        if (beads % 10 !== 0) return c.say(`${beads % 10} · ${Math.floor(beads / 10) + 1}ª dezena`);
        c.sound('block.bell.hit', 1.5);
        for (const f of c.folk(10)) {
          if (!c.inv) c.heal(f, 6);
          else if (f.id !== c.me.id) {
            const ill = c.effects(f).find((x) => HARMFUL.test(x.id));
            if (ill) c.unfx(f, ill.id);
          }
        }
        if (c.inv) c.xp(8);
        if (beads < 50) return;
        for (const f of c.folk(10)) {
          c.fx(f, 'regeneration', 120, 2);
          c.fx(f, 'resistance', 120);
        }
        c.end();
      });
    },
  ],
  [
    'HFC',
    'Último Chão Firme',
    'Ultimum Solum Firmum',
    'Por 3 min, um anjo guarda na memória o último chão em que você pisou: se você cair mais de 6 blocos, ele o devolve lá, ileso. Três vezes.',
    'Entre o pé que escorrega e o fundo há um meio, e é nele que o anjo trabalha.',
    'Prudência na beira: diante de uma queda de 4 blocos ou mais, você é puxado um passo para trás. Pular desliga por 3 s.',
    15,
    90,
    (c) => {
      let safe = c.at;
      if (c.inv) {
        let bold = 0;
        c.when('jump', 180, () => {
          bold = 6;
        });
        return c.every(0.5, 360, () => {
          bold -= 1;
          const edge = c.ahead(0.8);
          const deep = [-1, -2, -3, -4].every((h) => c.free(up(edge, h)));
          if (bold > 0 || !deep || c.me.onGround === false) return;
          c.fling(c.me, { x: c.look.x, y: 0, z: c.look.z }, -0.5, 0.05);
        });
      }
      let left = 3;
      c.every(0.5, 360, () => {
        const under = up(c.at, -0.6);
        if (c.me.onGround !== false && !c.free(under)) {
          safe = c.at;
          return true;
        }
        if (safe.y - c.at.y < 6 || !c.move(c.me, safe)) return true;
        c.fx(c.me, 'slow_falling', 2);
        left -= 1;
        c.say(`Restam ${left}.`);
        return left > 0;
      });
      return undefined;
    },
  ],
  [
    'HFD',
    'Sesta',
    'Meridiatio',
    'No meio do dia (das 10 às 15), à sombra de uma árvore, fique 10 s quieto: Regeneração por 20 s, Pressa 2 por 4 min e fome cheia pela metade.',
    'O dia tem um meio, e a virtude sabe parar nele.',
    'Sesta do rebanho: os animais a até 12 blocos dormem 15 s à sombra e acordam curados por inteiro.',
    9,
    300,
    (c) => {
      const shade = c.find('leaf', 6, up(c.at, 4), 1).length > 0;
      if (c.time < 4000 || c.time > 9000 || !shade)
        return c.fail('Falta o meio do dia ou a sombra de uma árvore.');
      if (c.inv) {
        const herd = c.beasts(12);
        if (herd.length === 0) return c.fail('Não há rebanho.');
        for (const e of herd) c.fx(e, 'slowness', 15, 9);
        return c.after(15, () => {
          for (const e of herd) c.heal(e, 40);
        });
      }
      const bed = c.at;
      c.every(1, 10, (beat) => {
        if (dist(c.at, bed) > 0.6) return false;
        if (beat < 9) return true;
        c.fx(c.me, 'regeneration', 20);
        c.fx(c.me, 'haste', 240, 2);
        c.feed(Math.max(0, 10 - c.food));
        return false;
      });
      return undefined;
    },
  ],
  [
    'HFE',
    'Dar o Exemplo',
    'Exemplo Docere',
    'Por 60 s, os aliados a até 12 blocos aprendem com o que você faz: seu golpe lhes dá Força; seu pulo, Salto; agachar, Resistência; quebrar um bloco, Pressa. Dura 8 s cada vez.',
    'Entre o mestre e o aprendiz não há palavra que valha um gesto.',
    'Você aprende com eles: cada vez que um aliado ferir ou for ferido, você ganha Força ou Resistência por 8 s.',
    13,
    45,
    (c) => {
      if (c.inv) {
        return c.when('wound', 60, (ev) => {
          if (ev.e?.isHostile) c.fx(c.me, 'strength', 8, 2);
          else c.fx(c.me, 'resistance', 8, 2);
        });
      }
      if (c.folk(12).length < 2) return c.fail('Falta quem aprenda.');
      const lessons = [
        ['strike', 'strength'],
        ['jump', 'jump_boost'],
        ['sneak', 'resistance'],
        ['mine', 'haste'],
      ] as const;
      for (const [deed, gift] of lessons) {
        c.when(deed, 60, () => {
          for (const f of c.folk(12).slice(1)) c.fx(f, gift, 8, 2);
        });
      }
      return undefined;
    },
  ],
  [
    'HFF',
    'A Coragem é um Meio',
    'Fortitudo in Medio',
    'Por 60 s, com um a três inimigos a até 8 blocos, Força 2 e Resistência 2. Nenhum, é covardia; mais de três, é temeridade: nada.',
    'Aristóteles: a coragem está entre o medo e a audácia, e a imaginação erra para os dois lados.',
    'Só nos extremos: sem nenhum inimigo, Velocidade 2; com cinco ou mais, Resistência 3.',
    14,
    50,
    (c) =>
      c.every(1, 60, () => {
        const n = c.foes(8).length;
        if (c.inv) {
          if (n === 0) c.fx(c.me, 'speed', 2, 2);
          else if (n >= 5) c.fx(c.me, 'resistance', 2, 3);
          return;
        }
        if (n < 1 || n > 3) return;
        c.fx(c.me, 'strength', 2, 2);
        c.fx(c.me, 'resistance', 2, 2);
      }),
  ],
  [
    'HFG',
    'Tosquia',
    'Tonsura Ovium',
    'Tosquia de uma vez todas as ovelhas a até 10 blocos, e a lã vem para as suas mãos.',
    'Entre o frio do homem e o calor da ovelha há a lã, que não fere ninguém.',
    'Ordenha: cada vaca ou cabra a até 8 blocos dá leite, que limpa você e os aliados a 6 blocos de todo mal e sacia 2 por animal.',
    9,
    40,
    (c) => {
      if (c.inv) {
        const cows = c.beasts(8).filter((e) => /cow|goat|mooshroom/.test(e.typeId) && !e.isBaby);
        if (cows.length === 0) return c.fail('Falta vaca ou cabra por perto.');
        for (const f of c.folk(6)) c.cleanse(f);
        return c.feed(Math.min(10, cows.length * 2));
      }
      const flock = c.beasts(10).filter((e) => e.typeId.endsWith('sheep') && !e.isBaby);
      const n = flock.filter((e) => c.shear(e)).length;
      return n > 0 ? c.say(`${n} ovelha(s).`) : c.fail('Nenhuma ovelha com lã por perto.');
    },
  ],
  [
    'HFH',
    'Cogumelos da Sombra',
    'Fungi Umbrae',
    'Na penumbra (luz até 12) junto de troncos, nascem até seis cogumelos na terra livre a até 6 blocos.',
    'Entre a árvore morta e a nova vive o cogumelo, que faz de uma a outra.',
    'Uma sopa: gasta dois cogumelos, da mochila ou do chão a até 6 blocos, e sacia 8 e cura 4.',
    10,
    22,
    (c) => {
      const kinds = ['brown_mushroom', 'red_mushroom'];
      if (c.inv) {
        const wild = c.find(
          kinds.map((k) => `minecraft:${k}`),
          6,
          c.at,
          2,
        );
        let n = 0;
        for (const k of kinds) if (n < 2 && c.count(`minecraft:${k}`) > 0 && c.take(k)) n += 1;
        for (const p of wild) if (n < 2 && c.wipe(p)) n += 1;
        if (n < 2) return c.fail('São precisos dois cogumelos.');
        c.feed(8);
        return c.heal(c.me, 4);
      }
      const log = c.find('log', 6, c.at, 1)[0];
      if (!log || c.light(up(c.at)) > 12) return c.fail('Falta sombra ou falta um tronco.');
      const beds = c
        .find('soil', 5, log, 60)
        .map((p) => up(p))
        .filter((p) => c.free(p) && c.light(p) <= 12);
      let n = 0;
      for (let i = 0; i < beds.length && n < 6; i += 4) {
        if (c.turn(beds[i], kinds[n % 2] ?? 'brown_mushroom')) n += 1;
      }
      return n > 0 ? undefined : c.fail('Falta terra livre à sombra.');
    },
  ],
  [
    'HFI',
    'Olaria',
    'Ars Figlina',
    'Junto do fogo, a até 6 blocos, coze até 16 bolas de argila da mochila em tijolos.',
    'O barro está entre a terra e a água, e o fogo o faz passar a pedra.',
    'Taipa: quatro terras e um trigo da mochila viram quatro barros compactados, até 16.',
    9,
    10,
    (c) => {
      if (c.inv) {
        const n = Math.min(
          4,
          Math.floor(c.count('minecraft:dirt') / 4),
          c.count('minecraft:wheat'),
        );
        if (n === 0) return c.fail('Faltam terra e trigo.');
        c.take('dirt', n * 4);
        c.take('wheat', n);
        return c.give('packed_mud', n * 4);
      }
      const hot = (['fire', 'lava', 'furnace'] as const).some(
        (g) => c.find(g, 6, c.at, 1).length > 0,
      );
      if (!hot && c.find(['minecraft:campfire'], 6, c.at, 1).length === 0)
        return c.fail('Falta fogo por perto.');
      const n = Math.min(16, c.count('minecraft:clay_ball'));
      if (n === 0 || !c.take('clay_ball', n)) return c.fail('Falta argila.');
      return c.give('brick', n);
    },
  ],
  [
    'HFK',
    'Duas Mãos no Cabo',
    'Utraque Manu',
    'Por 40 s, com a mão secundária vazia, você segura a arma com as duas: 5 de dano a mais e o golpe empurra.',
    'O cabo é o meio entre a força e a lâmina; quanto mais mão nele, mais força passa.',
    'Mão e meia: com a secundária ocupada, a cada três golpes seus um atinge também quem estiver a 3 blocos do alvo.',
    11,
    34,
    (c) => {
      let n = 0;
      c.when('strike', 40, (ev) => {
        const free = c.off === null;
        if (!c.inv) {
          if (!free || c.hand === null) return;
          ev.n += 5;
          return c.push(ev.e, c.at, 0.7);
        }
        if (free) return;
        n += 1;
        if (n % 3 === 0) for (const e of c.foes(3, ev.at)) if (e.id !== ev.e?.id) c.hurt(e, ev.n);
      });
    },
  ],

  // ── HG·: virtue unto the End ──────────────────────────────────────────────
  [
    'HGB',
    'Dar a Vida pelos Amigos',
    'Animam Suam Ponere',
    'Você dá a vida toda, menos um coração: cada aliado a até 20 blocos se cura por inteiro e fica livre de todo mal. Não vale com menos de 8 de vida.',
    'Ninguém tem maior amor do que aquele que dá a vida pelos seus amigos.',
    'Dá o sustento: sua fome vai a 2, e cada aliado cura metade do que você tinha.',
    16,
    90,
    (c) => {
      const others = c.folk(20).slice(1);
      if (others.length === 0) return c.fail('Não há por quem.');
      if (c.inv) {
        if (c.food < 6) return c.fail('Você já não tem o que dar.');
        const had = c.food;
        c.feed(2 - had);
        for (const f of others) c.heal(f, had / 2);
        return;
      }
      if (c.hp < 8) return c.fail('Falta vida para dar.');
      c.bleed(c.hp - 2);
      for (const f of others) {
        c.heal(f, 200);
        c.cleanse(f);
        c.beam('heart', c.at, f.location);
      }
      return undefined;
    },
  ],
  [
    'HGC',
    'Nos Ombros',
    'In Humeris',
    'Carrega nos ombros o aliado ou animal mirado, a até 4 blocos, por até 60 s: vai aonde você for, sem que ninguém o fira. Agachar o põe no chão, curado em 8.',
    'Cristóvão carregou até a outra margem quem pesava mais do que o mundo.',
    'Carrega o inimigo mirado por até 10 s, sem que ele bata, e agachar o larga à sua frente com força.',
    14,
    20,
    (c) => {
      const kind = c.aim && !c.aim.isHostile ? c.aim : (c.folk(4)[1] ?? c.beasts(4)[0]);
      const load = c.inv ? c.foe(5) : kind;
      if (!load) return c.fail('Falta a quem carregar.');
      const secs = c.inv ? 10 : 60;
      let down = false;
      c.after(1, () =>
        c.when('sneak', secs, () => {
          if (down) return;
          down = true;
          const n = c.now(load);
          c.move(n, c.ground(c.ahead(1.5), 2) ?? c.at);
          if (c.inv) c.fling(n, c.look, 1.6, 0.4);
          else c.heal(n, 8);
          c.end();
        }),
      );
      c.every(0.5, secs * 2, () => {
        const n = c.now(load);
        if (!n || down) return false;
        c.move(n, up(c.at, 2.1));
        c.fx(n, 'slow_falling', 2);
        c.fx(n, c.inv ? 'weakness' : 'resistance', 2, 5);
        return true;
      });
      return undefined;
    },
  ],
  [
    'HGD',
    'Até o Sol se Pôr',
    'Usque ad Occasum',
    'Força e Pressa que duram exatamente até o pôr do sol. Conjurado de manhã, dura quase o dia; à tarde, custa o mesmo e dura pouco.',
    'Trabalhai enquanto é dia: a virtude mede o seu fim pelo sol.',
    'Resistência e Visão Noturna que duram exatamente até o nascer do sol.',
    20,
    300,
    (c) => {
      const end = c.inv ? 23500 : 12000;
      const now = c.time;
      if (c.dim !== 'overworld' || (c.inv ? now < 12000 : now >= 12000)) {
        return c.fail(c.inv ? 'Só de noite.' : 'Só de dia.');
      }
      const secs = Math.round((end - now) / 20);
      if (secs < 5) return c.fail('Já é tarde.');
      c.fx(c.me, c.inv ? 'resistance' : 'strength', secs);
      c.fx(c.me, c.inv ? 'night_vision' : 'haste', secs);
      return c.say(`${Math.floor(secs / 60)} min ${secs % 60} s.`);
    },
  ],
  [
    'HGE',
    'Terminar o que Começou',
    'Coeptum Perficere',
    'Por 60 s, uma luta por vez: derrotar um inimigo sem ter tocado em outro desde o primeiro golpe nele cura 5 e dá 6 de experiência. Trocar de alvo no meio custa 1 de vida.',
    'Combati o bom combate, terminei a carreira: a virtude do homem se vê no fim.',
    'Saber largar: o inimigo que você feriu e deixou em paz por 8 s desiste, vai embora e não volta por 30 s; cada um dá 3 de experiência.',
    12,
    50,
    (c) => {
      if (c.inv) {
        const truce = new Map<string, number>();
        c.when('strike', 60, (ev) => {
          if (ev.e?.isHostile) truce.set(ev.e.id, c.clock);
        });
        return c.every(1, 90, () => {
          for (const e of c.foes(24)) {
            const since = c.clock - (truce.get(e.id) ?? Number.NaN);
            if (Number.isNaN(since) || since < 160 || since > 760) continue;
            if (since < 180) {
              c.xp(3);
              c.fx(e, 'weakness', 30, 9);
            }
            c.push(e, c.at, 0.8, 0.15);
          }
        });
      }
      let task = '';
      c.when('strike', 60, (ev) => {
        const id = ev.e?.isHostile ? ev.e.id : '';
        if (!id) return;
        if (task && task !== id) c.bleed(1);
        task = id;
      });
      return c.when('kill', 60, (ev) => {
        if (ev.e?.id !== task) return;
        task = '';
        c.heal(c.me, 5);
        c.xp(6);
      });
    },
  ],
  [
    'HGF',
    'O Último de Pé',
    'Postremus Stans',
    'Por 60 s, quando só restar um inimigo a até 14 blocos, seus golpes contra ele somam 9.',
    'Quem imagina o fim do combate guarda força para ele.',
    'Quando houver cinco ou mais, seus golpes somam 4.',
    12,
    48,
    (c) =>
      c.when('strike', 60, (ev) => {
        const n = c.foes(14).length;
        if (c.inv ? n >= 5 : n <= 1) ev.n += c.inv ? 4 : 9;
      }),
  ],
  [
    'HGG',
    'Cão Veterano',
    'Canis Veteranus',
    'Por 5 min, cada ferida que um animal domado seu causar o torna veterano: na 3ª, Resistência; na 6ª, Força; na 10ª, Regeneração, até o fim do feitiço.',
    'O instinto bem levado até o fim vira ofício.',
    'Cada ferida que ele sofrer é que ensina: na 3ª, Velocidade; na 6ª, Resistência 2; na 10ª, cura inteira.',
    12,
    200,
    (c) => {
      const years = new Map<string, number>();
      c.when('wound', 300, (ev) => {
        const pet = c.inv ? ev.e : ev.by;
        if (!pet?.isTamed) return;
        const n = (years.get(pet.id) ?? 0) + 1;
        years.set(pet.id, n);
        if (n === 3) c.fx(pet, c.inv ? 'speed' : 'resistance', 240);
        else if (n === 6) c.fx(pet, c.inv ? 'resistance' : 'strength', 240, 2);
        else if (n === 10) {
          if (c.inv) c.heal(pet, 100);
          else c.fx(pet, 'regeneration', 200);
        }
        if ([3, 6, 10].includes(n))
          c.title(pet, `§6${'★'.repeat(n === 3 ? 1 : n === 6 ? 2 : 3)}`, 240);
      });
    },
  ],
  [
    'HGH',
    'Descascar o Tronco',
    'Truncum Delibrare',
    'Tira a casca de todos os troncos iguais ao mirado, a até 5 blocos: fica a madeira lisa.',
    'O fim da árvore é a viga, e a viga começa pela casca que cai.',
    'Devolve a casca aos troncos lisos.',
    7,
    5,
    (c) => {
      const kind = bare(c.type(c.spot));
      const ok = c.inv
        ? kind.startsWith('stripped_') && kind.endsWith('_log')
        : /^[a-z_]+_log$/.test(kind) && !kind.startsWith('stripped_');
      if (!ok) return c.fail(c.inv ? 'Mire um tronco liso.' : 'Mire um tronco com casca.');
      const to = c.inv ? kind.replace('stripped_', '') : `stripped_${kind}`;
      for (const p of c.find([`minecraft:${kind}`], 5, c.spot, 60)) {
        const axis = c.state(p, 'pillar_axis');
        if (c.turn(p, to) && axis !== undefined && axis !== 'y')
          c.after(0.5, () => c.setState(p, 'pillar_axis', axis));
      }
      return undefined;
    },
  ],
  [
    'HGI',
    'Carvão que Persevera',
    'Carbo Perseverans',
    'No fundo da terra (abaixo da altitude 0), agache-se e fique 20 s quieto com 32 carvões na mochila: a pressão faz deles um diamante.',
    'O diamante é carvão que aguentou até o fim.',
    'Comprime o gelo: num raio de 1 bloco do ponto mirado, gelo vira gelo compactado, e este, gelo azul.',
    18,
    60,
    (c) => {
      if (c.inv) {
        const next: Record<string, string> = { ice: 'packed_ice', packed_ice: 'blue_ice' };
        const cold = c.find(['minecraft:ice', 'minecraft:packed_ice'], 1, c.spot, 27);
        if (cold.length === 0) return c.fail('Mire o gelo.');
        for (const p of cold) c.turn(p, next[bare(c.type(p))] ?? 'packed_ice');
        return;
      }
      if (c.at.y >= 0 || c.dim !== 'overworld') return c.fail('Desça abaixo da altitude 0.');
      if (c.count('minecraft:coal') < 32) return c.fail('São precisos 32 carvões.');
      const post = c.at;
      c.every(1, 20, (beat) => {
        if (!c.sneak || dist(c.at, post) > 0.5) {
          c.say('A pressão se perdeu.');
          return false;
        }
        if (beat % 5 === 0) c.circle('dust', c.at, 1);
        if (beat < 19) return true;
        if (c.take('coal', 32)) c.give('diamond');
        return false;
      });
      return undefined;
    },
  ],
  [
    'HGK',
    'A Couraça Paga',
    'Lorica Solvit',
    'Por 40 s, a armadura toma todo o dano por você: nada o fere, mas cada ponto de dano gasta 3 de durabilidade de cada peça. Sem armadura, não vale.',
    'O instrumento fiel cumpre o seu fim: gastar-se no lugar de quem o usa.',
    'A arma é que paga: metade do dano vai para ela.',
    16,
    45,
    (c) => {
      if (c.inv ? (c.hand?.maxDurability ?? 0) === 0 : c.armor.length === 0) {
        return c.fail(c.inv ? 'Falta uma arma na mão.' : 'Vista ao menos uma peça.');
      }
      c.when('hurt', 40, (ev) => {
        if (c.inv) {
          if ((c.hand?.maxDurability ?? 0) === 0) return;
          ev.n /= 2;
          c.wear(Math.ceil(ev.n * 3));
        } else if (c.armor.some((a) => a.wear < 0.97)) {
          c.wear(Math.ceil(ev.n * 3), 'armor');
          ev.stop();
        }
      });
      return undefined;
    },
  ],

  // ── HH·: virtue ever greater ──────────────────────────────────────────────
  [
    'HHB',
    'Graça sobre Graça',
    'Gratia pro Gratia',
    'Cada conjuração, antes de acabar a anterior (2 min), aumenta sua vida máxima em mais 4, até 24, e a cura no mesmo tanto.',
    'De sua plenitude recebemos graça sobre graça.',
    'O aumento é para o aliado mais próximo, até 16.',
    15,
    10,
    (c) => {
      const f = c.inv ? c.folk(10)[1] : c.me;
      if (!f) return c.fail('Falta a quem dar.');
      const n = Math.min(c.inv ? 4 : 6, Number(c.prior?.grace ?? 0) + 1);
      c.bag.grace = n;
      c.after(120, () => undefined);
      c.fx(f, 'health_boost', 120, n);
      c.after(0.5, () => c.heal(f, n * 4));
      return c.say(`${n}ª graça.`);
    },
  ],
  [
    'HHC',
    'Caracol',
    'Cochlea',
    'Uma escada em caracol de folhas se enrola no ponto mirado e sobe 14 blocos, por 60 s: boa para torres, copas e paredões.',
    'A concha cresce rodando sobre si mesma, sempre maior e sempre a mesma.',
    'O caracol desce: enrola-se para baixo num poço ou precipício, a partir do ponto mirado.',
    13,
    20,
    (c) => {
      const heart = cell(c.top);
      const steps = [
        [1, 0],
        [1, 1],
        [0, 1],
        [-1, 1],
        [-1, 0],
        [-1, -1],
        [0, -1],
        [1, -1],
      ] as const;
      let n = 0;
      for (let h = 0; h < 28; h += 1) {
        const [x, z] = steps[h % 8] ?? [1, 0];
        const y = Math.floor(h / 2) * (c.inv ? -1 : 1);
        if (c.temp(plus(heart, x * 2, y, z * 2), 'oak_leaves', 60)) n += 1;
        c.temp(plus(heart, x, y, z), 'oak_leaves', 60);
      }
      return n > 8 ? undefined : c.fail('Falta espaço para a escada.');
    },
  ],
  [
    'HHD',
    'Plantar pela Lua',
    'Luna Crescente Serere',
    'As plantas de grão (trigo e beterraba) a até 9 blocos crescem com a lua: três estágios na cheia, dois na crescente, um na minguante, nada na nova.',
    'O que cresce para cima acompanha o que cresce no céu.',
    'As de raiz (cenoura e batata) seguem ao contrário: três estágios na nova, nada na cheia.',
    12,
    60,
    (c) => {
      // moon: 0 full, 4 new; 5 to 7 waxing, 1 to 3 waning.
      const m = c.moon;
      const tide = m === 0 ? 3 : m > 4 ? 2 : m === 4 ? 0 : 1;
      const stages = c.inv ? 3 - tide : tide;
      const want = c.inv ? /carrots|potatoes/ : /wheat|beetroot/;
      const crops = c.find('crop', 9, c.at, 80).filter((p) => want.test(c.type(p)));
      if (crops.length === 0)
        return c.fail(c.inv ? 'Falta cenoura ou batata.' : 'Falta trigo ou beterraba.');
      if (stages === 0) return c.fail('A lua hoje não ajuda.');
      for (const p of crops) c.ripen(p, stages);
      return undefined;
    },
  ],
  [
    'HHE',
    'Com o Suor do Rosto',
    'In Sudore Vultus',
    'Por 5 min, o suor se junta: cada bloco quebrado conta. Quando você comer um pão, a conta vira 1 de vida e 1 de experiência a cada 5 blocos, até 20 de cada, e recomeça.',
    'Com o suor do teu rosto comerás o teu pão: quanto mais obra, mais mesa.',
    'Come para trabalhar: cada pão, batata ou carne que você comer dá Pressa 2 por 30 s.',
    10,
    200,
    (c) => {
      let n = 0;
      if (c.inv) return c.when('eat', 300, () => c.fx(c.me, 'haste', 30, 2));
      c.when('mine', 300, () => {
        n += 1;
      });
      return c.when('eat', 300, (ev) => {
        const pay = Math.min(20, Math.floor(n / 5));
        if (pay === 0 || !ev.type.endsWith('bread')) return;
        n = 0;
        c.heal(c.me, pay);
        c.xp(pay);
        c.say(`O pão valeu ${pay}.`);
      });
    },
  ],
  [
    'HHF',
    'Sonhar Grande',
    'Magna Somniare',
    'Por 60 s, todo bem que chegar a você (poção, farol, feitiço) chega um grau maior.',
    'A imaginação aumenta o que recebe, e às vezes acerta.',
    'Todo mal que chegar a você chega um grau maior, mas dura um terço do tempo.',
    14,
    60,
    (c) => {
      let own = false;
      c.when('effect', 60, (ev) => {
        if (own || HARMFUL.test(ev.type) !== c.inv) return;
        const { type } = ev;
        c.after(0.5, () => {
          const x = c.effects(c.me).find((y) => y.id === type);
          if (!x) return;
          own = true;
          if (c.inv) c.unfx(c.me, type);
          c.fx(c.me, type, c.inv ? Math.max(1, x.seconds / 3) : x.seconds, x.level + 1);
          own = false;
        });
      });
    },
  ],
  [
    'HHG',
    'Matilha que Cresce',
    'Grex Luporum Crescens',
    'Por 90 s, a cada inimigo que você derrota um lobo sai do mato e se junta a você por 40 s. Até três.',
    'A força dos sentidos atrai a dos outros: uma matilha começa com um que caça bem.',
    'Já vem a matilha inteira, três lobos por 20 s, mas cada um custa 2 de vida.',
    18,
    70,
    (c) => {
      const join = (secs: number): void => {
        const wolf = c.ally('wolf', c.ground(c.ahead(-3), 3), secs);
        if (!wolf) return;
        c.fx(wolf, 'strength', secs);
        const prey = c.foes(16)[0];
        if (prey) c.provoke(wolf, prey);
      };
      if (!c.inv) return c.when('kill', 90, () => join(40), 3);
      for (let i = 0; i < 3; i += 1) if (c.bleed(2) > 0) join(20);
    },
  ],
  [
    'HHH',
    'Grande Viriditas',
    'Viriditas Magna',
    'A força verde de Hildegarda se derrama a até 8 blocos: toda plantação amadurece, a terra vira relva, o mato e as flores brotam, e você cura 1 a cada seis plantas tocadas.',
    'Três vezes virtude, três vezes maior, três vezes viva: o verde que há em tudo.',
    'O verde se recolhe em você: as plantações maduras voltam ao broto, e cada uma dá 1 de vida e 2 de mana, até 20.',
    30,
    45,
    (c) => {
      const crops = c.find('crop', 8, c.at, 80);
      if (c.inv) {
        const ripe = crops.filter((p) => c.ripe(p)).slice(0, 20);
        if (ripe.length === 0) return c.fail('Não há verde maduro por perto.');
        for (const p of ripe) c.ripen(p, -7);
        c.heal(c.me, ripe.length);
        return c.addMana(ripe.length * 2);
      }
      let touched = 0;
      for (const p of crops) if (c.ripen(p, 7)) touched += 1;
      const soil = c.find(
        ['minecraft:dirt', 'minecraft:coarse_dirt', 'minecraft:grass_block'],
        8,
        up(c.at, -1),
        90,
      );
      soil.forEach((p, i) => {
        if (!c.free(up(p))) return;
        if (!c.type(p).endsWith('grass_block') && c.turn(p, 'grass_block')) touched += 1;
        if (i % 5 !== 0 || touched > 60) return;
        const plant = i % 15 === 0 ? 'cornflower' : i % 10 === 0 ? 'oxeye_daisy' : 'short_grass';
        if (c.type(up(p)) === 'minecraft:air' && c.turn(up(p), plant)) touched += 1;
      });
      c.circle('leaf', c.at, 6);
      if (touched === 0) return c.fail('Não há terra viva aqui.');
      return c.heal(c.me, Math.floor(touched / 6));
    },
  ],
  [
    'HHI',
    'Fortalecer a Muralha',
    'Murum Corroborare',
    'A obra a até 4 blocos do ponto mirado sobe um grau de firmeza: terra vira pedregulho, pedregulho vira tijolo de pedra, tijolo de pedra vira tijolo de ardósia.',
    'A muralha cresce em força como a virtude: por camadas.',
    'Desce um grau e devolve um pedregulho a cada dois blocos.',
    17,
    12,
    (c) => {
      const grades = ['dirt', 'cobblestone', 'stone_bricks', 'deepslate_bricks'];
      const works = c.find(
        grades.map((g) => `minecraft:${g}`),
        4,
        c.spot,
        48,
      );
      let n = 0;
      for (const p of works) {
        const next = grades[grades.indexOf(bare(c.type(p))) + (c.inv ? -1 : 1)];
        if (next && c.turn(p, next)) n += 1;
      }
      if (n === 0) return c.fail('Nada ali muda de grau.');
      if (c.inv && n > 1) c.give('cobblestone', Math.floor(n / 2));
      return c.say(`${n} bloco(s).`);
    },
  ],
  [
    'HHK',
    'Quanto Mais Fundo',
    'Quo Profundius',
    'Por 3 min, a Pressa cresce com a profundidade: um grau abaixo de 50, dois abaixo de 10, três abaixo de -30.',
    'O instrumento do mineiro se prova onde a pedra é mais dura.',
    'Quanto mais alto: Força, um grau acima de 90, dois acima de 130, três acima de 180.',
    12,
    120,
    (c) =>
      c.every(3, 60, () => {
        const y = c.at.y;
        const grade = c.inv
          ? [90, 130, 180].filter((h) => y > h).length
          : [50, 10, -30].filter((h) => y < h).length;
        if (grade > 0) c.fx(c.me, c.inv ? 'strength' : 'haste', 4, grade);
      }),
  ],

  // ── HI·: virtue as Equality: justice, rule, measure ───────────────────────
  [
    'HIB',
    'A Cada Um o que é Seu',
    'Suum Cuique',
    'Num raio de 12 blocos, cada um recebe só o que lhe falta: o ferido, cura 7; o que carrega um mal, fica livre dele; o são e sem mal, Velocidade por 20 s.',
    'A justiça não dá o mesmo a todos: dá a cada um o seu.',
    'Tira de cada inimigo o que tem a mais: do inteiro, 7 de vida; do reforçado, os reforços; dos outros, o passo por 6 s.',
    15,
    18,
    (c) => {
      if (c.inv) {
        const all = c.foes(12);
        if (all.length === 0) return c.fail('Não há de quem tirar.');
        for (const e of all) {
          const boons = c.effects(e).filter((x) => !HARMFUL.test(x.id));
          if (boons.length > 0) for (const x of boons) c.unfx(e, x.id);
          else if (share(e) > 0.99) c.hurt(e, 7);
          else c.fx(e, 'slowness', 6, 4);
        }
        return;
      }
      for (const f of c.folk(12)) {
        if (c.effects(f).some((x) => HARMFUL.test(x.id))) c.cleanse(f);
        else if (share(f) < 0.9) c.heal(f, 7);
        else c.fx(f, 'speed', 20);
      }
      return undefined;
    },
  ],
  [
    'HIC',
    'Ora et Labora',
    'Ora et Labora',
    'Por 5 min, a regra: 3 s ajoelhado, depois ao menos cinco blocos de trabalho, e de novo. Cada volta completa dá 4 de mana e 2 de vida, e uma a mais de cada por volta, até 12.',
    'São Bento dividiu o dia em partes iguais, e os anjos subiam e desciam por elas.',
    'Só o trabalho: a cada dez blocos sem parar 6 s, 1 de vida.',
    11,
    200,
    (c) => {
      let prayed = 0;
      let worked = 0;
      let rounds = 0;
      let idle = 0;
      c.when('mine', 300, () => {
        idle = 0;
        if (c.inv) {
          worked += 1;
          if (worked % 10 === 0) c.heal(c.me, 1);
          return;
        }
        if (prayed >= 3) worked += 1;
        if (worked < 5) return;
        rounds = Math.min(9, rounds + 1);
        prayed = 0;
        worked = 0;
        c.addMana(3 + rounds);
        c.heal(c.me, 1 + rounds);
        c.say(`${rounds}ª volta.`);
      });
      c.every(1, 300, () => {
        idle += 1;
        if (c.inv) {
          if (idle > 6) worked = 0;
        } else if (c.sneak && worked === 0) prayed += 1;
      });
    },
  ],
  [
    'HID',
    'Firme como a Polar',
    'Firmus ut Polus',
    'Por 90 s, nada muda em você: nenhum efeito entra, bom ou mau.',
    'Todas as estrelas giram; uma fica igual, e por ela se navega.',
    'Por 10 s, sua vida é que não muda: nenhum golpe a tira, nenhuma cura a dá.',
    14,
    70,
    (c) => {
      if (!c.inv) return c.when('effect', 90, (ev) => ev.stop());
      c.when('hurt', 10, (ev) => ev.stop());
      c.when('mend', 10, (ev) => ev.stop());
    },
  ],
  [
    'HIE',
    'Palavra Cumprida',
    'Promissum Servatum',
    'Você dá a palavra: o inimigo mirado cai em exatamente cinco golpes seus. Cumprida, 20 de experiência e 12 de vida. Nem quatro, nem seis.',
    'O homem justo faz a sua obra igual à sua palavra.',
    'Dá a palavra de não o ferir por 30 s: cumprida, ele perde 14 de uma vez.',
    8,
    30,
    (c) => {
      const e = c.foe();
      if (!e) return c.fail('A quem se refere a palavra?');
      let blows = 0;
      if (c.inv) {
        c.when('strike', 30, (ev) => {
          if (ev.e?.id !== e.id) return;
          c.say('Palavra quebrada.');
          c.end();
        });
        return c.after(29.5, () => c.hurt(c.now(e), 14));
      }
      c.when('strike', 60, (ev) => {
        if (ev.e?.id !== e.id) return;
        blows += 1;
        c.say(`${blows} de 5`);
        if (blows > 5) c.end();
      });
      c.when('kill', 60, (ev) => {
        if (ev.e?.id !== e.id) return;
        if (blows === 5) {
          c.xp(20);
          c.heal(c.me, 12);
          c.say('Cumprida.');
        }
        c.after(0.5, () => c.end());
      });
      return undefined;
    },
  ],
  [
    'HIF',
    'Contar até Dez',
    'Usque ad Decem',
    'Por 2 min: ao ser ferido, conte até dez antes de responder. Se passar 10 s sem golpear, o próximo golpe vale o triplo; se golpear antes, a conta se perde.',
    'A ira é uma imagem rápida; dez segundos bastam para que a razão a alcance.',
    'Resposta no ato: o golpe dado até 1 s depois da ferida vale o dobro.',
    12,
    80,
    (c) => {
      let hit = -1;
      c.when('hurt', 120, () => {
        if (c.inv || hit < 0) hit = c.clock;
      });
      c.when('strike', 120, (ev) => {
        if (hit < 0) return;
        const wait = Math.abs(c.clock - hit);
        hit = -1;
        if (c.inv ? wait <= 20 : wait >= 200) ev.n *= c.inv ? 2 : 3;
      });
      if (!c.inv)
        c.every(1, 120, () => {
          if (hit < 0) return;
          const n = Math.min(10, Math.floor(Math.abs(c.clock - hit) / 20));
          c.say(n >= 10 ? '§aDez.' : `${n}...`);
        });
    },
  ],
  [
    'HIG',
    'Cão-Guia',
    'Canis Dux',
    'Por 2 min, no escuro ou cego, o animal domado mais próximo vai 4 blocos à sua frente, na direção em que você olha, com uma luz sobre ele; diante de um buraco, para.',
    'O homem empresta ao cão a razão, e o cão ao homem os olhos: ficam quites.',
    'O animal vai atrás, de olho: se um inimigo chegar a 5 blocos dele, você é virado de aviso e ele ganha Força.',
    10,
    70,
    (c) => {
      const pet = c.folk(12).find((f) => f.isTamed);
      if (!pet) return c.fail('Falta um animal domado.');
      c.every(1, 120, () => {
        const n = c.now(pet);
        if (!n) return false;
        if (c.inv) {
          if (dist(n.location, c.ahead(-3)) > 3) c.pull(n, c.ahead(-3), 0.6);
          const e = c.foes(5, n.location)[0];
          if (!e) return true;
          c.fx(n, 'strength', 5, 2);
          c.say(`Rosnou: ${bare(e.typeId)} atrás.`);
          c.beam('note', c.at, e.location);
          return true;
        }
        const dark = c.light(c.at) < 7 || c.effects(c.me).some((x) => x.id === 'blindness');
        if (!dark) return true;
        const goal = c.ground(c.ahead(4), 2);
        if (goal && dist(n.location, goal) > 1.5) c.pull(n, goal, 0.6, 0.15);
        else if (!goal) c.say('Ele parou: há um buraco.');
        c.temp(up(n.location, 1), 'light_block_15', 2);
        return true;
      });
      return undefined;
    },
  ],
  [
    'HIH',
    'Canteiro Simétrico',
    'Area Symmetrica',
    'Na relva em volta do ponto mirado nasce um canteiro de 5 por 5 em perfeita simetria: quatro cores, uma em cada anel, e o centro branco.',
    'O jardim mostra que a ordem também é viva.',
    'Uma sebe de folhas de 7 por 7, com uma entrada em cada lado, para sempre.',
    10,
    15,
    (c) => {
      const heart = cell(c.top);
      const half = c.inv ? 3 : 2;
      let n = 0;
      for (const s of square(heart, half)) {
        const dx = Math.abs(s.x - heart.x);
        const dz = Math.abs(s.z - heart.z);
        const g = c.ground(s, 1);
        if (!g || !c.is(up(g, -1), 'soil') || !c.free(g)) continue;
        if (c.inv) {
          if (Math.max(dx, dz) === 3 && dx !== 0 && dz !== 0 && c.turn(g, 'oak_leaves')) n += 1;
          continue;
        }
        const kind =
          dx + dz === 0
            ? 'oxeye_daisy'
            : dx === dz
              ? 'poppy'
              : dx === 0 || dz === 0
                ? 'dandelion'
                : 'cornflower';
        if (c.turn(g, kind)) n += 1;
      }
      return n > 0 ? undefined : c.fail('Falta relva livre ali.');
    },
  ],
  [
    'HII',
    'Temperamento Perfeito',
    'Temperamentum Iustum',
    'Em 2 min, passe pelos quatro elementos, em qualquer ordem: quebre terra ou pedra, entre na água, chegue a 3 blocos do fogo ou da lava, e fique 1 s no ar. Com os quatro em partes iguais: Força, Resistência, Velocidade e Regeneração por 90 s.',
    'Saúde, para os antigos, é ter os quatro elementos na mesma medida, sem que nenhum mande.',
    'Um humor só: por 40 s, o primeiro elemento que você tocar transborda (terra, Resistência 3; água, Regeneração 2; fogo, Força 3; ar, Velocidade 3). Tocar o contrário dele tira 4 de vida e encerra.',
    10,
    120,
    (c) => {
      const met = new Set<string>();
      let lone = '';
      let aloft = 0;
      const gift: Readonly<Record<string, readonly [string, number]>> = {
        terra: ['resistance', 3],
        água: ['regeneration', 2],
        fogo: ['strength', 3],
        ar: ['speed', 3],
      };
      const against: Readonly<Record<string, string>> = {
        terra: 'ar',
        ar: 'terra',
        água: 'fogo',
        fogo: 'água',
      };
      const touch = (element: string): void => {
        if (c.inv) {
          if (!lone) {
            lone = element;
            const [id, level] = gift[element] ?? ['speed', 1];
            c.fx(c.me, id, 40, level);
            c.say(`Só ${element}.`);
          } else if (against[lone] === element) {
            c.bleed(4);
            c.unfx(c.me, gift[lone]?.[0] ?? '');
            c.end();
          }
          return;
        }
        if (met.has(element)) return;
        met.add(element);
        c.say(`${element}: ${met.size} de 4.`);
        if (met.size < 4) return;
        for (const id of ['strength', 'resistance', 'speed', 'regeneration']) c.fx(c.me, id, 90);
        c.end();
      };
      const seconds = c.inv ? 40 : 120;
      c.when('mine', seconds, (ev) => {
        if (/stone|dirt|grass_block|sand|gravel|deepslate|andesite|granite|diorite/.test(ev.type))
          touch('terra');
      });
      c.every(0.5, seconds * 2, () => {
        aloft = c.free(up(c.at, -1)) && !c.me.inWater ? aloft + 1 : 0;
        if (c.me.inWater) touch('água');
        else if (aloft >= 2) touch('ar');
        else if (c.find('fire', 3, c.at, 1).length + c.find('lava', 3, c.at, 1).length > 0)
          touch('fogo');
      });
    },
  ],
  [
    'HIK',
    'Triângulo da Medida (HIK)',
    'Triangulum Mensurae',
    'Trena de três pontos: conjure mirando o primeiro e o segundo para saber a distância, os lados e quantos blocos leva um muro ou um piso entre eles; o terceiro dá a área do triângulo.',
    'Maior, igual e menor: toda medida se faz com os três.',
    'Entre os dois primeiros pontos, marca por 60 s o meio e os terços.',
    4,
    1,
    (c) => {
      const old = (c.prior?.points as readonly string[] | undefined) ?? [];
      const here = cell(c.spot);
      const all = [...(old.length >= 3 ? [] : old), `${here.x} ${here.y} ${here.z}`];
      c.bag.points = all;
      c.after(60, () => undefined);
      const [a, b, d] = all.map((s) => {
        const [x = 0, y = 0, z = 0] = s.split(' ').map(Number);
        return { x, y, z };
      });
      if (!a || !b) return c.say('Primeiro ponto. Mire o segundo.');
      if (d) {
        const [p, q, r] = [dist(a, b), dist(b, d), dist(d, a)];
        const s = (p + q + r) / 2;
        return c.say(
          `Área ${Math.sqrt(Math.max(0, s * (s - p) * (s - q) * (s - r))).toFixed(1)}, perímetro ${(p + q + r).toFixed(1)}`,
        );
      }
      const [w, h, l] = [Math.abs(a.x - b.x) + 1, Math.abs(a.y - b.y) + 1, Math.abs(a.z - b.z) + 1];
      c.tell(
        `Distância ${dist(a, b).toFixed(1)}. Lados ${w} × ${l}, altura ${h}. Muro ${Math.max(w, l) * h}, piso ${w * l}, volume ${w * l * h}.`,
      );
      if (c.inv)
        c.every(2, 30, () => {
          for (const t of [1 / 3, 1 / 2, 2 / 3])
            c.spark(t === 1 / 2 ? 'star' : 'dust', up(mid(a, b, t), 1));
        });
      return undefined;
    },
  ],

  // ── HK·: virtue in the Least ──────────────────────────────────────────────
  [
    'HKB',
    'Esmola Escondida',
    'Eleemosyna Secreta',
    'Por 5 min, largue um item no chão e afaste-se 12 blocos sem olhar para trás: ele é levado a quem precisa, e o Pai, que vê no segredo, lhe dá 8 de experiência e 12 de mana. Até três vezes.',
    'Não saiba a tua esquerda o que faz a tua direita.',
    'Largue perto de um aldeão, a até 5 blocos: ele recebe às claras, cura 10, e você ganha 3 de experiência.',
    6,
    150,
    (c) => {
      let given = 0;
      c.when('drop', 300, (ev) => {
        const gift = ev.e;
        const spot = ev.at;
        if (!gift || given >= 3) return;
        given += 1;
        c.every(1, 60, () => {
          const n = c.now(gift);
          if (!n?.item) return false;
          if (c.inv) {
            const poor = c
              .folk(5, n.location)
              .slice(1)
              .find((f) => f.typeFamilies.includes('villager'));
            if (!poor || !c.collect(n)) return true;
            c.heal(poor, 10);
            c.xp(3);
            return false;
          }
          if (dist(c.at, spot) < 12) return true;
          if (c.collect(n)) {
            c.xp(8);
            c.addMana(12);
          }
          return false;
        });
      });
    },
  ],
  [
    'HKC',
    'Por Onde Passa, Floresce',
    'Quo Transit, Floret',
    'Por 2 min, a cada quatro blocos que você anda na relva nasce uma flor no seu rastro.',
    'O passo mais leve ainda deixa sinal.',
    'Pisar leve: por 2 min, a terra arada que você pisar não se desfaz, e o que estava plantado fica.',
    7,
    60,
    (c) => {
      let last = cell(c.at);
      if (c.inv) {
        const beds = new Map<string, { at: Vec; crop: string }>();
        return c.every(0.5, 240, () => {
          for (const p of square(up(c.at, -1), 1)) {
            const key = `${p.x} ${p.y} ${p.z}`;
            const bed = beds.get(key);
            if (c.is(p, 'farmland')) beds.set(key, { at: p, crop: c.type(up(p)) });
            else if (bed && c.type(p).endsWith('dirt')) {
              c.turn(p, 'farmland');
              if (CROPS.test(bed.crop) && c.free(up(p))) c.turn(up(p), bare(bed.crop));
            }
          }
        });
      }
      const flowers = ['poppy', 'dandelion', 'cornflower', 'oxeye_daisy', 'azure_bluet'];
      let n = 0;
      c.every(0.5, 240, () => {
        const here = cell(c.at);
        if (dist(here, last) < 4) return;
        const bed = last;
        last = here;
        if (c.type(bed) === 'minecraft:air' && c.type(up(bed, -1)).endsWith('grass_block')) {
          if (c.turn(bed, flowers[n % flowers.length] ?? 'poppy')) n += 1;
        }
      });
    },
  ],
  [
    'HKD',
    'Vaga-Lume',
    'Cicindela',
    'Um vaga-lume o acompanha por 5 min: onde você estiver, há luz em volta, sem tocha e sem rastro.',
    'A menor das luzes, se for fiel, vale mais que um clarão.',
    'O vaga-lume pousa onde você está olhando, a até 20 blocos, e muda de lugar com o seu olhar.',
    10,
    90,
    (c) =>
      c.every(1, 300, () => {
        const p = c.inv ? c.gaze(20) : c.at;
        if (!p) return;
        const head = c.inv
          ? [up(p), up(p, 2), plus(p, 1, 0, 0), plus(p, -1, 0, 0)]
          : [up(p, 1), up(p, 2)];
        const spot = head.find((q) => c.free(q));
        c.temp(spot, 'light_block_15', 1.5);
        c.spark('star', spot);
      }),
  ],
  [
    'HKE',
    'Mastigar Devagar',
    'Lente Mandere',
    'Por 5 min, cada refeição rende depois: cura 1 a cada 3 s, por 18 s. Comer de novo recomeça a conta.',
    'O pouco, bem aproveitado, alimenta mais que o muito engolido.',
    'Cada refeição devolve mana: 2 a cada 3 s, por 18 s.',
    9,
    150,
    (c) => {
      let chew = 0;
      c.when('eat', 300, () => {
        chew = 6;
      });
      c.every(3, 100, () => {
        if (chew <= 0) return;
        chew -= 1;
        if (c.inv) c.addMana(2);
        else c.heal(c.me, 1);
      });
    },
  ],
  [
    'HKF',
    'Nó no Lenço',
    'Nodus in Sudario',
    'Um nó para não esquecer: guarda o bloco mirado por 10 min e o avisa quando ele mudar (a fornalha apagar, a planta amadurecer, a porta abrir, alguém o tirar), com a direção dele.',
    'A memória precisa de um sinal mínimo, e só um.',
    'O nó marca a hora: em 5 min, avisa onde você estava e a que distância ficou.',
    5,
    4,
    (c) => {
      const p = c.inv ? c.at : c.spot;
      const point = (): void => {
        const d = Math.max(1, dist(p, c.at));
        c.sound('random.levelup', 1.4);
        c.every(1, 8, () => c.beam('star', c.at, mid(c.at, p, Math.min(1, 6 / d))));
      };
      if (c.inv) {
        return c.after(300, () => {
          c.say(`O nó: você estava a ${Math.round(dist(p, c.at))} blocos daqui.`);
          point();
        });
      }
      const look = (): string =>
        `${c.type(p)} ${c.growth(p) >= 0 && c.ripe(p) ? 'maduro' : ''} ${String(c.state(p, 'open_bit') ?? '')}`;
      const was = look();
      const name = bare(c.type(p));
      if (!name || c.free(p)) return c.fail('Mire o que não quer esquecer.');
      c.say(`Nó dado: ${name}.`);
      c.every(3, 200, () => {
        if (look() === was || c.type(p) === '') return true;
        c.say(`Mudou: ${name}, a ${Math.round(dist(p, c.at))} blocos.`);
        point();
        return false;
      });
      return undefined;
    },
  ],
  [
    'HKG',
    'Poedeira',
    'Gallina Fecunda',
    'Cada galinha a até 10 blocos põe um ovo agora, e se cura.',
    'O dom de cada dia, pequeno e certo.',
    'Cada galinha a até 10 blocos larga duas penas.',
    6,
    60,
    (c) => {
      const birds = c.beasts(10).filter((e) => e.typeId.endsWith('chicken') && !e.isBaby);
      if (birds.length === 0) return c.fail('Falta galinha por perto.');
      for (const e of birds) {
        c.item(c.inv ? 'feather' : 'egg', e.location, c.inv ? 2 : 1);
        c.heal(e, 4);
      }
    },
  ],
  [
    'HKH',
    'Semear Andando',
    'Ambulando Serere',
    'Por 90 s, ao andar sobre terra arada, cada passo planta uma semente da sua mochila.',
    'Um passo, uma semente: o campo inteiro se faz do menor gesto.',
    'Ao andar entre as plantas, cada passo colhe a que estiver madura sob os seus pés e a replanta.',
    9,
    40,
    (c) => {
      const kinds = [
        ['wheat_seeds', 'wheat'],
        ['carrot', 'carrots'],
        ['potato', 'potatoes'],
        ['beetroot_seeds', 'beetroot'],
      ] as const;
      c.every(0.5, 180, () => {
        for (const p of [cell(c.at), cell(c.ahead(1))]) {
          if (c.inv) {
            c.reap(p);
            continue;
          }
          if (!c.is(up(p, -1), 'farmland') || !c.free(p)) continue;
          const kind = kinds.find(([seed]) => c.count(`minecraft:${seed}`) > 0);
          if (kind && c.take(kind[0])) c.turn(p, kind[1]);
        }
      });
    },
  ],
  [
    'HKI',
    'Polir à Mão',
    'Manu Polire',
    'Por 60 s, bata quatro vezes no mesmo bloco de pedra e ele fica polido: pedra lisa, andesito, diorito, granito, ardósia, tufo ou basalto polidos.',
    'Água, areia e paciência: o menor atrito alisa a rocha.',
    'Quatro batidas lavram: tijolo de pedra vira tijolo esculpido, arenito vira arenito liso.',
    7,
    25,
    (c) => {
      const table: Readonly<Record<string, string>> = c.inv
        ? {
            stone_bricks: 'chiseled_stone_bricks',
            sandstone: 'smooth_sandstone',
            cobblestone: 'stone_bricks',
          }
        : {
            stone: 'smooth_stone',
            andesite: 'polished_andesite',
            diorite: 'polished_diorite',
            granite: 'polished_granite',
            deepslate: 'polished_deepslate',
            cobbled_deepslate: 'polished_deepslate',
            tuff: 'polished_tuff',
            basalt: 'polished_basalt',
            blackstone: 'polished_blackstone',
          };
      let last: Vec | null = null;
      let taps = 0;
      c.when('tap', 60, (ev) => {
        const to = table[bare(c.type(ev.at))];
        if (!to) return;
        taps = last && sameCell(last, ev.at) ? taps + 1 : 1;
        last = cell(ev.at);
        c.spark('dust', up(ev.at));
        if (taps < 4) return;
        taps = 0;
        c.turn(ev.at, to);
      });
    },
  ],
  [
    'HKK',
    'Enquanto Descansa, Amola',
    'Otium Acuens',
    'Por 5 min, sempre que você ficar parado, o que está na sua mão recupera 2 pontos a cada 3 s.',
    'O cuidado mínimo, em hora vaga, faz o instrumento durar a vida inteira.',
    'Vale para o que você veste: 1 ponto em cada peça, a cada 3 s parado.',
    9,
    120,
    (c) => {
      let last = c.at;
      c.every(3, 100, () => {
        const still = dist(c.at, last) < 0.4;
        last = c.at;
        if (still) c.repair(c.inv ? 1 : 2, c.inv ? 'armor' : 'hand');
      });
    },
  ],
];
