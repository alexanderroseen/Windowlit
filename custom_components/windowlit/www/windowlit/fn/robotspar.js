// Dammsugarens väg och rörelse (fn/robotar.js): ren räkning och geometri, ingen HA-trafik utom kartbilden.
// Roborocks kartbild (image.*) har hela omgångens väg ritad i en egen färg. Den läses ur bilden och läggs på golvet med måtten i robotkarta.json.
import { THREE, tecken } from "../oversikt.js";

const klamp = (v, a, b) => Math.min(b, Math.max(a, v));
const LILA = 0xd4b0ff, MORK = 0x2a1650;   // ljus linje med mörk kant: syns på både ljusa och mörka golv

// ---------- rörelse: från det visade läget till det senast lästa ----------
const HOPP_M = 3, HOPP_VILA_M = 1.5;
export function lageVid(v, nu) {
  const s = v.dur ? klamp((nu - v.t0) / v.dur, 0, 1) : 1, q = v.dur ? klamp((nu - v.t0) / Math.min(v.dur, 700), 0, 1) : 1;
  let a = v.ta;
  if (v.fa != null && v.ta != null) { const d = Math.atan2(Math.sin(v.ta - v.fa), Math.cos(v.ta - v.fa)); a = v.fa + d * q * q * (3 - 2 * q); }
  return { x: v.fx + (v.tx - v.fx) * s, z: v.fz + (v.tz - v.fz) * s, vinkel: a, klar: s >= 1 };
}
// nytt mål. Glider lika länge som det gick mellan läsningarna; hoppar vid omlokalisering, ungefärligt läge och reducerad rörelse (stilla)
export function nyttMal(v, p, a, exakt, stilla, nu) {
  if (v && v.exakt === exakt && v.tx === p[0] && v.tz === p[1] && (a == null || v.ta === a)) return v;
  const har = v && lageVid(v, nu), gap = v ? nu - v.malT : 0, l = v ? Math.hypot(p[0] - har.x, p[1] - har.z) : 0;
  const hopp = !v || stilla || !exakt || !v.exakt || l > (gap > 20e3 ? HOPP_VILA_M : HOPP_M), ta = a ?? (har ? har.vinkel : null);
  return { fx: hopp ? p[0] : har.x, fz: hopp ? p[1] : har.z, fa: hopp ? ta : har.vinkel, tx: p[0], tz: p[1], ta, t0: nu, dur: hopp ? 0 : gap > 12e3 ? 3000 : Math.max(1000, gap), malT: nu, exakt };
}

// ---------- spåret som band (insamlade punkter). Hopp > 3 m bryter bandet ----------
function remsa(pkt, b, farg, y, ordning) {
  const pos = [], idx = [];
  for (let i = 1; i < pkt.length; i++) {
    const [x0, z0] = pkt[i - 1], [x1, z1] = pkt[i], dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz);
    if (l < 0.01 || l > HOPP_M) continue;
    const ux = dx / l * b, uz = dz / l * b, n = pos.length / 3;   // förlängs en halv bredd så att hörnen möts
    pos.push(x0 - ux - uz, 0, z0 - uz + ux, x0 - ux + uz, 0, z0 - uz - ux, x1 + ux - uz, 0, z1 + uz + ux, x1 + ux + uz, 0, z1 + uz - ux);
    idx.push(n, n + 1, n + 2, n + 1, n + 3, n + 2);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: farg, transparent: true, side: THREE.DoubleSide, depthWrite: false, toneMapped: false }));
  m.position.y = y; m.renderOrder = ordning; return m;
}
export function band(pkt, y) { const g = new THREE.Group(); g.add(remsa(pkt, 0.05, MORK, y, 19.6), remsa(pkt, 0.028, LILA, y + 0.002, 19.8)); return g; }

