// Lagret Ljusnivå (N9 L5, REGISTER LJN-15/21/26/29, ANALYS-LAMPLJUS-2026-12-10): varje yta mot rummets riktvärde (sg_riktvarden = { rumsid|typ: lx }).
// För mörkt = blågrå + snedstreck, Starkt = bärnsten + prickar (mönster, inte bara färg). Lux i Web Worker: E = I·h/d³ + studsljus; textur ritas om vid ändring.
import * as THREE from "../three.module.min.js";
import { textSkylt } from "../oversikt.js";

// riktvärden (lx), "riktvärden, inte krav". Ordningen spelar roll: första träffen på rummets namn gäller.
export const RIKTVARDEN = [
  [/garderob|klädkammare|förråd/i, "förvaring", 50],
  [/garage/i, "garage", 50],
  [/bastu/i, "bastu", 0],   // 0 = bedöms inte
  [/kök|^kok/i, "kök", 150],
  [/bad|dusch|wc|toa/i, "badrum", 200],
  [/tvätt/i, "tvättstuga", 200],
  [/trapp/i, "trappa", 100],
  [/kontor|arbets/i, "arbetsrum", 300],
  [/gym/i, "gym", 200],
  [/sov|leon|barn/i, "sovrum", 50],
  [/hall|entr|korridor|passage/i, "hall", 100],
  [/vardag|allrum|tv|relax|matsal/i, "vardagsrum", 100],
];
const RV_STD = ["rum", 100];
const RV_STEG = [10, 20, 50, 75, 100, 150, 200, 300, 500, 750, 1000];
const UTE = [[/entr|ytterd|dorr|dörr|veranda|sken/i, "entré ute", 20], [/altan|terrass|dack|däck/i, "altan", 10]];
const UTE_STD = ["gång och uppfart", 5], ZON_R = 4.5;
const MORKT = 0.4, STARKT = 6, STARKT_MIN = 500;   // under 40 % av riktvärdet (45 lx i en hall med riktvärde 100 är lagom, beslutet 2026-12-10) = för mörkt; över 6 × (minst 500 lx) = starkt

export function avrunda(lx) { return lx < 2.5 ? "under 5" : lx < 50 ? String(Math.round(lx / 5) * 5) : (Math.round(lx / 10) * 10).toLocaleString("sv-SE"); }
export function riktvarde(namn, id, egen, typ) {   // typ = rummets egen typ (modell/HA) – går före namnförslaget; sparat värde per rum/typ går före båda
  const t = (typ && RIKTVARDEN.find((r) => r[1] === String(typ).toLowerCase())) || RIKTVARDEN.find(([re]) => re.test(namn || "")) || [null, ...RV_STD];
  const lx = egen && Number.isFinite(+egen[id]) ? +egen[id] : egen && Number.isFinite(+egen[t[1]]) ? +egen[t[1]] : t[2];
  return { typ: t[1], lx };
}

