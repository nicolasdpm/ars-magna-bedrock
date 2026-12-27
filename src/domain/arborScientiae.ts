import type { LullElement, LullLetter } from './types.js';

export type ArborId =
  | 'elementalis'
  | 'vegetalis'
  | 'sensualis'
  | 'imaginalis'
  | 'humanalis'
  | 'moralis'
  | 'imperialis'
  | 'apostolicalis'
  | 'coelestialis'
  | 'angelicalis'
  | 'aeviternalis'
  | 'maternalis'
  | 'christianalis'
  | 'divinalis'
  | 'exemplificalis'
  | 'quaestionalis';

export type ArborPart =
  'radices' | 'truncus' | 'branchae' | 'rami' | 'folia' | 'flores' | 'fructus';

export const ARBOR_PART_LABELS_PT: Readonly<Record<ArborPart, string>> = {
  radices: 'Raízes (Radices)',
  truncus: 'Tronco (Truncus)',
  branchae: 'Ramos (Branchae)',
  rami: 'Raminhos (Rami)',
  folia: 'Folhas (Folia)',
  flores: 'Flores (Flores)',
  fructus: 'Frutos (Fructus)',
};

export interface ArborSpec {
  readonly id: ArborId;
  readonly index: number;
  readonly latinName: string;
  readonly ptName: string;
  readonly element: LullElement;
  readonly primaryLetter: LullLetter;
  readonly parts: Readonly<Record<ArborPart, string>>;
  readonly minecraftDomainPt: string;
  readonly doctrinePt: string;
}

