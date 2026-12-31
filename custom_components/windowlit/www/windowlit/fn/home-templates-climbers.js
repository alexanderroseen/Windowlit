/* Catalogue: climbers that need no trellis of their own in the drawing, and heather. They are drawn with the tools of garden-plants.js; clematis and hop are drawn there.
 * Colours: "a" = leaves, "b" = what the plant is chosen for. Months are for Sweden. */
import { bare, during, GOLD, growMore, tools } from "./garden-plants.js";

/* A leaf with lobes: the outline as [direction, reach], fastened at p and hanging by droop. */
const VINE = [[-2.3, 0.6], [-1.35, 0.55], [-0.85, 0.95], [-0.38, 0.62], [0, 1.1], [0.38, 0.62], [0.85, 0.95], [1.35, 0.55], [2.3, 0.6]], IVY = [[-1.9, 0.55], [-0.95, 0.6], [0, 1.15], [0.95, 0.6], [1.9, 0.55]];
export function lobed({ V, tri, ray }, to, p, a, L, droop, outline = VINE) {
  const rim = outline.map(([d, r], k) => p.clone().add(ray(a + d, L * r, (k % 2 ? 0.05 : -0.02) * L - droop * L * r * (0.35 + 0.65 * Math.cos(d))))), hub = p.clone().add(V(0, 0.02 * L, 0));
  for (let k = 0; k < rim.length - 1; k++) tri(to, hub, rim[k + 1], rim[k]);
}
/* Shoots that climb side by side on what stands behind them. spots = where the leaves sit: [place, height as a share, number]. */
export function climb(T, rnd, { w, h }, { n, steps, high = h, thick, z = 0.3, snow }) {
  const { V, out, ray, about, ribbon } = T, R = w / 2, spots = [];
  for (let k = 0; k < n; k++) {
    let p = ray(k * 0.9, R * 0.1, 0); const top = high * (k ? about(0.88, 0.1) : 0.97), lane = (k / (n - 1) * 2 - 1) * R * 0.76;
    for (let j = 1; j <= steps; j++) {
      const u = j / steps, q = V(lane * Math.min(1, 0.2 + 1.5 * u) + Math.sin(j * 1.7 + k * 2.1) * R * 0.17, top * u, Math.cos(j * 1.9 + k) * R * z), t = thick * (1 - 0.6 * u);
      ribbon(out.wood, [p, q], t * 2, t * 1.7); ribbon(out.wood, [p, q], t * 2, t * 1.7, 1.571); if (snow && j % 2) ribbon(out.snow, [p, q].map((e) => e.clone().add(V(0, t, t))), t * 2.4, t * 1.6);
      spots.push([p.clone().lerp(q, 0.35 + 0.3 * rnd()), u, spots.length], [q, u, spots.length + 1]); p = q;
    }
  }
  return spots;
}

