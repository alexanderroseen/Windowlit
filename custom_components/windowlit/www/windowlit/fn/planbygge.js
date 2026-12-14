// Husritaren (GENOMGANG #6, delsteg 6a): planritningen i HA och generatorn som gör om den till hus.json-formatet i webbläsaren.
// Ingenting körs på CT 102 – ett ritat hus byggs i kortet. originalhusets hus byggs som förut i Python; för det sparar
// ritningen bara ändrad områdeskoppling (omraden), och rummens namn ligger i den gemensamma namnkällan sg_namn.
//
// Lagring: frontend system data "sg_planritning" (i HUS_NYCKLAR → följer med tvillingfilen). Meter, x öster, z söder.
//   { v: 1, namn, anvand: bool,          // anvand = det ritade huset visas i 3D i stället för hus.json (alla skärmar)
//     norr: grader,                      // norr medurs från "uppåt" på ritningen (0 = uppåt är norr)
//     tak: "platt" | "inget", takhojd: m,
//     vaggar: [{ id, a: [x, z], b: [x, z], t: m }],
//     rum: [{ id, namn, area_id, p: [[x, z], …] }],
//     oppningar: [{ id, vagg, typ: "dorr"|"fonster", pos, bredd, hojd, brost, hang: "sida"|"topp", ut: 1|-1, ent }],
//       pos = meter från väggens början (a) till öppningens mitt; brost = bröstningshöjd (dörr 0); ut = sidan bladet öppnas åt
//       (1 = höger om väggen sett uppifrån från a mot b, -1 = vänster); ent = magnetsensor i HA (valfri) – då öppnas bladet i 3D när den är på
//     omraden: { area_id: rum_id },      // bara för hus.json-modellen: ändrad koppling HA-område → rum (ersätter modellens)
//     byggnad: { typ: "villa"|"lagenhet", tr } }   // LG-1 (PLAN-LAGENHET): saknas → villa, tr 0 (trappor upp, lägsta planet)
//   vaggar[].sida: "ute"|"granne"|"inne" (saknas = auto, som förut); rum[].typ: "balkong" (saknas = vanligt rum)
// Namn för hus.json-rummen (sg_namn): "rum:<rumsgrupp>" (det som syns i knapparna) och "rumdel:<rum>" (delarna i en grupp).

export const PLAN_NYCKEL = "sg_planritning";
export const UL_MEDIA_RE = /^media-source:\/\/media_source\/local\/sgytor\/underlag_[A-Za-z0-9_-]{1,60}\.jpg$/;
export const GRANS = { vaningar: 4, vaggar: 400, rum: 100, horn: 64, koord: 200, namn: 60, oppningar: 300 };
export const OPP_STD = { dorr: { bredd: 0.9, hojd: 2.1, brost: 0, hang: "sida" }, fonster: { bredd: 1.2, hojd: 1.2, brost: 0.9, hang: "topp" } };
const KANT = 0.05;   // minsta avstånd (m) mellan en öppning och väggens ände eller en annan öppning
const MITT = [10.4, -0.6];   // kortets fasta husmitt (MITT i sg-hus-3d.js): kameran, solen och vyerna utgår från den

const tal = (v, min, max, std) => { const n = Number(v); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : std; };
const pkt = (p) => Array.isArray(p) && p.length === 2 && p.every((x) => Number.isFinite(Number(x))) && p.every((x) => Math.abs(Number(x)) <= GRANS.koord)
  ? [Math.round(Number(p[0]) * 100) / 100, Math.round(Number(p[1]) * 100) / 100] : null;
const ident = (v) => (typeof v === "string" && /^[\w-]{1,40}$/.test(v) ? v : null);
const entId = (v) => (typeof v === "string" && /^[a-z_]+\.[\w]{1,80}$/.test(v) ? v : null);
const text = (v) => String(v == null ? "" : v).replace(/[\u0000-\u001f]/g, "").trim().slice(0, GRANS.namn);

export function tomPlan() {
  return { v: 1, namn: "", anvand: false, norr: 0, tak: "platt", taklutning: 27, nock: "auto", takhojd: 2.4, vaningar: 1, vaggar: [], rum: [], oppningar: [], underlag: [], omraden: null, byggnad: { typ: "villa", tr: 0 } };
}
export const SIDOR = ["auto", "ute", "granne", "inne"];
export const arLagenhet = (p) => !!(p && p.byggnad && p.byggnad.typ === "lagenhet");

