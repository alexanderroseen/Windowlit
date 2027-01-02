



import { connect } from "./astro.js";
import { hhmm, say } from "./lang.js";
import { inNight, sameDay } from "./night-hours.js";
import { tempC, windHome, windMs, windUnit } from "./home-units.js";
import * as sky from "./sky-bodies.js";
import { THREE, nextCell, number, release, direction } from "../overview.js";
import { heightsKey, lee, plantHeights, windMap } from "./plant-heights.js";
import { rayHits } from "./ray-hits.js";
import { anyCleared, clearing, isCleared } from "./yard-surfaces.js";
import { buildWallSnow, clinging } from "./wall-snow.js";

let BOX, roofMap, roofAt;

const H = 3600000, WHITE = new THREE.Color(0xffffff);

const TEST = { sun: ["sunny", 18, 3, 200], rain: ["rainy", 9, 6, 225], snowfall: ["snowy", -3, 3, 0], snowstorm: ["snowy", -7, 12, 315, 19],
  frost: ["clear-night", -5, 1, 90], fog: ["fog", 1, 1, 180], thunder: ["lightning-rainy", 14, 9, 225] };   // thunder has no button: ?sg_vader=thunder
const TEST_SNOW = { snowfall: true, snowstorm: true, sun: false, rain: false, frost: false, thunder: false };
const TEST_MEMORY = { snowstorm: { snowH: 9, b: 315, v: 11, from: Date.now() - 20 * H }, snowfall: { snowH: 4, b: 0, v: 3, from: Date.now() - 5 * H } };
const TRY_OUT = [["now", "Now"], ["sun", "Sun"], ["rain", "Rain"], ["snowfall", "Snowfall"], ["snowstorm", "Snowstorm"], ["frost", "Frost"], ["fog", "Fog"]];
const TEST_NAME = { sun: "sun", rain: "rain", snowfall: "snowfall", snowstorm: "snowstorm", frost: "frost", fog: "fog", thunder: "thunder" };
const DASH = ["north", "northeast", "east", "southeast", "south", "southwest", "west", "northwest"];
const dash = (b) => say(DASH[Math.round((((b % 360) + 360) % 360) / 45) % 8]);
import { moonPhase, precipitation } from "./weather-state.js";

const PHASE_NAME = ["new moon", "waxing crescent", "first quarter", "waxing gibbous", "full moon", "waning gibbous", "last quarter", "waning crescent"];
export const phaseName = (p) => PHASE_NAME[Math.round(p * 8) % 8];