export const drawings = growMore({
  /* A dense low cushion of upright shoots, evergreen, with thin spikes of small flowers from August to October that stay brown in winter. */
  heather: { best: 9, draw(rnd, { w, h, month }) {
    const T = tools(rnd, ["leaf", "leaf2", "bloom", "snow"]), { V, out, tri, ray, about, body, blob } = T, R = w / 2, flower = during(month, 8, 10), dry = bare(month);
    body(out.leaf2, (t) => [R * 0.66 * Math.cos(t * 1.5) ** 0.6, h * (0.02 + 0.5 * Math.sin(t * 1.5))], 3, 9);
    for (let k = 0; k < 230; k++) {
      const f = Math.sqrt((k + 0.5) / 230), a = k * GOLD, foot = ray(a, R * 0.62 * f, h * 0.28 * (1 - f * f)), tip = ray(a, R * 0.95 * f, h * (1 - 0.45 * f ** 2.2) * (k ? about(0.91, 0.07) : 1)), s = ray(a + k, 0.026 * h, 0), z = ray(a + k + 1.571, 0.026 * h, 0), mid = foot.clone().lerp(tip, 0.45), to = k % 3 ? out.leaf : out.leaf2;
      for (const q of [s, z]) tri(to, foot.clone().add(q), foot.clone().sub(q), flower || dry ? tip.clone().lerp(mid, 0.3) : tip);
      if (flower || dry) for (const q of [ray(a + k + 0.6, 0.026 * h, 0), ray(a + k + 2.171, 0.026 * h, 0)]) tri(out.bloom, mid.clone().add(q), mid.clone().sub(q), tip);
      if (!flower && !dry) tri(to, mid.clone().add(s), mid.clone().sub(s), tip); if (k % 12 === 4) blob(() => out.snow, tip.clone().add(V(0, -0.02 * h, 0)), 0.09 * w, 0.05 * h, -1, 0.3);
    }
    return { out, c: { snow: "snow", leaf: "a", leaf2: "leaf_dark", bloom: flower ? "b" : "cane" } };
  } },
  /* A woody vine with large lobed leaves and bunches of grapes that colour in September. Yellow and red in October, bare canes in winter. */
  grapevine: { best: 9, draw(rnd, m) {
    const { w, h, month } = m, T = tools(rnd, ["wood", "leaf", "leaf2", "fruit", "snow"]), { V, out, limb, ray, about, blob, ribbon } = T, R = w / 2, green = !bare(month), spots = climb(T, rnd, m, { n: 7, steps: 7, thick: 0.0042 * h, z: 0.1, snow: !green });
    limb(out.wood, V(0, 0, 0), V(0.02 * w, h * 0.16, 0), 0.013 * h, 0.009 * h, 6);
    const L = Math.min(0.22, 0.092 * h) * (month === 5 ? 0.6 : 1); if (green) spots.forEach(([p, u, k]) => { if (u < 0.12) return; const a = 1.571 + about(0, 1.2); lobed(T, k % 5 < 3 ? out.leaf : out.leaf2, p.clone().add(ray(a, L * 0.35, 0)), a, L * about(1, 0.12), 0.75); });
    if (during(month, 7, 9)) for (let k = 0; k < 6; k++) { const [p] = spots[(k * 13 + 9) % spots.length], c = p.clone().setY(Math.max(h * 0.24, Math.min(h * 0.85, p.y))).add(V(0, -0.02 * h, L * 1.25)), r = 0.0125 * h * (month === 7 ? 0.7 : 1); ribbon(out.wood, [p, c], 0.003 * h, 0.003 * h); for (let j = 0; j < 6; j++) blob(() => out.fruit, c.clone().add(V((j % 3 - 1) * r * 1.2 * (1 - 0.15 * j), -r * 0.9 * j, (j % 2 ? 1 : -1) * r * 0.8)), r, r * 1.1, -1); }
    return { out, c: { wood: "bark", snow: "snow", fruit: month === 9 ? "b" : "leaf_light", ...(month === 10 ? { leaf: "leaf_yellow", leaf2: "fall_red" } : { leaf: month === 5 ? "leaf_light" : "a", leaf2: month === 5 ? "a" : "leaf_dark" }) } };
  } },
  /* Twining stems with leaves in pairs, and heads of long curved trumpets in cream and pink from June to August. Red berries in September. */
  honeysuckle: { best: 7, draw(rnd, m) {
    const { w, h, month } = m, T = tools(rnd, ["wood", "leaf", "leaf2", "bloom", "bloom2", "fruit", "snow"]), { V, out, ray, about, leaf, ribbon, blob } = T, green = !bare(month), spots = climb(T, rnd, m, { n: 8, steps: 8, thick: 0.0022 * h, z: 0.34, snow: !green }), L = Math.min(0.19, 0.064 * h) * (month === 5 ? 0.75 : 1);
    if (green) spots.forEach(([p, , k]) => { const a = about(0, 3.1); for (const s of [0, Math.PI]) leaf(k % 3 ? out.leaf : out.leaf2, p, a + s, L * about(1, 0.12), -0.25, 0.32, 0.1); if (k % 3 === 0) leaf(out.leaf, p, a + 1.571, L, -0.2, 0.32, 0.1); });
    if (during(month, 6, 9)) spots.forEach(([p, u, k]) => {
      if (u < 0.3 || (k * 7) % 12 > (month === 7 ? 1 : 0)) return; const face = p.z >= 0 ? 1 : -1, c = p.clone().add(V(0, 0.3 * L, face * L * 0.7));
      if (month === 9) { for (let j = 0; j < 5; j++) blob(() => out.fruit, c.clone().add(ray(j * 1.257, 0.008 * h, (j % 2) * 0.006 * h)), 0.006 * h, 0.006 * h, -1); return; }
      ribbon(out.wood, [p, c], 0.003 * h, 0.003 * h); for (let j = 0; j < 8; j++) { const b = j * GOLD, rise = 0.75 - 0.13 * j, q = c.clone().add(ray(b, 0.022 * h, 0.022 * h * rise + 0.006 * h)), e = q.clone().add(ray(b, 0.015 * h, -0.006 * h)); ribbon(j % 3 ? out.bloom : out.bloom2, [c, q, e], 0.006 * h, 0.016 * h, j % 2); }
    });
    return { out, c: { wood: "cane", snow: "snow", bloom: "b", bloom2: "honey_pink", fruit: "rod", ...(month === 10 ? { leaf: "leaf_autumn", leaf2: "leaf_yellow" } : { leaf: "a", leaf2: "leaf_light" }) } };
  } },
  /* Lies close to what it climbs: leaves with three to five points over each other, dark green in every month and paler when they are new. */
  ivy: { best: 7, draw(rnd, m) {
    const { w, h, month } = m, T = tools(rnd, ["wood", "leaf", "leaf2", "young", "snow"]), { V, out, about, ray, blob } = T, spots = climb(T, rnd, m, { n: 9, steps: 7, thick: 0.0024 * h, z: 0.08 }), R = w / 2, L = Math.sqrt(w * h) * 0.062;
    for (let k = 0; k < 235; k++) {   // the edge of the leaves is uneven, and thinner towards the top
      const t = (k + 0.5) / 235, y = h * (0.02 + 0.95 * t), x = R * 0.94 * (k * 0.618 % 1 * 2 - 1) * (1 - 0.35 * Math.max(0, t - 0.55) * (1 + Math.sin(k))), p = V(x, y, 0.1 * R * (1 + rnd())), a = 1.571 + about(0, 0.8), size = L * about(1, 0.22); lobed(T, during(month, 5, 6) && k % 6 === 0 ? out.young : k % 5 < 3 ? out.leaf : out.leaf2, p, a, size, 0.95, IVY); if (k % 15 === 6) blob(() => out.snow, p.clone().add(V(0, size * 0.1, size * 0.3)), size * 0.6, size * 0.2, -1, 0.3);
    }
    return { out, c: { wood: "b", snow: "snow", leaf: "a", leaf2: "ivy_light", young: "leaf_light" } };
  } },
});

