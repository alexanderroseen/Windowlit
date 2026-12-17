// Åk med roboten: möblerna roboten kör under (PLAN-3D "Åk med roboten" punkt 7).
// Finns plats för kameran under möbeln i modellen åker man under den. Annars (soffor med 8 cm, sängar utan fri höjd) tonas möbeln genomskinlig
// innan kameran når den, så att kameran aldrig är inuti något. tak = hur mycket möbel det är ovanför (0–1): då dämpas rummet (fn/ak.js).
// Fri höjd räknas ur möblernas trianglar i rutor om 4 cm, så att man kommer fram mellan stolsben.
import { THREE } from "../oversikt.js";
import { furnitureOf } from "./byggsats.js";

// genomskinliga möbler ritas sist (renderOrder 24): annars skymmer soffans undersida strålkastarens fläck på Låg
const CELL = 0.04, NEAR = 0.5, THROUGH = 0.07, TONE_S = 0.3;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
// provpunkter i en cirkel
const slab = (r) => { const out = []; for (let x = -r; x <= r + 1e-6; x += CELL) for (let z = -r; z <= r + 1e-6; z += CELL) if (x * x + z * z <= r * r + 1e-6) out.push([x, z]); return out; };
const ROBOT = slab(0.18), ROBOT_OUT = slab(0.26), CCTV = slab(0.09), CCTV_OUT = slab(0.17);

const bright = (color) => new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide, transparent: true, forceSinglePass: true });
const simple = () => new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, forceSinglePass: true });
// lägsta och högsta yta per ruta
export function heights(object, b) {
  const nx = Math.ceil((b[3] - b[0]) / CELL) + 1, nz = Math.ceil((b[5] - b[2]) / CELL) + 1, un = new Float32Array(nx * nz).fill(99), ov = new Float32Array(nx * nz).fill(-99);
  for (const o of object) for (const { p, i } of o.d || []) for (let t = 0; t + 2 < (i || []).length; t += 3) {
    const a = i[t] * 3, e = i[t + 1] * 3, f = i[t + 2] * 3, x = p[a] / 100, y = p[a + 1] / 100, z = p[a + 2] / 100;   // utan mellanlistor: körs under åkturen, första gången roboten närmar sig möbeln
    const ux = p[e] / 100 - x, uy = p[e + 1] / 100 - y, uz = p[e + 2] / 100 - z, vx = p[f] / 100 - x, view = p[f + 1] / 100 - y, vz = p[f + 2] / 100 - z;
    const n = Math.max(1, Math.ceil(Math.sqrt(Math.max(ux * ux + uz * uz, vx * vx + vz * vz, (ux - vx) ** 2 + (uz - vz) ** 2)) / (CELL * 0.9)));
    for (let u = 0; u <= n; u++) for (let v = 0; v <= n - u; v++) {
      const h = y + (uy * u + view * v) / n, c = Math.floor((z + (uz * u + vz * v) / n - b[2]) / CELL) * nx + Math.floor((x + (ux * u + vx * v) / n - b[0]) / CELL);
      if (h < un[c]) un[c] = h; if (h > ov[c]) ov[c] = h;
    }
  }
  return { nx, nz, un, ov };
}

