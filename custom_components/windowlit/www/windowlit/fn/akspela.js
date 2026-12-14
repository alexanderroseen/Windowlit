// Åk med roboten, delsteg B: spela upp den senaste sparade städningen på ungefär en minut (PLAN-3D "Åk med roboten" punkt 4).
// Källa: HA:s historik för robotens lägessensor (robotkarta.json "historik"; Roffe: packages/roffe_lage.yaml, ett läge var 5:e s). Bara läsning.
// Ordningen är alltid läsningarnas egen. Kartbildens spår används inte: det saknar tidsordning.
// - Omgången: från att dammsugaren börjar städa tills den är tillbaka i dockan. Stopp i dockan för mopptvätt räknas till samma omgång (sensorn "pagar" är på hela tiden).
// - Saknas läget för länge (eller går vägen genom en vägg) tonas bilden över dit nästa läge finns. Där ritas inget stråk.
// - Farten är jämn längs vägen: stillastående syns som att klockan hoppar framåt. Hörnen rundas och blicken svänger lugnt, annars snurrar bilden i varje vändning.
// - Reducerad rörelse: stillbilder, en ny var 3:e sekund.
import { THREE, kl } from "../oversikt.js";
import { hamtaHistorik } from "./tid.js";
import { golvmatt, golvmaterial } from "./akgolv.js";

const DYGN = 10, MAX_FORSOK = 8;
const GLES_MS = 9500, STILLA_M = 0.1, LANGST_M = 3;   // en utebliven läsning = lucka, om roboten har flyttat sig
const MINST_LAGEN = 12, MINST_M = 3;                  // mindre än så medan den städade är ingen städning att visa
const LANGD_S = 60, MIN_FART = 0.7, LUGN = 0.25;      // en kort städning spelas hellre kortare än i slowmotion
const BLICK_S = 2.5, SVANG = 1.2, STEG_M = 0.05, UR_VAGG_M = 0.5, KORT_S = 0.7, BILD_MS = 3000, LUCKTEXT_MS = 5000;
const klamp = (v, a, b) => Math.min(b, Math.max(a, v)), varv = (d) => Math.atan2(Math.sin(d), Math.cos(d));
const dod = (s) => s === "unavailable" || s === "unknown";

// ---------- vilka omgångar finns ----------
// V = dammsugarens rader, P = raderna för "städning pågår" (kan saknas), båda i HA:s form { s, lu }. Svarar med avslutade omgångar, nyast först: { fran, till, stadar: [[från, till]], vila: [[från, till]] } i ms. vila = i dockan eller pausad mitt i omgången
export function omgangar(V, P = []) {
  const ut = []; let o = null, fore = null;
  for (const r of V) {
    if (dod(r.s) || r.s === fore) continue;
    const t = r.lu * 1000, sist = o && o.stadar[o.stadar.length - 1]; if (sist && sist[1] == null) sist[1] = t;
    if (r.s === "cleaning" && fore != null) { if (!o) o = { fran: t, till: null, stadar: [] }; o.stadar.push([t, null]); }   // fore == null: den städade redan när historiken börjar, början saknas
    else if (o && (r.s === "docked" || r.s === "idle")) { o.till = t; ut.push(o); o = null; }
    fore = r.s;
  }
  const L = P.filter((r) => !dod(r.s)), pagar = (a, b) => { let pa = false; for (const r of L) { const t = r.lu * 1000; if (t <= a) pa = r.s === "on"; else if (t < b && r.s !== "on") return false; } return pa; };
  const alla = o ? ut.concat({ ...o, till: null }) : ut, hop = [];
  for (const x of alla) { const f = hop[hop.length - 1]; if (f && pagar(f.till, x.fran)) { f.till = x.till; f.stadar = f.stadar.concat(x.stadar); } else hop.push({ ...x }); }
  for (const x of hop) x.vila = x.stadar.slice(1).map((b, i) => [x.stadar[i][1], b[0]]);
  const s = hop[hop.length - 1], sp = L[L.length - 1]; if (s && s.till && sp && sp.s === "on" && sp.lu * 1000 < s.till) s.till = null;   // i dockan mitt i omgången
  return hop.filter((x) => x.till).reverse();
}
// sensorns rader → lästa lägen [x, z, tid] i husets meter, i tidsordning
export function lagen(rader, fran, till, tillHus) {
  const ut = [];
  for (const r of rader) {
    const t = r.lu * 1000, x = dod(r.s) || r.s === "" ? NaN : Number(r.s), y = r.a && r.a.y != null ? Number(r.a.y) : NaN;
    if (t < fran || t > till || !Number.isFinite(x) || !Number.isFinite(y)) continue;
    ut.push([...tillHus({ x, y }), t]);
  }
  return ut.sort((a, b) => a[2] - b[2]);
}
// HA sparar ingen ny rad när läget är oförändrat. Stod roboten i dockan eller pausad vet vi ändå var den var när den åkte vidare: på det sist lästa läget
export function medVila(pkt, V, vila) {
  const ut = [...pkt];
  for (const [a, b] of vila) {
    let st = null; for (const r of V) { const t = r.lu * 1000; if (t >= b) break; if (!dod(r.s)) st = [r.s, t]; }   // sista läget före nästa städpass, t.ex. dockan efter hemkörningen
    if (!st || !["docked", "paused"].includes(st[0]) || st[1] < a - 1) continue;
    const p = pkt.filter((q) => q[2] < b).pop(); if (p && Math.abs(p[2] - st[1]) < GLES_MS) ut.push([p[0], p[1], b]);
  }
  return ut.sort((x, y) => x[2] - y[2]);
}
export const arLucka = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return l > LANGST_M || (l > STILLA_M && b[2] - a[2] > GLES_MS); };

