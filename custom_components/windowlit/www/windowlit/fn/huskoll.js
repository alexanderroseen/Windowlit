// N13 / REGISTER PRODUKT-I47 (förebild bild 38): Huskoll före man går eller sover. Går igenom det som är öppet, olåst och tänt
// en sak i taget: kameran flyger till rummet, en knapp gör det rimliga (Släck / Visa), "Nästa" hoppar över. Sist ett kvitto.
// Ritas i Styr-avsnittet (fn/ui/styrpanel.js) i stället för listan medan den pågår; data = samma som "Behöver dig" och "Lyser nu"
// (modulen Är allt OK? + kortets rumsgrupper), inget eget HA-anrop. Jämfört med God natt (fn/godnatt.js) släcker den inget själv.
import { esc } from "./text.js";
import { knapp } from "./ui/ui.js";

export class Huskoll {
  constructor(k) { this.k = k; this.steg = null; }

  aktiv() { return !!this.steg; }
  starta(L) { this.steg = huskollSteg(L); this.i = 0; this.klara = new Set(); this.flyg(); }
  stang() { this.steg = null; }

  flyg() {
    const s = this.steg && this.steg[this.i]; if (!s || !s.gid) return;
    try { this.k._valjGrupp(s.gid, true); } catch (e) { /* rummet finns inte i huset: stå kvar */ }
  }

  html() {
    const n = this.steg.length;
    if (!n) return `<p class="mening" data-niva="lugnt" aria-live="polite">Allt är stängt, låst och släckt.</p>
      <div class="genv">${knapp("Klar", { typ: "primar", attr: 'data-b="hk-slut" data-key="hk-slut"' })}</div>`;
    if (this.i >= n) return `<p class="mening" data-niva="lugnt" aria-live="polite">Huskollen är klar.</p>
      <p class="under">${this.klara.size} åtgärdade · ${n - this.klara.size} lämnade som de var</p>
      <div class="genv">${knapp("Klar", { typ: "primar", attr: 'data-b="hk-slut" data-key="hk-slut"' })}${knapp("Gå igenom igen", { typ: "spok", attr: 'data-b="hk-om" data-key="hk-om"' })}</div>`;
    const s = this.steg[this.i];
    const handling = s.slack ? knapp("Släck", { typ: "primar", ikon: "lampa", attr: 'data-b="hk-slack" data-key="hk-gor"', etikett: `Släck ${s.namn}`.trim() })
      : s.ent ? knapp("Mer information", { typ: "primar", attr: 'data-b="hk-visa" data-key="hk-gor"', etikett: `Mer information om ${s.text}` }) : "";
    return `<div aria-live="polite"><p class="under">Huskoll · ${this.i + 1} av ${n}</p>
      <p class="mening" data-niva="oppet">${esc(s.text)}</p>${s.kat ? `<p class="under">${esc(s.kat)}</p>` : ""}</div>
      <div class="genv">${handling}${knapp(this.i + 1 < n ? "Nästa" : "Klar med listan", { typ: "spok", attr: 'data-b="hk-nasta" data-key="hk-nasta"' })}${knapp("Avsluta", { typ: "spok", liten: true, attr: 'data-b="hk-slut" data-key="hk-avsluta"' })}</div>`;
  }

  /** true = klicket hörde till Huskollen. */
  klick(b, L) {
    const k = this.k, s = this.steg && this.steg[this.i];
    switch (b.dataset.b) {
      case "hk-slack": if (s && s.slack && k._styr) { k._styr.satt(s.slack, false, { namn: s.namn, angra: true }); this.klara.add(s.nyckel); } this.i++; this.flyg(); return true;
      case "hk-visa": if (s && s.ent) { k._moreInfo(s.ent); this.klara.add(s.nyckel); } return true;   // dialogen öppnas; stegen står kvar tills "Nästa"
      case "hk-nasta": this.i++; this.flyg(); return true;
      case "hk-om": this.starta(L); return true;
      case "hk-slut": this.stang(); if (k._vald) k._stangPanel(false); return true;
    }
    return false;
  }
}

/** Huskollens steg ur styrpanelens läge L (antalet räknas i fn/ui/styrpanel.js): det Är allt OK? hittar + rum med tänt som inte redan står där. */
export function huskollSteg(L) {
  const ut = [], tantRum = new Set();
  for (const p of L.poster || []) {
    if (String(p.nyckel).startsWith("tant:")) tantRum.add(String(p.nyckel).slice(5));
    ut.push({ nyckel: p.nyckel, text: p.text, kat: p.kat || "", slack: p.slack || null, ent: p.ent || null, gid: p.rumG || null, namn: p.namn || "" });
  }
  for (const { g, p } of L.lyser || []) if (!tantRum.has(g.id)) ut.push({ nyckel: "lyser:" + g.id, text: `Tänt: ${g.namn}`, kat: `${p.length} av ${g.ljus.length} lampor`, slack: p, gid: g.id, namn: g.namn });
  return ut;
}