export class Furnishings {
  constructor(card) {
    this.k = card; this.roof = 0; this.isConcealed = new Set(); this.fixedOnes = [];   // goms: objektnamn som är genomskinliga just nu. fasta: lådor som inte går att tona (roboten hålls utanför)
    const d = card._data, outdoor = new Set([...(d.groups.roof || []), ...(d.groups.wall || [])]), M = new Map(), R = (card._room || []).filter((r) => r.box);
    for (const o of d.object || []) {
      if (outdoor.has(o.n) || /^(lampa_|sno|trad_|glas|golv_|mark|sockel|dack_|bil)/.test(o.n)) continue;
      const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
      for (const { p = [] } of o.d || []) for (let i = 0; i < p.length; i++) { const k = i % 3, v = p[i] / 100; if (v < b[k]) b[k] = v; if (v > b[k + 3]) b[k + 3] = v; }
      const x = (b[0] + b[3]) / 2, z = (b[2] + b[5]) / 2; if (!(b[4] > 0.13) || b[1] > 1.1 || !R.some(({ box: r }) => x > r[0] && x < r[2] && z > r[1] && z < r[3])) continue;
      const g = furnitureOf(d, o.n), iNetwork = card._mobPart && card._mobPart[g];
      if (!iNetwork && !card._meshPerName[o.n]) { if (b[1] < 0.3) this.fixedOnes.push(b); continue; }
      const m = M.get(g); if (m) { m.o.push(o); for (let i = 0; i < 3; i++) { m.b[i] = Math.min(m.b[i], b[i]); m.b[i + 3] = Math.max(m.b[i + 3], b[i + 3]); } } else M.set(g, { g, o: [o], b });
    }
    this.itemList = [...M.values()];
    // en osynlig yta av varje sort ritas från start: annars förbereds materialen mitt i åkturen, första gången en möbel tonas (ett hack på ca 0,2 s)
    this.warm = new THREE.Group(); const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(9), 3)); g.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(9).fill(1), 3));
    for (const m of [bright(0x999999), simple()]) { const x = new THREE.Mesh(g, m); x.frustumCulled = false; this.warm.add(x); } card._scen.add(this.warm);
  }
  // andel av skivan kring (x, z) där möbeln har något mellan höjderna y0 och y1
  filled(m, S, x, z, y0, y1) {
    const h = m.h, b = m.b; let n = 0;
    for (const [dx, dz] of S) { const i = Math.floor((x + dx - b[0]) / CELL), j = Math.floor((z + dz - b[2]) / CELL); if (i < 0 || j < 0 || i >= h.nx || j >= h.nz) continue; const c = j * h.nx + i; if (h.un[c] < y1 && h.ov[c] > y0) n++; }
    return n / S.length;
  }
  // varje bild: r = roboten {x, z}, c = kameran (Vector3). genast: tona inte (under mörk övergång, reducerad rörelse). Svarar om något ändras
  step(dt, r, c, yCctv, immediately) {
    let roof = 0, more = false, swapped = false;
    for (const m of this.itemList) {
      const b = m.b, near = (p) => p.x > b[0] - NEAR && p.x < b[3] + NEAR && p.z > b[2] - NEAR && p.z < b[5] + NEAR;
      let goal = false;
      if (near(r) || near(c)) {
        m.h ||= heights(m.o, b);
        const turnedOn = !!m.ghost, y1 = yCctv + 0.05;
        goal = this.filled(m, turnedOn ? CCTV_OUT : CCTV, c.x, c.z, c.y - 0.05, c.y + 0.05) > 0 || this.filled(m, turnedOn ? ROBOT_OUT : ROBOT, r.x, r.z, 0.1, y1) > (turnedOn ? 0.05 : 0.12);   // ett smalt ben vid kanten räknas inte
        roof += this.over(m, r);
      }
      if (goal && !m.ghost) { this.hide(m); swapped = true; }
      if (!m.ghost) continue;
      const v = goal ? THROUGH : 1; m.op = immediately ? v : m.op + clamp(v - m.op, -dt * (1 - THROUGH) / TONE_S, dt * (1 - THROUGH) / TONE_S);
      for (const s of m.ghost.children) { const u = s.userData; s.material = m.op <= THROUGH ? u.simple : u.light; s.material.opacity = m.op * u.op; if (s.material === u.simple) u.simple.color.copy(u.light.color).multiply(this.k._hemi.color).multiplyScalar(this.k._hemi.intensity / Math.PI); }
      if (m.op >= 1) { this.show(m); swapped = true; } else if (m.op !== v) more = true;
    }
    roof = Math.min(1, roof); const f = this.roof; this.roof = immediately || Math.abs(roof - f) < 0.004 ? roof : f + (roof - f) * (1 - Math.exp(-dt / 0.35));
    if (swapped) this.isConcealed = new Set(this.itemList.filter((m) => m.ghost).flatMap((m) => m.o.map((o) => o.n)));
    return { more: more || swapped || this.roof !== f, swapped };
  }
  // låg möbel ovanför mörkar mest, ett matbord bara lite
  over(m, r) {
    const h = m.h, b = m.b; let s = 0;
    for (const [dx, dz] of ROBOT) { const i = Math.floor((r.x + dx - b[0]) / CELL), j = Math.floor((r.z + dz - b[2]) / CELL); if (i < 0 || j < 0 || i >= h.nx || j >= h.nz) continue; const u = h.un[j * h.nx + i]; if (u < 1.05) s += clamp((1.05 - u) / 0.65, 0, 1); }
    return s / ROBOT.length;
  }
  hide(m) {
    const k = this.k, grp = new THREE.Group(); grp.name = "ak_genomskinlig";
    const add = (geo, mat, matrix) => {
      const g = new THREE.Mesh(geo, bright(mat.color ? mat.color.clone() : 0x999999));
      if (mat.emissive) { g.material.emissive.copy(mat.emissive); g.material.emissiveIntensity = mat.emissiveIntensity; }
      Object.assign(g.userData, { op: mat.opacity, light: g.material, simple: simple() });   // enkel: färdigtonad fyller möbeln hela bilden i flera lager, då utan ljusberäkning
       g.renderOrder = 24; if (matrix) { g.matrixAutoUpdate = false; g.matrix.copy(matrix); } grp.add(g);
    };
    for (const p of (k._mobPart && k._mobPart[m.g]) || []) {
      const A = p.mesh.geometry.attributes, g = new THREE.BufferGeometry(); if (p.saver) continue;   // redan gömd av något annat
      g.setAttribute("position", new THREE.BufferAttribute(A.position.array.slice(p.s, p.s + p.len), 3)); g.setAttribute("normal", new THREE.BufferAttribute(A.normal.array.slice(p.s, p.s + p.len), 3)); add(g, p.mesh.material);
    }
    m.custom = [...new Set(m.o.flatMap((o) => k._meshPerName[o.n] || []))].filter((x) => x.visible);
    for (const x of m.custom) { x.updateWorldMatrix(true, false); add(x.geometry.clone(), x.material, x.matrixWorld); x.visible = false; }
    if (k._mobPart && k._mobPart[m.g]) k._mobHide(m.g, true);
    m.ghost = grp; m.op = 1; k._scen.add(grp);
  }
  show(m) {
    if (!m.ghost) return;
    for (const s of m.ghost.children) { s.geometry.dispose(); s.userData.light.dispose(); s.userData.simple.dispose(); } m.ghost.removeFromParent(); m.ghost = null;
    for (const x of m.custom) x.visible = true; m.custom = null;
    if (this.k._mobPart && this.k._mobPart[m.g]) this.k._mobHide(m.g, false);
  }
  away() { for (const m of this.itemList) this.show(m); this.isConcealed = new Set(); this.roof = 0; this.warm.removeFromParent(); for (const x of this.warm.children) { x.geometry.dispose(); x.material.dispose(); } }
}
