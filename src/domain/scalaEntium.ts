import { ELEMENT_QUALITIES, getAlphabetEntry } from './lullianCanon.js';
import type { LullElement, LullLetter, ScalaEntiumEntry } from './types.js';

interface EntitySeed {
  readonly id: string;
  readonly displayPt: string;
  readonly displayLatin: string;
  readonly rung: LullLetter;
  readonly element: LullElement;
  readonly virtueLetter: LullLetter;
  readonly viceLetter: LullLetter;
  readonly roleSummaryPt: string;
  readonly recommendedCounter: string;
  readonly alchemyNotePt: string;
}

const ENTITY_SEEDS: readonly EntitySeed[] = [
  // C — Angelus (Celestial / Aerial / Ethereal / Dread Sovereign)
  {
    id: 'minecraft:allay',
    displayPt: 'Allay',
    displayLatin: 'Nuntius Caelestis',
    rung: 'C',
    element: 'Caelum',
    virtueLetter: 'H',
    viceLetter: 'B',
    roleSummaryPt: 'Mensageiro harmônico que recolhe itens e ressoa música.',
    recommendedCounter: 'BGH',
    alchemyNotePt: 'Abençoável com Bondade (BCD) e notas harmônicas (K).',
  },
  {
    id: 'minecraft:vex',
    displayPt: 'Vex',
    displayLatin: 'Spiritus Iracundus',
    rung: 'C',
    element: 'Aer',
    virtueLetter: 'C',
    viceLetter: 'H',
    roleSummaryPt: 'Espírito alado intangível invocado por Evocadores.',
    recommendedCounter: 'BBB',
    alchemyNotePt: 'Vulnerável a Exorcismo (B) e Estase (D).',
  },
  {
    id: 'minecraft:phantom',
    displayPt: 'Phantom',
    displayLatin: 'Umbra Noctis',
    rung: 'C',
    element: 'Aer',
    virtueLetter: 'B',
    viceLetter: 'F',
    roleSummaryPt: 'Criatura noturna dos céus que persegue os insones.',
    recommendedCounter: 'BHI',
    alchemyNotePt: 'Repelido por luz (BFK) e purificação contra mortos-vivos.',
  },
  {
    id: 'minecraft:breeze',
    displayPt: 'Breeze',
    displayLatin: 'Turbo Aeris',
    rung: 'C',
    element: 'Aer',
    virtueLetter: 'D',
    viceLetter: 'E',
    roleSummaryPt: 'Vórtice aéreo das Câmaras de Provação.',
    recommendedCounter: 'DHK',
    alchemyNotePt: 'Sofre Contrariedade (1.35×) contra Terra (D/K).',
  },
  {
    id: 'minecraft:blaze',
    displayPt: 'Blaze',
    displayLatin: 'Spiritus Ignis',
    rung: 'C',
    element: 'Ignis',
    virtueLetter: 'E',
    viceLetter: 'H',
    roleSummaryPt: 'Ígneo alado do Nether; fonte de varetas alquímicas.',
    recommendedCounter: 'DFG',
    alchemyNotePt: 'Sofre Contrariedade (1.35×) contra Água (G).',
  },
  {
    id: 'minecraft:ghast',
    displayPt: 'Ghast',
    displayLatin: 'Vapor Doloris',
    rung: 'C',
    element: 'Ignis',
    virtueLetter: 'I',
    viceLetter: 'K',
    roleSummaryPt: 'Espectro colossal de fogo suspenso no Nether.',
    recommendedCounter: 'GEC',
    alchemyNotePt: 'Vulnerável a Água (G) e golpes lineares de Kircher (E).',
  },
  {
    id: 'minecraft:warden',
    displayPt: 'Warden',
    displayLatin: 'Custos Profundi',
    rung: 'C',
    element: 'Terra',
    virtueLetter: 'D',
    viceLetter: 'H',
    roleSummaryPt: 'Guardião cego de vibração sonora nas Cidades Antigas.',
    recommendedCounter: 'CEK',
    alchemyNotePt: 'Sofre Contrariedade (1.35×) contra Ar (C/F); evite combate direto.',
  },
  {
    id: 'minecraft:ender_dragon',
    displayPt: 'Ender Dragon',
    displayLatin: 'Draco Finis',
    rung: 'C',
    element: 'Caelum',
    virtueLetter: 'D',
    viceLetter: 'E',
    roleSummaryPt: 'Soberano alado do End protegido por cristais celestes.',
    recommendedCounter: 'EEE',
    alchemyNotePt: 'Quinta Essência sombria; use lanças precisas e voo (BCE).',
  },
  {
    id: 'minecraft:wither',
    displayPt: 'Wither',
    displayLatin: 'Umbra Triplex',
    rung: 'C',
    element: 'Ignis',
    virtueLetter: 'B',
    viceLetter: 'H',
    roleSummaryPt: 'Entidade profana de três cabeças, vulnerável ao sagrado.',
    recommendedCounter: 'BBB',
    alchemyNotePt: 'Exorcismo radiante (B) + Água (G) maximizam a purificação.',
  },
  {
    id: 'minecraft:bat',
    displayPt: 'Morcego',
    displayLatin: 'Vespertilio',
    rung: 'C',
    element: 'Aer',
    virtueLetter: 'C',
    viceLetter: 'K',
    roleSummaryPt: 'Alado silencioso das cavernas profundas.',
    recommendedCounter: 'BFK',
    alchemyNotePt: 'Aliança aérea natural; reage à luz harmônica.',
  },
  // D — Caelum (End / Astral)
  {
    id: 'minecraft:enderman',
    displayPt: 'Enderman',
    displayLatin: 'Peregrinus Vacui',
    rung: 'D',
    element: 'Caelum',
    virtueLetter: 'G',
    viceLetter: 'E',
    roleSummaryPt: 'Translocador entre planos; teme a Água por sua natureza.',
    recommendedCounter: 'DFG',
    alchemyNotePt: 'Frio e Água (G) o repelem e estabilizam.',
  },
  {
    id: 'minecraft:shulker',
    displayPt: 'Shulker',
    displayLatin: 'Capsa Levitatis',
    rung: 'D',
    element: 'Terra',
    virtueLetter: 'C',
    viceLetter: 'D',
    roleSummaryPt: 'Carapaça geométrica do End que induz levitação.',
    recommendedCounter: 'CEK',
    alchemyNotePt: 'Ar (C/F) vence sua couraça mineral de Terra.',
  },
  {
    id: 'minecraft:endermite',
    displayPt: 'Endermite',
    displayLatin: 'Vermis Vacui',
    rung: 'D',
    element: 'Caelum',
    virtueLetter: 'B',
    viceLetter: 'K',
    roleSummaryPt: 'Parasita dimensional nascido de pérolas do End.',
    recommendedCounter: 'BHI',
    alchemyNotePt: 'Baixa vitalidade; dispersável com pulso radiante.',
  },
  // E — Homo (Rational & Social Humanoids)
  {
    id: 'minecraft:player',
    displayPt: 'Jogador',
    displayLatin: 'Homo Artifex',
    rung: 'E',
    element: 'Caelum',
    virtueLetter: 'F',
    viceLetter: 'E',
    roleSummaryPt: 'Sujeito racional que opera a Arte Combinatória.',
    recommendedCounter: 'BBB',
    alchemyNotePt: 'Digno de cura, reparo (K) e bênçãos protetoras.',
  },
  {
    id: 'minecraft:villager_v2',
    displayPt: 'Aldeão',
    displayLatin: 'Homo Civis',
    rung: 'E',
    element: 'Terra',
    virtueLetter: 'B',
    viceLetter: 'B',
    roleSummaryPt: 'Cidadão mercador sensível à justiça e proteção.',
    recommendedCounter: 'BGH',
    alchemyNotePt: 'Proteja com Santuário (B) e cure zumbificação (maçã dourada).',
  },
  {
    id: 'minecraft:villager',
    displayPt: 'Aldeão',
    displayLatin: 'Homo Civis',
    rung: 'E',
    element: 'Terra',
    virtueLetter: 'B',
    viceLetter: 'B',
    roleSummaryPt: 'Cidadão mercador sensível à justiça e proteção.',
    recommendedCounter: 'BGH',
    alchemyNotePt: 'Proteja com Santuário (B) e cure zumbificação (maçã dourada).',
  },
  {
    id: 'minecraft:wandering_trader',
    displayPt: 'Comerciante Errante',
    displayLatin: 'Homo Viator',
    rung: 'E',
    element: 'Aer',
    virtueLetter: 'C',
    viceLetter: 'B',
    roleSummaryPt: 'Viajante que traz espécies raras de mundos distantes.',
    recommendedCounter: 'BCD',
    alchemyNotePt: 'Abençoável com cura e proteção contra hostis.',
  },
  {
    id: 'minecraft:pillager',
    displayPt: 'Saqueador',
    displayLatin: 'Praedo Armatus',
    rung: 'E',
    element: 'Terra',
    virtueLetter: 'B',
    viceLetter: 'B',
    roleSummaryPt: 'Hostil racional armado com besta contra aldeias.',
    recommendedCounter: 'CFI',
    alchemyNotePt: 'Sofre Contrariedade (1.35×) contra Ar (C/F).',
  },
  {
    id: 'minecraft:vindicator',
    displayPt: 'Vindicador',
    displayLatin: 'Bellator Iracundus',
    rung: 'E',
    element: 'Ignis',
    virtueLetter: 'D',
    viceLetter: 'H',
    roleSummaryPt: 'Guerreiro implacável de machado; exige estase e controle.',
    recommendedCounter: 'GEC',
    alchemyNotePt: 'Sofre Contrariedade (1.35×) contra Água (G).',
  },
  {
    id: 'minecraft:evocation_illager',
    displayPt: 'Evocador',
    displayLatin: 'Magus Umbrae',
    rung: 'E',
    element: 'Caelum',
    virtueLetter: 'F',
    viceLetter: 'E',
    roleSummaryPt: 'Conjurador rival que invoca presas e espíritos Vex.',
    recommendedCounter: 'EEE',
    alchemyNotePt: 'Interrompa com feixe cirúrgico (E/K) ou silêncio temporal (D).',
  },
  {
    id: 'minecraft:witch',
    displayPt: 'Bruxa',
    displayLatin: 'Venefica',
    rung: 'E',
    element: 'Aqua',
    virtueLetter: 'I',
    viceLetter: 'I',
    roleSummaryPt: 'Alquimista hostil de poções nocivas e cura própria.',
    recommendedCounter: 'EEF',
    alchemyNotePt: 'Sofre Contrariedade (1.35×) contra Fogo (E/H).',
  },
  {
    id: 'minecraft:piglin',
    displayPt: 'Piglin',
    displayLatin: 'Mercator Ignis',
    rung: 'E',
    element: 'Ignis',
    virtueLetter: 'B',
    viceLetter: 'B',
    roleSummaryPt: 'Povo do Nether ávido por ouro e troca justa.',
    recommendedCounter: 'BCD',
    alchemyNotePt: 'Água (G) combate hostis; ouro na mão apazigua.',
  },
  {
    id: 'minecraft:piglin_brute',
    displayPt: 'Piglin Brutal',
    displayLatin: 'Tyrannus Ignis',
    rung: 'E',
    element: 'Ignis',
    virtueLetter: 'D',
    viceLetter: 'E',
    roleSummaryPt: 'Guardião de bastião imune à atração do ouro.',
    recommendedCounter: 'GEC',
    alchemyNotePt: 'Sofre Contrariedade (1.35×) contra Água (G).',
  },
  // F — Imaginativa
  {
    id: 'minecraft:creeper',
    displayPt: 'Creeper',
    displayLatin: 'Bestia Imaginata',
    rung: 'F',
    element: 'Ignis',
    virtueLetter: 'D',
    viceLetter: 'H',
    roleSummaryPt: 'Detonador silencioso; mantenha distância com repulsão ou estase.',
    recommendedCounter: 'DDD',
    alchemyNotePt: 'Água (G) e Estase (D) neutralizam o avanço explosivo.',
  },
  {
    id: 'minecraft:ravager',
    displayPt: 'Devastador',
    displayLatin: 'Taurus Bellicus',
    rung: 'F',
    element: 'Terra',
    virtueLetter: 'C',
    viceLetter: 'H',
    roleSummaryPt: 'Fera de cerco que destrói colheitas e muros frágeis.',
    recommendedCounter: 'CEK',
    alchemyNotePt: 'Sofre Contrariedade (1.35×) contra Ar (C/F).',
  },
  // G — Sensitiva / Bruta
  {
    id: 'minecraft:cow',
    displayPt: 'Vaca',
    displayLatin: 'Bos Domesticus',
    rung: 'G',
    element: 'Terra',
    virtueLetter: 'B',
    viceLetter: 'C',
    roleSummaryPt: 'Animal dócil provedor de leite e couro.',
    recommendedCounter: 'BGH',
    alchemyNotePt: 'Reage à bênção pastoral (cura e reprodução).',
  },
  {
    id: 'minecraft:sheep',
    displayPt: 'Ovelha',
    displayLatin: 'Ovis Lanata',
    rung: 'G',
    element: 'Aer',
    virtueLetter: 'B',
    viceLetter: 'K',
    roleSummaryPt: 'Provedora de lã; tosquiável em área por Bênção Pastoral.',
    recommendedCounter: 'BGH',
    alchemyNotePt: 'Com tesoura na mão secundária, tosquia segura em área.',
  },
  {
    id: 'minecraft:pig',
    displayPt: 'Porco',
    displayLatin: 'Sus Domesticus',
    rung: 'G',
    element: 'Terra',
    virtueLetter: 'C',
    viceLetter: 'C',
    roleSummaryPt: 'Animal manso de criação e montaria.',
    recommendedCounter: 'BGH',
    alchemyNotePt: 'Abençoável com cura e vitalidade.',
  },
  {
    id: 'minecraft:chicken',
    displayPt: 'Galinha',
    displayLatin: 'Gallina',
    rung: 'G',
    element: 'Aer',
    virtueLetter: 'H',
    viceLetter: 'F',
    roleSummaryPt: 'Ave doméstica produtora de ovos e penas.',
    recommendedCounter: 'BGH',
    alchemyNotePt: 'Penas servem de catalisador aéreo (C) na mão secundária.',
  },
  {
    id: 'minecraft:horse',
    displayPt: 'Cavalo',
    displayLatin: 'Equus',
    rung: 'G',
    element: 'Aer',
    virtueLetter: 'D',
    viceLetter: 'E',
    roleSummaryPt: 'Montaria veloz digna de cura e velocidade harmônica.',
    recommendedCounter: 'BCD',
    alchemyNotePt: 'Bênção Pastoral (B) restaura vigor completo.',
  },
  {
    id: 'minecraft:wolf',
    displayPt: 'Lobo',
    displayLatin: 'Lupus Fidelis',
    rung: 'G',
    element: 'Terra',
    virtueLetter: 'I',
    viceLetter: 'H',
    roleSummaryPt: 'Companheiro fiel que defende o conjurador.',
    recommendedCounter: 'BBB',
    alchemyNotePt: 'Santuário (B) cura lobos aliados sem feri-los.',
  },
  {
    id: 'minecraft:cat',
    displayPt: 'Gato',
    displayLatin: 'Felis Custos',
    rung: 'G',
    element: 'Aer',
    virtueLetter: 'C',
    viceLetter: 'F',
    roleSummaryPt: 'Guardião doméstico que afugenta Creepers e Phantoms.',
    recommendedCounter: 'BGH',
    alchemyNotePt: 'Aliado natural de proteção silenciosa.',
  },
  {
    id: 'minecraft:fox',
    displayPt: 'Raposa',
    displayLatin: 'Vulpes',
    rung: 'G',
    element: 'Terra',
    virtueLetter: 'C',
    viceLetter: 'B',
    roleSummaryPt: 'Caçadora ágil das taigas noturnas.',
    recommendedCounter: 'BGH',
    alchemyNotePt: 'Protegida por magias de cura e flora.',
  },
  {
    id: 'minecraft:bee',
    displayPt: 'Abelha',
    displayLatin: 'Apis Laboriosa',
    rung: 'G',
    element: 'Aer',
    virtueLetter: 'H',
    viceLetter: 'F',
    roleSummaryPt: 'Polinizadora essencial que acelera colheitas.',
    recommendedCounter: 'HHH',
    alchemyNotePt: 'Harmonia máxima com Viriditas (H) e lavouras.',
  },
  {
    id: 'minecraft:axolotl',
    displayPt: 'Axolote',
    displayLatin: 'Salamandra Aquatica',
    rung: 'G',
    element: 'Aqua',
    virtueLetter: 'B',
    viceLetter: 'H',
    roleSummaryPt: 'Anfíbio curador das cavernas alagadas.',
    recommendedCounter: 'BGI',
    alchemyNotePt: 'Concorda com Água (G) e regeneração vital.',
  },
  {
    id: 'minecraft:dolphin',
    displayPt: 'Golfinho',
    displayLatin: 'Delphinus',
    rung: 'G',
    element: 'Aqua',
    virtueLetter: 'C',
    viceLetter: 'F',
    roleSummaryPt: 'Guia oceânico que acelera navegadores.',
    recommendedCounter: 'BGI',
    alchemyNotePt: 'Protegido por magias aquáticas (G).',
  },
  {
    id: 'minecraft:squid',
    displayPt: 'Lula',
    displayLatin: 'Loligo',
    rung: 'G',
    element: 'Aqua',
    virtueLetter: 'K',
    viceLetter: 'K',
    roleSummaryPt: 'Criatura marinha fonte de tinta para códices.',
    recommendedCounter: 'BGI',
    alchemyNotePt: 'Tinta serve ao estudo e catalogação.',
  },
  {
    id: 'minecraft:glow_squid',
    displayPt: 'Lula Brilhante',
    displayLatin: 'Loligo Lucens',
    rung: 'G',
    element: 'Aqua',
    virtueLetter: 'I',
    viceLetter: 'K',
    roleSummaryPt: 'Molusco bioluminescente das cavernas inundadas.',
    recommendedCounter: 'BFK',
    alchemyNotePt: 'Afinidade com Luz (BFK) e Água.',
  },
  {
    id: 'minecraft:guardian',
    displayPt: 'Guardião',
    displayLatin: 'Custos Maris',
    rung: 'G',
    element: 'Aqua',
    virtueLetter: 'E',
    viceLetter: 'G',
    roleSummaryPt: 'Sentinela aquática armada com feixe prismático.',
    recommendedCounter: 'EEF',
    alchemyNotePt: 'Sofre Contrariedade (1.35×) contra Fogo/Raio (E/H).',
  },
  {
    id: 'minecraft:elder_guardian',
    displayPt: 'Guardião Ancião',
    displayLatin: 'Archicustos Maris',
    rung: 'G',
    element: 'Aqua',
    virtueLetter: 'E',
    viceLetter: 'E',
    roleSummaryPt: 'Mestre dos monumentos que impõe fadiga mineral.',
    recommendedCounter: 'EEE',
    alchemyNotePt: 'Purificação (B) remove fadiga; Raio (E) vence Água.',
  },
  {
    id: 'minecraft:spider',
    displayPt: 'Aranha',
    displayLatin: 'Aranea',
    rung: 'G',
    element: 'Terra',
    virtueLetter: 'I',
    viceLetter: 'G',
    roleSummaryPt: 'Escaladora noturna; neutra sob plena luz solar.',
    recommendedCounter: 'CFI',
    alchemyNotePt: 'Sofre Contrariedade (1.35×) contra Ar (C/F).',
  },
  {
    id: 'minecraft:cave_spider',
    displayPt: 'Aranha das Cavernas',
    displayLatin: 'Aranea Venenosa',
    rung: 'G',
    element: 'Terra',
    virtueLetter: 'B',
    viceLetter: 'G',
    roleSummaryPt: 'Artrópode peçonhento de minas abandonadas.',
    recommendedCounter: 'BBB',
    alchemyNotePt: 'Use Santuário (B) para purificar veneno imediatamente.',
  },
  {
    id: 'minecraft:silverfish',
    displayPt: 'Traça',
    displayLatin: 'Lepisma Petrae',
    rung: 'G',
    element: 'Terra',
    virtueLetter: 'F',
    viceLetter: 'K',
    roleSummaryPt: 'Praga pétrea que emerge de tijolos infestados.',
    recommendedCounter: 'CEK',
    alchemyNotePt: 'Ar (C/F) dispersa o enxame.',
  },
  {
    id: 'minecraft:slime',
    displayPt: 'Slime',
    displayLatin: 'Limus Elasticus',
    rung: 'G',
    element: 'Aqua',
    virtueLetter: 'E',
    viceLetter: 'C',
    roleSummaryPt: 'Matéria viscosa que se divide ao ser golpeada.',
    recommendedCounter: 'EHK',
    alchemyNotePt: 'Fogo (E/H) evapora e vence Água (1.35×).',
  },
  {
    id: 'minecraft:magma_cube',
    displayPt: 'Cubo de Magma',
    displayLatin: 'Limus Ignis',
    rung: 'G',
    element: 'Ignis',
    virtueLetter: 'G',
    viceLetter: 'H',
    roleSummaryPt: 'Massa ígnea saltitante do Nether.',
    recommendedCounter: 'DFG',
    alchemyNotePt: 'Água/Gelo (G) aplica Contrariedade (1.35×).',
  },
  {
    id: 'minecraft:hoglin',
    displayPt: 'Hoglin',
    displayLatin: 'Aper Ignis',
    rung: 'G',
    element: 'Ignis',
    virtueLetter: 'D',
    viceLetter: 'H',
    roleSummaryPt: 'Fera carmesim do Nether; foge de fungos distorcidos.',
    recommendedCounter: 'GEC',
    alchemyNotePt: 'Água (G) vence Fogo por Contrariedade.',
  },
  {
    id: 'minecraft:camel',
    displayPt: 'Camelo',
    displayLatin: 'Camelus',
    rung: 'G',
    element: 'Terra',
    virtueLetter: 'D',
    viceLetter: 'F',
    roleSummaryPt: 'Montaria resistente dos desertos áridos.',
    recommendedCounter: 'BCD',
    alchemyNotePt: 'Abençoável com cura e vigor.',
  },
  {
    id: 'minecraft:armadillo',
    displayPt: 'Tatu',
    displayLatin: 'Dasypus',
    rung: 'G',
    element: 'Terra',
    virtueLetter: 'D',
    viceLetter: 'K',
    roleSummaryPt: 'Fauna encouraçada da savana; fornece escamas para lobos.',
    recommendedCounter: 'BGH',
    alchemyNotePt: 'Protegido por Bênção Pastoral (B).',
  },
  {
    id: 'minecraft:turtle',
    displayPt: 'Tartaruga',
    displayLatin: 'Testudo',
    rung: 'G',
    element: 'Aqua',
    virtueLetter: 'D',
    viceLetter: 'K',
    roleSummaryPt: 'Símbolo de constância marinha e longevidade.',
    recommendedCounter: 'BGI',
    alchemyNotePt: 'Afinidade com Duração (D) e Água (G).',
  },
  {
    id: 'minecraft:parrot',
    displayPt: 'Papagaio',
    displayLatin: 'Psittacus',
    rung: 'G',
    element: 'Aer',
    virtueLetter: 'K',
    viceLetter: 'K',
    roleSummaryPt: 'Imitador musical das selvas tropicais.',
    recommendedCounter: 'BGH',
    alchemyNotePt: 'Responde à harmonia sonora (K).',
  },
  {
    id: 'minecraft:goat',
    displayPt: 'Cabra',
    displayLatin: 'Capra Montana',
    rung: 'G',
    element: 'Terra',
    virtueLetter: 'D',
    viceLetter: 'H',
    roleSummaryPt: 'Saltadora das montanhas gélidas; fonte de chifres musicais.',
    recommendedCounter: 'BGH',
    alchemyNotePt: 'Abençoável com cura e estabilidade.',
  },
  // H — Vegetativa (Symbiotic Flora-Fauna)
  {
    id: 'minecraft:mooshroom',
    displayPt: 'Coguvaca',
    displayLatin: 'Bos Fungalis',
    rung: 'H',
    element: 'Terra',
    virtueLetter: 'B',
    viceLetter: 'C',
    roleSummaryPt: 'Simbiose bovina-fúngica das ilhas de cogumelos.',
    recommendedCounter: 'HHH',
    alchemyNotePt: 'Santuário (B) e Viriditas (H) preservam a espécie.',
  },
  {
    id: 'minecraft:sniffer',
    displayPt: 'Sniffer',
    displayLatin: 'Indagator Florae',
    rung: 'H',
    element: 'Terra',
    virtueLetter: 'I',
    viceLetter: 'F',
    roleSummaryPt: 'Besta ancestral que fareja sementes extintas.',
    recommendedCounter: 'HHH',
    alchemyNotePt: 'Amplifique lavouras próximas com Florescimento (H).',
  },
  {
    id: 'minecraft:bogged',
    displayPt: 'Bogged',
    displayLatin: 'Ossarium Musci',
    rung: 'H',
    element: 'Aqua',
    virtueLetter: 'B',
    viceLetter: 'F',
    roleSummaryPt: 'Esqueleto coberto de musgo que dispara veneno.',
    recommendedCounter: 'BHI',
    alchemyNotePt: 'Morto-vivo vegetativo: purificado por Bondade (B) e Fogo (E).',
  },
  // I — Elementativa / Mineralia (Golems)
  {
    id: 'minecraft:iron_golem',
    displayPt: 'Golem de Ferro',
    displayLatin: 'Automaton Ferri',
    rung: 'I',
    element: 'Terra',
    virtueLetter: 'D',
    viceLetter: 'H',
    roleSummaryPt: 'Construto mineral protetor das aldeias.',
    recommendedCounter: 'KKK',
    alchemyNotePt: 'Proteja aliados; ferro na mão reforça transmutações.',
  },
  {
    id: 'minecraft:snow_golem',
    displayPt: 'Golem de Neve',
    displayLatin: 'Automaton Nivis',
    rung: 'I',
    element: 'Aqua',
    virtueLetter: 'G',
    viceLetter: 'K',
    roleSummaryPt: 'Construto gélido aliado; vulnerável a fogo e calor.',
    recommendedCounter: 'DFG',
    alchemyNotePt: 'Preservável em climas frios e por magia de Água (G).',
  },
  // K — Instrumentativa / Privatio (Undead as privation of life)
  {
    id: 'minecraft:zombie',
    displayPt: 'Zumbi',
    displayLatin: 'Privatio Vitae',
    rung: 'K',
    element: 'Terra',
    virtueLetter: 'B',
    viceLetter: 'F',
    roleSummaryPt: 'Morto-vivo comum; privação da vida sensitiva.',
    recommendedCounter: 'BBB',
    alchemyNotePt: 'Sofre dano radiante elevado de Exorcismo (B).',
  },
  {
    id: 'minecraft:husk',
    displayPt: 'Zumbi do Deserto',
    displayLatin: 'Privatio Sicca',
    rung: 'K',
    element: 'Terra',
    virtueLetter: 'B',
    viceLetter: 'C',
    roleSummaryPt: 'Morto-vivo árido que inflige fome ao toque.',
    recommendedCounter: 'BHI',
    alchemyNotePt: 'Ar (C/F) e Exorcismo (B) o purificam.',
  },
  {
    id: 'minecraft:drowned',
    displayPt: 'Afogado',
    displayLatin: 'Privatio Aquae',
    rung: 'K',
    element: 'Aqua',
    virtueLetter: 'B',
    viceLetter: 'F',
    roleSummaryPt: 'Morto-vivo marinho capaz de arremessar tridentes.',
    recommendedCounter: 'EEF',
    alchemyNotePt: 'Vulnerável a Fogo/Raio (E) e Exorcismo (B).',
  },
  {
    id: 'minecraft:zombie_villager_v2',
    displayPt: 'Aldeão Zumbi',
    displayLatin: 'Civis Corruptus',
    rung: 'K',
    element: 'Terra',
    virtueLetter: 'B',
    viceLetter: 'B',
    roleSummaryPt: 'Aldeão recuperável com fraqueza e maçã dourada.',
    recommendedCounter: 'BGH',
    alchemyNotePt: 'Prefira purificar debuffs e enfraquecer sem matar.',
  },
  {
    id: 'minecraft:zombie_villager',
    displayPt: 'Aldeão Zumbi',
    displayLatin: 'Civis Corruptus',
    rung: 'K',
    element: 'Terra',
    virtueLetter: 'B',
    viceLetter: 'B',
    roleSummaryPt: 'Aldeão recuperável com fraqueza e maçã dourada.',
    recommendedCounter: 'BGH',
    alchemyNotePt: 'Prefira purificar debuffs e enfraquecer sem matar.',
  },
  {
    id: 'minecraft:skeleton',
    displayPt: 'Esqueleto',
    displayLatin: 'Ossa Errantia',
    rung: 'K',
    element: 'Terra',
    virtueLetter: 'B',
    viceLetter: 'H',
    roleSummaryPt: 'Arqueiro morto-vivo; privação corpórea clássica.',
    recommendedCounter: 'BHI',
    alchemyNotePt: 'Sofre alto dano radiante de Exorcismo (B).',
  },
  {
    id: 'minecraft:stray',
    displayPt: 'Errante Gélido',
    displayLatin: 'Ossa Gelida',
    rung: 'K',
    element: 'Aqua',
    virtueLetter: 'B',
    viceLetter: 'G',
    roleSummaryPt: 'Esqueleto das tundras com flechas de lentidão.',
    recommendedCounter: 'EEF',
    alchemyNotePt: 'Fogo (E) + Exorcismo (B) encerram rapidamente.',
  },
  {
    id: 'minecraft:wither_skeleton',
    displayPt: 'Esqueleto Wither',
    displayLatin: 'Ossa Cineris',
    rung: 'K',
    element: 'Ignis',
    virtueLetter: 'B',
    viceLetter: 'E',
    roleSummaryPt: 'Guardião das fortalezas do Nether; impõe decomposição.',
    recommendedCounter: 'BGI',
    alchemyNotePt: 'Água (G) + Exorcismo (B) purificam com bônus.',
  },
  {
    id: 'minecraft:zombie_pigman',
    displayPt: 'Piglin Zumbi',
    displayLatin: 'Mercator Mortuus',
    rung: 'K',
    element: 'Ignis',
    virtueLetter: 'D',
    viceLetter: 'H',
    roleSummaryPt: 'Neutro até provocado; ataca em bando.',
    recommendedCounter: 'DDD',
    alchemyNotePt: 'Use Estase (D) para evitar agressão coletiva.',
  },
  {
    id: 'minecraft:zoglin',
    displayPt: 'Zoglin',
    displayLatin: 'Aper Mortuus',
    rung: 'K',
    element: 'Ignis',
    virtueLetter: 'B',
    viceLetter: 'H',
    roleSummaryPt: 'Hoglin corrompido que investe contra tudo.',
    recommendedCounter: 'DFG',
    alchemyNotePt: 'Gelo/Água (G) e Exorcismo (B) o contêm.',
  },
];

