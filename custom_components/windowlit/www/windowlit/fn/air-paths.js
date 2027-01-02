/* Which way warm air goes between the rooms, out of the model, the thermometers and the sensors on doors and windows: read, never drawn and never saved. Used by fn/air-trails.js.
   Nothing is guessed: a room without a thermometer that answers gives no way, a door that a sensor says is shut gives none, and a door nobody knows about is told as unknown (sure: false). Temperatures and differences are in °C. */
import { THREE } from "../overview.js";
import { doorType } from "./door-type.js";
import { linked } from "./inred-ha.js";
import { workState } from "./item-state.js";
import { obstacle, isObscured } from "./rays.js";
import { ceilingY, inRing, roomAt } from "./room-at.js";
import { isOutdoors, onLevel, useByName, useOfRoom } from "./room-use.js";
import { tempC } from "./system/units.js";
import { cardWeather } from "./weather-state.js";

/** Two good room thermometers can differ by this much beside each other: they are often right within 0.3 to 0.5 °C each. An assumption, not a measurement. */
export const LEAST = 1;
const SILENT_MS = 24 * 3600e3;   // a thermometer that has said the same for a whole day has probably stopped, also when Home Assistant keeps its last value
const REACH = 0.8, HEIGHT = 1.2, STEP = 0.2, NARROW = 0.6, WIDE = 1.4;
const WINDOW = new Set(["windowPane", "free"]), DOORLIKE = /(^|_)(dorr|door|skjutdorr|garageport)/i;
const FROM_FRONT = new Set(["fan", "airHeatPumpIndoorUnit", "portableAirConditioner", "windowAirConditioner"]), STAIRS = new Set(["stairs", "stairPost", "returnStairs"]);

// ---------- the ways, out of the model ----------
const inside = (r, x, z) => (r.poly && r.poly.length > 2 ? inRing(r.poly, x, z) : !!r.box && x > r.box[0] && x < r.box[2] && z > r.box[1] && z < r.box[3]);
const ringOf = (r) => (r.poly && r.poly.length > 2 ? r.poly : r.box ? [[r.box[0], r.box[1]], [r.box[2], r.box[1]], [r.box[2], r.box[3]], [r.box[0], r.box[3]]] : []);
const levelOf = (r) => r.storey || 0;

/** Where a door or a window is and how it is turned, out of its own parts: { at: [x, y, z], n: [x, z] across it, half: half its width }. */
function placeOf(objects) {
  const x = [], z = []; let y0 = Infinity, y1 = -Infinity;
  for (const o of objects) for (const { p = [] } of o.d || []) for (let i = 0; i + 2 < p.length; i += 3) { x.push(p[i] / 100); z.push(p[i + 2] / 100); y0 = Math.min(y0, p[i + 1] / 100); y1 = Math.max(y1, p[i + 1] / 100); }
  if (!x.length) return null;
  const mean = (l) => l.reduce((a, v) => a + v, 0) / l.length, mx = mean(x), mz = mean(z); let xx = 0, zz = 0, xz = 0;
  x.forEach((v, i) => { const a = v - mx, b = z[i] - mz; xx += a * a; zz += b * b; xz += a * b; });
  const turn = 0.5 * Math.atan2(2 * xz, xx - zz), u = [Math.cos(turn), Math.sin(turn)], n = [-u[1], u[0]], span = (d) => { let lo = Infinity, hi = -Infinity; x.forEach((v, i) => { const s = v * d[0] + z[i] * d[1]; lo = Math.min(lo, s); hi = Math.max(hi, s); }); return [lo, hi]; };
  const [a0, a1] = span(u), [b0, b1] = span(n), a = (a0 + a1) / 2, b = (b0 + b1) / 2;
  return { at: [u[0] * a + n[0] * b, (y0 + y1) / 2, u[1] * a + n[1] * b], n, half: (a1 - a0) / 2 };
}

