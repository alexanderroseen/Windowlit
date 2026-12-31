/* A proposal: a drawing of its own beside the house, such as another kitchen. It is drawn in, closed and gone on with another day, and the home is not changed until somebody says "Make this the house".
   Kept in the home under PROPOSALS_KEY: { id: { name, at, rev, code, plan, things, lamps, was } }.
     plan           the whole drawing, in the form of sg_planritning, with its place in 3D (origin). It has the areas and the sensors that were chosen in it
     things, lamps  only what is another one than in the home: { id: the thing } and { entity: the place }, 0 for one that is taken away. The rest is as it is in the home, also when it is moved there later
     was            the house that the proposal was made from: { plan, things, lamps }, the last two only for what the proposal has changed. So it can be told what has been changed in the house since
   Not in a proposal, and as it is in the home whatever is chosen: photos and colours painted in 3D, the picture that is traced, plants, cameras, symbols, and what stands in the yard. notIn() says so.
   cardOf() is the card that the drawing tool has while a proposal is open: what the tool saves goes to the proposal, and anything else is refused. So no way through the tool can change the home or a lamp.
   Only counts and saves. The page is in house-proposals-view.js, and what is seen in the drawing tool in drawer-proposal.js. */
import { bytesOf } from "../datasource.js";
import { codeOf } from "./drawing-code.js";
import { LENGTH, takenBack } from "./drawing-names.js";
import { homePoint, shiftOf } from "./house-place.js";
import { PLAN_KEY, normPlan } from "./planbuild.js";
import { planForm, planToStorage } from "./planbuild-format.js";
import { conflict } from "./ha-storage.js";
import { say } from "./lang.js";

export const PROPOSALS_KEY = "sg_house_proposals", MOST = 12;
/** Bytes for all of them together. Windowlit in Home Assistant refuses a value above 512 kB (const.py). */
export const ROOF = 400000;
export const THINGS = "sg_foremal", LAMPS = "sg_lampor_pos";
const isMap = (v) => !!v && typeof v === "object" && !Array.isArray(v), clone = (v) => JSON.parse(JSON.stringify(v)), same = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b), NEVER = /^(__proto__|constructor|prototype)$/;
const r4 = (v) => Math.round(v * 1e4) / 1e4 + 0, tidy = (s) => String(s ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, LENGTH), map = (v) => (isMap(v) ? v : {});
const planOk = (p) => isMap(p) && [p.walls, p.vaggar, p.wallList].some(Array.isArray), ownOk = (v) => v === undefined || (isMap(v) && Object.entries(v).every(([id, x]) => !NEVER.test(id) && (x === 0 || (!!x && typeof x === "object"))));

/** One that can be used. */
export const valid = (x) => isMap(x) && typeof x.name === "string" && !!x.name.trim() && x.name.length <= LENGTH && Number.isFinite(x.at) && planOk(x.plan) && isMap(x.was) && planOk(x.was.plan) && [x.things, x.lamps, x.was.things, x.was.lamps].every(ownOk);
/** What was read, the one that was saved last first: [{ id, … }]. */
export const listOf = (v) => Object.entries(map(v)).filter(([, x]) => valid(x)).map(([id, x]) => ({ ...x, things: x.things || {}, lamps: x.lamps || {}, id })).sort((a, b) => (b.rev || b.at) - (a.rev || a.at));
export const room = (value) => ({ bytes: Object.keys(map(value)).length ? bytesOf(value) : 0, of: ROOF, n: listOf(value).length, most: MOST });

/** What is kept of a drawing. Its place in 3D is always written: what is furnished stands in the metres of the scene. */
export function packed(plan) {
  const { items, yard, regions, underlay, brought, ...own } = planForm(clone(plan)), { linkEdits, left, home, cuts, ...rest } = own.kept || {};
  return clone((({ full, ...out }) => out)(planToStorage({ ...own, use: false, underlay: [], origin: shiftOf(own).map(r4), kept: { ...rest, full: 1 } })));   // full: always with the names of now, as in drawing-names.js
}
/** Everything in the home with what a proposal has changed put on it. */
export function layer(home, own) { const out = { ...home }; for (const [id, x] of Object.entries(own || {})) if (x) out[id] = x; else delete out[id]; return out; }
/** The other way: what is another one in now than in the home. */
export function changesOf(home, now) { const out = {}; for (const id of new Set([...Object.keys(home), ...Object.keys(now)])) if (!same(home[id], now[id])) out[id] = now[id] ?? 0; return out; }

