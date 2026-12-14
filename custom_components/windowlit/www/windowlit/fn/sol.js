// Riktig sol (PLAN-3D fas 1): solens läge räknat ur husets koordinater (hus.json omgivning.geo) och klockan, varje minut.
// Ljuset faller från rätt väderstreck: huset är vridet ~133° mot modellens axlar (verklig norr = omgivning.geo.norr).
// Utan funktionen: som förut (sun.sun och norr = -z). kort._solTid (Date/ms/ISO) låser klockan – för testsidan och senare tidsresan (fas 2).
// Fas 3c: solskivan syns på himlen i rätt väderstreck och höjd, och knappen Solbana ritar dagens bana med uppgång, högst och nedgång.
// Följer Tidsresan och vald årstid (kort._arstidDatum). Under horisonten: ingen skiva, bara bågen.
import { THREE, textSkylt, frigor, kl, glodTex } from "../oversikt.js";
const RAD = Math.PI / 180, R = 150;   // solens avstånd från tomtens mitt (m) – innanför kamerans far

// NOAA:s förenklade formel (±0,5°). Azimut i grader medurs från norr, höjd i grader över horisonten.
export function solLage(d, lat, lon) {
  const n = d.getTime() / 86400000 + 2440587.5 - 2451545.0;
  const L = (280.46 + 0.9856474 * n) % 360, g = ((357.528 + 0.9856003 * n) % 360) * RAD;
  const lam = (L + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD, eps = (23.439 - 0.0000004 * n) * RAD;
  const ra = Math.atan2(Math.cos(eps) * Math.sin(lam), Math.cos(lam)), dec = Math.asin(Math.sin(eps) * Math.sin(lam));
  const gmst = (18.697374558 + 24.06570982441908 * n) % 24, H = (gmst * 15 + lon) * RAD - ra, phi = lat * RAD;
  const el = Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(H));
  const az = Math.atan2(-Math.sin(H), Math.tan(dec) * Math.cos(phi) - Math.sin(phi) * Math.cos(H));
  return { elev: el / RAD, az: ((az / RAD) % 360 + 360) % 360 };
}

// upp- och nedgång (solens överkant vid horisonten, −0,833°) för dygnet d, sökt minut för minut
export function solDygn(d, lat, lon) {
  const t0 = new Date(d); t0.setHours(0, 0, 0, 0);
  let upp = null, ned = null, max = -90, prev = solLage(t0, lat, lon).elev;
  for (let m = 1; m <= 1440; m++) {
    const t = new Date(t0.getTime() + m * 60000), e = solLage(t, lat, lon).elev;
    max = Math.max(max, e);
    if (prev < -0.833 && e >= -0.833 && !upp) upp = t;
    if (prev >= -0.833 && e < -0.833) ned = t;
    prev = e;
  }
  return { upp, ned, max };
}

const VADERSTRECK = ["norr", "nordost", "öster", "sydost", "söder", "sydväst", "väster", "nordväst"];
export const vaderstreck = (az) => VADERSTRECK[Math.round(((az % 360) + 360) % 360 / 45) % 8];
const IKON = '<svg class="ovi" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10m0-5 1.4 3h-2.8zm0 20-1.4-3h2.8zM2 12l3-1.4v2.8zm20 0-3 1.4v-2.8zM4.9 4.9l3.1 1.1-2 2zm14.2 14.2-3.1-1.1 2-2zM4.9 19.1l1.1-3.1 2 2zm14.2-14.2-1.1 3.1-2-2z"/></svg>';

function skivTextur() {
  return glodTex([[0, "rgba(255,255,245,1)"], [0.32, "rgba(255,246,214,1)"], [0.42, "rgba(255,220,150,0.55)"], [1, "rgba(255,200,120,0)"]]);
}
const LS_BANA = "sg_hus_solbana";

