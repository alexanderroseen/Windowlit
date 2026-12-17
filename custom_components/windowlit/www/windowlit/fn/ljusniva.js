// Lagret Ljusnivå (N9 L5, REGISTER LJN-15/21/26/29, ANALYS-LAMPLJUS-2026-12-10): varje yta mot rummets riktvärde (sg_riktvarden = { rumsid|typ: lx }).
// För mörkt = blågrå + snedstreck, Starkt = bärnsten + prickar (mönster, inte bara färg). Lux i Web Worker: E = I·h/d³ + studsljus; textur ritas om vid ändring.
import * as THREE from "../three.module.min.js";
import { textSign } from "../oversikt.js";

// riktvärden (lx), "riktvärden, inte krav". Ordningen spelar roll: första träffen på rummets namn gäller.
export const TARGET_VALUES = [
  [/garderob|klädkammare|förråd/i, "förvaring", 50],
  [/garage/i, "garage", 50],
  [/bastu/i, "sauna", 0],   // 0 = bedöms inte
  [/kök|^kok/i, "kök", 150],
  [/bad|dusch|wc|toa/i, "badrum", 200],
  [/tvätt/i, "tvättstuga", 200],
  [/trapp/i, "stairs", 100],
  [/kontor|arbets/i, "arbetsrum", 300],
  [/gym/i, "gym", 200],
  [/sov|kids|barn/i, "sovrum", 50],
  [/hall|entr|korridor|passage/i, "hold", 100],
  [/vardag|allrum|tv|relax|matsal/i, "vardagsrum", 100],
];
const RV_STD = ["room", 100];
const RV_STEP = [10, 20, 50, 75, 100, 150, 200, 300, 500, 750, 1000];
const OUTDOOR = [[/entr|ytterd|dorr|dörr|veranda|sken/i, "entré ute", 20], [/altan|terrass|dack|däck/i, "altan", 10]];
const OUTDOOR_STD = ["gång och uppfart", 5], ZONE_R = 4.5;
const IS_DARK = 0.4, STRONGLY = 6, STRONGLY_MIN = 500;   // under 40 % av riktvärdet (45 lx i en hall med riktvärde 100 är lagom, beslutet 2026-12-10) = för mörkt; över 6 × (minst 500 lx) = starkt

export function roundTo(lx) { return lx < 2.5 ? "under 5" : lx < 50 ? String(Math.round(lx / 5) * 5) : (Math.round(lx / 10) * 10).toLocaleString(globalThis.sgLoc || "sv-SE"); }
export function targetValue(nameLabel, id, own, type) {   // typ = rummets egen typ (modell/HA) – går före namnförslaget; sparat värde per rum/typ går före båda
  const t = (type && TARGET_VALUES.find((r) => r[1] === String(type).toLowerCase())) || TARGET_VALUES.find(([re]) => re.test(nameLabel || "")) || [null, ...RV_STD];
  const lx = own && Number.isFinite(+own[id]) ? +own[id] : own && Number.isFinite(+own[t[1]]) ? +own[t[1]] : t[2];
  return { type: t[1], lx };
}

