import { told } from "./home-units.js";


const R = Math.PI / 180, E = 23.4397 * R;
const days = (t) => t / 864e5 - 10957.5;

function ekv(l, b) {
  return { ra: Math.atan2(Math.sin(l) * Math.cos(E) - Math.tan(b) * Math.sin(E), Math.cos(l)),
    dec: Math.asin(Math.sin(b) * Math.cos(E) + Math.cos(b) * Math.sin(E) * Math.sin(l)) };
}
function sun(d) {
  const M = (357.5291 + 0.98560028 * d) * R;
  return ekv(M + (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 282.9372) * R, 0);
}
function moon(d) {
  const L = 218.316 + 13.176396 * d, M = (134.963 + 13.064993 * d) * R, F = (93.272 + 13.22935 * d) * R, D = (297.85 + 12.190749 * d) * R;
  const l = L + 6.289 * Math.sin(M) + 1.274 * Math.sin(2 * D - M) + 0.658 * Math.sin(2 * D);
  return { ...ekv(l * R, 5.128 * Math.sin(F) * R), km: 385001 - 20905 * Math.cos(M) };
}

export function theMoon(lat = 59.3, lon = 18, t = Date.now()) {
  const d = days(t), m = moon(d), s = sun(d), fi = lat * R;
  const H = (280.16 + 360.9856235 * d + lon) * R - m.ra;
  const h0 = Math.asin(Math.sin(fi) * Math.sin(m.dec) + Math.cos(fi) * Math.cos(m.dec) * Math.cos(H));
  const height = h0 / R - 0.95 * Math.cos(h0);
  const az = (Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(fi) - Math.tan(m.dec) * Math.cos(fi)) / R + 540) % 360;
  const pull = s.ra - m.ra;
  const phi = Math.acos(Math.sin(s.dec) * Math.sin(m.dec) + Math.cos(s.dec) * Math.cos(m.dec) * Math.cos(pull));
  const i = Math.atan2(149598e3 * Math.sin(phi), m.km - 149598e3 * Math.cos(phi));
  const chi = Math.atan2(Math.cos(s.dec) * Math.sin(pull), Math.sin(s.dec) * Math.cos(m.dec) - Math.cos(s.dec) * Math.sin(m.dec) * Math.cos(pull));
  const q = Math.atan2(Math.sin(H), Math.tan(fi) * Math.cos(m.dec) - Math.sin(m.dec) * Math.cos(H));
  return { height, az, share: (1 + Math.cos(i)) / 2, i, turn: chi - q, q };
}
export const place = (h) => [told(h?.config?.latitude) ?? 59.3, told(h?.config?.longitude) ?? 18];

const HAV = [[-0.25, 0.5, 0.3, 0.34], [0.22, 0.46, 0.2, 0.32], [0.4, 0.17, 0.23, 0.36], [0.72, 0.29, 0.11, 0.38], [0.63, -0.08, 0.19, 0.28], [0.44, -0.28, 0.12, 0.24],
  [-0.64, 0.14, 0.34, 0.26], [-0.45, -0.02, 0.25, 0.2], [-0.2, -0.34, 0.21, 0.24], [-0.53, -0.43, 0.13, 0.3], [0.04, 0.23, 0.12, 0.22], [-0.02, 0.79, 0.16, 0.18]];

const CRATER = [[-0.1, -0.69, 0.05, 0.75], [-0.31, 0.16, 0.045, 0.3], [-0.58, 0.13, 0.028, 0.2], [-0.67, 0.4, 0.022, 0.08], [0.55, -0.44, 0.02, 0.1]];
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  return (hash(i, j) * (1 - a) + hash(i + 1, j) * a) * (1 - b) + (hash(i, j + 1) * (1 - a) + hash(i + 1, j + 1) * a) * b;
}
const fbm = (x, y) => 0.55 * noise(x, y) + 0.3 * noise(x * 2.3, y * 2.3) + 0.15 * noise(x * 5.1, y * 5.1);

