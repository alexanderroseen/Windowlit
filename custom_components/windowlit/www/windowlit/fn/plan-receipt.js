// The receipt of a home: how large it is outside, the measures and the area of every room, how much of it is measured and what to measure next, and what is linked to Home Assistant. To print and hold beside the drawing from the builder.
// The sizes come from dimensions.js, as in the drawing with measures and the table of areas, so the papers never say different things. What is measured comes from measure-check.js. Only reads, nothing is saved. plan-sheet-view.js shows it.
import { areaText, dimensionsOf, inFeet, lengthText } from "./dimensions.js";
import { MARGIN, PAPER, esc, floorsOf, r2, width } from "./plan-sheet.js";
import { checkHouse, cornerList } from "./measure-check.js";
import { hasGuess, sources } from "./measure-source.js";
import { linkedPlan } from "./room-areas.js";
import { isOutdoors } from "./room-use.js";
import { unlinked } from "./unlinked.js";
import { say } from "./lang.js";

const FT2 = 0.09290304, MOST = 10, GROUPS = ["items", "lamps", "cameras", "robots", "appliances", "radiators", "lines", "furniture"], sum = (l) => l.reduce((a, b) => a + b, 0);
const entities = (q) => [q.ent, q.entity, q.entity_id, q.lamps].flat().filter((e) => typeof e === "string" && e.includes("."));
const things = (plan) => GROUPS.flatMap((g) => Object.values(plan[g] || {}).filter((q) => q && typeof q === "object"));

/** How much of the rooms is measured, or null without a drawing with walls to measure between.
    share: of the metres, 0–1 · known, all: how many measures · next: { id, room, storey, what, m, why, settles, corners: [{ name, where }] for a measure between two corners } or null · guessed: how many sizes nobody has said anything about since they were guessed */
function measuredOf(plan) {
  const c = checkHouse(plan); if (c.share == null) return null; const spans = c.rooms.flatMap((r) => r.spans), S = hasGuess(plan) ? sources(plan) : null, n = S?.next || c.next, r = n && plan.room.find((x) => x.id === n.room);
  const next = r && { id: r.id, room: r.nameLabel || "", storey: r.storey || 0, what: n.what, m: n.m, why: n.why, settles: n.settles };
  if (next && Array.isArray(n.what)) next.corners = cornerList(r, plan.wallList.filter((w) => (w.storey || 0) === next.storey)).filter((q) => n.what.includes(q.i)).map(({ name, where }) => ({ name, where }));
  return { share: c.share, known: spans.filter((s) => s.state !== "guessed").length, all: spans.length, next: next || null, guessed: S?.left || 0 };
}
/** What is linked, each [how many, of how many]: rooms with an area, doors and windows with a sensor, things with a device. gone: the entities in the drawing that Home Assistant does not have, or null when it has not answered. */
function linksOf(plan, hass, options) {
  const h = hass || {}, areas = h.areas || {}, rooms = linkedPlan(plan, areas).room || [], known = Object.keys(areas).length, doors = (plan.openings || []).filter((o) => !o.passage), T = things(plan), linked = T.filter((q) => entities(q).length);
  const alone = unlinked(plan, h, options).filter((r) => r.group !== "openings" && !r.missing), used = new Set([...doors, ...T].flatMap(entities)), states = Object.keys(h.states || {}).length;
  return { rooms: [rooms.filter((r) => r.area_id && (!known || areas[r.area_id])).length, rooms.length], openings: [doors.filter((o) => o.ent).length, doors.length], things: [linked.length, linked.length + alone.length], gone: states ? [...used].filter((e) => !h.states[e]).sort() : null };
}
/** data: the home as it is built. plan: its drawing, or null for a home from a 3D file, which has nothing measured and nothing to link. o: { hass, links, used } as in unlinked.js.
    { floors: [{ storey, buildings: [{ id, name, w, d, shares: it has a wall together with another one }], rooms: [{ id, name, w, d, area, outdoors }], area }], area, measured, links }. Metres. Outdoors (a balcony) is not in the sums. */