// den senaste städningen som går att spela upp. Svar: { st: "ok", pkt, fran, till, saknas (ms) } | { st: "ingen" | "karta", senast (omgången utan sparad väg) }
export async function hamtaStadning(live, id, K, rum, tillHus) {
  const nu = Date.now(), ids = [id, K.pagar].filter((x) => x && live.states[x]);
  const H = await hamtaHistorik(live, ids, nu - DYGN * 864e5, nu, false), O = omgangar(H[id] || [], H[K.pagar] || []);
  for (const o of O.slice(0, MAX_FORSOK)) {
    const r = await hamtaHistorik(live, [K.lage], o.fran, o.till + 10e3, true), alla = medVila(lagen(r[K.lage] || [], o.fran + 1, o.till + 10e3, tillHus), H[id], o.vila);
    const inne = alla.filter(([x, z]) => rum.some(({ box: b }) => b && x >= b[0] - 0.5 && x <= b[2] + 0.5 && z >= b[1] - 0.5 && z <= b[3] + 0.5));
    if (alla.length >= MINST_LAGEN && inne.length < alla.length * 0.8) return { st: "karta", senast: o.fran };
    const stad = inne.filter((p) => o.stadar.some(([a, b]) => p[2] >= a && p[2] <= b)); let m = 0, saknas = 0;
    for (let i = 1; i < stad.length; i++) if (!arLucka(stad[i - 1], stad[i])) m += Math.hypot(stad[i][0] - stad[i - 1][0], stad[i][1] - stad[i - 1][1]);
    if (stad.length < MINST_LAGEN || m < MINST_M) continue;
    for (let i = 1; i < inne.length; i++) if (arLucka(inne[i - 1], inne[i])) saknas += inne[i][2] - inne[i - 1][2];
    const forst = inne[0][2], sist = inne[inne.length - 1][2]; for (const d of [forst - o.fran, o.till - sist]) if (d > 30e3) saknas += d;   // sparandet började sent eller slutade tidigt
    return { st: "ok", pkt: inne, fran: forst, till: sist, saknas, nyast: o === O[0] };
  }
  return { st: "ingen", senast: O.length ? O[0].fran : null };
}

