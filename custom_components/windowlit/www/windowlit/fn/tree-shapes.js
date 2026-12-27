import { fetchPlantWords, isAbroad, plantWords, setHome } from "./name-words.js";

export function random(fro) {
  let s = (Number(fro) * 2654435761) >>> 0 || 1;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

// A ball of triangles names each corner five or six times: the corners are counted once and shared. The catalogue comes with balls of its own
// (garden-plants.js), so they are kept by where they come from: otherwise its trees would change when the card had drawn one first.
const balls = new WeakMap();
function ball(T, detail) {
  const mine = balls.get(T.IcosahedronGeometry) || new Map(); balls.set(T.IcosahedronGeometry, mine);
  let b = mine.get(detail); if (b) return b;
  const geo = new T.IcosahedronGeometry(1, detail), P = geo.attributes.position, v = new T.Vector3(), seen = new Map(), dir = [], of = new Uint16Array(P.count);
  for (let i = 0; i < P.count; i++) {
    v.fromBufferAttribute(P, i); const key = v.x + "," + v.y + "," + v.z; let n = seen.get(key);
    if (n === undefined) { v.normalize(); seen.set(key, n = dir.length); dir.push([v.x, v.y, v.z]); }
    of[i] = n;
  }
  geo.dispose(); mine.set(detail, b = { dir, of }); return b;
}

// How far out a clump reaches in a direction, and whether a point is inside one: deep is how far in its flat faces dip at the most.
const reach = ({ ofs, noise }, x, y, z) => 1 + noise * (Math.sin(x * 5.1 + ofs[0]) * Math.sin(y * 4.3 + ofs[1]) * Math.sin(z * 5.7 + ofs[2]) * 1.6 + 0.35 * Math.sin(x * 11 + z * 9 + ofs[0]));
function inside(s, px, py, pz) {
  const dx = px - s.x, dz = pz - s.z, y = (py - s.y) / s.ry; if (y > 1.7 || y < -1.7) return false;
  const x = (dx * s.cos - dz * s.sin) / s.rx, z = (dx * s.sin + dz * s.cos) / s.rz, l = Math.sqrt(x * x + y * y + z * z);
  return l < 0.4 || (l < 1.7 && l < s.deep * reach(s, x / l, y / l, z / l));
}
const FINE = { detail: 1, size: 1.045, deep: 0.86 }, COARSE = { detail: 0, size: 1.2, deep: 0.8 }, CROWN_MAX = 3000;

class Hop {
  constructor(THREE) { this.T = THREE; this.p = []; this.n = []; this.c = []; }
  add(geo, matrix, colour) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    g.applyMatrix4(matrix);
    if (!g.attributes.normal) g.computeVertexNormals();
    const P = g.attributes.position, N = g.attributes.normal;
    const Q = P.array, M = N.array;   // plain arrays: made here above, never interleaved
    for (let i = 0; i < Q.length; i += 3) {
      const x = Q[i], y = Q[i + 1], z = Q[i + 2];
      this.p.push(x, y, z); this.n.push(M[i], M[i + 1], M[i + 2]);
      const f = colour(x, y, z, M[i + 1]); this.c.push(f[0], f[1], f[2]);
    }
    if (g !== geo) g.dispose(); geo.dispose();
  }
  rad(x0, y0, z0, x1, y1, z1, r0, r1, sides, colour) {
    const T = this.T, d = new T.Vector3(x1 - x0, y1 - y0, z1 - z0), l = d.length();
    if (l < 1e-4) return;
    const geo = new T.CylinderGeometry(r1, r0, l, sides, 1, true);
    const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize());
    const m = new T.Matrix4().compose(new T.Vector3((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), q, new T.Vector3(1, 1, 1));
    this.add(geo, m, colour);
  }

  clump(x, y, z, rx, ry, rz, rnd, colour, detail = 1, noise = 0.28) {
    const s = { x, y, z, rx, ry, rz, noise, colour, detail, size: 1, ofs: [rnd() * 10, rnd() * 10, rnd() * 10], turn: rnd() * 6.28 };
    if (this.held) this.held.push(s); else this.draw(s);
  }
  draw(s, seen) {
    const T = this.T, { dir, of } = ball(T, s.detail), faces = seen || Array.from({ length: of.length / 3 }, (_, f) => f), pos = new Float32Array(faces.length * 9);
    const at = dir.map(([x, y, z]) => { const b = s.size * reach(s, x, y, z); return [x * b, y * b, z * b]; });
    faces.forEach((f, i) => { for (let k = 0; k < 3; k++) pos.set(at[of[f * 3 + k]], i * 9 + k * 3); });
    const geo = new T.BufferGeometry(); geo.setAttribute("position", new T.BufferAttribute(pos, 3)); geo.computeVertexNormals();
    const m = new T.Matrix4().compose(new T.Vector3(s.x, s.y, s.z), new T.Quaternion().setFromEuler(new T.Euler(0, s.turn, 0)), new T.Vector3(s.rx, s.ry, s.rz));
    this.add(geo, m, s.colour);
  }
  /** The faces of a held clump that can be seen: one with its corners and its middle inside other clumps never is. */
  seen(s, near) {
    const { dir, of } = ball(this.T, s.detail), covered = (x, y, z) => near.some((o) => inside(o, x, y, z)), out = [];
    const at = dir.map(([x, y, z]) => { const b = s.size * reach(s, x, y, z), X = x * b * s.rx, Z = z * b * s.rz; return [s.x + X * s.cos + Z * s.sin, s.y + y * b * s.ry, s.z - X * s.sin + Z * s.cos]; }), hid = at.map((p) => covered(...p));
    for (let f = 0; f < of.length; f += 3) {
      const [a, b, c] = [of[f], of[f + 1], of[f + 2]], [p, q, r] = [at[a], at[b], at[c]];
      if (!(hid[a] && hid[b] && hid[c] && covered((p[0] + q[0] + r[0]) / 3, (p[1] + q[1] + r[1]) / 3, (p[2] + q[2] + r[2]) / 3))) out.push(f / 3);
    }
    return out;
  }
  /** Draws the held clumps as one crown of at most CROWN_MAX faces: without those that are hidden inside it, and with the smallest clumps coarser when it is
   *  still too heavy. Fewer flat faces between the same corners make a ball smaller, so it is drawn a little larger to fill the same space. */
  crown(simple) {
    const all = this.held, small = [...all].sort((a, b) => b.rx - a.rx), look = (s, how) => Object.assign(s, how, { cos: Math.cos(s.turn), sin: Math.sin(s.turn) }); this.held = null;
    for (const s of all) look(s, simple ? COARSE : FINE);
    const near = new Map(all.map((s) => [s, all.filter((o) => o !== s && Math.hypot(o.x - s.x, o.y - s.y, o.z - s.z) < 1.7 * (s.rx + o.rx))]));
    for (;;) {
      const faces = all.map((s) => this.seen(s, near.get(s)));
      let over = faces.reduce((n, l) => n + l.length, 0) - CROWN_MAX;
      if (over <= 0 || simple || !small.length) return all.forEach((s, i) => { if (faces[i].length) this.draw(s, faces[i]); });
      while (over > 0 && small.length) { const s = small.pop(); over -= faces[all.indexOf(s)].length * 0.7; look(s, COARSE); }
    }
  }
  /** What has been drawn becomes 2r wide both ways and stands straight over the trunk, and more goes with it, such as the snow on the branches. */
  widen(r, h, ...more) {
    const [x, z] = [0, 2].map((k) => { let lo = Infinity, hi = -Infinity; for (let i = k; i < this.p.length; i += 3) { lo = Math.min(lo, this.p[i]); hi = Math.max(hi, this.p[i]); } return { q: 2 * r / (hi - lo), c: (lo + hi) / 2 }; });
    for (const { p, n } of [this, ...more]) for (let i = 0; i < p.length; i += 3) {
      const up = Math.min(1, p[i + 1] / h); p[i] = (p[i] - x.c * up) * x.q; p[i + 2] = (p[i + 2] - z.c * up) * z.q;
      const a = n[i] / x.q, b = n[i + 1], c = n[i + 2] / z.q, l = Math.hypot(a, b, c) || 1; n[i] = a / l; n[i + 1] = b / l; n[i + 2] = c / l;
    }
  }
  geo() {
    if (!this.p.length) return null;
    const T = this.T, g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(this.p, 3));
    g.setAttribute("normal", new T.Float32BufferAttribute(this.n, 3));
    g.setAttribute("color", new T.Float32BufferAttribute(this.c, 3));
    g.computeBoundingSphere(); g.computeBoundingBox();
    return g;
  }
}

