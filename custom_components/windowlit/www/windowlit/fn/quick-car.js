// The car in the pictures of the house. A saved picture is kept all year and never has the car in it: it would stand there also when it is away.
// So the car is a picture of its own, cut out where it stands, and is laid on top while the car is at home. The rule for where it stands is that of the 3D view.
// A car that somebody has put out and connected to a tracker is the same: each one has a picture of its own. One that is not connected is part of the house.
// One with two places (two-places.js) has a picture for each of them, and the one it stands in is shown. So has a trailer, or anything else that a sensor says the place of. At most four things have
// pictures of their own (looseThings in movable.js). For the others: a car with a tracker is in no picture, and what always stands somewhere is in the picture of the house, in its first place.
//   placesOf(k, box, drawn)              where a car can stand in this home: [{ at, group, room, place, choice, value }]. drawn: [{ id, ent, group, two, thing }], those that are put out. two: { place, ent, when }. thing: not a car
//   outline(painted, without, area)      where the car is in the picture, or null when it is not seen
//   cutOut(having, without, body)        the car alone, with the shadow it throws
//   carAt(h, cars, config)               the saved car that is there now, { at, cars } when there are several, or null
//   carLayers(car, stem, L, has, light)  what to draw now: [[key, file, opacity, css]]
import { roomAt } from "./room-at.js";
import { secondNow } from "./two-places.js";

/** at: "garage" or "out", or the name of the thing. group: what is shown in the 3D view. room: the one the car stands in, "" outside. */
export function placesOf(k, box, drawn = []) {
  const E = (k._data || {}).entityList || {}, rooms = ((k._modelRefData || k._data || {}).room || []);
  const roomOf = (group) => { const b = box(group), r = roomAt(rooms, (b.min.x + b.max.x) / 2, (b.min.z + b.max.z) / 2, { y: b.min.y + 0.1 }); return (r && r.id) || ""; };
  const put = drawn.map(({ id, ent, group, two, thing }) => ({ at: two && two.place ? id + "-second" : id, group, room: roomOf(group), place: ent, choice: "", value: "", drawn: true, ...(two ? { two } : {}), ...(thing ? { thing: true } : {}) }));
  if (!E.car_place) return put;   // nothing says whether the car of the house is at home: then it is not claimed to be
  return [...[["garage", k._carG], ["out", k._carU]].filter(([at, g]) => g && g.children.length && (at === "out" || (E.car_choice && E.car_garage_value))).map(([at, group]) => ({ at, group, room: roomOf(group), place: E.car_place, choice: E.car_choice || "", value: E.car_garage_value || "" })), ...put];
}

const NEAR = 0.15, LEAST = 0.0004;   // less of the picture than this is a bumper at the edge
const far = (a, b, i) => Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])), part = (v) => Math.min(1, Math.max(0, v));
/** Where the car is, 0 to 1 for each pixel. painted: the picture with the car in one strong colour. without: the same picture without it. */
export function bodyOf(painted, without) { const out = new Float32Array(painted.length / 4); for (let i = 0; i < out.length; i++) out[i] = part((far(painted, without, i * 4) - 24) / 40); return out; }
/** Only what lies where the car can be: area = [x0, y0, x1, y1] as shares of the picture. A string of lights that twinkled between two pictures is not the car. */
export function within(body, w, area) {
  const h = body.length / w; for (let i = 0; i < body.length; i++) { const x = (i % w) / w, y = Math.floor(i / w) / h; if (x < area[0] || x > area[2] || y < area[1] || y > area[3]) body[i] = 0; } return body;
}
export const shareOf = (body) => body.reduce((n, v) => n + (v > 0.5 ? 1 : 0), 0) / (body.length || 1);
/** Everything but the car and its shadow becomes transparent in having. w: the width of the picture. The shadow lies close to the car: what differs further away
 *  is something else, such as a lamp that had not quite gone out. */
