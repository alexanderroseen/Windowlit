// PR-4 del 1 (REGISTER PRODUKT-I9, PRODUKT-I17; PLAN-PRODUKT rad "PR-4"): läget i en mening, överst i Styr med designflaggan.
// Prioritet: larm > öppet/olåst > batteri > lampor > lugnt. Lås- och dörrläget sägs alltid först när det är känt, så att
// "är allt låst och släckt?" går att svara på direkt (scenario U-1). Raden under meningen säger källan (hur många givare som svarar)
// och "sedan" – och säger ärligt till när givare inte svarar. Ren funktion: inget DOM, inget HA-anrop, provas med javascript_tool.
import { esc } from "./text.js";
import { t as T, lang } from "./sprak.js";   // HX-3a   // PR-4b: inte ../oversikt.js (drar in three.js), snabbkortet använder sedanTxt

let H;   // HX-3b: hass för språket under ett anrop av berattelse()
const lista = (a) => a.length <= 1 ? a.join("") : a.slice(0, -1).join(", ") + T(H, " och ") + a[a.length - 1];
const tt = (s, v) => T(H, s, v);
const stor = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const ms = (iso) => Date.parse(iso || 0) || 0;
/** "sedan 21:05" i dag, "sedan i går 21:05", annars "sedan 3 dygn" */
export function sedanTxt(t, nu = Date.now(), h) {
  if (!t) return "";
  const d = new Date(t), n = new Date(nu), kl = d.toLocaleTimeString(lang(h) === "sv" ? "sv-SE" : (h && h.language) || "en", { hour: "2-digit", minute: "2-digit" });
  if (d.toDateString() === n.toDateString()) return T(h, "sedan {k}", { k: kl });
  const ig = new Date(nu - 864e5); if (d.toDateString() === ig.toDateString()) return T(h, "sedan i går {k}", { k: kl });
  return T(h, "sedan {n} dygn", { n: Math.max(2, Math.round((nu - t) / 864e5)) });
}
// räkneord med rätt böjning: 1 öppen dörr, 2 öppna dörrar, 1 öppet fönster …
const ORD = {
  las: (n) => tt(n > 1 ? "{n} olåsta lås" : "1 olåst lås", { n }),
  dorr: (n) => tt(n > 1 ? "{n} öppna dörrar" : "1 öppen dörr", { n }),
  port: (n) => tt(n > 1 ? "{n} öppna portar" : "1 öppen port", { n }),
  fonster: (n) => tt(n > 1 ? "{n} öppna fönster" : "1 öppet fönster", { n }),
};
const ETT = { las: "är <em>olåst</em>", dorr: "står <em>öppen</em>", port: "står <em>öppen</em>", fonster: "står <em>öppet</em>" };

/**
 * @param {object} in
 *   larm:   [{typ, namn, t}] ur larmLista (alltid aktuellt, även när Koll är avstängd)
 *   poster: Koll-poster (null = Koll är avstängd), vilar: nycklar som har "Påminn om 1 h", dolda: Koll-poster som är dolda
 *   lyser:  [{namn, n}] rum med tända lampor, tanda: antal tända lampor
 *   giv:    {tot, svarar, las, oppn, senast} ur Koll
 * @returns {{niva:string, mening:string(HTML, säker), under:string(text)}}
 */
