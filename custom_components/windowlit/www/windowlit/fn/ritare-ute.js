// Husritarens läge Tomten (HB-2, DESIGN-HUSBYGGE-P1 5.4): tomtgräns, markytor och däck, panel med listvy och ritning.
// Blandas in av ritare-kropp.js. Data: plan.tomt = { p }, plan.mark = [{ id, sort, p, djup }], plan.dack = [{ id, p, h, racke, trappa }].
import { esc, number } from "../oversikt.js";
import { DRAWING_COLOR as RF, ask } from "./stil.js";
import { OUTDOOR, surface } from "./planbygge.js";
import { MATERIAL } from "./planbygge-mark.js";
import { bedMethods, BED_TOOL } from "./ritare-rabatt.js";
import { greeneryMethods, GREENERY_TOOLS, num, r2, lengthM, readLine, text as cornerText, choice } from "./ritare-gront.js";

const SORT = [["grass", "Gräs"], ["gravel", "Grus"], ["tiles", "Plattor"], ["asphalt", "Asfalt"], ["flowerbed", "Rabatt"], ["sand", "Sand"], ["pool", "Pool"], ["water", "Vatten"]]
  .map(([s, n]) => [s, n, MATERIAL[s === "pool" ? "water" : s].c]);   // samma färger som i 3D
