// LG-9 (UD-PV3 del 2, PLAN-LAGENHET): väggar ur en ritningsfil (SVG eller DXF) i husritaren. Bara admin (ritaren).
// Läser raka linjer – SVG: line, polyline, polygon, rect, path (raka delar), med transform; DXF: LINE, LWPOLYLINE, POLYLINE
// och INSERT av block – räknar om till meter (DXF: $INSUNITS, annars gissad; admin anger ritningens verkliga bredd),
// slår ihop linjer på samma linje och gör två parallella linjer 4–50 cm isär till en vägg med den tjockleken. Ändarna
// dras till närmaste tvärgående väggs mittlinje (L- och T-hörn). Ensamma linjer (möbler, mått eller väggar ritade med en
// linje) är egna förslag som admin kan ta med. Bågar (dörrarnas slag), text och mått hoppas över.
// Inget skrivs förrän admin väljer Använd; då blir förslagen vanliga väggar (laggVagg) med ångra. Filen lämnar aldrig webbläsaren.
import { esc, number } from "../oversikt.js";
import { LIMIT } from "./planbygge.js";

const m2 = (v) => number(v, 2);
const cm = (v) => Math.round(Math.round(v * 1e4) / 100) / 100;   // via 0,1 mm: 0,075 avrundas lika i båda ändar
const STEP = [0.1, 0.5, 1];
const MAXLINJER = 20000, MAXDJUP = 6, MAXBYTE = 15e6;
const ANGLE = Math.PI / 180;                                    // 1°: samma riktning
const DEVICE_DXF = { 1: 0.0254, 2: 0.3048, 4: 0.001, 5: 0.01, 6: 1, 14: 0.1 };   // $INSUNITS → meter per enhet
const DEVICE_NAME = { 0.0254: "tum", 0.3048: "fot", 0.001: "millimeter", 0.01: "centimeter", 1: "meter", 0.1: "decimeter" };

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
const move = (x, y) => [1, 0, 0, 1, x, y];
const turn = (g) => { const c = Math.cos(g * ANGLE), s = Math.sin(g * ANGLE); return [c, s, -s, c, 0, 0]; };
const ok = (...v) => v.every(Number.isFinite);

function newCollection() { return { seg: [], arcs: 0, other: 0, block: 0, forMany: false }; }
function line(out, M, x1, y1, x2, y2) {
  if (!ok(x1, y1, x2, y2)) return;
  if (out.seg.length >= MAXLINJER) { out.forMany = true; return; }
  const a = app(M, x1, y1), b = app(M, x2, y2); out.seg.push([a[0], a[1], b[0], b[1]]);
}
function chain(out, M, P, closed) {
  for (let i = 1; i < P.length; i++) line(out, M, P[i - 1][0], P[i - 1][1], P[i][0], P[i][1]);
  if (closed && P.length > 2) line(out, M, P[P.length - 1][0], P[P.length - 1][1], P[0][0], P[0][1]);
}

