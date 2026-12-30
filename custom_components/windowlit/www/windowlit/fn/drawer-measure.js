/* Check a room with a tape, in the drawing tool: the fields for what is measured, what is said about it, the letters of the corners in the drawing,
   and in the measuring guide how much of the home is measured and what to measure next. What is right and wrong is counted in measure-check.js. */
import { esc, number } from "../overview.js";
import { num } from "./opening-type.js";
import { say } from "./lang.js";
import { checkHouse, checkRoom, cornerList, cornerName, diagonals, drawnLength, readMeasured, same, withMeasure } from "./measure-check.js";
import { acceptedOf } from "./measure-source.js";
import { insideSize } from "./room-inside.js";
import * as known from "./drawer-known.js";
export { known };

const m2 = (v) => number(v, 2), deg = (g) => number(g, 1), key = (w) => (Array.isArray(w) ? w.join("-") : w), what = (k) => (k.includes("-") ? k.split("-").map(Number) : k);
const DRAWN = { wide: "Drawn {n} cm too wide.", narrow: "Drawn {n} cm too narrow.", deep: "Drawn {n} cm too deep.", shallow: "Drawn {n} cm too shallow.", long: "Drawn {n} cm too long.", short: "Drawn {n} cm too short." };
const LABEL = { width: "Measured width (m)", depth: "Measured depth (m)" };
const PLACE = { "upper left": "at the top left", "upper right": "at the top right", "lower left": "at the bottom left", "lower right": "at the bottom right" };
const names = (w) => ({ a: cornerName(w[0]), b: cornerName(w[1]) });
const { thing } = known;
const label = (w) => (LABEL[w] ? say(LABEL[w]) : say("Measured from corner {a} to corner {b} (m)", names(w)));
export const itemText = (i) => (i.ok ? say("The drawing is right.") : say(DRAWN[i.way], { n: i.cm }));
const isOpen = (rt, r) => ("tape" in (rt.folds || {}) ? rt.folds.tape : !!readMeasured(r).length);

