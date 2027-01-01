

import { FOLD_ARROW } from "./fold-arrow.js";
import { followLanguage, wanted, isSv, say } from "./lang.js";
import { keepNames } from "./text.js";
import { LOOKS } from "./themes.js";
import { normalize, toYaml, LAYOUTS, SECTIONS, ASK, SIZES, ON_PICTURE, IN_PLAN, TIMES, ONLY_NAMES, onlyHouse, quickOnly, setQuickOnly, keepQuickOnly } from "./quick-model.js";

const L = (s, e) => (isSv() ? s : e);
const LAY = { auto: ["Auto", "Auto"], below: ["Under", "Below"], right: ["Right", "Right"], left: ["Left", "Left"], band: ["Band", "Band"], image_only: ["Bara bilden", "Image only"], status_only: ["Bara status", "Status only"] };
const SEC = { status: ["Status", "Status"], weather: ["Weather", "Weather"], scenes: ["Scener", "Scenes"], actions: ["Handlingar", "Actions"], footer: ["Fot", "Footer"], image: ["Image", "Image"] };
const PICN = { open_3d: "Button: Open in 3D", view_buttons: "Buttons: Section and Plan", lamp_button: "Button: lights", names_button: "Button: names and temperatures", zoom_buttons: "Buttons: zoom", lamp_dots: "Lamps as dots", room_signs: "Signs on the rooms (name and temperature)", motion_dots: "Rooms with motion", temperatures: "Temperatures", latest_event: "Latest event", people: "Who is home", climate: "Climate", warnings: "Warnings (unlocked, open, batteries)", car: "The car when it is at home" };
const PLANN = { machines: "Plan: the time a machine has left", meter: "Plan: what the electricity meter shows now", power_lines: "Plan: lines to what uses the most" };
const ASKN = { home: ["Home", "Home"], secure: ["Locks and doors", "Locks and doors"], needs: ["Needs you", "Needs you"] };
const THUMB = {
  auto: "M4 4h40v24H4z M12 12h12 M12 17h12", below: "M6 3h36v14H6z M8 22h32 M8 27h22", right: "M3 4h26v24H3z M33 9h12 M33 15h12 M33 21h12", left: "M19 4h26v24H19z M3 9h12 M3 15h12 M3 21h12",
  band: "M3 4h19v24H3z M26 9h8 M26 15h8 M26 21h8 M37 9h8 M37 15h8 M37 21h8", image_only: "M3 3h42v26H3z", status_only: "M8 7h32 M8 13h32 M8 19h24 M8 25h28" };
const STYLE = `${FOLD_ARROW}:host{display:block;direction:ltr;color:var(--primary-text-color)}ha-form{direction:var(--direction,ltr)}*{box-sizing:border-box}
  .lay{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,7rem),1fr));gap:8px;margin:8px 0 12px}
  .lay button{display:flex;flex-direction:column;align-items:center;gap:4px;min-height:64px;padding:6px;border:1px solid var(--divider-color);border-radius:var(--sg-r,10px);background:transparent;color:inherit;font:inherit;font-size:0.875rem;overflow-wrap:anywhere;cursor:pointer}
  .lay button[aria-pressed=true]{border:2px solid var(--primary-color);background:var(--secondary-background-color)}
  .lay svg{width:48px;height:32px;fill:none;stroke:currentColor;stroke-width:2}
  button:focus-visible,summary:focus-visible,select:focus-visible,input:focus-visible{outline:3px solid currentColor;outline-offset:2px}
  .rad{display:flex;flex-wrap:wrap;overflow-wrap:anywhere;align-items:center;gap:8px;min-height:44px;margin:2px 0}.rad>span{flex:1 1 7em}.rad .item{display:flex;flex:1 1 7em;align-items:center;min-height:44px;gap:8px}.rad select{max-width:100%}
  .rad button,.knapp{min-width:44px;min-height:44px;border:1px solid var(--divider-color);border-radius:var(--sg-r,10px);background:transparent;color:inherit;font:inherit;cursor:pointer;padding:0 12px}
  .rad input[type=checkbox]{width:24px;height:24px}.rad select{min-height:44px;font:inherit;background:var(--card-background-color);color:inherit;border:1px solid var(--divider-color);border-radius:var(--sg-r,10px);padding:0 8px}
  details{border:1px solid var(--divider-color);border-radius:var(--sg-r-stor,14px);margin:8px 0;padding:0 12px}summary{min-height:48px;display:flex;align-items:center;font-weight:500;cursor:pointer}
  .not{margin:8px 0;padding:8px 12px;border-left:4px solid var(--warning-color);background:var(--secondary-background-color)}.not:empty{display:none}
  h4{margin:14px 0 4px;font-size:14px}.hjalp{font-size:12px;color:var(--secondary-text-color);margin:2px 0 6px}`;

