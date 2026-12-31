/**
 * Spells talk about blocks, items, creatures and effects by their game id. This turns the ids in a
 * message into Portuguese: `oak_log` → "tronco de carvalho", `slowness` → "Lentidão".
 */

const CREATURES = `
allay:allay armadillo:tatu axolotl:axolote bat:morcego bee:abelha blaze:blaze bogged:bogged
breeze:breeze camel:camelo cat:gato cave_spider:aranha das cavernas chicken:galinha cod:bacalhau
cow:vaca creaking:rangente creeper:creeper dolphin:golfinho donkey:burro drowned:afogado
elder_guardian:guardião ancião enderman:enderman endermite:endermite ender_dragon:dragão do fim
evocation_illager:evocador fox:raposa frog:sapo ghast:ghast glow_squid:lula brilhante goat:cabra
guardian:guardião hoglin:hoglin horse:cavalo husk:zumbi do deserto iron_golem:golem de ferro
llama:lhama magma_cube:cubo de magma mooshroom:coguvaca mule:mula ocelot:jaguatirica panda:panda
parrot:papagaio phantom:phantom pig:porco piglin:piglin piglin_brute:piglin brutal
pillager:saqueador player:jogador polar_bear:urso-polar pufferfish:baiacu rabbit:coelho
ravager:devastador salmon:salmão sheep:ovelha shulker:shulker silverfish:traça skeleton:esqueleto
skeleton_horse:cavalo esqueleto slime:slime sniffer:farejador snow_golem:golem de neve
spider:aranha squid:lula stray:errante gélido strider:lavagante tadpole:girino
tropicalfish:peixe tropical turtle:tartaruga vex:vex villager:aldeão villager_v2:aldeão
vindicator:vindicador wandering_trader:comerciante errante warden:warden witch:bruxa
wither:wither wither_skeleton:esqueleto wither wolf:lobo zoglin:zoglin zombie:zumbi
zombie_horse:cavalo zumbi zombie_pigman:piglin zumbi zombie_villager:aldeão zumbi
zombie_villager_v2:aldeão zumbi`;

const EFFECTS = `
absorption:Absorção blindness:Cegueira darkness:Escuridão fatal_poison:Veneno Fatal
fire_resistance:Resistência ao Fogo haste:Pressa health_boost:Vida Extra hunger:Fome
invisibility:Invisibilidade jump_boost:Salto levitation:Levitação mining_fatigue:Cansaço
nausea:Náusea night_vision:Visão Noturna poison:Veneno regeneration:Regeneração
resistance:Resistência saturation:Saciedade slow_falling:Queda Lenta slowness:Lentidão
speed:Velocidade strength:Força village_hero:Herói da Aldeia water_breathing:Respirar na Água
weakness:Fraqueza conduit_power:Poder do Canalizador bad_omen:Mau Presságio`;

