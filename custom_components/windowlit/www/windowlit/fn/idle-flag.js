

import { THREE, direction, release } from "../overview.js";
import { partOn } from "./part-on.js";
import { landOf, today, flagDay } from "./flag-days.js";
import { FLAGS } from "./flag-drawings.js";
import { groundUnder } from "./ground-height.js";
import { drivewayMiddle, occupied } from "./yard-surfaces.js";
import { cardWeather } from "./weather-state.js";
import { DEAD, hidden } from "./entity-names.js";
import { told, windMs } from "./home-units.js";
import { minutesIn } from "./night-hours.js";
import { zoneOf } from "./lang.js";
export { landOf, flagDay };

const HEIGHT = 6.5, CLOTH = 2.73, FREEDOM = 1.6;   // metres, and square metres: every flag has as much cloth, whatever its shape

// ---------- the wind ----------
const POINTS = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];
/** Where the wind comes from, in degrees, or null. Home Assistant gives a number, and some integrations the letters of a compass. */
export function bearing(v) { const n = told(v), i = n === null ? POINTS.indexOf(String(v ?? "").trim().toUpperCase()) : -1; return n !== null ? ((n % 360) + 360) % 360 : i < 0 ? null : i * 22.5; }
const SPEED = /^(m\/s|km\/h|mph|mi\/h|kn|kt|ft\/s)$/i, NOT_NOW = /gust|boe|stoss|stoot|stod|rafale|raffica|max|min_|avg|average|mean|medel|forecast|prognos|daily|byar?(_|$)/i;   // the wind now, not its gusts, its mean or the one of tomorrow
/** The wind at the home: { ms, from }, from in degrees or null, or null when nobody knows. A weather station that stands in the drawing goes first, then one that also knows the direction, then the weather. */
export function windNow(k, h) {
  const S = (h && h.states) || {}, R = h?.entities || {}, answers = (s) => !!s && !DEAD.has(s.state) && told(s.state) !== null, is = (e, c) => S[e].attributes?.device_class === c;
  const all = Object.keys(S).filter((e) => e.startsWith("sensor.") && answers(S[e]) && !hidden(h, e)), dirs = all.filter((e) => is(e, "wind_direction")), device = (e) => R[e]?.device_id || null;
  const speeds = all.filter((e) => is(e, "wind_speed") && SPEED.test(String(S[e].attributes.unit_of_measurement || "").trim())), beside = (e) => dirs.find((d) => device(d) && device(d) === device(e));
  const drawn = Object.values({ ...k._data?.planItems, ...k._fmStorage }).filter((x) => x && x.type === "weatherStation" && x.entity).map((x) => x.entity);
  const own = speeds.find((e) => drawn.includes(e) || drawn.some((d) => device(d) && device(d) === device(e) && !NOT_NOW.test(e))) || speeds.find((e) => beside(e) && !NOT_NOW.test(e)) || speeds.find((e) => !NOT_NOW.test(e));
  const id = cardWeather(k, h), w = id && S[id] && !DEAD.has(S[id].state) ? S[id].attributes || {} : {}, there = bearing(w.wind_bearing);
  if (own) { const d = beside(own) || (dirs.length === 1 ? dirs[0] : null); return { ms: Math.max(0, windMs(h, { wind_speed_unit: S[own].attributes.unit_of_measurement }, S[own].state)), from: d ? bearing(S[d].state) : there }; }
  const ms = told(w.wind_speed) === null ? NaN : windMs(h, w); return Number.isFinite(ms) ? { ms: Math.max(0, ms), from: there } : null;
}

// ---------- up and down ----------
const DAY = 864e5;
/** Up at sunrise and down at sunset. Where the sun does not rise or set today the clock decides: 10 to 15 in the polar night, 8 to 21 under the midnight sun. Without a sun in Home Assistant the flag is up. */
export function raised(h, now = new Date()) {
  const s = h?.states?.["sun.sun"], up = s?.state === "above_horizon"; if (!up && s?.state !== "below_horizon") return true;
  const next = Date.parse(s.attributes?.[up ? "next_setting" : "next_rising"]); if (!(next - now.getTime() > DAY)) return up;
  const hour = minutesIn(now, zoneOf(h)) / 60; return up ? hour >= 8 && hour < 21 : hour >= 10 && hour < 15;
}

