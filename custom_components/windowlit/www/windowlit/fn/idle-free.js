// The house never lies behind the text of the screensaver. The picture is moved sideways and up or down inside the camera
// (a view offset, so the chosen angle stays the same), and a view nobody has saved is also taken a little further away.
const EDGE = 0.015, STEP = 0.02, REACH = 0.3, FAR = [1, 1.08, 1.16, 1.25], CHECK_MS = 4000, EASE = 0.04;

/** The eight corners of the house on the screen, 0–1 from the upper left. pose: { m, a, e, l } as in the screensaver, half: tan(fov / 2). height: from the ground, or [from, to]. */
export function onScreen(box, height, { m, a, e, l }, half, aspect) {
  const ce = Math.cos(e), se = Math.sin(e), sa = Math.sin(a), ca = Math.cos(a), out = [];
  for (const x of [box[0], box[2]]) for (const z of [box[1], box[3]]) for (const y of Array.isArray(height) ? height : [0, height]) {
    const qx = x - m.x, qy = y - m.y, qz = z - m.z, depth = Math.max(0.1, l - (qx * ce * sa + qy * se + qz * ce * ca));
    out.push([0.5 + (qx * ca - qz * sa) / (depth * half * aspect * 2), 0.5 - (-qx * se * sa + qy * ce - qz * se * ca) / (depth * half * 2)]);
  }
  return outline(out);
}
function outline(P) {
  const s = [...P].sort((p, q) => p[0] - q[0] || p[1] - q[1]), cross = (o, p, q) => (p[0] - o[0]) * (q[1] - o[1]) - (p[1] - o[1]) * (q[0] - o[0]);
  const half = (list) => { const u = []; for (const q of list) { while (u.length > 1 && cross(u[u.length - 2], u[u.length - 1], q) <= 0) u.pop(); u.push(q); } u.pop(); return u; };
  return half(s).concat(half(s.reverse()));
}
/** How much of the rectangle [x0, y0, x1, y1] the outline P covers, as a share of the screen. */
export function covered(P, [x0, y0, x1, y1]) {
  for (const [i, limit, sign] of [[0, x0, 1], [0, x1, -1], [1, y0, 1], [1, y1, -1]]) {
    const out = [];
    for (let n = 0; n < P.length; n++) {
      const p = P[n], q = P[(n + 1) % P.length], dp = (p[i] - limit) * sign, dq = (q[i] - limit) * sign;
      if (dp >= 0) out.push(p);
      if (dp * dq < 0) { const u = dp / (dp - dq); out.push([p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u]); }
    }
    P = out; if (!P.length) return 0;
  }
  let sum = 0; for (let n = 0; n < P.length; n++) { const p = P[n], q = P[(n + 1) % P.length]; sum += p[0] * q[1] - q[0] * p[1]; }
  return Math.abs(sum) / 2;
}
const moved = (P, x, y) => P.map((p) => [p[0] + x, p[1] + y]);
const outside = (P) => P.reduce((s, p) => s + Math.max(0, EDGE - p[0], p[0] - 1 + EDGE) + Math.max(0, EDGE - p[1], p[1] - 1 + EDGE), 0);

/** The smallest move that frees the house from the texts. outlinesAt(far) gives its outlines at that distance. Returns { x, y, far, behind }. */
export function freePlace(outlinesAt, texts, mayBack = true) {
  let best = null;
  for (const far of mayBack ? FAR : [1]) {
    const list = outlinesAt(far), still = list.reduce((s, P) => s + outside(P), 0); let mine = null;
    const attempt = (x, y) => {
      let behind = 0, cut = -still;
      for (const P of list) { const Q = moved(P, x, y); cut += outside(Q); for (const r of texts) behind += covered(Q, r); }
      const cost = behind * 100 + Math.max(0, cut) * 40 + Math.hypot(x, y) + (far - 1) * 0.8;
      if (!mine || cost < mine.cost - 1e-9) mine = { x: x || 0, y: y || 0, far, behind, cost };
    };
    const search = (cx, cy, reach, step) => { const n = Math.round(reach / step); for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) attempt(cx + i * step, cy + j * step); };
    attempt(0, 0);
    if (mine.behind > 0) { search(0, 0, REACH, STEP * 3); search(mine.x, mine.y, STEP * 2, STEP); }
    if (!best || mine.cost < best.cost - 1e-9) best = mine;
    if (best.behind < 1e-4) break;
  }
  return best;
}

function textAreas(rest) {
  const F = rest.el.getBoundingClientRect(); if (!F.width || !F.height) return null;
  const parts = [rest.el.querySelector(".vilo-info"), rest.el.querySelector(".vilo-vader"), ...rest.el.querySelectorAll(".vilo-kol>*")];
  return parts.filter(Boolean).map((e) => e.getBoundingClientRect()).filter((r) => r.width > 2 && r.height > 2)
    .map((r) => [(r.left - F.left) / F.width - EDGE, (r.top - F.top) / F.height - EDGE, (r.right - F.left) / F.width + EDGE, (r.bottom - F.top) / F.height + EDGE]);
}
function apply(k, s) {
  const c = k._cam; if (!c || !c.setViewOffset) return;
  if (Math.abs(s.x) + Math.abs(s.y) < 1e-4) { if (c.view && c.view.enabled) c.clearViewOffset(); } else c.setViewOffset(c.aspect, 1, -s.x * c.aspect, -s.y, c.aspect, 1);   // three.js sets the aspect of the camera to the first two
}

/** One per rest. angles(): the angles the camera passes; pose: { m, e, l }; box and height: the house. */
export class FreeView {
  constructor(rest) { this.rest = rest; this.now = null; this.goal = { x: 0, y: 0, far: 1 }; this.t = 0; }
  look(pose, angles, box, height, saved, at = Date.now()) {
    if (this.now && at - this.t < CHECK_MS) return this.goal;
    this.t = at; const texts = textAreas(this.rest), c = this.rest.k._cam; if (!texts || !box) return this.goal;
    const key = JSON.stringify([texts.map((r) => r.map((v) => Math.round(v * 50))), angles.map((a) => a.toFixed(2)), pose.l.toFixed(1), c.aspect.toFixed(2)]);
    if (key === this.key) return this.goal;
    this.key = key; const half = Math.tan((c.fov * Math.PI) / 360);
    return (this.goal = freePlace((far) => angles.map((a) => onScreen(box, height, { ...pose, a, l: pose.l * far }, half, c.aspect)), texts, !saved));
  }
  /** Moves towards the goal: at once when the picture stands still, softly while the camera moves. Returns the distance factor. */
  step(calm) {
    const g = this.goal, n = this.now;
    this.now = calm || !n ? { x: g.x, y: g.y, far: g.far } : { x: n.x + (g.x - n.x) * EASE, y: n.y + (g.y - n.y) * EASE, far: n.far + (g.far - n.far) * EASE };
    apply(this.rest.k, this.now); return this.now.far;
  }
  of() { this.now = null; this.key = null; apply(this.rest.k, { x: 0, y: 0 }); }
}
