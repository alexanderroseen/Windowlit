// Uppskattad Wi-Fi-täckning (PLAN-WIFI steg 4 / v2). UPPSKATTNING, inte mätning: log-avståndsmodell + dämpning per korsat hinder
// (väggar ur modellens trianglar, fn/stralar.js). Möbler, människor, störningar och antenner räknas inte. Inget sparas eller skickas.
// Används av nätlagret (fn/nat.js): berakna(k, noder, paus) -> { grid, perNod, ... }, kombinera(grid, perNod, band) -> Float32Array (dBm).
import { THREE } from "../oversikt.js";
import { hinder } from "./stralar.js";

export const STEG = 0.5, OGON = 1.0, RACK = 40;               // rutnät (m), punkt över golv/mark (m), räckvidd (m)
export const P0 = [-40, -47], EXP = 2.3;                       // dBm vid 1 m [2,4 GHz, 5 GHz], avståndsexponent
export const DAMP = { inner: [3, 5], ytter: [8, 12], ovrigt: [3, 5] };   // dB per korsat hinder [2,4, 5]
export const GRANS = [-62, -72];                               // ≥ −62 bra, ≥ −72 medel, annars svag
export const klassDbm = (v) => (v >= GRANS[0] ? 0 : v >= GRANS[1] ? 1 : 2);   // index i nat.js KLASS
// kalibrering per band: väggfaktor (skalar DAMP) och förstärkning (dB, läggs på P0) så att modellens länkar mellan noderna
// stämmer med de uppmätta nivåerna. Utgångsläge [1, 1] och [0, 0] (= okalibrerad).
let SKALA = [1, 1], GAIN = [0, 0];
export const skala = () => SKALA.slice();
export const gain = () => GAIN.slice();
const S_MIN = 0.3, S_MAX = 1.5, G_MIN = -10, G_MAX = 15;
const GOLV = 0.04;

// hindrens typ: vägg med rum på båda sidor = innervägg, annars yttervägg; allt annat = övrigt (cachas per modell)
function typer(k) {
  if (k._wtTyp && k._wtTyp.d === k._data) return k._wtTyp.occ;
  const occ = hinder(k).filter((o) => !/^vagg_foder_/.test(o.n)).map((o) => {   // fönsterfoder är trä runt glaset, inte vägg
    let typ = "ovrigt";
    if (/^vagg_/.test(o.n)) {
      const s = o.box.getSize(new THREE.Vector3()), c = o.box.getCenter(new THREE.Vector3()), lx = s.x < s.z, h = (lx ? s.x : s.z) / 2 + 0.4;
      const a = lx ? k._rumVid(c.x - h, c.z) : k._rumVid(c.x, c.z - h), b = lx ? k._rumVid(c.x + h, c.z) : k._rumVid(c.x, c.z + h);
      typ = a && b ? "inner" : "ytter";
    }
    return Object.assign({ typ }, o);
  });
  k._wtTyp = { d: k._data, occ };
  return occ;
}

// rutnätet över tomten: cellens punkt 1 m över golvet (inne) eller marken (ute)
export function rutnat(k) {
  const d = k._data, t = d.mark && d.mark.tomt; if (!t) return null;
  const niva = d.mark.niva || 0, nx = Math.round((t[2] - t[0]) / STEG), nz = Math.round((t[3] - t[1]) / STEG);
  const inne = new Uint8Array(nx * nz), pkt = new Float32Array(nx * nz * 3), rum = new Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const c = j * nx + i, x = t[0] + (i + 0.5) * STEG, z = t[1] + (j + 0.5) * STEG, r = k._rumVid(x, z);
    inne[c] = r ? 1 : 0; rum[c] = r || null;
    pkt[c * 3] = x; pkt[c * 3 + 1] = (r ? GOLV : niva) + OGON; pkt[c * 3 + 2] = z;
  }
  return { x0: t[0], z0: t[1], nx, nz, steg: STEG, inne, pkt, rum, niva };
}

// dBm från p (Vector3) till q per band [2,4, 5]; null utom räckvidd
const ray = new THREE.Ray(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), hit = new THREE.Vector3();
export function signal(occ, p, qx, qy, qz) {
  const dx = qx - p.x, dy = qy - p.y, dz = qz - p.z, L = Math.hypot(dx, dy, dz);
  if (L > RACK) return null;
  const d = Math.max(1, L);
  let l24 = 0, l5 = 0;
  if (L > 0.2) {
    ray.origin.copy(p); ray.direction.set(dx / L, dy / L, dz / L);
    const min2 = 0.0025, max2 = (L - 0.05) * (L - 0.05);
    for (const o of occ) {
      if (!ray.intersectsBox(o.box)) continue;
      const t = o.tri;
      for (let j = 0; j < t.length; j += 9) {
        a.set(t[j], t[j + 1], t[j + 2]); b.set(t[j + 3], t[j + 4], t[j + 5]); c.set(t[j + 6], t[j + 7], t[j + 8]);
        if (ray.intersectTriangle(a, b, c, false, hit)) { const d2 = hit.distanceToSquared(p); if (d2 > min2 && d2 < max2) { const D = DAMP[o.typ]; l24 += D[0]; l5 += D[1]; break; } }
      }
    }
  }
  const fs = 10 * EXP * Math.log10(d);
  return [P0[0] + GAIN[0] - fs - l24 * SKALA[0], P0[1] + GAIN[1] - fs - l5 * SKALA[1], fs, l24, l5];
}

