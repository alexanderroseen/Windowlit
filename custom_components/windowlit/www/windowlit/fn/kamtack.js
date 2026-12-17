// Kameratäckning (PLAN-3D fas 4b, bara admin via Sensorplaneringen). Strålar från kamerorna i kamdata.kamera() mot modellens
// trianglar (fn/stralar.js, samma hinder som solsimuleringen) → "syns av 0/1/2 kameror" för ett rutnät på tomten, ytterdörrar,
// fönster, vägen från gatan och föremål – och förslag på monteringspunkter på fasaderna. Härlett: kamerornas platser är gissningar
// tills admin riktat dem, PTZ räknas med dagens riktning, träd/buskar/möbler skymmer inte. Inget sparas.
import { data, axes, THREE } from "../oversikt.js";
import { camera, customCameras, readCameras } from "./kamdata.js";
import { obstacle, cameraSer } from "./stralar.js";

const STEP = 1;          // rutnätet på tomten (m)
const EYES = 1.0;        // punkter 1 m över marken (bröst, bil)
const WEIGHT = { door: 10, windowPaneWithout: 6, road: 3, items: 3, windowPane: 2, cell: 0.3 };
const SUGGESTION = { height: 2.6, fov: 90, range: 14, step: 2, count: 3 };
const WEATHER8 = ["norr", "nordost", "öster", "sydost", "söder", "sydväst", "väster", "nordväst"];
const FACADE4 = ["norra", "östra", "södra", "västra"];
const ITEMS = [["bil_kaross", "Bilen"], ["rum:garage", "Garaget (inne)"], ["shed", "Förrådet"], ["hotTub", "Spabadet"]];   // modellens egna objektnamn; saknas de hoppas de över tyst
const mower = (k) => Object.keys(((k._hassLive || k._hass) || {}).states || {}).filter((e) => e.startsWith("lawn_mower.")).map((e) => ["ent:" + e, "Klipparens station"]);

const cardName = (n) => String(n || "").replace(/\s*\(.*\)\s*/, "").trim();
function compass(k, dx, dz) {   // modellens x/z → grader medurs från norr
  const { N, O } = axes(k); return (Math.atan2(dx * O[0] + dz * O[1], dx * N[0] + dz * N[1]) * 180 / Math.PI + 360) % 360;
}
const weather8 = (k, dx, dz) => WEATHER8[Math.round(compass(k, dx, dz) / 45) % 8];
const facade4 = (k, dx, dz) => FACADE4[Math.round(compass(k, dx, dz) / 90) % 4];
function distSeg(px, pz, a, b) { const vx = b[0] - a[0], vz = b[1] - a[1], L2 = vx * vx + vz * vz || 1, t = Math.max(0, Math.min(1, ((px - a[0]) * vx + (pz - a[1]) * vz) / L2)); return Math.hypot(px - a[0] - t * vx, pz - a[1] - t * vz); }

