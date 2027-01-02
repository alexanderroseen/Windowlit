import { panLimit, houseId } from "./house-frame.js";
import { say } from "./lang.js";
import { whenText } from "./bus-time.js";
import { validBus } from "./saved-parts.js";

import { THREE, esc, kl, ICON, data, textSign, tagSign, nextCell, release, character } from "../overview.js";
import { follow } from "./ha-storage.js";
import { showStreets, hideStreets, snowOnStreets } from "./streets.js";
import { streetLevel } from "./street-level.js";
import { busModel, doorsAt, openDoors, restsFor, rollTo } from "./bus-model.js";

const valid = validBus;

/** Every house has a route of its own, under the same name as houseKey in datasource.js gives it. The one saved without a house belongs to the first house. */
const keyOf = (id = houseId()) => "sg_buss" + (/^[a-z0-9]{1,12}$/.test(id) ? "__" + id : "");

const V = 8.3;
const BRAKE = 5;

const wait = (n) => n.realtime ? 45 : 120;

function keep(g, fresh, now) {
  return fresh && [...(g || []).filter((x) => x.time - now < 18e4 && now - x.time <= (wait(x) + 60) * 1e3 && !fresh.some((y) => Math.abs((y.plan || y.time) - (x.plan || x.time)) < 6e4)), ...fresh];
}
const SIDE = 1.7;
// Where they drive on the left, by the table in https://en.wikipedia.org/wiki/Left-_and_right-hand_traffic
const LEFT = new Set("AG AU BB BD BM BN BS BT BW CY DM FJ FK GB GD GG GS GY HK ID IE IM IN JE JM JP KE KI KN KY LC LK LS MO MT MU MV MW MY MZ NA NP NR NZ PG PK PN SB SC SG SR SZ TC TH TL TO TT TV TZ UG VC VG VI WS ZA ZM ZW".split(" "));
/** 1 when the bus keeps to the right of the street, -1 when it keeps to the left. */
export const keepsTo = (h) => (LEFT.has(String((h && h.config && h.config.country) || "").toUpperCase()) ? -1 : 1);

const colour = (v) => Array.isArray(v) && v.length === 3 ? (v[0] << 16) | (v[1] << 8) | v[2] : /^#[0-9a-f]{6}$/i.test(v || "") ? parseInt(v.slice(1), 16) : 0x2a62b8;
function timeOf(t) { if (!t) return null; const d = new Date(t); return Number.isFinite(d.getTime()) ? d : null; }

