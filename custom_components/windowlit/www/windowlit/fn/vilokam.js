// SL-13: kameradetektering i skärmsläckaren. Bara NY upptäckt (av→på) i 60 s: en parkerad bil får inte stå kvar.
// Markör vid kamerans plats i huset (ingen bild på väggen) och en rad på varningsplatsen. Av som standard.
import { THREE, frigor } from "../oversikt.js";
import { egnaKameror, kamera, lasKameror } from "./kamdata.js";
import { delPa, delEnt } from "./delar.js";
import { t, arSv } from "./sprak.js";
import { IKONER } from "./ikoner.js";

export const KVAR_MS = 60e3;
const TYPER = ["besokare", "person", "fordon", "djur"];   // bara rörelse visas inte
export const IKON_AV = { besokare: "notis", person: "person", fordon: "bil", djur: "tass" };
const ENTRE = /entr|d[oö]rr|door|porch|front/i, GUL = 0xffb020;

const liten = (s) => s.charAt(0).toLowerCase() + s.slice(1);
/** "Person vid entrén", "Bil på uppfarten" – preposition efter namnet */
export function text(typ, namn, h) {
  if (h && !arSv(h)) return t(h, { besokare: "Någon ringer på {n}", fordon: "Fordon: {n}", djur: "Djur: {n}" }[typ] || "Person: {n}", { n: namn || t(h, "kameran") });
  const n = String(namn || "kameran"), prep = /uppfart|altan|tomt/i.test(n) ? "på" : /tr[aä]dg|garage|hall|rum|k[oö]k/i.test(n) ? "i" : "vid";
  const n2 = /^(Entrén|Uppfarten|Garaget|Trädgården|Altanen|Tomten|Framsidan|Baksidan)\b/i.test(n) ? liten(n) : n;
  return typ === "besokare" ? `Någon ringer på ${prep} ${n2}` : `${{ fordon: "Fordon", djur: "Djur" }[typ] || "Person"} ${prep} ${n2}`;
}

/** nya upptäckter just nu: [{ id, namn, typ, entre, lage, t }]. `minne` (sensor → { s, t }) håller korta pulser kvar */
export function upptackter(k, h, c, minne, nu = Date.now()) {
  if (!delPa(c, "kamera")) { minne.clear(); return []; }
  const S = (h && h.states) || {}, styr = c.kamera_styr;
  if (styr && !(S[styr] && S[styr].state === "on")) { minne.clear(); return []; }   // notiserna avstängda
  const val = delEnt(c, "kamera"), valda = val ? new Set([].concat(val)) : null, ut = [];
  for (const bas of egnaKameror(h)) {
    const kam = kamera(k, bas.id) || bas;
    for (const typ of TYPER) {
      const ent = kam.sensorer && kam.sensorer[typ]; if (!ent || (valda && !valda.has(ent))) continue;
      const s = S[ent], pa = s && s.state === "on", m = minne.get(ent);
      if (pa) { const t = Date.parse(s.last_changed) || nu; if (!m || m.t !== t) minne.set(ent, { t }); }
      const t = minne.get(ent);
      if (!t || nu - t.t >= KVAR_MS) continue;
      ut.push({ id: kam.id, namn: kam.namn, typ, entre: typ === "besokare" || ENTRE.test(`${kam.id} ${kam.namn}`), lage: kam.ny && !kam.flyttad ? null : kam, t: t.t });
      break;   // en rad per kamera, det mest precisa först
    }
  }
  return ut.sort((a, b) => TYPER.indexOf(a.typ) - TYPER.indexOf(b.typ) || b.t - a.t);
}

// markören: nål vid kameran (syns även bakom huset) och ring på marken där den tittar
function markor(k, kam, typ) {
  const g0 = (k._data.mark && k._data.mark.niva) || 0, grp = new THREE.Group(); grp.name = "vilo_kamera";
  const mat = (o) => new THREE.MeshBasicMaterial({ color: GUL, toneMapped: false, transparent: true, depthWrite: false, ...o });
  const lagg = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.name = "vilo_kamera"; o.raycast = () => {}; o.renderOrder = 30; grp.add(o); return o; };
  const [x, z] = kam.lage, [mx, mz] = kam.mal || kam.lage, l = Math.hypot(mx - x, mz - z) || 1, d = Math.min((kam.rackvidd || 8) / 2, l, 4);
  const rx = x + ((mx - x) / l) * d, rz = z + ((mz - z) / l) * d;
  const ring = lagg(new THREE.RingGeometry(1.1, 1.5, 40), mat({ opacity: 0.9, side: THREE.DoubleSide }), rx, g0 + 0.2, rz); ring.rotation.x = -Math.PI / 2;
  const topp = (kam.hojd || 2.5) + 1.6;
  lagg(new THREE.CylinderGeometry(0.06, 0.06, topp - (kam.hojd || 2.5), 8), mat({ opacity: 0.9, depthTest: false }), x, ((kam.hojd || 2.5) + topp) / 2 + g0, z);
  // SL-32: skylt med ikon (person, fordon, djur, ringklocka) som alltid vänds mot kameran; vilan gömmer sprites, därför en platta
  const cv = document.createElement("canvas"); cv.width = cv.height = 128;
  const c = cv.getContext("2d"), tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  c.fillStyle = "#ffb020"; c.beginPath(); c.arc(64, 64, 62, 0, Math.PI * 2); c.fill();
  const img = new Image();
  img.onload = () => { c.drawImage(img, 20, 20, 88, 88); tex.needsUpdate = true; k._ritaNu && k._ritaNu(); };
  img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="88" height="88" color="#14161a" fill="none" stroke="#14161a" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${IKONER[IKON_AV[typ]] || ""}</svg>`);
  const skylt = lagg(new THREE.PlaneGeometry(1.9, 1.9), mat({ color: 0xffffff, map: tex, depthTest: false }), x, g0 + topp + 0.95, z);
  skylt.onBeforeRender = (r, s, kamera3d) => { skylt.quaternion.copy(kamera3d.quaternion); skylt.updateMatrixWorld(); };
  return grp;
}
export function markorer(k, tv, lista) {
  const scen = k._scen; if (!scen) return;
  const vill = tv ? lista.filter((x) => x.lage).map((x) => `${x.id}:${x.typ}`).join() : "";
  if (vill === (k._viloKamId || "") && (!k._viloKam || k._viloKam.parent === scen)) return;
  markorerAv(k);
  if (!vill) return;
  const grp = (k._viloKam = new THREE.Group()); grp.name = "vilo_kamera"; k._viloKamId = vill;
  for (const x of lista) if (x.lage) grp.add(markor(k, x.lage, x.typ));
  scen.add(grp); k._ritaNu();
}
export function markorerAv(k) {
  if (!k._viloKam) return;
  frigor(k._viloKam); k._viloKam = null; k._viloKamId = ""; k._ritaNu && k._ritaNu();
}

/** anropas av vilan var 5:e sekund; hämtar kamerornas platser en gång */
export function kameraNu(vilo) {
  const k = vilo.k, c = k._config || {}, h = k._hassLive || k._hass;
  if (delPa(c, "kamera") && !k._kamLage && !vilo.kamHamtar) vilo.kamHamtar = lasKameror(k).catch(() => { k._kamLage = { kameror: {} }; });
  const lista = upptackter(k, h, c, (vilo.kamMinne ||= new Map()));
  markorer(k, vilo.tv, lista);
  return lista;
}
