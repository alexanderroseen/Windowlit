// Värmebalans (PLAN-3D fas 3b): ett läge i Klimat inne, bara för admin. Laddas av fn/klimat.js när knappen trycks.
// - Golven färgas efter avvikelsen från målet (önskad temp, SmartVärme) över 7 eller 30 dygn – timmedel ur HA:s långtidsstatistik
//   (recorder/statistics_during_period), inte just nu. Skylt "+2,3°" per rum; listan ger ett förslag per rum utifrån värmekällan.
// - Värmekälla per rum: hus.json rum[].varme (golv|element|elelement|ingen), admin rättar i "Värmekällor…" → sg_varme.varme.
// - Givaren (fjärrvärmecentralens inomhusgivare) som symbol i 3D, "Vad givaren ser", "Bästa platsen" (statistik + solsimulering
//   på innerväggarna), admin flyttar den (tryck i 3D eller knapp). Flera givare = centralen styr på medlet.
// - Justeringslogg sg_varme.logg med före/efter (snitt 3 dygn före mot 3 dygn efter; golvvärmen är trög). Syns även i Tidsresan.
// Sanning: HA:s statistik. Härlett (och sagt som "förslag"): avvikelse, husets snitt, råd, bästa platsen. Vi styr aldrig värmen.
// Lagring sg_varme = {mal?, givare?: [{lage: [x, z], rum, namn}], varme: {rum: typ}, ejOppnas: [objekt], logg: [{t, text, rum?}]}.
import { esc, tal, data, textSkylt, frigor, riktning, THREE, tecken, sprite, duk } from "../oversikt.js";
import { hinder, skyms } from "./stralar.js";
import { solLage } from "./sol.js";

export const KEY = "sg_varme";
const H = 3600e3, DYGN = 24 * H;
export const VARME_TYP = { golv: "golvvärme", element: "element", elelement: "elelement", ingen: "ingen egen värme" };
const arTyp = (x) => typeof x === "string" && Object.prototype.hasOwnProperty.call(VARME_TYP, x);
const MAXLOGG = 200, MAXTEXT = 200;

// ---------- lagringen (delas med fn/sensorer.js och fn/tid.js) ----------
export function normal(v) {
  v = v && typeof v === "object" && !Array.isArray(v) ? Object.assign({}, v) : {};
  if (!v.varme || typeof v.varme !== "object" || Array.isArray(v.varme)) v.varme = {};
  v.varme = Object.fromEntries(Object.entries(v.varme).filter(([, t]) => arTyp(t)));
  v.ejOppnas = Array.isArray(v.ejOppnas) ? v.ejOppnas.filter((x) => typeof x === "string") : [];
  if (!Array.isArray(v.logg)) v.logg = [];
  v.logg = v.logg.filter((x) => x && Number.isFinite(x.t) && x.t > 1.5e12 && typeof x.text === "string").map((x) => { const y = { t: x.t, text: x.text.slice(0, MAXTEXT) }; if (typeof x.rum === "string") y.rum = x.rum; return y; });
  if (Array.isArray(v.givare)) v.givare = v.givare.filter((g) => g && Array.isArray(g.lage) && g.lage.length === 2 && g.lage.every(Number.isFinite));
  if (!Array.isArray(v.givare) || !v.givare.length) delete v.givare;
  if (!Number.isFinite(v.mal) || v.mal < 10 || v.mal > 30) delete v.mal;
  return v;
}
export async function lasVarme(kort) { return normal(await kort._lasa(KEY)); }
// läs om → ändra → skriv (bara admin; HA nekar annars)
export async function sparaVarme(kort, andra) {
  return normal(await kort._andra(KEY, (v) => { andra(v); }, normal));
}
export const sparFel = (e) => (/unauthor/i.test(String(e && (e.code || e.message))) ? "Bara admin kan ändra det här." : "Kunde inte spara i HA. Försök igen.");
export const varmeInfo = (kort) => data(kort).varme || {};
export const varmeFor = (kort, v, rumId) => (v && v.varme && arTyp(v.varme[rumId]) ? v.varme[rumId] : ((kort._rum || []).find((r) => r.id === rumId) || {}).varme || "element");
export const givareLista = (kort, v) => (v && v.givare && v.givare.length ? v.givare : varmeInfo(kort).givare || []);
const rumNamn = (kort, id) => { const r = (kort._rum || []).find((q) => q.id === id); return r ? r.namn : id || "okänt rum"; };
const kortNamn = (n) => String(n || "").replace(/\s*\(.*\)\s*/, "").trim();
const plus = (d) => (d > 0.04 ? "+" : "") + tal(d) + "°";
const datum = (t) => new Date(t).toLocaleDateString("sv-SE", { day: "numeric", month: "short" }).replace(/\.$/, "") + " " + new Date(t).toLocaleTimeString("sv-SE", { hour: "2-digit", minute: "2-digit" });
const medel = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);

// avvikelse → färg: blått kallare, grönt ±0,5°, gult/rött varmare (samma som teckenförklaringen)
const SKALA = [[-2.5, 0x4a8cff], [-1.2, 0x3fc6c0], [-0.5, 0x46c46e], [0.5, 0x46c46e], [1.4, 0xffd23d], [2.5, 0xff6a3d]];
function avvFarg(d) {
  if (d <= SKALA[0][0]) return new THREE.Color(SKALA[0][1]);
  for (let i = 1; i < SKALA.length; i++) { const [t1, c1] = SKALA[i], [t0, c0] = SKALA[i - 1]; if (d <= t1) return new THREE.Color(c0).lerp(new THREE.Color(c1), (d - t0) / (t1 - t0)); }
  return new THREE.Color(SKALA[SKALA.length - 1][1]);
}

