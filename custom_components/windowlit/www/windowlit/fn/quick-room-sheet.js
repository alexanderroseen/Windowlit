// The room sheet with the picture first: the room as it looks right now with a dot on every lamp, and right below it the list with all of them.
// The list is complete; the picture is a shortcut into it. Chosen in the quick card with image: { room_sheet: picture }.
//   size(vw, vh)                 how large the sheet and its picture are on this screen
//   crop(poly, fa, W, H)         the part of the house picture that fills the picture area, with the room in the middle
//   cluster(points, min)         lamps that are too close to press one by one become one dot with a number
//   sheet(h, room, state, pic)   the markup; state is remembered by the card: { sel, dim, order, msg, bad, maps }
import { drop } from "./room-picture.js";
import { icon } from "./icons.js";
import { esc, nameOnce, stateWord } from "./text.js";
import { t, loc } from "./lang.js";
import { canControl } from "./quick-model.js";
import { isOn, canDim, pctOf, lampName, sortLamps, unfold, restButton, REST } from "./quick-lamp-sheet.js";
import { asLight, lampsOnce } from "./quick-room-list.js";
import { units, choiceHtml, CSS as VIEW_CSS } from "./lamp-view.js";
import { roomFacts, areaOfRoom } from "./room-facts.js";
import { machineIcon, machineSay, machinesNow } from "./room-machines.js";
import { cameraName } from "./camera-data.js";
import { inArea, onDevice } from "./quick-changes.js";
import { goalText } from "./home-units.js";
import { manyRooms } from "./speakers.js";

export const TOUCH = 44, NEAR = 1.2;
const dom = (e) => String(e).split(".")[0];
const TOGGLES = new Set(["fan", "switch", "input_boolean", "humidifier"]), SHOWN = new Set([...TOGGLES, "lock", "camera", "vacuum", "lawn_mower", "water_heater"]);
const PICTURE = { fan: "wind", switch: "lampItem", input_boolean: "trestle", humidifier: "wind", lock: "read", camera: "camera", vacuum: "robot", lawn_mower: "robot", water_heater: "thermometer", cover: "door", climate: "thermometer", media_player: "tv", binary_sensor: "door" };
const ENTRANCE = new Set(["garage", "gate", "door"]);   // a cover that lets someone in is never moved from here

