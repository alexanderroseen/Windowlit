// Åk med roboten: möblerna roboten kör under (PLAN-3D "Åk med roboten" punkt 7).
// Finns plats för kameran under möbeln i modellen åker man under den. Annars (soffor med 8 cm, sängar utan fri höjd) tonas möbeln genomskinlig
// innan kameran når den, så att kameran aldrig är inuti något. tak = hur mycket möbel det är ovanför (0–1): då dämpas rummet (fn/ak.js).
// Fri höjd räknas ur möblernas trianglar i rutor om 4 cm, så att man kommer fram mellan stolsben.
import { THREE } from "../oversikt.js";
import { mobelAv } from "./byggsats.js";

// genomskinliga möbler ritas sist (renderOrder 24): annars skymmer soffans undersida strålkastarens fläck på Låg
const RUTA = 0.04, NARA = 0.5, GENOM = 0.07, TON_S = 0.3;
const klamp = (v, a, b) => Math.min(b, Math.max(a, v));
// provpunkter i en cirkel
const skiva = (r) => { const ut = []; for (let x = -r; x <= r + 1e-6; x += RUTA) for (let z = -r; z <= r + 1e-6; z += RUTA) if (x * x + z * z <= r * r + 1e-6) ut.push([x, z]); return ut; };
const ROBOT = skiva(0.18), ROBOT_UT = skiva(0.26), KAM = skiva(0.09), KAM_UT = skiva(0.17);

const ljust = (color) => new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide, transparent: true, forceSinglePass: true });
const enkelt = () => new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, forceSinglePass: true });
// lägsta och högsta yta per ruta
export function hojder(objekt, b) {
  const nx = Math.ceil((b[3] - b[0]) / RUTA) + 1, nz = Math.ceil((b[5] - b[2]) / RUTA) + 1, un = new Float32Array(nx * nz).fill(99), ov = new Float32Array(nx * nz).fill(-99);
  for (const o of objekt) for (const { p, i } of o.d || []) for (let t = 0; t + 2 < (i || []).length; t += 3) {
    const a = i[t] * 3, e = i[t + 1] * 3, f = i[t + 2] * 3, x = p[a] / 100, y = p[a + 1] / 100, z = p[a + 2] / 100;   // utan mellanlistor: körs under åkturen, första gången roboten närmar sig möbeln
    const ux = p[e] / 100 - x, uy = p[e + 1] / 100 - y, uz = p[e + 2] / 100 - z, vx = p[f] / 100 - x, vy = p[f + 1] / 100 - y, vz = p[f + 2] / 100 - z;
    const n = Math.max(1, Math.ceil(Math.sqrt(Math.max(ux * ux + uz * uz, vx * vx + vz * vz, (ux - vx) ** 2 + (uz - vz) ** 2)) / (RUTA * 0.9)));
    for (let u = 0; u <= n; u++) for (let v = 0; v <= n - u; v++) {
      const h = y + (uy * u + vy * v) / n, c = Math.floor((z + (uz * u + vz * v) / n - b[2]) / RUTA) * nx + Math.floor((x + (ux * u + vx * v) / n - b[0]) / RUTA);
      if (h < un[c]) un[c] = h; if (h > ov[c]) ov[c] = h;
    }
  }
  return { nx, nz, un, ov };
}

