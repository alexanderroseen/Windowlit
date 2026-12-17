// N13 / REGISTER PRODUKT-I46 (förebild bild 37): "Visa bara när …" – ett föremål syns bara när en entitet har ett visst tillstånd
// (julgranen när input_boolean.jul är på). Regler: kortkonfig `visa_nar` (eller hus.json omgivning.visa_nar), föremålets namn i modellen →
// entitet (syns när den är on/home/open/true) eller { entity, state } (syns vid just det tillståndet, även en lista).
// Utan regler gör modulen ingenting. Gäller bara bilden; ingen regel ändrar HA. Inställning i Föremål-panelen: REGISTER N13-6. Laddar också fn/levande.js (I45) när regeln `levande` finns.
import { data } from "../oversikt.js";

// Kompakt skriven: modulen laddas vid start på alla skärmar och startvikten står vid gränsen (KS-1d, N15).
const ON = new Set(["on", "home", "open", "true"]), R = (k, n, f) => Object.assign({}, data(k)[n], f, k._config[n]);
export default {
  start(c) { this.k = c.card; this.update(this.k._hass); },
  // N15-8: regler från Föremål-panelen (sg_regler), läses om var 5:e min (andra skärmar); delar = hela möbeln
  custom(k, v = {}, l = {}) {
    if (!(this.t > Date.now())) { this.t = Date.now() + 3e5; k._readOut("sg_regler").then(r => { k._sgRules = r || {}; this.k && this.update(k._hass) }, () => 0) }
    for (const [n, r] of Object.entries(k._sgRules || {})) { for (const d of r.parts || [n]) r.show && (v[d] = r.show); r.lever && (l[n] = { ...r.lever, parts: r.parts }) }
    return [v, l];
  },
  update(h) {
    const k = this.k, [E, F] = this.custom(k), V = R(k, "visa_nar", E), L = R(k, "live", F), D = this.hiddenOnes ||= new Set; let a;
    if (!h || !h.states || !k._meshPerName) return;
    for (const n of [...D]) n in V || (a = this.show(n, 1));   // regeln togs bort
    for (const n in V) {
      const r = V[n], s = h.states[r && r.entity || r]; if (!s) continue;   // okänd entitet: föremålet står kvar
      const v = r.entity ? [].concat(r.state).map(String).includes(s.state) : ON.has(s.state);
      v != D.has(n) || (a = this.show(n, v));
    }
    a && k._drawNow();
    // N15 I45 möbler som lever: fn/levande.js laddas först när regler finns
    for (const [n, f, c, a] of [["lv", "./levande.js", Object.keys(L).length, L], ["vn", "./vaningar.js", k._data.drawn]])   // I45 möbler som lever, I37 våningar (bara ritade hus)
      (this[n] || c) && (this[n] ||= import(f).then(m => new m.default(k))).then(l => this.k && l.update(h, a));
  },
  show(n, v) { for (const m of this.k._meshPerName[n] || []) m.visible = !!v; this.hiddenOnes[v ? "delete" : "add"](n); return 1; },   // bara det modulen själv dolt återställs
  stop() { const k = this.k; if (!k?._meshPerName) return; for (const n of this.hiddenOnes || []) this.show(n, 1); for (const n of ["lv", "vn"]) this[n]?.then(l => l.stop()), this[n] = null; this.hiddenOnes = null; k._scen && k._drawNow() },
};
