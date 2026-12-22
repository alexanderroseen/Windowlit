

import { esc } from "./text.js";
import { button } from "./ui/ui.js";

export class HouseCheck {
  constructor(k) { this.k = k; this.step = null; }

  active() { return !!this.step; }
  startUp(L) { this.step = houseCheckStep(L); this.i = 0; this.completed = new Set(); this.fly(); }
  close() { this.step = null; }

  fly() {
    const s = this.step && this.step[this.i]; if (!s || !s.gid) return;
    try { this.k._chooseGroup(s.gid, true); } catch (e) {   }
  }

  html() {
    const n = this.step.length;
    if (!n) return `<p class="mening" data-niva="lugnt" aria-live="polite">Everything is closed, locked and off.</p>
      <div class="genv">${button("Done", { type: "primar", attr: 'data-b="hk-slut" data-key="hk-slut"' })}</div>`;
    if (this.i >= n) return `<p class="mening" data-niva="lugnt" aria-live="polite">The house check is done.</p>
      <p class="under">${this.completed.size} fixed · ${n - this.completed.size} left as they were</p>
      <div class="genv">${button("Done", { type: "primar", attr: 'data-b="hk-slut" data-key="hk-slut"' })}${button("Go through again", { type: "spok", attr: 'data-b="hk-om" data-key="hk-om"' })}</div>`;
    const s = this.step[this.i];
    const action = s.turnOff ? button("Turn off", { type: "primar", icon: "lampItem", attr: 'data-b="hk-slack" data-key="hk-gor"', label: `Turn off ${s.nameLabel}`.trim() })
      : s.ent ? button("More info", { type: "primar", attr: 'data-b="hk-visa" data-key="hk-gor"', label: `More information about ${s.text}` }) : "";
    return `<div aria-live="polite"><p class="under">House check · ${this.i + 1} of ${n}</p>
      <p class="mening" data-niva="isOpen">${esc(s.text)}</p>${s.cat ? `<p class="under">${esc(s.cat)}</p>` : ""}</div>
      <div class="genv">${action}${button(this.i + 1 < n ? "Next" : "Done with the list", { type: "spok", attr: 'data-b="hk-nasta" data-key="hk-nasta"' })}${button("Finish", { type: "spok", small: true, attr: 'data-b="hk-slut" data-key="hk-avsluta"' })}</div>`;
  }

  click(b, L) {
    const k = this.k, s = this.step && this.step[this.i];
    switch (b.dataset.b) {
      case "hk-slack": if (s && s.turnOff && k._control) { k._control.assign(s.turnOff, false, { nameLabel: s.nameLabel, undo: true }); this.completed.add(s.keyName); } this.i++; this.fly(); return true;
      case "hk-visa": if (s && s.ent) { k._moreInfo(s.ent); this.completed.add(s.keyName); } return true;
      case "hk-nasta": this.i++; this.fly(); return true;
      case "hk-om": this.startUp(L); return true;
      case "hk-slut": this.close(); if (k._selected) k._closePanel(false); return true;
    }
    return false;
  }
}

export function houseCheckStep(L) {
  const out = [], isOnRoom = new Set();
  for (const p of L.poster || []) {
    if (String(p.keyName).startsWith("tant:")) isOnRoom.add(String(p.keyName).slice(5));
    out.push({ keyName: p.keyName, text: p.text, cat: p.cat || "", turnOff: p.turnOff || null, ent: p.ent || null, gid: p.roomG || null, nameLabel: p.nameLabel || "" });
  }
  for (const { g, p } of L.isLit || []) if (!isOnRoom.has(g.id)) out.push({ keyName: "lyser:" + g.id, text: `On: ${g.nameLabel}`, cat: `${p.length} of ${g.light.length} lights`, turnOff: p, gid: g.id, nameLabel: g.nameLabel });
  return out;
}
