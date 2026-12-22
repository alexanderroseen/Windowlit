

import { esc, number } from "../overview.js";
import { command } from "./commands.js";
import { DRAWING_COLOR as RF, ask } from "./style.js";
import { OUTDOOR, surface } from "./planbuild.js";
import { MATERIAL } from "./planbuild-ground.js";
import { bedMethods, BED_TOOL } from "./drawer-borders.js";
import { greeneryMethods, GREENERY_TOOLS, num, r2, lengthM, readLine, text as cornerText, choice } from "./drawer-green.js";

const SORT = [["grass", "Lawn"], ["gravel", "Gravel"], ["tiles", "Paving"], ["asphalt", "Asphalt"], ["flowerbed", "Flowerbed"], ["sand", "Sand"], ["pool", "Pool"], ["water", "Water"]]
  .map(([s, n]) => [s, n, MATERIAL[s === "pool" ? "water" : s].c]);
const sortName = (s) => (SORT.find((x) => x[0] === s) || SORT[0])[1];
const sortColor = (s) => (SORT.find((x) => x[0] === s) || SORT[0])[2];
const RAILING = [["auto", "Automatic"], ["none", "None"], ["alla", "All round"]];
const TOOLS = [["tgrans", "Plot boundary"], ["tmark", "Ground surface"], ["tdack", "Deck"], ...GREENERY_TOOLS, BED_TOOL];

export const OUTDOOR_CSS = `
  .rtrita>.rtlagen{grid-column:1/-1}.rtpan>.rtrita{grid-template-rows:auto minmax(0,1fr)}
  @media (max-width:860px){.rtpan>.rtrita{grid-template-rows:none}}
  .rtrita:not([data-lage="plot"]) .rttomt,.rtrita[data-lage="plot"] .rthus,.rtrita [data-vk^="t"],.rtrita[data-lage="plot"] [data-vk]:not([data-vk^="t"]),.rtrita[data-lage="plot"] .rtvanl{display:none}
  .rtrita[data-lage="plot"] [data-vk^="t"]{display:inline-flex}
  .rtsida[data-lage="plot"]>:not(.rtute):not(.rtul):not(.rtbf){display:none!important}
  .rtsida[data-lage="plot"] .rtbf>:not(summary):not(.rtul){display:none!important}
  .rtsorter{display:grid;grid-template-columns:repeat(auto-fit,minmax(84px,1fr));gap:6px}
  .rtsorter button{display:grid;justify-items:center;gap:2px;padding:6px 4px;min-height:44px}
  .rtsorter i{width:28px;height:14px;border-radius:var(--sg-r);border:1px solid var(--sg-kant)}
  .rtsida textarea{font-family:ui-monospace,monospace}
`;