// alla mål: { typ, vikt, pkt: [Vector3…] (syns om någon punkt syns), text, nyckel, flyg: [x, z] }
function goalList(k, hasSensor) {
  const d = k._data, B = k._objBox(), level = (d.mark && d.mark.level) || 0, y = level + EYES, out = [];
  const roomN = (x, z) => { const r = k._roomAt(x, z); return r ? cardName(r.nameLabel) : ""; };
  // 1–2. ytterdörrar, portar och fönster: en punkt 0,5 m utanför mitten (på den sida som inte är ett rum)
  for (const [n, b] of B) {
    if (!/^(fonster_|altandorr_|dorr_ute_|ytterdorr$|garageport_)/.test(n) || /^fonster_sned/.test(n)) continue;
    const c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3()), alongX = s.x < s.z;
    let p = null, indoor = "";
    for (const sgn of [1, -1]) {
      const px = c.x + (alongX ? sgn * (s.x / 2 + 0.5) : 0), pz = c.z + (alongX ? 0 : sgn * (s.z / 2 + 0.5));
      if (!k._roomAt(px, pz)) { p = new THREE.Vector3(px, Math.max(c.y, y), pz); indoor = roomN(c.x - (alongX ? sgn : 0) * (s.x / 2 + 0.5), c.z - (alongX ? 0 : sgn) * (s.z / 2 + 0.5)); }
    }
    if (!p) continue;   // innerdörr/inglasat
    const windowPane = /^fonster_/.test(n), port = /^garageport_/.test(n);
    const text = n === "ytterdorr" ? "Ytterdörren" : port ? "Garageport " + (/hoger/.test(n) ? "höger" : "vänster") : (windowPane ? "Fönster" : /^altandorr/.test(n) ? "Altandörr" : "Dörr") + (indoor ? " i " + indoor : "");
    out.push({ type: windowPane ? (hasSensor.has(n) ? "windowPane" : "windowPaneWithout") : "door", keyName: n, text, pkt: [p], fly: [c.x, c.z], obj: n });
  }
  // 3. vägen från gatan: gången och uppfarten (punkter var 1 m) + tomtkanten mot gatorna (2 m innanför, var 2 m)
  const surfaces = [["mark_gang", "Gången till ytterdörren"], ["mark_uppfart", "Uppfarten"]];
  for (const [n, text] of surfaces) {
    const b = B.get(n); if (!b) continue;
    const pkt = [], nx = Math.max(1, Math.round((b.max.x - b.min.x) / STEP)), nz = Math.max(1, Math.round((b.max.z - b.min.z) / STEP));
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) pkt.push(new THREE.Vector3(b.min.x + (i + 0.5) * (b.max.x - b.min.x) / nx, y, b.min.z + (j + 0.5) * (b.max.z - b.min.z) / nz));
    out.push({ type: "road", keyName: "vag:" + n, text, pkt, parts: true, fly: [(b.min.x + b.max.x) / 2, (b.min.z + b.max.z) / 2] });
  }
  const t = d.mark && d.mark.plot, roads = (data(k).roads || []).filter((v) => Array.isArray(v.p));
  if (t) {
    const [x0, z0, x1, z1] = t, edges = [[x0, z0, x1, z0, 0, 1], [x0, z1, x1, z1, 0, -1], [x0, z0, x0, z1, 1, 0], [x1, z0, x1, z1, -1, 0]];   // inåt-normal
    for (const [ax, az, bx, bz, nx, nz] of edges) {
      const mx = (ax + bx) / 2, mz = (az + bz) / 2;
      let road = null, min = Infinity;
      for (const v of roads) for (let i = 1; i < v.p.length; i++) { const dd = distSeg(mx - nx * 3, mz - nz * 3, v.p[i - 1], v.p[i]) - (v.width || 5) / 2; if (dd < min) { min = dd; road = v.nameLabel; } }
      if (min > 12) continue;
      const L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.floor(L / 2)), pkt = [];
      for (let i = 0; i < n; i++) { const f = (i + 0.5) / n, px = ax + (bx - ax) * f + nx * 2, pz = az + (bz - az) * f + nz * 2; if (!k._roomAt(px, pz)) pkt.push(new THREE.Vector3(px, y, pz)); }
      if (pkt.length) out.push({ type: "road", keyName: "kant:" + ax + "," + az, text: `Tomtkanten mot ${road} (${weather8(k, -nx, -nz)})`, pkt, parts: true, fly: [mx + nx * 2, mz + nz * 2] });
    }
  }
  // 4. föremål: sedda från någon sida (fyra punkter 0,4 m utanför + ovanpå); garaget inifrån
  for (const [n, text] of ITEMS.concat(mower(k))) {
    let pkt = [], fly;
    if (n.startsWith("rum:")) {   // rummet inifrån: mitten och fyra punkter 1 m in från väggarna, 1,5 m upp (bilen i garaget skymmer mitten)
      const r = (k._room || []).find((x) => x.id === n.slice(4)); if (!r || !r.box) continue;
      const [x0, z0, x1, z1] = r.box, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
      pkt = [[cx, cz], [x0 + 1, cz], [x1 - 1, cz], [cx, z0 + 1], [cx, z1 - 1]].map(([x, z]) => new THREE.Vector3(x, 1.5, z)); fly = [cx, cz];
    }
    else if (n.startsWith("ent:")) { const m = k._entPoint(n.slice(4)); if (m) { pkt = [new THREE.Vector3(m.x, y, m.z)]; fly = [m.x, m.z]; } }
    else {
      const b = B.get(n); if (!b) continue;
      const c = b.getCenter(new THREE.Vector3()), yy = Math.min(Math.max(c.y, y), b.max.y);
      pkt = [new THREE.Vector3(c.x, b.max.y + 0.3, c.z), new THREE.Vector3(b.min.x - 0.4, yy, c.z), new THREE.Vector3(b.max.x + 0.4, yy, c.z), new THREE.Vector3(c.x, yy, b.min.z - 0.4), new THREE.Vector3(c.x, yy, b.max.z + 0.4)];
      fly = [c.x, c.z];
    }
    if (pkt.length) out.push({ type: "items", keyName: "obj:" + n, text, pkt, fly });
  }
  // lika namn numreras ("Fönster i Vardagsrum 1, 2 …"), i ordning längs fasaden
  const num = {}; for (const m of out) num[m.text] = (num[m.text] || 0) + 1;
  const nr = {}; for (const m of out.slice().sort((a, b) => a.fly[0] - b.fly[0] || a.fly[1] - b.fly[1])) if (num[m.text] > 1) { nr[m.text] = (nr[m.text] || 0) + 1; m.text += " " + nr[m.text]; }
  return out;
}

