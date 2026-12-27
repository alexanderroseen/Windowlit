/* What a sensor says about the aircraft near the home, and where they are in its sky. Nothing is drawn here (fn/aircraft.js does that) and nothing is fetched: Windowlit reads a list that Home Assistant already has.
   The list is known by what is in it and not by the name of the entity: places with an altitude in feet, a speed in knots and a course in degrees, as the integration Flightradar24 gives them under "flights".
   It does not say when a place was measured, so that is the moment the place changed here. */
import { loc, t } from "./lang.js";

export const MOST = 5, TRAIL_S = 60;
const EARTH = 6371008.8, FOOT = 0.3048, KNOT = 1852 / 3600, RAD = Math.PI / 180, KEPT = 400, FRESH_MS = 45e3, FADE_MS = 30e3, SLOW_MS = 60e3;
const num = (v) => (typeof v === "number" ? v : typeof v === "string" && v.trim() ? Number(v) : NaN), within = (v, a, b) => Number.isFinite(v) && v >= a && v <= b;
const word = (v) => (typeof v === "string" || typeof v === "number" ? String(v).trim() : ""), known = (v) => (/^(|n\/?a|none|null|unknown|unavailable|-+)$/i.test(word(v)) ? "" : word(v));
/** From 0 up to 360. */
export const turn = (deg) => ((deg % 360) + 360) % 360;
const half = (deg) => turn(deg + 180) - 180;   // from -180 up to 180: over the date line it is two degrees and not 358

// ---------- the list ----------
const placed = (f) => !!f && typeof f === "object" && within(num(f.latitude), -90, 90) && within(num(f.longitude), -180, 180) && "altitude" in f && ("heading" in f || "ground_speed" in f);
/** The list of aircraft in the attributes of an entity, or null. An empty "flights" counts: nothing flies there right now. */
export function listIn(s) {
  const a = s && s.attributes; if (!a) return null;
  if (Array.isArray(a.flights) && (!a.flights.length || a.flights.some(placed))) return a.flights;
  for (const k in a) if (k !== "flights" && Array.isArray(a[k]) && a[k].some(placed)) return a[k];
  return null;
}
/** The entities that have such a list, for listsOf(h).of(). */
export const SOURCES = { kinds: { sensor: true, switch: true }, state: (s) => !!listIn(s) };

const FIELDS = { callsign: "callsign", flight: "flight_number", airline: "airline", model: "aircraft_model", code: "aircraft_code", registration: "aircraft_registration" };
/** One aircraft of the list as it is counted with here (degrees, metres, m/s), { key, gone: true } for one on the ground, or null when it does not say where it is. */
export function readOne(f) {
  if (!f || typeof f !== "object") return null;
  const key = known(f.id) || known(f.aircraft_registration) || known(f.callsign) || known(f.flight_number), lat = num(f.latitude), lon = num(f.longitude), up = num(f.altitude), speed = num(f.ground_speed), course = num(f.heading);
  if (!key) return null;
  if (f.on_ground === true || num(f.on_ground) === 1 || up <= 0) return { key, gone: true };
  if (!within(lat, -90, 90) || !within(lon, -180, 180) || (lat === 0 && lon === 0) || !within(up, 0, 150e3)) return null;
  const o = { key, lat, lon, up: up * FOOT, speed: within(speed, 0, 2500) ? speed * KNOT : null, course: within(course, 0, 360) ? turn(course) : null };
  for (const [k, from] of Object.entries(FIELDS)) o[k] = known(f[from]);
  for (const [k, end] of [["from", "origin"], ["to", "destination"]]) o[k] = known(f[`airport_${end}_city`]) || known(f[`airport_${end}_name`]) || known(f[`airport_${end}_code_iata`]);
  return o;
}

