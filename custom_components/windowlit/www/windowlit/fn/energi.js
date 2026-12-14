// Ström just nu (PLAN-3D fas 3): hur mycket huset drar, denna timme/i dag, elpriset (lågt/normalt/högt mot dagens snitt)
// och apparater som drar ström – i en lista och i 3D (skylt "51 W" + svag gul glöd vid apparaten).
// Entiteter: hus.json omgivning.energi {total, timme, idag, pris, foremal: {sensor: föremål}}; saknas de → autoupptäckt.
// Apparatens läge: föremålet i energi.foremal → apparatens andra entiteter med ankare → HA-områdets rum → bara i listan.
// Effekt finns inte i Tidsresans historik (elmätaren ändras var 10:e sekund) – raden säger då att den visar nu.
// Raden byggs inte om när bara värdena ändras (elmätaren var 10:e s): texterna byts med textContent, så fokus,
// skärmläsarens läsmarkör och ett pågående tryck inte störs.
import { elprisKurva, harMorgon } from "./ui/kurva.js";   // PR-8: elpriset över dygnet (bara med designflaggan)
import { t as tr } from "./sprak.js";   // HX-3c
import { esc, tal, IKON, data, meddela, namnPa, textSkylt, kallRuta, THREE, ovStatus, ovInne, strypt } from "../oversikt.js";

const MIN_W = 5;   // under det räknas apparaten som av
const ok = (s) => s && s.state !== "unavailable" && s.state !== "unknown";
const varde = (s) => { if (!ok(s)) return null; const v = parseFloat(s.state); return Number.isFinite(v) ? v : null; };
const watt = (s) => { const v = varde(s); if (v == null) return null; const u = String(s.attributes.unit_of_measurement || "W"); return u === "kW" ? v * 1000 : u === "MW" ? v * 1e6 : v; };
const kwh = (s) => { const v = varde(s); if (v == null) return null; const u = String(s.attributes.unit_of_measurement || "kWh"); return u === "Wh" ? v / 1000 : u === "MWh" ? v * 1000 : v; };
export const effektText = (w) => { const a = Math.abs(w), t = a >= 1000 ? `${tal(a / 1000, a >= 10000 ? 0 : 1)} kW` : `${Math.round(a)} W`; return (w < 0 ? "−" : "") + t; };
const avrunda = (w) => (w < 100 ? Math.round(w) : w < 1000 ? Math.round(w / 10) * 10 : Math.round(w / 100) * 100);
// färg för Ström per rum: grönt (lite) → gult (några hundra W) → rött (över 1 kW), logaritmiskt
const EL_STEG = [[5, 0x46c46e], [50, 0x46c46e], [300, 0xffd23d], [1000, 0xff6a3d]];
const elFarg = (w) => {
  const l = Math.log10(Math.max(w, 5));
  for (let i = 1; i < EL_STEG.length; i++) {
    const [w1, c1] = EL_STEG[i - 1], [w2, c2] = EL_STEG[i];
    if (w <= w2) { const t = (l - Math.log10(w1)) / (Math.log10(w2) - Math.log10(w1)); return new THREE.Color(c1).lerp(new THREE.Color(c2), Math.max(0, Math.min(1, t))); }
  }
  return new THREE.Color(EL_STEG[EL_STEG.length - 1][1]);
};
const MATARE = /(^|_)(ams|han|elmatare|elmätare|power_meter|energy_meter|import|total_power|huset)(_|$)/i;

