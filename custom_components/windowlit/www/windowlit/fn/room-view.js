/* How the picture of one room is taken: which piece of the house is kept, where the camera hangs and where the lamps are in the picture.
   Everything is worked out from the outline of the rooms, nothing is set by hand per room. Pure numbers: nothing here is drawn or saved. */

const OUTER = 0.3, INNER = 0.1, FRONT = 0.12;   // metres outside the room that follow: an outer wall, half a wall inside, and the wall nearest the viewer is cut away
const TALL = 2.4, EDGE = 0.6, PIXELS = 900000, NEAR = 0.6, STEP = 8;
export const MOST_LAMPS = 15;   // a screen adds 16 pictures at once, and one of them is the light through the windows

// The room as the viewer sees it: x to the right, z towards the viewer. az is the side the house is looked at from (frame in section-cut.js), in quarter turns.
const turn = (az) => { const a = az * Math.PI / 180, c = Math.round(Math.cos(a)), s = Math.round(Math.sin(a)); return { to: (x, z) => [x * c - z * s, x * s + z * c], from: (u, v) => [u * c + v * s, v * c - u * s] }; };
const turned = (b, f) => { const [a, c] = f(b[0], b[1]), [d, e] = f(b[2], b[3]); return [Math.min(a, d), Math.min(c, e), Math.max(a, d), Math.max(c, e)]; };
const around = (list) => [Math.min(...list.map((b) => b[0])), Math.min(...list.map((b) => b[1])), Math.max(...list.map((b) => b[2])), Math.max(...list.map((b) => b[3]))];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** Does a side of the box (0 left, 1 far, 2 right) have the open air on the other side? others: the boxes of the other rooms on the floor. */
export function outerSide(b, side, others) {
  const strip = side === 0 ? [b[0] - NEAR, b[1], b[0], b[3]] : side === 1 ? [b[0], b[1] - NEAR, b[2], b[1]] : [b[2], b[1], b[2] + NEAR, b[3]];
  return !others.some((o) => Math.min(o[2], strip[2]) - Math.max(o[0], strip[0]) > 0.05 && Math.min(o[3], strip[3]) - Math.max(o[1], strip[1]) > 0.05);
}

/** boxes: the room, one or several [x0, z0, x1, z1]. others: the other rooms on the same floor. y: the height of the floor.
    inner: the room between the faces of its walls, when the outline is drawn round them (innerBox).
    cut: the piece of the house that is drawn, pos and goal: the camera, front: x and z towards the viewer, and where the strip nearest to it begins, fov in degrees, w and h in pixels, at(x, y, z): the place in the picture, 0 to 1, or null. */
export function roomView(boxes, others = [], { az = 0, y = 0, pixels = PIXELS, inner = null } = {}) {
  const T = turn(az), mine = boxes.map((b) => turned(b, T.to)), outline = around(mine), b = inner ? turned(inner, T.to) : outline, next = others.map((o) => turned(o, T.to)), wall = (s) => (outerSide(outline, s, next) ? OUTER : INNER);
  const side = (s) => (s < 2 ? -1 : 1) * (Math.abs(b[s] - outline[s]) > 0.08 && outerSide(outline, s, next) ? Math.abs(b[s] - outline[s]) : wall(s)), cut = [b[0] + side(0), b[1] + side(1), b[2] + side(2), b[3] - FRONT], wide = b[2] - b[0], deep = b[3] - b[1];
  const el = (deep < wide * 1.1 ? 58 : 64) * Math.PI / 180, D = 1.7 * Math.max(wide, deep) + 3.5, s = Math.sin(el), c = Math.cos(el), f = [0, -s, -c], u = [0, c, -s];   // a deep room is looked at from higher up
  let g = [(b[0] + b[2]) / 2, 0.9, (b[1] + b[3]) / 2], cam, x, v;
  for (let i = 0; i < 8; i++) {   // the camera moves sideways until the room lies in the middle
    cam = [g[0], g[1] + D * s, g[2] + D * c]; x = []; v = [];
    for (const X of [cut[0], cut[2]]) for (const Y of [0, TALL]) for (const Z of [cut[1], cut[3]]) { const q = [X - cam[0], Y - cam[1], Z - cam[2]], z = dot(q, f); x.push(q[0] / z); v.push(dot(q, u) / z); }
    const dx = D * (Math.max(...x) + Math.min(...x)) / 2, dy = D * (Math.max(...v) + Math.min(...v)) / 2;
    g = [g[0] + dx, Math.max(0.2, Math.min(1.6, g[1] + u[1] * dy)), g[2] + u[2] * dy];
  }
  const hx = Math.max(...x.map(Math.abs)) * 1.015, hy = Math.max(...v.map(Math.abs)) * 1.02, h = Math.round(Math.sqrt(pixels / (hx / hy)) / STEP) * STEP, w = Math.round(h * hx / hy / STEP) * STEP;
  cam = [g[0], g[1] + D * s, g[2] + D * c];
  const world = (p) => { const [X, Z] = T.from(p[0], p[2]); return [X, p[1] + y, Z]; };
  const at = (X, Y, Z) => { const [a, e] = T.to(X, Z), q = [a - cam[0], Y - y - cam[1], e - cam[2]], z = dot(q, f); if (z <= 0) return null;
    const p = [0.5 + q[0] / z / hx / 2, 0.5 - dot(q, u) / z / hy / 2]; return p.every((n) => n >= 0 && n <= 1) ? p : null; };
  const [fx, fz] = T.from(0, 1);
  return { cut: turned(cut, T.from), front: [fx, fz, cut[3] - EDGE], y, pos: world(cam), goal: world(g), fov: 2 * Math.atan(hy) * 180 / Math.PI, w, h, at };
}

