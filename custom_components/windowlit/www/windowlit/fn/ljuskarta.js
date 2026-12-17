// N9 L2 (REGISTER LJN-14, LJN-4 del, LJN-19): ljuskarta för golv och mark, bara med designflaggan. Laddas först när flaggan är på.
// Ett rutnät inne (10 cm, bara inom rummen) och ett ute (25 cm, utanför husets rum) summerar belysningen E = f·h/d³ från alla tända
// lampor; lister och slingor räknas som linjer (en punkt var 25 cm). Innelampor lyser bara i sitt eget rum. En suddad kopia ger studsljus.
// Resultatet ritas som en additiv bild strax ovanför golvet/marken – ingen ny shader, ingen kostnad per bildruta (texturen ändras bara när
// en lampa ändras). På Hög/Ultra räknas inte lampor som just nu har ett riktigt punktljus (summan blir densamma, jfr LJN-6/7).
// Räknas i en Web Worker (inline), annars på huvudtråden. Samlas ihop 100 ms.
import * as THREE from "../three.module.min.js";

// LJ-DORR: hinderkarta – högsta hindret per ruta (m över golvet) ur modellens trianglar. Bara det som når ner under 1,2 m räknas,
// så att överstycket över en dörr inte stänger öppningen: ljuset faller genom dörrar och möblerna ger skugga. Inget husspecifikt.
const NOT_OBSTACLE = /^(lampa_|armatur_|golv_|mark_|trad_|vaxt|spalje_|yta_|tak|sno)/;
export function obstacleMap(data, k, floor) {
  const h = new Float32Array(k.nx * k.nz), M = data.material || {};
  const assign = (x, z, v) => { const i = Math.floor((x - k.x0) / k.step), j = Math.floor((z - k.z0) / k.step); if (i >= 0 && j >= 0 && i < k.nx && j < k.nz && v > h[j * k.nx + i]) h[j * k.nx + i] = v; };
  for (const o of data.object || []) {
    if (!o.d || NOT_OBSTACLE.test(o.n || "")) continue;
    for (const part of o.d) {
      if (M[part.m] && M[part.m].o != null && M[part.m].o < 1) continue;
      const P = part.p, I = part.i;
      for (let t = 0; t < I.length; t += 3) {
        const [a, b, c] = [I[t], I[t + 1], I[t + 2]].map((v) => [P[v * 3] / 100, P[v * 3 + 1] / 100 - floor, P[v * 3 + 2] / 100]);
        const low = Math.min(a[1], b[1], c[1]), high = Math.max(a[1], b[1], c[1]);
        if (low > 1.2 || high < 0.12) continue;
        const l = Math.max(Math.hypot(b[0] - a[0], b[2] - a[2]), Math.hypot(c[0] - a[0], c[2] - a[2]), Math.hypot(c[0] - b[0], c[2] - b[2]));
        const n = Math.min(80, Math.max(1, Math.ceil(l / (k.step * 0.7))));
        for (let u = 0; u <= n; u++) for (let v = 0; v <= n - u; v++) {
          const w = n - u - v;
          assign((a[0] * u + b[0] * v + c[0] * w) / n, (a[2] * u + b[2] * v + c[2] * w) / n, high);
        }
      }
    }
  }
  return h;
}

const MAX = 256;           // högst 256 × 256 rutor per karta (≤ 256 kB var, LJN-17 ≤ 4 MB)
const K = 2.25, A = 0.85;   // E → ljus: A·(1 − e^(−K·E)), mjuk mättnad; A = högsta tillskottet. N9 L4: var 1,6/0,55 och syntes aldrig på Låg (ingen omritning); kalibrerat i ljusprovet mot Hög (uppfarten, strålkastaren)

