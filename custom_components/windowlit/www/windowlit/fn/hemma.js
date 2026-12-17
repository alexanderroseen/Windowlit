// Hemma/borta (PLAN-3D fas 1): vilka som är hemma (person.*) och om bilen är hemma. Inte VAR i huset någon är (integritet):
// rum med rörelse lyser bara svagt en stund (rörelsesensorer, avtar på 30 min) – det säger att något rör sig, inte vem.
// Icke-admin ser bara "hemma"/"borta"; zonnamn ("Arbete") bara för admin. Konton som inte är människor: hus.json omgivning.personer_ej.
import { guestOn, changedSince } from "./hemlage.js";
import { partOn, partEnt } from "./delar.js";
import { doneText } from "./klart.js";
import { esc, ICON, data, nameOn } from "../oversikt.js";
import { t as tr } from "./sprak.js";

const GLOW_MIN = 30, GLOW = 0x6f9bff;

// F2a-1: husets lampor som inte finns bland tillstånden (MQTT-läget visar bara det Zigbee2MQTT anmäler)
export const onlyWithHA = (groups, states) => new Set((groups || []).flatMap((g) => g.light || []).filter((e) => !states[e])).size;

export default {
  start(ctx) {
    this.k = ctx.card; this.rad = this.k._ovRow("atHome");
    this.update(this.k._hass);
    this.t = setInterval(() => this.glow(this.k._hass), 30000);   // N13: vågorna slutar inom 3 min även utan ny ändring
  },
  persons(h) {
    const c = this.k._config, not = new Set([...(data(this.k).persons_not || []), ...(c.persons_not || [])]);
    if (Array.isArray(c.persons)) return c.persons.filter((p) => h.states[p]);
    return Object.keys(h.states).filter((e) => e.startsWith("person.") && !not.has(e)).sort();
  },
  update(h) {
    if (!h || !h.states || !this.k._scen) return;
    const admin = this.k.isAdmin(), d2 = this.k.dataset.design === "2", atHome = [], gone = [], isUnknown = [], pers = this.persons(h);
    for (const p of pers) {
      const s = h.states[p].state, n = esc(nameOn(h, p));
      if (s === "home") atHome.push(n);
      else if (s === "unknown" || s === "unavailable") isUnknown.push(n);
      else gone.push(admin && s !== "not_home" ? `${n} <span class="ovs">(${esc(s)})</span>` : n);
    }
    const E = this.k._data.entityList, car = E.car_place && h.states[E.car_place];
    let carText = "";
    if (car && !["unknown", "unavailable"].includes(car.state)) {
      const iGarage = E.car_choice && h.states[E.car_choice] && h.states[E.car_choice].state === E.car_garage_value;
      carText = car.state === "home" ? `Bilen: hemma${iGarage ? " i garaget" : ""}` : `Bilen: borta${admin && car.state !== "not_home" ? ` <span class="ovs">(${esc(car.state)})</span>` : ""}`;
    }
    const parts = [];
    // tre lägen (P1): inga personer i HA, ingen svarar (okänt för alla), annars hemma/borta – aldrig "Ingen är hemma" utan underlag
    if (!pers.length) parts.push(`<b>Inga personer kopplade</b> <span class="ovs">· lägg till personer i Home Assistant så syns vem som är hemma</span>`);
    else if (atHome.length && d2) parts.push(`<b>${atHome.length > 2 && atHome.length === pers.length ? "Alla" : atHome.join(", ").replace(/, ([^,]*)$/, " och $1")} är hemma</b>`);   // N13-7 (I39): mening först
    else if (atHome.length) parts.push(`<b>Hemma:</b> ${atHome.join(", ")}`);
    else if (!gone.length) parts.push("<b>Vet inte vem som är hemma</b>");
    else parts.push(guestOn(h.states, this.k._config) ? `<b>${tr(h, "Gäster hemma")}</b>` : "<b>Ingen är hemma</b>");
    if (atHome.length && guestOn(h.states, this.k._config)) parts.push(tr(h, "+ gäster"));
    const since = changedSince(h.states, pers, this.k._config || {});
    if (since.length && partOn(this.k._config || {}, "since")) parts.push(tr(h, "Sedan ni gick: {a} {k}", { a: esc(nameOn(h, since[0])), k: new Date(h.states[since[0]].last_changed).toLocaleTimeString("sv-SE", { hour: "2-digit", minute: "2-digit" }) }));
    const done = partOn(this.k._config || {}, "done") && doneText(h, h.states, partEnt(this.k._config || {}, "done"));
    if (done) parts.push(esc(done));
    if (gone.length) parts.push(`<b>Borta:</b> ${gone.join(", ")}`);
    if (isUnknown.length) parts.push(`okänt: ${isUnknown.join(", ")}`);
    if (carText) parts.push(carText);
    const away = h.mqtt ? onlyWithHA(this.k._data.roomGroups, h.states) : 0;
    if (away) parts.push(`<span class="ovs">${esc(tr(h, away === 1 ? "1 lampa finns bara med Home Assistant" : "{n} lampor finns bara med Home Assistant", { n: away }))}</span>`);
    const html = ICON.home + `<span class="ovt">${parts.join(" · ")}</span>`;
    if (html !== this.html) { this.rad.innerHTML = html; this.html = html; }
    this.glow(h);
  },
  // svag golvglöd i rum med rörelse nu eller under de senaste 30 minuterna (avtar)
  glow(h) {
    const k = this.k; if (!h || !h.states || !k._scen || !k._roomGroup) return;
    const now = k._now ? k._now() : Date.now(), out = {};
    const sensors = Object.entries(h.states).filter(([id, s]) => id.startsWith("binary_sensor.") && ["motion", "occupancy", "presence"].includes(s.attributes.device_class));
    // efter en omstart av HA har alla sensorer samma ändringstid (omstarten) – det är inte rörelse; samma sekund på ≥ 3 sensorer hoppas över
    const road = [];
    const per = {}; for (const [, s] of sensors) { const k2 = String(s.last_changed || "").slice(0, 19); per[k2] = (per[k2] || 0) + 1; }
    for (const [id, s] of sensors) {
      if (s.state === "off" && per[String(s.last_changed || "").slice(0, 19)] >= 3) continue;
      const room = k._entRoom(id), g = room && k._roomGroup[room]; if (!g) continue;
      const age = s.state === "on" ? 0 : (now - Date.parse(s.last_changed || 0)) / 60000;
      if (k._timeT == null && per[String(s.last_changed || "").slice(0, 19)] < 3) road.push({ gid: g.id, t: Date.parse(s.last_changed || 0) || 0 });   // inte i Tidsresan, inte efter omstart
      if (s.state !== "on" && (s.state !== "off" || !(age < GLOW_MIN))) continue;
      const f = 1 - age / GLOW_MIN, i = 0.06 + 0.2 * f;
      if (!out[g.id] || out[g.id].i < i) out[g.id] = { c: GLOW, i: Math.round(i * 50) / 50 };
    }
    // N13 (PRODUKT-I34): vågor de första 3 minuterna efter en ändring; modulen laddas först när det finns något att visa (startvikten, KS-1d)
    if (this.waves) this.waves.assign(road);
    else if (road.length && !this.roadLoading) this.roadLoading = import("./vagor.js").then((m) => { this.roadLoading = null; if (this.k && this.k._scen && !this.stopped) { this.waves = new m.Waves(k); this.waves.assign(road); } }).catch((e) => { this.roadLoading = null; console.error(e); });
    const sig = JSON.stringify(out);
    if (sig === this.sig) return;
    this.sig = sig; k._floorAssign("atHome", out);
  },
  stop() {
    clearInterval(this.t);
    const k = this.k; if (!k) return;
    k._ovTakeAway("atHome");
    k._floorAssign("atHome", null);
    if (this.waves) this.waves.stop(); this.waves = null; this.stopped = true;
  },
};