// rutnätet: cellmitt per meter över tomten; −1 = inne i huset/förråd/lekstuga
function gridLines(k) {
  const d = k._data, t = d.mark && d.mark.plot; if (!t) return null;
  const level = d.mark.level || 0, B = k._objBox(), house = ["shed", "playhouse"].map((n) => B.get(n)).filter(Boolean);
  const nx = Math.round((t[2] - t[0]) / STEP), nz = Math.round((t[3] - t[1]) / STEP), num = new Int8Array(nx * nz), pkt = [];
  const v = new THREE.Vector3();
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = t[0] + (i + 0.5) * STEP, z = t[1] + (j + 0.5) * STEP;
    if (k._roomAt(x, z) || house.some((b) => b.containsPoint(v.set(x, b.min.y + 0.1, z)))) { num[j * nx + i] = -1; continue; }
    pkt.push({ i: j * nx + i, p: new THREE.Vector3(x, level + EYES, z) });
  }
  return { x0: t[0], z0: t[1], nx, nz, step: STEP, num, pkt, level };
}

// fasadpunkter för förslag: ytterväggarna var 2 m, 0,1 m ut, tre riktningar (rakt ut och ±45°)
function candidates(k) {
  const out = [];
  for (const r of k._room || []) {
    if (!r.box) continue;
    const [x0, z0, x1, z1] = r.box, edges = [[x0, z0, x1, z0, 0, -1], [x0, z1, x1, z1, 0, 1], [x0, z0, x0, z1, -1, 0], [x1, z0, x1, z1, 1, 0]];
    for (const [ax, az, bx, bz, nx, nz] of edges) {
      const L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / SUGGESTION.step));
      for (let i = 0; i < n; i++) {
        const f = (i + 0.5) / n, wx = ax + (bx - ax) * f, wz = az + (bz - az) * f;
        if (k._roomAt(wx + nx * 0.4, wz + nz * 0.4)) continue;   // innervägg
        const modeKey = [wx + nx * 0.1, wz + nz * 0.1];
        for (const v of [0, 45, -45]) {
          const a = v * Math.PI / 180, dx = nx * Math.cos(a) - nz * Math.sin(a), dz = nx * Math.sin(a) + nz * Math.cos(a);
          out.push({ modeKey, goal: [modeKey[0] + dx * 5, modeKey[1] + dz * 5], height: SUGGESTION.height, fov: SUGGESTION.fov, range: SUGGESTION.range, room: cardName(r.nameLabel), facade: facade4(k, nx, nz), against: weather8(k, dx, dz), straight: v === 0 });
        }
      }
    }
  }
  return out;
}

// vilka punkter (index i P) ser kameran c? Hindren gallras först till dem inom räckvidden.
function ser(occ, c, P) {
  const cp = new THREE.Vector3(c.modeKey[0], c.height, c.modeKey[1]), r = c.range + 0.5;
  const near = occ.filter((o) => o.box.distanceToPoint(cp) <= r), out = [];
  for (let i = 0; i < P.length; i++) if (cameraSer(near, c, P[i])) out.push(i);
  return out;
}

export const cameraSig = (k) => JSON.stringify(customCameras(k._hassLive || k._hass).map((c) => { const x = camera(k, c.id); return [x.modeKey, x.goal, x.height, x.fov, x.range]; }));

