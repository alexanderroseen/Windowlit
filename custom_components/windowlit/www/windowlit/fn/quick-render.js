import { PLAN_CUT, PLAN_FOV, planView } from "./plan-camera.js";
import { imageSet, pictureName, setKey } from "./quick-files.js";
import { info as areaInfo, imageDir } from "./datadir.js";
import { asNew, asNow, ready } from "./old-words.js";
import { LOOK_KEY, PICTURE_LOOKS, chosen, homeThemes, picturesOf } from "./themes.js";
import { WIDE, gridOf, pieceAt, pieceName } from "./quick-close.js";




import { THREE } from "../overview.js";
import { sunMode } from "./sun.js";
import { outline, allGroups, clipMask, seenRooms, splitGroups } from "./quick-areas.js";
import { pictureMoon } from "./astro.js";
import { inTurns, morePoints, surfacesReady } from "./light-budget.js";
import { lampsOf } from "./quick-lamp-group.js";
import { outsideLamps } from "./quick-outside.js";
import { lampAt, lampCentres, lampSpots, lampsOutside, withLoose } from "./lamp-spots.js";
import { startView, viewFrom } from "./house-frame.js";
import { say, why } from "./lang.js";
import { roomAt } from "./room-at.js";
import { connectedIn } from "./room-use.js";
import { placesOf, outline as carOutline, cutOut } from "./quick-car.js";
import { looseThings, outOfSeason } from "./movable.js";
import { moveThing } from "./two-places-draw.js";
import { drawnIn } from "./two-places.js";
import { segment, strips } from "./lamps3d.js";
import { cornerWorld } from "./lamp-bend.js";

// the pictures follow the size of the home: the whole plot from the front, the house from high above
export const views = (d) => ({ plot: startView(d), house: viewFrom(d, { turn: -11.5, tilt: 58, distance: 47 }) });

const CANVAS = { house: 1.105, plot: 1.5333 }, ASP = { house: 4 / 3, plan: 4 / 3, plot: 2 }, B = 1920, UPRIGHT = 2048;   // UPRIGHT: a phone shows the standing picture wider than its screen, in three pixels a point
// midsummer and midwinter where the home lies: south of the equator they change places
const daysOf = (geo) => (geo && geo.lat < 0 ? ["2026-12-21", "2026-06-11"] : ["2026-06-21", "2026-12-11"]);
export const times = (geo) => { const [s, w] = daysOf(geo); return { house: s + "T12:00", plan: s + "T12:00", plot: w + "T12:00", evening: w + "T19:00" }; };
// Dusk, night and snow have colours of their own, so that the four times of the day look different in a small picture (read by the card's _grade).
const GRADE = {
  skymning: { sky: ["#3a4f8a", "#ff9a5c"], hemi: ["#c9a89a", "#6a5560", 0.32], sun: ["#ff8a3c", 0.9], fog: ["#f0a070", 0.00005] },
  natt: { sky: ["#02040e", "#0c1634"], hemi: ["#3a4a8c", "#10142a", 0.22], sun: ["#000000", 0], moon: 0.55, fog: ["#0a1230", 0.00006] },
  "dag-sno": { sky: ["#7f93ad", "#b4c3d6"], hemi: ["#ffffff", "#f4f8ff", 0.9], sun: ["#f6f8ff", 0.45], fog: ["#c4d0de", 0.00004], snow: 1, snowColor: "#ffffff" },
  "skymning-sno": { sky: ["#3c4a78", "#d89a8c"], hemi: ["#e8dcee", "#d0d4ea", 0.75], sun: ["#ff9a60", 0.55], fog: ["#b8a0b0", 0.00006], snow: 1, snowColor: "#f4f0ff" },
  "natt-sno": { sky: ["#060a1c", "#1a2448"], hemi: ["#4a5a96", "#56607e", 0.28], sun: ["#000000", 0], moon: 0.55, fog: ["#0a1230", 0.00006], snow: 1, snowColor: "#c8d2ee", nightSnow: 0.3 } };   // nightSnow: how far the snow sinks into the blue of the night. In 3D 0.62, but here the picture has to be told from the night without snow
// Is there snow in this picture? Never because it happens to lie there today: the pictures are kept all year. The day is green and has a picture of its own
// with snow. In the dark a pale ground keeps the house easy to read, where grass turns brown; not in a home where it never snows.
export const groundSnow = (grade, day, geo) => !!(grade && grade.snow) || (!day && !!geo && Math.abs(geo.lat) >= SNOW_LAT);
/** The dark ground without its blue. In moonlight the ground round the house was one large blue field, which took the eye from the lit rooms and clashed with the cards beside it.
 *  It becomes a quiet slate grey. Only what is dark and bluer than anything else is changed: a blue lamp and the wood of a deck are as they were. d: RGBA, changed where it lies.
 *  unlit: the same view without lamps, before it was calmed. What the ground lost there is taken away here too, less the more the lamps shine, so that their glow keeps its own colour all the way out.
 *  within: RGBA, white where the rooms are. Nothing is changed there: a floor or a rug can be blue. */
export function calmDark(d, unlit = d, within = null) {
  for (let i = 0; i < d.length; i += 4) {
    if (within && within[i] > 127) continue;
    const r = unlit[i], g = unlit[i + 1], b = unlit[i + 2], top = r > g ? r : g; if (b <= top || b >= 170) continue;
    const l = 0.8 * (0.3 * r + 0.59 * g + 0.11 * b), more = unlit === d ? 0 : 0.3 * (d[i] - r) + 0.59 * (d[i + 1] - g) + 0.11 * (d[i + 2] - b);
    const w = Math.min(1, (b - top) / b * 2) * Math.min(1, (170 - b) / 60) * Math.min(1, Math.max(0, (120 - more) / 90));
    d[i] += (l * 0.96 - r) * w; d[i + 1] += (l - g) * w; d[i + 2] += (l * 1.1 - b) * w;
  }
  return d;
}
const MOOD_TEXT = { skymning: "dusk", natt: "night", "dag-sno": "day with snow", "skymning-sno": "dusk with snow", "natt-sno": "night with snow" };
const SNOW_LAT = 35;   // nearer the equator than this no snow pictures are drawn
// the minute of the day when the sun stands low in the west, wherever the home is
export function duskTime(day, geo, low = 5) {
  if (!geo || !Number.isFinite(geo.lat)) return day + "T21:20";
  for (let m = 12 * 60; m < 24 * 60; m += 5) { const t = `${day}T${String(m / 60 | 0).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`; if (sunMode(new Date(t), geo.lat, geo.lon).elev < low) return t; }
  return day + "T21:20";
}
export function moods(set, geo) {
  const [day, winter] = daysOf(geo), list = [["skymning", duskTime(day, geo)], ["natt", winter + "T23:30"]];
  if (set !== "plot" && geo && Math.abs(geo.lat) >= SNOW_LAT) list.push(["dag-sno", winter + "T12:00"], ["skymning-sno", duskTime(winter, geo, 2)], ["natt-sno", winter + "T23:30"]);
  return list;
}
const THRESHOLD = 10, FIRST = 6, MASK = 240, FINE_MASK = 480, ROUND = 0.46, STRING = 6;   // a string of small lamps on a deck needs one as fine as the picture (coarser, the edge of the deck is soft and the boards get a pattern of squares), or their light is a blur



export function cell(set, orient = "landscape", fit = false, width = 0) {   // width: smaller pictures for a quick check
  const L = width || B;
  if (fit) { const w = width || (orient === "portrait" ? UPRIGHT : B), h = Math.round(w / (orient === "portrait" ? 3 / 4 : ASP[set])); return { cw: w, ch: h, x: 0, y: 0, w, h }; }
  const ch = Math.round(L / CANVAS[set]), h = Math.round(L / ASP[set]);
  return { cw: L, ch, x: 0, y: Math.round((ch - h) / 2), w: L, h };
}

