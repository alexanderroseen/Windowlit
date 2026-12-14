// LG-9 (UD-PV3 del 2, PLAN-LAGENHET): väggar ur en ritningsfil (SVG eller DXF) i husritaren. Bara admin (ritaren).
// Läser raka linjer – SVG: line, polyline, polygon, rect, path (raka delar), med transform; DXF: LINE, LWPOLYLINE, POLYLINE
// och INSERT av block – räknar om till meter (DXF: $INSUNITS, annars gissad; admin anger ritningens verkliga bredd),
// slår ihop linjer på samma linje och gör två parallella linjer 4–50 cm isär till en vägg med den tjockleken. Ändarna
// dras till närmaste tvärgående väggs mittlinje (L- och T-hörn). Ensamma linjer (möbler, mått eller väggar ritade med en
// linje) är egna förslag som admin kan ta med. Bågar (dörrarnas slag), text och mått hoppas över.
// Inget skrivs förrän admin väljer Använd; då blir förslagen vanliga väggar (laggVagg) med ångra. Filen lämnar aldrig webbläsaren.
import { esc, tal } from "../oversikt.js";
import { GRANS } from "./planbygge.js";

const m2 = (v) => tal(v, 2);
const cm = (v) => Math.round(Math.round(v * 1e4) / 100) / 100;   // via 0,1 mm: 0,075 avrundas lika i båda ändar
const STEG = [0.1, 0.5, 1];
const MAXLINJER = 20000, MAXDJUP = 6, MAXBYTE = 15e6;
const VINKEL = Math.PI / 180;                                    // 1°: samma riktning
const ENHET_DXF = { 1: 0.0254, 2: 0.3048, 4: 0.001, 5: 0.01, 6: 1, 14: 0.1 };   // $INSUNITS → meter per enhet
const ENHET_NAMN = { 0.0254: "tum", 0.3048: "fot", 0.001: "millimeter", 0.01: "centimeter", 1: "meter", 0.1: "decimeter" };

export const VI_CSS = `
  .rtvi .rtdkpil{display:grid;grid-template-columns:repeat(3,44px);gap:4px;margin:6px 0}
  .rtvi .rtdkpil button{min-width:44px;min-height:44px;padding:0;font-size:var(--sg-fs-ikon)}
  .rtvi select{min-height:44px;max-width:100%}
  .rtvi label.rtrad{display:flex;align-items:center;gap:8px;min-height:44px;flex-wrap:nowrap;font-weight:inherit}
  .rtvi label.rtrad span{flex:1}
`;

// ---------- affina matriser [a, b, c, d, e, f]: (x, y) → (a·x + c·y + e, b·x + d·y + f) ----------
const ID = [1, 0, 0, 1, 0, 0];
const mul = (A, B) => [A[0] * B[0] + A[2] * B[1], A[1] * B[0] + A[3] * B[1], A[0] * B[2] + A[2] * B[3], A[1] * B[2] + A[3] * B[3], A[0] * B[4] + A[2] * B[5] + A[4], A[1] * B[4] + A[3] * B[5] + A[5]];
const app = (M, x, y) => [M[0] * x + M[2] * y + M[4], M[1] * x + M[3] * y + M[5]];
const flytt = (x, y) => [1, 0, 0, 1, x, y];
const vrid = (g) => { const c = Math.cos(g * VINKEL), s = Math.sin(g * VINKEL); return [c, s, -s, c, 0, 0]; };
const ok = (...v) => v.every(Number.isFinite);

function nySamling() { return { seg: [], bagar: 0, ovrigt: 0, block: 0, forManga: false }; }
function linje(ut, M, x1, y1, x2, y2) {
  if (!ok(x1, y1, x2, y2)) return;
  if (ut.seg.length >= MAXLINJER) { ut.forManga = true; return; }
  const a = app(M, x1, y1), b = app(M, x2, y2); ut.seg.push([a[0], a[1], b[0], b[1]]);
}
function kedja(ut, M, P, sluten) {
  for (let i = 1; i < P.length; i++) linje(ut, M, P[i - 1][0], P[i - 1][1], P[i][0], P[i][1]);
  if (sluten && P.length > 2) linje(ut, M, P[P.length - 1][0], P[P.length - 1][1], P[0][0], P[0][1]);
}

