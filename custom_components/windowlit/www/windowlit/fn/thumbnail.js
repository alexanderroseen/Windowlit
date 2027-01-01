

import { buildObject } from "./kit.js";

const COS = Math.cos(Math.PI / 6), SIN = 0.5, MAX_TRI = 400, cache = new Map();
const shade = (hex, k) => "#" + [1, 3, 5].map((i) => Math.round(Math.min(255, parseInt(hex.slice(i, i + 2), 16) * k)).toString(16).padStart(2, "0")).join("");

/** most: how many triangles it may have. A bigger picture takes more. */
export function thumb(type, def, most = MAX_TRI) {
  const key = [type, most, def?.f].join("|");
  if (cache.has(key)) return cache.get(key);
  let svg = "";
  try { svg = draw(type, def, most); } catch (e) {   }
  if (svg) cache.set(key, svg);
  return svg;
}

function draw(type, def, most) {
  if (!def || !def.m) return "";
  const { o, material } = buildObject("mini", { type, m: def.m, f: def.f, x: 0, y: 0, z: 0 });
  const tris = [];
  for (const { m, p, i } of o.d) {
    const hex = material[m].c;
    for (let t = 0; t < i.length; t += 3) {
      const v = [0, 1, 2].map((k) => p.slice(i[t + k] * 3, i[t + k] * 3 + 3));
      const [a, b, c] = v, u = [0, 1, 2].map((k) => b[k] - a[k]), w = [0, 1, 2].map((k) => c[k] - a[k]);
      const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], len = Math.hypot(...n) || 1;
      tris.push({ v, size: len, depth: v.reduce((s, q) => s + q[0] + q[2] + q[1], 0), color: shade(hex, 0.62 + 0.38 * Math.abs(n[1] / len) + 0.14 * Math.abs(n[2] / len)) });
    }
  }
  if (!tris.length) return "";
  const list = tris.length > most ? tris.sort((a, b) => b.size - a.size).slice(0, most) : tris;   // the small parts are left out, so that no hole comes in a side
  list.sort((a, b) => a.depth - b.depth);
  const pt = (q) => [(q[0] - q[2]) * COS, (q[0] + q[2]) * SIN - q[1]];
  let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
  const flat = list.map((t) => ({ color: t.color, q: t.v.map(pt) }));
  for (const t of flat) for (const [x, y] of t.q) { x1 = Math.min(x1, x); x2 = Math.max(x2, x); y1 = Math.min(y1, y); y2 = Math.max(y2, y); }
  const span = Math.max(x2 - x1, y2 - y1) || 1, f = (n) => Math.round((n / span) * 100);
  let path = "", color = "";
  const out = [], flush = () => { if (path) out.push(`<path fill="${color}" d="${path}"/>`); path = ""; };
  for (const t of flat) {
    if (t.color !== color) { flush(); color = t.color; }
    path += "M" + t.q.map(([x, y]) => `${f(x - x1)} ${f(y - y1)}`).join("L") + "Z";
  }
  flush();
  return `<svg class="fmmin" viewBox="-3 -3 ${f(x2 - x1) + 6} ${f(y2 - y1) + 6}" aria-hidden="true" focusable="false"><g>${out.join("")}</g></svg>`;
}
