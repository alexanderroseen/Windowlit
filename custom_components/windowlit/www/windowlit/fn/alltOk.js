// Är allt OK? (PLAN-3D fas 1): avvikelser i klartext under huset och – med "Visa i 3D" – som fel-symboler i ett nedtonat hus.
// Olåst, öppna portar, öppna dörrar/fönster (viktigt när det är kallt eller regnar), rök/läckage, tänt utan rörelse,
// lågt batteri, enheter som inte svarar, temperatur/fukt utanför gräns. Gränser och dolda poster i HA: sg_oversikt (admin ändrar).
import { button, esc, number, ICON, data, nameOn, errorSprite, THREE, ovStatus, ovIndoor, styleEl, strypt } from "../oversikt.js";
import { needle } from "./ui/ui.js";
import { items } from "./foremalnamn.js";   // PR-4 del 3 (PR4-10): föremål + rum, bara med designflaggan
import { OPENING, doorType, doorRead } from "./dorrtyp.js";   // AX-1: innerdörrar ger aldrig varning
import { touchRead, touchLit, touchAlways } from "./rorstyr.js";   // AX-2a: tänt utan rörelse per styrd lampa
import { t as tr } from "./sprak.js";   // HX-3c

const KEY = "sg_oversikt";
const dt = (d) => d ? "Visa igen" : "Dölj tills det ändras";
export const STANDARD = { battery: 15, minutes: 30, moisture: 70, tmin: 16, tmax: 28, hiddenOnes: [], hiddenOnesTo: {} };
const RESPONDING_DOM = new Set(["light", "switch", "lock", "cover", "binary_sensor", "sensor", "climate", "fan", "vacuum", "camera", "lawn_mower"]);
const RAIN = new Set(["rainy", "pouring", "lightning-rainy", "snowy", "snowy-rainy", "hail"]);
let clock = () => Date.now();   // kortets klocka (Tidsresa, fas 2) – sätts i start
let HS = null;   // BETA-9: hass för språket (sätts i lista)
const T = (s, v) => tr(HS, s, v);
const since = (iso) => { const m = Math.round((clock() - Date.parse(iso || 0)) / 60000); return m < 60 ? `${m} min` : m < 2880 ? `${Math.round(m / 60)} h` : T("{n} dygn", { n: Math.round(m / 1440) }); };
// BETA-9: "Volvo XC60 Lås" → "Volvo XC60" i meningar ("Volvo XC60 är olåst"): ordet för enhetstypen sist i namnet upprepar läget
const withoutType = (n) => { const u = String(n).replace(/\s+(lås|las|lock|dörrlås|door lock)$/i, "").trim(); return u.length >= 2 ? u : n; };

// "sedan 21:05" i dag, annars "sedan 2 dygn" (U7 p3)
const sinceKl = (iso) => { const t = new Date(iso || 0), n = new Date(clock()); return t.toDateString() === n.toDateString() ? T("sedan {k}", { k: t.toLocaleTimeString(/^sv/i.test(((HS || {}).locale || {}).language || (HS || {}).language || "sv") ? "sv-SE" : (HS && HS.language) || "en", { hour: "2-digit", minute: "2-digit" }) }) : T("sedan {d}", { d: since(iso) }); };
const SENSOR = { door: "dörrgivare", window: "fönstergivare", opening: "öppningsgivare", garage_door: "portgivare", smoke: "smokeAlarm", gas: "gasvarnare", carbon_monoxide: "kolmonoxidvarnare", moisture: "vattengivare" };
const CSS = `
  .okl{flex:1 1 100%;list-style:none;margin:4px 0 0;padding:0;display:flex;flex-direction:column;gap:6px}
  .okl li{display:flex;flex-wrap:wrap;gap:0 4px;align-items:center;border:1px solid var(--sg-kant-svag);border-radius:var(--sg-r);overflow:hidden}
  .okl li.vikt{border-color:var(--sg-varning);border-width:2px}
  .okl .ovpost{flex:1 1 100%;min-width:0;min-height:44px;text-align:left;font-weight:600;line-height:1.3;padding:6px 12px 2px;overflow-wrap:anywhere}
  .ovrad .okl button{border:0;background:transparent}
  .okl .niva{display:block;font-size:var(--sg-fs-s);font-weight:700}
  .okl .ovpost.viktig .niva{color:var(--sg-varning)}
  .okl .ovpost .kat{display:block;font-weight:400;font-size:var(--sg-fs-s)}
  .okl li>button:not(.ovpost){flex:0 0 auto;min-height:44px;padding:0 12px;text-decoration:underline;text-underline-offset:3px;font-weight:600;color:var(--sg-text-2)}
  .okl .atg{min-width:72px}
  .okgang{flex:1 1 100%;display:flex;flex-wrap:wrap;gap:6px;align-items:center;padding:8px;border:2px solid var(--sg-aktiv);border-radius:var(--sg-r)}
  .okgang p{flex:1 1 100%;margin:0}`;

