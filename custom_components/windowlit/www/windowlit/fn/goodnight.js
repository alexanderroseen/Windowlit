


import { occupied } from "./indoor-camera.js";
import { say } from "./lang.js";
import { styleEl } from "../overview.js";

const CSS = `.gnskylt{position:absolute;left:50%;top:38%;transform:translate(-50%,-50%);z-index:3;pointer-events:none;max-width:90%;
    padding:14px 24px;border-radius:var(--sg-r-stor,14px);background:var(--sg-yta);border:2px solid var(--sg-aktiv);color:var(--sg-text);font-size:clamp(22px,4.5vw,40px);font-weight:700;text-align:center;line-height:1.2}
  .gnskylt[hidden]{display:none}
  .godnatt .ovk button{min-height:44px;min-width:110px;font-size:var(--sg-fs)}`;
const MOON = `<svg class="ovi" viewBox="0 0 24 24" aria-hidden="true"><path d="M12.3 2a9.7 9.7 0 1 0 9.7 11.6A7.5 7.5 0 0 1 12.3 2"/></svg>`;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));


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
  update() { const F = this.k._fn, p = F && F.profile(); if (p !== this.prof) { this.prof = p; if (!this.running) this.draw(); } },
  theRooms() {
    const k = this.k, br = this.kidRoom();
    const grp = br ? br.map((id) => k._groupData(id)).filter(Boolean) : k._data.roomGroups;
    return grp.filter((g) => g.light.some((e) => k._on(e)));
  },
  draw(text) {
    if (!this.txt) {
      this.indoor.innerHTML = `${MOON}<span class="ovt" role="status" aria-live="polite"></span><div class="ovk"><button type="button" data-gn="huskoll" hidden></button><button type="button" data-gn="start">Good night</button></div>`;
      this.txt = this.indoor.querySelector(".ovt"); this.button = this.indoor.querySelector('[data-gn="start"]'); this.check = this.indoor.querySelector('[data-gn="huskoll"]');
    }

    const cp = this.k._controlPanel, left = this.done && !this.running && !this.kidRoom() && cp && cp.el && cp.modeKey ? leftover(cp.modeKey()) : 0;
    if (this.check) { this.check.hidden = !left; this.check.textContent = say(left === 1 ? "House check · 1 item left" : "House check · {n} items left", { n: left }); }
    const br = this.kidRoom(), nameLabel = br && br.length ? br.map((id) => (this.k._groupData(id) || {}).nameLabel).filter(Boolean) : [];
    const about = text || (nameLabel.length === 1 ? say("Turning off the lights in {a}.", { a: nameLabel[0] }) : nameLabel.length ? say("Turning off {a}, one room at a time.", { a: nameLabel.join(say(" and ")) }) : say("Turns off every lit room, one at a time."));
    this.txt.innerHTML = `<b>${say("Good night")}</b> – `; this.txt.append(about);
    this.button.dataset.gn = this.running ? "cancel" : "start"; this.button.textContent = this.running ? "Cancel" : "Good night";

    const isVisible = this.running || !!text;
    if (!isVisible && this.k.shadowRoot.activeElement === this.button) { const g = this.k.shadowRoot.querySelector('.sgber [data-key="goodnight"]'); if (g) g.focus({ preventScroll: true }); }
    this.rad.classList.toggle("sgvisas", isVisible);
    clearTimeout(this.silentT); if (isVisible && !this.running) this.silentT = setTimeout(() => { if (!this.running) { this.done = false; this.draw(); } }, left ? 60000 : 10000);
    const sp = this.k._controlPanel; if (sp && sp.el) sp.update();
  },
  async startUp() {
    if (this.running) return;
    if (this.k._gaOn) { occupied(this.rad); return; }
    const k = this.k, room = this.theRooms(), id = ++this.run;
    if (!room.length) { this.draw(say("Everything is already off. Sleep well!")); return; }
    this.running = true; this.done = false; this.draw(say(room.length === 1 ? "{n} room to turn off." : "{n} rooms to turn off.", { n: room.length }));
    this.before = { t: k._controls.target.clone(), p: k._cam.position.clone(), v: k._displayMode };
    const motion = !k._withoutMotion();
    if (k._displayMode !== 1) k._assignDisplayMode(1, motion);
    for (let i = 0; i < room.length; i++) {
      const g = room[i];
      if (motion) this.fly(g);
      this.showSign(say("Good night, {a}", { a: g.nameLabel }));
      this.draw(`${say("{a}: turns off.", { a: g.nameLabel })} ${room.length - i - 1 ? say(room.length - i - 1 === 1 ? "{n} room left." : "{n} rooms left.", { n: room.length - i - 1 }) : say("Last room.")}`);
      await wait(motion ? 1300 : 700); if (id !== this.run) return;
      for (const e of g.light) if (k._on(e)) k._call("light", "turn_off", e, { transition: 2 });
      await wait(2600); if (id !== this.run) return;
    }
    this.showSign("Sleep well!");
    await wait(2200); if (id !== this.run) return;
    this.done = true; this.end("Done. Sleep well!");
  },
  houseCheck() {
    this.done = false; this.draw();
    const cp = this.k._controlPanel, b = cp && cp.el && cp.el.querySelector('[data-key="huskoll"]');
    if (b) { b.click(); if (b.scrollIntoView) b.scrollIntoView({ block: "nearest" }); }
  },
  fly(g) {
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
    this.run++; this.end("Stopped. Lamps already turned off stay off.");
    if (focus) this.button.focus();
  },
  stop() {
    this.run++; clearTimeout(this.silentT);
    if (this.running && this.before && this.k && this.k._controls) { this.k._fly(this.before.t, this.before.p); if (this.before.v !== 1) this.k._assignDisplayMode(this.before.v, !this.k._withoutMotion()); }
    this.running = false; this.before = null;
    if (this.sign) this.sign.remove();
    if (this.k && this.k._frame_el) for (const s of this.k._frame_el.querySelectorAll("style")) if (s.textContent.includes(".gnskylt")) s.remove();
    this.k && this.k._ovTakeAway("goodnight");
  },
};
