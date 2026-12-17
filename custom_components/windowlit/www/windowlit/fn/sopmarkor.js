// UX-SOP-1: en gemensam markering för sopkärlet som ska ställas ut – gul ring på marken och pil ovanför, med mörk kant så att
// den syns även mot ljus mark. Kärlet behåller sin färg. Används av skärmsläckaren (vilosop.js) och regeln "waste" (levande.js).
// Samma kärl märks en gång och står kvar så länge någon ägare vill det. Namnet "vilo_sop" gör att vilans skuggning hoppar över den.
import { THREE, release } from "../oversikt.js";

const YELLOW = 0xffb020, EDGE = 0x3a2600;
export const binKey = (n) => { const m = /^sopkarl_([a-z0-9]+)_/.exec(n); return m ? m[1] : n; };

function build(box, ground) {
  const grp = new THREE.Group(), x = (box.min.x + box.max.x) / 2, z = (box.min.z + box.max.z) / 2, r = Math.max(box.max.x - box.min.x, box.max.z - box.min.z) * 0.55;
  const add = (geo, color, order, y, o) => {
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, toneMapped: false, transparent: true, depthWrite: false, ...o }));
    m.position.set(x, y, z); m.name = "vilo_sop"; m.raycast = () => {}; m.renderOrder = order; grp.add(m); return m;
  };
  const flat = { side: THREE.DoubleSide };
  add(new THREE.RingGeometry(Math.max(r - 0.06, 0.01), r + 0.24, 32), EDGE, 29, ground + 0.17, flat).rotation.x = -Math.PI / 2;
  add(new THREE.RingGeometry(r, r + 0.18, 32), YELLOW, 30, ground + 0.18, flat).rotation.x = -Math.PI / 2;
  add(new THREE.ConeGeometry(0.5, 0.89, 16), EDGE, 31, box.max.y + 1.1, { depthTest: false, side: THREE.BackSide }).rotation.x = Math.PI;   // kanten runt pilen
  add(new THREE.ConeGeometry(0.42, 0.75, 16), YELLOW, 32, box.max.y + 1.1, { depthTest: false }).rotation.x = Math.PI;   // pil ned över kärlet
  grp.name = "vilo_sop";
  return grp;
}

/** märk kärlet `key` (lådan i scenens mått) åt `owner`; ritar inte om, det gör anroparen */
export function showMarker(k, key, owner, box) {
  if (!k._binMarks || k._binMarks.scene !== k._scen) k._binMarks = { scene: k._scen, root: null, map: new Map() };
  const s = k._binMarks, found = s.map.get(key);
  if (found) return void found.owners.add(owner);
  if (box.isEmpty()) return;
  if (!s.root) { s.root = new THREE.Group(); s.root.name = "vilo_sop"; s.scene.add(s.root); }
  const grp = build(box, (k._data.mark && k._data.mark.level) || 0);
  s.root.add(grp); s.map.set(key, { grp, owners: new Set([owner]) });
}
export function hideMarker(k, key, owner) {
  const s = k && k._binMarks, found = s && s.map.get(key);
  if (!found) return;
  found.owners.delete(owner);
  if (found.owners.size) return;
  release(found.grp); s.map.delete(key);
  if (!s.map.size) { release(s.root); s.root = null; }
}
