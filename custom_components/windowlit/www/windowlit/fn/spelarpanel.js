// N9b Spelar nu-panelen (REGISTER MUS-1, ägaren 2026-12-10 ~08:50). Bara med designflaggan (?sg_design=2).
// Ett tryck på en högtalare/TV (symbolen i 3D, raden i listan) öppnar den här panelen i det gemensamma arket (fn/panel.js)
// i stället för HA:s mer-info: omslag, titel/artist, källa, spela/paus, föregående/nästa, volym och tyst.
// Bara knappar som spelaren säger att den klarar (supported_features) visas. Att öppna panelen styr aldrig något.
// Alla anrop går via kortets _anrop → Styr.tjanst (spärrar, profiler, Tidsresa, felkvitto på ett ställe).
import { renEnt } from "./styr.js";
import { esc, stilEl } from "../oversikt.js";

// HA:s MediaPlayerEntityFeature
const F = { PAUS: 1, VOL_SATT: 4, TYST: 8, FORRA: 16, NASTA: 32, PA: 128, AV: 256, VOL_STEG: 1024, STOPP: 4096, SPELA: 16384 };
const SKICKA_MS = 300, VILA_MS = 2500;
const AV_LAGEN = ["off", "standby", "unavailable", "unknown"];
const LAGE = { playing: "Spelar", paused: "Pausad", idle: "Inget spelas", on: "På, inget spelas", off: "Avstängd", standby: "Viloläge", buffering: "Laddar …", unavailable: "Svarar inte", unknown: "Okänt läge" };

const IKON = {   // 24×24, currentColor, aria-hidden (knappen bär texten)
  forra: '<path d="M6 5h2v14H6zM20 5v14L9 12z"/>', nasta: '<path d="M16 5h2v14h-2zM4 5v14l11-7z"/>',
  spela: '<path d="M7 4v16l13-8z"/>', paus: '<path d="M6 4h4v16H6zM14 4h4v16h-4z"/>',
  ner: '<path d="M5 11h14v2H5z"/>', upp: '<path d="M11 5h2v6h6v2h-6v6h-2v-6H5v-2h6z"/>',
  tyst: '<path d="M4 9h4l5-4v14l-5-4H4zM16 9l5 6m0-6-5 6" stroke="currentColor" stroke-width="2" fill="none"/>',
  ljud: '<path d="M4 9h4l5-4v14l-5-4H4zM16 8a5 5 0 0 1 0 8" stroke="currentColor" stroke-width="2" fill="none"/>',
  not: '<path d="M9 17a3 3 0 1 1-2-2.8V5l11-2v11a3 3 0 1 1-2-2.8V6.4l-7 1.3z"/>',
};
const tid = (x) => { x = Math.max(0, Math.floor(x)); const h = Math.floor(x / 3600), m = Math.floor(x % 3600 / 60), s = x % 60; return (h ? h + ":" + String(m).padStart(2, "0") : m) + ":" + String(s).padStart(2, "0"); };
const svg = (n, s = 24) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="currentColor" aria-hidden="true" focusable="false">${IKON[n]}</svg>`;

const CSS = `
  .sgspel{display:flex;flex-direction:column;gap:14px;padding-top:6px}
  .sgspel .sg-rad{border-top:0}
  .sgspel .sgs-nu{display:flex;gap:14px;align-items:center;min-width:0}
  .sgspel .sgs-omslag{flex:0 0 auto;width:96px;height:96px;border-radius:var(--sg-r);background:var(--sg-kontroll);display:grid;place-items:center;overflow:hidden;color:var(--sg-text-2)}
  .sgspel .sgs-omslag img{width:100%;height:100%;object-fit:cover;display:block}
  .sgspel .sgs-text{min-width:0;display:flex;flex-direction:column;gap:2px}
  .sgspel .sgs-titel{margin:0;font-size:calc(var(--sg-fs) * 1.15);font-weight:650;color:var(--sg-text);overflow-wrap:anywhere}
  .sgspel .sgs-art,.sgspel .sgs-kalla{margin:0;color:var(--sg-text-2);overflow-wrap:anywhere}
  .sgspel .sgs-lage{margin:0;color:var(--sg-text-2);font-size:calc(var(--sg-fs) * .92)}
  .sgspel .sgs-for{display:flex;flex-direction:column;gap:4px}
  .sgspel .sgs-spar{height:8px;border-radius:var(--sg-r);background:var(--sg-kontroll);border:1px solid var(--sg-kant);overflow:hidden}
  .sgspel .sgs-fyll{display:block;height:100%;width:0;background:var(--sg-aktiv)}
  .sgspel .sgs-tid{display:flex;justify-content:space-between;color:var(--sg-text-2);font-size:calc(var(--sg-fs) * .92);font-variant-numeric:tabular-nums}
  .sgspel .sgs-kn{display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:center}
  .sgspel button.sgs-b{display:inline-grid;place-items:center;min-width:48px;min-height:48px;padding:0;border-radius:var(--sg-r-pill,999px);color:var(--sg-text);background:var(--sg-kontroll);border:1px solid var(--sg-kant);cursor:pointer}
  .sgspel button.sgs-b.sgs-stor{min-width:64px;min-height:64px;background:var(--sg-aktiv);color:var(--sg-aktiv-text);border-color:var(--sg-aktiv)}
  .sgspel button.sgs-b[aria-pressed=true]{background:var(--sg-aktiv);color:var(--sg-aktiv-text);border-color:var(--sg-aktiv)}
  .sgspel button.sgs-b:disabled{opacity:.45;cursor:not-allowed}
  .sgspel button:focus-visible,.sgspel input:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px}
  .sgspel .sgs-vol{display:flex;align-items:center;gap:8px}
  .sgspel .sgs-vol input[type=range]{flex:1 1 auto;min-width:0;height:44px;margin:0;accent-color:var(--sg-aktiv);cursor:pointer}
  .sgspel label{display:flex;justify-content:space-between;gap:8px;font-weight:600;color:var(--sg-text-2)}
  .sgspel .sgs-mer{display:flex;justify-content:flex-start}
  .sgspel .sgs-mer button{min-height:44px;padding:0 14px}
  @media (prefers-reduced-motion:no-preference){.sgspel .sgs-omslag img{transition:opacity .25s}}