export const CSS = VIEW_CSS + `
  .ark.rs[popover]{position:fixed;inset:0;width:100%;height:100%;max-width:none;max-height:none;margin:0;padding:0;border:0;color:var(--sg-text);overflow:hidden;justify-content:center}
  .ark.rs[popover]::backdrop{background:none}.ark.rs[popover]:popover-open{visibility:visible;pointer-events:auto}   /* also when the picture itself is not on the page (the room list on a phone) */
  .ark .panel.rs-p{display:flex;flex-direction:column;overflow:hidden;padding:0;width:min(100%,640px);max-height:min(92%,calc(100% - var(--safe-area-inset-top,env(safe-area-inset-top,0px)) - 8px))}
  .rs-b{position:relative;flex:none;overflow:hidden;background:var(--sg-yta-0)}.rs-b img{position:absolute;max-width:none;display:block}.rs-lj{position:absolute;inset:0;background:#15120e}.rs-c{width:100%;height:100%;object-fit:cover;display:block;opacity:0}.rs-lj.whole{background:none}.whole.near .rs-c{object-fit:cover}.whole .rs-c{object-fit:contain;mix-blend-mode:lighten}.rs-c.on{opacity:1}@media(prefers-reduced-motion:no-preference){.rs-c{transition:opacity .25s}}
  .rs-b svg{position:absolute;pointer-events:none}.rs-b path{fill:#000;fill-opacity:.45;fill-rule:evenodd}
  .rs-in{flex:0 1 auto;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:0 16px calc(16px + var(--safe-area-inset-bottom,env(safe-area-inset-bottom,0px)))}
  .ark .rs-in .topp{position:sticky;top:0;z-index:1;margin:0;padding:12px 0 8px;background:var(--sg-yta-2,var(--sg-yta-1))}
  .ark .rs-in .topp{flex-wrap:wrap}.rs-in .topp>div{flex:1;min-width:min-content;max-width:100%}.rs-in .topp h3{overflow-wrap:break-word}.rs-in .topp .stang{margin-left:auto}.rs-in .topp p{margin:2px 0 0}
  .rs-in .knappar{margin:0 0 4px}.rs-in .rs-h{display:flex;flex-wrap:wrap;align-items:baseline;gap:8px;margin:14px 0 4px;font:var(--sg-vikt-halv,600) 1rem/1.3 var(--sg-typ-text)}.rs-h span{font-weight:400}
  .rs-l{list-style:none;margin:0;padding:0}.rs-l>li{border-top:1px solid var(--sg-kant);padding:4px 0}.rs-l>li:first-child{border-top:0}
  .rs-l>li.vald{background:var(--sg-kontroll);border-radius:var(--sg-r);box-shadow:inset 3px 0 0 var(--sg-tand-kant)}
  .rs-r{display:flex;flex-wrap:wrap;align-items:center;gap:0 8px}.rs-r>:not(.rs-n){margin-left:auto}
  .ark .rs-n{flex:1;min-width:min-content;max-width:100%;min-height:48px;display:flex;flex-wrap:wrap;align-items:center;gap:0 10px;padding:4px 8px;border:0;background:none;text-align:left}
  .rs-n b{flex:1;min-width:min-content;max-width:calc(100% - 34px);font-weight:var(--sg-vikt-halv,600);overflow-wrap:break-word}.rs-n .v{max-width:100%;margin-left:auto;font-variant-numeric:tabular-nums;text-align:right}
  .rs-l>li.pa .rs-n .sg-i{color:var(--sg-tand-kant)}
  .ark .rs-s{flex:none;width:60px;min-height:44px;padding:0;border:0;background:none;justify-content:center}
  .rs-s i{position:relative;display:block;box-sizing:border-box;width:48px;height:28px;border-radius:14px;border:2px solid var(--sg-text);background:transparent}
  .rs-s i::after{content:"";position:absolute;left:3px;top:3px;width:18px;height:18px;border-radius:50%;background:var(--sg-text)}
  .rs-s[aria-checked=true] i{background:var(--sg-tand-kant);border-color:var(--sg-tand-kant)}.rs-s[aria-checked=true] i::after{left:23px;background:var(--sg-yta-1)}
  .rs-dim{display:block;padding:0 12px 4px}.ark .rs-dim input{accent-color:var(--sg-tand-kant);margin:0;cursor:pointer}
  .rs-m{margin:8px 0 0}.rs-m:empty{display:none}.rs-m.fel{padding:8px 10px;border:1px solid currentColor;border-radius:var(--sg-r)}
  .ark .rs-d{position:absolute;display:grid;place-items:center;width:44px;height:44px;min-width:0;margin:-22px 0 0 -22px;padding:0;border:0;border-radius:50%;background:none}
  .ark button.rs-d:is(.pa,[aria-pressed=true]){background:none;border:0}
  .rs-d i{box-sizing:border-box;display:grid;place-items:center;width:18px;height:18px;border-radius:50%;border:2px solid #fff;background:rgba(0,0,0,.7);color:#fff;box-shadow:0 0 0 1.5px rgba(0,0,0,.65);font:700 .8125rem/1 var(--sg-typ-text);font-style:normal}
  .rs-d.n i{width:auto;min-width:28px;height:28px;padding:0 6px;border-radius:14px}
  .rs-d.pa i{background:var(--sg-tand);color:#000}.rs-d.vald i{box-shadow:0 0 0 1.5px rgba(0,0,0,.65),0 0 0 5px #fff,0 0 0 6.5px rgba(0,0,0,.65)}
  .ark :is(.rs-d,.rs-n,.rs-s,.rs-dim input):focus-visible{outline:3px solid var(--sg-fokus);outline-offset:-2px}
  @media (prefers-reduced-motion:no-preference){.rs-s i::after{transition:left .15s ease-out}}
  .ark.rs.bredd{align-items:center;box-sizing:border-box;padding:0 var(--safe-area-inset-right,env(safe-area-inset-right,0px)) 0 var(--safe-area-inset-left,env(safe-area-inset-left,0px))}.ark.rs.bredd .panel.rs-p{flex-direction:row;width:auto;max-width:calc(100% - 32px);max-height:none;border:1px solid var(--sg-kant);border-radius:var(--sg-r-stor)}.ark.rs.bredd .rs-in{flex:1;min-width:0}
`;

