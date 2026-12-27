/* The light of a room on the lower part of its walls, in the colour its lamps have together: strongest at the floor and gone before the height of a door handle and a half.
   Seen from far away the lamps are only dots, and this is what tells which rooms are lit. One mesh for the whole storey, seen from inside, in the dark and not on Low. */
import { THREE } from "../overview.js";
import { SIZE, cellsOf, darkShape, onWalls, shownStorey } from "./wall-light.js";

const HIGH = 1.5, MUCH = 0.34, LEAST = 0.01;   // metres over the floor where nothing is left of it; its strength at the floor
export const fades = (h) => { const t = Math.min(1, Math.max(0, 1 - h / HIGH)); return t * t * (3 - 2 * t); };

/** The colour of each corner of each cell. lit: room id -> [r, g, b] in linear light, already as strong as the lamps are. Only cells in a lit room on this storey, low on the wall, are shown. */
export function fillColours({ rooms, list }, lit, storey) {
  const n = list.length / SIZE, show = new Uint8Array(n), colour = [];
  for (let i = 0; i < n; i++) {
    const at = i * SIZE, r = rooms[list[at + 5]], c = r.storey === storey && lit.get(r.id); if (!c) continue;
    const y = list[at + 1] - r.floor, half = list[at + 7] / 2, low = fades(y - half), top = fades(y + half); if (low < LEAST) continue;
    show[i] = 1; for (const f of [low, low, top, top]) colour.push(c[0] * f, c[1] * f, c[2] * f, 1);   // the corners in the order of darkShape
  }
  return { show, colour };
}

export class RoomFill {
  constructor(k) { this.k = k; this.mesh = null; this.key = ""; }
  /** Which rooms are lit, and how. aside: 0..1, how far the other rooms have stepped back for the chosen one. */
  lit(aside) {
    const k = this.k, out = new Map(), night = k._night || 0, chosen = aside > 0 && k._selected && k._groupData ? new Set(k._groupData(k._selected)?.room || []) : null, c = new THREE.Color();
    for (const r of k._room || []) {
      const s = (r.strength || 0) * night; if (!(s > 0.02) || r.outdoor) continue;
      const much = MUCH * (0.45 + 0.55 * s) * night * (chosen && !chosen.has(r.id) ? 1 - 0.7 * aside : 1); c.set(r.floorColor); out.set(r.id, [c.r * much, c.g * much, c.b * much]);
    }
    return out;
  }
  update(aside = 0) {
    const k = this.k, on = k._scen && k._displayMode === 1 && k._q !== "low" && !k._gaOn && k._lightShadow !== false && !(k._lightLevel && k._lightLevel.turnedOn) && !Object.values(k._floorExtra || {}).some((x) => x && x.over);
    const lit = on ? this.lit(aside) : null; if (!lit?.size) { if (this.mesh) this.mesh.visible = false; return; }
    const key = shownStorey(k) + "|" + [...lit].map(([id, c]) => id + c.map((v) => v.toFixed(3))).join();
    if (key !== this.key || this.data !== k._data || this.mesh && this.mesh.parent !== k._scen) this.draw(lit, key);
    if (this.mesh) this.mesh.visible = true;
  }
  draw(lit, key) {
    const k = this.k, C = cellsOf(k), { show, colour } = fillColours(C, lit, shownStorey(k)), F = darkShape(C.list, show);
    this.away(); this.key = key; this.data = k._data; if (!F.idx.length) return;
    const m = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }); m.defines = { LIGHT_LAYER: 1 };   // scene-look.js
    this.mesh = onWalls(k, { pos: F.pos, idx: F.idx, colour }, m, "room_fill"); this.mesh.renderOrder = 3;
  }
  away() { if (!this.mesh) return; this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.mesh = null; this.key = ""; }
}
