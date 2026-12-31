/* A drawing that is not saved yet is kept in this browser, so that a page that is loaded again or a screen that goes dark does not take it. It is gone when it is saved, or when somebody has said yes to throwing it away:
   not when it is old, when somebody else has saved, when the home could not be read, or when another drawing is begun beside it. Each time the tool is opened it writes in a place of its own (mine), so two tabs never write over each other.
   When the browser keeps nothing (storage turned off or full) it is kept in the page, and whoever draws is told.
   In the browser: the newest one, { id, base, plan, at, more }, and the others in it under "others". The demo page reads base and plan. */
import { isActive } from "./multi-house.js";
const page = new Map(), one = (d) => !!d && typeof d === "object" && typeof d.plan === "string";
let count = 0;
const newId = () => Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 7) + ++count;
export const keyOf = (house) => "windowlit-drawing" + (house ? "-" + house : "");   // each house has its own

/** The drafts of one house, for as long as the tool is open. house: the one the tool saves in, which stays the same when another tab changes house. */
export class Drafts {
  constructor(house = isActive(), store, now = Date.now) { Object.assign(this, { key: keyOf(house), store, now, mine: newId(), from: null }); }
  get box() { return this.store || globalThis.localStorage; }
  inBox() { try { const d = JSON.parse(this.box.getItem(this.key)); if (!one(d)) return []; const { others, ...first } = d; return [first, ...(Array.isArray(others) ? others.filter(one) : [])].map((x) => ({ ...x, id: x.id || "before", at: Number(x.at) || 0 })); } catch (e) { return []; } }
  /** All of them, the newest first. */
  all() { const L = new Map(); for (const d of [...this.inBox(), ...(page.get(this.key) || [])]) if (!L.has(d.id) || L.get(d.id).at < d.at) L.set(d.id, d); return [...L.values()].sort((a, b) => b.at - a.at); }
  /** False when the browser took nothing: what was there before is still there, and the page has the rest. */
  write(list) {
    try { if (list.length) { const [first, ...others] = list; this.box.setItem(this.key, JSON.stringify({ ...first, ...(others.length && { others }) })); } else this.box.removeItem(this.key); page.delete(this.key); return true; }
    catch (e) { if (list.length) page.set(this.key, list); else page.delete(this.key); return false; }
  }
  /** The drafts beside the one that is drawn here. The one it was begun from is the same drawing, unless another tab has gone on with that since. */
  beside() { return this.all().filter((d) => d.id !== this.mine && !(d.id === this.from?.id && d.at <= this.from.at)); }
  /** Keeps the drawing as it is now, once. */
  keep(base, plan, more) { const at = this.now(), rest = this.beside().filter((d) => d.plan !== plan); return this.write([{ id: this.mine, base, plan, at, ...(more && { more }) }, ...rest]); }
  /** One that somebody can go on with, or null. changed: something else has been saved since it was begun. */
  left(base) { const d = this.all().find((x) => x.id !== this.mine); return d ? { ...d, changed: d.base !== base } : null; }
  /** Somebody goes on with it. */
  goOn(d) { const { changed, ...own } = d; this.from = own; }
  /** It is saved, or somebody has said yes. plan: the text that was saved. */
  drop(plan) { const n = this.all().length, rest = this.beside().filter((d) => d.plan !== plan); this.from = null; if (rest.length !== n) this.write(rest); }
  throwAway(id) { this.write(this.all().filter((d) => d.id !== id)); }
  /** Everything was undone, back to what is saved: then there is nothing to keep, but a drawing that was taken up is put back as it was. */
  undone() { const { from } = this, rest = this.beside(); if (!from && rest.length === this.all().length) return; this.from = null; this.write(from && !rest.some((d) => d.id === from.id) ? [...rest, from].sort((a, b) => b.at - a.at) : rest); }
  /** Another drawing takes its place on the screen: this one is left as it is, and what comes gets a place of its own. */
  aside() { this.mine = newId(); this.from = null; }
}
