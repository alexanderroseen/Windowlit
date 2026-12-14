// Kameratäckning (PLAN-3D fas 4b, bara admin via Sensorplaneringen). Strålar från kamerorna i kamdata.kamera() mot modellens
// trianglar (fn/stralar.js, samma hinder som solsimuleringen) → "syns av 0/1/2 kameror" för ett rutnät på tomten, ytterdörrar,
// fönster, vägen från gatan och föremål – och förslag på monteringspunkter på fasaderna. Härlett: kamerornas platser är gissningar
// tills admin riktat dem, PTZ räknas med dagens riktning, träd/buskar/möbler skymmer inte. Inget sparas.
import { data, axlar, THREE } from "../oversikt.js";
import { KAMEROR, kamera, lasKameror } from "./kamdata.js";
import { hinder, kameraSer } from "./stralar.js";

const STEG = 1;          // rutnätet på tomten (m)
const OGON = 1.0;        // punkter 1 m över marken (bröst, bil)
const VIKT = { dorr: 10, fonsterUtan: 6, vag: 3, foremal: 3, fonster: 2, ruta: 0.3 };
const FORSLAG = { hojd: 2.6, fov: 90, rackvidd: 14, steg: 2, antal: 3 };
const VADER8 = ["norr", "nordost", "öster", "sydost", "söder", "sydväst", "väster", "nordväst"];
const FASAD4 = ["norra", "östra", "södra", "västra"];
const FOREMAL = [["bil_kaross", "Bilen"], ["rum:garage", "Garaget (inne)"], ["forrad", "Förrådet"], ["spabad", "Spabadet"]];   // modellens egna objektnamn; saknas de hoppas de över tyst
const klippare = (k) => Object.keys(((k._hassLive || k._hass) || {}).states || {}).filter((e) => e.startsWith("lawn_mower.")).map((e) => ["ent:" + e, "Klipparens station"]);

const kortNamn = (n) => String(n || "").replace(/\s*\(.*\)\s*/, "").trim();
function kompass(k, dx, dz) {   // modellens x/z → grader medurs från norr
  const { N, O } = axlar(k); return (Math.atan2(dx * O[0] + dz * O[1], dx * N[0] + dz * N[1]) * 180 / Math.PI + 360) % 360;
}
const vader8 = (k, dx, dz) => VADER8[Math.round(kompass(k, dx, dz) / 45) % 8];
const fasad4 = (k, dx, dz) => FASAD4[Math.round(kompass(k, dx, dz) / 90) % 4];
function avstSeg(px, pz, a, b) { const vx = b[0] - a[0], vz = b[1] - a[1], L2 = vx * vx + vz * vz || 1, t = Math.max(0, Math.min(1, ((px - a[0]) * vx + (pz - a[1]) * vz) / L2)); return Math.hypot(px - a[0] - t * vx, pz - a[1] - t * vz); }

