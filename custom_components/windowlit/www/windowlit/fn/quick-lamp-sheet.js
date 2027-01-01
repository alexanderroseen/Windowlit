

import { icon } from "./icons.js";
import { esc } from "./text.js";
import { t, byNumber } from "./lang.js";
import { areaOf } from "./quick-badges.js";
import { partLight } from "./light-parts.js";
import { canControl } from "./quick-model.js";
import { CARD, canDim, isOn, lampLevel, lampRow, lampSwitch, levelWord, pctOf, rowCss } from "./lamp-row.js";
export { canDim, isOn, pctOf };

export const DRAG_PX = 10, STEP = 10;
export const CSS = `
  .ark .lampor.lb-lista{grid-template-columns:repeat(auto-fill,minmax(min(100%,17rem),1fr));grid-auto-rows:max-content}
  .ark .lampor li.lb{display:grid;padding:0;overflow:hidden}
${rowCss(".ark .lb", CARD)}
  .ark .lb .ln{flex-wrap:nowrap;gap:0;padding-right:10px}.ark .lb .ln .sw{margin-left:10px}.lb .lb-t{flex:1;min-width:0;position:relative;display:flex;flex-wrap:wrap;align-items:center;gap:0 8px;min-height:56px;padding:6px 10px;box-sizing:border-box;cursor:pointer;touch-action:pan-y;user-select:none;-webkit-user-select:none;border-radius:var(--sg-r)}
  .lb .lb-t:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:-3px}
  .lb .lb-f{position:absolute;left:0;top:0;bottom:0;width:0;background:var(--sg-tand);opacity:.28;pointer-events:none}
  .lb .lb-t>*{position:relative}.lb .lb-t>.lb-f{position:absolute}
  .ark .lb .ln .n{min-width:0;line-height:1.2}.ark .lb .ln.on .lb-t>.sg-i{color:var(--sg-tand-kant)}
  .wd{display:inline-block;max-width:100%;overflow-wrap:break-word}
  .lb .drag .lb-t{cursor:ew-resize}
  .ark .panel.rm{display:flex;flex-direction:column;overflow:hidden auto}.ark :is(.lst,.rm) .topp{flex:none;flex-wrap:wrap}.ark :is(.lst,.rm) .topp>*{flex:none;max-width:100%}.ark :is(.lst,.rm) .topp h3{flex:1 0 auto}.rm>*{flex:none}.rm .utsnitt{flex:0 100 auto;min-height:48px}.rm .lampor{flex:0 1 auto;min-height:96px;overflow-y:auto;overscroll-behavior:contain}
  @media (prefers-reduced-motion:no-preference){.lb .lb-f{transition:width .15s ease-out}.lb .drag .lb-f{transition:none}}
`;


/** The area of Home Assistant that most lamps of each room are in, or null when two rooms share it. A lamp there that stands in no list belongs to the room. */
export function areasOf(h, rooms) {
  const l = rooms.map((o) => { const n = {}; let b = null; o.forEach((e) => { const a = areaOf(h, e); if (a && (n[a] = (n[a] || 0) + 1) > (n[b] || 0)) b = a; }); return b; });
  return l.map((a) => (a && l.filter((x) => x === a).length === 1 ? a : null));
}
export function roomLights(h, rooms) {
  const ex = rooms.map((l) => { const o = [], s = new Set(), add = (e, d) => { if (s.has(e)) return; s.add(e); const m = h.states[e] && h.states[e].attributes.entity_id; if (Array.isArray(m) && d < 4 && m.some((x) => h.states[x])) m.forEach((x) => add(x, d + 1)); else o.push(e); }; l.forEach((e) => add(e, 0)); return o; });
  const own = areasOf(h, ex), taken = new Set(ex.flat());
  return ex.map((o, i) => (own[i] ? [...o, ...Object.keys(h.entities || {}).filter((e) => e.startsWith("light.") && !taken.has(e) && !partLight(h, e) && areaOf(h, e) === own[i] && h.states[e] && h.states[e].state !== "unavailable" && !Array.isArray(h.states[e].attributes.entity_id))] : o));
}

