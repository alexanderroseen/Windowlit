// NAV N2 – lagerpanelen (DESIGN-NAV §2b + §9, GRANSKNING-NAV G9–G28, REGISTER NAV-3).
// Lagerknappen i bilden (.sg-bildknapp, bredvid ⚙) öppnar panelen i det gemensamma arket (fn/panel.js; ett ark i taget, G15).
// Innehåll ur registret (funktioner.js: GRUNDVY, LAGERGRUPPER, LAGER_TEXT) – inga specialfall per lager (G26).
// Panelen stängs inte vid tryck: lagret tänds bakom den (som Google Maps). Låsta val visas låsta med skälet (G9).
// Gränser (G20): bara Funktioner-API:t (finns, varde, last, sattFlera, startlage), panel.js och stil.js. Undantag som får stå
// tills vidare (G19): Visa-radens underval (.chips.lager/.entlista) och raderna Årstid/Riktig sol lånas in som de är.
// UX-PRO-3d (s134): inlånade Visa-chips får det gemensamma segmentvalet (.sg-segval, flerval med aria-pressed) i stället för ett chipsband.
import { esc } from "../oversikt.js";
const LAST_TEXT = { yaml: "Låst i kortets inställningar", admin: "Låst av admin" };
const START = [["simple", "Enkel"], ["common", "Vanlig"], ["allt", "Allt"]];
const BORROW = { show: [".chips.lager", ".entlista"], season: ['.ovrad[data-fn="season"]'], sun: ['.ovrad[data-fn="sun"]'] };

// UX-PRO-3b (s132): på/av-rader är role=switch (inte navigering), grundvyn ett .sg-segval, Startläge sist.
export class LayerPanel {
  constructor(k) { this.k = k; this.button = null; this.lan = []; this.receipt = ""; this.undo = null; }
  get F() { return this.k._fn; }
  get L() { return this.k._fnLib || {}; }
  get open() { const v = this.k._sheet && this.k._sheet.v; return !!v && v.id === "layer"; }

  mount(rotation) {
    const b = (this.button = rotation.querySelector(".lgk")); if (!b) return;
    b.addEventListener("click", () => (this.open ? this.k._sheet.close() : this.openUp()));
    this.sync();
  }
  // G10: begränsade profiler (barnvakt, barn) får ingen lagerknapp – lagren följer profilen
  sync() {
    const b = this.button, F = this.F; if (!b) return;
    const hide = !F || !this.L.LAYER_GROUPS || F.limited();
    if (hide && this.open) this.k._sheet.close();
    b.hidden = hide;
    b.setAttribute("aria-expanded", String(this.open));
  }
  openUp() {
    if (!this.F || !this.k._sheet) return;
    this.receipt = ""; this.undo = null;
    this.k._sheet.openUpOver(this.button, { id: "layer", title: "Lager", draw: (el) => this.draw(el), close: () => this.restore() });
  }

  layer(group) {
    const F = this.F, ground = new Set(this.L.BASE_VIEW.flatMap((g) => Object.keys(g.layer)));
    return (this.L.FEATURES || []).filter((f) => f.kind === "layer" && f.layerGroup === group && !ground.has(f.id) && F.finns(f.id));
  }
  rad(id, nameLabel, text, turnedOn, last, heavy) {
    return `<button type="button" class="sg-lagerrad" role="switch" data-lager="${esc(id)}" aria-checked="${turnedOn}"${last ? ' aria-disabled="true"' : ""}>
      <span class="sg-lagerrad-namn">${esc(nameLabel)}${heavy ? ' <span class="sg-lagerrad-tung">Tungt</span>' : ""}</span>
      <span class="sg-lagerrad-text">${esc(text)}${last ? `<br><b>${esc(LAST_TEXT[last])}</b>` : ""}</span>
      <span class="sg-lagerrad-lage" aria-hidden="true">${turnedOn ? "På" : "Av"}</span></button>`;
  }

