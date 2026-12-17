// Tomtgränsen (beställning 2026-12-06, SL-14): fastighetsgränsen på marken, gränsrör i hörnen och ett streckat fält över allt som
// ligger utanför tomten. Föremål ur husmodellen (hus.json objekt) som helt eller delvis står utanför får en skylt och står i listan
// i översikten. Inget läses från eller skickas till HA.
import { button, THREE, esc, number, textSign, release, cloth } from "../oversikt.js";

// Gränsen, källorna och jämförelselinjerna kommer ur husdatan (hus.json: tomtgrans, tomtgrans_jamfor, tomtgrans_kallor,
// tomtgrans_not; originalhusets källor i hus/tomtlinje.py). Ett ritat hus har bara gränsen. Saknas den finns inget lager.
let LIMIT = [];
const NAME = { playhouse: "Lekstugan", woodshed: "Vedförrådet", trampoline: "Studsmattan", shed: "Förrådet", swing: "Gungan", planter: "Odlingslådan",
  trellis: "Spaljén", sandbox: "Sandlådan", outdoorKitchen: "Uteköket", tree: "Träd", thuja: "Tujorna", hotTub: "Spabadet", parasol: "Parasollet",
  steppingStone: "Stigplattorna", manholeCover: "Brunnslocket", cableBox: "Elskåpet", mailbox: "Brevlådan", navimow: "Klipparens station", car: "Bilen" };
const ROOF_PART = /_(tak|takfot|vindskiva|udd|gavel|nock)/;
const MIN_M = 0.15, MIN_SHARE = 0.04;     // räknas som utanför: minst 15 cm och 4 % av ytan
const noneHit = () => {};
const ICON = `<svg class="ovi" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M3 5.5 9 3l6 2.5L21 3v15.5L15 21l-6-2.5L3 21zm2 1.3v11.1l3-1.2V5.6zm5-1.2v11.1l4 1.7V7.3zm6 1.7v11.1l3-1.2V5.6z"/></svg>`;

function indoor(x, z, P = LIMIT) {
  let s = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const [xi, zi] = P[i], [xj, zj] = P[j];
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) s = !s;
  }
  return s;
}
function distance(x, z, P = LIMIT) {
  let b = Infinity;
  for (let i = 0; i < P.length; i++) {
    const [ax, az] = P[i], [cx, cz] = P[(i + 1) % P.length], dx = cx - ax, dz = cz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    b = Math.min(b, Math.hypot(x - ax - t * dx, z - az - t * dz));
  }
  return b;
}
export function surface(P = LIMIT) { let s = 0; for (let i = 0; i < P.length; i++) { const [a, b] = P[i], [c, d] = P[(i + 1) % P.length]; s += a * d - b * c; } return Math.abs(s) / 2; }