export function receiptOf(data, plan = null, o = {}) {
  const by = new Map((data?.room || []).map((r) => [r.id, r])), named = new Map((plan?.bodyList || []).map((b) => [b.id, b.nameLabel])), floors = floorsOf(data).map((storey) => {
    const D = dimensionsOf(data, storey), rooms = D.rooms.map((r) => ({ id: r.id, name: r.name, w: r.w, d: r.d, area: r.area, outdoors: isOutdoors(data, by.get(r.id)) }));
    return { storey, buildings: D.bodies.map((b) => ({ id: b.id, name: b.name || named.get(b.id || plan?.bodyList?.[0]?.id) || "", w: b.w, d: b.d, shares: D.bodies.some((c) => c !== b && Math.abs(c.x[0] - b.x[0]) < 0.01 && [0, 1].every((i) => Math.min(b.box[i + 2], c.box[i + 2]) - Math.max(b.box[i], c.box[i]) > 0.02)) })), rooms, area: sum(rooms.filter((r) => !r.outdoors).map((r) => r.area)) };
  });
  const measured = plan?.wallList ? measuredOf(plan) : null, n = measured?.next, r = n && !n.corners && floors.flatMap((f) => f.rooms).find((q) => q.id === n.id);
  if (r) n.m = [r.w, r.d].find((v) => Math.abs(v - n.m) < 0.006) ?? n.m;   // the same number as in the row of the room, also when it lies between two centimetres
  return { floors, area: sum(floors.map((f) => f.area)), measured, links: plan?.wallList ? linksOf(plan, o.hass, o) : null };
}
/** The receipt of the home a card shows. */
export async function receiptOfCard(k) {
  const data = k._data, drawn = data?.drawn && k._plan?.wallList ? k._plan : null, plan = drawn && { ...drawn, items: { ...(data.planItems || drawn.items), ...k._fmStorage } }; let links;
  if (plan) try { const kit = await import("./kit.js"), all = await kit.types(); links = (type) => (all[type] ? kit.linksOf(all[type]) : undefined); } catch { /* then the names of the things have to tell */ }
  return receiptOf(data, plan, { hass: k._hassLive || k._hass, links, used: Object.keys(k._lampPos || {}) });
}

/** The whole per cent that is measured: never 100 when something is left, and never 0 when something is done. */
export const percent = (share) => (share > 0.9999 ? 100 : share <= 0 ? 0 : Math.max(1, Math.min(99, Math.round(share * 100))));
const SPOT = { "upper left": "{a} at the top left", "upper right": "{a} at the top right", "lower left": "{a} at the bottom left", "lower right": "{a} at the bottom right" };
function nextText(h, n, o) {
  const room = n.room ? o.nameOf(n.room) : say("A room without a name"), a = o.floors > 1 ? `${room} (${o.floorName(n.storey)})` : room, m = lengthText(h, n.m).replace(/ /g, "\u00a0"), corner = (c) => say(SPOT[c.where.join(" ")], { a: c.name });
  return n.corners?.length === 2 ? say("{a}: from corner {b} to corner {c}. Drawn {m}.", { a, b: corner(n.corners[0]), c: corner(n.corners[1]), m }) : say(n.what === "width" ? "{a}: the width from wall to wall. Drawn {m}." : "{a}: the depth from wall to wall. Drawn {m}.", { a, m });
}
const WHY = { disagree: "The measures in that room do not agree.", square: "It tells whether the room has right angles.", draw: "It is measured, but the drawing has another measure." };

/** What the receipt says, the same on the screen and on paper: { rows, notes }. A row: { heading } or { name, size, area } or { name, text }, with sum: true for a sum.
    h: Home Assistant (feet or metres). o: { floorName(storey), nameOf(name) }. */
