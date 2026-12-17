// Väder (PLAN-3D fas 1): regn/snöfall, träd som rör sig i vinden, molnighet som dämpar solen och utetemperaturen på fasaden.
// Källa: weather.* (kortets konfig `vader:`, annars hus.json omgivning.vader, annars första weather.* i HA).
// Animation bara när det regnar/snöar eller blåser > 4 m/s, och aldrig vid reducerad rörelse (då bara text och temperatur).
import { THREE, esc, number, ICON, data, textSign, nextCell, direction, release, coldCell } from "../oversikt.js";

export const CRITERION = { "clear-night": "klart", cloudy: "mulet", exceptional: "ovanligt väder", fog: "dimma", hail: "hagel", lightning: "åska", "lightning-rainy": "åska och regn",
  partlycloudy: "halvklart", pouring: "skyfall", rainy: "regn", snowy: "snöfall", "snowy-rainy": "snöblandat regn", sunny: "sol", windy: "blåsigt", "windy-variant": "blåsigt och molnigt" };
const PRECIPITATION = { rainy: "rain", pouring: "rain", "lightning-rainy": "rain", hail: "rain", snowy: "snow", "snowy-rainy": "snow" };
const CLOUD = { cloudy: 0.9, fog: 0.9, rainy: 0.85, pouring: 0.95, snowy: 0.85, "snowy-rainy": 0.9, "lightning-rainy": 0.95, partlycloudy: 0.45, "windy-variant": 0.6 };
const DASH = ["norr", "nordost", "öster", "sydost", "söder", "sydväst", "väster", "nordväst"];
const COUNT = { low: 1200, medium: 2500, high: 5000 };
const readTest = () => { try { return new URLSearchParams(location.search).get("sg_vader") || sessionStorage.getItem("sg_vader"); } catch (e) { return null; } };
export const BOX = { x0: -30, x1: 48, z0: -36, z1: 30, y0: -0.6, y1: 20 };

// takens höjd per ruta (0,25 m): snö och regn stannar på taket i stället för att falla genom huset (ägaren 2026-12-07, syntes i gåläget).
// Ur modellens takgrupp och allt som heter *tak* (förråd, lekstuga); rummen har minst sin takhöjd även om taket saknas.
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
        if (Math.abs(D) < 1e-6) continue;   // lodrät yta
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

function msWind(v, device) {
  v = Number(v); if (!Number.isFinite(v)) return null;
  return /km/.test(device || "km/h") ? v / 3.6 : /mph/.test(device) ? v * 0.447 : v;
}

