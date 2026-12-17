// Windowlit: trädgårdens växter på tomtkartan. Genereras av hus/vaxter_karta.py ur mallen.
// Växtregistret finns i HA (frontend system data "sg_vaxter", lägen i "sg_vaxt_pos") – se vaxtdata.js, som delas med
// 3D-kortet. Här: visa, söka, lägga till, redigera, ta bort, flytta (dra eller piltangenter), dra in växter som inte är
// utsatta från brickan, ångra, och ladda ner listan för Excel. Lägga till och ändra kräver administratör (HA:s regel).
const EXT = {"x0": -8, "y0": -10, "x1": 35, "y1": 20};          // {x0,y0,x1,y1} kartans utsnitt i meter
const PLAN = "/windowlit_static/windowlit/plants/plan.svg";
const FOTO = "/windowlit_static/windowlit/plants/flygfoto.svg";
const DATA = "/windowlit_static/windowlit/plants/vaxter.json";
const KLIPP = "/windowlit_static/windowlit/plants/klipp.svg";
const TOMT = "/windowlit_static/windowlit/plants/tomtgrans.svg";   // lagret Tomtgränsen (Lantmäteriet), samma som fn/tomtgrans.js i 3D
const FORE = "/windowlit_static/windowlit/plants/fore.svg";       // tillfälligt lager "Före måtten" (PLAN-UTEMATT): gamla konturer streckade, tas bort när ägaren godkänt
const FLYTTAT = [];  // [[föremål, vad, mått-id]]
const MODUL = "/windowlit_static/windowlit/vaxter/vaxtdata.js";
const SOLMODUL = "/windowlit_static/windowlit/vaxter/vaxtsol.js";
const SKOTSEL = "/windowlit_static/windowlit/plants/skotsel.json";
const SKUGGA = "/windowlit_static/windowlit/plants/skugga.json";
const GEO = {"lat0": 59.33, "lon0": 18.07, "cm": [12.5, 4.5], "co": [0, 0], "rot": 0};          // modell <-> lat/lon (hus/geo.py, passat mot OSM)
const VADER = { lage: "sensor.tradgarden_vaderlage", r7: "sensor.regn_senaste_7_dygnen", r30: "sensor.regn_senaste_30_dygnen", p3: "sensor.regn_narmaste_3_dygnen", t48: "sensor.lagsta_temperatur_narmaste_48_h" };
const MANAD = ["januari", "februari", "mars", "april", "maj", "juni", "juli", "augusti", "september", "oktober", "november", "december"];
const FAST = [];       // robotgräsklipparens undantag (meter): släpps en växt närmare än FAST_R erbjuds "Centrera i undantaget"
const FAST_R = 0.6;
const STEG = 0.1;             // piltangent: 10 cm
const KAT = {                 // kategori -> ikon, färg (vit ikon på färgen, kontrast ≥ 4,5:1)
  "Fruktträd": ["mdi:food-apple", "#a3302a"],
  "Prydnadsträd": ["mdi:tree", "#2d6a3e"],
  "Bärbuskar": ["mdi:fruit-grapes", "#4b3a8f"],
  "Prydnadsbuskar": ["mdi:flower-pollen", "#8a3a6e"],
  "Blommor": ["mdi:flower", "#a04a00"],
  "Övriga växter": ["mdi:leaf", "#3d5a2a"],
};
const ANNAN = ["mdi:sprout", "#4a4f57"];
const FALTEN = [   // formulärets fält: nyckel, etikett, typ, hjälptext
  ["typ", "Typ", "text", "T.ex. Äpple, Hallon, Hortensia"],
  ["namn", "Namn", "text", "Sortnamn, t.ex. Ingrid Marie"],
  ["kategori", "Kategori", "select", ""],
  ["planterad", "Planterad (år)", "year", ""],
  ["latin", "Latinskt namn", "text", ""],
  ["plats", "Platsbeskrivning", "text", "Med egna ord, t.ex. vid förrådets dörr. Läget på kartan sätter du genom att dra."],
  ["bra", "Bra att veta", "area", "Skötsel, beskärning, gödsling"],
  ["ovrigt", "Övrigt", "area", ""],
];

class SgVaxterKarta extends HTMLElement {
  setConfig(c) {
    this._config = c || {};
    this._plot(this._config.plot);
    if (this.shadowRoot && this._data) {   // ändrad konfiguration i redigeraren: bilderna och kartans utsnitt byts direkt
      const q = (k) => this.shadowRoot.querySelector(k);
      q(".plan").src = this._plan; q(".fo").src = this._fotoU; q(".tg").src = this._tomtU; q("#gps").hidden = !this._G;
      this._matt(); this._rita(); if (this._vald) this._visaInfo(false);
    }
  }