// ---------- where it is ----------
/** The place of the home: that of the drawing first, as for the sun, else the one of Home Assistant. Null when nobody has said it. */
export function homeAt(h, data) {
  const g = data?.surroundings?.geo, c = h?.config || {}, own = Number.isFinite(g?.lat) && Number.isFinite(g?.lon), lat = own ? g.lat : num(c.latitude), lon = own ? g.lon : num(c.longitude), up = num(c.elevation);
  return !within(lat, -90, 90) || !within(lon, -180, 180) || (lat === 0 && lon === 0) ? null : { lat, lon, up: within(up, -500, 9000) ? up : 0 };
}
/** So many metres further along the course, on the round earth. */
export function moved(p, metres) {
  const d = metres / EARTH, a = p.course * RAD, la = p.lat * RAD, s = Math.sin(la) * Math.cos(d) + Math.cos(la) * Math.sin(d) * Math.cos(a), lat = Math.asin(Math.max(-1, Math.min(1, s)));
  return { lat: lat / RAD, lon: half(p.lon + Math.atan2(Math.sin(a) * Math.sin(d) * Math.cos(la), Math.cos(d) - Math.sin(la) * s) / RAD) };
}
/** Seen from the home: az, the bearing from north; elev, degrees above the horizon, less than 0 behind the curve of the earth; far, metres as the crow flies. */
export function seen(home, p, up = p.up) {
  const a = home.lat * RAD, b = p.lat * RAD, dl = half(p.lon - home.lon) * RAD, x = Math.sin((b - a) / 2) ** 2 + Math.cos(a) * Math.cos(b) * Math.sin(dl / 2) ** 2, c = 2 * Math.asin(Math.min(1, Math.sqrt(x)));
  const az = turn(Math.atan2(Math.sin(dl) * Math.cos(b), Math.cos(a) * Math.sin(b) - Math.sin(a) * Math.cos(b) * Math.cos(dl)) / RAD), r = EARTH + home.up, q = EARTH + up, rise = q * Math.cos(c) - r, out = q * Math.sin(c);
  return { az, elev: Math.atan2(rise, out) / RAD, far: Math.hypot(rise, out) };
}

// ---------- what is known now ----------
const ms = (v) => Date.parse(v || "") || 0;
/** Remembers the aircraft from one list to the next. */
export class Aircraft {
  constructor() { this.known = new Map(); this.lists = new Map(); this.skew = null; this.gap = 0; }
  /** states: those of the entities that have a list. True when something was new. */
  read(states, now = Date.now()) {
    const lists = new Map(states.map((s) => [s.entity_id, s])), best = new Map(); let news = false;
    for (const [id, s] of lists) {
      const old = this.lists.get(id); if (old === s) continue; news = true;
      const late = now - ms(s.last_updated); if (old && ms(s.last_updated)) this.skew = this.skew === null ? late : Math.min(this.skew, late);   // the clock here and that of Home Assistant can differ
      const at = ms(s.last_updated) ? now - Math.max(0, late - Math.min(this.skew ?? 0, late)) : now;
      for (const f of (listIn(s) || []).slice(0, KEPT)) { const o = readOne(f), was = o && best.get(o.key); if (o && (!was || at > was.at)) best.set(o.key, Object.assign(o, { at, source: id })); }
    }
    if (lists.size !== this.lists.size) news = true;
    this.lists = lists;
    for (const o of best.values()) {
      const was = this.known.get(o.key);
      if (o.gone) { if (!was || o.at >= was.at) this.known.delete(o.key); continue; }
      if (was && was.lat === o.lat && was.lon === o.lon) { this.known.set(o.key, Object.assign(o, { at: was.at, course: o.course ?? was.course })); continue; }   // the same place once more: it is as old as it was
      if (was && o.at < was.at) continue;   // an older list, such as that of the ones that have left
      if (was) { this.gap = Math.min(SLOW_MS, Math.max(o.at - was.at, this.gap * 0.8)); if (o.course === null) { const w = seen({ ...was, up: 0 }, o, 0); o.course = w.far > 50 ? w.az : was.course; } }
      this.known.set(o.key, o);
    }
    for (const [k, o] of this.known) if (this.strength(o, now) <= 0) this.known.delete(k);
    return news;
  }
  /** 1 while the place is fresh, then less and less, and 0 when it is too old. A home that asks seldom has longer time. */
  strength(o, now) { return Math.max(0, Math.min(1, 1 - (now - o.at - Math.max(FRESH_MS, 2.2 * this.gap)) / FADE_MS)); }
  /** The nearest ones that are up in the sky now, at most five: [{ o, az, elev, far, strength, trail }]. trail: where it was, the newest first. still: as the sensor last said it. */
  sky(home, now = Date.now(), { still = false, most = MOST, points = 12 } = {}) {
    if (!home) return [];
    const out = [];
    for (const o of this.known.values()) {
      const strength = this.strength(o, now); if (strength <= 0 || o.course === null) continue;   // without a course nobody knows which way it points
      const along = still || !o.speed ? 0 : (o.speed * Math.max(0, now - o.at)) / 1000, p = along ? moved(o, along) : o, v = seen(home, p, o.up); if (v.elev <= 0) continue;
      out.push({ o, strength, along, ...v });
    }
    out.sort((a, b) => a.far - b.far || (a.o.key < b.o.key ? -1 : 1)); out.length = Math.min(out.length, most);
    for (const x of out) x.trail = x.o.speed ? Array.from({ length: points }, (_, i) => seen(home, moved(x.o, x.along - (x.o.speed * TRAIL_S * (i + 1)) / points), x.o.up)).filter((v) => v.elev > 0) : [];
    return out;
  }
}