export default {
  start(ctx) {
    this.k = ctx.card; this.keyName = keyOf(); this.rad = this.k._ovRow("bus");
    this.o = data(this.k).bus;
    this.rad.addEventListener("click", (e) => {
      const b = e.target.closest("[data-act]"); if (!b) return;
      if (b.dataset.act === "busStop") this.fly(); else if (this.k.isAdmin()) import("./bus-draw.js").then((m) => { this.drawLib = m; if (this.k) m.click(this, b.dataset.act); }).catch(console.error);
    });
    if (this.o) this.buildSurroundings();
    this.update(this.k._hass);
    if (this.k._hass && this.k._hass.connection) this.of = follow(this.k._hass, this.keyName, (v) => this.assign(v));
    this.t = setInterval(() => { this.text(); this.awake(); }, 5000);
  },

  assign(v) {
    const sig = JSON.stringify(valid(v) ? v : null); if (sig === this.sig) return;
    const first = this.sig === undefined; this.sig = sig; this.own = valid(v);
    if (first && !this.own) return;
    const m = data(this.k).bus;
    this.o = this.own ? { ...(m || {}), ...(typeof v.sensor === "string" && { sensor: v.sensor }), route: v.route, busStop: v.route[v.hold] } : m;
    this.teardown(); if (this.o) this.buildSurroundings();
    this.html = null; this.text(); this.awake(); this.k._drawNow();
  },
  teardown() {
    this.k._panLimit = null; this.signSig = null; hideStreets(this.k, "bus");
    for (const x of [this.forward, this.against]) if (x?.wake) clearTimeout(x.wake);
    if (this.grp) release(this.grp);
    this.grp = this.bus = this.forward = this.against = this.info = null;
  },
  departures(h, id = this.k._config.bus || (this.o && this.o.sensor)) {
    const s = id && h && h.states && h.states[id];
    if (!s || s.state === "unavailable") return null;
    if (s.state === "unknown") return [];   // it answers, but nothing leaves within the time it looks ahead
    const a = s.attributes, itemList = Array.isArray(a.upcoming) && a.upcoming.length ? a.upcoming : [a];
    return itemList.map((x) => ({ line: x.line, against: x.direction || x.destination, plan: timeOf(x.scheduled_time), time: timeOf(x.expected_time || x.scheduled_time),
      realtime: !!x.real_time, later: Math.round(Number(x.delay_minutes != null ? x.delay_minutes : (x.delay || 0) / 60)) || 0, setting: !!x.canceled })).filter((x) => x.time);
  },

  idAgainst() { return this.k._config.bus_against || (this.o && this.o.sensor_against); },
  update(h) {
    const now = this.k._now();
    this.itemList = keep(this.itemList, this.departures(h), now); this.listAgainst = keep(this.listAgainst, this.departures(h, this.idAgainst() || ""), now);
    this.text(); this.awake();
  },
  next() {
    const now = this.k._now();
    return (this.itemList || []).find((x) => x.time.getTime() + wait(x) * 1000 > now) || null;
  },
  text() {
    if (!this.k._scen) return;
    const configured = !!(this.k._config.bus || this.o?.sensor);
    const hide = !configured && !this.drawing;
    if (this.rad.hidden !== hide) this.rad.hidden = hide;
    if (hide) return;
    if (this.drawing) { const r = this.drawLib.rowHtml(this.drawing, this.own); if (r !== this.html) this.rad.innerHTML = this.html = r; return; }
    const n = this.next(), now = this.k._now();
    let t;
    this.urgent = false;
    if (!this.itemList) t = `<b>${say("{a} is not responding", { a: say("Bus") })}</b>`;
    else if (!n) t = `<b>${say("Bus")}:</b> ${say("no more departures right now.")}`;
    else {
      const min = Math.round((n.time.getTime() - now) / 60000);
      let when = n.setting ? `<span class="inst">${kl(n.time)}</span> <b>${say("cancelled")}</b>` : min <= 0 ? `<b>${say("leaving now")}</b>` : min < 60 ? `<b>${whenText(min, n.time)}</b> (${kl(n.time)})` : `<b>${whenText(min, n.time)}</b>`;
      const source = n.setting ? "" : n.later > 0 ? ` · ${say("{n} min late", { n: n.later })}` : ` · ${say(n.realtime ? "live" : "scheduled")}`;
      const times = (this.o && this.o.walkTime_min) || 1, fv = (this.o && this.o.earlyWarning_min) || 5;
      this.urgent = !n.setting && min >= 0 && min <= fv;
      if (this.urgent) when += min - times > 0 ? ` · <b>${say("leave by {k}", { k: kl(new Date(n.time.getTime() - times * 60000)) })}</b>` : min >= times ? ` · <b>${say("leave now")}</b>` : "";
      const dar = this.itemList.filter((x) => x !== n && x.time > n.time).slice(0, 2).map((x) => kl(x.time) + (x.setting ? ` (${say("cancelled")})` : ""));
      t = this.k.dataset.design === "2" && !n.setting ? `<b>${say("Bus {l} leaves {k}", { l: esc(n.line || ""), k: min <= 0 ? say("now") : whenText(min, n.time) })}</b> ${say("to {a}", { a: esc(n.against || "") })}${when.replace(/^<b>[^<]*<\/b>/, "")}<span`
        : `<b>${say("Bus {l}", { l: esc(n.line || "") })}</b> ${say("to {a}", { a: esc(n.against || "") })} · ${when}<span class="ovs">${source}${dar.length ? ` · ${say("then {a}", { a: dar.join(", ") })}` : ""}</span>`;
    }
    const html = ICON.bus + `<span class="ovt">${t}</span>` + (this.o || this.k.isAdmin() ? '<span class="ovk">' + (this.o ? '<button type="button" data-act="busStop">Show the stop</button>' : "")
      + (this.k.isAdmin() ? `<button type="button" data-act="rit">${this.o ? "Change the bus route" : "Draw the bus route"}</button>` : "") + "</span>" : "");
    if (html !== this.html) { this.rad.innerHTML = html; this.html = html; }
    this.rad.classList.toggle("brattom", !!(n && this.urgent));
    this.sign(n);
  },
  fly() { const [x, z] = this.o.busStop; this.k._flyTo(x, z, 38); },

  buildSurroundings() {
    const k = this.k, d = data(k), g0 = streetLevel(k._data), grp = new THREE.Group(); grp.name = "surroundings";
    const mat = (c) => new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide });
    showStreets(k, "bus", d.roads && d.roads.length ? d.roads : [{ width: 5.5, p: this.o.route }]);

    const [hx, hz] = this.o.busStop, r = this.o.route, i = r.findIndex((q) => q[0] === hx && q[1] === hz), a = r[Math.max(0, i - 1)], c = r[Math.min(r.length - 1, i + 1)];
    const l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1, way = (this.way = keepsTo(k._hassLive || k._hass)), rx = -(c[1] - a[1]) / l * way, rz = (c[0] - a[0]) / l * way;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.6, 8), mat(0x9aa0a8));
    const sx = hx + rx * 4.6, sz = hz + rz * 4.6;
    post.position.set(sx, g0 + 1.3, sz); grp.add(post);
    const cv = document.createElement("canvas"); cv.width = 128; cv.height = 160;
    const x = cv.getContext("2d"); x.fillStyle = "#1d7a3e"; x.fillRect(0, 0, 128, 160); x.fillStyle = "#f6d23c"; x.fillRect(8, 8, 112, 144);
    x.fillStyle = "#1d7a3e"; x.font = "bold 110px system-ui,sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("H", 64, 84);
    const tx = character(cv);
    const sign = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.62, 0.5), [mat(0x1d7a3e), mat(0x1d7a3e), mat(0x1d7a3e), mat(0x1d7a3e), new THREE.MeshLambertMaterial({ map: tx }), new THREE.MeshLambertMaterial({ map: tx })]);
    sign.position.set(sx, g0 + 2.45, sz); sign.rotation.y = Math.atan2(rx, rz) + Math.PI / 2; grp.add(sign);
    this.info = tagSign(textSign(["", ""], { width: 512, height: 190, scale: 5.2 }), "bus");
    this.info.position.set(sx, g0 + 4.6, sz); this.info.name = "buss_skylt"; this.info.material.depthTest = false;
    grp.add(this.info);

    const track = (q, ih) => {
      const p = q.map((v) => new THREE.Vector2(v[0], v[1])), s = [0];
      for (let j = 1; j < p.length; j++) s.push(s[j - 1] + p[j].distanceTo(p[j - 1]));
      const bus = this.buildBus(); bus.visible = false; buses.add(bus);
      return { p, s, sHold: s[Math.max(0, ih)], bus };
    };
    const buses = new THREE.Group(); buses.name = "bussen"; grp.add(buses);
    this.forward = track(r, i); this.bus = this.forward.bus;
    this.against = null;
    if (this.idAgainst()) {
      this.against = track([...r].reverse(), r.length - 1 - i);
      const s2 = post.clone(); s2.position.set(hx - rx * 4.6, g0 + 1.3, hz - rz * 4.6); grp.add(s2);
      const h2 = sign.clone(); h2.position.set(hx - rx * 4.6, g0 + 2.45, hz - rz * 4.6); grp.add(h2);
    }
    k._scen.add(grp); this.grp = grp;
    const b = panLimit(k._data);
    k._panLimit = [Math.min(b[0], hx - 12), Math.min(b[1], hz - 12), Math.max(b[2], hx + 12), Math.max(b[3], hz + 12)];
  },

  buildBus() {
    const c = this.k._config;
    return busModel({ colour: colour(c.busColor || (this.o && this.o.colour)), text: String(c.busText ?? (this.o && this.o.text) ?? "").slice(0, 10), way: this.way || 1, shadow: !!this.k._level.shadows });
  },
  frontSign(n, bus = this.bus) {
    const t = n ? `${n.line || ""} ${n.against || ""}`.trim() : "", f = bus && bus.userData.front;
    if (!f || t === f.text) return;
    f.text = t;
    const x = f.cv.getContext("2d"); x.fillStyle = "#050505"; x.fillRect(0, 0, 256, 48);
    x.fillStyle = "#ffb43a"; x.font = "bold 34px system-ui,sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.direction = "ltr"; x.fillText(t, 128, 26, 244);
    f.tex.needsUpdate = true;
  },
  sign(n) {
    if (!this.info) return;
    const now = this.k._now();
    let r = [(this.o && this.o.nameLabel) || say("The stop"), say("no departure")], o = {};
    if (n) {
      const min = Math.round((n.time.getTime() - now) / 60000);
      r = [`${n.line || ""} ${n.against || ""}`.trim(), n.setting ? `${kl(n.time)} ${say("cancelled")}` : min <= 0 ? say("leaving now") : whenText(min, n.time)];
      if (n.setting) o = { crossOut: 1, frame: "#ff7d5c" };
    }
    const sig = r.join("|") + (o.crossOut || "");
    if (sig !== this.signSig) { this.signSig = sig; this.info.userData.draw(r, o); this.k._drawNow(); }
    this.frontSign(n);
  },
  modeKey(t, track = this.forward, itemList = this.itemList) {
    if (!track) return null;
    for (const n of itemList || []) { if (n.setting) continue; const s = this.modeFor(n, t, track); if (s != null) return s; }
    return null;
  },
  modeFor(n, t, track = this.forward) {
    const T = n.time.getTime(), d = (t - T) / 1000, star = wait(n);
    if (this.k._withoutMotion()) return d >= -60 && d <= star ? track.sHold : null;
    let s;
    if (d < 0) { const f = -d; s = track.sHold - (f < BRAKE ? V * f * f / (2 * BRAKE) : V * (f - BRAKE / 2)); }
    else if (d <= star) s = track.sHold;
    else { const f = d - star; s = track.sHold + (f < BRAKE ? V * f * f / (2 * BRAKE) : V * (f - BRAKE / 2)); }
    return s >= 0 && s <= track.s[track.s.length - 1] ? s : null;
  },
  /** The departure the bus stands at the stop for, as [seconds since it came, seconds it stays], or null while it drives. */
  held(t, itemList) { for (const n of itemList || []) { const d = (t - n.time.getTime()) / 1000; if (!n.setting && d >= 0 && d <= wait(n)) return [d, wait(n)]; } return null; },
  putAt(s, track = this.forward) {
    let j = 1; while (j < track.s.length - 1 && track.s[j] < s) j++;
    const a = track.p[j - 1], b = track.p[j], f = (s - track.s[j - 1]) / ((track.s[j] - track.s[j - 1]) || 1);
    const x = a.x + (b.x - a.x) * f, z = a.y + (b.y - a.y) * f, dx = b.x - a.x, dz = b.y - a.y, l = Math.hypot(dx, dz) || 1;
    const g0 = streetLevel(this.k._data), side = SIDE * (this.way || 1);
    track.bus.position.set(x - dz / l * side, g0 - 0.12, z + dx / l * side);
    track.bus.rotation.y = Math.atan2(-dz, dx);
    const night = this.k._night || 0;
    for (const l2 of track.bus.userData.lamps) l2.material.emissiveIntensity = 0.3 + 1.6 * night;
    for (const m of track.bus.userData.nm) m.emissiveIntensity = this.k._config.idle_busLight === false ? 0 : night;
  },
  tracks() { return [[this.forward, this.itemList], [this.against, this.listAgainst]].filter(([b]) => b); },

  awake() {
    if (!this.bus || !this.k._scen) return;
    snowOnStreets(this.k);
    const now = this.k._now();
    if (this.against) this.frontSign((this.listAgainst || []).find((x) => x.time.getTime() + wait(x) * 1000 > now), this.against.bus);
    if (this.tracks().some(([b, l]) => b.bus.visible || this.modeKey(now, b, l) != null)) this.k._drawNow();
  },
  instant() {
    if (this.k?._scen && snowOnStreets(this.k)) this.k._drawNow();   // snow has come or gone: the street does not wait for the next departure
    if (!this.bus) return;
    const now = this.k._now();
    for (const [track, itemList] of this.tracks()) {
      const s = this.modeKey(now, track, itemList);
      track.bus.visible = s != null;
      if (s == null) continue;
      this.putAt(s, track); rollTo(track.bus, s);
      const still = this.k._withoutMotion(), at = s === track.sHold ? this.held(now, itemList) : null; openDoors(track.bus, still ? +(s === track.sHold) : at ? doorsAt(...at) : 0);
      if (still) continue; const rest = at ? restsFor(...at) : 0;
      if (!rest) nextCell(this.k); else if (!track.wake) track.wake = setTimeout(() => { track.wake = 0; if (this.k?._scen && track.bus.parent) this.k._drawNow(); }, rest * 1000);   // the doors close in time, and not when the next round comes
    }
  },
  stop() {
    clearInterval(this.t); if (this.of) this.of();
    const k = this.k; if (!k) return;
    if (this.drawLib) this.drawLib.finish(this); this.teardown(); this.sig = undefined;
    k._ovTakeAway("bus");
    k._drawNow();
  },
};
