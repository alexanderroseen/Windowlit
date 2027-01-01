






import { THREE, styleEl } from "../../overview.js";
import { icon } from "../icons.js";
import { t } from "../lang.js";
import { itemsIcon, needRoom } from "../item-names.js";
import { PLAYERS, listsOf } from "../home-lists.js";

const NARROW = 760, SURFACE = 48, LL = 24,STEP = [[0, 0], [0, -26], [0, 26], [-26, 0], [26, 0], [-20, -20], [20, 20], [0, -40], [0, 40], [-40, 0], [40, 0]];
const CSS = `
  .sgnl{position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:1}
  .sgnl[hidden]{display:none}
  .sgnl .nl{position:absolute;left:0;top:0;width:${SURFACE}px;height:${SURFACE}px;margin:0;padding:0;border:0;background:none;cursor:pointer;pointer-events:auto;visibility:hidden;color:var(--sg-text);font:inherit;border-radius:50%}
  .sgnl .nl.syns{visibility:visible}
  .sgnl .nl.under:not(:hover):not(:focus-visible){opacity:.5}
  :host .sgnl button.nl{transition:none}   
  .sgnl .pk{position:absolute;left:50%;top:50%;width:12px;height:12px;margin:-6px 0 0 -6px;border-radius:50%;background:var(--sg-yta-panel);border:2px solid var(--sg-text-2);box-sizing:border-box;box-shadow:var(--sg-skugga-1)}
  .sgnl .nl[data-s=tand] .pk{width:16px;height:16px;margin:-8px 0 0 -8px;background:var(--sg-tand);border-color:var(--sg-ljus-ink)}
  .sgnl .nl[data-s=warn] .pk{width:24px;height:24px;margin:-12px 0 0 -12px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:var(--sg-fara-yta);border:1.5px solid var(--sg-fara-kant);display:flex;align-items:center;justify-content:center}
  .sgnl .nl[data-s=warn] .pk::after{content:"!";transform:rotate(45deg);color:var(--sg-fara-text);font-weight:700;font-size:13px;line-height:1}
  .sgnl .nl[data-s=warn] .pk.ik::after{content:none}
  .sgnl .nl[data-s=warn] .pk>.sg-i{transform:rotate(45deg);width:14px;height:14px;color:var(--sg-fara-text)}
  .sgnl .nl.vald .pk{outline:2px solid var(--sg-aktiv);outline-offset:2px}
  .sgnl .et{display:none;position:absolute;left:${SURFACE - 6}px;top:50%;transform:translateY(-50%);width:max-content;max-width:min(20em,var(--etmax,20em));overflow-wrap:anywhere;overflow:hidden;text-align:left;
    padding:3px 8px;border-radius:var(--sg-r-stor,14px);background:var(--sg-yta-panel);border:1px solid var(--sg-kant-svag);font-size:max(13px,var(--sg-fs-s));line-height:1.25;box-shadow:var(--sg-skugga-1)}
  /* UX-PRO-F4: long label wraps onto two lines instead of being clipped; radius 14 px = pill on one line, rounded box on two */
  .sgnl .nl.vanster .et{left:auto;right:${SURFACE - 6}px}
  .sgnl .nl.under .et{left:50%;top:${SURFACE - 4}px;transform:translateX(calc(-50% + var(--dx,0px)))}   
  .sgnl .nl.etk .et,.sgnl .nl:hover .et,.sgnl .nl:focus-visible .et{display:block}
  .sgnl .nl:hover,.sgnl .nl:focus-visible{z-index:2}
  /* The plan has a dot for every lamp and a sign for every room: there only what is wrong in a room has a pin. The keyboard still finds the others. */
  .sgnl.plan .nl:not([data-s=warn]){pointer-events:none}.sgnl.plan .nl:not([data-s=warn],:focus-visible)>*{display:none}
  
  .sgnl .nl.ovan .et{left:50%;top:auto;bottom:${SURFACE / 2 + 6 + LL}px;transform:translateX(calc(-50% + var(--dx,0px)))}
  .sgnl .ll{display:none;position:absolute;left:50%;bottom:${SURFACE / 2 + 6}px;width:2px;height:${LL}px;margin-left:-1px;background:var(--sg-text);box-shadow:0 0 0 1px var(--sg-yta-panel)}
  .sgnl .nl[data-s=warn].ovan .et{bottom:${SURFACE / 2 + 12 + LL}px}
  .sgnl .nl[data-s=warn] .ll{bottom:${SURFACE / 2 + 12}px;height:${LL - 6}px}
  .sgnl .nl.etk.ovan .ll{display:block}
  
  .sgnl .et b{display:block;font-weight:var(--sg-vikt-halv,600)}
  .sgnl .et small{display:block;font-size:inherit;font-weight:var(--sg-vikt-halv,600);color:var(--sg-text-2)}
  .sgnl .et small:not([hidden])+b{font-weight:400;color:var(--sg-text-2)}
  .sgnl .nl[data-s=tand] .et small{color:var(--sg-ljus-text)}
  .sgnl .nl[data-s=warn] .et{border-color:var(--sg-fara-kant)}
  .sgnl .nl[data-s=warn] .et small{color:var(--sg-varning)}
  .sgnl .nl:focus-visible{outline:2px solid var(--sg-fokus);outline-offset:-2px;box-shadow:none}
  @media (prefers-reduced-motion: no-preference){.sgnl .nl.syns .pk{transition:transform .2s}}
  .med{z-index:2}   `;