// läser vad som helst ur lagringen och ger en giltig plan (okända fält och trasiga poster tas bort)
export function normPlan(v) {
  const p = tomPlan();
  if (!v || typeof v !== "object") return p;
  p.namn = text(v.namn);
  p.anvand = v.anvand === true;
  p.norr = ((tal(v.norr, -720, 720, 0) % 360) + 360) % 360;
  p.tak = v.tak === "inget" || v.tak === "sadel" ? v.tak : "platt";
  p.taklutning = Math.round(tal(v.taklutning, 10, 50, 27));
  p.nock = v.nock === "x" || v.nock === "z" ? v.nock : "auto";
  p.takhojd = tal(v.takhojd, 2, 5, 2.4);
  p.vaningar = Math.round(tal(v.vaningar, 1, GRANS.vaningar, 1));
  const bg = v.byggnad && typeof v.byggnad === "object" ? v.byggnad : {};
  p.byggnad = { typ: bg.typ === "lagenhet" ? "lagenhet" : "villa", tr: Math.round(tal(bg.tr, 0, 60, 0)) };
  const van = (x) => Math.round(tal(x, 0, p.vaningar - 1, 0));   // våning 0 = botten
  const sett = new Set();
  const nyttId = (id, pre) => { let x = ident(id); if (!x || sett.has(x)) { let i = sett.size + 1; while (sett.has(pre + i)) i++; x = pre + i; } sett.add(x); return x; };
  for (const w of Array.isArray(v.vaggar) ? v.vaggar.slice(0, GRANS.vaggar) : []) {
    const a = w && pkt(w.a), b = w && pkt(w.b);
    if (!a || !b || Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.05) continue;
    const nw = { id: nyttId(w.id, "v"), a, b, t: tal(w.t, 0.05, 1, 0.15), van: van(w.van) };
    if (SIDOR.includes(w.sida) && w.sida !== "auto") nw.sida = w.sida;   // auto skrivs inte: en gammal ritning ser likadan ut
    p.vaggar.push(nw);
  }
  for (const r of Array.isArray(v.rum) ? v.rum.slice(0, GRANS.rum) : []) {
    const pp = (r && Array.isArray(r.p) ? r.p.slice(0, GRANS.horn) : []).map(pkt).filter(Boolean);
    if (pp.length < 3 || Math.abs(yta(pp)) < 0.25) continue;
    const nr = { id: nyttId(r.id, "r"), namn: text(r.namn), area_id: ident(r.area_id), p: pp, van: van(r.van) };
    if (r.typ === "balkong") nr.typ = "balkong";
    p.rum.push(nr);
  }
  const vAv = Object.fromEntries(p.vaggar.map((w) => [w.id, w]));
  for (const o of Array.isArray(v.oppningar) ? v.oppningar.slice(0, GRANS.oppningar) : []) {
    const w = o && vAv[o.vagg]; if (!w) continue;   // väggen borttagen → öppningen följer med
    const typ = o.typ === "fonster" ? "fonster" : "dorr", s = OPP_STD[typ];
    const L = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]), bredd = tal(o.bredd, 0.3, Math.max(0.3, Math.min(6, L - 2 * KANT)), s.bredd);
    if (bredd > L - 2 * KANT) continue;   // väggen är för kort för en öppning
    const hojd = tal(o.hojd, 0.3, p.takhojd - 0.05, Math.min(s.hojd, p.takhojd - 0.05));
    const brost = typ === "dorr" ? 0 : tal(o.brost, 0, p.takhojd - 0.05 - hojd, Math.min(s.brost, p.takhojd - 0.05 - hojd));
    const r2 = (x) => Math.round(x * 100) / 100;
    p.oppningar.push({ id: nyttId(o.id, "o"), vagg: w.id, typ, pos: r2(tal(o.pos, bredd / 2 + KANT, L - bredd / 2 - KANT, L / 2)), bredd: r2(bredd), hojd: r2(hojd), brost: r2(brost),
      hang: o.hang === "topp" || o.hang === "sida" ? o.hang : s.hang, ut: Number(o.ut) === -1 ? -1 : 1, ent: entId(o.ent) });
  }
  // underlag (GENOMGANG #23): en bild per våning att rita av; bilden ligger i HA:s mediamapp, här bara läge och skala
  for (const u of Array.isArray(v.underlag) ? v.underlag.slice(0, GRANS.vaningar) : []) {
    if (!u || typeof u.media !== "string" || !UL_MEDIA_RE.test(u.media)) continue;
    const vn = van(u.van), b = Math.round(tal(u.b, 0, 4096, 0)), h = Math.round(tal(u.h, 0, 4096, 0));
    if (b < 1 || h < 1 || p.underlag.some((x) => x.van === vn)) continue;
    const rot = ((tal(u.rot, -720, 720, 0) + 180) % 360 + 360) % 360 - 180;
    p.underlag.push({ van: vn, media: u.media, b, h, x: tal(u.x, -GRANS.koord, GRANS.koord, 0), z: tal(u.z, -GRANS.koord, GRANS.koord, 0),
      mpp: tal(u.mpp, 1e-4, 1, 0.01), rot: Math.round(rot * 10) / 10, op: Math.round(tal(u.op, 0.1, 1, 0.5) * 100) / 100, syns: u.syns !== false });
  }
  if (v.omraden && typeof v.omraden === "object" && !Array.isArray(v.omraden)) {
    p.omraden = {};
    for (const [k, x] of Object.entries(v.omraden)) if (ident(k) && ident(x)) p.omraden[k] = x;
  }
  return p;
}

