// N14 (PRODUKT-I52, REGISTER VAD-1–4): väder som lager ovanpå Väder (fn/vader.js) – månen i rätt fas, frost som ökar gradvis
// från +1 till −5 °C, yrsnö i byar, snödrivor i lä efter vinden när det snöat, vädrets minne (48 h historik) och testläget "Prova väder".
// Laddas av vader.js efter starten (dynamisk import) – startvikten påverkas inte. Inget per bildruta utom yrsnön (bara i byar > 8 m/s,
// aldrig vid reducerad rörelse). Drivorna räknas en gång när vind/snö ändras (~10–30 ms), inte per bild.
import { theMoon, moonImage, sunImage, place, connect } from "./astro.js";   // SL-44
import { THREE, number, release, direction } from "../oversikt.js";

let BOX, roofMap, roofAt;   // från vader.js (skickas in – samma modulinstans, ingen statisk import med annan ?v=)

const H = 3600000, WHITE = new THREE.Color(0xffffff);
// testläget: [villkor, temp, vind m/s, vind från (°), byar] – Snöstorm och Snöfall lägger snö på marken, Sol/Regn/Frost tar bort den
const TEST = { sun: ["sunny", 18, 3, 200], rain: ["rainy", 9, 6, 225], snowfall: ["snowy", -3, 3, 0], snowstorm: ["snowy", -7, 12, 315, 19],
  frost: ["clear-night", -5, 1, 90], fog: ["fog", 1, 1, 180] };
const TEST_SNOW = { snowfall: true, snowstorm: true, sun: false, rain: false, frost: false };
const TEST_MEMORY = { snowstorm: { snowH: 9, b: 315, v: 11, from: Date.now() - 20 * H }, snowfall: { snowH: 4, b: 0, v: 3, from: Date.now() - 5 * H } };
const TRY_OUT = [["now", "Nu"], ["sun", "Sol"], ["rain", "Regn"], ["snowfall", "Snöfall"], ["snowstorm", "Snöstorm"], ["frost", "Frost"], ["fog", "Dimma"]];
const TEST_NAME = { sun: "sun", rain: "rain", snowfall: "snöfall", snowstorm: "snöstorm", frost: "frost", fog: "fog" };
const DASH = ["norr", "nordost", "öster", "sydost", "söder", "sydväst", "väster", "nordväst"];
const dash = (b) => DASH[Math.round((((b % 360) + 360) % 360) / 45) % 8];
const SNOWFALL = /^snowy/;

// månens fas 0–1 (0 = ny, 0,5 = full) från en känd nymåne; felet är under en dag, gott nog för bilden
export function manfas(d = new Date()) { const p = ((d.getTime() - Date.UTC(2000, 0, 6, 18, 14)) / 864e5 / 29.530589) % 1; return p < 0 ? p + 1 : p; }
const PHASE_NAME = ["nymåne", "växande skära", "växande halvmåne", "växande måne", "fullmåne", "avtagande måne", "avtagande halvmåne", "avtagande skära"];
export const phaseName = (p) => PHASE_NAME[Math.round(p * 8) % 8];

export function layer(weather, V) { ({ BOX, roofMap, roofAt } = V); return new Layer(weather); }

class Layer {
  constructor(v) {
    this.v = v; this.k = v.k;
    connect(this.k);   // SL-44: månljuset efter månens riktiga läge
    this.mt = document.createElement("span"); this.mt.className = "ovs"; this.mt.setAttribute("aria-live", "polite");
    v.indoor.after(this.mt);
    this.memoryT = 0; this.memoryData = null;
    if (!TEST[v.testId]) v.testId = null;   // okänt värde i ?sg_vader= eller sessionStorage
    v.tryOut.innerHTML = TRY_OUT.map(([id, n]) => `<button type="button" data-vprov="${id}" aria-pressed="false">${n}</button>`).join("");
  }

