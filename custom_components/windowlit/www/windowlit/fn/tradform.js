// Träd med verkliga former (PLAN-3D fas 7c), byggda i koden – inga filer. Varje art efter hur den ser ut i Luleå:
//   tall  – rak stam, grå nedtill och rödorange upptill, platta oregelbundna barrmoln bara i toppen
//   gran  – tät, smal kon ända ner, nedåthängande grenvåningar och spetsig topp
//   bjork – vit stam med svarta fläckar, smal oval krona, hängande ytterskott
//   ronn / lonn / ung – grenverk (rekursivt) med lövklumpar i grenspetsarna; lönnen bred och rund, rönnen oval
//   tuja  – smal pelare (Smaragd)
// tradGeo() ger geometrier i meter (origo vid marken): stam (barkfärg i vertexfärg), lov (gråskala – materialets färg ger
// årstiden), kvist (fina kvistar som syns när lövet är borta, kan saknas) och sno (barrens ovansidor, bara för barrträd).
// Allt är slått ihop till en geometri per del, så ett träd = högst fyra ritanrop (grannskapets träd ritas instansierat).

export function random(fro) {
  let s = (Number(fro) * 2654435761) >>> 0 || 1;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

// samlar trianglar från flera geometrier med egen matris och vertexfärg
class Hop {
  constructor(THREE) { this.T = THREE; this.p = []; this.n = []; this.c = []; }
  add(geo, matrix, colour) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    g.applyMatrix4(matrix);
    if (!g.attributes.normal) g.computeVertexNormals();
    const P = g.attributes.position, N = g.attributes.normal;
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i), y = P.getY(i), z = P.getZ(i);
      this.p.push(x, y, z); this.n.push(N.getX(i), N.getY(i), N.getZ(i));
      const f = colour(x, y, z, N.getY(i)); this.c.push(f[0], f[1], f[2]);
    }
    if (g !== geo) g.dispose(); geo.dispose();
  }
  rad(x0, y0, z0, x1, y1, z1, r0, r1, sides, colour) {   // avsmalnande cylinder mellan två punkter
    const T = this.T, d = new T.Vector3(x1 - x0, y1 - y0, z1 - z0), l = d.length();
    if (l < 1e-4) return;
    const geo = new T.CylinderGeometry(r1, r0, l, sides, 1, true);
    const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize());
    const m = new T.Matrix4().compose(new T.Vector3((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), q, new T.Vector3(1, 1, 1));
    this.add(geo, m, colour);
  }
  // lövklump: ikosaeder med brusig yta (ser ut som en grupp skott, inte en boll)
  clump(x, y, z, rx, ry, rz, rnd, colour, detail = 1, noise = 0.28) {
    const T = this.T, geo = new T.IcosahedronGeometry(1, detail), P = geo.attributes.position;
    const ofs = [rnd() * 10, rnd() * 10, rnd() * 10];
    const v = new T.Vector3();
    // samma hörn finns flera gånger i en icke-indexerad ikosaeder: bruset räknas ur riktningen så att ytan hänger ihop
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).normalize();
      const b = 1 + noise * (Math.sin(v.x * 5.1 + ofs[0]) * Math.sin(v.y * 4.3 + ofs[1]) * Math.sin(v.z * 5.7 + ofs[2]) * 1.6
        + 0.35 * Math.sin(v.x * 11 + v.z * 9 + ofs[0]));
      P.setXYZ(i, v.x * b, v.y * b, v.z * b);
    }
    geo.deleteAttribute("normal"); geo.computeVertexNormals();
    const m = new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(0, rnd() * 6.28, 0)), new T.Vector3(rx, ry, rz));
    this.add(geo, m, colour);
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

const hex = (h) => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255];
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const BARK = { pine_downward: hex(0x5d5048), pine_up: hex(0xb4683f), spruce: hex(0x4f4238), birch: hex(0xe8e4dc), birch_patch: hex(0x2b2724), lov: hex(0x6a5a4c), young: hex(0x7a6250) };

