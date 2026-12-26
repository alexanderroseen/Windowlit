

import { THREE, release } from "../overview.js";
import { partOn } from "./part-on.js";
import { landOf, today, flagDay } from "./flag-days.js";
import { FLAGS } from "./flag-drawings.js";
import { groundUnder } from "./ground-height.js";
import { drivewayMiddle, occupied } from "./yard-surfaces.js";
export { landOf, flagDay };

const HEIGHT = 6.5, CLOTH = 2.73, FREEDOM = 1.6;   // metres, and square metres: every flag has as much cloth, whatever its shape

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
  const h = Math.sqrt(CLOTH / drawing.ratio), b = h * drawing.ratio, geo = new THREE.PlaneGeometry(b, h, 16, 1), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = (p.getX(i) + b / 2) / b;
    p.setZ(i, Math.sin(u * Math.PI * 2) * 0.13 * u); p.setY(i, p.getY(i) - 0.12 * u * u);
  }
  geo.computeVertexNormals(); geo.translate(b / 2, 0, 0);
  const t = fabric(drawing);
  add(geo, new THREE.MeshLambertMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.22, side: THREE.DoubleSide }), (half ? (HEIGHT * 2) / 3 : HEIGHT - 0.12) - h / 2);
  return grp;
}

export function flag(tv, P, tree) {
  const k = tv.k, h = k._hassLive || k._hass, c = k._config || {}, day = partOn(c, "flaggstang") ? today(new Date(), h, c) : null;
  const up = day && day.flag && FLAGS[day.land] ? day.land + (day.half ? "-half" : "") : "";
  if (tv.fl && tv.flUp !== up) flagOf(tv);   // another day, or noon on a day that starts at half-mast
  if (up && !tv.fl && P && tv.view) {
    const p = k._flagAt || place(k, P, tv.view.a, tree());
    if (p) { tv.fl = close(k, p, tv.view.a, day.land, day.half); tv.flUp = up; k._scen.add(tv.fl); }
  }
}
export function flagOf(tv) {
  if (tv.fl) release(tv.fl);
  tv.fl = null;
}
