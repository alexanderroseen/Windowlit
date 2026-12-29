// "6 sensors not responding" opened: which ones, in what room and for how long. The same ones that are counted (give.silent of all-ok.js). A press opens the sensor in Home Assistant.
import { esc, nameOn, styleEl } from "../overview.js";
import { say, byName } from "./lang.js";
import { areaOf } from "./area-of.js";
import { sinceTxt } from "./summary.js";
import { itemsIcon } from "./item-names.js";
import { icon } from "./icons.js";

const CSS = `
  .sgtyst ul{list-style:none;margin:6px 0 12px;padding:0 12px;border-radius:16px;background:var(--sg-yta-2)}.sgtyst li+li{border-top:1px solid var(--sg-harlinje)}
  .sgtyst li button{display:flex;align-items:center;gap:12px;box-sizing:border-box;width:100%;min-height:3.5rem!important;padding:6px 0!important;border:0!important;border-radius:var(--sg-r-data)!important;background:none!important;color:var(--sg-text)!important;font:inherit;text-align:start;cursor:pointer}
  .sgtyst li .sg-i{flex:none;color:var(--sg-text-2)}.sgtyst li span{flex:1;min-width:0;overflow-wrap:anywhere;font-weight:var(--sg-vikt-halv)}.sgtyst li small{display:block;margin-top:1px;font-size:var(--sg-fs-s);font-weight:400;color:var(--sg-text-2)}
  .sgtyst li button:hover b{text-decoration:underline;text-underline-offset:.2em}.sgtyst li b{font-weight:inherit}.sgtyst li button:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:-3px}
  .sgtyst p{margin:0;color:var(--sg-text-2)}`;

export function silentRows(h, ids, now = Date.now()) {
  return ids.filter((e) => h.states[e]).map((e) => ({ ent: e, name: nameOn(h, e), room: ((h.areas || {})[areaOf(h, e)] || {}).name || "", since: Date.parse(h.states[e].last_changed) || 0 })).sort((a, b) => byName(a.room || "\uffff", b.room || "\uffff") || byName(a.name, b.name))
    .map((x) => ({ ...x, sub: [x.room, x.since ? sinceTxt(x.since, now, h) : ""].filter(Boolean).join(" · ") }));
}
export function listHtml(k, rows) {
  if (!rows.length) return `<p>${esc(say("All sensors are responding now."))}</p>`;
  return `<ul>${rows.map((r) => `<li><button type="button" data-e="${esc(r.ent)}">${icon(itemsIcon(k, { ent: r.ent }) || "noSignal")}<span><b>${esc(r.name)}</b>${r.sub ? `<small>${esc(r.sub)}</small>` : ""}</span>${icon("pil-h")}</button></li>`).join("")}</ul>
    <p>${esc(say("Usually it is a flat battery, a device without power or an integration that has stopped. Press one to see it in Home Assistant."))}</p>`;
}
/** One sensor is opened at once: there is nothing to choose between. */
export async function openSilent(k, ids) {
  const h = k._hass; ids = (ids || []).filter((e) => h.states[e]); if (ids.length === 1) return k._moreInfo(ids[0]); if (!k._sheet) return;
  if (!k._silentCss) k.shadowRoot.append((k._silentCss = styleEl(CSS)));
  await k._sheet.openUp({ id: "silent", title: "Not responding", draw: (el) => { el.innerHTML = `<div class="sgtyst">${listHtml(k, silentRows(h, ids))}</div>`; el.onclick = (e) => { const b = e.target.closest("button[data-e]"); if (b) k._moreInfo(b.dataset.e); }; } });
}
