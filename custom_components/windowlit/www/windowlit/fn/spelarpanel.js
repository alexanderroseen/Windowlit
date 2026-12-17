// N9b Spelar nu-panelen (REGISTER MUS-1, ägaren 2026-12-10 ~08:50). Bara med designflaggan (?sg_design=2).
// Ett tryck på en högtalare/TV (symbolen i 3D, raden i listan) öppnar den här panelen i det gemensamma arket (fn/panel.js)
// i stället för HA:s mer-info: omslag, titel/artist, källa, spela/paus, föregående/nästa, volym och tyst.
// Bara knappar som spelaren säger att den klarar (supported_features) visas. Att öppna panelen styr aldrig något.
// Alla anrop går via kortets _anrop → Styr.tjanst (spärrar, profiler, Tidsresa, felkvitto på ett ställe).
import { cleanEnt } from "./styr.js";
import { esc, styleEl } from "../oversikt.js";

// HA:s MediaPlayerEntityFeature
const F = { PAUSE: 1, VOL_ASSIGN: 4, SILENT: 8, PREVIOUS: 16, NEXT: 32, ON: 128, OF: 256, VOL_STEP: 1024, STOP: 4096, PLAY: 16384 };
const SEND_MS = 300, IDLE_MS = 2500;
// MUS-2b: källor att välja (SELECT_SOURCE = 2048); tom lista = ingen väljare
export const sourceOptions = (a) => ((a.supported_features || 0) & 2048 && Array.isArray(a.source_list) ? a.source_list.map(String).slice(0, 60) : []);
// MUS-2c: andra spelare som kan spela ihop med den här (GROUPING = 524288); [{id, on}]
export function groupOptions(states, ent) {
  const can = (s) => !!s && !!((s.attributes || {}).supported_features & 524288) && s.state !== "unavailable";
  if (!can(states && states[ent])) return [];
  const mine = states[ent].attributes.group_members || [];
  return Object.keys(states).filter((id) => id !== ent && id.startsWith("media_player.") && can(states[id])).sort().map((id) => ({ id, on: mine.includes(id) })).slice(0, 12);
}
const OF_MODES = ["off", "standby", "unavailable", "unknown"];
const MODE = { playing: "Spelar", paused: "Pausad", idle: "Inget spelas", on: "På, inget spelas", off: "Avstängd", standby: "Viloläge", buffering: "Laddar …", unavailable: "Svarar inte", unknown: "Okänt läge" };

