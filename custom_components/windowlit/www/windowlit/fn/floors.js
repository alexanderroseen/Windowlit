

import { esc } from "./text.js";
import { styleEl, THREE } from "../overview.js";
import { say } from "./lang.js";
import { OF_ROOF } from "./room-at.js";
import { TOUCHES, listsOf, seesPeople } from "./home-lists.js";
import { groundAt } from "./ground-height.js";
import { loopsOf } from "./floor-holes.js";
import { needsYou } from "./entity-names.js";
import { groundStorey, LEVEL, storeyFigure, storeyNames } from "./storey-name.js";

import { linked } from "./inred-ha.js";
import { roofAt } from "./roof-items.js";
import { readEnergy } from "./system/energy-view.js";
import { powerText } from "./system/units.js";

const panels = (k) => Object.values({ ...k._data?.planItems, ...k._fmStorage }).filter((f) => f && !f.hidden && /^solar(Roof|Ground)Panels$/.test(f.type)).map(linked);
/** A sensor belongs to one plane or to the whole installation. Never divide its reading by the number of panels. */
export function roofPower(k, h, items = panels(k)) {
  if (k._fn?.limited?.() || !h?.states || !items.length) return [];
  const parts = k._fn?.sysLib?.bound(k, "energy")?.parts || {}, sun = (parts.sun || []).filter((x) => !x.id || !k._hides?.(x.id));
  const groups = new Map(), owners = new Map(), rows = [];
  for (const f of items) {
    const ground = f.type === "solarGroundPanels", r = !ground && roofAt(k._data, f.x, f.z);
    const angle = (r?.turn || 0) * Math.PI / 180;
    const intercept = r && r.y + r.fall * (f.x * Math.sin(angle) + f.z * Math.cos(angle));
    const plane = r ? [Math.round(intercept * 100), Math.round(r.turn || 0), Math.round(r.fall * 100)].join("/") : ground ? "ground" : "roof";
    if (!groups.has(plane)) groups.set(plane, { label: ground ? say("Ground panels") : r && !r.fall ? say("Flat roof") : say("Roof"), ids: new Set() });
    if (!f.ent || k._hides?.(f.ent)) continue;
    groups.get(plane).ids.add(f.ent);
    if (!owners.has(f.ent)) owners.set(f.ent, plane);
    else if (owners.get(f.ent) !== plane) owners.set(f.ent, null);
  }
  const night = h.states["sun.sun"]?.state === "below_horizon";
  const reading = (list) => {
    const { w } = readEnergy(h, { parts: { sun: list } }).sun;
    return w == null ? say("No reading") : powerText(w);
  };
  const shared = [...owners].filter(([, p]) => !p).map(([id]) => ({ id }));
  const common = sun.filter((x) => !owners.get(x.id));
  if (common.length || shared.length) rows.push([say("Solar panels"), reading(common.length ? common : shared)]);
  let n = 0;
  for (const { label, ids } of groups.values()) {
    const own = [...ids].filter((id) => owners.get(id)).map((id) => sun.find((x) => x.id === id) || { id });
    if (own.length || !common.length && !shared.length) rows.push([groups.size > 1 ? label + " " + (++n) : label, reading(own)]);
  }
  if (night) rows.push([say("Night")]);
  if (k._snowOn || Object.keys(h.states).some((id) => id.startsWith("weather.") && /^snowy/.test(h.states[id].state))) rows.push([say("Snow may cover the panels")]);
  return rows;
}

