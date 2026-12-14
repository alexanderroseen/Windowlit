// God natt (PLAN-3D fas 6): rummen släcks ett i taget i 3D. Kameran flyger till rummet, en stor skylt säger "God natt, <rum>",
// lamporna tonar ner (2 s) och nästa rum följer. På en barnskärm (profil Barn) bara barnets rum, annars alla rum som är tända.
// Reducerad rörelse: ingen kameraflykt, bara skylten och nedtoningen. Avbryt finns hela tiden; vyn går tillbaka efteråt.
import { upptaget } from "./inifran.js";
import { stilEl } from "../oversikt.js";

const CSS = `.gnskylt{position:absolute;left:50%;top:38%;transform:translate(-50%,-50%);z-index:3;pointer-events:none;max-width:90%;
    padding:14px 24px;border-radius:var(--sg-r-stor,14px);background:var(--sg-yta);border:2px solid var(--sg-aktiv);color:var(--sg-text);font-size:clamp(22px,4.5vw,40px);font-weight:700;text-align:center;line-height:1.2}
  .gnskylt[hidden]{display:none}
  .godnatt .ovk button{min-height:44px;min-width:110px;font-size:var(--sg-fs)}`;
const MANE = `<svg class="ovi" viewBox="0 0 24 24" aria-hidden="true"><path d="M12.3 2a9.7 9.7 0 1 0 9.7 11.6A7.5 7.5 0 0 1 12.3 2"/></svg>`;
const vanta = (ms) => new Promise((r) => setTimeout(r, ms));

