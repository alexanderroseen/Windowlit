




import { THREE, textSign, tagSign, release, kl as clock, glowTex } from "../overview.js";
import { dateText, t as tr, say } from "./lang.js";
import { midnight, sameDay } from "./night-hours.js";
const ROW = Math.PI / 180, R = 150;
const kl = (d) => clock(+d);   // a moment, also on 1 January 2026, where a Date is a setting (hhmm() in lang.js)


export function sunMode(d, lat, lon) {
  const n = d.getTime() / 86400000 + 2440587.5 - 2451545.0;
  const L = (280.46 + 0.9856474 * n) % 360, g = ((357.528 + 0.9856003 * n) % 360) * ROW;
  const lam = (L + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * ROW, eps = (23.439 - 0.0000004 * n) * ROW;
  const ra = Math.atan2(Math.cos(eps) * Math.sin(lam), Math.cos(lam)), dec = Math.asin(Math.sin(eps) * Math.sin(lam));
  const gmst = (18.697374558 + 24.06570982441908 * n) % 24, H = (gmst * 15 + lon) * ROW - ra, phi = lat * ROW;
  const el = Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(H));
  const az = Math.atan2(-Math.sin(H), Math.tan(dec) * Math.cos(phi) - Math.sin(phi) * Math.cos(H));
  return { elev: el / ROW, az: ((az / ROW) % 360 + 360) % 360 };
}


export function sunGeo(data, hass) {
  const g = (data && data.surroundings && data.surroundings.geo) || {};
  if (Number.isFinite(g.lat) && Number.isFinite(g.lon)) return g;
  const c = (hass && hass.config) || {}, lat = c.latitude, lon = c.longitude;
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || (!lat && !lon)) return null;
  return { ...g, lat, lon };
}


export function sunFullDay(d, lat, lon) {
  const t0 = new Date(midnight(d));
  let up = null, down = null, max = -90, prev = sunMode(t0, lat, lon).elev;
  for (let m = 1; m <= 1440; m++) {
    const t = new Date(t0.getTime() + m * 60000), e = sunMode(t, lat, lon).elev;
    max = Math.max(max, e);
    if (prev < -0.833 && e >= -0.833 && !up) up = t;
    if (prev >= -0.833 && e < -0.833) down = t;
    prev = e;
  }
  return { up, down, max };
}

const COMPASS_POINT = ["north", "northeast", "east", "southeast", "south", "southwest", "west", "northwest"];
export const compassPoint = (az) => COMPASS_POINT[Math.round(((az % 360) + 360) % 360 / 45) % 8];
const ICON = '<svg class="ovi" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10m0-5 1.4 3h-2.8zm0 20-1.4-3h2.8zM2 12l3-1.4v2.8zm20 0-3 1.4v-2.8zM4.9 4.9l3.1 1.1-2 2zm14.2 14.2-3.1-1.1 2-2zM4.9 19.1l1.1-3.1 2 2zm14.2-14.2-1.1 3.1-2-2z"/></svg>';

function skivTexture() {
  return glowTex([[0, "rgba(255,255,245,1)"], [0.32, "rgba(255,246,214,1)"], [0.42, "rgba(255,220,150,0.55)"], [1, "rgba(255,200,120,0)"]]);
}
const LS_TRACK = "sg_hus_solbana";