/** The sheet lies along the bottom of an upright screen with the picture at most a third of it; on a lying one the picture stands beside the list. */
export function size(vw, vh, picture = true, shape = 0) {   // shape: the room's own width through its height; a wide room makes the sheet lower, so that it still fills the picture
  if (vw >= 700 && vw > vh && picture) { const w = Math.min(vw - 32, 1120), most = Math.min(vh - 32, 760), h = shape > 0 ? Math.round(Math.min(most, Math.max(560, (w * 0.6 * 1.3) / shape))) : most; return { wide: true, w, h, W: Math.round(w * (vh < 500 ? 0.5 : 0.6)), H: h }; }   // a phone lying down: the list needs its half
  const w = Math.min(vw, 640); return { wide: false, w, h: null, W: w, H: Math.round(Math.min(vh / 3, w * 0.75)) };
}

const points = (s) => String(s || "").trim().split(/\s+/).map((q) => q.split(",").map(Number)).filter((q) => q.length === 2 && q.every(Number.isFinite));
/** poly in fractions of the house picture, fa its width through its height. Without a usable outline the whole house is shown (own: false).
 *  least: how large a part of the picture the room must be; a thumbnail is so small that every room is sharp enough. */
export function crop(poly, fa, W, H, least = 0.006) {
  const P = points(poly), A = W / H / fa; let x0 = 0, x1 = 1, y0 = 0, y1 = 1, own = false;
  if (P.length > 2) {
    const xs = P.map((q) => q[0]), ys = P.map((q) => q[1]), a = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    // a room that is only a sliver of the picture would be a blur: then the whole house, as for a room without an outline
    if ((a[1] - a[0]) * (a[3] - a[2]) >= least) { own = true; const px = 0.08 * (a[1] - a[0]) + 0.01, py = 0.08 * (a[3] - a[2]) + 0.01; x0 = a[0] - px; x1 = a[1] + px; y0 = a[2] - py; y1 = a[3] + py; }
  }
  let bh = Math.max(y1 - y0, (x1 - x0) / A, own ? 0.25 : 0), bw = bh * A; const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  if (own) { if (bw > 1) { bw = 1; bh = 1 / A; } if (bh > 1) { bh = 1; bw = A; } }
  const at = (c, b) => (b >= 1 ? (1 - b) / 2 : Math.max(0, Math.min(1 - b, c - b / 2)));
  return { x: at(cx, bw), y: at(cy, bh), w: bw, h: bh, own };
}

export const shapeOf = (poly, fa) => { const P = points(poly); if (P.length < 3) return 0; const xs = P.map((q) => q[0]), ys = P.map((q) => q[1]), b = Math.max(...ys) - Math.min(...ys); return b > 0 ? ((Math.max(...xs) - Math.min(...xs)) * fa) / b : 0; };

/** points: [{ x, y, ids }] in pixels. Two dots whose touch areas would lie on each other become one, until none do. */
export function cluster(list, min = TOUCH) {
  const out = list.map((p) => ({ x: p.x, y: p.y, ids: [...p.ids] }));
  for (;;) {
    let best = null;
    for (let i = 0; i < out.length; i++) for (let j = i + 1; j < out.length; j++) { const d = Math.hypot(out[i].x - out[j].x, out[i].y - out[j].y); if (d < min && (!best || d < best.d)) best = { d, i, j }; }
    if (!best) return out;
    const a = out[best.i], b = out[best.j], n = a.ids.length, m = b.ids.length;
    out[best.i] = { x: (a.x * n + b.x * m) / (n + m), y: (a.y * n + b.y * m) / (n + m), ids: [...a.ids, ...b.ids] }; out.splice(best.j, 1);
  }
}

/** Where a lamp is in the picture itself. The card moves the outline and the lamps together when the picture does not fill its frame;
 *  room.raw is the outline before that, so the two outlines give the way back. */
export function inPicture(room, xy) {
  const P = points(room.raw), Q = points(room.area || room.poly); if (P.length < 3 || P.length !== Q.length) return xy;
  return xy.map((v, i) => { const p = P.map((q) => q[i]), m = Q.map((q) => q[i]), p0 = Math.min(...p), m0 = Math.min(...m), span = Math.max(...m) - m0; return span > 0 ? p0 + ((v - m0) * (Math.max(...p) - p0)) / span : v; });
}

/** The lamps of the room that can be seen in the crop, as dots at least 44 pixels apart. */
export function dotsIn(h, room, c, W, H) {
  const r = TOUCH / 2, keep = (v, max) => Math.max(r, Math.min(max - r, v));
  return cluster((room.lamps || []).map((l) => (l && l.entity ? { ...l, entity: asLight(h, l.entity) } : l)).filter((l) => l && room.lights.includes(l.entity) && h.states[l.entity]).map((l) => { const [x, y] = inPicture(room, l.xy); return { x: ((x - c.x) / c.w) * W, y: ((y - c.y) / c.h) * H, ids: [l.entity] }; })
    .filter((p) => p.x >= 0 && p.y >= 0 && p.x <= W && p.y <= H).map((p) => ({ ...p, x: keep(p.x, W), y: keep(p.y, H) })));
}

