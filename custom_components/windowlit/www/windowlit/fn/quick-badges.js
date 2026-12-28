

import { icon } from "./icons.js";
import { esc } from "./text.js";
import { t, hhmm } from "./lang.js";
import { leftLabel, leftText, timeLeftList } from "./time-left.js";
import { dom, OPENING } from "./home-status.js";
import { notHouse, openingName, helper } from "./house-openings.js";
import { inArea, onDevice } from "./quick-changes.js";
import { isThermometer, roomThermometer } from "./room-facts.js";

export const MIN_W = 60, MIN_H = 30, EVENT_MS = 30 * 60e3, MODES = ["name", "temp", "none"];
export const CSS = `
  .bild .tb{position:absolute;transform:translate(-50%,-50%);padding:1px 6px;border-radius:var(--sg-r-pill);background:var(--sg-p-grafit-a92);color:var(--sg-p-grafit-100);font-size:.8em;font-weight:var(--sg-vikt-halv);line-height:1.3;white-space:nowrap;pointer-events:none;font-variant-numeric:tabular-nums}
  .bild .tb.near{display:inline-flex;align-items:center;gap:4px}.bild .tb .sg-i{--sg-ikon-storlek:1.15em}.bild .tb.op{box-shadow:0 0 0 2px var(--sg-bild-oppen)}
  .bild .tvl{position:absolute;inset:0;pointer-events:none;transform:var(--zt,none);transform-origin:0 0}.bild .tvl i,.bild .tvl svg{position:absolute;inset:0;width:100%;height:100%}
  .bild .tvl b{position:absolute;aspect-ratio:1;transform:translate(-50%,-50%);background:radial-gradient(closest-side,var(--sg-p-skiffer-300),transparent);opacity:.8}
  .bild .tvl line{vector-effect:non-scaling-stroke;stroke-linecap:round;stroke:var(--sg-p-skiffer-300);stroke-width:4}.bild .tvl line.k{stroke:#14161a;stroke-width:7}
  .sk-ov .pl.ev{flex:0 1 230px;min-width:0}.sk-ov .pl.ev.tom{visibility:hidden}.bild[data-a=column] .sk-ov .pl.lf{flex:none;white-space:normal;border-radius:14px}
`;

export const areaOf = (h, e) => { const en = (h.entities || {})[e]; return en ? en.area_id || ((h.devices || {})[en.device_id] || {}).area_id || null : null; };

/** What the room sheet says as well, so that a room never has two temperatures. */
export function roomTemp(h, area) {
  const T = area && roomThermometer(h, area, inArea(h, area).filter((e) => h.states[e] && (e.startsWith("climate.") || isThermometer(h, e))), (d) => onDevice(h, d)); return T && T.available ? T.value : null;
}
export const fmtTemp = (v) => `${String(Math.round(v * 10) / 10).replace(".", globalThis.sgD || ",")}°`;

export const hasTemps = (room) => room.some((r) => r.box && r.temp !== null && r.temp !== undefined);
export const nextMode = (cur, temps) => { const L = temps ? MODES : ["name", "none"], i = L.indexOf(cur); return L[(i + 1) % L.length]; };
export const modeIcon = (m) => (m === "temp" ? "thermometer" : "eye");
export const modeLabel = (h, m) => t(h, m === "temp" ? "Show: temperature" : m === "name" ? "Show: names" : "Show: nothing");