const turnOnTxt = (h, n) => t(h, "{n} on", { n });



export function playingGroups(k) {
  const out = new Set(), h = k._hassLive || k._hass, S = (h && h.states) || {};
  for (const id of listsOf(h).of(PLAYERS)) {
    if (S[id].state !== "playing") continue;
    const room = k._entRoom && k._entRoom(id), g = room && k._roomGroup && k._roomGroup[room];
    if (g) out.add(g.id);
  }
  return out;
}

export const dimmed = (y, below, important) => !important && below != null && y < below;
/** With the roof on, the names of all rooms with a light on would cover it: a dot says that. A name stands by the chosen room and where something happens, in this order: chosen, wrong, music. At most ROOF_NAMES of them.
 *  list: [{ id, s, plays }] with s as in data-s. Gives the ids. Every other name is there when its dot is pointed at, has the focus or is chosen, and in the list of rooms. */
export const ROOF_NAMES = 2;
export function roofNames(list, selected) {
  const rank = (p) => (p.id === selected ? 0 : p.s === "warn" ? 1 : p.plays ? 2 : 3);
  return new Set(list.filter((p) => rank(p) < 3).sort((a, b) => rank(a) - rank(b)).slice(0, ROOF_NAMES).map((p) => p.id));
}
export class Needles {
  constructor(k, before) {
    this.k = k; this.p = new THREE.Vector3(); this.poster = []; this.data = null;
    this.style = styleEl(CSS); k.shadowRoot.appendChild(this.style);
    const el = (this.el = document.createElement("div")); el.className = "sgnl"; el.hidden = true;
    el.setAttribute("role", "group"); el.setAttribute("aria-label", "Rooms in the view – choose a room");
    before.after(el);
    el.addEventListener("click", (e) => { const b = e.target.closest(".nl"); if (b) this.choose(b.dataset.g); });
    el.addEventListener("keydown", (e) => this.tangent(e));

    if (typeof ResizeObserver === "function") this.ro = new ResizeObserver((t) => {
      let about = false; for (const x of t) { const p = this.poster.find((q) => q.e.lastChild === x.target); if (p && p.w && Math.abs(x.target.offsetWidth - p.w) > 2) { p.w = 0; about = true; } }
      if (about && !this.aboutOn) { this.aboutOn = true; requestAnimationFrame(() => { this.aboutOn = false; this.putAt(); }); }
    });
  }
  stop() { if (this.ro) this.ro.disconnect(); this.el.remove(); this.style.remove(); }

