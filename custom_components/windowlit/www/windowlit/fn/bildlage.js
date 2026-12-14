// Bildläge (GENOMGANG #9): för plattor som inte orkar 3D. Visar förrenderade bilder av huset (CT 102, scripts/husbygge/bildlage.py:
// fem vyer × dag/skymning/natt, lamporna släckta) med tryckbara punkter för lampor, dörrar/fönster, portar, lås, kameror. Tända lampor
// läggs som sken ovanpå bilden, så bilderna behöver inte göras om när något tänds. 3D-ritningen pausas medan bilderna visas.
// Slås på av sig själv när 3D går trögt även på lägsta automatiska kvalitet (mätningen: Bildtakt i fn/prestanda.js).
// Valet sparas per webbläsare (localStorage "sg_bildlage": "pa" = bilder, "av" = 3D och ingen automatik, "auto:<ms>" = automatiken
// slog till, gäller 7 dygn). Bilderna ligger i HA:s mediamapp /media/sgbild (kräver inloggning, adresserna signeras med auth/sign_path),
// indexet i HA:s systemdata sg_bildlage. Testsidan (localhost): ../../sgbild/index.json. Sanning: bilderna + HA:s lägen.
import { esc, namnPa } from "../oversikt.js";
import { Bildtakt } from "./prestanda.js";
import { bildUrl } from "./media.js";

const LS = "sg_bildlage";
const NYCKEL = "sg_bildlage", AUTO_GILTIG = 7 * 86400e3, OMLADDA = 3600e3;
const TROGT = 12;   // bilder/s under rörelse – under detta (på lägsta kvalitet) byter kortet till bilder
const IKON = '<svg class="ovi" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1m1 2v8.6l3.5-3.5 3 3 4-4L19 13.6V7zm4 1.5a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3"/></svg>';
const SYMBOL = {   // fylld = på/öppen, ihålig = av/stängd (form, inte bara färg)
  light: '<path d="M12 3a6 6 0 0 0-3.5 10.9V16h7v-2.1A6 6 0 0 0 12 3m-2.5 15h5v1.5a1.5 1.5 0 0 1-1.5 1.5h-2a1.5 1.5 0 0 1-1.5-1.5z"/>',
  binary_sensor: '<path d="M6 3h12v18h-2V5H8v16H6zm3 3h6v14H9zm4 7a1 1 0 1 0 0 2 1 1 0 0 0 0-2"/>',
  cover: '<path d="M3 9l9-5 9 5v12h-2v-9H5v9H3zm4 4h10v2H7zm0 3h10v2H7z"/>',
  camera: '<path d="M4 6h10a2 2 0 0 1 2 2v1.5l4-2.5v10l-4-2.5V16a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2"/>',
  lock: '<path d="M12 2a5 5 0 0 0-5 5v3H5v12h14V10h-2V7a5 5 0 0 0-5-5m0 2a3 3 0 0 1 3 3v3H9V7a3 3 0 0 1 3-3m0 10a2 2 0 0 1 1 3.7V20h-2v-2.3A2 2 0 0 1 12 14"/>',
};
const STIL = `
.hoger{z-index:31}
.bildlage{position:absolute;inset:0;z-index:30;display:flex;flex-direction:column;background:var(--sg-bakgrund);color:var(--sg-text-2)}
.bildlage .bly{flex:1;min-height:0;display:flex;align-items:center;justify-content:center;overflow:hidden}
.bildlage .blruta{position:relative}
.bildlage img{display:block;width:100%;height:100%;user-select:none;-webkit-user-drag:none}
.bildlage .sken{position:absolute;border-radius:50%;transform:translate(-50%,-50%);pointer-events:none;mix-blend-mode:screen}
.bildlage .blp{position:absolute;width:44px;height:44px;margin:-22px 0 0 -22px;padding:0;border:0;background:none;cursor:pointer;display:flex;align-items:center;justify-content:center;border-radius:50%}
.bildlage .blp svg{width:26px;height:26px;padding:3px;border-radius:50%;box-sizing:content-box;fill:none;stroke:var(--sg-bild-punkt);stroke-width:1.6;background:var(--sg-bild-punkt-bg);box-shadow:0 0 0 2px var(--sg-bild-punkt-ring)}
.bildlage .blp.pa svg{fill:var(--sg-bild-pa);stroke:var(--sg-bild-ink);background:var(--sg-bild-pa-bg);box-shadow:0 0 0 3px var(--sg-bild-pa)}
.bildlage .blp.oppen svg{fill:var(--sg-bild-oppen);stroke:var(--sg-bild-ink);background:var(--sg-bild-oppen-bg);box-shadow:0 0 0 3px var(--sg-bild-oppen)}
.bildlage .blp.okand svg{stroke-dasharray:2 2;opacity:.85;background:var(--sg-bild-okand-bg)}
.bildlage .blp:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:1px}
.bildlage .blverktyg{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:6px 8px;padding:6px 8px;background:var(--sg-bild-list);border-top:1px solid var(--sg-bild-list-kant)}
.bildlage .blverktyg button{min-width:44px;min-height:44px;padding:0 12px;border-radius:var(--sg-r);border:1px solid var(--sg-kant);background:var(--sg-kontroll);color:var(--sg-text);font:inherit;font-size:var(--sg-fs);cursor:pointer}
.bildlage .blverktyg button:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px}
.bildlage .blnamn{min-width:9em;text-align:center;font-size:var(--sg-fs)}
.bildlage .blnamn small{display:block;color:var(--sg-text-3);font-size:var(--sg-fs-s)}
`;

