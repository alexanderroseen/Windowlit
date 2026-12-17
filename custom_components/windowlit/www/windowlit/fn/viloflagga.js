// SL-4: flaggdagar i skärmsläckaren – namnet efter datumet och en flaggstång på tomten (finns inte på riktigt).
// Källan: en entitet med `flaggdag` i namnet (eller vald i redigeraren); annars den svenska listan när huset ligger i Sverige.
// Platsen härleds ur modellen: inne på tomten, fri från hus, uppfart och träd, vid sidan av huset sett från vilans vinkel.
import { THREE, release } from "../oversikt.js";
import { partOn, partEnt } from "./delar.js";
import { lang } from "./sprak.js";

const HEIGHT = 6.5, FLAG = [2.1, 1.3], FREEDOM = 1.6;   // meter
const NORDIC = { SE: ["#006aa7", "#fecc02"], NO: ["#ba0c2f", "#ffffff", "#00205b"], DK: ["#c8102e", "#ffffff"], FI: ["#ffffff", "#003580"], IS: ["#02529c", "#ffffff", "#dc1e35"] };
export const landOf = (h) => String((h && h.config && h.config.country) || (h && lang(h) === "sv" ? "SE" : "")).toUpperCase();

// påskdagen (anonym gregoriansk algoritm)
function easter(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), n = h + l - 7 * m + 114;
  return new Date(y, Math.floor(n / 31) - 1, (n % 31) + 1);
}
const FIXED_ONES = { "1-1": "Nyårsdagen", "1-28": "Konungens namnsdag", "3-12": "Kronprinsessans namnsdag", "4-30": "Konungens födelsedag", "5-1": "Första maj", "6-6": "Sveriges nationaldag",
  "7-14": "Kronprinsessans födelsedag", "8-8": "Drottningens namnsdag", "10-24": "FN-dagen", "11-6": "Gustav Adolfsdagen", "12-10": "Nobeldagen", "12-23": "Drottningens födelsedag", "12-25": "Juldagen" };
/** svenska allmänna flaggdagar (förordning 1982:270) – namnet eller null */
export function swedish(d) {
  const keyName = `${d.getMonth() + 1}-${d.getDate()}`;
  if (FIXED_ONES[keyName]) return FIXED_ONES[keyName];
  const p = easter(d.getFullYear()), days = Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - p) / 864e5);
  if (days === 0) return "Påskdagen";
  if (days === 49) return "Pingstdagen";
  if (d.getMonth() === 5 && d.getDay() === 6 && d.getDate() >= 20 && d.getDate() <= 26) return "Midsommardagen";
  if (d.getFullYear() % 4 === 2 && d.getMonth() === 8 && d.getDay() === 0 && d.getDate() >= 8 && d.getDate() <= 14) return "Valdagen";
  return null;
}

/** dagens flaggdag, namnet eller null. Finns en entitet gäller den, även när den säger att det inte är flaggdag. */
export function flagDay(now, h, c) {
  const st = (h && h.states) || {};
  const id = partEnt(c, "flaggdag") || Object.keys(st).find((e) => e.startsWith("sensor.") && e.includes("flaggdag"));
  if (id) { const s = st[id]; return s && !/^(unknown|unavailable|none|ingen|nej|off|)$/i.test(s.state) ? s.state : null; }
  return landOf(h) === "SE" ? swedish(now) : null;
}