const CSS = `
  .sgvn{position:absolute;left:8px;top:50%;transform:translateY(-50%);z-index:1;display:flex;flex-direction:column;pointer-events:none}
  .sgvn .solar-readings{position:absolute;left:calc(100% + 6px);top:0;min-width:min(10em,48vw);max-width:52vw;max-height:36vh;overflow:auto;pointer-events:auto;background:var(--sg-yta-panel);color:var(--sg-text);padding:8px 12px;border:1px solid var(--sg-kant);border-radius:var(--sg-r-m,10px);font-size:var(--sg-fs-s);line-height:1.5;box-shadow:var(--sg-skugga-1);overflow-wrap:anywhere}
  .sgvn .solar-readings:focus-visible{outline:3px solid var(--sg-fokus)}
  .sgvn[hidden]{display:none}
  .sgvn button{pointer-events:auto;position:relative;display:flex;flex-direction:column;align-items:center;gap:2px;min-width:56px;min-height:56px;padding:4px 6px;
    border:1px solid var(--sg-kant);border-radius:var(--sg-r-m,10px);background:var(--sg-yta-panel);color:var(--sg-text);font:inherit;font-size:max(12px,var(--sg-fs-s));cursor:pointer;box-shadow:var(--sg-skugga-1)}
  .sgvn button[aria-pressed=true]{border:2px solid var(--sg-aktiv);font-weight:var(--sg-vikt-halv,600)}
  .sgvn button:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px}
  .sgvn svg{width:48px;height:36px;display:block}
  /* The floors stand on each other as a small house: the roof on top, a line for the ground, and a cellar under it. */
  .kort .ram .sgvn button.vn{border-radius:0}.sgvn .vn+.vn{margin-top:-1px}
  .sgvn .vn[aria-pressed=true],.sgvn .vn:focus-visible{z-index:1}
  .sgvn .tk{pointer-events:none;width:0;min-width:calc(100% + 10px);height:18px;margin:0 -5px -1px}
  .sgvn .tk path{fill:var(--sg-yta-panel);stroke:var(--sg-kant)}
  .sgvn .mark{flex:none;height:4px;margin:0 -7px;border-radius:2px;background:var(--sg-text-2);box-shadow:0 0 0 1px var(--sg-yta-panel);z-index:2}
  .sgvn .isar,.sgvn .alla{margin-top:6px}
  .sgvn svg path{fill:var(--sg-yta-2,transparent);stroke:var(--sg-text-2);stroke-width:1.5;vector-effect:non-scaling-stroke}
  .sgvn button[aria-pressed=true] svg path{stroke:var(--sg-aktiv)}
  .sgvn .pr{position:absolute;right:3px;top:3px;width:10px;height:10px;border-radius:50%;background:var(--sg-varning);border:2px solid var(--sg-yta-panel)}
  /* How many things on the floor need somebody: dark figures on the panel and a ring in the colour of a warning, so that they are read in every look. */
  .sgvn .pr.nd{top:-7px;right:-7px;z-index:2;box-sizing:border-box;width:auto;min-width:calc(1.25em + 6px);padding:1px 5px;border-radius:1em;border-color:var(--sg-varning);color:var(--sg-text);background:var(--sg-yta-panel);font-size:max(13px,calc(var(--sg-fs-s) * .95));font-weight:700;line-height:1.25;text-align:center}
  .sgvn .hv{font-size:max(11px,calc(var(--sg-fs-s) * .9));color:var(--sg-text-2);line-height:1.1}
  .sgvn .alla{min-height:44px;justify-content:center}
  .sgvn .hus path{fill:none}
  .kort:not(.smal,.sglag) .sgvn .hus{display:none}
  .sgvn .isar span{max-width:72px;line-height:1.15}
  .sgvn .nr{display:none}
  /* A narrow card: one slim column of figures, so that the house and its lamps are seen beside it. The names are still read aloud. */
  .kort:is(.smal,.sglag) .sgvn button{justify-content:center;min-width:44px;min-height:44px;padding:4px}
  .kort:is(.smal,.sglag) .sgvn button>span:not(.pr),.kort:is(.smal,.sglag) .sgvn button[data-v]:not(.isar):not(.alla) svg{display:none}
  .kort:is(.smal,.sglag) .sgvn .nr{display:block;font-size:max(17px,calc(var(--sg-fs-s) * 1.3));line-height:1}
  .kort:is(.smal,.sglag) .sgvn button svg{width:26px;height:22px}.kort:is(.smal,.sglag) .sgvn .tk{height:14px}.kort:is(.smal,.sglag) .sgvn{margin-top:-10px}.kort:is(.smal,.sglag) .sgvn :is(.isar,.alla){margin-top:0}
  .kort:is(.smal,.sglag) .sgvn .alla{margin-bottom:-44px}   /* comes and goes below the others: the button under the finger stays where it is */
  .sgva{position:absolute;inset:0;overflow:hidden;pointer-events:none}
  .sgva span{position:absolute;left:0;top:0;visibility:hidden;padding:3px 10px;white-space:nowrap;border:1px solid var(--sg-kant);border-radius:var(--sg-r-m,10px);background:var(--sg-yta-panel);color:var(--sg-text);font-size:max(13px,var(--sg-fs-s));font-weight:var(--sg-vikt-halv,600)}
  @media (prefers-reduced-motion: no-preference){.sgvn button{transition:border-color .15s}}`;

const WINDOW = /^(fonster_|glas_karm_|vagg_foder_)/;   // the upper part of a window through two storeys goes away with the roof, but it is a part of the floor it reaches (tall-build.js)
const GABLE = `<svg class="tk" viewBox="0 0 100 20" preserveAspectRatio="none" aria-hidden="true"><path d="M1 19.5 50 1 99 19.5Z"/></svg>`, GROUND_LINE = `<i class="mark" aria-hidden="true"></i>`;
const STACK = `<svg viewBox="0 0 48 36" aria-hidden="true"><path d="M24 2 44 9 24 16 4 9Z"/><path d="M24 20 44 27 24 34 4 27Z"/></svg>`;
const HOUSE = `<svg class="hus" viewBox="0 0 48 36" aria-hidden="true"><path d="M6 18 24 3 42 18"/><path d="M11 15V33H37V15"/></svg>`;
const PANELS = `<svg viewBox="0 0 48 36" aria-hidden="true"><path d="M12 5H44L36 31H4Z"/><path d="M22.7 5 14.7 31M33.3 5 25.3 31M8 18H40"/></svg>`;
const ROOMS = `<svg viewBox="0 0 48 36" aria-hidden="true"><path d="M3 2H19V14H3Z"/><path d="M27 2H45V14H27Z"/><path d="M3 22H25V34H3Z"/><path d="M33 22H45V34H33Z"/></svg>`;
const OPEN_UP = ["door", "window", "garage_door", "opening"], TOLD = { kinds: { binary_sensor: new Set([...OPEN_UP, ...TOUCHES]) } };

