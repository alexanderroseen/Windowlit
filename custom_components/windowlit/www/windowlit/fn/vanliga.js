// U5c: "Hela huset" (centralmenyn, NP-2.1a), "Mina vanliga" (G-8m) och "Fråga först" per entitet (NP-2.1b).
// - Raden under rumsknapparna i Styr: Hela huset + högst fem egna val (enheter och scener). Valen sparas i webbläsaren, så att varje
//   skärm har sina och att även den som inte är admin kan välja. Barnvakt och barn har sina egna vyer och ser inte raden.
// - Hela huset: arket med alla rum som brytare, utebelysningen, persienner och portar. "Släck hela huset" kräver två tryck och kan ångras.
// - Fråga först: {entitet: true|false} i HA:s lagring (alla skärmar), ändras av admin i snabbmenyn. Utan val gäller namnlistan i fn/styr.js.
import { cleanEnt, HOLD_MS, MOTION_PX } from "./styr.js";

export const MAX = 5;
const LS = "sg_mina_vanliga", ASK_KEY = "sg_fraga_forst", THINGS_MS = 8000;
import { esc, styleEl } from "../oversikt.js";
import { sceneLamps } from "./scenlampor.js";
import { t } from "./sprak.js";
const dom = (e) => String(e).split(".")[0];