// ---------- DXF (ASCII) ----------
export function readDxf(text) {
  const t = String(text);
  if (/^AutoCAD Binary DXF/.test(t)) throw new Error("filen är en binär DXF. Spara den som ASCII-DXF i ritprogrammet");
  const r = t.split(/\r?\n/), P = [];
  for (let i = 0; i + 1 < r.length; i += 2) P.push([r[i].trim(), r[i + 1].trim()]);
  let sek = "", device = null, blk = null; const block = {}, peak = [];
  for (let i = 0; i < P.length; i++) {
    const [k, v] = P[i];
    if (k !== "0") {
      if (sek === "HEADER" && k === "9" && v === "$INSUNITS" && P[i + 1] && P[i + 1][0] === "70") device = DEVICE_DXF[Number(P[i + 1][1])] || null;
      continue;
    }
    if (v === "SECTION") { sek = P[i + 1] && P[i + 1][0] === "2" ? P[i + 1][1] : ""; continue; }
    if (v === "ENDSEC") { sek = ""; continue; }
    if (sek !== "ENTITIES" && sek !== "BLOCKS") continue;
    const g = []; let j = i + 1;
    for (; j < P.length && P[j][0] !== "0"; j++) g.push(P[j]);
    const e = { type: v, g };
    if (sek === "BLOCKS") {
      if (v === "BLOCK") { blk = { nameLabel: retrieve(g, "2", ""), base: [num(g, "10"), num(g, "20")], itemList: [] }; if (blk.nameLabel) block[blk.nameLabel] = blk; }
      else if (v === "ENDBLK") blk = null;
      else if (blk) blk.itemList.push(e);
    } else peak.push(e);
    i = j - 1;
  }
  if (!sek && !peak.length && !Object.keys(block).length && !/SECTION/.test(t)) throw new Error("filen är ingen DXF-fil");
  const out = newCollection();
  dxfList(peak, ID, 0, block, out);
  return Object.assign(out, { device, yUp: true });
}
const retrieve = (g, k, std) => { const x = g.find((q) => q[0] === k); return x ? x[1] : std; };
const num = (g, k, std = 0) => { const n = Number(retrieve(g, k, "")); return retrieve(g, k, null) === null || !Number.isFinite(n) ? std : n; };
function dxfList(L, M, depth, block, out) {
  for (let i = 0; i < L.length; i++) {
    const e = L[i], g = e.g;
    if (num(g, "67") === 1) continue;   // pappersrymden (ritningsramen), inte själva planen
    switch (e.type) {
      case "LINE": line(out, M, num(g, "10", NaN), num(g, "20", NaN), num(g, "11", NaN), num(g, "21", NaN)); break;
      case "LWPOLYLINE": {
        const P = []; let x = null;
        for (const [k, v] of g) { if (k === "10") x = Number(v); else if (k === "20" && x !== null) { P.push([x, Number(v)]); x = null; } else if (k === "42" && Number(v)) out.arcs++; }
        chain(out, M, P, (num(g, "70") & 1) === 1); break;
      }
      case "POLYLINE": {
        const fl = num(g, "70"), P = [];
        while (i + 1 < L.length && L[i + 1].type === "VERTEX") { i++; P.push([num(L[i].g, "10", NaN), num(L[i].g, "20", NaN)]); }
        if (i + 1 < L.length && L[i + 1].type === "SEQEND") i++;
        if (!(fl & (16 | 64))) chain(out, M, P, (fl & 1) === 1);   // 16/64 = 3D-nät, inget planritat
        break;
      }
      case "INSERT": {
        const b = block[retrieve(g, "2", "")];
        if (!b || depth >= MAXDJUP) { out.block++; break; }
        const sx = num(g, "41", 1), sy = num(g, "42", 1);
        const T = mul(mul(mul(move(num(g, "10"), num(g, "20")), turn(num(g, "50"))), [sx, 0, 0, sy, 0, 0]), move(-b.base[0], -b.base[1]));
        dxfList(b.itemList, mul(M, T), depth + 1, block, out); break;
      }
      case "ARC": case "CIRCLE": case "ELLIPSE": case "SPLINE": out.arcs++; break;
      default: out.other++;
    }
  }
}

