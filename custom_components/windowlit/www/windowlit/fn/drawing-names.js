/* A drawing kept under a name, such as "Before the renovation": what is kept, what comes along when it is taken back, and how much room there is.
   Kept in the home under NAMES_KEY: { id: { name, at, code, plan } }. plan is a whole drawing in the form of sg_planritning and of Save as file, so there is no other kind of file, and two of them can be compared like any two drawings.
   One that is kept is never written again: the house can be changed, saved, emptied or replaced, and it stays as it was. It goes only when somebody removes it.
   Comes along when it is taken back: the walls, rooms, doors and windows, floors, buildings, roof, plot and what lies on it.
   Stays as it is now: the furniture, the lamps and the devices, the photos on walls, the picture that is traced, the name of the home, and the links. A room or a door that is in both drawings keeps the area or the sensor
   it has now. One that is only in the old drawing brings its own, if that is not in use. Only counts: the page is in drawing-names-view.js. */
import { bytesOf } from "../datasource.js";
import { codeOf } from "./drawing-code.js";
import { inside } from "./planbuild.js";
import { planForm, planToStorage } from "./planbuild-format.js";
import { conflict } from "./ha-storage.js";

export const NAMES_KEY = "sg_drawing_names", MOST = 12, LENGTH = 60;
/** Bytes for all of them together. Windowlit in Home Assistant refuses a value above 512 kB (const.py). */
export const ROOF = 400000;
const DRAWN = { north: 0, roof: "flat", roofPitch: 27, ridge: "auto", ceilHeight: 2.4, groundLevel: null, storeys: 1, bodyList: null, wallList: [], room: [], openings: [], plot: null, mark: [], deck: [], lines: [], tree: [], height: [], beds: [], building: null, shell: null, trim: null, measure: null };
const isMap = (v) => !!v && typeof v === "object" && !Array.isArray(v), clone = (v) => JSON.parse(JSON.stringify(v)), tidy = (s) => String(s ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, LENGTH);

/** One that can be used. */
export const valid = (x) => isMap(x) && typeof x.name === "string" && !!x.name.trim() && Number.isFinite(x.at) && isMap(x.plan) && [x.plan.walls, x.plan.vaggar, x.plan.wallList].some(Array.isArray);
/** What was read, the newest first: [{ id, name, at, code, plan }]. */
export const listOf = (v) => Object.entries(isMap(v) ? v : {}).filter(([, x]) => valid(x)).map(([id, x]) => ({ ...x, id })).sort((a, b) => b.at - a.at);
/** What is kept of a drawing: what is drawn, without the furniture and the traced picture. The name of the home is in it, as in Save as file, but is not brought back. */
export function kept(plan) {
  const { items, yard, origin, regions, ...own } = planForm(clone(plan));   // full: a small drawing is saved with the names of version 1 unless something in it needs the ones of now, and here it always has those
  const { full, ...out } = planToStorage({ ...own, use: false, underlay: [], kept: { full: 1 } }); return clone(out);
}
/** With one more, or why not: { value, id } or { why: "empty" | "name" | "nothing" | "many" | "full" }. value and plan are left alone. */
export function add(value, plan, name, now = Date.now()) {
  const n = tidy(name), all = listOf(value), code = codeOf(plan); if (!code) return { why: "nothing" }; if (!n) return { why: "empty" }; if (all.some((x) => x.name.toLowerCase() === n.toLowerCase())) return { why: "name" }; if (all.length >= MOST) return { why: "many" };
  let id = "d" + now.toString(36); while (isMap(value) && id in value) id += "x"; const out = { ...(isMap(value) ? value : {}), [id]: { name: n, at: now, code, plan: kept(plan) } }; return bytesOf(out) > ROOF ? { why: "full" } : { value: out, id };
}
export function without(value, id) { const { [id]: _, ...rest } = isMap(value) ? value : {}; return rest; }
/** How much room they take: { bytes, of, n, most }. */
export const room = (value) => ({ bytes: Object.keys(isMap(value) ? value : {}).length ? bytesOf(value) : 0, of: ROOF, n: listOf(value).length, most: MOST });
/** One that is the same drawing as this, or null. */
export const sameAs = (value, plan) => { const c = codeOf(plan); return listOf(value).find((x) => x.code === c) || null; };