// ---------- lightning ----------
// The sky lights up softly, once in 15 to 45 seconds: far from the three flashes a second of WCAG 2.3.1. The sky and the haze in front of it, no lamp and no shadow.
export const BOLT_MS = 1300, BOLT_GAP = [15e3, 45e3]; const RISE_MS = 300;
const smooth = (t) => t * t * (3 - 2 * t);
/** How much of the light there is, ms after it began: 0 to 1 and back, one single wave. */
export const bolt = (ms) => (ms <= 0 || ms >= BOLT_MS ? 0 : ms < RISE_MS ? smooth(ms / RISE_MS) : smooth(1 - (ms - RISE_MS) / (BOLT_MS - RISE_MS)));
/** Is there thunder, and may the sky light up? Never with reduced motion, on Low, at night in the screensaver, in the house as at night, or in a look or a picture with a sky of its own. */
export function mayFlash(k) {
  const c = k._config || {}, rest = k._rest?.idling ? k._rest : null;
  if (!/^lightning/.test(k._weatherCriterion || "") || !k._scen || k._withoutMotion() || k._q === "low" || k._fn?.limited?.()) return false;
  if (k._nightOn || k._themeForce === "night" || k._fn?.activeOnes?.get?.("idle")?.night?.hidden === false) return false;
  if (k._lookIs || k._pictureMoon || k._dygnGrad || k._visible === false || globalThis.document?.hidden) return false;
  return !rest || (!!rest.drawing?.() && !(c.idle_night !== false && inNight(new Date(), c.idle_nightFrom, c.idle_nightTo)));   // the screensaver: only along with its own pictures, never in a still one
}
export class Lightning {
  constructor(k, random = Math.random) { this.k = k; this.random = random; this.next = this.from = null; this.shown = 1; }
  gap() { return BOLT_GAP[0] + this.random() * (BOLT_GAP[1] - BOLT_GAP[0]); }
  /** Asked right before each picture: how bright the sky is, 1 as usual. */
  level(now) {
    if (!mayFlash(this.k)) { this.next = this.from = null; return (this.shown = 1); }
    this.next ??= now + this.gap();
    if (this.from === null && now >= this.next) { this.from = now; clearTimeout(this.end); this.end = setTimeout(() => { if (this.shown !== 1) this.k._drawNow(); }, BOLT_MS + 200); }   // begins with a picture, never in the middle; and the sky is never left bright when the pictures stop
    if (this.from !== null && now - this.from >= BOLT_MS) { this.from = null; this.next = now + this.gap(); }
    const night = Math.min(1, Math.max(0, this.k._night || 0));
    return (this.shown = this.from === null ? 1 : 1 + bolt(now - this.from) * (0.3 + 4.7 * night));   // a dark sky needs more to be seen at all
  }
  /** The weather is new, or a picture has been drawn: when the next one is needed. The screensaver draws by itself, but not while it rains. */
  after() {
    const k = this.k; if (!mayFlash(k)) { clearTimeout(this.t); this.t = 0; return; } this.hook();
    if (k._rest?.idling && !k._rest.falling?.()) return; if (this.from !== null || this.shown !== 1) return nextCell(k);
    const now = performance.now(); this.next ??= now + this.gap();
    if (!this.t) this.t = setTimeout(() => { this.t = 0; if (mayFlash(k) && (!k._rest?.idling || k._rest.falling?.())) k._drawNow(); }, Math.max(0, this.next - now) + 5);
  }
  hook() {
    const k = this.k, s = k._scen; k._lightning = this; if (k._lightningScene === s) return; k._lightningScene = s; const f = s.onBeforeRender;
    s.onBeforeRender = (...a) => { f?.apply(s, a); const l = k._lightning, v = l ? l.level(performance.now()) : 1; s.backgroundIntensity = v; l?.haze(s.fog, v); };
  }
  /** The ground far away fades into a haze with the colour of the sky at the horizon. The usual view looks down and sees only that, and without it the horizon would be a dark band under a bright sky. */
  haze(fog, v) {
    let h = this.lit;
    if (h && !(h.fog === fog && fog.color.equals(h.now))) { if (h.fog !== fog && h.fog.color.equals(h.now)) h.fog.color.copy(h.was); h = this.lit = null; }   // the weather or the hour gave it a new colour: that one counts
    if (!fog || (v === 1 && !h)) return;
    h ??= { fog, was: fog.color.clone() }; fog.color.copy(h.was); this.lit = null;
    if (v !== 1) { fog.color.multiplyScalar(v); h.now = fog.color.clone(); this.lit = h; }
  }
  stop() { clearTimeout(this.t); clearTimeout(this.end); this.t = 0; this.haze(this.lit?.fog, 1); if (this.k._lightning === this) this.k._lightning = null; if (this.k._scen) this.k._scen.backgroundIntensity = 1; }
}

export function layer(weather, V) { ({ BOX, roofMap, roofAt } = V); return new Layer(weather); }

class Layer {
  constructor(v) {
    this.v = v; this.k = v.k;
    connect(this.k);
    this.mt = document.createElement("span"); this.mt.className = "ovs"; this.mt.setAttribute("aria-live", "polite");
    v.indoor.after(this.mt);
    this.memoryT = 0; this.memoryData = null; this.lightning = new Lightning(this.k);
    if (!TEST[v.testId]) v.testId = null;
    v.tryOut.innerHTML = TRY_OUT.map(([id, n]) => `<button type="button" data-vprov="${id}" aria-pressed="false">${n}</button>`).join("") + `<button type="button" data-vskott aria-pressed="${this.cleared()}" title="Cleared surfaces (driveway, paths, entrance) get no snow or drifts">Cleared surfaces</button>`;
  }



  cleared() { return clearing(); }
  toggleCleared() {
    try { localStorage.setItem("sg_skottat", this.cleared() ? "0" : "1"); } catch (e) {   }
    this.drivSig = null; this.v.update(this.k._hass); this.k._apply();
  }
  clearedName(n) { return isCleared(this.k, n); }


