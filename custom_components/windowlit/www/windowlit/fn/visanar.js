// N13 / REGISTER PRODUKT-I46 (förebild bild 37): "Visa bara när …" – ett föremål syns bara när en entitet har ett visst tillstånd
// (julgranen när input_boolean.jul är på). Regler: kortkonfig `visa_nar` (eller hus.json omgivning.visa_nar), föremålets namn i modellen →
// entitet (syns när den är on/home/open/true) eller { entity, state } (syns vid just det tillståndet, även en lista).
// Utan regler gör modulen ingenting. Gäller bara bilden; ingen regel ändrar HA. Inställning i Föremål-panelen: REGISTER N13-6. Laddar också fn/levande.js (I45) när regeln `levande` finns.
import { data } from "../oversikt.js";

// Kompakt skriven: modulen laddas vid start på alla skärmar och startvikten står vid gränsen (KS-1d, N15).
const PA = new Set(["on", "home", "open", "true"]), R = (k, n, f) => Object.assign({}, data(k)[n], f, k._config[n]);
export default {
  start(c) { this.k = c.kort; this.uppdatera(this.k._hass); },
  // N15-8: regler från Föremål-panelen (sg_regler), läses om var 5:e min (andra skärmar); delar = hela möbeln
  egna(k, v = {}, l = {}) {
    if (!(this.t > Date.now())) { this.t = Date.now() + 3e5; k._lasa("sg_regler").then(r => { k._sgRegler = r || {}; this.k && this.uppdatera(k._hass) }, () => 0) }
    for (const [n, r] of Object.entries(k._sgRegler || {})) { for (const d of r.delar || [n]) r.visa && (v[d] = r.visa); r.lever && (l[n] = { ...r.lever, delar: r.delar }) }
    return [v, l];
  },
  uppdatera(h) {
    const k = this.k, [E, F] = this.egna(k), V = R(k, "visa_nar", E), L = R(k, "levande", F), D = this.dolda ||= new Set; let a;
    if (!h || !h.states || !k._meshPerNamn) return;
    for (const n of [...D]) n in V || (a = this.visa(n, 1));   // regeln togs bort
    for (const n in V) {
      const r = V[n], s = h.states[r && r.entity || r]; if (!s) continue;   // okänd entitet: föremålet står kvar
      const v = r.entity ? [].concat(r.state).map(String).includes(s.state) : PA.has(s.state);
      v != D.has(n) || (a = this.visa(n, v));
    }
    a && k._ritaNu();
    // N15 I45 möbler som lever: fn/levande.js laddas först när regler finns
    for (const [n, f, c, a] of [["lv", "./levande.js", Object.keys(L).length, L], ["vn", "./vaningar.js", k._data.ritad]])   // I45 möbler som lever, I37 våningar (bara ritade hus)
      (this[n] || c) && (this[n] ||= import(f).then(m => new m.default(k))).then(l => this.k && l.uppdatera(h, a));
  },
  visa(n, v) { for (const m of this.k._meshPerNamn[n] || []) m.visible = !!v; this.dolda[v ? "delete" : "add"](n); return 1; },   // bara det modulen själv dolt återställs
  stopp() { const k = this.k; if (!k?._meshPerNamn) return; for (const n of this.dolda || []) this.visa(n, 1); for (const n of ["lv", "vn"]) this[n]?.then(l => l.stopp()), this[n] = null; this.dolda = null; k._scen && k._ritaNu() },
};
