// KAM-1 (ägaren 2026-12-09): tryck på en kamera (symbolen i 3D eller Live i Kameror-raden) → kamerans livebild i kortets ark
// (fn/panel.js) och, om kameran har PTZ i HA, pilar, skyddspunkt och zoom. Bara skärmar vars profil får se kameror (kanSe).
// All styrning går genom kortets _anrop (fn/styr.js: Tidsresan, skärmlåset och profilen spärrar). Strömmen stängs med arket.
import { esc } from "../oversikt.js";
import { camera, ptzFor } from "./kamdata.js";
import { assign } from "./sprak.js";   // HX-3d3

const STEP_MS = 400;   // ett tryck på en pil = en kort vridning, sedan stopp
const ARROWS = [["up", "▲", "Vrid uppåt", "uppåt"], ["left", "◀", "Vrid åt vänster", "åt vänster"], ["right", "▶", "Vrid åt höger", "åt höger"], ["down", "▼", "Vrid nedåt", "nedåt"]];
const TANGENT = { ArrowUp: "up", ArrowLeft: "left", ArrowRight: "right", ArrowDown: "down" };
const DEAD = ["unavailable", "unknown"];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
/** PRODUKT-I43: säg när kameran slutade svara, inte bara att den inte svarar */
export function deadText(nameLabel, s, now = new Date()) {
  const d = s && s.last_changed ? new Date(s.last_changed) : null;
  if (!d || isNaN(d)) return `${nameLabel} svarar inte just nu.`;
  const hm = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  return `${nameLabel} har inte svarat sedan ${d.toDateString() === now.toDateString() ? hm : `${d.getDate()}/${d.getMonth() + 1} ${hm}`}.`;
}
const HOLD_MAX = 10000, TICK = 100;   // KAM-1b: en inhållen pil vrider tills den släpps, aldrig längre än så här
export async function holdWait(held, min = STEP_MS, max = HOLD_MAX, sleep = wait) {
  await sleep(min);
  for (let t = min; t < max && held(); t += TICK) await sleep(TICK);
}

// får den här skärmen se kamerabilden? (samma regel som HA:s more-info: profilen, och aldrig i barnläget)
export const canSe = (k, c) => !!c && k.profileAllows(c.image) && !k._childMode();

// HA:s egen spelare (WebRTC/HLS) om den går att få fram, annars MJPEG via camera_proxy_stream, annars ingen bild
async function powerEl(k, c) {
  const h = k._hassLive || k._hass, s = h && h.states && h.states[c.image];
  if (!s || DEAD.includes(s.state)) return null;
  if (!customElements.get("ha-camera-stream")) {
    try {   // spelaren laddas av HA först när ett kamerakort behöver den: be HA skapa ett osynligt kamerakort (som fn/klipp.js)
      const hj = window.loadCardHelpers && await window.loadCardHelpers();
      if (hj) {
        hj.createCardElement({ type: "picture-entity", entity: c.image, camera_view: "live", show_name: false, show_state: false });
        await Promise.race([customElements.whenDefined("ha-camera-stream"), wait(4000)]);
      }
    } catch (e) { /* faller tillbaka på MJPEG */ }
  }
  let el;
  if (customElements.get("ha-camera-stream") && h.callWS) {
    el = document.createElement("ha-camera-stream");
    Object.assign(el, { hass: h, stateObj: s, muted: true, controls: true, allowExoPlayer: false });
  } else {
    const src = s.attributes && s.attributes.entity_picture; if (!src) return null;
    el = document.createElement("img");
    el.src = src.replace("/api/camera_proxy/", "/api/camera_proxy_stream/");
    el.alt = `Livebild från ${c.nameLabel}`;
  }
  el.setAttribute("aria-label", `Livebild från ${c.nameLabel}`);
  return el;
}

export class CctvLive {
  constructor(k) { this.k = k; this.id = null; this.nr = 0; this.el = null; this.busy = new Set(); }
  get open() { const v = this.k._sheet && this.k._sheet.v; return !!v && v.id === "camera" && !!this.id; }

