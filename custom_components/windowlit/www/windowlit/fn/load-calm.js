// While the house loads, each file that arrives wants a new picture and each new state from Home Assistant wants everything counted again.
// On a phone those took a third of the start. Until the load is over the picture is drawn with pauses that follow what a picture costs, and the states come in bunches.
// The graphics card gets to know the new surfaces before they are drawn, so that it can work beside us instead of being waited for.
// Whoever turns the house meanwhile gets every picture.
const SHARE = 4, REST = [100, 1000], BUNCH = 1200, HAND = 1500, LONGEST = 60000, CARD = 3000, LOOK = 30;   // pause in picture times, ms, ms between states, ms after the finger, the load never counts as longer than this, the longest wait for the graphics card, and how often it is asked

export class LoadCalm {
  constructor(k, clock = () => performance.now()) { this.k = k; this.clock = clock; this.until = clock() + LONGEST; this.next = this.free = 0; this.told = -Infinity; }

  on() { return !this.done && this.clock() < this.until; }

  /** true = not now; the picture is drawn when the pause is over */
  hold() {
    const k = this.k, now = this.clock(); if (!this.on()) return false;
    if (k._touch) this.free = now + HAND;
    if (now < this.free || k._anim || k._cctv || k._raf) return false;
    if (this.asked) return true;   // the graphics card is at it
    if (now >= this.next) return false;
    this.drawT ||= setTimeout(() => { this.drawT = 0; k._drawNow(); }, this.next - now);
    return true;
  }
  /** true = there were surfaces the graphics card has never seen: the picture is drawn when it is ready for them */
  prepare() {
    const k = this.k, now = this.clock(); if (!this.on() || this.known || now < this.free) return (this.known = false);
    const r = k._renderer, scen = k._scen; const into = k._composer ? k._composer.readBuffer : null; if (!r?.compile || !r.properties || !scen || into === undefined) return false;   // with effects on top the house is drawn into a picture of theirs first, and that takes other programs than the screen
    const fresh = []; scen.traverseVisible((o) => {
      if (o.material && [].concat(o.material).some((m) => m.visible && !r.properties.get(m).currentProgram)) fresh.push(o);
    });
    if (!fresh.length) return false;
    const some = { traverse: (f) => fresh.forEach(f), traverseVisible() {} };
    let l; const was = into && r.getRenderTarget();
    try { if (into) r.setRenderTarget(into); l = [...r.compile(some, k._cam, scen)]; } catch (e) { return false; } finally { if (into) r.setRenderTarget(was); }
    const look = () => {
      if (this.done) return;
      if (this.clock() - now < CARD && l.some((m) => r.properties.get(m).currentProgram?.isReady() === false)) { this.asked = setTimeout(look, LOOK); return; }
      this.asked = 0; this.known = true; k._drawNow();
    };
    this.asked = setTimeout(look, LOOK); return true;
  }
  /** Draws at once, with everything that is known now. Settled when it is done, or when none is coming: a page in the background draws nothing. */
  picture(most = CARD) {
    const p = new Promise((ok) => { const t = setTimeout(ok, most); (this.seen ||= []).push(() => { clearTimeout(t); ok(); }); });
    this.next = 0; this.k._drawNow(); return p;   // somebody waits for this one: no pause before it
  }
  tell() { const l = this.seen; this.seen = null; l?.forEach((f) => f()); }
  drawn(from) { this.tell(); const now = this.clock(); this.next = now + Math.min(REST[1], Math.max(REST[0], (now - from) * SHARE)); }

  /** true = the states wait for the next bunch; the newest ones win */
  later(h) {
    const k = this.k, now = this.clock(); if (!this.on() || this.giving) return false;
    if (this.stateT) { if (h !== k._hassLive) this.states = h; return true; }   // the card asks again with the ones it has: the newer ones stay
    if (now - this.told >= BUNCH) { this.told = now; return false; }
    this.states = h; this.stateT = setTimeout(() => this.give(), BUNCH - (now - this.told));
    return true;
  }
  give() {
    clearTimeout(this.stateT); this.stateT = 0; const h = this.states; this.states = null; if (!h) return;
    this.told = this.clock(); this.giving = true; try { this.k.hass = h; } finally { this.giving = false; }
  }

  end() { if (this.done) return; this.give(); this.stop(); }
  stop() { this.done = true; this.tell(); clearTimeout(this.drawT); clearTimeout(this.stateT); clearTimeout(this.asked); this.drawT = this.stateT = this.asked = 0; this.states = null; }
}
