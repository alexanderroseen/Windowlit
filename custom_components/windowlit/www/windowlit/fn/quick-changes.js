// A home can have thousands of entities, and a pressed lamp changes one of them. What a card has worked out is kept until something it was read from changes.
//   const C = new Changes(); C.take(h);                      once per drawing: which entities are different from last time
//   C.keep("status", [config], (e, now, was) => …, work)     work() again only when the key or an entity the test says yes to has changed, else the last answer
//   C.ids("light")                                           the entities of one kind, without going through the home
//   C.forget()                                               everything is worked out again (the language, a silenced sensor)
// Home Assistant never changes a state object, it puts a new one in its place: the same object is the same state.
const kind = (e) => e.slice(0, e.indexOf("."));
const same = (a, b) => a.length === b.length && a.every((x, i) => Object.is(x, b[i]));

// Several parts of a page ask about the same change: it is looked for once. { ids, whole: something has come or gone }
let last = null; const size = new WeakMap();   // how many there are, counted once for each
export function changed(st, was) {
  if (last && last.st === st && last.was === was) return last; const ids = [], order = Object.keys(st), n = order.length; let whole = false;
  for (const e of order) { if (st[e] !== was[e]) { if (!was[e]) whole = true; ids.push(e); } }
  size.set(st, n); let m = size.get(was); if (m === undefined) { m = 0; for (const e in was) m++; } return (last = { st, was, ids, order, whole: whole || n !== m });
}

/** The entities of one kind. The home is gone through only when something has come or gone. */
export class Kind {
  constructor(k) { this.start = k + "."; }
  of(st) { if (!this.st || (st !== this.st && changed(st, this.st).whole)) this.ids = Object.keys(st).filter((e) => e.startsWith(this.start)); this.st = st; return this.ids; }
}

export class Changes {
  constructor() { this.parts = new Map(); this.names = new WeakMap(); this.n = 0; }
  forget() { this.parts.clear(); }
  take(h) {
    const st = h.states, was = this.states, about = [h.entities, h.devices, h.areas, h.locale, h.language];
    let all = !was || !same(about, this.about); const d = !all && st !== was ? changed(st, was) : null; if (d && d.whole) all = true;
    if (all) {
      this.by = new Map(); this.about = about; this.parts.clear();
      for (const e in st) { const k = kind(e); if (!this.by.has(k)) this.by.set(k, []); this.by.get(k).push(e); }
    } else if (d) for (const e of d.ids) for (const p of this.parts.values()) if (!p.old && p.reads(e, st[e], was[e])) p.old = true;
    // A lamp can change the rooms. Choose their thermostat in this snapshot's order.
    this.order = d?.order;
    this.states = st; return this;
  }
  ids(k) { return this.by.get(k) || []; }
  keep(name, key, reads, work) {
    const p = this.parts.get(name); if (p && !p.old && same(p.key, key)) return p.value;
    let value = work(); if (p && value && typeof value === "object" && JSON.stringify(value) === JSON.stringify(p.value)) value = p.value;   // read again and the same: nothing to draw
    this.parts.set(name, { key, reads, value, old: false }); return value;
  }
  /** A number for an object, so that "is it the same as last time" does not have to be read out of it. */
  mark(o) { if (!o || typeof o !== "object") return o; if (!this.names.has(o)) this.names.set(o, ++this.n); return this.names.get(o); }
}

/** Is it one of these kinds? */
export const of = (...kinds) => { const s = new Set(kinds); return (e) => s.has(kind(e)); };
const cls = (s) => (s && s.attributes ? s.attributes.device_class : undefined);
/** One of these device classes, before or after the change. */
export const classed = (k, classes) => (e, now, was) => kind(e) === k && (classes.has(cls(now)) || classes.has(cls(was)));
export const any = (...tests) => (e, now, was) => tests.some((f) => f(e, now, was));
/** Only what decides which lamps there are, not whether they are lit: the members of a group, and whether a lamp answers. */
const members = (s) => String((s && s.attributes && s.attributes.entity_id) || ""), gone = (s) => !s || s.state === "unavailable";
export const structure = (e, now, was) => gone(now) !== gone(was) || members(now) !== members(was);
/** Every entity named in a setting. */
export const named = (v, out = new Set()) => { if (typeof v === "string") { if (/^[a-z_]+\.[a-z0-9_]+$/.test(v)) out.add(v); } else if (v && typeof v === "object") Object.values(v).forEach((x) => named(x, out)); return out; };

const index = new WeakMap(), put = (m, k, v) => { if (!k) return; if (!m.has(k)) m.set(k, []); m.get(k).push(v); };
function sorted(h) {   // once for each registry
  const reg = h.entities; let x = index.get(reg); if (x && x.devices === h.devices) return x; x = { devices: h.devices, area: new Map(), device: new Map() };
  for (const e in reg) { const r = reg[e]; if (!r) continue; put(x.area, r.area_id || ((h.devices || {})[r.device_id] || {}).area_id, e); put(x.device, r.device_id, e); }
  index.set(reg, x); return x;
}
/** The entities of an area and of a device, in the order of the registry. */
export const inArea = (h, area) => (h.entities && area && sorted(h).area.get(area)) || [];
export const onDevice = (h, device) => (h.entities && device && sorted(h).device.get(device)) || [];
