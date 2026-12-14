// PR-3 (REGISTER PRODUKT-11, PRODUKT-20, PRODUKT-29, PRODUKT-31, PRODUKT-I30): Styr börjar med en berättelse i stället för en vägg av rumsknappar.
// Bara med designflaggan. Ordning: läget i en mening (serif) → "Behöver dig" (med handling direkt på raden) → "Lyser nu" (rum med tända
// lampor, Släck på raden) → genvägar som säger effekten ("Släck allt · 3 rum", "Alla brytare i huset"; God natt har kvar sin egen rad med förlopp) → rubriken "Rummen"
// ovanför den befintliga rumsraden. Meningen och raden under kommer sedan PR-4 från fn/berattelse.js (larm > öppet > batteri > lampor > lugnt).
// Data: lampor ur kortets rumsgrupper, "Behöver dig" ur modulen Är allt OK? (samma poster som Koll). Inget eget HA-anrop.
import { esc, stilEl, namnPa, kl } from "../../oversikt.js";
import { berattelse } from "../berattelse.js";
import { t as T } from "../sprak.js";   // HX-3b   // PR-4: meningen (larm > öppet > batteri > lampor > lugnt)
import { larmLista } from "../larm.js";
import { knapp, avsnitt, nal } from "./ui.js";
import { ikon } from "../ikoner.js";
import { lampBild, foremalIkon } from "../foremalnamn.js";   // PR-4 del 3 (PR4-11) + BIB-1a: tända lampor som små bilder av formen i 3D
import { statusLage, statusChipsHtml } from "./statusrad.js";   // N13: statuschips (I36); Kommande (I40/I41) = ./kommande.js, laddas efter starten