const ICON = {   // 24×24, currentColor, aria-hidden (knappen bär texten)
  previous: '<path d="M6 5h2v14H6zM20 5v14L9 12z"/>', next: '<path d="M16 5h2v14h-2zM4 5v14l11-7z"/>',
  play: '<path d="M7 4v16l13-8z"/>', pause: '<path d="M6 4h4v16H6zM14 4h4v16h-4z"/>',
  downward: '<path d="M5 11h14v2H5z"/>', up: '<path d="M11 5h2v6h6v2h-6v6h-2v-6H5v-2h6z"/>',
  silent: '<path d="M4 9h4l5-4v14l-5-4H4zM16 9l5 6m0-6-5 6" stroke="currentColor" stroke-width="2" fill="none"/>',
  sound: '<path d="M4 9h4l5-4v14l-5-4H4zM16 8a5 5 0 0 1 0 8" stroke="currentColor" stroke-width="2" fill="none"/>',
  not: '<path d="M9 17a3 3 0 1 1-2-2.8V5l11-2v11a3 3 0 1 1-2-2.8V6.4l-7 1.3z"/>',
};
const time = (x) => { x = Math.max(0, Math.floor(x)); const h = Math.floor(x / 3600), m = Math.floor(x % 3600 / 60), s = x % 60; return (h ? h + ":" + String(m).padStart(2, "0") : m) + ":" + String(s).padStart(2, "0"); };
const svg = (n, s = 24) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="currentColor" aria-hidden="true" focusable="false">${ICON[n]}</svg>`;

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

export class PlayerPanel {
  constructor(k) { this.k = k; this.ent = null; this.html_ = ""; this.own = 0; this.skT = 0; this.idleT = 0; this.tickT = 0; }

  mount(rotation) { if (!this.st) { this.st = styleEl(CSS); rotation.appendChild(this.st); } }
  active() { const v = this.k._sheet && this.k._sheet.v; return !!v && v.id === "player"; }

  async openUp(ent) {
    const k = this.k, S = k._control; ent = cleanEnt(ent);
    if (k._fn && k._fn.only()) return k._interlockMedd();
    if (!k.profileAllows(ent)) return k._interlockMedd();
    this.mount(k.shadowRoot);
    const room = ((k._data && k._data.roomGroups) || []).find((g) => (g.light || []).includes(ent));
    this.ent = ent; this.own = 0; this.html_ = this.html();
    const v = { id: "player", ent, title: k._name(ent), changes: room ? `Rum: ${room.nameLabel}` : "Spelar nu",
      dialog: !!(k._fn && k._fn.profile() === "barnvakt"),
      draw: (el) => { el.innerHTML = this.html_; this.connect(el); },
      close: () => { clearInterval(this.tickT); this.tickT = 0; clearTimeout(this.skT); clearTimeout(this.idleT); this.skT = 0; this.ent = null; } };
    await k._sheet.openUp(v);
    return S;
  }

  image(a) {
    const u = a.entity_picture; if (!u) return "";
    const h = this.k._hassLive || this.k._hass;
    return /^(data:|https?:)/.test(u) || !(h && h.hassUrl) ? u : h.hassUrl(u);
  }

  html() {
    const k = this.k, S = k._control, e = this.ent, s = k._stat(e) || { state: "unavailable", attributes: {} }, a = s.attributes || {};
    const f = Number(a.supported_features) || 0, hasKey = (x) => (f & x) === x, ok = S.responding(e), turnedOn = ok && !OF_MODES.includes(s.state);
    const playing = s.state === "playing", tv = S.controllable(e) === "tv";
    const kn = (m, icon, text, o = {}) => `<button type="button" class="sgs-b${o.large ? " sgs-stor" : ""}" data-m="${m}" data-key="s-${m}" aria-label="${esc(text)}" title="${esc(text)}"${o.pressed != null ? ` aria-pressed="${o.pressed}"` : ""}${o.of ? " disabled" : ""}>${svg(icon, o.large ? 32 : 24)}</button>`;
    const out = [];
    // på/av: TV-grupper och spelare som kan slås av och på. Annars bara läget i text.
    if (tv || hasKey(F.ON) || hasKey(F.OF)) out.push(`<div class="sg-rad">${S.breaker(e)}</div>`);
    const title = a.media_title || "", species = a.media_artist || a.media_album_artist || a.media_series_title || "", source = a.app_name || a.source || "";
    const img = turnedOn && title ? this.image(a) : "";
    out.push(`<div class="sgs-nu"><div class="sgs-omslag">${img ? `<img src="${esc(img)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : svg("not", 40)}</div>
      <div class="sgs-text" role="status" aria-live="polite">${turnedOn && title ? `<p class="sgs-titel">${esc(title)}</p>${species ? `<p class="sgs-art">${esc(species)}</p>` : ""}${source ? `<p class="sgs-kalla">via ${esc(source)}</p>` : ""}` : `<p class="sgs-titel">${esc(ok ? MODE[s.state] || s.state : "Svarar inte")}</p>`}
      ${turnedOn && title ? `<p class="sgs-lage">${esc(MODE[s.state] || s.state)}</p>` : ok ? "" : `<p class="sgs-lage">Kontrollera att den har ström och nät.</p>`}</div></div>`);
    const dur = Number(a.media_duration), pos = Number(a.media_position);
    if (turnedOn && title && dur > 0 && a.media_position != null && !isNaN(pos) && (playing || s.state === "paused")) {   // MUS-2a: förloppet visas bara, ingen spolning
      out.push(`<div class="sgs-for" data-pos="${pos}" data-dur="${dur}" data-t="${esc(a.media_position_updated_at || "")}" data-sp="${playing ? 1 : 0}"><div class="sgs-spar" role="progressbar" aria-label="Förlopp" aria-valuemin="0" aria-valuemax="${Math.round(dur)}" aria-valuenow="${Math.round(pos)}" aria-valuetext="${time(pos)} av ${time(dur)}"><span class="sgs-fyll"></span></div><div class="sgs-tid" aria-hidden="true"><span class="sgs-p">${time(pos)}</span><span class="sgs-d">${time(dur)}</span></div></div>`);
    }
    if (turnedOn) {
      const buttons = [];
      if (hasKey(F.PREVIOUS)) buttons.push(kn("previous", "previous", "Föregående"));
      if (hasKey(F.PAUSE) || hasKey(F.PLAY)) buttons.push(playing ? kn("pause", "pause", "Pausa", { large: true, of: !hasKey(F.PAUSE) && !hasKey(F.STOP) }) : kn("play", "play", "Spela", { large: true, of: !hasKey(F.PLAY) }));
      if (hasKey(F.NEXT)) buttons.push(kn("next", "next", "Nästa"));
      if (buttons.length) out.push(`<div class="sgs-kn" role="group" aria-label="Uppspelning">${buttons.join("")}</div>`);
      if (hasKey(F.VOL_ASSIGN) || hasKey(F.VOL_STEP) || hasKey(F.SILENT)) {
        const vol = a.volume_level != null ? Math.round(a.volume_level * 100) : null, silent = !!a.is_volume_muted;
        const vt = silent ? "Tyst" : vol != null ? vol + " %" : "";
        const r = [`<label for="sgs-vol"><span id="sgs-vol-r">Volym</span><span class="sgs-v">${esc(vt)}</span></label><div class="sgs-vol">`];
        if (hasKey(F.VOL_STEP) || hasKey(F.VOL_ASSIGN)) r.push(kn("downward", "downward", "Sänk volymen"));
        if (hasKey(F.VOL_ASSIGN) && vol != null) r.push(`<input type="range" id="sgs-vol" data-key="s-vol" min="0" max="100" step="1" value="${vol}" aria-valuetext="${silent ? "tyst, " : ""}${vol} procent">`);
        if (hasKey(F.VOL_STEP) || hasKey(F.VOL_ASSIGN)) r.push(kn("up", "up", "Höj volymen"));
        if (hasKey(F.SILENT)) r.push(kn("silent", silent ? "silent" : "sound", "Tyst", { pressed: silent }));
        r.push(`</div>`);
        out.push(`<div role="group" aria-labelledby="sgs-vol-r">${r.join("")}</div>`);
      }
    }
    const list = turnedOn ? sourceOptions(a) : [];
    if (list.length) out.push(`<p><label>Källa <select id="sgs-kall" data-key="s-kall" style="min-height:44px">${a.source && list.includes(a.source) ? "" : `<option value="" selected>Välj källa …</option>`}${list.map((x) => `<option value="${esc(x)}"${x === a.source ? " selected" : ""}>${esc(x)}</option>`).join("")}</select></label></p>`);
    const h = k._hassLive || k._hass, group = turnedOn && h ? groupOptions(h.states, e).filter((o) => k.profileAllows(o.id)) : [];
    if (group.length) out.push(`<div class="sgs-kn" role="group" aria-label="Spela tillsammans med">${group.map((o) => `<button type="button" class="sgs-b" style="padding:0 14px" data-g="${esc(o.id)}" data-key="g-${esc(o.id)}" aria-pressed="${o.on}">${o.on ? "✓ " : "+ "}${esc(k._name(o.id))}</button>`).join("")}</div>`);
    out.push(`<div class="sgs-mer">${`<button type="button" data-m="more" data-key="s-mer">Mer information</button>`}</div>`);
    return `<div class="sgspel">${out.join("")}</div>`;
  }

  connect(el) {
    const m = el.querySelector(".sgspel"), k = this.k, S = k._control; if (!m) return;
    // omslaget kan saknas eller vara utgånget: visa noten i stället för en trasig bild
    m.addEventListener("error", (ev) => { const i = ev.target; if (i && i.tagName === "IMG" && i.parentNode) i.parentNode.innerHTML = svg("not", 40); }, true);
    m.addEventListener("click", (ev) => {
      const b = ev.target.closest("button"); if (!b || !this.ent || b.disabled) return;
      const e = this.ent, s = k._stat(e) || { attributes: {} }, a = s.attributes || {}, f = Number(a.supported_features) || 0;
      if (b.dataset.act === "toggle") {
        const tv = ((k._data && k._data.tv) || []).find((t) => (t.player || []).includes(e));
        if (tv) S.tvToggle(tv); else S.assign([e], !S.turnedOn(e));
        return;
      }
      if (b.dataset.g) {   // på: lämna gruppen; av: gå med i den här spelarens grupp
        if (b.getAttribute("aria-pressed") === "true") k._call("media_player", "unjoin", b.dataset.g);
        else k._call("media_player", "join", e, { group_members: [b.dataset.g] });
        return;
      }
      const t = { previous: "media_previous_track", next: "media_next_track", play: "media_play", pause: (f & F.PAUSE) ? "media_pause" : "media_stop" }[b.dataset.m];
      if (t) { this.own = 0; k._call("media_player", t, e); return; }
      if (b.dataset.m === "downward" || b.dataset.m === "up") {
        const up = b.dataset.m === "up";
        if ((f & F.VOL_ASSIGN) && a.volume_level != null) this.volumeLevel(Math.max(0, Math.min(100, Math.round(a.volume_level * 100) + (up ? 5 : -5))));
        else k._call("media_player", up ? "volume_up" : "volume_down", e);
      } else if (b.dataset.m === "silent") k._call("media_player", "volume_mute", e, { is_volume_muted: !a.is_volume_muted });
      else if (b.dataset.m === "more") k._moreInfo(e);
    });
    clearInterval(this.tickT); this.tickT = 0;
    const fo = m.querySelector(".sgs-for");
    if (fo) {   // förloppet räknas fram ur HA:s position + tiden sedan den sattes (HA skickar ingen ny rad varje sekund)
      const pos = Number(fo.dataset.pos), dur = Number(fo.dataset.dur), sp = fo.dataset.sp === "1", t0 = Date.parse(fo.dataset.t), start = performance.now();
      const fill = fo.querySelector(".sgs-fyll"), p = fo.querySelector(".sgs-p"), bars = fo.querySelector("[role=progressbar]");
      const draw = () => {
        if (!fo.isConnected) { clearInterval(this.tickT); this.tickT = 0; return; }
        const gatt = sp ? (isNaN(t0) ? performance.now() - start : Date.now() - t0) / 1000 : 0, n = Math.max(0, Math.min(dur, pos + Math.max(0, gatt)));
        fill.style.width = (n / dur * 100).toFixed(1) + "%"; p.textContent = time(n); bars.setAttribute("aria-valuenow", Math.round(n)); bars.setAttribute("aria-valuetext", `${time(n)} av ${time(dur)}`);
      };
      draw(); if (sp) this.tickT = setInterval(draw, 1000);
    }
    const src = m.querySelector("#sgs-kall");
    if (src) src.addEventListener("change", () => { if (src.value) this.k._call("media_player", "select_source", this.ent, { source: src.value }); });
    const r = m.querySelector("#sgs-vol"); if (!r) return;
    const show = () => { const v = m.querySelector(".sgs-v"); if (v) v.textContent = r.value + " %"; r.setAttribute("aria-valuetext", r.value + " procent"); };
    r.addEventListener("input", () => {   // glest medan man drar, alltid det sista värdet
      show(); this.own = performance.now();
      if (!this.skT) this.skT = setTimeout(() => { this.skT = 0; this.volumeLevel(Number(r.value)); }, SEND_MS);
    });
    r.addEventListener("change", () => { clearTimeout(this.skT); this.skT = 0; show(); this.volumeLevel(Number(r.value)); });
  }
  volumeLevel(pct) { if (!this.ent) return; this.own = performance.now(); this.k._call("media_player", "volume_set", this.ent, { volume_level: Math.round(pct) / 100 }); this.idle(); }
  idle() { clearTimeout(this.idleT); this.idleT = setTimeout(() => this.update(), IDLE_MS + 50); }

  update() {   // efter varje hass-ändring (Styr.efterHass)
    if (!this.active() || !this.ent) return;
    const k = this.k, inner = k._sheet.surface && k._sheet.surface.querySelector(".sgark-inre"); if (!inner) return;
    if (k._control.timeTravel()) { k._sheet.close({ silent: true }); return; }
    const html = this.html(); if (html === this.html_) return;
    if (performance.now() - this.own < IDLE_MS) { this.idle(); return; }   // reglaget rycker inte medan man drar
    const a = k.shadowRoot.activeElement, key = a && inner.contains(a) ? a.dataset.key : null;
    this.html_ = html; inner.innerHTML = html; this.connect(inner);
    const swap = { "s-spela": "s-paus", "s-paus": "s-spela" }, t = key && (inner.querySelector(`[data-key="${key}"]`) || inner.querySelector(`[data-key="${swap[key]}"]`));
    if (t) t.focus({ preventScroll: true }); else if (key) { const h = k._sheet.surface.querySelector("h2"); if (h) h.focus({ preventScroll: true }); }
  }
}

/** Kortets enda väg in: laddar panelen första gången (den följer inte med i startpaketet). */
export function playerPanel(k) { return (k._player ||= new PlayerPanel(k)); }
