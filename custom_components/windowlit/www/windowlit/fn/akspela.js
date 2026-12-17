// Åk med roboten, delsteg B: spela upp den senaste sparade städningen på ungefär en minut (PLAN-3D "Åk med roboten" punkt 4).
// Källa: HA:s historik för robotens lägessensor (robotkarta.json "historik"; Robot: packages/roffe_lage.yaml, ett läge var 5:e s). Bara läsning.
// Ordningen är alltid läsningarnas egen. Kartbildens spår används inte: det saknar tidsordning.
// - Omgången: från att dammsugaren börjar städa tills den är tillbaka i dockan. Stopp i dockan för mopptvätt räknas till samma omgång (sensorn "pagar" är på hela tiden).
// - Saknas läget för länge (eller går vägen genom en vägg) tonas bilden över dit nästa läge finns. Där ritas inget stråk.
// - Farten är jämn längs vägen: stillastående syns som att klockan hoppar framåt. Hörnen rundas och blicken svänger lugnt, annars snurrar bilden i varje vändning.
// - Reducerad rörelse: stillbilder, en ny var 3:e sekund.
import { THREE, kl } from "../oversikt.js";
import { retrieveHistoryLog } from "./tid.js";
import { floorMeasure, floorMaterial } from "./akgolv.js";

const FULL_DAY = 10, MAX_ATTEMPT = 8;
const SPARSE_MS = 9500, MOTIONLESS_M = 0.1, LONGEST_M = 3;   // en utebliven läsning = lucka, om roboten har flyttat sig
const LEAST_MODES = 12, LEAST_M = 3;                  // mindre än så medan den städade är ingen städning att visa
const LENGTH_S = 60, MIN_SPEED = 0.7, CALM = 0.25;      // en kort städning spelas hellre kortare än i slowmotion
const GAZE_S = 2.5, SWING = 1.2, STEP_M = 0.05, OUT_OF_WALL_M = 0.5, CARD_S = 0.7, IMAGE_MS = 3000, HATCH_TEXT_MS = 5000;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lap = (d) => Math.atan2(Math.sin(d), Math.cos(d));
const dead = (s) => s === "unavailable" || s === "unknown";

// ---------- vilka omgångar finns ----------
// V = dammsugarens rader, P = raderna för "städning pågår" (kan saknas), båda i HA:s form { s, lu }. Svarar med avslutade omgångar, nyast först: { fran, till, stadar: [[från, till]], vila: [[från, till]] } i ms. vila = i dockan eller pausad mitt i omgången
export function rounds(V, P = []) {
  const out = []; let o = null, before = null;
  for (const r of V) {
    if (dead(r.s) || r.s === before) continue;
    const t = r.lu * 1000, last = o && o.cleaning[o.cleaning.length - 1]; if (last && last[1] == null) last[1] = t;
    if (r.s === "cleaning" && before != null) { if (!o) o = { from: t, to: null, cleaning: [] }; o.cleaning.push([t, null]); }   // fore == null: den städade redan när historiken börjar, början saknas
    else if (o && (r.s === "docked" || r.s === "idle")) { o.to = t; out.push(o); o = null; }
    before = r.s;
  }
  const L = P.filter((r) => !dead(r.s)), ongoing = (a, b) => { let turnedOn = false; for (const r of L) { const t = r.lu * 1000; if (t <= a) turnedOn = r.s === "on"; else if (t < b && r.s !== "on") return false; } return turnedOn; };
  const alla = o ? out.concat({ ...o, to: null }) : out, hop = [];
  for (const x of alla) { const f = hop[hop.length - 1]; if (f && ongoing(f.to, x.from)) { f.to = x.to; f.cleaning = f.cleaning.concat(x.cleaning); } else hop.push({ ...x }); }
  for (const x of hop) x.idle = x.cleaning.slice(1).map((b, i) => [x.cleaning[i][1], b[0]]);
  const s = hop[hop.length - 1], sp = L[L.length - 1]; if (s && s.to && sp && sp.s === "on" && sp.lu * 1000 < s.to) s.to = null;   // i dockan mitt i omgången
  return hop.filter((x) => x.to).reverse();
}
// sensorns rader → lästa lägen [x, z, tid] i husets meter, i tidsordning
export function modes(rows, from, to, toHouse) {
  const out = [];
  for (const r of rows) {
    const t = r.lu * 1000, x = dead(r.s) || r.s === "" ? NaN : Number(r.s), y = r.a && r.a.y != null ? Number(r.a.y) : NaN;
    if (t < from || t > to || !Number.isFinite(x) || !Number.isFinite(y)) continue;
    out.push([...toHouse({ x, y }), t]);
  }
  return out.sort((a, b) => a[2] - b[2]);
}
// HA sparar ingen ny rad när läget är oförändrat. Stod roboten i dockan eller pausad vet vi ändå var den var när den åkte vidare: på det sist lästa läget
export function withIdle(pkt, V, idle) {
  const out = [...pkt];
  for (const [a, b] of idle) {
    let st = null; for (const r of V) { const t = r.lu * 1000; if (t >= b) break; if (!dead(r.s)) st = [r.s, t]; }   // sista läget före nästa städpass, t.ex. dockan efter hemkörningen
    if (!st || !["docked", "paused"].includes(st[0]) || st[1] < a - 1) continue;
    const p = pkt.filter((q) => q[2] < b).pop(); if (p && Math.abs(p[2] - st[1]) < SPARSE_MS) out.push([p[0], p[1], b]);
  }
  return out.sort((x, y) => x[2] - y[2]);
}
export const isHatch = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return l > LONGEST_M || (l > MOTIONLESS_M && b[2] - a[2] > SPARSE_MS); };

