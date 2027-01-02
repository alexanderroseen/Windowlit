import { icon, ICONS } from "./icons.js";
import { esc } from "./text.js";
import { t } from "./lang.js";
import { areaOfEntity, areaOfRoom, roomRobots, vacuumFor } from "./room-facts.js";
import { machineIcon, machineSay, machinesNow, standsIn } from "./room-machines.js";
import { canDim, isOn, pctOf } from "./quick-lamp-sheet.js";
import { lampsOnce } from "./quick-room-list.js";
import { place } from "./quick-badges.js";
import { LONG_MS, MOVE_PX } from "./quick-dots.js";

const HELD_MS = 700, SPAN_PX = 220;   // SPAN_PX: so far does the finger go from dark to full strength

/* What the picture of the house is used for just now. "" = as always. "lights" = one sign for each room with lamps, and nothing else on the picture. "machines" = the same for the rooms with a washing machine, a dishwasher, an oven … "clean" = the rooms that a robot vacuum can be sent to, to choose among.
   The choice belongs to the screen that shows the card (quick-card.js, houseMode), never to the settings of the card. */
export const HOUSE_MODES = ["lights", "machines", "clean"];
// the bulb of a lamp's button, drawn by the stylesheet: a drawing in the page would be taken for the one of the rooms
const bulb = (fill) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='${fill}' stroke='#000' stroke-width='2' stroke-linecap='round'>${ICONS.lightBulb}</svg>`)}") center/contain no-repeat`;
/** Half the width of that button on the screen: it grows with the zoom. */
export const bulbSize = (s) => Math.min(14, 4.5 * s);
export const CSS = `
  .bild .hms{position:absolute;transform:translate(-50%,-50%);translate:var(--tx,0) var(--ty,0);display:flex;align-items:center;gap:4px;box-sizing:border-box;padding:2px 8px;border:1px solid var(--sg-kant);border-radius:var(--sg-r-pill);background:var(--sg-p-grafit-a92);color:var(--sg-p-grafit-100);font-size:var(--sg-fs-s);line-height:1.3;white-space:nowrap;pointer-events:none;font-variant-numeric:tabular-nums}
  .bild .hms b{font-weight:var(--sg-vikt-halv)}.bild .hms .sg-i{--sg-ikon-storlek:1.15em;flex:none}.bild .hms.on{background:var(--sg-p-barnsten-yta);border-color:var(--sg-tand-kant);color:#fff}.bild .hms:is(.s,.xs) .n,.bild .hms.xs b{display:none}.bild .hms.xs{padding:5px}.sk[data-mode=lights] .bild .hms.on:not(.gone) .sg-i{fill:currentColor}
  .bild .hms.mc{width:max-content;max-width:calc(100% - 8px);flex-direction:column;align-items:stretch;gap:2px;border-radius:14px}.bild .hms.mc .n,.bild .hms.mc b{min-width:0;white-space:normal;overflow-wrap:anywhere}.bild .hms .ln{display:flex;align-items:center;gap:4px}.bild .hms .ln b{margin-left:auto;padding-left:6px}
  .bild .hms.mk{width:max-content;max-width:min(11rem,calc(100% - 8px));border-color:var(--sg-varning);border-radius:14px;color:#fff}.bild .hms.mk .sg-i{color:var(--sg-varning)}.bild .hms.mk.off{border-color:var(--sg-tand-kant)}.bild .hms.mk.off .sg-i{color:inherit}.bild .hms.mk .n{min-width:0;white-space:normal;overflow-wrap:anywhere}
  .bild .hdim{position:absolute;transform:translate(-50%,-100%);z-index:3;display:flex;align-items:center;gap:8px;max-width:calc(100% - 16px);box-sizing:border-box;padding:8px 14px;border:1px solid var(--sg-tand-kant);border-radius:var(--sg-r-pill);background:var(--sg-p-grafit-a92);color:#fff;font-size:1.125rem;font-weight:var(--sg-vikt-halv);line-height:1.2;white-space:nowrap;pointer-events:none;font-variant-numeric:tabular-nums}.bild .hdim .n{overflow:hidden;text-overflow:ellipsis}
  .sk[data-mode=lights] .bild:not(.zoom){touch-action:pan-y}
  /* zoomed in, the lamp itself is the button: a bulb that grows with the zoom, filled when it is lit */
  .sk[data-mode=lights] .bild.z2 .prick i{--pd:calc(min(28px,9px * var(--zs,1)) / var(--zs,1));display:grid;place-items:center;width:var(--pd);height:var(--pd);border-width:calc(1.5px / var(--zs,1));box-shadow:0 0 0 calc(1.5px / var(--zs,1)) rgba(0,0,0,.6)}.sk[data-mode=lights] .bild.z2 .prick button:not(.pa) i{background:var(--sg-p-grafit-a92);color:#fff}.sk[data-mode=lights] .bild.z2 .prick .pa i{color:#14161a}
  .sk[data-mode=lights] .bild.z2 .prick i::before{content:"";width:calc(var(--pd) * .62);height:calc(var(--pd) * .62);background:currentColor;-webkit-mask:${bulb("none")};mask:${bulb("none")}}.sk[data-mode=lights] .bild.z2 .prick .pa i::before{-webkit-mask:${bulb("#000")};mask:${bulb("#000")}}
  .sk[data-mode] .zk [data-names]{display:none}.sk[data-mode] .bild:not(.z2) .prick{display:none}
`;

