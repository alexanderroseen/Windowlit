// Measures on the house in 3D, in the theme Sketch (TEMA-SKISS). Lines and numbers lie over the picture, in the size of ordinary text, so they are as easy to read however far away the house is.
// A measure is only there when its line is longer than its number: far away the buildings have theirs, and closer the rooms get theirs, one by one.
// Outdoors the buildings go first, then the decks, then the plot. A plot nobody has measured says "about".
import { THREE } from "../overview.js";
import { esc } from "./text.js";
import { dimensionsOf, lengthText } from "./dimensions.js";
import { within } from "./ground-height.js";
import { say } from "./lang.js";

const FROM_WALL = 0.7, FROM_DECK = 0.4, IN_ROOM = 0.22, GAP = 8, ROOM_LEAST = 120, WALL_HIGH = 3;   // metres from the outer wall or the boundary, metres from a deck, metres inside the wall; pixels a line has to be longer than its number; pixels a line in a room has to be; metres
const SPOTS = [0.5, 0.36, 0.64, 0.22, 0.78, 0.08, 0.92], EDGE = 58, ALONG = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9];   // where on its line a number can stand; pixels for the buttons above and below; where on a line outdoors it is looked whether it is seen
const add = (p, v, t) => [p[0] + v[0] * t, p[1] + v[1] * t];

/** The lines to show, the most important first. eye: where it is seen from, [x, y, z]. rooms: false from outside, where the roof hides what is behind it; or the id of the room somebody is close to: then only that one.
    ways: where the line can lie, the best first. A point is [x, z], or [x, z, y] where the ground slopes. rough: the number says about. */
export function linesFor(D, eye, rooms) {
  const out = [], [ex, ey, ez] = eye, far = (p) => Math.hypot(p[0] - ex, p[1] - ez), mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const inside = (p, own) => D.bodies.some((b) => { if (b === own) return false; const u = p[0] * b.x[0] + p[1] * b.x[1], v = p[0] * b.z[0] + p[1] * b.z[1]; return u > b.box[0] && u < b.box[2] && v > b.box[1] && v < b.box[3]; });
  const behind = ([x, z], y, of = D.bodies) => of.some((b) => {   // the last part of the way from the eye goes through a building, below its roof
    const u = (p, q) => p * b.x[0] + q * b.x[1], v = (p, q) => p * b.z[0] + q * b.z[1], part = seen([u(ex, ez), v(ex, ez)], [u(x, z), v(x, z)], b.box); return !!part && ey + (y - ey) * part[1] < b.y + WALL_HIGH;
  });
  const by = (l) => l.sort((s, t) => s.c - t.c).map((s) => s.l), only = typeof rooms === "string";
  if (!only) for (const b of D.bodies) {
    const [p, q, r, s] = b.corners, neg = (v) => [-v[0], -v[1]];
    for (const [m, sides] of [[b.w, [[p, q, neg(b.z)], [s, r, b.z]]], [b.d, [[p, s, neg(b.x)], [q, r, b.x]]]]) {
      const ways = by(sides.map(([a, e, n]) => { const c = mid(a, e), o = add(c, n, FROM_WALL); return { c: far(o), hid: inside(o, b) || !rooms && behind(o, b.y), l: { a: add(a, n, FROM_WALL), b: add(e, n, FROM_WALL), from: [a, e] } }; }).filter((t) => !t.hid));
      if (ways.length) out.push({ m, y: b.y, ways, size: 1000 + m });
    }
  }
  if (rooms) for (const r of D.rooms) {
    if (only && r.id !== rooms) continue;
    const [a, c, b, e] = r.box, at = (u, v) => [r.x[0] * u + r.z[0] * v, r.x[1] * u + r.z[1] * v], i = Math.min(IN_ROOM, r.w / 6, r.d / 6), two = (...l) => by(l.map(([s, t]) => ({ c: far(mid(s, t)), l: { a: s, b: t } })));
    for (const [m, ways] of [[r.w, two([at(a, c + i), at(b, c + i)], [at(a, e - i), at(b, e - i)])], [r.d, two([at(a + i, c), at(a + i, e)], [at(b - i, c), at(b - i, e)])]]) out.push({ m, y: r.y + 0.05, ways, room: r.id, size: r.area });
  }
  if (!only) outdoors(D, out, by, (a, b, y, least) => { const P = ALONG.map((k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]); return P.some((p) => inside(p) && D.rooms.some((r) => within(...p, r.ring))) || !rooms && P.filter((p) => behind(p, y) && behind(p, y, D.rooms)).length >= least; }, (a, b) => far(mid(a, b)));
  return out.sort((s, t) => t.size - s.size);
}
/** The lines of the decks and the plot. A line that goes through a room is left out, and one that is partly behind the house: hidden(a, b, y, least), least being how many of the places along it. The way from a wall may begin behind that wall. */
function outdoors(D, out, by, hidden, far) {
  const put = (m, y, ways, size, rough, least = 1) => { const l = by(ways.filter((w) => !hidden(w.a, w.b, y, least)).map((w) => ({ c: far(w.a, w.b), l: w }))); if (l.length) out.push({ m, y, ways: l, size: size + Math.min(m, 900), ...(rough ? { rough } : {}) }); };
  const beside = ({ a, b, n }, k) => ({ a: [...add(a, n, k), ...a.slice(2)], b: [...add(b, n, k), ...b.slice(2)], from: [a, b] });
  for (const d of D.decks || []) {
    if (d.round) { put(d.round, d.y, [[1, 0], [0, 1]].map((v) => ({ a: add(d.mid, v, -d.round / 2), b: add(d.mid, v, d.round / 2) })), -1000); continue; }
    if (d.sides) { for (const s of d.sides) put(s.m, d.y, [beside(s, FROM_DECK)], -1000); continue; }
    for (const [m, u, v, i] of [[d.w, d.x, d.z, 0], [d.d, d.z, d.x, 1]]) put(m, d.y, [-1, 1].map((k) => {   // from the corners that lie furthest out, on the side the line is
      const on = (p, w) => p[0] * w[0] + p[1] * w[1], edge = d.box[k < 0 ? 1 - i : 3 - i] + k * FROM_DECK, end = (q) => d.ring.filter((p) => Math.abs(on(p, u) - q) < 0.03).sort((s, t) => k * (on(t, v) - on(s, v)))[0], ends = [d.box[i], d.box[i + 2]];
      const [a, b] = ends.map((q) => [u[0] * q + v[0] * edge, u[1] * q + v[1] * edge]); return { a, b, from: ends.map((q, n) => end(q) || [a, b][n]) };
    }), -1000);
  }
  if (!D.plot) return; const { gaps, sides, rough } = D.plot;
  for (const { m, a, b } of gaps) put(m, a[2], [{ a, b }], -2000, rough, 4);
  for (const s of sides) put(s.m, s.a[2], [beside(s, FROM_WALL)], -3000, rough);
}
/** The lines where the rooms are seen while the floors or the rooms are drawn apart. shift(x, y, z): how far what stands there is moved, [x, y, z]. A line goes with its room in one piece: an end on a wall could belong to the next room.
    loose: the rooms have come apart, and then the house has no width to tell. */
