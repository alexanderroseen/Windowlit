// U5c: "Hela huset" (centralmenyn, NP-2.1a), "Mina vanliga" (G-8m) och "Fråga först" per entitet (NP-2.1b).
// - Raden under rumsknapparna i Styr: Hela huset + högst fem egna val (enheter och scener). Valen sparas i webbläsaren, så att varje
//   skärm har sina och att även den som inte är admin kan välja. Barnvakt och barn har sina egna vyer och ser inte raden.
// - Hela huset: arket med alla rum som brytare, utebelysningen, persienner och portar. "Släck hela huset" kräver två tryck och kan ångras.
// - Fråga först: {entitet: true|false} i HA:s lagring (alla skärmar), ändras av admin i snabbmenyn. Utan val gäller namnlistan i fn/styr.js.
import { renEnt, HALL_MS, RORELSE_PX } from "./styr.js";

export const MAX = 5;
const LS = "sg_mina_vanliga", FRAGA_NYCKEL = "sg_fraga_forst", SAKER_MS = 8000;
import { esc, stilEl } from "../oversikt.js";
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

export class Vanliga {
  constructor(k) { this.k = k; this.lista = []; this.fraga = {}; this.html_ = ""; this.cen_ = ""; this.saker = false; this.andrar = false; }

  montera(rot) {
    const k = this.k, st = stilEl(CSS); rot.appendChild(st);
    try { const v = JSON.parse(localStorage.getItem(LS) || "[]"); if (Array.isArray(v)) this.lista = v.filter((x) => typeof x === "string").slice(0, MAX); } catch (e) { /* tom lista */ }
    const el = (this.el = document.createElement("div")); el.className = "sgvan"; el.setAttribute("role", "group"); el.setAttribute("aria-label", "Hela huset och mina vanliga");
    k._chipsEl.after(el);
    let hall = 0, ner = null, hallit = false;
    el.addEventListener("pointerdown", (e) => {
      clearTimeout(hall); hallit = false; const b = e.target.closest("[data-van]"); if (!b || e.button > 0 || dom(b.dataset.van) === "scene") return;
      ner = { x: e.clientX, y: e.clientY }; hall = setTimeout(() => { hallit = true; k._meny.oppna(b.dataset.van); }, HALL_MS);
    });
    el.addEventListener("pointermove", (e) => { if (ner && Math.hypot(e.clientX - ner.x, e.clientY - ner.y) >= RORELSE_PX) clearTimeout(hall); });
    for (const ev of ["pointerup", "pointercancel", "pointerleave"]) el.addEventListener(ev, () => clearTimeout(hall));
    el.addEventListener("contextmenu", (e) => {
      const b = e.target.closest("[data-van]"); if (!b) return; e.preventDefault();
      if (e.pointerType !== "touch" && e.pointerType !== "pen" && dom(b.dataset.van) !== "scene") k._meny.oppna(b.dataset.van);
    });
    el.addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b) return;
      if (hallit && e.detail) { hallit = false; return; }
      if (b.classList.contains("hela")) return this.oppna();
      this.kor(b.dataset.van);
    });
  }

  kor(ent) {
    const k = this.k, S = k._styr;
    if (dom(ent) === "scene") { k._anrop("scene", "turn_on", ent).then((ok) => { if (ok) S.kvitto(`${k._namn(ent)}: startad`); }); return; }
    const tv = (k._data.tv || []).find((t) => (t.spelare || []).includes(ent));
    if (tv) S.tvVaxla(tv); else S.vaxla(ent);
  }

  // ---------- raden ----------
  syns() { const L = this.k._lagesrad; return !!(L && L.aktiv); }
  finns(ent) { return !!this.k._stat(ent); }
  har(ent) { return this.lista.includes(renEnt(ent)); }
  spara() { try { localStorage.setItem(LS, JSON.stringify(this.lista)); } catch (e) { /* privat läge: gäller tills sidan laddas om */ } this.uppdatera(); }
  satt(ent, pa) {   // false = full
    ent = renEnt(ent); const utan = this.lista.filter((x) => x !== ent);
    if (pa && utan.length >= MAX) return false;
    this.lista = pa ? [...utan, ent] : utan; this.spara(); return true;
  }
  flytta(ent, d) { const i = this.lista.indexOf(ent), j = i + d; if (i < 0 || j < 0 || j >= this.lista.length) return; const L = [...this.lista]; [L[i], L[j]] = [L[j], L[i]]; this.lista = L; this.spara(); }

  uppdatera() {   // efter varje hass-ändring (Styr.efterHass)
    const k = this.k, S = k._styr; if (!this.el || !k._data || !this.syns()) return;
    const html = `<button type="button" class="chip hela" data-key="hela" data-sg="hela-huset">Hela huset</button>` + this.lista.filter((e) => this.finns(e)).map((e) => {
      const n = esc(k._namn(e));
      if (dom(e) === "scene") return `<button type="button" class="chip" data-van="${esc(e)}" data-key="v-${esc(e)}" aria-label="Starta scenen ${n}"><span class="nm">${n}</span><small>Scen</small></button>`;
      return `<button type="button" class="chip" role="switch" aria-checked="${S.pa(e)}" aria-label="${n}${S.svarar(e) ? "" : ", svarar inte"}"${S.vantar.has(e) ? ' aria-busy="true"' : ""} data-van="${esc(e)}" data-key="v-${esc(e)}"><span class="nm">${n}</span><small>${esc(S.lageText(e))}</small></button>`;
    }).join("");
    if (html !== this.html_) { this.html_ = html; this.rita(this.el, html); }
    this.cenUppd();
  }
  rita(el, html) {   // fokus står kvar på samma knapp
    const a = this.k.shadowRoot.activeElement, key = a && el.contains(a) ? a.dataset.key : null;
    el.innerHTML = html;
    if (!key) return;
    const t = el.querySelector(`[data-key="${window.CSS.escape(key)}"]:not(:disabled)`) || el.querySelector("button:not(:disabled),summary"); if (t) t.focus({ preventScroll: true });
  }

  // ---------- Hela huset ----------
  aktiv() { const v = this.k._ark && this.k._ark.v; return !!v && v.id === "hela"; }
  ute() { return [...new Set((this.k._data.utelampor || []).flatMap((u) => u.ent))].filter((e) => this.finns(e)); }
  lampor() { return [...new Set([...this.k._data.rumgrupper.flatMap((g) => g.ljus), ...this.ute()])].filter((e) => this.finns(e)); }
  oppna() {
    const k = this.k; this.saker = false; this.andrar = false; this.just_ = false; this.cen_ = this.html();
    k._ark.oppna({ id: "hela", titel: "Hela huset", rita: (el) => { el.innerHTML = this.cen_; if (!el._sgCen) { el._sgCen = true; this.koppla(el); } }, stang: () => { this.saker = false; clearTimeout(this.sakT); } })
      .catch((e) => console.error("sg-hus-3d: Hela huset", e));
  }
  html() {
    const k = this.k, S = k._styr, tanda = this.lampor().filter((e) => S.pa(e)).length;
    const grupp = (id, namn, L) => {
      const n = L.filter((e) => S.pa(e)).length;
      return `<div class="sg-rad"><button type="button" class="sg-brytare" role="switch" aria-checked="${n > 0}" aria-label="${esc(namn)}, ${n} av ${L.length} tända" data-c="grupp" data-g="${esc(id)}" data-key="c-${esc(id)}"><span class="sg-br-namn">${esc(namn)}</span><span class="sg-br-lage">${n ? (L.length > 1 ? `${n} av ${L.length} tända` : "Tänd") : "Släckt"}</span><span class="sg-br-spar" aria-hidden="true"></span></button></div>`;
    };
    const rum = k._data.rumgrupper.map((g) => [g, g.ljus.filter((e) => this.finns(e))]).filter((x) => x[1].length), ute = this.ute();
    const h = k._hass, cov = Object.keys((h && h.states) || {}).filter((e) => dom(e) === "cover" && !((h.entities || {})[e] || {}).hidden).sort((a, b) => k._namn(a).localeCompare(k._namn(b), "sv"));
    const egna = this.lista.map((e, i) => { const n = esc(this.finns(e) ? k._namn(e) : e + " (finns inte)"); return `<li class="sg-rad"><span class="sg-namn">${n}</span>
      <button type="button" data-c="upp" data-e="${esc(e)}" data-key="u-${esc(e)}" aria-label="Flytta ${n} tidigare"${i ? "" : " disabled"}>↑</button><button type="button" data-c="bort" data-e="${esc(e)}" data-key="b-${esc(e)}" aria-label="Ta bort ${n} ur Mina vanliga">Ta bort</button></li>`; }).join("");
    return `<div class="sgcen"><button type="button" class="brett${this.saker ? " saker" : ""}" data-c="slack" data-key="c-slack"${tanda ? "" : ' aria-disabled="true"'}>${!tanda ? "Allt är släckt" : this.saker ? `Säkert? Tryck igen för att släcka ${tanda}` : `Släck hela huset (${tanda})`}</button>
      ${(this.jp = k._lagesrad && k._lagesrad.just ? k._lagesrad.just.panel() : "") ? `<details class="sgv" data-j="1"${this.just_ ? " open" : ""}><summary data-key="c-just">Justera ljuset</summary>${this.jp}</details>` : ""}
      <h3>Rum</h3><div>${rum.map(([g, L]) => grupp(g.id, g.namn, L)).join("")}${ute.length ? grupp("_ute", "Utebelysning", ute) : ""}</div>
      ${cov.length ? `<h3>Persienner och portar</h3><div>${cov.map((e) => `<div class="lamp sg-rad" data-e="${esc(e)}"><span class="sg-namn">${esc(k._namn(e))}</span><span class="sg-varde">${esc(S.lageText(e))}</span><button type="button" class="info" data-c="meny" data-e="${esc(e)}" data-key="i-${esc(e)}" aria-label="Fler val för ${esc(k._namn(e))}">⋯</button></div>`).join("")}</div>` : ""}
      <details class="sgv"${this.andrar ? " open" : ""}><summary data-key="c-andra">Mina vanliga (${this.lista.length} av ${MAX})</summary>
        <p>Visas under rumsknapparna på den här skärmen.</p><ul style="list-style:none;margin:0;padding:0">${egna}</ul>
        ${this.lista.length < MAX ? `<div class="sgv-lagg"><label for="sgv-val">Lägg till</label><select id="sgv-val" data-key="c-val">${this.val()}</select><button type="button" data-c="lagg" data-key="c-lagg">Lägg till i Mina vanliga</button></div>` : "<p>Listan är full. Ta bort en för att lägga till en annan.</p>"}</details></div>`;
  }
  val() {
    const k = this.k, S = k._styr, h = k._hass, o = (L) => L.filter((e) => !this.har(e)).sort((a, b) => k._namn(a).localeCompare(k._namn(b), "sv")).map((e) => `<option value="${esc(e)}">${esc(k._namn(e))}</option>`).join("");
    const ids = Object.keys((h && h.states) || {}).filter((e) => { const r = (h.entities || {})[e]; return !(r && (r.hidden || r.hidden_by || r.entity_category)); });
    const g = (namn, L) => { const x = o(L); return x ? `<optgroup label="${namn}">${x}</optgroup>` : ""; };
    return g("Lampor", ids.filter((e) => dom(e) === "light")) + g("Scener", ids.filter((e) => dom(e) === "scene")) + g("TV och apparater", ids.filter((e) => ["pa", "tv"].includes(S.styrbar(e))));
  }
  cenUppd() {
    if (!this.aktiv()) return;
    const inre = this.k._ark.yta.querySelector(".sgark-inre"), a = this.k.shadowRoot.activeElement;
    if (a && a.id === "sgv-val") return;   // listan är öppen: ritas om vid nästa ändring
    const html = this.html(); if (html === this.cen_) return;
    const val = (inre.querySelector("#sgv-val") || {}).value; this.cen_ = html; this.rita(inre, html);
    const s = inre.querySelector("#sgv-val"); if (s && val && [...s.options].some((x) => x.value === val)) s.value = val;
  }
  koppla(el) {   // ett lyssnare på arkets yta; gäller bara när Hela huset visas
    const k = this.k, S = k._styr;
    el.addEventListener("toggle", (e) => { if (this.aktiv() && e.target.classList.contains("sgv")) this[e.target.dataset.j ? "just_" : "andrar"] = e.target.open; }, true);
    el.addEventListener("change", (e) => { const t = e.target; if (t.dataset && t.dataset.act === "just" && this.aktiv()) { k._lagesrad.just.satt(k._lagesrad.just.gr(t.dataset.g), Number(t.value)); this.cenUppd(); } });
    el.addEventListener("click", (ev) => {
      const j = ev.target.closest("button[data-act=just]");
      if (j && this.aktiv()) { k._lagesrad.just.satt(k._lagesrad.just.gr(j.dataset.g), Number(j.dataset.v)); return this.cenUppd(); }
      const b = ev.target.closest("button[data-c]"); if (!b || !this.aktiv()) return;
      const c = b.dataset.c, e = b.dataset.e;
      if (c === "slack") {
        if (S.tidsresa()) return void S.sparrad(this.lampor()[0]);
        if (this.saker && ev.detail > 1) return;   // ett dubbeltryck räknas inte som två val
        clearTimeout(this.sakT); if (!this.lampor().some((x) => S.pa(x))) return;
        if (!this.saker) { this.saker = true; this.sakT = setTimeout(() => { this.saker = false; this.cenUppd(); }, SAKER_MS); return this.cenUppd(); }
        this.saker = false; S.satt(this.lampor(), false, { namn: "Hela huset", angra: true }); this.cenUppd();
      } else if (c === "grupp") {
        const g = k._gruppData(b.dataset.g), L = (b.dataset.g === "_ute" ? this.ute() : g.ljus).filter((x) => this.finns(x));
        S.satt(L, !L.some((x) => S.pa(x)), { namn: g ? g.namn : "Utebelysning", angra: L.length > 1 });
      } else if (c === "meny") k._meny.oppna(e);
      else if (c === "upp") this.flytta(e, -1);
      else if (c === "bort") { this.satt(e, false); S.kvitto("Borttagen ur Mina vanliga"); }
      else if (c === "lagg") { const s = el.querySelector("#sgv-val"); if (s && s.value && this.satt(s.value, true)) S.kvitto(`${k._namn(s.value)} finns nu i Mina vanliga`); }
    });
  }

  // ---------- Fråga först ----------
  async lasFraga() { if (this.last) return; this.last = true; try { this.fraga = (await this.k._lasa(FRAGA_NYCKEL)) || {}; } catch (e) { this.last = false; console.warn("sg-hus-3d: Fråga först", e); } }
  async sattFraga(ent, pa) {
    try { this.fraga = await this.k._andra(FRAGA_NYCKEL, (v) => { v[ent] = pa; }); this.k._styr.kvitto(pa ? `Frågar först: ${this.k._namn(ent)}` : `Frågar inte längre: ${this.k._namn(ent)}`); }
    catch (e) { this.k._styr.kvitto("Kunde inte spara. Försök igen.", { fel: true }); }
    this.k._meny.uppdatera();
  }
}