/** The lamps of a room as they are now: { on, total, gone }, or null for a room without lamps. A lamp that does not answer is neither on nor off: it is counted by itself. */
export function roomLamps(h, r) {
  const all = lampsOnce(h, r.lights || []).map((e) => h.states[e]).filter(Boolean); if (!all.length) return null;
  const there = all.filter((s) => s.state !== "unavailable" && s.state !== "unknown");
  return { on: there.filter(isOn).length, total: there.length, gone: all.length - there.length };
}
/** The number on the sign: "3 of 4", or that nothing in the room answers. */
export const lampText = (h, c) => (c.total ? t(h, "{a} of {b}", { a: c.on, b: c.total }) : t(h, "Not responding"));
/** The same for somebody who hears the room: "2 of 3 on, Not responding: 1". "" without lamps. */
export function lampAria(h, r) {
  const c = roomLamps(h, r); if (!c) return "";
  return [c.total ? t(h, "{a} of {b} on", { a: c.on, b: c.total }) : "", c.gone ? t(h, "Not responding") + (c.total ? `: ${c.gone}` : "") : ""].filter(Boolean).join(", ");
}
/** What the signs are made of, to know when they are to be written again. */
export const lampsKey = (h, rooms) => rooms.map((r) => { const c = roomLamps(h, r); return c ? [r.id, c.on, c.total, c.gone] : 0; });

export function signHtml(h, r) {
  const c = roomLamps(h, r); if (!c) return "";
  return `<span class="hms${c.on ? " on" : ""}${c.gone ? " gone" : ""}" data-n="${esc(r.id)}" aria-hidden="true">${icon(c.gone ? "warning" : "lightBulb")}<span class="n">${esc(r.nameLabel)}</span><b>${esc(lampText(h, c))}</b></span>`;
}

/* --- the machines ------------------------------------------------------------------------------------------------------ */
const wide = (r) => { const q = boxOf(r); return q && r.surface !== 0 ? (q[2] - q[0]) * (q[3] - q[1]) : 0; };
/** The things of each room, by the area that each is in: Map of room id → things. One area can be drawn as two rooms: the one that bears its name has the thing, else the larger.
 *  A thing that stands in the drawing is where it stands, whatever its area says: a dishwasher in the kitchen may have the area Laundry. */