  openUp(id) {
    const k = this.k, c = camera(k, id); if (!c || !k._sheet) return;
    if (!canSe(k, c)) return k._interlockMedd();
    if (this.open && this.id === id) { k._sheet.el.querySelector("h2").focus({ preventScroll: true }); return; }
    this.id = id; this.nr++;
    k._sheet.openUp({ id: "camera", title: c.nameLabel, draw: (el) => this.draw(el), close: () => this.closed() });
  }
  close() { if (this.open) this.k._sheet.close({ silent: true }); }
  closed() { this.nr++; this.id = null; this.el = null; this.busy.clear(); }

  draw(el) {
    const k = this.k, c = camera(k, this.id), h = k._hassLive || k._hass, p = ptzFor(c, h), nr = this.nr;
    const time = k._timeT != null, read = !!(k._fn && k._fn.only()), s = h && h.states && h.states[c.image];
    this.el = el; this.sigZ = null;
    let ptz = "";
    if (p && (time || read)) ptz = `<p>${time ? "Kameran styrs inte i Tidsresan. Tryck Nu för att styra den." : "Den här skärmen styr ingenting, så kameran går inte att vrida här."}</p>`;
    else if (p) {
      const arrows = ARROWS.filter(([r]) => p.arrows[r]).map(([r, t, nameLabel]) => `<button type="button" data-ptz="${r}" aria-label="${nameLabel}">${t}</button>`).join("") +
        (p.home ? `<button type="button" data-ptz="home" aria-label="Tillbaka till skyddspunkten">Hem</button>` : "");
      const zoom = p.zoom ? `<div class="sgkam-zoom" role="group" aria-label="Zoom"><button type="button" data-ptz="zut" aria-label="Zooma ut">−</button>` +
        `<span class="sgkam-zv">${esc(this.zoomText(h, p))}</span><button type="button" data-ptz="zin" aria-label="Zooma in">+</button></div>` : "";
      const pre = p.preset ? `<p><label>Förinställning <select data-preset style="min-height:44px"><option value="">Välj läge …</option>` +
        h.states[p.preset].attributes.options.map((o) => `<option value="${esc(o)}">${esc(o)}</option>`).join("") + `</select></label></p>` : "";
      ptz = `<div class="sgkam-ptz">${arrows ? `<div class="sgkam-pilar" role="group" aria-label="Vrid ${esc(c.nameLabel)}">${arrows}</div>` : ""}${zoom}</div>` +
        pre + (arrows ? `<p>Ett tryck vrider kameran en bit, håll in för längre. Med tangentbordet: piltangenterna när en pil har fokus.</p>` : "");
    }
    const dead = !s || DEAD.includes(s.state);
    el.innerHTML = `<div class="sgkam"><div class="sgkam-bild"${dead ? "" : ' aria-busy="true"'}><p>${dead ? esc(deadText(c.nameLabel, s)) : "Startar livebilden …"}</p></div>` +
      (time ? `<p>Bilden är live, inte från vald tid i Tidsresan.</p>` : "") + ptz +
      `<p><button type="button" class="sg-lank" data-ptz="ha">Öppna i Home Assistant</button></p></div>`;
    const arrow = ".sgkam-pilar button:not([data-ptz=home])";
    el.onclick = (e) => { const b = e.target.closest("button[data-ptz]"); if (b && el.contains(b) && !(e.detail && b.matches(arrow))) this.click(b); };
    el.onpointerdown = (e) => {   // mus och finger: vridningen börjar direkt och stannar när man släpper
      const b = e.target.closest(arrow); if (!b || e.button) return;
      const up = () => { this.held = null; for (const n of ["pointerup", "pointercancel", "blur"]) removeEventListener(n, up, true); };
      for (const n of ["pointerup", "pointercancel", "blur"]) addEventListener(n, up, true);
      this.held = b.dataset.ptz; this.click(b);
    };
    el.oncontextmenu = (e) => { if (e.target.closest(arrow)) e.preventDefault(); };
    el.onchange = (e) => { const s = e.target.closest("select[data-preset]"); if (s && s.value) this.preset(s); };
    el.onkeydown = (e) => {
      const r = TANGENT[e.key], b = r && e.target.closest && e.target.closest(".sgkam-pilar button"); if (!b) return;
      e.preventDefault(); e.stopPropagation();
      const m = el.querySelector(`.sgkam-pilar [data-ptz="${r}"]`); if (m) { m.focus(); this.click(m); }
    };
    if (dead) return;
    powerEl(k, c).then((st) => {
      if (nr !== this.nr || !this.el) return;
      const cell = this.el.querySelector(".sgkam-bild"); if (!cell) return;
      cell.removeAttribute("aria-busy");
      if (st) cell.replaceChildren(st);
      else cell.firstElementChild.textContent = k._hass && k._hass.demo ? "Ingen livebild i provläget." : k._hass && k._hass.can && !k._hass.can.cameras ? "Livebild finns med Home Assistant." : `Ingen livebild från ${c.nameLabel} just nu.`;   // F2a (FA-6)
    });
  }
  zoomText(h, p) {
    const s = h.states[p.zoom], v = Number(s && s.state), max = Number(s && s.attributes.max);
    return Number.isFinite(v) && Number.isFinite(max) ? `Zoom ${Math.round(v)} av ${Math.round(max)}` : "Zoom okänd";
  }
  // hass har ändrats: bara zoomtexten följer med (strömmen och knapparna ritas inte om)
  update() {
    if (!this.open || !this.el) return;
    const k = this.k, h = k._hassLive || k._hass, p = ptzFor(camera(k, this.id), h), z = p && p.zoom && this.el.querySelector(".sgkam-zv");
    if (z) { const t = this.zoomText(h, p); assign(z, t); }
  }