// givar-symbolen: termometer i en ring (egen form, inte bara färg). Förslaget: streckad ring.
function givarSprite(forslag) {
  const c = duk();
  const x = c.getContext("2d");
  x.beginPath(); x.arc(64, 64, 52, 0, Math.PI * 2); x.fillStyle = forslag ? "rgba(20,26,46,0.75)" : "rgba(20,26,46,0.94)"; x.fill();
  x.lineWidth = 9; x.strokeStyle = forslag ? "#9fe0ff" : "#ffffff"; if (forslag) x.setLineDash([14, 10]); x.stroke(); x.setLineDash([]);
  x.fillStyle = forslag ? "#9fe0ff" : "#ff8a5c"; x.strokeStyle = "#ffffff"; x.lineWidth = 4;
  x.beginPath(); x.moveTo(56, 34); x.arc(64, 34, 8, Math.PI, 0); x.lineTo(72, 78); x.lineTo(56, 78); x.closePath(); x.fill(); x.stroke();
  x.beginPath(); x.arc(64, 86, 14, 0, Math.PI * 2); x.fill(); x.stroke();
  const tex = tecken(c);
  const sp = sprite(tex);
  sp.renderOrder = 26; sp.scale.set(0.9, 0.9, 1);
  return sp;
}

export class Balans {
  constructor(klimat) {
    this.kl = klimat; this.k = klimat.k; this.dygn = 7; this.cache = {}; this.v = normal(null);
    this.el = document.createElement("div"); this.el.className = "ovbalans";
    this.oppen = { rum: true, givare: true, logg: false, kallor: false };
    this.el.addEventListener("click", (e) => this.klick(e));
    this.el.addEventListener("submit", (e) => { e.preventDefault(); if (e.target.dataset.f === "logg") this.sparaLogg(e.target); else if (e.target.dataset.f === "kallor") this.sparaKallor(e.target); });
    this.el.addEventListener("toggle", (e) => { if (e.target.tagName === "DETAILS" && e.target.dataset.d) this.oppen[e.target.dataset.d] = e.target.open; }, true);
    this.el.addEventListener("keydown", (e) => { if (e.key === "Escape" && this.flyttar != null) { e.stopPropagation(); this.avbrytFlytt("Flytten avbröts."); } });
    this.skyltar = new Map();
  }
  get admin() { return this.k.arAdmin(); }

  // ---------- data ----------
  async start() {
    this.status = "hamtar"; this.rita();
    try { this.v = await lasVarme(this.k); } catch (e) { this.v = normal(null); this.lasFel = true; }
    await this.hamta();
  }
  async hamta() {
    const dygn = this.dygn, c = this.cache[dygn];
    if (c && Date.now() - c.t < H) { this.st = c.st; this.status = "ok"; this.rakna(); return this.visa(); }
    this.status = "hamtar"; this.rita();
    const nr = this.hamtNr = (this.hamtNr || 0) + 1;
    const k = this.k, h = k._hassLive || k._hass, grupper = (k._data.rumgrupper || []).filter((g) => g.temp);
    try {
      if (!h || !h.callWS) throw new Error("ingen källa");
      const r = await h.callWS({ type: "recorder/statistics_during_period", start_time: new Date(Date.now() - dygn * DYGN).toISOString(),
        statistic_ids: grupper.map((g) => g.temp), period: "hour", types: ["mean", "min", "max"], units: { temperature: "°C" } });
      const st = {};
      for (const g of grupper) st[g.id] = ((r && r[g.temp]) || []).map((x) => ({ t: typeof x.start === "number" ? x.start : Date.parse(x.start), m: x.mean })).filter((x) => Number.isFinite(x.m) && Number.isFinite(x.t));
      this.cache[dygn] = { t: Date.now(), st };
      if (nr !== this.hamtNr || dygn !== this.dygn) return;   // användaren hann byta period
      this.st = st; this.status = "ok";
    } catch (e) {
      console.warn("sg-hus-3d: kunde inte hämta statistiken", e);
      if (nr !== this.hamtNr || dygn !== this.dygn) return;
      this.st = null; this.status = "fel";
    }
    this.rakna(); this.visa();
  }
  // per rumsgrupp: medel, natt (00–06), dygn med data, stabilitet (spridning mellan dygnsmedel), värmekällor
  rakna() {
    const k = this.k, om = varmeInfo(k), ej = new Set(data(k).klimat_ej || []);
    this.mal = Number.isFinite(this.v.mal) ? this.v.mal : Number.isFinite(om.mal) ? om.mal : 22.5;
    this.rum = (k._data.rumgrupper || []).map((gr) => {
      const typer = {}; for (const r of gr.rum) (typer[varmeFor(k, this.v, r)] ||= []).push(r);
      const x = { gr, typer, finns: !!gr.temp, ej: ej.has(gr.id) };
      const l = this.st && this.st[gr.id];
      if (l && l.length) {
        x.medel = medel(l.map((p) => p.m)); x.dygn = l.length / 24;
        const natt = l.filter((p) => new Date(p.t).getHours() < 6); x.natt = natt.length >= 12 ? medel(natt.map((p) => p.m)) : null;
        const per = {}; for (const p of l) (per[new Date(p.t).toDateString()] ||= []).push(p.m);
        const dm = Object.values(per).filter((a) => a.length >= 12).map(medel), mm = medel(dm);
        x.spridning = dm.length > 1 ? Math.sqrt(medel(dm.map((v) => (v - mm) ** 2))) : null;
        x.avv = x.medel - this.mal;
      }
      x.bedoms = x.medel != null && x.dygn >= 3;
      // räknas in i husets snitt: uppvärmt av fjärrvärmen (golv/element), inte bastu/garage, inte bara elelement
      x.fjarr = !x.ej && !!(typer.golv || typer.element);
      return x;
    });
    const r = this.rum.filter((x) => x.bedoms && x.fjarr);
    this.snitt = r.length ? medel(r.map((x) => x.medel)) : null;
  }
  grupp(rumId) { const g = this.k._rumGrupp && this.k._rumGrupp[rumId]; return g && this.rum && this.rum.find((x) => x.gr.id === g.id); }