function inRooms(h, rooms, all, areaOf) {
  const by = new Map(), at = all.length ? (rooms || []).filter((r) => wide(r) > 0).map((r) => ({ r, area: areaOfRoom(h, { area_id: r.area_id, light: r.lights }) })) : [];
  for (const m of all) {
    const there = standsIn(h, at.map((q) => q.r), m.device), area = areaOf(m), own = (r) => r.nameLabel === h.areas?.[area]?.name, [best] = there ? [there] : area ? at.filter((q) => q.area === area).map((q) => q.r).sort((a, b) => own(b) - own(a) || wide(b) - wide(a)) : [];
    if (best) by.set(best.id, [...(by.get(best.id) || []), m]);
  }
  return by;
}
/** The machines of each room (room-machines.js). */
export const machinesIn = (h, rooms) => inRooms(h, rooms, machinesNow(h), (m) => m.area);
/** What needs somebody, where it is: the rows that Home has at the top (dashboard-state.js, urgent) by room, [[room id, [{ icon, name, text }]]]. A row about several things is in the room of each.
 *  off: the rooms that go dark when the open sheet's button is pressed (dashboard-evening.js). */
export function marksIn(h, rooms, urgent, off = []) {
  const all = (urgent || []).flatMap((r) => [...new Set(r.ents || [r.ent])].map((e) => ({ device: h.entities?.[e]?.device_id, area: areaOfEntity(h, e), icon: r.icon, name: r.ents ? h.states[e]?.attributes?.friendly_name || r.name : r.name, text: r.text || "" })));
  const by = new Map([...inRooms(h, rooms, all, (m) => m.area)].map(([id, l]) => [id, l.map(({ icon: i, name, text }) => ({ icon: i, name, text }))]));
  for (const id of off) by.set(id, [...(by.get(id) || []), { icon: "lightBulb", name: t(h, "Will turn off"), off: true }]);
  return [...by];
}
const markSign = (h, r, l) => {
  const need = l.filter((m) => !m.off), off = l.find((m) => m.off), [a] = need;   // what needs somebody keeps its words when the room also goes dark
  return `<span class="hms mk${a ? "" : " off"}" data-n="${esc(r.id)}" aria-hidden="true">${icon((a || off).icon)}<span class="n">${a ? esc(need.length > 1 ? t(h, "{a} and {n} more", { a: a.name, n: need.length - 1 }) : a.name) : ""}${off ? `${a ? "<br>" : ""}<b>${esc(off.name)}</b>` : ""}</span></span>`;
};
export const markAria = (l) => (l || []).map((m) => [m.name, m.text].filter(Boolean).join(": ")).join(", ");
const machineSign = (h, r, l) => `<span class="hms mc${l.some((m) => m.does === "left" || m.does === "on") ? " on" : ""}" data-n="${esc(r.id)}" aria-hidden="true">${l.map((m) => `<span class="ln">${icon(machineIcon(m))}<span class="n">${esc(m.label)}</span><b>${esc(machineSay(h, m, true))}</b></span>`).join("")}</span>`;

/* --- the rooms to clean ------------------------------------------------------------------------------------------------- */
/** The rooms that a robot can be sent to one by one: Map of room id → { area, robot, start }. maps: what readVacuumMaps answered. One area can be drawn as two rooms: they are cleaned together. */
export function cleanRooms(h, rooms, maps) {
  const by = new Map(), known = new Map(), ids = roomRobots(h); if (!ids.length) return by;
  for (const r of rooms || []) {
    if (r.surface === 0) continue; const area = areaOfRoom(h, { area_id: r.area_id, light: r.lights }); if (!area) continue;
    if (!known.has(area)) known.set(area, vacuumFor(h, area, maps, ids)); const v = known.get(area); if (v) by.set(r.id, { area, robot: v.entity, start: v.start });
  }
  return by;
}
/** x: what dashboard-clean.js knows, { can, picked, run, now }: the rooms above, the areas that are chosen, those of the run that goes on, and the one the robot is in. */
const cleanOf = (x, r) => { const c = x && x.can.get(r.id); return c ? (x.picked.includes(c.area) ? "picked" : x.run.has(c.area) ? (x.now === c.area ? "now" : "run") : "free") : ""; };
const CLEAN_ICON = { now: "robot", run: "robot", picked: "tick", free: "plus" };
const cleanSign = (h, r, k) => `<span class="hms cl${k === "free" ? "" : " on"}" data-n="${esc(r.id)}" aria-hidden="true">${icon(CLEAN_ICON[k])}<span class="n">${esc(r.nameLabel)}</span>${k === "now" ? `<b>${esc(t(h, "Cleaning"))}</b>` : ""}</span>`;
const cleanAria = (h, k) => (k === "now" ? t(h, "Cleaning") : k === "run" ? t(h, "In this cleaning run") : k ? t(h, "Can be cleaned") : "");
/** What a press on the room does in this mode: true or false for a room that is on or off, null for one that opens. */
export const pressed = (h, mode, r, x) => { if (mode === "clean") { const k = cleanOf(x, r); return k ? k !== "free" : null; } const l = mode === "lights" ? roomLamps(h, r) : null; return l ? l.on > 0 : null; };