/** The same dots on a computed picture of the room. The picture fills its area and is cut at the edges, or is shown whole (fit: contain); a lamp outside it has only its row in the list. */
export function dotsOn(h, room, light, W, H) {
  const a = light.aspect || 1.5, w = light.fit === "contain" ? Math.min(W, H * a) : Math.max(W, H * a), hh = w / a, r = TOUCH / 2, keep = (v, max) => Math.max(r, Math.min(max - r, v));
  return cluster(Object.entries(light.points || {}).map(([e, p]) => [asLight(h, e), p]).filter(([e]) => room.lights.includes(e) && h.states[e]).map(([e, [x, y]]) => ({ x: (W - w) / 2 + x * w, y: (H - hh) / 2 + y * hh, ids: [e] })).filter((p) => p.x >= 0 && p.y >= 0 && p.x <= W && p.y <= H).map((p) => ({ ...p, x: keep(p.x, W), y: keep(p.y, H) })));
}

// roomFacts goes through every entity it is given, so it only gets what the answer can depend on: the room's lamps, its area with the devices there, and the robots.
function near(h, light) {
  if (!h?.states || !h.entities) return h; const ids = new Set(), add = (e) => { if (typeof e !== "string" || ids.has(e)) return; ids.add(e); const m = h.states[e]?.attributes?.entity_id; if (Array.isArray(m)) m.forEach(add); };
  light.forEach(add); const area = areaOfRoom(h, { light }), a = h.areas?.[area]; for (const e of inArea(h, area)) { add(e); onDevice(h, h.entities[e].device_id).forEach(add); }
  add(a?.temperature_entity_id); add(a?.humidity_entity_id); for (const e in h.states) if (e.startsWith("vacuum.")) add(e);
  const part = (all) => Object.fromEntries([...ids].filter((e) => all[e]).map((e) => [e, all[e]])); return { ...h, states: part(h.states), entities: part(h.entities) };
}
/** A switch that is one of the room's lamps is not listed once more among its things. */
export const facts = (h, room, maps) => { const f = roomFacts(near(h, room.lights || []), { light: room.lights }, maps || {}), L = lampsOnce(h, room.lights || []); return { ...f, others: f.others.filter((x) => !x.entity.startsWith("switch.") || !L.includes(asLight(h, x.entity))) }; };
/** The machines of the room: how long each has left, or how it is. */
const machinesOf = (h, area) => (area ? machinesNow(h).filter((m) => m.area === area) : []);
/** Everything besides the lamps that the sheet shows, for the card's own "has anything changed". */
export const signature = (h, room, maps) => { const f = facts(h, room, maps); return JSON.stringify([f.temperature, f.humidity, [f.covers, f.media, f.climate, f.openings, f.others].map((l) => l.map((e) => [e.entity, e.state, ...["temperature", "target_temp_low", "target_temp_high", "hvac_action"].map((k) => h.states[e.entity].attributes[k])])), !!f.vacuum, room.lights.map((e) => h.states[e]?.state), machinesOf(h, areaOfRoom(h, { light: room.lights })).map((m) => [m.label, machineSay(h, m)])]); };

const number = (h, v) => new Intl.NumberFormat(loc(h), { maximumFractionDigits: 1 }).format(v);
export function climateLine(h, f) {
  const o = [], T = f.temperature, H = f.humidity;
  if (T) o.push(T.available ? `${number(h, T.value)} ${T.unit || "°"}` : t(h, "The temperature sensor is not responding"));
  if (H && H.available) o.push(t(h, "humidity {v} %", { v: number(h, Math.round(H.value)) }));
  return o.join(" · ").replace(/ %/g, "\u00a0%");
}

const turn = (e, on, n, a = "") => `<button type="button" class="rs-s" role="switch" aria-checked="${on}" data-sheet="${a || "sw"}" data-e="${esc(e)}" aria-label="${esc(n)}"><i></i></button>`;