export function receiptTable(h, R, { floorName = String, nameOf = (n) => n } = {}) {
  const rows = [], notes = [], size = (q) => `${lengthText(h, q.w)} × ${lengthText(h, q.d)}`, many = R.floors.length > 1, o = { floorName, nameOf, floors: R.floors.length };
  rows.push({ heading: say("Outer measures") });
  for (const f of R.floors) for (const b of f.buildings) { const name = b.name ? nameOf(b.name) : say("The building"); rows.push({ name: many ? `${name}, ${floorName(f.storey)}` : name, size: size(b), area: "" }); }
  for (const f of R.floors) {
    rows.push({ heading: many ? floorName(f.storey) : say("Rooms") });
    for (const r of f.rooms) rows.push({ name: r.outdoors ? say("{a} (outdoors)", { a: nameOf(r.name) }) : nameOf(r.name), size: size(r), area: areaText(h, r.area) });
    if (many) rows.push({ name: say("The whole floor"), size: "", area: areaText(h, f.area), sum: true });
  }
  rows.push({ name: say("All rooms"), size: "", area: areaText(h, R.area), sum: true });
  // Everybody adds up a receipt, and rounded numbers do not always add up.
  const unit = inFeet(h) ? FT2 : 0.1, whole = (v) => Math.round(v / unit), off = (list, all) => sum(list.map(whole)) !== whole(all);
  if (R.floors.some((f) => off(f.rooms.filter((r) => !r.outdoors).map((r) => r.area), f.area)) || off(R.floors.flatMap((f) => f.rooms.filter((r) => !r.outdoors).map((r) => r.area)), R.area)) notes.push(say("The sums are made of the exact areas, so they can differ a little from the rounded ones."));
  const M = R.measured, L = R.links;
  if (M) {
    rows.push({ heading: say("Measured with a tape") }, { name: say("Measured or known from other measures"), text: say("{n} % ({a} of {b} measures)", { n: percent(M.share), a: M.known, b: M.all }) }); if (M.guessed) rows.push({ name: say("Still a guess"), text: String(M.guessed) });
    rows.push({ name: say("To measure next"), text: M.next ? [nextText(h, M.next, o), WHY[M.next.why] && say(WHY[M.next.why]), M.next.why === "most" && M.next.settles > 1 && say("That makes {n} measures known.", { n: M.next.settles })].filter(Boolean).join(" ") : say("Nothing: all is measured, also from corner to corner.") });
  }
  if (L) {
    const of = ([a, b]) => say("{a} of {b}", { a, b }); rows.push({ heading: say("Linked to Home Assistant") }, { name: say("Rooms with an area"), text: of(L.rooms) });
    if (L.openings[1]) rows.push({ name: say("Doors and windows with a sensor"), text: of(L.openings) }); if (L.things[1]) rows.push({ name: say("Lamps and other things with a device"), text: of(L.things) });
    if (L.gone?.length) rows.push({ name: say("Not in Home Assistant any more"), text: L.gone.length > MOST ? say("{a} and {n} more", { a: L.gone.slice(0, MOST).join(", "), n: L.gone.length - MOST }) : L.gone.join(", ") });
  }
  notes.push(say("Outer measures go over the whole building, from outer wall to outer wall, also where a corner is missing. Rooms are measured between the walls."), ...(R.floors.some((f) => f.buildings.some((b) => b.shares)) ? [say("A wall between two buildings is in the outer measures of both.")] : []), ...(R.floors.some((f) => f.rooms.some((r) => r.outdoors)) ? [say("A balcony on the building is in its outer measures, but not in the sums of the rooms.")] : []), say("Worked out from the model of the home. Measure on site before you order or build."));
  return { rows, notes };
}
export const receiptHtml = (T) => `<table class="pskvitto"><tbody>${T.rows.map((r) => (r.heading ? `<tr class="psgrupp"><th scope="rowgroup" colspan="3">${esc(r.heading)}</th></tr>` : `<tr><th scope="row">${r.sum ? `<b>${esc(r.name)}</b>` : esc(r.name)}</th>${r.text != null ? `<td colspan="2">${esc(r.text)}</td>` : `<td>${esc(r.size)}</td><td>${r.sum ? `<b>${esc(r.area)}</b>` : esc(r.area)}</td>`}</tr>`)).join("")}</tbody></table>${T.notes.map((n) => `<p class="sam">${esc(n)}</p>`).join("")}`;