// lövens ljus: mörkare inåt och nedåt (självskugga), ljusare i toppen och på utsidan, lite variation per klump
function lovLight(cx, cy, cz, R, H, y0, rnd) {
  const v = 0.86 + rnd() * 0.24;
  return (x, y, z, fresh) => {
    const out = Math.min(1, Math.hypot(x - cx, z - cz) / Math.max(0.3, R));
    const up = Math.max(0, Math.min(1, (y - y0) / Math.max(0.5, H)));
    const l = v * (0.5 + 0.28 * out + 0.26 * up + 0.12 * Math.max(0, fresh));
    return [l, l, l];
  };
}

// grenverk: stam -> huvudgrenar -> undergrenar; ger spetsarna (för lövklumpar) och lägger grenarna i stam-hopen
function branching(H, x, y, z, dir, len, rad, level, maxLevel, rnd, opt, tips, twigs) {
  const ex = x + dir[0] * len, ey = y + dir[1] * len, ez = z + dir[2] * len;
  if (level <= opt.barkLevel) H.trunk.rad(x, y, z, ex, ey, ez, rad, rad * 0.68, level === 0 ? 8 : 5, opt.bark);
  else if (twigs) twigs.push(x, y, z, ex, ey, ez);
  if (level >= maxLevel - 1 && level > 0) tips.push([ex, ey, ez, len]);   // löv även i näst yttersta grenarna: fyllig krona
  if (level >= maxLevel) return;
  const n = level === 0 ? opt.main : 2 + (rnd() < opt.tatt ? 1 : 0);
  const base = rnd() * 6.28;
  for (let i = 0; i < n; i++) {
    const a = base + (i / n) * 6.28 + (rnd() - 0.5) * 0.7;
    const wave = (level === 0 ? opt.angle0 : opt.angle) * (0.75 + rnd() * 0.5);
    // ny riktning: luta från föräldern ut åt sidan a, lite uppåt (eller nedåt för hängande ytterskott)
    const sx = Math.cos(a), sz = Math.sin(a);
    let d = [dir[0] * Math.cos(wave) + sx * Math.sin(wave), dir[1] * Math.cos(wave) + opt.lift * (level + 1) * 0.15, dir[2] * Math.cos(wave) + sz * Math.sin(wave)];
    const l = Math.hypot(d[0], d[1], d[2]); d = [d[0] / l, d[1] / l, d[2] / l];
    const f = level === 0 ? 0.35 + rnd() * 0.35 : 1;   // huvudgrenarna utgår från olika höjd på stammen
    const sx0 = level === 0 ? x + dir[0] * len * (opt.branchStart + f * (1 - opt.branchStart) * 0.6) : ex;
    const sy0 = level === 0 ? y + dir[1] * len * (opt.branchStart + f * (1 - opt.branchStart) * 0.6) : ey;
    const sz0 = level === 0 ? z + dir[2] * len * (opt.branchStart + f * (1 - opt.branchStart) * 0.6) : ez;
    branching(H, sx0, sy0, sz0, d, len * (level === 0 ? opt.branch0 : opt.quota) * (0.8 + rnd() * 0.4), rad * 0.55, level + 1, maxLevel, rnd, opt, tips, twigs);
  }
  if (level === 0) {   // toppskottet fortsätter stammen
    const d = [dir[0] + (rnd() - 0.5) * 0.15, 1, dir[2] + (rnd() - 0.5) * 0.15], l = Math.hypot(...d);
    branching(H, ex, ey, ez, [d[0] / l, d[1] / l, d[2] / l], len * opt.peak, rad * 0.6, 1, maxLevel, rnd, opt, tips, twigs);
  }
}