export function cutPixels(having, without, body, w) {
  let x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1; for (let i = 0; i < body.length; i++) if (body[i] > 0.5) { const x = i % w, y = (i - x) / w; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const m = Math.max(2, NEAR * Math.max(x1 - x0, y1 - y0)), near = (x, y) => part(1.5 - Math.max(x0 - x, x - x1, y0 - y, y - y1, 0) / m);   // fades out, so that a long shadow has no edge
  for (let i = 0; i < having.length; i += 4) {
    const x = (i / 4) % w, k = near(x, (i / 4 - x) / w), a = Math.max(body[i / 4], k && k * part((far(having, without, i) - 5) / 14));
    having[i + 3] = Math.round(a * 255); if (!having[i + 3]) having[i] = having[i + 1] = having[i + 2] = 0;
  }
  return having;
}
const read = (c) => c.getContext("2d").getImageData(0, 0, c.width, c.height);
export function outline(painted, without, area) { const body = within(bodyOf(read(painted).data, read(without).data), painted.width, area); return shareOf(body) < LEAST ? null : body; }
export function cutOut(having, without, body) {
  const h = read(having), c = document.createElement("canvas"); cutPixels(h.data, read(without).data, body, having.width); c.width = having.width; c.height = having.height; c.getContext("2d").putImageData(h, 0, 0); return c;
}

export const carReads = (cars) => (cars || []).flatMap((c) => [c.place, c.choice, c.two && c.two.ent]).filter(Boolean);
/** Can what this entity says move a car in the pictures? Guests see a car with two places in the first, so then their switch does too. */
export function carAsks(cars, config) {
  const own = new Set(carReads(cars)), c = config || {}, guests = (cars || []).some((x) => x.two) && new Set([c.guest, c.childGuard_entity].flat()); return (e) => own.has(e) || (!!guests && (e.startsWith("input_boolean.") || guests.has(e)));
}
const SILENT = new Set(["unknown", "unavailable", "none", ""]);
export function carAt(h, cars, config) {
  if (!h) return null; const s = (e) => (h.states[e] || {}).state, all = cars || [];
  const own = all.find((c) => !c.drawn && s(c.place) === "home" && (c.at === "garage") === (!!c.choice && s(c.choice) === c.value));
  const there = (c) => { const v = String(s(c.place) ?? "").trim().toLowerCase(); return v === "home" || SILENT.has(v); };   // as in 3D (itemState in item-state.js): one that does not answer stands where it was put
  const stands = (c) => { if (!c.two) return there(c); const second = secondNow(h, c.two, config); return second === !!c.two.place && ((second && c.two.ent === c.place) || there(c)); };   // away can be its second place
  const l = all.filter((c) => (c.drawn ? stands(c) : c === own)); return l.length > 1 ? { at: l.map((c) => c.at).join(" "), cars: l } : l[0] || null;
}

/** In the dark it is drawn as it stands there, and once more as it looks with the lamps on when its room is lit.
 *  light: the mask of the lamps that are lit in a room. That picture has every lamp of the room on: without it a strip round the ceiling lit the roof of the car as the ceiling lamp does. */
export function carLayers(car, stem, L, has = () => true, light = () => "") {
  if (!car) return []; if (car.cars) return car.cars.flatMap((c) => carLayers(c, stem, L, has, light)); const f = (kind) => `${stem}-car-${car.at}-${kind}`, dark = L.mode ? L.mode === "evening" || L.mode === "night" : !!L.evening, out = [];
  if (!dark) return has(f("dag")) ? [["car " + car.at, f("dag"), "1", L.mode === "dusk" ? "filter:brightness(.8)" : ""]] : [];
  if (!has(f("kvall-av"))) return []; out.push(["car dark " + car.at, f("kvall-av"), "1", ""]);
  const r = L.evening && car.room && (L.room || []).find((x) => x.id === car.room && x.turnedOn);
  if (r && has(f("kvall-pa"))) out.push(["car lit " + car.at, f("kvall-pa"), (0.35 + 0.65 * Math.min(100, r.level || 100) / 100).toFixed(2), light(r)]);
  return out;
}