const IMPORTABLE = new Set(["light", "switch", "script", "scene", "input_boolean", "lock", "cover", "fan", "vacuum", "media_player", "climate"]);

export function dashboardButtons(cfg) {
  const out = new Map();
  const walk = (o) => {
    if (Array.isArray(o)) return o.forEach(walk);
    if (!o || typeof o !== "object") return;
    if (typeof o.entity === "string" && IMPORTABLE.has(o.entity.split(".")[0]) && !out.has(o.entity)) out.set(o.entity, { entity: o.entity, name: typeof o.name === "string" ? o.name : "" });
    for (const k of ["views", "sections", "cards", "card"]) if (o[k]) walk(o[k]);
  };
  walk(cfg);
  return [...out.values()];
}

class SgQuickEditor extends HTMLElement {
  setConfig(c) { this._raw = c || {}; this._m = normalize(this._raw); this._draw(); }
  set hass(h) { this._h = h; this._speak(); this.shadowRoot && this.shadowRoot.querySelectorAll("ha-form").forEach((f) => { f.hass = h; }); }
  /** Drawn anew when the language has come or is another: a sentence with a name in it is put together when it is drawn. */
  _speak() { const h = this._h, sr = this.shadowRoot; if (!h || !sr) return; keepNames(h, sr); const w = wanted(h), other = w !== this._want; this._want = w; followLanguage(h, sr).then(() => { if (other && this._want === w) this._draw(); }); }
  connectedCallback() {
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    this._speak();
    this._fn = (e) => { this._eff = e.detail; this._note(); }; window.addEventListener("sg-snabbkort-layout", this._fn);
    this.shadowRoot.addEventListener("click", this._onClick ||= e => this._click(e));
    this.shadowRoot.addEventListener("change", this._onChange ||= e => this._change(e));
    this._draw();
  }
  disconnectedCallback() { window.removeEventListener("sg-snabbkort-layout", this._fn); clearTimeout(this._undoT); }
  _emit(m) {
    keepQuickOnly(normalize(this._raw), m);
    const y = toYaml(m, this._raw.type); this._raw = y; this._m = normalize(y); this._draw();
    this.dispatchEvent(new CustomEvent("config-changed", { detail: { config: y }, bubbles: true, composed: true }));
  }
  _note() {
    const n = this.shadowRoot && this.shadowRoot.querySelector(".not"); if (!n) return;
    const e = this._eff, want = this._m.layout;
    n.textContent = e && want !== "auto" && e.effective !== want ? say("Shown as {a} at this width.", { a: say(LAY[e.effective][1]) }) : "";
  }
  _form(name, schema, data) { return `<ha-form data-form="${name}" data-d='${JSON.stringify(data).replace(/'/g, "&#39;")}' data-s='${JSON.stringify(schema).replace(/'/g, "&#39;")}'></ha-form>`; }
  _ent(label, key, domain, list) { return `<h4 aria-level="3" role="heading">${label}</h4>` + this._form(key, [{ name: "e", selector: { entity: { multiple: true, ...(domain ? { domain } : {}) } } }], { e: list }); }
  _draw() {
    const m = this._m, sr = this.shadowRoot; if (!sr || !m) return;
    const sec = (k) => m[k], on = (k) => `<label class="rad"><input type="checkbox" data-show="${k}" ${sec(k).show ? "checked" : ""}><span>${L("Show", "Show")}</span></label>`;
    const place = (k) => `<label class="rad"><span>${L("Placering", "Placement")}</span><select data-place="${k}">${["side", "top", "bottom"].map((p) => `<option value="${p}"${sec(k).place === p ? " selected" : ""}>${{ side: L("Sidozon", "Side zone"), top: L("Top", "Top"), bottom: L("Underst", "Bottom") }[p]}</option>`).join("")}</select></label>`;
    const reset = (k) => `<button class="knapp" data-reset="${k}" type="button">${L("Reset to default", "Reset to default")}</button>`;
    const order = m.order.map((k, i) => `<div class="rad"><span>${SEC[k][isSv() ? 0 : 1]}</span><button type="button" data-up="${i}" aria-label="${say("Move {a} up", { a: say(SEC[k][1]) })}"${i ? "" : " disabled"}>↑</button><button type="button" data-down="${i}" aria-label="${say("Move {a} down", { a: say(SEC[k][1]) })}"${i < m.order.length - 1 ? "" : " disabled"}>↓</button></div>`).join("");
    const items = [...m.status.items, ...Object.keys(ASK).filter((k) => !m.status.items.includes(k))].map((k, i, a) => `<div class="rad"><label class="item"><input type="checkbox" data-ask="${k}" ${m.status.items.includes(k) ? "checked" : ""} aria-label="${ASKN[k][isSv() ? 0 : 1]}"><span>${ASKN[k][isSv() ? 0 : 1]}</span></label><button type="button" data-askup="${k}" aria-label="${say("Move {a} up", { a: say(ASKN[k][1]) })}"${i && i < m.status.items.length ? "" : " disabled"}>↑</button><button type="button" data-askdown="${k}" aria-label="${say("Move {a} down", { a: say(ASKN[k][1]) })}"${i < m.status.items.length - 1 ? "" : " disabled"}>↓</button></div>`).join("");
    const sel = (key, val, opts) => `<label class="rad"><span>${key[0]}</span><select data-sel="${key[1]}">${opts.map(([v, s, e]) => `<option value="${v}"${val === v ? " selected" : ""}>${L(s, e)}</option>`).join("")}</select></label>`;
    const open = (k) => (this._open || {})[k] ? " open" : "";
    const previous = sr.activeElement?.dataset, only = quickOnly(m);
    sr.innerHTML = `<style>${STYLE}</style>
      <h4 aria-level="3" role="heading">${L("Layout", "Layout")}</h4><div class="lay" role="group" aria-label="Layout">${LAYOUTS.map((l) => `<button type="button" data-layout="${l}" aria-pressed="${m.layout === l}"><svg viewBox="0 0 48 32" aria-hidden="true"><path d="${THUMB[l]}"/></svg>${LAY[l][isSv() ? 0 : 1]}</button>`).join("")}</div>
      <p class="not" role="status"></p>
      ${sel([L("Storlek", "Size"), "size"], m.size, Object.keys(SIZES).map((k) => [k, { compact: "Kompakt", normal: "Normal", large: "Large" }[k], { compact: "Compact", normal: "Normal", large: "Large" }[k]]))}
      ${sel([L("Colour theme", "Colour theme"), "theme"], { dark: "isDark", light: "bright" }[m.theme] || m.theme || "auto", [["auto", "Follow Home Assistant", "Follow Home Assistant"], ["bright", "Light", "Light"], ["isDark", "Dark", "Dark"]])}
      ${sel([say("Colours of this card"), "look"], m.look || "", LOOKS.map(([v, s]) => [v, say(s), say(s)]))}
      <label class="rad"><input type="checkbox" data-only="1" aria-describedby="only-help" ${only.state === "on" ? "checked" : ""}><span>Only function</span></label><div id="only-help"><div class="hjalp">Dark colours, the house always as at night, and no weather or effects in the picture. Lamps, doors, alarms, the clock and the weather in words are as before. Turned off, everything is as you had it.</div>${only.state === "partly" ? `<div class="hjalp"><b>${say("Partly on. Set in another way: {a}.", { a: only.rest.map((k) => say(ONLY_NAMES[k])).join(", ") })}</b></div>` : ""}</div>
      <label class="rad"><span>${L("Rubrik", "Title")}</span><input data-title type="text" value="${(m.title ?? "").replace(/"/g, "&quot;")}" style="flex:2;min-height:44px"></label>
      <h4 aria-level="3" role="heading">${L("Ordning", "Order")}</h4><div class="hjalp">${L("Within each zone the sections are drawn in this order.", "Within each zone the sections are drawn in this order.")}</div>${order}
      <details data-g="image"${open("image")}><summary>${SEC.image[isSv() ? 0 : 1]}</summary>${on("image")}
        ${sel([L("Image", "Picture"), "photo"], m.image.photo === true ? "photo" : m.image.photo === false ? "plan" : m.image.photo, [["auto", "Automatic", "Automatic"], ["photo", "Foto", "Photo"], ["plan", "Ritning (reserv)", "Plan (fallback)"], ["none", "No image", "No picture"]])}
        ${sel([L("Bildformat", "Aspect"), "aspect"], m.image.aspect, [["auto", "Automatic", "Automatic"], ["4:3", "4:3", "4:3"], ["16:9", "16:9", "16:9"], ["1:1", "1:1", "1:1"], ["fill", "Fill the card height", "Fill the card height"]])}
        ${sel([L("Pruning", "Fit"), "fit"], m.image.fit, [["contain", "Whole house", "Whole house"], ["cover", "Fyll rutan", "Fill the frame"]])}
        ${sel([L("Time of day", "Time of day"), "time_of_day"], m.image.time, TIMES.map(([v, s]) => [v, s, s]))}
        ${sel([L("The plot", "Garden"), "plot"], m.image.plot, [["without", "Only the house", "House only"], ["including", "With the garden", "With the garden"]])}
        ${sel([L("View", "View"), "view"], m.image.view, [["auto", "Automatic (plan on a phone held upright)", "Automatic (plan on a phone held upright)"], ["plan", "Plan seen from above", "Plan seen from above"], ["section", "Section", "Section"]])}
        ${sel([L("When a room is tapped", "When a room is tapped"), "sheet"], m.image.sheet, [["list", "The lights as a list", "The lights as a list"], ["picture", "The room's picture with its lights below", "The room's picture with its lights below"]])}
        ${sel([L("Room names", "Room names"), "names"], m.image.names ? "on" : "off", [["on", "Show", "Show"], ["off", "Hide", "Hide"]])}
        ${sel([L("Weather in the image", "Weather in the picture"), "weather_chip"], m.image.chip ? "on" : "off", [["on", "Show", "Show"], ["off", "Hide", "Hide"]])}
        <h4 aria-level="3" role="heading">${L("On top of the picture", "On top of the picture")}</h4>${ON_PICTURE.map((k) => `<label class="rad"><input type="checkbox" data-pic="${k}" ${m.image.hide.includes(k) ? "" : "checked"}><span>${PICN[k]}</span></label>`).join("")}${IN_PLAN.map((k) => `<label class="rad"><input type="checkbox" data-plan="${k}" ${m.image.also.includes(k) ? "checked" : ""}><span>${PLANN[k]}</span></label>`).join("")}<div class="hjalp">Shown where the thing stands. Link it to its furniture in the 3D view, or move its symbol into place there.</div>
        <label class="rad"><input type="checkbox" data-pic="weather" ${m.image.weather ? "checked" : ""}><span>Weather, sun and moon</span></label>
        <h4 aria-level="3" role="heading">Climate shown (empty = a room's thermostat)</h4>${this._form("climate", [{ name: "e", selector: { entity: { domain: "climate" } } }], { e: m.image.climate })}
        <button class="knapp" data-onlyhouse="1" type="button">Only the house</button>
        ${sel([L("Effekter", "Effects"), "effects"], m.image.effects, [["full", "Full", "Full"], ["low", "Lightweight (still image)", "Light (still)"], ["off", "Off", "Off"]])}${reset("image")}</details>
      <details data-g="status"${open("status")}><summary>${SEC.status[isSv() ? 0 : 1]}</summary>${on("status")}${place("status")}<h4 aria-level="3" role="heading">${L("Questions (order and selection)", "Questions (order and selection)")}</h4>${items}
        ${this._ent(L("People counted", "People to count"), "persons", "person", m.status.persons)}${this._ent(L("Locks counted", "Locks to count"), "locks", "lock", m.status.locks)}${this._ent(L("Doors and windows", "Doors and windows"), "openings", ["binary_sensor", "cover"], m.status.openings)}${reset("status")}</details>
      <details data-g="scenes"${open("scenes")}><summary>${SEC.scenes[isSv() ? 0 : 1]}</summary><div class="hjalp">${L("Choose up to four scenes. Leave the list empty to hide it.", "Up to four scenes. Empty list = not shown.")}</div>${on("scenes")}${place("scenes")}${this._ent(L("Scenes (at most four)", "Scenes (up to four)"), "scenes", ["scene", "script"], m.scenes.entities.map((e) => e.entity))}${reset("scenes")}</details>
      <details data-g="actions"${open("actions")}><summary>${SEC.actions[isSv() ? 0 : 1]}</summary>${on("actions")}${place("actions")}${this._ent(L("Actions (at most six)", "Actions (up to six)"), "actions", "", m.actions.entities.map((e) => e.entity))}<button class="knapp" type="button" data-import="1">${L("Import from dashboard", "Import from dashboard")}</button><div class="imp" role="group" aria-label="${L("Import from dashboard", "Import from dashboard")}"></div><div class="hjalp">${L("Per-action options (name, icon, confirmation) are edited in YAML.", "Per-action options (name, icon, confirmation) are edited in YAML.")}</div>${reset("actions")}</details>
      <details data-g="footer"${open("footer")}><summary>${SEC.footer[isSv() ? 0 : 1]}</summary>${on("footer")}${place("footer")}
        <label class="rad"><input type="checkbox" data-foot="show_updated" ${m.footer.updated ? "checked" : ""}><span>${L("Uppdaterad", "Updated")}</span></label>
        <label class="rad"><input type="checkbox" data-foot="show_view3d" ${m.footer.view3d ? "checked" : ""}><span>${L("Show in 3D", "Show in 3D")}</span></label>
        <label class="rad"><input type="checkbox" data-foot="show_source" ${m.footer.source ? "checked" : ""}><span>${L("Legend", "Footnote")}</span></label>${reset("footer")}</details>
      <p class="rad"><button class="knapp" data-reset="all" type="button">${L("Reset the whole card", "Reset the whole card")}</button><span class="ang"></span></p>`;
    const box = sr.querySelector("[data-only]"); if (box) { box.indeterminate = only.state === "partly"; if (previous?.only) box.focus(); }
    const item = previous?.ask ?? previous?.askup ?? previous?.askdown;
    if (item) {
      const action = previous.askup ? "askup" : previous.askdown ? "askdown" : "ask";
      const target = sr.querySelector(`[data-${action}="${CSS.escape(item)}"]`);
      (target?.disabled ? sr.querySelector(`[data-ask="${CSS.escape(item)}"]`) : target)?.focus();
    }
    sr.querySelectorAll("ha-form").forEach((f) => { f.schema = JSON.parse(f.dataset.s); f.data = JSON.parse(f.dataset.d); f.hass = this._h; f.computeLabel = () => f.previousElementSibling?.matches("h4") ? f.previousElementSibling.textContent : ""; f.addEventListener("value-changed", (e) => this._entities(f.dataset.form, e.detail.value.e || [])); });
    sr.querySelectorAll("details").forEach((d) => d.addEventListener("toggle", () => { (this._open ||= {})[d.dataset.g] = d.open; }));
    this._note();
  }
  async _import() {
    const box = this.shadowRoot.querySelector(".imp"), h = this._h, max = 6 - this._m.actions.entities.length;
    let found; try { found = dashboardButtons(await h.callWS({ type: "lovelace/config", url_path: (location.pathname.split("/")[1] || null) === "lovelace" ? null : location.pathname.split("/")[1] })); } catch (e) { box.innerHTML = `<p class="not" role="alert">${L("Could not read the dashboard (requires an administrator).", "Could not read the dashboard (administrator required).")}</p>`; return; }
    const have = new Set(this._m.actions.entities.map((x) => x.entity)); found = found.filter((x) => !have.has(x.entity)); this._found = found;
    box.innerHTML = found.length ? `<p class="hjalp">${say("Buttons found: {n}. Choose up to {m}.", { n: found.length, m: max })}</p>` + found.map((x, i) => `<label class="rad"><input type="checkbox" data-imp="${i}" ${i < max ? "checked" : ""}><span>${x.name || x.entity}</span></label>`).join("") + `<button class="knapp" type="button" data-impadd="1">${L("Add selected", "Add selected")}</button>` : `<p class="hjalp">${L("No more buttons found.", "No more buttons found.")}</p>`;
    const upd = () => { const on = box.querySelectorAll("[data-imp]:checked").length; box.querySelectorAll("[data-imp]").forEach((x) => { x.disabled = !x.checked && on >= max; }); };
    box.querySelectorAll("[data-imp]").forEach((c) => c.addEventListener("change", upd)); upd();
  }
  _impAdd() {
    const box = this.shadowRoot.querySelector(".imp"), m = this._m, pick = [...box.querySelectorAll("[data-imp]:checked")].map((c) => this._found[Number(c.dataset.imp)]);
    m.actions.entities = [...m.actions.entities, ...pick.map((x) => (x.name ? { entity: x.entity, nameLabel: x.name } : { entity: x.entity }))].slice(0, 6);
    this._emit(m);
  }
  _entities(k, list) {
    const m = this._m, pick = (n) => list.slice(0, n);
    if (k === "climate") m.image.climate = typeof list === "string" ? list : "";
    else if (k === "persons" || k === "locks" || k === "openings") m.status[k] = list; else if (k === "scenes") m.scenes.entities = pick(4).map((e) => (m.scenes.entities.find((x) => x.entity === e) || { entity: e }));
    else if (k === "actions") m.actions.entities = pick(6).map((e) => (m.actions.entities.find((x) => x.entity === e) || { entity: e }));
    this._emit(m);
  }
  _move(arr, i, d) { const j = i + d; if (j < 0 || j >= arr.length) return; [arr[i], arr[j]] = [arr[j], arr[i]]; }
  _click(e) {
    const b = e.target.closest("button"); if (!b) return; const d = b.dataset, m = this._m;
    if (d.layout) { m.layout = d.layout; return this._emit(m); }
    if (d.up !== undefined || d.down !== undefined) { this._move(m.order, Number(d.up ?? d.down), d.up !== undefined ? -1 : 1); return this._emit(m); }
    if (d.askup || d.askdown) { const k = d.askup || d.askdown, all = [...m.status.items, ...Object.keys(ASK).filter((x) => !m.status.items.includes(x))], i = all.indexOf(k); this._move(all, i, d.askup ? -1 : 1); m.status.items = all.filter((x) => m.status.items.includes(x)); return this._emit(m); }
    if (d.import) return this._import();
    if (d.impadd) return this._impAdd();
    if (d.onlyhouse) { onlyHouse(m.image); return this._emit(m); }
    if (d.reset) return this._reset(d.reset);
    if (d.ok) { const p = this._ask; this._ask = null; if (d.ok === "1") this._doReset(p); else this._draw(); return; }
    if (d.undo) { const o = this._prev; this._prev = null; clearTimeout(this._undoT); if (o) this._emit(normalize(o)); }
  }
  _reset(what) {
    this._ask = what; const s = this.shadowRoot.querySelector(`[data-reset="${what}"]`).parentElement;
    s.insertAdjacentHTML("beforeend", `<span class="rad" role="alert">${L("Are you sure?", "Sure?")} <button type="button" data-ok="1" class="knapp">${L("Ja", "Yes")}</button><button type="button" data-ok="0" class="knapp">${L("Nej", "No")}</button></span>`);
  }
  _doReset(what) {
    this._prev = this._raw; const m = this._m, D = normalize({});     if (what === "all") { const t = this._raw.type; this._raw = { type: t }; this._m = normalize(this._raw); } else { m[what] = D[what]; }
    this._emit(what === "all" ? this._m : m);
    const a = this.shadowRoot.querySelector(".ang"); if (a) { a.innerHTML = `<button class="knapp" data-undo="1" type="button">${L("Undo", "Undo")}</button>`; clearTimeout(this._undoT); this._undoT = setTimeout(() => { this._prev = null; const x = this.shadowRoot.querySelector(".ang"); if (x) x.innerHTML = ""; }, 5000); }
  }
  _change(e) {
    const t = e.target, d = t.dataset, m = this._m;
    if (d.only) setQuickOnly(m, t.checked);
    else if (d.show) m[d.show].show = t.checked;
    else if (d.pic === "weather") m.image.weather = t.checked;
    else if (d.plan) m.image.also = IN_PLAN.filter((k) => (k === d.plan ? t.checked : m.image.also.includes(k)));
    else if (d.pic) m.image.hide = ON_PICTURE.filter((k) => (k === d.pic ? !t.checked : m.image.hide.includes(k)));
    else if (d.place) m[d.place].place = t.value;
    else if (d.ask) { const k = d.ask, all = [...m.status.items, ...Object.keys(ASK).filter((x) => !m.status.items.includes(x))]; m.status.items = all.filter((x) => (x === k ? t.checked : m.status.items.includes(x))); }
    else if (d.foot) m.footer[{ show_updated: "updated", show_view3d: "view3d", show_source: "source" }[d.foot]] = t.checked;
    else if (d.title !== undefined) m.title = t.value;
    else if (d.sel) {
      const v = t.value;
      if (d.sel === "size") m.size = v; else if (d.sel === "theme") m.theme = v === "auto" ? undefined : v; else if (d.sel === "look") m.look = v || undefined;
      else if (d.sel === "photo") { m.image.photo = v; m.image.show = v !== "none"; } else if (d.sel === "time_of_day") m.image.time = v; else if (d.sel === "names") m.image.names = v === "on"; else if (d.sel === "weather_chip") m.image.chip = v === "on"; else m.image[d.sel] = v;
    } else return;
    this._emit(m);
  }
}
if (!customElements.get("sg-snabbkort-editor")) customElements.define("sg-snabbkort-editor", SgQuickEditor);
export { SECTIONS };