const VOWEL = /[aeiouyåäöæøéèü]/i, LETTER = /\p{L}/u;
/** A name as markup that breaks between words. Only a word too long for a whole line is divided, with a hyphen, before a consonant that a vowel follows. */
export const words = (n) => String(n).split(/(\s+)/).map((w) => (w.length < 9 ? esc(w) : `<span class="wd">${[...w].map((c, i, a) => {
  const cut = i > 2 && i < a.length - 2 && LETTER.test(c) && !VOWEL.test(c) && VOWEL.test(a[i + 1]) && LETTER.test(a[i - 1]) && LETTER.test(a[i - 2]) && !(/h/i.test(c) && !VOWEL.test(a[i - 1])) && !(/k/i.test(c) && /[cs]/i.test(a[i - 1]));
  return (cut ? "\u00ad" : "") + esc(c); }).join("")}</span>`)).join("");

export function lampName(h, e, room) {
  const S = h.states[e]; let n = (S && S.attributes.friendly_name) || e;
  if (room && n.toLowerCase().startsWith(room.toLowerCase()) && /^[\s:\-–·]/.test(n.slice(room.length)) && n.slice(room.length).replace(/^[\s:\-–·]+/, "").length > 0) n = n.slice(room.length).replace(/^[\s:\-–·]+/, "");
  return n.charAt(0).toUpperCase() + n.slice(1);
}

export function sortLamps(h, list, room) {
  return list.filter((e) => h.states[e]).map((e) => [e, isOn(h.states[e]), lampName(h, e, room)])
    .sort((a, b) => b[1] - a[1] || byNumber(a[2], b[2])).map((x) => x[0]);
}

export const roomLevel = (h, list) => Math.max(0, ...list.filter((e) => h.states[e]).map((e) => pctOf(h.states[e])));

export const DIMMEST = 0.35;                           // a lamp at 1 % still has to be seen
/** How strongly a lamp at so many per cent shows in a picture, 0 to 1. The one rule for the rooms, the lamps outside and the room sheet, by day and in the evening. */
export const strengthOf = (pct) => (pct > 0 ? Math.round((DIMMEST + (1 - DIMMEST) * Math.min(100, pct) / 100) * 100) / 100 : 0);
export const SAME_PCT = 10;                            // lamps closer to each other than this count as equally strong
/** Where the lamp stands: [[x, y], …]. A lamp without a place of its own stands where a group it belongs to has been placed. */
export const placesOf = (h, id, placed) => lampsAt(h, id, placed).map((l) => l.xy);
function lampsAt(h, id, placed) {
  const own = placed.filter((l) => l.entity === id); return own.length ? own : placed.filter((l) => h.states[l.entity]?.attributes?.entity_id?.includes?.(id));
}
const isAt = (q) => Array.isArray(q) && q.length === 2 && q.every(Number.isFinite), cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
/** The straight parts of a lamp in the picture, both ways in widths of it. line: saved for a strip, a string and a long fitting. Any other lamp, and a picture from before there were lines, is one point. */
function legsOf(l, fa) {
  const at = (q) => [q[0], q[1] / fa], P = (Array.isArray(l.line) ? l.line : []).filter((p) => Array.isArray(p) && p.length > 1 && p.every(isAt)).map((p) => p.map(at));
  return P.length ? P.flatMap((p) => p.slice(1).map((q, i) => [p[i], q])) : [[at(l.xy), at(l.xy)]];
}
function gap([a, b], [c, d]) {
  const off = (p, [s, e]) => { const x = e[0] - s[0], y = e[1] - s[1], k = Math.min(1, Math.max(0, ((p[0] - s[0]) * x + (p[1] - s[1]) * y) / (x * x + y * y || 1))); return Math.hypot(p[0] - s[0] - k * x, p[1] - s[1] - k * y); };
  if (cross(a, b, c) * cross(a, b, d) < 0 && cross(c, d, a) * cross(c, d, b) < 0) return 0;
  return Math.min(off(a, [c, d]), off(b, [c, d]), off(c, [a, b]), off(d, [a, b]));
}
const RINGS = 24;   // fewer are seen as steps on a plain floor
/** The light along a strip, one layer whatever shape it has: as strong within a quarter of its reach and then less and less, like the pool of any other lamp. Plain strokes and no blur filter: every browser draws them. */
function alongCss(legs, strong, fa) {
  const w = Math.round(1000 * fa), by = new Map(), n = (v) => Math.round(v * w); for (const { leg: [a, b], R } of legs) { const r = n(R); by.set(r, (by.get(r) || "") + `M${n(a[0])} ${n(a[1])}L${n(b[0])} ${n(b[1])}`); }
  const R = [...by.keys()], sum = (i) => strong * i / RINGS;
  const rings = Array.from({ length: RINGS }, (_, i) => `<g opacity='${+(1 - (1 - sum(i + 1)) / (1 - sum(i))).toFixed(3)}'>${R.map((r, j) => `<use href='#p${j}' stroke-width='${Math.round(2 * r * (1 - 0.75 * (i + 0.5) / RINGS))}'/>`).join("")}</g>`).join("");
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='1000' viewBox='0 0 ${w} 1000' preserveAspectRatio='none' fill='none' stroke='#000' stroke-linecap='round'><defs>${R.map((r, j) => `<path id='p${j}' d='${by.get(r)}'/>`).join("")}</defs>${rings}</svg>`;
  return `url('data:image/svg+xml,${encodeURIComponent(svg).replace(/'/g, "%27")}')`;
}

