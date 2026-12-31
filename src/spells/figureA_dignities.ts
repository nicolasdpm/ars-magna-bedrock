import { bare, type SpellScript, share, up } from '../domain/arcana.js';

/** Figure A: each Dignity alone, the pure deed that opens its Abacus. */
export const FIGURE_A: readonly SpellScript[] = [
  [
    'B',
    'Bem que se Derrama',
    'Bonum Diffusivum Sui',
    'Por 25 s, toda cura que você recebe alcança também quem está a até 8 blocos de você.',
    'O bem tende a se comunicar: a Bondade não sabe ficar só com quem a recebe.',
    'Por 25 s você abre mão das suas curas: elas vão em dobro para os outros.',
    14,
    30,
    (c) =>
      c.when('mend', 25, (ev) => {
        const others = c.folk(8).slice(1);
        for (const f of others) c.heal(f, ev.n * (c.inv ? 2 : 1));
        if (c.inv && others.length > 0) ev.n = 0;
      }),
  ],
  [
    'C',
    'Braço Estendido',
    'Brachium Extentum',
    'Por 15 s seu golpe no ar alcança quem estiver na mira, a até 10 blocos.',
    'A Magnitude leva o ato para além do lugar do corpo.',
    'O gesto, em vez de ferir, arrasta o alvo até perto de você.',
    15,
    18,
    (c) =>
      c.when('swing', 15, () => {
        const e = c.sight(10);
        if (c.inv) c.pull(e, c.at, 1.4, 0.35);
        else c.hurt(e, 4);
        c.beam('star', c.at, e?.location);
      }),
  ],
  [
    'D',
    'O que é Bom Perdura',
    'Bonum Perdurat',
    'Prolonga em 45 s cada efeito benéfico que você já tem.',
    'A Duração não cria nada: sustenta no tempo o que já é.',
    'Não sustenta: tira de você cada efeito nocivo, que por si não merece durar.',
    16,
    45,
    (c) => {
      const bad = new Set(c.cleanse(c.inv ? c.me : null).map((f) => f.id));
      const mine = c.effects(c.me).filter((f) => !bad.has(f.id));
      if (c.inv ? bad.size === 0 : mine.length === 0)
        return c.fail('Não há efeito para sustentar.');
      if (!c.inv) for (const f of mine) c.fx(c.me, f.id, f.seconds + 45, f.level);
      c.say(c.inv ? `${bad.size} mal(es) a menos.` : `${mine.length} efeito(s) sustentado(s).`);
    },
  ],
  [
    'E',
    'Ato Contido',
    'Actus Contentus',
    'Agachado, você junta força: cada segundo parado soma 3 de dano ao próximo golpe, até 18.',
    'O Poder existe antes do ato: é a potência recolhida que depois age.',
    'A força recolhida não fere: vira um salto tão alto quanto o tempo de espera.',
    14,
    12,
    (c) => {
      let force = 0;
      c.every(1, 20, () => {
        if (c.sneak) force = Math.min(18, force + 3);
        if (c.sneak) c.say(`Força recolhida: ${force}`);
      });
      if (c.inv) {
        c.when('stand', 20, () => {
          c.fling(c.me, c.look, 0.2, 0.3 + force * 0.07);
          c.fx(c.me, 'slow_falling', 6);
          c.end();
        });
      } else {
        c.when('strike', 20, (ev) => {
          ev.n += force;
          c.end();
        });
      }
    },
  ],
  [
    'F',
    'Ler o Ente',
    'Legere Ens',
    'Lê a criatura na mira: vida, estado e efeitos. Conhecida, ela sofre 50% a mais dos seus golpes por 20 s.',
    'A Sabedoria começa por conhecer; só depois opera com justeza.',
    'Você é que se dá a conhecer: diz sua vida, fome e luz, e corrige a maior falta.',
    12,
    15,
    (c) => {
      if (c.inv) {
        c.tell(`Vida ${c.hp}/${c.maxHp}, fome ${c.food}/20, luz ${c.light(c.at)}.`);
        if (c.hp / c.maxHp < c.food / 20) c.heal(c.me, 4);
        else c.feed(4);
        return;
      }
      const e = c.aim;
      if (!e) return c.fail('Mire uma criatura para lê-la.');
      const fx = c.effects(e).map((f) => f.id);
      c.tell(
        `${bare(e.typeId)}: vida ${e.health?.current ?? '?'}/${e.health?.max ?? '?'}` +
          `${e.isUndead ? ', morto-vivo' : ''}${fx.length > 0 ? `, sob ${fx.join(', ')}` : ''}.`,
      );
      c.when('strike', 20, (ev) => {
        if (ev.e?.id === e.id) ev.n *= 1.5;
      });
    },
  ],
  [
    'G',
    'Peso do Desejo',
    'Pondus Meum Amor Meus',
    'Você é levado pelo ar na direção do ponto mirado até chegar lá ou agachar.',
    'A Vontade é o peso da alma: move para onde o amor aponta.',
    'O que está no ponto mirado, criaturas e itens, é que vem até você.',
    16,
    20,
    (c) => {
      const goal = c.top;
      if (c.inv) {
        for (const e of [...c.drops(5, goal), ...c.foes(5, goal), ...c.beasts(5, goal)]) {
          c.pull(e, c.at, 1.6, 0.4);
        }
        return;
      }
      c.fx(c.me, 'slow_falling', 10);
      c.every(0.5, 16, () => {
        const near = Math.hypot(c.at.x - goal.x, c.at.z - goal.z) < 1.5;
        if (near || c.sneak) return false;
        c.pull(c.me, goal, 0.8, c.at.y < goal.y + 1 ? 0.45 : 0.1);
        return true;
      });
    },
  ],
  [
    'H',
    'Hábito Firme',
    'Habitus Firmus',
    'Por 30 s, cada golpe seguido seu soma 1 de dano, até 8; ser ferido zera a conta.',
    'A Virtude é hábito: cresce por atos repetidos e se perde pela queda.',
    'Cada ferida suportada sem revidar é que soma; o primeiro golpe seu descarrega tudo.',
    15,
    35,
    (c) => {
      let habit = 0;
      c.when('strike', 30, (ev) => {
        ev.n += habit;
        habit = c.inv ? 0 : Math.min(8, habit + 1);
      });
      c.when('hurt', 30, () => {
        habit = c.inv ? Math.min(12, habit + 2) : 0;
      });
    },
  ],
  [
    'I',
    'Nada Oculto',
    'Nihil Occultum',
    'Mostra por fios de luz cada inimigo a até 20 blocos, mesmo atrás de paredes, e diz quantos são.',
    'A Verdade manifesta o que estava encoberto.',
    'Você é que se recolhe: invisível por 20 s, até dar o primeiro golpe.',
    12,
    16,
    (c) => {
      if (c.inv) {
        c.fx(c.me, 'invisibility', 20);
        c.when('strike', 20, () => c.unfx(c.me, 'invisibility'), 1);
        return;
      }
      const all = c.foes(20);
      for (const e of all.slice(0, 8)) c.beam('star', c.at, e.location);
      c.unfx(all[0], 'invisibility');
      c.say(`${all.length} inimigo(s) por perto.`);
    },
  ],
  [
    'K',
    'Deleite na Obra Acabada',
    'Delectatio in Opere Perfecto',
    'Por 60 s, cada feitiço de câmara diferente que você conjura devolve 6 de mana e dá 3 de experiência.',
    'A Glória é o repouso e o deleite na obra perfeita, não na repetida.',
    'O deleite está em insistir: conjurar a mesma câmara duas vezes seguidas é que devolve 12 de mana.',
    16,
    70,
    (c) => {
      const done = new Set<string>();
      c.when('cast', 60, (ev) => {
        const again = done.has(ev.type);
        if (c.inv) done.clear();
        done.add(ev.type);
        if (again === c.inv) {
          c.addMana(c.inv ? 12 : 6);
          c.xp(3);
          c.spark('star', up(c.at, 2 * share(c.me)));
        }
      });
    },
  ],
];