// huvudfunktionen. paus(pr) anropas ofta (ger plattan andrum, visar framsteg) och returnerar false om beräkningen ska avbrytas.
export async function calculate(k, hasSensor, pause) {
  try { await readCameras(k); } catch (e) { /* standardplatserna gäller */ }
  const occ = obstacle(k), goal = goalList(k, hasSensor), grid = gridLines(k);
  // alla punkter i en lista: mål först, sedan rutnätet
  const P = [], owner = [];
  goal.forEach((m, mi) => m.pkt.forEach((p) => { P.push(p); owner.push(mi); }));
  const nGoal = P.length; if (grid) for (const g of grid.pkt) { P.push(g.p); owner.push(-1); }
  const kams = customCameras(k._hassLive || k._hass).map((c) => camera(k, c.id)), known = candidates(k), totally = kams.length + known.length;
  let completed = 0;
  const pktNum = new Uint8Array(P.length), goalSeen = goal.map(() => new Set()), pktCctv = P.map(() => null);
  for (const c of kams) {
    for (const i of ser(occ, c, P)) { pktNum[i]++; if (i < nGoal) { goalSeen[owner[i]].add(c.nameLabel); (pktCctv[i] ||= new Set()).add(c.nameLabel); } }
    if (!(await pause(++completed / totally))) return null;
  }
  // mål: antal kameror som ser målet (någon punkt); vägar: andel punkter som syns
  goal.forEach((m, mi) => { m.cameras = [...goalSeen[mi]]; m.num = m.cameras.length; });
  for (const m of goal) if (m.parts) { const idx = P.map((_, i) => i).filter((i) => owner[i] === goal.indexOf(m)); m.share = idx.filter((i) => pktNum[i] > 0).length / idx.length; const unseen = idx.filter((i) => !pktNum[i]).map((i) => P[i]); if (unseen.length) m.fly = [unseen.reduce((s, p) => s + p.x, 0) / unseen.length, unseen.reduce((s, p) => s + p.z, 0) / unseen.length]; }
  let outdoor = 0, en = 0, two = 0;
  if (grid) grid.pkt.forEach((g, gi) => { const a = pktNum[nGoal + gi]; grid.num[g.i] = Math.min(a, 2); outdoor++; if (a >= 1) en++; if (a >= 2) two++; });
  // förslag: girigt efter vikten av det som ingen kamera (och inget tidigare förslag) ser
  const weight = (i) => (i < nGoal ? WEIGHT[goal[owner[i]].type] / (goal[owner[i]].parts || goal[owner[i]].type === "items" ? goal[owner[i]].pkt.length : 1) : WEIGHT.cell);
  const covered = new Uint8Array(P.length); for (let i = 0; i < P.length; i++) covered[i] = pktNum[i] > 0 ? 1 : 0;
  const knownSer = [];
  for (const c of known) { knownSer.push(ser(occ, c, P)); if (!(await pause(++completed / totally))) return null; }
  const suggestion = [];
  for (let f = 0; f < SUGGESTION.count; f++) {
    let bestOf = -1, bestOfP = 0;
    known.forEach((c, ci) => {
      if (suggestion.some((x) => Math.hypot(x.modeKey[0] - c.modeKey[0], x.modeKey[1] - c.modeKey[1]) < 4)) return;
      let p = 0; for (const i of knownSer[ci]) if (!covered[i]) p += weight(i);
      if (c.straight) p *= 1.02;   // lika bra → rakt ut
      if (p > bestOfP) { bestOfP = p; bestOf = ci; }
    });
    if (bestOf < 0 || bestOfP < 3) break;
    const c = known[bestOf], freshOnes = knownSer[bestOf].filter((i) => !covered[i]);
    const goalNewer = new Set(freshOnes.filter((i) => i < nGoal).map((i) => owner[i])), cells = freshOnes.filter((i) => i >= nGoal).length;
    for (const i of freshOnes) covered[i] = 1;
    suggestion.push(Object.assign({}, c, { score: bestOfP, tacker: [...goalNewer].map((mi) => goal[mi]).sort((a, b) => WEIGHT[b.type] - WEIGHT[a.type]), cells }));
  }
  const guess = kams.filter((c) => !c.moved).map((c) => c.nameLabel);
  return { goal, grid, outdoor, en, two, suggestion, guess, cameras: kams.map((c) => c.nameLabel) };
}
