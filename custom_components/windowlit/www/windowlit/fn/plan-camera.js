// The camera of the plan, and the height the walls are cut at. The picture of the quick card (quick-render.js) and the 2D view of the 3D card (drawing2d.js)
// both read them here, so that the two plans are seen from the same place, through the same lens and with the same cut.
export const PLAN_FOV = 20;   // degrees: narrow enough for a plan, wide enough for the garage doors and the strings of lights on the walls to be seen
export const PLAN_CUT = 1.0;  // metres above the floor
export const WALL = 0.45;     // metres outside the rooms: the outer walls are part of the plan

export const half = (fov) => Math.tan(fov * Math.PI / 360);
/** How many times farther away the camera has to be when the lens goes from one angle to another and the home is to stay as large. */
export const fartherBy = (from, to) => half(from) / half(to);

/** The camera straight above the house. az is the side the section is looked at from (frame in section-cut.js): the same room is in the same place in both, and in the 3D view from above. */
export function planView(boxes, az, north, aspect, margin = 0.04) {
  const l = Math.hypot(...(north || [])) || 0, N = l ? [north[0] / l, north[1] / l] : [0, -1], a = az * Math.PI / 180;
  const up = [-Math.round(Math.sin(a)) || 0, -Math.round(Math.cos(a)) || 0], rt = [-up[1] || 0, up[0]], u = [], v = [];
  for (const b of boxes) for (const X of [b[0], b[2]]) for (const Z of [b[1], b[3]]) { u.push(X * rt[0] + Z * rt[1]); v.push(X * up[0] + Z * up[1]); }
  const a0 = Math.min(...u), a1 = Math.max(...u), b0 = Math.min(...v), b1 = Math.max(...v), w = a1 - a0, h = b1 - b0, cu = (a0 + a1) / 2, cv = (b0 + b1) / 2;
  const cx = cu * rt[0] + cv * up[0], cz = cu * rt[1] + cv * up[1], eps = 0.001;
  const d = Math.max(h / 2 + WALL, (w / 2 + WALL) / aspect) / (1 - margin) / half(PLAN_FOV);
  return { pos: [cx - up[0] * Math.sin(eps) * d, Math.cos(eps) * d, cz - up[1] * Math.sin(eps) * d], goal: [cx, 0, cz], up,
    compassDegrees: Math.round(Math.atan2(N[0] * rt[0] + N[1] * rt[1], N[0] * up[0] + N[1] * up[1]) * 1800 / Math.PI) / 10 };
}
