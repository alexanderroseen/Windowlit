// Home as a full picture: the house over the whole page, its edges fading into the page, and the cards on top of it. Fetched only where it is chosen (home-layout.js).
// On a wide screen there is one menu, the row under the house, and the cards can be put away. On a phone held upright the house goes from edge to edge and the cards follow below it.
// A phone lying down keeps the overview: there is no height for a picture with anything on top.
import { cardsShown, showCards } from "./home-layout.js";
import { menuWord } from "./dashboard-names.js";
import { icon } from "./icons.js";
import { esc } from "./text.js";
import { LivePicture } from "./live-picture.js";
import { t } from "./lang.js";

export const CSS = `
  .dash.one-menu nav{display:none}
  .home.full .house{background:none;border:0;border-radius:0;box-shadow:none}.home.full .house>*{--sg-r-stor:0px;--sg-soft:var(--d-bg)}
  .home.wide{--c:0px;--low:max(16px,var(--d-low));display:block;position:relative;padding:0;overflow:hidden}.home.wide.cards{--c:344px}
  .home.wide .left{height:100%;width:calc(100% - var(--c));box-sizing:border-box;padding:12px 16px var(--low)}.home.wide .house{margin:0 -16px;max-height:none}
  .home.wide:not(.cards) .time{padding-right:calc(38% + 8px)}.home.wide .modes button{flex:0 1 auto;max-width:none}
  .home.wide .right{position:absolute;z-index:2;top:16px;right:16px;bottom:var(--low);width:328px}.home.wide .right[hidden]{display:none}.home.wide .cam{flex:none;height:184px}.home.wide .tiles{flex-wrap:wrap}.home.wide .play{flex:1 0 100%}
  .home .chip{position:absolute;z-index:2;top:12px;right:16px;max-width:38%;min-height:48px;display:flex;align-items:center;gap:10px;padding:6px 16px;border:0;border-radius:14px;color:var(--d-text);font:inherit;font-weight:500;text-align:left}.home .chip span{min-width:0;overflow-wrap:break-word}
  .home .chip>.fine{color:var(--d-ok)}.home .chip>.alert{color:var(--d-alert)}
  .narrow .home.full .house{order:2;margin:0 -16px;height:min(calc(var(--d-w,390px)*1.2),calc(var(--d-h,800px)*.54))}.narrow .home.full :is(.modes,.clean){order:2}
`;

const CALM_MS = 8e3;
/** The signs with the temperatures lie on the furniture: they are there when somebody comes to the screen, and fade away once it has been left alone. A room where something is wrong keeps its sign (.hms), and so does a room that is zoomed in to. */
export function rest(view, on) {
  const k = view.house, wake = () => { clearTimeout(view.calmT); if (!view.house) return; view.house.removeAttribute("calm"); view.calmT = setTimeout(() => view.house && view.house.setAttribute("calm", ""), CALM_MS); };
  if (!on) { clearTimeout(view.calmT); view.calmT = null; if (k) k.removeAttribute("calm"); return; }
  if (!view.wake) { view.wake = () => { if (view.calmT) wake(); }; for (const n of ["pointerdown", "pointermove", "wheel", "keydown", "focusin"]) view.el.addEventListener(n, view.wake, { passive: true }); }
  if (!view.calmT) wake();
}
/** On a wide screen the picture comes alive (live-picture.js), where the screen can. Not on a phone: there it would cost battery and data for a small picture. */
function live(view, on) {
  const k = view.house; if (!k || view.card.preview) return; if (on && !k.live) { k.live = new LivePicture(); k.live.hass(view.card.hass); k._sig = ""; k._draw?.(); } if (k.live) k.live.show(on);
}
/** What stands on the page now. want: the full picture is chosen and there is a house to show. must: the cards may not be put away (no contact, or an alarm). */
export function shape(view, want, must) {
  const el = view.el, root = el.getRootNode(), d = root && root.querySelector ? root.querySelector(".dash") : null, is = (c) => !!d && d.classList.contains(c);
  const full = want && !is("low"), wide = full && !is("narrow"), cards = !wide || must || cardsShown(), left = view.$(".left"), right = view.$(".right");
  el.classList.toggle("full", full); el.classList.toggle("wide", wide); el.classList.toggle("cards", wide && cards); if (d) d.classList.toggle("one-menu", wide);
  const k = view.house; if (k && k.hasAttribute("soft") !== full) { k.toggleAttribute("soft", full); k._sig = ""; k._draw?.(); } right.hidden = !cards; rest(view, full);
  live(view, wide);
  // What stands below the house in the overview goes with the cards.
  const to = wide ? right : left, agenda = view.$(".agenda"), tiles = view.$(".tiles"); if (agenda.parentNode !== to) { if (wide) { right.insertBefore(agenda, view.$(".people")); right.insertBefore(tiles, view.$(".people")); } else left.append(agenda, tiles); }
  return { full, wide, cards, must };
}
/** Leaving Home: the other pages have the menu. */
export const leave = (view) => { rest(view, false); live(view, false); const root = view.el.getRootNode(); root?.querySelector?.(".dash")?.classList.remove("one-menu"); };
/** The end of the only menu: the cards, and what lies under More. */
export const menuEnd = (h, at, shut) => (at.must ? "" : `<button type="button" data-cards="${at.cards ? "" : "yes"}" aria-expanded="${at.cards}">${icon("rooms")}<span>${esc(t(h, at.cards ? "Hide cards" : "Show cards"))}</span></button>`) + (shut ? "" : `<button type="button" data-go="more">${icon("more")}<span>${esc(menuWord(h, "More"))}</span></button>`);
/** With the cards away one line still says how the home is. A press brings them back. */
export function chip(view, h, at, s) {
  let b = view.$(".chip"); if (!at.wide || at.cards) { if (b) b.remove(); return; }
  if (!b) { b = document.createElement("button"); b.type = "button"; b.className = "card chip"; b.dataset.cards = "yes"; view.el.append(b); }
  const lost = !!(view.card && view.card.lost), x = `${icon(s.urgent.length ? "warning" : lost ? "noSignal" : "trestle", { cls: s.urgent.some((r) => r.tone === "alert") ? "alert" : s.urgent.length || lost ? "" : "fine" })}<span role="status">${esc(lost ? t(h, "No connection to Home Assistant") : s.title)}</span><span class="sr">. ${esc(t(h, "Show cards"))}</span>`; if (b._x !== x) { b._x = x; b.innerHTML = x; }
}
/** The one who pressed keeps their place: the line is gone once the cards are there. */
export function toggle(view, on) { showCards(on); view.card.redraw(); view.$(".modes [data-cards]")?.focus(); }
