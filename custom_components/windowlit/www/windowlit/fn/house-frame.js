// Where the house is and how large it is, read from the loaded model. Nothing here may know a particular home.
// A home can state its own wishes in the "own" block of house.json: { startView, places, cameras, items }.
const number = (v) => typeof v === "number" && Number.isFinite(v);
const list = (v, n) => Array.isArray(v) && v.length === n && v.every(number);
const box = (b) => list(b, 4) && b[2] > b[0] && b[3] > b[1];
const join = (boxes) => boxes.reduce((a, b) => (a ? [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])] : [...b]), null);
const boxesOf = (l) => (Array.isArray(l) ? l : []).map((r) => r && r.box).filter(box);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const own = (d) => (d && d.own && typeof d.own === "object" ? d.own : {});

const EMPTY = [-5, -5, 5, 5];
const EYE = 1.2;                                        // height the camera looks at
const VIEW = { turn: -30, tilt: 30, distance: 44, side: 26 };   // from the front left; the distance suits a 26 m wide view
const OUTSIDE = { ...VIEW, tilt: 21 };                  // lower, so that the sky is above the house. Looking into the rooms needs the higher one
const AIR = { house: 6, apartment: 4 };                // metres around the home in the start view
const PAN = 40;

export function frame(d) {
  const plot = d && d.mark && d.mark.plot;
  return join(boxesOf(d && d.room)) || join(boxesOf(d && d.patios)) || (box(plot) ? [...plot] : [...EMPTY]);
}

export function middle(d) { const b = frame(d); return [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]; }

export function viewScale(d) {
  const b = frame(d), air = d && d.type === "apartment" ? AIR.apartment : AIR.house;
  return clamp((Math.max(b[2] - b[0], b[3] - b[1]) + air) / VIEW.side, 0.4, 2.5);
}

export function viewFrom(d, { turn, tilt, distance }) {
  const [x, z] = middle(d), r = distance * viewScale(d), a = (turn * Math.PI) / 180, e = (tilt * Math.PI) / 180;
  return { pos: [x + r * Math.sin(a) * Math.cos(e), EYE + r * Math.sin(e), z + r * Math.cos(a) * Math.cos(e)], goal: [x, EYE, z] };
}

/** outside: the house is shown from the outside, with its roof on. A flat has no outside. */
export function startView(d, outside = false) {
  const v = own(d).startView;
  return v && list(v.pos, 3) && list(v.goal, 3) ? { pos: [...v.pos], goal: [...v.goal] } : viewFrom(d, outside && d?.type !== "apartment" ? OUTSIDE : VIEW);
}

export function panLimit(d) {
  const plot = d && d.mark && d.mark.plot, b = join([frame(d), ...(box(plot) ? [plot] : [])]);
  return [b[0] - PAN, b[1] - PAN, b[2] + PAN, b[3] + PAN];
}

const spot = (r, distance) => ({ nameLabel: String(r.nameLabel || r.id || ""), x: (r.box[0] + r.box[2]) / 2, z: (r.box[1] + r.box[3]) / 2, distance: distance(Math.max(r.box[2] - r.box[0], r.box[3] - r.box[1])) });
export function places(d) {
  const mine = (Array.isArray(own(d).places) ? own(d).places : []).map((p) => p && { nameLabel: String(p.name ?? p.nameLabel ?? "").trim(), x: p.x, z: p.z, distance: number(p.distance) ? clamp(p.distance, 3, 100) : 18 })
    .filter((p) => p && p.nameLabel && number(p.x) && number(p.z));
  if (mine.length) return mine;
  const of = (l, distance) => (Array.isArray(l) ? l : []).filter((r) => r && box(r.box)).map((r) => spot(r, distance)).filter((p) => p.nameLabel);
  return [...of(d && d.patios, (m) => clamp(m + 8, 12, 24)), ...of(d && d.room, (m) => Math.max(4, m))];
}

// entity -> object in the model: doors and windows, clickable objects, then what the home itself says
export function itemOf(d) {
  const out = {};
  for (const [name, entity] of Object.entries((d && d.clickable) || {})) if (typeof entity === "string" && !out[entity]) out[entity] = name;
  for (const o of (d && d.openings) || []) { const name = [].concat((o && o.object) || [])[0]; if (o && o.ent && name && !out[o.ent]) out[o.ent] = name; }
  return Object.assign(out, ownItems(d));
}
export const ownItems = (d) => Object.fromEntries(Object.entries(own(d).items || {}).filter(([entity, name]) => /^[a-z_]+\.[a-z0-9_]+$/.test(entity) && typeof name === "string" && name));

// rooms the home keeps cooler on purpose: { group id: lowest normal temperature }. They count as indoors, but are only "cold" below their own limit.
const limits = (m) => Object.fromEntries(Object.entries(m && typeof m === "object" && !Array.isArray(m) ? m : {}).filter(([, t]) => number(t) && t >= 0 && t <= 30));
export const fileCoolRooms = (d) => limits(own(d).coolRooms);
// Those limits are saved for all houses in this Home Assistant together, but a room belongs to one house: { house id: { group id: limit } }.
export const houseId = () => { try { return localStorage.sg_hus_id || "-"; } catch { return "-"; } };
// What somebody has chosen under Limits in Is everything OK? replaces what the home says. null: nobody has chosen.
export function chooseCoolRooms(d, map) { if (d) Object.defineProperty(d, "_coolChosen", { value: map ? limits(map) : null, enumerable: false, configurable: true }); }
export const coolRooms = (d) => (d && d._coolChosen) || fileCoolRooms(d);
export const climateNot = (d, about) => { const cool = coolRooms(d); return new Set(((about && about.climate_not) || []).filter((id) => !(id in cool))); };

// the model object that belongs to a robot: vacuum dock, mower station
export function robotBase(d, domain) {
  const pairs = Object.entries((d && d.clickable) || {}).filter(([, e]) => typeof e === "string" && e.startsWith(domain + ".")).map(([n]) => n);
  for (const [e, n] of Object.entries(ownItems(d))) if (e.startsWith(domain + ".")) pairs.unshift(n);
  return pairs.find((n) => /_(station|dock|docka)$/.test(n)) || null;
}