  build() {
    const k = this.k; this.data = k._data; if (this.ro) this.ro.disconnect(); this.el.replaceChildren(); this.poster = [];
    const room = new Map((k._room || []).filter((r) => r.box).map((r) => [r.id, r])), surface = (r) => (r.box[2] - r.box[0]) * (r.box[3] - r.box[1]);
    for (const g of (k._data && k._data.roomGroups) || []) {
      const r = g.room.map((id) => room.get(id)).filter(Boolean).sort((a, b) => surface(b) - surface(a))[0]; if (!r) continue;
      const [a, b, c, d] = r.box, e = document.createElement("button");
      e.type = "button"; e.className = "nl"; e.dataset.g = g.id; e.tabIndex = -1;
      e.innerHTML = `<span class="pk" aria-hidden="true"></span><span class="ll" aria-hidden="true"></span><span class="et" aria-hidden="true"><small></small><b></b></span>`;
      this.el.appendChild(e); if (this.ro) this.ro.observe(e.lastChild);
      this.poster.push({ g, e, surface: surface(r), pos: new THREE.Vector3((a + c) / 2, (r.y || 0) + 0.4, (b + d) / 2), sig: "", w: 0 });
    }
  }


  warnings() {
    const k = this.k, sp = k._controlPanel, L = (this.L = sp && sp.L), out = new Map(); if (!L) return out;
    for (const p of L.need || []) {
      if (p.turnOff && !p.important) continue;
      const gid = needRoom(k, p); if (!gid) continue;
      (out.get(gid) || out.set(gid, []).get(gid)).push(p);
    }
    return out;
  }

  update(withoutPlacement) {
    const k = this.k; if (k._data !== this.data) this.build();
    const V = this.warnings(), M = playingGroups(k); let modified = false;
    for (const p of this.poster) {
      const n = p.g.light.filter((e) => k._on(e)).length, v = V.get(p.g.id) || [];
      const s = v.length ? "warn" : n ? "tand" : "", rad = v.length ? (v.length === 1 ? v[0].card || v[0].text :     t(k._hass, "{n} things need you", { n: v.length })) : n ? turnOnTxt(k._hass, n) : "";
      const ik = v.length === 1 ? itemsIcon(k, v[0]) : "", note = M.has(p.g.id) ? "♪ " + t(k._hass, "Playing") : "";
      const sig = s + "|" + [rad, note].filter(Boolean).join(" · ") + "|" + ik; if (sig === p.sig) continue;
      p.sig = sig; p.s = s; p.plays = !!note; p.w = 0; modified = true;
      p.e.dataset.s = s;
      const pk = p.e.firstChild; pk.innerHTML = ik ? icon(ik) : ""; pk.classList.toggle("ik", !!ik);
      p.e.querySelector("b").textContent = p.g.nameLabel; const sm = p.e.querySelector("small"); const txt = sig.split("|")[1]; sm.textContent = txt; sm.hidden = !txt;
      p.e.setAttribute("aria-label", `${p.g.nameLabel}: ${[rad || t(k._hass, "off (light)"), note && t(k._hass, "Playing")].filter(Boolean).join(", ")}`);
    }
    if (modified && !withoutPlacement) this.putAt();
  }