export const ARBOR_SCIENTIAE_16: readonly ArborSpec[] = [
  {
    id: 'elementalis',
    index: 1,
    latinName: 'Arbor Elementalis',
    ptName: 'Árvore Elemental',
    element: 'Ignis',
    primaryLetter: 'E',
    parts: {
      radices: '18 Princípios Gerais e correlativos (-tivum/-bile/-are)',
      truncus: 'Hyle / Chaos — primeiro corpo contínuo universal',
      branchae: '4 Elementos Simples (Ignis, Aer, Aqua, Terra)',
      rami: '4 Massas Sensíveis, pedras e metais congelados',
      folia: '9 Acidentes Naturais (quantidade, qualidade, ação, paixão...)',
      flores: 'Instrumentos naturais (operar e gerar)',
      fructus: 'Corpora elementata individuados (rocha, metal, água)',
    },
    minecraftDomainPt:
      'Rochas, minérios, lava, água, fogo, ar, transmutação física e Insertio (#75).',
    doctrinePt: 'Arbor Scientiae fóls. 3–49: Quadrângulo, Círculo e Triângulo elemental.',
  },
  {
    id: 'vegetalis',
    index: 2,
    latinName: 'Arbor Vegetalis',
    ptName: 'Árvore Vegetal',
    element: 'Terra',
    primaryLetter: 'H',
    parts: {
      radices: '18 Princípios dúplices (elementais + vegetativos)',
      truncus: 'Tronco elemental visível + seiva vegetativa invisível',
      branchae: '4 Potências: Appetitiva, Retentiva, Digestiva, Expulsiva',
      rami: 'Geração, Corrupção, Privação e Renovação',
      folia: 'Folhas visíveis, cor, sabor, odor e 4 graus botânicos',
      flores: 'Potência/objeto/ato germinativo (pimenta 4° até anis 1°)',
      fructus: 'Árvores, frutos, sementes e fungos individuados',
    },
    minecraftDomainPt: 'Silvicultura BFS, poda, enxertia Insertio, safras, musgo e fungos.',
    doctrinePt: 'Arbor Scientiae fóls. 49–56: enxerto de oliveira em zambujeiro.',
  },
  {
    id: 'sensualis',
    index: 3,
    latinName: 'Arbor Sensualis',
    ptName: 'Árvore Sensual',
    element: 'Aqua',
    primaryLetter: 'G',
    parts: {
      radices: '18 Princípios tríplices (elem. + veg. + sensuais)',
      truncus: 'Corpo sensitivo e Sensus Communis',
      branchae: '6 Sentidos: Visão, Audição, Olfato, Paladar, Tato e Affatus',
      rami: 'Órgãos internos (coração, cérebro, fígado) e membros',
      folia: 'Acidentes tríplices (dor, prazer, movimento, repouso)',
      flores: 'Atos sensitivos (videre, audire, odorare, gustare, tangere, affari)',
      fructus: 'Animais e criaturas sensíveis (o Leão das 100 Formas)',
    },
    minecraftDomainPt: 'Animais, pastoreio, voz pacificadora Affatus, percepção e bestas.',
    doctrinePt: 'Arbor Scientiae fóls. 56–78: o 6º sentido Affatus é o mais nobre.',
  },
  {
    id: 'imaginalis',
    index: 4,
    latinName: 'Arbor Imaginalis',
    ptName: 'Árvore Imaginal',
    element: 'Caelum',
    primaryLetter: 'F',
    parts: {
      radices: 'Semelhanças dos 18 princípios reais',
      truncus: 'Tronco comum de impressões (como selo em cera / espelho)',
      branchae: '14 Semelhanças (4 elem. + 4 veg. + 6 sens.)',
      rami: 'Formas dos órgãos e potências interiores',
      folia: 'Semelhanças dos 9 acidentes (figuras, números, sombras)',
      flores: 'Atos de elementare, vegetare e sentire em imagem',
      fructus: 'Imaginatum — fundamento das artes mecânicas e liberais',
    },
    minecraftDomainPt: 'Óptica, catóptrica, espelhos ustórios, ilusões, sculk e projetos.',
    doctrinePt: 'Arbor Scientiae fóls. 78–91: base de toda invenção técnica e geométrica.',
  },
  {
    id: 'humanalis',
    index: 5,
    latinName: 'Arbor Humanalis',
    ptName: 'Árvore Humanal',
    element: 'Ignis',
    primaryLetter: 'E',
    parts: {
      radices: 'Princípios corporais e espirituais conjugados',
      truncus: 'Genus humanum (5 naturezas em tertius numerus)',
      branchae: 'Memória, Intelecto, Vontade + 7 Artes Mecânicas/Liberais',
      rami: 'Correlativos das faculdades da alma racional',
      folia: 'Hábitos: Agricultura, Fabrilis, Arquitetura, Navegação, Música',
      flores: '5 atos: elementar, vegetar, sentir, imaginar, raciocinar',
      fructus: 'O Homem agente (recordar, entender e amar)',
    },
    minecraftDomainPt: 'Artes mecânicas, forja, bússola, navegação, culinária e ferramentas.',
    doctrinePt: 'Arbor Scientiae fóls. 91–121: microcosmo reunindo os reinos inferiores.',
  },
  {
    id: 'moralis',
    index: 6,
    latinName: 'Arbor Moralis',
    ptName: 'Árvore Moral',
    element: 'Caelum',
    primaryLetter: 'B',
    parts: {
      radices: '18 semelhanças morais (vs. 4 raízes do pecado)',
      truncus: 'Hábito moral (Mos) vs. Peccatum',
      branchae: '7 Virtudes (4 Cardeais + 3 Teologais) × 7 Vícios Capitais',
      rami: 'Atos ativos/passivos de cada virtude e vício',
      folia: 'Circunstâncias e 9 acidentes morais',
      flores: 'Méritos adquiridos vs. culpas cometidas',
      fructus: 'Recompensa justa (Merces) vs. pena corretiva',
    },
    minecraftDomainPt: 'Matriz Moral 9×9 (1.75×), purgação de vícios e buffs virtuosos.',
    doctrinePt: 'Arbor Scientiae fóls. 122–163: virtude como meio geométrico (Kircher).',
  },
  {
    id: 'imperialis',
    index: 7,
    latinName: 'Arbor Imperialis',
    ptName: 'Árvore Imperial',
    element: 'Aer',
    primaryLetter: 'C',
    parts: {
      radices: '18 princípios comunitários no bem comum',
      truncus: 'Commune Regimen (governo ordenado)',
      branchae: '10 Ofícios do Reino (Barões, Juízes, Guardas, Conselheiros)',
      rami: '7 Virtudes do Príncipe (Justiça, Amor, Temor, Sabedoria...)',
      folia: '40 Formas Gerais do Direito e leis civis',
      flores: 'Ordenanças, sentenças e muralhas defensivas',
      fructus: 'Pax Gentium — paz cívica e proteção de aldeias',
    },
    minecraftDomainPt: 'Muralhas, cidadelas, proteção de aldeões, justiça e fronteiras.',
    doctrinePt: 'Arbor Scientiae fóls. 164–180: ordem civil espelhando a harmonia cósmica.',
  },
  {
    id: 'apostolicalis',
    index: 8,
    latinName: 'Arbor Apostolicalis',
    ptName: 'Árvore Apostólica',
    element: 'Caelum',
    primaryLetter: 'B',
    parts: {
      radices: 'Virtudes cardeais e teologais',
      truncus: 'Ministério unitivo de paz e ensino',
      branchae: 'Hierarquia de custódia e conselho',
      rami: 'Preceitos fundamentais aplicados às 7 potências',
      folia: '7 Sacramentos e disciplina canônica',
      flores: '14 Artigos da Fé (provas por rationes necessariae)',
      fructus: 'Salvatio gentium — harmonia universal dos povos',
    },
    minecraftDomainPt: 'Santuários sagrados, exorcismo de mortos-vivos e dissipação de trevas.',
    doctrinePt: 'Arbor Scientiae fóls. 180–240: exorcismo da confusão e zelo da verdade.',
  },
  {
    id: 'coelestialis',
    index: 9,
    latinName: 'Arbor Coelestialis',
    ptName: 'Árvore Celestial',
    element: 'Terra',
    primaryLetter: 'D',
    parts: {
      radices: '17 Princípios Gerais (sem Contrariedade incorruptível)',
      truncus: 'Caeli / Firmamentum em rotação circular',
      branchae: '12 Signos Sazonais (Prim=Ar, Ver=Fogo, Out=Terra, Inv=Água)',
      rami: '7 Planetas × 7 Metais (Sol/Ouro, Lua/Prata, Marte/Ferro...)',
      folia: 'Luz, sombra, órbitas e fases astrais',
      flores: 'Domicílios planetários e influências meteorológicas',
      fructus: 'Ciclos naturais, marés, clima e frutos da estação',
    },
    minecraftDomainPt: 'Relógio solar, ciclo elemental de 24h, clima, marés e Dimensão End.',
    doctrinePt: 'Arbor Scientiae fóls. 240–255: os céus carecem de contrariedade intrínseca.',
  },
  {
    id: 'angelicalis',
    index: 10,
    latinName: 'Arbor Angelicalis',
    ptName: 'Árvore Angélica',
    element: 'Aer',
    primaryLetter: 'C',
    parts: {
      radices: '17 princípios espirituais criados ex nihilo',
      truncus: 'Substância espiritual sem massa corpórea',
      branchae: 'Memória, Intelecto e Vontade puras',
      rami: 'Tríades correlativas diretas sem órgãos sensíveis',
      folia: '3 Hierarquias / 9 Ordens (correspondendo aos 9 Sujeitos)',
      flores: 'Atos instantâneos supralocais',
      fructus: 'Iluminação e serviço às esferas inferiores',
    },
    minecraftDomainPt: 'Voo, queda lenta, teleporte supralocal, Allay e luz etérea.',
    doctrinePt: 'Arbor Scientiae fóls. 256–271: cada anjo é sua própria espécie.',
  },
  {
    id: 'aeviternalis',
    index: 11,
    latinName: 'Arbor Aeviternalis',
    ptName: 'Árvore Eviternal',
    element: 'Terra',
    primaryLetter: 'D',
    parts: {
      radices: 'Méritos e culpas permanentes',
      truncus: 'Duração eviterna (com início, sem fim)',
      branchae: 'Paradisus (luz serena) e Infernus (fogo contrário)',
      rami: 'Retribuições duráveis e hábitos fixados',
      folia: 'Tempo sem sucessão e preservação imutável',
      flores: 'Glorificações e contenção das oposições',
      fructus: 'Complementa finium — consumação dos fins',
    },
    minecraftDomainPt: 'Estase temporal, âncoras perpétuas, Nether e fogo/gelo eternos.',
    doctrinePt: 'Arbor Scientiae fóls. 271–285: tempo, eviternidade e eternidade.',
  },
  {
    id: 'maternalis',
    index: 12,
    latinName: 'Arbor Maternalis',
    ptName: 'Árvore Maternal',
    element: 'Caelum',
    primaryLetter: 'B',
    parts: {
      radices: 'Restauração da criação corporal',
      truncus: 'Habitus plurium tactuum (amparo universal)',
      branchae: 'Harmonia entre natureza celeste e terrena',
      rami: 'Misericordia, Spes, Pietas, Advocatio, Humilitas',
      folia: '9 acidentes guardados em equilíbrio',
      flores: 'Atos de compaixão e proteção ativa',
      fructus: 'Refúgio vivo e consolidação da paz',
    },
    minecraftDomainPt: 'Cura pastoral, proteção de rebanhos/aliados, refúgio e abrigo.',
    doctrinePt: 'Arbor Scientiae fóls. 286–295: mediação misericordiosa.',
  },
  {
    id: 'christianalis',
    index: 13,
    latinName: 'Arbor Christianalis',
    ptName: 'Árvore Cristianal',
    element: 'Caelum',
    primaryLetter: 'B',
    parts: {
      radices: 'Princípios superiores e inferiores enxertados',
      truncus: 'União harmônica de dois graus do ser',
      branchae: 'Natureza luminosa e natureza corpórea',
      rami: 'Respectus mútuos entre espírito e matéria',
      folia: 'Obras curativas e reparadoras',
      flores: 'Provas combinatórias de concordância plena',
      fructus: 'Recreatio — renovação integral do ferido',
    },
    minecraftDomainPt: 'Purificação suprema, absorção dourada e conversão de males em vigor.',
    doctrinePt: 'Arbor Scientiae fóls. 296–337: restauração por enxerto superior.',
  },
  {
    id: 'divinalis',
    index: 14,
    latinName: 'Arbor Divinalis',
    ptName: 'Árvore Divinal',
    element: 'Caelum',
    primaryLetter: 'B',
    parts: {
      radices: '9 Dignidades convertíveis em essência una',
      truncus: 'Substância simples sem tertius numerus',
      branchae: 'Relações originárias intrínsecas',
      rami: 'Geração e respiração harmônicas',
      folia: 'Negação de acidentes e privação',
      flores: 'Câmaras quaternárias de perfeição',
      fructus: 'Complementum — plenitude de ser e glória',
    },
    minecraftDomainPt: 'Faróis (Beacon/Conduit), luz pura, Gloria Nova e coroação de efeitos.',
    doctrinePt: 'Arbor Scientiae fóls. 338–376: fonte da unidade da Arte.',
  },
  {
    id: 'exemplificalis',
    index: 15,
    latinName: 'Arbor Exemplificalis',
    ptName: 'Árvore Exemplifical',
    element: 'Aer',
    primaryLetter: 'I',
    parts: {
      radices: 'Analogias entre as 14 árvores anteriores',
      truncus: 'Espelho alegórico e memória viva',
      branchae: 'Narrationes (fábulas) e Proverbia (aforismos)',
      rami: 'Exemplos de metais, ervas, astros e bestas',
      folia: 'Comparações morais e físicas (ex.: Mercúrio e o alquimista)',
      flores: 'Sentenças concisas mnemônicas',
      fructus: 'Sabedoria prática aplicável no cotidiano',
    },
    minecraftDomainPt: 'Sinos, música Musarithmica, provérbios na Lente e compactação lógica.',
    doctrinePt: 'Arbor Scientiae fóls. 377–442: ensinar pelos exemplos da natureza.',
  },
  {
    id: 'quaestionalis',
    index: 16,
    latinName: 'Arbor Quaestionalis',
    ptName: 'Árvore Questional',
    element: 'Terra',
    primaryLetter: 'K',
    parts: {
      radices: 'Questões sobre as Raízes das 15 árvores',
      truncus: '4.000 Questões ordenadas em método',
      branchae: 'Questões sobre os Ramos e Elementos',
      rami: 'Questões sobre Órgãos e Operações',
      folia: 'Questões sobre Acidentes e Regras B–2K',
      flores: '3 métodos: remissão, máximas e síntese',
      fructus: 'Invenção exata de contra-câmaras e soluções',
    },
    minecraftDomainPt: 'Lente Epistemológica, radar mineral estratificado e diagnóstico.',
    doctrinePt: 'Arbor Scientiae fóls. 442–690: resolução universal de problemas.',
  },
];

