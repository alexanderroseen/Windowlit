






import { esc } from "../overview.js";
import { say } from "./lang.js";
import { icon } from "./icons.js";
import { missing } from "./feature-needs.js";
const LAST_TEXT = { yaml: "Locked in the card settings", admin: "Only an administrator can change this." };
const START = [["simple", "Simple"], ["common", "Standard"], ["allt", "Everything"]];
const FOLDED = ["time", "planera"];
const BORROW = { show: [".chips.lager", ".entlista"], season: ['.ovrad[data-fn="season"]'], sun: ['.ovrad[data-fn="sun"]'] };


export class LayerPanel {
  constructor(k) { this.k = k; this.button = null; this.lan = []; this.receipt = ""; this.undo = null; this.opened = new Set(); }
  get F() { return this.k._fn; }
  get L() { return this.k._fnLib || {}; }
  get open() { const v = this.k._sheet && this.k._sheet.v; return !!v && v.id === "layer"; }

  mount(rotation) {
    const b = (this.button = rotation.querySelector(".lgk")); if (!b) return;
    b.addEventListener("click", () => (this.open ? this.k._sheet.close() : this.openUp()));
    this.sync();
  }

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
    this.k._sheet.openUpOver(this.button, { id: "layer", title: "Layers", draw: (el) => this.draw(el), close: () => { const i = this.k._sheet.surface.querySelector(".sgark-inre"); if (i) i.style.minHeight = ""; this.restore(); } });
  }

  layer(group) {
    const F = this.F, ground = new Set(this.L.BASE_VIEW.flatMap((g) => Object.keys(g.layer)));
    return (this.L.FEATURES || []).filter((f) => f.kind === "layer" && f.layerGroup === group && !ground.has(f.id) && F.finns(f.id));
  }
  rad(id, nameLabel, text, turnedOn, last, heavy) {
    return `<div class="sglg-rad"><button type="button" class="sg-lagerrad" role="switch" data-lager="${esc(id)}" aria-checked="${turnedOn}"${last ? ' aria-disabled="true"' : ""}>
      <span class="sg-lagerrad-namn">${esc(nameLabel)}${heavy ? ' <span class="sg-lagerrad-tung">Heavy</span>' : ""}</span>
      <span class="sg-lagerrad-text">${esc(text)}${last ? `<br><b>${esc(LAST_TEXT[last])}</b>` : ""}</span>
      <span class="sg-lagerrad-lage" aria-hidden="true"></span></button></div>`;
  }

  draw(el) {
    const a = this.k.shadowRoot.activeElement, focus = a && el.contains(a) ? a.dataset.lager || a.dataset.grund || a.dataset.start : null;
    const hold = this.k._holdMode && this.k._holdMode(el, focus);
    this.restore();
    const F = this.F, L = this.L, T = L.LAYER_TEXT || {};
    let h = `<div class="sglg">`;

    const gv = L.BASE_VIEW.filter((g) => Object.keys(g.layer).some((id) => F.finns(id)));
    if (gv.length > 1) {
      const now = gv.slice().reverse().find((g) => Object.entries(g.layer).every(([id, v]) => !F.finns(id) || F.varde(id) === v)) || gv[0];
      const last = Object.keys(gv[gv.length - 1].layer).map((id) => F.last(id)).find(Boolean);
      h += `<h3 id="sglg-gv">Base view</h3><div class="sg-segval" role="radiogroup" aria-labelledby="sglg-gv"${last ? ' aria-describedby="sglg-gvl"' : ""}>${gv.map((g) =>
        `<button type="button" role="radio" data-grund="${g.id}" aria-checked="${g === now}" tabindex="${g === now ? 0 : -1}"${last ? ' aria-disabled="true"' : ""}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${g.icon}"/></svg><span>${esc(g.nameLabel)}</span></button>`).join("")}</div>`;
      if (now.text) h += `<p class="sglg-last" style="font-weight:400" id="sglg-gvt">${esc(now.text)}</p>`;
      if (last) h += `<p class="sglg-last" id="sglg-gvl">${esc(LAST_TEXT[last])}</p>`;
    }

    h += `<section class="sglg-roof" hidden></section>`;
    for (const g of L.LAYER_GROUPS) {
      if (g.admin && !F.admin) continue;
      let r = this.layer(g.id).map((f) => { const t = T[f.id] || [f.nameLabel, ""]; return this.rad(f.id, t[0], t[1], F.varde(f.id), F.last(f.id), f.cost === "high"); }).join("");
      const kl = g.id === "hemmet" && F.activeOnes.get("climate");
      if (kl && kl.assignMap) r += this.rad("varmekarta", "Heat map", "Floors are coloured by the room temperature.", !!kl.mapData, "", false);
      if (g.id === "hemmet" && this.k.getAttribute("data-design") === "2" && this.k._lightPoints)
        r += this.rad("ljusniva", "Light level", "Is the light enough for what the room is used for? Too dark and too bright are marked with a pattern.", !!(this.k._lightLevel && this.k._lightLevel.turnedOn), "", false);
      if (!r) continue;
      // Groups that are seldom used are folded; their heading says what is on in them.
      const isOn = FOLDED.includes(g.id) ? this.layer(g.id).filter((f) => F.varde(f.id)).map((f) => say((T[f.id] || [f.nameLabel])[0])).join(", ") : "";
      h += FOLDED.includes(g.id) ? `<details class="sglg-fall" data-fall="${g.id}" data-grupp="${g.id}"${this.opened.has(g.id) ? " open" : ""}><summary><span>${esc(g.nameLabel)}${isOn ? `<small>${esc(isOn)}</small>` : ""}</span></summary><div class="sglg-rader">${r}</div></details>`
        : `<section data-grupp="${g.id}"><h3>${esc(g.nameLabel)}</h3><div class="sglg-rader">${r}</div></section>`;
    }

    const away = F.admin ? missing(this.k._hass, L.FEATURES.filter((f) => f.kind === "layer"), L.LAYER_GROUPS.flatMap((g) => this.layer(g.id))) : [];
    const awayRows = away.map((x) => `<p class="sglg-last" style="font-weight:400"><b>${esc(say(x.name))}</b><br>${esc(x.text)}</p>`).join("");
    if (away.length) h += away.length > 2 ? `<details class="sglg-fall" data-fall="away"${this.opened.has("away") ? " open" : ""}><summary><span>${esc(say("With another integration"))}<small>${esc(away.map((x) => say(x.name)).join(", "))}</small></span></summary>${awayRows}</details>` : `<section><h3>${esc(say("With another integration"))}</h3>${awayRows}</section>`;
    h += `<div class="sglg-start" role="group" aria-label="Start view"><span>Start mode:</span>${START.map(([id, n]) => `<button type="button" class="sg-knapp spok" data-start="${id}">${n}</button>`).join("")}</div>
      <p class="sglg-kvitto" role="status">${this.receipt ? `${esc(this.receipt)}${this.undo ? ' <button type="button" class="sg-knapp sekundar" data-angra>Undo</button>' : ""}` : ""}</p>`;
    el.innerHTML = h + "</div>";

    this.roof(el.querySelector(".sglg-roof"));
    for (const [id, sel] of Object.entries(BORROW)) {
      const rad = el.querySelector(`[data-lager="${id}"]`); if (!rad || !F.active(id)) continue;
      let after = rad;
      for (const s of sel) { const x = this.k.shadowRoot.querySelector(s); if (!x || x.closest(".sglg")) continue; const seg = x.matches(".chips.lager") && !x.classList.contains("sg-segval"); this.lan.push({ x, p: x.parentNode, n: x.nextSibling, d: x.hidden, seg }); if (!x.matches(".entlista")) x.hidden = false;
         x.classList.add("sglg-lan"); if (seg) x.classList.add("sg-segval"); 
         if (x.matches(".chips.lager")) { // The filters of the devices: a list to open, not thirteen loose words.
           const d = document.createElement("details"); d.className = "sglg-fall sglg-filter"; d.dataset.fall = "filter"; d.open = this.opened.has("filter");
           const n = x.querySelectorAll('[aria-pressed="true"]').length;
           d.innerHTML = `<summary><span>Show on the map (choose several)</span>${n ? `<b>${n}</b>` : ""}</summary>`;
           after.after(d); d.append(x); after = d;
         } else { after.after(x); after = x; } }
    }
    if (!el._sgLg) { el._sgLg = true; el.addEventListener("toggle", (e) => { const f = e.target.dataset && e.target.dataset.fall; if (f) this.opened[e.target.open ? "add" : "delete"](f); }, true); el.addEventListener("click", (e) => this.click(e, el)); el.addEventListener("keydown", (e) => this.tangent(e)); }
    if (hold) hold(); else if (focus) { const b = el.querySelector(`[data-lager="${focus}"],[data-grund="${focus}"],[data-start="${focus}"]`); if (b) b.focus({ preventScroll: true }); }
  }
  /** How much of the roof is seen (roof-fade.js). */
  roof(el) {
    const k = this.k; if (k._roofFade) return k._roofFade.row(el);
    import("./roof-fade.js").then((m) => { if (!k._roofFade) new m.RoofFade(k); if (el.isConnected) k._roofFade.row(el); }).catch(() => {});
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
    if (inner) {
      const h = inner.offsetHeight, top = inner.scrollTop, page = window.scrollY;
      if (h) inner.style.minHeight = Math.max(h, parseFloat(inner.style.minHeight) || 0) + "px";
      this.draw(inner);
      inner.scrollTop = top; if (window.scrollY !== page) window.scrollTo(window.scrollX, page);
    }
    if (this.k._layerChips) this.k._layerChips.draw();
  }
  async click(e, el) {
    const b = e.target.closest("button"); if (!b || !el.contains(b) || b.getAttribute("aria-busy") === "true") return;
    if (b.getAttribute("aria-disabled") === "true") return;
    const F = this.F;
    if (b.dataset.start) { const n = START.find(([id]) => id === b.dataset.start)[1]; return this.others(F.startModeModule(b.dataset.start), say("Start position {a} selected.", { a: say(n) }), b); }
    if ("angra" in b.dataset && this.undo) { const m = this.undo; this.undo = null; this.receipt = "Undone."; await F.assignSeveral(m); return this.redraw(); }
    if (b.dataset.grund) { const g = this.L.BASE_VIEW.find((x) => x.id === b.dataset.grund); return this.others(Object.fromEntries(Object.entries(g.layer).filter(([id]) => F.finns(id))), "", b); }
    const id = b.dataset.lager; if (!id) return;
    if (id === "varmekarta") { const kl = F.activeOnes.get("climate"); if (kl) { await kl.assignMap(!kl.mapData); this.redraw(); } return; }
    if (id === "ljusniva") {
      b.setAttribute("aria-busy", "true");
      try { const m = await import("./light-level.js" + new URL(import.meta.url).search); await m.toggle(this.k); }
      catch (err) { console.error("sg-hus-3d: light-level.js", err); this.receipt = "Light level could not be loaded."; }
      finally { b.removeAttribute("aria-busy"); }
      return this.redraw();
    }
    this.receipt = ""; this.undo = null;
    const turnedOn = !F.varde(id);
    await this.others({ [id]: turnedOn }, "", b);
    if (id === "network" && turnedOn && F.varde("network") && this.k._networkLayer) await this.k._networkLayer.showDirect();
  }

  tangent(e) {
    const b = e.target.closest && e.target.closest('[role="radio"]'); if (!b) return;
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!step) return;
    e.preventDefault();
    const alla = [...b.parentNode.querySelectorAll('[role="radio"]')], n = alla[(alla.indexOf(b) + step + alla.length) % alla.length];
    n.focus(); n.click();
  }
}
