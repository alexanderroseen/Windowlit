// N13 / REGISTER PRODUKT-I47 (förebild bild 38): Huskoll före man går eller sover. Går igenom det som är öppet, olåst och tänt
// en sak i taget: kameran flyger till rummet, en knapp gör det rimliga (Släck / Visa), "Nästa" hoppar över. Sist ett kvitto.
// Ritas i Styr-avsnittet (fn/ui/styrpanel.js) i stället för listan medan den pågår; data = samma som "Behöver dig" och "Lyser nu"
// (modulen Är allt OK? + kortets rumsgrupper), inget eget HA-anrop. Jämfört med God natt (fn/godnatt.js) släcker den inget själv.
import { esc } from "./text.js";
import { button } from "./ui/ui.js";

export class HouseCheck {
  constructor(k) { this.k = k; this.step = null; }

  active() { return !!this.step; }
  startUp(L) { this.step = houseCheckStep(L); this.i = 0; this.completed = new Set(); this.fly(); }
  close() { this.step = null; }

  fly() {
    const s = this.step && this.step[this.i]; if (!s || !s.gid) return;
    try { this.k._chooseGroup(s.gid, true); } catch (e) { /* rummet finns inte i huset: stå kvar */ }
  }

  html() {
    const n = this.step.length;
    if (!n) return `<p class="mening" data-niva="lugnt" aria-live="polite">Allt är stängt, låst och släckt.</p>
      <div class="genv">${button("Klar", { type: "primar", attr: 'data-b="hk-slut" data-key="hk-slut"' })}</div>`;
    if (this.i >= n) return `<p class="mening" data-niva="lugnt" aria-live="polite">Huskollen är klar.</p>
      <p class="under">${this.completed.size} åtgärdade · ${n - this.completed.size} lämnade som de var</p>
      <div class="genv">${button("Klar", { type: "primar", attr: 'data-b="hk-slut" data-key="hk-slut"' })}${button("Gå igenom igen", { type: "spok", attr: 'data-b="hk-om" data-key="hk-om"' })}</div>`;
    const s = this.step[this.i];
    const action = s.turnOff ? button("Släck", { type: "primar", icon: "lampItem", attr: 'data-b="hk-slack" data-key="hk-gor"', label: `Släck ${s.nameLabel}`.trim() })
      : s.ent ? button("Mer information", { type: "primar", attr: 'data-b="hk-visa" data-key="hk-gor"', label: `Mer information om ${s.text}` }) : "";
    return `<div aria-live="polite"><p class="under">Huskoll · ${this.i + 1} av ${n}</p>
      <p class="mening" data-niva="isOpen">${esc(s.text)}</p>${s.cat ? `<p class="under">${esc(s.cat)}</p>` : ""}</div>
      <div class="genv">${action}${button(this.i + 1 < n ? "Nästa" : "Klar med listan", { type: "spok", attr: 'data-b="hk-nasta" data-key="hk-nasta"' })}${button("Avsluta", { type: "spok", small: true, attr: 'data-b="hk-slut" data-key="hk-avsluta"' })}</div>`;
  }

  /** true = klicket hörde till Huskollen. */
  click(b, L) {
    const k = this.k, s = this.step && this.step[this.i];
    switch (b.dataset.b) {
      case "hk-slack": if (s && s.turnOff && k._control) { k._control.assign(s.turnOff, false, { nameLabel: s.nameLabel, undo: true }); this.completed.add(s.keyName); } this.i++; this.fly(); return true;
      case "hk-visa": if (s && s.ent) { k._moreInfo(s.ent); this.completed.add(s.keyName); } return true;   // dialogen öppnas; stegen står kvar tills "Nästa"
      case "hk-nasta": this.i++; this.fly(); return true;
      case "hk-om": this.startUp(L); return true;
      case "hk-slut": this.close(); if (k._selected) k._closePanel(false); return true;
    }
    return false;
  }
}

/** Huskollens steg ur styrpanelens läge L (antalet räknas i fn/ui/styrpanel.js): det Är allt OK? hittar + rum med tänt som inte redan står där. */
export function houseCheckStep(L) {
  const out = [], isOnRoom = new Set();
  for (const p of L.poster || []) {
    if (String(p.keyName).startsWith("tant:")) isOnRoom.add(String(p.keyName).slice(5));
    out.push({ keyName: p.keyName, text: p.text, cat: p.cat || "", turnOff: p.turnOff || null, ent: p.ent || null, gid: p.roomG || null, nameLabel: p.nameLabel || "" });
  }
  for (const { g, p } of L.isLit || []) if (!isOnRoom.has(g.id)) out.push({ keyName: "lyser:" + g.id, text: `Tänt: ${g.nameLabel}`, cat: `${p.length} av ${g.light.length} lampor`, turnOff: p, gid: g.id, nameLabel: g.nameLabel });
  return out;
}