// föremålen ur hus.json: per namnprefix andel av ytan utanför, längsta avstånd utanför gränsen, mitten av det som är utanför och höjden
// Föremålen grupperas per namnprefix OCH läge (delar närmare än 3 m = samma föremål), så att varje träd blir eget och en felnamngiven
// del långt bort inte drar skylten. Delar som står i grannens byggnader (objekt "granne*") räknas inte – de är grannens.
function frames(object) {
  const out = [];
  for (const o of object || []) {
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity, y1 = -Infinity;
    for (const d of o.d || []) for (let i = 0; i < d.p.length; i += 3) {
      const x = d.p[i] / 100, y = d.p[i + 1] / 100, z = d.p[i + 2] / 100;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; if (y > y1) y1 = y;
    }
    if (Number.isFinite(x0)) out.push({ n: String(o.n), pre: String(o.n).split("_")[0], x0, x1, z0, z1, y1 });
  }
  return out;
}
export function outsideOf(object, P) {
  if (P) LIMIT = P;
  const alla = frames(object), theNeighbour = alla.filter((r) => r.pre === "neighbour");
  const iTheNeighbour = (r) => theNeighbour.some((g) => (r.x0 + r.x1) / 2 > g.x0 && (r.x0 + r.x1) / 2 < g.x1 && (r.z0 + r.z1) / 2 > g.z0 && (r.z0 + r.z1) / 2 < g.z1);
  // bara det som står på marken: tak, takfötter, vindskivor och gavelspetsar skjuter ut (lekstugans tak går över vedförrådet)
  const parts = alla.filter((r) => NAME[r.pre] && !iTheNeighbour(r) && !ROOF_PART.test(r.n)), groups = [];
  const near = (a, b) => a.pre === b.pre && Math.max(a.x0 - b.x1, b.x0 - a.x1, a.z0 - b.z1, b.z0 - a.z1) < 3;
  for (const r of parts) {
    const hit = groups.filter((g) => g.some((q) => near(q, r)));
    const fresh = [r].concat(...hit); for (const t of hit) groups.splice(groups.indexOf(t), 1); groups.push(fresh);
  }
  const out = [];
  for (const g of groups) {
    let n = 0, u = 0, max = 0, sx = 0, sz = 0, top = -Infinity;
    for (const r of g) {
      const st = 0.2, nx = Math.max(1, Math.ceil((r.x1 - r.x0) / st)), nz = Math.max(1, Math.ceil((r.z1 - r.z0) / st));
      for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) {
        const x = r.x0 + (r.x1 - r.x0) * i / nx, z = r.z0 + (r.z1 - r.z0) * j / nz;
        n++; if (!indoor(x, z)) { u++; sx += x; sz += z; max = Math.max(max, distance(x, z)); }
      }
      top = Math.max(top, r.y1);
    }
    if (max >= MIN_M && u / n >= MIN_SHARE) out.push({ id: g[0].n, pre: g[0].pre, nameLabel: NAME[g[0].pre], share: u / n, max, x: sx / u, z: sz / u, top });
  }
  out.sort((a, b) => b.share - a.share || b.max - a.max);
  const nr = {}; for (const f of out) if (out.filter((x) => x.pre === f.pre).length > 1) f.nameLabel = `${f.nameLabel} ${nr[f.pre] = (nr[f.pre] || 0) + 1}`;
  return out;
}
// "Vedförrådet, 3 träd, Förrådet (delvis)" – flera av samma sort räknas ihop
function summarize(L) {
  const per = new Map();
  for (const f of L) { const p = per.get(f.pre) || { f, n: 0, entirely: true }; p.n++; p.entirely = p.entirely && f.share > 0.95; per.set(f.pre, p); }
  return [...per.values()].map(({ f, n, entirely }) => (n > 1 ? `${n} ${({ tree: "träd", thuja: "tujor" })[f.pre] || NAME[f.pre].toLowerCase()}` : NAME[f.pre]) + (entirely ? "" : " (delvis)"));
}