export const planAnvands = (p) => !!(p && p.anvand && p.vaggar && p.vaggar.length);

// ---------- geometri ----------
export function yta(pp) { let s = 0; for (let i = 0; i < pp.length; i++) { const [x1, z1] = pp[i], [x2, z2] = pp[(i + 1) % pp.length]; s += x1 * z2 - x2 * z1; } return s / 2; }

export function inuti(p, pp) {
  let in_ = false;
  for (let i = 0, j = pp.length - 1; i < pp.length; j = i++) {
    const [xi, zi] = pp[i], [xj, zj] = pp[j];
    if ((zi > p[1]) !== (zj > p[1]) && p[0] < (xj - xi) * (p[1] - zi) / (zj - zi) + xi) in_ = !in_;
  }
  return in_;
}

function mitt(pp) { return [pp.reduce((s, q) => s + q[0], 0) / pp.length, pp.reduce((s, q) => s + q[1], 0) / pp.length]; }

// öronklippning (enkla polygoner, båda varvriktningarna) → triangelindex
export function trianglar(pp) {
  const n = pp.length; if (n < 3) return [];
  const ccw = yta(pp) > 0, idx = [...Array(n).keys()], ut = [];
  const kors = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const inne = (p, a, b, c) => { const d1 = kors(a, b, p), d2 = kors(b, c, p), d3 = kors(c, a, p); return ccw ? d1 > 1e-9 && d2 > 1e-9 && d3 > 1e-9 : d1 < -1e-9 && d2 < -1e-9 && d3 < -1e-9; };
  let vakt = 0;
  while (idx.length > 3 && vakt++ < 5000) {
    let klippt = false;
    for (let i = 0; i < idx.length; i++) {
      const ia = idx[(i + idx.length - 1) % idx.length], ib = idx[i], ic = idx[(i + 1) % idx.length], a = pp[ia], b = pp[ib], c = pp[ic];
      const k = kors(a, b, c); if (ccw ? k <= 1e-9 : k >= -1e-9) continue;   // konkavt hörn (eller rakt)
      if (idx.some((j) => j !== ia && j !== ib && j !== ic && inne(pp[j], a, b, c))) continue;
      ut.push(ia, ib, ic); idx.splice(i, 1); klippt = true; break;
    }
    if (!klippt) break;   // självkorsande: resten fylls som solfjäder hellre än att rummet försvinner
  }
  for (let i = 1; i + 1 < idx.length; i++) ut.push(idx[0], idx[i], idx[i + 1]);
  return ut;
}

// låda med fyra golvhörn q (cm, [x, z]) från y0 till y1 – samma hörnordning som Python-byggets lådor
const LADA_I = [0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7, 0, 3, 5, 0, 5, 4, 3, 2, 6, 3, 6, 5, 2, 1, 7, 2, 7, 6, 1, 0, 4, 1, 4, 7];
const lada = (q, y0, y1) => ladaY(q, y0, y1);
function ladaY(q, y0, y1) {
  const o = [q[0], q[1], q[2], q[3], q[0], q[3], q[2], q[1]];
  return { p: o.flatMap(([x, z], i) => [x, i < 4 ? y0 : y1, z]), i: LADA_I.slice() };
}
// platta med polygonens form (cm) från y0 till y1: topp, botten och kanter
function platta(pp, y0, y1) {
  const n = pp.length, t = trianglar(pp), p = [], i = [];
  for (const [x, z] of pp) p.push(x, y1, z);
  for (const [x, z] of pp) p.push(x, y0, z);
  i.push(...t, ...t.map((k) => k + n));
  for (let k = 0; k < n; k++) { const k2 = (k + 1) % n; i.push(k, k2, n + k2, k, n + k2, n + k); }
  return { p, i };
}