export default {
  start(ctx) {
    this.k = ctx.kort; this.igang = false; this.kor = 0;
    this.rad = this.k._ovRad("godnatt"); this.rad.classList.add("godnatt");
    const stil = stilEl(CSS);
    this.inne = document.createElement("div"); this.inne.style.cssText = "display:contents";
    this.rad.append(stil, this.inne);
    this.skylt = document.createElement("div"); this.skylt.className = "gnskylt"; this.skylt.hidden = true; this.skylt.setAttribute("aria-hidden", "true");
    this.k._ram_el.append(stil.cloneNode(true), this.skylt);
    this.rad.addEventListener("click", (e) => { const b = e.target.closest("button[data-gn]"); if (b) b.dataset.gn === "start" ? this.starta() : this.avbryt(true); });
    this.rita();
  },
  barnRum() { const F = this.k._fn; return F && F.profil() === "barn" ? F.barnGrupper().map((g) => g.id) : null; },
  uppdatera() { const F = this.k._fn, p = F && F.profil(); if (p !== this.prof) { this.prof = p; if (!this.igang) this.rita(); } },   // profilen bytt: rätt rum i texten
  rummen() {   // i ordning: barnets rum (profil Barn) eller alla rumsgrupper med något tänt
    const k = this.k, br = this.barnRum();
    const grp = br ? br.map((id) => k._gruppData(id)).filter(Boolean) : k._data.rumgrupper;
    return grp.filter((g) => g.ljus.some((e) => k._pa(e)));
  },
  rita(text) {   // texten och knappen byggs en gång och ändras sedan på plats, så att fokus stannar på knappen (Avbryt ⇄ God natt)
    if (!this.txt) {
      this.inne.innerHTML = `${MANE}<span class="ovt" role="status" aria-live="polite"></span><div class="ovk"><button type="button" data-gn="start">God natt</button></div>`;
      this.txt = this.inne.querySelector(".ovt"); this.knapp = this.inne.querySelector("button");
    }
    const br = this.barnRum(), namn = br && br.length ? br.map((id) => (this.k._gruppData(id) || {}).namn).filter(Boolean) : [];
    const om = text || (namn.length === 1 ? `Släcker lamporna i ${namn[0]}.` : namn.length ? `Släcker ${namn.join(" och ")}, ett rum i taget.` : "Släcker alla tända rum, ett i taget.");
    this.txt.innerHTML = `<b>God natt</b> – `; this.txt.append(om);
    this.knapp.dataset.gn = this.igang ? "avbryt" : "start"; this.knapp.textContent = this.igang ? "Avbryt" : "God natt";
    // PR3-4: med designflaggan startas God natt från genvägen i Styr-panelen; raden syns bara medan den kör eller har något att säga
    const syns = this.igang || !!text;
    if (!syns && this.k.shadowRoot.activeElement === this.knapp) { const g = this.k.shadowRoot.querySelector('.sgber [data-key="godnatt"]'); if (g) g.focus({ preventScroll: true }); }
    this.rad.classList.toggle("sgvisas", syns);
    clearTimeout(this.tystT); if (syns && !this.igang) this.tystT = setTimeout(() => { if (!this.igang) this.rita(); }, 10000);
    const sp = this.k._styrPanel; if (sp && sp.el) sp.uppdatera();   // genvägen döljs under körningen och kommer tillbaka efteråt
  },
  async starta() {
    if (this.igang) return;
    if (this.k._gaPa) { upptaget(this.rad); return; }   // Gå runt / Åk med roboten äger kameran (G2-1)
    const k = this.k, rum = this.rummen(), id = ++this.kor;
    if (!rum.length) { this.rita("Allt är redan släckt. Sov gott!"); return; }
    this.igang = true; this.rita(`${rum.length} rum att släcka.`);
    this.fore = { t: k._controls.target.clone(), p: k._cam.position.clone(), v: k._visning };
    const rorelse = !k._utanRorelse();
    if (k._visning !== 1) k._sattVisning(1, rorelse);
    for (let i = 0; i < rum.length; i++) {
      const g = rum[i];
      if (rorelse) this.flyg(g);
      this.visaSkylt(`God natt, ${g.namn}`);
      this.rita(`${g.namn}: släcker. ${rum.length - i - 1 ? `${rum.length - i - 1} rum kvar.` : "Sista rummet."}`);
      await vanta(rorelse ? 1300 : 700); if (id !== this.kor) return;
      for (const e of g.ljus) if (k._pa(e)) k._anrop("light", "turn_off", e, { transition: 2 });
      await vanta(2600); if (id !== this.kor) return;
    }
    this.visaSkylt("Sov gott!");
    await vanta(2200); if (id !== this.kor) return;
    this.slut("Klart. Sov gott!");
  },
  flyg(g) {   // samma inflygning som rumsknapparna (_valjGrupp), utan att öppna rummets panel
    const k = this.k; let x1 = 1e9, z1 = 1e9, x2 = -1e9, z2 = -1e9;
    for (const r of k._rum) if (g.rum.includes(r.id)) { x1 = Math.min(x1, r.box[0]); z1 = Math.min(z1, r.box[1]); x2 = Math.max(x2, r.box[2]); z2 = Math.max(z2, r.box[3]); }
    if (x1 > x2) return;
    k._flygTill((x1 + x2) / 2, (z1 + z2) / 2, Math.max(12, Math.max(x2 - x1, z2 - z1) * 2.4));
  },
  visaSkylt(t) { this.skylt.textContent = t; this.skylt.hidden = false; this.k._ritaNu(); },
  slut(text) {
    const k = this.k; this.igang = false; this.skylt.hidden = true;
    if (this.fore && k._controls) { k._flyg(this.fore.t, this.fore.p); if (this.fore.v !== 1) k._sattVisning(this.fore.v, !k._utanRorelse()); }
    this.fore = null; this.rita(text);
    k._ritaNu();
  },
  avbryt(fokus) {
    if (!this.igang) return;
    this.kor++; this.slut("Avbrutet. Lamporna som redan släckts är släckta.");
    if (fokus) this.knapp.focus();
  },
  stopp() {   // även mitt i en körning (profilen byttes): kameran och visningen tillbaka
    this.kor++; clearTimeout(this.tystT);
    if (this.igang && this.fore && this.k && this.k._controls) { this.k._flyg(this.fore.t, this.fore.p); if (this.fore.v !== 1) this.k._sattVisning(this.fore.v, !this.k._utanRorelse()); }
    this.igang = false; this.fore = null;
    if (this.skylt) this.skylt.remove();
    if (this.k && this.k._ram_el) for (const s of this.k._ram_el.querySelectorAll("style")) if (s.textContent.includes(".gnskylt")) s.remove();
    this.k && this.k._ovTaBort("godnatt");
  },
};