// ren funktion, körs i workern eller på huvudtråden
function tallyLux(job) {
  const R = job.room, out = {}, stat = R.map(() => ({ n: 0, isDark: 0, strongly: 0, lux: [] }));
  const within = (b, x, z) => x >= b[0] && x <= b[2] && z >= b[1] && z <= b[3];
  for (const k of job.maps) {
    const { x0, z0, step, nx, nz, indoor } = k, n = nx * nz;
    const lux = new Float32Array(n), room = new Int16Array(n).fill(-1), rv = new Float32Array(n), cls = new Uint8Array(n);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const x = x0 + (i + 0.5) * step, z = z0 + (j + 0.5) * step, q = j * nx + i;
      let r = -1; for (let a = 0; a < R.length; a++) if (within(R[a].box, x, z)) { r = a; break; }
      if (indoor) { if (r >= 0) { room[q] = r; rv[q] = R[r].rv; } continue; }
      if (r >= 0) { room[q] = -3; continue; }   // ute-kartan hoppar över husets rum
      let bestOf = 1e9;
      for (const Z of job.zones) { const d = Math.hypot(x - Z.x, z - Z.z); if (d < ZONE_R && d < bestOf) { bestOf = d; rv[q] = Z.rv; room[q] = -2; } }
    }
    for (const L of job.light) {
      if (L.outdoor === !!indoor) continue;
      const I = L.I / L.p.length;
      for (const p of L.p) {
        const rad = Math.min(indoor ? 9 : 14, Math.sqrt(I / 0.5));   // bara så långt bidraget är minst 0,5 lx
        const i1 = Math.max(0, Math.floor((p[0] - rad - x0) / step)), i2 = Math.min(nx - 1, Math.ceil((p[0] + rad - x0) / step));
        const j1 = Math.max(0, Math.floor((p[2] - rad - z0) / step)), j2 = Math.min(nz - 1, Math.ceil((p[2] + rad - z0) / step));
        for (let j = j1; j <= j2; j++) for (let i = i1; i <= i2; i++) {
          const q = j * nx + i, r = room[q];
          if (indoor ? r < 0 || L.room >= 0 && r !== L.room : r === -3) continue;   // innelampor lyser bara i sitt rum
          const x = x0 + (i + 0.5) * step, z = z0 + (j + 0.5) * step, h = Math.max(0.25, p[1] - (indoor ? R[r].floor : 0));
          const dx = x - p[0], dz = z - p[2], d2 = dx * dx + dz * dz + h * h;
          lux[q] += I * h / (d2 * Math.sqrt(d2));
        }
      }
    }
    if (indoor) {   // studsljus: jämnt över rummet
      const fl = R.map(() => 0);
      for (const L of job.light) if (!L.outdoor && L.room >= 0) fl[L.room] += L.stream;
      const ind = R.map((r, a) => 0.3 * fl[a] / Math.max(1, (r.box[2] - r.box[0]) * (r.box[3] - r.box[1])));
      for (let q = 0; q < n; q++) if (room[q] >= 0) lux[q] += ind[room[q]];
    }
    for (let q = 0; q < n; q++) {
      if (!(rv[q] > 0)) continue;
      const v = lux[q], c = v < IS_DARK * rv[q] ? 1 : v > Math.max(STRONGLY * rv[q], STRONGLY_MIN) ? 3 : 2;
      cls[q] = c;
      if (indoor) { const s = stat[room[q]]; s.n++; if (c === 1) s.isDark++; if (c === 3) s.strongly++; s.lux.push(v); }
    }
    out[k.id] = { id: k.id, x0, z0, step, nx, nz, lux, cls, room, rv };
  }
  const roomStat = stat.map((s) => { s.lux.sort((a, b) => a - b); return { n: s.n, isDark: s.isDark, strongly: s.strongly, median: s.lux.length ? s.lux[s.lux.length >> 1] : 0 }; });
  const zoneStat = { n: 0, isDark: 0 };
  if (out.outdoor) { const u = out.outdoor; for (let q = 0; q < u.cls.length; q++) if (u.cls[q]) { zoneStat.n++; if (u.cls[q] === 1) zoneStat.isDark++; } }
  return { maps: out, room: roomStat, zone: zoneStat };
}
const WORKER_CODE = `const ZONE_R=${ZONE_R},IS_DARK=${IS_DARK},STRONGLY=${STRONGLY},STRONGLY_MIN=${STRONGLY_MIN};\n${tallyLux.toString()}\nonmessage=(e)=>{const r=tallyLux(e.data);r.nr=e.data.nr;postMessage(r)};`;