export function berattelse({ larm = [], poster = null, vilar = new Set(), dolda = [], lyser = [], tanda = 0, giv = null, nu = Date.now(), h }) {
  H = h;
  const koll = Array.isArray(poster);
  const oppnaAlla = koll ? [...poster, ...dolda].filter((p) => p.typ) : [];
  const oppna = koll ? poster.filter((p) => p.typ && !vilar.has(p.nyckel)) : [];
  const batt = koll ? poster.filter((p) => p.ordning === 5 && !vilar.has(p.nyckel)) : [];
  const kalla = giv && giv.tot ? giv.svarar < giv.tot ? tt("{n} givare svarar inte", { n: giv.tot - giv.svarar }) : tt("enligt {a} av {b} givare", { a: giv.svarar, b: giv.tot }) : "";
  const under = (...a) => stor(a.filter(Boolean).join(" · "));

  // 1. larm: rök, gas, vatten, utlöst inbrottslarm
  if (larm.length) {
    const f = larm[0];
    const mening = larm.length === 1 ? `<em>${esc(f.typ)}</em>: ${esc(f.namn)}.` : tt("<em>{n} larm</em>: {a}.", { n: larm.length, a: esc(lista(larm.map((x) => x.typ.toLowerCase()))) });
    return { niva: "larm", mening, under: under(sedanTxt(ms(larm[larm.length - 1].t), nu, h), tt("se rutan överst")) };
  }
  // vad som är känt om lås och dörrar: bara sagt när Koll bevakar dem och inget är öppet (inte ens påminda eller dolda)
  const harLasDorr = koll && giv && (giv.las || giv.oppn);
  const tryggt = harLasDorr && !oppnaAlla.length
    ? tt(giv.las && giv.oppn ? "Allt är låst och stängt." : giv.las ? "Allt är låst." : "Allt är stängt.") : "";
  const tryggtSedan = tryggt && giv.senast ? tt(giv.las && giv.oppn ? "lås och dörrar orörda {k}" : giv.las ? "låsen orörda {k}" : "dörrarna orörda {k}", { k: sedanTxt(giv.senast, nu, h) }) : "";
  // något är öppet men dolt eller påmint: säg inte "lugnt", säg att inget behöver dig nu och varför
  const vilarOppet = harLasDorr && oppnaAlla.length ? tt("{n} öppet eller olåst är dolt eller påmint", { n: oppnaAlla.length }) : "";
  const slackt = !tryggt ? "" : tt(giv.las && giv.oppn ? "Allt är låst, stängt och <em>släckt</em>." : giv.las ? "Allt är låst och <em>släckt</em>." : "Allt är stängt och <em>släckt</em>.");

  // 2. öppet eller olåst
  if (oppna.length) {
    let mening;
    if (oppna.length === 1) { const p = oppna[0]; mening = `${esc(stor(p.namn || ""))} ${tt(ETT[p.typ] || "står <em>öppen</em>")}.`; }
    else {
      const per = {}; for (const p of oppna) per[p.typ] = (per[p.typ] || 0) + 1;
      mening = `<em>${esc(lista(["las", "port", "dorr", "fonster"].filter((t) => per[t]).map((t) => ORD[t](per[t]))))}</em>.`;
    }
    const aldst = Math.min(...oppna.map((p) => ms(p.t)).filter(Boolean));
    const namn = oppna.length <= 1 ? "" : oppna.length <= 3 ? lista(oppna.map((p) => p.namn)) : tt("{a} och {n} till", { a: oppna.slice(0, 3).map((p) => p.namn).join(", "), n: oppna.length - 3 });
    return { niva: "oppet", mening, under: under(namn, Number.isFinite(aldst) ? (oppna.length > 1 ? tt("äldst ") : "") + sedanTxt(aldst, nu, h) : "", kalla) };
  }
  // 3. batteri
  if (batt.length) {
    const mening = `${tryggt ? esc(tryggt) + " " : ""}${tt(batt.length === 1 ? "Ett batteri behöver <em>bytas</em>." : "{n} batterier behöver <em>bytas</em>.", { n: batt.length })}`;
    return { niva: "batteri", mening, under: under(lista(batt.slice(0, 2).map((p) => p.text.replace(/^Batteri\s+/, "").replace(/^Lågt batteri:\s*/, ""))) + (batt.length > 2 ? tt(" och {n} till", { n: batt.length - 2 }) : ""), kalla) };
  }
  // 4. lampor
  if (lyser.length) {
    const namn = lyser.map((x) => esc(x.namn.toLowerCase()));
    const rum = namn.length <= 2 ? lista(namn) : tt("{a}, {b} och {n} rum till", { a: namn[0], b: namn[1], n: namn.length - 2 });
    return { niva: "lampor", mening: `${tryggt ? esc(tryggt) + " " : ""}${tt("Ljuset är <em>tänt</em> i {a}.", { a: rum })}`,
      under: under(tt(tanda === 1 ? "{n} lampa tänd" : "{n} lampor tända", { n: tanda }), tryggtSedan || vilarOppet, kalla, !koll && tt("lås och dörrar visas när Är allt OK? är på")) };
  }
  // 5. lugnt
  return { niva: "lugnt", mening: slackt || tt(vilarOppet ? "Inget behöver dig just nu." : "Allt är lugnt."),
    under: under(tryggt ? tryggtSedan : vilarOppet || tt("inga lampor tända"), kalla, !koll && tt("lås och dörrar visas när Är allt OK? är på")) };
}
