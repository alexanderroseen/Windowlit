// LG-7 Sol in genom fönstren: "När har vardagsrummet sol?" – för ett dygn räknas när direkt sol når in i varje rum.
// Strålar från ett rutnät av punkter i rummet (0,3, 0,9 och 1,5 m över golvet) mot solen var 10:e minut; väggar, tak, takfot och balkonger
// skymmer (fn/stralar.js), fönster och glasdörrar släpper igenom. Bara det som är ritat skuggar (grannhus/träd om de finns i modellen).
// Avbrott upp till 30 min (spröjs, en stam) slås ihop till en period.
// LG-7a: våningen ovanför (bjälklag, balkongplatta) skymmer också. LG-7b: solPaGolvet/ritaGolv färgar golvet där solen når just nu.
// Används av fn/sol.js (knappen "Sol i rummen"). Rör inga enheter och sparar inget.
import { riktning, esc, THREE, kl } from "../oversikt.js";
import { hinder, skyms } from "./stralar.js";
import { solLage, vaderstreck } from "./sol.js";

const STEG = 10, SKARV = 30, MINHOJD = 2, PKT_MAX = 16, HOJDER = [0.3, 0.9, 1.5];   // golvet, bordshöjd och stående: högsommarsol når bara nära fönstret, vintersol långt in
const langd = (min) => (min >= 60 ? `${Math.floor(min / 60)} h${min % 60 ? " " + (min % 60) + " min" : ""}` : `${min} min`);

// punkter i rummet: rutnät i rummets box; har rummet en polygon (ritade hus) hålls bara punkterna inuti den
const inuti = (x, z, P) => { let i = false; for (let a = 0, b = P.length - 1; a < P.length; b = a++) if ((P[a][1] > z) !== (P[b][1] > z) && x < (P[b][0] - P[a][0]) * (z - P[a][1]) / (P[b][1] - P[a][1]) + P[a][0]) i = !i; return i; };
function punkter(r) {
  const [x0, z0, x1, z1] = r.box, nx = Math.max(1, Math.min(4, Math.round((x1 - x0) / 1.2))), nz = Math.max(1, Math.min(4, Math.round((z1 - z0) / 1.2))), ut = [];
  const P = polyAv(r);
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const x = x0 + (i + 0.5) * (x1 - x0) / nx, z = z0 + (j + 0.5) * (z1 - z0) / nz;
    if (!P || inuti(x, z, P)) ut.push([x, z]);
  }
  return ut.slice(0, PKT_MAX).flatMap(([x, z]) => HOJDER.map((h) => new THREE.Vector3(x, (r.y || 0) + h, z)));
}

// lägenhet: modellen har inget tak (våningen ovanför), så strålen måste lämna rummet genom en vägg under taket
function underTak(p, d, box, tak) {
  let s = Infinity;
  if (d.x > 1e-6) s = Math.min(s, (box[2] + 0.35 - p.x) / d.x); else if (d.x < -1e-6) s = Math.min(s, (box[0] - 0.35 - p.x) / d.x);
  if (d.z > 1e-6) s = Math.min(s, (box[3] + 0.35 - p.z) / d.z); else if (d.z < -1e-6) s = Math.min(s, (box[1] - 0.35 - p.z) / d.z);
  return p.y + s * d.y < tak;
}

// LG-7a: golven i rummen högre upp skymmer. stralar.js hoppar över golv_ (delas med värme, kameror och Wi-Fi), så de provas här som plan.
const polyAv = (r) => (Array.isArray(r.poly) && r.poly.length > 2 && Array.isArray(r.poly[0]) ? r.poly : null);
const iRum = (x, z, r) => { const P = polyAv(r), b = r.box; return P ? inuti(x, z, P) : x > b[0] && x < b[2] && z > b[1] && z < b[3]; };
const ovanfor = (k, r) => (k._rum || []).filter((q) => q.box && (q.y || 0) > (r.y || 0) + 1);
const underGolv = (p, d, ovan) => d.y > 1e-6 && ovan.some((q) => { const s = (q.y - p.y) / d.y; return iRum(p.x + d.x * s, p.z + d.z * s, q); });

