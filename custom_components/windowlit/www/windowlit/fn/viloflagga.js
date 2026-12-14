// SL-4: flaggdagar i skärmsläckaren – namnet efter datumet och en flaggstång på tomten (finns inte på riktigt).
// Källan: en entitet med `flaggdag` i namnet (eller vald i redigeraren); annars den svenska listan när huset ligger i Sverige.
// Platsen härleds ur modellen: inne på tomten, fri från hus, uppfart och träd, vid sidan av huset sett från vilans vinkel.
import { THREE, frigor } from "../oversikt.js";
import { delPa, delEnt } from "./delar.js";
import { lang } from "./sprak.js";

const HOJD = 6.5, FLAGGA = [2.1, 1.3], FRIHET = 1.6;   // meter
const NORDEN = { SE: ["#006aa7", "#fecc02"], NO: ["#ba0c2f", "#ffffff", "#00205b"], DK: ["#c8102e", "#ffffff"], FI: ["#ffffff", "#003580"], IS: ["#02529c", "#ffffff", "#dc1e35"] };
export const landAv = (h) => String((h && h.config && h.config.country) || (h && lang(h) === "sv" ? "SE" : "")).toUpperCase();

// påskdagen (anonym gregoriansk algoritm)
function pask(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), n = h + l - 7 * m + 114;
  return new Date(y, Math.floor(n / 31) - 1, (n % 31) + 1);
}
const FASTA = { "1-1": "Nyårsdagen", "1-28": "Konungens namnsdag", "3-12": "Kronprinsessans namnsdag", "4-30": "Konungens födelsedag", "5-1": "Första maj", "6-6": "Sveriges nationaldag",
  "7-14": "Kronprinsessans födelsedag", "8-8": "Drottningens namnsdag", "10-24": "FN-dagen", "11-6": "Gustav Adolfsdagen", "12-10": "Nobeldagen", "12-23": "Drottningens födelsedag", "12-25": "Juldagen" };
/** svenska allmänna flaggdagar (förordning 1982:270) – namnet eller null */
export function svensk(d) {
  const nyckel = `${d.getMonth() + 1}-${d.getDate()}`;
  if (FASTA[nyckel]) return FASTA[nyckel];
  const p = pask(d.getFullYear()), dagar = Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - p) / 864e5);
  if (dagar === 0) return "Påskdagen";
  if (dagar === 49) return "Pingstdagen";
  if (d.getMonth() === 5 && d.getDay() === 6 && d.getDate() >= 20 && d.getDate() <= 26) return "Midsommardagen";
  if (d.getFullYear() % 4 === 2 && d.getMonth() === 8 && d.getDay() === 0 && d.getDate() >= 8 && d.getDate() <= 14) return "Valdagen";
  return null;
}

/** dagens flaggdag, namnet eller null. Finns en entitet gäller den, även när den säger att det inte är flaggdag. */
export function flaggdag(nu, h, c) {
  const st = (h && h.states) || {};
  const id = delEnt(c, "flaggdag") || Object.keys(st).find((e) => e.startsWith("sensor.") && e.includes("flaggdag"));
  if (id) { const s = st[id]; return s && !/^(unknown|unavailable|none|ingen|nej|off|)$/i.test(s.state) ? s.state : null; }
  return landAv(h) === "SE" ? svensk(nu) : null;
}

