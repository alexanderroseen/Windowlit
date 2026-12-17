import { translateData } from "./sv2en.js";
// Gräsmattan (beställning 2026-12-07): robotklipparens karta i 3D – var gräsmattan faktiskt är och vad klipparen undviker.
// Data: fn/grasmatta.json = kopia av projekt/hus/klippkarta.json (byggs av hus/klippkarta.py ur Navimow-appens karta, passad mot
// tomtgränsen). Modellens meter: x = öst, y = syd → kortets x, z (samma som växterna och trädgårdskartan i 2D).
// Gräsytan = halvgenomskinlig ljusgrön yta med mörk + ljus kontur; undantagen = rosa rutmönster med streckad kant (tomtgränsens "utanför" är orange ränder),
// så att skillnaden syns som mönster och inte bara som färg.
// K2 (ägaren 2026-12-10): undantag kan tas bort ("Ta bort undantag", klick i bilden) när saker flyttats eller tagits bort sedan
// appbilden. Sparas i källan (sg_klipp_bort = { undantagets id: { t } }); hus/klippkarta.py läser samma nyckel för 2D-kartan.
// K1-4 (nattpass 2026-12-11): "Fasta punkter" = punkterna kartan är passad mot som ring (radie σ) + skylt med felet i cm, samma lista som text.
import { button, THREE, esc, number, release, cloth } from "../oversikt.js";

const URL_DATA = new URL("./grasmatta.json" + new URL(import.meta.url).search, import.meta.url);
const noneHit = () => {};
const PF = ((c) => ({ dark: c("#1b1f2a"), white: c("#ffffff"), yellow: c("#ffd34d") }))((h) => new THREE.Color(h).getStyle());   // K1-4: scenfärger för punkternas ring och skylt (3D, inte UI)
const ICON = `<svg class="ovi" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M2 20h20v2H2zm2-1c0-4 1-7 3-9-1 3-1 6 0 9zm5 0c0-5 1-9 4-12-2 4-2 8-1 12zm5 0c0-3 1-6 3-8-1 3-1 5 0 8zm4 0c0-2 .5-4 2-5-.5 2-.5 3.5 0 5z"/></svg>`;
// förklaringens rutor: samma mönster som i 3D (gräs = jämn ljusgrön med grön kant, undantag = ränder med streckad orange kant)
const CELL_GRASS = `<svg width="28" height="18" viewBox="0 0 28 18" aria-hidden="true" style="vertical-align:middle;flex:none"><rect x="1.5" y="1.5" width="25" height="15" rx="2" fill="#9cf09c" fill-opacity=".45" stroke="#1b1f2a" stroke-width="3"/><rect x="1.5" y="1.5" width="25" height="15" rx="2" fill="none" stroke="#b8ffb0" stroke-width="1.5"/></svg>`;
const CELL_UNDER = `<svg width="28" height="18" viewBox="0 0 28 18" aria-hidden="true" style="vertical-align:middle;flex:none"><defs><pattern id="sggmr" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="#18141e" fill-opacity=".5"/><rect width="2" height="6" fill="#ff6ec7"/><rect width="6" height="2" fill="#ff6ec7"/></pattern></defs><rect x="1.5" y="1.5" width="25" height="15" rx="2" fill="url(#sggmr)" stroke="#ff6ec7" stroke-width="1.5" stroke-dasharray="4 2"/></svg>`;

function inside(P, x, z) { let in_ = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, zi] = P[i], [xj, zj] = P[j]; if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) in_ = !in_; } return in_; }
function area(P) { let s = 0; for (let i = 0; i < P.length; i++) { const [a, b] = P[i], [c, d] = P[(i + 1) % P.length]; s += a * d - b * c; } return Math.abs(s) / 2; }