// On a phone the buttons lie on the picture and the house moves away from them. A picture held upright therefore has more of the plot round the house (ROUND: the share of it),
// or the frame would have an empty side. The card shows the house as large as before. The masks get as many more pixels as the house has got fewer.
export const roundOf = (orient) => (orient === "portrait" ? ROUND : 0.04);
export const maskWidth = (n, orient) => Math.round(n * (1 - 0.04) / (1 - roundOf(orient)));
export function casing(p) {
  const q = [...new Map(p.map(([x, y]) => [Math.round(x * 1e4) / 1e4, Math.round(y * 1e4) / 1e4]).map((a) => [a.join(), a])).values()]
    .sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (q.length < 3) return q;
  const kr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), lo = [], hi = [];
  for (const v of q) { while (lo.length >= 2 && kr(lo[lo.length - 2], lo[lo.length - 1], v) <= 0) lo.pop(); lo.push(v); }
  for (const v of [...q].reverse()) { while (hi.length >= 2 && kr(hi[hi.length - 2], hi[hi.length - 1], v) <= 0) hi.pop(); hi.push(v); }
  return lo.slice(0, -1).concat(hi.slice(0, -1)).map(([x, y]) => [Math.min(1, Math.max(0, x)), Math.min(1, Math.max(0, y))]);
}
export const surface = (p) => Math.abs(p.reduce((s, a, i) => { const b = p[(i || p.length) - 1]; return s + a[0] * b[1] - b[0] * a[1]; }, 0)) / 2;
const r4 = (v) => Math.round(v * 1e4) / 1e4;


const NO_COLOUR = Object.fromEntries("rgb_color rgbw_color rgbww_color hs_color xy_color color_temp color_temp_kelvin color_mode effect".split(" ").map((n) => [n, null]));
/** The light groups as Home Assistant has them, { entity: [lamps] }. A group without contact has lost its list: its lamps are then those that the room had in the saved pictures (was) and that no other group has. */
export function membersOf(groups, states, was) {
  const S = states || {}, list = (e) => { const l = ((S[e] || {}).attributes || {}).entity_id; return Array.isArray(l) && l.length ? l : null; }, out = {};
  for (const g of groups || []) {
    const light = g.light || [], away = light.filter((e) => !list(e) && (!S[e] || S[e].state === "unavailable" || S[e].state === "unknown")); if (!away.length) continue;
    const taken = new Set(lampsOf(light, S)), left = (((was || []).find((r) => r && r.id === g.id) || {}).lamps || []).map((l) => l.entity).filter((e) => e && !taken.has(e));
    if (left.length) out[away[0]] = left;
  }
  return out;
}
const withMembers = (states, members) => { const s = Object.assign({}, states); for (const [e, l] of Object.entries(members)) s[e] = Object.assign({ entity_id: e, state: "off" }, s[e], { attributes: Object.assign({}, (s[e] || {}).attributes, { entity_id: l }) }); return s; };

/** Home Assistant as a picture needs it: the lamps in turnedOn are lit, all others dark. Every lamp has its ordinary white, not the colour it happened to have when the picture was drawn, and one
 *  without contact is drawn like the others. */
export function viewHass(h, turnedOn, alla, t, geo, members = {}) {
  const v = Object.create(h), s = withMembers(h.states, members);
  for (const e of alla) {
    const g = s[e] || { entity_id: e, attributes: {} }, on = turnedOn.has(e);
    s[e] = Object.assign({}, g, { state: on ? "on" : "off", attributes: Object.assign({}, g.attributes, NO_COLOUR, on ? { brightness: 220 } : {}) });
  }
  if (geo && s["sun.sun"]) { const p = sunMode(new Date(t), geo.lat, geo.lon);
    s["sun.sun"] = Object.assign({}, s["sun.sun"], { state: p.elev > -0.833 ? "above_horizon" : "below_horizon", attributes: Object.assign({}, s["sun.sun"].attributes, { elevation: p.elev, azimuth: p.az }) }); }
  const no = () => Promise.reject(new Error("The quick card picture is being drawn: control is off"));
  v.states = s; v.timeTravel = t; v.callService = no; v.callApi = no;
  if (h.callWS) v.callWS = (m) => (m && m.type === "call_service" ? no() : h.callWS(m));
  return v;
}


export { planView };   // plan-camera.js: the 2D view of the 3D card has the same

const lensOf = (cam) => ({ aspect: cam.aspect, fov: cam.fov, near: cam.near, far: cam.far });
function lens(cam, R) { cam.aspect = R.cw / R.ch; cam.fov = R.fov || 30; if (R.fov) { cam.near = 1; cam.far = 5000; } cam.updateProjectionMatrix(); }

const MARGIN = 64, LIT_MARGIN = 448;   // points round a piece that are drawn and cut off: the glow of a lamp next to it reaches in, and a whole string of them reaches far (the widest step of UnrealBloomPass)
/** Themes whose walls are every fourth point (scene-look.js, LOOK_GLASS). Close up the points are seen, and a picture that is made smaller turns them into a pattern of squares, so it is drawn once for each place the point can have, and is the mean of them. */
export const DOTTED = { glass: [[0, 0], [1, 0], [0, 1], [1, 1]] };
const ONCE = [[0, 0]];
/** part: [x, y, w, h] of the picture, 0 to 1, drawn wide points across. The lens and the place are those of the whole picture. */
function capture(k, R, parts, wide, signal, lit = false) {
  const r = k._renderer, c = k._composer, cam = k._cam, pr = r.getPixelRatio(), st = r.getSize(new THREE.Vector2()), fa = lensOf(cam), was = cam.view, edge = lit ? LIT_MARGIN : MARGIN;
  let lastW, lastH;
  const draw = (part = null) => {
    if (signal?.aborted) throw new DOMException("Cancelled", "AbortError");
    const all = part && wide / part[2], w = part ? wide : R.w, h = part ? Math.round(part[3] * all * R.h / R.w) : R.h, W = part ? w + 2 * edge : R.cw, H = part ? h + 2 * edge : R.ch;
    if (W !== lastW || H !== lastH) {
      r.setSize(W, H, false); c?.setSize(W, H); lastW = W; lastH = H;
    }
    cam.view = was && { ...was }; // setViewOffset mutates an existing view
    lens(cam, R);
    const out = document.createElement("canvas"), x = out.getContext("2d"); out.width = w; out.height = h;
    for (const [i, [dx, dy]] of (((part || !was?.enabled) && DOTTED[k._lookPause]) || ONCE).entries()) {
      if (part) cam.setViewOffset(all, all * R.h / R.w, part[0] * all - edge - dx, part[1] * all * R.h / R.w - edge - dy, W, H);
      else if (dx || dy) cam.setViewOffset(W, H, -dx, -dy, W, H);
      if (c) c.render(); else r.render(k._scen, cam);
      x.globalAlpha = 1 / (i + 1); x.drawImage(r.domElement, (part ? edge : R.x) + dx, (part ? edge : R.y) + dy, w, h, 0, 0, w, h);
    }
    x.globalAlpha = 1; return out;
  };
  try {
    r.setPixelRatio(1);
    c?.setPixelRatio?.(1);
    const cv = draw();
    if (parts) cv.pieces = parts.map(draw);
    return cv;
  } finally {
    cam.view = was; Object.assign(cam, fa); cam.updateProjectionMatrix();
    r.setPixelRatio(pr); r.setSize(st.x, st.y, false);
    if (c) { if (c.setPixelRatio) c.setPixelRatio(pr); c.setSize(st.x, st.y); }
  }
}


function projector(k, R) {
  const cam = k._cam, fa = lensOf(cam);
  lens(cam, R); cam.updateMatrixWorld();
  const v = new THREE.Vector3();
  const p = (x, y, z) => { v.set(x, y, z).project(cam); return v.z > 1 ? null : [((v.x + 1) / 2 * R.cw - R.x) / R.w, ((1 - v.y) / 2 * R.ch - R.y) / R.h]; };
  p.done = () => { Object.assign(cam, fa); cam.updateProjectionMatrix(); };
  return p;
}

/** What is connected and stands in the rooms of this group: { things: [entity] }, or nothing. */
export const thingsOf = (stands, g) => { const l = (g.room || []).flatMap((id) => stands.get(id) || []); return l.length ? { things: l } : {}; };
function roomPoints(k, g, proj, cut) {
  const md = k._modelRefData || k._data, th = cut || md.ceilHeight || 2.4, pts = [], source = [], boxes = [], walls = []; let floorY = 0;
  for (const id of g.room || []) { const r = (md.room || []).find((x) => x.id === id || asNow(x.id) === id); if (!r) continue;
    // the box is the room; the floor in the scene can be split by material and then covers only a part of it
    const [x0, z0, x1, z1] = r.box; let y = 0; const m = r.floor && k._scen.getObjectByName(r.floor);
    if (m && m.geometry) { m.updateMatrixWorld(true); m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox;
      y = new THREE.Vector3(b.min.x, b.max.y, b.min.z).applyMatrix4(m.matrixWorld).y; source.push("floor"); } else source.push("box");
    for (const X of [x0, x1]) for (const Z of [z0, z1]) for (const Y of [y, y + th]) { const q = proj(X, Y, Z); if (q) { pts.push(q); (walls[boxes.length] ||= []).push(q); } }
    boxes.push(r.box); floorY = y; }
  const big = [...boxes].sort((a, b) => (b[2] - b[0]) * (b[3] - b[1]) - (a[2] - a[0]) * (a[3] - a[1]))[0];
  return { pts, source: [...new Set(source)].sort(), area: outline(boxes).map(([x, z]) => proj(x, floorY, z)).filter(Boolean), top: outline(boxes).map(([x, z]) => proj(x, floorY + th, z)).filter(Boolean), walls: walls.filter(Boolean).map(casing), middle: big && proj((big[0] + big[2]) / 2, floorY, (big[1] + big[3]) / 2) };
}

