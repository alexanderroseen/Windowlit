/* What belongs to a ceiling or to the outer roof: where the surface is, how a thing lies on it, and that it is put away with the roof.
   The surface is read from the roof the card draws (d.groups.roof, built in fn/planbuild-roof.js), so it is right for every shape of roof and for a ready-made model.
   A carport, a patio roof or a shed from the catalogue has a roof too ("carries": "roof" in its row): things lie on it in the same way, but it is not put away. */

import { t as say } from "./lang.js";
import { esc } from "./text.js";
import { TYPES, validItems } from "./kit.js";
const { PI, abs, atan2, cos, hypot, max, min, round, sin, tan } = Math, DEG = PI / 180;
/* The parts of a roof that carry something: not the gables, the ceilings under it, the chimneys or the windows. */
const COVER = /^(tak|roof|dormer|altantak_tak|veranda_tak)/, NOT_COVER = /^tak_(gavel_|inne_|fasad)|^tak_platt_.*_kant$/, NOT_MADE_OF = /^(wall|roofGlass)$/;
const FLAT = 0.005;   // a roof that falls less than half a centimetre per metre is flat

const everyRoof = new WeakMap(), houseRoof = new WeakMap();
/* Every triangle of the roofs that is not upright, in metres: its corners, its normal upwards, and the name of the part. house = only what the house has itself. */
function triangles(d, house) {
  const kept = house ? houseRoof : everyRoof; if (kept.has(d)) return kept.get(d);
  const out = [], roof = new Set((d.groups && d.groups.roof) || []);
  for (const o of d.object || []) {
    if (house || !o.carries) { if (!roof.has(o.n) || !COVER.test(o.n) || NOT_COVER.test(o.n)) continue; }
    for (const { m, p, i } of o.d || []) {
      if (NOT_MADE_OF.test(m)) continue;
      for (let k = 0; k + 2 < i.length; k += 3) {
        const [a, b, c] = [0, 1, 2].map((j) => [0, 1, 2].map((q) => p[i[k + j] * 3 + q] / 100)), u = b.map((v, q) => v - a[q]), w = c.map((v, q) => v - a[q]);
        const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = hypot(...n); if (l < 1e-6 || abs(n[1]) / l < 0.2) continue;
        out.push({ a, b, c, n: n.map((v) => v / l * (n[1] < 0 ? -1 : 1)), area: abs(n[1]) / 2, name: o.n });
      }
    }
  }
  kept.set(d, out); return out;
}
const across = ([x1, , z1], [x2, , z2], x, z) => (x2 - x1) * (z - z1) - (z2 - z1) * (x - x1);
const covers = ({ a, b, c }, x, z) => { const s = [across(a, b, x, z), across(b, c, x, z), across(c, a, x, z)]; return s.every((v) => v > -1e-6) || s.every((v) => v < 1e-6); };
const level = ({ a, n }, x, z) => a[1] - (n[0] * (x - a[0]) + n[2] * (z - a[2])) / n[1];