// ---------- DXF (ASCII) ----------
export function lasDxf(text) {
  const t = String(text);
  if (/^AutoCAD Binary DXF/.test(t)) throw new Error("filen är en binär DXF. Spara den som ASCII-DXF i ritprogrammet");
  const r = t.split(/\r?\n/), P = [];
  for (let i = 0; i + 1 < r.length; i += 2) P.push([r[i].trim(), r[i + 1].trim()]);
  let sek = "", enhet = null, blk = null; const block = {}, topp = [];
  for (let i = 0; i < P.length; i++) {
    const [k, v] = P[i];
    if (k !== "0") {
      if (sek === "HEADER" && k === "9" && v === "$INSUNITS" && P[i + 1] && P[i + 1][0] === "70") enhet = ENHET_DXF[Number(P[i + 1][1])] || null;
      continue;
    }
    if (v === "SECTION") { sek = P[i + 1] && P[i + 1][0] === "2" ? P[i + 1][1] : ""; continue; }
    if (v === "ENDSEC") { sek = ""; continue; }
    if (sek !== "ENTITIES" && sek !== "BLOCKS") continue;
    const g = []; let j = i + 1;
    for (; j < P.length && P[j][0] !== "0"; j++) g.push(P[j]);
    const e = { typ: v, g };
    if (sek === "BLOCKS") {
      if (v === "BLOCK") { blk = { namn: hamta(g, "2", ""), bas: [num(g, "10"), num(g, "20")], lista: [] }; if (blk.namn) block[blk.namn] = blk; }
      else if (v === "ENDBLK") blk = null;
      else if (blk) blk.lista.push(e);
    } else topp.push(e);
    i = j - 1;
  }
  if (!sek && !topp.length && !Object.keys(block).length && !/SECTION/.test(t)) throw new Error("filen är ingen DXF-fil");
  const ut = nySamling();
  dxfLista(topp, ID, 0, block, ut);
  return Object.assign(ut, { enhet, yUpp: true });
}
const hamta = (g, k, std) => { const x = g.find((q) => q[0] === k); return x ? x[1] : std; };
const num = (g, k, std = 0) => { const n = Number(hamta(g, k, "")); return hamta(g, k, null) === null || !Number.isFinite(n) ? std : n; };
function dxfLista(L, M, djup, block, ut) {
  for (let i = 0; i < L.length; i++) {
    const e = L[i], g = e.g;
    if (num(g, "67") === 1) continue;   // pappersrymden (ritningsramen), inte själva planen
    switch (e.typ) {
      case "LINE": linje(ut, M, num(g, "10", NaN), num(g, "20", NaN), num(g, "11", NaN), num(g, "21", NaN)); break;
      case "LWPOLYLINE": {
        const P = []; let x = null;
        for (const [k, v] of g) { if (k === "10") x = Number(v); else if (k === "20" && x !== null) { P.push([x, Number(v)]); x = null; } else if (k === "42" && Number(v)) ut.bagar++; }
        kedja(ut, M, P, (num(g, "70") & 1) === 1); break;
      }
      case "POLYLINE": {
        const fl = num(g, "70"), P = [];
        while (i + 1 < L.length && L[i + 1].typ === "VERTEX") { i++; P.push([num(L[i].g, "10", NaN), num(L[i].g, "20", NaN)]); }
        if (i + 1 < L.length && L[i + 1].typ === "SEQEND") i++;
        if (!(fl & (16 | 64))) kedja(ut, M, P, (fl & 1) === 1);   // 16/64 = 3D-nät, inget planritat
        break;
      }
      case "INSERT": {
        const b = block[hamta(g, "2", "")];
        if (!b || djup >= MAXDJUP) { ut.block++; break; }
        const sx = num(g, "41", 1), sy = num(g, "42", 1);
        const T = mul(mul(mul(flytt(num(g, "10"), num(g, "20")), vrid(num(g, "50"))), [sx, 0, 0, sy, 0, 0]), flytt(-b.bas[0], -b.bas[1]));
        dxfLista(b.lista, mul(M, T), djup + 1, block, ut); break;
      }
      case "ARC": case "CIRCLE": case "ELLIPSE": case "SPLINE": ut.bagar++; break;
      default: ut.ovrigt++;
    }
  }
}

