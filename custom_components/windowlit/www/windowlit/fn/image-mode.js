import { asNew } from "./old-words.js";







import { esc, nameOn } from "../overview.js";
import { FrameRate } from "./performance.js";
import { imageUrl } from "./media.js";
import { say, shortDate } from "./lang.js";

const LS = "sg_bildlage";
const KEY = "sg_bildlage", AUTO_VALID = 7 * 86400e3, RELOAD = 3600e3;
const SLUGGISH = 12;
const ICON = '<svg class="ovi" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1m1 2v8.6l3.5-3.5 3 3 4-4L19 13.6V7zm4 1.5a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3"/></svg>';
const SYMBOL = {
  light: '<path d="M12 3a6 6 0 0 0-3.5 10.9V16h7v-2.1A6 6 0 0 0 12 3m-2.5 15h5v1.5a1.5 1.5 0 0 1-1.5 1.5h-2a1.5 1.5 0 0 1-1.5-1.5z"/>',
  binary_sensor: '<path d="M6 3h12v18h-2V5H8v16H6zm3 3h6v14H9zm4 7a1 1 0 1 0 0 2 1 1 0 0 0 0-2"/>',
  cover: '<path d="M3 9l9-5 9 5v12h-2v-9H5v9H3zm4 4h10v2H7zm0 3h10v2H7z"/>',
  camera: '<path d="M4 6h10a2 2 0 0 1 2 2v1.5l4-2.5v10l-4-2.5V16a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2"/>',
  lock: '<path d="M12 2a5 5 0 0 0-5 5v3H5v12h14V10h-2V7a5 5 0 0 0-5-5m0 2a3 3 0 0 1 3 3v3H9V7a3 3 0 0 1 3-3m0 10a2 2 0 0 1 1 3.7V20h-2v-2.3A2 2 0 0 1 12 14"/>',
};
const STYLE = `
.hoger{z-index:31}
.bildlage{position:absolute;inset:0;z-index:30;display:flex;flex-direction:column;background:var(--sg-bakgrund);color:var(--sg-text-2)}
.bildlage .bly{flex:1;min-height:0;display:flex;align-items:center;justify-content:center;overflow:hidden}
.bildlage .blruta{position:relative}
.kort.sgsida.sgbild,.kort.sgdator.sgbild{grid-template-columns:minmax(0,1fr) min(300px,28%)!important}
.bildlage img{display:block;width:100%;height:100%;user-select:none;-webkit-user-drag:none}
.bildlage .sken{position:absolute;border-radius:50%;transform:translate(-50%,-50%);pointer-events:none;mix-blend-mode:screen}
.bildlage .blp{position:absolute;width:44px;height:44px;margin:-22px 0 0 -22px;padding:0;border:0;background:none;cursor:pointer;display:flex;align-items:center;justify-content:center;border-radius:50%}
.bildlage .blp svg{width:26px;height:26px;padding:3px;border-radius:50%;box-sizing:content-box;fill:none;stroke:var(--sg-bild-punkt);stroke-width:1.6;background:var(--sg-bild-punkt-bg);box-shadow:0 0 0 2px var(--sg-bild-punkt-ring)}
.bildlage .blp.pa svg{fill:var(--sg-bild-pa);stroke:var(--sg-bild-ink);background:var(--sg-bild-pa-bg);box-shadow:0 0 0 3px var(--sg-bild-pa)}
.bildlage .blp.oppen svg{fill:var(--sg-bild-oppen);stroke:var(--sg-bild-ink);background:var(--sg-bild-oppen-bg);box-shadow:0 0 0 3px var(--sg-bild-oppen)}
.bildlage .blp.okand svg{stroke-dasharray:2 2;opacity:.85;background:var(--sg-bild-okand-bg)}
.bildlage .blp:focus-visible{outline:3px solid var(--sg-bild-punkt);outline-offset:1px}
.bildlage .blverktyg{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:6px 8px;padding:6px 8px;background:var(--sg-bild-list);border-top:1px solid var(--sg-bild-list-kant)}
.bildlage .blverktyg button{min-width:44px;min-height:44px;padding:0 12px;border-radius:var(--sg-r);border:1px solid var(--sg-kant);background:var(--sg-kontroll);color:var(--sg-text);font:inherit;font-size:var(--sg-fs);cursor:pointer}
.bildlage .blverktyg button:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px}
.bildlage .blnamn{color:var(--sg-bild-punkt);min-width:9em;text-align:center;font-size:var(--sg-fs)}
.bildlage .blnamn small{display:block;font-size:var(--sg-fs-s)}
`;