/* --- the same questions for every mode ----------------------------------------------------------------------------------- */
/** The sign of the room, "" for none. */
export const modeSign = (h, mode, rooms, r, x) => { if (mode === "lights") return signHtml(h, r); if (mode === "clean") { const k = cleanOf(x, r); return k ? cleanSign(h, r, k) : ""; } if (mode === "marks") { const l = x.get(r.id); return l ? markSign(h, r, l) : ""; } const l = machinesIn(h, rooms).get(r.id); return l ? machineSign(h, r, l) : ""; };
/** What is heard of the room, "" when it has nothing of what the mode shows. */
export const modeAria = (h, mode, rooms, r, x) => (mode === "lights" ? lampAria(h, r) : mode === "clean" ? cleanAria(h, cleanOf(x, r)) : (machinesIn(h, rooms).get(r.id) || []).map((m) => `${m.label}: ${machineSay(h, m)}`).join(", "));
export const modeKey = (h, mode, rooms, x) => (mode === "lights" ? lampsKey(h, rooms) : mode === "clean" ? rooms.map((r) => cleanOf(x, r)) : mode ? [...machinesIn(h, rooms)].map(([id, l]) => [id, l.map((m) => [m.label, machineSay(h, m)])]) : 0);

const NAME_PX = 20;   // a room to choose is known by its name: the sign may reach so far outside the room before it is left without
const DOWN = [0, 14, -14, 26, -26, 38, -38, 54, -54], ASIDE = [0, -24, 24, -48, 48];
const boxOf = (r) => r.box || (r.sb ? [r.middle[0] - r.sb[0] / 2, r.middle[1] - r.sb[1] / 2, r.middle[0] + r.sb[0] / 2, r.middle[1] + r.sb[1] / 2] : null);
export const clearSigns = (b) => b.querySelectorAll(".hms").forEach((x) => x.remove());
/** One sign for each room that has what the mode shows, in its middle. It says as much as the room has place for as it is seen now: name and number, the number, or only the icon, so the words come as somebody zooms in. The largest rooms choose first. */
export function modeSigns(b, mode, rooms, h, near = false, state = null) {
  clearSigns(b); const B = b.getBoundingClientRect(), S = (b.querySelector("svg") || b).getBoundingClientRect(); if (!S.width) return;
  const X = (v) => S.left - B.left + v * S.width, Y = (v) => S.top - B.top + v * S.height, size = (r) => { const q = boxOf(r); return q ? (q[2] - q[0]) * (q[3] - q[1]) : 0; }, at = (v, lo, hi) => Math.min(hi, Math.max(lo, v)).toFixed(1), tags = [];
  for (const r of rooms.filter((x) => x.surface !== 0 && boxOf(x)).sort((p, q) => size(q) - size(p))) {
    const html = modeSign(h, mode, rooms, r, state), q = boxOf(r), more = mode === "clean" ? NAME_PX : 0, x0 = Math.max(0, X(q[0]) - more), x1 = Math.min(B.width, X(q[2]) + more), y0 = Math.max(0, Y(q[1])), y1 = Math.min(B.height, Y(q[3])); if (!html || x1 <= x0 || y1 <= y0) continue;
    b.insertAdjacentHTML("beforeend", html); const x = b.lastElementChild;
    x.style.left = `${at(X(r.middle[0]), x0, x1)}px`; x.style.top = `${at(Y(r.middle[1]), y0, y1)}px`; tags.push({ x, seen: [x0, x1, y0, y1], w: x1 - x0 });
  }
  // Two machines without their names say nothing: such a sign is wider than its room rather than short of its words. In its room when it fits there, else as near as it can be, and always inside the picture.
  if (mode === "machines" || mode === "marks") {
    const spot = (l, seen, gone) => place(b, B, DOWN, seen, { list: l.map((q) => q.x), aside: ASIDE, beside: ",.hms.ok" + (near ? ",.prick i" : "") + (mode === "marks" ? ",.tb" : ""), gone });
    for (const q of tags) {
      const w = q.x.offsetWidth / 2 + 4, H = q.x.offsetHeight / 2 + 4; q.x.style.left = `${at(parseFloat(q.x.style.left), w, B.width - w)}px`; q.x.style.top = `${at(parseFloat(q.x.style.top), H, B.height - H)}px`;
      spot([q], [q.seen], () => spot([q], null, () => {})); q.x.classList.add("ok");
    }
    return;
  }
  const small = [], put = (l, beside, gone) => place(b, B, DOWN, l.map((q) => q.seen), { list: l.map((q) => q.x), aside: ASIDE, beside, gone });
  const fits = (q) => q.x.getBoundingClientRect().width <= q.w, bare = [], least = (q) => { q.x.classList.replace("s", "xs"); bare.push(q); };
  const full = tags.filter((q) => { if (fits(q)) return true; q.x.classList.add("s"); small.push(q); return false; });
  // a sign that is waiting for its place must not be in the way of the others: only those that have got one are kept clear of
  put(full, near ? ",.prick i,.skpl [class^=pd-]" : ",.none", (x) => { x.classList.add("s"); small.push(full.find((q) => q.x === x)); }); full.forEach((q) => { if (!q.x.classList.contains("s")) q.x.classList.add("ok"); });
  const beside = ",.hms.ok" + (near ? ",.prick i,.skpl [class^=pd-]" : ""), some = small.filter((q) => fits(q) || least(q));
  put(some, beside, (x) => least(some.find((q) => q.x === x))); some.forEach((q) => { if (q.x.classList.contains("s")) q.x.classList.add("ok"); });
  put(bare, beside, (x) => x.remove());
}