export function roomPoints(poly) {
  const p = Array.isArray(poly) ? poly : String(poly || "").trim().split(/\s+/).map(q => q.split(",").map(Number));
  return p.filter(q => Array.isArray(q) && q.length === 2 && q.every(Number.isFinite));
}
/** The room's shape as a clip-path, "" when there is none. */
export function clipOf(poly) {
  const p = roomPoints(poly); return p.length < 3 ? "" : `clip-path:polygon(${p.map((q) => `${+(q[0] * 100).toFixed(2)}% ${+(q[1] * 100).toFixed(2)}%`).join(",")})`;
}
const ROUND = 0.7, FILL = 0.35, SAME_WALL = 0.05;
/** Does a strip go round the room: along most of it both ways? Then it lights all of the room a little, and every side of it as far in. */
const goesRound = (l, b, fa) => { if (l.legs.length < 3) return false; const P = l.legs.flat(), wide = (i) => Math.max(...P.map((p) => p[i])) - Math.min(...P.map((p) => p[i])); return wide(0) >= ROUND * (b[2] - b[0]) && wide(1) >= ROUND * (b[3] - b[1]) / fa; };
/** parts: a list that gets the same light for a canvas (quick-mask-join.js): { round: [x, y, wide, high], strong }, { svg } or { flat }, and { clip } with the outline of the room. It stays empty when the whole room is lit, except by day, where the floor cuts the light: then it is all of the floor.
 *  url: the mask of the room, or null for a picture that is cut out already (a car in the garage): then only the lamps are the mask, and "" is all of it.
 *  The light of the room's lit lamps as a mask over the picture where every lamp is lit. r: the room as it lies in the picture. The picture itself is shown with the strength of the strongest lamp. */
