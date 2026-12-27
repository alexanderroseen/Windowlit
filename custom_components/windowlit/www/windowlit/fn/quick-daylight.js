// Lit lamps in the picture by day. In daylight a lit lamp changes little, so a picture that only shows daylight says nothing about what is on.
// Here everything that is not lit lies under a thin cool veil. The lit rooms keep the day picture, in a warmer tone, and the light of each lamp lies on top.
//   dayLayers(h, rooms, fa, img, mask, snow, outside)   the layers for quick-morph.js: [[key, markup]], none when no room is lit
//                                              rooms: as in the picture, { id, turnedOn, level, mask, area, poly: "x,y x,y …" }, area: only the floor. fa: width / height
//                                              img(which, css): the markup of a picture, which = "day" | "lit". mask(r): the address of the room's mask
//                                              rooms as they lie in the picture, not in the frame round it. outside: from outsideLayers in quick-outside.js
import { maskCss, strengthOf } from "./quick-lamp-sheet.js";

export const STEPS = 4;
const VEIL = "rgba(38,52,92,.19)", WARM = "sepia(.42) saturate(1.6) brightness(1.06)", WARM_SNOW = "sepia(.4) saturate(1.7) brightness(.94)", AMBER = "rgba(255,176,72,.15)", AMBER_EVENING = "rgba(255,176,72,.12)", GLOW = "rgba(255,190,96,.8)";
const points = (poly) => String(poly || "").trim().split(/\s+/).map((q) => q.split(",").map(Number)).filter((q) => q.length === 2 && q.every(Number.isFinite));
const shape = (r) => r.area || r.poly;   // the walls stand up in front of what is behind them: with them the light would lie on the deck outside
const MOST = 0.6;   // of the evening's light in the day picture: more would make the room dark round the lamps

/** The room's shape as a clip-path, "" when there is none. */
export function clipOf(poly) {
  const p = points(poly); return p.length < 3 ? "" : `clip-path:polygon(${p.map((q) => `${+(q[0] * 100).toFixed(2)}% ${+(q[1] * 100).toFixed(2)}%`).join(",")})`;
}
/** Several rooms as one mask that fades out over the last bit, so that no sharp line runs across an open floor. Plain strokes and no blur filter: every browser draws them. */
export function softMask(polys, fa) {
  const w = Math.round(1000 * fa), d = polys.map(points).filter((p) => p.length > 2).map((p) => `M${p.map((q) => `${Math.round(q[0] * w)} ${Math.round(q[1] * 1000)}`).join("L")}Z`); if (!d.length) return "";
  const path = d.map((x) => `<path d='${x}'/>`).join(""), edge = [22, 15, 8].map((s) => `<g opacity='.3' stroke-width='${s}'>${path}</g>`).join("");
  const url = `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='1000' viewBox='0 0 ${w} 1000' preserveAspectRatio='none' stroke='#000' stroke-linejoin='round'>${edge}<g stroke='none'>${path}</g></svg>`).replace(/'/g, "%27")}")`.replace(/"/g, "'");
  return `-webkit-mask-image:${url};mask-image:${url}`;
}

/** The least light a lit room has: a thin warm tone over all of its floor, one layer for the whole picture. The evening picture can be dark just where the lamp stands (a lamp in a window), and a black floor has nothing that a warmer tone could show. */
export function leastLight(rooms, fa, evening = false) {
  const lit = rooms.filter((r) => r.turnedOn && points(shape(r)).length > 2).map(shape); return lit.length ? [["amber", `<i class="lj amber" style="background:${evening ? AMBER_EVENING : AMBER};${softMask(lit, fa)}"></i>`]] : [];
}

export function dayLayers(h, rooms, fa, img, mask, snow = false, outside = []) {
  const lit = rooms.filter((r) => r.turnedOn && points(shape(r)).length > 2); if (!lit.length && !outside.length) return [];
  const by = new Map(); for (const r of lit) { const s = Math.max(1, Math.ceil(Math.min(100, r.level || 100) / 100 * STEPS)); by.set(s, [...(by.get(s) || []), shape(r)]); }   // one picture for each step of brightness, not one for each room
  return [["veil", `<i class="veil" style="background:${VEIL}"></i>`],
    ...[...by].sort((a, b) => a[0] - b[0]).map(([s, p]) => [`warm ${s}`, img("day", `opacity:${(0.45 + 0.55 * s / STEPS).toFixed(2)};filter:${snow ? WARM_SNOW : WARM};${softMask(p, fa)}`)]),
    ...leastLight(lit, fa),
    ...lit.filter((r) => r.mask).map((r) => [`day ${r.id}`, img("lit", `opacity:${(MOST * strengthOf(r.level || 100)).toFixed(2)};${maskCss(h, r, fa, mask(r))};${clipOf(shape(r))}`)]),
    ...outside.map(([k, o, css]) => [`day ${k}`, `<i class="lj amber" style="background:${GLOW};opacity:${o};${css}"></i>`])];   // plain light and not the evening picture, which would lay a dark stain on the lawn
}
