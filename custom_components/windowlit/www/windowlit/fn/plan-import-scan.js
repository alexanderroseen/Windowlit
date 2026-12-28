// From a single scanned level to the same checked drawing as other home imports.
import { THREE } from "../overview.js";
import { LIMITS, planOf } from "./glb-house.js";
import { toDrawing } from "./plan-import-sh3d.js";
import { scanOpenings } from "./plan-scan-openings.js";

const fail = () => { throw new Error("no closed rooms were found. Export one level with separate walls, doors and windows"); };
const round = x => Math.round(x * 1000) / 1000;
const typeOf = path => path.split("/").reverse().map(s => /^(wall|window|door|opening)(?:[_ .\-0-9]|$)/i.exec(s)?.[1]?.toLowerCase()).find(Boolean);

// A wall may be turned in the scan. Use the narrowest bounding rectangle of its horizontal outline.
function measure(points) {
  let bottom = Infinity, top = -Infinity;
  const xy = [];
  for (let i = 0; i < points.length; i += 3) {
    bottom = Math.min(bottom, points[i + 1]); top = Math.max(top, points[i + 1]);
    xy.push([points[i], points[i + 2]]);
  }
  xy.sort(([x, y], [a, b]) => x - a || y - b);
  const half = list => {
    const out = [];
    for (const p of list) {
      while (out.length > 1) {
        const a = out.at(-2), b = out.at(-1);
        if ((b[0] - a[0]) * (p[1] - a[1]) > (b[1] - a[1]) * (p[0] - a[0])) break;
        out.pop();
      }
      out.push(p);
    }
    out.pop(); return out;
  };
  const hull = [...half(xy), ...half(xy.reverse())];
  if (hull.length > 1024) return null;
  let best;
  hull.forEach(([x, y], i) => {
    const [a, b] = hull[(i + 1) % hull.length], length = Math.hypot(a - x, b - y);
    if (!length) return;
    const u = (a - x) / length, v = (b - y) / length;
    let lo = Infinity, hi = -Infinity, left = Infinity, right = -Infinity;
    for (const [px, py] of hull) {
      const t = px * u + py * v, s = py * u - px * v;
      lo = Math.min(lo, t); hi = Math.max(hi, t); left = Math.min(left, s); right = Math.max(right, s);
    }
    const thick = right - left, mid = (right + left) / 2;
    if (best && thick >= best.thick) return;
    best = { a: [lo * u - mid * v, lo * v + mid * u], b: [hi * u - mid * v, hi * v + mid * u],
      angle: Math.atan2(v, u), width: hi - lo, thick, bottom, height: top - bottom };
  });
  return best;
}

function drawing(parts, glb) {
  const edges = [], holes = [], point = new THREE.Vector3();
  let total = 0;
  for (const part of parts) {
    const { points, matrix, path } = part;
    if (points.length % 3 || (total += points.length) > LIMITS.most * 9) fail();
    for (let i = 0; i < points.length; i += 3) {
      point.fromArray(points, i).applyMatrix4(matrix);
      if (!(point.lengthSq() < 1e6)) fail();
      point.toArray(points, i);
    }
    const type = typeOf(path);
    if (!type || points.length > 300000) continue;
    const box = measure(points);
    if (!box || box.width < 0.25 || box.thick > 1) continue;
    if (type === "wall") { if (box.height >= 1.8) edges.push(box); }
    else if (box.height >= 0.3) holes.push({ ...box, type });
  }
  let floor, ceiling, inferred = [];
  if (edges.length < 3 && glb) {
    // Polycam can also export one mesh. Reuse the house reader's horizontal cuts.
    const count = parts.reduce((s, p) => s + (p.index?.length ?? p.points.length / 3), 0);
    if (count > LIMITS.most * 3) fail();
    const triangles = new Float32Array(count * 3);
    let at = 0;
    for (const { points, index } of parts) {
      if (!index) { triangles.set(points, at); at += points.length; }
      else for (const i of index) for (let j = 0; j < 3; j++) triangles[at++] = points[3 * i + j];
    }
    const plan = planOf(triangles);
    if (plan.levels.length !== 1) fail();
    floor = plan.levels[0].y; ceiling = plan.ceiling;
    edges.length = 0;
    for (const w of plan.walls) edges.push({ a: w.a, b: w.b, thick: w.t });
    inferred = scanOpenings(triangles, plan.walls, floor, holes);
    holes.push(...inferred);
  } else {
    if (edges.length < 3 || edges.length > 400) fail();
    floor = Math.min(...edges.map(e => e.bottom));
    if (edges.some(e => e.bottom - floor > 1)) fail();
    ceiling = Math.max(...edges.map(e => e.height));
  }
  if (edges.length < 3 || holes.length > 400) fail();
  // Share wall matching, room detection, passage handling and limits with the Sweet Home reader (cm).
  const cm = x => round(x) * 100;
  const kids = edges.map(({ a, b, thick }) => ({ tag: "wall", a: {
    xStart: cm(a[0]), yStart: cm(a[1]), xEnd: cm(b[0]), yEnd: cm(b[1]), thickness: cm(thick < 0.02 ? 0.1 : thick)
  } }));
  for (const h of holes) kids.push({ tag: "doorOrWindow", a: {
    name: h.type === "opening" ? "Door frame" : h.type, x: cm((h.a[0] + h.b[0]) / 2), y: cm((h.a[1] + h.b[1]) / 2),
    width: cm(h.width), height: cm(h.height), elevation: cm(h.bottom - floor), angle: h.angle
  } });
  const result = toDrawing({ a: { wallHeight: cm(ceiling) }, kids });
  if (!result.drawing.rooms.length) fail();
  result.notes.push(inferred.length
    ? ["Check openings against the scan. Gaps at floor level are shown as passages. Other gaps are shown as windows."]
    : ["Check the dimensions and openings against the scan. Only labelled doors and windows are imported."]);
  return result;
}

export async function read(file) {
  if (file.size > LIMITS.file) throw new Error("the scan is larger than 32 MB. Export a smaller room without textures");
  try {
    const buffer = await file.arrayBuffer(), glb = /\.glb$/i.test(file.name);
    const parts = glb ? (await import("./plan-scan-glb.js")).glbParts(buffer) : await (await import("./plan-scan-usd.js")).usdParts(buffer);
    return drawing(parts, glb);
  } catch (e) {
    if (/^(the (GLB|USDZ)|no closed rooms|this RoomPlan)/.test(e.message)) throw e;
    throw new Error("the scan could not be read. Export a single room as GLB or USDZ");
  }
}
