/* What is known about the measures, in the drawing tool: the sign ≈ at a room whose size is still a guess, the three answers when a measure and the drawing differ, and what is said about the picture that is drawn on.
   Everything is counted in measure-source.js, measure-choice.js and picture-scale.js. Comes in with drawer-measure.js. */
import { esc, number } from "../overview.js";
import { doorLik } from "./opening-type.js";
import { say } from "./lang.js";
import { cornerName, readMeasured, same } from "./measure-check.js";
import { NOTE, acceptedOf, hasGuess, isGuess, noteCorners, noteWall, noteWritten, sources, withAccepted } from "./measure-source.js";
import { choices } from "./measure-choice.js";
import { checkPicture, readScale } from "./picture-scale.js";
import { insideSize } from "./room-inside.js";
import { whyText } from "./drawer-many.js";
import { allKnown, leftText } from "./drawer-told.js";

const m2 = (v) => number(v, 2), key = (w) => (Array.isArray(w) ? w.join("-") : w), what = (k) => (k.includes("-") ? k.split("-").map(Number) : k), nameOf = (r) => r?.nameLabel || say("a room without a name");
/** What is measured, inside a sentence. */
export const thing = (w) => (w === "width" ? say("the width") : w === "depth" ? say("the depth") : say("corner {a} to corner {b}", { a: cornerName(w[0]), b: cornerName(w[1]) }));
const few = (l) => (l.length > 3 ? say("{a} and {n} more", { a: l.slice(0, 3).join(", "), n: l.length - 3 }) : l.join(", "));

// ---------- guessed ----------
/** sources() of the drawing as it is now, counted again only when something in it is another. */
export function known(rt) {
  const pl = rt.plan, c = rt.knownWas; if (!hasGuess(pl)) return (rt.knownWas = null);
  const k = JSON.stringify([pl.wallList.map((w) => [w.a, w.b, w.t, w.storey]), pl.room.map((r) => [r.p, r.size_from, r.measured, r.written, r.accepted])]); if (c?.k !== k) rt.knownWas = { k, told: sources(pl) }; return rt.knownWas.told;
}
const guessed = (r, S) => (isGuess(r) && S?.rooms.find((x) => x.id === r.id)?.guessed) || [];
/** Before the size of a room in the drawing. That is drawn many times a second while something is pulled, so there it is what the panel counted last. */
export const mark = (rt, r) => (isGuess(r) && guessed(r, rt.knownWas ? rt.knownWas.told : known(rt)).length ? "≈ " : "");
/** After the size of a room in a list, and when it is selected. */
export const words = (rt, r) => (guessed(r, known(rt)).length ? ", " + say("guessed size") : "");
/** Under the fields of a selected room. */
export function guessHtml(rt, r) {
  const G = guessed(r, known(rt)); if (!G.length) return "";
  return `<p class="rthj"><span aria-hidden="true">≈ </span>${esc(say("Guessed: {a}. Measure it and write it here. Pulling a wall does not make it known.", { a: few(G.map(thing)) }))}</p>`;
}
/** In the measuring guide. */
export function houseText(rt) { const S = known(rt), t = roomsText(S, allKnown(rt.plan)); return [t, leftText(rt.plan)].filter(Boolean).join(" "); }
function roomsText(S, rest) { return !S || !S.all ? "" : S.left ? say("Guessed measures left: {n} of {m}. Rooms with ≈ in the drawing have a guessed size.", { n: S.left, m: S.all }) : rest ? say("No measure is a guess any longer.") : ""; }
/** Somebody wrote a measure: the room, the wall or the corners it was written for. Before rt.after(). */
const put = (rt, id, f) => { rt.plan.room = rt.plan.room.map((r) => (r.id === id ? f(r) : r)); };
const wallsOf = (rt, r) => rt.plan.wallList.filter((w) => (w.storey || 0) === (r.storey || 0));
export function wrote(rt, id, w) { put(rt, id, (r) => (readMeasured(r).some((x) => same(x.what, w)) ? r : noteWritten(r, wallsOf(rt, r), [w]))); }
export function wroteWall(rt, id) { rt.plan.room = noteWall(rt.plan.room, rt.plan.wallList, id); }
export function wroteCorners(rt, was, id) { put(rt, id, (r) => noteCorners({ ...r, p: was }, r, wallsOf(rt, r))); }