const ARBOR_BY_ID = new Map<ArborId, ArborSpec>(ARBOR_SCIENTIAE_16.map((a) => [a.id, a]));

export function getArborById(id: ArborId): ArborSpec {
  const found = ARBOR_BY_ID.get(id);
  if (!found) {
    throw new Error(`Unknown ArborId: ${id}`);
  }
  return found;
}

export function classifyWorldTargetToArbor(
  typeId: string,
  kind: 'entity' | 'block',
): { readonly arbor: ArborSpec; readonly part: ArborPart } {
  const id = typeId.replace('minecraft:', '');

  if (kind === 'block') {
    if (
      id.includes('beacon') ||
      id.includes('conduit') ||
      id.includes('enchanting_table') ||
      id.includes('lectern')
    ) {
      return { arbor: getArborById('divinalis'), part: 'flores' };
    }
    if (
      id.includes('log') ||
      id.includes('leaves') ||
      id.includes('sapling') ||
      id.includes('wheat') ||
      id.includes('carrot') ||
      id.includes('potato') ||
      id.includes('beetroot') ||
      id.includes('moss') ||
      id.includes('fungus') ||
      id.includes('stem') ||
      id.includes('grass') ||
      id.includes('flower') ||
      id.includes('poppy') ||
      id.includes('dandelion') ||
      id.includes('kelp') ||
      id.includes('vine')
    ) {
      return {
        arbor: getArborById('vegetalis'),
        part: id.includes('sapling') ? 'radices' : id.includes('log') ? 'truncus' : 'folia',
      };
    }
    if (
      id.includes('end_') ||
      id.includes('purpur') ||
      id.includes('amethyst') ||
      id.includes('glowstone') ||
      id.includes('sea_lantern')
    ) {
      return { arbor: getArborById('coelestialis'), part: 'branchae' };
    }
    if (
      id.includes('sculk') ||
      id.includes('redstone') ||
      id.includes('bell') ||
      id.includes('noteblock') ||
      id.includes('comparator') ||
      id.includes('repeater')
    ) {
      return { arbor: getArborById('imaginalis'), part: 'folia' };
    }
    if (
      id.includes('furnace') ||
      id.includes('anvil') ||
      id.includes('chest') ||
      id.includes('barrel') ||
      id.includes('brewing') ||
      id.includes('crafting') ||
      id.includes('hopper') ||
      id.includes('door')
    ) {
      return { arbor: getArborById('humanalis'), part: 'folia' };
    }
    if (id.includes('soul_') || id.includes('nether') || id.includes('obsidian')) {
      return { arbor: getArborById('aeviternalis'), part: 'branchae' };
    }
    return {
      arbor: getArborById('elementalis'),
      part: id.includes('ore') || id.includes('block') ? 'rami' : 'fructus',
    };
  }

  // Entities
  if (id === 'player' || id === 'villager_v2' || id === 'wandering_trader') {
    return { arbor: getArborById('humanalis'), part: 'fructus' };
  }
  if (id === 'allay' || id === 'vex' || id === 'phantom' || id === 'breeze' || id === 'ghast') {
    return { arbor: getArborById('angelicalis'), part: 'folia' };
  }
  if (id === 'enderman' || id === 'shulker' || id === 'endermite' || id === 'ender_dragon') {
    return { arbor: getArborById('coelestialis'), part: 'rami' };
  }
  if (id === 'warden' || id === 'witch' || id === 'illusioner' || id === 'evocation_illager') {
    return { arbor: getArborById('imaginalis'), part: 'truncus' };
  }
  if (id === 'mooshroom' || id === 'bogged' || id === 'sniffer') {
    return { arbor: getArborById('vegetalis'), part: 'fructus' };
  }
  if (
    id === 'zombie' ||
    id === 'skeleton' ||
    id === 'wither_skeleton' ||
    id === 'drowned' ||
    id === 'husk' ||
    id === 'stray' ||
    id === 'zombie_pigman'
  ) {
    return { arbor: getArborById('moralis'), part: 'fructus' };
  }
  if (id === 'iron_golem' || id === 'snow_golem') {
    return { arbor: getArborById('elementalis'), part: 'fructus' };
  }
  if (id === 'blaze' || id === 'magma_cube') {
    return { arbor: getArborById('elementalis'), part: 'branchae' };
  }
  if (id === 'pillager' || id === 'vindicator' || id === 'ravager') {
    return { arbor: getArborById('imperialis'), part: 'branchae' };
  }
  return { arbor: getArborById('sensualis'), part: 'fructus' };
}
