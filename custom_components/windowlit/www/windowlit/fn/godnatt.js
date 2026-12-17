// God natt (PLAN-3D fas 6): rummen släcks ett i taget i 3D. Kameran flyger till rummet, en stor skylt säger "God natt, <rum>",
// lamporna tonar ner (2 s) och nästa rum följer. På en barnskärm (profil Barn) bara barnets rum, annars alla rum som är tända.
// Reducerad rörelse: ingen kameraflykt, bara skylten och nedtoningen. Avbryt finns hela tiden; vyn går tillbaka efteråt.
import { occupied } from "./inifran.js";
import { styleEl } from "../oversikt.js";

const CSS = `.gnskylt{position:absolute;left:50%;top:38%;transform:translate(-50%,-50%);z-index:3;pointer-events:none;max-width:90%;
    padding:14px 24px;border-radius:var(--sg-r-stor,14px);background:var(--sg-yta);border:2px solid var(--sg-aktiv);color:var(--sg-text);font-size:clamp(22px,4.5vw,40px);font-weight:700;text-align:center;line-height:1.2}
  .gnskylt[hidden]{display:none}
  .godnatt .ovk button{min-height:44px;min-width:110px;font-size:var(--sg-fs)}`;
const MOON = `<svg class="ovi" viewBox="0 0 24 24" aria-hidden="true"><path d="M12.3 2a9.7 9.7 0 1 0 9.7 11.6A7.5 7.5 0 0 1 12.3 2"/></svg>`;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// N13-9: saker Huskollen har kvar att gå igenom när lamporna är släckta
export const leftover = (L) => ((L && L.poster) || []).filter((p) => p.important || p.turnOff).length;

