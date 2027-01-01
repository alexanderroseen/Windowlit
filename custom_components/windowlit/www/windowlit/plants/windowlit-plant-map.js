

import { HOME_THEMES, wearHome } from "../fn/themes.js";
const EXT = {"x0": -8, "y0": -10, "x1": 35, "y1": 20};
// A file beside this one, in the same version: the card works wherever it is served from.
const here = (f) => new URL("./" + f + new URL(import.meta.url).search, import.meta.url).href;
const PLAN = here("plan.svg");
const FOTO = here("aerial.svg");
const DATA = here("plants.json");
const KLIPP = here("clip.svg");
const TOMT = here("plot-boundary.svg");
const FORE = here("before.svg");
const FLYTTAT = [];
const SKOTSEL = here("care.json");
const SKUGGA = here("shadow.json");
const GEO = {"lat0": 59.33, "lon0": 18.07, "cm": [12.5, 4.5], "co": [0, 0], "rot": 0};
// The sensors from packages/garden_weather.yaml. Other names: weather_sensors in the card, or weatherSensors in the home's plants.json.
const VADER = { state: "sensor.garden_weather_state", rain_7_days: "sensor.rain_last_7_days", rain_30_days: "sensor.rain_last_30_days", rain_next_3_days: "sensor.rain_next_3_days", lowest_48_h: "sensor.lowest_temperature_next_48_h" };
const LAGE = { "Much rain": "Heavy rain", "Dormant": "Winter rest", "Mycket regn": "Heavy rain", "Frostrisk": "Frost risk", "Torrt": "Dry", "Normalt": "Normal", "Vintervila": "Winter rest" };   // also a weather package in Swedish
export function weatherSensors(config, file) {
  const own = { ...(file && file.weatherSensors), ...(config && config.weather_sensors) };
  return Object.fromEntries(Object.entries(VADER).map(([k, e]) => [k, /^[a-z_]+\.[a-z0-9_]+$/.test(own[k]) ? own[k] : e]));
}
const PHOTO_MAX = 3 * 1024 * 1024;
/** "photo" in plants.json: { "file": "bild/aerial.jpg", "box": [x0, y0, x1, y1] }. Nothing when the name or the box is not one to use. */
export function photoOf(file) {
  const p = file && file.photo, b = p && p.box;
  return p && /^bild\/[\w-]+\.(jpe?g|png|webp)$/i.test(p.file) && Array.isArray(b) && b.length === 4 && b.every(Number.isFinite) && b[2] > b[0] && b[3] > b[1] ? { file: p.file, box: b } : null;
}
const MANAD = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const FAST_R = 0.6;
const ZOOM_MAX = 6, MOST = 8, CLOSE = 30;   // px between two markers
const STEG = 0.1, STEG_STOR = 1;
const KAT = {
  "Fruit trees": ["mdi:food-apple", "#a3302a"],
  "Ornamental trees": ["mdi:tree", "#2d6a3e"],
  "Berry bushes": ["mdi:fruit-grapes", "#4b3a8f"],
  "Ornamental shrubs": ["mdi:flower-pollen", "#8a3a6e"],
  "Flowers": ["mdi:flower", "#a04a00"],
  "Other plants": ["mdi:leaf", "#3d5a2a"],
};
// A list that was written in Swedish keeps its words; only the picture and the colour are looked up here.
const SAMMA = { "Fruktträd": "Fruit trees", "Prydnadsträd": "Ornamental trees", "Bärbuskar": "Berry bushes", "Prydnadsbuskar": "Ornamental shrubs", "Blommor": "Flowers", "Övriga växter": "Other plants" };
const ANNAN = ["mdi:sprout", "#4a4f57"];
const look = (k) => KAT[k] || KAT[SAMMA[k]] || ANNAN;
const FALTEN = [
  ["type", "Type", "text", "E.g. Apple, Raspberry, Hydrangea"],
  ["nameLabel", "Name", "text", "Variety name, e.g. Ingrid Marie"],
  ["category", "Category", "select", ""],
  ["planted", "Planted (year)", "year", ""],
  ["heightCm", "Height (cm)", "cm", "Change it after pruning. Leave empty to estimate it from the year."],
  ["widthCm", "Width (cm)", "cm", "Leave empty and the width follows the height."],
  ["latin", "Latin name", "text", ""],
  ["place", "Location", "text", "In your own words, e.g. by the shed door. You set the position on the map by dragging."],
  ["soilSensor", "Soil moisture sensor", "sensor", "Optional"],
  ["minMoisture", "Water below (%)", "text", "Optional, 0 to 100"],
  ["goodToKnow", "Good to know", "area", "Care, pruning, fertilising"],
  ["other", "Other", "area", ""],
];

// A module of the card, in the same version as this file.
const part = (f) => import(new URL("../fn/" + f + new URL(import.meta.url).search, import.meta.url).href);
const fill = (s, v) => (v ? s.replace(/\{(\w+)\}/g, (m, k) => (k in v ? v[k] : m)) : s);

// The home whose plot the map shows, chosen as in the 3D card: the drawn plan when it is used, otherwise the house file. null: there is no home yet.
export async function homeOf(hass) {
  const [P, B, D, F, L] = await Promise.all([import(new URL("./plantdata.js", import.meta.url).href), ...["planbuild.js", "datadir.js", "old-words.js", "lang.js"].map(part)]);
  const plan = await B.readPlan(await P.readKey(hass, B.PLAN_KEY)), c = hass.config || {};
  if (B.planIsUsed(plan)) return B.buildHouseEverything(plan, { lat: c.latitude, lon: c.longitude, neighbourhood: await P.readKey(hass, "sg_grannskap").catch(() => null) });
  const i = await D.info(hass), o = await L.options(hass), own = D.fileUrl(i, "house.json");
  const url = o && /^(\/|https?:\/\/)/.test(o.model_url || "") ? D.currentUrl(i, new URL(o.model_url, location.href).href) : own;
  if (!url) return null;
  let a = await fetch(url); if (!a.ok && own && url !== own) a = await fetch(own);
  if (!a.ok) throw new Error("HTTP " + a.status);
  return F.asNew(await a.json());
}
const ring = (b) => Array.isArray(b) && b.length >= 3 && b.every((p) => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite));
const ends = (p, m) => ({ x0: Math.min(...p.map((q) => q[0])) - m, y0: Math.min(...p.map((q) => q[1])) - m, x1: Math.max(...p.map((q) => q[0])) + m, y1: Math.max(...p.map((q) => q[1])) + m });

