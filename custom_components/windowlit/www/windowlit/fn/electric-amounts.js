// What an electrician or a shop asks for, room by room: how many sockets, switches and network outlets are drawn, and how many metres of LED strip. The only place that counts it; plan-sheet-view.js shows it and prints it, and electric-symbols.js draws it on the plan.
// It is counted from what is furnished in the home. It is a list of what is drawn: it never says where a cable goes or what is allowed. Metres; only the watts of the strip are kept, on this screen.
import { dimensionsOf, inFeet, lengthText } from "./dimensions.js";
import { floorsOf } from "./plan-sheet.js";
import { tableSheets } from "./room-amounts.js";
import { kindOf, onLevel } from "./room-use.js";
import { cornersOf } from "./outer-doors.js";
import { within } from "./ground-height.js";
import { cornerWorld } from "./lamp-bend.js";
import { isSocket, placesIn } from "./sockets.js";
import { TYPES } from "./kit.js";
import { number } from "../overview.js";
import { say } from "./lang.js";

const SORT = { networkSocket: "network", rockerSwitch: "switch", wallDimmer: "dimmer", powerStrip: "powerStrip" }, ORDER = ["socket", "network", "switch", "dimmer", "powerStrip", "strip"];
const STEP = 0.05, SLIVER = 0.1, TURN = 10, FOOT = 0.3048;   // metres: between two places where a strip is asked for its room, and less of it than this in another room belongs to the first; degrees: a smaller turn is no corner
/** What a power supply has to spare over what the strips take. Suppliers say 20 to 30 %: tme.eu, "how to calculate the required power of an led power supply". */
export const SPARE = 0.2;
const apart = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** The room that a place in the home is in, or null outdoors. What sits just under a ceiling is in the room below it. */
function roomOf(d, [x, y, z]) {
  const at = (d.room || []).filter((r) => r.box && within(x, z, cornersOf(r)));
  for (const up of [0.3, 0, -0.3]) { const r = at.find((q) => onLevel(d, q, y + up)); if (r) return r; }
  return null;
}
/** The corners of a line: where it turns, and where a closed one meets itself. [[x, y, z]] */
export function turns(P) {
  const shut = P.length > 3 && apart(P[0], P[P.length - 1]) < 0.01, l = shut ? P.slice(0, -1) : P, n = l.length;
  return l.filter((b, i) => {
    if (!shut && (!i || i === n - 1)) return false; const a = l[(i + n - 1) % n], c = l[(i + 1) % n], u = b.map((v, k) => v - a[k]), w = c.map((v, k) => v - b[k]), L = Math.hypot(...u) * Math.hypot(...w);
    return L > 1e-9 && Math.acos(Math.max(-1, Math.min(1, u.reduce((s, v, k) => s + v * w[k], 0) / L))) > TURN * Math.PI / 180;
  });
}
/** How much of a line lies in each room: Map of the room, or null, to { length, corners }. */
function shares(d, P) {
  const by = new Map(), of = (r) => { if (!by.has(r)) by.set(r, { length: 0, corners: 0 }); return by.get(r); };
  P.slice(1).forEach((b, i) => { const a = P[i], L = apart(a, b), n = Math.max(1, Math.ceil(L / STEP)); for (let k = 0; k < n; k++) of(roomOf(d, a.map((v, e) => v + (b[e] - v) * (k + 0.5) / n))).length += L / n; });
  const main = [...by].sort((a, b) => b[1].length - a[1].length)[0]; if (!main) return by;
  for (const [r, s] of [...by]) if (r !== main[0] && s.length < SLIVER) { main[1].length += s.length; by.delete(r); }
  for (const c of turns(P)) (by.get(roomOf(d, c)) || main[1]).corners++;
  return by;
}
const storeyAt = (d, y) => { const l = (d.room || []).filter((r) => r.box).map((r) => [r.y || 0, r.storey || 0]).sort((a, b) => a[0] - b[0]); return ([...l].reverse().find(([f]) => f <= y + 0.3) || l[0] || [0, 0])[1]; };