const lage = (elev) => (elev > 8 ? "dag" : elev > -6 ? "skymning" : "natt");
const LJUSNAMN = { dag: "dagsbild", skymning: "skymningsbild", natt: "nattbild" };
const lasLS = () => { try { return localStorage.getItem(LS); } catch (e) { return null; } };
const autoGiltig = () => { const v = lasLS(); return !!v && v.startsWith("auto:") && Date.now() - Number(v.slice(5)) < AUTO_GILTIG; };
const LOKAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
const OKAND = { unavailable: "inte tillgänglig", unknown: "okänt läge", jammed: "har fastnat", opening: "öppnas", closing: "stängs", locking: "låses", unlocking: "låses upp" };
const sparaLS = (v) => { try { if (v) localStorage.setItem(LS, v); else localStorage.removeItem(LS); } catch (e) {} };

export default {
  start(ctx) {
    const k = this.k = ctx.kort; this.ctx = ctx;
    this.vy = 0; this.pa = false; this.index = null; this.takt = new Bildtakt(); this.autoKlar = false; this.sig = ""; this.stoppad = false; this.url = new Map();
    this.bas = LOKAL ? new URL("../../sgbild/", import.meta.url).href : null;
    this.rad = k._ovRad("bildlage");
    this.rad.innerHTML = `${IKON}<span class="ovt" role="status"></span><button type="button" data-act="vaxla" aria-pressed="false">Visa som bilder</button>`;
    this.el = { t: this.rad.querySelector(".ovt"), b: this.rad.querySelector('[data-act="vaxla"]') };
    this.el.b.addEventListener("click", (e) => { e.stopPropagation(); this.pa ? this.av(true) : this.slaPa(true); });
    this.laddaIndex().then(() => { if (this.stoppad) return; if (this.index && (lasLS() === "pa" || autoGiltig())) this.slaPa(false); else this.ritaRad(); });
  },
  // indexet ur HA:s systemdata (testsidan: filen). Vid fel behålls det förra – bara första laddningen kan ge "inte gjorda än".
  async laddaIndex() {
    this.hamtad = Date.now();
    try {
      let d = null;
      try { d = await this.k._lasa(NYCKEL); } catch (e) {}
      if ((!d || !d.vyer) && LOKAL) { const r = await fetch(this.bas + "index.json", { cache: "no-cache" }); if (r.ok) d = await r.json(); }
      if (!d || !Array.isArray(d.vyer) || !d.vyer.length || !d.prefix) throw new Error("inget index");
      if (!this.index || d.prefix !== this.index.prefix) { this.index = d; this.url.clear(); this.vy = Math.min(this.vy, d.vyer.length - 1); }
    } catch (e) { if (!this.index) this.index = null; }
  },
  // bildens adress: testsidan direkt, i HA signerad (/media kräver inloggning), signaturen återanvänds i ett dygn
  async bildUrl(namn) {
    if (this.bas) return this.bas + namn;
    const c = this.url.get(namn); if (c && c.t > Date.now()) return c.u;
    const u = await bildUrl(this.k._hassLive || this.k._hass, "sgbild", namn, 90000); this.url.set(namn, { u, t: Date.now() + 86400e3 }); return u;
  },
  ritaRad(extra) {
    const I = this.index;
    this.el.b.hidden = !I; this.el.b.textContent = this.pa ? "Visa 3D" : "Visa som bilder"; this.el.b.setAttribute("aria-pressed", String(this.pa));
    const nar = I && I.skapad ? new Date(I.skapad).toLocaleDateString("sv-SE", { day: "numeric", month: "short" }) : "";
    this.el.t.innerHTML = extra ? esc(extra) : !I ? "<b>Bildläge:</b> bilderna är inte gjorda än (görs i husbygget efter nästa uppdatering av husmodellen)."
      : this.pa ? `<b>Bildläge:</b> bilder i stället för 3D <span class="ovs">(gjorda ${esc(nar)})</span>`
      : `<b>Bildläge:</b> av${lasLS() === "av" ? " – byter inte av sig själv" : " – slås på av sig själv om 3D går trögt"}`;
  },
  slaPa(avAnvandare, orsak) {
    if (!this.index || this.pa || this.stoppad || (!avAnvandare && this.k._vilo && this.k._vilo.vilar)) return;   // vilan ritar alltid 3D
    const k = this.k; this.pa = true; if (avAnvandare) sparaLS("pa");
    // TEL-1: Sök/Lager byter till 3D först
    const hg = k.shadowRoot.querySelector(".hoger");
    if (hg && !this.hgLyss) { this.hgLyss = 1; hg.addEventListener("click", (e) => { if (this.pa && e.target.closest(".lgk,.sgk")) { sparaLS("av"); this.av(false); } }, true); }
    if (!k.shadowRoot.querySelector("#sgbl-stil")) { const s = document.createElement("style"); s.id = "sgbl-stil"; s.textContent = STIL; k.shadowRoot.appendChild(s); }
    const o = this.ov = document.createElement("div"); o.className = "bildlage"; o.setAttribute("role", "region"); o.setAttribute("aria-label", "Huset som bilder");
    o.innerHTML = `<div class="bly"><div class="blruta"><img alt=""><div class="blsken" aria-hidden="true"></div><div class="blpunkter"></div></div></div>
      <div class="blverktyg"><button type="button" data-act="forra" aria-label="Föregående vy">◀</button><span class="blnamn" aria-live="polite"></span>
      <button type="button" data-act="nasta" aria-label="Nästa vy">▶</button><button type="button" data-act="3d">Visa 3D</button></div>`;
    k.shadowRoot.querySelector(".ram").appendChild(o);
    o.addEventListener("click", (e) => this.klick(e));
    this.ro = new ResizeObserver(() => this.passa()); this.ro.observe(o.querySelector(".bly"));
    const img = o.querySelector("img"); img.addEventListener("error", () => this.ritaRad("Bilden kunde inte laddas – försök igen senare eller tryck Visa 3D."));
    k._pausad = true; if (k._raf) { cancelAnimationFrame(k._raf); k._raf = 0; }
    this.sig = ""; this.rita(true); this.ritaRad(orsak);
    if (avAnvandare) o.querySelector('[data-act="nasta"]').focus();
    this.omladda();
  },
  omladda() {   // nya renderingar (efter bygget och varje natt) når även en platta som står i bildläge i dagar
    if (Date.now() - (this.hamtad || 0) < OMLADDA) return;
    this.laddaIndex().then(() => { if (this.pa) { this.sig = ""; this.rita(true); } });
  },
  av(avAnvandare) {
    if (!this.pa) return;
    const k = this.k; this.pa = false; if (avAnvandare) sparaLS("av");
    if (this.ro) this.ro.disconnect(); if (this.ov) this.ov.remove(); this.ov = null; this.losa();
    k._pausad = false; k._ritaNu();
    this.ritaRad(); if (avAnvandare) (this.el.b.offsetParent ? this.el.b : k._canvas).focus();   // U6e: raden står i Inställningar
  },
  passa() {
    const I = this.index, o = this.ov; if (!I || !o) return;
    const y = o.querySelector(".bly"), W = y.clientWidth, H = y.clientHeight, ar = I.bredd / I.hojd;
    const w = Math.min(W, H * ar), r = o.querySelector(".blruta");
    r.style.width = Math.floor(w) + "px"; r.style.height = Math.floor(w / ar) + "px";
    // UX-PRO-4b: smal skärm – ramen följer bilden
    const m = this.k._ram_el.style, mal = Math.floor(W / ar);
    if (!this.k._kort.classList.contains("smal")) return this.losa();
    if (this.krympt ? Math.abs(H - mal) > 3 : H - mal > 8 && w >= W - 3) { this.krympt = 1; m.setProperty("min-height", "0px", "important"); m.setProperty("height", parseFloat(getComputedStyle(this.k._ram_el).height) - H + mal + "px", "important"); }
  },
  losa() { if (this.krympt) { this.krympt = 0; const m = this.k._ram_el.style; m.removeProperty("height"); m.removeProperty("min-height"); } },
  ljus() {
    const k = this.k, h = k._hassLive || k._hass, E = (k._data && k._data.entiteter) || {}, s = h && h.states && h.states[E.sol || "sun.sun"];
    const elev = k._solExt ? k._solExt.elev : s && s.attributes && s.attributes.elevation != null ? Number(s.attributes.elevation) : 35;
    const ids = (this.index.ljus || []).map((l) => l.id), l = lage(elev);
    return ids.includes(l) ? l : ids[0];
  },
  // ritar om bara när vy, ljusläge eller någon punkts läge ändrats (uppdatera kommer vid varje HA-händelse)
  rita(tvinga) {
    const I = this.index, o = this.ov; if (!I || !o) return;
    const k = this.k, h = k._hass && k._hass.tidsresa == null ? k._hass : k._hassLive, st = (h && h.states) || {}, V = I.vyer[this.vy % I.vyer.length], lj = this.ljus();
    const P = (V.punkter || []).filter((p) => st[p.ent] && k.profilTillater(p.ent)).sort((a, b) => a.y - b.y || a.x - b.x);   // tabbordning = läsordning i bilden
    const sig = V.id + lj + P.map((p) => { const x = st[p.ent]; return x.state + (x.attributes.brightness || "") + (x.attributes.rgb_color || ""); }).join("|");
    if (!tvinga && sig === this.sig) return; this.sig = sig;
    const img = o.querySelector("img"), namn = `${I.prefix}-${V.id}-${lj}.jpg`;
    if (img.dataset.namn !== namn) {
      img.dataset.namn = namn;
      this.bildUrl(namn).then((u) => { if (img.dataset.namn === namn) img.setAttribute("src", u); })
        .catch(() => this.ritaRad("Bilden kunde inte hämtas ur HA – försök igen senare eller tryck Visa 3D."));
    }
    img.alt = `Huset ${V.namn.toLowerCase()}, ${LJUSNAMN[lj] || lj}`;
    o.querySelector(".blnamn").innerHTML = `${esc(V.namn)}<small>${esc((LJUSNAMN[lj] || lj).replace(/^./, (c) => c.toUpperCase()))} · ${this.vy % I.vyer.length + 1} av ${I.vyer.length}</small>`;
    let sken = "", knappar = "";
    const bredd = o.querySelector(".blruta").clientWidth || 600;
    for (const p of P) {
      const x = st[p.ent], dom = p.ent.split(".")[0], namn = namnPa(h, p.ent);
      const pa = x.state === "on" || x.state === "open" || x.state === "opening" || x.state === "unlocked", okand = x.state in OKAND && !pa;
      let tillst;
      if (dom === "light") {
        tillst = pa ? "tänd" : "släckt";
        if (pa) {   // sken: lampans färg, storlek efter ljusstyrkan
          const br = x.attributes.brightness != null ? Math.max(0.15, x.attributes.brightness / 255) : 1, c = x.attributes.rgb_color || [255, 200, 120], d = Math.round(bredd * (V.inne ? 0.07 : 0.11) * (0.5 + br));   // relativt bilden
          sken += `<span class="sken" style="left:${p.x * 100}%;top:${p.y * 100}%;width:${d}px;height:${d}px;background:radial-gradient(circle,rgba(${c.join(",")},${(0.55 * br + 0.25).toFixed(2)}) 0,rgba(${c.join(",")},0) 70%)"></span>`;
        }
      } else if (dom === "lock") tillst = x.state === "locked" ? "låst" : x.state === "unlocked" ? "olåst" : OKAND[x.state] || x.state;
      else if (dom === "camera") tillst = OKAND[x.state] || "livebild";
      else if (dom === "cover") tillst = x.state === "open" ? "öppen" : x.state === "closed" ? "stängd" : OKAND[x.state] || x.state;
      else tillst = x.state === "on" ? "öppen" : x.state === "off" ? "stängd" : OKAND[x.state] || x.state;
      if (dom === "light" && okand) tillst = OKAND[x.state];
      const kl = okand ? " okand" : dom === "light" ? (pa ? " pa" : "") : pa ? " oppen" : "";
      const aria = dom === "light" && !okand ? `aria-pressed="${pa}" aria-label="${esc(namn)}"` : p.kam ? `aria-label="${esc(namn)}. Visa livebild"` : `aria-label="${esc(namn)}, ${esc(tillst)}. Visa detaljer"`;
      knappar += `<button type="button" class="blp${kl}" data-ent="${esc(p.ent)}"${p.kam ? ` data-kam="${esc(p.kam)}"` : ""} style="left:${p.x * 100}%;top:${p.y * 100}%" ${aria} title="${esc(namn)} – ${esc(tillst)}"><svg viewBox="0 0 24 24" aria-hidden="true">${SYMBOL[dom] || SYMBOL.binary_sensor}</svg></button>`;
    }
    o.querySelector(".blsken").innerHTML = sken;
    const pl = o.querySelector(".blpunkter"), fokus = this.ov.contains(k.shadowRoot.activeElement) && k.shadowRoot.activeElement.dataset.ent;
    pl.innerHTML = knappar;
    if (fokus) { const b = pl.querySelector(`[data-ent="${CSS.escape(fokus)}"]`); if (b) b.focus(); }   // fokus kvar efter tryck (listan ritas om)
    this.passa();
  },
  klick(e) {
    const b = e.target.closest("button"); if (!b || !this.ov.contains(b)) return;
    e.stopPropagation();
    const I = this.index; if (!I) return;
    const n = I.vyer.length;
    if (b.dataset.act === "nasta") { this.vy = (this.vy + 1) % n; return this.rita(true); }
    if (b.dataset.act === "forra") { this.vy = (this.vy + n - 1) % n; return this.rita(true); }
    if (b.dataset.act === "3d") return this.av(true);
    const id = b.dataset.ent; if (!id) return;
    if (b.dataset.kam) return Promise.all([import("./kamlive.js"), import("./kamdata.js")]).then(([L, D]) => { D.upptack(this.k._hass); (this.live ||= new L.KamLive(this.k)).oppna(b.dataset.kam); });   // TEL-2b
    if (!b.classList.contains("okand")) this.k._styr.tryck(id); else this.k._moreInfo(id);
  },
  uppdatera() { if (this.pa) { this.rita(false); this.omladda(); } },
  // automatiken: bara när kortets egen kvalitetsvakt är klar (lägsta automatiska nivå eller fast kvalitet) och ingen valt 3D här.
  // Mäter all sammanhängande ritning (drag, flygningar, öppningar, startanimationen) – inte bara när någon rör plattan.
  // Utfallet sparas i 7 dygn, så en väggplatta startar direkt i bildläge nästa gång.
  tidpunkt(t) {
    const k = this.k; if (this.pa || this.autoKlar || !this.index || k._fpsVakt || lasLS() === "av") return;
    const fps = this.takt.tick(t, true); if (fps == null) return;
    this.autoKlar = true;   // en mätning per sidvisning
    if (fps < TROGT) { sparaLS("auto:" + Date.now()); this.slaPa(false, `3D gick trögt här (${Math.round(fps)} bilder/s) – visar bilder i stället. Tryck Visa 3D för att gå tillbaka.`); }
  },
  stopp() { this.stoppad = true; this.av(false); if (this.k) { this.k._pausad = false; this.k._ovTaBort("bildlage"); } },
};