// kropp mellan två lika långa hörnlistor i 3D (cm, samma ordning): ovansida, undersida och kanter
function kropp(ovre, undre) {
  const n = ovre.length, p = [...ovre.flat(), ...undre.flat()], i = [];
  for (let k = 1; k + 1 < n; k++) i.push(0, k, k + 1, n, n + k + 1, n + k);
  for (let k = 0; k < n; k++) { const k2 = (k + 1) % n; i.push(k, k2, n + k2, k, n + k2, n + k); }
  return { p, i };
}

const MATERIAL = {
  golv: { c: "#dcbd90" }, vagg: { c: "#f6f1e8" }, tak: { c: "#5b5f66" }, mark: { c: "#cfe5b0" }, betong: { c: "#c8c5bc" },
};

// ritningen → samma format som hus.json (objekt i cm, rum i meter). opt: { lat, lon } från HA:s inställningar (solen).
export function byggHus(planIn, opt = {}) {
  const plan = normPlan(planIn);
  const lgh = arLagenhet(plan), takTyp = lgh ? "inget" : plan.tak;   // LG-2: en lägenhet har ingen tomt och inget eget tak
  const balk = (r) => r.typ === "balkong", extraMat = {};
  const alla = [...plan.vaggar.flatMap((w) => [w.a, w.b]), ...plan.rum.flatMap((r) => r.p)];
  const xs = alla.map((q) => q[0]), zs = alla.map((q) => q[1]);
  const bx = alla.length ? [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)] : [0, 0, 0, 0];
  const dx = MITT[0] - (bx[0] + bx[2]) / 2, dz = MITT[1] - (bx[1] + bx[3]) / 2;   // ritningens mitt läggs på kortets husmitt
  const m = (q) => [q[0] + dx, q[1] + dz], cm = (q) => [Math.round((q[0] + dx) * 100), Math.round((q[1] + dz) * 100)];
  const VH = plan.takhojd + 0.3;   // våningshöjd: takhöjd + bjälklag (m)
  const H = Math.round(plan.takhojd * 100), objekt = [], grupper = { tak: [], vagg: [] }, sno = {}, oppningar = [], fonsterTill = [];
  const r3 = (x) => Math.round(x * 1000) / 1000;

  const kant = lgh ? 2 : 8;   // lägenhet: ramen + 2 m är bara koordinatram (Zigbee-procenten), ingen mark ritas
  const tomt = [bx[0] + dx - kant, bx[1] + dz - kant, bx[2] + dx + kant, bx[3] + dz + kant].map((v) => Math.round(v * 100) / 100);
  const T = tomt.map((v) => Math.round(v * 100));
  if (!lgh) {
    objekt.push({ n: "mark_tomt", d: [{ m: "mark", ...lada([[T[0], T[1]], [T[0], T[3]], [T[2], T[3]], [T[2], T[1]]], -47, -45) }] });
    sno.mark_tomt = "#e6eefa";
  }

  for (const w of plan.vaggar) {   // väggarna förlängs en halv tjocklek i båda ändar, så att hörnen sluts
    const [ax, az] = m(w.a), [bx_, bz] = m(w.b), L = Math.hypot(bx_ - ax, bz - az), ux = (bx_ - ax) / L, uz = (bz - az) / L, h = w.t / 2;
    const Y = Math.round(w.van * VH * 100), lada = (q, y0, y1) => ladaY(q, y0 + Y, y1 + Y);   // övre våningar lyfts
    // s = meter längs väggen från a; tjocklek k (m) kring mittlinjen → fyra golvhörn i cm
    const fyr = (s0, s1, k) => { const ex = -uz * k / 2, ez = ux * k / 2, A = [ax + ux * s0, az + uz * s0], B = [ax + ux * s1, az + uz * s1];
      return [[A[0] + ex, A[1] + ez], [A[0] - ex, A[1] - ez], [B[0] - ex, B[1] - ez], [B[0] + ex, B[1] + ez]].map((v) => v.map((x) => Math.round(x * 100))); };
    // vägg mot granne eller trapphus: inga fönster (ritaren varnar), dörrar finns kvar (entrédörren)
    const hal = plan.oppningar.filter((o) => o.vagg === w.id && !(w.sida === "granne" && o.typ === "fonster")).sort((a, b) => a.pos - b.pos);
    const delar = []; let s = -h;
    for (const o of hal) {
      const s0 = o.pos - o.bredd / 2, s1 = o.pos + o.bredd / 2, y0 = Math.round(o.brost * 100), y1 = Math.round((o.brost + o.hojd) * 100);
      if (s0 > s + 0.001) delar.push(lada(fyr(s, s0, w.t), 0, H));
      if (y0 > 0) delar.push(lada(fyr(s0, s1, w.t), 0, y0));
      if (y1 < H) delar.push(lada(fyr(s0, s1, w.t), y1, H));
      s = Math.max(s, s1);
      // bladet: dörr (trä, 4 cm) eller fönsterruta (glas, 2 cm) mitt i väggen
      const dorr = o.typ === "dorr", bn = (dorr ? "dorr_" : "fonster_") + o.id;
      if (w.van) grupper.tak.push(bn);
      objekt.push({ n: bn, d: [{ m: dorr ? "dorr" : "glas", ...lada(fyr(s0 + 0.01, s1 - 0.01, dorr ? 0.04 : 0.02), y0 + (dorr ? 1 : 0), y1 - 1) }] });
      const nU = [-uz * o.ut, ux * o.ut];   // utåt = den sida bladet öppnas mot
      if (!dorr) fonsterTill.push({ namn: bn, mitt: [ax + ux * o.pos, az + uz * o.pos], n: [-uz, ux], van: w.van });
      if (o.ent) oppningar.push({ ent: o.ent, objekt: [bn], dorr, hang: dorr ? "sida" : o.hang, axel: Math.abs(ux) >= Math.abs(uz) ? "x" : "z", ut: 1,
        led: { p: [r3(ax + ux * s0), r3(az + uz * s0)], u: [r3(ux), r3(uz)], n: [r3(nU[0]), r3(nU[1])], b: r3(o.bredd) } });
    }
    if (L + h > s + 0.001) delar.push(lada(fyr(s, L + h, w.t), 0, H));
    const n = "vagg_" + w.id;
    const vm = w.sida === "granne" ? "granne" : "vagg";
    if (vm === "granne") extraMat.granne = { c: "#c9c2b6" };   // något mörkare och kallare än fasaden; streckad i ritaren
    objekt.push({ n, d: delar.map((d) => ({ m: vm, ...d })) });
    (w.van ? grupper.tak : grupper.vagg).push(n);   // övre våningar följer taket: Inomhus visar bottenvåningen
  }
  const rum = [], rumgrupper = [], omraden = {};
  // räcke 1,1 m på balkongens kanter där ingen vägg står (glasskiva + ledstång), 3 cm innanför kanten
  function racke(r, mm, Y) {
    const VW = plan.vaggar.filter((w) => w.van === r.van).map((w) => ({ a: m(w.a), b: m(w.b), t: w.t }));
    const avst = (p, a, b) => { const vx = b[0] - a[0], vz = b[1] - a[1], l = vx * vx + vz * vz || 1, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * vx + (p[1] - a[1]) * vz) / l)); return Math.hypot(p[0] - a[0] - t * vx, p[1] - a[1] - t * vz); };
    const ccw = yta(mm) > 0, delar = [], led = [];
    mm.forEach((A, k) => {
      const B = mm[(k + 1) % mm.length], L = Math.hypot(B[0] - A[0], B[1] - A[1]); if (L < 0.05) return;
      const ux = (B[0] - A[0]) / L, uz = (B[1] - A[1]) / L, nx = ccw ? uz : -uz, nz = ccw ? -ux : ux;   // n = inåt i rummet
      const N = Math.max(1, Math.ceil(L / 0.1)), fri = [];
      for (let i = 0; i < N; i++) { const s = (i + 0.5) * L / N, p = [A[0] + ux * s, A[1] + uz * s];
        fri.push(!VW.some((w) => { const wl = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]) || 1, par = Math.abs(((w.b[0] - w.a[0]) * uz - (w.b[1] - w.a[1]) * ux) / wl) < 0.2; return par && avst(p, w.a, w.b) <= w.t / 2 + 0.08; })); }
      for (let i = 0; i < N;) { if (!fri[i]) { i++; continue; } let j = i; while (j < N && fri[j]) j++;
        const s0 = i * L / N, s1 = j * L / N, in0 = 0.03, bit = (k2) => { const o0 = in0, o1 = in0 + k2;
          return [[s0, o0], [s0, o1], [s1, o1], [s1, o0]].map(([s, o]) => [Math.round((A[0] + ux * s + nx * o) * 100), Math.round((A[1] + uz * s + nz * o) * 100)]); };
        delar.push(ladaY(bit(0.02), Y + 2, Y + 100)); led.push(ladaY(bit(0.05), Y + 100, Y + 110)); i = j; }
    });
    if (!delar.length) return;
    extraMat.racke = { c: "#9fb4c4", o: 0.45 }; extraMat.ledstang = { c: "#6b7078" };
    const n = "racke_" + r.id; objekt.push({ n, d: [...delar.map((d) => ({ m: "racke", ...d })), ...led.map((d) => ({ m: "ledstang", ...d }))] });
    if (r.van) grupper.tak.push(n);
  }
  plan.rum.forEach((r, i) => {
    const pp = r.p.map(cm), namn = r.namn || `Rum ${i + 1}`, golv = "golv_" + r.id, Y = Math.round(r.van * VH * 100), mm = r.p.map(m);
    if (!r.van && !lgh && !balk(r)) objekt.push({ n: "sockel_" + r.id, d: [{ m: "betong", ...platta(pp, -45, 0) }] });
    if (balk(r)) objekt.push({ n: golv, d: [{ m: "betong", ...platta(pp, Y - 18, Y + 2) }] });   // balkongplatta
    else objekt.push({ n: golv, d: [{ m: "golv", ...platta(pp, r.van || lgh ? Y - 26 : 0, Y + 4) }] });   // övre våningar och lägenhet: golv + bjälklag
    if (r.van) grupper.tak.push(golv);
    // platt tak där inget rum på våningen ovanför täcker rummet
    const tackt = plan.rum.some((q) => q.van === r.van + 1 && (inuti(mitt(q.p), r.p) || inuti(mitt(r.p), q.p)));
    const toppV = plan.vaggar.length ? Math.max(...plan.vaggar.map((w) => w.van)) : 0;   // sadeltaket täcker bara översta våningen
    if (balk(r)) racke(r, mm, Y);
    else if ((takTyp === "platt" || (takTyp === "sadel" && r.van < toppV)) && !tackt) { const n = "tak_" + r.id; objekt.push({ n, d: [{ m: "tak", ...platta(pp, Y + H, Y + H + 20) }] }); grupper.tak.push(n); sno[n] = "#f4f8fd"; }
    const rx = mm.map((q) => q[0]), rz = mm.map((q) => q[1]);
    const box = [Math.min(...rx), Math.min(...rz), Math.max(...rx), Math.max(...rz)].map((v) => Math.round(v * 100) / 100);
    // fönster hör till rummet som ligger på någon sida om rutan (30 cm in)
    const fonster = balk(r) ? [] : fonsterTill.filter((f) => f.van === r.van && [1, -1].some((sd) => inuti([f.mitt[0] + f.n[0] * 0.3 * sd, f.mitt[1] + f.n[1] * 0.3 * sd], mm))).map((f) => f.namn);
    rum.push({ id: r.id, namn, golv, box, poly: mm, van: r.van, y: r3(r.van * VH), ljus: [], fonster, varme: null, ...(balk(r) ? { typ: "balkong", ute: true } : {}) });
    rumgrupper.push({ id: r.id, namn, rum: [r.id], ljus: [], temp: null });
    if (r.area_id) omraden[r.area_id] = r.id;
  });
  // sadeltak över husets yttre rektangel (väggarnas ytterkanter): två takfall med 30 cm takfot och gavelspetsar i väggmaterial.
  // Nocken går längs långsidan (eller x/z enligt planen). Passar rektangulära hus; L-formade hus får ett tak över hela rektangeln.
  if (takTyp === "sadel" && plan.vaggar.length) {   // över översta våningen med väggar
    const topp = Math.max(...plan.vaggar.map((w) => w.van)), VW = plan.vaggar.filter((w) => w.van === topp), TH = topp * VH + plan.takhojd;
    const hv = Math.max(...VW.map((w) => w.t)) / 2, P = VW.flatMap((w) => [w.a, w.b]).map(m);
    const X0 = Math.min(...P.map((q) => q[0])) - hv, X1 = Math.max(...P.map((q) => q[0])) + hv, Z0 = Math.min(...P.map((q) => q[1])) - hv, Z1 = Math.max(...P.map((q) => q[1])) + hv;
    const lx = plan.nock === "x" || (plan.nock === "auto" && X1 - X0 >= Z1 - Z0);
    const [A0, A1, B0, B1] = lx ? [X0, X1, Z0, Z1] : [Z0, Z1, X0, X1], Bm = (B0 + B1) / 2, tn = Math.tan(plan.taklutning * Math.PI / 180), U = 0.3, TJ = 0.18;
    const yR = TH + (Bm - B0) * tn, yE = TH - U * tn;
    const C = (a, y, b) => (lx ? [a, y, b] : [b, y, a]).map((v) => Math.round(v * 100));   // längs nocken a, tvärs b → cm
    [[B0 - U, Bm], [B1 + U, Bm]].forEach(([ut, inn], i) => {
      const ovre = [C(A0 - U, yE, ut), C(A1 + U, yE, ut), C(A1 + U, yR, inn), C(A0 - U, yR, inn)];
      const n = "tak_sadel_" + (i + 1); objekt.push({ n, d: [{ m: "tak", ...kropp(ovre, ovre.map((q) => [q[0], q[1] - Math.round(TJ * 100), q[2]])) }] });
      grupper.tak.push(n); sno[n] = "#f4f8fd";
    });
    [[A0, A0 + 2 * hv], [A1, A1 - 2 * hv]].forEach(([a, a2], i) => {   // gavelspetsen ovanför väggen
      const tri = (x) => [C(x, TH, B0), C(x, TH, B1), C(x, yR - TJ, Bm)];
      const n = "tak_gavel_" + (i + 1); objekt.push({ n, d: [{ m: "vagg", ...kropp(tri(a), tri(a2)) }] }); grupper.tak.push(n);
    });
  }
  // zoner per HA-område (rummets ruta, lite indragen) i samma form som Zigbee-kartans: då placerar kortet nya lampor,
  // sensorer och Zigbee-enheter i rätt ritat rum (_zbAuto/_zbTillM). Procent av tomten; p % → meter = tomt[0] + p/100 · bredd.
  const zW = (tomt[2] - tomt[0]) * 100, zH = (tomt[3] - tomt[1]) * 100, pct = (x, a, b) => Math.round((x - a) / (b - a) * 1e4) / 100, zon = {}, poly = {};
  rum.forEach((r, i) => {
    const a = plan.rum[i].area_id; if (!a) return;
    const [x1, z1, x2, z2] = r.box, ix = Math.min(0.4, (x2 - x1) * 0.12), iz = Math.min(0.4, (z2 - z1) * 0.12);
    const zz1 = z1 + iz, zz2 = zz1 + (z2 - iz - zz1) / 0.85;   // _zbAuto använder översta 85 % av zonens höjd
    zon[a] = [pct(x1 + ix, tomt[0], tomt[2]), pct(zz1, tomt[1], tomt[3]), pct(x2 - ix, tomt[0], tomt[2]), pct(zz2, tomt[1], tomt[3])];
    poly[a] = r.poly.map((q) => [pct(q[0], tomt[0], tomt[2]), pct(q[1], tomt[1], tomt[3])]);   // _zbAuto: punkter inom formen (L-formade rum)
  });
  const ute = plan.rum.filter((r) => balk(r) && r.area_id).map((r) => r.area_id);   // balkongens område räknas som ute
  const zigbee = { X0: 0, Y0: 0, W: zW, H: zH, OX: -tomt[0] * 100, OY: -tomt[1] * 100, ppm: 100, ratio: Math.round(zW / zH * 1e4) / 1e4, zon, poly, ute, ritad: true };
  const v = plan.norr * Math.PI / 180;
  const ut = {
    format: 1, ritad: true, namn: plan.namn || (lgh ? "Mitt hem" : "Mitt hus"), enhet: "cm", koordinater: "x öst, y upp, z söder (norr = -z)",
    takhojd: plan.takhojd, material: Object.assign({}, MATERIAL, extraMat), objekt, grupper, rum, rumgrupper, omraden,
    lampor: [], krokar: { sensorer: {}, bil: {}, garageport: {}, lampobjekt: {} }, sno, utelampor: [], oppningar,
    entiteter: { garageport: {} }, mark: lgh ? { niva: 0, tomt, synlig: false } : { niva: -0.45, tomt }, trad: [], alltid: {}, lampor_ej: [], klickbara: {}, sasong: {},
    tv: [], musik: [], zigbee, nat: { start: {} },
    omgivning: { geo: { lat: Number(opt.lat) || 59.33, lon: Number(opt.lon) || 18.07, norr: [Math.round(Math.sin(v) * 1e4) / 1e4, Math.round(-Math.cos(v) * 1e4) / 1e4], kalla: "Ritad i husritaren" } },
  };
  if (lgh) Object.assign(ut, { typ: "lagenhet", byggnad: { typ: "lagenhet", tr: plan.byggnad.tr } });
  return ut;
}

