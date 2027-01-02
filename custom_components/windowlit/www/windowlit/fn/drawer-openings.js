import { unlinked } from "./unlinked.js";
import { itemsOf } from "./drawer-stays.js";


import { esc, number } from "../overview.js";
import { OPENING_STD, GATE_STD, num, doorLik, points, cell, formScale } from "./opening-type.js";
import { say, byName } from "./lang.js";
import { inside } from "./planbuild.js";
import { bodyIn, ceilingOf } from "./storey-heights.js";
import { tallLimit, wantsUp, whyLower } from "./tall-windows.js";
import { clearLook, lockHtml, lockValue, lookHtml, lookName, lookOthers } from "./drawer-doors.js";
import { wallsAlong } from "./room-inside.js";
import { arcOf, curveOf, on, pointAt, tape } from "./wall-arc.js";
import { noted, openingHtml, sign, words } from "./drawer-told.js";
import { openingHere } from "./land-sizes.js";
import { BOARD, betweenRooms, indoors, trimOf, trimPieces } from "./opening-styles.js";

const m2 = (v) => number(v, 2);
export const OPENING_NAME = { door: "Door", windowPane: "Window", garageDoor: "Garage door", slidingDoor: "Sliding door", glazing: "Glazed section", free: "Custom-shape window" };

// The corners in a square, [along the wall, up], as on the wall seen from the front.
export const SHAPES = {
  triangle: ["Triangle", [[0, 0], [1, 0], [0.5, 1]]],
  down: ["Triangle, point down", [[0.5, 0], [1, 1], [0, 1]]],
  right: ["Sloped, high on the right", [[0, 0], [1, 0], [1, 1]]],
  left: ["Sloped, high on the left", [[0, 0], [1, 0], [0, 1]]],
  underRight: ["Straight top, deep on the right", [[1, 0], [1, 1], [0, 1]]],
  underLeft: ["Straight top, deep on the left", [[0, 0], [1, 1], [0, 1]]],
};
const ownForms = new WeakMap();   // the drawing at hand → { the id of a window: the shape of its own that it had }
/** The key in SHAPES, or "own". The corners may start anywhere and go either way round, and are saved in whole centimetres. */
export function formName(form) {
  const P = points(form); if (P.length < 3) return "triangle";
  const r = cell(P), n = P.length, near = (a, b) => Math.abs(a[0] - b[0]) < 0.0051 && Math.abs(a[1] - b[1]) < 0.0051;
  for (const [key, [, S]] of Object.entries(SHAPES)) {
    if (S.length !== n) continue; const Q = S.map(([u, v]) => [r.u0 + u * (r.u1 - r.u0), r.v0 + v * (r.v1 - r.v0)]);
    for (const way of [1, -1]) for (let i = 0; i < n; i++) if (Q.every((q, j) => near(q, P[(i + way * j + n * n) % n]))) return key;
  }
  return "own";
}
/** A small picture of a shape for a button: width and height in metres decide how wide and how high it is. */
function shapeSvg(form, width, height) {
  const P = points(form), r = cell(P), k = Math.min(28 / width, 22 / height), w = Math.max(6, width * k), h = Math.max(6, height * k), n = (x) => Math.round(x * 10) / 10;
  const at = ([u, v]) => n(16 - w / 2 + (u - r.u0) / (r.u1 - r.u0) * w) + " " + n(13 + h / 2 - (v - r.v0) / (r.v1 - r.v0) * h);
  return `<svg viewBox="0 0 32 26" aria-hidden="true"><path d="M${P.map(at).join("L")}z"/></svg>`;
}
const cm = (v) => say("{n} cm", { n: number(v * 100, v * 100 % 1 ? 1 : 0) });
const WIDTHS = [0.05, 0.07, 0.09, 0.12, 0.15], DEPTHS = [0.05, 0.1, 0.125, 0.15, 0.2, 0.25, 0.3];
const TRIM_NAME = { casing: "Casing", color: "Colour of the casing", sides: "Casing on", ledge: "Drip sill outside", board: "Window sill inside", boardMaterial: "Material of the window sill" };
const trimText = (f, v) => (f === "casing" || f === "board" ? (v ? cm(v) : say(f === "casing" ? "No casing" : "None")) : f === "sides" ? say(v === "both" ? "Both sides" : "The outside only") : f === "ledge" ? say(v ? "Yes" : "No") : f === "boardMaterial" ? say(BOARD[v][0]) : v);
const trimValue = (f, v) => (f === "casing" || f === "board" ? Number(v) : f === "ledge" ? v === "yes" : v);
/** The fields for what is round an opening. own: what is chosen here. whole: what the house has, or null when the fields are about the house. */
function trimFields(own, whole, id, attr, { door = false } = {}) {
  const now = { ...trimOf({}, {}), ...whole, ...own };
  const pick = (f, list) => `<label for="${id}${f}">${esc(say(TRIM_NAME[f]))}<select id="${id}${f}" ${attr}="${f}">${whole ? `<option value=""${f in own ? "" : " selected"}>${esc(say("As the house ({a})", { a: trimText(f, whole[f]) }))}</option>` : ""}${list.map((v) => `<option value="${f === "ledge" ? (v ? "yes" : "no") : v}"${(whole ? f in own : true) && now[f] === v ? " selected" : ""}>${esc(trimText(f, v))}</option>`).join("")}</select></label>`;
  const sizes = (f, L) => [...new Set([0, ...L, ...(now[f] ? [now[f]] : [])])].sort((a, b) => a - b);
  return `<div class="rtpar">${pick("casing", sizes("casing", WIDTHS))}${now.casing ? pick("sides", ["outside", "both"]) : ""}</div>
    ${now.casing || now.ledge ? `<label for="${id}color">${esc(say(TRIM_NAME.color))}<input id="${id}color" type="color" style="min-height:44px" ${attr}="color" value="${esc(now.color)}"></label>` : ""}
    ${door ? "" : `<div class="rtpar">${pick("ledge", [false, true])}${pick("board", sizes("board", DEPTHS))}</div>${now.board ? pick("boardMaterial", Object.keys(BOARD)) : ""}`}`;
}
/** Where a new opening goes when another one is close: it moves aside, or becomes narrower when there is less room than its usual width. null: less than 40 cm, or a tap on the other one.
 *  others: the openings of the same wall, L: the length of the wall, s: where it was tapped. All in metres. */