export function maskCss(h, r, fa, url, daylight = false, parts = null) {
  const clip = clipOf(r.area) || clipOf(r.poly);
  const boundary = clip ? ";" + clip : "";
  // A complete evening layer already has the saved wall mask. Daylight and
  // partial pools use the floor outline, including recesses in open rooms.
  const outline = { clip: roomPoints(clipOf(r.area) ? r.area : r.poly) };
  const lit = r.lights.filter((e) => isOn(h.states[e])), placed = (r.lamps || []).filter((l) => l && Array.isArray(l.xy)), m = `url('${url}')`, whole = `-webkit-mask-image:${m};mask-image:${m}` + (daylight ? boundary : ""), full = () => { if (url === null) return ""; if (daylight && clip) parts?.push({ flat: 1 }, outline); return whole; };
  const spot = (l) => l.xy.join() + (l.line ? JSON.stringify(l.line) : ""), spots = new Map();   // a strip round a room has its middle where the ceiling lamp hangs
  for (const e of lit) { const at = lampsAt(h, e, placed), pct = pctOf(h.states[e]); if (!at.length) return full(); for (const l of at) { const k = spot(l); if (!(spots.get(k)?.pct >= pct)) spots.set(k, { xy: l.xy, line: l.line, legs: legsOf(l, fa), pct }); } }
  const L = [...spots.values()], top = Math.max(...L.map((l) => l.pct)), low = Math.min(...L.map((l) => l.pct)), all = lit.length >= r.lights.length;
  if (!L.length || (all && top - low < SAME_PCT)) return full();
  const b = r.box || [0, 0, 0.5, 0.5], size = Math.max(b[2] - b[0], (b[3] - b[1]) / fa), dark = r.lights.filter((e) => !lit.includes(e)).flatMap((e) => lampsAt(h, e, placed)).filter((l) => !spots.has(spot(l))).flatMap((l) => legsOf(l, fa));
  // the picture has every lamp lit: a lamp's pool ends before the nearest lamp that is off or weaker, or that one's light would show as well
  // At the next weaker lamp leave about 10% of the peak. With a linear
  // fade after 25% of the radius this puts the neighbour at 92.5%.
  // A strip round the room shines on the wall that a mirror or a picture has its own lamp on: that one does not end it, or all four sides went out.
  const reach = (p, leg, most, round = false) => {
    const near = round ? SAME_WALL * size : 1e-6, along = round ? p.legs : [leg];
    const neighbours = [...dark, ...L.filter(l => l.pct <= p.pct - SAME_PCT).flatMap(l => l.legs)];
    const nearest = Math.min(Infinity, ...neighbours.filter(q => along.every(own => gap(own, q) > near)).map(q => gap(leg, q)));
    return Math.max(0.001, Math.min(most * size, nearest / 0.925));
  };
  const part = (pct) => strengthOf(pct) / strengthOf(top), floor = all ? part(low) : Math.max(0, ...L.filter((l) => goesRound(l, b, fa)).map((l) => FILL * part(l.pct)));   // all lit: the whole room as the weakest one, and the stronger ones on top of that
  const g = L.filter((l) => !all || l.pct - low >= SAME_PCT).map((l) => { const strong = Math.max(0, part(l.pct) - floor) / (1 - floor); if (l.legs.length > 1 || l.legs[0][0].join() !== l.legs[0][1].join()) { const round = goesRound(l, b, fa), R = l.legs.map((leg) => reach(l, leg, 0.35, round)), even = round && Math.min(...R), css = alongCss(l.legs.map((leg, i) => ({ leg, R: even || R[i] })), strong, fa); parts?.push({ svg: css.slice(5, -2) }); return css; } const R = reach(l, l.legs[0], 0.41); parts?.push({ round: [...l.xy, R, R * fa], strong }); return `radial-gradient(ellipse ${(R * 100).toFixed(1)}% ${(R * fa * 100).toFixed(1)}% at ${(l.xy[0] * 100).toFixed(1)}% ${(l.xy[1] * 100).toFixed(1)}%,rgba(0,0,0,${strong.toFixed(2)}) 25%,transparent)`; });
  if (floor) parts?.push({ flat: floor }); if (clip) parts?.push(outline);
  if (floor) g.push(`linear-gradient(rgba(0,0,0,${floor.toFixed(2)}),rgba(0,0,0,${floor.toFixed(2)}))`);
  if (url === null) return `-webkit-mask-image:${g.join(",")};mask-image:${g.join(",")}`;   // layers of a mask add up by themselves
  const img = [m, ...g].join(","), n = g.length;
  return `-webkit-mask-image:${img};mask-image:${img};-webkit-mask-composite:source-in${",source-over".repeat(n)};mask-composite:intersect${",add".repeat(n)}${boundary}`;
}

/** Has a lit lamp of the room a dot in the picture? Then that says that the room is lit. */
export const hasLitDot = (h, r) => r.lights.filter((e) => isOn(h.states[e])).some((e) => lampsAt(h, e, (r.lamps || []).filter((l) => l && isAt(l.xy))).length > 0);

