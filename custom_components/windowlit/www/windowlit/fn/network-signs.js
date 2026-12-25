import { THREE, textSign } from "../overview.js";

// The signs in every network (Wi-Fi, Zigbee, Z-Wave, Matter). One rule: a sign that would lie over another one moves to another side of its node, and is hidden
// when there is no room. The chosen node, the ones that do not respond and the client that is asked for are always shown.
const PX = 27 / 92, GAP = 4, LONG = 28, EDGE = 5;
export const RANK = { chosen: 0, gone: 1, main: 2, weak: 3, node: 4, end: 5 };
export const shorten = (s) => { const a = [...String(s)]; return a.length > LONG ? a.slice(0, LONG - 1).join("").trimEnd() + "…" : a.join(""); };

/** A sign just as wide as its text. o: {id, rank, must, r: free distance from the middle in px, middle: it may lie on the spot itself} */
export function nameSign(rows, o, frame = "#ffffff") {
  const height = rows.length > 1 ? 150 : 92, sp = textSign(rows.map(shorten), { width: 110, height, frame });
  sp.renderOrder = 24; sp.userData.form = sp.scale.y / sp.scale.x; sp.userData.px = (height * PX) / sp.userData.form; sp.userData.sign = { r: 0, spot: 0, ...o };
  return sp;
}

/** Nodes that only have a room stand in the middle of it. Several in one room are spread around the middle, inside its walls. list: [{id, p, type}], rooms: [{box: [x0, z0, x1, z1]}] */
export function spread(list, rooms) {
  const at = new Map();
  for (const n of list) if (n.type === "room") { const key = `${n.p.x.toFixed(1)},${n.p.z.toFixed(1)}`; (at.get(key) || at.set(key, []).get(key)).push(n); }
  for (const g of at.values()) {
    if (g.length < 2) continue;
    const { x, z } = g[0].p, room = (rooms || []).find((r) => r.box && x >= r.box[0] && x <= r.box[2] && z >= r.box[1] && z <= r.box[3]), inside = (v, a, b) => (b - a < 0.8 ? (a + b) / 2 : Math.min(b - 0.4, Math.max(a + 0.4, v)));
    g.sort((a, b) => (a.id < b.id ? -1 : 1)).forEach((n, i) => {
      const r = 0.75 * Math.sqrt(i), v = i * 2.39996, px = x + r * Math.cos(v), pz = z + r * Math.sin(v);   // the seeds of a sunflower: even, however many
      n.p.x = room ? inside(px, room.box[0], room.box[2]) : px; n.p.z = room ? inside(pz, room.box[1], room.box[3]) : pz;
    });
  }
  return list;
}

/** Where a sign may lie, as [dx, dy] in px from its node: under, over, beside; the ones that must be seen may also go further away. */
export function spots(s) {
  const r = s.r + GAP, v = r + s.h / 2, a = r + s.w / 2, out = s.middle ? [[0, 0]] : [];
  if (s.stack) for (let i = 0; i < 4; i++) out.push([0, v + i * (s.h + GAP)]);   // devices at one node are a list under it: above it they would seem to belong to the next node
  out.push([0, v], [0, -v], [a, 0], [-a, 0]);
  if (s.must) for (let i = 1; i <= 7; i++) { const d = v + i * (s.h + GAP); out.push([0, d], [0, -d], [a, d - v], [a, v - d], [-a, d - v], [-a, v - d]); }
  return out;
}
const over = (a, b, m) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0]) + m) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]) + m);
const rect = (s, d) => [s.x + d[0] - s.w / 2, s.y + d[1] - s.h / 2, s.x + d[0] + s.w / 2, s.y + d[1] + s.h / 2];

/** Gives every sign `at` ([dx, dy]) or null for hidden. list: {x, y, w, h, r, rank, must, middle, spot, id}; block: the icons, {x, y, r, id}. frame: [width, height]. */
export function layOut(list, block, frame) {
  const taken = [], icons = block.map((b) => ({ id: b.id, q: [b.x - b.r, b.y - b.r, b.x + b.r, b.y + b.r] }));
  for (const s of list.slice().sort((a, b) => a.rank - b.rank || a.order - b.order)) {
    const all = spots(s), m = s.spot < 0 ? 5 : 1; s.at = null;
    if (s.x < 0 || s.y < 0 || s.x > frame[0] || s.y > frame[1]) { if (s.must) s.at = all[0]; continue; }   // its node is outside the picture
    let best = null, least = Infinity;
    const first = s.spot > 0 && s.spot < (s.middle ? 5 : 4) ? s.spot : 0;   // a place further away is left as soon as there is room beside the node
    for (let j = 0; j < all.length; j++) {
      const i = j === 0 ? first : j <= first ? j - 1 : j, q = rect(s, all[i]);   // the side it had is asked first, so that it does not jump
      let c = 0; for (const t of taken) c += over(q, t, m);
      if (c && !s.must) continue;
      const out = Math.max(0, EDGE - q[0], q[2] - frame[0] + EDGE) + Math.max(0, EDGE - q[1], q[3] - frame[1] + EDGE);
      if (out && !s.must) continue;
      c = c * 100 + out * 1000; for (const b of icons) if (b.id !== s.id) c += over(q, b.q, 0);
      if (c < least) { least = c; best = i; if (!c) break; }
    }
    if (best == null || (!s.must && least > s.w * s.h * 0.1)) { s.spot = -1; continue; }   // it would hide the icons of others
    s.spot = best; s.at = all[best]; taken.push(rect(s, s.at));
  }
  return list;
}

/** Lays out the signs in the groups. The same picture from the same place is not counted again. */
export function settle(card, holder, groups, block, chosen, version) {
  const cam = card._cam, f = card._frame_el; if (!cam || !f) return;
  const W = f.clientWidth, H = f.clientHeight || 1, small = W < 600 ? 0.8 : 1, key = `${version}|${chosen}|${W}|${H}|${cam.fov}|${[...cam.matrixWorld.elements].map((v) => v.toFixed(3)).join()}`;
  if (holder._signKey === key) return; holder._signKey = key;
  const v = new THREE.Vector3(), at = (p) => { v.copy(p).project(cam); return v.z > 1 ? null : { x: ((v.x + 1) / 2) * W, y: ((1 - v.y) / 2) * H }; }, list = [];
  for (const g of groups) if (g) g.traverse((o) => {
    const s = o.isSprite && o.userData.sign; if (!s) return;
    const p = at(o.getWorldPosition(new THREE.Vector3())), mine = chosen != null && s.id === chosen, w = o.userData.px * small;
    o.visible = false; if (!p) return;
    list.push({ o, ...p, w, h: w * o.userData.form, r: s.r * small, id: s.id, must: !!s.must || mine, rank: mine ? RANK.chosen : s.rank ?? RANK.node, middle: s.middle, spot: s.spot, order: list.length });
  });
  layOut(list, block.map((b) => { const p = at(b.p); return p && { ...p, r: b.r * small, id: b.id }; }).filter(Boolean), [W, H]);
  for (const s of list) {
    s.o.userData.sign.spot = s.spot; if (!s.at) continue;
    s.o.visible = true; s.o.center.set(0.5 - s.at[0] / s.w, 0.5 + s.at[1] / s.h);
  }
}