  // testläget: en låtsad weather-entitet i stället för den riktiga (bara på den här skärmen)
  testStat(id, s) {
    const p = TEST[id]; if (!p) return s;
    return { state: p[0], attributes: Object.assign({}, s && s.attributes, { temperature: p[1], wind_speed: p[2], wind_speed_unit: "m/s", wind_bearing: p[3],
      wind_gust_speed: p[4] != null ? p[4] : p[2], cloud_coverage: null }) };
  }

  update(h, id, s) {
    const k = this.k, v = this.v, test = v.testId || null;
    for (const b of v.tryOut.querySelectorAll("[data-vprov]")) b.setAttribute("aria-pressed", String(b.dataset.vprov === (test || "now")));
    v.rad.classList.toggle("brattom", !!test);
    if (test) v.openUpTest(true);
    const sp = test ? (TEST_SNOW[test] != null ? TEST_SNOW[test] : null) : null;
    if (sp !== (k._snowTest != null ? k._snowTest : null)) { k._snowTest = sp; k._apply(); }
    const a = (s && s.attributes) || {}, temp = Number(a.temperature);
    const wind = v.v ? v.v.wind : 0, by = Number(a.wind_gust_speed) / (/km/.test(a.wind_speed_unit || "km/h") ? 3.6 : 1);
    if (!test && h && id && Date.now() - this.memoryT > 30 * 60000) { this.memoryT = Date.now(); this.memory(h, id); }
    const m = test ? TEST_MEMORY[test] || { snowH: 0, b: Number(a.wind_bearing) || 0, v: wind } : this.memoryData;
    this.frost(Number.isFinite(temp) ? temp : null);
    this.moon();
    this.drifts(m, s);
    this.yrsno(k._snow_on && !k._withoutMotion() && Math.max(wind, Number.isFinite(by) ? by * 0.8 : 0) >= 8);
    this.text(m, test);
  }

  // VAD-4: vädrets minne ur HA:s historik (48 h): timmar med snöfall, vinden under snöfallet, annars den vanligaste vinden
  async memory(h, id) {
    if (!h.callWS) return;
    const end = Date.now(), start = end - 48 * H;
    try {
      const r = await h.callWS({ type: "history/history_during_period", start_time: new Date(start).toISOString(), end_time: new Date(end).toISOString(),
        entity_ids: [id], minimal_response: false, no_attributes: false, significant_changes_only: false });
      const l = (r && r[id]) || []; let snowH = 0, from = null, sx = 0, sz = 0, sv = 0, sd = 0, ax = 0, az = 0;
      const time = (e) => (e.lu != null ? e.lu * 1000 : Date.parse(e.last_updated || e.last_changed));
      let attr = {};
      for (let i = 0; i < l.length; i++) {
        const e = l[i], t0 = Math.max(start, time(e)), t1 = i + 1 < l.length ? time(l[i + 1]) : end, dt = Math.max(0, t1 - t0) / H;
        attr = Object.assign({}, attr, e.a || e.attributes);   // komprimerad historik skickar bara ändrade attribut
        const st = e.s != null ? e.s : e.state, b = Number(attr.wind_bearing), vi = Number(attr.wind_speed) / (/km/.test(attr.wind_speed_unit || "km/h") ? 3.6 : 1);
        if (!Number.isFinite(b) || !Number.isFinite(vi) || !dt) continue;
        const ex = Math.sin(b * Math.PI / 180) * vi * dt, ez = Math.cos(b * Math.PI / 180) * vi * dt;
        ax += ex; az += ez;
        if (SNOWFALL.test(st)) { snowH += dt; sx += ex; sz += ez; sv += vi * dt; sd += dt; if (from == null) from = t0; }
      }
      const b = (Math.atan2(snowH >= 0.5 ? sx : ax, snowH >= 0.5 ? sz : az) * 180 / Math.PI + 360) % 360;
      this.memoryData = { snowH, b, v: sd ? sv / sd : 0, from, ok: l.length > 1 };
    } catch (e) { this.memoryData = null; }
    if (this.v.v) this.update(this.k._hassLive || this.k._hass, id, this.v.laterS || null);
  }

