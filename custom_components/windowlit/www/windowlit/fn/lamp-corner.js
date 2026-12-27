

import { TYPES } from "./kit.js";
import { say } from "./lang.js";
import { wallSurfaces } from "./wall-surfaces.js";
import { MAX_LENGTH } from "./lamp-build.js";
import { MAX_CORNER, cornerField, cornerLength, cornerWorld } from "./lamp-bend.js";

const m1 = (m) => (Math.round(m * 100) / 100).toString().replace(".", globalThis.sgD || ",") + " m", ROOF = /^(roof|edge)$/;

function editor(m) {
  const k = m.k, u = m.draft, id = u.id, plan = TYPES[u.type].modeKey !== "height", ac = new AbortController(), ed = Object.create(k);
  let fixed = "own";
  const up = (f) => (ROOF.test(f) ? u.m[2] / 100 : 0);
  const tonight = ([x, y, z]) => {
    const r = k._roomAt(x, z) || k._roomAt(u.x, u.z), d = u.m[1] / 200 + 0.02; if (!r || !r.box) return [x, y, z];
    const b = wallBox(k._data, r.box, true), j = (v, a, c) => (v < a + d && v > a - 0.2 ? a + d : v > c - d && v < c + 0.2 ? c - d : v); return [j(x, b[0], b[2]), y, j(z, b[1], b[3])];
  };
  const field = (f) => { const o = ROOF.test(f.f) ? up(f.f) : up(fixed), n = cornerField(u, (f.f === "wall" ? f.d[0].map(tonight) : f.d[0]).map(([x, y, z]) => [x, plan ? u.y : y - o, z])); if (!plan) n.height = Math.round((n.y - m.floorUnder({ ...u, ...n })) * 1000) / 10; return n; };
  const error = (f) => {
    const P = f.d[0]; if (P.length > MAX_CORNER) return say("The lamp may have at most {n} corners.", { n: MAX_CORNER - 2 });
    if (cornerLength(P) > MAX_LENGTH) return say("The lamp may be at most {n} metres.", { n: MAX_LENGTH });
    const h = field(f).height; return h < -0.5 ? say(u.mark ? "The lamp would end up below the ground." : u.deck ? "The lamp would end up below the deck." : "The lamp would end up below the floor.") : h > 2000 ? "The light would be mounted higher than 20 metres." : null;
  };
  Object.defineProperty(ed, "shadowRoot", { value: k.shadowRoot });
  let shown = null; const show = () => {   // the lines to press on: the card draws them for its own lamps, and here for the one that is furnished
    const E = ed._slingE, f = E && E.draw && E.fresh === "along" && ed._slingLines(), sig = f && !f.selected ? JSON.stringify([f.lines, f.points]) : ""; if ((shown ? shown.userData.sig : "") === sig) return;
    if (shown) { k._scen.remove(shown); shown.userData.hose(); shown = null; } if (sig) { shown = k._lampFormGroup(f, "lampSelected"); shown.userData.sig = sig; k._scen.add(shown); }
  };
  Object.assign(ed, {
    _slingOne: true, _slingIndoors: () => !!k._roomAt(u.x, u.z), _slingSync() { k._slingSync.call(this); show(); },
    _panel: m.panel, _lampMove: true, _lampSelected: id, _lampM: new Map([[id, {}]]), _slingEl: null,
    _slingE: { ent: id, d: 0, i: 0, draw: false, fresh: null, start: null, indoor: false },
    _drawNow: () => k._drawNow(), _name: () => u.nameLabel, _isLast: () => m.last(), _slingGoes: () => m.turnedOn && m.draft === u && !!u.type && !m.saving,
    _undoPos: () => ({}), _undoNote() {}, _undoStep() {}, _saverLater() {}, _saverWait: () => () => {},
    _slingNow: () => ({ d: [cornerWorld(u).map(([x, y, z]) => [x, y + up(fixed), z])], cc: 1, s: 0, f: fixed }),
    _slingAssign(_, f) { const n = field(f); if (n.height < 0) n.height = 0; Object.assign(u, n); fixed = f.f; m.land(true); m.showRatio(); },
    _slingOthers(f, performed, text, collect, only) {
      const e = error(f); if (e) { this._slingField(); this._finSaid(e); return false; }
      this._slingAssign(id, f); if (only) this._slingField(); else { this._slingPanel(text); if (!collect) this._slingIsVisible(); } this._finSaid(text + k._collisionText()); return true;
    },
    _slingShow(D, f) { const e = f !== D.f0 && error(f); if (e) return this._finSaid(e); this._slingAssign(id, f); this._slingField(); },
    _slingBack(D) { this._slingAssign(id, D.f0); },
    _lampSave: () => m.notify(`${m.lampText(u)}. ${m.placeText()}`),
    _slingSum: (f) => `${u.seg ? say("{a} long, {n} lamps.", { a: m1(cornerLength(f.d[0])), n: u.seg }) : say("{a} long.", { a: m1(cornerLength(f.d[0])) })} ${say(u.fresh ? "Saved when you press Add." : "Saved when you press Save.")}`,
    _slingPanel(text) {
      const iImage = m.furnish.iBarsFocus() && k.shadowRoot.activeElement; k._slingPanel.call(this, text); if (iImage) iImage.focus({ preventScroll: true });
      const p = m.panel, away = (s) => p.querySelectorAll(s).forEach((x) => x.remove()), indoor = !!k._roomAt(u.x, u.z);
      away(".ph .x,[data-sling=part]"); for (const n of ["cc", "s", ...(plan ? ["h1", "h2"] : [])]) { const i = p.querySelector(`[data-slf=${n}]`); if (i) i.closest("label").remove(); }
      if (plan) away("[data-sling=level]"); if (plan || indoor) away("[data-sling=fixed][data-v=roof],[data-sling=fixed][data-v=edge]"); if (indoor && !k._roomAt(u.x, u.z).outdoor) away("[data-sling=fixed][data-v=rail],[data-sling=fixed][data-v=deck]"); if (indoor && plan) away("[data-sling=round],[data-sling=along]");
      p.querySelector("legend + .slsum").parentElement.querySelector("legend").textContent = "The whole lamp";
    },
    _fly: (...a) => k._fly(...a),
    _slingIsVisible() {
      if (k._fmUp || k._gaOn) return m.furnish.iImage(); if (k._roomAt(u.x, u.z)) m.furnish.indoors();
      k._fmView ||= { p: k._cam.position.clone(), t: k._controls.target.clone(), shown: k._displayMode };
      k._cam.updateMatrixWorld(); k._slingIsVisible.call(Object.create(this, { _panel: { value: { getBoundingClientRect: () => { const r = k._canvas.getBoundingClientRect(), b = m.furnish.bars.getBoundingClientRect(); return { width: r.width, top: b.height ? b.top : r.bottom }; } } } }));
    },
    _showLamp() { const iImage = m.furnish.iBarsFocus(); m.cornerClose(); m.draw(); const b = iImage ? m.furnish.bars.querySelector(".hu") : m.panel.querySelector("[data-fm=corner]"); if (b) b.focus({ preventScroll: true }); },
    teardown() { this._slingOf(); show(); ac.abort(); if (this._slingEl) this._slingEl.remove(); m.panel.removeAttribute("aria-label"); },
  });
  const o = { signal: ac.signal }, turnedOn = (t, f) => m.panel.addEventListener(t, f, o);
  turnedOn("click", (e) => { const b = e.target.closest("[data-sling]"); if (b) { e.stopPropagation(); ed._slingClick(b.dataset.sling, b.dataset.v); } });
  turnedOn("change", (e) => { if (e.target.dataset.slf) { e.stopPropagation(); ed._slingWrite(e.target); } });
  turnedOn("keydown", (e) => { if (e.key === "Enter" && e.target.dataset.slf) { e.preventDefault(); e.stopPropagation(); ed._slingWrite(e.target); } });
  k._canvas.addEventListener("pointerdown", (e) => { if (!k._cctv && !k._gaOn) ed._slingPress(e); }, { capture: true, signal: ac.signal });
  return ed;
}

