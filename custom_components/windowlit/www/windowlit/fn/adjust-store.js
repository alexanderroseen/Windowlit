// "Adjust light" in a home without the helper input_text.sg_justera (fn/adjust.js): what is chosen is kept in Windowlit's own storage. Every screen shows the same, also after a reload.
// Everybody in the home may save a key that begins with fam_ (SKRIV_REGLER in const.py). An account that may only look is refused, and then the choice stays on its own screen.
// Saved: { t: when the last scene was turned on, v: { "light.example": -20 } }. Another scene, and what was saved before it no longer counts.
export const ADJUST_KEY = "fam_adjusted_light";
const GATHER = 250, GIVE_UP = 10e3, AGAIN = 30e3;   // ms: between two savings when a slider is pulled; a storage that is silent; until it is tried again
const good = ([id, o]) => id.startsWith("light.") && Number.isInteger(o) && Math.abs(o) <= 50 && o % 10 === 0;
const since = (x, t) => (x && x.t === t && x.v && typeof x.v === "object" ? Object.entries(x.v).filter(good) : []);
const inTime = (p) => { let t; return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no(new Error("timeout")), GIVE_UP); })]).finally(() => clearTimeout(t)); };

export class AdjustStore {
  /** source(): a promise of where the card saves (datasource.js). newest(): when the last scene was turned on. changed(): other levels than before. failed(): it could not be saved, said once. */
  constructor(o) { Object.assign(this, o); this.saved = this.mine = null; this.heard = []; this.turn = 0; }
  open() {
    if (this.on) return; this.on = true; const turn = ++this.turn;
    this.source().then((s) => { if (turn === this.turn) this.end = s.follow(ADJUST_KEY, (v) => { if (turn === this.turn) this.hear(v); }); })
      .catch((e) => { console.warn("windowlit: the adjusted light", e); setTimeout(() => { if (turn === this.turn) { this.on = false; this.open(); } }, AGAIN)?.unref?.(); });
  }
  /** The card is not shown. What is about to be saved is saved all the same. */
  close() { this.on = false; this.turn++; this.end?.(); this.end = null; }
  hear(v) { this.heard.push(JSON.stringify(v)); this.saved = v; if (this.mine) this.later(); this.changed(); }
  /** { lamp: % from the scene } since the scene t: what is saved, and on top of it what this screen has not saved yet. */
  of(t) { const all = new Map([...since(this.saved, t), ...since(this.mine, t)]); return Object.fromEntries([...all].filter(([, o]) => o)); }
  put(t, v) { if (this.mine?.t !== t) this.mine = { t, v: {} }; Object.assign(this.mine.v, v); if (Date.now() - (this.at || 0) < GATHER) this.later(); else this.save(); }   // at once: the other screens count from it
  later(ms = GATHER) { clearTimeout(this.timer); this.timer = setTimeout(() => this.save(), ms); if (ms > GATHER) this.timer?.unref?.(); }
  /** Only the lamps of this screen are changed in what is saved now, so two screens at the same time keep both. Runs again when another one saved in between. */
  merge(now) {
    const mine = this.mine; this.sent = { ...mine, v: { ...mine?.v } };
    if (!mine || this.newest() !== mine.t) { this.mine = null; return { write: null }; }   // a scene has set the lamps since
    const v = Object.fromEntries([...new Map([...since(now, mine.t), ...Object.entries(mine.v)])].filter(([, o]) => o)), out = { t: mine.t, v };
    return { write: JSON.stringify(out) === JSON.stringify(now) ? null : out };
  }
  async save() {
    if (this.saving || !this.mine || this.refused) return;
    this.saving = true; this.at = Date.now(); this.heard = []; let wait = GATHER;
    try {
      const all = await inTime(Promise.all([this.source(), import("../datasource.js")]).then(([s, D]) => D.readAndWrite(s, ADJUST_KEY, (now) => this.merge(now))));
      if (!this.heard.includes(JSON.stringify(all))) this.saved = all;   // otherwise what was heard after it is newer
      if (this.mine && this.mine.t === this.sent.t) for (const [id, o] of Object.entries(this.sent.v)) if (this.mine.v[id] === o) delete this.mine.v[id];
      if (this.mine && !Object.keys(this.mine.v).length) this.mine = null;
      this.told = false; this.changed();
    } catch (e) {
      wait = AGAIN;
      if (/unauthor/i.test(String(e?.code || e?.message))) this.refused = true;   // the lamps themselves say no to such an account
      else { console.warn("windowlit: the adjusted light was not saved", e); if (!this.told) { this.told = true; this.failed(); } }
    }
    this.saving = false; if (this.mine && !this.refused && (this.on || wait === GATHER)) this.later(wait);
  }
}