  text(m, test) {
    const k = this.k, t = [];
    if (test) t.push(`<b>Provar ${TEST_NAME[test]}</b> (inte nu) – tryck Nu för vädret just nu`);
    if (m && m.ok !== false && (m.snowH != null)) {
      if (m.snowH >= 0.5) {
        const f = m.from ? new Date(m.from) : null, today = f && f.toDateString() === new Date().toDateString();
        t.push(`har snöat ca ${number(m.snowH, 0)} h${f ? ` sedan ${today ? "" : "i går "}${f.toTimeString().slice(0, 5)}` : ""}, mest vind från ${dash(m.b)}${m.v ? ` (${number(m.v, 0)} m/s)` : ""}`);
      } else if (m.ok) t.push(`ingen snö senaste 48 h, mest vind från ${dash(m.b)}`);
    }
    if (this.moonIsVisible) t.push(phaseName(this.phase));
    const html = t.length ? "· " + t.join(" · ") : "";
    if (html !== this.html) { this.mt.innerHTML = html; this.html = html; }
  }

  // frost: mark och tak dras mot rimfrost, gradvis från +1 °C (inget) till −5 °C (fullt). Bara utan snötäcke.
  frost(t) {
    const k = this.k, f = t == null ? 0 : Math.round(Math.min(1, Math.max(0, (1 - t) / 6)) * 20) / 20 * 0.55;
    if (f !== (k._frostF || 0)) { k._frostF = f; k._apply(); }
  }

  // månen på himlen (SL-44): när den är uppe, det är mörkt och inte mulet. Ljuset sätts av fn/astro.js.
  // samma sol som i skärmsläckaren, i rätt väderstreck och höjd när himlen syns
  sun() {
    const k = this.k, h = k._hassLive || k._hass, s = h && h.states["sun.sun"], a = s && s.attributes;
    const o = 1 - Math.min(1, (k._cloud || 0) / 0.85), up = !!a && s.state === "above_horizon" && o > 0.05 && k._sunDirection && Number.isFinite(+a.azimuth);
    if (!up) { if (this.theSun) this.theSun.visible = false; return; }
    const image = sunImage(+a.elevation);
    if (!this.theSun || this.theSun.userData.image !== image) {
      if (this.theSun) release(this.theSun);
      const t = new THREE.CanvasTexture(image); t.colorSpace = THREE.SRGBColorSpace;
      this.theSun = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
      this.theSun.name = "vader_sol"; this.theSun.renderOrder = -1; this.theSun.userData.image = image; this.theSun.scale.set(36, 36, 1);
      k._scen.add(this.theSun);
    }
    const r = k._sunDirection(0, +a.azimuth), hl = Math.hypot(r.x, r.z) || 1;
    this.theSun.position.set(9 + r.x / hl * 150, 8 + Math.min(45, +a.elevation) * 0.9, -3 + r.z / hl * 150);
    this.theSun.material.opacity = o; this.theSun.visible = true;
  }

