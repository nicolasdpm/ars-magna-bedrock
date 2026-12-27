import { ARBOR_PART_LABELS_PT, classifyWorldTargetToArbor } from '../domain/arborScientiae.js';
import { getVirtueViceCell, KIRCHER_QUESTIONS } from '../domain/kircherCanon.js';
import { getElementalHour } from '../domain/lavinhetaCycle.js';
import {
  ELEMENT_QUALITIES,
  getAlphabetEntry,
  getElementalMultiplier,
} from '../domain/lullianCanon.js';
import { lookupBlockScala, lookupEntityScala } from '../domain/scalaEntium.js';
import type { BedrockSpellSpec, PlayerHudPrefs, ScalaEntiumEntry } from '../domain/types.js';
import { DEFAULT_HUD_PREFS } from '../engine/worldConfig.js';
import {
  type GrimoireState,
  type PropertyStore,
  saveEpistemicState,
} from '../persistence/grimoireStorage.js';
import type { PlayerHudQueue } from './hudBridge.js';
import {
  ALCHEMY_TRANSMUTATION_MAP,
  CONCRETE_HARDEN_MAP,
  COPPER_OXIDATION_NEXT,
  CROP_MAX_GROWTH,
  distanceVec3,
  FURNACE_BLOCK_IDS,
  NATURAL_LOG_IDS,
  type WorldActionPort,
} from './worldTables.js';

export interface EpistemicReport {
  readonly targetKind: 'entity' | 'block' | 'none';
  readonly tierUsed: number;
  readonly advancedTier: boolean;
  readonly cardTitle: string;
  readonly cardBody: string;
  readonly lines: readonly string[];
  readonly scala: ScalaEntiumEntry | null;
}

function registerInspection(
  store: PropertyStore,
  grimoire: GrimoireState,
  kindKey: string,
): boolean {
  let changed = false;
  if (!grimoire.inspectedKinds.includes(kindKey) && grimoire.inspectedKinds.length < 64) {
    grimoire.inspectedKinds.push(kindKey);
    changed = true;
  }
  const expectedTier = Math.min(9, 1 + Math.floor(grimoire.inspectedKinds.length / 2));
  const advanced = expectedTier > grimoire.epistemicTier;
  if (advanced) {
    grimoire.epistemicTier = expectedTier;
    changed = true;
  }
  if (changed) {
    saveEpistemicState(store, grimoire.epistemicTier, grimoire.inspectedKinds);
  }
  return advanced;
}

export function buildEntityScholasticStudy(
  scala: ScalaEntiumEntry,
  activeSpell?: BedrockSpellSpec,
): readonly string[] {
  const rung = getAlphabetEntry(scala.rung);
  const el = ELEMENT_QUALITIES[scala.element];
  const moralCell = getVirtueViceCell(
    scala.viceLetter,
    activeSpell?.moralVirtue ?? scala.virtueLetter,
  );
  const elMult = activeSpell ? getElementalMultiplier(activeSpell.element, scala.element) : 1.0;
  const arborRef = classifyWorldTargetToArbor(scala.id, 'entity');
  const arbor = arborRef.arbor;

  return [
    `§6§l${scala.displayPt} §7(${scala.displayLatin})`,
    `§eDegrau da Escala dos Seres: §f${scala.rung} · ${scala.rungTitlePt} (${scala.rungTitleLatin})`,
    `§eÁrvore da Ciência: §f${arbor.ptName} · ${ARBOR_PART_LABELS_PT[arborRef.part]}`,
    `§7Princípio correlato: ${rung.principlePt} (${rung.correlatives.activePt}/${rung.correlatives.passivePt})`,
    `§eElemento: §f${scala.element} — ${el.properQualityPt} · ${el.appropriatedQualityPt}`,
    `§eMatriz Moral 9×9: §f${moralCell.viceName} × ${moralCell.virtueName} (${moralCell.damageMultiplier}×)`,
    `§eRelação com feitiço ativo: §f${elMult}× (${el.motionPt})`,
    `§aNota Alquímica / Prática: §f${scala.alchemyNotePt}`,
    `§bContra-câmara sugerida: §f${scala.recommendedCounter}`,
  ];
}