// ---------- what a room shows when the picture is zoomed in ----------
const canOpen = (h, e) => { const c = (h.states[e].attributes || {}).device_class; return dom(e) === "binary_sensor" ? OPENING.has(c) : dom(e) === "cover" && ["garage", "door", "gate"].includes(c); };
let car = null;   // what is a car, a fridge or a letter box is asked once for each set of states, and only when something is open
/** How many doors and windows stand open in the room. The door of a fridge and "any door open" do not count. */
export function roomOpen(h, area) {
  const l = area ? inArea(h, area).filter((e) => h.states[e] && ["on", "open"].includes(h.states[e].state) && canOpen(h, e) && !helper(h, e) && !((h.entities || {})[e] || {}).hidden) : []; if (!l.length) return 0;
  if (!car || car.states !== h.states) car = { states: h.states, set: notHouse(h) }; return l.filter((e) => !car.set.has(e)).length;
}
const SCREEN = new Set(["on", "off", "standby", "playing", "paused", "buffering"]);
/** The same rule as in 3D (control.js, tvRunning): the television itself decides when it answers, else whether something plays on it. */
export function tvOn(h, players) {
  const S = (players || []).map((e) => h.states[e]).filter(Boolean), own = S.filter((s) => (s.attributes || {}).device_class === "tv" && SCREEN.has(s.state));
  return own.length ? own.some((s) => !["off", "standby"].includes(s.state)) : S.some((s) => ["playing", "buffering"].includes(s.state));
}
/** The televisions that are on: [key, markup] each. The screen itself, and its light inside the walls of the room (top). line and top are 0-1 of the frame. */
export function tvLights(room) {
  const pc = (v) => (v * 100).toFixed(2) + "%";
  return room.flatMap((r) => (r.tv || []).filter((v) => v.on && Array.isArray(v.line) && v.line.length === 2).map((v, i) => {
    const [[a, c], [d, e]] = v.line, size = Math.max(0.1, Math.hypot(d - a, e - c) * 3), at = `x1="${a}" y1="${c}" x2="${d}" y2="${e}"`;
    return [`${r.id} ${i}`, `<span><i${(v.top || []).length > 2 ? ` style="clip-path:polygon(${v.top.map((q) => q.map(pc).join(" ")).join(",")})"` : ""}><b style="left:${pc((a + d) / 2)};top:${pc((c + e) / 2)};width:${pc(size)}"></b></i><svg viewBox="0 0 1 1" preserveAspectRatio="none" aria-hidden="true"><line class="k" ${at}/><line ${at}/></svg></span>`];
  }));
}
/** What the sign says, as [text, icon]: the temperature, that something is open, that the television is on. */
const facts = (h, r) => [r.temp !== null && r.temp !== undefined ? [fmtTemp(r.temp)] : null, r.open ? [t(h, "Open now"), "door"] : null, (r.tv || []).some((v) => v.on) ? [t(h, "TV on"), "tv"] : null].filter(Boolean);
export const factText = (h, r) => facts(h, r).map((x) => x[0]);

const STEPS = [0, 14, -14, 26, -26, 38, -38], FAR = [...STEPS, 54, -54, 72, -72, 96, -96], ASIDE = [0, -36, 36, -72, 72];   // px from the middle of the room, down and to the side
/** h given = zoomed in: each sign has everything the room can tell, in the middle of the part of the room that is seen. */
export function tempTags(b, room, h = null) {
  b.querySelectorAll(".tb").forEach((x) => x.remove());
  const B = b.getBoundingClientRect(), S = (b.querySelector("svg") || b).getBoundingClientRect(); if (!S.width) return;
  if (h) return nearTags(b, room, h, B, S);
  const px = (v, a) => (a ? S.top - B.top + v * S.height : S.left - B.left + v * S.width).toFixed(1);
  b.insertAdjacentHTML("beforeend", room.filter((r) => r.box && r.temp !== null && r.temp !== undefined && (r.box[2] - r.box[0]) * S.width >= MIN_W && (r.box[3] - r.box[1]) * S.height >= MIN_H)
    .map((r) => `<span class="tb" aria-hidden="true" style="left:${px((r.box[0] + r.box[2]) / 2)}px;top:${px((r.box[1] + r.box[3]) / 2, 1)}px">${esc(fmtTemp(r.temp))}</span>`).join(""));
  place(b, B, STEPS);
}
function nearTags(b, room, h, B, S) {
  const seen = (lo, hi, from, size, end) => [Math.max(0, from + lo * size), Math.min(end, from + hi * size)], out = [], seenOf = [];
  for (const r of room) {
    const f = r.box ? facts(h, r) : []; if (!f.length) continue;
    const x = seen(r.box[0], r.box[2], S.left - B.left, S.width, B.width), y = seen(r.box[1], r.box[3], S.top - B.top, S.height, B.height); if (x[1] - x[0] < MIN_W || y[1] - y[0] < MIN_H) continue;
    seenOf.push([...x, ...y]); out.push(`<span class="tb near${r.open ? " op" : ""}" aria-hidden="true" style="left:${((x[0] + x[1]) / 2).toFixed(1)}px;top:${((y[0] + y[1]) / 2).toFixed(1)}px">${f.map(([s, i]) => (i ? icon(i) : "") + `<span>${esc(s)}</span>`).join("")}</span>`);
  }
  b.insertAdjacentHTML("beforeend", out.join("")); place(b, B, FAR, seenOf);
}
// Each sign as near its place as the buttons, the names and the dots of the lamps let it; none at all when there is no room for it.
// seen: the part of each room that is seen (left, right, top, bottom in the frame). Its sign stays there, or it would be read as the sign of the room beside it.
// list, aside, beside, gone: for the values where things stand (quick-values.js): their own signs, how far to the side, what more to keep clear of, and what to do without room.
export function place(b, B, steps, seen = null, { list = b.querySelectorAll(".tb"), aside = seen ? ASIDE : [0], beside = steps === FAR ? ",.prick i,.skpl circle" : ",.skpl circle", gone = (x) => x.remove() } = {}) {
  const hit = (a, c) => a.left < c.right + 2 && c.left < a.right + 2 && a.top < c.bottom + 2 && c.top < a.bottom + 2;
  const taken = [...b.querySelectorAll(".oppna,.zk,.vy,.sk-ov .pl,.skpl .lbl,.nm:not(.bort)" + beside)].map((x) => x.getBoundingClientRect());
  // the plan writes the room's name in the middle: the temperature then goes right below it, or above
  list.forEach((x, i) => { const r = x.getBoundingClientRect(), x0 = parseFloat(x.style.left), y0 = parseFloat(x.style.top), own = seen && seen[i];
    const at = ([e, d]) => ({ left: r.left + e, right: r.right + e, top: r.top + d, bottom: r.bottom + d }), home = ([e, d]) => !own || (x0 + e >= own[0] && x0 + e <= own[1] && y0 + d >= own[2] && y0 + d <= own[3]);
    const free = (q) => q.left >= B.left && q.right <= B.right && q.top >= B.top && q.bottom <= B.bottom && !taken.some((c) => hit(q, c));
    const to = aside.flatMap((e) => steps.map((d) => [e, d])).find((v) => home(v) && free(at(v))); if (!to) return gone(x);
    if (to[0]) x.style.left = (x0 + to[0]).toFixed(1) + "px"; if (to[1]) x.style.top = (y0 + to[1]).toFixed(1) + "px"; taken.push(at(to)); });
}