const modeKey = (elev) => (elev > 8 ? "day" : elev > -6 ? "dusk" : "night");
const LIGHT_NAME = { day: "by day", dusk: "at dusk", night: "at night", dag: "by day", skymning: "at dusk", natt: "at night" };
const FILE_ID = { day: "dag", dusk: "skymning", night: "natt" };
const readLS = () => { try { const v = localStorage.getItem(LS); return v === "pa" ? "turnedOn" : v === "av" ? "of" : v; } catch (e) { return null; } };
const autoValid = () => { const v = readLS(); return !!v && v.startsWith("auto:") && Date.now() - Number(v.slice(5)) < AUTO_VALID; };
const LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
const UNKNOWN = { unavailable: "unavailable", unknown: "unknown state", jammed: "is jammed", opening: "opening", closing: "closing", locking: "locking", unlocking: "unlocking" };
const saveLS = (v) => { try { if (v) localStorage.setItem(LS, v); else localStorage.removeItem(LS); } catch (e) {} };

export default {
  start(ctx) {
    const k = this.k = ctx.card; this.ctx = ctx;
    this.view = 0; this.turnedOn = false; this.index = null; this.pace = new FrameRate(); this.autoDone = false; this.sig = ""; this.stopped = false; this.url = new Map();
    const area = this.k._data?.drawn && this.k._drawingFiles;
    this.base = area?.files?.["bild/index.json"] ? area.url + "bild/" : LOCAL ? new URL("../../sgbild/", import.meta.url).href : null;
    this.rad = k._ovRow("bildlage");
    this.rad.innerHTML = `${ICON}<span class="ovt" role="status"></span><button type="button" data-act="toggle" aria-pressed="false">Show as images</button>`;
    this.el = { t: this.rad.querySelector(".ovt"), b: this.rad.querySelector('[data-act="toggle"]') };
    this.el.b.addEventListener("click", (e) => { e.stopPropagation(); this.turnedOn ? this.of(true) : this.strikeOn(true); });
    this.loadIndex().then(() => { if (this.stopped) return; if (this.index && (readLS() === "turnedOn" || autoValid())) this.strikeOn(false); else this.drawRow(); });
  },

  async loadIndex() {
    this.retrieved = Date.now();
    try {
      let d = null;
      try { if (!this.k._data?.drawn) d = await this.k._readOut(KEY); } catch (e) {}
      if ((!d || !d.views) && this.base) { const r = await fetch(this.base + "index.json", { cache: "no-cache" }); if (r.ok) d = await r.json().then(asNew); }
      if (!d || !Array.isArray(d.views) || !d.views.length || !d.prefix) throw new Error("no index");
      if (!this.index || d.prefix !== this.index.prefix) { this.index = d; this.url.clear(); this.view = Math.min(this.view, d.views.length - 1); }
    } catch (e) { if (!this.index) this.index = null; }
  },

  async imageUrl(nameLabel) {
    if (this.base) return this.base + nameLabel;
    const c = this.url.get(nameLabel); if (c && c.t > Date.now()) return c.u;
    const u = await imageUrl(this.k._hassLive || this.k._hass, "sgbild", nameLabel, 90000); this.url.set(nameLabel, { u, t: Date.now() + 86400e3 }); return u;
  },
  drawRow(extra) {
    const I = this.index;
    this.el.b.hidden = !I; this.el.b.textContent = this.turnedOn ? "Show 3D" : "Show as images"; this.el.b.setAttribute("aria-pressed", String(this.turnedOn));
    const when = I && I.created ? shortDate(this.k._hassLive || this.k._hass, I.created) : "";
    this.el.t.innerHTML = extra ? esc(extra) : !I ? "<b>Image mode:</b> the images are not made yet (made in the house build after the next update of the house model)."
      : this.turnedOn ? `<b>Image mode:</b> images instead of 3D <span class="ovs">${esc(say("(made {a})", { a: when }))}</span>`
      : `<b>Image mode:</b> ${esc(say(readLS() === "of" ? "off – does not switch by itself" : "off – turns on by itself if 3D is slow"))}`;
  },
  strikeOn(ofUser, reason) {
    if (!this.index || this.turnedOn || this.stopped || (!ofUser && this.k._rest && this.k._rest.idling)) return;
    const k = this.k; this.turnedOn = true; if (ofUser) saveLS("turnedOn");

    const hg = k.shadowRoot.querySelector(".hoger");
    if (hg && !this.hgListening) { this.hgListening = 1; hg.addEventListener("click", (e) => { if (this.turnedOn && e.target.closest(".lgk,.sgk")) { saveLS("of"); this.of(false); } }, true); }
    if (!k.shadowRoot.querySelector("#sgbl-stil")) { const s = document.createElement("style"); s.id = "sgbl-stil"; s.textContent = STYLE; k.shadowRoot.appendChild(s); }
    const o = this.ov = document.createElement("div"); o.className = "bildlage"; o.setAttribute("role", "region"); o.setAttribute("aria-label", "The house as images");
    o.innerHTML = `<div class="bly"><div class="blruta"><img alt=""><div class="blsken" aria-hidden="true"></div><div class="blpunkter"></div></div></div>
      <div class="blverktyg"><button type="button" data-act="previous" aria-label="Previous view">◀</button><span class="blnamn" aria-live="polite"></span>
      <button type="button" data-act="next" aria-label="Next view">▶</button><button type="button" data-act="3d">Show 3D</button></div>`;
    k.shadowRoot.querySelector(".ram").appendChild(o);
    o.addEventListener("click", (e) => this.click(e));
    this.ro = new ResizeObserver(() => this.fit()); this.ro.observe(o.querySelector(".bly"));
    const img = o.querySelector("img"); img.addEventListener("error", () => this.drawRow("The image could not be loaded – try again later or press Show 3D."));
    k._paused = true; if (k._raf) { cancelAnimationFrame(k._raf); k._raf = 0; }
    this.sig = ""; this.draw(true); this.drawRow(reason);
    if (ofUser) o.querySelector('[data-act="next"]').focus();
    this.reload();
  },
  reload() {
    if (Date.now() - (this.retrieved || 0) < RELOAD) return;
    this.loadIndex().then(() => { if (this.turnedOn) { this.sig = ""; this.draw(true); } });
  },
  of(ofUser) {
    if (!this.turnedOn) return;
    const k = this.k; this.turnedOn = false; if (ofUser) saveLS("of");
    if (this.ro) this.ro.disconnect(); if (this.ov) this.ov.remove(); this.ov = null; this.resolve();
    k._paused = false; k._drawNow();
    this.drawRow(); if (ofUser) (this.el.b.offsetParent ? this.el.b : k._canvas).focus();
  },
  fit() {
    const I = this.index, o = this.ov; if (!I || !o) return;
    const y = o.querySelector(".bly"), W = y.clientWidth, H = y.clientHeight, isIt = I.width / I.height;
    const w = Math.min(W, H * isIt), r = o.querySelector(".blruta");
    r.style.width = Math.floor(w) + "px"; r.style.height = Math.floor(w / isIt) + "px";

    const m = this.k._frame_el.style, goal = Math.floor(W / isIt);

    const kc = this.k._card, fr = this.k._frame_el.style;
    if (!kc.classList.contains("smal")) { kc.classList.add("sgbild"); const rw = this.k._frame_el.clientWidth, tb = o.querySelector(".blverktyg").offsetHeight; fr.setProperty("aspect-ratio", "auto", "important"); fr.setProperty("height", Math.ceil(rw / isIt) + tb + "px", "important"); fr.setProperty("max-height", "none", "important"); return; }
    if (kc.classList.contains("sgbild")) { this.resolve(); }
    if (this.shrunk ? Math.abs(H - goal) > 3 : H - goal > 8 && w >= W - 3) { this.shrunk = 1; m.setProperty("min-height", "0px", "important"); m.setProperty("height", parseFloat(getComputedStyle(this.k._frame_el).height) - H + goal + "px", "important"); }
  },
  resolve() { if (this.k && this.k._card) { this.k._card.classList.remove("sgbild"); const f = this.k._frame_el.style; ["aspect-ratio", "height", "max-height"].forEach((p) => f.removeProperty(p)); } if (this.shrunk) { this.shrunk = 0; const m = this.k._frame_el.style; m.removeProperty("height"); m.removeProperty("min-height"); } },
  light() {
    const k = this.k, h = k._hassLive || k._hass, E = (k._data && k._data.entityList) || {}, s = h && h.states && h.states[E.sun || "sun.sun"];
    const elev = k._nightOn ? -20 : k._sunExt ? k._sunExt.elev : s && s.attributes && s.attributes.elevation != null ? Number(s.attributes.elevation) : 35;
    const ids = (this.index.light || []).map((l) => l.id), l = modeKey(elev);
    return ids.includes(FILE_ID[l]) ? FILE_ID[l] : ids.includes(l) ? l : k._nightOn && ids.includes(FILE_ID.dusk) ? FILE_ID.dusk : ids[0];   // a home without a picture of the night: the evening is nearer than the day
  },

  draw(force) {
    const I = this.index, o = this.ov; if (!I || !o) return;
    const k = this.k, h = k._hass && k._hass.timeTravel == null ? k._hass : k._hassLive, st = (h && h.states) || {}, V = I.views[this.view % I.views.length], lj = this.light();
    const P = (V.points || []).filter((p) => st[p.ent] && k.profileAllows(p.ent)).sort((a, b) => a.y - b.y || a.x - b.x);
    const sig = V.id + lj + P.map((p) => { const x = st[p.ent]; return x.state + (x.attributes.brightness || "") + (x.attributes.rgb_color || ""); }).join("|");
    if (!force && sig === this.sig) return; this.sig = sig;
    const img = o.querySelector("img"), nameLabel = `${I.prefix}-${V.id}-${lj}.jpg`;
    if (img.dataset.namn !== nameLabel) {
      img.dataset.namn = nameLabel;
      this.imageUrl(nameLabel).then((u) => { if (img.dataset.namn === nameLabel) img.setAttribute("src", u); })
        .catch(() => this.drawRow("The image could not be fetched from HA – try again later or press Show 3D."));
    }
    img.alt = say("Picture of the house: {a}, {b}", { a: say(V.nameLabel).toLowerCase(), b: say(LIGHT_NAME[lj] || lj) });
    o.querySelector(".blnamn").innerHTML = `${esc(say(V.nameLabel))}<small>${esc(say(LIGHT_NAME[lj] || lj).replace(/^./, (c) => c.toUpperCase()))} · ${esc(say("{a} of {b}", { a: this.view % I.views.length + 1, b: I.views.length }))}</small>`;
    let sheen = "", buttons = "";
    const width = o.querySelector(".blruta").clientWidth || 600;
    for (const p of P) {
      const x = st[p.ent], dom = p.ent.split(".")[0], nameLabel = nameOn(h, p.ent);
      const turnedOn = x.state === "on" || x.state === "open" || x.state === "opening" || x.state === "unlocked", unknown = x.state in UNKNOWN && !turnedOn;
      let condition;
      if (dom === "light") {
        condition = turnedOn ? "on (light)" : "off (light)";
        if (turnedOn) {
          const br = x.attributes.brightness != null ? Math.max(0.15, x.attributes.brightness / 255) : 1, c = x.attributes.rgb_color || [255, 200, 120], d = Math.round(width * (V.indoor ? 0.07 : 0.11) * (0.5 + br));
          sheen += `<span class="sken" style="left:${p.x * 100}%;top:${p.y * 100}%;width:${d}px;height:${d}px;background:radial-gradient(circle,rgba(${c.join(",")},${(0.55 * br + 0.25).toFixed(2)}) 0,rgba(${c.join(",")},0) 70%)"></span>`;
        }
      } else if (dom === "lock") condition = x.state === "locked" ? "locked" : x.state === "unlocked" ? "unlocked" : UNKNOWN[x.state] || x.state;
      else if (dom === "camera") condition = UNKNOWN[x.state] || "live picture";
      else if (dom === "cover") condition = x.state === "open" ? "open" : x.state === "closed" ? "closed" : UNKNOWN[x.state] || x.state;
      else condition = x.state === "on" ? "open" : x.state === "off" ? "closed" : UNKNOWN[x.state] || x.state;
      if (dom === "light" && unknown) condition = UNKNOWN[x.state];
      condition = say(condition);
      const kl = unknown ? " okand" : dom === "light" ? (turnedOn ? " pa" : "") : turnedOn ? " oppen" : "";
      const aria = dom === "light" && !unknown ? `aria-pressed="${turnedOn}" aria-label="${esc(nameLabel)}"` : p.cctv ? `aria-label="${esc(say("{a}. Show live picture", { a: nameLabel }))}"` : `aria-label="${esc(say("{a}, {b}. Show details", { a: nameLabel, b: condition }))}"`;
      buttons += `<button type="button" class="blp${kl}" data-ent="${esc(p.ent)}"${p.cctv ? ` data-kam="${esc(p.cctv)}"` : ""} style="left:${p.x * 100}%;top:${p.y * 100}%" ${aria} title="${esc(nameLabel)} – ${esc(condition)}"><svg viewBox="0 0 24 24" aria-hidden="true">${SYMBOL[dom] || SYMBOL.binary_sensor}</svg></button>`;
    }
    o.querySelector(".blsken").innerHTML = sheen;
    const pl = o.querySelector(".blpunkter"), focus = this.ov.contains(k.shadowRoot.activeElement) && k.shadowRoot.activeElement.dataset.ent;
    pl.innerHTML = buttons;
    if (focus) { const b = pl.querySelector(`[data-ent="${CSS.escape(focus)}"]`); if (b) b.focus(); }
    this.fit();
  },
  click(e) {
    const b = e.target.closest("button"); if (!b || !this.ov.contains(b)) return;
    e.stopPropagation();
    const I = this.index; if (!I) return;
    const n = I.views.length;
    if (b.dataset.act === "next") { this.view = (this.view + 1) % n; return this.draw(true); }
    if (b.dataset.act === "previous") { this.view = (this.view + n - 1) % n; return this.draw(true); }
    if (b.dataset.act === "3d") return this.of(true);
    const id = b.dataset.ent; if (!id) return;
    if (b.dataset.kam) return Promise.all([import("./camera-live.js"), import("./camera-data.js")]).then(([L, D]) => { D.discover(this.k._hass); (this.live ||= new L.CctvLive(this.k)).openUp(b.dataset.kam); });
    if (!b.classList.contains("okand")) this.k._control.press(id); else this.k._moreInfo(id);
  },
  update() { if (this.turnedOn) { this.draw(false); this.reload(); } },



  instant(t) {
    const k = this.k; if (this.turnedOn || this.autoDone || !this.index || k._fpsGuard || readLS() === "of") return;


    const gap = this.lastT ? t - this.lastT : 0; this.lastT = t;
    if (document.hidden || performance.now() < 20000 || gap > 400) { this.pace.tick(t, false); return; }
    const fps = this.pace.tick(t, true); if (fps == null) return;
    this.autoDone = true;
    if (fps < SLUGGISH) { saveLS("auto:" + Date.now()); this.strikeOn(false, say("3D ran sluggishly here ({a} frames/s) – showing images instead. Tap Show 3D to go back.", { a: Math.round(fps) })); }
  },
  stop() { this.stopped = true; this.of(false); if (this.k) { this.k._paused = false; this.k._ovTakeAway("bildlage"); } },
};