export default {
  async start(ctx) {
    clock = () => (ctx.card._now ? ctx.card._now() : Date.now());
    this.k = ctx.card; this.rad = this.k._ovRow("everythingOk");
    // innehållet ritas om; statusraden (aria-live) ligger kvar så att skärmläsare läser upp ändringar
    this.indoor = ovIndoor();
    this.statusEl = ovStatus();
    const style = styleEl(CSS);
    this.rad.append(style, this.indoor, this.statusEl);
    this.g = Object.assign({}, STANDARD); this.show3d = false; this.open = false; this.form = false; this.showHiddenOnes = false;
    this.rad.addEventListener("click", (e) => this.click(e));
    this.rad.addEventListener("toggle", (e) => { if (e.target.tagName === "DETAILS") this.open = e.target.open; }, true);
    this.rad.addEventListener("submit", (e) => { e.preventDefault(); this.X.saveLimits(this, e.target); });
    await this.readLimits(); await doorRead(this.k); await touchRead(this.k);
    if (this.error) this.notify("");
    this.update(this.k._hass);
    this.t = setInterval(() => this.update(this.k._hass, true), 60000);
  },
  async readLimits() {
    try { const v = await this.k._readOut(KEY); this.g = Object.assign({}, STANDARD, v || {}); this.error = null; }
    catch (e) { this.error = "Kunde inte läsa gränserna i HA – standardgränserna används."; }
    if (!Array.isArray(this.g.hiddenOnes)) this.g.hiddenOnes = [];
    if (!this.g.hiddenOnesTo || typeof this.g.hiddenOnesTo !== "object") this.g.hiddenOnesTo = {};
  },
  update(h, force) {
    if (!h || !h.states || !this.k._scen) return;
    if (strypt(this, h, force)) return;
    this.h = h;
    // dold = för gott (äldre val) eller tills saken ändras (U7 p4): stämpeln är när den senast ändrades
    const alla = this.verification(h), hiddenOnes = new Set(this.g.hiddenOnes), T = this.g.hiddenOnesTo, hidden = (p) => hiddenOnes.has(p.keyName) || (p.order > 0 && T[p.keyName] === this.stamp(p, h));   // larm går aldrig att dölja "tills vidare"
    this.poster = alla.filter((p) => !hidden(p)); this.hiddenOnes = alla.filter(hidden);
    this.draw();
  },
  stamp(p, h) { if (p.order === 5) return "battery"; if (p.order === 6) return new Date(clock()).toDateString(); const s = h.states[p.ent]; return (s && s.last_changed) || "x"; },
  verification(h) {
    HS = h;
    const k = this.k, S = h.states, R = h.entities || {}, D = h.devices || {}, g = this.g, out = [], d = k._data, E = d.entityList;
    const visible = (id) => { const r = R[id]; return !(r && (r.hidden || r.hidden_by || r.entity_category || r.disabled_by)); };
    const active = (id) => { const r = R[id]; return !(r && (r.hidden || r.hidden_by || r.disabled_by)); };   // batterier är ofta "diagnostik" men ska ändå med
    const about = data(k), atPos = k._config.weather || about.weather, w = atPos && S[atPos];
    const outdoorT = w && Number.isFinite(Number(w.attributes.temperature)) ? Number(w.attributes.temperature) : null, rain = !!(w && RAIN.has(w.state));
    const ks = Array.isArray(k._config.mowSeason) ? k._config.mowSeason : [4, 10], man = new Date(clock()).getMonth() + 1;
    const winterNow = ks[0] <= ks[1] ? man < ks[0] || man > ks[1] : man < ks[0] && man > ks[1];
    const add = (p) => out.push(Object.assign({ important: false }, p));
    // P1 Ärliga lägen: hur många givare Är allt OK faktiskt bevakar och hur många som svarar – utan givare aldrig "Allt ser bra ut"
    const give = { tot: 0, responding: 0, read: 0, opened: 0, latest: 0 };   // PR-4 (fn/berattelse.js): hur många lås/öppningar som svarar och när något av dem senast ändrades
    for (const [id, s] of Object.entries(S)) {
      const dom = id.split(".")[0], dc = s.attributes.device_class || "";
      const isWatched = dom === "lock" || (dom === "cover" && (E.garageDoor[id] || ["garage", "door", "gate"].includes(dc))) ||
        (dom === "binary_sensor" && (OPENING.has(dc) || ["smoke", "gas", "carbon_monoxide", "moisture", "motion", "occupancy", "presence"].includes(dc))) ||
        (dom === "sensor" && ["temperature", "humidity"].includes(dc) && !!k._entRoom(id));
      if (!isWatched || !visible(id) || (R[id] || {}).platform === "mobile_app") continue;
      give.tot++; if (s.state === "unavailable" || s.state === "unknown") continue;
      give.responding++;
      if (dom === "lock" || dom === "cover" || (OPENING.has(dc) && doorType(k, id, dc) !== "indoor")) { if (dom === "lock") give.read++; else give.opened++; give.latest = Math.max(give.latest, Date.parse(s.last_changed || 0) || 0); }
    }
    this.give = give;
    // olåst, öppna portar, öppna dörrar/fönster, rök och läckage
    for (const [id, s] of Object.entries(S)) { let ot;
      const dc = s.attributes.device_class || "";
      if (!(dc === "battery" ? active(id) : visible(id)) || s.state === "unavailable" || s.state === "unknown") continue;
      const dom = id.split(".")[0], fresh = k.getAttribute && k.getAttribute("data-design") === "2", F = fresh ? items(k, id) : null, n = (F && F.thing) || nameOn(h, id);
      const room = F && F.room, rk = (t) => room ? `${room.nameLabel} · ${t}` : t;   // PR4-10: rummet först i metaraden
      if (dom === "lock" && ["unlocked", "open", "jammed", "unlocking", "opening"].includes(s.state))
        { const nl = withoutType(n), l = T(s.state === "jammed" ? "Låset har fastnat" : "Olåst"); add({ keyName: id, ent: id, text: `${l}: ${nl}`, heading: nl, modeKey: l, cat: rk(sinceKl(s.last_changed)), important: true, order: 2, type: "read", nameLabel: nl, roomG: room && room.id, t: s.last_changed }); }
      else if (dom === "cover" && (E.garageDoor[id] || ["garage", "door", "gate"].includes(dc)) && ["open", "opening"].includes(s.state))
        add({ keyName: id, ent: id, text: `${T("Öppen")}: ${n}`, heading: n, modeKey: T("Öppen"), cat: rk(sinceKl(s.last_changed)), important: true, order: 1, type: "port", nameLabel: n, roomG: room && room.id, t: s.last_changed });
      else if (dom === "binary_sensor" && OPENING.has(dc) && s.state === "on" && (ot = doorType(k, id, dc)) !== "indoor") {
        const coldly = outdoorT != null && outdoorT < 5, v = ot === "outdoor" && (coldly || rain);
        const l = T(fresh && dc !== "window" && !/f[öo]nster$/i.test(n) ? "Öppen" : "Öppet");
        add({ keyName: id, ent: id, text: `${l}: ${n}`, heading: n, modeKey: l, roomG: room && room.id, cat: [room && room.nameLabel, sinceKl(s.last_changed), F ? "" : T(SENSOR[dc] || ""), ot === "unknown" && k.isAdmin() ? T("var sitter givaren? svara i Sensorer") : "", coldly ? T("ute {v}°", { v: number(outdoorT) }) : "", rain ? T("nederbörd") : ""].filter(Boolean).join(" · "), important: v, order: v ? 1 : 4, type: dc === "window" ? "windowPane" : "door", nameLabel: n, t: s.last_changed });
      } else if (dom === "binary_sensor" && ["smoke", "gas", "carbon_monoxide", "moisture"].includes(dc) && s.state === "on")
        { const l = T(dc === "moisture" ? "Läckage" : dc === "smoke" ? "Rök" : "Gas"); add({ keyName: id, ent: id, text: `${l}: ${n}`, heading: n, modeKey: l, roomG: room && room.id, cat: rk(sinceKl(s.last_changed) + " · " + T(SENSOR[dc])), important: true, order: 0 }); }
      else if (dom === "sensor" && dc === "battery" && (R[id] || {}).platform !== "mobile_app") {
        const v = parseFloat(s.state);
        const l = T("Batteri {v} %", { v: number(v, 0) }), bn = F ? F.kind || n : n.replace(/\s*(batteri|battery)( level)?$/i, "");
        if (Number.isFinite(v) && v < g.battery) add({ keyName: id, ent: id, text: `${l}: ${bn}`, heading: bn, modeKey: l, card: F && F.kind ? `${l} · ${F.kind}` : null, roomG: room && room.id, cat: F ? (room ? rk(T("byt eller ladda")) : F.kind && F.thing ? `${F.thing} · ${T("byt eller ladda")}` : T("byt eller ladda")) : T("byt eller ladda"), important: v < 5, order: 5 });
      } else if (dom === "binary_sensor" && dc === "battery" && s.state === "on" && (R[id] || {}).platform !== "mobile_app")
        { const l = T("Lågt batteri"), bn = F ? F.kind || n : n.replace(/\s*(batteri|battery)( low)?$/i, ""); add({ keyName: id, ent: id, text: `${l}: ${bn}`, heading: bn, modeKey: l, card: F && F.kind ? `${l} · ${F.kind}` : null, roomG: room && room.id, cat: F ? (room ? rk(T("byt eller ladda")) : F.kind && F.thing ? `${F.thing} · ${T("byt eller ladda")}` : T("byt eller ladda")) : T("byt eller ladda"), order: 5 }); }
    }
    // tänt utan rörelse: rumsgrupper med tänd lampa där alla rörelsesensorer varit stilla längre än gränsen
    const motion = {};
    for (const [id, s] of Object.entries(S)) {
      if (!id.startsWith("binary_sensor.") || !["motion", "occupancy", "presence"].includes(s.attributes.device_class)) continue;
      const room = k._entRoom(id), gr = room && k._roomGroup && k._roomGroup[room]; if (!gr) continue;
      const x = motion[gr.id] || (motion[gr.id] = { turnedOn: false, latest: 0, ok: false });
      if (s.state === "on") x.turnedOn = true;
      if (s.state === "on" || s.state === "off") { x.ok = true; x.latest = Math.max(x.latest, Date.parse(s.last_changed || 0)); }
    }
    const K = k._touchControl || {}, A = new Set(k._touchAlways || []), nm = (e) => (S[e].attributes.friendly_name || e).trim();
    touchRead(k);   // AX-2c: billig kontroll av om automationerna ändrats
    for (const { l, t } of touchLit(k, S, g.minutes, clock()))   // AX-2a: lampan som rörelseautomationen styr
      add({ keyName: "tant:" + l, turnOff: [l], nameLabel: nm(l), ent: l, text: `${T("Tänt utan rörelse")}: ${nm(l)}`, heading: nm(l), modeKey: T("Tänt utan rörelse"), cat: [T("ingen rörelse på {d}", { d: since(new Date(t).toISOString()) }), k._touchBy && k._touchBy[l] ? T("styrs av {a}", { a: k._touchBy[l].join(", ") }) : ""].filter(Boolean).join(" · "), order: 3, roomG: (k._entRoom(l) && k._roomGroup && (k._roomGroup[k._entRoom(l)] || {}).id) || undefined });
    for (const gr of d.roomGroups) {
      const r = motion[gr.id]; if (!r || !r.ok || r.turnedOn || gr.light.some((e) => K[e])) continue;   // rum med rörelseautomation: bara de styrda lamporna ovan
      const lit = gr.light.filter((e) => S[e] && S[e].state === "on" && !A.has(e)); if (!lit.length) continue;   // AX-2b: utom "Lyser alltid"
      const min = Math.round((clock() - r.latest) / 60000);
      if (min >= g.minutes) add({ keyName: "tant:" + gr.id, turnOff: lit, nameLabel: gr.nameLabel, ent: lit[0], text: `${T("Tänt utan rörelse")}: ${gr.nameLabel}`, heading: gr.nameLabel, modeKey: T("Tänt utan rörelse"), cat: T("ingen rörelse på {d}", { d: since(new Date(r.latest).toISOString()) }) + " · " + T(lit.length === 1 ? "{n} lampa" : "{n} lampor", { n: lit.length }), order: 3, always: lit.map((e) => [e, nm(e)]) });
    }
    // temperatur och fukt inne (rumsgruppernas termometrar; bastun/garaget m.fl. undantagna i hus.json omgivning.klimat_ej)
    const not = new Set(about.climate_not || []);
    for (const gr of d.roomGroups) {
      if (not.has(gr.id) || !gr.temp || !S[gr.temp]) continue;
      const v = parseFloat(S[gr.temp].state); if (!Number.isFinite(v)) continue;
      if (v < g.tmin) add({ keyName: "kallt:" + gr.id, ent: gr.temp, text: `${T("Kallt")}: ${gr.nameLabel} ${number(v)}°`, heading: gr.nameLabel, modeKey: `${T("Kallt")} ${number(v)}°`, cat: T("under {g}°", { g: g.tmin }), order: 6 });
      if (v > g.tmax) add({ keyName: "varmt:" + gr.id, ent: gr.temp, text: `${T("Varmt")}: ${gr.nameLabel} ${number(v)}°`, heading: gr.nameLabel, modeKey: `${T("Varmt")} ${number(v)}°`, cat: T("över {g}°", { g: g.tmax }), order: 6 });
    }
    for (const [id, s] of Object.entries(S)) {
      if (!id.startsWith("sensor.") || s.attributes.device_class !== "humidity" || !visible(id)) continue;
      const room = k._entRoom(id), gr = room && k._roomGroup && k._roomGroup[room]; if (!gr || not.has(gr.id)) continue;
      const v = parseFloat(s.state);
      if (Number.isFinite(v) && v > g.moisture) add({ keyName: id, ent: id, text: `${T("Fuktigt")}: ${gr.nameLabel} ${number(v, 0)} %`, heading: gr.nameLabel, modeKey: `${T("Fuktigt")} ${number(v, 0)} %`, cat: T("över {g} %", { g: g.moisture }), order: 6 });
    }
    // enheter som inte svarar, per apparat (Volvon = en post, inte tretton)
    const per = new Map();
    for (const [id, s] of Object.entries(S)) {
      if (s.state !== "unavailable" || !RESPONDING_DOM.has(id.split(".")[0]) || !visible(id)) continue;
      // bara riktiga apparater: inte kvarlämnade entiteter (restored), inte sådant utan apparat (mallar, datorer) eller telefoner
      const reg = R[id] || {};
      if (s.attributes.restored || !reg.device_id || reg.platform === "mobile_app") continue;
      if (id.startsWith("lawn_mower.") && winterNow) continue;   // klipparen i vinterförvaring svarar ofta inte – inte en avvikelse
      const dv = (R[id] || {}).device_id || id, x = per.get(dv) || { ids: [], latest: s.last_changed };
      x.ids.push(id); if (Date.parse(s.last_changed || 0) < Date.parse(x.latest || 0)) x.latest = s.last_changed;
      per.set(dv, x);
    }
    for (const [dv, x] of per) {
      const dev = D[dv], n = dev ? dev.name_by_user || dev.name || nameOn(h, x.ids[0]) : nameOn(h, x.ids[0]);
      add({ keyName: "svarar:" + dv, ent: x.ids[0], text: `${T("Svarar inte")}: ${n}`, heading: n, modeKey: T("Svarar inte"), cat: `${x.ids.length > 1 ? T("{n} delar", { n: x.ids.length }) + " · " : ""}${T("sedan {d}", { d: since(x.latest) })}`, order: 7 });
    }
    return out.sort((a, b) => (b.important - a.important) || a.order - b.order || a.text.localeCompare(b.text, "sv"));
  },
  draw() {
    const admin = this.k.isAdmin(), p = this.poster, n = p.length, keyItems = p.filter((x) => x.important).length;
    // tre lägen (P1): inte kopplat (inga givare), svarar inte (ingen givare har ett läge), ok
    const G0 = this.give || { tot: 0, responding: 0 }, modeKey = n ? "fynd" : !G0.tot ? "none" : !G0.responding ? "silent" : "ok";
    const sam = modeKey === "fynd" ? `<b>${n} ${n === 1 ? "sak" : "saker"} att se över</b>${keyItems ? ` <span class="ovs">(${keyItems} viktig${keyItems === 1 ? "" : "a"})</span>` : ""}` :
      modeKey === "none" ? `<b>Inga givare kopplade</b> <span class="ovs">· lägg till lås, dörr- och fönstergivare eller brandvarnare i Home Assistant så bevakas de här</span>` :
      modeKey === "silent" ? `<b>Ingen givare svarar</b> <span class="ovs">· ${G0.tot} givare utan läge – kontrollera anslutningen i Home Assistant</span>` :
      `<b>Allt ser bra ut</b> <span class="ovs">· ${G0.responding} givare</span>`;
    const hiddenOnesTxt = this.hiddenOnes.length ? ` <span class="ovs">· ${this.hiddenOnes.length} dold${this.hiddenOnes.length === 1 ? "" : "a"}</span>` : "";
    const entry = (x, hidden) => `<li${x.important ? ' class="vikt"' : ""}><button type="button" class="ovpost${x.important ? " viktig" : ""}" data-act="entry" data-n="${esc(x.keyName)}" data-ent="${esc(x.ent)}"><span class="niva">${x.important ? `<span class="emo" aria-hidden="true">⚠ </span>${needle("small")}Viktigt` : "Bra att veta"}</span>${esc(x.text)}<span class="kat">${esc(x.cat || "")}</span></button>` +
      (hidden ? "" : x.turnOff ? `<button type="button" class="atg" data-act="turnOff" data-n="${esc(x.keyName)}" aria-label="Släck ${esc(x.nameLabel)}">Släck</button>` : `<button type="button" class="atg" data-act="visa1" data-n="${esc(x.keyName)}" aria-label="Mer information: ${esc(x.text)}">Mer information</button>`) +
      (admin && !hidden && x.always ? x.always.map(([e, m]) => `<button type="button" data-act="always" data-e="${esc(e)}" aria-label="${esc(m)} lyser alltid – varna inte">${x.always.length > 1 ? esc(m) + " lyser alltid" : "Lyser alltid"}</button>`).join("") : "") +
      (admin && (hidden || x.order > 0) ? `<button type="button" data-act="${hidden ? "visa" : "dolj"}" data-n="${esc(x.keyName)}" aria-label="${dt(hidden)}: ${esc(x.text)}">${dt(hidden)}</button>` : "") + "</li>";
    const first = n ? `<ul class="okl">${p.slice(0, 2).map((x) => entry(x)).join("")}</ul>` : "", rest = p.slice(2);
    let itemList = "";
    if (rest.length || admin) {
      itemList = `<details class="ovlista"${this.open ? " open" : ""}><summary>${rest.length ? `${rest.length} till` : "Detaljer"}</summary><ul class="okl">${rest.map((x) => entry(x)).join("")}</ul>`;
      if (admin && this.hiddenOnes.length) itemList += `<button type="button" data-act="hiddenOnes" aria-expanded="${this.showHiddenOnes}">${this.showHiddenOnes ? "Göm dolda" : `${this.hiddenOnes.length} dold${this.hiddenOnes.length === 1 ? "" : "a"} · visa`}</button>` + (this.showHiddenOnes ? `<ul class="okl">${this.hiddenOnes.map((x) => entry(x, true)).join("")}</ul>` : "");
      const LA = (this.k._touchAlways || []).filter((e) => this.h.states[e]);   // AX-2b: ångra "Lyser alltid"
      if (admin && LA.length) itemList += `<ul class="okl">${LA.map((e) => `<li><span class="ovs">${esc(this.h.states[e].attributes.friendly_name || e)} lyser alltid</span><button type="button" data-act="alltid0" data-e="${esc(e)}">Varna igen</button></li>`).join("")}</ul>`;
      if (admin) itemList += ` <button type="button" data-act="granser" aria-expanded="${this.form}">Gränser…</button>` + (this.form ? this.formHtml() : "");
      itemList += `</details>`;
    }
    const G = this.timesL, gx = G && G[this.timesI], roundOff = gx ? `<div class="okgang" role="group" aria-label="Hus-koll"><p tabindex="-1"><b>${this.timesI + 1} av ${G.length}:</b> ${esc(gx.text)} <span class="ovs">${esc(gx.cat || "")}</span>${this.k._entPoint(gx.ent) ? "" : ' <span class="ovs">(har ingen plats i 3D)</span>'}</p>
      <button type="button" data-act="gangF"${this.timesI ? "" : " disabled"}>Förra</button><button type="button" data-act="gangN">${this.timesI + 1 < G.length ? "Nästa" : "Klar"}</button><button type="button" data-act="gangS">Avsluta</button></div>` : "";
    const checked = modeKey !== "ok" ? "" : ` <span class="ovs">· kollat ${new Date(clock()).toLocaleTimeString("sv-SE", { hour: "2-digit", minute: "2-digit" })}</span>`;
    const html = (n ? ICON.warn : modeKey === "ok" ? ICON.ok : ICON.info) + `<span class="ovt">Är allt OK? ${sam}${checked}${hiddenOnesTxt}</span>` +
      (n ? `<span class="ovk">${n > 1 && !gx ? '<button type="button" data-act="times">Gå igenom</button>' : ""}<button type="button" data-act="3d" aria-pressed="${this.show3d}">Visa alla i 3D</button></span>` : "") + roundOff + (gx ? "" : first) + itemList;
    // fokus och öppna paneler får inte tappas när raden ritas om (uppdateras vid varje ändring i HA)
    if (html === this.html) return;
    const current = this.k.shadowRoot.activeElement, focus = current && this.indoor.contains(current) ? (current.dataset.act || current.tagName) + "|" + (current.dataset.n || current.dataset.ent || current.name || "") : null;
    const formValues = this.form ? Object.fromEntries([...this.rad.querySelectorAll(".ovform input")].map((i) => [i.name, i.value])) : null;
    this.indoor.innerHTML = html; this.html = html;
    if (formValues) for (const [k, v] of Object.entries(formValues)) { const i = this.rad.querySelector(`.ovform input[name="${k}"]`); if (i) i.value = v; }
    if (focus) { const [a, b] = focus.split("|"); const el = [...this.rad.querySelectorAll("button,input,summary")].find((x) => (x.dataset.act || x.tagName) === a && (x.dataset.n || x.dataset.ent || x.name || "") === b); if (el) el.focus(); }
    this.rad.classList.toggle("varn", keyItems > 0);
    // PRODUKT-17: Koll-fliken på lägesraden säger "2 viktiga" (syns bara med designflaggan, se UI_CSS)
    const km = this.k.shadowRoot.querySelector('.sglr [data-lage="koll"] .mrk'), kt = km && km.querySelector(".mrkt"), ktxt = tr(this.k._hass, keyItems === 1 ? "1 viktig" : "{n} viktiga", { n: keyItems });
    if (km) { km.hidden = !keyItems; if (kt.textContent !== ktxt) kt.textContent = ktxt; km.lastChild.textContent = keyItems; }
    if (this.count != null && this.count !== n) this.notify(tr(this.k._hass, n ? (n === 1 ? "1 sak att se över." : "{n} saker att se över.") : modeKey === "ok" ? "Allt ser bra ut nu." : modeKey === "silent" ? "Ingen givare svarar." : "Inga givare kopplade.", { n }));
    this.count = n;
    if (this.show3d) this.cursors();
    if (!n && this.show3d) this.assign3d(false);
  },
  // "Visa": lås, fönster och portar visas i 3D – aldrig en direkt handling (U7 p2)
  showEntry(x) { const k = this.k; if (k._card && k._frame_el.getBoundingClientRect().bottom < 80) k._card.scrollIntoView({ block: "start" }); if (!k._flyToEnt(x.ent)) k._moreInfo(x.ent); },
  // N13-1: gränsformuläret och rundan laddas först vid tryck (fn/alltOkx.js)
  async x() { return (this.X ||= await import("./alltOkx.js")); },
  async times(i) { (await this.x()).times(this, i); },
  // länk från en notis: Koll med raden i fokus (U7 p7)
  async link(id) {
    const k = this.k, x = (this.poster || []).find((p) => p.ent === id || (p.turnOff || []).includes(id)); if (!x) return;
    if (k._statusRow && k._statusRow.active && k._mode.modeKey !== "koll" && !(await k._mode.swap("koll"))) return;
    const d = this.rad.querySelector("details.ovlista"), i = this.poster.indexOf(x); if (i > 1 && d) { d.open = true; this.open = true; }
    setTimeout(() => { const b = [...this.rad.querySelectorAll('[data-act="entry"]')].find((q) => q.dataset.n === x.keyName); if (b) b.focus(); }, 150);
  },
  // kort besked i statusraden, töms efter 8 s (läsfelet för gränserna står kvar)
  notify(t) {
    clearTimeout(this.stm); this.statusEl.textContent = t || this.error || "";
    if (t) this.stm = setTimeout(() => { this.statusEl.textContent = this.error || ""; }, 8000);
  },
  formHtml() { return this.X.formHtml(this); },
  async click(e) {
    const b = button(e, this.rad); if (!b) return;
    const a = b.dataset.act || "";   // HX-6a: knapp utan data-act (körtidskollen) gav TypeError
    const x = (this.poster || []).find((p) => p.keyName === b.dataset.n);
    if (a === "entry") this.k._moreInfo(b.dataset.ent);
    else if (a === "turnOff") { if (x && x.turnOff) this.k._control.assign(x.turnOff, false, { nameLabel: x.nameLabel, undo: true }); }   // U7 p8: kvittot säger vad och har Ångra
    else if (a === "visa1") { if (x) this.showEntry(x); }
    else if (a.startsWith("times")) this.times(a === "times" ? 0 : a === "gangS" ? -1 : this.timesI + (a === "gangN" ? 1 : -1));
    else if (a === "3d") this.assign3d(!this.show3d);
    else if (a === "always" || a === "alltid0") { try { await touchAlways(this.k, b.dataset.e, a === "always"); this.notify(a === "always" ? "Ingen varning för lampan – ångra under Detaljer." : "Varnar igen för lampan."); } catch (e) { this.notify("Bara admin kan ändra det här."); } this.html = null; this.update(this.h, true); }
    else if (a === "hiddenOnes") { this.showHiddenOnes = !this.showHiddenOnes; this.html = null; this.draw(); }
    else if (a === "granser") { await this.x(); this.form = !this.form; this.html = null; this.draw(); if (this.form) { const i = this.rad.querySelector(".ovform input"); if (i) i.focus(); } }
    else if (a === "standard") this.X.standard(this, STANDARD);
    else if (a === "hide" || a === "show") await this.save((v) => { const s = new Set(v.hiddenOnes || []); const T = Object.assign({}, v.hiddenOnesTo); if (a === "hide") { const p = this.poster.find((q) => q.keyName === b.dataset.n); if (p) T[p.keyName] = this.stamp(p, this.h); } else { s.delete(b.dataset.n); delete T[b.dataset.n]; } v.hiddenOnes = [...s]; v.hiddenOnesTo = T; }, a === "hide" ? "Dold på alla skärmar tills den ändras." : "Visas igen.");
  },
  // läs om → ändra → skriv (bara admin; HA nekar annars)
  async save(others, done) {
    try {
      this.g = await this.k._others(KEY, (v) => { others(v); }, (v) => Object.assign({}, STANDARD, v)); this.notify(done);
    } catch (e) { this.notify(/unauthor/i.test(String(e && (e.code || e.message))) ? "Bara admin kan ändra det här." : "Kunde inte spara i HA. Försök igen."); }
    this.html = null; this.update(this.k._hass, true);
  },
  assign3d(turnedOn) {
    this.show3d = turnedOn; this.k._darken(turnedOn);
    if (turnedOn) this.cursors(); else this.takeAwayCursors();
    this.html = null; this.draw();
  },
  cursors() {
    const k = this.k; if (!k._scen) return;
    this.takeAwayCursors();
    this.grp = new THREE.Group(); this.grp.name = "allt_ok";
    const usr = new Map();
    for (const p of this.poster) {
      const v = k._entPoint(p.ent); if (!v) continue;
      const keyName = v.toArray().map((x) => x.toFixed(1)).join(), n = usr.get(keyName) || 0; usr.set(keyName, n + 1);
      const sp = errorSprite(); sp.position.copy(v); sp.position.y += 0.6 + n * 1.0; sp.name = "ok_" + p.keyName;
      this.grp.add(sp);
    }
    k._scen.add(this.grp); k._drawNow();
  },
  takeAwayCursors() {
    if (!this.grp) return;
    this.grp.traverse((o) => { if (o.material) { o.material.map && o.material.map.dispose(); o.material.dispose(); } });
    this.grp.parent && this.grp.parent.remove(this.grp); this.grp = null;
  },
  stop() {
    clearInterval(this.t); clearTimeout(this.tm); clearTimeout(this.stm);
    const k = this.k; if (!k) return;
    this.takeAwayCursors(); if (this.show3d) k._darken(false);
    k._ovTakeAway("everythingOk"); k._drawNow();
  },
};