// ---------- the outline from the map ----------
let Outline = null;
/** One measure corrects all of an outline from the map, while it is all that is drawn: { ok, plan, way, by }, or null. map-outline.js is fetched for such a drawing only. */
function outlineBy(rt, r, w) {
  if (!rt.plan.kept?.outline) return null; if (!Outline) { import("./map-outline.js").then((m) => { Outline = m; if (rt.plan && rt.dlg) rt.drawSide(); }, () => {}); return null; }
  const m = readMeasured(r).find((x) => same(x.what, w)), x = m && Outline.refit(rt.plan, r.id, w, m.m); return x?.ok && x.way !== "none" ? x : null;
}
const outlineText = (x) => (x.way === "eaves" ? say("The outline is from the map and seems to show the roof. Every outside wall is moved in {n} cm.", { n: Math.max(1, Math.round(x.by * 100)) }) : say(x.by > 1 ? "The outline is from the map. All of it is made {n} % larger." : "The outline is from the map. All of it is made {n} % smaller.", { n: number(Math.abs(x.by - 1) * 100, 1) }));

// ---------- three answers ----------
const state = (rt) => ({ walls: rt.plan.wallList, rooms: rt.plan.room, openings: rt.plan.openings });
const MOVE = { right: "Move the right wall", left: "Move the left wall", lower: "Move the lower wall", upper: "Move the upper wall" }, CANNOT = { right: "The right wall cannot be moved.", left: "The left wall cannot be moved.", lower: "The lower wall cannot be moved.", upper: "The upper wall cannot be moved." };
const SIZE = { width: "{a}: the width becomes {b} m", depth: "{a}: the depth becomes {b} m", area: "{a}: the area becomes {b} m²" };
/** What happens to the rest of the drawing, before it is done. */
export function alongText(rt, x) {
  const room = (id) => nameOf(rt.plan.room.find((r) => r.id === id)), kinds = x.follows.openings.map((id) => doorLik(rt.plan.openings.find((o) => o.id === id).type)), doors = kinds.filter(Boolean).length, windows = kinds.length - doors, R = x.follows.rooms.length, at = (l) => few(l.map((q) => say("{b} in {a}", { a: room(q.id), b: thing(q.what) })));
  const n = [R && say("rooms: {n}", { n: R }), doors && say("doors: {n}", { n: doors }), windows && say("windows: {n}", { n: windows })].filter(Boolean).join(", ");
  return [n ? say("Goes along: {a}.", { a: n }) : say("Nothing else changes."), x.sizes.length ? few(x.sizes.map((q) => say(SIZE[q.what], { a: room(q.id), b: m2(q.to) }))) + "." : "", x.breaks.length ? say("No longer right: {a}.", { a: at(x.breaks) }) : "", x.mends.length ? say("Gets right too: {a}.", { a: at(x.mends) }) : "",
    x.apart?.length ? say("The wall in line with it on another floor stays.") : ""].filter(Boolean).join(" ");
}
/** Why a wall cannot be moved, as a sentence. */
export function cannotText(rt, x) {
  const own = { across: "A measure from corner to corner is not decided by one wall. Change the width or the depth.", nowall: "There is no whole wall on that side.", shape: "The room would not get the measure that way." }[x.why];
  return (x.side ? say(CANNOT[x.side]) + " " : "") + (own ? say(own) : whyText(rt, x, true));
}
/** Below a measure that the drawing does not have. */
export function answersHtml(rt, r, w) {
  const W = wallsOf(rt, r), kept = acceptedOf(r, W, w), k = key(w), id = "rtmn-" + k;
  if (kept) return `<p>${esc(say("The difference is kept."))}${kept.note ? " " + esc(kept.note) : ""}</p><button type="button" class="rtk" data-mcb="unkeep" data-what="${k}">${esc(say("Choose again"))}</button>`;
  const x = choices(state(rt), r.id, w); if (!x) return ""; const walls = x.answers.slice(0, 2), one = walls.every((a) => a.why === "across") ? walls.slice(0, 1) : walls;
  const map = outlineBy(rt, r, w); return `<div role="group" aria-label="${esc(say("What should be changed?"))}">${map ? `<button type="button" class="rtk" data-mcb="outline" data-what="${k}" aria-describedby="${id}-map">${esc(say("Correct the whole outline"))}</button><p class="rthj" id="${id}-map">${esc(outlineText(map))}</p>` : ""}${one.map((a) => (a.ok ? `<button type="button" class="rtk" data-mcb="move" data-way="${a.way}" data-what="${k}" aria-describedby="${id}-${a.way}">${esc(say("{a} {n} cm", { a: say(MOVE[a.side]), n: Math.max(1, Math.round(Math.hypot(...a.by) * 100)) }))}</button><p class="rthj" id="${id}-${a.way}">${esc(alongText(rt, a))}</p>` : `<p class="rthj">${esc(cannotText(rt, a))}</p>`)).join("")}
    <label for="${id}">${esc(say("Why it differs (if you like)"))}<input id="${id}" data-mcnote maxlength="${NOTE}" autocomplete="off"></label><button type="button" class="rtk" data-mcb="keep" data-what="${k}">${esc(say("Keep the difference"))}</button></div>`;
}
/** One of the buttons above. false: it is not one of them. */
export function click(rt, b, r) {
  const act = b.dataset.mcb; if (!/^(move|keep|unkeep|outline)$/.test(act)) return false; const w = what(b.dataset.what), W = wallsOf(rt, r);
  if (act === "outline") { const x = outlineBy(rt, r, w); if (!x) { rt.drawSide(); return true; } rt.before(); for (const n of ["wallList", "room", "openings", "kept", "origin"]) rt.plan[n] = x.plan[n]; rt.after(""); rt.notify(say("The whole outline is corrected.") + " " + outlineText(x)); rt.dlg.querySelector(`[data-mc="${key(w)}"]`)?.focus(); return true; }
  if (act === "unkeep") { rt.before(); put(rt, r.id, (q) => withAccepted(q, W, w, null)); rt.after(""); rt.notify(say("The difference is not kept any longer.")); }
  else {
    const x = choices(state(rt), r.id, w, rt.dlg.querySelector("#rtmn-" + key(w))?.value || ""), a = x?.answers.find((q) => q.way === (act === "keep" ? "keep" : b.dataset.way)); if (!a) { rt.drawSide(); return true; }
    if (!a.ok) { rt.drawSide(); rt.notify(cannotText(rt, a), true); return true; }
    rt.before(); rt.plan.wallList = a.walls; rt.plan.room = a.rooms; rt.plan.openings = a.openings; rt.after(""); const q = rt.plan.room.find((y) => y.id === r.id), z = insideSize(q.p, wallsOf(rt, q));
    rt.notify(act === "keep" ? say("The difference is kept.") : [z && say("{a}: {b} × {c} m inside.", { a: nameOf(q), b: m2(z.width), c: m2(z.depth) }), alongText(rt, a)].filter(Boolean).join(" "));
  }
  rt.dlg.querySelector(`[data-mc="${key(w)}"]`)?.focus(); return true;
}