/** The top of the roof straight above or below a point: { y, fall, turn, name }, or null. fall = how much it falls per metre, turn = the way down, as aimDir, name = the part of the model. */
export function roofAt(d, x, z, house) {
  let best = null, y = -Infinity;
  for (const t of triangles(d, house)) if (covers(t, x, z)) { const h = level(t, x, z); if (h > y + 1e-6) { y = h; best = t; } }
  if (!best) return null;
  const fall = hypot(best.n[0], best.n[2]) / best.n[1];
  return fall < FLAT ? { y, fall: 0, turn: null, name: best.name } : { y, fall, turn: atan2(best.n[0], best.n[2]) / DEG, name: best.name };
}
/** Where a ray meets the roof first: { x, y, z }, or null. ray: { origin, direction }. */
export function roofRay(d, { origin: o, direction: r }) {
  let near = Infinity;
  for (const t of triangles(d)) {
    const down = t.n[0] * r.x + t.n[1] * r.y + t.n[2] * r.z; if (abs(down) < 1e-9) continue;
    const s = (t.n[0] * (t.a[0] - o.x) + t.n[1] * (t.a[1] - o.y) + t.n[2] * (t.a[2] - o.z)) / down;
    if (s > 0 && s < near && covers(t, o.x + r.x * s, o.z + r.z * s)) near = s;
  }
  return near < Infinity ? { x: o.x + r.x * near, y: o.y + r.y * near, z: o.z + r.z * near } : null;
}
/** The middle of the side of a roof that is nearest to a point, or null: where a new thing starts. need = how many square metres it takes: a side with room for it comes first. */
export function roofStart(d, x, z, need = 0) {
  const sides = new Map();
  for (const t of triangles(d)) {
    const [mx, mz] = [0, 2].map((k) => (t.a[k] + t.b[k] + t.c[k]) / 3), top = roofAt(d, mx, mz); if (!top || abs(top.y - level(t, mx, mz)) > 0.01) continue;
    const key = `${t.name} ${t.n.map((v) => v.toFixed(2))}`, s = sides.get(key) || { x: 0, z: 0, area: 0 }; s.x += mx * t.area; s.z += mz * t.area; s.area += t.area; sides.set(key, s);
  }
  const middle = [...sides.values()].filter((s) => s.area > 0.5).map((s) => ({ x: s.x / s.area, z: s.z / s.area, small: s.area < need })).filter((s) => roofAt(d, s.x, s.z));
  const [first] = middle.sort((p, q) => p.small - q.small || hypot(p.x - x, p.z - z) - hypot(q.x - x, q.z - z)); return first ? { x: first.x, z: first.z } : null;
}

/* The drawings that lie on the slope have it in their size: the low side is the front, and depth and height give the angle. For an angle a:
   high = the height that gives it at the depth d, foot = how far in from the front the underside starts. Metres. The others stand upright, also on a slope. */
const LEANS = {
  solarRoofPanels: { high: (d, a) => (d - 0.1 * sin(a)) * tan(a) + 0.1 * cos(a), foot: (a) => 0.1 * sin(a) },
  roofLadder: { high: (d, a) => d * tan(a) + 0.05, foot: () => 0 },
  roofHatch: { high: (d, a) => { const r = d * tan(a); return r >= 0.91 / 3 ? r + 0.13 : r >= 0.14 ? r / 0.7 : 0.13 + r / 2; }, foot: () => 0 },
};
function angleOf({ high }, d, h) { let lo = 0, hi = 1.5; for (let k = 0; k < 40; k++) { const a = (lo + hi) / 2; if (high(d, a) < h) lo = a; else hi = a; } return lo; }
/* The same thing at another angle: it is as long along the slope as before. m in centimetres. */
function leanTo(l, m, from, to) {
  const long = (m[1] / 100 - l.foot(from)) / cos(from), d = abs(from - to) < 1e-6 ? m[1] : max(1, round((long * cos(to) + l.foot(to)) * 100));
  return [m[0], d, max(1, round(l.high(d / 100, to) * 100))];
}
const onRoof = (t) => !!t && t.mount === "roof";
/** Hangs from the ceiling in the drawing itself, whatever y it has. */
export const fromCeiling = (t) => !!t && t.modeKey === "roof" && t.upDrawn === undefined;
/* The drawing starts at 0, and y lifts it to the ceiling: what stood on the floor before stays there. */
const lifted = (t) => !!t && t.modeKey === "roof" && t.upDrawn === 0;

