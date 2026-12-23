// A new home: one row that tells the administrator what the card found in Home Assistant, with the way to the list where it is confirmed.
// It is shown until somebody presses it once, on any screen, and never in a home where the list has been answered.
import { styleEl } from "../overview.js";
import { t, itemList } from "./lang.js";
import { esc } from "./text.js";
import { button } from "./ui/ui.js";
import { icon } from "./icons.js";

export const FOUND_KEY = "sg_finds_shown";
const CSS = `
  .sgfynd{display:none}
  :host([data-design="2"]) .kort[data-lage=styr] .sgfynd{display:flex;align-items:center;gap:4px 8px;margin:0;padding:10px 14px;background:var(--sg-bakgrund);border-bottom:1px solid var(--sg-harlinje)}
  :host([data-design="2"]) .kort[data-lage=styr].sgmedark:not(.sgdator):not(.sgsida) .sgfynd{display:none}
  .sgfynd p{flex:1 1 0;min-width:0;margin:0;overflow-wrap:anywhere}.sgfynd .sg-knapp{flex:none;min-height:44px;min-width:44px}`;

/** What was found and not answered yet, in words, or "" when there is nothing to tell. */
export function foundText(h, findings) {
  const f = findings || {}, heat = f.heat || {}, role = (r) => ((heat.parts || []).find((p) => p.role === r) || {}).itemList || [];
  const n = role("thermometers").length, out = [];
  if (((f.energy || {}).parts || []).length) out.push(t(h, "energy"));
  if ((heat.sources || []).some((s) => s.sure)) out.push(t(h, "heating"));
  if (n) out.push(t(h, n === 1 ? "1 thermometer" : "{n} thermometers", { n }));
  return out.length ? t(h, "The card found {a}.", { a: itemList(h, out) }) : "";
}
/** A new home: nothing in the list has been answered, and nothing comes from a house file. */
export function isNew(k) {
  const F = k._fn, L = F && F.sysLib; if (!L || !F.sys || !k.isAdmin()) return false;
  return !L.MODULES.some((M) => ["ja", "no", "husfil"].includes(L.modeKey(k, F.sys, M.id)));
}
export async function start(k) {
  if (!isNew(k)) return null;
  const seen = await k._readOut(FOUND_KEY); if (seen) return null;   // no answer from the storage throws: then nothing is shown
  const text = foundText(k._hass, await k._fn.sysLib.propose(k._hass, k));
  return text && isNew(k) && k.isConnected ? show(k, text) : null;
}
export function show(k, text) {
  const before = k._controlPanel && k._controlPanel.el, h = k._hass; if (!before || !before.parentNode || k._foundRow) return k._foundRow || null;
  const el = k._foundRow = document.createElement("section"); el.className = "sgfynd"; el.setAttribute("aria-label", t(h, "Found in your home"));
  el.innerHTML = `<p>${esc(text)}</p>${button(t(h, "Have a look"), { small: true, attr: 'data-f="look"' })}<button type="button" class="sg-knapp spok small" data-f="close" aria-label="${esc(t(h, "Close"))}">${icon("x")}</button>`;
  el.append(styleEl(CSS)); before.before(el);
  el.addEventListener("click", (e) => {
    const b = e.target.closest("[data-f]"); if (!b) return;
    el.remove(); k._foundRow = null; k._writeTo(FOUND_KEY, { when: new Date().toISOString() }).catch((err) => console.warn("windowlit: the row about what was found", err));
    if (b.dataset.f === "look") k._setting.openUp("home"); else k._canvas.focus({ preventScroll: true });
  });
  return el;
}
