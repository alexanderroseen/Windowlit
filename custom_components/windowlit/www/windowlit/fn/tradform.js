// Träd med verkliga former (PLAN-3D fas 7c), byggda i koden – inga filer. Varje art efter hur den ser ut i Luleå:
//   tall  – rak stam, grå nedtill och rödorange upptill, platta oregelbundna barrmoln bara i toppen
//   gran  – tät, smal kon ända ner, nedåthängande grenvåningar och spetsig topp
//   bjork – vit stam med svarta fläckar, smal oval krona, hängande ytterskott
//   ronn / lonn / ung – grenverk (rekursivt) med lövklumpar i grenspetsarna; lönnen bred och rund, rönnen oval
//   tuja  – smal pelare (Smaragd)
// tradGeo() ger geometrier i meter (origo vid marken): stam (barkfärg i vertexfärg), lov (gråskala – materialets färg ger
// årstiden), kvist (fina kvistar som syns när lövet är borta, kan saknas) och sno (barrens ovansidor, bara för barrträd).
// Allt är slått ihop till en geometri per del, så ett träd = högst fyra ritanrop (grannskapets träd ritas instansierat).

export function slump(fro) {
  let s = (Number(fro) * 2654435761) >>> 0 || 1;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

// samlar trianglar från flera geometrier med egen matris och vertexfärg
class Hop {
  constructor(THREE) { this.T = THREE; this.p = []; this.n = []; this.c = []; }
  add(geo, matris, farg) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    g.applyMatrix4(matris);
    if (!g.attributes.normal) g.computeVertexNormals();
    const P = g.attributes.position, N = g.attributes.normal;
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i), y = P.getY(i), z = P.getZ(i);
      this.p.push(x, y, z); this.n.push(N.getX(i), N.getY(i), N.getZ(i));
      const f = farg(x, y, z, N.getY(i)); this.c.push(f[0], f[1], f[2]);
    }
    if (g !== geo) g.dispose(); geo.dispose();
  }
  rad(x0, y0, z0, x1, y1, z1, r0, r1, sidor, farg) {   // avsmalnande cylinder mellan två punkter
    const T = this.T, d = new T.Vector3(x1 - x0, y1 - y0, z1 - z0), l = d.length();
    if (l < 1e-4) return;
    const geo = new T.CylinderGeometry(r1, r0, l, sidor, 1, true);
    const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize());
    const m = new T.Matrix4().compose(new T.Vector3((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), q, new T.Vector3(1, 1, 1));
    this.add(geo, m, farg);
  }
  // lövklump: ikosaeder med brusig yta (ser ut som en grupp skott, inte en boll)
  klump(x, y, z, rx, ry, rz, rnd, farg, detalj = 1, brus = 0.28) {
    const T = this.T, geo = new T.IcosahedronGeometry(1, detalj), P = geo.attributes.position;
    const ofs = [rnd() * 10, rnd() * 10, rnd() * 10];
    const v = new T.Vector3();
    // samma hörn finns flera gånger i en icke-indexerad ikosaeder: bruset räknas ur riktningen så att ytan hänger ihop
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).normalize();
      const b = 1 + brus * (Math.sin(v.x * 5.1 + ofs[0]) * Math.sin(v.y * 4.3 + ofs[1]) * Math.sin(v.z * 5.7 + ofs[2]) * 1.6
        + 0.35 * Math.sin(v.x * 11 + v.z * 9 + ofs[0]));
      P.setXYZ(i, v.x * b, v.y * b, v.z * b);
    }
    geo.deleteAttribute("normal"); geo.computeVertexNormals();
    const m = new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(0, rnd() * 6.28, 0)), new T.Vector3(rx, ry, rz));
    this.add(geo, m, farg);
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
const blanda = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const BARK = { tall_ner: hex(0x5d5048), tall_upp: hex(0xb4683f), gran: hex(0x4f4238), bjork: hex(0xe8e4dc), bjork_flack: hex(0x2b2724), lov: hex(0x6a5a4c), ung: hex(0x7a6250) };

// lövens ljus: mörkare inåt och nedåt (självskugga), ljusare i toppen och på utsidan, lite variation per klump
function lovLjus(cx, cy, cz, R, H, y0, rnd) {
  const v = 0.86 + rnd() * 0.24;
  return (x, y, z, ny) => {
    const ut = Math.min(1, Math.hypot(x - cx, z - cz) / Math.max(0.3, R));
    const upp = Math.max(0, Math.min(1, (y - y0) / Math.max(0.5, H)));
    const l = v * (0.5 + 0.28 * ut + 0.26 * upp + 0.12 * Math.max(0, ny));
    return [l, l, l];
  };
}

