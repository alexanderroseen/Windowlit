

import { esc } from "../overview.js";
import { furnitureOf } from "./kit.js";
import { hhmm, shortDate, say, byName, zoneOf } from "./lang.js";
import { sameDay } from "./night-hours.js";
import { hidden, hushed, hushText, secret } from "./private-find.js";
import { pictureHtml, mount } from "./person-picture.js";
import { ask, canAsk, roomOf } from "./ask-house.js";

export const FIND_CSS = `.hittaf{flex:1 1 100%;display:flex;flex-wrap:wrap;gap:8px;align-items:center}
  .hittaf input[type=search]{font:inherit;font-size:var(--sg-fs);min-height:44px;box-sizing:border-box;border-radius:var(--sg-r);border:1px solid var(--sg-kant);background:var(--sg-kontroll);color:var(--sg-text);padding:0 10px;flex:1 1 200px;max-width:360px;min-width:0}
  .hittaf input[type=search]::placeholder{color:var(--sg-text-3)}
  .hittaf input:focus-visible,.hittaf button:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px}
  .hittaf .hres{flex:1 1 100%;display:flex;flex-direction:column;gap:6px}
  .hittaf .hres:empty{display:none}
  .hittaf .hgrp{margin:4px 0 0;font-size:var(--sg-fs-s);font-weight:600;color:var(--sg-text-2)}
  .hittaf ul{display:flex;flex-wrap:wrap;gap:6px;margin:0;padding:0;list-style:none}
  .hittaf ul button{min-height:44px;border:1px solid var(--sg-kant);border-radius:var(--sg-r);background:var(--sg-kontroll);color:var(--sg-text);padding:0 12px;text-align:left}
  .hittaf ul button small{font-size:var(--sg-fs-s);color:var(--sg-text-2);margin-left:6px}
  /* the same rows as the rooms in Control */
  .hittaf .hrad{gap:0 16px;padding:0 12px;overflow:hidden;border-radius:16px;background:var(--sg-yta-2)}
  .hittaf .hrad li{flex:1 1 9.5em;max-width:22em;min-width:min-content;border-top:1px solid var(--sg-harlinje);position:relative;top:-1px}
  .hittaf .hrad.hrad li>button{width:100%;min-height:3.5rem;display:flex;align-items:center;gap:10px;padding:6px 0;border:0;border-radius:0;background:none;line-height:1.3;overflow-wrap:break-word}
  .hittaf .hrad.hrad li>button:hover{text-decoration:underline;text-underline-offset:.2em}
  .hittaf .hstat{flex:1 1 100%;margin:0;font-size:var(--sg-fs);color:var(--sg-text-2);min-height:0}
  .hittaf .hstat:empty{display:none}
  .hittaf .hask{flex:1 1 100%;display:flex;flex-direction:column;gap:6px}
  .hittaf .hask[hidden]{display:none}
  .hittaf .hask>button{min-height:3.5rem;box-sizing:border-box;padding:6px 12px;text-align:left;font:inherit;line-height:1.3;overflow-wrap:anywhere;border:1px solid var(--sg-kant);border-radius:16px;background:var(--sg-kontroll);color:var(--sg-text)}
  .hittaf .hask>button[aria-busy=true]{color:var(--sg-text-2)}
  .hittaf .hask>p{margin:0 0 8px;font-size:var(--sg-fs);line-height:1.4;color:var(--sg-text);white-space:pre-line;overflow-wrap:anywhere}
  .hittaf .hask>p:empty{display:none}`;

const TYPE = { light: "lampItem", switch: "breaker", fan: "fan", cover: "garage door or blind", lock: "lock", binary_sensor: "sensor", sensor: "sensor",
  climate: "heating", media_player: "player", camera: "camera", vacuum: "robot", lawn_mower: "robot", alarm_control_panel: "alarm", person: "person" };