  draw(el) {
    const a = this.k.shadowRoot.activeElement, focus = a && el.contains(a) ? a.dataset.lager || a.dataset.grund || a.dataset.start : null;
    const hold = this.k._holdMode && this.k._holdMode(el, focus);   // mäts före aterstall: annars hoppar arket
    this.restore();
    const F = this.F, L = this.L, T = L.LAYER_TEXT || {};
    let h = `<div class="sglg">`;
    // grundvyn (G12): symboler, en vald. Bara om huset har omgivning eller träd.
    const gv = L.BASE_VIEW.filter((g) => Object.keys(g.layer).some((id) => F.finns(id)));
    if (gv.length > 1) {
      const now = gv.slice().reverse().find((g) => Object.entries(g.layer).every(([id, v]) => !F.finns(id) || F.varde(id) === v)) || gv[0];
      const last = Object.keys(gv[gv.length - 1].layer).map((id) => F.last(id)).find(Boolean);
      h += `<h3 id="sglg-gv">Grundvy</h3><div class="sg-segval" role="radiogroup" aria-labelledby="sglg-gv"${last ? ' aria-describedby="sglg-gvl"' : ""}>${gv.map((g) =>
        `<button type="button" role="radio" data-grund="${g.id}" aria-checked="${g === now}" tabindex="${g === now ? 0 : -1}"${last ? ' aria-disabled="true"' : ""}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${g.icon}"/></svg><span>${esc(g.nameLabel)}</span></button>`).join("")}</div>`;
      if (last) h += `<p class="sglg-last" id="sglg-gvl">${esc(LAST_TEXT[last])}</p>`;
    }
    // G26/G-28c: våningsväljaren ligger i bilden (fn/vaningar.js, I37), inte i lagerpanelen
    for (const g of L.LAYER_GROUPS) {
      if (g.admin && !F.admin) continue;
      let r = this.layer(g.id).map((f) => { const t = T[f.id] || [f.nameLabel, ""]; return this.rad(f.id, t[0], t[1], F.varde(f.id), F.last(f.id), f.cost === "high"); }).join("");
      const kl = g.id === "hemmet" && F.activeOnes.get("climate");
      if (kl && kl.assignMap) r += this.rad("varmekarta", "Värmekarta", "Golven färgas efter temperaturen i rummen.", !!kl.mapData, "", false);
      if (g.id === "hemmet" && this.k.getAttribute("data-design") === "2" && this.k._lightPoints)   // N9 L5 (LJN-15): bara med designflaggan
        r += this.rad("ljusniva", "Ljusnivå", "Räcker lampornas ljus för det rummet används till? För mörkt och starkt markeras med mönster.", !!(this.k._lightLevel && this.k._lightLevel.turnedOn), "", false);
      if (r) h += `<section data-grupp="${g.id}"><h3>${esc(g.nameLabel)}</h3><div class="sglg-rader">${r}</div></section>`;
    }
    // UX-PRO-3b: färdiga urval sist (en handling, inte en navigeringsnivå ovanför lagren); kvittot med Ångra står vid knapparna
    h += `<div class="sglg-start" role="group" aria-label="Startläge"><span>Startläge:</span>${START.map(([id, n]) => `<button type="button" class="sg-lank" data-start="${id}">${n}</button>`).join("")}</div>
      <p class="sglg-kvitto" role="status">${this.receipt ? `${esc(this.receipt)}${this.undo ? ' <button type="button" class="sg-lank" data-angra>Ångra</button>' : ""}` : ""}</p>`;
    el.innerHTML = h + "</div>";
    // inlånade delar under sina rader (bara när lagret är på)
    for (const [id, sel] of Object.entries(BORROW)) {
      const rad = el.querySelector(`[data-lager="${id}"]`); if (!rad || !F.active(id)) continue;
      let after = rad;
      for (const s of sel) { const x = this.k.shadowRoot.querySelector(s); if (!x || x.closest(".sglg")) continue; const seg = x.matches(".chips.lager") && !x.classList.contains("sg-segval"); this.lan.push({ x, p: x.parentNode, n: x.nextSibling, d: x.hidden, seg }); if (!x.matches(".entlista")) x.hidden = false;   // tom lista (inget valt i Visa) visas inte som en död knapp
         x.classList.add("sglg-lan"); if (seg) x.classList.add("sg-segval"); after.after(x); after = x; }
    }
    if (!el._sgLg) { el._sgLg = true; el.addEventListener("click", (e) => this.click(e, el)); el.addEventListener("keydown", (e) => this.tangent(e)); }
    if (hold) hold(); else if (focus) { const b = el.querySelector(`[data-lager="${focus}"],[data-grund="${focus}"],[data-start="${focus}"]`); if (b) b.focus({ preventScroll: true }); }
  }
  restore() {
    for (const l of this.lan.reverse()) { l.x.classList.remove("sglg-lan"); if (l.seg) l.x.classList.remove("sg-segval"); if (l.p && l.p.isConnected) l.p.insertBefore(l.x, l.n && l.n.parentNode === l.p ? l.n : null); else l.x.remove(); l.x.hidden = l.d; }
    this.lan = [];
  }

