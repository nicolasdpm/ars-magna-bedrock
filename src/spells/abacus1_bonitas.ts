import {
  type Being,
  bare,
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

/**
 * Abacus 1, Bonitas (B··): to do good.
 * Middle letter: by which logic. Last letter: to whom or with what.
 */
export const ABACUS_1: readonly SpellScript[] = [
  // ── BB·: good by Difference: telling one thing from another ────────────────
  [
    'BBB',
    'Bondade Infinita',
    'Bonitas Infinita',
    'Traça um santuário de 6 blocos por 15 s: os inimigos são postos para fora, ninguém fere você lá dentro e você também não fere ninguém.',
    'O lugar santo se distingue do comum: quem está nele deixa a guerra do lado de fora.',
    'Você guarda a porta: os aliados dentro do círculo ficam protegidos e você, enquanto estiver fora dele, ganha Força.',
    26,
    50,
    (c) => {
      const altar = c.at;
      const inside = (): boolean => dist(c.at, altar) <= 6;
      c.zone(altar, 6, 15, {
        stay: () => {
          for (const e of c.foes(6, altar)) c.push(e, altar, 1.1);
          if (!c.inv) return;
          for (const f of c.folk(6, altar).slice(1)) c.fx(f, 'resistance', 2, 4);
          if (!inside()) c.fx(c.me, 'strength', 2, 2);
        },
      });
      if (c.inv) return;
      c.when('hurt', 15, (ev) => inside() && ev.stop());
      c.when('strike', 15, (ev) => inside() && ev.stop());
    },
  ],
  [
    'BBC',
    'Discernir os Espíritos',
    'Discretio Spirituum',
    'Separa os inimigos a até 9 blocos: os mortos-vivos ardem por 5 s, os vivos são apenas afastados.',
    'Ao anjo cabe discernir: a mesma luz que queima a corrupção só adverte quem ainda vive.',
    'Os vivos perdem a força por 8 s, os mortos-vivos são imobilizados, à espera do repouso.',
    17,
    16,
    (c) => {
      for (const e of c.foes(9)) {
        if (c.inv) c.fx(e, e.isUndead ? 'slowness' : 'weakness', 8, e.isUndead ? 7 : 2);
        else if (e.isUndead) c.burn(e, 5);
        else c.push(e, c.at, 1.2);
      }
    },
  ],
  [
    'BBD',
    'Sol sobre Justos e Injustos',
    'Sol super Bonos et Malos',
    'Por 24 s, quem de vocês está a céu aberto (10 blocos) se cura aos poucos; quem está sob teto ganha Resistência.',
    'O céu dá a cada um conforme o lugar em que está, e a ninguém deixa sem nada.',
    'Inverte os abrigos: sob teto cura, a céu aberto protege.',
    15,
    30,
    (c) =>
      c.every(3, 8, () => {
        for (const f of c.folk(10)) {
          const open = c.skylight(up(f.location)) >= 14;
          if (open !== c.inv) c.heal(f, 1.5);
          else c.fx(f, 'resistance', 4);
        }
      }),
  ],
  [
    'BBE',
    'Fome por Ferida',
    'Fames pro Vulnere',
    'Gasta sua saciedade para fechar feridas: até 6 de fome viram o dobro em vida.',
    'No homem, fome e ferida são faltas diferentes; uma pode socorrer a outra.',
    'Gasta até 8 de vida para saciar a fome.',
    8,
    12,
    (c) => {
      if (c.inv) {
        const paid = c.bleed(Math.min(8, 20 - c.food));
        return paid > 0 ? c.feed(paid) : c.fail('Não há fome a saciar.');
      }
      const lack = Math.ceil((c.maxHp - c.hp) / 2);
      const give = Math.min(6, c.food - 1, lack);
      if (give <= 0) return c.fail('Falta ferida ou falta o que gastar.');
      c.feed(-give);
      c.heal(c.me, give * 2);
    },
  ],
  [
    'BBF',
    'Vigia da Mente',
    'Custos Phantasiae',
    'Limpa cegueira, escuridão e náusea e, por 60 s, não deixa que voltem.',
    'Distingue a imagem falsa da verdadeira e barra a falsa na entrada.',
    'Vigia o corpo em vez da mente: barra veneno, definhamento e fome.',
    15,
    50,
    (c) => {
      const banned = c.inv ? /poison|wither|hunger/ : /blindness|darkness|nausea/;
      for (const f of c.effects(c.me)) if (banned.test(f.id)) c.unfx(c.me, f.id);
      c.when('effect', 60, (ev) => banned.test(ev.type) && ev.stop());
    },
  ],
  [
    'BBG',
    'Cada Rebanho no seu Pasto',
    'Greges Secreti',
    'Separa os animais a até 12 blocos por espécie: cada uma é tocada para um lado, por 6 s.',
    'O bom pastor conhece os seus e não os confunde.',
    'Reúne todas as espécies num só rebanho à sua frente.',
    10,
    16,
    (c) => {
      const herd = c.beasts(12);
      if (herd.length === 0) return c.fail('Não há rebanho por perto.');
      const kinds = [...new Set(herd.map((e) => e.typeId))];
      const corners = ring(c.at, 8, Math.max(2, kinds.length));
      c.every(1, 6, () => {
        for (const e of herd) {
          const goal = c.inv ? c.ahead(3) : (corners[kinds.indexOf(e.typeId)] ?? c.at);
          const n = c.now(e);
          if (n && dist(n.location, goal) > 2) c.pull(n, goal, 0.5, 0.15);
        }
      });
    },
  ],
  [
    'BBH',
    'Arrancar o Joio',
    'Zizania Colligere',
    'Arranca só o mato a até 6 blocos, sem tocar em plantação nem flor, e aproveita uma semente a cada três.',
    'Separa a erva inútil da boa antes que uma sufoque a outra.',
    'Deixa crescer juntos: o mato vira flor, até 16.',
    10,
    12,
    (c) => {
      const weeds = c.find('plant', 6, c.at, c.inv ? 16 : 48);
      if (weeds.length === 0) return c.fail('Aqui não há joio.');
      const blooms = ['poppy', 'dandelion', 'cornflower', 'oxeye_daisy', 'allium'];
      weeds.forEach((w, i) => {
        if (c.inv) c.turn(w, blooms[i % blooms.length] ?? 'poppy');
        else c.wipe(w);
      });
      if (!c.inv) c.give('wheat_seeds', Math.floor(weeds.length / 3));
    },
  ],
  [
    'BBI',
    'Tirar as Pedras do Caminho',
    'Lapides e Via Tollere',
    'Só o que machuca muda, por 30 s: lava e magma a até 5 blocos viram pedra firme, o fogo se apaga. O resto fica como está.',
    'Discerne nos elementos o nocivo do inocente e cobre apenas o primeiro.',
    'Protege você, não o caminho: Resistência ao Fogo por 30 s, e o chão fica como está.',
    16,
    20,
    (c) => {
      if (c.inv) return c.fx(c.me, 'fire_resistance', 30);
      const lava = c.find('lava', 5, c.at, 40);
      const fires = c.find('fire', 5, c.at, 24);
      if (lava.length + fires.length === 0) return c.fail('O caminho já está limpo.');
      for (const p of lava) c.temp(p, 'smooth_stone', 30);
      for (const p of fires) c.wipe(p);
    },
  ],
  [
    'BBK',
    'Joeira dos Achados',
    'Cribrum Rerum',
    'Recolhe do chão, a até 12 blocos, só os itens de que você já carrega algum.',
    'O instrumento bom separa o que serve do que sobra.',
    'Recolhe só o que você ainda não tem.',
    9,
    8,
    (c) => {
      const chosen = c.drops(12).filter((d) => d.item && c.count(d.item.typeId) > 0 !== c.inv);
      if (chosen.length === 0) return c.fail('A joeira não reteve nada.');
      for (const d of chosen) if (d.item && c.collect(d)) c.give(d.item.typeId, d.item.amount);
    },
  ],

  // ── BC·: good by Concordance: two who agree ────────────────────────────────
  [
    'BCB',
    'Onde Dois ou Três',
    'Ubi Duo vel Tres',
    'Por 20 s, enquanto você estiver ajoelhado (agachado) com ao menos outro a 5 blocos, todos ali se curam 1 por segundo.',
    'A oração em comum: a concórdia dos que pedem juntos.',
    'A oração no quarto, a porta fechada: só cura você, e só se não houver ninguém a 10 blocos.',
    12,
    26,
    (c) =>
      c.every(1, 20, () => {
        if (!c.sneak) return;
        const near = c.folk(c.inv ? 10 : 5);
        if (near.length > 1 === c.inv) return;
        for (const f of near) c.heal(f, 1);
      }),
  ],
  [
    'BCC',
    'Queda Repartida',
    'Casus Partitus',
    'Por 40 s, o dano de queda de qualquer aliado seu a até 12 blocos, você inclusive, é dividido entre todos.',
    'Os anjos se sustentam uns aos outros: o peso de um é levado por muitos.',
    'Você toma a queda dos outros inteira para si, e eles nada sofrem.',
    13,
    40,
    (c) => {
      c.when('hurt', 40, (ev) => {
        if (ev.kind === 'fall' && !c.inv) ev.n /= c.folk(12).length;
      });
      c.when('wound', 40, (ev) => {
        if (ev.kind !== 'fall') return;
        const all = c.folk(12);
        if (!all.some((f) => f.id === ev.e?.id)) return;
        const part = c.inv ? ev.n : ev.n / all.length;
        c.heal(ev.e, (c.inv ? ev.n : ev.n - part) / c.k);
        c.bleed(part);
      });
    },
  ],
  [
    'BCD',
    'Triângulo da Relação (BCD)',
    'Triangulum Differentiae',
    'Trata cada um pela sua relação com você, a até 9 blocos: cura 4 dos aliados, afasta os vivos hostis e incendeia os mortos-vivos.',
    'As três relações do triângulo verde agem juntas: concorda com o amigo, difere do estranho, contraria o contrário.',
    'Trata a você pelas três: tira um mal, cura 4 e lhe dá Resistência por 10 s.',
    20,
    22,
    (c) => {
      if (c.inv) {
        c.unfx(c.me, c.cleanse(c.me)[0]?.id ?? '');
        c.heal(c.me, 4);
        return c.fx(c.me, 'resistance', 10);
      }
      for (const f of c.folk(9).slice(1)) c.heal(f, 4);
      for (const e of c.foes(9)) {
        if (e.isUndead) c.burn(e, 6);
        else c.push(e, c.at, 1.1);
      }
    },
  ],
  [
    'BCE',
    'Asas do Anjo',
    'Alae Angeli',
    'Você e os aliados a até 4 blocos sobem juntos, descem planando e, ao tocar o chão, curam 3.',
    'A mesma asa levanta o homem e os que concordam em subir com ele.',
    'Sobem só os outros; você fica e guarda o chão com Resistência por 10 s.',
    17,
    18,
    (c) => {
      const flock = c.inv ? c.folk(4).slice(1) : c.folk(4);
      for (const f of flock) {
        c.fx(f, 'slow_falling', 10);
        c.fling(f, c.look, 0.2, 1.1);
      }
      if (c.inv) c.fx(c.me, 'resistance', 10);
      const up2 = new Set(flock.map((f) => f.id));
      c.every(1, 12, (beat) => {
        for (const f of flock) {
          if (beat > 0 && up2.has(f.id) && c.now(f)?.onGround) {
            up2.delete(f.id);
            c.heal(f, 3);
          }
        }
        return up2.size > 0;
      });
    },
  ],
  [
    'BCF',
    'Passar Adiante',
    'Quod Accepi Tradidi',
    'Copia para o aliado mirado todos os efeitos benéficos que você tem, com o tempo que lhes resta.',
    'O que está na memória de um pode ser gravado na do outro, sem que o primeiro o perca.',
    'Copia para você os que o aliado tem.',
    14,
    20,
    (c) => {
      const f = c.aim && !c.aim.isHostile ? c.aim : c.folk(8)[1];
      if (!f) return c.fail('Mire a quem transmitir.');
      const [from, to] = c.inv ? [f, c.me] : [c.me, f];
      const good = /speed|strength|haste|jump|regen|resist|water|night|absorp|slow_f|health_b/;
      const gifts = c.effects(from).filter((x) => good.test(x.id));
      if (gifts.length === 0) return c.fail('Não há o que transmitir.');
      for (const g of gifts) c.fx(to, g.id, g.seconds, g.level);
    },
  ],
  [
    'BCG',
    'Cavaleiro e Cavalo',
    'Eques et Equus',
    'Por 40 s, você e o animal a até 2 blocos, montaria ou companheiro, andam unidos: ele corre mais e se cura, você resiste mais.',
    'Homem e bicho, quando concordam, valem mais que os dois somados.',
    'Une você a quem o ataca: o animal hostil a até 4 blocos anda tão devagar quanto você apanha.',
    13,
    40,
    (c) => {
      if (c.inv) {
        c.when('hurt', 30, (ev) => c.fx(ev.e, 'slowness', 5, Math.max(1, Math.round(ev.n / 2))));
        return;
      }
      c.every(2, 20, () => {
        const mount = [...c.beasts(2.5), ...c.folk(2.5).filter((f) => f.isTamed)][0];
        if (!mount) return;
        c.fx(mount, 'speed', 3, 2);
        c.fx(mount, 'regeneration', 3);
        c.fx(c.me, 'resistance', 3);
      });
    },
  ],
  [
    'BCH',
    'Pomar de Duas Espécies',
    'Pomarium Concors',
    'Se há folhas de duas ou mais árvores diferentes a até 7 blocos, o pomar dá maçãs: duas por espécie.',
    'Árvores de espécies diversas que concordam no mesmo lugar frutificam juntas.',
    'Conta a monotonia: se só houver uma espécie, ela dá mudas, não frutos.',
    11,
    90,
    (c) => {
      const leaves = c.find('leaf', 7, c.at, 128);
      const kinds = [...new Set(leaves.map((l) => c.type(l)))];
      if (c.inv) {
        if (kinds.length !== 1) return c.fail('Aqui não há uma espécie só.');
        return c.give(bare(kinds[0] ?? '').replace(/_leaves.*/, '_sapling'), 2);
      }
      if (kinds.length < 2) return c.fail('Faltam árvores de outra espécie.');
      kinds.forEach((k) => {
        const leaf = leaves.find((l) => c.type(l) === k);
        if (leaf) c.item('apple', leaf, 2);
      });
    },
  ],
  [
    'BCI',
    'Translação do Lugar',
    'Translatio Loci',
    'Leva você ao ponto mirado, e com você os aliados a até 3 blocos.',
    'O lugar muda, a companhia não: quem concorda no caminho chega junto.',
    'Leva só os aliados; você fica para trás.',
    18,
    14,
    (c) => {
      const goal = c.ground(c.top, 3);
      if (!goal) return c.fail('Não há chão firme ali.');
      const party = c.folk(3);
      party.forEach((f, i) => {
        if (i > 0 || !c.inv)
          c.move(f, i === 0 ? goal : (c.ground(plus(goal, i % 2, 0, 1), 2) ?? goal));
      });
      if (c.inv && party.length < 2) c.fail('Ninguém para levar.');
    },
  ],
  [
    'BCK',
    'Coro dos Sinos',
    'Chorus Campanarum',
    'Toca todos os sinos e blocos musicais a até 10 blocos; cada um cura 3 de quem estiver a 5 blocos dele.',
    'Instrumentos diferentes, um só acorde: a harmonia que restaura.',
    'O acorde se quebra: cada sino assusta e afasta os inimigos a 5 blocos dele.',
    12,
    16,
    (c) => {
      const bells = c.find('bell', 10, c.at, 8);
      if (bells.length === 0) return c.fail('Falta um sino por perto.');
      for (const b of bells) {
        c.pulse(b);
        c.circle('note', b, 2);
        if (c.inv) for (const e of c.foes(5, b)) c.push(e, b, 1.3);
        else for (const f of c.folk(5, b)) if (dist(f.location, b) <= 6) c.heal(f, 3);
      }
    },
  ],

  // ── BD·: good by Contrariety: overcoming evil with its opposite ───────────
  [
    'BDB',
    'A Outra Face',
    'Altera Maxilla',
    'Por 30 s, o segundo golpe seguido do mesmo inimigo não o fere: volta como empurrão que o faz recuar enfraquecido.',
    'Vence-se o mal com o seu contrário: quem oferece a outra face desarma a mão que bate.',
    'O primeiro golpe de cada inimigo é que se perde; do segundo em diante, valem.',
    16,
    35,
    (c) => {
      let last = '';
      const seen = new Set<string>();
      c.when('hurt', 30, (ev) => {
        if (!ev.e) return;
        const block = c.inv ? !seen.has(ev.e.id) : last === ev.e.id;
        seen.add(ev.e.id);
        last = block ? '' : ev.e.id;
        if (!block) return;
        ev.stop();
        c.push(ev.e, c.at, 0.9);
        c.fx(ev.e, 'weakness', 6);
      });
    },
  ],
  [
    'BDC',
    'Caiu do Céu como um Raio',
    'Sicut Fulgur de Caelo',
    'Derruba os inimigos que estão no ar a até 16 blocos: 9 de dano e chão.',
    'Ao anjo bom cabe precipitar o contrário que se ergueu nas alturas.',
    'Ergue os que estão no chão a até 6 blocos e os deixa sem apoio por 3 s.',
    16,
    16,
    (c) => {
      const targets = c.foes(c.inv ? 6 : 16).filter((e) => (e.onGround === true) === c.inv);
      if (targets.length === 0) return c.fail(c.inv ? 'Ninguém no chão.' : 'Ninguém no ar.');
      for (const e of targets) {
        if (c.inv) c.fx(e, 'levitation', 3, 2);
        else {
          c.halt(e);
          c.fling(e, { x: 0, y: 0, z: 0 }, 0, -1.6);
          c.hurt(e, 9);
        }
      }
    },
  ],
  [
    'BDD',
    'Bonança no Meio da Tormenta',
    'Tranquillitas in Procella',
    'Só vale sob chuva ou trovoada: por 40 s o mau tempo o cura, 1 a cada 2 s, e o dobro se trovejar.',
    'O bem tirado do céu contrário: a tempestade serve a quem não a teme.',
    'Só vale sob céu limpo: Velocidade e Salto por 40 s.',
    12,
    45,
    (c) => {
      const stormy = c.sky !== 'Clear';
      if (stormy === c.inv) return c.fail(c.inv ? 'O céu não está limpo.' : 'O céu está sereno.');
      if (c.inv) {
        c.fx(c.me, 'speed', 40);
        return c.fx(c.me, 'jump_boost', 40, 2);
      }
      c.every(2, 20, () => c.heal(c.me, c.sky === 'Thunder' ? 2 : 1));
    },
  ],
  [
    'BDE',
    'Jejum',
    'Ieiunium',
    'Enquanto sua fome estiver abaixo da metade, cura 1 a cada 3 s, por 90 s. Comer encerra.',
    'A privação aceita produz o seu contrário: o corpo abstinente se fortalece.',
    'Enquanto estiver saciado (18 ou mais), seu golpe soma 2; passar fome encerra.',
    10,
    60,
    (c) => {
      if (c.inv) {
        c.when('strike', 60, (ev) => {
          if (c.food >= 18) ev.n += 2;
          else c.end();
        });
        return;
      }
      c.every(3, 30, () => c.food < 10 && c.heal(c.me, 1));
      c.when('eat', 90, () => c.end());
    },
  ],
  [
    'BDF',
    'Coragem no Escuro',
    'Fiducia in Tenebris',
    'Por 60 s, quanto mais escuro o lugar, melhor você está: abaixo de luz 7, Visão Noturna e Força.',
    'A imaginação teme o escuro; a fé o atravessa e tira dele firmeza.',
    'Quanto mais claro, melhor: acima de luz 12, Velocidade e Resistência.',
    14,
    50,
    (c) =>
      c.every(2, 30, () => {
        const l = c.light(c.at);
        if (c.inv ? l <= 12 : l >= 7) return;
        c.fx(c.me, c.inv ? 'speed' : 'night_vision', 13);
        c.fx(c.me, c.inv ? 'resistance' : 'strength', 3);
      }),
  ],
  [
    'BDG',
    'O Cordeiro Afugenta o Lobo',
    'Agnus Lupum Fugat',
    'Por 20 s, cada animal manso a até 12 blocos afasta os inimigos que cheguem a 4 blocos dele.',
    'A mansidão é o contrário da ferocidade, e aqui é ela que vence.',
    'O animal chama para junto de si, e para longe de você, os inimigos a até 8 blocos dele.',
    14,
    24,
    (c) =>
      c.every(1, 20, () => {
        for (const lamb of c.beasts(12).slice(0, 8)) {
          for (const e of c.foes(c.inv ? 8 : 4, lamb.location)) {
            if (c.inv) c.pull(e, lamb.location, 0.4);
            else c.push(e, lamb.location, 0.9);
          }
        }
      }),
  ],
  [
    'BDH',
    'Bálsamo de Espinhos',
    'Balsamum Spinarum',
    'Por 40 s, cacto, roseira e espinheiro curam em vez de ferir.',
    'Da planta que fere tira-se o remédio da ferida.',
    'O espinho passa a morar em você: quem o fere de perto se espeta em 3.',
    11,
    35,
    (c) =>
      c.when('hurt', 40, (ev) => {
        if (c.inv) return void (ev.e && dist(ev.e.location, c.at) < 4 && c.hurt(ev.e, 3));
        if (ev.kind !== 'contact' && ev.kind !== 'thorns') return;
        ev.stop();
        c.heal(c.me, ev.n);
      }),
  ],
  [
    'BDI',
    'Apagar o Incêndio',
    'Incendium Exstinguere',
    'Apaga todo fogo a até 8 blocos, nos blocos e nas pessoas, e cada chama vencida cura 1 de você, até 10.',
    'Água contra fogo: o contrário bom vence o contrário mau.',
    'Recolhe o fogo e o lança: cada chama apagada soma 1 de dano de fogo no inimigo mirado.',
    12,
    14,
    (c) => {
      const flames = c.find('fire', 8, c.at, 48);
      for (const p of flames) c.wipe(p);
      const burning = c.folk(8).filter((f) => f.onFire);
      for (const f of burning) c.douse(f);
      const won = Math.min(10, flames.length + burning.length);
      if (won === 0) return c.fail('Não há fogo aqui.');
      if (c.inv) c.hurt(c.foe(), won, 'fire');
      else c.heal(c.me, won);
    },
  ],
  [
    'BDK',
    'Espadas em Arados',
    'Gladios in Vomeres',
    'Transforma a espada da sua mão numa enxada do mesmo material (encantamentos se perdem) e dá 12 de experiência.',
    'O instrumento de ferir passa ao seu contrário: o de cultivar.',
    'Faz de uma enxada uma espada, quando chega o tempo de defender.',
    9,
    20,
    (c) => {
      const [from, to] = c.inv ? ['_hoe', '_sword'] : ['_sword', '_hoe'];
      const held = c.hand?.typeId ?? '';
      if (!held.endsWith(from) || !c.take(held)) {
        return c.fail(c.inv ? 'Segure uma enxada.' : 'Segure uma espada.');
      }
      c.give(held.replace(from, to));
      if (!c.inv) c.xp(12);
    },
  ],

  // ── BE·: good by Beginning: the first ─────────────────────────────────────
  [
    'BEB',
    'Primeira Oração do Dia',
    'Matutina Oratio',
    'A primeira vez em cada dia, dá Absorção, Regeneração e Resistência por 90 s; nas outras, só cura 2.',
    'Dar a Deus as primícias do dia: o que vem primeiro santifica o resto.',
    'A última da noite: só vale depois do anoitecer, uma vez por noite, e dá descanso, vida e mana.',
    10,
    15,
    (c) => {
      const key = c.inv ? 'noite' : 'manha';
      const fresh = c.recall(key) !== c.day && (!c.inv || !c.isDay);
      if (!fresh) return c.inv ? c.fail('Ainda não é hora.') : c.heal(c.me, 2);
      c.store(key, c.day);
      if (c.inv) {
        c.heal(c.me, 12);
        return c.addMana(40);
      }
      c.fx(c.me, 'absorption', 90, 2);
      c.fx(c.me, 'regeneration', 20);
      c.fx(c.me, 'resistance', 90);
    },
  ],
  [
    'BEC',
    'Guarda da Porta',
    'Custos Ostii',
    'Por 60 s, o primeiro inimigo que chegar a 5 blocos de você é lançado para trás e fica quase parado por 8 s.',
    'O anjo está no princípio do caminho e detém o primeiro que o força.',
    'O primeiro aliado que chegar é que é recebido: cura 10 e Velocidade.',
    13,
    45,
    (c) => {
      const already = new Set(c.folk(5).map((f) => f.id));
      c.every(0.5, 120, () => {
        const guest = c.inv ? c.folk(5).find((f) => !already.has(f.id)) : c.foes(5)[0];
        if (!guest) return true;
        if (c.inv) {
          c.heal(guest, 10);
          c.fx(guest, 'speed', 15);
        } else {
          c.push(guest, c.at, 1.8, 0.5);
          c.fx(guest, 'slowness', 8, 5);
        }
        return false;
      });
    },
  ],
  [
    'BED',
    'Esperar a Aurora',
    'Exspecto Auroram',
    'Fica à espera do amanhecer, por até 10 min: ao primeiro sol, cura tudo, sacia e limpa os males.',
    'Pela tarde vem o pranto, e com o princípio da manhã a alegria.',
    'Espera o cair da noite: às primeiras estrelas, Visão Noturna por 5 min e mana cheia.',
    12,
    300,
    (c) => {
      if (c.isDay !== c.inv) return c.fail(c.inv ? 'Já é noite.' : 'Já é dia.');
      c.every(5, 120, () => {
        if (c.isDay === c.inv) return true;
        if (c.inv) {
          c.fx(c.me, 'night_vision', 300);
          c.addMana(200);
          return false;
        }
        c.heal(c.me, 40);
        c.feed(20);
        c.cleanse(c.me);
        return false;
      });
    },
  ],
  [
    'BEE',
    'Primeira Garfada',
    'Prima Buccella',
    'A primeira comida que você comer em 60 s sacia 8 a mais e cura 6.',
    'O princípio da refeição é o que mais restaura o homem.',
    'A primeira garfada adiada: se em 60 s você não comer nada, ganha 8 de vida e 20 de mana. Comer desfaz.',
    9,
    40,
    (c) => {
      if (c.inv) {
        c.when('eat', 60, () => {
          c.say('Você não esperou.');
          c.end();
        });
        return c.after(59.5, () => {
          c.heal(c.me, 8);
          c.addMana(20);
        });
      }
      return c.when(
        'eat',
        60,
        () => {
          c.feed(8);
          c.heal(c.me, 6);
        },
        1,
      );
    },
  ],
  [
    'BEF',
    'Boa Intenção',
    'Recta Intentio',
    'O próximo feitiço que você conjurar em 60 s devolve metade da mana e cura um quarto do que custou.',
    'A intenção é o princípio do ato: quando é boa, torna boa a obra inteira.',
    'A intenção pelo outro: o próximo feitiço cura o aliado mais próximo em metade do que custou.',
    5,
    20,
    (c) =>
      c.when(
        'cast',
        60,
        (ev) => {
          if (c.inv) return c.heal(c.folk(12)[1], ev.n / 2);
          c.addMana(ev.n / 2);
          c.heal(c.me, ev.n / 4);
        },
        1,
      ),
  ],
  [
    'BEG',
    'Primeiro Afeto',
    'Primus Affectus',
    'Doma na hora o animal domável que você mirar.',
    'Toda amizade tem um começo, em que um dos dois confia primeiro.',
    'Chama os que já são seus: cada animal domado a até 24 blocos volta para perto.',
    18,
    30,
    (c) => {
      if (c.inv) {
        const pets = c.folk(24).filter((f) => f.isTamed);
        for (const p of pets) c.move(p, c.ground(c.at, 2));
        return pets.length > 0 ? undefined : c.fail('Nenhum animal seu por perto.');
      }
      if (!c.tame(c.aim)) return c.fail('Mire um animal que ainda não tenha dono.');
      c.heal(c.aim, 10);
      c.spark('heart', c.aim?.location);
    },
  ],
  [
    'BEH',
    'Eixo Transversal da Vida (BEH)',
    'Triangulum Transversum BEH',
    'Ajuda o que mal brotou: adianta um estágio das plantas novas a até 8 blocos e cura 1 de você por broto, até 12.',
    'A vida vegetal no seu princípio: a bondade se inclina para o que apenas começou.',
    'Colhe da força das adultas: cada planta madura recua ao broto e cura 2, até 16.',
    15,
    22,
    (c) => {
      const crops = c.find('crop', 8, c.at, 96);
      const chosen = c.inv
        ? crops.filter((p) => c.ripe(p)).slice(0, 8)
        : crops.filter((p) => c.growth(p) <= 2).slice(0, 12);
      if (chosen.length === 0) return c.fail('Não há planta nessa idade.');
      for (const p of chosen) c.ripen(p, c.inv ? -7 : 1);
      c.heal(c.me, chosen.length * (c.inv ? 2 : 1));
    },
  ],
  [
    'BEI',
    'Água da Rocha',
    'Aqua de Petra',
    'Da pedra mirada nasce água por 40 s; quem de vocês estiver a até 4 blocos dela cura 1 a cada 2 s.',
    'O elemento duro se abre e dá princípio à fonte.',
    'Fecha a nascente: a água a até 3 blocos do ponto mirado some por 20 s e deixa passar.',
    15,
    30,
    (c) => {
      if (c.inv) {
        const wet = c.find('water', 3, c.spot, 48);
        if (wet.length === 0) return c.fail('Não há água ali.');
        for (const p of wet) c.temp(p, 'air', 20);
        return;
      }
      if (!c.is(c.spot, 'stone')) return c.fail('Mire uma rocha.');
      const spring = c.top;
      if (!c.temp(spring, 'water', 40)) return c.fail('A água não acha saída ali.');
      c.every(2, 20, () => {
        for (const f of c.folk(12)) if (dist(f.location, spring) <= 4) c.heal(f, 1);
      });
    },
  ],
  [
    'BEK',
    'Ferramenta do Pobre',
    'Instrumentum Pauperis',
    'Dá de pedra a primeira ferramenta que lhe falta: picareta, machado, pá, enxada ou espada.',
    'Quem começa sem nada recebe com que começar.',
    'Dá com que alumiar: se você não tem tochas, recebe oito.',
    16,
    180,
    (c) => {
      if (c.inv) {
        return c.count('minecraft:torch') > 0 ? c.fail('Você já tem luz.') : c.give('torch', 8);
      }
      const ranks = ['wooden', 'stone', 'copper', 'iron', 'golden', 'diamond', 'netherite'];
      const lack = ['pickaxe', 'axe', 'shovel', 'hoe', 'sword'].find((t) =>
        ranks.every((r) => c.count(`minecraft:${r}_${t}`) === 0),
      );
      if (!lack) return c.fail('Você já tem com que trabalhar.');
      c.give(`stone_${lack}`);
    },
  ],

  // ── BF·: good by the Middle: the one who stands between ───────────────────
  [
    'BFB',
    'Estar no Meio',
    'Stare in Medio',
    'Por 25 s, enquanto você se puser entre um aliado e o inimigo mais próximo dele, os dois lados se detêm: aliado e você quase não sofrem dano.',
    'O mediador intercede com o próprio corpo, no meio dos dois.',
    'Enquanto um aliado estiver entre você e o inimigo, é ele que ganha Força.',
    13,
    28,
    (c) =>
      c.every(1, 25, () => {
        for (const f of c.folk(12).slice(1)) {
          const e = c.foes(8, f.location)[0];
          if (!e) continue;
          const [side, centre] = c.inv ? [c.at, f.location] : [f.location, c.at];
          const detour = dist(side, centre) + dist(centre, e.location) - dist(side, e.location);
          if (detour > 1.2) continue;
          c.fx(f, c.inv ? 'strength' : 'resistance', 2, c.inv ? 2 : 3);
          if (!c.inv) c.fx(c.me, 'resistance', 2, 3);
        }
      }),
  ],
  [
    'BFC',
    'Recado de Consolação',
    'Nuntius Consolationis',
    'Uma centelha vai de aliado em aliado, sempre ao mais próximo ainda não visitado: cura 3, 4, 5... até seis pessoas.',
    'O anjo é mensageiro: passa por meio de cada um até o último.',
    'A centelha colhe em vez de dar: no fim do percurso, você é curado em 3 por visita.',
    15,
    18,
    (c) => {
      const seen = new Set<string>([c.me.id]);
      let where = c.at;
      c.every(0.5, 6, (beat) => {
        const next = c.folk(10, where).find((f) => !seen.has(f.id) && dist(f.location, where) < 11);
        if (!next) return false;
        seen.add(next.id);
        c.beam('heart', where, next.location);
        where = next.location;
        if (!c.inv) c.heal(next, 3 + beat);
        return true;
      });
      c.last(() => c.inv && c.heal(c.me, (seen.size - 1) * 3));
    },
  ],
  [
    'BFD',
    'Maná',
    'Manna',
    'Doze pães descem do céu em volta, a até 8 blocos, e ficam por 60 s. Cada um que você apanhar com fome sacia 5 e cura 2. Mas é só o bastante: apanhe um de barriga cheia, e todo o resto se estraga.',
    'Quem colheu muito não teve sobra, quem colheu pouco não teve falta: o bem do céu tem a medida do meio.',
    'O que se guarda: só na véspera do sétimo dia do mundo (o sexto, o décimo terceiro…) descem quatorze pães direto para a mochila. Noutro dia, ele não se deixa guardar.',
    13,
    90,
    (c) => {
      if (c.inv) {
        const left = 6 - (c.day % 7);
        if (left !== 0)
          return c.fail(
            left > 0 ? `Faltam ${left} dias para a véspera.` : 'A véspera acabou de passar.',
          );
        return c.give('bread', 14);
      }
      const spots = [...ring(c.at, 7, 7), ...ring(c.at, 4, 5)]
        .map((p) => c.ground(p, 4))
        .filter((p): p is Vec => p !== null);
      if (spots.length === 0) return c.fail('Falta chão em volta.');
      for (const p of spots) {
        c.item('bread', up(p, 2));
        c.beam('star', up(p, 8), p);
      }
      let left = spots.length;
      const spoil = (): void => {
        for (const p of spots) {
          const loaf = c.drops(2.5, p).find((e) => e.item?.typeId.endsWith('bread'));
          if (loaf) c.collect(loaf);
        }
      };
      c.last(spoil);
      return c.when('pick', 60, (ev) => {
        if (left <= 0 || !ev.type.endsWith('bread')) return;
        left -= 1;
        c.take('bread');
        if (c.food >= 20) {
          c.say('Era mais que o bastante: o resto se estragou.');
          c.end();
          return;
        }
        c.feed(5);
        c.heal(c.me, 2);
        if (left === 0) c.end();
      });
    },
  ],
  [
    'BFE',
    'Justo Meio',
    'Aurea Mediocritas',
    'Tira do que sobra e dá ao que falta em você: vida e fome vão para a mesma medida, a do meio.',
    'A temperança busca o meio entre o excesso e a falta.',
    'Faz o mesmo entre vida e mana.',
    7,
    15,
    (c) => {
      const life = share(c.me);
      const other = c.inv ? Math.min(1, c.mana / 100) : c.food / 20;
      const middle = (life + other) / 2;
      if (Math.abs(life - other) < 0.1) return c.fail('Você já está na medida.');
      const gap = (middle - life) * c.maxHp;
      if (gap > 0) c.heal(c.me, gap / c.k);
      else c.bleed(-gap);
      if (c.inv) c.addMana((middle - other) * 100);
      else c.feed(Math.round((middle - other) * 20));
    },
  ],
  [
    'BFF',
    'Ponto de Encontro',
    'Locus Conventus',
    'Acende uma luz no centro exato entre você e os aliados a até 24 blocos; quem chegar a ela em 40 s cura 10, uma vez.',
    'Imaginar um meio comum é o primeiro passo para chegar a ele.',
    'O ponto fica no meio dos inimigos: quem de vocês entrar ali sai com Força por 15 s.',
    12,
    40,
    (c) => {
      const crowd = c.inv ? c.foes(20) : c.folk(24);
      if (crowd.length < 2) return c.fail('Faltam extremos para haver meio.');
      const sum = crowd.reduce((s, f) => plus(s, f.location.x, f.location.y, f.location.z), {
        x: 0,
        y: 0,
        z: 0,
      });
      const n = crowd.length;
      const spot = c.ground({ x: sum.x / n, y: sum.y / n, z: sum.z / n }, 8);
      if (!spot) return c.fail('O meio não tem chão.');
      c.temp(up(spot, 2), 'light_block_15', 40);
      const came = new Set<string>();
      c.every(1, 40, () => {
        c.circle('star', spot, 1.5);
        for (const f of c.folk(24)) {
          if (came.has(f.id) || dist(f.location, spot) > 2) continue;
          came.add(f.id);
          if (c.inv) c.fx(f, 'strength', 15, 2);
          else c.heal(f, 10);
        }
      });
    },
  ],
  [
    'BFG',
    'Casamenteiro',
    'Pronubus',
    'O animal mirado e o mais próximo da mesma espécie caminham um para o outro até o ponto do meio e ficam sãos.',
    'O meio entre dois que se procuram é onde eles se encontram.',
    'Afasta os dois, cada um para o seu lado.',
    8,
    12,
    (c) => {
      const a = c.aim ?? c.beasts(8)[0];
      const b = c.beasts(20).find((e) => e.id !== a?.id && e.typeId === a?.typeId);
      if (!a || !b) return c.fail('Falta o par.');
      const middle = mid(a.location, b.location);
      c.every(1, 8, () => {
        for (const e of [a, b]) {
          const n = c.now(e);
          if (!n) continue;
          if (c.inv) c.push(n, middle, 0.5, 0.15);
          else if (dist(n.location, middle) > 1.2) c.pull(n, middle, 0.45, 0.15);
          else c.heal(n, 4);
        }
      });
    },
  ],
  [
    'BFH',
    'Seiva Emprestada',
    'Sucus Mutuatus',
    'Encostado a uma árvore (2 blocos), você se cura 2 por segundo por até 15 s; cada segundo custa uma folha dela.',
    'A seiva é o meio entre a raiz e o fruto, e aqui entre a árvore e você.',
    'Você dá à árvore: cada 1 de vida vira uma folha nova, até 8.',
    12,
    26,
    (c) => {
      const trunk = c.find('log', 2, c.at, 1)[0];
      if (!trunk) return c.fail('Encoste-se a uma árvore.');
      if (c.inv) {
        const wood = bare(c.type(trunk)).replace('_log', '_leaves');
        const bare1 = SIDES.flatMap((s) => [3, 4].map((y) => plus(trunk, s.x, y, s.z)));
        for (const p of bare1) if (c.free(p) && c.bleed(1) > 0) c.turn(p, wood);
        return;
      }
      c.every(1, 15, () => {
        const leaf = c.find('leaf', 7, up(trunk, 3), 1)[0];
        if (!leaf || dist(c.at, trunk) > 3.5) return false;
        c.wipe(leaf);
        c.heal(c.me, 2);
        return true;
      });
    },
  ],
  [
    'BFI',
    'Espelho Diáfano',
    'Speculum Diafanum',
    'A parede mirada, 3 por 3 e 2 de fundo, vira vidro por 15 s: vê-se o outro lado antes de ir.',
    'O diáfano é o meio que deixa a luz passar; a pedra, por bondade, consente em sê-lo.',
    'O vidro mirado, 3 por 3, escurece por 15 s e ninguém vê para dentro.',
    12,
    14,
    (c) => {
      let changed = 0;
      for (let x = -1; x <= 1; x += 1) {
        for (let y = -1; y <= 1; y += 1) {
          for (let z = -1; z <= 1; z += 1) {
            const p = plus(c.spot, x, y, z);
            if (c.veil(p, c.inv ? 'black_wool' : 'glass', 15)) changed += 1;
          }
        }
      }
      if (changed === 0) c.fail('Mire uma parede simples.');
    },
  ],
  [
    'BFK',
    'Selo da Luz',
    'Sigillum Lucis',
    'Pendura uma pedra-luz acima de você por 2 min; quem de vocês ficar sob ela (5 blocos) não sofre cegueira nem escuridão.',
    'A lâmpada posta no meio da casa ilumina todos os que nela estão.',
    'Lâmpada velada: quem de vocês estiver na sombra (luz abaixo de 8), a até 6 blocos, some da vista por 30 s.',
    13,
    40,
    (c) => {
      if (c.inv) {
        const shaded = c.folk(6).filter((f) => c.light(f.location) < 8);
        for (const f of shaded) c.fx(f, 'invisibility', 30);
        if (shaded.length === 0) c.fail('Aqui há luz demais para se esconder.');
        return;
      }
      const lamp = up(c.at, 2);
      if (!c.temp(lamp, 'glowstone', 120)) return c.fail('Falta espaço para a lâmpada.');
      c.every(2, 60, () => {
        for (const f of c.folk(5, lamp)) {
          c.unfx(f, 'blindness');
          c.unfx(f, 'darkness');
        }
      });
    },
  ],

  // ── BG·: good at the End ──────────────────────────────────────────────────
  [
    'BGB',
    'Descanso Eterno',
    'Requiem Aeternam',
    'Por 60 s, onde quer que uma criatura morra a até 24 blocos, cessa a luta por ela: os vivos a 6 blocos do lugar curam 3.',
    'O fim de uma vida pede silêncio e misericórdia, não festa.',
    'O luto pesa: os inimigos a 6 blocos do lugar ficam lentos por 5 s.',
    12,
    45,
    (c) =>
      c.when('die', 60, (ev) => {
        c.circle('soul', ev.at, 2);
        if (c.inv) for (const e of c.foes(6, ev.at)) c.fx(e, 'slowness', 5, 3);
        else for (const f of c.folk(24)) if (dist(f.location, ev.at) <= 6) c.heal(f, 3);
      }),
  ],
  [
    'BGC',
    'Acolhido no Fim da Queda',
    'In Manibus Portabunt Te',
    'Por 30 s, a queda não o fere, e a força dela cura os aliados a até 6 blocos de onde você pousa.',
    'Os anjos te levarão nas mãos: o fim da queda é um abraço.',
    'A queda não o fere e a força dela derruba os inimigos a até 5 blocos, com o dano que seria seu.',
    14,
    30,
    (c) =>
      c.when('hurt', 30, (ev) => {
        if (ev.kind !== 'fall') return;
        ev.stop();
        if (c.inv) for (const e of c.foes(5)) c.hurt(e, Math.min(16, ev.n));
        else for (const f of c.folk(6).slice(1)) c.heal(f, ev.n);
      }),
  ],
  [
    'BGD',
    'Dia do Senhor',
    'Dies Dominica',
    'De sete em sete dias, cura tudo e dá Regeneração e Absorção por 3 min a todos os aliados; nos outros dias, diz quantos faltam.',
    'O céu conta a semana para que ela tenha um fim: o descanso.',
    'Nos seis dias de trabalho, dá Pressa por 60 s; no sétimo, recusa.',
    10,
    60,
    (c) => {
      const left = (7 - (c.day % 7)) % 7;
      if (c.inv) {
        return left === 0 ? c.fail('Hoje não se trabalha.') : c.fx(c.me, 'haste', 60, 2);
      }
      if (left > 0) return c.fail(`Faltam ${left} dia(s) para o descanso.`);
      for (const f of c.folk(16)) {
        c.heal(f, 40);
        c.fx(f, 'regeneration', 180);
        c.fx(f, 'absorption', 180, 2);
      }
    },
  ],
  [
    'BGE',
    'Comer até se Fartar',
    'Usque ad Satietatem',
    'Come por você, do que você carrega, até a fome acabar: pão, batatas, maçãs e carnes assadas, do mais simples ao melhor.',
    'O fim da fome é a saciedade, nem mais um pedaço.',
    'Guarda a ceia: o que falta para saciar é dado como pão, custando 1 de vida por pão.',
    7,
    15,
    (c) => {
      if (c.inv) {
        const need = Math.ceil((20 - c.food) / 5);
        const paid = c.bleed(need);
        return paid > 0 ? c.give('bread', Math.floor(paid)) : c.fail('Nada falta à ceia.');
      }
      const larder: readonly (readonly [string, number])[] = [
        ['bread', 5],
        ['baked_potato', 5],
        ['apple', 4],
        ['cooked_chicken', 6],
        ['cooked_cod', 5],
        ['cooked_mutton', 6],
        ['cooked_porkchop', 8],
        ['cooked_beef', 8],
      ];
      let hunger = 20 - c.food;
      let eaten = 0;
      for (const [food, worth] of larder) {
        while (hunger >= worth && c.take(food)) {
          hunger -= worth;
          eaten += worth;
        }
      }
      if (eaten === 0) return c.fail('Não há fome ou não há comida.');
      c.feed(eaten);
    },
  ],
  [
    'BGF',
    'Era só um Susto',
    'Terror Vanus',
    'Por 60 s, a próxima explosão a até 24 blocos não quebra nada e não o fere.',
    'O medo imaginado acaba em nada quando chega ao fim.',
    'A explosão continua, mas empurra os inimigos a até 8 blocos dela para longe de todos.',
    15,
    45,
    (c) => {
      c.when(
        'boom',
        60,
        (ev) => {
          if (c.inv) for (const e of c.foes(8, ev.at)) c.push(e, ev.at, 2);
          else {
            ev.stop();
            c.fx(c.me, 'resistance', 2, 5);
          }
        },
        1,
      );
      if (!c.inv) c.when('hurt', 60, (ev) => ev.kind.includes('xplosion') && ev.stop(), 4);
    },
  ],
  [
    'BGG',
    'Paz do Estábulo',
    'Pax Praesepis',
    'Se não houver inimigo a até 16 blocos, cura por inteiro todos os animais dali; se houver, só avisa quem perturba.',
    'O fim de todo instinto é o repouso, e ele só vem quando nada ameaça.',
    'Se houver inimigo, os animais ganham Velocidade para fugir por 10 s.',
    9,
    20,
    (c) => {
      const wolf = c.foes(16)[0];
      const flock = [...c.beasts(16), ...c.folk(16).filter((f) => f.isTamed)];
      if (flock.length === 0) return c.fail('O estábulo está vazio.');
      if (c.inv) {
        if (!wolf) return c.fail('Nada os ameaça.');
        for (const e of flock) c.fx(e, 'speed', 10, 3);
      } else if (wolf) c.fail(`Perturba a paz: ${bare(wolf.typeId)}.`);
      else for (const e of flock) c.heal(e, 40);
    },
  ],
  [
    'BGH',
    'Tempo da Messe',
    'Tempus Messis',
    'Colhe só o que está maduro a até 5 blocos, replanta, e cada colheita sacia 1 de fome.',
    'O fim da planta é o fruto; colher antes seria roubo.',
    'Respiga: colhe uma só planta madura, a mais distante, e deixa o resto para os outros.',
    13,
    16,
    (c) => {
      const ripe = c.find('crop', 5, c.at, 96).filter((p) => c.ripe(p));
      if (ripe.length === 0) return c.fail('Ainda não é tempo da messe.');
      if (c.inv) {
        c.reap(ripe.at(-1));
        return c.feed(6);
      }
      for (const p of ripe) c.reap(p);
      c.feed(ripe.length);
    },
  ],
  [
    'BGI',
    'Fonte da Água Viva',
    'Fons Aquae Vivae',
    'Por 20 s, dentro da água você se cura 2 por segundo e respira; ao sair, leva Resistência ao Fogo por 60 s.',
    'Quem beber desta água não terá mais sede: o elemento chega ao fim para que foi dado.',
    'Seco é que vale: fora da água, 1 por segundo; mergulhar encerra.',
    15,
    30,
    (c) => {
      let bathed = false;
      c.every(1, 20, () => {
        const wet = c.me.inWater === true;
        if (c.inv) {
          if (!wet) c.heal(c.me, 1);
          return !wet;
        }
        if (wet) {
          bathed = true;
          c.heal(c.me, 2);
          c.fx(c.me, 'water_breathing', 3);
        } else if (bathed) {
          c.fx(c.me, 'fire_resistance', 60);
          return false;
        }
        return true;
      });
    },
  ],
  [
    'BGK',
    'Recolhei os Pedaços',
    'Colligite Fragmenta',
    'Junta o que está partido na sua mochila: nove pepitas viram barra, quatro lascas de ametista viram bloco, nove trigos viram fardo.',
    'Para que nada se perca: o fim dos pedaços é serem inteiros.',
    'Parte o que está inteiro: uma barra vira nove pepitas.',
    8,
    8,
    (c) => {
      const joins: readonly (readonly [string, number, string])[] = [
        ['iron_nugget', 9, 'iron_ingot'],
        ['gold_nugget', 9, 'gold_ingot'],
        ['copper_nugget', 9, 'copper_ingot'],
        ['amethyst_shard', 4, 'amethyst_block'],
        ['wheat', 9, 'hay_block'],
      ];
      let made = 0;
      for (const [piece, n, whole] of joins) {
        if (c.inv) {
          if (whole.endsWith('ingot') && c.take(whole)) {
            c.give(piece, n);
            made += 1;
          }
          continue;
        }
        const wholes = Math.floor(c.count(`minecraft:${piece}`) / n);
        if (wholes > 0 && c.take(piece, wholes * n)) {
          c.give(whole, wholes);
          made += wholes;
        }
      }
      if (made === 0) c.fail('Não há pedaços a juntar.');
    },
  ],

  // ── BH·: good by the Greater ──────────────────────────────────────────────
  [
    'BHB',
    'O Maior Seja o Servo',
    'Qui Maior Est Minister',
    'Gasta um nível de experiência seu para curar 14 do aliado mais ferido a até 16 blocos.',
    'Entre vós, o maior seja o que serve: a grandeza desce para levantar.',
    'Recebe o serviço: o aliado mais forte ali o cura em 1 a cada 4 de vida que ele tem.',
    9,
    15,
    (c) => {
      const others = c.folk(16).slice(1);
      if (others.length === 0) return c.fail('Não há a quem servir.');
      if (c.inv) {
        return c.heal(c.me, Math.max(...others.map((f) => f.health?.current ?? 0)) / 4);
      }
      if (c.level < 1) return c.fail('Falta grandeza de que descer.');
      c.xp(-(7 + c.level * 2));
      c.heal(
        others.reduce((a, b) => (share(b) < share(a) ? b : a)),
        14,
      );
    },
  ],
  [
    'BHC',
    'Piscina de Betesda',
    'Piscina Probatica',
    'Por 90 s o anjo pode descer à água mais próxima, a até 12 blocos. Num momento que ninguém sabe, ela se agita e o sino toca: o primeiro de vocês que entrar nela em 6 s fica curado de tudo, feridas e males.',
    'O anjo do Senhor descia à piscina e movia a água; e o primeiro que entrava sarava.',
    'A quem não tem quem o ponha na água: o aliado ou animal mais ferido, a até 16 blocos, é levado até ela e curado em 10.',
    14,
    100,
    (c) => {
      const pool = c.find('water', 12, c.at, 1)[0];
      if (!pool) return c.fail('Não há água por perto.');
      if (c.inv) {
        const sick = [...c.folk(16).slice(1), ...c.beasts(16)].sort(
          (a, b) => share(a) - share(b),
        )[0];
        if (!sick || !c.move(sick, pool)) return c.fail('Não há a quem levar.');
        return c.heal(sick, 10);
      }
      const hour = 6 + Math.floor(Math.random() * 78);
      return c.every(0.5, 190, (beat) => {
        const since = beat / 2 - hour;
        if (since < 0) return true;
        if (since === 0) c.sound('block.bell.hit', 1.2);
        if (since > 6) return false;
        c.circle('drop', up(pool), 2);
        const first = c.folk(16).find((f) => f.inWater);
        if (!first) return true;
        c.heal(first, 60);
        c.cleanse(first);
        c.beam('star', up(first.location, 8), first.location);
        return false;
      });
    },
  ],
  [
    'BHD',
    'Firmamento Aberto',
    'Firmamentum Apertum',
    'Cura cada aliado a até 8 blocos conforme o tanto de céu que ele vê: 8 ao relento, nada no fundo da mina.',
    'O céu é maior que tudo: quem mais se expõe a ele mais recebe.',
    'Cura conforme o tanto de teto: quem está mais coberto recebe mais.',
    14,
    18,
    (c) => {
      for (const f of c.folk(8)) {
        const open = c.skylight(up(f.location));
        c.heal(f, (c.inv ? 15 - open : open) / 1.9);
      }
    },
  ],
  [
    'BHE',
    'Lava-Pés',
    'Mandatum Novum',
    'Ajoelhado (agachado) diante de alguém a até 3 blocos, cura-o por inteiro e o limpa de todo mal. De pé, nada acontece.',
    'O Mestre se inclina aos pés do servo: a maior bondade tem a menor altura.',
    'De pé, abençoa os que estiverem ajoelhados a até 6 blocos: 6 de vida cada um.',
    16,
    24,
    (c) => {
      if (c.inv) {
        const kneeling = c.folk(6).filter((f) => f.sneaking && f.id !== c.me.id);
        if (c.sneak || kneeling.length === 0) return c.fail('Ninguém ajoelhado, ou você também.');
        for (const f of kneeling) c.heal(f, 6);
        return;
      }
      const f = c.folk(3)[1];
      if (!c.sneak || !f) return c.fail('Ajoelhe-se diante de alguém.');
      c.heal(f, 100);
      c.cleanse(f);
      c.spark('drop', f.location);
    },
  ],
  [
    'BHF',
    'Contar as Bênçãos',
    'Beneficia Numerare',
    'Conta os efeitos benéficos que você tem agora e dá 3 de vida e 2 de experiência por cada um.',
    'A gratidão aumenta o bem só de o recordar.',
    'Conta os males: cada um lhe rende 10 de mana, para que se possa resistir.',
    8,
    30,
    (c) => {
      const bad = /poison|wither|slowness|weakness|blind|dark|fatigue|hunger|nausea|levit/;
      const n = c.effects(c.me).filter((f) => bad.test(f.id) === c.inv).length;
      if (n === 0) return c.fail(c.inv ? 'Nenhum mal a contar.' : 'Conte primeiro uma bênção.');
      if (c.inv) return c.addMana(n * 10);
      c.heal(c.me, n * 3);
      c.xp(n * 2);
    },
  ],
  [
    'BHG',
    'Rebanho Numeroso',
    'Grex Copiosus',
    'Quanto maior o rebanho a até 14 blocos, mais ele rende ao pastor: 1 de fome por animal e, passando de dez, 10 de experiência.',
    'O bem do rebanho maior volta para quem o guarda.',
    'O rebanho pequeno é que recebe: com menos de cinco, cada animal ganha Regeneração por 30 s.',
    9,
    60,
    (c) => {
      const herd = c.beasts(14);
      if (herd.length === 0) return c.fail('Falta rebanho.');
      if (c.inv) {
        if (herd.length >= 5) return c.fail('Esse rebanho já se basta.');
        for (const e of herd) c.fx(e, 'regeneration', 30, 2);
        return;
      }
      c.feed(Math.min(20, herd.length));
      if (herd.length > 10) c.xp(10);
    },
  ],
  [
    'BHH',
    'Grão de Mostarda',
    'Granum Sinapis',
    'A planta mirada amadurece por inteiro, e o crescimento se espalha dela: quanto mais perto, mais estágios as vizinhas ganham (até 6 blocos).',
    'A menor das sementes torna-se a maior das hortaliças e abriga as outras.',
    'A força das vizinhas é que se junta: cada uma recua um estágio e a mirada dá o fruto dobrado.',
    14,
    20,
    (c) => {
      const seed = c.is(c.spot, 'crop') ? c.spot : c.top;
      if (!c.is(seed, 'crop')) return c.fail('Mire uma planta.');
      const near = c.find('crop', 6, seed, 64).filter((p) => dist(p, seed) > 0.5);
      if (c.inv) {
        for (const p of near) c.ripen(p, -1);
        c.ripen(seed, 7);
        c.reap(seed);
        c.item('bone_meal', seed, Math.min(8, near.length));
        return;
      }
      c.ripen(seed, 7);
      for (const p of near) c.ripen(p, Math.max(1, 6 - Math.round(dist(p, seed))));
    },
  ],
  [
    'BHI',
    'Purificação do Mundo',
    'Purificatio Mundi',
    'Uma onda sai de você até 16 blocos, um passo por vez: queima mortos-vivos, desfaz teias e murcha a rosa do definhamento por onde passa.',
    'A bondade maior não escolhe um ponto: limpa os elementos em toda a volta.',
    'A onda vem de fora para dentro e traz para perto as impurezas, todas de uma vez, para você enfrentá-las.',
    22,
    30,
    (c) => {
      const heart = c.at;
      const met = new Set<string>();
      c.every(0.5, 8, (beat) => {
        const r = c.inv ? 16 - beat * 2 : (beat + 1) * 2;
        c.circle('star', heart, Math.max(1, r));
        for (const e of c.foes(16, heart)) {
          const d = dist(e.location, heart);
          if (!e.isUndead || met.has(e.id) || (c.inv ? d < r : d > r)) continue;
          met.add(e.id);
          if (c.inv) c.pull(e, heart, 1.3);
          else {
            c.hurt(e, 6);
            c.burn(e, 5);
          }
        }
        if (!c.inv && r <= 8 && beat % 2 === 0) {
          for (const p of c.find(['minecraft:web', 'minecraft:wither_rose'], r, heart, 6)) c.dig(p);
        }
      });
    },
  ],
  [
    'BHK',
    'Toque de Rebate',
    'Classicum',
    'Faz soar o maior sino da vila, a até 16 blocos: aldeões ganham Resistência e golens de ferro se curam 25 e correm ao seu alvo.',
    'O instrumento maior convoca os maiores guardiões.',
    'Toque de recolher: aldeões ganham Velocidade e são chamados para junto do sino.',
    16,
    40,
    (c) => {
      const bell = c.find(['minecraft:bell'], 10, c.at, 1)[0];
      if (!bell) return c.fail('Falta o sino da vila.');
      c.pulse(bell);
      const foe = c.foe(20);
      for (const f of c.folk(24).slice(1)) {
        if (f.typeId.includes('iron_golem')) {
          c.heal(f, 25);
          c.provoke(f, foe);
        } else if (c.inv) {
          c.fx(f, 'speed', 15, 2);
          c.pull(f, bell, 0.8);
        } else c.fx(f, 'resistance', 20, 3);
      }
    },
  ],

  // ── BI·: good by Equality: justice ────────────────────────────────────────
  [
    'BIB',
    'Restituição',
    'Restitutio',
    'Por 60 s, ao derrotar um inimigo você recebe de volta exatamente a vida que ele lhe tirou.',
    'Justiça é dar a cada um o seu: o que foi tirado retorna, sem lucro.',
    'Retribuição: o golpe final em quem o feriu soma o dano que ele lhe causou.',
    14,
    50,
    (c) => {
      const taken = new Map<string, number>();
      c.when('hurt', 60, (ev) => {
        if (ev.e) taken.set(ev.e.id, (taken.get(ev.e.id) ?? 0) + ev.n);
      });
      if (c.inv) {
        c.when('strike', 60, (ev) => {
          const debt = taken.get(ev.e?.id ?? '') ?? 0;
          if (share(ev.e) < 0.5) ev.n += debt;
        });
      } else c.when('kill', 60, (ev) => c.heal(c.me, (taken.get(ev.e?.id ?? '') ?? 0) / c.k));
    },
  ],
  [
    'BIC',
    'Subi à Minha Altura',
    'Ascende Superius',
    'Aliados num raio de 16 blocos que estejam mais de 3 blocos abaixo de você são postos ao seu lado.',
    'O anjo não quer altura só para si: põe os outros no mesmo nível.',
    'Você é posto ao lado do aliado que está mais abaixo.',
    18,
    26,
    (c) => {
      const low = c
        .folk(16)
        .slice(1)
        .filter((f) => c.at.y - f.location.y > 3)
        .sort((a, b) => a.location.y - b.location.y);
      const first = low[0];
      if (!first) return c.fail('Ninguém ficou para baixo.');
      if (c.inv) c.move(c.me, c.ground(first.location, 2));
      else for (const f of low) c.move(f, c.ground(plus(c.at, 1, 0, 0), 2) ?? c.at);
    },
  ],
  [
    'BID',
    'Chuva Igual para Todos',
    'Pluit super Iustos et Iniustos',
    'Uma chuva miúda cobre 8 blocos à sua volta por 16 s: apaga o fogo de todos, amigos ou não, e cura 1 de cada um a cada 2 s.',
    'Faz chover sobre justos e injustos: igualdade que não pergunta quem é quem.',
    'Um calor igual para todos: seca, e ninguém ali se cura nem se queima, só anda mais leve.',
    12,
    24,
    (c) =>
      c.every(2, 8, () => {
        for (const e of [...c.folk(8), ...c.beasts(8), ...c.foes(8)]) {
          if (c.inv) c.fx(e, 'speed', 3);
          else {
            c.douse(e);
            c.heal(e, 1);
          }
          c.spark(c.inv ? 'flame' : 'drop', up(e.location, 2.5));
        }
      }),
  ],
  [
    'BIE',
    'O Mesmo Denário',
    'Idem Denarius',
    'Por 90 s, cada bloco que você quebra paga 1 de experiência, seja terra ou diamante.',
    'O dono da vinha paga igual ao da primeira e ao da última hora: o trabalho do homem tem valor por ser dele.',
    'Paga por hora, não por obra: 1 de experiência a cada 5 s, desde que você tenha trabalhado nela.',
    10,
    80,
    (c) => {
      let worked = false;
      c.when('mine', 90, () => {
        worked = true;
        if (!c.inv) c.xp(1);
      });
      if (!c.inv) return;
      c.every(5, 18, () => {
        if (worked) c.xp(1);
        worked = false;
      });
    },
  ],
  [
    'BIF',
    'Faze aos Outros',
    'Fac Aliis Sicut Tibi',
    'Por 60 s, todo efeito benéfico que você receber é dado também, igual, ao aliado mais próximo.',
    'A regra de ouro: imaginar-se no lugar do outro e tratá-lo como a si.',
    'Todo efeito nocivo que quiserem lhe dar é dado também ao inimigo mais próximo.',
    12,
    45,
    (c) => {
      const bad = /poison|wither|slowness|weakness|blind|dark|fatigue|hunger|nausea|levit/;
      c.when('effect', 60, (ev) => {
        if (bad.test(ev.type) !== c.inv) return;
        c.fx(c.inv ? c.foes(12)[0] : c.folk(12)[1], ev.type, ev.n);
      });
    },
  ],
  [
    'BIG',
    'Afago',
    'Blanditiae',
    'Por 40 s, cada vez que você toca um animal, ele cura 4 e você 1.',
    'O carinho é igual dos dois lados: quem dá também recebe.',
    'O toque acalma quem está ferido demais para confiar: animal abaixo da metade fica parado e se cura 8.',
    9,
    30,
    (c) =>
      c.when('meet', 40, (ev) => {
        if (!ev.e || ev.e.isHostile || ev.e.isPlayer) return;
        if (c.inv) {
          if (share(ev.e) >= 0.5) return;
          c.fx(ev.e, 'slowness', 6, 6);
          return c.heal(ev.e, 8);
        }
        c.heal(ev.e, 4);
        c.heal(c.me, 1);
        c.spark('heart', up(ev.e.location));
      }),
  ],
  [
    'BIH',
    'Campo por Igual',
    'Ager Aequatus',
    'Todas as plantas a até 6 blocos passam ao mesmo estágio: a média delas, arredondada para cima.',
    'Reparte o vigor do campo sem favorecer nenhuma.',
    'Desiguala de propósito: metade avança dois estágios, metade recua um, para a colheita não vir toda junta.',
    12,
    16,
    (c) => {
      const crops = c.find('crop', 6, c.at, 96);
      if (crops.length < 2) return c.fail('Falta campo a igualar.');
      const mean = Math.ceil(crops.reduce((s, p) => s + c.growth(p), 0) / crops.length);
      crops.forEach((p, i) => {
        c.ripen(p, c.inv ? (i % 2 === 0 ? 2 : -1) : mean - c.growth(p));
      });
    },
  ],
  [
    'BII',
    'Aplainar o Caminho',
    'Planas Facite Semitas',
    'Tapa com terra os buracos de um bloco a até 5 blocos, onde alguém poderia tropeçar.',
    'Todo vale será aterrado: a bondade iguala o chão para quem vem atrás.',
    'Todo monte será abaixado: tira os blocos de terra soltos que sobressaem sozinhos.',
    11,
    12,
    (c) => {
      let done = 0;
      for (const p of square(up(c.at, c.inv ? 0 : -1), 5)) {
        const walls = SIDES.filter((s) => !c.free(plus(p, s.x, 0, s.z))).length;
        if (c.inv && c.is(p, 'soil') && walls === 0 && c.dig(p)) done += 1;
        if (!c.inv && c.free(p) && walls === 4 && c.turn(p, 'dirt')) done += 1;
      }
      if (done === 0) c.fail('O caminho já é plano.');
    },
  ],
  [
    'BIK',
    'Desgaste Repartido',
    'Detrimentum Partitum',
    'Iguala o desgaste entre o que você segura e o que veste: o quase quebrado melhora à custa do inteiro.',
    'Os instrumentos de um mesmo dono carregam o mesmo peso.',
    'Concentra: a peça da mão se renova em 40 pontos, e cada peça vestida paga 12.',
    10,
    20,
    (c) => {
      if (c.inv) {
        if (!c.repair(40)) return c.fail('A mão não precisa de conserto.');
        c.wear(12, 'armor');
        return;
      }
      const all = [c.hand, ...c.armor].filter((i) => i && i.maxDurability > 0);
      if (all.length < 2) return c.fail('Falta com quem repartir.');
      const mean = all.reduce((s, i) => s + (i?.wear ?? 0), 0) / all.length;
      const mine = (c.hand?.wear ?? 0) - mean;
      const size = c.hand?.maxDurability ?? 0;
      if (mine > 0) {
        c.repair(mine * size);
        c.wear((mine * size) / c.armor.length, 'armor');
      } else {
        c.wear(-mine * size);
        c.repair((-mine * size) / Math.max(1, c.armor.length), 'armor');
      }
    },
  ],

  // ── BK·: good to the Least ────────────────────────────────────────────────
  [
    'BKB',
    'Óbolo da Viúva',
    'Duo Minuta',
    'Quanto menos mana lhe restar depois de conjurar, mais cura: 3 com a reserva cheia, 16 com ela vazia.',
    'A viúva deu mais que todos, porque deu da sua pobreza.',
    'Dá tudo de uma vez: gasta a mana inteira e cura a cada aliado um décimo dela.',
    6,
    16,
    (c) => {
      if (c.inv) {
        const all = c.mana;
        c.addMana(-all);
        for (const f of c.folk(10)) c.heal(f, all / 10);
        return;
      }
      c.heal(c.me, Math.max(3, 16 - c.mana / 7));
    },
  ],
  [
    'BKC',
    'Anjos dos Pequeninos',
    'Angeli Parvulorum',
    'Por 60 s, os filhotes e crianças a até 14 blocos quase não sofrem dano; quem ferir um deles fica lento e à vista.',
    'Não desprezeis nenhum destes pequeninos: os seus anjos veem a face do Pai.',
    'O pequeno é que o protege: com um filhote a 5 blocos, você ganha Resistência.',
    14,
    45,
    (c) => {
      const little = (r: number): Being[] => [...c.beasts(r), ...c.folk(r)].filter((e) => e.isBaby);
      c.every(2, 30, () => {
        if (c.inv) return little(5).length > 0 && c.fx(c.me, 'resistance', 3, 2);
        for (const e of little(14)) c.fx(e, 'resistance', 3, 4);
        return true;
      });
      if (c.inv) return;
      c.when('wound', 60, (ev) => {
        if (!ev.e?.isBaby) return;
        c.fx(ev.by, 'slowness', 8, 4);
        c.title(ev.by, '§cFeriu um pequenino', 8);
      });
    },
  ],
  [
    'BKD',
    'Orvalho',
    'Ros Caeli',
    'Por 3 min, a céu aberto e sem sol (noite ou aurora), gotas mínimas o curam: meio ponto a cada 4 s.',
    'O céu também dá o pouco, em silêncio, enquanto se dorme.',
    'Junta o orvalho: enche um caldeirão a até 5 blocos, um nível por conjuração.',
    7,
    60,
    (c) => {
      if (c.inv) {
        const pot = c.find('cauldron', 5, c.at, 1)[0];
        const level = pot ? Number(c.state(pot, 'fill_level') ?? 0) : 6;
        if (!pot || level >= 6) return c.fail('Falta caldeirão com espaço.');
        return void c.setState(pot, 'fill_level', level + 2);
      }
      c.every(4, 45, () => {
        if (!c.isDay && c.skylight(up(c.at)) >= 14) c.heal(c.me, 0.5);
      });
    },
  ],
  [
    'BKE',
    'Pão de Cada Dia',
    'Panis Quotidianus',
    'Por 5 min, sua fome nunca desce abaixo de 7: o que faltar é dado, só até aí.',
    'Pede-se o pão de hoje, não o celeiro: o pouco que basta ao homem.',
    'Contenta-se com menos: por 5 min a comida sacia só 1, mas cada refeição cura 3.',
    12,
    240,
    (c) => {
      if (c.inv) {
        c.when('eat', 300, () => {
          c.heal(c.me, 3);
          c.feed(-3);
        });
        return;
      }
      c.every(5, 60, () => c.food < 7 && c.feed(7 - c.food));
    },
  ],
  [
    'BKF',
    'Males Breves',
    'Mala Brevia',
    'Por 40 s, todo efeito nocivo que chega a você dura só 1 segundo.',
    'Diminui o mal na imaginação: a tribulação é leve e passageira.',
    'Todo efeito nocivo que chega é barrado, mas custa 2 de vida.',
    13,
    40,
    (c) => {
      const bad = /poison|wither|slowness|weakness|blind|dark|fatigue|hunger|nausea|levit/;
      c.when('effect', 40, (ev) => {
        if (!bad.test(ev.type)) return;
        ev.stop();
        if (c.inv) c.bleed(2);
        else c.fx(c.me, ev.type, 1);
      });
    },
  ],
  [
    'BKG',
    'Amigo das Abelhas',
    'Amicus Apium',
    'Acalma as abelhas a até 12 blocos, cura-as, e cada uma, até três, deixa um favo.',
    'Entre os animais, dos menores vem a doçura.',
    'Pede que elas o defendam: vão contra o inimigo mirado, até quatro.',
    9,
    120,
    (c) => {
      const bees = [...c.beasts(12), ...c.foes(12), ...c.folk(12)].filter((e) =>
        e.typeId.endsWith('bee'),
      );
      if (bees.length === 0) return c.fail('Nenhuma abelha por perto.');
      bees.slice(0, c.inv ? 4 : 12).forEach((b, i) => {
        c.heal(b, 10);
        if (c.inv) c.provoke(b, c.foe());
        else if (i < 3) c.item('honeycomb', b.location);
      });
    },
  ],
  [
    'BKH',
    'Do Tronco Seco, um Renovo',
    'Virga de Radice',
    'Revive o que quase morreu a até 6 blocos: arbusto seco vira muda, terra infértil volta a ter grama.',
    'Resta uma raiz mínima, e dela a bondade faz brotar.',
    'Poda: tira uma folha de cada quatro das árvores a até 5 blocos, e o que cai vira muda, até duas.',
    11,
    24,
    (c) => {
      if (c.inv) {
        const leaves = c.find('leaf', 5, up(c.at, 3), 48).filter((_, i) => i % 4 === 0);
        const first = leaves[0];
        if (!first) return c.fail('Não há o que podar.');
        const kind = bare(c.type(first)).replace(/_leaves.*/, '_sapling');
        for (const p of leaves) c.wipe(p);
        return c.item(kind, first, 2);
      }
      const dry = c.find(['minecraft:deadbush'], 6, c.at, 8);
      const poor = c.find(['minecraft:coarse_dirt'], 6, c.at, 24).filter((p) => c.free(up(p)));
      if (dry.length + poor.length === 0) return c.fail('Nada aqui está seco.');
      for (const p of dry) c.turn(p, 'oak_sapling');
      for (const p of poor) c.turn(p, 'grass_block');
    },
  ],
  [
    'BKI',
    'Ao Pé do Fogo',
    'Iuxta Ignem Parvum',
    'Por 60 s, junto de qualquer chama pequena (tocha, fogueira, vela, a 4 blocos), você e os aliados curam 1 a cada 3 s.',
    'Do elemento terrível, a porção mínima é lareira.',
    'Leva a brasa consigo: por 60 s, onde não houver chama, você não sente frio nem fogo.',
    10,
    45,
    (c) =>
      c.every(3, 20, () => {
        const hearth = c.find('light', 4, c.at, 1).length > 0;
        if (c.inv) return hearth || c.fx(c.me, 'fire_resistance', 4);
        if (hearth) for (const f of c.folk(5)) c.heal(f, 1);
        return true;
      }),
  ],
  [
    'BKK',
    'Fiel no Pouco',
    'Fidelis in Minimo',
    'Por 5 min, conta seus pequenos atos: quebrar, pôr, fabricar, comer. A cada vinte, restaura vida, fome e 30 de mana.',
    'Quem é fiel no pouco será posto sobre o muito.',
    'Conta o que você não faz: cada minuto sem golpear ninguém dá 8 de experiência.',
    10,
    200,
    (c) => {
      if (c.inv) {
        let clean = 0;
        c.when('strike', 300, () => {
          clean = 0;
        });
        return c.every(10, 30, () => {
          clean += 1;
          if (clean % 6 === 0) c.xp(8);
        });
      }
      let acts = 0;
      const act = (): void => {
        acts += 1;
        if (acts % 20 !== 0) return;
        c.heal(c.me, 20);
        c.feed(10);
        c.addMana(30);
        c.say('Fiel no pouco.');
      };
      for (const deed of ['mine', 'place', 'craft', 'eat'] as const) c.when(deed, 300, act);
    },
  ],
];
