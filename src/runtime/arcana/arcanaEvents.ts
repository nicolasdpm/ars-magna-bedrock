import {
  type Entity,
  type ItemStack,
  type Player,
  system,
  type Vector3,
  WeatherType,
  world,
} from '@minecraft/server';
import type { ArcanaEvent, Being, Ev, Vec } from '../../domain/arcana.js';
import { snapshotBeing, type WorldRuntimeScheduler } from '../minecraftPort.js';
import type { WardBook } from './wardBook.js';

interface EvParts {
  readonly n?: number;
  readonly e?: Being | null;
  readonly by?: Being | null;
  readonly at?: Vec;
  readonly type?: string;
  readonly kind?: string;
  readonly stop?: () => void;
}

const noStop = (): void => undefined;

export function makeEv(parts: EvParts): Ev {
  return {
    n: parts.n ?? 0,
    e: parts.e ?? null,
    by: parts.by ?? null,
    at: parts.at ?? parts.e?.location ?? { x: 0, y: 0, z: 0 },
    type: parts.type ?? parts.e?.typeId ?? '',
    kind: parts.kind ?? '',
    stop: parts.stop ?? noStop,
  };
}

function look(e: Entity | undefined): Being | null {
  return e?.isValid ? snapshotBeing(e) : null;
}

