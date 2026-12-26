import { minorUnit } from "./lang-terms.js";







import { morph } from "./quick-morph.js";
import { powerPriceCurve, hasMorning } from "./ui/price-bars.js";
import { METER, findPrice } from "./system/energy-find.js";
import { askPrices, priceHours, priceNow, unitText } from "./system/price-list.js";
import { energyRows, readEnergy } from "./system/energy-view.js";
import { powerText, watt } from "./system/units.js";
import { usesNow } from "./system/day.js";
import { hhmm, shortDate, t as tr } from "./lang.js";
import { groundAt } from "./ground-height.js";
import { esc, number, ICON, data, notify, nameOn, textSign, tagSign, lightSign, coldCell, THREE, ovStatus, ovIndoor, strypt } from "../overview.js";

const MIN_W = 5;
const ok = (s) => s && s.state !== "unavailable" && s.state !== "unknown";
const varde = (s) => { if (!ok(s)) return null; const v = parseFloat(s.state); return Number.isFinite(v) ? v : null; };
const kwh = (s) => { const v = varde(s); if (v == null) return null; const u = String(s.attributes.unit_of_measurement || "kWh"); return u === "Wh" ? v / 1000 : u === "MWh" ? v * 1000 : v; };

const roundTo = (w) => (w < 100 ? Math.round(w) : w < 1000 ? Math.round(w / 10) * 10 : Math.round(w / 100) * 100);

const EL_STEP = [[5, 0x46c46e], [50, 0x46c46e], [300, 0xffd23d], [1000, 0xff6a3d]];
const elColor = (w) => {
  const l = Math.log10(Math.max(w, 5));
  for (let i = 1; i < EL_STEP.length; i++) {
    const [w1, c1] = EL_STEP[i - 1], [w2, c2] = EL_STEP[i];
    if (w <= w2) { const t = (l - Math.log10(w1)) / (Math.log10(w2) - Math.log10(w1)); return new THREE.Color(c1).lerp(new THREE.Color(c2), Math.max(0, Math.min(1, t))); }
  }
  return new THREE.Color(EL_STEP[EL_STEP.length - 1][1]);
};

