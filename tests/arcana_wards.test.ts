import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ArcanaEvent, Ev } from '../src/domain/arcana.js';
import { makeEv, subscribeArcanaEvents } from '../src/runtime/arcana/arcanaEvents.js';
import { LiveCast, MAX_LIVE_CASTS, WardBook } from '../src/runtime/arcana/wardBook.js';
import { WorldRuntimeScheduler } from '../src/runtime/minecraftPort.js';
import { resetFakeMinecraft, world } from './fakes/minecraftServer.js';

const HOME = { at: { x: 0, y: 64, z: 0 }, dimensionId: 'minecraft:overworld' };

function cast(
  book: WardBook,
  spellId: string,
  owner: string,
  wards: Partial<Record<ArcanaEvent, (ev: Ev) => void>>,
) {
  const live = new LiveCast(spellId, owner, () => HOME);
  const prior = book.begin(live);
  for (const [event, act] of Object.entries(wards)) {
    live.wards.push({ event: event as ArcanaEvent, until: 1000, act, uses: 99 });
  }
  return { live, prior };
}

describe('Ward book: what spells leave behind', () => {
  it('ends the oldest spell when a caster keeps too many, and runs its ending once', () => {
    const book = new WardBook();
    const ending = vi.fn();
    const first = cast(book, 'S0', 'ana', { mine: () => undefined }).live;
    first.endings.push(ending);
    for (let i = 1; i <= MAX_LIVE_CASTS; i += 1)
      cast(book, `S${i}`, 'ana', { mine: () => undefined });
    expect(first.over).toBe(true);
    expect(ending).toHaveBeenCalledTimes(1);
    expect(book.liveCasts('ana')).toHaveLength(MAX_LIVE_CASTS);
  });

  it('hands the memory of a spell to its next cast', () => {
    const book = new WardBook();
    const { live } = cast(book, 'S', 'ana', { mine: () => undefined });
    live.bag.steps = 3;
    expect(cast(book, 'S', 'ana', {}).prior).toEqual({ steps: 3 });
    expect(live.over).toBe(true);
  });

  it('forgets wards when their time is over and survives a ward that throws', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const book = new WardBook();
    cast(book, 'S', 'ana', {
      mine: () => {
        throw new Error('oops');
      },
    });
    expect(() => book.emit('ana', 'mine', makeEv({}), 10)).not.toThrow();
    expect(warn).toHaveBeenCalled();
    book.tick(1000);
    expect(book.liveCasts('ana')).toHaveLength(0);
    expect(book.hears('mine')).toBe(false);
    warn.mockRestore();
  });

  it('reaches only casters who are close and in the same dimension', () => {
    const book = new WardBook();
    const heard = vi.fn();
    cast(book, 'S', 'ana', { die: heard });
    book.emitAround('die', HOME.dimensionId, makeEv({ at: { x: 90, y: 64, z: 0 } }), 1);
    book.emitAround('die', 'minecraft:nether', makeEv({ at: HOME.at }), 1);
    expect(heard).not.toHaveBeenCalled();
    book.emitAround('die', HOME.dimensionId, makeEv({ at: { x: 9, y: 64, z: 0 } }), 1);
    expect(heard).toHaveBeenCalledTimes(1);
  });
});

describe('Game events reach the wards', () => {
  let book: WardBook;
  let scheduler: WorldRuntimeScheduler;
  beforeEach(() => {
    resetFakeMinecraft();
    book = new WardBook();
    scheduler = new WorldRuntimeScheduler();
    subscribeArcanaEvents(book, scheduler);
  });
  const spawn = (typeId: string, families: readonly string[]) => {
    const e = world.getDimension('minecraft:overworld').spawnEntity(typeId, HOME.at);
    e.families = families;
    return e;
  };
  const blow = (from: unknown, to: unknown, damage: number, cause = 'entityAttack') =>
    world.signals.fire('before.entityHurt', {
      hurtEntity: to,
      damageSource: { cause, damagingEntity: from },
      damage,
      cancel: false,
    });

  it('lets a spell change or stop a blow, given and taken, but never answer its own damage', () => {
    const me = spawn('minecraft:player', ['player']);
    const foe = spawn('minecraft:zombie', ['zombie', 'monster']);
    cast(book, 'S', me.id, {
      strike: (ev) => {
        expect(book.readOnly).toBe(true);
        expect(ev.e?.isHostile).toBe(true);
        ev.n += 5;
      },
      hurt: (ev) => ev.stop(),
    });
    expect(blow(me, foe, 3).damage).toBe(8);
    expect(blow(me, foe, 3, 'magic').damage).toBe(3);
    expect(blow(foe, me, 4).cancel).toBe(true);
    scheduler.quiet = true;
    expect(blow(foe, me, 4).cancel).toBe(false);
    expect(book.readOnly).toBe(false);
  });

  it('tells apart who killed, who only stood near, and drops the wards of who leaves', () => {
    const me = spawn('minecraft:player', ['player']);
    const foe = spawn('minecraft:zombie', ['zombie', 'monster']);
    const heard: string[] = [];
    cast(book, 'S', me.id, {
      kill: () => void heard.push('kill'),
      die: () => void heard.push('die'),
      mine: (ev) => void heard.push(ev.type),
    });
    const death = { deadEntity: foe, damageSource: { cause: 'entityAttack', damagingEntity: me } };
    world.signals.fire('after.entityDie', death);
    expect(heard).toEqual(['kill', 'die']);
    world.signals.fire('after.playerBreakBlock', {
      player: me,
      block: { location: HOME.at },
      brokenBlockPermutation: { type: { id: 'minecraft:stone' } },
    });
    expect(heard.at(-1)).toBe('minecraft:stone');
    world.signals.fire('after.playerLeave', { playerId: me.id });
    expect(book.liveCasts(me.id)).toHaveLength(0);
  });
});