export default {
  start(ctx) {
    this.k = ctx.card;
    const g = sunGeo(this.k._data, this.k._hass);
    this.rad = this.k._ovRow("sun");
    if (!g) { this.rad.innerHTML = ICON + '<span class="ovt">Real sun: the home location is missing. Set it in Home Assistant.</span>'; return; }
    this.g = g; this.fullDay = null;
    try { this.track = localStorage.getItem(LS_TRACK) === "1"; } catch (e) { this.track = false; }
    this.rad.innerHTML = ICON + '<span class="ovt"></span><span class="ovk"><button type="button" data-act="track" aria-pressed="false">Sun path</button><button type="button" data-act="solin" aria-expanded="false" aria-controls="sg-solin">Sun in the rooms</button><button type="button" data-act="sunday" aria-expanded="false" aria-controls="sg-sunday">Choose a day</button></span><div class="sunday" id="sg-sunday" role="group" aria-label="Choose a day" hidden></div>' +
      '<div class="solinbox" id="sg-solin" hidden><style>.solinbox{flex:1 1 100%;margin-top:4px}.solinbox ul{list-style:none;margin:4px 0;padding:0;display:flex;flex-direction:column;gap:6px}.solinbox p{margin:4px 0}.solnu{font-weight:700;border:1px solid currentColor;border-radius:var(--sg-r-xs,4px);padding:0 4px}</style><p class="solinrub"></p><p class="solingolv"></p><div class="solinlista" aria-live="polite" aria-busy="false"></div></div>';
    this.txt = this.rad.querySelector(".ovt"); this.button = this.rad.querySelector("[data-act=track]");
    this.sunBeamButton = this.rad.querySelector("[data-act=solin]"); this.sunBeamBox = this.rad.querySelector(".solinbox");
    this.sunBeamButton.addEventListener("click", () => { this.sunBeamOpen = !this.sunBeamOpen; this.sunBeamSig = null; this.tick(); });
    this.button.addEventListener("click", () => { this.track = !this.track; try { localStorage.setItem(LS_TRACK, this.track ? "1" : "0"); } catch (e) {} this.trackSig = null; this.tick(); });
    this.dayButton = this.rad.querySelector("[data-act=sunday]"); this.dayBox = this.rad.querySelector(".sunday");
    this.dayButton.addEventListener("click", () => this.chooseDay(!this.k._sunDay));
    this.unday = this.k._mode?.register ? this.k._mode.register({ id: "sunDay", nameLabel: "Choose a day", active: () => !!this.k._sunDay, close: () => this.chooseDay(false) }) : null;
    this.k._sunReal = true;
    this.tick();
    this.t = setInterval(() => this.tick(), 60000);
  },
  /** The sun of another day: see sun-day.js. */
  async chooseDay(on) {
    const k = this.k, nr = this.dayNr = (this.dayNr || 0) + 1, shown = (o) => { this.dayButton.setAttribute("aria-expanded", String(o)); this.dayBox.hidden = !o; this.dayButton.textContent = say(o ? "Back to now" : "Choose a day"); };
    if (!on) { k._sunDay?.close(); return shown(false); }
    try {
      const { SunDay } = await import("./sun-day.js"); if (nr !== this.dayNr || k._sunDay || !this.rad.isConnected) return;
      shown(true); new SunDay(k, this, this.dayBox, () => shown(false)); k._mode?.opens?.("sunDay");
    } catch (e) { console.error("windowlit: the sun of a day", e); k._sunDay?.close(); shown(true); this.dayBox.textContent = say("Could not show the day. Try again."); }
  },
  now() { const t = this.k._sunTime, d = t != null ? new Date(t) : new Date(); return this.k._seasonDate ? this.k._seasonDate(d) : d; },
  tick() {
    if (!this.g || !this.k._scen) return;
    if (this.scen !== this.k._scen) { this.scen = this.k._scen; this.sp = null; this.bg = null; this.trackSig = null; this.floorAway(); }
    const now = this.now(), p = sunMode(now, this.g.lat, this.g.lon);
    this.k._sunExt = p;
    this.k._apply();
    const day = midnight(now);   // where the clocks are told, as everywhere here
    if (!this.fullDay || this.fullDay.day !== day) this.fullDay = Object.assign({ day }, sunFullDay(now, this.g.lat, this.g.lon));
    // The sign says the same minute as Home Assistant. It rounds the sun a little differently, and knows only the next time it goes up and down.
    const own = this.k._hassLive?.states?.["sun.sun"]?.attributes, same = (x, at) => { const t = Date.parse(at); return x && Math.abs(t - x) < 6e5 ? new Date(t) : x; };
    if (own) { this.fullDay.up = same(this.fullDay.up, own.next_rising); this.fullDay.down = same(this.fullDay.down, own.next_setting); }
    const { up, down, max } = this.fullDay;
    let t; const where = () => `<b>${say("The sun is in the {a}, {n}° above the horizon", { a: say(compassPoint(p.az)), n: Math.round(p.elev) })}</b>`;
    if (!up && !down) t = max < -0.833 ? say("The sun does not rise today (polar night).") : `${where()} <span class="ovs">· ${say("does not set today (midnight sun)")}</span>`;
    else {
      const above = p.elev > -0.833;
      const modeKey = above ? where() : `<b>${say("The sun is below the horizon")}</b>`;

      const tomorrow = () => (this.fullDay.morning ||= sunFullDay(new Date(now.getTime() + 86400000), this.g.lat, this.g.lon));
      const nDown = down && down > now ? down : above ? tomorrow().down : null, nUp = up && up > now ? up : !above ? tomorrow().up : null;
      const next = above ? (nDown ? say(!sameDay(nDown, now) ? "sets {k} tonight" : "sets {k}", { k: kl(nDown) }) : "") : nUp ? say("rises {k}", { k: kl(nUp) }) : "";
      const endLight = down && up && down < up ? tomorrow().down : down;
      const light = up && endLight && endLight > up ? say("{h} h {m} min of daylight", { h: Math.floor(Math.round((endLight - up) / 60000) / 60), m: Math.round((endLight - up) / 60000) % 60 }) : "";
      t = `${modeKey}${next ? ", " + next : ""} <span class="ovs">· ${[up && !(nUp && +nUp === +up && !above) && `${say("sunrise")} ${kl(up)}`, endLight && !(above && nDown && +nDown === +endLight) && `${say("sunset")} ${kl(endLight)}`, light].filter(Boolean).join(" · ")}</span>`;
    }
    if (this.txt) this.txt.innerHTML = `<b>${say("Real sun")}</b> – ${t}`;
    if (this.button) this.button.setAttribute("aria-pressed", String(!!this.track));
    this.slab(p);
    this.drawTrack(now);
    this.sunIn(now);
    this.k._sunDay?.follow();
    this.k._drawNow();
  },

  slab(p) {
    const k = this.k;
    if (!this.sp) {
      this.sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: skivTexture(), transparent: true, depthWrite: false, fog: false, toneMapped: false }));
      this.sp.name = "sol_skiva"; this.sp.scale.set(26, 26, 1); this.sp.renderOrder = 1; k._scen.add(this.sp);
    }
    const above = p.elev > -0.833;
    this.sp.visible = above;
    if (!above) return;
    this.sp.position.copy(k._sunPoint(p.elev, p.az, R));
    const m = this.sp.material, l = Math.min(1, Math.max(0, (p.elev + 1) / 12));
    m.color.setRGB(1, 0.72 + 0.28 * l, 0.5 + 0.5 * l);
    m.opacity = 1 - 0.65 * Math.min(1, Math.max(0, k._cloud || 0));
  },

  drawTrack(now) {
    const k = this.k, sig = this.track ? this.fullDay.day + "|" + (this.g.north || "") : "";
    if (sig === this.trackSig) return;
    this.trackSig = sig;
    release(this.bg); this.bg = null;
    if (!this.track) return;
    const g = new THREE.Group(); g.name = "sol_bana";
    const t0 = new Date(midnight(now));
    const pts = []; let high = null;
    for (let m = 0; m <= 1440; m += 10) {
      const t = new Date(t0.getTime() + m * 60000), p = sunMode(t, this.g.lat, this.g.lon);
      if (p.elev > -0.833) { pts.push(k._sunPoint(Math.max(p.elev, 0), p.az, R)); if (!high || p.elev > high.p.elev) high = { t, p }; }
      else if (pts.length && pts[pts.length - 1] !== null) pts.push(null);
    }
    const seg = [];
    for (let i = 1; i < pts.length; i++) if (pts[i] && pts[i - 1]) seg.push(pts[i - 1], pts[i]);
    if (seg.length) {
      const l = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(seg), new THREE.LineBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.9, fog: false, toneMapped: false }));
      l.renderOrder = 1; g.add(l);
    }
    const { up, down } = this.fullDay;
    const sign = (text, t, lift) => {
      if (!t) return;
      const p = sunMode(t, this.g.lat, this.g.lon), s = tagSign(textSign([text], { width: 320, height: 110, scale: 16, frame: "#efe4d0" }), "sun");
      s.position.copy(k._sunPoint(Math.max(p.elev, 0) + lift, p.az, R)); g.add(s);
    };
    sign(tr(k._hass, "Sunrise {t}", { t: kl(up) }), up, 4);
    if (high && high.p.elev > 2) sign(tr(k._hass, "Highest {t} · {d}°", { t: kl(high.t), d: Math.round(high.p.elev) }), high.t, 5);
    sign(tr(k._hass, "Sunset {t}", { t: kl(down) }), down, 4);
    k._scen.add(g); this.bg = g;
  },

  sunIn(now) {
    if (!this.sunBeamBox) return;
    this.sunBeamButton.setAttribute("aria-expanded", String(!!this.sunBeamOpen)); this.sunBeamBox.hidden = !this.sunBeamOpen;
    if (!this.sunBeamOpen) { this.sunBeamNr = (this.sunBeamNr || 0) + 1; this.sunBeamSig = null; this.floorAway(); return; }
    this.sunFloor(now);
    const itemList = this.sunBeamBox.querySelector(".solinlista"), sig = midnight(now) + "|" + (this.g.north || "") + "|" + (this.k._data && this.k._data.object ? this.k._data.object.length : 0);
    this.sunBeamBox.querySelector(".solinrub").innerHTML = `Direct sun through the windows <b>${dateText(null, now, { day: "numeric", month: "long" })}</b> <span class="ovs">· follows Season and Time travel · computed on the 3D model: only what is drawn casts shadows</span>`;
    if (sig === this.sunBeamSig) { if (this.sunBeamRes) itemList.innerHTML = this.sunBeamHtml(this.sunBeamRes, now); return; }
    this.sunBeamSig = sig; this.sunBeamRes = null;
    const nr = this.sunBeamNr = (this.sunBeamNr || 0) + 1;
    itemList.setAttribute("aria-busy", "true"); itemList.textContent = "Calculating the sun in the rooms …";
    import("./sun-in.js").then(({ sunITheRooms, sunHtml }) => {
      this.sunBeamHtml = sunHtml;
      return sunITheRooms(this.k, now, this.g, () => new Promise((r) => setTimeout(() => r(nr === this.sunBeamNr), 0)));
    }).then((res) => {
      if (!res || nr !== this.sunBeamNr) return;
      this.sunBeamRes = res; itemList.setAttribute("aria-busy", "false"); itemList.innerHTML = this.sunBeamHtml(res, this.now());
    }).catch((e) => { if (nr !== this.sunBeamNr) return; console.error("sg-hus-3d: sol i rummen", e); itemList.setAttribute("aria-busy", "false"); itemList.textContent = "Could not calculate the sun in the rooms."; this.sunBeamSig = null; });
  },

  async sunFloor(now) {
    const k = this.k, sig = [Math.floor(+now / 300000), this.g.north || "", k._data && k._data.object ? k._data.object.length : 0].join("|");
    if (sig === this.floorSig || this.floorRun) return;
    const nr = this.floorNr = (this.floorNr || 0) + 1, remaining = () => nr === this.floorNr, p = this.sunBeamBox.querySelector(".solingolv");
    this.floorSig = sig; this.floorRun = true;
    if (!p.textContent) p.textContent = "Calculating the sun on the floors …";
    try {
      const { sunOnTheFloor, drawFloor, floorHtml } = await import("./sun-in.js");
      const res = remaining() && await sunOnTheFloor(k, now, this.g, () => new Promise((r) => setTimeout(() => r(remaining()), 0)));
      if (!res || !remaining()) return;
      (this.floorG || []).forEach(release); this.floorG = drawFloor(k, res); p.innerHTML = floorHtml(res, now); k._drawNow();
    } catch (e) { if (!remaining()) return; console.error("sg-hus-3d: sun on the floor", e); (this.floorG || []).forEach(release); this.floorG = null; p.textContent = "Could not calculate the sun on the floors."; }
    this.floorRun = false;
    if (this.sunBeamOpen) this.sunFloor(this.now());
  },
  floorAway() {
    this.floorNr = (this.floorNr || 0) + 1; this.floorSig = null; this.floorRun = false;
    (this.floorG || []).forEach(release); this.floorG = null;
    if (this.sunBeamBox) this.sunBeamBox.querySelector(".solingolv").textContent = "";
  },
  stop() {
    this.dayNr = (this.dayNr || 0) + 1; this.k?._sunDay?.close(); this.unday?.();
    this.sunBeamOpen = false; this.floorAway();
    this.sunBeamNr = (this.sunBeamNr || 0) + 1;
    clearInterval(this.t);
    release(this.sp); this.sp = null; release(this.bg); this.bg = null; this.trackSig = null;
    if (this.k) { this.k._sunExt = null; this.k._sunReal = false; this.k._ovTakeAway("sun"); if (this.k._scen) this.k._apply(); }
  },
};