// ---------- the picture ----------
const FEEL = { flat: ["What you draw sideways becomes {a} % too long: {b} cm on {c} m.", "What you draw sideways becomes {a} % too short: {b} cm on {c} m."], upright: ["What you draw up and down becomes {a} % too long: {b} cm on {c} m.", "What you draw up and down becomes {a} % too short: {b} cm on {c} m."] };
/** What the measures in the picture say, as sentences. feet: the home measures in feet, and then it is told for 12 feet. */
export function pictureText(u, feet = false) {
  const x = checkPicture(u, feet ? 3.6576 : 4), size = Math.abs(x.percent) > (x.off || 0) ? say(FEEL[x.way][x.percent > 0 ? 0 : 1], { a: number(Math.abs(x.percent), 1), b: Math.abs(x.cm), c: number(x.on, feet ? 2 : 0) }) : "", way = say("Take one the other way too, along a wall that meets the first one at a right angle."), what = say("Enter the measures of the rooms instead of tracing them, or use a picture taken straight from the front. The drawing is not changed.");
  if (x.state === "none") return ""; if (x.state === "one") return say("One measure cannot prove the scale.") + " " + way; if (x.state === "other") return say("The measures go the same way.") + " " + way;
  if (x.state === "scale") return say("This measure does not have the scale of the picture.") + " " + size + " " + way;
  if (x.state === "right") return say("The picture is right: the scale is the same both ways."); if (x.state === "unsure") return say("No difference is seen, but the measures are too short in the picture to be sure. Zoom in and take longer ones.");
  if (x.state === "stretched") return [say("The picture is stretched."), size, what].join(" ");
  return [x.uneven ? say("The picture is slanted: the scale is not the same all over it.") : say("The picture is slanted: walls at a right angle are {a}° from it in the picture.", { a: number(x.lean, 1) }), x.uneven ? "" : size, what].filter(Boolean).join(" ");
}
/** In the panel of the picture. on: the two points are being tapped. */
export function pictureHtml(u, on, feet) {
  const t = pictureText(u, feet), x = checkPicture(u).state, bad = /^(stretched|slanted|scale)$/.test(x);
  return `<button type="button" class="rtk" data-rt="ulprov" aria-pressed="${on}">${esc(say(readScale(u).length ? "Check with a second measure" : "Check the scale with a measure"))}</button>${t ? `<p class="rthj">${bad || x === "right" ? `<span aria-hidden="true">${bad ? "⚠" : "✓"}</span> ` : ""}${esc(t)}</p>` : ""}`;
}
