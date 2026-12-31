import {
  type Being,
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
  yieldOf,
} from '../domain/arcana.js';

const HARMFUL = /poison|wither|slowness|weakness|blind|dark|fatigue|hunger|nausea|levit/;

/**
 * Abacus 3, Duratio (D··): to wait, to keep, to put off, to repeat, to remember.
 * Middle letter: by which logic. Last letter: to whom or with what.
 */
export const ABACUS_3: readonly SpellScript[] = [
  // ── DB·: duration by Difference: what passes and what stays ───────────────
  [
    'DBB',
    'Um Dia como Mil Anos',
    'Unus Dies Sicut Mille Anni',
    'Por 60 s, enquanto você estiver ajoelhado (agachado), o tempo das suas bênçãos não corre.',
    'Diante de Deus um dia é como mil anos: a oração distingue o tempo que passa do que permanece.',
    'Ajoelhado, o tempo dos males corre em dobro: a cada 3 s, um deles acaba.',
    12,
    45,
    (c) =>
      c.every(1, 60, (beat) => {
        if (!c.sneak) return;
        const now = c.effects(c.me);
        if (c.inv) {
          const ill = now.find((x) => HARMFUL.test(x.id));
          if (ill && beat % 3 === 0) c.unfx(c.me, ill.id);
          return;
        }
        for (const x of now) if (!HARMFUL.test(x.id)) c.fx(c.me, x.id, x.seconds + 1, x.level);
      }),
  ],
  [
    'DBC',
    'Anjo da Hora Extrema',
    'Angelus Extremae Horae',
    'Por 5 min, o primeiro golpe que o mataria não o toca: um anjo o detém e tira você dali, 8 blocos para trás.',
    'O anjo distingue, entre todas as horas, a única que é a última, e não a deixa chegar.',
    'O golpe que o mataria deixa meio coração, e quem o deu fica imóvel por 10 s.',
    24,
    240,
    (c) => {
      let spent = false;
      c.when('hurt', 300, (ev) => {
        if (spent || ev.n < c.hp) return;
        spent = true;
        if (c.inv) {
          ev.n = Math.max(0, c.hp - 1);
          c.fx(ev.e, 'slowness', 10, 7);
          c.fx(ev.e, 'weakness', 10, 5);
        } else {
          ev.stop();
          c.move(c.me, c.ground(c.ahead(-8), 5) ?? c.at);
          c.fx(c.me, 'slow_falling', 6);
        }
      });
    },
  ],
  [
    'DBD',
    'Guardar o Sol',
    'Solem Servare',
    'De dia, guarda uma medida de sol (até cinco, mesmo saindo do mundo). De noite, gasta uma: clareia o lugar por 60 s e queima os mortos-vivos a até 10 blocos.',
    'O céu separa o dia da noite; quem guarda do primeiro não se perde na segunda.',
    'De noite guarda uma medida de sombra; de dia gasta uma e fica invisível por 40 s.',
    12,
    20,
    (c) => {
      const jar = c.inv ? 'sombra' : 'sol';
      const kept = Number(c.recall(jar) ?? 0);
      if (c.isDay !== c.inv) {
        if (kept >= 5) return c.fail(`Já há cinco medidas de ${jar}.`);
        c.store(jar, kept + 1);
        return c.say(`${kept + 1} medida(s) de ${jar}.`);
      }
      if (kept === 0) return c.fail(`Não há ${jar} guardado.`);
      c.store(jar, kept - 1);
      if (c.inv) return c.fx(c.me, 'invisibility', 40);
      for (const p of [c.at, ...ring(c.at, 6, 6)]) c.temp(up(p, 2), 'light_block_15', 60);
      for (const e of c.foes(10)) if (e.isUndead) c.burn(e, 6);
    },
  ],
  [
    'DBE',
    'Sete Anos de Fartura',
    'Septem Anni Ubertatis',
    'Por 10 min, o que você comer já farto não se perde: vai para o celeiro e volta quando a fome chegar à metade.',
    'José distinguiu os anos gordos dos magros, e o povo comeu nos dois.',
    'Antecipa a colheita: sacia tudo agora, e a dívida é paga em 60 s, um ponto a cada 5.',
    10,
    300,
    (c) => {
      if (c.inv) {
        c.feed(20);
        return c.every(5, 12, () => c.feed(-1));
      }
      let barn = 0;
      c.when('eat', 600, () => {
        if (c.food < 18) return;
        barn = Math.min(40, barn + 5);
        c.say(`Celeiro: ${barn}.`);
      });
      c.every(5, 120, () => {
        if (barn <= 0 || c.food > 10) return;
        barn -= 5;
        c.feed(5);
      });
    },
  ],
  [
    'DBF',
    'O Antes e o Depois',
    'Ante et Post',
    'Grava na memória os blocos a até 3 do ponto mirado. Daqui a 60 s, ou ao agachar, aponta o que mudou ali.',
    'A memória é o que permite distinguir o que era do que é.',
    'Grava as criaturas a até 16 blocos e depois diz quem partiu e quem chegou.',
    7,
    15,
    (c) => {
      const centre = cell(c.spot);
      const spots = [-2, -1, 0, 1, 2, 3].flatMap((h) => square(up(centre, h), 3));
      const was = spots.map((p) => c.type(p));
      const crowd = (): Map<string, string> =>
        new Map([...c.foes(16), ...c.beasts(16)].map((e) => [e.id, bare(e.typeId)]));
      const met = crowd();
      let told = false;
      const tellIt = (): void => {
        if (told) return;
        told = true;
        if (c.inv) {
          const now = crowd();
          const gone = [...met].filter(([id]) => !now.has(id)).map(([, t]) => t);
          const came = [...now].filter(([id]) => !met.has(id)).map(([, t]) => t);
          c.tell(
            `Partiram: ${gone.join(', ') || 'ninguém'}. Chegaram: ${came.join(', ') || 'ninguém'}.`,
          );
          return;
        }
        const changed = spots.filter((p, i) => c.type(p) !== was[i]);
        c.say(`${changed.length} bloco(s) mudaram.`);
        for (const p of changed.slice(0, 12)) c.beam('star', up(p, 2), p);
      };
      c.when('sneak', 60, () => {
        tellIt();
        c.end();
      });
      c.after(59, tellIt);
    },
  ],
  [
    'DBG',
    'Dor Passageira',
    'Dolor Transiens',
    'Por 30 s, as dores pequenas passam sem deixar marca: golpe de até 4 de dano não o fere. O grande fere igual.',
    'O sentido maduro distingue a dor que passa da que fica.',
    'A dor grande é que é contida: nenhum golpe tira mais de 6; os pequenos ferem igual.',
    13,
    32,
    (c) =>
      c.when('hurt', 30, (ev) => {
        if (c.inv) ev.n = Math.min(6, ev.n);
        else if (ev.n <= 4) ev.stop();
      }),
  ],
  [
    'DBH',
    'Outono',
    'Autumnus',
    'As folhas a até 7 blocos que já não têm tronco por perto (4 blocos) caem todas de uma vez, e uma em cada seis dá muda ou graveto.',
    'O tempo separa a folha viva da que só parece viva.',
    'A copa viva se abre: por 25 s, as folhas que têm tronco ficam transparentes ao passo, como no inverno.',
    8,
    10,
    (c) => {
      const crown = c.find('leaf', 7, up(c.at, 3), 48);
      let n = 0;
      for (const p of crown) {
        const alive = c.find('log', 4, p, 1).length > 0;
        if (alive !== c.inv) continue;
        const wood = bare(c.type(p)).replace(/_leaves.*/, '');
        if (c.inv ? !c.dig(p) : !c.wipe(p)) continue;
        n += 1;
        if (c.inv) c.after(25, () => c.free(p) && c.turn(p, `${wood}_leaves`));
        else if (n % 6 === 0) {
          c.item(n % 12 === 0 && !wood.includes('azalea') ? `${wood}_sapling` : 'stick', p);
        }
      }
      if (n === 0) c.fail(c.inv ? 'Nenhuma copa viva aqui.' : 'Nenhuma folha solta aqui.');
    },
  ],
  [
    'DBI',
    'Ler as Camadas',
    'Strata Legere',
    'Diz, em ordem, de que é feito o chão mirado, camada por camada, até 24 de fundura.',
    'Na rocha, o tempo se deposita em faixas distintas: quem desce volta aos primeiros dias.',
    'Lê para cima: o que há entre você e o céu, até 24 blocos.',
    6,
    6,
    (c) => {
      const layers: { kind: string; n: number }[] = [];
      for (let h = 0; h < 24; h += 1) {
        const p = c.inv ? up(c.at, h + 2) : up(c.spot, -h);
        const kind = c.free(p) ? 'vão' : bare(c.type(p));
        const last = layers.at(-1);
        if (last?.kind === kind) last.n += 1;
        else layers.push({ kind, n: 1 });
      }
      c.tell(layers.map((l) => `${l.n} ${l.kind}`).join(' → '));
    },
  ],
  [
    'DBK',
    'Ainda Não Quebra',
    'Nondum Frangitur',
    'Por 10 min, a ferramenta da mão que chegar a 95% de desgaste recebe 80 pontos de sobrevida. Uma vez.',
    'Distingue o instrumento gasto do acabado, e dá ao primeiro mais um tempo.',
    'Vale para o que você veste: cada peça que chegar a 90% recebe 30, uma vez.',
    13,
    300,
    (c) => {
      if (c.inv) {
        let given = 0;
        return c.every(5, 120, () => {
          if (!c.armor.some((a) => a.wear > 0.9) || given >= 4) return given < 4;
          given += 1;
          c.repair(30, 'armor');
          return true;
        });
      }
      c.every(2, 300, () => {
        if ((c.hand?.wear ?? 0) < 0.95) return true;
        c.repair(80);
        c.say('Ainda não.');
        return false;
      });
    },
  ],

  // ── DC·: duration by Concordance: keeping time together ───────────────────
  [
    'DCB',
    'Liturgia das Horas',
    'Liturgia Horarum',
    'Por 20 min, a cada uma das oito horas canônicas em que o dia se divide, você e os aliados a até 10 blocos recebem 4 de vida e 6 de mana.',
    'Sete vezes ao dia e uma à noite: o tempo inteiro posto em acordo com o louvor.',
    'Reza a sós: a cada hora, 12 de mana, só para você e só se estiver ajoelhado.',
    16,
    600,
    (c) => {
      let hour = Math.floor(c.time / 3000);
      c.every(10, 120, () => {
        const now = Math.floor(c.time / 3000);
        if (now === hour) return;
        hour = now;
        c.sound('block.bell.hit', 1);
        if (c.inv) return c.sneak ? c.addMana(12) : undefined;
        for (const f of c.folk(10)) c.heal(f, 4);
        c.addMana(6);
      });
    },
  ],
  [
    'DCC',
    'Dois Golpes, um Tempo',
    'Duo Ictus, Unum Tempus',
    'Por 40 s, golpear um inimigo até 2 s depois de um aliado tê-lo ferido soma 7 de dano.',
    'Os anjos agem juntos porque escutam o mesmo compasso.',
    'O compasso deles se quebra: quando dois inimigos diferentes o ferirem com menos de 2 s entre um e outro, o segundo golpe não vale, e os dois sofrem 6.',
    14,
    36,
    (c) => {
      const marked = new Map<string, number>();
      if (c.inv) {
        let first: Being | null = null;
        let when = -1000;
        return c.when('hurt', 40, (ev) => {
          const now = ev.e;
          if (!now) return;
          const pair =
            first && first.id !== now.id && Math.abs(c.clock - when) <= 40 ? first : null;
          first = now;
          when = c.clock;
          if (!pair) return;
          ev.stop();
          first = null;
          c.after(0, () => {
            c.hurt(c.now(pair), 6);
            c.hurt(c.now(now), 6);
          });
        });
      }
      c.when('wound', 40, (ev) => {
        if (ev.e?.isHostile) marked.set(ev.e.id, c.clock);
      });
      c.when('strike', 40, (ev) => {
        const t = marked.get(ev.e?.id ?? '');
        if (t !== undefined && Math.abs(c.clock - t) <= 40) ev.n += 7;
      });
    },
  ],
  [
    'DCD',
    'Tempo Firme',
    'Tempestas Constans',
    'Por 10 min, o céu fica como está: se começar a chover, limpa; se estava chovendo, continua.',
    'O céu e o tempo de acordo: nenhum muda sem o outro.',
    'O tempo se inquieta: a cada 60 s, por 5 min, o céu muda.',
    22,
    400,
    (c) => {
      if (c.dim !== 'overworld') return c.fail('Aqui não há céu.');
      const wanted = c.sky;
      if (c.inv) {
        return c.every(60, 5, (beat) => c.weather(beat % 2 === 0 ? 'Rain' : 'Clear'));
      }
      c.every(5, 120, () => {
        if (c.sky !== wanted) c.weather(wanted);
      });
      c.weather(wanted);
    },
  ],
  [
    'DCE',
    'Marcha',
    'Iter Commune',
    'Por 90 s, enquanto você andar com alguém a até 8 blocos, os dois ganham Velocidade e o caminho não dá fome.',
    'Quem marcha junto, no mesmo passo, vai mais longe do que quem corre só.',
    'Andar sozinho: sem ninguém a 16 blocos, você ganha Velocidade e Visão Noturna.',
    10,
    60,
    (c) => {
      let last = c.at;
      c.every(2, 45, () => {
        const walked = dist(c.at, last) > 2;
        last = c.at;
        const others = c.folk(c.inv ? 16 : 8).slice(1);
        if (!walked || others.length > 0 === c.inv) return;
        c.fx(c.me, 'speed', 3, 2);
        if (c.inv) return c.fx(c.me, 'night_vision', 13);
        for (const f of others) c.fx(f, 'speed', 3, 2);
        c.feed(1);
      });
    },
  ],
  [
    'DCF',
    'Lugar Costumeiro',
    'Locus Consuetus',
    'Conjurado sempre no mesmo lugar (6 blocos), a cada vez dá um grau a mais de Absorção, até o quinto. Mudar de lugar recomeça.',
    'A memória concorda com o lugar: voltar ao mesmo canto o torna seu.',
    'Conjurado sempre longe do lugar anterior (100 blocos ou mais), dá 15 de experiência.',
    12,
    240,
    (c) => {
      const p = cell(c.at);
      const [x = Number.NaN, z = Number.NaN, n = 0] = String(c.recall('canto') ?? '')
        .split(' ')
        .map(Number);
      const away = Math.hypot(x - p.x, z - p.z);
      const again = away <= 6 ? Math.min(5, n + 1) : 1;
      c.store('canto', `${p.x} ${p.z} ${again}`);
      if (c.inv) {
        if (away >= 100) return c.xp(15);
        return c.say(Number.isNaN(away) ? 'Primeiro lugar guardado.' : 'Vá mais longe.');
      }
      c.fx(c.me, 'absorption', 180, again);
      c.say(`${again}ª vez aqui.`);
    },
  ],
  [
    'DCG',
    'Golpe Compassado',
    'Rhythmus',
    'Por 40 s, golpear em ritmo soma dano: cada golpe dado no mesmo intervalo do anterior (diferença de até um terço de segundo) soma 2, até 10.',
    'O sentido concorda com o tempo: o que tem ritmo pesa mais.',
    'O contratempo: soma 4 o golpe que quebrar o ritmo do anterior.',
    13,
    36,
    (c) => {
      let last = 0;
      let gap = 0;
      let run = 0;
      c.when('strike', 40, (ev) => {
        const now = c.clock;
        const next = Math.abs(now - last);
        const kept = gap > 0 && Math.abs(next - gap) <= 7;
        run = kept ? run + 1 : 0;
        if (c.inv ? !kept && gap > 0 : kept) ev.n += c.inv ? 4 : Math.min(10, run * 2);
        gap = last > 0 ? next : 0;
        last = now;
      });
    },
  ],
  [
    'DCH',
    'Sentinela da Horta',
    'Custos Horti',
    'Enquanto você ficar a até 8 blocos da horta mirada, ela avança um estágio a cada 15 s, quatro vezes. Afastar-se encerra.',
    'A planta cresce no tempo de quem fica ao lado dela.',
    'Cresce enquanto ninguém olha: só avança nos momentos em que você está a mais de 12 blocos.',
    15,
    60,
    (c) => {
      const bed = c.spot;
      const crops = (): Vec[] => c.find('crop', 6, bed, 48);
      if (crops().length === 0) return c.fail('Mire uma horta.');
      c.every(15, c.inv ? 8 : 4, () => {
        const away = dist(c.at, bed);
        if (!c.inv && away > 8) return false;
        if (!c.inv || away > 12) for (const p of crops()) c.ripen(p, 1);
        return true;
      });
    },
  ],
  [
    'DCI',
    'Concórdia de Fogo e Água',
    'Concordia Ignis et Aquae',
    'Havendo lava e água a até 6 blocos, o encontro das duas gera um pedregulho a cada 2 s, por 40 s, que vai para sua mochila.',
    'Os contrários, postos juntos com paciência, concordam em pedra.',
    'Havendo as duas, a lava a até 6 blocos vira obsidiana, um bloco a cada 2 s, até cinco.',
    12,
    40,
    (c) => {
      const ready = (): boolean =>
        c.find('lava', 6, c.at, 1).length > 0 && c.find('water', 6, c.at, 1).length > 0;
      if (!ready()) return c.fail('Falta água ou falta lava.');
      c.every(2, c.inv ? 5 : 20, () => {
        if (!ready()) return false;
        if (c.inv) return c.turn(c.find('lava', 6, c.at, 1)[0], 'obsidian');
        c.give('cobblestone');
        return true;
      });
    },
  ],
  [
    'DCK',
    'Relojoaria',
    'Ars Horologiaria',
    'O mecanismo mirado (alavanca, botão, porta, lâmpada) passa a bater como um relógio: um pulso a cada 2 s, por 60 s.',
    'O relógio é o instrumento posto de acordo com o tempo.',
    'Acerta todos por um só: daqui a 5 s, todos os mecanismos a até 6 blocos pulsam juntos.',
    11,
    30,
    (c) => {
      const works = [...c.find('switch', 6, c.spot, 12), ...c.find('door', 6, c.spot, 12)];
      if (c.inv) {
        if (works.length === 0) return c.fail('Não há mecanismo ali.');
        return c.after(5, () => {
          for (const p of works) c.pulse(p);
        });
      }
      const gear = works.find((p) => dist(p, c.spot) < 1.8);
      if (!gear) return c.fail('Mire um mecanismo.');
      c.every(2, 30, () => c.pulse(gear));
    },
  ],

  // ── DD·: duration by Contrariety: time turned against itself ──────────────
  [
    'DDB',
    'O Pranto se Fará Alegria',
    'Tristitia in Gaudium',
    'Por 12 s, tudo o que o ferir é anotado; no fim, volta como cura, na mesma medida.',
    'O que se semeia entre lágrimas, colhe-se com alegria: o tempo muda um no outro.',
    'Por 12 s nada o fere, mas tudo é anotado; no fim, você paga a conta de uma vez, sem morrer dela.',
    16,
    34,
    (c) => {
      let sum = 0;
      c.when('hurt', 12, (ev) => {
        sum += ev.n;
        if (c.inv) ev.stop();
      });
      c.after(12, () => {
        if (c.inv) c.bleed(sum);
        else c.heal(c.me, sum / c.k);
        c.say(`${Math.round(sum)} anotado(s).`);
      });
    },
  ],
  [
    'DDC',
    'Ida e Volta',
    'Itus et Reditus',
    'Por 40 s, cada flecha sua, 1 s depois de cair, volta para você em linha reta e fere 6 em quem estiver no caminho.',
    'O mensageiro que vai tem de voltar: a volta é o contrário da ida e serve tanto quanto ela.',
    'A flecha volta para a aljava: o que cair é devolvido à sua mochila.',
    14,
    32,
    (c) =>
      c.when('shot', 40, (ev) => {
        const far = ev.at;
        if (c.inv) return c.give('arrow');
        c.after(1, () => {
          const home = c.at;
          c.beam('crit', far, home);
          const span = dist(far, home);
          for (const e of c.foes(Math.min(24, span + 2))) {
            const detour = dist(far, e.location) + dist(e.location, home) - span;
            if (detour < 0.8) c.hurt(e, 6);
          }
        });
      }),
  ],
  [
    'DDD',
    'Estase da Eternidade',
    'Aeternitas Stasis',
    'O tempo para por 6 s para os inimigos a até 12 blocos: ficam pregados onde estão, sem bater nem atirar. Você anda.',
    'Três vezes duração: um agora que não corre, onde só você passa.',
    'O tempo para em você: por 6 s nada o move nem o fere, você não age, e 12 de vida voltam.',
    32,
    60,
    (c) => {
      if (c.inv) {
        const here = c.at;
        c.when('hurt', 6, (ev) => ev.stop());
        c.when('strike', 6, (ev) => ev.stop());
        return c.every(0.5, 12, () => {
          if (dist(c.at, here) > 0.3) c.move(c.me, here);
          c.heal(c.me, 1);
        });
      }
      const pinned = c.foes(12).map((e) => ({ e, at: e.location }));
      if (pinned.length === 0) return c.fail('Não há quem parar.');
      const ids = new Set(pinned.map((p) => p.e.id));
      c.when('hurt', 6, (ev) => ids.has(ev.e?.id ?? '') && ev.stop());
      c.sound('random.anvil_land', 0.5);
      c.every(0.5, 12, () => {
        for (const p of pinned) {
          if (!c.now(p.e)) continue;
          c.move(p.e, p.at);
          c.fx(p.e, 'slowness', 1, 10);
        }
      });
    },
  ],
  [
    'DDE',
    'Cansaço Adiado',
    'Lassitudo Dilata',
    'Por 60 s, lentidão, fraqueza e fadiga não chegam a você: ficam na porta e entram todas juntas no fim.',
    'O corpo pode dizer ao cansaço: agora não. Só não pode dizer: nunca.',
    'Adia o que é bom: por 60 s os benefícios esperam, e no fim vêm juntos com o dobro do tempo.',
    13,
    60,
    (c) => {
      const door = new Map<string, number>();
      let open = false;
      c.when('effect', 60, (ev) => {
        const tired = /slowness|weakness|fatigue/.test(ev.type);
        const mine = c.inv ? !HARMFUL.test(ev.type) : tired;
        if (!mine || open) return;
        ev.stop();
        door.set(ev.type, Math.max(door.get(ev.type) ?? 0, ev.n));
      });
      c.after(59, () => {
        open = true;
        for (const [id, s] of door) c.fx(c.me, id, Math.max(2, c.inv ? s * 2 : s));
      });
    },
  ],
  [
    'DDF',
    'Desfazer a Cena',
    'Scaenam Revocare',
    'Guarda onde está cada inimigo a até 14 blocos. Em 8 s, todos são devolvidos aos seus lugares, confusos e cegos por 4 s.',
    'A memória puxa para trás o que o tempo levou para a frente.',
    'Guarda onde estão os aliados: em 8 s, cada um volta ao lugar de onde saiu, com 5 de vida.',
    18,
    26,
    (c) => {
      const scene = (c.inv ? c.folk(14).slice(1) : c.foes(14)).map((e) => ({ e, at: e.location }));
      if (scene.length === 0) return c.fail('A cena está vazia.');
      c.after(8, () => {
        for (const { e, at } of scene) {
          if (!c.now(e)) continue;
          c.move(e, at);
          if (c.inv) c.heal(e, 5);
          else c.fx(e, 'blindness', 4);
        }
      });
    },
  ],
  [
    'DDG',
    'Ferida que se Abre',
    'Vulnus Apertum',
    'Por 25 s, quem você ferir sangra 3 por segundo, durante 8 s, sempre que se mover; parado, não perde nada.',
    'O corpo pede repouso; a pressa contraria a cura e reabre a ferida.',
    'Sangra parado: quem você ferir perde 3 por segundo enquanto não se mover.',
    15,
    28,
    (c) => {
      const bleeding = new Set<string>();
      c.when('strike', 25, (ev) => {
        const { e } = ev;
        if (!e || bleeding.has(e.id)) return;
        bleeding.add(e.id);
        let last = e.location;
        c.every(1, 8, (beat) => {
          const n = c.now(e);
          if (!n) return false;
          const moved = dist(n.location, last) > 0.6;
          last = n.location;
          if (moved !== c.inv) c.hurt(n, 3);
          if (beat === 7) bleeding.delete(e.id);
          return true;
        });
      });
    },
  ],
  [
    'DDH',
    'Primavera no Inverno',
    'Ver in Hieme',
    'Derrete a neve e o gelo a até 6 blocos, e cada bloco derretido amadurece um estágio de uma planta ou faz nascer uma flor.',
    'O inverno guarda a primavera que o contraria: basta apressá-la.',
    'Inverno na primavera: cobre 5 blocos em volta do ponto mirado de neve por 20 s; os inimigos sobre ela mal andam.',
    13,
    20,
    (c) => {
      if (c.inv) {
        const mark = c.top;
        for (const p of square(mark, 3)) {
          const g = c.ground(p, 2);
          if (g) c.temp(g, 'snow_layer', 20);
        }
        return c.every(1, 20, () => {
          for (const e of c.foes(4, mark)) c.fx(e, 'slowness', 2, 5);
        });
      }
      const cold = [...c.find('snow', 6, c.at, 24), ...c.find('ice', 6, c.at, 24)];
      if (cold.length === 0) return c.fail('Não há inverno aqui.');
      const crops = c.find('crop', 8, c.at, 24).filter((p) => !c.ripe(p));
      cold.forEach((p, i) => {
        c.wipe(p);
        const crop = crops[i % Math.max(1, crops.length)];
        if (crop) c.ripen(crop, 1);
        else if (c.is(up(p, -1), 'soil')) c.turn(p, i % 2 === 0 ? 'poppy' : 'dandelion');
      });
    },
  ],
  [
    'DDI',
    'Choque de Têmpera',
    'Ictus Caloris et Frigoris',
    'A pedra do ponto mirado, 3 por 3, fica em brasa por 4 s e depois racha: cai toda, e quem estiver em cima se queima.',
    'O quente seguido do frio quebra a rocha que o martelo não quebra.',
    'Primeiro gela: por 4 s o chão ali é gelo, e depois estilhaça, ferindo 9 de quem estiver a até 4 blocos.',
    18,
    14,
    (c) => {
      const patch = [0, -1]
        .flatMap((h) => square(up(c.spot, h), 1))
        .filter((p) => c.is(p, 'stone'));
      if (patch.length === 0) return c.fail('Mire a pedra.');
      for (const p of patch) c.veil(p, c.inv ? 'packed_ice' : 'magma', 4);
      const top = c.top;
      c.after(5, () => {
        for (const e of c.foes(c.inv ? 4 : 2.5, top)) {
          if (c.inv) c.hurt(e, 9);
          else c.burn(e, 5);
        }
        if (!c.inv) for (const p of patch) if (c.dig(p)) c.wear(1);
        c.sound('random.glass', 0.7);
      });
    },
  ],
  [
    'DDK',
    'Desfazer a Obra',
    'Opus Retexere',
    'Desmancha a ferramenta ou arma da mão e devolve o metal, a gema ou a madeira de que foi feita, conforme o quanto ainda resta dela.',
    'Penélope: o tear anda para trás e devolve o fio.',
    'Desfaz o desgaste, não a obra: gasta 1 do material de que a ferramenta é feita e devolve 90 pontos.',
    13,
    15,
    (c) => {
      const held = c.hand;
      const m = /^(iron|golden|diamond|copper|stone|wooden)_(pickaxe|axe|sword|shovel|hoe)$/.exec(
        bare(held?.typeId ?? ''),
      );
      const stuffs: Record<string, string> = {
        iron: 'iron_ingot',
        golden: 'gold_ingot',
        diamond: 'diamond',
        copper: 'copper_ingot',
        stone: 'cobblestone',
        wooden: 'oak_planks',
      };
      const stuff = stuffs[m?.[1] ?? ''];
      if (!held || !m || !stuff) return c.fail('Segure uma ferramenta ou arma.');
      if (c.inv) return c.take(stuff) ? void c.repair(90) : c.fail(`Falta ${stuff}.`);
      const cost = { pickaxe: 3, axe: 3, sword: 2, hoe: 2, shovel: 1 }[m[2] ?? ''] ?? 1;
      const left = Math.round(cost * (1 - held.wear));
      if (!c.take(held.typeId)) return c.fail('Não pude desfazê-la.');
      if (left > 0) c.give(stuff, left);
      c.give('stick', m[2] === 'sword' ? 1 : 2);
      c.say(`Restaram ${left} de ${cost}.`);
    },
  ],

  // ── DE·: duration by the Beginning ────────────────────────────────────────
  [
    'DEB',
    'Voto de Silêncio',
    'Votum Silentii',
    'Se você não conjurar nada durante 2 min, no fim recebe a mana inteira e todos os feitiços prontos. Conjurar quebra o voto.',
    'O que se promete a Deus no princípio se prova na duração.',
    'Voto de estabilidade: se por 2 min não sair 10 blocos deste lugar, recebe 25 de experiência.',
    6,
    240,
    (c) => {
      let kept = true;
      const home = c.at;
      if (!c.inv) {
        c.when('cast', 120, () => {
          kept = false;
          c.say('O voto foi quebrado.');
          c.end();
        });
      }
      c.every(2, 60, (beat) => {
        if (c.inv && dist(c.at, home) > 10) kept = false;
        if (!kept) return false;
        if (beat < 59) return true;
        if (c.inv) c.xp(25);
        else {
          c.addMana(200);
          c.refresh();
        }
        return false;
      });
    },
  ],
  [
    'DEC',
    'Antes que Cheguem',
    'Priusquam Veniant',
    'Por 90 s, todo inimigo que surgir a até 24 blocos já nasce com 6 de dano, lento e marcado por um fio de luz.',
    'O anjo está no lugar desde o princípio, antes daquele que chega.',
    'Por 90 s, a cada inimigo que surgir você é avisado do lado e recebe Velocidade por 5 s.',
    15,
    70,
    (c) =>
      c.when('spawn', 90, (ev) => {
        if (!ev.e?.isHostile) return;
        c.beam('star', c.at, ev.e.location);
        if (c.inv) {
          c.say(`Surgiu: ${bare(ev.e.typeId)} a ${Math.round(dist(ev.e.location, c.at))} m`);
          return c.fx(c.me, 'speed', 5, 2);
        }
        c.hurt(ev.e, 6);
        c.fx(ev.e, 'slowness', 15, 3);
      }),
  ],
  [
    'DED',
    'Cometa que Retorna',
    'Cometes Rediens',
    'Marca uma linha de 16 blocos à sua frente. A cada 15 s, quatro vezes, um cometa passa por ela e fere 9 de quem estiver embaixo.',
    'O astro aparece uma vez, e desde a primeira já se sabe quando volta.',
    'O cometa passa por cima dos seus: a cada volta, quem estiver na linha cura 5.',
    18,
    55,
    (c) => {
      const line = Array.from({ length: 9 }, (_, i) => c.ahead(i * 2));
      const near = (e: Being): boolean => line.some((p) => dist(p, e.location) < 2.4);
      c.every(15, 4, () => {
        c.beam('star', up(line[0] ?? c.at, 5), line.at(-1));
        const seen = c.inv ? c.folk(20, line[4]) : c.foes(12, line[4]);
        for (const e of seen.filter(near)) {
          if (c.inv) c.heal(e, 5);
          else c.hurt(e, 9);
        }
      });
    },
  ],
  [
    'DEE',
    'Começar de Novo',
    'Iterum Incipere',
    'Apaga todos os seus efeitos, bons e maus, e cada um apagado cura 3: você volta ao que era no começo.',
    'O homem pode recomeçar, contanto que largue também o que lhe agradava.',
    'Recomeça a contagem: cada efeito que você tem volta a 60 s, os bons e os maus.',
    11,
    26,
    (c) => {
      const all = c.effects(c.me);
      if (all.length === 0) return c.fail('Você já está como no começo.');
      for (const x of all) {
        if (c.inv) c.fx(c.me, x.id, 60, x.level);
        else if (c.unfx(c.me, x.id)) c.heal(c.me, 3);
      }
    },
  ],
  [
    'DEF',
    'Eco de Si Mesmo',
    'Echo Sui',
    'Por 8 s, seu caminho é gravado. Depois, um eco seu o percorre de novo e fere 5 dos inimigos por onde passa.',
    'A imaginação repete, passo a passo, o que o corpo começou.',
    'O eco anda de trás para diante e cura 3 dos aliados por onde passa.',
    15,
    26,
    (c) => {
      const path: Vec[] = [];
      c.every(0.5, 16, () => path.push(c.at));
      c.after(8.5, () => {
        const way = c.inv ? [...path].reverse() : path;
        c.every(0.5, way.length, (beat) => {
          const p = way[beat];
          if (!p) return false;
          c.circle('soul', p, 1);
          for (const e of c.inv ? c.folk(2, p).slice(1) : c.foes(2, p)) {
            if (c.inv) c.heal(e, 3);
            else c.hurt(e, 5);
          }
          return true;
        });
      });
    },
  ],
  [
    'DEG',
    'Sobressalto',
    'Subita Exsilitio',
    'Por 60 s, o primeiro golpe de cada 10 s não o acerta: o corpo salta de lado antes de você pensar.',
    'O sentido é o começo de tudo: ele se move antes da razão.',
    'O primeiro golpe de cada 10 s o acerta, mas quem o deu é que salta longe.',
    15,
    50,
    (c) => {
      let ready = true;
      c.when('hurt', 60, (ev) => {
        if (!ready || !ev.e) return;
        ready = false;
        c.after(10, () => {
          ready = true;
        });
        if (c.inv) return c.push(ev.e, c.at, 2, 0.5);
        ev.stop();
        c.fling(c.me, { x: -c.look.z, y: 0, z: c.look.x }, 0.9, 0.25);
      });
    },
  ],
  [
    'DEH',
    'Semente à Espera',
    'Semen Exspectans',
    'Enterra uma semente no ponto mirado por 90 s: o primeiro inimigo que pisar a até 2 blocos dela a faz brotar, e as raízes o prendem e aos vizinhos por 7 s.',
    'O princípio dorme na terra até que algo o desperte.',
    'Quem desperta a semente é o aliado: ela brota em sombra e o cura 8.',
    12,
    20,
    (c) => {
      const bed = c.top;
      let asleep = true;
      const wake = (e: Being): void => {
        if (!asleep || e.isHostile === c.inv || (!e.isHostile && !c.inv)) return;
        asleep = false;
        c.temp(bed, 'fern', 7);
        c.circle('leaf', bed, 3);
        if (c.inv) c.heal(e, 8);
        else {
          for (const f of c.foes(3, bed)) {
            c.halt(f);
            c.fx(f, 'slowness', 7, 7);
          }
        }
        c.after(1, () => c.end());
      };
      c.zone(bed, 2, 90, { enter: wake });
    },
  ],
  [
    'DEI',
    'Athanor Ferreiro',
    'Athanor Ferrarius',
    'O forno que nunca se apaga: por 60 s, a cada 3 s, um metal bruto da sua mochila (ferro, ouro, cobre) sai em barra.',
    'O athanor começa um fogo brando e o mantém: a obra se faz enquanto você anda.',
    'O fogo brando vai para a areia e a pedra: areia vira vidro, pedregulho vira pedra.',
    18,
    50,
    (c) => {
      const works: readonly (readonly [string, string])[] = c.inv
        ? [
            ['sand', 'glass'],
            ['cobblestone', 'stone'],
          ]
        : [
            ['raw_iron', 'iron_ingot'],
            ['raw_gold', 'gold_ingot'],
            ['raw_copper', 'copper_ingot'],
          ];
      const next = (): readonly [string, string] | undefined =>
        works.find(([raw]) => c.count(`minecraft:${raw}`) > 0);
      if (!next()) return c.fail('O athanor não tem o que cozer.');
      c.every(3, 20, () => {
        const job = next();
        if (!job || !c.take(job[0])) return false;
        c.give(job[1]);
        c.spark('flame', up(c.at));
        return true;
      });
    },
  ],
  [
    'DEK',
    'Porteiro',
    'Ianitor',
    'Por 5 min, a porta mirada se abre quando você chega a 4 blocos e se fecha quando você sai.',
    'O instrumento aprende o começo e o fim de cada passagem.',
    'A porta se fecha sozinha quando um inimigo chega a 5 blocos e se abre quando ele se vai.',
    8,
    20,
    (c) => {
      const door = c.find('door', 2, c.spot, 1)[0];
      if (!door) return c.fail('Mire uma porta.');
      let open = c.state(door, 'open_bit') === true;
      c.every(0.5, 600, () => {
        const near = c.inv ? c.foes(5, door).length === 0 : dist(c.at, door) < 4;
        if (near === open) return;
        open = near;
        c.setState(door, 'open_bit', open);
      });
    },
  ],

  // ── DF·: duration in the Middle: the interval, the right moment ───────────
  [
    'DFB',
    'Enquanto é Tempo',
    'Dum Tempus Habemus',
    'Por 40 s, o golpe seu que mataria é contido: o inimigo fica com o resto de vida, fraco e lento por 20 s, e você cura 5. Uma vez para cada um.',
    'Entre a falta e a sentença há um intervalo, e nele cabe a misericórdia.',
    'O tempo acabou: quem já estiver abaixo de um quarto da vida recebe o dobro do seu golpe.',
    13,
    36,
    (c) => {
      const spared = new Set<string>();
      c.when('strike', 40, (ev) => {
        const { e } = ev;
        if (!e?.health) return;
        if (c.inv) {
          if (share(e) < 0.25) ev.n *= 2;
          return;
        }
        if (ev.n < e.health.current || spared.has(e.id)) return;
        spared.add(e.id);
        ev.stop();
        c.fx(e, 'weakness', 20, 4);
        c.fx(e, 'slowness', 20, 4);
        c.heal(c.me, 5);
      });
    },
  ],
  [
    'DFC',
    'Escudo Intermitente',
    'Scutum Intermittens',
    'Por 32 s, o anjo bate as asas: 4 s nada o fere, 4 s você está exposto, e assim por diante. Um anel de luz mostra quando.',
    'O bater da asa tem um meio: ora cobre, ora descobre.',
    'Espada intermitente: 4 s seu golpe soma 6, 4 s vale a metade.',
    16,
    34,
    (c) => {
      let on = true;
      c.every(1, 32, (beat) => {
        on = Math.floor((beat + 1) / 4) % 2 === 0;
        if (on) c.circle('star', c.at, 1.2);
      });
      c.when(c.inv ? 'strike' : 'hurt', 32, (ev) => {
        if (c.inv) ev.n = on ? ev.n + 6 : ev.n / 2;
        else if (on) ev.stop();
      });
    },
  ],
  [
    'DFD',
    'Sol, Detém-te',
    'Sol, ne Movearis',
    'Por 2 min, o sol e a lua param onde estão.',
    'Josué pediu ao sol que parasse no meio do céu, e o dia durou o que era preciso.',
    'O sol se apressa: em 60 s passa meio dia.',
    40,
    400,
    (c) => {
      if (c.dim !== 'overworld') return c.fail('Aqui não há sol.');
      const held = c.time;
      if (c.inv) return c.every(2, 30, () => c.hour((c.time + 360) % 24000));
      c.hour(held);
      c.every(2, 60, () => c.hour(held));
    },
  ],
  [
    'DFE',
    'No Tempo Certo',
    'Opportune',
    'Por 40 s, agachar no máximo 1 s antes de um golpe o apara por inteiro e devolve metade.',
    'Nem cedo demais, nem tarde demais: a perícia do homem está no meio.',
    'Pular no máximo 1 s antes de um golpe o evita e põe você às costas de quem o deu.',
    12,
    32,
    (c) => {
      let mark = -1000;
      c.when(c.inv ? 'jump' : 'sneak', 40, () => {
        mark = c.clock;
      });
      c.when('hurt', 40, (ev) => {
        const late = c.clock - mark;
        if (!ev.e || late < 0 || late > 20) return;
        mark = -1000;
        ev.stop();
        c.sound('random.anvil_land', 1.8);
        if (c.inv) {
          const back = plus(ev.e.location, ev.e.location.x - c.at.x, 0, ev.e.location.z - c.at.z);
          c.move(c.me, c.ground(back, 3));
        } else c.hurt(ev.e, ev.n / 2);
      });
    },
  ],
  [
    'DFF',
    'Rascunho',
    'Adumbratio',
    'Por 2 min, tudo o que você construir é rascunho: no fim, ou ao conjurar de novo, os blocos somem e voltam à sua mochila.',
    'Entre a ideia e a obra há o esboço, que se apaga sem perda.',
    'Passar a limpo: o que você construir fica, e de cada quatro blocos postos um lhe é devolvido.',
    10,
    5,
    (c) => {
      const drawn: { at: Vec; type: string }[] = [];
      if (c.inv) {
        let n = 0;
        return c.when('place', 120, (ev) => {
          n += 1;
          if (n % 4 === 0 && !precious(ev.type)) c.give(ev.type);
        });
      }
      if (c.prior) {
        c.bag.close = true;
        c.say('Rascunho apagado.');
        return;
      }
      c.when('place', 120, (ev) => {
        if (drawn.length < 64) drawn.push({ at: ev.at, type: ev.type });
      });
      c.last(() => {
        for (const d of drawn) if (c.type(d.at) === d.type && c.wipe(d.at)) c.give(d.type);
      });
    },
  ],
  [
    'DFG',
    'Gelo Eterno',
    'Glacies Aeterna',
    'Encerra o inimigo mirado em gelo por 10 s: ele não anda nem bate. O primeiro golpe seu quebra o gelo e soma 10.',
    'O gelo suspende a vida sensível no meio do gesto, sem apagá-la.',
    'O gelo passa adiante: a cada 2 s prende por 2 s o inimigo mais próximo do último, até cinco.',
    20,
    20,
    (c) => {
      let e = c.foe();
      if (!e) return c.fail('Mire a quem gelar.');
      if (c.inv) {
        const done = new Set<string>();
        return c.every(2, 5, () => {
          const n = c.now(e);
          if (!n) return false;
          done.add(n.id);
          c.halt(n);
          c.fx(n, 'slowness', 2, 9);
          c.circle('snow', n.location, 1);
          e = c.foes(8, n.location).find((f) => !done.has(f.id)) ?? null;
          return e !== null;
        });
      }
      const stone = e;
      c.halt(stone);
      c.fx(stone, 'slowness', 10, 9);
      c.fx(stone, 'weakness', 10, 9);
      for (const s of SIDES) c.temp(plus(stone.location, s.x, 0, s.z), 'packed_ice', 10);
      c.when('strike', 10, (ev) => {
        if (ev.e?.id !== stone.id) return;
        ev.n += 10;
        c.unfx(stone, 'slowness');
        c.sound('random.glass');
        c.end();
      });
    },
  ],
  [
    'DFH',
    'Rodízio de Culturas',
    'Vices Agrorum',
    'Colhe o que está maduro a até 5 blocos e planta no lugar a cultura seguinte: trigo, cenoura, batata, beterraba, trigo. A nova já nasce crescida pela metade.',
    'A terra descansa mudando de fruto: no meio de uma colheita começa a outra.',
    'Pousio: a terra arada vazia a até 5 blocos volta a ser relva e rende um pó de osso a cada duas.',
    14,
    14,
    (c) => {
      if (c.inv) {
        const idle = c.find('farmland', 5, c.at, 40).filter((p) => c.free(up(p)));
        if (idle.length === 0) return c.fail('Não há terra arada vazia.');
        for (const p of idle) c.turn(p, 'grass_block');
        return idle.length > 1 ? c.give('bone_meal', Math.floor(idle.length / 2)) : undefined;
      }
      const wheel = ['wheat', 'carrots', 'potatoes', 'beetroot'];
      const ripe = c.find('crop', 5, c.at, 30).filter((p) => c.ripe(p));
      let n = 0;
      for (const p of ripe) {
        const i = wheel.indexOf(bare(c.type(p)));
        if (i < 0 || !c.reap(p)) continue;
        n += 1;
        c.turn(p, wheel[(i + 1) % 4] ?? 'wheat');
        c.after(0.5, () => c.ripen(p, 3));
      }
      if (n === 0) c.fail('Nada maduro para trocar.');
    },
  ],
  [
    'DFI',
    'Areia que Escorre',
    'Arena Fluens',
    'Por 20 s, o chão sob os pés dos inimigos a até 6 blocos do ponto mirado vira areia das almas, a cada passo que dão.',
    'Entre o firme e o líquido está a areia, e nela o tempo pesa.',
    'Sob os pés dos aliados, o chão vira gelo liso, e eles deslizam mais rápido.',
    16,
    24,
    (c) => {
      const bed = c.top;
      c.every(0.5, 40, () => {
        for (const e of c.inv ? c.folk(6, bed) : c.foes(6, bed).slice(0, 5)) {
          c.veil(up(cell(e.location), -1), c.inv ? 'packed_ice' : 'soul_sand', 5);
          if (!c.inv) c.fx(e, 'slowness', 1, 2);
        }
      });
    },
  ],
  [
    'DFK',
    'Pausa do Artesão',
    'Requies Fabri',
    'Por 6 min, trabalhe e pare: quem fica 12 s sem quebrar nem golpear ganha Pressa forte pelos 40 s seguintes.',
    'O arco sempre tenso se quebra: o descanso está no meio do trabalho.',
    'Hora extra: por 3 min, Pressa forte sem parar, e cada 20 s custam 1 de fome.',
    11,
    240,
    (c) => {
      if (c.inv) {
        return c.every(20, 9, () => {
          if (c.food < 2) return false;
          c.fx(c.me, 'haste', 21, 3);
          c.feed(-1);
          return true;
        });
      }
      let idle = 0;
      const work = (): void => {
        idle = 0;
      };
      c.when('mine', 360, work);
      c.when('strike', 360, work);
      c.every(1, 360, () => {
        idle += 1;
        if (idle !== 12) return;
        c.fx(c.me, 'haste', 40, 3);
        c.say('Descansado.');
      });
    },
  ],

  // ── DG·: duration by the End: what is reached at the term ─────────────────
  [
    'DGB',
    'Novena',
    'Novena',
    'Conjurada em nove dias seguidos. Cada dia dá 2 de vida por dia já rezado; no nono, Regeneração, Resistência e Força por 10 min. Faltar um dia recomeça.',
    'A oração perseverante chega ao fim que pediu.',
    'Tríduo: basta três dias seguidos, e o dom é para os aliados a até 10 blocos, por 3 min.',
    15,
    60,
    (c) => {
      const [day = -9, count = 0] = String(c.recall('dias') ?? '')
        .split(' ')
        .map(Number);
      if (c.day === day) return c.fail(`Hoje já foi rezada: dia ${count}.`);
      const goal = c.inv ? 3 : 9;
      const n = c.day === day + 1 && count < goal ? count + 1 : 1;
      c.store('dias', `${c.day} ${n}`);
      c.say(`Dia ${n} de ${goal}.`);
      if (n < goal) return c.heal(c.me, n * 2);
      for (const f of c.inv ? c.folk(10) : [c.me]) {
        for (const gift of ['regeneration', 'resistance', 'strength']) {
          c.fx(f, gift, c.inv ? 180 : 600);
        }
      }
    },
  ],
  [
    'DGC',
    'Rumo Traçado',
    'Cursus Directus',
    'Marca o ponto mirado como destino: por 40 s, cada passo que o aproxima dele dá Velocidade; o que o afasta, não.',
    'O anjo não vagueia: move-se para o fim.',
    'O ponto mirado é o perigo: a velocidade vem de cada passo que o afasta dele.',
    8,
    18,
    (c) => {
      const goal = c.top;
      let last = dist(c.at, goal);
      c.every(0.5, 80, () => {
        const now = dist(c.at, goal);
        const good = c.inv ? now > last + 0.3 : now < last - 0.3;
        last = now;
        if (good) c.fx(c.me, 'speed', 1.5, 4);
        return c.inv ? now < 48 : now > 2;
      });
    },
  ],
  [
    'DGD',
    'Eclipse',
    'Eclipsis',
    'Cega os inimigos a até 14 blocos por 8 s; quando a luz volta, ela os fere 8, e aos mortos-vivos o dobro.',
    'O eclipse assusta enquanto dura e se cumpre no fim, quando o sol reaparece.',
    'A sombra cobre os seus: por 8 s você e os aliados a até 8 blocos somem; no fim, a luz os cura 6.',
    18,
    30,
    (c) => {
      const under = c.inv ? c.folk(8) : c.foes(14);
      if (under.length === 0) return c.fail('O eclipse não cobre ninguém.');
      for (const e of under) c.fx(e, c.inv ? 'invisibility' : 'blindness', 8);
      c.after(8, () => {
        c.circle('star', c.at, 8);
        for (const e of under) {
          const n = c.now(e);
          if (c.inv) c.heal(n, 6);
          else c.hurt(n, n?.isUndead ? 16 : 8, 'fire');
        }
      });
    },
  ],
  [
    'DGE',
    'Bom Ladrão',
    'Bonus Latro',
    'Só vale na última hora: com 5 de vida ou menos, cura 14, limpa os males e aquieta os inimigos a até 6 blocos.',
    'No fim de tudo ainda houve tempo, e foi ouvido no mesmo dia.',
    'Vale para o aliado mais próximo que estiver abaixo de um quarto da vida.',
    14,
    90,
    (c) => {
      const who = c.inv
        ? c
            .folk(14)
            .slice(1)
            .find((f) => share(f) <= 0.25)
        : c.me;
      if (!who || (!c.inv && c.hp > 5)) return c.fail('Ainda não é a última hora.');
      c.heal(who, 14);
      c.cleanse(who);
      for (const e of c.foes(6, who.location)) {
        c.fx(e, 'weakness', 6, 5);
        c.fx(e, 'slowness', 6, 5);
      }
    },
  ],
  [
    'DGF',
    'Último Pensamento',
    'Ultima Cogitatio',
    'Por 90 s, cada inimigo que você derrota revela, ao morrer, onde estão os outros da sua espécie a até 32 blocos.',
    'No fim, a imaginação volta aos seus.',
    'Revela onde está o baú mais próximo a até 10 blocos do lugar em que ele caiu.',
    11,
    60,
    (c) =>
      c.when('kill', 90, (ev) => {
        const seen = c.inv
          ? c.find('chest', 10, ev.at, 1)
          : c
              .foes(32)
              .filter((e) => e.typeId === ev.e?.typeId && e.id !== ev.e.id)
              .slice(0, 4)
              .map((e) => e.location);
        if (seen.length === 0) return;
        c.say(`${seen.length} à vista.`);
        c.every(1, 6, () => {
          for (const p of seen) c.beam('soul', ev.at, p);
        });
      }),
  ],
  [
    'DGG',
    'Argos à Espera',
    'Argus Exspectans',
    'O animal domado mais próximo fica aqui, guardado, por até 10 min. Se você se afastar 25 blocos e voltar, ele e você se curam por inteiro.',
    'Argos esperou vinte anos por Ulisses, e o reconheceu antes de todos.',
    'O animal não espera: sempre que ficar a mais de 20 blocos de você, aparece ao seu lado.',
    11,
    90,
    (c) => {
      const pet = c.folk(6).find((f) => f.isTamed);
      if (!pet) return c.fail('Falta um companheiro domado a 6 blocos.');
      const home = pet.location;
      let far = false;
      c.every(c.inv ? 3 : 1, c.inv ? 200 : 600, () => {
        const n = c.now(pet);
        if (c.inv) {
          if (n && dist(n.location, c.at) > 20) c.move(n, c.ground(c.ahead(-2), 3));
          return true;
        }
        if (n && dist(n.location, home) > 2) c.move(n, home);
        c.fx(n, 'resistance', 2, 4);
        const away = dist(c.at, home);
        if (away > 25) far = true;
        if (!far || away > 5) return true;
        c.heal(pet, 40);
        c.heal(c.me, 40);
        c.circle('heart', home, 1.5);
        return false;
      });
    },
  ],
  [
    'DGH',
    'Colher na Hora',
    'Suo Tempore Metere',
    'Por 8 min, toda planta a até 6 blocos daqui que ficar madura é colhida e replantada na mesma hora, sem você por perto.',
    'Cada fruto tem seu fim, e a boa colheita não chega antes nem depois.',
    'Só avisa: por 8 min, diz quando a horta estiver toda madura.',
    16,
    200,
    (c) => {
      const field = c.at;
      const crops = (): Vec[] => c.find('crop', 6, field, 60);
      if (crops().length === 0) return c.fail('Não há horta aqui.');
      c.every(10, 48, () => {
        const all = crops();
        if (!c.inv) {
          for (const p of all) c.reap(p);
          return true;
        }
        if (!all.every((p) => c.ripe(p))) return true;
        c.say('A horta está madura.');
        c.sound('random.levelup', 1.2);
        return false;
      });
    },
  ],
  [
    'DGI',
    'O Tempo sobre a Pedra',
    'Tempus super Lapidem',
    'Envelhece a construção a até 4 blocos do ponto mirado: tijolos racham e criam musgo, pedregulho fica musgoso.',
    'Toda pedra lavrada vai para o seu fim, que é a ruína, e a ruína tem beleza.',
    'Rejuvenesce: tira o musgo e fecha as rachaduras.',
    9,
    5,
    (c) => {
      const age: readonly (readonly [string, string])[] = [
        ['stone_bricks', 'mossy_stone_bricks'],
        ['cobblestone', 'mossy_cobblestone'],
        ['deepslate_bricks', 'cracked_deepslate_bricks'],
        ['deepslate_tiles', 'cracked_deepslate_tiles'],
      ];
      const table = c.inv
        ? [
            ...age.map(([a, b]) => [b, a] as const),
            ['cracked_stone_bricks', 'stone_bricks'] as const,
          ]
        : age;
      const works = c.find(
        table.map(([a]) => `minecraft:${a}`),
        4,
        c.spot,
        48,
      );
      if (works.length === 0) return c.fail('Não há obra de pedra ali.');
      works.forEach((p, i) => {
        const kind = bare(c.type(p));
        const to = table.find(([a]) => a === kind)?.[1];
        if (!to || (!c.inv && i % 3 === 2)) return;
        c.turn(p, !c.inv && kind === 'stone_bricks' && i % 2 === 0 ? 'cracked_stone_bricks' : to);
      });
    },
  ],
  [
    'DGK',
    'Eixo Transversal da Ordem (DGK)',
    'Triangulum Transversum DGK',
    'Por 60 s, vale a ordem dos atos: agachar, depois pular, depois golpear, em até 4 s. O golpe em ordem fere o triplo e alcança 3 blocos em volta.',
    'Duração, fim e o mínimo: cada ato no seu lugar, e o último colhe os primeiros.',
    'A ordem inversa: golpear, pular, agachar, em até 4 s, cura 8 e tira um mal.',
    20,
    45,
    (c) => {
      const order = c.inv
        ? (['strike', 'jump', 'sneak'] as const)
        : (['sneak', 'jump', 'strike'] as const);
      let step = 0;
      let since = 0;
      order.forEach((deed, i) => {
        c.when(deed, 60, (ev) => {
          const late = Math.abs(c.clock - since) > 80;
          if (i === 0) {
            step = 1;
            since = c.clock;
            return;
          }
          if (step !== i || late) {
            step = 0;
            return;
          }
          step += 1;
          if (step < 3) return;
          step = 0;
          c.circle('star', c.at, 2);
          if (c.inv) {
            c.heal(c.me, 8);
            const ill = c.effects(c.me).find((x) => HARMFUL.test(x.id));
            if (ill) c.unfx(c.me, ill.id);
            return;
          }
          ev.n *= 3;
          for (const e of c.foes(3, ev.at)) if (e.id !== ev.e?.id) c.hurt(e, ev.n / 2);
        });
      });
    },
  ],

  // ── DH·: duration by the Greater: what grows with time ────────────────────
  [
    'DHB',
    'Talentos Rendidos',
    'Talenta Reddita',
    'Você entrega 20 de experiência; em 4 min, se tiver trabalhado (quebrado 30 blocos ou vencido 5 inimigos), recebe 50.',
    'O senhor voltou depois de muito tempo e pediu contas do que confiou.',
    'O talento enterrado: guarda 30 de experiência em lugar seguro, sem render; conjurar de novo devolve os 30.',
    8,
    240,
    (c) => {
      if (c.inv) {
        if (Number(c.recall('cova') ?? 0) > 0) {
          c.store('cova', null);
          return c.xp(30);
        }
        if (c.level < 4) return c.fail('Falta experiência para enterrar.');
        c.xp(-30);
        c.store('cova', 30);
        return c.say('Enterrado: 30.');
      }
      if (c.level < 3) return c.fail('Falta experiência para confiar.');
      c.xp(-20);
      let work = 0;
      c.when('mine', 240, () => {
        work += 1;
      });
      c.when('kill', 240, () => {
        work += 6;
      });
      c.after(239, () => {
        if (work >= 30) c.xp(50);
        c.say(work >= 30 ? 'Servo bom e fiel.' : 'O talento não rendeu.');
      });
    },
  ],
  [
    'DHC',
    'Peso da Altura',
    'Pondus Altitudinis',
    'Por 60 s, cada segundo que você passa no ar soma 3 ao próximo golpe, até 18, e a queda não fere.',
    'Quanto mais tempo no alto, com mais força se desce.',
    'Cada segundo no ar vira 2 de cura ao tocar o chão, até 12.',
    15,
    50,
    (c) => {
      let air = 0;
      c.every(0.5, 120, () => {
        if (c.me.onGround === false) air = Math.min(12, air + 1);
        else if (c.inv && air > 1) {
          c.heal(c.me, air);
          air = 0;
        }
      });
      c.when('hurt', 60, (ev) => ev.kind === 'fall' && ev.stop());
      if (!c.inv)
        c.when('strike', 60, (ev) => {
          ev.n += air * 1.5;
          air = 0;
        });
    },
  ],
  [
    'DHD',
    'Idade do Mundo',
    'Aetas Mundi',
    'Dá Absorção por 2 min conforme a idade deste mundo: um grau a cada 10 dias vividos nele, até oito.',
    'Os céus contam os dias, e o que é antigo cresce em peso.',
    'A juventude do mundo: nos primeiros 20 dias, Velocidade e Pressa por 2 min; depois, nada.',
    13,
    120,
    (c) => {
      if (c.inv) {
        if (c.day > 20) return c.fail('O mundo já não é jovem.');
        c.fx(c.me, 'speed', 120, 2);
        return c.fx(c.me, 'haste', 120, 2);
      }
      c.fx(c.me, 'absorption', 120, Math.max(1, Math.min(8, Math.floor(c.day / 10))));
      c.say(`Dia ${c.day}.`);
    },
  ],
  [
    'DHE',
    'Fermento na Massa',
    'Fermentum',
    'Por 60 s, a cada 6 s, dois trigos da sua mochila crescem em um pão.',
    'Um pouco de fermento leveda a massa toda, contanto que se espere.',
    'Curtume: a cada 6 s, três carnes podres viram um couro.',
    9,
    45,
    (c) => {
      const [from, n, to] = c.inv
        ? (['rotten_flesh', 3, 'leather'] as const)
        : (['wheat', 2, 'bread'] as const);
      if (c.count(`minecraft:${from}`) < n)
        return c.fail(c.inv ? 'Falta carne podre.' : 'Falta trigo.');
      c.every(6, 10, () => {
        if (!c.take(from, n)) return false;
        c.give(to);
        return true;
      });
    },
  ],
  [
    'DHF',
    'Saudade',
    'Desiderium Patriae',
    'Quanto mais longe da sua âncora (o lugar gravado), mais Regeneração: um grau a cada 150 blocos, até três, por 20 s.',
    'A lembrança cresce com a distância, e sustenta.',
    'A alegria de voltar: a menos de 40 blocos da âncora, Velocidade, Pressa e 8 de vida.',
    13,
    40,
    (c) => {
      const home = c.anchor;
      if (!home) return c.fail('Você ainda não gravou um lugar.');
      const away = home.dim === c.dim ? dist(home, c.at) : 450;
      if (c.inv) {
        if (away > 40) return c.fail(`Faltam ${Math.round(away)} blocos para casa.`);
        c.fx(c.me, 'speed', 40, 2);
        c.fx(c.me, 'haste', 40, 2);
        return c.heal(c.me, 8);
      }
      const grade = Math.min(3, Math.floor(away / 150));
      if (grade === 0) return c.fail('Perto demais para a saudade.');
      c.fx(c.me, 'regeneration', 20, grade);
    },
  ],
  [
    'DHG',
    'Paciência do Caçador',
    'Patientia Venatoris',
    'Por 60 s, cada segundo que você mantém um inimigo na mira sem atirar soma 3 à próxima flecha contra ele, até 24.',
    'O sentido se aguça quanto mais tempo se detém num só objeto.',
    'Manter um animal na mira o amansa: a cada segundo ele cura 1; aos 10 s, vem até você.',
    13,
    45,
    (c) => {
      let prey = '';
      let gaze = 0;
      c.every(1, 60, () => {
        const e = c.sight(32);
        if (!e || e.isHostile === c.inv) return;
        gaze = e.id === prey ? gaze + 1 : 1;
        prey = e.id;
        if (!c.inv) return;
        c.heal(e, 1);
        if (gaze === 10) c.pull(e, c.at, 1.4);
      });
      if (!c.inv)
        c.when('shot', 60, (ev) => {
          if (ev.e?.id !== prey) return;
          c.hurt(ev.e, Math.min(24, gaze * 3));
          gaze = 0;
        });
    },
  ],
  [
    'DHH',
    'Árvore do Avô',
    'Arbor Avi',
    'Mire uma árvore e entregue-lhe o dia de hoje. Voltando a ela noutro dia, ela dá uma maçã por dia passado, até vinte, e recomeça.',
    'Planta-se a árvore para quem virá depois: ela cresce enquanto a vida passa.',
    'Dá sombra em vez de fruto: 1 de vida por dia passado, a todos os que estiverem a até 6 blocos.',
    10,
    20,
    (c) => {
      const trunk = c.is(c.spot, 'log') ? c.spot : c.find('log', 3, c.spot, 1)[0];
      if (!trunk) return c.fail('Mire uma árvore.');
      const [x = 0, z = 0, day = -1] = String(c.recall('tronco') ?? '0 0 -1')
        .split(' ')
        .map(Number);
      const same = day >= 0 && Math.hypot(x - trunk.x, z - trunk.z) <= 4;
      const gone = same ? Math.min(20, c.day - day) : 0;
      if (same && gone <= 0) return c.fail('Ainda é o mesmo dia. Volte amanhã.');
      c.store('tronco', `${trunk.x} ${trunk.z} ${c.day}`);
      if (!same) return c.say('A árvore guardou o dia de hoje.');
      if (c.inv) for (const f of c.folk(6)) c.heal(f, gone);
      else c.item('apple', plus(trunk, 1, 1, 0), gone);
      c.say(`${gone} dia(s) passados.`);
    },
  ],
  [
    'DHI',
    'Água Mole em Pedra Dura',
    'Gutta Cavat Lapidem',
    'Havendo água a até 6 blocos, ela cava a pedra mirada: a cada 2 s caem as pedras mais próximas, num buraco que vai crescendo, por 24 s.',
    'A gota fura a pedra não pela força, mas por cair muitas vezes.',
    'A água é que endurece: a cada 2 s, dois blocos de água a até 6 viram pedra.',
    14,
    26,
    (c) => {
      if (c.find('water', 6, c.spot, 1).length === 0) return c.fail('Falta água por perto.');
      if (!c.inv && !c.is(c.spot, 'stone')) return c.fail('Mire a pedra.');
      const heart = c.spot;
      c.every(2, 12, (beat) => {
        if (c.inv) {
          const wet = c.find('water', 6, heart, 2);
          for (const p of wet) c.turn(p, 'cobblestone');
          return wet.length > 0;
        }
        for (const p of c.find('stone', 4, heart, 2 + Math.floor(beat / 3))) c.dig(p);
        c.spark('drop', heart);
        return true;
      });
    },
  ],
  [
    'DHK',
    'Relógio da Vida',
    'Horologium Vitae',
    'Um relógio de quatro horas bate por 60 s, uma a cada 3 s: vida, saciedade, mana, conserto, e de novo, cada volta um pouco mais.',
    'A roda do tempo, bem ajustada, dá a cada hora o seu bem.',
    'O relógio anda ao contrário no inimigo mirado: a cada batida perde vida, passo, força, vista.',
    24,
    60,
    (c) => {
      const e = c.foe();
      if (c.inv && !e) return c.fail('Mire de quem é o relógio.');
      c.every(3, 20, (beat) => {
        const hour = beat % 4;
        const round = 1 + Math.floor(beat / 4);
        if (c.inv) {
          const n = c.now(e);
          if (hour === 0) c.hurt(n, 2 + round);
          else c.fx(n, ['slowness', 'weakness', 'blindness'][hour - 1] ?? 'slowness', 3, round);
          return n !== null;
        }
        if (hour === 0) c.heal(c.me, round);
        else if (hour === 1) c.feed(round);
        else if (hour === 2) c.addMana(round);
        else c.repair(round * 2, 'all');
        return true;
      });
    },
  ],

  // ── DI·: duration by Equality: as much here as there ──────────────────────
  [
    'DIB',
    'Medida por Medida',
    'Mensura pro Mensura',
    'Ajoelhe-se (agachado) por até 15 s: ao se levantar, recebe Regeneração por tempo igual ao dobro do que ficou.',
    'Com a medida com que medirdes sereis medidos: tanto de oração, tanto de graça.',
    'Ao se levantar, recebe Resistência forte por tempo igual ao que ficou.',
    9,
    30,
    (c) => {
      let knelt = 0;
      c.every(1, 40, () => {
        if (c.sneak) {
          knelt = Math.min(15, knelt + 1);
          return true;
        }
        if (knelt === 0) return true;
        c.fx(c.me, c.inv ? 'resistance' : 'regeneration', c.inv ? knelt : knelt * 2, c.inv ? 3 : 2);
        return false;
      });
    },
  ],
  [
    'DIC',
    'Troca da Guarda',
    'Vices Custodum',
    'Por 40 s, você e o aliado mais próximo se revezam a cada 5 s: um tem Força, o outro Resistência, e trocam.',
    'As sentinelas se rendem em turnos iguais, e a guarda nunca dorme.',
    'O que se troca é o posto: a cada 5 s vocês dois mudam de lugar um com o outro.',
    14,
    38,
    (c) => {
      const f = c.folk(12)[1];
      if (!f) return c.fail('Falta com quem revezar.');
      c.every(5, 8, (beat) => {
        const n = c.now(f);
        if (!n) return false;
        if (c.inv) {
          const here = c.at;
          if (c.move(n, here)) c.move(c.me, n.location);
          return true;
        }
        const [strong, firm] = beat % 2 === 0 ? [c.me, n] : [n, c.me];
        c.fx(strong, 'strength', 5, 2);
        c.fx(firm, 'resistance', 5, 2);
        return true;
      });
    },
  ],
  [
    'DID',
    'Primeiro a Luz, Depois o Trovão',
    'Prius Fulgur, Deinde Tonitrus',
    'Um clarão no ponto mirado cega por 3 s quem está a 5 blocos dele; o trovão chega depois, 1 s a cada 4 blocos de distância, e fere 12.',
    'O raio e o trovão são um só: o tempo entre eles é igual à distância.',
    'O trovão vem antes e empurra para longe; o raio cai depois, onde todos já não estão, e só acende o lugar.',
    18,
    15,
    (c) => {
      const mark = c.top;
      const wait = Math.max(1, dist(c.at, mark) / 4);
      c.beam('star', up(mark, 10), mark);
      for (const e of c.foes(5, mark)) {
        if (c.inv) c.push(e, mark, 1.8, 0.4);
        else c.fx(e, 'blindness', 3);
      }
      c.after(wait, () => {
        if (c.inv) return void c.temp(mark, 'light_block_15', 60);
        c.sound('ambient.weather.thunder', 1);
        for (const e of c.foes(5, mark)) c.hurt(e, 12, 'lightning');
      });
    },
  ],
  [
    'DIE',
    'A Obra Continua Sozinha',
    'Opus per Se Pergit',
    'Quebre um bloco: por 20 s, enquanto você ficar parado, os blocos iguais seguintes em linha reta vão caindo, um por segundo.',
    'O gesto bem começado se repete igual, e o homem descansa olhando.',
    'A linha segue para cima, em poço, e não para a frente.',
    13,
    20,
    (c) => {
      c.when(
        'mine',
        20,
        (ev) => {
          const { x, z } = c.look;
          const step = c.inv
            ? { x: 0, y: 1, z: 0 }
            : Math.abs(x) > Math.abs(z)
              ? { x: Math.sign(x), y: 0, z: 0 }
              : { x: 0, y: 0, z: Math.sign(z) || 1 };
          const here = c.at;
          c.every(1, 18, (beat) => {
            const n = beat + 1;
            const p = plus(ev.at, step.x * n, step.y * n, step.z * n);
            if (dist(c.at, here) > 1.5 || c.type(p) !== ev.type || !c.dig(p)) return false;
            c.wear(1);
            return true;
          });
        },
        1,
      );
    },
  ],
  [
    'DIF',
    'Esconde-Esconde',
    'Ludus Latendi',
    'Você fecha os olhos e conta até oito; os inimigos também não veem. Depois, por 25 s, todos os que estão a até 32 blocos ficam à mostra.',
    'O jogo tem regra igual para os dois lados: contar, e só então procurar.',
    'Eles é que contam: por 8 s você vê e some da vista; depois, por 25 s, quem estiver a 6 blocos o acha.',
    9,
    35,
    (c) => {
      for (const e of c.foes(16)) c.fx(e, 'blindness', 8);
      c.fx(c.me, c.inv ? 'invisibility' : 'blindness', 8);
      c.after(8, () => {
        c.say('Lá vou eu!');
        c.every(2, 12, () => {
          for (const e of c.foes(c.inv ? 6 : 32).slice(0, 8)) {
            if (c.inv) c.provoke(e, c.me);
            else c.beam('note', c.at, mid(c.at, e.location, 0.6));
          }
        });
      });
    },
  ],
  [
    'DIG',
    'Bocejo',
    'Oscitatio',
    'O inimigo mirado boceja e fica quase parado por 4 s; o bocejo passa ao mais próximo dele, e assim por diante, sete vezes, podendo voltar.',
    'O que um sente, o outro sente igual: o sono pega.',
    'O susto é que pega: cada um salta para longe do anterior.',
    13,
    18,
    (c) => {
      let e = c.foe();
      if (!e) return c.fail('Falta quem comece a bocejar.');
      c.every(1.5, 7, () => {
        const n = c.now(e);
        if (!n) return false;
        if (c.inv) c.fling(n, c.look, 0.4, 0.7);
        else c.fx(n, 'slowness', 4, 6);
        const next = c.foes(7, n.location).find((f) => f.id !== n.id) ?? null;
        if (c.inv && next) c.push(next, n.location, 0.6);
        c.beam('note', n.location, next?.location);
        e = next;
        return next !== null;
      });
    },
  ],
  [
    'DIH',
    'Arrancou, Replantou',
    'Evulsum, Replantatum',
    'Por 3 min, toda plantação madura que você colher com a mão se replanta sozinha no mesmo lugar.',
    'A semente repõe exatamente o que o fruto tirou.',
    'Por 3 min, cada muda ou semente que você plantar faz nascer outra igual no bloco livre ao lado.',
    11,
    90,
    (c) => {
      if (c.inv) {
        return c.when('place', 180, (ev) => {
          if (!/sapling|wheat|carrots|potatoes|beetroot/.test(ev.type)) return;
          const base = c.type(up(ev.at, -1));
          const spot = SIDES.map((s) => plus(ev.at, s.x, 0, s.z)).find(
            (p) => c.free(p) && c.type(up(p, -1)) === base,
          );
          if (spot) c.turn(spot, bare(ev.type));
        });
      }
      c.when('mine', 180, (ev) => {
        const kind = bare(ev.type);
        if (!['wheat', 'carrots', 'potatoes', 'beetroot', 'nether_wart'].includes(kind)) return;
        c.after(0.5, () => c.free(ev.at) && c.turn(ev.at, kind));
      });
    },
  ],
  [
    'DII',
    'Bloco Inesgotável',
    'Lapis Inexhaustus',
    'Por 90 s, o bloco mirado (pedra, terra, areia ou madeira) volta ao lugar 1 s depois de cada vez que você o quebra.',
    'Igual a si mesmo no tempo: tira-se dele, e ele está lá.',
    'Outro toma o lugar: ao quebrá-lo, o bloco igual mais próximo, a até 6, vem ocupar o vazio.',
    16,
    70,
    (c) => {
      const spot = c.spot;
      const kind = c.type(spot);
      const plain = (['stone', 'soil', 'sand', 'log'] as const).some((g) => c.is(spot, g));
      if (!plain) return c.fail('Mire pedra, terra, areia ou madeira.');
      c.circle('star', c.top, 1);
      c.when('mine', 90, (ev) => {
        if (!sameCell(ev.at, spot)) return;
        c.after(1, () => {
          if (!c.free(spot)) return;
          const twin = c.inv ? c.find([kind], 6, spot, 1)[0] : undefined;
          if (c.inv && !(twin && c.wipe(twin))) return;
          c.turn(spot, bare(kind));
        });
      });
    },
  ],
  [
    'DIK',
    'Ferramenta Emprestada',
    'Commodatum',
    'Empresta-lhe uma picareta de diamante por 90 s. Findo o prazo, ela volta ao dono; se não estiver com você, custa 40 de experiência.',
    'Empréstimo é tempo e medida: o que se recebe, devolve-se igual.',
    'Você é que empresta: entrega 4 barras de ferro e, em 3 min, recebe 6.',
    18,
    240,
    (c) => {
      if (c.inv) {
        if (!c.take('iron_ingot', 4)) return c.fail('Faltam 4 barras de ferro.');
        c.say('Emprestado: 4 barras.');
        return c.last(() => c.give('iron_ingot', 6)) ?? c.after(180, () => undefined);
      }
      c.give('diamond_pickaxe');
      c.after(90, () => undefined);
      c.last(() => {
        if (!c.take('diamond_pickaxe')) c.xp(-40);
        c.say('O prazo acabou.');
      });
    },
  ],

  // ── DK·: duration by the Least: the instant ───────────────────────────────
  [
    'DKB',
    'Jaculatória',
    'Oratio Iaculatoria',
    'Uma oração de um instante: cura 2 e quase não custa nem espera. A décima dentro de 60 s dá Absorção.',
    'A oração mais breve sobe mais depressa.',
    'Pelo outro: cura 2 do aliado mais ferido a até 12 blocos.',
    3,
    1,
    (c) => {
      const said = Number(c.prior?.said ?? 0) + 1;
      c.bag.said = said;
      c.after(60, () => undefined);
      const others = c.folk(12).slice(1);
      if (c.inv && others.length === 0) return c.fail('Não há por quem rezar.');
      c.heal(c.inv ? others.reduce((a, b) => (share(b) < share(a) ? b : a)) : c.me, 2);
      if (said % 10 === 0) c.fx(c.me, 'absorption', 60, 2);
    },
  ],
  [
    'DKC',
    'Num Piscar de Olhos',
    'In Ictu Oculi',
    'Por 12 s, cada gesto (golpe no ar) põe você 5 blocos adiante, num instante; seis vezes.',
    'O anjo não atravessa o meio: está aqui e, no mesmo piscar, ali.',
    'Cada gesto põe você 5 blocos atrás.',
    15,
    18,
    (c) =>
      c.when(
        'swing',
        12,
        () => {
          const way = c.inv ? -1 : 1;
          const goal = [5, 4, 3, 2]
            .map((d) => c.ahead(d * way, 0.1))
            .find((p) => c.free(p) && c.free(up(p)));
          if (goal) c.move(c.me, goal);
        },
        6,
      ),
  ],
  [
    'DKD',
    'Vela que se Consome',
    'Candela Consumens',
    'Acende no ponto mirado uma vela que dura 60 s e vai minguando: nenhum inimigo fica na luz dela, que começa em 9 blocos e acaba em 2.',
    'A luz pequena luta contra a noite pelo tempo que tem.',
    'A vela cresce: começa em 2 blocos e chega a 9, e quem de vocês estiver na luz cura 1 a cada 4 s.',
    14,
    50,
    (c) => {
      const wick = c.top;
      if (!c.temp(wick, 'light_block_15', 60)) return c.fail('Falta espaço para a vela.');
      c.every(1, 60, (beat) => {
        const r = 2 + 7 * (c.inv ? beat / 60 : 1 - beat / 60);
        if (beat % 4 === 0) c.circle('flame', wick, r);
        if (!c.inv) for (const e of c.foes(r, wick)) c.push(e, wick, 0.7, 0.15);
        else if (beat % 4 === 0) {
          for (const f of c.folk(r, wick)) if (dist(f.location, wick) <= r) c.heal(f, 1);
        }
      });
    },
  ],
  [
    'DKE',
    'Cochilo',
    'Somnus Brevis',
    'Agache-se e fique quieto por 5 s, de olhos fechados: recupera 8 de vida, 25 de mana e 2 de fome. Um golpe o acorda sem nada.',
    'Ao homem basta às vezes um instante de sono para um dia de trabalho.',
    'Vigília: por 3 min o sono não pesa, com Visão Noturna e Pressa, e no fim 4 de fome.',
    5,
    60,
    (c) => {
      if (c.inv) {
        c.fx(c.me, 'night_vision', 180);
        c.fx(c.me, 'haste', 180);
        return c.after(180, () => c.feed(-4));
      }
      const bed = c.at;
      c.fx(c.me, 'blindness', 5);
      c.when('hurt', 5, () => {
        c.say('Acordado antes da hora.');
        c.end();
      });
      c.every(1, 5, (beat) => {
        if (beat > 0 && (!c.sneak || dist(c.at, bed) > 0.5)) return false;
        if (beat < 4) return true;
        c.heal(c.me, 8);
        c.addMana(25);
        c.feed(2);
        return false;
      });
    },
  ],
  [
    'DKF',
    'Segundo Suspenso',
    'Momentum Suspensum',
    'Por 40 s, a cada inimigo que você derrota, os outros a até 10 blocos ficam suspensos por 2 s.',
    'Num instante a imaginação para e mede o próximo passo.',
    'A cada ferida que você sofre, todos os inimigos a até 6 blocos ficam suspensos por 1 s.',
    15,
    38,
    (c) =>
      c.when(c.inv ? 'hurt' : 'kill', 40, () => {
        for (const e of c.foes(c.inv ? 6 : 10)) {
          c.halt(e);
          c.fx(e, 'slowness', c.inv ? 1 : 2, 10);
          c.fx(e, 'weakness', c.inv ? 1 : 2, 10);
        }
      }),
  ],
  [
    'DKG',
    'Carrapato',
    'Ricinus',
    'Um carrapato se prende ao inimigo mirado e tira 1 por segundo, por 40 s; se ele morrer, salta ao mais próximo, a até 8 blocos.',
    'A dor mínima, repetida, derruba o boi.',
    'O carrapato leva a você o que tira: cura meio ponto por picada, e a picada é a cada 2 s.',
    13,
    30,
    (c) => {
      let host = c.foe();
      if (!host) return c.fail('Falta em quem prender.');
      let last = host.location;
      c.every(c.inv ? 2 : 1, c.inv ? 20 : 40, () => {
        const n = c.now(host) ?? c.foes(8, last)[0] ?? null;
        if (!n) return false;
        host = n;
        last = n.location;
        c.hurt(n, 1);
        if (c.inv) c.heal(c.me, 0.5);
        return true;
      });
    },
  ],
  [
    'DKH',
    'Flor de Um Dia',
    'Flos Unius Diei',
    'Nasce no ponto mirado uma flor que vive 60 s e cura 1 a cada 2 s de quem estiver a 5 blocos. Se um inimigo chegar a 2 blocos dela, a pisa.',
    'A erva do campo, que hoje existe e amanhã seca: por isso mesmo se guarda.',
    'Flor venenosa: definha os inimigos a 5 blocos, e murcha se um de vocês a pisar.',
    13,
    40,
    (c) => {
      const bed = c.top;
      if (!c.temp(bed, 'fern', 60)) return c.fail('A flor não pega ali.');
      c.every(2, 30, () => {
        const near = c.inv
          ? c.folk(2, bed).filter((f) => dist(f.location, bed) < 2)
          : c.foes(2, bed);
        if (near.length > 0) {
          c.wipe(bed);
          c.say('A flor foi pisada.');
          return false;
        }
        c.circle('leaf', bed, 1);
        if (c.inv) for (const e of c.foes(5, bed)) c.fx(e, 'poison', 4);
        else for (const f of c.folk(5, bed)) if (dist(f.location, bed) <= 5) c.heal(f, 1);
        return true;
      });
    },
  ],
  [
    'DKI',
    'Pavio',
    'Stuppa',
    'Um pavio de fogo corre de você ao ponto mirado, 4 blocos por segundo, queimando quem cruzar, e estoura no fim: 12 a até 3 blocos, sem quebrar nada.',
    'A menor faísca, dado o tempo, chega ao barril.',
    'O pavio vai deixando tochas suas pelo caminho, uma a cada 5 blocos, e não estoura.',
    16,
    12,
    (c) => {
      const from = c.at;
      const goal = c.top;
      const length = Math.max(2, dist(from, goal));
      const beats = Math.ceil(length / 2);
      let lit = 0;
      c.every(0.5, beats + 1, (beat) => {
        const p = mid(from, goal, Math.min(1, (beat + 1) / beats));
        c.spark('flame', p);
        if (c.inv) {
          const g = c.ground(p, 3);
          if ((beat * 2) / 5 >= lit && g && c.take('torch') && c.turn(g, 'torch')) lit += 1;
          return true;
        }
        for (const e of c.foes(1.6, p)) c.burn(e, 3);
        if (beat < beats) return true;
        c.sound('random.explode', 1.2);
        c.circle('smoke', goal, 3);
        for (const e of c.foes(3, goal)) {
          c.hurt(e, 12, 'fire');
          c.push(e, goal, 1);
        }
        return false;
      });
    },
  ],
  [
    'DKK',
    'Uma Só Vez',
    'Semel Tantum',
    'O próximo minério que você quebrar, em 60 s, rende três vezes. Só um.',
    'O menor número é um; o que se faz uma vez só, faz-se inteiro.',
    'Uma vez na vida: conserta por inteiro tudo o que você segura e veste, enche vida, fome e mana e dá 100 de experiência. Neste mundo, nunca mais.',
    17,
    45,
    (c) => {
      if (c.inv) {
        if (c.recall('vida') !== null) return c.fail('Era uma vez só, e já foi.');
        c.store('vida', c.day);
        c.repair(5000, 'all');
        c.heal(c.me, 200);
        c.feed(20);
        c.addMana(100);
        return c.xp(100);
      }
      let used = false;
      c.when('mine', 60, (ev) => {
        const gift = yieldOf(ev.type);
        if (used || !gift) return;
        used = true;
        c.item(gift, ev.at, 2);
        c.end();
      });
    },
  ],
];