// ---------- vägen att åka ----------
// delar läsningarna i sammanhängande bitar [[x, z, tid], …] på rätt sida av väggarna. knuff(x, z) håller en punkt fri från väggarna (fn/ak.js)
export function vagen(pkt, knuff) {
  const ut = []; let b = null, fore = null;
  for (const q of pkt) {
    let vag = null;
    if (fore && !arLucka(fore, q)) {   // gå mot nästa läge i små steg, längs väggen om den är i vägen
      const [ax, az, at] = b[b.length - 1]; let x = ax, z = az, kvar = Math.hypot(q[0] - x, q[1] - z); const n = Math.ceil(kvar / STEG_M * 1.5) + 2; vag = [];
      for (let i = 0; i < n && kvar > 1e-3; i++) {
        const s = Math.min(STEG_M, kvar) / kvar, [nx, nz] = knuff(x + (q[0] - x) * s, z + (q[1] - z) * s), k2 = Math.hypot(q[0] - nx, q[1] - nz);
        if (k2 > kvar - 1e-3) break; x = nx; z = nz; kvar = k2; vag.push([x, z, 0]);
      }
      if (kvar > UR_VAGG_M) vag = null; else vag.forEach((v, i) => { v[2] = at + (q[2] - at) * (i + 1) / vag.length; });
    }
    if (vag) { b.push(...vag); if (!vag.length) b[b.length - 1][2] = q[2]; } else ut.push(b = [[...knuff(q[0], q[1]), q[2]]]);
    fore = q;
  }
  return ut;
}

// ---------- stråket ----------
// hela vägen målas en gång, med när varje punkt först blev städad. Uppspelningen flyttar bara gränsen: inga uppladdningar under åkturen
export class Tidsstrak {
  constructor(kort, y, bitar, langd) {
    const M = golvmatt(kort), { w, h, pxm, x0, z0 } = M, tack = new Float32Array(w * h), tid = new Float32Array(w * h), R = 0.155, R2 = R + 0.04;
    for (const B of bitar) for (let n = B.length > 1 ? 1 : 0; n < B.length; n++) {
      const a = B[Math.max(0, n - 1)], b = B[n], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz;
      const i0 = Math.max(0, Math.floor((Math.min(a[0], b[0]) - R2 - x0) * pxm)), i1 = Math.min(w - 1, Math.ceil((Math.max(a[0], b[0]) + R2 - x0) * pxm)), j0 = Math.max(0, Math.floor((Math.min(a[1], b[1]) - R2 - z0) * pxm)), j1 = Math.min(h - 1, Math.ceil((Math.max(a[1], b[1]) + R2 - z0) * pxm));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const px = x0 + (i + 0.5) / pxm - a[0], pz = z0 + (j + 0.5) / pxm - a[1], t = l2 ? klamp((px * dx + pz * dz) / l2, 0, 1) : 0, d = Math.hypot(px - dx * t, pz - dz * t); if (d > R2) continue;
        const u = klamp((R - d) / 0.045, 0, 1), c = u * u * (3 - 2 * u), k = j * w + i;
        if (!tid[k] || (tack[k] < 0.5 && c > tack[k])) tid[k] = Math.max(1e-4, (a[3] + (b[3] - a[3]) * t) / langd);
        if (c > tack[k]) tack[k] = c;
      }
    }
    const data = new Uint16Array(w * h * 2), hf = THREE.DataUtils.toHalfFloat; for (let k = 0; k < w * h; k++) if (tid[k]) { data[k * 2] = hf(tack[k]); data[k * 2 + 1] = hf(tid[k]); }
    this.tex = new THREE.DataTexture(data, w, h, THREE.RGFormat, THREE.HalfFloatType); this.tex.minFilter = this.tex.magFilter = THREE.LinearFilter; this.tex.needsUpdate = true;
    const W = w / pxm, D = h / pxm, g = new THREE.PlaneGeometry(W, D); g.rotateX(-Math.PI / 2);
    this.mesh = new THREE.Mesh(g, golvmaterial(kort, { karta: { value: this.tex }, nu: { value: 0 }, skarp: { value: langd / 0.08 } },
      `uniform sampler2D karta; uniform float nu; uniform float skarp; uniform float styrka; varying vec2 u; varying vec2 w;
        void main() { vec2 k = texture2D(karta, vec2(u.x, 1.0 - u.y)).rg; float a = k.r * clamp((nu - k.g) * skarp, 0.0, 1.0); if (a < 0.01) discard; gl_FragColor = vec4(vec3(a * styrka), 1.0); }`));
    this.mesh.position.set(x0 + W / 2, y, z0 + D / 2); this.mesh.renderOrder = 4; this.mesh.name = "ak_golv"; this.nu = this.mesh.material.uniforms.nu;
  }
  visa(andel) { if (this.nu.value === andel) return false; this.nu.value = andel; return true; }
  bort() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.tex.dispose(); }
}