// typ: tall|gran|bjork|ronn|lonn|ung|tuja. h = höjd (m), r = kronans radie (m), seed = tal. detalj: 0 = enkel (grannskapet), 1 = full.
export function treeGeo(THREE, type, h, r, seed, detail = 1) {
  const rnd = random(seed + 17), H = { trunk: new Hop(THREE), lov: new Hop(THREE), snow: new Hop(THREE) };
  const I = new THREE.Matrix4();
  let twig = null;
  if (type === "spruce") {
    // stam syns bara längst ner; grenvåningar (stjärnformade skivor) som hänger ner mot spetsarna
    H.trunk.rad(0, 0, 0, 0, h * 0.97, 0, 0.012 * h + 0.06, 0.02, 7, () => BARK.spruce);
    const tiers = Math.max(8, Math.round(h / (detail ? 0.55 : 0.8))), bot = 0.35 + rnd() * 0.25;
    for (let t = 0; t < tiers; t++) {
      const f = t / tiers, y = bot + (h * 0.94 - bot) * f;
      const R = r * Math.pow(1 - f, 0.95) * (0.88 + rnd() * 0.22) + 0.12;
      const k = detail ? 11 + (rnd() * 4 | 0) : 8, droop = R * (0.42 + 0.15 * rnd()), base = rnd() * 6.28;
      const pos = [], idx = [];
      pos.push(0, y + R * 0.18, 0);   // mitten högre än spetsarna
      for (let i = 0; i < k * 2; i++) {
        const a = base + (i / (k * 2)) * 6.28, lang = i % 2 === 0, rr = R * (lang ? 1 : 0.62) * (0.85 + rnd() * 0.3);
        pos.push(Math.cos(a) * rr, y - (lang ? droop : droop * 0.55) * (0.8 + rnd() * 0.4), Math.sin(a) * rr);
      }
      for (let i = 0; i < k * 2; i++) idx.push(0, 1 + ((i + 1) % (k * 2)), 1 + i);
      const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
      const v = 0.82 + rnd() * 0.2;
      H.lov.add(g.clone(), I, (x, yy, z, fresh) => { const out = Math.min(1, Math.hypot(x, z) / R); const l = v * (0.42 + 0.42 * out + 0.2 * f); return [l, l, l]; });
      // snö på grenvåningens ovansida: lite mindre och några cm högre
      const sm = new THREE.Matrix4().makeTranslation(0, 0.05, 0).multiply(new THREE.Matrix4().makeScale(0.9, 1, 0.9));
      H.snow.add(g, sm, (x, yy, z) => { const l = 0.9 + 0.1 * Math.min(1, Math.hypot(x, z) / R); return [l, l, l]; });
    }
    H.trunk.rad(0, h * 0.9, 0, 0, h, 0, 0.05, 0.005, 5, () => BARK.spruce);   // toppskottet
  } else if (type === "pine") {
    // stammen lutar lite och böjer av; kronan = platta barrmoln på grenar i översta tredjedelen
    const tilt = [(rnd() - 0.5) * 0.06 * h, (rnd() - 0.5) * 0.06 * h], mid = 0.55 + rnd() * 0.1;
    const bark = (x, y) => mix(BARK.pine_downward, BARK.pine_up, Math.max(0, Math.min(1, (y / h - 0.3) / 0.3)));
    const rs = 0.011 * h + 0.07;
    H.trunk.rad(0, 0, 0, tilt[0] * 0.4, h * mid, tilt[1] * 0.4, rs, rs * 0.75, detail ? 8 : 6, bark);
    H.trunk.rad(tilt[0] * 0.4, h * mid, tilt[1] * 0.4, tilt[0], h * 0.96, tilt[1], rs * 0.75, rs * 0.3, detail ? 7 : 5, bark);
    const k0 = h * (0.58 + rnd() * 0.08), n = detail ? 13 + (rnd() * 4 | 0) : 8;
    for (let i = 0; i < n; i++) {
      const f = i / (n - 1), y = k0 + (h * 0.97 - k0) * f, a = rnd() * 6.28;
      const tx = tilt[0] * (y / h), tz = tilt[1] * (y / h);
      const out = r * (0.95 - 0.55 * f) * (0.6 + rnd() * 0.5), ex = tx + Math.cos(a) * out, ez = tz + Math.sin(a) * out, ey = y + 0.25 + rnd() * 0.5;
      if (out > 0.4) H.trunk.rad(tx, y, tz, ex * 0.85, ey - 0.1, ez * 0.85, rs * 0.32, rs * 0.12, 4, bark);
      const kr = r * (0.3 + 0.16 * rnd()) * (1 - 0.3 * f);
      H.lov.clump(ex, ey, ez, kr, kr * (0.32 + rnd() * 0.1), kr * (0.85 + rnd() * 0.3), rnd, lovLight(0, 0, 0, r, h - k0, k0, rnd), 1, 0.4);
      H.snow.clump(ex, ey + kr * 0.1, ez, kr * 0.9, kr * 0.24, kr * 0.85, random(seed + i), () => [0.95, 0.95, 0.95], 1, 0.32);
    }
    H.lov.clump(tilt[0], h * 0.97, tilt[1], r * 0.32, r * 0.22, r * 0.32, rnd, lovLight(0, 0, 0, r, h - k0, k0, rnd), 1, 0.3);
  } else if (type === "thuja") {
    // smal pelare: två brusiga, utdragna klumpar på varandra
    H.lov.clump(0, h * 0.36, 0, r, h * 0.4, r, rnd, (x, y, z, fresh) => { const l = 0.62 + 0.3 * (y / h) + 0.08 * fresh; return [l, l, l]; }, detail ? 2 : 1, 0.12);
    H.lov.clump(0, h * 0.72, 0, r * 0.72, h * 0.28, r * 0.72, rnd, (x, y, z, fresh) => { const l = 0.66 + 0.3 * (y / h) + 0.08 * fresh; return [l, l, l]; }, detail ? 2 : 1, 0.12);
  } else {
    // lövträd: grenverk + lövklumpar i spetsarna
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
    // längderna skalas så att kronan når ungefär höjden h och radien r
    const len0 = trunkH, scale = (h - trunkH) / 1.9;
    o.quota = o.quota * Math.min(1.25, Math.max(0.7, r / Math.max(0.5, scale)));
    branching({ trunk: H.trunk }, 0, 0, 0, [(rnd() - 0.5) * 0.05, 1, (rnd() - 0.5) * 0.05], len0, rad, 0, maxN, rnd, Object.assign({}, o, { branch0: o.branch0 * scale / len0 }), tips, kv);
    // lövklumpar: storlek efter kronan, många små i stället för få stora
    const kr = Math.max(0.25, r * (detail ? 0.34 : 0.5)), cy = trunkH + (h - trunkH) * 0.55;
    for (const [x, y, z] of tips) {
      const s = kr * (0.75 + rnd() * 0.5);
      H.lov.clump(x, y + (type === "birch" ? -s * 0.2 : 0), z, s, s * (type === "birch" ? 1.15 : 0.82), s, rnd, lovLight(0, cy, 0, r, h - trunkH, trunkH, rnd), detail ? 2 : 1, 0.3);
    }
    if (kv && kv.length) {   // fina kvistar (syns på vintern): tunna linjer ut från grenspetsarna
      for (const [x, y, z, l] of tips) for (let i = 0; i < 4; i++) {
        const a = rnd() * 6.28, u = l * 0.6;
        kv.push(x, y, z, x + Math.cos(a) * u, y + (rnd() * 0.8 - (type === "birch" ? 0.6 : 0.1)) * u, z + Math.sin(a) * u);
      }
      twig = new THREE.BufferGeometry(); twig.setAttribute("position", new THREE.Float32BufferAttribute(kv, 3));
    }
  }
  return { trunk: H.trunk.geo(), lov: H.lov.geo(), snow: H.snow.geo(), twig };
}

// art ur modellens trädlista (hus.json trad[]: typ gran|tall|lov|buske + namn)
export function speciesOf(t) {
  if (t.species) return t.species;
  const n = (t.nameLabel || "").toLowerCase();
  if (t.type === "spruce" || t.type === "pine") return t.type;
  if (/björk/.test(n)) return "birch";
  if (/rönn/.test(n)) return "rowan";
  if (/lönn/.test(n)) return "maple";
  if (/ungt|apel/.test(n) || (t.height || 9) <= 3.2) return "young";
  return "rowan";
}
