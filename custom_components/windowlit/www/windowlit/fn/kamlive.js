// KAM-1 (ägaren 2026-12-09): tryck på en kamera (symbolen i 3D eller Live i Kameror-raden) → kamerans livebild i kortets ark
// (fn/panel.js) och, om kameran har PTZ i HA, pilar, skyddspunkt och zoom. Bara skärmar vars profil får se kameror (kanSe).
// All styrning går genom kortets _anrop (fn/styr.js: Tidsresan, skärmlåset och profilen spärrar). Strömmen stängs med arket.
import { esc } from "../oversikt.js";
import { kamera, ptzFor } from "./kamdata.js";
import { satt } from "./sprak.js";   // HX-3d3

const STEG_MS = 400;   // ett tryck på en pil = en kort vridning, sedan stopp
const PILAR = [["upp", "▲", "Vrid uppåt", "uppåt"], ["vanster", "◀", "Vrid åt vänster", "åt vänster"], ["hoger", "▶", "Vrid åt höger", "åt höger"], ["ned", "▼", "Vrid nedåt", "nedåt"]];
const TANGENT = { ArrowUp: "upp", ArrowLeft: "vanster", ArrowRight: "hoger", ArrowDown: "ned" };
const DOD = ["unavailable", "unknown"];
const vanta = (ms) => new Promise((r) => setTimeout(r, ms));

// får den här skärmen se kamerabilden? (samma regel som HA:s more-info: profilen, och aldrig i barnläget)
export const kanSe = (k, c) => !!c && k.profilTillater(c.bild) && !k._barnlage();