const RIM = 40;   // round the picture, for a line at its edge. A browser may unpack all of a mask: three times the picture each way was 235 MB on a phone
const SIDE = 1000, onSide = (v) => Math.round(v * SIDE * 10) / 10;
/** A line round the lit rooms, amber with a dark one outside it, so that a weak light is told from none without the colour and on any floor. One layer for the whole picture. Two lit rooms on one
 *  open floor get one line round both: what falls inside a lit room is taken away. spots: lit lamps that have no dot and no room, as points. All of it as it lies in the picture.
 *  The drawing is SIDE units wide and high, so that a line is thin also in a browser that lets it grow with the picture: in a drawing 1 unit wide it covered the whole house (Safari on an iPad). */
export function litEdge(rooms, spots = []) {
  const d = rooms.filter((r) => r.turnedOn).map((r) => String(r.area || r.poly || "").trim().split(/\s+/)).filter((p) => p.length > 2).map((p) => `M${p.map((q) => q.split(",").map(onSide).join(" ")).join("L")}Z`).join(""), s = spots.map((q) => `M${onSide(q[0])} ${onSide(q[1])}h0`).join("");
  if (!d && !s) return "";
  const line = (p, dark, light) => `<path d='${p}' stroke='#14161a' stroke-width='${dark}'/><path d='${p}' stroke='#ffc23d' stroke-width='${light}'/>`;
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${SIDE} ${SIDE}' preserveAspectRatio='none' fill='none' stroke-linejoin='round' stroke-linecap='round'><style>path{vector-effect:non-scaling-stroke}</style>${d ? `<mask id='m' maskUnits='userSpaceOnUse' x='-${RIM}' y='-${RIM}' width='${SIDE + 2 * RIM}' height='${SIDE + 2 * RIM}'><path d='M-${RIM} -${RIM}H${SIDE + RIM}V${SIDE + RIM}H-${RIM}Z' fill='#fff'/><path d='${d}' fill='#000'/></mask><g mask='url(#m)'>${line(d, 7, 4)}</g>` : ""}${s ? line(s, 11, 7) : ""}</svg>`;
  return `<i class="lj edge" style="background:url(&quot;data:image/svg+xml,${encodeURIComponent(svg).replace(/'/g, "%27")}&quot;) 0 0/100% 100% no-repeat"></i>`;
}


export function tile(h, e, room, side = "") {
  const S = h.states[e], on = isOn(S), dim = canDim(S), p = pctOf(S), n = lampName(h, e, room);
  const level = lampLevel(h, e), id = esc(e);
  // The name and the level are one surface: a tap turns the lamp on or off, a drag dims it. The keyboard finds it as a slider; a lamp that cannot be dimmed has its switch.
  return `<li class="lb${on ? " pa" : ""}${side ? " lb-gr" : ""}">${lampRow({ on, inside: `<span class="lb-f" style="width:${dim ? p : on ? 100 : 0}%"></span>`, name: words(n), level, more: side,
    area: `class="lb-t" ${dim ? `tabindex="0" role="slider" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${p}" aria-valuetext="${esc(level)}" data-sheet="lamp" ` : ""}data-e="${id}"${dim ? ` data-dim="${id}" aria-label="${esc(n)}"` : ""}`,
    sw: canControl(h, e) ? lampSwitch(on, `data-sheet="lamp" data-e="${id}"`, n) : "" })}</li>`;
}

/** U: the rows from lamp-view.js, open: the groups that are unfolded. Without them every lamp has a tile. */
export function tiles(h, list, room, prev, U = null, open = null) {
  if (U) return U.rows.length + U.rest.length ? grouped(h, U, room, prev, open || new Set()) : "";
  if (!list.length) return "";
  let o = sortLamps(h, list, room); if (prev && prev.length === o.length && o.every((e) => prev.includes(e))) o = prev;
  return `<ul class="lampor lb-lista">${o.map((e) => tile(h, e, room)).join("")}</ul>`;
}


