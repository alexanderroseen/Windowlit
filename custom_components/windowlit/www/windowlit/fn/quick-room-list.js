

import { icon } from "./icons.js";
import { esc } from "./text.js";
import { t, byName } from "./lang.js";
import { isOn, tiles } from "./quick-lamp-sheet.js";
import { areaOfEntity, areaOfRoom } from "./room-facts.js";
import { outdoorAreas } from "./room-areas.js";
import { thingIn } from "./name-words.js";
import { factText, fmtTemp } from "./quick-badges.js";
import { goalText, told } from "./home-units.js";

export const CSS = `
  .bild .zk button.lk{position:relative}.bild .zk .lk b{position:absolute;right:-4px;top:-4px;min-width:20px;height:20px;padding:0 4px;box-sizing:border-box;border-radius:10px;background:var(--sg-p-grafit-a92);color:var(--sg-p-grafit-100);border:1px solid var(--sg-kant);font:inherit;font-size:.75em;font-weight:var(--sg-vikt-fet,600);line-height:18px;text-align:center}
  .bild .zk button.lk.pa{background:var(--sg-p-barnsten-yta);border-color:var(--sg-tand-kant);color:#fff}
  .sk-ov{position:absolute;z-index:1;display:flex;gap:6px;pointer-events:none}
  .sk-ov .pl{display:inline-flex;align-items:center;gap:6px;min-height:28px;padding:2px 10px;border-radius:var(--sg-r-pill);background:var(--sg-p-grafit-a92);color:var(--sg-p-grafit-100);font-size:var(--sg-fs-s);font-weight:var(--sg-vikt-halv);line-height:1.3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}
  .sk-ov .pl .sg-i{--sg-ikon-storlek:16px;flex:none}.sk-ov .pl .tx{min-width:0;overflow:hidden;text-overflow:ellipsis}.sk-ov .pl.hm{flex:0 1 auto;min-width:0;box-sizing:border-box}
  @media (max-width:599px){.bild:not([data-a]) .sk-ov.top{flex-direction:column-reverse;align-items:flex-end}.bild:not([data-a]) .sk-ov.top .pl{flex:none}.bild:not([data-a]) .pl.tom{display:none}}
  .sk-ov.top{top:12px;left:150px;right:12px;justify-content:flex-end;flex-wrap:nowrap}
  .sk-ov.bot{left:12px;bottom:12px;right:72px;flex-wrap:wrap;align-items:flex-end}.sk-ov.bot .pl.vd{margin-left:auto}.bild:has(.vy) .sk-ov.bot{left:calc(28px + 9rem)}@media (max-width:599px){.bild:not([data-a]):has(.vy):has(.pl.lf) .sk-ov.bot{left:12px;flex-flow:column nowrap}.bild:not([data-a]):has(.vy) .sk-ov.bot .pl{max-width:calc(100% - 16px - 9rem)}.bild:not([data-a]):has(.vy) .sk-ov.bot .pl.lf{max-width:100%;margin-bottom:20px}}
  .bild[data-a] .sk-ov.top{top:66px;left:12px;justify-content:flex-start;align-items:flex-start}.bild[data-a] .pl.tom{display:none}.bild[data-a] .sk-ov .pl.vd{margin-left:0}
  .bild[data-a=column] .sk-ov.top{right:auto;width:min(11rem,34%);flex-direction:column}.bild[data-a=column] .sk-ov .pl.ev{flex:none;white-space:normal;border-radius:14px}
  .bild[data-a=rows] .sk-ov.top{right:46%;flex-wrap:wrap}.sk[data-l=image_only] .bild[data-a=rows] .vy{top:12px;bottom:auto;left:calc(20px + var(--ow,0px))}
  .sk:not([data-l=image_only]) .sk-ov{display:none}.sk-ov:empty{display:none}
  .els{flex:none;display:flex;align-items:center;gap:8px;padding:6px 12px;overflow-x:auto;overscroll-behavior-x:contain;scrollbar-width:thin;scrollbar-color:var(--sg-kant) transparent;font-size:var(--sg-fs-s)}.els:empty{display:none}
  .els>*{flex:none;white-space:nowrap}.els b{color:var(--sg-text-2);font-weight:var(--sg-vikt-halv)}.els i{font-style:normal;color:var(--sg-text-2);font-variant-numeric:tabular-nums}
  .els button{display:inline-flex;align-items:center;gap:6px;min-width:44px;min-height:44px;padding:0 14px;border-radius:var(--sg-r-pill);border:1px solid var(--sg-kant);background:var(--sg-kontroll);color:var(--sg-text);font:inherit;cursor:pointer}.els button:focus-visible{outline-offset:-3px}.els .sg-i{--sg-ikon-storlek:18px}
  .els button.lit{background:var(--sg-p-barnsten-yta);border-color:var(--sg-tand-kant)}:host([data-tema=bright]) .els button.lit{background:var(--sg-yta-3)}
  .ark .panel.lst{display:flex;flex-direction:column;overflow:hidden auto;max-height:min(70%,80vh)}.ark .lsc{overflow:auto;overscroll-behavior:contain;min-height:7rem;flex:1}
  .ark .gh{display:flex;width:100%;min-height:44px;margin-top:6px;text-align:left;justify-content:flex-start}.ark .gh b{flex:1;font-weight:var(--sg-vikt-halv)}
  .ark .gh .ch{width:8px;height:8px;border:solid currentColor;border-width:0 2px 2px 0;transform:rotate(-45deg);flex:none}.ark .gh[aria-expanded=true] .ch{transform:rotate(45deg)}
  .ark .gl[hidden]{display:none}.ark .gl .lampor{grid-template-columns:repeat(auto-fill,minmax(min(100%,9.5rem),1fr));gap:6px;margin:6px 0}.ark .gl .lb .lb-t{min-height:44px}
  .ark .bk{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-bottom:6px}.ark .bk span{flex:1;min-width:140px}
`;


