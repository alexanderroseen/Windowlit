// NAV N2 – lagerpanelen (DESIGN-NAV §2b + §9, GRANSKNING-NAV G9–G28, REGISTER NAV-3).
// Lagerknappen i bilden (.sg-bildknapp, bredvid ⚙) öppnar panelen i det gemensamma arket (fn/panel.js; ett ark i taget, G15).
// Innehåll ur registret (funktioner.js: GRUNDVY, LAGERGRUPPER, LAGER_TEXT) – inga specialfall per lager (G26).
// Panelen stängs inte vid tryck: lagret tänds bakom den (som Google Maps). Låsta val visas låsta med skälet (G9).
// Gränser (G20): bara Funktioner-API:t (finns, varde, last, sattFlera, startlage), panel.js och stil.js. Undantag som får stå
// tills vidare (G19): Visa-radens underval (.chips.lager/.entlista) och raderna Årstid/Riktig sol lånas in som de är.
// UX-PRO-3d (s134): inlånade Visa-chips får det gemensamma segmentvalet (.sg-segval, flerval med aria-pressed) i stället för ett chipsband.
import { esc } from "../oversikt.js";
const LAST_TEXT = { yaml: "Låst i kortets inställningar", admin: "Låst av admin" };
const START = [["enkel", "Enkel"], ["vanlig", "Vanlig"], ["allt", "Allt"]];
const LANA = { visa: [".chips.lager", ".entlista"], arstid: ['.ovrad[data-fn="arstid"]'], sol: ['.ovrad[data-fn="sol"]'] };

// UX-PRO-3b (s132): på/av-rader är role=switch (inte navigering), grundvyn ett .sg-segval, Startläge sist.
export class LagerPanel {
  constructor(k) { this.k = k; this.knapp = null; this.lan = []; this.kvitto = ""; this.angra = null; }
  get F() { return this.k._fn; }
  get L() { return this.k._fnLib || {}; }
  get oppen() { const v = this.k._ark && this.k._ark.v; return !!v && v.id === "lager"; }

  montera(rot) {
    const b = (this.knapp = rot.querySelector(".lgk")); if (!b) return;
    b.addEventListener("click", () => (this.oppen ? this.k._ark.stang() : this.oppna()));
    this.synka();
  }
  // G10: begränsade profiler (barnvakt, barn) får ingen lagerknapp – lagren följer profilen
  synka() {
    const b = this.knapp, F = this.F; if (!b) return;
    const dolj = !F || !this.L.LAGERGRUPPER || F.begransad();
    if (dolj && this.oppen) this.k._ark.stang();
    b.hidden = dolj;
    b.setAttribute("aria-expanded", String(this.oppen));
  }
  oppna() {
    if (!this.F || !this.k._ark) return;
    this.kvitto = ""; this.angra = null;
    this.k._ark.oppnaOver(this.knapp, { id: "lager", titel: "Lager", rita: (el) => this.rita(el), stang: () => this.aterstall() });
  }

  lager(grupp) {
    const F = this.F, grund = new Set(this.L.GRUNDVY.flatMap((g) => Object.keys(g.lager)));
    return (this.L.FUNKTIONER || []).filter((f) => f.slag === "lager" && f.lagerGrupp === grupp && !grund.has(f.id) && F.finns(f.id));
  }
  rad(id, namn, text, pa, last, tung) {
    return `<button type="button" class="sg-lagerrad" role="switch" data-lager="${esc(id)}" aria-checked="${pa}"${last ? ' aria-disabled="true"' : ""}>
      <span class="sg-lagerrad-namn">${esc(namn)}${tung ? ' <span class="sg-lagerrad-tung">Tungt</span>' : ""}</span>
      <span class="sg-lagerrad-text">${esc(text)}${last ? `<br><b>${esc(LAST_TEXT[last])}</b>` : ""}</span>
      <span class="sg-lagerrad-lage" aria-hidden="true">${pa ? "På" : "Av"}</span></button>`;
  }

