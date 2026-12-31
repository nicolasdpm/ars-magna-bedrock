import { type Being, bare, dist, mid, type SpellScript, share } from '../domain/arcana.js';

/** Figure T: each relation alone, the logic that the middle letter lends to every chamber. */
export const FIGURE_T: readonly SpellScript[] = [
  [
    'TB',
    'Apartar',
    'Differentia',
    'Separa a multidão: inimigos a até 8 blocos vão para a esquerda, os demais seres para a direita.',
    'A Diferença põe cada coisa de um lado para que não haja confusão.',
    'Junta: quem estava apartado, amigo e inimigo, é trazido ao mesmo ponto à frente.',
    12,
    14,
    (c) => {
      const { x, z } = c.look;
      const left = { x: z, y: 0, z: -x };
      for (const e of c.foes(8)) {
        if (c.inv) c.pull(e, c.ahead(4), 0.9);
        else c.fling(e, left, 1.2);
      }
      for (const e of [...c.beasts(8), ...c.folk(8).slice(1)]) {
        if (c.inv) c.pull(e, c.ahead(4), 0.9);
        else c.fling(e, { x: -left.x, y: 0, z: -left.z }, 1.2);
      }
    },
  ],
  [
    'TC',
    'Concordar',
    'Concordantia',
    'Por 20 s, os inimigos da mesma espécie que o mirado sofrem juntos cada golpe seu.',
    'Na Concordância, o que se diz de um se diz de todos os que convêm entre si.',
    'Só a espécie do mirado fica de fora; o golpe passa a todas as outras.',
    15,
    22,
    (c) => {
      const model = c.foe();
      if (!model) return c.fail('Falta um inimigo que dê a medida.');
      c.when('strike', 20, (ev) => {
        if (ev.e?.typeId !== model.typeId) return;
        const alike = c.foes(10).filter((e) => (e.typeId === model.typeId) !== c.inv);
        for (const e of alike) if (e.id !== ev.e.id) c.hurt(e, ev.n * 0.6);
      });
      c.say(`Concordam: ${bare(model.typeId)}.`);
    },
  ],
  [
    'TD',
    'Contrariar',
    'Contrarietas',
    'Os inimigos a até 10 blocos voltam-se uns contra os outros, dois a dois.',
    'A Contrariedade nasce entre os que diferem no mesmo gênero.',
    'Desfaz a briga: todos ali perdem a força e o ímpeto por 8 s.',
    17,
    24,
    (c) => {
      const all = c.foes(10);
      if (all.length < 2 && !c.inv) return c.fail('Contrariedade pede ao menos dois.');
      all.forEach((e, i) => {
        if (c.inv) c.fx(e, 'weakness', 8, 3);
        else c.provoke(e, all[i % 2 === 0 ? i + 1 : i - 1] ?? all[0]);
      });
    },
  ],
  [
    'TE',
    'Principiar',
    'Principium',
    'O primeiro golpe seu contra cada inimigo novo, por 30 s, vale o triplo.',
    'O Princípio tem dignidade própria: nada o repete.',
    'O primeiro golpe que cada inimigo lhe der é que não vale nada.',
    16,
    35,
    (c) => {
      const met = new Set<string>();
      c.when(c.inv ? 'hurt' : 'strike', 30, (ev) => {
        if (!ev.e || met.has(ev.e.id)) return;
        met.add(ev.e.id);
        if (c.inv) ev.stop();
        else ev.n *= 3;
      });
    },
  ],
  [
    'TF',
    'Mediar',
    'Medium',
    'Leva você ao ponto exato entre o lugar onde está e o ponto mirado.',
    'O Meio participa dos dois extremos sem ser nenhum deles.',
    'Traz ao meio do caminho a criatura mirada, e não você.',
    12,
    8,
    (c) => {
      const goal = c.ground(mid(c.at, c.aim?.location ?? c.top), 8);
      if (c.inv ? !c.aim : !goal) return c.fail('Não há meio firme entre os dois.');
      c.move(c.inv ? c.aim : c.me, goal);
    },
  ],
  [
    'TG',
    'Findar',
    'Finis',
    'Marca o inimigo mirado: em 10 s, o que lhe restar abaixo de um quarto da vida acaba.',
    'O Fim consuma o que já estava quase acabado; não apressa o que mal começou.',
    'Marca você: em 10 s, se ainda tiver mais de um quarto da vida, ela é completada.',
    18,
    26,
    (c) => {
      const e = c.inv ? c.me : c.foe();
      if (!e) return c.fail('Mire quem se aproxima do fim.');
      c.after(10, () => {
        const last = c.now(e);
        if (c.inv && share(last) > 0.25) c.heal(c.me, 10);
        if (!c.inv && share(last) <= 0.25) c.hurt(last, 40);
        c.spark('star', last?.location);
      });
    },
  ],
  [
    'TH',
    'Preferir o Maior',
    'Maioritas',
    'Fere só o inimigo de maior vida a até 14 blocos, com 40% da vida máxima dele, até 24.',
    'A Maioridade olha para o que mais tem.',
    'Fortalece o maior dos seus: o aliado de mais vida ganha Força e Resistência por 20 s.',
    18,
    18,
    (c) => {
      const pool = c.inv ? c.folk(14).slice(1) : c.foes(14);
      const top = pool.reduce<Being | null>(
        (a, b) => ((b.health?.current ?? 0) > (a?.health?.current ?? 0) ? b : a),
        null,
      );
      if (!top) return c.fail('Não há quem seja maior.');
      if (c.inv) {
        c.fx(top, 'strength', 20);
        c.fx(top, 'resistance', 20);
      } else c.hurt(top, Math.min(24, (top.health?.max ?? 20) * 0.4));
      c.beam('crit', c.at, top.location);
    },
  ],
  [
    'TI',
    'Igualar',
    'Aequalitas',
    'Põe o inimigo mirado na mesma fração de vida em que você está, se ele tiver mais.',
    'A Igualdade não tira nem dá: nivela.',
    'Põe você na fração de vida em que ele está, se ele tiver mais.',
    20,
    30,
    (c) => {
      const e = c.foe();
      if (!e?.health) return c.fail('A balança pede dois pratos.');
      const mine = share(c.me);
      if (share(e) <= mine) return c.fail('O outro prato já está mais leve.');
      if (c.inv) c.heal(c.me, (share(e) - mine) * c.maxHp);
      else c.hurt(e, Math.min(40, (share(e) - mine) * e.health.max));
    },
  ],
  [
    'TK',
    'Diminuir',
    'Minoritas',
    'Por 12 s, cada golpe seu deixa o inimigo um grau mais lento e mais fraco que o golpe anterior.',
    'A Minoridade é vizinha do nada: vai tirando aos poucos.',
    'Você é que se faz pequeno: quem o fere a mais de 4 blocos erra.',
    14,
    20,
    (c) => {
      if (c.inv) {
        c.when('hurt', 12, (ev) => {
          if (ev.e && dist(ev.e.location, c.at) > 4) ev.stop();
        });
        return;
      }
      let step = 0;
      c.when('strike', 12, (ev) => {
        step += 1;
        c.fx(ev.e, 'slowness', 6, step);
        c.fx(ev.e, 'weakness', 6, step);
      });
    },
  ],
];