// ren funktion, körs i workern eller på huvudtråden
function raknaLux(job) {
  const R = job.rum, ut = {}, stat = R.map(() => ({ n: 0, morkt: 0, starkt: 0, lux: [] }));
  const inom = (b, x, z) => x >= b[0] && x <= b[2] && z >= b[1] && z <= b[3];
  for (const k of job.kartor) {
    const { x0, z0, steg, nx, nz, inne } = k, n = nx * nz;
    const lux = new Float32Array(n), rum = new Int16Array(n).fill(-1), rv = new Float32Array(n), cls = new Uint8Array(n);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const x = x0 + (i + 0.5) * steg, z = z0 + (j + 0.5) * steg, q = j * nx + i;
      let r = -1; for (let a = 0; a < R.length; a++) if (inom(R[a].box, x, z)) { r = a; break; }
      if (inne) { if (r >= 0) { rum[q] = r; rv[q] = R[r].rv; } continue; }
      if (r >= 0) { rum[q] = -3; continue; }   // ute-kartan hoppar över husets rum
      let bast = 1e9;
      for (const Z of job.zoner) { const d = Math.hypot(x - Z.x, z - Z.z); if (d < ZON_R && d < bast) { bast = d; rv[q] = Z.rv; rum[q] = -2; } }
    }
    for (const L of job.ljus) {
      if (L.ute === !!inne) continue;
      const I = L.I / L.p.length;
      for (const p of L.p) {
        const rad = Math.min(inne ? 9 : 14, Math.sqrt(I / 0.5));   // bara så långt bidraget är minst 0,5 lx
        const i1 = Math.max(0, Math.floor((p[0] - rad - x0) / steg)), i2 = Math.min(nx - 1, Math.ceil((p[0] + rad - x0) / steg));
        const j1 = Math.max(0, Math.floor((p[2] - rad - z0) / steg)), j2 = Math.min(nz - 1, Math.ceil((p[2] + rad - z0) / steg));
        for (let j = j1; j <= j2; j++) for (let i = i1; i <= i2; i++) {
          const q = j * nx + i, r = rum[q];
          if (inne ? r < 0 || L.rum >= 0 && r !== L.rum : r === -3) continue;   // innelampor lyser bara i sitt rum
          const x = x0 + (i + 0.5) * steg, z = z0 + (j + 0.5) * steg, h = Math.max(0.25, p[1] - (inne ? R[r].golv : 0));
          const dx = x - p[0], dz = z - p[2], d2 = dx * dx + dz * dz + h * h;
          lux[q] += I * h / (d2 * Math.sqrt(d2));
        }
      }
    }
    if (inne) {   // studsljus: jämnt över rummet
      const fl = R.map(() => 0);
      for (const L of job.ljus) if (!L.ute && L.rum >= 0) fl[L.rum] += L.flode;
      const ind = R.map((r, a) => 0.3 * fl[a] / Math.max(1, (r.box[2] - r.box[0]) * (r.box[3] - r.box[1])));
      for (let q = 0; q < n; q++) if (rum[q] >= 0) lux[q] += ind[rum[q]];
    }
    for (let q = 0; q < n; q++) {
      if (!(rv[q] > 0)) continue;
      const v = lux[q], c = v < MORKT * rv[q] ? 1 : v > Math.max(STARKT * rv[q], STARKT_MIN) ? 3 : 2;
      cls[q] = c;
      if (inne) { const s = stat[rum[q]]; s.n++; if (c === 1) s.morkt++; if (c === 3) s.starkt++; s.lux.push(v); }
    }
    ut[k.id] = { id: k.id, x0, z0, steg, nx, nz, lux, cls, rum, rv };
  }
  const rumStat = stat.map((s) => { s.lux.sort((a, b) => a - b); return { n: s.n, morkt: s.morkt, starkt: s.starkt, median: s.lux.length ? s.lux[s.lux.length >> 1] : 0 }; });
  const zonStat = { n: 0, morkt: 0 };
  if (ut.ute) { const u = ut.ute; for (let q = 0; q < u.cls.length; q++) if (u.cls[q]) { zonStat.n++; if (u.cls[q] === 1) zonStat.morkt++; } }
  return { kartor: ut, rum: rumStat, zon: zonStat };
}
const WORKER_KOD = `const ZON_R=${ZON_R},MORKT=${MORKT},STARKT=${STARKT},STARKT_MIN=${STARKT_MIN};\n${raknaLux.toString()}\nonmessage=(e)=>{const r=raknaLux(e.data);r.nr=e.data.nr;postMessage(r)};`;

// rymdvinkel för lux: tak och lister lyser nedåt/utåt; smala spotar räknas som minst 120° eftersom riktningen inte är känd i kartan
function intensitet(L) {
  const v = L.tak ? 180 : Math.max(120, Math.min(360, L.vinkel || 180)), th = v * Math.PI / 180;
  return L.flode / (th >= 2 * Math.PI ? 4 * Math.PI : 2 * Math.PI * (1 - Math.cos(th / 2)));
}