const LONG = 0.7, THIN = 4, SHORT = 0.03, CORNERS = 24, GLOW = 0.9;   // metres, so many times longer than wide · of the picture: shorter is a point · points in a line · metres from the line that its light is seen
/** The straight parts of a lamp that the house or Home Assistant draws, as pairs of points in metres. None for one that is no longer than it is wide. */
function meshLines(m) {
  const g = m.geometry, p = g && g.attributes.position; if (!p || !p.count || m.isPoints) return [];
  if (!g.boundingBox) g.computeBoundingBox(); const b = g.boundingBox, c = b.getCenter(new THREE.Vector3()), w = b.max.x - b.min.x, d = b.max.z - b.min.z, most = Math.max(w, d); if (most < LONG) return [];
  let S = strips(p, g.index, b); if (!S.length) S = segment(m) || []; if (!S.length && Math.min(w, d) * THIN <= most) S = [{ x: 0, z: 0, len: most, v: d > w ? Math.PI / 2 : 0 }];   // a row of bulbs has no long side of its own
  m.updateWorldMatrix(true, false);
  return S.map((s) => [-1, 1].map((q) => new THREE.Vector3(c.x + s.x + q * Math.cos(s.v) * s.len / 2, c.y, c.z + s.z - q * Math.sin(s.v) * s.len / 2).applyMatrix4(m.matrixWorld).toArray()));
}
/** The same for a lamp from the catalogue: along its corners, or along its longer side. */
function itemLines(f) {
  if (!f || !f.m) return []; const u = { ...f, y: f.y || 0 };
  const [w, d] = f.m, most = Math.max(w, d); if (most < LONG * 100 || Math.min(w, d) * THIN > most) return [];
  return [cornerWorld(d > w ? { ...u, corner: [[0, 0, -d / 200], [0, 0, d / 200]] } : u)];
}
/** The lamps in the rooms that are long: strips, strings and long fittings, { entity: [[[x, y, z], …], …] }. Those outside have a mask that is drawn from their own light. */
export function lampLines(k) {
  const out = {};
  for (const [e, L] of [...(k._lampM || []), ...(k._lampFm || [])]) {
    const u = L.outdoor; if (u && !u.inside) continue;
    const at = u && u.pts ? u.pts.position : { x: 0, y: 0, z: 0 }, l = u ? ((L.form && L.form.d) || [u.p || []]).map((P) => P.map((q) => [q[0] + at.x, q[1] + at.y, q[2] + at.z])) : L.fm ? itemLines(L.item) : (L.meshes || []).flatMap(meshLines);
    const long = l.filter((P) => P.length > 1); if (long.length) (out[e] ||= []).push(...long);
  }
  return out;
}
/** Is there one that stands in a room? Then the pictures of a home from before the lines were saved are drawn once more. */
export const hasLines = (k) => Object.values(lampLines(k)).some((l) => l.some((P) => { const [a, b] = P; return !!roomAt((k._data || {}).room, (a[0] + b[0]) / 2, (a[2] + b[2]) / 2, { y: a[1] }); }));
/** A line with as few points as it can have without looking different. */
function fewer(P, off) {
  if (P.length < 3) return P; const a = P[0], b = P.at(-1), n = Math.hypot(b[0] - a[0], b[1] - a[1]); let far = 0, at = 0;
  for (let i = 1; i < P.length - 1; i++) { const q = P[i], d = n > 1e-6 ? Math.abs((b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0])) / n : Math.hypot(q[0] - a[0], q[1] - a[1]); if (d > far) { far = d; at = i; } }
  return far <= off ? [a, b] : [...fewer(P.slice(0, at + 1), off).slice(0, -1), ...fewer(P.slice(at), off)];
}
/** The lines as they lie in the picture, or null when they are too short there to be more than a point. */
export function lineIn(lines, at) {
  const l = (lines || []).map((P) => P.map(at)).filter((P) => P.every(Boolean)), all = l.flat(); if (!all.length) return null;
  const wide = (i) => Math.max(...all.map((q) => q[i])) - Math.min(...all.map((q) => q[i])); if (Math.max(wide(0), wide(1)) < SHORT) return null;
  let off = 0.002, r = l; do { r = l.map((P) => fewer(P, off)); off *= 2; } while (off < 1 && r.flat().length > CORNERS);
  return r.map((P) => P.map((q) => q.map(r4)));
}
export { lampsOf };
function lampsIn(centres, lines, g, proj, cut, states) {
  const at = lampAt(proj, cut);
  return lampSpots(centres, g.light, proj, cut, states).map(({ entity, xy }) => { const line = lineIn(lines[entity], at); return { entity, xy: xy.map((v) => r4(Math.min(1, Math.max(0, v)))), ...(line ? { line } : {}) }; });
}
/** Opens the mask of a room along its strips. It lets through what the room's lamps change, and on a floor that is almost black that is next to nothing, just where the strip shines. a: RGBA, only the alpha is
 *  changed, and never made less. lines: in the picture, 0 to 1. far: how far the light is seen, in widths of the picture. */
export function openAlong(a, W, H, lines, far) {
  const R = far * W;
  for (const P of lines) for (let i = 1; i < P.length; i++) {
    const [x0, y0, x1, y1] = [P[i - 1][0] * W, P[i - 1][1] * H, P[i][0] * W, P[i][1] * H], dx = x1 - x0, dy = y1 - y0, n = dx * dx + dy * dy || 1;
    for (let y = Math.max(0, Math.floor(Math.min(y0, y1) - R)); y < Math.min(H, Math.max(y0, y1) + R); y++) for (let x = Math.max(0, Math.floor(Math.min(x0, x1) - R)); x < Math.min(W, Math.max(x0, x1) + R); x++) {
      const t = Math.min(1, Math.max(0, ((x + 0.5 - x0) * dx + (y + 0.5 - y0) * dy) / n)), d = Math.hypot(x + 0.5 - x0 - t * dx, y + 0.5 - y0 - t * dy), v = Math.round(255 * Math.min(1, (1 - d / R) * 2)), j = (y * W + x) * 4 + 3; if (v > a[j]) a[j] = v;
    }
  }
  return a;
}
function openMask(cv, lamps, lines, proj, cut) {
  const x = cv.getContext("2d"), im = x.getImageData(0, 0, cv.width, cv.height), at = (p, a = 0, b = 0) => proj(p[0] + a, Math.min(p[1], cut || 1e9), p[2] + b); let any = false;
  for (const l of lamps) { if (!l.line) continue; const p = lines[l.entity][0][0], o = at(p), metre = o ? Math.max(...[at(p, 1), at(p, 0, 1)].map((q) => (q ? Math.hypot(q[0] - o[0], (q[1] - o[1]) * cv.height / cv.width) : 0))) : 0; if (metre > 0) { openAlong(im.data, cv.width, cv.height, l.line, GLOW * metre); any = true; } }
  if (any) x.putImageData(im, 0, 0);
}
// The televisions of the home that something in Home Assistant plays on: the room each one is in, and the long side of its screen in metres.
export function screens(d, meshes) {
  const bx = new THREE.Box3(), c = new THREE.Vector3(), out = [];
  for (const t of d.tv || []) {
    const m = (t.obj || []).flatMap((n) => (meshes || {})[n] || []); if (!m.length || !(t.player || []).length) continue;
    bx.makeEmpty(); for (const x of m) { x.updateWorldMatrix(true, false); bx.expandByObject(x); } if (bx.isEmpty()) continue;
    bx.getCenter(c); const { min, max } = bx, r = roomAt(d.room, c.x, c.z, { y: min.y }); if (!r) continue;
    out.push({ room: r.id, player: t.player, y: c.y, ends: max.x - min.x >= max.z - min.z ? [[min.x, c.z], [max.x, c.z]] : [[c.x, min.z], [c.x, max.z]] });
  }
  return out;
}
// top: the opening the room is looked into through, where its walls are cut. The light of the screen is not seen outside it.
function screensIn(list, g, proj, cut, top) {
  return list.filter((t) => (g.room || []).some((id) => id === t.room || id === asNow(t.room))).map((t) => ({ player: t.player, line: t.ends.map(([x, z]) => proj(x, Math.min(t.y, cut || 1e9), z)) }))
    .filter((t) => t.line.every((q) => q && q.every((v) => v >= -0.02 && v <= 1.02))).map((t) => ({ player: t.player, top: top.map((q) => q.map(r4)), line: t.line.map((q) => q.map((v) => r4(Math.min(1, Math.max(0, v))))) }));
}
const boxOf = (p) => p.length ? [r4(Math.min(...p.map((q) => q[0]))), r4(Math.min(...p.map((q) => q[1]))), r4(Math.max(...p.map((q) => q[0]))), r4(Math.max(...p.map((q) => q[1])))] : null;