export const outdoorMethods = {
  ...greeneryMethods,
  ...bedMethods,

  outdoorTabs() { return [["", "The house"], ["roof", "Roof"], ["plot", "The plot"]].map(([x, t]) => { const p = x === (this.krMode || ""); return `<button type="button" role="tab" data-kr="modeKey:${x}" aria-selected="${p}" tabindex="${p ? 0 : -1}">${t}</button>`; }).join(""); },
  outdoorTabTangent(rad) {
    rad.addEventListener("keydown", (e) => {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      e.preventDefault(); const L = [null, "roof", "plot"]; this.krSwap(L[(L.indexOf(this.krMode || null) + (e.key === "ArrowRight" ? 1 : 2)) % 3]); rad.querySelector('[aria-selected="true"]').focus();
    });
  },
  outdoorSort() { return this._outdoorSort || "grass"; },
  outdoorTools() {
    const rad = this.dlg.querySelector('.rtyta [role="toolbar"]'); if (!rad || rad.querySelector('[data-vk="tgrans"]')) return;
    rad.insertAdjacentHTML("afterbegin", TOOLS.map(([v, t]) => `<button type="button" class="rtk" data-vk="${v}" aria-pressed="false">${t}</button>`).join(""));
    this.updTools();
  },
  outdoorSwap(plot) {
    if (plot) { this._vkBefore = this.tools.startsWith("t") ? this._vkBefore : this.tools; this.tools = "tgrans"; }
    else if (this.tools.startsWith("t")) this.tools = this._vkBefore || "wall";
    const bf = this.dlg.querySelector(".rtbf"); if (bf && plot) bf.open = true;
    this.updTools(); this.drawUl();
  },
  outdoorDone() { const p = this.plan; return !!(p.plot || ["mark", "deck", "lines", "tree", "height", "beds"].some((n) => (p[n] || []).length)); },


  outdoorPanel(el) {
    const pl = this.plan, v = this.tools, mark = pl.mark || [], deck = pl.deck || [], plot = pl.plot && pl.plot.p;
    const isOpen = !!el.querySelector("details[open]");
    const corner = (id, p) => `<label for="rtu-${id}">Corners (x; y in metres, one per line)<textarea id="rtu-${id}" data-ute="p:${esc(id)}" rows="4">${esc(cornerText(p))}</textarea></label>`;
    const side = (p) => p.map((q, i) => number(lengthM(q, p[(i + 1) % p.length]), 1)).join(" + ");
    el.innerHTML = `<legend>The plot</legend>
      ${this.outdoorDone() ? "" : `<p class="rthj">Draw the plot boundary, or start with a suggestion.</p><button type="button" class="rtk" data-kr="outdoor:foresla">Suggest a plot</button>`}
      ${v === "tgrans" ? `<p class="rthj">Tap the corners one at a time. Tap the first corner (or Enter again on the last) to close.${plot ? ` Current limit: ${number(Math.abs(surface(plot)), 0)} m², sidor ${side(plot)} m.` : ""}</p>` : ""}
      ${v === "tmark" ? `<div class="rtsorter" role="group" aria-label="Kind of ground surface">${SORT.filter((s) => s[0] !== "water").map(([s, n, c]) => `<button type="button" class="rtk" data-kr="outdoor:sort:${s}" aria-pressed="${s === this.outdoorSort()}"><i style="background:${c}"></i>${n}</button>`).join("")}</div>
        <p class="rthj">Draw an area of ${esc(sortName(this.outdoorSort()).toLowerCase())}: tap the corners and close on the first one.</p>` : ""}
      ${v === "tdack" ? `<p class="rthj">Draw the deck's corners and close on the first one. Then tap an edge to put stairs there.</p>` : ""}
      ${this.greeneryPanel(v)}
      ${this.bedPanel(v)}
      ${this._neighbourLast ? "" : (setTimeout(() => this.outdoorNeighbourRead(), 0), "")}
      <div role="group" aria-label="The neighbourhood"><button type="button" class="rtk" data-kr="outdoor:neighbour">${this._neighbourAbout ? "Fetch the neighbourhood again" : "Fetch the neighbourhood"}</button>${this._neighbourAbout ? `<button type="button" class="rtk" data-kr="outdoor:grannbort">Remove the neighborhood</button><p class="rthj">Neighborhood © OpenStreetMap contributors (ODbL), fetched ${esc(this._neighbourAbout)}.</p>` : ""}${this._neighbourText ? `<p class="rthj" role="status">${esc(this._neighbourText)}</p>` : ""}</div>
      ${this.roomP ? `<button type="button" class="rtk" data-kr="outdoor:close">${v === "tlinje" ? "Finish the line" : "Close the area"}</button>` : ""}
      <details class="rtlv"${isOpen ? " open" : ""}><summary>List of the lot (${mark.length} ytor, ${deck.length} tires, ${this.greeneryCount()}, ${this.bedCount()})</summary>
      ${this.greeneryList(v)}
      ${this.bedList(v)}
      ${plot ? `<div role="group" aria-label="Plot boundary"><p class="rthj">Plot boundary ${number(Math.abs(surface(plot)), 0)} m²</p>${corner("plot", plot)}<button type="button" class="rtk" data-kr="outdoor:away:plot">Remove the plot boundary</button></div>` : ""}
      ${mark.map((m, i) => `<div role="group" aria-label="Ground surface ${i + 1}"><label for="rtus-${esc(m.id)}">Ground surface ${i + 1}, ${number(Math.abs(surface(m.p)), 0)} m²<select id="rtus-${esc(m.id)}" data-ute="sort:${esc(m.id)}">${choice(SORT, m.sort)}</select></label>
        ${corner(m.id, m.p)}<button type="button" class="rtk" data-kr="outdoor:away:${esc(m.id)}">Remove ground area ${i + 1}</button></div>`).join("")}
      ${deck.map((d, i) => `<div role="group" aria-label="Tire ${i + 1}"><div class="rtpar"><label for="rtuh-${esc(d.id)}">Tire ${i + 1}: height (m)<input id="rtuh-${esc(d.id)}" data-ute="h:${esc(d.id)}" inputmode="decimal" value="${esc(number(d.h == null ? 0.3 : d.h, 2))}" autocomplete="off"></label>
        <label for="rtur-${esc(d.id)}">Railing<select id="rtur-${esc(d.id)}" data-ute="railing:${esc(d.id)}">${choice(RAILING, d.railing || "auto")}</select></label></div>
        <label for="rtut-${esc(d.id)}">Trappa<select id="rtut-${esc(d.id)}" data-ute="stairs:${esc(d.id)}"><option value="">None</option>${d.p.map((q, k) => `<option value="${k}"${d.stairs && d.stairs.edge === k ? " selected" : ""}>Kant ${k + 1} (${number(lengthM(q, d.p[(k + 1) % d.p.length]), 1)} m)</option>`).join("")}</select></label>
        ${corner(d.id, d.p)}<button type="button" class="rtk" data-kr="outdoor:away:${esc(d.id)}">Remove deck ${i + 1}</button></div>`).join("")}
      </details>`;
  },


  outdoorNewItem() { this.after(""); this.drawSide(); this.draw(); },
  async outdoorNeighbourRead() {
    this._neighbourLast = true;
    try { const g = await this.k._readOut("sg_grannskap"); this._neighbourAbout = g && g.fetched ? String(g.fetched) : ""; } catch (e) { this._neighbourAbout = ""; }
    this.drawSide();
  },
  async outdoorNeighbourAway() {
    const ja = await ask(this.k, { title: "Remove the neighborhood?", text: "Neighbouring houses, roads and forest from OpenStreetMap are removed from the model. You can fetch them again later.", ja: "Remove", no: "Cancel" });
    if (!ja) return;
    try { await this.k._writeTo("sg_grannskap", null); this._neighbourAbout = ""; this._neighbourText = "The neighbourhood was removed. Reload the page to see it."; }
    catch (e) { this._neighbourText = "Could not remove the neighborhood right now."; }
    this.drawSide();
  },
  async outdoorNeighbour() {
    const h = this.k._hassLive || this.k._hass;
    if (!h || !h.callWS) return this.notify("The neighbourhood can only be fetched in Home Assistant.", true);
    const ja = await ask(this.k, { title: "Fetch the neighbourhood?", text: "Your home’s approximate location (±100 m) is sent to OpenStreetMap to fetch nearby houses and roads. No name or address is sent. Data © OpenStreetMap contributors (ODbL).", ja: "Fetch", no: "Cancel" });
    if (!ja) return;
    this._neighbourText = "Fetching …"; this.drawSide();
    try { const r = await command(h, "fetch_neighbourhood"); this._neighbourAbout = String(r.fetched); this._neighbourText = `Fetched ${r.buildings ?? r.hus} houses and ${r.roads ?? r.vagar} roads ${r.fetched}. © OpenStreetMap contributors. Reload the page to see them.`; }
    catch (e) { this._neighbourText = e && ["too_early", "for_tidigt"].includes(e.code) ? "Wait a few minutes before fetching again." : "Could not fetch the neighbourhood right now."; }
    this.drawSide();
  },
  outdoorClick(a, v) {
    const pl = this.plan;
    if (a === "sort") { this._outdoorSort = v; this.drawSide(); const b = this.dlg.querySelector(`[data-kr="outdoor:sort:${v}"]`); if (b) b.focus(); return true; }
    if (a === "close") { this.outdoorClose(); return true; }
    if (a === "foresla") { this.outdoorSuggest(); return true; }
    if (a === "neighbour") { this.outdoorNeighbour(); return true; }
    if (a === "grannbort") { this.outdoorNeighbourAway(); return true; }
    if (a === "away") {
      this.before();
      if (v === "plot") delete pl.plot; else { pl.mark = (pl.mark || []).filter((x) => x.id !== v); pl.deck = (pl.deck || []).filter((x) => x.id !== v); }
      this.outdoorNewItem(); this.notify("Removed. You can undo it."); return true;
    }
    if (this.bedClick(a, v)) return true;
    this.greeneryClick(a, v); return true;
  },
  outdoorOthers(t) {
    const [a, id] = (t.dataset.ute || "").split(":"); if (!a) return false;
    if (a[0] === "g") return this.greeneryOthers(a, id, t);
    if (a.startsWith("bed")) return this.bedOthers(a, id, t);
    const pl = this.plan, x = id === "plot" ? pl.plot : [...(pl.mark || []), ...(pl.deck || [])].find((q) => q.id === id); if (!x) return true;
    const error = (s) => { this.notify(s, true); this.drawSide(); return true; };
    if (a === "p") { const p = readLine(t.value, 3); if (!p) return error("Write at least three corners, one per line, as x; y in metres."); this.before(); x.p = p; if (x.stairs && x.stairs.edge >= p.length) x.stairs = null; }
    else if (a === "h") { const n = num(t.value); if (!(n >= 0 && n <= 3)) return error("The height must be between 0 and 3 metres."); this.before(); x.h = r2(n); }
    else if (a === "sort") { this.before(); x.sort = t.value; }
    else if (a === "railing") { this.before(); x.railing = t.value; }
    else if (a === "stairs") { this.before(); const k = t.value === "" ? null : Number(t.value); x.stairs = k == null ? null : { edge: k, pos: Math.max(0, r2(lengthM(x.p[k], x.p[(k + 1) % x.p.length]) / 2 - 0.6)), width: 1.2 }; }
    this.outdoorNewItem(); return true;
  },
  outdoorSuggest() {
    const pl = this.plan, q = pl.wallList.flatMap((w) => [w.a, w.b]), x = q.length ? q.map((c) => c[0]) : [0, 10], z = q.length ? q.map((c) => c[1]) : [0, 8];
    const h = (v) => Math.round(v * 2) / 2, x0 = h(Math.min(...x) - 8), z0 = h(Math.min(...z) - 8), x1 = h(Math.max(...x) + 8), z1 = h(Math.max(...z) + 8);
    const p = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
    this.before(); pl.plot = { p };
    if (!(pl.mark || []).length) pl.mark = [{ id: "m1", sort: "grass", p: p.map((c) => c.slice()), depth: 1.4 }];
    this.outdoorNewItem(); this.notify("The suggestion is in: plot boundary 8 m around the house, and lawn. Everything can be changed.");
  },
  outdoorPoint(p) {
    if (GREENERY_TOOLS.some((x) => x[0] === this.tools)) return this.greeneryPoint(p);
    const pl = this.plan, d = this.tools === "tdack" && !this.roomP ? this.outdoorEdge(p) : null;
    if (d) { this.before(); d.d.stairs = { edge: d.k, pos: Math.max(0, r2(d.s - 0.6)), width: 1.2 }; this.outdoorNewItem(); this.modeKey(`Stairs on edge ${d.k + 1}.`, true); return true; }
    const corner = [...((pl.plot && pl.plot.p) || []), ...(pl.mark || []).flatMap((m) => m.p), ...(pl.deck || []).flatMap((m) => m.p), ...(this.roomP || [])];
    const n = corner.find((h) => lengthM(h, p) < 0.3), q = n ? n.slice() : p;
    const R = this.roomP;
    if (R && R.length >= 3 && (lengthM(q, R[0]) < 0.01 || lengthM(q, R[R.length - 1]) < 0.01)) return this.outdoorClose(), true;
    if (R && R.some((h) => lengthM(h, q) < 0.01)) { this.modeKey("That corner already exists.", true); return true; }
    if (R && R.length >= 64) { this.modeKey("At most 64 corners.", true); return true; }
    (this.roomP ||= []).push(q); this.drawSide(); this.draw();
    this.modeKey(`Corner ${this.roomP.length}: ${number(q[0], 2)}; ${number(q[1], 2)}.${this.roomP.length >= 3 ? " Tap the first corner to close." : ""}`, true);
    return true;
  },
  outdoorEdge(p) {
    for (const d of this.plan.deck || []) for (let k = 0; k < d.p.length; k++) {
      const a = d.p[k], b = d.p[(k + 1) % d.p.length], L = lengthM(a, b); if (L < 1) continue;
      const s = ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / L;
      if (s > 0.3 && s < L - 0.3 && lengthM(p, [a[0] + (b[0] - a[0]) * s / L, a[1] + (b[1] - a[1]) * s / L]) < 0.25) return { d, k, s };
    }
    return null;
  },
  outdoorClose() {
    const pl = this.plan, p = this.roomP, v = this.tools;
    if (v === "tlinje") return this.greeneryClose();
    if (!p || p.length < 3) { this.modeKey("An area needs at least three corners.", true); return; }
    if (Math.abs(surface(p)) < 0.25) { this.modeKey("The area is too small. Put the corners further apart.", true); return; }
    if (v === "tbed") return this.bedAdd(p);
    const itemList = v === "tmark" ? (pl.mark || []) : v === "tdack" ? (pl.deck || []) : null, max = v === "tmark" ? OUTDOOR.mark : OUTDOOR.deck;
    if (itemList && itemList.length >= max) { this.modeKey(`At most ${max} ${v === "tmark" ? "markytor" : "deck"}.`, true); return; }
    this.before(); this.roomP = null;
    if (v === "tmark") pl.mark = [...itemList, { id: this.newItemId("m", itemList), sort: this.outdoorSort(), p, depth: 1.4 }];
    else if (v === "tdack") pl.deck = [...itemList, { id: this.newItemId("d", itemList), p, h: 0.3, railing: "auto", stairs: null }];
    else pl.plot = { p };
    this.outdoorNewItem(); this.modeKey(`${v === "tmark" ? sortName(this.outdoorSort()) : v === "tdack" ? "The deck" : "Plot boundary"}: ${number(Math.abs(surface(p)), 1)} m².`, true);
  },


  outdoorDraw(x) {
    const pl = this.plan, s = this.view.s;
    const track = (p) => { x.beginPath(); p.forEach((q, i) => { const [a, b] = this.toSk(q); i ? x.lineTo(a, b) : x.moveTo(a, b); }); x.closePath(); };
    const pattern = (sort, p) => {
      const q = p.map((c) => this.toSk(c)), a = q.map((c) => c[0]), b = q.map((c) => c[1]);
      x.save(); track(p); x.clip(); x.strokeStyle = x.fillStyle = RF.bg; x.globalAlpha = 0.6; x.lineWidth = 1.2;
      const x0 = Math.max(0, Math.min(...a)), x1 = Math.min(2000, Math.max(...a)), y0 = Math.max(0, Math.min(...b)), y1 = Math.min(2000, Math.max(...b));
      if (sort === "tiles" || sort === "trall") { for (let y = y0; y <= y1; y += 14) x.fillRect(x0, y, x1 - x0, 1); if (sort === "tiles") for (let k = x0; k <= x1; k += 14) x.fillRect(k, y0, 1, y1 - y0); }
      else if (sort !== "asphalt") for (let k = x0 + 6; k <= x1; k += 14) for (let y = y0 + 6; y <= y1; y += 14) {
        if (sort === "grass" || sort === "flowerbed") x.fillRect(k, y, 1.5, 5); else if (sort === "pool" || sort === "water") x.fillRect(k, y, 8, 1.5); else x.fillRect(k, y, 2, 2);
      }
      x.restore();
    };
    const label = (t, p) => {
      const q = p.map((c) => this.toSk(c)), cx = q.reduce((n, c) => n + c[0], 0) / q.length, cy = q.reduce((n, c) => n + c[1], 0) / q.length;
      x.lineWidth = 4; x.strokeStyle = RF.bg; x.strokeText(t, cx, cy); x.fillStyle = RF.text; x.fillText(t, cx, cy);
    };
    x.font = "600 13px system-ui, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle";
    for (const m of pl.mark || []) { x.globalAlpha = 0.55; track(m.p); x.fillStyle = sortColor(m.sort); x.fill(); x.globalAlpha = 1; pattern(m.sort, m.p); }
    for (const d of pl.deck || []) {
      x.globalAlpha = 0.75; track(d.p); x.fillStyle = MATERIAL.wood.c; x.fill(); x.globalAlpha = 1; pattern("trall", d.p); x.strokeStyle = RF.text; x.lineWidth = 1.5; track(d.p); x.stroke();
      const t = d.stairs; if (t && d.p[t.edge]) {
        const a = d.p[t.edge], b = d.p[(t.edge + 1) % d.p.length], L = lengthM(a, b) || 1, pt = (m) => this.toSk([a[0] + (b[0] - a[0]) * m / L, a[1] + (b[1] - a[1]) * m / L]);
        x.strokeStyle = RF.current; x.lineWidth = 7; x.beginPath(); x.moveTo(...pt(Math.min(t.pos, L))); x.lineTo(...pt(Math.min(t.pos + t.width, L))); x.stroke();
      }
    }
    for (const m of pl.mark || []) label(sortName(m.sort), m.p.slice(0, 2));
    for (const d of pl.deck || []) label(`Tire ${number(d.h == null ? 0.3 : d.h, 1)} m`, d.p);
    this.greeneryDraw(x, label);
    this.bedDraw(x, label);
    const t = pl.plot && pl.plot.p; if (!t) return;
    x.strokeStyle = RF.text; x.lineWidth = 2; x.setLineDash([10, 4, 2, 4]); track(t); x.stroke(); x.setLineDash([]);
    t.forEach((a, i) => { const b = t[(i + 1) % t.length]; if (lengthM(a, b) * s > 50) label(`${number(lengthM(a, b), 1)} m`, [a, b]); });
  },
};
