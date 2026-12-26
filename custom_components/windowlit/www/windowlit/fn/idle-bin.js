

import { THREE } from "../overview.js";
import { partOn, partEnt } from "./part-on.js";
import { showMarker, hideMarker } from "./bin-markers.js";
import { shortDate, t } from "./lang.js";
import { hourIn } from "./night-hours.js";
import { ANY_BIN, binLetter, binWords, lettersIn } from "./bin-name.js";
import { dayWord } from "./name-words.js";

const AUTO = /^binary_sensor\..*(sophamt|sopor|waste|garbage|refuse|trash)/;
const AUTO_MORE = /^binary_sensor\.(.*_)?(mull(?!er)|muell(?!er)|abfall|abfuhr|afval|huisvuil|vuilnis|affald|skrald|avfall|soppel|jate|jatehuolto|roskat?_|dechets|ordures|poubelles?|basura|residuos|rifiuti|spazzatura|immondizia|smieci|odpady)/;


const zones = new Map();
/** The day where the home is, as the midnight of that date in UTC. Without a time zone, or with one the browser does not know: the day on this screen. */
export function homeDay(d, zone) {
  if (zone && !zones.has(zone)) { let f = null; try { f = new Intl.DateTimeFormat("en-US", { timeZone: zone, year: "numeric", month: "numeric", day: "numeric" }); } catch (e) { /* an unknown zone */ } zones.set(zone, f); }
  const f = zone && zones.get(zone); if (!f) return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  const p = {}; for (const x of f.formatToParts(d)) p[x.type] = +x.value;
  return Date.UTC(p.year, p.month - 1, p.day);
}
const zoneOf = (h) => h?.config?.time_zone;

export function wasteDay(h, c, daysTo, now = new Date()) {
  const S = (h && h.states) || {}, isOn = (re) => Object.keys(S).find((e) => re.test(e) && S[e].state === "on"), id = partEnt(c, "waste") || isOn(AUTO) || isOn(AUTO_MORE);
  const s = id && S[id];
  if (!s || /^(unknown|unavailable)$/i.test(s.state)) return null;
  const a = s.attributes || {};
  let day = null;
  if (String(id).startsWith("binary_sensor.")) { if (s.state === "on") day = daysTo({ state: String(a.nar ?? a.when ?? "").trim(), attributes: {}, last_updated: s.last_updated, last_changed: s.last_changed }, now, zoneOf(h)); }
  else day = daysTo(s, now, zoneOf(h));
  if (day !== 0 && day !== 1) return null;
  const type = a.typ || a.type || a.message || (/^(on|off|\d+|\d{4}-.*|\d\d?([./-])\d\d?\2\d{4}.*)$/i.test(s.state) || dayWord(s.state) !== null ? "" : s.state);   // the day is not the sort of the waste
  return { day, type: [].concat(type).join(", ") };
}


export function theBins(data) {
  const out = new Map();
  for (const o of (data && data.object) || []) {

    if (o.bin) { out.set(o.n, { id: o.n, letter: binLetter(o.bin), nameLabel: String(o.bin).toLowerCase().split(/[^a-zåäö]+/).filter((w) => w.length > 3 && !/^(sopk[aä]rl|k[aä]rl|sopor|soptunna|tunna|waste)$/.test(w) && (/^(avfall|trash|garbage)$/.test(w) || !ANY_BIN.test(w))), more: binWords(o.bin), parts: [o] }); continue; }
    const m = /^sopkarl_([a-z0-9]+)_/.exec(o.n); if (!m) continue;
    const k = out.get(m[1]) || out.set(m[1], { id: m[1], nameLabel: [], parts: [] }).get(m[1]);
    k.parts.push(o);
    for (const q of o.d || []) { const f = /^skylt_(?!vit|svart)(.+)$/.exec(q.m || ""); if (f) k.nameLabel.push(f[1]); }
  }
  return [...out.values()];
}

export function chosen(bin, type) {
  const t = String(type || "").toLowerCase(), v = bin.filter((k) => k.nameLabel.some((f) => t.includes(f)) || new RegExp(`(k.rl|\\bbin) ${k.letter || k.id}\\b`).test(t));
  if (v.length) return v;
  const letters = lettersIn(type), words = binWords(type), other = bin.filter((k) => letters.includes(k.letter) || (k.more || []).some((f) => words.some((w) => w === f || (f.length > 3 && w.includes(f)))));
  return other.length ? other : bin;
}

function dataBox(bin) {
  const box = new THREE.Box3(), v = new THREE.Vector3();
  for (const o of bin.parts) for (const q of o.d || []) for (let i = 0; i < q.p.length; i += 3) box.expandByPoint(v.set(q.p[i] / 100, q.p[i + 1] / 100, q.p[i + 2] / 100));
  return box;
}

// the tag's text: today in a word, otherwise the date as it is written where the user lives (23 Dec, or Dec 23)
export const binDay = (h, day, now = new Date(), loc = "") => {
  if (day === 0) return t(h, "Today"); const at = new Date(homeDay(now, zoneOf(h)) + day * 864e5);
  return loc ? at.toLocaleDateString(loc, { day: "numeric", month: "numeric", timeZone: "UTC" }) : shortDate(h, new Date(at.getUTCFullYear(), at.getUTCMonth(), at.getUTCDate()));
};

export function sopCursor(tv, daysTo) {
  const k = tv.k, c = k._config || {}, w = partOn(c, "karl") ? wasteDay(k._hassLive || k._hass, c, daysTo) : null,
    s = w && !w.day && hourIn(Date.now(), (k._hassLive || k._hass)?.config?.time_zone) >= 17 ? null : w;   // emptied by now, as in the text on the right
  const l = s ? chosen(theBins(k._data), s.type) : [], h = k._hassLive || k._hass, label = s && { title: binDay(h, s.day) }, sig = l.length ? l.map((x) => x.id).join() + "|" + label.title : "";
  if (sig === (tv.sopSig || "")) return;
  sopOf(tv); tv.sopSig = sig;
  if (!l.length) return;
  tv.sopKeys = l.map((x) => x.id);
  l.forEach((x, i) => showMarker(k, x.id, "rest", dataBox(x), i ? { title: "" } : label));   // the bins stand together: one tag is enough
  k._drawNow();
}
export function sopOf(tv) {
  for (const id of tv.sopKeys || []) hideMarker(tv.k, id, "rest");
  tv.sopKeys = []; tv.sopSig = "";
}
