import { notSaved } from "./who-may.js";
import { mowerList, mowerZones, savedFit, savedLawn } from "./mower.js";
import { t as tr, why } from "./lang.js";
import { along, drape, groundRise, rayToGround } from "./ground-height.js";
import { only, validMowAway } from "./saved-parts.js";

import { button, THREE, esc, number, release, cloth, nearSign } from "../overview.js";

// the first mower that tells its own map
const liveMap = (h, card) => { for (const id of mowerList(h, card._config?.mower)) { const m = mowerZones(h, id, card._data, savedFit(id)); if (m) return m; } return null; };
const noneHit = () => {};
const GRASS = "#9cf09c", SNOW = "#f4f8fd";
const PF = ((c) => ({ dark: c("#1b1f2a"), white: c("#ffffff"), yellow: c("#ffd34d") }))((h) => new THREE.Color(h).getStyle());
const ICON = `<svg class="ovi" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M2 20h20v2H2zm2-1c0-4 1-7 3-9-1 3-1 6 0 9zm5 0c0-5 1-9 4-12-2 4-2 8-1 12zm5 0c0-3 1-6 3-8-1 3-1 5 0 8zm4 0c0-2 .5-4 2-5-.5 2-.5 3.5 0 5z"/></svg>`;

const CELL_GRASS = `<svg width="28" height="18" viewBox="0 0 28 18" aria-hidden="true" style="vertical-align:middle;flex:none"><rect x="1.5" y="1.5" width="25" height="15" rx="2" fill="#9cf09c" fill-opacity=".45"/><rect x="1.5" y="1.5" width="25" height="15" rx="2" fill="none" stroke="#b8ffb0" stroke-width="1.5"/></svg>`;
const CELL_UNDER = `<svg width="28" height="18" viewBox="0 0 28 18" aria-hidden="true" style="vertical-align:middle;flex:none"><defs><pattern id="sggmr" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="#18141e" fill-opacity=".5"/><rect width="2" height="6" fill="#ff6ec7"/><rect width="6" height="2" fill="#ff6ec7"/></pattern></defs><rect x="1.5" y="1.5" width="25" height="15" rx="2" fill="url(#sggmr)" stroke="#ff6ec7" stroke-width="1.5" stroke-dasharray="4 2"/></svg>`;

function inside(P, x, z) { let in_ = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, zi] = P[i], [xj, zj] = P[j]; if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) in_ = !in_; } return in_; }
function area(P) { let s = 0; for (let i = 0; i < P.length; i++) { const [a, b] = P[i], [c, d] = P[(i + 1) % P.length]; s += a * d - b * c; } return Math.abs(s) / 2; }