// ---------- SVG ----------
const SVG_HOPPA = new Set(["defs", "symbol", "clippath", "mask", "pattern", "marker", "text", "title", "desc", "metadata", "style", "script", "image", "foreignobject", "lineargradient", "radialgradient", "filter"]);
export function lasSvg(text) {
  if (typeof DOMParser === "undefined") throw new Error("webbläsaren kan inte läsa SVG");
  return lasSvgDok(new DOMParser().parseFromString(String(text), "image/svg+xml"));   // inert dokument: inga skript körs
}
export function lasSvgDok(doc) {
  const rot = doc && doc.documentElement;
  if (!rot || String(rot.localName || rot.nodeName).toLowerCase() !== "svg" || doc.getElementsByTagName("parsererror").length) throw new Error("filen är ingen giltig SVG-fil");
  const ut = nySamling();
  svgNod(rot, ID, ut);
  return Object.assign(ut, { enhet: null, yUpp: false });
}
function transform(s) {
  let M = ID; const re = /(matrix|translate|scale|rotate|skewX|skewY)\s*\(([^)]*)\)/g; let m;
  while ((m = re.exec(String(s || "")))) {
    const v = (m[2].match(/-?(?:\d*\.\d+|\d+\.?)(?:e[-+]?\d+)?/gi) || []).map(Number);
    let T = ID;
    if (m[1] === "matrix" && v.length === 6) T = v;
    else if (m[1] === "translate") T = flytt(v[0] || 0, v[1] || 0);
    else if (m[1] === "scale") T = [v[0] ?? 1, 0, 0, v.length > 1 ? v[1] : (v[0] ?? 1), 0, 0];
    else if (m[1] === "rotate") T = v.length >= 3 ? mul(mul(flytt(v[1], v[2]), vrid(v[0])), flytt(-v[1], -v[2])) : vrid(v[0] || 0);
    else if (m[1] === "skewX") T = [1, 0, Math.tan((v[0] || 0) * VINKEL), 1, 0, 0];
    else if (m[1] === "skewY") T = [1, Math.tan((v[0] || 0) * VINKEL), 0, 1, 0, 0];
    M = mul(M, T);
  }
  return M;
}
const dold = (el) => el.getAttribute("display") === "none" || el.getAttribute("visibility") === "hidden" || /(^|;)\s*display\s*:\s*none/.test(el.getAttribute("style") || "");
const at = (el, n) => Number(el.getAttribute(n) || 0);
function svgNod(el, M0, ut) {
  for (const c of Array.from(el.children || [])) {
    const n = String(c.localName || c.nodeName).toLowerCase();
    if (SVG_HOPPA.has(n) || dold(c)) continue;
    let M = mul(M0, transform(c.getAttribute("transform")));
    if (n === "svg") M = mul(M, flytt(at(c, "x"), at(c, "y")));
    if (n === "line") linje(ut, M, at(c, "x1"), at(c, "y1"), at(c, "x2"), at(c, "y2"));
    else if (n === "polyline" || n === "polygon") {
      const v = (String(c.getAttribute("points") || "").match(/-?(?:\d*\.\d+|\d+\.?)(?:e[-+]?\d+)?/gi) || []).map(Number), P = [];
      for (let i = 0; i + 1 < v.length; i += 2) P.push([v[i], v[i + 1]]);
      kedja(ut, M, P, n === "polygon");
    } else if (n === "rect") {
      const x = at(c, "x"), y = at(c, "y"), w = at(c, "width"), h = at(c, "height");
      if (w > 0 && h > 0) kedja(ut, M, [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], true);
    } else if (n === "path") svgVag(c.getAttribute("d"), M, ut);
    else if (n === "circle" || n === "ellipse") ut.bagar++;
    else if (n === "use") ut.block++;
    else if (n === "g" || n === "a" || n === "svg" || n === "switch") svgNod(c, M, ut);
    else ut.ovrigt++;
  }
}
const ANTAL = { m: 2, l: 2, h: 1, v: 1, z: 0, c: 6, s: 4, q: 4, t: 2, a: 7 };
function svgVag(d, M, ut) {
  const tok = String(d || "").match(/[MmLlHhVvZzCcSsQqTtAa]|-?(?:\d*\.\d+|\d+\.?)(?:e[-+]?\d+)?/gi) || [];
  let i = 0, cmd = "", x = 0, y = 0, sx = 0, sy = 0;
  while (i < tok.length) {
    if (/[a-z]/i.test(tok[i])) cmd = tok[i++];
    else if (!cmd) return;
    const lc = cmd.toLowerCase(), rel = cmd !== cmd.toUpperCase(), n = ANTAL[lc];
    if (lc === "z") { linje(ut, M, x, y, sx, sy); x = sx; y = sy; if (i < tok.length && !/[a-z]/i.test(tok[i])) return; continue; }
    const v = tok.slice(i, i + n).map(Number); if (v.length < n || v.some((q) => !Number.isFinite(q))) return; i += n;
    let nx = x, ny = y;
    if (lc === "h") nx = rel ? x + v[0] : v[0];
    else if (lc === "v") ny = rel ? y + v[0] : v[0];
    else { nx = (rel ? x : 0) + v[n - 2]; ny = (rel ? y : 0) + v[n - 1]; }
    if (lc === "m") { sx = nx; sy = ny; cmd = rel ? "l" : "L"; }   // fler par efter M är linjer
    else if (lc === "l" || lc === "h" || lc === "v") linje(ut, M, x, y, nx, ny);
    else ut.bagar++;   // kurvor och bågar: dörrarnas slag m.m., bara pennan flyttas
    x = nx; y = ny;
  }
}

