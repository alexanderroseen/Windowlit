

import { CRITERION, weatherName } from "./weather-labels.js";
import { say } from "./lang.js";
import { tempHome, windHome, windMs, windWords } from "./home-units.js";
import { THREE, esc, number, ICON, textSign, tagSign, lightSign, nextCell, direction, release, coldCell } from "../overview.js";

export { CRITERION, weatherName };
import { precipitation, cloudCover, cardWeather } from "./weather-state.js";
import { outdoorSpot } from "./outer-doors.js";
import { DARK_MIN, askRain, goDark, skyLines } from "./rain-now.js";
import { outsideLamps } from "./house-lamps.js";
import { ask } from "./style.js";
const DASH = ["north", "northeast", "east", "southeast", "south", "southwest", "west", "northwest"];
const COUNT = { low: 1200, medium: 2500, high: 5000 }, RAIN = 0.45;   // RAIN: how much a drop is seen
const readTest = () => { try { return new URLSearchParams(location.search).get("sg_vader") || sessionStorage.getItem("sg_vader"); } catch (e) { return null; } };
export const BOX = { x0: -30, x1: 48, z0: -36, z1: 30, y0: -0.6, y1: 20 };

const TR = 0.25, TW = Math.ceil((BOX.x1 - BOX.x0) / TR), TD = Math.ceil((BOX.z1 - BOX.z0) / TR);
export function roofMap(d) {
  const h = new Float32Array(TW * TD).fill(-Infinity), roof = new Set((d && d.groups && d.groups.roof) || []);
  const cells = (x1, z1, x2, z2, f) => {
    const a = Math.max(0, Math.floor((x1 - BOX.x0) / TR)), b = Math.min(TW - 1, Math.floor((x2 - BOX.x0) / TR)), c = Math.max(0, Math.floor((z1 - BOX.z0) / TR)), e = Math.min(TD - 1, Math.floor((z2 - BOX.z0) / TR));
    for (let j = c; j <= e; j++) for (let i = a; i <= b; i++) { const y = f((i + 0.5) * TR + BOX.x0, (j + 0.5) * TR + BOX.z0), k = j * TW + i; if (y > h[k]) h[k] = y; }
  };
  for (const r of (d && d.room) || []) if (r.box) cells(r.box[0], r.box[1], r.box[2], r.box[3], () => d.ceilHeight || 2.4);
  for (const o of (d && d.object) || []) {
    if (!roof.has(o.n) && !/(^|_)tak(_|$)/.test(o.n)) continue;
    for (const { p, i: ind } of o.d || []) {
      const n = ind ? ind.length : p.length / 3, V = (t) => { const q = (ind ? ind[t] : t) * 3; return [p[q] / 100, p[q + 1] / 100, p[q + 2] / 100]; };
      for (let t = 0; t + 2 < n; t += 3) {
        const A = V(t), B = V(t + 1), C = V(t + 2), D = (B[2] - C[2]) * (A[0] - C[0]) + (C[0] - B[0]) * (A[2] - C[2]);
        if (Math.abs(D) < 1e-6) continue;
        cells(Math.min(A[0], B[0], C[0]), Math.min(A[2], B[2], C[2]), Math.max(A[0], B[0], C[0]), Math.max(A[2], B[2], C[2]), (x, z) => {
          const u = ((B[2] - C[2]) * (x - C[0]) + (C[0] - B[0]) * (z - C[2])) / D, v = ((C[2] - A[2]) * (x - C[0]) + (A[0] - C[0]) * (z - C[2])) / D;
          return u < -0.01 || v < -0.01 || u + v > 1.01 ? -Infinity : u * A[1] + v * B[1] + (1 - u - v) * C[1];
        });
      }
    }
  }
  return h;
}
export const roofAt = (h, x, z) => { const i = Math.floor((x - BOX.x0) / TR), j = Math.floor((z - BOX.z0) / TR); return i < 0 || j < 0 || i >= TW || j >= TD ? -Infinity : h[j * TW + i]; };

