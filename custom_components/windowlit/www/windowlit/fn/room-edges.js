// Graphite is calm, and white walls against white walls run together when the whole home is seen from above. A thin line along the top of the walls tells the rooms apart: dark by day and pale at night.
// Only in Graphite, the other themes have a look of their own (scene-look.js), and not in the pictures of the quick card, on Low or while somebody walks around.
import { THREE } from "../overview.js";
import { openWithWalls } from "./see-through-walls.js";

const WALL = /^(vagg_|samling_v\|(vagg|wall)$|samlat_(vagg|wall))/, DAY = new THREE.Color("#101012"), NIGHT = new THREE.Color("#ecebe8"), BY_DAY = 0.4, AT_NIGHT = 0.24, HIGH = 1.8;   // metres over the floor: lower than that it is a window sill
/** The outline of what faces up at the top of a wall. place: the wall in the house. floors: how high the floors are. */
export function topEdges(geometry, place, floors = []) {
  const p = geometry.getAttribute("position"), idx = geometry.getIndex(), n = idx ? idx.count : p.count, sides = new Map(), a = new THREE.Vector3(), b = a.clone(), c = a.clone(), u = a.clone(), w = a.clone(), key = (v) => `${Math.round(v.x * 500)},${Math.round(v.y * 500)},${Math.round(v.z * 500)}`;
  const top = (y) => { const under = floors.filter((f) => f <= y - 0.3); return !under.length || y - Math.max(...under) >= HIGH; };
  const take = (i) => [a, b, c].forEach((v, j) => v.fromBufferAttribute(p, idx ? idx.getX(i + j) : i + j).applyMatrix4(place)); let volume = 0;
  for (let i = 0; i + 2 < n; i += 3) { take(i); volume += a.dot(u.crossVectors(b, c)); } const way = volume < 0 ? -1 : 1;   // the walls of many homes are inside out, and what faces down there is the top
  for (let i = 0; i + 2 < n; i += 3) {
    take(i); u.subVectors(b, a).cross(w.subVectors(c, a)); const l = u.length(); if (!(l > 1e-9) || way * u.y / l < 0.6 || !top(Math.max(a.y, b.y, c.y))) continue;
    for (const [s, e] of [[a, b], [b, c], [c, a]]) { const [k, q] = [key(s), key(e)], id = k < q ? k + q : q + k; if (k === q) continue; if (sides.has(id)) sides.delete(id); else sides.set(id, [s.x, s.y, s.z, e.x, e.y, e.z]); }
  }
  return new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute([...sides.values()].flat(), 3));
}

export class RoomEdges {
  constructor(k) { this.k = k; this.lines = []; }
  /** Asked before every picture. The lines hang on the walls, so they are lowered and hidden with them, and are made again when the house is. */
  frame() {
    const k = this.k, show = !!k._scen && !k._lookOn && k._lookPause == null && !k._gaOn && k._q !== "low"; if (this.scen !== k._scen) this.off(); if (!show) { if (this.m) this.m.visible = false; return; }
    if (!this.scen) this.build(); const night = Math.min(1, Math.max(0, k._night || 0)), much = night > 0.5 ? AT_NIGHT * (2 * night - 1) : BY_DAY * (1 - 2 * night);   // dusk: from one to the other by way of nothing
    this.m.visible = much > 0.02; this.m.opacity = much; this.m.color.copy(night > 0.5 ? NIGHT : DAY);
  }
  build() {
    const k = this.k; this.scen = k._scen; this.m = openWithWalls(k, new THREE.LineBasicMaterial({ transparent: true, depthWrite: false, fog: false, toneMapped: false })); const floors = [...new Set((k._data?.room || []).map((r) => r.y || 0))], walls = [];
    this.scen.traverse((o) => { if (o.isMesh && !o.isInstancedMesh && WALL.test(o.name || "")) walls.push(o); });
    for (const o of walls) {
      if (o.matrixAutoUpdate) o.updateMatrix(); const g = topEdges(o.geometry, o.matrix, floors); if (!g.getAttribute("position").count) { g.dispose(); continue; } g.applyMatrix4(o.matrix.clone().invert());
      const l = new THREE.LineSegments(g, this.m); l.name = "room_edge"; l.raycast = () => {}; l.renderOrder = 3; o.add(l); this.lines.push(l);
    }
  }
  off() { for (const l of this.lines) { l.removeFromParent(); l.geometry.dispose(); } this.lines = []; this.m?.dispose(); this.m = this.scen = null; }
}