const MAX_BEHOV = 3, MAX_LYSER = 4, PAMINN = "sg_paminn", TIMME = 3600e3;
// PR3-1 (I30): "Påminn om 1 h" döljer en rad i Behöver dig till klockslaget (bara den här webbläsaren; Koll visar den hela tiden)
function lasPaminn() { try { const o = JSON.parse(localStorage.getItem(PAMINN) || "{}"), nu = Date.now(); for (const k of Object.keys(o)) if (!(o[k] > nu)) delete o[k]; return o; } catch (e) { return {}; } }
function sparaPaminn(o) { try { localStorage.setItem(PAMINN, JSON.stringify(o)); } catch (e) { /* privat läge: gäller tills sidan laddas om */ } }
const CSS = `
  .sgber{display:none}
  :host([data-design="2"]) .kort[data-lage=styr] .sgber:not([hidden]){display:block;padding:12px 14px 4px;background:var(--sg-bakgrund)}
  :host([data-design="2"]) .kort[data-lage=styr].sgmedark:not(.sgdator):not(.sgsida) :is(.sgber,.chips.rum,.sgvan){display:none!important}   /* TEL-1: telefon – öppen panel (Lager, kamera, rum) ersätter Styr i stället för att hamna längst ned */
  :host([data-design="2"]) .kort[data-lage=styr] .sgvan .hela{display:none}   /* PRODUKT-29: ersatt av genvägen "Alla brytare i huset" */
  .sgber .mening{margin:0;font-family:var(--sg-typ-text);font-size:var(--sg-fs-xl);font-weight:var(--sg-vikt-fet);line-height:1.2;color:var(--sg-text);letter-spacing:-.01em}
  .sgber .mening em{font-style:normal;color:var(--sg-ljus-text)}
  .sgber .mening:is([data-niva=larm],[data-niva=oppet],[data-niva=batteri]) em{color:var(--sg-varning)}   /* orden bär betydelsen, färgen förstärker */
  .sgber .under{margin:4px 0 0;color:var(--sg-text-2);font-size:var(--sg-fs-s)}
  .sgber ul{list-style:none;margin:0;padding:0}
  .sgber li{display:flex;flex-wrap:wrap;align-items:center;gap:4px 8px;min-height:52px;border-top:1px solid var(--sg-harlinje)}
  .sgber li .knappar{display:flex;gap:6px;margin-left:auto}
  .sgber ul.behov li{display:grid;grid-template-columns:auto minmax(0,1fr);align-items:start;gap:0 10px;padding:10px 0}   /* BETA-9: namn, läge, knapparna under texten */
  .sgber ul.behov li>:first-child{margin-top:4px}
  .sgber ul.behov .txt{padding:0;min-height:0;gap:2px}
  .sgber ul.behov .txt .lage{font-size:var(--sg-fs-s);font-weight:var(--sg-vikt-halv);color:var(--sg-text-2)}
  .sgber ul.behov .txt .lage.viktig{color:var(--sg-varning)}
  .sgber ul.behov .knappar{grid-column:2;margin:8px 0 0;flex-wrap:wrap;justify-content:flex-start}
  .sgber li:first-child{border-top:0}
  .sgber li .txt{flex:1 1 14ch;font-size:var(--sg-fs);min-width:0;display:flex;flex-direction:column;justify-content:center;text-align:left;padding:4px 6px;min-height:48px;font-weight:var(--sg-vikt-halv);overflow-wrap:anywhere;border-radius:var(--sg-r-data)}
  .sgber li button.txt:hover{background:var(--sg-yta-svag)}
  .sgber li .txt small{font-size:var(--sg-fs-s);font-weight:400;color:var(--sg-text-3)}
  .sgber li .txt .tand{color:var(--sg-ljus-text);font-weight:var(--sg-vikt-halv)}
  .sgber .bilder{display:flex;justify-content:center;flex:none;width:40px}   /* UX-KOL-1: samma ikonkolumn (40 px) i alla rader */
  .sgber .bilder img:nth-child(n+2){display:none}
  .sgber .lamp0{display:grid;place-items:center;width:32px;height:24px;border-radius:var(--sg-r);background:var(--sg-yta-svag);border:1px solid var(--sg-kant-svag);color:var(--sg-tand-kant);--sg-ikon-storlek:16px}
  .sgber .bilder img{width:32px;height:24px;margin-left:-10px;border-radius:6px;background:var(--sg-yta-svag);border:1px solid var(--sg-kant-svag);object-fit:contain}
  .sgber .bilder img:first-child{margin-left:0}
  .sgber ul.behov li>:first-child{width:40px;justify-self:center}.sgber ul.behov li{column-gap:6px}
  .sgber .fler{margin:2px 0 0;color:var(--sg-text-3);font-size:var(--sg-fs-s)}
  .sgber .genv{display:grid;gap:8px}
  .sgber .genv .sg-knapp{justify-content:flex-start;text-align:left}
  .sgber .rumrubrik{margin-bottom:0}
  :host([data-design="2"]) .chips.tonad .chip:not([aria-pressed=true]){background:transparent;border-color:var(--sg-kant-svag);color:var(--sg-text-2)}   /* I9: reserv, inte huvudvägen */
  .sgstatus{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 10px}   /* N13 I36: statuschips */
  .kort.smal :is(.sgstatus,.sglager){flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none}.kort.smal :is(.sglager>*,.sgsc){flex:none}
  .sgsc{display:inline-flex;align-items:center;min-height:44px;padding:0 14px;border-radius:999px;border:1px solid var(--sg-kant);background:var(--sg-yta-svag);color:var(--sg-text);font:inherit;font-size:var(--sg-fs-s);font-weight:var(--sg-vikt-halv);cursor:pointer}
  .sgsc.varn{border-color:var(--sg-varning);box-shadow:inset 0 0 0 1px var(--sg-varning)}   /* texten säger redan "2 öppna" – kanten förstärker */
  .sgsc.tyst{background:transparent;border-color:transparent;color:var(--sg-text-2);font-weight:400;cursor:default;padding:0 8px}
  button.sgsc:hover{background:var(--sg-kontroll)}
  .sgber .sgkom li{min-height:48px}.sgber .sgkom .tid{flex:none;width:40px;text-align:center;font-variant-numeric:tabular-nums;color:var(--sg-text-2);font-size:var(--sg-fs-s)}   /* N13 I40 */
  .kort.smal .sgber .mening{font-size:var(--sg-fs-xl)}   /* smalt kort (containerfrågor stöds inte i äldre WebView) */
`;
let H;   // HX-3b: hass för språket (sätts i lage())
const tandTxt = (n) => T(H, n === 1 ? "{n} tänd" : "{n} tända", { n });   // PRODUKT-10