// ren funktion, körs både i workern och på huvudtråden
function tally(job) {
  const out = [];
  for (const k of job.maps) {
    const { x0, z0, step, nx, nz, y, mask, except, occ } = k, n = nx * nz;
    // andel av lampan (tre punkter, mjuk kant) som ser golvrutan: strålen går från lampans höjd ner till golvet
    const sight = (p, h, x, z) => {
      let ser = 0;
      for (let s = 0; s < 3; s++) {
        const px = p[0] + [0, 0.13, -0.08][s], pz = p[2] + [0.13, -0.08, -0.08][s];
        const dx = x - px, dz = z - pz, l = Math.hypot(dx, dz), m = Math.ceil(l / step);
        let free = 1;
        for (let q = 1; q < m; q++) {
          const t = q / m; if (t * l < 0.3 || (1 - t) * l < step * 1.2) continue;
          const i = Math.floor((px + dx * t - x0) / step), j = Math.floor((pz + dz * t - z0) / step);
          if (i >= 0 && j >= 0 && i < nx && j < nz && occ[j * nx + i] > h * (1 - t) + 0.03) { free = 0; break; }
        }
        ser += free;
      }
      return ser / 3;
    };
    const r = new Float32Array(n), g = new Float32Array(n), b = new Float32Array(n), indoor = new Uint8Array(n);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const x = x0 + (i + 0.5) * step, z = z0 + (j + 0.5) * step;
      let ok = !mask, outdoor = false;
      if (mask) for (const m of mask) if (x >= m[0] && x <= m[2] && z >= m[1] && z <= m[3]) { ok = true; break; }
      if (except) for (const m of except) if (x >= m[0] && x <= m[2] && z >= m[1] && z <= m[3]) { outdoor = true; break; }
      indoor[j * nx + i] = ok && !outdoor ? 1 : 0;
    }
    for (const L of job.light) {
      if (L.outdoor !== !mask) continue;
      const rr = occ ? null : L.rect, per = L.f / L.p.length, notI = occ ? L.spill : null;   // med hinderkarta stoppar väggarna ljuset, inte rummets ruta
      for (const p of L.p) {
        const h = Math.max(0.25, p[1] - y), rad = Math.min(L.rad, Math.max(1, Math.cbrt(per * h / 0.004)));   // bara så långt bidraget syns (E < 0,004)
        const i1 = Math.max(0, Math.floor((p[0] - rad - x0) / step)), i2 = Math.min(nx - 1, Math.ceil((p[0] + rad - x0) / step));
        const j1 = Math.max(0, Math.floor((p[2] - rad - z0) / step)), j2 = Math.min(nz - 1, Math.ceil((p[2] + rad - z0) / step));
        for (let j = j1; j <= j2; j++) {
          const z = z0 + (j + 0.5) * step;
          if (rr && (z < rr[1] || z > rr[3])) continue;
          for (let i = i1; i <= i2; i++) {
            const q = j * nx + i; if (!indoor[q]) continue;
            const x = x0 + (i + 0.5) * step;
            if (rr && (x < rr[0] || x > rr[2])) continue;
            if (notI && x >= notI[0] && x <= notI[2] && z >= notI[1] && z <= notI[3]) continue;   // eget rum har redan ett riktigt ljus
            const dx = x - p[0], dz = z - p[2], d2 = dx * dx + dz * dz + h * h;
            let e = per * h / (d2 * Math.sqrt(d2));
            if (occ) { if (e < 0.003) continue; e *= sight(p, h, x, z); }
            r[q] += e * L.c[0]; g[q] += e * L.c[1]; b[q] += e * L.c[2];
          }
        }
      }
    }
    // studs: lådsuddning (radie ≈ 0,6 m) inom kartan, 25 % läggs till
    const rad = Math.max(1, Math.round(0.6 / step)), image = new Uint8Array(n * 4);
    const eraser = (s) => {   // löpande summa, först rader sedan kolumner
      const t = new Float32Array(n), o = new Float32Array(n), w = 2 * rad + 1;
      for (let j = 0; j < nz; j++) {
        let a = 0; for (let i = 0; i < Math.min(rad, nx); i++) a += s[j * nx + i];
        for (let i = 0; i < nx; i++) { if (i + rad < nx) a += s[j * nx + i + rad]; if (i - rad - 1 >= 0) a -= s[j * nx + i - rad - 1]; t[j * nx + i] = a / w; }
      }
      for (let i = 0; i < nx; i++) {
        let a = 0; for (let j = 0; j < Math.min(rad, nz); j++) a += t[j * nx + i];
        for (let j = 0; j < nz; j++) { if (j + rad < nz) a += t[(j + rad) * nx + i]; if (j - rad - 1 >= 0) a -= t[(j - rad - 1) * nx + i]; o[j * nx + i] = a / w; }
      }
      return o;
    };
    const sr = eraser(r), sg = eraser(g), sb = eraser(b);
    let max = 0;
    for (let q = 0; q < n; q++) {
      if (!indoor[q]) continue;
      const er = r[q] + 0.25 * sr[q], eg = g[q] + 0.25 * sg[q], eb = b[q] + 0.25 * sb[q], e = Math.max(er, eg, eb);
      if (e <= 1e-4 && !occ) continue;
      const v = e > 1e-4 ? A * (1 - Math.exp(-K * e)) / e : 0;   // mjuk mättnad med bibehållen färgton
      const blue = occ && mask ? Math.max(0, 1 - e * 8) : 0;   // otända rum: svagt blått månljus, så att de syns men det varma sticker ut
      image[q * 4] = Math.min(255, er * v * 255); image[q * 4 + 1] = Math.min(255, eg * v * 255 + 8 * blue); image[q * 4 + 2] = Math.min(255, eb * v * 255 + 24 * blue); image[q * 4 + 3] = 255;
      max = Math.max(max, e);
    }
    out.push({ id: k.id, image, max });
  }
  return out;
}

