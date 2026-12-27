import type { SpellOpSpec } from '../../domain/spellSchema.js';
import { runAlchemyPrimitive } from './alchemyPrimitives.js';
import { runBotanyPrimitive } from './botanyPrimitives.js';
import { runCombatMoralPrimitive } from './combatMoralPrimitives.js';
import { runInstrumentMusicPrimitive } from './instrumentMusicPrimitives.js';
import { runLifeSocialPrimitive } from './lifeSocialPrimitives.js';
import type { PrimitiveContext, PrimitiveResult } from './primitiveContext.js';
import { runSpaceTimePrimitive } from './spaceTimePrimitives.js';
import { runTerrainPrimitive } from './terrainPrimitives.js';

export type { PrimitiveContext, PrimitiveResult } from './primitiveContext.js';

export function dispatchSpellOp(op: SpellOpSpec, ctx: PrimitiveContext): PrimitiveResult {
  switch (op.kind) {
    case 'terrain':
      return runTerrainPrimitive(op.variant, ctx, op.param);
    case 'botany':
      return runBotanyPrimitive(op.variant, ctx);
    case 'alchemy':
      return runAlchemyPrimitive(op.variant, ctx);
    case 'combat_moral':
      return runCombatMoralPrimitive(op.variant, ctx);
    case 'space_time':
      return runSpaceTimePrimitive(op.variant, ctx, op.param);
    case 'life_social':
      return runLifeSocialPrimitive(op.variant, ctx);
    case 'instrument_music':
      return runInstrumentMusicPrimitive(op.variant, ctx);
  }
}