const sortName = (s) => (SORT.find((x) => x[0] === s) || SORT[0])[1];
const sortColor = (s) => (SORT.find((x) => x[0] === s) || SORT[0])[2];
const RAILING = [["auto", "Automatiskt"], ["none", "Inget"], ["alla", "Runt om"]];
const TOOLS = [["tgrans", "Tomtgräns"], ["tmark", "Markyta"], ["tdack", "Däck"], ...GREENERY_TOOLS, BED_TOOL];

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
  // flikarna Huset · Tak · Tomten
  outdoorTabs() { return [["", "Huset"], ["roof", "Tak"], ["plot", "Tomten"]].map(([x, t]) => { const p = x === (this.krMode || ""); return `<button type="button" role="tab" data-kr="modeKey:${x}" aria-selected="${p}" tabindex="${p ? 0 : -1}">${t}</button>`; }).join(""); },
  outdoorTabTangent(rad) {
    rad.addEventListener("keydown", (e) => {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      e.preventDefault(); const L = [null, "roof", "plot"]; this.krSwap(L[(L.indexOf(this.krMode || null) + (e.key === "ArrowRight" ? 1 : 2)) % 3]); rad.querySelector('[aria-selected="true"]').focus();
    });
  },
  outdoorSort() { return this._outdoorSort || "grass"; },
  outdoorTools() {   // knapparna i verktygsraden (läggs en gång)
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

  // ---------- panelen ----------
  outdoorPanel(el) {
    const pl = this.plan, v = this.tools, mark = pl.mark || [], deck = pl.deck || [], plot = pl.plot && pl.plot.p;
    const isOpen = !!el.querySelector("details[open]");
    const corner = (id, p) => `<label for="rtu-${id}">Hörn (x; y i meter, ett per rad)<textarea id="rtu-${id}" data-ute="p:${esc(id)}" rows="4">${esc(cornerText(p))}</textarea></label>`;
    const side = (p) => p.map((q, i) => number(lengthM(q, p[(i + 1) % p.length]), 1)).join(" + ");
    el.innerHTML = `<legend>Tomten</legend>
      ${this.outdoorDone() ? "" : `<p class="rthj">Rita tomtgränsen, eller börja med ett förslag.</p><button type="button" class="rtk" data-kr="outdoor:foresla">Föreslå tomt</button>`}
      ${v === "tgrans" ? `<p class="rthj">Tryck på hörnen ett i taget. Tryck på första hörnet (eller Enter igen på det sista) för att stänga.${plot ? ` Nuvarande gräns: ${number(Math.abs(surface(plot)), 0)} m², sidor ${side(plot)} m.` : ""}</p>` : ""}
      ${v === "tmark" ? `<div class="rtsorter" role="group" aria-label="Sorts markyta">${SORT.filter((s) => s[0] !== "water").map(([s, n, c]) => `<button type="button" class="rtk" data-kr="outdoor:sort:${s}" aria-pressed="${s === this.outdoorSort()}"><i style="background:${c}"></i>${n}</button>`).join("")}</div>
        <p class="rthj">Rita en yta i sorten ${esc(sortName(this.outdoorSort()).toLowerCase())}: tryck på hörnen och stäng på det första.</p>` : ""}
      ${v === "tdack" ? `<p class="rthj">Rita däckets hörn och stäng på det första. Tryck sedan på en kant för att sätta en trappa där.</p>` : ""}
      ${this.greeneryPanel(v)}
      ${this.bedPanel(v)}
      ${this._neighbourLast ? "" : (setTimeout(() => this.outdoorNeighbourRead(), 0), "")}
      <div role="group" aria-label="Grannskapet"><button type="button" class="rtk" data-kr="outdoor:neighbour">${this._neighbourAbout ? "Hämta grannskapet igen" : "Hämta grannskapet"}</button>${this._neighbourAbout ? `<button type="button" class="rtk" data-kr="outdoor:grannbort">Ta bort grannskapet</button><p class="rthj">Grannskap © OpenStreetMap contributors (ODbL), hämtat ${esc(this._neighbourAbout)}.</p>` : ""}${this._neighbourText ? `<p class="rthj" role="status">${esc(this._neighbourText)}</p>` : ""}</div>
      ${this.roomP ? `<button type="button" class="rtk" data-kr="outdoor:close">${v === "tlinje" ? "Avsluta linjen" : "Stäng ytan"}</button>` : ""}
      <details class="rtlv"${isOpen ? " open" : ""}><summary>Lista över tomten (${mark.length} ytor, ${deck.length} däck, ${this.greeneryCount()}, ${this.bedCount()})</summary>
      ${this.greeneryList(v)}
      ${this.bedList(v)}
      ${plot ? `<div role="group" aria-label="Tomtgränsen"><p class="rthj">Tomtgräns ${number(Math.abs(surface(plot)), 0)} m²</p>${corner("plot", plot)}<button type="button" class="rtk" data-kr="outdoor:away:plot">Ta bort tomtgränsen</button></div>` : ""}
      ${mark.map((m, i) => `<div role="group" aria-label="Markyta ${i + 1}"><label for="rtus-${esc(m.id)}">Markyta ${i + 1}, ${number(Math.abs(surface(m.p)), 0)} m²<select id="rtus-${esc(m.id)}" data-ute="sort:${esc(m.id)}">${choice(SORT, m.sort)}</select></label>
        ${corner(m.id, m.p)}<button type="button" class="rtk" data-kr="outdoor:away:${esc(m.id)}">Ta bort markyta ${i + 1}</button></div>`).join("")}
      ${deck.map((d, i) => `<div role="group" aria-label="Däck ${i + 1}"><div class="rtpar"><label for="rtuh-${esc(d.id)}">Däck ${i + 1}: höjd (m)<input id="rtuh-${esc(d.id)}" data-ute="h:${esc(d.id)}" inputmode="decimal" value="${esc(number(d.h == null ? 0.3 : d.h, 2))}" autocomplete="off"></label>
        <label for="rtur-${esc(d.id)}">Räcke<select id="rtur-${esc(d.id)}" data-ute="railing:${esc(d.id)}">${choice(RAILING, d.railing || "auto")}</select></label></div>
        <label for="rtut-${esc(d.id)}">Trappa<select id="rtut-${esc(d.id)}" data-ute="stairs:${esc(d.id)}"><option value="">Ingen</option>${d.p.map((q, k) => `<option value="${k}"${d.stairs && d.stairs.edge === k ? " selected" : ""}>Kant ${k + 1} (${number(lengthM(q, d.p[(k + 1) % d.p.length]), 1)} m)</option>`).join("")}</select></label>
        ${corner(d.id, d.p)}<button type="button" class="rtk" data-kr="outdoor:away:${esc(d.id)}">Ta bort däck ${i + 1}</button></div>`).join("")}
      </details>`;
  },

  // ---------- klick, fält och punkter ----------
  outdoorNewItem() { this.after(""); this.drawSide(); this.draw(); },
  async outdoorNeighbourRead() {   // P5a: finns ett sparat grannskap? (visar attributionen och "Ta bort")
    this._neighbourLast = true;
    try { const g = await this.k._readOut("sg_grannskap"); this._neighbourAbout = g && g.fetched ? String(g.fetched) : ""; } catch (e) { this._neighbourAbout = ""; }
    this.drawSide();
  },
  async outdoorNeighbourAway() {
    const ja = await ask(this.k, { title: "Ta bort grannskapet?", text: "Grannhus, vägar och skog från OpenStreetMap tas bort ur modellen. Du kan hämta dem igen senare.", ja: "Ta bort", no: "Avbryt" });
    if (!ja) return;
    try { await this.k._writeTo("sg_grannskap", null); this._neighbourAbout = ""; this._neighbourText = "Grannskapet är borttaget. Ladda om sidan för att se det."; }
    catch (e) { this._neighbourText = "Kunde inte ta bort grannskapet just nu."; }
    this.drawSide();
  },
  async outdoorNeighbour() {   // P5a: integrationen hämtar hus, vägar och skog ur OpenStreetMap (bara hemmets ungefärliga läge ±100 m skickas)
    const h = this.k._hassLive || this.k._hass;
    if (!h || !h.callWS) return this.notify("Grannskapet kan bara hämtas i Home Assistant.", true);
    const ja = await ask(this.k, { title: "Hämta grannskapet?", text: "Hemmets ungefärliga läge (±100 m) skickas till OpenStreetMap för att hämta hus och vägar runt omkring. Inget namn eller adress skickas. Data © OpenStreetMap contributors (ODbL).", ja: "Hämta", no: "Avbryt" });
    if (!ja) return;
    this._neighbourText = "Hämtar …"; this.drawSide();
    try { const r = await h.callWS({ type: "windowlit/osm_hamta" }); this._neighbourAbout = String(r.fetched); this._neighbourText = `Hämtat ${r.hus} hus och ${r.vagar} vägar ${r.fetched}. © OpenStreetMap contributors. Ladda om sidan för att se dem.`; }
    catch (e) { this._neighbourText = e && e.code === "for_tidigt" ? "Vänta några minuter innan nästa hämtning." : "Kunde inte hämta grannskapet just nu."; }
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
      this.outdoorNewItem(); this.notify("Borttagen. Det går att ångra."); return true;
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
    if (a === "p") { const p = readLine(t.value, 3); if (!p) return error("Skriv minst tre hörn, ett per rad, som x; y i meter."); this.before(); x.p = p; if (x.stairs && x.stairs.edge >= p.length) x.stairs = null; }
    else if (a === "h") { const n = num(t.value); if (!(n >= 0 && n <= 3)) return error("Höjden ska vara mellan 0 och 3 meter."); this.before(); x.h = r2(n); }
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
    this.outdoorNewItem(); this.notify("Förslaget är inlagt: tomtgräns 8 m runt huset och gräs. Allt går att ändra.");
  },
  outdoorPoint(p) {
    if (GREENERY_TOOLS.some((x) => x[0] === this.tools)) return this.greeneryPoint(p);
    const pl = this.plan, d = this.tools === "tdack" && !this.roomP ? this.outdoorEdge(p) : null;
    if (d) { this.before(); d.d.stairs = { edge: d.k, pos: Math.max(0, r2(d.s - 0.6)), width: 1.2 }; this.outdoorNewItem(); this.modeKey(`Trappa på kant ${d.k + 1}.`, true); return true; }
    const corner = [...((pl.plot && pl.plot.p) || []), ...(pl.mark || []).flatMap((m) => m.p), ...(pl.deck || []).flatMap((m) => m.p), ...(this.roomP || [])];
    const n = corner.find((h) => lengthM(h, p) < 0.3), q = n ? n.slice() : p;
    const R = this.roomP;
    if (R && R.length >= 3 && (lengthM(q, R[0]) < 0.01 || lengthM(q, R[R.length - 1]) < 0.01)) return this.outdoorClose(), true;
    if (R && R.some((h) => lengthM(h, q) < 0.01)) { this.modeKey("Det hörnet finns redan.", true); return true; }
    if (R && R.length >= 64) { this.modeKey("Högst 64 hörn.", true); return true; }
    (this.roomP ||= []).push(q); this.drawSide(); this.draw();
    this.modeKey(`Hörn ${this.roomP.length}: ${number(q[0], 2)}; ${number(q[1], 2)}.${this.roomP.length >= 3 ? " Tryck på första hörnet för att stänga." : ""}`, true);
    return true;
  },
  outdoorEdge(p) {   // däckets kant under punkten (inte vid ett hörn): { d, k, s = meter längs kanten }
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
    if (!p || p.length < 3) { this.modeKey("En yta behöver minst tre hörn.", true); return; }
    if (Math.abs(surface(p)) < 0.25) { this.modeKey("Ytan blir för liten. Sätt hörnen längre isär.", true); return; }
    if (v === "tbed") return this.bedAdd(p);
    const itemList = v === "tmark" ? (pl.mark || []) : v === "tdack" ? (pl.deck || []) : null, max = v === "tmark" ? OUTDOOR.mark : OUTDOOR.deck;
    if (itemList && itemList.length >= max) { this.modeKey(`Högst ${max} ${v === "tmark" ? "markytor" : "däck"}.`, true); return; }
    this.before(); this.roomP = null;
    if (v === "tmark") pl.mark = [...itemList, { id: this.newItemId("m", itemList), sort: this.outdoorSort(), p, depth: 1.4 }];
    else if (v === "tdack") pl.deck = [...itemList, { id: this.newItemId("d", itemList), p, h: 0.3, railing: "auto", stairs: null }];
    else pl.plot = { p };
    this.outdoorNewItem(); this.modeKey(`${v === "tmark" ? sortName(this.outdoorSort()) : v === "tdack" ? "Däcket" : "Tomtgränsen"}: ${number(Math.abs(surface(p)), 1)} m².`, true);
  },

  // ---------- ritytan ----------
  outdoorDraw(x) {
    const pl = this.plan, s = this.view.s;
    const track = (p) => { x.beginPath(); p.forEach((q, i) => { const [a, b] = this.toSk(q); i ? x.lineTo(a, b) : x.moveTo(a, b); }); x.closePath(); };
    const pattern = (sort, p) => {   // färg aldrig ensam bärare: varje sort har ett mönster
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
    for (const m of pl.mark || []) label(sortName(m.sort), m.p.slice(0, 2));   // vid ytans första kant, så att huset inte döljer den
    for (const d of pl.deck || []) label(`Däck ${number(d.h == null ? 0.3 : d.h, 1)} m`, d.p);
    this.greeneryDraw(x, label);
    this.bedDraw(x, label);
    const t = pl.plot && pl.plot.p; if (!t) return;
    x.strokeStyle = RF.text; x.lineWidth = 2; x.setLineDash([10, 4, 2, 4]); track(t); x.stroke(); x.setLineDash([]);
    t.forEach((a, i) => { const b = t[(i + 1) % t.length]; if (lengthM(a, b) * s > 50) label(`${number(lengthM(a, b), 1)} m`, [a, b]); });
  },
};