export default {
  start(ctx) {
    this.k = ctx.kort; this.rad = this.k._ovRad("energi");
    this.inne = ovInne();
    this.kalla = kallRuta();
    this.oppen = false; this.skyltar = new Map(); this.karta = false; this.rumSkyltar = new Map();
    this.statusEl = ovStatus();
    this.elEl = document.createElement("div"); this.elEl.className = "sgelpris"; this.elNyckel = ""; this.elDag = "idag";
    this.elEl.addEventListener("click", (e) => { const b = e.target.closest("[data-eldag]"); if (b && b.dataset.eldag !== this.elDag) { this.elDag = b.dataset.eldag; this.ritaElpris(); } });   // D8-9
    this.rad.append(this.inne, this.elEl, this.kalla, this.statusEl);   // efter att statusraden finns (förut stod "undefined" i raden)
    this.glodGeo = new THREE.CircleGeometry(0.9, 32);
    this.rad.addEventListener("click", (e) => this.klick(e));
    this.rad.addEventListener("toggle", (e) => { if (e.target.tagName === "DETAILS" && !e.target.classList.contains("ovkalla")) this.oppen = e.target.open; }, true);
    this.uppdatera(this.k._hass, true);
  },
  cfg(h) {
    const c = Object.assign({}, data(this.k).energi || {}, this.k._config.energi || {}), S = h.states, R = h.entities || {};
    // PR-2b (SYS-3): husfilen går före; annars det som bekräftats i listan "Det här hittade vi i ditt hem" (energipanelen först)
    const sys = this.k._fn && this.k._fn.sysLib && this.k._fn.sysLib.kopplingar(this.k, "energi");
    if (sys) { if (!c.total && sys.total) c.total = sys.total; if (!c.pris && sys.pris) c.pris = sys.pris; }
    if (!c.total && !sys) {
      // gissning, en gång: största effektsensorn med mätar-namn, som mäts löpande och inte sitter på en brytare/lampa
      if (this.autoTotal === undefined) {
        const medBrytare = new Set(Object.values(R).filter((e) => /^(switch|light)\./.test(e.entity_id) && e.device_id).map((e) => e.device_id));
        const kand = Object.keys(S).filter((id) => id.startsWith("sensor.") && S[id].attributes.device_class === "power" && S[id].attributes.state_class === "measurement" &&
          MATARE.test(id.slice(7)) && !(R[id] && medBrytare.has(R[id].device_id)) && watt(S[id]) != null);
        this.autoTotal = kand.sort((a, b) => (watt(S[b]) || 0) - (watt(S[a]) || 0))[0] || null;
      }
      c.total = this.autoTotal;
    }
    if (!c.pris) c.pris = Object.keys(S).find((id) => id.startsWith("sensor.") && S[id].attributes.current_price != null) || null;
    c.foremal = c.foremal || {};
    return c;
  },
  uppdatera(h, tvinga) {
    if (!h || !h.states || !this.k._scen) return;
    if (strypt(this, h, tvinga)) return;
    this.h = h;
    if (h.entities !== this.entRef) { this.entRef = h.entities; this.platsCache = null; }   // nya entiteter/områden → räkna lägen på nytt
    const c = this.c = this.cfg(h), S = h.states, R = h.entities || {}, D = h.devices || {};
    this.total = c.total ? watt(S[c.total]) : null;
    this.apparater = [];
    for (const [id, s] of Object.entries(S)) {
      if (!id.startsWith("sensor.") || s.attributes.device_class !== "power" || id === c.total) continue;
      const r = R[id]; if (r && (r.hidden || r.hidden_by || r.disabled_by || r.entity_category)) continue;
      const dv = r && r.device_id && D[r.device_id];
      const namn = String((dv && (dv.name_by_user || dv.name)) || namnPa(h, id)).replace(/\s+(effekt|power)$/i, "").replace(/\s+fjärrströmbrytare$/i, "").replace(/^smartplug\s+/i, "").trim();
      this.apparater.push({ id, namn: namn.charAt(0).toUpperCase() + namn.slice(1), w: watt(s) });
    }
    this.apparater.sort((a, b) => (b.w || 0) - (a.w || 0) || a.namn.localeCompare(b.namn, "sv"));
    this.ritaElpris();   // före rita(): när dygnsstaplarna syns står elpriset där, inte en gång till i meningen
    this.rita();
    this.kalla.satt(h, [{ vad: "Huset drar", id: c.total }, c.timme && { vad: "Denna timme", id: c.timme }, c.idag && { vad: "I dag", id: c.idag }, c.pris && { vad: "Elpris", id: c.pris }].filter(Boolean));
    this.rita3d();
    if (this.karta) this.ritaKarta();
  },
  // PR-8: dygnsstaplar för elpriset; ritas om bara när timmen, dagens priser eller temat byts (inte vid varje elmätarvärde)
  ritaElpris() {
    const s = this.c.pris && this.h.states[this.c.pris], d2 = this.k.getAttribute("data-design") === "2" && this.k._tidT == null;
    const a = (s && s.attributes) || {}, raw = a.raw_today || [];
    if (this.elDag === "morgon" && !harMorgon(s)) this.elDag = "idag";   // efter midnatt är morgondagen i dag
    const rm = a.raw_tomorrow || [], n = d2 && s ? [Math.floor(Date.now() / 3600e3), raw.length, raw.length && raw[0].start, raw.length && raw[raw.length - 1].value, a.unit_of_measurement, this.elDag, rm.length, rm.length && rm[0].start].join("|") : "";
    if (n === this.elNyckel) return;
    const fok = this.elEl.contains(this.k.shadowRoot.activeElement) && this.k.shadowRoot.activeElement.dataset.eldag;   // D8-9: fokus står kvar på chipet
    this.elNyckel = n; this.elEl.innerHTML = n ? elprisKurva(s, namnPa(this.h, this.c.pris), this.elDag) : "";
    if (fok) { const b = this.elEl.querySelector(`[data-eldag="${fok}"]`); if (b) b.focus({ preventScroll: true }); }
  },
  pris() {
    const s = this.c.pris && this.h.states[this.c.pris]; if (!ok(s)) return null;
    const a = s.attributes, v = Number(a.current_price != null ? a.current_price : s.state); if (!Number.isFinite(v)) return null;
    const snitt = Number(a.mean != null ? a.mean : a.average), u = String(a.unit_of_measurement || "SEK/kWh");
    const kr = /SEK|kr/i.test(u) && !/öre|cent/i.test(u) && !a.price_in_cents;
    // samma enhet för priset och snittet (öre när priset är under 1 kr)
    const ore = kr && Math.abs(v) < 1, fmt = (x) => (!kr ? `${tal(x, 2)} ${u}` : ore ? `${tal(x * 100)} öre/kWh` : `${tal(x, 2)} kr/kWh`);
    const niva = Number.isFinite(snitt) && snitt > 0 ? (v < snitt * 0.8 ? "lågt" : v > snitt * 1.25 ? "högt" : "normalt") : "";
    return { txt: fmt(v), niva, snitt: Number.isFinite(snitt) ? fmt(snitt).replace(/\/kWh$/, "") : null };
  },
  // sammanfattningen som html (escapad) – bara den och listans texter ändras när värdena ändras
  sammanfattning() {
    const S = this.h.states, c = this.c, delar = [];
    if (this.total != null) delar.push(`<b>Huset ${this.total < 0 ? "levererar" : "drar"} ${effektText(Math.abs(this.total))}</b>`);
    else delar.push(`<b>${c.total ? "Elmätaren svarar inte" : "Ingen elmätare hittades"}</b>${c.total && S[c.total] && S[c.total].last_changed ? ` <span class="ovs">sedan ${esc(new Date(S[c.total].last_changed).toLocaleString("sv-SE", { day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" }))}</span>` : ""}`);   // N13 (I43)
    const timme = c.timme && kwh(S[c.timme]), idag = c.idag && kwh(S[c.idag]);
    if (timme != null) delar.push(`denna timme ${tal(timme, 2)} kWh`);
    if (idag != null) delar.push(`i dag ${tal(idag, 0)} kWh`);
    const p = this.pris();
    if (p && !this.elNyckel) delar.push(esc(`elpris ${p.txt}${p.niva ? ` (${p.niva}${p.snitt ? `, snitt i dag ${p.snitt}` : ""})` : ""}`));
    const M = { lågt: "Elen är billig just nu", högt: "Elen är dyr just nu", normalt: "Elpriset är normalt" };   // N13 (I39): läget i en mening först
    if (p && p.niva && this.k.getAttribute("data-design") === "2") delar.unshift(`<b>${M[p.niva]}</b>`), delar[1] = delar[1].replace(/<\/?b>/g, "");
    if (this.k._tidT != null) delar.push(`<span class="ovs">visar nu – ingen historik för ström</span>`);
    return delar.join(" · ");
  },
  katText(x) {
    const andel = this.total > 0 && x.w != null && x.w >= MIN_W ? Math.round((x.w / this.total) * 100) : null;
    return [x.w == null ? "svarar inte" : x.w >= MIN_W ? effektText(x.w) : "av (under 5 W)", andel != null && andel <= 100 ? `${andel} % av huset` : "", this.plats(x.id) ? "" : "ingen plats i 3D"].filter(Boolean).join(" · ");
  },
  rita() {
    const sam = this.sammanfattning(), pa = this.apparater.filter((x) => x.w != null && x.w >= MIN_W).length;
    const nyckel = this.apparater.map((x) => x.id + "|" + x.namn).sort().join(",");
    if (nyckel !== this.nyckel) {   // nya/borttagna apparater: bygg om
      this.nyckel = nyckel;
      const akt = this.k.shadowRoot.activeElement, fokus = akt && this.inne.contains(akt) ? (akt.dataset.act || akt.tagName) + "|" + (akt.dataset.ent || "") : null;
      this.inne.innerHTML = IKON.blixt + `<span class="ovt"></span>` +
        (this.apparater.length ? `<span class="ovk"><button type="button" data-act="karta" aria-pressed="false">Ström per rum</button></span>` +
          `<div class="ovskala ovskala-el" hidden><i aria-hidden="true"></i><span>Grönt = under 50 W · gult = några hundra W · rött = över 1 kW. Ofärgat = inga mätta apparater.</span></div>` : "") +
        (this.apparater.length ? `<details class="ovlista"${this.oppen ? " open" : ""}><summary></summary><ul>${this.apparater.map((x) =>
          `<li><button type="button" class="ovpost" data-act="app" data-ent="${esc(x.id)}">${esc(x.namn)}<span class="kat"></span></button></li>`).join("")}</ul>` +
          `<p class="ovs">Tryck på en apparat för att flyga dit. Bara apparater med effektmätning syns här.</p></details>` : "");
      this.sam = null; this.katar = new Map([...this.inne.querySelectorAll("[data-ent]")].map((b) => [b.dataset.ent, b.querySelector(".kat")]));
      if (fokus) { const el = [...this.inne.querySelectorAll("button,summary")].find((x) => (x.dataset.act || x.tagName) + "|" + (x.dataset.ent || "") === fokus); if (el) el.focus(); }
    }
    if (sam !== this.sam) { this.inne.querySelector(".ovt").innerHTML = sam; this.sam = sam; }
    const kb = this.inne.querySelector('[data-act="karta"]'), sk = this.inne.querySelector(".ovskala-el");
    if (kb && kb.getAttribute("aria-pressed") !== String(this.karta)) kb.setAttribute("aria-pressed", String(this.karta));
    if (sk) sk.hidden = !this.karta;
    const su = this.inne.querySelector("summary"), st = tr(this.k._hass, "Apparater som mäts ({n} på)", { n: pa });
    if (su && su.textContent !== st) su.textContent = st;
    for (const x of this.apparater) { const el = this.katar.get(x.id), t = this.katText(x); if (el && el.textContent !== t) el.textContent = t; }
    // ny ordning (effekten ändrades): flytta raderna – men inte medan fokus är i listan (flytt tappar fokus)
    const ul = this.inne.querySelector(".ovlista ul"), akt = this.k.shadowRoot.activeElement;
    if (ul && !(akt && ul.contains(akt))) {
      const ord = this.apparater.map((x) => x.id).join(","), nu = [...ul.children].map((li) => li.firstChild.dataset.ent).join(",");
      if (ord !== nu) for (const x of this.apparater) ul.append(this.katar.get(x.id).closest("li"));
    }
  },
  // var apparaten står i 3D (null = ingen plats); cachas tills entiteterna i HA ändras
  plats(id) {
    const k = this.k, cache = this.platsCache || (this.platsCache = new Map());
    if (cache.has(id)) return cache.get(id);
    let p = null;
    const obj = this.c.foremal[id], b = obj && k._foremalBox(obj);
    if (b) { p = b.getCenter(new THREE.Vector3()); p.y = b.max.y; p.golv = b.min.y; }
    else {
      const R = this.h.entities || {}, dv = R[id] && R[id].device_id;
      if (dv) { const ank = this.ankare || (this.ankare = k._entAnkare()); for (const e of Object.values(R)) if (e.device_id === dv && ank[e.entity_id]) { p = ank[e.entity_id].clone(); break; } }
      if (!p) { const rum = k._entRum(id); p = rum ? k._rumMitt(rum) : null; }
    }
    if (p && p.golv == null) p.golv = k._iRum(p.x, p.z) ? 0 : (k._data.mark && k._data.mark.niva) || 0;
    cache.set(id, p); return p;
  },
  rita3d() {
    const k = this.k; if (!k._scen) return;
    this.ankare = null;   // ankarna räknas högst en gång per varv (och bara om någon apparat behöver dem)
    if (!this.grp) { this.grp = new THREE.Group(); this.grp.name = "energi"; k._scen.add(this.grp); }
    let andrat = false; const kvar = new Set();
    for (const x of this.apparater) {
      if (x.w == null || x.w < MIN_W) continue;
      const p = this.plats(x.id); if (!p) continue;
      kvar.add(x.id);
      const txt = effektText(avrunda(x.w));
      let d = this.skyltar.get(x.id);
      if (d && !d.p.equals(p)) { this.taBort(x.id); d = null; }   // apparaten har fått ny plats
      if (!d) {
        const sp = textSkylt([txt], { bredd: 256, hojd: 96, skala: 2.0, ram: "#ffd27a" });
        sp.position.set(p.x, p.y + 0.8, p.z);
        const glod = new THREE.Mesh(this.glodGeo, new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending }));
        glod.rotation.x = -Math.PI / 2; glod.position.set(p.x, p.golv + 0.03, p.z); glod.renderOrder = 18;
        const g = new THREE.Group(); g.name = "energi_" + x.id; g.add(sp, glod); this.grp.add(g);
        d = { g, sp, glod, txt: "", p: p.clone() }; this.skyltar.set(x.id, d); andrat = true;
      }
      if (d.txt !== txt) { d.sp.userData.rita([txt]); d.txt = txt; andrat = true; }
      const styrka = Math.min(0.55, 0.15 + Math.log10(Math.max(x.w, 1)) * 0.12);   // 5 W svagt … 3 kW starkt
      if (Math.abs(d.glod.material.opacity - styrka) > 0.02) { d.glod.material.opacity = styrka; andrat = true; }
    }
    for (const id of [...this.skyltar.keys()]) if (!kvar.has(id)) { this.taBort(id); andrat = true; }
    if (this.grp.visible === this.karta) { this.grp.visible = !this.karta; andrat = true; }   // per rum: rummens siffror i stället för apparaternas
    if (andrat) k._ritaNu();
  },
  // ---------- Ström per rum (GENOMGANG #17): golvet färgas efter summan av mätta apparater i rummet, siffran står i rummet ----------
  perRum() {
    const k = this.k, ut = new Map();
    for (const x of this.apparater) {
      if (x.w == null || x.w < MIN_W) continue;
      const p = this.plats(x.id), r = p && k._rumVid(p.x, p.z), g = r && k._rumGrupp && k._rumGrupp[r.id]; if (!g) continue;
      const s = ut.get(g.id) || { w: 0, n: 0 }; s.w += x.w; s.n++; ut.set(g.id, s);
    }
    return ut;
  },
  mitt(gr) {   // mitten av rumsgruppens största rum (samma som värmekartan)
    let bast = null, yta = -1;
    for (const id of gr.rum) { const r = (this.k._rum || []).find((q) => q.id === id); if (!r || !r.box) continue; const a = (r.box[2] - r.box[0]) * (r.box[3] - r.box[1]); if (a > yta) { yta = a; bast = r; } }
    return bast ? new THREE.Vector3((bast.box[0] + bast.box[2]) / 2, 1.2, (bast.box[1] + bast.box[3]) / 2) : null;
  },
  ritaKarta() {
    const k = this.k; if (!k._scen) return;
    if (!this.rgrp) { this.rgrp = new THREE.Group(); this.rgrp.name = "energi_rum"; k._scen.add(this.rgrp); }
    const per = this.perRum(), golv = {}, kvar = new Set(); let andrat = false;
    for (const gr of k._data.rumgrupper || []) {
      golv[gr.id] = { c: 0, i: 0, over: true };
      const s = per.get(gr.id); if (!s) continue;
      const c = elFarg(s.w), rader = [effektText(avrunda(s.w)), s.n === 1 ? "1 apparat" : `${s.n} apparater`], nyckel = rader.join("|") + c.getHexString();
      let sp = this.rumSkyltar.get(gr.id);
      if (!sp) {
        const p = this.mitt(gr); if (!p) continue;
        sp = textSkylt(rader, { bredd: 320, hojd: 150, skala: 2.6, ram: "#" + c.getHexString() });
        sp.position.copy(p); sp.name = "energi_rum_" + gr.id; sp.userData.nyckel = nyckel;
        this.rgrp.add(sp); this.rumSkyltar.set(gr.id, sp); andrat = true;
      } else if (sp.userData.nyckel !== nyckel) { sp.userData.rita(rader, { ram: "#" + c.getHexString() }); sp.userData.nyckel = nyckel; andrat = true; }
      kvar.add(gr.id); golv[gr.id] = { c: c.getHex(), i: 0.6, over: true };
    }
    for (const id of [...this.rumSkyltar.keys()]) if (!kvar.has(id)) { this.taBortRum(id); andrat = true; }
    const sig = JSON.stringify(golv);
    if (sig !== this.golvSig) { this.golvSig = sig; k._golvSatt("energi", golv); } else if (andrat) k._ritaNu();
    return per;
  },
  taBortRum(id) { const sp = this.rumSkyltar.get(id); if (!sp) return; sp.material.map.dispose(); sp.material.dispose(); sp.parent && sp.parent.remove(sp); this.rumSkyltar.delete(id); },
  rensaKarta() {
    for (const id of [...this.rumSkyltar.keys()]) this.taBortRum(id);
    if (this.rgrp) { this.rgrp.parent && this.rgrp.parent.remove(this.rgrp); this.rgrp = null; }
    this.golvSig = null; this.k._golvSatt("energi", null);
  },
  sattKarta(pa) {
    const k = this.k;
    if (pa) {   // en golvkarta i taget: värmekartan/värmebalansen stängs
      const kl = k._fn && k._fn.aktiva && k._fn.aktiva.get("klimat");
      if (kl && kl.karta) kl.sattKarta(false); if (kl && kl.balans) kl.sattBalans(false);
    }
    this.karta = pa;
    if (pa) {
      if (!this.lyfte) { this.lyfte = k._visning !== 1; if (this.lyfte) { k.visa("inomhus"); this.lyftNr = k._visningNr; } }
      const n = this.ritaKarta().size;
      this.meddela(n ? `Ström per rum visas: golven är färgade efter vad apparaterna i rummet drar, siffran står i varje rum.${this.lyfte ? " Taket är lyft." : ""}` : "Ström per rum: inga påslagna apparater med plats i ett rum just nu.");
    } else { this.rensaKarta(); this.tillbaka(); this.meddela("Ström per rum är av."); }
    this.rita(); this.rita3d();
  },
  tillbaka() { const k = this.k; if (this.lyfte && k._visningNr === this.lyftNr && k._visning === 1) k.visa("utomhus"); this.lyfte = false; },
  meddela,
  taBort(id) {
    const d = this.skyltar.get(id); if (!d) return;
    d.sp.material.map.dispose(); d.sp.material.dispose(); d.glod.material.dispose();
    d.g.parent && d.g.parent.remove(d.g); this.skyltar.delete(id);
  },
  klick(e) {
    const b = e.target.closest("button"); if (b && this.rad.contains(b) && b.dataset.act === "karta") return this.sattKarta(!this.karta);
    if (!b || !this.rad.contains(b) || b.dataset.act !== "app") return;
    const p = this.plats(b.dataset.ent);
    if (p) this.k._flygTill(p.x, p.z, 12); else this.k._moreInfo(b.dataset.ent);
  },
  stopp() {
    clearTimeout(this.tm); clearTimeout(this.stm);
    const k = this.k; if (!k) return;
    if (this.karta) { this.rensaKarta(); this.tillbaka(); }
    for (const id of [...this.skyltar.keys()]) this.taBort(id);
    if (this.glodGeo) this.glodGeo.dispose();
    if (this.grp) { this.grp.parent && this.grp.parent.remove(this.grp); this.grp = null; }
    k._ovTaBort("energi"); k._ritaNu();
  },
};
