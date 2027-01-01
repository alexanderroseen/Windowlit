/* The drawing tool to the centimetre: a deck that is measured from the house, the question how thick the walls in a picture are, and a wall that is split.
   What is counted is in deck-measure.js, picture-walls.js and wall-split.js. Here is only what is seen and said. The methods belong to the drawing tool (drawer.js). */
import { esc, number } from "../overview.js";
import { say } from "./lang.js";
import { ask } from "./style.js";
import { num } from "./opening-type.js";
import { inMiles } from "./home-units.js";
import { groundStorey } from "./storey-name.js";
import { LIMIT } from "./planbuild.js";
import { alignTo } from "./draw-align.js";
import { lengthOf, nearest } from "./round-wall.js";
import { splitWall } from "./wall-split.js";
import { deckPoint, deckSides, deckStart, setDeckSide } from "./deck-measure.js";
import { moveSteps } from "./deck-steps.js";
import { middleNear, onPicture, settled, suggestThickness, wallNear } from "./picture-walls.js";

const m2 = (v) => number(v, 2), WALL_NEAR = 0.3, T = [0.05, 1], cm = (t, feet) => number(t * 100, feet ? 2 : Math.abs(t * 100 - Math.round(t * 100)) < 0.05 ? 0 : 1);
const same = (a, b) => Math.abs(a[0] - b[0]) < 1e-6 && Math.abs(a[1] - b[1]) < 1e-6;

/** The picture as shades of grey: (x, y) => 0–255, white outside it. null when it is not here yet or cannot be read. */
function greyOf(img, u) {
  try {
    const c = document.createElement("canvas"); c.width = u.b; c.height = u.h; const x = c.getContext("2d", { willReadFrequently: true }); x.fillStyle = "#fff"; x.fillRect(0, 0, u.b, u.h); x.drawImage(img, 0, 0, u.b, u.h);
    const d = x.getImageData(0, 0, u.b, u.h).data, { b, h } = u, g = new Uint8Array(b * h); for (let q = 0; q < g.length; q++) g[q] = (d[4 * q] * 77 + d[4 * q + 1] * 150 + d[4 * q + 2] * 29) >> 8;
    c.width = c.height = 0; return (i, k) => (i < 0 || k < 0 || i >= b || k >= h ? 255 : g[k * b + i]);
  } catch (e) { return null; }
}

/** The thickness that most of the sides have when they are not alike: l is what was certain, of n sides. Of two as many, the thicker one. */
function mostly(l, n, feet) {
  if (l.length < Math.max(2, n * 0.75)) return null; const e = feet ? 0.0127 : 0.01, V = l.map((t) => Math.round(Math.round(t / e) * e * 1e4) / 1e4), many = (v) => V.filter((q) => q === v).length; return V.reduce((a, v) => (many(v) > many(a) || (many(v) === many(a) && v > a) ? v : a));
}

/** How thick the wall in the picture is along a–b, or null when it is not certain. */
const thicknessIn = (u, grey, a, b) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); return L < 0.5 ? null : wallNear(u, grey, a, [(b[0] - a[0]) / L, (b[1] - a[1]) / L], { reach: 0.03, from: 0.05 * L, to: 0.95 * L })?.t ?? null; };