export class StyrPanel {
  constructor(k) { this.k = k; this.html_ = ""; this.hk = null; }

  montera(rot) {
    const k = this.k; if (!k._chipsEl) return;
    rot.appendChild(stilEl(CSS));
    const el = (this.el = document.createElement("section")); el.className = "sgber"; el.setAttribute("aria-label", "Läget hemma");
    k._chipsEl.before(el);
    el.addEventListener("click", (e) => this.klick(e));
    import("./kommande.js").then((m) => { this.kom = m; this.html_ = ""; this.uppdatera(); }).catch((e) => console.error(e));
  }

  /** Vad kortet vet just nu – ingen egen hämtning. */
  lage() {
    const k = this.k, d = k._data; if (!d) return null;
    const lyser = [];
    for (const g of d.rumgrupper) { const p = g.ljus.filter((e) => k._pa(e)); if (p.length) lyser.push({ g, p }); }
    const ok = k._fn && k._fn.aktiva && k._fn.aktiva.get("alltOk");
    const poster = ok && Array.isArray(ok.poster) ? [...ok.poster].sort((a, b) => (a.ordning || 9) - (b.ordning || 9)) : null;
    const pam = (this.pam = lasPaminn()), allaBehov = poster ? poster.filter((p) => p.viktig || (p.ordning != null && p.ordning <= 3) || p.slack) : [];
    const behov = allaBehov.filter((p) => !pam[p.nyckel]), vilar = allaBehov.filter((p) => pam[p.nyckel]);
    this.vacka(vilar.map((p) => pam[p.nyckel]));
    const gn = k._fn && k._fn.aktiva && k._fn.aktiva.get("godnatt");
    const tanda = lyser.reduce((s, x) => s + x.p.length, 0), h = H = k._hass;
    const larm = h ? larmLista(h).map((x) => ({ typ: x.typ, namn: namnPa(h, x.id), t: x.t })) : [];
    const B = berattelse({ larm, poster, vilar: new Set(vilar.map((p) => p.nyckel)), dolda: (ok && ok.dolda) || [], lyser: lyser.map((x) => ({ namn: x.g.namn, n: x.p.length })), tanda, giv: ok && ok.giv, h });   // HX-3b: h = språket
    const en = k._fn && k._fn.aktiva && k._fn.aktiva.get("energi"), kom = h && this.kom ? this.kom.kommande(h, en && en.c && en.c.pris) : [];
    return { lyser, behov, vilar, gn, poster, tanda, B, ej: !!(ok && ok.giv && ok.giv.tot > ok.giv.svarar), status: statusLage(k, h, tanda), kom };
  }