/** What the measures say about each other, as a sentence, or "". taken(w): w is measured already. */
export function verdictText(v, taken = () => false) {
  const next = v.next && thing(v.next), c = v.corner;
  if (v.state === "agree") return say("The measures agree with each other.");
  if (v.state === "crooked") return say("The room is crooked: corner {a} is {b}° and is drawn as {c}°.", { a: c.name, b: deg(c.angle), c: deg(c.drawn) });
  if (v.state === "unsure") return say("The measures do not agree. Either the room is crooked, with corner {a} at {b}°, or a measure is wrong.", { a: c.name, b: deg(c.angle) }) + (next ? " " + say(taken(v.next) ? "Measure {a} again." : "Measure {a} too: it tells which.", { a: next }) : "");
  if (v.state === "wrong") return v.suspects.length === 1 ? say("One measure is wrong: {a} should be about {b} m. Measure it again.", { a: next, b: m2(v.suspects[0].should) }) : say("One of these measures is wrong: {a}. Measure them again.", { a: v.suspects.map((s) => thing(s.what)).join(", ") });
  if (v.state === "several") return say("The measures do not agree, and more than one may be wrong. Measure {a} again first.", { a: next });
  return "";
}
function field(rt, r, w, c, drawn) {
  const i = c.items.find((x) => same(x.what, w)), id = "rtmc-" + key(w);
  return `<div><label for="${id}">${esc(label(w))}<input id="${id}" data-mc="${key(w)}" inputmode="decimal" value="${i ? esc(m2(i.m)) : ""}" autocomplete="off" aria-describedby="${id}-s"></label>
    <p class="rthj" id="${id}-s">${i ? `<span aria-hidden="true">${i.ok || acceptedOf(r, rt.vg(), w) ? "✓" : "⚠"}</span> ${esc(itemText(i))}` : esc(say("Not measured: {a} m in the drawing.", { a: m2(drawn) }))}</p>${i && !i.ok ? known.answersHtml(rt, r, w) : ""}</div>`;
}
/** The part of the panel of a selected room. */
export function roomHtml(rt, r) {
  const W = rt.vg(), c = checkRoom(r, W); if (!c) return "";
  const square = !!insideSize(r.p, W), D = diagonals(r, W), corners = cornerList(r, W), taken = (w) => c.items.some((x) => same(x.what, w));
  const shown = square ? ["width", "depth", ...D] : []; for (const i of c.items) if (!shown.some((w) => same(w, i.what))) shown.push(i.what);
  const more = square ? [] : [...corners.map((q, i) => [i, (i + 1) % corners.length].sort((a, b) => a - b)), ...D].filter((w) => !taken(w));
  const across = c.items.some((i) => D.some((w) => same(w, i.what))), text = verdictText(c.verdict, taken) || (c.verdict.state === "open" && D.length && !across ? say("Measure from corner to corner too: it tells whether the room is square.") : "");
  const mark = c.verdict.state === "agree" ? "✓" : /open|crooked/.test(c.verdict.state) ? "" : "⚠", title = esc(say("Check with a tape measure"));
  return `<details class="rtlv" data-fall="tape"${isOpen(rt, r) ? " open" : ""}><summary>${title}<small>${c.items.length ? esc(say("{n} measured", { n: c.items.length })) : ""}</small></summary><div class="rtfas" role="group" aria-label="${title}">
    <p class="rthj">${esc(say("Write what you have measured, from wall to wall. The drawing stays as it is, and you see how much it differs. An empty field is not measured."))}</p>
    ${shown.map((w) => field(rt, r, w, c, drawnLength(r, W, w))).join("")}
    ${more.length ? `<div class="rtpar"><label for="rtmcw">${esc(say("Measure between"))}<select id="rtmcw">${more.map((w) => `<option value="${key(w)}">${esc(say("Corner {a} to corner {b}", names(w)))}</option>`).join("")}</select></label>
      <label for="rtmcn">${esc(say("Measured length (m)"))}<input id="rtmcn" data-mc="new" inputmode="decimal" autocomplete="off"></label></div>` : ""}
    ${text ? `<p>${mark ? `<span aria-hidden="true">${mark}</span> ` : ""}${esc(text)}</p>` : ""}
    ${c.loose.length ? `<p class="rthj">${esc(say("The room has another shape than when it was measured. Old measures that are not used: {n}.", { n: c.loose.length }))}</p><button type="button" class="rtk" data-mcb="loose">${esc(say("Remove the old measures"))}</button>` : ""}
    <p class="rthj">${esc(say("The corners have letters in the drawing: {a}.", { a: corners.map((q) => `${q.name} ${say(PLACE[q.where.join(" ")])}`).join(", ") }))}</p></div></details>`;
}
/** A field was changed. */
export function others(rt, t, r) {
  const w = what(t.dataset.mc === "new" ? rt.dlg.querySelector("#rtmcw").value : t.dataset.mc), empty = !t.value.trim(), n = num(t.value), id = t.id;
  if (!empty && !(n >= 0.3 && n <= 100)) { t.setAttribute("aria-invalid", "true"); return rt.notify("The measure must be between 0.3 and 100 metres.", true); }
  t.removeAttribute("aria-invalid"); if (empty && !readMeasured(r).some((x) => same(x.what, w))) return;
  rt.before(); const list = withMeasure(r, w, empty ? null : n); if (list) r.measured = list; else delete r.measured;
  (rt.folds ||= {}).tape = true; rt.after("");
  const c = checkRoom(r, rt.vg()), i = c && c.items.find((x) => same(x.what, w)), taken = (y) => c.items.some((x) => same(x.what, y));
  rt.notify(i ? [say("{a}: {b} m.", { a: label(w).replace(/ \([^)]*\)$/, ""), b: m2(i.m) }), itemText(i), verdictText(c.verdict, taken)].filter(Boolean).join(" ") : say("The measure is removed."));
  const f = rt.dlg.querySelector("#" + id); if (f && !rt.k.shadowRoot.activeElement) f.focus();
}
/** A button here was pressed. r: the selected room, or null. */
export function click(rt, b, r) {
  const act = b.dataset.mcb, w = b.dataset.what;
  if (act === "go") {
    const q = rt.plan.room.find((x) => x.id === b.dataset.id); if (!q) return; if ((q.storey || 0) !== rt.storey) rt.swapStorey(q.storey || 0);
    rt.selected = { type: "room", id: q.id }; rt.tools = "choose"; (rt.folds ||= {}).tape = true; rt.updTools(); rt.drawSide(); rt.draw(); rt.toSelected();
    const own = rt.dlg.querySelector(`[data-mc="${w}"]`), any = rt.dlg.querySelector("#rtmcw"); if (own) own.focus(); else if (any) { any.value = w; any.focus(); }
    return;
  }
  if (!r || known.click(rt, b, r)) return;
  if (act === "loose") {
    const { loose } = checkRoom(r, rt.vg()); rt.before(); for (const x of loose) { const l = withMeasure(r, x.what, null); if (l) r.measured = l; else delete r.measured; }
    rt.after(""); rt.notify("The old measures are removed.");
  }
  const f = rt.dlg.querySelector("[data-mc]"); if (f) f.focus();
}
/** The letters of the corners, inside the selected room while its measures are open. */
export function drawCorners(rt, x, colour) {
  const v = rt.selected, r = v && v.type === "room" && rt.plan.room.find((q) => q.id === v.id); if (!r || !isOpen(rt, r)) return;
  const L = cornerList(r, rt.vg()).map((q) => ({ ...q, at: rt.toSk(q.at) })); if (!L.length) return;
  const mid = [0, 1].map((k) => L.reduce((s, q) => s + q.at[k], 0) / L.length); x.save(); x.font = "700 14px system-ui, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.lineWidth = 4;
  for (const { name, at: [a, b] } of L) { const d = Math.hypot(mid[0] - a, mid[1] - b) || 1, k = Math.min(14, d / 2) / d, p = a + (mid[0] - a) * k, q = b + (mid[1] - b) * k; x.strokeStyle = colour.bg; x.strokeText(name, p, q); x.fillStyle = colour.current; x.fillText(name, p, q); }
  x.restore();
}
/** In the measuring guide: how much is measured, and what gives the most next. */
export function drawHouse(rt) {
  const f = rt.dlg.querySelector(".rtmch"); if (!f) return; const c = checkHouse(rt.plan), S = known.known(rt), n = S?.next || c.next, guess = known.houseText(rt), q = n && rt.plan.room.find((x) => x.id === n.room); let h = "";
  if (c.share != null) {
    const done = c.share > 0.995 ? 100 : Math.min(99, Math.round(c.share * 100)), a = q && (q.nameLabel || say("a room without a name")), b = n && thing(n.what);
    const text = !n ? say("The rooms are measured, also from corner to corner.") : n.why === "draw" ? say("Do next: {b} in {a} is measured, but the drawing has another size. Go there and choose which wall to move.", { a, b }) : n.why === "disagree" ? say("Measure next: {b} in {a}. The measures there do not agree.", { a, b }) : n.why === "square" ? say("Measure next: {b} in {a}. It tells whether the room is square.", { a, b }) : n.settles > 1 ? say("Measure next: {b} in {a}. It gives {n} measures at once.", { a, b, n: n.settles }) : say("Measure next: {b} in {a}.", { a, b });
    h = `<p class="rthj" id="rtmchp">${esc(say("{n} % of the measures of the rooms are measured or follow from the others. The rest is as drawn.", { n: done }))}</p><progress max="100" value="${done}" aria-labelledby="rtmchp" style="width:100%"></progress>
    ${guess ? `<p class="rthj">${esc(guess)}</p>` : ""}<p>${esc(text)}</p>${n ? `<button type="button" class="rtk" data-mcb="go" data-id="${esc(n.room)}" data-what="${key(Array.isArray(n.what) ? [...n.what].sort((x, y) => x - y) : n.what)}">${esc(say("Go to {a}", { a }))}</button>` : ""}`;
  }
  if (f.dataset.h !== h) { f.dataset.h = h; f.innerHTML = h; }
}