export class Mobler {
  constructor(kort) {
    this.k = kort; this.tak = 0; this.goms = new Set(); this.fasta = [];   // goms: objektnamn som är genomskinliga just nu. fasta: lådor som inte går att tona (roboten hålls utanför)
    const d = kort._data, ute = new Set([...(d.grupper.tak || []), ...(d.grupper.vagg || [])]), M = new Map(), R = (kort._rum || []).filter((r) => r.box);
    for (const o of d.objekt || []) {
      if (ute.has(o.n) || /^(lampa_|sno|trad_|glas|golv_|mark|sockel|dack_|bil)/.test(o.n)) continue;
      const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
      for (const { p = [] } of o.d || []) for (let i = 0; i < p.length; i++) { const k = i % 3, v = p[i] / 100; if (v < b[k]) b[k] = v; if (v > b[k + 3]) b[k + 3] = v; }
      const x = (b[0] + b[3]) / 2, z = (b[2] + b[5]) / 2; if (!(b[4] > 0.13) || b[1] > 1.1 || !R.some(({ box: r }) => x > r[0] && x < r[2] && z > r[1] && z < r[3])) continue;
      const g = mobelAv(d, o.n), iNat = kort._mobDel && kort._mobDel[g];
      if (!iNat && !kort._meshPerNamn[o.n]) { if (b[1] < 0.3) this.fasta.push(b); continue; }
      const m = M.get(g); if (m) { m.o.push(o); for (let i = 0; i < 3; i++) { m.b[i] = Math.min(m.b[i], b[i]); m.b[i + 3] = Math.max(m.b[i + 3], b[i + 3]); } } else M.set(g, { g, o: [o], b });
    }
    this.lista = [...M.values()];
    // en osynlig yta av varje sort ritas från start: annars förbereds materialen mitt i åkturen, första gången en möbel tonas (ett hack på ca 0,2 s)
    this.varm = new THREE.Group(); const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(9), 3)); g.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(9).fill(1), 3));
    for (const m of [ljust(0x999999), enkelt()]) { const x = new THREE.Mesh(g, m); x.frustumCulled = false; this.varm.add(x); } kort._scen.add(this.varm);
  }
  // andel av skivan kring (x, z) där möbeln har något mellan höjderna y0 och y1
  fylld(m, S, x, z, y0, y1) {
    const h = m.h, b = m.b; let n = 0;
    for (const [dx, dz] of S) { const i = Math.floor((x + dx - b[0]) / RUTA), j = Math.floor((z + dz - b[2]) / RUTA); if (i < 0 || j < 0 || i >= h.nx || j >= h.nz) continue; const c = j * h.nx + i; if (h.un[c] < y1 && h.ov[c] > y0) n++; }
    return n / S.length;
  }
  // varje bild: r = roboten {x, z}, c = kameran (Vector3). genast: tona inte (under mörk övergång, reducerad rörelse). Svarar om något ändras
  steg(dt, r, c, yKam, genast) {
    let tak = 0, mer = false, bytt = false;
    for (const m of this.lista) {
      const b = m.b, nara = (p) => p.x > b[0] - NARA && p.x < b[3] + NARA && p.z > b[2] - NARA && p.z < b[5] + NARA;
      let mal = false;
      if (nara(r) || nara(c)) {
        m.h ||= hojder(m.o, b);
        const pa = !!m.spok, y1 = yKam + 0.05;
        mal = this.fylld(m, pa ? KAM_UT : KAM, c.x, c.z, c.y - 0.05, c.y + 0.05) > 0 || this.fylld(m, pa ? ROBOT_UT : ROBOT, r.x, r.z, 0.1, y1) > (pa ? 0.05 : 0.12);   // ett smalt ben vid kanten räknas inte
        tak += this.over(m, r);
      }
      if (mal && !m.spok) { this.gom(m); bytt = true; }
      if (!m.spok) continue;
      const v = mal ? GENOM : 1; m.op = genast ? v : m.op + klamp(v - m.op, -dt * (1 - GENOM) / TON_S, dt * (1 - GENOM) / TON_S);
      for (const s of m.spok.children) { const u = s.userData; s.material = m.op <= GENOM ? u.enkel : u.ljus; s.material.opacity = m.op * u.op; if (s.material === u.enkel) u.enkel.color.copy(u.ljus.color).multiply(this.k._hemi.color).multiplyScalar(this.k._hemi.intensity / Math.PI); }
      if (m.op >= 1) { this.visa(m); bytt = true; } else if (m.op !== v) mer = true;
    }
    tak = Math.min(1, tak); const f = this.tak; this.tak = genast || Math.abs(tak - f) < 0.004 ? tak : f + (tak - f) * (1 - Math.exp(-dt / 0.35));
    if (bytt) this.goms = new Set(this.lista.filter((m) => m.spok).flatMap((m) => m.o.map((o) => o.n)));
    return { mer: mer || bytt || this.tak !== f, bytt };
  }
  // låg möbel ovanför mörkar mest, ett matbord bara lite
  over(m, r) {
    const h = m.h, b = m.b; let s = 0;
    for (const [dx, dz] of ROBOT) { const i = Math.floor((r.x + dx - b[0]) / RUTA), j = Math.floor((r.z + dz - b[2]) / RUTA); if (i < 0 || j < 0 || i >= h.nx || j >= h.nz) continue; const u = h.un[j * h.nx + i]; if (u < 1.05) s += klamp((1.05 - u) / 0.65, 0, 1); }
    return s / ROBOT.length;
  }
  gom(m) {
    const k = this.k, grp = new THREE.Group(); grp.name = "ak_genomskinlig";
    const lagg = (geo, mat, matris) => {
      const g = new THREE.Mesh(geo, ljust(mat.color ? mat.color.clone() : 0x999999));
      if (mat.emissive) { g.material.emissive.copy(mat.emissive); g.material.emissiveIntensity = mat.emissiveIntensity; }
      Object.assign(g.userData, { op: mat.opacity, ljus: g.material, enkel: enkelt() });   // enkel: färdigtonad fyller möbeln hela bilden i flera lager, då utan ljusberäkning
       g.renderOrder = 24; if (matris) { g.matrixAutoUpdate = false; g.matrix.copy(matris); } grp.add(g);
    };
    for (const p of (k._mobDel && k._mobDel[m.g]) || []) {
      const A = p.mesh.geometry.attributes, g = new THREE.BufferGeometry(); if (p.spar) continue;   // redan gömd av något annat
      g.setAttribute("position", new THREE.BufferAttribute(A.position.array.slice(p.s, p.s + p.len), 3)); g.setAttribute("normal", new THREE.BufferAttribute(A.normal.array.slice(p.s, p.s + p.len), 3)); lagg(g, p.mesh.material);
    }
    m.egna = [...new Set(m.o.flatMap((o) => k._meshPerNamn[o.n] || []))].filter((x) => x.visible);
    for (const x of m.egna) { x.updateWorldMatrix(true, false); lagg(x.geometry.clone(), x.material, x.matrixWorld); x.visible = false; }
    if (k._mobDel && k._mobDel[m.g]) k._mobDolj(m.g, true);
    m.spok = grp; m.op = 1; k._scen.add(grp);
  }
  visa(m) {
    if (!m.spok) return;
    for (const s of m.spok.children) { s.geometry.dispose(); s.userData.ljus.dispose(); s.userData.enkel.dispose(); } m.spok.removeFromParent(); m.spok = null;
    for (const x of m.egna) x.visible = true; m.egna = null;
    if (this.k._mobDel && this.k._mobDel[m.g]) this.k._mobDolj(m.g, false);
  }
  bort() { for (const m of this.lista) this.visa(m); this.goms = new Set(); this.tak = 0; this.varm.removeFromParent(); for (const x of this.varm.children) { x.geometry.dispose(); x.material.dispose(); } }
}
