// The lamps outside in the picture of the house and the plan: the light on the deck shows when they are lit, as in the rooms.
// Each lamp has a mask of its own, since one string of lights is many metres long and no round pool fits it.
//   outsideLamps(d, groups, proj, states)   the lamps that shine in the picture and belong to no room: [{ light, at }]
//   outsideLayers(h, list, url, join)       the light to draw now: [[key, opacity, css]], one picture for each step of brightness
//   outsideSpots(h, list)                   where the lit ones stand: [[x, y]]
//   outsideDots(list)                       the same lamps as a room for the dots of quick-dots.js
import { isOn, pctOf, strengthOf } from "./quick-lamp-sheet.js";
import { lampsOf } from "./quick-lamp-group.js";

export const OUTSIDE = "outside", MOST = 24, STEPS = 4, EDGE = 0.02;
const r4 = (v) => Math.round(v * 1e4) / 1e4, inside = (q) => q[0] >= -EDGE && q[0] <= 1 + EDGE && q[1] >= -EDGE && q[1] <= 1 + EDGE;

export function outsideLamps(d, groups, proj, states) {
  const indoor = new Set(lampsOf(groups.flatMap((g) => g.light || []), states)), by = new Map();
  for (const u of d.outdoorLamps || []) {
    const light = [...new Set(u.ent || [])].filter((e) => !indoor.has(e)); if (!light.length) continue;
    const k = light.join(), pts = (u.p || []).map((p) => proj(p[0], p[1], p[2])).filter((q) => q && inside(q));
    if (pts.length) { const x = by.get(k); if (x) x.pts.push(...pts); else by.set(k, { light, pts }); }
  }
  // the ones with most points in the picture first: they are the ones that would be missed
  return [...by.values()].sort((a, b) => b.pts.length - a.pts.length).slice(0, MOST).map(({ light, pts }) => {
    const c = [0, 1].map((i) => pts.reduce((s, q) => s + q[i], 0) / pts.length), far = (q) => Math.hypot(q[0] - c[0], q[1] - c[1]);
    return { light, points: pts.length, at: pts.reduce((a, q) => (far(q) < far(a) ? q : a)).map((v) => r4(Math.min(1, Math.max(0, v)))) };   // on a lamp, not between two
  });
}

/** The lamps that are drawn but stand neither in a room nor in the list of lamps outside, as rows of that list. A string in a bush was one: nobody switched it off for the pictures, so it shone in all of them.
 *  drawn: the entities the 3D view draws as lamps. centres: where each is, { entity: [x, y, z] }. rooms: their boxes [x0, z0, x1, z1]. The ones inside a room are told apart: they are to be dark, and shine through no roof. */
export function looseLamps(drawn, known, centres, rooms) {
  const has = new Set(known), list = [...new Set(drawn)].filter((e) => /^(light|switch)\./.test(e) && !has.has(e)), within = (e) => rooms.some((b) => centres[e][0] >= b[0] && centres[e][0] <= b[2] && centres[e][2] >= b[1] && centres[e][2] <= b[3]);
  return { all: list, outside: list.filter((e) => centres[e] && !within(e)).map((e) => ({ ent: [e], p: [centres[e]] })) };
}

/** join(addresses, strength): fewer addresses with the same light (quick-mask-join.js), or null when somebody else draws them. */
export function outsideLayers(h, list, url, join = (l) => l) {
  const by = new Map();
  for (const l of list || []) {
    const lit = l.mask ? l.light.filter((e) => isOn(h.states[e])) : []; if (!lit.length) continue;
    const step = Math.max(1, Math.ceil(Math.max(...lit.map((e) => pctOf(h.states[e]))) / (100 / STEPS))); by.set(step, [...(by.get(step) || []), l.mask]);
  }
  return [...by].sort((a, b) => a[0] - b[0]).flatMap(([step, masks]) => {
    const l = join(masks.map(url), strengthOf(100 * step / STEPS)); if (!l) return []; const img = l.map((m) => `url('${m}')`).join(",");
    return [[`${OUTSIDE} ${step}`, strengthOf(100 * step / STEPS).toFixed(2), `-webkit-mask-image:${img};mask-image:${img}`]];
  });
}

/** The masks of the lit lamps, each with its strength: [[mask, strength]]. */
export const outsideMasks = (h, list) => { const l = []; outsideLayers(h, list, (m) => m, (masks, o) => { l.push(...masks.map((m) => [m, o])); return null; }); return l; };
export const outsideSpots = (h, list) => (list || []).filter((l) => l.at && l.light.some((e) => isOn(h.states[e]))).map((l) => l.at);
export const outsideDots = (list) => (list && list.length ? [{ id: OUTSIDE, nameLabel: "Outside", lamps: list.flatMap((l) => l.light.map((entity) => ({ entity, xy: l.at }))) }] : []);
