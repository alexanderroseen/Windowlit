

import { icon } from "./icons.js";
import { esc } from "./text.js";
import { t, hhmm } from "./lang.js";
import { leftLabel, leftText, timeLeftList } from "./time-left.js";
import { dom, nameLabel } from "./home-status.js";
import { notHouse, openingName } from "./house-openings.js";
import { inArea } from "./quick-changes.js";

export const MIN_W = 60, MIN_H = 30, EVENT_MS = 30 * 60e3, MODES = ["name", "temp", "none"];
export const CSS = `
  .bild .tb{position:absolute;transform:translate(-50%,-50%);padding:1px 6px;border-radius:var(--sg-r-pill);background:var(--sg-p-grafit-a92);color:var(--sg-p-grafit-100);font-size:.8em;font-weight:var(--sg-vikt-halv);line-height:1.3;white-space:nowrap;pointer-events:none;font-variant-numeric:tabular-nums}
  .sk-ov .pl.ev{flex:0 1 230px;min-width:0}.sk-ov .pl.ev.tom{visibility:hidden}.bild[data-a=column] .sk-ov .pl.lf{flex:none;white-space:normal;border-radius:14px}
`;

export const areaOf = (h, e) => { const en = (h.entities || {})[e]; return en ? en.area_id || ((h.devices || {})[en.device_id] || {}).area_id || null : null; };

export function roomTemp(h, area) {
  if (!area) return null;
  for (const e of inArea(h, area)) {
    if (!h.states[e]) continue; const S = h.states[e], v = e.startsWith("climate.") ? S.attributes.current_temperature : e.startsWith("sensor.") && S.attributes.device_class === "temperature" ? S.state : null;
    if (v !== null && v !== undefined && v !== "" && Number.isFinite(Number(v))) return Number(v);
  }
  return null;
}
export const fmtTemp = (v) => `${String(Math.round(v * 10) / 10).replace(".", ",")}°`;

export const hasTemps = (room) => room.some((r) => r.box && r.temp !== null && r.temp !== undefined);
export const nextMode = (cur, temps) => { const L = temps ? MODES : ["name", "none"], i = L.indexOf(cur); return L[(i + 1) % L.length]; };
export const modeIcon = (m) => (m === "temp" ? "thermometer" : "eye");
export const modeLabel = (h, m) => t(h, m === "temp" ? "Show: temperature" : m === "name" ? "Show: names" : "Show: nothing");

const STEPS = [0, 14, -14, 26, -26, 38, -38];   // px from the middle of the room
export function tempTags(b, room) {
  b.querySelectorAll(".tb").forEach((x) => x.remove());
  const B = b.getBoundingClientRect(), S = (b.querySelector("svg") || b).getBoundingClientRect(); if (!S.width) return;
  const px = (v, a) => (a ? S.top - B.top + v * S.height : S.left - B.left + v * S.width).toFixed(1);
  b.insertAdjacentHTML("beforeend", room.filter((r) => r.box && r.temp !== null && r.temp !== undefined && (r.box[2] - r.box[0]) * S.width >= MIN_W && (r.box[3] - r.box[1]) * S.height >= MIN_H)
    .map((r) => `<span class="tb" aria-hidden="true" style="left:${px((r.box[0] + r.box[2]) / 2)}px;top:${px((r.box[1] + r.box[3]) / 2, 1)}px">${esc(fmtTemp(r.temp))}</span>`).join(""));
  const hit = (a, c) => a.left < c.right + 2 && c.left < a.right + 2 && a.top < c.bottom + 2 && c.top < a.bottom + 2;
  const taken = [...b.querySelectorAll(".oppna,.zk,.vy,.sk-ov .pl,.skpl .lbl")].map((x) => x.getBoundingClientRect());
  // the plan writes the room's name in the middle: the temperature then goes right below it, or above
  b.querySelectorAll(".tb").forEach((x) => { const r = x.getBoundingClientRect(), y0 = parseFloat(x.style.top);
    const at = (d) => ({ left: r.left, right: r.right, top: r.top + d, bottom: r.bottom + d }), free = (q) => q.left >= B.left && q.right <= B.right && q.top >= B.top && q.bottom <= B.bottom && !taken.some((c) => hit(q, c));
    const d = STEPS.find((v) => free(at(v))); if (d === undefined) return x.remove(); if (d) x.style.top = (y0 + d).toFixed(1) + "px"; taken.push(at(d)); });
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
export const leftPill = (h) => { const [x, ...more] = timeLeftList(h); return x ? `<span class="pl lf">${icon(x.kind === "oven" ? "clock" : "laundry")}${esc(`${leftLabel(h, x)}: ${leftText(h, x)}${more.length ? " " + t(h, "and {n} more", { n: more.length }) : ""}`)}</span>` : ""; };
export const eventPill = (h) => { const ev = lastEvent(h); return ev ? `<span class="pl ev">${icon("clock")}<span class="tx">${esc(ev.text)}</span></span>` : `<span class="pl ev tom" aria-hidden="true"></span>`; };
