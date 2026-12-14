// Klimat inne (PLAN-3D fas 3): temperatur och fukt per rum i klartext, och med "Värmekarta" golven färgade efter
// temperaturen med siffran på en skylt i varje rum (färgen bär aldrig betydelsen ensam). CO₂ tas med om en sensor finns.
// Läser rumsgruppernas termometrar (hus.json rumgrupper[].temp); fukt/CO₂ från samma apparat eller samma rumsgrupp.
// Följer Tidsresan av sig själv (temperatur och fukt finns i historiken). Bastun/garaget (omgivning.klimat_ej) räknas
// inte in i "Inne …", men visas i listan och på kartan. Admin har även "Värmebalans" (Fas 3b, fn/varme.js).
import { knapp, esc, tal, IKON, data, meddela, textSkylt, kallRuta, THREE, ovStatus, ovInne, strypt } from "../oversikt.js";
import { OPPNING, dorrTyp } from "./dorrtyp.js";   // AX-1: en innerdörr är ingen orsak till kyla

// färgskala: kallt blått → bra grönt → varmt gult/rött (samma som teckenförklaringen .ovskala i kortet)
const SKALA = [[16, 0x4a8cff], [18, 0x3fc6c0], [21, 0x46c46e], [24, 0xffd23d], [28, 0xff6a3d]];
export function tempFarg(v) {
  if (v <= SKALA[0][0]) return new THREE.Color(SKALA[0][1]);
  for (let i = 1; i < SKALA.length; i++) {
    const [t1, c1] = SKALA[i], [t0, c0] = SKALA[i - 1];
    if (v <= t1) return new THREE.Color(c0).lerp(new THREE.Color(c1), (v - t0) / (t1 - t0));
  }
  return new THREE.Color(SKALA[SKALA.length - 1][1]);
}
const ord = (v) => (v < 18 ? "kallt" : v > 24 ? "varmt" : "bra");
const varde = (s) => { if (!s || s.state === "unavailable" || s.state === "unknown") return null; const v = parseFloat(s.state); return Number.isFinite(v) ? v : null; };

// N13: datum för "svarar inte sedan" (I43), avvikelse mot mål eller bekväm nivå med orsak (I38), panelens mening (I39)
const datum = (iso) => { const t = new Date(iso); return Number.isNaN(+t) ? "" : t.toDateString() === new Date().toDateString() ? t.toLocaleTimeString("sv-SE", { hour: "2-digit", minute: "2-digit" }) : `${t.getDate()}/${t.getMonth() + 1}`; };
function avvik(r) {
  const m = r.mal, d = m != null ? r.t - m : r.t < 18 ? r.t - 18 : r.t > 24 ? r.t - 24 : 0;
  if (Math.abs(d) < (m != null ? 1 : 0.1)) return m != null ? `mål ${tal(m)}°` : "";
  const orsak = r.opp.length ? ` · ${r.opp[0]} ${/f[öo]nster/.test(r.opp[0]) ? "öppet" : "öppen"}` : "";
  return `${tal(Math.abs(d))}° ${d > 0 ? "över" : "under"} ${m != null ? `målet ${tal(m)}°` : "bekvämt"}${orsak}`;
}
function mening(inne) {
  const kalla = inne.filter((r) => r.t < (r.mal != null ? r.mal - 1 : 18)), varma = inne.filter((r) => r.t > (r.mal != null ? r.mal + 1 : 24));
  if (!kalla.length && !varma.length) return "Alla rum är bekväma";
  const del = (l, o) => (l.length === 1 ? `${l[0].gr.namn} är ${o}` : `${l.length} rum är ${o}a`);
  return [kalla.length && del(kalla, "kall"), varma.length && del(varma, "varm")].filter(Boolean).join(", ");
}