const pixels = (cv) => cv.getContext("2d").getImageData(0, 0, cv.width, cv.height).data;
function scale(src, w, h) { const c = document.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext("2d"); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = "high"; x.drawImage(src, 0, 0, w, h); return c; }
function maxRow(a, w, h, r, out) {
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let m = 0; for (let i = Math.max(0, x - r); i <= Math.min(w - 1, x + r); i++) if (a[y * w + i] > m) m = a[y * w + i]; out[y * w + x] = m; }
}
function drawer(a, w, h, r, out) {
  for (let y = 0; y < h; y++) { let s = 0; const o = y * w;
    for (let i = -r; i <= r; i++) s += a[o + Math.min(w - 1, Math.max(0, i))];
    for (let x = 0; x < w; x++) { out[o + x] = s / (2 * r + 1); s += a[o + Math.min(w - 1, x + r + 1)] - a[o + Math.max(0, x - r)]; } }
}
function transp(a, w, h) { const t = new Float32Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) t[x * h + y] = a[y * w + x]; return t; }
function separable(a, w, h, f, r) { const t1 = new Float32Array(w * h); f(a, w, h, r, t1); const t = transp(t1, w, h), t2 = new Float32Array(w * h); f(t, h, w, r, t2); return transp(t2, h, w); }



/** The mask of a lamp outside: how much of the light in the picture with every lamp lit (all) is its own, pixel by pixel. mask() below says only where it is brighter, which made one flat band of a row of small
 *  lamps: here each lamp keeps its own point and pool, and what another lamp shines on is not taken along. No blur, since a row of small lamps is all detail. */
export function ownLight(turnOn, dark, all, MB = FINE_MASK, soft = 0) {   // soft: a single lamp has no detail to lose, and its pool ends gently
  const W = turnOn.width, H = turnOn.height, A = pixels(turnOn), M = pixels(dark), T = pixels(all), d = document.createElement("canvas"); d.width = W; d.height = H;
  const dx = d.getContext("2d"), im = dx.createImageData(W, H), o = im.data; ownShare(A, M, T, o); dx.putImageData(im, 0, 0);
  if (soft) { const e = d.cloneNode(); e.getContext("2d").filter = `blur(${soft}px)`; e.getContext("2d").drawImage(d, 0, 0); d.width = W; dx.drawImage(e, 0, 0); }
  const canvas = scale(d, MB, Math.round(MB * H / W)), cx = canvas.getContext("2d"), out = cx.getImageData(0, 0, canvas.width, canvas.height), a = out.data; let n = 0;
  if (soft) { for (let i = 3; i < a.length; i += 4) a[i] = lifted(a[i]); cx.putImageData(out, 0, 0); } for (let i = 3; i < a.length; i += 4) if (a[i] >= 32) n++;
  return { canvas, share: r4(n / (a.length / 4)) };
}
/** Where the pools of single lamps meet each has only its part of the light, and drawn at half strength they would hardly be seen. */
export const lifted = (v) => Math.round(255 * (1 - (1 - v / 255) ** 2));
export function ownShare(A, M, T, o) {
  for (let i = 0; i < A.length; i += 4) {
    const own = Math.max(A[i] - M[i], A[i + 1] - M[i + 1], A[i + 2] - M[i + 2]), whole = Math.max(T[i] - M[i], T[i + 1] - M[i + 1], T[i + 2] - M[i + 2], 1);
    o[i] = o[i + 1] = o[i + 2] = 255; o[i + 3] = own <= 3 ? 0 : Math.round(255 * Math.min(1, own / whole) * Math.min(1, (own - 3) / 8));
  }
  return o;
}
export function mask(turnOn, dark, MB = MASK) {   // MB: how wide it is.
  const W = turnOn.width, H = turnOn.height, A = pixels(turnOn), M = pixels(dark), d = document.createElement("canvas");
  d.width = W; d.height = H; const dx = d.getContext("2d"), id = dx.createImageData(W, H), o = id.data;
  for (let i = 0; i < A.length; i += 4) {
    const l = (Math.abs(A[i] - M[i]) * 299 + Math.abs(A[i + 1] - M[i + 1]) * 587 + Math.abs(A[i + 2] - M[i + 2]) * 114) / 1000 | 0;
    o[i] = o[i + 1] = o[i + 2] = l < THRESHOLD ? 0 : Math.min(255, (l - THRESHOLD) * FIRST); o[i + 3] = 255;
  }
  dx.putImageData(id, 0, 0);
  const mh = Math.round(MB * H / W), w4 = MB * 4, h4 = mh * 4, s = pixels(scale(d, w4, h4));
  let a = new Float32Array(w4 * h4); for (let i = 0; i < a.length; i++) a[i] = s[i * 4];
  a = separable(a, w4, h4, maxRow, 2);
  for (const r of [4, 4, 3]) a = separable(a, w4, h4, drawer, r);
  const g = document.createElement("canvas"); g.width = w4; g.height = h4; const gx = g.getContext("2d"), gi = gx.createImageData(w4, h4);
  for (let i = 0; i < a.length; i++) { const v = Math.round(a[i]); gi.data.set([v, v, v, 255], i * 4); }
  gx.putImageData(gi, 0, 0);
  const sm = pixels(scale(g, MB, mh)), out = document.createElement("canvas"); out.width = MB; out.height = mh;
  const ux = out.getContext("2d"), ui = ux.createImageData(MB, mh); let n = 0;
  for (let i = 0; i < MB * mh; i++) { const v = sm[i * 4]; ui.data.set([255, 255, 255, v], i * 4); if (v >= 32) n++; }
  ux.putImageData(ui, 0, 0);
  return { canvas: out, share: r4(n / (MB * mh)) };
}

const blob = (cv, type, q) => new Promise((ok, error) => cv.toBlob((b) => (b ? ok(b) : error(new Error("the image could not be saved"))), type, q));
async function webp(cv) { const b = await blob(cv, "image/webp", 0.9); return b.type === "image/webp" ? [b, "webp"] : [await blob(cv, "image/png"), "png"]; }
// waits for a frame (no ms) or a while, and gives up at once when the job is stopped: a hidden page never gets its frame
const pause = (signal, ms) => new Promise((ok, no) => {
  const cancelled = () => no(new DOMException("Cancelled", "AbortError")); if (signal && signal.aborted) return cancelled();
  if (signal) signal.addEventListener("abort", cancelled, { once: true });
  const done = () => { if (signal) signal.removeEventListener("abort", cancelled); ok(); };
  if (ms == null) requestAnimationFrame(done); else setTimeout(done, ms);
});

// The light on the floor is worked out in a thread of its own, started 100 ms after the lamps changed. A fixed wait catches a slow computer half way,
// with the floor of the previous picture. Never settled = no picture: the old ones are better than a wrong one.
export async function litUp(k, signal, most = 20e3) {
  const t0 = performance.now(), busy = () => (k._ljkP && !k._ljk) || k.getAttribute("data-ljuskarta") === "raknar" || k.getAttribute("data-room-light") === "working";
  for (let calm = busy() ? 0 : -1; calm >= 0 && calm < 4;) {
    if (performance.now() - t0 > most) throw new Error("The light on the floor never became ready");
    await pause(signal, 50); calm = busy() ? 0 : calm + 1;
  }
  for (let q = 0; q < 8 && k._lightStep && k._lightStep(1e5); q++);   // the lamps fade in frame by frame
}

// Another look on the same scene (scene-look.js). false: this home or this browser cannot show it, and then there is no picture of it.
async function wearLook(k, look, signal, most = 8e3) {
  const held = !k._paused, t0 = performance.now(); if (held) k._paused = true; if (k._raf) { cancelAnimationFrame(k._raf); k._raf = 0; }   // not drawn until its surfaces are made: each look has its own
  try {
    k._lookPause = look; k._sceneLook?.();
    while (look && !(k._lookIs && k._lookOn === look)) { if (performance.now() - t0 > most) return false; await pause(signal, 50); }
  } finally { if (held) k._paused = false; }
  await surfacesReady(k, { signal });
  return !look || !!k._lookIs.was;
}