// What is worth knowing about the house: people, its locks and its doors. A car door or the freezer is not.
const SUMMED = new Set(["template", "group"]);   // "Any door open" says the same thing once more
export function lastEvent(h, now = Date.now()) {
  let best = null; const other = notHouse(h);
  for (const e of Object.keys(h.states)) {
    const S = h.states[e], d = dom(e), at = Date.parse(S.last_changed || ""); if (!(at > now - EVENT_MS) || at > now + 6e4 || other.has(e) || (d === "binary_sensor" && SUMMED.has(((h.entities || {})[e] || {}).platform))) continue;
    const dc = S.attributes.device_class; let key = null;
    if (d === "person" && (S.state === "home" || S.state === "not_home")) key = S.state === "home" ? "{n} came home" : "{n} left home";
    else if (d === "lock" && (S.state === "locked" || S.state === "unlocked")) key = S.state === "locked" ? "{n} was locked" : "{n} was unlocked";
    else if ((d === "cover" && ["garage", "door", "gate"].includes(dc)) || (d === "binary_sensor" && ["door", "window", "opening", "garage_door"].includes(dc))) key = ["on", "open"].includes(S.state) ? "{n} was opened" : ["off", "closed"].includes(S.state) ? "{n} was closed" : null;
    if (key && (!best || at > best.at)) best = { at, text: t(h, key, { n: openingName(h, e) }) + " " + hhmm(h, at) };
  }
  return best;
}

/** The machine that is done first: "Washing: 25 min left, done 18:40", and how many more there are. "" when none has time left. */
export const leftPill = (h) => { const [x, ...more] = timeLeftList(h); return x ? `<span class="pl lf">${icon(/^(oven|print)$/.test(x.kind) ? "clock" : "laundry")}<span class="tx">${esc(`${leftLabel(h, x)}: ${leftText(h, x)}${more.length ? " " + t(h, "and {n} more", { n: more.length }) : ""}`)}</span></span>` : ""; };
export const eventPill = (h) => { const ev = lastEvent(h); return ev ? `<span class="pl ev">${icon("clock")}<span class="tx">${esc(ev.text)}</span></span>` : `<span class="pl ev tom" aria-hidden="true"></span>`; };