function grouped(h, U, room, prev, open) {
  const by = new Map(U.rows.map((u) => [u.entity, u.members])), o = keepOrder(sortLamps(h, [...by.keys()], room), prev), more = U.rest.length ? open.has(REST) : false;
  return `<ul class="lampor lb-lista">${o.map((e) => { const m = by.get(e); if (!m) return tile(h, e, room); const on = open.has(e);
    return tile(h, e, room, unfold(h, e, m, on, lampName(h, e, room))) + (on ? sortLamps(h, m, room).map((x) => tile(h, x, room)).join("") : ""); }).join("")}${more ? sortLamps(h, U.rest, room).map((e) => tile(h, e, room)).join("") : ""}</ul>${U.rest.length ? restButton(h, U.rest, more) : ""}`;
}
// the places from before are kept, also when the row of a group has been unfolded in between
const keepOrder = (o, prev) => { const was = prev ? prev.filter((e) => o.includes(e)) : []; return was.length === o.length ? was : o; };
export const REST = "rest";
export const unfold = (h, e, members, open, n) => `<button type="button" class="lv-u" data-sheet="unfold" data-e="${esc(e)}" aria-expanded="${open}" aria-label="${esc(t(h, "{n}: {m} lights one by one", { n, m: members.length }))}"><i aria-hidden="true"></i></button>`;
/** The lamps that a list of one's own leaves out: never hidden without a word, and least of all when one of them is lit. */
export function restButton(h, rest, open) {
  const on = rest.filter((e) => isOn(h.states[e])).length, n = rest.length;
  return `<div class="knappar"><button type="button" data-sheet="unfold" data-e="${REST}" aria-expanded="${open}">${esc(on ? t(h, "Other lights: {n}, {a} on", { n, a: on }) : t(h, "Other lights: {n}", { n }))}</button></div>`;
}

export function bind(root, getH, act) {
  root.querySelectorAll(".lb-t").forEach((el) => {
    if (el._sk) return; el._sk = true;
    const E = () => el.dataset.e, D = () => el.hasAttribute("data-dim"), li = el.parentElement, F = () => el.querySelector(".lb-f");
    let g = null, last = 0, sent = -1;
    const show = (p) => {
      const text = levelWord(getH(), p > 0, p, true), v = el.querySelector(".v");
      F().style.width = p + "%"; el.setAttribute("aria-valuenow", String(p)); el.setAttribute("aria-valuetext", text);
      if (v) v.textContent = text;
    };
    const send = (p, force) => { if (p === sent) return; const now = Date.now(); if (!force && now - last < 200) return; last = now; sent = p; act.dim(E(), p); };
    el.addEventListener("pointerdown", (ev) => { if (ev.button > 0) return; sent = -1; g = { x: ev.clientX, p0: pctOf(getH().states[E()]), moved: false, w: el.getBoundingClientRect().width || 200 }; });
    el.addEventListener("pointermove", (ev) => {
      if (!g || !D()) return; const dx = ev.clientX - g.x;
      if (!g.moved && Math.abs(dx) < DRAG_PX) return;
      if (!g.moved) { g.moved = true; li.classList.add("drag"); act.busy(true); try { el.setPointerCapture(ev.pointerId); } catch (x) {   } }
      const p = Math.max(0, Math.min(100, Math.round(g.p0 + (dx / g.w) * 100)));
      show(p); send(Math.max(1, p), false);
    });
    const end = (ev) => {
      if (!g) return; const m = g.moved; g = null;
      if (m) { li.classList.remove("drag"); el._drag = true; const p = Number(el.getAttribute("aria-valuenow")); if (p <= 0) act.toggle(E(), false); else send(p, true); setTimeout(() => { el._drag = false; act.busy(false); }, 60); }
    };
    el.addEventListener("pointerup", end); el.addEventListener("pointercancel", () => { if (g && g.moved) { li.classList.remove("drag"); act.busy(false); } g = null; });
    el.addEventListener("click", (ev) => { ev.stopPropagation(); if (el._drag) { ev.preventDefault(); return; } act.toggle(E()); });
    el.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); return act.toggle(E()); }
      const d = { ArrowRight: STEP, ArrowUp: STEP, ArrowLeft: -STEP, ArrowDown: -STEP, PageUp: 2 * STEP, PageDown: -2 * STEP, Home: -110, End: 110 }[ev.key]; if (!d || !D()) return;
      ev.preventDefault(); const cur = Number(el.getAttribute("aria-valuenow")), next = Math.max(0, Math.min(100, Math.round(cur / STEP) * STEP + d));
      if (next === cur) return;
      sent = -1; show(next); if (next <= 0) act.toggle(E(), false); else send(next, true);
    });
  });
}
