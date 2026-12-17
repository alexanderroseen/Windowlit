// N15-25b: "Prova" – visa en kopplad lampa tänd eller släckt i 3D utan att röra Home Assistant.
// Kortets hass-setter lägger provet över HA:s läge (k._prova.over, som fn/styr.js gör med väntade lägen).
// Bara den här skärmen. Provet slutar när man lämnar lampan, tar bort kopplingen eller stänger Inred.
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

function sign(k, text) {   // skylten i bilden: provet syns även när panelen ligger över (telefon)
  const c = k._canvas, f = c && c.parentElement; if (!f) return;
  let el = f.querySelector(".sgprova");
  if (!text) { if (el) el.remove(); return; }
  if (!k.shadowRoot.querySelector("#sgprova-css")) { const s = document.createElement("style"); s.id = "sgprova-css"; s.textContent = CSS; k.shadowRoot.appendChild(s); }
  if (getComputedStyle(f).position === "static") f.style.position = "relative";
  if (!el) { el = document.createElement("div"); el.className = "sgprova"; el.setAttribute("aria-hidden", "true"); f.appendChild(el); }   // panelen meddelar provet för skärmläsare
  el.textContent = text;
}

function drawAbout(k) { if (k._hassLive && k.isConnected) k.hass = k._hassLive; }

export const tryOutText = (turnedOn) => `Prov: lampan visas ${turnedOn ? "tänd" : "släckt"} i 3D. Home Assistant påverkas inte.`;

// pa: true/false = prova tänd/släckt, null = sluta. Returnerar true om något ändrades.
export function tryOut(k, e, turnedOn) {
  const before = k._tryOut;
  if (turnedOn == null || !e) { if (!before) return false; k._tryOut = null; sign(k, ""); drawAbout(k); return true; }
  k._tryOut = new TryOut(k, e, turnedOn); sign(k, `Prov – ${turnedOn ? "tänd" : "släckt"}, inte på riktigt`); drawAbout(k); return true;
}

// panelens rad: två knappar (aria-pressed) och, under prov, texten om provet
export function tryOutHtml(k, e) {
  if (!e || !(k._hass && k._hass.states && k._hass.states[e])) return "";
  const p = k._tryOut && k._tryOut.e === e ? k._tryOut.turnedOn : null;
  const b = (v, t) => `<button type="button" data-lmprova="${v ? 1 : 0}" aria-pressed="${p === v}">${t}</button>`;
  return `<div class="fmk" role="group" aria-label="Prova i 3D utan att ändra lampan">${b(true, "Prova tänd")}${b(false, "Prova släckt")}${p == null ? "" : `<button type="button" data-lmprova="">Sluta prova</button>`}</div>
    <p>${p == null ? "Prova visar lampan tänd eller släckt i 3D. Home Assistant påverkas inte." : `<strong>${tryOutText(p)}</strong> Provet slutar när du lämnar lampan.`}</p>`;
}