const THINGS = `
air:ar allium:alho-silvestre amethyst_block:bloco de ametista amethyst_cluster:cristal de ametista
amethyst_shard:lasca de ametista ancient_debris:destroço ancestral andesite:andesito anvil:bigorna
apple:maçã arrow:flecha azure_bluet:margarida-azul bamboo:bambu barrel:barril basalt:basalto
beacon:sinalizador bed:cama bedrock:rocha-matriz beef:carne de boi crua beehive:colmeia
bee_nest:ninho de abelhas beetroot:beterraba beetroot_seeds:semente de beterraba bell:sino
blast_furnace:alto-forno blue_orchid:orquídea azul bone:osso bone_meal:pó de osso book:livro
bookshelf:estante bow:arco bread:pão brewing_stand:suporte de poções brick_block:tijolos
bucket:balde cactus:cacto cake:bolo calcite:calcita campfire:fogueira candle:vela
carrot:cenoura carrots:cenouras cartography_table:mesa de cartografia cauldron:caldeirão
charcoal:carvão vegetal chest:baú clay:argila clock:relógio coal:carvão coal_block:bloco de carvão
cobbled_deepslate:pedregulho de ardósia cobblestone:pedregulho cobblestone_wall:muro de pedregulho
cocoa:cacau compass:bússola composter:composteira cooked_beef:bife cooked_chicken:frango assado
cooked_cod:bacalhau assado cooked_porkchop:costeleta assada cookie:biscoito
copper_block:bloco de cobre cornflower:escovinha crafting_table:bancada crossbow:besta
crying_obsidian:obsidiana chorona dandelion:dente-de-leão deepslate:ardósia diamond:diamante
diamond_block:bloco de diamante diorite:diorito dirt:terra dispenser:ejetor dropper:liberador
egg:ovo elytra:élitro emerald:esmeralda emerald_block:bloco de esmeralda
enchanting_table:mesa de encantamento ender_chest:baú do fim ender_pearl:pérola do fim
end_stone:pedra do fim farmland:terra arada feather:pena fern:samambaia fire:fogo
fishing_rod:vara de pescar fletching_table:mesa de flechas flint:pederneira
flint_and_steel:isqueiro flower_pot:vaso furnace:fornalha glass:vidro glass_pane:vidraça
glow_berries:frutas brilhantes glowstone:pedra-luz gold_block:bloco de ouro
golden_apple:maçã dourada golden_carrot:cenoura dourada granite:granito grass_block:relva
grass_path:caminho batido gravel:cascalho grindstone:rebolo gunpowder:pólvora
hay_block:fardo de feno honeycomb:favo honey_bottle:frasco de mel hopper:funil ice:gelo
ink_sac:bolsa de tinta iron_bars:grade de ferro iron_block:bloco de ferro jukebox:toca-discos
kelp:alga ladder:escada de mão lantern:lampião lapis_block:bloco de lápis-lazúli
lapis_lazuli:lápis-lazúli lava:lava leather:couro lectern:atril lever:alavanca
lightning_rod:para-raios lilac:lilás lily_of_the_valley:lírio-do-vale lit_furnace:fornalha
lodestone:magnetita loom:tear magma:bloco de magma melon_block:melancia melon_slice:fatia de melancia
mob_spawner:gerador de monstros moss_block:musgo mossy_cobblestone:pedregulho com musgo mud:lama
mushroom_stew:ensopado mutton:carneiro cru mycelium:micélio netherrack:rocha do nether
nether_brick:tijolo do nether nether_star:estrela do nether nether_wart:fungo do nether
note_block:bloco musical noteblock:bloco musical observer:observador obsidian:obsidiana
orange_tulip:tulipa laranja oxeye_daisy:margarida packed_ice:gelo compactado paper:papel peony:peônia
pink_tulip:tulipa rosa piston:pistão podzol:podzol pointed_dripstone:estalactite poppy:papoula
porkchop:costeleta crua potato:batata potatoes:batatas pumpkin:abóbora
pumpkin_seeds:semente de abóbora quartz:quartzo quartz_block:bloco de quartzo
rail:trilho raw_copper:cobre bruto raw_gold:ouro bruto raw_iron:ferro bruto red_tulip:tulipa vermelha
redstone:redstone redstone_wire:fio de redstone reeds:cana-de-açúcar rose_bush:roseira
rotten_flesh:carne podre saddle:sela sand:areia sandstone:arenito red_sand:areia vermelha
red_sandstone:arenito vermelho sculk:sculk sea_lantern:lanterna do mar seagrass:capim-marinho
shears:tesoura shield:escudo short_grass:mato shroomlight:cogumelo-luz slime_ball:bola de slime
smithing_table:mesa de ferraria smoker:defumador smooth_stone:pedra lisa snow:neve
snowball:bola de neve snow_layer:camada de neve soul_sand:areia das almas soul_soil:terra das almas
spider_eye:olho de aranha sponge:esponja spyglass:luneta stick:graveto stone:pedra
stonecutter:cortador de pedra stone_bricks:tijolos de pedra stonebrick:tijolos de pedra string:linha
sugar:açúcar sugar_cane:cana-de-açúcar sunflower:girassol sweet_berries:frutas doces
sweet_berry_bush:arbusto de frutas tall_grass:mato alto tnt:dinamite torch:tocha
torchflower:flor-tocha totem_of_undying:totem trident:tridente tripwire_hook:gancho
tuff:tufo vine:trepadeira water:água waterlily:vitória-régia web:teia wheat:trigo
wheat_seeds:semente de trigo white_tulip:tulipa branca wither_rose:rosa do definhamento
wooden_door:porta cherry_leaves:folhas de cerejeira azalea:azaleia budding_amethyst:ametista brotando
dripstone_block:espeleotema tinted_glass:vidro fumê honey_block:bloco de mel`;

const STUFF: Readonly<Record<string, string>> = {
  oak: 'carvalho',
  dark_oak: 'carvalho-escuro',
  pale_oak: 'carvalho-pálido',
  spruce: 'pinheiro',
  birch: 'bétula',
  jungle: 'selva',
  acacia: 'acácia',
  mangrove: 'mangue',
  cherry: 'cerejeira',
  crimson: 'carmesim',
  warped: 'distorcido',
  wooden: 'madeira',
  stone: 'pedra',
  cobblestone: 'pedregulho',
  deepslate: 'ardósia',
  leather: 'couro',
  chainmail: 'malha',
  iron: 'ferro',
  golden: 'ouro',
  gold: 'ouro',
  copper: 'cobre',
  diamond: 'diamante',
  netherite: 'netherita',
  emerald: 'esmeralda',
  coal: 'carvão',
  lapis: 'lápis-lazúli',
  redstone: 'redstone',
  quartz: 'quartzo',
  nether_gold: 'ouro do nether',
  soul: 'almas',
  water: 'água',
  lava: 'lava',
  milk: 'leite',
  bamboo: 'bambu',
  azalea: 'azaleia',
  andesite: 'andesito',
  diorite: 'diorito',
  granite: 'granito',
  tuff: 'tufo',
  brick: 'tijolo',
  sandstone: 'arenito',
  blackstone: 'pedra-negra',
};