// ritat hus: varje rum som är kopplat till ett HA-område får områdets termometer (första temperatursensorn, inte diagnostik).
// Lamporna läggs i rummen av _nyaLampor (zonerna ovan); rörelse och fönster följer området respektive rutan.
export function rumTempFranHA(d, h) {
  if (!d || !d.ritad || !h || !h.entities || !h.states) return;
  const omr = (e) => e.area_id || (e.device_id && h.devices && h.devices[e.device_id] && h.devices[e.device_id].area_id) || null, per = {};
  for (const e of Object.values(h.entities)) {
    const s = h.states[e.entity_id];
    if (!s || !e.entity_id.startsWith("sensor.") || e.entity_category || e.hidden || s.attributes.device_class !== "temperature") continue;
    const a = omr(e); if (a && !per[a]) per[a] = e.entity_id;
  }
  const tillRum = {}; for (const [a, r] of Object.entries(d.omraden || {})) tillRum[r] = a;
  for (const g of d.rumgrupper || []) g.temp = per[tillRum[g.id]] || null;
}

// hus.json-modellen (originalhuset): egna rumsnamn (sg_namn) och ändrad områdeskoppling (planens omraden). Modellens värden sparas
// första gången (_std), så att Återställ och en senare ändring alltid utgår från dem. Delar som hette som gruppen följer gruppens nya namn.
export function rumAndringar(d, namn, omraden) {
  if (!d || d.ritad) return d;
  namn = namn || {};
  if (!d._stdOmraden) d._stdOmraden = Object.assign({}, d.omraden || {});
  d.omraden = omraden ? Object.assign({}, omraden) : Object.assign({}, d._stdOmraden);
  const grupp = {};
  for (const g of d.rumgrupper || []) {
    if (g._std == null) g._std = g.namn;
    g.namn = namn["rum:" + g.id] || g._std;
    for (const id of g.rum) grupp[id] = g;
  }
  for (const r of d.rum || []) {
    if (r._std == null) r._std = r.namn;
    const g = grupp[r.id];
    r.namn = namn["rumdel:" + r.id] || (g && g.namn !== g._std && r._std === g._std ? g.namn : r._std);
  }
  return d;
}

