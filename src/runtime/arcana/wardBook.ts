import type { ArcanaEvent, Bag, Ev, Vec } from '../../domain/arcana.js';

/** One caster keeps at most this many spells working at once; the oldest gives way. */
export const MAX_LIVE_CASTS = 6;
/** Server-wide ceiling so many players cannot pile up unbounded wards and timers. */
export const MAX_GLOBAL_LIVE_CASTS = 48;
/** Per-cast caps on registered wards and timers. */
export const MAX_WARDS_PER_CAST = 8;
export const MAX_TIMERS_PER_CAST = 6;
/** Events about other creatures reach casters within this distance. */
export const WARD_HEARING = 24;

interface Ward {
  readonly event: ArcanaEvent;
  readonly until: number;
  readonly act: (ev: Ev) => void;
  uses: number;
}

interface Timer {
  next: number;
  readonly period: number;
  left: number;
  beat: number;
  readonly act: (beat: number) => unknown;
}

export class LiveCast {
  readonly bag: Bag = {};
  readonly wards: Ward[] = [];
  readonly timers: Timer[] = [];
  readonly endings: (() => void)[] = [];
  over = false;

  constructor(
    readonly spellId: string,
    readonly ownerId: string,
    readonly where: () => { readonly at: Vec; readonly dimensionId: string },
  ) {}

  get idle(): boolean {
    return this.wards.length === 0 && this.timers.length === 0;
  }
}

function warn(op: string, err: unknown): void {
  console.warn(`[ArsMagna:${op}] ${err instanceof Error ? err.message : String(err)}`);
}

/** Every trigger and timer that spells left behind, by caster. Pure bookkeeping, no game API. */
export class WardBook {
  private readonly casts = new Map<string, LiveCast[]>();
  private readonly order: LiveCast[] = [];
  /** True while the game is in a "before" event, when the world cannot be changed. */
  readOnly = false;

  get totalLiveCasts(): number {
    return this.order.length;
  }

  liveCasts(ownerId: string): readonly LiveCast[] {
    return this.casts.get(ownerId) ?? [];
  }

  /** Starts a cast; a previous one of the same spell ends and hands its memory over. */
  begin(cast: LiveCast): Bag | null {
    const mine = this.casts.get(cast.ownerId) ?? [];
    const same = mine.find((c) => c.spellId === cast.spellId);
    const prior = same ? { ...same.bag } : null;
    if (same) this.finish(same);
    while (this.liveCasts(cast.ownerId).length >= MAX_LIVE_CASTS) {
      const oldest = this.liveCasts(cast.ownerId)[0];
      if (!oldest) break;
      this.finish(oldest);
    }
    while (this.order.length >= MAX_GLOBAL_LIVE_CASTS) {
      const oldest = this.order[0];
      if (!oldest) break;
      this.finish(oldest);
    }
    this.casts.set(cast.ownerId, [...this.liveCasts(cast.ownerId), cast]);
    this.order.push(cast);
    return prior;
  }

  /** Call after the spell body ran: an instant spell leaves nothing behind. */
  settle(cast: LiveCast): void {
    if (cast.idle) this.finish(cast);
  }

  finish(cast: LiveCast, deferEnding?: (act: () => void) => void): void {
    if (cast.over) return;
    cast.over = true;
    cast.wards.length = 0;
    cast.timers.length = 0;
    const rest = this.liveCasts(cast.ownerId).filter((c) => c !== cast);
    if (rest.length > 0) this.casts.set(cast.ownerId, rest);
    else this.casts.delete(cast.ownerId);
    const orderIdx = this.order.indexOf(cast);
    if (orderIdx >= 0) this.order.splice(orderIdx, 1);

    const endings = cast.endings.splice(0);
    if (endings.length === 0) return;
    const runAll = (): void => {
      for (const act of endings) this.guard('ending', act);
    };
    if (this.readOnly && deferEnding) deferEnding(runAll);
    else runAll();
  }

  drop(ownerId: string): void {
    for (const cast of [...this.liveCasts(ownerId)]) this.finish(cast);
  }

  hears(event: ArcanaEvent): boolean {
    for (const list of this.casts.values()) {
      for (const cast of list) {
        if (cast.wards.some((w) => w.event === event)) return true;
      }
    }
    return false;
  }

  /** Cheap distance pre-check before building entity snapshots on hot world events. */
  hasListenerNear(event: ArcanaEvent, dimensionId: string, at: Vec, except?: string): boolean {
    for (const [ownerId, list] of this.casts) {
      if (ownerId === except) continue;
      for (const cast of list) {
        if (!cast.wards.some((w) => w.event === event)) continue;
        const here = cast.where();
        if (here.dimensionId !== dimensionId) continue;
        if (Math.hypot(here.at.x - at.x, here.at.y - at.y, here.at.z - at.z) <= WARD_HEARING) {
          return true;
        }
      }
    }
    return false;
  }

  emit(ownerId: string, event: ArcanaEvent, ev: Ev, now: number): void {
    for (const cast of [...this.liveCasts(ownerId)]) this.wake(cast, event, ev, now);
  }

  /** For events that belong to no caster: everyone close enough hears them. */
  emitAround(event: ArcanaEvent, dimensionId: string, ev: Ev, now: number, except?: string): void {
    for (const ownerId of [...this.casts.keys()]) {
      if (ownerId === except) continue;
      for (const cast of [...this.liveCasts(ownerId)]) {
        if (!cast.wards.some((w) => w.event === event)) continue;
        const here = cast.where();
        if (here.dimensionId !== dimensionId) continue;
        const d = Math.hypot(here.at.x - ev.at.x, here.at.y - ev.at.y, here.at.z - ev.at.z);
        if (d <= WARD_HEARING) this.wake(cast, event, ev, now);
      }
    }
  }

  tick(now: number): void {
    for (const list of [...this.casts.values()]) {
      for (const cast of list) {
        for (const timer of [...cast.timers]) {
          if (cast.over || now < timer.next) continue;
          timer.next = now + timer.period;
          timer.left -= 1;
          const beat = timer.beat;
          timer.beat += 1;
          let go: unknown = true;
          this.guard('timer', () => {
            go = timer.act(beat);
          });
          if (go === false || timer.left <= 0) {
            const i = cast.timers.indexOf(timer);
            if (i >= 0) cast.timers.splice(i, 1);
          }
        }
        for (let i = cast.wards.length - 1; i >= 0; i -= 1) {
          if (now >= (cast.wards[i]?.until ?? 0)) cast.wards.splice(i, 1);
        }
        if (cast.idle) this.finish(cast);
      }
    }
  }

  private wake(cast: LiveCast, event: ArcanaEvent, ev: Ev, now: number): void {
    for (const ward of [...cast.wards]) {
      if (cast.over || ward.event !== event || now >= ward.until || ward.uses <= 0) continue;
      ward.uses -= 1;
      this.guard(event, () => ward.act(ev));
      if (ward.uses <= 0) {
        const i = cast.wards.indexOf(ward);
        if (i >= 0) cast.wards.splice(i, 1);
      }
    }
  }

  private guard(op: string, act: () => void): void {
    try {
      act();
    } catch (err) {
      warn(`ward.${op}`, err);
    }
  }
}