function lampRow(h, e, room, st, members = null) {
  const S = h.states[e], ok = canControl(h, e), on = isOn(S), dim = ok && canDim(S), p = pctOf(S), n = lampName(h, e, room.nameLabel), open = dim && st.dim === e;
  const v = !ok ? stateWord(h, S) : on ? (dim ? `${p} %` : t(h, "On (light)")) : t(h, "Off (light)"), inner = `${icon("lightBulb")}<b>${esc(n)}</b><span class="v">${esc(v)}</span>`, wide = members && (st.unfolded || []).includes(e);
  return `<li class="${on ? "pa" : ""}${(st.sel || []).includes(e) ? " vald" : ""}" data-lamp="${esc(e)}"><div class="rs-r">${dim
    ? `<button type="button" class="rs-n" data-sheet="dimrow" data-e="${esc(e)}" aria-expanded="${open}" aria-label="${esc(t(h, "{n}, {v}: brightness", { n, v }))}">${inner}</button>`
    : `<button type="button" class="rs-n" data-sheet="more" data-e="${esc(e)}" aria-label="${esc(t(h, "{n}, {v}: more", { n, v }))}">${inner}</button>`}${members ? unfold(h, e, members, wide, n) : ""}${ok ? turn(e, on, n, dom(e) === "switch" ? "" : "lamp") : ""}</div>${open
    ? `<label class="rs-dim"><input type="range" min="0" max="100" step="1" value="${p}" data-dim="${esc(e)}" aria-label="${esc(t(h, "Brightness, {n}", { n }))}" aria-valuetext="${p} %"></label>` : ""}${wide ? `<ul class="lv-in">${sortLamps(h, members, room.nameLabel).map((x) => lampRow(h, x, room, st)).join("")}</ul>` : ""}</li>`;
}

/** What is listed besides the lamps: the things a person would name, each of them once. One loudspeaker is a player for every integration that knows it, and
    one that is silent has nothing to say here; a television stays, on or off. A camera has a stream of each quality. A washing machine has a switch for every
    programme: only the one that turns it on is a thing. A lamp's own extra switches (its device has a light) are settings of the lamp. */
const PLAYS = ["playing", "buffering", "paused", "on", "idle", "standby", "off"], ACTIVE = 4, MANY = 6, TECHNICAL = /polling|do_not_disturb|(^|_)dnd(_|$)|child_?lock|barnlas|(^|_)led(_|$)|indicator|auto_?update|wps|guest_?(wifi|network)/i, POWER = /power|(^|_)on_?off(_|$)/i;
export function thingsOf(h, f) {
  const device = (e) => h.entities?.[e]?.device_id, kin = (e) => onDevice(h, device(e)), lamp = (e) => kin(e).some((x) => dom(x) === "light"), name = (e) => String(h.states[e]?.attributes?.friendly_name || e).trim().toLowerCase();
  const setting = (e) => TECHNICAL.test(e) || lamp(e) || (kin(e).filter((x) => dom(x) === "switch").length >= MANY && !POWER.test(e.split(".")[1]));
  const media = new Map(), rank = (x) => { const i = PLAYS.indexOf(h.states[x.entity].state); return i < 0 ? 99 : i; };
  for (const x of f.media) if (x.available && (rank(x) < ACTIVE || h.states[x.entity].attributes?.device_class === "tv")) { const k = name(x.entity), was = media.get(k); if (!was || rank(x) < rank(was)) media.set(k, x); }
  const seen = new Set(), others = f.others.filter((x) => {
    const d = dom(x.entity); if (!SHOWN.has(d) || (d === "switch" && setting(x.entity))) return false;
    if (!x.available && /_power_switch$/.test(x.entity)) return false;   // the power of a lamp or a strip, which is listed as a lamp
    if (d !== "camera" || !device(x.entity)) return true; const k = device(x.entity); return !seen.has(k) && !!seen.add(k);
  });
  const all = [...f.covers, ...media.values(), ...f.climate, ...f.openings, ...others];
  return { here: all.filter((x) => x.available), gone: all.filter((x) => !x.available) };   // a player without an answer is most often one that has no power, and is not missed
}

