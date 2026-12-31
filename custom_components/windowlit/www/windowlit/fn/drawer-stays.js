/* The drawing tool keeps the house where it is while it is changed (house-place.js), says what a moved wall left behind (left-behind.js), and saves what was chosen in the list Unlinked (link-edits.js).
   rt = the drawing tool. The counting is in those files; here is what has to do with the tool and with what is saved. */
import { hold as place, shiftOf } from "./house-place.js";
import { note, still, thingsOf } from "./left-behind.js";
import { choose, editsOf, left, setEdits, shown, write } from "./link-edits.js";
import { say } from "./lang.js";
import { cutsOf } from "./wall-record.js";

const read = new WeakMap(), locks = new WeakMap(), seen = new WeakMap();
/** Which walls were cut off from which, for what the home binder says about them. Kept in the drawing until it is saved, so that Undo has it too. */
function cuts(rt, b, P) {
  const last = seen.get(rt); seen.set(rt, { wallList: P.wallList }); const from = last || b; if (!from?.wallList) return; const all = cutsOf(from, P, P.kept?.cuts), old = new Set(b.wallList.map((w) => w.id)), c = Object.fromEntries(Object.entries(all).filter(([, [of]]) => old.has(of) || all[of])), { cuts: _, ...kept } = P.kept || {};
  if (Object.keys(c).length) P.kept = { ...kept, cuts: c }; else if (P.kept?.cuts) P.kept = Object.keys(kept).length ? kept : null;
}
/** The drawing that the things in the home stand in: the saved one. Null for an example home, where nothing is somebody's. */
function base(rt) {
  if (!rt.saved || rt.example?.()) return null; let b = read.get(rt); if (b?.text !== rt.saved) read.set(rt, b = { text: rt.saved, plan: JSON.parse(rt.saved) }); return b.plan;
}
const doneOf = (rt) => editsOf(base(rt));
/** The furniture as it is seen in the tool: with the links that wait for Save. */
export const itemsOf = (rt) => shown({ ...(broughtOf(rt)?.items || rt.k._data?.planItems || rt.plan.items), ...rt.k._fmStorage }, left(editsOf(rt.plan), doneOf(rt)));
export function thingsIn(rt, plan = rt.plan) { const S = (rt.k._hassLive || rt.k._hass)?.states || {}; return thingsOf(plan, { ...(rt.k._data?.planItems || plan.items), ...rt.k._fmStorage }, [rt.k._lampPos, rt.k._entPos], (e) => S[e]?.attributes?.friendly_name || e); }
/** After every change, and after a step back. The same drawing always gets the same answer, so Undo gives exactly the one that was. */
export function hold(rt) {
  const b = base(rt), P = rt.plan, lock = (p) => p?.origin && p.kept?.home && !p.kept.home.map; if (!locks.has(rt)) locks.set(rt, new Set()); const own = locks.get(rt); if (lock(b)) own.add(String(b.origin));
  if (P.origin && !P.kept?.home && own.has(String(P.origin))) delete P.origin;   // the drawing was emptied or changed for another: the place was that of the house that was, and is not from the map
  place(b, P); if (lock(P)) own.add(String(P.origin)); if (b) note(b, P, thingsIn(rt, b)); if (b) cuts(rt, b, P);
}