// ---------- the cloth ----------
const FULL_MS = 9, LIMP = 80 * Math.PI / 180;
/** How far the flag stands out: 0 hangs along the pole, 1 is straight out, from a fresh breeze. */
export const standing = (ms) => { const t = Math.min(1, Math.max(0, (ms - 0.3) / (FULL_MS - 0.3))); return 1 - (1 - t) * (1 - t); };
const flutter = (ms) => Math.min(1.2, 0.08 + ms * 0.1);   // waves a second
/** Moves the corners of the cloth from how they lie flat (rest: x from the pole, y) to how they hang in this wind. phase: how many waves have passed. */
export function drape(rest, out, b, ms, phase) {
  const s = standing(ms), a = (1 - s) * LIMP, c = Math.cos(a), d = Math.sin(a), deep = 0.13 * s + 0.2 * (1 - s), waves = 1 + 0.5 * (1 - s);
  for (let i = 0; i < rest.length; i += 3) {
    const u = rest[i] / b, w = Math.sin((u * waves - phase) * Math.PI * 2) * deep * u;
    out[i] = rest[i] * c + w * d * 0.4; out[i + 1] = rest[i + 1] - rest[i] * d - 0.12 * u * u * s; out[i + 2] = w;
  }
}

const boxes = (l) => (l || []).map((x) => x && x.box).filter(Boolean);
const near = (b, x, z, m) => x > b[0] - m && x < b[2] + m && z > b[1] - m && z < b[3] + m;

export function place(k, P, a, tree) {
  const d = k._data || {}, room = boxes(d.room), outdoor = boxes(d.patios);
  if (!room.length || !P || P.length < 3) return null;
  const x0 = Math.min(...room.map((r) => r[0])), x1 = Math.max(...room.map((r) => r[2])), z0 = Math.min(...room.map((r) => r[1])), z1 = Math.max(...room.map((r) => r[3]));
  const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, fx = Math.sin(a), fz = Math.cos(a), sx = fz, sz = -fx;
  const corner = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
  const width = Math.max(...corner.map(([x, z]) => Math.abs((x - mx) * sx + (z - mz) * sz))), depth = Math.max(...corner.map(([x, z]) => (x - mx) * fx + (z - mz) * fz));
  const indoor = (x, z, m) => P.every((p, i) => { const q = P[(i + 1) % P.length], dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz) || 1; return ((x - p[0]) * -dz + (z - p[1]) * dx) / l >= m; });
  const driveway = drivewayMiddle(k), taken = occupied(k);
  const away = driveway ? -Math.sign((driveway.x - mx) * sx + (driveway.z - mz) * sz) || -1 : -1;
  const xs = P.map((p) => p[0]), zs = P.map((p) => p[1]);
  let bestOf = null, score = -Infinity;
  for (let x = Math.min(...xs); x <= Math.max(...xs); x += 0.5) for (let z = Math.min(...zs); z <= Math.max(...zs); z += 0.5) {
    if (!indoor(x, z, 1) || room.some((b) => near(b, x, z, FREEDOM)) || outdoor.some((b) => near(b, x, z, 0.5)) || taken(x, z, 0.5)) continue;
    if ((tree || []).some((b) => b.max.y > 1.5 && b.max.x - b.min.x < 12 && b.max.z - b.min.z < 12 && near([b.min.x, b.min.z, b.max.x, b.max.z], x, z, 0.6))) continue;
    const u = (x - mx) * sx + (z - mz) * sz, w = (x - mx) * fx + (z - mz) * fz;

    const p = -Math.abs(w - (depth + 1.5)) - 0.5 * Math.abs(Math.abs(u) - width * 0.7) + (Math.sign(u) === away ? 2.5 : 0);
    if (p > score) { score = p; bestOf = [x, z]; }
  }
  return bestOf;
}