const ENTITY_MAP = new Map<string, ScalaEntiumEntry>();
for (const seed of ENTITY_SEEDS) {
  const rungEntry = getAlphabetEntry(seed.rung);
  const elSpec = ELEMENT_QUALITIES[seed.element];
  ENTITY_MAP.set(seed.id, {
    id: seed.id,
    kind: 'entity',
    displayPt: seed.displayPt,
    displayLatin: seed.displayLatin,
    rung: seed.rung,
    rungTitlePt: rungEntry.subjectPt,
    rungTitleLatin: rungEntry.subjectLatin,
    element: seed.element,
    properQualityPt: elSpec.properQualityPt,
    appropriatedQualityPt: elSpec.appropriatedQualityPt,
    virtueLetter: seed.virtueLetter,
    viceLetter: seed.viceLetter,
    roleSummaryPt: seed.roleSummaryPt,
    recommendedCounter: seed.recommendedCounter,
    alchemyNotePt: seed.alchemyNotePt,
  });
}

export const SCALA_ENTIUM_ENTITY_COUNT = ENTITY_MAP.size;

function buildBlockEntry(
  id: string,
  displayPt: string,
  displayLatin: string,
  rung: LullLetter,
  element: LullElement,
  virtueLetter: LullLetter,
  viceLetter: LullLetter,
  roleSummaryPt: string,
  recommendedCounter: string,
  alchemyNotePt: string,
): ScalaEntiumEntry {
  const rungEntry = getAlphabetEntry(rung);
  const elSpec = ELEMENT_QUALITIES[element];
  return {
    id,
    kind: 'block',
    displayPt,
    displayLatin,
    rung,
    rungTitlePt: rungEntry.subjectPt,
    rungTitleLatin: rungEntry.subjectLatin,
    element,
    properQualityPt: elSpec.properQualityPt,
    appropriatedQualityPt: elSpec.appropriatedQualityPt,
    virtueLetter,
    viceLetter,
    roleSummaryPt,
    recommendedCounter,
    alchemyNotePt,
  };
}