function cells() {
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
  say(s, v) { return tr(this.k && this.k._hass, s, v); },
  async start(ctx) {
    this.k = ctx.card; this.open = false; this.showUnder = true; this.edit = false; this.showP = false; this.away = {}; this.notify = "";
    this.ac = new AbortController();
    this.rad = this.k._ovRow("lawn");
    this.rad.addEventListener("click", (e) => this.click(e));
    this.rad.addEventListener("toggle", (e) => { if (e.target.tagName !== "DETAILS") return; if (e.target.dataset.l === "b") this.openB = e.target.open; else if (e.target.dataset.l === "a") this.openA = e.target.open; else this.open = e.target.open; }, true);
    this.rad.innerHTML = ICON + `<span class="ovt"><b>The lawn</b> · ${esc(this.say("fetching the mowing map …"))}</span>`;
    try {
      const h = this.k._hassLive || this.k._hass;
      this.d = liveMap(h, this.k);
      if (!this.d) this.d = await savedLawn(h);
      const b = await this.k._readOut("sg_klipp_bort").catch(() => null); this.away = only(b, validMowAway);
    } catch (e) {
      if (!this.rad) return;
      this.rad.innerHTML = ICON + `<span class="ovt"><b>The lawn</b> · ${esc(this.say("the mowing map could not be fetched ({a}).", { a: why(e) }))}</span>`; return;
    }
    if (!this.k) return;
    this.build(); this.draw(); this.pointer();
  },

  update(h) {
    if (!this.k || !this.grp) return;
    const next = liveMap(h || this.k._hass, this.k);
    if (!next || (next.source === this.d.source &&
        JSON.stringify(next.zones) === JSON.stringify(this.d.zones))) return;
    this.winter(false);
    release(this.grp);
    this.tex?.dispose();
    this.umAway?.dispose();
    this.lmAway?.dispose();
    this.pgrp = this.tex = this.grp = null;
    this.showP = false;
    this.d = next;
    this.build();
    this.draw();
  },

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
  hit(e) {
    const k = this.k, r = k._canvas.getBoundingClientRect(), rc = this.ray || (this.ray = new THREE.Raycaster());
    rc.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), k._cam);
    const p = rayToGround(THREE, rc.ray, k._data, 0.07); if (!p) return null;
    return this.d.obstacle.filter((h) => h.id && inside(h.outline, p.x, p.z)).sort((a, b) => area(a.outline) - area(b.outline))[0] || null;
  },
  nameLabel(h) {
    const u = (this.k._data && this.k._data.patios) || [], [x, z] = h.middle;
    let bestOf = null, bd = 3;
    for (const p of u) { const [a, b, c, d] = p.box, dd = Math.hypot(Math.max(a - x, 0, x - c), Math.max(b - z, 0, z - d)); if (dd < bd) { bd = dd; bestOf = p; } }
    const n = number(h.r * 2, 1);
    return bestOf ? this.say("No-go area {a} (Ø {n} m)", { a: bestOf.var.replace(/^(på|i) /, "at "), n }) : this.say("No-go area in the garden (Ø {n} m)", { n });
  },
  async toggle(id, take) {
    const h = this.d.obstacle.find((x) => x.id === id); if (!h) return;
    const before = this.away[id];
    if (take) this.away[id] = { t: Date.now() }; else delete this.away[id];
    this.show(); this.notify = this.say(take ? "{a} removed. Saving …" : "{a} back. Saving …", { a: this.nameLabel(h) }); this.draw();
    try {
      await this.k._others("sg_klipp_bort", (r) => { if (take) r[id] = { t: Date.now() }; else delete r[id]; });
      this.notify = this.say(take ? "{a} removed." : "{a} back.", { a: this.nameLabel(h) });
    } catch (e) {
      if (before) this.away[id] = before; else delete this.away[id];
      this.show(); this.notify = notSaved(e);
    }
    this.draw();
  },
  async allReturnTo() {
    const before = this.away; this.away = {}; this.show(); this.notify = "All no-go areas restored. Saving …"; this.draw();
    try { await this.k._others("sg_klipp_bort", (r) => { for (const id of Object.keys(r)) delete r[id]; }); this.notify = "All no-go areas are back."; }
    catch (e) { this.away = before; this.show(); this.notify = notSaved(e); }
    this.draw();
  },
  show() {
    for (const [id, g] of Object.entries(this.ugr || {})) {
      const b = !!this.away[id]; g.visible = !b || this.edit;
      g.children[0].material = b ? this.umAway : this.um; g.children[1].material = b ? this.lmAway : this.lm;
    }
    if (this.k) this.k._drawNow();
  },

  points() { const k1 = this.d && this.d.k1; return k1 ? k1.points.filter((p) => p.including && p.modelRef).map((p) => ({ ...p, error: p.rubber_cm ?? p.after_cm, s: Math.round(p.sigma_m * 100), card: p.text.replace(/\s*\(.*$/, "") })) : []; },
  buildPoints() {
    if (this.pgrp || !this.grp) return;
    const g = this.pgrp = new THREE.Group();
    for (const p of this.points()) {
      const [x, z] = p.modelRef, within = p.error <= p.s, ring = [], y = this.g0() + 0.14 + groundRise(this.k._data, x, z);
      for (let i = 0; i <= 48; i++) { const a = (i / 48) * Math.PI * 2; ring.push(new THREE.Vector3(x + Math.cos(a) * p.sigma_m, y, z + Math.sin(a) * p.sigma_m)); }
      for (const [f, w] of [[PF.dark, 0.09], [within ? PF.white : PF.yellow, 0.045]]) {
        for (let i = 0; i < 48; i++) { const a = ring[i], b = ring[i + 1], L = a.distanceTo(b); const m = new THREE.Mesh(new THREE.BoxGeometry(L + w, 0.02, w), new THREE.MeshBasicMaterial({ color: f, toneMapped: false, depthTest: false })); m.position.set((a.x + b.x) / 2, y, (a.z + b.z) / 2); m.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x); m.renderOrder = 8; m.raycast = noneHit; g.add(m); }
      }
      const c = cloth(); c.width = 256; c.height = 80; const x2 = c.getContext("2d");
      x2.fillStyle = PF.dark; x2.beginPath(); x2.roundRect(2, 2, 252, 76, 14); x2.fill(); x2.strokeStyle = within ? PF.white : PF.yellow; x2.lineWidth = 4; x2.stroke();
      x2.fillStyle = PF.white; x2.font = "bold 44px system-ui,sans-serif"; x2.textAlign = "center"; x2.textBaseline = "middle"; x2.direction = "ltr"; x2.fillText(`${p.error} cm${within ? "" : " !"}`, 128, 42);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, toneMapped: false })); sp.scale.set(2.2, 0.69, 1); sp.position.set(x, y + 1.1, z); sp.renderOrder = 9; sp.raycast = noneHit; sp.onBeforeRender = (r, s, cam) => { nearSign(sp, cam); }; g.add(sp);
    }
    g.visible = this.showP; this.grp.add(g);
  },
  pointList() {
    const ps = this.points(), k1 = this.d.k1, L = (k1.lines || []).map((l) => { const v = l.rubber_cm || l.after_cm; return `<li style="min-height:44px;display:flex;align-items:center">${esc(this.say("{a} (line): {n} cm on average, {b} to {c} cm along the line", { a: l.text.replace(/\s*\(.*$/, ""), n: number(Math.abs(v[1]), 0), b: v[0], c: v[2] }))}</li>`; }).join("");
    return `<p class="ovs">The ring shows how certain the point is (radius = the uncertainty σ). The label shows how far the map is from the point after fitting. Inside the ring = certain. "!" and a yellow ring = the error is larger than the uncertainty.</p>` +
      `<ul class="ovs" aria-label="Fixed points" style="list-style:none;padding:0;margin:0">` +
      ps.map((p) => `<li style="display:flex;gap:8px;align-items:center;min-height:44px"><span style="flex:1">${esc(this.say(p.error <= p.s ? "{a}: {n} cm (σ {s} cm, within)" : "{a}: {n} cm (σ {s} cm, outside)", { a: p.card, n: p.error, s: p.s }))}</span><button type="button" style="min-height:44px;min-width:44px" data-act="visaP" data-id="${esc(p.nameLabel)}" aria-label="${esc(this.say("Show {a}", { a: p.card }))}">Show</button></li>`).join("") + L + `</ul>`;
  },
  /** The mowed area is one of the surfaces the card paints white: gradually with the frost, and with the colour of the snow when it lies. */
  winter(on) {
    const k = this.k, own = this.white; if (own && k._snow) k._snow = k._snow.filter((s) => s !== own);
    this.white = null; if (!on || !k._snow) return;
    on.userData.baseColor = on.color.clone(); k._snow.push(this.white = { m: on, snow: new THREE.Color(SNOW), gray: false, lawn: true });
    if (k._snow_on || k._frostF) k._apply();   // otherwise it is green already
  },
  g0() { const m = this.k._data && this.k._data.mark; return (m && m.level) || 0; },
  build() {
    const k = this.k, d = this.d; if (!k._scen || !d) return;
    const g0 = this.g0(), grp = new THREE.Group(); grp.name = "lawn";

    const sh = d.zones.map((z) => { const s = form(z); for (const h of d.hole || []) s.holes.push(new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, -y)))); return s; });
    const gg = drape(THREE, new THREE.ShapeGeometry(sh).rotateX(-Math.PI / 2), k._data);
    const gm = new THREE.MeshBasicMaterial({ color: GRASS, transparent: true, opacity: 0.38, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, toneMapped: false });
    const gy = new THREE.Mesh(gg, gm); gy.position.y = g0 + 0.09; gy.renderOrder = 3; gy.raycast = noneHit; gy.name = "grasmatta_yta"; grp.add(gy);

    const band = (line, b, colour, h, y) => {
      const m = new THREE.MeshBasicMaterial({ color: colour, toneMapped: false }), P = along(k._data, line, { closed: true });
      for (let i = 0; i < P.length; i++) {
        const [ax, az, ah] = P[i], [cx, cz, ch] = P[(i + 1) % P.length], L = Math.hypot(cx - ax, cz - az); if (L < 0.01) continue;
        const s = new THREE.Mesh(new THREE.BoxGeometry(L + b, h, b), m);
        s.position.set((ax + cx) / 2, y + h / 2 + (ah + ch) / 2, (az + cz) / 2); s.rotation.set(0, -Math.atan2(cz - az, cx - ax), Math.atan2(ch - ah, L));
        s.raycast = noneHit; s.renderOrder = 4; grp.add(s);
      }
    };
    const R = (this.k._room || []).filter((r) => r.box), near = ([x, z]) => R.some(({ box: b }) => Math.hypot(Math.max(b[0] - x, 0, x - b[2]), Math.max(b[1] - z, 0, z - b[3])) < 0.9);
    let curb;
    for (const z of d.zones.concat(d.hole || [])) {
      band(z, 0.11, "#b8ffb0", 0.12, g0);
      const line = along(k._data, z, { closed: true });
      for (let i = 0; i < line.length; i++) {
        const [ax, az, ah] = line[i], [cx, cz, ch] = line[(i + 1) % line.length], L = Math.hypot(cx - ax, cz - az); if (L < 0.05 || !near([(ax + cx) / 2, (az + cz) / 2])) continue;
        const c = new THREE.Mesh(new THREE.BoxGeometry(L, 0.1, 0.12), curb ??= new THREE.MeshBasicMaterial({ color: "#a8a8a0", toneMapped: false }));
        c.position.set((ax + cx) / 2, g0 + 0.05 + (ah + ch) / 2, (az + cz) / 2); c.rotation.set(0, -Math.atan2(cz - az, cx - ax), Math.atan2(ch - ah, L)); c.raycast = noneHit; c.renderOrder = 4; c.name = "grasmatta_kantsten"; grp.add(c);
      }
    }

    this.ugrp = new THREE.Group(); this.ugrp.visible = this.showUnder;
    this.tex = cells();
    const um = this.um = new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -12, toneMapped: false });
    const lm = this.lm = new THREE.LineDashedMaterial({ color: "#ff6ec7", dashSize: 0.25, gapSize: 0.15, toneMapped: false });
    this.umAway = new THREE.MeshBasicMaterial({ color: "#1b1f2a", transparent: true, opacity: 0.35, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -12, toneMapped: false });
    this.lmAway = new THREE.LineDashedMaterial({ color: "#d0d4dc", dashSize: 0.12, gapSize: 0.12, toneMapped: false });
    this.ugr = {};
    for (const h of d.obstacle) {
      const ug = drape(THREE, new THREE.ShapeGeometry(form(h.outline)).rotateX(-Math.PI / 2), k._data);
      const uv = ug.attributes.uv, pos = ug.attributes.position;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / 0.8, pos.getZ(i) / 0.8);
      const one = new THREE.Group(); if (h.id) this.ugr[h.id] = one; this.ugrp.add(one);
      const u = new THREE.Mesh(ug, um); u.position.y = g0 + 0.11; u.renderOrder = 5; u.raycast = noneHit; one.add(u);
      const pts = along(k._data, h.outline.concat([h.outline[0]])).map(([x, z, y]) => new THREE.Vector3(x, g0 + 0.13 + y, z));
      const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), lm); l.computeLineDistances(); l.renderOrder = 6; l.raycast = noneHit; one.add(l);
    }
    grp.add(this.ugrp); this.show();

    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const z of d.zones) for (const [x, y] of z) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, y); z1 = Math.max(z1, y); }
    this.middle = { x: (x0 + x1) / 2, z: (z0 + z1) / 2, dist: Math.max(x1 - x0, z1 - z0) * 1.1 };
    k._scen.add(grp); this.grp = grp; this.winter(gm); k._drawNow();
  },
  draw() {
    const d = this.d; if (!d || !this.rad) return;
    const remaining = d.obstacle.filter((h) => !this.away[h.id]), gone = d.obstacle.filter((h) => this.away[h.id]);
    const n = remaining.length, uyta = remaining.reduce((s, h) => s + area(h.outline), 0);
    const html = ICON + `<span class="ovt"><b>The lawn</b> · ${esc(this.say(d.app_m2 ? "{n} m² mowed according to the app" : "{n} m² mowed", { n: Math.round(d.app_m2 || d.surface_m2).toLocaleString(globalThis.sgLoc || "sv-SE") }))} · ${esc(this.say(n === 1 ? "{n} no-go area (about {m} m²)" : "{n} no-go areas (about {m} m²)", { n, m: number(uyta, 0) }))}</span>` +
      `<span class="ovk"><button type="button" data-act="fly">Show all</button>` +
      `<button type="button" data-act="und" aria-pressed="${this.showUnder}">No-go areas</button>` +
      `<button type="button" data-act="red" aria-pressed="${this.edit}">Remove no-go area</button>` +
      (d.k1 ? `<button type="button" data-act="pkt" aria-pressed="${this.showP}">Fixed points</button>` : "") + `</span>` +
      (this.showP && d.k1 ? this.pointList() : "") +
      (this.edit ? `<p class="ovs">Tap a no-go area in the image to remove it. Removed ones are shown as grey dashed outlines – tap again to restore. Press the button again when you are done.</p>` : "") +
      `<p class="ovs" role="status" aria-live="polite">${esc(this.notify)}</p>` +
      (this.edit ? `<details class="ovlista"${this.openA ? " open" : ""} data-l="a"><summary>${esc(this.say("All no-go areas ({n}) – without a mouse", { n: remaining.length }))}</summary><ul class="ovs" style="list-style:none;padding:0;margin:0">` +
        remaining.map((h) => `<li style="display:flex;gap:8px;align-items:center;min-height:44px"><span style="flex:1">${esc(this.nameLabel(h))}</span><button type="button" style="min-height:44px" data-act="show" data-id="${esc(h.id)}" aria-label="${esc(this.say("Show {a}", { a: this.nameLabel(h) }))}">Show</button><button type="button" style="min-height:44px" data-act="takeAway" data-id="${esc(h.id)}" aria-label="${esc(this.say("Remove {a}", { a: this.nameLabel(h) }))}">Remove</button></li>`).join("") + `</ul></details>` : "") +
      (gone.length ? `<details class="ovlista"${this.openB ? " open" : ""} data-l="b"><summary>${esc(this.say("Removed no-go areas ({n})", { n: gone.length }))}</summary><ul class="ovs" style="list-style:none;padding:0;margin:0">` +
        gone.map((h) => `<li style="display:flex;gap:8px;align-items:center;justify-content:space-between;min-height:44px"><span>${esc(this.nameLabel(h))}</span><button type="button" style="min-height:44px" data-act="returnTo" data-id="${esc(h.id)}" aria-label="${esc(this.say("Restore {a}", { a: this.nameLabel(h) }))}">Restore</button></li>`).join("") +
        `</ul><button type="button" style="min-height:44px" data-act="alla">Restore all</button></details>` : "") +
      `<div class="ovskala" role="list" aria-label="Legend"><span role="listitem" style="display:flex;gap:8px;align-items:center">${CELL_GRASS}<span>Smooth light green area with a green edge = the grass the mower cuts</span></span>` +
      `<span role="listitem" style="display:flex;gap:8px;align-items:center">${CELL_UNDER}<span>Pink chequered pattern with dashed edge = no-go area (flower beds, trees, furniture – the mower drives around)</span></span></div>` +
      (d.live ? `<p class="ovs">${esc(this.say("Live mowing zones"))} · ${esc(d.source)}</p>` :
      `<details class="ovlista"${this.open ? " open" : ""}><summary>About the map</summary><p class="ovs">${esc(this.say("Source: {a}. Same map as the Lawn mower layer in the garden map.", { a: d.source }))} ` +
      `${esc(this.say(d.app_m2 ? "Mowing area: {n} m² is the app's figure, with the no-go areas already deducted." : "Mowing area: is measured from the map, with the no-go areas already deducted.", { n: d.app_m2 }))} ${esc(d.k1 ? (() => { const m = d.k1.points.filter((p) => p.including), f = m.map((p) => p.rubber_cm ?? p.after_cm), rr = d.k1.rms_cm, L = (n) => (d.k1.lines || []).find((x) => x.nameLabel === n), kv = (x) => x && (x.rubber_cm || x.after_cm)[1]; return [this.say(m.length === 1 ? "The map in 3D is a screenshot of the app, fitted to {n} fixed point (the charging station, measured items and a plot corner): the error is {a}–{b} cm per point, averaging {c} cm (was {d} cm)." : "The map in 3D is a screenshot of the app, fitted to {n} fixed points (the charging station, measured items and a plot corner): the error is {a}–{b} cm per point, averaging {c} cm (was {d} cm).", { n: m.length, a: Math.min(...f), b: Math.max(...f), c: rr[rr.length - 1], d: rr[0] }),
        this.say("The map is locally corrected (rubber-sheeted) against the points, the kerb by the street and the garage facade."),
        L("fasad_ost") ? this.say(kv(L("sodra_gransen")) < 0 ? "The grass edge is on average {n} cm outside the kerb at the street and {m} cm from the garage facade." : "The grass edge is on average {n} cm inside the kerb at the street and {m} cm from the garage facade.", { n: number(Math.abs(kv(L("sodra_gransen"))), 0), m: kv(L("fasad_ost")) }) : "",
        this.say("The app's map is approx. {p} % larger than the tape measure, so it gives {n} m² here (preliminary).", { p: number((Math.sqrt(d.app_m2 / d.surface_m2) - 1) * 100, 1), n: Math.round(d.surface_m2) })].filter(Boolean).join(" "); })() : this.say("The map in 3D is measured from a screenshot of the app and gives {n} m² – the difference is the scale (under 1 % in length).", { n: Math.round(d.surface_m2) }))} ${esc(this.say("The mower's boundary lies a bit outside the real edges (safety margin when the map is recorded, varying from place to place), and in some places the grass can go outside the plot."))}</p></details>`);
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
    this.winter(false);
    if (this.grp) { release(this.grp); this.grp = null; this.pgrp = null; }
    if (this.tex) { this.tex.dispose(); this.tex = null; }
    if (this.ac) this.ac.abort();
    for (const m of [this.umAway, this.lmAway]) if (m) m.dispose();
    k._ovTakeAway("lawn"); k._drawNow();
    this.k = null; this.rad = null;
  },
};
