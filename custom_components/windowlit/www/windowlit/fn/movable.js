
import { isPot } from "./indoor-plant.js";
import { linked, syncItem } from "./inred-ha.js";
import { itemState, kindOf, workOf } from "./item-state.js";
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
/* The things that are put out in the home: [{ id, f, item, meshes }]. item: as it is saved. f: the same where it is drawn now, which is not the same for one with two places. */
const thingsIn = (k, test) => Object.entries({ ...k._data?.planItems, ...k._fmStorage }).flatMap(([id, raw]) => {
  const item = linked(raw), meshes = (k._meshPerName || {})[id];
  return meshes?.length && test(item) ? [{ id, f: item.second && drawnIn(k, id) ? inSecond(item) : item, item, meshes }] : [];
});
const carKind = (f) => kindOf(f.type) === "car", carsIn = (k, test) => thingsIn(k, (f) => carKind(f) && test(f));
/** What is called the car. A caravan, a motorhome, a boat on its trailer and a bicycle come and go as a car does, but are said by their names. */
export const isCar = (type) => kindOf(type) === "car" && !/^(caravan|motorhome|boatOnTrailer|electricBicycle)$/.test(type);
/** Those that are connected to a tracker. One that nothing says anything about always stands there. */
export const trackedCars = (k) => carsIn(k, follows);
/** Those that are not always there, or not always in the same place. */
export const looseCars = (k) => carsIn(k, (f) => follows(f) || !!f.second?.ent);
/** The cars that are away: their names in the model. Where they were nothing stands. */
export const carsAway = (k) => trackedCars(k).filter(({ item }) => { const f = placed(k, item); return !f.seen && !itemState(f.type, k._stat(f.ent)).v; }).map((c) => c.id);
/** The home as one walks round in it: without the cars that are away. */
export function withoutAway(k) { const gone = new Set(carsAway(k)); return gone.size ? { ...k._data, object: k._data.object.filter((o) => !gone.has(o.n)) } : k._data; }
/** The parts, or groups of parts, of every vehicle and of what has two places. A plan shows them whole, seen from above, as they are laid on the pictures of the quick card: a car cut at one metre is a black block. */
export const wholeThings = (k) => [k._carU, k._carG, ...thingsIn(k, (f) => carKind(f) || !!f.second?.ent).flatMap((c) => c.meshes)].filter(Boolean);
const MOST = 4;
/** What has pictures of its own in Home and on the quick card, the car of the house counted: the cars first, then what comes and goes as a car, then other things with two places. Each: { id, f, item, meshes, thing, own }.
    thing: not something that comes and goes. own: false for those there is no room for. The house and its pictures are the same whether they are in season or not. */
export function looseThings(k) {
  const rank = (f) => (isCar(f.type) ? 0 : carKind(f) ? 1 : 2), l = thingsIn(k, (f) => (carKind(f) && follows(f)) || !!f.second?.ent).map((c) => ({ ...c, thing: !carKind(c.item) })).sort((a, b) => rank(a.item) - rank(b.item)), room = MOST - (k._data?.entityList?.car_place ? 1 : 0);
  return l.map((c, i) => ({ ...c, own: i < room }));
}
/** Is it out of sight because of Show only when? */
export const outOfSeason = (k, id) => !!k._fn?.activeOnes?.get("visanar")?.hiddenOnes?.has(id);
export default {
  start(c) { this.k = c.card; this.update(); },   // the states are often here before this file is: without this a curtain shows both its drawn and its open cloth until the next one
  update() {
    const k = this.k; let a, thing = !!k._data?.entityList?.car_place, glb;
    for (const [id, raw] of Object.entries({...k._data?.planItems,...k._fmStorage})) {
      const f = placed(k, linked(raw));
      if (f.ent && syncItem(k,id,f)) a = true;
      glb ||= f.glb; if (f.second) thing = 1;
      if (f.open === "snow") thing = 1;
      if (f.ent && (isPot(f.type) || kindOf(f.type) || workOf(f.type) || /^(wasteBin|grill|pool|mowZone)$/.test(f.type))) { thing = 1; continue; }
      if (f.ent && syncLeaf(k, id, f)) a = true;
    }
    if (glb || thing) import("./movable-thing.js").then((m) => m.update(k, glb));
    if (a) k._drawNow();
  },
};