// One line per thing: its name and state open Home Assistant's own dialog, and what is done most often has a button of its own.
function thingRow(h, x, room) {
  const e = x.entity, S = h.states[e], d = dom(e), a = S.attributes || {}, n = d === "camera" ? cameraName(h, e) : nameOnce(lampName(h, e, room.nameLabel)), ok = canControl(h, e), can = Number(a.supported_features) || 0;
  let v = d === "binary_sensor" && /^(on|off)$/.test(S.state) ? t(h, S.state === "on" ? "Open" : "Closed") : stateWord(h, S), c = "";
  if (d === "climate" && ok) v = goalText(t, h, S, (x) => number(h, x), false) || v;
  const button = (s, text) => `<button type="button" data-sheet="svc" data-e="${esc(e)}" data-s="${s}" aria-label="${esc(`${text}: ${n}`)}">${esc(text)}</button>`;
  if (ok && TOGGLES.has(d)) c = turn(e, S.state === "on", n);
  else if (ok && d === "cover" && !ENTRANCE.has(a.device_class)) c = /ing$/.test(S.state) ? (can & 8 ? button("stop_cover", t(h, "Stop")) : "") : S.state === "open" ? (can & 2 ? button("close_cover", t(h, "Close it")) : "") : can & 1 ? button("open_cover", t(h, "Open it")) : "";
  else if (ok && d === "media_player") c = S.state === "playing" && can & 1 ? button("media_pause", t(h, "Pause")) : S.state === "paused" && can & 16384 ? button("media_play", t(h, "Play")) : "";
  if (ok && d === "media_player" && manyRooms(h, e)) c += `<button type="button" data-sheet="rooms" data-e="${esc(e)}" aria-haspopup="dialog" aria-label="${esc(`${t(h, "Play in more rooms")}: ${n}`)}">${icon("rooms")}${esc(t(h, "Play in more rooms"))}</button>`;
  return `<li><div class="rs-r"><button type="button" class="rs-n" data-sheet="more" data-e="${esc(e)}" aria-label="${esc(t(h, "{n}, {v}: more", { n, v }))}">${icon(PICTURE[d] || "ask")}<b>${esc(n)}</b><span class="v">${esc(v)}</span></button>${c}</div></li>`;
}

function machineRow(h, m) {
  const n = m.label, v = machineSay(h, m);
  return `<li><div class="rs-r"><button type="button" class="rs-n" data-sheet="more" data-e="${esc(m.entity)}" aria-label="${esc(t(h, "{n}, {v}: more", { n, v }))}">${icon(machineIcon(m))}<b>${esc(n)}</b><span class="v">${esc(v)}</span></button></div></li>`;
}

/** The rows of the list, in the order they had when the sheet was opened. A lamp chosen in the picture is always seen: its group, or the rest, is unfolded by the card. */
function lampList(h, room, st, U) {
  const by = new Map(U.rows.map((u) => [u.entity, u.members])), o = (st.order = lampOrder(h, { ...room, lights: [...by.keys()] }, st.order)), more = (st.unfolded || []).includes(REST);
  return `${o.length ? `<ul class="rs-l">${o.map((e) => lampRow(h, e, room, st, by.get(e))).join("")}</ul>` : ""}${U.rest.length ? restButton(h, U.rest, more) + (more ? `<ul class="rs-l">${sortLamps(h, U.rest, room.nameLabel).map((e) => lampRow(h, e, room, st)).join("")}</ul>` : "") : ""}`;
}
/** Where a lamp is folded away: the group, the rest, or "" when it has a row of its own. */
export const foldOf = (U, e) => (U.rows.some((u) => u.entity === e) ? "" : (U.rows.find((u) => u.members && u.members.includes(e)) || {}).entity || (U.rest.includes(e) ? REST : ""));

/** The order of the lamps when the sheet was opened is kept, so that nothing moves under a finger. */
export function lampOrder(h, room, before) {
  const all = room.lights.filter((e) => h.states[e]), known = before && before.length === all.length && all.every((e) => before.includes(e));
  if (known) return before;
  const ok = all.filter((e) => canControl(h, e)); return [...sortLamps(h, ok, room.nameLabel), ...sortLamps(h, all.filter((e) => !ok.includes(e)), room.nameLabel)];
}