export function lookupEntityScala(
  typeId: string,
  typeFamilies: readonly string[] = [],
): ScalaEntiumEntry {
  const cleanId = typeId.toLowerCase();
  const exact = ENTITY_MAP.get(cleanId);
  if (exact) return exact;

  if (
    typeFamilies.includes('undead') ||
    cleanId.includes('zombie') ||
    cleanId.includes('skeleton')
  ) {
    return buildEntityFallback(
      cleanId,
      'K',
      'Terra',
      'B',
      'F',
      'Privação vital (morto-vivo); vulnerável a Exorcismo (B).',
      'BHI',
    );
  }
  if (typeFamilies.includes('illager')) {
    return buildEntityFallback(
      cleanId,
      'E',
      'Terra',
      'B',
      'B',
      'Hostil racional (Homo); Ar (C/F) vence Terra.',
      'CFI',
    );
  }
  if (
    typeFamilies.includes('aquatic') ||
    cleanId.includes('fish') ||
    cleanId.includes('salmon') ||
    cleanId.includes('cod')
  ) {
    return buildEntityFallback(
      cleanId,
      'G',
      'Aqua',
      'C',
      'K',
      'Fauna aquática da Escala Sensitiva.',
      'BGI',
    );
  }
  if (typeFamilies.includes('arthropod')) {
    return buildEntityFallback(
      cleanId,
      'G',
      'Terra',
      'I',
      'G',
      'Artrópode da Escala Sensitiva.',
      'CFI',
    );
  }
  if (typeFamilies.includes('monster')) {
    return buildEntityFallback(
      cleanId,
      'G',
      'Ignis',
      'D',
      'H',
      'Criatura hostil; use a Lente para contramedida.',
      'DDD',
    );
  }
  return buildEntityFallback(cleanId, 'G', 'Terra', 'B', 'F', 'Ente da Escala dos Seres.', 'BGH');
}