// ---------- the home, as it is saved ----------
/** { plan, things, lamps }: the drawing, everything that is furnished, and the places of the lamps. first: the drawing of a ready-made house that nobody has saved a drawing for yet. */
export async function homeOf(source, first = null) {
  const [p, f, l] = await Promise.all([PLAN_KEY, THINGS, LAMPS].map((k) => source.readOut(k))); let plan = planForm(p); if (first && !plan.wallList.length) plan = planForm(clone(first));
  return { plan, things: { ...plan.items, ...map(f) }, lamps: { ...map(l) } };
}
/** What stands in the home when its floors have the heights of another drawing: a cabinet goes with its floor and a lamp with its ceiling. G: ground-follow.js. */
export function atHeights(home, plan, G, types) {
  const go = G.shifter(home.plan, plan); if (!go) return { things: home.things, lamps: home.lamps }; const lamps = clone(home.lamps); G.FOLLOWS[LAMPS](lamps, go);
  return { things: { ...home.things, ...G.shiftItems(home.things, go, types) }, lamps };
}
const only = (home, own) => Object.fromEntries(Object.keys(own || {}).map((id) => [id, home[id] ?? 0]));

// ---------- making, saving and removing ----------
/** A new one, or why not: { value, id } or { why: "empty" | "name" | "nothing" | "many" | "full" }. from: { plan, things, lamps } of what is drawn, home: homeOf(), was: that of the proposal it is a copy of. */
export function make(value, name, from, home, { was = null, now = Date.now() } = {}) {
  const n = tidy(name), all = listOf(value), code = codeOf(from.plan); if (!code) return { why: "nothing" }; if (!n) return { why: "empty" }; if (all.some((x) => x.name.toLowerCase() === n.toLowerCase())) return { why: "name" }; if (all.length >= MOST) return { why: "many" };
  let id = "p" + now.toString(36); while (id in map(value)) id += "x"; const things = clone(from.things || {}), lamps = clone(from.lamps || {});
  const out = { ...map(value), [id]: { name: n, at: now, rev: now, code, plan: packed(from.plan), things, lamps, was: { plan: was?.plan || packed(home.plan), things: { ...only(home.things, things), ...map(was?.things) }, lamps: { ...only(home.lamps, lamps), ...map(was?.lamps) } } } };
  return bytesOf(out) > ROOF ? { why: "full" } : { value: out, id };
}
/** What is drawn in one of them. rev: the one it was drawn from. { value, rev } or { why: "gone" | "other" | "nothing" | "full" }. anyway: over what another screen has saved. */
export function put(value, id, rev, from, home, { anyway = false, now = Date.now() } = {}) {
  const x = map(value)[id]; if (!valid(x)) return { why: "gone" }; if (!anyway && (x.rev || x.at) !== rev) return { why: "other" }; const code = codeOf(from.plan); if (!code) return { why: "nothing" };
  const things = clone(from.things || {}), lamps = clone(from.lamps || {}), next = Math.max(now, (x.rev || x.at) + 1), keep = (was, home, own) => Object.fromEntries(Object.keys(own).map((k) => [k, was?.[k] ?? home[k] ?? 0]));   // how a thing was when it was first changed here
  const out = { ...value, [id]: { ...x, rev: next, code, plan: packed(from.plan), things, lamps, was: { plan: x.was.plan, things: keep(x.was.things, home.things, things), lamps: keep(x.was.lamps, home.lamps, lamps) } } };
  return bytesOf(out) > ROOF ? { why: "full" } : { value: out, rev: next };
}
export function without(value, id) { const { [id]: _, ...rest } = map(value); return rest; }
export const read = async (source) => map(await source.readOut(PROPOSALS_KEY));
const get = async (source, key) => (source.readVersion ? source.readVersion(key) : { value: await source.readOut(key) });
/** Reads, changes and saves. act: (value) => { value } or { why }. No restore point is made: one holds a whole copy, and would push out those of the furniture. */
export async function change(source, act) {
  for (let n = 0; ; n++) {
    const { value, version } = await get(source, PROPOSALS_KEY), r = act(map(value)); if (!r.value) return { ...r, now: map(value) };
    try { await source.writeTo(PROPOSALS_KEY, r.value, version); return { ...r, now: r.value }; } catch (e) { if (!conflict(e) || n > 5) throw e; await new Promise((ok) => setTimeout(ok, 40 * 2 ** n * Math.random())); }
  }
}