// når solen i riktning d punkten p i rummet r? (o = { occ, lgh, th, ovan, ray })
const nar = (p, d, r, o) => {
  if (o.lgh && !underTak(p, d, r.box, (r.y || 0) + o.th - 0.05)) return false;
  if (underGolv(p, d, o.ovan)) return false;
  o.ray.set(p, d); return !skyms(o.occ, o.ray, 0.05);
};
const underlag = (k) => ({ occ: hinder(k), lgh: !!(k._arLgh && k._arLgh()), th: k._data.takhojd || 2.4, ray: new THREE.Ray() });
const innerum = (k) => (k._rum || []).filter((r) => r.box && !r.ute && r.typ !== "balkong");
const motSolen = (k, s) => { const [rx, rz] = riktning(k, s.az), c = Math.cos(s.elev * Math.PI / 180); return new THREE.Vector3(rx * c, Math.sin(s.elev * Math.PI / 180), rz * c); };

// räknar ett dygn. vantar(): ger plattan andrum; returnerar false om räkningen ska avbrytas.
export async function solIRummen(k, dag, geo, vantar) {
  const t0 = new Date(dag); t0.setHours(0, 0, 0, 0);
  const tider = [];
  for (let m = 0; m < 1440; m += STEG) {
    const t = new Date(t0.getTime() + m * 60000), s = solLage(t, geo.lat, geo.lon);
    if (s.elev < MINHOJD) continue;
    tider.push({ m, az: s.az, d: motSolen(k, s) });
  }
  const res = [], u = underlag(k);
  let tid = performance.now();
  for (const r of innerum(k)) {
    const pts = punkter(r), sol = [], o = { ...u, ovan: ovanfor(k, r) };
    for (const t of tider) {
      if (pts.some((p) => nar(p, t.d, r, o))) sol.push(t);
      if (performance.now() - tid > 12) { if (!(await vantar())) return null; tid = performance.now(); }
    }
    // sammanhängande perioder
    const per = [];
    for (const t of sol) { const s = per[per.length - 1]; if (s && t.m - s.slut <= SKARV) { s.slut = t.m; s.az.push(t.az); } else per.push({ start: t.m, slut: t.m, az: [t.az] }); }
    res.push({ id: r.id, namn: r.namn || r.id, per: per.map((p) => ({ start: new Date(t0.getTime() + p.start * 60000), slut: new Date(t0.getTime() + (p.slut + STEG) * 60000), fran: vaderstreck(p.az[Math.floor(p.az.length / 2)]) })) });
  }
  return res;
}

// HTML för listan: rum med sol först (tidigast först), sedan en rad med rummen utan direkt sol
export function solHtml(res, nu) {
  const med = res.filter((r) => r.per.length).sort((a, b) => a.per[0].start - b.per[0].start), utan = res.filter((r) => !r.per.length);
  const rad = (r) => {
    const tot = r.per.reduce((s, p) => s + Math.round((p.slut - p.start) / 60000), 0), nuSol = r.per.some((p) => nu >= p.start && nu < p.slut);
    const tider = r.per.map((p) => `${kl(p.start)}–${kl(p.slut)} <span class="ovs">från ${p.fran}</span>`).join(", ");
    return `<li><b>${esc(r.namn)}</b>${nuSol ? ' <span class="solnu">sol nu</span>' : ""}<br>${tider} <span class="ovs">· ${langd(tot)}</span></li>`;
  };
  return (med.length ? `<ul class="solin">${med.map(rad).join("")}</ul>` : "<p>Inget rum får direkt sol genom fönstren den här dagen.</p>") +
    (utan.length ? `<p class="ovs">Ingen direkt sol: ${utan.map((r) => esc(r.namn)).join(", ")}.</p>` : "");
}