export const exactMethods = {
  inches() { return inMiles(this.k._hassLive || this.k._hass); },

  // ---------- a deck ----------
  isDeck() { return this.krMode === "plot" && this.tools === "tdack"; },
  /** What a deck is measured from: the walls of the ground floor, whichever floor is shown, and what is indoors. */
  deckHome() {
    const g = groundStorey(this.plan), here = (x) => (x.storey || 0) === g, walls = this.plan.wallList.filter(here);
    return { walls: walls.length ? walls : this.vg(), rooms: this.plan.room.filter((r) => here(r) && r.type !== "balcony").map((r) => r.p) };
  },
  /** Where a corner of a deck goes under the finger, or null when there is no house to measure from. */
  deckAt(p, step) {
    if (!this.isDeck()) return null;
    const H = this.deckHome(), own = this.roomP || (this.pull ? [this.pull.from] : []), last = own[own.length - 1], near = Math.min((this.finger ? 12 : 8) / this.view.s, 0.15);
    const start = deckStart(p, H.walls, WALL_NEAR, (v, k) => { const l = own.find((q) => Math.abs(q[k] - v) <= near); return l ? l[k] : (last ? last[k] : 0) + Math.round((v - (last ? last[k] : 0)) / step) * step; }); if (start) return start;
    const a = alignTo(p, [...this.corner(true), ...own], near, (v) => v), q = deckPoint(a ? a.p : p, { ...H, corners: own, step, fixed: [0, 1].map((k) => !!a && a.lines.some((l) => l[k] === a.p[k])) });
    if (q && a) this.guides = { at: q, lines: a.lines.filter((l) => !same(l, q)) }; return q;
  },
  /** The same with the arrow keys: a step at a time, and never past a wall without stopping on it. */
  deckStep(arrow, step) {
    if (!this.isDeck()) return null; const H = this.deckHome(), to = [this.mark[0] + arrow[0], this.mark[1] + arrow[1]];
    return deckStart(to, H.walls, step / 2 + 1e-6, (v) => v) || deckPoint(to, { ...H, corners: this.roomP || [], step, fixed: arrow.map((v) => !v) });
  },
  deckLength(d, k) { return deckSides(d.p, this.deckHome().walls)[k].length; },
  /** Width and depth of an area that is being dragged out on the plot. A deck is measured from the outside of the house. null: it has no width yet. */
  areaSize(P) {
    const [a, , b] = P, w = Math.abs(b[0] - a[0]), d = Math.abs(b[1] - a[1]); if (Math.min(w, d) < 0.01) return null; if (!this.isDeck()) return { width: w, depth: d };
    const L = deckSides(P, this.deckHome().walls).map((s) => s.length); return { width: Math.min(L[0], L[2]), depth: Math.min(L[1], L[3]) };
  },
  areaSaid(b) { return say("{a} × {b} m, {c} m².", { a: m2(b.width), b: m2(b.depth), c: number(b.width * b.depth, 1) }); },
  deckEdgeNow() { const l = this.isDeck() && this.roomP && this.roomP[this.roomP.length - 1]; return l && !same(l, this.mark) ? " " + say("The edge: {a} m.", { a: m2(deckSides([l, this.mark], this.deckHome().walls)[0].length) }) : ""; },
  deckSideHtml(d) {
    const S = deckSides(d.p, this.deckHome().walls), id = (k) => `rtue-${esc(d.id)}-${k}`;
    return `<details class="rthorn"${this.fold(`e-${d.id}`)}><summary>${esc(say("Measures"))}</summary><p class="rthj">${esc(say("Each edge is measured from the outside of the house. Enter a measure, and the edge named beside it moves."))}</p>
      <div class="rtpar">${S.map((s, k) => `<label for="${id(k)}">${esc(say("Edge {n} (m)", { n: k + 1 }))}<input id="${id(k)}" data-ute="side:${esc(d.id)}" data-side="${k}" inputmode="decimal" value="${esc(m2(s.length))}" autocomplete="off"${s.moves < 0 ? " readonly" : ""}><span class="rthj">${esc(s.moves < 0 ? say("The house is at both ends") : say("Edge {n} moves", { n: s.moves + 1 }))}</span></label>`).join("")}</div></details>`;
  },
  deckSideWrite(d, t) {
    const k = Number(t.dataset.side), r = setDeckSide(d, k, num(t.value), this.deckHome().walls), n = k + 1;
    if (!r.ok) {
      this.notify(r.why === "size" ? say("The length must be between 0.1 and 100 metres.") : r.why === "house" ? say("The house is at both ends of edge {n}, so its length cannot be changed.", { n }) : r.why === "none" ? say("The deck has no edge {n}.", { n }) : say("Edge {n} cannot be {a} m: the deck would lose an edge or lie across itself.", { n, a: m2(num(t.value)) }), true);
      this.drawSide(); return true;
    }
    if (!r.by) { this.drawSide(); return true; }
    const same = d.p.map((_, i) => i); this.before(); moveSteps(this.plan.deck, d, { ...r, place: same, edge: same }); d.p = r.p; d.stairs = r.stairs; this.outdoorNewItem();
    this.notify(say(r.by > 0 ? "Edge {n} is {a} m. Edge {b} moved {c} m outwards." : "Edge {n} is {a} m. Edge {b} moved {c} m inwards.", { n, a: m2(num(t.value)), b: r.moved + 1, c: m2(Math.abs(r.by)) })); return true;
  },
  /** The number and the length of every edge in the drawing, while decks are drawn. */
  deckEdgesDraw(label) {
    if (!this.isDeck()) return; const { walls } = this.deckHome();
    for (const d of this.plan.deck || []) deckSides(d.p, walls).forEach((s, k) => { const a = d.p[k], b = d.p[(k + 1) % d.p.length]; if (Math.hypot(b[0] - a[0], b[1] - a[1]) * this.view.s > 90) label(`${k + 1}: ${m2(s.length)} m`, [a, b]); });
  },

  // ---------- the walls in a picture ----------
  /** The picture as shades of grey, read once. null: it has no scale yet, is not here yet or cannot be read. */
  shades(u) {
    if (this.unscaledPictures?.has(u.media)) return null; const img = this.ulImage(u); if (!img) return null;
    if (this.shade?.img !== img || this.shade.media !== u.media) this.shade = { img, media: u.media, grey: greyOf(img, u) }; return this.shade.grey;
  },
  /** How far from a wall in the picture the finger still goes to its middle. Further away the point is free, so it can be dragged on past. */
  wallReach() { return Math.min((this.finger ? 14 : 8) / this.view.s, 0.25); },
  /** The walls in the picture under a point: { p, at: [the upright one, the lying one] }, or null when there is none that is certain. */
  middleHere(p, except) {
    this.onWall = null; if (this.floorPart || !this.fine(p, except)) return null; const u = this.tracing(), grey = this.shades(u); if (!grey) return null;
    const at = [0, 1].map((k) => middleNear(u, grey, p, k, this.wallReach(), this.inches())); return at[0] || at[1] ? { p, at } : null;
  },
  /** The corner h is not on the wall in the picture that the finger is on. */
  otherWall(h, M) { return M.at.some((w, k) => w && Math.abs(h[k] - w.v) > w.t / 2 + 0.02 && Math.abs(M.p[k] - w.v) < Math.abs(M.p[k] - h[k])); },
  /** The point q on the middle of the walls in the picture. What is drawn already goes first, so that walls still meet: a wall that stands in the one in the picture, and a corner that is hardly off the line.
      from: a wall that goes from there straight along or across keeps its way, and only its length changes. One at another angle is left alone. */
  toMiddle(q, M, from) {
    const only = !from ? null : Math.abs(q[0] - from[0]) < 1e-6 ? 1 : Math.abs(q[1] - from[1]) < 1e-6 ? 0 : -1, p = q.slice(), walls = [], C = [...this.corner(true), ...(this.roomP || [])];
    M.at.forEach((w, k) => {
      if (!w || (only != null && only !== k)) return; const o = 1 - k, closest = (l) => l.reduce((a, v) => (a == null || Math.abs(v - w.v) < Math.abs(a - w.v) ? v : a), null);
      const v = closest(this.vg().filter((x) => Math.abs(x.a[k] - x.b[k]) < 1e-6 && Math.abs(x.a[k] - w.v) <= w.t / 2 && M.p[o] > Math.min(x.a[o], x.b[o]) - WALL_NEAR && M.p[o] < Math.max(x.a[o], x.b[o]) + WALL_NEAR).map((x) => x.a[k])) ?? closest(C.map((c) => c[k]).filter((c) => Math.abs(c - w.v) <= 0.008)) ?? Math.round(w.v * 1000) / 1000;
      if (from && !((v - from[k]) * (q[k] - from[k]) > 0 && Math.abs(v - from[k]) >= 0.05)) return; p[k] = v; walls.push(w);
    });
    if (walls.length) { this.onWall = { at: p, walls }; this.guides = null; } return p;
  },
  /** How far a wall that is dragged sideways goes to come to the middle of the one in the picture, or null. */
  middleOfSlide(s, d) {
    this.onWall = null; const { line } = s, k = Math.abs(line.n[0]) > 1 - 1e-9 ? 0 : Math.abs(line.n[1]) > 1 - 1e-9 ? 1 : -1, u = k < 0 ? null : this.tracing(); if (!u) return null;
    const mid = (line.s0 + line.s1) / 2, half = Math.max((line.s1 - line.s0) / 2, 0.5), o = [0, 1].map((i) => line.u[i] * mid + line.n[i] * (line.c + d)), grey = onPicture(u, [o]) && this.shades(u), w = grey && wallNear(u, grey, o, k ? [1, 0] : [0, 1], { reach: this.wallReach(), from: -half, to: half }); if (!w) return null;
    const v = settled(o[k] + (k ? w.at : -w.at), this.inches()); this.onWall = { slide: true, walls: [{ v, k, t: w.t, from: o[1 - k] + w.from, to: o[1 - k] + w.to }] }; return v * line.n[k] - line.c;
  },
  /** The wall in the picture that the point or the wall is on: its outline and its middle. */
  pictureWallDraw(x, colour) {
    const on = this.onWall; if (!on || !(on.slide || same(on.at, this.mark))) return; x.save(); x.strokeStyle = colour; x.lineWidth = 2;
    for (const w of on.walls) { const at = (across, along) => this.toSk(w.k ? [along, across] : [across, along]), line = (P, dash) => { x.setLineDash(dash); x.beginPath(); P.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.stroke(); }, h = w.t / 2; line([at(w.v - h, w.from), at(w.v + h, w.from), at(w.v + h, w.to), at(w.v - h, w.to), at(w.v - h, w.from)], []); line([at(w.v, w.from), at(w.v, w.to)], [6, 4]); }
    x.restore();
  },
  middleSaid() { return this.onWall?.at && same(this.onWall.at, this.mark) ? " " + say("In the middle of the wall in the picture.") : ""; },
  /** The thickness of a new wall along a–b when the one in the picture is clearly another one than what was answered, or null. Only where the answer was what the picture shows. */
  thicknessThere(a, b) {
    const u = this.tracing(); if (!u || !u.asPicture || !u.thick || !onPicture(u, [a, b])) return null; const grey = this.shades(u), t = grey && thicknessIn(u, grey, a, b); if (!t || Math.abs(t - u.thick) < 0.02) return null;
    const n = this.inches() ? 0.0127 : 0.01, v = Math.round(Math.round(t / n) * n * 1e4) / 1e4; (this.otherThick ||= new Set()).add(v); return v;
  },
  thicknessSaid() { const l = [...(this.otherThick || [])]; this.otherThick = null; return l.length ? " " + say("Thickness from the picture: {a} cm.", { a: l.map((t) => cm(t, this.inches())).join(", ") }) : ""; },
  /** The corners of a room as they were written. They are shown in whole centimetres, so one that was not changed keeps its millimetres and still meets its walls. */
  sameCorners(P, was) { return P && P.map((q, i) => q.map((v, k) => { const alike = (c) => c && m2(c[k]) === m2(v), c = P.length === was.length && alike(was[i]) ? was[i] : was.find(alike); return c ? c[k] : v; })); },
  /** The picture that is drawn on just now, or null. */
  tracing() { const u = this.krMode ? null : this.ul(); return u && u.isVisible ? u : null; },
  /** What was answered for this picture is the thickness of new walls, also when the drawing is opened again or another floor is shown. */
  sameThickness() { const u = this.tracing(); if (u && u.thick) this.laterT = u.thick; },
  /** Is this point drawn on a picture, so that the picture says where it goes and not the grid? */
  fine(p, except) { return (this.tools === "wall" || this.tools === "room" || !!except) && onPicture(this.tracing(), [p]); },
  /** Before the first wall or room on a picture. sides: [[a, b], …] in metres, go(): draws it, stop(): when nobody answers.
      True when it is taken care of here. False when there is nothing to ask, and then whoever called draws at once. */
  askThickness(sides, go, stop) {
    const u = this.tracing(); if (!u || u.thick || !onPicture(u, sides.flat())) return false; if (this.asking) return true;
    const known = this.thickOf && this.thickOf.get(u.media); if (known) { this.withThickness(u, known, go); return true; }   // it was answered, and then undone together with the wall
    this.asking = true;
    this.thicknessAnswer(u, sides).finally(() => { this.asking = false; }).then((v) => {
      if (!this.dlg || !this.dlg.open || this.ul() !== u) return;
      if (v) return this.withThickness(u, v, go); if (stop) stop(); this.draw(); this.modeKey("Nothing was drawn. Draw again when you know how thick the walls in the picture are.", true);
    });
    return true;
  },
  async thicknessAnswer(u, sides) {
    const feet = this.inches(), grey = this.shades(u), read = grey ? sides.map(([a, b]) => thicknessIn(u, grey, a, b)).filter(Boolean) : [], seen = grey && (suggestThickness(u, grey, sides, feet) || mostly(read, sides.length, feet)), other = (this.plan.underlay || []).find((x) => x !== u && x.thick);
    let value = cm(seen || (other && other.thick) || this.laterT || 0.15, feet), wrong = "";
    for (;;) {
      let field; const yes = await ask(this.k, { title: say("How thick are the walls in the picture?"), ja: say("Use it"), no: say("Cancel"),
        text: [wrong, seen ? say("They look {a} cm thick.", { a: cm(seen) }) : "", say("Then a room that is drawn along the middle of the walls gets its right size inside. The answer is used until you change it under the picture's settings."), read.length ? say("Walls that are clearly thicker or thinner in the picture get the thickness they have there.") : ""].filter(Boolean).join("\n"),
        inner: `<form id="rtaskf"><label class="sg-fraga-falt" for="rtask">${esc(say("Thickness (cm)"))}<input id="rtask" inputmode="decimal" autocomplete="off" value="${esc(value)}"${wrong ? ' aria-invalid="true"' : ""}></label></form>`,
        opened: (d, answer) => { field = d.querySelector("#rtask"); d.querySelector("#rtaskf").addEventListener("submit", (e) => { e.preventDefault(); answer(true); }); field.focus(); field.select?.(); } });
      if (!yes) return null; const v = num(field.value) / 100; if (v >= T[0] && v <= T[1]) { (this.asIn ||= new Map()).set(u.media, read.some((t) => Math.abs(t - v) <= 0.0105)); return Math.round(v * 1e4) / 1e4; }
      value = field.value; wrong = say("The thickness must be between 5 and 100 cm.");
    }
  },
  /** Draws with the thickness that was answered. The answer and what is drawn are one step of undo. */
  withThickness(u, t, go) {
    this.before(); u.thick = t; if (this.asIn?.get(u.media)) u.asPicture = true; this.keepThickness(u, t); const between = JSON.stringify(this.drawingPart(this.plan)); go();
    if (this.hist[this.hist.length - 1] === between) this.hist.pop(); else if (JSON.stringify(this.drawingPart(this.plan)) === between) { delete u.thick; delete u.asPicture; this.hist.pop(); this.updTools(); }   // nothing was drawn
  },
  keepThickness(u, t) {
    this.laterT = t; (this.thickOf ||= new Map()).set(u.media, t);
    for (const id of ["#rtvt:not([data-vv])", "#rtult"]) { const i = this.dlg.querySelector(id); if (i) i.value = cm(t); }
  },
  /** The thickness of new walls is written in a field. On a picture that is the answer to the question too. */
  thicknessWritten(t) { this.laterT = t; const u = this.tracing(); if (!u || u.thick === t) return; this.before(); u.thick = t; delete u.asPicture; this.asIn?.delete(u.media); this.keepThickness(u, t); this.after(""); },

  // ---------- a wall in two ----------
  /** The middle of the wall, or the place nearest to it that is free from doors and windows. */
  splitPlace(w) {
    const L = lengthOf(w), r = splitWall({ walls: this.plan.wallList, openings: this.plan.openings }, w.id, L / 2, "new"); if (r.ok) return L / 2;
    return r.near.length ? r.near.reduce((a, b) => (Math.abs(b - L / 2) < Math.abs(a - L / 2) ? b : a)) : L / 2;
  },
  splitHtml(w) {
    return `<div class="rtpar"><label for="rtsp">${esc(say("Split at, from the start of the wall (m)"))}<input id="rtsp" inputmode="decimal" value="${esc(m2(this.splitPlace(w)))}" autocomplete="off" aria-describedby="rtsph"></label><button type="button" class="rtk" data-rt="splitwall" style="align-self:end">${esc(say("Split the wall"))}</button></div>
      <p class="rthj" id="rtsph">${esc(say("The wall becomes two, which can have their own thickness and surface. Doors and windows stay where they are."))} <span class="rtmus">${esc(say("Or point at the place in the drawing and press S."))}</span></p>`;
  },
  /** at: metres from the start of the wall that is selected. Without it: where the cursor is on the wall, else what the field says. */
  splitSelected(at) {
    const pl = this.plan, v = this.selected, w = v && v.type === "wall" && pl.wallList.find((x) => x.id === v.id), field = this.dlg.querySelector("#rtsp"); if (!w) return this.modeKey("Select a wall first, and press S to split it.", true);
    if (at == null) { const c = nearest(w, this.mark); at = c.d <= Math.max(w.t / 2, 14 / this.view.s) ? c.s : field ? num(field.value) : this.splitPlace(w); }
    if (pl.wallList.length >= LIMIT.wallList) return this.notify(say("At most {n} walls.", { n: LIMIT.wallList }), true);
    const id = this.newItemId("v", pl.wallList), r = splitWall({ walls: pl.wallList, openings: pl.openings, rooms: pl.room }, w.id, at, id);
    if (!r.ok) {
      const o = r.openings.map((x) => this.openingName(pl.openings.find((q) => q.id === x))).join(", "), [a, b] = r.near.map(m2);
      if (field && r.near.length) field.value = m2(r.near.reduce((x, y) => (Math.abs(y - at) < Math.abs(x - at) ? y : x)));
      return this.notify(r.why !== "opening" ? say("Enter a place that leaves at least 0.1 m of the wall on both sides.") : b ? say("Not split: {o} is there. The nearest places are {a} m and {b} m from the start.", { o, a, b }) : a ? say("Not split: {o} is there. The nearest place is {a} m from the start.", { o, a }) : say("Not split: {o} is there, and there is no room beside it.", { o }), true);
    }
    this.before(); pl.wallList = r.walls; pl.openings = r.openings; pl.room = r.rooms; for (const l of Object.values(this.cameWith || {})) if (l.includes(w.id)) l.push(id);   // a wall that came with a room goes away with it, both parts
    const name = (x) => pl.wallList.findIndex((q) => q.id === x) + 1, long = (x) => m2(lengthOf(pl.wallList.find((q) => q.id === x)));
    this.after(""); this.modeKey(say("The wall is split: wall {a} is {b} m and wall {c} is {d} m.", { a: name(w.id), b: long(w.id), c: name(id), d: long(id) }), true);
  },
};