  html(L) {
    const k = this.k;
    const vilar = L.vilar.length ? ` · ${L.vilar.length} påminn${L.vilar.length === 1 ? "else" : "elser"} kl ${kl(Math.min(...L.vilar.map((p) => this.pam[p.nyckel])))}` : "";
    const rubrik = k._nalar ? "Alla rum som lista" : "Rummen";   // PR-4 del 2 (PRODUKT-21/I9): rummen väljs i huset, listan är tonad reserv
    const rumrubrik = `<section class="sg-avsnitt rumrubrik" aria-label="${rubrik}"><h3 aria-hidden="true">${rubrik}</h3></section>`;
    if (this.hk && this.hk.aktiv()) return this.hk.html() + rumrubrik;   // N13 (I47): Huskollen står i stället för listan medan den pågår
    let ut = statusChipsHtml(L.status) + `<p class="mening" data-niva="${L.B.niva}" aria-live="polite">${L.B.mening}</p><p class="under">${esc(L.B.under + vilar + ((L.status.find((c) => c.id === "klimat") || {}).text ? " · " + L.status.find((c) => c.id === "klimat").text : ""))}</p>${L.ej ? knapp(T(H, "Se vilka ›"), { typ: "spok", liten: true, etikett: T(H, "Se vilka givare som inte svarar"), attr: 'data-b="koll" data-key="ej"' }) : ""}`;
    if (L.behov.length) {
      const rader = L.behov.slice(0, MAX_BEHOV).map((p) => {
        const n = esc(p.nyckel);
        const handling = p.slack ? knapp(T(H, "Släck"), { liten: true, attr: `data-b="slack" data-n="${n}" data-key="b-${n}"`, etikett: T(H, "Släck {a}", { a: p.namn || "" }).trim() })
          : knapp(T(H, "Mer information"), { liten: true, attr: `data-b="visa" data-e="${esc(p.ent || "")}" data-key="v-${n}"`, etikett: T(H, "Mer information om {a}", { a: p.text }) });   // BETA-9: huvudhandlingen fylld, som Släck
        const paminn = knapp(T(H, "Påminn om 1 h"), { liten: true, typ: "spok", attr: `data-b="paminn" data-n="${n}" data-key="p-${n}"`, etikett: T(H, "Påminn om en timme: {a}", { a: p.text }) });
        const alltid = k.arAdmin() && p.alltid ? p.alltid.map(([e, m]) => knapp(p.alltid.length > 1 ? T(H, "{m} lyser alltid", { m }) : T(H, "Lyser alltid"), { liten: true, typ: "spok", attr: `data-b="alltid" data-e="${esc(e)}"` })).join("") : "";   // AX-2b även i Styr
        // BETA-9: samma form som "Lyser nu" – namnet som rubrik, läget (+ sedan, rum) under; knapparna på egen rad under texten
        const under = p.lage ? `<small><span class="lage${p.viktig ? " viktig" : ""}">${esc(p.lage)}</span>${p.kat ? " · " + esc(p.kat) : ""}</small>` : p.kat ? `<small>${esc(p.kat)}</small>` : "";
        return `<li>${nal("", foremalIkon(k, p))}<span class="txt">${esc(p.rubrik || p.text)}${under}</span><span class="knappar">${handling}${alltid}${paminn}</span></li>`;
      }).join("");
      const fler = L.behov.length > MAX_BEHOV || L.poster.length > L.behov.length ? knapp(T(H, "Allt i Koll ({n})", { n: L.poster.length }), { typ: "spok", liten: true, attr: 'data-b="koll" data-key="koll"' }) : "";
      // N15-1b/1c: lås/port, eller dörr/fönster i Behöver dig → Säkerhetsöversikten
      const sak = L.poster.some((p) => p.typ === "las" || p.typ === "port") || L.behov.some((p) => p.typ === "dorr" || p.typ === "fonster") ? knapp("Säkerhetsöversikt", { typ: "spok", liten: true, etikett: "Säkerhetsöversikt: dörrar, fönster, lås och kameror", attr: 'data-b="sakerhet" data-key="sakerhet"' }) : "";
      ut += avsnitt("sgber-behov", "Behöver dig", `<ul class="behov">${rader}</ul>${fler}${sak}`);
    }
    if (L.lyser.length) {
      const rader = L.lyser.slice(0, MAX_LYSER).map(({ g, p }) => {
        const id = esc(g.id);
        const b = [...new Set(p.map((e) => lampBild(k, e)).filter(Boolean))].slice(0, 3);   // samma modell två gånger = en bild
        const fore = b.length ? `<span class="bilder" aria-hidden="true">${b.map((u) => `<img src="${u}" alt="">`).join("")}</span>` : `<span class="bilder" aria-hidden="true"><span class="lamp0">${ikon("lampa")}</span></span>`;
        return `<li>${fore}<button type="button" class="txt" data-b="rum" data-g="${id}" data-key="r-${id}">${esc(g.namn)}<small><span class="tand">${tandTxt(p.length)}</span>${T(H, " av {n}", { n: g.ljus.length })}</small></button>${knapp("Släck", { liten: true, attr: `data-b="slackrum" data-g="${id}" data-key="s-${id}"`, etikett: T(H, "Släck {a}", { a: g.namn }) })}</li>`;
      }).join("");
      const fler = L.lyser.length > MAX_LYSER ? `<p class="fler">${T(H, "+ {n} rum till med tänt", { n: L.lyser.length - MAX_LYSER })}</p>` : "";
      ut += avsnitt("sgber-lyser", "Lyser nu", `<ul>${rader}</ul>${fler}`);
    }
    if (L.kom.length) ut += avsnitt("sgber-kom", "Kommande", this.kom.kommandeHtml(L.kom));   // N13 (I40)
    const g = [];
    if (L.lyser.length) g.push(knapp(T(H, "Släck allt · {n} rum", { n: L.lyser.length }), { typ: "primar", ikon: "lampa", attr: 'data-b="slackallt" data-key="slackallt"' }));
    if (L.gn && L.lyser.length && !L.gn.igang) g.push(knapp("God natt", { typ: "sekundar", ikon: "mane", etikett: "God natt – släcker de tända rummen, ett i taget", attr: 'data-b="godnatt" data-key="godnatt"' }));
    const tr = new Set(L.poster ? L.poster.map((p) => String(p.nyckel)).filter((n) => n.startsWith("tant:")).map((n) => n.slice(5)) : []), hkN = (L.poster || []).length + L.lyser.filter((x) => !tr.has(x.g.id)).length;   // N13 (I47): som huskollSteg i fn/huskoll.js (laddas vid första trycket)
    g.push(knapp(hkN ? T(H, hkN === 1 ? "Huskoll · {n} sak" : "Huskoll · {n} saker", { n: hkN }) : "Huskoll", { typ: "sekundar", ikon: "bock", etikett: hkN ? T(H, hkN === 1 ? "Huskoll: gå igenom {n} sak som är öppen, olåst eller tänd" : "Huskoll: gå igenom {n} saker som är öppna, olåsta eller tända", { n: hkN }) : "Huskoll: allt är stängt, låst och släckt", attr: 'data-b="huskoll" data-key="huskoll"' }));   // N13 (I47)
    if (k._vanliga) g.push(knapp("Alla brytare i huset", { typ: "sekundar", ikon: "reglage", attr: 'data-b="hela" data-key="hela"' }));
    if (g.length) ut += avsnitt("sgber-genv", "Genvägar", `<div class="genv">${g.join("")}</div>`);
    ut += rumrubrik;
    return ut;
  }