function albedo(x, y) {
  let a = 0.8 + 0.3 * (fbm(x * 6 + 3, y * 6 + 7) - 0.5) + 0.16 * (noise(x * 34, y * 34) - 0.5);
  const edge = 0.28 * (fbm(x * 7 + 11, y * 7 + 2) - 0.5);
  let h = 0;
  for (const [hx, hy, r, m] of HAV) { const d = Math.hypot(x - hx, y - hy) + edge; if (d < r) h = Math.max(h, m * Math.min(1, (r - d) / (r * 0.45))); }
  a -= h;
  for (const [kx, ky, r, l] of CRATER) {
    const dx = x - kx, dy = y - ky, d = Math.hypot(dx, dy);
    if (d < r) a += 0.13 * (d > r * 0.55 ? 1 : 0.7) * Math.min(1, (r - d) / (r * 0.3));
    else if (d < l) a += 0.16 * Math.pow(Math.max(0, noise(Math.atan2(dy, dx) * 9, kx * 40) - 0.45) * 2, 2) * (1 - d / l);
  }
  return a;
}

let cache = null;

export function moonImage(m, px = 256) {
  const keyName = `${px}|${Math.round(m.i * 60)}|${Math.round(m.turn * 25)}|${Math.round(m.q * 25)}`;
  if (cache && cache.keyName === keyName) return cache.c;
  const c = document.createElement("canvas"); c.width = c.height = px;
  const x = c.getContext("2d"), image = x.createImageData(px, px), D = image.data, r = px / 2 - 1;
  const si = Math.sin(m.i), sx = -Math.sin(m.turn) * si, sy = Math.cos(m.turn) * si, sz = Math.cos(m.i);
  const cq = Math.cos(m.q), sq = Math.sin(m.q), soil = 1 - m.share;
  for (let py = 0; py < px; py++) for (let qx = 0; qx < px; qx++) {
    const u = (qx + 0.5 - px / 2) / r, v = (px / 2 - py - 0.5) / r, d = Math.hypot(u, v);
    const blanket = Math.min(1, Math.max(0, (1 - d) * r + 0.5)); if (!blanket) continue;
    const z = Math.sqrt(Math.max(0, 1 - u * u - v * v));
    const a = albedo(u * cq - v * sq, u * sq + v * cq) * (0.86 + 0.14 * z);
    const mu = u * sx + v * sy + z * sz + 0.05 * (noise(u * 22, v * 22) - 0.5);
    const light = mu > 0 ? Math.pow(Math.min(1, 2 * mu / (mu + z + 0.02)), 0.75) * Math.min(1, mu * 9) : 0;
    const n = (py * px + qx) * 4, shadow = (1 - light) * (0.35 + 0.65 * soil);
    D[n] = Math.min(255, a * (268 * light + 40 * shadow));
    D[n + 1] = Math.min(255, a * (262 * light + 50 * shadow));
    D[n + 2] = Math.min(255, a * (250 * light + 74 * shadow));
    D[n + 3] = 255 * blanket * Math.min(1, light * 3 + 0.3 + 0.45 * soil);
  }
  x.putImageData(image, 0, 0);
  cache = { keyName, c };
  return c;
}

let sunC = null;