/** Carries the game's events to the wards. Everything is skipped cheaply while no spell listens. */
export function subscribeArcanaEvents(book: WardBook, scheduler: WorldRuntimeScheduler): void {
  const after = world.afterEvents;
  const before = world.beforeEvents;

  const mine = (who: Entity | undefined, event: ArcanaEvent, parts: () => EvParts): void => {
    if (who?.typeId !== 'minecraft:player' || book.liveCasts(who.id).length === 0) return;
    if (!book.hears(event)) return;
    book.emit(who.id, event, makeEv(parts()), system.currentTick);
  };
  const around = (event: ArcanaEvent, dimensionId: string, ev: () => Ev, except?: string): void => {
    if (book.hears(event)) {
      book.emitAround(event, dimensionId, ev(), system.currentTick, except);
    }
  };
  /** Inside a "before" event nothing may change; the context postpones its deeds. */
  const still = (deed: () => void): void => {
    book.readOnly = true;
    try {
      deed();
    } finally {
      book.readOnly = false;
    }
  };

  before.entityHurt.subscribe((event) => {
    const { hurtEntity: victim, damageSource } = event;
    if (!victim.isValid || event.cancel || scheduler.quiet) return;
    const attacker = damageSource.damagingEntity;
    const hears = (id: string | undefined) => id !== undefined && book.liveCasts(id).length > 0;
    if (!hears(victim.id) && !hears(attacker?.id)) return;
    still(() => {
      const parts = (other: Entity | undefined): EvParts => ({
        n: event.damage,
        e: look(other),
        at: (other ?? victim).location,
        kind: damageSource.cause,
        stop: () => {
          event.cancel = true;
        },
      });
      if (attacker?.id !== victim.id && hears(attacker?.id)) {
        const ev = makeEv(parts(victim));
        book.emit(attacker?.id ?? '', 'strike', ev, system.currentTick);
        if (ev.n !== event.damage) event.damage = Math.max(0, ev.n);
      }
      if (hears(victim.id) && !event.cancel) {
        const ev = makeEv(parts(attacker));
        book.emit(victim.id, 'hurt', ev, system.currentTick);
        if (ev.n <= 0) event.cancel = true;
        else if (ev.n !== event.damage) event.damage = ev.n;
      }
    });
  });

  before.effectAdd.subscribe((event) => {
    if (scheduler.quiet || !event.entity.isValid) return;
    still(() =>
      mine(event.entity, 'effect', () => ({
        n: event.duration / 20,
        at: event.entity.location,
        type: event.effectType.replace('minecraft:', '').toLowerCase(),
        stop: () => {
          event.cancel = true;
        },
      })),
    );
  });

  before.entityHeal.subscribe((event) => {
    if (scheduler.quiet || !event.healedEntity.isValid || event.cancel) return;
    const id = event.healedEntity.id;
    if (book.liveCasts(id).length === 0) return;
    still(() => {
      const ev = makeEv({
        n: event.healing,
        at: event.healedEntity.location,
        kind: event.healSource.cause,
        stop: () => {
          event.cancel = true;
        },
      });
      book.emit(id, 'mend', ev, system.currentTick);
      if (ev.n !== event.healing) event.healing = Math.max(0, ev.n);
    });
  });

  before.explosion.subscribe((event) => {
    // Cheap guard before fetching impacted blocks on every explosion in the world.
    if (!book.hears('boom')) return;
    const blocks = event.getImpactedBlocks();
    const at: Vector3 | undefined = event.source?.isValid
      ? event.source.location
      : blocks[0]?.location;
    if (!at) return;
    still(() =>
      around('boom', event.dimension.id, () =>
        makeEv({
          n: blocks.length,
          e: look(event.source),
          at,
          stop: () => event.setImpactedBlocks([]),
        }),
      ),
    );
  });

  after.entityHurt.subscribe((event) => {
    const { hurtEntity: victim, damageSource, damage } = event;
    if (!victim.isValid || scheduler.quiet) return;
    if (!book.hasListenerNear('wound', victim.dimension.id, victim.location, victim.id)) return;
    around(
      'wound',
      victim.dimension.id,
      () =>
        makeEv({
          n: damage,
          e: look(victim),
          by: look(damageSource.damagingEntity),
          kind: damageSource.cause,
        }),
      victim.id,
    );
  });

  after.entityDie.subscribe((event) => {
    const { deadEntity: dead, damageSource } = event;
    if (dead.typeId === 'minecraft:player') book.drop(dead.id);
    if (!book.hears('kill') && !book.hears('die')) return;
    const being = look(dead);
    if (!being) return;
    const parts = { e: being, by: look(damageSource.damagingEntity), kind: damageSource.cause };
    mine(damageSource.damagingEntity, 'kill', () => parts);
    around('die', dead.dimension.id, () => makeEv(parts), dead.id);
  });

  after.playerBreakBlock.subscribe((event) => {
    mine(event.player, 'mine', () => ({
      at: event.block.location,
      type: event.brokenBlockPermutation.type.id,
    }));
  });
  after.playerPlaceBlock.subscribe((event) => {
    mine(event.player, 'place', () => ({ at: event.block.location, type: event.block.typeId }));
  });
  after.itemCompleteUse.subscribe((event) => {
    mine(event.source, 'eat', () => ({
      at: event.source.location,
      type: event.itemStack.typeId,
    }));
  });
  after.entityStartSneaking.subscribe(({ entity }) => {
    mine(entity, 'sneak', () => ({ at: entity.location }));
  });
  after.entityStopSneaking.subscribe(({ entity }) => {
    mine(entity, 'stand', () => ({ at: entity.location }));
  });
  after.playerButtonInput.subscribe((event) => {
    if (String(event.button) !== 'Jump' || String(event.newButtonState) !== 'Pressed') return;
    mine(event.player, 'jump', () => ({ at: event.player.location }));
  });
  after.projectileHitEntity.subscribe((event) => {
    mine(event.source, 'shot', () => ({
      e: look(event.getEntityHit().entity),
      at: event.location,
    }));
  });
  after.projectileHitBlock.subscribe((event) => {
    mine(event.source, 'shot', () => ({
      at: event.location,
      type: event.getBlockHit().block.typeId,
    }));
  });
  after.entityItemPickup.subscribe((event) => {
    mine(event.entity, 'pick', () => itemParts(event.entity, event.items[0]));
  });
  after.entityItemDrop.subscribe((event) => {
    mine(event.entity, 'drop', () => {
      const e = look(event.items[0]);
      return { e, n: e?.item?.amount ?? 0, type: e?.item?.typeId ?? '' };
    });
  });
  after.playerInteractWithBlock.subscribe((event) => {
    if (!event.isFirstEvent) return;
    mine(event.player, 'touch', () => ({ at: event.block.location, type: event.block.typeId }));
  });
  after.playerInteractWithEntity.subscribe((event) => {
    mine(event.player, 'meet', () => ({ e: look(event.target) }));
  });
  after.entitySpawn.subscribe(({ entity }) => {
    if (!entity.isValid || entity.typeId === 'minecraft:item') return;
    if (!book.hasListenerNear('spawn', entity.dimension.id, entity.location)) return;
    const e = snapshotBeing(entity);
    if (e.isItem || e.typeFamilies.length === 0) return;
    around('spawn', entity.dimension.id, () => makeEv({ e }));
  });
  after.playerHotbarSelectedSlotChange.subscribe((event) => {
    mine(event.player, 'slot', () => ({
      n: event.newSlotSelected,
      at: event.player.location,
      type: event.itemStack?.typeId ?? '',
    }));
  });
  after.playerSwingStart.subscribe((event) => {
    mine(event.player, 'swing', () => ({ at: event.player.location }));
  });
  after.playerEmote.subscribe((event) => {
    mine(event.player, 'emote', () => ({ at: event.player.location }));
  });
  after.playerCraftRecipe.subscribe((event) => {
    mine(event.player, 'craft', () => itemParts(event.player, event.itemStack));
  });
  after.entityHitBlock.subscribe((event) => {
    mine(event.damagingEntity, 'tap', () => ({
      at: event.hitBlock.location,
      type: event.hitBlockPermutation.type.id,
    }));
  });
  after.weatherChange.subscribe((event) => {
    if (!event.dimension.endsWith('overworld')) return;
    scheduler.weather =
      event.newWeather === WeatherType.Thunder
        ? 'Thunder'
        : event.newWeather === WeatherType.Rain
          ? 'Rain'
          : 'Clear';
  });
  after.playerLeave.subscribe(({ playerId }) => book.drop(playerId));
}

function itemParts(who: Entity | Player, stack: ItemStack | undefined): EvParts {
  return { n: stack?.amount ?? 0, at: who.location, type: stack?.typeId ?? '' };
}
