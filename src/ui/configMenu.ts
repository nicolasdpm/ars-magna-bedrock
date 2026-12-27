import type { Player } from '@minecraft/server';
import { ActionFormData, ModalFormData } from '@minecraft/server-ui';
import type {
  CloakFlightMode,
  DifficultyPreset,
  HudStyle,
  ManaBarVisibility,
  ManaMode,
  PlayerHudPrefs,
  WorldConfig,
} from '../domain/types.js';
import {
  CLOAK_FLIGHT_MODE_LABELS,
  DIFFICULTY_PRESETS,
  MANA_MODE_LABELS,
} from '../engine/worldConfig.js';
import type { UiSessionContext } from './uiCallbacks.js';
import {
  notifyPlayer,
  readDropdownIndex,
  showActionForm,
  showModalForm,
  UI_ICONS,
} from './uiHelpers.js';

const MANA_MODE_ORDER: readonly ManaMode[] = [
  'fluxus_naturalis',
  'lapis_tantum',
  'contemplatio',
  'infinitus',
];

const DIFFICULTY_ORDER: readonly DifficultyPreset[] = [
  'novitius',
  'scholasticus',
  'magister',
  'asceta',
];

const CLOAK_MODE_ORDER: readonly CloakFlightMode[] = ['mana', 'infinite'];

const HUD_STYLE_ORDER: readonly HudStyle[] = ['json_ui', 'actionbar_fallback'];
const VISIBILITY_ORDER: readonly ManaBarVisibility[] = [
  'smart',
  'always',
  'artifact_only',
  'hidden',
];

async function openPersonalHudMenu(player: Player, ctx: UiSessionContext): Promise<void> {
  const p = ctx.hudPrefs;
  const form = new ModalFormData()
    .title('§6Regula Artis — Preferências HUD')
    .dropdown(
      'Estilo do HUD de Mana e Lente',
      ['JSON UI Nativo (Barra Azul + Cartão)', 'ActionBar Clássica (Fallback)'],
      { defaultValueIndex: Math.max(0, HUD_STYLE_ORDER.indexOf(p.hudStyle)) },
    )
    .dropdown(
      'Visibilidade da Barra Azul de Mana',
      [
        'Inteligente (artefato ou < 100%)',
        'Sempre visível',
        'Somente segurando artefato',
        'Oculta',
      ],
      { defaultValueIndex: Math.max(0, VISIBILITY_ORDER.indexOf(p.manaBarVisibility)) },
    )
    .toggle('Cartão flutuante da Lente Epistemológica', { defaultValue: p.lensFloatingCard })
    .toggle('Análise contínua ao segurar a Lente', { defaultValue: p.lensContinuousMode })
    .toggle('Badge minimalista do feitiço ativo', { defaultValue: p.showActiveSpellBadge })
    .toggle('Áudio harmônico em 2 camadas', { defaultValue: p.harmonicAudioLayer });

  const response = await showModalForm(player, form, 'preferências pessoais de HUD');
  if (response === null || response.formValues === undefined) return;

  const hudStyle = HUD_STYLE_ORDER[readDropdownIndex(response.formValues[0], 2)] ?? 'json_ui';
  const manaBarVisibility =
    VISIBILITY_ORDER[readDropdownIndex(response.formValues[1], 4)] ?? 'smart';

  const updated: PlayerHudPrefs = {
    hudStyle,
    manaBarVisibility,
    lensFloatingCard: response.formValues[2] === true,
    lensContinuousMode: response.formValues[3] === true,
    showActiveSpellBadge: response.formValues[4] === true,
    harmonicAudioLayer: response.formValues[5] === true,
  };
  ctx.onSaveHudPrefs(updated);
  notifyPlayer(player, '§a[Regula Artis] Suas preferências de HUD e áudio foram salvas.');
}