export default {
  start(ctx) {
    this.k = ctx.kort;
    const g = this.k._data && this.k._data.omgivning && this.k._data.omgivning.geo;
    this.rad = this.k._ovRad("sol");
    if (!g) { this.rad.innerHTML = IKON + '<span class="ovt">Riktig sol: husets läge saknas i modellen (hus.json).</span>'; return; }
    this.g = g; this.dygn = null;
    try { this.bana = localStorage.getItem(LS_BANA) === "1"; } catch (e) { this.bana = false; }
    this.rad.innerHTML = IKON + '<span class="ovt"></span><span class="ovk"><button type="button" data-act="bana" aria-pressed="false">Solbana</button><button type="button" data-act="solin" aria-expanded="false" aria-controls="sg-solin">Sol i rummen</button></span>' +
      '<div class="solinbox" id="sg-solin" hidden><style>.solinbox{flex:1 1 100%;margin-top:4px}.solinbox ul{list-style:none;margin:4px 0;padding:0;display:flex;flex-direction:column;gap:6px}.solinbox p{margin:4px 0}.solnu{font-weight:700;border:1px solid currentColor;border-radius:4px;padding:0 4px}</style><p class="solinrub"></p><p class="solingolv"></p><div class="solinlista" aria-live="polite" aria-busy="false"></div></div>';
    this.txt = this.rad.querySelector(".ovt"); this.knapp = this.rad.querySelector("[data-act=bana]");
    this.solinKnapp = this.rad.querySelector("[data-act=solin]"); this.solinBox = this.rad.querySelector(".solinbox");
    this.solinKnapp.addEventListener("click", () => { this.solinOppen = !this.solinOppen; this.solinSig = null; this.tick(); });
    this.knapp.addEventListener("click", () => { this.bana = !this.bana; try { localStorage.setItem(LS_BANA, this.bana ? "1" : "0"); } catch (e) {} this.banaSig = null; this.tick(); });
    this.k._solVerklig = true;
    this.tick();
    this.t = setInterval(() => this.tick(), 60000);
  },
  nu() { const t = this.k._solTid, d = t != null ? new Date(t) : new Date(); return this.k._arstidDatum ? this.k._arstidDatum(d) : d; },
  tick() {
    if (!this.g || !this.k._scen) return;
    if (this.scen !== this.k._scen) { this.scen = this.k._scen; this.sp = null; this.bg = null; this.banaSig = null; this.golvBort(); }   // scenen byggd om
    const nu = this.nu(), p = solLage(nu, this.g.lat, this.g.lon);
    this.k._solExt = p;
    this.k._tillamp();
    const dag = nu.toDateString();
    if (!this.dygn || this.dygn.dag !== dag) this.dygn = Object.assign({ dag }, solDygn(nu, this.g.lat, this.g.lon));
    const { upp, ned, max } = this.dygn;
    let t;
    if (!upp && !ned) t = max < -0.833 ? "Solen går inte upp i dag (polarnatt)." : `Solen står i <b>${vaderstreck(p.az)}, ${Math.round(p.elev)}° upp</b> <span class="ovs">· går inte ner i dag (midnattssol)</span>`;
    else {
      const uppe = p.elev > -0.833;
      const lage = uppe ? `Solen står i <b>${vaderstreck(p.az)}, ${Math.round(p.elev)}° upp</b>` : "Solen är <b>under horisonten</b>";
      // nästa ned-/uppgång kan ligga i morgon (ljusa sommarnätter: solen går ner efter midnatt)
      const imorgon = () => (this.dygn.morgon ||= solDygn(new Date(nu.getTime() + 86400000), this.g.lat, this.g.lon));
      const nNed = ned && ned > nu ? ned : uppe ? imorgon().ned : null, nUpp = upp && upp > nu ? upp : !uppe ? imorgon().upp : null;
      const nasta = uppe ? (nNed ? `går ner ${kl(nNed)}${nNed.getDate() !== nu.getDate() ? " i natt" : ""}` : "") : nUpp ? `går upp ${kl(nUpp)}` : "";
      const slutLjus = ned && upp && ned < upp ? imorgon().ned : ned;
      const ljus = upp && slutLjus && slutLjus > upp ? `${Math.floor((slutLjus - upp) / 3600000)} h ${Math.round(((slutLjus - upp) % 3600000) / 60000)} min dagsljus` : "";
      t = `${lage}${nasta ? ", " + nasta : ""} <span class="ovs">· ${[upp && !(nUpp && +nUpp === +upp && !uppe) && `upp ${kl(upp)}`, slutLjus && !(uppe && nNed && +nNed === +slutLjus) && `ned ${kl(slutLjus)}`, ljus].filter(Boolean).join(" · ")}</span>`;
    }
    if (this.txt) this.txt.innerHTML = "<b>Riktig sol</b> – " + t.replace(/^Solen/, "solen");   // DF2: "Namn – läge"
    if (this.knapp) this.knapp.setAttribute("aria-pressed", String(!!this.bana));
    this.skiva(p);
    this.ritaBana(nu);
    this.solIn(nu);
    this.k._ritaNu();
  },
  // solskivan: en sprite långt bort i solens riktning, skyms av huset (djuptest), dämpas av moln
  skiva(p) {
    const k = this.k;
    if (!this.sp) {
      this.sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: skivTextur(), transparent: true, depthWrite: false, fog: false, toneMapped: false }));
      this.sp.name = "sol_skiva"; this.sp.scale.set(26, 26, 1); this.sp.renderOrder = 1; k._scen.add(this.sp);
    }
    const uppe = p.elev > -0.833;
    this.sp.visible = uppe;
    if (!uppe) return;
    this.sp.position.copy(k._solPunkt(p.elev, p.az, R));
    const m = this.sp.material, l = Math.min(1, Math.max(0, (p.elev + 1) / 12));
    m.color.setRGB(1, 0.72 + 0.28 * l, 0.5 + 0.5 * l);
    m.opacity = 1 - 0.65 * Math.min(1, Math.max(0, k._moln || 0));
  },
  // dagens bana: punkter var 10:e minut över horisonten + skyltar för upp, högst och ned
  ritaBana(nu) {
    const k = this.k, sig = this.bana ? this.dygn.dag + "|" + (k._data.omgivning.geo.norr || "") : "";
    if (sig === this.banaSig) return;
    this.banaSig = sig;
    frigor(this.bg); this.bg = null;
    if (!this.bana) return;
    const g = new THREE.Group(); g.name = "sol_bana";
    const t0 = new Date(nu); t0.setHours(0, 0, 0, 0);
    const pts = []; let hog = null;
    for (let m = 0; m <= 1440; m += 10) {
      const t = new Date(t0.getTime() + m * 60000), p = solLage(t, this.g.lat, this.g.lon);
      if (p.elev > -0.833) { pts.push(k._solPunkt(Math.max(p.elev, 0), p.az, R)); if (!hog || p.elev > hog.p.elev) hog = { t, p }; }
      else if (pts.length && pts[pts.length - 1] !== null) pts.push(null);
    }
    const seg = [];
    for (let i = 1; i < pts.length; i++) if (pts[i] && pts[i - 1]) seg.push(pts[i - 1], pts[i]);
    if (seg.length) {
      const l = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(seg), new THREE.LineBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.9, fog: false, toneMapped: false }));
      l.renderOrder = 1; g.add(l);
    }
    const { upp, ned } = this.dygn;
    const skylt = (text, t, lyft) => {
      if (!t) return;
      const p = solLage(t, this.g.lat, this.g.lon), s = textSkylt([text], { bredd: 320, hojd: 110, skala: 16, ram: "#ffd27a" });
      s.position.copy(k._solPunkt(Math.max(p.elev, 0) + lyft, p.az, R)); g.add(s);
    };
    skylt(`Upp ${kl(upp)}`, upp, 4);
    if (hog && hog.p.elev > 2) skylt(`Högst ${kl(hog.t)} · ${Math.round(hog.p.elev)}°`, hog.t, 5);
    skylt(`Ned ${kl(ned)}`, ned, 4);
    k._scen.add(g); this.bg = g;
  },
  // LG-7: när når solen in i rummen den här dagen? Räknas om när dagen eller modellen byts, listan visar "sol nu" varje minut.
  solIn(nu) {
    if (!this.solinBox) return;
    this.solinKnapp.setAttribute("aria-expanded", String(!!this.solinOppen)); this.solinBox.hidden = !this.solinOppen;
    if (!this.solinOppen) { this.solinNr = (this.solinNr || 0) + 1; this.solinSig = null; this.golvBort(); return; }
    this.solGolv(nu);
    const lista = this.solinBox.querySelector(".solinlista"), sig = nu.toDateString() + "|" + (this.g.norr || "") + "|" + (this.k._data && this.k._data.objekt ? this.k._data.objekt.length : 0);
    this.solinBox.querySelector(".solinrub").innerHTML = `Direkt sol genom fönstren <b>${nu.toLocaleDateString("sv-SE", { day: "numeric", month: "long" })}</b> <span class="ovs">· följer Årstid och Tidsresan · räknat på 3D-modellen: bara det som är ritat skuggar</span>`;
    if (sig === this.solinSig) { if (this.solinRes) lista.innerHTML = this.solinHtml(this.solinRes, nu); return; }
    this.solinSig = sig; this.solinRes = null;
    const nr = this.solinNr = (this.solinNr || 0) + 1;
    lista.setAttribute("aria-busy", "true"); lista.textContent = "Räknar solen i rummen …";
    import("./solin.js").then(({ solIRummen, solHtml }) => {
      this.solinHtml = solHtml;
      return solIRummen(this.k, nu, this.g, () => new Promise((r) => setTimeout(() => r(nr === this.solinNr), 0)));
    }).then((res) => {
      if (!res || nr !== this.solinNr) return;
      this.solinRes = res; lista.setAttribute("aria-busy", "false"); lista.innerHTML = this.solinHtml(res, this.nu());
    }).catch((e) => { if (nr !== this.solinNr) return; console.error("sg-hus-3d: sol i rummen", e); lista.setAttribute("aria-busy", "false"); lista.textContent = "Kunde inte räkna solen i rummen."; this.solinSig = null; });
  },
  // LG-7b: golvet färgas där solen når just nu. Räknas om var 5:e minut (eller när tiden, modellen eller norr ändras); en pågående räkning får bli klar, så att Tidsresan inte svälter ut den.
  async solGolv(nu) {
    const k = this.k, sig = [Math.floor(+nu / 300000), this.g.norr || "", k._data && k._data.objekt ? k._data.objekt.length : 0].join("|");
    if (sig === this.golvSig || this.golvKor) return;
    const nr = this.golvNr = (this.golvNr || 0) + 1, kvar = () => nr === this.golvNr, p = this.solinBox.querySelector(".solingolv");
    this.golvSig = sig; this.golvKor = true;
    if (!p.textContent) p.textContent = "Räknar solen på golven …";
    try {
      const { solPaGolvet, ritaGolv, golvHtml } = await import("./solin.js");
      const res = kvar() && await solPaGolvet(k, nu, this.g, () => new Promise((r) => setTimeout(() => r(kvar()), 0)));
      if (!res || !kvar()) return;
      (this.golvG || []).forEach(frigor); this.golvG = ritaGolv(k, res); p.innerHTML = golvHtml(res, nu); k._ritaNu();
    } catch (e) { if (!kvar()) return; console.error("sg-hus-3d: sol på golvet", e); (this.golvG || []).forEach(frigor); this.golvG = null; p.textContent = "Kunde inte räkna solen på golven."; }
    this.golvKor = false;
    if (this.solinOppen) this.solGolv(this.nu());
  },
  golvBort() {
    this.golvNr = (this.golvNr || 0) + 1; this.golvSig = null; this.golvKor = false;
    (this.golvG || []).forEach(frigor); this.golvG = null;
    if (this.solinBox) this.solinBox.querySelector(".solingolv").textContent = "";
  },
  stopp() {
    this.solinOppen = false; this.golvBort();
    this.solinNr = (this.solinNr || 0) + 1;
    clearInterval(this.t);
    frigor(this.sp); this.sp = null; frigor(this.bg); this.bg = null; this.banaSig = null;
    if (this.k) { this.k._solExt = null; this.k._solVerklig = false; this.k._ovTaBort("sol"); if (this.k._scen) this.k._tillamp(); }
  },
};
