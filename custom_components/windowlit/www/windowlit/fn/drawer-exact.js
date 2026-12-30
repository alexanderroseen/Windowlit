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
import { onPicture, suggestThickness } from "./picture-walls.js";

const m2 = (v) => number(v, 2), WALL_NEAR = 0.3, T = [0.05, 1], cm = (t, feet) => number(t * 100, feet ? 2 : Math.abs(t * 100 - Math.round(t * 100)) < 0.05 ? 0 : 1);
const same = (a, b) => Math.abs(a[0] - b[0]) < 1e-6 && Math.abs(a[1] - b[1]) < 1e-6;

/** The picture as shades of grey: (x, y) => 0–255, white outside it. null when it is not here yet or cannot be read. */
function greyOf(img, u) {
  try {
    const c = document.createElement("canvas"); c.width = u.b; c.height = u.h; const x = c.getContext("2d", { willReadFrequently: true }); x.fillStyle = "#fff"; x.fillRect(0, 0, u.b, u.h); x.drawImage(img, 0, 0, u.b, u.h);
    const d = x.getImageData(0, 0, u.b, u.h).data; return (i, k) => { if (i < 0 || k < 0 || i >= u.b || k >= u.h) return 255; const q = 4 * (k * u.b + i); return (d[q] * 77 + d[q + 1] * 150 + d[q + 2] * 29) >> 8; };
  } catch (e) { return null; }
}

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
    const H = this.deckHome(), own = this.roomP || [], last = own[own.length - 1], near = Math.min((this.finger ? 12 : 8) / this.view.s, 0.15);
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
    this.before(); d.p = r.p; d.stairs = r.stairs; this.outdoorNewItem();
    this.notify(say(r.by > 0 ? "Edge {n} is {a} m. Edge {b} moved {c} m outwards." : "Edge {n} is {a} m. Edge {b} moved {c} m inwards.", { n, a: m2(num(t.value)), b: r.moved + 1, c: m2(Math.abs(r.by)) })); return true;
  },
  /** The number and the length of every edge in the drawing, while decks are drawn. */
  deckEdgesDraw(label) {
    if (!this.isDeck()) return; const { walls } = this.deckHome();
    for (const d of this.plan.deck || []) deckSides(d.p, walls).forEach((s, k) => { const a = d.p[k], b = d.p[(k + 1) % d.p.length]; if (Math.hypot(b[0] - a[0], b[1] - a[1]) * this.view.s > 90) label(`${k + 1}: ${m2(s.length)} m`, [a, b]); });
  },

  // ---------- the walls in a picture ----------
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
    const feet = this.inches(), img = this.unscaledPictures && this.unscaledPictures.has(u.media) ? null : this.ulImage(u), grey = img && greyOf(img, u), seen = grey && suggestThickness(u, grey, sides, feet), other = (this.plan.underlay || []).find((x) => x !== u && x.thick);
    let value = cm(seen || (other && other.thick) || this.laterT || 0.15, feet), wrong = "";
    for (;;) {
      let field; const yes = await ask(this.k, { title: say("How thick are the walls in the picture?"), ja: say("Use it"), no: say("Cancel"),
        text: [wrong, seen ? say("They look {a} cm thick.", { a: cm(seen) }) : "", say("Then a room that is drawn along the middle of the walls gets its right size inside. The answer is used until you change it under the picture's settings.")].filter(Boolean).join("\n"),
        inner: `<form id="rtaskf"><label class="sg-fraga-falt" for="rtask">${esc(say("Thickness (cm)"))}<input id="rtask" inputmode="decimal" autocomplete="off" value="${esc(value)}"${wrong ? ' aria-invalid="true"' : ""}></label></form>`,
        opened: (d, answer) => { field = d.querySelector("#rtask"); d.querySelector("#rtaskf").addEventListener("submit", (e) => { e.preventDefault(); answer(true); }); field.focus(); field.select?.(); } });
      if (!yes) return null; const v = num(field.value) / 100; if (v >= T[0] && v <= T[1]) return Math.round(v * 1e4) / 1e4;
      value = field.value; wrong = say("The thickness must be between 5 and 100 cm.");
    }
  },
  /** Draws with the thickness that was answered. The answer and what is drawn are one step of undo. */
  withThickness(u, t, go) {
    this.before(); u.thick = t; this.keepThickness(u, t); const between = JSON.stringify(this.drawingPart(this.plan)); go();
    if (this.hist[this.hist.length - 1] === between) this.hist.pop(); else if (JSON.stringify(this.drawingPart(this.plan)) === between) { delete u.thick; this.hist.pop(); this.updTools(); }   // nothing was drawn
  },
  keepThickness(u, t) {
    this.laterT = t; (this.thickOf ||= new Map()).set(u.media, t);
    for (const id of ["#rtvt:not([data-vv])", "#rtult"]) { const i = this.dlg.querySelector(id); if (i) i.value = cm(t); }
  },
  /** The thickness of new walls is written in a field. On a picture that is the answer to the question too. */
  thicknessWritten(t) { this.laterT = t; const u = this.tracing(); if (!u || u.thick === t) return; this.before(); u.thick = t; this.keepThickness(u, t); this.after(""); },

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
    const id = this.newItemId("v", pl.wallList), r = splitWall({ walls: pl.wallList, openings: pl.openings }, w.id, at, id);
    if (!r.ok) {
      const o = r.openings.map((x) => this.openingName(pl.openings.find((q) => q.id === x))).join(", "), [a, b] = r.near.map(m2);
      if (field && r.near.length) field.value = m2(r.near.reduce((x, y) => (Math.abs(y - at) < Math.abs(x - at) ? y : x)));
      return this.notify(r.why !== "opening" ? say("Enter a place that leaves at least 0.1 m of the wall on both sides.") : b ? say("Not split: {o} is there. The nearest places are {a} m and {b} m from the start.", { o, a, b }) : a ? say("Not split: {o} is there. The nearest place is {a} m from the start.", { o, a }) : say("Not split: {o} is there, and there is no room beside it.", { o }), true);
    }
    this.before(); pl.wallList = r.walls; pl.openings = r.openings; for (const l of Object.values(this.cameWith || {})) if (l.includes(w.id)) l.push(id);   // a wall that came with a room goes away with it, both parts
    const name = (x) => pl.wallList.findIndex((q) => q.id === x) + 1, long = (x) => m2(lengthOf(pl.wallList.find((q) => q.id === x)));
    this.after(""); this.modeKey(say("The wall is split: wall {a} is {b} m and wall {c} is {d} m.", { a: name(w.id), b: long(w.id), c: name(id), d: long(id) }), true);
  },
};