  rita(el) {
    this.aterstall();
    const F = this.F, L = this.L, T = L.LAGER_TEXT || {}, a = this.k.shadowRoot.activeElement, fokus = a && el.contains(a) ? a.dataset.lager || a.dataset.grund || a.dataset.start : null;
    let h = `<div class="sglg">`;
    // grundvyn (G12): symboler, en vald. Bara om huset har omgivning eller träd.
    const gv = L.GRUNDVY.filter((g) => Object.keys(g.lager).some((id) => F.finns(id)));
    if (gv.length > 1) {
      const nu = gv.slice().reverse().find((g) => Object.entries(g.lager).every(([id, v]) => !F.finns(id) || F.varde(id) === v)) || gv[0];
      const last = Object.keys(gv[gv.length - 1].lager).map((id) => F.last(id)).find(Boolean);
      h += `<h3 id="sglg-gv">Grundvy</h3><div class="sg-segval" role="radiogroup" aria-labelledby="sglg-gv"${last ? ' aria-describedby="sglg-gvl"' : ""}>${gv.map((g) =>
        `<button type="button" role="radio" data-grund="${g.id}" aria-checked="${g === nu}" tabindex="${g === nu ? 0 : -1}"${last ? ' aria-disabled="true"' : ""}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${g.ikon}"/></svg><span>${esc(g.namn)}</span></button>`).join("")}</div>`;
      if (last) h += `<p class="sglg-last" id="sglg-gvl">${esc(LAST_TEXT[last])}</p>`;
    }
    // G26/G-28c: våningsväljaren ligger i bilden (fn/vaningar.js, I37), inte i lagerpanelen
    for (const g of L.LAGERGRUPPER) {
      if (g.admin && !F.admin) continue;
      let r = this.lager(g.id).map((f) => { const t = T[f.id] || [f.namn, ""]; return this.rad(f.id, t[0], t[1], F.varde(f.id), F.last(f.id), f.kostnad === "hog"); }).join("");
      const kl = g.id === "hemmet" && F.aktiva.get("klimat");
      if (kl && kl.sattKarta) r += this.rad("varmekarta", "Värmekarta", "Golven färgas efter temperaturen i rummen.", !!kl.karta, "", false);
      if (g.id === "hemmet" && this.k.getAttribute("data-design") === "2" && this.k._ljusPunkter)   // N9 L5 (LJN-15): bara med designflaggan
        r += this.rad("ljusniva", "Ljusnivå", "Räcker lampornas ljus för det rummet används till? För mörkt och starkt markeras med mönster.", !!(this.k._ljusniva && this.k._ljusniva.pa), "", false);
      if (r) h += `<section data-grupp="${g.id}"><h3>${esc(g.namn)}</h3><div class="sglg-rader">${r}</div></section>`;
    }
    // UX-PRO-3b: färdiga urval sist (en handling, inte en navigeringsnivå ovanför lagren); kvittot med Ångra står vid knapparna
    h += `<div class="sglg-start" role="group" aria-label="Startläge"><span>Startläge:</span>${START.map(([id, n]) => `<button type="button" class="sg-lank" data-start="${id}">${n}</button>`).join("")}</div>
      <p class="sglg-kvitto" role="status">${this.kvitto ? `${esc(this.kvitto)}${this.angra ? ' <button type="button" class="sg-lank" data-angra>Ångra</button>' : ""}` : ""}</p>`;
    el.innerHTML = h + "</div>";
    // inlånade delar under sina rader (bara när lagret är på)
    for (const [id, sel] of Object.entries(LANA)) {
      const rad = el.querySelector(`[data-lager="${id}"]`); if (!rad || !F.aktiv(id)) continue;
      let efter = rad;
      for (const s of sel) { const x = this.k.shadowRoot.querySelector(s); if (!x || x.closest(".sglg")) continue; const seg = x.matches(".chips.lager") && !x.classList.contains("sg-segval"); this.lan.push({ x, p: x.parentNode, n: x.nextSibling, d: x.hidden, seg }); x.hidden = false; x.classList.add("sglg-lan"); if (seg) x.classList.add("sg-segval"); efter.after(x); efter = x; }
    }
    if (!el._sgLg) { el._sgLg = true; el.addEventListener("click", (e) => this.klick(e, el)); el.addEventListener("keydown", (e) => this.tangent(e)); }
    if (fokus) { const b = el.querySelector(`[data-lager="${fokus}"],[data-grund="${fokus}"],[data-start="${fokus}"]`); if (b) b.focus({ preventScroll: true }); }
  }
  aterstall() {
    for (const l of this.lan.reverse()) { l.x.classList.remove("sglg-lan"); if (l.seg) l.x.classList.remove("sg-segval"); if (l.p && l.p.isConnected) l.p.insertBefore(l.x, l.n && l.n.parentNode === l.p ? l.n : null); else l.x.remove(); l.x.hidden = l.d; }
    this.lan = [];
  }