// ---------- skala och väggar ----------
export function ram(seg) {
  let b = [Infinity, Infinity, -Infinity, -Infinity];
  for (const s of seg) b = [Math.min(b[0], s[0], s[2]), Math.min(b[1], s[1], s[3]), Math.max(b[2], s[0], s[2]), Math.max(b[3], s[1], s[3])];
  return b;
}
export function gissaSkala(seg, enhet) {
  if (enhet) return { s: enhet, fran: "fil" };
  const b = ram(seg), w = Math.max(b[2] - b[0], b[3] - b[1]);
  for (const s of [0.001, 0.01, 1]) if (w * s >= 4 && w * s <= 60) return { s, fran: "gissad" };
  return { s: w > 0 ? 12 / w : 1, fran: "gissad" };
}

// seg i filens enheter → väggar i meter (x öster, z söder). s = meter per enhet; yUpp = filens y pekar uppåt (DXF).
export function tillVaggar(seg, s, yUpp) {
  const L = [];
  for (const q of seg) {
    const a = [q[0] * s, (yUpp ? -q[1] : q[1]) * s], b = [q[2] * s, (yUpp ? -q[3] : q[3]) * s];
    if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.05) continue;
    let th = Math.atan2(b[1] - a[1], b[0] - a[0]); if (th < 0) th += Math.PI; if (th > Math.PI - VINKEL) th -= Math.PI;
    L.push({ th, a, b });
  }
  L.sort((p, q) => p.th - q.th);
  const grupper = [];
  for (const l of L) { const g = grupper[grupper.length - 1]; if (g && l.th - g[g.length - 1].th < VINKEL) g.push(l); else grupper.push([l]); }
  const vaggar = [], enkla = [];
  for (const g of grupper) {
    const th = g.reduce((s_, l) => s_ + l.th, 0) / g.length, u = [Math.cos(th), Math.sin(th)], n = [-u[1], u[0]];
    const pr = (p) => [p[0] * u[0] + p[1] * u[1], p[0] * n[0] + p[1] * n[1]];
    // 1) samma linje: sortera på avstånd c, slå ihop intervall som rör vid varandra
    const R = g.map((l) => { const A = pr(l.a), B = pr(l.b); return { c: (A[1] + B[1]) / 2, s0: Math.min(A[0], B[0]), s1: Math.max(A[0], B[0]) }; }).sort((p, q) => p.c - q.c);
    const lin = [];
    for (let i = 0; i < R.length;) {
      let j = i; while (j + 1 < R.length && R[j + 1].c - R[i].c < 0.015) j++;
      const del = R.slice(i, j + 1).sort((p, q) => p.s0 - q.s0), c = del.reduce((s_, r) => s_ + r.c, 0) / del.length;
      let cur = null; const iv = [];
      for (const r of del) { if (cur && r.s0 <= cur[1] + 0.01) cur[1] = Math.max(cur[1], r.s1); else { cur = [r.s0, r.s1]; iv.push(cur); } }
      lin.push({ c, iv }); i = j + 1;
    }
    // 2) par: två linjer 4–50 cm isär blir en vägg över den del där de går bredvid varandra; tunnast först
    const par = [];
    for (let i = 0; i < lin.length; i++) for (let j = i + 1; j < lin.length; j++) { const d = lin[j].c - lin[i].c; if (d > 0.5) break; if (d >= 0.04) par.push([d, i, j]); }
    par.sort((p, q) => p[0] - q[0]);
    const delar = [];
    for (const [d, i, j] of par) {
      const ny = [];
      for (const A of lin[i].iv) for (const B of lin[j].iv) {
        const s0 = Math.max(A[0], B[0]), s1 = Math.min(A[1], B[1]);
        if (s1 - s0 >= 0.2) ny.push([s0, s1]);
      }
      if (!ny.length) continue;
      for (const [s0, s1] of ny) { delar.push({ c: (lin[i].c + lin[j].c) / 2, t: d, s0, s1 }); lin[i].iv = minus(lin[i].iv, s0, s1); lin[j].iv = minus(lin[j].iv, s0, s1); }
    }
    // 3) väggbitar på samma mittlinje och med samma tjocklek med glipa ≤ 0,5 m (en tvärvägg) blir en vägg
    delar.sort((p, q) => p.c - q.c || p.t - q.t || p.s0 - q.s0);
    for (let i = 0; i < delar.length;) {
      let j = i; while (j + 1 < delar.length && delar[j + 1].c - delar[i].c < 0.02 && Math.abs(delar[j + 1].t - delar[i].t) < 0.02) j++;
      let cur = null;
      for (const p of delar.slice(i, j + 1).sort((x, y) => x.s0 - y.s0)) {
        if (cur && p.s0 <= cur.s1 + Math.max(0.05, Math.min(0.5, cur.t * 2 + 0.05))) cur.s1 = Math.max(cur.s1, p.s1);
        else { cur = { c: p.c, t: p.t, s0: p.s0, s1: p.s1 }; vaggar.push(Object.assign(cur, { u, n })); }
      }
      i = j + 1;
    }
    for (const l of lin) for (const [s0, s1] of l.iv) if (s1 - s0 > 0.5) enkla.push({ c: l.c, t: 0, s0, s1, u, n });
  }
  const pt = (w, s_) => [w.u[0] * s_ + w.n[0] * w.c, w.u[1] * s_ + w.n[1] * w.c];
  const ut = vaggar.map((w) => ({ a: pt(w, w.s0), b: pt(w, w.s1), t: cm(Math.min(1, Math.max(0.05, w.t))), par: true }));
  hornSnapp(ut);
  for (const w of enkla) ut.push({ a: pt(w, w.s0), b: pt(w, w.s1), t: 0, par: false });
  const R = ut.map((w) => ({ a: [cm(w.a[0]), cm(w.a[1])], b: [cm(w.b[0]), cm(w.b[1])], t: w.t, par: w.par }));
  const E = [];   // väggändar som skiljer högst 1,5 cm efter avrundningen blir samma punkt (hörnen sluts)
  for (const w of R) if (w.par) for (const k of ["a", "b"]) { const q = E.find((p) => Math.abs(p[0] - w[k][0]) <= 0.015 && Math.abs(p[1] - w[k][1]) <= 0.015); if (q) w[k] = q.slice(); else E.push(w[k]); }
  return R.filter((w) => Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]) >= 0.1);
}
function minus(iv, s0, s1) {
  const ut = [];
  for (const [a, b] of iv) { if (b <= s0 || a >= s1) ut.push([a, b]); else { if (a < s0) ut.push([a, s0]); if (b > s1) ut.push([s1, b]); } }
  return ut;
}
// en väggände som slutar högst (egen + andras tjocklek) från en tvärgående väggs mittlinje flyttas till den (L- och T-hörn)
function hornSnapp(W) {
  for (const w of W) for (const k of ["a", "b"]) {
    const P = w[k], Q = k === "a" ? w.b : w.a, d = [P[0] - Q[0], P[1] - Q[1]], L = Math.hypot(d[0], d[1]); if (L < 0.1) continue;
    const u = [d[0] / L, d[1] / L]; let bast = null;
    for (const v of W) {
      if (v === w) continue;
      const e = [v.b[0] - v.a[0], v.b[1] - v.a[1]], M = Math.hypot(e[0], e[1]); if (M < 0.1) continue;
      const den = u[0] * e[1] - u[1] * e[0]; if (Math.abs(den) / M < Math.sin(10 * VINKEL)) continue;   // nästan parallella
      const r = [v.a[0] - P[0], v.a[1] - P[1]], tt = (r[0] * e[1] - r[1] * e[0]) / den, ss = (r[0] * u[1] - r[1] * u[0]) / den;
      const gr = w.t / 2 + v.t + 0.03;
      if (Math.abs(tt) > gr || ss * M < -v.t || ss * M > M + v.t || L + tt < 0.1) continue;
      if (!bast || Math.abs(tt) < Math.abs(bast)) bast = tt;
    }
    if (bast !== null) w[k] = [P[0] + u[0] * bast, P[1] + u[1] * bast];
  }
}

