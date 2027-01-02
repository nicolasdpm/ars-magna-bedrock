// Java Edition adapter. Only this module communicates with NeoForge.
import {
  getAllSpells,
  getDefaultSpell,
  getSpellById,
  invertSpellPolarity,
} from '../src/engine/combinatorialEngine';
import {
  getMaxFocus,
  markPlayerDamaged,
  pruneExpiredCooldowns,
  regenerateFocus,
} from '../src/engine/focusSystem';
import { DEFAULT_WORLD_CONFIG, sanitizeWorldConfig } from '../src/engine/worldConfig';
import * as save from '../src/persistence/grimoireStorage';
import { WardBook } from '../src/runtime/arcana/wardBook';
import { executeSpell } from '../src/runtime/spellExecutor';

declare const worldCall: (owner: string, operation: string, args: string) => string;

import { CHALICE_NOBLE_INPUTS, CHALICE_TRANSMUTATION_MAP } from '../src/domain/arcaneGearCanon';
import { lookupBlockScala, lookupEntityScala } from '../src/domain/scalaEntium';
import { fellNaturalTreeBFS, veinMineBFS } from '../src/runtime/worldUtilities';

const config = { ...DEFAULT_WORLD_CONFIG };
const spells = getAllSpells();
export function catalog() {
  return JSON.stringify(
    spells.map((s) => [
      s.id,
      s.chamberCode,
      s.figure,
      s.ptName,
      s.latinName,
      s.effectSummary,
      s.propositionPt,
      s.focusCost,
      s.cooldownTicks / 20,
      s.element,
      invertSpellPolarity(s).id,
      invertSpellPolarity(s).effectSummary,
      s.offhandHintPt,
      s.synergyTitle || '',
      s.arborId,
      s.formaId,
      s.readingMode,
      s.scholasticStudy,
    ]),
  );
}

import type { BedrockSpellSpec } from '../src/domain/types';
import type { ArcanaPort } from '../src/runtime/arcana/arcanaPort';

type Stored = Record<string, string | number | boolean | undefined>;
const book = new WardBook(),
  players = new Map<string, ReturnType<typeof open>>();
