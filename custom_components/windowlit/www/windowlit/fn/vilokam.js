// SL-13: kameradetektering i skärmsläckaren. Bara NY upptäckt (av→på) i 60 s: en parkerad bil får inte stå kvar.
// Markör vid kamerans plats i huset (ingen bild på väggen) och en rad på varningsplatsen. Av som standard.
import { THREE, release } from "../oversikt.js";
import { customCameras, camera, readCameras } from "./kamdata.js";
import { partOn, partEnt } from "./delar.js";
import { t, isSv } from "./sprak.js";
import { ICONS } from "./ikoner.js";

export const REMAINING_MS = 60e3;
const TYPES = ["visitor", "person", "vehicle", "animal"];   // bara rörelse visas inte
export const ICON_OF = { visitor: "notice", person: "person", vehicle: "car", animal: "paw" };
const ENTRANCE = /entr|d[oö]rr|door|porch|front/i, YELLOW = 0xffb020;

const small = (s) => s.charAt(0).toLowerCase() + s.slice(1);
/** "Person vid entrén", "Bil på uppfarten" – preposition efter namnet */
export function text(type, nameLabel, h) {
  if (h && !isSv(h)) return t(h, { visitor: "Någon ringer på {n}", vehicle: "Fordon: {n}", animal: "Djur: {n}" }[type] || "Person: {n}", { n: nameLabel || t(h, "kameran") });
  const n = String(nameLabel || "kameran"), prep = /uppfart|altan|tomt/i.test(n) ? "på" : /tr[aä]dg|garage|hall|rum|k[oö]k/i.test(n) ? "i" : "vid";
  const n2 = /^(Entrén|Uppfarten|Garaget|Trädgården|Altanen|Tomten|Framsidan|Baksidan)\b/i.test(n) ? small(n) : n;
  return type === "visitor" ? `Någon ringer på ${prep} ${n2}` : `${{ vehicle: "Fordon", animal: "Djur" }[type] || "Person"} ${prep} ${n2}`;
}

/** nya upptäckter just nu: [{ id, namn, typ, entre, lage, t }]. `minne` (sensor → { s, t }) håller korta pulser kvar */
export function discoveries(k, h, c, memory, now = Date.now()) {
  if (!partOn(c, "camera")) { memory.clear(); return []; }
  const S = (h && h.states) || {}, styr = c.camera_control;
  if (styr && !(S[styr] && S[styr].state === "on")) { memory.clear(); return []; }   // notiserna avstängda
  const choice = partEnt(c, "camera"), chosen = choice ? new Set([].concat(choice)) : null, out = [];
  for (const base of customCameras(h)) {
    const cctv = camera(k, base.id) || base;
    for (const type of TYPES) {
      const ent = cctv.sensors && cctv.sensors[type]; if (!ent || (chosen && !chosen.has(ent))) continue;
      const s = S[ent], turnedOn = s && s.state === "on", m = memory.get(ent);
      if (turnedOn) { const t = Date.parse(s.last_changed) || now; if (!m || m.t !== t) memory.set(ent, { t }); }
      const t = memory.get(ent);
      if (!t || now - t.t >= REMAINING_MS) continue;
      out.push({ id: cctv.id, nameLabel: cctv.nameLabel, type, entrance: type === "visitor" || ENTRANCE.test(`${cctv.id} ${cctv.nameLabel}`), modeKey: cctv.fresh && !cctv.moved ? null : cctv, t: t.t });
      break;   // en rad per kamera, det mest precisa först
    }
  }
  return out.sort((a, b) => TYPES.indexOf(a.type) - TYPES.indexOf(b.type) || b.t - a.t);
}

// markören: nål vid kameran (syns även bakom huset) och ring på marken där den tittar
function cursor(k, cctv, type) {
  const g0 = (k._data.mark && k._data.mark.level) || 0, grp = new THREE.Group(); grp.name = "vilo_kamera";
  const mat = (o) => new THREE.MeshBasicMaterial({ color: YELLOW, toneMapped: false, transparent: true, depthWrite: false, ...o });
  const add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.name = "vilo_kamera"; o.raycast = () => {}; o.renderOrder = 30; grp.add(o); return o; };
  const [x, z] = cctv.modeKey, [mx, mz] = cctv.goal || cctv.modeKey, l = Math.hypot(mx - x, mz - z) || 1, d = Math.min((cctv.range || 8) / 2, l, 4);
  const rx = x + ((mx - x) / l) * d, rz = z + ((mz - z) / l) * d;
  const ring = add(new THREE.RingGeometry(1.1, 1.5, 40), mat({ opacity: 0.9, side: THREE.DoubleSide }), rx, g0 + 0.2, rz); ring.rotation.x = -Math.PI / 2;
  const peak = (cctv.height || 2.5) + 1.6;
  add(new THREE.CylinderGeometry(0.06, 0.06, peak - (cctv.height || 2.5), 8), mat({ opacity: 0.9, depthTest: false }), x, ((cctv.height || 2.5) + peak) / 2 + g0, z);
  // SL-32: skylt med ikon (person, fordon, djur, ringklocka) som alltid vänds mot kameran; vilan gömmer sprites, därför en platta
  const cv = document.createElement("canvas"); cv.width = cv.height = 128;
  const c = cv.getContext("2d"), tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  c.fillStyle = "#ffb020"; c.beginPath(); c.arc(64, 64, 62, 0, Math.PI * 2); c.fill();
  const img = new Image();
  img.onload = () => { c.drawImage(img, 20, 20, 88, 88); tex.needsUpdate = true; k._drawNow && k._drawNow(); };
  img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="88" height="88" color="#14161a" fill="none" stroke="#14161a" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${ICONS[ICON_OF[type]] || ""}</svg>`);
  const sign = add(new THREE.PlaneGeometry(1.9, 1.9), mat({ color: 0xffffff, map: tex, depthTest: false }), x, g0 + peak + 0.95, z);
  sign.onBeforeRender = (r, s, camera3d) => { sign.quaternion.copy(camera3d.quaternion); sign.updateMatrixWorld(); };
  return grp;
}
export function cursors(k, tv, itemList) {
  const scen = k._scen; if (!scen) return;
  const want = tv ? itemList.filter((x) => x.modeKey).map((x) => `${x.id}:${x.type}`).join() : "";
  if (want === (k._restCctvId || "") && (!k._restCctv || k._restCctv.parent === scen)) return;
  cursorsOf(k);
  if (!want) return;
  const grp = (k._restCctv = new THREE.Group()); grp.name = "vilo_kamera"; k._restCctvId = want;
  for (const x of itemList) if (x.modeKey) grp.add(cursor(k, x.modeKey, x.type));
  scen.add(grp); k._drawNow();
}
export function cursorsOf(k) {
  if (!k._restCctv) return;
  release(k._restCctv); k._restCctv = null; k._restCctvId = ""; k._drawNow && k._drawNow();
}

/** anropas av vilan var 5:e sekund; hämtar kamerornas platser en gång */
export function cameraNow(rest) {
  const k = rest.k, c = k._config || {}, h = k._hassLive || k._hass;
  if (partOn(c, "camera") && !k._cctvMode && !rest.cctvRetrieving) rest.cctvRetrieving = readCameras(k).catch(() => { k._cctvMode = { cameras: {} }; });
  const itemList = discoveries(k, h, c, (rest.cctvMemory ||= new Map()));
  cursors(k, rest.tv, itemList);
  return itemList;
}