const CSS = `
.sgln{position:absolute;left:10px;top:calc(var(--topph,54px) + 10px);z-index:3;width:min(340px,calc(100% - 20px));max-height:calc(100% - var(--topph,54px) - 90px);overflow:auto;box-sizing:border-box;box-shadow:var(--sg-skugga-3,0 6px 24px rgba(0,0,0,.4));padding:10px 12px;border:1px solid var(--sg-kant,#3a4258);border-radius:var(--sg-r,12px);background:var(--sg-yta-panel,#151a28);color:var(--sg-text,#eef1f7);font-size:.95rem;line-height:1.4}
.sgln[hidden]{display:none}
.sgln-topp{display:flex;align-items:center;gap:8px;justify-content:space-between}
.sgln h3{margin:0;font-size:var(--sg-fs)}
.sgln button{min-height:44px;min-width:44px;border-radius:var(--sg-r,12px);border:1px solid var(--sg-kant,#3a4258);background:transparent;color:inherit;font:inherit;padding:0 12px;cursor:pointer}
.sgln button[aria-pressed="true"]{background:var(--sg-handling,#e8b04a);color:var(--sg-handling-text,#1a1407);border-color:transparent;font-weight:600}
.sgln button:focus-visible{outline:3px solid var(--sg-handling,#e8b04a);outline-offset:2px}
.sgln-val{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0}
.sgln-for{margin:6px 0;padding:0;list-style:none;display:grid;gap:4px}
.sgln-for li{display:flex;align-items:center;gap:8px}
.sgln-for i{flex:none;width:28px;height:18px;border-radius:4px;border:1px solid var(--sg-kant,#3a4258)}
.sgln-for .m{background:repeating-linear-gradient(45deg,#2a3754 0 3px,#7d93b8 3px 8px)}
.sgln-for .l{background:transparent}
.sgln-for .s{background:radial-gradient(circle,#ffe2a6 0 2px,transparent 2.5px) 0 0/7px 7px,#c9852a}
.sgln-status,.sgln-tryck{margin:6px 0 0}
.sgln-tryck:empty{display:none}
.sgln-bh{margin-top:6px}
.sgln-bh[hidden]{display:none}
.sgln-bh summary{min-height:44px;line-height:44px;cursor:pointer;font-weight:600}
.sgln-bh summary:focus-visible{outline:2px solid currentColor;outline-offset:2px}
.sgln-bh ul{margin:0;padding-left:18px;max-height:30vh;overflow:auto}
.sgln-rv{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-top:6px}
.sgln-rv[hidden]{display:none}
.sgln-rv span{flex-basis:100%}
.sgln-rv output{min-width:64px;text-align:center;font-weight:600}
.sgln small{opacity:.85}
@media (prefers-color-scheme: light){:host(:not([data-tema="mork"])) .sgln{background:var(--sg-yta-panel,#fff);color:var(--sg-text,#1a1f2b);border-color:var(--sg-kant,#9aa3b5)}}
`;

export class Ljusniva {
  constructor(k) {
    this.k = k; this.pa = false; this.lage = "nu"; this.nr = 0; this.nyckel = ""; this.mesh = {}; this.skyltar = []; this.res = null; this.tid = null;
    try { this.w = new Worker(URL.createObjectURL(new Blob([WORKER_KOD], { type: "text/javascript" }))); this.w.onmessage = (e) => this._klar(e.data); }
    catch (e) { this.w = null; }
  }

  // ---------- på/av ----------
  async sla(pa) {
    if (pa === this.pa) return;
    this.pa = pa;
    const k = this.k;
    if (pa) {
      const kl = k._fn && k._fn.aktiva && k._fn.aktiva.get("klimat"); if (kl && kl.karta) kl.sattKarta(false);   // en golvkarta i taget
      if (this.egen === undefined && k._lasa) { try { const v = await k._lasa("sg_riktvarden"); this.egen = v && typeof v === "object" ? v : null; } catch (e) { this.egen = null; } }
      this._box(); this.lyft(); this._tryckPa(true);
      this.nyckel = ""; this.andrat(true);
    } else {
      clearTimeout(this.tid); this.nr++; this._rensa(); this._tryckPa(false); this.tillbaka();
      if (this.box) this.box.hidden = true;
      this._meddela(""); this._tryckText(""); this._rvVisa(null);
    }
    if (k._lagerChips) k._lagerChips.rita();
    if (k._lagerPanel) k._lagerPanel.omrita();
  }
  av() { return this.sla(false); }

  // golven syns bara utan tak (som Värmekartan)
  lyft() { const k = this.k; if (this.lyfte) return; this.lyfte = k._visning !== 1; if (this.lyfte) { k.visa("inomhus"); this.lyftNr = k._visningNr; } }
  tillbaka() { const k = this.k; if (this.lyfte && k._visningNr === this.lyftNr && k._visning === 1) k.visa("utomhus"); this.lyfte = false; }

