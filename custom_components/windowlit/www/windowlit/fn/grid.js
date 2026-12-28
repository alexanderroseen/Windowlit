// The grid under Design: one square is a metre, and every fifth line is stronger. It lies on the ground around what is looked at and on the floors of the ground floor, which stand higher than the ground.
import { THREE, release } from "../overview.js";
import { groundStorey } from "./storey-name.js";
const HALF = 30, BLUE = 0x2f7fd0;   // a blue between light and dark, past the last step of the themes: it is seen on snow, on paper and on grass at night
/** The lines over a box [x0, z0, x1, z1], on whole metres: { thin, thick } as points for LineSegments. */
export function gridLines([x0, z0, x1, z1], y, out = { thin: [], thick: [] }) {
  const put = (i, ...p) => (i % 5 ? out.thin : out.thick).push(...p);
  for (let x = Math.ceil(x0); x <= x1; x++) put(x, x, y, z0, x, y, z1);
  for (let z = Math.ceil(z0); z <= z1; z++) put(z, x0, y, z, x1, y, z);
  return out;
}
export function draw(P, turnedOn) {
  const k = P.k; if (!k._scen) return;
  if (P.cellOfGrp) { k._scen.remove(P.cellOfGrp); release(P.cellOfGrp); P.cellOfGrp = null; }
  if (turnedOn) {
    const c = (k._controls && k._controls.target) || { x: 0, z: 0 }, x = Math.round(c.x / 5) * 5, z = Math.round(c.z / 5) * 5, ground = groundStorey(k._data), L = gridLines([x - HALF, z - HALF, x + HALF, z + HALF], P.level() + 0.09);
    for (const r of k._room || []) if ((r.storey || 0) === ground && Array.isArray(r.box) && r.box.length === 4) gridLines(r.box, (r.y || 0) + 0.08, L);
    const g = P.cellOfGrp = new THREE.Group(); g.name = "grid";
    for (const [p, o] of [[L.thin, 0.5], [L.thick, 0.95]]) {
      const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
      const l = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: BLUE, transparent: true, opacity: o, depthWrite: false, toneMapped: false, fog: false }));
      l.renderOrder = 5; l.raycast = () => {}; g.add(l);
    }
    k._scen.add(g);
  }
  k._drawNow();
}
