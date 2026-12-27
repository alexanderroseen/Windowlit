
import { linked, syncItem } from "./inred-ha.js";
import { kindOf, workOf } from "./item-state.js";
import { drawnIn, inSecond, placed } from "./two-places.js";
/* A lock's bolt is there or not, and a panel on a cover slides as far as the cover says. */
export function syncLeaf(k, id, f) {
  const lock = /^lock\./.test(f.ent), x = /^(lock|cover)\./.test(f.ent) && k._stat(f.ent), p = x && x.attributes.current_position;
  const v = lock ? +(!!x && x.state === "locked") : !x ? 0 : p != null ? Math.min(1, p / 100) : +(x.state === "open"), vr = (f.aimDir || 0) * 0.0174533, str = f.m[0] * 0.0045;
  let a = false;
  for (const m of (k._meshPerName || {})[id] || []) {
    const q = m.userData.r; if (!q || m.userData.v === v) continue;
    m.userData.v = v; a = true;
    if (q === "q1") m.visible = !!v; else if (q === "p2") m.position.set(-Math.cos(vr) * str * v, 0, Math.sin(vr) * str * v);
  }
  return a;
}
const follows = (f) => /^device_tracker\./.test(f.ent || "");
/* The cars that are put out in the home: [{ id, f, item, meshes }]. item: as it is saved. f: the same where it is drawn now, which is not the same for one with two places. */
const carsIn = (k, test) => Object.entries({ ...k._data?.planItems, ...k._fmStorage }).flatMap(([id, raw]) => {
  const item = linked(raw), meshes = (k._meshPerName || {})[id];
  return kindOf(item.type) === "car" && meshes?.length && test(item) ? [{ id, f: item.second && drawnIn(k, id) ? inSecond(item) : item, item, meshes }] : [];
});
/** Those that are connected to a tracker. One that nothing says anything about always stands there. */
export const trackedCars = (k) => carsIn(k, follows);
/** Those that are not always there, or not always in the same place. */
export const looseCars = (k) => carsIn(k, (f) => follows(f) || !!f.second?.ent);
/** Is it out of sight because of Show only when? */
export const outOfSeason = (k, id) => !!k._fn?.activeOnes?.get("visanar")?.hiddenOnes?.has(id);
export default {
  start(c) { this.k = c.card; },
  update() {
    const k = this.k; let a, thing = !!k._data?.entityList?.car_place, glb;
    for (const [id, raw] of Object.entries({...k._data?.planItems,...k._fmStorage})) {
      const f = placed(k, linked(raw));
      if (f.ent && syncItem(k,id,f)) a = true;
      glb ||= f.glb; if (f.second) thing = 1;
      if (f.ent && (kindOf(f.type) || workOf(f.type) || /^(wasteBin|grill|pool|mowZone)$/.test(f.type))) { thing = 1; continue; }
      if (f.ent && syncLeaf(k, id, f)) a = true;
    }
    if (glb || thing) import("./movable-thing.js").then((m) => m.update(k, glb));
    if (a) k._drawNow();
  },
};