// ---------- spåret ur kartbilden ----------
// K (robotkarta.json "bild"): storlek [b, h], farg [r, g, b], pxm (bildpunkter per meter), x = cx + sx*px/pxm, z = cz + sz*py/pxm
export async function lasBildSpar(url, K) {
  const r = await fetch(url); if (!r.ok) throw new Error("kartbilden: " + r.status);
  const bild = await createImageBitmap(await r.blob()), w = bild.width, h = bild.height;
  if (w !== K.storlek[0] || h !== K.storlek[1]) { bild.close(); return { felKarta: true }; }   // kartan har vuxit eller gjorts om
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(bild, 0, 0); bild.close();
  const d = x.getImageData(0, 0, w, h).data, mask = new Uint8Array(w * h), [R, G, B] = K.farg;
  let n = 0, x0 = w, x1 = 0, y0 = h, y1 = 0;
  for (let i = 0, p = 0; i < mask.length; i++, p += 4) {
    if (Math.abs(d[p] - R) > 4 || Math.abs(d[p + 1] - G) > 4 || Math.abs(d[p + 2] - B) > 4 || d[p + 3] < 200) continue;
    const px = i % w, py = (i / w) | 0; mask[i] = 1; n++;
    if (px < x0) x0 = px; if (px > x1) x1 = px; if (py < y0) y0 = py; if (py > y1) y1 = py;
  }
  c.width = c.height = 0;
  return n < 50 ? { tom: true } : { mask, w, h, box: [x0, y0, x1, y1], K };
}
// stämmer bilden med lästa lägen? andel punkter [x, z] som har väg inom 25 cm
export function bildStammer(B, pkt) {
  const { K, mask, w, h } = B, r = Math.round(K.pxm * 0.25); let ok = 0;
  for (const p of pkt) {
    const px = Math.round((p[0] - K.cx) * K.sx * K.pxm), py = Math.round((p[1] - K.cz) * K.sz * K.pxm); let t = false;
    for (let j = Math.max(0, py - r); j <= Math.min(h - 1, py + r) && !t; j += 2) for (let i = Math.max(0, px - r); i <= Math.min(w - 1, px + r); i += 1) if (mask[j * w + i]) { t = true; break; }
    if (t) ok++;
  }
  return pkt.length < 4 || ok / pkt.length >= 0.6;
}
export function bildMesh(B, y) {
  const M = 6, { mask, w, K } = B, [x0, y0, x1, y1] = B.box, bw = x1 - x0 + 1 + 2 * M, bh = y1 - y0 + 1 + 2 * M;
  const lager = (farg) => { const c = document.createElement("canvas"); c.width = bw; c.height = bh; const x = c.getContext("2d"), im = x.createImageData(bw, bh), o = im.data;
    for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) if (mask[j * w + i]) { const p = ((j - y0 + M) * bw + i - x0 + M) * 4; o[p] = farg >> 16; o[p + 1] = (farg >> 8) & 255; o[p + 2] = farg & 255; o[p + 3] = 255; }
    x.putImageData(im, 0, 0); return c; };
  const ut = document.createElement("canvas"); ut.width = bw; ut.height = bh; const x = ut.getContext("2d");
  for (const [farg, r] of [[MORK, 2], [LILA, 0]]) { const l = lager(farg); for (let v = 0; r && v < 8; v++) x.drawImage(l, Math.round(Math.cos(v * Math.PI / 4) * r), Math.round(Math.sin(v * Math.PI / 4) * r)); x.drawImage(l, 0, 0); }
  const t = tecken(ut); t.anisotropy = 4;
  const X = (p) => K.cx + K.sx * p / K.pxm, Z = (p) => K.cz + K.sz * p / K.pxm, a = x0 - M, b = a + bw, c = y0 - M, e = c + bh;
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([X(a), 0, Z(c), X(b), 0, Z(c), X(b), 0, Z(e), X(a), 0, Z(e)], 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 1, 1, 1, 1, 0, 0, 0], 2)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: t, transparent: true, side: THREE.DoubleSide, depthWrite: false, toneMapped: false }));
  m.position.y = y; m.renderOrder = 19.5; m.name = "robotspar_bild"; return m;
}
