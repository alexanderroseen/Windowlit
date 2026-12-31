/* The drawn plot in the 3D preview of the drawing tool: the same ground, decks, hedges and steps as in the finished house (planbuild-ground.js),
 * in the metres of the drawing. Trees, flowers and light strings are simple shapes here. Loaded the first time the plot is shown in 3D. */
import * as THREE from "../three.module.min.js";
import { buildHouse, normPlan, planMode } from "./planbuild.js";
import { buildGround, MATERIAL, normOutdoor } from "./planbuild-ground.js";
import { roundView } from "./round-build.js";
import { loadYard } from "./planbygge-yard.js";
import { crownRadius } from "./tree-shapes.js";

let yard = null, asked = null;
/** The garden furniture is a file of its own: true when it is here, otherwise then() is called once it is. */
export function yardReady(plan, then) {
  if (yard || !(plan.yard || []).length) return true;
  asked ||= loadYard().then((y) => { yard = y; }); asked.then(() => { if (yard) then(); else asked = null; }); return false;
}

const KINDS = [[/^mark_kerb_(.+)$/, "lines"], [/^mark_kant_(.+)$/, "mark"], [/^mark_flowerbed_bed_(.+)$/, "beds"], [/^mark_[a-z]+_(.+)$/, "mark"], [/^(?:dack|dackben|racke|trappa)_(.+)$/, "deck"], [/^(?:staket|hedge|masonry|protection)_(.+)$/, "lines"]];
/** What on the plot a part belongs to, as drawer-plot.js names it. The ground itself is the plot boundary, when one is drawn. */
export function partOf(n, plan) {
  if (n === "ground_plot") return plan.plot ? { kind: "plot", id: "plot" } : null;
  for (const [r, kind] of KINDS) { const id = r.exec(n)?.[1]; if (id) return (plan[kind] || []).some((x) => x.id === id) ? { kind, id } : null; }
  return null;
}

/** The plot as parts { p, i, c, o, of } in metres of the drawing, the trees, the flowers and the lights as points, and the heights as { p, closed, of }: a gentle slope is hard to see without them. */
export function plotPieces(planIn) {
  const drawn = normPlan(planIn), plan = drawn.wallList.some((w) => w.arc) ? roundView(drawn) : drawn, d = buildHouse(plan), { dx, dz } = planMode(plan), before = new Set(d.object);
  buildGround(d, plan, yard);
  const parts = [], colour = (m) => d.material[m] || MATERIAL[m] || { c: "#c8c5bc" };
  for (const o of d.object) {
    if (before.has(o) && !/^(ground_plot|sockel_)/.test(o.n)) continue;
    const of = partOf(o.n, planIn);
    for (const q of o.d) { const { c, o: seen } = colour(q.m); parts.push({ n: o.n, of, c, o: seen ?? 1, i: q.i, p: q.p.map((v, j) => v / 100 - (j % 3 === 0 ? dx : j % 3 === 2 ? dz : 0)) }); }
  }
  const level = d.mark.level, out = (t) => [t.x - dx, t.y, t.z - dz];
  const same = (t) => (planIn.tree || []).findIndex((q) => Math.abs(q.x - (t.x - dx)) < 0.02 && Math.abs(q.z - (t.z - dz)) < 0.02);
  const tree = d.tree.map((t) => { const [x, y, z] = out(t), k = same(t); return { x, y: level + y, z, h: t.height, r: t.r || crownRadius(t.species, t.height), needles: t.type !== "lov" || t.species === "thuja", shrub: t.species === "young" && t.height < 2.5, of: k < 0 ? null : { kind: "tree", id: String(k) } }; });
  const flowers = (d.beds || []).flatMap((b) => b.plants.map(out)), u = normOutdoor(plan), lights = [];
  for (const l of u.lines) if (l.sort === "lightString") for (let k = 1; k < l.p.length; k++) {
    const [a, b] = [l.p[k - 1], l.p[k]], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.5));
    for (let j = 0; j <= n; j++) lights.push([a[0] + (b[0] - a[0]) * j / n, level + l.h, a[1] + (b[1] - a[1]) * j / n]);
  }
  const heights = (planIn.height || []).map((h, i) => ({ p: (h.p || [[h.x, h.z]]).map(([x, z]) => [x, level + h.h + 0.05, z]), closed: !!h.p && h.line !== true, of: { kind: "height", id: String(i) } }));
  return { parts, tree, flowers, lights, heights };
}