/* How a thing lies on the roof r at its x and z: y, and for what leans also the way it faces. m is already leaned. */
function lie(type, { m, aimDir = 0 }, r) {
  const l = LEANS[type], a = Math.atan(r.fall);
  if (l) return { y: r.y - (m[1] / 200 - l.foot(a)) * r.fall, aimDir: r.fall ? ((round(r.turn * 10) / 10) % 360 + 360) % 360 : aimDir };
  const v = (aimDir - (r.turn || 0)) * DEG;   // upright: its lowest corner is on the roof, and the rest goes into it
  return { y: r.y - (abs(sin(v)) * m[0] + abs(cos(v)) * m[1]) / 200 * r.fall, aimDir };
}
const mm = (v) => round(v * 1000) / 1000, cm = (v) => round(v * 100) / 100;
/* Does it lie on the roof r as it should: at its height, and what leans also at the angle of the roof and facing the way down? */
function rests(type, f, r) {
  if (!r || abs(lie(type, f, r).y - f.y) > 0.04) return false; const l = LEANS[type]; if (!l) return true;
  const v = r.fall ? abs((((f.aimDir || 0) - r.turn) % 360 + 540) % 360 - 180) : 0; return v < 3 && abs(angleOf(l, f.m[1] / 100, f.m[2] / 100) - Math.atan(r.fall)) < 3 * DEG;
}
const placeOf = (f) => JSON.stringify([f.x, f.z, f.y, f.aimDir, f.m]);
/* Is a part of it outside the side of the roof that its middle is on? */
function reachesOut(d, u, r) {
  const v = (u.aimDir || 0) * DEG, low = lie(u.type, u, r).y, w = (r.turn || 0) * DEG;
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].some(([i, j]) => {
    const p = i * (u.m[0] / 200 - 0.02), q = j * (u.m[1] / 200 - 0.02), dx = p * cos(v) + q * sin(v), dz = -p * sin(v) + q * cos(v), e = roofAt(d, u.x + dx, u.z + dz);
    if (!e) return true; return LEANS[u.type] ? abs(e.y - (r.y - (dx * sin(w) + dz * cos(w)) * r.fall)) > 0.02 : e.y < low - 0.02;
  });
}

/** The names in the model that are on a roof of the house: they are put away with it. What stands on the ground or lies on a carport stays. */
export function onRoofs(d) {
  const out = [];
  for (const o of d.object || []) {
    if (!o.roof) continue;
    const a = [Infinity, Infinity, Infinity], b = [-Infinity, -Infinity, -Infinity];
    for (const { p } of o.d) for (let i = 0; i < p.length; i++) { const k = i % 3, v = p[i] / 100; if (v < a[k]) a[k] = v; if (v > b[k]) b[k] = v; }
    const r = roofAt(d, (a[0] + b[0]) / 2, (a[2] + b[2]) / 2, true); if (r && b[1] >= r.y && a[1] >= r.y - hypot(b[0] - a[0], b[2] - a[2]) / 2 * r.fall - 0.3) out.push(o.n);
  }
  return out;
}

