// SL-31: sopkärlet som ska ställas ut lyser i skärmsläckaren, från dygnet före tömningen. Kärlen och vad de tar härleds ur
// modellen (objekt `sopkarl_<x>_…`, fraktionerna ur skyltarnas material); inget kärl i modellen = bara texten.
import { THREE, frigor } from "../oversikt.js";
import { delPa, delEnt } from "./delar.js";

const GUL = 0xffb020, AUTO = /^binary_sensor\..*(sophamt|sopor|waste|garbage|refuse|trash)/;

/** { dag: 0 (i dag) | 1 (i morgon), typ: "Restavfall, Matavfall" | "" } eller null. `dagarTill` från fn/viloinfo.js */
export function sopdag(h, c, dagarTill, nu = new Date()) {
  const S = (h && h.states) || {}, id = delEnt(c, "sopor") || Object.keys(S).find((e) => AUTO.test(e) && S[e].state === "on");
  const s = id && S[id];
  if (!s || /^(unknown|unavailable)$/i.test(s.state)) return null;
  const a = s.attributes || {};
  let dag = null;
  if (String(id).startsWith("binary_sensor.")) { if (s.state === "on") dag = /^i ?dag|today/i.test(a.nar || "") ? 0 : 1; }
  else dag = dagarTill(s, nu);
  if (dag !== 0 && dag !== 1) return null;
  const typ = a.typ || a.message || (/^(on|off|\d+|\d{4}-.*)$/i.test(s.state) ? "" : s.state);
  return { dag, typ: [].concat(typ).join(", ") };
}

/** kärlen i modellen: [{ id, namn: ["mat","papper"] }] */
export function karlen(data) {
  const ut = new Map();
  for (const o of (data && data.objekt) || []) {
    const m = /^sopkarl_([a-z0-9]+)_/.exec(o.n); if (!m) continue;
    const k = ut.get(m[1]) || ut.set(m[1], { id: m[1], namn: [], delar: [] }).get(m[1]);
    k.delar.push(o);
    for (const q of o.d || []) { const f = /^skylt_(?!vit|svart)(.+)$/.exec(q.m || ""); if (f) k.namn.push(f[1]); }
  }
  return [...ut.values()];
}
/** vilka kärl gäller: fraktionen eller "kärl a" i texten; hittas inget gäller alla */
export function valda(karl, typ) {
  const t = String(typ || "").toLowerCase(), v = karl.filter((k) => k.namn.some((f) => t.includes(f)) || new RegExp(`k(ä|a)rl ${k.id}\\b`).test(t));
  return v.length ? v : karl;
}

function markor(k, karl) {
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity, topp = 0;
  for (const o of karl.delar) for (const q of o.d || []) for (let i = 0; i < q.p.length; i += 3) {
    x0 = Math.min(x0, q.p[i] / 100); x1 = Math.max(x1, q.p[i] / 100); topp = Math.max(topp, q.p[i + 1] / 100); z0 = Math.min(z0, q.p[i + 2] / 100); z1 = Math.max(z1, q.p[i + 2] / 100);
  }
  const g0 = (k._data.mark && k._data.mark.niva) || 0, grp = new THREE.Group(), x = (x0 + x1) / 2, z = (z0 + z1) / 2, r = Math.max(x1 - x0, z1 - z0) * 0.55;
  const mat = (o) => new THREE.MeshBasicMaterial({ color: GUL, toneMapped: false, transparent: true, depthWrite: false, ...o });
  const lagg = (geo, m, y) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.name = "vilo_sop"; o.raycast = () => {}; o.renderOrder = 30; grp.add(o); return o; };
  lagg(new THREE.RingGeometry(r, r + 0.18, 32), mat({ opacity: 0.95, side: THREE.DoubleSide }), g0 + 0.18).rotation.x = -Math.PI / 2;
  lagg(new THREE.ConeGeometry(0.42, 0.75, 16), mat({ opacity: 1, depthTest: false }), topp + 1.1).rotation.x = Math.PI;   // pil ned över kärlet
  grp.name = "vilo_sop";
  return grp;
}
/** håller markeringen i takt; anropas av tavlan var 5:e sekund */
export function sopMarkor(tv, dagarTill) {
  const k = tv.k, c = k._config || {}, s = delPa(c, "karl") ? sopdag(k._hassLive || k._hass, c, dagarTill) : null;
  const l = s ? valda(karlen(k._data), s.typ) : [], sig = l.map((x) => x.id).join();
  if (sig === (tv.sopSig || "")) return;
  sopAv(tv); tv.sopSig = sig;
  if (!l.length) return;
  tv.sop = new THREE.Group(); tv.sop.name = "vilo_sop";
  for (const x of l) tv.sop.add(markor(k, x));
  k._scen.add(tv.sop); k._ritaNu();
}
export function sopAv(tv) {
  if (tv.sop) frigor(tv.sop);
  tv.sop = null; tv.sopSig = "";
}
