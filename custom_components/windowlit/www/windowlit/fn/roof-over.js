/** The underside of the lowest roof over a point, from the drawing, a porch with its own roof too: the roof itself is put away when one looks in. Infinity under the open sky. */
export const roofAbove = (d, x, y, z) => roofHit(d, x, y, z)?.h ?? Infinity;

/** The same roof with its slope: h = its height over the point, sx and sz = how much it rises per metre, o and part = what it is drawn as. null under the open sky. */
export function roofHit(d, x, y, z) {
  let low = null;
  for (const o of d.object || []) {
    if (/^(lampa_|armatur_)/.test(o.n || "")) continue; const roof = o.carries || o.covers || /(^|_)(tak|roof)(_|$)/i.test(o.n || "") && !/^fm_/.test(o.n);   // carries, covers: a carport, a patio roof or a tent from the catalogue
    for (const part of o.d || []) { const { p: P, i: I, over } = part; if (roof || over) for (let t = 0; t + 2 < I.length; t += 3) {
      const [a, b, c] = [I[t], I[t + 1], I[t + 2]].map((v) => [P[v * 3] / 100, P[v * 3 + 1] / 100, P[v * 3 + 2] / 100]), m = (b[0] - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (b[2] - a[2]); if (Math.abs(m) < 1e-6) continue;
      const u = ((x - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (z - a[2])) / m, v = ((b[0] - a[0]) * (z - a[2]) - (x - a[0]) * (b[2] - a[2])) / m; if (u < 0 || v < 0 || u + v > 1) continue;
      const h = a[1] + u * (b[1] - a[1]) + v * (c[1] - a[1]); if (h > y && h < (low ? low.h : Infinity)) low = { h, o, part, sx: ((b[1] - a[1]) * (c[2] - a[2]) - (c[1] - a[1]) * (b[2] - a[2])) / m, sz: ((c[1] - a[1]) * (b[0] - a[0]) - (b[1] - a[1]) * (c[0] - a[0])) / m };
    } }
  }
  return low;
}
