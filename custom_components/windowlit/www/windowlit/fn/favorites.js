




import { cleanEnt, HOLD_MS, MOTION_PX } from "./control.js";

export const MAX = 5;
const LS = "sg_mina_vanliga", ASK_KEY = "sg_fraga_forst", THINGS_MS = 8000;
import { esc, styleEl } from "../overview.js";
import { sceneLamps, sceneDead } from "./scene-lights.js";
import { t, say } from "./lang.js";
import { tryAgain } from "./try-again.js";
/** A scene is shown in 3D first (fn/scene-preview.js, loaded on demand). Never falls back to turning it on unseen. */
let previewLoads = false;
export function openPreview(k, ent) {
  const h = k._hassLive || k._hass; if (h?.states && sceneDead(h.states[ent])) return void k._control.receipt(t(h, "{a} is not responding right now.", { a: k._name(ent) }), { error: true });   // Home Assistant answers yes to it and does nothing
  if (previewLoads) return; previewLoads = true;   // the first load can take seconds: say so, and ignore more presses
  const wait = setTimeout(() => k._control.receipt(`${k._name(ent)} …`), 300);
  const failed = (text) => k._control.receipt(`${k._name(ent)} ${t(k._hass, text)}`, { error: true });
  return tryAgain("scene-preview", (x) => (x ? import("./scene-preview.js" + x) : import("./scene-preview.js")), { alive: () => k.isConnected !== false, say: () => { clearTimeout(wait); failed("could not be loaded. Trying again by itself."); } }).finally(() => { clearTimeout(wait); previewLoads = false; }).then((m) => m.previewScene(k, ent))
    .catch((e) => { console.error("sg-hus-3d: scene preview", e); failed("could not be loaded. Try again."); });
}
const dom = (e) => String(e).split(".")[0];

const CSS = `
  .sgvan{display:none}
  .kort[data-lage=styr]>.sgvan{display:flex;flex-wrap:wrap;gap:6px;padding:6px 10px 8px;background:var(--sg-bakgrund)}
  .sgvan .chip{display:inline-flex;align-items:center;gap:8px;max-width:100%}
  .sgvan .chip .nm{min-width:0;overflow-wrap:break-word}
  .sgvan .chip small{font-size:var(--sg-fs-s)}
  .sgvan [role=switch][aria-checked=true]{border-color:var(--sg-tand-kant);border-width:2px}
  .sgvan .hela{border-style:dashed}
  .sgvan [data-van]{-webkit-touch-callout:none;-webkit-user-select:none;user-select:none}
  .sgcen{display:flex;flex-direction:column;gap:8px;padding-top:4px}
  .sgcen h3{margin:6px 0 0;font-size:var(--sg-fs);color:var(--sg-text-2)}
  .sgcen .saker{background:var(--sg-fara-yta);color:var(--sg-fara-text);border:2px solid var(--sg-fara-kant);font-weight:700}
  .sgcen .brett{width:100%;padding:6px 14px}
  .sgcen p{margin:0;color:var(--sg-text-2)}
  .sgcen select{box-sizing:border-box;width:100%;min-height:44px;padding:0 10px;font:inherit;color:var(--sg-text);background:var(--sg-kontroll);border:1px solid var(--sg-kant);border-radius:var(--sg-r)}
  .sgcen select:focus-visible,.sgcen summary:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px}
  .sgcen summary{display:flex;align-items:center;min-height:44px;cursor:pointer;font-weight:600}
  .sgcen .sgv-lagg{display:flex;flex-direction:column;gap:6px;margin-top:6px}
`;

export class Common {
  constructor(k) { this.k = k; this.itemList = []; this.ask = {}; this.html_ = ""; this.cen_ = ""; this.things = false; this.changes = false; }

