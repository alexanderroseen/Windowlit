

import { THREE, release } from "../overview.js";

const YELLOW = 0xffb020, EDGE = 0x3a2600;
export const binKey = (n) => { const m = /^sopkarl_([a-z0-9]+)_/.exec(n); return m ? m[1] : n; };

// sign above the arrow: when the bin is emptied ("Tomorrow") and what ("Bin A"); always faces the camera
function sign(grp, label, x, y, z) {
  const cv = document.createElement("canvas"), W = 512, H = label.sub ? 176 : 112; cv.width = W; cv.height = H;
  const c = cv.getContext("2d"), font = getComputedStyle(document.body).fontFamily || "sans-serif", tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  c.fillStyle = "#ffb020"; c.beginPath(); c.roundRect(4, 4, W - 8, H - 8, 28); c.fill();
  c.fillStyle = "#14161a"; c.textAlign = "center"; c.textBaseline = "middle";
  const row = (txt, px, weight, cy) => { do { c.font = `${weight} ${px}px ${font}`; px -= 4; } while (px > 24 && c.measureText(txt).width > W - 48); c.fillText(txt, W / 2, cy); };
  row(label.title, 76, 700, label.sub ? 60 : H / 2); if (label.sub) row(label.sub, 52, 500, 130);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(W / H, 1), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, transparent: true, depthTest: false, depthWrite: false }));
  m.geometry.translate(0, 0.5, 0); m.position.set(x, y, z); m.name = "vilo_sop"; m.raycast = () => {}; m.renderOrder = 33; m.frustumCulled = false;
  m.onBeforeRender = (r, s, cam) => {   // same size on the screen at any distance: readable from the sofa
    const h = cam.isPerspectiveCamera ? cam.position.distanceTo(m.position) * Math.tan(cam.fov * Math.PI / 360) * 2 * (label.sub ? 0.075 : 0.05) : 1;
    m.quaternion.copy(cam.quaternion); m.scale.setScalar(h); m.updateMatrixWorld();
  };
  grp.add(m);
}

function build(box, ground, label) {
  const grp = new THREE.Group(), x = (box.min.x + box.max.x) / 2, z = (box.min.z + box.max.z) / 2, r = Math.max(box.max.x - box.min.x, box.max.z - box.min.z) * 0.55;
  const add = (geo, color, order, y, o) => {
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, toneMapped: false, transparent: true, depthWrite: false, ...o }));
    m.position.set(x, y, z); m.name = "vilo_sop"; m.raycast = () => {}; m.renderOrder = order; grp.add(m); return m;
  };
  const flat = { side: THREE.DoubleSide };
  add(new THREE.RingGeometry(Math.max(r - 0.06, 0.01), r + 0.24, 32), EDGE, 29, ground + 0.17, flat).rotation.x = -Math.PI / 2;
  add(new THREE.RingGeometry(r, r + 0.18, 32), YELLOW, 30, ground + 0.18, flat).rotation.x = -Math.PI / 2;
  add(new THREE.ConeGeometry(0.5, 0.89, 16), EDGE, 31, box.max.y + 1.1, { depthTest: false, side: THREE.BackSide }).rotation.x = Math.PI;
  add(new THREE.ConeGeometry(0.42, 0.75, 16), YELLOW, 32, box.max.y + 1.1, { depthTest: false }).rotation.x = Math.PI;
  if (label) sign(grp, label, x, box.max.y + 1.75, z);
  grp.name = "vilo_sop";
  return grp;
}

export function showMarker(k, key, owner, box, label) {
  if (!k._binMarks || k._binMarks.scene !== k._scen) k._binMarks = { scene: k._scen, root: null, map: new Map() };
  const s = k._binMarks, found = s.map.get(key);
  if (found && !(label && !found.label)) return void found.owners.add(owner);
  if (found) { release(found.grp); s.map.delete(key); }   // the 3D rule marked it first without a sign: draw again with the day
  if (box.isEmpty()) return;
  if (!s.root) { s.root = new THREE.Group(); s.root.name = "vilo_sop"; s.scene.add(s.root); }
  const grp = build(box, (k._data.mark && k._data.mark.level) || 0, label);
  s.root.add(grp); s.map.set(key, { grp, label, owners: new Set([...(found ? found.owners : []), owner]) });
}
export function hideMarker(k, key, owner) {
  const s = k && k._binMarks, found = s && s.map.get(key);
  if (!found) return;
  found.owners.delete(owner);
  if (found.owners.size) return;
  release(found.grp); s.map.delete(key);
  if (!s.map.size) { release(s.root); s.root = null; }
}
