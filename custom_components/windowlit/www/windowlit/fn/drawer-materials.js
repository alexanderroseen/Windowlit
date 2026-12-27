
import { esc } from "../overview.js";
import { FACADES, FLOOR_MAT, outerWalls } from "./planbuild-materials.js";
import { bodyOf, isApartment } from "./planbuild.js";
import { say } from "./lang.js";
import { floorHtml, sidesHtml, surfaceClick, surfaceField } from "./drawer-surfaces.js";
import { jointsField, jointsHtml } from "./drawer-edges.js";
import { glassField, glassHtml } from "./drawer-doors.js";
export * as surf from "./drawer-surfaces.js";
export * as edges from "./drawer-edges.js";
export * as doors from "./drawer-doors.js";

const PICTURE = { "": "M4 4h24v18H4z", panel: "M4 4h24v18H4z M10 4v18 M16 4v18 M22 4v18", lap: "M4 4h24v18H4z M4 8.5h24 M4 13h24 M4 17.5h24", brick: "M4 4h24v18H4z M4 10h24 M4 16h24 M12 4v6 M20 4v6 M8 10v6 M16 10v6 M24 10v6 M12 16v6 M20 16v6",
  puts: "M4 4h24v18H4z M8 9h2 M15 8h2 M22 10h2 M11 14h2 M19 15h2 M7 18h2 M15 19h2 M24 18h1", stone: "M4 4h24v18H4z M4 11l9-1 8 2 7-1 M4 17l7-1 10 1 7-1 M13 4v6 M21 12v5 M10 11v5 M16 17v5 M23 4v7" };
