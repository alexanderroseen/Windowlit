// Hitta (GENOMGANG #8): sök rum, föremål, enheter och personer → kameran flyger dit och markerar.
// Kärnan (kandidater, sok, ga) och fältet HittaFalt delas med Barnvaktspanelen (fn/barnvakt.js) – en sökning i hela kortet.
// Bara visning: lås, kameror, larm, portar och personer som profilen spärrar (kort.profilTillater) visas inte.
import { esc } from "../oversikt.js";
import { lang } from "./sprak.js";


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
  .hittaf .hstat{flex:1 1 100%;margin:0;font-size:var(--sg-fs);color:var(--sg-text-2);min-height:0}
  .hittaf .hstat:empty{display:none}`;

// byggdelar och delar av föremål ("Kök frys handtag", "Utekök golv plattor") är inget man letar efter
const PART = /(^|\s)(golv|plattor|tegel|staket|skiva|handtag|list|ben|karm|ram|sockel|vägg|vagg|tak|bank|kant|stolpe|regel|panel|fot|lock)(\s|\d|$)/i;
const TYPE = { light: "lampItem", switch: "breaker", fan: "fläkt", cover: "port/gardin", lock: "lås", binary_sensor: "sensor", sensor: "sensor",
  climate: "värme", media_player: "player", camera: "camera", vacuum: "robot", lawn_mower: "robot", alarm_control_panel: "alarm", person: "person" };
// sökning är bara visning: övriga givare och lampor får alla hitta, men var lås, kameror, larm, portar och personer finns följer profilen
const SENSITIVE = new Set(["lock", "camera", "alarm_control_panel", "cover", "person"]);
const SENSOR_CLS = ["temperature", "humidity", "carbon_dioxide", "power"];   // övriga sensorer (batteri, signal …) är brus i en sökning
const norm = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
const PERSON = { home: "hemma", not_home: "borta", unknown: "okänt", unavailable: "okänt" };

export function candidates(k) {
  const h = k._hass, sig = `${Object.keys((h && h.states) || {}).length}|${!!k._entBuilt}|${k.profileAllows("lock.x")}${k.profileAllows("person.x")}${k.profileAllows("switch.x")}|${k.isAdmin()}`;
  if (k._findKnown && k._findKnown.sig === sig) return k._findKnown.itemList;
  const itemList = [...(k._data.roomGroups || []).map((g) => ({ type: "room", id: g.id, nm: g.nameLabel, label: "room" }))];
  const per = new Map(), things = new Set();
  for (const n of new Set([...Object.keys(k._meshPerName || {}), ...k._objBox().keys()])) {
    if (!k._isItems(n)) continue;
    const thing = k._plotItem(n);   // R6: hela förrådet, inte varje bräda
    if (thing) { if (!things.has(thing)) { things.add(thing); itemList.push({ type: "items", id: n, nm: k._itemsName(thing), label: "föremål" }); } continue; }
    const nm = k._itemsName(n); if (!nm) continue;
    const x = per.get(nm) || { nm, n, count: 0 }; x.count++; per.set(nm, x);
  }
  for (const x of per.values()) if (x.count <= 2 && !PART.test(x.nm) && ![...per.keys()].some((m) => m !== x.nm && x.nm.startsWith(m + " "))) itemList.push({ type: "items", id: x.n, nm: x.nm, label: "föremål" });
  if (h && h.states) {
    let ank = {}; try { ank = k._entAnchor(); } catch (e) { k._error("hitta: ankare", e); }
    const finns = new Set(itemList.map((x) => norm(x.nm)));
    for (const [id, st] of Object.entries(h.states)) {
      const dom = id.split(".")[0]; if (!TYPE[dom] || (SENSITIVE.has(dom) && !k.profileAllows(id))) continue;
      if (dom === "sensor" && !SENSOR_CLS.includes(st.attributes.device_class)) continue;
      const nm = String(st.attributes.friendly_name || id).trim();
      if (dom === "person") { itemList.push({ type: "person", id, nm, label: "person" }); continue; }
      if (!(ank[id] || (k._entMesh && k._entMesh.has(id)) || k._entRoom(id))) continue;   // ingen plats i huset
      if (finns.has(norm(nm))) continue;
      itemList.push({ type: "ent", id, nm, label: TYPE[dom] });
    }
  }
  k._findKnown = { sig, itemList };
  return itemList;
}

// rangordning: början av namnet > början av ett ord > någonstans; vid lika: exakt tecken (å/ä/ö) före, sedan rum före annat (NAV-N3b)
export function search(k, q, max = 8) {
  const n = norm(q).trim(); if (n.length < 2) return [];
  const ex = String(q).toLowerCase().trim(), e = (x) => (String(x.nm || "").toLowerCase().includes(ex) ? 0 : 1);   // "kö" → Kök före Kontor
  const p = (x) => { const t = norm(x.nm); return t.startsWith(n) ? 0 : (" " + t).includes(" " + n) ? 1 : t.includes(n) ? 2 : 9; };
  return candidates(k).map((x) => [p(x), x]).filter(([v]) => v < 9)
    .sort((a, b) => a[0] - b[0] || e(a[1]) - e(b[1]) || (a[1].type === "room" ? 0 : 1) - (b[1].type === "room" ? 0 : 1) || a[1].nm.localeCompare(b[1].nm, "sv"))
    .slice(0, max).map(([, x]) => x);
}

// flyger dit och markerar; returnerar texten till statusraden
export function ga(k, x) {
  const fly = (c, dist) => { if (k._roomAt(c.x, c.z) && k._displayMode !== 1) k._assignDisplayMode(1, !k._withoutMotion()); k._flyTo(c.x, c.z, dist); };
  const var_ = (c) => { const r = c && k._roomAt(c.x, c.z); return r && r.nameLabel ? ` finns i ${r.nameLabel.toLowerCase()}` : ""; };
  if (x.type === "room") { k._chooseGroup(x.id, true); return `Visar ${x.nm}.`; }
  if (x.type === "person") {
    const st = k._hass && k._hass.states[x.id]; if (!st) return `${x.nm}: okänt.`;
    const d = st.last_changed ? new Date(st.last_changed) : null, today = d && d.toDateString() === new Date().toDateString();
    const when = !d ? "" : (today ? "" : d.toLocaleDateString(globalThis.sgLoc || "sv-SE", { day: "numeric", month: "short" }) + " ") + d.toLocaleTimeString("sv-SE", { hour: "2-digit", minute: "2-digit" });
    return `${x.nm} är ${PERSON[st.state] || `i ${st.state}`}${when ? ` (sedan ${when})` : ""}.`;
  }
  if (x.type === "items") {
    const bx = k._thingBox(x.id), c = bx && bx.getCenter(k._cam.position.clone()); if (!c) return `Hittar inte ${x.nm} i huset.`;
    fly(c, 5); k._highlight("selected", x.id, k._plotItem(x.id) ? bx.clone().expandByScalar(0.05) : undefined); k._drawNow();
    return `${x.nm}${var_(c)}. Markerad i 3D.`;
  }
  const c = k._entPoint(x.id); if (!c) return `Hittar inte ${x.nm} i huset.`;
  fly(c, 6);
  let mark = true;
  if (k._entMesh && k._entMesh.has(x.id) && k._entMesh.get(x.id).visible) k._showEnt(x.id);
  else if (x.id.startsWith("light.")) k._highlightLampItem(x.id);
  else mark = false;   // utan symbol på kartan finns inget att markera – kameran visar platsen
  k._drawNow();
  return `${x.nm}${var_(c)}.${mark ? " Markerad i 3D." : " Kameran visar platsen."}`;
}

// sökfältet med träffar och statusrad; samma i Sök i bilden (fn/sok.js) och i Barnvaktspanelen.
// grupper: träffarna under rubriker (Rum, Saker, Lampor …) som i Google Maps; forslag: tom ruta visar rummen som förslag.
// Pil ned från rutan går till första träffen, pilarna flyttar mellan träffarna, pil upp från den första tillbaka till rutan.
const GROUP = { room: "Rum", "föremål": "Saker", lampItem: "Lampor", sensor: "Givare", breaker: "Brytare", person: "Personer", camera: "Kameror", robot: "Robotar" };
// UD-PF2: exemplet tar ett rum ur det egna hemmet, inte originalhusets ord
export function searchExample(rooms, sv, what = ["brandvarnare", "smoke detector"]) {
  const room = rooms.find(Boolean);
  return (sv ? "t.ex. " : "e.g. ") + (room ? room + ", " : "") + (sv ? what[0] + ", frys" : what[1] + ", freezer");
}

export class FindField {
  constructor(k, el, { id = "hitta-sok", label = "Hitta", what, example, groups = false, suggestion = false } = {}) {
    this.k = k; this.el = el; this.hits = []; this.q = ""; this.groups = groups; this.suggestion = suggestion;
    el.classList.add("hittaf");
    const hint = example || searchExample(((k._data && k._data.roomGroups) || []).map((g) => g.nameLabel), lang(k._hass) === "sv", what);
    el.innerHTML = `<label for="${id}" class="dolt">${esc(label)}</label><input id="${id}" type="search" placeholder="${esc(hint)}" autocomplete="off" enterkeyhint="search">
      <div class="hres"></div><p class="hstat" role="status" aria-live="polite"></p>`;
    this.inp = el.querySelector("input"); this.ul = el.querySelector(".hres"); this.stat = el.querySelector(".hstat");
    this.inp.addEventListener("input", () => { this.q = this.inp.value; this.draw(); });
    this.inp.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && this.hits[0] && this.q.trim().length >= 2) { e.preventDefault(); this.choose(0); }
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
    this.hits = t;
    const button = (x) => `<li><button type="button" data-i="${t.indexOf(x)}">${esc(x.nm)}${this.groups ? "" : `<small>${esc(x.label)}</small>`}</button></li>`;
    if (!t.length) this.ul.innerHTML = "";
    else if (!this.groups) this.ul.innerHTML = `<ul aria-label="Träffar">${t.map(button).join("")}</ul>`;
    else {
      const g = new Map(); for (const x of t) { const n = card ? "Förslag: rum" : GROUP[x.label] || x.label[0].toUpperCase() + x.label.slice(1); (g.get(n) || g.set(n, []).get(n)).push(x); }
      this.ul.innerHTML = [...g].map(([n, xs]) => `<h3 class="hgrp">${esc(n)}</h3><ul aria-label="${esc(n)}">${xs.map(button).join("")}</ul>`).join("");
    }
    this.stat.textContent = card ? "" : t.length ? `${t.length} ${t.length === 1 ? "träff" : "träffar"}.` : "Inget hittades. Prova ett annat ord, till exempel ett rum.";
  }
  choose(i) {
    const x = this.hits[i]; if (!x) return;
    let txt; try { txt = ga(this.k, x); } catch (e) { this.k._error("hitta: gå dit", e); txt = `Kunde inte visa ${x.nm}.`; }
    this.stat.textContent = txt;
    this.k._message(txt); clearTimeout(this.withT); this.withT = setTimeout(() => this.k._message(""), 4000);
  }
  stop() { clearTimeout(this.withT); }
}

// NAV N3: verktyget hitta har ingen egen rad längre – det är knappen Sök i bilden (fn/sok.js), som visas när verktyget är tillåtet
export default {
  start(ctx) { this.k = ctx.card; if (this.k._searchPanel) this.k._searchPanel.sync(); },
  stop() {
    if (this.k) { this.k._highlight && this.k._highlight("selected", null); if (this.k._searchPanel) this.k._searchPanel.sync(); }
  },
};
