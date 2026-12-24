


import { say } from "./lang.js";
const CSS = `.sgprova{position:absolute;top:8px;left:50%;transform:translateX(-50%);z-index:5;max-width:calc(100% - 16px);box-sizing:border-box;padding:6px 12px;border-radius:var(--sg-r);background:var(--sg-bakgrund);color:var(--sg-text);border:2px dashed currentColor;font:600 14px/1.3 system-ui,sans-serif;pointer-events:none;text-align:center}`;

class TryOut {
  constructor(k, e, turnedOn) { this.k = k; this.e = e; this.turnedOn = turnedOn; this.cache = null; }
  over(h) {
    const s = h && h.states && h.states[this.e]; if (!s) return h;
    if (this.cache && this.cache.h === h) return this.cache.v;
    const v = Object.create(h), st = Object.assign({}, h.states), a = Object.assign({}, s.attributes);
    if (this.turnedOn && !a.brightness) a.brightness = 255;
    st[this.e] = Object.assign({}, s, { state: this.turnedOn ? "on" : "off", attributes: a }); v.states = st;
    this.cache = { h, v }; return v;
  }
}

function sign(k, text) {
  const c = k._canvas, f = c && c.parentElement; if (!f) return;
  let el = f.querySelector(".sgprova");
  if (!text) { if (el) el.remove(); return; }
  if (!k.shadowRoot.querySelector("#sgprova-css")) { const s = document.createElement("style"); s.id = "sgprova-css"; s.textContent = CSS; k.shadowRoot.appendChild(s); }
  if (getComputedStyle(f).position === "static") f.style.position = "relative";
  if (!el) { el = document.createElement("div"); el.className = "sgprova"; el.setAttribute("aria-hidden", "true"); f.appendChild(el); }
  el.textContent = text;
}

function drawAbout(k) { if (k._hassLive && k.isConnected) k.hass = k._hassLive; }

export const tryOutText = (turnedOn) => say(turnedOn ? "Test: the lamp is shown on in 3D. Home Assistant is not affected." : "Test: the lamp is shown off in 3D. Home Assistant is not affected.");


export function tryOut(k, e, turnedOn) {
  const before = k._tryOut;
  if (turnedOn == null || !e) { if (!before) return false; k._tryOut = null; sign(k, ""); drawAbout(k); return true; }
  k._tryOut = new TryOut(k, e, turnedOn); sign(k, say(turnedOn ? "Trying out – on, not for real" : "Trying out – off, not for real")); drawAbout(k); return true;
}


export function tryOutHtml(k, e) {
  if (!e || !(k._hass && k._hass.states && k._hass.states[e])) return "";
  const p = k._tryOut && k._tryOut.e === e ? k._tryOut.turnedOn : null;
  const b = (v, t) => `<button type="button" data-lmprova="${v ? 1 : 0}" aria-pressed="${p === v}">${t}</button>`;
  return `<div class="fmk" role="group" aria-label="Try in 3D without changing the lamp">${b(true, "Try on")}${b(false, "Try off")}${p == null ? "" : `<button type="button" data-lmprova="">Stop trying</button>`}</div>
    <p>${p == null ? "Try shows the lamp on or off in 3D. Home Assistant is not affected." : `<strong>${tryOutText(p)}</strong> The test ends when you leave the lamp.`}</p>`;
}
