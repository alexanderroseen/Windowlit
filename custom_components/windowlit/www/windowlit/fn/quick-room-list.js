

import { icon } from "./icons.js";
import { esc } from "./text.js";
import { t } from "./lang.js";
import { isOn } from "./quick-lamp-sheet.js";

export const CSS = `
  .bild .zk button.lk{position:relative}.bild .zk .lk b{position:absolute;right:-4px;top:-4px;min-width:20px;height:20px;padding:0 4px;box-sizing:border-box;border-radius:10px;background:var(--sg-p-grafit-a92);color:var(--sg-p-grafit-100);border:1px solid var(--sg-kant);font:inherit;font-size:.75em;font-weight:var(--sg-vikt-fet,600);line-height:18px;text-align:center}
  .bild .zk button.lk.pa{background:var(--sg-p-barnsten-yta);border-color:var(--sg-tand-kant)}
  .sk-ov{position:absolute;z-index:1;display:flex;gap:6px;pointer-events:none}
  .sk-ov .pl{display:inline-flex;align-items:center;gap:6px;min-height:28px;padding:2px 10px;border-radius:var(--sg-r-pill);background:var(--sg-p-grafit-a92);color:var(--sg-p-grafit-100);font-size:var(--sg-fs-s);font-weight:var(--sg-vikt-halv);line-height:1.3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}
  .sk-ov .pl .sg-i{--sg-ikon-storlek:16px}
  .sk-ov.top{top:12px;left:150px;right:12px;justify-content:flex-end;flex-wrap:nowrap}
  .sk-ov.bot{left:12px;bottom:12px;right:72px;flex-wrap:wrap;align-items:flex-end}.sk-ov.bot .pl.vd{margin-left:auto}
  .sk:not([data-l=image_only]) .sk-ov{display:none}.sk-ov:empty{display:none}
  .ark .lista{list-style:none;margin:8px 0 0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:8px}
  .ark .lista li{margin:0}.ark .lista button{width:100%;min-height:56px;justify-content:flex-start;text-align:left;gap:10px}
  .ark .lista button.pa{background:var(--sg-p-barnsten-yta);border-color:var(--sg-tand-kant)}
  .ark .lista .rn{display:flex;flex-direction:column;line-height:1.2;flex:1;min-width:0}.ark .lista .rn b{overflow-wrap:anywhere}.ark .lista .rn small{opacity:.9}
  .ark .lista .pr{font-variant-numeric:tabular-nums;font-weight:var(--sg-vikt-halv)}
  .ark .knappar .alloff{grid-column:auto;min-width:44px;padding:0 14px;color:var(--sg-text)}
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

export function listSheet(h, rooms) {
  const rows = roomRows(h, rooms), c = counts(h, rooms);
  return `<div class="panel"><div class="topp"><h3>${esc(t(h, "Lights in the house"))}</h3><span>${esc(t(h, "{a} of {b} on", { a: c.on, b: c.total }))}</span><button type="button" class="stang" data-sheet="close">${icon("x")}${t(h, "Close")}</button></div>
    ${c.on ? `<div class="knappar"><button type="button" class="alloff" data-alloff="1">${icon("lightBulb")}${esc(t(h, "All off · {n} on", { n: c.on }))}</button></div>` : ""}
    ${rows.length ? `<ul class="lista">${rows.map((r) => `<li><button type="button" data-sheet="room" data-r="${esc(r.id)}" class="${r.on ? "pa" : ""}" aria-label="${esc(`${r.name}: ${t(h, "{a} of {b} on", { a: r.on, b: r.total })}`)}">${icon("lightBulb")}<span class="rn"><b>${esc(r.name)}</b><small>${esc(r.on ? t(h, "Turn on") : t(h, "Off"))}</small></span><span class="pr">${r.on}/${r.total}</span></button></li>`).join("")}</ul>` : `<p>${esc(t(h, "No lights"))}</p>`}</div>`;
}

export function climateText(h) {
  const e = Object.keys(h.states).find((k) => k.startsWith("climate.") && h.states[k].attributes && Number.isFinite(Number(h.states[k].attributes.current_temperature)));
  if (!e) return "";
  const a = h.states[e].attributes, f = (v) => String(Math.round(Number(v) * 10) / 10).replace(".", ","), goal = Number(a.temperature);
  return `${f(a.current_temperature)}°` + (Number.isFinite(goal) ? ` · ${t(h, a.hvac_action === "heating" ? "heating to {m}°" : "target {m}°", { m: f(goal) })}` : "");
}
const pill = (cls, ik, text) => (text ? `<span class="pl ${cls}">${ik ? icon(ik) : ""}${esc(text)}</span>` : "");

export const topRow = (h, home, n, ev = "") => ev + pill("hm", "crowd", home) + pill("lp", "lightBulb", countWord(h, n));

export const bottomRow = (h, climate, weather) => pill("kl", "thermometer", climate) + pill("vd", "", weather);