  // Egen tomt (WL-REPO E2; utan plot ingen höjdkarta och alltså ingen solberäkning): plot: { boundary: [[x, y], …] (meter, x åt höger, y nedåt, samma axlar som växternas lägen),
  //   extent: {x0, y0, x1, y1} (valfritt, annars tomtens ruta + 3 m), lat, lon (läget för modellens origo, för Min position),
  //   rotation (grader medurs från uppåt i kartan till norr, standard 0) }. Utan plot gäller demotomten ur paketet.
  _plot(pl) {
    if (!pl) { this._E = EXT; this._G = GEO; this._plan = PLAN; this._fotoU = FOTO; this._tomtU = TOMT; this._egen = false; return; }
    const b = pl.boundary, tal = (x) => typeof x === "number" && isFinite(x);
    if (!Array.isArray(b) || b.length < 3 || !b.every((p) => Array.isArray(p) && p.length === 2 && p.every(tal))) throw new Error("plot.boundary needs at least 3 points: [[x, y], …] in metres");
    const xs = b.map((p) => p[0]), ys = b.map((p) => p[1]), m = 3, e = pl.extent || {};
    const E = { x0: tal(e.x0) ? e.x0 : Math.min(...xs) - m, y0: tal(e.y0) ? e.y0 : Math.min(...ys) - m, x1: tal(e.x1) ? e.x1 : Math.max(...xs) + m, y1: tal(e.y1) ? e.y1 : Math.max(...ys) + m };
    if (!(E.x1 > E.x0 && E.y1 > E.y0)) throw new Error("plot.extent must have x1 > x0 and y1 > y0");
    const svg = (inre) => "data:image/svg+xml," + encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='${E.x0} ${E.y0} ${E.x1 - E.x0} ${E.y1 - E.y0}' width='${(E.x1 - E.x0) * 20}' height='${(E.y1 - E.y0) * 20}'>${inre}</svg>`);
    const pts = b.map((p) => p.join(",")).join(" ");
    this._E = E;
    this._plan = svg(`<polygon points='${pts}' fill='#2f5a34' fill-opacity='0.35' stroke='#fff' stroke-width='0.12' stroke-dasharray='0.6 0.35'/>`);
    this._fotoU = svg(`<rect x='${E.x0}' y='${E.y0}' width='${E.x1 - E.x0}' height='${E.y1 - E.y0}' fill='#3d5a2a'/>`);
    this._tomtU = svg(`<polygon points='${pts}' fill='none' stroke='#ffd23c' stroke-width='0.15'/>`);
    this._G = tal(pl.lat) && tal(pl.lon) ? { lat0: pl.lat, lon0: pl.lon, cm: [0, 0], co: [0, 0], rot: ((tal(pl.rotation) ? pl.rotation : 0) * Math.PI) / 180 } : null;
    this._egen = true;
  }
  getCardSize() { return 14; }

  // WL-REPO E: engelska. Svenska skärmar laddar bara sprak.js (några rader); annars läggs fn/sprak-en-vaxt.js till ordlistan i
  // fn/sprak-en.js, som översätter skuggträdet löpande (texter som bara står som text i DOM:en). _en(s) tar de få texter som
  // byggs i JS utanför DOM:en (växtnamn, canvas); _dec ger decimaltecken efter språk.
  async _spraka() {
    try {
      const S = await import("../fn/sprak.js");
      if (S.isSv(this._hass)) return;
      const [E, V] = await Promise.all([import("../fn/sprak-en.js"), import("../fn/sprak-en-vaxt.js")]);
      const nya = {}; for (const [k, v] of Object.entries(V.default)) if (!(k in E.default)) nya[k] = v;   // 3D-kortets översättning av samma ord behålls
      E.utoka(nya, V.M);
      this._en = (t) => (typeof E.default[t] === "string" ? E.default[t] : t);
      E.follow(this.shadowRoot);
      this.shadowRoot.querySelectorAll("img[alt]").forEach((i) => { i.alt = this._tr(i.alt); });   // alt-texter följs inte av översättaren
      if (this._data) { this._rita(); if (this._vald) this._visaInfo(false); this._vader(); }
    } catch (e) { /* utan översättningen står kortet kvar på svenska */ }
  }
  _tr(t) { return this._en ? this._en(t) : t; }
  _dec(x) { return String(x).replace(".", this._en ? "." : ","); }

  set hass(h) {
    const forst = !this._hass;
    if (!this._E) this._plot(null);
    this._hass = h;
    if (forst) { this._bygg(); this._ladda(); this._spraka(); return; }
    const nyckel = Object.values(VADER).map((e) => (h.states[e] || {}).state).join("|");
    if (nyckel !== this._vaderNyckel && this._data) { this._vaderNyckel = nyckel; this._vader(); }
  }

  connectedCallback() { if (this._hass && !this._folj && this._D) this._startaFolj(); }
  // Undantag som tagits bort i 3D-kortet (sg_klipp_bort) försvinner direkt här också, utan att kartan byggs om.
  async _klippBort(v) {
    const bort = v && typeof v === "object" ? Object.keys(v) : [];
    this._bortMitt = new Set();
    try {
      this._klippSvg ||= await (await fetch(KLIPP)).text();
      let t = this._klippSvg;
      for (const id of bort) t = t.replace(new RegExp(`<polygon data-id='${id.replace(/\W/g, "")}' data-mitt='([^']*)'[^>]*/>`), (_, m) => { this._bortMitt.add(m); return ""; });
      const img = this.shadowRoot.querySelector(".kl");
      if (img) img.src = bort.length ? "data:image/svg+xml," + encodeURIComponent(t) : KLIPP;
    } catch (e) { /* utan filen står det byggda lagret kvar */ }
  }
  disconnectedCallback() { (this._folj || []).forEach((f) => f()); this._folj = null; this._gpsStopp(); }

  _admin() { return !!(this._hass && this._hass.user && this._hass.user.is_admin); }
  get _red() { return this._admin(); }   // flytta går alltid för admin, inget läge att slå på

  async _ladda() {
    try {
      this._D = await import(MODUL);
      const r = await this._D.ladda(this._hass, DATA);
      this._fil = r.fil; this._reg = r.reg; this._kalla = r.kalla; this._data = r.vaxter; this._pos = r.pos;
      this._status(r.posFel ? "Kunde inte läsa sparade lägen. Gissade lägen visas." : `${this._data.length} växter.`);
    } catch (e) { this._data = []; this._pos = {}; this._status("Kunde inte läsa växtlistan. Ladda om sidan."); }
    this._dolda = this._dolda || new Set();
    this._rita();
    this._startaFolj();
    this._laddaAnalys();
  }

  async _laddaAnalys() {   // skötseluppgifter, höjdkarta och solmodul – behövs inte för att kartan ska fungera
    try {
      const [sk, hk, S] = await Promise.all([fetch(SKOTSEL, { cache: "no-cache" }).then((r) => r.json()), this._egen ? null : fetch(SKUGGA).then((r) => r.json()), import(SOLMODUL)]);
      this._sk = sk; this._S = S; this._hk = hk ? S.hojdkarta(hk) : null; this._solCache = {};
    } catch (e) { this._sk = this._sk || null; }
    this._vader();
    if (this._vald) this._visaInfo(false);
  }

  _sol(v) {   // {juni, sasong, perManad} för växtens nuvarande läge, eller null
    const p = this._plats(v.id);
    if (!p || !this._hk) return null;
    const k = v.id + ":" + p.join(",");
    if (!this._solCache[k]) this._solCache[k] = this._S.soltimmar(this._hk, this._G, p[0], p[1]);
    return this._solCache[k];
  }

  _startaFolj() {   // ändringar från en annan skärm eller 3D-kortet syns direkt
    if (!this._D || this._folj || !this.isConnected) return;
    this._folj = [
      this._D.folj(this._hass, this._D.KEY_VAXTER, (v) => { this._reg = v; this._data = this._D.lista(v, this._fil); this._kalla = v && v.vaxter ? "ha" : "fil"; this._ritaSnart(); }),
      this._D.folj(this._hass, this._D.KEY_POS, (v) => { this._pos = this._D.rensaPos(v); this._ritaSnart(); }),
      this._D.folj(this._hass, "sg_klipp_bort", (v) => this._klippBort(v)),
    ];
  }

  _ritaSnart() { if (this._drar) { this._vantar = true; return; } this._rita(); if (this._vald) this._visaInfo(false); }

  // ---------- sparande (läser om först och ändrar bara en växt, se vaxtdata.js) ----------
  async _sparaPos(id, p, angraTill) {
    const fore = angraTill !== undefined ? angraTill : this._sparat(id);
    this._pos = { ...this._pos }; if (p === undefined) delete this._pos[id]; else this._pos[id] = p;
    this._rita();
    try {
      this._pos = await this._D.sparaPos(this._hass, id, p);
      const v = this._v(id), namn = v ? this._namn(v) : id;
      const text = p === null ? `${namn} togs bort från kartan.` : p === undefined ? `${namn} står på gissat läge igen.` : `${namn} sparad på kartan.`;
      this._kvitto(text, () => this._sparaPos(id, fore.finns ? fore.p : undefined, this._sparat(id)));
    } catch (e) { this._status("Kunde inte spara läget. Kontrollera anslutningen och försök igen."); }
    this._rita(); this._visaInfo(false);
  }
  _sparat(id) { return { finns: id in this._pos, p: this._pos[id] }; }

  _kvitto(text, angra) {   // statusrad med Ångra i 12 sekunder
    const s = this.shadowRoot, st = s.getElementById("stt"), b = s.getElementById("angra");
    st.textContent = text; clearTimeout(this._angraT); s.getElementById("cen").hidden = true;
    if (!angra) { b.hidden = true; return; }
    b.hidden = false; b.onclick = () => { b.hidden = true; angra(); };
    this._angraT = setTimeout(() => { b.hidden = true; }, 12000);
  }

  // ---------- uppbyggnad ----------
  _bygg() {
    const s = this.attachShadow({ mode: "open" });
    let foto = true, klipp = true, tomt = false;
    try { foto = localStorage.getItem("sg_vaxt_foto") !== "0"; klipp = localStorage.getItem("sg_vaxt_klipp") !== "0"; tomt = localStorage.getItem("sg_vaxt_tomt") === "1"; } catch (e) {}
    this._foto = foto; this._klipp = klipp; this._tomt = tomt;
    s.innerHTML = `<style>
      :host{display:block;padding:8px;box-sizing:border-box;color:var(--primary-text-color);--fk:var(--primary-text-color);--gron:#2d6a3e}
      *{box-sizing:border-box}[hidden]{display:none!important}
      .rad{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:8px;align-items:center}
      .rad .sp{flex:1}
      button.k{font:inherit;display:inline-flex;align-items:center;gap:6px;min-height:44px;min-width:44px;padding:0 14px;border-radius:10px;border:1px solid var(--divider-color,#555);background:var(--card-background-color,#222);color:inherit;cursor:pointer}
      button.k:hover{border-color:var(--primary-text-color)}
      button.k.pri{background:var(--gron);color:#fff;border-color:var(--gron);font-weight:600}
      button.k.fara{color:var(--error-color,#db4437);border-color:currentColor}
      button.k[aria-pressed="true"]{border:2px solid var(--primary-text-color);font-weight:600}
      button.k[aria-pressed="true"]::before{content:"✓";font-weight:700}
      button.k[aria-disabled="true"]{opacity:.55;cursor:not-allowed}
      button:focus-visible,summary:focus-visible,input:focus-visible,select:focus-visible,textarea:focus-visible{outline:3px solid var(--fk);outline-offset:2px}
      .st{display:flex;align-items:center;gap:10px;min-height:44px;margin:4px 0 6px}
      .st span{flex:1}
      .hj{margin:0 0 8px;color:var(--secondary-text-color);font-size:0.875rem;line-height:1.45}
      .ruta{position:relative;overflow:auto;max-height:66vh;border-radius:12px;background:#16261c;-webkit-overflow-scrolling:touch}
      .ruta.sikta{cursor:crosshair;box-shadow:inset 0 0 0 3px var(--fk)}
      .scen{position:relative;width:100%}
      .scen img{position:absolute;inset:0;display:block;width:100%;height:100%;pointer-events:none;user-select:none;-webkit-user-drag:none}
      .scen.foto img.plan{opacity:.75}
      .m{position:absolute;transform:translate(-50%,-50%);width:var(--tr);height:var(--tr);display:flex;align-items:center;justify-content:center;background:none;border:0;padding:0;cursor:pointer;transition:transform .12s}
      .m span{display:flex;align-items:center;justify-content:center;width:var(--pr);height:var(--pr);border-radius:50%;color:#fff;border:2px solid #fff;--mdc-icon-size:var(--ik);box-shadow:0 1px 3px #000a}
      .m.giss span{border-style:dashed}
      .m.vald{z-index:3}.m.vald span{outline:3px solid #fff;outline-offset:2px;box-shadow:0 0 0 6px #000a}
      .m.ny span{animation:puls 1.2s ease-out 3}
      @keyframes puls{0%{box-shadow:0 0 0 0 #fffc}100%{box-shadow:0 0 0 16px #fff0}}
      .red .m{touch-action:none;cursor:grab}.red .m:active{cursor:grabbing}
      .m.drar{transform:translate(-50%,-50%) scale(1.25);z-index:5}
      .bricka{border:2px dashed var(--divider-color,#555);border-radius:12px;padding:8px;margin:0 0 8px}
      .bricka h3{margin:0 0 6px;font-size:0.9375rem}
      .bricka .lista{flex-direction:row;flex-wrap:wrap}
      .chip{touch-action:none;cursor:grab}
      .chip .p,.leg .p{display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;border-radius:50%;color:#fff;border:2px solid #fff;--mdc-icon-size:16px;flex:none}
      .chip.vald{outline:3px solid var(--fk);outline-offset:1px}
      .spok{position:fixed;z-index:9999;pointer-events:none;transform:translate(-50%,-50%) scale(1.2);display:flex;align-items:center;gap:6px;padding:4px 10px 4px 4px;border-radius:22px;background:var(--card-background-color,#222);color:var(--primary-text-color);border:2px solid var(--fk);box-shadow:0 6px 18px #0008;font-size:0.875rem}
      .info{border:1px solid var(--divider-color,#555);border-radius:12px;padding:12px;margin:8px 0}
      .info h3{margin:0 0 8px;font-size:1.125rem;display:flex;align-items:center;gap:8px}
      .info dl{display:grid;grid-template-columns:max-content 1fr;gap:4px 12px;margin:0 0 8px}
      .info dt{color:var(--secondary-text-color)}.info dd{margin:0;overflow-wrap:anywhere}
      .fraga{border:2px solid var(--error-color,#db4437);border-radius:10px;padding:10px;margin-top:8px}
      .fraga p{margin:0 0 8px}
      .leg{display:flex;flex-wrap:wrap;gap:8px;margin:8px 0}
      .leg button[aria-pressed="false"]{opacity:.7;text-decoration:line-through}
      .leg button[aria-pressed]::before{content:none}
      h3.l{margin:16px 0 6px;font-size:1rem}
      .lista{display:flex;flex-direction:column;gap:6px}
      .lista button{text-align:left}
      details{margin:6px 0}summary{min-height:44px;display:flex;align-items:center;cursor:pointer;font-weight:600}
      .dim{color:var(--secondary-text-color);font-size:0.875rem}
      .flyttat{margin:8px 0;padding:8px 12px;border:1px solid var(--divider-color);border-radius:8px}.flyttat h3{margin:0 0 4px;font-size:1rem}.flyttat ul{margin:0;padding-left:20px;line-height:1.6}
      .sok{display:flex;flex-direction:column;gap:4px;margin:12px 0 0}
      input,select,textarea{font:inherit;color:inherit;background:var(--card-background-color,#222);border:1px solid var(--secondary-text-color,#888);border-radius:8px;padding:10px;min-height:44px;width:100%}
      textarea{min-height:72px;resize:vertical}
      dialog{border:0;border-radius:16px;padding:0;width:min(560px,calc(100vw - 16px));max-height:calc(100vh - 16px);background:var(--card-background-color,#222);color:var(--primary-text-color);box-shadow:0 12px 40px #000a}
      dialog::backdrop{background:#000a}
      dialog form{display:flex;flex-direction:column;max-height:calc(100vh - 16px)}
      dialog header{padding:16px 16px 4px}dialog h2{margin:0;font-size:1.25rem}
      dialog .krop{padding:8px 16px;overflow:auto;display:grid;grid-template-columns:1fr 1fr;gap:12px}
      dialog .f{display:flex;flex-direction:column;gap:4px}.f.hel{grid-column:1/-1}
      dialog label{font-weight:600}dialog .h{font-size:0.8125rem;color:var(--secondary-text-color)}
      dialog .fel{color:var(--error-color,#db4437);font-size:0.875rem;font-weight:600}
      dialog [aria-invalid="true"]{border:2px solid var(--error-color,#db4437)}
      dialog footer{display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end;padding:12px 16px 16px;border-top:1px solid var(--divider-color,#555)}
      @media (max-width:520px){dialog .krop{grid-template-columns:1fr}}
      @media (prefers-reduced-motion:reduce){.m,.m.ny span,.jag i{transition:none;animation:none}}
      .jag{position:absolute;transform:translate(-50%,-50%);pointer-events:none;z-index:4}
      .jag b{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);border-radius:50%;background:#1e88e533;border:2px solid #1e88e5}
      .jag i{position:absolute;left:50%;top:50%;width:18px;height:18px;transform:translate(-50%,-50%);border-radius:50%;background:#1e88e5;border:3px solid #fff;box-shadow:0 0 0 2px #0d47a1;animation:puls 1.6s ease-out infinite}
      .vader{border:1px solid var(--divider-color,#555);border-radius:12px;padding:12px;margin:8px 0}
      .vader h3{margin:0 0 8px;font-size:1.0625rem}
      .vader .tal{display:flex;flex-wrap:wrap;gap:8px 20px;margin:0 0 8px}
      .vader .tal div{display:flex;flex-direction:column}.vader .tal b{font-size:1.25rem}
      .lagt{display:inline-flex;align-items:center;gap:6px;font-weight:700;padding:4px 10px;border-radius:14px;border:2px solid currentColor}
      .rad2{margin:6px 0}.rad2 ul{margin:4px 0 0;padding-left:20px}
      .bed{font-weight:600}
      .info h4{margin:12px 0 4px;font-size:0.9375rem}
    </style>
    <div class="rad">
      <button class="k pri" id="ny"><ha-icon icon="mdi:plus" aria-hidden="true"></ha-icon>Ny växt</button>
      <span class="sp"></span>
      <button class="k" id="gps" aria-pressed="false"><ha-icon icon="mdi:crosshairs-gps" aria-hidden="true"></ha-icon>Min position</button>
    </div>
    <div class="rad">
      <button class="k" id="foto" aria-pressed="${foto}">Flygfoto</button>
      <button class="k" id="klipp" aria-pressed="${klipp}">Gräsklipparens karta</button>
      <button class="k" id="tomt" aria-pressed="${tomt}">Tomtgränsen</button>
      <button class="k" id="fore" aria-pressed="false" aria-controls="flyttat" ${FLYTTAT.length ? "" : "hidden"}>Före måtten</button>
      <button class="k" id="minus" aria-label="Zooma ut">−</button>
      <button class="k" id="plus" aria-label="Zooma in">+</button>
    </div>
    <p class="hj" id="hj"></p>
    <div class="bricka" hidden><h3 id="brh"></h3><div class="lista" role="list"></div></div>
    <div class="ruta"><div class="scen${foto ? " foto" : ""}">
      <img class="fo" alt="" src="${this._fotoU}" ${foto ? "" : "hidden"}>
      <img class="plan" alt="Tomten uppifrån med huset, altanen, förrådet och uppfarten" src="${this._plan}">
      <img class="kl" alt="" src="${KLIPP}" ${klipp ? "" : "hidden"}>
      <img class="fm" alt="Lägena före måttbandets mått, streckade" src="${FORE}" hidden>
      <img class="tg" alt="Tomtgränsen enligt Lantmäteriet. Randigt = utanför tomten, med namn på det som står där." src="${this._tomtU}" ${tomt ? "" : "hidden"}>
    </div></div>
    <section id="flyttat" class="flyttat" aria-labelledby="flh" hidden><h3 id="flh">Flyttat i senaste steget (streckat = före)</h3>
      <ul>${FLYTTAT.map(([f, v, id]) => `<li><b>${f}</b>: ${v} <span class="dim">(mått ${id})</span></li>`).join("")}</ul></section>
    <div class="st"><span role="status" aria-live="polite">Läser växterna …</span><button class="k" id="cen" hidden>Centrera i undantaget</button><button class="k" id="angra" hidden>Ångra</button></div>
    <div class="info" hidden tabindex="-1"></div>
    <section class="vader" aria-labelledby="vh" hidden></section>
    <div class="leg" role="group" aria-label="Visa eller dölj kategorier"></div>
    <div class="sok"><label for="sok">Sök växt</label><input id="sok" type="search" autocomplete="off" placeholder="Namn, typ eller latin"></div>
    <div class="listor"></div>
    <h3 class="l">Ladda ner</h3>
    <div class="rad"><button class="k" id="ner"><ha-icon icon="mdi:microsoft-excel" aria-hidden="true"></ha-icon>Lista för Excel</button><button class="k" id="nerkarta"><ha-icon icon="mdi:map-outline" aria-hidden="true"></ha-icon>Kartbild med nummer</button></div>
    <p class="dim">Kartbilden visar varje växt med sitt nummer (V012 = 12), samma nummer som i Excel-listan.</p>
    <dialog id="dlg" aria-labelledby="dlgh"><form method="dialog" novalidate>
      <header><h2 id="dlgh">Ny växt</h2><p class="dim" id="dlgd"></p></header>
      <div class="krop"></div>
      <footer><button class="k" value="avbryt" type="button" id="dlgx">Avbryt</button><button class="k pri" id="dlgok" type="submit">Spara</button></footer>
    </form></dialog>`;
    s.querySelector(".st span").setAttribute("id", "stt");
    this._zoom = 1; this._pos = {}; this._vald = null; this._sok = "";
    const q = (i) => s.getElementById(i);
    if (!this._admin()) {
      q("ny").hidden = true;
    }
    q("gps").hidden = !this._G;   // Min position kräver plot.lat/lon på egen tomt
    this._hjalp();
    q("ny").onclick = () => this._oppnaForm(null);
    q("ner").onclick = () => this._exportera();
    q("nerkarta").onclick = () => this._kartbild();
    q("gps").onclick = () => (this._gpsPa ? this._gpsStopp(true) : this._gpsStart());
    q("foto").onclick = () => {
      this._foto = !this._foto; try { localStorage.setItem("sg_vaxt_foto", this._foto ? "1" : "0"); } catch (e) {}
      q("foto").setAttribute("aria-pressed", String(this._foto));
      s.querySelector(".fo").hidden = !this._foto; s.querySelector(".scen").classList.toggle("foto", this._foto);
    };
    q("tomt").onclick = () => {
      this._tomt = !this._tomt; try { localStorage.setItem("sg_vaxt_tomt", this._tomt ? "1" : "0"); } catch (e) {}
      q("tomt").setAttribute("aria-pressed", String(this._tomt)); s.querySelector(".tg").hidden = !this._tomt;
    };
    q("fore").onclick = () => {
      const pa = q("fore").getAttribute("aria-pressed") !== "true";
      q("fore").setAttribute("aria-pressed", String(pa)); s.querySelector(".fm").hidden = !pa; q("flyttat").hidden = !pa;
    };
    q("klipp").onclick = () => {
      this._klipp = !this._klipp; try { localStorage.setItem("sg_vaxt_klipp", this._klipp ? "1" : "0"); } catch (e) {}
      q("klipp").setAttribute("aria-pressed", String(this._klipp)); s.querySelector(".kl").hidden = !this._klipp;
    };
    q("plus").onclick = () => this._zooma(this._zoom * 1.5);
    q("minus").onclick = () => this._zooma(this._zoom / 1.5);
    q("sok").oninput = (e) => { this._sok = e.target.value.trim().toLowerCase(); this._listor(); };
    q("dlgx").onclick = () => q("dlg").close("avbryt");
    s.querySelector("dialog form").addEventListener("submit", (e) => { e.preventDefault(); this._sparaForm(); });
    q("dlg").addEventListener("close", () => { const f = this._formFokus; this._formFokus = null; if (f && f.isConnected) f.focus({ preventScroll: true }); });
    // tryck på kartan: sätt ut vald växt som saknar läge
    s.querySelector(".scen").addEventListener("click", (e) => {
      if (!this._red || !this._vald || this._plats(this._vald) || e.target.closest(".m")) return;
      this._satt(this._vald, this._punkt(e));
    });
    new ResizeObserver(() => this._matt()).observe(s.querySelector(".ruta"));
  }

  _hjalp() {
    const h = this.shadowRoot.getElementById("hj");
    if (!this._admin()) h.innerHTML = "<b>Här går växterna inte att flytta:</b> den här skärmen är inloggad med ett konto utan adminrätt. Öppna sidan med ditt eget konto. Tryck på en växt för att se uppgifterna.";
    else h.innerHTML = "<b>Dra en växt dit den står</b> – det sparas direkt och går att ångra. Tryck på den för uppgifterna. Växter utan plats ligger ovanför kartan, dra in dem. Tangentbord: välj växten och flytta 10 cm med piltangenterna.";
  }

  _status(t) { this.shadowRoot.getElementById("stt").textContent = t; this.shadowRoot.getElementById("angra").hidden = true; this.shadowRoot.getElementById("cen").hidden = true; }
  _v(id) { return (this._data || []).find((x) => x.id === id); }
  _plats(id) {                       // [x, y] i meter, eller null (inte utsatt)
    if (id in this._pos) return this._pos[id];
    const v = this._v(id); return v && v.gissning ? v.gissning : null;
  }
  _gissad(id) { return !(id in this._pos) && !!this._plats(id); }
  _namn(v) { return [v.typ, v.namn].filter(Boolean).map((x) => this._tr(x)).join(" ") || v.id; }
  _zooma(z) { const r = this.shadowRoot.querySelector(".ruta"), f = Math.min(5, Math.max(1, z)) / this._zoom, cx = r.scrollLeft + r.clientWidth / 2, cy = r.scrollTop + r.clientHeight / 2; this._zoom *= f; this._matt(); r.scrollLeft = cx * f - r.clientWidth / 2; r.scrollTop = cy * f - r.clientHeight / 2; }
  _matt() {
    const r = this.shadowRoot.querySelector(".ruta"), s = this.shadowRoot.querySelector(".scen"), w = r.clientWidth * this._zoom;
    if (!w) return;
    s.style.width = w + "px"; s.style.height = (w * (this._E.y1 - this._E.y0)) / (this._E.x1 - this._E.x0) + "px";
    const pr = Math.max(18, Math.min(32, w / 30));
    s.style.setProperty("--pr", pr + "px"); s.style.setProperty("--ik", pr * 0.6 + "px"); s.style.setProperty("--tr", Math.max(pr + 4, Math.min(44, w / 20)) + "px");
  }
  _fast(p) {   // närmaste undantag inom FAST_R, annars null
    let bast = null, d = FAST_R;
    for (const q of FAST) { if (this._bortMitt && this._bortMitt.has(q.join(","))) continue; const e = Math.hypot(q[0] - p[0], q[1] - p[1]); if (e < d) { d = e; bast = q; } }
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
  _satt(id, p) {   // sätt ut
    this._nyss = id;
    this._slapp(id, p);
  }
  // Alltid exakt där den släpps; ligger ett klippundantag nära erbjuds centreringen som en egen knapp.
  async _slapp(id, p, fore) {
    await this._sparaPos(id, p, fore);
    const f = this._klipp && this._fast(p), b = this.shadowRoot.getElementById("cen");
    if (!f || !this._sparat(id).finns || Math.hypot(f[0] - p[0], f[1] - p[1]) < 0.02) return;
    b.hidden = false; b.onclick = () => { b.hidden = true; this._sparaPos(id, f, this._sparat(id)); };
    setTimeout(() => { b.hidden = true; }, 12000);
  }

  // ---------- ritning ----------
  _rita() {
    if (!this.shadowRoot || !this._data) return;
    const s = this.shadowRoot, scen = s.querySelector(".scen");
    s.querySelector(".ruta").classList.toggle("red", this._red);
    s.querySelector(".ruta").classList.toggle("sikta", this._red && !!this._vald && !this._plats(this._vald));
    const fokus = s.activeElement && s.activeElement.dataset ? s.activeElement.dataset.id : null;
    scen.querySelectorAll(".m").forEach((m) => m.remove());
    for (const v of this._data) {
      const p = this._plats(v.id);
      if (!p || this._dolda.has(v.kategori || "Okänd")) continue;
      const [ik, farg] = KAT[v.kategori] || ANNAN;
      const m = document.createElement("button");
      m.type = "button"; m.dataset.id = v.id;
      m.className = "m" + (this._gissad(v.id) ? " giss" : "") + (this._vald === v.id ? " vald" : "") + (this._nyss === v.id ? " ny" : "");
      const namn = this._en ? `${this._namn(v)}, ${this._tr(v.kategori) || "unknown category"}${this._gissad(v.id) ? ", guessed position" : ""}` : `${this._namn(v)}, ${v.kategori || "okänd kategori"}${this._gissad(v.id) ? ", gissat läge" : ""}`;
      m.setAttribute("aria-label", namn); m.title = namn;
      if (this._vald === v.id) m.setAttribute("aria-current", "true");
      const [px, py] = this._pct(p); m.style.left = px + "%"; m.style.top = py + "%";
      const sp = document.createElement("span"), i = document.createElement("ha-icon");
      sp.style.background = farg; i.setAttribute("icon", ik); sp.appendChild(i); m.appendChild(sp);
      this._handtag(m, v);
      scen.appendChild(m);
      if (fokus === v.id) m.focus({ preventScroll: true });
    }
    this._nyss = null;
    this._matt();
    this._bricka();
    this._legend();
    this._listor();
  }

  _valj(v, visa = true) {
    this._vald = v ? v.id : null;
    this.shadowRoot.querySelectorAll(".m").forEach((x) => { const pa = v && x.dataset.id === v.id; x.classList.toggle("vald", pa); pa ? x.setAttribute("aria-current", "true") : x.removeAttribute("aria-current"); });
    this.shadowRoot.querySelectorAll(".chip").forEach((x) => x.classList.toggle("vald", !!v && x.dataset.id === v.id));
    this.shadowRoot.querySelector(".ruta").classList.toggle("sikta", this._red && !!v && !this._plats(v.id));
    if (visa) this._visaInfo(true);
  }

  _visaInfo(flytta) {
    const s = this.shadowRoot, box = s.querySelector(".info"), v = this._v(this._vald);
    if (!v) { box.hidden = true; return; }
    const p = this._plats(v.id), [ik, farg] = KAT[v.kategori] || ANNAN, adm = this._admin();
    const lage = !p ? "Inte utsatt på kartan." : this._gissad(v.id) ? "Gissat – flytta den om det inte stämmer." : "Utsatt på kartan.";
    const rad = (t, d) => (d ? `<dt>${t}</dt><dd>${esc(d)}</dd>` : "");
    const k = (id, t, cls = "") => `<button type="button" class="k ${cls}" data-g="${id}">${t}</button>`;
    box.innerHTML = `<h3><span class="p" style="display:inline-flex;width:30px;height:30px;border-radius:50%;align-items:center;justify-content:center;color:#fff;background:${farg};--mdc-icon-size:18px"><ha-icon icon="${ik}"></ha-icon></span>${esc(this._namn(v))}</h3>
      <dl>${rad("Kategori", v.kategori)}${rad("Latin", v.latin)}${rad("Planterad", v.planterad)}${rad("Platsbeskrivning", v.plats)}${rad("Bra att veta", v.bra)}${rad("Övrigt", v.ovrigt)}${rad(this._en ? "Position" : "Läge", lage)}${rad("Ändrad", v.andrad)}</dl>
      ${this._infoAnalys(v)}
      ${adm ? `<div class="rad">${k("andra", "Ändra uppgifter")}${!p ? k("satt", "Sätt ut på kartan", "pri") : ""}${this._G ? k("hit", "Placera där jag står") : ""}${p && !this._gissad(v.id) && v.gissning ? k("giss", "Tillbaka till gissat läge") : ""}${p ? k("ta", "Ta bort från kartan") : ""}${k("bort", "Ta bort växten…", "fara")}</div>` : ""}
      <div class="fraga" hidden></div>`;
    box.hidden = false;
    box.querySelectorAll("[data-g]").forEach((b) => (b.onclick = () => this._info(b.dataset.g, v)));
    if (flytta) this._status(this._namn(v) + (this._red ? (p ? " – dra eller använd piltangenterna." : " – dra in den på kartan eller tryck där den står.") : ""));
  }

  _infoAnalys(v) {
    const sk = this._D && this._D.skotsel(this._sk, v), sol = this._sol(v), rad = (t, d) => (d ? `<dt>${t}</dt><dd>${esc(d)}</dd>` : "");
    let ut = "";
    if (sol) {
      const behov = sk ? sk.solMin : null;
      const bed = behov == null ? "" : sol.juni >= behov + 2 ? "Bra – mer än arten behöver." : sol.juni >= behov ? "Räcker för arten." : "Mindre än arten vill ha – kan ge sämre skörd eller blomning.";
      ut += `<h4>Sol på platsen</h4><dl>${rad("En junidag", `${this._dec(sol.juni)} h direkt sol (av 21 möjliga)`)}${rad("Snitt maj–sep", `${this._dec(sol.sasong)} h per dag`)}${behov != null ? `<dt>Bedömning</dt><dd class="bed">${esc(bed)}${behov ? ` <span>(arten vill ha minst ${behov} h)</span>` : ""}</dd>` : ""}</dl>
        <p class="dim" style="margin:0">Beräknat ur 3D-huset, träden och grannhusen. Ändras när du flyttar växten.</p>`;
    }
    if (sk) {
      const m = new Date().getMonth() + 1, nu = (sk.kalender || {})[m] || [];
      ut += `<h4>Skötsel (${esc(sk.latin || v.typ || "")})</h4><dl>${rad("Ljus", sk.sol)}${rad("Jord", sk.jord)}${rad("pH", sk.ph)}${rad("Vatten", sk.vatten)}${rad("Tål blöt jord", sk.blott)}${rad("Härdighet", sk.zon)}${rad("Gödsling", sk.gods)}${rad("Beskärning", sk.beskar)}${rad("Vinter", sk.vinter)}</dl>
        <p style="margin:4px 0"><b>I ${MANAD[m - 1]}:</b> ${nu.length ? esc(nu.join(" · ")) : "inget särskilt."}</p>
        <p class="dim" style="margin:0">Allmänna uppgifter för arten i norra Sverige (odlingszon V–VI), inte för just din sort.</p>`;
    } else if (this._sk) ut += `<p class="dim">Skötseluppgifter saknas för ${esc(v.typ || v.namn)}.</p>`;
    return ut;
  }

  // ---------- väder och skötsel för hela trädgården ----------
  _vader() {
    const box = this.shadowRoot && this.shadowRoot.querySelector(".vader");
    if (!box || !this._hass || !this._data) return;
    const st = (e) => this._hass.states[e], tal = (e) => { const x = st(e); return x && !isNaN(parseFloat(x.state)) ? parseFloat(x.state) : null; };
    const lage = st(VADER.lage) ? st(VADER.lage).state : null;
    const f = (x, enh) => (x == null ? "–" : this._dec(x) + " " + enh);
    const m = new Date().getMonth() + 1, sk = (v) => this._D && this._D.skotsel(this._sk, v);
    const ikon = { "Mycket regn": "mdi:weather-pouring", "Frostrisk": "mdi:snowflake-alert", "Torrt": "mdi:weather-sunny-alert", "Normalt": "mdi:sprout", "Vintervila": "mdi:snowflake" }[lage] || "mdi:sprout";
    const namn = (l) => l.map((v) => this._namn(v)).join(", ");
    let rad = "";
    if (lage === "Mycket regn") {
      const l = this._data.filter((v) => (sk(v) || {}).blott === "dåligt");
      rad = `<div class="rad2"><b>Mycket regn.</b> Arter som inte tål blöt jord: håll koll på stående vatten och gräv en avrinning vid behov.${l.length ? `<ul><li>${esc(namn(l))}</li></ul>` : ""}</div>`;
    } else if (lage === "Frostrisk") {
      const l = this._data.filter((v) => ((sk(v) || {}).blom || []).includes(m));
      rad = `<div class="rad2"><b>Frostrisk.</b> Täck det som blommar nu med fiberduk över natten.${l.length ? `<ul><li>${esc(namn(l))}</li></ul>` : ""}</div>`;
    } else if (lage === "Torrt") {
      const ar = new Date().getFullYear();
      const l = this._data.filter((v) => /jämn fukt|mycket vatten/i.test((sk(v) || {}).vatten || "") || (v.planterad && ar - +v.planterad <= 1));
      rad = `<div class="rad2"><b>Torrt.</b> Vattna ordentligt (hellre mycket sällan än lite ofta).${l.length ? `<ul><li>${esc(namn(l))}</li></ul>` : ""}</div>`;
    } else if (lage === "Vintervila") rad = `<div class="rad2">Trädgården vilar. Regn- och frostvarningar gäller maj–september.</div>`;
    // att göra den här månaden
    const gora = {};
    for (const v of this._data) for (const a of ((sk(v) || {}).kalender || {})[m] || []) (gora[a] = gora[a] || []).push(v);
    const goraHtml = Object.keys(gora).length
      ? `<details><summary>Att göra i ${MANAD[m - 1]} (${Object.keys(gora).length})</summary><ul>${Object.entries(gora).map(([a, l]) => `<li><b>${esc(a)}:</b> ${esc(namn(l))}</li>`).join("")}</ul></details>`
      : `<p style="margin:4px 0">Inget särskilt att göra i ${MANAD[m - 1]}.</p>`;
    // för lite sol
    let solHtml = "";
    if (this._hk && this._sk) {
      const lite = this._data.map((v) => [v, this._sol(v), sk(v)]).filter(([, s, k]) => s && k && s.juni < k.solMin);
      solHtml = `<details><summary>Sol: ${lite.length ? `${lite.length} ${lite.length === 1 ? "växt får" : "växter får"} mindre sol än de vill ha` : "alla utsatta växter får tillräckligt"}</summary>${lite.length ? `<ul>${lite.map(([v, s, k]) => `<li>${esc(this._namn(v))}: ${this._dec(s.juni)} h, vill ha ${k.solMin} h</li>`).join("")}</ul>` : ""}<p class="dim">Timmar direkt sol en junidag, beräknat ur 3D-huset, träden och grannhusen.</p></details>`;
    }
    box.innerHTML = `<h3 id="vh">Väder och skötsel</h3>
      ${lage ? `<p style="margin:0 0 8px"><span class="lagt"><ha-icon icon="${ikon}" aria-hidden="true"></ha-icon>${esc(lage)}</span></p>` : ""}
      <div class="tal">
        <div><span class="dim">Regn senaste 7 dygnen</span><b>${f(tal(VADER.r7), "mm")}</b></div>
        <div><span class="dim">Senaste 30 dygnen</span><b>${f(tal(VADER.r30), "mm")}</b></div>
        <div><span class="dim">Prognos 3 dygn</span><b>${f(tal(VADER.p3), "mm")}</b></div>
        <div><span class="dim">Lägsta temp 48 h</span><b>${f(tal(VADER.t48), "°C")}</b></div>
      </div>${rad}${goraHtml}${solHtml}
      <p class="dim" style="margin:6px 0 0">Uppmätt regn: från dina egna sensorer. Prognos: SMHI.</p>`;
    box.hidden = false;
  }

  // ---------- GPS ----------
  _gpsKalla() {   // "webb" (telefonens GPS i webbläsaren) eller {tracker, notify} (HA-appens platsdelning)
    if (navigator.geolocation && window.isSecureContext) return "webb";
    const h = this._hass, person = Object.values(h.states).find((x) => x.entity_id.startsWith("person.") && x.attributes.user_id === h.user.id);
    const kand = person ? [person.attributes.source, ...(person.attributes.device_trackers || [])] : [];
    const tr = kand.find((e) => e && h.states[e] && h.states[e].attributes.latitude != null);
    return tr ? { tracker: tr, notify: "mobile_app_" + tr.split(".")[1] } : null;
  }

  _gpsStart() {
    const k = this._gpsKalla();
    if (!k) return this._status("Positionen går inte att läsa här. Öppna Home Assistant via https (Nabu Casa) eller i appen med platsdelning på.");
    this._gpsPa = true; this.shadowRoot.getElementById("gps").setAttribute("aria-pressed", "true");
    if (k === "webb") {
      this._gpsW = navigator.geolocation.watchPosition((p) => this._gpsPunkt(p.coords.latitude, p.coords.longitude, p.coords.accuracy),
        (e) => { this._status(e.code === 1 ? "Du har inte gett tillåtelse att läsa positionen. Ändra i webbläsarens eller appens inställningar." : "Positionen gick inte att läsa just nu."); this._gpsStopp(); },
        { enableHighAccuracy: true, maximumAge: 0, timeout: 30000 });
    } else {
      this._hass.callService("notify", k.notify, { message: "request_location_update" }).catch(() => {});
      const las = () => { const s = this._hass.states[k.tracker]; if (s) this._gpsPunkt(s.attributes.latitude, s.attributes.longitude, s.attributes.gps_accuracy || 50, true); };
      las(); this._gpsT = setInterval(las, 3000);
      this._status("Läser positionen från Home Assistant-appen …");
    }
  }

  _gpsStopp(anv) {
    if (this._gpsW != null) navigator.geolocation.clearWatch(this._gpsW);
    clearInterval(this._gpsT); this._gpsW = null; this._gpsT = null; this._gpsPa = false; this._gpsSen = null;
    const b = this.shadowRoot && this.shadowRoot.getElementById("gps"); if (b) b.setAttribute("aria-pressed", "false");
    const d = this.shadowRoot && this.shadowRoot.querySelector(".jag"); if (d) d.remove();
    if (anv) this._status("Positionen visas inte längre.");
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
    if (!this._mater) this._status(utanfor ? `Du är utanför kartan (±${Math.round(acc)} m).` : `Du är här (±${Math.round(acc)} m${app ? ", från appen" : ""}).`);
  }

  // Mät i upp till 20 s, väg ihop mätningarna efter noggrannhet, och placera växten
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
        const bra = mat.filter((x) => x.acc <= 6).length, bast = Math.min(...mat.map((x) => x.acc));
        this._status(`Mäter positionen … ±${Math.round(bast)} m (${mat.length} mätningar). Stå still.`);
        if (bra >= 8) klar(true);
      };
      this._gpsLyss = [f]; if (this._gpsSen) f(this._gpsSen);
      const t = setInterval(() => { if (Date.now() > slut) { clearInterval(t); klar(mat.length > 0); } else if (!this._gpsPa) { clearInterval(t); klar(false); } }, 500);
    });
    this._gpsLyss = []; this._mater = false;
    if (!varPa) this._gpsStopp();   // startades bara för mätningen
    if (!ok) return this._status("Fick ingen position. Gå ut i fri sikt och försök igen, eller dra växten för hand.");
    const vikt = mat.map((x) => 1 / Math.max(1, x.acc) ** 2), sum = vikt.reduce((a, b) => a + b, 0);
    const p = [0, 1].map((i) => Math.round((mat.reduce((a, x, k) => a + x.p[i] * vikt[k], 0) / sum) * 100) / 100);
    const acc = Math.min(...mat.map((x) => x.acc));
    if (p[0] < this._E.x0 || p[0] > this._E.x1 || p[1] < this._E.y0 || p[1] > this._E.y1) return this._status(`Positionen hamnar utanför tomten (±${Math.round(acc)} m). Placera växten för hand i stället.`);
    await this._sparaPos(v.id, p);
    this._status(`${this._namn(v)} placerad där du står (±${Math.round(acc)} m).${acc > 5 ? " Osäkert läge – dra den rätt om det behövs." : ""}`);
  }

  _info(g, v) {
    if (g === "hit") return this._placeraHar(v);
    if (g === "andra") return this._oppnaForm(v);
    if (g === "satt") {
      this._rita(); this._valj(v, false);
      this._status(`${this._namn(v)}: dra in den från rutan ovanför kartan, eller tryck på kartan där den står.`);
      const c = this.shadowRoot.querySelector(`.chip[data-id="${v.id}"]`); if (c) c.focus();
      return;
    }
    if (g === "giss") return this._sparaPos(v.id, undefined);
    if (g === "ta") return this._sparaPos(v.id, null);
    if (g === "bort") {
      const f = this.shadowRoot.querySelector(".info .fraga");
      f.hidden = false;
      f.innerHTML = `<p><b>Ta bort ${esc(this._namn(v))}?</b> Den försvinner från kartan, 3D och listan. Du kan ångra direkt efteråt.</p>
        <div class="rad"><button type="button" class="k fara" data-j>Ja, ta bort</button><button type="button" class="k" data-n>Avbryt</button></div>`;
      f.querySelector("[data-n]").onclick = () => { f.hidden = true; this.shadowRoot.querySelector('[data-g="bort"]').focus(); };
      f.querySelector("[data-j]").onclick = async () => {
        try {
          await this._D.taBortVaxt(this._hass, v.id);
          this._valj(null, false); this.shadowRoot.querySelector(".info").hidden = true;
          this._kvitto(`${this._namn(v)} är borttagen.`, async () => { try { await this._D.taBortVaxt(this._hass, v.id, true); this._status(`${this._namn(v)} är tillbaka.`); } catch (e) { this._status("Kunde inte ångra."); } });
        } catch (e) { this._status("Kunde inte ta bort växten. Försök igen."); }
      };
      f.querySelector("[data-n]").focus();
    }
  }

  // ---------- formuläret (ny / ändra) ----------
  _oppnaForm(v) {
    if (!this._admin()) return this._status("Bara en administratör kan lägga till och ändra växter.");
    const s = this.shadowRoot, d = s.getElementById("dlg"), krop = d.querySelector(".krop");
    this._formV = v; this._formFokus = s.activeElement;
    s.getElementById("dlgh").textContent = v ? `Ändra ${this._namn(v)}` : "Ny växt";
    s.getElementById("dlgd").textContent = v ? "" : "Fyll i det du vet – resten kan du lägga till senare. Efter sparandet drar du växten till sin plats på kartan.";
    s.getElementById("dlgok").textContent = v ? "Spara" : "Spara och placera";
    const typer = [...new Set(this._data.map((x) => x.typ).filter(Boolean))].sort((a, b) => a.localeCompare(b, "sv"));
    const katt = [...new Set([...Object.keys(KAT), ...this._data.map((x) => x.kategori).filter(Boolean)])];
    const ar = new Date().getFullYear();
    krop.innerHTML = FALTEN.map(([k, l, t, h]) => {
      const val = v ? v[k] || "" : k === "planterad" ? String(ar) : "";
      const hid = h ? ` aria-describedby="h-${k}"` : "";
      const kraver = k === "kategori" ? " required" : "";
      let f;
      if (t === "select") f = `<select id="f-${k}" name="${k}"${kraver}><option value="">Välj kategori</option>${katt.map((x) => `<option value="${esc(x)}"${x === val ? " selected" : ""}>${esc(x)}</option>`).join("")}</select>`;
      else if (t === "area") f = `<textarea id="f-${k}" name="${k}"${hid}>${esc(val)}</textarea>`;
      else if (t === "year") f = `<input id="f-${k}" name="${k}" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" autocomplete="off" value="${esc(val)}">`;
      else f = `<input id="f-${k}" name="${k}" autocomplete="off"${k === "typ" ? ' list="typer"' : ""}${hid} value="${esc(val)}">`;
      const hel = t === "area" || k === "plats" ? " hel" : "";
      return `<div class="f${hel}"><label for="f-${k}">${l}${kraver ? " *" : ""}</label>${f}${h ? `<span class="h" id="h-${k}">${h}</span>` : ""}<span class="fel" id="e-${k}" hidden></span></div>`;
    }).join("") + `<datalist id="typer">${typer.map((t) => `<option value="${esc(t)}">`).join("")}</datalist><p class="dim f hel" style="margin:0">* måste fyllas i, och namn eller typ.</p>`;
    d.showModal();
    krop.querySelector(v ? "#f-namn" : "#f-typ").focus();
  }

  async _sparaForm() {
    const s = this.shadowRoot, d = s.getElementById("dlg"), ok = s.getElementById("dlgok");
    const val = {}; for (const [k] of FALTEN) val[k] = s.getElementById("f-" + k).value.trim();
    const fel = {};
    if (!val.namn && !val.typ) fel.namn = "Skriv ett namn eller en typ.";
    if (!val.kategori) fel.kategori = "Välj en kategori.";
    if (val.planterad && !/^\d{4}$/.test(val.planterad)) fel.planterad = "Skriv året med fyra siffror, t.ex. 2026.";
    for (const [k] of FALTEN) {
      const e = s.getElementById("e-" + k), f = s.getElementById("f-" + k);
      e.hidden = !fel[k]; e.textContent = fel[k] || "";
      const besk = [fel[k] ? "e-" + k : "", s.getElementById("h-" + k) ? "h-" + k : ""].filter(Boolean).join(" ");
      if (fel[k]) f.setAttribute("aria-invalid", "true"); else f.removeAttribute("aria-invalid");
      if (besk) f.setAttribute("aria-describedby", besk); else f.removeAttribute("aria-describedby");
    }
    const forsta = FALTEN.find(([k]) => fel[k]);
    if (forsta) { s.getElementById("f-" + forsta[0]).focus(); return; }
    ok.setAttribute("aria-busy", "true"); ok.disabled = true;
    try {
      const v = this._formV, id = await this._D.sparaVaxt(this._hass, { ...(v ? { id: v.id } : {}), ...val }, this._fil);
      if (!v) this._formFokus = null;   // fokus går till växten i rutan i stället
      d.close("ok");
      // visa direkt (prenumerationen bekräftar strax)
      const post = { id, ...val, andrad: "nu" }, i = this._data.findIndex((x) => x.id === id);
      if (i >= 0) this._data[i] = { ...this._data[i], ...post }; else this._data.push(post);
      if (!v) {   // ny: in i flyttläge med växten vald i rutan ovanför kartan
        this._rita(); this._valj(this._v(id), false);
        this._status(`${this._namn(post)} är sparad. Dra in den på kartan, eller tryck där den står.`);
        const c = s.querySelector(`.chip[data-id="${id}"]`);
        if (c) { c.scrollIntoView({ block: "nearest" }); c.focus({ preventScroll: true }); }
      } else { this._rita(); this._valj(this._v(id)); this._status(`${this._namn(post)} är sparad.`); }
    } catch (e) {
      const fe = s.getElementById("e-ovrigt"); fe.hidden = false; fe.textContent = "Kunde inte spara. Kontrollera anslutningen och försök igen.";
    } finally { ok.removeAttribute("aria-busy"); ok.disabled = false; }
  }

  // ---------- dra och släpp ----------
  _handtag(m, v) {
    let start = null, flyttad = false;
    m.onclick = () => { if (!this._red) this._valj(v); else if (!flyttad) this._visaInfo(false); };
    m.addEventListener("pointerdown", (e) => { if (!this._red || e.button > 0) return; e.preventDefault(); this._valj(v, false); this._drar = true; start = [e.clientX, e.clientY]; flyttad = false; m.setPointerCapture(e.pointerId); m.focus({ preventScroll: true }); });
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
      const st = { ArrowLeft: [-STEG, 0], ArrowRight: [STEG, 0], ArrowUp: [0, -STEG], ArrowDown: [0, STEG] }[e.key];
      if (!this._red || !st) return;
      e.preventDefault(); const p = this._plats(v.id);
      if (!this._tangFore) this._tangFore = this._sparat(v.id);
      const r = (x) => Math.round(x * 100) / 100;
      const ny = [r(Math.min(this._E.x1, Math.max(this._E.x0, p[0] + st[0]))), r(Math.min(this._E.y1, Math.max(this._E.y0, p[1] + st[1])))];
      this._pos = { ...this._pos, [v.id]: ny };
      const [px, py] = this._pct(ny); m.style.left = px + "%"; m.style.top = py + "%"; m.classList.remove("giss");
      clearTimeout(this._t); this._t = setTimeout(() => { const f = this._tangFore; this._tangFore = null; this._sparaPos(v.id, ny, f); }, 700);
    });
  }

  _bricka() {   // växter utan plats, att dra in på kartan (bara i flyttläget)
    const s = this.shadowRoot, box = s.querySelector(".bricka"), l = box.querySelector(".lista");
    const utan = this._data.filter((v) => !this._plats(v.id));
    box.hidden = !this._red || !utan.length;
    s.getElementById("brh").textContent = utan.length ? `Saknar plats (${utan.length}) – dra in på kartan` : "";
    l.replaceChildren();
    for (const v of utan) {
      const [ik, farg] = KAT[v.kategori] || ANNAN;
      const b = document.createElement("button");
      b.type = "button"; b.className = "k chip" + (this._vald === v.id ? " vald" : ""); b.dataset.id = v.id; b.setAttribute("role", "listitem");
      b.setAttribute("aria-label", `${this._namn(v)}, saknar plats. Dra till kartan, eller tryck och sedan tryck på kartan.`);
      b.innerHTML = `<span class="p" style="background:${farg}"><ha-icon icon="${ik}"></ha-icon></span>${esc(this._namn(v))}`;
      this._draIn(b, v);
      l.appendChild(b);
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
      if (!spok) return;   // det var ett tryck – click sköter det
      spok.remove(); spok = null; this._drar = false; b._dragen = true;
      if (!avbryt && this._iKartan(e)) this._satt(v.id, this._punkt(e));
      else { this._status(`${this._namn(v)}: släpp den på kartan för att sätta ut den.`); if (this._vantar) { this._vantar = false; this._rita(); } }
    };
    b.addEventListener("pointerup", (e) => slut(e, false)); b.addEventListener("pointercancel", (e) => slut(e, true));
    b.addEventListener("click", () => {
      if (b._dragen) { b._dragen = false; return; }
      this._valj(v, true);
      this._status(`${this._namn(v)}: tryck på kartan där den står.`);
    });
  }

  // ---------- legend, sök, listor, export ----------
  _legend() {
    const box = this.shadowRoot.querySelector(".leg"); box.replaceChildren();
    const kat = [...new Set(this._data.map((v) => v.kategori || "Okänd"))].sort((a, b) => a.localeCompare(b, "sv"));
    for (const k of kat) {
      const [ik, farg] = KAT[k] || ANNAN, n = this._data.filter((v) => (v.kategori || "Okänd") === k).length;
      const b = document.createElement("button"); b.type = "button"; b.className = "k";
      const pa = !this._dolda.has(k);
      b.setAttribute("aria-pressed", String(pa)); b.setAttribute("aria-label", this._en ? `${this._tr(k)}, ${n}, ${pa ? "shown" : "hidden"}. Toggle` : `${k}, ${n} st, ${pa ? "visas" : "dolda"}. Växla`);
      b.innerHTML = `<span class="p" style="background:${farg}"><ha-icon icon="${ik}"></ha-icon></span>${esc(k)} (${n})`;
      b.onclick = () => { pa ? this._dolda.add(k) : this._dolda.delete(k); this._rita(); this.shadowRoot.querySelectorAll(".leg button")[kat.indexOf(k)].focus(); };
      box.appendChild(b);
    }
  }

  _listor() {
    const box = this.shadowRoot.querySelector(".listor"); box.replaceChildren();
    const sok = this._sok, traff = (v) => !sok || [v.namn, v.typ, v.latin, v.plats, v.id].some((t) => (t || "").toLowerCase().includes(sok));
    const knapp = (v, text) => {
      const b = document.createElement("button"); b.type = "button"; b.className = "k"; b.textContent = text;
      b.onclick = () => { this._valj(v); if (this._plats(v.id)) { const m = this.shadowRoot.querySelector(`.m[data-id="${v.id}"]`); if (m) m.scrollIntoView({ block: "center", inline: "center" }); } };
      return b;
    };
    const data = this._data.filter(traff);
    if (sok) {
      const h = document.createElement("h3"); h.className = "l"; h.textContent = `Träffar (${data.length})`; box.appendChild(h);
      const l = document.createElement("div"); l.className = "lista"; box.appendChild(l);
      if (!data.length) l.textContent = "Inga växter matchar sökningen.";
      for (const v of data.sort((a, b) => this._namn(a).localeCompare(this._namn(b), "sv"))) l.appendChild(knapp(v, `${this._namn(v)} · ${v.kategori || "Okänd"}${this._plats(v.id) ? "" : " · saknar plats"}`));
    } else {
      const utan = data.filter((v) => !this._plats(v.id));
      const h = document.createElement("h3"); h.className = "l"; h.textContent = `Saknar plats på kartan (${utan.length})`; box.appendChild(h);
      const l = document.createElement("div"); l.className = "lista"; box.appendChild(l);
      if (!utan.length) l.textContent = "Inga – alla växter är utsatta.";
      for (const v of utan) l.appendChild(knapp(v, `${this._namn(v)}${v.plats ? " · " + v.plats : ""}`));
      const kat = [...new Set(data.map((v) => v.kategori || "Okänd"))].sort((a, b) => a.localeCompare(b, "sv"));
      const h2 = document.createElement("h3"); h2.className = "l"; h2.textContent = `Alla växter (${data.length})`; box.appendChild(h2);
      for (const k of kat) {
        const d = document.createElement("details"), su = document.createElement("summary"), ll = document.createElement("div");
        const lista = data.filter((v) => (v.kategori || "Okänd") === k).sort((a, b) => this._namn(a).localeCompare(this._namn(b), "sv"));
        su.textContent = `${k} (${lista.length})`; ll.className = "lista";
        for (const v of lista) ll.appendChild(knapp(v, `${this._namn(v)}${v.planterad ? " · " + v.planterad : ""}`));
        d.append(su, ll); box.appendChild(d);
      }
    }
    const p = document.createElement("p"); p.className = "dim";
    p.textContent = this._kalla === "ha" ? "Växtlistan sparas i Home Assistant. Ändringar syns direkt på alla skärmar och i 3D." : `Visar reservkopian (${(this._fil && this._fil.kalla) || "fil"}).`;
    box.appendChild(p);
  }

  async _kartbild() {
    const s = this.shadowRoot, W = 2400, H = Math.round((W * (this._E.y1 - this._E.y0)) / (this._E.x1 - this._E.x0)), FOT = 150;
    const c = document.createElement("canvas"); c.width = W; c.height = H + FOT;
    const g = c.getContext("2d");
    const bild = (src) => new Promise((ok, fel) => { const i = new Image(); i.onload = () => ok(i); i.onerror = fel; i.src = src; });
    try {
      this._status("Skapar kartbilden …");
      g.fillStyle = "#16261c"; g.fillRect(0, 0, W, H + FOT);
      if (this._foto) {   // jpg-bilden inuti flygfoto.svg (en ren bild smutsar aldrig ner canvas)
        const m = (await (await fetch(this._fotoU)).text()).match(/href='(data:image\/jpeg;base64,[^']+)'/);
        if (m) g.drawImage(await bild(m[1]), 0, 0, W, H);
      }
      try {   // planen (svg med text): vissa webbläsare (Safari) låser canvas efter svg – då utan planen
        g.globalAlpha = this._foto ? 0.75 : 1; g.drawImage(await bild(this._plan), 0, 0, W, H); g.globalAlpha = 1; g.getImageData(0, 0, 1, 1);
      } catch (e) {
        g.globalAlpha = 1; g.fillStyle = "#16261c"; g.fillRect(0, 0, W, H);
        const m = this._foto && (await (await fetch(this._fotoU)).text()).match(/href='(data:image\/jpeg;base64,[^']+)'/);
        if (m) g.drawImage(await bild(m[1]), 0, 0, W, H);
      }
      const r = 22;
      for (const v of this._data) {
        const p = this._plats(v.id); if (!p) continue;
        const [px, py] = this._pct(p), x = (px / 100) * W, y = (py / 100) * H, [, farg] = KAT[v.kategori] || ANNAN;
        g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fillStyle = farg; g.fill();
        g.lineWidth = 4; g.strokeStyle = "#fff"; if (this._gissad(v.id)) g.setLineDash([8, 6]); g.stroke(); g.setLineDash([]);
        g.fillStyle = "#fff"; g.font = "bold 22px system-ui, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
        g.fillText(String(parseInt(v.id.slice(1), 10)), x, y + 1);
      }
      // norrpil
      const ox = W - 90, oy = 110, dx = Math.sin(this._G.rot), dy = -Math.cos(this._G.rot);   // norr i modellens x/y (se geo.py)
      g.strokeStyle = "#fff"; g.lineWidth = 6;
      g.beginPath(); g.moveTo(ox - dx * 50, oy - dy * 50); g.lineTo(ox + dx * 50, oy + dy * 50); g.stroke();
      g.fillStyle = "#fff"; g.font = "bold 40px system-ui, sans-serif"; g.fillText("N", ox + dx * 80, oy + dy * 80);
      // sidfot: titel och kategorier
      g.fillStyle = "#fff"; g.fillRect(0, H, W, FOT); g.fillStyle = "#111"; g.textAlign = "left"; g.textBaseline = "alphabetic";
      g.font = "bold 40px system-ui, sans-serif"; g.fillText("Plants in the demo garden", 30, H + 55);
      g.font = "26px system-ui, sans-serif"; const nu = this._data.filter((v) => this._plats(v.id)).length;
      g.fillText(this._en ? `${new Date().toLocaleDateString("en-GB")} · ${nu} of ${this._data.length} placed · dashed ring = guessed position · number = ID in the list` : `${new Date().toLocaleDateString("sv-SE")} · ${nu} av ${this._data.length} utsatta · streckad ring = gissat läge · numret = ID i listan`, 30, H + 100);
      let x = 30;
      for (const [k, [, farg]] of Object.entries(KAT)) { g.fillStyle = farg; g.beginPath(); g.arc(x + 12, H + 130, 12, 0, Math.PI * 2); g.fill(); g.fillStyle = "#111"; const kn = this._tr(k); g.fillText(kn, x + 32, H + 139); x += g.measureText(kn).width + 80; }
      const blob = await new Promise((ok) => c.toBlob(ok, "image/png"));
      const url = URL.createObjectURL(blob), a2 = document.createElement("a");
      a2.href = url; a2.download = `Plant map ${new Date().toISOString().slice(0, 10)}.png`; document.body.appendChild(a2); a2.click(); a2.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      this._status("Kartbilden är nedladdad.");
    } catch (e) { this._status("Kunde inte skapa kartbilden."); }
  }

  _exportera() {
    if (!this._D) return;
    const dag = new Date().toISOString().slice(0, 10);
    this._D.laddaNer(`Plants ${dag}.csv`, this._D.csv(this._data, this._pos, !!this._en));
    this._status(`Listan är nedladdad (${this._data.length} växter). Öppna filen i Excel.`);
  }
}
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
customElements.define("windowlit-plant-map", SgVaxterKarta);
window.customCards = window.customCards || [];
window.customCards.push({ type: "windowlit-plant-map", name: "Windowlit Plant Map", description: "Plants on the plot map: search, add, move and care notes." });