function cells() {   // rutmönster för undantagen (tomtgränsen använder orange ränder – ska inte förväxlas)
  const c = cloth(64);
  const x = c.getContext("2d");
  x.fillStyle = "rgba(24,20,30,0.45)"; x.fillRect(0, 0, 64, 64);
  x.strokeStyle = "rgba(255,110,199,0.95)"; x.lineWidth = 7;
  for (let k = -64; k <= 128; k += 32) { x.beginPath(); x.moveTo(k, 64); x.lineTo(k + 64, 0); x.stroke(); x.beginPath(); x.moveTo(k, 0); x.lineTo(k + 64, 64); x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
const form = (P) => new THREE.Shape(P.map(([x, z]) => new THREE.Vector2(x, -z)));

export default {
  async start(ctx) {
    this.k = ctx.card; this.open = false; this.showUnder = true; this.edit = false; this.showP = false; this.away = {}; this.notify = "";
    this.ac = new AbortController();
    this.rad = this.k._ovRow("lawn");
    this.rad.addEventListener("click", (e) => this.click(e));
    this.rad.addEventListener("toggle", (e) => { if (e.target.tagName !== "DETAILS") return; if (e.target.dataset.l === "b") this.openB = e.target.open; else if (e.target.dataset.l === "a") this.openA = e.target.open; else this.open = e.target.open; }, true);
    this.rad.innerHTML = ICON + `<span class="ovt"><b>Gräsmattan</b> · hämtar klippkartan …</span>`;
    try {
      const r = await fetch(URL_DATA); if (!r.ok) throw new Error("svar " + r.status);
      this.d = await r.json().then(translateData);
      const b = await this.k._readOut("sg_klipp_bort").catch(() => null); if (b && typeof b === "object") this.away = b;
    } catch (e) {
      if (!this.rad) return;
      this.rad.innerHTML = ICON + `<span class="ovt"><b>Gräsmattan</b> · klippkartan kunde inte hämtas (${esc(e.message)}).</span>`; return;
    }
    if (!this.k) return;   // stoppad medan den hämtades
    this.build(); this.draw(); this.pointer();
  },
  // ---------- ta bort undantag (K2) ----------
  pointer() {
    const k = this.k, c = k._canvas; if (!c) return;
    let downward = null, took = false;
    const o = { capture: true, signal: this.ac.signal };
    c.addEventListener("pointerdown", (e) => { downward = this.edit ? [e.clientX, e.clientY] : null; }, o);
    c.addEventListener("pointerup", (e) => {
      took = false; if (!this.edit || !downward || Math.hypot(e.clientX - downward[0], e.clientY - downward[1]) > 6) return;
      const h = this.hit(e); if (!h) return;
      took = true; e.stopPropagation(); this.toggle(h.id, !this.away[h.id]);
    }, o);
    c.addEventListener("click", (e) => { if (took) { e.stopPropagation(); e.preventDefault(); took = false; } }, o);
  },
  hit(e) {   // undantaget under pekaren (minsta om flera överlappar)
    const k = this.k, r = k._canvas.getBoundingClientRect(), rc = this.ray || (this.ray = new THREE.Raycaster());
    rc.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), k._cam);
    const p = new THREE.Vector3(); if (!rc.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -(this.g0() + 0.07)), p)) return null;
    return this.d.obstacle.filter((h) => h.id && inside(h.outline, p.x, p.z)).sort((a, b) => area(a.outline) - area(b.outline))[0] || null;
  },
  nameLabel(h) {   // "vid studsmattan" ur närmaste uteplats, annars väderstreck från huset
    const u = (this.k._data && this.k._data.patios) || [], [x, z] = h.middle;
    let bestOf = null, bd = 3;
    for (const p of u) { const [a, b, c, d] = p.box, dd = Math.hypot(Math.max(a - x, 0, x - c), Math.max(b - z, 0, z - d)); if (dd < bd) { bd = dd; bestOf = p; } }
    return `Undantag ${bestOf ? bestOf.var.replace(/^(på|i) /, "vid ") : "i trädgården"} (Ø ${number(h.r * 2, 1)} m)`;
  },
  async toggle(id, take) {
    const h = this.d.obstacle.find((x) => x.id === id); if (!h) return;
    const before = this.away[id];
    if (take) this.away[id] = { t: Date.now() }; else delete this.away[id];
    this.show(); this.notify = `${this.nameLabel(h)} ${take ? "borttaget" : "tillbaka"}. Sparar …`; this.draw();
    try {
      await this.k._others("sg_klipp_bort", (r) => { if (take) r[id] = { t: Date.now() }; else delete r[id]; });
      this.notify = `${this.nameLabel(h)} ${take ? "borttaget" : "tillbaka"}.`;
    } catch (e) {
      if (before) this.away[id] = before; else delete this.away[id];
      this.show(); this.notify = `Kunde inte spara (${e.message || e}). Bara en administratör kan ändra kartan.`;
    }
    this.draw();
  },
  async allReturnTo() {   // en enda skrivning (flera samtidiga läs-och-skriv kan krocka)
    const before = this.away; this.away = {}; this.show(); this.notify = "Alla undantag tillbaka. Sparar …"; this.draw();
    try { await this.k._others("sg_klipp_bort", (r) => { for (const id of Object.keys(r)) delete r[id]; }); this.notify = "Alla undantag är tillbaka."; }
    catch (e) { this.away = before; this.show(); this.notify = `Kunde inte spara (${e.message || e}). Bara en administratör kan ändra kartan.`; }
    this.draw();
  },
  show() {   // borttagna döljs; i läget "Ta bort undantag" syns de som grå konturer så att de går att klicka tillbaka
    for (const [id, g] of Object.entries(this.ugr || {})) {
      const b = !!this.away[id]; g.visible = !b || this.edit;
      g.children[0].material = b ? this.umAway : this.um; g.children[1].material = b ? this.lmAway : this.lm;
    }
    if (this.k) this.k._drawNow();
  },
  // ---------- K1-4 fasta punkter ----------
  points() { const k1 = this.d && this.d.k1; return k1 ? k1.points.filter((p) => p.including && p.modelRef).map((p) => ({ ...p, error: p.rubber_cm ?? p.after_cm, s: Math.round(p.sigma_m * 100), card: p.text.replace(/\s*\(.*$/, "") })) : []; },
  buildPoints() {
    if (this.pgrp || !this.grp) return;
    const g = this.pgrp = new THREE.Group(), y = this.g0() + 0.14;
    for (const p of this.points()) {
      const [x, z] = p.modelRef, within = p.error <= p.s, ring = [];
      for (let i = 0; i <= 48; i++) { const a = (i / 48) * Math.PI * 2; ring.push(new THREE.Vector3(x + Math.cos(a) * p.sigma_m, y, z + Math.sin(a) * p.sigma_m)); }
      for (const [f, w] of [[PF.dark, 0.09], [within ? PF.white : PF.yellow, 0.045]]) {   // ringen som band: mörk kant + ljus (vit = inom σ, gul = utanför; skylten säger samma sak)
        for (let i = 0; i < 48; i++) { const a = ring[i], b = ring[i + 1], L = a.distanceTo(b); const m = new THREE.Mesh(new THREE.BoxGeometry(L + w, 0.02, w), new THREE.MeshBasicMaterial({ color: f, toneMapped: false, depthTest: false })); m.position.set((a.x + b.x) / 2, y, (a.z + b.z) / 2); m.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x); m.renderOrder = 8; m.raycast = noneHit; g.add(m); }
      }
      const c = cloth(); c.width = 256; c.height = 80; const x2 = c.getContext("2d");
      x2.fillStyle = PF.dark; x2.beginPath(); x2.roundRect(2, 2, 252, 76, 14); x2.fill(); x2.strokeStyle = within ? PF.white : PF.yellow; x2.lineWidth = 4; x2.stroke();
      x2.fillStyle = PF.white; x2.font = "bold 44px system-ui,sans-serif"; x2.textAlign = "center"; x2.textBaseline = "middle"; x2.fillText(`${p.error} cm${within ? "" : " !"}`, 128, 42);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, toneMapped: false })); sp.scale.set(2.2, 0.69, 1); sp.position.set(x, y + 1.1, z); sp.renderOrder = 9; sp.raycast = noneHit; g.add(sp);
    }
    g.visible = this.showP; this.grp.add(g);
  },
  pointList() {
    const ps = this.points(), k1 = this.d.k1, L = (k1.lines || []).map((l) => { const v = l.rubber_cm || l.after_cm; return `<li style="min-height:44px;display:flex;align-items:center">${esc(l.text.replace(/\s*\(.*$/, ""))} (linje): ${number(Math.abs(v[1]), 0)} cm i snitt, ${v[0]} till ${v[2]} cm längs linjen</li>`; }).join("");
    return `<p class="ovs">Ringen visar hur säker punkten är (radie = osäkerheten σ). Skylten visar hur långt kartan ligger från punkten efter passningen. Inom ringen = säker. "!" och gul ring = felet är större än osäkerheten.</p>` +
      `<ul class="ovs" aria-label="Fasta punkter" style="list-style:none;padding:0;margin:0">` +
      ps.map((p) => `<li style="display:flex;gap:8px;align-items:center;min-height:44px"><span style="flex:1">${esc(p.card)}: ${p.error} cm (σ ${p.s} cm, ${p.error <= p.s ? "inom" : "utanför"})</span><button type="button" style="min-height:44px;min-width:44px" data-act="visaP" data-id="${esc(p.nameLabel)}" aria-label="Visa ${esc(p.card)}">Visa</button></li>`).join("") + L + `</ul>`;
  },
  g0() { const m = this.k._data && this.k._data.mark; return (m && m.level) || 0; },
  build() {
    const k = this.k, d = this.d; if (!k._scen || !d) return;
    const g0 = this.g0(), grp = new THREE.Group(); grp.name = "lawn";
    // 1) gräsytan (zoner med hål)
    const sh = d.zones.map((z) => { const s = form(z); for (const h of d.hole || []) s.holes.push(new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, -y)))); return s; });
    const gg = new THREE.ShapeGeometry(sh); gg.rotateX(-Math.PI / 2);
    const gm = new THREE.MeshBasicMaterial({ color: "#9cf09c", transparent: true, opacity: 0.38, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, toneMapped: false });
    const gy = new THREE.Mesh(gg, gm); gy.position.y = g0 + 0.09; gy.renderOrder = 3; gy.raycast = noneHit; gy.name = "grasmatta_yta"; grp.add(gy);
    // 2) konturen: mörk kant + ljusgrönt band (syns på gräs, asfalt och snö)
    const band = (P, b, colour, h, y) => {
      const m = new THREE.MeshBasicMaterial({ color: colour, toneMapped: false });
      for (let i = 0; i < P.length; i++) {
        const [ax, az] = P[i], [cx, cz] = P[(i + 1) % P.length], L = Math.hypot(cx - ax, cz - az); if (L < 0.01) continue;
        const s = new THREE.Mesh(new THREE.BoxGeometry(L + b, h, b), m);
        s.position.set((ax + cx) / 2, y + h / 2, (az + cz) / 2); s.rotation.y = -Math.atan2(cz - az, cx - ax);
        s.raycast = noneHit; s.renderOrder = 4; grp.add(s);
      }
    };
    for (const z of d.zones.concat(d.hole || [])) { band(z, 0.22, "#1b1f2a", 0.10, g0); band(z, 0.11, "#b8ffb0", 0.12, g0); }
    // 3) undantagen: randig yta + streckad orange kant
    this.ugrp = new THREE.Group(); this.ugrp.visible = this.showUnder;
    this.tex = cells();
    const um = this.um = new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -12, toneMapped: false });
    const lm = this.lm = new THREE.LineDashedMaterial({ color: "#ff6ec7", dashSize: 0.25, gapSize: 0.15, toneMapped: false });
    this.umAway = new THREE.MeshBasicMaterial({ color: "#1b1f2a", transparent: true, opacity: 0.35, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -12, toneMapped: false });
    this.lmAway = new THREE.LineDashedMaterial({ color: "#d0d4dc", dashSize: 0.12, gapSize: 0.12, toneMapped: false });
    this.ugr = {};
    for (const h of d.obstacle) {
      const ug = new THREE.ShapeGeometry(form(h.outline)); ug.rotateX(-Math.PI / 2);
      const uv = ug.attributes.uv, pos = ug.attributes.position;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / 0.8, pos.getZ(i) / 0.8);
      const one = new THREE.Group(); if (h.id) this.ugr[h.id] = one; this.ugrp.add(one);
      const u = new THREE.Mesh(ug, um); u.position.y = g0 + 0.11; u.renderOrder = 5; u.raycast = noneHit; one.add(u);
      const pts = h.outline.concat([h.outline[0]]).map(([x, z]) => new THREE.Vector3(x, g0 + 0.13, z));
      const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), lm); l.computeLineDistances(); l.renderOrder = 6; l.raycast = noneHit; one.add(l);
    }
    grp.add(this.ugrp); this.show();
    // mitt för "Flyg dit"
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const z of d.zones) for (const [x, y] of z) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, y); z1 = Math.max(z1, y); }
    this.middle = { x: (x0 + x1) / 2, z: (z0 + z1) / 2, dist: Math.max(x1 - x0, z1 - z0) * 1.1 };
    k._scen.add(grp); this.grp = grp; k._drawNow();
  },
  draw() {
    const d = this.d; if (!d || !this.rad) return;
    const remaining = d.obstacle.filter((h) => !this.away[h.id]), gone = d.obstacle.filter((h) => this.away[h.id]);
    const n = remaining.length, uyta = remaining.reduce((s, h) => s + area(h.outline), 0);
    const html = ICON + `<span class="ovt"><b>Gräsmattan</b> · ${Math.round(d.app_m2 || d.surface_m2).toLocaleString(globalThis.sgLoc || "sv-SE")} m² klipps${d.app_m2 ? " enligt appen" : ""} · ${n} undantag (de tar ca ${number(uyta, 0)} m²)</span>` +
      `<span class="ovk"><button type="button" data-act="fly">Visa hela</button>` +
      `<button type="button" data-act="und" aria-pressed="${this.showUnder}">Undantag</button>` +
      `<button type="button" data-act="red" aria-pressed="${this.edit}">Ta bort undantag</button>` +
      (d.k1 ? `<button type="button" data-act="pkt" aria-pressed="${this.showP}">Fasta punkter</button>` : "") + `</span>` +
      (this.showP && d.k1 ? this.pointList() : "") +
      (this.edit ? `<p class="ovs">Klicka på ett undantag i bilden för att ta bort det. Borttagna syns som grå streckade konturer – klicka igen för att ta tillbaka. Tryck på knappen igen när du är klar.</p>` : "") +
      `<p class="ovs" role="status" aria-live="polite">${esc(this.notify)}</p>` +
      (this.edit ? `<details class="ovlista"${this.openA ? " open" : ""} data-l="a"><summary>Alla undantag (${remaining.length}) – utan mus</summary><ul class="ovs" style="list-style:none;padding:0;margin:0">` +
        remaining.map((h) => `<li style="display:flex;gap:8px;align-items:center;min-height:44px"><span style="flex:1">${esc(this.nameLabel(h))}</span><button type="button" style="min-height:44px" data-act="show" data-id="${esc(h.id)}" aria-label="Visa ${esc(this.nameLabel(h))}">Visa</button><button type="button" style="min-height:44px" data-act="taBort" data-id="${esc(h.id)}" aria-label="Ta bort ${esc(this.nameLabel(h))}">Ta bort</button></li>`).join("") + `</ul></details>` : "") +
      (gone.length ? `<details class="ovlista"${this.openB ? " open" : ""} data-l="b"><summary>Borttagna undantag (${gone.length})</summary><ul class="ovs" style="list-style:none;padding:0;margin:0">` +
        gone.map((h) => `<li style="display:flex;gap:8px;align-items:center;justify-content:space-between;min-height:44px"><span>${esc(this.nameLabel(h))}</span><button type="button" style="min-height:44px" data-act="returnTo" data-id="${esc(h.id)}" aria-label="Ta tillbaka ${esc(this.nameLabel(h))}">Ta tillbaka</button></li>`).join("") +
        `</ul><button type="button" style="min-height:44px" data-act="alla">Ta tillbaka alla</button></details>` : "") +
      `<div class="ovskala" role="list" aria-label="Förklaring"><span role="listitem" style="display:flex;gap:8px;align-items:center">${CELL_GRASS}<span>Jämn ljusgrön yta med grön kant = gräset klipparen klipper</span></span>` +
      `<span role="listitem" style="display:flex;gap:8px;align-items:center">${CELL_UNDER}<span>Rosa rutmönster med streckad kant = undantag (rabatter, träd, möbler – klipparen kör runt)</span></span></div>` +
      `<details class="ovlista"${this.open ? " open" : ""}><summary>Om kartan</summary><p class="ovs">Källa: ${esc(d.source)}. Samma karta som lagret Gräsklipparen i trädgårdskartan. ` +
      `Klippytan ${d.app_m2 ? `${d.app_m2} m² är appens siffra` : "är uppmätt ur kartan"}, med undantagen redan borträknade. ${d.k1 ? (() => { const m = d.k1.points.filter((p) => p.including), f = m.map((p) => p.rubber_cm ?? p.after_cm), rr = d.k1.rms_cm, L = (n) => (d.k1.lines || []).find((x) => x.nameLabel === n), kv = (x) => x && (x.rubber_cm || x.after_cm)[1]; return `Kartan i 3D är en skärmdump av appen, passad mot ${m.length} fasta punkter (laddstationen, uppmätta föremål och ett tomthörn): felet är ${Math.min(...f)}–${Math.max(...f)} cm per punkt, i snitt ${rr[rr.length - 1]} cm (förut ${rr[0]} cm). Kartan är lokalt rättad (gummiduk) mot punkterna, kantstenen vid gatan och garagets fasad. ${L("fasad_ost") ? `Gräskanten ligger i snitt ${number(Math.abs(kv(L("sodra_gransen"))), 0)} cm ${kv(L("sodra_gransen")) < 0 ? "utanför" : "innanför"} kantstenen vid gatan och ${kv(L("fasad_ost"))} cm från garagets fasad. ` : ""}Appens karta är ca ${number((Math.sqrt(d.app_m2 / d.surface_m2) - 1) * 100, 1)} % större än måttbandet, därför ger den ${Math.round(d.surface_m2)} m² här (preliminär).`; })() : `Kartan i 3D är uppmätt ur en skärmdump av appen och ger ${Math.round(d.surface_m2)} m² – skillnaden är skalan (under 1 % i längd).`} Klipparens gräns ligger en bit utanför de verkliga kanterna (säkerhetsmarginal när kartan körs in, olika mycket på olika ställen), och på några ställen går gräset ut på lånad mark.</p></details>`;
    if (html === this.html) return;
    const current = this.k.shadowRoot && this.k.shadowRoot.activeElement, focus = current && this.rad.contains(current) ? (current.dataset.act || current.tagName) : null;
    this.rad.innerHTML = html; this.html = html;
    if (focus) { const el = [...this.rad.querySelectorAll("button,summary")].find((x) => (x.dataset.act || x.tagName) === focus); if (el) el.focus(); }
  },
  click(e) {
    const b = button(e, this.rad); if (!b) return;
    if (b.dataset.act === "red") { this.edit = !this.edit; if (this.edit && !this.showUnder) { this.showUnder = true; if (this.ugrp) this.ugrp.visible = true; } this.notify = ""; this.show(); this.draw(); }
    else if (b.dataset.act === "returnTo") this.toggle(b.dataset.id, false);
    else if (b.dataset.act === "takeAway") this.toggle(b.dataset.id, true);
    else if (b.dataset.act === "show") { const h = this.d.obstacle.find((x) => x.id === b.dataset.id); if (h) this.k._flyTo(h.middle[0], h.middle[1], 8); }
    else if (b.dataset.act === "pkt") { this.showP = !this.showP; this.buildPoints(); if (this.pgrp) this.pgrp.visible = this.showP; this.draw(); this.k._drawNow(); }
    else if (b.dataset.act === "visaP") { const p = this.points().find((x) => x.nameLabel === b.dataset.id); if (p) this.k._flyTo(p.modelRef[0], p.modelRef[1], 8); }
    else if (b.dataset.act === "alla") this.allReturnTo();
    else if (b.dataset.act === "und") { this.showUnder = !this.showUnder; if (this.ugrp) this.ugrp.visible = this.showUnder; this.draw(); this.k._drawNow(); }
    else if (b.dataset.act === "fly" && this.middle) this.k._flyTo(this.middle.x, this.middle.z, this.middle.dist);
  },
  stop() {
    const k = this.k; if (!k) return;
    if (this.grp) { release(this.grp); this.grp = null; this.pgrp = null; }
    if (this.tex) { this.tex.dispose(); this.tex = null; }
    if (this.ac) this.ac.abort();
    for (const m of [this.umAway, this.lmAway]) if (m) m.dispose();
    k._ovTakeAway("lawn"); k._drawNow();
    this.k = null; this.rad = null;
  },
};