const CSS = `
  .sgvan{display:none}
  .kort[data-lage=styr]>.sgvan{display:flex;flex-wrap:wrap;gap:6px;padding:6px 10px 8px;background:var(--sg-bakgrund)}
  .sgvan .chip{display:inline-flex;align-items:center;gap:8px;max-width:100%}
  .sgvan .chip .nm{min-width:0;overflow-wrap:anywhere}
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
    try { const v = JSON.parse(localStorage.getItem(LS) || "[]"); if (Array.isArray(v)) this.itemList = v.filter((x) => typeof x === "string").slice(0, MAX); } catch (e) { /* tom lista */ }
    const el = (this.el = document.createElement("div")); el.className = "sgvan"; el.setAttribute("role", "group"); el.setAttribute("aria-label", "Hela huset och mina vanliga");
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
    if (dom(ent) === "scene") { k._call("scene", "turn_on", ent).then((ok) => { if (ok) S.receipt(`${k._name(ent)}: startad`); }); return; }
    const tv = (k._data.tv || []).find((t) => (t.player || []).includes(ent));
    if (tv) S.tvToggle(tv); else S.toggle(ent);
  }

  // ---------- raden ----------
  isVisible() { const L = this.k._statusRow; return !!(L && L.active); }
  finns(ent) { return !!this.k._stat(ent); }
  hasKey(ent) { return this.itemList.includes(cleanEnt(ent)); }
  save() { try { localStorage.setItem(LS, JSON.stringify(this.itemList)); } catch (e) { /* privat läge: gäller tills sidan laddas om */ } this.update(); }
  assign(ent, turnedOn) {   // false = full
    ent = cleanEnt(ent); const without = this.itemList.filter((x) => x !== ent);
    if (turnedOn && without.length >= MAX) return false;
    this.itemList = turnedOn ? [...without, ent] : without; this.save(); return true;
  }
  relocate(ent, d) { const i = this.itemList.indexOf(ent), j = i + d; if (i < 0 || j < 0 || j >= this.itemList.length) return; const L = [...this.itemList]; [L[i], L[j]] = [L[j], L[i]]; this.itemList = L; this.save(); }

  update() {   // efter varje hass-ändring (Styr.efterHass)
    const k = this.k, S = k._control; if (!this.el || !k._data || !this.isVisible()) return;
    const html = `<button type="button" class="chip hela" data-key="hela" data-sg="hela-huset">Hela huset</button>` + this.itemList.filter((e) => this.finns(e)).map((e) => {
      const n = esc(k._name(e));
      if (dom(e) === "scene") {
        const h = k._hassLive || k._hass, l = sceneLamps(h, h && h.states[e]);
        return `<button type="button" class="chip" data-van="${esc(e)}" data-key="v-${esc(e)}" aria-label="${t(h, "Starta scenen {a}", { a: n })}${l ? `, ${l}` : ""}"><span class="nm">${n}</span><small>${t(h, "Scen")}${l ? ` · ${l}` : ""}</small></button>`;
      }
      return `<button type="button" class="chip" role="switch" aria-checked="${S.turnedOn(e)}" aria-label="${n}${S.responding(e) ? "" : ", svarar inte"}"${S.waiting.has(e) ? ' aria-busy="true"' : ""} data-van="${esc(e)}" data-key="v-${esc(e)}"><span class="nm">${n}</span><small>${esc(S.modeText(e))}</small></button>`;
    }).join("");
    if (html !== this.html_) { this.html_ = html; this.draw(this.el, html); }
    this.cenUpd();
  }
  draw(el, html) {   // fokus står kvar på samma knapp
    const a = this.k.shadowRoot.activeElement, key = a && el.contains(a) ? a.dataset.key : null;
    el.innerHTML = html;
    if (!key) return;
    const t = el.querySelector(`[data-key="${window.CSS.escape(key)}"]:not(:disabled)`) || el.querySelector("button:not(:disabled),summary"); if (t) t.focus({ preventScroll: true });
  }

  // ---------- Hela huset ----------
  active() { const v = this.k._sheet && this.k._sheet.v; return !!v && v.id === "hela"; }
  outdoor() { return [...new Set((this.k._data.outdoorLamps || []).flatMap((u) => u.ent))].filter((e) => this.finns(e)); }
  lamps() { return [...new Set([...this.k._data.roomGroups.flatMap((g) => g.light), ...this.outdoor()])].filter((e) => this.finns(e)); }
  openUp() {
    const k = this.k; this.things = false; this.changes = false; this.just_ = false; this.cen_ = this.html();
    k._sheet.openUp({ id: "hela", title: "Hela huset", draw: (el) => { el.innerHTML = this.cen_; if (!el._sgCen) { el._sgCen = true; this.connect(el); } }, close: () => { this.things = false; clearTimeout(this.thingT); } })
      .catch((e) => console.error("sg-hus-3d: Hela huset", e));
  }
  html() {
    const k = this.k, S = k._control, lit = this.lamps().filter((e) => S.turnedOn(e)).length;
    const group = (id, nameLabel, L) => {
      const n = L.filter((e) => S.turnedOn(e)).length;
      return `<div class="sg-rad"><button type="button" class="sg-brytare" role="switch" aria-checked="${n > 0}" aria-label="${esc(nameLabel)}, ${n} av ${L.length} tända" data-c="group" data-g="${esc(id)}" data-key="c-${esc(id)}"><span class="sg-br-namn">${esc(nameLabel)}</span><span class="sg-br-lage">${n ? (L.length > 1 ? `${n} av ${L.length} tända` : "Tänd") : "Släckt"}</span><span class="sg-br-spar" aria-hidden="true"></span></button></div>`;
    };
    const room = k._data.roomGroups.map((g) => [g, g.light.filter((e) => this.finns(e))]).filter((x) => x[1].length), outdoor = this.outdoor();
    const h = k._hass, cov = Object.keys((h && h.states) || {}).filter((e) => dom(e) === "cover" && !((h.entities || {})[e] || {}).hidden).sort((a, b) => k._name(a).localeCompare(k._name(b), "sv"));
    const custom = this.itemList.map((e, i) => { const n = esc(this.finns(e) ? k._name(e) : e + " (finns inte)"); return `<li class="sg-rad"><span class="sg-namn">${n}</span>
      <button type="button" data-c="up" data-e="${esc(e)}" data-key="u-${esc(e)}" aria-label="Flytta ${n} tidigare"${i ? "" : " disabled"}>↑</button><button type="button" data-c="away" data-e="${esc(e)}" data-key="b-${esc(e)}" aria-label="Ta bort ${n} ur Mina vanliga">Ta bort</button></li>`; }).join("");
    return `<div class="sgcen"><button type="button" class="brett${this.things ? " saker" : ""}" data-c="turnOff" data-key="c-slack"${lit ? "" : ' aria-disabled="true"'}>${!lit ? "Allt är släckt" : this.things ? `Säkert? Tryck igen för att släcka ${lit}` : `Släck hela huset (${lit})`}</button>
      ${(this.jp = k._statusRow && k._statusRow.just ? k._statusRow.just.panel() : "") ? `<details class="sgv" data-j="1"${this.just_ ? " open" : ""}><summary data-key="c-just">Justera ljuset</summary>${this.jp}</details>` : ""}
      <h3>Rum</h3><div>${room.map(([g, L]) => group(g.id, g.nameLabel, L)).join("")}${outdoor.length ? group("_outdoor", "Utebelysning", outdoor) : ""}</div>
      ${cov.length ? `<h3>Persienner och portar</h3><div>${cov.map((e) => `<div class="lamp sg-rad" data-e="${esc(e)}"><span class="sg-namn">${esc(k._name(e))}</span><span class="sg-varde">${esc(S.modeText(e))}</span><button type="button" class="info" data-c="menu" data-e="${esc(e)}" data-key="i-${esc(e)}" aria-label="Fler val för ${esc(k._name(e))}">⋯</button></div>`).join("")}</div>` : ""}
      <details class="sgv"${this.changes ? " open" : ""}><summary data-key="c-andra">Mina vanliga (${this.itemList.length} av ${MAX})</summary>
        <p>Visas under rumsknapparna på den här skärmen.</p><ul style="list-style:none;margin:0;padding:0">${custom}</ul>
        ${this.itemList.length < MAX ? `<div class="sgv-lagg"><label for="sgv-val">Lägg till</label><select id="sgv-val" data-key="c-val">${this.choice()}</select><button type="button" data-c="add" data-key="c-lagg">Lägg till i Mina vanliga</button></div>` : "<p>Listan är full. Ta bort en för att lägga till en annan.</p>"}</details></div>`;
  }
  choice() {
    const k = this.k, S = k._control, h = k._hass, o = (L) => L.filter((e) => !this.hasKey(e)).sort((a, b) => k._name(a).localeCompare(k._name(b), "sv")).map((e) => `<option value="${esc(e)}">${esc(k._name(e))}</option>`).join("");
    const ids = Object.keys((h && h.states) || {}).filter((e) => { const r = (h.entities || {})[e]; return !(r && (r.hidden || r.hidden_by || r.entity_category)); });
    const g = (nameLabel, L) => { const x = o(L); return x ? `<optgroup label="${nameLabel}">${x}</optgroup>` : ""; };
    return g("Lampor", ids.filter((e) => dom(e) === "light")) + g("Scener", ids.filter((e) => dom(e) === "scene")) + g("TV och apparater", ids.filter((e) => ["turnedOn", "tv"].includes(S.controllable(e))));
  }
  cenUpd() {
    if (!this.active()) return;
    const inner = this.k._sheet.surface.querySelector(".sgark-inre"), a = this.k.shadowRoot.activeElement;
    if (a && a.id === "sgv-val") return;   // listan är öppen: ritas om vid nästa ändring
    const html = this.html(); if (html === this.cen_) return;
    const choice = (inner.querySelector("#sgv-val") || {}).value; this.cen_ = html; this.draw(inner, html);
    const s = inner.querySelector("#sgv-val"); if (s && choice && [...s.options].some((x) => x.value === choice)) s.value = choice;
  }
  connect(el) {   // ett lyssnare på arkets yta; gäller bara när Hela huset visas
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
        if (this.things && ev.detail > 1) return;   // ett dubbeltryck räknas inte som två val
        clearTimeout(this.thingT); if (!this.lamps().some((x) => S.turnedOn(x))) return;
        if (!this.things) { this.things = true; this.thingT = setTimeout(() => { this.things = false; this.cenUpd(); }, THINGS_MS); return this.cenUpd(); }
        this.things = false; S.assign(this.lamps(), false, { nameLabel: "Hela huset", undo: true }); this.cenUpd();
      } else if (c === "group") {
        const g = k._groupData(b.dataset.g), L = (b.dataset.g === "_outdoor" ? this.outdoor() : g.light).filter((x) => this.finns(x));
        S.assign(L, !L.some((x) => S.turnedOn(x)), { nameLabel: g ? g.nameLabel : "Utebelysning", undo: L.length > 1 });
      } else if (c === "menu") k._menu.openUp(e);
      else if (c === "up") this.relocate(e, -1);
      else if (c === "away") { this.assign(e, false); S.receipt("Borttagen ur Mina vanliga"); }
      else if (c === "add") { const s = el.querySelector("#sgv-val"); if (s && s.value && this.assign(s.value, true)) S.receipt(`${k._name(s.value)} finns nu i Mina vanliga`); }
    });
  }

  // ---------- Fråga först ----------
  async readAsk() { if (this.last) return; this.last = true; try { this.ask = (await this.k._readOut(ASK_KEY)) || {}; } catch (e) { this.last = false; console.warn("sg-hus-3d: Fråga först", e); } }
  async assignAsk(ent, turnedOn) {
    try { this.ask = await this.k._others(ASK_KEY, (v) => { v[ent] = turnedOn; }); this.k._control.receipt(turnedOn ? `Frågar först: ${this.k._name(ent)}` : `Frågar inte längre: ${this.k._name(ent)}`); }
    catch (e) { this.k._control.receipt("Kunde inte spara. Försök igen.", { error: true }); }
    this.k._menu.update();
  }
}