function fabric({ ratio, shapes }) {
  const cv = document.createElement("canvas"), n = 200, x = cv.getContext("2d"); cv.width = Math.round(n * ratio); cv.height = n;
  for (const [colour, corners] of shapes) { x.fillStyle = colour; x.beginPath(); corners.forEach(([a, b], i) => (i ? x.lineTo(a * n, b * n) : x.moveTo(a * n, b * n))); x.closePath(); x.fill(); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
/** The pole with the flag of a country. Without a drawing of that flag the pole is bare. half: at half-mast, a third of the pole is above the flag. */
export function close(k, [x, z], a, land, half = false) {
  const g0 = groundUnder(k._data, x, z), grp = new THREE.Group(); grp.name = "vilo_flagga";
  const mat = (c) => new THREE.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: 0.18 });
  const add = (geo, m, y) => { const o = new THREE.Mesh(geo, m); o.position.y = y; o.name = "vilo_flagga"; o.raycast = () => {}; grp.add(o); return o; };
  add(new THREE.CylinderGeometry(0.045, 0.09, HEIGHT, 10), mat(0xeef0f2), HEIGHT / 2);
  add(new THREE.SphereGeometry(0.12, 12, 8), mat(0xd9b24c), HEIGHT + 0.08);
  const drawing = FLAGS[land]; grp.position.set(x, g0, z); grp.rotation.y = a;
  if (!drawing) return grp;
  const h = Math.sqrt(CLOTH / drawing.ratio), b = h * drawing.ratio, geo = new THREE.PlaneGeometry(b, h, 16, 1), p = geo.attributes.position, flat = p.array.slice();
  for (let i = 0; i < flat.length; i += 3) flat[i] += b / 2;
  for (let i = 0; i < p.count; i++) {
    const u = (p.getX(i) + b / 2) / b;
    p.setZ(i, Math.sin(u * Math.PI * 2) * 0.13 * u); p.setY(i, p.getY(i) - 0.12 * u * u);
  }
  geo.computeVertexNormals(); geo.translate(b / 2, 0, 0);
  const t = fabric(drawing);
  const cloth = add(geo, new THREE.MeshLambertMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.22, side: THREE.DoubleSide }), (half ? (HEIGHT * 2) / 3 : HEIGHT - 0.12) - h / 2);
  grp.userData.wind = blow(k, grp, cloth, a, b, flat);
  return grp;
}
/** The flag in the wind. Gives back wind(w): { ms, from }, or null when nobody knows, and then the flag has its fixed shape and angle.
    It moves along with the pictures that the screensaver draws anyway and never asks for one of its own: it stands still when the camera does, and with reduced motion. */
function blow(k, grp, cloth, a, b, flat) {
  const p = cloth.geometry.attributes.position, fixed = p.array.slice(), still = () => !!k._withoutMotion?.(); let goal = null, now = null, last = 0, phase = 0.2;
  const paint = () => { if (now) drape(flat, p.array, b, now.ms, phase); else p.array.set(fixed); grp.rotation.y = now ? now.a : a; p.needsUpdate = true; cloth.geometry.computeVertexNormals(); };
  cloth.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 2 * b);   // wherever it blows
  cloth.onBeforeRender = () => {
    if (!now || still()) return; const t = performance.now(), dt = last ? (t - last) / 1000 : 0; if (last && dt < 0.03) return; last = t;
    const f = 1 - Math.exp(-dt / 1.5), turn = Math.atan2(Math.sin(goal.a - now.a), Math.cos(goal.a - now.a));
    now.ms += (goal.ms - now.ms) * f; now.a += turn * f; phase = (phase + Math.min(dt, 0.2) * flutter(now.ms)) % 2; paint();
  };
  return (w) => {
    if (!w) { if (now) { now = goal = null; paint(); } return; }
    const [x, z] = w.from === null ? [] : direction(k, (w.from + 180) % 360); goal = { ms: w.ms, a: w.from === null ? a : Math.atan2(-z, x) };
    if (!now || still()) { now = { ...goal }; paint(); }
  };
}

export function flag(tv, P, tree) {
  const k = tv.k, h = k._hassLive || k._hass, c = k._config || {}, day = partOn(c, "flaggstang") ? today(new Date(), h, c) : null;
  const up = day && day.flag && FLAGS[day.land] && raised(h) ? day.land + (day.half ? "-half" : "") : "";
  if (tv.fl && tv.flUp !== up) flagOf(tv);   // another day, sunset, or noon on a day that starts at half-mast
  if (up && !tv.fl && P && tv.view) {
    const p = k._flagAt || place(k, P, tv.view.a, tree());
    if (p) { tv.fl = close(k, p, tv.view.a, day.land, day.half); tv.flUp = up; k._scen.add(tv.fl); }
  }
  tv.fl?.userData.wind?.(windNow(k, h));
}
export function flagOf(tv) {
  if (tv.fl) release(tv.fl);
  tv.fl = null;
}