/** Before the drawing of the tool is put in v, the saved one: what is needed of v. */
export const was = (v) => ({ ...v });
/** The drawing v is saved with the place that keeps the things where they stand. v can be another screen's drawing, so it is counted again. Links wait outside the drawing. */
export function saving(rt, before, v) {
  const E = left(editsOf(rt.plan), doneOf(rt)), own = Object.fromEntries(Object.entries(E).filter(([id]) => !rt.k._fmStorage?.[id] && v.items?.[id])); setEdits(v, {});
  if (Object.keys(own).length) { v.items = { ...v.items }; rt._linksLost = write(v.items, own).lost; } else rt._linksLost = [];
  if (!rt.plan.origin) delete v.origin;   // the one of the drawing that was saved here before
  place(before, v); note(before, v, thingsIn(rt, before)); rt._cuts = v.kept?.cuts; if (v.kept?.cuts) { const { cuts: _, ...kept } = v.kept; v.kept = Object.keys(kept).length ? kept : null; } return v;
}
/** After it: the links to things that are kept beside the drawing. Gives what to say, or "". Before rt.saved is written anew. */
export async function saved(rt, fresh, before) {
  const { k } = rt, P = rt.plan, want = editsOf(P), done = doneOf(rt), beside = Object.fromEntries(Object.entries(left(want, done)).filter(([id]) => k._fmStorage?.[id] || !fresh.items?.[id])), said = [], lost = [...(rt._linksLost || [])];
  if (Object.keys(beside).length) {
    try { k._fmStorage = await k._others("sg_foremal", (v) => { const r = write(v, beside); lost.splice(rt._linksLost?.length || 0, Infinity, ...r.lost); return r.n ? null : { write: null }; }); }
    catch (e) { k._error("the links of the furniture", e); for (const id of Object.keys(beside)) if (done[id]) want[id] = done[id]; else delete want[id]; said.push(say("The drawing is saved, but not the links to devices. Choose them again.")); }
  }
  const items = { ...fresh.items, ...k._fmStorage }; for (const id of lost) delete want[id];
  if (lost.length) said.push(say("Not linked, because it was changed on another screen meanwhile: {a}.", { a: lost.map((id) => items[id]?.nameLabel || id).join(", ") }));
  if (fresh.origin) P.origin = fresh.origin; else delete P.origin; P.kept = fresh.kept || null; if (P.items) P.items = fresh.items; setEdits(P, want);
  const was = new Set(Object.keys(before.kept?.left || {})), n = still(fresh, thingsIn(rt, fresh)).filter((x) => !was.has(x.thing.id)).length;
  if (n) said.push(say(n === 1 ? "One thing stood by a wall that was moved, and is where it was. It is in the list Check the drawing." : "{n} things stood by a wall that was moved, and are where they were. They are in the list Check the drawing.", { n }));
  try { const t = await (await import("./wall-record-view.js")).followSaved(k, fresh, rt._cuts, before); if (t) said.push(t); } catch (e) { k._error("what the home binder says about the walls", e); }   // the binder follows the walls by itself when it is opened
  return said.join(" ");
}
/** The frame that the places in the Zigbee map are shares of, in the metres of the scene. The house stands still there. frame: frameIPlan() in planbuild-ground.js. */
export const frame = (frameOf, plan) => { const by = shiftOf(plan); return frameOf(plan).map((v, i) => v + by[i % 2]); };
/** What the list Unlinked changed: before and next are { id: thing }. */
export function linked(rt, before, next) { let e = editsOf(rt.plan); for (const [id, q] of Object.entries(next)) if (before[id] !== q) e = choose(e, id, before[id], q); setEdits(rt.plan, e); }
/** For a file: the furniture with its links, and what is kept without what only waits for Save. house: the things that belong to the drawing itself. */
export function forFile(rt, kept) {
  const x = { kept }, E = left(editsOf(rt.plan), doneOf(rt)), own = broughtOf(rt), { items, yard } = own ? { ...own, items: inPlace(own, rt.plan) } : rt.plan; setEdits(x, {}); if (x.kept?.cuts) { const { cuts: _, ...more } = x.kept; x.kept = Object.keys(more).length ? more : null; }
  return { kept: x.kept, items: shown(rt.k?._fmStorage, E), house: { ...(some(items) && { items: shown(items, E) }), ...(yard?.length && { yard }) } };
}

// ---- the things that belong to a drawing and not to the home: its furniture (items) and what stands in its yard. The tool does not draw them, so a drawing out of a file has only their name (plan.brought) until it is saved.
const some = (v) => !!v && Object.keys(v).length > 0, LEVELS = ["groundLevel", "storeys", "ceilHeight", "bodyList", "building", "wallList", "room", "origin", "roof", "roofPitch", "ridge"];
export const broughtOf = (rt) => (rt.plan?.brought && rt.things?.[rt.plan.brought]) || null;
/** A drawing out of a file has come in the place of the one in the tool. One from a file that has no such things leaves those of the home. */
export function bring(rt, file) {
  delete rt.plan.brought; if (!some(file.items) && !file.yard?.length) return;
  const id = "b" + (Object.keys(rt.things ||= {}).length + 1); rt.things[id] = { ...(some(file.items) && { items: file.items }), ...(file.yard?.length && { yard: file.yard }), from: JSON.parse(JSON.stringify(Object.fromEntries(LEVELS.filter((k) => file[k] !== undefined).map((k) => [k, file[k]])))) }; rt.plan.brought = id;
}
/** Its furniture stands where it stood in the house of the file, also when the middle of the house is another since. */
function inPlace(own, plan) {
  if (!own.items) return own.items; const a = shiftOf(own.from), b = shiftOf(plan), by = b.map((v, i) => Math.round((v - a[i]) * 1e4) / 1e4); if (!by[0] && !by[1]) return own.items;
  const to = (q) => ({ ...q, ...(Number.isFinite(q.x) && { x: Math.round((q.x + by[0]) * 1e3) / 1e3 }), ...(Number.isFinite(q.z) && { z: Math.round((q.z + by[1]) * 1e3) / 1e3 }) });
  return Object.fromEntries(Object.entries(own.items).map(([id, f]) => [id, { ...to(f), ...(f.second && { second: to(f.second) }) }]));
}
/** Put in v, the drawing that is saved, before saving(). heights: ground-follow.js when a floor or the ground has got another height since, types: the catalogue. */
export function unpack(own, v, now, heights, types) {
  delete v.items; delete v.yard; if (own.yard) v.yard = own.yard; if (!own.items) return;
  const go = heights?.shifter(own.from, { ...own.from, ...now }); v.items = go ? { ...own.items, ...heights.shiftItems(own.items, go, types) } : own.items;
}
/** The same after saving(), when the house has got its place. */
export function settled(own, v) { if (own && v.items) v.items = inPlace({ items: v.items, from: own.from }, v); return v; }