/** What a drag on the room changes: { lamps, pct }, those that are lit and can be dimmed, or in a dark room all that can. null when none can. */
export function roomDim(h, list) {
  const can = lampsOnce(h, list || []).filter((e) => { const s = h.states[e]; return s && e.startsWith("light.") && s.state !== "unavailable" && s.state !== "unknown" && canDim(s); }), lit = can.filter((e) => isOn(h.states[e])), lamps = lit.length ? lit : can;
  return lamps.length ? { lamps, pct: lit.length ? Math.round(lit.reduce((s, e) => s + pctOf(h.states[e]), 0) / lit.length) : 0 } : null;
}
/** The strength under the finger, above it so that the hand does not hide it. pct null: away with it. */
export function showDim(b, at, name = "", pct = null) {
  let x = b.querySelector(".hdim"); if (pct === null) { if (x) x.remove(); return; }
  if (!x) { b.insertAdjacentHTML("beforeend", `<span class="hdim" aria-hidden="true">${icon("lightBulb")}<span class="n"></span><b></b></span>`); x = b.lastElementChild; x.querySelector(".n").textContent = name; }
  x.querySelector("b").textContent = `${pct} %`; const B = b.getBoundingClientRect(), w = x.offsetWidth / 2 + 8, y = at.y - B.top;
  x.style.left = `${Math.min(B.width - w, Math.max(w, at.x - B.left)).toFixed(0)}px`; x.style.top = `${(y - 32 - x.offsetHeight < 8 ? Math.min(B.height - 8, y + 32 + x.offsetHeight) : y - 32).toFixed(0)}px`;
}
/** A finger that goes sideways over a room changes the strength of its lamps; up and down still scrolls the page. on(): is that so now? from(id): the strength to begin with, or null when nothing in the room can be dimmed.
 *  show(id, pct, at): while it goes on, with pct null when it is broken off. set(id, pct): the finger is lifted. */