// den senaste städningen som går att spela upp. Svar: { st: "ok", pkt, fran, till, saknas (ms) } | { st: "ingen" | "karta", senast (omgången utan sparad väg) }
export async function retrieveCleaning(live, id, K, room, toHouse) {
  const now = Date.now(), ids = [id, K.ongoing].filter((x) => x && live.states[x]);
  const H = await retrieveHistoryLog(live, ids, now - FULL_DAY * 864e5, now, false), O = rounds(H[id] || [], H[K.ongoing] || []);
  for (const o of O.slice(0, MAX_ATTEMPT)) {
    const r = await retrieveHistoryLog(live, [K.modeKey], o.from, o.to + 10e3, true), alla = withIdle(modes(r[K.modeKey] || [], o.from + 1, o.to + 10e3, toHouse), H[id], o.idle);
    const indoor = alla.filter(([x, z]) => room.some(({ box: b }) => b && x >= b[0] - 0.5 && x <= b[2] + 0.5 && z >= b[1] - 0.5 && z <= b[3] + 0.5));
    if (alla.length >= LEAST_MODES && indoor.length < alla.length * 0.8) return { st: "mapData", latest: o.from };
    const tidy = indoor.filter((p) => o.cleaning.some(([a, b]) => p[2] >= a && p[2] <= b)); let m = 0, missing = 0;
    for (let i = 1; i < tidy.length; i++) if (!isHatch(tidy[i - 1], tidy[i])) m += Math.hypot(tidy[i][0] - tidy[i - 1][0], tidy[i][1] - tidy[i - 1][1]);
    if (tidy.length < LEAST_MODES || m < LEAST_M) continue;
    for (let i = 1; i < indoor.length; i++) if (isHatch(indoor[i - 1], indoor[i])) missing += indoor[i][2] - indoor[i - 1][2];
    const first = indoor[0][2], last = indoor[indoor.length - 1][2]; for (const d of [first - o.from, o.to - last]) if (d > 30e3) missing += d;   // sparandet började sent eller slutade tidigt
    return { st: "ok", pkt: indoor, from: first, to: last, missing, newest: o === O[0] };
  }
  return { st: "none", latest: O.length ? O[0].from : null };
}