export class Storeys {
  constructor(k) {
    this.k = k; k._storeys = this; this.clip = new StoreyClip(k); this.selected = -1; this.lit = null; this.apart = null; this.relocated = []; this.html_ = "";
    this.st = styleEl(CSS); k.shadowRoot.appendChild(this.st);
    const sv = (this.sv = k._assignDisplayMode); k._assignDisplayMode = (m, a) => { sv.call(k, m, a); this.displayMode(); };
    const el = (this.el = document.createElement("div")); el.className = "sgvn"; el.hidden = true;
    el.setAttribute("role", "group"); el.setAttribute("aria-label", "Floors");
    (k._canvas || k.shadowRoot.firstChild).after(el);
    el.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) b.dataset.v === "roof" ? this.toggleRoof() : b.dataset.v === "apart" ? this.toggleApart() : b.dataset.v === "rooms" ? this.toggleRooms() : this.choose(+b.dataset.v); });
    el.addEventListener("keydown", (e) => {
      if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
      const L = [...el.querySelectorAll("button")], i = L.indexOf(e.target); if (i < 0) return;
      e.preventDefault(); (L[i + (e.key === "ArrowDown" ? 1 : -1)] || L[i]).focus();
    });
  }

  /** n floors, h metres between them (at: where each of them lies, when they are not equally high), base = the height of the lowest and ground = the number of the one at the ground. A house without a cellar: 0 and 0. */
  info() {
    const d = this.k._data, R = (d && d.room) || [], n = Math.max(0, ...R.map((r) => r.storey || 0)) + 1; if (n < 2) return null;
    const ground = groundStorey(d), low = ground && R.find((r) => !r.storey && r.y < 0 && (!r.body || r.body === "k1")), base = low ? low.y : 0;
    const r1 = R.find((r) => r.storey > 0 && r.y > base); const own = d.storeyLevels, info = { n, h: r1 ? (r1.y - base) / r1.storey : 2.7, base, ground, level: d.mark?.level ?? LEVEL };
    if (own && own.length > n) { info.at = own.slice(0, n + 1); info.at[0] = base; }   // the storeys are not equally high (storey-heights.js)
    return info;
  }
  name(i) { return storeyNames(this.k._data, this.k._hass)(i); }

  storeyOf(m) {
    if (OF_ROOF.test(m.name) || m.userData.roof && !WINDOW.test(m.name)) return -1;
    const g = m.geometry; if (!g) return -1; if (!g.boundingBox) g.computeBoundingBox();
    const v = this.info(), y = g.boundingBox.min.y + m.position.y + 0.5; if (!v.at) return Math.floor((y - v.base) / v.h);
    let i = -1; while (i < v.n && y >= v.at[i + 1]) i++; return i;
  }

  events(h) {
    const k = this.k, out = {}, rv = new Map((k._data.room || []).map((r) => [r.id, r.storey || 0]));
    const S = (h && h.states) || {};
    for (const id of listsOf(h).of(TOLD)) {
      const s = S[id]; if (s.state !== "on") continue; const type = TOUCHES.has(s.attributes.device_class) ? "Motion" : "Open"; if (type === "Motion" && !seesPeople(h, id)) continue;
      const room = k._entRoom && k._entRoom(id); if (!room || !rv.has(room)) continue;
      const v = rv.get(room); (out[v] ||= new Set()).add(type);
    }
    return out;
  }

  /** How many things need somebody on each floor: the list of Check with its rule and its words (all-ok.js). A thing in rooms on two floors is told on both, one without a room on none. */
  needs() {
    const k = this.k, out = {}, told = k._fn?.activeOnes?.get("everythingOk")?.poster; if (!Array.isArray(told) || !k._entRoom) return out;
    const at = new Map((k._data.room || []).map((r) => [r.id, r.storey || 0]));
    for (const p of told) if (needsYou(p)) for (const v of new Set([p.ent, ...(p.turnOff || [])].map((e) => e && at.get(k._entRoom(e))))) if (v != null) out[v] = (out[v] || 0) + 1;
    return out;
  }
  /** Check has gone through the home. */
  counted() { if (!this.el.hidden && !this.stopped && JSON.stringify(this.needs()) !== this.told) this.update(this.k._hass); }

  svg(v) {
    const R = (this.k._data.room || []).filter((r) => (r.storey || 0) === v && r.poly && r.poly.length > 2);
    const alla = (this.k._data.room || []).filter((r) => r.poly).flatMap((r) => r.poly); if (!alla.length) return "";
    const xs = alla.map((p) => p[0]), zs = alla.map((p) => p[1]), x0 = Math.min(...xs), z0 = Math.min(...zs);
    const b = Math.max(Math.max(...xs) - x0, 0.1), d = Math.max(Math.max(...zs) - z0, 0.1);
    const f = (p) => `${((p[0] - x0) / b * 44 + 2).toFixed(1)},${((p[1] - z0) / d * 32 + 2).toFixed(1)}`;
    return `<svg viewBox="0 0 48 36" aria-hidden="true">${R.map((r) => `<path d="${loopsOf(r.poly).map((l) => "M" + l.map(f).join("L") + "Z").join("")}"/>`).join("")}</svg>`;
  }

  /** Another floor is shown: its lamps light the picture, and those of the floor before do not (_lightStorey in lamps3d.js). */
  relight() {
    const k = this.k, i = k._lightStorey ? k._lightStorey() : null; if (i === this.lit) return; this.lit = i;
    queueMicrotask(() => { if (k._scen && !this.stopped && k._apply) { k._apply(); k._drawNow(); } });
  }
  update(h) {
    const v = this.info(), solar = !this.k._fn?.limited?.() && panels(this.k).length > 0;
    if (this.roofView && (!solar || this.roofView.scene !== this.k._scen)) this.leaveRoof();
    this.relight();
    this.clip.update(v, this.selected, this.resting != null); this.above();
    if (this.apart && ((v ? v.n : 1) !== this.apart.info.n || v && (v.h !== this.apart.info.h || String(v.at) !== String(this.apart.info.at)) || this.k._scen !== this.scene)) this.together();   // the drawing was changed
    if (!v) { if (this.selected >= 0) this.choose(-1); if (!solar && !(this.k._displayMode === 1 && this.severalRooms())) { this.el.hidden = true; if (this.html_) this.el.innerHTML = this.html_ = ""; return; } }   // a home on one floor: only what takes its rooms apart, and only indoors
    if (v && this.toGround(v)) return;
    const H = (this.open = this.events(h)), N = this.needs(), name = storeyNames(this.k._data, h || this.k._hass);
    const house = v && !(this.k._isLgh && this.k._isLgh());   // a flat on two floors has neither roof nor ground of its own
    let s = solar ? `<button type="button" class="isar" data-v="roof" aria-pressed="${!!this.roofView}" aria-label="${esc(say("Roof"))}">${PANELS}<span>${esc(say("Roof"))}</span></button>` : "";
    if (this.roofView) s += `<div class="solar-readings" role="status" tabindex="0" aria-label="${esc(say("Solar panels"))}">${roofPower(this.k, h).map((r) => esc(r.join(" · "))).join("<br>")}</div>`;
    if (house) s += GABLE; this.told = JSON.stringify(N);
    for (let i = v ? v.n - 1 : -1; i >= 0; i--) {
      const hv = H[i] ? [...H[i]].map((x) => say(x)).join(" · ") : "", n = name(i), need = N[i] || 0;
      s += `<button type="button" class="vn" data-v="${i}" aria-pressed="${this.selected === i}" aria-label="${esc(n)}${need ? `, ${esc(need === 1 ? say("1 thing needs you") : say("{n} things need you", { n: need }))}` : ""}${hv ? `, ${esc(hv.toLowerCase())}` : ""}. ${esc(say(this.selected === i ? "Showing now, tap for the whole house" : "View the floor from inside"))}">`
        + `${this.svg(i)}<b class="nr" aria-hidden="true">${storeyFigure(this.k._data, i, h || this.k._hass)}</b><span>${esc(n)}</span>${hv ? `<span class="hv">${esc(hv)}</span>` : ""}${need ? `<span class="pr nd" aria-hidden="true">${need}</span>` : hv ? `<span class="pr" aria-hidden="true"></span>` : ""}</button>${house && i === v.ground ? GROUND_LINE : ""}`;
    }
    if (v) s += `<button type="button" class="isar" data-v="apart" aria-pressed="${!!this.apart && !this.apart.storeyOnly}" aria-label="${esc(say("All floors apart"))}">${STACK}<span>${esc(say("All floors apart"))}</span></button>`;
    if (this.severalRooms()) s += `<button type="button" class="isar" data-v="rooms" aria-pressed="${!!(this.apart?.storeyOnly || this.apart?.combined)}" aria-label="${esc(say("Rooms apart"))}">${ROOMS}<span>${esc(say("Rooms apart"))}</span></button>`;
    if (this.roofView || this.selected >= 0 || this.apart) s += `<button type="button" class="alla" data-v="-1" aria-pressed="false" aria-label="${esc(say("Whole house"))}">${HOUSE}<span>${esc(say("Whole house"))}</span></button>`;
    if (s !== this.html_) {
      const f = this.k.shadowRoot.activeElement, reading = f?.classList?.contains("solar-readings"), fv = f && this.el.contains(f) ? f.dataset.v : null;
      this.el.innerHTML = this.html_ = s;
      if (reading) (this.el.querySelector(".solar-readings") || this.el.querySelector("button"))?.focus(); else if (fv != null) (this.el.querySelector(`[data-v="${fv}"]`) || this.el.querySelector("button")).focus();
    }
    this.el.hidden = false;
  }

  /** The floors above the lowest are lifted off with the roof. In a house with a cellar that would leave the cellar alone, so there one looks into the ground floor. */
  toGround(v = this.info()) {
    const k = this.k; if (!v || !v.ground || this.selected >= 0 || this.apart || this.parting || this.resting != null || this.stopped || k._displayMode !== 1 || !k._scen) return false;
    this.choose(v.ground); return true;
  }
  /** Takes the house to floor i, or -1 for all of it, without moving the camera. Returns how many metres higher that floor lies. */
  take(i) {
    const k = this.k, v = this.info();
    if (this.apart) this.together();
    this.returnTo();
    if (i > 0 && v) this.takeUp((storey) => storey <= i, (storey) => storey === i);
    const before = this.selected; this.selected = i;
    k._storeyBelow = i > 0 && v ? levelY(v, i) - 0.1 : null; k._storey = i >= 0 && v ? i : null; if (k._shell) k._shell.step();
    this.wallBase(v && i >= 0 && i < v.ground ? v.base : 0);
    const at = (n) => (n < 0 ? (v && v.ground) || 0 : n); return v && v.at ? levelY(v, at(i)) - levelY(v, at(before)) : (at(i) - at(before)) * ((v && v.h) || 2.7);
  }
  /** The walls of a cellar are lowered towards its own floor. */
  wallBase(base) { const k = this.k; if ((k._wallBase || 0) !== base) { k._wallBase = base; if (k._applyE) k._applyE(); } }
  /** For the screensaver: the floor is shown at once and by itself, without those below, and nothing is said. over: back to floor i as it is otherwise shown. */
  rest(i, over) {
    this.leaveRoof();
    const k = this.k; if (!k._scen) return 0;
    this.resting = over ? null : i;
    const dy = i === this.selected ? 0 : this.take(i); this.html_ = ""; this.update(k._hass); return dy;
  }

  roofFlow() {
    const e = this.k._fn?.activeOnes?.get("energy");
    if (e?.c && this.k._scen) e.draw3d();
  }
  toggleRoof() {
    const k = this.k;
    if (this.roofView) { this.leaveRoof(); this.update(k._hass); return; }
    if (!k._controls || !k._cam || !k._scen || k._gaOn || k._view2d || k._fn?.limited?.() || !panels(k).length) return;
    const goal = k._controls.target.clone(), pos = k._cam.position.clone(), mode = k._displayMode, floor = this.selected;
    this.take(-1);
    if (mode !== 0) k._assignDisplayMode(0, false);
    this.roofView = { goal, pos, mode, floor, scene: k._scen };
    const delta = pos.clone().sub(goal), distance = Math.max(3, delta.length());
    if (Math.hypot(delta.x, delta.z) < 0.01) delta.z = 1;
    delta.y = Math.max(1, Math.hypot(delta.x, delta.z) * 2);
    k._fly(goal, goal.clone().add(delta.setLength(distance)));
    this.roofFlow(); this.update(k._hass);
  }
  leaveRoof(restore = true) {
    const saved = this.roofView, k = this.k;
    if (!saved) return;
    this.roofView = null;
    if (saved.scene !== k._scen) return;
    this.roofFlow();
    if (k._controls && k._cam) {
      k._cctv = null; k._controls.target.copy(saved.goal); k._cam.position.copy(saved.pos); k._controls.update();
    }
    if (restore && saved.mode !== k._displayMode) k._assignDisplayMode(saved.mode, false);
    if (restore && saved.floor >= 0 && this.info()?.n > saved.floor) this.take(saved.floor);
    k._drawNow();
  }
  /** Shows the floor a room is on, when it is not the one that is seen. Gives how high up the room is, 0 on the lowest and while the floors stand apart: there every room is seen. */
  toRoom(r) {
    const v = this.info(), i = (r && r.storey) || 0; if (!r || !v || this.apart) return 0;
    if (i !== this.selected && (this.selected >= 0 || i !== (v.ground || 0))) this.choose(i);
    return i === this.selected ? Math.max(0, r.y || 0) : 0;
  }
  choose(i) {
    if (this.roofView) { this.leaveRoof(i >= 0); if (this.selected === i) { this.update(this.k._hass); return; } }
    const k = this.k, v = this.info(); if (!k._scen) return;
    if (i === this.selected) i = -1;
    if (i < 0 && v && v.ground && this.selected >= 0 && k._displayMode === 1) return k._assignDisplayMode(0, !k._withoutMotion());   // seen from outside: displayMode() does the rest
    const dy = this.take(i);
    if (i >= 0 && k._displayMode !== 1) k._assignDisplayMode(1, !k._withoutMotion());

    if (dy && k._controls && !k._view2d) k._fly(k._controls.target.clone().setY(k._controls.target.y + dy), k._cam.position.clone().setY(k._cam.position.y + dy));
    k._message && k._message(i < 0 ? "The whole house is shown." : say("{a} is shown from inside.", { a: this.name(i) }));
    this.html_ = ""; this.update(k._hass); k._drawNow();
  }

  /** The floors above the first lie in the group that is lifted off with the roof. Those that are to be seen are taken out of it, with their walls lowered. */
  takeUp(wanted, low) {
    const k = this.k, g = (this.grp ||= new THREE.Group()), v = this.info(), own = new Set(), sk = 0.5; if (g.parent !== k._scen) k._scen.add(g);
    for (const m of [...k._roof.children]) {
      const storey = this.storeyOf(m); if (storey <= 0 || !wanted(storey)) continue;
      this.relocated.push([m, k._roof, m.scale.y, m.position.y, storey]); g.add(m); for (const c of [].concat(m.material)) own.add(c);
      if (low(storey) && /^(vagg|dorr|fonster)_/.test(m.name)) { m.scale.y = sk; m.position.y = levelY(v, storey) * (1 - sk); }
    }
    // The materials are the same ones: whoever lights a floor or opens a door has hold of them. They only stop fading with the roof.
    this.faded = [...own].map((c) => [c, c.opacity, c.transparent, c.depthWrite]); this.roofMat = k._roofMat; if (this.roofMat) k._roofMat = this.roofMat.filter((c) => !own.has(c)); this.restMat = k._roofMat;
    for (const c of own) { c.opacity = c.userData.baseOp ?? 1; c.transparent = !!c.userData.baseTrans; c.depthWrite = !c.transparent; c.needsUpdate = true; }
  }
  returnTo() {
    for (const [m, g, sy, py] of this.relocated) { m.scale.y = sy; m.position.y = py; g.add(m); }
    for (const [c, opacity, transparent, depthWrite] of this.faded || []) { Object.assign(c, { opacity, transparent, depthWrite }); c.needsUpdate = true; }
    if (this.faded && this.faded.length && this.k._roofMat === this.restMat) { this.k._roofMat = this.roofMat; if (this.k._applyE && this.k._scen) this.k._applyE(); }
    if (this.grp) this.grp.removeFromParent(); this.relocated = []; this.faded = this.roofMat = this.restMat = null;
  }

  // ---- all floors apart (fn/floors-apart.js is fetched the first time) ----
  /** Somebody walks, moves, furnishes or looks at the plan from above: then the house must be whole. */
  busy() { const k = this.k; return !!(k._gaOn || k._view2d || k._fmUp || k._rest || (k._mode && k._mode.activeOnes().length)); }
  /** The mode that opens finds the house whole. */
  lend() { const k = this.k; if (k._mode) { const own = Object.hasOwn(k._mode, "opens") ? k._mode.opens : null, opens = k._mode.opens; k._mode.opens = (id) => { this.together(); return opens.call(k._mode, id); }; this.modeBack = () => { if (own) k._mode.opens = own; else delete k._mode.opens; }; } }
  /** There is something to take apart: more than one room on the floor that is shown. */
  severalRooms() { const d = this.k._data, s = this.shownFloor(); if (this.apart && !this.apart.storeyOnly) return true; return ((d && d.room) || []).filter((r) => (r.storey || 0) === s && r.box).length > 1; }
  shownFloor() { return this.selected >= 0 ? this.selected : groundStorey(this.k._data) || 0; }
  /** The rooms of the floor that is shown, apart (fn/rooms-apart.js). The floor stays chosen, before and after. */
  async toggleRooms() {
    this.leaveRoof();
    const k = this.k; if (this.apart?.storeyOnly) return this.together(true);
    if (this.apart) { const both = !this.apart.combined; this.together(); return this.toggleApart(both); }
    if (this.busy()) { this.tell("Finish what you are doing first. Then the rooms can come apart."); return; }
    const M = await import("./rooms-apart.js"); if (this.apart || this.stopped || !k._scen || !k._renderer || !k._controls || this.busy()) return;
    if (k._displayMode !== 1) k._assignDisplayMode(1, !k._withoutMotion()); if (!this.severalRooms()) return;
    this.scene = k._scen;
    this.apart = new M.RoomsApart({ card: k, info: this.info() || { n: 1, h: 2.7, base: 0, ground: 0 }, clip: this.clip, storey: this.shownFloor(), storeyOnly: true, busy: () => this.busy(), together: () => this.together(), upstairs: new Map() });
    this.lend(); this.apart.start(); this.tell("The rooms are shown apart."); this.html_ = ""; this.update(k._hass); k._drawNow();
  }
  async toggleApart(both = !!this.apart?.storeyOnly) {
    this.leaveRoof();
    const k = this.k; if (this.apart?.combined) { this.together(); return this.toggleRooms(); }
    if (this.apart && !this.apart.storeyOnly) return this.together(true); if (this.apart) this.together();
    if (this.busy()) { this.tell("Finish what you are doing first. Then the floors can come apart."); return; }
    const M = both ? await import("./rooms-apart.js") : await import("./floors-apart.js"), v = this.info(); if (this.apart || this.stopped || !v || !k._scen || !k._renderer || !k._controls || this.busy()) return;
    this.parting = true;   // in a house with a cellar the ground floor is not chosen again meanwhile
    try { if (this.selected >= 0) { if (v.ground) this.take(-1); else this.choose(-1); } if (k._displayMode !== 1) k._assignDisplayMode(1, !k._withoutMotion()); } finally { this.parting = false; }
    this.wallBase(v.base); this.clip.update(v, -1); this.takeUp(() => true, () => true); this.clip.sweep(); this.scene = k._scen;
    const Layout = both ? M.AllRooms : M.Apart;
    this.apart = new Layout({ card: k, combined: both, info: v, clip: this.clip, busy: () => this.busy(), together: () => this.together(),
      edge: () => this.el.offsetLeft + this.el.offsetWidth + 6, upstairs: new Map(this.relocated.map((q) => [q[0], q[4]])), names: (i) => [this.name(i), ...(k._card && k._card.classList.contains("smal") ? [] : [...((this.open || {})[i] || [])].map((x) => say(x)))].join(" · ") });
    this.above(); this.lend();
    this.apart.start(); this.tell("All floors are shown apart."); this.html_ = ""; this.update(k._hass); k._drawNow();
  }
  /** slowly: the floors sink back while the view goes home. Otherwise the house is whole when this returns. */
  together(slowly) {
    const a = this.apart, k = this.k; if (!a) return;
    const done = () => { if (this.apart !== a) return; this.apart = null; if (this.modeBack) this.modeBack(); this.modeBack = null; if (k._scen && !a.storeyOnly) { this.returnTo(); this.wallBase(0); this.above(); } this.html_ = ""; if (k._scen && !this.stopped) { this.update(k._hass); k._drawNow(); } };
    if (slowly) { a.close(done); this.tell(a.storeyOnly ? "The rooms are together again." : "The whole house is shown."); return; }
    a.stop(); done();
  }
  tell(text) { const k = this.k; if (!k._message) return; k._message(text); clearTimeout(this.tellT); this.tellT = setTimeout(() => k._message(""), 4000); }
  /** With the floors apart nothing is hidden for lying above the cut. */
  above() { this.k._storeyAbove = this.apart && !this.apart.storeyOnly ? null : this.clip.top ?? null; }

  displayMode() {
    if (this.roofView && this.k._displayMode !== 0) { this.leaveRoof(false); this.update(this.k._hass); }
    if (this.apart && this.k._displayMode !== 1) this.together();
    if (!this.info()) this.update(this.k._hass);
    if (this.selected >= 0 && this.k._displayMode !== 1) this.choose(-1); else if (!this.toGround()) { this.clip.update(this.info(), this.selected, this.resting != null); this.above(); }
  }
  stop() { this.leaveRoof(false); this.stopped = true; clearTimeout(this.tellT); this.together(); this.clip.clear(); delete this.k._assignDisplayMode; if (this.k._storeys === this) this.k._storeys = null; this.k._storeyBelow = this.k._storey = null; if (this.k._wallBase) { this.k._wallBase = 0; if (this.k._applyE && this.k._scen) this.k._applyE(); } this.returnTo(); this.el.remove(); this.st.remove(); }
}
export default Storeys;