const flat = (p, i) => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(i.flatMap((k) => p.slice(k * 3, k * 3 + 3)), 3)); g.computeVertexNormals(); return g; };
const blob = (geo, x, y, z) => geo.translate(x, y, z);
/** One mesh of many small shapes: a bed with a hundred plants is one to draw. */
const many = (list, make) => { const p = [], one = make(), src = (one.index ? one.toNonIndexed() : one).attributes.position.array; for (const [x, y, z] of list) for (let k = 0; k < src.length; k += 3) p.push(src[k] + x, src[k + 1] + y, src[k + 2] + z); one.dispose(); const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g; };

/** Puts the plot into the preview r. picked: { kind, id }, seen in the colour of what is chosen. Answers with how far it reaches. */
export function putPlot(r, plan, picked) {
  const { group, mat } = r, box = new THREE.Box3(), all = plotPieces(plan), chosen = (of) => !!(of && picked && of.kind === picked.kind && of.id === picked.id);
  const paint = (c, o = 1) => (mat[`plot${c}${o}`] ||= new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide, ...(o < 1 ? { transparent: true, opacity: o } : {}) }));
  const add = (geo, m, of) => { const me = new THREE.Mesh(geo, m); me.userData.v = null; me.userData.plot = of; group.add(me); return me; };
  const sets = new Map();
  for (const q of all.parts) {
    const key = `${q.c}|${q.o}|${q.of ? q.of.kind + "." + q.of.id : ""}`; let s = sets.get(key); if (!s) sets.set(key, s = { ...q, p: [], i: [] });
    const n = s.p.length / 3; for (const v of q.p) s.p.push(v); for (const k of q.i) s.i.push(k + n);
  }
  for (const s of sets.values()) { const ground = s.of?.kind === "plot"; box.expandByObject(add(flat(s.p, s.i), chosen(s.of) && !ground ? mat.choice : paint(s.c, s.o), s.of)); }
  for (const t of all.tree) {
    const w = t.r, m = chosen(t.of) ? mat.choice : null, trunk = t.shrub ? 0 : t.h * (t.needles ? 0.12 : 0.35);
    if (trunk) add(blob(new THREE.CylinderGeometry(0.04 + t.h * 0.012, 0.05 + t.h * 0.018, trunk + 0.3, 7), t.x, t.y + trunk / 2 + 0.15, t.z), m || paint("#6b5138"), t.of);
    const crown = t.needles ? new THREE.ConeGeometry(w, t.h - trunk, 9) : new THREE.IcosahedronGeometry(1, 1).scale(w, (t.h - trunk) / 2, w);
    add(blob(crown, t.x, t.y + trunk + (t.h - trunk) / 2, t.z), m || paint(t.needles ? "#3f6a3a" : "#5d8a45"), t.of);
  }
  for (const h of all.heights) {   // a point is a small mark, a line and the edge of a level area are a thin rod
    const m = chosen(h.of) ? mat.choice : paint("#efe4d0"), n = h.p.length; if (n === 1) { add(blob(new THREE.OctahedronGeometry(0.22), ...h.p[0]), m, h.of); continue; }
    for (let k = 0; k < (h.closed ? n : n - 1); k++) { const [a, b] = [h.p[k], h.p[(k + 1) % n]], L = Math.hypot(b[0] - a[0], b[2] - a[2]); add(new THREE.BoxGeometry(L + 0.08, 0.05, 0.08).rotateY(Math.atan2(a[2] - b[2], b[0] - a[0])).translate((a[0] + b[0]) / 2, a[1], (a[2] + b[2]) / 2), m, h.of); }
  }
  if (all.flowers.length) add(many(all.flowers, () => new THREE.IcosahedronGeometry(0.14, 0).translate(0, 0.14, 0)), paint("#7d9a55"), null);
  if (all.lights.length) add(many(all.lights, () => new THREE.OctahedronGeometry(0.05)), (mat.plotLight ||= new THREE.MeshBasicMaterial({ color: "#ffd98a" })), null);
  return box;
}