const WORKER_CODE = `${tally.toString()}\nconst K=${K},A=${A};onmessage=(e)=>{const t=performance.now();const r=tally(e.data);postMessage({nr:e.data.nr,out:r,calc:Math.round(performance.now()-t)},r.map(x=>x.image.buffer))};`;

export class LightMap {
  constructor(card) {
    this.k = card; this.nr = 0; this.keyName = ""; this.mesh = {}; this.time = null; this.ms = 0;
    try { this.w = new Worker(URL.createObjectURL(new Blob([WORKER_CODE], { type: "text/javascript" }))); this.w.onmessage = (e) => this._done(e.data); }
    catch (e) { this.w = null; }   // t.ex. en sträng CSP: räkna på huvudtråden
  }
  // ljus: [{ ent, p:[[x,y,z],…], f, c:[r,g,b] 0–1, ute, rect }], rum: [[x1,z1,x2,z2]], golv: y för innegolvet, natt 0–1
  update(light, room, floor, night) {
    const keyName = JSON.stringify([this.k._lightShadow, light.map((l) => [l.spill, l.ent, +l.f.toFixed(3), l.c.map((v) => +v.toFixed(2)), l.p.length, l.p[0]]), floor, room.length]);
    this.night = night; this._tone();
    if (keyName === this.keyName) return;
    this.keyName = keyName;
    clearTimeout(this.time);
    this.time = setTimeout(() => this._send(light, room, floor), 100);
  }
  _send(light, room, floor) {
    const maps = [];
    if (room.length) {   // inne: hela husets rum
      const x1 = Math.min(...room.map((r) => r[0])), z1 = Math.min(...room.map((r) => r[1])), x2 = Math.max(...room.map((r) => r[2])), z2 = Math.max(...room.map((r) => r[3]));
      const step = Math.max(0.1, Math.max(x2 - x1, z2 - z1) / MAX);
      maps.push({ id: "indoor", x0: x1, z0: z1, step, nx: Math.ceil((x2 - x1) / step), nz: Math.ceil((z2 - z1) / step), y: floor, mask: room });
      const keyName = maps[0].nx + "x" + maps[0].nz + "@" + floor.toFixed(2);
      if (this.k._lightShadow !== false) {
        if (!this._occ || this._occ.d !== this.k._data || this._occ.keyName !== keyName) this._occ = { d: this.k._data, keyName, h: obstacleMap(this.k._data, maps[0], floor) };
        maps[0].occ = this._occ.h;
      }
    }
    const outdoor = light.filter((l) => l.outdoor).flatMap((l) => l.p);
    if (outdoor.length) {
      const m = 7, x1 = Math.min(...outdoor.map((p) => p[0])) - m, z1 = Math.min(...outdoor.map((p) => p[2])) - m, x2 = Math.max(...outdoor.map((p) => p[0])) + m, z2 = Math.max(...outdoor.map((p) => p[2])) + m;
      const step = Math.max(0.25, Math.max(x2 - x1, z2 - z1) / MAX);
      maps.push({ id: "outdoor", x0: x1, z0: z1, step, nx: Math.ceil((x2 - x1) / step), nz: Math.ceil((z2 - z1) / step), y: this.k._data.mark?.level || 0, except: room });
      // LJ-UTE: samma hinder som inne – väggar, förråd och möbler stoppar ljuset och ger skugga även ute
      const out = maps[maps.length - 1], keyName = [out.x0, out.z0, out.nx, out.nz].join();
      if (this.k._lightShadow !== false) {
        if (!this._occU || this._occU.d !== this.k._data || this._occU.keyName !== keyName) this._occU = { d: this.k._data, keyName, h: obstacleMap(this.k._data, out, out.y) };
        out.occ = this._occU.h;
      }
    }
    const job = { nr: ++this.nr, maps, light: light.map((l) => ({ ...l, rad: l.rad || (l.outdoor ? 7 : 6) }))   /* L4b: sockelslingor har egen kort räckvidd */ };
    this._maps = Object.fromEntries(maps.map((k) => [k.id, k]));
    this._t0 = performance.now(); this.k.setAttribute && this.k.setAttribute("data-ljuskarta", "raknar");
    if (this.w) this.w.postMessage(job);
    else { const t = performance.now(), out = tally(job); this._done({ nr: job.nr, out, calc: Math.round(performance.now() - t) }); }
  }
  _done({ nr, out, calc }) {
    if (nr !== this.nr || !this.k._scen) return;   // en nyare omräkning är på väg
    this.ms = Math.round(performance.now() - this._t0); this.calc = calc;   // ms = hela vägen, ber = själva räkningen i workern (LJN-17: < 30 ms)
    for (const id of ["indoor", "outdoor"]) {
      const r = out.find((x) => x.id === id), k = this._maps[id], M = this.mesh[id];
      if (!r || !k) { if (M) M.visible = false; continue; }
      let m = M, fresh = false;
      if (!m || m.userData.nx !== k.nx || m.userData.nz !== k.nz || m.parent !== this.k._scen) {
        if (m) this._away(m);
        fresh = id === "outdoor";
        const tex = new THREE.DataTexture(r.image, k.nx, k.nz, THREE.RGBAFormat);
        tex.colorSpace = THREE.SRGBColorSpace; tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearFilter; tex.flipY = false;
        const geo = new THREE.PlaneGeometry(1, 1, fresh ? Math.min(64, Math.ceil(k.nx / 2)) : 1, fresh ? Math.min(64, Math.ceil(k.nz / 2)) : 1), uv = geo.attributes.uv;
        for (let q = 0; q < uv.count; q++) uv.setY(q, 1 - uv.getY(q));   // rad 0 = minsta z (planet vrids −90°)
        m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
        m.rotation.x = -Math.PI / 2; m.renderOrder = 3; m.userData = { nx: k.nx, nz: k.nz }; m.name = "ljuskarta_" + id;
        this.k._scen.add(m); this.mesh[id] = m;
      } else { m.material.map.image.data = r.image; }
      m.material.map.needsUpdate = true;
      m.scale.set(k.nx * k.step, k.nz * k.step, 1);
      m.position.set(k.x0 + k.nx * k.step / 2, k.y + (id === "outdoor" ? 0.045 : 0.065), k.z0 + k.nz * k.step / 2);   // FLIMMER-POL: aldrig 0,03 = plattornas ovansida (hörn mellan rutnätets punkter blev randiga)
      if (fresh) this._height(m, k.y);
      m.visible = true;
    }
    this._tone();
    this.k.setAttribute && this.k.setAttribute("data-ljuskarta", "klar");
    if (this.k._drawNow) this.k._drawNow();   // N9 L4: Låg/Medel ritar bara vid behov; utan det syntes kartan först vid nästa rörelse
  }
  _tone() {   // ärligt i dagsljus: kartan finns kvar men svagare (LJN-4: nollas inte i dagsljus)
    const t = 0.3 + 0.7 * (this.night || 0);
    for (const m of Object.values(this.mesh)) m.material.color.setScalar(t);
  }
  // LJ-POL-2: utekartan följer markytan (var 0,5 m). Asfalt, plattor och däck ligger över marknivån och dolde annars kartan (s144 lade den på mark.niva)
  _height(m, y0) {
    const surfaces = [], r = new THREE.Raycaster(), v = new THREE.Vector3(), n = new THREE.Vector3(), P = m.geometry.attributes.position;
    m.updateMatrixWorld(true);
    this.k._scen.traverse((o) => {
      const ma = o.isMesh && o !== m && o.visible && (Array.isArray(o.material) ? o.material[0] : o.material);
      if (!ma || ma.transparent || ma.blending === THREE.AdditiveBlending) return;
      const b = new THREE.Box3().setFromObject(o);
      if (b.max.y > y0 - 0.05 && b.min.y < y0 + 0.6 && (/^mark_/.test(o.name) || b.max.y < y0 + 0.6 && b.max.y - b.min.y < 0.6)) surfaces.push(o);   // LJN-24b: en lutande uppfart (mark_*) är högre än 0,6 m totalt men är mark
    });
    r.far = 1.6;
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).setZ(0); m.localToWorld(v);
      r.set(v.setY(y0 + 1.55), n.set(0, -1, 0));
      const h = r.intersectObjects(surfaces, false).find((h) => h.face && Math.abs(n.copy(h.face.normal).transformDirection(h.object.matrixWorld).y) > 0.6);   // LJN-24b: uppfartens ytor kan vara vända nedåt (dubbelsidiga)
      P.setZ(i, h ? Math.max(0, h.point.y - y0) : 0);
    }
    P.needsUpdate = true; m.geometry.computeBoundingSphere();
  }
  _away(m) { m.removeFromParent(); m.geometry.dispose(); m.material.map.dispose(); m.material.dispose(); }
  hide() { for (const m of Object.values(this.mesh)) m.visible = false; this.keyName = ""; }
  close() { for (const m of Object.values(this.mesh)) this._away(m); this.mesh = {}; if (this.w) this.w.terminate(); }
}