// ---------- the card while a proposal is open ----------
const NO = () => { throw new Error("A proposal never changes the home."); }, READS = /(^|\/)(read|las|options|val|list|list_files|fil_lista|get_\w+|resolve_media)$/;
const quiet = new WeakMap();
/** Home Assistant, to look at only: no lamp, no door and no file. */
function lookOnly(h) {
  if (!h || typeof h !== "object") return h; if (!quiet.has(h)) quiet.set(h, Object.create(h, { callService: { value: NO }, callApi: { value: NO }, fetchWithAuth: { value: NO }, callWS: { value: (m) => (READS.test(m?.type || "") ? h.callWS(m) : NO()) } })); return quiet.get(h);
}
/** k: the real card. view: { base(): { things, lamps } as they stand in the home, now(): the same in the proposal, set(what, all) }. */
export function cardOf(k, view) {
  const at = { [THINGS]: "things", [LAMPS]: "lamps" }, own = {
    _fmStorage: () => view.now().things, _lampPos: () => view.now().lamps, _data: () => k._data && Object.create(k._data, { planItems: { value: {} }, drawn: { value: true }, exampleHouse: { value: false } }), _hass: () => lookOnly(k._hass), _hassLive: () => lookOnly(k._hassLive), hass: () => lookOnly(k.hass),
    _source: () => async () => { const s = await k._source(); return s && Object.create(s, { writeTo: { value: async () => NO() }, canWriteTo: { value: () => false } }); }, _writeTo: () => async () => NO(), _buildAbout: () => async () => {},
    _others: () => async (key, act) => { if (!at[key]) NO(); const v = clone(view.now()[at[key]]), r = act(v), out = r && typeof r === "object" && "write" in r ? r.write : v; if (out) view.set(at[key], out); return out || v; } };
  return new Proxy(k, { get(t, p) { if (Object.hasOwn(own, p)) return own[p](); const v = Reflect.get(t, p, t); return typeof v === "function" ? v.bind(t) : v; }, set(t, p, v) { if (!Object.hasOwn(own, p) && p !== "_plan") t[p] = v; return true; } });   // what the tool puts on the card about the house that is shown is not about the proposal
}

// ---------- what is different ----------
/** The house now against the one the proposal was made from: { was, now, things: [{ id, what: "things" | "lamps", was, now }] }, the first two to be given to difference(). */
export function since(home, entry) {
  const other = (what) => Object.keys(entry[what] || {}).filter((id) => !same(entry.was[what]?.[id] || 0, home[what][id] || 0)).map((id) => ({ id, what, was: entry.was[what]?.[id] || null, now: home[what][id] || null }));
  return { was: planForm(clone(entry.was.plan)), now: planForm(packed(home.plan)), things: [...other("things"), ...other("lamps")] };
}
/** What a proposal does not have. Said where one is made, and before it is chosen. */
export const notIn = () => [say("Photos, and colours that were painted in 3D, stay as they are in the home."), say("The picture you trace, the plants, the cameras, the symbols for devices and what stands in the yard are not in a proposal either.")];

// ---------- making it the house ----------
const LINKS = [["room", ["area_id", "noArea", "areaByName"]], ["openings", ["ent"]], ["lines", ["ent"]], ["tree", ["ent", "lamps"]]];
/** The drawing of the house when a proposal has become it: { plan, gone } as takenBack() in drawing-names.js. A link that was changed in the proposal is that of the proposal, all others are as they are now. */
export function chosen(now, entry) {
  const S = planForm(clone(entry.plan)), W = planForm(clone(entry.was.plan)), { plan, gone } = takenBack(now, S), by = (l, id) => id != null && (l || []).find((x) => x.id === id);
  for (const [k, fields] of LINKS) {
    const mine = new Set(); plan[k] = plan[k].map((x) => { const s = by(S[k], x.id), w = by(W[k], x.id); if (!s || !w || fields.every((f) => same(s[f], w[f]))) return x; const y = { ...x }; for (const f of fields) if (s[f] === undefined) delete y[f]; else y[f] = s[f]; mine.add(y); return y; });
    const f = fields[0], taken = new Set([...mine].map((x) => x[f]).filter(Boolean)); if (taken.size) plan[k] = plan[k].map((x) => (mine.has(x) || !taken.has(x[f]) ? x : k === "room" ? { ...x, area_id: "" } : (({ [f]: _, ...y }) => y)(x)));   // an area and a sensor have one place
    gone[k] = gone[k].filter((x) => !taken.has(x[f]));
  }
  // It stands where it stood in the proposal, so that what is furnished is beside its walls. As hold() in house-place.js.
  const at = shiftOf(S).map(r4), here = shiftOf(now), near = (a, b, by) => a.every((v, i) => Math.abs(v - b[i]) < by), map = !!now.origin && (!now.kept?.home || now.kept.home.map === true); if (near(at, now.origin || [NaN, NaN], 1e-4)) return { plan, gone };
  const { home: _, ...kept } = plan.kept || {}, point = map ? homePoint(now).map((v, i) => v - here[i] + at[i]) : homePoint(now), put = (origin, home) => { if (origin) plan.origin = origin; else delete plan.origin; const all = { ...kept, ...(home && { home }) }; plan.kept = Object.keys(all).length ? all : null; };
  if (!map && near(shiftOf({ ...plan, origin: undefined }), at, 1e-4)) put(null, null); else put(at, map && near(point, [0, 0], 1e-4) ? null : { x: r4(point[0]), z: r4(point[1]), ...(map && { map: true }) });
  return { plan, gone };
}
/** What the question was about: the house as it was seen. */
export const stamp = (home) => JSON.stringify([packed(home.plan), home.things, home.lamps]);
/** The one place where a proposal changes the home. The drawing first, then what goes with other heights, and last the furniture and the lamps of the proposal. Goes something wrong, everything is put back.
    { parts: [{ key, before, after }] } for takeBack(), or { why: "house" } when the house is not the one that was seen. k: the real card. o: { seen: stamp(), first, D: datasource.js, G: ground-follow.js, types, display } */
