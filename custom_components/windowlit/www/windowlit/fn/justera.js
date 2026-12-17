// AX-4a "Justera ljuset" i rummets ark (REGISTER AX-4): tända lampor ljusare/mörkare RELATIVT scenen, −50…+50 % i steg om 10 %.
// Basen = lampans ljusstyrka när man först justerar; alla skalas med samma faktor, så balansen mellan lamporna behålls. Inget tänds.
// Tillfälligt: nollställs när någon scen körs (scenens tillstånd = tid för senaste körning ändras). Ingen scen ändras.
import { esc } from "./text.js";
const HJ = "input_text.sg_justera";   // AX-4d: läget delas mellan skärmar (JSON {t: scenens hash, v: {läge: [lampa-hash]}}, max 255 tecken); saknas hjälparen gäller bara skärmens eget minne
const hs = (s) => { let h = 5381; for (const c of String(s)) h = (h * 33 + c.charCodeAt(0)) >>> 0; return h.toString(36).slice(0, 6); };
const pct = (o) => (o ? `${o > 0 ? "+" : "−"}${Math.abs(o)} % mot scenen` : "Som scenen");
export class Adjust {
  constructor(k) { this.k = k; this.sent = this.sett = ""; this.base = {}; this.eo = {}; this.sc = null; }
  koll() {
    const st = this.k._hass.states; let m = "";
    for (const id in st) if (id.startsWith("scene.") && /^\d/.test(st[id].state) && st[id].state > m) m = st[id].state;
    if (this.sc !== null && m !== this.sc) { this.base = {}; this.eo = {}; }
    this.sc = m; this.sync();
  }
  sync() {   // läget från en annan skärm (hjälparen ändrades av någon annan än oss)
    const s = this.k._hass.states[HJ], v = s && s.state;
    if (!v || v === this.sent || v === this.sett || v === "unknown" || v === "unavailable") return;
    this.sett = v; let j; try { j = JSON.parse(v); } catch (e) { return; }
    const eo = {}, rev = {};
    if (j && j.t === hs(this.sc)) { for (const e in this.k._hass.states) if (e.startsWith("light.")) rev[hs(e)] = e; for (const o in j.v) for (const h of j.v[o]) if (rev[h]) eo[rev[h]] = +o; }
    this.eo = eo; this.base = {};
  }
  write() {
    const v = {}; for (const e in this.eo) (v[this.eo[e]] = v[this.eo[e]] || []).push(hs(e));
    const s = JSON.stringify({ t: hs(this.sc), v });
    if (s.length > 255 || !this.k._hass.states[HJ] || !this.k._hass.callService) return;
    this.sent = s; this.k._hass.callService("input_text", "set_value", { entity_id: HJ, value: s });
  }
  lamps(g) { const st = this.k._hass.states; return g.light.filter((e) => e.startsWith("light.") && st[e] && st[e].state === "on" && st[e].attributes.brightness != null); }
  gr(id) { return id === "_alla" ? { id, light: [...new Set(this.k._data.roomGroups.flatMap((x) => x.light))] } : this.k._groupData(id); }
  of(g) { const L = this.lamps(g); return L.length ? Math.round(L.reduce((a, e) => a + (this.eo[e] || 0), 0) / L.length / 10) * 10 : 0; }
  html(g, rad) {   // rummets ark (rad = utan egen rubrik: en rad i Hela huset-panelen, rad = namnet)
    if (!this.k._hass) return ""; this.koll();
    const o = this.of(g); if (!this.lamps(g).length) return "";
    const i = "sgju-" + g.id, kn = (v, t, a) => `<button type="button" data-act="just" data-g="${g.id}" data-v="${v}" data-key="j${t}${g.id}"${v < -50 || v > 50 ? " disabled" : ""} aria-label="${a}${rad ? " " + esc(rad) : ""}">${t}</button>`;
    return `${rad ? "" : `<h3 id="${i}">Justera ljuset</h3>`}<div class="sgju" role="group" aria-labelledby="${i}">${rad ? `<b id="${i}" class="sgju-n">${esc(rad)}</b>` : ""}${kn(o - 10, "−", "Mörkare")}
      <input type="range" min="-50" max="50" step="10" value="${o}" data-act="just" data-g="${g.id}" data-key="jr${g.id}" aria-label="Ljuset jämfört med scenen${rad ? ", " + esc(rad) : ""}" aria-valuetext="${pct(o)}">${kn(o + 10, "+", "Ljusare")}
      <span class="sg-varde" aria-live="polite">${pct(o)}</span>${o ? `<button type="button" class="ater" data-act="just" data-g="${g.id}" data-v="0" data-key="j0${g.id}">Återställ till scenen</button>` : ""}</div>`;
  }
  panel() {   // AX-4b Hela huset: överst alla, sedan ett rum per rad med tända lampor (flest först)
    if (!this.k._hass) return ""; this.koll();
    const room = this.k._data.roomGroups.filter((g) => this.lamps(g).length).sort((a, b) => this.lamps(b).length - this.lamps(a).length);
    return (room.length > 1 ? this.html(this.gr("_alla"), "Hela huset") : "") + room.map((g) => this.html(g, g.nameLabel)).join("");
  }
  assign(g, v) {
    this.koll(); v = Math.max(-50, Math.min(50, Math.round(v / 10) * 10));
    const st = this.k._hass.states;
    for (const e of this.lamps(g)) {
      if (this.base[e] == null) this.base[e] = st[e].attributes.brightness / (1 + (this.eo[e] || 0) / 100);
      this.k._call("light", "turn_on", e, { brightness: Math.max(1, Math.min(255, Math.round(this.base[e] * (1 + v / 100)))) });
      if (v) this.eo[e] = v; else { delete this.eo[e]; delete this.base[e]; }
    }
    this.write();
  }
}
export const ADJUST_CSS = `.sgju{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin:4px 0 8px}
  .sgju button{min-width:48px;min-height:44px;border:1px solid var(--sg-kant);border-radius:var(--sg-r);background:var(--sg-kontroll);font-size:var(--sg-fs-l)}
  .sgju button:disabled{opacity:.5}.sgju-n{flex-basis:100%}.sgju .ater{font-size:inherit;padding:0 14px;flex-basis:100%}
  .sgju input{flex:1;min-width:120px;min-height:44px;accent-color:var(--sg-fokus)}.sgju input:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px}`;
