import { BathRows } from "./bath-rows.js";


import { GUESTS, guestOn, changedSince } from "./home-state.js";
import { MOTION, PERSONS, listsOf, seesPeople } from "./home-lists.js";
import { partOn, partEnt } from "./part-on.js";
import { DONE_NOW, doneText } from "./done.js";
import { timeLeftText } from "./time-left.js";
import { esc, ICON, data, nameOn } from "../overview.js";
import { t as tr, hhmm, say } from "./lang.js";
import { pictureHtml, mount } from "./person-picture.js";
import { isCar, looseCars, outOfSeason } from "./movable.js";
import { icon } from "./icons.js";
import { guestLooks } from "./two-places.js";

const GLOW_MIN = 30, GLOW = 0xc4cfdc;

export const onlyWithHA = (groups, states) => new Set((groups || []).flatMap((g) => g.light || []).filter((e) => !states[e])).size;

const silent = state => !state || ["unknown", "unavailable", "none"].includes(state);
const offline = (h, name) => esc(tr(h, "{a} is not responding", { a: name }));
const line = (kind, image, body) => body ? `<div class="ovrad" data-check="${kind}" style="flex:1 1 100%;min-width:0">${image}<span class="ovt">${body}</span></div>` : "";

export default {
  start(ctx) {
    this.k = ctx.card; this.rad = this.k._ovRow("atHome");
    this.update(this.k._hass);
    this.t = setInterval(() => { this.glow(this.k._hass); this.left(this.k._hass); }, 30000);
  },
  /* How long the machines have left. Only this text is written when a minute has gone; the row is drawn again when it comes or goes. */
  leftText(h) { const c = this.k._config || {}; return partOn(c, "done") && h && h.states ? timeLeftText(h, partEnt(c, "done")) : ""; },
  left(h) {
    const text = this.leftText(h), el = this.rad && this.rad.querySelector("[data-left]"); if (!!text !== !!el) return this.update(h);
    if (el && el.textContent !== text) el.textContent = text;
  },
  persons(h) {
    const c = this.k._config, not = new Set([...(data(this.k).persons_not || []), ...(c.persons_not || [])]);
    if (Array.isArray(c.persons) && c.persons.length) return c.persons.filter(p => /^person\..+/.test(p));
    return listsOf(h).of(PERSONS).filter((e) => !not.has(e)).sort();
  },
  /** The cars that are put out in the home and have a tracker, each once: [{ name, state, car }]. car: false for a boat or a caravan, that is always said by its name. Which they are is the rule of the pictures (quick-car.js). One that does not answer is not said to be anywhere,
      and somebody who does not live here is told no more than about the car of the house. taken: the tracker of that car. */
  drawnCars(h, taken) {
    const k = this.k, F = k._fn; if (guestLooks(h, k._config) || (F && F.limited && F.limited())) return [];
    const seen = new Set([taken]), l = [];
    for (const { id, item } of looseCars(k)) {
      const e = [item.ent, item.second && item.second.ent].find((x) => /^device_tracker\./.test(x || "")), s = e && h.states[e]; if (!e || seen.has(e) || outOfSeason(k, id)) continue; seen.add(e);
      l.push({ e, car: isCar(item.type), name: item.nameLabel || item.name || "", state: s?.state });
    }
    return l.map((c) => ({ ...c, name: c.name && l.filter((x) => x.name === c.name).length === 1 ? c.name : nameOn(h, c.e) }));   // two that are called the same are told apart by their trackers
  },
  update(h) {
    if (!h || !h.states || !this.k._scen) return;
    const admin = this.k.isAdmin(), d2 = this.k.dataset.design === "2", atHome = [], gone = [], isUnknown = [], pers = this.persons(h);
    mount(this.k.shadowRoot, () => this.k._hassLive || this.k._hass);
    for (const p of pers) {
      const s = h.states[p]?.state, nm = nameOn(h, p), n = `<span style="white-space:nowrap">${pictureHtml(this.k._hassLive || h, p, { name: nm, size: 28, beside: true })} ${esc(nm)}</span>`;
      if (s === "home") atHome.push(n);
      else if (silent(s)) isUnknown.push(offline(h, nm));
      else gone.push(admin && s !== "not_home" ? `${n} <span class="ovs">(${esc(s)})</span>` : n);
    }
    const E = this.k._data.entityList || {}, car = E.car_place && h.states[E.car_place];
    let carText = E.car_place ? offline(h, tr(h, "The car")) : "";
    if (car && !silent(car.state)) {
      const iGarage = E.car_choice && h.states[E.car_choice] && h.states[E.car_choice].state === E.car_garage_value;
      carText = car.state === "home" ? say(iGarage ? "The car: home in the garage" : "The car: home") : `${say("The car: away")}${admin && car.state !== "not_home" ? ` <span class="ovs">(${esc(car.state)})</span>` : ""}`;
    }
    const parts = [], lists = listsOf(h), guests = () => guestOn(h.states, this.k._config, lists.of(GUESTS));

    if (atHome.length && d2) parts.push(`<b>${atHome.length > 2 && atHome.length === pers.length ? say("Everyone is home") : say(atHome.length > 1 ? "{a} are home" : "{a} is home", { a: atHome.length > 1 ? atHome.slice(0, -1).join(", ") + say(" and ") + atHome[atHome.length - 1] : atHome[0] })}</b>`);
    else if (atHome.length) parts.push(`<b>${say("Home")}:</b> ${atHome.join(", ")}`);
    else if (gone.length && !isUnknown.length) parts.push(`<b>${tr(h, guests() ? "Guests at home" : "Nobody is home")}</b>`);
    if (atHome.length && guests()) parts.push(tr(h, "+ guests"));
    const since = isUnknown.length ? [] : changedSince(h.states, pers, this.k._config || {}, lists);
    if (since.length && partOn(this.k._config || {}, "since")) parts.push(tr(h, "Since you left: {a} at {k}", { a: esc(nameOn(h, since[0])), k: hhmm(h, h.states[since[0]].last_changed) }));
    const done = partOn(this.k._config || {}, "done") && doneText(h, h.states, partEnt(this.k._config || {}, "done"), undefined, lists.of(DONE_NOW));
    const machines = done ? [esc(done)] : [];
    if (partOn(this.k._config, "done")) for (const id of [].concat(partEnt(this.k._config, "done") || [])) {
      if (silent(h.states[id]?.state)) machines.push(offline(h, nameOn(h, id)));
    }
    const left = this.leftText(h); if (left) machines.push("<span data-left></span>");
    if (gone.length) parts.push(`<b>${say("Away")}:</b> ${gone.join(", ")}`);
    parts.push(...isUnknown);
    const drawn = this.drawnCars(h, E.car_place), where = (s) => (s === "home" ? say("home") : `${say("away")}${admin && s !== "not_home" ? ` <span class="ovs">(${esc(s)})</span>` : ""}`);
    const cars = carText ? [carText] : [];
    for (const c of drawn) {
      if (silent(c.state)) cars.push(offline(h, c.name));
      else if (drawn.length === 1 && c.car && !E.car_place) cars.push(c.state === "home" ? say("The car: home") : `${say("The car: away")}${admin && c.state !== "not_home" ? ` <span class="ovs">(${esc(c.state)})</span>` : ""}`);
      else cars.push(`${esc(c.name)}: ${where(c.state)}`);
    }
    const away = h.mqtt ? onlyWithHA(this.k._data.roomGroups, h.states) : 0;
    if (away) parts.push(`<span class="ovs">${esc(tr(h, away === 1 ? "1 light is only available with Home Assistant" : "{n} lights are only available with Home Assistant", { n: away }))}</span>`);
    // The sheet borrows atHome as one unit. Each source gets its own visible row.
    const people = parts.length ? parts[0] + (parts.length > 1 ? `<span class="ovfakta">${parts.slice(1).join(" · ")}</span>` : "") : "";
    const card = this.k, limited = guestLooks(h, card._config) || card._fn?.limited?.();
    const baths = limited ? [] : (this.baths ||= new BathRows()).check(h, card, Date.now());
    const html = line("people", ICON.home, people)
      + line("machines", icon("laundry"), machines.join(" · "))
      + line("vehicles", icon("car"), cars.join(" · "))
      + baths.map(r => line("bath", icon(r.icon), esc(r.name) + ": " + esc(r.value))).join("");
    if (this.rad.dataset) this.rad.dataset.people = pers.length ? "true" : "false";
    if (this.rad.hidden !== !html) this.rad.hidden = !html;
    if (this.rad.style) Object.assign(this.rad.style, { padding: "0", border: "0", background: "none" });
    if (html !== this.html) { this.rad.innerHTML = html; this.html = html; }
    const el = left && this.rad.querySelector("[data-left]"); if (el && el.textContent !== left) el.textContent = left;
    this.glow(h);
  },

  glow(h) {
    const k = this.k; if (!h || !h.states || !k._scen || !k._roomGroup) return;
    const now = k._now ? k._now() : Date.now(), out = {};
    const sensors = listsOf(h).of(MOTION).filter((id) => seesPeople(h, id)).map((id) => [id, h.states[id]]);

    const road = [];
    const per = {}; for (const [, s] of sensors) { const k2 = String(s.last_changed || "").slice(0, 19); per[k2] = (per[k2] || 0) + 1; }
    for (const [id, s] of sensors) {
      if (s.state === "off" && per[String(s.last_changed || "").slice(0, 19)] >= 3) continue;
      const room = k._entRoom(id), g = room && k._roomGroup[room]; if (!g) continue;
      const age = s.state === "on" ? 0 : (now - Date.parse(s.last_changed || 0)) / 60000;
      if (k._timeT == null && per[String(s.last_changed || "").slice(0, 19)] < 3) road.push({ gid: g.id, t: Date.parse(s.last_changed || 0) || 0 });
      if (s.state !== "on" && (s.state !== "off" || !(age < GLOW_MIN))) continue;
      const f = 1 - age / GLOW_MIN, i = 0.06 + 0.2 * f;
      if (!out[g.id] || out[g.id].i < i) out[g.id] = { c: GLOW, i: Math.round(i * 50) / 50, soft: true };
    }

    if (this.waves) this.waves.assign(road);
    else if (road.length && !this.roadLoading) this.roadLoading = import("./waves.js").then((m) => { this.roadLoading = null; if (this.k && this.k._scen && !this.stopped) { this.waves = new m.Waves(k); this.waves.assign(road); } }).catch((e) => { this.roadLoading = null; console.error(e); });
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