const kept = new WeakMap();
/** Every way air can take between two rooms, or between a room and outdoors: { kind: "door" | "window" | "gap", names, a, b, at, n, half, sure }. b is null outdoors, and n points from a to b. Read once for each model. */
export function waysOf(k) {
  const d = k._data; if (!d || !d.object) return []; const had = kept.get(d); if (had && had.object === d.object) return had.ways;
  const rooms = (d.room || []).filter((r) => ringOf(r).length), indoors = rooms.filter((r) => !isOutdoors(d, r)), byId = new Map(rooms.map((r) => [r.id, r])), parts = new Map(), ways = [];
  for (const o of d.object) { if (!parts.has(o.n)) parts.set(o.n, []); parts.get(o.n).push(o); }
  const at = (x, z, y) => indoors.find((r) => onLevel(d, r, y) && inside(r, x, z)) || null;
  const beside = (p, s) => { for (const m of [0.3, 0.5, 0.8]) { const r = at(p.at[0] + p.n[0] * m * s, p.at[2] + p.n[1] * m * s, p.at[1]); if (r) return r; } return null; };
  const add = (kind, names, known) => {
    const p = placeOf(names.flatMap((n) => parts.get(n) || [])); if (!p) return; const one = beside(p, -1), other = beside(p, 1);
    let [a, b] = known || [one, other]; if (!a) [a, b] = [b, null]; if (!a || a === b) return;
    const back = b ? one === b || other === a : other === a; ways.push({ kind, names, a, b, at: p.at, half: p.half, n: back ? p.n.map((v) => -v) : p.n, sure: false });
  };

  const drawn = d.openingRooms || {}, own = new Map(); for (const [n, o] of Object.entries(drawn)) if (o.type !== "glazing" || byName(d, n)) own.set(o.id, { ...o, names: [...(own.get(o.id)?.names || []), n] });
  for (const o of own.values()) { const [a, b] = o.room.map((id) => byId.get(id)).filter((r) => r && indoors.includes(r)); if (a) add(WINDOW.has(o.type) ? "window" : "door", o.names, [a, b || null]); }
  // a model that is not drawn here says only where its sensors are
  for (const o of [...(d.openings || []), ...Object.values((d.entityList || {}).garageDoor || {}).map((n) => ({ object: [n], door: true }))]) if ((o.object || []).length && !o.object.some((n) => drawn[n])) add(o.door ? "door" : "window", o.object);

  const walls = obstacle(k).filter((o) => !drawn[o.n] && !DOORLIKE.test(o.n)), leaves = d.drawn ? [] : [...parts.keys()].filter((n) => DOORLIKE.test(n)).map((n) => ({ n, p: placeOf(parts.get(n)) })).filter((x) => x.p);
  for (const g of gaps(d, indoors, walls)) {
    const near = (p, more = 0) => Math.hypot(p.at[0] - g.at[0], p.at[2] - g.at[2]) < Math.max(g.half, p.half) + more && onLevel(d, g.a, p.at[1]);
    const inIt = (w) => (w.a === g.a && w.b === g.b) || (w.a === g.b && w.b === g.a) || (Math.abs(w.n[0] * g.n[0] + w.n[1] * g.n[1]) > 0.7 && Math.abs((w.at[0] - g.at[0]) * g.n[0] + (w.at[2] - g.at[2]) * g.n[1]) < 0.5);   // a door in the wall beside a wide opening does not close it
    if (ways.some((w) => w.kind !== "gap" && inIt(w) && near(w, 0.2))) continue;
    const leaf = leaves.filter((x) => near(x.p)); ways.push({ ...g, kind: leaf.length ? "door" : "gap", names: leaf.map((x) => x.n), sure: !leaf.length && (!!d.drawn || g.half * 2 >= WIDE) });   // only a drawing says for certain that a narrow opening has no door
  }
  kept.set(d, { object: d.object, ways }); return ways;
}
const byName = (d, n) => (d.openings || []).some((o) => (o.object || []).includes(n));