// ---------- SVG ----------
const SVG_SKIP = new Set(["defs", "symbol", "clippath", "mask", "pattern", "marker", "text", "title", "desc", "metadata", "style", "script", "image", "foreignobject", "lineargradient", "radialgradient", "filter"]);
export function readSvg(text) {
  if (typeof DOMParser === "undefined") throw new Error("webbläsaren kan inte läsa SVG");
  return readSvgDok(new DOMParser().parseFromString(String(text), "image/svg+xml"));   // inert dokument: inga skript körs
}
export function readSvgDok(doc) {
  const rotation = doc && doc.documentElement;
  if (!rotation || String(rotation.localName || rotation.nodeName).toLowerCase() !== "svg" || doc.getElementsByTagName("parsererror").length) throw new Error("filen är ingen giltig SVG-fil");
  const out = newCollection();
  svgNod(rotation, ID, out);
  return Object.assign(out, { device: null, yUp: false });
}
function transform(s) {
  let M = ID; const re = /(matrix|translate|scale|rotate|skewX|skewY)\s*\(([^)]*)\)/g; let m;
  while ((m = re.exec(String(s || "")))) {
    const v = (m[2].match(/-?(?:\d*\.\d+|\d+\.?)(?:e[-+]?\d+)?/gi) || []).map(Number);
    let T = ID;
    if (m[1] === "matrix" && v.length === 6) T = v;
    else if (m[1] === "translate") T = move(v[0] || 0, v[1] || 0);
    else if (m[1] === "scale") T = [v[0] ?? 1, 0, 0, v.length > 1 ? v[1] : (v[0] ?? 1), 0, 0];
    else if (m[1] === "rotate") T = v.length >= 3 ? mul(mul(move(v[1], v[2]), turn(v[0])), move(-v[1], -v[2])) : turn(v[0] || 0);
    else if (m[1] === "skewX") T = [1, 0, Math.tan((v[0] || 0) * ANGLE), 1, 0, 0];
    else if (m[1] === "skewY") T = [1, Math.tan((v[0] || 0) * ANGLE), 0, 1, 0, 0];
    M = mul(M, T);
  }
  return M;
}
const hidden = (el) => el.getAttribute("display") === "none" || el.getAttribute("visibility") === "hidden" || /(^|;)\s*display\s*:\s*none/.test(el.getAttribute("style") || "");
const at = (el, n) => Number(el.getAttribute(n) || 0);
function svgNod(el, M0, out) {
  for (const c of Array.from(el.children || [])) {
    const n = String(c.localName || c.nodeName).toLowerCase();
    if (SVG_SKIP.has(n) || hidden(c)) continue;
    let M = mul(M0, transform(c.getAttribute("transform")));
    if (n === "svg") M = mul(M, move(at(c, "x"), at(c, "y")));
    if (n === "line") line(out, M, at(c, "x1"), at(c, "y1"), at(c, "x2"), at(c, "y2"));
    else if (n === "polyline" || n === "polygon") {
      const v = (String(c.getAttribute("points") || "").match(/-?(?:\d*\.\d+|\d+\.?)(?:e[-+]?\d+)?/gi) || []).map(Number), P = [];
      for (let i = 0; i + 1 < v.length; i += 2) P.push([v[i], v[i + 1]]);
      chain(out, M, P, n === "polygon");
    } else if (n === "rect") {
      const x = at(c, "x"), y = at(c, "y"), w = at(c, "width"), h = at(c, "height");
      if (w > 0 && h > 0) chain(out, M, [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], true);
    } else if (n === "path") svgRoad(c.getAttribute("d"), M, out);
    else if (n === "circle" || n === "ellipse") out.arcs++;
    else if (n === "use") out.block++;
    else if (n === "g" || n === "a" || n === "svg" || n === "switch") svgNod(c, M, out);
    else out.other++;
  }
}
const COUNT = { m: 2, l: 2, h: 1, v: 1, z: 0, c: 6, s: 4, q: 4, t: 2, a: 7 };
function svgRoad(d, M, out) {
  const tok = String(d || "").match(/[MmLlHhVvZzCcSsQqTtAa]|-?(?:\d*\.\d+|\d+\.?)(?:e[-+]?\d+)?/gi) || [];
  let i = 0, cmd = "", x = 0, y = 0, sx = 0, sy = 0;
  while (i < tok.length) {
    if (/[a-z]/i.test(tok[i])) cmd = tok[i++];
    else if (!cmd) return;
    const lc = cmd.toLowerCase(), rel = cmd !== cmd.toUpperCase(), n = COUNT[lc];
    if (lc === "z") { line(out, M, x, y, sx, sy); x = sx; y = sy; if (i < tok.length && !/[a-z]/i.test(tok[i])) return; continue; }
    const v = tok.slice(i, i + n).map(Number); if (v.length < n || v.some((q) => !Number.isFinite(q))) return; i += n;
    let nx = x, fresh = y;
    if (lc === "h") nx = rel ? x + v[0] : v[0];
    else if (lc === "v") fresh = rel ? y + v[0] : v[0];
    else { nx = (rel ? x : 0) + v[n - 2]; fresh = (rel ? y : 0) + v[n - 1]; }
    if (lc === "m") { sx = nx; sy = fresh; cmd = rel ? "l" : "L"; }   // fler par efter M är linjer
    else if (lc === "l" || lc === "h" || lc === "v") line(out, M, x, y, nx, fresh);
    else out.arcs++;   // kurvor och bågar: dörrarnas slag m.m., bara pennan flyttas
    x = nx; y = fresh;
  }
}

// ---------- skala och väggar ----------
export function frame(seg) {
  let b = [Infinity, Infinity, -Infinity, -Infinity];
  for (const s of seg) b = [Math.min(b[0], s[0], s[2]), Math.min(b[1], s[1], s[3]), Math.max(b[2], s[0], s[2]), Math.max(b[3], s[1], s[3])];
  return b;
}
export function guessScale(seg, device) {
  if (device) return { s: device, from: "fil" };
  const b = frame(seg), w = Math.max(b[2] - b[0], b[3] - b[1]);
  for (const s of [0.001, 0.01, 1]) if (w * s >= 4 && w * s <= 60) return { s, from: "gissad" };
  return { s: w > 0 ? 12 / w : 1, from: "gissad" };
}

