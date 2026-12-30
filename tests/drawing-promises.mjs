/* Random changes in the drawing tool, and four promises that are checked after every one of them (drawing-promises.test.mjs):
   door  a door or a window is in its wall
   id    no wall, room, opening or building goes away without a word, now or when the drawing is saved
   link  no room gets another area, and no sensor another room, without a word
   undo  Undo gives exactly the drawing that was, and Redo the one after
   The changes go through the tool's own functions: a finger on the drawing, a field in the panel, a button. A step is a name and six numbers from 0 to 1, so a run can be played again and
   steps can be taken out of it (shorten). What a number means is decided by the drawing as it is then: which wall, how far. */
import fs from 'node:fs';
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL('http://localhost/'); globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} };
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {}, key: () => null, length: 0 };
globalThis.fetch = async (u) => new Response(fs.readFileSync(new URL(String(u).split('?')[0])));
const F = '../custom_components/windowlit/www/windowlit/fn/';
const { default: designer } = await import(F + 'drawer.js'), { krMethods } = await import(F + 'drawer-body.js'), { openingMethods } = await import(F + 'drawer-openings.js'), { rvMethods } = await import(F + 'draw-wall.js');
const { planForm, planToStorage } = await import(F + 'planbuild-format.js'), { linkedPlan } = await import(F + 'room-areas.js'), { normPlan } = await import(F + 'planbuild.js'), { asNew } = await import(F + 'old-words.js');
const { filMethods } = await import(F + 'drawer-file.js'), { look: lookAt } = await import(F + 'plan-edit-view.js'), { seen, stamp } = await import(F + 'plan-edit.js'), { homeOf } = await import(F + 'plan-home-text.js');

export const HOMES = ['show-home', 'villa-1-storey', 'flat-2-rooms', 'flat-two-levels', 'studio-stairs'];
const FILES = Object.fromEntries(HOMES.map((n) => [n, fs.readFileSync(new URL(`../demo_homes/${n}.json`, import.meta.url), 'utf8')]));
export const PROMISES = { door: 'a door is in its wall', id: 'nothing goes away without a word', link: 'no link changes rooms without a word', undo: 'Undo gives exactly the same drawing' };