/** Where two rooms meet and no wall stands between them, at the height of the chest: a counter does not stop the air. */
function gaps(d, rooms, walls) {
  const out = [], ray = new THREE.Ray();
  rooms.forEach((r, i) => {
    const P = ringOf(r), y = (r.y || 0) + HEIGHT, xs = P.map((p) => p[0]), zs = P.map((p) => p[1]), box = new THREE.Box3(new THREE.Vector3(Math.min(...xs) - 1, y - 0.05, Math.min(...zs) - 1), new THREE.Vector3(Math.max(...xs) + 1, y + 0.05, Math.max(...zs) + 1)), near = walls.filter((o) => o.box.intersectsBox(box));
    for (let j = 0; j < P.length; j++) {
      const [x0, z0] = P[j], [x1, z1] = P[(j + 1) % P.length], L = Math.hypot(x1 - x0, z1 - z0); if (L < NARROW) continue;
      const u = [(x1 - x0) / L, (z1 - z0) / L], mid = [(x0 + x1) / 2, (z0 + z1) / 2]; let n = [-u[1], u[0]]; if (inside(r, mid[0] + n[0] * 0.02, mid[1] + n[1] * 0.02)) n = [-n[0], -n[1]];
      let run = null; const end = (to) => { if (run && to - run.from >= NARROW - 1e-6) { const s = (run.from + to) / 2; out.push({ a: r, b: run.o, at: [x0 + u[0] * s, y, z0 + u[1] * s], n, half: (to - run.from) / 2, far: run.far }); } run = null; };
      const count = Math.floor(L / STEP + 1e-6), step = L / count;
      for (let c = 0; c < count; c++) {
        const s = (c + 0.5) * step, x = x0 + u[0] * s, z = z0 + u[1] * s, o = across(d, rooms, r, i, x, z, n, y);
        const open = o && inside(r, x - n[0] * 0.25, z - n[1] * 0.25) && !isObscured(near, ray.set(new THREE.Vector3(x - n[0] * 0.25, y, z - n[1] * 0.25), new THREE.Vector3(n[0], 0, n[1])), 0.001, o.far + 0.4);
        if (run && (!open || run.o !== o.room)) end(c * step); if (open && !run) run = { o: o.room, from: c * step, far: o.far };
      }
      end(L);
    }
  });
  const best = new Map(); for (const g of out) { const key = g.a.id + "|" + g.b.id; if (!best.has(key) || best.get(key).half < g.half) best.set(key, g); }
  return [...best.values()];
}
function across(d, rooms, r, i, x, z, n, y) {
  for (const far of [0.05, 0.2, 0.35, 0.5]) { const o = rooms.findIndex((q) => q !== r && onLevel(d, q, y) && inside(q, x + n[0] * far, z + n[1] * far)); if (o >= 0) return o > i ? { room: rooms[o], far } : null; }
  return null;
}

/** The stairs, and stairwells that are drawn as one room over another: { a: the lower room, b: the upper, from, to }. */
export function stairsOf(k) {
  const d = k._data, rooms = d.room || [], out = [], P = (x, y, z) => [x, y, z];
  if (!rooms.some((r) => levelOf(r) > 0)) return out;
  for (const f of Object.values({ ...d.planItems, ...k._fmStorage })) {
    if (!f || f.hidden || !STAIRS.has(f.type)) continue;
    const a = roomAt(rooms, f.x, f.z, { y: f.y || 0 }); if (!a) continue;
    // the foot and the top seen from the middle of the stairs, as in planbygge-stairs.js
    const [w, l] = (f.m || [90, 280]).map((v) => v / 200), one = 0.45, turn = ((f.aimDir || 0) * Math.PI) / 180, c = Math.cos(turn), s = Math.sin(turn), to = ([x, z]) => [f.x + x * c + z * s, f.z - x * s + z * c];
    const foot = to(f.type === "stairs" ? [0, l] : [-w + one, l]), top = to(f.type === "stairs" ? [0, -l - 0.15] : f.type === "stairPost" ? [w + 0.15, -l + one] : [w - one, l + 0.15]);
    const up = rooms.filter((r) => levelOf(r) === levelOf(a) + 1), b = up.find((r) => inside(r, ...top)) || up.find((r) => inside(r, f.x, f.z)); if (b) out.push({ a, b, from: P(foot[0], (a.y || 0) + 1, foot[1]), to: P(top[0], (b.y || 0) + 1, top[1]) });
  }
  for (const a of rooms) if (a.box && useOfRoom(k, a) === "stairs") {
    const x = (a.box[0] + a.box[2]) / 2, z = (a.box[1] + a.box[3]) / 2, b = rooms.find((r) => levelOf(r) === levelOf(a) + 1 && useOfRoom(k, r) === "stairs" && inside(r, x, z));
    if (b && !out.some((q) => q.a === a && q.b === b)) out.push({ a, b, from: P(x, (a.y || 0) + 1, z), to: P(x, (b.y || 0) + 1, z) });
  }
  return out;
}