// seg i filens enheter → väggar i meter (x öster, z söder). s = meter per enhet; yUpp = filens y pekar uppåt (DXF).
export function toWalls(seg, s, yUp) {
  const L = [];
  for (const q of seg) {
    const a = [q[0] * s, (yUp ? -q[1] : q[1]) * s], b = [q[2] * s, (yUp ? -q[3] : q[3]) * s];
    if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.05) continue;
    let th = Math.atan2(b[1] - a[1], b[0] - a[0]); if (th < 0) th += Math.PI; if (th > Math.PI - ANGLE) th -= Math.PI;
    L.push({ th, a, b });
  }
  L.sort((p, q) => p.th - q.th);
  const groups = [];
  for (const l of L) { const g = groups[groups.length - 1]; if (g && l.th - g[g.length - 1].th < ANGLE) g.push(l); else groups.push([l]); }
  const wallList = [], simple = [];
  for (const g of groups) {
    const th = g.reduce((s_, l) => s_ + l.th, 0) / g.length, u = [Math.cos(th), Math.sin(th)], n = [-u[1], u[0]];
    const pr = (p) => [p[0] * u[0] + p[1] * u[1], p[0] * n[0] + p[1] * n[1]];
    // 1) samma linje: sortera på avstånd c, slå ihop intervall som rör vid varandra
    const R = g.map((l) => { const A = pr(l.a), B = pr(l.b); return { c: (A[1] + B[1]) / 2, s0: Math.min(A[0], B[0]), s1: Math.max(A[0], B[0]) }; }).sort((p, q) => p.c - q.c);
    const lin = [];
    for (let i = 0; i < R.length;) {
      let j = i; while (j + 1 < R.length && R[j + 1].c - R[i].c < 0.015) j++;
      const part = R.slice(i, j + 1).sort((p, q) => p.s0 - q.s0), c = part.reduce((s_, r) => s_ + r.c, 0) / part.length;
      let cur = null; const iv = [];
      for (const r of part) { if (cur && r.s0 <= cur[1] + 0.01) cur[1] = Math.max(cur[1], r.s1); else { cur = [r.s0, r.s1]; iv.push(cur); } }
      lin.push({ c, iv }); i = j + 1;
    }
    // 2) par: två linjer 4–50 cm isär blir en vägg över den del där de går bredvid varandra; tunnast först
    const pair = [];
    for (let i = 0; i < lin.length; i++) for (let j = i + 1; j < lin.length; j++) { const d = lin[j].c - lin[i].c; if (d > 0.5) break; if (d >= 0.04) pair.push([d, i, j]); }
    pair.sort((p, q) => p[0] - q[0]);
    const parts = [];
    for (const [d, i, j] of pair) {
      const fresh = [];
      for (const A of lin[i].iv) for (const B of lin[j].iv) {
        const s0 = Math.max(A[0], B[0]), s1 = Math.min(A[1], B[1]);
        if (s1 - s0 >= 0.2) fresh.push([s0, s1]);
      }
      if (!fresh.length) continue;
      for (const [s0, s1] of fresh) { parts.push({ c: (lin[i].c + lin[j].c) / 2, t: d, s0, s1 }); lin[i].iv = minus(lin[i].iv, s0, s1); lin[j].iv = minus(lin[j].iv, s0, s1); }
    }
    // 3) väggbitar på samma mittlinje och med samma tjocklek med glipa ≤ 0,5 m (en tvärvägg) blir en vägg
    parts.sort((p, q) => p.c - q.c || p.t - q.t || p.s0 - q.s0);
    for (let i = 0; i < parts.length;) {
      let j = i; while (j + 1 < parts.length && parts[j + 1].c - parts[i].c < 0.02 && Math.abs(parts[j + 1].t - parts[i].t) < 0.02) j++;
      let cur = null;
      for (const p of parts.slice(i, j + 1).sort((x, y) => x.s0 - y.s0)) {
        if (cur && p.s0 <= cur.s1 + Math.max(0.05, Math.min(0.5, cur.t * 2 + 0.05))) cur.s1 = Math.max(cur.s1, p.s1);
        else { cur = { c: p.c, t: p.t, s0: p.s0, s1: p.s1 }; wallList.push(Object.assign(cur, { u, n })); }
      }
      i = j + 1;
    }
    for (const l of lin) for (const [s0, s1] of l.iv) if (s1 - s0 > 0.5) simple.push({ c: l.c, t: 0, s0, s1, u, n });
  }
  const pt = (w, s_) => [w.u[0] * s_ + w.n[0] * w.c, w.u[1] * s_ + w.n[1] * w.c];
  const out = wallList.map((w) => ({ a: pt(w, w.s0), b: pt(w, w.s1), t: cm(Math.min(1, Math.max(0.05, w.t))), pair: true }));
  cornerSnap(out);
  for (const w of simple) out.push({ a: pt(w, w.s0), b: pt(w, w.s1), t: 0, pair: false });
  const R = out.map((w) => ({ a: [cm(w.a[0]), cm(w.a[1])], b: [cm(w.b[0]), cm(w.b[1])], t: w.t, pair: w.pair }));
  const E = [];   // väggändar som skiljer högst 1,5 cm efter avrundningen blir samma punkt (hörnen sluts)
  for (const w of R) if (w.pair) for (const k of ["a", "b"]) { const q = E.find((p) => Math.abs(p[0] - w[k][0]) <= 0.015 && Math.abs(p[1] - w[k][1]) <= 0.015); if (q) w[k] = q.slice(); else E.push(w[k]); }
  return R.filter((w) => Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]) >= 0.1);
}
function minus(iv, s0, s1) {
  const out = [];
  for (const [a, b] of iv) { if (b <= s0 || a >= s1) out.push([a, b]); else { if (a < s0) out.push([a, s0]); if (b > s1) out.push([s1, b]); } }
  return out;
}
// en väggände som slutar högst (egen + andras tjocklek) från en tvärgående väggs mittlinje flyttas till den (L- och T-hörn)
function cornerSnap(W) {
  for (const w of W) for (const k of ["a", "b"]) {
    const P = w[k], Q = k === "a" ? w.b : w.a, d = [P[0] - Q[0], P[1] - Q[1]], L = Math.hypot(d[0], d[1]); if (L < 0.1) continue;
    const u = [d[0] / L, d[1] / L]; let bestOf = null;
    for (const v of W) {
      if (v === w) continue;
      const e = [v.b[0] - v.a[0], v.b[1] - v.a[1]], M = Math.hypot(e[0], e[1]); if (M < 0.1) continue;
      const den = u[0] * e[1] - u[1] * e[0]; if (Math.abs(den) / M < Math.sin(10 * ANGLE)) continue;   // nästan parallella
      const r = [v.a[0] - P[0], v.a[1] - P[1]], tt = (r[0] * e[1] - r[1] * e[0]) / den, ss = (r[0] * u[1] - r[1] * u[0]) / den;
      const gr = w.t / 2 + v.t + 0.03;
      if (Math.abs(tt) > gr || ss * M < -v.t || ss * M > M + v.t || L + tt < 0.1) continue;
      if (!bestOf || Math.abs(tt) < Math.abs(bestOf)) bestOf = tt;
    }
    if (bestOf !== null) w[k] = [P[0] + u[0] * bestOf, P[1] + u[1] * bestOf];
  }
}

