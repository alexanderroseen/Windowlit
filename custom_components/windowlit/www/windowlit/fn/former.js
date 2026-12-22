

const FN = { sin: Math.sin, cos: Math.cos, min: Math.min, max: Math.max, round: Math.round, abs: Math.abs }, cache = new WeakMap();
function compile(src) {
  if (typeof src === "number") return () => src;
  const t = String(src).match(/\d*\.?\d+|[a-z]+|[-+*/(),]/g) || [];
  let i = 0;
  const atom = () => {
    const w = t[i++];
    if (w === "(") { const e = sum(); i++; return e; }
    if (w === "-") { const e = atom(); return (v) => -e(v); }
    if (/^\d|^\./.test(w)) return () => +w;
    if (t[i] !== "(") return (v) => v[w];
    i++; const a = []; while (t[i] !== ")") { a.push(sum()); if (t[i] === ",") i++; } i++;
    return (v) => FN[w](...a.map((f) => f(v)));
  };
  const bin = (next, ops) => () => { let l = next(); while (ops.includes(t[i])) { const o = t[i++], r = next(), p = l; l = o === "+" ? (v) => p(v) + r(v) : o === "-" ? (v) => p(v) - r(v) : o === "*" ? (v) => p(v) * r(v) : (v) => p(v) / r(v); } return l; };
  const prod = bin(atom, "*/"), sum = bin(prod, "+-");
  return sum();
}
export const former = ({ drawer, cyl, gable, ring, beam }) => (form, b, d, h) => {
  const f = cache.get(form) || (cache.set(form, form.map(([partName, c, p, a, n, sn]) => [c, p, a.map(compile), n === undefined ? null : compile(n), sn, partName])), cache.get(form)), out = [];
  for (const [c, p, a, rep, sn, partName] of f) {
    const n = rep ? Math.round(rep({ b, d, h })) : 1;
    for (let k = 0; k < n; k++) {
      const v = a.map((e) => e({ b, d, h, k, n, pi: Math.PI })), [x, y, z] = v, o0 = out.length;
      if (p === "box") out.push(drawer(x, y, z, v[3], v[4], v[5], c));
      else if (p === "pole") out.push(drawer(x, y, z, v[3], v[4], v[3], c));
      else if (p === "seg") { const t = v[6]; out.push(drawer((x + v[3]) / 2, Math.min(y, v[4]) - t / 2, (z + v[5]) / 2, Math.abs(v[3] - x) + t, Math.abs(v[4] - y) + t, Math.abs(v[5] - z) + t, c)); }
      else if (p === "cyl") out.push(cyl(x, y, z, v[3], v[6] ?? v[3], v[4], c, v[5] || 14));
      else if (p === "disc") out.push(cyl(x, y, z, v[3], v[3], v[4], c, 40));
      else if (p === "prism") out.push(cyl(x, y, z, v[3], v[3], v[4], c, v[5] || 3));
      else if (p === "ring" && ring) out.push(ring(x, y, z, v[3], v[4], v[5], c, v[6] || 24));
      else if (p === "beam" && beam) out.push(beam(x, y, z, v[3], v[4], v[5], v[6], c));
      else if (p === "gable" && gable) out.push(gable(x, y, z, v[3], v[4], v[5], c));
      if (out.length > o0) { if (sn) out[o0].s = 1; out[o0].g = partName; }
    }
  }
  return out;
};

const PRIM = { box: 6, pole: 5, seg: 7, cyl: 5, disc: 5, prism: 5, gable: 6, ring: 6, beam: 7 }, VRID = ["fri", "mot-rum", "bort-fran-vagg"], hex = /^#[0-9a-f]{6}$/i;
const KEY_NAME = "namn", KEY_POS = "lage";
export function validera(id, p) {
  const num = (v, lo, hi) => typeof v === "number" && v >= lo && v <= hi;
  if (!/^[a-zA-Z][a-zA-Z0-9]{1,23}$/.test(id)) return "id";
  if (!p || typeof p[KEY_NAME] !== "string" || !p[KEY_NAME] || p[KEY_NAME].length > 40) return "name missing or too long";
  if (typeof p.grupp !== "string" || !p.grupp) return "missing group";
  if (!Array.isArray(p.m) || p.m.length !== 3 || !p.m.every((v) => num(v, 1, 1000))) return "dimensions: three numbers from 1 to 1000 cm";
  if (!Array.isArray(p.f) || p.f.length !== 2 || !p.f.every((c) => hex.test(c))) return "colours: two #rrggbb values";
  if (!["golv", "yta", "tak"].includes(p[KEY_POS])) return "placement: floor, surface or ceiling";
  if (p.plats !== undefined && !["inne", "ute", "both"].includes(p.plats)) return "location: indoors, outdoors or both";
  if (p.vrid !== undefined && !VRID.includes(p.vrid) && !num(p.vrid, 0, 359)) return "rotation: rule or angle from 0 to 359 degrees";
  if (p.sok !== undefined && (!Array.isArray(p.sok) || p.sok.length > 12 || p.sok.some((s) => typeof s !== "string" || !s || s.length > 30))) return "search: up to 12 words";
  if (p.pal !== undefined && (typeof p.pal !== "object" || Array.isArray(p.pal) || Object.keys(p.pal).length > 12 || Object.entries(p.pal).some(([k, c]) => !/^[a-z]\w{1,15}$/.test(k) || k.length < 2 || !hex.test(c)))) return "pal: up to 12 keywords with #rrggbb values";
  if (!Array.isArray(p.form) || !p.form.length || p.form.length > 40) return "form: 1–40 parts";
  for (const del of p.form) {
    const [partName, c, prim, a, rep, sn] = del;
    if (typeof partName !== "string" || !(["a", "b"].includes(c) || /^q\d$/.test(c) || (p.pal && c in p.pal)) || !(prim in PRIM) || !Array.isArray(a) || a.length < PRIM[prim] || a.length > PRIM[prim] + 2 || (sn !== undefined && sn !== 1) || (prim === "gable" && p.plats !== "ute")) return "part " + partName + ": wrong shape";
    try { const v = { b: 1, d: 1, h: 1, k: 0, n: 1, pi: Math.PI }; for (const e of a) if (!Number.isFinite(compile(e)(v))) throw 0; if (rep !== undefined && !(compile(rep)(v) >= 0)) throw 0; } catch { return "del " + partName + ": the expression cannot be evaluated"; }
  }
  return true;
}
export const giltiga = (poster, logg = console.warn) => Object.fromEntries(Object.entries(poster).filter(([id, p]) => { const f = validera(id, p); if (f !== true) logg("catalog: entry " + id + " skipped: " + f); return f === true; }));