// LG-7b: var på golvet ligger solen vid tiden t? Rutor om ca 0,2 m per rum. Ger [{ id, namn, golv, y, yta (m²), dx, dz, rutor: [[i, j]] }] för rum med sol, [] när solen är nere.
const RUTA = 0.2;
export async function solPaGolvet(k, t, geo, vantar) {
  const s = solLage(t, geo.lat, geo.lon), ut = [];
  if (s.elev < MINHOJD) return ut;
  const d = motSolen(k, s), u = underlag(k), p = new THREE.Vector3();
  let tid = performance.now();
  for (const r of innerum(k)) {
    const [x0, z0, x1, z1] = r.box, nx = Math.max(1, Math.round((x1 - x0) / RUTA)), nz = Math.max(1, Math.round((z1 - z0) / RUTA)), dx = (x1 - x0) / nx, dz = (z1 - z0) / nz;
    const o = { ...u, ovan: ovanfor(k, r) }, rutor = [];
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      p.set(x0 + (i + 0.5) * dx, (r.y || 0) + 0.06, z0 + (j + 0.5) * dz);
      if (iRum(p.x, p.z, r) && nar(p, d, r, o)) rutor.push([i, j]);
      if (performance.now() - tid > 12) { if (!(await vantar())) return null; tid = performance.now(); }
    }
    if (rutor.length) ut.push({ id: r.id, namn: r.namn || r.id, golv: r.golv, y: r.y || 0, x0, z0, dx, dz, yta: rutor.length * dx * dz, rutor });
  }
  return ut.sort((a, b) => b.yta - a.yta);
}

// gula rutor med mörk kant (syns på både ljusa och mörka golv). Läggs på golvets nät, så de lyfts och göms med våningen. Ger grupperna; ta bort dem med frigor().
export function ritaGolv(k, res) {
  return res.map((r) => {
    const g = new THREE.Group(), pos = [], kant = [], har = new Set(r.rutor.map(([i, j]) => i + "," + j)), golv = ((k._meshPerNamn || {})[r.golv || "golv_" + r.id] || [])[0];
    let y = r.y + 0.04;
    if (golv) { if (!golv.geometry.boundingBox) golv.geometry.computeBoundingBox(); y = golv.geometry.boundingBox.max.y; }
    y += 0.02;
    for (const [i, j] of r.rutor) {
      const a = r.x0 + i * r.dx, b = a + r.dx, c = r.z0 + j * r.dz, e = c + r.dz;
      pos.push(a, y, c, a, y, e, b, y, e, a, y, c, b, y, e, b, y, c);
      if (!har.has(i - 1 + "," + j)) kant.push(a, y, c, a, y, e);
      if (!har.has(i + 1 + "," + j)) kant.push(b, y, c, b, y, e);
      if (!har.has(i + "," + (j - 1))) kant.push(a, y, c, b, y, c);
      if (!har.has(i + "," + (j + 1))) kant.push(a, y, e, b, y, e);
    }
    const geo = (l) => new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(l, 3));
    const yta = new THREE.Mesh(geo(pos), new THREE.MeshBasicMaterial({ color: 0xffc93c, transparent: true, opacity: 0.6, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4 }));
    const linje = new THREE.LineSegments(geo(kant), new THREE.LineBasicMaterial({ color: 0x6b3f00, toneMapped: false }));
    yta.renderOrder = 6; linje.renderOrder = 7;
    for (const m of [yta, linje]) { m.raycast = () => {}; g.add(m); }   // tryck går igenom till golvet
    g.name = "sol_golv"; (golv || k._scen).add(g);
    return g;
  });
}

const m2 = (v) => (v < 0.1 ? "mindre än 0,1" : v.toLocaleString("sv-SE", { minimumFractionDigits: 1, maximumFractionDigits: 1 })) + " m²";
export function golvHtml(res, t) {
  if (!res.length) return `<b>Kl. ${kl(t)}:</b> ingen direkt sol på golven.`;
  return `<b>Kl. ${kl(t)}, sol på golvet:</b> ${res.map((r) => `${esc(r.namn)} ${m2(r.yta)}`).join(", ")}. <span class="ovs">Gult på golvet i 3D, syns inomhus. Gäller vid klart väder.</span>`;
}
