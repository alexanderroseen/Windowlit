import { phHtml } from "./icons.js";







import * as THREE from "../three.module.min.js";
import { esc, styleEl } from "../overview.js";
import { say } from "./lang.js";
import { FAMILIES } from "./lamp-models.js";
import { surfaceUnder, modeStyle } from "./placement.js";
import { groundAt } from "./ground-height.js";
import { surfaceKind } from "./yard-surfaces.js";
import { rowBody } from "./outdoor-body.js";
import { FIXED, MAX_LAMPS, spacing, degrees, copyOf, lengthM, fromPoints, toPoints, slingError, readForm, savedPoints, carried, writeForm } from "./string-shape.js";
import { fixed, around, canGoRound, edgePaths } from "./string-edges.js";
let samples, nearestAlong, pick, follow, stretch, alongText, indoorPaths, roomOf, wholeWay, wholes;
let pending, attempts = 0;
export function prepareEdges(load = tail => Promise.all([
  tail ? import("./string-along.js" + tail) : import("./string-along.js"),
  tail ? import("./indoor-edges.js" + tail) : import("./indoor-edges.js")
])) {
  if (pending) return pending;
  const tail = attempts++ ? "#retry-" + attempts : "";
  pending = Promise.resolve().then(() => load(tail)).then(([along, indoor]) => {
    ({ samples, nearestAlong, pick, follow, stretch } = along);
    ({ alongText, indoorPaths, roomOf, wholeWay, wholes } = indoor);
  }).catch(error => { pending = null; throw error; });
  return pending;
}

export function dependencies() {}
const ABOVE = { "the ground": ["Height at the start, above the ground (cm)", "Height at the end, over the ground (cm)"], "the floor": ["Height at the start, above the floor (cm)", "Height at the end, over the floor (cm)"], "the veranda": ["Height at the start, above the veranda (cm)", "Height at the end, over the veranda (cm)"], "the deck": ["Height at the start, above the deck (cm)", "Height at the end, over the deck (cm)"], "the driveway": ["Height at the start, above the driveway (cm)", "Height at the end, over the driveway (cm)"] };
const cm = (m) => Math.round(m * 100), m1 = (m) => m.toFixed(1).replace(".", globalThis.sgD || ",") + " m", vertical = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]) < 0.02;
const ALONG = "Press on one of the lines in the picture and drag along it, or tap where the string starts and then where it ends.";
const CSS = `.slh{position:absolute;inset:0;overflow:hidden;pointer-events:none}.slh[hidden],.slh [hidden]{display:none}
  .slh i{position:absolute;left:0;top:0;width:44px;height:44px;margin:-22px 0 0 -22px;pointer-events:auto;touch-action:none;display:grid;place-items:center;cursor:grab}
  .slh i::before{content:"";box-sizing:border-box;width:18px;height:18px;border-radius:50%;background:#111;border:3px solid #fff;box-shadow:0 0 0 2px #111}
  .slh i.v::before{width:24px;height:24px;background:var(--sg-aktiv)}.slh i.tar{cursor:grabbing}.slh.ritar i{pointer-events:none}
  .slh span{position:absolute;left:0;top:0;padding:1px 6px;border-radius:var(--sg-r-s,6px);background:#111;color:#fff;border:1px solid #fff;font-size:var(--sg-fs-s);font-weight:700;white-space:nowrap}
  .slf{border:0;margin:12px 0 0;padding:0;min-width:0}.slf legend{padding:0;font-weight:600}`;