  putAt(hide = this.hidden) {
    this.hidden = !!hide; const k = this.k; if (!k._cam || !this.el.isConnected) return;
    if (k._controlPanel && k._controlPanel.L !== this.L) this.update(true);
    if (this.el.hidden !== !!hide) this.el.hidden = !!hide; if (hide) return;
    const plan = !!k._view2d; if (plan !== this.plan) { this.plan = plan; this.el.classList.toggle("plan", plan); for (const p of this.poster) p.w = 0; }
    const W = k._frame_el.clientWidth, H = k._frame_el.clientHeight, R = k._frame_el.getBoundingClientRect(), taken = [];

    const now = performance.now(); if (W !== this.mW || now - (this.fsT || 0) > 1000) {
      this.fsT = now; const keyNew = W + "|" + getComputedStyle(this.el).fontSize;
      if (keyNew !== this.mKeyNew) { this.mKeyNew = keyNew; this.mW = W; this.el.style.setProperty("--etmax", Math.max(120, W - 8) + "px"); for (const p of this.poster) p.w = 0; }
    }
    for (const q of k.shadowRoot.querySelectorAll(".topp button,.hem,.fnk,.tbk,.sgmerk,.sgvn button,.sgev button,.sgev li")) { const r = q.getBoundingClientRect(); if (r.width) taken.push([r.left - R.left, r.top - R.top, r.right - R.left, r.bottom - R.top]); }
    const over = (r, t) => r[0] < t[2] && r[2] > t[0] && r[1] < t[3] && r[3] > t[1], narrow = W < NARROW, collision = (r) => taken.some((t) => over(r, t));
    const silent = new Map(), collisionImportant = (r) => taken.some((t, i) => !silent.has(i) && over(r, t));
    const indoor = (r) => r[0] >= 0 && r[1] >= 0 && r[2] <= W && r[3] <= H;
    const weight = (p) => (p.g.id === k._selected ? 8 : 0) + (p.s === "warn" ? 4 : p.s === "tand" ? 2 : 0);
    const word = [...this.poster].sort((a, b) => weight(b) - weight(a) || b.surface - a.surface);
    k._cam.updateMatrixWorld();
    for (const p of word) {
      const selected = p.g.id === k._selected, important = selected || p.s === "warn";
      let isVisible = false;
      const v = this.p.copy(p.pos).project(k._cam);
      if (v.z <= 1 && v.z >= -1 && !(k._storeyAbove != null && p.pos.y > k._storeyAbove)) {
        const x0 = (v.x + 1) / 2 * W, y0 = (1 - v.y) / 2 * H;
        let x = null, y = null, rn;
        for (const [dx, dy] of STEP.slice(0, important || p.s ? 11 : 7)) { const r = [x0 + dx - SURFACE / 2, y0 + dy - SURFACE / 2, x0 + dx + SURFACE / 2, y0 + dy + SURFACE / 2]; if (indoor(r) && !collision(r)) { x = x0 + dx; y = y0 + dy; rn = r; break; } }
        if (x === null && important && indoor(rn = [x0 - SURFACE / 2, y0 - SURFACE / 2, x0 + SURFACE / 2, y0 + SURFACE / 2])) { x = x0; y = y0; }
        if (x !== null) { isVisible = true; if (!important && !p.s) silent.set(taken.length, p); taken.push(rn); p.xy = [x, y]; }
      }
      if (p.selected !== selected) { p.selected = selected; p.e.classList.toggle("vald", selected); if (selected) p.e.setAttribute("aria-current", "true"); else p.e.removeAttribute("aria-current"); }
      const under = dimmed(p.pos.y, k._storeyBelow, important);
      if (p.under !== under) { p.under = under; p.e.classList.toggle("under", under); }
      if (p.isVisible !== isVisible) { p.isVisible = isVisible; p.e.classList.toggle("syns", isVisible); }
    }
    const named = !plan && !k._isLgh?.() && k._displayMode !== 1 ? roofNames(word.filter((p) => p.isVisible).map((p) => ({ id: p.g.id, s: p.s, plays: p.plays })), k._selected) : null;
    for (const p of word.filter((p) => p.isVisible)) {
      const selected = p.selected, important = selected || p.s === "warn", [x, y] = p.xy;

          let lbl = plan ? p.s === "warn" : !!p.sig.split("|")[1] && (!narrow || important) || selected; if (named) lbl = named.has(p.g.id); let side = "", dx = 0;
          if (lbl) {
            if (!p.w) { p.e.classList.add("etk"); p.lbl = true; p.w = p.e.lastChild.offsetWidth || 120; p.h = p.e.lastChild.offsetHeight || 24; }
            const h = p.h / 2, right = [x + SURFACE / 2, y - h, x + SURFACE / 2 - 6 + p.w, y + h], vans = [x - SURFACE / 2 + 6 - p.w, y - h, x - SURFACE / 2, y + h];
            const lx = Math.max(2, Math.min(W - p.w - 2, x - p.w / 2)), under = [lx, y + SURFACE / 2, lx + p.w, y + SURFACE / 2 - 4 + p.h];
            const ob = y - (p.s === "warn" ? 12 : 6) - LL, above = [lx, ob - p.h, lx + p.w, ob];

            const free = (r, alla) => indoor(r) && !(alla ? collisionImportant(r) : collision(r));
            const take = (r) => { for (const [i, q] of silent) if (over(r, taken[i])) { taken[i] = [0, 0, 0, 0]; silent.delete(i); q.isVisible = false; q.e.classList.remove("syns"); } taken.push(r); };
            if (free(above, true)) { take(above); side = "above"; dx = Math.round(lx - (x - p.w / 2)); }
            else if (free(right, important)) take(right);
            else if (free(vans, important)) { take(vans); side = "left"; }
            else if (free(under, important)) { take(under); side = "under"; dx = Math.round(lx - (x - p.w / 2)); }
            else lbl = false;
          }
          if (p.lbl !== lbl) { p.lbl = lbl; p.e.classList.toggle("etk", lbl); }
          if (p.side !== side) { p.side = side; p.e.classList.toggle("vanster", side === "left"); p.e.classList.toggle("under", side === "under"); p.e.classList.toggle("ovan", side === "above"); }
          if (p.dx !== dx) { p.dx = dx; p.e.style.setProperty("--dx", dx + "px"); }
          const tr = `translate(${Math.round(x - SURFACE / 2)}px,${Math.round(y - SURFACE / 2)}px)`; if (p.tr !== tr) { p.tr = tr; p.e.style.transform = tr; }
    }
    this.raiding();
  }