// matningar: [{ p, q, band: 0|1, dbm }] (Vector3 för noden och dess förälder, uppmätt nivå i dBm). Routeroberoende: adaptern i
// fn/nat.js översätter sin egen skala till dBm (lank.matt). Minsta kvadrat per band på y = g − s·L (y = T − P0 + fs):
// med minst 2 mätningar och olika L båda, annars bara g; s och g begränsas. Returnerar { skala, gain, n, fore, efter } (medelavvikelse i dB).
export function kalibrera(k, matningar) {
  const occ = typer(k), rader = [];
  SKALA = [1, 1]; GAIN = [0, 0];
  for (const m of matningar) {
    const T = m.dbm; if (!Number.isFinite(T)) continue;
    const s = signal(occ, m.p, m.q.x, m.q.y, m.q.z); if (!s) continue;
    rader.push({ b: m.band ? 1 : 0, fs: s[2], L: s[3 + (m.band ? 1 : 0)], T });
  }
  const sk = [1, 1], g = [0, 0];
  for (const b of [0, 1]) {
    const r = rader.filter((x) => x.b === b), n = r.length; if (!n) continue;
    const y = r.map((x) => x.T - P0[b] + x.fs), mL = r.reduce((a, x) => a + x.L, 0) / n, mY = y.reduce((a, v) => a + v, 0) / n;
    const vL = r.reduce((a, x) => a + (x.L - mL) ** 2, 0);
    let s = 1;
    if (n >= 2 && vL > 1) s = Math.max(S_MIN, Math.min(S_MAX, -r.reduce((a, x, i) => a + (x.L - mL) * (y[i] - mY), 0) / vL));
    sk[b] = s; g[b] = Math.max(G_MIN, Math.min(G_MAX, mY + s * mL));
  }
  const avv = (s, gg) => rader.length ? rader.reduce((a, r) => a + Math.abs(P0[r.b] + gg[r.b] - r.fs - r.L * s[r.b] - r.T), 0) / rader.length : 0;
  SKALA = sk; GAIN = g;
  return { skala: sk, gain: g, n: rader.length, fore: avv([1, 1], [0, 0]), efter: avv(sk, g) };
}

// en nods täckning: två Float32Array (dBm, −200 = utom räckvidd)
export async function nodTack(k, grid, p, paus) {
  const occ = typer(k), n = grid.nx * grid.nz, r24 = new Float32Array(n).fill(-200), r5 = new Float32Array(n).fill(-200), P = grid.pkt;
  for (let i = 0; i < n; i++) {
    const s = signal(occ, p, P[i * 3], P[i * 3 + 1], P[i * 3 + 2]);
    if (s) { r24[i] = s[0]; r5[i] = s[1]; }
    if (paus && (i & 1023) === 1023 && !(await paus(i / n))) return null;
  }
  return { r24, r5 };
}

// bästa nod per cell för valt band (0 = 2,4, 1 = 5)
export function kombinera(grid, lista, band) {
  const n = grid.nx * grid.nz, ut = new Float32Array(n).fill(-200);
  for (const t of lista) { const r = band ? t.r5 : t.r24; for (let i = 0; i < n; i++) if (r[i] > ut[i]) ut[i] = r[i]; }
  return ut;
}

// sammanfattning: andel bra/medel/svag inne och ute + rummen (median per rum), svagast först
export function summera(grid, v) {
  const inne = [0, 0, 0], ute = [0, 0, 0], perRum = new Map();
  for (let i = 0; i < v.length; i++) {
    const kl = klassDbm(v[i]);
    if (grid.inne[i]) { inne[kl]++; const r = grid.rum[i]; if (!perRum.has(r)) perRum.set(r, []); perRum.get(r).push(v[i]); } else ute[kl]++;
  }
  const rum = [...perRum].map(([r, a]) => { a.sort((x, y) => x - y); const med = a[a.length >> 1]; return { rum: r, med, kl: klassDbm(med) }; }).sort((x, y) => x.med - y.med);
  const pct = (a) => { const s = a[0] + a[1] + a[2] || 1; return a.map((x) => Math.round((x / s) * 100)); };
  return { inne: pct(inne), ute: pct(ute), rum };
}

// golvskiktet: canvas per del (inne/ute), form + färg: prick = bra, slät = medel, kryss = svag
export function canvas(grid, v, inne, farger) {
  const P = 12, cv = document.createElement("canvas"); cv.width = grid.nx * P; cv.height = grid.nz * P;
  const x = cv.getContext("2d");
  for (let j = 0; j < grid.nz; j++) for (let i = 0; i < grid.nx; i++) {
    const ci = j * grid.nx + i; if (!!grid.inne[ci] !== inne) continue;
    const kl = klassDbm(v[ci]), px = i * P, py = j * P;
    x.globalAlpha = 0.5; x.fillStyle = farger[kl]; x.fillRect(px, py, P, P); x.globalAlpha = 0.9;
    if (kl === 2) { x.strokeStyle = "#ffffff"; x.lineWidth = 1.2; x.beginPath(); x.moveTo(px + 3, py + 3); x.lineTo(px + P - 3, py + P - 3); x.moveTo(px + P - 3, py + 3); x.lineTo(px + 3, py + P - 3); x.stroke(); }
    else if (kl === 0) { x.fillStyle = "#ffffff"; x.beginPath(); x.arc(px + P / 2, py + P / 2, 1.8, 0, Math.PI * 2); x.fill(); }
  }
  x.globalAlpha = 1;
  return cv;
}

// uppskattad länk mellan två punkter (spöknod -> förälder), [dBm 2,4, dBm 5] eller null
export const lank = (k, p, q) => signal(typer(k), p, q.x, q.y, q.z);
