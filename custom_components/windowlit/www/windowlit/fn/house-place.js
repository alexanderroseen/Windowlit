/* Where a drawn house stands in 3D, and that it stays there when it is changed.
   A drawing without a place of its own is put with its middle in one fixed point. Pull an outer wall and the middle moves, so all the other walls were drawn beside where they were, and what is saved in the
   metres of the scene (furniture, lamps, cameras, views, what one browser remembers) was left behind. So the first change that would move the walls that nobody touched gives the drawing a place: plan.origin.
   Nothing that is saved has to be written again. A drawing that nobody changes gets no place, and one that has slipped apart earlier is left as it is.

   plan.origin     [x, z]: from the metres of the drawing to those of the scene. Also from a house file and from the map (map-outline.js)
   plan.kept.home  { x, z, map }: where the home's place in Home Assistant is in the scene, when that does not follow from the rest. map: true when the drawing had its place from the map or a file
   Only counts: nothing here knows about the page. */
import { DRAWN_CENTRE, planMode } from "./planbuild.js";

const { abs, round } = Math, r4 = (v) => round(v * 1e4) / 1e4 + 0, num = Number.isFinite, near = (a, b, by = 1e-9) => abs(a[0] - b[0]) < by && abs(a[1] - b[1]) < by;
const given = (plan) => { const h = plan?.kept?.home; return h && num(h.x) && num(h.z) && plan.origin ? h : null; };
/** True when the place is from the map or a house file, and not only kept from the last change. */
const placed = (plan) => !!plan?.origin && (!given(plan) || given(plan).map === true);
/** Where the latitude and longitude of the home are in the scene. The neighbours, the streets, the mower and a pet with satellites are all counted from here. */
export function homePoint(plan) { const h = given(plan); return h ? [h.x, h.z] : plan?.origin ? [0, 0] : [...DRAWN_CENTRE]; }
/** From the metres of the drawing to those of the scene. */
export const shiftOf = (plan) => { const { dx, dz } = planMode({ ...plan, wallList: plan.wallList || [], room: plan.room || [] }); return [dx, dz]; };

const lines = (plan) => (plan.wallList?.length ? plan.wallList.map((w) => [w.id, w.a, w.b]) : (plan.room || []).flatMap((r) => r.p.map((p, i) => [`${r.id}:${i}/${r.p.length}`, p, r.p[(i + 1) % r.p.length]])));
/** How far the house has gone in the drawing from before to after, [x, z]. [0, 0] as soon as something is where it was, also when most of it is changed. Something else only when most of the walls went the same
 *  way together: then it is the drawing that was moved, and not the house. Null when nothing is left of the house that was. sure: a whole wall says so, and not only a corner, which can be there by chance. */
export function movedBy(before, after, sure = false) {
  const now = new Map(lines(after).map((l) => [l[0], l])), ways = new Map(); let left = 0, still = 0, ends = 0;
  for (const [id, a, b] of lines(before)) {
    const n = now.get(id); if (!n) continue; left++;
    const [p, q] = [[n[1][0] - a[0], n[1][1] - a[1]], [n[2][0] - b[0], n[2][1] - b[1]]]; if (near(p, [0, 0], 1e-3)) ends++; if (near(q, [0, 0], 1e-3)) ends++;
    if (!near(p, q, 2e-3)) continue; if (near(p, [0, 0], 1e-3)) { still++; continue; } const key = p.map((v) => round(v * 200)).join(), w = ways.get(key) || { n: 0, by: p.map(r4) }; w.n++; ways.set(key, w);
  }
  const most = [...ways.values()].sort((x, y) => y.n - x.n)[0]; if (most && most.n * 2 > left && most.n > 2 * still) return most.by;
  return (sure ? still : ends) ? [0, 0] : null;
}

/** Gives after the place that keeps what was not changed where it stands, counted from before. Changes after.origin and after.kept.home. before: the drawing that the things in the home stand in, as it is saved. */
export function hold(before, after) {
  const own = placed(after), put = (origin, home) => {
    if (origin) after.origin = origin; else delete after.origin; const { home: _, ...kept } = after.kept || {}; if (home) kept.home = home; if (after.kept || home) after.kept = Object.keys(kept).length ? kept : null; return after;
  };
  const by = before && lines(before).length && lines(after).length ? movedBy(before, after, own && !placed(before)) : null; if (!by) return own ? after : put(null, null);
  const from = shiftOf(before), at = near(by, [0, 0]) ? from : from.map((v, i) => r4(v - by[i])), map = own || placed(before);
  // The home's place goes with the drawing when the map has said where that is, and otherwise with the house: it was only taken for its middle.
  const home = own ? homePoint(after).map((v, i) => v - shiftOf(after)[i] + at[i]) : homePoint(before);
  if (!map) { const free = shiftOf({ ...after, origin: undefined }); if (near(free, at, 1e-9)) return put(null, null); }
  return put([...at], map && near(home, [0, 0], 1e-4) ? null : { x: r4(home[0]), z: r4(home[1]), ...(map && { map: true }) });
}