// A switch among the lamps of a room is there because it is connected to a drawn lamp (room-lights.js). Home Assistant can show the same switch as a light as well ("Show as: Light"):
// then the light is the lamp, and it is counted once.
const made = new WeakMap(), sameName = (h, a, b) => { const n = (e) => String((h.states[e].attributes || {}).friendly_name || "").trim().toLowerCase(); return !!n(a) && n(a) === n(b); };
/** The light that Home Assistant shows this switch as, or the entity itself. */
export function asLight(h, e) {
  if (!String(e).startsWith("switch.") || !h.states[e]) return e;
  const same = "light." + e.slice(7), R = h.entities; if (h.states[same]) return same; if (!R) return e;
  if (!made.has(R)) made.set(R, Object.keys(R).filter((x) => x.startsWith("light.") && R[x].platform === "switch_as_x"));
  const device = (x) => (R[x] || {}).device_id || ""; return made.get(R).find((x) => h.states[x] && device(x) === device(e) && sameName(h, x, e)) || e;
}
/** The lamps in a list, each of them once. A list with only lights is given back as it is. */
export const lampsOnce = (h, list) => (list.some((e) => String(e).startsWith("switch.")) ? [...new Set(list.map((e) => asLight(h, e)))] : list);

export function roomRows(h, rooms) {
  return rooms.map((r) => { const L = lampsOnce(h, r.lights || []).filter((e) => h.states[e]); return { id: r.id, name: r.nameLabel, on: L.filter((e) => isOn(h.states[e])).length, total: L.length }; })
    .filter((r) => r.total > 0).sort((a, b) => (b.on > 0) - (a.on > 0) || b.on - a.on || byName(a.name, b.name));
}

export function counts(h, rooms) {
  const all = new Set(lampsOnce(h, rooms.flatMap((r) => r.lights || [])).filter((e) => h.states[e]));
  return { on: [...all].filter((e) => isOn(h.states[e])).length, total: all.size };
}
export const countWord = (h, n) => t(h, n === 1 ? "{n} light on" : "{n} lights on", { n });


export const lampLabel = (h, n) => `${t(h, "Lights in the house")}: ${countWord(h, n)}`;
export const lampButton = (h, n) => `<button type="button" class="lk${n ? " pa" : ""}" data-sheet="list" aria-label="${esc(lampLabel(h, n))}" title="${esc(t(h, "Lights in the house"))}">${icon("lightBulb")}<b aria-hidden="true">${n}</b></button>`;


