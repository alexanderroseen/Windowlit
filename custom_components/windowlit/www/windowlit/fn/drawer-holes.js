/* The drawing tool: a hole in the floor of a room upstairs, so that the room is open to the one below. In the panel of the room: draw one by its corners, or write how large it is and it comes in the middle.
   The corners of each can be written, and what cannot be built is said there. What a hole does to the floor is counted in floor-holes.js. rt = the drawing tool, rt.holePart: the room somebody draws a hole in. */
import { esc, number } from "../overview.js";
import { say } from "./lang.js";
import { num } from "./opening-type.js";
import { inside, surface } from "./planbuild.js";
import { HOLES, LEAST, NARROW, holeFault, holesOf } from "./floor-holes.js";

const { abs, max, min, round } = Math, m2 = (v) => number(v, 2), r3 = (v) => round(v * 1000) / 1000, r2 = (v) => round(v * 100) / 100, USUAL = [2, 1];
const roomOf = (rt) => { const v = rt.selected; return v && v.type === "room" ? rt.plan.room.find((r) => r.id === v.id) || null : null; }, nameOf = (r) => (r.nameLabel ? say(r.nameLabel) : say("the room"));
const focus = (rt, id) => rt.dlg?.querySelector?.("#" + id)?.focus({ preventScroll: true });
const FAULT = {
  under: "There is no floor below this one, so the hole is not built.", balcony: "A balcony has no holes in its floor.", out: "The hole is outside the room, so it is not built.", all: "The holes take the whole floor, so none of them is built.",
  part: "A part of the hole is outside the room. That part is left out.", over: "The hole lies on another hole. They are built as one.", small: "The hole is very narrow. Check its corners.",
};
/** What is wrong with a hole, as a sentence, or "". */
export const faultText = (r, i) => (FAULT[holeFault(r, i)] ? say(FAULT[holeFault(r, i)]) : "");
/** A room that can have holes, or has some that it cannot have. */
export const may = (r) => (r.storey > 0 && r.type !== "balcony") || !!r.holes?.length;