// alla mål: { typ, vikt, pkt: [Vector3…] (syns om någon punkt syns), text, nyckel, flyg: [x, z] }
function malLista(k, harSensor) {
  const d = k._data, B = k._objBox(), niva = (d.mark && d.mark.niva) || 0, y = niva + OGON, ut = [];
  const rumN = (x, z) => { const r = k._rumVid(x, z); return r ? kortNamn(r.namn) : ""; };
  // 1–2. ytterdörrar, portar och fönster: en punkt 0,5 m utanför mitten (på den sida som inte är ett rum)
  for (const [n, b] of B) {
    if (!/^(fonster_|altandorr_|dorr_ute_|ytterdorr$|garageport_)/.test(n) || /^fonster_sned/.test(n)) continue;
    const c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3()), langsX = s.x < s.z;
    let p = null, inne = "";
    for (const sgn of [1, -1]) {
      const px = c.x + (langsX ? sgn * (s.x / 2 + 0.5) : 0), pz = c.z + (langsX ? 0 : sgn * (s.z / 2 + 0.5));
      if (!k._rumVid(px, pz)) { p = new THREE.Vector3(px, Math.max(c.y, y), pz); inne = rumN(c.x - (langsX ? sgn : 0) * (s.x / 2 + 0.5), c.z - (langsX ? 0 : sgn) * (s.z / 2 + 0.5)); }
    }
    if (!p) continue;   // innerdörr/inglasat
    const fonster = /^fonster_/.test(n), port = /^garageport_/.test(n);
    const text = n === "ytterdorr" ? "Ytterdörren" : port ? "Garageport " + (/hoger/.test(n) ? "höger" : "vänster") : (fonster ? "Fönster" : /^altandorr/.test(n) ? "Altandörr" : "Dörr") + (inne ? " i " + inne : "");
    ut.push({ typ: fonster ? (harSensor.has(n) ? "fonster" : "fonsterUtan") : "dorr", nyckel: n, text, pkt: [p], flyg: [c.x, c.z], obj: n });
  }
  // 3. vägen från gatan: gången och uppfarten (punkter var 1 m) + tomtkanten mot gatorna (2 m innanför, var 2 m)
  const ytor = [["mark_gang", "Gången till ytterdörren"], ["mark_uppfart", "Uppfarten"]];
  for (const [n, text] of ytor) {
    const b = B.get(n); if (!b) continue;
    const pkt = [], nx = Math.max(1, Math.round((b.max.x - b.min.x) / STEG)), nz = Math.max(1, Math.round((b.max.z - b.min.z) / STEG));
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) pkt.push(new THREE.Vector3(b.min.x + (i + 0.5) * (b.max.x - b.min.x) / nx, y, b.min.z + (j + 0.5) * (b.max.z - b.min.z) / nz));
    ut.push({ typ: "vag", nyckel: "vag:" + n, text, pkt, delar: true, flyg: [(b.min.x + b.max.x) / 2, (b.min.z + b.max.z) / 2] });
  }
  const t = d.mark && d.mark.tomt, vagar = (data(k).vagar || []).filter((v) => Array.isArray(v.p));
  if (t) {
    const [x0, z0, x1, z1] = t, kanter = [[x0, z0, x1, z0, 0, 1], [x0, z1, x1, z1, 0, -1], [x0, z0, x0, z1, 1, 0], [x1, z0, x1, z1, -1, 0]];   // inåt-normal
    for (const [ax, az, bx, bz, nx, nz] of kanter) {
      const mx = (ax + bx) / 2, mz = (az + bz) / 2;
      let vag = null, min = Infinity;
      for (const v of vagar) for (let i = 1; i < v.p.length; i++) { const dd = avstSeg(mx - nx * 3, mz - nz * 3, v.p[i - 1], v.p[i]) - (v.bredd || 5) / 2; if (dd < min) { min = dd; vag = v.namn; } }
      if (min > 12) continue;
      const L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.floor(L / 2)), pkt = [];
      for (let i = 0; i < n; i++) { const f = (i + 0.5) / n, px = ax + (bx - ax) * f + nx * 2, pz = az + (bz - az) * f + nz * 2; if (!k._rumVid(px, pz)) pkt.push(new THREE.Vector3(px, y, pz)); }
      if (pkt.length) ut.push({ typ: "vag", nyckel: "kant:" + ax + "," + az, text: `Tomtkanten mot ${vag} (${vader8(k, -nx, -nz)})`, pkt, delar: true, flyg: [mx + nx * 2, mz + nz * 2] });
    }
  }
  // 4. föremål: sedda från någon sida (fyra punkter 0,4 m utanför + ovanpå); garaget inifrån
  for (const [n, text] of FOREMAL.concat(klippare(k))) {
    let pkt = [], flyg;
    if (n.startsWith("rum:")) {   // rummet inifrån: mitten och fyra punkter 1 m in från väggarna, 1,5 m upp (bilen i garaget skymmer mitten)
      const r = (k._rum || []).find((x) => x.id === n.slice(4)); if (!r || !r.box) continue;
      const [x0, z0, x1, z1] = r.box, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
      pkt = [[cx, cz], [x0 + 1, cz], [x1 - 1, cz], [cx, z0 + 1], [cx, z1 - 1]].map(([x, z]) => new THREE.Vector3(x, 1.5, z)); flyg = [cx, cz];
    }
    else if (n.startsWith("ent:")) { const m = k._entPunkt(n.slice(4)); if (m) { pkt = [new THREE.Vector3(m.x, y, m.z)]; flyg = [m.x, m.z]; } }
    else {
      const b = B.get(n); if (!b) continue;
      const c = b.getCenter(new THREE.Vector3()), yy = Math.min(Math.max(c.y, y), b.max.y);
      pkt = [new THREE.Vector3(c.x, b.max.y + 0.3, c.z), new THREE.Vector3(b.min.x - 0.4, yy, c.z), new THREE.Vector3(b.max.x + 0.4, yy, c.z), new THREE.Vector3(c.x, yy, b.min.z - 0.4), new THREE.Vector3(c.x, yy, b.max.z + 0.4)];
      flyg = [c.x, c.z];
    }
    if (pkt.length) ut.push({ typ: "foremal", nyckel: "obj:" + n, text, pkt, flyg });
  }
  // lika namn numreras ("Fönster i Vardagsrum 1, 2 …"), i ordning längs fasaden
  const ant = {}; for (const m of ut) ant[m.text] = (ant[m.text] || 0) + 1;
  const nr = {}; for (const m of ut.slice().sort((a, b) => a.flyg[0] - b.flyg[0] || a.flyg[1] - b.flyg[1])) if (ant[m.text] > 1) { nr[m.text] = (nr[m.text] || 0) + 1; m.text += " " + nr[m.text]; }
  return ut;
}