// ---------- platsen ur modellen ----------
const boxes = (l) => (l || []).map((x) => x && x.box).filter(Boolean);
const near = (b, x, z, m) => x > b[0] - m && x < b[2] + m && z > b[1] - m && z < b[3] + m;
/** P = tomtens konvexa kontur (moturs i x,z), a = vilans kameravinkel, trad = [THREE.Box3]; null om ingen fri yta finns */
export function place(k, P, a, tree) {
  const d = k._data || {}, room = boxes(d.room), outdoor = boxes(d.patios);
  if (!room.length || !P || P.length < 3) return null;
  const x0 = Math.min(...room.map((r) => r[0])), x1 = Math.max(...room.map((r) => r[2])), z0 = Math.min(...room.map((r) => r[1])), z1 = Math.max(...room.map((r) => r[3]));
  const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, fx = Math.sin(a), fz = Math.cos(a), sx = fz, sz = -fx;   // fram = mot kameran, sida = åt höger i bilden
  const corner = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
  const width = Math.max(...corner.map(([x, z]) => Math.abs((x - mx) * sx + (z - mz) * sz))), depth = Math.max(...corner.map(([x, z]) => (x - mx) * fx + (z - mz) * fz));
  const indoor = (x, z, m) => P.every((p, i) => { const q = P[(i + 1) % P.length], dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz) || 1; return ((x - p[0]) * -dz + (z - p[1]) * dx) / l >= m; });
  const driveway = ((d.patios || []).find((u) => /uppfart/i.test(u.id + " " + u.nameLabel) && u.box) || {}).box;
  const away = driveway ? -Math.sign(((driveway[0] + driveway[2]) / 2 - mx) * sx + ((driveway[1] + driveway[3]) / 2 - mz) * sz) || -1 : -1;
  const xs = P.map((p) => p[0]), zs = P.map((p) => p[1]);
  let bestOf = null, score = -Infinity;
  for (let x = Math.min(...xs); x <= Math.max(...xs); x += 0.5) for (let z = Math.min(...zs); z <= Math.max(...zs); z += 0.5) {
    if (!indoor(x, z, 1) || room.some((b) => near(b, x, z, FREEDOM)) || outdoor.some((b) => near(b, x, z, 0.5))) continue;
    if ((tree || []).some((b) => b.max.y > 1.5 && b.max.x - b.min.x < 12 && b.max.z - b.min.z < 12 && near([b.min.x, b.min.z, b.max.x, b.max.z], x, z, 0.6))) continue;
    const u = (x - mx) * sx + (z - mz) * sz, w = (x - mx) * fx + (z - mz) * fz;
    // framför husets framsida (nederst i bilden, fri från texten uppe), en bit ut åt sidan så att dörren inte skyms
    const p = -Math.abs(w - (depth + 1.5)) - 0.5 * Math.abs(Math.abs(u) - width * 0.7) + (Math.sign(u) === away ? 2.5 : 0);
    if (p > score) { score = p; bestOf = [x, z]; }
  }
  return bestOf;
}

// ---------- stången ----------
function fabric(land) {
  const f = NORDIC[land], cv = document.createElement("canvas"); cv.width = 160; cv.height = 100;
  const x = cv.getContext("2d"), cross = (colour, b) => { x.fillStyle = colour; x.fillRect(50 - b / 2, 0, b, 100); x.fillRect(0, 50 - b / 2, 160, b); };
  x.fillStyle = f ? f[0] : "#c4161c"; x.fillRect(0, 0, 160, 100);   // övriga länder: en enfärgad vimpel
  if (f) { cross(f[1], f.length > 2 ? 28 : 20); if (f[2]) cross(f[2], 14); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
export function close(k, [x, z], a, land) {
  const g0 = (k._data.mark && k._data.mark.level) || 0, grp = new THREE.Group(); grp.name = "vilo_flagga";
  const mat = (c) => new THREE.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: 0.18 });
  const add = (geo, m, y) => { const o = new THREE.Mesh(geo, m); o.position.y = y; o.name = "vilo_flagga"; o.raycast = () => {}; grp.add(o); return o; };
  add(new THREE.CylinderGeometry(0.045, 0.09, HEIGHT, 10), mat(0xeef0f2), HEIGHT / 2);
  add(new THREE.SphereGeometry(0.12, 12, 8), mat(0xd9b24c), HEIGHT + 0.08);
  const [b, h] = FLAG, geo = new THREE.PlaneGeometry(b, h, 16, 1), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {   // stilla våg: fäst vid stången, mjuk bukt utåt
    const u = (p.getX(i) + b / 2) / b;
    p.setZ(i, Math.sin(u * Math.PI * 2) * 0.13 * u); p.setY(i, p.getY(i) - 0.12 * u * u);
  }
  geo.computeVertexNormals(); geo.translate(b / 2, 0, 0);
  const t = fabric(land);
  add(geo, new THREE.MeshLambertMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.22, side: THREE.DoubleSide }), HEIGHT - h / 2 - 0.12);
  grp.position.set(x, g0, z); grp.rotation.y = a;   // flaggan i bildens plan, ut åt höger
  return grp;
}

/** håller stången i takt med dagen och valet; anropas av tavlan (fn/vilotavla.js) var 5:e sekund */
export function flag(tv, P, tree) {
  const k = tv.k, h = k._hassLive || k._hass, c = k._config || {};
  const turnedOn = partOn(c, "flaggstang") && !!flagDay(new Date(), h, c);
  if (turnedOn && !tv.fl && P && tv.view) {
    const p = place(k, P, tv.view.a, tree());
    if (p) { tv.fl = close(k, p, tv.view.a, landOf(h)); k._scen.add(tv.fl); }
  } else if (!turnedOn && tv.fl) flagOf(tv);
}
export function flagOf(tv) {
  if (tv.fl) release(tv.fl);
  tv.fl = null;
}