export default {
  start(ctx) {
    this.k = ctx.card; this.rad = this.k._ovRow("energy");
    this.indoor = ovIndoor();
    this.source = coldCell();
    this.open = false; this.signs = new Map(); this.mapData = false; this.flow = false;
    this.unflow = this.k._mode && this.k._mode.register ? this.k._mode.register({ id: "energyLines", nameLabel: "Power right now", active: () => this.flow, close: () => this.assignFlow(false) }) : null;   // another mode, or another tool: the lines are put away
    this.roomSigns = new Map();
    this.statusEl = ovStatus();
    this.elEl = document.createElement("div"); this.elEl.className = "sgelpris"; this.elKey = ""; this.elDay = "today";
    this.elEl.addEventListener("click", (e) => { const b = e.target.closest("[data-eldag]"); if (b && b.dataset.eldag !== this.elDay) { this.elDay = b.dataset.eldag; this.drawPowerPrice(); } });
    this.dayEl = document.createElement("details"); this.dayEl.className = "eln eldygn"; this.dayEl.hidden = true;
    this.evEl = document.createElement("div"); this.evEl.className = "eln eldygn"; this.evEl.hidden = true;
    this.rad.append(this.indoor, this.evEl, this.elEl, this.dayEl, this.source, this.statusEl);
    this.glowGeo = new THREE.CircleGeometry(0.9, 32);
    this.rad.addEventListener("click", (e) => this.click(e));
    this.rad.addEventListener("toggle", (e) => { if (e.target.classList.contains("ovlista") && !e.target.classList.contains("ovkalla")) this.open = e.target.open; if (e.target === this.dayEl) this.drawDay(); }, true);
    this.update(this.k._hass, true);
  },
  cfg(h) {
    const c = Object.assign({}, data(this.k).energy || {}, this.k._config.energy || {}), S = h.states, R = h.entities || {};

    const lib = this.k._fn && this.k._fn.sysLib, sys = lib && lib.bound(this.k, "energy");
    this.view = sys ? readEnergy(h, sys) : null;
    if (sys) { const id = (l) => { const x = (l || []).find((y) => y.id && S[y.id]); return x && x.id; }; if (!c.total) { c.total = id(sys.parts.house) || id(sys.parts.total); c.sys = true; } if (!c.price) c.price = this.view.price; }
    if (!c.price && this.curves && this.curves.x) c.price = this.curves.x.price;   // the price that the day and the month are counted with
    if (!c.total && !sys) {

      if (!this.meters || this.metersOf !== h.entities) {   // which sensors can be the meter of the house: looked for again only when the home has got other things
        this.metersOf = h.entities;
        const withBreaker = new Set(Object.values(R).filter((e) => /^(switch|light)\./.test(e.entity_id) && e.device_id).map((e) => e.device_id));
        this.meters = [...new Set([...Object.keys(S), ...Object.keys(R)])].filter((id) => id.startsWith("sensor.") && METER.test(id.slice(7)) && !(R[id] && withBreaker.has(R[id].device_id)));
      }
      if (!this.autoTotal) {   // a meter that is silent when the page opens is found when it answers; the one that has been found stays
        const power = (id) => (S[id] && S[id].attributes.device_class === "power" && S[id].attributes.state_class === "measurement" ? watt(S[id]) : null);
        this.autoTotal = this.meters.filter((id) => power(id) != null).sort((a, b) => power(b) - power(a))[0] || null;
      }
      c.total = this.autoTotal;
    }
    if (!c.price) c.price = this.curves && this.curves.x && this.curves.x.fixed != null ? null : findPrice(h);   // a price written in the Energy dashboard is worth more than a sensor that was found
    c.items = c.items || {};
    return c;
  },
  update(h, force) {
    if (!h || !h.states || !this.k._scen) return;
    if (strypt(this, h, force)) return;
    this.h = h;
    if (h.entities !== this.entRef) { this.entRef = h.entities; this.placeCache = null; }
    const c = this.c = this.cfg(h), S = h.states, sysLib = this.k._fn && this.k._fn.sysLib;
    const v = this.view;
    this.total = c.sys ? (v.house.w != null ? v.house.w : v.grid.w) : c.total ? watt(S[c.total]) : null;
    this.gridOnly = !!(c.sys && v.house.w == null && v.grid.w != null);   // solar panels or a battery without a power sensor: what the house uses cannot be known
    // The same list as in the dashboard: what somebody has confirmed, else every power sensor that is not the meter itself.
    this.appliances = usesNow(h, (sysLib && sysLib.bound(this.k, "energy")) || (this.curves && this.curves.x && this.curves.x.b), { total: c.total, nameOf: (id) => nameOn(h, id) });
    this.askDay(h); if (this.car && this.k._timeT != null) this.drawCar();
    this.drawPowerPrice();
    this.draw();
    this.source.assign(h, [{ what: "The house is using", id: c.total }, ...(v ? [["sun", "Solar panels"], ["batteryPower", "Home battery"]].flatMap(([r, what]) => ((k) => (k && k.id ? [{ what, id: k.id }] : []))((this.k._fn.sysLib.bound(this.k, "energy").parts[r] || [])[0])) : []), c.hour && { what: "This hour", id: c.hour }, c.today && { what: "Today", id: c.today }, c.price && { what: "Electricity price", id: c.price }].filter(Boolean));
    this.draw3d();
    if (this.mapData) this.drawMap();
  },

  // The day hour by hour and the month, the same answer and the same markup as in the dashboard. Fetched when the row can be seen.
  askDay(h) {
    if (!h.callWS || this.k._timeT != null || !this.dayEl || !this.rad.getClientRects().length) return;
    if (!this.curves) {
      this.dayLoad ||= import(new URL("./dashboard-energy.js" + new URL(import.meta.url).search, import.meta.url).href).then((m) => {
        this.dayLib = m; const st = document.createElement("style"); st.textContent = m.CSS; this.dayHead = document.createElement("summary"); this.dayBox = document.createElement("div"); this.dayEl.append(st, this.dayHead, this.dayBox);
        this.curves = new m.EnergyCurves(() => { if (this.k) this.update(this.k._hass, true); }); this.curves.wire(this.dayEl); this.car = new m.ChargePart({ hass: () => this.h, redraw: () => { if (this.k) this.drawCar(); }, said: (s) => this.notify(s) }); this.car.wire(this.evEl); this.dayBox.addEventListener("click", (e) => { if (e.target.closest("[data-again]")) { this.curves.ask(this.h, this.dayAsk, true); } }); if (this.h) this.askDay(this.h);
      }).catch((e) => { this.dayLoad = null; console.error("windowlit: the day's electricity could not be loaded", e); });
      return;
    }
    const F = this.k._fn, set = Object.assign({}, data(this.k).energy || {}, this.k._config.energy || {}); this.dayAsk = { saved: (F && F.sys) || null, power: set.total || null };
    this.curves.ask(h, this.dayAsk); this.drawDay(); this.drawCar();
  },
  drawDay() {
    const x = this.curves && this.curves.x, el = this.dayEl; if (!x || !this.h) return; const m = this.dayLib, h = this.h, away = this.k._timeT != null || (x.day.state !== "ok" && x.month.state !== "ok" && x.day.state !== "error"); if (el.hidden !== away) el.hidden = away; if (away) return;
    const head = [tr(h, "The day and the month"), m.shortWords(h, x)].filter(Boolean).join(" · "); if (this.dayHead.textContent !== head) this.dayHead.textContent = head;
    if (el.open) { const html = this.curves.day(h, { prices: !this.elKey || !this.elEl.firstChild || this.c.price !== x.price }) + `<div class="man">${m.monthHtml(h, x)}</div>`; if (html !== this.dayHtml) { this.dayHtml = html; morph(this.dayBox, html); } }
  },
  // When it is cheapest to charge the car: the same words as in the dashboard. Nothing without a charger and a contract by the hour.
  drawCar() {
    const x = this.curves && this.curves.x, html = x && this.car && this.k._timeT == null ? this.car.html(this.h, x, this.appliances, { card: this.k }) : ""; if (this.evEl.hidden !== !html) this.evEl.hidden = !html;
    if (html !== this.evHtml) { this.evHtml = html; morph(this.evEl, html); } this.car.after(this.evEl);
  },
  drawPowerPrice() {
    const s = this.c.price && this.h.states[this.c.price], d2 = this.k.getAttribute("data-design") === "2" && this.k._timeT == null;
    if (d2 && s && this.rad.getClientRects().length) askPrices(this.h, this.c.price).then((fresh) => { if (fresh && this.k) this.drawPowerPrice(); });
    if (this.elDay === "morgon" && !hasMorning(s, this.h)) this.elDay = "today";
    const sign = (day) => { const l = priceHours(this.h, s, day); return l.length ? [l.length, l[0].t, l[l.length - 1].v] : [0]; };
    const n = d2 && s ? [this.c.price, Math.floor(Date.now() / 3600e3), unitText(this.h, s), this.elDay, ...sign("today"), ...sign("tomorrow")].join("|") : "";
    if (n === this.elKey) return;
    const fok = this.elEl.contains(this.k.shadowRoot.activeElement) && this.k.shadowRoot.activeElement.dataset.eldag;
    this.elKey = n; this.elEl.innerHTML = n ? powerPriceCurve(s, nameOn(this.h, this.c.price), this.elDay, this.h) : "";
    if (fok) { const b = this.elEl.querySelector(`[data-eldag="${fok}"]`); if (b) b.focus({ preventScroll: true }); }
  },
  price() {
    const s = this.c.price && this.h.states[this.c.price]; if (!ok(s)) return null;
    const a = s.attributes, v = priceNow(this.h, s); if (!Number.isFinite(v)) return null;
    const section = Number(a.mean != null ? a.mean : a.average), u = unitText(this.h, s);
    const kr = /SEK|kr/i.test(u) && !/öre|cent/i.test(u) && !a.price_in_cents;

    const ore = kr && Math.abs(v) < 1, fmt = (x) => (!kr ? `${number(x, 2)} ${u}` : ore ? `${number(x * 100)} ${minorUnit}/kWh` : `${number(x, 2)} kr/kWh`);
    const level = Number.isFinite(section) && section > 0 ? (v < section * 0.8 ? "low" : v > section * 1.25 ? "high" : "normal") : "";
    return { txt: fmt(v), level, section: Number.isFinite(section) ? fmt(section).replace(/\/kWh$/, "") : null };
  },

  drawExtra() {
    const list = this.view ? energyRows(this.h, this.view, { power: powerText, number }).filter((x) => !(this.gridOnly && x.key === "grid")) : [];
    let el = this.indoor.querySelector(".ovmer");
    if (!list.length) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement("p"); el.className = "ovs ovmer"; this.indoor.append(el); }
    const t = list.map((x) => x.text).join(" · ");
    if (el.textContent !== t) el.textContent = t;
  },
  summary() {
    const S = this.h.states, c = this.c, parts = [];
    if (this.gridOnly) parts.push(`<b>${esc(tr(this.h, this.total < 0 ? "Sells {p} to the grid" : "Buys {p} from the grid", { p: powerText(Math.abs(this.total)) }))}</b>`);
    else if (this.total != null) parts.push(`<b>${esc(tr(this.h, this.total < 0 ? "The house exports {p}" : "The house uses {p}", { p: powerText(Math.abs(this.total)) }))}</b>`);
    else parts.push(`<b>${esc(tr(this.h, c.total ? "The electricity meter is not responding" : "No electricity meter found"))}</b>${c.total && S[c.total] && S[c.total].last_changed ? ` <span class="ovs">${esc(tr(this.h, "since {k}", { k: `${shortDate(this.h, S[c.total].last_changed)} ${hhmm(this.h, S[c.total].last_changed)}` }))}</span>` : ""}`);
    const D = this.curves && this.curves.x && this.curves.x.day, now = D && D.state === "ok" && !D.estimated && !D.gridOnly ? D : null;   // the same number as in the day below
    const hour = now && now.index >= 0 && now.hours[now.index].v != null ? now.hours[now.index].v : c.hour && kwh(S[c.hour]), today = now && now.total != null ? now.total : c.today && kwh(S[c.today]);
    if (hour != null) parts.push(esc(tr(this.h, "this hour {n} kWh", { n: number(hour, 2) })));
    if (today != null) parts.push(esc(tr(this.h, "today {n} kWh", { n: number(today, today >= 100 ? 0 : today >= 10 ? 1 : 2) })));
    const p = this.price();
    const PRICE = { low: "electricity price {p} (low)", high: "electricity price {p} (high)", normal: "electricity price {p} (normal)" };
    const AVERAGE = { low: "electricity price {p} (low, today's average {a})", high: "electricity price {p} (high, today's average {a})", normal: "electricity price {p} (normal, today's average {a})" };
    if (p && !this.elKey) parts.push(esc(p.level ? tr(this.h, (p.section ? AVERAGE : PRICE)[p.level], { p: p.txt, a: p.section }) : tr(this.h, "electricity price {p}", { p: p.txt })));
    const M = { low: "Electricity is cheap right now", high: "Electricity is expensive right now", normal: "The electricity price is normal" };
    if (p && p.level && this.k.getAttribute("data-design") === "2") parts.unshift(`<b>${esc(tr(this.h, M[p.level]))}</b>`), parts[1] = parts[1].replace(/<\/?b>/g, "");
    if (this.k._timeT != null) parts.push(`<span class="ovs">shows now – no history for power</span>`);
    return parts.join(" · ");
  },
  catText(x) {
    const share = this.total > 0 && !this.gridOnly && x.w != null && x.w >= MIN_W ? Math.round((x.w / this.total) * 100) : null;
    const T = (s, v) => tr(this.h, s, v);
    return [x.energyOnly ? T("only energy is measured") : x.w == null ? T("not responding") : x.w >= MIN_W ? powerText(x.w) : T("off (under 5 W)"), share != null && share <= 100 ? T("{n} % of the house", { n: share }) : "", this.place(x.id) ? "" : T("no place in 3D")].filter(Boolean).join(" · ");
  },
  draw() {
    const sam = this.summary(), turnedOn = this.appliances.filter((x) => x.w != null && x.w >= MIN_W).length;
    const keyName = this.appliances.map((x) => x.id + "|" + x.nameLabel).sort().join(",");
    if (keyName !== this.keyName) {
      this.keyName = keyName;
      const current = this.k.shadowRoot.activeElement, focus = current && this.indoor.contains(current) ? (current.dataset.act || current.tagName) + "|" + (current.dataset.ent || "") : null;
      this.indoor.innerHTML = ICON.lightning + `<span class="ovt"></span>` +
        (this.appliances.length ? `<span class="ovk"><button type="button" data-act="mapData" aria-pressed="false">Power per room</button><button type="button" data-act="flow" aria-pressed="false">Where the power goes</button></span>` +
          `<div class="ovskala ovskala-el" hidden><i aria-hidden="true"></i><span>Green = under 50 W · yellow = a few hundred W · red = over 1 kW. Uncoloured = no metered appliances.</span></div>` : "") +
        (this.appliances.length ? `<details class="ovlista"${this.open ? " open" : ""}><summary></summary><ul>${this.appliances.map((x) =>
          `<li><button type="button" class="ovpost" data-act="app" data-ent="${esc(x.id)}">${esc(x.nameLabel)}<span class="kat"></span></button></li>`).join("")}</ul>` +
          `<p class="ovs">Tap an appliance to fly there. Only appliances with power measurement are shown here.</p></details>` : "");
      this.sam = null; this.katar = new Map([...this.indoor.querySelectorAll("[data-ent]")].map((b) => [b.dataset.ent, b.querySelector(".kat")]));
      if (focus) { const el = [...this.indoor.querySelectorAll("button,summary")].find((x) => (x.dataset.act || x.tagName) + "|" + (x.dataset.ent || "") === focus); if (el) el.focus(); }
    }
    this.drawExtra();
    if (sam !== this.sam) { this.indoor.querySelector(".ovt").innerHTML = sam; this.sam = sam; }
    const kb = this.indoor.querySelector('[data-act="mapData"]'), sk = this.indoor.querySelector(".ovskala-el");
    if (kb && kb.getAttribute("aria-pressed") !== String(this.mapData)) kb.setAttribute("aria-pressed", String(this.mapData));
    if (sk) sk.hidden = !this.mapData && !this.flow;   // the lines have the colours of the scale
    const fb = this.indoor.querySelector('[data-act="flow"]'); if (fb) { fb.hidden = !(this.c.total && this.total != null); if (fb.getAttribute("aria-pressed") !== String(this.flow)) fb.setAttribute("aria-pressed", String(this.flow)); }
    const su = this.indoor.querySelector("summary"), st = tr(this.k._hass, "Measured appliances ({n} on)", { n: turnedOn });
    if (su && su.textContent !== st) su.textContent = st;
    for (const x of this.appliances) { const el = this.katar.get(x.id), t = this.catText(x); if (el && el.textContent !== t) el.textContent = t; }

    const ul = this.indoor.querySelector(".ovlista ul"), current = this.k.shadowRoot.activeElement;
    if (ul && !(current && ul.contains(current))) {
      const word = this.appliances.map((x) => x.id).join(","), now = [...ul.children].map((li) => li.firstChild.dataset.ent).join(",");
      if (word !== now) for (const x of this.appliances) ul.append(this.katar.get(x.id).closest("li"));
    }
  },

  place(id) {
    const k = this.k, cache = this.placeCache || (this.placeCache = new Map());
    if (cache.has(id)) return cache.get(id);
    let p = null;
    const obj = this.c.items[id], b = obj && k._itemsBox(obj);
    if (b) { p = b.getCenter(new THREE.Vector3()); p.y = b.max.y; p.floor = b.min.y; }
    else {
      const R = this.h.entities || {}, dv = R[id] && R[id].device_id;
      if (dv) { const ank = this.anchor || (this.anchor = k._entAnchor()); for (const e of Object.values(R)) if (e.device_id === dv && ank[e.entity_id]) { p = ank[e.entity_id].clone(); break; } }
      if (!p) { const room = k._entRoom(id); p = room ? k._roomMiddle(room) : null; }
    }
    if (p && p.floor == null) p.floor = k._iRoom(p.x, p.z, p.y) ? 0 : groundAt(k._data, p.x, p.z);
    cache.set(id, p); return p;
  },
  draw3d() {
    const k = this.k; if (!k._scen) return;
    this.anchor = null;
    if (!this.grp) { this.grp = new THREE.Group(); this.grp.name = "energy"; k._scen.add(this.grp); }
    let modified = this.drawLines(); const remaining = new Set();
    for (const x of this.appliances) {
      if (x.w == null || x.w < MIN_W) continue;
      const p = this.place(x.id); if (!p) continue;
      remaining.add(x.id);
      const txt = powerText(roundTo(x.w));
      let d = this.signs.get(x.id);
      if (d && !d.p.equals(p)) { this.takeAway(x.id); d = null; }
      if (!d) {
        const sp = tagSign(textSign([txt], { width: 256, height: 96, scale: 2.0, frame: "#efe4d0" }), "power", x.id);
        sp.position.set(p.x, p.y + 0.8, p.z);
        const glow = new THREE.Mesh(this.glowGeo, new THREE.MeshBasicMaterial({ color: 0xefe4d0, transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending }));
        glow.rotation.x = -Math.PI / 2; glow.position.set(p.x, p.floor + 0.03, p.z); glow.renderOrder = 18;
        const g = new THREE.Group(); g.name = "energi_" + x.id; g.add(sp, glow); this.grp.add(g);
        d = { g, sp, glow, txt: "", p: p.clone() }; this.signs.set(x.id, d); modified = true;
      }
      if (d.txt !== txt) { d.sp.userData.draw([txt]); d.txt = txt; modified = true; }
      const strength = Math.min(0.55, 0.15 + Math.log10(Math.max(x.w, 1)) * 0.12);
      const own = !(this.lines && this.lines.shows(x.id)); if (own !== !!d.sp.parent) { if (own) { lightSign(d.sp); d.g.add(d.sp); } else d.g.remove(d.sp); modified = true; }   // with a line the number comes on a tap
      if (Math.abs(d.glow.material.opacity - strength) > 0.02) { d.glow.material.opacity = strength; modified = true; }
    }
    for (const id of [...this.signs.keys()]) if (!remaining.has(id)) { this.takeAway(id); modified = true; }
    if (this.grp.visible === this.mapData) { this.grp.visible = !this.mapData; modified = true; }
    if (modified) k._drawNow();
  },

  // Lines from the meter to what draws the most. Without a place for the meter there are none, and the numbers stand by the appliances as before.
  meterPlace() {
    if (!this.c.total || this.total == null) return null;
    const p = (this.c.sys && ((this.k._fn.sysLib && this.k._fn.sysLib.bound(this.k, "energy")) || {}).parts) || {};
    return this.place(this.standing([this.c.total, ...["total", "house"].flatMap((r) => (p[r] || []).map((x) => x.id)).filter(Boolean)]) || this.c.total);
  },
  /* The first that stands somewhere of its own in the drawing: the middle of its room is only a guess. */
  standing(ids) {
    const R = this.h.entities || {}, ank = this.anchor || (this.anchor = this.k._entAnchor ? this.k._entAnchor() : {}), of = (id) => R[id] && R[id].device_id;
    return ids.find((id) => this.c.items[id] || ank[id] || (of(id) && Object.values(R).some((e) => e.device_id === of(id) && ank[e.entity_id])));
  },
  /* The sensors of the solar panels and the home battery: first the one that has a place of its own in the drawing. */
  givers() {
    const p = ((this.k._fn.sysLib && this.k._fn.sysLib.bound(this.k, "energy")) || {}).parts || {}, one = (...roles) => { const l = roles.flatMap((r) => p[r] || []).map((x) => x.id).filter(Boolean); return this.standing(l) || l.find((id) => this.place(id)); };
    return { sun: one("sun"), battery: one("batteryPower", "battery") };
  },
  gives() { const v = this.c.sys && this.view; return !!v && !!((v.sun && v.sun.w >= MIN_W) || (v.battery && Math.abs(v.battery.w || 0) >= MIN_W)); },
  drawLines() {
    const meter = this.flow ? this.meterPlace() : null, has = meter && (this.appliances.some((x) => x.w != null && x.w >= MIN_W && this.place(x.id)) || this.gives());
    if (has && !this.linesLib) { this.linesLoad ||= import(new URL("./energy-lines.js" + new URL(import.meta.url).search, import.meta.url).href).then((m) => { this.linesLib = m; if (this.grp) this.draw3d(); }).catch((e) => { console.error("windowlit: the energy lines could not be loaded", e); }); return false; }
    if (!this.linesLib) return false;
    if (!has) { if (!this.lines) return false; this.lines.stop(); this.lines = null; return true; }
    this.lines ||= new this.linesLib.EnergyLines(this.k, this.grp, { color: elColor, say: (l) => (l.kind === "battery" ? tr(this.h, l.into ? "Gives {p}" : "Charges {p}", { p: powerText(l.w) }) : ""), chosen: (l) => this.notify(l ? l.itemList.map((x) => `${x.nameLabel}: ${l.kind ? powerText(x.w) : this.catText(x)}`).join(" · ") : "") });
    const v = this.c.sys ? this.view : null, place = (id) => this.place(id), g = v && !this.gridOnly && v.has && (v.has.sun || v.has.battery) ? v.grid.w : null;
    const give = this.linesLib.sourcesFor(v, this.givers(), place, meter, { sun: tr(this.h, "Solar panels"), battery: tr(this.h, "Home battery") });
    const cars = this.linesLib.carLines(this.k, this.h, this.appliances, place, meter, { name: tr(this.h, "Car"), level: (n) => number(n) + " %", added: (n) => tr(this.h, "{n} kWh added", { n: number(n, 1) }) }), own = new Set(cars.map((l) => l.itemList[0].id));
    return this.lines.update([...give, ...cars, ...this.linesLib.linesFor(this.appliances.filter((x) => !own.has(x.id)), place, meter)], meter, this.total, g != null ? tr(this.h, g < 0 ? "Sells {p}" : "Buys {p}", { p: powerText(Math.abs(g)) }) : null);
  },

  perRoom() {
    const k = this.k, out = new Map();
    for (const x of this.appliances) {
      if (x.w == null || x.w < MIN_W) continue;
      const p = this.place(x.id), r = p && k._roomAt(p.x, p.z, p.y), g = r && k._roomGroup && k._roomGroup[r.id]; if (!g) continue;
      const s = out.get(g.id) || { w: 0, n: 0 }; s.w += x.w; s.n++; out.set(g.id, s);
    }
    return out;
  },
  middle(gr) {
    let bestOf = null, surface = -1;
    for (const id of gr.room) { const r = (this.k._room || []).find((q) => q.id === id); if (!r || !r.box) continue; const a = (r.box[2] - r.box[0]) * (r.box[3] - r.box[1]); if (a > surface) { surface = a; bestOf = r; } }
    return bestOf ? new THREE.Vector3((bestOf.box[0] + bestOf.box[2]) / 2, 1.2, (bestOf.box[1] + bestOf.box[3]) / 2) : null;
  },
  drawMap() {
    const k = this.k; if (!k._scen) return;
    if (!this.rgrp) { this.rgrp = new THREE.Group(); this.rgrp.name = "energi_rum"; k._scen.add(this.rgrp); }
    const per = this.perRoom(), floor = {}, remaining = new Set(); let modified = false;
    for (const gr of k._data.roomGroups || []) {
      floor[gr.id] = { c: 0, i: 0, over: true };
      const s = per.get(gr.id); if (!s) continue;
      const c = elColor(s.w), rows = [powerText(roundTo(s.w)), tr(this.h, s.n === 1 ? "1 appliance" : "{n} appliances", { n: s.n })], keyName = rows.join("|") + c.getHexString();
      let sp = this.roomSigns.get(gr.id);
      if (!sp) {
        const p = this.middle(gr); if (!p) continue;
        sp = tagSign(textSign(rows, { width: 320, height: 150, scale: 2.6, frame: "#" + c.getHexString() }), "power");
        sp.position.copy(p); sp.name = "energi_rum_" + gr.id; sp.userData.keyName = keyName;
        this.rgrp.add(sp); this.roomSigns.set(gr.id, sp); modified = true;
      } else if (sp.userData.keyName !== keyName) { sp.userData.draw(rows, { frame: "#" + c.getHexString() }); sp.userData.keyName = keyName; modified = true; }
      remaining.add(gr.id); floor[gr.id] = { c: c.getHex(), i: 0.6, over: true };
    }
    for (const id of [...this.roomSigns.keys()]) if (!remaining.has(id)) { this.takeAwayRoom(id); modified = true; }
    const sig = JSON.stringify(floor);
    if (sig !== this.floorSig) { this.floorSig = sig; k._floorAssign("energy", floor); } else if (modified) k._drawNow();
    return per;
  },
  takeAwayRoom(id) { const sp = this.roomSigns.get(id); if (!sp) return; sp.material.map.dispose(); sp.material.dispose(); sp.parent && sp.parent.remove(sp); this.roomSigns.delete(id); },
  clearMap() {
    for (const id of [...this.roomSigns.keys()]) this.takeAwayRoom(id);
    if (this.rgrp) { this.rgrp.parent && this.rgrp.parent.remove(this.rgrp); this.rgrp = null; }
    this.floorSig = null; this.k._floorAssign("energy", null);
  },
  assignMap(turnedOn) {
    const k = this.k;
    if (turnedOn && this.flow) this.assignFlow(false);
    if (turnedOn) {
      const kl = k._fn && k._fn.activeOnes && k._fn.activeOnes.get("climate");
      if (kl && kl.mapData) kl.assignMap(false); if (kl && kl.balans) kl.assignBalans(false);
    }
    this.mapData = turnedOn;
    if (turnedOn) {
      if (!this.lifted) { this.lifted = k._displayMode !== 1; if (this.lifted) { k.show("inomhus"); this.liftNr = k._displayModeNr; } }
      const n = this.drawMap().size;
      this.notify(n ? tr(this.h, "Power per room is shown: the floors are coloured by what the appliances in the room draw, the number is shown in each room.") + (this.lifted ? tr(this.h, " The roof is raised.") : "") : tr(this.h, "Power per room: no appliances that are on have a place in a room right now."));
    } else { this.clearMap(); this.returnTo(); this.notify("Power per room is off."); }
    this.draw(); this.draw3d();
  },
  assignFlow(turnedOn) {
    const k = this.k;
    if (turnedOn && !this.meterPlace()) return this.notify(tr(this.h, "Choose an area for the electricity meter in Home Assistant. The lines start there."));
    if (turnedOn && this.mapData) this.assignMap(false);
    this.flow = turnedOn;
    if (turnedOn) {
      if (k._mode && k._mode.opens) k._mode.opens("energyLines");
      if (!this.lifted) { this.lifted = k._displayMode !== 1; if (this.lifted) { k.show("inomhus"); this.liftNr = k._displayModeNr; } }
      this.notify(tr(this.h, this.gives() ? "The dots run the way the electricity goes, faster when it is more. Tap a line to see how much." : "Lines go from the electricity meter to what uses the most. Tap a line to see how much."));
    } else { this.returnTo(); this.notify(""); }
    this.draw(); this.draw3d();
  },
  returnTo() { const k = this.k; if (this.lifted && k._displayModeNr === this.liftNr && k._displayMode === 1) k.show("utomhus"); this.lifted = false; },
  notify,
  takeAway(id) {
    const d = this.signs.get(id); if (!d) return;
    d.sp.material.map.dispose(); d.sp.material.dispose(); d.glow.material.dispose();
    d.g.parent && d.g.parent.remove(d.g); this.signs.delete(id);
  },
  click(e) {
    const b = e.target.closest("button"); if (b && this.rad.contains(b) && b.dataset.act === "mapData") return this.assignMap(!this.mapData);
    if (b && this.rad.contains(b) && b.dataset.act === "flow") return this.assignFlow(!this.flow);
    if (!b || !this.rad.contains(b) || b.dataset.act !== "app") return;
    const p = this.place(b.dataset.ent);
    if (this.lines) this.lines.chooseItem(b.dataset.ent);
    if (p) this.k._flyTo(p.x, p.z, 12, p.y); else this.k._moreInfo(b.dataset.ent);
  },
  stop() {
    clearTimeout(this.tm); clearTimeout(this.stm);
    const k = this.k; if (!k) return;
    if (this.unflow) this.unflow();
    if (this.mapData) { this.clearMap(); this.returnTo(); } else if (this.flow) this.returnTo();
    if (this.lines) { this.lines.stop(); this.lines = null; }
    for (const id of [...this.signs.keys()]) this.takeAway(id);
    if (this.glowGeo) this.glowGeo.dispose();
    if (this.grp) { this.grp.parent && this.grp.parent.remove(this.grp); this.grp = null; }
    k._ovTakeAway("energy"); k._drawNow();
  },
};
