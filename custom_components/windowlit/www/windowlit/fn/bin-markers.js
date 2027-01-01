

import { THREE, release } from "../overview.js";
import { groundAt } from "./ground-height.js";
import { signSize } from "./sign-size.js";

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
const P = new THREE.Vector3(), VIEW = new THREE.Vector2(), MOVE = new THREE.Matrix4();
function liftOf(m, cam, all) {
  const o = [...all].filter((x) => x.parent); if (o.length < 2 || !cam.isPerspectiveCamera) return 0;
  return spread(o.map((x) => { P.copy(x.position).project(cam); return { x: (P.x * cam.aspect) / (2 * TAG), y: P.y / (2 * TAG), w: x.userData.w }; }))[o.indexOf(m)] || 0;
}
function sign(grp, text, x, y, z, all) {
  const cv = document.createElement("canvas"), c = cv.getContext("2d"), font = `600 60px ${getComputedStyle(document.body).fontFamily || "sans-serif"}`, H = 96, TIP = 20;
  c.font = font; const W = Math.ceil(c.measureText(text).width) + 64; cv.width = W; cv.height = H + TIP;
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  c.font = font; c.fillStyle = "#1d1a17"; c.strokeStyle = "#efe4d0"; c.lineWidth = 4; c.direction = "ltr"; c.textAlign = "center"; c.textBaseline = "middle";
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

/** The arrow is 0.89 m high from afar and never more than this on the screen. */
export const ARROW = 0.89, ARROW_PX = 44;
const GAP = 0.06, BAND = 0.12, RIM = 0.05, BESIDE = 0.35;   // metres: from the bin to the line, how wide it is, its dark rim, and how far apart bins may stand and still be one row
/** Where the bins stand, by their keys: Map(key -> Box3). */
export function binBoxes(d) {
  const out = new Map();
  for (const o of (d && d.object) || []) {
    const key = o.bin ? o.n : /^sopkarl_/.test(o.n || "") ? binKey(o.n) : ""; if (!key) continue;
    const box = out.get(key) || out.set(key, new THREE.Box3()).get(key); for (const q of o.d || []) for (let i = 0; i + 2 < (q.p || []).length; i += 3) box.expandByPoint(P.set(q.p[i] / 100, q.p[i + 1] / 100, q.p[i + 2] / 100));
  }
  return out;
}
/** What the line goes round: the bin and the ones that stand beside it. Round one of them alone it was cut off by the next one. */
export function rowOf(boxes, key, box) {
  const out = box.clone(), left = new Map(boxes); if (!left.delete(key)) return out;
  for (let more = true; more;) { more = false; for (const [n, b] of left) if (!b.isEmpty() && b.min.x < out.max.x + BESIDE && b.max.x > out.min.x - BESIDE && b.min.z < out.max.z + BESIDE && b.max.z > out.min.z - BESIDE) { out.union(b); left.delete(n); more = true; } }
  return out;
}
/** A line with round corners round a box, lying on the ground. from and to: how far outside the box it begins and ends. */
function line(box, from, to) {
  const x = (box.max.x - box.min.x) / 2, z = (box.max.z - box.min.z) / 2, path = (s, d) => { const a = x + d, b = z + d; s.moveTo(-x, -b); s.lineTo(x, -b); s.absarc(x, -z, d, -Math.PI / 2, 0); s.lineTo(a, z); s.absarc(x, z, d, 0, Math.PI / 2); s.lineTo(-x, b); s.absarc(-x, z, d, Math.PI / 2, Math.PI); s.lineTo(-a, -z); s.absarc(-x, -z, d, Math.PI, Math.PI * 1.5); return s; };
  const shape = path(new THREE.Shape(), to); shape.holes.push(path(new THREE.Path(), from)); return new THREE.ShapeGeometry(shape, 8);
}

function build(box, ground, label, all, row = box) {
  const grp = new THREE.Group(), x = (box.min.x + box.max.x) / 2, z = (box.min.z + box.max.z) / 2;
  const add = (geo, color, order, y, o) => {
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, toneMapped: false, transparent: true, depthWrite: false, ...o }));
    m.position.set(x, y, z); m.name = "vilo_sop"; m.raycast = () => {}; m.renderOrder = order; grp.add(m); return m;
  };
  const flat = { side: THREE.DoubleSide };
  if (!label || label.ring !== false) {   // around what stands on the ground, not under a window
    for (const [rim, color, order, y] of [[RIM, EDGE, 29, 0.17], [0, MARK, 30, 0.18]]) {
      const m = add(line(row, GAP + RIM - rim, GAP + RIM + BAND + rim), color, order, ground + y, flat); m.rotation.x = -Math.PI / 2; m.position.x = (row.min.x + row.max.x) / 2; m.position.z = (row.min.z + row.max.z) / 2; m.userData.line = true;
    }
  }
  if (label) { if (label.title) sign(grp, label.title, x, box.max.y + 0.15, z, all); }   // the tag points at the bin itself: no arrow
  else {
    // The point stays over the bin while the arrow keeps under its largest size on the screen.
    for (const [w, h, color, order, o] of [[0.5, ARROW, EDGE, 31, { side: THREE.BackSide }], [0.42, 0.75, MARK, 32, {}]]) {
      const m = add(new THREE.ConeGeometry(w, h, 16).rotateX(Math.PI).translate(0, ARROW / 2, 0), color, order, box.max.y + 0.3, { depthTest: false, ...o }); m.frustumCulled = false; m.userData.arrow = true;
      m.onBeforeRender = (r, s, cam) => { m.scale.setScalar(signSize(cam, r.getSize(VIEW).y, m.position, ARROW, ARROW_PX) / ARROW); m.updateMatrixWorld(); };
    }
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
  const grp = build(box, groundAt(k._data, (box.min.x + box.max.x) / 2, (box.min.z + box.max.z) / 2), label, s.tags, rowOf(binBoxes(k._data), key, box));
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
