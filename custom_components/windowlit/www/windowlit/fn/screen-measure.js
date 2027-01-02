// How well the screens of the home manage the house: an administrator starts it once, every screen that shows the house measures itself for a day and leaves
// a few numbers in Home Assistant. A tablet on a wall is measured where it hangs, in the use it really has. Only numbers: no names, rooms or states.
import { denHasTheDisplay } from "../functions.js";
import { readAndWrite } from "../datasource.js";

/** RUN: { t, until }, only an administrator can write it. RESULT: { [screen]: report }, any account can, as a wall tablet often has one of its own. */
export const RUN = "sg_screen_measure", RESULT = "fam_screens";
export const DAY_MS = 864e5, MAX_SCREENS = 20;
const FIRST_MS = 60e3, SAVE_MS = 15 * 60e3, BEAT = 500, ASLEEP = 30e3, STARTS = 8;
export const isOn = (run, now = Date.now()) => !!run && Number.isFinite(run.t) && run.until > now && run.until - now <= DAY_MS + 60e3;

const empty = () => ({ parts: {}, starts: [], lost: 0, busy: { ms: 0, late: 0, worst: 0 }, mem: null });
/** What was measured since the last time, put on what is saved: a page that is loaded again, or two tabs, go on with the same numbers. */
export function add(saved, run, d, about) {
  const old = saved && saved.run === run ? saved : { run, ...empty() }, parts = { ...old.parts }, b = old.busy;
  for (const [k, p] of Object.entries(d.parts)) { const o = parts[k] || { n: 0, ms: 0, cpu: 0 }; parts[k] = { n: o.n + p.n, ms: Math.round(o.ms + p.ms), cpu: Math.round(o.cpu + p.cpu) }; }
  return { ...about, run, parts, starts: [...old.starts, ...d.starts].slice(-STARTS), lost: old.lost + d.lost,
    busy: { ms: Math.round(b.ms + d.busy.ms), late: Math.round(b.late + d.busy.late), worst: Math.round(Math.max(b.worst, d.busy.worst)) },
    mem: d.mem ? { first: old.mem?.first || d.mem, last: d.mem } : old.mem };
}
/** The screens that were heard from last stay. */
export const fewest = (all) => Object.fromEntries(Object.entries(all).filter(([, r]) => r && typeof r === "object").sort((a, b) => (b[1].at || 0) - (a[1].at || 0)).slice(0, MAX_SCREENS));

export class Meter {
  constructor(clock = () => performance.now()) { this.clock = clock; this.d = empty(); this.last = new WeakMap(); this.seen = new WeakSet(); this.cards = new Set(); }
  /** After each picture. follows: it came right after another one, and was not drawn because something changed. */
  frame(k, now, follows) {
    const idle = !!k._rest?.idling, part = `${idle ? "saver" : k._touch ? "turn" : "house"}.${k._q}`, was = this.last.get(k), gap = was ? now - was.now : 0;
    this.last.set(k, { now, part });
    if (!was || was.part !== part || gap <= 0 || gap > 1000 || !(follows || idle)) return;   // the screensaver draws with pauses, so there the pauses count
    const p = this.d.parts[part] ||= { n: 0, ms: 0, cpu: 0 }; p.n++; p.ms += gap; p.cpu += this.clock() - now;
  }
  /** The snow of the screensaver draws by itself (idle-snow.js). Here cpu is the time the flakes have stood still. thread: of its own (apart) or that of the page. */
  flakes(thread, { n, ms, late }) { if (!(n > 0 && ms > 0 && ms < ASLEEP)) return; const p = this.d.parts["flakes." + thread] ||= { n: 0, ms: 0, cpu: 0 }; p.n += n; p.ms += ms; p.cpu += late; }
  opened(k) {
    if (!k._readyMs || this.seen.has(k)) return; this.seen.add(k);
    const at = (name, ms) => (ms > 0 ? { [name]: Math.round(ms) } : {});
    this.d.starts.push({ ms: Math.round(k._readyMs), q: k._q || "", ...at("house", k._houseMs), ...at("built", k._builtMs) });   // ms from the start: the home is read, it stands built, everything is there
  }
  lostGraphics() { this.d.lost++; }
  /** A timer that comes late says how long the page was busy with something else. Works in every browser. */
  beat() {
    const now = this.clock(), gap = now - (this.beatAt ?? now), hidden = globalThis.document?.hidden; this.beatAt = hidden ? undefined : now;
    if (hidden || gap <= 0 || gap > ASLEEP) return;
    const late = Math.max(0, gap - BEAT), b = this.d.busy; b.ms += gap; b.late += late; b.worst = Math.max(b.worst, late);
  }
  take() {
    for (const k of this.cards) { const m = k._renderer?.info?.memory; if (m) this.d.mem = { geo: m.geometries, tex: m.textures }; }
    const d = this.d; this.d = empty(); return d;
  }
  /** It could not be saved: it is counted the next time. */
  giveBack(d) { const now = this.d, r = add({ run: 0, ...d }, 0, now, {}); this.d = { parts: r.parts, starts: r.starts, lost: r.lost, busy: r.busy, mem: now.mem || d.mem }; }
}

let one = null;   // one for the page, however many cards it has
const about = () => ({ at: Date.now(), px: [Math.round(screen.width), Math.round(screen.height), Math.round((globalThis.devicePixelRatio || 1) * 100) / 100], v: /windowlit_v\/([\w.-]{1,40})\//.exec(import.meta.url)?.[1] || "" });

function begin(run, source) {
  const m = new Meter(), id = denHasTheDisplay().id; let saving = null;
  const save = () => (saving ||= (async () => {
    const d = m.take();
    try { await readAndWrite(m.source, RESULT, (v) => ({ write: fewest({ ...v, [id]: add(v[id], run.t, d, about()) }) })); } catch (e) { m.giveBack(d); console.warn("sg-hus-3d: the measurement was not saved, it is tried again", e); }
  })().finally(() => { saving = null; }));
  const turn = async () => {
    const now = await m.source.readOut(RUN).catch(() => run);   // also without a card on the page, for example on Home
    if (one !== m) return; await save(); if (!isOn(now) || now.t !== run.t) end();
  };
  const beat = setInterval(() => m.beat(), BEAT), first = setTimeout(turn, FIRST_MS), every = setInterval(turn, SAVE_MS);
  const end = () => { clearInterval(beat); clearTimeout(first); clearInterval(every); for (const k of m.cards) k._meter = null; if (one === m) one = null; };
  Object.assign(m, { run: run.t, source, save, end }); return (one = m);
}
/** A card is on the page and the home is being measured. Gives back what lets the card go; the page goes on being measured. */
export function join(k, run, source) {
  if (one && one.run !== run.t) one.end();
  const m = one || begin(run, source); m.source = source; m.cards.add(k); k._meter = m; m.opened(k);
  return () => { m.cards.delete(k); if (k._meter === m) k._meter = null; };
}
/** Somebody stopped it: what is measured is saved. */
export const halt = async () => { const m = one; if (!m) return; one = null; await m.save(); m.end(); };