// The car in one colour that no floor or drive has. The answer puts its own colours back.
function paint(group) {
  const one = new THREE.MeshBasicMaterial({ color: 0xc800c8, fog: false }), own = []; group.traverse((o) => { if (o.isMesh && [].concat(o.material)[0]?.visible !== false) { own.push([o, o.material]); o.material = one; } });
  return () => { for (const [o, m] of own) o.material = m; one.dispose(); };
}

/** The cars that are put out and connected, and what else a sensor says the place of, each as one thing that is there or not: [{ id, ent, group, back, two, thing, none }]. back: as the home shows it.
    One with two places comes twice, once for each. none: it has no picture of its own. Then a car that can be away is left out, and what always stands somewhere is in its first place. own: false for the plot and the rooms, where nothing has. */
export function carsPutOut(k, own = true) {
  return looseThings(k).filter((c) => !outOfSeason(k, c.id)).flatMap(({ id, f, item, meshes, thing, own: room }) => {
    const ent = !thing && /^device_tracker\./.test(f.ent || "") ? f.ent : "", s = item.second, none = room && (own || !thing) ? {} : { none: true };
    if (thing ? none.none : none.none && own && !ent) return { id, ent, ...none, ...inFirst(k, id, item, meshes) };
    if (s?.ent) return [0, 1].map((place) => ({ id, ent, two: { place, ent: s.ent, when: s.when }, ...(thing ? { thing } : {}), ...none, ...inPlace(k, id, item, meshes, place, thing) }));
    const was = meshes.map((m) => [m, m.visible]), group = { children: meshes, traverse: (g) => meshes.forEach((m) => m.traverse(g)), updateMatrixWorld: (v) => meshes.forEach((m) => m.updateMatrixWorld(v)), updateWorldMatrix() {}, get visible() { return meshes.some((m) => m.visible); }, set visible(v) { for (const m of meshes) m.visible = v; } };
    return { id, ent, ...none, group, back() { for (const [m, v] of was) m.visible = m.userData.v === undefined ? v : !!m.userData.v; } };   // it can have left while the pictures were drawn
  });
}
/* A car with two places in one of them. It is the same meshes in both: shown here it is first put here, and hidden here it is left alone when it stands in the other. */
function inPlace(k, id, item, meshes, place, thing) {
  const was = meshes.map((m) => [m, m.visible]), here = () => drawnIn(k, id) === place, put = () => { moveThing(k, id, item, place); return here(); };
  return {
    group: { get children() { put(); return meshes; }, traverse: (g) => meshes.forEach((m) => m.traverse(g)), updateMatrixWorld: (v) => meshes.forEach((m) => m.updateMatrixWorld(v)), updateWorldMatrix() {},
      get visible() { return here() && meshes.some((m) => m.visible); }, set visible(v) { if (v ? put() : here()) for (const [m, w] of was) m.visible = v && (w || !thing); } },   // a part of a thing that is not seen, such as a lid that is off, stays so
    back() { if (place) return; moveThing(k, id, item); for (const [m, v] of was) m.visible = thing || m.userData.v === undefined ? v : !!m.userData.v; },
  };
}
/* What always stands somewhere and has no picture of its own: in its first place in every picture, whatever its sensor says meanwhile. */
function inFirst(k, id, item, meshes) {
  return { group: { children: meshes, get visible() { return meshes.some((m) => m.visible); }, set visible(v) { moveThing(k, id, item, 0); } }, back() { moveThing(k, id, item); } };
}
/** Which cars the pictures of this home have by themselves, and what tells where one with two places stands. */
const carNames = (k) => looseThings(k).map(({ id, thing, own, item: { ent, second: s } }) => [id, !thing && ent, ...(s?.ent ? [s.ent, s.when] : []), !own && "in the house"].filter(Boolean).join(" ")).sort();
/** Were the saved pictures drawn with other cars than those of today? Then a car stands in them also when it is away, or is missing. */
export async function carsChanged(k) { const v = await k._readOut(setKey("house", "landscape")).catch(() => null); return !!(v && v.room) && carNames(k).join() !== (v.room.tracked || []).join(); }

