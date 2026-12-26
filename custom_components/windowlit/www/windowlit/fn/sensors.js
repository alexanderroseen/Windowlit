



import { button, esc, number, notify, textSign, release, THREE, ovStatus, ovIndoor, character, sprite, cloth, strypt, decal } from "../overview.js";
import { doorPlaced, doorRead, doorSave, doorsOftenOpen, whereAsked, DOOR_CHOICE } from "./door-type.js";
import { helpers, notHouse } from "./house-openings.js";
import { houseId } from "./house-frame.js";
import { drawnDoor, leadsOut } from "./outer-doors.js";
import { saverError } from "./commands.js";
import { readHeat, saveHeat, heatFor, heatInfo, normal } from "./heat.js";
import { t as tr, byName } from "./lang.js";
import { isOutdoors } from "./room-use.js";
import { answerFor, sensorRoom, waterRooms } from "./water-points.js";

const OPENING_DC = new Set(["door", "window", "opening", "garage_door"]);
const ICON = '<svg class="ovi" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7m1 10h-2v-2H9V8h2V6h2v2h2v2h-2z"/></svg>';
const NEED1 = { leak: "{n} leak sensor", opening: "{n} door/window sensor", thermo: "{n} thermometer" };
const NEED = { leak: "{n} leak sensors", opening: "{n} door/window sensors", thermo: "{n} thermometers" };
const PLACE = { "Roof window": "Roof window in {a}", Window: "Window in {a}", "Garage door": "Garage door in {a}", Door: "Door in {a}" };


function cursor(letter, colour) {
  const c = cloth();
  const x = c.getContext("2d");
  x.beginPath(); x.arc(64, 64, 52, 0, Math.PI * 2); x.fillStyle = "rgba(23,21,18,.92)"; x.fill();
  x.lineWidth = 9; x.setLineDash([16, 9]); x.strokeStyle = colour; x.stroke(); x.setLineDash([]);
  x.fillStyle = "#ffffff"; x.font = "bold 66px system-ui,sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(letter, 64, 68);
  const tex = character(c);
  const sp = sprite(tex);
  sp.renderOrder = 25; sp.scale.set(0.95, 0.95, 1);
  return sp;
}
const GROUND = { leak: ["L", "#c4cfdc"], opening: ["F", "#ff7d5c"], thermo: ["T", "#efe4d0"] };