  // ---------- råd ----------
  rad(x) {
    const t = x.typer, bara = (typ) => Object.keys(t).length === 1 && t[typ];
    if (!x.finns) return { text: "ingen termometer – kan inte bedömas", kort: "ingen termometer" };
    if (x.medel == null) return { text: "ingen statistik ännu", kort: "ingen statistik" };
    if (!x.bedoms) return { text: `för lite data (${tal(x.dygn, 1)} dygn) – minst 3 dygn behövs`, kort: "för lite data" };
    if (x.ej) return { text: "räknas inte (bastu/ouppvärmt)", kort: "räknas inte" };
    if (bara("elelement")) return { text: "elelement – styrs inte av fjärrvärmen; räknas inte in i husets snitt", kort: "elelement" };
    const d = x.avv, nattKall = x.natt != null && x.natt < x.medel - 0.5;
    if (Math.abs(d) <= 0.5) return { text: "i balans", kort: "i balans" };
    const golv = !!t.golv, el = !!t.element;
    if (d > 0) {
      if (golv) return { text: `golvvärme: vrid ner rumstermostaten (står den på max?)${el ? " · element: dra ner ett steg" : ""}`, kort: "för varmt" };
      if (el) return { text: "element: dra ner termostaten ett steg", kort: "för varmt" };
      return { text: "ingen egen värme – blir varmt av rummen omkring", kort: "för varmt" };
    }
    const natt = nattKall ? `kallast på natten (${tal(x.natt)}°) · ` : "";
    if (el) return { text: `${natt}element: öppna termostaten fullt; hjälper inte det är det givarens plats eller för låg framledning`, kort: "för kallt" };
    if (golv) return { text: `${natt}golvvärme: vrid upp rumstermostaten`, kort: "för kallt" };
    return { text: `${natt}ingen egen värme – får värme från rummen omkring`, kort: "för kallt" };
  }
  kallorText(x) {
    return Object.entries(x.typer).map(([typ, rum]) => `${VARME_TYP[typ]}${Object.keys(x.typer).length > 1 || rum.length < x.gr.rum.length ? ` (${rum.map((r) => kortNamn(rumNamn(this.k, r))).join(", ")})` : ""}`).join(" · ");
  }

  // ---------- givaren ----------
  givare() { return givareLista(this.k, this.v).map((g) => Object.assign({}, g, { rum: this.k._rumVid(g.lage[0], g.lage[1]) ? this.k._rumVid(g.lage[0], g.lage[1]).id : g.rum })); }
  vadSer() {
    const gl = this.givare(); if (!gl.length) return "Ingen givare utsatt.";
    const ser = gl.map((g) => ({ g, x: this.grupp(g.rum) }));
    const namn = ser.map((s) => kortNamn(rumNamn(this.k, s.g.rum))).join(" och ");
    const med = ser.filter((s) => s.x && s.x.bedoms);
    if (!med.length) return `Givaren i ${esc(namn)}: rummet har ingen termometer med statistik – sätt en termometer bredvid givaren en vecka för att se vad den ser.`;
    const gv = medel(med.map((s) => s.x.medel)), ut = [];
    const kall = this.rum.filter((x) => x.bedoms && x.fjarr).sort((a, b) => a.medel - b.medel)[0];
    let t = `${gl.length > 1 ? "Givarna" : "Givaren"} i ${esc(namn)} ${gl.length > 1 ? "läser i medel" : "läser"} ${tal(gv)}°`;
    if (med.length < gl.length) t += ` (bara ${med.length} av ${gl.length} har termometer)`;
    if (this.snitt != null) { const d = gv - this.snitt; ut.push(`${Math.abs(d) < 0.3 ? "nära" : tal(Math.abs(d)) + "° " + (d > 0 ? "varmare än" : "kallare än")} husets snitt (${tal(this.snitt)}°)`); }
    if (kall && !med.some((s) => s.x === kall)) ut.push(`${tal(gv - kall.medel)}° varmare än ${esc(kall.gr.namn)} (${tal(kall.medel)}°)`);
    t += ut.length ? ", " + ut.join(" och ") : "";
    if (this.snitt != null && gv - this.snitt > 0.5) t += ". Centralen tror att huset är varmare än det är och sänker värmen för tidigt → rum med element blir kalla.";
    else if (this.snitt != null && gv - this.snitt < -0.5) t += ". Centralen tror att huset är kallare än det är och värmer för mycket.";
    else t += ". Givaren följer huset bra.";
    return t;
  }
  // kandidatrum ur statistiken: inte badrum, sovrum, kök, rum med elelement eller golvvärme, inte bastu/garage
  kandidater() {
    if (this.snitt == null) return [];
    const ej = new Set(varmeInfo(this.k).ej_givare || ["badrum", "sovrum", "kok", "wc"]);
    return this.rum.filter((x) => x.bedoms && x.fjarr && !x.gr.rum.some((r) => ej.has(r)) && !x.typer.golv && !x.typer.elelement)
      .map((x) => ({ x, poang: Math.abs(x.medel - this.snitt) + 0.5 * (x.spridning || 0) })).sort((a, b) => a.poang - b.poang);
  }