class LightString {
  _slingInit(s) {
    const st = styleEl(CSS); s.appendChild(st);
    s.addEventListener("click", (e) => { const b = e.target.closest && e.target.closest("[data-sling]"); if (b) b.dataset.sling === "openUp" ? this._requestEdges(b) : this._slingClick(b.dataset.sling, b.dataset.v); });
    s.addEventListener("change", (e) => { if (e.target.dataset && e.target.dataset.slf) this._slingWrite(e.target); });
    s.addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.dataset && e.target.dataset.slf) { e.preventDefault(); this._slingWrite(e.target); } });
  }


  _slingGoes(id) {
    const L = this._lampM && this._lampM.get(id); if (!L || L.spot || L.follow) return false;
    return L.outdoor ? !L.simple && L.outdoor.pts.isPoints : !!(L.fresh && L.modelRef && FAMILIES[L.modelRef.fam].line);
  }
  /** The lamp from Home Assistant that a string or a strip indoors comes from, or null outdoors: it is seen from inside, and there is no roof edge there. */
  _slingInside(id) { const L = this._lampM && this._lampM.get(id), n = L && (L.newL || L); return n && n.fresh && !n.isOutdoor ? n : null; }
  /** The edges it can follow: indoors those of the room it is in, outdoors those of the house and the garden. */
  _slingIndoors() { return !!this._slingInside(this._slingE.ent); }
  _slingEdges() { if (!this._slingIndoors()) return edgePaths(this._data); const r = roomOf(this._data, this._slingNow(this._slingE.ent)); return r ? indoorPaths(this._data, this._fmStorage, r) : []; }
  _slingNow(id) {
    const L = this._lampM.get(id), o = L.meshes[0].position; let f;
    if (L.form) f = copyOf(L.form);
    else if (L.outdoor) f = fromPoints(L.outdoor.p);
    else {
      const F = FAMILIES[L.modelRef.fam], l = L.modelRef.measure.len || F.len, v = (((this._lampModChoice || {})[id] || {}).aimDir || 0) * (Math.PI / 180), dx = (Math.cos(v) * l) / 2, dz = (-Math.sin(v) * l) / 2, { x, y, z } = L.c0;
      f = { d: [[[x - dx, y, z - dz], [x + dx, y, z + dz]]], cc: Math.max(0.05, F.seg ? l / Math.max(1, F.seg - 1) : 0.1), s: 0, f: "own" };
    }
    for (const l of f.d) for (const p of l) { p[0] += o.x; p[1] += o.y; p[2] += o.z; }
    return f;
  }
  _slingTheMode(id) { return this._slingGoes(id) ? { form: this._lampM.get(id).form ? this._slingNow(id) : null } : undefined; }
  _slingValue(L) { const o = L.meshes[0].position, f = copyOf(L.form); for (const l of f.d) for (const p of l) { p[0] += o.x; p[1] += o.y; p[2] += o.z; } return writeForm(f, L.c0.x + o.x, L.c0.z + o.z); }

  _slingAssign(id, form, points) {
    const L = this._lampM && this._lampM.get(id); if (!L) return;
    if (!form) {
      if (!L.form) return;
      if (L.newL) {
        const n = L.newL; this._outdoorAway(L.outdoor); if (L.mark) this._scen.remove(L.mark);
        n.slingL = null; n.meshes[0].visible = true; this._lampM.set(id, n); { const isVisible = !this._slingE && !!(this._lampMove || this._entOnCat("lamps")); if (isVisible) this._lampSelection(); if (n.mark) n.mark.visible = isVisible; }
      } else { this._slingSwap(L, L.p0); L.form = null; }
      return;
    }
    let M = L;
    if (!L.outdoor) {
      M = { nameLabel: "ute_" + id, meshes: [], c0: new THREE.Vector3(), mark: null, simple: false, newL: L, outdoor: null };
      L.slingL = M; L.meshes[0].visible = false; M.isVisible = !!(L.mark && L.mark.visible); if (L.mark) L.mark.visible = false;
    } else if (!L.p0) L.p0 = L.outdoor.p;
    M.form = copyOf(form); this._slingSwap(M, points || toPoints(form), id); M.outdoor.form = M.form;
    if (M !== L) { this._lampM.set(id, M); if (L.mark) { this._lampSelection(); M.mark.visible = M.isVisible; } this._apply(); }
  }
  _slingSwap(L, p, id) {
    const g = L.outdoor, row = L.newL ? rowBody(L.newL.modelRef, L.form?.f) : g?.form0, n = this._outdoorBuild({ ent: g ? g.ent : [id], style: g ? g.style : row ? "point" : "lightString", body: row || undefined, p });   // ground lights stand one by one, without a cord between them
    if (g) {
      n.pts.visible = g.pts.visible; n.br = g.br;
      for (const k of ["pm", "vm"]) if (n[k] && g[k]) { n[k].color.copy(g[k].color); n[k].opacity = g[k].opacity; }
      n.mat[0].color.copy(g.mat[0].color); n.mat[0].opacity = g.mat[0].opacity; if (n.pole && g.pole) n.pole.visible = g.pole.visible;
      if (n.body) n.body.assign(g.mat[0].color.getHex(), g.br);
      this._outdoor.pop(); this._outdoor[this._outdoor.indexOf(g)] = n; this._outdoorAway(g);
    }
    const a = n.pts.geometry.attributes.position, c = L.c0.set(0, 0, 0); for (let i = 0; i < a.count; i++) { c.x += a.getX(i) / a.count; c.y += a.getY(i) / a.count; c.z += a.getZ(i) / a.count; }
    if (L.newL && !L.newL.isOutdoor) {   // indoors it lights its room, not the ground outside the house
      n.inside = { floor: L.newL.floor || 0 };
      if (n.pole) { this._scen.remove(n.pole); n.pole.dispose(); n.pm.dispose(); this._allMat = this._allMat.filter((m) => m !== n.pm); n.pole = n.pm = null; }
    }
    Object.assign(L, { outdoor: n, meshes: [n.pts], mo: null }); if (L.mark) this._lampGroundPlace(L);
  }
  _outdoorAway(u) {
    const i = this._outdoor.indexOf(u); if (i >= 0) this._outdoor.splice(i, 1);
    if (u.body) u.body.away();
    const mat = new Set([...u.mat, u.pm, u.vm].filter(Boolean)); this._allMat = this._allMat.filter((m) => !mat.has(m));
    this._scen.remove(u.pts); u.pts.traverse((o) => o.geometry && o.geometry.dispose()); if (u.pole) { this._scen.remove(u.pole); u.pole.dispose(); }
    for (const m of mat) m.dispose();
  }
  _slingRead(id) {
    const v = (this._lampPos || {})[id], f = readForm(v), left = f ? null : savedPoints(v); if (!(f || left) || !this._slingGoes(id)) return false;
    this._slingAssign(id, f || left.form, left && left.p); return true;
  }
  // The saved shape is where the string was when it was saved. Its plant may have moved since.
  _slingNewer() { if (!this._lampDone) return; for (const id of Object.keys(this._newerL || {})) this._slingRead(id); if (this._lfL) this._lfL.stand(this); }
  /** Strings with a shape of their own that stand on a thing go with it: m is its size (b, d, h), from and to its place { x, z, y, aimDir }. Returns how many. */
  async _slingCarry(m, from, to, fresh = () => true) {
    if (!this._followPlant && this._lampTracking) await this._lampTracking((m) => m.read(this));   // a string that follows a plant is not moved twice
    let n = 0; const mine = new Set(), free = (id) => mine.has(id) || (fresh(id) && !!mine.add(id));   // made again after a conflict: what this call took is still free to it
    await this._others("sg_utelampor_pos", (all) => {
      n = 0;
      for (const [id, v] of Object.entries(all)) {
        const f = readForm(v) || (savedPoints(v) || {}).form; if (!f || !this._slingGoes(id) || ((this._followPlant || {})[id] || {}).v) continue;
        const g = carried(f, m, from, to); if (!g || !free("lamp:" + id)) continue;
        const P = toPoints(g), mid = (i) => P.reduce((s, p) => s + p[i], 0) / P.length; all[id] = writeForm(g, mid(0), mid(2)); n++;
      }
      return n ? null : { write: null };
    });
    return n;
  }
  /** Strips without a shape of their own have their place among the lamps, and only their direction with the model: it is turned as much as the thing they stand on. */
  async _slingTurn(ids, by) {
    const turn = ((Math.round(by) % 360) + 360) % 360, l = ids.filter((id) => { const L = this._lampM && this._lampM.get(id); return L && !L.outdoor && this._slingGoes(id); }); if (!turn || !l.length) return;
    await this._others("sg_lampmodell", (all) => { for (const id of l) { const v = { ...all[id] }; v.aimDir = ((v.aimDir || 0) + turn) % 360; if (!v.aimDir) delete v.aimDir; if (Object.keys(v).length) all[id] = v; else delete all[id]; } });
  }
  async _slingFollow() {
    if (this._slingFollows) return; const me = this._slingFollows = {};
    try {
      const k = await this._source(); if (!k.follow || this._slingFollows !== me) return;
      me.of = k.follow("sg_utelampor_pos", (v) => { if (this._slingFollows === me && this._lampDone && this._lampM) this._slingNewItem(v || {}); });
    } catch (e) {   }
  }
  _slingStop() { const f = this._slingFollows; this._slingFollows = null; if (f && f.of) f.of(); }
  _slingNewItem(v) {
    const P = this._lampPos ||= {}, E = this._slingE, waiting = this._later && this._later.get("lamp"), D = this._plantDrag;
    for (const [id, L0] of [...this._lampM]) {
      if (!this._slingGoes(id) || (!L0.outdoor && !v[id]) || JSON.stringify(v[id]) === JSON.stringify(L0.outdoor ? P[id] : undefined)) continue;
      if ((E && E.drag && E.ent === id) || (waiting && waiting.id === id) || (D && D.id === id) || (this._lampIsWritten && this._lampIsWritten.get(id))) continue;
      if (v[id]) P[id] = v[id]; else delete P[id];
      if (!this._slingRead(id)) { if (L0.form) this._slingAssign(id, null); const L = this._lampM.get(id), p = v[id]; if (L.outdoor) this._lampAssign(id, p ? p[0] : L.c0.x, p ? p[1] : L.c0.z); }
      if (this._lfL) this._lfL.placed(this, id);
      if (this._lampSelected === id && !this._panel.hidden) this._showLamp(id);
    }
    this._drawNow();
  }
  _slingNewAway(L) { const M = L.slingL; if (!M) return; this._outdoorAway(M.outdoor); if (M.mark) this._scen.remove(M.mark); L.slingL = null; }


  _slingButton(id) { return this._slingGoes(id) && !this._lfL?.woundOn(this, id) && !this._isLast("lamp", id) && !this._multiIds() ? `<button type="button" class="alla" data-sling="openUp" data-key="slo">Change the shape</button>` : ""; }
  async _requestEdges(button) {
    const id = this._lampSelected, scene = this._scen, user = this._hass?.user, admin = this.isAdmin();
    if (indoorPaths) return this._slingOpenUp(id);
    if (button.getAttribute("aria-busy") === "true") return;
    const label = button.textContent;
    const current = () => this.isConnected && button.isConnected && scene === this._scen && id === this._lampSelected && !this._panel.hidden && this._hass?.user === user && this.isAdmin() === admin;
    button.setAttribute("aria-busy", "true");
    button.textContent = say("Loading…");
    try { await prepareEdges(); }
    catch {
      if (current()) this._message(say("Could not load the editor. Tap again."));
      return;
    } finally {
      button.textContent = label;
      button.removeAttribute("aria-busy");
    }
    if (current()) this._slingOpenUp(id);
  }
  _slingOpenUp(id) {
    if (!this._slingGoes(id) || this._isLast("lamp", id)) return;
    this._slingE = { ent: id, d: 0, i: 0, draw: false, fresh: null, start: null, indoor: !this._slingInside(id) && this._displayMode === 1 };
    if (this._slingE.indoor) this._assignDisplayMode(0, !this._withoutMotion());
    for (const L of this._lampM.values()) if (L.mark) L.mark.visible = false;
    this._message(""); this._slingPanel(); this._slingIsVisible(); this._drawNow();
  }
  _slingIsVisible() {
    const r = this._canvas.getBoundingClientRect(), p = this._panel.getBoundingClientRect(), wide = p.width > r.width * 0.6, v = wide ? 0 : p.right - r.left, down = wide && !this._card.matches(".sgmedark") ? p.top - r.top : r.height, peak = this._card.matches(".smal.inred") ? 16 : 64, m = 30;
    const P = this._slingNow(this._slingE.ent).d.flat().map((q) => new THREE.Vector3(...q)), c = new THREE.Box3().setFromPoints(P).getCenter(new THREE.Vector3()), cctv = this._cam.clone(), fb = r.width - v - 2 * m, fh = down - peak - 2 * m;
    if (fb < 60 || fh < 40) return;
    const frame = () => { cctv.updateMatrixWorld(); const b = new THREE.Box2(); for (const q of P) { const s = q.clone().project(cctv); if (s.z > 1) return null; b.expandByPoint(new THREE.Vector2((s.x + 1) / 2 * r.width, (1 - s.y) / 2 * r.height)); } return b; };
    const now = frame(), S = P.map((q) => this._handDisplay(q)), tatt = S.some((a, i) => a && S.some((o, j) => j > i && o && Math.hypot(a[0] - o[0], a[1] - o[1]) < 44));
    if (now && now.min.x >= v + m && now.max.x <= r.width - m && now.min.y >= peak + m && now.max.y <= down - m && !tatt) return;
    const u = this._cam.position.clone().sub(this._controls.target).normalize(); u.y = Math.max(u.y, 0.8); u.normalize();
    const goal = c.clone(), h = new THREE.Vector3(u.z, 0, -u.x).normalize(), forward = new THREE.Vector3(-u.x, 0, -u.z).normalize(); let L = 14;
    for (let i = 0; i < 8; i++) {
      cctv.position.copy(goal).addScaledVector(u, L); cctv.lookAt(goal); const b = frame(); if (!b) { L *= 2; continue; }
      const s = b.getSize(new THREE.Vector2()), o = b.getCenter(new THREE.Vector2()), mpx = 2 * Math.tan(cctv.fov * Math.PI / 360) * L / r.height;
      goal.addScaledVector(h, (o.x - (v + r.width) / 2) * mpx).addScaledVector(forward, -(o.y - (peak + down) / 2) * mpx / u.y);
      L = Math.min(60, Math.max(6, L * 1.25 * Math.max(s.x / fb, s.y / fh)));
    }
    this._fly(goal, goal.clone().addScaledVector(u, L));
  }
  _slingOf() {
    const E = this._slingE; if (!E) return; if (E.drag) this._slingRelease(true);
    this._slingE = null; if (this._slingEl) this._slingEl.hidden = true; this._canvas.style.cursor = "";
    const isVisible = !!(this._lampMove || this._entOnCat("lamps")); for (const L of this._lampM ? this._lampM.values() : []) if (L.mark) L.mark.visible = isVisible;
    if (E.indoor && this._lampMove && this._displayMode !== 1) this._assignDisplayMode(1, !this._withoutMotion());
  }
  _slingDone() { const E = this._slingE; if (!E) return; this._slingOf(); this._showLamp(E.ent); const b = this._panel.querySelector('[data-sling="openUp"]'); if (b) b.focus({ preventScroll: true }); this._drawNow(); }
  _slingEsc() {
    const E = this._slingE; if (!E) return false;
    if (E.drag) { this._slingRelease(true); this._finSaid("Cancelled."); } else if (E.draw) { this._slingDraw(null); this._finSaid("Drawing stopped."); } else this._slingDone();
    return true;
  }
  _slingSelected(f) { const E = this._slingE; E.d = Math.min(E.d, f.d.length - 1); E.i = Math.max(0, Math.min(E.i, f.d[E.d].length - 2)); return [f.d[E.d][E.i], f.d[E.d][E.i + 1]]; }
  _slingUnder(p) {
    const inside = this._slingE && this._slingInside(this._slingE.ent), y = surfaceUnder(this, p[0], p[2], { floor: true, deck: true, ...(inside && this._lampFrom ? this._lampFrom(inside) : {}) }), g0 = groundAt(this._data, p[0], p[2]);
    return !y ? { y: g0, n: "the ground" } : { y: y.y, n: /^golv_/.test(y.turnedOn) ? "the floor" : /^dack_/.test(y.turnedOn) ? (/veranda|entre/.test(y.turnedOn) ? "the veranda" : "the deck") : surfaceKind(this, y.turnedOn) === "driveway" ? "the driveway" : "the ground" };
  }

  _slingMeasure(f) {
    const [a, b] = this._slingSelected(f), ha = this._slingUnder(a), hb = this._slingUnder(b);
    return { l: ["Length (cm)", cm(spacing(a, b)), 5, 10000, 1], v: ["Angle (degrees)", vertical(a, b) ? "" : degrees(a, b), -360, 360, 1], h1: [say(ABOVE[ha.n][0]), cm(a[1] - ha.y), -200, 1500, 1], h2: [say(ABOVE[hb.n][1]), cm(b[1] - hb.y), -200, 1500, 1],
      cc: ["Light spacing (cm)", cm(f.cc), 5, 2000, 1], s: ["Zigzag each way (cm)", cm(f.s || 0), 0, 200, 1] };
  }
  _slingPanel(text) {
    const E = this._slingE, id = E.ent, f = this._slingNow(id), nameLabel = this._name(id), [a, b] = this._slingSelected(f), M = this._slingMeasure(f), edges = this._slingEdges(), current = this.shadowRoot.activeElement, keyName = current && this._panel.contains(current) ? current.dataset.key : null;
    this._lampSelected = id; modeStyle(this.shadowRoot);
    const field = (k) => `<label${k === "v" && vertical(a, b) ? " hidden" : ""}><span>${M[k][0]}</span><input type="number" inputmode="${/^h/.test(k) ? "text" : "numeric"}" min="${M[k][2]}" max="${M[k][3]}" step="${M[k][4]}" data-slf="${k}" data-key="sl-${k}" value="${M[k][1]}"></label>`;
    const kn = (act, t, extra = "") => `<button type="button" data-sling="${act}" data-key="sl${act}"${extra}>${t}</button>`;
    let nr = 0; const str = f.d.map((l, d) => l.slice(1).map((p, i) => { nr++; return `<button type="button" data-sling="choose" data-v="${d},${i}" data-key="slv${d},${i}" aria-pressed="${d === E.d && i === E.i}"></button>`; }).join("")).join("");
    this._panel.setAttribute("aria-label", say("The shape of {a}", { a: nameLabel }));
    this._panel.innerHTML = `${phHtml(esc(nameLabel))}
      <p class="sam" aria-live="polite">${esc(text || "Drag the round handles, or choose a segment and type the measurements.")}</p>
      <div class="finst">${kn("draw", E.draw && !E.fresh ? "Stop drawing" : "Continue drawing", ` aria-pressed="${E.draw && !E.fresh}"`)}${kn("meter", "Add 1 m")}${kn("done", "Done")}</div>
      <fieldset class="slf"><legend>Segment</legend><div class="lagen">${str}</div>
        <div class="finav"><div>${["l", "v", "h1", "h2"].map(field).join("")}</div></div>
        <div class="finst">${kn("share", "Split in the middle")}${kn("away", "Remove the segment", nr < 2 ? " disabled" : "")}</div></fieldset>
      <fieldset class="slf"><legend>Entire string</legend><p class="hj slsum">${this._slingSum(f)}</p>
        <p class="hj" id="slfast">Attach to</p><div class="lagen" role="group" aria-labelledby="slfast">${Object.entries(FIXED).filter(([k]) => !this._slingInside(id) || !/^(roof|edge|rail|deck)$/.test(k)).map(([k, n]) => `<button type="button" data-sling="fixed" data-v="${k}" data-key="slf${k}">${n}</button>`).join("")}</div>
        <div class="finst">${(this._slingIndoors() ? wholes(edges, this._slingOne) : [["edge", "Round the whole roof"], ["deck", "Round the whole deck"], ["opening", "Round the nearest door or window"]].filter(([k]) => canGoRound(this._data, k))).map(([k, t]) => `<button type="button" data-sling="round" data-v="${k}" data-key="slround${k}">${t}</button>`).join("")}${edges.length ? kn("along", E.draw && E.fresh === "along" ? "Stop drawing" : "Draw along an edge", ` aria-pressed="${E.draw && E.fresh === "along"}"`) : ""}</div>${E.draw && E.fresh === "along" ? `<p class="hj">${ALONG}</p>` : ""}
        <div class="finav"><div>${["cc", "s"].map(field).join("")}</div></div>
        <div class="finst">${kn("level", "Same height everywhere")}${kn("part", "Draw another loose part", ` aria-pressed="${E.draw && E.fresh === "part"}"`)}${kn("about", "Redraw from the start", ` aria-pressed="${E.draw && E.fresh === "about"}"`)}</div>
        ${this._chooseSnapHtml("Snap to edges and right angles")}</fieldset>`;
    this._panel.hidden = false; this._slingField();
    const goal = (keyName && [...this._panel.querySelectorAll("[data-key]")].find((x) => x.dataset.key === keyName && !x.disabled)) || (current === this._canvas ? null : this._panel.querySelector('[data-sling="draw"]')); if (goal) goal.focus({ preventScroll: true });
  }
  _slingSum(f) { const n = toPoints(f).length; return f.d.length > 1 ? say("{a} long, {n} lamps, {b} loose parts.", { a: m1(lengthM(f)), n, b: f.d.length }) : say(n === 1 ? "{a} long, {n} lamp." : "{a} long, {n} lamps.", { a: m1(lengthM(f)), n }); }
  _slingField() {
    const f = this._slingNow(this._slingE.ent), M = this._slingMeasure(f), current = this.shadowRoot.activeElement, [a, b] = this._slingSelected(f);
    for (const i of this._panel.querySelectorAll("[data-slf]")) { const k = i.dataset.slf; if (i !== current || !this._slingE.drag) i.value = M[k][1]; if (k === "v") i.closest("label").hidden = vertical(a, b); i.previousElementSibling.textContent = M[k][0]; }
    this._panel.querySelectorAll('[data-sling="choose"]').forEach((k, n) => { const [d, i] = k.dataset.v.split(",").map(Number), l = f.d[d]; if (!l || !l[i + 1]) return; const t = m1(spacing(l[i], l[i + 1])); k.textContent = `${n + 1}: ${t}`; k.setAttribute("aria-label", say(f.d.length > 1 ? "Segment {a}, {b}, part {c}" : "Segment {a}, {b}", { a: n + 1, b: t, c: d + 1 })); });
    for (const k of this._panel.querySelectorAll('[data-sling="fixed"]')) k.setAttribute("aria-pressed", String((f.f || "own") === k.dataset.v));
    const s = this._panel.querySelector(".slsum"); if (s) s.textContent = this._slingSum(f);
  }


  _slingOthers(f, performed, text, collect, field) {
    const id = this._slingE.ent, error = slingError(f); if (error) { this._slingField(); this._finSaid(error); return false; }
    if (collect) this._undoStep("lamp", id, performed); else this._undoNote("lamp", id, this._undoPos("lamp", id), performed);
    this._slingAssign(id, f); if (field) { this._slingField(); this._finSaid(text); } else this._slingPanel(text); this._drawNow();
    this._saverLater("lamp", id, () => this._lampSave(id)); return true;
  }
  _slingClick(act, v) {
    if (act === "openUp") return this._slingOpenUp(this._lampSelected);
    const E = this._slingE; if (!E || E.drag) return; if (act === "done") return this._slingDone();
    const f = this._slingNow(E.ent), [a, b] = this._slingSelected(f), l = f.d[E.d];
    if (act === "choose") { [E.d, E.i] = v.split(",").map(Number); this._slingPanel(); return this._drawNow(); }
    if (act === "draw") return this._slingDraw(E.draw && !E.fresh ? null : "vidare");
    if (act === "part" || act === "about" || act === "along") return this._slingDraw(E.draw && E.fresh === act ? null : act);
    if (act === "meter") {
      const p = l[l.length - 1], q = l[l.length - 2], h = Math.hypot(p[0] - q[0], p[2] - q[2]), u = h > 0.02 ? [(p[0] - q[0]) / h, (p[2] - q[2]) / h] : [1, 0];
      l.push([p[0] + u[0], p[1], p[2] + u[1]]); E.i = l.length - 2; return this._slingOthers(f, "Extended", "1 more metre. Drag the handle or type length and angle.");
    }
    if (act === "share") { l.splice(E.i + 1, 0, a.map((x, i) => (x + b[i]) / 2)); return this._slingOthers(f, "Changed the shape of", "The segment is split. Drag the new handle in the middle."); }
    if (act === "away") {
      if (f.d.reduce((s, x) => s + x.length - 1, 0) < 2) return;
      if (l.length === 2) f.d.splice(E.d, 1); else l.splice(E.i === 0 ? 0 : E.i + 1, 1);
      E.i = Math.max(0, E.i - 1); return this._slingOthers(f, "Removed a stretch of", "The segment is removed.");
    }
    if (act === "level") { for (const x of f.d) for (const p of x) p[1] = a[1]; return this._slingOthers(f, "Changed the height of", "The whole strip is at the same height."); }
    if (act === "round") {   // in one step, from wherever the string is: the roof or the deck nearest to it
      const P = f.d.flat(), way = this._slingIndoors() ? wholeWay(this._slingEdges(), v, f, this._slingOne) : null, d = way ? way.d : around(this._data, v, [0, 1, 2].map((i) => P.reduce((s, p) => s + p[i], 0) / P.length)); if (!d) return this._finSaid({ edge: "The roof has no free edge.", deck: "The deck has no free edge.", opening: "The house has no door or window in an outer wall." }[v]);
      const g = { d, cc: f.cc, s: 0, f: way ? "own" : v === "opening" ? "wall" : v }, m = lengthM(g), wide = this._slingFits(g);
      E.d = E.i = 0; if (E.draw) { E.draw = false; E.fresh = E.start = E.along = null; this._canvas.style.cursor = ""; }
      const text = way ? `${say(alongText(v), { a: m1(m) })}${way.of > 1 ? ` ${say("Line {n} of {m}. Press again for the next one.", { n: way.nr, m: way.of })}` : ""}` : say({ edge: "Round the whole roof: {a}.", deck: "Round the whole deck: {a}.", opening: "Round the opening: {a}." }[v], { a: m1(m) });
      if (this._slingOthers(g, "Changed the shape of", wide ? `${text} ${say("The lamps are {n} cm apart, or there would be too many.", { n: cm(g.cc) })}` : text)) this._slingIsVisible();
      return;
    }
    if (act === "fixed") {
      let no = 0, alla = 0; for (const x of f.d) x.forEach((p, i) => { alla++; const q = fixed(this._data, v, p, 1.5); if (q) x[i] = q; else no++; });
      const none = { roof: "The string has no ceiling above. Drag it closer first.", edge: "The string has no roof edge within 1.5 metres. Drag it closer first.", rail: "The string has no railing or screen within 1.5 metres. Drag it closer first.", deck: "The string has no edge of a deck within 1.5 metres. Drag it closer first.", wall: "The string has no wall within 1.5 metres. Drag it closer first." }[v];
      const few = { roof: ["{a} of {b} corner has no ceiling above and will stay in place.", "{a} of {b} corners have no ceiling above and will stay in place."], edge: ["{a} of {b} corner has no roof edge within 1.5 metres and will stay in place.", "{a} of {b} corners have no roof edge within 1.5 metres and will stay in place."], rail: ["{a} of {b} corner has no railing or screen within 1.5 metres and will stay in place.", "{a} of {b} corners have no railing or screen within 1.5 metres and will stay in place."], deck: ["{a} of {b} corner has no edge of a deck within 1.5 metres and will stay in place.", "{a} of {b} corners have no edge of a deck within 1.5 metres and will stay in place."], wall: ["{a} of {b} corner has no wall within 1.5 metres and will stay in place.", "{a} of {b} corners have no wall within 1.5 metres and will stay in place."] }[v];
      if (no === alla) return this._finSaid(say(none));
      if (f.d.some((x) => x.some((p, i) => i && spacing(p, x[i - 1]) < 0.02))) return this._finSaid("Two corners would end up in the same place. Drag them apart first.");
      f.f = v; return this._slingOthers(f, "Changed the mount for", no ? say(few[no === 1 ? 0 : 1], { a: no, b: alla }) : v === "own" ? "The height only changes when you type it." : say("Snap: {a}.", { a: say(FIXED[v]).toLowerCase() }));
    }
  }
  /** A long way with the lamps close together would be too many of them: then they are moved apart. True when they were. */
  _slingFits(g) { const least = Math.ceil((lengthM(g) / (MAX_LAMPS - 2 * g.d.length - 1)) * 100) / 100; if (least <= g.cc) return false; g.cc = least; return true; }
  _slingWrite(inp) {
    const E = this._slingE; if (!E || E.drag) return; const f = this._slingNow(E.ent), k = inp.dataset.slf, [n, now, min, max] = this._slingMeasure(f)[k], v = Number(String(inp.value).replace(",", "."));
    if (inp.value === "" || !Number.isFinite(v) || v < min || v > max) { inp.value = now; return this._finSaid(say("{a}: enter a number between {b} and {c}.", { a: say(n), b: min, c: max })); }
    if (v === now || (k === "v" && (v - now) % 360 === 0)) { inp.value = now; return; }
    const l = f.d[E.d], [a, b] = this._slingSelected(f), b0 = [...b]; let performed = "Changed the shape of";
    if (k === "l") { const q = v / 100 / spacing(a, b); b.forEach((x, i) => { b[i] = a[i] + (x - a[i]) * q; }); performed = "Changed the length of"; }
    else if (k === "v") { const h = Math.hypot(b[0] - a[0], b[2] - a[2]), w = (v * Math.PI) / 180; b[0] = a[0] + Math.cos(w) * h; b[2] = a[2] + Math.sin(w) * h; performed = "Changed the angle of"; }
    else if (k === "h1") { a[1] = this._slingUnder(a).y + v / 100; f.f = f.f === "wall" ? "wall" : "own"; performed = "Changed the height of"; }
    else if (k === "h2") { b[1] = this._slingUnder(b).y + v / 100; f.f = f.f === "wall" ? "wall" : "own"; performed = "Changed the height of"; }
    else if (k === "cc") f.cc = v / 100; else f.s = v / 100;
    if (k === "l" || k === "v") for (let i = E.i + 2; i < l.length; i++) for (const j of [0, 1, 2]) l[i][j] += b[j] - b0[j];
    if (spacing(a, b) < 0.02) { inp.value = now; return this._finSaid("The segment would be too short."); }
    this._slingOthers(f, performed, say(k === "v" ? "{a}: {n} degrees." : "{a}: {n} cm.", { a: say(n).replace(/ \([^)]*\)$/, ""), n: Math.round(v) }), false, true);
  }
  _slingStep(direction) {
    const E = this._slingE; if (E.drag) return; const f = this._slingNow(E.ent), b = this._slingSelected(f)[1], r = this._finAimDir(direction), s = this._finStep(); b[0] += r.x * s; b[2] += r.z * s;
    this._slingOthers(f, "Changed the shape of", say("End of the stretch moved {a} cm.", { a: cm(s) }), true);
  }


  _slingSnap(p, from, f, e) {
    const snap = this._snapNow(e), q = f.f !== "own" && (f.f === "roof" || snap) ? fixed(this._data, f.f, p) : null;
    if (q && f.f !== "roof") return q; if (q) p = q;
    if (!snap || !from) return p;
    const dx = p[0] - from[0], dz = p[2] - from[2], l = Math.hypot(dx, dz); if (l < 0.05) return p;
    const ax = this._finAxisLine(), st = Math.PI / 12, v = Math.atan2(dz, dx) - ax, n = Math.round(v / st) * st, w = (Math.abs(v - n) < 0.07 ? n : v) + ax, L = Math.max(0.05, Math.round(l * 20) / 20);
    const out = [from[0] + Math.cos(w) * L, p[1], from[2] + Math.sin(w) * L]; return (f.f === "roof" && fixed(this._data, "roof", out)) || out;
  }
  _slingDragBegin(e, el, drag) {
    const E = this._slingE, id = E.ent, ac = new AbortController(), o = { signal: ac.signal, capture: true };
    E.drag = Object.assign(drag, { before: this._undoPos("lamp", id), f0: this._slingNow(id), wait: this._saverWait(id), sx: e.clientX, sy: e.clientY, pid: e.pointerId, ac, touched: false, choice: [E.d, E.i] });
    try { el.setPointerCapture(e.pointerId); } catch (x) {}
    const min = (fn) => (ev) => { ev.stopImmediatePropagation(); if (ev.pointerId === E.drag?.pid) fn(ev); };
    el.addEventListener("pointermove", min((ev) => this._slingPull(ev)), o);
    el.addEventListener("pointerup", min((ev) => { if (E.drag.draw && (E.drag.running || !E.drag.newStart)) this._slingPull(ev, true); this._slingRelease(false); }), o);
    for (const t of ["pointercancel", "lostpointercapture"]) el.addEventListener(t, min(() => this._slingRelease(true)), o);
  }
  _slingPoint(e, y) { const p = this._groundPoint(e, y), c = this._controls.target; return p && Math.hypot(p.x - c.x, p.z - c.z) < 80 ? [p.x, y, p.z] : null; }
  _slingPull(e, end) {
    const E = this._slingE, D = E.drag; if (!D || !(this._chooseWasTouched(D, e) || end)) return;
    const f = copyOf(D.f0);
    if (D.along) {
      const A = D.along, r = this._canvas.getBoundingClientRect(), h = nearestAlong(A.S, e.clientX - r.left, e.clientY - r.top, A.path, A.tapped ? null : A.u); if (!h) return; A.tapped = false;
      A.u = follow(A.path, A.u0, A.u, h.s); const l = stretch(A.path, A.u0, A.u, this._snapNow(e)); if (l.length < 2 || lengthM({ d: [l] }) < 0.1) { D.touched = false; return this._slingShow(D, D.f0); }
      Object.assign(f, { d: [l], s: 0, f: FIXED[A.path.kind] ? A.path.kind : "own" }); A.wide = this._slingFits(f); E.d = 0; E.i = l.length - 2;
    } else if (D.draw) {
      const p = this._slingPoint(e, D.a[1]); if (!p) return; const b = this._slingSnap(p, D.a, f, e); if (spacing(D.a, b) < 0.1) { D.touched = false; return this._slingShow(D, D.f0); }
      if (E.fresh === "about") f.d = [[D.a, b]]; else if (E.fresh === "part") f.d.push([D.a, b]); else f.d[E.d].push(b);
      E.d = E.fresh === "about" ? 0 : E.fresh === "part" ? f.d.length - 1 : E.d; E.i = f.d[E.d].length - 2;
    } else {
      const l = f.d[D.d], n = l[D.n], p = this._slingPoint(e, n[1]); if (!p) return;
      const q = this._slingSnap([p[0] - D.g[0], n[1], p[2] - D.g[1]], l[D.n - 1] || l[D.n + 1], f, e); if ([l[D.n - 1], l[D.n + 1]].some((x) => x && spacing(x, q) < 0.02)) return;
      l[D.n] = q;
    }
    const error = slingError(f); if (error) return this._finSaid(error);
    D.touched = true; this._slingShow(D, f);
  }
  _slingShow(D, f) { if (f === D.f0) this._slingBack(D); else { this._slingAssign(this._slingE.ent, f); this._slingField(); } this._drawNow(); }
  _slingBack(D) { const id = this._slingE.ent; this._slingAssign(id, D.before.lightString.form); this._lampAssign(id, D.before.x, D.before.z); }
  _slingRelease(cancel) {
    const E = this._slingE, D = E.drag; if (!D) return; E.drag = null; D.ac.abort(); if (D.i) D.i.classList.remove("tar"); if (!this._lampM.has(E.ent)) return;
    if (cancel || !D.touched) {
      if (D.touched) this._slingBack(D); [E.d, E.i] = D.choice; D.wait(); this._slingField(); this._drawNow();
      if (D.draw && !cancel && D.newStart) { E.start = D.a; E.along = D.along; this._finSaid("The strip starts here. Tap where the segment should end."); }
      return;
    }
    this._undoNote("lamp", E.ent, D.before, D.along ? "Redrew" : D.draw ? (E.fresh === "about" ? "Redrew" : "Extended") : "Changed the shape of"); D.wait(["lamp"]);
    if (D.draw) { E.fresh = null; E.start = null; } if (D.along) { E.draw = false; E.along = null; this._canvas.style.cursor = ""; }
    const f = this._slingNow(E.ent), [a, b] = this._slingSelected(f); this._slingPanel(D.along ? say({ edge: "Along the eaves: {a}.", deck: "Along the edge of the deck: {a}.", rail: "Along the railing: {a}." }[D.along.path.kind] || alongText(D.along.path.kind), { a: m1(lengthM(f)) }) + (D.along.wide ? ` ${say("The lamps are {n} cm apart, or there would be too many.", { n: cm(f.cc) })}` : "") : say(D.draw ? "The distance is {a} cm. Keep drawing, or tap Stop drawing." : "The distance is {a} cm.", { a: cm(spacing(a, b)) })); this._drawNow(); this._lampSave(E.ent);
  }
  _slingDraw(kind) {
    const E = this._slingE; E.draw = !!kind; E.fresh = kind === "vidare" ? null : kind; E.start = E.along = null; this._canvas.style.cursor = kind ? "crosshair" : "";
    this._slingPanel(!kind ? "Drag the round handles, or choose a segment and type the measurements." : kind === "along" ? ALONG : kind === "vidare" ? "Drag from the end of the strip to where it should go, or tap where the next corner should be." : "Drag in the picture where the strip should sit, or tap first where it starts and then where it ends."); this._drawNow();
  }
  _slingPress(e) {
    const E = this._slingE; if (E.drag) { e.stopImmediatePropagation(); return true; }
    if ((e.pointerType === "mouse" && e.button) || e.isPrimary === false) return false;
    const f = this._slingNow(E.ent);
    if (E.draw && E.fresh === "along") {   // beside the lines the picture is turned as usual
      const r = this._canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, W = E.along, screen = (p) => this._handDisplay(new THREE.Vector3(...p)); let h; this._cam.updateMatrixWorld();
      if (W) { const S = samples(W.path, screen), q = nearestAlong(S, x, y, W.path); h = q && q.off <= 60 ? { path: W.path, S } : null; } else h = pick(this._slingEdges(), screen, x, y, this._cam.position.toArray());
      if (!h) return false; e.stopImmediatePropagation(); e.preventDefault();
      this._slingDragBegin(e, this._canvas, { draw: true, along: { path: h.path, S: h.S, u0: W ? W.u0 : h.s, u: W ? W.u0 : h.s, tapped: !!W }, a: W ? [...E.start] : [...h.p], newStart: !W }); return true;
    }
    if (E.draw) {
      e.stopImmediatePropagation(); e.preventDefault();
      const l = f.d[Math.min(E.d, f.d.length - 1)]; let a = E.start || (E.fresh ? null : l[l.length - 1]), newStart = false;
      if (!a) { const p = this._slingPoint(e, f.d[0][0][1]); if (!p) return true; a = this._slingSnap(p, null, f, e); newStart = true; }
      this._slingDragBegin(e, this._canvas, { draw: true, a: [...a], newStart }); return true;
    }
    const r = this._canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, sk = (p) => this._handDisplay(new THREE.Vector3(...p)); let m = null;
    f.d.forEach((l, d) => l.slice(1).forEach((q0, i) => {
      const p = sk(l[i]), q = sk(q0); if (!p || !q) return; const dx = q[0] - p[0], dy = q[1] - p[1], t = Math.max(0, Math.min(1, ((x - p[0]) * dx + (y - p[1]) * dy) / (dx * dx + dy * dy || 1))), s = Math.hypot(p[0] + dx * t - x, p[1] + dy * t - y);
      if (s <= 22 && (!m || s < m.s)) m = { s, d, i };
    }));
    if (!m) return false;
    e.stopImmediatePropagation(); e.preventDefault(); E.d = m.d; E.i = m.i; this._slingPanel(); this._drawNow(); return true;
  }


  _slingSync() {
    const E = this._slingE; if (!E) return;
    if (!this._lampMove || this._lampSelected !== E.ent || this._panel.hidden || !this._slingGoes(E.ent) || this._isLast("lamp", E.ent)) { this._slingOf(); if (this._lampMove && this._lampSelected === E.ent && !this._panel.hidden) this._showLamp(E.ent); return; }
    let el = this._slingEl; if (!el || !el.isConnected) { el = this._slingEl = document.createElement("div"); el.className = "slh"; el.setAttribute("aria-hidden", "true"); el.innerHTML = "<span></span>"; this._canvas.after(el); }
    const f = this._slingNow(E.ent), [a, b] = this._slingSelected(f), hand = [...el.querySelectorAll("i")], txt = el.querySelector("span"); let k = 0;
    el.hidden = false; el.classList.toggle("ritar", E.draw); this._cam.updateMatrixWorld();
    f.d.forEach((l, d) => l.forEach((p, n) => {
      let i = hand[k++]; if (!i) { i = document.createElement("i"); i.addEventListener("pointerdown", (ev) => this._slingTake(ev, i)); el.insertBefore(i, txt); }
      const q = this._handDisplay(new THREE.Vector3(...p)); i.hidden = !q; i.dataset.d = d; i.dataset.n = n; i.className = `${d === E.d && (n === E.i || n === E.i + 1) ? "v" : ""}${E.drag && E.drag.i === i ? " tar" : ""}`; if (q) i.style.transform = `translate(${q[0].toFixed(1)}px,${q[1].toFixed(1)}px)`;
    }));
    for (const i of hand.slice(k)) i.remove();
    const A = this._handDisplay(new THREE.Vector3(...a)), B = this._handDisplay(new THREE.Vector3(...b)); txt.hidden = !A || !B || Math.hypot(A[0] - B[0], A[1] - B[1]) < 90;
    if (!txt.hidden) { txt.textContent = `${cm(spacing(a, b))} cm${vertical(a, b) ? "" : ` · ${degrees(a, b)}°`}`; txt.style.transform = `translate(${(A[0] + B[0]) / 2}px,${(A[1] + B[1]) / 2 - 20}px) translate(-50%,-50%)`; }
  }
  _slingTake(e, i) {
    const E = this._slingE; if (!E || E.drag || E.draw || (e.pointerType === "mouse" && e.button)) return; e.preventDefault(); e.stopPropagation();
    const d = Number(i.dataset.d), n = Number(i.dataset.n), p = this._slingNow(E.ent).d[d][n], q = this._slingPoint(e, p[1]), swap = E.d !== d || (E.i !== n && E.i !== n - 1);
    if (swap) { E.d = d; E.i = Math.max(0, n - 1); this._slingPanel(); }
    this._slingDragBegin(e, i, { d, n, i, g: q ? [q[0] - p[0], q[2] - p[2]] : [0, 0] }); this._drawNow();
  }
  _slingLines() { const E = this._slingE, f = this._slingNow(E.ent); if (E.draw && E.fresh === "along" && !(E.drag && E.drag.touched)) return { lines: E.along ? [E.along.path.l] : this._slingEdges().map((p) => p.l), points: E.start ? [E.start] : [] }; return { lines: f.d, points: [...(f.cc >= 0.25 ? toPoints(f) : []), ...(E.start ? [E.start] : [])], selected: this._slingSelected(f) }; }
}
export { LightString as Methods };