// ---------- what Home Assistant says ----------
/** The temperature of a room in °C, or null when nothing in it answers. */
function thermometers(k, h, now) {
  const d = k._data, sys = d.drawn && k._fn && k._fn.sysLib && k._fn.sysLib.bindings(k, "heat"), ok = sys && new Set(sys.thermometers || []), group = new Map(), read = new Map();   // the same thermometers as in Indoor climate
  for (const g of d.roomGroups || []) for (const id of g.room) group.set(id, g);
  // a sauna that shares its thermometer with the room outside it: what it says holds for the sauna only
  const sauna = (id) => { const r = (d.room || []).find((q) => q.id === id); return !!r && useByName(r.nameLabel || r.id) === "sauna"; }, apart = (r, g) => g.room.length > 1 && !sauna(r.id) && g.room.some(sauna);
  return { same: (a, b) => { const g = group.get(a.id); return !!g && g === group.get(b.id) && !apart(a, g) && !apart(b, g); }, of(r) {
    const g = group.get(r.id), id = g && g.temp; if (!id || (ok && !ok.has(id)) || apart(r, g)) return null; if (read.has(id)) return read.get(id);
    const s = h.states[id], at = Date.parse((s && (s.last_updated || s.last_changed)) || ""), v = s && String(s.state).trim() !== "" && Number.isFinite(Number(s.state)) && !(now - at > SILENT_MS) ? tempC(h, s) : null, c = Number.isFinite(v) ? v : null; read.set(id, c); return c;
  } };
}
/** The temperature outdoors in °C, from the same weather as the rest of the card, or null. */
function outdoors(k, h) { const s = h.states[cardWeather(k, h)], v = s && s.state !== "unavailable" && s.attributes && s.attributes.temperature; const c = v == null || v === "" || v === false ? NaN : tempC(h, s, v); return Number.isFinite(c) ? c : null; }
/** true: open, false: shut, null: nobody knows. */
const stands = (h, ent) => { const s = ent && h.states[ent] && h.states[ent].state; return ["on", "open", "opening", "closing"].includes(s) ? true : s === "off" || s === "closed" ? false : null; };
/** Which sensor each door and window has. */
function sensors(k) {
  const d = k._data, m = new Map(), put = (n, e) => { if (n && !m.has(n) && /^(binary_sensor|cover)\./.test(e || "")) m.set(n, e); };
  for (const o of d.openings || []) for (const n of o.object || []) put(n, o.ent);
  for (const [e, n] of Object.entries((d.entityList || {}).garageDoor || {})) put(n, e);
  for (const [n, e] of Object.entries(d.clickable || {})) put(n, e); for (const [e, n] of Object.entries(k._entConn || {})) put(n, e);
  return m;
}
/** Sensors that are only in a room: such a one belongs to the window or the door when the room has a single one it can be. */
function looseSensors(k, h, ways, placed) {
  const taken = new Set(placed.values()), out = new Map();
  for (const [id, s] of Object.entries(h.states)) {
    const dc = s.state === "on" && id.startsWith("binary_sensor.") && !taken.has(id) && (s.attributes || {}).device_class; if (dc !== "window" && dc !== "door") continue;
    const kind = doorType(k, id, dc) === "outdoor" ? (dc === "window" ? "window" : "door") : "", room = kind && k._entRoom && k._entRoom(id), all = room ? ways.filter((w) => !w.b && w.kind === kind && w.a.id === room && !w.names.some((n) => placed.has(n))) : [];
    if (all.length === 1) out.set(all[0], id);
  }
  return out;
}

const v3 = (p) => new THREE.Vector3(...p), tidy = (v) => Math.round(v * 100) / 100;
/** Where the air goes now. ways: { key, kind, a, b, diff, sure, storey, from, to, ents }, from the warmer a to the cooler b, the greatest difference first; a or b is null outdoors.
    why, when there are none: "model" the model joins no rooms, "thermometers" no two joined rooms both have one that answers, "even" they are about as warm. */