  async preset(s) {   // KAM-1b
    const k = this.k, c = camera(k, this.id); if (!c) return;
    const p = ptzFor(c, k._hassLive || k._hass), v = s.value; if (!p || !p.preset) return;
    if (await k._call("select", "select_option", p.preset, { option: v }) && this.open) k._sheet.status(tr(k._hass, "{a} går till läget {n}.", { a: c.nameLabel, n: v }));
    s.value = "";
  }

  async click(b) {
    const r = b.dataset.ptz, k = this.k, c = camera(k, this.id); if (!c) return;
    if (r === "ha") return k._moreInfo(c.image);
    const h = k._hassLive || k._hass, p = ptzFor(c, h); if (!p || this.busy.has(r)) return;
    this.busy.add(r); b.setAttribute("aria-busy", "true");
    let text = "";
    try {
      if (r === "home") { if (await k._call("button", "press", p.home)) text = `${c.nameLabel} går tillbaka till skyddspunkten.`; }
      else if (r === "zin" || r === "zut") {
        const s = h.states[p.zoom], a = s.attributes, lo = Number(a.min) || 0, hi = Number.isFinite(Number(a.max)) ? Number(a.max) : 100;
        const now = Number.isFinite(Number(s.state)) ? Number(s.state) : lo, step = Math.max(1, Math.round((hi - lo) / 7));
        const v = Math.min(hi, Math.max(lo, now + (r === "zin" ? step : -step)));
        if (v === now) text = r === "zin" ? "Inzoomad så långt det går." : "Utzoomad så långt det går.";
        else if (await k._call("number", "set_value", p.zoom, { value: v })) text = `Zoom ${v} av ${hi}.`;
      } else if (p.arrows[r]) {
        if (await k._call("button", "press", p.arrows[r])) {
          await holdWait(() => this.held === r && this.open);
          await k._call("button", "press", p.stop);   // stoppet skickas även om arket stängts under tiden
          text = `${c.nameLabel} vreds ${ARROWS.find((x) => x[0] === r)[3]}.`;
        }
      }
    } finally { this.busy.delete(r); b.removeAttribute("aria-busy"); }
    if (text && this.open) k._sheet.status(text);
  }
}