  async andra(map, kvitto, btn) {
    const F = this.F, fore = Object.fromEntries(Object.keys(map).map((id) => [id, F.varde(id)]));
    if (btn) btn.setAttribute("aria-busy", "true");
    try { await F.sattFlera(map); } finally { if (btn) btn.removeAttribute("aria-busy"); }
    if (kvitto) { this.kvitto = kvitto; this.angra = fore; }
    this.omrita();
  }
  omrita() {
    const inre = this.k._ark && this.oppen && this.k._ark.yta.querySelector(".sgark-inre");
    if (inre) this.rita(inre);
    if (this.k._lagerChips) this.k._lagerChips.rita();
  }
  async klick(e, el) {
    const b = e.target.closest("button"); if (!b || !el.contains(b) || b.getAttribute("aria-busy") === "true") return;
    if (b.getAttribute("aria-disabled") === "true") return;   // låst: texten på raden säger varför
    const F = this.F;
    if (b.dataset.start) { const n = START.find(([id]) => id === b.dataset.start)[1]; return this.andra(F.startlage(b.dataset.start), `Startläge ${n} valt.`, b); }
    if ("angra" in b.dataset && this.angra) { const m = this.angra; this.angra = null; this.kvitto = "Ångrat."; await F.sattFlera(m); return this.omrita(); }
    if (b.dataset.grund) { const g = this.L.GRUNDVY.find((x) => x.id === b.dataset.grund); return this.andra(Object.fromEntries(Object.entries(g.lager).filter(([id]) => F.finns(id))), "", b); }
    const id = b.dataset.lager; if (!id) return;
    if (id === "varmekarta") { const kl = F.aktiva.get("klimat"); if (kl) { await kl.sattKarta(!kl.karta); this.omrita(); } return; }
    if (id === "ljusniva") {   // N9 L5: modulen laddas först här
      b.setAttribute("aria-busy", "true");
      try { const m = await import("./ljusniva.js" + new URL(import.meta.url).search); await m.vaxla(this.k); }
      catch (err) { console.error("sg-hus-3d: ljusniva.js", err); this.kvitto = "Ljusnivå kunde inte laddas."; }
      finally { b.removeAttribute("aria-busy"); }
      return this.omrita();
    }
    this.kvitto = ""; this.angra = null;
    const pa = !F.varde(id);
    await this.andra({ [id]: pa }, "", b);
    if (id === "nat" && pa && F.varde("nat") && this.k._natLager) await this.k._natLager.visaDirekt();   // lagret visar något direkt
  }
  // radiogruppen: pilar flyttar och väljer (WAI-ARIA radio)
  tangent(e) {
    const b = e.target.closest && e.target.closest('[role="radio"]'); if (!b) return;
    const steg = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!steg) return;
    e.preventDefault();
    const alla = [...b.parentNode.querySelectorAll('[role="radio"]')], n = alla[(alla.indexOf(b) + steg + alla.length) % alla.length];
    n.focus(); n.click();
  }
}