export function airNow(k, h, now = Date.now()) {
  const ways = waysOf(k), T = thermometers(k, h, now), placed = sensors(k), loose = looseSensors(k, h, ways, placed), out = outdoors(k, h), found = new Map(); let joined = 0, known = 0;
  const add = (w) => {
    joined++; const same = w.a && w.b && T.same(w.a, w.b), ta = w.a ? T.of(w.a) : out, tb = w.b ? T.of(w.b) : out; if (same || ta === null || tb === null) return; known++;
    const diff = tidy(Math.abs(ta - tb)), turned = tb > ta; if (diff < LEAST || (turned && w.upOnly)) return;
    const x = { kind: w.kind, a: turned ? w.b : w.a, b: turned ? w.a : w.b, diff, sure: w.sure, storey: Math.max(...[w.a, w.b].filter(Boolean).map(levelOf)), from: v3(turned ? w.to : w.from), to: v3(turned ? w.from : w.to), ents: w.ent ? [w.ent] : [] };
    x.key = [x.a ? x.a.id : "", x.b ? x.b.id : "", w.kind === "stairs" ? "stairs" : ""].join("|"); const had = found.get(x.key);
    if (!had || (x.sure && !had.sure)) found.set(x.key, had && had.sure === x.sure ? had : x); else if (had.sure === x.sure) had.ents.push(...x.ents.filter((e) => !had.ents.includes(e)));   // two doors between the same rooms are one way
  };
  for (const w of ways) {
    const ent = placed.get(w.names.find((n) => placed.has(n))) || loose.get(w), open = ent ? stands(h, ent) : null;
    if (open === false || (open === null && (!w.b || w.kind === "window"))) continue;   // a door out or a window is shut until a sensor says that it is open
    const y = w.kind === "window" ? w.at[1] : (w.a.y || 0) + HEIGHT, end = (s) => [w.at[0] + w.n[0] * REACH * s, y, w.at[2] + w.n[1] * REACH * s]; add({ ...w, ent, sure: open === true || w.sure, from: end(-1), to: end(1) });
  }
  for (const s of stairsOf(k)) add({ ...s, kind: "stairs", sure: true, upOnly: true });
  const list = [...found.values()].sort((p, q) => q.diff - p.diff || q.sure - p.sure || (p.key < q.key ? -1 : 1));
  return { ways: list, fans: fansOf(k, h), why: list.length ? "" : !joined ? "model" : !known ? "thermometers" : "even" };
}

/** The fans, air purifiers and heat pumps that run: { key, ent, room, way: "front" | "up" | "down", sure, storey, from, to }. A purifier takes in air all round and lets it out through the lid, as it is drawn. sure is false when it is on but does not say if it works right now. */
export function fansOf(k, h) {
  const d = k._data, out = [], boxes = k._objBox ? k._objBox() : new Map();
  for (const [id, raw] of Object.entries({ ...d.planItems, ...k._fmStorage })) {
    if (!raw || raw.hidden) continue; const f = linked(raw), way = FROM_FRONT.has(f.type) ? "front" : f.type === "airPurifier" ? "up" : f.type === "ceilingFan" ? "down" : ""; if (!way || !f.ent || (k._isHidden && k._isHidden("ent", f.ent))) continue;
    const s = h.states[f.ent]; if (!s || ![f.x, f.z].every(Number.isFinite) || (way === "front" && !Number.isFinite(f.aimDir))) continue;
    const w = workState(f.type, { ...s, entity_id: f.ent }), sure = !!w.sign && w.sign !== "error"; if (!w.known || w.word === "defrosting" || (!sure && w.word !== "on")) continue;
    const room = roomAt(d.room, f.x, f.z, { y: f.y || 0 }); if (!room || !inside(room, f.x, f.z)) continue;
    const b = boxes.get(id), m = f.m || [30, 30, 60], low = b ? b.min.y : way === "down" ? ceilingY(d, room) - m[2] / 100 : f.y || 0, high = b ? b.max.y : low + m[2] / 100, a = ((f.aimDir || 0) * Math.PI) / 180, dir = [Math.sin(a), Math.cos(a)];
    const up = way === "down" && String((s.attributes || {}).direction).toLowerCase() === "reverse" ? "up" : way, half = m[1] / 200, y = (low + high) / 2;
    const [from, to] = way === "front" ? [[f.x + dir[0] * half, y, f.z + dir[1] * half], [f.x + dir[0] * (half + 1.5), y - (low - (room.y || 0) > 1.5 ? 0.5 : 0), f.z + dir[1] * (half + 1.5)]] : way === "up" ? [[f.x, high, f.z], [f.x, high + 1, f.z]] : up === "up" ? [[f.x, low - 1.1, f.z], [f.x, low - 0.1, f.z]] : [[f.x, low - 0.1, f.z], [f.x, low - 1.1, f.z]];
    out.push({ key: "fan|" + id, kind: "fan", ent: f.ent, room, way: up, sure, storey: levelOf(room), from: v3(from), to: v3(to) });
  }
  return out.sort((p, q) => (p.key < q.key ? -1 : 1));
}