export default {
  start(ctx) {
    this.k = ctx.kort; this.rad = this.k._ovRad("klimat");
    this.inne = ovInne();
    this.statusEl = ovStatus();
    this.kalla = kallRuta();
    this.rad.append(this.inne, this.kalla, this.statusEl);
    this.karta = false; this.balans = false; this.oppen = false; this.skyltar = new Map();
    this.rad.addEventListener("click", (e) => this.klick(e));
    this.rad.addEventListener("toggle", (e) => { if (e.target.tagName === "DETAILS" && !e.target.classList.contains("ovkalla")) this.oppen = e.target.open; }, true);
    this.uppdatera(this.k._hass, true);
  },
  uppdatera(h, tvinga) {
    if (!h || !h.states || !this.k._scen) return;
    if (strypt(this, h, tvinga)) return;
    this.rum = this.las(h);
    this.rita();
    this.kalla.satt(h, this.kallPoster());
    if (this.karta) this.ritaKarta();
  },
  // källa och tid (#11): termometern i varje rum, och sensorn bakom fuktigast/CO₂ i sammanfattningen
  kallPoster() {
    const p = this.rum.filter((r) => r.finns).sort((a, b) => a.gr.namn.localeCompare(b.gr.namn, "sv")).map((r) => ({ vad: r.gr.namn, id: r.gr.temp }));
    const ej = new Set(data(this.k).klimat_ej || []), fukt = this.rum.filter((r) => r.t != null && !ej.has(r.gr.id) && r.f != null).sort((a, b) => b.f - a.f)[0], co2 = this.rum.filter((r) => r.co2 != null).sort((a, b) => b.co2 - a.co2)[0];
    if (fukt && fukt.fId) p.push({ vad: `Fukt ${fukt.gr.namn}`, id: fukt.fId });
    if (co2 && co2.co2Id) p.push({ vad: `CO₂ ${co2.gr.namn}`, id: co2.co2Id });
    return p;
  },
  // en post per rumsgrupp: {gr, t, f, co2, finns (har termometer), svarar}
  las(h) {
    const k = this.k, S = h.states, R = h.entities || {}, perDev = {}, perGrupp = {};
    for (const [id, s] of Object.entries(S)) {
      if (!id.startsWith("sensor.")) continue;
      const dc = s.attributes.device_class; if (dc !== "humidity" && dc !== "carbon_dioxide") continue;
      const r = R[id]; if (r && (r.hidden || r.hidden_by || r.disabled_by || r.entity_category)) continue;
      const v = varde(s); if (v == null) continue;
      const nyck = dc === "humidity" ? "f" : "co2";
      if (r && r.device_id) { const x = perDev[r.device_id] || (perDev[r.device_id] = {}); x[nyck] = v; x[nyck + "Id"] = id; }
      const rum = k._entRum(id), g = rum && k._rumGrupp && k._rumGrupp[rum];
      if (g) { const x = perGrupp[g.id] || (perGrupp[g.id] = {}); if (x[nyck] == null || v > x[nyck]) { x[nyck] = v; x[nyck + "Id"] = id; } }
    }
    // PR-2b: i ett ritat hus gäller bara de termometrar som bekräftats i listan "Det här hittade vi i ditt hem"
    const sys = k._data.ritad && k._fn && k._fn.sysLib && k._fn.sysLib.kopplingar(k, "varme"), ok = sys && new Set(sys.termometrar || []);
    // N13 (I38): orsak (öppen dörr/öppet fönster i samma rumsgrupp) och mål (termostatens börvärde) per rumsgrupp
    const opp = {}, mal = {};
    for (const [id, s] of Object.entries(S)) {
      const dom = id.slice(0, id.indexOf(".")); if (dom !== "climate" && !(dom === "binary_sensor" && s.state === "on" && OPPNING.has(s.attributes.device_class) && dorrTyp(k, id, s.attributes.device_class) !== "inne")) continue;
      const rum = k._entRum(id), g = rum && k._rumGrupp && k._rumGrupp[rum]; if (!g) continue;
      if (dom === "climate") { if (s.state === "off") continue; const v = Number(s.attributes.temperature); if (Number.isFinite(v)) mal[g.id] = v; }
      else (opp[g.id] || (opp[g.id] = [])).push(String(s.attributes.friendly_name || id).toLowerCase());
    }
    return (k._data.rumgrupper || []).map((gr) => {
      const temp = ok && gr.temp && !ok.has(gr.temp) ? null : gr.temp;
      const s = temp && S[temp], dev = temp && R[temp] && R[temp].device_id, a = (dev && perDev[dev]) || {}, b = perGrupp[gr.id] || {};
      return { gr, finns: !!s, t: varde(s), opp: opp[gr.id] || [], mal: mal[gr.id], sedan: s && varde(s) == null ? s.last_changed : null, f: a.f != null ? a.f : b.f != null ? b.f : null, co2: a.co2 != null ? a.co2 : b.co2 != null ? b.co2 : null,
        fId: a.f != null ? a.fId : b.fId, co2Id: a.co2 != null ? a.co2Id : b.co2Id };
    });
  },
  rita() {
    const ej = new Set(data(this.k).klimat_ej || []), inne = this.rum.filter((r) => r.t != null && !ej.has(r.gr.id));
    const ts = inne.map((r) => r.t), fukt = inne.filter((r) => r.f != null).sort((a, b) => b.f - a.f)[0];
    const co2 = this.rum.filter((r) => r.co2 != null).sort((a, b) => b.co2 - a.co2)[0];
    const bak = this.k._tidT != null, d2 = this.k.getAttribute("data-design") === "2";
    let sam;
    const harTemp = this.rum.some((r) => r.finns);
    if (!harTemp) sam = "<b>Inga termometrar i rummen</b>";
    else if (!ts.length) sam = "<b>Inga termometrar svarar</b>";
    else {
      const lo = Math.min(...ts), hi = Math.max(...ts);
      sam = `<b>Inne ${tal(lo)}${Math.abs(hi - lo) >= 0.1 ? "–" + tal(hi) : ""}°</b>`;
      if (fukt) sam += ` · fuktigast ${esc(fukt.gr.namn)} ${tal(fukt.f, 0)} %`;
    }
    if (d2 && ts.length) sam = `<b>${esc(mening(inne))}</b> · ${sam.replace(/<\/?b>/g, "")}`;   // N13 (I39): läget i en mening först
    if (co2) sam += ` · CO₂ högst ${esc(co2.gr.namn)} ${tal(co2.co2, 0)} ppm`;
    if (bak) sam += ` <span class="ovs">(vid vald tid)</span>`;
    const rad = (r) => {
      const txt = !r.finns ? "ingen termometer" : r.t == null ? `svarar inte${r.sedan ? " sedan " + datum(r.sedan) : ""} – rummet visas utan värde` : [`${tal(r.t)}°`, ej.has(r.gr.id) ? "" : avvik(r), r.f != null ? `${tal(r.f, 0)} %` : "", r.co2 != null ? `CO₂ ${tal(r.co2, 0)} ppm` : "", !ej.has(r.gr.id) && avvik(r) ? "" : ord(r.t)].filter(Boolean).join(" · ");
      return `<li><button type="button" class="ovpost" data-act="rum" data-g="${esc(r.gr.id)}">${esc(r.gr.namn)}<span class="kat">${esc(txt)}${ej.has(r.gr.id) && r.t != null ? " · räknas inte in i Inne" : ""}</span></button></li>`;
    };
    const medT = this.rum.filter((r) => r.t != null).length;
    const sort = [...this.rum].sort((a, b) => (b.t != null) - (a.t != null) || a.gr.namn.localeCompare(b.gr.namn, "sv"));
    const admin = this.k.arAdmin();
    if (this.balans && !admin) { this.sattBalans(false); return; }   // Värmebalans är bara för admin (Fas 3b)
    const html = IKON.termo + `<span class="ovt">${sam}</span>` +
      (harTemp ? `<span class="ovk"><button type="button" data-act="karta" aria-pressed="${this.karta}">Värmekarta</button>${admin ? `<button type="button" data-act="balans" aria-pressed="${this.balans}"${this.laddar ? ' aria-busy="true"' : ""}>Värmebalans</button>` : ""}</span>` : "") +
      (this.karta ? `<div class="ovskala"><i aria-hidden="true"></i><span>Blått = kallt (under 18°) · grönt = bra (18–24°) · gult/rött = varmt (över 24°). Ofärgat = ingen termometer.</span></div>` : "") +
      `<details class="ovlista"${this.oppen ? " open" : ""}><summary>Rum (${medT === this.rum.length ? medT : `${medT} av ${this.rum.length} med termometer`})</summary><ul>${sort.map(rad).join("")}</ul>` +
      `<p class="ovs">Tryck på ett rum för att flyga dit.</p></details>`;
    if (html === this.html) return;
    const akt = this.k.shadowRoot.activeElement, fokus = akt && this.inne.contains(akt) ? (akt.dataset.act || akt.tagName) + "|" + (akt.dataset.g || "") : null;
    this.inne.innerHTML = html; this.html = html;
    if (fokus) { const el = [...this.inne.querySelectorAll("button,summary")].find((x) => (x.dataset.act || x.tagName) + "|" + (x.dataset.g || "") === fokus); if (el) el.focus(); }
  },
  // mitten av rumsgruppens största rum
  mitt(gr) {
    let bast = null, yta = -1;
    for (const id of gr.rum) {
      const r = (this.k._rum || []).find((q) => q.id === id); if (!r || !r.box) continue;
      const a = (r.box[2] - r.box[0]) * (r.box[3] - r.box[1]); if (a > yta) { yta = a; bast = r; }
    }
    return bast ? new THREE.Vector3((bast.box[0] + bast.box[2]) / 2, 1.2, (bast.box[1] + bast.box[3]) / 2) : null;
  },
  ritaKarta() {
    const k = this.k; if (!k._scen) return;
    if (!this.grp) { this.grp = new THREE.Group(); this.grp.name = "klimat_skyltar"; k._scen.add(this.grp); }
    // alla rum får en post: utan värde = ofärgat (over), så att lampans färg eller rörelseglöden inte ser ut som en temperatur
    const golv = {}, kvar = new Set(); let andrat = false;
    for (const r of this.rum) {
      const id = r.gr.id;
      golv[id] = { c: 0, i: 0, over: true };
      if (r.t == null) continue;
      const c = tempFarg(r.t);
      const rader = [`${tal(r.t)}°`, [r.f != null ? `${tal(r.f, 0)} %` : "", r.co2 != null ? `${tal(r.co2, 0)} ppm` : ""].filter(Boolean).join(" · ")].filter(Boolean);
      const nyckel = rader.join("|") + c.getHexString();
      let sp = this.skyltar.get(id);
      if (!sp) {
        const p = this.mitt(r.gr); if (!p) continue;   // ingen plats för siffran → ingen färg heller
        andrat = true;
        sp = textSkylt(rader, { bredd: 320, hojd: rader.length > 1 ? 150 : 96, skala: 2.6, ram: "#" + c.getHexString() });
        sp.position.copy(p); sp.name = "klimat_" + id; sp.userData.nyckel = nyckel; sp.userData.rader = rader.length;
        this.grp.add(sp); this.skyltar.set(id, sp);
      } else if (sp.userData.nyckel !== nyckel) {
        if (sp.userData.rader !== rader.length) { this.taBortSkylt(id); this.skyltar.delete(id); this.ritaKarta(); return; }
        sp.userData.rita(rader, { ram: "#" + c.getHexString() }); sp.userData.nyckel = nyckel; andrat = true;
      }
      kvar.add(id); golv[id] = { c: c.getHex(), i: 0.6, over: true };
    }
    for (const id of [...this.skyltar.keys()]) if (!kvar.has(id)) { this.taBortSkylt(id); andrat = true; }
    // rita bara om när något ändrats (HA skickar ändringar hela tiden – plattan ska vila)
    const sig = JSON.stringify(golv);
    if (sig !== this.golvSig) { this.golvSig = sig; k._golvSatt("klimat", golv); }
    else if (andrat) k._ritaNu();
  },
  taBortSkylt(id) {
    const sp = this.skyltar.get(id); if (!sp) return;
    sp.material.map.dispose(); sp.material.dispose(); sp.parent && sp.parent.remove(sp); this.skyltar.delete(id);
  },
  sattKarta(pa) {
    if (pa && this.balans) this.sattBalans(false, true);
    if (pa) this.stangEl();
    if (pa && this.k._ljusniva && this.k._ljusniva.pa) this.k._ljusniva.av();   // N9 L5: en golvkarta i taget
    this.karta = pa; queueMicrotask(() => this.k._lagerChips && this.k._lagerChips.rita());   // chippet "Visas: Värmekarta ✕"
    if (pa) {
      this.lyft();
      this.ritaKarta(); this.meddela(`Värmekartan visas: golven är färgade efter temperaturen, siffran står i varje rum.${this.lyfte ? " Taket är lyft." : ""}`);
    } else {
      this.rensaKarta();
      this.tillbaka(); this.meddela("Värmekartan är av.");
    }
    this.html = null; this.rita();
  },
  stangEl() { const e = this.k._fn && this.k._fn.aktiva && this.k._fn.aktiva.get("energi"); if (e && e.karta) e.sattKarta(false); },   // en golvkarta i taget (#17)
  // golven syns bara utan tak: lyft taket (som Inomhus) och sätt tillbaka det när läget stängs
  lyft() { const k = this.k; if (this.lyfte) return; this.lyfte = k._visning !== 1; if (this.lyfte) { k.visa("inomhus"); this.lyftNr = k._visningNr; } },
  // Värmebalans (Fas 3b, admin): avvikelse över 7/30 dygn, givaren, justeringar – i fn/varme.js som laddas först här
  async sattBalans(pa, byte) {
    if (pa && (this.laddar || !this.k.arAdmin())) return;
    if (pa) this.stangEl();
    if (pa && this.karta) { this.karta = false; this.rensaKarta(); if (this.k._lagerChips) this.k._lagerChips.rita(); }
    if (!pa) {
      this.balans = false; if (this.bal) this.bal.av();
      if (!byte) { this.tillbaka(); this.meddela("Värmebalansen är av."); }
      this.html = null; this.rita(); return;
    }
    this.balans = true; this.laddar = true; this.html = null; this.rita();
    try {
      if (!this.bal) { const m = await import("./varme.js" + new URL(import.meta.url).search); this.bal = new m.Balans(this); }
    } catch (e) { console.error("sg-hus-3d: varme.js", e); this.balans = false; this.laddar = false; this.html = null; this.rita(); this.meddela("Värmebalansen kunde inte laddas."); return; }
    this.laddar = false;
    if (!this.balans) return;
    this.lyft(); this.html = null; this.rita();
    this.meddela("Hämtar statistiken för Värmebalansen …");
    try { await this.bal.pa(this.rad, this.statusEl); }
    catch (e) { console.error("sg-hus-3d: Värmebalansen", e); this.sattBalans(false, true); this.tillbaka(); this.meddela("Värmebalansen kunde inte visas."); return; }
    if (!this.balans) return;
    this.meddela(this.bal.status === "fel" ? "Kunde inte hämta statistiken – Värmebalansen kan inte visas nu. Försök igen senare."
      : `Värmebalansen visas: golven är färgade efter avvikelsen från målet, siffran står i varje rum.${this.lyfte ? " Taket är lyft." : ""}`);
  },
  // taket tillbaka – bara om ingen har tryckt på Inomhus/Utomhus sedan kartan lyfte det
  tillbaka() {
    const k = this.k;
    if (this.lyfte && k._visningNr === this.lyftNr && k._visning === 1) k.visa("utomhus");
    this.lyfte = false;
  },
  rensaKarta() {
    for (const id of [...this.skyltar.keys()]) this.taBortSkylt(id);
    if (this.grp) { this.grp.parent && this.grp.parent.remove(this.grp); this.grp = null; }
    this.golvSig = null; this.k._golvSatt("klimat", null);
  },
  meddela,
  klick(e) {
    const b = knapp(e, this.rad); if (!b) return;
    if (b.dataset.act === "karta") this.sattKarta(!this.karta);
    else if (b.dataset.act === "balans") this.sattBalans(!this.balans);
    else if (b.dataset.act === "rum") {
      const r = this.rum.find((x) => x.gr.id === b.dataset.g), p = r && this.mitt(r.gr);
      if (p) this.k._flygTill(p.x, p.z, 14);
    }
  },
  stopp() {
    clearTimeout(this.tm); clearTimeout(this.stm);
    const k = this.k; if (!k) return;
    this.rensaKarta(); if (this.bal) this.bal.av(); this.balans = false; this.tillbaka();
    k._ovTaBort("klimat"); k._ritaNu();
  },
};