// the weather of the hour the pictures are drawn: drifts, snow on the walls, rain and falling snow. A picture is kept all year, and the drifts came and went between two pictures of the same home
export const HOUR = /^(vader_(drivor|yr|sno|regn)|weather_wall_snow)$/;
let SN_OFF = () => {};
// a group can have the name of now for a room that has the old one
const roomsKnown = (k) => ready([k._modelRefData, k._data].flatMap((d) => ((d && d.room) || []).map((r) => r.id)));
export async function render(k, set = "house", o = {}) {
  set = set === "hus" ? "house" : set === "tomt" ? "plot" : set;
  if (!k._scen || !k._renderer || !k._data) throw new Error("The 3D model is not loaded");
  if (k._data.shell) await k._shellWait;   // a house from a .glb: not a picture without its walls
  await roomsKnown(k);
  const flat = set === "plan", calm = set !== "plot", orient = calm && o.orient === "portrait" ? "portrait" : "landscape", pt = orient === "portrait" ? "-portrait" : "";
  const CUT = o.cut || PLAN_CUT, model = (k._modelRefData || k._data).room || [], shown = calm ? seenRooms(model, CUT) : null;   // the plot is seen from outside: there every storey is in the picture
  const rooms = model.filter((r) => r.box && (!shown || shown.has(r.id))).map((r) => ({ id: r.id, box: r.box })), fit = calm && rooms.length > 0 && o.fit !== false;
  if (flat && !fit) throw new Error("The plan needs rooms");
  const step = o.step || (() => {}), WAIT = o.wait != null ? o.wait : 600, P = "snabbkort-" + imageSet(set) + pt, MP = "sk-mask-" + imageSet(set) + pt, R = cell(set, orient, fit, o.width), d = k._data, scene = k._scen; if (flat) R.fov = PLAN_FOV;
  const sizes = [...new Set([960, ...(R.w > 1280 && orient === "portrait" ? [1280] : []), R.w])];
  const given = allGroups(d), saved = await Promise.resolve(k._readOut ? k._readOut(setKey(set, orient)) : null).catch(() => null), members = membersOf(given, k._hass && k._hass.states, ((saved && saved.room) || {}).room), ST = withMembers(k._hass && k._hass.states, members);
  const middles = lampCentres(k), { loose, all: allOut } = lampsOutside(k, given, middles, ST), every = withLoose(k._hass, given, loose, middles, model, ST), listOf = new Map(given.map((g) => [g.id, g.light]));   // listOf: the room file keeps the list of the home
  const { seen: groups, elsewhere } = calm ? splitGroups(every, model, CUT) : { seen: every, elsewhere: [] }, lit = groups.filter((g) => (g.light || []).length), outdoor = set === "plot" ? allOut : [];
  const outdoorEnt = [...new Set(outdoor.flatMap((u) => u.ent))], lampsOut = allOut.flatMap((u) => u.ent), alla = [...new Set(lampsOf(every.flatMap((g) => g.light).concat(lampsOut), ST).concat(loose.all))], allSeen = elsewhere.length ? [...new Set(groups.flatMap((g) => g.light).concat(lampsOut))] : alla.filter((e) => !loose.all.includes(e) || lampsOut.includes(e) || lit.some((g) => g.light.includes(e)));   // alla: every lamp there is, also those that must stay dark because their storey is cut away
  const geo = d.surroundings && d.surroundings.geo, TIME = times(geo), extra = moods(set, geo); let n = lit.length + (outdoorEnt.length ? 1 : 0) + 3 + extra.length + 2 * PICTURE_LOOKS.length;
  const fog = scene.fog, save = { fog: fog && fog.isFog ? [fog.near, fog.far] : null, grade: k._dygnGrad, filter: k._timeFilter, sun: k._sunTime, shown: k._displayMode || 0, pos: k._cam.position.clone(), goal: k._controls.target.clone(), limits: { minPolarAngle: k._controls.minPolarAngle, minDistance: k._controls.minDistance, maxDistance: k._controls.maxDistance } }, hiddenOnes = [], put = carsPutOut(k, set !== "plot"), standing = [k._carU, k._carG, ...put.map((c) => c.group)], tracked = carNames(k);
  const SN = await import("./section-cut.js"), LOOKS = k._sceneLook ? PICTURE_LOOKS : []; SN_OFF = SN.snittAv;
  const view = flat ? planView(rooms.map((r) => r.box), SN.frame(rooms, orient).az, geo && geo.north, R.cw / R.ch, roundOf(orient)) : views(k._data)[set];
  const moonlight = pictureMoon(views(d).house);   // neither the moon nor the clouds of the hour it was drawn
  let i = 0, within = null, close = null; const unlit = new Map();   // the dark picture that a lit one is compared with: one without a car, and one for each car   // close: the pieces for somebody who zooms in, once it is known where the house lies
  // the glow of a lamp is a sprite like the signs, but on the plan a lit lamp in the garden has to shine as it does when the 3D card draws the plan live
  const hideSigns = () => { const own = new Set(flat ? (k._glowL || []).map((g) => g.halo) : []); k._scen.traverse((x) => { const nm = x.name || ""; if (own.has(x)) return;
      if (x.visible && (x.isSprite || nm === "thing_sign" || HOUR.test(nm) || /^(kameror|cameras|energi|energy|oppet_ytor|open_areas|robots|robotspar)$|skylt|^robot/.test(nm) || (calm && /^(vaxter|plants|trad_former|alltid|always|street_light_pool)$|^skog_/.test(nm)))) { x.visible = false; hiddenOnes.push(x); } }); };   // before every picture: a value that changes at home meanwhile gets a new sign, or its sign is shown again
  let latest = null;   // the light of the picture before: when only the car differs, everything is in place already
  const modeKey = async (turnedOn, t, text, car = null, pieces = false) => {   // pieces: the same once more in pieces, in .pieces of the answer
    if (o.signal && o.signal.aborted) throw new DOMException("Cancelled", "AbortError");
    if (k._scen !== scene) throw new Error("The 3D view was rebuilt while the pictures were drawn");
    step(++i, n, text);
    const light = [turnedOn.join(), t, k._dygnGrad, k._lookPause], unchanged = latest && light.every((v, j) => v === latest[j]); latest = null;
    if (unchanged) await pause(o.signal); else {
    k._sunTime = t; k._pictureMoon = moonlight; if (calm) k._pictureSnow = groundSnow(k._dygnGrad, t === TIME[set], geo);
    const sp = new Set(lampsOf(turnedOn, ST));   // a lamp in a group is lit with its group, whatever it is at home right now
    k._timeFilter = (h) => viewHass(h, sp, alla, new Date(t).getTime(), geo, members);
    k._timeRedraw();
    const sun = k._fn && k._fn.activeOnes && [...k._fn.activeOnes.values()].find((m) => m && m.tick && m.now && m.g); if (sun) sun.tick(); await surfacesReady(k, { signal: o.signal });
    await pause(o.signal); await pause(o.signal, Math.max(150, WAIT)); await litUp(k, o.signal); await pause(o.signal);
    }
    const waves = k._scen.getObjectByName("narvaro_vagor"); if (waves && waves.visible) { waves.visible = false; hiddenOnes.push(waves); }   // somebody moving right now is not part of the home
    if (flat) { aim(view); if (scene.fog && scene.fog.isFog) { const far = Math.hypot(...view.pos.map((v, a) => v - view.goal[a])); scene.fog.near = far + 60; scene.fog.far = far + 190; } }   // the plan camera hangs far up: the distance fog must not cover the home
    for (const c of standing) if (c) c.visible = c === car;   // where the car is today does not follow with a saved picture either: it has a picture of its own
    // the glow on the floor (somebody moved here, warm or cold, power) shows how it is right now: never in a saved picture
    const glow = k._floorExtra; k._floorExtra = null; k._floorColor?.();
    const quiet = calm && !k._lookPause && t !== TIME[set] && k._dygnGrad !== GRADE.skymning && k._dygnGrad !== GRADE["skymning-sno"];   // the dusk has an evening sky of its own
    try {
      hideSigns(); const cv = capture(k, R, pieces && close?.at, close?.wide, o.signal, turnedOn.length > 0), more = cv.pieces; latest = light; if (!quiet) return cv;
      const still = (cv, was, inside) => { const x = cv.getContext("2d"), im = x.getImageData(0, 0, cv.width, cv.height), dark = !turnedOn.length && t === TIME.evening ? im.data.slice() : was;
        calmDark(im.data, turnedOn.length && dark ? dark : im.data, inside); x.putImageData(im, 0, 0); return dark; };
      unlit.set(car, still(cv, unlit.get(car) || unlit.get(null), within)); if (more) more.forEach((c, j) => { close.unlit[j] = still(c, close.unlit[j], close.within[j]); });
      return cv; } finally { k._floorExtra = glow; k._floorColor?.(); }
  };
  const fewer = morePoints(k);
  // everything on: the rooms that found no light left get it in pictures of their own, laid on top where they are lighter. plain is the first of them, which the car is compared with.
  const units = [...lit.map((g) => g.light), ...lampsOut.map((e) => [e])].map((l) => lampsOf(l, ST));
  const allLit = async (near = false, then = null) => {   // then: what is drawn in the light of plain
    const plain = await modeKey(allSeen, TIME.evening, "everything on", null, near); await then?.(plain); const F = k._lightFord, turns = F ? inTurns(units, F.asked, F.missed) : []; if (!turns.length) return { plain, sum: plain };
    const copy = (cv) => { const c = document.createElement("canvas"), x = c.getContext("2d"); c.width = cv.width; c.height = cv.height; x.drawImage(cv, 0, 0); x.globalCompositeOperation = "lighten"; return c; }, sum = copy(plain); n += turns.length; if (plain.pieces) { sum.pieces = plain.pieces.map((p) => { const dst = copy(p); p.width = 0; return dst; }); plain.pieces = null; }
    for (const t of turns) { const cv = await modeKey(t, TIME.evening, "everything on", null, near); sum.getContext("2d").drawImage(cv, 0, 0); (sum.pieces || []).forEach((c, j) => {
        c.getContext("2d").drawImage(cv.pieces[j], 0, 0); cv.pieces[j].width = 0;
      }); }
    for (const c of [sum, ...(sum.pieces || [])]) c.getContext("2d").globalCompositeOperation = "source-over"; return { plain, sum };
  };
  const aim = (v) => { k._cam.position.set(...v.pos); k._controls.target.set(...v.goal); k._cam.lookAt(...v.goal); k._controls.update(); };
  try {
    k._lookPause = ""; k._sceneLook?.();   // the ordinary pictures are the same in every theme
    k._assignDisplayMode(1, false);
    if (flat) Object.assign(k._controls, { minPolarAngle: 0.0005, minDistance: 0.1, maxDistance: 1e5 });
    aim(view);
    hideSigns();

    for (const c of standing) if (c) c.visible = false;   // the car is shown whole: one cut at the windows is hard to tell from a sofa
    let cutOn = false;
    const f = flat && SN.frame(rooms, orient), S = flat ? { r: SN.snitt(k, { h: CUT, hus: f.box }), view: { pos: view.pos, mal: view.goal } } : SN.setup(k, rooms, { orient, h: CUT, aspect: R.cw / R.ch, fit, margin: roundOf(orient), assign: (v) => aim({ pos: v.pos, goal: v.mal }) });
    cutOn = !!S; const fitted = !!(S && S.view);
    const filer = new Map(), add = async (nameLabel, cv) => { for (const b of sizes) { const [bl, ext] = await webp(b === cv.width ? cv : scale(cv, b, Math.round(b * cv.height / cv.width))); filer.set(`${nameLabel}-${b}.${ext}`, bl); }
      if (cv.pieces) { for (const [j, c] of cv.pieces.entries()) {
        if (o.signal?.aborted) throw new DOMException("Cancelled", "AbortError");
        const [bl, ext] = await webp(c);
        filer.set(pieceName(nameLabel, j).replace(/webp$/, ext), bl);
        c.width = 0; // the blob owns its pixels now
      } close.pictures.push(nameLabel); cv.pieces = null; } };
    if (o.close && calm) { const P1 = projector(k, R), g = gridOf(groups.map((q) => roomPoints(k, q, P1, cutOn ? CUT : 0).pts), orient); P1.done(); if (g) close = { grid: g, wide: o.close === true ? WIDE : o.close, at: Array.from({ length: g.cols * g.rows }, (_, j) => pieceAt(g, j, R.w / R.h)), unlit: [], within: [], pictures: [] }; }
    const day = await modeKey([], TIME[set], "day picture", null, true); await add(P + "-dag", day);
    if (calm) { const P1 = projector(k, R), hulls = groups.map((q) => casing(roomPoints(k, q, P1, cutOn ? CUT : 0).pts)); P1.done();
      const white = (w, h, [x, y, dx, dy] = [0, 0, 1, 1]) => { const c = document.createElement("canvas"), g = c.getContext("2d"); c.width = w; c.height = h; g.fillStyle = "#fff"; for (const p of hulls) { g.beginPath(); p.forEach(([a, b]) => g.lineTo((a - x) / dx * w, (b - y) / dy * h)); g.fill(); } return pixels(c); };
      within = white(day.width, day.height); if (close) close.within = close.at.map((p) => white(close.wide, Math.round(p[3] / p[2] * close.wide * R.h / R.w), p)); }
    const dark = await modeKey([], TIME.evening, "evening picture without lights", null, true);
    await add(P + "-kvall-av", dark);
    // the house and the plan: the lamps outside that shine in the picture. The plot has them as a place of their own.
    const P0 = projector(k, R), outside = set === "plot" ? [] : outsideLamps({ outdoorLamps: allOut }, every, P0, ST); P0.done(); n += outside.length;
    const masks = {};
    for (const g of lit) masks[g.id] = mask(await modeKey(g.light, TIME.evening, g.nameLabel || g.id), dark, maskWidth(MASK, orient));
    if (outdoorEnt.length) { masks.outdoor = mask(await modeKey(outdoorEnt, TIME.evening, "Outside"), dark, maskWidth(MASK, orient)); filer.set(`${MP}-ute.png`, await blob(masks.outdoor.canvas, "image/png")); }
    const { plain: onePass, sum: allOn } = await allLit(true); await add(P + "-kvall-pa", allOn);
    for (const u of outside) { const m = ownLight(await modeKey(u.light, TIME.evening, "Outside"), dark, allOn, ...(u.points >= STRING ? [orient === "portrait" ? Math.min(R.w, 1280) : R.w] : [maskWidth(FINE_MASK, orient), 5])); delete u.points; if (m.share > 0) u.m = m; }
    const stands = connectedIn(k), proj = projector(k, R), room = [], centres = lampCentres(k), lines = lampLines(k), tvs = screens(k._modelRefData ? { ...k._data, room: k._modelRefData.room } : k._data, k._meshPerName);
    let outdoorPts = []; const walls = [];
    try {
      for (const g of groups) { const pr = roomPoints(k, g, proj, cutOn ? CUT : 0), p = casing(pr.pts), m = masks[g.id], tv = screensIn(tvs, g, proj, cutOn ? CUT : 0, pr.top);
        const lamps = lampsIn(centres, lines, g, proj, cutOn ? CUT : 0, ST); if (m) openMask(m.canvas, lamps, lines, proj, cutOn ? CUT : 0);   // before the walls cut it: nothing of it reaches the next room
        walls.push(...pr.walls); if (m && pr.walls.length) { m.share = clipMask(m.canvas, pr.walls); }
        if (m) filer.set(`${MP}-${g.id}.png`, await blob(m.canvas, "image/png"));
        room.push({ id: g.id, nameLabel: g.nameLabel, light: listOf.get(g.id) || g.light, poly: p.map(([x, y]) => [r4(x), r4(y)]), surface: Math.round(surface(p) * 1e5) / 1e5, box: boxOf(p), lamps, ...thingsOf(stands, g), ...(tv.length ? { tv } : {}), ...(pr.area.length > 2 ? { area: pr.area.map(([x, y]) => [r4(x), r4(y)]) } : {}), ...(pr.middle ? { middle: [r4(pr.middle[0]), r4(pr.middle[1])] } : {}), mask: m ? `${MP}-${g.id}.png` : null, maskShare: m ? m.share : 0, source: pr.source }); }
      for (const u of outdoor) for (const q of u.p || []) { const p = proj(q[0], q[1], q[2]); if (p) outdoorPts.push(p); }
    } finally { proj.done(); }
    // what a lamp outside throws in through a window is left out: the picture has the lamps of that room lit as well
    for (const [j, u] of outside.entries()) { const m = u.m; delete u.m; if (m && clipMask(m.canvas, walls, true) > 0) { u.mask = `${MP}-outside-${j + 1}.png`; filer.set(u.mask, await blob(m.canvas, "image/png")); } }
    // the car: first in one strong colour, which gives its outline whatever it stands on, then as it looks by day, in the dark and with the lamps on
    const cars = [], shapesOf = [], seen = set === "plot" ? [] : placesOf(k, (g) => { g.updateMatrixWorld(true); return new THREE.Box3().setFromObject(g); }, put.filter((c) => !c.none));
    if (put.length) { const eye = k._cam.position.clone(), far = new Map(seen.map((c) => [c, new THREE.Box3().setFromObject(c.group).distanceToPoint(eye)])); seen.sort((a, b) => far.get(b) - far.get(a)); }   // the nearest is laid on top
    const areaOf = (group) => { const b = new THREE.Box3().setFromObject(group), P1 = projector(k, R), q = []; for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) q.push(P1(x, y, z)); P1.done(); const p = q.filter(Boolean), at = (f, i) => f(...p.map((v) => v[i])); return [at(Math.min, 0) - 0.01, at(Math.min, 1) - 0.01, at(Math.max, 0) + 0.01, at(Math.max, 1) + 0.01]; };
    for (const { group, ...c } of seen) {
      n += 4; const plain = paint(group); let body; try { body = carOutline(await modeKey([], TIME[set], "The car", group), day, areaOf(group)); } finally { plain(); } if (!body) { n -= 3; continue; }
      shapesOf.push({ group, at: c.at, body }); n += 2 * LOOKS.length;
      cars.push({ ...c, room: (groups.find((g) => (g.room || []).some((id) => id === c.room || id === asNow(c.room))) || {}).id || "" });
    }
    for (const [kind, lamps, t, without] of [["dag", [], TIME[set], day], ["kvall-av", [], TIME.evening, dark], ["kvall-pa", allSeen, TIME.evening, onePass]]) for (const c of shapesOf) await add(`${P}-car-${c.at}-${kind}`, cutOut(await modeKey(lamps, t, "The car", c.group), without, c.body));
    for (const [m, t] of extra) { k._dygnGrad = GRADE[m]; await add(pictureName(set, orient, m.replace("-sno", ""), m.endsWith("-sno")), await modeKey([], t, MOOD_TEXT[m], null, true)); }
    k._dygnGrad = save.grade;
    // Focus and Neon: the evening, without lights and with all of them. The rooms and the lamps are where they are in the ordinary picture, so its masks fit here too.
    // Sharp when somebody zooms in only for the themes that are in use, those of the home and of this screen: all of them would be a thousand files.
    const inUse = close ? picturesOf([...homeThemes(await Promise.resolve(k._readOut?.(LOOK_KEY)).catch(() => null)), chosen().screen, chosen().screenEvening?.look]) : [], looks = [];
    for (const look of LOOKS) {
      if (!(await wearLook(k, look, o.signal))) continue;
      const car = (kind, lamps) => async (without) => { for (const c of shapesOf) await add(`${P}-${look}-car-${c.at}-${kind}`, cutOut(await modeKey(lamps, TIME.evening, "The car", c.group), without, c.body)); };
      const near = inUse.includes(look), off = await modeKey([], TIME.evening, "evening picture without lights", null, near); await car("kvall-av", [])(off); await add(`${P}-${look}-kvall-av`, off);
      const { sum } = await allLit(near, car("kvall-pa", allSeen)); await add(`${P}-${look}-kvall-pa`, sum);
      looks.push(look);
    }
    await wearLook(k, "", o.signal);
    if (outdoorEnt.length && outdoorPts.length) {
      const p = casing(outdoorPts), centre = room.map((r) => [r.poly.reduce((s, q) => s + q[0], 0) / r.poly.length, r.poly.reduce((s, q) => s + q[1], 0) / r.poly.length]);
      const indoor = outdoorPts.filter((q) => q[0] >= 0.1 && q[0] <= 0.9 && q[1] >= 0.15 && q[1] <= 0.85), known = indoor.length ? indoor : p;
      const spacing = (q) => Math.min(...centre.map((c) => ((q[0] - c[0]) * 2) ** 2 + (q[1] - c[1]) ** 2));
      const m = known.reduce((a, q) => (spacing(q) > spacing(a) ? q : a));
      room.unshift({ id: "outdoor", nameLabel: "Outside", light: outdoorEnt, poly: p.map(([x, y]) => [r4(x), r4(y)]), surface: Math.round(surface(p) * 1e5) / 1e5, mask: `${MP}-ute.png`, maskShare: masks.outdoor.share, source: ["outdoorLamps"], middle: [r4(m[0]), r4(m[1])] });
    }
    const created = new Date(), z = (v) => String(v).padStart(2, "0");
    return { filer, orient, room: { format: 2, orient, looks, section: cutOn ? CUT : null, fitted, created: `${created.getFullYear()}-${z(created.getMonth() + 1)}-${z(created.getDate())} ${z(created.getHours())}:${z(created.getMinutes())}`, modelRef: o.modelRef || null, source: "webblasare",
      view: fitted ? { pos: S.view.pos, goal: S.view.mal } : view, camera: { pos: fitted ? S.view.pos : view.pos, aspekt: R.cw / R.ch, fov: R.fov || 30 }, ...(flat ? { compassDegrees: view.compassDegrees } : {}), image: { width: orient === "portrait" ? 3 : calm ? 4 : 2, height: orient === "portrait" ? 4 : calm ? 3 : 1, viewBox: "0 0 1 1", preserveAspectRatio: "none", source_px: [R.w, R.h], widths: sizes }, room, ...(elsewhere.length ? { elsewhere: elsewhere.map((g) => ({ id: g.id, nameLabel: g.nameLabel, light: g.light })) } : {}), ...(outside.some((u) => u.mask) ? { outside: outside.filter((u) => u.mask) } : {}), ...(cars.length ? { cars } : {}), ...(close ? { close: { ...close.grid, pictures: close.pictures } } : {}), ...(tracked.length ? { tracked } : {}) } };
  } finally {
    Object.assign(k._controls || {}, save.limits);
    if (k._snitt) SN_OFF(k); fewer();
    for (const x of hiddenOnes) x.visible = true;
    for (const c of put) c.back();
    k._dygnGrad = save.grade; if (save.fog && scene.fog && scene.fog.isFog) [scene.fog.near, scene.fog.far] = save.fog;
    k._lookPause = null; k._timeFilter = save.filter; k._sunTime = save.sun; k._pictureSnow = null; k._pictureMoon = null;
    if (k._scen === scene && k._controls) {   // the card can have been taken away in the middle
      k._timeRedraw();
      const sun = k._fn && k._fn.activeOnes && [...k._fn.activeOnes.values()].find((m) => m && m.tick && m.now && m.g); if (sun) sun.tick();
      k._cam.position.copy(save.pos); k._controls.target.copy(save.goal); k._controls.update(); k._assignDisplayMode(save.shown, false); k._drawNow();
    }
  }
}