  uppdatera() {
    const k = this.k; if (!this.el) return;
    const pa = k.getAttribute("data-design") === "2" && !(k._lagesrad && k._lagesrad.lr && k._lagesrad.lr.hidden);
    this.el.hidden = !pa; k._chipsEl.classList.toggle("tonad", pa && !!k._nalar); if (!pa) return;
    const L = this.lage(); if (!L) return;
    this.L = L;
    const html = this.html(L); if (html === this.html_) return;
    const a = k.shadowRoot.activeElement, nyckel = a && this.el.contains(a) && a.dataset ? a.dataset.key : null;
    this.html_ = html; this.el.innerHTML = html;
    if (nyckel) { const t = this.el.querySelector(`[data-key="${globalThis.CSS.escape(nyckel)}"]`); (t || this.el.querySelector("button") || k._chipsEl).focus({ preventScroll: true }); }   // fokus faller aldrig till sidan
  }

  hkStart() {   // N13 (I47)
    this.hk.starta(this.L); this.html_ = ""; this.uppdatera(); const t = this.el.querySelector('[data-key="hk-gor"],[data-key="hk-nasta"],[data-key="hk-slut"]'); if (t) t.focus({ preventScroll: true });
  }

  // en påminnelse som löper ut ska synas igen även om inget annat i huset ändras
  vacka(tider) {
    const nu = Date.now(), nasta = tider.length ? Math.min(...tider) : 0;
    if (nasta === this.vackT_) return; this.vackT_ = nasta; clearTimeout(this.vackT);
    if (nasta) this.vackT = setTimeout(() => { this.vackT_ = 0; this.html_ = ""; this.uppdatera(); }, Math.max(1000, nasta - nu + 500));
  }

