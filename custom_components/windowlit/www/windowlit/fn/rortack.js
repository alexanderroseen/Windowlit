// Rörelsetäckning (PLAN-3D fas 5, bara admin via Sensorplaneringen): var rörelse- och närvarosensorerna ser inne i huset.
// Riktning känd (sensorn utplacerad i Placera-läget, #26 steg 2) → solfjäder med modellens vinkel; annars räckvidd som cirkel (PIR 7 m, närvaro/mmWave 5 m) inom sensorns rum och rum i samma
// rumsgrupp (öppen planlösning). Kamerornas rörelsesensorer räknas inte (kameratäckningen visar dem). Planerade sensorer
// i utkastet (Mät och tänk om → Tänk om, kort._utkastSensorer) räknas med och visas för sig. Inget sparas.
import { THREE, tecken, dekal } from "../oversikt.js";
import { kameraForSensor } from "./kamdata.js";

const STEG = 0.5;   // rutnät i rummen (m)
const DC = new Set(["motion", "occupancy", "presence"]);

export function rorSensorer(k, h) {
  const S = h.states, R = h.entities || {}, ut = [];
  const kamDev = new Set(Object.keys(S).filter((id) => id.startsWith("camera.")).map((id) => (R[id] || {}).device_id).filter(Boolean));
  for (const [id, s] of Object.entries(S)) {
    if (!id.startsWith("binary_sensor.") || !DC.has(s.attributes.device_class)) continue;
    const r = R[id];
    if (r && (r.hidden || r.hidden_by || r.disabled_by || r.entity_category || r.platform === "mobile_app")) continue;
    if (kameraForSensor(id) || (r && r.device_id && kamDev.has(r.device_id))) continue;
    const narvaro = s.attributes.device_class === "presence" || /presence|narvaro|mmwave|fp1|fp2/i.test(id);
    const u = k._entMesh && k._entMesh.get(id) && k._entMesh.get(id).userData, rikt = u && u.p && u.plats === "sparad" && Number.isFinite(u.p.rikt) ? u.p.rikt : null;   // #26 steg 2: utplacerad med riktning = solfjäder
    ut.push({ id, namn: s.attributes.friendly_name || id, rum: k._entRum(id), p: k._entPunkt(id), ungefar: !u, rackvidd: (u && u.kon && u.kon.rackvidd) || (narvaro ? 5 : 7), typ: narvaro ? "närvaro" : "rörelse", rikt, vinkel: (u && u.kon && u.kon.vinkel) || (narvaro ? 120 : 110) });
  }
  for (const x of k._utkastSensorer || []) {
    const r = k._rumVid(x.x, x.z);
    ut.push({ id: "plan:" + (x.id || x.namn), namn: x.namn, rum: r ? r.id : null, p: new THREE.Vector3(x.x, x.y, x.z), rackvidd: x.rackvidd || 7, typ: "planerad", planerad: true });
  }
  return ut;
}

export const signatur = (sens) => sens.map((s) => s.id + (s.p ? s.p.x.toFixed(1) + "," + s.p.z.toFixed(1) : "-") + (s.rum || "") + (s.rikt == null ? "" : "@" + s.rikt)).join("|");