export function roomFor(others, L, s, width) {
  let from = 0, to = L; const gap = 0.06;
  for (const x of others) { const h = x.width / 2; if (Math.abs(x.pos - s) < h) return null; if (x.pos < s) from = Math.max(from, x.pos + h + gap); else to = Math.min(to, x.pos - h - gap); }
  const w = Math.min(width, Math.floor((to - from) * 100 + 1e-6) / 100); if (w < 0.4) return null;
  return { width: w, pos: Math.round(Math.min(Math.max(s, from + w / 2), to - w / 2) * 100) / 100 };
}
export const openingMethods = {
  roomFor,
  /** For the whole house, shown when nothing is selected. */
  trimPanel() {
    if (!this.plan.openings.length) return "";
    return `<details class="rtlv"${this.fold("trim")}><summary>${esc(say("Casings and sills in the whole house"))}</summary><div class="rtfas">${trimFields(this.plan.trim || {}, null, "rtht", "data-tr")}
      <p class="rthj">${esc(say("Applies to every door and window. One that should be different is changed when it is selected. The window sill is measured from the wall into the room."))}</p></div></details>`;
  },
  trimOthers(t) {
    const f = t.dataset.tr, v = trimValue(f, t.value); this.before(); this.plan.trim = { ...this.plan.trim, [f]: v };
    if (!(this.plan.trim.casing || this.plan.trim.ledge || this.plan.trim.board)) this.plan.trim = null;
    this.after(""); this.notify(say("{a}: {b}.", { a: say(TRIM_NAME[f]), b: trimText(f, v) }));
  },
  openingTrim(o, w) {
    const at = indoors(this.plan, w, o), door = doorLik(o.type), same = at[1] === at[-1];
    return `<details class="rtlv"${this.fold("trimone")}><summary>${esc(say(door ? "Casing" : "Casing and sills"))}</summary><div class="rtfas">${trimFields(o.trim || {}, trimOf(this.plan, {}), "rtot-", "data-trone", { door })}
      ${same ? `<p class="rthj">${esc(say(at[1] ? "There is a room on both sides, so a casing is only seen when both sides are chosen." : "There is no room beside it yet, so the outside is not known. Draw the room first, or choose both sides."))}</p>` : ""}
      ${o.trim ? `<button type="button" class="rtk" id="rtot-house" data-trhouse="1">${esc(say("As the rest of the house"))}</button>` : ""}</div></details>`;
  },
  trimOne(id, f, value) {
    const o = this.plan.openings.find((x) => x.id === id); if (!o) return;
    const t = { ...o.trim }; if (!f) for (const k in t) delete t[k]; else if (value === "") delete t[f]; else t[f] = trimValue(f, value);
    this.before(); if (Object.keys(t).length) o.trim = t; else delete o.trim; this.after("");
    this.notify(!f ? say("As the rest of the house.") : say("{a}: {b}.", { a: say(TRIM_NAME[f]), b: trimText(f, trimOf(this.plan, o)[f]) }));
  },
  /** The room an opening belongs to: the one it opens into, else the one behind it. */
  openingRoom(o, w) { return this.roomBeside(o, w, o.out) || this.roomBeside(o, w, -o.out); },
  /** "Door between Hall and Kitchen", whichever way it opens, and "Door to Hall" with nothing named on the other side. A number when more of them would be called the same. */
  openingName(o) {
    const own = (x) => String(x.nameLabel || x.name || "").trim();
    if (own(o)) return own(o);
    const pl = this.plan, w = pl.wallList.find((q) => q.id === o.wall), a = say(o.passage ? "Passage" : OPENING_NAME[o.type]), r = w && this.openingRoom(o, w);
    const alike = pl.openings.filter((x) => x.type === o.type && !x.passage === !o.passage && !own(x));
    const beside = (x, wall) => {
      if (!wall || !doorLik(x.type)) return [];
      const front = this.roomBeside(x, wall, 1), back = this.roomBeside(x, wall, -1);
      return front?.nameLabel && back?.nameLabel && front !== back ? [front, back] : [];
    };
    const pair = beside(o, w), called = (l) => l.map((q) => q.nameLabel).sort().join("\n");
    if (pair.length) {
      const same = alike.filter(x => {
        const rooms = beside(x, pl.wallList.find(q => q.id === x.wall));
        return rooms.length && called(rooms) === called(pair);
      });
      const n = same.length > 1 ? " " + (same.findIndex(x => x.id === o.id) + 1) : "";
      const [b, c] = pair.sort((x, y) => pl.room.indexOf(x) - pl.room.indexOf(y));
      return say("{a} between {b} and {c}", { a: a + n, b: say(b.nameLabel), c: say(c.nameLabel) });
    }
    if (!r || !r.nameLabel) return say("{a} {b} in wall {c}", { a, b: alike.findIndex((x) => x.id === o.id) + 1 || "", c: pl.wallList.indexOf(w) + 1 });
    const X = r.p.map((q) => q[0]), Z = r.p.map((q) => q[1]), walls = new Map(pl.wallList.map((q) => [q.id, q]));
    const near = (x, q) => { const at = pointAt(q, x.pos).p; return at[0] > Math.min(...X) - 1 && at[0] < Math.max(...X) + 1 && at[1] > Math.min(...Z) - 1 && at[1] < Math.max(...Z) + 1; };
    const same = alike.filter((x) => { const q = walls.get(x.wall); return x === o || (q && (doorLik(o.type) ? this.openingRoom(x, q)?.nameLabel === r.nameLabel : near(x, q) && this.openingRoom(x, q) === r) && !beside(x, q).length); }), n = same.length > 1 ? " " + (same.findIndex((x) => x.id === o.id) + 1) : "";
    return say(doorLik(o.type) ? "{a} to {b}" : "{a} in {b}", { a: a + n, b: say(r.nameLabel) });
  },
  openingText(o) {
    return `${this.openingName(o)}: ${m2(o.width)} × ${m2(o.height)} m` + (!doorLik(o.type) ? say(", {a} m above the floor", { a: m2(o.sill) }) : "") + (o.ent && !o.passage ? say(", with sensor") : "") + words(o);
  },
  sensorChoice(picked, port, opening) {
    const h = this.k._hassLive || this.k._hass, S = (h && h.states) || {};
    const itemList = Object.keys(S).filter((e) => { const dc = (S[e].attributes || {}).device_class || ""; return e.startsWith("binary_sensor.") ? /^(door|window|opening|garage_door)$/.test(dc) : port && e.startsWith("cover.") && /^(garage|gate|door)$/.test(dc); }).sort();
    const plan = this.plan, items = plan && itemsOf(this), used = new Map();
    for (const q of plan?.openings || []) if (q !== opening && q.ent) used.set(q.ent, this.openingName(q));
    for (const q of Object.values(items || {})) if (q?.ent || q?.entity || q?.entity_id) used.set(q.ent || q.entity || q.entity_id, q.nameLabel || q.name || say(q.type));
    const row = opening && !picked && unlinked({ ...plan, items }, h || {}).find(r => r.group === "openings" && r.id === opening.id);
    const score = e => row?.suggestions.find(s => s.id === e)?.score || 0;
    const label = e => S[e]?.attributes?.friendly_name || e;
    itemList.sort((a,b) => Number(used.has(a))-Number(used.has(b)) || score(b)-score(a) || byName(label(a),label(b)));
    const note = e => used.has(e) ? say("already in: {a}", { a: used.get(e) }) : row?.safe === e ? say("Suggestion") : "";
    if (picked && !itemList.includes(picked)) itemList.unshift(picked);
    return `<option value="">No sensor</option>` + itemList.map((e) => `<option value="${esc(e)}"${e === picked ? " selected" : ""}>${esc([label(e),note(e)].filter(Boolean).join(" · "))}</option>`).join("");
  },
  // The room on one side of the wall, at the opening: d = 1 where you stand when the wall is seen from the front, -1 behind it.
  roomBeside(o, w, d) {
    const s = w.t / 2 + 0.2, { p, n } = pointAt(w, o.pos), q = [p[0] + n[0] * s * d, p[1] + n[1] * s * d]; return this.plan.room.find((x) => (x.storey || 0) === (w.storey || 0) && inside(q, x.p));
  },
  // Which room it opens into. Right and left of the wall are only for a wall with the same on both sides.
  openingSides(o, w) {
    const at = (d) => { const r = this.roomBeside(o, w, d); return r ? say("Into {a}", { a: r.nameLabel ? say(r.nameLabel) : say("the room") }) : say("Outwards"); };
    const right = at(1), left = at(-1); return right === left ? null : [right, left];
  },
  /** From the walls on both sides to the edges of the opening, as measured with a tape: { start, end } in metres, or null without a room. Between two rooms: in the one it opens into. */
  toCorners(o, w) {
    const d = this.roomBeside(o, w, o.out) ? o.out : -o.out, r = this.openingRoom(o, w), c = r && wallsAlong(w, o.pos, r.p, this.vg()); if (!c) return null;
    const { k, half } = tape(w, d, o.width); return { start: (o.pos - half - c.start) * k, end: (c.end - o.pos - half) * k, corner: c, side: d, k, half };
  },
  cornerFields(o, w) {
    const c = this.toCorners(o, w); if (!c) return `<p class="rthj">${esc(say("There is no corner to measure from: no room meets this wall here. Draw the room first, or measure to the middle."))}</p>`;
    const x = w.b[0] - w.a[0], z = w.b[1] - w.a[1], flat = Math.abs(x) >= Math.abs(z), names = flat ? ["To the corner on the left (m)", "To the corner on the right (m)"] : ["To the corner above (m)", "To the corner below (m)"];
    return `<div class="rtpar">${((flat ? x : z) > 0 ? ["start", "end"] : ["end", "start"]).map((k, i) => `<label for="rtoc-${k}">${names[i]}<input id="rtoc-${k}" data-ov="${k}" inputmode="decimal" value="${esc(m2(c[k]))}" autocomplete="off"></label>`).join("")}</div>
        <p class="rthj">${esc(say(arcOf(w) ? "Measure in the room, along the round wall, from the corner to the edge of the opening." : "Measure in the room, from the corner to the edge of the opening."))}</p>`;
  },
  /** The two measures in the drawing: from each corner of the room to the edge of the opening, with a mark at both ends. put(text, spots) writes a measure where there is room. */
  openingMeasures(x, o, colour, put) {
    const w = this.plan.wallList.find((q) => q.id === o.wall), c = w && this.toCorners(o, w); if (!c) return;
    const curve = curveOf(w), off = c.side * w.t / 2, way = (s) => on(curve, s).n.map((v) => v * c.side);
    const at = (s, px) => { const q = on(curve, s), p = this.toSk([q.p[0] + q.n[0] * off, q.p[1] + q.n[1] * off]); return [p[0] + q.n[0] * c.side * px, p[1] + q.n[1] * c.side * px]; };
    const line = (...P) => { x.beginPath(); P.forEach((p, i) => (i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]))); x.stroke(); };
    x.save(); x.lineCap = "butt"; x.setLineDash([]);
    for (const [k, from, to] of [["start", c.corner.start, o.pos - c.half], ["end", o.pos + c.half, c.corner.end]]) {
      if (c[k] < 0.005) continue;
      x.strokeStyle = colour; x.lineWidth = 2;   // put() writes with other ones
      const parts = curve.turn ? Math.max(2, Math.ceil(Math.abs((to - from) / curve.radius) / 0.1)) : 1; line(...Array.from({ length: parts + 1 }, (_, i) => at(from + (to - from) * i / parts, 10))); for (const s of [from, to]) line(at(s, 4), at(s, 16));
      const t = `${sign(o, "pos")}${m2(c[k])} m`, width = x.measureText(t).width; put(t, [0.5, 0.3, 0.7].map((q) => { const s = from + (to - from) * q, n = way(s); return at(s, 18 + Math.abs(n[0]) * width / 2 + Math.abs(n[1]) * 6); }));
    }
    x.restore();
  },
  openingPanel(f, o, ow) {
    const pl = this.plan, into = this.openingSides(o, ow);
      const fo = !doorLik(o.type), thing = say(o.passage ? "the passage" : o.type === "garageDoor" ? "the garage door" : fo ? "the window" : "the door"), wi = pl.wallList.indexOf(ow);
      f.innerHTML = `${this.selectedHead(this.openingName(o))}
        ${this.cornerFields(o, ow)}
        <div class="rtpar"><label for="rtob">Width (m)<input id="rtob" data-ov="width" inputmode="decimal" value="${esc(m2(o.width))}" autocomplete="off"></label>
        <label for="rtoh">Height (m)<input id="rtoh" data-ov="height" inputmode="decimal" value="${esc(m2(o.height))}" autocomplete="off"></label></div>
        <div class="rtpar"><label for="rtot">Type<select id="rtot" data-ov="type">${Object.entries(OPENING_NAME).map(([v, t]) => `<option value="${v}"${v === o.type ? " selected" : ""}>${t}</option>`).join("")}</select></label>
        <label for="rtop">${esc(say("To the middle of {a} (m)", { a: thing }))}<input id="rtop" data-ov="pos" inputmode="decimal" value="${esc(m2(o.pos))}" autocomplete="off"></label></div>
        ${fo ? `<div class="rtpar"><label for="rtos">Sill (m)<input id="rtos" data-ov="sill" inputmode="decimal" value="${esc(m2(o.sill))}" autocomplete="off"></label></div>` : ""}
        ${openingHtml(o)}${this.reachText(o, ow)}${o.type === "free" ? this.shapeChoice(o, ow) : ""}
        ${o.type === "door" ? `<label for="rtopa">${esc(say("In the opening"))}<select id="rtopa" data-ov="passage">${[["", "A door"], ["wall", "No door, wall above"], ["ceiling", "No door, open to the ceiling"]].map(([v, t]) => `<option value="${v}"${v === (o.passage || "") ? " selected" : ""}>${esc(say(t))}</option>`).join("")}</select></label>` : ""}
        ${o.passage ? "" : `<label for="rtou">Opens to<select id="rtou" data-ov="out"><option value="1"${o.out === 1 ? " selected" : ""}>${into ? esc(into[0]) : "Right of the wall"}</option><option value="-1"${o.out === -1 ? " selected" : ""}>${into ? esc(into[1]) : "Left of the wall"}</option></select></label>
        <label for="rtoe">Sensor in HA<select id="rtoe" data-ov="ent">${this.sensorChoice(o.ent, o.type === "garageDoor", o)}</select></label>`}
        ${o.passage ? "" : `<details class="rtlv"${this.fold("openinglook")}><summary>${esc(say("Appearance"))}${lookName(o) ? `<small>${esc(say(lookName(o)))}</small>` : ""}</summary><div class="rtfas">
        ${o.type === "garageDoor" ? `<div class="rtpar"><label for="rtogp">Panels<input id="rtogp" data-ov="panels" inputmode="numeric" value="${esc(String(o.panels ?? GATE_STD.panels))}" autocomplete="off"></label>
        <label for="rtogd">Goes below the floor (m)<input id="rtogd" data-ov="down" inputmode="decimal" value="${esc(m2(o.down ?? GATE_STD.down))}" autocomplete="off"></label></div>
        <label for="rtogf">Place in the wall<select id="rtogf" data-ov="flush"><option value=""${o.flush ? "" : " selected"}>In the middle</option><option value="1"${o.flush ? " selected" : ""}>Flush with the outside</option></select></label>${lockHtml(this, o, ow)}` : ""}
        ${o.type === "windowPane" || o.type === "glazing" ? `<div class="rtpar">${["Vertical muntins", "Horizontal muntins"].map((t, i) => `<label for="rtosp${i}">${t}<select id="rtosp${i}" data-ov="muntins${i}">${[0, 1, 2, 3, 4, 5, 6].map((n) => `<option value="${n}"${n === ((o.muntins || [0, 0])[i]) ? " selected" : ""}>${n}</option>`).join("")}</select></label>`).join("")}</div>` : ""}
        ${o.type === "windowPane" ? `<label for="rtog">Hinge<select id="rtog" data-ov="hingeSide"><option value="peak"${o.hingeSide === "peak" ? " selected" : ""}>Top-hung</option><option value="side"${o.hingeSide === "side" ? " selected" : ""}>Side-hung</option></select></label>` : ""}
        ${lookHtml(this, o, ow)}</div></details>`}
        ${this.openingTrim(o, ow)}
        <details class="rtlv"${this.fold("wallface")}><summary>${esc(say("Doors and windows in the wall"))}<small>${pl.openings.filter((q) => q.wall === ow.id).length}</small></summary><div class="rtfas">${this.rvHtml(ow)}</div></details>
        <p class="rthj">${esc([say("In wall {n} ({a} m).", { n: wi + 1, a: m2(this.lengthM(ow)) }), say("The middle is measured from the start of the wall."), ...(o.passage ? [] : [say(into ? "The arc in the drawing shows which way {a} opens." : "Right and left are as seen from the start of the wall towards the end; the arc in the drawing shows which way {a} opens.", { a: thing }), say("With a sensor, {a} opens in 3D when the sensor is on.", { a: thing })])].join(" "))}</p>
        <button type="button" class="rtk" data-rt="tabort">${esc(say("Remove {a}", { a: thing }))}</button>`;
    for (const b of f.querySelectorAll("[data-shape],[data-trhouse]")) b.onclick = () => {
      if (!b.dataset.trhouse) return this.shapeChosen(o.id, b.dataset.shape);
      this.trimOne(o.id); const s = this.dlg.querySelector("#rtot-casing"); if (s) s.focus({ preventScroll: true });
    };
  },
  /** In a room that is open to the floor above, in a gable and in a wall that leans a window can go on up: how far. */
  reachText(o, w) {
    const { top, why } = tallLimit(this.plan, o, w), usual = ceilingOf(bodyIn(this.plan, w), w.storey), text = { top: "The top of the wall leans. Here a window can reach {n} m above the floor.", roof: "The wall goes on up to the roof. Here a window can reach {n} m above the floor." }[why] || "The room is open above, so this window can reach {n} m above the floor.";
    return top > usual + 0.001 || why === "top" ? `<p class="rthj">${esc(say(text, { n: m2(top - 0.05) }))}</p>` : "";
  },
  // A shape that is not in the list is a choice of its own, and stays one after another shape was tried, until the drawing is closed.
  shapeChoice(o, w) {
    const now = formName(o.form), here = this.roomBeside(o, w, 1), own = now === "own" ? o.form : (ownForms.get(this.plan) || {})[o.id];
    const L = [...Object.entries(SHAPES).map(([key, [nameLabel, S]]) => [key, nameLabel, S]), ...(own ? [["own", "Custom shape", own]] : [])];
    return `<p id="rtofo">${esc(say("Shape"))}</p><div class="rtformer" role="group" aria-labelledby="rtofo">${L.map(([key, nameLabel, S]) => `<button type="button" class="rtk" id="rtofo-${key}" data-shape="${key}" aria-pressed="${key === now}">${shapeSvg(S, o.width, o.height)}${esc(say(nameLabel))}</button>`).join("")}</div><p class="rthj">${esc(here ? say("The shapes are shown as seen from inside {a}.", { a: here.nameLabel || say("the room") }) : say("The shapes are shown as seen from outside."))}</p>`;
  },
  shapeChosen(id, key) {
    const o = this.plan.openings.find((x) => x.id === id), own = ownForms.get(this.plan) || {}, now = o && formName(o.form), form = key === "own" ? own[id] : (SHAPES[key] || [])[1];
    if (!form || key === now) return; if (now === "own") ownForms.set(this.plan, { ...own, [id]: o.form });
    this.before(); o.form = formScale(form, o.width, o.height, o.sill); this.after(""); this.notify(this.openingText(o) + ".");
  },
  /** The fields that only a garage door has. */
  gateOthers(t, o, w) {
    const f = t.dataset.ov, pick = f === "flush" || f === "lock", x = f === "flush" ? !!t.value : f === "lock" ? lockValue(this, t.value, o, w) : num(t.value); if (!pick && !Number.isFinite(x)) { t.setAttribute("aria-invalid", "true"); return this.notify("Enter the size in metres, for example 0.9.", true); }
    t.removeAttribute("aria-invalid"); const n = this.normOpening({ ...o, [f]: x }, w); if (!n) return;
    this.before(); for (const k in GATE_STD) delete o[k]; Object.assign(o, n); this.after("");
    this.notify(this.openingText(o) + "." + (!pick && Math.abs((n[f] ?? 0) - x) > 0.005 ? " " + say("The size was adjusted so the opening fits within the wall and below the ceiling.") : ""));
  },
  openingOthers(t, id) {
      const pl = this.plan, o = pl.openings.find((x) => x.id === id), w = o && pl.wallList.find((x) => x.id === o.wall); if (!o || !w) return;
      if (t.dataset.ov in GATE_STD) return this.gateOthers(t, o, w);
      if (lookOthers(this, t, o, w)) return;
      const f = t.dataset.ov, fresh = Object.assign({}, o);
      if (f === "type") { delete fresh.passage; delete fresh.muntins; delete fresh.form; clearLook(fresh, { type: t.value }); if (!OPENING_STD[t.value]) return; if (o.type === "free" && formName(o.form) === "own") ownForms.set(pl, { ...ownForms.get(pl), [id]: o.form }); Object.assign(fresh, openingHere(this.k._hassLive || this.k._hass, t.value, OPENING_STD[t.value], betweenRooms(pl, w, o.pos)), { type: t.value }); if (/^cover\./.test(fresh.ent || "") && t.value !== "garageDoor") fresh.ent = null; }
      else if (f === "muntins0" || f === "muntins1") { fresh.muntins = (o.muntins || [0, 0]).slice(); fresh.muntins[+f.slice(-1)] = Number(t.value); }
      else if (f === "out") fresh.out = Number(t.value) === -1 ? -1 : 1;
      else if (f === "hingeSide") fresh.hingeSide = t.value === "side" ? "side" : "peak";
      else if (f === "passage") { if (t.value) fresh.passage = t.value; else delete fresh.passage; }
      else if (f === "ent") fresh.ent = t.value || null;
      else { const x = num(t.value); if (!Number.isFinite(x)) { t.setAttribute("aria-invalid", "true"); return this.notify("Enter the size in metres, for example 0.9.", true); }
        if (f === "start" || f === "end") { const c = this.toCorners(o, w); if (!c) return; fresh.pos = f === "start" ? c.corner.start + x / c.k + c.half : c.corner.end - x / c.k - c.half; } else fresh[f] = x; }
      t.removeAttribute("aria-invalid");
      const shape = SHAPES[o.type === "free" && f === "width" && formName(o.form)]; if (shape) fresh.form = shape[1].map((q) => q.slice());   // from the shape itself, not from its rounded corners
      let n = this.normOpening(fresh, w);
      if (n && f === "type" && this.collision(n)) n = this.normOpening({ ...fresh, width: o.width, pos: o.pos }, w);   // the usual width of the new type has no room here: it keeps the one it has
      if (!n || this.collision(n)) { this.drawSide(); return this.notify(n ? "The opening would then run into another door or window on the same wall. The measurement is unchanged." : "The wall is too short for that size.", true); }
      const size = f === "start" || f === "end" ? "pos" : f, just = ["width", "height", "sill", "pos"].includes(size) && Math.abs(n[size] - fresh[size]) > 0.005, why = whyLower(pl, fresh, n, w);
      const gone = f === "type" && o.ent && !n.ent ? o.ent : "";   // what opened a garage door does not open a door
      this.before(); if (f === "type") clearLook(o); Object.assign(o, just ? n : noted(n, [size])); if (!n.passage) delete o.passage; this.after("");
      this.notify(this.openingText(o) + "." + (gone ? " " + say("It is no longer linked to {a}.", { a: gone }) : "") + (why ? " " + say(why) : just ? " " + say("The size was adjusted so the opening fits within the wall and below the ceiling.") : ""));
      return;
  },
  /** The casing beside the opening, and the sills, seen from above. */
  trimDraw(x, o, A, L, ux, uy, colour) {
    const pl = this.plan, w = pl.wallList.find((q) => q.id === o.wall); if (!w || !(pl.trim || o.trim)) return;
    const s0 = o.pos - o.width / 2, s1 = o.pos + o.width / 2, k = L / o.width, at = (s, d) => [A[0] + ux * (s - s0) * k - uy * d * k, A[1] + uy * (s - s0) * k + ux * d * k];
    x.strokeStyle = colour; x.lineWidth = 1.5;
    for (const { kind, side, q, d0, d1 } of trimPieces(pl, w, o, pl.openings.filter((v) => v.wall === w.id), wantsUp(pl, o, w) ? o.sill + o.height + 0.3 : ceilingOf(bodyIn(pl, w), w.storey))) {
      const S = q.map((v) => v[0]), a = Math.min(...S), b = Math.max(...S); if (kind === "casing" && b > s0 + 0.001 && a < s1 - 0.001) continue;   // what is above or below the opening
      x.beginPath(); [[a, d0], [b, d0], [b, d1], [a, d1]].forEach(([s, d], i) => { const p = at(s, d * side); i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]); }); x.closePath(); x.stroke();
    }
  },
  openingDraw(x, o, A, B, bw, isIt, RF) {
    const L = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, ux = (B[0] - A[0]) / L, uy = (B[1] - A[1]) / L, nx = -uy * o.out, fresh = ux * o.out, colour = isIt ? RF.current : "#c4cfdc";
      x.lineCap = "butt"; x.strokeStyle = RF.bg; x.lineWidth = bw + 2; x.beginPath(); x.moveTo(A[0], A[1]); x.lineTo(B[0], B[1]); x.stroke();
      this.trimDraw(x, o, A, L, ux, uy, colour);
      x.strokeStyle = colour;
      if (o.passage) {   // the wall above is dashed, as on a builder's drawing; the ends of the wall are whole lines
        const k = Math.max(2, bw / 2 - 1), side = (sd) => [[A[0] - uy * k * sd, A[1] + ux * k * sd], [B[0] - uy * k * sd, B[1] + ux * k * sd]], [p, q] = [side(1), side(-1)];
        x.lineWidth = 2; x.beginPath(); for (const i of [0, 1]) { x.moveTo(p[i][0], p[i][1]); x.lineTo(q[i][0], q[i][1]); } x.stroke();
        if (o.passage === "wall") { x.lineWidth = 1.5; x.setLineDash([4, 3]); x.beginPath(); for (const r of [p, q]) { x.moveTo(r[0][0], r[0][1]); x.lineTo(r[1][0], r[1][1]); } x.stroke(); x.setLineDash([]); }
      } else if (o.type === "garageDoor") {
        x.lineWidth = 4; x.beginPath(); x.moveTo(A[0], A[1]); x.lineTo(B[0], B[1]); x.stroke();
        x.lineWidth = 1.5; x.setLineDash([4, 3]); x.strokeRect(Math.min(A[0], B[0] - nx * 14), Math.min(A[1], B[1] - fresh * 14), Math.abs(B[0] - A[0] - nx * 14), Math.abs(B[1] - A[1] - fresh * 14)); x.setLineDash([]);
      } else if (o.type === "slidingDoor") {
        const M = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2];
        x.lineWidth = 2.5; x.beginPath(); x.moveTo(A[0], A[1]); x.lineTo(M[0] + ux * 4, M[1] + uy * 4); x.moveTo(M[0] - ux * 4 + nx * 5, M[1] - uy * 4 + fresh * 5); x.lineTo(B[0] + nx * 5, B[1] + fresh * 5); x.stroke();
      } else if (o.type === "door") {
        const turned = o.handle === "start", [P, way] = turned ? [B, -1] : [A, 1];   // the hinges are where the handle is not
        x.lineWidth = 3; x.beginPath(); x.moveTo(P[0], P[1]); x.lineTo(P[0] + nx * L, P[1] + fresh * L); x.stroke();
        const a0 = Math.atan2(way * uy, way * ux), a1 = Math.atan2(fresh, nx), d = ((a1 - a0 + 3 * Math.PI) % (2 * Math.PI)) - Math.PI;
        x.lineWidth = isIt ? 2.5 : 1.5; x.setLineDash(isIt ? [] : [4, 3]); x.beginPath(); x.arc(P[0], P[1], L, a0, a1, d < 0); x.stroke(); x.setLineDash([]);
      } else {
        const k = Math.max(2, bw / 2 - 1);
        x.lineWidth = 2; x.beginPath(); for (const sd of [1, -1]) { x.moveTo(A[0] - uy * k * sd, A[1] + ux * k * sd); x.lineTo(B[0] - uy * k * sd, B[1] + ux * k * sd); } x.stroke();
        x.lineWidth = 1.5; x.beginPath(); x.moveTo(A[0], A[1]); x.lineTo(B[0], B[1]); x.stroke();
      }
      if (o.ent && !o.passage) { const c = [(A[0] + B[0]) / 2 + nx * 12, (A[1] + B[1]) / 2 + fresh * 12]; x.fillStyle = RF.bg; x.lineWidth = 2; x.beginPath(); x.arc(c[0], c[1], 4.5, 0, 7); x.fill(); x.stroke(); }
  },
};