export function listSheet(h, rooms, open, prev, ask, order, V = null, unfolded = null) {
  let rows = roomRows(h, rooms); const c = counts(h, rooms);
  if (order && order.length === rows.length && rows.every((r) => order.includes(r.id))) rows = order.map((id) => rows.find((r) => r.id === id));
  const grp = (r) => { const o = open.has(r.id), L = rooms.find((x) => x.id === r.id);
    return `<section class="grp"><button type="button" class="gh" data-sheet="grp" data-r="${esc(r.id)}" aria-expanded="${o}">${icon("lightBulb")}<b>${esc(t(h, o ? "{r} · {a} of {b} on" : "{r} · {n} lights", { r: r.name, a: r.on, b: r.total, n: r.total }))}</b><span class="ch" aria-hidden="true"></span></button><div class="gl" data-r="${esc(r.id)}"${o ? "" : " hidden"}>${tiles(h, lampsOnce(h, L.lights), L.nameLabel, prev(r.id), V && o ? V.rows(h, L) : null, unfolded)}</div></section>`; };
  return `<div class="panel lst"><div class="topp"><h3>${esc(t(h, "Lights in the house"))}</h3><span>${esc(t(h, "{a} of {b} on", { a: c.on, b: c.total }))}</span>${c.on > 1 ? `<button type="button" class="alloff" data-sheet="alloff">${icon("lightBulb")}${esc(t(h, "All off · {n} on", { n: c.on }))}</button>` : ""}<button type="button" class="stang" data-sheet="close">${icon("x")}${t(h, "Close")}</button></div>
    ${ask && c.on > 1 ? `<div class="bk" role="group" aria-label="${esc(t(h, "Turn off {n} lights?", { n: c.on }))}"><span>${esc(t(h, "Turn off {n} lights?", { n: c.on }))}</span><button type="button" class="prim" data-sheet="alloffyes">${esc(t(h, "Yes, turn off"))}</button><button type="button" data-sheet="alloffno">${esc(t(h, "Cancel"))}</button></div>` : ""}
    <div class="lsc">${rows.length ? rows.map(grp).join("") : `<p>${esc(t(h, "No lights"))}</p>`}</div></div>`;
}


const measures = (h, e) => e.startsWith("climate.") && !!h.states[e] && told((h.states[e].attributes || {}).current_temperature) !== null;
// A climate entity that keeps something else than a room warm or cold. A pool room is still a room.
const NOT_ROOM = "pool fridge water";
function ofRoom(h, e, inside, outside) {
  const r = (h.entities || {})[e], a = areaOfEntity(h, e), d = (r && (h.devices || {})[r.device_id]) || {};
  return !!a && !r.hidden && !r.entity_category && (inside ? inside.has(a) : !outside.has(a)) && ![r.translation_key, e, h.states[e].attributes.friendly_name, d.name, d.name_by_user].some((s) => s && thingIn(s, NOT_ROOM));
}
/** The thermostat of a room in the house, or "". rooms: the rooms of the picture; without them every area indoors counts. chosen: the card's own setting, which goes first. */
export function climateText(h, rooms, chosen) {
  const known = (rooms || []).filter((r) => r.id !== "outdoor" && r.id !== "ute").map((r) => ({ nameLabel: r.nameLabel, area_id: areaOfRoom(h, { area_id: r.area_id, light: r.lights }) }));
  const outside = new Set(outdoorAreas({ room: known }, h.areas)), inside = rooms && new Set(known.map((r) => r.area_id).filter((a) => a && !outside.has(a)));
  const e = chosen ? (measures(h, chosen) ? chosen : "") : Object.keys(h.states).find((k) => measures(h, k) && ofRoom(h, k, inside, outside));
  if (!e) return "";
  const s = h.states[e], f = (v) => String(Math.round(Number(v) * 10) / 10).replace(".", globalThis.sgD || ","), goal = s.state === "off" ? t(h, "off") : goalText(t, h, s, f);
  return `${f(s.attributes.current_temperature)}°` + (goal ? ` · ${goal}` : "");
}
const pill = (cls, ik, text) => (text ? `<span class="pl ${cls}">${ik ? icon(ik) : ""}<span class="tx">${esc(text)}</span></span>` : "");

// How many lights are on stands on the lamp button.
export const topRow = (h, home, ev = "") => ev + pill("hm", "crowd", home);

/** The rooms that the picture does not show, because their storey is cut away: a row below it, each with what its sign would have said. "" when all are shown. */
export function elsewhereRow(h, rooms, temps = true) {
  return (rooms || []).length ? `<b aria-hidden="true">${esc(t(h, "Other rooms"))}</b>${rooms.map((r) => { const said = [r.nameLabel, t(h, r.turnedOn ? "lit" : "off (light)"), ...factText(h, temps ? r : { ...r, temp: null })].join(", ");
    return `<button type="button" class="${r.turnedOn ? "lit" : "dark"}" data-else="${esc(r.id)}" data-f="e-${esc(r.id)}" aria-haspopup="dialog" aria-label="${esc(said)}">${r.turnedOn ? icon("lightBulb") : ""}<span>${esc(r.nameLabel)}</span>${temps && Number.isFinite(r.temp) ? `<i>${esc(fmtTemp(r.temp))}</i>` : ""}${r.open ? icon("door") : ""}</button>`; }).join("")}` : "";
}

export const bottomRow = (h, climate, weather) => pill("kl", "thermometer", climate) + pill("vd", "", weather);