export default {
  start(ctx) {
    this.k = ctx.card; this.rad = this.k._ovRow("weather");
    this.tree = this.collectTree();
    this.indoor = document.createElement("span"); this.indoor.className = "ovinne"; this.indoor.style.display = "contents";
    this.source = coldCell(); this.rad.append(this.indoor, this.source);
    this.tryOut = document.createElement("span"); this.tryOut.className = "ovk"; this.tryOut.setAttribute("role", "group"); this.tryOut.setAttribute("aria-label", "Try weather");
    this.rad.append(this.tryOut); this.openUpTest = this.k._ovFold(this.rad, "Try weather", this.tryOut);
    this.rad.addEventListener("click", (e) => { const b = e.target.closest("[data-vprov]"); if (b) this.test(b.dataset.vprov); else if (e.target.closest("[data-vdark]")) this.dark(); else if (e.target.closest("[data-vskott]") && this.vl) this.vl.toggleCleared(); });
    this.testId = readTest(); if (this.testId) this.layer().then(() => this.update(this.k._hass));
    this.update(this.k._hass);
  },
  entity(h) { return cardWeather(this.k, h); },
  update(h) {
    if (!h || !h.states || !this.k._scen) return;
    this.said(h); const id = this.entity(h); let s = id && h.states[id];
    if (this.testId && this.vl) s = this.vl.testStat(this.testId, s);
    this.laterS = s;
    if (!s || s.state === "unavailable" || s.state === "unknown") {
      this.indoor.innerHTML = ICON.cloud + '<span class="ovt">' + say("Weather: no weather information right now.") + (this.skyHtml || "") + '</span>'; this.html = null;
      this.source.assign(h, [{ what: "Weather", id }]);
      this.assign(null); return;
    }
    const a = s.attributes, temp = tempHome(h, s, a.temperature), wind = windMs(h, a), by = windMs(h, a, a.wind_gust_speed), W = (ms) => number(windHome(h, ms), 0);   // temp as it is shown, the wind in m/s
    const from = Number.isFinite(Number(a.wind_bearing)) ? DASH[Math.round(((Number(a.wind_bearing) % 360) + 360) % 360 / 45) % 8] : "";
    const parts = [Number.isFinite(temp) ? `<b>${say("Outside")} ${number(temp)}°</b>` : `<b>${say("Outside")}</b>`, esc(weatherName(h, s.state))];
    if (Number.isFinite(wind)) parts.push(`${windWords(h, from ? say("wind {n} m/s from {a}", { n: W(wind), a: say(from) }) : say("wind {n} m/s", { n: W(wind) }))}${by > wind + 2 ? ` <span class="ovs">(${say("gusts {n}", { n: W(by) })})</span>` : ""}`);
    const html = ICON.cloud + `<span class="ovt">${parts.join(" · ")}${this.skyHtml || ""}</span>`;
    if (html !== this.html) { this.indoor.innerHTML = html; this.html = html; }
    this.source.assign(h, [{ what: "Outside, weather and wind", id }]);
    this.assign({ criterion: s.state, temp, wind: wind || 0, bearing: Number(a.wind_bearing) || 0, cloud: cloudCover(s.state, a) });
    if (this.vl) this.vl.update(h, id, s);
    else if (!this.vlT) this.vlT = setTimeout(() => this.layer().then(() => this.update(this.k._hass)), 2500);
  },
  /** The rain on its way, thunder close by and the northern lights: the same lines as on Home. */
  said(h, now) {
    const at = Date.now(); if (!now && at - (this.saidAt || 0) < 1e4) return; this.saidAt = at;   // every state of the home is looked through
    askRain(h, () => this.k && this.said(this.k._hass, true)); const lit = () => outsideLamps(this.k).some((e) => this.k._on(e));
    const html = skyLines(h).map((r) => `<span style="display:block;margin-top:4px"><b>${esc(r.name)}</b>${r.value ? " · " + esc(r.value) : ""}</span>${r.id === "aurora" && lit() ? `<button type="button" class="chip" data-vdark>${esc(say("Turn off outside for {n} min", { n: DARK_MIN }))}</button>` : ""}`).join("");
    if (html === (this.skyHtml || "")) return; this.skyHtml = html; if (this.html !== undefined) this.update(h);
  },
  dark() { const k = this.k; return goDark(k._hass, outsideLamps(k).filter((e) => k._on(e)), (o) => ask(k, o), (s) => { k._message?.(s); setTimeout(() => this.k && this.said(this.k._hass, true), 1500); }); },
  layer() { return (this.vlP ||= import("./weather-layer.js" + new URL(import.meta.url).search).then((m) => (this.vl = this.k ? m.layer(this, { BOX, roofMap, roofAt }) : null))); },
  test(id) {
    this.testId = id === "now" ? null : id;
    try { if (this.testId) sessionStorage.setItem("sg_vader", this.testId); else sessionStorage.removeItem("sg_vader"); } catch (e) {   }
    this.layer().then(() => this.update(this.k._hass));
  },
  assign(v) {
    if (v && this.k._sunDay) v = { ...v, criterion: "sunny", cloud: 0 };   // the sun of a chosen day is shown in clear weather (sun-day.js)
    const k = this.k, sig = v ? [v.criterion, Math.round(v.temp * 10), Math.round(v.wind), Math.round(v.bearing / 10), Math.round(v.cloud * 20)].join("|") : "";
    if (sig === this.sig) return;
    this.sig = sig; this.v = v;
    const cloud = v ? Math.min(1, Math.max(0, v.cloud)) : 0;
    const want = v ? v.criterion : null;
    if (cloud !== (k._cloud || 0) || want !== (k._weatherCriterion || null)) { k._cloud = cloud; k._weatherCriterion = want; k._apply(); }
    this.temperature(v && Number.isFinite(v.temp) ? v.temp : null);
    const type = v && !k._withoutMotion() ? precipitation(v.criterion) || null : null;
    if (type !== this.type) { this.buildPrecipitation(type); this.type = type; }
    if (v) { const r = direction(k, (v.bearing + 180) % 360); this.operation = [r[0] * v.wind, r[1] * v.wind]; }
    this.sway = !!(v && v.wind > 4 && !k._withoutMotion() && this.tree.length);
    if (!this.sway) this.idle();
    this.latest = 0;
    k._drawNow();
  },

  temperature(t) {
    const k = this.k, at = t == null ? null : outdoorSpot(k);   // looked up every time: the front door may be chosen later
    if (!at) { if (this.sign) lightSign(this.sign, false); return; }
    if (!this.sign) {
      this.sign = tagSign(textSign([""], { width: 256, height: 110, scale: 1.5 }), "outdoor");
      this.sign.name = "vader_utetemperatur";
      k._scen.add(this.sign);
    }
    this.sign.position.set(at.x, at.y, at.z);
    this.sign.userData.draw(() => [`${number(t)}°`]);
    lightSign(this.sign);
  },
  buildPrecipitation(type) {
    const k = this.k;
    if (this.pts) { release(this.pts); this.pts = null; }
    if (!type) return;
    const n = COUNT[k._q] || 2500, snow = type === "snow";
    this.roof = roofMap(k._data);
    const pos = new Float32Array(n * (snow ? 3 : 6)), phase = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = BOX.x0 + Math.random() * (BOX.x1 - BOX.x0), z = BOX.z0 + Math.random() * (BOX.z1 - BOX.z0), y0 = Math.max(BOX.y0, roofAt(this.roof, x, z)), y = y0 + Math.random() * (BOX.y1 - y0);
      if (snow) pos.set([x, y, z], i * 3); else pos.set([x, y, z, x, y + 0.45, z], i * 6);
      phase[i] = Math.random() * 6.28;
    }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const m = snow ? new THREE.PointsMaterial({ color: 0xffffff, size: 0.09, transparent: true, opacity: 0.9, depthWrite: false })
      : new THREE.LineBasicMaterial({ color: 0xb4c6e6, transparent: true, opacity: RAIN, depthWrite: false });
    this.pts = snow ? new THREE.Points(g, m) : new THREE.LineSegments(g, m);
    this.pts.name = snow ? "vader_sno" : "vader_regn"; this.pts.frustumCulled = false; this.pts.renderOrder = 7;
    this.pts.userData = { snow, phase };
    k._scen.add(this.pts);
    if (k._rest?.idling) k._rest.tv?.update?.();   // it began while the screensaver is on: its own takes over before this is drawn
  },

  collectTree() {
    const per = new Map();
    for (const [n, ms] of Object.entries(this.k._meshPerName || {})) {
      const m = /^trad_(\d+)_/.exec(n); if (!m) continue;
      const t = per.get(m[1]) || { ms: [], y0: Infinity, h: 0 };
      for (const x of ms) { t.ms.push(x); const b = new THREE.Box3().setFromObject(x); t.y0 = Math.min(t.y0, b.min.y); t.h = Math.max(t.h, b.max.y); }
      per.set(m[1], t);
    }
    return [...per.values()].map((t, i) => Object.assign(t, { phase: i * 1.7, h: Math.max(1, t.h - t.y0) }));
  },
  idle() {
    for (const t of this.tree) for (const m of t.ms) if (!m.matrixAutoUpdate) { m.matrixAutoUpdate = true; m.updateMatrix(); }
  },
  instant(now) {
    const k = this.k, yr = this.vl && this.vl.yr; this.vl?.lightning.after(); if (!k._scen || (!this.pts && !this.sway && !yr)) return;
    const dt = this.latest ? Math.min(0.1, (now - this.latest) / 1000) : 0; this.latest = now;
    const [dx, dz] = this.operation || [0, 0];
    if (this.pts && !this.pts.userData.snow) this.pts.material.opacity = RAIN * (k._lookIs?.rain ?? 1);   // fainter in a theme where thin lines are the house
    if (this.pts && this.pts.visible && dt) {
      const p = this.pts.geometry.attributes.position, a = p.array, { snow, phase } = this.pts.userData, n = phase.length, W = BOX.x1 - BOX.x0, D = BOX.z1 - BOX.z0;
      const slopeDir = snow ? 1.1 : 9, operation = snow ? 0.5 : 0.25, t = now / 1000;
      for (let i = 0; i < n; i++) {
        const j = i * (snow ? 3 : 6);
        let x = a[j] + (dx * operation + (snow ? Math.sin(t * 1.3 + phase[i]) * 0.25 : 0)) * dt, y = a[j + 1] - slopeDir * dt, z = a[j + 2] + (dz * operation + (snow ? Math.cos(t * 1.1 + phase[i]) * 0.25 : 0)) * dt;
        if (y < BOX.y0) y += BOX.y1 - BOX.y0;
        if (x < BOX.x0) x += W; else if (x > BOX.x1) x -= W;
        if (z < BOX.z0) z += D; else if (z > BOX.z1) z -= D;
        if (y < roofAt(this.roof, x, z)) y = BOX.y1 - Math.random() * 2;
        a[j] = x; a[j + 1] = y; a[j + 2] = z;
        if (!snow) { a[j + 3] = x - dx * 0.025; a[j + 4] = y + 0.45; a[j + 5] = z - dz * 0.025; }
      }
      p.needsUpdate = true;
    }
    if (this.sway) {
      const v = this.v.wind, len = Math.hypot(dx, dz) || 1, ux = dx / len, uz = dz / len, t = now / 1000;
      for (const tr of this.tree) {
        const s = Math.min(0.05, v * 0.0028) * (0.55 + 0.45 * Math.sin(t * 1.6 + tr.phase)) * (4 / Math.max(4, tr.h)) * 2.2;
        const kx = ux * s, kz = uz * s;
        for (const m of tr.ms) {
          m.matrixAutoUpdate = false;
          m.matrix.set(1, kx, 0, -kx * tr.y0 + m.position.x, 0, 1, 0, m.position.y, 0, kz, 1, -kz * tr.y0 + m.position.z, 0, 0, 0, 1);
          m.matrixWorldNeedsUpdate = true;
        }
      }
    }
    if (yr) this.vl.instant(now, dt, dx, dz);
    if (!(k._rest && k._rest.idling) || (this.pts && this.pts.visible)) nextCell(k);
  },
  stop() {
    const k = this.k; if (!k) return;
    clearTimeout(this.vlT); if (this.vl) this.vl.stop(); this.vl = null;
    if (this.pts) release(this.pts); this.pts = null;
    if (this.sign) release(this.sign); this.sign = null;
    this.idle();
    k._ovTakeAway("weather");
    if (k._cloud || k._weatherCriterion) { k._cloud = 0; k._weatherCriterion = null; if (k._scen) k._apply(); }
    k._drawNow();
  },
};