// ---------- taking one back ----------
const level = (x) => x.storey || 0, middle = (P) => [0, 1].map((k) => P.reduce((s, p) => s + p[k], 0) / P.length);
/** The same room, or the same hole in the same wall, in two drawings. An id that was used again for another room is not. */
const sameRoom = (a, b) => level(a) === level(b) && (inside(middle(a.p), b.p) || inside(middle(b.p), a.p)), sameHole = (a, b) => a.wall === b.wall && !a.passage === !b.passage;
const KINDS = [["room", ["area_id", "noArea", "areaByName"], sameRoom, "area_id"], ["openings", ["ent"], sameHole, "ent"], ["lines", ["ent"], () => true, "ent"], ["tree", ["ent", "lamps"], (a, b) => a.x === b.x && a.z === b.z, "ent"]];
function link(list, now, [, fields, same, main]) {
  const key = (x, i) => x.id ?? "#" + i, N = new Map((now || []).map((x, i) => [key(x, i), x])), pair = (list || []).map((x, i) => { const n = N.get(key(x, i)); return n && same(x, n) ? n : null; });
  const taken = new Set(pair.flatMap((n, i) => (n && n[main] && n[main] !== list[i][main] ? [n[main]] : []))), left = new Set((now || []).filter((x) => x[main])), lost = [];
  const out = (list || []).map((x, i) => { const n = pair[i], y = { ...x }; if (n) { left.delete(n); for (const f of fields) if (n[f] === undefined) delete y[f]; else y[f] = n[f]; } else if (x[main] && taken.has(x[main])) { for (const f of fields) if (main === "area_id" && f === "area_id") y[f] = ""; else delete y[f]; lost.push(x); } return y; });
  const used = new Set(out.map((x) => x[main])); return { out, gone: [...left].filter((x) => !used.has(x[main])), lost };
}
/** x with its fields in the order they have in n: what is the same is then the same text too. */
const like = (x, n) => (Array.isArray(x) ? x.map((v, i) => like(v, !Array.isArray(n) ? null : v?.id != null ? n.find((q) => q?.id === v.id) : n[i])) : isMap(x) && isMap(n) ? Object.fromEntries([...Object.keys(n).filter((k) => k in x), ...Object.keys(x).filter((k) => !(k in n))].map((k) => [k, like(x[k], n[k])])) : x);
/** The drawing as it will be: what is drawn in the kept one, and the rest as it is now. { plan, gone: what has a link now that is in no thing of the old drawing, by its kind: { room, openings, lines, tree } }. Nothing that is given is changed. */
export function takenBack(now, saved) {
  const S = planForm(clone(saved.plan ?? saved)), plan = { ...now }, gone = {}; for (const [k, usual] of Object.entries(DRAWN)) plan[k] = like(S[k] ?? clone(usual), now[k]);
  for (const kind of KINDS) { const r = link(plan[kind[0]], now[kind[0]], kind); plan[kind[0]] = r.out; gone[kind[0]] = r.gone; }
  if (plan.plot && now.plot && now.plot.area_id !== plan.plot.area_id) { plan.plot = { ...plan.plot, area_id: now.plot.area_id }; if (now.plot.area_id === undefined) delete plan.plot.area_id; }
  return { plan, gone };
}
/** The kept drawing and the one of now, to be compared: both as they are when they are saved, and with the links of now, which going back does not change. */
export function pair(now, saved) { const form = (p) => planForm(kept(p)); return [form(takenBack(now, saved).plan), form(now)]; }

// ---------- in the home ----------
/** Everything that is kept, as it is saved. source: the one of the card, so each house has its own. */
export const read = async (source) => { const v = source.readVersion ? await source.readVersion(NAMES_KEY) : { value: await source.readOut(NAMES_KEY) }; return { value: isMap(v.value) ? v.value : {}, version: v.version }; };
/** Reads, changes and saves. act: (value) => { value } or { why }. Written without a restore point: such a point holds a whole copy, and would push out those of the furniture and the lamps. */
export async function change(source, act) {
  for (let n = 0; ; n++) {
    const { value, version } = await read(source), r = act(value); if (!r.value) return { ...r, now: value };
    try { await source.writeTo(NAMES_KEY, r.value, version); return { ...r, now: r.value }; } catch (e) { if (!conflict(e) || n > 5) throw e; await new Promise((ok) => setTimeout(ok, 40 * 2 ** n * Math.random())); }
  }
}