// Its own class: material.clone() copies the planes, and the screensaver puts back the ones it found. This way every copy is recognised.
class StoreyPlane extends THREE.Plane {}
const SLAB = 0.25;   // metres of the floor structure that stay with the floor above it
const isStorey = (material) => material.clippingPlanes?.[0] instanceof StoreyPlane;
/** Where the floor of storey i lies; i = n gives where the next one would lie. info: Storeys.info(), or { n, h } when all are as high. */
export const levelY = (info, i) => (info.at ? info.at[Math.max(0, Math.min(info.n, i))] : (info.base || 0) + i * info.h);
/** The storey that height y is on, from 0 to n - 1. */
export const storeyNr = (info, y) => { if (!info.at) return Math.max(0, Math.min(info.n - 1, Math.floor((y - (info.base || 0)) / info.h))); let i = 0; while (i + 1 < info.n && y >= info.at[i + 1]) i++; return i; };
/** The ground the rooms stand on with a margin for the outer walls: [x0, z0, x1, z1], or null. */
export function reachOf(rooms, margin = 0.4) {
  const boxes = (rooms || []).map(room => room.box).filter(box => Array.isArray(box) && box.length >= 4 && box.slice(0, 4).every(Number.isFinite));
  if (!boxes.length) return null;
  const low = i => Math.min(...boxes.map(box => box[i])) - margin, high = i => Math.max(...boxes.map(box => box[i])) + margin;
  return [low(0), low(1), high(2), high(3)];
}

