

import { esc } from "./text.js";
import { button } from "./ui/ui.js";
import { silentWords } from "./silent-words.js";
import { t, say as T } from "./lang.js";

export class HouseCheck {
  constructor(k) { this.k = k; this.step = null; }

  active() { return !!this.step; }
  startUp(L) { this.give = L.give || { tot: 0, responding: 0 }; this.step = houseCheckStep(L); this.i = 0; this.completed = new Set(); this.fly(); }
  close() { this.step = null; }
  // Closes whatever covers the step. False: the user kept a sheet with unsaved changes.
  async clear() {
    const k = this.k; k._closePanel(false);
    return !k._sheet || k._sheet.close({ silent: true });
  }

  fly() {
    const s = this.step && this.step[this.i]; if (!s || !s.gid) return;
    try { this.k._chooseGroup(s.gid, true); } catch (e) {   }
  }

  // An empty list is only good news when the sensors answer.
  calm() {
    const h = this.k._hass, { tot, responding, all } = this.give, silent = tot - responding;
    const say = (level, text, under) => `<div data-say><p class="mening" data-niva="${level}">${esc(text)}</p>${under ? `<p class="under">${esc(under)}</p>` : ""}</div>`;
    if (!responding) return say("isOpen", tot && all?.responding ? t(h, "No lock or door sensor is responding") + "." : !tot && all?.tot ? t(h, "No locks or door sensors") + "." : t(h, tot ? "No sensor is responding." : "No sensors connected."), t(h, "Check doors and locks yourself."));
    return say("lugnt", t(h, silent ? "Everything that responds is closed, locked and off." : "Everything is closed, locked and off."), silentWords(h, this.give.silent) || (silent ? t(h, "{n} sensors not responding", { n: silent }) : ""));
  }

  html() {
    const n = this.step.length;
    if (!n) return `${this.calm()}
      <div class="genv">${button("Done", { type: "primar", attr: 'data-b="hk-slut" data-key="hk-slut"' })}</div>`;
    if (this.i >= n) return `<p class="mening" data-niva="lugnt" data-say>${T("The house check is done.")}</p>
      <p class="under">${T("{n} fixed · {m} left as they were", { n: this.completed.size, m: n - this.completed.size })}</p>
      <div class="genv">${button("Done", { type: "primar", attr: 'data-b="hk-slut" data-key="hk-slut"' })}${button("Go through again", { type: "spok", attr: 'data-b="hk-om" data-key="hk-om"' })}</div>`;
    const s = this.step[this.i];
    const action = s.turnOff ? button("Turn off", { type: "primar", icon: "lampItem", attr: 'data-b="hk-slack" data-key="hk-gor"', label: T("Turn off {a}", { a: s.nameLabel || "" }).trim() })
      : s.ent && !this.k._hides?.(s.ent) ? button("More info", { type: "primar", attr: 'data-b="hk-visa" data-key="hk-gor"', label: T("More information about {a}", { a: s.text }) }) : "";
    return `<div data-say><p class="under">${T("House check · {n} of {m}", { n: this.i + 1, m: n })}</p>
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
  for (const { g, p } of L.isLit || []) if (!isOnRoom.has(g.id)) out.push({ keyName: "lyser:" + g.id, text: T("On: {a}", { a: g.nameLabel }), cat: T("{n} of {m} lights", { n: p.length, m: g.light.length }), turnOff: p, gid: g.id, nameLabel: g.nameLabel });
  return out;
}