export function apartLines(lines, rooms, shift, loose) {
  const by = new Map(rooms.map((r) => { const u = (r.box[0] + r.box[2]) / 2, v = (r.box[1] + r.box[3]) / 2; return [r.id, shift(r.x[0] * u + r.z[0] * v, r.y + 0.5, r.x[1] * u + r.z[1] * v)]; }));
  return lines.filter((l) => l.room || !loose || l.size < 1000).map((l) => {
    const s = l.room && by.get(l.room); if (!s) return l; const on = (p) => [p[0] + s[0], p[1] + s[2], ...p.slice(2).map((y) => y + s[1])];
    return { ...l, y: l.y + s[1], ways: l.ways.map((w) => ({ ...w, a: on(w.a), b: on(w.b) })) };
  });
}
/** The number on a line. */
export const textOf = (h, l) => (l.rough ? say("about {v}", { v: lengthText(h, l.m, true) }) : lengthText(h, l.m));
/** The part of a line that is in the frame, from 0 to 1, or null. */
export function seen(a, b, [x0, y0, x1, y1]) {
  let s = 0, t = 1; const dx = b[0] - a[0], dy = b[1] - a[1];
  for (const [p, q] of [[-dx, a[0] - x0], [dx, x1 - a[0]], [-dy, a[1] - y0], [dy, y1 - a[1]]]) { if (Math.abs(p) < 1e-9) { if (q < 0) return null; continue; } const r = q / p; if (p < 0) s = Math.max(s, r); else t = Math.min(t, r); }
  return s < t ? [s, t] : null;
}
/** Lines on the screen: which of them have room for their number, and none on top of another or of a mark. at: from [x, y, z] to pixels or null; wide: the width of a text; frame: [left, top, right, bottom]; marks: what is there already. */
export function place(lines, at, wide, high, frame, marks = []) {
  const taken = [...marks], out = [], hit = (q) => taken.some((t) => q[0] < t[2] && q[2] > t[0] && q[1] < t[3] && q[3] > t[1]);
  const one = (l, w, { a, b, from }) => {
    const p = at([a[0], a[2] ?? l.y, a[1]]), q = at([b[0], b[2] ?? l.y, b[1]]), part = p && q && seen(p, q, frame); if (!part) return null;
    const dx = q[0] - p[0], dy = q[1] - p[1], long = Math.hypot(dx, dy), room = w / 2 / long + 0.02, [s, t] = [part[0] + room, part[1] - room]; if (long < (l.room ? Math.max(ROOM_LEAST, w + GAP) : w + GAP) || s > t) return null;
    let turn = Math.atan2(dy, dx); if (turn > Math.PI / 2) turn -= Math.PI; else if (turn <= -Math.PI / 2) turn += Math.PI;
    const c = Math.abs(Math.cos(turn)), n = Math.abs(Math.sin(turn)), hw = (w * c + high * n) / 2 + 2, hh = (w * n + high * c) / 2 + 2;
    for (const k of SPOTS) {
      const o = s + (t - s) * k, x = p[0] + dx * o, y = p[1] + dy * o, box = [x - hw, y - hh, x + hw, y + hh]; if (hit(box)) continue;
      taken.push(box); return { ...l, p, q, from, x, y, o, turn: (turn * 180) / Math.PI, w };
    }
    return null;
  };
  for (const l of lines) { const w = wide(l.text); for (const way of l.ways) { const r = one(l, w, way); if (r) { out.push(r); break; } } }
  return out;
}
const f = (v) => v.toFixed(1);
/** The drawing over the picture: a line with a stroke across each end, as on a plan, and the number on it. */
export function svgOf(list, at, high) {
  return list.map((l) => {
    const { p, q } = l, d = Math.hypot(q[0] - p[0], q[1] - p[1]), u = [(q[0] - p[0]) / d, (q[1] - p[1]) / d], k = l.room ? 4 : 5, tick = ([x, y]) => `M${f(x - (u[0] - u[1]) * k)} ${f(y - (u[1] + u[0]) * k)}L${f(x + (u[0] - u[1]) * k)} ${f(y + (u[1] + u[0]) * k)}`, h = (l.w / 2 + 4) / d, on = (t) => `${f(p[0] + (q[0] - p[0]) * t)} ${f(p[1] + (q[1] - p[1]) * t)}`;
    const help = (l.from || []).map((g, i) => { const s = at([g[0], g[2] ?? l.y, g[1]]), e = i ? q : p; return s ? `M${f(s[0])} ${f(s[1])}L${f(e[0])} ${f(e[1])}` : ""; }).join("");
    return `${help ? `<path class="h" d="${help}"/>` : ""}<path d="M${on(0)}L${on(Math.max(0, l.o - h))}M${on(Math.min(1, l.o + h))}L${on(1)}${tick(p)}${tick(q)}"/><text transform="translate(${f(l.x)} ${f(l.y)}) rotate(${f(l.turn)})" y="${f(high * 0.27)}">${esc(l.text)}</text>`;
  }).join("");
}