const SHAPES: Readonly<Record<string, string>> = {
  log: 'tronco de',
  stem: 'tronco de',
  wood: 'madeira de',
  planks: 'tábuas de',
  leaves: 'folhas de',
  sapling: 'muda de',
  door: 'porta de',
  trapdoor: 'alçapão de',
  fence: 'cerca de',
  fence_gate: 'portão de',
  stairs: 'escada de',
  slab: 'laje de',
  button: 'botão de',
  pressure_plate: 'placa de pressão de',
  sign: 'placa de',
  wall: 'muro de',
  double_slab: 'laje dupla de',
  standing_sign: 'placa de',
  wall_sign: 'placa de',
  ore: 'minério de',
  ingot: 'barra de',
  nugget: 'pepita de',
  sword: 'espada de',
  axe: 'machado de',
  pickaxe: 'picareta de',
  shovel: 'pá de',
  hoe: 'enxada de',
  helmet: 'elmo de',
  chestplate: 'peitoral de',
  leggings: 'calças de',
  boots: 'botas de',
  bucket: 'balde de',
  lantern: 'lampião de',
  torch: 'tocha de',
  campfire: 'fogueira de',
};

const COLORS: Readonly<Record<string, string>> = {
  white: 'cor branca',
  light_gray: 'cor cinza-clara',
  gray: 'cor cinza',
  black: 'cor preta',
  brown: 'cor marrom',
  red: 'cor vermelha',
  orange: 'cor laranja',
  yellow: 'cor amarela',
  lime: 'cor verde-limão',
  green: 'cor verde',
  cyan: 'cor ciano',
  light_blue: 'cor azul-clara',
  blue: 'cor azul',
  purple: 'cor roxa',
  magenta: 'cor magenta',
  pink: 'cor rosa',
};

const DYED: Readonly<Record<string, string>> = {
  wool: 'lã de',
  carpet: 'tapete de',
  concrete: 'concreto de',
  concrete_powder: 'pó de concreto de',
  stained_glass: 'vidro de',
  terracotta: 'terracota de',
  glazed_terracotta: 'terracota vitrificada de',
  candle: 'vela de',
  dye: 'corante de',
  bed: 'cama de',
  banner: 'estandarte de',
};

const NAMES = new Map<string, string>();
for (const table of [THINGS, CREATURES, EFFECTS]) {
  // Names may hold spaces: an entry goes on until the next `id:`.
  for (const m of table
    .replace(/\s+/g, ' ')
    .matchAll(/([a-z][a-z0-9_]*):(.*?)(?= [a-z][a-z0-9_]*:|$)/g)) {
    if (m[1] && m[2]) NAMES.set(m[1], m[2].trim());
  }
}

function compound(id: string): string {
  for (let i = id.indexOf('_'); i > 0; i = id.indexOf('_', i + 1)) {
    const first = id.slice(0, i);
    const rest = id.slice(i + 1);
    const shape = SHAPES[rest];
    const stuff = STUFF[first];
    if (shape && stuff) return `${shape} ${stuff}`;
    const dyed = DYED[rest];
    const color = COLORS[first];
    if (dyed && color) return `${dyed} ${color}`;
  }
  const deep = /^deepslate_(.+_ore)$/.exec(id)?.[1];
  if (deep) return compound(deep);
  const stripped = /^stripped_(.+)$/.exec(id)?.[1];
  return stripped ? `${compound(stripped)} descascado` : '';
}

/** Portuguese name of a game id; an id nobody named yet at least loses its underscores. */
export function vernacular(typeId: string): string {
  const id = typeId.replace(/^[a-z_]+:/, '');
  return NAMES.get(id) ?? (compound(id) || id.replace(/_/g, ' '));
}

/** Translates every id inside a message and leaves the Portuguese words alone. */
export function legible(message: string): string {
  return message.replace(
    /(?<![\p{L}\d§])(?:minecraft:)?[a-z][a-z0-9]*(?:_[a-z0-9]+)*(?![\p{L}\d])/gu,
    (word) =>
      word.includes('_') || word.includes(':') || NAMES.has(word) ? vernacular(word) : word,
  );
}