  // ---------- ljuskällorna ----------
  _ljus() {
    const k = this.k;
    if (this.lage === "nu") return k._ljusKand && k._ljusPunkter ? k._ljusPunkter(k._ljusSt, k._ljusKand, null) : [];
    const vit = new THREE.Color(1, 0.86, 0.72), kand = [];   // 2700 K
    for (const G of k._glodL || []) {
      if (G.bara || k._arDold && k._arDold("lamp", G.ent)) continue;
      const p = G.L.meshes[0].position, x = G.L.c0.x + p.x, y = G.L.c0.y + p.y, z = G.L.c0.z + p.z, g0 = G.L.golv || 0;
      kand.push({ ent: G.ent, b: 1, golv: g0, pos: new THREE.Vector3(x, Math.min(y, g0 + 2.3) - (G.tak ? 0.2 : 0), z), farg: vit, br: 1, tak: G.tak, liten: y - g0 < 0.7 });
    }
    for (const u of k._ute || []) {   // vägglyktor och strålkastare; lister och slingor tar _ljusPunkter själv (via tillståndet nedan)
      if (!u.p || !u.p.length || u.p.length > 2 || /list|slinga/.test(u.stil || "") || k._arDold && k._arDold("lamp", u.ent[0])) continue;
      const q = u.p[0];
      kand.push({ ent: u.ent[0], b: 1, pos: new THREE.Vector3(q[0], Math.max(q[1], 0.3), q[2]).add(u.pts.position), farg: vit, br: 1, ute: true, kraft: /kall|vitvagg/.test(u.stil || ""), stil: u.stil });
    }
    for (const r of k._rum || []) {   // lampor utan eget föremål: rummets ljus i mitten (som kortet gör när de är tända)
      const utan = (r.ljus || []).filter((e) => !(k._lampM && (k._lampM.has(e) || (k._lampFm || []).some(([q]) => q === e))));
      if (!utan.length || !Array.isArray(r.box)) continue;
      const [x1, z1, x2, z2] = r.box, g0 = Number.isFinite(r.golv) ? r.golv : 0;
      kand.push({ ent: utan[0], b: Math.min(utan.length, 4), pos: new THREE.Vector3((x1 + x2) / 2, g0 + 1.9, (z1 + z2) / 2), farg: vit, br: 1, tak: true, liten: false, rum: true });   // b > 1 = flera lampor (flödet räknas × antal)
    }
    const allaPa = new Proxy({}, { get: (_, e) => (typeof e === "string" ? { state: "on", attributes: { brightness: 255 } } : undefined) });
    return k._ljusPunkter ? k._ljusPunkter(allaPa, kand, null) : [];
  }

  andrat(direkt) {
    if (!this.pa) return;
    const ljus = this._ljus();
    const nyckel = JSON.stringify([this.lage, ljus.map((l) => [l.ent, Math.round(l.flode), l.p.length, l.p[0]])]);
    if (nyckel === this.nyckel) return;
    this.nyckel = nyckel;
    clearTimeout(this.tid);
    this.tid = setTimeout(() => this._skicka(ljus), direkt ? 0 : 150);
  }

  _skicka(ljus) {
    const k = this.k;
    const rum = (k._rum || []).filter((r) => Array.isArray(r.box) && r.box.length === 4).map((r) => {
      const t = riktvarde(r.namn, r.id, this.egen, r.typ || r.rumtyp);
      return { id: r.id, namn: r.namn, box: r.box, golv: Number.isFinite(r.golv) ? r.golv : 0, rv: t.lx, typ: t.typ };
    });
    this._rumInfo = rum;
    this._uppsk = ljus.some((l) => l.uppskattat);
    const jl = ljus.map((l) => ({ ute: l.ute, p: l.p, flode: l.flode, I: intensitet(l), rum: l.rect ? rum.findIndex((r) => r.box[0] === l.rect[0] && r.box[1] === l.rect[1] && r.box[2] === l.rect[2] && r.box[3] === l.rect[3]) : -1 }));
    // "Som lamporna står nu": ett rum utan tänd lampa är släckt och bedöms inte (ingen färg, ingen skylt) – det är inget ljusproblem nu
    if (this.lage === "nu") { const tant = new Set(jl.filter((l) => !l.ute).map((l) => l.rum)); for (let i = 0; i < rum.length; i++) if (!tant.has(i)) { rum[i].slackt = true; rum[i].rv = 0; } }
    const zoner = [];
    for (const l of ljus) if (l.ute && l.p.length <= 2 && l.typ !== "list" && l.p[0][1] >= 0.8) {   // markspotar (träd) bedöms inte som gång/entré
      const t = UTE.find(([re]) => re.test(l.ent || "")) || [null, ...UTE_STD];
      zoner.push({ x: l.p[0][0], z: l.p[0][2], rv: t[2], typ: t[1] });
    }
    const kartor = [];
    if (rum.length) {
      const x1 = Math.min(...rum.map((r) => r.box[0])), z1 = Math.min(...rum.map((r) => r.box[1])), x2 = Math.max(...rum.map((r) => r.box[2])), z2 = Math.max(...rum.map((r) => r.box[3]));
      const steg = Math.max(0.2, Math.max(x2 - x1, z2 - z1) / 200);
      kartor.push({ id: "inne", inne: true, x0: x1, z0: z1, steg, nx: Math.ceil((x2 - x1) / steg), nz: Math.ceil((z2 - z1) / steg) });
    }
    if (zoner.length) {
      const m = ZON_R + 0.5, x1 = Math.min(...zoner.map((z) => z.x)) - m, z1 = Math.min(...zoner.map((z) => z.z)) - m, x2 = Math.max(...zoner.map((z) => z.x)) + m, z2 = Math.max(...zoner.map((z) => z.z)) + m;
      const steg = Math.max(0.4, Math.max(x2 - x1, z2 - z1) / 160);
      kartor.push({ id: "ute", inne: false, x0: x1, z0: z1, steg, nx: Math.ceil((x2 - x1) / steg), nz: Math.ceil((z2 - z1) / steg) });
    }
    this._antal = ljus.length;
    if (!ljus.length) { this.nr++; this._rensa(); this.res = null; this._visaTom(); return; }
    const job = { nr: ++this.nr, kartor, ljus: jl, rum: rum.map((r) => ({ box: r.box, golv: r.golv, rv: r.rv })), zoner };
    this._raknar(true); this._t0 = performance.now();
    if (this.w) this.w.postMessage(job);
    else { const r = raknaLux(job); r.nr = job.nr; this._klar(r); }
  }

