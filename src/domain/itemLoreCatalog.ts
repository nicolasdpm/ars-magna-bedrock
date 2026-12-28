import { ITEM_IDS_V31 } from './arcaneGearCanon.js';

/**
 * Ars Magna v3.1.1 — Canonical Item Lore Catalog (18 items).
 * Pure domain module: zero @minecraft/server dependency.
 */

export const CORE_ITEM_IDS = {
  astrolabe: 'ars_magna:lullian_astrolabe',
  codex: 'ars_magna:kircher_codex',
  wand: 'ars_magna:focus_wand',
  lens: 'ars_magna:epistemic_lens',
  regula: 'ars_magna:regula_artis',
  crystal: 'ars_magna:quintessence_crystal',
} as const;

export const ITEM_LORE_CATALOG: Readonly<Record<string, readonly string[]>> = {
  [CORE_ITEM_IDS.astrolabe]: [
    '§6[Artefato Lulliano] §7Discos Concêntricos',
    '§7Combina Figura A, Figura T e Ábacos (819 fórmulas).',
    '§eUsar: §fAbrir Astrolábio §7| §eShift+Usar: §fInverter Polaridade',
  ],
  [CORE_ITEM_IDS.codex]: [
    '§6[Grimório] §7Tabula Generalis de Kircher',
    '§7Consulta descobertas, favoritos e atalhos rápidos.',
    '§eUsar: §fAbrir Grimório §7| §eShift+Usar: §fPré-visualizar feitiço',
  ],
  [CORE_ITEM_IDS.wand]: [
    '§b[Canalizador] §7Conjuração Combinatória',
    '§7Dispara o feitiço ativo equipado no Astrolábio.',
    '§eUsar: §fConjurar §7| §eShift+Usar: §fAtalhos Rápidos',
    '§7Custo: conforme a câmara equipada',
  ],
  [CORE_ITEM_IDS.lens]: [
    '§b[Lente Epistêmica] §7Scala Entium',
    '§7Analisa criaturas, blocos, elementos e afinidades.',
    '§eUsar: §fInspecionar §7| §eShift+Usar: §fEstudo Escolástico',
  ],
  [CORE_ITEM_IDS.regula]: [
    '§d[Configuração] §7Regula Artis do Mundo',
    '§7Ajusta mana, dificuldade, PvP, HUD e voo da Capa.',
    '§eUsar: §fAbrir painel de regras (OP edita)',
  ],
  [CORE_ITEM_IDS.crystal]: [
    '§b[Consumível] §7Quinta Essência Condensada',
    '§7Restaura instantaneamente a reserva de Mana.',
    '§eUsar: §fAbsorver cristal §7(valor conforme dificuldade)',
  ],
  [ITEM_IDS_V31.levitationCloak]: [
    '§b[Elytra Consagrada] §7Pallium Levitationis',
    '§aPlanar Elytra nativo: §f0 Mana §7| §eSegurar Pulo: §fImpulso (6 Mana/s)',
    '§e2× Pulo: §fVoo Criativo nativo §7(8 Mana/s; requer Education Edition)',
    '§aDefesa: §f-65% projéteis §7| §fImune a queda §7(Config: Regula Artis)',
  ],
  [ITEM_IDS_V31.crownOfDignities]: [
    '§6[Elmo Hermético] §7Coroa das Dignidades',
    '§aPassiva: §f+25% regeneração de Mana contínua.',
    '§aPassiva: §fVisão Noturna automática em cavernas e à noite.',
    '§7Proteção: 4 pontos | Durabilidade: 620',
  ],
  [ITEM_IDS_V31.greavesOfScale]: [
    '§6[Calças Herméticas] §7Grevas da Escala',
    '§aCorrer: §fVelocidade II automática.',
    '§eAgachar: §fAtrai itens caídos em até 6 blocos.',
    '§7Proteção: 6 pontos | Durabilidade: 720',
  ],
  [ITEM_IDS_V31.bootsOfQuintessence]: [
    '§6[Botas Herméticas] §7Quinta Essência',
    '§aPassiva: §fImpulso de Salto I e redução de queda (-9).',
    '§aPassiva: §fCongela água §7| §eAgachar: §fSolidifica lava.',
    '§7Proteção: 4 pontos | Durabilidade: 640',
  ],
  [ITEM_IDS_V31.catoptricBlade]: [
    '§b[Arma Óptica] §7Lâmina Catóptrica',
    '§cGolpe: §f+5 dano mágico em mortos-vivos/Nether (3º cega).',
    '§eUsar: §fRaio prismático (12m) + Resistência II (2s).',
    '§7Custo ativo: 12 Mana | Dano base: 8',
  ],
  [ITEM_IDS_V31.athanorWarhammer]: [
    '§6[Arma Ígnea] §7Martelo do Athanor',
    '§cGolpe: §fEmpurrão pesado + Chamas (3s).',
    '§eUsar: §fOnda sísmica em área ao redor.',
    '§7Custo ativo: 16 Mana | Dano base: 10',
  ],
  [ITEM_IDS_V31.magneticHalberd]: [
    '§d[Arma Magnética] §7Alabarda Magnética',
    '§cGolpe: §fPuxa inimigo §7| §eShift+Golpe: §fRepele.',
    '§eUsar: §fAtrai alvo (16m, respeita PvP) ou dá impulso.',
    '§7Custo ativo: 10 Mana | Dano base: 9',
  ],
  [ITEM_IDS_V31.musurgiaLyre]: [
    '§e[Artefato Harmônico] §7Lira da Musurgia',
    '§eUsar: §fAcorde restaurador (+6 vida e Velocidade I).',
    '§eShift+Usar: §fDissonância em área (6 dano + Lentidão).',
    '§7Custo: 10 Mana (acorde) | 14 Mana (dissonância)',
  ],
  [ITEM_IDS_V31.philosopherPickaxe]: [
    '§b[Ferramenta Alquímica] §7Picareta Filosofal',
    '§aQuebrar minério: §fVeio 26-conectado (até 12) + auto-fundição.',
    '§eUsar: §fSonar mineral de veios próximos.',
    '§7Custo do sonar: 8 Mana | Shift ignora veio',
  ],
  [ITEM_IDS_V31.sylvanHatchet]: [
    '§a[Ferramenta Botânica] §7Machado Silvestre',
    '§aQuebrar tora natural: §fDerruba árvore inteira e replanta muda.',
    '§eUsar em muda: §fPulso botânico §7(Shift ignora derrubada).',
    '§7Custo do pulso: 6 Mana | Protege construções',
  ],
  [ITEM_IDS_V31.chronosPocketwatch]: [
    '§6[Artefato Temporal] §7Relógio de Bolso Chronos',
    '§eShift+Usar: §fMarcar âncora temporal na posição atual.',
    '§eUsar (com âncora): §fVoltar para a âncora §7(15 Mana).',
    '§eUsar (sem âncora): §fMenu de âncora / Avançar hora (20 Mana).',
  ],
  [ITEM_IDS_V31.transmutationChalice]: [
    '§d[Artefato Alquímico] §7Cálice da Transmutação',
    '§eUsar: §fElixir (+40 Mana, +4 fome, purifica efeitos).',
    '§eShift+Usar: §fTransmuta item da mão secundária.',
    '§7Comum: 10 Mana | Nobre: 50 Mana, 15s | Elixir: 15s',
  ],
};

export const ALL_ARS_ITEM_IDS: readonly string[] = Object.keys(ITEM_LORE_CATALOG);
