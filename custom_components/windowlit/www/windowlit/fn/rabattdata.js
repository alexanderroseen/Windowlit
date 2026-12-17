// HB-3: rabatt = yta med växtlista (plan.beds = [{ id, nameLabel, p, plants: [{ species, name, n }] }]).
// Ren data, utan THREE och utan gränssnitt: planbygge-mark.js (3D) och ritare-rabatt.js (ritaren) delar den.
// species = nyckel i BED_PLANTS eller "free" (då gäller name). 3D-formen väljs av vaxt3d.js plantType ur namnet.
export const BED_PLANTS = [
  ["hydrangea", "Hortensia"], ["hosta", "Funkia"], ["lilac", "Syrén"], ["grass", "Tuvrör"], ["viburnum", "Snöboll"],
  ["raspberry", "Hallon"], ["currant", "Vinbär"], ["gooseberry", "Krusbär"], ["blueberry", "Blåbär"], ["shrub", "Buske"], ["perennial", "Perenn"],
];
export const BED_MAX = { beds: 100, plants: 20, count: 50 };
const NAME = Object.fromEntries(BED_PLANTS);
export const plantName = (q) => (q.species === "free" ? q.name || "Växt" : NAME[q.species] || "Växt");

const clean = (s, n) => String(s == null ? "" : s).replace(/[\u0000-\u001f]/g, "").trim().slice(0, n);
const pt = (q) => Array.isArray(q) && Number.isFinite(q[0]) && Number.isFinite(q[1]) && Math.abs(q[0]) <= 200 && Math.abs(q[1]) <= 200;

export function normPlants(v) {
  return (Array.isArray(v) ? v : []).filter((q) => q && typeof q === "object" && (q.species === "free" || NAME[q.species])).slice(0, BED_MAX.plants).map((q) => {
    const n = Math.round(Number(q.n)), o = { species: q.species, n: Number.isFinite(n) ? Math.min(BED_MAX.count, Math.max(1, n)) : 3 };
    if (q.species === "free") o.name = clean(q.name, 60) || "Växt";
    return o;
  });
}
export function normBeds(list) {
  const out = [];
  (Array.isArray(list) ? list : []).slice(0, BED_MAX.beds).forEach((b, i) => {
    if (!b || typeof b !== "object" || !Array.isArray(b.p)) return;
    const p = b.p.filter(pt).slice(0, 64).map((q) => [q[0], q[1]]); if (p.length < 3) return;
    out.push({ id: typeof b.id === "string" && /^[A-Za-z0-9-]{1,30}$/.test(b.id) ? b.id : `b${i + 1}`, nameLabel: clean(b.nameLabel, 60), p, plants: normPlants(b.plants) });
  });
  return out;
}

const inPoly = ([x, z], p) => { let r = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) r = !r; return r; };
// Deterministisk placering inom ytan (samma rabatt ger samma bild varje gång). Returnerar [{ id, v, x, z }] i planens meter.
export function bedPlacement(b) {
  let s = 0; for (const c of b.id) s = (s * 31 + c.charCodeAt(0)) >>> 0;
  const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
  const xs = b.p.map((q) => q[0]), zs = b.p.map((q) => q[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
  const cx = xs.reduce((a, c) => a + c, 0) / xs.length, cz = zs.reduce((a, c) => a + c, 0) / zs.length, out = [];
  b.plants.forEach((q, k) => {
    for (let i = 0; i < q.n; i++) {
      let p = null;
      for (let t = 0; t < 60 && !p; t++) { const c = [x0 + rnd() * (x1 - x0), z0 + rnd() * (z1 - z0)]; if (inPoly(c, b.p)) p = c; }
      p = p || [cx, cz];
      const nameLabel = plantName(q);
      out.push({ id: `bed_${b.id}_${k}_${i}`, v: { id: `bed_${b.id}_${k}_${i}`, category: "", type: nameLabel, nameLabel, planted: "" }, x: Math.round(p[0] * 100) / 100, z: Math.round(p[1] * 100) / 100 });
    }
  });
  return out;
}