async function openWorldRulesMenu(player: Player, ctx: UiSessionContext): Promise<void> {
  const c = ctx.worldConfig;
  if (!ctx.isOperator) {
    const info = [
      '§7Somente Operadores (OP) podem alterar as regras globais deste mundo.',
      '',
      `§eModo de Mana: §f${MANA_MODE_LABELS[c.manaMode]}`,
      `§eVoo da Capa de Levitação: §f${CLOAK_FLIGHT_MODE_LABELS[c.cloakFlightMode]}`,
      `§eDificuldade: §f${DIFFICULTY_PRESETS[c.difficulty].labelPt}`,
      `§eMultiplicadores: §fCusto ${c.costMultiplier}× | Regen ${c.regenMultiplier}× | Recarga ${c.cooldownMultiplier}×`,
      `§eCristal restaura: §f+${c.crystalRestoreAmount} Mana`,
      `§eSegurança: §fTerreno=${c.allowTerrainModification ? 'Sim' : 'Não'} · Árvores=${c.allowTreeFelling ? 'Sim' : 'Não'} · Exigir Folhas=${c.requireNaturalLeaves ? 'Sim' : 'Não'} · Fornalhas=${c.allowFurnaceAcceleration ? 'Sim' : 'Não'} · PvP=${c.allowPvP ? 'Sim' : 'Não'}`,
    ].join('\n');
    const view = new ActionFormData()
      .title('§6Regula Artis — Regras (Leitura)')
      .body(info)
      .button('§7Voltar', UI_ICONS.regula);
    const res = await showActionForm(player, view, 'visualização das regras do mundo');
    if (res !== null) await openConfigMenu(player, ctx);
    return;
  }

  const form = new ModalFormData()
    .title('§6Regula Artis — Regras do Mundo (OP)')
    .dropdown(
      'Modo de Regeneração de Mana',
      MANA_MODE_ORDER.map((m) => MANA_MODE_LABELS[m]),
      { defaultValueIndex: Math.max(0, MANA_MODE_ORDER.indexOf(c.manaMode)) },
    )
    .dropdown(
      'Preset de Dificuldade',
      DIFFICULTY_ORDER.map((d) => DIFFICULTY_PRESETS[d].labelPt),
      { defaultValueIndex: Math.max(0, DIFFICULTY_ORDER.indexOf(c.difficulty)) },
    )
    .dropdown(
      'Voo da Capa de Levitação',
      CLOAK_MODE_ORDER.map((m) => CLOAK_FLIGHT_MODE_LABELS[m]),
      { defaultValueIndex: Math.max(0, CLOAK_MODE_ORDER.indexOf(c.cloakFlightMode)) },
    )
    .toggle('Escalar Mana máxima por Maestria (100→200)', {
      defaultValue: c.masteryMaxManaEnabled,
    })
    .toggle('Permitir modificação de terreno', { defaultValue: c.allowTerrainModification })
    .toggle('Permitir corte de árvores em área', { defaultValue: c.allowTreeFelling })
    .toggle('Exigir ≥4 folhas naturais (protege casas)', { defaultValue: c.requireNaturalLeaves })
    .toggle('Permitir aceleração de fornalhas', { defaultValue: c.allowFurnaceAcceleration })
    .toggle('Permitir dano PvP de feitiços', { defaultValue: c.allowPvP })
    .textField('Mult. Custo / Regen / Recarga / Cristal', 'Ex.: 1.0, 1.0, 1.0, 45', {
      defaultValue: `${c.costMultiplier}, ${c.regenMultiplier}, ${c.cooldownMultiplier}, ${c.crystalRestoreAmount}`,
    });

  const response = await showModalForm(player, form, 'regras globais do mundo');
  if (response === null || response.formValues === undefined) return;

  const manaMode = MANA_MODE_ORDER[readDropdownIndex(response.formValues[0], 4)] ?? c.manaMode;
  const difficulty = DIFFICULTY_ORDER[readDropdownIndex(response.formValues[1], 4)] ?? c.difficulty;

  const cloakFlightMode =
    CLOAK_MODE_ORDER[readDropdownIndex(response.formValues[2], 2)] ?? c.cloakFlightMode;

  let costMultiplier = c.costMultiplier;
  let regenMultiplier = c.regenMultiplier;
  let cooldownMultiplier = c.cooldownMultiplier;
  let crystalRestoreAmount = c.crystalRestoreAmount;

  const rawTuple = response.formValues[9];
  if (typeof rawTuple === 'string' && rawTuple.trim().length > 0) {
    const parts = rawTuple.split(',').map((s) => Number.parseFloat(s.trim()));
    const hasInvalid = parts.length !== 4 || parts.some((n) => !Number.isFinite(n));
    if (hasInvalid) {
      notifyPlayer(
        player,
        '§e[Regula Artis] Multiplicadores inválidos ignorados. Use 4 números separados por vírgula (ex.: 1.0, 1.0, 1.0, 45).',
      );
    } else {
      costMultiplier = parts[0] ?? c.costMultiplier;
      regenMultiplier = parts[1] ?? c.regenMultiplier;
      cooldownMultiplier = parts[2] ?? c.cooldownMultiplier;
      crystalRestoreAmount = parts[3] ?? c.crystalRestoreAmount;
    }
  }

  const updated: WorldConfig = {
    manaMode,
    difficulty,
    costMultiplier,
    regenMultiplier,
    cooldownMultiplier,
    crystalRestoreAmount,
    masteryMaxManaEnabled: response.formValues[3] === true,
    allowTerrainModification: response.formValues[4] === true,
    allowTreeFelling: response.formValues[5] === true,
    requireNaturalLeaves: response.formValues[6] === true,
    allowFurnaceAcceleration: response.formValues[7] === true,
    allowPvP: response.formValues[8] === true,
    cloakFlightMode,
  };
  ctx.onSaveWorldConfig(updated);
  notifyPlayer(
    player,
    `§a[Regula Artis] Mundo configurado: §e${MANA_MODE_LABELS[updated.manaMode]} §7| §e${DIFFICULTY_PRESETS[updated.difficulty].labelPt}`,
  );
}

export async function openConfigMenu(player: Player, ctx: UiSessionContext): Promise<void> {
  const c = ctx.worldConfig;
  const p = ctx.hudPrefs;

  const body = [
    '§6§lRegula Artis — Configuração Comercial',
    `§eMundo: §f${DIFFICULTY_PRESETS[c.difficulty].labelPt} · ${MANA_MODE_LABELS[c.manaMode]}`,
    `§bSeu HUD: §f${p.hudStyle === 'json_ui' ? 'Barra Azul Nativa' : 'ActionBar'} · Lente ${p.lensFloatingCard ? 'Ativa' : 'Oculta'}`,
    `§7Permissão: ${ctx.isOperator ? '§aOperador (OP) — Edição global liberada' : '§7Jogador — Regras do mundo em leitura'}`,
  ].join('\n');

  const form = new ActionFormData()
    .title('§6Regula Artis — Configuração')
    .body(body)
    .button('§bPreferências de HUD, Lente e Áudio\n§7Pessoal (todos os jogadores)', UI_ICONS.lens)
    .button(
      ctx.isOperator
        ? '§6Regras de Mana, Dificuldade e Segurança\n§7Global do Mundo (OP)'
        : '§7Consultar Regras do Mundo\n§7Somente leitura',
      UI_ICONS.regula,
    );

  const response = await showActionForm(player, form, 'menu Regula Artis');
  if (response === null || response.selection === undefined) return;

  if (response.selection === 0) {
    await openPersonalHudMenu(player, ctx);
    return;
  }
  await openWorldRulesMenu(player, ctx);
}