const COLOURS = [["#8b2f24", "Falu red"], ["#f1eee6", "White"], ["#e2c078", "Yellow"], ["#9aa0a4", "Grey"], ["#3a4a44", "Dark green"], ["#2c2d2f", "Black"]];
const common = (walls, f) => (walls.length && walls.every((w) => f(w) === f(walls[0])) ? f(walls[0]) : null);
/** The walls the choice is about: those marked, else the selected one, else every outer wall. */
function wallsOf(rt, w) { const pl = rt.plan; return rt.facadePick ? pl.wallList.filter((x) => rt.facadePick.has(x.id)) : w ? [w] : outerWalls(pl); }
/** Facade: what the walls are made of and their colour, for the selected wall, several that are marked, or the whole house when nothing is selected. */
export function facadePanel(rt, w = null) {
  if (w?.glass && w.side !== "neighbour" && !rt.facadePick) return glassHtml(w);   // it has no facade and no paint
  const pl = rt.plan, picking = !!rt.facadePick, walls = wallsOf(rt, w); if (!w && !picking && (isApartment(pl) || !walls.length)) return "";
  const now = common(walls, (x) => x.facade || ""), colour = common(walls, (x) => (x.facade ? x.colour || FACADES[x.facade][1] : "")), off = !walls.length, any = walls.some((x) => x.facade);
  const title = picking ? say(walls.length === 1 ? "Facade of 1 marked wall" : "Facade of {n} marked walls", { n: walls.length }) : say(w ? "Facade of the wall" : "Facade of the whole house");
  const kinds = [["", "Regular wall"], ...Object.entries(FACADES).map(([k, [n]]) => [k, n])];
  const chosen = kinds.find(([k]) => k === now), fold = (id, title, inner, small = "") => `<details class="rtlv"${rt.fold ? rt.fold(id) : ""}><summary>${title}${small ? `<small>${esc(say(small))}</small>` : ""}</summary>${inner}</details>`;
  const own = `<div class="rtfas">${picking ? `<p id="rtfal" role="status"><b>${esc(title)}</b></p>` : ""}
    ${picking ? `<p class="rthj">Tap walls in the drawing to mark them. Tap again to take one away. Marked walls stay when you change floor.</p>` : ""}
    <div class="rtformer" role="group" aria-labelledby="rtfal">${kinds.map(([k, n]) => `<button type="button" class="rtk" id="rtfas-${k || "none"}" data-fas="kind:${k}" aria-pressed="${!off && now === k}"${off ? ' aria-disabled="true"' : ""}><svg viewBox="0 0 32 26" aria-hidden="true"><path d="${PICTURE[k]}"/></svg>${n}</button>`).join("")}</div>
    ${any ? `<p id="rtfac">Colour of the facade</p><div class="rtrad" role="group" aria-labelledby="rtfac">${COLOURS.map(([c, n]) => `<button type="button" class="rtk rtfarg" id="rtfas-${c.slice(1)}" data-fas="colour:${c}" aria-pressed="${colour === c}" aria-label="${n}" title="${n}"><i style="background:${c}"></i></button>`).join("")}</div>
    <label for="rtvfc">Custom colour<input id="rtvfc" type="color" style="min-height:44px" data-fasc="1" value="${esc(colour || FACADES.puts[1])}"></label>` : ""}
    ${jointsHtml(pl, walls)}
    <div class="rtrad">${w ? `<button type="button" class="rtk" id="rtfas-all" data-fas="all">Same on the whole house</button>` : ""}${picking ? `<button type="button" class="rtk" id="rtfas-done" data-fas="done">Done</button>` : `<button type="button" class="rtk" id="rtfas-pick" data-fas="pick">Choose several walls …</button>`}</div></div>`;
  if (picking) return own;
  const sides = w ? sidesHtml(rt, w) : "", n = w ? (w.inside || []).length : 0;
  return (w ? glassHtml(w) : "") + fold("facade", `<span id="rtfal">${esc(say(w ? "Facade" : "Facade of the whole house"))}</span>`, own, chosen ? chosen[1] : "") + (sides ? fold("sides", `<span>${esc(say("The wall towards the rooms"))}</span>`, sides, n ? String(n) : "") : "");
}
const count = (n) => say(n === 1 ? "1 wall" : "{n} walls", { n });
function paint(rt, walls, change, message) { if (!walls.length) return rt.notify("Mark a wall first."); rt.before(); walls.forEach(change); rt.after(""); rt.drawSide(); rt.draw(); rt.notify(message); }
const selectedWall = (rt) => { const v = rt.selected; return v && v.type === "wall" ? rt.plan.wallList.find((x) => x.id === v.id) || null : null; };
export function facadeColour(rt, c, field) { const chosen = wallsOf(rt, selectedWall(rt)); if (field && (surfaceField(rt, field) || jointsField(rt, field, chosen) || glassField(rt, field, selectedWall(rt)))) return; const walls = chosen.filter((x) => x.facade); paint(rt, walls, (x) => { x.colour = c; }, say("The colour of the facade is changed on {a}.", { a: count(walls.length) })); }
export function facadeClick(rt, what) {
  if (surfaceClick(rt, what)) return;
  const [a, v] = [what.split(":")[0], what.slice(what.indexOf(":") + 1)], w = selectedWall(rt), walls = wallsOf(rt, w);
  if (a === "pick") { rt.chooseTools("choose"); rt.facadePick = new Set(w ? [w.id] : []); rt.selected = null; rt.drawSide(); rt.draw(); rt.dlg.querySelector("#rtfas-done")?.focus({ preventScroll: true }); return rt.notify("Tap the walls in the drawing."); }
  if (a === "done") { rt.facadePick = null; rt.drawSide(); rt.draw(); rt.dlg.querySelector("#rtfas-pick")?.focus({ preventScroll: true }); return rt.notify("The facade is chosen."); }
  if (a === "colour") return facadeColour(rt, v);
  // a new material keeps a colour that was chosen, not the one that came with the old material
  if (a === "kind") return paint(rt, walls, (x) => { if (FACADES[v]) x.facade = v; else { delete x.facade; delete x.colour; } }, FACADES[v] ? say("{a} on {b}.", { a: say(FACADES[v][0]), b: count(walls.length) }) : say("Regular wall on {b}.", { b: count(walls.length) }));
  if (a === "all" && w) { const body = bodyOf(rt.plan, w), all = outerWalls(rt.plan, (x) => bodyOf(rt.plan, x) === body); paint(rt, all, (x) => { if (w.facade) x.facade = w.facade; else delete x.facade; if (w.facade && w.colour) x.colour = w.colour; else delete x.colour; }, say("The same facade on {a}.", { a: count(all.length) })); }
}
/** A tap in the drawing while walls are being marked. */
export function facadeMark(rt, t) {
  const o = t && t.type === "opening" && rt.plan.openings.find((x) => x.id === t.id), id = t && t.type === "wall" ? t.id : o && o.wall; if (!id) return rt.modeKey("Tap a wall.", true);
  const P = rt.facadePick, on = !P.has(id); if (on) P.add(id); else P.delete(id); rt.drawSide(); rt.draw();
  rt.modeKey(say(on ? "Wall {n} is marked." : "Wall {n} is not marked.", { n: rt.plan.wallList.findIndex((x) => x.id === id) + 1 }), true);
}
export const groupRoom = (r, room) => { const groups = [...new Set(room.map((q) => q.group).filter(Boolean))]; return `<label for="rtrgr">Goes with (optional)<input id="rtrgr" data-rv="group" list="rtrgl" maxlength="60" value="${esc(r.group || "")}" autocomplete="off"></label><datalist id="rtrgl">${groups.map((g) => `<option value="${esc(g)}">`).join("")}</datalist>
  <p class="rthj">Rooms with the same name under "Goes with" become a button in 3D.</p>`; };
export const matRoom = (r, room, picking) => `<label for="rtrgm">Floor<select id="rtrgm" data-rv="golvmat">${Object.entries(FLOOR_MAT).map(([k, [n]]) => `<option value="${k}"${(r.floor_mat || "parquet") === k ? " selected" : ""}>${n}</option>`).join("")}</select></label>
  ${floorHtml(r, picking)}`;

export function matOthers(rt, t, o) {
  const d = t.dataset; let m;
  rt.before();
  if (d.rv === "group") { const g = t.value.trim().slice(0, 60); if (g) o.group = g; else delete o.group; m = g ? say("The room goes with {a}.", { a: g }) : "The room is not connected to anything."; }
  else { if (t.value === "parquet") delete o.floor_mat; else o.floor_mat = t.value; m = say("Floor: {a}.", { a: say(FLOOR_MAT[t.value][0]) }); }
  rt.after(""); rt.drawSide(); rt.draw(); rt.notify(m);
}
