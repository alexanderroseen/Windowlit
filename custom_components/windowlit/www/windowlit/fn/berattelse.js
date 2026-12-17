// PR-4 del 1 (REGISTER PRODUKT-I9, PRODUKT-I17; PLAN-PRODUKT rad "PR-4"): läget i en mening, överst i Styr med designflaggan.
// Prioritet: larm > öppet/olåst > batteri > lampor > lugnt. Lås- och dörrläget sägs alltid först när det är känt, så att
// "är allt låst och släckt?" går att svara på direkt (scenario U-1). Raden under meningen säger källan (hur många givare som svarar)
// och "sedan" – och säger ärligt till när givare inte svarar. Ren funktion: inget DOM, inget HA-anrop, provas med javascript_tool.
import { esc } from "./text.js";
import { t as T, lang } from "./sprak.js";   // HX-3a   // PR-4b: inte ../oversikt.js (drar in three.js), snabbkortet använder sedanTxt

let H;   // HX-3b: hass för språket under ett anrop av berattelse()
const itemList = (a) => a.length <= 1 ? a.join("") : a.slice(0, -1).join(", ") + T(H, " och ") + a[a.length - 1];
const tt = (s, v) => T(H, s, v);
const large = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const ms = (iso) => Date.parse(iso || 0) || 0;
/** "sedan 21:05" i dag, "sedan i går 21:05", annars "sedan 3 dygn" */
export function sinceTxt(t, now = Date.now(), h) {
  if (!t) return "";
  const d = new Date(t), n = new Date(now), kl = d.toLocaleTimeString(lang(h) === "sv" ? "sv-SE" : (h && h.language) || "en", { hour: "2-digit", minute: "2-digit" });
  if (d.toDateString() === n.toDateString()) return T(h, "sedan {k}", { k: kl });
  const ig = new Date(now - 864e5); if (d.toDateString() === ig.toDateString()) return T(h, "sedan i går {k}", { k: kl });
  return T(h, "sedan {n} dygn", { n: Math.max(2, Math.round((now - t) / 864e5)) });
}
/** PR3-6: ”Lyser nu” – sedan när rummet lyser (äldsta tända lampan) och vad rummets mätta apparater drar */
export function litNote(h, stats, watts, now = Date.now()) {
  const since = Math.min(...stats.filter((s) => s && s.last_changed).map((s) => ms(s.last_changed)).filter(Boolean));
  return [Number.isFinite(since) ? sinceTxt(since, now, h) : "", watts >= 1 ? `${watts >= 1000 ? (watts / 1000).toLocaleString(globalThis.sgLoc || "sv-SE", { maximumFractionDigits: 1 }) + " kW" : Math.round(watts) + " W"}` : ""]
    .filter(Boolean).join(" · ");
}
// räkneord med rätt böjning: 1 öppen dörr, 2 öppna dörrar, 1 öppet fönster …
const WORD = {
  read: (n) => tt(n > 1 ? "{n} olåsta lås" : "1 olåst lås", { n }),
  door: (n) => tt(n > 1 ? "{n} öppna dörrar" : "1 öppen dörr", { n }),
  port: (n) => tt(n > 1 ? "{n} öppna portar" : "1 öppen port", { n }),
  windowPane: (n) => tt(n > 1 ? "{n} öppna fönster" : "1 öppet fönster", { n }),
};
const ONE = { read: "är <em>olåst</em>", door: "står <em>öppen</em>", port: "står <em>öppen</em>", windowPane: "står <em>öppet</em>" };

/**
 * @param {object} in
 *   larm:   [{typ, namn, t}] ur larmLista (alltid aktuellt, även när Koll är avstängd)
 *   poster: Koll-poster (null = Koll är avstängd), vilar: nycklar som har "Påminn om 1 h", dolda: Koll-poster som är dolda
 *   lyser:  [{namn, n}] rum med tända lampor, tanda: antal tända lampor
 *   giv:    {tot, svarar, las, oppn, senast} ur Koll
 * @returns {{niva:string, mening:string(HTML, säker), under:string(text)}}
 */
