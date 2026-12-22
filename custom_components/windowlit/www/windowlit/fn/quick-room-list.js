

import { icon } from "./icons.js";
import { esc } from "./text.js";
import { t } from "./lang.js";
import { isOn, tiles } from "./quick-lamp-sheet.js";

export const CSS = `
  .bild .zk button.lk{position:relative}.bild .zk .lk b{position:absolute;right:-4px;top:-4px;min-width:20px;height:20px;padding:0 4px;box-sizing:border-box;border-radius:10px;background:var(--sg-p-grafit-a92);color:var(--sg-p-grafit-100);border:1px solid var(--sg-kant);font:inherit;font-size:.75em;font-weight:var(--sg-vikt-fet,600);line-height:18px;text-align:center}
  .bild .zk button.lk.pa{background:var(--sg-p-barnsten-yta);border-color:var(--sg-tand-kant);color:#fff}
  .sk-ov{position:absolute;z-index:1;display:flex;gap:6px;pointer-events:none}
  .sk-ov .pl{display:inline-flex;align-items:center;gap:6px;min-height:28px;padding:2px 10px;border-radius:var(--sg-r-pill);background:var(--sg-p-grafit-a92);color:var(--sg-p-grafit-100);font-size:var(--sg-fs-s);font-weight:var(--sg-vikt-halv);line-height:1.3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}
  .sk-ov .pl .sg-i{--sg-ikon-storlek:16px}
  .sk-ov.top{top:12px;left:150px;right:12px;justify-content:flex-end;flex-wrap:nowrap}
  .sk-ov.bot{left:12px;bottom:12px;right:72px;flex-wrap:wrap;align-items:flex-end}.sk-ov.bot .pl.vd{margin-left:auto}.bild:has(.vy) .sk-ov.bot{left:calc(28px + 9rem)}
  .bild[data-a] .sk-ov.top{top:66px;left:12px;justify-content:flex-start;align-items:flex-start}.bild[data-a] .pl.tom{display:none}.bild[data-a] .sk-ov .pl.vd{margin-left:0}
  .bild[data-a=column] .sk-ov.top{right:auto;width:min(11rem,34%);flex-direction:column}.bild[data-a=column] .sk-ov .pl.ev{flex:none;white-space:normal;border-radius:14px}
  .bild[data-a=rows] .sk-ov.top{right:46%;flex-wrap:wrap}.sk[data-l=image_only] .bild[data-a=rows] .vy{top:12px;bottom:auto;left:calc(20px + var(--ow,0px))}
  .sk:not([data-l=image_only]) .sk-ov{display:none}.sk-ov:empty{display:none}
  .ark .panel.lst{display:flex;flex-direction:column;overflow:hidden;max-height:min(70%,80vh)}.ark .lsc{overflow:auto;overscroll-behavior:contain;min-height:0;flex:1}
  .ark .gh{display:flex;width:100%;min-height:44px;margin-top:6px;text-align:left;justify-content:flex-start}.ark .gh b{flex:1;font-weight:var(--sg-vikt-halv)}
  .ark .gh .ch{width:8px;height:8px;border:solid currentColor;border-width:0 2px 2px 0;transform:rotate(-45deg);flex:none}.ark .gh[aria-expanded=true] .ch{transform:rotate(45deg)}
  .ark .gl[hidden]{display:none}.ark .gl .lampor{grid-template-columns:repeat(2,1fr);gap:6px;margin:6px 0}.sk.bred .ark .gl .lampor{grid-template-columns:repeat(3,1fr)}.ark .gl .lb .lb-t{min-height:44px}
  .ark .bk{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-bottom:6px}.ark .bk span{flex:1;min-width:140px}
`;


export function roomRows(h, rooms) {
  return rooms.map((r) => { const L = (r.lights || []).filter((e) => h.states[e]); return { id: r.id, name: r.nameLabel, on: L.filter((e) => isOn(h.states[e])).length, total: L.length }; })
    .filter((r) => r.total > 0).sort((a, b) => (b.on > 0) - (a.on > 0) || b.on - a.on || a.name.localeCompare(b.name));
}