function stripes() {   // diagonala ränder: "utanför" syns som mönster, inte bara som färg
  const c = cloth(64);
  const x = c.getContext("2d");
  x.fillStyle = "rgba(24,20,30,0.30)"; x.fillRect(0, 0, 64, 64);
  x.strokeStyle = "rgba(255,150,40,0.85)"; x.lineWidth = 9;
  for (let k = -64; k <= 128; k += 32) { x.beginPath(); x.moveTo(k, 64); x.lineTo(k + 64, 0); x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

export default {
  start(ctx) {
    this.k = ctx.card; this.compare = false; const d = this.k._data || {};
    LIMIT = d.plotBoundary || []; this.jList = d.plotBoundary_compare || []; this.sources = d.plotBoundary_sources || []; this.not = d.plotBoundary_not || ""; this.open = { out: false, sources: false };
    if (LIMIT.length < 3) return;
    this.itemList = outsideOf(d.object);
    this.rad = this.k._ovRow("plotBoundary");
    this.rad.addEventListener("click", (e) => this.click(e));
    this.rad.addEventListener("toggle", (e) => { if (e.target.tagName === "DETAILS") this.open[e.target.dataset.d] = e.target.open; }, true);
    this.build(); this.draw();
  },
  g0() { const m = this.k._data && this.k._data.mark; return (m && m.level) || 0; },
  build() {
    const k = this.k; if (!k._scen) return;
    const g0 = this.g0(), grp = new THREE.Group(); grp.name = "plotBoundary";
    // 1) fältet utanför: rektangel runt tomten + 10 m med tomten som hål
    const xs = LIMIT.map((p) => p[0]), zs = LIMIT.map((p) => p[1]), M = 10;
    const x0 = Math.min(...xs) - M, x1 = Math.max(...xs) + M, z0 = Math.min(...zs) - M, z1 = Math.max(...zs) + M;
    const outer = new THREE.Shape([[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([x, z]) => new THREE.Vector2(x, -z)));
    outer.holes.push(new THREE.Path(LIMIT.map(([x, z]) => new THREE.Vector2(x, -z))));
    const fg = new THREE.ShapeGeometry(outer); fg.rotateX(-Math.PI / 2);
    const uv = fg.attributes.uv, pos = fg.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / 2.2, pos.getZ(i) / 2.2);
    this.tex = stripes();
    const fm = new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, toneMapped: false });
    const field = new THREE.Mesh(fg, fm); field.position.y = g0 + 0.03; field.renderOrder = 3; field.raycast = noneHit; field.name = "tomtgrans_utanfor";
    grp.add(field);
    // 2) gränslinjen: ljust band med mörk kant (syns på gräs, asfalt och snö), 3) gränsrör i hörnen (järnrör med röd topp)
    const band = (b, colour, h) => {
      const m = new THREE.MeshBasicMaterial({ color: colour, toneMapped: false });
      for (let i = 0; i < LIMIT.length; i++) {
        const [ax, az] = LIMIT[i], [cx, cz] = LIMIT[(i + 1) % LIMIT.length], L = Math.hypot(cx - ax, cz - az);
        const s = new THREE.Mesh(new THREE.BoxGeometry(L + b, h, b), m);
        s.position.set((ax + cx) / 2, g0 + h / 2, (az + cz) / 2); s.rotation.y = -Math.atan2(cz - az, cx - ax);
        s.raycast = noneHit; s.renderOrder = 4; grp.add(s);
      }
    };
    band(0.34, "#1b1f2a", 0.07); band(0.18, "#ffd54a", 0.1);
    const touch = new THREE.CylinderGeometry(0.05, 0.05, 0.7, 10), peak = new THREE.CylinderGeometry(0.075, 0.075, 0.12, 12);
    const rm = new THREE.MeshLambertMaterial({ color: "#3a3d42" }), tm = new THREE.MeshBasicMaterial({ color: "#e53935", toneMapped: false });
    for (const [x, z] of LIMIT) {
      const r = new THREE.Mesh(touch, rm); r.position.set(x, g0 + 0.35, z); r.castShadow = !!(k._level && k._level.shadows); r.raycast = noneHit; grp.add(r);
      const t = new THREE.Mesh(peak, tm); t.position.set(x, g0 + 0.76, z); t.raycast = noneHit; grp.add(t);
    }
    // 4) skyltar över föremålen som står utanför
    this.signs = [];
    for (const f of this.itemList) {
      const entirely = f.share > 0.95;
      const sp = textSign([f.nameLabel, `${entirely ? "utanför tomten" : `${Math.round(f.share * 100)} % utanför`} · ${number(f.max)} m`], { frame: "#ffb74d", scale: 2.6 });
      sp.position.set(f.x, Math.min(Math.max(f.top, g0 + 0.5) + 0.9, g0 + 5), f.z); sp.name = "tomtgrans_skylt"; grp.add(sp); this.signs.push(sp);
    }
    // 5) jämförelsen (av från början): streckade linjer per källa
    this.jgrp = new THREE.Group(); this.jgrp.visible = this.compare;
    for (const J of this.jList) {
      const pts = J.p.concat([J.p[0]]).map(([x, z]) => new THREE.Vector3(x, g0 + 0.16, z));
      const lg = new THREE.BufferGeometry().setFromPoints(pts);
      const l = new THREE.Line(lg, new THREE.LineDashedMaterial({ color: J.colour, dashSize: J.dash[0], gapSize: J.dash[1], toneMapped: false, depthTest: false }));
      l.computeLineDistances(); l.renderOrder = 5; l.raycast = noneHit; this.jgrp.add(l);
    }
    grp.add(this.jgrp);
    k._scen.add(grp); this.grp = grp; k._drawNow();
  },
  draw() {
    const L = this.itemList;
    const sam = `<b>Tomtgränsen</b> · ${Math.round(surface()).toLocaleString(globalThis.sgLoc || "sv-SE")} m² · ` + (L.length ? `utanför: ${esc(summarize(L).join(", "))}` : "allt i modellen står på tomten");
    const entry = (f) => `<li><button type="button" class="ovpost" data-act="fly" data-id="${esc(f.id)}">${esc(f.nameLabel)}<span class="kat">${f.share > 0.95 ? "helt utanför" : `${Math.round(f.share * 100)} % utanför`} · upp till ${number(f.max)} m från gränsen</span></button></li>`;
    const J = this.jList, K = this.sources;
    const source = ([n, deviation, txt]) => `<p style="margin:6px 0;line-height:1.4"><b>${esc(n)}</b>: ${esc(deviation)} – ${esc(txt)}</p>`;
    const html = ICON + `<span class="ovt">${sam}</span>` +
      (J.length ? `<span class="ovk"><button type="button" data-act="jamfor" aria-pressed="${this.compare}">Jämför källor</button></span>` : "") +
      (this.compare ? `<div class="ovskala"><span>Heldragen gul linje = gränsen som används. ${J.map((j) => esc(j.text || j.nameLabel)).join(". ")}.</span></div>` : "") +
      (L.length ? `<details class="ovlista" data-d="out"${this.open.out ? " open" : ""}><summary>Utanför tomten (${L.length})</summary><ul>${L.map(entry).join("")}</ul><p class="ovs">Tryck för att flyga dit. Det randiga fältet är mark utanför tomten.</p></details>` : "") +
      (K.length ? `<details class="ovlista" data-d="sources"${this.open.sources ? " open" : ""}><summary>Källor och noggrannhet</summary>${K.map(source).join("")}` +
      (this.not ? `<p class="ovs">${esc(this.not)}</p>` : "") + `</details>` : "");
    if (html === this.html) return;
    const current = this.k.shadowRoot && this.k.shadowRoot.activeElement, focus = current && this.rad.contains(current) ? (current.dataset.act || current.tagName) + "|" + (current.dataset.id || current.parentElement.dataset.d || "") : null;
    this.rad.innerHTML = html; this.html = html;
    if (focus) { const el = [...this.rad.querySelectorAll("button,summary")].find((x) => (x.dataset.act || x.tagName) + "|" + (x.dataset.id || (x.parentElement && x.parentElement.dataset.d) || "") === focus); if (el) el.focus(); }
  },
  click(e) {
    const b = button(e, this.rad); if (!b) return;
    if (b.dataset.act === "jamfor") { this.compare = !this.compare; if (this.jgrp) this.jgrp.visible = this.compare; this.draw(); this.k._drawNow(); }
    else if (b.dataset.act === "fly") { const f = this.itemList.find((x) => x.id === b.dataset.id); if (f) this.k._flyTo(f.x, f.z, 12); }
  },
  stop() {
    const k = this.k; if (!k) return;
    if (this.grp) { release(this.grp); this.grp = null; }
    if (this.tex) { this.tex.dispose(); this.tex = null; }
    k._ovTakeAway("plotBoundary"); k._drawNow();
  },
};