const LINE = 6.2, TOP = 15, SIZE = 3.2, NOTE = 2.8;   // mm
/** Text in rows no wider than w. A word that is wider than that, such as the name of an entity, is broken. */
function wrap(s, w, size) {
  const out = [""]; for (let word of String(s).split(" ")) {
    const t = out[out.length - 1] ? `${out[out.length - 1]} ${word}` : word; if (width(t, size) <= w) { out[out.length - 1] = t; continue; } if (out[out.length - 1]) out.push("");
    while (width(word, size) > w && word.length > 1) { let n = word.length; while (n > 1 && width(word.slice(0, n), size) > w) n--; out[out.length - 1] = word.slice(0, n); out.push(""); word = word.slice(n); } out[out.length - 1] = word;
  }
  return out;
}
/** The receipt on paper, upright, as many sheets as it takes: [{ svg, page }]. o as in receiptTable, and { name, date, paper }. */
export function receiptSheets(h, R, o = {}) {
  const T = receiptTable(h, R, o), [H, W] = PAPER[o.paper] || (inFeet(h) ? PAPER.letter : PAPER.a4), right = W - MARGIN, full = right - MARGIN, mid = right - full * 0.17, first = full * 0.46, bottom = H - MARGIN;
  const text = (x, y, t, more = "", size = SIZE) => `<text x="${r2(x)}" y="${r2(y)}" font-size="${size}" ${more}>${esc(t)}</text>`, rule = (y) => `<path d="M${MARGIN} ${r2(y)}H${r2(right)}" stroke="#bbb" stroke-width=".12"/>`, bold = 'font-weight="600"', end = 'text-anchor="end"';
  const blocks = T.rows.map((r, i) => {
    if (r.heading) return { high: LINE + 2, next: true, draw: (y) => text(MARGIN, y + LINE, r.heading, bold) + rule(y + LINE + 2) };
    const name = wrap(r.name, first - 3, SIZE), more = r.text != null ? wrap(r.text, full - first, SIZE) : [], n = Math.max(name.length, more.length), b = r.sum ? bold : "";
    return { high: LINE + (n - 1) * 4.4, next: !!T.rows[i + 1]?.sum, draw: (y) => name.map((t, k) => text(MARGIN, y + 4.2 + k * 4.4, t, b)).join("") + more.map((t, k) => text(MARGIN + first, y + 4.2 + k * 4.4, t)).join("") + (r.size ? text(mid, y + 4.2, r.size, end) : "") + (r.area ? text(right, y + 4.2, r.area, `${end} ${b}`) : "") + rule(y + LINE + (n - 1) * 4.4) };
  });
  const foot = T.notes.flatMap((t) => wrap(t, full, NOTE)); blocks.push({ high: 4 + foot.length * 4.2, draw: (y) => foot.map((t, k) => text(MARGIN, y + 6 + k * 4.2, t, 'fill="#444"', NOTE)).join("") });
  const sheets = [[]]; let y = MARGIN + TOP;
  blocks.forEach((b, i) => { const need = b.high + (b.next ? blocks[i + 1].high : 0); if (y + need > bottom && sheets[sheets.length - 1].length) { sheets.push([]); y = MARGIN + TOP; } sheets[sheets.length - 1].push(b.draw(y)); y += b.high; });   // a heading is never last on its sheet
  const title = [o.name, say("Receipt of the home")].filter(Boolean).join(" · "), head = wrap(title, full, 4.6);
  return sheets.map((s, n) => ({ page: [W, H], svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${W}mm" height="${H}mm" viewBox="0 0 ${W} ${H}" font-family="Geist,Roboto,Helvetica,Arial,sans-serif" fill="#111"><title>${esc(title)}</title><rect width="${W}" height="${H}" fill="#fff"/>${text(MARGIN, MARGIN + 5, head.length > 1 ? head[0].trimEnd() + "…" : head[0], bold, 4.6)}${text(MARGIN, MARGIN + 10.5, [o.date, sheets.length > 1 && say("Sheet {a} of {b}", { a: n + 1, b: sheets.length })].filter(Boolean).join(" · "), "", NOTE)}${s.join("")}</svg>` }));
}
