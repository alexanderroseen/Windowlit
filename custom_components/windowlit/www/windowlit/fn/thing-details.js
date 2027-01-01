/* Imported only with the card. Only the single reading shown in the chart is requested. */
import { reading } from "./item-state.js";
import { esc } from "../overview.js";
import { t, hhmm, shortDate } from "./lang.js";
import { line } from "./ui/kurva.js";
import { thumb } from "./thumbnail.js";
import { TYPES } from "./kit.js";
import { stateWord } from "./text.js";
import { okS } from "./system/contract.js";

const numeric = s => okS(s) && typeof s.state === "string" && s.state.trim() && Number.isFinite(Number(s.state));
const tyre = /tyre|tire|tpms|däck|dack|reifen|pneu|neum[aá]tico|ruota|opona|rengas|bandenspanning/i;
const name = (h, e) => h.states[e].attributes?.friendly_name || e.split(".")[1].replace(/_/g, " ");
const missing = (h, s) => t(h, s?.state === "unknown" ? "Unknown" : "Not responding");
const details = { battery: "Battery", power: "Power", signal_strength: "Signal strength", temperature: "Temperature", humidity: "Humidity" };

export function deviceRows({ h, all, kind, type }, rows) {
  const car = kind === "car", seen = new Set(rows.map(r => r.from));
  if (!car && kind !== "detail" && type !== "garageDoorOpener") return;
  for (const e of all) {
    if (seen.has(e)) continue;
    const s = h.states[e], a = s.attributes || {}, unit = a.unit_of_measurement, dc = a.device_class;
    const append = (key, label, text) => rows.push({ key, label, text, from: e });
    if (car) {
      if (/^lock\./.test(e) || (/^binary_sensor\./.test(e) && dc === "lock")) {
        const word = ["on", "unlocked"].includes(s.state) ? "Unlocked" : ["off", "locked"].includes(s.state) ? "Locked" : "";
        append("lock" + rows.length, name(h, e), !okS(s) ? missing(h, s) : word ? t(h, word) : stateWord(h, s));
      } else if (tyre.test(e + " " + name(h, e) + " " + h.entities?.[e]?.translation_key)) {
        if (/^sensor\./.test(e) && /^(bar|kPa|psi)$/i.test(unit) && (numeric(s) || !okS(s))) {
          append("tyre" + rows.length, name(h, e), okS(s) ? reading(h, s) : missing(h, s));
        } else if (/^binary_sensor\./.test(e) && dc === "problem" && s.state === "on") {
          append("warning" + rows.length, name(h, e), t(h, "Needs attention"));
        }
      }
    } else if (/^sensor\./.test(e) && Object.hasOwn(details, dc) && !rows.some(r => r.key === dc) && (numeric(s) || !okS(s))) {
      append(dc, details[dc], okS(s) ? (unit ? reading(h, s) : stateWord(h, s)) : missing(h, s));
    }
  }
}

export function lastHeard(h, ent) {
  const s = h.states[ent], time = Date.parse(s?.last_reported || s?.last_updated);
  return Number.isFinite(time) ? t(h, "Last heard {a}", { a: shortDate(h, time) + " " + hhmm(h, time) }) : "";
}

export function chartOf(h, rows, ent) {
  const options = [...rows, { from: ent, label: h.states[ent]?.attributes?.friendly_name || ent }];
  for (const { from, label } of options) {
    const s = h.states[from], unit = s?.attributes?.unit_of_measurement;
    if (from?.startsWith("sensor.") && numeric(s) && typeof unit === "string" && unit) return { ent: from, label: t(h, label), unit };
  }
  return null;
}

export function historyHtml(c) {
  const heard = c.heard ? '<p data-heard="">' + esc(c.heard) + '</p>' : "";
  return heard + (c.history ? '<div data-day="" role="status" aria-busy="true"></div>' : "");
}

/* Keep a bounded set of readings. A lost connection is never a zero, and the line stops there. Home Assistant only saves a reading when it changes,
   so a long time between two of them is no gap: the battery was 62 % all day. */
export function points(raw, from, to, now = null) {
  const bins = new Map();
  let lost = false;
  if (!Array.isArray(raw)) return [];
  for (const r of raw) {
    if (/^(unknown|unavailable)$/.test(r?.s)) lost = true;
    if (typeof r?.s !== "string" || !r.s.trim() || !Number.isFinite(+r.s) || !Number.isFinite(r.lu)) continue;
    const time = r.lu * 1000;
    if (time > to || time <= 0) continue;
    const at = Math.max(from, time), bin = Math.floor((at - from) / 300000);
    const gap = (lost && bins.size > 0) || !!bins.get(bin)?.gap; lost = false;
    bins.set(bin, { t: at, v: +r.s, ...(gap && { gap }) });
  }
  if (now && lost && bins.size) now.gap = true;
  return [...bins.values()];
}

async function history(k, c, target) {
  const live = k._hassLive || k._hass, { ent, unit, label } = c.history;
  const current = () => k.isConnected !== false && k._panel && !k._panel.hidden && k._panel.querySelector("[data-day]") === target && !k._hides?.(ent) && k.profileAllows?.(ent) !== false && !k._control?.timeTravel?.();
  let html = "";
  try {
    if (live.callWS && !live.demo && !k._control?.timeTravel?.()) {
      const { retrieveHistoryLog } = await import("./time.js");
      if (!current()) return;
      const to = Date.now(), from = to - 86400000;
      const data = await retrieveHistoryLog(live, [ent], from, to, false);
      if (!current()) return;
      const now = { t: to }, pkt = points(data?.[ent], from, to, now);
      const s = (k._hassLive || k._hass).states[ent];
      if (pkt.length && numeric(s) && s.attributes?.unit_of_measurement === unit && pkt[0].t < to) {
        now.v = Number(s.state);
        const gaps = [...pkt, now].some(p => p.gap);
        html = (gaps ? "<p>" + esc(t(live, "Gaps in the line mean readings are missing.")) + "</p>" : "") + line({ pkt, now, label, device: esc(unit), ax: "", period: t(live, "Last 24 hours"), source: "Home Assistant" });
      }
    }
    if (!html) html = `<p>${esc(t(live, "No history available"))}</p>`;
  } catch {
    html = `<p>${esc(t(live, "Could not load history"))}</p>`;
  }
  if (current()) {
    target.innerHTML = html;
    target.setAttribute?.("aria-busy", "false");
  }
}

export function drawDetails(k, c, colours) {
  if (c.secret) return;
  const panel = k._panel, head = panel.querySelector(".ph"), day = panel.querySelector("[data-day]");
  if (head) {
    const start = performance.now(), def = TYPES[c.type], svg = thumb(c.type, colours && def ? { ...def, f: colours } : def, 1600);
    if (svg && performance.now() - start <= 50) head.insertAdjacentHTML("afterend", '<div aria-hidden="true" style="width:5rem;max-width:100%;margin:auto">' + svg + '</div>');
    const drawn = svg && head.nextElementSibling?.firstElementChild; if (drawn?.style) Object.assign(drawn.style, { display: "block", width: "100%", maxHeight: "5rem" });   // what is high, such as a stove or a mast, must not push down how it is
  }
  if (day && c.history) history(k, c, day);
}