// ---------- husritarens del ----------
export const viMetoder = {
  viAktuell() { const d = this.vi; return d && d.van === this.van ? d : null; },
  viBygg(d) {   // förslagen ur filen vid aktuell skala, vridning, spegling och mitt
    const R = tillVaggar(d.seg, d.skala, d.yUpp);
    const P = R.flatMap((w) => [w.a, w.b]), xs = P.map((q) => q[0]), zs = P.map((q) => q[1]);
    const c0 = P.length ? [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...zs) + Math.max(...zs)) / 2] : [0, 0];
    const tr = (q) => { let x = q[0] - c0[0], z = q[1] - c0[1]; if (d.spegel) x = -x; for (let i = 0; i < d.rot; i++) [x, z] = [-z, x]; return [cm(x + d.mitt[0]), cm(z + d.mitt[1])]; };
    d.lista = R.map((w) => ({ a: tr(w.a), b: tr(w.b), t: w.t, par: w.par }));
    const rb = ram(d.seg); d.bredd = (rb[2] - rb[0]) * d.skala; d.djup = (rb[3] - rb[1]) * d.skala;   // filens yttermått (alla linjer), inte mittlinjerna: skalan blir exakt
    d.utanfor = d.lista.some((w) => [...w.a, ...w.b].some((v) => Math.abs(v) > GRANS.koord));
  },
  viValda(d) { const harPar = d.lista.some((w) => w.par); return d.lista.filter((w) => w.par || d.enkla || !harPar); },
  async viLas(inp) {
    const fil = inp.files && inp.files[0]; if (!fil) return;
    const knapp = this.dlg.querySelector('[data-rt="vivalj"]');
    try {
      if (/\.dwg$/i.test(fil.name)) throw new Error("DWG går inte att läsa. Exportera ritningen som DXF eller SVG i ritprogrammet");
      if (fil.size > MAXBYTE) throw new Error("filen är större än 15 MB");
      const text = await fil.text(), svg = /\.svg$/i.test(fil.name) || (!/\.dxf$/i.test(fil.name) && /^\s*(<\?xml|<svg|<!--)/i.test(text));
      const r = svg ? lasSvg(text) : lasDxf(text);
      if (!r.seg.length) throw new Error("hittade inga raka linjer");
      const sk = gissaSkala(r.seg, r.enhet), hn = this.horn(false);
      let mitt = [this.vy.cx, this.vy.cz];
      if (hn.length > 1) { const xs = hn.map((q) => q[0]), zs = hn.map((q) => q[1]); mitt = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...zs) + Math.max(...zs)) / 2]; }
      const d = { van: this.van, namn: fil.name.slice(0, 80), seg: r.seg, yUpp: r.yUpp, enhet: r.enhet, skala: sk.s, fran: sk.fran, rot: 0, spegel: false, mitt: mitt.map((v) => Math.round(v * 10) / 10), enkla: false, info: r };
      this.viBygg(d);
      if (!d.lista.length) throw new Error("linjerna är för korta för att bli väggar. Kontrollera skalan i ritprogrammet");
      this.vi = d; this.viVisa(); this.ritaVi(); this.rita();
      const np = d.lista.filter((w) => w.par).length, ne = d.lista.length - np;
      const hopp = [r.bagar ? `${r.bagar} bågar` : "", r.block ? `${r.block} block` : "", r.ovrigt ? `${r.ovrigt} text, mått och annat` : ""].filter(Boolean).join(", ");
      this.meddela(`${fil.name}: ${np ? `${np} väggar ur dubbla linjer` : "inga dubbla linjer"}${ne ? ` och ${ne} enkla linjer` : ""} visas streckade. Kontrollera ritningens bredd (${m2(d.bredd)} m)${hopp ? `. Hoppade över ${hopp}` : ""}${r.forManga ? `. Filen har fler än ${MAXLINJER} linjer; resten lästes inte` : ""}.`);
      const f = this.dlg.querySelector("#rtvib"); if (f) f.focus();
    } catch (e) {
      this.meddela(`Kunde inte läsa ${fil.name}: ${e && e.message ? e.message : "fel"}.`, true);
      if (knapp) knapp.focus();
    }
  },
  viVisa() {   // vyn ramar in förslagen
    const d = this.viAktuell(); if (!d || !d.lista.length || !this.cv) return;
    const P = d.lista.flatMap((w) => [w.a, w.b]), xs = P.map((q) => q[0]), zs = P.map((q) => q[1]), s = this.storlek();
    const b = [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)], bw = Math.max(4, b[2] - b[0]) + 2, bh = Math.max(4, b[3] - b[1]) + 2;
    this.vy = { s: Math.max(8, Math.min(400, Math.min(s.w / bw, s.h / bh))), cx: (b[0] + b[2]) / 2, cz: (b[1] + b[3]) / 2 };
  },
  ritaVi() {
    const fs = this.dlg && this.dlg.querySelector(".rtvi"); if (!fs) return;
    const d = this.viAktuell(), inp = `<input type="file" id="rtvif" accept=".svg,.dxf,image/svg+xml,image/vnd.dxf,application/dxf" hidden>`;
    if (!d) {
      fs.innerHTML = `<legend>Väggar ur en ritningsfil</legend>
        <p class="rthj">Har du planritningen som SVG eller DXF, från ett ritprogram, arkitekten eller mäklaren? Ritaren läser linjerna och föreslår väggar. Dubbla linjer blir väggar med rätt tjocklek.</p>
        <div class="rtrad"><button type="button" class="rtk" data-rt="vivalj">Välj SVG- eller DXF-fil</button>${inp}</div>
        <p class="rthj">Filen läses bara här i webbläsaren och sparas inte. En bild eller PDF lägger du i stället som underlag ovan.</p>`;
      return;
    }
    const V = this.viValda(d), np = d.lista.filter((w) => w.par).length, ne = d.lista.length - np, st = STEG[this.viSteg || 0];
    const lang = d.lista.reduce((m, w) => Math.max(m, Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1])), 0);
    const plats = Math.max(0, GRANS.vaggar - this.plan.vaggar.length);
    const pil = (dx, dz, t, txt) => `<button type="button" class="rtk" data-rt="vipil" data-dx="${dx}" data-dz="${dz}" aria-label="Flytta förslagen ${t} ${tal(st * 100, 0)} cm">${txt}</button>`;
    fs.innerHTML = `<legend>Väggar ur ${esc(d.namn)}</legend>
      <p class="rthj">${np ? `${np === 1 ? "En vägg" : np + " väggar"} ur dubbla linjer` : "Inga dubbla linjer: varje linje är ett eget förslag"}${np && ne ? `, ${ne} enkla linjer` : ""}. Förslagen är streckade i ritningen på ${esc(this.vanNamn(this.van).toLowerCase())}: ${m2(d.bredd)} × ${m2(d.djup)} m, längsta väggen ${m2(lang)} m.</p>
      <div class="rtpar"><label for="rtvib">Ritningens bredd i verkligheten (m)<input id="rtvib" data-vi="bredd" inputmode="decimal" value="${esc(m2(d.bredd))}" autocomplete="off" aria-describedby="rtvibh"></label></div>
      <p class="rthj" id="rtvibh">${d.fran === "fil" ? `Skalan kommer från filen (${esc(ENHET_NAMN[d.enhet] || "enheten")}).` : "Skalan är gissad. Skriv ritningens yttermått från vänster till höger, till exempel från mäklarens ritning, eller jämför längsta väggen med ett mått du vet."}${d.utanfor ? " Ritningen blir för stor: minska bredden." : ""}</p>
      ${np && ne ? `<label class="rtrad" for="rtvie"><input type="checkbox" id="rtvie" data-vi="enkla"${d.enkla ? " checked" : ""}><span>Ta med ${ne === 1 ? "den enkla linjen" : `de ${ne} enkla linjerna`} (möbler, mått eller väggar ritade med en linje)</span></label>` : ""}
      <p class="rthj">Ligger ritningen fel? Vrid, spegla eller flytta alla förslag på en gång.</p>
      <div class="rtrad"><button type="button" class="rtk" data-rt="vivrid">Vrid 90°</button><button type="button" class="rtk" data-rt="vispegla">Spegla höger–vänster</button>
        <label for="rtvis">Steg <select id="rtvis" data-vi="steg">${STEG.map((s, i) => `<option value="${i}"${i === (this.viSteg || 0) ? " selected" : ""}>${tal(s * 100, 0)} cm</option>`).join("")}</select></label></div>
      <div class="rtdkpil" role="group" aria-label="Flytta förslagen"><span></span>${pil(0, -1, "uppåt", "↑")}<span></span>${pil(-1, 0, "åt vänster", "←")}<span></span>${pil(1, 0, "åt höger", "→")}<span></span>${pil(0, 1, "nedåt", "↓")}<span></span></div>
      <div class="rtrad"><button type="button" class="rtk" data-rt="vianv"${V.length && !d.utanfor ? "" : ' aria-disabled="true"'}>Använd ${V.length > plats ? `${plats} av ${V.length}` : V.length} ${V.length === 1 ? "vägg" : "väggar"}</button><button type="button" class="rtk" data-rt="vinej">Inte nu</button>${inp}</div>`;
  },
  viAndra(t) {   // change på fält med data-vi och filvalet; true = hanterad
    if (t.id === "rtvif") { this.viLas(t); return true; }
    const f = t.dataset && t.dataset.vi; if (f == null) return false;
    const d = this.viAktuell(); if (!d) return true;
    if (f === "steg") { this.viSteg = Math.max(0, Math.min(STEG.length - 1, Number(t.value) || 0)); this.ritaVi(); this.viFokus("#rtvis"); return true; }
    if (f === "enkla") { d.enkla = t.checked; this.ritaVi(); this.rita(); this.viFokus("#rtvie"); return true; }
    if (f === "bredd") {
      const v = Number(String(t.value).replace(",", ".").replace(/[^\d.]/g, ""));
      if (!(v >= 0.5 && v <= 300) || !(d.bredd > 0)) { this.meddela("Skriv bredden i meter, mellan 0,5 och 300.", true); return true; }
      d.skala *= v / d.bredd; d.fran = "angiven"; this.viBygg(d); this.viVisa(); this.ritaVi(); this.rita(); this.viFokus("#rtvib");
      this.meddela(`Skalan ändrad: ritningen är ${m2(d.bredd)} × ${m2(d.djup)} m.`);
      return true;
    }
    return true;
  },
  viKlick(a, el) {   // knappar med data-rt="vi…"; true = hanterad
    if (!a.startsWith("vi")) return false;
    if (a === "vivalj") { const f = this.dlg.querySelector("#rtvif"); if (f) { f.value = ""; f.click(); } return true; }
    if (a === "vinej") { this.vi = null; this.ritaVi(); this.rita(); this.meddela("Förslagen från ritningsfilen är borttagna."); this.viFokus('[data-rt="vivalj"]'); return true; }
    const d = this.viAktuell(); if (!d) return true;
    const st = STEG[this.viSteg || 0];
    if (a === "vipil" && el) { d.mitt = [cm(d.mitt[0] + Number(el.dataset.dx) * st), cm(d.mitt[1] + Number(el.dataset.dz) * st)]; this.viBygg(d); this.ritaVi(); this.rita(); this.viFokus(`.rtvi [data-rt="vipil"][data-dx="${el.dataset.dx}"][data-dz="${el.dataset.dz}"]`); return true; }
    if (a === "vivrid") { d.rot = (d.rot + 1) % 4; this.viBygg(d); this.viVisa(); this.ritaVi(); this.rita(); this.viFokus('[data-rt="vivrid"]'); this.meddela("Förslagen vridna 90° medurs."); return true; }
    if (a === "vispegla") { d.spegel = !d.spegel; this.viBygg(d); this.ritaVi(); this.rita(); this.viFokus('[data-rt="vispegla"]'); this.meddela("Förslagen speglade höger–vänster."); return true; }
    if (a === "vianv") {
      if (d.utanfor) { this.meddela("Ritningen blir för stor. Minska bredden först.", true); return true; }
      const V = this.viValda(d).slice().sort((p, q) => Math.hypot(q.b[0] - q.a[0], q.b[1] - q.a[1]) - Math.hypot(p.b[0] - p.a[0], p.b[1] - p.a[1]));
      if (!V.length) { this.meddela("Inga förslag är valda.", true); return true; }
      const plats = GRANS.vaggar - this.plan.vaggar.length;
      if (plats <= 0) { this.meddela(`Ritningen har redan ${GRANS.vaggar} väggar, som är högst.`, true); return true; }
      this.fore(); let n = 0;
      for (const w of V.slice(0, plats)) if (this.laggVagg(w.a, w.b, w.t || undefined)) n++;
      this.vi = null; this.efter("");
      this.meddela(`${n === 1 ? "En vägg" : n + " väggar"} tillagda från ${d.namn}${V.length > n ? `, ${V.length - n} fick inte plats (högst ${GRANS.vaggar})` : ""}. Ångra tar bort dem. Lägg sedan till rummen, till exempel med Förslag på rum.`);
      this.viFokus('[data-rt="vivalj"]');
      return true;
    }
    return true;
  },
  viFokus(sel) { const b = this.dlg && this.dlg.querySelector(sel); if (b) b.focus(); },
  ritaViMark(x, etikett) {   // streckade förslag: väggar blå med tjocklek, enkla linjer tunna (grå om de inte tas med)
    const d = this.viAktuell(); if (!d) return;
    const med = new Set(this.viValda(d)), s = this.vy.s;
    for (const w of d.lista) {
      const [ax, ay] = this.tillSk(w.a), [bx, by] = this.tillSk(w.b), m = med.has(w);
      x.setLineDash(w.par ? [10, 5] : [4, 6]); x.strokeStyle = m ? "#7fd8ff" : "#8a93a8";
      x.lineWidth = w.par ? Math.max(2.5, w.t * s) : m ? 2 : 1.5;
      x.beginPath(); x.moveTo(ax, ay); x.lineTo(bx, by); x.stroke();
    }
    x.setLineDash([]);
    const P = d.lista.flatMap((w) => [w.a, w.b]); if (!P.length) return;
    const top = this.tillSk([P.reduce((v, q) => v + q[0], 0) / P.length, Math.min(...P.map((q) => q[1]))]);
    x.textAlign = "center"; etikett(d.namn, top[0], top[1] - 14, "#7fd8ff");
  },
};
