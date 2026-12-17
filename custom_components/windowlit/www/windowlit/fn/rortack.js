// Rörelsetäckning (PLAN-3D fas 5, bara admin via Sensorplaneringen): var rörelse- och närvarosensorerna ser inne i huset.
// Riktning känd (sensorn utplacerad i Placera-läget, #26 steg 2) → solfjäder med modellens vinkel; annars räckvidd som cirkel (PIR 7 m, närvaro/mmWave 5 m) inom sensorns rum och rum i samma
// rumsgrupp (öppen planlösning). Kamerornas rörelsesensorer räknas inte (kameratäckningen visar dem). Planerade sensorer
// i utkastet (Mät och tänk om → Tänk om, kort._utkastSensorer) räknas med och visas för sig. Inget sparas.
import { THREE, character, decal } from "../oversikt.js";
import { cameraForSensor } from "./kamdata.js";

const STEP = 0.5;   // rutnät i rummen (m)
const DC = new Set(["motion", "occupancy", "presence"]);

export function touchSensors(k, h) {
  const S = h.states, R = h.entities || {}, out = [];
  const cctvDev = new Set(Object.keys(S).filter((id) => id.startsWith("camera.")).map((id) => (R[id] || {}).device_id).filter(Boolean));
  for (const [id, s] of Object.entries(S)) {
    if (!id.startsWith("binary_sensor.") || !DC.has(s.attributes.device_class)) continue;
    const r = R[id];
    if (r && (r.hidden || r.hidden_by || r.disabled_by || r.entity_category || r.platform === "mobile_app")) continue;
    if (cameraForSensor(id) || (r && r.device_id && cctvDev.has(r.device_id))) continue;
    const presence = s.attributes.device_class === "presence" || /presence|narvaro|mmwave|fp1|fp2/i.test(id);
    const u = k._entMesh && k._entMesh.get(id) && k._entMesh.get(id).userData, aimDir = u && u.p && u.place === "saved" && Number.isFinite(u.p.aimDir) ? u.p.aimDir : null;   // #26 steg 2: utplacerad med riktning = solfjäder
    out.push({ id, nameLabel: s.attributes.friendly_name || id, room: k._entRoom(id), p: k._entPoint(id), approx: !u, range: (u && u.cone && u.cone.range) || (presence ? 5 : 7), type: presence ? "närvaro" : "rörelse", aimDir, angle: (u && u.cone && u.cone.angle) || (presence ? 120 : 110) });
  }
  for (const x of k._draftSensors || []) {
    const r = k._roomAt(x.x, x.z);
    out.push({ id: "plan:" + (x.id || x.nameLabel), nameLabel: x.nameLabel, room: r ? r.id : null, p: new THREE.Vector3(x.x, x.y, x.z), range: x.range || 7, type: "planned", planned: true });
  }
  return out;
}

export const signatur = (sens) => sens.map((s) => s.id + (s.p ? s.p.x.toFixed(1) + "," + s.p.z.toFixed(1) : "-") + (s.room || "") + (s.aimDir == null ? "" : "@" + s.aimDir)).join("|");

