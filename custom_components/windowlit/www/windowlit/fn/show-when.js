



import { data } from "../overview.js";


const ON = new Set(["on", "home", "open", "true"]), R = (k, n, f) => Object.assign({}, data(k)[n], f, k._config[n]);
export default {
  start(c) { this.k = c.card; this.update(this.k._hass); },

  custom(k, v = {}, l = {}) {
    if (!(this.t > Date.now())) { this.t = Date.now() + 3e5; k._readOut("sg_regler").then(r => { k._sgRules = r || {}; this.k && this.update(k._hass) }, () => 0) }
    for (const [n, r] of Object.entries(k._sgRules || {})) { for (const d of r.parts || [n]) r.show && (v[d] = r.show); r.lever && (l[n] = { ...r.lever, parts: r.parts }) }
    return [v, l];
  },
  update(h) {
    const k = this.k, [E, F] = this.custom(k), V = R(k, "visa_nar", E), L = R(k, "live", F), D = this.hiddenOnes ||= new Set; let a;
    if (!h || !h.states || !k._meshPerName) return;
    for (const n of [...D]) n in V || (a = this.show(n, 1));
    for (const n in V) {
      const r = V[n], s = h.states[r && r.entity || r]; if (!s) continue;
      const v = r.entity ? [].concat(r.state).map(String).includes(s.state) : ON.has(s.state);
      v != D.has(n) || (a = this.show(n, v));
    }
    a && k._drawNow();

    for (const [n, f, c, a] of [["lv", "./living.js", Object.keys(L).length, L], ["vn", "./floors.js", k._data.drawn]])
      (this[n] || c) && (this[n] ||= import(f).then(m => new m.default(k))).then(l => this.k && l.update(h, a));
  },
  show(n, v) { for (const m of this.k._meshPerName[n] || []) m.visible = !!v; this.hiddenOnes[v ? "delete" : "add"](n); return 1; },
  stop() { const k = this.k; if (!k?._meshPerName) return; for (const n of this.hiddenOnes || []) this.show(n, 1); for (const n of ["lv", "vn"]) this[n]?.then(l => l.stop()), this[n] = null; this.hiddenOnes = null; k._scen && k._drawNow() },
};