export function counts(h, rooms) {
  const all = new Set(rooms.flatMap((r) => r.lights || []).filter((e) => h.states[e]));
  return { on: [...all].filter((e) => isOn(h.states[e])).length, total: all.size };
}
export const countWord = (h, n) => t(h, n === 1 ? "{n} light on" : "{n} lights on", { n });


export const lampLabel = (h, n) => `${t(h, "Lights in the house")}: ${countWord(h, n)}`;
export const lampButton = (h, n) => `<button type="button" class="lk${n ? " pa" : ""}" data-sheet="list" aria-label="${esc(lampLabel(h, n))}" title="${esc(t(h, "Lights in the house"))}">${icon("lightBulb")}<b aria-hidden="true">${n}</b></button>`;


export function listSheet(h, rooms, open, prev, ask, order) {
  let rows = roomRows(h, rooms); const c = counts(h, rooms);
  if (order && order.length === rows.length && rows.every((r) => order.includes(r.id))) rows = order.map((id) => rows.find((r) => r.id === id));
  const grp = (r) => { const o = open.has(r.id), L = rooms.find((x) => x.id === r.id);
    return `<section class="grp"><button type="button" class="gh" data-sheet="grp" data-r="${esc(r.id)}" aria-expanded="${o}">${icon("lightBulb")}<b>${esc(t(h, o ? "{r} · {a} of {b} on" : "{r} · {n} lights", { r: r.name, a: r.on, b: r.total, n: r.total }))}</b><span class="ch" aria-hidden="true"></span></button><div class="gl" data-r="${esc(r.id)}"${o ? "" : " hidden"}>${tiles(h, L.lights, L.nameLabel, prev(r.id))}</div></section>`; };
  return `<div class="panel lst"><div class="topp"><h3>${esc(t(h, "Lights in the house"))}</h3><span>${esc(t(h, "{a} of {b} on", { a: c.on, b: c.total }))}</span>${c.on > 1 ? `<button type="button" class="alloff" data-sheet="alloff">${icon("lightBulb")}${esc(t(h, "All off · {n} on", { n: c.on }))}</button>` : ""}<button type="button" class="stang" data-sheet="close">${icon("x")}${t(h, "Close")}</button></div>
    ${ask && c.on > 1 ? `<div class="bk" role="group" aria-label="${esc(t(h, "Turn off {n} lights?", { n: c.on }))}"><span>${esc(t(h, "Turn off {n} lights?", { n: c.on }))}</span><button type="button" class="prim" data-sheet="alloffyes">${esc(t(h, "Yes, turn off"))}</button><button type="button" data-sheet="alloffno">${esc(t(h, "Cancel"))}</button></div>` : ""}
    <div class="lsc">${rows.length ? rows.map(grp).join("") : `<p>${esc(t(h, "No lights"))}</p>`}</div></div>`;
}


export function climateText(h) {
  const e = Object.keys(h.states).find((k) => k.startsWith("climate.") && h.states[k].attributes && Number.isFinite(Number(h.states[k].attributes.current_temperature)));
  if (!e) return "";
  const a = h.states[e].attributes, f = (v) => String(Math.round(Number(v) * 10) / 10).replace(".", ","), goal = Number(a.temperature);
  return `${f(a.current_temperature)}°` + (Number.isFinite(goal) ? ` · ${t(h, a.hvac_action === "heating" ? "heating to {m}°" : "target {m}°", { m: f(goal) })}` : "");
}
const pill = (cls, ik, text) => (text ? `<span class="pl ${cls}">${ik ? icon(ik) : ""}${esc(text)}</span>` : "");

// How many lights are on stands on the lamp button.
export const topRow = (h, home, ev = "") => ev + pill("hm", "crowd", home);

export const bottomRow = (h, climate, weather) => pill("kl", "thermometer", climate) + pill("vd", "", weather);
