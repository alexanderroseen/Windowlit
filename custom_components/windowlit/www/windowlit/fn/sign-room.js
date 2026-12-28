import { THREE, NEAR_SIGN, signsMade } from "../overview.js";

// The signs with a text in the 3D picture do not lie on top of each other. The one that matters most stands where it belongs, the others move up, down or
// aside in the picture; a value that finds no room is hidden until there is some, for example nearer by. Only the picture moves: the place in the house, and
// what somebody has chosen to show (sign.visible), are left alone. The signs of the networks have a rule of their own in network-signs.js.
const GAP = 3, BACK = 6, READ = 30;   // READ: px, the sign of a robot or a pet with its two lines can be read from there
/* Lowest first. What has only one sign, or moves, is never hidden; nor is a sign with userData.stays, such as the meter and what gives power. */
const RANK = { robots: 0, pets: 0, outdoor: 1, bus: 2, indoor: 3, power: 4, sun: 5 }, STAYS = new Set(["robots", "pets", "outdoor", "bus", "sun"]);
export const rankOf = (sort) => RANK[sort] ?? 4;

/** Where a sign may lie, as [dx, dy] in px from its own place: there, then half and whole steps over and under it, then aside. far: also further away. */
export function places(w, h, far) {
  const v = h + GAP, a = w + GAP, out = [[0, 0]];
  for (const n of [0.5, 1, 1.5]) out.push([0, -v * n], [0, v * n]);
  out.push([-a / 2, -v], [a / 2, -v], [-a / 2, v], [a / 2, v], [-a, 0], [a, 0]);
  if (far) for (let n = 2; n <= 6; n++) out.push([0, -v * n], [0, v * n], [-a, -v * n], [a, -v * n]);
  return out;
}
const hits = (q, taken, m) => { let sum = 0; for (const t of taken) { const x = Math.min(q[2], t[2]) - Math.max(q[0], t[0]) + m, y = Math.min(q[3], t[3]) - Math.max(q[1], t[1]) + m; if (x > 0 && y > 0) sum += x * y; } return sum; };

/** Gives every sign `spot` (its number in places, -1 for hidden) and `at` ([dx, dy] or null). list: {x, y, w, h, rank, stays, spot}, fixed: rectangles nothing may cover.
 *  A sign goes home, or comes back, only when there is a little more room than it needs, so that it does not jump to and fro at the limit. */
export function makeRoom(list, fixed = []) {
  const taken = fixed.slice(), order = list.map((s, i) => ({ s, i })).sort((a, b) => a.s.rank - b.s.rank || a.i - b.i);
  for (const { s } of order) {
    const all = places(s.w, s.h, s.stays), was = s.spot ?? 0, q = (d) => [s.x + d[0] - s.w / 2, s.y + d[1] - s.h / 2, s.x + d[0] + s.w / 2, s.y + d[1] + s.h / 2];
    let best = -1, least = Infinity;
    for (const [i, m] of [[0, was === 0 ? 0 : BACK], ...(was > 0 && was < all.length ? [[was, 0]] : []), ...all.map((_, i) => [i, was < 0 ? BACK : 0])]) {
      const c = hits(q(all[i]), taken, m); if (c < least) { least = c; best = i; if (!c) break; }
    }
    if (least > 0 && !s.stays) best = -1;
    s.spot = best; s.at = best < 0 ? null : all[best]; if (s.at) taken.push(q(s.at));
  }
  return list;
}

const v = new THREE.Vector3(), size = new THREE.Vector3(), clip = new THREE.Vector4();
const shown = (o, scene) => { for (let q = o; q; q = q.parent) { if (!q.visible) return false; if (q === scene) return true; } return false; };

/** One card's signs. signs(): every sign there is, also those of other cards. */
export class SignRoom {
  constructor(card, signs = signsMade) { this.k = card; this.signs = signs; this.key = ""; }
  /** Before every picture. The same signs at the same place in the picture are not counted again. */
  frame() {
    const k = this.k, cam = k._cam, f = k._frame_el; if (!cam || !f || !k._scen) return;
    const W = f.clientWidth, H = f.clientHeight, P = cam.projectionMatrix.elements, list = [], fixed = []; let key = `${W}|${H}`;
    cam.updateMatrixWorld();
    for (const o of this.signs()) {
      if (!shown(o, k._scen)) continue;
      o.updateWorldMatrix(true, false); v.setFromMatrixPosition(o.matrixWorld); size.setFromMatrixScale(o.matrixWorld);
      k._inPicture?.(v);   // the storeys may be drawn apart
      clip.set(v.x, v.y, v.z, 1).applyMatrix4(cam.matrixWorldInverse).applyMatrix4(cam.projectionMatrix);
      const away = clip.w <= 0 || clip.z > clip.w, m = (P[5] * H) / 2 / clip.w, small = (NEAR_SIGN.on || o.userData.small) && cam.isPerspectiveCamera ? Math.min(1, (NEAR_SIGN.most * H) / (size.y * m || 1)) : 1;
      const x = ((clip.x / clip.w + 1) / 2) * W, y = ((1 - clip.y / clip.w) / 2) * H, w = size.x * m * small, h = size.y * m * small;
      if (away || w < 2 || x + w / 2 < 0 || x - w / 2 > W || y + h / 2 < 0 || y - h / 2 > H) continue;
      if (k._view2d && h < READ && (o.userData.sort === "robots" || o.userData.sort === "pets")) { o.material.visible = false; key += `|-${o.id}`; continue; }   // the whole home as a plan: the robot itself is seen, and what it does is told when it is pressed
      key += `|${o.id},${Math.round(x)},${Math.round(y)},${Math.round(w)}`;
      if (o.isSprite && o.userData.sort && o.userData.sort !== "cameras") list.push({ o, x, y, w, h, rank: rankOf(o.userData.sort), stays: !!o.userData.stays || STAYS.has(o.userData.sort), spot: o.userData.spot });
      else fixed.push([x - w / 2, y - h / 2, x + w / 2, y + h / 2]);   // a camera, a machine at work, a leak, a mark for something wrong: these stay where they are
    }
    if (key === this.key) return; this.key = key;
    for (const s of makeRoom(list, fixed)) {
      s.o.userData.spot = s.spot; s.o.material.visible = !!s.at;
      if (s.at) s.o.center.set(0.5 - s.at[0] / s.w, 0.5 + s.at[1] / s.h);
    }
  }
}
