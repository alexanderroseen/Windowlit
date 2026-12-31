/** The row of a lamp, or of all the lamps in a room, the same wherever it is seen: the Control panel and the room in 3D, the room sheet, Home with Rooms and Lighting, and the lists of the quick card.
 *  The name first, then how bright it is, and last the switch. A tap on the switch turns it on or off, everywhere. What a tap on the name does, and what is sent, belongs to each view:
 *  a view gives its own data attributes, and hears the taps itself. A lamp that cannot be controlled says why and has no switch.
 *    levelWord(h, on, pct, dim, word)   "40 %", "On" or "Off", or the word for a lamp that does not answer
 *    lampLevel(h, e) / roomWord(h, l, on)   the same for one lamp in Home Assistant, and for a list of them: the brightest one
 *    lampSwitch(on, attr, label)        the switch
 *    lampRow({...})                     the row
 *    lampButton({...})                  the row where all of it is the switch, for a list with a button of its own at the end
 *    rowCss(root, colours)              how it looks */
import { icon } from "./icons.js";
import { esc } from "./text.js";
import { t } from "./lang.js";

export const TOUCH = 44;   // pixels, both ways, for the switch and for the name

export const isOn = (S) => !!S && S.state === "on";
export const canDim = (S) => !!S && !(S.attributes.supported_color_modes || []).every((m) => m === "onoff");
export const pctOf = (S) => (isOn(S) ? Math.max(1, Math.min(100, Math.round((Number(S.attributes.brightness) || 255) / 2.55))) : 0);

export const levelWord = (h, on, pct = 0, dim = false, word = "") => word || (!on ? t(h, "Off (light)") : dim && pct > 0 ? `${pct} %` : t(h, "On (light)"));
export function lampLevel(h, e) { const S = h.states[e], s = S && S.state; return !s || s === "unavailable" ? t(h, "Not responding") : s === "unknown" ? t(h, "Unknown state") : levelWord(h, isOn(S), pctOf(S), canDim(S)); }
/** on: what the switch shows, which may be ahead of the lamps. */
export function roomWord(h, list, on = list.some((e) => isOn(h.states[e]))) { const p = Math.max(0, ...list.map((e) => h.states[e]).filter((S) => isOn(S) && canDim(S)).map(pctOf)); return levelWord(h, on, p, p > 0); }

/** busy: the lamp has not answered yet. off: nothing can be sent just now. */
export const lampSwitch = (on, attr, label, { busy = false, off = false } = {}) => `<button type="button" class="sw" role="switch" ${attr} aria-checked="${!!on}" aria-label="${esc(label)}"${busy ? ' aria-busy="true"' : ""}${off ? ' aria-disabled="true"' : ""}><i></i></button>`;

/** name and note are markup, level is text. lead: the picture in front. open: the attributes of a button round the picture, the name and the level, when a tap there opens or unfolds something. arrow: stands last in it.
 *  more: a button between the level and the switch. area, inside: the attributes of that part when it is no button but listens itself, and what lies in it behind the text. */
export function lampRow({ on = false, lead = icon("lightBulb"), name, note = "", level = "", open = "", area = "", inside = "", arrow = "", more = "", sw = "" }) {
  const text = `${inside}${lead}<span class="n"><b>${name}</b>${note ? `<small>${note}</small>` : ""}</span>${level ? `<span class="v">${esc(level)}</span>` : ""}${arrow}`;
  return `<div class="ln${on ? " on" : ""}">${area ? `<div ${area}>${text}</div>` : open ? `<button type="button" class="to" ${open}>${text}</button>` : text}${more}${sw}</div>`;
}
/** attr: the attributes of the button. lamp: false for something else that is turned on and off, which is not amber. */
export const lampButton = ({ on = false, name, level, attr, lamp = true }) => `<button type="button" class="sg-brytare${lamp ? " ljus" : ""}" role="switch" aria-checked="${!!on}" ${attr}><span class="sg-br-namn">${esc(name)}</span><span class="sg-br-lage">${esc(level)}</span><span class="sg-br-spar" aria-hidden="true"></span></button>`;

/** The track with its knob. knob: where the knob is drawn (a pseudo-element). */
export const trackCss = (track, on, { edge, lit, card }) => `
  ${track}{position:relative;display:block;flex:none;width:52px;height:30px;box-sizing:border-box;border-radius:15px;border:2px solid ${edge};background:transparent}${track}::after{content:"";position:absolute;left:4px;top:4px;width:18px;height:18px;border-radius:50%;background:${edge}}
  ${on}{background:${lit};border-color:${lit}}${on}::after{left:26px;background:${card}}
  @media (prefers-reduced-motion:no-preference){${track}::after{transition:left .15s ease-out}}`;
/** root: a selector that stands before every rule. The colours are the view's own: dim for quiet text, lit for a lit lamp, edge for the ring of the switch, card for what lies behind the row. */
export const rowCss = (root, { dim, lit, edge, card }) => `
  ${root} .ln{display:flex;flex-wrap:wrap;align-items:center;gap:0 12px;min-height:${TOUCH}px}${root} .ln>.sg-i{color:${dim}}${root} .ln.on>.sg-i{color:${lit}}${root} .ln .to>.sg-i{flex:none;color:${dim}}${root} .ln.on .to>.sg-i:not(.go){color:${lit}}
  ${root} .ln .n{flex:1;min-width:min-content;max-width:calc(100% - 34px)}${root} .ln b{display:block;font-weight:500;overflow-wrap:break-word}${root} .ln small{display:block;font-size:.9375rem;color:${dim}}
  ${root} .ln .v{flex:none;max-width:100%;margin-left:auto;font-size:.9375rem;color:${dim};font-variant-numeric:tabular-nums;text-align:right}
  ${root} .ln .to{flex:1;min-width:min-content;max-width:100%;min-height:${TOUCH}px;display:flex;flex-wrap:wrap;align-items:center;justify-content:flex-start;gap:0 12px;padding:0;border:0;background:none;color:inherit;font:inherit;text-align:left;cursor:pointer}
  ${root} .ln .sw{flex:none;width:52px;min-width:52px;height:${TOUCH}px;min-height:${TOUCH}px;margin-left:auto;padding:0;border:0;background:none;display:flex;align-items:center;cursor:pointer}${trackCss(`${root} .ln .sw>i`, `${root} .ln .sw[aria-checked=true] i`, { edge, lit, card })}`;
/** The colours of the dashboard, and those of the quick card and the 3D card. */
export const DASH = { dim: "var(--d-dim)", lit: "var(--d-lit)", edge: "var(--d-edge)", card: "var(--d-card)" }, CARD = { dim: "var(--sg-text-2)", lit: "var(--sg-tand-kant)", edge: "var(--sg-text)", card: "var(--sg-yta-1)" };