/** Numbers that look random and are the same every time for the same seed. */
export function numbers(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/* ---------- a page that is not there ---------- */
const element = (x = {}) => ({ dataset: {}, style: {}, value: '', attributes: {}, classList: { toggle() {}, add() {}, remove() {} }, setAttribute(k, v) { this.attributes[k] = v; }, removeAttribute(k) { delete this.attributes[k]; }, getAttribute(k) { return this.attributes[k] ?? null; }, focus() {}, closest: () => null, querySelector: () => null, querySelectorAll: () => [], ...x });
/** A question that is answered with its first button, which is the one that does what was asked for. */
function question() {
  const on = {}; return element({ open: false, querySelector: () => element(), addEventListener(k, f) { (on[k] ||= []).push(f); }, dispatchEvent(e) { for (const f of on[e.type] || []) f(e); }, remove() {}, close() { this.open = false; }, showModal() { this.open = true; const b = { dataset: { i: '0' } }; queueMicrotask(() => on.click.forEach((f) => f({ target: { closest: () => b } }))); } });
}
function canvas() {
  const on = {}; return element({ addEventListener(k, f) { (on[k] ||= []).push(f); }, getBoundingClientRect: () => ({ left: 0, top: 0, width: 1000, height: 700 }), setPointerCapture() {}, send(type, [x, y]) { for (const f of on[type] || []) f({ type, clientX: x, clientY: y, button: 0, pointerId: 1, pointerType: 'mouse', preventDefault() {} }); } });
}
const settled = () => new Promise((r) => setImmediate(r)), SENSORS = ['binary_sensor.one', 'binary_sensor.two', 'binary_sensor.three'];
const round = (x, n = 1) => Math.round(x * 10 ** n) / 10 ** n, byId = (l) => new Map((l || []).map((x) => [x.id, x]));

/** The drawing tool with an example home in it. sabotage(tool): breaks something on purpose. */
export class Tool {
  constructor(name, sabotage) {
    const plan = planForm(JSON.parse(FILES[name])), rooms = plan.room, said = this.said = [], areas = this.areas = {}, box = this.box = {}, page = this.page = canvas();
    // Every room but the last two has an area with its name, one is chosen by hand, and two areas have no room.
    rooms.forEach((r, i) => { if (i < rooms.length - 2 && !Object.values(areas).some((a) => a.name === r.nameLabel)) areas['a_' + r.id] = { area_id: 'a_' + r.id, name: r.nameLabel }; });
    for (const n of ['Library', 'Workshop', 'Own choice']) areas['a_' + n[0]] = { area_id: 'a_' + n[0], name: n };
    rooms.at(-1).area_id = 'a_O'; plan.openings.filter((o) => !o.ent && !o.passage).slice(0, 2).forEach((o, i) => { o.ent = SENSORS[i]; });
    const rt = this.rt = Object.assign(Object.create(designer), krMethods, openingMethods, rvMethods, {
      k: { _hass: { areas, states: {}, config: {} }, _data: { drawn: true, room: [], roomGroups: [], regions: {} }, _message() {}, _error: (w, e) => { throw e; }, shadowRoot: { nodeType: 11, activeElement: null, querySelector: () => null, append() {}, appendChild(d) { said.push(d.innerHTML.replace(/<style>.*?<\/style>/s, '').replace(/<[^>]*>/g, ' ')); } } },
      plan, hist: [], forward: [], cameWith: {}, folds: {}, departure: new Set(), storey: 0, want: true, view: null, activeTab: 'draw', tools: 'choose', kr: 'k1', krMode: null, mark: [0, 0], fieldBack: [], fieldAgain: [], cv: page,
      dlg: { open: true, contains: () => true, dispatchEvent() {}, querySelector: (s) => box[s] || null, querySelectorAll: () => [] } });
    for (const f of ['draw', 'drawSide', 'drawDraw', 'drawUl', 'updTools', 'updStorey', 'updHouse', 'updNorth', 'drawRoom', 'roomListUpd', 'collisionAway', 'keepDraft', 'toSelected', 'r3Upd']) rt[f] = () => {};
    const line = { classList: { toggle() {} }, set textContent(t) { if (t) said.push(String(t)); }, get textContent() { return ''; } }; rt.statusEl = line; rt.modeEl = line;
    rt.saved = JSON.stringify(rt.drawingPart(plan)); rt.base = rt.cannon(plan); rt.listenCanvas(); rt.tallySuggestion(); sabotage?.(rt);
  }
  stop() { clearTimeout(this.rt.stm); clearTimeout(this.rt.modeT); clearTimeout(this.rt.draftT); }
  /** The drawing as text: what Undo handles, and beside it what else a drawing has. */
  text() { const p = this.rt.plan, part = this.rt.drawingPart(p), rest = Object.fromEntries(Object.entries(p).filter(([k, v]) => !(k in part) && v != null)); return JSON.stringify([part, rest]); }
  finger(tool, ...at) { const rt = this.rt; rt.chain = rt.roomP = null; rt.tools = tool; rt.selected = null; rt.adapt(); const P = at.map((p) => rt.toSk(p)); this.page.send('pointerdown', P[0]); for (const p of P.slice(1)) this.page.send('pointermove', p); this.page.send('pointerup', P.at(-1)); rt.chain = rt.roomP = null; rt.tools = 'choose'; }
  field(dataset, value, id = '') { const t = element({ dataset, id, value: String(value), checked: value === true, tagName: 'INPUT' }); return this.rt.others({ target: t }); }
  press(rt, fields = {}, more = {}) { const b = element({ dataset: { rt, ...more } }); b.closest = (s) => (s === 'button' ? b : null); for (const [k, v] of Object.entries(fields)) this.box[k] = element({ value: String(v) }); const done = this.rt.click({ target: b }); return Promise.resolve(done).finally(() => { for (const k in fields) delete this.box[k]; }); }
  select(type, x) { this.rt.selected = { type, id: x.id }; }
}

/* ---------- the changes ---------- */
const NAMES = ['Library', 'Workshop', 'Hall', 'Kitchen', 'Bedroom', 'Den', 'Pantry', 'Bathroom', ''];
const pick = (l, r) => l[Math.floor(r * l.length)], along = (w, s) => [w.a[0] + (w.b[0] - w.a[0]) * s, w.a[1] + (w.b[1] - w.a[1]) * s], at = (p) => `${round(p[0], 2)}; ${round(p[1], 2)}`;
/** A point in or just outside the house: a corner that is there, or any place. */
function place(rt, a, b, c) {
  const P = [...rt.vg().flatMap((w) => [w.a, w.b]), ...rt.rm().flatMap((r) => r.p)]; if (P.length && c < 0.45) return pick(P, a);
  const X = P.map((p) => p[0]), Z = P.map((p) => p[1]), [x0, x1, z0, z1] = P.length ? [Math.min(...X) - 2, Math.max(...X) + 2, Math.min(...Z) - 2, Math.max(...Z) + 2] : [0, 10, 0, 8]; return [round(x0 + (x1 - x0) * a), round(z0 + (z1 - z0) * b)];
}
const wall = (f) => (T, r) => { const w = pick(T.rt.vg(), r[0]); return w && f(T, w, r); }, room = (f) => (T, r) => { const q = pick(T.rt.rm(), r[0]); return q && f(T, q, r); }, opening = (f) => (T, r) => { const o = pick(T.rt.op(), r[0]); return o && f(T, o, r); };
/** name: [how often, what it does]. The answer is what was done, in words, with the ids that were asked to go away: [text, ids]. Nothing: there was nothing to do it with. */
export const CHANGES = {
  'draw a wall': [8, (T, r) => { const a = place(T.rt, r[0], r[1], r[2]), b = place(T.rt, r[3], r[4], r[5]); T.finger('wall', a, b); return `a wall is dragged from ${at(a)} to ${at(b)}`; }],
  'draw a room': [4, (T, r) => { const a = place(T.rt, r[0], r[1], r[2]), b = place(T.rt, r[3], r[4], r[5]); T.finger('room', a, b); return `a room is dragged from ${at(a)} to ${at(b)}`; }],
  'add a rectangle': [2, async (T, r) => { const w = 1 + round(r[0] * 5), d = 1 + round(r[1] * 5); T.rt.mark = place(T.rt, r[2], r[3], r[4]); await T.press('rekt', { '#rtrb': w, '#rtrd': d }); return `a room of ${w} × ${d} m is added at ${at(T.rt.mark)}`; }],
  'add a door': [6, wall((T, w, r) => { const p = along(w, r[1]), t = r[2] < 0.5 ? 'door' : 'windowPane'; T.finger(t, p); return `a ${t} is tapped on ${w.id} at ${at(p)}`; })],
  'drag a door': [6, opening((T, o, r) => { const w = T.rt.plan.wallList.find((q) => q.id === o.wall), L = T.rt.lengthM(w), a = along(w, o.pos / L), b = along(w, r[1]); T.finger('choose', a, along(w, (o.pos / L + r[1]) / 2), b); return `${o.id} is dragged along ${w.id} from ${at(a)} to ${at(b)}`; })],
  'drag a wall': [10, wall((T, w, r) => { const s = [0.5, 0.25, 0.75, 0.4][Math.floor(r[2] * 4)], a = along(w, s), l = T.rt.slideFrom(w.id)?.line, d = (r[1] - 0.5) * 6; if (!l) return ''; const b = [a[0] + l.n[0] * d, a[1] + l.n[1] * d]; T.finger('choose', a, along({ a, b }, 0.5), b); return `${w.id} is dragged ${round(d)} m sideways from ${at(a)}`; })],
  'drag a corner': [6, wall((T, w, r) => { const a = r[1] < 0.5 ? w.a : w.b, to = r[2] < 0.3 ? place(T.rt, r[3], r[4], 0) : r[2] < 0.5 ? along(r[1] < 0.5 ? w : { a: w.b, b: w.a }, 0.6 + r[3] * 0.38).map((v) => round(v, 2)) : [round(a[0] + (r[3] - 0.5) * 4), round(a[1] + (r[4] - 0.5) * 4)]; T.finger('choose', a.slice(), along({ a, b: to }, 0.5), to); return `the corner ${at(a)} is dragged to ${at(to)}`; })],
  'move a wall a step': [2, wall(async (T, w, r) => { T.select('wall', w); await T.press('slide', {}, { d: r[1] < 0.5 ? '1' : '-1' }); return `${w.id} is moved 10 cm`; })],
  'write a length': [5, wall((T, w, r) => { const L = r[2] < 0.15 ? 0.1 : round(0.3 + r[1] * 8); T.select('wall', w); T.field({ vv: 'lengthM' }, L); return `${w.id} is written ${L} m long`; })],
  'write an angle': [2, wall((T, w, r) => { const g = Math.floor(r[1] * 24) * 15; T.select('wall', w); T.field({ vv: 'angle' }, g); return `${w.id} is turned to ${g}°`; })],
  'write a thickness': [1, wall((T, w, r) => { const t = 5 + Math.floor(r[1] * 40); T.select('wall', w); T.field({ vv: 't' }, t); return `${w.id} is written ${t} cm thick`; })],
  'write a size inside': [4, room((T, q, r) => { const what = r[1] < 0.5 ? 'width' : 'depth', v = round(1 + r[2] * 6); T.rt.insideFar = r[3] < 0.5 ? 'near' : 'far'; T.select('room', q); T.field({ rv: what }, v, 'rtib'); return `the ${what} inside ${q.id} is written ${v} m`; })],
  'write the corners': [2, room((T, q, r) => { const k = r[1] < 0.15 ? 0.05 : 0.5 + r[2], [x, z] = q.p[0], p = q.p.map((c) => [round(x + (c[0] - x) * k, 2), round(z + (c[1] - z) * k, 2)]); T.select('room', q); T.field({ rv: 'corner' }, p.map((c) => c.join('; ')).join('\n')); return `the corners of ${q.id} are written ${round(k, 2)} times as far apart`; })],
  'change a door': [7, opening((T, o, r) => { const [f, v] = pick([['width', round(0.4 + r[2] * 3)], ['height', round(0.5 + r[2] * 3)], ['sill', round(r[2] * 2)], ['pos', round(r[2] * 9)], ['start', round(r[2] * 4)], ['end', round(r[2] * 4)], ['type', pick(['door', 'windowPane', 'garageDoor', 'slidingDoor', 'glazing', 'free'], r[2])], ['out', r[2] < 0.5 ? 1 : -1], ['passage', pick(['', 'wall', 'ceiling'], r[2])]], r[1]); T.select('opening', o); T.field({ ov: f }, v); return `${f} of ${o.id} is changed to ${v}`; })],
  'choose a sensor': [2, opening((T, o, r) => { const e = pick(['', ...SENSORS], r[1]); T.select('opening', o); T.sensor = o.id; T.field({ ov: 'ent' }, e); return `the sensor of ${o.id} is ${e || 'taken away'}`; })],
  'remove a wall': [4, wall(async (T, w) => { T.select('wall', w); const doors = T.rt.plan.openings.filter((o) => o.wall === w.id).length; await T.press('tabort'); return [`${w.id} is removed, with ${doors} doors and windows`, [w.id]]; })],
  'remove a room': [2, room(async (T, q) => { T.select('room', q); await T.press('tabort'); return [`${q.id} is removed`, [q.id]]; })],
  'remove a door': [2, opening(async (T, o) => { T.select('opening', o); await T.press('tabort'); return [`${o.id} is removed`, [o.id]]; })],
  'name a room': [6, room((T, q, r) => { const n = r[1] < 0.4 ? pick(T.rt.plan.room, r[2]).nameLabel : pick(NAMES, r[2]); T.select('room', q); T.field({ rv: 'nameLabel' }, n); return `${q.id} is called ${JSON.stringify(n)}`; })],
  'choose an area': [4, room((T, q, r) => { const a = pick(['', ...Object.keys(T.areas)], r[1]); T.select('room', q); T.field({ rv: 'area' }, a); return `${q.id} is linked to ${a || 'no area'}`; })],
  'make a balcony': [2, room((T, q, r) => { T.select('room', q); T.field({ rv: 'type' }, r[1] < 0.6 ? 'balcony' : ''); return `${q.id} is ${r[1] < 0.6 ? 'a balcony' : 'a room'}`; })],
  'walls round a room': [1, room(async (T, q) => { T.select('room', q); await T.press('roomwalls'); return `${q.id} gets walls all round`; })],
  'make the suggested rooms': [4, (T, r) => { const l = T.rt.suggestion || []; if (!l.length) return ''; const n = r[0] < 0.5 ? 1 : l.length; T.rt.suggestionRoom(l.slice(0, n)); return `${n} of the suggested rooms are made`; }],
  'split a room': [4, (T, r) => { const l = T.rt.sharing || [], i = Math.floor(r[0] * l.length); if (!l.length) return ''; const id = l[i].r.id; T.rt.shareRoom(i); return `${id} is split`; }],
  'go to a floor': [5, (T, r) => { const n = T.rt.plan.storeys || 1, i = Math.floor(r[0] * n); if (n < 2 || i === T.rt.storey) return ''; T.rt.swapStorey(i); return `floor ${i} is shown`; }],
  'add a floor': [1, (T, r) => { T.rt.newStorey(r[0] < 0.6); return `a floor is added${r[0] < 0.6 ? ' as a copy' : ''}`; }],
  'remove the top floor': [1, async (T) => { const P = T.rt.plan, top = (P.storeys || 1) - 1; if (!top) return ''; const own = (l) => l.filter((x) => x.storey === top && !x.body).map((x) => x.id), w = own(P.wallList); const gone = [...w, ...own(P.room), ...P.openings.filter((o) => w.includes(o.wall)).map((o) => o.id)]; await T.rt.takeAwayStorey(); return ['the top floor is removed', gone]; }],
  'change the ceiling': [2, (T, r) => { const h = round(2 + r[0] * 2); T.field({ hus: 'ceilHeight' }, h); return `the ceiling is ${h} m`; }],
  'house or apartment': [1, (T, r) => { const v = r[0] < 0.5 ? 'apartment' : 'villa'; T.field({ hus: 'building' }, v); return `the home is ${v === 'villa' ? 'a house' : 'an apartment'}`; }],
  'turn north': [1, (T, r) => { const g = Math.floor(r[0] * 24) * 15; T.field({ hus: 'north' }, g); return `north is ${g}°`; }],
  'add a building': [2, (T, r) => { const p = place(T.rt, r[0], r[1], r[2]), type = pick(['garage', 'shed', 'carport', 'extension'], r[3]); T.rt.krNew = { type }; T.rt.krPutAt(p); T.rt.krNew = null; return `a ${type} is put at ${at(p)}`; }],
  'split the building': [2, (T, r) => { const k = pick(T.rt.plan.bodyList, r[0]); if (!T.rt.krL(k)) return ''; T.rt.kr = k.id; T.rt.krShare(k); T.split = true; return `the building ${k.id} is split`; }],
  'remove a building': [1, async (T, r) => { const P = T.rt.plan, k = pick(P.bodyList.slice(1), r[0]); if (!k) return ''; const own = (x) => x.body === k.id, w = P.wallList.filter(own).map((x) => x.id), gone = [k.id, ...w, ...P.room.filter(own).map((x) => x.id), ...P.openings.filter((o) => w.includes(o.wall)).map((o) => o.id)]; await T.rt.krTakeAway(k); return [`the building ${k.id} is removed`, gone]; }],
  // Never by itself in the random runs (0), so that their steps stay the same: plan-edit-drawn.test.mjs mixes it with the others.
  'a change from an assistant': [0, (T, r) => {
    const { rt } = T, P = rt.plan, h = homeOf(P), w = pick(h.walls, r[1]), q = pick(h.rooms, r[1]), o = pick(h.openings, r[1]), way = pick(['right', 'left', 'up', 'down'], r[2]), by = round(0.05 + r[3] * 1.2, 2), what = pick(['width', 'depth'], r[4]), now = q?.inside[what]?.m, out = [];
    const all = [w && { do: 'move_wall', wall: w.id, by, towards: way }, now && { do: 'size_room', room: q.id, [what]: round(now + by - 0.6, 2), moves: pick(what === 'width' ? ['left', 'right'] : ['up', 'down'], r[5]) }, w && { do: 'add_opening', wall: w.id, type: pick(['door', 'window', 'passage'], r[4]), pos: round(w.length * r[5], 2) }, o && { do: 'change_opening', opening: o.id, by, towards: way }, o && { do: 'remove_opening', opening: o.id },
      q && { do: 'name_room', room: q.id, name: pick(NAMES.filter(Boolean), r[3]) }, q && { do: 'area_of_room', room: q.id, area: pick([null, ...Object.keys(T.areas)], r[4]) }, { do: 'ceiling_height', height: round(2 + r[3] * 1.5) }, w && { do: 'split_wall', wall: w.id, at: round(w.length * r[5], 2) }].filter(Boolean), first = Math.floor(r[0] * all.length);
    const changes = [all[first], ...(r[2] < 0.4 && all.length > 1 ? [all[(first + 1 + Math.floor(r[5] * (all.length - 1))) % all.length]] : [])], was = T.text(), x = lookAt(P, JSON.stringify({ drawing: stamp(seen(P)), changes }), { areas: T.areas, ...filMethods.namesFor.call(rt) }, () => '');
    if (T.text() !== was) throw new Error('the drawing changed before anybody said yes: ' + JSON.stringify(changes)); if (!x.edit.ok) return ''; T.edits = (T.edits || 0) + 1; for (const c of changes) if (c.do === 'remove_opening') out.push(c.opening);
    T.split = changes.some((c) => c.do === 'split_wall'); filMethods.useEdit.call(rt, x); return [JSON.stringify(changes), out];
  }],
};
export const CHANGE_NAMES = Object.keys(CHANGES), OFTEN = Object.entries(CHANGES).flatMap(([n, [often]]) => Array(often).fill(n));
/** n steps that belong to a seed. */
export function steps(seed, n) { const next = numbers(seed); return Array.from({ length: n }, () => [OFTEN[Math.floor(next() * OFTEN.length)], ...Array.from({ length: 6 }, () => round(next(), 3) % 1)]); }

/* ---------- the promises ---------- */
const LISTS = [['wallList', 'wall'], ['room', 'room'], ['openings', 'opening'], ['bodyList', 'building']];
/** What the promises are about, before and after a change. */
function look(T) {
  const { rt } = T, P = rt.plan, linked = linkedPlan(P, T.areas), walls = byId(P.wallList);
  return { ids: new Map(LISTS.flatMap(([k, what]) => (P[k] || []).map((x) => [what + ' ' + x.id, x.nameLabel || x.id]))), many: LISTS.reduce((n, [k]) => n + (P[k] || []).length, 0), areas: new Map(linked.room.map((r) => [r.id, r.area_id || ''])), names: new Map(P.room.map((r) => [r.id, r.nameLabel])),
    doors: new Map(P.openings.map((o) => { const w = walls.get(o.wall), r = w && rt.openingRoom(o, w); return [o.id, { wall: o.wall, ent: o.ent || '', room: r ? r.id : '' }]; })) };
}
const doorsSaid = (text) => { let n = 0; for (const m of text.matchAll(/(\d+) doors and windows no longer fit|(A) door or window no longer fits|with (\d+) doors and windows|with its (door) or window|removed: [^.]*doors and windows: (\d+)/g)) n += Number(m[1] || m[3] || m[5] || 1); return n; };
/** What a change broke: [[promise, sentence], …]. */
function broken(T, was, now, gone) {
  const { rt } = T, P = rt.plan, walls = byId(P.wallList), text = T.said.join(' '), asked = new Set(gone), all = [], no = (promise, sentence) => all.push([promise, sentence]);
  // door
  for (const o of P.openings) {
    const w = walls.get(o.wall); if (!w) { no('door', `${o.id} is in the wall ${o.wall}, which is not there`); continue; }
    const L = rt.lengthM(w), out = Math.max(o.width / 2 - o.pos, o.pos + o.width / 2 - L); if (!(out <= 0.006)) no('door', `${o.id} reaches ${Math.round(out * 100)} cm out of ${w.id}: it is ${o.width} m wide, ${o.pos} m from the start of a wall of ${round(L, 2)} m`);
    const b = was.doors.get(o.id); if (b && b.wall !== o.wall && !T.split) no('door', `${o.id} went from ${b.wall} to ${o.wall}`);
  }
  // id
  if (now.ids.size !== now.many) no('id', 'two things have the same id');
  const lost = [...was.ids.keys()].filter((k) => !now.ids.has(k) && !asked.has(k.split(' ').slice(1).join(' '))), away = lost.filter((k) => k.startsWith('opening ')), there = away.some((k) => walls.has(was.doors.get(k.slice(8)).wall)), other = lost.filter((k) => !k.startsWith('opening '));
  if (away.length && doorsSaid(text) < away.length) no('id', `${away.join(', ')} went away${there ? ' though the wall is there' : ''}, and what was said is ${JSON.stringify(text)}`);
  if (other.length && !/removed|goes away|went away/i.test(text)) no('id', `${other.join(', ')} went away, and what was said is ${JSON.stringify(text)}`);
  const saved = planForm(JSON.parse(JSON.stringify(planToStorage(normPlan(JSON.parse(JSON.stringify(P))))))), kept = new Set(LISTS.flatMap(([k, what]) => (saved[k] || []).map((x) => what + ' ' + x.id))), unsaved = [...now.ids.keys()].filter((k) => !kept.has(k));
  if (unsaved.length) no('id', `${unsaved.join(', ')} is in the drawing but goes away when it is saved`);
  // link
  const many = Number((text.match(/area with the same name: (\d+)/) || [])[1] || 0), moved = [...now.areas].filter(([id, a]) => (was.areas.has(id) ? was.areas.get(id) !== a : a)), area = (a) => T.areas[a]?.name || a;
  for (const [id, a] of moved) { const said = a ? text.includes(area(a)) && (text.includes(now.names.get(id) || 'The room') || (!now.names.get(id) && text.includes('the room without a name'))) : /has no area|already linked/.test(text) || text.includes(`the room ${now.names.get(id)} no longer linked to an area`); if (!said && many < moved.length) no('link', `${id} (${now.names.get(id)}) had the area ${area(was.areas.get(id)) || 'none'} and has ${area(a) || 'none'}, and what was said is ${JSON.stringify(text)}`); }
  for (const [id, d] of now.doors) {
    const b = was.doors.get(id); if (!b) continue; if (b.ent !== d.ent && T.sensor !== id && !(b.ent && text.includes('no longer linked to ' + b.ent))) no('link', `${id} had the sensor ${b.ent || 'none'} and has ${d.ent || 'none'}`);
    if (d.ent && b.room !== d.room && d.room && b.room && now.names.has(b.room) && was.names.has(d.room) && !text.includes(now.names.get(d.room) || 'another room')) no('link', `the sensor of ${id} was in ${b.room} and is in ${d.room}, and what was said is ${JSON.stringify(text)}`);
  }
  return all;
}
/** Plays steps in an example home. allow(fault, list): a fault that is known already.
 *  Answers with { changes, kinds, done, fault }: kinds are the changes that changed something, fault is the first promise that did not hold, { promise, text, at }. */
export async function play(name, list, { sabotage, allow = () => false } = {}) {
  const had = globalThis.document; globalThis.document = { createElement: question, activeElement: null, body: null, addEventListener() {}, removeEventListener() {} };
  const T = new Tool(name, sabotage), { rt } = T, done = [], undos = [], kinds = {}; let changes = 0, fault = null, was = look(T), before = T.text();
  try {
    for (const [i, [what, ...r]] of list.entries()) {
      T.said.length = 0; T.sensor = null; T.split = false; const depth = rt.hist.length, h0 = rt.hist.at(-1); let answer; const wrong = (promise, text) => ({ promise, text, at: i, step: what });
      try { answer = await CHANGES[what][1](T, r); await settled(); } catch (e) { done.push(what); fault = wrong('error', e.stack); break; }
      const [text, gone = []] = Array.isArray(answer) ? answer : [answer]; done.push(text || `(${what}: there is nothing to do it with)`);
      const after = T.text(), now = look(T); if (after === before) { for (let n = rt.hist.length - depth; n > 0; n--) undos.push(before); was = now; continue; } changes++;
      fault = broken(T, was, now, gone).map((f) => wrong(...f)).find((f) => !allow(f, list)); if (fault) break; kinds[what] = true;
      if (rt.hist.length === depth && (depth < 100 || rt.hist.at(-1) === h0)) { fault = wrong('undo', 'the drawing changed and there is nothing to undo'); if (!allow(fault, list)) break; fault = null; before = after; was = now; continue; }
      const back = Math.max(1, rt.hist.length - depth), storey = rt.storey; for (let n = 0; n < back; n++) rt.undo(); await settled();
      if (T.text() !== before) { fault = wrong('undo', 'Undo gave another drawing: ' + differs(before, T.text())); if (!allow(fault, list)) break; fault = null; }
      for (let n = 0; n < back; n++) rt.doAbout(); await settled();
      if (T.text() !== after) { fault = wrong('undo', 'Redo gave another drawing: ' + differs(after, T.text())); if (!allow(fault, list)) break; fault = null; }
      rt.storey = Math.min(storey, (rt.plan.storeys || 1) - 1); rt.tallySuggestion(); for (let n = 0; n < back; n++) undos.push(n ? null : before); before = T.text(); was = look(T);
    }
    // All the way back, a step at a time.
    if (!fault) for (const want of undos.reverse()) { if (!rt.hist.length) break; rt.undo(); if (want != null && T.text() !== want) { fault = { promise: 'undo', text: 'Undo all the way back gave another drawing: ' + differs(want, T.text()), at: list.length - 1, step: 'all the way back' }; if (!allow(fault, list)) break; fault = null; } }
  } finally { T.stop(); if (had === undefined) delete globalThis.document; else globalThis.document = had; }
  return { changes, kinds: Object.keys(kinds), done, fault };
}
function differs(a, b) { const A = JSON.parse(a), B = JSON.parse(b); for (const i of [0, 1]) for (const k of new Set([...Object.keys(A[i]), ...Object.keys(B[i])])) { const x = JSON.stringify(A[i][k]), y = JSON.stringify(B[i][k]); if (x !== y) { let n = 0; while (x && y && x[n] === y[n]) n++; return `${k}, …${String(x).slice(Math.max(0, n - 60), n + 60)}… became …${String(y).slice(Math.max(0, n - 60), n + 60)}…`; } } return ''; }

/** The few steps that are needed for the same promise to be broken: steps are taken out, many at a time and then one by one, as long as it still breaks. */
export async function shorten(name, list, promise, opt) {
  const breaks = async (l) => { const { fault } = await play(name, l, opt); return fault?.promise === promise ? l.slice(0, fault.at + 1) : null; };
  let now = (await breaks(list)) || list;
  for (let size = Math.ceil(now.length / 2); ;) {
    let less = false; for (let i = 0; i < now.length; i += size) { const l = now.length > size && (await breaks([...now.slice(0, i), ...now.slice(i + size)])); if (l) { now = l; less = true; i -= size; } }
    if (size === 1 && !less) return now; if (!less || size > now.length) size = Math.max(1, Math.floor(size / 2));
  }
}
/** The fault, for whoever reads the test: what was promised, the steps in words, and the line that plays them again. */
export async function report(name, list, promise, opt) {
  const l = await shorten(name, list, promise, opt), { done, fault } = await play(name, l, opt);
  return { steps: l, fault, text: `${PROMISES[promise] || 'the tool broke'}: not in ${name} after ${l.length === 1 ? 'one step' : l.length + ' steps'}\n${done.map((t, i) => `  ${i + 1}. ${t}`).join('\n')}\n  Then: ${fault.text}\n  Again: play(${JSON.stringify(name)}, ${JSON.stringify(l)})` };
}