export default {
  async start(ctx) {
    if (!ctx.admin) return;
    this.k = ctx.card; this.rad = this.k._ovRow("sensors");
    this.indoor = ovIndoor();
    this.statusEl = ovStatus();
    this.rad.append(this.indoor, this.statusEl);
    this.show3d = false; this.open = false; this.showNot = false; this.showNotLeak = false; this.v = normal(null);
    this.rad.addEventListener("click", (e) => this.click(e));
    this.rad.addEventListener("toggle", (e) => { if (e.target.tagName !== "DETAILS") return; if (e.target.dataset.d === "cctv") this.cctvOpen = e.target.open; else if (e.target.dataset.d === "touch") this.touchOpen = e.target.open; else this.open = e.target.open; }, true);
    this.cctvOn = false; this.cctvOpen = true; this.cctvNr = 0; this.touchOn = false; this.touchOpen = true;
    try { this.v = await readHeat(this.k); } catch (e) { this.error = "Could not read the labels in HA – all openings are shown."; }
    try { if (!this.k._entConn) this.k._entConn = (await this.k._readOut("sg_enheter_koppling")) || {}; } catch (e) { this.k._error("sensor connections", e); }
    await doorRead(this.k);
    if (this.error) this.notify("");
    this.update(this.k._hassLive || this.k._hass, true);
    const h = this.k && (this.k._hassLive || this.k._hass);
    if (h && h.states) doorsOftenOpen(this.k, h, Date.now(), houseId()).then((s) => { if (s.size && this.k && !this.stopped) { this.often = s; this.update(this.k._hass, true); } });
  },
  update(h, force) {
    if (!this.k) return;
    h = this.k._hassLive || h;
    if (this.stopped || !this.k || !h || !h.states || !this.k._scen) return;
    if (strypt(this, h, force, 5000)) return;
    this.poster = this.verification(h);
    this.draw();
    const sig = this.poster.map((x) => x.keyName).join("|");
    if (this.show3d && sig !== this.groundSig) this.cursors();
    this.groundSig = sig;
  },
  verification(h) {
    const k = this.k, d = k._data, S = h.states, R = h.entities || {}, D = h.devices || {}, out = [], T = (s, v) => tr(k._hass, s, v);
    const active = (id) => { const r = R[id]; return !(r && (r.hidden || r.hidden_by || r.disabled_by)); };
    const roomOf = (id) => (k._room || []).find((r) => r.id === id);
    const roomN = (id) => { const r = roomOf(id); return r ? r.nameLabel.replace(/\s*\(.*\)\s*/, "").trim() : ""; };

    const leakRoom = new Set(), sensed = new Set(), not = new Set(this.v.notIsOpened);
    for (const [id, s] of Object.entries(S)) if (id.startsWith("binary_sensor.") && s.attributes.device_class === "moisture" && active(id)) { const r = k._entRoom(id), at = sensorRoom(k, id); if (r) leakRoom.add(r); if (at) sensed.add(at); }
    this.notLeak = [];
    const leak = (p, no) => (no ? this.notLeak : out).push({ type: "leak", ...p }), field = heatInfo(k).water || [], told = new Set(field.map((p) => p.room));
    for (const p of heatInfo(k).water || []) {
      if (p.room && leakRoom.has(p.room)) continue;
      leak({ keyName: "lack:" + p.id, text: p.nameLabel, cat: [p.room ? roomN(p.room) : T("outdoors"), T("no leak sensor")].filter(Boolean).join(" · "), obj: p.object, room: p.room }, not.has("lack:" + p.id));
    }
    const wet = waterRooms(k);
    this.noWater = !field.length && !wet.length;
    for (const r of wet) {   // one row for a room: a sensor on its floor is enough to begin with, by the thing that needs it most
      if (told.has(r.room.id) || sensed.has(r.room.id)) continue;
      const [first, ...others] = r.things, a = answerFor(r, not), also = [...new Set(others.map((t) => T(t.nameLabel)))].filter((n) => n !== T(first.nameLabel));
      leak({ keyName: a.keyName, text: T(first.nameLabel), cat: [roomN(r.room.id), T("no leak sensor"), also.length ? T("also here: {a}", { a: also.join(", ") }) : "", r.wet ? T("less urgent, a wet room often has a floor drain") : ""].filter(Boolean).join(" · "), obj: first.id, room: r.room.id }, a.not);
    }

    const hasKey = new Set();
    for (const o of d.openings || []) for (const n of o.object) hasKey.add(n);
    for (const [n, ent] of Object.entries(d.clickable || {})) if (/^(binary_sensor|cover|lock)\./.test(ent)) hasKey.add(n);
    for (const [ent, n] of Object.entries(k._entConn || {})) { const s = S[ent]; if (s && OPENING_DC.has(s.attributes.device_class)) hasKey.add(n); }

    const asked = Object.keys(S).filter((id) => id.startsWith("binary_sensor.") && ["door", "opening"].includes(S[id].attributes.device_class) && active(id) && (!doorPlaced(k, id) || (this.often && this.often.has(id))));
    for (const id of asked.length ? whereAsked(k, asked, new Set([...notHouse(h), ...helpers(h)])) : []) { const s = S[id];
      out.push({ type: "door", keyName: "dorr:" + id, ent: id, often: doorPlaced(k, id), text: s.attributes.friendly_name || id, reply: (k._doorType || {})[id] || "" }); }
    for (const n of Object.keys(d.entityList.garageDoor || {}).map((e) => d.entityList.garageDoor[e])) if (n) hasKey.add(n);
    for (const m of (k._entMesh || new Map()).values()) { const u = m.userData; if (u.cat === "opening" && u.p && u.p.modeKey === "opening" && u.p.turnedOn) hasKey.add(u.p.turnedOn); }
    this.hasKey = hasKey;
    const windowPaneRoom = {};
    for (const r of d.room || []) for (const f of r.windowPane || []) windowPaneRoom[f] = r.id;
    this.notList = [];
    for (const n of [...k._objBox().keys()].filter((x) => leadsOut(d, x)).sort()) {
      if (hasKey.has(n)) continue;
      const own = drawnDoor(d, n), room = windowPaneRoom[n] || (own ? own.room : k._itemsMiddle(n) && k._roomAt(k._itemsMiddle(n).x, k._itemsMiddle(n).z, k._itemsMiddle(n).y) || {}).id;
      const sort = /^fonster_sned/.test(n) ? "Roof window" : /^fonster_/.test(n) ? "Window" : /^garageport/.test(n) ? "Garage door" : "Door";
      const p = { type: "opening", keyName: n, obj: n, room, text: room ? T(PLACE[sort], { a: roomN(room) }) : T(sort), cat: T("no sensor") };
      if (not.has(n)) this.notList.push(p); else out.push(p);
    }
    const openingSort = (a, b) => a.type === "opening" && b.type === "opening" ? byName(a.text, b.text) || a.obj.localeCompare(b.obj) : 0;
    out.sort(openingSort); this.notList.sort(openingSort);

    const num = {}; for (const p of [...out, ...this.notList].filter((x) => x.type === "opening")) num[p.text] = (num[p.text] || 0) + 1;
    const nr = {}; for (const p of [...out, ...this.notList].filter((x) => x.type === "opening")) if (num[p.text] > 1) { nr[p.text] = (nr[p.text] || 0) + 1; p.text += " " + nr[p.text]; }

    const outside = new Set((d.room || []).filter((r) => isOutdoors(d, r)).map((r) => r.id)), decided = (heatInfo(k).suggestion || {}).room;   // nobody misses a thermometer on a balcony
    for (const g of d.roomGroups || []) if (!g.temp && !(g.room.length && g.room.every((r) => outside.has(r)))) out.push({ type: "thermo", keyName: "termo:" + g.id, text: g.nameLabel, cat: T("no thermometer") + (decided && g.room.includes(decided) ? " · " + T("this is the sensor's decided location – place a thermometer there for a week first") : ""), room: g.room[0] });
    for (const r of d.room || []) if (!k._roomGroup[r.id] && !outside.has(r.id) && heatFor(k, this.v, r.id) !== "none") out.push({ type: "thermo", keyName: "termo:" + r.id, text: roomN(r.id), cat: T("no thermometer"), room: r.id });

    const sett = new Set();
    for (const [id, s] of Object.entries(S)) {
      const dc = s.attributes.device_class, reg = R[id];
      if (!["temperature", "humidity", "moisture"].includes(dc) || !reg || reg.entity_category || !active(id) || k._entRegion(id)) continue;
      if (reg.platform === "mobile_app" || !reg.device_id || sett.has(reg.device_id)) continue;
      sett.add(reg.device_id);
      const dev = D[reg.device_id] || {}, n = dev.name_by_user || dev.name || s.attributes.friendly_name || id;
      const plantItem = Object.keys(S).some((e) => e.startsWith("sensor.") && (R[e] || {}).device_id === reg.device_id && /soil|jord/i.test(e + (S[e].attributes.device_class || "")));
      out.push({ type: "region", keyName: "omr:" + reg.device_id, ent: id, text: n, cat: T(plantItem ? "plant sensor (soil moisture) – not a room thermometer; give it an area in HA" : "has no area in HA – cannot be placed in the house") });
    }
    return out;
  },
  draw() {
    const TX = (s, v) => esc(tr(this.k._hass, s, v)), p = this.poster, per = (t) => p.filter((x) => x.type === t), L = per("leak"), Q = per("door"), q = Q.filter((x) => !x.reply).length, O = per("opening"), T = per("thermo"), U = per("region");
    const handle = [["leak", L.length], ["opening", O.length], ["thermo", T.length]].filter(([, n]) => n).map(([t, n]) => tr(this.k._hass, (n === 1 ? NEED1 : NEED)[t], { n }));

    const S = (this.k._hass && this.k._hass.states) || {}, noneOfSensor = !Object.values(S).some((s) => ["door", "window", "opening", "garage_door", "moisture", "temperature", "motion", "occupancy", "presence", "moving", "smoke"].includes(s.attributes.device_class));
    const sam = noneOfSensor ? `<b>${TX("No sensors connected yet")}</b>${handle.length ? ` <span class="ovs">· ${TX("the house needs {a}", { a: handle.join(" · ") })}</span>` : ""}` : `<b>${handle.length ? TX("Missing: {a}", { a: handle.join(" · ") }) : TX("No sensors are missing")}</b>`;
    const entry = (x) => `<li><button type="button" class="ovpost" data-act="entry" data-n="${esc(x.keyName)}">${esc(x.text)}<span class="kat">${esc(x.cat)}</span></button>` +
      (x.type === "opening" ? `<button type="button" data-act="not" data-n="${esc(x.keyName)}" aria-label="${TX("Never opens: {a}", { a: x.text })}">Never opens</button>` : x.type === "leak" ? `<button type="button" data-act="not" data-n="${esc(x.keyName)}" aria-label="${TX("No leak sensor needed: {a}", { a: `${x.text}, ${x.cat.split(" · ")[0]}` })}">${TX("Not needed")}</button>` : "") + "</li>";
    const door = (x) => `<li><span class="ovpost">${esc(x.text)}<span class="kat">${TX(x.reply ? "press the choice again to undo" : x.often ? "often open for long periods – is it an indoor door?" : "interior doors never warn")}</span></span><span role="group" aria-label="${TX("Where is {a} mounted?", { a: x.text })}">` +
      Object.entries(DOOR_CHOICE).map(([v, t]) => `<button type="button" data-act="door" data-n="${esc(x.ent)}" data-v="${v}" aria-pressed="${x.reply === v}">${TX(t)}</button>`).join("") + "</span></li>";
    const group = (heading, l, tips) => (l.length ? `<li class="ovs"><b>${TX(heading)} (${l.length})</b>${tips ? " – " + tips : ""}</li>${l.map(entry).join("")}` : "");
    let html = ICON + `<span class="ovt">${TX("Sensor planning")} ${sam}${q ? ` <b>· ${TX(q === 1 ? "{n} door sensor without a location" : "{n} door sensors without a location", { n: q })}</b>` : ""}</span>` +
      `<span class="ovk">${p.length ? `<button type="button" data-act="3d" aria-pressed="${this.show3d}">Show in 3D</button>` : ""}<button type="button" data-act="cctv" aria-pressed="${this.cctvOn}">Camera coverage</button><button type="button" data-act="touch" aria-pressed="${this.touchOn}">Motion coverage</button></span>` +
      (this.cctvOn ? this.cctvHtml() : "") + (this.touchOn ? this.touchHtml() : "") +
      `<details class="ovlista"${this.open ? " open" : ""}><summary>Shopping list</summary><ul>` +
      (Q.length ? `<li class="ovs"><b>${TX("Where is the door sensor? ({n})", { n: Q.length })}</b> – ${TX("the answer applies to all screens")}</li>${Q.map(door).join("")}` : "") +
      group("1. Leak", L, TX("water points without a leak sensor; most important")) +
      (this.noWater ? `<li class="ovs"><b>${TX("1. Leak")}</b> – ${TX("no advice, because nothing with water stands in any room. Add the dishwasher, the washing machine or the sink with Add object, and the advice comes here.")}</li>` : "") +
      group("2. Openings without a sensor", O, TX("mark the ones never opened and they disappear")) +
      group("3. Thermometers", T, "") +
      group("Sensors without an area in HA", U, TX("thermometers and humidity sensors cannot be placed until they get an area in HA")) + `</ul>`;
    if (this.notLeak.length) html += `<button type="button" data-act="visaEjL" aria-expanded="${this.showNotLeak}">${TX(this.showNotLeak ? "Hide where no leak sensor is needed ({n})" : "Show where no leak sensor is needed ({n})", { n: this.notLeak.length })}</button>` +
      (this.showNotLeak ? `<ul>${this.notLeak.map((x) => `<li><button type="button" class="ovpost" data-act="entry" data-n="${esc(x.keyName)}">${esc(x.text)}<span class="kat">${esc(x.cat.split(" · ")[0])} · ${TX("not needed")}</span></button><button type="button" data-act="ejAv" data-n="${esc(x.keyName)}" aria-label="${TX("Undo not needed: {a}", { a: `${x.text}, ${x.cat.split(" · ")[0]}` })}">${TX("Undo")}</button></li>`).join("")}</ul>` : "");
    if (this.notList.length) html += `<button type="button" data-act="visaEj" aria-expanded="${this.showNot}">${TX(this.showNot ? "Hide openings that are never opened ({n})" : "Show openings that are never opened ({n})", { n: this.notList.length })}</button>` +
      (this.showNot ? `<ul>${this.notList.map((x) => `<li><button type="button" class="ovpost" data-act="entry" data-n="${esc(x.keyName)}">${esc(x.text)}<span class="kat">never opens – no sensor needed</span></button><button type="button" data-act="ejAv" data-n="${esc(x.keyName)}" aria-label="${TX("Undo never opens: {a}", { a: x.text })}">Undo</button></li>`).join("")}</ul>` : "");
    html += `<p class="ovs">Tap a row to fly there. The markers in 3D: L = leak, F = window/door, T = thermometer.</p></details>`;
    if (html === this.html) return;
    const current = this.k.shadowRoot.activeElement, focus = current && this.indoor.contains(current) ? (current.dataset.act || current.tagName) + "|" + (current.dataset.n || "") : null;
    this.indoor.innerHTML = html; this.html = html;
    if (focus) { const el = [...this.indoor.querySelectorAll("button,summary")].find((x) => (x.dataset.act || x.tagName) + "|" + (x.dataset.n || "") === focus) || this.indoor.querySelector("summary"); if (el) el.focus(); }
  },
  point(x) {
    const k = this.k;
    if (x.obj) { const c = k._itemsMiddle(x.obj); if (c) return c.clone(); }
    if (x.room) return k._roomMiddle(x.room);
    if (x.ent) return k._entPoint(x.ent);
    return null;
  },
  notify,
  async click(e) {
    const b = button(e, this.rad); if (!b) return;
    const a = b.dataset.act, n = b.dataset.n;
    if (a === "cctv") {
      this.cctvOn = !this.cctvOn; clearInterval(this.cctvTm);
      if (this.cctvOn) { this.cctvTally(); this.cctvTm = setInterval(() => this.cctvCheck(), 3000); } else { this.cctvNr++; this.cctvRes = null; this.cctvPr = null; this.cctvTakeAway(); } this.html = null; this.draw(); if (!this.cctvOn) this.notify("Camera coverage is off."); return; }
    if (a === "touch") {
      this.touchOn = !this.touchOn; clearInterval(this.touchTm);
      if (this.touchOn) { this.touchCheck(true); this.touchTm = setInterval(() => this.touchCheck(), 3000); } else { this.touchRes = null; this.touchSig = null; this.touchTakeAway(); }
      this.html = null; this.draw(); this.notify(this.touchOn ? "Motion coverage is shown." : "Motion coverage is gone."); return;
    }
    if (a === "rorPost") { const x = this.touchEntries && this.touchEntries[n]; if (x) this.k._flyTo(x[0], x[1], 10); return; }
    if (a === "kamPost") { const x = this.cctvEntries && this.cctvEntries[n]; if (x) this.k._flyTo(x[0], x[1], 12); return; }
    if (a === "entry") { const x = [...this.poster, ...this.notList, ...this.notLeak].find((q) => q.keyName === n), p = x && this.point(x); if (p) this.k._flyTo(p.x, p.z, 10, p.y); else if (x && x.ent) this.k._moreInfo(x.ent); }
    else if (a === "3d") { this.show3d = !this.show3d; if (this.show3d) this.cursors(); else this.takeAway(); this.html = null; this.draw(); this.notify(this.show3d ? "The markers are shown in 3D." : "The markers are gone."); }
    else if (a === "door") {
      const x = this.poster.find((y) => y.ent === n), v = x && x.reply === b.dataset.v ? null : b.dataset.v;
      try { await doorSave(this.k, n, v); this.notify(v ? tr(this.k._hass, "Saved: {a} (for all screens).", { a: tr(this.k._hass, DOOR_CHOICE[v]).toLowerCase() }) : tr(this.k._hass, "Undone – the model decides again.")); } catch (err) { this.notify(saverError(err)); }
      this.html = null; this.update(this.k._hassLive || this.k._hass, true);
    }
    else if (a === "visaEj") { this.showNot = !this.showNot; this.html = null; this.draw(); }
    else if (a === "visaEjL") { this.showNotLeak = !this.showNotLeak; this.html = null; this.draw(); }
    else if (a === "not" || a === "ejAv") {
      const leak = /^lack:/.test(n);
      try { this.v = await saveHeat(this.k, (v) => { const s = new Set(v.notIsOpened); a === "not" ? s.add(n) : s.delete(n); v.notIsOpened = [...s]; }); this.notify(leak ? (a === "not" ? "Marked: no leak sensor needed (for all screens)." : "The advice is back in the list.") : a === "not" ? "Marked: never opened (for all screens)." : "The opening is back in the list."); }
      catch (err) { this.notify(saverError(err)); }
      this.html = null; this.update(this.k._hassLive || this.k._hass, true);
    }
  },
  cursors() {
    const k = this.k; if (!k._scen) return;
    this.takeAway();
    this.grp = new THREE.Group(); this.grp.name = "sensorplanering";
    const usr = new Map();
    for (const x of this.poster) {
      if (!GROUND[x.type]) continue;
      const v = this.point(x); if (!v) continue;
      const keyName = v.x.toFixed(1) + "," + v.z.toFixed(1), i = usr.get(keyName) || 0; usr.set(keyName, i + 1);
      const sp = cursor(...GROUND[x.type]); sp.position.set(v.x, Math.max(v.y, 1.0) + 0.6 + i * 1.0, v.z); sp.name = "saknas_" + x.keyName;
      this.grp.add(sp);
    }
    k._scen.add(this.grp); k._drawNow();
  },
  takeAway() { if (this.grp) { release(this.grp); this.grp = null; this.k._drawNow(); } },

  async cctvTally() {
    const k = this.k, nr = ++this.cctvNr;
    this.cctvPr = 0; this.cctvError = null; this.cctvRes = null; this.html = null; this.draw();
    try {
      this.cctvMod = this.cctvMod || await import("./camera-coverage.js");
      let t = performance.now();
      const res = await this.cctvMod.calculate(k, this.hasKey || new Set(), async (pr) => {
        if (performance.now() - t > 12) {
          const p = Math.round(pr * 100); if (p - this.cctvPr >= 10) { this.cctvPr = p; this.html = null; this.draw(); }
          await new Promise((r) => setTimeout(r, 0)); t = performance.now();
        }
        return this.cctvOn && nr === this.cctvNr && !this.stopped;
      });
      if (!res || nr !== this.cctvNr || !this.cctvOn) return;
      this.cctvRes = res; this.cctvSig = this.cctvMod.cameraSig(k); this.cctvPr = null;
      this.html = null; this.draw(); this.cctvDraw();
      this.notify("Camera coverage is ready.");
    } catch (e) {
      console.error("sg-hus-3d: camera coverage", e);
      if (nr === this.cctvNr) { this.cctvPr = null; this.cctvError = "The camera coverage could not be calculated."; this.html = null; this.draw(); }
    }
  },

  cctvCheck() { if (this.cctvOn && this.cctvMod && this.cctvRes && this.cctvMod.cameraSig(this.k) !== this.cctvSig) this.cctvTally(); },
  cctvHtml() {
    const T = (s, v) => tr(this.k._hass, s, v), r = this.cctvRes, poster = this.cctvEntries = {};
    let h = `<details class="ovlista" data-d="cctv"${this.cctvOpen ? " open" : ""}><summary>Camera coverage – what no camera sees</summary>`;
    if (this.cctvError) return h + `<p class="ovs">${esc(this.cctvError)}</p></details>`;
    if (!r) return h + `<p class="ovs">${esc(T("Calculating camera coverage … {n} %", { n: this.cctvPr || 0 }))}</p></details>`;
    const pct = (x) => Math.round(x * 100) + " %", st = (m) => (m.num ? T(m.num === 1 ? "seen by {n} camera ({a})" : "seen by {n} cameras ({a})", { n: m.num, a: m.cameras.join(", ") }) : T("seen by 0 cameras"));
    const rad = (keyName, fly, text, cat) => { poster[keyName] = fly; return `<li><button type="button" class="ovpost" data-act="kamPost" data-n="${esc(keyName)}">${esc(text)}<span class="kat">${esc(cat)}</span></button></li>`; };
    const group = (heading, rows, tips) => (rows.length ? `<li class="ovs"><b>${esc(heading)}</b>${tips ? " – " + esc(tips) : ""}</li>` + rows.join("") : "");
    const per = (t) => r.goal.filter((m) => m.type === t), doors = per("door").sort((a, b) => a.num - b.num || byName(a.text, b.text));
    const windowPaneWithout = per("windowPaneWithout").filter((m) => !m.num), windowPaneWith = per("windowPane").filter((m) => !m.num).length, door0 = doors.filter((m) => !m.num).length;
    h += r.guess.length ? `<p class="ovs"><b>${esc(T("The places are guesses"))}</b> ${esc(T("for {a}. Move and aim them under Cameras, and the coverage is recalculated.", { a: r.guess.join(", ") }))}</p>`
      : `<p class="ovs">Calculated from the cameras' saved positions.</p>`;
    h += `<p class="ovs">PTZ is counted with today's direction. Trees, bushes and furniture do not block, and darkness is not counted.</p>`;
    h += `<p>${r.outdoor ? `<b>${esc(T("The plot: {a} is visible to at least one camera, {b} to two.", { a: pct(r.en / r.outdoor), b: pct(r.two / r.outdoor) }))}</b> ` : ""}${esc(T(!door0 ? "All exterior doors and gates are visible." : door0 === 1 ? "{n} of {m} front doors and gates is not visible." : "{n} of {m} front doors and gates are not visible.", { n: door0, m: doors.length }))}</p><ul>`;
    h += group(T("1. Exterior doors and gates ({n} of {m} not visible)", { n: door0, m: doors.length }), doors.map((m) => rad("m:" + m.keyName, m.fly, m.text, st(m))), "");
    h += group(T("2. Windows without a sensor and without a camera ({n})", { n: windowPaneWithout.length }), windowPaneWithout.map((m) => rad("m:" + m.keyName, m.fly, m.text, T("no sensor") + " · " + T("seen by 0 cameras"))), windowPaneWith ? T(windowPaneWith === 1 ? "also outside camera coverage: {n} window with a sensor" : "also outside camera coverage: {n} windows with a sensor", { n: windowPaneWith }) : "");
    h += group(T("3. The way from the street"), per("road").map((m) => rad("m:" + m.keyName, m.fly, m.text, T("{p} visible", { p: pct(m.share) }) + (m.cameras.length ? ` (${m.cameras.join(", ")})` : ""))), "");
    h += group(T("4. Car, garage, shed, hot tub and mower station"), per("items").map((m) => rad("m:" + m.keyName, m.fly, m.text, st(m))), "");
    h += group(T("Suggested new cameras"), r.suggestion.map((f, i) => {
      const fon = f.tacker.filter((m) => /^fonster/.test(m.type)).length, nameLabel = f.tacker.filter((m) => !/^fonster/.test(m.type)).map((m) => m.text);
      if (fon) nameLabel.splice(Math.min(nameLabel.length, f.tacker.filter((m) => m.type === "door").length), 0, T(fon === 1 ? "{n} window" : "{n} windows", { n: fon }));
      const five = nameLabel.slice(0, 5).join(", "), show = nameLabel.length > 5 ? T("{a} and {n} more", { a: five, n: nameLabel.length - 5 }) : five;
      const cover = [show, f.cells ? T("{n} m² of the plot", { n: f.cells }) : ""].filter(Boolean).join(" + ");
      return rad("f:" + i, f.modeKey, T("Suggestion {n}: {f} the facade at {a}", { n: i + 1, f: T(f.facade), a: f.room }), T("{n} m up, aimed at {b} – covers {a} that no camera sees today", { n: number(f.height), b: T(f.against), a: cover || T("a small area") }));
    }), T("PTZ 90°, 14 m; suggestion 2 assumes suggestion 1 already exists"));
    return h + `</ul><p class="ovs">In 3D: red with a cross = no camera, yellow = one, green with a dot = two or more. The number on doors, windows and items = number of cameras. Tap a row to fly there.</p></details>`;
  },
  cctvDraw() {
    const k = this.k, r = this.cctvRes; if (!k._scen || !r) return;
    this.cctvTakeAway();
    const g = this.cctvGrp = new THREE.Group(); g.name = "kameratackning";
    if (r.grid) {
      const G = r.grid, P = 16, c = document.createElement("canvas"); c.width = G.nx * P; c.height = G.nz * P;
      const x = c.getContext("2d");
      for (let j = 0; j < G.nz; j++) for (let i = 0; i < G.nx; i++) {
        const a = G.num[j * G.nx + i]; if (a < 0) continue;
        const px = i * P, py = j * P;
        x.fillStyle = a === 0 ? "rgba(230,60,60,0.4)" : a === 1 ? "rgba(255,180,30,0.45)" : "rgba(50,200,110,0.45)"; x.fillRect(px + 1, py + 1, P - 2, P - 2);
        if (a === 0) { x.strokeStyle = "rgba(255,255,255,0.6)"; x.lineWidth = 1.5; x.beginPath(); x.moveTo(px + 4, py + 4); x.lineTo(px + P - 4, py + P - 4); x.moveTo(px + P - 4, py + 4); x.lineTo(px + 4, py + P - 4); x.stroke(); }
        else if (a >= 2) { x.fillStyle = "rgba(255,255,255,0.85)"; x.beginPath(); x.arc(px + P / 2, py + P / 2, 2.5, 0, Math.PI * 2); x.fill(); }
      }
      const tex = character(c); tex.magFilter = THREE.NearestFilter;
      const geo = new THREE.PlaneGeometry(G.nx * G.step, G.nz * G.step); geo.rotateX(-Math.PI / 2);
      const m = decal(geo, tex);
      m.position.set(G.x0 + G.nx * G.step / 2, G.level + 0.04, G.z0 + G.nz * G.step / 2); m.renderOrder = 6; g.add(m);
    }
    const colour = (a) => (a === 0 ? "#ff5a5a" : a === 1 ? "#ffb020" : "#3ddc84");
    for (const m of r.goal) {
      if (m.type === "road" || (m.type === "windowPane" && m.num)) continue;
      const sp = cursor(String(m.num), colour(m.num)), p = m.pkt[0];
      sp.scale.setScalar(m.type === "door" || m.type === "items" ? 0.8 : 0.6); sp.position.set(m.fly[0], m.type === "items" ? p.y + 0.9 : 2.5, m.fly[1]); sp.name = "kamtack_" + m.keyName; g.add(sp);
    }
    r.suggestion.forEach((f, i) => {
      const sp = textSign([tr(k._hass, "+ Suggestion {n}", { n: i + 1 })], { width: 360, height: 96, scale: 1.8, frame: "#efe4d0" }); sp.position.set(f.modeKey[0], f.height + 0.7, f.modeKey[1]); sp.name = "kamforslag_" + i; g.add(sp);
      const dx = f.goal[0] - f.modeKey[0], dz = f.goal[1] - f.modeKey[1], L = Math.hypot(dx, dz) || 1, level = (r.grid && r.grid.level) || 0;
      const lin = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(f.modeKey[0], f.height, f.modeKey[1]), new THREE.Vector3(f.modeKey[0] + dx / L * 5, level + 0.1, f.modeKey[1] + dz / L * 5)]), new THREE.LineBasicMaterial({ color: 0xefe4d0, toneMapped: false }));
      g.add(lin);
    });
    k._scen.add(g); k._drawNow();
  },

  async touchCheck(force) {
    if (!this.touchOn || this.stopped) return;
    try {
      this.touchMod = this.touchMod || await import("./motion-coverage.js");
      const h = this.k._hassLive || this.k._hass; if (!h || !this.touchOn || this.stopped) return;
      const sig = this.touchMod.signatur(this.touchMod.touchSensors(this.k, h));
      if (!force && sig === this.touchSig) return;
      this.touchSig = sig; this.touchRes = this.touchMod.calculate(this.k, h); this.touchError = null;
      this.touchTakeAway(); this.touchGrp = this.touchMod.drawFloor(this.touchRes); this.k._scen.add(this.touchGrp); this.k._drawNow();
    } catch (e) { console.error("sg-hus-3d: the motion coverage", e); this.touchError = "The motion coverage could not be calculated."; }
    this.html = null; this.draw();
  },
  touchHtml() {
    const T = (s, v) => tr(this.k._hass, s, v), r = this.touchRes, poster = this.touchEntries = {};
    let h = `<details class="ovlista" data-d="touch"${this.touchOpen ? " open" : ""}><summary>Motion coverage – where no motion sensor sees indoors</summary>`;
    if (this.touchError) return h + `<p class="ovs">${esc(this.touchError)}</p></details>`;
    if (!r) return h + `<p class="ovs">Calculating …</p></details>`;
    const pct = (x) => Math.round(x * 100) + " %", rad = (keyName, fly, text, cat) => { poster[keyName] = fly; return `<li><button type="button" class="ovpost" data-act="rorPost" data-n="${esc(keyName)}">${esc(text)}<span class="kat">${esc(cat)}</span></button></li>`; };
    const middle = (x) => [(x.box[0] + x.box[2]) / 2, (x.box[1] + x.box[3]) / 2], plan = r.sensors.some((s) => s.planned);
    const without = r.room.filter((x) => x.share === 0).sort((a, b) => b.surface - a.surface), part = r.room.filter((x) => x.share > 0 && x.share < 0.95).sort((a, b) => a.share - b.share), whole = r.room.filter((x) => x.share >= 0.95);
    const real = r.sensors.filter((s) => !s.planned);
    h += `<p><b>${esc(T(plan ? "The house: {a} of the floor area is seen by a motion sensor, {b} with the planned ones." : "The house: {a} of the floor area is seen by a motion sensor.", { a: pct(r.share), b: plan ? pct(r.sharePlan) : "" }))}</b> ${esc(T("Rooms without coverage: {n} of {m}.", { n: without.length, m: r.room.length }))}</p>`;
    h += `<p class="ovs">${esc(T("Range as a circle (motion 7 m, presence 5 m) within the room and rooms in the same room group – direction, furniture and walls between rooms are not counted."))} ${real.filter((s) => s.approx).length ? esc(T("Sensors without a place in the house: counted from the middle of the room (drag them to the right place under Show: → Motion → Move the symbols).")) : ""} ${esc(T("Camera motion is not counted here (see Camera coverage)."))}</p><ul>`;
    const gr = (heading, l) => (l.length ? `<li class="ovs"><b>${esc(heading)}</b></li>` + l.join("") : "");
    const plantext = (x) => (x.plannedOnes.length ? " · " + T("with planned: {p}", { p: pct(x.sharePlan) }) : "");
    h += gr(T("1. Rooms without a motion sensor ({n})", { n: without.length }), without.map((x) => rad("r:" + x.id, middle(x), x.nameLabel, `${Math.round(x.surface)} m² · ${T("no sensor sees")}${plantext(x)}`)));
    h += gr(T("2. Partly covered ({n})", { n: part.length }), part.map((x) => rad("r:" + x.id, middle(x), x.nameLabel, `${T("{p} covered", { p: pct(x.share) })} · ${[...x.custom, ...x.neighbours].join(", ")}${plantext(x)}`)));
    h += gr(T("3. Covered ({n})", { n: whole.length }), whole.map((x) => rad("r:" + x.id, middle(x), x.nameLabel, [...x.custom, ...x.neighbours].join(", "))));
    h += gr(T("Sensors"), r.sensors.map((s) => rad("s:" + s.id, s.p ? [s.p.x, s.p.z] : [0, 0], s.nameLabel, `${T(s.type)}, ${s.range} m${s.room ? "" : " · " + T(s.planned ? "outdoors – not counted (coverage applies indoors)" : "no room in HA – not counted")}${s.approx && !s.planned ? " · " + T("location approximate") : ""}`)));
    return h + `</ul><p class="ovs">In 3D: red with a cross = no sensor sees it, green with a dot = a sensor sees it, cyan with a ring = only a planned sensor sees it. Add planned sensors under Plan → Rethink.</p></details>`;
  },
  touchTakeAway() { if (this.touchGrp) { release(this.touchGrp); this.touchGrp = null; if (this.k) this.k._drawNow(); } },
  cctvTakeAway() { if (this.cctvGrp) { release(this.cctvGrp); this.cctvGrp = null; if (this.k) this.k._drawNow(); } },
  stop() {
    clearTimeout(this.tm); clearTimeout(this.stm);
    this.stopped = true; if (!this.k) return;
    this.cctvNr++; clearInterval(this.cctvTm); this.cctvTakeAway(); clearInterval(this.touchTm); this.touchTakeAway(); this.takeAway(); this.k._ovTakeAway("sensors"); this.k._drawNow();
  },
};