  testStat(id, s) {
    const p = TEST[id]; if (!p) return s;
    return { state: p[0], attributes: Object.assign({}, s && s.attributes, { temperature: p[1], temperature_unit: "°C", wind_speed: p[2], wind_speed_unit: "m/s", wind_bearing: p[3],
      wind_gust_speed: p[4] != null ? p[4] : p[2], cloud_coverage: null }) };
  }

  update(h, id, s) {
    const k = this.k, v = this.v, test = v.testId || null;
    for (const b of v.tryOut.querySelectorAll("[data-vprov]")) b.setAttribute("aria-pressed", String(b.dataset.vprov === (test || "now")));
    const sk = v.tryOut.querySelector("[data-vskott]"); if (sk) { sk.setAttribute("aria-pressed", String(this.cleared())); sk.hidden = !anyCleared(k); sk.style.display = sk.hidden ? "none" : ""; }   // a home without a driveway or a path has nothing to clear
    v.rad.classList.toggle("brattom", !!test);
    if (test) v.openUpTest(true);
    const sp = test ? (TEST_SNOW[test] != null ? TEST_SNOW[test] : null) : null;
    if (sp !== (k._snowTest != null ? k._snowTest : null)) { k._snowTest = sp; k._apply(); }
    const a = (s && s.attributes) || {}, temp = tempC(h, s, a.temperature);
    const wind = v.v ? v.v.wind : 0, by = windMs(h, a, a.wind_gust_speed);
    if (!test && h && id && Date.now() - this.memoryT > 30 * 60000) { this.memoryT = Date.now(); this.memory(h, id); }
    const asks = !test && !this.memoryData && !this.drive && Date.now() < this.asksTo;   // the first drifts wait for the wind of the last days instead of being built twice
    const m = test ? TEST_MEMORY[test] || { snowH: 0, b: Number(a.wind_bearing) || 0, v: wind } : this.memoryData;
    this.frost(Number.isFinite(temp) ? temp : null);
    this.moon();
    if (k._lookPause != null) { this.text(m, test); return; }   // pictures are drawn: their snow is not that of the home, and what lies here is put back after them
    if (!asks) { this.drifts(m, s); this.wallSnow(m, temp); }
    this.yrsno(k._snow_on && !k._withoutMotion() && Math.max(wind, Number.isFinite(by) ? by * 0.8 : 0) >= 8);
    this.text(m, test); this.lightning.after();
  }


  async memory(h, id) {
    if (!h.callWS) return;
    this.asksTo = Date.now() + 10000;
    const end = Date.now(), start = end - 48 * H;
    try {
      const r = await h.callWS({ type: "history/history_during_period", start_time: new Date(start).toISOString(), end_time: new Date(end).toISOString(),
        entity_ids: [id], minimal_response: false, no_attributes: false, significant_changes_only: false });
      const l = (r && r[id]) || []; let snowH = 0, from = null, sx = 0, sz = 0, sv = 0, sd = 0, ax = 0, az = 0;
      const time = (e) => (e.lu != null ? e.lu * 1000 : Date.parse(e.last_updated || e.last_changed));
      let attr = {};
      for (let i = 0; i < l.length; i++) {
        const e = l[i], t0 = Math.max(start, time(e)), t1 = i + 1 < l.length ? time(l[i + 1]) : end, dt = Math.max(0, t1 - t0) / H;
        attr = Object.assign({}, attr, e.a || e.attributes);
        const st = e.s != null ? e.s : e.state, b = Number(attr.wind_bearing), vi = windMs(h, attr);
        if (!Number.isFinite(b) || !Number.isFinite(vi) || !dt) continue;
        const ex = Math.sin(b * Math.PI / 180) * vi * dt, ez = Math.cos(b * Math.PI / 180) * vi * dt;
        ax += ex; az += ez;
        if (precipitation(st) === "snow") { snowH += dt; sx += ex; sz += ez; sv += vi * dt; sd += dt; if (from == null) from = t0; }
      }
      const b = (Math.atan2(snowH >= 0.5 ? sx : ax, snowH >= 0.5 ? sz : az) * 180 / Math.PI + 360) % 360;
      this.memoryData = { snowH, b, v: sd ? sv / sd : 0, from, ok: l.length > 1 };
    } catch (e) { this.memoryData = null; }
    this.asksTo = 0;
    if (this.v.v) this.update(this.k._hassLive || this.k._hass, id, this.v.laterS || null);
  }

