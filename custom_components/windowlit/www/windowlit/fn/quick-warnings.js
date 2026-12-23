

import { esc } from "./text.js";
import { t } from "./lang.js";
import { sinceTxt } from "./summary.js";
import { nameLabel } from "./home-status.js";
import { icon } from "./icons.js";
import { calm } from "./quick-model.js";

export const CSS = `
  .avvrad.lugn{background:var(--sg-yta-3);color:var(--sg-text)}.avvrad.lugn .sg-i{width:20px;height:20px;vertical-align:middle;color:var(--sg-tand)}
  .avvrad .avb,.sk li .sb{display:inline-flex;align-items:center;min-height:44px;margin:0;padding:0 6px;border:0;background:none;color:inherit;font:inherit;text-align:left;cursor:pointer;text-decoration:underline}
  .sk li .sb{display:block;flex:1;min-width:0;width:100%;padding:0;text-decoration:none}.avvrad .avb:focus-visible,.sk li .sb:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px}
  .ark .wl{list-style:none;margin:8px 0 0;padding:0;display:grid;gap:6px}.ark .wl li{margin:0}.ark .wl button{width:100%;min-height:56px;justify-content:flex-start;text-align:left;gap:10px}
  .ark .wl .rn{display:flex;flex-direction:column;line-height:1.2;flex:1;min-width:0}.ark .wl .rn b{overflow-wrap:anywhere}.ark .wl .pr{font-variant-numeric:tabular-nums;font-weight:var(--sg-vikt-halv)}
`;
export const warnable = (s) => (s.level === "alarm" || s.level === "warning") && !!(s.ents && s.ents.length);

export const stripHtml = (bl) => (calm(bl) ? icon("warning") : "") + bl.map((s) => (warnable(s) ? `<button type="button" class="avb" data-warn="${esc(s.id)}">${esc(s.text)}</button>` : `<span>${esc(s.text)}</span>`)).join(" · ");
const stateText = (h, e) => { const S = h.states[e], v = parseFloat(S.state); return S.attributes.device_class === "battery" && Number.isFinite(v) ? `${Math.round(v)} %` : h.formatEntityState ? h.formatEntityState(S) : S.state; };

export function warnSheet(h, s) {
  const ents = (s.ents || []).filter((e) => h.states[e]);
  return `<div class="panel lst"><div class="topp"><h3>${esc(s.text)}</h3><button type="button" class="stang" data-sheet="close">${t(h, "Close")}</button></div>
    <div class="lsc"><ul class="wl">${ents.map((e) => `<li><button type="button" data-sheet="more" data-e="${esc(e)}"><span class="rn"><b>${esc(nameLabel(h, e))}</b><small>${esc(sinceTxt(Date.parse(h.states[e].last_changed) || 0, Date.now(), h))}</small></span><span class="pr">${esc(stateText(h, e))}</span></button></li>`).join("")}</ul></div></div>`;
}
