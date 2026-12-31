/* Draws a thing with two places (fn/two-places.js) in the one where it is now. The same meshes get a new shape, so there is never one in each place. */
import { THREE, release } from "../overview.js";
import { settle } from "./ground-height.js";
import { linked } from "./inred-ha.js";
import { asDrawn, buildObject, ceilingOver, onFloor } from "./kit.js";
import { geometry } from "./seasonal-items.js";
import { inSecond, placed } from "./two-places.js";

/** f: with ent. True when it was moved. What is in the hand is left alone until it is put down. place: 0 or 1, when it is to stand there whatever its sensor says, for a picture. */
export function moveThing(k, id, f, place = null) {
  const meshes = (k._meshPerName || {})[id] || [], o = meshes.length && (k._data.object || []).find((q) => q.n === id); if (!o) return false;
  const p = place === null ? placed(k, f) : place ? inSecond(f) : f, to = +(p !== f), held = k._fmActive && k._fmActive.draft; if ((o.at || 0) === to || (held && held.id === id)) return false;
  const at = asDrawn(k._data, id, onFloor(k._data, settle(k._data, p))), first = o.first || o.d, d = to ? buildObject(id, at, ceilingOver(k._data, at)).o.d : first, box = new THREE.Box3();
  meshes.forEach((m, i) => {
    if (m.userData.sign) { release(m.userData.sign); delete m.userData.sign; }
    m.position.set(0, 0, 0); m.quaternion.identity(); m.scale.set(1, 1, 1); delete m.userData.v;   // a door that stood open is opened again where the thing is now
    if (!d[i]) return; m.geometry.dispose(); m.geometry = geometry(d[i]); m.geometry.computeBoundingBox(); box.union(m.geometry.boundingBox);
  });
  Object.assign(o, { d, at: to, first: to ? first : undefined });   // the boxes, the walk and the lines of the energy read the home from here
  const c = box.getCenter(new THREE.Vector3()), own = k._glbSt && k._glbSt[id];
  if (k._objB) k._objB.set(id, box); if (k._itemsC) k._itemsC.delete(id); for (const [, L] of k._thingFm || []) if (L.nameLabel === id) L.c0 = c.clone();
  if (own) { own.g.position.copy(c); own.g.rotation.y = (at.aimDir || 0) * Math.PI / 180; }
  k._placesTurn = (k._placesTurn || 0) + 1; return true;
}
/** layer: every thing in the home. */
export const moveThings = (k, layer) => Object.entries(layer).filter(([, f]) => f && f.second).map(([id, f]) => moveThing(k, id, linked(f))).includes(true);