/** Puts a crown that has been planned where it belongs: 2r across both ways, over its trunk, and with its top at h. The clumps are moved and made round of the size g times what they were,
 *  so that they do not go flat, and what comes back says where every other point of the tree goes, and how much thinner its trunk and branches are. Below low the trunk keeps its height. */
function fit(T, clumps, h, r, low = 0, g = 1) {
  const { dir } = ball(T, 1), list = clumps.map((s) => {
    const cos = Math.cos(s.turn), sin = Math.sin(s.turn), o = [0, 0, 0, 0, 0];   // how far the clump reaches to the left, right, back, front and up
    for (const [x, y, z] of dir) { const b = reach(s, x, y, z), X = x * b * s.rx, Z = z * b * s.rz, u = X * cos + Z * sin, w = Z * cos - X * sin; o[0] = Math.min(o[0], u); o[1] = Math.max(o[1], u); o[2] = Math.min(o[2], w); o[3] = Math.max(o[3], w); o[4] = Math.max(o[4], y * b * s.ry); }
    return { s, o };
  });
  const most = Math.max(...list.map(({ o }) => Math.max(-o[0], o[1], -o[2], o[3]))), high = Math.max(...list.map(({ o }) => o[4])), f = Math.min(g, 0.6 * r / most, 0.6 * (h - low) / high);   // a narrow crown has small clumps
  let v = 2; for (const { s, o } of list) if (s.y > low) v = Math.min(v, (h - o[4] * f - low) / (s.y - low));
  const up = (y) => (y > low ? low + (y - low) * v : y), axis = (key, j) => {
    let q = r / Math.max(r, ...list.map(({ s }) => Math.abs(s[key]))), c = 0; const far = Math.max(1e-6, ...list.map(({ s }) => Math.abs(s[key])));
    for (let i = 0; i < 40; i++) {
      let lo = Infinity, hi = -Infinity; for (const { s, o } of list) { const m = s[key] * q - c * up(s.y) / h; lo = Math.min(lo, m + o[j] * f); hi = Math.max(hi, m + o[j + 1] * f); }
      q = Math.max(0, q + (r - (hi - lo) / 2) / far); c += (hi + lo) / 2;
    }
    return (a, y) => a * q - c * up(y) / h;
  };
  const x = axis("x", 0), z = axis("z", 2); for (const { s } of list) Object.assign(s, { x: x(s.x, s.y), z: z(s.z, s.y), y: up(s.y), rx: s.rx * f, ry: s.ry * f, rz: s.rz * f });
  return { f, thin: Math.min(1, Math.max(0.4, (x(1, 0) + z(1, 0)) / 2)) ** 1.3, to: (a, b, c) => [x(a, b), up(b), z(c, b)] };
}

