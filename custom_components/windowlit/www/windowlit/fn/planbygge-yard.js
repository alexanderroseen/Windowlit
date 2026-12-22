
import { DI, gable, ring, beam } from "./former-delar.js";
const STD = { playhouse: [3.6, 2.6], raised_bed: [0.9, 1.3], trampoline: [3.8, 3.8], grill: [0.64, 0.64], swing: [2.2, 1.6], outdoor_kitchen: [3.5, 0.6], sandbox: [1.9, 1.8], parasol: [0.9, 0.9], wood_store: [0.9, 2.5], bin: [1, 0.8], stepping_stone: [0.6, 0.6], neighbour_shed: [4.5, 3.4], spa: [1.8, 1.8], mailbox: [0.34, 0.34], manhole: [1.31, 1.31] };
const MAT = '{"yard_glass":{"c":"#9ccbea","o":0.55},"yard_wall":{"c":"#cdccc4"},"yard_roof":{"c":"#6c707b"},"yard_trim":{"c":"#fdfbf6"},"yard_blue":{"c":"#6393d4"},"yard_black":{"c":"#50525b"},"yard_steel":{"c":"#9aa0a8"},"yard_soil":{"c":"#4a382a"},"yard_plant":{"c":"#6b7540"},"yard_rope":{"c":"#aca395"},"yard_graphite":{"c":"#4d4e52"},"yard_mat":{"c":"#717a89"},"yard_wood":{"c":"#b88c60"},"yard_brick":{"c":"#8c4a3e"},"yard_concrete":{"c":"#c8c5bc"},"yard_tyre":{"c":"#2a2b30"}}';
let S;
const ruta = async (u) => (typeof process !== "undefined" && process.versions && process.versions.node ? JSON.parse((await import("node:fs")).readFileSync(u)) : await (await fetch(u)).json());
export async function loadYard() {
  const q = new URL(import.meta.url).search;
  try {
    if (S) return S;
    const [base, fm] = await Promise.all([ruta(new URL("./catalog.json" + q, import.meta.url)), import("./former.js")]);
    const forms = base.types
      ? Object.fromEntries(Object.entries(base.types).filter(([id, entry]) => id.startsWith("yard") && entry.form))
      : fm.giltiga((await ruta(new URL("./katalog-yard.json" + q, import.meta.url))).typer);
    S = { mat: JSON.parse(MAT), forms, form: fm.former(YARD_DRAWERS) };
    for (const p of Object.values(S.forms)) for (const [c, v] of Object.entries(p.pal || {})) S.mat["yard_" + c] = { c: v };
    return S;
  } catch (e) { console.error("Outdoor furniture is not shown: fn/katalog-yard.json could not be read (" + (e && e.message) + ")"); return null; }
}

const BOX = (x, y, z, b, h, d, c) => ({ c, p: [x - b / 2, y, z + d / 2, x - b / 2, y, z - d / 2, x + b / 2, y, z - d / 2, x + b / 2, y, z + d / 2, x - b / 2, y + h, z + d / 2, x + b / 2, y + h, z + d / 2, x + b / 2, y + h, z - d / 2, x - b / 2, y + h, z - d / 2], i: DI });
const YARD_DRAWERS = {
  drawer: BOX, gable, ring, beam,
  cyl: (x, y, z, r1, r2, h, c, n) => { const p = [], i = []; for (let k = 0; k < n; k++) { const a = k * 2 * Math.PI / n; p.push(x + r1 * Math.cos(a), y, z + r1 * Math.sin(a)); } for (let k = 0; k < n; k++) { const a = k * 2 * Math.PI / n; p.push(x + r2 * Math.cos(a), y + h, z + r2 * Math.sin(a)); } p.push(x, y, z, x, y + h, z);
    for (let k = 0; k < n; k++) { const j = (k + 1) % n; i.push(2 * n, k, j, 2 * n + 1, n + j, n + k, k, n + j, j, k, n + k, n + j); } return { c, p, i }; },
};
const camel = (k) => "yard" + k.replace(/(^|_)(\w)/g, (_, __, c) => c.toUpperCase());
const num = (v, a, b, s) => { const n = Number(v); return v == null || v === "" || !Number.isFinite(n) ? s : Math.min(b, Math.max(a, n)); };
export function normYard(list) {
  const out = [];
  (Array.isArray(list) ? list : []).slice(0, 60).forEach((y, i) => {
    if (!y || !STD[y.kind] || !Number.isFinite(y.x) || !Number.isFinite(y.z) || Math.abs(y.x) > 200 || Math.abs(y.z) > 200) return;
    out.push({ id: typeof y.id === "string" && /^[A-Za-z0-9-]{1,30}$/.test(y.id) ? y.id : `${y.kind}-${i + 1}`, kind: y.kind === "grill" && y.gas === true ? "grill_gas" : y.kind, x: y.x, z: y.z,
      rot: num(y.rot, -360, 360, 0), w: num(y.w, 0.2, 12, STD[y.kind][0]), d: num(y.d, 0.2, 12, STD[y.kind][1]), h: num(y.h, 0.02, 6, 0) });
  });
  return out;
}
export function buildYard(spec, list, { m, mark, H, newItem }) {
  for (const y of list) {
    const f = spec.forms && spec.forms[camel(y.kind)], t = f && { w: f.m[0] / 100, d: f.m[1] / 100, h: f.m[2] / 100 }, r = y.rot * Math.PI / 180, c = Math.cos(r), s = Math.sin(r), g = mark + H(...m([y.x, y.z]));
    if (!f) continue;
    const pt = (p, k) => { const u = p[k], v = p[k + 2], [x, z] = m([y.x + u * c - v * s, y.z + u * s + v * c]); return [Math.round(x * 100), Math.round((g + p[k + 1]) * 100), Math.round(z * 100)]; };
    const map = (p) => { const o = []; for (let k = 0; k < p.length; k += 3) o.push(...pt(p, k)); return o; };
    {
      const g2 = {};
      for (const o of spec.form(f.form, y.w, y.d, y.h || t.h)) (g2[o.g[0] === "=" ? o.g.slice(1) : o.c + (o.s ? "_s" : "")] ||= { c: o.c, s: !!o.s, parts: [], full: o.g[0] === "=" }).parts.push({ p: map(o.p), i: o.i });
      for (const [k, q] of Object.entries(g2)) newItem(q.full ? `${k}_${y.id}` : `${f.pfx || y.kind}_${k}_${y.id}`, "yard_" + q.c, q.parts, q.s);
    }
  }
}