class SgVaxterKarta extends HTMLElement {
  setConfig(c) {
    this._config = c || {};
    if (!this.shadowRoot) this._waiting();
    if (this._config.plot || !this._home) this._plot(this._config.plot); else this._fromHome(this._home);
    this._showPlot();
    if (this._hass) this._findHome();
  }
  _showPlot() {
    if (!this.shadowRoot || !this._data) return;
    const q = (k) => this.shadowRoot.querySelector(k);
    this._reach(); q(".plan").src = this._plan; q(".fo").src = this._fotoU; q("#gps").hidden = !this._G;
    this._showLine(); this._showLayers();
    this._matt(); this._rita(); if (this._vald) this._visaInfo(false);
  }
  _showLine() {   // a home without a boundary has no line and no button for it
    const line = this.shadowRoot.querySelector(".tg");
    this.shadowRoot.querySelector("#tomt").hidden = !this._tomtU;
    line.hidden = !this._tomtU || !this._tomt;
    if (this._tomtU) line.src = this._tomtU; else line.removeAttribute("src");
  }
  /** Only what this home has can be shown or hidden. A home of one's own has an aerial photo when its plants.json names one; the ground always stays. */
  _showLayers() {
    if (!this.shadowRoot) return;
    const q = (k) => this.shadowRoot.querySelector(k), mower = this._egen ? this._mowerSpots() : KLIPP;
    q(".fo").hidden = !this._egen && !this._foto; q(".scen").classList.toggle("foto", !!this._foto && (!this._egen || !!this._photo));
    q("#foto").hidden = this._egen && !this._photo; q("#klipp").hidden = !mower;
    q(".kl").hidden = !mower || !this._klipp; if (this._egen && mower) q(".kl").src = mower;
  }
  /** The photo is shown or hidden: in a home of one's own the ground and the plot are drawn again with or without it. */
  _photoShown() {
    if (this._egen && this._photo && this._lastDraw) { this._draw(...this._lastDraw); const q = (k) => this.shadowRoot.querySelector(k); q(".plan").src = this._plan; q(".fo").src = this._fotoU; }
    this._showLayers();
  }
  /** The aerial photo of the home: a picture in the data area, and where it lies in the metres of the plot. Kept in the page as text, as a picture in a picture may not fetch anything. */
  async _readPhoto() {
    const f = photoOf(this._fil), key = f ? JSON.stringify(f) : ""; if (key === (this._photoKey || "") || this._demo()) return;
    this._photoKey = key; let photo = null;
    if (f) try {
      const i = await this._hass.callWS({ type: "windowlit/data_info" }), t = i.files && i.files[f.file]; if (!t) throw new Error(f.file + " is not in the data area");
      const a = await fetch(i.url + f.file + "?v=" + t); if (!a.ok) throw new Error(f.file + ": " + a.status);
      const b = await a.blob(); if (b.size > PHOTO_MAX) throw new Error(f.file + " is larger than 3 MB");
      photo = { box: f.box, src: await new Promise((ok, no) => { const l = new FileReader(); l.onload = () => ok(l.result); l.onerror = no; l.readAsDataURL(b); }) };
    } catch (e) { console.warn("windowlit-plant-map: the aerial photo could not be read", e); if (this._photoKey === key) this._photoKey = null; }   // the map is shown without it; asked again at the next reading
    if (photo && this._photoKey !== key) return;   // another file was read in the meantime
    this._photo = photo; if (this._egen && this._lastDraw) { this._draw(...this._lastDraw); this._showPlot(); }
  }
  /** The places the robot mower goes around, as rings on the map. */
  _mowerSpots() {
    const E = this._E, l = ((this._fil && this._fil.mow_fixed) || []).filter((q) => !(this._bortMitt && this._bortMitt.has(q.join(","))));
    return l.length ? "data:image/svg+xml," + encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='${E.x0} ${E.y0} ${E.x1 - E.x0} ${E.y1 - E.y0}'>${l.map((q) => `<circle cx='${q[0]}' cy='${q[1]}' r='${FAST_R}' fill='#fff' fill-opacity='.12' stroke='#fff' stroke-width='.08'/>`).join("")}</svg>`) : null;
  }
  _demo() { return !!(this._hass && this._hass.demo); }
  // the plot of the home itself: its boundary and rooms, in the same metres as the 3D model
  _fromHome(d) {
    const rooms = (d.room || []).map((x) => (ring(x.poly) ? x.poly : Array.isArray(x.box) && x.box.length === 4 && x.box.every(Number.isFinite) ? [[x.box[0], x.box[1]], [x.box[2], x.box[1]], [x.box[2], x.box[3]], [x.box[0], x.box[3]]] : null)).filter(Boolean);
    const own = ring(d.plotBoundary) ? d.plotBoundary : null, t = d.mark && d.mark.plot;
    const ground = own || (Array.isArray(t) && t.length === 4 && t.every(Number.isFinite) ? [[t[0], t[1]], [t[2], t[3]]] : rooms.length ? Object.values(ends(rooms.flat(), 8)).reduce((l, v, i, a) => (i ? l : [[a[0], a[1]], [a[2], a[3]]]), null) : null);
    if (!ground) { this._ground = null; return this._plot(null); }
    this._ground = { own, rooms, E: ends(ground.concat(rooms.flat()), own ? 3 : 0) };
    this._draw(own, this._withPlants(this._ground.E), rooms);
    const geo = (d.surroundings && d.surroundings.geo) || {}, n = Array.isArray(geo.north) && geo.north.every(Number.isFinite) ? geo.north : [0, -1];
    this._G = Number.isFinite(geo.lat) && Number.isFinite(geo.lon) ? { lat0: geo.lat, lon0: geo.lon, cm: [0, 0], co: [0, 0], rot: Math.atan2(n[0], -n[1]) } : null;
  }
  /** The map of the home reaches the plants that stand on or just outside the line, so that none is cut in half at the edge. */
  _withPlants(E) {
    const M = 2.2, FAR = 15, near = (this._data || []).map((v) => this._plats(v.id)).filter((p) => p && p[0] > E.x0 - FAR && p[0] < E.x1 + FAR && p[1] > E.y0 - FAR && p[1] < E.y1 + FAR);
    if (!near.length) return E;
    const N = ends(near, M); return { x0: Math.min(E.x0, N.x0), y0: Math.min(E.y0, N.y0), x1: Math.max(E.x1, N.x1), y1: Math.max(E.y1, N.y1) };
  }
  _reach() {
    if (!this._ground || !this._data || this._drar || this._tangFore) return;
    const E = this._withPlants(this._ground.E); if (["x0", "y0", "x1", "y1"].every((k) => Math.abs(E[k] - this._E[k]) < 0.01)) return;
    this._draw(this._ground.own, E, this._ground.rooms);
    const q = (k) => this.shadowRoot.querySelector(k); q(".plan").src = this._plan; q(".fo").src = this._fotoU; this._showLine();
  }
  async _findHome() {
    if (this._config?.plot || this._demo() || this._home !== undefined || this._seeking) return;
    this._seeking = true;
    try {
      const d = await homeOf(this._hass); this._home = d;
      if (this._config?.plot || !d) return;
      this._fromHome(d); this._showPlot();
      if (this._data) this._laddaAnalys();
    } catch (e) { console.warn("windowlit-plant-map: the plot of the home could not be read", e); }   // no line is shown; asked again after a reconnect
    finally { this._seeking = false; }
  }

  _plot(pl) {
    // the fictional plot belongs to the demo only: until the home is known, and in a home without a plan, there is bare ground without a line
    if (!pl && this._demo()) { this._E = EXT; this._G = GEO; this._plan = PLAN; this._fotoU = FOTO; this._tomtU = TOMT; this._egen = false; return; }
    if (!pl) { this._draw(null, EXT, []); this._G = null; return; }
    const b = pl.boundary, tal = (x) => typeof x === "number" && isFinite(x);
    if (!Array.isArray(b) || b.length < 3 || !b.every((p) => Array.isArray(p) && p.length === 2 && p.every(tal))) throw new Error("plot.boundary needs at least 3 points: [[x, y], …] in metres");
    const xs = b.map((p) => p[0]), ys = b.map((p) => p[1]), m = 3, e = pl.extent || {};
    const E = { x0: tal(e.x0) ? e.x0 : Math.min(...xs) - m, y0: tal(e.y0) ? e.y0 : Math.min(...ys) - m, x1: tal(e.x1) ? e.x1 : Math.max(...xs) + m, y1: tal(e.y1) ? e.y1 : Math.max(...ys) + m };
    if (!(E.x1 > E.x0 && E.y1 > E.y0)) throw new Error("plot.extent must have x1 > x0 and y1 > y0");
    this._draw(b, E, []);
    this._G = tal(pl.lat) && tal(pl.lon) ? { lat0: pl.lat, lon0: pl.lon, cm: [0, 0], co: [0, 0], rot: ((tal(pl.rotation) ? pl.rotation : 0) * Math.PI) / 180 } : null;
  }
  _draw(b, E, rooms) {
    const svg = (inre) => "data:image/svg+xml," + encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='${E.x0} ${E.y0} ${E.x1 - E.x0} ${E.y1 - E.y0}' width='${(E.x1 - E.x0) * 20}' height='${(E.y1 - E.y0) * 20}'>${inre}</svg>`);
    const line = (p, how) => `<polygon points='${p.map((q) => q.join(",")).join(" ")}' ${how}/>`;
    this._E = E; this._egen = true; this._lastDraw = [b, E, rooms]; const photo = this._foto !== false && this._photo;
    this._plan = svg((b ? line(b, "fill='#2f5a34' fill-opacity='" + (photo ? 0 : 0.35) + "' stroke='#fff' stroke-width='0.12' stroke-dasharray='0.6 0.35'") : "") + rooms.map((p) => line(p, "fill='#d8d2c6' fill-opacity='0.9' stroke='#4a4f57' stroke-width='0.12'")).join(""));
    this._fotoU = svg(`<rect x='${E.x0}' y='${E.y0}' width='${E.x1 - E.x0}' height='${E.y1 - E.y0}' fill='#3d5a2a'/>` + (photo ? `<image x='${photo.box[0]}' y='${photo.box[1]}' width='${photo.box[2] - photo.box[0]}' height='${photo.box[3] - photo.box[1]}' preserveAspectRatio='none' href='${photo.src}'/>` : ""));
    this._tomtU = b ? svg(line(b, "fill='none' stroke='#ffd23c' stroke-width='0.15'")) : null;
  }
  getCardSize() { return 14; }

  async _spraka() {
    try {
      const L = await part("lang.js"), root = this.shadowRoot, st = root.getElementById("stt"), before = this._readText();
      this._L = L;
      if (!(await L.followLanguage(this._hass, root)) || this._english) return;   // English, or no pack for the language: the page is right as it stands
      root.querySelectorAll("img[alt]").forEach((i) => { i.alt = this._tr(i.alt); });
      if (this._data) { if (st.textContent === before || st.textContent === this._read) st.textContent = this._readText(); this._rita(); if (this._vald) this._visaInfo(false); this._vader(); }
    } catch (e) { console.warn("windowlit-plant-map: the language pack could not be read", e); }
  }
  say(s, v) { return this._L ? this._L.t(this._hass, s, v) : fill(s, v); }
  _tr(t) { return t ? this.say(t) : t; }
  _order(a, b) { return this._L ? this._L.byName(a, b) : a < b ? -1 : +(a > b); }   // names as they are shown, in the order of the home's language
  get _english() { return !this._L || this._L.lang(this._hass) === "en"; }
  _dec(x) { return String(x).replace(".", this._english ? "." : ","); }

  set hass(h) {
    const wasAdmin = this._admin();
    if (!h?.states || h.connected === false || h.connection?.connected === false) {
      if (this._offline) return;
      this._offline = true;
      if (!this._hass) return this._waiting();
      this._syncAccess();
      return;
    }
    const forst = !this._hass, reconnected = this._offline;
    this._offline = false;
    this._hass = h; this._lookChanged();
    if (!this._E || (forst && this._demo() && !this._config?.plot)) this._plot(this._config?.plot);
    if (forst) { this._bygg(); this._ladda(); this._spraka(); this._findHome(); return; }
    if (reconnected || wasAdmin !== this._admin()) {
      this._syncAccess();
      if (reconnected) { this._ladda(); this._findHome(); }
    }
    const keyName = Object.values(weatherSensors(this._config, this._fil)).map((e) => (h.states[e] || {}).state).join("|");
    if (keyName !== this._vaderNyckel && this._data) { this._vaderNyckel = keyName; this._vader(); }
  }

  connectedCallback() {
    if (this._resize) this._resize.observe(this.shadowRoot.querySelector(".ruta"));
    if (this._hass && !this._folj && this._D) this._startaFolj();
  }

  async _klippBort(v) {
    const bort = v && typeof v === "object" ? Object.keys(v) : [];
    this._bortMitt = new Set();
    try {
      this._klippSvg ||= await (await fetch(KLIPP)).text();
      let t = this._klippSvg;
      for (const id of bort) t = t.replace(new RegExp(`<polygon data-id='${id.replace(/\W/g, "")}' data-mitt='([^']*)'[^>]*/>`), (_, m) => { this._bortMitt.add(m); return ""; });
      const img = this.shadowRoot.querySelector(".kl");
      if (this._egen) return this._data && this._showLayers();
      if (img) img.src = bort.length ? "data:image/svg+xml," + encodeURIComponent(t) : KLIPP;
    } catch (e) {   }
  }
  disconnectedCallback() {
    this._resize?.disconnect();
    clearTimeout(this._angraT);
    clearTimeout(this._centerTimer);
    clearTimeout(this._shadeT); this._shadeTurn = (this._shadeTurn || 0) + 1;
    for (const id of ["angra", "cen"]) {
      const button = this.shadowRoot?.getElementById(id);
      if (button) button.hidden = true;
    }
    (this._folj || []).forEach(f => f());
    this._folj = null;
    this._gpsStopp();
  }

  _waiting() {
    const root = this.shadowRoot || this.attachShadow({mode:"open"});
    root.innerHTML = '<p role="status">Waiting for Home Assistant. Check the connection and reload the dashboard if this continues.</p>';
  }
  _syncAccess() {
    const root = this.shadowRoot;
    root.getElementById("ny").hidden = !this._admin();
    root.getElementById("las").hidden = !this._admin();
    if (!this._admin() && !this._offline) root.getElementById("lasut").hidden = true;
    if (!this._admin()) {
      if (!this._offline) root.getElementById("dlg")?.close();   // keep typed text through a short connection loss
      if (this._gpsPa) this._gpsStopp();
    }
    this._hjalp();
    this._ritaSnart();
    if (this._offline) this._status("Connection lost. Reconnect to Home Assistant before editing plants.");
  }
  _admin() { return !!(!this._offline && this._hass && this._hass.user && this._hass.user.is_admin); }
  get _red() { return this._admin(); }

  async _ladda() {
    const reload = !!this._data?.length, stale = "Could not refresh the plants. The last loaded plants are shown.";
    try {
      this._D ||= await import(new URL("./plantdata.js", import.meta.url).href);
      const r = await this._D.ladda(this._hass, DATA);
      // the example garden belongs to the demo only, as in the 3D model (loadOwn in plant-registry.js)
      if (r.source === "fil" && !this._demo() && this._D.plantFile && (await this._D.plantFile(this._hass, DATA)) === DATA) { r.fil = null; r.plants = []; }
      if (r.fil || !reload) this._fil = r.fil;
      if (!reload || !r.regFel) { this._reg = r.reg; this._kalla = r.source; this._data = r.plants; }
      if (!reload || !r.posFel) this._pos = r.pos;
      this._readOut = () => this.say(reload && !this._offline && (r.regFel || r.posFel) ? stale : this._offline ? "Connection lost. Reconnect to Home Assistant before editing plants." : r.posFel ? "Could not read the saved positions. Guessed positions are shown." : this._data.length ? (this._data.length === 1 ? "{n} plant." : "{n} plants.") : this._admin() ? "No plants yet. Choose New plant to add one." : "No plants yet. Ask an administrator to add one.", { n: this._data.length });
      this._status(this._read = this._readText());
    } catch (e) {
      if (reload) this._status(stale);
      else { this._data = []; this._pos = {}; this._status("Could not read the plant list. Reload the page."); }
    }
    this._dolda = this._dolda || new Set();
    this._reach(); this._showLayers(); this._ritaSnart();
    this._startaFolj(); this._readPhoto();
    this._laddaAnalys();
  }

  _readText() { return this._readOut ? this._readOut() : ""; }   // the line under the map after a reading

  async _laddaAnalys() {
    try {
      const shadow = await this._D.plantFile(this._hass, SKUGGA);
      const [sk, hk, S] = await Promise.all([fetch(await this._D.plantFile(this._hass, SKOTSEL), { cache: "no-cache" }).then((r) => r.json()), this._egen && shadow === SKUGGA ? null : fetch(shadow).then((r) => r.json()), import(new URL("./plant-sun.js", import.meta.url).href)]);
      this._K ||= await part("plant-climate.js"); this._sk = sk; this._S = S; this._hk = hk ? S.hojdkarta(hk) : null; this._solCache = {}; this._drawn = !hk; this._shadeKey = null;
    } catch (e) { this._sk = this._sk || null; }
    this._vader();
    if (this._vald) this._visaInfo(false);
    this._shadeSoon();
  }

  /** A drawn home has no file with heights: they are worked out here, and again when a plant that gives shade has moved. */
  _shadeSoon() {
    clearTimeout(this._shadeT);
    if (this._drawn && this._home && this._G && this.isConnected) this._shadeT = setTimeout(() => this._shade(), 400);
  }
  /** In short pieces, so that the page never stands still. What is shown is changed once, when everything is ready. */
  async _shade() {
    const turn = (this._shadeTurn = (this._shadeTurn || 0) + 1), late = () => turn !== this._shadeTurn, d = this._home, S = this._S;
    try {
      const [H, R] = await Promise.all([part("plant-heights.js"), part("ground-height.js")]);
      this._items ||= (await this._D.readKey(this._hass, "sg_foremal").catch(() => null)) || {}; if (late()) return;
      const list = H.plantHeights(d, { plants: this._data, positions: this._pos, items: { ...d.planItems, ...this._items }, month: 6, at: (id, x, z) => this._plats(id) || [x, z] });
      const key = list.map((s) => s.id).join() + H.heightsKey(list), same = key === this._shadeKey, pause = S.breather();
      if (same && this._data.every((v) => !this._plats(v.id) || this._solCache[this._solKey(v)])) return;
      const hk = same ? this._hk : await S.shadeMap(d, list, { rise: R.slopes(d) ? (x, z) => R.groundRise(d, x, z) : null, pause }), all = {}; if (late()) return;
      for (const v of this._data) { if (this._plats(v.id)) all[this._solKey(v)] = this._sunAt(hk, v); await pause(); if (late()) return; }
      Object.assign(this, { _hk: hk, _shadeKey: key, _solCache: all }); this._vader();
      if (this._vald && this.shadowRoot.querySelector(".info .fraga")?.hidden !== false) this._visaInfo(false);   // a question that waits for an answer stays
    } catch (e) { console.warn("windowlit-plant-map: the shade of the home could not be worked out", e); }
  }
  _season() { return this._K ? this._K.sunSeason(this._climate()) : undefined; }
  _solKey(v) { const s = this._season(); return [v.id, ...this._plats(v.id), ...(s ? s.months : [])].join(); }
  _sunAt(hk, v) { const p = this._plats(v.id), s = this._season(), r = this._S.soltimmar(hk, this._G, p[0], p[1], undefined, s, v.id); return { ...r, most: Math.max(r.summer, Math.round(this._S.longestDay(this._G, s) * 2) / 2) }; }
  _sol(v) {
    if (!this._plats(v.id) || !this._hk || !this._G) return null;   // where the sun stands is not known before the home is
    return (this._solCache[this._solKey(v)] ||= this._sunAt(this._hk, v));
  }

  _startaFolj() {
    if (!this._D || this._folj || !this.isConnected) return;
    this._folj = [
      this._D.folj(this._hass, this._D.KEY_VAXTER, (v) => { this._reg = v; this._data = this._D.itemList(v, this._fil); this._kalla = v && v.plants ? "ha" : "fil"; this._ritaSnart(); }),
      this._D.folj(this._hass, this._D.KEY_POS, (v) => { this._pos = this._D.rensaPos(v); this._ritaSnart(); }),
      this._D.folj(this._hass, "sg_klipp_bort", (v) => this._klippBort(v)),
      this._D.folj(this._hass, "sg_plant_months", (v) => { this._earlier = this._K.validMonth("earlier", v?.earlier) === true ? v.earlier : 0; this._shadeSoon(); this._vader(); if (this._vald) this._visaInfo(false); }),
    ];
  }

  _ritaSnart() { if (this._drar) { this._vantar = true; return; } this._rita(); if (this._vald) this._visaInfo(false); }

  async _sparaPos(id, p, angraTill) {
    if (!this._admin()) {
      if (angraTill) {
        this._pos = { ...this._pos };
        if (angraTill.finns) this._pos[id] = angraTill.p; else delete this._pos[id];
      }
      this._rita();
      return this._status("Reconnect as an administrator to save plant positions.");
    }
    const fore = angraTill !== undefined ? angraTill : this._sparat(id);
    this._pos = { ...this._pos }; if (p === undefined) delete this._pos[id]; else this._pos[id] = p;
    this._rita();
    try {
      this._pos = await this._D.sparaPos(this._hass, id, p);
      const v = this._v(id), nameLabel = v ? this._namn(v) : id;
      const text = this.say(p === null ? "{a} was removed from the map." : p === undefined ? "{a} is back at the guessed position." : "{a} saved on the map.", { a: nameLabel });
      this._kvitto(text, () => this._sparaPos(id, fore.finns ? fore.p : undefined, this._sparat(id)));
    } catch (e) {
      if (this._pos[id] === p) {
        if (fore.finns) this._pos[id] = fore.p;
        else delete this._pos[id];
      }
      this._status("Could not save the position. Check the connection and try again.");
    }
    this._rita(); this._visaInfo(false);
  }
  _sparat(id) { return { finns: id in this._pos, p: this._pos[id] }; }

  _kvitto(text, angra) {
    const s = this.shadowRoot, st = s.getElementById("stt"), b = s.getElementById("angra");
    st.textContent = text; clearTimeout(this._angraT); s.getElementById("cen").hidden = true;
    if (!angra) { b.hidden = true; return; }
    b.hidden = false; b.onclick = () => { b.hidden = true; angra(); };
    this._angraT = setTimeout(() => { b.hidden = true; }, 12000);
  }

  // In the menu of the 3D card it has the colours of the menu.
  _lookChanged() { if (this._hass && !this._inMenu) wearHome(this, this._hass, this._config); }
  _bygg() {
    const s = this.shadowRoot || this.attachShadow({ mode: "open" });
    let foto = true, klipp = true, tomt = false;
    try { foto = localStorage.getItem("sg_vaxt_foto") !== "0"; const m = localStorage.getItem("sg_vaxt_klipp"); klipp = m ? m === "1" : !this._egen; tomt = localStorage.getItem("sg_vaxt_tomt") === "1"; } catch (e) {}
    this._foto = foto; this._klipp = klipp; this._tomt = tomt;
    s.innerHTML = `<style>
      :host{display:block;padding:8px;box-sizing:border-box;color:var(--primary-text-color);--fk:var(--primary-text-color);--gron:#2d6a3e;--fel:color-mix(in srgb,var(--error-color,#db4437) 60%,var(--primary-text-color));--kant:var(--secondary-text-color,#888)}
      *{box-sizing:border-box}[hidden]{display:none!important}
      .rad{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:8px;align-items:center}
      button.k{font:inherit;font-weight:500;display:inline-flex;align-items:center;gap:6px;min-height:44px;min-width:44px;padding:0 14px;border-radius:12px;border:1px solid var(--kant);background:transparent;color:inherit;cursor:pointer}
      button.k:hover{border-color:var(--primary-text-color)}
      button.k.pri{background:var(--gron);color:var(--gron-text,#fff);border-color:var(--gron);font-weight:600}
      button.k.fara{color:var(--fel);border-color:currentColor}
      button.k[aria-pressed="true"]{border:2px solid var(--primary-text-color);font-weight:600}
      button.k[aria-disabled="true"]{opacity:.55;cursor:not-allowed}
      button:focus-visible,summary:focus-visible,input:focus-visible,select:focus-visible,textarea:focus-visible{outline:3px solid var(--fk);outline-offset:2px}
      .topp{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:8px}.topp input{flex:1 1 10rem;width:auto;min-width:0;border-radius:12px;padding:10px 14px}
      .traff{margin:0 0 12px}
      .yta{container-type:inline-size}.vy{display:grid;gap:12px}.vy>*{min-width:0}
      @container (min-width:820px){.vy{grid-template-columns:minmax(0,1.7fr) minmax(300px,1fr);align-items:start}.karta{position:sticky;top:8px}}
      .kort{background:var(--card-background-color,#222);border-radius:20px;padding:16px;margin:0 0 12px}
      .karta,.info,.lasut,.fraga{scroll-margin:calc(var(--sg-klister,0px) + var(--karta-topp,8px)) 0 12px}.under{margin:8px 0 0}.kort.vik{padding:6px 16px}
      .st{display:flex;flex-wrap:wrap;align-items:center;gap:4px 10px;margin:8px 0 0}.st button{margin:0}
      .st span{flex:1 1 12ch;min-width:0;overflow-wrap:anywhere}
      .hj{margin:0 0 8px;color:var(--secondary-text-color);font-size:0.875rem;line-height:1.45}
      .ruta{position:relative;overflow:auto;touch-action:pan-x pan-y;max-height:66vh;border-radius:20px;background:#3d5a2a;-webkit-overflow-scrolling:touch}
      .ruta.sikta{cursor:crosshair;box-shadow:inset 0 0 0 3px var(--fk)}
      .scen{position:relative;width:100%;margin:0 auto}
      .scen img{position:absolute;inset:0;display:block;width:100%;height:100%;pointer-events:none;user-select:none;-webkit-user-drag:none}
      .scen.foto img.plan{opacity:.75}
      .m{position:absolute;transform:translate(-50%,-50%);width:var(--tr);height:var(--tr);display:flex;align-items:center;justify-content:center;background:none;border:0;padding:0;cursor:pointer;transition:transform .12s}
      .m span{display:flex;align-items:center;justify-content:center;width:var(--pr);height:var(--pr);border-radius:50%;color:#fff;border:2px solid #fff;--mdc-icon-size:var(--ik);box-shadow:0 1px 3px #000a}
      .m.giss span{border-style:dashed}
      .m.flera span{font-weight:700;font-size:calc(var(--pr) * .5);line-height:1;width:calc(var(--pr) * 1.25);height:calc(var(--pr) * 1.25);box-shadow:0 0 0 3px #fff6,0 1px 3px #000a}
      .m:focus-visible{z-index:4;outline:3px solid white;box-shadow:0 0 0 6px #101820}.m.vald{z-index:3}.m.vald span{outline:3px solid #fff;outline-offset:2px;box-shadow:0 0 0 6px #000a}
      .m.ny span{animation:puls 1.2s ease-out 3}
      @keyframes puls{0%{box-shadow:0 0 0 0 #fffc}100%{box-shadow:0 0 0 16px #fff0}}
      .red .m:not(.flera){cursor:grab}.red .m:not(.flera):active{cursor:grabbing}.red .m.vald{touch-action:none}
      .m.drar{transform:translate(-50%,-50%) scale(1.25);z-index:5}
      .bricka{border:2px dashed var(--divider-color,#555);border-radius:12px;padding:8px;margin:0 0 8px}
      .bricka h3{margin:0 0 6px;font-size:0.9375rem}
      .bricka .lista{flex-direction:row;flex-wrap:wrap}
      .chip{touch-action:none;cursor:grab}
      .chip .p,.leg .p,summary .p{display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;border-radius:50%;color:#fff;border:2px solid #fff;--mdc-icon-size:16px;flex:none}
      .chip.vald{outline:3px solid var(--fk);outline-offset:1px}
      .spok{position:fixed;z-index:9999;pointer-events:none;transform:translate(-50%,-50%) scale(1.2);display:flex;align-items:center;gap:6px;padding:4px 10px 4px 4px;border-radius:22px;background:var(--card-background-color,#222);color:var(--primary-text-color);border:2px solid var(--fk);box-shadow:0 6px 18px #0008;font-size:0.875rem}
      .info{border:2px solid var(--primary-text-color)}
      .info h3{margin:0 0 8px;font-size:1.125rem;display:flex;align-items:center;gap:8px}
      .info:focus-visible{outline:3px solid var(--fk);outline-offset:2px}
      .info dl{display:grid;grid-template-columns:fit-content(45%) minmax(0,1fr);gap:4px 12px;margin:0 0 8px}
      .info dt{color:var(--secondary-text-color)}.info dd{margin:0;overflow-wrap:anywhere}
      .fraga{border:2px solid var(--error-color,#db4437);border-radius:10px;padding:10px;margin-top:8px}
      .fraga p{margin:0 0 8px}
      .lager{padding:8px 16px;margin:8px 0 0;columns:14rem;column-gap:16px}
      .lager label{display:flex;align-items:center;gap:10px;min-height:44px;break-inside:avoid;cursor:pointer}
      .lager input{width:22px;height:22px;min-height:0;flex:none;margin:0;accent-color:var(--gron)}.leg{display:contents}
      h3.l{margin:0 0 6px;font-size:1.0625rem}
      .lista{display:flex;flex-direction:column;gap:6px}
      .lista button{text-align:left}.lista>.k:not(.chip){padding:8px 14px}
      details{margin:0}summary{min-height:44px;display:flex;align-items:center;gap:10px;cursor:pointer;font-weight:600;list-style:none}summary::-webkit-details-marker{display:none}
      summary::after{content:"";flex:none;width:8px;height:8px;margin:0 4px 0 auto;border-right:2px solid;border-bottom:2px solid;transform:rotate(45deg)}details[open]>summary::after{transform:rotate(-135deg)}
      .listor details+details{border-top:1px solid var(--divider-color,#555)}details>.lista{padding:0 0 12px}
      .dim{color:var(--secondary-text-color);font-size:0.875rem}
      .flyttat{margin:8px 0;padding:8px 12px;border:1px solid var(--divider-color);border-radius:8px}.flyttat h3{margin:0 0 4px;font-size:1rem}.flyttat ul{margin:0;padding-left:20px;line-height:1.6}
      input,select,textarea{font:inherit;color:inherit;background:var(--card-background-color,#222);border:1px solid var(--secondary-text-color,#888);border-radius:12px;padding:10px;min-height:44px;width:100%}
      textarea{min-height:72px;resize:vertical}
      dialog{border:0;border-radius:16px;padding:0;width:min(560px,calc(100vw - 16px));max-height:calc(100vh - 16px);background:var(--card-background-color,#222);color:var(--primary-text-color);box-shadow:0 12px 40px #000a}
      dialog::backdrop{background:#000a}
      dialog form{display:flex;flex-direction:column;max-height:calc(100vh - 16px)}
      dialog header{padding:16px 16px 4px}dialog h2{margin:0;font-size:1.25rem}
      dialog .krop{padding:8px 16px;overflow:auto;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,13rem),1fr));gap:12px}
      dialog .f{display:flex;flex-direction:column;gap:4px}.f.hel{grid-column:1/-1}
      dialog label{font-weight:600}dialog .h{font-size:0.8125rem;color:var(--secondary-text-color)}
      dialog .fel{color:var(--fel);font-size:0.875rem;font-weight:600}
      dialog [aria-invalid="true"]{border:2px solid var(--fel)}
      dialog footer{display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end;padding:12px 16px 16px;border-top:1px solid var(--divider-color,#555)}
      @media (prefers-reduced-motion:reduce){.m,.m.ny span,.jag i{transition:none;animation:none}}
      .jag{position:absolute;transform:translate(-50%,-50%);pointer-events:none;z-index:4}
      .jag b{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);border-radius:50%;background:#1e88e533;border:2px solid #1e88e5}
      .jag i{position:absolute;left:50%;top:50%;width:18px;height:18px;transform:translate(-50%,-50%);border-radius:50%;background:#1e88e5;border:3px solid #fff;box-shadow:0 0 0 2px #0d47a1;animation:puls 1.6s ease-out infinite}
      .vader details{border-top:1px solid var(--divider-color,#555)}
      .vader h3{margin:0 0 8px;font-size:1.0625rem}
      .vader .tal{display:flex;flex-wrap:wrap;gap:8px 20px;margin:0 0 8px}
      .vader .tal div{display:flex;flex-direction:column}.vader .tal b{font-size:1.25rem}
      .lagt{display:inline-flex;align-items:center;gap:6px;font-weight:700;padding:4px 10px;border-radius:14px;border:2px solid currentColor}
      .rad2{margin:6px 0}.rad2 ul{margin:4px 0 0;padding-left:20px}
      .bed{font-weight:600}
      .lasut{margin:8px 0;overflow-wrap:anywhere}
      .info h4,.lasut h4{margin:12px 0 4px;font-size:0.9375rem}
      ::placeholder{color:var(--secondary-text-color);opacity:1}
      ${HOME_THEMES}
    </style>
    <div class="topp"><input id="sok" type="search" autocomplete="off" aria-label="Search plants" placeholder="Search plants"><button class="k pri" id="ny"><ha-icon icon="mdi:plus" aria-hidden="true"></ha-icon>New plant</button></div>
    <section class="traff kort" aria-live="polite" hidden></section>
    <div class="yta"><div class="vy">
    <div class="karta">
      <div class="bricka" hidden><h3 id="brh"></h3><div class="lista" role="group" aria-labelledby="brh"></div></div>
      <div class="ruta"><div class="scen${foto ? " foto" : ""}">
        <img class="fo" alt="" src="${this._fotoU}" ${foto ? "" : "hidden"}>
        <img class="plan" alt="The plot from above with the house, patio, shed and driveway" src="${this._plan}">
        <img class="kl" alt="" src="${KLIPP}" ${klipp ? "" : "hidden"}>
        <img class="fm" alt="The positions before the tape-measure measurements, dashed" src="${FORE}" hidden>
        <img class="tg" alt="The plot boundary according to the land registry. Striped = outside the plot, with the name of what stands there." ${this._tomtU ? `src="${this._tomtU}"` : ""} ${tomt && this._tomtU ? "" : "hidden"}>
      </div></div>
      <div class="st"><span role="status" aria-live="polite">Reading the plants …</span><button class="k" id="cen" hidden>Centre in the no-go area</button><button class="k" id="angra" hidden>Undo</button></div>
      <div class="rad under">
        <button class="k" id="minus" aria-label="Zoom out">−</button>
        <button class="k" id="plus" aria-label="Zoom in">+</button>
        <button class="k" id="visa" aria-expanded="false" aria-controls="lager">Layers</button>
        <button class="k" id="gps" aria-pressed="false"><ha-icon icon="mdi:crosshairs-gps" aria-hidden="true"></ha-icon>My location</button>
        <button class="k" id="fore" aria-pressed="false" aria-controls="flyttat" ${FLYTTAT.length ? "" : "hidden"}>Before the measurements</button>
      </div>
      <div class="lager kort" id="lager" role="group" aria-label="Layers" hidden>
        <div class="leg"></div>
        <label id="foto"><input type="checkbox" id="foto-on" ${foto ? "checked" : ""}>Aerial photo</label>
        <label id="klipp"><input type="checkbox" id="klipp-on" ${klipp ? "checked" : ""}>Mower map</label>
        <label id="tomt" ${this._tomtU ? "" : "hidden"}><input type="checkbox" id="tomt-on" ${tomt ? "checked" : ""}>Plot boundary</label>
      </div>
      <section id="flyttat" class="flyttat" aria-labelledby="flh" hidden><h3 id="flh">Moved in the latest step (dashed = before)</h3>
        <ul>${FLYTTAT.map(([f, v, id]) => `<li><b>${f}</b>: ${v} <span class="dim">${this.say("(measurements {a})", { a: id })}</span></li>`).join("")}</ul></section>
    </div>
    <div class="sida">
      <div class="info kort" hidden tabindex="-1"></div>
      <section class="vader kort" aria-labelledby="vh" hidden></section>
      <div class="listor kort"></div>
      <div class="kort vik"><details><summary id="hjs">How to move a plant</summary><p class="hj" id="hj"></p></details></div>
      <div class="kort vik"><details id="filer"><summary>Excel and map image</summary>
        <div class="rad"><button class="k" id="ner"><ha-icon icon="mdi:microsoft-excel" aria-hidden="true"></ha-icon>List for Excel</button><button class="k" id="nerkarta"><ha-icon icon="mdi:map-outline" aria-hidden="true"></ha-icon>Map image with numbers</button><button class="k" id="las"><ha-icon icon="mdi:file-upload-outline" aria-hidden="true"></ha-icon>Read a list from Excel</button><input type="file" id="lasfil" accept=".csv,text/csv" aria-label="Read a list from Excel" hidden></div>
        <div class="lasut" id="lasut" role="region" aria-label="Read a list from Excel" tabindex="-1" hidden></div>
        <p class="dim">The map image shows each plant with its number (V012 = 12), the same number as in the plant list.</p></details></div>
    </div></div></div>
    <dialog id="dlg" aria-labelledby="dlgh"><form method="dialog" novalidate>
      <header><h2 id="dlgh">New plant</h2><p class="dim" id="dlgd"></p></header>
      <div class="krop"></div>
      <footer><button class="k" value="avbryt" type="button" id="dlgx">Cancel</button><button class="k pri" id="dlgok" type="submit">Save</button></footer>
    </form></dialog>`;
    s.querySelector(".st span").setAttribute("id", "stt");
    this._zoom = 1; this._pos = {}; this._vald = null; this._sok = "";
    const q = (i) => s.getElementById(i);
    if (!this._admin()) {
      q("ny").hidden = true;
    }
    q("gps").hidden = !this._G;
    this._hjalp();
    q("ny").onclick = () => this._oppnaForm(null);
    q("ner").onclick = () => this._exportera();
    q("las").hidden = !this._admin();
    q("las").onclick = () => q("lasfil").click();
    q("lasfil").onchange = async (e) => { const f = e.target.files[0]; if (f) await this._readList(f); q("lasfil").value = ""; };
    q("nerkarta").onclick = () => this._kartbild();
    q("gps").onclick = () => (this._gpsPa ? this._gpsStopp(true) : this._gpsStart());
    const layer = (id, key, then) => { const i = q(id + "-on"); i.onchange = () => { this["_" + id] = i.checked; try { localStorage.setItem(key, i.checked ? "1" : "0"); } catch (e) {} then(); }; };
    layer("foto", "sg_vaxt_foto", () => this._photoShown()); layer("klipp", "sg_vaxt_klipp", () => this._showLayers()); layer("tomt", "sg_vaxt_tomt", () => this._showLine());
    q("visa").onclick = () => { const open = q("lager").hidden; q("lager").hidden = !open; q("visa").setAttribute("aria-expanded", String(open)); };
    q("fore").onclick = () => {
      const pressedNow = q("fore").getAttribute("aria-pressed") !== "true";
      q("fore").setAttribute("aria-pressed", String(pressedNow)); s.querySelector(".fm").hidden = !pressedNow; q("flyttat").hidden = !pressedNow;
    };
    q("plus").onclick = () => this._zooma(this._zoom * 1.5);
    q("minus").onclick = () => this._zooma(this._zoom / 1.5);
    this._pinch(s.querySelector(".ruta"));
    q("sok").oninput = (e) => { this._sok = e.target.value.trim().toLowerCase(); this._hits(); };
    q("dlgx").onclick = () => q("dlg").close("avbryt");
    s.querySelector("dialog form").addEventListener("submit", (e) => { e.preventDefault(); this._sparaForm(); });
    q("dlg").addEventListener("close", () => { const f = this._formFokus; this._formFokus = null; if (f && f.isConnected) f.focus({ preventScroll: true }); });

    s.querySelector(".bricka").addEventListener("keydown", (e) => {
      if (e.key !== "Escape" || !this._vald) return;
      e.preventDefault(); e.stopPropagation(); this._valj(null, false); this._visaInfo(false); this._status("Nothing selected.");
    });
    s.querySelector(".scen").addEventListener("click", (e) => {
      if (!this._red || !this._vald || this._plats(this._vald) || e.target.closest(".m")) return;
      this._satt(this._vald, this._punkt(e));
    });
    this._resize?.disconnect();
    this._resize = new ResizeObserver(() => this._matt());
    if (this.isConnected) this._resize.observe(s.querySelector(".ruta"));
    this._showLayers();
  }

  _hjalp() {
    const q = (i) => this.shadowRoot.getElementById(i);
    q("hjs").textContent = this._tr(this._admin() ? "How to move a plant" : "Why the plants cannot be moved here");
    q("hj").textContent = this._tr(this._admin() ? "Tap the plant, then drag it to where it stands. It is saved at once and can be undone. With a mouse you can drag it directly. With a keyboard the arrow keys move it 10 cm, 1 m with Shift, and Escape cancels a move that has just started." : "This screen is signed in with an account without administrator rights. Open the page with your own account.");
  }

  _status(t) { this.shadowRoot.getElementById("stt").textContent = t; this.shadowRoot.getElementById("angra").hidden = true; this.shadowRoot.getElementById("cen").hidden = true; }
  _v(id) { return (this._data || []).find((x) => x.id === id); }
  _plats(id) {
    if (id in this._pos) return this._pos[id];
    const v = this._v(id); return v && v.guess ? v.guess : null;
  }
  _gissad(id) { return !(id in this._pos) && !!this._plats(id); }
  _namn(v) { return [this._tr(v.type), v.nameLabel].filter(Boolean).join(" ") || v.id; }
  /** Zooms around the middle of what is seen, or puts the place at (metres) in the middle. */
  /** Two fingers, or Ctrl and the wheel, which is what a pinch on a touchpad sends: what lies between the fingers stays there. One finger moves the map as before. */
  _pinch(r) {
    let from = null, next = null, raf = 0;
    const of = (t) => { const b = r.getBoundingClientRect(), [p, q] = t; return { d: Math.hypot(p.clientX - q.clientX, p.clientY - q.clientY) || 1, x: (p.clientX + q.clientX) / 2 - b.left, y: (p.clientY + q.clientY) / 2 - b.top }; };
    const share = (x, y) => { const s = r.querySelector(".scen"); return [(r.scrollLeft + x - s.offsetLeft) / (s.offsetWidth || 1), (r.scrollTop + y - s.offsetTop) / (s.offsetHeight || 1)]; };
    const go = (z, [u, v], x, y) => { const s = r.querySelector(".scen"); this._zooma(z); r.scrollLeft = u * s.offsetWidth + s.offsetLeft - x; r.scrollTop = v * s.offsetHeight + s.offsetTop - y; };
    r.addEventListener("touchstart", (e) => { from = null; if (e.touches.length !== 2 || this._drar) return; e.preventDefault(); const t = of(e.touches); from = { d: t.d, zoom: this._zoom, at: share(t.x, t.y) }; }, { passive: false });
    r.addEventListener("touchmove", (e) => {
      if (!from || e.touches.length !== 2) return; e.preventDefault(); next = of(e.touches);
      raf ||= requestAnimationFrame(() => { raf = 0; if (from && next) go(from.zoom * next.d / from.d, from.at, next.x, next.y); });
    }, { passive: false });
    for (const n of ["touchend", "touchcancel"]) r.addEventListener(n, (e) => { if (e.touches.length < 2) from = next = null; });
    r.addEventListener("wheel", (e) => { if (!e.ctrlKey) return; e.preventDefault(); const b = r.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top; go(this._zoom * Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) * 0.01), share(x, y), x, y); }, { passive: false });
  }
  _zooma(z, at) {
    const r = this.shadowRoot.querySelector(".ruta"), s = this.shadowRoot.querySelector(".scen"), f = (n, m) => (m ? n / m : 0.5);
    const mid = at ? this._pct(at).map((x) => x / 100) : [f(r.scrollLeft + r.clientWidth / 2 - s.offsetLeft, s.offsetWidth), f(r.scrollTop + r.clientHeight / 2, s.offsetHeight)];
    this._zoom = Math.min(ZOOM_MAX, Math.max(1, z)); this._matt();
    r.scrollLeft = mid[0] * s.offsetWidth - r.clientWidth / 2; r.scrollTop = mid[1] * s.offsetHeight - r.clientHeight / 2;
    for (const [id, end] of [["minus", 1], ["plus", ZOOM_MAX]]) this.shadowRoot.getElementById(id).setAttribute("aria-disabled", String(this._zoom === end));
  }
  /** The whole plot is seen at first, on every screen: as wide as the space, or as high as the window allows. */
  _matt(again) {
    const r = this.shadowRoot.querySelector(".ruta"), s = this.shadowRoot.querySelector(".scen"), form = (this._E.x1 - this._E.x0) / (this._E.y1 - this._E.y0);
    const w = Math.min(r.clientWidth, (globalThis.innerHeight || 800) * 0.66 * form) * this._zoom;
    if (w) {
      s.style.width = w + "px"; s.style.height = w / form + "px"; this._w = w;
      const pr = Math.max(22, Math.min(32, w / 30));
      s.style.setProperty("--pr", pr + "px"); s.style.setProperty("--ik", pr * 0.6 + "px"); s.style.setProperty("--tr", "44px");
    }
    if (!this._data || (this._drar && !again)) return;
    const g = this._groups(), sig = JSON.stringify(g.map((x) => x.l.map((v) => v.id))); if (again || sig !== this._groupSig) { this._groupSig = sig; this._pins(g); }
  }
  /** Plants that would cover each other at this size share one marker: [{ l: plants, p: middle }]. The selected plant and the last zoom step never do. */
  _groups() {
    const out = [], ppm = this._w ? this._w / (this._E.x1 - this._E.x0) : 0, near = ppm && this._zoom < ZOOM_MAX ? CLOSE / ppm : 0;
    for (const v of this._data) {
      const p = this._plats(v.id); if (!p || this._dolda.has(v.category || "Unknown")) continue;
      const g = v.id === this._vald || !near ? null : out.find((x) => !x.alone && Math.hypot(x.p[0] - p[0], x.p[1] - p[1]) < near);
      if (g) { const n = g.l.push(v); g.p = [g.p[0] + (p[0] - g.p[0]) / n, g.p[1] + (p[1] - g.p[1]) / n]; } else out.push({ l: [v], p, alone: v.id === this._vald });
    }
    return out;
  }
  _fast(p) {
    let bast = null, d = FAST_R;
    for (const q of (this._fil && this._fil.mow_fixed) || []) { if (this._bortMitt && this._bortMitt.has(q.join(","))) continue; const e = Math.hypot(q[0] - p[0], q[1] - p[1]); if (e < d) { d = e; bast = q; } }
    return bast ? [bast[0], bast[1]] : null;
  }
  _pct(p) { return [((p[0] - this._E.x0) / (this._E.x1 - this._E.x0)) * 100, ((p[1] - this._E.y0) / (this._E.y1 - this._E.y0)) * 100]; }
  _punkt(e) {
    const b = this.shadowRoot.querySelector(".scen").getBoundingClientRect();
    const k = (v, a, c) => Math.round(Math.min(c, Math.max(a, v)) * 100) / 100;
    return [k(this._E.x0 + ((e.clientX - b.left) / b.width) * (this._E.x1 - this._E.x0), this._E.x0, this._E.x1), k(this._E.y0 + ((e.clientY - b.top) / b.height) * (this._E.y1 - this._E.y0), this._E.y0, this._E.y1)];
  }
  _iKartan(e) {
    const b = this.shadowRoot.querySelector(".ruta").getBoundingClientRect();
    return e.clientX >= b.left && e.clientX <= b.right && e.clientY >= b.top && e.clientY <= b.bottom;
  }
  _satt(id, p) {
    this._nyss = id;
    this._slapp(id, p);
  }

  async _slapp(id, p, fore) {
    await this._sparaPos(id, p, fore);
    const f = (this._klipp || this._egen) && this._fast(p), b = this.shadowRoot.getElementById("cen");
    if (!f || !this._sparat(id).finns || Math.hypot(f[0] - p[0], f[1] - p[1]) < 0.02) return;
    b.hidden = false; b.onclick = () => { b.hidden = true; this._sparaPos(id, f, this._sparat(id)); };
    clearTimeout(this._centerTimer);
    this._centerTimer = setTimeout(() => { b.hidden = true; }, 12000);
  }

  _rita() {
    if (!this.shadowRoot || !this._data) return;
    const s = this.shadowRoot, scen = s.querySelector(".scen");
    s.querySelector(".ruta").classList.toggle("red", this._red);
    s.querySelector(".ruta").classList.toggle("sikta", this._red && !!this._vald && !this._plats(this._vald));
    this._matt(true);
    this._nyss = null;
    this._bricka();
    this._legend();
    this._listor();
    this._hits();
    this._shadeSoon();
  }
  _pins(groups) {
    const s = this.shadowRoot, scen = s.querySelector(".scen"), fokus = s.activeElement && s.activeElement.dataset ? s.activeElement.dataset.id : null;
    scen.querySelectorAll(".m").forEach((m) => m.remove());
    for (const { l, p } of groups) {
      const [px, py] = this._pct(p), m = document.createElement("button"), sp = document.createElement("span"); m.type = "button"; m.style.left = px + "%"; m.style.top = py + "%"; m.appendChild(sp);
      if (l.length > 1) {
        const kinds = new Set(l.map((v) => v.category)); m.className = "m flera"; sp.textContent = l.length; sp.style.background = kinds.size === 1 ? look(l[0].category)[1] : ANNAN[1];
        m.setAttribute("aria-label", this.say("{n} plants close together. Zoom in to see them.", { n: l.length })); m.title = l.map((v) => this._namn(v)).join(", ");
        m.onclick = () => { this._zooma(this._zoom * 2, p); const first = l.map((v) => s.querySelector(`.m[data-id="${v.id}"]`)).find(Boolean) || s.querySelector(".ruta"); first.focus({ preventScroll: true }); };
        scen.appendChild(m); continue;
      }
      const v = l[0], [ik, colour] = look(v.category); m.dataset.id = v.id;
      m.className = "m" + (this._gissad(v.id) ? " giss" : "") + (this._vald === v.id ? " vald" : "") + (this._nyss === v.id ? " ny" : "");
      const nameLabel = this.say(this._gissad(v.id) ? "{a}, {b}, guessed position" : "{a}, {b}", { a: this._namn(v), b: this._tr(v.category || "unknown category") });
      m.setAttribute("aria-label", nameLabel); m.title = nameLabel;
      if (this._vald === v.id) m.setAttribute("aria-current", "true");
      const i = document.createElement("ha-icon"); sp.style.background = colour; i.setAttribute("icon", ik); sp.appendChild(i);
      this._handtag(m, v);
      scen.appendChild(m);
      if (fokus === v.id) m.focus({ preventScroll: true });
    }
  }

  _valj(v, visa = true) {
    this._vald = v ? v.id : null;
    if (v && this._data && this._plats(v.id) && !this.shadowRoot.querySelector(`.m[data-id="${v.id}"]`)) this._matt(true);   // it stood in a group
    this.shadowRoot.querySelectorAll(".m").forEach((x) => { const pressedNow = v && x.dataset.id === v.id; x.classList.toggle("vald", pressedNow); pressedNow ? x.setAttribute("aria-current", "true") : x.removeAttribute("aria-current"); });
    this.shadowRoot.querySelectorAll(".chip").forEach(x => {
      const selected = !!v && x.dataset.id === v.id;
      x.classList.toggle("vald", selected);
      x.setAttribute("aria-pressed", String(selected));
    });
    this.shadowRoot.querySelector(".ruta").classList.toggle("sikta", this._red && !!v && !this._plats(v.id));
    if (visa) this._visaInfo(true);
  }

  _visaInfo(flytta) {
    const s = this.shadowRoot, box = s.querySelector(".info"), v = this._v(this._vald);
    if (!v) { box.hidden = true; return; }
    const focused = box.contains(s.activeElement) ? s.activeElement : null, focusedButton = focused && focused.dataset.g, moved = focused && focused.dataset.earlier;
    const p = this._plats(v.id), [ik, colour] = look(v.category), adm = this._admin();
    const placeState = !p ? "Not placed on the map." : this._gissad(v.id) ? "Guessed – move it if it is wrong." : "Placed on the map.";
    const rad = (t, d) => (d ? `<dt>${t}</dt><dd>${esc(d)}</dd>` : "");
    const k = (id, t, cls = "") => `<button type="button" class="k ${cls}" data-g="${id}">${t}</button>`;
    box.innerHTML = `<h3><span class="p" style="display:inline-flex;width:30px;height:30px;border-radius:50%;align-items:center;justify-content:center;color:#fff;background:${colour};--mdc-icon-size:18px"><ha-icon icon="${ik}" aria-hidden="true"></ha-icon></span>${esc(this._namn(v))}</h3>
      <dl>${rad("Category", v.category)}${rad("Latin", v.latin)}${rad("Planted", v.planted)}${rad("Height (cm)", v.heightCm)}${rad("Width (cm)", v.widthCm)}${rad("Location", v.place)}${rad("Good to know", v.goodToKnow)}${rad("Other", v.other)}${rad("Position", placeState)}${rad("Changed", v.changed)}</dl>
      <div data-watering style="margin:10px 0"></div>${this._infoAnalys(v)}
      ${adm ? `<div class="rad">${k("andra", "Edit details")}${!p ? k("satt", "Place on the map", "pri") : ""}${this._G ? k("hit", "Place where I stand") : ""}${p && !this._gissad(v.id) && v.guess ? k("giss", "Back to the guessed position") : ""}${p ? k("ta", "Remove from the map") : ""}${k("bort", "Delete the plant…", "fara")}</div>` : ""}
      <div class="fraga" hidden></div>`;
    box.hidden = false;
    const slot = box.querySelector("[data-watering]");
    if (slot && !this._offline) part("indoor-plant.js").then(m => {
      if (slot === box.querySelector("[data-watering]")) m.gardenWater(this.homeCard || this, box, v);
    }).catch(() => {});
    box.querySelectorAll("[data-g]").forEach((b) => (b.onclick = () => this._info(b.dataset.g, v)));
    this._placeButtons(box);
    if (focused) ((focusedButton && box.querySelector(`[data-g="${focusedButton}"]`)) || (moved && box.querySelector(`[data-earlier="${moved}"]`)) || box).focus({ preventScroll: true });
    if (flytta) this._status(!this._red ? this._namn(v) : this.say(p ? "{a} – drag or use the arrow keys." : "{a} – drag it onto the map or tap where it stands.", { a: this._namn(v) }));
  }

  /** The care of a plant, in the months of this home. */
  _care(v) {
    const row = this._D && this._D.skotsel(this._sk, v);
    return row && this._K ? this._K.careHere(row, this._climate()) : row;
  }
  _climate() { return this._K.climate(this._hass, this._home, this._earlier); }
  /** A text of the care in the language of the home, with its months moved like the calendar. */
  _months(text, sk, field) {
    const t = this._tr(text);
    if (!t || !this._K) return t;
    const dated = t === text && !this._english ? t : this._K.monthsHere(t, field ? sk : { ...sk, stays: (sk.stays || []).includes(text) ? [t] : [] }, this._climate(), this._english ? "en" : this._L.lang(this._hass), field);
    return this._K.careUnits(this._hass, dated);
  }
  /** Which place the months are worked out for, and the way to move them for somebody who knows better. */
  _placeLine() {
    const c = this._K && this._climate(), p = c && this._K.placeHere(this._hass, c);
    if (!p) return `<p class="dim" style="margin:0">General information for the species in northern Sweden (growing zone V–VI), not for your particular variety. <span>The months and what survives the winter can be different where you live.</span></p>`;
    const where = this.say(p.south ? "The months are worked out for your home at {d}° south, {h} {u} above the sea." : "The months are worked out for your home at {d}° north, {h} {u} above the sea.", { d: this._dec(p.degree), h: p.height, u: p.unit });
    const own = c.earlier > 0 ? "You have moved spring one month earlier." : c.earlier < 0 ? "You have moved spring one month later." : "";
    const k = (n, t) => `<button type="button" class="k" data-earlier="${n}" ${c.earlier === n ? 'aria-disabled="true"' : ""}>${esc(this._tr(t))}</button>`;
    return `<p class="dim" style="margin:0">${esc(where)} ${own ? `${esc(this._tr(own))} ` : ""}<span>General information for the species, not for your particular variety.</span></p>${this._admin() ? `<div class="rad" style="margin-top:6px">${k(1, "Spring comes earlier here")}${k(-1, "Spring comes later here")}</div>` : ""}`;
  }
  _placeButtons(box) { box.querySelectorAll?.("[data-earlier]").forEach((b) => (b.onclick = () => this._moveMonths(+b.dataset.earlier))); }
  async _moveMonths(step) {
    const before = this._earlier || 0, now = Math.max(-1, Math.min(1, before + step));
    if (!this._admin() || now === before) return;
    const show = (n) => { this._earlier = n; this._vader(); if (this._vald) this._visaInfo(false); };
    show(now);
    try { await this._D.saveKey(this._hass, this._K.MONTHS_KEY, { earlier: now }); this._status(now > 0 ? "Spring is one month earlier in the care advice." : now < 0 ? "Spring is one month later in the care advice." : "The care advice follows the place of the home again."); }
    catch (e) { show(before); this._status("The months could not be saved. Check the connection and try again."); }
  }

  _infoAnalys(v) {
    const sk = this._care(v), sol = this._sol(v), rad = (t, d) => (d ? `<dt>${t}</dt><dd>${esc(d)}</dd>` : "");
    let ut = "";
    if (sol) {
      const behov = sk ? sk.solMin : null, season = this._season() || { summer: 6, months: [5, 9] };
      const bed = behov == null ? "" : sol.summer >= behov + 2 ? "Good – more than the species needs." : sol.summer >= behov ? "Enough for the species." : "Less than the species wants – may give a poorer harvest or fewer flowers.";
      ut += `<h4>Sun at the spot</h4><dl>${rad(!season.summer ? "Average over the year" : season.summer === 12 ? "On a December day" : "On a June day", this.say("{h} h direct sun (of {m} possible)", { h: this._dec(sol.summer), m: this._dec(sol.most) }))}${season.summer ? rad(esc(this.say("Average {a}–{b}", { a: this._tr(MANAD[season.months[0] - 1]), b: this._tr(MANAD[season.months.at(-1) - 1]) })), this.say("{h} h per day", { h: this._dec(sol.season) })) : ""}${behov != null ? `<dt>Assessment</dt><dd class="bed">${esc(bed)}${behov ? ` <span>${esc(this.say("(the species wants at least {n} h)", { n: this._dec(behov) }))}</span>` : ""}</dd>` : ""}</dl>
        <p class="dim" style="margin:0">Calculated from the 3D house, the trees and the neighbouring houses. Changes when you move the plant.</p>`;
    }
    if (sk) {
      const m = new Date().getMonth() + 1, nu = (sk.kalender || {})[m] || [];
      ut += `<h4>${esc(this.say("Care ({a})", { a: sk.latin || this._tr(v.type) || "" }))}</h4><dl>${rad("Light needs", sk.sol)}${rad("Soil", sk.jord)}${rad("pH", sk.ph)}${rad("Water", this._K ? this._K.careUnits(this._hass, this._tr(sk.vatten)) : sk.vatten)}${rad("Tolerates wet soil", sk.blott)}${rad("Hardiness", this._K ? this._K.hardinessHere(this._hass, sk, this._climate()) : sk.zon)}${rad("Survives down to", this._K && this._K.lowestHere(this._hass, sk))}${rad("Fertilising", this._months(sk.gods, sk, "gods"))}${rad("Pruning", this._months(sk.beskar, sk, "beskar"))}${rad("Winter", this._months(sk.vinter, sk, "vinter"))}</dl>
        <p style="margin:4px 0"><b>${esc(this.say("In {m}:", { m: this._tr(MANAD[m - 1]) }))}</b> ${nu.length ? esc(nu.map((x) => this._months(x, sk)).join(" · ")) : "nothing special."}</p>
        ${this._placeLine()}`;
    } else if (this._sk) ut += `<p class="dim">${esc(this.say("Care tasks are missing for {a}.", { a: this._tr(v.type) || v.nameLabel }))}</p>`;
    return ut;
  }

  _vader() {
    const box = this.shadowRoot && this.shadowRoot.querySelector(".vader");
    if (!box || !this._hass || !this._data) return;
    const st = (e) => this._hass.states[e], tal = (e) => { const x = st(e); return x && !isNaN(parseFloat(x.state)) ? parseFloat(x.state) : null; };
    const W = weatherSensors(this._config, this._fil), raw = st(W.state) ? st(W.state).state : null, placeState = LAGE[raw] || raw;
    const f = (x, enh) => (x == null ? "–" : this._dec(x) + " " + enh);
    const m = new Date().getMonth() + 1, sk = (v) => this._care(v);
    const ikon = { "Heavy rain": "mdi:weather-pouring", "Frost risk": "mdi:snowflake-alert", "Dry": "mdi:weather-sunny-alert", "Normal": "mdi:sprout", "Winter rest": "mdi:snowflake" }[placeState] || "mdi:sprout";
    const nameLabel = (l) => l.map((v) => this._namn(v)).join(", ");
    let rad = "";
    if (placeState === "Heavy rain") {
      const l = this._data.filter((v) => (sk(v) || {}).blott === "poorly");
      rad = `<div class="rad2"><b>Heavy rain.</b> ${esc(this.say("Species that do not tolerate wet soil: watch for standing water and dig a drainage ditch if needed."))}${l.length ? `<ul><li>${esc(nameLabel(l))}</li></ul>` : ""}</div>`;
    } else if (placeState === "Frost risk") {
      const l = this._data.filter((v) => ((sk(v) || {}).blom || []).includes(m));
      rad = `<div class="rad2"><b>Frost risk.</b> ${esc(this.say("Cover what is blooming now with fleece overnight."))}${l.length ? `<ul><li>${esc(nameLabel(l))}</li></ul>` : ""}</div>`;
    } else if (placeState === "Dry") {
      const yearNo = new Date().getFullYear();
      const l = this._data.filter((v) => /jämn fukt|mycket vatten|even moisture|plenty of water/i.test((sk(v) || {}).vatten || "") || (v.planted && yearNo - +v.planted <= 1));
      rad = `<div class="rad2"><b>Dry.</b> ${esc(this.say("Water thoroughly (better a lot seldom than a little often)."))}${l.length ? `<ul><li>${esc(nameLabel(l))}</li></ul>` : ""}</div>`;
    } else if (placeState === "Winter rest") rad = `<div class="rad2">The garden is resting. Rain and frost warnings apply May–September.</div>`;

    const gora = {};
    for (const v of this._data) for (const a of ((sk(v) || {}).kalender || {})[m] || []) (gora[a] = gora[a] || []).push(v);
    const goraHtml = Object.keys(gora).length
      ? `<details><summary>${esc(this.say("To do in {m} ({n})", { m: this._tr(MANAD[m - 1]), n: Object.keys(gora).length }))}</summary><ul>${Object.entries(gora).map(([a, l]) => `<li><b>${esc(this._months(a, sk(l[0])))}:</b> ${esc(nameLabel(l))}</li>`).join("")}</ul></details>`
      : `<p style="margin:4px 0">${esc(this.say("Nothing special to do in {m}.", { m: this._tr(MANAD[m - 1]) }))}</p>`;

    let solHtml = "";
    if (this._hk && this._sk) {
      const lite = this._data.map((v) => [v, this._sol(v), sk(v)]).filter(([, s, k]) => s && k && s.summer < k.solMin);
      solHtml = `<details><summary>${esc(this.say(!lite.length ? "Sun: all exposed plants get enough" : lite.length === 1 ? "Sun: {n} plant gets less sun than they want" : "Sun: {n} plants get less sun than they want", { n: lite.length }))}</summary>${lite.length ? `<ul>${lite.map(([v, s, k]) => `<li>${esc(this.say("{a}: {h} h, wants {n} h", { a: this._namn(v), h: this._dec(s.summer), n: this._dec(k.solMin) }))}</li>`).join("")}</ul>` : ""}<p class="dim">${{ 6: "Hours of direct sun on a June day, calculated from the 3D house, the trees and the neighbouring houses.", 12: "Hours of direct sun on a December day, calculated from the 3D house, the trees and the neighbouring houses.", 0: "Average hours of direct sun per day over the year, calculated from the 3D house, the trees and the neighbouring houses." }[this._season()?.summer ?? 6]}</p></details>`;
    }
    const values = [["Rain, last 7 days", W.rain_7_days, "mm"], ["Last 30 days", W.rain_30_days, "mm"], ["Forecast, 3 days", W.rain_next_3_days, "mm"], ["Lowest temp, 48 h", W.lowest_48_h, "°C"]].filter(([, e]) => tal(e) != null);   // what is not measured is left out
    box.innerHTML = `<h3 id="vh">${values.length || placeState ? "Weather and care" : "Care"}</h3>
      ${placeState ? `<p style="margin:0 0 8px"><span class="lagt"><ha-icon icon="${ikon}" aria-hidden="true"></ha-icon>${esc(placeState)}</span></p>` : ""}
      ${values.length ? `<div class="tal">${values.map(([t, e, u]) => `<div><span class="dim">${t}</span><b>${f(tal(e), u)}</b></div>`).join("")}</div>` : ""}${rad}${goraHtml}${solHtml}
      ${values.length ? `<p class="dim" style="margin:6px 0 0">The values come from sensors in your Home Assistant.</p>` : ""}`;
    box.hidden = false;
  }

  _gpsKalla() {
    if (navigator.geolocation && window.isSecureContext) return "webb";
    const h = this._hass, person = Object.values(h.states).find((x) => x.entity_id.startsWith("person.") && x.attributes.user_id === h.user.id);
    const kand = person ? [person.attributes.source, ...(person.attributes.device_trackers || [])] : [];
    const tr = kand.find((e) => e && h.states[e] && h.states[e].attributes.latitude != null);
    return tr ? { tracker: tr, notify: "mobile_app_" + tr.split(".")[1] } : null;
  }

  _gpsStart() {
    const k = this._gpsKalla();
    if (!k) return this._status("The position cannot be read here. Open Home Assistant over https (Nabu Casa) or in the app with location sharing on.");
    this._gpsPa = true; this.shadowRoot.getElementById("gps").setAttribute("aria-pressed", "true");
    if (k === "webb") {
      this._gpsW = navigator.geolocation.watchPosition((p) => this._gpsPunkt(p.coords.latitude, p.coords.longitude, p.coords.accuracy),
        (e) => { this._status(e.code === 1 ? "You have not given permission to read the position. Change it in the browser or app settings." : "The position could not be read just now."); this._gpsStopp(); },
        { enableHighAccuracy: true, maximumAge: 0, timeout: 30000 });
    } else {
      this._hass.callService("notify", k.notify, { message: "request_location_update" }, undefined, false).catch(() => { if (this._gpsPa) this._status("The position could not be read just now."); });   // a no is told; what the phone last said is still shown
      const las = () => { const s = this._hass.states[k.tracker]; if (s) this._gpsPunkt(s.attributes.latitude, s.attributes.longitude, s.attributes.gps_accuracy || 50, true); };
      las(); this._gpsT = setInterval(las, 3000);
      this._status("Reading the position from the Home Assistant app …");
    }
  }

  _gpsStopp(anv) {
    if (this._gpsW != null) navigator.geolocation.clearWatch(this._gpsW);
    clearInterval(this._gpsT); this._gpsW = null; this._gpsT = null; this._gpsPa = false; this._gpsSen = null;
    const b = this.shadowRoot && this.shadowRoot.getElementById("gps"); if (b) b.setAttribute("aria-pressed", "false");
    const d = this.shadowRoot && this.shadowRoot.querySelector(".jag"); if (d) d.remove();
    if (anv) this._status("The position is no longer shown.");
  }

  _gpsPunkt(lat, lon, acc, app) {
    const p = this._D.franLatLon(this._G, lat, lon);
    this._gpsSen = { p, acc, t: Date.now(), app };
    (this._gpsLyss || []).forEach((f) => f(this._gpsSen));
    const s = this.shadowRoot, scen = s.querySelector(".scen");
    let d = s.querySelector(".jag");
    if (!d) { d = document.createElement("div"); d.className = "jag"; d.setAttribute("aria-hidden", "true"); d.innerHTML = "<b></b><i></i>"; scen.appendChild(d); }
    const [px, py] = this._pct(p); d.style.left = px + "%"; d.style.top = py + "%";
    const w = scen.getBoundingClientRect().width / (this._E.x1 - this._E.x0) * acc * 2;
    d.querySelector("b").style.width = d.querySelector("b").style.height = Math.max(20, w) + "px";
    const utanfor = p[0] < this._E.x0 - 5 || p[0] > this._E.x1 + 5 || p[1] < this._E.y0 - 5 || p[1] > this._E.y1 + 5;
    if (!this._mater) this._status(this.say(utanfor ? "You are outside the map (±{n} m)." : app ? "You are here (±{n} m, from the app)." : "You are here (±{n} m).", { n: Math.round(acc) }));
  }

  async _placeraHar(v) {
    if (this._mater) return;
    const varPa = this._gpsPa;
    if (!this._gpsPa) this._gpsStart();
    if (!this._gpsPa) return;
    this._mater = true;
    const mat = [], slut = Date.now() + 20000;
    const ok = await new Promise((klar) => {
      const f = (g) => {
        if (g.app && mat.length && mat[mat.length - 1].t === g.t) return;
        mat.push(g);
        const goodToKnow = mat.filter((x) => x.acc <= 6).length, bast = Math.min(...mat.map((x) => x.acc));
        this._status(this.say("Measuring position … ±{a} m ({n} measurements). Stand still.", { a: Math.round(bast), n: mat.length }));
        if (goodToKnow >= 8) klar(true);
      };
      this._gpsLyss = [f]; if (this._gpsSen) f(this._gpsSen);
      const t = setInterval(() => { if (Date.now() > slut) { clearInterval(t); klar(mat.length > 0); } else if (!this._gpsPa) { clearInterval(t); klar(false); } }, 500);
    });
    this._gpsLyss = []; this._mater = false;
    if (!varPa) this._gpsStopp();
    if (!ok) return this._status("Got no position. Go out into the open and try again, or drag the plant by hand.");
    const vikt = mat.map((x) => 1 / Math.max(1, x.acc) ** 2), sum = vikt.reduce((a, b) => a + b, 0);
    const p = [0, 1].map((i) => Math.round((mat.reduce((a, x, k) => a + x.p[i] * vikt[k], 0) / sum) * 100) / 100);
    const acc = Math.min(...mat.map((x) => x.acc));
    if (p[0] < this._E.x0 || p[0] > this._E.x1 || p[1] < this._E.y0 || p[1] > this._E.y1) return this._status(this.say("The position ends up outside the plot (±{n} m). Place the plant by hand instead.", { n: Math.round(acc) }));
    await this._sparaPos(v.id, p);
    this._status(this.say(acc > 5 ? "{a} placed where you stand (±{n} m). Uncertain position – drag it into place if needed." : "{a} placed where you stand (±{n} m).", { a: this._namn(v), n: Math.round(acc) }));
  }

  _info(g, v) {
    if (g === "hit") return this._placeraHar(v);
    if (g === "andra") return this._oppnaForm(v);
    if (g === "satt") {
      this._rita(); this._valj(v, false);
      this._status(this.say("{a}: drag it in from the box above the map, or tap the map where it stands.", { a: this._namn(v) }));
      const c = this.shadowRoot.querySelector(`.chip[data-id="${v.id}"]`); if (c) c.focus();
      return;
    }
    if (g === "giss") return this._sparaPos(v.id, undefined);
    if (g === "ta") return this._sparaPos(v.id, null);
    if (g === "bort") {
      const f = this.shadowRoot.querySelector(".info .fraga");
      f.hidden = false;
      f.innerHTML = `<p><b>${esc(this.say("Remove {a}?", { a: this._namn(v) }))}</b> It disappears from the map, 3D and the list. You can undo right afterwards.</p>
        <div class="rad"><button type="button" class="k fara" data-j>Yes, delete</button><button type="button" class="k" data-n>Cancel</button></div>`;
      f.querySelector("[data-n]").onclick = () => { f.hidden = true; this.shadowRoot.querySelector('[data-g="bort"]').focus(); };
      f.querySelector("[data-j]").onclick = async () => {
        try {
          await this._D.taBortVaxt(this._hass, v.id);
          this._valj(null, false); this.shadowRoot.querySelector(".info").hidden = true; this.shadowRoot.getElementById("ny").focus();
          this._kvitto(this.say("{a} has been removed.", { a: this._namn(v) }), async () => { try { await this._D.taBortVaxt(this._hass, v.id, true); this._status(this.say("{a} is back.", { a: this._namn(v) })); } catch (e) { this._status("Could not undo."); } });
        } catch (e) { this._status("Could not delete the plant. Try again."); }
      };
      f.querySelector("[data-n]").focus();
    }
  }

  _oppnaForm(v) {
    if (!this._admin()) return this._status("Only an administrator can add and edit plants.");
    const s = this.shadowRoot, d = s.getElementById("dlg"), krop = d.querySelector(".krop");
    this._formV = v; this._formFokus = s.activeElement;
    s.getElementById("dlgh").textContent = v ? this.say("Change {a}", { a: this._namn(v) }) : "New plant";
    s.getElementById("dlgd").textContent = v ? "" : "Fill in what you know – you can add the rest later. After saving, drag the plant to its place on the map.";
    s.getElementById("dlgok").textContent = v ? "Save" : "Save and place";
    const typer = [...new Set(this._data.map((x) => x.type).filter(Boolean))].sort((a, b) => this._order(this._tr(a), this._tr(b)));
    const katt = [...new Set([...Object.keys(KAT), ...this._data.map((x) => x.category).filter(Boolean)])];
    const S = this._hass?.states || {}, soil = Object.keys(S).filter((id) => id.startsWith("plant.") || (id.startsWith("sensor.") && S[id].attributes?.device_class === "moisture"));
    if (v?.soilSensor && !soil.includes(v.soilSensor)) soil.push(v.soilSensor);   // a sensor that is away stays chosen
    const soilName = (id) => S[id]?.attributes?.friendly_name || id;
    soil.sort((a, b) => this._order(soilName(a), soilName(b)));
    const yearNo = new Date().getFullYear();
    krop.innerHTML = FALTEN.map(([k, l, t, h]) => {
      const val = v ? v[k] || "" : k === "planted" ? String(yearNo) : "";
      const hid = h ? ` aria-describedby="h-${k}"` : "";
      const kraver = k === "category" ? " required" : "";
      let f;
      if (t === "select") f = `<select id="f-${k}" name="${k}"${kraver}><option value="">Choose a category</option>${katt.map((x) => `<option value="${esc(x)}"${x === val ? " selected" : ""}>${esc(x)}</option>`).join("")}</select>`;
      else if (t === "sensor") f = `<select id="f-${k}" name="${k}"${hid}><option value="">No sensor</option>${soil.map((x) => `<option value="${esc(x)}"${x === val ? " selected" : ""}>${esc(soilName(x))}</option>`).join("")}</select>`;
      else if (t === "area") f = `<textarea id="f-${k}" name="${k}"${hid}>${esc(val)}</textarea>`;
      else if (t === "year") f = `<input id="f-${k}" name="${k}" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" autocomplete="off" value="${esc(val)}">`;
      else if (t === "cm") f = `<input id="f-${k}" name="${k}" inputmode="numeric" maxlength="7" autocomplete="off"${hid} value="${esc(val)}">`;
      else f = `<input id="f-${k}" name="${k}" autocomplete="off"${k === "type" ? ' list="typer"' : ""}${hid} value="${esc(val)}">`;
      const hel = t === "area" || k === "place" ? " hel" : "";
      return `<div class="f${hel}"><label for="f-${k}">${l}${kraver ? " *" : ""}</label>${f}${h ? `<span class="h" id="h-${k}">${h}</span>` : ""}<span class="fel" id="e-${k}" role="alert" hidden></span></div>`;
    }).join("") + `<datalist id="typer">${typer.map((t) => `<option value="${esc(t)}">`).join("")}</datalist><p class="dim f hel" style="margin:0">* required, and a name or a type.</p>`;
    d.showModal();
    krop.querySelector(v ? "#f-nameLabel" : "#f-type").focus();
  }

  async _sparaForm() {
    if (!this._admin()) return this._status("Reconnect as an administrator to edit plants.");
    const s = this.shadowRoot, d = s.getElementById("dlg"), ok = s.getElementById("dlgok");
    if (ok.getAttribute("aria-disabled") === "true") return;
    const val = {}; for (const [k] of FALTEN) val[k] = s.getElementById("f-" + k).value.trim();
    const fel = {};
    if (val.minMoisture && !/^(100|[1-9]?\d)$/.test(val.minMoisture)) fel.minMoisture = "Enter a whole number from 0 to 100.";
    if (!val.nameLabel && !val.type) fel.nameLabel = "Enter a name or a type.";
    if (!val.category) fel.category = "Choose a category.";
    if (val.planted && !/^\d{4}$/.test(val.planted)) fel.planted = "Enter the year with four digits, e.g. 2026.";
    for (const k of ["heightCm", "widthCm"]) if (val[k]) { const n = val[k].replace(/\s*cm$/i, ""); if (/^\d{1,4}$/.test(n) && +n >= 1 && +n <= 4000) val[k] = String(+n); else fel[k] = "Enter whole centimetres, e.g. 250."; }
    for (const [k] of FALTEN) {
      const e = s.getElementById("e-" + k), f = s.getElementById("f-" + k);
      e.hidden = !fel[k]; e.textContent = fel[k] || "";
      const besk = [fel[k] ? "e-" + k : "", s.getElementById("h-" + k) ? "h-" + k : ""].filter(Boolean).join(" ");
      if (fel[k]) f.setAttribute("aria-invalid", "true"); else f.removeAttribute("aria-invalid");
      if (besk) f.setAttribute("aria-describedby", besk); else f.removeAttribute("aria-describedby");
    }
    const forsta = FALTEN.find(([k]) => fel[k]);
    if (forsta) { s.getElementById("f-" + forsta[0]).focus(); return; }
    ok.setAttribute("aria-busy", "true"); ok.setAttribute("aria-disabled", "true");
    try {
      const v = this._formV, id = await this._D.sparaVaxt(this._hass, { ...(v ? { id: v.id } : {}), ...val }, this._fil, v && { ...v });
      if (!v) this._formFokus = null;
      d.close("ok");

      const i = this._data.findIndex((x) => x.id === id), edited = v && i >= 0 ? Object.fromEntries(Object.entries(val).filter(([k, x]) => (v[k] || "") !== x)) : val;   // the rest can have been changed on another screen
      const post = { ...this._data[i], id, ...edited, changed: this._tr("now") };
      if (i >= 0) this._data[i] = post; else this._data.push(post);
      if (!v) {
        this._rita(); this._valj(this._v(id), false);
        this._status(this.say("{a} is saved. Drag it onto the map, or tap where it is.", { a: this._namn(post) }));
        const c = s.querySelector(`.chip[data-id="${id}"]`);
        if (c) { c.scrollIntoView({ block: "nearest" }); c.focus({ preventScroll: true }); }
      } else { this._rita(); this._valj(this._v(id)); this._status(this.say("{a} is saved.", { a: this._namn(post) })); }
    } catch (e) {
      const fe = s.getElementById("e-other"); fe.hidden = false; fe.textContent = "Could not save. Check the connection and try again.";
    } finally { ok.removeAttribute("aria-busy"); ok.removeAttribute("aria-disabled"); }
  }

  _handtag(m, v) {
    let start = null, flyttad = false;
    m.onclick = () => { if (!this._red || this._vald !== v.id) this._valj(v); else if (!flyttad) this._visaInfo(false); };
    m.addEventListener("pointerdown", (e) => { if (!this._red || e.button > 0 || (e.pointerType === "touch" && this._vald !== v.id)) return; e.preventDefault(); this._valj(v, false); this._drar = true;   // a finger that scrolls the page moves no plant
      start = [e.clientX, e.clientY]; flyttad = false; m.setPointerCapture(e.pointerId); m.focus({ preventScroll: true }); });
    m.addEventListener("pointermove", (e) => {
      if (!start || (!flyttad && Math.hypot(e.clientX - start[0], e.clientY - start[1]) < (e.pointerType === "touch" ? 10 : 5))) return;
      flyttad = true; m.classList.add("drar"); const p = this._punkt(e), [px, py] = this._pct(p); m.style.left = px + "%"; m.style.top = py + "%"; m._p = p;
    });
    const slut = (avbryt) => {
      if (!start) return; start = null; this._drar = false; m.classList.remove("drar");
      if (!flyttad || avbryt) { if (this._vantar || avbryt) { this._vantar = false; this._rita(); } this._visaInfo(false); return; }
      this._vantar = false;
      const fore = this._sparat(v.id);
      this._slapp(v.id, m._p, fore);
    };
    m.addEventListener("pointerup", () => slut(false)); m.addEventListener("pointercancel", () => slut(true));
    m.addEventListener("focus", () => { if (this._red && this._vald !== v.id) this._valj(v, false); });
    m.addEventListener("keydown", (e) => {
      const steg = e.shiftKey ? STEG_STOR : STEG, st = { ArrowLeft: [-steg, 0], ArrowRight: [steg, 0], ArrowUp: [0, -steg], ArrowDown: [0, steg] }[e.key];
      if (e.key === "Escape" && this._red && this._tangFore) {
        e.preventDefault(); e.stopPropagation(); clearTimeout(this._t);
        const f = this._tangFore; this._tangFore = null; this._pos = { ...this._pos }; if (f.finns) this._pos[v.id] = f.p; else delete this._pos[v.id];
        this._rita(); return this._status(this.say("{a}: the move was cancelled.", { a: this._namn(v) }));
      }
      if (!this._red || !st) return;
      e.preventDefault(); const p = this._plats(v.id);
      if (!this._tangFore) this._tangFore = this._sparat(v.id);
      const r = (x) => Math.round(x * 100) / 100;
      const fresh = [r(Math.min(this._E.x1, Math.max(this._E.x0, p[0] + st[0]))), r(Math.min(this._E.y1, Math.max(this._E.y0, p[1] + st[1])))];
      this._pos = { ...this._pos, [v.id]: fresh };
      const [px, py] = this._pct(fresh); m.style.left = px + "%"; m.style.top = py + "%"; m.classList.remove("giss");
      if (m.scrollIntoView) m.scrollIntoView({ block: "nearest", inline: "nearest" });
      const langs = (x) => this._dec(Math.round(x * 10) / 10);
      this._status(this.say("{a}: {n} m from the left edge, {m} m from the top edge.", { a: this._namn(v), n: langs(fresh[0] - this._E.x0), m: langs(fresh[1] - this._E.y0) }));
      clearTimeout(this._t); this._t = setTimeout(() => { const f = this._tangFore; this._tangFore = null; this._sparaPos(v.id, fresh, f); }, 700);
    });
  }

  _bricka() {
    const s = this.shadowRoot, box = s.querySelector(".bricka"), l = box.querySelector(".lista");
    const utan = this._data.filter((v) => !this._plats(v.id));
    box.hidden = !this._red || !utan.length;
    s.getElementById("brh").textContent = utan.length ? this.say("Unplaced plants ({n}). Drag onto the map or place at the centre and use the arrow keys.", { n: utan.length }) : "";
    l.replaceChildren();
    for (const v of utan) {
      const [ik, colour] = KAT[v.category] || ANNAN;
      const b = document.createElement("button");
      b.type = "button"; b.className = "k chip" + (this._vald === v.id ? " vald" : ""); b.dataset.id = v.id; b.setAttribute("aria-pressed", String(this._vald === v.id));
      b.setAttribute("aria-label", this.say("{a}, has no place. Drag it to the map, or tap it and then tap the map.", { a: this._namn(v) }));
      b.innerHTML = `<span class="p" style="background:${colour}"><ha-icon icon="${ik}"></ha-icon></span>${esc(this._namn(v))}`;
      this._draIn(b, v);
      const center = document.createElement("button");
      center.className = "k";
      center.type = "button";
      center.dataset.id = v.id;
      center.textContent = "Place at centre";
      center.setAttribute("aria-label", this.say("Place at centre: {a}", { a: this._namn(v) }));
      center.onclick = () => {
        if (!this._red || this._plats(v.id)) return;
        const {x0, x1, y0, y1} = this._E;
        this._dolda.delete(v.category || "Unknown");
        this._valj(v, false);
        this._satt(v.id, [(x0 + x1) / 2, (y0 + y1) / 2]);
      };
      l.append(b, center);
    }
  }

  _draIn(b, v) {
    let start = null, spok = null;
    b.addEventListener("pointerdown", (e) => { if (e.button > 0) return; start = [e.clientX, e.clientY]; b.setPointerCapture(e.pointerId); });
    b.addEventListener("pointermove", (e) => {
      if (!start) return;
      if (!spok && Math.hypot(e.clientX - start[0], e.clientY - start[1]) < 6) return;
      if (!spok) {
        this._drar = true; this._valj(v, false);
        spok = document.createElement("div"); spok.className = "spok"; spok.setAttribute("aria-hidden", "true");
        spok.innerHTML = b.innerHTML; this.shadowRoot.appendChild(spok);
      }
      spok.style.left = e.clientX + "px"; spok.style.top = e.clientY + "px";
      this.shadowRoot.querySelector(".ruta").classList.toggle("sikta", this._iKartan(e));
    });
    const slut = (e, avbryt) => {
      if (!start) return; start = null;
      if (!spok) return;
      spok.remove(); spok = null; this._drar = false; b._dragen = true;
      if (!avbryt && this._iKartan(e)) this._satt(v.id, this._punkt(e));
      else { this._status(this.say("{a}: drop it on the map to place it.", { a: this._namn(v) })); if (this._vantar) { this._vantar = false; this._rita(); } }
    };
    b.addEventListener("pointerup", (e) => slut(e, false)); b.addEventListener("pointercancel", (e) => slut(e, true));
    b.addEventListener("click", () => {
      if (b._dragen) { b._dragen = false; return; }
      this._valj(v, true);
      this._status(this.say("{a}: tap the map where it stands.", { a: this._namn(v) }));
    });
  }

  _pin(category) { const [ik, colour] = look(category); return `<span class="p" style="background:${colour}"><ha-icon icon="${ik}" aria-hidden="true"></ha-icon></span>`; }
  _categories() { return [...new Set(this._data.map((v) => v.category || "Unknown"))].sort((a, b) => this._order(this._tr(a), this._tr(b))); }
  _legend() {
    const s = this.shadowRoot, box = s.querySelector(".leg"), had = box.contains(s.activeElement) ? s.activeElement.dataset.k : null;
    box.innerHTML = this._categories().map((k) => `<label><input type="checkbox" data-k="${esc(k)}" ${this._dolda.has(k) ? "" : "checked"}>${this._pin(k)}<span>${esc(this._tr(k))}</span></label>`).join("");
    for (const i of box.querySelectorAll("input")) {
      i.onchange = () => { i.checked ? this._dolda.delete(i.dataset.k) : this._dolda.add(i.dataset.k); this._rita(); };
      if (had === i.dataset.k) i.focus();
    }
  }

  _row(v, text) {
    const b = document.createElement("button"); b.type = "button"; b.className = "k"; b.textContent = text;
    b.onclick = () => {
      this._dolda.delete(v.category || "Unknown"); this._valj(v); const p = this._plats(v.id), box = this.shadowRoot.querySelector(".info");
      if (p) { this._legend(); if (this._zoom > 1) this._zooma(this._zoom, p); this.shadowRoot.querySelector(".karta").scrollIntoView({ block: "start" }); }
      box.focus({ preventScroll: !!p });
    };
    return b;
  }
  _hits() {
    const box = this.shadowRoot.querySelector(".traff"), sok = this._sok; box.replaceChildren(); box.hidden = !sok; if (!sok) return;
    const data = this._data.filter((v) => [v.nameLabel, v.type, this._tr(v.type), v.latin, v.place, v.id].some((t) => (t || "").toLowerCase().includes(sok))).sort((a, b) => this._order(this._namn(a), this._namn(b)));
    const h = document.createElement("h3"), l = document.createElement("div"); h.className = "l"; h.textContent = data.length ? this.say("Hits ({n})", { n: data.length }) : this._tr("No plants match the search."); l.className = "lista"; box.append(h, l);
    for (const v of data.slice(0, MOST)) l.appendChild(this._row(v, `${this._namn(v)}${v.place ? " · " + v.place : ""}${this._plats(v.id) ? "" : " · " + this.say("not placed")}`));
    if (data.length > MOST) { const p = document.createElement("p"); p.className = "dim"; p.textContent = this.say("And {n} more. Type more to find the right one.", { n: data.length - MOST }); box.append(p); }
  }
  _listor() {
    const box = this.shadowRoot.querySelector(".listor"), open = new Set([...box.querySelectorAll("details[open]")].map((d) => d.dataset.k)), data = this._data; box.replaceChildren();
    const head = (t) => { const h = document.createElement("h3"); h.className = "l"; h.textContent = t; box.appendChild(h); }, utan = data.filter((v) => !this._plats(v.id));
    if (utan.length) { head(this.say("No place on the map ({n})", { n: utan.length })); const l = document.createElement("div"); l.className = "lista"; l.style.marginBottom = "16px"; box.appendChild(l); for (const v of utan) l.appendChild(this._row(v, `${this._namn(v)}${v.place ? " · " + v.place : ""}`)); }
    head(this.say("All plants ({n})", { n: data.length }));
    for (const k of this._categories()) {
      const d = document.createElement("details"), su = document.createElement("summary"), ll = document.createElement("div");
      const itemList = data.filter((v) => (v.category || "Unknown") === k).sort((a, b) => this._order(this._namn(a), this._namn(b)));
      d.dataset.k = k; d.open = open.has(k); su.innerHTML = `${this._pin(k)}<span>${esc(this._tr(k))} (${itemList.length})</span>`; ll.className = "lista";
      for (const v of itemList) ll.appendChild(this._row(v, `${this._namn(v)}${v.planted ? " · " + v.planted : ""}`));
      d.append(su, ll); box.appendChild(d);
    }
    if (!data.length) return;
    const p = document.createElement("p"); p.className = "dim"; p.style.margin = "8px 0 0";
    p.textContent = this._kalla === "ha" ? this._tr("The plant list is saved in Home Assistant. Changes show immediately on all screens and in 3D.") : this.say("Showing backup ({a}).", { a: this._tr((this._fil && this._fil.source) || "file") });
    box.appendChild(p);
  }

  async _kartbild() {
    const s = this.shadowRoot, W = 2400, H = Math.round((W * (this._E.y1 - this._E.y0)) / (this._E.x1 - this._E.x0)), FOT = 150;
    const c = document.createElement("canvas"); c.width = W; c.height = H + FOT;
    const g = c.getContext("2d");
    const bild = (src) => new Promise((ok, fel) => { const i = new Image(); i.onload = () => ok(i); i.onerror = fel; i.src = src; });
    try {
      this._status("Creating the map image …");
      g.fillStyle = "#16261c"; g.fillRect(0, 0, W, H + FOT);
      const photo = this._egen && this._foto && this._photo;   // of the home itself: lies where the file says, not over the whole picture
      if (photo) g.drawImage(await bild(this._fotoU), 0, 0, W, H);
      else if (this._foto) {
        const m = (await (await fetch(this._fotoU)).text()).match(/href='(data:image\/jpeg;base64,[^']+)'/);
        if (m) g.drawImage(await bild(m[1]), 0, 0, W, H);
      }
      try {
        g.globalAlpha = this._foto ? 0.75 : 1; g.drawImage(await bild(this._plan), 0, 0, W, H); g.globalAlpha = 1; g.getImageData(0, 0, 1, 1);
      } catch (e) {
        g.globalAlpha = 1; g.fillStyle = "#16261c"; g.fillRect(0, 0, W, H);
        if (photo) g.drawImage(await bild(this._fotoU), 0, 0, W, H);
        const m = !photo && this._foto && (await (await fetch(this._fotoU)).text()).match(/href='(data:image\/jpeg;base64,[^']+)'/);
        if (m) g.drawImage(await bild(m[1]), 0, 0, W, H);
      }
      const r = 22;
      for (const v of this._data) {
        const p = this._plats(v.id); if (!p) continue;
        const [px, py] = this._pct(p), x = (px / 100) * W, y = (py / 100) * H, [, colour] = look(v.category);
        g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fillStyle = colour; g.fill();
        g.lineWidth = 4; g.strokeStyle = "#fff"; if (this._gissad(v.id)) g.setLineDash([8, 6]); g.stroke(); g.setLineDash([]);
        g.fillStyle = "#fff"; g.font = "bold 22px system-ui, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
        g.fillText(String(parseInt(v.id.slice(1), 10)), x, y + 1);
      }

      if (this._G) {   // where north is, when the home says so
      const ox = W - 90, oy = 110, dx = Math.sin(this._G.rot), dy = -Math.cos(this._G.rot);
      g.strokeStyle = "#fff"; g.lineWidth = 6;
      g.beginPath(); g.moveTo(ox - dx * 50, oy - dy * 50); g.lineTo(ox + dx * 50, oy + dy * 50); g.stroke();
      g.fillStyle = "#fff"; g.font = "bold 40px system-ui, sans-serif"; g.fillText("N", ox + dx * 80, oy + dy * 80);
      }

      g.fillStyle = "#fff"; g.fillRect(0, H, W, FOT); g.fillStyle = "#111"; g.textAlign = "left"; g.textBaseline = "alphabetic";
      g.font = "bold 40px system-ui, sans-serif"; g.fillText(this.say(this._demo() ? "Plants in the demo garden" : "Plants in the garden"), 30, H + 55);
      g.font = "26px system-ui, sans-serif"; const nu = this._data.filter((v) => this._plats(v.id)).length;
      g.fillText(`${new Date().toLocaleDateString(this._L ? this._L.loc(this._hass) : "en-GB")} · ${this.say("{n} of {m} placed · dashed ring = guessed position · number = ID in the list", { n: nu, m: this._data.length })}`, 30, H + 100);
      let x = 30;
      for (const [k, [, colour]] of Object.entries(KAT)) { g.fillStyle = colour; g.beginPath(); g.arc(x + 12, H + 130, 12, 0, Math.PI * 2); g.fill(); g.fillStyle = "#111"; const kn = this._tr(k); g.fillText(kn, x + 32, H + 139); x += g.measureText(kn).width + 80; }
      const blob = await new Promise((ok) => c.toBlob(ok, "image/png"));
      const url = URL.createObjectURL(blob), a2 = document.createElement("a");
      a2.href = url; a2.download = this.say("Plant map {d}.png", { d: new Date().toISOString().slice(0, 10) }); document.body.appendChild(a2); a2.click(); a2.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      this._status("The map image has been downloaded.");
    } catch (e) { this._status("Could not create the map image."); }
  }

  /** Shows what a file contains before anything is saved: how many plants, how many are replaced, and what is wrong with the rows that are left out. */
  async _readList(file) {
    if (!this._admin()) return this._status("Only an administrator can add and edit plants.");
    const s = this.shadowRoot, box = s.getElementById("lasut");
    let r;
    try {
      const C = await part("plant-csv.js");
      r = C.readPlantCsv(C.csvText(await file.arrayBuffer()), await this._D.takenIds(this._hass, this._fil));
    } catch (e) { return this._status("Could not read the file. Try again."); }
    const n = r.plants.length, m = r.replaces.length;
    box.innerHTML = `<h3>${esc(file.name)}</h3><p>${esc(this.say(n === 1 ? "{n} plant can be saved." : "{n} plants can be saved.", { n }))}${m ? " " + esc(this.say("Of these, {n} replace a plant you already have with the same ID.", { n: m })) : ""}</p>
      ${r.errors.length ? `<h4>${esc(this.say("Left out"))}</h4><ul>${r.errors.map((e) => `<li>${esc(this.say(e.text, e.values))}</li>`).join("")}</ul>` : ""}
      <div class="rad">${n ? `<button type="button" class="k pri" data-j>${esc(this.say("Save"))}</button>` : ""}<button type="button" class="k" data-n>${esc(this.say(n ? "Cancel" : "Close"))}</button></div>`;
    box.hidden = false; box.focus();
    const close = () => { box.hidden = true; s.getElementById("las").focus(); };
    box.querySelector("[data-n]").onclick = close;
    const save = box.querySelector("[data-j]"); if (!save) return;
    save.onclick = async () => {
      if (save.getAttribute("aria-disabled") === "true") return;
      if (!this._admin()) return this._status("Reconnect as an administrator to edit plants.");
      save.setAttribute("aria-disabled", "true");
      try {
        const before = await this._D.saveList(this._hass, r, this._fil);
        close(); await this._ladda();
        this._kvitto(this.say(n === 1 ? "{n} plant is saved." : "{n} plants are saved.", { n }), async () => { try { const left = await this._D.undoList(this._hass, before); await this._ladda(); this._tellLeft(left, before); } catch (e) { this._status("Could not undo."); } });
      } catch (e) { save.removeAttribute("aria-disabled"); this._status("Could not save. Check the connection and try again."); }
    };
  }

  /** Which plants Undo left as they are, because somebody else has changed them since the list was saved. */
  _tellLeft(ids, before) {
    if (!ids.length) return;
    const NAMES = 5, more = ids.length - NAMES, a = ids.slice(0, NAMES).map((id) => this._namn(this._v(id) || { id, ...before[id].saved })).join(", ");   // one that was removed since is not on the map
    this._status(this.say(more > 0 ? "Undone, except for {a} and {n} more: they have been changed since, so they were left as they are." : "Undone, except for {a}: changed since, so left as it is now.", { a, n: more }));
  }

  _exportera() {
    if (!this._D) return;
    const dag = new Date().toISOString().slice(0, 10);
    this._D.laddaNer(this.say("Plants {d}.csv", { d: dag }), this._D.csv(this._data, this._pos, this._english));
    this._status(this.say(this._data.length === 1 ? "The list is downloaded ({n} plant). Open the file in Excel." : "The list is downloaded ({n} plants). Open the file in Excel.", { n: this._data.length }));
  }
}
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
if (!customElements.get("windowlit-plant-map")) customElements.define("windowlit-plant-map", SgVaxterKarta);
window.customCards = window.customCards || [];
window.customCards.push({ type: "windowlit-plant-map", name: "Windowlit Plant Map", description: "Plants on the plot map: search, add, move and care notes." });