const hex = (h) => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255];
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const BARK = { pine_downward: hex(0x5d5048), pine_up: hex(0xb4683f), spruce: hex(0x4f4238), birch: hex(0xe8e4dc), birch_patch: hex(0x2b2724), lov: hex(0x6a5a4c), young: hex(0x7a6250) };

function lovLight(cx, cy, cz, R, H, y0, rnd) {
  const v = 0.86 + rnd() * 0.24;
  return (x, y, z, fresh) => {
    const out = Math.min(1, Math.hypot(x - cx, z - cz) / Math.max(0.3, R));
    const up = Math.max(0, Math.min(1, (y - y0) / Math.max(0.5, H)));
    const l = v * (0.5 + 0.28 * out + 0.26 * up + 0.12 * Math.max(0, fresh));
    return [l, l, l];
  };
}

function branching(H, x, y, z, dir, len, rad, level, maxLevel, rnd, opt, tips, twigs) {
  const ex = x + dir[0] * len, ey = y + dir[1] * len, ez = z + dir[2] * len;
  if (level <= opt.barkLevel) H.trunk.rad(x, y, z, ex, ey, ez, rad, rad * 0.68, level === 0 ? 8 : 5, opt.bark);
  else if (twigs) twigs.push(x, y, z, ex, ey, ez);
  if (level >= maxLevel - 1 && level > 0) tips.push([ex, ey, ez, len]);
  if (level >= maxLevel) return;
  const n = level === 0 ? opt.main : 2 + (rnd() < opt.tatt ? 1 : 0);
  const base = rnd() * 6.28;
  for (let i = 0; i < n; i++) {
    const a = base + (i / n) * 6.28 + (rnd() - 0.5) * 0.7;
    const wave = (level === 0 ? opt.angle0 : opt.angle) * (0.75 + rnd() * 0.5);

    const sx = Math.cos(a), sz = Math.sin(a);
    let d = [dir[0] * Math.cos(wave) + sx * Math.sin(wave), dir[1] * Math.cos(wave) + opt.lift * (level + 1) * 0.15, dir[2] * Math.cos(wave) + sz * Math.sin(wave)];
    const l = Math.hypot(d[0], d[1], d[2]); d = [d[0] / l, d[1] / l, d[2] / l];
    const f = level === 0 ? 0.35 + rnd() * 0.35 : 1;
    const sx0 = level === 0 ? x + dir[0] * len * (opt.branchStart + f * (1 - opt.branchStart) * 0.6) : ex;
    const sy0 = level === 0 ? y + dir[1] * len * (opt.branchStart + f * (1 - opt.branchStart) * 0.6) : ey;
    const sz0 = level === 0 ? z + dir[2] * len * (opt.branchStart + f * (1 - opt.branchStart) * 0.6) : ez;
    branching(H, sx0, sy0, sz0, d, len * (level === 0 ? opt.branch0 : opt.quota) * (0.8 + rnd() * 0.4), rad * 0.55, level + 1, maxLevel, rnd, opt, tips, twigs);
  }
  if (level === 0) {
    const d = [dir[0] + (rnd() - 0.5) * 0.15, 1, dir[2] + (rnd() - 0.5) * 0.15], l = Math.hypot(...d);
    branching(H, ex, ey, ez, [d[0] / l, d[1] / l, d[2] / l], len * opt.peak, rad * 0.6, 1, maxLevel, rnd, opt, tips, twigs);
  }
}