export const SETS = [["house", "landscape", "The house"], ["house", "portrait", "The house, portrait"], ["plan", "landscape", "The plan"], ["plan", "portrait", "The plan, portrait"], ["plot", "landscape", "The plot"]];

// The published pictures of this home (quick-plan.json), or null when the home has none.
export async function published(k) {
  const own = imageDir(await areaInfo(k._hassLive || k._hass));
  return fetch(own ? own + "quick-plan.json" : new URL("../bild/quick-plan.json", import.meta.url).href, { cache: "no-store" }).then((r) => (r.ok ? r.json().then(asNew) : null)).catch(() => null);
}

const ROOMS_MS = 4 * 60e3;   // the other screens wait ten minutes for a job: a slow computer keeps the rooms it had time for, the others show their part of the house
/** Every room by itself in computed light (room-render.js), as one more set. A room that cannot be drawn is left out. */
export async function renderRooms(k, o = {}) {
  const groups = allGroups(k._data).filter((g) => (g.room || []).length), out = o.step || (() => {}), rooms = {}, filer = new Map(), R = o.room || (await import("./room-render.js")).renderRoom, now = o.now || (() => performance.now()), t0 = now(), scene = k._scen, put = carsPutOut(k, false);
  try { for (const [i, g] of groups.entries()) {
    if (o.signal && o.signal.aborted) throw new DOMException("Cancelled", "AbortError");
    if (k._scen !== scene) throw new Error("The 3D view was rebuilt while the pictures were drawn");
    if (now() - t0 > ROOMS_MS) { console.info("windowlit: no time left for the pictures of the last rooms", groups.length - i); break; }
    out(say("{a}: draws picture {b} of {c} – {d} …", { a: say("The rooms"), b: i + 1, c: groups.length, d: g.nameLabel || g.id }));
    for (const c of put) c.group.visible = false;   // a garage is shown without the car: nobody knows if it is there when the picture is seen
    let r = null; try { r = await R(k, g.room, { signal: o.signal }); } catch (e) { if (e && e.name === "AbortError") throw e; console.warn("windowlit: the picture of a room", g.id, e); }
    if (!r) continue;
    const name = (id) => `rum-${g.id}-${id}.jpg`; for (const x of r.list) filer.set(name(x.id), r.files.get(x.id + ".jpg"));
    rooms[g.id] = { aspect: r4(r.w / r.h), exposure: r.exposure, points: r.points, list: r.list.map((x) => ({ ...x, file: name(x.id) })) };
  } } finally { for (const c of put) c.back(); }
  return { set: "rooms", orient: "landscape", filer, room: { format: 2, modelRef: o.modelRef || null, created: new Date().toISOString(), source: "webblasare", rooms } };
}