`;

export class Spelarpanel {
  constructor(k) { this.k = k; this.ent = null; this.html_ = ""; this.egen = 0; this.skT = 0; this.vilaT = 0; this.tickT = 0; }

  montera(rot) { if (!this.st) { this.st = stilEl(CSS); rot.appendChild(this.st); } }
  aktiv() { const v = this.k._ark && this.k._ark.v; return !!v && v.id === "spelare"; }

  async oppna(ent) {
    const k = this.k, S = k._styr; ent = renEnt(ent);
    if (k._fn && k._fn.bara()) return k._sparrMedd();
    if (!k.profilTillater(ent)) return k._sparrMedd();
    this.montera(k.shadowRoot);
    const rum = ((k._data && k._data.rumgrupper) || []).find((g) => (g.ljus || []).includes(ent));
    this.ent = ent; this.egen = 0; this.html_ = this.html();
    const v = { id: "spelare", ent, titel: k._namn(ent), andrar: rum ? `Rum: ${rum.namn}` : "Spelar nu",
      dialog: !!(k._fn && k._fn.profil() === "barnvakt"),
      rita: (el) => { el.innerHTML = this.html_; this.koppla(el); },
      stang: () => { clearInterval(this.tickT); this.tickT = 0; clearTimeout(this.skT); clearTimeout(this.vilaT); this.skT = 0; this.ent = null; } };
    await k._ark.oppna(v);
    return S;
  }

  bild(a) {
    const u = a.entity_picture; if (!u) return "";
    const h = this.k._hassLive || this.k._hass;
    return /^(data:|https?:)/.test(u) || !(h && h.hassUrl) ? u : h.hassUrl(u);
  }

  html() {
    const k = this.k, S = k._styr, e = this.ent, s = k._stat(e) || { state: "unavailable", attributes: {} }, a = s.attributes || {};
    const f = Number(a.supported_features) || 0, har = (x) => (f & x) === x, ok = S.svarar(e), pa = ok && !AV_LAGEN.includes(s.state);
    const spelar = s.state === "playing", tv = S.styrbar(e) === "tv";
    const kn = (m, ikon, text, o = {}) => `<button type="button" class="sgs-b${o.stor ? " sgs-stor" : ""}" data-m="${m}" data-key="s-${m}" aria-label="${esc(text)}" title="${esc(text)}"${o.pressed != null ? ` aria-pressed="${o.pressed}"` : ""}${o.av ? " disabled" : ""}>${svg(ikon, o.stor ? 32 : 24)}</button>`;
    const ut = [];
    // på/av: TV-grupper och spelare som kan slås av och på. Annars bara läget i text.
    if (tv || har(F.PA) || har(F.AV)) ut.push(`<div class="sg-rad">${S.brytare(e)}</div>`);
    const titel = a.media_title || "", art = a.media_artist || a.media_album_artist || a.media_series_title || "", kalla = a.app_name || a.source || "";
    const img = pa && titel ? this.bild(a) : "";
    ut.push(`<div class="sgs-nu"><div class="sgs-omslag">${img ? `<img src="${esc(img)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : svg("not", 40)}</div>
      <div class="sgs-text" role="status" aria-live="polite">${pa && titel ? `<p class="sgs-titel">${esc(titel)}</p>${art ? `<p class="sgs-art">${esc(art)}</p>` : ""}${kalla ? `<p class="sgs-kalla">via ${esc(kalla)}</p>` : ""}` : `<p class="sgs-titel">${esc(ok ? LAGE[s.state] || s.state : "Svarar inte")}</p>`}
      ${pa && titel ? `<p class="sgs-lage">${esc(LAGE[s.state] || s.state)}</p>` : ok ? "" : `<p class="sgs-lage">Kontrollera att den har ström och nät.</p>`}</div></div>`);
    const dur = Number(a.media_duration), pos = Number(a.media_position);
    if (pa && titel && dur > 0 && a.media_position != null && !isNaN(pos) && (spelar || s.state === "paused")) {   // MUS-2a: förloppet visas bara, ingen spolning
      ut.push(`<div class="sgs-for" data-pos="${pos}" data-dur="${dur}" data-t="${esc(a.media_position_updated_at || "")}" data-sp="${spelar ? 1 : 0}"><div class="sgs-spar" role="progressbar" aria-label="Förlopp" aria-valuemin="0" aria-valuemax="${Math.round(dur)}" aria-valuenow="${Math.round(pos)}" aria-valuetext="${tid(pos)} av ${tid(dur)}"><span class="sgs-fyll"></span></div><div class="sgs-tid" aria-hidden="true"><span class="sgs-p">${tid(pos)}</span><span class="sgs-d">${tid(dur)}</span></div></div>`);
    }
    if (pa) {
      const knappar = [];
      if (har(F.FORRA)) knappar.push(kn("forra", "forra", "Föregående"));
      if (har(F.PAUS) || har(F.SPELA)) knappar.push(spelar ? kn("paus", "paus", "Pausa", { stor: true, av: !har(F.PAUS) && !har(F.STOPP) }) : kn("spela", "spela", "Spela", { stor: true, av: !har(F.SPELA) }));
      if (har(F.NASTA)) knappar.push(kn("nasta", "nasta", "Nästa"));
      if (knappar.length) ut.push(`<div class="sgs-kn" role="group" aria-label="Uppspelning">${knappar.join("")}</div>`);
      if (har(F.VOL_SATT) || har(F.VOL_STEG) || har(F.TYST)) {
        const vol = a.volume_level != null ? Math.round(a.volume_level * 100) : null, tyst = !!a.is_volume_muted;
        const vt = tyst ? "Tyst" : vol != null ? vol + " %" : "";
        const r = [`<label for="sgs-vol"><span id="sgs-vol-r">Volym</span><span class="sgs-v">${esc(vt)}</span></label><div class="sgs-vol">`];
        if (har(F.VOL_STEG) || har(F.VOL_SATT)) r.push(kn("ner", "ner", "Sänk volymen"));
        if (har(F.VOL_SATT) && vol != null) r.push(`<input type="range" id="sgs-vol" data-key="s-vol" min="0" max="100" step="1" value="${vol}" aria-valuetext="${tyst ? "tyst, " : ""}${vol} procent">`);
        if (har(F.VOL_STEG) || har(F.VOL_SATT)) r.push(kn("upp", "upp", "Höj volymen"));
        if (har(F.TYST)) r.push(kn("tyst", tyst ? "tyst" : "ljud", "Tyst", { pressed: tyst }));
        r.push(`</div>`);
        ut.push(`<div role="group" aria-labelledby="sgs-vol-r">${r.join("")}</div>`);
      }
    }
    ut.push(`<div class="sgs-mer">${`<button type="button" data-m="mer" data-key="s-mer">Mer information</button>`}</div>`);
    return `<div class="sgspel">${ut.join("")}</div>`;
  }

  koppla(el) {
    const m = el.querySelector(".sgspel"), k = this.k, S = k._styr; if (!m) return;
    // omslaget kan saknas eller vara utgånget: visa noten i stället för en trasig bild
    m.addEventListener("error", (ev) => { const i = ev.target; if (i && i.tagName === "IMG" && i.parentNode) i.parentNode.innerHTML = svg("not", 40); }, true);
    m.addEventListener("click", (ev) => {
      const b = ev.target.closest("button"); if (!b || !this.ent || b.disabled) return;
      const e = this.ent, s = k._stat(e) || { attributes: {} }, a = s.attributes || {}, f = Number(a.supported_features) || 0;
      if (b.dataset.act === "toggle") {
        const tv = ((k._data && k._data.tv) || []).find((t) => (t.spelare || []).includes(e));
        if (tv) S.tvVaxla(tv); else S.satt([e], !S.pa(e));
        return;
      }
      const t = { forra: "media_previous_track", nasta: "media_next_track", spela: "media_play", paus: (f & F.PAUS) ? "media_pause" : "media_stop" }[b.dataset.m];
      if (t) { this.egen = 0; k._anrop("media_player", t, e); return; }
      if (b.dataset.m === "ner" || b.dataset.m === "upp") {
        const upp = b.dataset.m === "upp";
        if ((f & F.VOL_SATT) && a.volume_level != null) this.volym(Math.max(0, Math.min(100, Math.round(a.volume_level * 100) + (upp ? 5 : -5))));
        else k._anrop("media_player", upp ? "volume_up" : "volume_down", e);
      } else if (b.dataset.m === "tyst") k._anrop("media_player", "volume_mute", e, { is_volume_muted: !a.is_volume_muted });
      else if (b.dataset.m === "mer") k._moreInfo(e);
    });
    clearInterval(this.tickT); this.tickT = 0;
    const fo = m.querySelector(".sgs-for");
    if (fo) {   // förloppet räknas fram ur HA:s position + tiden sedan den sattes (HA skickar ingen ny rad varje sekund)
      const pos = Number(fo.dataset.pos), dur = Number(fo.dataset.dur), sp = fo.dataset.sp === "1", t0 = Date.parse(fo.dataset.t), start = performance.now();
      const fyll = fo.querySelector(".sgs-fyll"), p = fo.querySelector(".sgs-p"), bar = fo.querySelector("[role=progressbar]");
      const rita = () => {
        if (!fo.isConnected) { clearInterval(this.tickT); this.tickT = 0; return; }
        const gatt = sp ? (isNaN(t0) ? performance.now() - start : Date.now() - t0) / 1000 : 0, n = Math.max(0, Math.min(dur, pos + Math.max(0, gatt)));
        fyll.style.width = (n / dur * 100).toFixed(1) + "%"; p.textContent = tid(n); bar.setAttribute("aria-valuenow", Math.round(n)); bar.setAttribute("aria-valuetext", `${tid(n)} av ${tid(dur)}`);
      };
      rita(); if (sp) this.tickT = setInterval(rita, 1000);
    }
    const r = m.querySelector("#sgs-vol"); if (!r) return;
    const visa = () => { const v = m.querySelector(".sgs-v"); if (v) v.textContent = r.value + " %"; r.setAttribute("aria-valuetext", r.value + " procent"); };
    r.addEventListener("input", () => {   // glest medan man drar, alltid det sista värdet
      visa(); this.egen = performance.now();
      if (!this.skT) this.skT = setTimeout(() => { this.skT = 0; this.volym(Number(r.value)); }, SKICKA_MS);
    });
    r.addEventListener("change", () => { clearTimeout(this.skT); this.skT = 0; visa(); this.volym(Number(r.value)); });
  }
  volym(pct) { if (!this.ent) return; this.egen = performance.now(); this.k._anrop("media_player", "volume_set", this.ent, { volume_level: Math.round(pct) / 100 }); this.vila(); }
  vila() { clearTimeout(this.vilaT); this.vilaT = setTimeout(() => this.uppdatera(), VILA_MS + 50); }

  uppdatera() {   // efter varje hass-ändring (Styr.efterHass)
    if (!this.aktiv() || !this.ent) return;
    const k = this.k, inre = k._ark.yta && k._ark.yta.querySelector(".sgark-inre"); if (!inre) return;
    if (k._styr.tidsresa()) { k._ark.stang({ tyst: true }); return; }
    const html = this.html(); if (html === this.html_) return;
    if (performance.now() - this.egen < VILA_MS) { this.vila(); return; }   // reglaget rycker inte medan man drar
    const a = k.shadowRoot.activeElement, key = a && inre.contains(a) ? a.dataset.key : null;
    this.html_ = html; inre.innerHTML = html; this.koppla(inre);
    const byt = { "s-spela": "s-paus", "s-paus": "s-spela" }, t = key && (inre.querySelector(`[data-key="${key}"]`) || inre.querySelector(`[data-key="${byt[key]}"]`));
    if (t) t.focus({ preventScroll: true }); else if (key) { const h = k._ark.yta.querySelector("h2"); if (h) h.focus({ preventScroll: true }); }
  }
}

/** Kortets enda väg in: laddar panelen första gången (den följer inte med i startpaketet). */
export function spelarpanel(k) { return (k._spelare ||= new Spelarpanel(k)); }