/* The rows of catalog.json without names, search words and sources, for people who only look at the home. Written by: node tests/check-catalogue.mjs --write */
export const rows = {
  heather: {"group":"Outdoor","m":[45,45,35],"f":["#5a7848","#b56aa6"],"modeKey":"floor","template":"heather","seasons":true,"pal":{"cane":"#8a7256","leaf_dark":"#3a5f2c","snow":"#eef3fb"}},
  grapevine: {"group":"Outdoor","m":[180,40,200],"f":["#5f9040","#4a2f5e"],"modeKey":"floor","template":"grapevine","seasons":true,"pal":{"bark":"#6b5540","fall_red":"#b8452e","leaf_dark":"#3a5f2c","leaf_light":"#7da64c","leaf_yellow":"#d9bb3f","snow":"#eef3fb"}},
  honeysuckle: {"group":"Outdoor","m":[120,50,300],"f":["#5a8a48","#f0dc9a"],"modeKey":"floor","template":"honeysuckle","seasons":true,"pal":{"cane":"#8a7256","honey_pink":"#c96a7e","leaf_autumn":"#a8a04a","leaf_light":"#7da64c","leaf_yellow":"#d9bb3f","rod":"#b3202c","snow":"#eef3fb"}},
  ivy: {"group":"Outdoor","m":[150,25,250],"f":["#35592f","#6a5a48"],"modeKey":"floor","template":"ivy","seasons":true,"pal":{"ivy_light":"#5f8a50","leaf_light":"#7da64c","snow":"#eef3fb"}},
};