/** Everything electrical that is drawn, one by one: { sort, type, places, storey, room, at, aim } for a thing, and { sort: "strip", storey, line, parts: [{ room, length, corners }] } for a strip. k: the card, or { _data, _fmStorage }.
 *  A strip of Home Assistant is one of them when somebody has drawn its shape: without one its length is only that of the model. */
export function electricOf(k) {
  const d = k?._data; if (!d) return []; const all = { ...d.planItems, ...k._fmStorage }, gone = new Set(Object.values(k._fmStorage || {}).map((f) => f?.replaces).filter(Boolean)), out = [];
  const strip = (line) => { const parts = [...shares(d, line)].map(([r, s]) => ({ room: r ? r.id : null, ...s })), first = roomOf(d, line[0]); if (parts.length) out.push({ sort: "strip", storey: first ? first.storey || 0 : storeyAt(d, line[0][1]), line, parts }); };
  for (const [id, f] of Object.entries(all)) {
    const type = f && !f.hidden && !gone.has(id) && kindOf(d, all, f); if (!type || !Number.isFinite(f.x) || !Number.isFinite(f.z)) continue;
    if (type === "lm_list") { if (f.corner || f.m) strip(cornerWorld({ ...f, y: f.y || 0 })); continue; }
    const sort = isSocket(type) ? "socket" : SORT[type]; if (!sort) continue;
    const m = f.m || TYPES[type]?.m || [1, 1, 1], at = [f.x, f.y || 0, f.z], r = roomOf(d, at);
    out.push({ sort, type, places: sort === "socket" ? placesIn(type, m).n : 1, storey: r ? r.storey || 0 : storeyAt(d, at[1]), room: r ? r.id : null, at, aim: f.aimDir || 0, deep: m[1] / 100 });
  }
  for (const [id, L] of k._lampM || []) if (!L.fm && L.form && (L.newL || L).modelRef?.fam === "list" && k._slingGoes?.(id)) for (const line of k._slingNow(id).d) if (line.length > 1) strip(line);
  return out;
}
/** Every room that has something, from the ground up, and what is outdoors last: { id, name, storey, things: [{ type, places, n }], strips, length, corners }. */
export function electricRooms(k, list = electricOf(k)) {
  const d = k?._data, by = new Map(), of = (id) => { if (!by.has(id)) by.set(id, { things: new Map(), strips: 0, length: 0, corners: 0 }); return by.get(id); };
  for (const q of list) {
    if (q.sort === "strip") { for (const p of q.parts) { const r = of(p.room); r.strips++; r.length += p.length; r.corners += p.corners; } continue; }
    const key = `${ORDER.indexOf(q.sort)}|${q.type}|${q.places}`, t = of(q.room).things; if (!t.has(key)) t.set(key, { type: q.type, places: q.places, n: 0 }); t.get(key).n++;
  }
  const made = ({ id, name, storey }) => { const r = by.get(id); return { id, name, storey, ...r, things: [...r.things].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([, t]) => t) }; };
  if (!by.size) return []; const rooms = floorsOf(d).flatMap((storey) => dimensionsOf(d, storey).rooms.map((q) => ({ id: q.id, name: q.name, storey })));
  return [...rooms.filter((r) => by.has(r.id)).map(made), ...(by.has(null) ? [made({ id: null, name: "", storey: null })] : [])];
}

/* ---- the watts of the strip: what somebody has read on it, per metre, or per foot in a home with feet. Nothing is guessed. ---- */
const KEPT = "sg_led_watts", unit = (h) => (inFeet(h) ? FOOT : 1);
/** [least, most] in the unit of the home. */
export const WATTS = (h) => (inFeet(h) ? [0.1, 30] : [0.1, 100]);
/** What was written last, in the unit of the home, or 0. */
export function wattsKept(h) { try { const v = Number(localStorage.getItem(KEPT)); return v > 0 && v <= 100 ? Math.round(v * unit(h) * 100) / 100 : 0; } catch { return 0; } }
export function keepWatts(h, v) { try { if (v > 0) localStorage.setItem(KEPT, String(v / unit(h))); else localStorage.removeItem(KEPT); } catch { /* a screen that keeps nothing still works */ } }
/** The power of so many metres. watts: in the unit of the home. */
export const power = (h, length, watts) => length / unit(h) * watts;
/** The smallest supply that has something to spare, in whole watts: rounded up. */
export const supply = (w) => Math.ceil(w * (1 + SPARE) - 1e-6);
const wattText = (w) => (w < 10 ? `${number(w, 1)} W` : `${number(w, 0)} W`);