const CLUMP = 0.6;   // how large the clumps are, against what they are planned as, when the crown is drawn in to its width
/** The parts of a tree. detail 0 is the forest's: fewer branches and no twigs, another outline. simple is for a garden tree on Low: the same branches
 *  and the same outline, with the coarsest clumps in the crown of a broad-leaved tree. The crown is 2r wide, near and far away: what is counted with is what is seen.
 *  The catalogue gets its trees as they are planned and gives them their measure itself (outdoorPlant). */
export function treeGeo(THREE, type, h, r, seed, detail = 1, simple = false) {
  const rnd = random(seed + 17), H = { trunk: new Hop(THREE), lov: new Hop(THREE), snow: new Hop(THREE) };
  const I = new THREE.Matrix4(), own = ball(THREE, 2).of.length > 60;   // the catalogue's balls have 20 faces
  let twig = null; const wood = [], lines = { rad: (...line) => wood.push(line) }, build = (to, thin = 1) => wood.forEach(([a, b, c, d, e, f, r0, r1, ...rest]) => H.trunk.rad(...(to ? [...to(a, b, c), ...to(d, e, f)] : [a, b, c, d, e, f]), r0 * thin, r1 * thin, ...rest));
  if (type === "spruce") {

    H.trunk.rad(0, 0, 0, 0, h * 0.97, 0, 0.012 * h + 0.06, 0.02, 7, () => BARK.spruce);
    const tiers = Math.max(8, Math.round(h / (detail ? 0.55 : 0.8))), bot = 0.35 + rnd() * 0.25;
    for (let t = 0; t < tiers; t++) {
      const f = t / tiers, y = bot + (h * 0.94 - bot) * f;
      const R = r * Math.pow(1 - f, 0.95) * (0.88 + rnd() * 0.22) + 0.12;
      const k = detail ? 11 + (rnd() * 4 | 0) : 8, droop = R * (0.42 + 0.15 * rnd()), base = rnd() * 6.28;
      const pos = [], idx = [];
      pos.push(0, y + R * 0.18, 0);
      for (let i = 0; i < k * 2; i++) {
        const a = base + (i / (k * 2)) * 6.28, lang = i % 2 === 0, rr = R * (lang ? 1 : 0.62) * (0.85 + rnd() * 0.3);
        pos.push(Math.cos(a) * rr, y - (lang ? droop : droop * 0.55) * (0.8 + rnd() * 0.4), Math.sin(a) * rr);
      }
      for (let i = 0; i < k * 2; i++) idx.push(0, 1 + ((i + 1) % (k * 2)), 1 + i);
      const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
      const v = 0.82 + rnd() * 0.2;
      H.lov.add(g.clone(), I, (x, yy, z, fresh) => { const out = Math.min(1, Math.hypot(x, z) / R); const l = v * (0.42 + 0.42 * out + 0.2 * f); return [l, l, l]; });

      const sm = new THREE.Matrix4().makeTranslation(0, 0.05, 0).multiply(new THREE.Matrix4().makeScale(0.9, 1, 0.9));
      H.snow.add(g, sm, (x, yy, z) => { const l = 0.9 + 0.1 * Math.min(1, Math.hypot(x, z) / R); return [l, l, l]; });
    }
    H.trunk.rad(0, h * 0.9, 0, 0, h, 0, 0.05, 0.005, 5, () => BARK.spruce);
    if (own) H.lov.widen(r, h, H.snow);
  } else if (type === "pine") {

    const tilt = [(rnd() - 0.5) * 0.06 * h, (rnd() - 0.5) * 0.06 * h], mid = 0.55 + rnd() * 0.1;
    const bark = (x, y) => mix(BARK.pine_downward, BARK.pine_up, Math.max(0, Math.min(1, (y / h - 0.3) / 0.3)));
    const rs = 0.011 * h + 0.07;
    H.lov.held = []; H.snow.held = [];
    lines.rad(0, 0, 0, tilt[0] * 0.4, h * mid, tilt[1] * 0.4, rs, rs * 0.75, detail ? 8 : 6, bark);
    lines.rad(tilt[0] * 0.4, h * mid, tilt[1] * 0.4, tilt[0], h * 0.96, tilt[1], rs * 0.75, rs * 0.3, detail ? 7 : 5, bark);
    const k0 = h * (0.58 + rnd() * 0.08), n = detail ? 13 + (rnd() * 4 | 0) : 8;
    for (let i = 0; i < n; i++) {
      const f = i / (n - 1), y = k0 + (h * 0.97 - k0) * f, a = rnd() * 6.28;
      const tx = tilt[0] * (y / h), tz = tilt[1] * (y / h);
      const out = r * (0.95 - 0.55 * f) * (0.6 + rnd() * 0.5), ex = tx + Math.cos(a) * out, ez = tz + Math.sin(a) * out, ey = y + 0.25 + rnd() * 0.5;
      if (out > 0.4) lines.rad(tx, y, tz, ex * 0.85, ey - 0.1, ez * 0.85, rs * 0.32, rs * 0.12, 4, bark);
      const kr = r * (0.3 + 0.16 * rnd()) * (1 - 0.3 * f);
      H.lov.clump(ex, ey, ez, kr, kr * (0.32 + rnd() * 0.1), kr * (0.85 + rnd() * 0.3), rnd, lovLight(0, 0, 0, r, h - k0, k0, rnd), 1, 0.4);
      H.snow.clump(ex, ey + kr * 0.1, ez, kr * 0.9, kr * 0.24, kr * 0.85, random(seed + i), () => [0.95, 0.95, 0.95], 1, 0.32);
    }
    H.lov.clump(tilt[0], h * 0.97, tilt[1], r * 0.32, r * 0.22, r * 0.32, rnd, lovLight(0, 0, 0, r, h - k0, k0, rnd), 1, 0.3);
    const { held } = H.lov, snow = H.snow.held; H.lov.held = H.snow.held = null;
    const { f, to } = own ? fit(THREE, held, h, r) : {}; build(to);
    for (const s of held) H.lov.draw(s);
    for (const s of snow) { if (to) { const [x, y, z] = to(s.x, s.y, s.z); Object.assign(s, { x, y, z, rx: s.rx * f, ry: s.ry * f, rz: s.rz * f }); } H.snow.draw(s); }
  } else if (type === "thuja") {

    H.lov.clump(0, h * 0.36, 0, r, h * 0.4, r, rnd, (x, y, z, fresh) => { const l = 0.62 + 0.3 * (y / h) + 0.08 * fresh; return [l, l, l]; }, detail ? 2 : 1, 0.12);
    H.lov.clump(0, h * 0.72, 0, r * 0.72, h * 0.28, r * 0.72, rnd, (x, y, z, fresh) => { const l = 0.66 + 0.3 * (y / h) + 0.08 * fresh; return [l, l, l]; }, detail ? 2 : 1, 0.12);
    if (own) H.lov.widen(r, h);
  } else {

    const opt = {
      birch: { main: 4, angle0: 0.5, angle: 0.55, lift: -0.35, quota: 0.72, branch0: 0.85, peak: 0.6, branchStart: 0.55, tatt: 0.5, trunk: 0.42, bark: (x, y, z) => ((Math.sin(y * 9.1 + x * 40) * Math.sin(y * 3.7 + z * 30)) > 0.55 ? BARK.birch_patch : BARK.birch) },
      rowan: { main: 4, angle0: 0.6, angle: 0.6, lift: 0.25, quota: 0.7, branch0: 0.95, peak: 0.55, branchStart: 0.6, tatt: 0.6, trunk: 0.35, bark: () => BARK.lov },
      maple: { main: 5, angle0: 0.8, angle: 0.65, lift: 0.2, quota: 0.74, branch0: 1.1, peak: 0.5, branchStart: 0.55, tatt: 0.7, trunk: 0.32, bark: () => BARK.lov },
      young: { main: 3, angle0: 0.55, angle: 0.6, lift: 0.3, quota: 0.7, branch0: 0.9, peak: 0.55, branchStart: 0.65, tatt: 0.4, trunk: 0.5, bark: () => BARK.young },
    }[type] || null;
    const o = opt || { main: 4, angle0: 0.65, angle: 0.6, lift: 0.2, quota: 0.72, branch0: 1, peak: 0.55, branchStart: 0.25, tatt: 0.6, trunk: 0.35, bark: () => BARK.lov };
    o.barkLevel = detail ? 2 : 1;
    const maxN = detail ? 3 : 2, tips = [], kv = detail ? [] : null;
    const trunkH = h * o.trunk, rad = 0.018 * h + (type === "young" ? 0.015 : 0.06);

    const len0 = trunkH, scale = (h - trunkH) / 1.9;
    o.quota = o.quota * Math.min(1.25, Math.max(0.7, r / Math.max(0.5, scale)));
    branching({ trunk: lines }, 0, 0, 0, [(rnd() - 0.5) * 0.05, 1, (rnd() - 0.5) * 0.05], len0, rad, 0, maxN, rnd, Object.assign({}, o, { branch0: o.branch0 * scale / len0 }), tips, kv);

    const kr = Math.max(0.25, r * (detail ? 0.34 : 0.5)), cy = trunkH + (h - trunkH) * 0.55; let to = null, thin = 1;
    if (own) H.lov.held = [];   // the catalogue reads the clumps one by one, whole, and puts leaves around them
    for (const [x, y, z] of tips) {
      const s = kr * (0.75 + rnd() * 0.5);
      H.lov.clump(x, y + (type === "birch" ? -s * 0.2 : 0), z, s, s * (type === "birch" ? 1.15 : 0.82), s, rnd, lovLight(0, cy, 0, r, h - trunkH, trunkH, rnd), detail ? 2 : 1, 0.3);
    }
    if (own) {
      const { held } = H.lov; ({ to, thin } = fit(THREE, held, h, r, trunkH * o.branchStart, CLUMP));
      if (detail) H.lov.crown(simple); else { H.lov.held = null; for (const s of held) H.lov.draw(s); }
    }
    build(to, thin);
    if (kv && kv.length) {
      for (const [x, y, z, l] of tips) for (let i = 0; i < 4; i++) {
        const a = rnd() * 6.28, u = l * 0.6;
        kv.push(x, y, z, x + Math.cos(a) * u, y + (rnd() * 0.8 - (type === "birch" ? 0.6 : 0.1)) * u, z + Math.sin(a) * u);
      }
      if (to) for (let i = 0; i < kv.length; i += 3) [kv[i], kv[i + 1], kv[i + 2]] = to(kv[i], kv[i + 1], kv[i + 2]);
      twig = new THREE.BufferGeometry(); twig.setAttribute("position", new THREE.Float32BufferAttribute(kv, 3));
    }
  }
  return { trunk: H.trunk.geo(), lov: H.lov.geo(), snow: H.snow.geo(), twig };
}

