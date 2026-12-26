/* A whole house as .obj: the text becomes a .glb in memory and goes on like every other finished 3D model (glb-house.js), with the same limits and the same questions.
   An .obj has its colours in a file beside it (.mtl), which is not read: the house is light grey, and what is called glass can be seen through. */
import { say } from "./lang.js";

export const LIMITS = { file: 128 * 1048576, triangles: 1500000 };
const HEAVY = "the model has more than 1.5 million triangles. Make it simpler first (in Blender: the Decimate modifier)", fail = (s, v) => { throw new Error(v ? say(s, v) : s); };

/** The text -> { v, vn: numbers, parts: [{ name, material, faces: [[v, n], …] }] }. Points are counted from 1, or backwards from the last one. */
export function parse(text, limits = LIMITS) {
  const v = [], vn = [], parts = new Map(); let name = "", material = "", part = null, triangles = 0, faces = 0;
  const line = /[^\r\n]+/g, clean = text.includes("\\") ? text.replace(/\\\r?\n/g, " ") : text;
  for (let m; (m = line.exec(clean));) {
    const s = m[0].trim(), k = s.split(/\s+/, 1)[0];
    if (k === "v" || k === "vn") { const q = s.split(/\s+/), to = k === "v" ? v : vn; for (let i = 1; i < 4; i++) { const n = Number(q[i]); if (q[i] == null || !Number.isFinite(n)) fail("the file is damaged: a point has no numbers. Export it again"); to.push(n); } }
    else if (k === "o" || k === "g") { const n = s.slice(1).trim(); if (n && n !== "default" && n !== "off") { name = n; part = null; } }
    else if (k === "usemtl") { material = s.slice(6).trim(); part = null; }
    else if (k === "f") {
      if (!part) { const id = name + "\n" + material; part = parts.get(id); if (!part) parts.set(id, part = { name, material, faces: [] }); }
      const face = s.split(/\s+/).slice(1).map((c) => { const [a, , b] = c.split("/"), at = (x, l) => { const n = Number(x); return n < 0 ? l + n : n - 1; }; return [at(a, v.length / 3), b ? at(b, vn.length / 3) : -1]; });
      if (face.length < 3) continue; for (const [a] of face) if (!(Number.isInteger(a) && a >= 0 && a * 3 < v.length)) fail("the file is damaged: a surface points to a corner that is not there. Export it again");
      part.faces.push(face); faces++; triangles += face.length - 2; if (triangles > limits.triangles) fail(HEAVY);
    }
  }
  if (!v.length) fail("the file is not a 3D model in OBJ format"); if (!faces) fail("the model has no shape");
  return { v, vn, parts: [...parts.values()] };
}

/** Is the model lying down? CAD programs have Z up, and an .obj does not say. The floors and the roof of a house lie flat, and most houses are lower than they are wide. */
export function lies({ v, parts }) {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity], flat = [0, 0, 0]; for (let i = 0; i < v.length; i++) { const k = i % 3; if (v[i] < lo[k]) lo[k] = v[i]; if (v[i] > hi[k]) hi[k] = v[i]; }
  for (const p of parts) for (const f of p.faces) { const n = newell(v, f), l = Math.hypot(...n); if (l) for (let k = 0; k < 3; k++) if (Math.abs(n[k]) / l > 0.95) flat[k] += l; }
  return hi[2] - lo[2] < 0.8 * (hi[1] - lo[1]) && flat[2] > flat[1];
}
function newell(v, face) { const n = [0, 0, 0]; for (let i = 0; i < face.length; i++) { const a = face[i][0] * 3, b = face[(i + 1) % face.length][0] * 3; n[0] += (v[a + 1] - v[b + 1]) * (v[a + 2] + v[b + 2]); n[1] += (v[a + 2] - v[b + 2]) * (v[a] + v[b]); n[2] += (v[a] - v[b]) * (v[a + 1] + v[b + 1]); } return n; }

/** One face as triangles. A wall with a hole for the door is a single face that is not convex, so a fan from its first corner would cover the hole. */
function cut(THREE, v, face) {
  if (face.length === 3) return [face]; const n = newell(v, face), k = [0, 1, 2].sort((a, b) => Math.abs(n[b]) - Math.abs(n[a]))[0], [x, y] = [[1, 2], [2, 0], [0, 1]][k], P = face.map(([a]) => new THREE.Vector2(v[a * 3 + x], v[a * 3 + y]));
  const turn = P.map((p, i) => { const q = P[(i + 1) % P.length], r = P[(i + 2) % P.length]; return (q.x - p.x) * (r.y - q.y) - (q.y - p.y) * (r.x - q.x); }), fan = turn.every((t) => t >= -1e-12) || turn.every((t) => t <= 1e-12);
  if (fan) return face.slice(2).map((c, i) => [face[0], face[i + 1], c]);
  return THREE.ShapeUtils.triangulateShape(P, []).map((t) => { const q = t.map((i) => face[i]), m = newell(v, q); return m[k] * n[k] < 0 ? [q[0], q[2], q[1]] : q; });
}

/** The file -> { file: a .glb with the same name, turned: it was lying down }. */
export async function toGlb(file, limits = LIMITS) {
  if (!file.size) fail("the file is empty"); if (file.size > limits.file) fail("the file is larger than {n} MB", { n: Math.round(limits.file / 1048576) });
  const model = parse(await file.text(), limits), { v, vn } = model, turned = lies(model), { THREE } = await import("../overview.js"), scene = new THREE.Scene(), looks = new Map();
  for (const p of model.parts) {
    const tri = p.faces.flatMap((f) => cut(THREE, v, f)), smooth = tri.every((t) => t.every(([, n]) => n >= 0 && n * 3 < vn.length)), pos = [], nor = [], index = [], seen = new Map(); if (!tri.length) continue;
    const put = (to, from, i) => { const x = from[i * 3], y = from[i * 3 + 1], z = from[i * 3 + 2]; if (turned) to.push(x, z, -y); else to.push(x, y, z); };
    for (const t of tri) for (const [a, n] of t) { const id = smooth ? a + "/" + n : index.length; let at = seen.get(id); if (at === undefined) { at = pos.length / 3; seen.set(id, at); put(pos, v, a); if (smooth) put(nor, vn, n); } index.push(at); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); if (smooth) g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(index, 1) : new THREE.Uint16BufferAttribute(index, 1)); if (!smooth) g.computeVertexNormals();
    const glass = /glass|glas\b|verre|vitre|vidrio|vetro/i.test(p.material), key = glass ? "glass" : "wall"; if (!looks.has(key)) looks.set(key, new THREE.MeshStandardMaterial(glass ? { color: 0xbfd4da, roughness: 0.1, transparent: true, opacity: 0.35, side: THREE.DoubleSide } : { color: 0xd9d6cf, roughness: 0.9, side: THREE.DoubleSide }));
    const mesh = new THREE.Mesh(g, looks.get(key)); mesh.name = p.name; scene.add(mesh);
  }
  const { GLTFExporter } = await import("../GLTFExporter.js"), { LIMITS: GLB } = await import("./glb-house.js"), bytes = await new GLTFExporter().parseAsync(scene, { binary: true }); for (const m of scene.children) m.geometry.dispose();
  if (bytes.byteLength > GLB.file) fail("the model is too heavy. Make it simpler first (in Blender: the Decimate modifier)");
  return { file: new File([bytes], file.name, { type: "model/gltf-binary" }), turned };
}