// rymdvinkel för lux: tak och lister lyser nedåt/utåt; smala spotar räknas som minst 120° eftersom riktningen inte är känd i kartan
function intensity(L) {
  const v = L.roof ? 180 : Math.max(120, Math.min(360, L.angle || 180)), th = v * Math.PI / 180;
  return L.stream / (th >= 2 * Math.PI ? 4 * Math.PI : 2 * Math.PI * (1 - Math.cos(th / 2)));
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
@media (prefers-color-scheme: light){:host(:not([data-tema=isDark])) .sgln{background:var(--sg-yta-panel,#fff);color:var(--sg-text,#1a1f2b);border-color:var(--sg-kant,#9aa3b5)}}
`;

export class LightLevel {
  constructor(k) {
    this.k = k; this.turnedOn = false; this.modeKey = "now"; this.nr = 0; this.keyName = ""; this.mesh = {}; this.signs = []; this.res = null; this.time = null;
    try { this.w = new Worker(URL.createObjectURL(new Blob([WORKER_CODE], { type: "text/javascript" }))); this.w.onmessage = (e) => this._done(e.data); }
    catch (e) { this.w = null; }
  }

  // ---------- på/av ----------
  async strike(turnedOn) {
    if (turnedOn === this.turnedOn) return;
    this.turnedOn = turnedOn;
    const k = this.k;
    if (turnedOn) {
      const kl = k._fn && k._fn.activeOnes && k._fn.activeOnes.get("climate"); if (kl && kl.mapData) kl.assignMap(false);   // en golvkarta i taget
      if (this.own === undefined && k._readOut) { try { const v = await k._readOut("sg_riktvarden"); this.own = v && typeof v === "object" ? v : null; } catch (e) { this.own = null; } }
      this._box(); this.lift(); this._pressOn(true);
      this.keyName = ""; this.modified(true);
    } else {
      clearTimeout(this.time); this.nr++; this._clear(); this._pressOn(false); this.returnTo();
      if (this.box) this.box.hidden = true;
      this._notify(""); this._pressText(""); this._rvShow(null);
    }
    if (k._layerChips) k._layerChips.draw();
    if (k._layerPanel) k._layerPanel.redraw();
  }
  of() { return this.strike(false); }

  // golven syns bara utan tak (som Värmekartan)
  lift() { const k = this.k; if (this.lifted) return; this.lifted = k._displayMode !== 1; if (this.lifted) { k.show("inomhus"); this.liftNr = k._displayModeNr; } }
  returnTo() { const k = this.k; if (this.lifted && k._displayModeNr === this.liftNr && k._displayMode === 1) k.show("utomhus"); this.lifted = false; }

  // ---------- ljuskällorna ----------
  _light() {
    const k = this.k;
    if (this.modeKey === "now") return k._lightKnown && k._lightPoints ? k._lightPoints(k._lightSt, k._lightKnown, null) : [];
    const white = new THREE.Color(1, 0.86, 0.72), known = [];   // 2700 K
    for (const G of k._glowL || []) {
      if (G.only || k._isHidden && k._isHidden("lamp", G.ent)) continue;
      const p = G.L.meshes[0].position, x = G.L.c0.x + p.x, y = G.L.c0.y + p.y, z = G.L.c0.z + p.z, g0 = G.L.floor || 0;
      known.push({ ent: G.ent, b: 1, floor: g0, pos: new THREE.Vector3(x, Math.min(y, g0 + 2.3) - (G.roof ? 0.2 : 0), z), colour: white, br: 1, roof: G.roof, small: y - g0 < 0.7 });
    }
    for (const u of k._outdoor || []) {   // vägglyktor och strålkastare; lister och slingor tar _ljusPunkter själv (via tillståndet nedan)
      if (!u.p || !u.p.length || u.p.length > 2 || /list|slinga/.test(u.style || "") || k._isHidden && k._isHidden("lamp", u.ent[0])) continue;
      const q = u.p[0];
      known.push({ ent: u.ent[0], b: 1, pos: new THREE.Vector3(q[0], Math.max(q[1], 0.3), q[2]).add(u.pts.position), colour: white, br: 1, outdoor: true, force: /kall|vitvagg/.test(u.style || ""), style: u.style });
    }
    for (const r of k._room || []) {   // lampor utan eget föremål: rummets ljus i mitten (som kortet gör när de är tända)
      const without = (r.light || []).filter((e) => !(k._lampM && (k._lampM.has(e) || (k._lampFm || []).some(([q]) => q === e))));
      if (!without.length || !Array.isArray(r.box)) continue;
      const [x1, z1, x2, z2] = r.box, g0 = Number.isFinite(r.floor) ? r.floor : 0;
      known.push({ ent: without[0], b: Math.min(without.length, 4), pos: new THREE.Vector3((x1 + x2) / 2, g0 + 1.9, (z1 + z2) / 2), colour: white, br: 1, roof: true, small: false, room: true });   // b > 1 = flera lampor (flödet räknas × antal)
    }
    const allOn = new Proxy({}, { get: (_, e) => (typeof e === "string" ? { state: "on", attributes: { brightness: 255 } } : undefined) });
    return k._lightPoints ? k._lightPoints(allOn, known, null) : [];
  }

  modified(direct) {
    if (!this.turnedOn) return;
    const light = this._light();
    const keyName = JSON.stringify([this.modeKey, light.map((l) => [l.ent, Math.round(l.stream), l.p.length, l.p[0]])]);
    if (keyName === this.keyName) return;
    this.keyName = keyName;
    clearTimeout(this.time);
    this.time = setTimeout(() => this._send(light), direct ? 0 : 150);
  }

  _send(light) {
    const k = this.k;
    const room = (k._room || []).filter((r) => Array.isArray(r.box) && r.box.length === 4).map((r) => {
      const t = targetValue(r.nameLabel, r.id, this.own, r.type || r.roomType);
      return { id: r.id, nameLabel: r.nameLabel, box: r.box, floor: Number.isFinite(r.floor) ? r.floor : 0, rv: t.lx, type: t.type };
    });
    this._roomInfo = room;
    this._estimate = light.some((l) => l.estimated);
    const jl = light.map((l) => ({ outdoor: l.outdoor, p: l.p, stream: l.stream, I: intensity(l), room: l.rect ? room.findIndex((r) => r.box[0] === l.rect[0] && r.box[1] === l.rect[1] && r.box[2] === l.rect[2] && r.box[3] === l.rect[3]) : -1 }));
    // "Som lamporna står nu": ett rum utan tänd lampa är släckt och bedöms inte (ingen färg, ingen skylt) – det är inget ljusproblem nu
    if (this.modeKey === "now") { const isOn = new Set(jl.filter((l) => !l.outdoor).map((l) => l.room)); for (let i = 0; i < room.length; i++) if (!isOn.has(i)) { room[i].turnedOff = true; room[i].rv = 0; } }
    const zones = [];
    for (const l of light) if (l.outdoor && l.p.length <= 2 && l.type !== "list" && l.p[0][1] >= 0.8) {   // markspotar (träd) bedöms inte som gång/entré
      const t = OUTDOOR.find(([re]) => re.test(l.ent || "")) || [null, ...OUTDOOR_STD];
      zones.push({ x: l.p[0][0], z: l.p[0][2], rv: t[2], type: t[1] });
    }
    const maps = [];
    if (room.length) {
      const x1 = Math.min(...room.map((r) => r.box[0])), z1 = Math.min(...room.map((r) => r.box[1])), x2 = Math.max(...room.map((r) => r.box[2])), z2 = Math.max(...room.map((r) => r.box[3]));
      const step = Math.max(0.2, Math.max(x2 - x1, z2 - z1) / 200);
      maps.push({ id: "indoor", indoor: true, x0: x1, z0: z1, step, nx: Math.ceil((x2 - x1) / step), nz: Math.ceil((z2 - z1) / step) });
    }
    if (zones.length) {
      const m = ZONE_R + 0.5, x1 = Math.min(...zones.map((z) => z.x)) - m, z1 = Math.min(...zones.map((z) => z.z)) - m, x2 = Math.max(...zones.map((z) => z.x)) + m, z2 = Math.max(...zones.map((z) => z.z)) + m;
      const step = Math.max(0.4, Math.max(x2 - x1, z2 - z1) / 160);
      maps.push({ id: "outdoor", indoor: false, x0: x1, z0: z1, step, nx: Math.ceil((x2 - x1) / step), nz: Math.ceil((z2 - z1) / step) });
    }
    this._count = light.length;
    if (!light.length) { this.nr++; this._clear(); this.res = null; this._showEmpty(); return; }
    const job = { nr: ++this.nr, maps, light: jl, room: room.map((r) => ({ box: r.box, floor: r.floor, rv: r.rv })), zones };
    this._counts(true); this._t0 = performance.now();
    if (this.w) this.w.postMessage(job);
    else { const r = tallyLux(job); r.nr = job.nr; this._done(r); }
  }

  _done(r) {
    if (r.nr !== this.nr || !this.turnedOn || !this.k._scen) return;
    this.ms = Math.round(performance.now() - this._t0);
    this.res = r; this._counts(false);
    this._draw(); this._labels(); this._summarize(); this._needShow();
    this.k.setAttribute && this.k.setAttribute("data-ljusniva", "klar");
    if (this.k._drawNow) this.k._drawNow();
  }

  // ---------- bilden ----------
  _draw() {
    const k = this.k;
    for (const id of ["indoor", "outdoor"]) {
      const K = this.res.maps[id], M = this.mesh[id];
      if (!K) { if (M) M.visible = false; continue; }
      const P = id === "indoor" ? 5 : 4, W = K.nx * P, H = K.nz * P;
      let m = M;
      if (!m || m.userData.W !== W || m.userData.H !== H || m.parent !== k._scen) {
        if (m) this._away(m);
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
      const floor = id === "indoor" ? this._floorY() : 0;
      m.scale.set(K.nx * K.step, K.nz * K.step, 1);
      m.position.set(K.x0 + K.nx * K.step / 2, floor + (id === "outdoor" ? 0.05 : 0.04), K.z0 + K.nz * K.step / 2);
      m.visible = true;
    }
  }
  _floorY() { const g = (this._roomInfo || []).map((r) => r.floor).sort((a, b) => a - b); return g.length ? g[g.length >> 1] : 0; }

  _assess(i) {
    const s = this.res.room[i], r = this._roomInfo[i];
    if (!r || !(r.rv > 0) || !s.n) return null;
    if (s.median < IS_DARK * r.rv) return { word: "för mörkt", c: 1 };
    if (s.isDark / s.n > 0.35) return { word: "mörkt i delar", c: 1 };
    if (s.strongly / s.n > 0.2) return { word: "starkt i delar", c: 3 };
    return { word: "lagom", c: 2 };
  }
  _cardName(n) { return String(n || "").replace(/\s*\(.*\)\s*/, "").trim(); }

  _labels() {
    for (const sp of this.signs) { sp.removeFromParent(); sp.material.map.dispose(); sp.material.dispose(); }
    this.signs = [];
    const k = this.k, sett = new Set(), itemList = [];
    this._roomInfo.forEach((r, i) => {
      const b = this._assess(i), surface = (r.box[2] - r.box[0]) * (r.box[3] - r.box[1]), n = this._cardName(r.nameLabel);
      if (!b || b.c === 2 || surface < 3 || sett.has(n)) return;   // bara avvikelser; små förråd och dubbletter får ingen skylt (färgen finns ändå)
      sett.add(n); itemList.push({ r, b, n, surface });
    });
    this._multi = Math.max(0, itemList.length - 8);
    for (const { r, b, n } of itemList.sort((a, c) => c.surface - a.surface).slice(0, 8)) {   // högst 8 skyltar, största rummen först (resten står i rutan)
      const sp = textSign([`${n}: ${b.word}`], { width: 420, height: 84, scale: 2.1, frame: b.c === 1 ? "#8fa7cf" : "#f2b45a" });
      sp.position.set((r.box[0] + r.box[2]) / 2, r.floor + 1.3, (r.box[1] + r.box[3]) / 2); sp.name = "ljusniva_skylt_" + r.id;
      k._scen.add(sp); this.signs.push(sp);
    }
  }

  // LJN-31: "här behövs ljus" – mörka rum och ungefär hur många lumen som saknas (bara med allt tänt, annars säger det inget om huset)
  need() {
    const out = [], sett = new Set();
    if (this.modeKey !== "max" || !this.res) return out;
    this._roomInfo.forEach((r, i) => {
      const b = this._assess(i), n = this._cardName(r.nameLabel);
      if (!b || b.word !== "för mörkt" || sett.has(n)) return;
      sett.add(n);
      const lm = (r.rv - this.res.room[i].median) * (r.box[2] - r.box[0]) * (r.box[3] - r.box[1]) / 0.5;
      out.push({ n, lm: Math.max(50, Math.round(lm / 50) * 50) });
    });
    return out.sort((a, c) => c.lm - a.lm);
  }
  _needShow() {
    const el = this.box && this.box.querySelector(".sgln-bh"); if (!el) return;
    const l = this.need(); el.hidden = !l.length;
    el.querySelector("summary").textContent = `Här behövs ljus (${l.length} rum)`;
    el.querySelector("ul").replaceChildren(...l.map((x) => Object.assign(document.createElement("li"), { textContent: `${x.n}: cirka ${x.lm.toLocaleString(globalThis.sgLoc || "sv-SE")} lm till` })));
  }

  _clear() {
    for (const m of Object.values(this.mesh)) this._away(m);
    this.mesh = {};
    for (const sp of this.signs) { sp.removeFromParent(); sp.material.map.dispose(); sp.material.dispose(); }
    this.signs = [];
    if (this.k._drawNow) this.k._drawNow();
  }
  _away(m) { m.removeFromParent(); m.geometry.dispose(); m.material.map.dispose(); m.material.dispose(); }

  // ---------- rutan under bilden ----------
  _box() {
    const k = this.k, s = k.shadowRoot; if (!s) return;
    if (!s.querySelector("style[data-sgln]")) { const st = document.createElement("style"); st.dataset.sgln = ""; st.textContent = CSS; s.appendChild(st); }
    if (!this.box || !this.box.isConnected) {
      const el = (this.box = document.createElement("section"));
      el.className = "sgln"; el.setAttribute("aria-labelledby", "sgln-h");
      el.innerHTML = `<div class="sgln-topp"><h3 id="sgln-h">Ljusnivå</h3><button type="button" data-sgln="close" aria-label="Sluta visa Ljusnivå">✕</button></div>
        <div class="sgln-val" role="group" aria-label="Jämför">
          <button type="button" data-sgln="now" aria-pressed="true">Som lamporna står nu</button>
          <button type="button" data-sgln="max" aria-pressed="false">Allt tänt på max</button></div>
        <ul class="sgln-for" aria-label="Förklaring">
          <li><i class="m" aria-hidden="true"></i><span><b>För mörkt</b> – blågrå med snedstreck</span></li>
          <li><i class="l" aria-hidden="true"></i><span><b>Lagom</b> – ingen färg</span></li>
          <li><i class="s" aria-hidden="true"></i><span><b>Starkt</b> – bärnsten med prickar</span></li></ul>
        <p class="sgln-status" role="status" aria-live="polite"></p>
        <p class="sgln-tryck" role="status" aria-live="polite"></p>
        <details class="sgln-bh" hidden><summary></summary><ul></ul><small>Ungefärliga lumen: det som saknas upp till riktvärdet × golvytan / 0,5.</small></details>
        <div class="sgln-rv" role="group" aria-labelledby="sgln-rvt" hidden><span id="sgln-rvt"></span>
          <button type="button" data-sgln="rv-" aria-label="Sänk riktvärdet">−</button><output aria-live="polite"></output>
          <button type="button" data-sgln="rv+" aria-label="Höj riktvärdet">+</button><button type="button" data-sgln="rv0">Standard</button></div>
        <p><small>Bara lampornas ljus räknas, inte dagsljuset. Riktvärden, inte krav; lumen är ofta uppskattat. Tryck på golvet för siffror.</small></p>`;
      el.addEventListener("click", (e) => {
        const b = e.target.closest("button[data-sgln]"); if (!b) return;
        const v = b.dataset.sgln;
        if (v.startsWith("rv")) { this._rvStep(v); return; }
        if (v === "close") { this.of(); const kn = k.shadowRoot.querySelector(".lgk"), t = kn && kn.offsetParent ? kn : k._canvas; if (t) t.focus({ preventScroll: true }); return; }
        if (v !== this.modeKey) { this.modeKey = v; for (const x of el.querySelectorAll(".sgln-val button")) x.setAttribute("aria-pressed", String(x.dataset.sgln === v)); this._pressText(""); this._rvShow(null); this.keyName = ""; this.modified(true); }
      });
      (s.querySelector(".ram") || s).appendChild(el);   // flytande ruta i bildens övre vänstra hörn (under Inne-knappen)
    }
    this.box.hidden = false;
  }
  _notify(t) { const e = this.box && this.box.querySelector(".sgln-status"); if (e) e.textContent = t; }
  _pressText(t) { const e = this.box && this.box.querySelector(".sgln-tryck"); if (e) e.textContent = t; }
  _counts(ja) {
    if (!this.box) return;
    if (ja) { this.box.setAttribute("aria-busy", "true"); this._notify("Räknar …"); this.k.setAttribute && this.k.setAttribute("data-ljusniva", "raknar"); }
    else this.box.removeAttribute("aria-busy");
  }
  _showEmpty() {
    if (this.box) this.box.removeAttribute("aria-busy");
    this._notify(this.modeKey === "now" ? "Inga lampor tända – välj Allt tänt på max för att planera." : "Hittar inga lampor i modellen.");
    this.k.setAttribute && this.k.setAttribute("data-ljusniva", "tom");
  }
  _summarize() {
    const darken = [], strong = [], sett = new Set(), turnedOff = new Set();
    this._roomInfo.forEach((r, i) => {
      const n = this._cardName(r.nameLabel); if (r.turnedOff) { turnedOff.add(n); return; }
      const b = this._assess(i); if (!b || sett.has(n)) return; sett.add(n);
      if (b.c === 1) darken.push(n); else if (b.c === 3) strong.push(n);
    });
    const part = [this.modeKey === "now" ? "Som lamporna står nu:" : "Allt tänt på max:"];
    part.push(darken.length ? `för mörkt i ${darken.length} rum (${darken.join(", ")}).` : "inget rum är för mörkt.");
    if (strong.length) part.push(`Starkt i ${strong.join(", ")}.`);
    for (const n of sett) turnedOff.delete(n);
    if (turnedOff.size) part.push(`${turnedOff.size} rum är släckta och bedöms inte.`);
    const z = this.res.zone; if (z.n) part.push(z.isDark / z.n > 0.5 ? (this.modeKey === "now" ? "Ute: mörkt runt de tända utelamporna." : "Ute: mörkt runt utelamporna.") : (this.modeKey === "now" ? "Ute: lagom runt de tända utelamporna." : "Ute: lagom runt utelamporna."));
    this._notify(part.join(" "));
  }

  // ---------- tryck på golvet → siffror ----------
  _pressOn(turnedOn) {
    const c = this.k._canvas; if (!c) return;
    if (!turnedOn) { if (this._downward) { c.removeEventListener("pointerdown", this._downward); c.removeEventListener("pointerup", this._up); } this._downward = null; return; }
    if (this._downward) return;
    let start = null;
    this._downward = (e) => { start = e.isPrimary ? { x: e.clientX, y: e.clientY, t: performance.now() } : null; };
    this._up = (e) => { if (!start) return; const s = start; start = null; if (Math.hypot(e.clientX - s.x, e.clientY - s.y) < 8 && performance.now() - s.t < 600) this.read(e.clientX, e.clientY); };
    c.addEventListener("pointerdown", this._downward); c.addEventListener("pointerup", this._up);
  }
  // klientkoordinater → text (returneras också, för prov)
  read(cx, cy) {
    const k = this.k; if (!this.res || !k._cam || !k._canvas) return "";
    const r = k._canvas.getBoundingClientRect(), ray = this._ray || (this._ray = new THREE.Raycaster());
    ray.setFromCamera(new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1), k._cam);
    const hit = (y) => { const p = new THREE.Vector3(); return ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -y), p) ? p : null; };
    const varde = (K, p) => { if (!K || !p) return null; const i = Math.floor((p.x - K.x0) / K.step), j = Math.floor((p.z - K.z0) / K.step); if (i < 0 || j < 0 || i >= K.nx || j >= K.nz) return null; const q = j * K.nx + i; return { lux: K.lux[q], room: K.room[q], cls: K.cls[q], rv: K.rv[q] }; };
    let v = varde(this.res.maps.indoor, hit(this._floorY())), outdoor = false;
    if (!v || v.room < 0) { v = varde(this.res.maps.outdoor, hit(0)); outdoor = true; }
    let t;
    if (!v) t = "Här bedöms ljuset inte (utanför rummen och utelampornas närhet).";
    else {
      const rv = outdoor ? null : this._roomInfo[v.room];
      const word = v.cls === 1 ? "för mörkt" : v.cls === 3 ? "strongly" : v.cls === 2 ? "lagom" : rv && rv.turnedOff ? "släckt, bedöms inte" : "bedöms inte";
      const n = outdoor ? "" : this._cardName(rv.nameLabel), place = outdoor ? (v.room === -2 ? "ute nära en lampa" : "outdoor") : n + (rv.type && rv.type !== "room" && !n.toLowerCase().includes(rv.type) ? ` (${rv.type})` : "");
      const targetVal = outdoor ? (v.cls ? ` · riktvärde ${v.rv} lx` : "") : rv.rv > 0 ? ` · riktvärde ${rv.rv} lx` : "";
      t = `≈ ${roundTo(v.lux)} lx · ${place}${targetVal} · ${word}${this._estimate ? " · uppskattat" : ""}`;
    }
    this._pressText(t);
    this._rvShow(v && !outdoor ? this._roomInfo[v.room] : null);
    return t;
  }

  // LJN-29: ändra rummets riktvärde (admin), sparas per rum-id
  _rvShow(r) {
    const el = this.box && this.box.querySelector(".sgln-rv"); if (!el) return;
    const k = this.k, e = { ...this.own }; if (r) delete e[r.id];
    const std = r && targetValue(r.nameLabel, "", e).lx;
    this._rvRoom = r && k.isAdmin() && k._writeTo && std ? r : null; el.hidden = !this._rvRoom; if (!this._rvRoom) return;
    const lx = targetValue(r.nameLabel, r.id, this.own).lx, n = this._cardName(r.nameLabel), q = (x) => el.querySelector(`[data-sgln="rv${x}"]`);
    el.firstChild.textContent = `Riktvärde för ${n}${lx !== std ? ` (standard ${std} lx)` : ""}:`;
    el.querySelector("output").textContent = `${lx} lx`;
    q("-").setAttribute("aria-label", `Sänk riktvärdet för ${n}`); q("-").disabled = lx <= RV_STEP[0];
    q("+").setAttribute("aria-label", `Höj riktvärdet för ${n}`); q("+").disabled = lx >= 1000;
    q("0").hidden = lx === std;
  }
  _rvStep(v) {
    const r = this._rvRoom; if (!r) return;
    const lx = targetValue(r.nameLabel, r.id, this.own).lx, e = this.own = { ...this.own };
    if (v === "rv0") { delete e[r.id]; this.box.querySelector('[data-sgln="rv+"]').focus(); }
    else e[r.id] = v === "rv+" ? RV_STEP.find((x) => x > lx) || lx : RV_STEP.filter((x) => x < lx).pop() || lx;
    this._pressText(""); this._rvShow(r); this.keyName = ""; this.modified();
    clearTimeout(this._rvTime);
    this._rvTime = setTimeout(() => this.k._writeTo("sg_riktvarden", e).then(() => this._pressText(`Sparat: ${this._cardName(r.nameLabel)} ${targetValue(r.nameLabel, r.id, e).lx} lx.`), () => this._pressText("Kunde inte spara riktvärdet.")), 700);
  }

  close() { this.strike(false); if (this.w) this.w.terminate(); if (this.box) this.box.remove(); }
}

// Lager-panelen och chippet anropar den här (modulen laddas först då)
export async function toggle(k, turnedOn) {
  if (!k._lightLevel) k._lightLevel = new LightLevel(k);
  await k._lightLevel.strike(turnedOn === undefined ? !k._lightLevel.turnedOn : turnedOn);
  return k._lightLevel.turnedOn;
}
