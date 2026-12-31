import {
  type Being,
  bare,
  cell,
  dist,
  mid,
  precious,
  ring,
  type SpellScript,
  sameCell,
  share,
  square,
  up,
  type Vec,
  yieldOf,
} from '../domain/arcana.js';

/**
 * Figure III: one principle said of another ("Bonitas magna"). The order matters: BC is a
 * goodness made great, CB a greatness made good. Inverting a chamber opens its twin.
 */
export const FIGURE_III: readonly SpellScript[] = [
  [
    'BC',
    'Um Pão para Todos',
    'Panis Unus Omnibus',
    'Por 60 s, o que você come alimenta também: cura 4 de vida de cada aliado a até 10 blocos.',
    'Bondade magna: o bem de um só cresce até caber a mesa inteira.',
    '',
    12,
    60,
    (c) =>
      c.when('eat', 60, () => {
        for (const f of c.folk(10).slice(1)) c.heal(f, 4);
        c.circle('heart', c.at, 3);
      }),
  ],
  [
    'BD',
    'Reserva de Misericórdia',
    'Thesaurus Misericordiae',
    'Guarda 12 de vida por 5 min; quando você cair abaixo de 6, ela volta aos poucos, 1 por segundo.',
    'Bondade durável: o bem feito hoje fica guardado para a hora da falta.',
    '',
    22,
    120,
    (c) => {
      let kept = 12;
      c.every(1, 300, () => {
        if (c.hp < 6 || (kept < 12 && c.hp < 12)) {
          c.heal(c.me, 1);
          kept -= 1;
        }
        return kept > 0;
      });
    },
  ],
  [
    'BE',
    'Espada que Cura',
    'Gladius Medicus',
    'Seus próximos 5 golpes contra aldeões, animais ou aliados não ferem: curam 5 cada um.',
    'Bondade poderosa: a mesma força do braço, ordenada ao bem.',
    '',
    12,
    20,
    (c) =>
      c.when('strike', 40, (ev) => {
        if (!ev.e || ev.e.isHostile) return;
        ev.stop();
        c.heal(ev.e, 5);
        c.spark('heart', up(ev.e.location));
      }),
  ],
  [
    'BF',
    'O Remédio Justo',
    'Remedium Congruum',
    'Descobre sua maior urgência (fogo, afogamento, fome, vida, escuridão) e atende só a ela.',
    'Bondade sábia: o bem certo é o que responde à falta certa.',
    '',
    13,
    14,
    (c) => {
      const { me } = c;
      if (me.onFire) {
        c.douse(me);
        c.fx(me, 'fire_resistance', 8);
      } else if (me.inWater && c.free(c.at) === false) c.fx(me, 'water_breathing', 40);
      else if (c.food < 8) c.feed(8);
      else if (c.hp < c.maxHp * 0.7) c.heal(me, 7);
      else if (c.light(c.at) < 6) c.fx(me, 'night_vision', 90);
      else c.fail('Nada lhe falta agora.');
    },
  ],
  [
    'BG',
    'Recreio dos Mansos',
    'Convivium Mansuetorum',
    'Animais e aldeões a até 12 blocos vêm para perto; quem chega a 3 blocos é curado enquanto fica.',
    'Bondade amável: o que é bom atrai sem forçar.',
    '',
    13,
    24,
    (c) =>
      c.every(1, 15, () => {
        for (const e of [...c.beasts(12), ...c.folk(12).slice(1)]) {
          if (dist(e.location, c.at) > 3) c.pull(e, c.at, 0.35, 0.1);
          else c.heal(e, 1);
        }
      }),
  ],
  [
    'BH',
    'Caridade que Aprende',
    'Caritas Crescens',
    'Cura o aliado mirado em 4. Conjurar de novo sobre outro aliado, em 30 s, cura 3 a mais, até 13.',
    'Bondade virtuosa: cada ato bom torna o próximo mais fácil e maior.',
    '',
    11,
    3,
    (c) => {
      const f = c.aim ?? c.folk(8)[1];
      if (!f || f.isHostile) return c.fail('Mire alguém a quem fazer o bem.');
      const grown = c.prior && c.prior.last !== f.id ? Number(c.prior.gain ?? 4) + 3 : 4;
      c.bag.gain = Math.min(13, grown);
      c.bag.last = f.id;
      c.heal(f, Math.min(13, grown));
      c.after(30, () => undefined);
    },
  ],
  [
    'BI',
    'Veneno em Remédio',
    'Venenum in Medicinam',
    'Troca cada efeito nocivo seu pelo bem oposto, com a mesma duração: veneno vira regeneração, cegueira vira visão.',
    'Bondade verdadeira: mostra o bem que cada mal imitava ao avesso.',
    '',
    18,
    40,
    (c) => {
      const cure: Record<string, string> = {
        poison: 'regeneration',
        wither: 'regeneration',
        slowness: 'speed',
        weakness: 'strength',
        blindness: 'night_vision',
        darkness: 'night_vision',
        mining_fatigue: 'haste',
        levitation: 'slow_falling',
        hunger: 'absorption',
        nausea: 'resistance',
      };
      const bad = c.cleanse(c.me);
      if (bad.length === 0) return c.fail('Nenhum mal a converter.');
      for (const f of bad) c.fx(c.me, cure[f.id] ?? 'resistance', Math.max(5, f.seconds), f.level);
    },
  ],
  [
    'BK',
    'Dar de Comer',
    'Esurientes Pascere',
    'Reparte seu pão: cada aldeão, jogador ou animal manso a até 8 blocos recebe um pão seu e cura 6; você ganha 5 de experiência por pão.',
    'Bondade gloriosa: a primeira obra de misericórdia é a que coroa quem a faz.',
    '',
    8,
    20,
    (c) => {
      let given = 0;
      for (const f of c.folk(8).slice(1)) {
        if (!c.take('bread')) break;
        c.heal(f, 6);
        given += 1;
      }
      if (given === 0) return c.fail('Falta pão ou falta quem o receba.');
      c.xp(given * 5);
      c.say(`${given} pão(es) repartido(s).`);
    },
  ],
  [
    'CB',
    'Manto dos Muitos',
    'Pallium Multorum',
    'Por 20 s, quem anda a até 6 blocos de você tem Resistência; com três ou mais abrigados, ela dobra.',
    'Magnitude boa: ser grande para que muitos caibam à sombra.',
    '',
    16,
    30,
    (c) =>
      c.every(1, 20, () => {
        const sheltered = c.folk(6);
        for (const f of sheltered) c.fx(f, 'resistance', 2, sheltered.length > 3 ? 2 : 1);
      }),
  ],
  [
    'CD',
    'Domo que Cresce',
    'Ambitus Crescens',
    'Um círculo nasce sob seus pés e cresce 1 bloco por segundo até 12, retendo o passo dos inimigos; se você sair do centro, ele cessa.',
    'Magnitude durável: a grandeza que o tempo constrói.',
    '',
    17,
    26,
    (c) => {
      const centre = c.at;
      c.every(1, 20, (beat) => {
        if (dist(c.at, centre) > 2) return false;
        const r = Math.min(12, beat + 1);
        c.circle('dust', centre, r);
        for (const e of c.foes(r, centre)) c.fx(e, 'slowness', 2, 3);
        return true;
      });
    },
  ],
  [
    'CE',
    'Alavanca',
    'Vectis',
    'Fere o inimigo mirado com tanto dano quantos blocos houver entre vocês, até 16.',
    'Magnitude poderosa: quanto maior o braço, maior a força.',
    '',
    15,
    10,
    (c) => {
      const e = c.foe(16);
      if (!e) return c.fail('Falta o peso na ponta da alavanca.');
      c.hurt(e, Math.min(16, dist(e.location, c.at)));
      c.beam('crit', c.at, e.location);
    },
  ],
  [
    'CF',
    'Carta do Terreno',
    'Charta Terrae',
    'Descreve o lugar: altitude, luz, distância da água e da lava mais próximas e se há caverna sob seus pés.',
    'Magnitude sábia: medir o espaço antes de atravessá-lo.',
    '',
    8,
    8,
    (c) => {
      const gap = (what: 'water' | 'lava'): string => {
        const v = c.find(what, 10, c.at, 1)[0];
        return v ? `${Math.round(dist(v, c.at))} m` : 'longe';
      };
      let hollow = 0;
      for (let y = 3; y < 24 && hollow === 0; y += 1) if (c.free(up(c.at, -y))) hollow = y;
      c.tell(
        `Altitude ${Math.floor(c.at.y)}, luz ${c.light(c.at)}, água ${gap('water')}, lava ` +
          `${gap('lava')}, ${hollow > 0 ? `vazio ${hollow} blocos abaixo` : 'chão maciço'}.`,
      );
    },
  ],
  [
    'CG',
    'Portas Abertas',
    'Portae Apertae',
    'Abre todas as portas, portões e alçapões a até 8 blocos e os fecha de novo em 10 s.',
    'Magnitude amável: a grandeza de quem abre a casa.',
    '',
    10,
    14,
    (c) => {
      const doors = c.find('door', 8);
      const opened = doors.filter((d) => c.setState(d, 'open_bit', true));
      if (opened.length === 0) return c.fail('Nenhuma porta por perto.');
      c.after(10, () => {
        for (const d of opened) c.setState(d, 'open_bit', false);
      });
    },
  ],
  [
    'CH',
    'Degraus do Fôlego',
    'Gradus Animi',
    'Por 20 s, cada pulo sobe mais que o anterior; o quinto passa de 5 blocos. Agachar recomeça a conta.',
    'Magnitude virtuosa: cresce por graus, um esforço sobre o outro.',
    '',
    12,
    22,
    (c) => {
      let step = 0;
      c.fx(c.me, 'slow_falling', 20);
      c.when('sneak', 20, () => {
        step = 0;
      });
      c.when('jump', 20, () => {
        step = Math.min(5, step + 1);
        c.fling(c.me, c.look, 0.15, 0.25 + step * 0.17);
      });
    },
  ],
  [
    'CI',
    'Subir à Superfície',
    'Ascensus ad Lucem',
    'Leva você à primeira superfície a céu aberto bem acima da sua cabeça.',
    'Magnitude verdadeira: sair do fundo para a altura onde se vê.',
    '',
    24,
    60,
    (c) => {
      const here = cell(c.at);
      for (let y = 3; y < 120; y += 1) {
        const spot = up(here, y);
        if (c.skylight(spot) >= 15 && c.free(spot) && c.free(up(spot))) {
          const floor = c.ground(spot, 2);
          if (floor && c.move(c.me, floor)) return;
        }
      }
      c.fail('Não há céu aberto acima daqui.');
    },
  ],
  [
    'CK',
    'Clamor de Jericó',
    'Clamor Iericho',
    'Um brado empurra os inimigos à sua frente; os que têm parede atrás de si batem nela e sofrem 8.',
    'Magnitude gloriosa: a voz grande diante da qual os muros se voltam contra quem os ergueu.',
    '',
    17,
    18,
    (c) => {
      c.sound('mob.enderdragon.growl', 1.4);
      for (const e of c.foes(9, c.ahead(6))) {
        const away = up(mid(c.at, e.location, 1 + 2 / Math.max(1, dist(c.at, e.location))));
        if (c.free(away)) c.push(e, c.at, 1.6);
        else c.hurt(e, 8);
      }
    },
  ],
  [
    'DB',
    'Longanimidade',
    'Longanimitas',
    'Enquanto você não ferir ninguém, cura-se a cada 5 s: 1, depois 2, 3 e 4. O primeiro golpe encerra a paz.',
    'Duração boa: quanto mais se persevera na mansidão, mais ela rende.',
    '',
    13,
    40,
    (c) => {
      c.every(5, 12, (beat) => c.heal(c.me, Math.min(4, beat + 1)));
      c.when('strike', 60, () => c.end(), 1);
    },
  ],
  [
    'DC',
    'Passo Suspenso',
    'Gradus Suspensus',
    'Por 40 s, agachar no ar cria um piso de vidro sob seus pés, que dura 10 s; três vezes.',
    'Duração magna: detém a queda e faz do instante um lugar.',
    '',
    16,
    30,
    (c) =>
      c.when(
        'sneak',
        40,
        () => {
          for (const p of square(up(c.at, -1), 1)) c.temp(p, 'glass', 10);
          c.halt(c.me);
        },
        3,
      ),
  ],
  [
    'DE',
    'Conta que se Fecha',
    'Ratio Clausa',
    'Por 8 s, os golpes seus no inimigo mirado não ferem: ficam anotados e caem todos juntos no fim, somando metade a mais.',
    'Duração poderosa: a força adiada volta com juros.',
    '',
    18,
    20,
    (c) => {
      const e = c.foe();
      if (!e) return c.fail('Mire de quem será a conta.');
      let owed = 0;
      c.when('strike', 8, (ev) => {
        if (ev.e?.id !== e.id) return;
        owed += ev.n;
        ev.stop();
        c.say(`Conta: ${Math.round(owed)}`);
      });
      c.after(8, () => c.hurt(c.now(e), owed * 1.5));
    },
  ],
  [
    'DF',
    'Voltar Atrás',
    'Regressus',
    'Guarda onde você está e sua vida. Em 12 s, ou ao agachar, devolve você ao mesmo lugar com a vida que tinha.',
    'Duração sábia: a prudência de quem marcou o caminho de volta.',
    '',
    22,
    50,
    (c) => {
      const spot = c.at;
      const { hp } = c;
      const back = (): void => {
        c.move(c.me, spot);
        c.heal(c.me, (hp - c.hp) / c.k);
        c.end();
      };
      c.when('sneak', 12, back, 1);
      c.after(12, back);
    },
  ],
  [
    'DG',
    'Guarda do Amigo Fiel',
    'Custodia Amici',
    'Por 60 s, até três vezes, o aliado ou animal domado que cair abaixo de um terço da vida volta à metade.',
    'Duração amável: o amor quer que o outro continue a existir.',
    '',
    19,
    70,
    (c) => {
      let saves = 3;
      c.every(1, 60, () => {
        for (const f of c.folk(14).slice(1)) {
          if (share(f) >= 0.34 || saves <= 0) continue;
          c.heal(f, (f.health?.max ?? 20) * 0.5);
          saves -= 1;
        }
        return saves > 0;
      });
    },
  ],
  [
    'DH',
    'Mão no Arado',
    'Manus ad Aratrum',
    'Enquanto não trocar de item na mão, sua Pressa sobe um grau a cada 10 s, até o terceiro. Trocar encerra.',
    'Duração virtuosa: quem não olha para trás trabalha cada vez melhor.',
    '',
    13,
    30,
    (c) => {
      c.fx(c.me, 'haste', 10, 1);
      c.every(10, 9, (beat) => c.fx(c.me, 'haste', 11, Math.min(3, beat + 2)));
      c.when('slot', 90, () => {
        c.unfx(c.me, 'haste');
        c.end();
      });
    },
  ],
  [
    'DI',
    'O Lugar se Lembra',
    'Locus Meminit',
    'Por 30 s, a pedra e a terra que você quebrar voltam ao lugar no fim: escave, atravesse e o caminho se fecha.',
    'Duração verdadeira: o que é fiel a si mesmo retorna à sua forma.',
    '',
    14,
    20,
    (c) => {
      const gone: { at: Vec; type: string }[] = [];
      c.when('mine', 30, (ev) => {
        const simple = /stone|deepslate|dirt|andesite|diorite|granite|tuff|netherrack/;
        if (simple.test(ev.type) && gone.length < 48) {
          gone.push({ at: ev.at, type: bare(ev.type) });
        }
      });
      c.last(() => {
        for (const g of gone) if (c.free(g.at) && !sameCell(g.at, c.at)) c.turn(g.at, g.type);
      });
    },
  ],
  [
    'DK',
    'Lâmpada que não se Gasta',
    'Lampas Indeficiens',
    'Por 60 s, cada bloco quebrado e cada golpe devolvem o desgaste que causaram à ferramenta.',
    'Duração gloriosa: a obra continua e o instrumento não se consome.',
    '',
    14,
    60,
    (c) => {
      c.when('mine', 60, () => c.repair(1));
      c.when('strike', 60, () => c.repair(1));
    },
  ],
  [
    'EB',
    'Sobra da Força',
    'Superabundantia Roboris',
    'Por 30 s, o dano que passar da vida do inimigo não se perde: vira cura para o aliado mais ferido, ou para você.',
    'Poder bom: a força que sobra pertence a quem precisa.',
    '',
    15,
    30,
    (c) =>
      c.when('strike', 30, (ev) => {
        const spare = ev.n - (ev.e?.health?.current ?? ev.n);
        if (spare <= 0) return;
        const weakest = c.folk(12).reduce((a, b) => (share(b) < share(a) ? b : a));
        c.heal(weakest, Math.min(10, spare));
      }),
  ],
  [
    'EC',
    'Um contra Muitos',
    'Unus contra Multos',
    'Fere todos os inimigos a até 7 blocos com 2 de dano por inimigo presente: cinco inimigos, 10 em cada um.',
    'Poder magno: a força cresce na medida do que enfrenta.',
    '',
    19,
    16,
    (c) => {
      const all = c.foes(7);
      if (all.length < 2) return c.fail('Um só não pede tanta força.');
      for (const e of all) c.hurt(e, Math.min(16, all.length * 2));
    },
  ],
  [
    'ED',
    'Golpe em Três Tempos',
    'Ictus Triplex',
    'Por 15 s, cada golpe seu se repete sozinho, com um terço da força, 1, 2 e 3 segundos depois.',
    'Poder durável: o ato passou, mas o seu efeito continua a agir.',
    '',
    16,
    20,
    (c) =>
      c.when('strike', 15, (ev) => {
        const { e, n } = ev;
        c.every(1, 3, () => c.hurt(c.now(e), n / 3));
      }),
  ],
  [
    'EF',
    'Onde Dói',
    'Punctum Doloris',
    'Tira do inimigo mirado um quarto da vida que ele tem agora, até 20; contra quem está intacto, um terço.',
    'Poder sábio: não bate mais forte, bate no lugar certo.',
    '',
    17,
    12,
    (c) => {
      const e = c.foe();
      const life = e?.health?.current ?? 0;
      if (!c.hurt(e, Math.min(20, life / (share(e) >= 1 ? 3 : 4)))) c.fail('Falta alvo.');
    },
  ],
  [
    'EG',
    'Aqui Estou',
    'Ecce Adsum',
    'Chama para si todos os inimigos a até 14 blocos e recebe Resistência conforme o número deles.',
    'Poder amável: a força do que se põe na frente dos seus.',
    '',
    14,
    24,
    (c) => {
      const all = c.foes(14);
      if (all.length === 0) return c.fail('Ninguém responde ao chamado.');
      for (const e of all) c.provoke(e, c.me);
      c.fx(c.me, 'resistance', 12, Math.min(3, Math.ceil(all.length / 2)));
    },
  ],
  [
    'EH',
    'De um a Outro',
    'De Uno ad Alterum',
    'Por 20 s, seu dano sobe 2 a cada inimigo diferente que você acerta em seguida; repetir o alvo zera.',
    'Poder virtuoso: força que se exercita passando por todos, sem se demorar em nenhum.',
    '',
    15,
    24,
    (c) => {
      const chain = new Set<string>();
      c.when('strike', 20, (ev) => {
        if (!ev.e) return;
        if (chain.has(ev.e.id)) chain.clear();
        ev.n += chain.size * 2;
        chain.add(ev.e.id);
      });
    },
  ],
  [
    'EI',
    'Dívida Exata',
    'Debitum Exactum',
    'Seu próximo golpe, em 20 s, causa a mais exatamente a vida que lhe falta.',
    'Poder verdadeiro: devolve nem mais nem menos do que foi tirado.',
    '',
    16,
    18,
    (c) =>
      c.when(
        'strike',
        20,
        (ev) => {
          ev.n += c.maxHp - c.hp;
        },
        1,
      ),
  ],
  [
    'EK',
    'Veio Obediente',
    'Vena Oboediens',
    'Quebra o veio inteiro do minério mirado, até 12 blocos, e gasta a ferramenta por cada um.',
    'Poder glorioso: um só gesto completa a obra toda.',
    '',
    18,
    16,
    (c) => {
      const n = c.is(c.spot, 'ore') ? c.vein(c.spot, 12) : 0;
      if (n === 0) return c.fail('Mire um minério.');
      c.wear(n);
      c.say(`${n} bloco(s) do veio.`);
    },
  ],
  [
    'FB',
    'Bom Conselho',
    'Bonum Consilium',
    'Aponta por 10 s o lado com menos inimigos e lhe dá Velocidade para tomá-lo.',
    'Sabedoria boa: o conselho que serve a quem está em apuros.',
    '',
    11,
    14,
    (c) => {
      const exits = ring(c.at, 10, 8);
      const danger = (p: Vec): number => c.foes(9, p).length;
      const best = exits.reduce((a, b) => (danger(b) < danger(a) ? b : a));
      c.fx(c.me, 'speed', 10, 2);
      c.every(1, 10, () => c.beam('star', c.at, best));
    },
  ],
  [
    'FC',
    'Dar o Sinal',
    'Signum Dare',
    'Todos os golens, lobos e demais aliados a até 20 blocos atacam o inimigo que você mirou.',
    'Sabedoria magna: o que um viu passa a guiar muitos.',
    '',
    13,
    16,
    (c) => {
      const e = c.foe(16);
      const pack = c.folk(20).filter((f) => !f.isPlayer);
      if (!e || pack.length === 0) return c.fail('Falta alvo ou faltam companheiros.');
      for (const f of pack) c.provoke(f, e);
      c.beam('flame', c.at, e.location);
    },
  ],
  [
    'FD',
    'Fio de Ariadne',
    'Filum Ariadnae',
    'Marca aqui a entrada. Conjurado de novo, mostra por 20 s a direção e a distância até ela; agachado, marca outra.',
    'Sabedoria durável: a memória que não deixa o caminho se perder.',
    '',
    8,
    4,
    (c) => {
      const saved = c.recall('fio');
      if (typeof saved !== 'string' || c.sneak || !saved.startsWith(c.dim)) {
        const h = cell(c.at);
        c.store('fio', [c.dim, h.x, h.y, h.z].join(' '));
        return c.say('Fio atado aqui.');
      }
      const [x = 0, y = 0, z = 0] = saved.split(' ').slice(1).map(Number);
      const door = { x, y, z };
      c.every(1, 20, () => {
        const d = dist(c.at, door);
        c.beam('star', c.at, d > 8 ? mid(c.at, door, 8 / d) : door);
        c.say(`Entrada a ${Math.round(d)} blocos.`);
      });
    },
  ],
  [
    'FE',
    'Lição da Ferida',
    'Vulnus Docet',
    'Por 40 s, a causa do último dano sofrido não o fere outra vez nos 6 s seguintes.',
    'Sabedoria poderosa: o que nos feriu nos ensinou.',
    '',
    18,
    45,
    (c) => {
      let known = '';
      let until = 0;
      c.when('hurt', 40, (ev) => {
        const now = c.day * 24000 + c.time;
        if (ev.kind === known && now < until) return ev.stop();
        known = ev.kind;
        until = now + 120;
      });
    },
  ],
  [
    'FG',
    'Pelo Nome, Pelo Gosto',
    'Nomine et Gustu',
    'Chama de até 20 blocos só os animais que gostam do alimento na sua mão: trigo, cenoura, sementes, peixe, osso.',
    'Sabedoria amável: conhece cada bicho pelo que ele ama.',
    '',
    9,
    12,
    (c) => {
      const tastes: Record<string, RegExp> = {
        wheat: /cow|sheep|goat|mooshroom|horse|donkey/,
        carrot: /pig|rabbit/,
        wheat_seeds: /chicken|parrot/,
        cod: /cat|ocelot|dolphin/,
        salmon: /cat|ocelot|dolphin/,
        bone: /wolf/,
        bamboo: /panda/,
        sweet_berries: /fox/,
        apple: /horse|donkey/,
      };
      const taste = tastes[bare(c.hand?.typeId ?? '')] ?? tastes[bare(c.off?.typeId ?? '')];
      const herd = [...c.beasts(20), ...c.folk(20)].filter((e) => taste?.test(e.typeId));
      if (herd.length === 0) return c.fail('Nenhum animal reconhece esse alimento.');
      c.every(1, 8, () => {
        for (const e of herd) {
          const n = c.now(e);
          if (n && dist(n.location, c.at) > 3) c.pull(n, c.at, 0.45, 0.15);
        }
      });
    },
  ],
  [
    'FH',
    'Vigília de Estudo',
    'Vigilia Studii',
    'Troca 40 de mana por experiência: 10 pontos, e mais 1 para cada nível de luz do lugar.',
    'Sabedoria virtuosa: o esforço da mente que se torna hábito de saber.',
    '',
    4,
    30,
    (c) => {
      if (c.mana < 40) return c.fail('O estudo pede 40 de mana.');
      c.addMana(-40);
      c.xp(10 + c.light(c.at));
    },
  ],
  [
    'FI',
    'Semelhante Busca Semelhante',
    'Simile Quaerit Simile',
    'Com um metal ou gema na mão secundária, aponta o minério igual mais próximo, a até 10 blocos.',
    'Sabedoria verdadeira: pelo conhecido se chega ao desconhecido da mesma espécie.',
    '',
    11,
    8,
    (c) => {
      const kind = /iron|gold|copper|diamond|emerald|lapis|redstone|coal|quartz/.exec(
        c.off?.typeId ?? '',
      )?.[0];
      if (!kind) return c.fail('Segure a amostra na mão secundária.');
      const ids = [`minecraft:${kind}_ore`, `minecraft:deepslate_${kind}_ore`];
      const vein = c.find(ids, 10, c.at, 1)[0];
      if (!vein) return c.fail('Nada igual a até 10 blocos.');
      c.every(1, 6, () => c.beam('spell', c.at, vein));
    },
  ],
  [
    'FK',
    'Entre os Livros',
    'Inter Libros',
    'Colhe 1 de experiência e 2 de mana por estante a até 6 blocos, até 15 estantes.',
    'Sabedoria gloriosa: o repouso do estudioso é a própria biblioteca.',
    '',
    4,
    120,
    (c) => {
      const shelves = c.find('book', 6, c.at, 15);
      if (shelves.length === 0) return c.fail('Aqui não há livros.');
      c.xp(shelves.length);
      c.addMana(shelves.length * 2);
      for (const s of shelves) c.beam('spell', s, c.at);
    },
  ],
  [
    'GB',
    'Pôr-se no Lugar',
    'Pro Altero',
    'Por 30 s, metade de cada ferida do aliado mirado passa para você.',
    'Vontade boa: querer o bem do outro até tomar parte no mal dele.',
    '',
    12,
    30,
    (c) => {
      const f = c.aim && !c.aim.isHostile ? c.aim : c.folk(10)[1];
      if (!f) return c.fail('Mire por quem você se põe.');
      c.when('wound', 30, (ev) => {
        if (ev.e?.id !== f.id) return;
        const mine = c.bleed(ev.n / 2);
        c.heal(ev.e, mine / c.k);
        c.beam('heart', ev.e.location, c.at);
      });
    },
  ],
  [
    'GC',
    'Rede Lançada ao Largo',
    'Rete in Altum',
    'Durante 12 s, recolhe itens caídos a até 20 blocos, um por segundo, do mais longe ao mais perto.',
    'Vontade magna: duc in altum, a rede vai ao longe primeiro.',
    '',
    12,
    20,
    (c) =>
      c.every(1, 12, () => {
        const far = c.drops(20).at(-1);
        if (!far) return false;
        c.move(far, c.at);
        return true;
      }),
  ],
  [
    'GD',
    'Cordão de Três Dobras',
    'Funiculus Triplex',
    'Ata o inimigo mirado a este ponto por 20 s: se ele passar de 5 blocos, é trazido de volta.',
    'Vontade durável: o que ela prende não solta fácil.',
    '',
    15,
    24,
    (c) => {
      const e = c.foe();
      if (!e) return c.fail('Mire a quem atar.');
      const post = e.location;
      c.every(0.5, 40, () => {
        const n = c.now(e);
        if (!n) return false;
        if (dist(n.location, post) > 5) c.pull(n, post, 1.1, 0.2);
        c.beam('dust', post, n.location);
        return true;
      });
    },
  ],
  [
    'GE',
    'Suspenso no Olhar',
    'Suspensus Intuitu',
    'O inimigo mirado fica preso 5 blocos à sua frente e segue seu olhar por 5 s; agachar o solta de onde estiver.',
    'Vontade poderosa: move com o querer o que o braço não alcança.',
    '',
    20,
    24,
    (c) => {
      const e = c.foe(16);
      if (!e) return c.fail('Falta a quem suspender.');
      c.every(0.5, 10, () => {
        if (c.sneak) return false;
        const { x, y, z } = c.look;
        c.move(e, { x: c.at.x + x * 5, y: c.at.y + 1.5 + y * 5, z: c.at.z + z * 5 });
        return true;
      });
    },
  ],
  [
    'GF',
    'Flecha que se Corrige',
    'Sagitta Resipiscens',
    'Por 30 s, a flecha que errar parte de novo, do chão onde caiu, contra o inimigo mais próximo dela.',
    'Vontade sábia: quem sabe aonde quer ir corrige o erro no caminho.',
    '',
    15,
    30,
    (c) =>
      c.when('shot', 30, (ev) => {
        if (ev.e) return;
        const e = c.foes(12, ev.at)[0];
        if (!e) return;
        const t = up(e.location, 1);
        const d = Math.max(1, dist(ev.at, t));
        const v = {
          x: ((t.x - ev.at.x) / d) * 1.6,
          y: ((t.y - ev.at.y) / d) * 1.6 + 0.1,
          z: ((t.z - ev.at.z) / d) * 1.6,
        };
        c.shoot('arrow', up(ev.at, 0.6), v);
      }),
  ],
  [
    'GH',
    'Trégua',
    'Treuga',
    'O inimigo mirado se aquieta por 30 s: não consegue ferir nem correr, enquanto você também não o ferir.',
    'Vontade virtuosa: ama até o inimigo e quer antes a paz que a vitória.',
    '',
    14,
    26,
    (c) => {
      const e = c.foe();
      if (!e) return c.fail('A trégua pede dois.');
      c.fx(e, 'weakness', 30, 10);
      c.fx(e, 'slowness', 30, 3);
      c.when('strike', 30, (ev) => {
        if (ev.e?.id !== e.id) return;
        c.unfx(e, 'weakness');
        c.unfx(e, 'slowness');
        c.end();
      });
    },
  ],
  [
    'GI',
    'Trocar de Lugar',
    'Locus pro Loco',
    'Você e a criatura mirada trocam de lugar.',
    'Vontade verdadeira: quem quer de fato vai até onde o outro está.',
    '',
    15,
    12,
    (c) => {
      const e = c.aim;
      if (!e) return c.fail('Mire com quem trocar.');
      const mine = c.at;
      if (c.move(e, up(mine, 0.1))) c.move(c.me, up(e.location, 0.1));
      else c.fail('A troca não foi aceita.');
    },
  ],
  [
    'GK',
    'Colhido na Fonte',
    'Ex Fonte Collectum',
    'Por 60 s, o que cair dos blocos que você quebra e dos inimigos que você derrota vai direto às suas mãos.',
    'Vontade gloriosa: o desejo e a posse chegam juntos.',
    '',
    12,
    60,
    (c) => {
      const gather = (at: Vec): void =>
        c.after(0.5, () => {
          for (const d of c.drops(2.5, at)) {
            if (d.item && c.collect(d)) c.give(d.item.typeId, d.item.amount);
          }
        });
      c.when('mine', 60, (ev) => gather(ev.at));
      c.when('kill', 60, (ev) => gather(ev.at));
    },
  ],
  [
    'HB',
    'Força dos Reunidos',
    'Virtus Unita',
    'Por 25 s, seu golpe soma 1 de dano por aliado a até 8 blocos; sozinho, nada.',
    'Virtude boa: a força que vem de estar junto.',
    '',
    12,
    25,
    (c) =>
      c.when('strike', 25, (ev) => {
        ev.n += Math.min(6, c.folk(8).length - 1);
      }),
  ],
  [
    'HC',
    'Fazer Crescer',
    'Augere Parvulos',
    'Os filhotes a até 8 blocos ficam adultos.',
    'Virtude magna: a força que leva o pequeno à sua estatura.',
    '',
    14,
    40,
    (c) => {
      const young = [...c.beasts(8), ...c.folk(8)].filter((e) => e.isBaby);
      if (young.length === 0) return c.fail('Nenhum filhote por perto.');
      for (const e of young) c.grow(e);
    },
  ],
  [
    'HD',
    'Couro Curtido',
    'Corium Induratum',
    'Por 45 s, cada tipo de dano fere 20% menos a cada vez que se repete, até sobrar um quinto.',
    'Virtude durável: a paciência se forma por suportar o mesmo peso muitas vezes.',
    '',
    18,
    50,
    (c) => {
      const borne = new Map<string, number>();
      c.when('hurt', 45, (ev) => {
        const times = borne.get(ev.kind) ?? 0;
        ev.n *= Math.max(0.2, 1 - times * 0.2);
        borne.set(ev.kind, times + 1);
      });
    },
  ],
  [
    'HE',
    'Dar do Próprio Sangue',
    'De Sanguine Proprio',
    'Custa 6 de vida: o próximo golpe em 15 s soma o dobro do que foi dado.',
    'Virtude poderosa: a força maior nasce do sacrifício.',
    '',
    10,
    16,
    (c) => {
      const paid = c.bleed(6);
      if (paid < 1) return c.fail('Você não tem mais o que dar.');
      c.when(
        'strike',
        15,
        (ev) => {
          ev.n += paid * 2;
        },
        1,
      );
    },
  ],
  [
    'HF',
    'Ofício Aprendido',
    'Ars Usu Parta',
    'Por 90 s, a cada oitavo bloco do mesmo tipo que você quebra, ganha mais um dele.',
    'Virtude sábia: a mão aprende repetindo a mesma obra.',
    '',
    12,
    60,
    (c) => {
      const done = new Map<string, number>();
      c.when('mine', 90, (ev) => {
        const n = (done.get(ev.type) ?? 0) + 1;
        done.set(ev.type, n);
        if (n % 8 === 0) c.item(precious(ev.type) ? yieldOf(ev.type) || 'flint' : ev.type, ev.at);
      });
    },
  ],
  [
    'HG',
    'Matilha de Muitas Vozes',
    'Grex Multivox',
    'Cada animal domado a até 12 blocos ganha Força e Velocidade; o grau é o número de espécies diferentes.',
    'Virtude amável: a união de naturezas diversas em um só ânimo.',
    '',
    14,
    40,
    (c) => {
      const pets = c.folk(12).filter((f) => f.isTamed);
      if (pets.length === 0) return c.fail('Nenhum animal seu por perto.');
      const kinds = new Set(pets.map((p) => p.typeId)).size;
      for (const p of pets) {
        c.fx(p, 'strength', 30, Math.min(4, kinds));
        c.fx(p, 'speed', 30, Math.min(3, kinds));
      }
    },
  ],
  [
    'HI',
    'Bolsa Comum',
    'Omnia Communia',
    'Soma a vida de todos os aliados a até 8 blocos, a sua inclusive, e a reparte igualmente entre todos.',
    'Virtude verdadeira: caridade que iguala, tirando de si para completar o outro.',
    '',
    14,
    24,
    (c) => {
      const all = c.folk(8);
      if (all.length < 2) return c.fail('Não há com quem repartir.');
      const mean = all.reduce((s, f) => s + share(f), 0) / all.length;
      for (const f of all) {
        const gap = (mean - share(f)) * (f.health?.max ?? 20);
        if (gap > 0) c.heal(f, gap / c.k);
      }
      c.bleed((share(c.me) - mean) * c.maxHp);
    },
  ],
  [
    'HK',
    'Ferro que se Afia no Ferro',
    'Ferrum Ferro Acuitur',
    'Por 60 s, cada inimigo derrotado conserta a arma da sua mão em 25 pontos.',
    'Virtude gloriosa: o combate justo aperfeiçoa o instrumento.',
    '',
    12,
    60,
    (c) => c.when('kill', 60, () => c.repair(25)),
  ],
  [
    'IB',
    'Quem Precisa de Ajuda',
    'Quis Eget',
    'Aponta a criatura mansa ou amiga mais ferida a até 18 blocos; se você a tocar em 30 s, ela é curada por inteiro.',
    'Verdade boa: ver a necessidade já é metade do socorro.',
    '',
    11,
    20,
    (c) => {
      const worst = [...c.beasts(18), ...c.folk(18).slice(1)].reduce<Being | null>(
        (a, b) => (share(b) < share(a) ? b : a),
        null,
      );
      if (!worst) return c.fail('Ninguém ferido por perto.');
      c.every(2, 15, () => c.beam('heart', c.at, c.now(worst)?.location));
      c.when('meet', 30, (ev) => {
        if (ev.e?.id !== worst.id) return;
        c.heal(ev.e, 100);
        c.end();
      });
    },
  ],
  [
    'IC',
    'Roda de Claridade',
    'Rota Claritatis',
    'Acende um anel de luz a 7 blocos de você, por 60 s, que não ocupa lugar nem queima.',
    'Verdade magna: alarga o espaço onde se enxerga.',
    '',
    12,
    20,
    (c) => {
      for (const p of ring(up(c.at, 2), 7, 8)) c.temp(p, 'light_block_15', 60);
    },
  ],
  [
    'ID',
    'Sentinela, que Horas da Noite?',
    'Custos, Quid de Nocte?',
    'Diz a hora e a lua e, por 10 min, avisa um minuto antes de anoitecer e de amanhecer.',
    'Verdade durável: medir o tempo para não ser surpreendido.',
    '',
    6,
    20,
    (c) => {
      const hour = (c.time / 1000 + 6) % 24;
      const moon = ['cheia', 'minguante', 'minguante', 'minguante', 'nova'][c.moon] ?? 'crescente';
      c.tell(`São ${Math.floor(hour)} h, lua ${moon}.`);
      let told = false;
      c.every(10, 60, () => {
        const dusk = 12500 - c.time;
        const dawn = 23500 - c.time;
        const near = [dusk, dawn].find((t) => t > 0 && t < 1200);
        if (near === undefined) told = false;
        else if (!told) {
          told = true;
          c.tell(near === dusk ? 'Falta um minuto para a noite.' : 'Falta um minuto para o dia.');
        }
      });
    },
  ],
  [
    'IE',
    'Despir as Aparências',
    'Species Exuere',
    'Tira do inimigo mirado todos os reforços (força, velocidade, resistência, invisibilidade) e o mantém à vista por 15 s.',
    'Verdade poderosa: deixa o adversário só com o que ele é.',
    '',
    14,
    16,
    (c) => {
      const e = c.foe(16);
      if (!e) return c.fail('Mire a quem desmascarar.');
      const veils = [
        'strength',
        'speed',
        'resistance',
        'invisibility',
        'regeneration',
        'absorption',
      ];
      const gone = veils.filter((v) => c.unfx(e, v)).length;
      c.title(e, `§eDesvelado (${bare(e.typeId)})`, 15);
      c.fx(e, 'weakness', 15);
      c.say(`${gone} véu(s) a menos.`);
    },
  ],
  [
    'IF',
    'Saber sem Abrir',
    'Clausa Cognoscere',
    'Diz o que há de mais numeroso dentro de cada baú ou barril a até 8 blocos, sem abri-los.',
    'Verdade sábia: conhece o interior pelo intelecto, não pela mão.',
    '',
    9,
    8,
    (c) => {
      const boxes = c.find('chest', 8, c.at, 6);
      if (boxes.length === 0) return c.fail('Nenhum baú por perto.');
      for (const b of boxes) {
        const best = [...c.inside(b)].sort((x, y) => y.amount - x.amount).slice(0, 3);
        const list = best.map((i) => `${i.amount} ${bare(i.typeId)}`).join(', ');
        c.tell(`(${b.x}, ${b.y}, ${b.z}): ${list || 'vazio'}`);
      }
    },
  ],
  [
    'IG',
    'Provar do Próprio Mal',
    'Malum Suum Gustet',
    'Por 25 s, quem o ferir recebe cópia de todos os efeitos nocivos que você tem.',
    'Verdade amável: faz o outro sentir o que ele mesmo causa.',
    '',
    13,
    25,
    (c) =>
      c.when('hurt', 25, (ev) => {
        for (const f of c.effects(c.me)) {
          if (
            /poison|wither|slowness|weakness|blindness|darkness|fatigue|hunger|nausea/.test(f.id)
          ) {
            c.fx(ev.e, f.id, f.seconds, f.level);
          }
        }
      }),
  ],
  [
    'IH',
    'O Último Será Cuidado',
    'Novissimus Curabitur',
    'Conta as plantações a até 8 blocos e amadurece por inteiro as cinco mais atrasadas.',
    'Verdade virtuosa: vê o campo como está e ajuda onde ele mais demora.',
    '',
    12,
    14,
    (c) => {
      const crops = c.find('crop', 8, c.at, 128);
      const late = crops.filter((p) => !c.ripe(p)).sort((a, b) => c.growth(a) - c.growth(b));
      if (crops.length === 0) return c.fail('Não há lavoura aqui.');
      for (const p of late.slice(0, 5)) c.ripen(p, 7);
      c.say(`${crops.length - late.length} de ${crops.length} já maduras.`);
    },
  ],
  [
    'IK',
    'Luz onde Falta',
    'Lux Ubi Deest',
    'Procura os dez cantos mais escuros a até 8 blocos e põe ali uma luz sem chama por 2 min.',
    'Verdade gloriosa: ilumina primeiro o que estava mais escondido.',
    '',
    14,
    20,
    (c) => {
      const spots = square(c.at, 8)
        .filter((p) => (p.x + p.z) % 3 === 0)
        .flatMap((p) => c.ground(p, 3) ?? [])
        .sort((a, b) => c.light(a) - c.light(b));
      let lit = 0;
      for (const p of spots) {
        if (lit >= 10 || c.light(p) > 7) break;
        if (c.temp(p, 'light_block_15', 120)) lit += 1;
      }
      if (lit === 0) c.fail('Já está tudo claro.');
    },
  ],
  [
    'KB',
    'Taça Transbordante',
    'Calix Inebrians',
    'Por 40 s, enquanto sua vida estiver cheia, a cada 2 s transborda 1 para o mais ferido a até 10 blocos.',
    'Glória boa: a plenitude que não cabe em si e passa aos outros.',
    '',
    12,
    40,
    (c) =>
      c.every(2, 20, () => {
        if (c.hp < c.maxHp) return;
        const needy = [...c.folk(10).slice(1), ...c.beasts(10)].find((f) => share(f) < 1);
        c.heal(needy, 1);
        c.beam('heart', c.at, needy?.location);
      }),
  ],
  [
    'KC',
    'Fama do Vencedor',
    'Fama Victoris',
    'Por 40 s, cada inimigo que você derrota espanta os outros a até 10 blocos dele, que fogem e enfraquecem.',
    'Glória magna: a notícia da vitória chega antes do vencedor.',
    '',
    14,
    40,
    (c) =>
      c.when('kill', 40, (ev) => {
        for (const e of c.foes(10, ev.at)) {
          c.push(e, ev.at, 1.2);
          c.fx(e, 'weakness', 8, 2);
        }
      }),
  ],
  [
    'KD',
    'Memória dos Feitos',
    'Memoria Gestorum',
    'Conta para sempre os inimigos vencidos sob este feitiço (120 s cada vez) e lhe dá Absorção conforme o total: um grau a cada 25.',
    'Glória durável: os feitos passam, a memória deles fica e fortalece.',
    '',
    14,
    120,
    (c) => {
      let deeds = Number(c.recall('feitos') ?? 0);
      const rank = Math.min(6, Math.floor(deeds / 25));
      if (rank > 0) c.fx(c.me, 'absorption', 120, rank);
      c.say(`${deeds} feito(s) lembrado(s).`);
      c.when('kill', 120, () => {
        deeds += 1;
        c.store('feitos', deeds);
      });
    },
  ],
  [
    'KE',
    'Vitória que Renova',
    'Victoria Renovans',
    'Derrotar um inimigo nos próximos 15 s zera a espera de todos os seus outros feitiços.',
    'Glória poderosa: o fim alcançado devolve o princípio.',
    '',
    16,
    40,
    (c) =>
      c.when(
        'kill',
        15,
        () => {
          c.refresh();
          c.sound('random.levelup', 1.3);
        },
        1,
      ),
  ],
  [
    'KF',
    'Honra do Artífice',
    'Honor Artificis',
    'Por 90 s, cada objeto que você fabrica dá 2 de experiência e conserta 2 pontos de tudo que veste.',
    'Glória sábia: a arte bem exercida honra quem a exerce.',
    '',
    10,
    60,
    (c) =>
      c.when('craft', 90, () => {
        c.xp(2);
        c.repair(2, 'armor');
      }),
  ],
  [
    'KG',
    'Dança em Roda',
    'Chorea',
    'Por 30 s, cada pulo seu perto de alguém (6 blocos) cura 1 de todos na roda; sozinho, a dança não rende.',
    'Glória amável: a alegria só é festa quando é de todos.',
    '',
    11,
    30,
    (c) =>
      c.when('jump', 30, () => {
        const circle = c.folk(6);
        if (circle.length < 2) return;
        for (const f of circle) {
          c.heal(f, 1);
          c.spark('note', up(f.location, 2));
        }
      }),
  ],
  [
    'KH',
    'Mesa de Muitos Pratos',
    'Mensa Copiosa',
    'Por 3 min, cada alimento diferente que você come aumenta sua vida máxima em 4, até cinco pratos.',
    'Glória virtuosa: a festa merecida, em que cada fruto tem seu lugar.',
    '',
    13,
    180,
    (c) => {
      const plates = new Set<string>();
      c.when('eat', 180, (ev) => {
        plates.add(ev.type);
        c.fx(c.me, 'health_boost', 180, Math.min(5, plates.size));
      });
    },
  ],
  [
    'KI',
    'Repouso',
    'Requies',
    'Enquanto você ficar parado, a cada 2 s recupera 6 de mana e 1 de vida; mover-se encerra.',
    'Glória verdadeira: o descanso no bem, sem mais nada a buscar.',
    '',
    4,
    30,
    (c) => {
      const seat = c.at;
      c.every(2, 30, () => {
        if (dist(c.at, seat) > 0.6) return false;
        c.addMana(6);
        c.heal(c.me, 1);
        return true;
      });
    },
  ],
];
