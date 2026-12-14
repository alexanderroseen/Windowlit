// Hemma/borta (PLAN-3D fas 1): vilka som är hemma (person.*) och om bilen är hemma. Inte VAR i huset någon är (integritet):
// rum med rörelse lyser bara svagt en stund (rörelsesensorer, avtar på 30 min) – det säger att något rör sig, inte vem.
// Icke-admin ser bara "hemma"/"borta"; zonnamn ("Arbete") bara för admin. Konton som inte är människor: hus.json omgivning.personer_ej.
import { esc, IKON, data, namnPa } from "../oversikt.js";

const GLOD_MIN = 30, GLOD = 0x6f9bff;

export default {
  start(ctx) {
    this.k = ctx.kort; this.rad = this.k._ovRad("hemma");
    this.uppdatera(this.k._hass);
    this.t = setInterval(() => this.glod(this.k._hass), 30000);   // N13: vågorna slutar inom 3 min även utan ny ändring
  },
  personer(h) {
    const c = this.k._config, ej = new Set([...(data(this.k).personer_ej || []), ...(c.personer_ej || [])]);
    if (Array.isArray(c.personer)) return c.personer.filter((p) => h.states[p]);
    return Object.keys(h.states).filter((e) => e.startsWith("person.") && !ej.has(e)).sort();
  },
  uppdatera(h) {
    if (!h || !h.states || !this.k._scen) return;
    const admin = this.k.arAdmin(), d2 = this.k.dataset.design === "2", hemma = [], borta = [], okant = [], pers = this.personer(h);
    for (const p of pers) {
      const s = h.states[p].state, n = esc(namnPa(h, p));
      if (s === "home") hemma.push(n);
      else if (s === "unknown" || s === "unavailable") okant.push(n);
      else borta.push(admin && s !== "not_home" ? `${n} <span class="ovs">(${esc(s)})</span>` : n);
    }
    const E = this.k._data.entiteter, bil = E.bil_plats && h.states[E.bil_plats];
    let biltext = "";
    if (bil && !["unknown", "unavailable"].includes(bil.state)) {
      const iGarage = E.bil_val && h.states[E.bil_val] && h.states[E.bil_val].state === E.bil_garage_varde;
      biltext = bil.state === "home" ? `Bilen: hemma${iGarage ? " i garaget" : ""}` : `Bilen: borta${admin && bil.state !== "not_home" ? ` <span class="ovs">(${esc(bil.state)})</span>` : ""}`;
    }
    const delar = [];
    // tre lägen (P1): inga personer i HA, ingen svarar (okänt för alla), annars hemma/borta – aldrig "Ingen är hemma" utan underlag
    if (!pers.length) delar.push(`<b>Inga personer kopplade</b> <span class="ovs">· lägg till personer i Home Assistant så syns vem som är hemma</span>`);
    else if (hemma.length && d2) delar.push(`<b>${hemma.length > 2 && hemma.length === pers.length ? "Alla" : hemma.join(", ").replace(/, ([^,]*)$/, " och $1")} är hemma</b>`);   // N13-7 (I39): mening först
    else if (hemma.length) delar.push(`<b>Hemma:</b> ${hemma.join(", ")}`);
    else if (!borta.length) delar.push("<b>Vet inte vem som är hemma</b>");
    else delar.push("<b>Ingen är hemma</b>");
    if (borta.length) delar.push(`<b>Borta:</b> ${borta.join(", ")}`);
    if (okant.length) delar.push(`okänt: ${okant.join(", ")}`);
    if (biltext) delar.push(biltext);
    const html = IKON.hem + `<span class="ovt">${delar.join(" · ")}</span>`;
    if (html !== this.html) { this.rad.innerHTML = html; this.html = html; }
    this.glod(h);
  },
  // svag golvglöd i rum med rörelse nu eller under de senaste 30 minuterna (avtar)
  glod(h) {
    const k = this.k; if (!h || !h.states || !k._scen || !k._rumGrupp) return;
    const nu = k._nu ? k._nu() : Date.now(), ut = {};
    const sensorer = Object.entries(h.states).filter(([id, s]) => id.startsWith("binary_sensor.") && ["motion", "occupancy", "presence"].includes(s.attributes.device_class));
    // efter en omstart av HA har alla sensorer samma ändringstid (omstarten) – det är inte rörelse; samma sekund på ≥ 3 sensorer hoppas över
    const vag = [];
    const per = {}; for (const [, s] of sensorer) { const k2 = String(s.last_changed || "").slice(0, 19); per[k2] = (per[k2] || 0) + 1; }
    for (const [id, s] of sensorer) {
      if (s.state === "off" && per[String(s.last_changed || "").slice(0, 19)] >= 3) continue;
      const rum = k._entRum(id), g = rum && k._rumGrupp[rum]; if (!g) continue;
      const alder = s.state === "on" ? 0 : (nu - Date.parse(s.last_changed || 0)) / 60000;
      if (k._tidT == null && per[String(s.last_changed || "").slice(0, 19)] < 3) vag.push({ gid: g.id, t: Date.parse(s.last_changed || 0) || 0 });   // inte i Tidsresan, inte efter omstart
      if (s.state !== "on" && (s.state !== "off" || !(alder < GLOD_MIN))) continue;
      const f = 1 - alder / GLOD_MIN, i = 0.06 + 0.2 * f;
      if (!ut[g.id] || ut[g.id].i < i) ut[g.id] = { c: GLOD, i: Math.round(i * 50) / 50 };
    }
    // N13 (PRODUKT-I34): vågor de första 3 minuterna efter en ändring; modulen laddas först när det finns något att visa (startvikten, KS-1d)
    if (this.vagor) this.vagor.satt(vag);
    else if (vag.length && !this.vagLaddar) this.vagLaddar = import("./vagor.js").then((m) => { this.vagLaddar = null; if (this.k && this.k._scen && !this.stoppad) { this.vagor = new m.Vagor(k); this.vagor.satt(vag); } }).catch((e) => { this.vagLaddar = null; console.error(e); });
    const sig = JSON.stringify(ut);
    if (sig === this.sig) return;
    this.sig = sig; k._golvSatt("hemma", ut);
  },
  stopp() {
    clearInterval(this.t);
    const k = this.k; if (!k) return;
    k._ovTaBort("hemma");
    k._golvSatt("hemma", null);
    if (this.vagor) this.vagor.stopp(); this.vagor = null; this.stoppad = true;
  },
};