  async others(map, receipt, btn) {
    const F = this.F, before = Object.fromEntries(Object.keys(map).map((id) => [id, F.varde(id)]));
    if (btn) btn.setAttribute("aria-busy", "true");
    try { await F.assignSeveral(map); } finally { if (btn) btn.removeAttribute("aria-busy"); }
    if (receipt) { this.receipt = receipt; this.undo = before; }
    this.redraw();
  }
  redraw() {
    const inner = this.k._sheet && this.open && this.k._sheet.surface.querySelector(".sgark-inre");
    if (inner) this.draw(inner);
    if (this.k._layerChips) this.k._layerChips.draw();
  }
  async click(e, el) {
    const b = e.target.closest("button"); if (!b || !el.contains(b) || b.getAttribute("aria-busy") === "true") return;
    if (b.getAttribute("aria-disabled") === "true") return;   // låst: texten på raden säger varför
    const F = this.F;
    if (b.dataset.start) { const n = START.find(([id]) => id === b.dataset.start)[1]; return this.others(F.startModeModule(b.dataset.start), `Startläge ${n} valt.`, b); }
    if ("undo" in b.dataset && this.undo) { const m = this.undo; this.undo = null; this.receipt = "Ångrat."; await F.assignSeveral(m); return this.redraw(); }
    if (b.dataset.grund) { const g = this.L.BASE_VIEW.find((x) => x.id === b.dataset.grund); return this.others(Object.fromEntries(Object.entries(g.layer).filter(([id]) => F.finns(id))), "", b); }
    const id = b.dataset.lager; if (!id) return;
    if (id === "varmekarta") { const kl = F.activeOnes.get("climate"); if (kl) { await kl.assignMap(!kl.mapData); this.redraw(); } return; }
    if (id === "ljusniva") {   // N9 L5: modulen laddas först här
      b.setAttribute("aria-busy", "true");
      try { const m = await import("./ljusniva.js" + new URL(import.meta.url).search); await m.toggle(this.k); }
      catch (err) { console.error("sg-hus-3d: ljusniva.js", err); this.receipt = "Ljusnivå kunde inte laddas."; }
      finally { b.removeAttribute("aria-busy"); }
      return this.redraw();
    }
    this.receipt = ""; this.undo = null;
    const turnedOn = !F.varde(id);
    await this.others({ [id]: turnedOn }, "", b);
    if (id === "network" && turnedOn && F.varde("network") && this.k._networkLayer) await this.k._networkLayer.showDirect();   // lagret visar något direkt
  }
  // radiogruppen: pilar flyttar och väljer (WAI-ARIA radio)
  tangent(e) {
    const b = e.target.closest && e.target.closest('[role="radio"]'); if (!b) return;
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!step) return;
    e.preventDefault();
    const alla = [...b.parentNode.querySelectorAll('[role="radio"]')], n = alla[(alla.indexOf(b) + step + alla.length) % alla.length];
    n.focus(); n.click();
  }
}
