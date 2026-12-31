/* Who may change a choice, said in one way everywhere: one mark and one sentence. Nothing is decided here: Home Assistant says no by itself (store.py),
   and what holds for the whole home is only shown to somebody who may not change it, in words and never as a grey control alone.
   tests/who-may.test.mjs has the list of every choice, what it holds for and who may change it. */
import { esc } from "./text.js";
import { icon } from "./icons.js";
import { say } from "./lang.js";
import { guestOn, livePeople } from "./home-state.js";

export const MARK = "Administrator", ONLY = "Only an administrator can change this.";
export const WHO_CSS = `
  .whom{display:inline-flex;align-items:center;gap:4px;padding:1px 8px 1px 6px;border:1px solid var(--sg-kant);border-radius:999px;font-size:var(--sg-fs-s);font-weight:600;line-height:1.4;color:var(--sg-text-2);vertical-align:middle;white-space:nowrap}
  .whom svg{width:1rem;height:1rem;flex:none}
  .whor dl{margin:4px 0 0}.whor dt{font-weight:600;margin-top:6px}.whor dd{margin:0;color:var(--sg-text-2);overflow-wrap:anywhere}
`;
/** Beside the name of a choice that takes an administrator, for everybody. */
export const mark = () => `<span class="whom">${icon("read")}<span>${esc(say(MARK))}</span></span>`;
/** The one sentence, with the mark, for somebody who may not. */
export const only = () => `<p class="fnom whon">${mark()} <span>${esc(say(ONLY))}</span></p>`;
/** Choices that are shown but not changed here: [[name, how it is now]]. */
export const lockedRows = (heading, rows) => (rows.length ? `<fieldset class="whor"><legend><span>${esc(say(heading))}</span></legend>${only()}<dl>${rows.map(([name, now]) => `<dt>${esc(say(name))}</dt><dd>${esc(now)}</dd>`).join("")}</dl></fieldset>` : "");

/** Home Assistant, or the card before it, said that this account may not. */
export const isNo = (e) => /unauthor|only (an )?admin/i.test(String(e && (e.code || "")) + " " + String(e && (e.message || (e.code ? "" : e))));
/** What is said when a choice was not saved. */
export const notSaved = (e, other = "Could not save. Try again.") => say(isNo(e) ? ONLY : other);

/** May somebody at this screen choose for the screen itself what only the home could choose before? Not a child, a babysitter, a guest, a screen that only shows or a fixed panel on the wall. */
export function ownScreen(k) {
  const F = k._fn, h = k._hassLive || k._hass; if (F && ((F.limited && F.limited()) || (F.only && F.only()))) return false;
  const c = k._config || {}; if (c.panel === "wall" || c.modeKey === "wall" || /[?&]panel=vagg/.test(globalThis.location?.search || "")) return false;   // as the card itself decides
  if (!h?.states) return true;
  const { resident, ids } = livePeople(h);
  return resident || !guestOn(h.states, c, ids);
}