/** pic: { fa, img(style, width) -> markup, lit(style, width) -> markup } or null when the card has no picture. view: [width, height] of the screen. */
// light: { src, aspect, points: { entity: [x, y] } }, a computed picture of the room itself (room-picture.js), shown instead of the part of the house
export function sheet(h, given, st, pic, view, { goes3d = true, rooms = [], light = null, lamps = null } = {}) {
  const room = { ...given, lights: lampsOnce(h, given.lights) };
  const area = areaOfRoom(h, { light: room.lights }), shared = area && rooms.some((r) => r.id !== room.id && areaOfRoom(h, { light: r.lights }) === area) ? h.areas?.[area]?.name : "";   // two rooms drawn in one area: the things belong to the area
  const f = facts(h, room, st.maps), s = size(view[0], view[1], !!(pic || light), light ? light.aspect || 1.5 : pic ? shapeOf(room.raw, pic.fa) : 0), L = room.lights.filter((e) => h.states[e]), ok = L.filter((e) => canControl(h, e)), on = ok.filter((e) => isOn(h.states[e]));
  if (light?.fit === "contain" && !s.wide) {   // no empty bands on a phone: a little larger than the screen is wide, since the outermost part of the picture is the dark around the room
    const w0 = Math.min(view[0], s.W || view[0]), whole = w0 / (light.aspect || 1.5); s.H = Math.round(Math.min(view[1] * 0.4, whole * NEAR)); if (s.H > whole + 1) light = { ...light, fit: "near" };
  }
  let top = "";
  if (pic || light) {
    const c = light ? null : crop(room.raw, pic.fa, s.W, s.H), css = !light && `width:${(100 / c.w).toFixed(3)}%;left:${((-c.x / c.w) * 100).toFixed(3)}%;top:${((-c.y / c.h) * 100).toFixed(3)}%`, w = !light && Math.round(s.W / c.w);
    top = `<div class="rs-b" style="width:${s.wide ? `${s.W}px` : "100%"};height:${s.H}px">${light ? `<div class="rs-lj${light.fit === "contain" ? " whole" : light.fit === "near" ? " whole near" : ""}" data-light="${esc(light.src)}"${light.exposure ? ` data-ex="${esc(light.exposure)}"` : ""}></div>` : pic.img(css, w)}${!light && pic.lit ? pic.lit(css, w) : ""}${!light && c.own ? `<svg viewBox="0 0 1 1" preserveAspectRatio="none" aria-hidden="true" style="${css};height:${(100 / c.h).toFixed(3)}%"><path d="M-1 -1H2V2H-1ZM${points(room.raw).map((q) => q.join(" ")).join("L")}Z"/></svg>` : ""}${(light ? dotsOn(h, room, light, s.W, s.H) : dotsIn(h, room, c, s.W, s.H)).map((d) => {
      const lit = d.ids.filter((e) => isOn(h.states[e])).length, n = d.ids.length, names = d.ids.map((e) => lampName(h, e, room.nameLabel));
      const label = n > 1 ? t(h, "{n} lights, {a} on: show in the list", { n, a: lit }) : t(h, "{n}, {v}: show in the list", { n: names[0], v: t(h, lit ? "on (light)" : "off (light)") });
      return `<button type="button" class="rs-d${n > 1 ? " n" : ""}${lit ? " pa" : ""}${d.ids.some((e) => (st.sel || []).includes(e)) ? " vald" : ""}" style="left:${((d.x / s.W) * 100).toFixed(2)}%;top:${((d.y / s.H) * 100).toFixed(2)}%" data-sheet="dot" aria-pressed="${d.ids.some((e) => (st.sel || []).includes(e))}" data-ids="${esc(d.ids.join(","))}" aria-label="${esc(label)}" title="${esc(names.join(", "))}"><i>${n > 1 ? n : ""}</i></button>`;
    }).join("")}</div>`;
  }
  const line = climateLine(h, f), { here, gone } = thingsOf(h, f), work = machinesOf(h, area);
  return { wide: s.wide, html: `<div class="panel rs-p" style="${s.wide ? `width:${s.w}px;height:${s.h}px` : ""}">${top}<div class="rs-in">
    <div class="topp"><div><h3>${esc(room.nameLabel)}</h3>${line ? `<p>${esc(line)}</p>` : ""}</div><button type="button" class="stang" data-sheet="close" data-first>${icon("x")}${t(h, "Close")}</button></div>
    <div class="knappar">${ok.length ? `<button type="button" class="prim" data-sheet="toggle">${icon("lightBulb")}${t(h, on.length ? "Turn the room off" : "Turn the room on")}</button>` : ""}${f.vacuum ? `<button type="button" data-sheet="vac">${icon("robot")}${t(h, "Vacuum here")}</button>` : ""}</div>
    <p class="rs-m${st.bad ? " fel" : ""}" role="status">${esc(st.msg || "")}</p>
    <h4 class="rs-h">${t(h, "Lights")}${ok.length ? `<span>${t(h, "{a} of {b} on", { a: on.length, b: ok.length })}</span>` : ""}${lamps && L.length > 1 && (h.user || {}).is_admin ? `<button type="button" class="lv-k" data-sheet="choose" aria-expanded="${!!st.choose}">${icon(st.choose ? "tick" : "slider")}${t(h, st.choose ? "Done" : "Choose lights")}</button>` : ""}</h4>
    ${st.choose && lamps && L.length > 1 ? choiceHtml(h, room, lamps.v, (e) => lampName(h, e, room.nameLabel)) : ""}
    ${L.length ? lampList(h, room, st, lamps ? lamps.rows(h, room) : units(h, room, { home: "each" })) : `<p>${t(h, "No lights")}</p>`}
    ${here.length || gone.length || work.length ? `<h4 class="rs-h">${shared ? esc(t(h, "Also in {n}", { n: shared })) : t(h, "Also in the room")}</h4>` : ""}
    ${here.length || work.length ? `<ul class="rs-l">${work.map((m) => machineRow(h, m)).join("")}${here.map((x) => thingRow(h, x, room)).join("")}</ul>` : ""}
    ${gone.length ? `<div class="knappar" style="margin-top:8px"><button type="button" data-sheet="gone" aria-expanded="${!!st.gone}">${t(h, gone.length > 1 ? "{n} things are not responding" : "1 thing is not responding", { n: gone.length })}</button></div>${st.gone ? `<ul class="rs-l">${gone.map((x) => thingRow(h, x, room)).join("")}</ul>` : ""}` : ""}
    ${goes3d ? `<div class="knappar" style="margin-top:12px"><button type="button" data-sheet="3d-room">${icon("layer")}${t(h, "Open the room in 3D")}</button></div>` : ""}</div></div>` };
}