/** Some homes come with their walls turned inside out: every face looks into the wall instead of out from it. A wall is solid, so its volume tells. faces: all upright faces of one shape, as for innerBox. */
export function insideOut(faces) {
  let v = 0, m2 = 0; for (const axis of [0, 1]) { const f = faces.filter((q) => q.axis === axis), all = f.reduce((s, q) => s + q.m2, 0), mid = f.reduce((s, q) => s + q.at * q.m2, 0) / (all || 1); m2 += all; for (const q of f) v += q.sign * (q.at - mid) * q.m2; }
  return v < -0.001 * m2;
}

/** The room between the faces of its walls. A home can be drawn with its outline in, on or round the walls, and the wall nearest the viewer is cut away along its face.
    faces: upright pieces of wall that look into the house, { axis: 0 x or 1 z, sign: the way they look, at: metres, from, to: their ends, m2 }. The largest face near each side counts. */
export function innerBox(boxes, faces, near = 0.5) {
  const b = around(boxes), out = [...b];
  for (let side = 0; side < 4; side++) {
    const axis = side % 2, sign = side < 2 ? 1 : -1, planes = new Map(), lo = b[1 - axis], hi = b[3 - axis];
    for (const f of faces) {
      if (f.axis !== axis || f.sign !== sign) continue; const into = (f.at - b[side]) * sign, share = (Math.min(hi, f.to) - Math.max(lo, f.from)) / Math.max(0.01, f.to - f.from); if (into < -0.15 || into > near || share <= 0) continue;
      const key = Math.round(f.at * 50); planes.set(key, (planes.get(key) || 0) + f.m2 * Math.min(1, share));
    }
    const best = [...planes].sort((p, q) => q[1] - p[1])[0]; if (best && best[1] > 0.25 * (hi - lo)) out[side] = best[0] / 50;
  }
  return out;
}

/** The lamps that light the room: those that hang in it, and those in the rooms it is open to (open: their boxes) if they are close. A lamp on the other side of a wall gives no light.
    lamps: [{ entity, at: [x, y, z] }]. The room's own come first. */
export function roomLamps(boxes, lamps, { open = [], y = 0, tall = TALL, reach = 4 } = {}) {
  const inside = (l, list) => l.at[1] > y - 0.1 && l.at[1] < y + tall + 0.4 && list.some((q) => l.at[0] > q[0] - 0.1 && l.at[0] < q[2] + 0.1 && l.at[2] > q[1] - 0.1 && l.at[2] < q[3] + 0.1);
  const far = (l) => Math.min(...boxes.map((b) => Math.hypot(l.at[0] - Math.min(Math.max(l.at[0], b[0]), b[2]), l.at[2] - Math.min(Math.max(l.at[2], b[1]), b[3]))));
  const own = lamps.filter((l) => inside(l, boxes)), near = lamps.filter((l) => !own.includes(l) && inside(l, open) && far(l) < reach).sort((a, b) => far(a) - far(b));
  return [...own, ...near].slice(0, MOST_LAMPS);
}

/** Which of the other rooms this one is open to: where they meet there is a gap in the wall that is wider than a door. boxes, others: [x0, z0, x1, z1], faces: as for innerBox, from both sides of the walls. Gives their places in others. */
export function openRooms(boxes, others, faces, { gap = 1.3, near = 0.45, tall = 2.2 } = {}) {
  const is = (b, o) => [0, 1].some((axis) => {
    const e = 1 - axis, lo = Math.max(b[e], o[e]), hi = Math.min(b[e + 2], o[e + 2]); if (hi - lo < gap) return false;
    return [[b[axis], o[axis + 2]], [b[axis + 2], o[axis]]].some(([p, q]) => {
      if (Math.abs(p - q) > near) return false; const at = (p + q) / 2, m2 = new Map();
      for (const f of faces) {   // the wall between them has two faces, and each is measured by itself
        if (f.axis !== axis || Math.abs(f.at - at) > near) continue; const share = (Math.min(hi, f.to) - Math.max(lo, f.from)) / Math.max(0.01, f.to - f.from); if (share > 0) { const k = `${f.sign} ${Math.round(f.at * 20)}`; m2.set(k, (m2.get(k) || 0) + f.m2 * Math.min(1, share)); }
      }
      return hi - lo - Math.max(0, ...m2.values()) / tall >= gap;
    });
  });
  return others.map((o, i) => (boxes.some((b) => is(b, o)) ? i : -1)).filter((i) => i >= 0);
}

/** Does a thing hide the room from the viewer? A curtain, a screen or a picture by the wall that is cut away, and what hangs high there: they were seen from behind, as black bars in front of the room.
    box: x0, y0, z0, x1, y1, z1 with the heights over the floor, front and cut: from roomView. */
export function hidesRoom(box, front, cut) {
  const [fx, fz, from] = front, a = fx * box[0] + fz * box[2], b = fx * box[3] + fz * box[5], near = Math.min(a, b), far = Math.max(a, b), side = Math.abs(fx) > 0.5 ? [box[2], box[5], cut[1], cut[3]] : [box[0], box[3], cut[0], cut[2]];
  if (near < from || side[1] < side[2] || side[0] > side[3]) return false;
  return box[1] > 1.2 || (box[4] > 1.4 && far - near < 0.3);
}
