

import { esc, ICON, ovStatus, ovIndoor, styleEl } from "../overview.js";
import { FindField, FIND_CSS } from "./find.js";
import { stateWord } from "./text.js";
import { t, say } from "./lang.js";

const CSS = FIND_CSS + `
  .barnvakt .bvgrp{flex:1 1 100%;display:flex;flex-wrap:wrap;gap:8px;align-items:center}
  .barnvakt .bvgrp[hidden]{display:none}
  .barnvakt .bvgrp>h3{flex:1 1 100%;margin:4px 0 0;font-size:var(--sg-fs)}
  .barnvakt .bvrumgrid{flex:1 1 100%;display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));grid-auto-rows:1fr;gap:8px}
  .barnvakt .ovinne{flex:1 1 100%;display:flex;flex-wrap:wrap;gap:8px}
  .barnvakt .bvsida{flex:1 1 100%;display:flex;flex-wrap:wrap;gap:8px}
  .barnvakt .bvrum{min-height:64px;overflow-wrap:anywhere;padding:6px 12px;font-size:var(--sg-fs);text-align:left;display:flex;flex-direction:column;justify-content:center;line-height:1.25}
  .barnvakt .bvrum small{font-size:var(--sg-fs-s);opacity:.95}
  .barnvakt .bvrum[aria-pressed="true"] small{opacity:1}
  .barnvakt .bvlas{flex:1 1 100%;margin:0;padding:0;list-style:none;font-size:var(--sg-fs)}
  .barnvakt .bvlas li{display:flex;flex-wrap:wrap;gap:0 8px;padding:4px 0;overflow-wrap:anywhere}
  .barnvakt .bvlas .oppet{color:var(--sg-varning)}
  .barnvakt .bvtvh{display:flex;justify-content:space-between}
  .barnvakt .bvtvh span{width:106px;text-align:center;font-weight:400;color:var(--sg-text-2)}
  .barnvakt .bvtv{display:flex;gap:6px;align-items:center;flex:1 1 100%}
  .barnvakt .bvtv>.sg-brytare{flex:1 1 0}
  .barnvakt .bvtv button{min-width:50px;min-height:44px}
  .barnvakt .bvtv [data-bv=vol]{flex:0 0 50px;padding:0;font-size:var(--sg-fs-l)}
  .barnvakt button:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px}`;

/** The locks of the home, the one on the front door first: the babysitter sees whether they are locked but has no control for them. */
export function lockRows(k, h) {
  const first = k._data && k._data.entityList && k._data.entityList.read, out = (r) => !!r && !!(r.hidden || r.hidden_by || r.disabled_by || r.entity_category);
  return Object.keys((h && h.states) || {}).filter((e) => e.startsWith("lock.") && !out((h.entities || {})[e]))
    .map((e) => ({ id: e, nameLabel: k._name(e), modeKey: t(h, stateWord(h, h.states[e])), open: ["unlocked", "unlocking", "open", "opening", "jammed"].includes(h.states[e].state) }))
    .sort((a, b) => (b.id === first) - (a.id === first) || a.nameLabel.localeCompare(b.nameLabel));
}