export function story({ alarm = [], poster = null, idling = new Set(), hiddenOnes = [], isLit = [], lit = 0, give = null, now = Date.now(), h }) {
  H = h;
  const koll = Array.isArray(poster);
  const openUpAll = koll ? [...poster, ...hiddenOnes].filter((p) => p.type) : [];
  const openUp = koll ? poster.filter((p) => p.type && !idling.has(p.keyName)) : [];
  const batteryCell = koll ? poster.filter((p) => p.order === 5 && !idling.has(p.keyName)) : [];
  const source = give && give.tot ? give.responding < give.tot ? tt("{n} givare svarar inte", { n: give.tot - give.responding }) : tt("enligt {a} av {b} givare", { a: give.responding, b: give.tot }) : "";
  const under = (...a) => large(a.filter(Boolean).join(" · "));

  // 1. larm: rök, gas, vatten, utlöst inbrottslarm
  if (alarm.length) {
    const f = alarm[0];
    const sentence = alarm.length === 1 ? `<em>${esc(f.type)}</em>: ${esc(f.nameLabel)}.` : tt("<em>{n} larm</em>: {a}.", { n: alarm.length, a: esc(itemList(alarm.map((x) => x.type.toLowerCase()))) });
    return { level: "alarm", sentence, under: under(sinceTxt(ms(alarm[alarm.length - 1].t), now, h), tt("se rutan överst")) };
  }
  // vad som är känt om lås och dörrar: bara sagt när Koll bevakar dem och inget är öppet (inte ens påminda eller dolda)
  const hasReadDoor = koll && give && (give.read || give.opened);
  const safe = hasReadDoor && !openUpAll.length
    ? tt(give.read && give.opened ? "Allt är låst och stängt." : give.read ? "Allt är låst." : "Allt är stängt.") : "";
  const safeSince = safe && give.latest ? tt(give.read && give.opened ? "lås och dörrar orörda {k}" : give.read ? "låsen orörda {k}" : "dörrarna orörda {k}", { k: sinceTxt(give.latest, now, h) }) : "";
  // något är öppet men dolt eller påmint: säg inte "lugnt", säg att inget behöver dig nu och varför
  const idlingIsOpen = hasReadDoor && openUpAll.length ? tt("{n} öppet eller olåst är dolt eller påmint", { n: openUpAll.length }) : "";
  const turnedOff = !safe ? "" : tt(give.read && give.opened ? "Allt är låst, stängt och <em>släckt</em>." : give.read ? "Allt är låst och <em>släckt</em>." : "Allt är stängt och <em>släckt</em>.");

  // 2. öppet eller olåst
  if (openUp.length) {
    let sentence;
    if (openUp.length === 1) { const p = openUp[0]; sentence = `${esc(large(p.nameLabel || ""))} ${tt(ONE[p.type] || "står <em>öppen</em>")}.`; }
    else {
      const per = {}; for (const p of openUp) per[p.type] = (per[p.type] || 0) + 1;
      sentence = `<em>${esc(itemList(["read", "port", "door", "windowPane"].filter((t) => per[t]).map((t) => WORD[t](per[t]))))}</em>.`;
    }
    const oldest = Math.min(...openUp.map((p) => ms(p.t)).filter(Boolean));
    const nameLabel = openUp.length <= 1 ? "" : openUp.length <= 3 ? itemList(openUp.map((p) => p.nameLabel)) : tt("{a} och {n} till", { a: openUp.slice(0, 3).map((p) => p.nameLabel).join(", "), n: openUp.length - 3 });
    return { level: "isOpen", sentence, under: under(nameLabel, Number.isFinite(oldest) ? (openUp.length > 1 ? tt("äldst ") : "") + sinceTxt(oldest, now, h) : "", source) };
  }
  // 3. batteri
  if (batteryCell.length) {
    const sentence = `${safe ? esc(safe) + " " : ""}${tt(batteryCell.length === 1 ? "Ett batteri behöver <em>bytas</em>." : "{n} batterier behöver <em>bytas</em>.", { n: batteryCell.length })}`;
    return { level: "battery", sentence, under: under(itemList(batteryCell.slice(0, 2).map((p) => p.text.replace(/^Batteri\s+/, "").replace(/^Lågt batteri:\s*/, ""))) + (batteryCell.length > 2 ? tt(" och {n} till", { n: batteryCell.length - 2 }) : ""), source) };
  }
  // 4. lampor
  if (isLit.length) {
    const nameLabel = isLit.map((x) => esc(x.nameLabel.toLowerCase()));
    const room = nameLabel.length <= 2 ? itemList(nameLabel) : tt("{a}, {b} och {n} rum till", { a: nameLabel[0], b: nameLabel[1], n: nameLabel.length - 2 });
    return { level: "lamps", sentence: `${safe ? esc(safe) + " " : ""}${tt("Ljuset är <em>tänt</em> i {a}.", { a: room })}`,
      under: under(tt(lit === 1 ? "{n} lampa tänd" : "{n} lampor tända", { n: lit }), safeSince || idlingIsOpen, source, !koll && tt("lås och dörrar visas när Är allt OK? är på")) };
  }
  // 5. lugnt
  return { level: "lugnt", sentence: turnedOff || tt(idlingIsOpen ? "Inget behöver dig just nu." : "Allt är lugnt."),
    under: under(safe ? safeSince : idlingIsOpen || tt("inga lampor tända"), source, !koll && tt("lås och dörrar visas när Är allt OK? är på")) };
}
