// Lit lamps in the picture by day. In daylight a lit lamp changes little, so a picture that only shows daylight says nothing about what is on.
// Here everything that is not lit lies under a thin cool veil. The lit rooms keep the day picture, in a warmer tone, and the light of each lamp lies on top.
//   dayLayers(h, rooms, fa, img, mask, snow, outside, one)   the layers for quick-morph.js: [[key, markup]], none when no room is lit
//                                              rooms: as in the picture, { id, turnedOn, level, mask, area, poly: "x,y x,y …" }, area: only the floor. fa: width / height
//                                              img(which, css): the markup of a picture, which = "day" | "lit". mask(r): the address of the room's mask
//                                              rooms as they lie in the picture, not in the frame round it. outside: from outsideLayers in quick-outside.js
//                                              one(list): the css of one mask for [[mask, strength, parts]] (quick-mask-join.js), "" while it is made, null when each room gets a layer of its own
export { clipOf } from "./quick-lamp-sheet.js";
import { maskCss, strengthOf, roomPoints as points } from "./quick-lamp-sheet.js";

export const STEPS = 4;
const VEIL = "rgba(38,52,92,.19)", WARM = "sepia(.42) saturate(1.6) brightness(1.06)", WARM_SNOW = "sepia(.4) saturate(1.7) brightness(.94)", AMBER = "rgba(255,176,72,.15)", GLOW = "rgba(255,190,96,.8)";
const shape = (r) => r.area || r.poly;   // the walls stand up in front of what is behind them: with them the light would lie on the deck outside
const LEAST = 0.25;   // of the picture with everything lit, over the floor of a room where something is on
const MOST = 0.6;   // of the evening's light in the day picture: more would make the room dark round the lamps

/** Several rooms as one mask that fades out over the last bit, so that no sharp line runs across an open floor. Plain strokes and no blur filter: every browser draws them. strong: how much of the light each room gets, all of it when left out; the rooms with the same strength are drawn together. */
export function softMask(polys, fa, strong = null) {
  const w = Math.round(1000 * fa), by = new Map();
  polys.forEach((x, i) => { const p = points(x), s = strong ? strong[i] : 1; if (p.length > 2) by.set(s, (by.get(s) || "") + `<path d='M${p.map((q) => `${Math.round(q[0] * w)} ${Math.round(q[1] * 1000)}`).join("L")}Z'/>`); }); if (!by.size) return "";
  const one = (path) => [22, 15, 8].map((s) => `<g opacity='.3' stroke-width='${s}'>${path}</g>`).join("") + `<g stroke='none'>${path}</g>`, all = [...by].sort((a, b) => a[0] - b[0]).map(([s, path]) => (s === 1 ? one(path) : `<g opacity='${s}'>${one(path)}</g>`)).join("");
  const url = `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='1000' viewBox='0 0 ${w} 1000' preserveAspectRatio='none' stroke='#000' stroke-linejoin='round'>${all}</svg>`).replace(/'/g, "%27")}")`.replace(/"/g, "'");
  return `-webkit-mask-image:${url};mask-image:${url}`;
}

/** The least light a lit room has, over all of its floor and as one layer for the whole picture. By day a thin warm tone. In the evening, img(css): a little of the picture with everything lit, so that the floor is warm and the furniture is seen. One tone over it all was mud on a blue house, and hid what stands there (SLACKT-GLAS). */
export function leastLight(rooms, fa, img = null) {
  const lit = rooms.filter((r) => r.turnedOn && points(shape(r)).length > 2).map(shape); if (!lit.length) return [];
  return img ? [["least", img(`opacity:${LEAST};${softMask(lit, fa)}`)]] : [["amber", `<i class="lj amber" style="background:${AMBER};${softMask(lit, fa)}"></i>`]];
}

export function dayLayers(h, rooms, fa, img, mask, snow = false, outside = [], one = () => null) {
  const lit = rooms.filter((r) => r.turnedOn && points(shape(r)).length > 2); if (!lit.length && !outside.length) return [];
  const warm = (r) => +(0.45 + 0.55 * Math.max(1, Math.ceil(Math.min(100, r.level || 100) / 100 * STEPS)) / STEPS).toFixed(2);   // the strength is in the mask: one picture for all the rooms
  const lamps = lit.filter((r) => r.mask).map((r) => { const parts = [], css = maskCss(h, r, fa, mask(r), true, parts), o = MOST * strengthOf(r.level || 100); return { r, css, o, list: [r.mask, +o.toFixed(2), ...(parts.length ? [parts] : [])] }; }), joined = one(lamps.map((x) => x.list));
  return [["veil", `<i class="veil" style="background:${VEIL}"></i>`],
    ...(lit.length ? [["warm", img("day", `filter:${snow ? WARM_SNOW : WARM};${softMask(lit.map(shape), fa, lit.map(warm))}`)]] : []),
    ...leastLight(lit, fa),
    ...(joined === null ? lamps.map(({ r, css, o }) => [`day ${r.id}`, img("lit", `opacity:${o.toFixed(2)};${css}`)]) : joined ? [["day one", img("lit", joined)]] : []),
    ...outside.map(([k, o, css]) => [`day ${k}`, `<i class="lj amber" style="background:${GLOW};opacity:${o};${css}"></i>`])];   // plain light and not the evening picture, which would lay a dark stain on the lawn
}
