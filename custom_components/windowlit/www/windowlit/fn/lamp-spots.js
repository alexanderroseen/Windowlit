// Where the lamps are in the house, and in a picture of it: the same answer for the saved pictures (quick-render.js) and for the live plan (plan-signs.js).
import { THREE } from "../overview.js";
import { lampsOf } from "./quick-lamp-group.js";
import { looseLamps } from "./quick-outside.js";
import { areaOf } from "./quick-badges.js";
import { areasOf } from "./quick-lamp-sheet.js";

/** The middle of every lamp that is drawn, in metres: { entity: [x, y, z] }. */
export function lampCentres(k) {
  const by = new Map((k._lamps || []).filter((l) => l.ent && l.m).map((l) => [l.m, l.ent])), acc = {}, bx = new THREE.Box3(), c = new THREE.Vector3();
  k._scen.updateMatrixWorld(true);
  k._scen.traverse((o) => { if (!o.isMesh || !o.geometry) return; const e = [].concat(o.material || []).map((m) => by.get(m)).find(Boolean); if (!e) return;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); bx.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld); bx.getCenter(c);
    const a = acc[e] || (acc[e] = [0, 0, 0, 0]); a[0] += c.x; a[1] += c.y; a[2] += c.z; a[3]++; });
  return Object.fromEntries(Object.entries(acc).map(([e, a]) => [e, [a[0] / a[3], a[1] / a[3], a[2] / a[3]]]));
}
/** A point of a lamp in the picture. cut: the height the walls are cut at, a lamp above it is seen at the cut. */
export const lampAt = (proj, cut) => ([x, y, z]) => proj(x, Math.min(y, cut || 1e9), z);
/** The lamps of a list that have a place: [{ entity, xy }], as parts of the picture and also beside it. */
export const lampSpots = (centres, light, proj, cut, states) => lampsOf(light, states).filter((e) => centres[e]).flatMap((entity) => { const xy = lampAt(proj, cut)(centres[entity]); return xy ? [{ entity, xy }] : []; });
/** The room groups with the drawn lamps that nobody has put in a list but that stand in the room and in its area in Home Assistant, as the light behind a television. The quick card counts them to the room (roomLights),
 *  and one without a place there lights all of it. The lists themselves are not touched: a lamp with an area of its own, as in a cupboard, is no lamp of the room. loose: lampsOutside(…).loose. */
export function withLoose(h, every, loose, centres, rooms, states) {
  const left = loose.all.filter((e) => centres[e]); if (!left.length || !h) return every;
  const box = new Map(rooms.filter((r) => r.box).map((r) => [r.id, r.box])), own = areasOf(h, every.map((g) => lampsOf(g.light || [], states)));
  const inside = (g, [x, , z]) => (g.room || []).some((id) => { const b = box.get(id); return b && x >= b[0] && x <= b[2] && z >= b[1] && z <= b[3]; });
  return every.map((g, i) => { const more = own[i] ? left.filter((e) => areaOf(h, e) === own[i] && inside(g, centres[e])) : []; return more.length ? { ...g, light: [...(g.light || []), ...more] } : g; });
}
/** The lamps outside, as rows of outdoorLamps: those of the drawing and those that nobody has put in a list. every: the room groups. */
export function lampsOutside(k, every, centres, states) {
  const d = k._data, rooms = (k._modelRefData || d).room || [], loose = looseLamps((k._lamps || []).flatMap((l) => l.ents || [l.ent]).filter(Boolean), lampsOf(every.flatMap((g) => g.light || []).concat((d.outdoorLamps || []).flatMap((u) => u.ent)), states), centres, rooms.filter((r) => r.box).map((r) => r.box));
  return { loose, all: [...(d.outdoorLamps || []), ...loose.outside] };
}