  // solsimulering: punkter på innerväggarna i vistelserummen 1,6 m upp; timmar direkt sol per år genom fönstren (glaset genomskinligt;
  // väggar, tak, takfot och veranda skymmer – möbler och träd räknas inte). Sol var 14:e dag var 30:e min → varje träff = 7 h.
  async simulera() {
    const nr = this.simNr = (this.simNr || 0) + 1;
    try { await this.simulera1(nr); }
    catch (e) { console.error("sg-hus-3d: solsimuleringen", e); this.simFel = "Solsimuleringen misslyckades."; }
    finally { if (nr === this.simNr) { this.simulerar = null; if (this.aktiv) this.visa(); } }
  }
  async simulera1(nr) {
    const k = this.k, geo = data(k).geo; if (!geo) { this.simFel = "Husets läge saknas (omgivning.geo)."; return this.visa(); }
    this.simulerar = 0; this.simVisad = 0; this.simT = performance.now(); this.visa();
    // skymmande delar: modellens trianglar (väggar med fönsterhål, tak, takfot, veranda …), inte glas, möbler, lampor, träd eller mark
    const B = k._objBox(), fon = [], vagg = [], occ = hinder(k);
    for (const [n, b] of B) { if (/^(fonster_|altandorr_)/.test(n)) fon.push(b.clone().expandByScalar(0.05)); else if (/^vagg_/.test(n)) vagg.push(b.clone().expandByScalar(0.06)); }
    const om = varmeInfo(k), km = typeof om.kamin === "string" ? k._foremalMitt(om.kamin) : null, kamin = km ? [km.x, km.z] : Array.isArray(om.kamin) ? om.kamin : null, vistelse = new Set(om.vistelse || ["tv", "allrum", "matsal", "relax", "omkl", "kontor"]);
    const pkt = [], v3 = new THREE.Vector3();
    for (const r of k._rum) {
      if (!vistelse.has(r.id) || !r.box || varmeFor(k, this.v, r.id) === "elelement") continue;
      const [x0, z0, x1, z1] = r.box, kanter = [[x0, z0, x1, z0, 0, -1], [x0, z1, x1, z1, 0, 1], [x0, z0, x0, z1, -1, 0], [x1, z0, x1, z1, 1, 0]];
      for (const [ax, az, bx, bz, nx, nz] of kanter) {
        const L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.floor((L - 0.8) / 0.5));
        for (let i = 0; i <= n; i++) {
          const f = (0.4 + i * (L - 0.8) / Math.max(1, n)) / L, wx = ax + (bx - ax) * f, wz = az + (bz - az) * f;
          const ut = k._rumVid(wx + nx * 0.4, wz + nz * 0.4); if (!ut || ut.id === r.id) continue;   // ytterväggar hoppas över
          if (!vagg.some((b) => b.containsPoint(v3.set(wx, 1.6, wz)))) continue;                     // öppet mellan rummen (matsal–vardagsrum)
          const x = wx - nx * 0.15, z = wz - nz * 0.15;
          let fonAvst = Infinity; for (const b of fon) fonAvst = Math.min(fonAvst, b.distanceToPoint(v3.set(x, 1.0, z)));
          pkt.push({ x, z, rum: r.id, mot: ut.id, sol: 0, fonAvst, kaminAvst: kamin ? Math.hypot(x - kamin[0], z - kamin[1]) : Infinity });
        }
      }
    }
    const dirs = [], ar = new Date().getFullYear();
    for (let d = 0; d < 365; d += 14) for (let m = 0; m < 1440; m += 30) {
      const t = new Date(ar, 0, 4 + d, 0, m), s = solLage(t, geo.lat, geo.lon); if (s.elev < 2) continue;
      const [rx, rz] = riktning(k, s.az), c = Math.cos(s.elev * Math.PI / 180);
      dirs.push(new THREE.Vector3(rx * c, Math.sin(s.elev * Math.PI / 180), rz * c));
    }
    const ray = new THREE.Ray(), p = new THREE.Vector3();
    for (let i = 0; i < pkt.length; i++) {
      const q = pkt[i]; p.set(q.x, 1.6, q.z);
      for (const d of dirs) {
        ray.set(p, d);
        if (!fon.some((b) => ray.intersectsBox(b))) continue;   // solen måste komma in genom ett fönster
        if (!skyms(occ, ray)) q.sol += 7;
      }
      if (performance.now() - this.simT > 12) {   // ge plattan andrum var 12:e ms; status var 25:e %
        const pr = Math.round(i / pkt.length * 100); if (pr - this.simVisad >= 25) { this.simVisad = pr; this.simulerar = pr; this.visaStatus(); }
        await new Promise((r) => setTimeout(r, 0)); this.simT = performance.now(); if (!this.aktiv || nr !== this.simNr) return;
      }
    }
    if (nr !== this.simNr) return;
    this.sim = pkt; this.simulerar = null;
    const bra = pkt.filter((q) => q.fonAvst >= 1.2 && q.kaminAvst >= 2.5);
    const rumPoang = (q) => { const x = this.grupp(q.rum); return x && x.bedoms && this.snitt != null ? Math.abs(x.medel - this.snitt) : 0.8; };
    const lever = new Set(["tv", "allrum", "matsal"]);
    const vagg1 = new Set();   // en punkt per vägg (rum + grannrum), tre väggar
    this.bast = bra.sort((a, b) => a.sol - b.sol || (lever.has(b.rum) - lever.has(a.rum)) || rumPoang(a) - rumPoang(b) || b.fonAvst - a.fonAvst)
      .filter((q) => { const n = q.rum + "|" + q.mot; if (vagg1.has(n)) return false; vagg1.add(n); return true; }).slice(0, 3);
    const f = om.forslag; this.vidForslag = f ? pkt.reduce((m, q) => { const d = Math.hypot(q.x - f.lage[0], q.z - f.lage[1]); return d < 0.6 && (!m || d < m.d) ? { d, sol: q.sol } : m; }, null) : null;
    this.visa();
  }

  // ---------- ritning ----------
  visa() { this.rita(); this.ritaKarta(); }
  visaStatus() { const s = this.el.querySelector(".ovsim"); if (s) s.textContent = `Räknar solen på innerväggarna … ${this.simulerar} %`; }
  rita() {
    const adm = this.admin;
    let h = `<p class="ovs">Värmebalans – avvikelse från målet ${tal(this.mal || 22.5)}° (timmedel${this.k._tidT != null ? `, de senaste ${this.dygn} dygnen – följer inte Tidsresan` : ""}) · `;
    h += `<span class="ovk ovk-in" role="group" aria-label="Period">${[7, 30].map((d) => `<button type="button" data-act="dygn" data-d="${d}" aria-pressed="${this.dygn === d}">${d} dygn</button>`).join("")}</span></p>`;
    if (this.status === "hamtar") { h += `<p class="ovs" aria-busy="true">Hämtar statistiken …</p>`; return this.satt(h); }
    if (this.status === "fel") { h += `<p class="ovs"><b>Kunde inte hämta statistiken.</b> Värmekartan (nu) fungerar ändå. <button type="button" data-act="igen">Försök igen</button></p>` + this.givareHtml(this.admin) + this.loggHtml(this.admin); return this.satt(h); }
    h += `<div class="ovskala ovskala-avv"><i aria-hidden="true"></i><span>Blått = kallare än målet · grönt = inom ±0,5° · gult/rött = varmare. Ofärgat = ingen termometer.</span></div>`;
    if (this.snitt != null) h += `<p class="ovs">Husets snitt (rum med golvvärme/element) ${tal(this.snitt)}° · förslag – ersätter inte en injustering av VVS-montören.</p>`;
    // fjärrvärmda rum först (störst avvikelse överst), sedan elelement, sist bastu/garage och rum utan data
    const vikt = (x) => (!x.bedoms ? 3 : x.ej ? 2 : x.fjarr ? 0 : 1);
    const sort = [...this.rum].sort((a, b) => vikt(a) - vikt(b) || (vikt(a) < 2 ? Math.abs(b.avv) - Math.abs(a.avv) : 0) || a.gr.namn.localeCompare(b.gr.namn, "sv"));
    const post = (x) => { const r = this.rad(x); return `<li><button type="button" class="ovpost" data-act="rum" data-g="${esc(x.gr.id)}">${esc(x.gr.namn)}${x.bedoms && !x.ej ? ` ${plus(x.avv)}` : ""}<span class="kat">${esc(r.text)} · ${esc(this.kallorText(x))}</span></button></li>`; };
    h += `<details class="ovlista" data-d="rum"${this.oppen.rum ? " open" : ""}><summary>Rum (${this.rum.filter((x) => x.bedoms).length} bedömda)</summary><ul>${sort.map(post).join("")}</ul>`;
    if (adm) h += `<button type="button" data-act="kallor" aria-expanded="${this.oppen.kallor}">Värmekällor…</button>` + (this.oppen.kallor ? this.kallorForm() : "");
    h += `</details>`;
    h += this.givareHtml(adm) + this.loggHtml(adm);
    if (this.lasFel) h += `<p class="ovs">Kunde inte läsa värmeinställningarna i HA – standard används.</p>`;
    this.satt(h);
  }
  satt(h) {
    if (h === this.html) return;
    const akt = this.k.shadowRoot.activeElement, fokus = akt && this.el.contains(akt) ? (akt.dataset.act || akt.name || akt.tagName) + "|" + (akt.dataset.g || akt.dataset.d || akt.dataset.i || "") : null;
    const varden = {}; for (const i of this.el.querySelectorAll("input,select")) if (i.name) varden[i.name] = i.value;
    this.el.innerHTML = h; this.html = h;
    for (const [n, v] of Object.entries(varden)) { const i = this.el.querySelector(`[name="${n}"]`); if (i && i.dataset.behall !== "0") i.value = v; }
    if (fokus) { const el = [...this.el.querySelectorAll("button,summary,input,select")].find((x) => (x.dataset.act || x.name || x.tagName) + "|" + (x.dataset.g || x.dataset.d || x.dataset.i || "") === fokus); if (el) el.focus(); }
  }
  kallorForm() {
    const k = this.k, ejK = new Set(varmeInfo(k).ej_kalla || data(k).klimat_ej || []), rum = (k._rum || []).filter((r) => r.box && !ejK.has(r.id));
    return `<form class="ovform" data-f="kallor" aria-label="Värmekälla per rum">${rum.map((r) => `<label>${esc(r.namn)}<select name="v_${esc(r.id)}">${Object.entries(VARME_TYP).map(([t, n]) => `<option value="${t}"${varmeFor(k, this.v, r.id) === t ? " selected" : ""}>${n}</option>`).join("")}</select></label>`).join("")}` +
      `<span class="ovk"><button type="submit">Spara</button><button type="button" data-act="kallorStd">Som i modellen</button></span></form>`;
  }
  givareHtml(adm) {
    const gl = this.givare(), om = varmeInfo(this.k);
    let h = `<details class="ovlista" data-d="givare"${this.oppen.givare ? " open" : ""}><summary>Givaren (${gl.length})</summary>`;
    h += `<p><b>Vad givaren ser:</b> ${this.vadSer()}</p>`;
    const kand = this.kandidater();
    h += `<p><b>Bästa platsen</b> <span class="ovs">(förslag)</span>: `;
    if (kand.length) h += `av rummen med termometer följer ${kand.slice(0, 3).map((c) => `${esc(c.x.gr.namn)} (${plus(c.x.medel - this.snitt)} mot snittet${c.x.spridning != null ? `, varierar ±${tal(c.x.spridning)}°/dygn` : ""})`).join(", ")} huset bäst. `;
    if (om.forslag) h += `Beslutad plats: ${esc(om.forslag.namn)}. ${esc(om.forslag.motivering || "")}`;
    h += `</p>`;
    if (this.simulerar != null) h += `<p class="ovs ovsim" role="status" aria-busy="true">Räknar solen på innerväggarna … ${this.simulerar} %</p>`;
    else if (this.sim) {
      h += `<p class="ovs">Solen på innerväggarna (${this.sim.length} punkter 1,6 m upp, timmar direkt sol per år, uppskattat): grön prick = ingen sol, gul/röd = sol. Bäst (ingen sol, ≥ 1,2 m från fönster, ≥ 2,5 m från kaminen):</p><ul>` +
        (this.vidForslag ? `<li class="ovs">Vid den beslutade platsen: ${this.vidForslag.sol ? `~${this.vidForslag.sol} h direkt sol per år (låg vintersol genom fönstret) – fundera på att sätta den längre in eller på en vägg utan sol` : "ingen direkt sol"}.</li>` : "") +
        this.bast.map((q, i) => `<li><button type="button" class="ovpost" data-act="bast" data-i="${i}">${esc(kortNamn(rumNamn(this.k, q.rum)))}, väggen mot ${esc(kortNamn(rumNamn(this.k, q.mot)))}<span class="kat">${q.sol ? `~${q.sol} h sol/år` : "ingen direkt sol"} · ${tal(q.fonAvst)} m från fönster · ${Number.isFinite(q.kaminAvst) ? tal(q.kaminAvst) + " m från kaminen" : ""}</span></button>${adm ? `<button type="button" data-act="hit" data-i="${i}" aria-label="Sätt givaren här: ${esc(kortNamn(rumNamn(this.k, q.rum)))}">Sätt givaren här</button>` : ""}</li>`).join("") + `</ul>`;
    } else h += `<button type="button" data-act="sim">Räkna solen på väggarna</button>`;
    if (this.simFel) h += `<p class="ovs">${esc(this.simFel)}</p>`;
    if (adm) {
      h += `<ul>${gl.map((g, i) => `<li class="ovs">${esc(g.namn || "Givaren")} – ${esc(rumNamn(this.k, g.rum))} <span class="ovk ovk-in"><button type="button" data-act="flytta" data-i="${i}" aria-pressed="${this.flyttar === i}">${this.flyttar === i ? "Tryck i 3D … (Avbryt)" : "Flytta i 3D"}</button>${om.forslag ? `<button type="button" data-act="tillForslag" data-i="${i}">Till beslutad plats</button>` : ""}${gl.length > 1 ? `<button type="button" data-act="taBort" data-i="${i}" aria-label="Ta bort ${esc(g.namn || "givaren")}">Ta bort</button>` : ""}</span></li>`).join("")}</ul>`;
      h += `<span class="ovk"><button type="button" data-act="ny">Lägg till givare</button></span><p class="ovs">Flera givare: centralen styr på medlet ("Rumsmedel"). Att flytta symbolen skrivs i justeringsloggen.</p>`;
    }
    return h + `</details>`;
  }
  // före/efter: snitt 3 dygn före mot 3 dygn efter (rummets termometer, annars husets snitt) ur den hämtade statistiken
  foreEfter(e) {
    const st = (this.cache[30] || this.cache[7] || {}).st; if (!st) return "";
    const x = e.rum && this.grupp(e.rum), id = x && x.finns ? x.gr.id : null;
    const serie = (fr, ti) => {
      if (id) { const l = (st[id] || []).filter((p) => p.t >= fr && p.t < ti); return l.length >= 24 ? medel(l.map((p) => p.m)) : null; }
      const v = this.rum.filter((r) => r.fjarr && st[r.gr.id]).map((r) => { const l = st[r.gr.id].filter((p) => p.t >= fr && p.t < ti); return l.length >= 24 ? medel(l.map((p) => p.m)) : null; }).filter((v) => v != null);
      return v.length ? medel(v) : null;
    };
    const fore = serie(e.t - 3 * DYGN, e.t), efterDygn = (Date.now() - e.t) / DYGN;
    if (fore == null) return "före/efter: ingen statistik från före (välj 30 dygn)";
    if (efterDygn < 3) return `före ${tal(fore)}° · efter: väntar (${tal(Math.max(0, efterDygn), 1)} av 3 dygn)`;
    const efter = serie(e.t, e.t + 3 * DYGN);
    return efter == null ? "före/efter: för lite data efter" : `${id ? esc(x.gr.namn) : "huset"}: före ${tal(fore)}° → efter ${tal(efter)}° (${plus(efter - fore)})`;
  }
  loggHtml(adm) {
    const l = [...this.v.logg].sort((a, b) => b.t - a.t), visa = l.slice(0, 10);
    let h = `<details class="ovlista" data-d="logg"${this.oppen.logg ? " open" : ""}><summary>Justeringar (${l.length})</summary>`;
    if (adm) h += `<form class="ovform" data-f="logg" aria-label="Ny justering"><label>Vad ändrades? <input name="text" type="text" maxlength="${MAXTEXT}" required placeholder="Badrum: golvtermostaten ner ett varv"></label>` +
      `<label>Rum <select name="rum"><option value="">Hela huset</option>${(this.k._rum || []).filter((r) => r.box).map((r) => `<option value="${esc(r.id)}">${esc(r.namn)}</option>`).join("")}</select></label><span class="ovk"><button type="submit">Spara</button></span></form>`;
    h += visa.length ? `<ul>${visa.map((e) => `<li class="ovs"><b>${datum(e.t)}</b> ${esc(e.text)}${e.rum && !e.text.includes(kortNamn(rumNamn(this.k, e.rum))) ? ` <span>(${esc(kortNamn(rumNamn(this.k, e.rum)))})</span>` : ""}<br><span>${this.foreEfter(e)}</span>${adm ? ` <button type="button" data-act="taBortLogg" data-t="${e.t}" aria-label="Ta bort justeringen ${esc(datum(e.t))}">Ta bort</button>` : ""}</li>`).join("")}</ul>` : `<p class="ovs">Inga justeringar ännu. Skriv vad du ändrar – ett rum i taget, 2–3 dygn mellan – så syns effekten här och i Tidsresan.</p>`;
    if (l.length > 10) h += `<p class="ovs">De 10 senaste visas; alla finns i Tidsresan (spåret Justeringar).</p>`;
    return h + `</details>`;
  }

  // golvfärg, skyltar, givare och solprickar i 3D
  ritaKarta() {
    const k = this.k; if (!k._scen || !this.aktiv) return;
    if (!this.grp) { this.grp = new THREE.Group(); this.grp.name = "varmebalans"; k._scen.add(this.grp); }
    const golv = {}, kvar = new Set();
    for (const x of this.rum || []) {
      golv[x.gr.id] = { c: 0, i: 0, over: true };
      if (!x.bedoms || x.ej) continue;   // bastu/garage: målet gäller inte där
      const c = avvFarg(x.avv), rader = [plus(x.avv)];
      if (x.natt != null && Math.abs(x.natt - x.medel) >= 0.5) rader.push(`natt ${plus(x.natt - this.mal)}`);
      const nyckel = rader.join("|") + c.getHexString();
      let sp = this.skyltar.get(x.gr.id);
      if (sp && sp.userData.nyckel !== nyckel) { frigor(sp); this.skyltar.delete(x.gr.id); sp = null; }
      if (!sp) {
        const p = this.kl.mitt(x.gr); if (!p) continue;
        sp = textSkylt(rader, { bredd: 320, hojd: rader.length > 1 ? 150 : 96, skala: 2.6, ram: "#" + c.getHexString() });
        sp.position.copy(p); sp.userData.nyckel = nyckel; this.grp.add(sp); this.skyltar.set(x.gr.id, sp);
      }
      kvar.add(x.gr.id); golv[x.gr.id] = { c: c.getHex(), i: 0.6, over: true };
    }
    for (const id of [...this.skyltar.keys()]) if (!kvar.has(id)) { frigor(this.skyltar.get(id)); this.skyltar.delete(id); }
    const sig = JSON.stringify(golv); if (sig !== this.golvSig) { this.golvSig = sig; k._golvSatt("klimat", golv); }
    // givare + beslutad plats
    if (this.gGrp) frigor(this.gGrp);
    this.gGrp = new THREE.Group(); this.gGrp.name = "givare";
    const lagg = (lage, namn, forslag) => {
      const s = givarSprite(forslag); s.position.set(lage[0], 1.6, lage[1]); this.gGrp.add(s);
      const t = textSkylt([namn], { bredd: 420, hojd: 84, skala: 2.1, ram: forslag ? "#9fe0ff" : "#ffffff" }); t.position.set(lage[0], 2.35, lage[1]); this.gGrp.add(t);
    };
    this.givare().forEach((g, i, a) => lagg(g.lage, a.length > 1 ? `Givare ${i + 1}` : "Givaren", false));
    const f = varmeInfo(k).forslag; if (f && !this.givare().some((g) => Math.hypot(g.lage[0] - f.lage[0], g.lage[1] - f.lage[1]) < 0.4)) lagg(f.lage, "Beslutad plats", true);
    if (this.sim) {
      const pos = [], col = [];
      for (const q of this.sim) { pos.push(q.x, 1.6, q.z); const c = q.sol === 0 ? new THREE.Color(0x46c46e) : q.sol < 30 ? new THREE.Color(0xffd23d) : new THREE.Color(0xff6a3d); col.push(c.r, c.g, c.b); }
      const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
      const pts = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.5, vertexColors: true, depthTest: false, transparent: true, toneMapped: false }));
      pts.renderOrder = 24; this.gGrp.add(pts);
      for (const q of this.bast || []) { const s = givarSprite(true); s.scale.set(0.55, 0.55, 1); s.position.set(q.x, 1.6, q.z); this.gGrp.add(s); }
    }
    k._scen.add(this.gGrp); k._ritaNu();
  }

  // ---------- händelser ----------
  async klick(e) {
    const b = e.target.closest("button"); if (!b || !this.el.contains(b)) return;
    const a = b.dataset.act, i = Number(b.dataset.i);
    if (!this.admin) return;   // Värmebalansen är bara för admin (HA nekar skrivning ändå)
    if (a === "dygn") { const d = Number(b.dataset.d); if (d !== this.dygn) { this.dygn = d; this.html = null; await this.hamta(); } }
    else if (a === "igen") { delete this.cache[this.dygn]; await this.hamta(); }
    else if (a === "rum") { const x = this.rum.find((r) => r.gr.id === b.dataset.g), p = x && this.kl.mitt(x.gr); if (p) this.k._flygTill(p.x, p.z, 14); }
    else if (a === "kallor") { this.oppen.kallor = !this.oppen.kallor; this.rita(); if (this.oppen.kallor) { const s = this.el.querySelector('form[data-f="kallor"] select'); if (s) s.focus(); } }
    else if (a === "kallorStd") { for (const s of this.el.querySelectorAll('form[data-f="kallor"] select')) { const r = this.k._rum.find((q) => "v_" + q.id === s.name); if (r) s.value = r.varme || "element"; } }
    else if (a === "sim") { this.simFel = null; this.simulera(); }
    else if (a === "bast" && this.bast[i]) this.k._flygTill(this.bast[i].x, this.bast[i].z, 9);
    else if (a === "hit" && this.bast[i]) await this.flyttaGivare(0, [this.bast[i].x, this.bast[i].z]);
    else if (a === "tillForslag") { const f = varmeInfo(this.k).forslag; if (f) await this.flyttaGivare(i, f.lage); }
    else if (a === "flytta") { if (this.flyttar === i) this.avbrytFlytt("Flytten avbröts."); else this.borjaFlytt(i); }
    else if (a === "ny") await this.andraGivare((l) => { const f = varmeInfo(this.k).forslag, lage = f ? f.lage : l[0].lage; l.push({ namn: `Givare ${l.length + 1}`, lage: [...lage], rum: this.k._rumVid(lage[0], lage[1]) ? this.k._rumVid(lage[0], lage[1]).id : null }); }, "Givare tillagd – flytta den dit den sitter.");
    else if (a === "taBort") await this.andraGivare((l) => l.splice(i, 1), "Givaren är borttagen.");
    else if (a === "taBortLogg") await this.spara((v) => { v.logg = v.logg.filter((x) => String(x.t) !== b.dataset.t); }, "Justeringen är borttagen.");
  }
  borjaFlytt(i) {
    this.flyttar = i; this.rita();
    this.escL = (e) => { if (e.key === "Escape" && this.flyttar != null) this.avbrytFlytt("Flytten avbröts."); };
    document.addEventListener("keydown", this.escL);
    this.kl.meddela("Tryck där givaren sitter i 3D (på golvet i rummet). Esc eller Avbryt avbryter.");
    this.k._tryckKrok = (e) => {
      const p = this.k._markPunkt(e, 1.6), r = p && this.k._rumVid(p.x, p.z);
      if (!r) { this.kl.meddela("Det är inte i ett rum – tryck inne i huset. Esc avbryter."); return true; }
      const n = this.flyttar; this.avbrytFlytt(null); this.flyttaGivare(n, [p.x, p.z]); return true;
    };
  }
  avbrytFlytt(t) { if (this.escL) { document.removeEventListener("keydown", this.escL); this.escL = null; } this.flyttar = null; if (this.k._tryckKrok) this.k._tryckKrok = null; if (t) this.kl.meddela(t); this.rita(); }
  async flyttaGivare(i, lage) {
    const r = this.k._rumVid(lage[0], lage[1]), rum = r ? r.id : null, l = [Math.round(lage[0] * 100) / 100, Math.round(lage[1] * 100) / 100];
    await this.andraGivare((g) => { if (!g[i]) g[i] = { namn: "Givaren" }; g[i].lage = l; g[i].rum = rum; }, `Givaren står nu i ${rumNamn(this.k, rum)}.`,
      { t: Date.now(), text: `Givaren flyttad till ${kortNamn(rumNamn(this.k, rum))}`, rum });
  }
  async andraGivare(andra, klar, logg) {
    await this.spara((v) => { const l = (v.givare && v.givare.length ? v.givare : (varmeInfo(this.k).givare || [])).map((g) => Object.assign({}, g, { lage: [...g.lage] })); andra(l); v.givare = l; if (logg) this.laggLogg(v, logg); }, klar);
  }
  laggLogg(v, e) { v.logg.push(e); if (v.logg.length > MAXLOGG) v.logg = v.logg.sort((a, b) => a.t - b.t).slice(-MAXLOGG); }
  async sparaLogg(f) {
    const text = String(f.elements.text.value || "").trim().slice(0, MAXTEXT), rum = f.elements.rum.value || null;
    if (!text) { this.kl.meddela("Skriv vad som ändrades."); f.elements.text.focus(); return; }
    await this.spara((v) => this.laggLogg(v, Object.assign({ t: Date.now(), text }, rum ? { rum } : {})), "Justeringen är sparad.");
    const i = this.el.querySelector('form[data-f="logg"] input'), r = this.el.querySelector('form[data-f="logg"] select'); if (r) r.value = ""; if (i) { i.value = ""; i.focus(); }
  }
  async sparaKallor(f) {
    const ny = {};
    const std = {};
    for (const s of f.querySelectorAll("select")) { const id = s.name.slice(2), r = this.k._rum.find((q) => q.id === id); if (r && arTyp(s.value)) { if (s.value !== (r.varme || "element")) ny[id] = s.value; else std[id] = true; } }
    this.oppen.kallor = false;
    await this.spara((v) => { const m = Object.assign({}, v.varme, ny); for (const id of Object.keys(std)) delete m[id]; v.varme = m; }, "Värmekällorna är sparade för alla skärmar.");
    const b = this.el.querySelector('[data-act="kallor"]'); if (b) b.focus();
  }
  async spara(andra, klar) {
    try { this.v = await sparaVarme(this.k, andra); this.kl.meddela(klar); }
    catch (e) { this.kl.meddela(sparFel(e)); }
    this.html = null; this.rakna(); this.visa();
    if (this.k._fn && this.k._fn.aktiva.get("tid") && this.k._fn.aktiva.get("tid").lasJusteringar) this.k._fn.aktiva.get("tid").lasJusteringar();
  }
  // ---------- livscykel ----------
  pa(rad, fore) { this.aktiv = true; rad.insertBefore(this.el, fore); this.html = null; return this.start(); }
  av() {
    this.aktiv = false; this.simNr = (this.simNr || 0) + 1; this.simulerar = null; this.avbrytFlytt(null);
    for (const sp of this.skyltar.values()) frigor(sp); this.skyltar.clear();
    if (this.grp) { frigor(this.grp); this.grp = null; }
    if (this.gGrp) { frigor(this.gGrp); this.gGrp = null; }
    this.golvSig = null; this.k._golvSatt("klimat", null);
    this.el.remove(); this.k._ritaNu();
  }
}