/* For fn/furnish-module.js. Only while the item is edited: u.roof = it is on a roof, u.lean = the size it was given and the angle, u.stays = where an older thing stands that has not been moved. */
export const ROOF = {
  /** Is the thing that is edited on the outer roof? Then the roof is shown. */
  onRoof(u = this.draft) { return !!(u && u.type && u.roof); },
  roofType(t) { return onRoof(t); },
  roofRay(ray) { return roofRay(this.k._data, ray); },
  roofFill(u, t) {
    if (onRoof(t)) { u.roof = rests(u.type, u, roofAt(this.k._data, u.x, u.z)); u.lost = this.roofOff(u.type, u); if (u.roof && LEANS[u.type]) { const a = Math.atan(roofAt(this.k._data, u.x, u.z).fall); u.lean = { a, d: u.m[1], ground: a, size: { m: u.m.slice(), a } }; } }
    if ((onRoof(t) && !u.roof) || (lifted(t) && !this.ceilHangs(u, t))) u.stays = [u.x, u.z];
  },
  /* A new thing for the roof starts in the middle of a side of it, unless somebody has chosen the place. True = there is a roof for it. */
  roofFirst(u, t, chosen) {
    delete u.stays; delete u.lost; delete u.lean; delete u.roof; if (!onRoof(t)) return false;
    if (chosen) return !!roofAt(this.k._data, u.x, u.z);
    const s = roofStart(this.k._data, u.x, u.z, u.m[0] * u.m[1] / 1e4 * 0.9); if (s) Object.assign(u, s);
    return !!s;
  },
  /* What is already in a home stays where it is until somebody moves it. */
  roofStays(u) { if (u.stays && u.x === u.stays[0] && u.z === u.stays[1]) return true; delete u.stays; delete u.lost; return false; },
  /* Puts the thing on the roof. False = there is no roof here, so it stands on the ground. */
  roofLand(u, t) {
    if (!onRoof(t)) return false;
    const r = roofAt(this.k._data, cm(u.x), cm(u.z)), l = LEANS[u.type], a = r ? Math.atan(r.fall) : u.lean && u.lean.ground;
    if (l && (r || u.lean)) {
      const own = u.lean ? null : angleOf(l, u.m[1] / 100, u.m[2] / 100);
      const s = !u.lean ? { size: { m: u.m.slice(), a: own }, ground: own } : u.m[1] !== u.lean.d ? { size: { m: u.m.slice(), a: u.lean.a }, ground: u.lean.ground } : u.lean;
      const m = leanTo(l, [u.m[0], s.size.m[1]], s.size.a, a); u.m = m; u.lean = r ? { a, d: m[1], ground: s.ground, size: s.size } : undefined;
    }
    u.roof = !!r; if (!r) return false;
    const at = lie(u.type, u, r); u.y = mm(at.y); u.aimDir = at.aimDir; u.turnedOn = null; return true;
  },
  /* The same for a thing that comes along with another one, or is added with a block: { y, aimDir, m }, or null. */
  roofPlace(type, t, f) {
    if (!onRoof(t)) return null; const u = { type, x: f.x, z: f.z, m: f.m.slice(), aimDir: f.aimDir || 0 };
    return this.roofLand(u, t) ? { y: u.y, aimDir: u.aimDir, m: u.m } : null;
  },
  roofText(u, t) {
    if (!onRoof(t)) return "";
    const r = roofAt(this.k._data, u.x, u.z); if (u.lost) return r ? say(this.k._hass, "It no longer lies on the roof. Move it, and it lands there again.") : say(this.k._hass, "The roof it was on is gone. Move or remove it."); if (!u.roof) return r ? "" : say(this.k._hass, "There is no roof here.") + " ";
    const out = reachesOut(this.k._data, u, r);
    return (r.fall ? say(this.k._hass, "On the roof, which slopes {a}°.", { a: round(Math.atan(r.fall) / DEG) }) : say(this.k._hass, "On a flat roof.")) + (out ? " " + say(this.k._hass, "Part of it reaches outside this side of the roof.") : "");
  },
  /** On a slope the height and the rotation follow the roof. */
  roofLeans(u) { return !!(u.roof && u.lean); },

  /* It lay on a roof and does not any more: the roof has been changed, moved or taken away. What stands on the ground was never on one. */
  roofOff(type, f) { return !rests(type, f, roofAt(this.k._data, f.x, f.z)) && abs(f.y - this.hangBase(f)) > 0.6; },
  roofItems() { return !this.k._data || !this.k._pickGoal ? [] : Object.entries(this.layer()).filter(([, f]) => !f.hidden && f.type && onRoof(TYPES[f.type])); },
  roofReaches(f) { const r = roofAt(this.k._data, f.x, f.z); return rests(f.type, f, r) && reachesOut(this.k._data, f, r); },
  /* A thing may reach outside the roof because somebody wanted it so. One that did not before, and has not been moved, does it because the roof was changed: those are kept in k._roofOut. */
  roofWatch() {
    const k = this.k, old = k._roofSeen; k._roofSeen = new Map(); k._roofOut ||= new Map();
    for (const [id, f] of this.roofItems()) { const place = placeOf(f), out = this.roofReaches(f); if (out && old && old.get(id) === place) k._roofOut.set(id, place); k._roofSeen.set(id, out ? "" : place); }
  },
  /** Everything that does not fit the roof since it was changed: [{ id, f, locked, off, to }]. off = it does not lie on it, to = its place on the roof that is there now, or null. */
  roofLost() {
    const known = this.k._roofOut, out = [];
    for (const [id, f] of this.roofItems()) {
      const off = this.roofOff(f.type, f); if (!off && !(known && known.get(id) === placeOf(f) && this.roofReaches(f))) continue;
      out.push({ id, f, off, locked: !!this.k._isLast("fm", id), to: off ? this.roofPlace(f.type, TYPES[f.type], f) : null });
    }
    return out;
  },
  /** Says it once, when the house has been built again: nothing is moved unless somebody asks for it. */
  roofNews() {
    this.roofWatch(); const L = this.roofLost(), key = L.map((q) => q.id).join(), old = this.k._roofTold || ""; this.k._roofTold = key; if (!L.length || key === old) return "";
    return (L.length === 1 ? say(this.k._hass, "{a} no longer fits the roof.", { a: L[0].f.nameLabel }) : say(this.k._hass, "{n} things no longer fit the roof: {a}.", { n: L.length, a: L.map((q) => q.f.nameLabel).join(", ") })) + " " + say(this.k._hass, "Choose Edit objects to put it right.");
  },
  roofLostHtml(haze) {
    const L = this.roofLost(), h = this.k._hass, d = this.k._data; if (!L.length) return "";
    const why = ({ f, locked, off, to }) => (locked ? say(h, "locked") : !off ? say(h, "part of it reaches outside the roof") : !to ? say(h, "there is no roof under it") : reachesOut(d, { ...f, ...to }, roofAt(d, f.x, f.z)) ? say(h, "part of it will reach outside the roof") : "");
    return `<fieldset><legend>${esc(say(h, "No longer fits the roof ({n})", { n: L.length }))}</legend><p>${esc(say(h, "The roof has been changed since they were placed. Nothing has been moved."))}</p><ul class="fmlista">${L.map((q) => `<li><button type="button" data-fm="others" data-v="${esc(q.id)}">${esc(say(h, "Edit"))}</button> ${esc(q.f.nameLabel)}${why(q) ? ` (${esc(why(q))})` : ""}</li>`).join("")}</ul>
      ${L.some((q) => q.to && !q.locked) ? `<div class="fmk"><button type="button" class="hu" data-fm="roofback"${haze}>${esc(say(h, "Put them on the roof"))}</button></div>` : ""}</fieldset>`;
  },
  async roofPutBack() {
    if (this.busy()) return; const h = this.k._hass, poster = {}, before = {};
    for (const { id, f, locked, to } of this.roofLost()) if (to && !locked) { const entry = { ...f, ...to }; if (validItems(id, entry) === true) { poster[id] = entry; before[id] = JSON.parse(JSON.stringify(f)); } }
    const n = Object.keys(poster).length; if (!n) return;
    this.saveStart(); this.notify("Saving and rebuilding the house …");
    try { await this.write((v) => { for (const id in poster) if (v[id]) v[id] = poster[id]; }); } catch (e) { return this.saverError(e); }
    for (const id in poster) if (this.roofReaches(poster[id])) (this.k._roofOut ||= new Map()).set(id, placeOf(poster[id]));   // still told: it lies right, but not all of it
    const text = say(h, n === 1 ? "Put 1 thing on the roof" : "Put {n} things on the roof", { n }); this.saving = false; this.undoBars(text, before);
    await this.rebuild(`${text}. ${say(h, "Shown on all screens.")}`, true);
  },

  ceilTop(u) { const r = this.k._roomAt(u.x, u.z), d = this.k._data || {}; return r ? r.ceilHeight || d.ceilHeight || 2.5 : 0; },
  ceilLift(u, t) { return lifted(t) ? max(0, this.ceilTop(u) - u.m[2] / 100) : 0; },
  ceilHangs(u, t) { return lifted(t) && this.ceilTop(u) > 0 && abs(u.y - this.hangBase(u) - this.ceilLift(u, t)) < 0.05; },
};