function buildEntityFallback(
  cleanId: string,
  rung: LullLetter,
  element: LullElement,
  virtueLetter: LullLetter,
  viceLetter: LullLetter,
  roleSummaryPt: string,
  recommendedCounter: string,
): ScalaEntiumEntry {
  const rungEntry = getAlphabetEntry(rung);
  const elSpec = ELEMENT_QUALITIES[element];
  const shortName = cleanId.replace(/^minecraft:/, '').replace(/_/g, ' ');
  return {
    id: cleanId,
    kind: 'entity',
    displayPt: shortName.charAt(0).toUpperCase() + shortName.slice(1),
    displayLatin: `${rungEntry.subjectLatin} Indeterminatum`,
    rung,
    rungTitlePt: rungEntry.subjectPt,
    rungTitleLatin: rungEntry.subjectLatin,
    element,
    properQualityPt: elSpec.properQualityPt,
    appropriatedQualityPt: elSpec.appropriatedQualityPt,
    virtueLetter,
    viceLetter,
    roleSummaryPt,
    recommendedCounter,
    alchemyNotePt: `Use câmara ${recommendedCounter} conforme o degrau ${rungEntry.subjectPt}.`,
  };
}

export function lookupBlockScala(typeId: string): ScalaEntiumEntry {
  const id = typeId.toLowerCase();
  const shortName = id.replace(/^minecraft:/, '').replace(/_/g, ' ');
  const label = shortName.charAt(0).toUpperCase() + shortName.slice(1);

  // K — Functional / Instrumentativa
  if (
    id.includes('furnace') ||
    id.includes('smoker') ||
    id.includes('crafting_table') ||
    id.includes('anvil') ||
    id.includes('chest') ||
    id.includes('barrel') ||
    id.includes('loom') ||
    id.includes('smithing') ||
    id.includes('grindstone') ||
    id.includes('bell') ||
    id.includes('note_block') ||
    id.includes('beacon') ||
    id.includes('bookshelf') ||
    id.includes('lectern')
  ) {
    const isFurnace = id.includes('furnace') || id.includes('smoker');
    return buildBlockEntry(
      id,
      label,
      'Instrumentum Artis',
      'K',
      isFurnace ? 'Ignis' : 'Terra',
      'K',
      'K',
      isFurnace
        ? 'Forja instrumental: acelerável diretamente por Forja de Athanor (E/EFG).'
        : 'Artefato funcional da Escala Instrumentativa.',
      isFurnace ? 'EEF' : 'KEF',
      isFurnace
        ? 'Fundição acelerada slot 0→2 sem destruir o bloco.'
        : 'Pulso harmônico (K) aciona sinos, lâmpadas e blocos musicais.',
    );
  }

  // F — Imaginativa / Arcane / Redstone
  if (
    id.includes('sculk') ||
    id.includes('redstone') ||
    id.includes('repeater') ||
    id.includes('comparator') ||
    id.includes('observer') ||
    id.includes('enchanting_table') ||
    id.includes('lamp') ||
    id.includes('piston')
  ) {
    return buildBlockEntry(
      id,
      label,
      'Machina Imaginativa',
      'F',
      'Aer',
      'F',
      'F',
      'Bloco de sinal, memória acústica ou transmutação hermética.',
      'KEF',
      'Reage a Pulso Harmônico (K/EFG) e Diagnóstico (F).',
    );
  }

  // D — Caelum / Astral
  if (
    id.includes('end_stone') ||
    id.includes('purpur') ||
    id.includes('amethyst') ||
    id.includes('chorus') ||
    id.includes('obsidian') ||
    id.includes('crying_obsidian')
  ) {
    return buildBlockEntry(
      id,
      label,
      'Substantia Caelestis',
      'D',
      'Caelum',
      'D',
      'D',
      'Matéria astral de elevada estabilidade e ressonância.',
      'BCD',
      'Digno de síntese arcana e ancora portais/rituais.',
    );
  }

  // H — Vegetativa
  if (
    id.includes('log') ||
    id.includes('wood') ||
    id.includes('stem') ||
    id.includes('leaves') ||
    id.includes('wheat') ||
    id.includes('carrot') ||
    id.includes('potato') ||
    id.includes('beetroot') ||
    id.includes('wart') ||
    id.includes('crop') ||
    id.includes('berry') ||
    id.includes('sapling') ||
    id.includes('flower') ||
    id.includes('moss') ||
    id.includes('bamboo') ||
    id.includes('sugar_cane') ||
    id.includes('grass') ||
    id.includes('vine')
  ) {
    const isTree = id.includes('log') || id.includes('stem');
    return buildBlockEntry(
      id,
      label,
      'Corpus Vegetativum',
      'H',
      'Terra',
      'H',
      'F',
      isTree
        ? 'Madeira viva: derrubável com segurança por Corte Silvestre (H/BCD) se houver copa natural.'
        : 'Flora da Escala Vegetativa: responde a Viriditas e replantio.',
      isTree ? 'HBC' : 'HHH',
      isTree
        ? 'Requer >= 4 folhas naturais conectadas para proteger casas.'
        : 'Florescimento (H/EFG) amadurece e replanta automaticamente.',
    );
  }

  // I — Elementativa / Mineralia (ores, copper, metals, stone, concrete, fluids)
  if (id.includes('copper')) {
    return buildBlockEntry(
      id,
      label,
      'Aes Elementativum',
      'I',
      'Terra',
      'F',
      'I',
      'Cobre alquímico oxidável/desoxidável em área.',
      'FEG',
      'Use Alquimia Mineral (F/EFG) para avançar ou reverter oxidação.',
    );
  }
  if (id.includes('concrete_powder')) {
    return buildBlockEntry(
      id,
      label,
      'Pulvis Concretus',
      'I',
      'Terra',
      'G',
      'F',
      'Pó de concreto prontamente solidificável em contato com Água mágica.',
      'FEG',
      'Alquimia Mineral (F/EFG) endurece até 16 blocos ao redor.',
    );
  }
  if (id.includes('_ore') || id.includes('ancient_debris')) {
    return buildBlockEntry(
      id,
      label,
      'Vena Mineralis',
      'I',
      'Terra',
      'I',
      'B',
      'Veio mineral valioso da Escala Elementativa.',
      'DEI',
      'Quebra de Veio (E/HIK) extrai e funde automaticamente.',
    );
  }
  if (id.includes('water') || id.includes('ice') || id.includes('snow')) {
    return buildBlockEntry(
      id,
      label,
      'Elementum Aquae',
      'I',
      'Aqua',
      'G',
      'E',
      'Elemento frio e úmido; oposto ao Fogo.',
      'DFG',
      'Domínio Hídrico (G/BCD) drena, congela ou solidifica.',
    );
  }
  if (id.includes('lava') || id.includes('magma') || id.includes('fire')) {
    return buildBlockEntry(
      id,
      label,
      'Elementum Ignis',
      'I',
      'Ignis',
      'E',
      'G',
      'Elemento quente e seco; oposto à Água.',
      'DFG',
      'Domínio Hídrico (G/BCD) converte lava em obsidiana.',
    );
  }

  return buildBlockEntry(
    id,
    label,
    'Substantia Mineralis',
    'I',
    'Terra',
    'I',
    'K',
    'Matéria mineral/estrutural da Escala Elementativa.',
    'FHI',
    'Transmutação de Blocos (F/BCD) ou Escultura Tectônica (I/HIK).',
  );
}