/* Swedish and English names, the other languages and Latin are in plant-words.js. A species that treeGeo does not draw is one of garden-plants.js, and trees.js takes it from there. A tree that nobody
 * draws is the one that is most like it, as in the catalogue's own search words: a larch is a conifer, a willow a broad-leaved tree.
 * sv = the whole Swedish word, also "eken", "ekar" and "ekträdet", but not the island Ekön nor "Gran's". */
const sv = (words) => `\\b(?:${words})(?:en|ar|arna|träd[a-zåäö]*)?(?![\\wåäö'’])`;
const NAMES = Object.entries({
  birch: "björk|\\bbirch", rowan: "rönn|\\browan|\\bmountain[ -]ash\\b|\\boxel|\\bwhitebeam", maple: "lönn|\\bmaple|\\bacer\\b|\\bsycamore|\\bplatan|\\bplane tree", thuja: "\\bth?uja|\\barborvitae|cypress",
  spruce: "(?:^|[^e])gran(?:en|ar|arna)?(?![\\wåäö'’])|\\bspruce|\\bfirs?\\b|\\b(?:christmas|xmas) trees?\\b|\\bhemlock|lärk(?!spor)|\\blarch|\\bced[ae]r\\b",   // not "idegran", that is a yew
  pine: "\\bpines?\\b|\\btall(?:en|ar|arna)\\b|(?:berg|svart|cembra|contorta|strand|silver|dvärg|mar)tall(?:en|ar|arna)?\\b|\\btall(?= (?:vid|på|bakom|framför|intill|bredvid|nära|mot) )",
  oak: sv("(?:skogs|berg|röd|sommar|vinter|sten|kärr|pelar|kork)?ek") + "|\\boaks?\\b", beech: sv("(?:blod|skogs|häng|pelar|aven)?bok") + "|\\bbeech(?:es)?\\b|\\bhornbeam", ash: sv("ask") + "|\\bash(?:es)?\\b", elm: sv("(?:skogs|berg|lund|vres|häng)?alm") + "|\\belms?\\b",
  linden: sv("(?:skogs|park|bohus|silver|gat)?lind") + "|\\blindens?\\b|\\blimes?\\b", birdCherry: sv("(?:blod)?hägg") + "|\\bbird[ -]cherr", cherryTree: "körs?bär(?!splom)|fågelbär|klarbär|bigarr|morell|\\bcherr(?:y|ies)\\b",
  appleTree: "äpple|äppel(?!ros|myn)|\\bapples?\\b|fruktträd|\\bfruit trees?\\b|kvitten|\\bquince", pearTree: "päron|\\bpears?\\b", plumTree: "plommon|\\bplums?\\b|krikon|mirabell|persik|\\bpeach|aprikos|\\bapricot|nektarin|\\bnectarine", crabApple: "apel(?!sin|l)|\\bcrab ?apple",
  juniper: "^\\s*en\\s*$|\\benen\\b|\\benbusk|\\benträd|\\bjuniper", yew: "idegran|\\byews?\\b",
  deciduous: sv("(?:klibb|grå)al|asp|sälg|(?:tår|häng|knäcke?|vit|korg|klot|gull)?pil") + "|^\\s*al\\s*$|\\baspen|\\bwillow|\\bsallow|poppel|\\bpoplar|\\balder\\b|kastanj|chestnut|valnöt|\\bwalnut|magnolia|lövträd|\\bbroad-?lea(?:f|ved)|\\bdeciduous",
}).map(([species, words]) => [species, new RegExp(words)]);
/* Words that say less than a species does: "tall" is a pine in Swedish and a size in English, and any tree can be young. */
const LOOSE = [["pine", /\btall\b(?! (?:\w+ )?(?:trees?|hedge|bush|shrub)\b)/], ["young", /ungt|apelsin|\byoung\b|\bsapling/]];
/** What a tree is drawn as: the species somebody has chosen, then the type in the drawing, then the name, then the height. The species that comes first in the name decides: "Rönnen vid eken" is a rowan. */
export function speciesOf(t) {
  if (t.species) return t.species;
  if (t.type === "spruce" || t.type === "pine") return t.type;
  const n = (t.nameLabel || "").toLowerCase(), p = plantWords()?.plantIn(t.nameLabel || ""), other = p && !p.group && known(p.name.toLowerCase());
  return ((p?.strong || (p?.sure && isAbroad())) && other) || known(n) || LOOSE.find(([, words]) => words.test(n))?.[0] || other || ((t.height || 9) <= 3.2 ? "young" : "rowan");
}
function known(n) {
  let word = null, first = Infinity;
  for (const [species, words] of NAMES) { const at = n.search(words); if (at >= 0 && at < first) { word = species; first = at; } }
  return word;
}
/** Before speciesOf: the names in other languages, when one of the trees needs them. */
export async function fetchTreeNames(trees, hass) {
  setHome(hass);
  if ((trees || []).some(({ species, nameLabel }) => nameLabel && !species && (isAbroad() || !known(nameLabel.toLowerCase())))) await fetchPlantWords();
}
/* Half the width of a crown for its height, where the drawing does not say. The ones from garden-plants.js are as wide as in the catalogue, which has their sources. The others are after full-grown
 * trees that stand alone, width against height in the middle of what is said by van den Berk (vdberk.co.uk/trees) and NC State Extension (plants.ces.ncsu.edu/plants): maple 0.70 and 0.89, birch 0.57 and 0.50,
 * rowan 0.56 and 0.55, spruce 0.30 and 0.55 (in a garden the branches are left at the bottom), pine 0.63 and 0.78. A thuja is 0.25 there; here it is as wide as those of a hedge. */
const WIDE = { birch: 0.27, rowan: 0.28, pine: 0.33, thuja: 0.15, spruce: 0.24, maple: 0.4, oak: 0.39, beech: 0.36, ash: 0.3, elm: 0.36, linden: 0.33, birdCherry: 0.36, cherryTree: 0.44, appleTree: 0.26, pearTree: 0.23, plumTree: 0.26, crabApple: 0.28, juniper: 0.1, yew: 0.3 };
export const crownRadius = (species, h) => (species === "young" ? 0.55 + h * 0.12 : h * (WIDE[species] || 0.3));