// ---------- vägen att åka ----------
// delar läsningarna i sammanhängande bitar [[x, z, tid], …] på rätt sida av väggarna. knuff(x, z) håller en punkt fri från väggarna (fn/ak.js)
export function theRoad(pkt, nudge) {
  const out = []; let b = null, before = null;
  for (const q of pkt) {
    let road = null;
    if (before && !isHatch(before, q)) {   // gå mot nästa läge i små steg, längs väggen om den är i vägen
      const [ax, az, at] = b[b.length - 1]; let x = ax, z = az, remaining = Math.hypot(q[0] - x, q[1] - z); const n = Math.ceil(remaining / STEP_M * 1.5) + 2; road = [];
      for (let i = 0; i < n && remaining > 1e-3; i++) {
        const s = Math.min(STEP_M, remaining) / remaining, [nx, nz] = nudge(x + (q[0] - x) * s, z + (q[1] - z) * s), k2 = Math.hypot(q[0] - nx, q[1] - nz);
        if (k2 > remaining - 1e-3) break; x = nx; z = nz; remaining = k2; road.push([x, z, 0]);
      }
      if (remaining > OUT_OF_WALL_M) road = null; else road.forEach((v, i) => { v[2] = at + (q[2] - at) * (i + 1) / road.length; });
    }
    if (road) { b.push(...road); if (!road.length) b[b.length - 1][2] = q[2]; } else out.push(b = [[...nudge(q[0], q[1]), q[2]]]);
    before = q;
  }
  return out;
}

// ---------- stråket ----------
// hela vägen målas en gång, med när varje punkt först blev städad. Uppspelningen flyttar bara gränsen: inga uppladdningar under åkturen
export class TimeSpan {
  constructor(card, y, pieces, lengthM) {
    const M = floorMeasure(card), { w, h, pxm, x0, z0 } = M, cover = new Float32Array(w * h), time = new Float32Array(w * h), R = 0.155, R2 = R + 0.04;
    for (const B of pieces) for (let n = B.length > 1 ? 1 : 0; n < B.length; n++) {
      const a = B[Math.max(0, n - 1)], b = B[n], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz;
      const i0 = Math.max(0, Math.floor((Math.min(a[0], b[0]) - R2 - x0) * pxm)), i1 = Math.min(w - 1, Math.ceil((Math.max(a[0], b[0]) + R2 - x0) * pxm)), j0 = Math.max(0, Math.floor((Math.min(a[1], b[1]) - R2 - z0) * pxm)), j1 = Math.min(h - 1, Math.ceil((Math.max(a[1], b[1]) + R2 - z0) * pxm));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const px = x0 + (i + 0.5) / pxm - a[0], pz = z0 + (j + 0.5) / pxm - a[1], t = l2 ? clamp((px * dx + pz * dz) / l2, 0, 1) : 0, d = Math.hypot(px - dx * t, pz - dz * t); if (d > R2) continue;
        const u = clamp((R - d) / 0.045, 0, 1), c = u * u * (3 - 2 * u), k = j * w + i;
        if (!time[k] || (cover[k] < 0.5 && c > cover[k])) time[k] = Math.max(1e-4, (a[3] + (b[3] - a[3]) * t) / lengthM);
        if (c > cover[k]) cover[k] = c;
      }
    }
    const data = new Uint16Array(w * h * 2), hf = THREE.DataUtils.toHalfFloat; for (let k = 0; k < w * h; k++) if (time[k]) { data[k * 2] = hf(cover[k]); data[k * 2 + 1] = hf(time[k]); }
    this.tex = new THREE.DataTexture(data, w, h, THREE.RGFormat, THREE.HalfFloatType); this.tex.minFilter = this.tex.magFilter = THREE.LinearFilter; this.tex.needsUpdate = true;
    const W = w / pxm, D = h / pxm, g = new THREE.PlaneGeometry(W, D); g.rotateX(-Math.PI / 2);
    this.mesh = new THREE.Mesh(g, floorMaterial(card, { mapData: { value: this.tex }, now: { value: 0 }, sharp: { value: lengthM / 0.08 } },
      `uniform sampler2D karta; uniform float nu; uniform float skarp; uniform float styrka; varying vec2 u; varying vec2 w;
        void main() { vec2 k = texture2D(karta, vec2(u.x, 1.0 - u.y)).rg; float a = k.r * clamp((nu - k.g) * skarp, 0.0, 1.0); if (a < 0.01) discard; gl_FragColor = vec4(vec3(a * styrka), 1.0); }`));
    this.mesh.position.set(x0 + W / 2, y, z0 + D / 2); this.mesh.renderOrder = 4; this.mesh.name = "ak_golv"; this.now = this.mesh.material.uniforms.now;
  }
  show(share) { if (this.now.value === share) return false; this.now.value = share; return true; }
  away() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.tex.dispose(); }
}