const SENSITIVE = new Set(["lock", "camera", "alarm_control_panel", "cover", "person"]);
const SENSOR_CLS = ["temperature", "humidity", "carbon_dioxide", "power"];
const norm = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
const PERSON = { home: "home", not_home: "away", unknown: "unknown", unavailable: "unknown" };

/** What a mesh is a piece of: the thing the model lists it under, or the mesh that has the name without the last words. null when it is a thing of its own, as a
    webcam is that stands in the list of its desk. What it is called says nothing: a rail is a piece, a clothes rail is not. */
function wholeOf(k, n) {
  const g = furnitureOf(k._data, n); if (g === n || !n.startsWith(g + "_")) return null;
  return Object.hasOwn(k._data.furnishings || {}, g) || k._isItems(g) ? g : null;
}

export function candidates(k) {
  const h = k._hass, why = hushed(k), sig = `${why}|${Object.keys((h && h.states) || {}).length}|${!!k._entBuilt}|${k.profileAllows("lock.x")}${k.profileAllows("person.x")}${k.profileAllows("switch.x")}|${k.isAdmin()}`;
  if (k._findKnown && k._findKnown.sig === sig) return k._findKnown.itemList;
  const itemList = [...(k._data.roomGroups || []).map((g) => ({ type: "room", id: g.id, nm: g.nameLabel, label: "room" }))];
  const per = new Map(), things = new Set();
  for (const n of new Set([...Object.keys(k._meshPerName || {}), ...k._objBox().keys()])) {
    if (!k._isItems(n) || hidden(k, n, why)) continue;
    const thing = k._plotItem(n);
    if (thing) { if (!things.has(thing)) { things.add(thing); itemList.push({ type: "items", id: n, nm: k._itemsName(thing), label: "object" }); } continue; }
    const whole = wholeOf(k, n), nm = k._itemsName(whole || n); if (!nm) continue;
    if (whole) { const x = per.get(nm) || { nm, n, count: 0 }; (x.parts ||= new Set()).add(k._itemsName(n)); per.set(nm, x); continue; }
    const x = per.get(nm) || { nm, n, count: 0 }; x.count++; per.set(nm, x);
  }
  for (const x of per.values()) if (x.count <= 2 && ![...per.values()].some((m) => m.count && m !== x && x.nm.startsWith(m.nm + " "))) itemList.push({ type: "items", id: x.n, nm: x.nm, label: "object", ...(x.parts ? { parts: [...x.parts] } : {}) });
  if (h && h.states) {
    let ank = {}; try { ank = k._entAnchor(); } catch (e) { k._error("search: anchors", e); }
    const finns = new Set(itemList.map((x) => norm(x.nm)));
    for (const [id, st] of Object.entries(h.states)) {
      const dom = id.split(".")[0]; if (!TYPE[dom] || (SENSITIVE.has(dom) && !k.profileAllows(id)) || secret(k, id, why)) continue;
      if (dom === "sensor" && !SENSOR_CLS.includes(st.attributes.device_class)) continue;
      const nm = String(st.attributes.friendly_name || id).trim();
      if (dom === "person") { itemList.push({ type: "person", id, nm, label: "person" }); continue; }
      if (!(ank[id] || (k._entMesh && k._entMesh.has(id)) || k._entRoom(id))) continue;
      if (finns.has(norm(nm))) continue;
      itemList.push({ type: "ent", id, nm, label: TYPE[dom] });
    }
  }
  k._findKnown = { sig, itemList };
  return itemList;
}