export function inspectWithEpistemicLens(
  grimoire: GrimoireState,
  store: PropertyStore,
  port: WorldActionPort,
  activeSpell?: BedrockSpellSpec,
  options?: {
    readonly hudPrefs?: PlayerHudPrefs;
    readonly hudQueue?: PlayerHudQueue;
    readonly silent?: boolean;
    readonly ttlTicks?: number;
  },
): EpistemicReport {
  const prefs = options?.hudPrefs ?? DEFAULT_HUD_PREFS;
  const origin = port.getPlayerLocation();
  const eyeOrigin = { x: origin.x, y: origin.y + 1.62, z: origin.z };
  const activeHour = getElementalHour(port.getTimeOfDay?.() ?? 6000);
  const entity = port.raycastEntity(18);

  if (entity !== null) {
    const advancedTier = options?.silent
      ? false
      : registerInspection(store, grimoire, `e:${entity.typeId}`);
    const tier = grimoire.epistemicTier;
    const scala = lookupEntityScala(entity.typeId, entity.typeFamilies);
    const arborRef = classifyWorldTargetToArbor(entity.typeId, 'entity');
    const arbor = arborRef.arbor;
    const partLabel = ARBOR_PART_LABELS_PT[arborRef.part];
    const moralCell = getVirtueViceCell(
      scala.viceLetter,
      activeSpell?.moralVirtue ?? scala.virtueLetter,
    );
    const elMult = activeSpell ? getElementalMultiplier(activeSpell.element, scala.element) : 1.0;
    const entityCenter = { x: entity.location.x, y: entity.location.y + 0.8, z: entity.location.z };
    const dist = distanceVec3(eyeOrigin, entityCenter).toFixed(1);

    const lines: string[] = [
      `§6§lSpeculum §7${tier}/9 · ${scala.displayPt} (${scala.rung}·${scala.rungTitlePt})`,
      `§aÁrvore: §f${arbor.ptName} (${partLabel}) · §bHora: §f${activeHour.element} (${activeHour.windowLabelPt})`,
    ];
    if (tier >= 1) lines.push(`§eB·Utrum: §f${scala.displayPt} (${dist}m)`);
    if (tier >= 2) lines.push(`§eC·Quid: §f${scala.rungTitlePt} · ${scala.element}`);
    if (tier >= 3) lines.push(`§eD·De quo: §f${scala.properQualityPt}`);
    if (tier >= 4) lines.push(`§eE·Quare: §f${scala.roleSummaryPt}`);
    if (tier >= 5 && entity.health) {
      lines.push(`§eF·Quantum: §fHP ${entity.health.current}/${entity.health.max}`);
    }
    if (tier >= 6) {
      lines.push(`§eG·Quale: §f${moralCell.damageMultiplier}× moral · ${elMult}× elem.`);
    }
    if (tier >= 7) {
      lines.push(`§eH·Quando: §fHora ${activeHour.element} · ${activeHour.humorPt}`);
    }
    if (tier >= 8) {
      lines.push(
        `§eI·Ubi: §f${Math.floor(entity.location.x)}, ${Math.floor(entity.location.y)}, ${Math.floor(entity.location.z)}`,
      );
    }
    if (tier >= 9) lines.push(`§aK·Quomodo: §b${scala.recommendedCounter}`);

    const cardTitle = `${scala.displayPt} · ${scala.rung} (${scala.element})`;
    const hpPart = entity.health ? `HP ${entity.health.current}/${entity.health.max} · ` : '';
    const cardBody = `${hpPart}${arbor.ptName} (${partLabel})\nHora ${activeHour.element} · ${scala.properQualityPt}\nCounter: ${scala.recommendedCounter} (${elMult}×)`;

    if (options?.hudQueue && prefs.hudStyle === 'json_ui' && prefs.lensFloatingCard) {
      options.hudQueue.enqueueLensCard(
        cardTitle,
        cardBody,
        port.getCurrentTick(),
        options.ttlTicks ?? 120,
        !options.silent,
      );
    } else if (!options?.silent) {
      port.setActionBar(`§b${cardTitle} §7| ${hpPart}Counter: §a${scala.recommendedCounter}`);
    }

    if (!options?.silent) {
      if (advancedTier) {
        port.sendMessage(
          `§a✦ Lente aprimorada para ${tier}/9 (${KIRCHER_QUESTIONS[tier - 1]?.latin ?? ''})!`,
        );
      }
      port.playSound('block.amethyst_block.chime', 1.1 + tier * 0.04, 0.72);
    }
    return {
      targetKind: 'entity',
      tierUsed: tier,
      advancedTier,
      cardTitle,
      cardBody,
      lines,
      scala,
    };
  }

  const block = port.raycastBlock(18);
  if (block !== null) {
    const advancedTier = options?.silent
      ? false
      : registerInspection(store, grimoire, `b:${block.typeId}`);
    const tier = grimoire.epistemicTier;
    const scala = lookupBlockScala(block.typeId);
    const arborRef = classifyWorldTargetToArbor(block.typeId, 'block');
    const arbor = arborRef.arbor;
    const partLabel = ARBOR_PART_LABELS_PT[arborRef.part];
    const cropSpec = CROP_MAX_GROWTH[block.typeId];
    const transmute =
      ALCHEMY_TRANSMUTATION_MAP[block.typeId] ??
      COPPER_OXIDATION_NEXT[block.typeId] ??
      CONCRETE_HARDEN_MAP[block.typeId];
    const blockCenter = {
      x: block.location.x + 0.5,
      y: block.location.y + 0.5,
      z: block.location.z + 0.5,
    };
    const dist = distanceVec3(eyeOrigin, blockCenter).toFixed(1);

    const lines: string[] = [
      `§6§lSpeculum §7${tier}/9 · ${scala.displayPt} (${scala.rung}·${scala.rungTitlePt})`,
      `§aÁrvore: §f${arbor.ptName} (${partLabel}) · §bHora: §f${activeHour.element} (${activeHour.windowLabelPt})`,
    ];
    if (tier >= 1) lines.push(`§eB·Utrum: §f${scala.displayPt} (${dist}m)`);
    if (tier >= 2) lines.push(`§eC·Quid: §f${scala.rungTitlePt} · ${scala.element}`);
    if (tier >= 3 && transmute) {
      lines.push(`§eD·De quo: §f→ ${transmute.replace('minecraft:', '')}`);
    }
    if (tier >= 4) lines.push(`§eE·Quare: §f${scala.roleSummaryPt}`);
    if (tier >= 7 && cropSpec !== undefined) {
      lines.push(`§eH·Quando: §fMaturação ${block.growth ?? 0}/${cropSpec.max}`);
    }
    if (tier >= 9) lines.push(`§aK·Quomodo: §b${scala.recommendedCounter}`);

    const hintTag = FURNACE_BLOCK_IDS.has(block.typeId)
      ? 'Forja: EEF'
      : NATURAL_LOG_IDS.has(block.typeId)
        ? 'Árvore: HBC'
        : cropSpec !== undefined
          ? `Safra ${block.growth ?? 0}/${cropSpec.max}`
          : `Uso: ${scala.recommendedCounter}`;
    const cardTitle = `${scala.displayPt} · ${scala.rung} (${scala.element})`;
    const cardBody = `${arbor.ptName} (${partLabel}) · ${dist}m\nHora ${activeHour.element} · ${scala.properQualityPt}\n${hintTag}`;

    if (options?.hudQueue && prefs.hudStyle === 'json_ui' && prefs.lensFloatingCard) {
      options.hudQueue.enqueueLensCard(
        cardTitle,
        cardBody,
        port.getCurrentTick(),
        options.ttlTicks ?? 120,
        !options.silent,
      );
    } else if (!options?.silent) {
      port.setActionBar(`§b${cardTitle} §7| ${hintTag}`);
    }

    if (!options?.silent) {
      if (advancedTier) {
        port.sendMessage(`§a✦ Lente aprimorada para ${tier}/9!`);
      }
      port.playSound('block.amethyst_block.chime', 0.98 + tier * 0.04, 0.68);
    }
    return {
      targetKind: 'block',
      tierUsed: tier,
      advancedTier,
      cardTitle,
      cardBody,
      lines,
      scala,
    };
  }

  if (options?.hudQueue && prefs.hudStyle === 'json_ui' && options.silent) {
    options.hudQueue.clearLensCard(false, port.getCurrentTick());
  }
  const msg = '§7Aponte o Espelho Diáfano para uma entidade ou bloco (18m).';
  if (!options?.silent) {
    port.setActionBar(msg);
    port.playSound('note.hat', 0.8, 0.4);
  }
  return {
    targetKind: 'none',
    tierUsed: grimoire.epistemicTier,
    advancedTier: false,
    cardTitle: '',
    cardBody: '',
    lines: [msg],
    scala: null,
  };
}