// n punkter jämnt fördelade inom en polygon (procent av tomten; ratio = bredd/höjd i meter). Rutnät som tätas tills n
// rutmitter ligger inne, minst 0,3 · steget från kanten. Används av _zbAuto för ritade rum, så att lampor och enheter i
// L-formade rum hamnar i rummet och inte i rutans tomma hörn. null om formen är för smal (då gäller rutan).
export function punkterIPoly(pp, n, ratio) {
  if (!Array.isArray(pp) || pp.length < 3 || !(n >= 1)) return null;
  const P = pp.map((q) => [q[0] * ratio, q[1]]), xs = P.map((q) => q[0]), ys = P.map((q) => q[1]);
  const b = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  const inne = (x, y) => { let r = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, yi] = P[i], [xj, yj] = P[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) r = !r; } return r; };
  const kant = (x, y) => { let d = Infinity; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [ax, ay] = P[j], [bx, by] = P[i], vx = bx - ax, vy = by - ay, l = vx * vx + vy * vy || 1, t = Math.max(0, Math.min(1, ((x - ax) * vx + (y - ay) * vy) / l)); d = Math.min(d, Math.hypot(x - ax - t * vx, y - ay - t * vy)); } return d; };
  let steg = Math.max(b[2] - b[0], b[3] - b[1]);
  for (let f = 0; f < 60 && steg > 1e-3; f++, steg *= 0.85) {
    const ut = [];
    for (let y = b[1] + steg / 2; y < b[3]; y += steg) for (let x = b[0] + steg / 2; x < b[2]; x += steg) if (inne(x, y) && kant(x, y) >= steg * 0.3) ut.push([x, y]);
    if (ut.length >= n) {   // fler än n: ta jämnt utspridda
      const val = Array.from({ length: n }, (_, i) => ut[Math.floor((i + 0.5) * ut.length / n)]);
      return val.map((q) => [q[0] / ratio, q[1]]);
    }
  }
  return null;
}