export function search(k, q, max = 8) {
  const n = norm(q).trim(); if (n.length < 2) return [];
  const ex = String(q).toLowerCase().trim(), e = (x) => (String(x.nm || "").toLowerCase().includes(ex) ? 0 : 1);
  const p = (x) => { const t = norm(x.nm); return t.startsWith(n) ? 0 : (" " + t).includes(" " + n) ? 1 : t.includes(n) ? 2 : (x.parts || []).some((q) => norm(q).includes(n)) ? 3 : 9; };   // 3: only a piece of it is called so, as the pot of a plant
  return candidates(k).map((x) => [p(x), x]).filter(([v]) => v < 9)
    .sort((a, b) => a[0] - b[0] || e(a[1]) - e(b[1]) || (a[1].type === "room" ? 0 : 1) - (b[1].type === "room" ? 0 : 1) || byName(a[1].nm, b[1].nm))
    .slice(0, max).map(([, x]) => x);
}

export function ga(k, x) {
  if (x.type === "items" ? hidden(k, x.id) : x.type !== "room" && secret(k, x.id)) return hushText();   // found before the guests came
  const fly = (c, dist) => { if (k._roomAt(c.x, c.z, c.y) && k._displayMode !== 1) k._assignDisplayMode(1, !k._withoutMotion()); k._flyTo(c.x, c.z, dist, c.y); };
  const var_ = (c) => { const r = c && k._roomAt(c.x, c.z, c.y); return r && r.nameLabel ? ` ${say("is in {a}", { a: r.nameLabel.toLowerCase() })}` : ""; };
  if (x.type === "room") { k._chooseGroup(x.id, true); return say("Showing {a}.", { a: x.nm }); }
  if (x.type === "person") {
    const st = k._hass && k._hass.states[x.id]; if (!st) return `${x.nm}: ${say("unknown")}.`;
    const d = st.last_changed ? new Date(st.last_changed) : null, today = d && sameDay(d, Date.now(), zoneOf(k._hass));
    const when = !d ? "" : (today ? "" : shortDate(k._hass, +d) + " ") + hhmm(k._hass, d);
    return `${say(PERSON[st.state] ? "{a} is {b}" : "{a} is in {b}", { a: x.nm, b: PERSON[st.state] ? say(PERSON[st.state]) : st.state })}${when ? ` (${say("since {k}", { k: when })})` : ""}.`;
  }
  if (x.type === "items") {
    const bx = k._thingBox(x.id), c = bx && bx.getCenter(k._cam.position.clone()); if (!c) return say("Cannot find {a} in the house.", { a: x.nm });
    fly(c, 5); k._highlight("selected", x.id, k._plotItem(x.id) ? bx.clone().expandByScalar(0.05) : undefined); k._drawNow();
    return `${x.nm}${var_(c)}. ${say("Highlighted in 3D.")}`;
  }
  const c = k._entPoint(x.id); if (!c) return say("Cannot find {a} in the house.", { a: x.nm });
  fly(c, 6);
  let mark = true;
  if (k._entMesh && k._entMesh.has(x.id) && k._entMesh.get(x.id).visible) k._showEnt(x.id);
  else if (x.id.startsWith("light.")) k._highlightLampItem(x.id);
  else mark = false;
  k._drawNow();
  return `${x.nm}${var_(c)}. ${say(mark ? "Highlighted in 3D." : "The camera shows the location.")}`;
}

const GROUP = { room: "Rooms", "object": "Items", lampItem: "Lights", sensor: "Sensors", breaker: "Switches", person: "People", camera: "Cameras", robot: "Robots" };

export function searchExample(rooms, what = "smoke alarm") {
  const room = rooms.find(Boolean);
  return say(room ? "e.g. {a}, {b}, freezer" : "e.g. {b}, freezer", { a: room, b: say(what) });
}

export const mayAsk = (k) => canAsk(k._hass, hushed(k));