// ---------- uppspelningen: en källa till Ak i stället för robotens läge nu ----------
export class Playback {
  // d = svaret från hamtaStadning, dag = "i dag"
  constructor(d, day) { this.d = d; this.when = `${day} ${kl(new Date(d.from))}–${kl(new Date(d.to))}`; }
  // ak har väggarna klara. Svarar med första platsen { x, z, vinkel }, eller null om inget går att åka
  start(ak, nudge) {
    this.ak = ak; this.nudge = nudge; this.pieces = theRoad(this.d.pkt, nudge); let m = 0;
    for (const b of this.pieces) b.forEach((p, i) => { if (i) m += Math.hypot(p[0] - b[i - 1][0], p[1] - b[i - 1][1]); p[3] = m; });   // meter från början
    this.lengthM = m; if (!(m > 0)) return null;
    this.speed = Math.max(MIN_SPEED, m / LENGTH_S); this.calm = false; this.pause = this.done = false; this.v = 0; this.hatch = null;
    this.nr = this.next(-1); if (this.nr < 0) this.nr = this.pieces.reduce((a, b, i, B) => (this.measure(b) > this.measure(B[a]) ? i : a), 0);
    this.s = this.pieces[this.nr][0][3]; const p = this.place(this.s); return { ...p, angle: this.direction(p) };
  }
  measure(b) { return b[b.length - 1][3] - b[0][3]; }
  pace() { return this.speed * (this.calm ? CALM : 1); }
  next(i) { for (i++; i < this.pieces.length; i++) if (this.measure(this.pieces[i]) >= CARD_S * this.speed) return i; return -1; }   // korta bitar mellan två luckor syns bara som stråk: annars blinkar bilden
  // punkt på den aktuella biten, s meter från början
  atPos(s) {
    const b = this.pieces[this.nr]; let a = 0, c = b.length - 1; if (!c || s <= b[0][3]) return b[0]; if (s >= b[c][3]) return b[c];
    while (c - a > 1) { const m = (a + c) >> 1; if (b[m][3] <= s) a = m; else c = m; }
    const p = b[a], q = b[c], t = (s - p[3]) / (q[3] - p[3] || 1); return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t];
  }
  average(s0, s1) { let x = 0, z = 0; for (let i = 0; i <= 8; i++) { const q = this.atPos(s0 + (s1 - s0) * i / 8); x += q[0]; z += q[1]; } return [x / 9, z / 9]; }
  place(s) {
    const b = this.pieces[this.nr], h = Math.max(0, Math.min(clamp(this.pace() * 0.12, 0.1, 0.3), s - b[0][3], b[b.length - 1][3] - s)), [x, z] = this.nudge(...this.average(s - h, s + h)); return { x, z };
  }
  // dit vägen leder, räknat på några sekunder före och efter. Kör den fram och tillbaka under tiden behålls riktningen: bilden ska inte snurra i varje vändning
  direction(p, before = null) {
    const b = this.pieces[this.nr], w = Math.max(0.4, this.pace() * GAZE_S), s0 = Math.max(b[0][3], this.s - w), s1 = Math.min(b[b.length - 1][3], this.s + w), [ax, az] = this.average(s0, this.s), [x, z] = this.average(this.s, s1), l = Math.hypot(x - ax, z - az);
    return l > (before == null ? 0.01 : 0.4 * (s1 - s0) / 2) ? Math.atan2(z - az, x - ax) : before || 0;
  }
  jump(nr, s) { const p = this.ak.p; this.nr = nr; this.s = s; Object.assign(p, this.place(s), { vv: 0, fx: 0, fz: 0 }); p.v = this.direction(p, p.v); this.ak.immediately = true; this.ak.text(); }
  toNext() {
    const n = this.next(this.nr), b = this.pieces[this.nr];
    if (n < 0) { this.done = true; this.v = 0; this.s = this.lengthM; this.ak.text(); return; }
    this.hatch = { from: b[b.length - 1][2], to: this.pieces[n][0][2], t: Date.now() }; this.v = 0; this.ak.fade(() => this.jump(n, this.pieces[n][0][3]));
  }
  // varje bild. Svarar om något rör sig
  follow(dt) {
    const ak = this.ak, p = ak.p; if (ak.toneT) return true; if (ak.phase !== "ak") return false;
    if (ak.k._withoutMotion()) { this.stillImage(); return false; }
    if (this.done) { p.vv = p.fx = p.fz = 0; return false; }
    const goal = this.pause ? 0 : this.pace(); this.v += (goal - this.v) * (1 - Math.exp(-dt / 0.3)); if (this.pause && this.v < 0.02) { this.v = p.vv = p.fx = p.fz = 0; return false; }
    const b = this.pieces[this.nr], end = b[b.length - 1][3]; this.s = Math.min(end, this.s + this.v * dt);
    const n = this.place(this.s); if (dt) { const g = 1 - Math.exp(-dt / 0.25); p.fx += ((n.x - p.x) / dt - p.fx) * g; p.fz += ((n.z - p.z) / dt - p.fz) * g; } p.x = n.x; p.z = n.z;
    const d = lap(this.direction(p, p.v) - p.v); p.vv = clamp(p.vv + (8 * d - 5.7 * p.vv) * dt, -SWING, SWING); p.v = lap(p.v + p.vv * dt);
    if (this.s >= end) this.toNext(); else ak.text();
    return true;
  }
  // reducerad rörelse: nästa stillbild. Klockan går bara medan kortet syns
  stillImage() {
    if (this.imageT || this.pause || this.done) return;
    this.imageT = setTimeout(() => {
      this.imageT = 0; const ak = this.ak; if (ak.insp !== this || ak.phase !== "ak" || this.pause || this.done) return; if (ak.k._visible === false) return this.stillImage();
      let nr = this.nr, s = this.s + this.pace() * IMAGE_MS / 1000; const b = this.pieces[nr];
      if (s > b[b.length - 1][3]) { if (this.s < b[b.length - 1][3] - 0.3) s = b[b.length - 1][3]; else return this.toNext(); }
      ak.fade(() => this.jump(nr, s));
    }, IMAGE_MS);
  }
  share() { return this.s / this.lengthM; }
  time() { return this.done ? this.d.to : this.atPos(this.s)[2]; }
  toggle() {   // Paus / Spela / Spela igen
    if (this.done) { const n = Math.max(0, this.next(-1)); this.done = this.pause = false; this.hatch = null; this.ak.fade(() => this.jump(n, this.pieces[n][0][3])); } else this.pause = !this.pause;
    clearTimeout(this.imageT); this.imageT = 0; this.ak.text(); this.ak.k._drawNow();
  }
  button() { return this.done ? "Spela igen" : this.pause ? "Spela" : "Paus"; }
  modeKey() {
    if (this.done) return "end"; if (this.pause) return "pausad"; const l = this.hatch;
    if (!l || Date.now() - l.t > HATCH_TEXT_MS) return ""; const a = kl(new Date(l.from)), b = kl(new Date(l.to)); return l.to - l.from > SPARSE_MS ? `läget saknas ${a === b ? `en stund ${a}` : `${a}–${b}`}` : "vägen mellan två lägen är okänd";
  }
  away() { clearTimeout(this.imageT); this.imageT = 0; }
}
