// Riktig sol (PLAN-3D fas 1): solens läge räknat ur husets koordinater (hus.json omgivning.geo) och klockan, varje minut.
// Ljuset faller från rätt väderstreck: huset är vridet ~133° mot modellens axlar (verklig norr = omgivning.geo.norr).
// Utan funktionen: som förut (sun.sun och norr = -z). kort._solTid (Date/ms/ISO) låser klockan – för testsidan och senare tidsresan (fas 2).
// Fas 3c: solskivan syns på himlen i rätt väderstreck och höjd, och knappen Solbana ritar dagens bana med uppgång, högst och nedgång.
// Följer Tidsresan och vald årstid (kort._arstidDatum). Under horisonten: ingen skiva, bara bågen.
import { THREE, textSign, release, kl, glowTex } from "../oversikt.js";
const ROW = Math.PI / 180, R = 150;   // solens avstånd från tomtens mitt (m) – innanför kamerans far

// NOAA:s förenklade formel (±0,5°). Azimut i grader medurs från norr, höjd i grader över horisonten.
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

// UD-PV5: husets egna koordinater (hus.json) går före; annars HA:s hemposition (config). null = inget läge alls.
export function sunGeo(data, hass) {
  const g = (data && data.surroundings && data.surroundings.geo) || {};
  if (Number.isFinite(g.lat) && Number.isFinite(g.lon)) return g;
  const c = (hass && hass.config) || {}, lat = c.latitude, lon = c.longitude;
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || (!lat && !lon)) return null;   // 0,0 = läget inte ifyllt i HA
  return { ...g, lat, lon };
}