export function dragRoom(root, { on, from, show, set }) {
  let g = null, done = 0; const drop = () => { const l = g && g.live; if (l) show(g.id, null); g = null; };
  root.addEventListener("pointerdown", (ev) => {
    if (g) return drop();   // a second finger zooms
    const p = ev.target.closest && ev.target.closest(".bild polygon[data-r]"); if (!on() || !p || ev.button > 0) return; g = { id: p.dataset.r, ptr: ev.pointerId, x: ev.clientX, y: ev.clientY, b: p.closest(".bild"), live: false };
  });
  root.addEventListener("pointermove", (ev) => {
    if (!g || ev.pointerId !== g.ptr) return; const dx = ev.clientX - g.x, dy = ev.clientY - g.y;
    if (!g.live) {
      if (Math.hypot(dx, dy) <= MOVE_PX) return; const pct = on() && Math.abs(dx) > Math.abs(dy) ? from(g.id) : null; if (pct === null) { g = null; return; }
      Object.assign(g, { live: true, start: pct, pct, x: ev.clientX }); try { g.b.setPointerCapture(g.ptr); } catch (e) { /* a pointer that has gone already */ }
      return show(g.id, pct, { x: ev.clientX, y: ev.clientY });
    }
    if (!on()) return drop(); g.pct = Math.max(0, Math.min(100, Math.round(g.start + (dx / SPAN_PX) * 100))); show(g.id, g.pct, { x: ev.clientX, y: ev.clientY });
  });
  root.addEventListener("pointerup", (ev) => { if (!g || ev.pointerId !== g.ptr) return; const q = g; drop(); if (!q.live) return; done = Date.now(); if (q.pct !== q.start) set(q.id, q.pct); });
  root.addEventListener("pointercancel", (ev) => { if (g && ev.pointerId === g.ptr) drop(); });
  // the click that ends the drag is no press on the room
  root.addEventListener("click", (ev) => { if (!done || !ev.detail) return; const now = Date.now() - done < HELD_MS; done = 0; if (now) { ev.stopPropagation(); ev.preventDefault(); } }, true);
}

/** A finger that stays on a room opens it, and so does the menu key: the short press is for the lamps. on(): is that so now? moved(): has the finger dragged the picture. */
export function holdRoom(root, { on, moved, open }) {
  let g = null, done = 0; const stop = () => { if (g) clearTimeout(g.t); g = null; }, room = (ev) => { const p = ev.target.closest && ev.target.closest(".bild polygon[data-r]"); return on() && p ? p.dataset.r : ""; };
  root.addEventListener("pointerdown", (ev) => { const id = room(ev), two = !!g; stop(); if (!id || two || ev.button > 0) return; g = { x: ev.clientX, y: ev.clientY, t: setTimeout(() => { g = null; if (!on() || moved()) return; done = Date.now(); open(id); }, LONG_MS) }; });
  root.addEventListener("pointermove", (ev) => { if (g && Math.hypot(ev.clientX - g.x, ev.clientY - g.y) > MOVE_PX) stop(); });
  for (const e of ["pointerup", "pointercancel"]) root.addEventListener(e, stop);
  root.addEventListener("contextmenu", (ev) => { const id = room(ev); if (!id && Date.now() - done > HELD_MS) return; ev.preventDefault(); if (!id) return; stop(); done = Date.now(); open(id); });
  // the click that ends the long press is not a press on what has come up under the finger
  root.addEventListener("click", (ev) => { if (!done || !ev.detail) return; const held = Date.now() - done < HELD_MS; done = 0; if (held) { ev.stopPropagation(); ev.preventDefault(); } }, true);
}
