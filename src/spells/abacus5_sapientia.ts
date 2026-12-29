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
  share,
  square,
  up,
  type Vec,
} from '../domain/arcana.js';

const CROPS = /^(wheat|carrots|potatoes|beetroot|nether_wart)$/;
/** Worth of metals and gems, from coal upwards, for the philosopher's stone. */
const WORTH: Readonly<Record<string, number>> = {
  coal: 1,
  copper_ingot: 2,
  redstone: 2,
  iron_ingot: 4,
  lapis_lazuli: 4,
  quartz: 4,
  gold_ingot: 8,
  emerald: 16,
  diamond: 32,
};
const RUNGS = ['coal', 'copper', 'iron', 'lapis', 'redstone', 'gold', 'diamond'];

/**
 * Abacus 5, Sapientia (F··): to know, to measure, to foresee, to transmute.
 * Middle letter: by which logic. Last letter: about whom or what.
 */
export const ABACUS_5: readonly SpellScript[] = [
  // ── FB·: knowing by Difference ────────────────────────────────────────────
  [
    'FBB',
    'Escolha de Salomão',
    'Electio Salomonis',
    'Você tem 5 s para pedir: olhando para o alto, sabedoria (15 de experiência); para baixo, riqueza (6 pepitas de ouro); agachado, vida (8). Quem pede sabedoria recebe também as outras.',
    'Deus disse: pede o que queres. E Salomão soube distinguir o melhor.',
    'Pede pelo outro: o aliado mais próximo recebe cura 8, Força e Velocidade por 20 s.',
    18,
    180,
    (c) => {
      if (c.inv) {
        const f = c.folk(12)[1];
        if (!f) return c.fail('Não há por quem pedir.');
        c.heal(f, 8);
        c.fx(f, 'strength', 20);
        return c.fx(f, 'speed', 20);
      }
      c.say('Pede o que queres.');
      c.after(5, () => {
        const wise = c.look.y > 0.6;
        if (wise) c.xp(15);
        if (wise || c.look.y < -0.6) c.give('gold_nugget', 6);
        if (wise || c.sneak) c.heal(c.me, 8);
        c.say(wise ? 'Pediste bem.' : 'Assim seja.');
      });
    },
  ],
  [
    'FBC',
    'Discernir o Disfarce',
    'Discernere Larvam',
    'Desmascara a até 16 blocos: criaturas invisíveis voltam a ser vistas, baús-armadilha e pedras infestadas são apontados por 10 s.',
    'O mal se disfarça de anjo de luz; quem conhece os anjos não se engana.',
    'Disfarça os seus: você e os aliados a até 5 blocos somem enquanto ninguém atacar, por 20 s.',
    11,
    20,
    (c) => {
      if (c.inv) {
        const band = c.folk(5);
        for (const f of band) c.fx(f, 'invisibility', 20);
        return c.when('strike', 20, () => {
          for (const f of band) c.unfx(f, 'invisibility');
          c.end();
        });
      }
      let hidden = 0;
      for (const e of c.foes(16)) if (c.unfx(e, 'invisibility')) hidden += 1;
      const traps = c.find(
        [
          'minecraft:trapped_chest',
          'minecraft:infested_stone',
          'minecraft:infested_cobblestone',
          'minecraft:infested_deepslate',
          'minecraft:infested_stone_bricks',
        ],
        10,
        c.at,
        10,
      );
      c.say(`${hidden} oculto(s), ${traps.length} engano(s) na pedra.`);
      if (traps.length > 0) {
        c.every(2, 5, () => {
          for (const p of traps) c.beam('smoke', c.at, p);
        });
      }
    },
  ],
  [
    'FBD',
    'A Sombra de Tales',
    'Umbra Thaletis',
    'De dia, mede o que você mira, a até 40 blocos: distância, altura da construção ou da encosta e altitude do topo.',
    'Tales mediu a pirâmide pela sombra: o sol distingue as grandezas para quem sabe olhar.',
    'De noite, mede para baixo: a fundura do poço ou do penhasco à sua frente.',
    5,
    3,
    (c) => {
      if (c.isDay === c.inv) return c.fail(c.inv ? 'Espere a noite.' : 'Falta o sol.');
      const p = c.inv ? c.ahead(1) : c.gaze(40);
      if (!p) return c.fail('Mire o que medir.');
      let h = 0;
      if (c.inv) {
        while (h < 60 && c.free(up(p, -h - 1))) h += 1;
        return c.say(`Fundura: ${h} bloco(s).`);
      }
      while (h < 60 && !c.free(up(p, h))) h += 1;
      let low = 0;
      while (low < 60 && !c.free(up(p, -low))) {
        if (c.is(up(p, -low), 'soil') && low > 0) break;
        low += 1;
      }
      c.say(
        `Distância ${Math.round(dist(p, c.at))}, altura ${h + low - 1}, topo em ${p.y + h - 1}.`,
      );
      return undefined;
    },
  ],
  [
    'FBE',
    'Triagem',
    'Discretio Aegrotorum',
    'Examina os aliados a até 16 blocos e gasta o remédio onde é preciso: quem está abaixo de um terço da vida cura 9, abaixo de dois terços cura 4, os demais nada, e devolve 3 de mana por cada são.',
    'O bom médico distingue o que é urgente do que só dói.',
    'Diz a condição de cada um, sem curar ninguém, e quase não custa.',
    13,
    14,
    (c) => {
      const ward = c.folk(16);
      if (c.inv) {
        c.addMana(10);
        return c.tell(
          ward.map((f) => `${bare(f.typeId)} ${Math.round(share(f) * 100)}%`).join(', '),
        );
      }
      let sound = 0;
      for (const f of ward) {
        const s = share(f);
        if (s < 0.34) c.heal(f, 9);
        else if (s < 0.67) c.heal(f, 4);
        else sound += 1;
      }
      if (sound === ward.length) return c.fail('Todos estão sãos.');
      c.addMana(Math.min(9, sound * 3));
    },
  ],
  [
    'FBF',
    'Bestiário',
    'Bestiarium',
    'Registra a criatura mirada no seu bestiário, para sempre. Espécie nova dá 10 de experiência; a cada dez espécies, mais 40.',
    'A imaginação guarda uma figura para cada bicho e não confunde uma com a outra.',
    'Lê o bestiário: quantas espécies você já registrou e quais as últimas.',
    5,
    3,
    (c) => {
      const known = String(c.recall('especies') ?? '')
        .split(' ')
        .filter(Boolean);
      if (c.inv)
        return c.tell(
          `${known.length} espécie(s). Últimas: ${known.slice(-6).join(', ') || 'nenhuma'}.`,
        );
      const kind = c.aim && bare(c.aim.typeId);
      if (!kind) return c.fail('Mire uma criatura.');
      if (known.includes(kind)) return c.fail(`${kind} já está no livro.`);
      known.push(kind);
      c.store('especies', known.join(' '));
      c.xp(known.length % 10 === 0 ? 50 : 10);
      c.say(`${known.length}ª espécie: ${kind}.`);
    },
  ],
  [
    'FBG',
    'Provar Antes',
    'Praegustare',
    'Por 5 min, comida ruim não lhe faz mal: carne podre, frango cru, batata venenosa e olho de aranha saciam sem doença.',
    'O paladar é o primeiro juiz: separa na comida o que nutre do que envenena.',
    'A comida ruim vira remédio amargo: cura 4 cada vez, e a doença vem do mesmo jeito.',
    9,
    120,
    (c) => {
      const foul = /rotten_flesh|^minecraft:chicken$|poisonous_potato|spider_eye|pufferfish/;
      c.when('eat', 300, (ev) => {
        if (!foul.test(ev.type)) return;
        if (c.inv) return c.heal(c.me, 4);
        c.after(0.5, () => {
          for (const ill of ['hunger', 'poison', 'nausea']) c.unfx(c.me, ill);
        });
      });
    },
  ],
  [
    'FBH',
    'Botica do Campo',
    'Herbarium',
    'Cada espécie de flor a até 6 blocos lhe dá, por 20 s, a virtude que tem: papoula, visão; margarida, regeneração; escovinha, salto; alho, resistência ao fogo; dente-de-leão, saciedade; orquídea, saciedade; tulipa, força.',
    'Cada erva tem virtude própria, e o boticário as sabe distinguir.',
    'As mesmas flores contra o inimigo mirado: lírio envenena, rosa do definhamento consome, tulipa enfraquece, orquídea cega, as demais atordoam.',
    11,
    25,
    (c) => {
      const kinds = new Set(c.find('flower', 6, c.at, 60).map((p) => bare(c.type(p))));
      if (kinds.size === 0) return c.fail('Não há flores por perto.');
      const e = c.foe();
      if (c.inv && !e) return c.fail('Mire a quem dar a beber.');
      const good: Record<string, string> = {
        poppy: 'night_vision',
        oxeye_daisy: 'regeneration',
        cornflower: 'jump_boost',
        allium: 'fire_resistance',
        dandelion: 'saturation',
        blue_orchid: 'saturation',
      };
      const ill: Record<string, string> = {
        lily_of_the_valley: 'poison',
        wither_rose: 'wither',
        blue_orchid: 'blindness',
      };
      for (const k of kinds) {
        const tulip = k.includes('tulip');
        if (c.inv) c.fx(e, tulip ? 'weakness' : (ill[k] ?? 'slowness'), 12, 2);
        else if (good[k] === 'saturation') c.feed(3);
        else c.fx(c.me, tulip ? 'strength' : (good[k] ?? 'speed'), 20);
      }
      c.say(`${kinds.size} virtude(s).`);
    },
  ],
  [
    'FBI',
    'Bateia',
    'Aurum Lavare',
    'Junto da água, lava o cascalho e a areia a até 2 blocos do ponto mirado: some a terra e ficam pederneiras, pepitas de ferro e, a cada sete blocos, uma de ouro.',
    'A água separa o pesado do leve: é assim que se conhece o ouro.',
    'Lava a lama e a terra: cada quatro blocos rendem uma bola de argila.',
    11,
    8,
    (c) => {
      if (c.find('water', 6, c.spot, 1).length === 0) return c.fail('Falta água por perto.');
      const bed = c.find(c.inv ? 'soil' : 'sand', 2, c.spot, 28);
      if (bed.length === 0)
        return c.fail(c.inv ? 'Falta terra ali.' : 'Falta cascalho ou areia ali.');
      bed.forEach((p, i) => {
        if (!c.wipe(p)) return;
        const n = i + 1;
        if (c.inv) {
          if (n % 4 === 0) c.item('clay_ball', p);
        } else if (n % 7 === 0) c.item('gold_nugget', p);
        else if (n % 3 === 0) c.item('iron_nugget', p, 2);
        else if (n % 2 === 0) c.item('flint', p);
      });
    },
  ],
  [
    'FBK',
    'Perito',
    'Artis Peritus',
    'Avalia o que você segura e veste, diz quantos usos restam a cada peça e conserta 14 pontos da pior.',
    'Quem conhece o instrumento sabe, entre dez, qual vai quebrar primeiro.',
    'Avalia o que há nos baús a até 5 blocos: diz quais metais e gemas estão guardados e quantos.',
    10,
    10,
    (c) => {
      if (c.inv) {
        const sum = new Map<string, number>();
        for (const b of c.find('chest', 5, c.at, 8)) {
          for (const i of c.inside(b)) {
            const kind = bare(i.typeId);
            if (kind in WORTH) sum.set(kind, (sum.get(kind) ?? 0) + i.amount);
          }
        }
        if (sum.size === 0) return c.fail('Nenhum metal ou gema guardado aqui.');
        return c.tell([...sum].map(([k, n]) => `${k} ${n}`).join(', '));
      }
      const pieces = [c.hand, ...c.armor].filter((h) => h !== null && h.maxDurability > 0);
      if (pieces.length === 0) return c.fail('Nada que se gaste.');
      const left = (h: (typeof pieces)[number]): number => (h ? h.maxDurability * (1 - h.wear) : 0);
      c.tell(pieces.map((h) => `${bare(h?.typeId ?? '')}: ${Math.round(left(h))} usos`).join(', '));
      c.repair(14, 'worst');
      return undefined;
    },
  ],

  // ── FC·: knowing by Concordance ───────────────────────────────────────────
  [
    'FCB',
    'Concordância',
    'Concordia Verborum',
    'Por 90 s, cada feitiço que você conjurar devolve 7 de mana por letra em comum com o feitiço anterior.',
    'Nas Escrituras uma palavra chama a outra: quem as põe em acordo encontra mais do que buscava.',
    'Discordância fecunda: cada feitiço sem nenhuma letra em comum com o anterior dá 8 de experiência.',
    13,
    80,
    (c) => {
      let last = c.inv ? '' : 'FCB';
      c.when('cast', 90, (ev) => {
        const code = ev.type.replace(/^T/, '');
        const shared = [...new Set(code)].filter((l) => last.includes(l)).length;
        if (c.inv && last && shared === 0) c.xp(8);
        if (!c.inv && shared > 0) c.addMana(shared * 7);
        last = code;
      });
    },
  ],
  [
    'FCC',
    'Notícias do Companheiro',
    'Nuntii de Socio',
    'Por 60 s, a cada 5 s, diz como está o aliado mais afastado a até 48 blocos: vida, luz do lugar e inimigos em volta dele.',
    'Os anjos se dizem tudo sem voz, a qualquer distância.',
    'Notícias do outro lado: diz o que cerca o inimigo mirado, e quantos virão com ele.',
    8,
    50,
    (c) => {
      const f = c.inv ? c.foe(32) : c.folk(48).slice(1).at(-1);
      if (!f) return c.fail('Não há de quem ter notícia.');
      c.every(5, 12, () => {
        const n = c.now(f);
        if (!n) {
          c.say('Sem notícias.');
          return false;
        }
        const near = c.foes(10, n.location).filter((e) => e.id !== n.id).length;
        c.say(
          `${bare(n.typeId)}: vida ${Math.round(share(n) * 100)}%, luz ${c.light(n.location)}, ${near} inimigo(s) perto`,
        );
        return true;
      });
      return undefined;
    },
  ],
  [
    'FCD',
    'Almanaque',
    'Almanach',
    'Dá por 60 s o dom da fase da lua de hoje: cheia, Força; minguantes, Resistência, Salto e Regeneração; nova, Invisibilidade; crescentes, Visão Noturna, Velocidade e Pressa.',
    'O almanaque põe de acordo o céu e a obra: cada lua tem o seu trabalho.',
    'Segue a hora em vez da lua: oito dons ao longo do dia, um a cada três horas.',
    14,
    70,
    (c) => {
      const gifts = [
        'strength',
        'resistance',
        'jump_boost',
        'regeneration',
        'invisibility',
        'night_vision',
        'speed',
        'haste',
      ];
      const i = c.inv ? Math.floor(c.time / 3000) : c.moon;
      const gift = gifts[i % 8] ?? 'speed';
      c.fx(c.me, gift, 60, gift === 'invisibility' || gift === 'night_vision' ? 1 : 2);
      c.say(`${c.inv ? 'Hora' : 'Lua'} ${(i % 8) + 1}: ${gift}`);
    },
  ],
  [
    'FCE',
    'A Quatro Mãos',
    'Quattuor Manibus',
    'Por 3 min, fabricar com alguém a até 6 blocos rende mais: cada terceiro objeto sai em dobro. Metal, gema e bloco deles não se copiam.',
    'Dois saberes de acordo na mesma mesa valem mais que a soma.',
    'Oficina silenciosa: fabricar sem ninguém a 12 blocos devolve 5 de mana por objeto.',
    11,
    120,
    (c) => {
      let made = 0;
      c.when('craft', 180, (ev) => {
        const company = c.folk(c.inv ? 12 : 6).length > 1;
        if (company === c.inv) return;
        if (c.inv) return c.addMana(5);
        made += 1;
        if (made % 3 === 0 && !precious(ev.type)) c.give(ev.type);
      });
    },
  ],
  [
    'FCF',
    'A Cor do Lugar',
    'Color Loci',
    'Por 90 s, parado e encostado a uma parede, você some da vista: o corpo toma a cor da pedra. Um passo desfaz, parar refaz.',
    'A imagem concorda com o fundo, e o olho não a separa dele.',
    'Some entre as folhas e o mato alto, mesmo andando.',
    12,
    70,
    (c) => {
      let last = c.at;
      c.every(1, 90, () => {
        const still = dist(c.at, last) < 0.2;
        last = c.at;
        const wall = SIDES.some((s) => !c.free(plus(c.at, s.x, 1, s.z)));
        const bush = [...c.find('plant', 1, c.at, 1), ...c.find('leaf', 1, c.at, 1)].length > 0;
        if (c.inv ? bush : still && wall) c.fx(c.me, 'invisibility', 2);
      });
    },
  ],
  [
    'FCG',
    'Conversa com o Bicho',
    'Colloquium cum Bestia',
    'O animal mirado lhe conta o que sabe: água e perigo mais próximos e o que ele quer comer. Se você tiver esse alimento, ele come, cura-se por inteiro e você ganha 5 de experiência.',
    'Francisco falava com as aves porque concordava com elas.',
    'Você é que conta: ele entende o perigo e foge do inimigo mais próximo dele, mais veloz por 20 s.',
    8,
    8,
    (c) => {
      const pet = c.aim && !c.aim.isHostile && !c.aim.isPlayer ? c.aim : c.beasts(6)[0];
      if (!pet) return c.fail('Mire um animal.');
      const threat = c.foes(24, pet.location)[0];
      if (c.inv) {
        c.fx(pet, 'speed', 20, 2);
        return threat ? c.push(pet, threat.location, 1.4) : c.pull(pet, c.at, 1);
      }
      const likes: readonly (readonly [RegExp, string])[] = [
        [/cow|sheep|goat|mooshroom/, 'wheat'],
        [/chicken|parrot/, 'wheat_seeds'],
        [/pig|rabbit/, 'carrot'],
        [/wolf|dog/, 'beef'],
        [/cat|ocelot|dolphin|bear/, 'cod'],
        [/horse|donkey|mule/, 'apple'],
      ];
      const food = likes.find(([kind]) => kind.test(pet.typeId))?.[1] ?? 'wheat';
      const water = c.find('water', 10, pet.location, 1)[0];
      const metres = (p: Vec | undefined): string =>
        p ? `a ${Math.round(dist(p, c.at))} m` : 'longe';
      c.tell(`Água ${metres(water)}. Perigo ${metres(threat?.location)}. Quer ${food}.`);
      if (!c.take(food)) return;
      c.heal(pet, 40);
      c.xp(5);
    },
  ],
  [
    'FCH',
    'Consórcio',
    'Consortium Plantarum',
    'Cada planta de cultivo a até 7 blocos que tenha ao lado outra de espécie diferente avança dois estágios.',
    'Milho, feijão e abóbora: as que se ajudam crescem juntas.',
    'Cada planta que tenha ao lado só iguais a si avança um.',
    14,
    26,
    (c) => {
      const crops = c.find('crop', 7, c.at, 60);
      let n = 0;
      for (const p of crops) {
        const kind = c.type(p);
        const near = SIDES.map((s) => c.type(plus(p, s.x, 0, s.z))).filter((t) =>
          CROPS.test(bare(t)),
        );
        const mixed = near.some((t) => t !== kind);
        if (c.inv ? !mixed && near.length > 0 : mixed) if (c.ripen(p, c.inv ? 1 : 2)) n += 1;
      }
      if (n === 0) c.fail(c.inv ? 'Não há fileiras iguais a crescer.' : 'Falta quem se ajude.');
    },
  ],
  [
    'FCI',
    'Liga',
    'Metallorum Coniunctio',
    'Funde da mochila uma barra de ferro com uma de cobre ou de ouro e veste com a liga a sua armadura: 45 pontos em cada peça.',
    'Dois metais moles, de acordo, fazem um duro.',
    'Funde cobre com carvão e endurece a ferramenta da mão: 70 pontos.',
    11,
    12,
    (c) => {
      const pair = c.inv
        ? (['copper_ingot', 'coal'] as const)
        : c.count('minecraft:copper_ingot') > 0
          ? (['iron_ingot', 'copper_ingot'] as const)
          : (['iron_ingot', 'gold_ingot'] as const);
      if (pair.some((m) => c.count(`minecraft:${m}`) === 0)) {
        return c.fail(`A liga pede ${pair.join(' e ')}.`);
      }
      for (const m of pair) c.take(m);
      c.repair(c.inv ? 70 : 45, c.inv ? 'hand' : 'armor');
      c.sound('random.anvil_use', 1.1);
    },
  ],
  [
    'FCK',
    'A Ferramenta Certa',
    'Instrumentum Idoneum',
    'Por 90 s, usar em cada matéria a ferramenta que lhe convém (picareta na pedra, pá na terra, machado no tronco) aumenta a Pressa a cada matéria diferente, até o terceiro grau.',
    'Saber é pôr de acordo a coisa e o instrumento.',
    'Tirar proveito do erro: cada bloco quebrado com a ferramenta errada ensina 2 de experiência.',
    12,
    75,
    (c) => {
      const pairs = [
        ['pickaxe', /stone|ore|slate|andesite|diorite|granite|tuff|rack|brick/],
        ['shovel', /dirt|grass|sand|gravel|clay|mud|snow/],
        ['axe', /log|planks|stem|wood|pumpkin/],
        ['hoe', /leaves|hay|moss|wart_block/],
      ] as const;
      const done = new Set<string>();
      c.when('mine', 90, (ev) => {
        const tool = /pickaxe|shovel|axe|hoe/.exec(c.hand?.typeId ?? '')?.[0];
        const right = pairs.find(([, stuff]) => stuff.test(ev.type))?.[0];
        if (!tool || !right) return;
        if (c.inv) return tool !== right ? c.xp(2) : undefined;
        if (tool !== right) return;
        done.add(right);
        c.fx(c.me, 'haste', 12, Math.min(3, done.size));
      });
    },
  ],

  // ── FD·: knowing by Contrariety ───────────────────────────────────────────
  [
    'FDB',
    'Douta Ignorância',
    'Docta Ignorantia',
    'Quanto menos experiência você tiver, mais mana recebe: 60 no nível zero, 2 a menos por nível, nunca menos de 8.',
    'Saber que não se sabe é o começo de poder receber.',
    'Quem muito tem, muito pode dar: gasta 12 de experiência e recebe 1 de vida por nível, até 20.',
    4,
    180,
    (c) => {
      if (!c.inv) return c.addMana(Math.max(8, 60 - c.level * 2));
      if (c.level < 3) return c.fail('Você ainda não tem de onde tirar.');
      c.xp(-12);
      c.heal(c.me, Math.min(20, c.level));
    },
  ],
  [
    'FDC',
    'Olhos nas Costas',
    'Oculi in Tergo',
    'Por 2 min, quando um inimigo chega a 6 blocos pelas suas costas, um toque o avisa, e ele perde o ímpeto por 2 s.',
    'Os querubins têm olhos por todos os lados: veem também o contrário do que olham.',
    'Quem estiver à sua frente, olhado de face, é que perde o ímpeto por 1 s.',
    12,
    80,
    (c) => {
      const warned = new Set<string>();
      c.every(1, 120, () => {
        const seen = new Set<string>();
        for (const e of c.foes(6)) {
          const x = e.location.x - c.at.x;
          const z = e.location.z - c.at.z;
          const facing = (x * c.look.x + z * c.look.z) / Math.max(0.5, Math.hypot(x, z));
          if (c.inv ? facing < 0.9 : facing > -0.2) continue;
          seen.add(e.id);
          if (warned.has(e.id)) continue;
          c.halt(e);
          c.fx(e, 'slowness', c.inv ? 1 : 2, 6);
          if (!c.inv) {
            c.sound('note.bass', 0.7);
            c.say(`Atrás: ${bare(e.typeId)}`);
          }
        }
        warned.clear();
        for (const id of seen) warned.add(id);
      });
    },
  ],
  [
    'FDD',
    'Carta das Trevas',
    'Tabula Tenebrarum',
    'Mostra por 20 s, com fumaça, os lugares a até 9 blocos tão escuros que ali podem nascer monstros, e diz quantos são.',
    'Conhece-se a luz pelo contrário dela: o mapa que importa é o do escuro.',
    'Mostra os lugares claros e secos, onde se pode dormir sem susto.',
    7,
    12,
    (c) => {
      const spots: Vec[] = [];
      for (const r of [2, 4, 6, 9]) {
        for (const p of ring(c.at, r, 8)) {
          const g = c.ground(p, 3);
          if (g && (c.inv ? c.light(g) > 9 : c.light(g) === 0)) spots.push(g);
        }
      }
      if (spots.length === 0)
        return c.fail(c.inv ? 'Não há lugar claro aqui.' : 'Aqui não há trevas.');
      c.say(`${spots.length} lugar(es).`);
      c.every(2, 10, (beat) => {
        for (let i = beat % 2; i < spots.length; i += 2)
          c.spark(c.inv ? 'star' : 'smoke', spots[i]);
      });
    },
  ],
  [
    'FDE',
    'Atalho',
    'Via Compendiaria',
    'Abre um túnel reto, de 2 de altura, dos seus pés ao ponto mirado, até 12 blocos, só por pedra e terra. Gasta a ferramenta.',
    'O homem esperto não dá a volta: vai contra a montanha e passa.',
    'Fecha o túnel atrás de você com a pedra que carrega, até 6 blocos.',
    17,
    12,
    (c) => {
      let n = 0;
      if (c.inv) {
        for (let d = 2; d <= 7; d += 1) {
          for (const h of [0, 1]) {
            const p = c.ahead(-d, h);
            if (c.free(p) && c.take('cobblestone') && c.turn(p, 'cobblestone')) n += 1;
          }
        }
        return n > 0 ? undefined : c.fail('Falta pedregulho ou falta túnel.');
      }
      const goal = c.spot;
      const from = cell(c.at);
      const steps = Math.min(12, Math.ceil(dist(from, goal)));
      for (let i = 1; i <= steps; i += 1) {
        const p = mid(from, goal, i / Math.max(1, dist(from, goal)));
        for (const h of [0, 1]) {
          const q = up(cell(p), h);
          if ((c.is(q, 'stone') || c.is(q, 'soil') || c.is(q, 'sand')) && c.dig(q)) n += 1;
        }
      }
      if (n === 0) return c.fail('O caminho já está aberto.');
      c.wear(Math.ceil(n / 3));
      return undefined;
    },
  ],
  [
    'FDF',
    'Enigma da Esfinge',
    'Aenigma Sphingis',
    'A esfinge faz uma pergunta. Em 12 s, agache-se para dizer que é verdade, pule para dizer que é falso. Acertar dá 14 de experiência e 20 de mana; errar tira 10 de mana.',
    'Verdadeiro e falso são contrários, e a imaginação gosta de vestir um com a roupa do outro.',
    'A pergunta vai para o inimigo mirado, que não sabe responder: fica parado a pensar por 8 s.',
    6,
    25,
    (c) => {
      if (c.inv) {
        const e = c.foe();
        if (!e) return c.fail('A quem perguntar?');
        c.title(e, '§e?', 8);
        c.halt(e);
        return c.fx(e, 'slowness', 8, 9);
      }
      const riddles: readonly (readonly [string, boolean])[] = [
        ['A Arte de Lúlio tem nove princípios absolutos.', true],
        ['Na Figura A, a letra K é a Vontade.', false],
        ['A Figura quarta tem três círculos.', true],
        ['Raimundo Lúlio nasceu em Paris.', false],
        ['O ouro se minera com picareta de pedra.', false],
        ['Creepers fogem de gatos.', true],
        ['A água apaga o fogo do Nether.', false],
        ['Sete vezes oito são cinquenta e seis.', true],
        ['A Lua cheia volta a cada oito noites.', true],
        ['O trigo cresce sem luz nenhuma.', false],
        ['Diferença, Concordância e Contrariedade abrem a Figura T.', true],
        ['A letra C é a Magnitude.', true],
        ['Endermen gostam de água.', false],
        ['Um baú grande tem 54 lugares.', true],
      ];
      const pick = riddles[Math.floor(Math.random() * riddles.length)];
      if (!pick) return;
      c.tell(`${pick[0]} Agachar: verdade. Pular: falso.`);
      const answer = (said: boolean): void => {
        if (said === pick[1]) {
          c.xp(14);
          c.addMana(20);
        } else c.addMana(-10);
        c.say(said === pick[1] ? 'A esfinge se cala.' : 'A esfinge ri.');
        c.end();
      };
      c.when('sneak', 12, () => answer(true));
      c.when('jump', 12, () => answer(false));
    },
  ],
  [
    'FDG',
    'Ouvido de Morcego',
    'Auris Vespertilionis',
    'Por 90 s, ao agachar no escuro (luz abaixo de 7), você ouve o inimigo mais próximo: quanto mais agudo o toque, mais perto ele está, a até 30 blocos.',
    'Onde a vista falha, o ouvido, seu contrário, começa a ver.',
    'O grito é que sai: cada vez que você agacha no escuro, os inimigos a até 6 blocos ficam tontos por 3 s.',
    9,
    60,
    (c) =>
      c.when('sneak', 90, () => {
        if (c.light(c.at) >= 7) return;
        if (c.inv) {
          for (const e of c.foes(6)) {
            c.fx(e, 'nausea', 3);
            c.fx(e, 'slowness', 3, 4);
          }
          return;
        }
        const e = c.foes(30)[0];
        if (!e) return c.say('Silêncio.');
        const d = dist(e.location, c.at);
        c.sound('note.pling', 0.5 + 1.5 * (1 - d / 30));
        c.beam('note', c.at, mid(c.at, e.location, Math.min(1, 3 / Math.max(1, d))));
      }),
  ],
  [
    'FDH',
    'Compostagem',
    'Stercus in Vitam',
    'Transforma em pó de osso o que apodrece na sua mochila: cada carne podre, batata venenosa ou olho de aranha dá um, até 16.',
    'A podridão e o crescimento são contrários, e um alimenta o outro.',
    'Espalha em vez de guardar: cada carne podre amadurece um estágio de quatro plantas ao acaso, a até 6 blocos.',
    9,
    12,
    (c) => {
      const rot = ['rotten_flesh', 'poisonous_potato', 'spider_eye'];
      let n = 0;
      for (const r of rot) {
        const has = Math.min(16 - n, c.count(`minecraft:${r}`));
        if (has > 0 && c.take(r, c.inv ? Math.min(3, has) : has))
          n += c.inv ? Math.min(3, has) : has;
      }
      if (n === 0) return c.fail('Nada podre na mochila.');
      if (!c.inv) return c.give('bone_meal', n);
      const crops = c.find('crop', 6, c.at, 60).filter((p) => !c.ripe(p));
      for (let i = 0; i < n * 4 && crops.length > 0; i += 1) {
        c.ripen(crops.splice(Math.floor(Math.random() * crops.length), 1)[0], 1);
      }
      return undefined;
    },
  ],
  [
    'FDI',
    'Mudança de Estado',
    'Status Mutatio',
    'Aquece o que está a até 2 blocos do ponto mirado e o passa ao seu outro estado: gelo vira água, areia vira vidro, pedregulho vira pedra, argila vira terracota.',
    'O mesmo elemento tem dois rostos contrários, e o calor sabe a passagem.',
    'Esfria: água vira gelo, lava vira obsidiana, magma vira netherrack.',
    16,
    10,
    (c) => {
      const table: Readonly<Record<string, string>> = c.inv
        ? {
            water: 'ice',
            flowing_water: 'ice',
            lava: 'obsidian',
            flowing_lava: 'cobblestone',
            magma: 'netherrack',
          }
        : {
            ice: 'water',
            packed_ice: 'ice',
            sand: 'glass',
            red_sand: 'glass',
            cobblestone: 'stone',
            cobbled_deepslate: 'deepslate',
            clay: 'hardened_clay',
            wet_sponge: 'sponge',
          };
      const found = c.find(
        Object.keys(table).map((k) => `minecraft:${k}`),
        2,
        c.spot,
        24,
      );
      let n = 0;
      for (const p of found) if (c.turn(p, table[bare(c.type(p))] ?? 'stone')) n += 1;
      if (n === 0) return c.fail(c.inv ? 'Nada ali se esfria.' : 'Nada ali se aquece.');
      c.circle(c.inv ? 'snow' : 'flame', c.top, 2);
    },
  ],
  [
    'FDK',
    'Desarmar',
    'Insidias Solvere',
    'Desfaz as armadilhas a até 8 blocos: fios, placas de pressão e dinamite saem do lugar e caem como itens.',
    'O mecanismo pensado contra você se desmonta por quem o entende.',
    'Arma um laço no ponto mirado por 60 s: o primeiro inimigo que passar fica pendurado no ar por 5 s.',
    12,
    12,
    (c) => {
      if (c.inv) {
        const mark = c.top;
        let set = true;
        return c.zone(mark, 1.6, 60, {
          enter: (e) => {
            if (!set || !e.isHostile) return;
            set = false;
            c.fx(e, 'levitation', 2, 2);
            c.after(2, () => c.fx(e, 'slow_falling', 3));
            c.fx(e, 'slowness', 5, 9);
          },
        });
      }
      const traps = c.find(
        [
          'minecraft:trip_wire',
          'minecraft:tripwire_hook',
          'minecraft:tnt',
          'minecraft:stone_pressure_plate',
          'minecraft:wooden_pressure_plate',
          'minecraft:light_weighted_pressure_plate',
          'minecraft:heavy_weighted_pressure_plate',
        ],
        8,
        c.at,
        32,
      );
      let n = 0;
      for (const p of traps) {
        const kind = bare(c.type(p)).replace('trip_wire', 'string');
        if (!c.wipe(p)) continue;
        c.item(kind, p);
        n += 1;
      }
      return n > 0 ? c.say(`${n} peça(s) desarmada(s).`) : c.fail('Nenhuma armadilha por perto.');
    },
  ],

  // ── FE·: knowing by the Beginning ─────────────────────────────────────────
  [
    'FEB',
    'Princípio da Sabedoria',
    'Initium Sapientiae',
    'Por 60 s, cada 3 s ajoelhado (agachado) e de mãos vazias ensina 2 de experiência.',
    'O temor do Senhor é o princípio da sabedoria: começa-se de joelhos e sem nada nas mãos.',
    'De mãos cheias: cada 3 s ajoelhado com um livro na mão devolve 5 de mana.',
    8,
    60,
    (c) =>
      c.every(3, 20, () => {
        if (!c.sneak) return;
        if (!c.inv && c.hand === null) c.xp(2);
        if (c.inv && /book/.test(c.hand?.typeId ?? '')) c.addMana(5);
      }),
  ],
  [
    'FEC',
    'Batedor',
    'Explorator',
    'Um espírito vai adiante de você até o lugar mirado, a até 48 blocos, e conta o que há lá num raio de 9: inimigos, animais, baús, luz.',
    'O anjo vai à frente, e quem parte já sabe o que vai encontrar.',
    'Vai para baixo: conta o que há 16 blocos sob os seus pés.',
    8,
    7,
    (c) => {
      const goal = c.inv ? up(c.at, -16) : c.gaze(48);
      if (!goal) return c.fail('Mire para onde mandá-lo.');
      c.beam('soul', c.at, goal);
      c.after(Math.min(4, dist(c.at, goal) / 12), () => {
        const kinds = c.foes(9, goal).map((e) => bare(e.typeId));
        const boxes = c.find('chest', 8, goal, 4).length;
        const ores = c.inv ? `, ${c.find('ore', 6, goal, 60).length} minério(s)` : '';
        c.tell(
          `Lá há ${kinds.length} inimigo(s)${kinds.length ? ` (${[...new Set(kinds)].join(', ')})` : ''}, ${c.beasts(9, goal).length} animal(is), ${boxes} baú(s)${ores}; luz ${c.light(up(goal))}.`,
        );
      });
    },
  ],
  [
    'FED',
    'Firmamento de Vidas',
    'Firmamentum Viventium',
    'Por 20 s, um mapa pequeno se acende acima da sua cabeça: cada ser a até 40 blocos é uma estrela no seu lugar, chama para inimigo, folha para animal, coração para aliado.',
    'As estrelas foram o primeiro mapa.',
    'O mapa se desenha no chão, à sua frente, e só com os inimigos.',
    12,
    25,
    (c) =>
      c.every(1, 20, () => {
        const heart = c.inv ? c.ahead(3, 0.2) : up(c.at, 3.2);
        const plot = (e: Being, kind: 'flame' | 'leaf' | 'heart'): void =>
          c.spark(
            kind,
            plus(
              heart,
              (e.location.x - c.at.x) / 20,
              (e.location.y - c.at.y) / 40,
              (e.location.z - c.at.z) / 20,
            ),
          );
        c.spark('star', heart);
        for (const e of c.foes(40).slice(0, 5)) plot(e, 'flame');
        if (c.inv) return;
        for (const e of c.beasts(40).slice(0, 1)) plot(e, 'leaf');
        for (const e of c.folk(40).slice(1, 2)) plot(e, 'heart');
      }),
  ],
  [
    'FEE',
    'Curiosidade',
    'Studiositas',
    'Por 4 min, o primeiro bloco de cada tipo que você quebrar ensina 3 de experiência. Repetir o tipo não ensina nada.',
    'O homem começa a saber quando se espanta com o que é novo.',
    'O primeiro objeto de cada tipo que você fabricar ensina 6.',
    9,
    150,
    (c) => {
      const met = new Set<string>();
      c.when(c.inv ? 'craft' : 'mine', 240, (ev) => {
        if (met.has(ev.type)) return;
        met.add(ev.type);
        c.xp(c.inv ? 6 : 3);
        c.say(`${met.size}º: ${bare(ev.type)}`);
      });
    },
  ],
  [
    'FEF',
    'Ideia Súbita',
    'Inventio',
    'Olha o que há na mochila e fabrica, sem bancada, a primeira coisa útil que lhe falta: tochas, pão, escudo, balde, tesoura, arco, escada ou flechas.',
    'A imaginação junta o que estava solto, e nasce a primeira ideia.',
    'Só dá a ideia: diz tudo o que você poderia fabricar com o que carrega.',
    9,
    10,
    (c) => {
      const plans: readonly (readonly [string, number, Readonly<Record<string, number>>])[] = [
        ['torch', 8, { stick: 2, coal: 2 }],
        ['bread', 2, { wheat: 6 }],
        ['shield', 1, { iron_ingot: 1, oak_planks: 6 }],
        ['bucket', 1, { iron_ingot: 3 }],
        ['shears', 1, { iron_ingot: 2 }],
        ['bow', 1, { stick: 3, string: 3 }],
        ['ladder', 3, { stick: 7 }],
        ['arrow', 8, { flint: 2, stick: 2, feather: 2 }],
      ];
      const able = plans.filter(([, , cost]) =>
        Object.entries(cost).every(([k, n]) => c.count(`minecraft:${k}`) >= n),
      );
      if (able.length === 0) return c.fail('Com isso, nada me ocorre.');
      if (c.inv) return c.tell(`Você poderia fazer: ${able.map(([k]) => k).join(', ')}.`);
      const [thing, amount, cost] = able.find(([k]) => c.count(`minecraft:${k}`) === 0) ??
        able[0] ??
        plans[0] ?? ['torch', 0, {}];
      for (const [k, n] of Object.entries(cost)) c.take(k, n);
      c.give(thing, amount);
      c.say(`Ideia: ${amount} ${thing}.`);
      return undefined;
    },
  ],
  [
    'FEG',
    'Alquimia do Cobre e Concreto',
    'Transmutatio Cupri',
    'Endurece todo pó de concreto a até 6 blocos do ponto mirado e envelhece um grau cada bloco de cobre: novo, exposto, desgastado, oxidado.',
    'O pó tende à pedra e o cobre ao verde: saber o fim é poder chegar a ele já.',
    'Volta ao princípio: o cobre rejuvenesce um grau.',
    12,
    5,
    (c) => {
      const ages = ['copper_block', 'exposed_copper', 'weathered_copper', 'oxidized_copper'];
      const colors = [
        'white',
        'orange',
        'magenta',
        'light_blue',
        'yellow',
        'lime',
        'pink',
        'gray',
        'light_gray',
        'cyan',
        'purple',
        'blue',
        'brown',
        'green',
        'red',
        'black',
      ];
      let n = 0;
      for (const p of c.find(
        ages.map((a) => `minecraft:${a}`),
        6,
        c.spot,
        32,
      )) {
        const next = ages[ages.indexOf(bare(c.type(p))) + (c.inv ? -1 : 1)];
        if (next && c.turn(p, next)) n += 1;
      }
      if (!c.inv) {
        for (const p of c.find(
          colors.map((k) => `minecraft:${k}_concrete_powder`),
          6,
          c.spot,
          32,
        )) {
          if (c.turn(p, bare(c.type(p)).replace('_powder', ''))) n += 1;
        }
      }
      if (n === 0) c.fail('Não há cobre nem pó de concreto ali.');
    },
  ],
  [
    'FEH',
    'Cruzamento',
    'Hybridatio Florum',
    'Mire uma flor: ela se cruza com a flor de outra espécie mais próxima, a até 4 blocos, e entre as duas nasce uma terceira, conforme as cores dos pais.',
    'Quem entende a semente vê, no princípio, a flor que ainda não há.',
    'Clona: a flor mirada faz nascer duas iguais a si nos blocos livres ao lado.',
    8,
    6,
    (c) => {
      const mother = c.is(c.spot, 'flower') ? c.spot : c.find('flower', 1, c.spot, 1)[0];
      if (!mother) return c.fail('Mire uma flor.');
      const kind = bare(c.type(mother));
      const soil = (p: Vec): boolean => c.free(p) && c.is(up(p, -1), 'soil');
      if (c.inv) {
        const beds = SIDES.map((s) => plus(mother, s.x, 0, s.z))
          .filter(soil)
          .slice(0, 2);
        for (const p of beds) c.turn(p, kind);
        return beds.length > 0 ? undefined : c.fail('Falta terra livre ao lado.');
      }
      const father = c.find('flower', 4, mother, 12).find((p) => bare(c.type(p)) !== kind);
      if (!father) return c.fail('Falta outra espécie por perto.');
      const hue: Record<string, number> = {
        dandelion: 1,
        poppy: 2,
        red_tulip: 2,
        orange_tulip: 3,
        blue_orchid: 4,
        cornflower: 4,
        allium: 5,
        pink_tulip: 6,
        oxeye_daisy: 0,
        azure_bluet: 0,
        white_tulip: 0,
        lily_of_the_valley: 0,
      };
      const both = [hue[kind] ?? 0, hue[bare(c.type(father))] ?? 0].sort((a, b) => a - b).join('');
      const child =
        (
          {
            '12': 'orange_tulip',
            '02': 'pink_tulip',
            '24': 'allium',
            '04': 'azure_bluet',
            '14': 'lily_of_the_valley',
            '01': 'white_tulip',
          } as Record<string, string>
        )[both] ?? 'cornflower';
      const bed = [mid(mother, father), ...SIDES.map((s) => plus(mother, s.x, 0, s.z))]
        .map(cell)
        .find(soil);
      if (!bed || !c.turn(bed, child)) return c.fail('Falta terra livre entre as duas.');
      c.say(`Nasceu: ${child}.`);
      return undefined;
    },
  ],
  [
    'FEI',
    'Matéria-Prima',
    'Materia Prima',
    'Faz a pedra do ponto mirado, 3 por 3, descer um degrau para a matéria de que veio: pedra, pedregulho, cascalho, areia.',
    'No princípio as formas eram mais simples: o alquimista desfaz para poder refazer.',
    'Sobe um degrau: areia, cascalho, pedregulho, pedra.',
    13,
    6,
    (c) => {
      const steps = ['stone', 'cobblestone', 'gravel', 'sand'];
      let n = 0;
      for (const h of [0, -1, 1]) {
        for (const p of square(up(c.spot, h), 1)) {
          const i = steps.indexOf(bare(c.type(p)));
          const next = i < 0 ? undefined : steps[i + (c.inv ? -1 : 1)];
          if (next && c.turn(p, next)) n += 1;
        }
      }
      if (n === 0) c.fail('Nada ali tem degrau a mudar.');
    },
  ],
  [
    'FEK',
    'Inventário',
    'Inventarium',
    'Conta quanto você tem do que está segurando: na mochila e em cada baú a até 10 blocos, e mostra por fios de luz onde está.',
    'Antes de fazer a obra, saber o que se tem.',
    'Diz o que há nos baús a até 10 blocos que você não carrega nenhum.',
    6,
    5,
    (c) => {
      const boxes = c.find('chest', 10, c.at, 12);
      if (c.inv) {
        const kinds = new Set(boxes.flatMap((b) => c.inside(b).map((i) => i.typeId)));
        const lack = [...kinds].filter((k) => c.count(k) === 0).map(bare);
        return c.tell(
          lack.length > 0
            ? `Só nos baús: ${lack.slice(0, 14).join(', ')}.`
            : 'Nada de novo nos baús.',
        );
      }
      const kind = c.hand?.typeId;
      if (!kind) return c.fail('Segure o que quer contar.');
      let stored = 0;
      for (const b of boxes) {
        const here = c
          .inside(b)
          .filter((i) => i.typeId === kind)
          .reduce((n, i) => n + i.amount, 0);
        if (here > 0) c.beam('spell', c.at, b);
        stored += here;
      }
      c.tell(`${bare(kind)}: ${c.count(kind)} com você, ${stored} nos baús.`);
      return undefined;
    },
  ],

  // ── FF·: knowing through the Middle ───────────────────────────────────────
  [
    'FFB',
    'Conselho do Ancião',
    'Consilium Senis',
    'Dê uma esmeralda ao aldeão mais próximo, a até 6 blocos, e ouça: ele ensina 30 de experiência e aponta o perigo mais próximo.',
    'O sábio é um meio que Deus põe entre a pergunta e a resposta.',
    'Você é que aconselha: gasta 30 de experiência e recebe do aldeão duas esmeraldas.',
    7,
    20,
    (c) => {
      const elder = c.folk(6).find((f) => f.typeFamilies.includes('villager'));
      if (!elder) return c.fail('Falta um aldeão por perto.');
      if (c.inv) {
        if (c.level < 4) return c.fail('Você ainda não tem o que ensinar.');
        c.xp(-30);
        return c.give('emerald', 2);
      }
      if (!c.take('emerald')) return c.fail('Falta uma esmeralda.');
      c.xp(30);
      const e = c.foes(32)[0];
      c.beam('spell', elder.location, c.at);
      c.tell(
        e
          ? `O ancião diz: cuidado, ${bare(e.typeId)} a ${Math.round(dist(e.location, c.at))} blocos.`
          : 'O ancião diz: hoje há paz.',
      );
      return undefined;
    },
  ],
  [
    'FFC',
    'Flecha-Espia',
    'Sagitta Exploratrix',
    'Por 60 s, cada flecha sua acende o lugar onde cai e mostra, por 6 s, todo inimigo a até 12 blocos dela.',
    'O mensageiro vai no lugar dos seus olhos e vê por você.',
    'A flecha leva sossego: onde cai, os inimigos a até 4 blocos perdem você de vista por 5 s.',
    11,
    45,
    (c) =>
      c.when('shot', 60, (ev) => {
        const lamp = up(ev.at, 1);
        if (c.inv) {
          for (const e of c.foes(4, ev.at)) c.fx(e, 'blindness', 5);
          return;
        }
        c.temp(lamp, 'light_block_15', 30);
        c.say(`${c.foes(12, ev.at).length} inimigo(s) lá.`);
        c.every(2, 3, () => {
          for (const e of c.foes(12, lamp).slice(0, 5)) c.beam('star', lamp, e.location);
        });
      }),
  ],
  [
    'FFD',
    'Compasso',
    'Circinus',
    'Risca no chão, por 2 min, um círculo perfeito com centro em você e raio até o ponto mirado, para servir de guia à construção.',
    'Os céus se movem em círculo em torno de um meio; o compasso repete o movimento.',
    'Risca um arco de pé, como porta ou ponte, entre você e o ponto mirado.',
    6,
    5,
    (c) => {
      const centre = c.at;
      const r = Math.min(16, Math.max(2, dist(centre, { ...c.spot, y: centre.y })));
      const points = Math.min(36, Math.round(r * 5));
      const way = { x: (c.spot.x - centre.x) / 2, z: (c.spot.z - centre.z) / 2 };
      const arc = Array.from({ length: points }, (_, i) => {
        const a = (i / points) * Math.PI;
        const s = 1 - Math.cos(a);
        return plus(centre, way.x * s, (Math.sin(a) * r) / 2, way.z * s);
      });
      const line = c.inv ? arc : ring(centre, r, points);
      c.say(`Raio ${Math.round(c.inv ? r / 2 : r)}.`);
      c.every(2, 60, (beat) => {
        for (let i = beat % 12; i < line.length; i += 12) c.spark('star', line[i]);
      });
    },
  ],
  [
    'FFE',
    'Mão de Cirurgião',
    'Manus Chirurgi',
    'Opera o aliado mirado, a até 3 blocos: enquanto você ficar agachado e quieto, ele cura 4 por segundo, até 8 s, e no fim fica limpo de todo mal. Mexer-se estraga a operação.',
    'Entre a doença e a saúde está a mão que sabe, e que não treme.',
    'Opera a si mesmo: cura 3 por segundo por 6 s, sem ver nada e sem poder se mexer.',
    14,
    16,
    (c) => {
      const f = c.inv ? c.me : c.folk(3).find((x) => x.id !== c.me.id);
      if (!f) return c.fail('Falta o paciente.');
      const table = c.at;
      if (c.inv) c.fx(c.me, 'blindness', 6);
      const beats = c.inv ? 6 : 8;
      c.every(1, beats, (beat) => {
        if (!c.sneak || dist(c.at, table) > 0.4) {
          c.say('A mão tremeu.');
          return false;
        }
        c.heal(f, c.inv ? 3 : 4);
        if (beat === beats - 1) c.cleanse(f);
        return true;
      });
      return undefined;
    },
  ],
  [
    'FFF',
    'Pedra Filosofal',
    'Lapis Philosophorum',
    'O que você segura vira o que está na outra mão, metal ou gema, pelo valor de cada um: ferro 4, ouro 8, esmeralda 16, diamante 32, cobre 2, carvão 1. Uma peça por vez, e o fogo leva um quarto do valor.',
    'Três vezes sabedoria: conhecer o que muda, no que muda e o meio da mudança.',
    'Multiplica: gasta 25 de experiência e acrescenta uma peça ao que você segura, se valer até 8.',
    26,
    12,
    (c) => {
      const from = bare(c.hand?.typeId ?? '');
      const to = bare(c.off?.typeId ?? '');
      const cost = WORTH[from];
      if (!cost) return c.fail('Segure um metal ou uma gema.');
      if (c.inv) {
        if (cost > 8) return c.fail('A pedra não multiplica o que é tão nobre.');
        if (c.level < 4) return c.fail('Falta experiência.');
        c.xp(-25);
        return c.give(from);
      }
      const gain = WORTH[to];
      if (!gain || to === from) return c.fail('Ponha na outra mão o metal ou a gema que deseja.');
      const need = Math.max(1, Math.ceil((gain * 1.25) / cost));
      const made = Math.max(1, Math.floor((need * cost) / (gain * 1.25)));
      if (c.count(`minecraft:${from}`) < need || !c.take(from, need)) {
        return c.fail(`São precisos ${need} de ${from}.`);
      }
      c.give(to, made);
      c.say(`${need} ${from} → ${made} ${to}`);
      return undefined;
    },
  ],
  [
    'FFG',
    'Distância Ideal',
    'Distantia Iusta',
    'Por 60 s, a flecha que acerta de meia distância (entre 10 e 18 blocos) fere 9 a mais. A distância do alvo aparece enquanto você mira.',
    'O olho não vê bem o que está colado nem o que está longe demais.',
    'Vale à queima-roupa: a flecha que acerta a menos de 4 blocos fere 9 a mais.',
    12,
    45,
    (c) => {
      const good = (d: number): boolean => (c.inv ? d < 4 : d >= 10 && d <= 18);
      c.every(0.5, 120, () => {
        const e = c.sight(40);
        if (!e?.isHostile || !c.hand?.typeId.includes('bow')) return;
        const d = dist(e.location, c.at);
        c.say(`${Math.round(d)} blocos${good(d) ? ' ← bom' : ''}`);
      });
      c.when('shot', 60, (ev) => {
        if (ev.e && good(dist(ev.e.location, c.at))) c.hurt(ev.e, 9);
      });
    },
  ],
  [
    'FFH',
    'Alporque',
    'Propago',
    'Tira da copa mirada uma muda sem derrubar a árvore: custa só uma folha. Cada espécie nova desta noite ou deste dia dá uma muda a mais.',
    'O alporque faz, no meio do galho, o que a raiz faria no chão.',
    'Enxerto: as mudas que você carrega, até quatro, tomam a espécie da árvore mirada.',
    8,
    7,
    (c) => {
      const leaf = c.is(c.spot, 'leaf') ? c.spot : c.find('leaf', 4, c.spot, 1)[0];
      const wood = leaf ? bare(c.type(leaf)).replace(/_leaves.*/, '') : '';
      if (!leaf || wood === '' || wood === 'azalea') return c.fail('Mire a copa de uma árvore.');
      const slip = wood === 'mangrove' ? 'mangrove_propagule' : `${wood}_sapling`;
      if (c.inv) {
        const other = ['oak', 'birch', 'spruce', 'jungle', 'acacia', 'dark_oak', 'cherry']
          .map((w) => `${w}_sapling`)
          .find((s) => s !== slip && c.count(`minecraft:${s}`) > 0);
        if (!other) return c.fail('Falta muda de outra espécie.');
        const n = Math.min(4, c.count(`minecraft:${other}`));
        return c.take(other, n) ? c.give(slip, n) : undefined;
      }
      const [day = '', ...kinds] = String(c.recall('copas') ?? '').split(' ');
      const today = day === String(c.day) ? kinds : [];
      const fresh = !today.includes(wood);
      if (!c.wipe(leaf)) return c.fail('O galho não cedeu.');
      if (fresh) today.push(wood);
      c.store('copas', [c.day, ...today].join(' '));
      c.give(slip, fresh ? today.length : 1);
      return undefined;
    },
  ],
  [
    'FFI',
    'Vasos Comunicantes',
    'Vasa Communicantia',
    'A água mirada procura o seu nível: todo vão ao lado dela, na mesma altura e com chão embaixo, a até 4 blocos, vira nascente.',
    'A água é o meio que iguala: em qualquer vaso ela sobe até a mesma linha.',
    'Seca de vez a poça mirada, até 40 blocos de água.',
    12,
    8,
    (c) => {
      const drop = c.is(c.spot, 'water') ? c.spot : c.find('water', 2, c.spot, 1)[0];
      if (!drop) return c.fail('Mire a água.');
      if (c.inv) {
        for (const p of c.find('water', 4, drop, 40)) c.wipe(p);
        return;
      }
      const filled = new Set<string>();
      let edge = [cell(drop)];
      for (let step = 0; step < 4 && edge.length > 0; step += 1) {
        const next: Vec[] = [];
        for (const p of edge) {
          for (const s of SIDES) {
            const q = plus(p, s.x, 0, s.z);
            const key = `${q.x} ${q.z}`;
            if (filled.has(key) || filled.size >= 24) continue;
            const wet = c.is(q, 'water');
            if (!wet && (!c.free(q) || c.free(up(q, -1)))) continue;
            filled.add(key);
            if (!wet) c.turn(q, 'water');
            next.push(q);
          }
        }
        edge = next;
      }
    },
  ],
  [
    'FFK',
    'Reforma',
    'Refectio',
    'Troca o bloco mirado e os iguais a ele, a até 3 blocos, pelo bloco que você segura, um por um, e devolve os antigos.',
    'Entre a casa velha e a nova há a reforma, que muda a matéria e guarda a forma.',
    'Troca só um sim, um não: a parede sai em xadrez.',
    11,
    5,
    (c) => {
      const old = c.type(c.spot);
      const fresh = c.hand?.typeId ?? '';
      const solid =
        /planks|stone|brick|deepslate|concrete|terracotta|wool|log|andesite|diorite|granite|tuff|sandstone|dirt|glass$/;
      if (!solid.test(fresh) || /stairs|slab|wall|button|plate/.test(fresh)) {
        return c.fail('Segure um bloco inteiro de construção.');
      }
      if (!old || old === fresh || !solid.test(old) || /stairs|slab|wall|ore/.test(old)) {
        return c.fail('Mire o bloco a trocar.');
      }
      let n = 0;
      for (const p of c.find([old], 3, c.spot, 48)) {
        const q = cell(p);
        if (c.inv && Math.abs(q.x + q.y + q.z) % 2 === 1) continue;
        if (!c.take(fresh)) break;
        if (c.turn(q, bare(fresh))) {
          c.give(old);
          n += 1;
        } else c.give(fresh);
      }
      return c.say(`${n} trocado(s).`);
    },
  ],

  // ── FG·: knowing the End ──────────────────────────────────────────────────
  [
    'FGB',
    'Assim Será',
    'Sic Erit',
    'Você prediz: o inimigo mirado cairá em 20 s. Se cair, 25 de mana, 8 de vida e 10 de experiência; se não, você perde 4 de vida.',
    'O profeta conhece o fim, e responde com a vida pelo que disse.',
    'Você prediz que por 25 s ninguém o ferirá: se se cumprir, 25 de mana; se não, a predição fere quem a desmentiu, 8.',
    8,
    26,
    (c) => {
      if (c.inv) {
        c.when('hurt', 25, (ev) => {
          c.hurt(ev.e, 8);
          c.say('Não era assim.');
          c.end();
        });
        return c.after(24.5, () => {
          c.addMana(25);
          c.say('Assim foi.');
        });
      }
      const e = c.foe(24);
      if (!e) return c.fail('De quem se fala?');
      c.title(e, '§5✝', 20);
      c.every(0.5, 40, (beat) => {
        if (!c.now(e)) {
          c.addMana(25);
          c.heal(c.me, 8);
          c.xp(10);
          c.say('Assim foi.');
          return false;
        }
        if (beat === 39) {
          c.bleed(4);
          c.say('Não era a hora.');
        }
        return true;
      });
      return undefined;
    },
  ],
  [
    'FGC',
    'Ver Antes de Soltar',
    'Praevidere Iactum',
    'Por 60 s, com o arco na mão, uma linha de luz mostra o caminho que a flecha fará e onde vai cair.',
    'O anjo vê o fim no princípio; você, por um minuto, também.',
    'Mostra onde o inimigo na mira estará daqui a 1 s, se seguir como vai.',
    9,
    40,
    (c) => {
      let seen: Being | null = null;
      c.every(0.5, 120, (beat) => {
        if (!/bow|trident|snowball|egg/.test(c.hand?.typeId ?? '')) return;
        if (c.inv) {
          const e = c.sight(32);
          if (e && seen?.id === e.id) {
            const step = plus(e.location, -seen.location.x, 0, -seen.location.z);
            c.spark('crit', plus(e.location, step.x * 2, 1, step.z * 2));
          }
          seen = e;
          return;
        }
        if (beat % 2 === 1) return;
        let p = up(c.at, 1.5);
        let v = { x: c.look.x * 3, y: c.look.y * 3, z: c.look.z * 3 };
        for (let i = 0; i < 40; i += 1) {
          p = plus(p, v.x, v.y, v.z);
          v = { x: v.x * 0.99, y: v.y * 0.99 - 0.05, z: v.z * 0.99 };
          if (!c.free(p)) break;
          if (i > 6 && i % 12 === 0) c.spark('dust', p);
        }
        c.spark('crit', up(p));
      });
    },
  ],
  [
    'FGD',
    'O Cume',
    'Cacumen',
    'Encontra o ponto mais alto a até 40 blocos, aponta-o por 15 s e diz a altitude.',
    'O fim da terra é onde ela toca o céu.',
    'Encontra o vale: o ponto mais baixo da superfície a até 40 blocos.',
    7,
    10,
    (c) => {
      let best: Vec | null = null;
      for (const r of [8, 16, 24, 32, 40]) {
        for (const p of ring(cell(c.at), r, 16)) {
          let h = c.inv ? 24 : 48;
          while (h > -40 && c.free(up(p, h))) h -= 4;
          const top = up(p, h);
          if (!best || (c.inv ? top.y < best.y : top.y > best.y)) best = top;
        }
      }
      const goal = best;
      if (!goal) return c.fail('Nada se destaca.');
      c.say(`Altitude por volta de ${goal.y}, a ${Math.round(dist(goal, c.at))} blocos.`);
      const near = Math.min(1, 8 / Math.max(1, dist(goal, c.at)));
      c.every(1, 15, () => c.beam('star', c.at, mid(c.at, goal, near)));
      return undefined;
    },
  ],
  [
    'FGE',
    'Autópsia',
    'Anatomia Hostium',
    'Por 90 s, cada inimigo vencido é estudado, e o que se aprende fica: a cada 5 estudos de uma espécie, seus golpes contra ela somam 1, até 6. Vale sempre que o feitiço estiver ativo.',
    'O corpo, no fim, conta ao médico o que escondia.',
    'O estudo serve à defesa: a cada 5 estudos, a espécie o fere 1 a menos, até 6.',
    13,
    70,
    (c) => {
      const book = new Map(
        String(c.recall('estudos') ?? '')
          .split(' ')
          .filter(Boolean)
          .map((s) => {
            const [k = '', n = '0'] = s.split(':');
            return [k, Number(n)] as const;
          }),
      );
      const grade = (e: Being | null): number =>
        Math.min(6, Math.floor((book.get(bare(e?.typeId ?? '')) ?? 0) / 5));
      c.when('kill', 90, (ev) => {
        const kind = bare(ev.e?.typeId ?? '');
        if (!kind) return;
        book.set(kind, (book.get(kind) ?? 0) + 1);
        c.store('estudos', [...book].map(([k, n]) => `${k}:${n}`).join(' '));
        c.say(`${kind}: ${book.get(kind)} estudo(s).`);
      });
      if (c.inv)
        c.when('hurt', 90, (ev) => {
          ev.n = Math.max(0.5, ev.n - grade(ev.e));
        });
      else
        c.when('strike', 90, (ev) => {
          ev.n += grade(ev.e);
        });
    },
  ],
  [
    'FGF',
    'Silogismo',
    'Syllogismus',
    'Por 60 s: fira um inimigo (premissa maior), depois outro da mesma espécie (premissa menor), em até 10 s. A conclusão cai sobre todos os demais da espécie, a até 14 blocos: 10.',
    'Postas as premissas, a conclusão é necessária.',
    'Falácia: se o segundo for de outra espécie, os dois se confundem e ficam sem força por 8 s.',
    15,
    45,
    (c) => {
      let major: Being | null = null;
      let said = 0;
      c.when('strike', 60, (ev) => {
        const { e } = ev;
        if (!e?.isHostile) return;
        const first = major;
        if (!first || Math.abs(c.clock - said) > 200 || first.id === e.id) {
          major = e;
          said = c.clock;
          return;
        }
        const same = first.typeId === e.typeId;
        if (same === c.inv) return;
        major = null;
        if (c.inv) for (const f of [first, e]) c.fx(f, 'weakness', 8, 5);
        else {
          c.say('Logo, todos.');
          for (const f of c.foes(14)) {
            if (f.typeId === e.typeId && f.id !== e.id && f.id !== first.id) c.hurt(f, 10);
          }
        }
      });
    },
  ],
  [
    'FGG',
    'Achar o Ninho',
    'Nidum Invenire',
    'Encontra o gerador de monstros mais próximo, a até 10 blocos, e o cerca de luz por 5 min: enquanto ela durar, ele não gera.',
    'O instinto volta sempre ao lugar de onde saiu: é lá que se resolve.',
    'Encontra a colmeia ou o ninho de abelhas mais próximo, a até 10 blocos, e o aponta.',
    14,
    30,
    (c) => {
      const nest = c.inv
        ? c.find(['minecraft:bee_nest', 'minecraft:beehive'], 10, c.at, 1)[0]
        : c.find('spawner', 10, c.at, 1)[0];
      if (!nest) return c.fail(c.inv ? 'Nenhuma colmeia por perto.' : 'Nenhum gerador por perto.');
      c.say(`A ${Math.round(dist(nest, c.at))} blocos.`);
      c.every(2, 5, () => c.beam(c.inv ? 'leaf' : 'soul', c.at, nest));
      if (c.inv) return;
      const lamps = [up(nest, 2), ...SIDES.map((s) => plus(nest, s.x * 3, 0, s.z * 3))];
      for (const p of lamps) c.temp(p, 'light_block_15', 300);
    },
  ],
  [
    'FGH',
    'Do Campo à Mesa',
    'Ab Agro ad Mensam',
    'Colhe o que está maduro a até 6 blocos e já o entrega pronto: trigo vira pão, batata sai assada, cenoura e beterraba lavadas; e tudo é replantado.',
    'Quem conhece o fruto conhece o caminho inteiro, até o fim, que é o prato.',
    'Da mesa ao campo: cada pão da mochila, até quatro, volta a ser três sementes de trigo.',
    14,
    16,
    (c) => {
      if (c.inv) {
        const n = Math.min(4, c.count('minecraft:bread'));
        return n > 0 && c.take('bread', n) ? c.give('wheat_seeds', n * 3) : c.fail('Falta pão.');
      }
      const dish: Record<string, readonly [string, number]> = {
        wheat: ['bread', 0.34],
        potatoes: ['baked_potato', 2],
        carrots: ['carrot', 2],
        beetroot: ['beetroot', 1],
      };
      const plate = new Map<string, number>();
      for (const p of c.find('crop', 6, c.at, 48)) {
        const kind = bare(c.type(p));
        const [food, n] = dish[kind] ?? ['', 0];
        if (!food || !c.ripe(p) || !c.ripen(p, -7)) continue;
        plate.set(food, (plate.get(food) ?? 0) + n);
      }
      if (plate.size === 0) return c.fail('Nada maduro no campo.');
      for (const [food, n] of plate) c.give(food, Math.max(1, Math.floor(n)));
      return undefined;
    },
  ],
  [
    'FGI',
    'Até Onde Vai o Veio',
    'Quousque Vena',
    'Mire um minério: a pedra em volta do veio inteiro fica transparente por 20 s, e você sabe quantos blocos ele tem.',
    'Na pedra, conhecer é ver o fim do que só mostra a ponta.',
    'Diz a que altitude está cada minério a até 9 blocos, do mais fundo ao mais alto.',
    11,
    10,
    (c) => {
      if (c.inv) {
        const lines = new Map<string, number>();
        for (const p of c.find('ore', 9, c.at, 120)) {
          const k = bare(c.type(p)).replace('deepslate_', '').replace('_ore', '');
          lines.set(k, Math.min(lines.get(k) ?? 999, p.y));
        }
        if (lines.size === 0) return c.fail('Nenhum minério por perto.');
        const sorted = [...lines].sort((a, b) => a[1] - b[1]);
        return c.tell(sorted.map(([k, y]) => `${k} em ${y}`).join(', '));
      }
      if (!c.is(c.spot, 'ore')) return c.fail('Mire um minério.');
      const kind = c.type(c.spot);
      const vein = c.find([kind], 4, c.spot, 20);
      const skin = new Set<string>();
      for (const p of vein) {
        for (const s of [...SIDES, { x: 0, y: 1, z: 0 }, { x: 0, y: -1, z: 0 }]) {
          const q = plus(cell(p), s.x, s.y, s.z);
          const key = `${q.x} ${q.y} ${q.z}`;
          if (skin.has(key) || skin.size >= 48) continue;
          skin.add(key);
          c.veil(q, 'glass', 20);
        }
      }
      return c.say(`${vein.length} bloco(s) de ${bare(kind)}.`);
    },
  ],
  [
    'FGK',
    'Desfazer-se do Inútil',
    'Superflua Relinquere',
    'Larga o que pesa sem servir: a cada 4 itens de refugo na mochila (carne podre, sementes sobrando, olho de aranha, cascalho, diorito), 1 de experiência. Guarda 16 sementes.',
    'O fim da ordem é a mochila leve.',
    'Guarda em vez de largar: o refugo vai todo para o baú mais próximo, a até 8 blocos.',
    7,
    10,
    (c) => {
      const junk = [
        'rotten_flesh',
        'poisonous_potato',
        'spider_eye',
        'gravel',
        'diorite',
        'wheat_seeds',
        'beetroot_seeds',
      ];
      const box = c.inv ? c.find('chest', 8, c.at, 1)[0] : undefined;
      if (c.inv && !box) return c.fail('Nenhum baú por perto.');
      let n = 0;
      for (const j of junk) {
        const spare = c.count(`minecraft:${j}`) - (j.endsWith('seeds') ? 16 : 0);
        if (spare <= 0) continue;
        if (box) n += c.stash(box, j, spare);
        else if (c.take(j, spare)) n += spare;
      }
      if (n < 1) return c.fail('Não há refugo na mochila.');
      if (!c.inv) c.xp(Math.max(1, Math.floor(n / 4)));
      c.say(`${n} item(ns).`);
      return undefined;
    },
  ],

  // ── FH·: knowing by the Greater ───────────────────────────────────────────
  [
    'FHB',
    'Sete Dons',
    'Septem Dona',
    'A cada conjuração, o dom seguinte, e o livro lembra onde parou: sabedoria (experiência), entendimento (visão), conselho (inimigos à mostra), fortaleza (Força), ciência (Pressa), piedade (cura os seus), temor (Resistência).',
    'Os sete dons do Espírito, do maior ao princípio dele.',
    'Os mesmos sete, na ordem inversa, dados ao aliado mais próximo.',
    14,
    30,
    (c) => {
      const f = c.folk(12)[1];
      if (c.inv && !f) return c.fail('Falta a quem dar.');
      const n = Number(c.recall('dom') ?? 0) % 7;
      c.store('dom', (n + 1) % 7);
      const step = c.inv ? 6 - n : n;
      const who = c.inv ? f : c.me;
      const names = [
        'Sabedoria',
        'Entendimento',
        'Conselho',
        'Fortaleza',
        'Ciência',
        'Piedade',
        'Temor',
      ];
      c.say(names[step] ?? '');
      if (step === 0) c.xp(12);
      else if (step === 1) c.fx(who, 'night_vision', 120);
      else if (step === 2) for (const e of c.foes(24).slice(0, 8)) c.beam('star', c.at, e.location);
      else if (step === 3) c.fx(who, 'strength', 40, 2);
      else if (step === 4) c.fx(who, 'haste', 60, 2);
      else if (step === 5) for (const g of c.folk(10)) c.heal(g, 6);
      else c.fx(who, 'resistance', 30, 2);
    },
  ],
  [
    'FHC',
    'Escalar',
    'Scandere',
    'Por 40 s, de frente para uma parede e olhando para cima, você a sobe como quem conhece cada fenda.',
    'Subir é saber onde pôr o pé: cada altura ensina a seguinte.',
    'Desce: junto de uma parede, você escorrega devagar e a queda não o fere.',
    12,
    26,
    (c) =>
      c.every(0.5, 80, () => {
        const wall = !c.free(c.ahead(0.9)) || !c.free(c.ahead(0.9, 1));
        if (!wall) return;
        if (c.inv) c.fx(c.me, 'slow_falling', 1);
        else if (c.look.y > 0.2) {
          c.fling(c.me, { x: c.look.x, y: 0, z: c.look.z }, 0.15, 0.55);
          c.fx(c.me, 'slow_falling', 1);
        }
      }),
  ],
  [
    'FHD',
    'Observatório',
    'Specula Astronomica',
    'De noite, a céu aberto e parado, cada 10 s de observação ensinam 2 de experiência, mais 1 a cada 60 blocos de altitude e mais 2 sob lua nova. Até 3 min.',
    'Quanto mais alto o monte e mais escura a noite, mais estrelas.',
    'Observa o sol: ao meio-dia, 12 de experiência de uma vez, e 6 s sem enxergar.',
    9,
    120,
    (c) => {
      const open = (): boolean => c.skylight(up(c.at, 2)) > 13 && c.sky === 'Clear';
      if (c.inv) {
        if (!open() || c.time < 5000 || c.time > 7000)
          return c.fail('Só ao meio-dia, com céu limpo.');
        c.xp(12);
        return c.fx(c.me, 'blindness', 6);
      }
      if (c.isDay || !open()) return c.fail('Falta noite limpa sobre você.');
      const desk = c.at;
      const yields = 2 + Math.max(0, Math.floor(c.at.y / 60)) + (c.moon === 4 ? 2 : 0);
      c.every(10, 18, () => {
        if (dist(c.at, desk) > 1 || c.isDay || !open()) return false;
        c.xp(yields);
        c.spark('star', up(c.at, 3));
        return true;
      });
      return undefined;
    },
  ],
  [
    'FHE',
    'Dia de Feira',
    'Nundinae',
    'Por 90 s, com trigo na mão, toque um aldeão: ele compra 12 e paga esmeraldas. O primeiro paga 1, o segundo 2, o terceiro 3: a fama corre. Cada um compra uma vez.',
    'O homem que sabe vender cresce a cada praça.',
    'Você compra: com esmeralda na mão, cada aldeão tocado vende 5 pães por uma.',
    8,
    180,
    (c) => {
      const met = new Set<string>();
      c.when('meet', 90, (ev) => {
        const { e } = ev;
        if (!e?.typeFamilies.includes('villager') || met.has(e.id)) return;
        const held = c.hand?.typeId;
        if (c.inv) {
          if (held !== 'minecraft:emerald' || !c.take('emerald')) return;
          met.add(e.id);
          return c.give('bread', 5);
        }
        if (held !== 'minecraft:wheat' || c.count('minecraft:wheat') < 12 || !c.take('wheat', 12))
          return;
        met.add(e.id);
        c.give('emerald', Math.min(4, met.size));
        c.say(`${met.size}º freguês.`);
      });
    },
  ],
  [
    'FHF',
    'Siga o Mestre',
    'Sequere Magistrum',
    'O feitiço mostra uma sequência de gestos (agachar ↓, pular ↑, golpear o ar ✋) e você a repete. A cada acerto ela cresce um gesto e paga mais: 3 de experiência e 4 de mana por gesto. Errar encerra. Até sete.',
    'A memória é como o braço: aumenta-se um peso de cada vez.',
    'Repete-se de trás para diante, e paga o dobro de experiência.',
    7,
    60,
    (c) => {
      const signs = { sneak: '↓', jump: '↑', swing: '✋' } as const;
      const moves = Object.keys(signs) as (keyof typeof signs)[];
      const song: (keyof typeof signs)[] = [];
      let at = 0;
      const grow = (): void => {
        song.push(moves[Math.floor(Math.random() * 3)] ?? 'jump');
        at = 0;
        c.tell(song.map((m) => signs[m]).join(' '));
      };
      grow();
      grow();
      for (const m of moves) {
        c.when(m, 90, () => {
          const due = c.inv ? song[song.length - 1 - at] : song[at];
          if (due !== m) {
            c.say(`Parou em ${song.length} gestos.`);
            return c.end();
          }
          at += 1;
          if (at < song.length) return;
          c.xp(song.length * (c.inv ? 6 : 3));
          c.addMana(song.length * 4);
          if (song.length >= 7) {
            c.say('Mestre.');
            return c.end();
          }
          c.after(1, grow);
          at = -99;
        });
      }
    },
  ],
  [
    'FHG',
    'Escuta',
    'Auscultatio',
    'Fique parado: a cada segundo seu ouvido alcança 4 blocos mais longe, até 48, e diz cada ser que entra no círculo. Mover-se encerra.',
    'O sentido cresce no silêncio.',
    'Escuta só os animais, e os chama: quem for ouvido vem para perto.',
    7,
    20,
    (c) => {
      const post = c.at;
      const heard = new Set<string>();
      c.every(1, 12, (beat) => {
        if (dist(c.at, post) > 0.5) return false;
        const r = (beat + 1) * 4;
        c.circle('note', post, Math.min(12, r));
        for (const e of c.inv ? c.beasts(r) : c.foes(r)) {
          if (heard.has(e.id)) continue;
          heard.add(e.id);
          c.say(`${bare(e.typeId)} a ${Math.round(dist(e.location, post))} blocos`);
          if (c.inv) c.pull(e, post, 1.2);
          else c.beam('note', post, mid(post, e.location, 0.3));
        }
        return true;
      });
    },
  ],
  [
    'FHH',
    'Biodiversidade',
    'Varietas Plantarum',
    'Conta quantas espécies de planta há a até 9 blocos (flores, folhas, cogumelos, mato, cultivos). A cada três, toda plantação ali avança um estágio.',
    'O jardim que mais sabe é o que tem mais nomes.',
    'A cada três espécies, você cura 4 e recebe 5 de mana.',
    13,
    30,
    (c) => {
      const kinds = new Set<string>();
      for (const g of ['flower', 'leaf', 'mushroom', 'plant', 'crop'] as const) {
        for (const p of c.find(g, 9, c.at, 40)) kinds.add(c.type(p));
      }
      const grade = Math.floor(kinds.size / 3);
      c.say(`${kinds.size} espécie(s).`);
      if (grade === 0) return c.fail('Variedade de menos.');
      if (c.inv) {
        c.heal(c.me, grade * 4);
        return c.addMana(grade * 5);
      }
      for (const p of c.find('crop', 9, c.at, 60)) c.ripen(p, grade);
    },
  ],
  [
    'FHI',
    'Transmutação Verdadeira',
    'Transmutatio Vera',
    'O minério mirado sobe um degrau na pedra mesma, por 12 de experiência: carvão, cobre, ferro, lápis, redstone, ouro, diamante.',
    'Os metais crescem na terra para o mais nobre; a arte apressa o que a natureza já queria.',
    'O minério desce um degrau e lhe devolve 8 de experiência.',
    24,
    14,
    (c) => {
      const deep = c.type(c.spot).includes('deepslate');
      const kind = bare(c.type(c.spot))
        .replace('deepslate_', '')
        .replace('_ore', '')
        .replace('lit_', '');
      const i = RUNGS.indexOf(kind);
      if (i < 0) return c.fail('Mire um minério.');
      const next = RUNGS[i + (c.inv ? -1 : 1)];
      if (!next) return c.fail(c.inv ? 'Mais baixo não há.' : 'Mais nobre não há.');
      if (!c.inv && c.level < 2) return c.fail('Falta experiência.');
      if (!c.turn(c.spot, `${deep ? 'deepslate_' : ''}${next}_ore`))
        return c.fail('A pedra resistiu.');
      c.xp(c.inv ? 8 : -12);
      c.circle('spell', c.spot, 1);
      return c.say(`${kind} → ${next}`);
    },
  ],
  [
    'FHK',
    'Oficina Completa',
    'Officina Perfecta',
    'Conta quantos ofícios há a até 8 blocos (bancada, fornalha, bigorna, tear, rebolo e outros). Cada um diferente conserta 12 pontos do que você segura e ensina 1 de experiência.',
    'Quanto mais instrumentos se conhecem, melhor se usa cada um.',
    'Diz quais ofícios faltam à sua oficina.',
    11,
    26,
    (c) => {
      const trades = [
        'crafting_table',
        'furnace',
        'blast_furnace',
        'smoker',
        'anvil',
        'smithing_table',
        'stonecutter_block',
        'grindstone',
        'loom',
        'cartography_table',
        'fletching_table',
        'composter',
        'brewing_stand',
        'enchanting_table',
        'lectern',
      ];
      const here = new Set(
        c
          .find(
            trades.map((t) => `minecraft:${t}`),
            8,
            c.at,
            60,
          )
          .map((p) => bare(c.type(p))),
      );
      if (c.inv)
        return c.tell(`Faltam: ${trades.filter((t) => !here.has(t)).join(', ') || 'nenhum'}.`);
      if (here.size === 0) return c.fail('Não há oficina por perto.');
      c.repair(here.size * 12);
      c.xp(here.size);
      c.say(`${here.size} ofício(s).`);
    },
  ],

  // ── FI·: knowing by Equality ──────────────────────────────────────────────
  [
    'FIB',
    'Exame de Consciência',
    'Examen Conscientiae',
    'Por 3 min observa seus atos. No fim, ou ao agachar com as mãos vazias, diz a verdade: se você não feriu inocente algum, 15 de experiência e 10 de vida; se feriu, a sua vida é posta em quem foi ferido, 4 para cada um.',
    'Ver-se com o olhar com que Deus vê: igual, sem desculpa e sem exagero.',
    'Exame imediato: diz seus efeitos, o desgaste do que veste e quanto falta a cada coisa.',
    8,
    120,
    (c) => {
      if (c.inv) {
        const ills = c.effects(c.me).map((x) => `${x.id} ${Math.round(x.seconds)}s`);
        const worn = c.armor.map((a) => `${bare(a.typeId)} ${Math.round((1 - a.wear) * 100)}%`);
        return c.tell(
          `Vida ${Math.round(c.hp)}/${c.maxHp}, fome ${c.food}/20, mana ${Math.round(c.mana)}. ${[...ills, ...worn].join(', ')}`,
        );
      }
      const wounded = new Map<string, Being>();
      let foes = 0;
      let done = false;
      const judge = (): void => {
        if (done) return;
        done = true;
        c.tell(`${foes} golpe(s) em inimigos, ${wounded.size} inocente(s) ferido(s).`);
        if (wounded.size === 0) {
          c.xp(15);
          c.heal(c.me, 10);
        }
        for (const e of wounded.values()) {
          c.bleed(4);
          c.heal(c.now(e), 4);
        }
        c.end();
      };
      c.when('strike', 180, (ev) => {
        if (ev.e?.isHostile) foes += 1;
        else if (ev.e) wounded.set(ev.e.id, ev.e);
      });
      c.when('sneak', 180, () => c.hand === null && judge());
      c.after(179, judge);
      return undefined;
    },
  ],
  [
    'FIC',
    'Dar Nome a Cada Um',
    'Nomina Singulis',
    'Por 25 s, cada inimigo a até 24 blocos traz escrita sobre a cabeça, à vista de todos, a vida que lhe resta.',
    'Entre os anjos o que um sabe todos sabem igual: o conhecimento não se gasta ao ser dado.',
    'Cada aliado e animal é que traz a sua.',
    8,
    22,
    (c) =>
      c.every(2.5, 10, () => {
        const all = c.inv ? [...c.folk(24).slice(1), ...c.beasts(24)] : c.foes(24);
        for (const e of all.slice(0, 16)) {
          const hp = Math.ceil(e.health?.current ?? 0);
          const colour = share(e) < 0.34 ? '§c' : share(e) < 0.67 ? '§e' : '§a';
          c.title(e, `${colour}${hp} ♥`, 3);
        }
      }),
  ],
  [
    'FID',
    'Antípodas',
    'Antipodes',
    'Leva você ao lugar oposto na vertical, como um reflexo no nível do mar (62): da montanha à caverna, do fundo da mina ao ar livre. Só se lá houver onde pisar.',
    'Assim em cima como embaixo: o que está a tantos passos do mar por cima tem igual por baixo.',
    'Só olha: diz o que há no ponto oposto, luz, chão e perigo.',
    26,
    40,
    (c) => {
      const y = 124 - c.at.y;
      const spot = c.ground({ ...c.at, y }, 12);
      if (c.inv) {
        if (!spot) return c.say(`Altitude ${Math.round(y)}: não há onde pisar.`);
        const lava = c.find('lava', 4, spot, 1).length > 0 ? 'há lava' : 'sem lava';
        return c.say(`Altitude ${Math.round(spot.y)}: luz ${c.light(spot)}, ${lava}.`);
      }
      if (!spot || c.find('lava', 2, spot, 1).length > 0)
        return c.fail('No outro lado não há onde pisar.');
      if (!c.move(c.me, spot)) return c.fail('O caminho não se abriu.');
      c.fx(c.me, 'slow_falling', 3);
      return undefined;
    },
  ],
  [
    'FIE',
    'Diária',
    'Merces Diurna',
    'Combine o preço com um aldeão a até 8 blocos: 40 blocos quebrados em 5 min valem 2 esmeraldas; se você passar de 80, 5.',
    'O trabalhador é digno do seu salário: tanto de obra, tanto de paga.',
    'Paga-se em pão: 12 colheitas ou plantios em 5 min valem 8 pães.',
    7,
    240,
    (c) => {
      if (!c.folk(8).some((f) => f.typeFamilies.includes('villager'))) {
        return c.fail('Falta com quem combinar.');
      }
      let done = 0;
      const crop = /wheat|carrots|potatoes|beetroot|sapling|nether_wart/;
      c.when('mine', 300, (ev) => {
        if (!c.inv || crop.test(ev.type)) done += 1;
      });
      if (c.inv)
        c.when('place', 300, (ev) => {
          if (crop.test(ev.type)) done += 1;
        });
      c.after(299, () => {
        c.say(`Trabalho: ${done}.`);
        if (c.inv) {
          if (done >= 12) c.give('bread', 8);
        } else if (done >= 40) c.give('emerald', done >= 80 ? 5 : 2);
      });
      return undefined;
    },
  ],
  [
    'FIF',
    'Três Cópias',
    'Tres Simulacra',
    'Três imagens suas aparecem em volta por 15 s. Quando alguém o ferir, o golpe acha uma cópia: você já está no lugar dela.',
    'A imaginação faz iguais, e o inimigo não sabe qual é o original.',
    'As cópias chamam a si os inimigos a até 10 blocos, e cada uma, ao fim, estoura em luz e os cega por 5 s.',
    17,
    28,
    (c) => {
      const copies = ring(c.at, 3, 3)
        .map((p) => c.ally('armor_stand', c.ground(p, 2), 15))
        .filter((e) => e !== null);
      if (copies.length === 0) return c.fail('Falta espaço para as cópias.');
      if (c.inv) {
        for (const e of c.foes(10)) {
          c.provoke(
            e,
            copies.reduce((a, b) =>
              dist(b.location, e.location) < dist(a.location, e.location) ? b : a,
            ),
          );
        }
        return c.after(14, () => {
          for (const s of copies) for (const e of c.foes(5, s.location)) c.fx(e, 'blindness', 5);
        });
      }
      c.when(
        'hurt',
        15,
        (ev) => {
          const s = copies.shift();
          if (!s) return;
          ev.stop();
          c.circle('soul', c.at, 1);
          c.move(c.me, c.now(s)?.location ?? s.location);
        },
        3,
      );
      return undefined;
    },
  ],
  [
    'FIG',
    'Voz do Predador',
    'Vox Praedatoris',
    'Você imita o bicho que cada inimigo teme: creeper e fantasma fogem do miado, esqueleto do latido, aranha do silvo, piglin do fogo azul. Por 12 s não chegam a 8 blocos. Zumbi não teme ninguém.',
    'O sentido não distingue a voz da boa imitação dela.',
    'Imita a presa: zumbis, esqueletos e aranhas vêm, confiantes, e o primeiro golpe em cada um vale o dobro.',
    13,
    26,
    (c) => {
      const shy = /creeper|phantom|skeleton|stray|spider|piglin|hoglin/;
      const eager = /zombie|husk|drowned|skeleton|spider/;
      if (!c.foes(16).some((e) => (c.inv ? eager : shy).test(e.typeId))) {
        return c.fail('Ninguém aqui conhece essa voz.');
      }
      c.sound(c.inv ? 'mob.sheep.say' : 'mob.cat.meow');
      c.every(1, 12, () => {
        for (const e of c.foes(c.inv ? 16 : 8)) {
          if (c.inv ? eager.test(e.typeId) : shy.test(e.typeId)) {
            if (c.inv) c.pull(e, c.at, 0.4, 0.05);
            else c.push(e, c.at, 0.8);
          }
        }
      });
      if (!c.inv) return;
      const fooled = new Set<string>();
      c.when('strike', 14, (ev) => {
        if (!ev.e || fooled.has(ev.e.id) || !eager.test(ev.e.typeId)) return;
        fooled.add(ev.e.id);
        ev.n *= 2;
      });
    },
  ],
  [
    'FIH',
    'Comer Luz',
    'Lucem Edere',
    'Por 5 min, você se alimenta como planta: parado ao sol, sacia 1 a cada 6 s. Na sombra ou andando, nada.',
    'Saber da folha o segredo dela e, por um tempo, ser igual a ela.',
    'Bebe pela raiz: descalço sobre terra ou relva, parado, recebe 3 de mana a cada 6 s.',
    9,
    150,
    (c) => {
      let last = c.at;
      c.every(6, 50, () => {
        const still = dist(c.at, last) < 0.5;
        last = c.at;
        if (!still) return;
        if (!c.inv) {
          if (c.isDay && c.sky === 'Clear' && c.skylight(up(c.at)) > 13) c.feed(1);
          return;
        }
        const shod = c.armor.some((a) => a.typeId.endsWith('boots'));
        if (!shod && c.is(up(cell(c.at), -1), 'soil')) c.addMana(3);
      });
    },
  ],
  [
    'FII',
    'Pedra por Pedra',
    'Lapis pro Lapide',
    'Até 32 pedregulhos da sua mochila tomam a espécie da pedra mirada: granito, diorito, andesito, tufo, ardósia, arenito, basalto.',
    'Todas as pedras são iguais no fundo: muda só o nome que o fogo lhes deu.',
    'As pedras de espécie que você carrega voltam todas a ser pedregulho.',
    10,
    6,
    (c) => {
      const kinds = [
        'granite',
        'diorite',
        'andesite',
        'tuff',
        'cobbled_deepslate',
        'sandstone',
        'basalt',
        'calcite',
        'blackstone',
        'stone',
      ];
      if (c.inv) {
        let n = 0;
        for (const k of kinds) {
          const has = c.count(`minecraft:${k}`);
          if (has > 0 && c.take(k, has)) n += has;
        }
        return n > 0 ? c.give('cobblestone', n) : c.fail('Nenhuma pedra de espécie na mochila.');
      }
      const kind = bare(c.type(c.spot)).replace(/^deepslate$/, 'cobbled_deepslate');
      if (!kinds.includes(kind)) return c.fail('Mire a pedra que deseja.');
      const n = Math.min(32, c.count('minecraft:cobblestone'));
      if (n === 0 || !c.take('cobblestone', n)) return c.fail('Falta pedregulho.');
      c.give(kind, n);
      return c.say(`${n} de ${kind}.`);
    },
  ],
  [
    'FIK',
    'Baús Iguais',
    'Arcae Aequatae',
    'Reparte por igual o que há nos dois baús mais próximos, a até 8 blocos: cada um fica com metade de cada coisa.',
    'A balança do almoxarife: nem mais aqui, nem menos ali.',
    'Passa tudo o que houver do que você segura para o mais próximo dos dois.',
    11,
    10,
    (c) => {
      const [a, b] = c
        .find('chest', 8, c.at, 8)
        .filter((p, i, all) => all.findIndex((q) => dist(p, q) < 1.1) === i);
      if (!a || !b) return c.fail('São precisos dois baús.');
      const sum = (p: Vec): Map<string, number> => {
        const m = new Map<string, number>();
        for (const i of c.inside(p)) m.set(i.typeId, (m.get(i.typeId) ?? 0) + i.amount);
        return m;
      };
      const [inA, inB] = [sum(a), sum(b)];
      const pass = (from: Vec, to: Vec, kind: string, n: number): number => {
        const got = c.fetch(from, kind, n);
        return got > 0 ? c.stash(to, kind, got) : 0;
      };
      let moved = 0;
      if (c.inv) {
        const kind = c.hand?.typeId ?? '';
        moved = pass(b, a, kind, inB.get(kind) ?? 0);
      } else {
        for (const kind of new Set([...inA.keys(), ...inB.keys()])) {
          const gap = (inA.get(kind) ?? 0) - (inB.get(kind) ?? 0);
          const n = Math.floor(Math.abs(gap) / 2);
          if (n > 0) moved += gap > 0 ? pass(a, b, kind, n) : pass(b, a, kind, n);
        }
      }
      return moved > 0 ? c.say(`${moved} item(ns) mudaram de baú.`) : c.fail('Já estão iguais.');
    },
  ],

  // ── FK·: knowing by the Least ─────────────────────────────────────────────
  [
    'FKB',
    'Um Pequenino os Guiará',
    'Puer Parvulus Minabit Eos',
    'O filhote mais próximo, a até 10 blocos, sabe onde está o que é precioso: corre para o minério nobre, baú ou água mais próximos, a até 10 blocos dele, e um fio de luz mostra o lugar.',
    'Escondeste estas coisas aos sábios e as revelaste aos pequeninos.',
    'O filhote volta à mãe: é levado ao adulto mais próximo da sua espécie, e os dois se curam.',
    9,
    14,
    (c) => {
      const cub = [...c.beasts(10), ...c.folk(10).slice(1)].find((e) => e.isBaby);
      if (!cub) return c.fail('Falta um filhote por perto.');
      if (c.inv) {
        const mother = c.beasts(20, cub.location).find((e) => e.typeId === cub.typeId && !e.isBaby);
        if (!mother) return c.fail('A mãe não está por perto.');
        c.move(cub, c.ground(plus(mother.location, 1, 0, 0), 2));
        c.heal(cub, 10);
        return c.heal(mother, 10);
      }
      const gems = [
        'diamond_ore',
        'deepslate_diamond_ore',
        'emerald_ore',
        'gold_ore',
        'deepslate_gold_ore',
      ];
      const goal =
        c.find(
          gems.map((g) => `minecraft:${g}`),
          10,
          cub.location,
          1,
        )[0] ??
        c.find('chest', 10, cub.location, 1)[0] ??
        c.find('water', 10, cub.location, 1)[0];
      if (!goal) return c.fail('O pequeno não achou nada.');
      c.pull(cub, goal, 0.8);
      c.say(`${bare(c.type(goal))} a ${Math.round(dist(goal, c.at))} blocos.`);
      return c.every(1, 8, () => c.beam('leaf', c.now(cub)?.location ?? c.at, goal));
    },
  ],
  [
    'FKC',
    'Sussurro na Mina',
    'Susurrus in Fodina',
    'Por 5 min, avisa em voz baixa quando há lava, vão ou cascalho solto logo atrás do bloco que você está mirando ou sob os seus pés.',
    'O anjo da guarda não grita: diz só o necessário, na hora.',
    'Em vez de avisar, age: a lava que aparecer a 2 blocos de um bloco que você quebre vira pedregulho.',
    9,
    120,
    (c) => {
      if (c.inv) {
        return c.when('mine', 300, (ev) => {
          for (const p of c.find('lava', 2, ev.at, 12)) c.turn(p, 'cobblestone');
        });
      }
      let last = '';
      c.every(1, 300, () => {
        const p = c.gaze(5);
        const behind =
          p && plus(p, Math.round(c.look.x), Math.round(c.look.y), Math.round(c.look.z));
        const under = up(cell(c.at), -2);
        let word = '';
        if (behind && c.find('lava', 1, behind, 1).length > 0) word = 'Lava atrás desse bloco.';
        else if (c.find('lava', 1, under, 1).length > 0) word = 'Lava sob seus pés.';
        else if (p && c.is(up(p), 'sand')) word = 'O de cima vai cair.';
        else if (c.free(under) && c.free(up(under, -1))) word = 'Há um vão sob seus pés.';
        if (word && word !== last) {
          c.say(word);
          c.sound('note.bass', 0.6);
        }
        last = word;
      });
    },
  ],
  [
    'FKD',
    'Migalhas de Luz',
    'Micae Lucis',
    'Por 5 min, a cada 7 blocos que você anda, fica no ar uma centelha acesa: o caminho de volta está escrito nelas.',
    'As estrelas menores também servem para achar o caminho.',
    'As centelhas vão à frente: a cada 7 blocos, uma se acende 6 blocos adiante, no escuro.',
    11,
    200,
    (c) => {
      let last = c.at;
      let left = 30;
      const drop = (p: Vec): void => {
        if (c.temp(up(p, 2), 'light_block_15', 300) || c.temp(up(p, 1), 'light_block_15', 300))
          left -= 1;
      };
      drop(c.at);
      c.every(1, 300, () => {
        if (dist(c.at, last) < 7) return true;
        last = c.at;
        if (!c.inv) drop(c.at);
        else if (c.light(c.ahead(6)) < 8) drop(c.ahead(6));
        return left > 0;
      });
    },
  ],
  [
    'FKE',
    'Poupar Fôlego',
    'Parcere Viribus',
    'Por 4 min, de cada dois pontos de fome que você perderia, um é devolvido.',
    'O homem prudente vai longe com pouco.',
    'Gastar tudo: por 30 s, Velocidade e Pressa fortes, e 1 de fome a cada 3 s.',
    9,
    160,
    (c) => {
      if (c.inv) {
        return c.every(3, 10, () => {
          if (c.food <= 1) return false;
          c.feed(-1);
          c.fx(c.me, 'speed', 4, 3);
          c.fx(c.me, 'haste', 4, 3);
          return true;
        });
      }
      let last = c.food;
      let owed = 0;
      c.every(1, 240, () => {
        if (c.food < last) owed += last - c.food;
        while (owed >= 2) {
          owed -= 2;
          c.feed(1);
        }
        last = c.food;
      });
    },
  ],
  [
    'FKF',
    'Senha',
    'Tessera',
    'Por 4 min, uma senha de emergência: ao passar para o último espaço da barra (o nono), você some por 4 s e aparece 9 blocos atrás. Uma vez.',
    'O menor sinal combinado diz mais que um discurso.',
    'A senha chama: ao passar para o nono espaço, os aliados e animais domados a até 32 blocos vêm para perto.',
    13,
    120,
    (c) => {
      let used = false;
      c.when('slot', 240, (ev) => {
        if (used || ev.n !== 8) return;
        used = true;
        if (c.inv) for (const f of c.folk(32).slice(1)) c.move(f, c.ground(c.ahead(2), 3));
        else {
          c.fx(c.me, 'invisibility', 4);
          c.move(c.me, c.ground(c.ahead(-9), 6));
        }
        c.after(1, () => c.end());
      });
    },
  ],
  [
    'FKG',
    'Vai Ter com a Formiga',
    'Vade ad Formicam',
    'Por 60 s, formigas levam, um a um por segundo, os itens caídos a até 12 blocos para o baú mais próximo.',
    'Vai ter com a formiga, ó preguiçoso, e aprende dela: não tem chefe e recolhe no verão.',
    'As formigas trazem do baú para você, a cada 5 s, uma comida.',
    10,
    50,
    (c) => {
      const box = c.find('chest', 10, c.at, 1)[0];
      if (!box) return c.fail('As formigas pedem um baú a até 10 blocos.');
      if (c.inv) {
        return c.every(5, 12, () => {
          const food = c
            .inside(box)
            .find((i) => /bread|cooked|apple|baked|carrot|melon|berries|pie/.test(i.typeId));
          return food ? c.fetch(box, food.typeId, 1) > 0 : false;
        });
      }
      c.every(1, 60, () => {
        const crumb = c.drops(12)[0];
        if (!crumb?.item) return;
        const { typeId, amount } = crumb.item;
        if (!c.collect(crumb)) return;
        c.beam('dust', crumb.location, box);
        c.give(typeId, amount);
        c.stash(box, typeId, amount);
      });
      return undefined;
    },
  ],
  [
    'FKH',
    'Achados no Mato',
    'Inventa in Herba',
    'Por 90 s, cada terceiro mato que você arranca esconde outra semente: beterraba, abóbora, melancia, cenoura ou batata, em roda.',
    'Quem repara no mais miúdo acha o que os outros pisam.',
    'Sacode a copa mirada sem quebrar nada: caem uma maçã, dois gravetos e, às vezes, uma muda.',
    8,
    40,
    (c) => {
      if (c.inv) {
        const leaf = c.is(c.spot, 'leaf') ? c.spot : c.find('leaf', 3, c.spot, 1)[0];
        if (!leaf) return c.fail('Mire uma copa.');
        const foot = c.ground(leaf, 10) ?? leaf;
        c.item('stick', foot, 2);
        if (c.type(leaf).includes('oak')) c.item('apple', foot);
        const wood = bare(c.type(leaf)).replace(/_leaves.*/, '');
        if (Math.random() < 0.35 && !/azalea|mangrove/.test(wood)) c.item(`${wood}_sapling`, foot);
        return;
      }
      const finds = ['beetroot_seeds', 'pumpkin_seeds', 'melon_seeds', 'carrot', 'potato'];
      let n = 0;
      c.when('mine', 90, (ev) => {
        if (!/grass$|fern|bush/.test(ev.type) || ev.type.includes('berry')) return;
        n += 1;
        if (n % 3 === 0) c.item(finds[(n / 3 - 1) % finds.length] ?? 'carrot', ev.at);
      });
    },
  ],
  [
    'FKI',
    'Raspas da Pedra',
    'Ramenta Lapidis',
    'Por 3 min, a pedra comum paga a quem repara nela: a cada nove quebradas, três pepitas de ferro; a cada vinte e sete, duas de ouro.',
    'O metal está em toda parte, em porções que ninguém conta.',
    'A terra e a areia é que pagam: a cada nove, uma pederneira e uma bola de argila.',
    12,
    100,
    (c) => {
      let n = 0;
      const stuff = c.inv
        ? /dirt|grass_block|sand|gravel|mud/
        : /stone|slate|andesite|diorite|granite|tuff/;
      c.when('mine', 180, (ev) => {
        if (!stuff.test(ev.type)) return;
        n += 1;
        if (n % 9 !== 0) return;
        c.item(c.inv ? 'flint' : 'iron_nugget', ev.at, c.inv ? 1 : 3);
        if (c.inv) c.item('clay_ball', ev.at);
        else if (n % 27 === 0) c.item('gold_nugget', ev.at, 2);
      });
    },
  ],
  [
    'FKK',
    'Remendo',
    'Resarcire',
    'Um fio e um ponto: gasta uma linha da mochila e conserta 25 pontos da peça mais gasta entre o que você segura e veste.',
    'Quem sabe remendar não precisa de novo.',
    'Uma pepita de ferro e uma martelada: 20 pontos na ferramenta da mão.',
    5,
    3,
    (c) => {
      const need = c.inv ? 'iron_nugget' : 'string';
      const worn = c.inv ? (c.hand?.wear ?? 0) > 0 : c.armor.some((a) => a.wear > 0);
      if (!worn) return c.fail('Nada a remendar.');
      if (!c.take(need)) return c.fail(c.inv ? 'Falta uma pepita de ferro.' : 'Falta linha.');
      c.repair(c.inv ? 20 : 25, c.inv ? 'hand' : 'worst');
    },
  ],
];
