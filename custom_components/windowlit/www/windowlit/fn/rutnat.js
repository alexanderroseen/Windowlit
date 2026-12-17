// UX-1215-RN: rutnät på marken, en ruta = 1 m, tjockare linje var 5:e m, 60 × 60 m runt blickpunkten. Laddas bara när det slås på.
import { THREE, release } from "../oversikt.js";
export function draw(P, turnedOn) {
  const k = P.k; if (!k._scen) return;
  if (P.cellOfGrp) { k._scen.remove(P.cellOfGrp); release(P.cellOfGrp); P.cellOfGrp = null; }
  if (turnedOn) {
    const c = (k._ctrl && k._ctrl.target) || { x: 0, z: 0 }, x0 = Math.round(c.x / 5) * 5 - 30, z0 = Math.round(c.z / 5) * 5 - 30, thin = [], thick = [];
    for (let i = 0; i <= 60; i++) (i % 5 ? thin : thick).push(x0 + i, 0, z0, x0 + i, 0, z0 + 60, x0, 0, z0 + i, x0 + 60, 0, z0 + i);
    const g = P.cellOfGrp = new THREE.Group();
    for (const [p, o] of [[thin, 0.22], [thick, 0.55]]) {
      const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
      const l = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0x7fd4ff, transparent: true, opacity: o, depthWrite: false }));
      l.raycast = () => {}; g.add(l);
    }
    g.position.y = P.level() + 0.06; k._scen.add(g);
  }
  k._drawNow();
}