export default {
  start(ctx) {
    this.k = ctx.card; this.rad = this.k._ovRow("weather");
    this.tree = this.collectTree();
    this.indoor = document.createElement("span"); this.indoor.className = "ovinne"; this.indoor.style.display = "contents";
    this.source = coldCell(); this.rad.append(this.indoor, this.source);
    this.tryOut = document.createElement("span"); this.tryOut.className = "ovk"; this.tryOut.setAttribute("role", "group"); this.tryOut.setAttribute("aria-label", "Prova väder");
    this.rad.append(this.tryOut); this.openUpTest = this.k._ovFold(this.rad, "Prova väder", this.tryOut);
    this.rad.addEventListener("click", (e) => { const b = e.target.closest("[data-vprov]"); if (b) this.test(b.dataset.vprov); });
    this.testId = readTest(); if (this.testId) this.layer().then(() => this.update(this.k._hass));   // N14 testläget: knapparna fylls i av fn/vaderlager.js
    this.update(this.k._hass);
  },
  entity(h) {
    const c = this.k._config.weather || data(this.k).weather;
    if (c && h.states[c]) return c;
    return Object.keys(h.states).find((e) => e.startsWith("weather.")) || null;
  },
  update(h) {
    if (!h || !h.states || !this.k._scen) return;
    const id = this.entity(h); let s = id && h.states[id];
    if (this.testId && this.vl) s = this.vl.testStat(this.testId, s);
    this.laterS = s;
    if (!s || s.state === "unavailable" || s.state === "unknown") {
      this.indoor.innerHTML = ICON.cloud + '<span class="ovt">Väder: ingen väderinformation just nu.</span>'; this.html = null;
      this.source.assign(h, [{ what: "Väder", id }]);
      this.assign(null); return;
    }
    const a = s.attributes, temp = Number(a.temperature), wind = msWind(a.wind_speed, a.wind_speed_unit), by = msWind(a.wind_gust_speed, a.wind_speed_unit);
    const from = Number.isFinite(Number(a.wind_bearing)) ? DASH[Math.round(((Number(a.wind_bearing) % 360) + 360) % 360 / 45) % 8] : "";
    const parts = [Number.isFinite(temp) ? `<b>Ute ${number(temp)}°</b>` : "<b>Ute</b>", esc(CRITERION[s.state] || s.state)];
    if (wind != null) parts.push(`vind ${number(wind, 0)} m/s${from ? " från " + from : ""}${by != null && by > wind + 2 ? ` <span class="ovs">(byar ${number(by, 0)})</span>` : ""}`);
    const html = ICON.cloud + `<span class="ovt">${parts.join(" · ")}</span>`;
    if (html !== this.html) { this.indoor.innerHTML = html; this.html = html; }
    this.source.assign(h, [{ what: "Ute, väder och vind", id }]);
    this.assign({ criterion: s.state, temp, wind: wind || 0, bearing: Number(a.wind_bearing) || 0, cloud: a.cloud_coverage != null ? Number(a.cloud_coverage) / 100 : CLOUD[s.state] || 0 });
    if (this.vl) this.vl.update(h, id, s);
    else if (!this.vlT) this.vlT = setTimeout(() => this.layer().then(() => this.update(this.k._hass)), 2500);   // månen, frost, drivor och minnet efter starten
  },
  layer() { return (this.vlP ||= import("./vaderlager.js" + new URL(import.meta.url).search).then((m) => (this.vl = this.k ? m.layer(this, { BOX, roofMap, roofAt }) : null))); },
  test(id) {
    this.testId = id === "now" ? null : id;
    try { if (this.testId) sessionStorage.setItem("sg_vader", this.testId); else sessionStorage.removeItem("sg_vader"); } catch (e) { /* privat läge */ }
    this.layer().then(() => this.update(this.k._hass));
  },
  assign(v) {
    const k = this.k, sig = v ? [v.criterion, Math.round(v.temp * 10), Math.round(v.wind), Math.round(v.bearing / 10), Math.round(v.cloud * 20)].join("|") : "";
    if (sig === this.sig) return;
    this.sig = sig; this.v = v;
    const cloud = v ? Math.min(1, Math.max(0, v.cloud)) : 0;
    const want = v ? v.criterion : null;   // N9 L6: ljuskäglor från strålkastare i snö/dimma (fn/ultraljus.js)
    if (cloud !== (k._cloud || 0) || want !== (k._weatherCriterion || null)) { k._cloud = cloud; k._weatherCriterion = want; k._apply(); }
    this.temperature(v && Number.isFinite(v.temp) ? v.temp : null);
    const type = v && !k._withoutMotion() ? PRECIPITATION[v.criterion] || null : null;
    if (type !== this.type) { this.buildPrecipitation(type); this.type = type; }
    if (v) { const r = direction(k, (v.bearing + 180) % 360); this.operation = [r[0] * v.wind, r[1] * v.wind]; }
    this.sway = !!(v && v.wind > 4 && !k._withoutMotion() && this.tree.length);
    if (!this.sway) this.idle();
    this.latest = 0;
    k._drawNow();
  },
  // utetemperaturen som skylt ovanför ytterdörren
  temperature(t) {
    const k = this.k;
    if (t == null) { if (this.sign) this.sign.visible = false; return; }
    if (!this.sign) {
      this.sign = textSign([""], { width: 256, height: 110, scale: 1.5 });
      this.sign.name = "vader_utetemperatur";
      const b = k._itemsBox("ytterdorr"), c = b ? b.getCenter(new THREE.Vector3()) : new THREE.Vector3(6, 1, 8);
      this.sign.position.set(c.x, (b ? b.max.y : 2.1) + 0.9, c.z + 0.3);
      k._scen.add(this.sign);
    }
    this.sign.userData.draw([`${number(t)}°`]);
    this.sign.visible = true;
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
      : new THREE.LineBasicMaterial({ color: 0xb4c6e6, transparent: true, opacity: 0.45, depthWrite: false });
    this.pts = snow ? new THREE.Points(g, m) : new THREE.LineSegments(g, m);
    this.pts.name = snow ? "vader_sno" : "vader_regn"; this.pts.frustumCulled = false; this.pts.renderOrder = 7;
    this.pts.userData = { snow, phase };
    k._scen.add(this.pts);
  },
  // träden: alla nät för trad_<n>_*, med stammens fot som vridpunkt (skjuvning – ingen ny geometri)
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
    const k = this.k, yr = this.vl && this.vl.yr; if (!k._scen || (!this.pts && !this.sway && !yr)) return;
    const dt = this.latest ? Math.min(0.1, (now - this.latest) / 1000) : 0; this.latest = now;
    const [dx, dz] = this.operation || [0, 0];
    if (this.pts && this.pts.visible && dt) {
      const p = this.pts.geometry.attributes.position, a = p.array, { snow, phase } = this.pts.userData, n = phase.length, W = BOX.x1 - BOX.x0, D = BOX.z1 - BOX.z0;
      const slopeDir = snow ? 1.1 : 9, operation = snow ? 0.5 : 0.25, t = now / 1000;
      for (let i = 0; i < n; i++) {
        const j = i * (snow ? 3 : 6);
        let x = a[j] + (dx * operation + (snow ? Math.sin(t * 1.3 + phase[i]) * 0.25 : 0)) * dt, y = a[j + 1] - slopeDir * dt, z = a[j + 2] + (dz * operation + (snow ? Math.cos(t * 1.1 + phase[i]) * 0.25 : 0)) * dt;
        if (y < BOX.y0) y += BOX.y1 - BOX.y0;
        if (x < BOX.x0) x += W; else if (x > BOX.x1) x -= W;
        if (z < BOX.z0) z += D; else if (z > BOX.z1) z -= D;
        if (y < roofAt(this.roof, x, z)) y = BOX.y1 - Math.random() * 2;   // landade på taket (eller blåste in under det): börja om uppifrån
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
          m.matrix.set(1, kx, 0, -kx * tr.y0 + m.position.x, 0, 1, 0, m.position.y, 0, kz, 1, -kz * tr.y0 + m.position.z, 0, 0, 0, 1);   // + läget: kopplade träd kan vara flyttade (_alltidUppdatera)
          m.matrixWorldNeedsUpdate = true;
        }
      }
    }
    if (yr) this.vl.instant(now, dt, dx, dz);
    if (!(k._rest && k._rest.idling) || (this.pts && this.pts.visible)) nextCell(k);   // PREST-1: i vila faller snön i ett eget lager (fn/vilosno.js); träd och yrsnö följer med kamerans 10 bilder/s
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