  text(m, test) {
    const t = [];
    if (test) t.push(`<b>${say("Trying out {a}", { a: say(TEST_NAME[test]) })}</b> ${say("(not now) – tap Now for the weather right now")}`);
    if (m && m.ok !== false && (m.snowH != null)) {
      if (m.snowH >= 0.5) {
        const f = m.from ? new Date(m.from) : null, today = f && sameDay(f, Date.now());
        t.push(`${say(!f ? "has snowed for about {n} h" : today ? "has snowed for about {n} h since {k}" : "has snowed for about {n} h since yesterday {k}", { n: number(m.snowH, 0), k: f ? hhmm(null, f) : "" })}, ${say("mostly wind from {a}", { a: dash(m.b) })}${m.v ? ` (${number(windHome(this.k._hass, m.v), 0)} ${windUnit(this.k._hass)})` : ""}`);
      } else if (m.ok) t.push(`${say("no snow in the last 48 h")}, ${say("mostly wind from {a}", { a: dash(m.b) })}`);
    }
    if (this.moonIsVisible) t.push(phaseName(this.phase));
    const html = t.length ? "· " + t.join(" · ") : "";
    if (html !== this.html) { this.mt.innerHTML = html; this.html = html; }
  }


  frost(t) {
    const k = this.k, f = t == null ? 0 : Math.round(Math.min(1, Math.max(0, (1 - t) / 6)) * 20) / 20 * 0.55;
    if (f !== (k._frostF || 0)) { k._frostF = f; k._apply(); }
  }



  moon() { this.moonIsVisible = sky.update(this.k).moon; this.phase = moonPhase(); }

  drifts(m, s) {
    const k = this.k;
    if (!k._snow_on || !k._scen) { if (this.drive) this.drive.visible = false; return; }
    let b, st;
    if (m && m.snowH >= 1) { b = m.b; st = Math.min(1, 0.4 + m.snowH / 10); }
    else if (s && precipitation(s.state) === "snow") { b = Number(s.attributes.wind_bearing) || 0; st = 0.4; }
    else { b = m ? m.b : Number(s && s.attributes.wind_bearing) || 0; st = 0.35; }
    const plants = this.plants(), sig = Math.round(b / 15) + "|" + Math.round(st * 10) + "|" + heightsKey(plants);
    if (sig !== this.drivSig) { this.drivSig = sig; this.buildDrifts(b, st, plants); }
    if (this.drive) {
      this.drive.visible = true;
      const mark = k._snow.find((x) => x.m.userData.nameLabel === "mark"); if (mark) this.drive.material.color.copy(mark.m.color).lerp(WHITE, 0.3);
    }
  }

  /** Snow pressed against the walls on the side the wind came from. */
  wallSnow(m, temp) {
    const k = this.k, n = k._snow_on && k._scen && m ? Math.round(clinging(m.snowH, m.v, temp) * 5) / 5 : 0, sig = n ? Math.round(m.b / 15) + "|" + n : "";
    if (sig === this.wallSig && this.wallOf === k._data) return;
    this.wallSig = sig; this.wallOf = k._data; if (this.wall) { release(this.wall); this.wall = null; }
    if (sig) { try { this.wall = buildWallSnow(k, direction(k, (m.b + 180) % 360), n); } catch (e) { console.error("windowlit: snow on the walls", e); } }
    if (k._scen) k._drawNow();
  }

  /** The hedges and plants that stop the wind, where they stand now. */
  plants() {
    const k = this.k, reg = k._plantOn ? k._plantFil : k._alwaysReg;
    return plantHeights(k._data, { plants: reg?.plants, positions: k._plantPos || k._alwaysPos || {}, items: { ...k._data?.planItems, ...k._fmStorage },
      month: k._seasonMonth ? k._seasonMonth() : undefined, at: k._alwaysMode ? (id, x, z) => k._alwaysMode(id, x, z) : null });
  }