const GROUND = /^(mark_|ground_plot)/;
const TURF = 0.3, EARTH = 0x7a6048;   // metres: the lawn and the wide ground beyond the plot (scene.js) both lie within this. The colour of the soil round a cellar
/** The soil round an open cellar, from its floor up to the ground, seen from inside only. Follows a slope: where the ground lies as low as the floor there is none. Null when nothing is dug. */
function pit(data, [x0, z0, x1, z1], low) {
  const E = 0.01, corners = [[x0 - E, z0 - E], [x1 + E, z0 - E], [x1 + E, z1 + E], [x0 - E, z1 + E]], pos = [], nor = [];
  corners.forEach((a, i) => {
    const b = corners[(i + 1) % 4], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(l / 0.5)), inward = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
    const at = (j) => { const x = a[0] + (b[0] - a[0]) * j / n, z = a[1] + (b[1] - a[1]) * j / n; return [x, Math.max(low, groundAt(data, x, z) - 0.01), z]; };
    for (let j = 0; j < n; j++) {
      const p = at(j), q = at(j + 1); if (Math.max(p[1], q[1]) - low < 0.02) continue;
      const pl = [p[0], low, p[2]], ql = [q[0], low, q[2]]; pos.push(...pl, ...ql, ...q, ...pl, ...q, ...p); for (let v = 0; v < 6; v++) nor.push(inward[0], 0, inward[1]);
    }
  });
  if (!pos.length) return null;
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: EARTH })); m.name = "cellar_soil"; m.raycast = () => {}; return m;
}