// ---------- uppspelningen: en källa till Ak i stället för robotens läge nu ----------
export class Uppspelning {
  // d = svaret från hamtaStadning, dag = "i dag"
  constructor(d, dag) { this.d = d; this.nar = `${dag} ${kl(new Date(d.fran))}–${kl(new Date(d.till))}`; }
  // ak har väggarna klara. Svarar med första platsen { x, z, vinkel }, eller null om inget går att åka
  start(ak, knuff) {
    this.ak = ak; this.knuff = knuff; this.bitar = vagen(this.d.pkt, knuff); let m = 0;
    for (const b of this.bitar) b.forEach((p, i) => { if (i) m += Math.hypot(p[0] - b[i - 1][0], p[1] - b[i - 1][1]); p[3] = m; });   // meter från början
    this.langd = m; if (!(m > 0)) return null;
    this.fart = Math.max(MIN_FART, m / LANGD_S); this.lugn = false; this.paus = this.klar = false; this.v = 0; this.lucka = null;
    this.nr = this.nasta(-1); if (this.nr < 0) this.nr = this.bitar.reduce((a, b, i, B) => (this.matt(b) > this.matt(B[a]) ? i : a), 0);
    this.s = this.bitar[this.nr][0][3]; const p = this.plats(this.s); return { ...p, vinkel: this.riktning(p) };
  }
  matt(b) { return b[b.length - 1][3] - b[0][3]; }
  takt() { return this.fart * (this.lugn ? LUGN : 1); }
  nasta(i) { for (i++; i < this.bitar.length; i++) if (this.matt(this.bitar[i]) >= KORT_S * this.fart) return i; return -1; }   // korta bitar mellan två luckor syns bara som stråk: annars blinkar bilden
  // punkt på den aktuella biten, s meter från början
  vid(s) {
    const b = this.bitar[this.nr]; let a = 0, c = b.length - 1; if (!c || s <= b[0][3]) return b[0]; if (s >= b[c][3]) return b[c];
    while (c - a > 1) { const m = (a + c) >> 1; if (b[m][3] <= s) a = m; else c = m; }
    const p = b[a], q = b[c], t = (s - p[3]) / (q[3] - p[3] || 1); return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t];
  }
  medel(s0, s1) { let x = 0, z = 0; for (let i = 0; i <= 8; i++) { const q = this.vid(s0 + (s1 - s0) * i / 8); x += q[0]; z += q[1]; } return [x / 9, z / 9]; }
  plats(s) {
    const b = this.bitar[this.nr], h = Math.max(0, Math.min(klamp(this.takt() * 0.12, 0.1, 0.3), s - b[0][3], b[b.length - 1][3] - s)), [x, z] = this.knuff(...this.medel(s - h, s + h)); return { x, z };
  }
  // dit vägen leder, räknat på några sekunder före och efter. Kör den fram och tillbaka under tiden behålls riktningen: bilden ska inte snurra i varje vändning
  riktning(p, fore = null) {
    const b = this.bitar[this.nr], w = Math.max(0.4, this.takt() * BLICK_S), s0 = Math.max(b[0][3], this.s - w), s1 = Math.min(b[b.length - 1][3], this.s + w), [ax, az] = this.medel(s0, this.s), [x, z] = this.medel(this.s, s1), l = Math.hypot(x - ax, z - az);
    return l > (fore == null ? 0.01 : 0.4 * (s1 - s0) / 2) ? Math.atan2(z - az, x - ax) : fore || 0;
  }
  hopp(nr, s) { const p = this.ak.p; this.nr = nr; this.s = s; Object.assign(p, this.plats(s), { vv: 0, fx: 0, fz: 0 }); p.v = this.riktning(p, p.v); this.ak.genast = true; this.ak.text(); }
  tillNasta() {
    const n = this.nasta(this.nr), b = this.bitar[this.nr];
    if (n < 0) { this.klar = true; this.v = 0; this.s = this.langd; this.ak.text(); return; }
    this.lucka = { fran: b[b.length - 1][2], till: this.bitar[n][0][2], t: Date.now() }; this.v = 0; this.ak.tona(() => this.hopp(n, this.bitar[n][0][3]));
  }
  // varje bild. Svarar om något rör sig
  folj(dt) {
    const ak = this.ak, p = ak.p; if (ak.tonT) return true; if (ak.fas !== "ak") return false;
    if (ak.k._utanRorelse()) { this.stillbild(); return false; }
    if (this.klar) { p.vv = p.fx = p.fz = 0; return false; }
    const mal = this.paus ? 0 : this.takt(); this.v += (mal - this.v) * (1 - Math.exp(-dt / 0.3)); if (this.paus && this.v < 0.02) { this.v = p.vv = p.fx = p.fz = 0; return false; }
    const b = this.bitar[this.nr], slut = b[b.length - 1][3]; this.s = Math.min(slut, this.s + this.v * dt);
    const n = this.plats(this.s); if (dt) { const g = 1 - Math.exp(-dt / 0.25); p.fx += ((n.x - p.x) / dt - p.fx) * g; p.fz += ((n.z - p.z) / dt - p.fz) * g; } p.x = n.x; p.z = n.z;
    const d = varv(this.riktning(p, p.v) - p.v); p.vv = klamp(p.vv + (8 * d - 5.7 * p.vv) * dt, -SVANG, SVANG); p.v = varv(p.v + p.vv * dt);
    if (this.s >= slut) this.tillNasta(); else ak.text();
    return true;
  }
  // reducerad rörelse: nästa stillbild. Klockan går bara medan kortet syns
  stillbild() {
    if (this.bildT || this.paus || this.klar) return;
    this.bildT = setTimeout(() => {
      this.bildT = 0; const ak = this.ak; if (ak.insp !== this || ak.fas !== "ak" || this.paus || this.klar) return; if (ak.k._synlig === false) return this.stillbild();
      let nr = this.nr, s = this.s + this.takt() * BILD_MS / 1000; const b = this.bitar[nr];
      if (s > b[b.length - 1][3]) { if (this.s < b[b.length - 1][3] - 0.3) s = b[b.length - 1][3]; else return this.tillNasta(); }
      ak.tona(() => this.hopp(nr, s));
    }, BILD_MS);
  }
  andel() { return this.s / this.langd; }
  tid() { return this.klar ? this.d.till : this.vid(this.s)[2]; }
  vaxla() {   // Paus / Spela / Spela igen
    if (this.klar) { const n = Math.max(0, this.nasta(-1)); this.klar = this.paus = false; this.lucka = null; this.ak.tona(() => this.hopp(n, this.bitar[n][0][3])); } else this.paus = !this.paus;
    clearTimeout(this.bildT); this.bildT = 0; this.ak.text(); this.ak.k._ritaNu();
  }
  knapp() { return this.klar ? "Spela igen" : this.paus ? "Spela" : "Paus"; }
  lage() {
    if (this.klar) return "slut"; if (this.paus) return "pausad"; const l = this.lucka;
    if (!l || Date.now() - l.t > LUCKTEXT_MS) return ""; const a = kl(new Date(l.fran)), b = kl(new Date(l.till)); return l.till - l.fran > GLES_MS ? `läget saknas ${a === b ? `en stund ${a}` : `${a}–${b}`}` : "vägen mellan två lägen är okänd";
  }
  bort() { clearTimeout(this.bildT); this.bildT = 0; }
}