// rutnätet: cellmitt per meter över tomten; −1 = inne i huset/förråd/lekstuga
function rutnat(k) {
  const d = k._data, t = d.mark && d.mark.tomt; if (!t) return null;
  const niva = d.mark.niva || 0, B = k._objBox(), hus = ["forrad", "lekstuga"].map((n) => B.get(n)).filter(Boolean);
  const nx = Math.round((t[2] - t[0]) / STEG), nz = Math.round((t[3] - t[1]) / STEG), ant = new Int8Array(nx * nz), pkt = [];
  const v = new THREE.Vector3();
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = t[0] + (i + 0.5) * STEG, z = t[1] + (j + 0.5) * STEG;
    if (k._rumVid(x, z) || hus.some((b) => b.containsPoint(v.set(x, b.min.y + 0.1, z)))) { ant[j * nx + i] = -1; continue; }
    pkt.push({ i: j * nx + i, p: new THREE.Vector3(x, niva + OGON, z) });
  }
  return { x0: t[0], z0: t[1], nx, nz, steg: STEG, ant, pkt, niva };
}

// fasadpunkter för förslag: ytterväggarna var 2 m, 0,1 m ut, tre riktningar (rakt ut och ±45°)
function kandidater(k) {
  const ut = [];
  for (const r of k._rum || []) {
    if (!r.box) continue;
    const [x0, z0, x1, z1] = r.box, kanter = [[x0, z0, x1, z0, 0, -1], [x0, z1, x1, z1, 0, 1], [x0, z0, x0, z1, -1, 0], [x1, z0, x1, z1, 1, 0]];
    for (const [ax, az, bx, bz, nx, nz] of kanter) {
      const L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / FORSLAG.steg));
      for (let i = 0; i < n; i++) {
        const f = (i + 0.5) / n, wx = ax + (bx - ax) * f, wz = az + (bz - az) * f;
        if (k._rumVid(wx + nx * 0.4, wz + nz * 0.4)) continue;   // innervägg
        const lage = [wx + nx * 0.1, wz + nz * 0.1];
        for (const v of [0, 45, -45]) {
          const a = v * Math.PI / 180, dx = nx * Math.cos(a) - nz * Math.sin(a), dz = nx * Math.sin(a) + nz * Math.cos(a);
          ut.push({ lage, mal: [lage[0] + dx * 5, lage[1] + dz * 5], hojd: FORSLAG.hojd, fov: FORSLAG.fov, rackvidd: FORSLAG.rackvidd, rum: kortNamn(r.namn), fasad: fasad4(k, nx, nz), mot: vader8(k, dx, dz), rakt: v === 0 });
        }
      }
    }
  }
  return ut;
}

// vilka punkter (index i P) ser kameran c? Hindren gallras först till dem inom räckvidden.
function ser(occ, c, P) {
  const cp = new THREE.Vector3(c.lage[0], c.hojd, c.lage[1]), r = c.rackvidd + 0.5;
  const nara = occ.filter((o) => o.box.distanceToPoint(cp) <= r), ut = [];
  for (let i = 0; i < P.length; i++) if (kameraSer(nara, c, P[i])) ut.push(i);
  return ut;
}

export const kameraSig = (k) => JSON.stringify(KAMEROR.map((c) => { const x = kamera(k, c.id); return [x.lage, x.mal, x.hojd, x.fov, x.rackvidd]; }));

