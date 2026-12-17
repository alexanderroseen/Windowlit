// SL-31: sopkärlet som ska ställas ut märks (fn/sopmarkor.js) i skärmsläckaren, från dygnet före tömningen. Kärlen och vad de tar härleds ur
// modellen (objekt `sopkarl_<x>_…`, fraktionerna ur skyltarnas material); inget kärl i modellen = bara texten.
import { THREE } from "../oversikt.js";
import { partOn, partEnt } from "./delar.js";
import { showMarker, hideMarker } from "./sopmarkor.js";

const AUTO = /^binary_sensor\..*(sophamt|sopor|waste|garbage|refuse|trash)/;

/** { dag: 0 (i dag) | 1 (i morgon), typ: "Restavfall, Matavfall" | "" } eller null. `dagarTill` från fn/viloinfo.js */
export function wasteDay(h, c, daysTo, now = new Date()) {
  const S = (h && h.states) || {}, id = partEnt(c, "waste") || Object.keys(S).find((e) => AUTO.test(e) && S[e].state === "on");
  const s = id && S[id];
  if (!s || /^(unknown|unavailable)$/i.test(s.state)) return null;
  const a = s.attributes || {};
  let day = null;
  if (String(id).startsWith("binary_sensor.")) { if (s.state === "on") day = daysTo({ state: String(a.nar ?? a.when ?? "").trim(), attributes: {} }, now); }
  else day = daysTo(s, now);
  if (day !== 0 && day !== 1) return null;
  const type = a.typ || a.type || a.message || (/^(on|off|\d+|\d{4}-.*)$/i.test(s.state) ? "" : s.state);
  return { day, type: [].concat(type).join(", ") };
}

/** kärlen i modellen: [{ id, namn: ["mat","papper"] }] */
export function theBins(data) {
  const out = new Map();
  for (const o of (data && data.object) || []) {
    // HB-6a: ett eget placerat kärl: fraktionen är orden i namnet ("Kärl matavfall")
    if (o.bin) { out.set(o.n, { id: o.n, nameLabel: String(o.bin).toLowerCase().split(/[^a-zåäö]+/).filter((w) => w.length > 3 && !/^(sopk[aä]rl|k[aä]rl|sopor|soptunna|tunna|waste)$/.test(w)), parts: [o] }); continue; }
    const m = /^sopkarl_([a-z0-9]+)_/.exec(o.n); if (!m) continue;
    const k = out.get(m[1]) || out.set(m[1], { id: m[1], nameLabel: [], parts: [] }).get(m[1]);
    k.parts.push(o);
    for (const q of o.d || []) { const f = /^skylt_(?!vit|svart)(.+)$/.exec(q.m || ""); if (f) k.nameLabel.push(f[1]); }
  }
  return [...out.values()];
}
/** vilka kärl gäller: fraktionen eller "kärl a" i texten; hittas inget gäller alla */
export function chosen(bin, type) {
  const t = String(type || "").toLowerCase(), v = bin.filter((k) => k.nameLabel.some((f) => t.includes(f)) || new RegExp(`k(ä|a)rl ${k.id}\\b`).test(t));
  return v.length ? v : bin;
}

function dataBox(bin) {
  const box = new THREE.Box3(), v = new THREE.Vector3();
  for (const o of bin.parts) for (const q of o.d || []) for (let i = 0; i < q.p.length; i += 3) box.expandByPoint(v.set(q.p[i] / 100, q.p[i + 1] / 100, q.p[i + 2] / 100));
  return box;
}
/** håller markeringen i takt; anropas av tavlan var 5:e sekund */
export function sopCursor(tv, daysTo) {
  const k = tv.k, c = k._config || {}, s = partOn(c, "karl") ? wasteDay(k._hassLive || k._hass, c, daysTo) : null;
  const l = s ? chosen(theBins(k._data), s.type) : [], sig = l.map((x) => x.id).join();
  if (sig === (tv.sopSig || "")) return;
  sopOf(tv); tv.sopSig = sig;
  if (!l.length) return;
  tv.sopKeys = l.map((x) => x.id);
  for (const x of l) showMarker(k, x.id, "rest", dataBox(x));
  k._drawNow();
}
export function sopOf(tv) {
  for (const id of tv.sopKeys || []) hideMarker(tv.k, id, "rest");
  tv.sopKeys = []; tv.sopSig = "";
}