function wallBox(d, box, open) {
  return box.map((v, i) => {
    const j = i % 2, s = i < 2 ? 1 : -1, [o1, o2] = [box[1 - j], box[3 - j]];
    const L = wallSurfaces(d).filter((w) => w.n[j] * s > 0.99 && w.y1 < 1 && Math.abs(w.a[j] - v) < 0.25 && Math.min(Math.max(w.a[1 - j], w.b[1 - j]), o2) - Math.max(Math.min(w.a[1 - j], w.b[1 - j]), o1) > 0.2).map((w) => w.a[j] * s);
    return L.length ? Math.max(...L) * s : open ? -s * Infinity : v;
  });
}

export const CORNER = {
  cornerOpenUp() {
    const u = this.draft; if (!u || !this.lampLong(u) || this.busy() || this.k._readStop("fm", u.id) || this.withStop()) return;
    this.cornerEd = editor(this); this.showRatio(); this.draw(); this.cornerEd._slingIsVisible();
    const b = this.panel.querySelector("[data-sling=draw]"); if (b) b.focus({ preventScroll: true });
    this.notify("Drag the round handles, or press Split in the middle to get a corner.");
  },
  cornerClose() { const e = this.cornerEd; if (!e) return; this.cornerEd = null; e.teardown(); if (this.draft && this.draft.type) this.showRatio(); },
  cornerRat() {
    const u = this.draft; if (!u || !u.corner) return; u.corner = undefined; this.showRatio(); this.draw(); this.furnish.iImage(); this.notify(`${say("The lamp is straight.")} ${this.placeText()}`);
    const b = this.panel.querySelector("[data-fm=corner]"); if (b) b.focus({ preventScroll: true });
  },
  cornerHtml(u) {
    return `<p>${u.corner ? `${this.lampText(u)}.` : "Does the lamp go around a corner or up and down? Change the shape."}</p><div class="fmk"><button type="button" data-fm="corner">Change the shape</button>${u.corner ? `<button type="button" data-fm="hornrat">Straighten</button>` : ""}</div>`;
  },

  lampStart(u) {
    const r = this.k._roomAt(u.x, u.z), b = r && r.box && wallBox(this.k._data, r.box); if (!b || u.corner || !this.lampLong(u)) return;
    const L = u.m[0] / 100, d = u.m[1] / 200 + 0.02, W = b[2] - b[0], D = b[3] - b[1], x = (b[0] + b[2]) / 2, z = (b[1] + b[3]) / 2, list = u.type === "lm_list", before = { x: u.x, z: u.z, aimDir: u.aimDir, m: u.m, corner: undefined }, F = [];
    const alongX = (zz) => L < W - 0.1 && F.push({ x, z: zz, aimDir: 0 }), alongZ = (xx) => L < D - 0.1 && F.push({ x: xx, z, aimDir: 90 });
    const middle = () => { if (W >= D) { alongX(z); alongZ(x); } else { alongZ(x); alongX(z); } }, wall = () => { alongX(b[1] + d); alongX(b[3] - d); alongZ(b[0] + d); alongZ(b[2] - d); };
    if (list) { wall(); middle(); } else { middle(); wall(); }
    const R = [[b[0] + d, b[1] + d], [b[2] - d, b[1] + d], [b[2] - d, b[3] - d], [b[0] + d, b[3] - d]];
    for (let s = 0; s < 4; s++) {
      const P = [[R[s][0], 0, R[s][1]]]; let remaining = L;
      for (let i = 1; i < 5 && remaining > 0.02; i++) { const a = P[P.length - 1], q = R[(s + i) % 4], l = Math.hypot(q[0] - a[0], q[1] - a[2]), t = Math.min(1, (i === 4 ? Math.min(remaining, l - 0.05) : remaining) / l); P.push([a[0] + (q[0] - a[0]) * t, 0, a[2] + (q[1] - a[2]) * t]); remaining -= l * t; }
      if (remaining <= 0.02) { const { y, m, ...n } = cornerField({ ...u, aimDir: 0 }, P); F.push(n); }
    }
    let bestOf = null;
    for (const f of F) { Object.assign(u, before, f); this.land(true); const n = this.k._collisions().length; if (!bestOf || n < bestOf.n) bestOf = { n, f }; if (!n) break; }
    Object.assign(u, before, bestOf ? bestOf.f : {}); this.land(true);
  },
};