// ---------- platsen ur modellen ----------
const boxar = (l) => (l || []).map((x) => x && x.box).filter(Boolean);
const nara = (b, x, z, m) => x > b[0] - m && x < b[2] + m && z > b[1] - m && z < b[3] + m;
/** P = tomtens konvexa kontur (moturs i x,z), a = vilans kameravinkel, trad = [THREE.Box3]; null om ingen fri yta finns */
export function plats(k, P, a, trad) {
  const d = k._data || {}, rum = boxar(d.rum), ute = boxar(d.uteplatser);
  if (!rum.length || !P || P.length < 3) return null;
  const x0 = Math.min(...rum.map((r) => r[0])), x1 = Math.max(...rum.map((r) => r[2])), z0 = Math.min(...rum.map((r) => r[1])), z1 = Math.max(...rum.map((r) => r[3]));
  const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, fx = Math.sin(a), fz = Math.cos(a), sx = fz, sz = -fx;   // fram = mot kameran, sida = åt höger i bilden
  const horn = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
  const bredd = Math.max(...horn.map(([x, z]) => Math.abs((x - mx) * sx + (z - mz) * sz))), djup = Math.max(...horn.map(([x, z]) => (x - mx) * fx + (z - mz) * fz));
  const inne = (x, z, m) => P.every((p, i) => { const q = P[(i + 1) % P.length], dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz) || 1; return ((x - p[0]) * -dz + (z - p[1]) * dx) / l >= m; });
  const uppfart = ((d.uteplatser || []).find((u) => /uppfart/i.test(u.id + " " + u.namn) && u.box) || {}).box;
  const bort = uppfart ? -Math.sign(((uppfart[0] + uppfart[2]) / 2 - mx) * sx + ((uppfart[1] + uppfart[3]) / 2 - mz) * sz) || -1 : -1;
  const xs = P.map((p) => p[0]), zs = P.map((p) => p[1]);
  let bast = null, poang = -Infinity;
  for (let x = Math.min(...xs); x <= Math.max(...xs); x += 0.5) for (let z = Math.min(...zs); z <= Math.max(...zs); z += 0.5) {
    if (!inne(x, z, 1) || rum.some((b) => nara(b, x, z, FRIHET)) || ute.some((b) => nara(b, x, z, 0.5))) continue;
    if ((trad || []).some((b) => b.max.y > 1.5 && b.max.x - b.min.x < 12 && b.max.z - b.min.z < 12 && nara([b.min.x, b.min.z, b.max.x, b.max.z], x, z, 0.6))) continue;
    const u = (x - mx) * sx + (z - mz) * sz, w = (x - mx) * fx + (z - mz) * fz;
    // framför husets framsida (nederst i bilden, fri från texten uppe), en bit ut åt sidan så att dörren inte skyms
    const p = -Math.abs(w - (djup + 1.5)) - 0.5 * Math.abs(Math.abs(u) - bredd * 0.7) + (Math.sign(u) === bort ? 2.5 : 0);
    if (p > poang) { poang = p; bast = [x, z]; }
  }
  return bast;
}

// ---------- stången ----------
function tyg(land) {
  const f = NORDEN[land], cv = document.createElement("canvas"); cv.width = 160; cv.height = 100;
  const x = cv.getContext("2d"), kors = (farg, b) => { x.fillStyle = farg; x.fillRect(50 - b / 2, 0, b, 100); x.fillRect(0, 50 - b / 2, 160, b); };
  x.fillStyle = f ? f[0] : "#c4161c"; x.fillRect(0, 0, 160, 100);   // övriga länder: en enfärgad vimpel
  if (f) { kors(f[1], f.length > 2 ? 28 : 20); if (f[2]) kors(f[2], 14); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
export function stang(k, [x, z], a, land) {
  const g0 = (k._data.mark && k._data.mark.niva) || 0, grp = new THREE.Group(); grp.name = "vilo_flagga";
  const mat = (c) => new THREE.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: 0.18 });
  const lagg = (geo, m, y) => { const o = new THREE.Mesh(geo, m); o.position.y = y; o.name = "vilo_flagga"; o.raycast = () => {}; grp.add(o); return o; };
  lagg(new THREE.CylinderGeometry(0.045, 0.09, HOJD, 10), mat(0xeef0f2), HOJD / 2);
  lagg(new THREE.SphereGeometry(0.12, 12, 8), mat(0xd9b24c), HOJD + 0.08);
  const [b, h] = FLAGGA, geo = new THREE.PlaneGeometry(b, h, 16, 1), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {   // stilla våg: fäst vid stången, mjuk bukt utåt
    const u = (p.getX(i) + b / 2) / b;
    p.setZ(i, Math.sin(u * Math.PI * 2) * 0.13 * u); p.setY(i, p.getY(i) - 0.12 * u * u);
  }
  geo.computeVertexNormals(); geo.translate(b / 2, 0, 0);
  const t = tyg(land);
  lagg(geo, new THREE.MeshLambertMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.22, side: THREE.DoubleSide }), HOJD - h / 2 - 0.12);
  grp.position.set(x, g0, z); grp.rotation.y = a;   // flaggan i bildens plan, ut åt höger
  return grp;
}

/** håller stången i takt med dagen och valet; anropas av tavlan (fn/vilotavla.js) var 5:e sekund */
export function flagga(tv, P, trad) {
  const k = tv.k, h = k._hassLive || k._hass, c = k._config || {};
  const pa = delPa(c, "flaggstang") && !!flaggdag(new Date(), h, c);
  if (pa && !tv.fl && P && tv.vy) {
    const p = plats(k, P, tv.vy.a, trad());
    if (p) { tv.fl = stang(k, p, tv.vy.a, landAv(h)); k._scen.add(tv.fl); }
  } else if (!pa && tv.fl) flaggaAv(tv);
}
export function flaggaAv(tv) {
  if (tv.fl) frigor(tv.fl);
  tv.fl = null;
}