// Restrict the cut to the building footprint so trees remain visible.
export class StoreyClip {
  constructor(card) {
    this.card = card; card._storeyClip = this;
    this.added = event => this.apply(event.child);
    this.materials = new Map();
    this.disposed = event => this.release(event.target);
  }
  /** alone: what lies below the floor is cut away too. For a home without ground, where nothing else stands around it. */
  update(info, selected, alone) {
    const k = this.card; if (this.dug) return;   // somebody walks in the house: dig() decides
    const { base = 0, ground = 0 } = info || {}, i = selected < 0 ? ground : selected, over = info && levelY(info, i + 1);
    const top = info && k._displayMode === 1 ? (i < ground ? Math.min(over, info.level - TURF) : over) - 0.02 : null;   // over a cellar the ground is cut away too
    if (top == null || !k._scen || !k._renderer) return this.clear();
    const reach = reachOf(k._room); if (!reach) return this.clear();
    const edges = alone && selected > 0 ? [top, SLAB - (levelY(info, selected) - base)] : [top, reach[0], -reach[2], reach[1], -reach[3]];
    if (this.scene === k._scen && this.planes.length === edges.length && this.planes.every((p, i) => p.constant === edges[i])) return;
    this.clear();
    const plane = (x,y,z,c) => new StoreyPlane(new THREE.Vector3(x,y,z), c);
    this.planes = edges.length === 2 ? [plane(0,-1,0,edges[0]), plane(0,1,0,edges[1])] : [plane(0,-1,0,edges[0]), plane(-1,0,0,edges[1]), plane(1,0,0,edges[2]),
      plane(0,0,-1,edges[3]), plane(0,0,1,edges[4])];
    this.within = edges.length > 2;
    this.top = k._storeyAbove = top;
    k._renderer.localClippingEnabled = true;
    this.scene = k._scen;
    this.apply(this.scene);
    this.scene.addEventListener("childadded", this.added);
    if (i < ground && k._data && (this.soil = pit(k._data, reach, levelY(info, i)))) this.scene.add(this.soil);
    k._drawNow?.();
  }
  /** Somebody walks indoors in a house with a cellar: the ground is dug away where the cellar is, and nothing else is cut.
   *  on: "in" = seen from inside, out through the windows to the soil round the house; "out" = from the low side of a slope, where only what is within the walls goes. */
  dig(on) {
    const k = this.card; if ((on || null) === (this.dug ? this.dugFor : null) && (!on || this.scene === k._scen)) return;
    const S = k._storeys, info = S && S.info(); if (on && !(info && info.ground && k._scen && k._renderer)) return;
    this.dug = null; this.clear(); if (!on) return; this.dugFor = on;
    const reach = reachOf(k._room.filter(room => (room.storey || 0) < info.ground), on === "out" ? 0.1 : 0.4); if (!reach) return;
    const top = info.base + 0.1, plane = (x, y, z, c) => new StoreyPlane(new THREE.Vector3(x, y, z), c);
    this.dug = new Set(k._scen5?.parts || []); this.within = true;
    this.planes = [plane(0,-1,0,top), plane(-1,0,0,reach[0]), plane(1,0,0,-reach[2]), plane(0,0,-1,reach[1]), plane(0,0,1,-reach[3])];
    k._renderer.localClippingEnabled = true; this.scene = k._scen; this.apply(this.scene); this.scene.addEventListener("childadded", this.added);
    if (on === "in" && (this.soil = pit(k._data, reach, info.base))) this.scene.add(this.soil);
    k._drawNow?.();
  }
  apply(root) {
    root.traverse(obj => {
      if (this.dug && !GROUND.test(obj.name || "") && !obj.userData.ground && !this.dug.has(obj)) return;
      for (const material of [].concat(obj.material || [])) {
        if (!material || material.clippingPlanes === this.planes || material.clippingPlanes && !isStorey(material)) continue;
        if (!this.materials.has(material)) {
          this.materials.set(material, isStorey(material) ? false : material.clipIntersection);
          material.addEventListener("dispose", this.disposed);
        }
        material.clippingPlanes = this.planes;
        material.clipIntersection = this.within;
        material.needsUpdate = true;
      }
    });
  }
  release(material) {
    material.removeEventListener("dispose", this.disposed);
    if (isStorey(material)) {
      material.clippingPlanes = null;
      material.clipIntersection = this.materials.get(material) ?? false;
      material.needsUpdate = true;
    }
    this.materials.delete(material);
  }
  /** A copy of a material that still has a cut of its own, from before. */
  isStale(material) { return !!material && isStorey(material) && material.clippingPlanes !== this.planes; }
  // Somebody else has put planes back that may be older than the present cut.
  sweep() {
    if (this.scene) this.apply(this.scene);
    else this.card._scen?.traverse(obj => { for (const material of [].concat(obj.material || [])) if (material && isStorey(material)) this.release(material); });
  }
  clear() {
    if (!this.scene) return;
    const scene = this.scene;
    scene.removeEventListener("childadded", this.added);
    if (this.soil) { this.soil.removeFromParent(); this.soil.geometry.dispose(); this.soil.material.dispose(); this.soil = null; }
    for (const material of this.materials.keys()) this.release(material);
    this.scene = this.planes = this.top = this.card._storeyAbove = null;
    if (scene === this.card._scen) this.sweep();
    this.card._drawNow?.();
  }
}