// grenverk: stam -> huvudgrenar -> undergrenar; ger spetsarna (för lövklumpar) och lägger grenarna i stam-hopen
function grenverk(H, x, y, z, dir, len, rad, niva, maxNiva, rnd, opt, spetsar, kvistar) {
  const ex = x + dir[0] * len, ey = y + dir[1] * len, ez = z + dir[2] * len;
  if (niva <= opt.barkNiva) H.stam.rad(x, y, z, ex, ey, ez, rad, rad * 0.68, niva === 0 ? 8 : 5, opt.bark);
  else if (kvistar) kvistar.push(x, y, z, ex, ey, ez);
  if (niva >= maxNiva - 1 && niva > 0) spetsar.push([ex, ey, ez, len]);   // löv även i näst yttersta grenarna: fyllig krona
  if (niva >= maxNiva) return;
  const n = niva === 0 ? opt.huvud : 2 + (rnd() < opt.tatt ? 1 : 0);
  const bas = rnd() * 6.28;
  for (let i = 0; i < n; i++) {
    const a = bas + (i / n) * 6.28 + (rnd() - 0.5) * 0.7;
    const vink = (niva === 0 ? opt.vinkel0 : opt.vinkel) * (0.75 + rnd() * 0.5);
    // ny riktning: luta från föräldern ut åt sidan a, lite uppåt (eller nedåt för hängande ytterskott)
    const sx = Math.cos(a), sz = Math.sin(a);
    let d = [dir[0] * Math.cos(vink) + sx * Math.sin(vink), dir[1] * Math.cos(vink) + opt.lyft * (niva + 1) * 0.15, dir[2] * Math.cos(vink) + sz * Math.sin(vink)];
    const l = Math.hypot(d[0], d[1], d[2]); d = [d[0] / l, d[1] / l, d[2] / l];
    const f = niva === 0 ? 0.35 + rnd() * 0.35 : 1;   // huvudgrenarna utgår från olika höjd på stammen
    const sx0 = niva === 0 ? x + dir[0] * len * (opt.grenStart + f * (1 - opt.grenStart) * 0.6) : ex;
    const sy0 = niva === 0 ? y + dir[1] * len * (opt.grenStart + f * (1 - opt.grenStart) * 0.6) : ey;
    const sz0 = niva === 0 ? z + dir[2] * len * (opt.grenStart + f * (1 - opt.grenStart) * 0.6) : ez;
    grenverk(H, sx0, sy0, sz0, d, len * (niva === 0 ? opt.gren0 : opt.kvot) * (0.8 + rnd() * 0.4), rad * 0.55, niva + 1, maxNiva, rnd, opt, spetsar, kvistar);
  }
  if (niva === 0) {   // toppskottet fortsätter stammen
    const d = [dir[0] + (rnd() - 0.5) * 0.15, 1, dir[2] + (rnd() - 0.5) * 0.15], l = Math.hypot(...d);
    grenverk(H, ex, ey, ez, [d[0] / l, d[1] / l, d[2] / l], len * opt.topp, rad * 0.6, 1, maxNiva, rnd, opt, spetsar, kvistar);
  }
}