let tick = 0;
const pending: Array<() => void> = [];
function open(uid: string, data: Stored) {
  const store: save.PropertyStore = {
    get: (key) => data[key],
    set: (key, v) => {
      data[key] = v;
    },
  };
  const port: Partial<ArcanaPort> = {
    getCurrentTick: () => tick,
    getPlayerId: () => uid,
    defer: (f) => pending.push(() => players.get(uid)?.port === port && f()),
    enqueueBlockWork: (tasks) => {
      for (const f of tasks) port.defer?.(f);
    },
  };
  for (const name of '__PORT__'.split(' ')) {
    Object.assign(port, {
      [name]: (...args: unknown[]) => {
        const raw = worldCall(uid, name, JSON.stringify(args));
        return raw === '' ? undefined : JSON.parse(raw);
      },
    });
  }
  const gr = save.loadGrimoireState(store),
    state = save.loadArcaneState(store, tick);
  const p = { store, gr, state, data, port: port as ArcanaPort, prev: tick };
  players.set(uid, p);
  return p;
}
export function dispatch(uid: string, op: string, raw: string, time: number) {
  tick = time;
  const val = raw ? JSON.parse(raw) : null;
  if (op === 'config') {
    Object.assign(config, sanitizeWorldConfig(val));
    return true;
  }
  if (op === 'tick') {
    if (book.totalLiveCasts) book.tick(tick);
    for (let n = 0; n < 128 && pending.length; n++) {
      try {
        pending.shift()?.();
      } catch (err) {
        console.warn('Evento adiado', err);
      }
    }
    return book.totalLiveCasts;
  }
  if (op === 'init') {
    open(uid, val || {});
    return spells.length;
  }
  if (op === 'live') return book.totalLiveCasts;
  if (op === 'event') {
    const ev = val.ev;
    ev.stop = () => {
      ev.stopped = true;
    };
    const hurt = players.get(uid);
    if (val.type === 'hurt' && hurt) markPlayerDamaged(hurt.state, tick);
    if (book.hears(val.type)) {
      book.readOnly = ['hurt', 'strike', 'mend', 'effect', 'boom', 'spawn'].includes(val.type);
      try {
        if (val.dim) book.emitAround(val.type, val.dim, ev, tick, val.except || undefined);
        else book.emit(uid, val.type, ev, tick);
      } finally {
        book.readOnly = false;
      }
    }
    return ev.stopped ? -1 : ev.n;
  }
  const p = players.get(uid);
  if (!p) throw Error('Sessão inexistente');
  const { state, gr, data, store, port } = p;
  const count = save.countDiscovered(gr.discovered),
    max = getMaxFocus(count);
  if (tick > p.prev) {
    regenerateFocus(
      state,
      count,
      (tick - p.prev) * (port.held('head')?.typeId === 'ars_magna:crown_of_dignities' ? 1.25 : 1),
      config,
      { isSneaking: port.isSneaking(), currentTick: tick },
    );
    pruneExpiredCooldowns(state, tick);
    p.prev = tick;
  }
  const spell = getSpellById(gr.activeSpellId) || getDefaultSpell();
  const select = (s: BedrockSpellSpec | null) => {
    if (!s) return false;
    gr.activeSpellId = s.id;
    save.saveActiveSpellId(store, s.id);
    port.setActionBar('§6' + s.chamberCode + '  §f' + s.ptName + '  §b' + s.focusCost + ' ◆');
    return true;
  };
  switch (op) {
    case 'drop':
      book.drop(uid);
      players.delete(uid);
      return true;
    case 'inspect': {
      const x = val.typeId
        ? lookupEntityScala(val.typeId, val.typeFamilies)
        : lookupBlockScala(val.block);
      return (
        '§6' +
        x.displayPt +
        ' • ' +
        x.rungTitlePt +
        ' • ' +
        x.element +
        '§r\n' +
        x.roleSummaryPt +
        ' §b[' +
        x.recommendedCounter +
        ']§r\n' +
        x.alchemyNotePt
      );
    }
    case 'tree':
      return fellNaturalTreeBFS(val.at, config, port, true, val.type).felled;
    case 'vein':
      return veinMineBFS(val.at, true, 12, config, port, val.type);
    case 'chalice': {
      const off = port.getOffhandItem(),
        to = off && CHALICE_TRANSMUTATION_MAP[off.typeId];
      if (!to) return '§7Coloque um ingrediente transmutável na outra mão.';
      const noble = CHALICE_NOBLE_INPUTS.has(off.typeId),
        cost = noble ? 50 : 10;
      if (noble && (state.cooldowns.get('gear:noble') ?? 0) > tick)
        return '§eO cálice ainda está recarregando.';
      if (state.focus < cost) return '§cMana insuficiente • ' + cost;
      if (port.consumeOffhandItem(1)) {
        port.giveItem(to, 1);
        state.focus -= cost;
        if (noble) state.cooldowns.set('gear:noble', tick + 300);
      }
      return '§dTransmutação • ' + to.split(':')[1];
    }
    case 'clear':
      book.drop(uid);
      return true;
    case 'save':
      data[save.STORAGE_KEYS.arcaneState] = save.encodeArcaneState(state, tick);
      return JSON.stringify(data);
    case 'select':
      return select(getSpellById(val));
    case 'invert':
      return select(invertSpellPolarity(spell));
    case 'favorite':
      return save.toggleFavoriteSpell(store, gr, spell.ordinalIndex);
    case 'slot':
      return save.assignQuickSlot(store, gr, val, spell.id);
    case 'use':
      return select(getSpellById(gr.quickSlots[val] || ''));
    case 'cast': {
      const ok = executeSpell(spell, state, gr, store, port, { book, config }).castOk;
      return ok;
    }
    case 'spend':
      if (state.focus < val) return false;
      state.focus = Math.max(0, Math.min(max, state.focus - val));
      return true;
    case 'status':
      return JSON.stringify({
        rules: config,
        admin: port.isOperator(),
        mana: Math.floor(state.focus),
        max,
        count,
        id: spell.id,
        name: spell.ptName,
        code: spell.chamberCode,
        fav: gr.favorites,
        slots: gr.quickSlots,
        known: Array.from(gr.discovered),
        wait: Math.max(0, Math.ceil(((state.cooldowns.get(spell.id) || 0) - tick) / 20)),
      });
  }
  return false;
}
