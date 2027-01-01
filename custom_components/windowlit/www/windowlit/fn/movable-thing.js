import { isPot } from "./indoor-plant.js";
import { linked, syncItem } from "./inred-ha.js";
import { awningAt, itemState, kindOf, lidChoice, workOf } from "./item-state.js";
import { buildObject } from "./kit.js";
import { poseDoor, shine } from "./living.js";
import { daysFrom, homeTime, hourIn } from "./night-hours.js";
import movable, { outOfSeason, syncLeaf, trackedCars } from "./movable.js";
import { geometry } from "./seasonal-items.js";
import { updateSign, updateThing } from "./thing-signs.js";
import { moveThings } from "./two-places-draw.js";
import { atSecond, placed } from "./two-places.js";
/** The bins are taken at home: always in the time of the home, as daysTo() in idle-info.js counts them. */
export function sopDueTime(x, now = new Date(), h = null) {
  if (!x) return false; if (x.state === "on") return true;
  const t = x.attributes && x.attributes.start_time, d = t ? homeTime(h, t) : NaN, z = h?.config?.time_zone || ""; if (Number.isNaN(d)) return false;
  const diff = daysFrom(now, d, z);
  return diff === 0 || (diff === 1 && hourIn(now, z) >= 17);
}
const SHUT = 0xe0412b, BEAM = 0xcfe4ff;   // the light of a projector, the same as on a television that is on
/* The thing shows what item-state.js says: a door swings or slides, a lid or a parcel is there or not, a lamp shines, an awning comes out, a blind is pulled up. */
function follow(k, id, f, layer) {
  const meshes = (k._meshPerName || {})[id] || [], kind = kindOf(f.type);
  const pair = kind === "parcel" && Object.values(layer).map(linked).some((g) => g.ent === f.ent && g.type !== f.type && kindOf(g.type) === "parcel");
  const { v } = f.seen && kind === "car" ? { v: 1 } : itemState(f.type, k._stat(f.ent), { open: kind === "lid" ? lidChoice(f, k._snow_on) : f.open, pair, m: f.m }), before = meshes[0]?.userData.v;
  if (!meshes.length || meshes.every((m) => m.userData.v === v)) return false;
  for (const m of meshes) m.userData.v = v;
  const having = (test) => meshes.filter((m) => test.test(m.userData.r || ""));
  if (kind === "car" || kind === "parcel") for (const m of meshes) m.visible = !!v;
  else if (kind === "lid") for (const m of having(/^q1$/)) m.visible = !!v;
  else if (kind === "door") poseDoor(meshes, f, v);
  else if (kind === "awning") {
    const at = awningAt(f, v); if (at === f && before === undefined) return false;
    const { d } = buildObject(id, at).o;   // the same colours in the same order: only the shape is new
    meshes.forEach((m, i) => { m.visible = !!d[i]; if (d[i]) { m.geometry.dispose(); m.geometry = geometry(d[i]); m.geometry.computeBoundingBox(); } });
  } else if (kind === "blind") {   // the slats are gathered under the case, until only the bottom rail is seen
    const moving = having(/^up$/), box = moving.map((m) => m.geometry.boundingBox || (m.geometry.computeBoundingBox(), m.geometry.boundingBox)), top = Math.max(...box.map((b) => b.max.y)), high = top - Math.min(...box.map((b) => b.min.y));
    for (const m of moving) { m.scale.y = 1 - v * (1 - Math.min(1, 0.03 / high)); m.position.y = top * (1 - m.scale.y); }
  } else for (const m of having(/^led$/)) shine(m.material, v === "shut" ? SHUT : v ? kind === "lens" ? BEAM : m.material.color.getHex() : 0, v ? 1.2 : 0);
  return true;
}
/* A bin that is due, a grill that is on, a pool that is off, a zone being mown: a part of the thing is there or not. */
function known(k, id, f) {
  if (!f.ent || !/^(wasteBin|grill|pool|mowZone)$/.test(f.type)) return false;
  const x = k._stat(f.ent), s = x && x.state, v = { wasteBin: () => +sopDueTime(x, new Date(), k._hassLive || k._hass), grill: () => +(s === "on"), pool: () => +(s === "off"), mowZone: () => +(s === "mowing") }[f.type]();
  let a = false;
  for (const m of (k._meshPerName || {})[id] || []) if (m.userData.r === "q1" && m.userData.v !== v) { m.userData.v = v; m.visible = !!v; a = true; }
  return a;
}
/** Puts the meshes of one thing as Home Assistant says it is, also when they are not in the house: the copy that is shown while the thing is moved. */
export function pose(k, f, meshes) {
  const bySnow = f.open === "snow"; if (!f.ent && !bySnow) return;
  const own = Object.create(k, { _meshPerName: { value: { [f.id]: meshes } } });
  syncItem(own, f.id, f);
  if (/^(car|parcel)$/.test(kindOf(f.type))) return;   // what is in the hand is seen, also when it is not at home
  if (kindOf(f.type)) follow(own, f.id, f, { ...k._data?.planItems, ...k._fmStorage });
  else if (!known(own, f.id, f) && !workOf(f.type)) syncLeaf(own, f.id, f);
}
/* What every car said last. A car that changes while somebody looks drives out or in (car-drive.js). The first answer, and one after unknown or unavailable, only says how it is. */
const said = new WeakMap(), FRESH_MS = 30e3, SILENT = /^(unknown|unavailable|none|)$/;
const placeOf = (x) => (!x || SILENT.test(String(x.state ?? "")) ? "" : x.state === "home" ? "home" : "away");
/* Did it happen just now, by the clock of Home Assistant? A screen that wakes up is told what happened hours ago. */
function justNow(k, x) {
  const at = Date.parse(x.last_changed || ""); if (Number.isNaN(at)) return true;
  let now = at; for (const s of Object.values(k._hass?.states || {})) { const t = Date.parse(s?.last_updated || ""); if (t > now) now = t; }
  return now - at < FRESH_MS;
}
/* The cars of the house and those put out: [{ id, ent, f, shown }]. shown: its parts that are seen now. */
function carsOf(k) {
  const E = k._data?.entityList || {}, g = E.car_place && [k._carU, k._carG].find((x) => x?.visible && x.children.length);
  return [...(E.car_place ? [{ id: "car_place", ent: E.car_place, f: null, shown: g ? [...g.children] : [] }] : []),
    ...trackedCars(k).filter((c) => !outOfSeason(k, c.id)).map((c) => ({ id: c.id, ent: c.f.ent, f: c.f, shown: c.meshes.filter((m) => m.visible) }))];
}
/* Before the things are put as they are now: which cars leave or come, and what is seen of them. */
function carsThatMove(k) {
  const m = said.get(k) || { place: new Map(), shown: new Map(), lib: null, late: [] }; said.set(k, m); const late = m.late; m.late = [];
  if (k._timeFilter || k._control?.timeTravel?.() || k._visible === false || globalThis.document?.hidden) { m.place.clear(); m.shown.clear(); return []; }   // another time, a picture being drawn, or nobody looks
  const cars = carsOf(k), moves = []; if (cars.some((c) => m.lib?.moving(k, c.id)) && !m.lib.mayMove(k)) m.lib.stopAll(k);   // a guest came, or a babysitter
  for (const c of cars) {
    const x = k._stat(c.ent), key = c.id + " " + c.ent, was = m.place.get(key), stays = c.f?.second?.ent === c.ent && atSecond(k, c.f), now = stays && placeOf(x) ? "home" : placeOf(x), out = now === "away"; m.place.set(key, now);   // stays: away is a place in the picture too
    if (was !== undefined && was !== now) m.lib?.stop(k, c.id);   // one that is on its way is put where it should be first
    if (was && now && was !== now && m.lib?.mayMove(k) && justNow(k, x)) moves.push({ ...c, out });
  }
  for (const c of late) { const now = cars.find((q) => q.id === c.id); if (now && m.place.get(c.id + " " + c.ent) === "home" && !moves.some((q) => q.id === c.id)) moves.push({ ...now, out: false }); }   // it came home to its other place, and has been put there now
  for (const c of moves) c.shown = c.f ? (k._meshPerName[c.id] || []).filter((q) => q.visible) : c.out ? m.shown.get(c.id) || [] : c.shown;   // the card itself has already hidden the car of the house
  for (const c of cars) if (!c.f && c.shown.length) m.shown.set(c.id, c.shown);
  if (cars.length && !m.lib && !m.asked) { m.asked = true; import("./car-drive.js").then((l) => { m.lib = l; }).catch(() => {}); }   // there before the car moves. Without the file it is only there or not
  return moves;
}
export function update(k, glb) {
  let a = false; const layer = { ...k._data?.planItems, ...k._fmStorage }, moves = carsThatMove(k);
  if (glb) import("./glb-view.js").then((m) => m.show(k));
  const go = ({ id, f, out, shown }) => { const meshes = out || !f ? shown : (k._meshPerName[id] || []).filter((m) => m.visible); if (meshes.length) said.get(k).lib.drive(k, { id, meshes, f }, out); };
  const first = moves.filter((c) => c.out && c.f?.second); first.forEach(go);   // it leaves from where it stands, before what is said moves it to its other place
  const rest = moves.filter((c) => !first.includes(c));
  if (moveThings(k, layer)) { said.get(k).late = rest; k._drawNow(); return movable.update.call({ k }); }   // it stands in its other place now: what it shows is drawn again there
  for (const [id, raw] of Object.entries(layer)) {
    const f = placed(k, linked(raw)); if (f.ent && (isPot(f.type) || workOf(f.type, f.ent)) && updateSign(k, id, f)) a = true;
    if ((f.ent || f.open === "snow") && kindOf(f.type)) { if (follow(k, id, f, layer)) a = true; continue; }
    if (known(k, id, f)) a = true;
  }
  rest.forEach(go); said.get(k).lib?.giveWay(k);
  updateThing(k); if (a) k._drawNow();
}