  raiding() {
    const isVisible = this.visibleOnes(), a = this.k.shadowRoot.activeElement;
    const goal = isVisible.includes(a) ? a : isVisible.find((e) => e.dataset.g === this.k._selected) || isVisible.find((e) => e.dataset.s === "warn") || isVisible[0];
    for (const p of this.poster) { const t = p.e === goal ? 0 : -1; if (p.e.tabIndex !== t) p.e.tabIndex = t; }
  }
  visibleOnes() { return this.poster.filter((p) => p.isVisible).sort((a, b) => a.e.getBoundingClientRect().left - b.e.getBoundingClientRect().left).map((p) => p.e); }

  tangent(e) {
    const s = this.visibleOnes(), i = s.indexOf(e.target); if (i < 0) return;
    const fresh = { ArrowRight: s[i + 1], ArrowDown: s[i + 1], ArrowLeft: s[i - 1], ArrowUp: s[i - 1], Home: s[0], End: s[s.length - 1] }[e.key];
    if (!fresh) return;
    e.preventDefault(); e.stopPropagation();
    for (const b of s) b.tabIndex = b === fresh ? 0 : -1;
    fresh.focus({ preventScroll: true });
  }

  choose(gid) {
    const k = this.k; k._chooseGroup(gid, true);
    if (k._selected !== gid) return;
    this.putAt();
    setTimeout(() => { const h = k._sheet && !k._sheet.el.hidden && k._sheet.el.querySelector("h2"); if (h) { if (!h.hasAttribute("tabindex")) h.tabIndex = -1; h.focus({ preventScroll: true }); } }, 150);
  }


  allRoom() {
    const k = this.k, gid = k._selected;
    k._closePanel(false); k._restoreView(); this.putAt();
    const p = this.poster.find((q) => q.g.id === gid);
    if (p) { for (const q of this.poster) q.e.tabIndex = q === p ? 0 : -1; p.e.focus({ preventScroll: true }); }
    if (!p || k.shadowRoot.activeElement !== p.e) k._canvas.focus({ preventScroll: true });
  }
}