// HA:s egen spelare (WebRTC/HLS) om den går att få fram, annars MJPEG via camera_proxy_stream, annars ingen bild
async function stromEl(k, c) {
  const h = k._hassLive || k._hass, s = h && h.states && h.states[c.bild];
  if (!s || DOD.includes(s.state)) return null;
  if (!customElements.get("ha-camera-stream")) {
    try {   // spelaren laddas av HA först när ett kamerakort behöver den: be HA skapa ett osynligt kamerakort (som fn/klipp.js)
      const hj = window.loadCardHelpers && await window.loadCardHelpers();
      if (hj) {
        hj.createCardElement({ type: "picture-entity", entity: c.bild, camera_view: "live", show_name: false, show_state: false });
        await Promise.race([customElements.whenDefined("ha-camera-stream"), vanta(4000)]);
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
    el.alt = `Livebild från ${c.namn}`;
  }
  el.setAttribute("aria-label", `Livebild från ${c.namn}`);
  return el;
}

export class KamLive {
  constructor(k) { this.k = k; this.id = null; this.nr = 0; this.el = null; this.upptagen = new Set(); }
  get oppen() { const v = this.k._ark && this.k._ark.v; return !!v && v.id === "kamera" && !!this.id; }

  oppna(id) {
    const k = this.k, c = kamera(k, id); if (!c || !k._ark) return;
    if (!kanSe(k, c)) return k._sparrMedd();
    if (this.oppen && this.id === id) { k._ark.el.querySelector("h2").focus({ preventScroll: true }); return; }
    this.id = id; this.nr++;
    k._ark.oppna({ id: "kamera", titel: c.namn, rita: (el) => this.rita(el), stang: () => this.stangd() });
  }
  stang() { if (this.oppen) this.k._ark.stang({ tyst: true }); }
  stangd() { this.nr++; this.id = null; this.el = null; this.upptagen.clear(); }

  rita(el) {
    const k = this.k, c = kamera(k, this.id), h = k._hassLive || k._hass, p = ptzFor(c, h), nr = this.nr;
    const tid = k._tidT != null, las = !!(k._fn && k._fn.bara()), s = h && h.states && h.states[c.bild];
    this.el = el; this.sigZ = null;
    let ptz = "";
    if (p && (tid || las)) ptz = `<p>${tid ? "Kameran styrs inte i Tidsresan. Tryck Nu för att styra den." : "Den här skärmen styr ingenting, så kameran går inte att vrida här."}</p>`;
    else if (p) {
      const pilar = PILAR.filter(([r]) => p.pilar[r]).map(([r, t, namn]) => `<button type="button" data-ptz="${r}" aria-label="${namn}">${t}</button>`).join("") +
        (p.hem ? `<button type="button" data-ptz="hem" aria-label="Tillbaka till skyddspunkten">Hem</button>` : "");
      const zoom = p.zoom ? `<div class="sgkam-zoom" role="group" aria-label="Zoom"><button type="button" data-ptz="zut" aria-label="Zooma ut">−</button>` +
        `<span class="sgkam-zv">${esc(this.zoomText(h, p))}</span><button type="button" data-ptz="zin" aria-label="Zooma in">+</button></div>` : "";
      ptz = `<div class="sgkam-ptz">${pilar ? `<div class="sgkam-pilar" role="group" aria-label="Vrid ${esc(c.namn)}">${pilar}</div>` : ""}${zoom}</div>` +
        (pilar ? `<p>Ett tryck vrider kameran en bit. Med tangentbordet: piltangenterna när en pil har fokus.</p>` : "");
    }
    const dod = !s || DOD.includes(s.state);
    el.innerHTML = `<div class="sgkam"><div class="sgkam-bild"${dod ? "" : ' aria-busy="true"'}><p>${dod ? `${esc(c.namn)} svarar inte just nu.` : "Startar livebilden …"}</p></div>` +
      (tid ? `<p>Bilden är live, inte från vald tid i Tidsresan.</p>` : "") + ptz +
      `<p><button type="button" class="sg-lank" data-ptz="ha">Öppna i Home Assistant</button></p></div>`;
    el.onclick = (e) => { const b = e.target.closest("button[data-ptz]"); if (b && el.contains(b)) this.klick(b); };
    el.onkeydown = (e) => {
      const r = TANGENT[e.key], b = r && e.target.closest && e.target.closest(".sgkam-pilar button"); if (!b) return;
      e.preventDefault(); e.stopPropagation();
      const m = el.querySelector(`.sgkam-pilar [data-ptz="${r}"]`); if (m) { m.focus(); this.klick(m); }
    };
    if (dod) return;
    stromEl(k, c).then((st) => {
      if (nr !== this.nr || !this.el) return;
      const ruta = this.el.querySelector(".sgkam-bild"); if (!ruta) return;
      ruta.removeAttribute("aria-busy");
      if (st) ruta.replaceChildren(st);
      else ruta.firstElementChild.textContent = k._hass && k._hass.demo ? "Ingen livebild i provläget." : k._hass && k._hass.kan && !k._hass.kan.kameror ? "Livebild finns med Home Assistant." : `Ingen livebild från ${c.namn} just nu.`;   // F2a (FA-6)
    });
  }
  zoomText(h, p) {
    const s = h.states[p.zoom], v = Number(s && s.state), max = Number(s && s.attributes.max);
    return Number.isFinite(v) && Number.isFinite(max) ? `Zoom ${Math.round(v)} av ${Math.round(max)}` : "Zoom okänd";
  }
  // hass har ändrats: bara zoomtexten följer med (strömmen och knapparna ritas inte om)
  uppdatera() {
    if (!this.oppen || !this.el) return;
    const k = this.k, h = k._hassLive || k._hass, p = ptzFor(kamera(k, this.id), h), z = p && p.zoom && this.el.querySelector(".sgkam-zv");
    if (z) { const t = this.zoomText(h, p); satt(z, t); }
  }

  async klick(b) {
    const r = b.dataset.ptz, k = this.k, c = kamera(k, this.id); if (!c) return;
    if (r === "ha") return k._moreInfo(c.bild);
    const h = k._hassLive || k._hass, p = ptzFor(c, h); if (!p || this.upptagen.has(r)) return;
    this.upptagen.add(r); b.setAttribute("aria-busy", "true");
    let text = "";
    try {
      if (r === "hem") { if (await k._anrop("button", "press", p.hem)) text = `${c.namn} går tillbaka till skyddspunkten.`; }
      else if (r === "zin" || r === "zut") {
        const s = h.states[p.zoom], a = s.attributes, lo = Number(a.min) || 0, hi = Number.isFinite(Number(a.max)) ? Number(a.max) : 100;
        const nu = Number.isFinite(Number(s.state)) ? Number(s.state) : lo, steg = Math.max(1, Math.round((hi - lo) / 7));
        const v = Math.min(hi, Math.max(lo, nu + (r === "zin" ? steg : -steg)));
        if (v === nu) text = r === "zin" ? "Inzoomad så långt det går." : "Utzoomad så långt det går.";
        else if (await k._anrop("number", "set_value", p.zoom, { value: v })) text = `Zoom ${v} av ${hi}.`;
      } else if (p.pilar[r]) {
        if (await k._anrop("button", "press", p.pilar[r])) {
          await vanta(STEG_MS);
          await k._anrop("button", "press", p.stopp);   // stoppet skickas även om arket stängts under tiden
          text = `${c.namn} vreds ${PILAR.find((x) => x[0] === r)[3]}.`;
        }
      }
    } finally { this.upptagen.delete(r); b.removeAttribute("aria-busy"); }
    if (text && this.oppen) k._ark.status(text);
  }
}