  moon() {
    this.sun();
    const k = this.k, cloud = k._cloud || 0, o = Math.min(1, Math.max(0, ((k._night || 0) - 0.35) * 3)) * Math.max(0, 1 - cloud / 0.7);
    const m = theMoon(...place(k._hassLive || k._hass));
    this.moonIsVisible = o > 0.05 && m.height > -0.5;
    if (!this.moonIsVisible) { if (this.sprite) this.sprite.visible = false; return; }
    const image = moonImage(m);
    if (!this.sprite || this.sprite.userData.image !== image) {
      if (this.sprite) release(this.sprite);
      const t = new THREE.CanvasTexture(image); t.colorSpace = THREE.SRGBColorSpace;
      this.sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, fog: false }));
      this.sprite.name = "vader_mane"; this.sprite.renderOrder = -1; this.sprite.userData.image = image;
      this.sprite.scale.set(9, 9, 1);
      k._scen.add(this.sprite);
    }
    const r = k._sunDirection ? k._sunDirection(0, m.az) : { x: 0.6, z: -0.8 }, hl = Math.hypot(r.x, r.z) || 1;
    this.sprite.position.set(9 + r.x / hl * 150, 8 + Math.min(45, m.height) * 0.9, -3 + r.z / hl * 150);   // rätt väderstreck, lågt när månen står lågt
    this.phase = manfas(); this.sprite.material.opacity = o; this.sprite.visible = true;
  }

  // VAD-1: snödrivor i lä. Rutnät 0,5 m: för varje ruta letas uppåt i vinden (tre strålar ±15°) efter ett tak (husets, garagets, förrådets …);
  // drivan är djupast strax bakom hindret och tonar ut efter ca 2,5 × hindrets höjd (högst 8 m). Ytan läggs på marken (strålar mot mark_*).
  drifts(m, s) {
    const k = this.k;
    if (!k._snow_on || !k._scen) { if (this.drive) this.drive.visible = false; return; }
    let b, st;
    if (m && m.snowH >= 1) { b = m.b; st = Math.min(1, 0.4 + m.snowH / 10); }
    else if (s && SNOWFALL.test(s.state)) { b = Number(s.attributes.wind_bearing) || 0; st = 0.4; }
    else { b = m ? m.b : Number(s && s.attributes.wind_bearing) || 0; st = 0.35; }
    const sig = Math.round(b / 15) + "|" + Math.round(st * 10);
    if (sig !== this.drivSig) { this.drivSig = sig; this.buildDrifts(b, st); }
    if (this.drive) {
      this.drive.visible = true;
      const mark = k._snow.find((x) => x.m.userData.nameLabel === "mark"); if (mark) this.drive.material.color.copy(mark.m.color).lerp(WHITE, 0.3);   // nyfallen drivsnö något ljusare än snötäcket
    }
  }

  buildDrifts(b, strength) {
    const k = this.k, R = 0.5, W = Math.ceil((BOX.x1 - BOX.x0) / R), D = Math.ceil((BOX.z1 - BOX.z0) / R);
    if (this.drive) { release(this.drive); this.drive = null; }
    const roof = roofMap(k._data), [ux, uz] = direction(k, (b + 180) % 360), dep = new Float32Array(W * D), STR = [-0.26, 0, 0.26];
    for (let j = 0; j < D; j++) for (let i = 0; i < W; i++) {
      const x = BOX.x0 + (i + 0.5) * R, z = BOX.z0 + (j + 0.5) * R;
      if (roofAt(roof, x, z) > -Infinity) continue;   // under ett tak: ingen driva
      let best = 0;
      for (const a of STR) {
        const c = Math.cos(a), sn = Math.sin(a), vx = -(ux * c - uz * sn), vz = -(ux * sn + uz * c);
        for (let d = R; d <= 8; d += R) {
          const hh = roofAt(roof, x + vx * d, z + vz * d); if (hh === -Infinity) continue;
          const L = Math.min(8, 2.5 * Math.max(1, hh));
          if (d < L) best = Math.max(best, Math.pow(1 - d / L, 1.5) * Math.min(1, 0.45 + d * 0.6));
          break;
        }
      }
      dep[j * W + i] = best * 0.45 * strength;
    }
    let sm = dep;   // SL-20: flera 3×3-utjämningar – runda konturer
    for (let n = 0; n < 6; n++) {
      const out = new Float32Array(W * D);
      for (let j = 1; j < D - 1; j++) for (let i = 1; i < W - 1; i++) {
        let s = 0; for (let b2 = -1; b2 <= 1; b2++) for (let a2 = -1; a2 <= 1; a2++) s += sm[(j + b2) * W + i + a2];
        out[j * W + i] = s / 9;
      }
      sm = out;
    }
    const mark = [], plowed = new Set(); for (const [n, ms] of Object.entries(k._meshPerName || {})) if (/^mark_/.test(n)) { mark.push(...ms); if (/^mark_uppfart/.test(n)) ms.forEach((m) => plowed.add(m)); }   // AX-5b: plogad uppfart (asfalt, kantsten, tröskel) får ingen driva
    const g0 = ((k._data.mark && k._data.mark.level) || 0) - 0.04, rc = new THREE.Raycaster(), downward = new THREE.Vector3(0, -1, 0), o = new THREE.Vector3();
    rc.far = 6; const MIN = 0.012, height = new Map(), pos = [], colour = [], ind = [];
    const coarse = (i, j) => {   // markhöjden i en grov punkt (strålen kostar: en gång per punkt); null = plogad yta eller utanför den ritade marken (där svävade drivan och klipptes i trappsteg)
      const q = j * W + i; if (height.has(q)) return height.get(q);
      o.set(BOX.x0 + (i + 0.5) * R, 3, BOX.z0 + (j + 0.5) * R); rc.set(o, downward);
      const here = mark.length ? rc.intersectObjects(mark, false)[0] : null, y = mark.length ? (here && !plowed.has(here.object) ? here.point.y : null) : g0;
      height.set(q, y); return y;
    };
    // SL-20: ytan ritas på halva rutan (0,25 m), värdena mellan de grova punkterna fylls i jämnt → rundade i stället för taggiga kanter
    const F = 2, W2 = (W - 1) * F + 1, idx = new Map();
    const point = (i2, j2) => {
      const q = j2 * W2 + i2; if (idx.has(q)) return idx.get(q);
      const i = Math.min(W - 2, Math.floor(i2 / F)), j = Math.min(D - 2, Math.floor(j2 / F)), u = i2 / F - i, v = j2 / F - j;
      let dj = 0, y = 0, weight = 0;
      for (const [a, c2, w] of [[0, 0, (1 - u) * (1 - v)], [1, 0, u * (1 - v)], [0, 1, (1 - u) * v], [1, 1, u * v]]) {
        if (!w) continue;
        const h = coarse(i + a, j + c2); dj += w * (h === null ? 0 : sm[(j + c2) * W + i + a]);
        if (h !== null) { y += w * h; weight += w; }
      }
      pos.push(BOX.x0 + (i2 / F + 0.5) * R, (weight ? y / weight : g0) + dj + 0.02, BOX.z0 + (j2 / F + 0.5) * R);
      const t = Math.max(0, Math.min(1, (dj - MIN) / 0.11)); colour.push(1, 1, 1, t * t * (3 - 2 * t));   // tunn snö tonar ut: ingen skarp kant, och trappsteg/gångar skär inte fram som hörn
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
    this.drive = new THREE.Mesh(g, mat); this.drive.name = "vader_drivor"; this.drive.renderOrder = 2;   // före ljuskartan och pölarna (3): utan eget djup ligger lampskenet även på drivan
    this.drive.receiveShadow = !!(k._level && k._level.shadows);
    k._scen.add(this.drive); k._drawNow();
  }

  // VAD-3: yrsnö – snö som virvlar upp från marken i vindens riktning när det blåser byar över 8 m/s och snö ligger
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
      if (y < tk) y = tk + Math.random() * 0.4;   // över taket: yr från taket
      a[j] = x; a[j + 1] = y; a[j + 2] = z;
    }
    this.yr.geometry.attributes.position.needsUpdate = true;
  }

  stop() {
    const k = this.k;
    for (const o of [this.sprite, this.drive, this.yr]) if (o) release(o);
    this.sprite = this.drive = this.yr = null; this.mt.remove();
    if (k._frostF || k._snowTest != null) { k._frostF = 0; k._snowTest = null; if (k._scen) k._apply(); }
  }
}
