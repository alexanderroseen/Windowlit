/* With a room chosen, its walls stand out: a pale light on them, and the walls of the other rooms a little darker, as the floors already are.
   At night the floors are nearly black, so without the walls it did not show which room was chosen. One mesh, drawn only while a room is chosen, seen from inside. */
import { THREE } from "../overview.js";
import { SIZE, cellsOf, darkShape, onWalls, shownStorey } from "./wall-light.js";

const PALE = [1, 0.93, 0.82, 0.2], DARK = [0.03, 0.03, 0.03, 0.38];

/* The colour of every cell: the chosen rooms pale, the rest dark, and nothing on a storey that is not shown. */
export function focusColours({ rooms, list }, chosen, storey) {
  const show = new Uint8Array(list.length / SIZE), colour = [];
  for (let i = 0; i < show.length; i++) {
    const r = rooms[list[i * SIZE + 5]]; if (r.storey !== storey) continue;
    show[i] = 1; const c = chosen.has(r.id) ? PALE : DARK; colour.push(...c, ...c, ...c, ...c);
  }
  return { show, colour };
}

export class WallFocus {
  constructor(k) { this.k = k; this.mesh = null; this.key = ""; }
  /* strength 0..1, from the fade of the floors */
  update(strength) {
    const k = this.k, g = k._selected && k._groupData ? k._groupData(k._selected) : null;
    const on = strength > 0.01 && k._displayMode === 1 && !k._gaOn && !(k._lightLevel && k._lightLevel.turnedOn) && !Object.values(k._floorExtra || {}).some((x) => x && x.over);
    if (!on || !this.mesh && !g) { if (this.mesh) this.mesh.visible = false; return; }
    if (g && Array.isArray(g.room)) {
      const key = g.room.join() + "|" + shownStorey(k);
      if (key !== this.key || !this.mesh || this.data !== k._data || this.mesh.parent !== k._scen) this.draw(new Set(g.room), key);
    }
    if (this.mesh) { this.mesh.visible = true; this.mesh.material.opacity = strength; }
  }
  draw(chosen, key) {
    const k = this.k, C = cellsOf(k), storey = shownStorey(k), { show, colour } = focusColours(C, chosen, storey), F = darkShape(C.list, show);
    this.away(); this.key = key; this.data = k._data; if (!F.idx.length) return;
    this.mesh = onWalls(k, F, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }), "wall_focus");
    this.mesh.geometry.setAttribute("color", new THREE.Float32BufferAttribute(colour, 4)); this.mesh.renderOrder = 3;
  }
  away() { if (!this.mesh) return; this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.mesh = null; this.key = ""; }
}
