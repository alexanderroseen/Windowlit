

import { THREE, release } from "../overview.js";
import { groundAt } from "./ground-height.js";

const MARK = 0xefe4d0, EDGE = 0x2a2621;
export const binKey = (n) => { const m = /^sopkarl_([a-z0-9]+)_/.exec(n); return m ? m[1] : n; };

// a small tag that points at the bin, with the day it is emptied ("23/12", "Today"). What is collected is in the text on the right;
// the tag only has to say which bin and when, so it stays dark and small and does not cover the house.
export const TAG = 0.036;   // the tag's height, as a part of the picture's height
const STEP = 1.24;   // a tag with its tip, in tag heights
/** How far each tag must rise so that none covers another: the lowest on the screen stays, those behind it step up. tags: { x, y, w } in tag heights. */
export function spread(tags) {
  const lift = tags.map(() => 0), placed = [];
  for (const i of tags.map((_, n) => n).sort((a, b) => tags[a].y - tags[b].y || a - b)) {
    const a = tags[i]; let y = a.y;
    for (const q of placed) if (Math.abs(q.x - a.x) < (q.w + a.w) / 2 && y < q.y + STEP && y > q.y - STEP) y = q.y + STEP;
    lift[i] = y - a.y; placed.push({ ...a, y }); placed.sort((q, r) => q.y - r.y);
  }
  return lift;
}
const P = new THREE.Vector3(), MOVE = new THREE.Matrix4();
function liftOf(m, cam, all) {
  const o = [...all].filter((x) => x.parent); if (o.length < 2 || !cam.isPerspectiveCamera) return 0;
  return spread(o.map((x) => { P.copy(x.position).project(cam); return { x: (P.x * cam.aspect) / (2 * TAG), y: P.y / (2 * TAG), w: x.userData.w }; }))[o.indexOf(m)] || 0;
}
function sign(grp, text, x, y, z, all) {
  const cv = document.createElement("canvas"), c = cv.getContext("2d"), font = `600 60px ${getComputedStyle(document.body).fontFamily || "sans-serif"}`, H = 96, TIP = 20;
  c.font = font; const W = Math.ceil(c.measureText(text).width) + 64; cv.width = W; cv.height = H + TIP;
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  c.font = font; c.fillStyle = "#1d1a17"; c.strokeStyle = "#efe4d0"; c.lineWidth = 4; c.textAlign = "center"; c.textBaseline = "middle";
  c.beginPath(); c.roundRect(3, 3, W - 6, H - 6, 30); c.fill(); c.stroke();
  c.beginPath(); c.moveTo(W / 2 - 18, H - 5); c.lineTo(W / 2, H + TIP - 4); c.lineTo(W / 2 + 18, H - 5); c.fill(); c.stroke();
  c.fillStyle = "#efe4d0"; c.fillText(text, W / 2, H / 2 + 2);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(W / H, (H + TIP) / H), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, transparent: true, depthTest: false, depthWrite: false }));
  m.geometry.translate(0, (H + TIP) / H / 2, 0); m.position.set(x, y, z); m.userData.w = W / H + 0.1; all.add(m); m.name = "vilo_sop"; m.raycast = () => {}; m.renderOrder = 33; m.frustumCulled = false;
  m.onBeforeRender = (r, s, cam) => {   // same size on the screen at any distance
    const h = cam.isPerspectiveCamera ? cam.position.distanceTo(m.position) * Math.tan(cam.fov * Math.PI / 360) * 2 * TAG : 0.4;
    m.quaternion.copy(cam.quaternion); m.scale.setScalar(h); m.updateMatrixWorld();
    const up = liftOf(m, cam, all); if (up) { P.set(0, up * h, 0).applyQuaternion(cam.quaternion); m.matrixWorld.premultiply(MOVE.makeTranslation(P)); }
  };
  grp.add(m);
}

function build(box, ground, label, all) {
  const grp = new THREE.Group(), x = (box.min.x + box.max.x) / 2, z = (box.min.z + box.max.z) / 2, r = Math.max(box.max.x - box.min.x, box.max.z - box.min.z) * 0.55;
  const add = (geo, color, order, y, o) => {
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, toneMapped: false, transparent: true, depthWrite: false, ...o }));
    m.position.set(x, y, z); m.name = "vilo_sop"; m.raycast = () => {}; m.renderOrder = order; grp.add(m); return m;
  };
  const flat = { side: THREE.DoubleSide };
  if (!label || label.ring !== false) {   // around what stands on the ground, not under a window
    add(new THREE.RingGeometry(Math.max(r - 0.06, 0.01), r + 0.24, 32), EDGE, 29, ground + 0.17, flat).rotation.x = -Math.PI / 2;
    add(new THREE.RingGeometry(r, r + 0.18, 32), MARK, 30, ground + 0.18, flat).rotation.x = -Math.PI / 2;
  }
  if (label) { if (label.title) sign(grp, label.title, x, box.max.y + 0.15, z, all); }   // the tag points at the bin itself: no arrow
  else {
    add(new THREE.ConeGeometry(0.5, 0.89, 16), EDGE, 31, box.max.y + 1.1, { depthTest: false, side: THREE.BackSide }).rotation.x = Math.PI;
    add(new THREE.ConeGeometry(0.42, 0.75, 16), MARK, 32, box.max.y + 1.1, { depthTest: false }).rotation.x = Math.PI;
  }
  grp.name = "vilo_sop";
  return grp;
}

export function showMarker(k, key, owner, box, label) {
  if (!k._binMarks || k._binMarks.scene !== k._scen) k._binMarks = { scene: k._scen, root: null, map: new Map(), tags: new Set() };
  const s = k._binMarks, found = s.map.get(key);
  if (found && !(label && !found.label)) return void found.owners.add(owner);
  if (found) { for (const m of s.tags) if (m.parent === found.grp) s.tags.delete(m); release(found.grp); s.map.delete(key); }   // the 3D rule marked it first without a sign: draw again with the day
  if (box.isEmpty()) return;
  if (!s.root) { s.root = new THREE.Group(); s.root.name = "vilo_sop"; s.scene.add(s.root); }
  const grp = build(box, groundAt(k._data, (box.min.x + box.max.x) / 2, (box.min.z + box.max.z) / 2), label, s.tags);
  s.root.add(grp); s.map.set(key, { grp, label, owners: new Set([...(found ? found.owners : []), owner]) });
}
export function hideMarker(k, key, owner) {
  const s = k && k._binMarks, found = s && s.map.get(key);
  if (!found) return;
  found.owners.delete(owner);
  if (found.owners.size) return;
  for (const m of s.tags) if (m.parent === found.grp) s.tags.delete(m);
  release(found.grp); s.map.delete(key);
  if (!s.map.size) { release(s.root); s.root = null; }
}