export default {
  start(ctx) {
    this.k = ctx.card; this.running = false; this.run = 0;
    this.rad = this.k._ovRow("goodnight"); this.rad.classList.add("godnatt");
    const style = styleEl(CSS);
    this.indoor = document.createElement("div"); this.indoor.style.cssText = "display:contents";
    this.rad.append(style, this.indoor);
    this.sign = document.createElement("div"); this.sign.className = "gnskylt"; this.sign.hidden = true; this.sign.setAttribute("aria-hidden", "true");
    this.k._frame_el.append(style.cloneNode(true), this.sign);
    this.rad.addEventListener("click", (e) => { const b = e.target.closest("button[data-gn]"); if (!b) return; if (b.dataset.gn === "huskoll") return this.houseCheck(); b.dataset.gn === "start" ? this.startUp() : this.cancel(true); });
    this.draw();
  },
  kidRoom() { const F = this.k._fn; return F && F.profile() === "barn" ? F.kidGroups().map((g) => g.id) : null; },
  update() { const F = this.k._fn, p = F && F.profile(); if (p !== this.prof) { this.prof = p; if (!this.running) this.draw(); } },   // profilen bytt: rätt rum i texten
  theRooms() {   // i ordning: barnets rum (profil Barn) eller alla rumsgrupper med något tänt
    const k = this.k, br = this.kidRoom();
    const grp = br ? br.map((id) => k._groupData(id)).filter(Boolean) : k._data.roomGroups;
    return grp.filter((g) => g.light.some((e) => k._on(e)));
  },
  draw(text) {   // texten och knappen byggs en gång och ändras sedan på plats, så att fokus stannar på knappen (Avbryt ⇄ God natt)
    if (!this.txt) {
      this.indoor.innerHTML = `${MOON}<span class="ovt" role="status" aria-live="polite"></span><div class="ovk"><button type="button" data-gn="huskoll" hidden></button><button type="button" data-gn="start">God natt</button></div>`;
      this.txt = this.indoor.querySelector(".ovt"); this.button = this.indoor.querySelector('[data-gn="start"]'); this.check = this.indoor.querySelector('[data-gn="huskoll"]');
    }
    // N13-9: efter en färdig God natt – en väg vidare till Huskoll om något annat fortfarande är öppet eller påslaget
    const cp = this.k._controlPanel, left = this.done && !this.running && cp && cp.el && cp.modeKey ? leftover(cp.modeKey()) : 0;
    if (this.check) { this.check.hidden = !left; this.check.textContent = left === 1 ? "Huskoll · 1 sak kvar" : `Huskoll · ${left} saker kvar`; }
    const br = this.kidRoom(), nameLabel = br && br.length ? br.map((id) => (this.k._groupData(id) || {}).nameLabel).filter(Boolean) : [];
    const about = text || (nameLabel.length === 1 ? `Släcker lamporna i ${nameLabel[0]}.` : nameLabel.length ? `Släcker ${nameLabel.join(" och ")}, ett rum i taget.` : "Släcker alla tända rum, ett i taget.");
    this.txt.innerHTML = `<b>God natt</b> – `; this.txt.append(about);
    this.button.dataset.gn = this.running ? "cancel" : "start"; this.button.textContent = this.running ? "Avbryt" : "God natt";
    // PR3-4: med designflaggan startas God natt från genvägen i Styr-panelen; raden syns bara medan den kör eller har något att säga
    const isVisible = this.running || !!text;
    if (!isVisible && this.k.shadowRoot.activeElement === this.button) { const g = this.k.shadowRoot.querySelector('.sgber [data-key="goodnight"]'); if (g) g.focus({ preventScroll: true }); }
    this.rad.classList.toggle("sgvisas", isVisible);
    clearTimeout(this.silentT); if (isVisible && !this.running) this.silentT = setTimeout(() => { if (!this.running) { this.done = false; this.draw(); } }, left ? 60000 : 10000);
    const sp = this.k._controlPanel; if (sp && sp.el) sp.update();   // genvägen döljs under körningen och kommer tillbaka efteråt
  },
  async startUp() {
    if (this.running) return;
    if (this.k._gaOn) { occupied(this.rad); return; }   // Gå runt / Åk med roboten äger kameran (G2-1)
    const k = this.k, room = this.theRooms(), id = ++this.run;
    if (!room.length) { this.draw("Allt är redan släckt. Sov gott!"); return; }
    this.running = true; this.done = false; this.draw(`${room.length} rum att släcka.`);
    this.before = { t: k._controls.target.clone(), p: k._cam.position.clone(), v: k._displayMode };
    const motion = !k._withoutMotion();
    if (k._displayMode !== 1) k._assignDisplayMode(1, motion);
    for (let i = 0; i < room.length; i++) {
      const g = room[i];
      if (motion) this.fly(g);
      this.showSign(`God natt, ${g.nameLabel}`);
      this.draw(`${g.nameLabel}: släcker. ${room.length - i - 1 ? `${room.length - i - 1} rum kvar.` : "Sista rummet."}`);
      await wait(motion ? 1300 : 700); if (id !== this.run) return;
      for (const e of g.light) if (k._on(e)) k._call("light", "turn_off", e, { transition: 2 });
      await wait(2600); if (id !== this.run) return;
    }
    this.showSign("Sov gott!");
    await wait(2200); if (id !== this.run) return;
    this.done = true; this.end("Klart. Sov gott!");
  },
  houseCheck() {   // samma knapp som Genvägar → Huskoll, så att Huskollen bara har en ingång
    this.done = false; this.draw();
    const cp = this.k._controlPanel, b = cp && cp.el && cp.el.querySelector('[data-key="huskoll"]');
    if (b) { b.click(); if (b.scrollIntoView) b.scrollIntoView({ block: "nearest" }); }
  },
  fly(g) {   // samma inflygning som rumsknapparna (_valjGrupp), utan att öppna rummets panel
    const k = this.k; let x1 = 1e9, z1 = 1e9, x2 = -1e9, z2 = -1e9;
    for (const r of k._room) if (g.room.includes(r.id)) { x1 = Math.min(x1, r.box[0]); z1 = Math.min(z1, r.box[1]); x2 = Math.max(x2, r.box[2]); z2 = Math.max(z2, r.box[3]); }
    if (x1 > x2) return;
    k._flyTo((x1 + x2) / 2, (z1 + z2) / 2, Math.max(12, Math.max(x2 - x1, z2 - z1) * 2.4));
  },
  showSign(t) { this.sign.textContent = t; this.sign.hidden = false; this.k._drawNow(); },
  end(text) {
    const k = this.k; this.running = false; this.sign.hidden = true;
    if (this.before && k._controls) { k._fly(this.before.t, this.before.p); if (this.before.v !== 1) k._assignDisplayMode(this.before.v, !k._withoutMotion()); }
    this.before = null; this.draw(text);
    k._drawNow();
  },
  cancel(focus) {
    if (!this.running) return;
    this.run++; this.end("Avbrutet. Lamporna som redan släckts är släckta.");
    if (focus) this.button.focus();
  },
  stop() {   // även mitt i en körning (profilen byttes): kameran och visningen tillbaka
    this.run++; clearTimeout(this.silentT);
    if (this.running && this.before && this.k && this.k._controls) { this.k._fly(this.before.t, this.before.p); if (this.before.v !== 1) this.k._assignDisplayMode(this.before.v, !this.k._withoutMotion()); }
    this.running = false; this.before = null;
    if (this.sign) this.sign.remove();
    if (this.k && this.k._frame_el) for (const s of this.k._frame_el.querySelectorAll("style")) if (s.textContent.includes(".gnskylt")) s.remove();
    this.k && this.k._ovTakeAway("goodnight");
  },
};