// huvudfunktionen. paus(pr) anropas ofta (ger plattan andrum, visar framsteg) och returnerar false om beräkningen ska avbrytas.
export async function berakna(k, harSensor, paus) {
  try { await lasKameror(k); } catch (e) { /* standardplatserna gäller */ }
  const occ = hinder(k), mal = malLista(k, harSensor), grid = rutnat(k);
  // alla punkter i en lista: mål först, sedan rutnätet
  const P = [], agare = [];
  mal.forEach((m, mi) => m.pkt.forEach((p) => { P.push(p); agare.push(mi); }));
  const nMal = P.length; if (grid) for (const g of grid.pkt) { P.push(g.p); agare.push(-1); }
  const kams = KAMEROR.map((c) => kamera(k, c.id)), kand = kandidater(k), totalt = kams.length + kand.length;
  let klara = 0;
  const pktAnt = new Uint8Array(P.length), malSedd = mal.map(() => new Set()), pktKam = P.map(() => null);
  for (const c of kams) {
    for (const i of ser(occ, c, P)) { pktAnt[i]++; if (i < nMal) { malSedd[agare[i]].add(c.namn); (pktKam[i] ||= new Set()).add(c.namn); } }
    if (!(await paus(++klara / totalt))) return null;
  }
  // mål: antal kameror som ser målet (någon punkt); vägar: andel punkter som syns
  mal.forEach((m, mi) => { m.kameror = [...malSedd[mi]]; m.ant = m.kameror.length; });
  for (const m of mal) if (m.delar) { const idx = P.map((_, i) => i).filter((i) => agare[i] === mal.indexOf(m)); m.andel = idx.filter((i) => pktAnt[i] > 0).length / idx.length; const osedd = idx.filter((i) => !pktAnt[i]).map((i) => P[i]); if (osedd.length) m.flyg = [osedd.reduce((s, p) => s + p.x, 0) / osedd.length, osedd.reduce((s, p) => s + p.z, 0) / osedd.length]; }
  let ute = 0, en = 0, tva = 0;
  if (grid) grid.pkt.forEach((g, gi) => { const a = pktAnt[nMal + gi]; grid.ant[g.i] = Math.min(a, 2); ute++; if (a >= 1) en++; if (a >= 2) tva++; });
  // förslag: girigt efter vikten av det som ingen kamera (och inget tidigare förslag) ser
  const vikt = (i) => (i < nMal ? VIKT[mal[agare[i]].typ] / (mal[agare[i]].delar || mal[agare[i]].typ === "foremal" ? mal[agare[i]].pkt.length : 1) : VIKT.ruta);
  const tackt = new Uint8Array(P.length); for (let i = 0; i < P.length; i++) tackt[i] = pktAnt[i] > 0 ? 1 : 0;
  const kandSer = [];
  for (const c of kand) { kandSer.push(ser(occ, c, P)); if (!(await paus(++klara / totalt))) return null; }
  const forslag = [];
  for (let f = 0; f < FORSLAG.antal; f++) {
    let bast = -1, bastP = 0;
    kand.forEach((c, ci) => {
      if (forslag.some((x) => Math.hypot(x.lage[0] - c.lage[0], x.lage[1] - c.lage[1]) < 4)) return;
      let p = 0; for (const i of kandSer[ci]) if (!tackt[i]) p += vikt(i);
      if (c.rakt) p *= 1.02;   // lika bra → rakt ut
      if (p > bastP) { bastP = p; bast = ci; }
    });
    if (bast < 0 || bastP < 3) break;
    const c = kand[bast], nya = kandSer[bast].filter((i) => !tackt[i]);
    const malNya = new Set(nya.filter((i) => i < nMal).map((i) => agare[i])), rutor = nya.filter((i) => i >= nMal).length;
    for (const i of nya) tackt[i] = 1;
    forslag.push(Object.assign({}, c, { poang: bastP, tacker: [...malNya].map((mi) => mal[mi]).sort((a, b) => VIKT[b.typ] - VIKT[a.typ]), rutor }));
  }
  const gissning = kams.filter((c) => !c.flyttad).map((c) => c.namn);
  return { mal, grid, ute, en, tva, forslag, gissning, kameror: kams.map((c) => c.namn) };
}