export default {
  start(ctx) {
    this.k = ctx.card; this.sig = "";
    this.rad = this.k._ovRow("barnvakt");
    this.rad.classList.add("barnvakt", "brattom");
    const style = styleEl(CSS);
    this.indoor = ovIndoor();
    this.status = ovStatus("dolt");
    this.rad.append(style, this.indoor, this.status);
    this.rad.addEventListener("click", (e) => this.click(e));
    this.rad.addEventListener("input", (e) => { const s = e.target.closest(".bvsida"); if (s) s.classList.toggle("soker", !!e.target.value.trim()); });
    this.draw(); this.update(this.k._hass);
  },
  tvPlayer(t) {
    const h = this.k._hass, st = (e) => h && h.states && h.states[e];
    const ok = t.player.filter((e) => st(e) && !["unavailable", "unknown"].includes(st(e).state));
    return ok.find((e) => this.k._control.turnedOn(e)) || ok[0] || null;
  },
  draw() {
    const d = this.k._data, room = d.roomGroups.filter((g) => g.light.length);
    const tv = (d.tv || []).map((t, i) => `<div class="bvtv" data-tv="${i}">
      <button type="button" class="sg-brytare" role="switch" data-bv="tv" data-i="${i}" aria-checked="false"><span class="sg-br-namn">${esc(t.nameLabel)}</span><span class="sg-br-lage">Off</span><span class="sg-br-spar" aria-hidden="true"></span></button>
      <button type="button" data-bv="vol" data-d="down" data-i="${i}" aria-label="${esc(say("{a}: volume down", { a: t.nameLabel }))}">−</button>
      <button type="button" data-bv="vol" data-d="up" data-i="${i}" aria-label="${esc(say("{a}: volume up", { a: t.nameLabel }))}">+</button></div>`).join("");
    this.indoor.innerHTML = `${ICON.home}<span class="ovt"><b>Babysitter mode</b> – tap a room to turn the lights on or off.</span>
      <div class="bvgrp" role="group" aria-labelledby="bvlas" hidden><h3 id="bvlas">Locks</h3><ul class="bvlas" aria-live="polite"></ul></div>
      <div class="bvgrp" role="group" aria-label="The rooms' lamps"><h3>Lights</h3><div class="bvrumgrid">${room.map((g) => `<button type="button" class="bvrum" data-bv="room" data-g="${esc(g.id)}" aria-pressed="false"><span>${esc(g.nameLabel).replace(/\//g, "/<wbr>")}</span><small></small></button>`).join("")}</div></div>
      <div class="bvsida">${tv ? `<div class="bvgrp" role="group" aria-label="TV"><h3 class="bvtvh">TV<span aria-hidden="true">Volume</span></h3>${tv}</div>` : ""}
      <div class="bvgrp"><h3 id="bvhitta">Find</h3><div class="bvsok" role="group" aria-labelledby="bvhitta"></div></div></div>`;
    this.sig = "";
    const q = this.field ? this.field.q : ""; if (this.field) this.field.stop();
    this.field = new FindField(this.k, this.indoor.querySelector(".bvsok"), { id: "bvsok", what: ["fire extinguisher", "fire extinguisher"] });
    if (q) { this.field.inp.value = this.field.q = q; this.field.draw(); }
  },
  update(h) {
    if (!h || !h.states || !this.k._data) return;
    const k = this.k, d = k._data, rad = [];
    for (const g of d.roomGroups) if (g.light.length) rad.push(g.light.filter((e) => k._on(e)).length);
    const tv = (d.tv || []).map((t) => { const e = this.tvPlayer(t), s = e && h.states[e]; return s ? s.state : "x"; });
    const locks = lockRows(k, h), list = this.indoor.querySelector(".bvlas");
    const sig = rad.join() + "|" + tv.join() + "|" + locks.map((l) => l.nameLabel + l.modeKey).join();
    if (sig === this.sig) return;
    this.sig = sig;
    const rows = locks.map((l) => `<li><span>${esc(l.nameLabel)}</span><b${l.open ? ' class="oppet"' : ""}>${esc(l.modeKey)}</b></li>`).join("");
    if (list && list.__rows !== rows) { list.__rows = rows; list.innerHTML = rows; list.parentNode.hidden = !rows; }
    for (const b of this.indoor.querySelectorAll('[data-bv="room"]')) {
      const g = k._groupData(b.dataset.g), n = g.light.filter((e) => k._on(e)).length, turnedOn = n > 0;
      b.setAttribute("aria-pressed", String(turnedOn));
      b.querySelector("small").textContent = turnedOn ? (g.light.length > 1 ? say("lit ({n} of {m})", { n, m: g.light.length }) : say("lit")) : say("off (light)");
      b.setAttribute("aria-label", say(turnedOn ? "{a}, lit. Tap to turn off" : "{a}, off. Tap to turn on", { a: g.nameLabel }));
    }
    (d.tv || []).forEach((t, i) => {
      const b = this.indoor.querySelector(`[data-bv="tv"][data-i="${i}"]`); if (!b) return;
      const e = this.tvPlayer(t), s = e && h.states[e], turnedOn = !!s && k._control.tvRunning(t);
      b.querySelector(".sg-br-lage").textContent = say(!s ? "Not responding" : turnedOn ? "On" : "Off"); b.disabled = !s;
      b.setAttribute("aria-checked", String(turnedOn)); b.setAttribute("aria-label", t.nameLabel + (s ? "" : `, ${say("not responding")}`));
      for (const v of this.indoor.querySelectorAll(`[data-bv="vol"][data-i="${i}"]`)) v.disabled = !turnedOn;
    });
  },
  click(e) {
    const b = e.target.closest("button[data-bv]"); if (!b) return;
    const k = this.k, d = k._data, type = b.dataset.bv;
    if (type === "room") {
      const g = k._groupData(b.dataset.g), turnedOn = g.light.some((x) => k._on(x));
      k._control.assign(g.light, !turnedOn, { nameLabel: g.nameLabel, undo: true });
    } else if (type === "tv" || type === "vol") {
      const t = d.tv[Number(b.dataset.i)], ent = this.tvPlayer(t); if (!ent) return;
      if (type === "tv") { k._control.tvToggle(t); }
      else k._call("media_player", b.dataset.d === "up" ? "volume_up" : "volume_down", ent);
    }
  },
  stop() {
    if (this.field) this.field.stop();
    const k = this.k; if (!k) return;
    k._highlight && k._highlight("selected", null);
    k._ovTakeAway("barnvakt");
  },
};