/** What a button on a row sends to Home Assistant, or null when the thing has no such action. */
export function command(h, e, service) {
  const d = dom(e); if (!canControl(h, e)) return null;
  if (!service) return TOGGLES.has(d) ? [d, h.states[e].state === "on" ? "turn_off" : "turn_on", { entity_id: e }] : null;
  const allowed = { cover: ["open_cover", "close_cover", "stop_cover"], media_player: ["media_play", "media_pause"] }[d] || [];
  return allowed.includes(service) && !(d === "cover" && ENTRANCE.has(h.states[e].attributes.device_class)) ? [d, service, { entity_id: e }] : null;
}

/** Above everything else on the page where the browser can do that; otherwise inside the card, as the other sheets. */
export function enter(ark, redraw) {
  if (ark._rs) return; ark.classList.add("rs");
  if (typeof ark.showPopover === "function") { ark.popover = "manual"; try { ark.showPopover(); } catch (e) { ark.removeAttribute("popover"); } }
  ark._rs = () => redraw(); window.addEventListener("resize", ark._rs);
  ark.dispatchEvent(new CustomEvent("windowlit-sheet", { bubbles: true, composed: true }));   // a page around the card can give Back something to close
}
export function leave(ark) {
  drop(ark); if (!ark._rs) return; window.removeEventListener("resize", ark._rs); ark._rs = null; ark.classList.remove("rs", "bredd");
  if (ark.hasAttribute("popover")) { try { ark.hidePopover(); } catch (e) { /* already gone */ } ark.removeAttribute("popover"); }
}

/** The slider: what is shown follows the finger, Home Assistant hears about it at most five times a second. act: { dim, toggle, busy }. */
export function bind(ark, act) {
  ark.querySelectorAll("input[data-dim]").forEach((x) => { const v = x.getAttribute("value"); if (x.value !== v) x.value = v; });
  if (ark._dimBound) { ark._dimBound.act = act; return; }
  const B = (ark._dimBound = { act }); let last = 0, rest = null;
  const of = (ev) => { const x = ev.target; return x && x.dataset && x.dataset.dim ? x : null; };
  const send = (x) => { const p = Number(x.value); last = Date.now(); if (p <= 0) B.act.toggle(x.dataset.dim, false); else B.act.dim(x.dataset.dim, p); };
  ark.addEventListener("input", (ev) => {
    const x = of(ev); if (!x) return; B.act.busy(true); clearTimeout(rest); rest = setTimeout(() => B.act.busy(false), 1500);
    const text = `${x.value} %`, v = x.closest("li")?.querySelector(".v"); x.setAttribute("aria-valuetext", text); if (v) v.textContent = text;
    if (Date.now() - last >= 200 && Number(x.value) > 0) send(x);
  });
  ark.addEventListener("change", (ev) => { const x = of(ev); if (!x) return; send(x); clearTimeout(rest); rest = setTimeout(() => B.act.busy(false), 600); });
}