// Draws every picture and keeps them in memory: nothing is saved here. A home without rooms has no plan.
export async function renderAll(k, o = {}) {
  const p = await published(k), out = o.step || (() => {}), list = [], rooms = ((k._modelRefData || k._data || {}).room || []).some((r) => r.box);
  for (const [set, orient, nameLabel] of o.sets || SETS) {
    if (set === "plan" && !rooms) continue;
    list.push({ set, ...(await render(k, set, { orient, signal: o.signal, wait: o.wait, width: o.width, close: o.close, modelRef: (p && p.modelRef) || null, step: (i, n, t) => out(say("{a}: draws picture {b} of {c} – {d} …", { a: say(nameLabel), b: i, c: n, d: say(t) })) })) });
  }
  if (rooms && !o.sets) list.unshift(await renderRooms(k, { signal: o.signal, step: out, modelRef: (p && p.modelRef) || null }));   // saved first: the card reads the rooms again when the house has changed
  return list;
}



export function button(setting, el) {
  const lop = !!setting._sab;
  el.innerHTML = `<p class="fnom">Redraws the pictures the quick card shows (the house, the plan, the garden and every room) from the 3D model and saves them in HA. Takes a few minutes. The house behind the box switches between day, evening and lit rooms while the pictures are drawn – real lights are not touched.</p><div class="fnval"><button type="button" data-sk="snabb"${lop ? " disabled" : ""}>Update the quick card picture</button><button type="button" data-sk="stop"${lop ? "" : " hidden"}>Cancel</button></div><p class="fnom snabbil" hidden>A car in these pictures stands as it did when they were drawn. Update them, and a car that is connected is only there while it is at home.</p><p class="fnom snabbst" role="status" aria-busy="${lop}"></p>`;
  carsChanged(setting.k).then((v) => { const p = el.querySelector(".snabbil"); if (p) p.hidden = !v; }).catch(() => {});
  el.querySelector(".snabbst").textContent = setting._snt || "";
  el.addEventListener("click", (e) => { const b = e.target.closest("button[data-sk]"); if (!b) return; if (b.dataset.sk === "stop") { if (setting._sab) setting._sab.abort(); } else if (!setting._sab) run(setting); });
}
async function run(setting) {
  const sab = (setting._sab = new AbortController()), ui = (focus) => {
    const b = setting.q('[data-sk="snabb"]'), s = setting.q('[data-sk="stop"]'), p = setting.q(".snabbst");
    if (b) b.disabled = !!setting._sab; if (s) s.hidden = !setting._sab; if (p) { p.textContent = setting._snt; p.setAttribute("aria-busy", String(!!setting._sab)); }
    const f = focus && (setting._sab ? s : b); if (f) f.focus();
  };
  setting._snt = "Preparing …"; ui(true);
  try { const { runJob } = await import("./quick-auto.js"), r = await runJob(setting.k, { signal: sab.signal, step: (t) => { setting._snt = t; ui(); } }); setting._snt = r === "busy" ? "Another screen is updating the pictures right now. Try again in a few minutes." : "Done. Every quick card shows the new pictures now."; }
  catch (x) {
    const of = x && x.name === "AbortError"; if (!of) console.error("sg-hus-3d: the quick card's image", x);
    setting._snt = of ? "Stopped. The previous pictures are kept." : say("Could not update the picture ({a}). The previous pictures are kept.", { a: why(x) });
  }
  const f = !!setting.inner && setting.inner.contains(setting.k.shadowRoot.activeElement); setting._sab = null; ui(f); setting.status(setting._snt);
}