/** What the list says, the same on the screen and on paper. o: { watts, floorName(storey) }. */
export function electricTable(h, rooms, o) {
  const row = (t) => ({ name: t.places > 1 ? say("{a}, {n} in one plate", { a: say(TYPES[t.type].nameLabel), n: t.places }) : say(TYPES[t.type].nameLabel), cells: [number(t.n, 0), "", "", ""] });
  const strip = (r, whole) => { const w = o.watts ? power(h, r.length, o.watts) : 0; return { name: say("LED strip"), small: r.corners ? say(r.corners === 1 ? "{n} corner" : "{n} corners", { n: r.corners }) : "", cells: [number(r.strips, 0), lengthText(h, r.length), w ? wattText(w) : "–", w && !whole ? `≥ ${number(supply(w), 0)} W` : "–"] }; };
  const storeys = new Set(rooms.map((r) => r.storey).filter((s) => s != null)), rows = [], sum = new Map(), all = { strips: 0, length: 0, corners: 0 }; let last = null;
  for (const r of rooms) {
    const floor = r.storey != null && storeys.size > 1 && r.storey !== last ? o.floorName(r.storey) : ""; if (r.storey != null) last = r.storey;
    rows.push({ heading: [floor, r.id == null ? say("Outdoors") : r.name].filter(Boolean).join(" · ") });
    for (const t of r.things) { rows.push(row(t)); const key = `${t.type}|${t.places}`; sum.set(key, { ...t, n: (sum.get(key)?.n || 0) + t.n }); }
    if (r.strips) { rows.push(strip(r)); for (const f of ["strips", "length", "corners"]) all[f] += r[f]; }
  }
  const pieces = all.strips > 0, sums = [{ heading: say("All rooms") }, ...[...sum.values()].map(row), ...(pieces ? [strip(all, true)] : [])];
  return { title: say("Sockets and LED strips"), head: [say("Room"), say("Number"), say("Length"), say("Watts"), say("Power supply")], rows, sums, notes: [
    say("Everything that is drawn is counted, also what you have already."),
    ...(pieces ? [say("The length of a strip is measured along the line that is drawn, round every corner."),
      o.watts ? say(inFeet(h) ? "The power is for {a} W per foot, as you have typed. The supply has {b} % to spare and is for all strips in the room together. What the maker of the strip says goes first." : "The power is for {a} W per metre, as you have typed. The supply has {b} % to spare and is for all strips in the room together. What the maker of the strip says goes first.", { a: number(o.watts, Number.isInteger(Math.round(o.watts * 100) / 10) ? 1 : 2), b: SPARE * 100 })
        : say(inFeet(h) ? "Type how many watts the strip takes per foot, and the power is worked out. It is on the packet." : "Type how many watts the strip takes per metre, and the power is worked out. It is on the packet.")] : []),
    say("This is a list of what is drawn. It does not say where cables go or what the rules are: ask an electrician.")] };
}
/** The list on paper: as the table of areas and paint. */
export const electricSheets = (h, rooms, o) => (rooms.length ? tableSheets(h, electricTable(h, rooms, o), o) : []);
export function electricHtml(T, esc) {
  const row = (r) => (r.heading ? `<tr class="psgrupp"><th scope="rowgroup" colspan="5">${esc(r.heading)}</th></tr>` : `<tr><th scope="row">${esc(r.name)}${r.small ? `<small>${esc(r.small)}</small>` : ""}</th>${r.cells.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`);
  return `<table><thead><tr>${T.head.map((t) => `<th scope="col">${esc(t)}</th>`).join("")}</tr></thead><tbody>${T.rows.map(row).join("")}</tbody><tfoot>${T.sums.map(row).join("")}</tfoot></table>${T.notes.map((n) => `<p class="sam">${esc(n)}</p>`).join("")}`;
}
