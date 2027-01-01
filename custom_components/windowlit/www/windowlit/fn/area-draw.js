// Draws the map around the home on a flat canvas: land, water, borders, larger roads and names, in the colours of the theme.
import { EXTENT, tilesIn } from "./area-math.js";

const rgb = (c) => { const m = /^#(..)(..)(..)$/.exec(c) || null; return m ? m.slice(1).map((h) => parseInt(h, 16)) : (String(c).match(/[\d.]+/g) || [0, 0, 0]).slice(0, 3).map(Number); };
const mix = (a, b, t) => `rgb(${rgb(a).map((v, i) => Math.round(v + (rgb(b)[i] - v) * t)).join(",")})`;
const bright = (c) => { const [r, g, b] = rgb(c); return r * 0.3 + g * 0.59 + b * 0.11 > 128; };
/** bg and text are the theme's own. The sea is always the darker one, and a little blue. */
export function coloursOf(bg, text) {
  const day = bright(bg), land = day ? mix(bg, "#ffffff", 0.45) : mix(bg, text, 0.13), sea = day ? mix(mix(bg, text, 0.1), "#4f8fc0", 0.32) : mix(bg, "#1c4a70", 0.16);
  return { day, land, sea, shore: mix(land, text, day ? 0.42 : 0.34), border: mix(land, text, 0.5), road: mix(land, text, day ? 0.2 : 0.15), text, halo: land };
}

function path(lines, closed) {
  const p = new window.Path2D();
  for (const l of lines) { let x = l[0], y = l[1]; p.moveTo(x, y); for (let i = 2; i < l.length; i += 2) p.lineTo(x += l[i], y += l[i + 1]); if (closed) p.closePath(); }
  return p;
}
const pathsOf = (t) => (t.paths ||= { water: path(t.water, true), borders: path(t.borders), roads: path(t.roads) });

/** The ground of the map. Each tile is drawn inside its own square: the edges of the lakes that were cut there lie outside it and are not seen. */
/** photo(ctx) draws the satellite picture, and says whether it fills the window: then only the roads and the borders are drawn over it. */
export function drawGround(ctx, tiles, view, w, h, dpr, C, photo = null) {
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = C.sea; ctx.fillRect(0, 0, w * dpr, h * dpr);
  const seen = tilesIn(tiles, view, w, h), bare = photo && photo(ctx); if (photo && !bare) ground(ctx, seen, view, w, h, dpr, C, false), photo(ctx);
  ground(ctx, seen, view, w, h, dpr, C, !!photo);
}
/** over: lines only, on what lies there already. A coarse tile then leaves out what a finer one shows: nothing covers its lines there. */
function ground(ctx, seen, view, w, h, dpr, C, over) {
  for (const t of seen) {
    const n = 2 ** t.z, at = (v, c, half) => Math.round(((v / n - c) * view.s + half) * dpr), x0 = at(t.x, view.x, w / 2), x1 = at(t.x + 1, view.x, w / 2), y0 = at(t.y, view.y, h / 2), y1 = at(t.y + 1, view.y, h / 2), k = (x1 - x0) / EXTENT, P = pathsOf(t);
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.beginPath(); ctx.rect(x0, y0, x1 - x0, y1 - y0); ctx.clip();
    if (over) {
      const finer = seen.filter((q) => q.z > t.z), next = finer.length && finer[0].z; if (next) { ctx.beginPath(); ctx.rect(x0, y0, x1 - x0, y1 - y0); const m = 2 ** next, a = (v, c, half) => Math.round(((v / m - c) * view.s + half) * dpr); for (const q of finer) if (q.z === next) { const l = a(q.x, view.x, w / 2), u = a(q.y, view.y, h / 2); ctx.rect(l, u, a(q.x + 1, view.x, w / 2) - l, a(q.y + 1, view.y, h / 2) - u); } ctx.clip("evenodd"); }
    } else { ctx.fillStyle = C.land; ctx.fillRect(x0, y0, x1 - x0, y1 - y0); }
    ctx.setTransform(k, 0, 0, (y1 - y0) / EXTENT, x0, y0); ctx.lineJoin = "round";
    const line = (p, colour, px) => { ctx.strokeStyle = colour; ctx.lineWidth = px * dpr / k; ctx.stroke(p); };
    ctx.globalAlpha = over ? 1 - (C.sharp || 0) : 1; line(P.roads, C.road, 1.6); ctx.globalAlpha = 1; if (!over) { ctx.fillStyle = C.sea; ctx.fill(P.water); line(P.water, C.shore, 0.8); } line(P.borders, C.border, 1.2);
    ctx.restore();
  }
}

/** The names that have room, the most important first. Returns [{ name, x, y }] in pixels. free: rectangles nothing may lie in. measure(name) gives the width. */
export function namesIn(tiles, view, w, h, measure, free = [], most = 22) {
  const all = [], taken = [...free], found = [], seen = new Set();
  for (const t of tilesIn(tiles, view, w, h)) for (const [name, rank, x, y] of t.places) {
    const n = 2 ** t.z; all.push({ name, rank, z: t.z, x: ((t.x + x / EXTENT) / n - view.x) * view.s + w / 2, y: ((t.y + y / EXTENT) / n - view.y) * view.s + h / 2 });
  }
  for (const p of all.sort((a, b) => a.rank - b.rank || b.z - a.z)) {
    if (found.length >= most) break; if (seen.has(p.name)) continue;
    const half = measure(p.name) / 2 + 8, r = [p.x - half, p.y - 14, p.x + half, p.y + 14];
    if (r[0] < 4 || r[1] < 4 || r[2] > w - 4 || r[3] > h - 4 || taken.some((q) => r[0] < q[2] && r[2] > q[0] && r[1] < q[3] && r[3] > q[1])) continue;
    seen.add(p.name); taken.push(r); found.push(p);
  }
  return found;
}
export function drawNames(ctx, names, C, dpr, font) {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.font = font; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round"; ctx.lineWidth = 4; ctx.strokeStyle = C.halo; ctx.fillStyle = C.text;
  for (const p of names) { ctx.strokeText(p.name, p.x, p.y); ctx.fillText(p.name, p.x, p.y); }
}

/** The ring around the home, with how far it is from it. */
export function drawRing(ctx, x, y, r, text, at, C, dpr, font) {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.beginPath(); ctx.arc(x, y, r, 0, 2 * Math.PI); ctx.globalAlpha = 0.55; ctx.lineWidth = 3.5; ctx.strokeStyle = C.halo; ctx.stroke(); ctx.globalAlpha = 0.9; ctx.lineWidth = 1.3; ctx.strokeStyle = C.text; ctx.setLineDash([6, 6]); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
  if (text) drawNames(ctx, [{ name: text, x: at[0], y: at[1] }], C, dpr, font);
}

/** One cloud, lit from above: many small round puffs along a flat base, each lighter at its top. Drawn once, and then only moved and made larger. */
export function cloudPicture(size, seed, light, dark) {
  const c = document.createElement("canvas"); c.width = c.height = size; const g = c.getContext("2d"); let r = seed; const next = () => ((r = (r * 16807) % 2147483647) / 2147483647); for (let i = 0; i < 9; i++) next();
  const L = rgb(light), D = rgb(dark), tops = Array.from({ length: 5 }, (_, i) => [0.24 + 0.13 * i + 0.05 * (next() - 0.5), 0.13 + 0.07 * next() + 0.07 * (1 - Math.abs(i - 2) / 2)]);   // where it rises, and how high
  const puffs = []; for (let i = 0; i < 90; i++) { const [tx, th] = tops[Math.floor(next() * 5)], up = next(), x = tx + (next() - 0.5) * 0.24, y = 0.6 - up * th * 1.5, R = (0.045 + 0.075 * next()) * (1.15 - 0.25 * up); puffs.push([x, y, R]); }
  puffs.sort((a, b) => b[1] - a[1] || a[0] - b[0]);
  for (const [x, y, R] of puffs) {
    const lit = Math.min(1, Math.max(0, (0.64 - y) / 0.34)), col = L.map((v, i) => Math.round(D[i] + (v - D[i]) * lit)), hi = L.map((v, i) => Math.round(D[i] + (v - D[i]) * Math.min(1, lit * 1.5 + 0.05))), X = x * size, Y = y * size, q = R * size;
    const p = g.createRadialGradient(X - q * 0.2, Y - q * 0.35, 0, X, Y, q); p.addColorStop(0, `rgba(${hi},.95)`); p.addColorStop(0.55, `rgba(${col},.8)`); p.addColorStop(0.82, `rgba(${col},.3)`); p.addColorStop(1, `rgba(${col},0)`); g.fillStyle = p; g.fillRect(X - q, Y - q, 2 * q, 2 * q);
  }
  return c;
}
// Weather controls the number of clouds. Only daylight changes the palette.
export function cloudColours(night) {
  return { light: mix("#ffffff", "#819bc0", night), dark: mix("#b4c3d2", "#182c4e", night), veil: mix("#cbdae7", "#18253b", night) };
}
