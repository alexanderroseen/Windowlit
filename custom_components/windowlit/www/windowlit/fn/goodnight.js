


import { occupied } from "./indoor-camera.js";
import { notHouse } from "./house-openings.js";
import { listCard, say } from "./lang.js";
import { wantsCode } from "./code-rule.js";
import { ask } from "./style.js";
import { styleEl } from "../overview.js";
import { outsideLamps } from "./house-lamps.js";

const CSS = `.gnskylt{position:absolute;left:50%;top:38%;transform:translate(-50%,-50%);z-index:3;pointer-events:none;max-width:90%;
    padding:14px 24px;border-radius:var(--sg-r-stor,14px);background:var(--sg-yta);border:2px solid var(--sg-aktiv);color:var(--sg-text);font-size:clamp(22px,4.5vw,40px);font-weight:700;text-align:center;line-height:1.2}
  .gnskylt[hidden]{display:none}
  .godnatt .ovk button{min-height:44px;min-width:110px;font-size:var(--sg-fs)}`;
const MOON = `<svg class="ovi" viewBox="0 0 24 24" aria-hidden="true"><path d="M12.3 2a9.7 9.7 0 1 0 9.7 11.6A7.5 7.5 0 0 1 12.3 2"/></svg>`;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const LOCK_MS = 15000;   // a door lock on a weak radio needs several seconds to turn and to answer

/** The locks of the house that are unlocked and can be locked from here, or with code = true those that Home Assistant wants a code for. The car and the freezer are not the house, one that is jammed needs a hand, and one that somebody has hidden is left alone. */
export function unlockedNow(h, { picked, hidden = new Set(), code = false } = {}) {
  if (!h || !h.states) return []; const other = notHouse(h), R = h.entities || {}, own = Array.isArray(picked) && picked.length ? picked : null;
  return (own || Object.keys(h.states).filter((e) => { const r = R[e]; return !other.has(e) && !(r && (r.hidden || r.hidden_by || r.disabled_by)); }))
    .filter((e) => e.startsWith("lock.") && !hidden.has(e) && ["unlocked", "open"].includes((h.states[e] || {}).state) && wantsCode(h, e, "lock") === code);
}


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
  /** What Good night offers to lock, or with code = true what it only tells about. Nothing on a child's screen, back in time or without contact. */
  unlocked(code = false) {
    const k = this.k, C = k._control, ok = k._fn && k._fn.activeOnes && k._fn.activeOnes.get("everythingOk"); if (!C || this.kidRoom() || C.timeTravel() || (k._hass && (k._hass.connected === false || (k._hass.can && k._hass.can.control === false)))) return [];
    return unlockedNow(k._hass, { picked: (k._config || {}).read, hidden: new Set((ok && ok.g && ok.g.hiddenOnes) || []), code }).filter((e) => k.profileAllows(e) && !C.sourceInterlock(e) && !C.guestNo?.(e));
  },
  /** An unlocked door that wants a code is named, and nobody is told to sleep well over it. "" when there is none. */
  codeNote() { const e = this.unlocked(true); return e.length ? say(e.length === 1 ? "{a} is unlocked and wants a code. Lock it in Home Assistant." : "{a} are unlocked and want a code. Lock them in Home Assistant.", { a: listCard(this.k._hass, e.map((x) => this.k._name(x))) }) : ""; },
  /** Good night leaves the lamps outside alone, and says so when they are lit. "" when they are off, and on a child's screen. */
  outsideNote() {
    if (this.kidRoom()) return ""; const l = outsideLamps(this.k), n = l.filter((e) => this.k._on(e)).length;
    return n ? `${say("Outdoor lighting")}: ${say("{n} of {m} lit", { n, m: l.length })}.` : "";
  },
  /** Asked before the lights go out, while somebody is still there to answer. The lights are turned off whatever the answer is. */
  async askLock(e) {
    const k = this.k, a = listCard(k._hass, e.map((x) => k._name(x)));
    return await ask(k, { title: say(e.length === 1 ? "{a} is unlocked. Lock it?" : "{a} are unlocked. Lock them?", { a }), text: [say("Check that the door is closed. The lights turn off whatever you answer."), this.codeNote()].filter(Boolean).join(" "), ja: "Lock", no: "Not now" });
  },
  lock(e) {
    const k = this.k, is = (x) => ((((k._hassLive || k._hass).states || {})[x]) || {}).state === "locked";
    return Promise.all(e.map(async (x) => { if (await k._control.service("lock", "lock", x, undefined, { asked: true })) for (const end = Date.now() + LOCK_MS; !is(x) && Date.now() < end;) await wait(300); return is(x) ? "" : x; })).then((l) => l.filter(Boolean));
  },
  /** The last words. What did not lock is named, and then nothing is called well. */
  async lastWords(locking, done, id) {
    const note = () => this.codeNote(), and = (x, y) => (y ? `${x} ${y}` : x);
    if (!locking) return done && note() ? and(say("Done") + ".", note()) : done; this.draw(say("Waiting for the lock to answer.")); const left = await locking; if (id !== this.run) return "";
    return left.length ? and(say("{a} did not answer. Check that the door is locked.", { a: listCard(this.k._hass, left.map((e) => this.k._name(e))) }), note()) : note() ? and(say("Locked") + ".", note()) : say("Locked. Sleep well!");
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
    clearTimeout(this.silentT); if (isVisible && !this.running) this.silentT = setTimeout(() => { if (!this.running) { this.done = false; this.draw(); } }, left || (text && this.codeNote()) ? 60000 : 10000);
    const sp = this.k._controlPanel; if (sp && sp.el) sp.update();
  },
  async startUp() {
    if (this.running || this.asking) return;
    if (this.k._gaOn) { occupied(this.rad); return; }
    const k = this.k, id = ++this.run, open = this.unlocked(); let locking = null;
    if (open.length) {
      this.asking = true; let yes = false; try { yes = await this.askLock(open); } finally { this.asking = false; } if (id !== this.run) return;
      const now = new Set(this.unlocked()), goal = open.filter((e) => now.has(e));   // somebody may have locked it meanwhile
      if (yes === true && goal.length) locking = this.lock(goal);
    }
    const room = this.theRooms();
    if (!room.length) {
      if (!locking) {
        const note = this.codeNote(), out = this.outsideNote(), off = out ? say("Off indoors") + "." : say("Everything is already off.");
        this.draw(note || out ? [off, note, out].filter(Boolean).join(" ") : say(this.unlocked().length ? "Everything is already off." : "Everything is already off. Sleep well!")); return;
      }
      this.running = true; this.done = false; const text = await this.lastWords(locking, "", id); if (id !== this.run) return; this.done = true; this.end([text, this.outsideNote()].filter(Boolean).join(" ")); return;
    }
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
    const text = await this.lastWords(locking, say("Done. Sleep well!"), id); if (id !== this.run) return;
    if (!this.unlocked().length && !this.codeNote()) { this.showSign("Sleep well!"); await wait(2200); if (id !== this.run) return; }
    this.done = true; this.end([text, this.outsideNote()].filter(Boolean).join(" "));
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
    this.run++; this.end("Stopped. What is already turned off or locked stays so.");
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