// upp- och nedgång (solens överkant vid horisonten, −0,833°) för dygnet d, sökt minut för minut
export function sunFullDay(d, lat, lon) {
  const t0 = new Date(d); t0.setHours(0, 0, 0, 0);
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

const COMPASS_POINT = ["norr", "nordost", "öster", "sydost", "söder", "sydväst", "väster", "nordväst"];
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
    if (!g) { this.rad.innerHTML = ICON + '<span class="ovt">Riktig sol: hemmets läge saknas. Ställ in det i Home Assistant.</span>'; return; }
    this.g = g; this.fullDay = null;
    try { this.track = localStorage.getItem(LS_TRACK) === "1"; } catch (e) { this.track = false; }
    this.rad.innerHTML = ICON + '<span class="ovt"></span><span class="ovk"><button type="button" data-act="track" aria-pressed="false">Solbana</button><button type="button" data-act="solin" aria-expanded="false" aria-controls="sg-solin">Sol i rummen</button></span>' +
      '<div class="solinbox" id="sg-solin" hidden><style>.solinbox{flex:1 1 100%;margin-top:4px}.solinbox ul{list-style:none;margin:4px 0;padding:0;display:flex;flex-direction:column;gap:6px}.solinbox p{margin:4px 0}.solnu{font-weight:700;border:1px solid currentColor;border-radius:4px;padding:0 4px}</style><p class="solinrub"></p><p class="solingolv"></p><div class="solinlista" aria-live="polite" aria-busy="false"></div></div>';
    this.txt = this.rad.querySelector(".ovt"); this.button = this.rad.querySelector("[data-act=track]");
    this.sunBeamButton = this.rad.querySelector("[data-act=solin]"); this.sunBeamBox = this.rad.querySelector(".solinbox");
    this.sunBeamButton.addEventListener("click", () => { this.sunBeamOpen = !this.sunBeamOpen; this.sunBeamSig = null; this.tick(); });
    this.button.addEventListener("click", () => { this.track = !this.track; try { localStorage.setItem(LS_TRACK, this.track ? "1" : "0"); } catch (e) {} this.trackSig = null; this.tick(); });
    this.k._sunReal = true;
    this.tick();
    this.t = setInterval(() => this.tick(), 60000);
  },
  now() { const t = this.k._sunTime, d = t != null ? new Date(t) : new Date(); return this.k._seasonDate ? this.k._seasonDate(d) : d; },
  tick() {
    if (!this.g || !this.k._scen) return;
    if (this.scen !== this.k._scen) { this.scen = this.k._scen; this.sp = null; this.bg = null; this.trackSig = null; this.floorAway(); }   // scenen byggd om
    const now = this.now(), p = sunMode(now, this.g.lat, this.g.lon);
    this.k._sunExt = p;
    this.k._apply();
    const day = now.toDateString();
    if (!this.fullDay || this.fullDay.day !== day) this.fullDay = Object.assign({ day }, sunFullDay(now, this.g.lat, this.g.lon));
    const { up, down, max } = this.fullDay;
    let t;
    if (!up && !down) t = max < -0.833 ? "Solen går inte upp i dag (polarnatt)." : `Solen står i <b>${compassPoint(p.az)}, ${Math.round(p.elev)}° upp</b> <span class="ovs">· går inte ner i dag (midnattssol)</span>`;
    else {
      const above = p.elev > -0.833;
      const modeKey = above ? `Solen står i <b>${compassPoint(p.az)}, ${Math.round(p.elev)}° upp</b>` : "Solen är <b>under horisonten</b>";
      // nästa ned-/uppgång kan ligga i morgon (ljusa sommarnätter: solen går ner efter midnatt)
      const tomorrow = () => (this.fullDay.morning ||= sunFullDay(new Date(now.getTime() + 86400000), this.g.lat, this.g.lon));
      const nDown = down && down > now ? down : above ? tomorrow().down : null, nUp = up && up > now ? up : !above ? tomorrow().up : null;
      const next = above ? (nDown ? `går ner ${kl(nDown)}${nDown.getDate() !== now.getDate() ? " i natt" : ""}` : "") : nUp ? `går upp ${kl(nUp)}` : "";
      const endLight = down && up && down < up ? tomorrow().down : down;
      const light = up && endLight && endLight > up ? `${Math.floor((endLight - up) / 3600000)} h ${Math.round(((endLight - up) % 3600000) / 60000)} min dagsljus` : "";
      t = `${modeKey}${next ? ", " + next : ""} <span class="ovs">· ${[up && !(nUp && +nUp === +up && !above) && `upp ${kl(up)}`, endLight && !(above && nDown && +nDown === +endLight) && `ned ${kl(endLight)}`, light].filter(Boolean).join(" · ")}</span>`;
    }
    if (this.txt) this.txt.innerHTML = "<b>Riktig sol</b> – " + t.replace(/^Solen/, "solen");   // DF2: "Namn – läge"
    if (this.button) this.button.setAttribute("aria-pressed", String(!!this.track));
    this.slab(p);
    this.drawTrack(now);
    this.sunIn(now);
    this.k._drawNow();
  },
  // solskivan: en sprite långt bort i solens riktning, skyms av huset (djuptest), dämpas av moln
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
  // dagens bana: punkter var 10:e minut över horisonten + skyltar för upp, högst och ned
  drawTrack(now) {
    const k = this.k, sig = this.track ? this.fullDay.day + "|" + (this.g.north || "") : "";
    if (sig === this.trackSig) return;
    this.trackSig = sig;
    release(this.bg); this.bg = null;
    if (!this.track) return;
    const g = new THREE.Group(); g.name = "sol_bana";
    const t0 = new Date(now); t0.setHours(0, 0, 0, 0);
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
      const p = sunMode(t, this.g.lat, this.g.lon), s = textSign([text], { width: 320, height: 110, scale: 16, frame: "#ffd27a" });
      s.position.copy(k._sunPoint(Math.max(p.elev, 0) + lift, p.az, R)); g.add(s);
    };
    sign(`Upp ${kl(up)}`, up, 4);
    if (high && high.p.elev > 2) sign(`Högst ${kl(high.t)} · ${Math.round(high.p.elev)}°`, high.t, 5);
    sign(`Ned ${kl(down)}`, down, 4);
    k._scen.add(g); this.bg = g;
  },
  // LG-7: när når solen in i rummen den här dagen? Räknas om när dagen eller modellen byts, listan visar "sol nu" varje minut.
  sunIn(now) {
    if (!this.sunBeamBox) return;
    this.sunBeamButton.setAttribute("aria-expanded", String(!!this.sunBeamOpen)); this.sunBeamBox.hidden = !this.sunBeamOpen;
    if (!this.sunBeamOpen) { this.sunBeamNr = (this.sunBeamNr || 0) + 1; this.sunBeamSig = null; this.floorAway(); return; }
    this.sunFloor(now);
    const itemList = this.sunBeamBox.querySelector(".solinlista"), sig = now.toDateString() + "|" + (this.g.north || "") + "|" + (this.k._data && this.k._data.object ? this.k._data.object.length : 0);
    this.sunBeamBox.querySelector(".solinrub").innerHTML = `Direkt sol genom fönstren <b>${now.toLocaleDateString(globalThis.sgLoc || "sv-SE", { day: "numeric", month: "long" })}</b> <span class="ovs">· följer Årstid och Tidsresan · räknat på 3D-modellen: bara det som är ritat skuggar</span>`;
    if (sig === this.sunBeamSig) { if (this.sunBeamRes) itemList.innerHTML = this.sunBeamHtml(this.sunBeamRes, now); return; }
    this.sunBeamSig = sig; this.sunBeamRes = null;
    const nr = this.sunBeamNr = (this.sunBeamNr || 0) + 1;
    itemList.setAttribute("aria-busy", "true"); itemList.textContent = "Räknar solen i rummen …";
    import("./solin.js").then(({ sunITheRooms, sunHtml }) => {
      this.sunBeamHtml = sunHtml;
      return sunITheRooms(this.k, now, this.g, () => new Promise((r) => setTimeout(() => r(nr === this.sunBeamNr), 0)));
    }).then((res) => {
      if (!res || nr !== this.sunBeamNr) return;
      this.sunBeamRes = res; itemList.setAttribute("aria-busy", "false"); itemList.innerHTML = this.sunBeamHtml(res, this.now());
    }).catch((e) => { if (nr !== this.sunBeamNr) return; console.error("sg-hus-3d: sol i rummen", e); itemList.setAttribute("aria-busy", "false"); itemList.textContent = "Kunde inte räkna solen i rummen."; this.sunBeamSig = null; });
  },
  // LG-7b: golvet färgas där solen når just nu. Räknas om var 5:e minut (eller när tiden, modellen eller norr ändras); en pågående räkning får bli klar, så att Tidsresan inte svälter ut den.
  async sunFloor(now) {
    const k = this.k, sig = [Math.floor(+now / 300000), this.g.north || "", k._data && k._data.object ? k._data.object.length : 0].join("|");
    if (sig === this.floorSig || this.floorRun) return;
    const nr = this.floorNr = (this.floorNr || 0) + 1, remaining = () => nr === this.floorNr, p = this.sunBeamBox.querySelector(".solingolv");
    this.floorSig = sig; this.floorRun = true;
    if (!p.textContent) p.textContent = "Räknar solen på golven …";
    try {
      const { sunOnTheFloor, drawFloor, floorHtml } = await import("./solin.js");
      const res = remaining() && await sunOnTheFloor(k, now, this.g, () => new Promise((r) => setTimeout(() => r(remaining()), 0)));
      if (!res || !remaining()) return;
      (this.floorG || []).forEach(release); this.floorG = drawFloor(k, res); p.innerHTML = floorHtml(res, now); k._drawNow();
    } catch (e) { if (!remaining()) return; console.error("sg-hus-3d: sol på golvet", e); (this.floorG || []).forEach(release); this.floorG = null; p.textContent = "Kunde inte räkna solen på golven."; }
    this.floorRun = false;
    if (this.sunBeamOpen) this.sunFloor(this.now());
  },
  floorAway() {
    this.floorNr = (this.floorNr || 0) + 1; this.floorSig = null; this.floorRun = false;
    (this.floorG || []).forEach(release); this.floorG = null;
    if (this.sunBeamBox) this.sunBeamBox.querySelector(".solingolv").textContent = "";
  },
  stop() {
    this.sunBeamOpen = false; this.floorAway();
    this.sunBeamNr = (this.sunBeamNr || 0) + 1;
    clearInterval(this.t);
    release(this.sp); this.sp = null; release(this.bg); this.bg = null; this.trackSig = null;
    if (this.k) { this.k._sunExt = null; this.k._sunReal = false; this.k._ovTakeAway("sun"); if (this.k._scen) this.k._apply(); }
  },
};