export class FindField {
  constructor(k, el, { id = "hitta-sok", label = "Find", what, example, groups = false, suggestion = false } = {}) {
    this.k = k; this.el = el; this.hits = []; this.q = ""; this.groups = groups; this.suggestion = suggestion;
    el.classList.add("hittaf");
    const hint = example || searchExample(((k._data && k._data.roomGroups) || []).map((g) => g.nameLabel), what);
    el.innerHTML = `<label for="${id}" class="dolt">${esc(label)}</label><input id="${id}" type="search" placeholder="${esc(hint)}" autocomplete="off" enterkeyhint="search">
      <div class="hres"></div><p class="hstat" role="status" aria-live="polite"></p>${groups ? `<div class="hask" hidden><h3 class="hgrp">Ask Home Assistant</h3><button type="button" data-ask aria-label="Ask Home Assistant"></button><p role="status" aria-live="polite"></p></div>` : ""}`;
    this.askBox = el.querySelector(".hask"); if (this.askBox) this.askBox.querySelector("button").addEventListener("click", () => this.ask());
    this.inp = el.querySelector("input"); this.ul = el.querySelector(".hres"); this.stat = el.querySelector(".hstat");
    this.inp.addEventListener("input", () => { this.ticket = null; this.q = this.inp.value; if (this.askBox) this.askBox.querySelector("p").textContent = ""; this.draw(); });   // an answer never stands under another question
    this.inp.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && this.hits[0] && this.q.trim().length >= 2) { e.preventDefault(); this.choose(0); }
      else if (e.key === "Enter" && !this.hits.length && this.words() > 1 && this.askable()) { e.preventDefault(); this.ask(); }
      else if (e.key === "Escape" && this.inp.value) { e.stopPropagation(); this.inp.value = this.q = ""; this.draw(); }
    });
    el.addEventListener("keydown", (e) => {
      const step = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (!step) return;
      const alla = [...this.ul.querySelectorAll("button[data-i]")]; if (!alla.length) return;
      const i = e.target === this.inp ? -1 : alla.indexOf(e.target); if (i < 0 && e.target !== this.inp) return;
      e.preventDefault();
      const n = i + step; (n < 0 ? this.inp : alla[Math.min(n, alla.length - 1)]).focus();
    });
    this.ul.addEventListener("click", (e) => { const b = e.target.closest("button[data-i]"); if (b) this.choose(Number(b.dataset.i)); });
    if (suggestion) this.draw();
  }
  draw() {
    let t = []; const card = this.q.trim().length < 2;
    try { t = card ? (this.suggestion ? candidates(this.k).filter((x) => x.type === "room") : []) : search(this.k, this.q, this.groups ? 12 : 8); } catch (e) { this.k._error("find", e); }
    this.hits = t; if (t.some((x) => x.type === "person")) mount(this.k.shadowRoot, () => this.k._hassLive || this.k._hass);
    const face = (x) => (x.type === "person" ? pictureHtml(this.k._hassLive || this.k._hass, x.id, { name: x.nm, size: 28, beside: true }) + " " : "");
    const button = (x) => `<li><button type="button" data-i="${t.indexOf(x)}">${face(x)}${esc(x.nm)}${this.groups ? "" : `<small>${esc(x.label)}</small>`}</button></li>`;
    if (!t.length) this.ul.innerHTML = "";
    else if (!this.groups) this.ul.innerHTML = `<ul aria-label="Results">${t.map(button).join("")}</ul>`;
    else {
      const g = new Map(); for (const x of t) { const n = card ? "Suggestions: rooms" : GROUP[x.label] || x.label[0].toUpperCase() + x.label.slice(1); (g.get(n) || g.set(n, []).get(n)).push(x); }
      this.ul.innerHTML = [...g].map(([n, xs]) => `<h3 class="hgrp">${esc(n)}</h3><ul class="hrad" aria-label="${esc(n)}">${xs.map(button).join("")}</ul>`).join("");
    }
    this.stat.textContent = card ? "" : t.length ? say(t.length === 1 ? "{n} hit." : "{n} hits.", { n: t.length }) : say("Nothing found. Try another word, for example a room.") + (hushed(this.k) ? " " + hushText() : "");
    this.why = hushed(this.k); this.drawAsk(t.length);
  }
  words() { return this.q.trim().split(/\s+/).filter(Boolean).length; }
  askable() { return !!this.askBox && mayAsk(this.k); }
  /** A whole sentence, or a word that nothing in the house has, can be asked. A word that gave results is a search and nothing else. */
  drawAsk(hits) {
    const A = this.askBox; if (!A) return;
    const may = (this.may = this.askable()), q = this.q.trim(), on = may && q.length > 2 && (!hits || this.words() > 1), b = A.querySelector("button");
    if (!may) { this.ticket = null; A.querySelector("p").textContent = ""; this.talk = null; }   // an answer may tell about people and locks: it goes when the guests come
    A.hidden = !on && !A.querySelector("p").textContent; b.hidden = !on; if (!this.busy) this.nameAsk(b, q);
    if (on && !hits && this.words() > 1) this.stat.textContent = say("Press Enter to ask Home Assistant.");
  }
  nameAsk(b, q) { b.textContent = q; b.setAttribute("aria-label", say("Ask Home Assistant: {a}", { a: q })); }
  async ask() {
    const q = this.q.trim(), k = this.k; if (!q || this.busy || !this.askable()) return;
    const b = this.askBox.querySelector("button"), p = this.askBox.querySelector("p");
    this.busy = true; b.setAttribute("aria-busy", "true"); this.nameAsk(b, q); p.textContent = say("Asking Home Assistant …"); this.askBox.hidden = false;
    const ticket = this.ticket = {}, user = k._hass.user?.id, current = () => this.ticket === ticket && !this.gone && this.askable() && k._hass.user?.id === user && this.q.trim() === q;
    let a = null, told = "";
    try { a = await ask(k._hass, q, { id: this.talk, current }); told = a.text || say(a.error ? "Home Assistant could not answer that." : "Done."); }
    catch (e) { k._error("find: ask", e); told = say(e && e.code === "late" ? "No answer came. Look at the house before you ask again: it may have been done." : "Home Assistant could not answer that."); }
    this.busy = false; b.removeAttribute("aria-busy");
    if (this.gone) return;
    if (!current()) { p.textContent = ""; this.talk = null; return this.drawAsk(this.hits.length); }
    if (a) this.talk = a.id;
    p.textContent = told; this.drawAsk(this.hits.length); this.stat.textContent = ""; if (!a || a.error) return;
    try {
      const d = k._data, G = k._roomGroup, of = (r) => (r && G[r] ? G[r].id : null);   // an open kitchen and living room are one place
      const id = roomOf(a, q, d.roomGroups.map((g) => ({ id: g.id, name: g.nameLabel })), { ofArea: (x) => of((d.regions || {})[x]), ofEntity: (x) => of(k._entRoom(x)) }), g = id && k._groupData(id);
      if (g) { k._flyGroup(g); k._drawNow(); }
    } catch (e) { k._error("find: turn to the room", e); }
  }
  choose(i) {
    const x = this.hits[i]; if (!x) return;
    let txt; try { txt = ga(this.k, x); } catch (e) { this.k._error("find: go there", e); txt = say("Could not show {a}.", { a: x.nm }); }
    this.stat.textContent = txt;
    this.k._message(txt); clearTimeout(this.withT); this.withT = setTimeout(() => this.k._message(""), 4000);
  }
  /** The guests came or went while the results were on the screen. */
  update() { if (hushed(this.k) !== this.why) this.draw(); else if (this.askBox && this.askable() !== this.may) this.drawAsk(this.hits.length); }
  stop() { clearTimeout(this.withT); this.gone = true; }
}

export default {
  start(ctx) { this.k = ctx.card; if (this.k._searchPanel) this.k._searchPanel.sync(); },
  update() { const P = this.k && this.k._searchPanel; if (P && P.open && P.field) P.field.update(); },
  stop() {
    if (this.k) { this.k._highlight && this.k._highlight("selected", null); if (this.k._searchPanel) this.k._searchPanel.sync(); }
  },
};