  buildDrifts(b, strength, plants = this.plants()) {
    const k = this.k, R = 0.5, W = Math.ceil((BOX.x1 - BOX.x0) / R), D = Math.ceil((BOX.z1 - BOX.z0) / R);
    if (this.drive) { release(this.drive); this.drive = null; }
    const green = plants.length ? windMap(plants, BOX) : null, roof = roofMap(k._data), [ux, uz] = direction(k, (b + 180) % 360), dep = new Float32Array(W * D), STR = [-0.26, 0, 0.26];
    for (let j = 0; j < D; j++) for (let i = 0; i < W; i++) {
      const x = BOX.x0 + (i + 0.5) * R, z = BOX.z0 + (j + 0.5) * R;
      if (roofAt(roof, x, z) > -Infinity) continue;
      let best = 0;
      for (const a of STR) {
        const c = Math.cos(a), sn = Math.sin(a), vx = -(ux * c - uz * sn), vz = -(ux * sn + uz * c);
        for (let d = R; d <= 8; d += R) {
          const hh = roofAt(roof, x + vx * d, z + vz * d); if (hh === -Infinity) continue;
          const L = Math.min(8, 2.5 * Math.max(1, hh));
          if (d < L) best = Math.max(best, Math.pow(1 - d / L, 1.5) * Math.min(1, 0.45 + d * 0.6));
          break;
        }
        if (green) best = Math.max(best, lee(green, x, z, vx, vz));
      }
      dep[j * W + i] = best * 0.45 * strength;
    }
    let sm = dep;
    for (let n = 0; n < 6; n++) {
      const out = new Float32Array(W * D);
      for (let j = 1; j < D - 1; j++) for (let i = 1; i < W - 1; i++) {
        let s = 0; for (let b2 = -1; b2 <= 1; b2++) for (let a2 = -1; a2 <= 1; a2++) s += sm[(j + b2) * W + i + a2];
        out[j * W + i] = s / 9;
      }
      sm = out;
    }
    const mark = [], plowed = new Set(); for (const [n, ms] of Object.entries(k._meshPerName || {})) if (/^(?:mark_|ground_plot)/.test(n)) { mark.push(...ms); if (this.cleared() && this.clearedName(n)) ms.forEach((m) => plowed.add(m)); }
    const g0 = ((k._data.mark && k._data.mark.level) || 0) - 0.04, rc = new THREE.Raycaster(), downward = new THREE.Vector3(0, -1, 0), o = new THREE.Vector3();
    rc.far = 6; const MIN = 0.012, height = new Map(), clr = new Set(), pos = [], colour = [], ind = [];
    const coarse = (i, j) => {
      const q = j * W + i; if (height.has(q)) return height.get(q);
      o.set(BOX.x0 + (i + 0.5) * R, 3, BOX.z0 + (j + 0.5) * R); rc.set(o, downward);
      const here = mark.length ? rayHits(rc, mark)[0] : null, y = mark.length ? (here && !plowed.has(here.object) ? here.point.y : null) : g0;
      if (here && plowed.has(here.object)) clr.add(q); height.set(q, y); return y;
    };

    const F = 2, W2 = (W - 1) * F + 1, idx = new Map();
    const point = (i2, j2) => {
      const q = j2 * W2 + i2; if (idx.has(q)) return idx.get(q);
      const i = Math.min(W - 2, Math.floor(i2 / F)), j = Math.min(D - 2, Math.floor(j2 / F)), u = i2 / F - i, v = j2 / F - j;
      let dj = 0, y = 0, weight = 0;
      const ni = Math.min(W - 1, Math.round(i2 / F)), nj = Math.min(D - 1, Math.round(j2 / F)); coarse(ni, nj); const skott = clr.has(nj * W + ni);
      for (const [a, c2, w] of [[0, 0, (1 - u) * (1 - v)], [1, 0, u * (1 - v)], [0, 1, (1 - u) * v], [1, 1, u * v]]) {
        if (!w) continue;
        const h = coarse(i + a, j + c2); dj += w * (h === null || skott ? 0 : sm[(j + c2) * W + i + a]);
        if (h !== null) { y += w * h; weight += w; }
      }
      pos.push(BOX.x0 + (i2 / F + 0.5) * R, (weight ? y / weight : g0) + dj + 0.02, BOX.z0 + (j2 / F + 0.5) * R);
      const t = Math.max(0, Math.min(1, (dj - MIN) / 0.11)); colour.push(1, 1, 1, t * t * (3 - 2 * t));
      idx.set(q, pos.length / 3 - 1); return pos.length / 3 - 1;
    };
    for (let j = 0; j < D - 1; j++) for (let i = 0; i < W - 1; i++) {
      const q = j * W + i; if (Math.max(sm[q], sm[q + 1], sm[q + W], sm[q + W + 1]) < MIN) continue;
      for (let b3 = 0; b3 < F; b3++) for (let a3 = 0; a3 < F; a3++) {
        const i2 = i * F + a3, j2 = j * F + b3;
        const a = point(i2, j2), b2 = point(i2 + 1, j2), c = point(i2, j2 + 1), d = point(i2 + 1, j2 + 1);
        ind.push(a, c, b2, b2, c, d);
      }
    }
    if (!ind.length) return;
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(colour, 4)); g.setIndex(ind); g.computeVertexNormals();
    const mat = new THREE.MeshLambertMaterial({ color: 0xe6eefa, vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    this.drive = new THREE.Mesh(g, mat); this.drive.name = "vader_drivor"; this.drive.renderOrder = 2;
    this.drive.receiveShadow = !!(k._level && k._level.shadows);
    k._scen.add(this.drive); k._drawNow();
  }


  yrsno(turnedOn) {
    const k = this.k;
    if (!turnedOn) { if (this.yr) { release(this.yr); this.yr = null; } return; }
    if (this.yr) return;
    const n = k._q === "low" ? 250 : 500, p = new Float32Array(n * 3), phase = new Float32Array(n);
    for (let i = 0; i < n; i++) { p.set([BOX.x0 + Math.random() * (BOX.x1 - BOX.x0), Math.random() * 1.4, BOX.z0 + Math.random() * (BOX.z1 - BOX.z0)], i * 3); phase[i] = Math.random() * 6.28; }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(p, 3));
    this.yr = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xf4f8ff, size: 0.06, transparent: true, opacity: 0.55, depthWrite: false }));
    this.yr.name = "vader_yr"; this.yr.frustumCulled = false; this.yr.renderOrder = 7; this.yr.userData.phase = phase;
    this.roof = roofMap(k._data);
    k._scen.add(this.yr); k._drawNow();
  }

  instant(now, dt, dx, dz) {
    if (!this.yr || !dt) return;
    const a = this.yr.geometry.attributes.position.array, phase = this.yr.userData.phase, n = phase.length, t = now / 1000, W = BOX.x1 - BOX.x0, D = BOX.z1 - BOX.z0;
    for (let i = 0; i < n; i++) {
      const j = i * 3, f = phase[i];
      let x = a[j] + (dx * 1.1 + Math.sin(t * 2.3 + f) * 0.6) * dt, y = a[j + 1] + (Math.sin(t * 1.7 + f * 2) * 0.5 - 0.05) * dt, z = a[j + 2] + (dz * 1.1 + Math.cos(t * 2.1 + f) * 0.6) * dt;
      if (x < BOX.x0) x += W; else if (x > BOX.x1) x -= W;
      if (z < BOX.z0) z += D; else if (z > BOX.z1) z -= D;
      const tk = roofAt(this.roof, x, z);
      if (y < 0 || y > 1.8) y = Math.random() * 0.3;
      if (y < tk) y = tk + Math.random() * 0.4;
      a[j] = x; a[j + 1] = y; a[j + 2] = z;
    }
    this.yr.geometry.attributes.position.needsUpdate = true;
  }

  stop() {
    const k = this.k;
    for (const o of [this.drive, this.yr, this.wall]) if (o) release(o);
    if (!(this.k._rest && this.k._rest.idling)) sky.clear(this.k);
    this.drive = this.yr = this.wall = null; this.mt.remove(); this.lightning.stop();
    if (k._frostF || k._snowTest != null) { k._frostF = 0; k._snowTest = null; if (k._scen) k._apply(); }
  }
}
