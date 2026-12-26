import { getVirtueViceCell, KIRCHER_QUESTIONS } from '../domain/kircherCanon.js';
import { type BedrockSpellSpec, LULL_LETTERS, type LullLetter } from '../domain/types.js';
import {
  type GrimoireState,
  type PropertyStore,
  saveEpistemicState,
} from '../persistence/grimoireStorage.js';
import {
  ALCHEMY_TRANSMUTATION_MAP,
  CROP_MAX_GROWTH,
  distanceVec3,
  VALUABLE_ORE_IDS,
  type WorldActionPort,
} from './worldTables.js';

export interface EpistemicReport {
  readonly targetKind: 'entity' | 'block' | 'none';
  readonly tierUsed: number;
  readonly advancedTier: boolean;
  readonly lines: readonly string[];
}

function letterFromIdentifier(typeId: string): LullLetter {
  let sum = 0;
  for (let i = 0; i < typeId.length; i += 1) {
    sum += typeId.charCodeAt(i);
  }
  return LULL_LETTERS[sum % LULL_LETTERS.length] ?? 'B';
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

export function inspectWithEpistemicLens(
  grimoire: GrimoireState,
  store: PropertyStore,
  port: WorldActionPort,
  activeSpell?: BedrockSpellSpec,
): EpistemicReport {
  const origin = port.getPlayerLocation();
  const entity = port.raycastEntity(18);
  if (entity !== null) {
    const advancedTier = registerInspection(store, grimoire, `e:${entity.typeId}`);
    const tier = grimoire.epistemicTier;
    const assignedVice = letterFromIdentifier(entity.typeId);
    const assignedVirtue =
      activeSpell?.moralVirtue ??
      LULL_LETTERS[(LULL_LETTERS.indexOf(assignedVice) + 3) % 9] ??
      assignedVice;
    const moralCell = getVirtueViceCell(assignedVice, assignedVirtue);
    const dist = distanceVec3(origin, entity.location).toFixed(1);

    const lines: string[] = [
      `§6§lSpeculum Diafanum §7(Lente ${tier}/9 — ${KIRCHER_QUESTIONS[tier - 1]?.latin ?? 'Utrum?'})`,
    ];

    if (tier >= 1) lines.push(`§eB·Utrum?: §f${entity.typeId.replace('minecraft:', '')}`);
    if (tier >= 2)
      lines.push(`§eC·Quid?: §f${entity.typeFamilies.slice(0, 4).join(', ') || 'entidade'}`);
    if (tier >= 3)
      lines.push(
        `§eD·De quo?: §f${entity.isUndead ? 'Matéria necromântica' : entity.isItem ? 'Objeto material' : 'Corpo animado'}`,
      );
    if (tier >= 4)
      lines.push(`§eE·Quare?: §f${entity.isHostile ? 'Hostil (ofensivo)' : 'Neutro / pacífico'}`);
    if (tier >= 5 && entity.health) {
      lines.push(
        `§eF·Quantum?: §fHP ${entity.health.current}/${entity.health.max} · Dist ${dist}m`,
      );
    }
    if (tier >= 6) {
      lines.push(
        `§eG·Quale?: §f${moralCell.viceName} vs ${moralCell.virtueName} (${moralCell.damageMultiplier}×)`,
      );
    }
    if (tier >= 7) {
      lines.push(`§eH·Quando?: §fJanela Epizeucticon ativa por 8s`);
    }
    if (tier >= 8) {
      lines.push(
        `§eI·Ubi?: §f(${Math.floor(entity.location.x)}, ${Math.floor(entity.location.y)}, ${Math.floor(entity.location.z)})`,
      );
    }
    if (tier >= 9) {
      lines.push(`§aK·Quomodo?: §fContra-câmara recomendada: §b${moralCell.counterChamberCode}`);
    }
    if (advancedTier) {
      lines.push(
        `§a✦ Lente aprimorada para o nível ${tier}/9 (${KIRCHER_QUESTIONS[tier - 1]?.latin ?? ''})!`,
      );
    }

    port.sendMessage(lines.join('\n'));
    port.setActionBar(
      `§bLente ${tier}/9: §f${entity.typeId.replace('minecraft:', '')} §7(${dist}m)`,
    );
    port.playSound('block.amethyst_block.chime', 1.1 + tier * 0.05, 0.8);
    return { targetKind: 'entity', tierUsed: tier, advancedTier, lines };
  }

  const block = port.raycastBlock(18);
  if (block !== null) {
    const advancedTier = registerInspection(store, grimoire, `b:${block.typeId}`);
    const tier = grimoire.epistemicTier;
    const shortName = block.typeId.replace('minecraft:', '');
    const transmute = ALCHEMY_TRANSMUTATION_MAP[block.typeId];
    const cropSpec = CROP_MAX_GROWTH[block.typeId];
    const isOre = VALUABLE_ORE_IDS.has(block.typeId);

    const lines: string[] = [
      `§6§lSpeculum Diafanum §7(Lente ${tier}/9 — ${KIRCHER_QUESTIONS[tier - 1]?.latin ?? 'Utrum?'})`,
    ];
    if (tier >= 1) lines.push(`§eB·Utrum?: §f${shortName}`);
    if (tier >= 2)
      lines.push(
        `§eC·Quid?: §f${isOre ? 'Veio mineral valioso' : cropSpec !== undefined ? 'Espécie vegetal' : 'Substância pétrea/natural'}`,
      );
    if (tier >= 3 && transmute)
      lines.push(`§eD·De quo?: §fTransmuta em ${transmute.replace('minecraft:', '')}`);
    if (tier >= 4) {
      lines.push(
        `§eE·Quare?: §f${isOre ? 'Refino metalúrgico (auto-smelt)' : cropSpec !== undefined ? 'Nutrição / alquimia vegetal' : 'Matéria construtiva ou alquímica'}`,
      );
    }
    if (tier >= 5) {
      const bDist = distanceVec3(origin, block.location).toFixed(1);
      lines.push(`§eF·Quantum?: §fDistância ${bDist}m`);
    }
    if (tier >= 6) {
      const bLetter = letterFromIdentifier(block.typeId);
      const bCell = getVirtueViceCell(
        bLetter,
        activeSpell?.moralVirtue ??
          LULL_LETTERS[(LULL_LETTERS.indexOf(bLetter) + 3) % 9] ??
          bLetter,
      );
      lines.push(
        `§eG·Quale?: §fAfinidade ${bCell.viceName} × ${bCell.virtueName} (${bCell.damageMultiplier}×)`,
      );
    }
    if (tier >= 7 && cropSpec !== undefined) {
      lines.push(`§eH·Quando?: §fMaturação ${block.growth ?? 0}/${cropSpec.max}`);
    }
    if (tier >= 8) {
      lines.push(`§eI·Ubi?: §f(${block.location.x}, ${block.location.y}, ${block.location.z})`);
    }
    if (tier >= 9) {
      lines.push(
        `§aK·Quomodo?: §f${isOre ? 'DEI (Auto-Smelt)' : transmute ? 'FFF (Alquimia)' : cropSpec !== undefined ? 'HHH (Viriditas)' : 'EHI (Pirofilia)'}`,
      );
    }
    if (advancedTier) {
      lines.push(`§a✦ Lente aprimorada para o nível ${tier}/9!`);
    }

    port.sendMessage(lines.join('\n'));
    port.setActionBar(`§bLente ${tier}/9: §f${shortName}`);
    port.playSound('block.amethyst_block.chime', 0.95 + tier * 0.05, 0.75);
    return { targetKind: 'block', tierUsed: tier, advancedTier, lines };
  }

  const msg = '§7Aponte o Espelho Diáfano para uma entidade ou bloco (alcance 18m).';
  port.setActionBar(msg);
  port.playSound('note.hat', 0.8, 0.4);
  return {
    targetKind: 'none',
    tierUsed: grimoire.epistemicTier,
    advancedTier: false,
    lines: [msg],
  };
}