export async function makeHouse(k, source, entry, { seen, first = null, D, G, types, display }) {
  const Z = await import("./planbuild-ground.js"), { frame } = await import("./drawer-stays.js"), collect = [], keys = [PLAN_KEY, ...Object.keys(G.FOLLOWS), "sg_zigbee_pos"], all = async () => Promise.all(keys.map(async (key) => clone((await source.readOut(key)) ?? null)));
  const home = await homeOf(source, first); if (seen && stamp(home) !== seen) return { why: "house" };
  const before = await all(), others = (key, act, form) => D.readAndWrite(source, key, act, form, { collect, display }); let was = null, now = null, inside = new Set(), lost = "";
  try {
    await others(PLAN_KEY, (v) => {
      if (first && !v.wallList.length) v = clone(first); if (!same(packed(v), packed(home.plan))) throw Object.assign(new Error("The house was changed on another screen just now. Look at it again."), { why: "house" });
      was = clone(v); const next = chosen(v, entry).plan, items = { ...v.items }, go = G.shifter(was, { ...was, ...next }); inside = new Set(Object.keys(entry.things).filter((id) => id in items));
      if (go) Object.assign(items, G.shiftItems(items, go, types)); for (const id of inside) if (entry.things[id]) items[id] = clone(entry.things[id]); else delete items[id];
      now = normPlan({ ...next, use: v.use, ...(v.items && { items }) }); return { write: now };
    }, planForm);
    const go = { _data: k._data, _error: (w, e) => k._error?.(w, e), _others: others }; lost = await G.followStores(go, was, now, types);
    const lay = (own, skip) => (v) => { let n = 0; for (const [id, x] of Object.entries(own)) { if (skip(id, v) || same(v[id] || 0, x)) continue; if (x) v[id] = clone(x); else delete v[id]; n++; } return n ? null : { write: null }; };
    if (Object.keys(entry.things).length) await others(THINGS, lay(entry.things, (id, v) => inside.has(id) && !(id in v)));
    if (Object.keys(entry.lamps).length) await others(LAMPS, lay(entry.lamps, () => false));
    const from = frame(Z.frameIPlan, was), to = frame(Z.frameIPlan, now); await others("sg_zigbee_pos", (v) => (Z.zbRecalc(v, from, to) ? null : { write: null }));
  } catch (e) {
    const left = []; for (const [i, key] of keys.entries()) try { const { value, version } = await get(source, key); if (!same(value ?? null, before[i])) await source.writeTo(key, before[i], version); } catch (x) { left.push(key); }
    if (e.why === "house") return { why: "house" }; throw left.length ? Object.assign(new Error(e.message, { cause: e }), { partly: left }) : e;
  }
  const after = await all(), parts = keys.map((key, i) => ({ key, before: before[i], after: after[i] })).filter((p) => !same(p.before, p.after)); if (collect.length) await D.saveCollected(source, collect, { display, reason: say("proposal {a}", { a: entry.name }) });
  return { parts, lost, name: entry.name, at: Date.now() };
}
/** Undo: every part as it was, the same text. { other: [keys] } and nothing is changed when something of it has been changed since. */
export async function takeBack(source, parts) {
  const now = await Promise.all(parts.map((p) => get(source, p.key))), other = parts.filter((p, i) => !same(now[i].value ?? null, p.after)).map((p) => p.key); if (other.length) return { other };
  const done = []; try { for (const [i, p] of parts.entries()) { await source.writeTo(p.key, p.before, now[i].version); done.push(p); } } catch (e) {
    const left = []; for (const p of done) try { await source.writeTo(p.key, p.after, (await get(source, p.key)).version); } catch (x) { left.push(p.key); } throw left.length ? Object.assign(new Error(e.message, { cause: e }), { partly: left }) : e;
  }
  return { ok: true };
}