// ---------- in words ----------
const WAY = ["north", "northeast", "east", "southeast", "south", "southwest", "west", "northwest"];
const miles = (h) => h?.config?.unit_system?.length === "mi", whole = (h, v, step) => (Math.round(v / step) * step).toLocaleString(loc(h));
export const wayWord = (h, deg) => t(h, WAY[Math.round(turn(deg) / 45) % 8]);
/** In the units of the home. */
export const height = (h, m) => (miles(h) ? `${whole(h, m / FOOT, 100)} ft` : `${whole(h, m, 100)} m`);
export const speed = (h, v) => { const [by, unit] = miles(h) ? [3600 / 1609.344, "mph"] : [3.6, "km/h"]; return `${whole(h, v * by, 10)} ${unit}`; };
export const distance = (h, m) => (miles(h) ? `${whole(h, m / 1609.344, 1)} mi` : `${whole(h, m / 1000, 1)} km`);
export const title = (h, o) => o.airline || o.callsign || o.flight || t(h, "Aircraft");
/** "Paris to Oslo", "from Paris", "to Oslo" or "". */
export const route = (h, o) => (o.from && o.to ? t(h, "{a} to {b}", { a: o.from, b: o.to }) : o.from ? t(h, "from {a}", { a: o.from }) : o.to ? t(h, "to {a}", { a: o.to }) : "");
export const numbers = (h, o) => [height(h, o.up), o.speed === null ? "" : speed(h, o.speed)].filter(Boolean).join(" · ");
/** Everything in one sentence, for somebody who does not see the picture. */
export const sentence = (h, x) => [title(h, x.o), route(h, x.o), t(h, "altitude {v}", { v: height(h, x.o.up) }), x.o.speed === null ? "" : speed(h, x.o.speed), t(h, "{v} away to the {d}", { v: distance(h, x.far), d: wayWord(h, x.az) })].filter(Boolean).join(", ");
/** What the box says: [[word, value]], only what is known. */
export const facts = (h, x) => [["Route", route(h, x.o)], ["Flight", x.o.flight || (x.o.airline ? x.o.callsign : "")], ["Aircraft type", x.o.model || x.o.code], ["Registration", x.o.registration], ["Altitude", height(h, x.o.up)], ["Speed", x.o.speed === null ? "" : speed(h, x.o.speed)],
  ["Flies towards", wayWord(h, x.o.course)], ["Distance", t(h, "{v} away to the {d}", { v: distance(h, x.far), d: wayWord(h, x.az) })]].filter(([, v]) => v).map(([k, v]) => [t(h, k), v]);

// ---------- the example home ----------
/** The made-up aircraft of an example home (demo_homes), as the integration writes them. They fly past again and again. beside: metres from the home; reach: metres before and after it. */
export function madeUp(list, home, now = Date.now()) {
  return list.map(({ airline, callsign, from, to, model, altitude, speed: knots, course, beside, reach }, i) => {
    const lap = (2 * reach) / (knots * KNOT) * 1000, n = Math.floor(now / lap + i * 0.4), along = (now / lap + i * 0.4 - n) * 2 * reach - reach, abeam = moved({ ...home, course: turn(course + 90) }, beside), p = moved({ ...abeam, course }, along);
    return { id: `example-${i}-${n}`, callsign, flight_number: callsign.replace(" ", ""), airline, aircraft_model: model, aircraft_registration: null, latitude: p.lat, longitude: p.lon, altitude, ground_speed: knots, heading: course, on_ground: 0, airport_origin_city: from, airport_destination_city: to };
  });
}