// riktning känd (utplacerad i Placera-läget): bara inom synvinkeln; annars cirkel som förut
function withinCone(s, cx, cz) {
  if (s.aimDir == null) return true;
  const v = (Math.atan2(cz - s.p.z, cx - s.p.x) * 180) / Math.PI, d = Math.abs(((v - s.aimDir + 540) % 360) - 180);
  return d <= s.angle / 2;
}
// per rum: ant[cell] 0 = ingen ser, 1 = en befintlig sensor ser, 2 = bara en planerad ser
export function calculate(k, h) {
  const sens = touchSensors(k, h), grp = (id) => (k._roomGroup && k._roomGroup[id] ? "g:" + k._roomGroup[id].id : id), room = [];
  for (const r of k._room || []) {
    if (!r.box) continue;
    const [x0, z0, x1, z1] = r.box, nx = Math.max(1, Math.round((x1 - x0) / STEP)), nz = Math.max(1, Math.round((z1 - z0) / STEP));
    const gb = r.floor && k._itemsBox(r.floor), y = gb ? gb.max.y : 0;
    const mine = sens.filter((s) => s.p && s.room && grp(s.room) === grp(r.id)), num = new Uint8Array(nx * nz);
    let now = 0, plan = 0;
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const cx = x0 + (i + 0.5) * (x1 - x0) / nx, cz = z0 + (j + 0.5) * (z1 - z0) / nz;
      let a = 0;
      for (const s of mine) if (Math.hypot(s.p.x - cx, s.p.z - cz) <= s.range && withinCone(s, cx, cz)) { if (!s.planned) { a = 1; break; } a = 2; }
      num[j * nx + i] = a; if (a === 1) now++; else if (a === 2) plan++;
    }
    const n = nx * nz;
    room.push({ id: r.id, nameLabel: String(r.nameLabel || r.id), box: r.box, nx, nz, y, num, share: now / n, sharePlan: (now + plan) / n, surface: (x1 - x0) * (z1 - z0),
      custom: mine.filter((s) => s.room === r.id && !s.planned).map((s) => s.nameLabel), neighbours: mine.filter((s) => s.room !== r.id && !s.planned).map((s) => s.nameLabel), plannedOnes: mine.filter((s) => s.planned).map((s) => s.nameLabel) });
  }
  const surface = room.reduce((a, r) => a + r.surface, 0) || 1;
  return { room, sensors: sens, withoutRoom: sens.filter((s) => !s.room && !s.planned), share: room.reduce((a, r) => a + r.share * r.surface, 0) / surface, sharePlan: room.reduce((a, r) => a + r.sharePlan * r.surface, 0) / surface };
}

// golvet i varje rum som en canvas: form + färg (kryss = ingen ser, prick = befintlig sensor, ring = bara planerad)
export function drawFloor(res) {
  const g = new THREE.Group(); g.name = "rorelsetackning";
  for (const r of res.room) {
    const P = 16, c = document.createElement("canvas"); c.width = r.nx * P; c.height = r.nz * P;
    const x = c.getContext("2d");
    for (let j = 0; j < r.nz; j++) for (let i = 0; i < r.nx; i++) {
      const a = r.num[j * r.nx + i], px = i * P, py = j * P;
      x.fillStyle = a === 0 ? "rgba(230,60,60,0.42)" : a === 1 ? "rgba(50,200,110,0.45)" : "rgba(79,209,255,0.45)"; x.fillRect(px + 1, py + 1, P - 2, P - 2);
      if (a === 0) { x.strokeStyle = "rgba(255,255,255,0.65)"; x.lineWidth = 1.5; x.beginPath(); x.moveTo(px + 4, py + 4); x.lineTo(px + P - 4, py + P - 4); x.moveTo(px + P - 4, py + 4); x.lineTo(px + 4, py + P - 4); x.stroke(); }
      else if (a === 1) { x.fillStyle = "rgba(255,255,255,0.85)"; x.beginPath(); x.arc(px + P / 2, py + P / 2, 2.5, 0, Math.PI * 2); x.fill(); }
      else { x.strokeStyle = "rgba(255,255,255,0.85)"; x.lineWidth = 1.5; x.beginPath(); x.arc(px + P / 2, py + P / 2, 4, 0, Math.PI * 2); x.stroke(); }
    }
    const tex = character(c); tex.magFilter = THREE.NearestFilter;
    const [x0, z0, x1, z1] = r.box, geo = new THREE.PlaneGeometry(x1 - x0, z1 - z0); geo.rotateX(-Math.PI / 2);
    const m = decal(geo, tex);
    m.position.set((x0 + x1) / 2, r.y + 0.03, (z0 + z1) / 2); m.renderOrder = 6; g.add(m);
  }
  return g;
}