const CSS = `.matt{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;overflow:hidden}.matt path{fill:none;stroke:var(--matt);stroke-width:1.4;stroke-linecap:round}.matt .h{stroke-width:1;stroke-dasharray:2 3}
.matt text{font-size:max(13px,var(--sg-fs-s));font-weight:600;line-height:1;fill:var(--matt);stroke:var(--matt-bg);stroke-width:4px;stroke-linejoin:round;paint-order:stroke;text-anchor:middle;font-variant-numeric:tabular-nums}`;

export class SceneMeasures {
  constructor(k, c) {
    this.k = k; this.near = null; const el = this.el = document.createElementNS("http://www.w3.org/2000/svg", "svg"); el.setAttribute("class", "matt"); el.setAttribute("aria-hidden", "true"); el.style.cssText = `--matt:${c.text};--matt-bg:${c.bg}`;
    this.style = document.createElement("style"); this.style.textContent = CSS; k._canvas.after(this.style, el); this.v = new THREE.Vector3(); this.widths = new Map();
  }
  /** Asked after every picture. Nothing is worked out again when nobody has moved. */
  frame(near = null, again = false) {
    this.near = near; const { k, el } = this, cam = k._cam; if (!k._data || !cam) return;
    if (k._rest || k._gaOn || k._lookPause != null) { if (this.key) { this.key = ""; el.replaceChildren(); } return; }
    const W = k._canvas.clientWidth, H = k._canvas.clientHeight, storey = k._storey ?? undefined, inside = k._displayMode === 1, key = [W, H, storey, inside, this.near, cam.fov, this.moved(), ...cam.matrixWorld.toArray().map((v) => v.toFixed(3))].join(); if (!W || key === this.key && this.data === k._data) return;
    if (this.data !== k._data || this.storey !== storey) { this.data = k._data; this.storey = storey; this.D = dimensionsOf(k._data, storey); }
    this.key = key; clearTimeout(this.later); if (!again) this.later = setTimeout(() => { this.key = ""; this.frame(this.near, true); }, 400);   // what lies over the picture may still have been on its way
    if (!this.high) { const t = document.createElementNS("http://www.w3.org/2000/svg", "text"); el.append(t); const s = getComputedStyle(t); this.high = parseFloat(s.fontSize) || 13; this.pen = document.createElement("canvas").getContext("2d"); this.pen.font = `600 ${this.high}px ${s.fontFamily}`; }
    const seenAt = (v) => (v.z > 1 || v.z < -1 ? null : [((v.x + 1) / 2) * W, ((1 - v.y) / 2) * H]), at = ([x, y, z]) => seenAt(this.v.set(x, y, z).applyMatrix4(cam.matrixWorldInverse).applyMatrix4(cam.projectionMatrix)), wide = (t) => { if (!this.widths.has(t)) this.widths.set(t, this.pen.measureText(t).width); return this.widths.get(t); };
    let lines = linesFor(this.D, cam.position.toArray(), inside && (this.near || true)); if (k._inPicture) lines = apartLines(lines, this.D.rooms, (...p) => this.shift(...p), !!k._roomsApart); for (const l of lines) l.text = textOf(k._hassLive || k._hass, l);
    const edge = H > 320 ? EDGE : 4, marks = this.marks(([x, y, z]) => seenAt(this.v.set(x, y, z).project(cam)), H);   // a sign that stands in a room is moved with it by project() itself (floors-apart.js)
    el.innerHTML = svgOf(place(lines, at, wide, this.high, [4, edge, W - 4, H - edge], marks), at, this.high);
  }
  /** How far the floors or the rooms are drawn apart just here. */
  shift(x, y, z) { const v = this.k._inPicture(this.v.set(x, y, z)); return [v.x - x, v.y - y, v.z - z]; }
  /** One number for it all: another one while they are on their way, also when the camera stands still. */
  moved() { return this.k._inPicture && this.D && this.data === this.k._data ? this.D.rooms.reduce((s, r) => s + this.shift(r.x[0] * r.box[0] + r.z[0] * r.box[1] + 0.3, r.y + 0.5, r.x[1] * r.box[0] + r.z[1] * r.box[1] + 0.3).reduce((a, d) => a + Math.abs(d), 0), 0).toFixed(2) : ""; }
  /** What is marked in the picture, as lamps and signs: a number is never put on it. The glow of a lamp is no mark. */
  marks(at, H) {
    const { k } = this, out = [], per = H / (2 * Math.tan((k._cam.fov * Math.PI) / 360)), w = new THREE.Vector3(), z = new THREE.Vector3();
    k._scen?.traverseVisible((o) => {
      const m = o.isSprite && o.material; if (!m || m.depthTest || m.blending !== THREE.NormalBlending || !(m.opacity > 0.1)) return;
      const p = at(o.getWorldPosition(w).toArray()); if (!p) return; o.getWorldScale(z);
      const q = per / (m.sizeAttenuation === false ? 1 : k._cam.position.distanceTo(w) || 1), a = z.x * q, b = z.y * q, x = p[0] - a * o.center.x, y = p[1] - b * (1 - o.center.y); if (a > 4 && a < 400) out.push([x, y, x + a, y + b]);
    });
    const f = k._canvas.getBoundingClientRect(), s = f.width / k._canvas.clientWidth || 1;   // lamps to press, signs and buttons lie over the picture
    for (const e of k._frame_el?.querySelectorAll(".sgnl>*,.sgnl .et,.sgrn>*,.sgvn>*,button") || []) { const r = e.getBoundingClientRect(); if (!r.width || getComputedStyle(e).visibility === "hidden") continue; const i = e.matches(".sgnl>*") && r.width > 40 && r.width < 60 ? 12 : 0; out.push([(r.left - f.left) / s + i, (r.top - f.top) / s + i, (r.right - f.left) / s - i, (r.bottom - f.top) / s - i]); }
    return out;
  }
  off() { clearTimeout(this.later); this.el.remove(); this.style.remove(); }
}