// typ: tall|gran|bjork|ronn|lonn|ung|tuja. h = höjd (m), r = kronans radie (m), seed = tal. detalj: 0 = enkel (grannskapet), 1 = full.
export function tradGeo(THREE, typ, h, r, seed, detalj = 1) {
  const rnd = slump(seed + 17), H = { stam: new Hop(THREE), lov: new Hop(THREE), sno: new Hop(THREE) };
  const I = new THREE.Matrix4();
  let kvist = null;
  if (typ === "gran") {
    // stam syns bara längst ner; grenvåningar (stjärnformade skivor) som hänger ner mot spetsarna
    H.stam.rad(0, 0, 0, 0, h * 0.97, 0, 0.012 * h + 0.06, 0.02, 7, () => BARK.gran);
    const tiers = Math.max(8, Math.round(h / (detalj ? 0.55 : 0.8))), bot = 0.35 + rnd() * 0.25;
    for (let t = 0; t < tiers; t++) {
      const f = t / tiers, y = bot + (h * 0.94 - bot) * f;
      const R = r * Math.pow(1 - f, 0.95) * (0.88 + rnd() * 0.22) + 0.12;
      const k = detalj ? 11 + (rnd() * 4 | 0) : 8, droop = R * (0.42 + 0.15 * rnd()), bas = rnd() * 6.28;
      const pos = [], idx = [];
      pos.push(0, y + R * 0.18, 0);   // mitten högre än spetsarna
      for (let i = 0; i < k * 2; i++) {
        const a = bas + (i / (k * 2)) * 6.28, lang = i % 2 === 0, rr = R * (lang ? 1 : 0.62) * (0.85 + rnd() * 0.3);
        pos.push(Math.cos(a) * rr, y - (lang ? droop : droop * 0.55) * (0.8 + rnd() * 0.4), Math.sin(a) * rr);
      }
      for (let i = 0; i < k * 2; i++) idx.push(0, 1 + ((i + 1) % (k * 2)), 1 + i);
      const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
      const v = 0.82 + rnd() * 0.2;
      H.lov.add(g.clone(), I, (x, yy, z, ny) => { const ut = Math.min(1, Math.hypot(x, z) / R); const l = v * (0.42 + 0.42 * ut + 0.2 * f); return [l, l, l]; });
      // snö på grenvåningens ovansida: lite mindre och några cm högre
      const sm = new THREE.Matrix4().makeTranslation(0, 0.05, 0).multiply(new THREE.Matrix4().makeScale(0.9, 1, 0.9));
      H.sno.add(g, sm, (x, yy, z) => { const l = 0.9 + 0.1 * Math.min(1, Math.hypot(x, z) / R); return [l, l, l]; });
    }
    H.stam.rad(0, h * 0.9, 0, 0, h, 0, 0.05, 0.005, 5, () => BARK.gran);   // toppskottet
  } else if (typ === "tall") {
    // stammen lutar lite och böjer av; kronan = platta barrmoln på grenar i översta tredjedelen
    const lut = [(rnd() - 0.5) * 0.06 * h, (rnd() - 0.5) * 0.06 * h], mid = 0.55 + rnd() * 0.1;
    const bark = (x, y) => blanda(BARK.tall_ner, BARK.tall_upp, Math.max(0, Math.min(1, (y / h - 0.3) / 0.3)));
    const rs = 0.011 * h + 0.07;
    H.stam.rad(0, 0, 0, lut[0] * 0.4, h * mid, lut[1] * 0.4, rs, rs * 0.75, detalj ? 8 : 6, bark);
    H.stam.rad(lut[0] * 0.4, h * mid, lut[1] * 0.4, lut[0], h * 0.96, lut[1], rs * 0.75, rs * 0.3, detalj ? 7 : 5, bark);
    const k0 = h * (0.58 + rnd() * 0.08), n = detalj ? 13 + (rnd() * 4 | 0) : 8;
    for (let i = 0; i < n; i++) {
      const f = i / (n - 1), y = k0 + (h * 0.97 - k0) * f, a = rnd() * 6.28;
      const tx = lut[0] * (y / h), tz = lut[1] * (y / h);
      const ut = r * (0.95 - 0.55 * f) * (0.6 + rnd() * 0.5), ex = tx + Math.cos(a) * ut, ez = tz + Math.sin(a) * ut, ey = y + 0.25 + rnd() * 0.5;
      if (ut > 0.4) H.stam.rad(tx, y, tz, ex * 0.85, ey - 0.1, ez * 0.85, rs * 0.32, rs * 0.12, 4, bark);
      const kr = r * (0.3 + 0.16 * rnd()) * (1 - 0.3 * f);
      H.lov.klump(ex, ey, ez, kr, kr * (0.32 + rnd() * 0.1), kr * (0.85 + rnd() * 0.3), rnd, lovLjus(0, 0, 0, r, h - k0, k0, rnd), 1, 0.4);
      H.sno.klump(ex, ey + kr * 0.1, ez, kr * 0.9, kr * 0.24, kr * 0.85, slump(seed + i), () => [0.95, 0.95, 0.95], 1, 0.32);
    }
    H.lov.klump(lut[0], h * 0.97, lut[1], r * 0.32, r * 0.22, r * 0.32, rnd, lovLjus(0, 0, 0, r, h - k0, k0, rnd), 1, 0.3);
  } else if (typ === "tuja") {
    // smal pelare: två brusiga, utdragna klumpar på varandra
    H.lov.klump(0, h * 0.36, 0, r, h * 0.4, r, rnd, (x, y, z, ny) => { const l = 0.62 + 0.3 * (y / h) + 0.08 * ny; return [l, l, l]; }, detalj ? 2 : 1, 0.12);
    H.lov.klump(0, h * 0.72, 0, r * 0.72, h * 0.28, r * 0.72, rnd, (x, y, z, ny) => { const l = 0.66 + 0.3 * (y / h) + 0.08 * ny; return [l, l, l]; }, detalj ? 2 : 1, 0.12);
  } else {
    // lövträd: grenverk + lövklumpar i spetsarna
    const opt = {
      bjork: { huvud: 4, vinkel0: 0.5, vinkel: 0.55, lyft: -0.35, kvot: 0.72, gren0: 0.85, topp: 0.6, grenStart: 0.55, tatt: 0.5, stam: 0.42, bark: (x, y, z) => ((Math.sin(y * 9.1 + x * 40) * Math.sin(y * 3.7 + z * 30)) > 0.55 ? BARK.bjork_flack : BARK.bjork) },
      ronn: { huvud: 4, vinkel0: 0.6, vinkel: 0.6, lyft: 0.25, kvot: 0.7, gren0: 0.95, topp: 0.55, grenStart: 0.6, tatt: 0.6, stam: 0.35, bark: () => BARK.lov },
      lonn: { huvud: 5, vinkel0: 0.8, vinkel: 0.65, lyft: 0.2, kvot: 0.74, gren0: 1.1, topp: 0.5, grenStart: 0.55, tatt: 0.7, stam: 0.32, bark: () => BARK.lov },
      ung: { huvud: 3, vinkel0: 0.55, vinkel: 0.6, lyft: 0.3, kvot: 0.7, gren0: 0.9, topp: 0.55, grenStart: 0.65, tatt: 0.4, stam: 0.5, bark: () => BARK.ung },
    }[typ] || null;
    const o = opt || { huvud: 4, vinkel0: 0.65, vinkel: 0.6, lyft: 0.2, kvot: 0.72, gren0: 1, topp: 0.55, grenStart: 0.25, tatt: 0.6, stam: 0.35, bark: () => BARK.lov };
    o.barkNiva = detalj ? 2 : 1;
    const maxN = detalj ? 3 : 2, spetsar = [], kv = detalj ? [] : null;
    const stamH = h * o.stam, rad = 0.018 * h + (typ === "ung" ? 0.015 : 0.06);
    // längderna skalas så att kronan når ungefär höjden h och radien r
    const len0 = stamH, skala = (h - stamH) / 1.9;
    o.kvot = o.kvot * Math.min(1.25, Math.max(0.7, r / Math.max(0.5, skala)));
    grenverk({ stam: H.stam }, 0, 0, 0, [(rnd() - 0.5) * 0.05, 1, (rnd() - 0.5) * 0.05], len0, rad, 0, maxN, rnd, Object.assign({}, o, { gren0: o.gren0 * skala / len0 }), spetsar, kv);
    // lövklumpar: storlek efter kronan, många små i stället för få stora
    const kr = Math.max(0.25, r * (detalj ? 0.34 : 0.5)), cy = stamH + (h - stamH) * 0.55;
    for (const [x, y, z] of spetsar) {
      const s = kr * (0.75 + rnd() * 0.5);
      H.lov.klump(x, y + (typ === "bjork" ? -s * 0.2 : 0), z, s, s * (typ === "bjork" ? 1.15 : 0.82), s, rnd, lovLjus(0, cy, 0, r, h - stamH, stamH, rnd), detalj ? 2 : 1, 0.3);
    }
    if (kv && kv.length) {   // fina kvistar (syns på vintern): tunna linjer ut från grenspetsarna
      for (const [x, y, z, l] of spetsar) for (let i = 0; i < 4; i++) {
        const a = rnd() * 6.28, u = l * 0.6;
        kv.push(x, y, z, x + Math.cos(a) * u, y + (rnd() * 0.8 - (typ === "bjork" ? 0.6 : 0.1)) * u, z + Math.sin(a) * u);
      }
      kvist = new THREE.BufferGeometry(); kvist.setAttribute("position", new THREE.Float32BufferAttribute(kv, 3));
    }
  }
  return { stam: H.stam.geo(), lov: H.lov.geo(), sno: H.sno.geo(), kvist };
}

// art ur modellens trädlista (hus.json trad[]: typ gran|tall|lov|buske + namn)
export function artAv(t) {
  const n = (t.namn || "").toLowerCase();
  if (t.typ === "gran" || t.typ === "tall") return t.typ;
  if (/björk/.test(n)) return "bjork";
  if (/rönn/.test(n)) return "ronn";
  if (/lönn/.test(n)) return "lonn";
  if (/ungt|apel/.test(n) || (t.hojd || 9) <= 3.2) return "ung";
  return "ronn";
}