  klick(e) {
    const b = e.target.closest("button[data-b]"); if (!b || !this.L) return;
    const k = this.k, L = this.L, s = k._styr;
    if (b.dataset.b.startsWith("hk-")) { if (this.hk && this.hk.klick(b, L)) { this.html_ = ""; this.uppdatera(); if (!this.hk.aktiv()) { const t = this.el.querySelector('[data-key="huskoll"]'); if (t) t.focus({ preventScroll: true }); } } return; }
    switch (b.dataset.b) {
      case "huskoll": { if (!this.hk) { import("../huskoll.js").then((m) => { this.hk = new m.Huskoll(k); this.hkStart(); }).catch((x) => console.error("sg-hus-3d: Huskoll", x)); return; }   // efter await pekar e.target på värden (shadow DOM)
        return this.hkStart(); }
      case "status": switch (b.dataset.mal) {   // N13 (I36)
        case "larm": if (b.dataset.e) k._moreInfo(b.dataset.e); return;
        case "lyser": { const t = this.el.querySelector("#sgber-lyser"); const f = t && t.closest("section").querySelector("button"); if (f) { f.scrollIntoView({ block: "nearest" }); f.focus({ preventScroll: true }); } return; }
        default: if (k._lage) Promise.resolve(k._lage.byt("koll")).catch(console.error); return;   // klimatet står i Koll (SLAG koll)
      }
      case "sakerhet": return import("../sakerhet.js").then((m) => m.sakerhet(k).oppna()).catch(console.error);   // N15-1b
      case "rum": return k._valjGrupp(b.dataset.g, true);
      case "slackrum": { const x = L.lyser.find((y) => y.g.id === b.dataset.g); if (x && s) s.satt(x.p, false, { namn: x.g.namn, angra: true }); return; }
      case "slackallt": { if (k._ror6) { k._ror6.slackAllt(L.lyser, s); return; }   // PR-6: vågen mot ytterdörren
        const alla = L.lyser.flatMap((x) => x.p); if (alla.length && s) s.satt(alla, false, { namn: "Hela huset", angra: true }); return; }
      case "slack": { const p = L.behov.find((x) => x.nyckel === b.dataset.n); if (p && p.slack && s) s.satt(p.slack, false, { namn: p.namn, angra: true }); return; }
      case "visa": if (b.dataset.e) k._moreInfo(b.dataset.e); return;
      case "koll": if (k._lage) k._lage.byt("koll"); return;
      case "hela": if (k._vanliga) k._vanliga.oppna(); return;
      case "godnatt": if (L.gn) { L.gn.starta(); if (L.gn.knapp && L.gn.igang) L.gn.knapp.focus({ preventScroll: true }); } return;   // fokus till Avbryt i raden
      case "alltid": return import("../rorstyr.js").then((m) => m.styrAlltid(k, b.dataset.e, s, () => { this.html_ = ""; this.uppdatera(); }));
      case "paminn": {
        const p = L.behov.find((x) => x.nyckel === b.dataset.n); if (!p) return;
        const o = lasPaminn(), t = Date.now() + TIMME; o[p.nyckel] = t; sparaPaminn(o);
        const angra = () => { const o2 = lasPaminn(); delete o2[p.nyckel]; sparaPaminn(o2); this.html_ = ""; this.uppdatera(); };
        if (s) s.kvitto(`Påminner kl ${kl(t)}: ${p.text}`, { angra });
        this.html_ = ""; this.uppdatera(); return;
      }
    }
  }
}