  mount(rotation) {
    const k = this.k, st = styleEl(CSS); rotation.appendChild(st);
    try { const v = JSON.parse(localStorage.getItem(LS) || "[]"); if (Array.isArray(v)) this.itemList = v.filter((x) => typeof x === "string").slice(0, MAX); } catch (e) {   }
    const el = (this.el = document.createElement("div")); el.className = "sgvan"; el.setAttribute("role", "group"); el.setAttribute("aria-label", "Whole house and my favourites");
    k._chipsEl.after(el);
    let hold = 0, downward = null, held = false;
    el.addEventListener("pointerdown", (e) => {
      clearTimeout(hold); held = false; const b = e.target.closest("[data-van]"); if (!b || e.button > 0 || dom(b.dataset.van) === "scene") return;
      downward = { x: e.clientX, y: e.clientY }; hold = setTimeout(() => { held = true; k._menu.openUp(b.dataset.van); }, HOLD_MS);
    });
    el.addEventListener("pointermove", (e) => { if (downward && Math.hypot(e.clientX - downward.x, e.clientY - downward.y) >= MOTION_PX) clearTimeout(hold); });
    for (const ev of ["pointerup", "pointercancel", "pointerleave"]) el.addEventListener(ev, () => clearTimeout(hold));
    el.addEventListener("contextmenu", (e) => {
      const b = e.target.closest("[data-van]"); if (!b) return; e.preventDefault();
      if (e.pointerType !== "touch" && e.pointerType !== "pen" && dom(b.dataset.van) !== "scene") k._menu.openUp(b.dataset.van);
    });
    el.addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b) return;
      if (held && e.detail) { held = false; return; }
      if (b.classList.contains("hela")) return this.openUp();
      this.run(b.dataset.van);
    });
  }

  run(ent) {
    const k = this.k, S = k._control;
    if (dom(ent) === "scene") return void openPreview(k, ent);
    const tv = (k._data.tv || []).find((t) => (t.player || []).includes(ent));
    if (tv) S.tvToggle(tv); else S.toggle(ent);
  }


  isVisible() { const L = this.k._statusRow; return !!(L && L.active); }
  finns(ent) { return !!this.k._stat(ent); }
  hasKey(ent) { return this.itemList.includes(cleanEnt(ent)); }
  save() { try { localStorage.setItem(LS, JSON.stringify(this.itemList)); } catch (e) {   } this.update(); }
  assign(ent, turnedOn) {
    ent = cleanEnt(ent); const without = this.itemList.filter((x) => x !== ent);
    if (turnedOn && without.length >= MAX) return false;
    this.itemList = turnedOn ? [...without, ent] : without; this.save(); return true;
  }
  relocate(ent, d) { const i = this.itemList.indexOf(ent), j = i + d; if (i < 0 || j < 0 || j >= this.itemList.length) return; const L = [...this.itemList]; [L[i], L[j]] = [L[j], L[i]]; this.itemList = L; this.save(); }

  update() {
    const k = this.k, S = k._control; if (!this.el || !k._data || !this.isVisible()) return;
    const html = `<button type="button" class="chip hela" data-key="hela" data-sg="hela-huset">Whole house</button>` + this.itemList.filter((e) => this.finns(e)).map((e) => {
      const n = esc(k._name(e));
      if (dom(e) === "scene") {
        const h = k._hassLive || k._hass, l = sceneLamps(h, h && h.states[e]);
        return `<button type="button" class="chip" data-van="${esc(e)}" data-key="v-${esc(e)}" aria-label="${t(h, "Show {a}", { a: n })}, ${t(h, "Scene")}${l ? `, ${l}` : ""}"><span class="nm">${n}</span><small>${t(h, "Scene")}${l ? ` · ${l}` : ""}</small></button>`;
      }
      return `<button type="button" class="chip" role="switch" aria-checked="${S.turnedOn(e)}" aria-label="${n}${S.responding(e) ? "" : `, ${say("not responding")}`}"${S.waiting.has(e) ? ' aria-busy="true"' : ""} data-van="${esc(e)}" data-key="v-${esc(e)}"><span class="nm">${n}</span><small>${esc(S.modeText(e))}</small></button>`;
    }).join("");
    if (html !== this.html_) { this.html_ = html; this.draw(this.el, html); }
    this.cenUpd();
  }
  draw(el, html) {
    const a = this.k.shadowRoot.activeElement, key = a && el.contains(a) ? a.dataset.key : null;
    el.innerHTML = html;
    if (!key) return;
    const t = el.querySelector(`[data-key="${window.CSS.escape(key)}"]:not(:disabled)`) || el.querySelector("button:not(:disabled),summary"); if (t) t.focus({ preventScroll: true });
  }


  active() { const v = this.k._sheet && this.k._sheet.v; return !!v && v.id === "hela"; }
  outdoor() { return [...new Set([...(this.k._data.outdoorLamps || []).flatMap((u) => u.ent), ...(this.k._data.gardenLamps || [])])].filter((e) => this.finns(e)); }
  lamps() { return [...new Set([...this.k._data.roomGroups.flatMap((g) => g.light), ...this.outdoor()])].filter((e) => this.finns(e)); }
  openUp() {
    const k = this.k; this.things = false; this.changes = false; this.just_ = false; this.cen_ = this.html();
    k._sheet.openUp({ id: "hela", title: "Whole house", draw: (el) => { el.innerHTML = this.cen_; if (!el._sgCen) { el._sgCen = true; this.connect(el); } }, close: () => { this.things = false; clearTimeout(this.thingT); } })
      .catch((e) => console.error("sg-hus-3d: Whole house", e));
  }
  html() {
    const k = this.k, S = k._control, lit = this.lamps().filter((e) => S.turnedOn(e)).length;
    const group = (id, nameLabel, L) => {
      const n = L.filter((e) => S.turnedOn(e)).length;
      return `<div class="sg-rad"><button type="button" class="sg-brytare" role="switch" aria-checked="${n > 0}" aria-label="${esc(say("{a}, {n} of {m} on", { a: nameLabel, n, m: L.length }))}" data-c="group" data-g="${esc(id)}" data-key="c-${esc(id)}"><span class="sg-br-namn">${esc(nameLabel)}</span><span class="sg-br-lage">${n ? (L.length > 1 ? say("{n} of {m} lit", { n, m: L.length }) : say("On (light)")) : say("Off (light)")}</span><span class="sg-br-spar" aria-hidden="true"></span></button></div>`;
    };
    const room = k._data.roomGroups.map((g) => [g, g.light.filter((e) => this.finns(e))]).filter((x) => x[1].length), outdoor = this.outdoor();
    const h = k._hass, cov = Object.keys((h && h.states) || {}).filter((e) => dom(e) === "cover" && !((h.entities || {})[e] || {}).hidden).sort((a, b) => k._name(a).localeCompare(k._name(b), "sv"));
    const custom = this.itemList.map((e, i) => { const n = esc(this.finns(e) ? k._name(e) : e + say(" (does not exist)")); return `<li class="sg-rad"><span class="sg-namn">${n}</span>
      <button type="button" data-c="up" data-e="${esc(e)}" data-key="u-${esc(e)}" aria-label="${say("Move {a} earlier", { a: n })}"${i ? "" : " disabled"}>↑</button><button type="button" data-c="away" data-e="${esc(e)}" data-key="b-${esc(e)}" aria-label="${say("Remove {a} from My usuals", { a: n })}">Remove</button></li>`; }).join("");
    return `<div class="sgcen"><button type="button" class="brett${this.things ? " saker" : ""}" data-c="turnOff" data-key="c-slack"${lit ? "" : ' aria-disabled="true"'}>${!lit ? say("Everything is off") : this.things ? say("Sure? Tap again to turn off {n}", { n: lit }) : say("Turn off the whole house ({n})", { n: lit })}</button>
      ${(this.jp = k._statusRow && k._statusRow.just ? k._statusRow.just.panel() : "") ? `<details class="sgv" data-j="1"${this.just_ ? " open" : ""}><summary data-key="c-just">Adjust light</summary>${this.jp}</details>` : ""}
      <h3>Rooms</h3><div>${room.map(([g, L]) => group(g.id, g.nameLabel, L)).join("")}${outdoor.length ? group("_outdoor", say("Outdoor lighting"), outdoor) : ""}</div>
      ${cov.length ? `<h3>Blinds and gates</h3><div>${cov.map((e) => `<div class="lamp sg-rad" data-e="${esc(e)}"><span class="sg-namn">${esc(k._name(e))}</span><span class="sg-varde">${esc(S.modeText(e))}</span><button type="button" class="info" data-c="menu" data-e="${esc(e)}" data-key="i-${esc(e)}" aria-label="${say("More options for {a}", { a: esc(k._name(e)) })}">⋯</button></div>`).join("")}</div>` : ""}
      <details class="sgv"${this.changes ? " open" : ""}><summary data-key="c-andra">${say("My usuals ({n} of {m})", { n: this.itemList.length, m: MAX })}</summary>
        <p>Shown below the room buttons on this screen.</p><ul style="list-style:none;margin:0;padding:0">${custom}</ul>
        ${this.itemList.length < MAX ? `<div class="sgv-lagg"><label for="sgv-val">Add</label><select id="sgv-val" data-key="c-val">${this.choice()}</select><button type="button" data-c="add" data-key="c-lagg">Add to My favourites</button></div>` : "<p>The list is full. Remove one to add another.</p>"}</details></div>`;
  }
  choice() {
    const k = this.k, S = k._control, h = k._hass, o = (L) => L.filter((e) => !this.hasKey(e)).sort((a, b) => k._name(a).localeCompare(k._name(b), "sv")).map((e) => `<option value="${esc(e)}">${esc(k._name(e))}</option>`).join("");
    const ids = Object.keys((h && h.states) || {}).filter((e) => { const r = (h.entities || {})[e]; return !(r && (r.hidden || r.hidden_by || r.entity_category)); });
    const g = (nameLabel, L) => { const x = o(L); return x ? `<optgroup label="${nameLabel}">${x}</optgroup>` : ""; };
    return g("Lights", ids.filter((e) => dom(e) === "light")) + g("Scenes", ids.filter((e) => dom(e) === "scene")) + g("TV and appliances", ids.filter((e) => ["turnedOn", "tv"].includes(S.controllable(e))));
  }
  cenUpd() {
    if (!this.active()) return;
    const inner = this.k._sheet.surface.querySelector(".sgark-inre"), a = this.k.shadowRoot.activeElement;
    if (a && a.id === "sgv-val") return;
    const html = this.html(); if (html === this.cen_) return;
    const choice = (inner.querySelector("#sgv-val") || {}).value; this.cen_ = html; this.draw(inner, html);
    const s = inner.querySelector("#sgv-val"); if (s && choice && [...s.options].some((x) => x.value === choice)) s.value = choice;
  }
  connect(el) {
    const k = this.k, S = k._control;
    el.addEventListener("toggle", (e) => { if (this.active() && e.target.classList.contains("sgv")) this[e.target.dataset.j ? "just_" : "changes"] = e.target.open; }, true);
    el.addEventListener("change", (e) => { const t = e.target; if (t.dataset && t.dataset.act === "just" && this.active()) { k._statusRow.just.assign(k._statusRow.just.gr(t.dataset.g), Number(t.value)); this.cenUpd(); } });
    el.addEventListener("click", (ev) => {
      const j = ev.target.closest("button[data-act=just]");
      if (j && this.active()) { k._statusRow.just.assign(k._statusRow.just.gr(j.dataset.g), Number(j.dataset.v)); return this.cenUpd(); }
      const b = ev.target.closest("button[data-c]"); if (!b || !this.active()) return;
      const c = b.dataset.c, e = b.dataset.e;
      if (c === "turnOff") {
        if (S.timeTravel()) return void S.blocked(this.lamps()[0]);
        if (this.things && ev.detail > 1) return;
        clearTimeout(this.thingT); if (!this.lamps().some((x) => S.turnedOn(x))) return;
        if (!this.things) { this.things = true; this.thingT = setTimeout(() => { this.things = false; this.cenUpd(); }, THINGS_MS); return this.cenUpd(); }
        this.things = false; S.assign(this.lamps(), false, { nameLabel: say("Whole house"), undo: true }); this.cenUpd();
      } else if (c === "group") {
        const g = k._groupData(b.dataset.g), L = (b.dataset.g === "_outdoor" ? this.outdoor() : g.light).filter((x) => this.finns(x));
        S.assign(L, !L.some((x) => S.turnedOn(x)), { nameLabel: g ? g.nameLabel : say("Outdoor lighting"), undo: L.length > 1 });
      } else if (c === "menu") k._menu.openUp(e);
      else if (c === "up") this.relocate(e, -1);
      else if (c === "away") { this.assign(e, false); S.receipt(say("Removed from My usuals")); }
      else if (c === "add") { const s = el.querySelector("#sgv-val"); if (s && s.value && this.assign(s.value, true)) S.receipt(say("{a} is now in My usuals", { a: k._name(s.value) })); }
    });
  }


  async readAsk() { if (this.last) return; this.last = true; try { this.ask = (await this.k._readOut(ASK_KEY)) || {}; } catch (e) { this.last = false; console.warn("sg-hus-3d: Ask first", e); } }
  async assignAsk(ent, turnedOn) {
    try { this.ask = await this.k._others(ASK_KEY, (v) => { v[ent] = turnedOn; }); this.k._control.receipt(say(turnedOn ? "Asks first: {a}" : "No longer asking: {a}", { a: this.k._name(ent) })); }
    catch (e) { this.k._control.receipt(say("Could not save. Try again."), { error: true }); }
    this.k._menu.update();
  }
}