export function html(rt, r) {
  if (!may(r)) return ""; const picking = rt.holePart === r.id && rt.floorPart === r.id, all = r.holes || [], b = rt.holeSize || USUAL, can = r.storey > 0 && r.type !== "balcony";
  const one = (h, i) => { const name = say("Hole {n}", { n: i + 1 }), wrong = faultText(r, i); return `<div class="rtsk" role="group" aria-label="${esc(name)}"><p><b>${esc(name)}</b> ${esc(`${m2(abs(surface(h.p)))} m²`)}</p>${wrong ? `<p class="rthj" id="rthl${i}w">⚠ ${esc(wrong)}</p>` : ""}
    <label for="rthl${i}h">Corners (x; y in metres, one per line)<textarea id="rthl${i}h" data-hol="${i}" rows="4"${wrong ? ` aria-describedby="rthl${i}w"` : ""}>${esc(h.p.map((q) => `${m2(q[0])}; ${m2(q[1])}`).join("\n"))}</textarea></label>
    <div class="rtrad"><button type="button" class="rtk" id="rthl${i}x" data-hol="away:${i}" aria-label="${esc(say("Remove {a}", { a: name }))}">${esc(say("Remove the hole"))}</button></div></div>`; };
  const size = (id, text, v) => `<label for="${id}">${esc(say(text))}<input id="${id}" data-hol="size" inputmode="decimal" autocomplete="off" value="${esc(m2(v))}"></label>`;
  return `<details class="rtlv" id="rthl"${rt.fold("roomholes", picking || !!all.length)}><summary>${esc(say("Hole in the floor"))}<small>${all.length || ""}</small></summary><div class="rtfas">
    <p class="rthj" id="rthlt">${esc(say("There the room is open to the one below. A railing goes round it by itself, and stairs can come up in it."))}</p>${all.map(one).join("")}
    ${!can ? "" : picking ? `<p class="rthj" role="status">${esc(say("Tap the corners of the hole in the drawing, then the first one again."))}</p><div class="rtrad"><button type="button" class="rtk" id="rthl-stop" data-hol="stop">${esc(say("Cancel"))}</button></div>`
      : all.length >= HOLES ? "" : `<div class="rtrad"><button type="button" class="rtk" id="rthl-new" data-hol="new" aria-describedby="rthlt">${esc(say("Draw a hole …"))}</button></div>
    <div class="rtpar">${size("rthl-w", "Width of the hole (m)", b[0])}${size("rthl-d", "Depth of the hole (m)", b[1])}</div><div class="rtrad"><button type="button" class="rtk" id="rthl-mid" data-hol="middle">${esc(say("Make it in the middle of the room"))}</button></div>`}</div></details>`;
}
/** Puts a hole in the room, and says how large it is and what is wrong with it. */
function add(rt, r, p) {
  rt.before(); (r.holes ||= []).push({ p: p.map((q) => q.map(r3)) }); const i = r.holes.length - 1; rt.selected = { type: "room", id: r.id };
  rt.after(say("{a} has a hole in the floor, {b} m².", { a: nameOf(r), b: m2(abs(surface(p))) }) + (faultText(r, i) ? " " + faultText(r, i) : "")); focus(rt, `rthl${i}h`);
}
/** Where a hole of a size goes: round the middle of the room, or the nearest place where all of it is in the room and on no other hole. null when there is none. */
export function spot(r, w, d) {
  const X = r.p.map((q) => q[0]), Z = r.p.map((q) => q[1]), x0 = min(...X), x1 = max(...X), z0 = min(...Z), z1 = max(...Z), mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, out = [];
  for (let x = x0 + w / 2; x <= x1 - w / 2 + 1e-9; x += 0.1) for (let z = z0 + d / 2; z <= z1 - d / 2 + 1e-9; z += 0.1) out.push([x, z]); if (w <= x1 - x0 && d <= z1 - z0) out.push([mx, mz]);
  for (const [x, z] of out.sort((p, q) => (p[0] - mx) ** 2 + (p[1] - mz) ** 2 - (q[0] - mx) ** 2 - (q[1] - mz) ** 2)) {
    const p = [[x - w / 2, z - d / 2], [x + w / 2, z - d / 2], [x + w / 2, z + d / 2], [x - w / 2, z + d / 2]].map((q) => q.map(r2)); if (inside([x, z], r.p) && !holeFault({ ...r, holes: [...(r.holes || []), { p }] }, (r.holes || []).length)) return p;
  }
  return null;
}
const sizes = (rt) => ["rthl-w", "rthl-d"].map((id) => { const t = rt.dlg.querySelector("#" + id), v = t?.value.trim() ? num(t.value) : NaN, ok = v >= NARROW && v <= 50; t?.[ok ? "removeAttribute" : "setAttribute"]("aria-invalid", "true"); return ok ? v : NaN; });
export function click(rt, what) {
  const r = roomOf(rt), [a, i] = what.split(":"); if (!r) return;
  if (a === "away" && r.holes?.[i]) { rt.before(); r.holes.splice(i, 1); if (!r.holes.length) delete r.holes; rt.after(say("The hole is removed.")); return focus(rt, "rthl-new"); }
  if (a === "new") { rt.chooseTools("room"); rt.floorPart = rt.holePart = r.id; rt.drawSide(); rt.draw(); rt.cv?.focus?.({ preventScroll: true }); return rt.modeKey(say("Tap the corners of the hole in the floor of {a}.", { a: nameOf(r) }), true); }
  if (a === "stop") { rt.chooseTools("choose"); rt.drawSide(); rt.draw(); focus(rt, "rthl-new"); return rt.modeKey(say("Cancelled."), true); }
  if (a !== "middle") return; const [w, d] = sizes(rt); if (!(w > 0 && d > 0)) return rt.notify(say("Enter the width and the depth of the hole in metres, at least {a} m.", { a: number(NARROW, 1) }), true);
  rt.holeSize = [w, d]; const p = spot(r, w, d); if (!p) return rt.notify(say("There is no place for a hole of that size in {a}.", { a: nameOf(r) }), true); add(rt, r, p);
}
export function others(rt, t) {
  const r = roomOf(rt), i = t.dataset.hol; if (i === "size") { const s = sizes(rt); if (s.every((v) => v > 0)) rt.holeSize = s; return; } const h = r?.holes?.[i]; if (!h) return;
  const p = rt.sameCorners(rt.readCorner(t.value, LEAST), h.p); if (!p) { t.setAttribute("aria-invalid", "true"); return rt.notify("The corners could not be read: at least three lines of x; y in metres.", true); }
  t.removeAttribute("aria-invalid"); rt.before(); h.p = p.map((q) => q.map(r3)); rt.after(say("Hole {n}", { n: Number(i) + 1 }) + `: ${m2(abs(surface(h.p)))} m².` + (faultText(r, i) ? " " + faultText(r, i) : ""));
}
/** The corners are tapped. */
export function close(rt) {
  const r = rt.plan.room.find((x) => x.id === rt.holePart), p = rt.roomP; if (!r || (r.storey || 0) !== (rt.storey || 0)) { rt.floorPart = rt.holePart = null; return rt.closeRoom(); }
  if (!p || p.length < 3) return rt.modeKey("An area needs at least three corners.", true); if (abs(surface(p)) < LEAST) return rt.modeKey(say("The area is too small."), true);
  const own = p.map((q) => q.slice()); rt.chooseTools("choose"); add(rt, r, own);
}
/** Seen from above: the floor below shows, with a line round it and a cross over it, as on a drawing by an architect. */
export function draw(rt, x, r, RF) {
  for (const h of holesOf(r)) {
    const P = h.p.map((q) => rt.toSk(q)); if (P.length < 3) continue; x.save(); x.beginPath(); P.forEach((q, i) => (i ? x.lineTo(...q) : x.moveTo(...q))); x.closePath(); x.fillStyle = RF.bg; x.fill(); x.strokeStyle = RF.text; x.lineWidth = 1.5; x.stroke(); x.clip();
    const X = P.map((q) => q[0]), Y = P.map((q) => q[1]), b = [min(...X), min(...Y), max(...X), max(...Y)], ends = P.length === 4 ? [[P[0], P[2]], [P[1], P[3]]] : [[[b[0], b[1]], [b[2], b[3]]], [[b[2], b[1]], [b[0], b[3]]]];
    x.setLineDash([5, 4]); x.lineWidth = 1; x.beginPath(); for (const [p, q] of ends) { x.moveTo(...p); x.lineTo(...q); } x.stroke(); x.restore();
  }
}