// riktning känd (utplacerad i Placera-läget): bara inom synvinkeln; annars cirkel som förut
function inomKon(s, cx, cz) {
  if (s.rikt == null) return true;
  const v = (Math.atan2(cz - s.p.z, cx - s.p.x) * 180) / Math.PI, d = Math.abs(((v - s.rikt + 540) % 360) - 180);
  return d <= s.vinkel / 2;
}
// per rum: ant[cell] 0 = ingen ser, 1 = en befintlig sensor ser, 2 = bara en planerad ser
export function berakna(k, h) {
  const sens = rorSensorer(k, h), grp = (id) => (k._rumGrupp && k._rumGrupp[id] ? "g:" + k._rumGrupp[id].id : id), rum = [];
  for (const r of k._rum || []) {
    if (!r.box) continue;
    const [x0, z0, x1, z1] = r.box, nx = Math.max(1, Math.round((x1 - x0) / STEG)), nz = Math.max(1, Math.round((z1 - z0) / STEG));
    const gb = r.golv && k._foremalBox(r.golv), y = gb ? gb.max.y : 0;
    const mina = sens.filter((s) => s.p && s.rum && grp(s.rum) === grp(r.id)), ant = new Uint8Array(nx * nz);
    let nu = 0, plan = 0;
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const cx = x0 + (i + 0.5) * (x1 - x0) / nx, cz = z0 + (j + 0.5) * (z1 - z0) / nz;
      let a = 0;
      for (const s of mina) if (Math.hypot(s.p.x - cx, s.p.z - cz) <= s.rackvidd && inomKon(s, cx, cz)) { if (!s.planerad) { a = 1; break; } a = 2; }
      ant[j * nx + i] = a; if (a === 1) nu++; else if (a === 2) plan++;
    }
    const n = nx * nz;
    rum.push({ id: r.id, namn: String(r.namn || r.id), box: r.box, nx, nz, y, ant, andel: nu / n, andelPlan: (nu + plan) / n, yta: (x1 - x0) * (z1 - z0),
      egna: mina.filter((s) => s.rum === r.id && !s.planerad).map((s) => s.namn), grannar: mina.filter((s) => s.rum !== r.id && !s.planerad).map((s) => s.namn), planerade: mina.filter((s) => s.planerad).map((s) => s.namn) });
  }
  const yta = rum.reduce((a, r) => a + r.yta, 0) || 1;
  return { rum, sensorer: sens, utanRum: sens.filter((s) => !s.rum && !s.planerad), andel: rum.reduce((a, r) => a + r.andel * r.yta, 0) / yta, andelPlan: rum.reduce((a, r) => a + r.andelPlan * r.yta, 0) / yta };
}

// golvet i varje rum som en canvas: form + färg (kryss = ingen ser, prick = befintlig sensor, ring = bara planerad)
export function ritaGolv(res) {
  const g = new THREE.Group(); g.name = "rorelsetackning";
  for (const r of res.rum) {
    const P = 16, c = document.createElement("canvas"); c.width = r.nx * P; c.height = r.nz * P;
    const x = c.getContext("2d");
    for (let j = 0; j < r.nz; j++) for (let i = 0; i < r.nx; i++) {
      const a = r.ant[j * r.nx + i], px = i * P, py = j * P;
      x.fillStyle = a === 0 ? "rgba(230,60,60,0.42)" : a === 1 ? "rgba(50,200,110,0.45)" : "rgba(79,209,255,0.45)"; x.fillRect(px + 1, py + 1, P - 2, P - 2);
      if (a === 0) { x.strokeStyle = "rgba(255,255,255,0.65)"; x.lineWidth = 1.5; x.beginPath(); x.moveTo(px + 4, py + 4); x.lineTo(px + P - 4, py + P - 4); x.moveTo(px + P - 4, py + 4); x.lineTo(px + 4, py + P - 4); x.stroke(); }
      else if (a === 1) { x.fillStyle = "rgba(255,255,255,0.85)"; x.beginPath(); x.arc(px + P / 2, py + P / 2, 2.5, 0, Math.PI * 2); x.fill(); }
      else { x.strokeStyle = "rgba(255,255,255,0.85)"; x.lineWidth = 1.5; x.beginPath(); x.arc(px + P / 2, py + P / 2, 4, 0, Math.PI * 2); x.stroke(); }
    }
    const tex = tecken(c); tex.magFilter = THREE.NearestFilter;
    const [x0, z0, x1, z1] = r.box, geo = new THREE.PlaneGeometry(x1 - x0, z1 - z0); geo.rotateX(-Math.PI / 2);
    const m = dekal(geo, tex);
    m.position.set((x0 + x1) / 2, r.y + 0.03, (z0 + z1) / 2); m.renderOrder = 6; g.add(m);
  }
  return g;
}