  _klar(r) {
    if (r.nr !== this.nr || !this.pa || !this.k._scen) return;
    this.ms = Math.round(performance.now() - this._t0);
    this.res = r; this._raknar(false);
    this._rita(); this._etiketter(); this._sammanfatta(); this._behovVisa();
    this.k.setAttribute && this.k.setAttribute("data-ljusniva", "klar");
    if (this.k._ritaNu) this.k._ritaNu();
  }

  // ---------- bilden ----------
  _rita() {
    const k = this.k;
    for (const id of ["inne", "ute"]) {
      const K = this.res.kartor[id], M = this.mesh[id];
      if (!K) { if (M) M.visible = false; continue; }
      const P = id === "inne" ? 5 : 4, W = K.nx * P, H = K.nz * P;
      let m = M;
      if (!m || m.userData.W !== W || m.userData.H !== H || m.parent !== k._scen) {
        if (m) this._bort(m);
        const c = document.createElement("canvas"); c.width = W; c.height = H;
        const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.flipY = false;
        const geo = new THREE.PlaneGeometry(1, 1), uv = geo.attributes.uv;
        for (let q = 0; q < uv.count; q++) uv.setY(q, 1 - uv.getY(q));
        m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }));
        m.rotation.x = -Math.PI / 2; m.renderOrder = 4; m.name = "ljusniva_" + id; m.userData = { W, H, c };
        k._scen.add(m); this.mesh[id] = m;
      }
      const x = m.userData.c.getContext("2d"), img = x.createImageData(W, H), d = img.data;
      for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
        const c = K.cls[((py / P) | 0) * K.nx + ((px / P) | 0)], o = (py * W + px) * 4;
        if (c === 1) {   // för mörkt: kall blågrå med snedstreck
          const st = (px + py) % 10 < 3;
          d[o] = st ? 34 : 112; d[o + 1] = st ? 46 : 134; d[o + 2] = st ? 72 : 172; d[o + 3] = st ? 225 : 120;
        } else if (c === 3) {   // starkt: bärnsten med prickar
          const a = px % 8 - 4, b = py % 8 - 4, pr = a * a + b * b <= 3;
          d[o] = pr ? 255 : 214; d[o + 1] = pr ? 226 : 140; d[o + 2] = pr ? 160 : 40; d[o + 3] = pr ? 245 : 110;
        }
      }
      x.putImageData(img, 0, 0); m.material.map.needsUpdate = true;
      const golv = id === "inne" ? this._golvY() : 0;
      m.scale.set(K.nx * K.steg, K.nz * K.steg, 1);
      m.position.set(K.x0 + K.nx * K.steg / 2, golv + (id === "ute" ? 0.05 : 0.04), K.z0 + K.nz * K.steg / 2);
      m.visible = true;
    }
  }
  _golvY() { const g = (this._rumInfo || []).map((r) => r.golv).sort((a, b) => a - b); return g.length ? g[g.length >> 1] : 0; }

  _bedom(i) {
    const s = this.res.rum[i], r = this._rumInfo[i];
    if (!r || !(r.rv > 0) || !s.n) return null;
    if (s.median < MORKT * r.rv) return { ord: "för mörkt", c: 1 };
    if (s.morkt / s.n > 0.35) return { ord: "mörkt i delar", c: 1 };
    if (s.starkt / s.n > 0.2) return { ord: "starkt i delar", c: 3 };
    return { ord: "lagom", c: 2 };
  }
  _kortNamn(n) { return String(n || "").replace(/\s*\(.*\)\s*/, "").trim(); }

  _etiketter() {
    for (const sp of this.skyltar) { sp.removeFromParent(); sp.material.map.dispose(); sp.material.dispose(); }
    this.skyltar = [];
    const k = this.k, sett = new Set(), lista = [];
    this._rumInfo.forEach((r, i) => {
      const b = this._bedom(i), yta = (r.box[2] - r.box[0]) * (r.box[3] - r.box[1]), n = this._kortNamn(r.namn);
      if (!b || b.c === 2 || yta < 3 || sett.has(n)) return;   // bara avvikelser; små förråd och dubbletter får ingen skylt (färgen finns ändå)
      sett.add(n); lista.push({ r, b, n, yta });
    });
    this._fler = Math.max(0, lista.length - 8);
    for (const { r, b, n } of lista.sort((a, c) => c.yta - a.yta).slice(0, 8)) {   // högst 8 skyltar, största rummen först (resten står i rutan)
      const sp = textSkylt([`${n}: ${b.ord}`], { bredd: 420, hojd: 84, skala: 2.1, ram: b.c === 1 ? "#8fa7cf" : "#f2b45a" });
      sp.position.set((r.box[0] + r.box[2]) / 2, r.golv + 1.3, (r.box[1] + r.box[3]) / 2); sp.name = "ljusniva_skylt_" + r.id;
      k._scen.add(sp); this.skyltar.push(sp);
    }
  }

  // LJN-31: "här behövs ljus" – mörka rum och ungefär hur många lumen som saknas (bara med allt tänt, annars säger det inget om huset)
  behov() {
    const ut = [], sett = new Set();
    if (this.lage !== "max" || !this.res) return ut;
    this._rumInfo.forEach((r, i) => {
      const b = this._bedom(i), n = this._kortNamn(r.namn);
      if (!b || b.ord !== "för mörkt" || sett.has(n)) return;
      sett.add(n);
      const lm = (r.rv - this.res.rum[i].median) * (r.box[2] - r.box[0]) * (r.box[3] - r.box[1]) / 0.5;
      ut.push({ n, lm: Math.max(50, Math.round(lm / 50) * 50) });
    });
    return ut.sort((a, c) => c.lm - a.lm);
  }
  _behovVisa() {
    const el = this.box && this.box.querySelector(".sgln-bh"); if (!el) return;
    const l = this.behov(); el.hidden = !l.length;
    el.querySelector("summary").textContent = `Här behövs ljus (${l.length} rum)`;
    el.querySelector("ul").replaceChildren(...l.map((x) => Object.assign(document.createElement("li"), { textContent: `${x.n}: cirka ${x.lm.toLocaleString("sv-SE")} lm till` })));
  }

  _rensa() {
    for (const m of Object.values(this.mesh)) this._bort(m);
    this.mesh = {};
    for (const sp of this.skyltar) { sp.removeFromParent(); sp.material.map.dispose(); sp.material.dispose(); }
    this.skyltar = [];
    if (this.k._ritaNu) this.k._ritaNu();
  }
  _bort(m) { m.removeFromParent(); m.geometry.dispose(); m.material.map.dispose(); m.material.dispose(); }

  // ---------- rutan under bilden ----------
  _box() {
    const k = this.k, s = k.shadowRoot; if (!s) return;
    if (!s.querySelector("style[data-sgln]")) { const st = document.createElement("style"); st.dataset.sgln = ""; st.textContent = CSS; s.appendChild(st); }
    if (!this.box || !this.box.isConnected) {
      const el = (this.box = document.createElement("section"));
      el.className = "sgln"; el.setAttribute("aria-labelledby", "sgln-h");
      el.innerHTML = `<div class="sgln-topp"><h3 id="sgln-h">Ljusnivå</h3><button type="button" data-sgln="stang" aria-label="Sluta visa Ljusnivå">✕</button></div>
        <div class="sgln-val" role="group" aria-label="Jämför">
          <button type="button" data-sgln="nu" aria-pressed="true">Som lamporna står nu</button>
          <button type="button" data-sgln="max" aria-pressed="false">Allt tänt på max</button></div>
        <ul class="sgln-for" aria-label="Förklaring">
          <li><i class="m" aria-hidden="true"></i><span><b>För mörkt</b> – blågrå med snedstreck</span></li>
          <li><i class="l" aria-hidden="true"></i><span><b>Lagom</b> – ingen färg</span></li>
          <li><i class="s" aria-hidden="true"></i><span><b>Starkt</b> – bärnsten med prickar</span></li></ul>
        <p class="sgln-status" role="status" aria-live="polite"></p>
        <p class="sgln-tryck" role="status" aria-live="polite"></p>
        <details class="sgln-bh" hidden><summary></summary><ul></ul><small>Ungefärliga lumen: det som saknas upp till riktvärdet × golvytan / 0,5.</small></details>
        <div class="sgln-rv" role="group" aria-labelledby="sgln-rvt" hidden><span id="sgln-rvt"></span>
          <button type="button" data-sgln="rv-">−</button><output aria-live="polite"></output>
          <button type="button" data-sgln="rv+">+</button><button type="button" data-sgln="rv0">Standard</button></div>
        <p><small>Bara lampornas ljus räknas, inte dagsljuset. Riktvärden, inte krav; lumen är ofta uppskattat. Tryck på golvet för siffror.</small></p>`;
      el.addEventListener("click", (e) => {
        const b = e.target.closest("button[data-sgln]"); if (!b) return;
        const v = b.dataset.sgln;
        if (v.startsWith("rv")) { this._rvSteg(v); return; }
        if (v === "stang") { this.av(); const kn = k.shadowRoot.querySelector(".lgk"), t = kn && kn.offsetParent ? kn : k._canvas; if (t) t.focus({ preventScroll: true }); return; }
        if (v !== this.lage) { this.lage = v; for (const x of el.querySelectorAll(".sgln-val button")) x.setAttribute("aria-pressed", String(x.dataset.sgln === v)); this._tryckText(""); this._rvVisa(null); this.nyckel = ""; this.andrat(true); }
      });
      (s.querySelector(".ram") || s).appendChild(el);   // flytande ruta i bildens övre vänstra hörn (under Inne-knappen)
    }
    this.box.hidden = false;
  }
  _meddela(t) { const e = this.box && this.box.querySelector(".sgln-status"); if (e) e.textContent = t; }
  _tryckText(t) { const e = this.box && this.box.querySelector(".sgln-tryck"); if (e) e.textContent = t; }
  _raknar(ja) {
    if (!this.box) return;
    if (ja) { this.box.setAttribute("aria-busy", "true"); this._meddela("Räknar …"); this.k.setAttribute && this.k.setAttribute("data-ljusniva", "raknar"); }
    else this.box.removeAttribute("aria-busy");
  }
  _visaTom() {
    if (this.box) this.box.removeAttribute("aria-busy");
    this._meddela(this.lage === "nu" ? "Inga lampor tända – välj Allt tänt på max för att planera." : "Hittar inga lampor i modellen.");
    this.k.setAttribute && this.k.setAttribute("data-ljusniva", "tom");
  }
  _sammanfatta() {
    const morka = [], starka = [], sett = new Set(), slackt = new Set();
    this._rumInfo.forEach((r, i) => {
      const n = this._kortNamn(r.namn); if (r.slackt) { slackt.add(n); return; }
      const b = this._bedom(i); if (!b || sett.has(n)) return; sett.add(n);
      if (b.c === 1) morka.push(n); else if (b.c === 3) starka.push(n);
    });
    const del = [this.lage === "nu" ? "Som lamporna står nu:" : "Allt tänt på max:"];
    del.push(morka.length ? `för mörkt i ${morka.length} rum (${morka.join(", ")}).` : "inget rum är för mörkt.");
    if (starka.length) del.push(`Starkt i ${starka.join(", ")}.`);
    for (const n of sett) slackt.delete(n);
    if (slackt.size) del.push(`${slackt.size} rum är släckta och bedöms inte.`);
    const z = this.res.zon; if (z.n) del.push(z.morkt / z.n > 0.5 ? (this.lage === "nu" ? "Ute: mörkt runt de tända utelamporna." : "Ute: mörkt runt utelamporna.") : (this.lage === "nu" ? "Ute: lagom runt de tända utelamporna." : "Ute: lagom runt utelamporna."));
    this._meddela(del.join(" "));
  }

  // ---------- tryck på golvet → siffror ----------
  _tryckPa(pa) {
    const c = this.k._canvas; if (!c) return;
    if (!pa) { if (this._ner) { c.removeEventListener("pointerdown", this._ner); c.removeEventListener("pointerup", this._upp); } this._ner = null; return; }
    if (this._ner) return;
    let start = null;
    this._ner = (e) => { start = e.isPrimary ? { x: e.clientX, y: e.clientY, t: performance.now() } : null; };
    this._upp = (e) => { if (!start) return; const s = start; start = null; if (Math.hypot(e.clientX - s.x, e.clientY - s.y) < 8 && performance.now() - s.t < 600) this.las(e.clientX, e.clientY); };
    c.addEventListener("pointerdown", this._ner); c.addEventListener("pointerup", this._upp);
  }
  // klientkoordinater → text (returneras också, för prov)
  las(cx, cy) {
    const k = this.k; if (!this.res || !k._cam || !k._canvas) return "";
    const r = k._canvas.getBoundingClientRect(), ray = this._ray || (this._ray = new THREE.Raycaster());
    ray.setFromCamera(new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1), k._cam);
    const traff = (y) => { const p = new THREE.Vector3(); return ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -y), p) ? p : null; };
    const varde = (K, p) => { if (!K || !p) return null; const i = Math.floor((p.x - K.x0) / K.steg), j = Math.floor((p.z - K.z0) / K.steg); if (i < 0 || j < 0 || i >= K.nx || j >= K.nz) return null; const q = j * K.nx + i; return { lux: K.lux[q], rum: K.rum[q], cls: K.cls[q], rv: K.rv[q] }; };
    let v = varde(this.res.kartor.inne, traff(this._golvY())), ute = false;
    if (!v || v.rum < 0) { v = varde(this.res.kartor.ute, traff(0)); ute = true; }
    let t;
    if (!v) t = "Här bedöms ljuset inte (utanför rummen och utelampornas närhet).";
    else {
      const rv = ute ? null : this._rumInfo[v.rum];
      const ord = v.cls === 1 ? "för mörkt" : v.cls === 3 ? "starkt" : v.cls === 2 ? "lagom" : rv && rv.slackt ? "släckt, bedöms inte" : "bedöms inte";
      const n = ute ? "" : this._kortNamn(rv.namn), plats = ute ? (v.rum === -2 ? "ute nära en lampa" : "ute") : n + (rv.typ && rv.typ !== "rum" && !n.toLowerCase().includes(rv.typ) ? ` (${rv.typ})` : "");
      const riktv = ute ? (v.cls ? ` · riktvärde ${v.rv} lx` : "") : rv.rv > 0 ? ` · riktvärde ${rv.rv} lx` : "";
      t = `≈ ${avrunda(v.lux)} lx · ${plats}${riktv} · ${ord}${this._uppsk ? " · uppskattat" : ""}`;
    }
    this._tryckText(t);
    this._rvVisa(v && !ute ? this._rumInfo[v.rum] : null);
    return t;
  }

  // LJN-29: ändra rummets riktvärde (admin), sparas per rum-id
  _rvVisa(r) {
    const el = this.box && this.box.querySelector(".sgln-rv"); if (!el) return;
    const k = this.k, e = { ...this.egen }; if (r) delete e[r.id];
    const std = r && riktvarde(r.namn, "", e).lx;
    this._rvRum = r && k.arAdmin() && k._skriva && std ? r : null; el.hidden = !this._rvRum; if (!this._rvRum) return;
    const lx = riktvarde(r.namn, r.id, this.egen).lx, n = this._kortNamn(r.namn), q = (x) => el.querySelector(`[data-sgln="rv${x}"]`);
    el.firstChild.textContent = `Riktvärde för ${n}${lx !== std ? ` (standard ${std} lx)` : ""}:`;
    el.querySelector("output").textContent = `${lx} lx`;
    q("-").setAttribute("aria-label", `Sänk riktvärdet för ${n}`); q("-").disabled = lx <= RV_STEG[0];
    q("+").setAttribute("aria-label", `Höj riktvärdet för ${n}`); q("+").disabled = lx >= 1000;
    q("0").hidden = lx === std;
  }
  _rvSteg(v) {
    const r = this._rvRum; if (!r) return;
    const lx = riktvarde(r.namn, r.id, this.egen).lx, e = this.egen = { ...this.egen };
    if (v === "rv0") { delete e[r.id]; this.box.querySelector('[data-sgln="rv+"]').focus(); }
    else e[r.id] = v === "rv+" ? RV_STEG.find((x) => x > lx) || lx : RV_STEG.filter((x) => x < lx).pop() || lx;
    this._tryckText(""); this._rvVisa(r); this.nyckel = ""; this.andrat();
    clearTimeout(this._rvTid);
    this._rvTid = setTimeout(() => this.k._skriva("sg_riktvarden", e).then(() => this._tryckText(`Sparat: ${this._kortNamn(r.namn)} ${riktvarde(r.namn, r.id, e).lx} lx.`), () => this._tryckText("Kunde inte spara riktvärdet.")), 700);
  }

  stang() { this.sla(false); if (this.w) this.w.terminate(); if (this.box) this.box.remove(); }
}

// Lager-panelen och chippet anropar den här (modulen laddas först då)
export async function vaxla(k, pa) {
  if (!k._ljusniva) k._ljusniva = new Ljusniva(k);
  await k._ljusniva.sla(pa === undefined ? !k._ljusniva.pa : pa);
  return k._ljusniva.pa;
}