export function sunImage(height = 20, px = 384) {
  const h = Math.round(Math.max(-1, Math.min(18, height)) * 2) / 2;
  if (sunC && sunC.h === h && sunC.c.width === px) return sunC.c;
  const c = document.createElement("canvas"); c.width = c.height = px;
  const x = c.getContext("2d"), m = px / 2, t = Math.max(0, h / 18), R0 = px * 0.11;
  const f = (low, high) => low.map((v, i) => Math.round(v + (high[i] - v) * t)).join();
  const sheen = f([255, 132, 52], [255, 226, 168]), edge = f([255, 108, 36], [255, 204, 104]), middle = f([255, 226, 168], [255, 255, 248]);
  const slab = (r, stop) => {
    const g = x.createRadialGradient(m, m, 0, m, m, r);
    for (const [p, colour, a] of stop) g.addColorStop(p, `rgba(${colour},${a})`);
    x.fillStyle = g; x.beginPath(); x.arc(m, m, r, 0, 2 * Math.PI); x.fill();
  };
  x.globalCompositeOperation = "lighter";
  slab(m, [[0, sheen, 0.5], [0.22, sheen, 0.26], [0.5, edge, 0.08], [1, edge, 0]]);
  for (let i = 0; i < 72; i++) {
    const v = i / 72 * 2 * Math.PI + (hash(i, 1) - 0.5) * 0.08, l = R0 * (1.7 + 2.4 * Math.pow(hash(i, 2), 3)), b = 0.006 + 0.016 * hash(i, 3);
    const g = x.createRadialGradient(m, m, R0, m, m, l);
    g.addColorStop(0, `rgba(${middle},${0.11 + 0.1 * hash(i, 4)})`); g.addColorStop(1, `rgba(${sheen},0)`);
    x.fillStyle = g; x.beginPath(); x.moveTo(m, m); x.arc(m, m, l, v - b, v + b); x.fill();
  }
  slab(R0 * 2.1, [[0, middle, 0.9], [0.48, sheen, 0.55], [1, sheen, 0]]);
  x.globalCompositeOperation = "source-over";
  x.save(); x.translate(m, m); x.scale(1, 0.86 + 0.14 * Math.min(1, Math.max(0, h) / 8)); x.translate(-m, -m);
  slab(R0 * 1.08, [[0, "255,255,255", 1], [0.55, middle, 1], [0.86, edge, 1], [0.93, edge, 0.85], [1, edge, 0]]);
  x.restore();
  sunC = { h, c };
  return c;
}

export function connect(k) { if (k._astro) return; k._astro = light; if (k._apply && k._data) k._apply(); }

/** A saved picture has a moon of its own, a full one from where one looks and a bit to the side: the real one stands behind the house some hours,
    and then every wall in the picture is black. pos and goal: the camera of the house. */
export function pictureMoon({ pos, goal }) {
  const a = Math.atan2(pos[0] - goal[0], pos[2] - goal[2]) + 0.45, e = 18 * R;
  return { x: Math.sin(a) * Math.cos(e), y: Math.sin(e), z: Math.cos(a) * Math.cos(e) };
}
export function light(k, day) {
  const M = k._moon; if (!M || !k._sunDirection) return;
  const m = theMoon(...place(k._hassLive || k._hass)), night = 1 - day, cloud = Math.max(0, Math.min(1, k._cloud || 0));
  const above = Math.max(0, Math.min(1, (m.height + 1) / 5)), fixed = k._pictureMoon;

  const strength = fixed ? fixed.strength || 0.7 : above * Math.pow(m.share, 1.3) * (0.35 + 0.65 * Math.sqrt(Math.max(0, Math.sin(Math.max(0, m.height) * R)))) * (1 - 0.75 * cloud);
  const low = fixed ? 1 : Math.max(0, Math.min(1, m.height / 14));
  M.color.setRGB(1, 0.66, 0.4).lerp({ r: 0.46, g: 0.57, b: 1 }, low);
  const aimDir = k._sunDirection(Math.max(m.height, 12), m.az); if (fixed) aimDir.set(fixed.x, fixed.y, fixed.z);
  M.position.copy(aimDir).multiplyScalar(60);
  const tot = (0.46 + 0.85 * strength) * night * Math.PI + 0.03 * Math.PI;
  M.intensity = tot;

  const S = k._sun;
  if (S && S.intensity < 0.02 && strength > 0.04) {
    S.position.copy(S.target.position).addScaledVector(aimDir, 90);
    S.color.copy(M.color);
    S.intensity = tot * 0.7; M.intensity = tot * 0.3;
    if (k._displayMode > 0.5) S.intensity *= 0.3;
  }
}