// ---------- husritarens del ----------
export const viMethods = {
  viCurrent() { const d = this.vi; return d && d.storey === this.storey ? d : null; },
  viBuild(d) {   // förslagen ur filen vid aktuell skala, vridning, spegling och mitt
    const R = toWalls(d.seg, d.scale, d.yUp);
    const P = R.flatMap((w) => [w.a, w.b]), xs = P.map((q) => q[0]), zs = P.map((q) => q[1]);
    const c0 = P.length ? [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...zs) + Math.max(...zs)) / 2] : [0, 0];
    const tr = (q) => { let x = q[0] - c0[0], z = q[1] - c0[1]; if (d.mirror) x = -x; for (let i = 0; i < d.rotation; i++) [x, z] = [-z, x]; return [cm(x + d.middle[0]), cm(z + d.middle[1])]; };
    d.itemList = R.map((w) => ({ a: tr(w.a), b: tr(w.b), t: w.t, pair: w.pair }));
    const rb = frame(d.seg); d.width = (rb[2] - rb[0]) * d.scale; d.depth = (rb[3] - rb[1]) * d.scale;   // filens yttermått (alla linjer), inte mittlinjerna: skalan blir exakt
    d.outsideOf = d.itemList.some((w) => [...w.a, ...w.b].some((v) => Math.abs(v) > LIMIT.coord));
  },
  viChosen(d) { const hasPair = d.itemList.some((w) => w.pair); return d.itemList.filter((w) => w.pair || d.simple || !hasPair); },
  async viRead(inp) {
    const fil = inp.files && inp.files[0]; if (!fil) return;
    const button = this.dlg.querySelector('[data-rt="vivalj"]');
    try {
      if (/\.dwg$/i.test(fil.name)) throw new Error("DWG går inte att läsa. Exportera ritningen som DXF eller SVG i ritprogrammet");
      if (fil.size > MAXBYTE) throw new Error("filen är större än 15 MB");
      const text = await fil.text(), svg = /\.svg$/i.test(fil.name) || (!/\.dxf$/i.test(fil.name) && /^\s*(<\?xml|<svg|<!--)/i.test(text));
      const r = svg ? readSvg(text) : readDxf(text);
      if (!r.seg.length) throw new Error("hittade inga raka linjer");
      const sk = guessScale(r.seg, r.device), hn = this.corner(false);
      let middle = [this.view.cx, this.view.cz];
      if (hn.length > 1) { const xs = hn.map((q) => q[0]), zs = hn.map((q) => q[1]); middle = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...zs) + Math.max(...zs)) / 2]; }
      const d = { storey: this.storey, nameLabel: fil.name.slice(0, 80), seg: r.seg, yUp: r.yUp, device: r.device, scale: sk.s, from: sk.from, rotation: 0, mirror: false, middle: middle.map((v) => Math.round(v * 10) / 10), simple: false, info: r };
      this.viBuild(d);
      if (!d.itemList.length) throw new Error("linjerna är för korta för att bli väggar. Kontrollera skalan i ritprogrammet");
      this.vi = d; this.viShow(); this.drawVi(); this.draw();
      const np = d.itemList.filter((w) => w.pair).length, ne = d.itemList.length - np;
      const jump = [r.arcs ? `${r.arcs} bågar` : "", r.block ? `${r.block} block` : "", r.other ? `${r.other} text, mått och annat` : ""].filter(Boolean).join(", ");
      this.notify(`${fil.name}: ${np ? `${np} väggar ur dubbla linjer` : "inga dubbla linjer"}${ne ? ` och ${ne} enkla linjer` : ""} visas streckade. Kontrollera ritningens bredd (${m2(d.width)} m)${jump ? `. Hoppade över ${jump}` : ""}${r.forMany ? `. Filen har fler än ${MAXLINJER} linjer; resten lästes inte` : ""}.`);
      const f = this.dlg.querySelector("#rtvib"); if (f) f.focus();
    } catch (e) {
      this.notify(`Kunde inte läsa ${fil.name}: ${e && e.message ? e.message : "fel"}.`, true);
      if (button) button.focus();
    }
  },
  viShow() {   // vyn ramar in förslagen
    const d = this.viCurrent(); if (!d || !d.itemList.length || !this.cv) return;
    const P = d.itemList.flatMap((w) => [w.a, w.b]), xs = P.map((q) => q[0]), zs = P.map((q) => q[1]), s = this.size();
    const b = [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)], bw = Math.max(4, b[2] - b[0]) + 2, bh = Math.max(4, b[3] - b[1]) + 2;
    this.view = { s: Math.max(8, Math.min(400, Math.min(s.w / bw, s.h / bh))), cx: (b[0] + b[2]) / 2, cz: (b[1] + b[3]) / 2 };
  },
  drawVi() {
    const fs = this.dlg && this.dlg.querySelector(".rtvi"); if (!fs) return;
    const d = this.viCurrent(), inp = `<input type="file" id="rtvif" accept=".svg,.dxf,image/svg+xml,image/vnd.dxf,application/dxf" hidden>`;
    if (!d) {
      fs.innerHTML = `<legend>Väggar ur en ritningsfil</legend>
        <p class="rthj">Har du planritningen som SVG eller DXF, från ett ritprogram, arkitekten eller mäklaren? Ritaren läser linjerna och föreslår väggar. Dubbla linjer blir väggar med rätt tjocklek.</p>
        <div class="rtrad"><button type="button" class="rtk" data-rt="vivalj">Välj SVG- eller DXF-fil</button>${inp}</div>
        <p class="rthj">Filen läses bara här i webbläsaren och sparas inte. En bild eller PDF lägger du i stället som underlag ovan.</p>`;
      return;
    }
    const V = this.viChosen(d), np = d.itemList.filter((w) => w.pair).length, ne = d.itemList.length - np, st = STEP[this.viStep || 0];
    const lang = d.itemList.reduce((m, w) => Math.max(m, Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1])), 0);
    const place = Math.max(0, LIMIT.wallList - this.plan.wallList.length);
    const arrow = (dx, dz, t, txt) => `<button type="button" class="rtk" data-rt="vipil" data-dx="${dx}" data-dz="${dz}" aria-label="Flytta förslagen ${t} ${number(st * 100, 0)} cm">${txt}</button>`;
    fs.innerHTML = `<legend>Väggar ur ${esc(d.nameLabel)}</legend>
      <p class="rthj">${np ? `${np === 1 ? "En vägg" : np + " väggar"} ur dubbla linjer` : "Inga dubbla linjer: varje linje är ett eget förslag"}${np && ne ? `, ${ne} enkla linjer` : ""}. Förslagen är streckade i ritningen på ${esc(this.storeyName(this.storey).toLowerCase())}: ${m2(d.width)} × ${m2(d.depth)} m, längsta väggen ${m2(lang)} m.</p>
      <div class="rtpar"><label for="rtvib">Ritningens bredd i verkligheten (m)<input id="rtvib" data-vi="width" inputmode="decimal" value="${esc(m2(d.width))}" autocomplete="off" aria-describedby="rtvibh"></label></div>
      <p class="rthj" id="rtvibh">${d.from === "fil" ? `Skalan kommer från filen (${esc(DEVICE_NAME[d.device] || "enheten")}).` : "Skalan är gissad. Skriv ritningens yttermått från vänster till höger, till exempel från mäklarens ritning, eller jämför längsta väggen med ett mått du vet."}${d.outsideOf ? " Ritningen blir för stor: minska bredden." : ""}</p>
      ${np && ne ? `<label class="rtrad" for="rtvie"><input type="checkbox" id="rtvie" data-vi="simple"${d.simple ? " checked" : ""}><span>Ta med ${ne === 1 ? "den enkla linjen" : `de ${ne} enkla linjerna`} (möbler, mått eller väggar ritade med en linje)</span></label>` : ""}
      <p class="rthj">Ligger ritningen fel? Vrid, spegla eller flytta alla förslag på en gång.</p>
      <div class="rtrad"><button type="button" class="rtk" data-rt="vivrid">Vrid 90°</button><button type="button" class="rtk" data-rt="vispegla">Spegla höger–vänster</button>
        <label for="rtvis">Steg <select id="rtvis" data-vi="step">${STEP.map((s, i) => `<option value="${i}"${i === (this.viStep || 0) ? " selected" : ""}>${number(s * 100, 0)} cm</option>`).join("")}</select></label></div>
      <div class="rtdkpil" role="group" aria-label="Flytta förslagen"><span></span>${arrow(0, -1, "uppåt", "↑")}<span></span>${arrow(-1, 0, "åt vänster", "←")}<span></span>${arrow(1, 0, "åt höger", "→")}<span></span>${arrow(0, 1, "nedåt", "↓")}<span></span></div>
      <div class="rtrad"><button type="button" class="rtk" data-rt="vianv"${V.length && !d.outsideOf ? "" : ' aria-disabled="true"'}>Använd ${V.length > place ? `${place} av ${V.length}` : V.length} ${V.length === 1 ? "vägg" : "väggar"}</button><button type="button" class="rtk" data-rt="vinej">Inte nu</button>${inp}</div>`;
  },
  viOthers(t) {   // change på fält med data-vi och filvalet; true = hanterad
    if (t.id === "rtvif") { this.viRead(t); return true; }
    const f = t.dataset && t.dataset.vi; if (f == null) return false;
    const d = this.viCurrent(); if (!d) return true;
    if (f === "step") { this.viStep = Math.max(0, Math.min(STEP.length - 1, Number(t.value) || 0)); this.drawVi(); this.viFocus("#rtvis"); return true; }
    if (f === "simple") { d.simple = t.checked; this.drawVi(); this.draw(); this.viFocus("#rtvie"); return true; }
    if (f === "width") {
      const v = Number(String(t.value).replace(",", ".").replace(/[^\d.]/g, ""));
      if (!(v >= 0.5 && v <= 300) || !(d.width > 0)) { this.notify("Skriv bredden i meter, mellan 0,5 och 300.", true); return true; }
      d.scale *= v / d.width; d.from = "angiven"; this.viBuild(d); this.viShow(); this.drawVi(); this.draw(); this.viFocus("#rtvib");
      this.notify(`Skalan ändrad: ritningen är ${m2(d.width)} × ${m2(d.depth)} m.`);
      return true;
    }
    return true;
  },
  viClick(a, el) {   // knappar med data-rt="vi…"; true = hanterad
    if (!a.startsWith("vi")) return false;
    if (a === "vivalj") { const f = this.dlg.querySelector("#rtvif"); if (f) { f.value = ""; f.click(); } return true; }
    if (a === "vinej") { this.vi = null; this.drawVi(); this.draw(); this.notify("Förslagen från ritningsfilen är borttagna."); this.viFocus('[data-rt="vivalj"]'); return true; }
    const d = this.viCurrent(); if (!d) return true;
    const st = STEP[this.viStep || 0];
    if (a === "vipil" && el) { d.middle = [cm(d.middle[0] + Number(el.dataset.dx) * st), cm(d.middle[1] + Number(el.dataset.dz) * st)]; this.viBuild(d); this.drawVi(); this.draw(); this.viFocus(`.rtvi [data-rt="vipil"][data-dx="${el.dataset.dx}"][data-dz="${el.dataset.dz}"]`); return true; }
    if (a === "vivrid") { d.rotation = (d.rotation + 1) % 4; this.viBuild(d); this.viShow(); this.drawVi(); this.draw(); this.viFocus('[data-rt="vivrid"]'); this.notify("Förslagen vridna 90° medurs."); return true; }
    if (a === "vispegla") { d.mirror = !d.mirror; this.viBuild(d); this.drawVi(); this.draw(); this.viFocus('[data-rt="vispegla"]'); this.notify("Förslagen speglade höger–vänster."); return true; }
    if (a === "vianv") {
      if (d.outsideOf) { this.notify("Ritningen blir för stor. Minska bredden först.", true); return true; }
      const V = this.viChosen(d).slice().sort((p, q) => Math.hypot(q.b[0] - q.a[0], q.b[1] - q.a[1]) - Math.hypot(p.b[0] - p.a[0], p.b[1] - p.a[1]));
      if (!V.length) { this.notify("Inga förslag är valda.", true); return true; }
      const place = LIMIT.wallList - this.plan.wallList.length;
      if (place <= 0) { this.notify(`Ritningen har redan ${LIMIT.wallList} väggar, som är högst.`, true); return true; }
      this.before(); let n = 0;
      for (const w of V.slice(0, place)) if (this.addWall(w.a, w.b, w.t || undefined)) n++;
      this.vi = null; this.after("");
      this.notify(`${n === 1 ? "En vägg" : n + " väggar"} tillagda från ${d.nameLabel}${V.length > n ? `, ${V.length - n} fick inte plats (högst ${LIMIT.wallList})` : ""}. Ångra tar bort dem. Lägg sedan till rummen, till exempel med Förslag på rum.`);
      this.viFocus('[data-rt="vivalj"]');
      return true;
    }
    return true;
  },
  viFocus(sel) { const b = this.dlg && this.dlg.querySelector(sel); if (b) b.focus(); },
  drawViGround(x, label) {   // streckade förslag: väggar blå med tjocklek, enkla linjer tunna (grå om de inte tas med)
    const d = this.viCurrent(); if (!d) return;
    const including = new Set(this.viChosen(d)), s = this.view.s;
    for (const w of d.itemList) {
      const [ax, ay] = this.toSk(w.a), [bx, by] = this.toSk(w.b), m = including.has(w);
      x.setLineDash(w.pair ? [10, 5] : [4, 6]); x.strokeStyle = m ? "#7fd8ff" : "#8a93a8";
      x.lineWidth = w.pair ? Math.max(2.5, w.t * s) : m ? 2 : 1.5;
      x.beginPath(); x.moveTo(ax, ay); x.lineTo(bx, by); x.stroke();
    }
    x.setLineDash([]);
    const P = d.itemList.flatMap((w) => [w.a, w.b]); if (!P.length) return;
    const top = this.toSk([P.reduce((v, q) => v + q[0], 0) / P.length, Math.min(...P.map((q) => q[1]))]);
    x.textAlign = "center"; label(d.nameLabel, top[0], top[1] - 14, "#7fd8ff");
  },
};
