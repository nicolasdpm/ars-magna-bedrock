import {
  type Being,
  bare,
  cell,
  dist,
  mid,
  mirror,
  plus,
  ring,
  SIDES,
  type SpellScript,
  share,
  square,
  up,
  type Vec,
  yieldOf,
} from '../domain/arcana.js';

/**
 * Abacus 2, Magnitudo (C··): to widen, to raise, to reach.
 * Middle letter: by which logic. Last letter: to whom or with what.
 */
export const ABACUS_2: readonly SpellScript[] = [
  // ── CB·: greatness by Difference ───────────────────────────────────────────
  [
    'CBB',
    'Exaltou os Humildes',
    'Exaltavit Humiles',
    'A até 10 blocos, os inimigos mais fortes que você (mais vida máxima) sofrem 12 e tombam; os aliados mais fracos ganham Absorção.',
    'Deus distingue a grandeza falsa da verdadeira: depõe os poderosos e eleva os pequenos.',
    'Você se humilha: fica lento e fraco por 10 s e, ao fim, recebe o dobro, vida máxima e Força por 30 s.',
    20,
    26,
    (c) => {
      if (c.inv) {
        c.fx(c.me, 'slowness', 10, 2);
        c.fx(c.me, 'weakness', 10, 2);
        return c.after(10, () => {
          c.fx(c.me, 'health_boost', 30, 3);
          c.fx(c.me, 'strength', 30, 2);
        });
      }
      for (const e of c.foes(10)) {
        if ((e.health?.max ?? 0) <= c.maxHp) continue;
        c.hurt(e, 12);
        c.fx(e, 'slowness', 6, 3);
      }
      for (const f of c.folk(10)) if (share(f) < 0.6) c.fx(f, 'absorption', 30, 2);
    },
  ],
  [
    'CBC',
    'Três Hierarquias',
    'Tres Hierarchiae',
    'Três anéis em volta de você: quem está a menos de 5 blocos é repelido, a menos de 10 fica lento, a menos de 16 perde a vista.',
    'As hierarquias dos anjos se distinguem pela distância, e cada uma tem seu ofício.',
    'Os anéis se invertem: os de longe são trazidos, os do meio enfraquecidos, os de perto cegados.',
    18,
    20,
    (c) => {
      for (const e of c.foes(16)) {
        const d = dist(e.location, c.at);
        const tier = d < 5 ? 0 : d < 10 ? 1 : 2;
        if (tier === 1) c.fx(e, c.inv ? 'weakness' : 'slowness', 8, 3);
        else if ((tier === 0) === c.inv) c.fx(e, 'blindness', 8);
        else if (c.inv) c.pull(e, c.at, 1.5);
        else c.push(e, c.at, 1.4);
      }
      for (const r of [5, 10]) c.circle('star', c.at, r);
    },
  ],
  [
    'CBD',
    'Quatro Ventos',
    'Quattuor Venti',
    'O lado do céu para onde você olha dita o vento, num leque de 9 blocos: o norte trava, o leste ergue, o sul queima, o oeste cega.',
    'O céu se divide em quatro quadrantes, e nenhum sopra como o outro.',
    'O vento sopra sobre você: norte dá Resistência, leste Salto, sul Força, oeste Velocidade, por 20 s.',
    16,
    12,
    (c) => {
      const { x, z } = c.look;
      const wind =
        Math.abs(x) > Math.abs(z) ? (x > 0 ? 'leste' : 'oeste') : z > 0 ? 'sul' : 'norte';
      c.say(`Vento ${wind}.`);
      if (c.inv) {
        const gift = { norte: 'resistance', leste: 'jump_boost', sul: 'strength', oeste: 'speed' };
        return c.fx(c.me, gift[wind], 20, 2);
      }
      for (const e of c.foes(5, c.ahead(5))) {
        if (wind === 'norte') c.fx(e, 'slowness', 7, 4);
        else if (wind === 'leste') c.fx(e, 'levitation', 3, 2);
        else if (wind === 'sul') c.burn(e, 5);
        else c.fx(e, 'blindness', 7);
      }
    },
  ],
  [
    'CBE',
    'Mão Comprida',
    'Manus Longa',
    'Por 25 s, o gesto quebra o bloco que você olha, a até 14 blocos, se for pedra, terra ou areia; gasta a ferramenta.',
    'O homem alcança com arte o que o seu braço, tão menor, não alcança.',
    'O gesto põe, no lugar distante para onde você olha, um bloco de terra ou pedra que você carregue.',
    15,
    20,
    (c) =>
      c.when('swing', 25, () => {
        const p = c.gaze(14);
        if (!p) return;
        if (c.inv) {
          const stuff = ['cobblestone', 'dirt'].find((b) => c.count(`minecraft:${b}`) > 0);
          if (stuff && c.free(up(p)) && c.take(stuff)) c.turn(up(p), stuff);
        } else if (c.is(p, 'stone') || c.is(p, 'soil') || c.is(p, 'sand')) {
          if (c.dig(p)) c.wear(1);
        }
      }),
  ],
  [
    'CBF',
    'Luneta',
    'Telescopium',
    'Por 60 s, ao agachar, diz o que está no centro da sua vista a até 60 blocos: criatura e vida, ou bloco, e a distância.',
    'Aumenta a imagem do que está longe até que se distinga do resto.',
    'Diz quem está olhando para perto demais: ao agachar, conta o que há a menos de 6 blocos atrás de você.',
    7,
    30,
    (c) =>
      c.when('sneak', 60, () => {
        if (c.inv) {
          const behind = c.foes(6, c.ahead(-4));
          c.say(behind.length > 0 ? `${behind.length} às suas costas.` : 'Nada às suas costas.');
          for (const e of behind) c.beam('smoke', c.at, e.location);
          return;
        }
        const e = c.sight(60);
        const p = c.gaze(60);
        if (e) {
          c.say(
            `${bare(e.typeId)}, vida ${e.health?.current ?? '?'}, a ${Math.round(dist(e.location, c.at))} m`,
          );
        } else if (p) c.say(`${bare(c.type(p))} a ${Math.round(dist(p, c.at))} m`);
        else c.say('Só o horizonte.');
      }),
  ],
  [
    'CBG',
    'Faro de Longe',
    'Olfactus Longus',
    'Aponta o animal mais próximo de cada espécie a até 24 blocos e diz a distância de cada um.',
    'O sentido aguçado distingue, à distância, um bicho de outro.',
    'Aponta só a espécie mais rara: aquela de que há menos animais ali.',
    8,
    12,
    (c) => {
      const herd = c.beasts(24);
      if (herd.length === 0) return c.fail('O ar não traz cheiro algum.');
      const first = new Map<string, Being>();
      const amount = new Map<string, number>();
      for (const e of herd) {
        if (!first.has(e.typeId)) first.set(e.typeId, e);
        amount.set(e.typeId, (amount.get(e.typeId) ?? 0) + 1);
      }
      const rare = Math.min(...amount.values());
      const chosen = [...first.values()].filter((e) => !c.inv || amount.get(e.typeId) === rare);
      c.tell(
        chosen.map((e) => `${bare(e.typeId)} a ${Math.round(dist(e.location, c.at))} m`).join(', '),
      );
      c.every(1, 6, () => {
        for (const e of chosen.slice(0, 5)) c.beam('leaf', c.at, c.now(e)?.location);
      });
    },
  ],
  [
    'CBH',
    'Abrir Picada',
    'Semitam Aperire',
    'Abre à sua frente um corredor de 12 blocos no mato e na folhagem, sem tocar em tronco nem em terra.',
    'Na mata, distingue o que cede do que sustenta e alarga só pelo primeiro.',
    'Fecha a picada atrás de você: 8 blocos de folhagem densa por 20 s.',
    11,
    10,
    (c) => {
      let n = 0;
      for (let d = 1; d <= (c.inv ? 8 : 12); d += 1) {
        for (const h of [0, 1]) {
          const p = c.ahead(c.inv ? -d - 1 : d, h);
          if (
            c.inv ? c.temp(p, 'oak_leaves', 20) : (c.is(p, 'leaf') || c.is(p, 'plant')) && c.wipe(p)
          ) {
            n += 1;
          }
        }
      }
      if (n === 0) c.fail('Não há mato a abrir.');
    },
  ],
  [
    'CBI',
    'O Mole Cede',
    'Molle Cedit',
    'Num raio de 3 blocos do ponto mirado, cai toda terra, areia e cascalho; a pedra e o minério ficam de pé.',
    'Alarga o vazio distinguindo os corpos pela dureza.',
    'O duro é que cede: cai a pedra comum, 3 por 3, e fica tudo o que houver de minério e terra.',
    18,
    14,
    (c) => {
      const soft = c.inv
        ? c.find('stone', 1, c.spot, 27)
        : [...c.find('soil', 3, c.spot, 30), ...c.find('sand', 3, c.spot, 30)];
      const n = soft.filter((p) => c.dig(p)).length;
      if (n === 0) return c.fail('Nada ali cede.');
      c.wear(Math.ceil(n / 4));
    },
  ],
  [
    'CBK',
    'Andaime',
    'Machina Scansoria',
    'Ergue junto de você um andaime de 12 blocos de altura, que se desfaz em 45 s.',
    'O instrumento que serve à obra se distingue dela: sobe para que se construa e depois sai.',
    'O andaime desce: do ponto mirado para baixo, até achar chão.',
    12,
    20,
    (c) => {
      const foot = cell(c.inv ? c.top : c.ahead(1));
      let n = 0;
      for (let h = 0; h < 12; h += 1) {
        const p = up(foot, c.inv ? -h - 1 : h);
        if (!c.temp(p, 'scaffolding', 45)) {
          if (n > 0) break;
          continue;
        }
        n += 1;
      }
      if (n === 0) c.fail('Não há espaço para o andaime.');
    },
  ],

  // ── CC·: greatness by Concordance ─────────────────────────────────────────
  [
    'CCB',
    'Pelos Ausentes',
    'Pro Absentibus',
    'Reza pelos que estão longe: cura 5 de cada aliado que esteja entre 8 e 24 blocos de você e diz onde ele está.',
    'A comunhão não se mede em passos: alcança quem não está ao lado.',
    'Pelos presentes: cura 5 dos que estão a menos de 8 blocos, desde que haja algum longe a esperar.',
    12,
    16,
    (c) => {
      const all = c.folk(24).slice(1);
      const far = all.filter((f) => dist(f.location, c.at) >= 8);
      if (far.length === 0) return c.fail('Não há ninguém ausente.');
      for (const f of c.inv ? all.filter((x) => !far.includes(x)) : far) c.heal(f, 5);
      const line = far.map((f) => `${bare(f.typeId)} a ${Math.round(dist(f.location, c.at))} m`);
      if (!c.inv) c.tell(line.join(', '));
    },
  ],
  [
    'CCC',
    'Magnitude Celeste',
    'Magnitudo Caelestis',
    'Voo pelo olhar, por 12 s: olhar para cima sobe, olhar para a frente desliza, olhar para baixo desce; agachar encerra.',
    'Três vezes grande e três vezes concorde: corpo, vista e vontade seguem juntos para o alto.',
    'O olhar move quem está à sua frente: o ser mirado sobe, desliza ou desce conforme você olha.',
    30,
    40,
    (c) => {
      const flyer = c.inv ? c.aim : c.me;
      if (!flyer) return c.fail('Mire quem há de voar.');
      c.fx(flyer, 'slow_falling', 18);
      c.every(0.5, 24, () => {
        if (c.sneak) return false;
        const { y } = c.look;
        c.fling(flyer, c.look, 0.55, y > 0.35 ? 0.55 : y < -0.35 ? -0.3 : 0.12);
        return true;
      });
    },
  ],
  [
    'CCD',
    'Constelação',
    'Constellatio',
    'Cada conjuração fixa uma estrela no ponto mirado, por 40 s; quem passar a 3 blocos de uma delas sofre 1 por estrela acesa, a cada 2 s. Até sete.',
    'Uma estrela é só um ponto; as que concordam formam figura e têm influência.',
    'As estrelas curam aliados em vez de ferir inimigos.',
    10,
    2,
    (c) => {
      const old = (c.prior?.stars as readonly string[] | undefined) ?? [];
      const here = up(c.top, 1);
      const stars = [...old, `${here.x} ${here.y} ${here.z}`].slice(-7);
      c.bag.stars = stars;
      const points = stars.map((s) => {
        const [x = 0, y = 0, z = 0] = s.split(' ').map(Number);
        return { x, y, z };
      });
      c.say(`${stars.length} estrela(s).`);
      c.every(2, 20, () => {
        points.forEach((p, i) => {
          c.beam('star', p, points[i + 1]);
          for (const e of c.inv ? c.folk(3, p) : c.foes(3, p)) {
            if (dist(e.location, p) > 4) continue;
            if (c.inv) c.heal(e, points.length / 2);
            else c.hurt(e, points.length);
          }
        });
      });
    },
  ],
  [
    'CCE',
    'Mutirão',
    'Opus Commune',
    'Por 60 s, cada bloco que você põe é seguido por mais dois iguais, na linha do seu olhar, tirados da sua mochila.',
    'Muitas mãos concordes fazem de um tijolo uma parede.',
    'Cada bloco que você quebra leva consigo os dois iguais seguintes na mesma linha.',
    12,
    45,
    (c) => {
      const line = (at: Vec): Vec[] => {
        const { x, z } = c.look;
        const step =
          Math.abs(x) > Math.abs(z)
            ? plus({ x: 0, y: 0, z: 0 }, Math.sign(x), 0, 0)
            : { x: 0, y: 0, z: Math.sign(z) || 1 };
        return [1, 2].map((n) => plus(at, step.x * n, 0, step.z * n));
      };
      if (c.inv)
        c.when('mine', 60, (ev) => {
          for (const p of line(ev.at)) if (c.type(p) === ev.type && c.dig(p)) c.wear(1);
        });
      else
        c.when('place', 60, (ev) => {
          for (const p of line(ev.at)) if (c.free(p) && c.take(ev.type)) c.turn(p, bare(ev.type));
        });
    },
  ],
  [
    'CCF',
    'Rosa dos Companheiros',
    'Rosa Sociorum',
    'Por 60 s, um fio de luz sai de você na direção de cada aliado a até 24 blocos, mais curto quanto mais perto ele está.',
    'Todos têm na mente o mesmo mapa e sabem onde está cada um.',
    'O fio sai de cada um deles para você, e todos ganham Velocidade enquanto vêm.',
    8,
    40,
    (c) =>
      c.every(2, 30, () => {
        for (const f of c.folk(24).slice(1, 7)) {
          const d = dist(f.location, c.at);
          if (c.inv) {
            c.beam('star', f.location, mid(f.location, c.at, Math.min(1, 3 / d)));
            if (d > 4) c.fx(f, 'speed', 3, 2);
          } else c.beam('star', c.at, mid(c.at, f.location, Math.min(1, 0.2 + d / 60)));
        }
      }),
  ],
  [
    'CCG',
    'Voo em Bando',
    'Volatus Gregis',
    'Por 40 s, cada bicho de asa a até 10 blocos (galinha, abelha, papagaio, morcego) deixa você mais leve: um grau de Salto cada, até quatro, e queda suave.',
    'Quem anda com as aves aprende a leveza delas.',
    'Você é que ensina: os bichos de asa sobem consigo a cada pulo seu.',
    11,
    30,
    (c) => {
      const birds = (): Being[] =>
        [...c.beasts(10), ...c.folk(10)].filter((e) =>
          /chicken|bee|parrot|bat|allay/.test(e.typeId),
        );
      const flock = birds().length;
      if (flock === 0) return c.fail('Nenhuma asa por perto.');
      if (c.inv)
        return c.when('jump', 40, () => {
          for (const b of birds()) c.fling(b, c.look, 0.4, 0.8);
        });
      c.fx(c.me, 'jump_boost', 40, Math.min(4, flock));
      c.fx(c.me, 'slow_falling', 40);
    },
  ],
  [
    'CCH',
    'Ponte de Copas',
    'Pons Frondium',
    'Mire uma árvore a até 16 blocos: uma passarela de folhas liga seus pés a ela, por 25 s.',
    'As copas, ao concordarem, fazem do bosque um só caminho.',
    'A árvore mirada estende sua copa sobre você: um teto de folhas de 5 por 5, por 25 s.',
    13,
    16,
    (c) => {
      if (!c.is(c.spot, 'log') && !c.is(c.spot, 'leaf')) return c.fail('Mire uma árvore.');
      if (c.inv) {
        for (const p of square(up(c.at, 3), 2)) c.temp(p, 'oak_leaves', 25);
        return;
      }
      const from = up(cell(c.at), -1);
      const steps = Math.ceil(dist(from, c.spot));
      for (let i = 1; i < steps; i += 1) {
        const p = mid(from, c.spot, i / steps);
        c.temp(p, 'oak_leaves', 25);
        c.temp(plus(p, 1, 0, 0), 'oak_leaves', 25);
      }
    },
  ],
  [
    'CCI',
    'Coluna d’Água',
    'Columna Aquae',
    'Levanta sob você uma coluna de água de 10 blocos por 15 s, para subir a nado.',
    'Água e ar concordam no úmido: uma sobe pelo outro.',
    'A coluna cai do alto sobre o ponto mirado: apaga, molha e derruba quem estiver ali.',
    15,
    18,
    (c) => {
      if (c.inv) {
        for (const e of [...c.foes(3, c.top), ...c.folk(3, c.top)]) {
          c.douse(e);
          if (e.isHostile) c.fx(e, 'slowness', 5, 3);
        }
        c.temp(up(c.top, 2), 'water', 3);
        return;
      }
      const foot = cell(c.at);
      let n = 0;
      while (n < 10 && c.temp(up(foot, n), 'water', 15)) n += 1;
      if (n < 3) c.fail('Falta altura para a coluna.');
    },
  ],
  [
    'CCK',
    'Da Mesma Têmpera',
    'Eiusdem Temperamenti',
    'Por 40 s, se as duas mãos seguram coisas do mesmo material (ferro com ferro, ouro com ouro), seu golpe soma 3 e a quebra acelera.',
    'Instrumentos do mesmo metal se respondem, como cordas afinadas.',
    'Se forem de materiais diferentes, a liga protege: Resistência enquanto durar.',
    12,
    35,
    (c) => {
      const stuff = (t: string | undefined): string =>
        /iron|gold|diamond|copper|stone|wood|netherite/.exec(t ?? '')?.[0] ?? '';
      const tuned = (): boolean =>
        stuff(c.hand?.typeId) !== '' && stuff(c.hand?.typeId) === stuff(c.off?.typeId);
      if (!c.inv)
        c.when('strike', 40, (ev) => {
          if (tuned()) ev.n += 3;
        });
      c.every(2, 20, () => {
        if (tuned() !== c.inv) c.fx(c.me, c.inv ? 'resistance' : 'haste', 3, 2);
      });
    },
  ],

  // ── CD·: greatness by Contrariety: great against small ────────────────────
  [
    'CDB',
    'Funda de Davi',
    'Funda David',
    'Seus próximos 3 projéteis, em 60 s, tiram um quarto da vida máxima (até 40) de quem for maior que você.',
    'O Senhor não salva pela espada: a pedra pequena derruba o gigante.',
    'Os próximos 3 projéteis poupam o pequeno: contra quem é menor que você, só o fazem recuar.',
    15,
    24,
    (c) =>
      c.when(
        'shot',
        60,
        (ev) => {
          const big = (ev.e?.health?.max ?? 0) > c.maxHp;
          if (c.inv && !big) c.push(ev.e, c.at, 1.8, 0.5);
          if (!c.inv && big) c.hurt(ev.e, Math.min(40, (ev.e?.health?.max ?? 0) / 4));
        },
        3,
      ),
  ],
  [
    'CDC',
    'Vento Contrário',
    'Ventus Contrarius',
    'Por 25 s, flecha ou projétil que o atingiria é detido e devolvido a quem o lançou.',
    'O anjo se põe no caminho e faz voltar pelo mesmo ar o que vinha contra você.',
    'O vento sopra a favor: a força do projétil detido vira impulso, e você avança na direção dele.',
    17,
    28,
    (c) =>
      c.when('hurt', 25, (ev) => {
        if (ev.kind !== 'projectile') return;
        ev.stop();
        if (c.inv) return c.pull(c.me, ev.at, 1.2, 0.35);
        const from = up(c.at, 1.6);
        const d = Math.max(1, dist(from, ev.at));
        const v = {
          x: ((ev.at.x - from.x) / d) * 2,
          y: ((ev.at.y + 1 - from.y) / d) * 2 + 0.05,
          z: ((ev.at.z - from.z) / d) * 2,
        };
        c.shoot('arrow', plus(from, v.x * 0.6, 0, v.z * 0.6), v);
      }),
  ],
  [
    'CDD',
    'Virar o Céu',
    'Caelum Vertere',
    'Passa o céu ao seu contrário: do dia para a mesma hora da noite, ou da noite para o dia.',
    'A maior contrariedade visível é a do dia e da noite; aqui uma cede lugar à outra.',
    'Vira o tempo, não a hora: do céu limpo à chuva, ou da chuva ao céu limpo.',
    60,
    600,
    (c) => {
      if (c.dim !== 'overworld') return c.fail('Aqui não há céu que virar.');
      if (c.inv) c.weather(c.sky === 'Clear' ? 'Rain' : 'Clear');
      else c.hour((c.time + 12000) % 24000);
    },
  ],
  [
    'CDE',
    'Pé de Chumbo',
    'Pes Plumbeus',
    'Por 25 s, nada o tira do lugar: cada golpe sofrido é seguido de parada imediata, e quem bate é que recua.',
    'A grandeza do homem firme se vê quando tudo o empurra em contrário.',
    'Vai com o golpe: cada ferida o lança 6 blocos para longe de quem a fez, com queda suave.',
    13,
    26,
    (c) =>
      c.when('hurt', 25, (ev) => {
        if (c.inv) {
          c.push(c.me, ev.at, 1.5, 0.5);
          return c.fx(c.me, 'slow_falling', 3);
        }
        c.after(0.5, () => c.halt(c.me));
        c.push(ev.e, c.at, 0.9);
      }),
  ],
  [
    'CDF',
    'Sombra de Gigante',
    'Umbra Gigantis',
    'Por 12 s, os inimigos com menos vida que você o veem enorme e fogem; os que têm mais nem se abalam.',
    'O medo aumenta na imagem o que o corpo não aumentou.',
    'Você parece menor do que é: os inimigos com mais vida que você vêm confiantes e com a guarda baixa.',
    14,
    22,
    (c) =>
      c.every(1, 12, () => {
        for (const e of c.foes(10)) {
          const weaker = (e.health?.current ?? 0) < c.hp;
          if (!c.inv && weaker) c.push(e, c.at, 0.7, 0.15);
          if (c.inv && !weaker) {
            c.pull(e, c.at, 0.3, 0.1);
            c.fx(e, 'weakness', 2);
          }
        }
      }),
  ],
  [
    'CDG',
    'Passo de Veludo',
    'Gradus Mollis',
    'Por 30 s, enquanto você andar agachado, inimigos a mais de 5 blocos perdem seu rastro: ficam parados e sem força.',
    'Contra o ouvido fino, o silêncio grande.',
    'Barulho de propósito: enquanto você estiver de pé, os inimigos a até 20 blocos o ouvem e vêm.',
    13,
    26,
    (c) =>
      c.every(1, 30, () => {
        if (c.sneak === c.inv) return;
        for (const e of c.foes(20)) {
          if (c.inv) c.provoke(e, c.me);
          else if (dist(e.location, c.at) > 5) {
            c.fx(e, 'slowness', 2, 7);
            c.fx(e, 'weakness', 2, 5);
          }
        }
        return c.inv ? false : undefined;
      }),
  ],
  [
    'CDH',
    'Voltar à Semente',
    'Reditus ad Semen',
    'A lavoura madura a até 4 blocos do ponto mirado recolhe-se toda: em vez de fruto, cada planta dá 3 sementes.',
    'O grande volta ao pequeno de onde saiu, e nele está inteiro outra vez.',
    'Da semente ao grande: gasta 8 sementes suas para amadurecer uma só planta.',
    10,
    14,
    (c) => {
      const crops = c.find('crop', 4, c.spot, 48);
      if (c.inv) {
        const young = crops.find((p) => !c.ripe(p));
        if (!young || !c.take('wheat_seeds', 8))
          return c.fail('Falta planta ou faltam 8 sementes.');
        return void c.ripen(young, 7);
      }
      const ripe = crops.filter((p) => c.ripe(p));
      if (ripe.length === 0) return c.fail('Não há nada maduro ali.');
      for (const p of ripe) {
        const root =
          /carrot|potato/.exec(c.type(p))?.[0] ??
          (c.type(p).includes('beet') ? 'beetroot_seeds' : 'wheat_seeds');
        c.ripen(p, -7);
        c.item(root, p, 3);
      }
    },
  ],
  [
    'CDI',
    'Ponte do Tempo',
    'Pons Temporis',
    'Por 20 s, o chão nasce sob seus passos: onde houver vazio, um piso de vidro aparece à sua frente e some 4 s depois.',
    'Contra o peso que puxa para baixo, o ar se faz firme pelo tempo exato de um passo.',
    'O chão é que falta aos outros: onde o inimigo mirado pisa, a terra some por 4 s.',
    18,
    24,
    (c) => {
      if (c.inv) {
        const e = c.foe();
        if (!e) return c.fail('Mire de quem tirar o chão.');
        return c.every(2, 3, () => {
          const n = c.now(e);
          if (!n) return false;
          for (const h of [1, 2]) c.veil(up(n.location, -h), 'air', 4);
          return true;
        });
      }
      c.every(0.5, 40, () => {
        for (const d of [0, 1, 2]) c.temp(c.ahead(d, -1), 'glass', 4);
      });
    },
  ],
  [
    'CDK',
    'Malho Largo',
    'Malleus Latus',
    'Por 20 s, cada bloco de pedra ou terra que você quebra leva os oito em volta, na face que você encara.',
    'O golpe pequeno em efeito grande: a ferramenta contraria sua própria medida.',
    'Precisão contra a largura: por 20 s a quebra é lentíssima, mas cada minério dá um a mais.',
    17,
    22,
    (c) => {
      if (c.inv) c.fx(c.me, 'mining_fatigue', 20);
      c.when('mine', 20, (ev) => {
        if (c.inv) {
          const gift = yieldOf(ev.type);
          if (gift) c.item(gift, ev.at);
          return;
        }
        if (/_ore|chest|log/.test(ev.type)) return;
        const { x, y, z } = c.look;
        const m = Math.max(Math.abs(x), Math.abs(y), Math.abs(z));
        for (let a = -1; a <= 1; a += 1) {
          for (let b = -1; b <= 1; b += 1) {
            const p =
              m === Math.abs(y)
                ? plus(ev.at, a, 0, b)
                : m === Math.abs(x)
                  ? plus(ev.at, 0, a, b)
                  : plus(ev.at, a, b, 0);
            if ((c.is(p, 'stone') || c.is(p, 'soil')) && c.dig(p)) c.wear(1);
          }
        }
      });
    },
  ],

  // ── CE·: greatness at the Beginning ───────────────────────────────────────
  [
    'CEB',
    'Faça-se a Luz',
    'Fiat Lux',
    'Por 90 s, cada vez que você entra numa escuridão (luz abaixo de 5), uma luz nasce ali e fica por 60 s.',
    'No princípio, a luz: a primeira palavra dita sobre as trevas.',
    'E separou a luz das trevas: apaga os lugares claros por onde você passa, para quem dorme.',
    12,
    40,
    (c) =>
      c.every(1, 90, () => {
        const head = up(c.at, 1);
        if (c.inv) {
          for (const p of c.find(['minecraft:light_block_15'], 3, head, 4)) c.temp(p, 'air', 60);
          return c.fx(c.me, 'night_vision', 13);
        }
        if (c.light(head) < 5) c.temp(up(c.at, 2), 'light_block_15', 60);
        return true;
      }),
  ],
  [
    'CEC',
    'Primeiro Voo',
    'Primus Volatus',
    'O próximo pulo, em 15 s, leva você a mais de 12 blocos de altura; depois, desce planando.',
    'O anjo aprende a voar no primeiro salto, e já é o maior.',
    'O próximo pulo o leva longe, não alto: 14 blocos na direção do olhar, rente ao chão.',
    13,
    14,
    (c) =>
      c.when(
        'jump',
        15,
        () => {
          c.fling(c.me, c.look, c.inv ? 3.2 : 0.2, c.inv ? 0.35 : 1.6);
          c.fx(c.me, 'slow_falling', c.inv ? 3 : 12);
        },
        1,
      ),
  ],
  [
    'CED',
    'Rasgou-se o Céu',
    'Scissum Est Caelum',
    'A céu aberto, uma coluna de luz desce no ponto mirado depois de 1,5 s: 14 de dano a até 2,5 blocos. Quem se mover escapa.',
    'O que vem do céu começa no alto e chega depois de anunciado.',
    'A coluna sobe: do ponto mirado, lança ao ar tudo o que estiver em cima, amigo ou inimigo.',
    17,
    12,
    (c) => {
      const mark = c.top;
      if (c.skylight(up(mark, 1)) < 14) return c.fail('Falta céu aberto ali.');
      c.circle('star', mark, 2.5);
      c.after(1.5, () => {
        c.beam('star', up(mark, 12), mark);
        c.sound('random.explode', 1.5);
        if (c.inv) {
          for (const e of [
            ...c.foes(2.5, mark),
            ...c.beasts(2.5, mark),
            ...c.folk(2.5, mark).filter((f) => dist(f.location, mark) < 3),
          ]) {
            c.fling(e, { x: 0, y: 0, z: 0 }, 0, 1.3);
            if (!e.isHostile) c.fx(e, 'slow_falling', 8);
          }
        } else for (const e of c.foes(2.5, mark)) c.hurt(e, 14);
      });
    },
  ],
  [
    'CEE',
    'Largada',
    'Carceres Aperti',
    'Dispara você em Velocidade máxima, que cai um grau a cada 3 s até sobrar cansaço.',
    'O homem começa grande e forte; a prudência é saber que não dura.',
    'Começa devagar e termina veloz: a cada 5 s, sem parar, sobe um grau, até o quinto.',
    12,
    26,
    (c) => {
      let last = c.at;
      const top = c.inv ? 1 : 5;
      c.fx(c.me, 'speed', 4, top);
      c.every(c.inv ? 5 : 3, c.inv ? 6 : 5, (beat) => {
        const moved = dist(c.at, last) > 1;
        last = c.at;
        if (c.inv) {
          if (moved) c.fx(c.me, 'speed', 6, Math.min(5, beat + 2));
          return moved;
        }
        if (beat < 4) c.fx(c.me, 'speed', 4, 4 - beat);
        else c.fx(c.me, 'slowness', 5);
        return true;
      });
    },
  ],
  [
    'CEF',
    'Planta da Obra',
    'Idea Operis',
    'Guarda na memória a forma de um cubo de 3 blocos em volta do ponto mirado. Conjurado de novo em 5 min, ergue-a noutro lugar com seus blocos.',
    'Toda obra grande começa na imaginação de quem a desenha.',
    'Guarda a forma espelhada: a segunda vez a ergue ao contrário, da direita para a esquerda.',
    10,
    3,
    (c) => {
      const base = up(c.spot, 1);
      const plan = c.prior?.plan as readonly string[] | undefined;
      if (!plan) {
        const seen: string[] = [];
        for (let y = 0; y < 3; y += 1) {
          for (const p of square(up(base, y), 1)) {
            const t = c.type(p);
            if (c.free(p) || t === '') continue;
            seen.push(`${(p.x - base.x) * (c.inv ? -1 : 1)} ${y} ${p.z - base.z} ${bare(t)}`);
          }
        }
        if (seen.length === 0) return c.fail('Não há forma alguma ali em cima.');
        c.bag.plan = seen;
        c.say(`${seen.length} bloco(s) na memória.`);
        return c.after(300, () => undefined);
      }
      let built = 0;
      for (const line of plan) {
        const [x, y, z, t = ''] = line.split(' ');
        const p = plus(base, Number(x), Number(y), Number(z));
        if (c.free(p) && c.take(t) && c.turn(p, t)) built += 1;
      }
      c.say(`${built} de ${plan.length} bloco(s) erguidos.`);
      return undefined;
    },
  ],
  [
    'CEG',
    'Rastro do Agressor',
    'Vestigium Aggressoris',
    'Quem o ferir primeiro, em 40 s, deixa rastro: por 60 s você vê onde ele está, mesmo atrás de paredes.',
    'A primeira dor aguça todos os sentidos na direção de onde veio.',
    'Quem você ferir primeiro perde o seu rastro: fica cego enquanto você não voltar a feri-lo, por até 12 s.',
    11,
    28,
    (c) =>
      c.when(
        c.inv ? 'strike' : 'hurt',
        40,
        (ev) => {
          const { e } = ev;
          if (!e) return;
          if (c.inv) {
            c.fx(e, 'blindness', 12);
            c.when('strike', 12, (again) => again.e?.id === e.id && c.unfx(e, 'blindness'));
            return;
          }
          c.every(2, 30, () => {
            const n = c.now(e);
            c.beam('flame', c.at, n?.location);
            return n !== null;
          });
        },
        1,
      ),
  ],
  [
    'CEH',
    'Semear a Lanço',
    'Serere Late',
    'Planta suas sementes, cenouras e batatas em toda terra arada vazia a até 7 blocos.',
    'O semeador saiu a semear: o princípio da colheita se faz de braço largo.',
    'Prepara antes de semear: ara a terra num raio de 2 blocos do ponto mirado, se houver água a 6 blocos.',
    11,
    12,
    (c) => {
      if (c.inv) {
        if (c.find('water', 6, c.spot, 1).length === 0) return c.fail('Falta água por perto.');
        const soil = square(c.spot, 2).filter((p) => c.is(p, 'soil') && c.free(up(p)));
        for (const p of soil) c.turn(p, 'farmland');
        return soil.length > 0 ? undefined : c.fail('Não há terra livre ali.');
      }
      const kinds: readonly (readonly [string, string])[] = [
        ['wheat_seeds', 'wheat'],
        ['carrot', 'carrots'],
        ['potato', 'potatoes'],
        ['beetroot_seeds', 'beetroot'],
      ];
      let sown = 0;
      for (const f of c.find('farmland', 7, up(c.at, -1), 60)) {
        if (!c.free(up(f))) continue;
        const kind = kinds.find(([seed]) => c.count(`minecraft:${seed}`) > 0);
        if (!kind || !c.take(kind[0])) break;
        if (c.turn(up(f), kind[1])) sown += 1;
      }
      return sown > 0
        ? c.say(`${sown} semeada(s).`)
        : c.fail('Falta semente ou terra arada vazia.');
    },
  ],
  [
    'CEI',
    'Passagem a Pé Enxuto',
    'Per Siccum Transitus',
    'Olhando para a água, abre nela um corredor de 8 blocos com paredes de vidro, por 25 s.',
    'O elemento se abre desde a margem, e quem começa a andar encontra o chão.',
    'O corredor é de gelo: 12 blocos de água sob seus pés endurecem em caminho, por 25 s.',
    17,
    26,
    (c) => {
      const { x, z } = c.look;
      const [dx, dz] = Math.abs(x) > Math.abs(z) ? [Math.sign(x), 0] : [0, Math.sign(z) || 1];
      const start = cell(c.at);
      let n = 0;
      for (let i = 1; i <= (c.inv ? 12 : 8); i += 1) {
        const p = plus(start, dx * i, -1, dz * i);
        if (c.inv) {
          if (c.is(p, 'water') && c.temp(p, 'packed_ice', 25)) n += 1;
          continue;
        }
        for (const h of [0, -1]) {
          const q = up(p, h);
          for (const s of [-1, 1]) {
            const wall = plus(q, dz * s, 0, dx * s);
            if (c.is(wall, 'water')) c.temp(wall, 'glass', 25);
          }
          if (c.is(q, 'water') && c.temp(q, 'air', 25)) n += 1;
        }
      }
      if (n === 0) c.fail('Fique à beira da água e olhe para ela.');
    },
  ],
  [
    'CEK',
    'Carro do Céu',
    'Currus Caeli',
    'Arranca três vezes na direção do olhar, cada vez mais rápido, e atira para os lados os inimigos que cruzar.',
    'O carro sai do repouso e já é o maior dos ímpetos.',
    'O carro passa sem você: três ondas saem na direção do olhar, arrastando o que encontrarem.',
    18,
    16,
    (c) => {
      const way = c.look;
      c.fx(c.me, 'slow_falling', 5);
      c.every(0.5, 3, (beat) => {
        const front = c.inv ? c.ahead(3 + beat * 4) : c.at;
        if (!c.inv) c.fling(c.me, way, 1.1 + beat * 0.5, 0.2 + Math.max(0, way.y) * 0.7);
        for (const e of c.foes(3, front)) {
          if (c.inv) c.fling(e, way, 1.5, 0.3);
          else c.push(e, front, 1.4);
          c.hurt(e, 4);
        }
        c.circle('flame', front, 1.5);
      });
    },
  ],

  // ── CF·: greatness by the Middle ──────────────────────────────────────────
  [
    'CFB',
    'Escada de Jacó',
    'Scala Iacob',
    'Ergue por 30 s uma escada de luz no ponto mirado: quem entra nela sobe; quem se agacha dentro dela desce devagar.',
    'A escada posta entre a terra e o céu, pela qual sobem e descem.',
    'Só desce: quem cai dentro dela chega ao chão sem dano, e os inimigos que nela entram são retidos.',
    16,
    28,
    (c) => {
      const foot = c.top;
      c.every(0.5, 60, (beat) => {
        const inColumn = (e: Being): boolean =>
          Math.hypot(e.location.x - foot.x - 0.5, e.location.z - foot.z - 0.5) < 1.6;
        for (const f of c.folk(20, up(foot, 8)).filter(inColumn)) {
          const down = c.inv || (f.id === c.me.id ? c.sneak : f.sneaking === true);
          c.fx(f, 'slow_falling', 4);
          if (!down) c.fling(f, { x: 0, y: 0, z: 0 }, 0, 0.55);
        }
        if (c.inv) for (const e of c.foes(3, foot).filter(inColumn)) c.fx(e, 'slowness', 2, 6);
        if (beat % 4 === 0) c.beam('star', foot, up(foot, 10));
      });
    },
  ],
  [
    'CFC',
    'Flecha que se Reparte',
    'Sagitta Partita',
    'Por 40 s, a flecha que acerta um inimigo se abre em três, que buscam outros inimigos a até 10 blocos dele.',
    'No meio do voo, o mensageiro se multiplica sem deixar de ser um.',
    'A flecha recolhe em vez de repartir: os inimigos a até 6 blocos do atingido são puxados para junto dele.',
    15,
    30,
    (c) =>
      c.when('shot', 40, (ev) => {
        if (!ev.e) return;
        const others = c.foes(c.inv ? 6 : 10, ev.at).filter((e) => e.id !== ev.e?.id);
        for (const e of others.slice(0, c.inv ? 8 : 3)) {
          if (c.inv) {
            c.pull(e, ev.at, 1);
            continue;
          }
          const from = up(ev.at, 1.5);
          const d = Math.max(1, dist(from, e.location));
          c.shoot('arrow', from, {
            x: ((e.location.x - from.x) / d) * 1.5,
            y: ((e.location.y + 1 - from.y) / d) * 1.5,
            z: ((e.location.z - from.z) / d) * 1.5,
          });
        }
      }),
  ],
  [
    'CFD',
    'Arco nas Nuvens',
    'Arcus in Nubibus',
    'Você percorre um arco no ar até o ponto mirado, por cima de muros e fossos, em 2 s.',
    'O arco-íris une dois pontos da terra passando pelo meio do céu.',
    'O arco vem de lá para cá: a criatura mirada é que o percorre até o seu lado.',
    17,
    14,
    (c) => {
      const rider = c.inv ? c.aim : c.me;
      const goal = c.ground(c.inv ? c.ahead(2) : c.top, 3);
      if (!rider || !goal) return c.fail('O arco precisa de dois pés.');
      const from = rider.location;
      const rise = 3 + dist(from, goal) / 3;
      c.fx(rider, 'slow_falling', 5);
      c.every(0.5, 4, (beat) => {
        const t = (beat + 1) / 4;
        const p = mid(from, goal, t);
        c.move(rider, up(p, Math.sin(Math.PI * t) * rise + 0.1));
      });
    },
  ],
  [
    'CFE',
    'De Mão em Mão',
    'De Manu in Manum',
    'Por 60 s, o que você soltar no chão vai parar aos pés do aliado para quem você olha, ou do mais próximo, a até 20 blocos.',
    'Entre quem dá e quem recebe, o caminho é encurtado por quem passa adiante.',
    'O que os outros soltarem perto deles vem parar aos seus pés.',
    8,
    30,
    (c) => {
      if (c.inv) {
        return c.every(1, 60, () => {
          for (const f of c.folk(20).slice(1)) {
            for (const d of c.drops(3, f.location).slice(0, 2)) c.move(d, c.at);
          }
        });
      }
      c.when('drop', 60, (ev) => {
        const seen = c.sight(20);
        const to = seen && !seen.isHostile ? seen : c.folk(20)[1];
        if (to) c.after(0.5, () => c.move(ev.e, up(to.location, 0.3)));
      });
    },
  ],
  [
    'CFF',
    'Palácio da Memória',
    'Palatium Memoriae',
    'Agachado, grava este lugar como sua âncora. De pé, leva você de volta a ela, de qualquer distância ou dimensão.',
    'A imaginação percorre num instante o que o corpo levaria dias a andar: basta um lugar bem lembrado.',
    'De pé, leva também os aliados a até 3 blocos, mas só na mesma dimensão.',
    40,
    60,
    (c) => {
      if (c.sneak) {
        c.setAnchor();
        return c.say('Lugar gravado.');
      }
      const goal = c.anchor;
      if (!goal) return c.fail('Agache-se e grave um lugar primeiro.');
      const party = c.inv ? c.folk(3).slice(1) : [];
      if (!c.toAnchor()) return c.fail('O caminho de volta está fechado.');
      for (const f of party) c.move(f, goal);
    },
  ],
  [
    'CFG',
    'Sentinelas Mansas',
    'Vigiles Mansueti',
    'Por 90 s, os animais a até 24 blocos vigiam por você: quando um inimigo chega a 7 blocos de um deles, você é avisado de onde.',
    'O sentido do animal é o meio pelo qual a sua atenção chega mais longe.',
    'Eles vigiam a si mesmos: o animal que tiver inimigo a 7 blocos corre para você.',
    11,
    50,
    (c) => {
      const known = new Set<string>();
      c.every(2, 45, () => {
        for (const w of c.beasts(24).slice(0, 10)) {
          const e = c.foes(7, w.location)[0];
          if (!e) continue;
          if (c.inv) c.pull(w, c.at, 0.7);
          else if (!known.has(e.id)) {
            known.add(e.id);
            c.beam('note', c.at, e.location);
            c.say(
              `${bare(w.typeId)} viu: ${bare(e.typeId)} a ${Math.round(dist(e.location, c.at))} m`,
            );
          }
        }
      });
    },
  ],
  [
    'CFH',
    'Cipó',
    'Liana',
    'Mire folhas ou tronco a até 16 blocos: um cipó o puxa num balanço até lá.',
    'O vegetal que se estende de galho em galho serve de meio a quem vai de um ao outro.',
    'O cipó puxa para baixo: colhe do alto a fruta ou o bloco de folha mirado e o traz a você.',
    11,
    6,
    (c) => {
      if (!c.is(c.spot, 'leaf') && !c.is(c.spot, 'log'))
        return c.fail('O cipó só se prende em árvore.');
      if (c.inv) {
        const kind = bare(c.type(c.spot));
        if (!c.wipe(c.spot)) return c.fail('Não se soltou.');
        c.give(kind.includes('oak_leaves') ? 'apple' : kind);
        return;
      }
      const d = dist(c.at, c.spot);
      c.fx(c.me, 'slow_falling', 4);
      c.pull(c.me, c.spot, Math.min(2.4, 0.5 + d / 7), 0.35 + Math.max(0, c.spot.y - c.at.y) / 9);
    },
  ],
  [
    'CFI',
    'Eixo Transversal do Intelecto (CFI)',
    'Triangulum Transversum CFI',
    'Por 60 s, seu corpo se ajusta ao meio em que está: na água respira e nada, no fogo não queima, no ar plana, no escuro da terra enxerga.',
    'Conhecer o meio é passar por ele sem ser por ele vencido.',
    'O meio se ajusta a você: água vira gelo sob seus pés e lava vira basalto, por 10 s cada.',
    20,
    50,
    (c) =>
      c.every(1, 60, () => {
        const { me } = c;
        if (c.inv) {
          for (const p of square(up(c.at, -1), 1)) {
            if (c.is(p, 'water')) c.temp(p, 'packed_ice', 10);
            else if (c.is(p, 'lava')) c.temp(p, 'basalt', 10);
          }
          return;
        }
        if (me.inWater) c.fx(me, 'conduit_power', 3);
        if (me.onFire || c.find('lava', 2, c.at, 1).length > 0) c.fx(me, 'fire_resistance', 4);
        if (me.onGround === false) c.fx(me, 'slow_falling', 2);
        if (c.light(c.at) < 5) c.fx(me, 'night_vision', 13);
      }),
  ],
  [
    'CFK',
    'Vidro Ardente',
    'Speculum Ustorium',
    'De dia, a céu aberto, a luz do sol se junta no inimigo que você mantiver na mira: 1 de dano, depois 2, 3... até 6 por meio segundo. Desviar recomeça.',
    'A lente, posta no meio entre o sol e o alvo, faz de muita luz um só ponto.',
    'A lente espalha: por 10 s, todos os inimigos na sua frente ficam ofuscados.',
    18,
    18,
    (c) => {
      if (!c.isDay || c.skylight(up(c.at)) < 14) return c.fail('Falta sol sobre você.');
      if (c.inv) {
        return c.every(1, 10, () => {
          for (const e of c.foes(6, c.ahead(6))) c.fx(e, 'blindness', 3);
        });
      }
      let heat = 0;
      let last = '';
      c.every(0.5, 16, () => {
        const e = c.sight(18);
        heat = e && e.id === last ? Math.min(6, heat + 1) : 1;
        last = e?.id ?? '';
        if (c.hurt(e, heat, 'fire')) c.beam('flame', c.at, e?.location);
        if (heat >= 5) c.burn(e, 3);
      });
    },
  ],

  // ── CG·: greatness at the End ─────────────────────────────────────────────
  [
    'CGB',
    'Peregrino',
    'Peregrinus',
    'Por 10 min, cada 60 blocos andados curam 4 e saciam 1; ao completar 600, dá 30 de experiência e Absorção.',
    'A grandeza do peregrino está no caminho inteiro, e o prêmio no fim dele.',
    'Peregrino imóvel: a cada 30 s no mesmo lugar, 10 de mana; sair dele encerra.',
    9,
    300,
    (c) => {
      let last = c.at;
      let walked = 0;
      let paid = 0;
      if (c.inv) {
        return c.every(30, 10, () => {
          if (dist(c.at, last) > 2) return false;
          c.addMana(10);
          return true;
        });
      }
      c.every(1, 600, () => {
        walked += Math.min(12, dist(c.at, last));
        last = c.at;
        if (walked >= (paid + 1) * 60) {
          paid += 1;
          c.heal(c.me, 4);
          c.feed(1);
          c.say(`${Math.round(walked)} blocos de caminho.`);
        }
        if (paid < 10) return true;
        c.xp(30);
        c.fx(c.me, 'absorption', 120, 3);
        return false;
      });
    },
  ],
  [
    'CGC',
    'Mergulho do Falcão',
    'Lapsus Falconis',
    'Por 60 s, agachar no ar põe você de imediato no chão que estiver logo abaixo, sem dano, a até 40 blocos.',
    'A asa que sabe subir sabe também acabar o voo.',
    'Agachar no chão põe você no ar, 10 blocos acima, planando.',
    14,
    26,
    (c) =>
      c.when('sneak', 60, () => {
        const here = cell(c.at);
        if (c.inv) {
          if (c.me.onGround === false) return;
          c.move(c.me, up(c.at, c.free(up(here, 10)) ? 10 : 4));
          return c.fx(c.me, 'slow_falling', 10);
        }
        for (let h = 2; h < 40; h += 1) {
          if (c.free(up(here, -h))) continue;
          c.move(c.me, up(plus(here, 0.5, 0, 0.5), 1 - h));
          c.circle('star', c.at, 2);
          return;
        }
      }),
  ],
  [
    'CGD',
    'Até Onde a Vista Alcança',
    'Quousque Visus',
    'De dia e a céu aberto, leva você ao fim da sua vista: o lugar mirado a até 60 blocos.',
    'O horizonte é o fim que o céu põe à grandeza do olhar.',
    'De noite, leva você até a luz acesa mais distante que estiver a até 10 blocos.',
    34,
    45,
    (c) => {
      if (c.inv) {
        if (c.isDay) return c.fail('Espere a noite.');
        const lamp = c.find('light', 10, c.at, 32).at(-1);
        const place = lamp && c.ground(plus(lamp, 1, 0, 0), 3);
        return place && c.move(c.me, place) ? undefined : c.fail('Nenhuma luz ao longe.');
      }
      if (!c.isDay || c.skylight(up(c.at)) < 14) return c.fail('Falta dia e céu aberto.');
      const far = c.gaze(60);
      const goal = far && c.ground(up(far), 3);
      if (!goal || !c.move(c.me, goal)) c.fail('A vista não encontra onde pousar.');
      return undefined;
    },
  ],
  [
    'CGE',
    'Coluna do Estilita',
    'Columna Stylitae',
    'Uma coluna de pedra cresce sob seus pés, meio segundo por bloco, até você agachar, bater no teto ou chegar a 16.',
    'O homem sobe até onde quer parar; o fim está em suas mãos.',
    'A coluna recolhe: você desce, um bloco por vez, cavando a pedra sob os pés até agachar.',
    15,
    20,
    (c) => {
      c.every(0.5, 16, () => {
        if (c.sneak) return false;
        const foot = cell(c.at);
        if (c.inv) {
          if (!c.is(up(foot, -1), 'stone') && !c.is(up(foot, -1), 'soil')) return false;
          return c.dig(up(foot, -1));
        }
        if (!c.free(up(foot, 2)) || !c.move(c.me, up(plus(foot, 0.5, 0, 0.5), 1))) return false;
        return c.temp(foot, 'stone_bricks', 60);
      });
    },
  ],
  [
    'CGF',
    'Saída do Labirinto',
    'Exitus Labyrinthi',
    'Debaixo da terra, procura em volta o ponto de céu mais próximo, a até 32 blocos, e o aponta por 20 s.',
    'A imaginação perdida se acalma quando vê o fim do corredor.',
    'Procura o ponto mais fundo e escuro, e aponta para ele.',
    12,
    16,
    (c) => {
      let best: Vec | null = null;
      for (const r of [6, 12, 20, 32]) {
        for (const p of ring(c.at, r, 12)) {
          for (const h of c.inv ? [-20, -14, -8, -4] : [0, 6, 14, -6]) {
            const q = up(p, h);
            if (best || !c.free(q)) continue;
            if (c.inv ? c.light(q) === 0 : c.skylight(q) > 10) best = q;
          }
        }
      }
      const exit = best;
      if (!exit) return c.fail('Nenhuma saída a 32 blocos.');
      c.say(`Saída a ${Math.round(dist(exit, c.at))} blocos.`);
      c.every(1, 20, () =>
        c.beam('star', c.at, mid(c.at, exit, Math.min(1, 8 / dist(exit, c.at)))),
      );
    },
  ],
  [
    'CGG',
    'Fim da Corrida',
    'Finis Cursus',
    'Por 15 s, o inimigo que se afastar mais de 7 blocos de onde estava desaba de cansaço por 8 s.',
    'O animal corre enquanto tem fôlego; o fôlego tem um fim.',
    'Quem não se mover 3 blocos em 6 s é que é castigado: 8 de dano.',
    13,
    20,
    (c) => {
      const start = new Map(c.foes(14).map((e) => [e.id, e.location]));
      if (start.size === 0) return c.fail('Ninguém corre aqui.');
      c.every(1, c.inv ? 6 : 15, (beat) => {
        for (const [id, from] of start) {
          const e = c.foes(24).find((f) => f.id === id);
          if (!e) continue;
          const run = dist(e.location, from);
          if (c.inv ? beat === 5 && run < 3 : run > 7) {
            start.delete(id);
            if (c.inv) c.hurt(e, 8);
            else {
              c.fx(e, 'slowness', 8, 6);
              c.fx(e, 'weakness', 8, 3);
            }
          }
        }
      });
    },
  ],
  [
    'CGH',
    'No Topo da Árvore',
    'In Cacumine',
    'Leva você ao topo da árvore mirada, acima da última folha.',
    'O fim da árvore é a copa, de onde se vê o bosque inteiro.',
    'Leva você do alto ao pé da árvore, sem queda.',
    11,
    8,
    (c) => {
      if (!c.is(c.spot, 'leaf') && !c.is(c.spot, 'log')) return c.fail('Mire uma árvore.');
      const step = c.inv ? -1 : 1;
      for (let h = 1; h < 30; h += 1) {
        const p = up(c.spot, h * step);
        const wood = c.is(p, 'leaf') || c.is(p, 'log') || c.free(p);
        if (c.inv && !wood) return void c.move(c.me, c.ground(up(plus(p, 1, 0, 0), 1), 2));
        if (!c.inv && c.free(p) && c.free(up(p)) && !c.is(up(p, 2), 'leaf')) {
          return void c.move(c.me, plus(p, 0.5, 0.1, 0.5));
        }
      }
      c.fail('Não achei o topo.');
    },
  ],
  [
    'CGI',
    'Sondar o Fundo',
    'Profundum Tentare',
    'Fura um poço de 1 bloco para baixo no ponto mirado até achar um vão ou chegar a 24 de fundura; para antes de lava.',
    'A pedra tem um fim: quem persevera na mesma direção o encontra.',
    'Fura para cima, acima da sua cabeça, até achar um vão ou 24 blocos.',
    18,
    20,
    (c) => {
      const mouth = c.inv ? up(cell(c.at), 2) : c.spot;
      let depth = 0;
      while (depth < 24) {
        const p = up(mouth, c.inv ? depth : -depth);
        const next = up(p, c.inv ? 1 : -1);
        if (depth > 1 && c.free(p)) break;
        if (c.is(next, 'lava') || c.is(next, 'water') || (!c.free(p) && !c.dig(p))) break;
        depth += 1;
      }
      if (depth === 0) return c.fail('A pedra não cede aqui.');
      c.wear(Math.ceil(depth / 3));
      c.say(`${depth} bloco(s) de fundura.`);
    },
  ],
  [
    'CGK',
    'Canto do Cisne',
    'Cantus Cygni',
    'Por 30 s, quanto mais gasta estiver a arma na sua mão, maior o golpe: soma até 8 quando ela está a ponto de quebrar.',
    'O instrumento dá o melhor de si no fim.',
    'Quanto mais nova, melhor: soma até 5 quando está intacta, e gasta o dobro.',
    12,
    30,
    (c) =>
      c.when('strike', 30, (ev) => {
        const wear = c.hand?.wear ?? 0;
        if ((c.hand?.maxDurability ?? 0) === 0) return;
        ev.n += c.inv ? 5 * (1 - wear) : 8 * wear;
        if (c.inv) c.wear(1);
      }),
  ],

  // ── CH·: greatness by the Greater ─────────────────────────────────────────
  [
    'CHB',
    'Nave Alta',
    'Navis Alta',
    'Mede o vão entre você e o teto: cada bloco de altura devolve 2 de mana, até 40. A céu aberto não vale.',
    'A igreja alta levanta a alma de quem entra nela.',
    'Capela baixa: sob teto de até 3 blocos, cura 8 e tira um mal.',
    2,
    120,
    (c) => {
      let h = 1;
      while (h < 40 && c.free(up(c.at, h))) h += 1;
      if (h >= 40) return c.fail('Falta um teto sobre você.');
      if (c.inv) {
        if (h > 4) return c.fail('O teto é alto demais.');
        c.heal(c.me, 8);
        return void c.unfx(c.me, c.cleanse(c.me)[0]?.id ?? '');
      }
      c.addMana(Math.min(40, h * 2));
      c.say(`Nave de ${h} blocos.`);
    },
  ],
  [
    'CHC',
    'Embalo',
    'Impetus',
    'Por 30 s, enquanto você corre sem parar, a velocidade sobe um grau por segundo, até cinco, e quem estiver no caminho leva um encontrão.',
    'O movimento do anjo não cansa: cresce com o próprio movimento.',
    'O embalo vira escudo: parado, a cada segundo sobe um grau de Resistência, até três.',
    14,
    30,
    (c) => {
      let last = c.at;
      let gain = 0;
      c.every(1, 30, () => {
        const ran = dist(c.at, last);
        last = c.at;
        const good = c.inv ? ran < 0.4 : ran > 3;
        gain = good ? Math.min(c.inv ? 3 : 5, gain + 1) : 0;
        if (gain === 0) return;
        c.fx(c.me, c.inv ? 'resistance' : 'speed', 2, gain);
        if (!c.inv && gain > 2) {
          for (const e of c.foes(2)) {
            c.hurt(e, gain * 1.5);
            c.push(e, c.at, 1.2);
          }
        }
      });
    },
  ],
  [
    'CHD',
    'Maré da Lua',
    'Aestus Lunae',
    'À noite, a lua o levanta: quanto mais cheia, mais alto o pulo e mais lenta a queda, por 60 s.',
    'O astro maior da noite puxa as águas, e um pouco também a quem o olha.',
    'Lua nova pesa: quanto mais escura, mais firme você fica no chão, com Resistência.',
    12,
    45,
    (c) => {
      if (c.isDay) return c.fail('A lua não está no céu.');
      const full = Math.abs(4 - c.moon); // 4 = full, 0 = new
      if (c.inv) return c.fx(c.me, 'resistance', 60, Math.max(1, Math.round((4 - full) / 2) + 1));
      if (full === 0) return c.fail('A lua está nova.');
      c.fx(c.me, 'jump_boost', 60, full);
      if (full > 1) c.fx(c.me, 'slow_falling', 60);
    },
  ],
  [
    'CHE',
    'Passo que Estremece',
    'Gressus Tremens',
    'Por 20 s, cada pulo seu, ao cair, faz tremer o chão: 4 de dano e um solavanco nos inimigos a até 4 blocos.',
    'O homem de maior estatura se sente antes de se ver.',
    'O chão treme a favor: cada pulo ergue também os aliados e os livra da queda.',
    15,
    22,
    (c) =>
      c.when('jump', 20, () =>
        c.after(1, () => {
          c.circle('smoke', c.at, 4);
          if (c.inv) {
            for (const f of c.folk(4).slice(1)) {
              c.fling(f, c.look, 0.1, 0.7);
              c.fx(f, 'slow_falling', 3);
            }
          } else
            for (const e of c.foes(4)) {
              c.hurt(e, 4);
              c.fling(e, { x: 0, y: 0, z: 0 }, 0, 0.45);
            }
        }),
      ),
  ],
  [
    'CHF',
    'Espantalho',
    'Terriculum',
    'Ergue no ponto mirado um boneco por 12 s: os inimigos a até 14 blocos se voltam contra ele, não contra você.',
    'Uma imagem maior que a coisa: quem se fia na aparência bate na palha.',
    'O boneco assusta de verdade: ninguém hostil consegue ficar a menos de 5 blocos dele.',
    15,
    24,
    (c) => {
      const puppet = c.ally('armor_stand', plus(c.top, 0.5, 0, 0.5), 12);
      if (!puppet) return c.fail('Não há onde fincá-lo.');
      c.every(1, 12, (beat) => {
        for (const e of c.foes(c.inv ? 5 : 14, puppet.location)) {
          if (c.inv) c.push(e, puppet.location, 0.9);
          else if (beat % 3 === 0) c.provoke(e, puppet);
        }
      });
    },
  ],
  [
    'CHG',
    'Estouro da Manada',
    'Impetus Armenti',
    'O maior animal a até 12 blocos investe contra o inimigo mirado: o dano é metade da vida dele, até 20, e ele não se fere.',
    'No bicho grande, a força dos sentidos é toda de uma vez.',
    'Os menores é que investem: cada animal pequeno dali dá uma bicada de 2.',
    15,
    18,
    (c) => {
      const herd = c.beasts(12);
      const e = c.foe();
      if (!e || herd.length === 0) return c.fail('Falta animal ou falta inimigo.');
      const size = (b: Being): number => b.health?.max ?? 0;
      const big = herd.reduce((a, b) => (size(b) > size(a) ? b : a));
      const team = c.inv ? herd.filter((b) => size(b) <= 10).slice(0, 8) : [big];
      for (const b of team) c.pull(b, e.location, 1.8, 0.2);
      c.after(1, () => {
        c.hurt(e, c.inv ? team.length * 2 : Math.min(20, size(big) / 2));
        c.push(e, big.location, 1.4);
      });
    },
  ],
  [
    'CHH',
    'Bosque num Gesto',
    'Nemus Uno Gestu',
    'Planta suas mudas em grade, de 4 em 4 blocos, na terra livre a até 8 blocos: nove no máximo.',
    'A maior das obras vegetais é o bosque, e começa por muitas mudas de uma vez.',
    'Planta uma cerca viva: suas mudas em círculo de 4 blocos à sua volta.',
    12,
    20,
    (c) => {
      const kinds = ['oak', 'birch', 'spruce', 'jungle', 'acacia', 'cherry'].map(
        (w) => `${w}_sapling`,
      );
      const spots = c.inv
        ? ring(c.at, 4, 12)
        : square(c.at, 8).filter(
            (p) => (p.x - cell(c.at).x) % 4 === 0 && (p.z - cell(c.at).z) % 4 === 0,
          );
      let planted = 0;
      for (const s of spots) {
        const p = c.ground(s, 3);
        const kind = kinds.find((k) => c.count(`minecraft:${k}`) > 0);
        if (!kind || planted >= (c.inv ? 12 : 9)) break;
        if (p && c.is(up(p, -1), 'soil') && c.take(kind) && c.turn(p, kind)) planted += 1;
      }
      if (planted === 0) c.fail('Falta muda ou falta terra livre.');
    },
  ],
  [
    'CHI',
    'Filão Mestre',
    'Vena Magistra',
    'Compara os minérios a até 10 blocos e aponta por 12 s onde está o de maior quantidade, com a conta de cada um.',
    'Entre os corpos da terra, mostra primeiro o que é maior.',
    'Aponta o mais precioso, não o maior: diamante, esmeralda, ouro, nessa ordem.',
    14,
    12,
    (c) => {
      const veins = new Map<string, Vec[]>();
      for (const p of c.find('ore', 10, c.at, 200)) {
        const kind = bare(c.type(p)).replace('deepslate_', '').replace('_ore', '');
        veins.set(kind, [...(veins.get(kind) ?? []), p]);
      }
      if (veins.size === 0) return c.fail('Nenhum minério a 10 blocos.');
      const ranked = [...veins].sort((a, b) => b[1].length - a[1].length);
      const noble = ['ancient_debris', 'diamond', 'emerald', 'gold', 'lapis', 'redstone', 'iron'];
      const pick = c.inv
        ? (noble.map((n) => ranked.find(([k]) => k === n)).find((r) => r) ?? ranked[0])
        : ranked[0];
      c.tell(ranked.map(([k, v]) => `${k}: ${v.length}`).join(', '));
      c.every(1, 12, () => {
        for (const p of pick?.[1].slice(0, 4) ?? []) c.beam('spell', c.at, p);
      });
    },
  ],
  [
    'CHK',
    'Guardar no Lugar Certo',
    'Suo Quidque Loco',
    'Tudo o que você carrega e já existe em algum baú a até 10 blocos vai para esse baú, sem abri-lo.',
    'O instrumento maior guarda o menor: a casa grande tem lugar para cada coisa.',
    'Traz de um baú uma pilha do que você segura na mão.',
    11,
    10,
    (c) => {
      const boxes = c.find('chest', 10, c.at, 12);
      if (boxes.length === 0) return c.fail('Nenhum baú por perto.');
      let moved = 0;
      for (const b of boxes) {
        if (c.inv) {
          const kind = c.hand?.typeId;
          if (kind && moved === 0) moved = c.fetch(b, kind, 64);
          continue;
        }
        for (const kind of new Set(c.inside(b).map((i) => i.typeId))) {
          if (kind !== c.hand?.typeId) moved += c.stash(b, kind, 999);
        }
      }
      if (moved === 0) return c.fail('Nada a mover.');
      c.say(`${moved} item(ns).`);
    },
  ],

  // ── CI·: greatness by Equality ────────────────────────────────────────────
  [
    'CIB',
    'Quatro Braços da Cruz',
    'Quattuor Bracchia Crucis',
    'Do lugar onde você está saem quatro raios iguais, em cruz, de 12 blocos: ferem 9 dos inimigos sobre eles e curam 5 dos aliados.',
    'A largura, o comprimento, a altura e a profundidade: quatro medidas iguais num só sinal.',
    'Os raios vêm de fora para dentro e trazem ao centro quem estiver sobre eles.',
    18,
    16,
    (c) => {
      const centre = c.at;
      for (const s of SIDES) c.beam('star', centre, plus(centre, s.x * 12, 0, s.z * 12));
      const onArm = (e: Being): boolean =>
        Math.min(Math.abs(e.location.x - centre.x), Math.abs(e.location.z - centre.z)) < 1.3;
      for (const e of [...c.foes(12), ...c.folk(12).slice(1)].filter(onArm)) {
        if (c.inv) c.pull(e, centre, 1.6);
        else if (e.isHostile) c.hurt(e, 9);
        else c.heal(e, 5);
      }
    },
  ],
  [
    'CIC',
    'Flecha Gêmea',
    'Sagitta Gemina',
    'Por 40 s, onde sua flecha cair, o ponto oposto a ela em relação a você também é ferido: 7 a até 2 blocos.',
    'Dois anjos voam em par: o que um faz à direita, o outro faz à esquerda.',
    'O ponto oposto é que cura: 5 dos aliados que estiverem ali.',
    13,
    30,
    (c) =>
      c.when('shot', 40, (ev) => {
        const other = mirror(ev.at, c.at);
        c.beam('star', c.at, other);
        for (const e of c.inv ? c.folk(2.5, other) : c.foes(2, other)) {
          if (c.inv && dist(e.location, other) <= 3) c.heal(e, 5);
          else c.hurt(e, 7);
        }
      }),
  ],
  [
    'CID',
    'Órbita',
    'Orbis Caelestis',
    'Por 5 s, os inimigos a até 8 blocos giram em volta de você, todos à mesma distância, sem conseguir bater.',
    'Os corpos do céu guardam distância igual do centro e andam em círculo.',
    'Os aliados é que giram, em anel de guarda, com Resistência.',
    19,
    26,
    (c) => {
      const bodies = c.inv ? c.folk(8).slice(1) : c.foes(8);
      if (bodies.length === 0) return c.fail('Não há corpos a girar.');
      const n = bodies.length;
      c.every(0.5, 10, (beat) => {
        const lane = ring(c.at, 5, 24);
        bodies.forEach((e, i) => {
          const slot = lane[(beat + Math.round((i * 24) / n)) % 24];
          c.move(e, slot && c.ground(slot, 3));
          c.fx(e, c.inv ? 'resistance' : 'weakness', 1, 5);
        });
      });
    },
  ],
  [
    'CIE',
    'Golpe Repartido',
    'Ictus Aequus',
    'Por 20 s, o dano de cada golpe seu aumenta metade e é repartido por igual entre os inimigos a até 6 blocos do atingido.',
    'O homem justo não descarrega em um só o que é de todos.',
    'Você reparte o que sofre: cada ferida sua é dividida igualmente com os inimigos a até 6 blocos.',
    15,
    22,
    (c) =>
      c.when(c.inv ? 'hurt' : 'strike', 20, (ev) => {
        const others = c.foes(6, ev.e?.location ?? c.at).filter((e) => e.id !== ev.e?.id || c.inv);
        const part = (ev.n * (c.inv ? 1 : 1.5)) / (others.length + 1);
        ev.n = part;
        for (const e of others) c.hurt(e, part);
      }),
  ],
  [
    'CIF',
    'Pelas Costas do Espelho',
    'Post Speculum',
    'Põe você do outro lado do inimigo mirado, à mesma distância, olhando para as costas dele.',
    'O espelho mostra a imagem à mesma distância, do lado contrário.',
    'Põe o inimigo mirado do seu outro lado, às suas costas, atordoado por 3 s.',
    14,
    10,
    (c) => {
      const e = c.foe(14);
      if (!e) return c.fail('Falta quem sirva de espelho.');
      const goal = c.ground(c.inv ? mirror(e.location, c.at) : mirror(c.at, e.location), 4);
      if (!goal || !c.move(c.inv ? e : c.me, goal)) return c.fail('Do outro lado não há lugar.');
      if (c.inv) c.fx(e, 'slowness', 3, 7);
      else c.face(e, mirror(goal, e.location));
    },
  ],
  [
    'CIG',
    'O Dom do Bicho',
    'Donum Bestiae',
    'Dá a você por 60 s o dom da criatura mirada: gato vê no escuro, cavalo corre, coelho salta, galinha plana, peixe respira, lobo morde.',
    'Os sentidos do homem se igualam por um tempo aos do animal que ele observa.',
    'Dá ao animal o seu dom: a força de quem aguenta. Ele ganha Resistência e vida.',
    13,
    26,
    (c) => {
      const e = c.aim;
      if (!e) return c.fail('Mire a criatura.');
      if (c.inv) {
        c.heal(e, 10);
        return c.fx(e, 'resistance', 60, 2);
      }
      const gifts: readonly (readonly [RegExp, string])[] = [
        [/cat|ocelot|bat|enderman/, 'night_vision'],
        [/horse|donkey|fox|chicken_jockey/, 'speed'],
        [/rabbit|goat|frog|slime|spider/, 'jump_boost'],
        [/chicken|parrot|bee|phantom|allay/, 'slow_falling'],
        [/cod|salmon|dolphin|squid|axolotl|drowned|turtle/, 'water_breathing'],
        [/wolf|bear|zombie/, 'strength'],
        [/strider|blaze|magma/, 'fire_resistance'],
        [/cow|sheep|pig|villager|golem/, 'resistance'],
      ];
      const gift = gifts.find(([kind]) => kind.test(e.typeId))?.[1] ?? 'speed';
      c.fx(c.me, gift, 60);
      c.say(`Dom recebido: ${gift}.`);
    },
  ],
  [
    'CIH',
    'Sulco Reto',
    'Sulcus Rectus',
    'Ara uma linha reta de 9 blocos na direção do olhar e planta nela as suas sementes, uma por bloco.',
    'A linha é a grandeza de uma só medida, igual em todos os seus pontos.',
    'Abre estrada: 12 blocos de relva ou terra em linha reta viram caminho batido, para sempre; e por 2 min quem de vocês pisar caminho batido, a até 12 blocos de você, anda mais rápido.',
    12,
    10,
    (c) => {
      let n = 0;
      if (c.inv) {
        for (let d = 0; d < 12; d += 1) {
          const p = c.ground(c.ahead(d), 2);
          if (p && c.is(up(p, -1), 'soil') && c.turn(up(p, -1), 'grass_path')) n += 1;
        }
        if (n === 0) return c.fail('Falta relva ou terra nesta linha.');
        return c.every(1, 120, () => {
          for (const f of c.folk(12)) {
            const under = [up(f.location, -0.1), up(f.location, -1)];
            if (under.some((p) => c.type(p).endsWith('grass_path'))) c.fx(f, 'speed', 2, 2);
          }
        });
      }
      for (let d = 1; d <= 9; d += 1) {
        const p = c.ground(c.ahead(d), 1) ?? c.ahead(d);
        if (!c.is(up(p, -1), 'soil') || !c.free(p) || !c.turn(up(p, -1), 'farmland')) continue;
        n += 1;
        if (c.take('wheat_seeds')) c.turn(p, 'wheat');
      }
      if (n === 0) c.fail('Esta linha não se deixa arar.');
      return undefined;
    },
  ],
  [
    'CII',
    'Terraplenagem',
    'Complanatio',
    'Limpa, à altura dos seus pés, um quadrado de 5 por 5 e 2 de altura: tudo o que for terra, pedra ou areia sai.',
    'Os elementos postos no mesmo nível, sem monte nem vale.',
    'Enche em vez de limpar: completa com sua terra ou pedra o quadrado de 5 por 5 sob seus pés.',
    18,
    18,
    (c) => {
      let n = 0;
      if (c.inv) {
        for (const p of square(up(c.at, -1), 2)) {
          const stuff = ['dirt', 'cobblestone'].find((b) => c.count(`minecraft:${b}`) > 0);
          if (stuff && c.free(p) && c.take(stuff) && c.turn(p, stuff)) n += 1;
        }
      } else {
        for (const h of [1, 0]) {
          for (const p of square(up(c.at, h), 2)) {
            if ((c.is(p, 'soil') || c.is(p, 'stone') || c.is(p, 'sand')) && c.dig(p)) n += 1;
          }
        }
      }
      if (n === 0) c.fail('Já está plano.');
    },
  ],
  [
    'CIK',
    'Construir em Simetria',
    'Aedificatio Symmetrica',
    'Por 2 min, cada bloco que você põe é repetido do outro lado, em espelho, em volta do lugar onde conjurou, com seus blocos.',
    'A régua e o espelho: o que se faz de um lado se deve ao outro.',
    'Cada bloco que você tira é tirado também do lado oposto.',
    12,
    60,
    (c) => {
      const axis = plus(cell(c.at), 0, 0, 0);
      c.circle('star', c.at, 1);
      c.when(c.inv ? 'mine' : 'place', 120, (ev) => {
        const twin = cell(mirror(ev.at, axis));
        if (c.inv) {
          if (c.type(twin) === ev.type) c.dig(twin);
        } else if (c.free(twin) && c.take(ev.type)) c.turn(twin, bare(ev.type));
      });
    },
  ],

  // ── CK·: greatness in the Least ───────────────────────────────────────────
  [
    'CKB',
    'Porta Estreita',
    'Angusta Porta',
    'Atravessa a parede à sua frente, se tiver até 4 blocos de espessura e houver lugar do outro lado.',
    'Estreita é a porta e apertado o caminho, e do outro lado é largo.',
    'Atravessa o chão: desce ao primeiro vão sob seus pés, a até 6 blocos.',
    14,
    8,
    (c) => {
      const here = cell(c.at);
      if (c.inv) {
        for (let h = 2; h <= 7; h += 1) {
          const p = up(here, -h);
          if (c.free(p) && c.free(up(p)) && c.move(c.me, plus(p, 0.5, 0.1, 0.5))) return;
        }
        return c.fail('Não há vão abaixo.');
      }
      if (c.free(c.ahead(1, 1)) && c.free(c.ahead(2, 1))) return c.fail('Encoste-se à parede.');
      for (let d = 2; d <= 6; d += 1) {
        const p = c.ahead(d);
        if (c.free(p) && c.free(up(p)) && c.move(c.me, p)) return;
      }
      c.fail('A parede é grossa demais.');
    },
  ],
  [
    'CKC',
    'Uma Pena por Queda',
    'Pluma pro Casu',
    'Por 5 min, cada queda que o feriria gasta uma pena sua no lugar do dano.',
    'O que há de mais leve no anjo basta contra a maior altura.',
    'Cada queda que o feriria solta uma pena: você sofre a metade e ganha a pena.',
    9,
    60,
    (c) =>
      c.when('hurt', 300, (ev) => {
        if (ev.kind !== 'fall') return;
        if (c.inv) {
          ev.n /= 2;
          c.give('feather');
        } else if (c.take('feather')) ev.stop();
      }),
  ],
  [
    'CKD',
    'Chuva de Estrelas Miúdas',
    'Pluvia Stellarum',
    'À noite, a céu aberto, uma estrelinha cai a cada 2 s, por 24 s, sobre um inimigo ao acaso a até 16 blocos: 5 de dano.',
    'O céu é grande, e as menores estrelas também caem.',
    'De dia: a cada 2 s, uma faísca de sol cai sobre um aliado ao acaso e cura 2.',
    15,
    28,
    (c) => {
      if (c.isDay !== c.inv || c.skylight(up(c.at)) < 14) {
        return c.fail(c.inv ? 'Falta sol.' : 'Falta noite estrelada.');
      }
      c.every(2, 12, () => {
        const all = c.inv ? c.folk(16) : c.foes(16);
        const e = all[Math.floor(Math.random() * all.length)];
        if (!e) return;
        c.beam('star', up(e.location, 9), e.location);
        if (c.inv) c.heal(e, 2);
        else c.hurt(e, 5);
      });
    },
  ],
  [
    'CKE',
    'Degrau Invisível',
    'Gradus Invisibilis',
    'Por 60 s, ao andar contra um degrau de 1 ou 2 blocos, você é posto em cima dele sem pular.',
    'Um passo mínimo de cada vez, e o homem sobe a montanha.',
    'Ao chegar à beira de um buraco, é posto do outro lado, se for de até 3 blocos.',
    11,
    26,
    (c) =>
      c.every(0.5, 120, () => {
        const wall = c.ahead(0.9);
        if (c.inv) {
          if (!c.free(up(c.ahead(1), -1))) return;
          const far = [2, 3, 4].map((d) => c.ahead(d)).find((p) => !c.free(up(p, -1)) && c.free(p));
          if (far && c.free(up(c.ahead(1), -2))) c.move(c.me, far);
          return;
        }
        if (c.free(wall) || c.sneak) return;
        const step = [1, 2].find((h) => c.free(up(wall, h)) && c.free(up(wall, h + 1)));
        if (step) c.move(c.me, up(c.ahead(1), step));
      }),
  ],
  [
    'CKF',
    'Mundo em Miniatura',
    'Mundus Minor',
    'Resume num golpe de vista os inimigos a até 24 blocos: quantos ao norte, ao sul, ao leste, ao oeste, acima e abaixo.',
    'A imaginação encolhe o grande até caber na palma da mão.',
    'Resume os aliados e os animais do mesmo modo.',
    7,
    8,
    (c) => {
      const tally: Record<string, number> = { N: 0, S: 0, L: 0, O: 0, acima: 0, abaixo: 0 };
      for (const e of c.inv ? [...c.folk(24).slice(1), ...c.beasts(24)] : c.foes(24)) {
        const x = e.location.x - c.at.x;
        const y = e.location.y - c.at.y;
        const z = e.location.z - c.at.z;
        const side = Math.abs(x) > Math.abs(z) ? (x > 0 ? 'L' : 'O') : z > 0 ? 'S' : 'N';
        const key = Math.abs(y) > 5 ? (y > 0 ? 'acima' : 'abaixo') : side;
        tally[key] = (tally[key] ?? 0) + 1;
      }
      c.tell(
        Object.entries(tally)
          .map(([k, n]) => `${k} ${n}`)
          .join(' · '),
      );
    },
  ],
  [
    'CKG',
    'Mosca nos Olhos',
    'Musca in Oculis',
    'Por 12 s, o inimigo mirado pisca sem parar: um segundo cego, um segundo vendo, e a cada piscada perde o passo.',
    'O menor dos bichos basta para vencer os sentidos do maior.',
    'A mosca vai de um a outro: a cada segundo cega um inimigo diferente a até 8 blocos.',
    12,
    16,
    (c) => {
      const e = c.foe();
      if (!e) return c.fail('Falta a quem incomodar.');
      c.every(1, 12, (beat) => {
        if (c.inv) {
          const all = c.foes(8);
          return c.fx(all[beat % Math.max(1, all.length)], 'blindness', 2);
        }
        if (beat % 2 === 0) {
          c.fx(e, 'blindness', 1);
          c.halt(c.now(e));
        }
        return c.now(e) !== null;
      });
    },
  ],
  [
    'CKH',
    'Soprar o Dente-de-Leão',
    'Taraxacum Efflare',
    'Gasta um dente-de-leão seu ou do chão a até 5 blocos: você flutua 3 s para cima e desce planando por 15.',
    'A menor das sementes viaja mais longe que a árvore.',
    'A semente cai: onde você soprar nascem dentes-de-leão, seis em volta.',
    8,
    12,
    (c) => {
      if (c.inv) {
        const spots = ring(c.at, 3, 6).flatMap((p) => c.ground(p, 2) ?? []);
        const grown = spots.filter((p) => c.is(up(p, -1), 'soil') && c.turn(p, 'dandelion'));
        return grown.length > 0 ? undefined : c.fail('Falta terra em volta.');
      }
      const wild = c.find(['minecraft:dandelion'], 5, c.at, 1)[0];
      if (!c.take('dandelion') && !(wild && c.wipe(wild))) return c.fail('Falta um dente-de-leão.');
      c.fx(c.me, 'levitation', 3, 3);
      c.fx(c.me, 'slow_falling', 18);
      return undefined;
    },
  ],
  [
    'CKI',
    'Pela Fresta',
    'Per Rimam',
    'Puxa por uma fenda o minério mais próximo, a até 6 blocos, sem abrir a pedra: ele cai aos seus pés e a parede fica inteira.',
    'Pelo menor espaço passa o maior tesouro.',
    'Empurra pela fenda: troca o minério mais próximo por pedra e guarda-o em pé, à sua frente.',
    16,
    7,
    (c) => {
      const p = c.find('ore', 6, c.at, 1)[0];
      if (!p) return c.fail('Nenhum minério a 6 blocos.');
      const kind = bare(c.type(p));
      if (!c.turn(p, kind.startsWith('deepslate') ? 'deepslate' : 'stone'))
        return c.fail('Não cedeu.');
      c.beam('spell', p, c.at);
      const front = c.ground(c.ahead(2), 2);
      if (!c.inv || !front || !c.turn(front, kind)) c.item(kind, c.at);
    },
  ],
  [
    'CKK',
    'De Mãos Nuas',
    'Nudis Manibus',
    'Por 30 s, com a mão vazia, basta um toque para soltar terra, areia, madeira ou folha.',
    'O menor instrumento é a própria mão, e foi o primeiro.',
    'Com a mão vazia, o toque põe em vez de tirar: devolve ao bloco tocado um igual em cima, da sua mochila.',
    12,
    24,
    (c) =>
      c.when('tap', 30, (ev) => {
        if (c.hand) return;
        if (c.inv) {
          if (c.free(up(ev.at)) && c.take(ev.type)) c.turn(up(ev.at), bare(ev.type));
        } else if (['soil', 'sand', 'log', 'leaf'].some((g) => c.is(ev.at, g as 'soil')))
          c.dig(ev.at);
      }),
  ],
];
