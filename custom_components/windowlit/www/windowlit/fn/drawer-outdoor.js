

import { esc, number } from "../overview.js";
import { command } from "./commands.js";
import { DRAWING_COLOR as RF, DRAWING_LEAST as LEAST, ask } from "./style.js";
import { OUTDOOR, surface, planMode, houseId } from "./planbuild.js";
import { homePoint } from "./house-place.js";
import { t as say, say as tell } from "./lang.js";
import { chooseArea, linkedPlan, outdoorAreas } from "./room-areas.js";
import { MATERIAL, SURFACE_H, isWet, surfaceHeight } from "./planbuild-ground.js";
import { bedMethods, BED_TOOL } from "./drawer-borders.js";
import { greeneryMethods, GREENERY_TOOLS, num, r2, lengthM, readLine, text as cornerText, choice } from "./drawer-green.js";

const SORT = [["grass", "Lawn"], ["gravel", "Gravel"], ["tiles", "Paving"], ["asphalt", "Asphalt"], ["flowerbed", "Flowerbed"], ["sand", "Sand"], ["pool", "Pool"], ["water", "Water"]]
  .map(([s, n]) => [s, n, MATERIAL[s === "pool" ? "water" : s].c]);
const sortName = (s) => (SORT.find((x) => x[0] === s) || SORT[0])[1];
const sortColor = (s) => (SORT.find((x) => x[0] === s) || SORT[0])[2];
const RAILING = [["auto", "Automatic"], ["none", "None"], ["alla", "All round"]];
const roadKey = (v) => `${v.nameLabel}|${v.at}`;
const TOOLS = [["tgrans", "Plot boundary"], ["tmark", "Ground surface"], ["tdack", "Deck"], ...GREENERY_TOOLS, BED_TOOL];

export const OUTDOOR_CSS = `
  .rtrita:not([data-lage="plot"]) .rttomt,.rtrita[data-lage="plot"] .rthus,.rtrita [data-vk^="t"],.rtrita[data-lage="plot"] [data-vk]:not([data-vk^="t"]){display:none}
  .rtrita[data-lage="plot"] [data-vk^="t"]{display:inline-flex}
  .rtsida[data-lage="plot"]>:not(.rtute):not(.rtgrupp):not(.rtvanl):not(.rtverk),.rtsida[data-lage="plot"]>.rtgrupp>:not(.rtbf):not(.rthjf){display:none!important}
  .rtsida[data-lage="plot"] .rtbf>:not(summary):not(.rtul){display:none!important}
  @media (max-width:860px) and (orientation:portrait),(max-width:600px){.rtrita[data-lage="plot"] .rtverk{grid-template-columns:repeat(auto-fit,minmax(min(100%,5.1rem),1fr))}}
  .rtute{display:grid;gap:10px}.rtute .rtgrupp>.rtlv>:not(summary){margin:0 12px 12px}.rtute .rtgrupp .rtlv>div{display:grid;gap:8px}
  .rtpost{display:grid;gap:8px;padding-top:12px;border-top:1px solid var(--sg-linje)}
  .rthorn>summary{min-height:44px;display:flex;align-items:center;gap:8px;cursor:pointer;color:var(--sg-text-2)}.rthorn>summary:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:-3px}
  .rtsorter{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,5.25rem),1fr));gap:6px}
  .rtsorter button{display:grid;justify-items:center;gap:2px;padding:6px 4px;min-height:44px}
  .rtsorter i{width:28px;height:14px;border-radius:var(--sg-r);border:1px solid var(--sg-kant)}
  .rtsida textarea{font-family:ui-monospace,monospace}
`;

export const outdoorMethods = {
  ...greeneryMethods,
  ...bedMethods,

  outdoorSort() { return this._outdoorSort || "grass"; },
  outdoorTools() {
    const rad = this.dlg.querySelector(".rtverk"); if (!rad || rad.querySelector('[data-vk="tgrans"]')) return;
    rad.insertAdjacentHTML("afterbegin", TOOLS.map(([v, t]) => `<button type="button" class="rtk" data-vk="${v}" aria-pressed="false">${t}</button>`).join(""));
    this.updTools();
  },
  outdoorSwap(plot) {
    if (plot) { this._vkBefore = this.tools.startsWith("t") ? this._vkBefore : this.tools; this.tools = "tgrans"; }
    else if (this.tools.startsWith("t")) this.tools = this._vkBefore || "wall";
    const bf = this.dlg.querySelector(".rtbf"); if (bf && plot && !this.outdoorDone()) bf.open = true;
    this.updTools(); this.drawUl();
  },
  outdoorDone() { const p = this.plan; return !!(p.plot || ["mark", "deck", "lines", "tree", "height", "beds"].some((n) => (p[n] || []).length)); },


  outdoorPanel(el) {
    const pl = this.plan, v = this.tools, mark = pl.mark || [], deck = pl.deck || [], plot = pl.plot && pl.plot.p;
    const corner = (id, p) => `<details class="rthorn"${this.fold(`p-${id}`)}><summary>Corners</summary><label for="rtu-${id}">Corners (x; y in metres, one per line)<textarea id="rtu-${id}" data-ute="p:${esc(id)}" rows="4">${esc(cornerText(p))}</textarea></label></details>`;
    const side = (p) => p.map((q, i) => number(lengthM(q, p[(i + 1) % p.length]), 1)).join(" + ");
    el.innerHTML = `<fieldset><legend>The plot</legend>
      ${this.outdoorDone() ? "" : `<p class="rthj">Draw the plot boundary, or start with a suggestion.</p><button type="button" class="rtk" data-kr="outdoor:foresla">Suggest a plot</button>`}
      ${v === "tgrans" ? `<p class="rthj">${tell("Tap the corners one at a time. Tap the first corner (or Enter again on the last) to close.")}${plot ? " " + tell("The plot now: {a} m², sides {b} m.", { a: number(Math.abs(surface(plot)), 0), b: side(plot) }) : ""}</p>` : ""}
      ${v === "tmark" ? `<div class="rtsorter" role="group" aria-label="Kind of ground surface">${SORT.filter((s) => s[0] !== "water").map(([s, n, c]) => `<button type="button" class="rtk" data-kr="outdoor:sort:${s}" aria-pressed="${s === this.outdoorSort()}"><i style="background:${c}"></i>${n}</button>`).join("")}</div>
        <p class="rthj">${esc(tell("Draw an area of {a}: tap the corners and close on the first one.", { a: tell(sortName(this.outdoorSort())).toLowerCase() }))}</p>` : ""}
      ${v === "tdack" ? `<p class="rthj">Draw the deck's corners and close on the first one. Then tap an edge to put stairs there.</p>` : ""}
      ${this.greeneryPanel(v)}
      ${this.bedPanel(v)}
      ${this.roomP ? `<button type="button" class="rtk" data-kr="outdoor:close">${v === "tlinje" || this.heightShape() === "line" ? "Finish the line" : "Close the area"}</button>` : ""}
      ${this.outdoorAreaPanel()}</fieldset>
      ${this._neighbourLast ? "" : (setTimeout(() => this.outdoorNeighbourRead(), 0), "")}
      <div class="rtgrupp"><details class="rtlv"${this.fold("allt")}><summary>Everything on the plot<small>${["mark", "deck", "lines", "tree", "height", "beds"].reduce((n, x) => n + (pl[x] || []).length, plot ? 1 : 0)}</small></summary><div>
      ${this.greeneryList(v)}
      ${this.bedList(v)}
      ${plot ? `<div class="rtpost" role="group" aria-label="Plot boundary"><p class="rthj">${esc(tell("Plot boundary {a} m²", { a: number(Math.abs(surface(plot)), 0) }))}</p>${corner("plot", plot)}<button type="button" class="rtk" data-kr="outdoor:away:plot">Remove the plot boundary</button></div>` : ""}
      ${mark.map((m, i) => `<div class="rtpost" role="group" aria-label="${esc(tell("Ground surface {n}", { n: i + 1 }))}"><label for="rtus-${esc(m.id)}">${esc(tell("Ground surface {n}, {a} m²", { n: i + 1, a: number(Math.abs(surface(m.p)), 0) }))}<select id="rtus-${esc(m.id)}" data-ute="sort:${esc(m.id)}">${choice(SORT, m.sort)}</select></label>
        ${isWet(m.sort) ? "" : `<div class="rtpar"><label for="rtuc-${esc(m.id)}">Colour<input id="rtuc-${esc(m.id)}" data-ute="colour:${esc(m.id)}" type="color" style="min-height:44px" value="${esc(m.colour || MATERIAL[m.sort].c)}"></label>
        <label for="rtuv-${esc(m.id)}">Height above the ground (m)<input id="rtuv-${esc(m.id)}" data-ute="over:${esc(m.id)}" inputmode="decimal" value="${esc(number(m.h == null ? surfaceHeight(m.sort) : m.h, 2))}" autocomplete="off"></label></div>
        <label for="rtun-${esc(m.id)}">Snow<select id="rtun-${esc(m.id)}" data-ute="snow:${esc(m.id)}">${choice([["", "Automatic: the driveway and the paths are cleared"], ["cleared", "Cleared"], ["stays", "The snow stays"]], m.snow || "")}</select></label>`}
        ${corner(m.id, m.p)}<button type="button" class="rtk" data-kr="outdoor:away:${esc(m.id)}">${esc(tell("Remove ground surface {n}", { n: i + 1 }))}</button></div>`).join("")}
      ${deck.map((d, i) => `<div class="rtpost" role="group" aria-label="${esc(tell("Deck {n}", { n: i + 1 }))}"><div class="rtpar"><label for="rtuh-${esc(d.id)}">${esc(tell("Deck {n}: height (m)", { n: i + 1 }))}<input id="rtuh-${esc(d.id)}" data-ute="h:${esc(d.id)}" inputmode="decimal" value="${esc(number(d.h == null ? 0.3 : d.h, 2))}" autocomplete="off"></label>
        <label for="rtur-${esc(d.id)}">Railing<select id="rtur-${esc(d.id)}" data-ute="railing:${esc(d.id)}">${choice(RAILING, d.railing || "auto")}</select></label></div>
        <label for="rtut-${esc(d.id)}">Stairs<select id="rtut-${esc(d.id)}" data-ute="stairs:${esc(d.id)}"><option value="">None</option>${d.p.map((q, k) => `<option value="${k}"${d.stairs && d.stairs.edge === k ? " selected" : ""}>${esc(tell("Edge {n} ({a} m)", { n: k + 1, a: number(this.deckLength(d, k), 1) }))}</option>`).join("")}</select></label>
        <label for="rtuc-${esc(d.id)}">Colour<input type="color" style="min-height:44px" id="rtuc-${esc(d.id)}" data-ute="colour:${esc(d.id)}" value="${esc(d.colour || MATERIAL.wood.c)}"></label>
        ${this.deckSideHtml(d)}${corner(d.id, d.p)}<button type="button" class="rtk" data-kr="outdoor:away:${esc(d.id)}">${esc(tell("Remove deck {n}", { n: i + 1 }))}</button></div>`).join("")}</div></details>
      <details class="rtlv"${this.fold("grannskap")}><summary>The neighbourhood</summary><div>${this.neighbourHtml()}
      ${this.outdoorRoadPanel()}</div></details></div>`;
  },
  // A house has it under The plot. A flat has no plot, and has it among the rest of the drawing.
  neighbourHtml() {
    return `${this._neighbourHouse ? `<p class="rthj">${esc(tell("Neighbours and roads are only shown around the main house. They are fetched for the place set in Home Assistant, and this house has no place of its own."))}</p>` : `<div role="group" aria-label="The neighbourhood"><button type="button" class="rtk" data-kr="outdoor:neighbour">${this._neighbourAbout ? "Fetch the neighbourhood again" : "Fetch the neighbourhood"}</button>${this._neighbourAbout ? `<button type="button" class="rtk" data-kr="outdoor:grannbort">Remove the neighbourhood</button><p class="rthj">${esc(tell("The neighbourhood © OpenStreetMap contributors (ODbL), fetched {a}.", { a: this._neighbourAbout }))}</p>` : ""}${this._neighbourText ? `<p class="rthj" role="status">${esc(this._neighbourText)}</p>` : ""}</div>`}`;
  },
  flatNeighbourhood(el) {
    if (!el) return;
    if (!this._neighbourLast) setTimeout(() => this.outdoorNeighbourRead(), 0);
    el.innerHTML = this.neighbourHtml();
  },


  outdoorNewItem() { this.after(""); this.drawSide(); this.draw(); },
  async outdoorNeighbourRead() {
    this._neighbourLast = true;
    this._neighbourData = null;
    try {
      // It lies around the place set in Home Assistant, the main house's: around another house it would be somebody else's street.
      this._neighbourHouse = this.k._source ? houseId(await this.k._source()) : "";
      const all = await this.k._readOut("sg_grannskap"), g = all && (all.house ?? "#") === "#" + this._neighbourHouse ? all : null; this._neighbourAbout = g && g.fetched ? String(g.fetched) : "";
      if (g && g.roads && g.roads.length) { this._roadLib ||= { ...(await import("./road-place.js")), ...(await import("./planbuild-neighbors.js")) }; this._neighbourData = g; }
    } catch (e) { this._neighbourAbout = ""; }
    this.drawSide(); this.draw();
  },

  // The streets round the plot, in the drawing's metres and where they end up in 3D. Null until the neighbourhood is fetched.
  outdoorRoads() {
    const g = this._neighbourData, c = ((this.k._hassLive || this.k._hass) || {}).config || {}, pl = this.plan, p = pl.plot && pl.plot.p;
    if (!g || c.latitude == null) return null;
    const { dx, dz } = planMode(pl), v = (pl.north || 0) * Math.PI / 180, north = [Math.sin(v), -Math.cos(v)], places = this._roadLib.placesOf(pl.plot && pl.plot.roads), at = homePoint(pl), key = JSON.stringify([g.fetched, c.latitude, c.longitude, dx, dz, north, p, places, at]);
    if (this._roadsKey === key && this._roadsFrom === g) return this._roads;
    const ring = p && p.length > 2 ? p.map((q) => [q[0] + dx, q[1] + dz]) : null;
    const r = this._roadLib.placeRoads(this._roadLib.roadsOf(g, { lat: Number(c.latitude), lon: Number(c.longitude), north, at }), ring, places, north), back = (l) => l.map((q) => [q[0] - dx, q[1] - dz]);
    this._roadsKey = key; this._roadsFrom = g;
    return (this._roads = { places, roads: r.roads.map((x) => ({ ...x, p: back(x.p) })), near: r.near.map((x) => ({ ...x, map: back(x.map), lines: x.lines.map(back) })) });
  },
  outdoorRoad() { const r = this.outdoorRoads(), l = r ? r.near : []; return l.find((x) => roadKey(x) === this._roadPick) || l[0] || null; },
  outdoorRoadName(x) {
    const h = this.k._hassLive || this.k._hass, of = (v) => v.nameLabel || (v.type === "footway" ? say(h, "Footpath") : v.type === "cycleway" ? say(h, "Cycle path") : v.type === "service" ? say(h, "Service road") : say(h, "Road without a name"));
    const same = this.outdoorRoads().near.filter((v) => of(v) === of(x)); return same.length > 1 ? `${of(x)} ${same.indexOf(x) + 1}` : of(x);
  },
  outdoorAreaPanel() {   // the area in Home Assistant that is the plot: its lights are outdoors, not lights without a room
    const o = this.regions(), plot = this.plan.plot, h = this.k._hassLive || this.k._hass; if (!plot || !plot.p || !o.length) return "";
    const found = outdoorAreas(this.plan, h && h.areas), byName = !plot.area_id && found.length, names = found.map((id) => (o.find((x) => x.id === id) || { nameLabel: id }).nameLabel).join(", ");
    return `${this.zoneAreaSelect("rtu-area", plot.area_id || found[0] || "", say(h, byName ? "Area for the plot (linked by its name)" : "Area for the plot"), 'data-ute="area:plot" aria-describedby="rtu-arean"')}
      <p class="rthj" id="rtu-arean">${esc(found.length ? say(h, "The lights in {a} are shown as outdoor lighting.", { a: names }) : say(h, "Choose the area that your outdoor lights belong to."))}</p>`;
  },
  outdoorRoadPanel() {
    const r = this.outdoorRoads(), h = this.k._hassLive || this.k._hass; if (!r) return "";
    const box = (html) => `<div role="group" aria-labelledby="rtu-roadh"><p id="rtu-roadh"><b>${esc(say(h, "Roads by the plot"))}</b></p>${html}</div>`, hint = (s, id = "") => `<p class="rthj"${id}>${esc(s)}</p>`;
    if (!(this.plan.plot && this.plan.plot.p)) return box(hint(say(h, "Draw the plot boundary first. Then you can set how far from it each road runs.")));
    const x = this.outdoorRoad(); if (!x) return box(hint(say(h, "No road on the map runs within {a} m of the plot boundary.", { a: this._roadLib.PLACE.reach })));
    const a = number(Math.abs(x.mapGap), 2), over = x.mapGap < 0;
    const now = x.d == null ? (over ? say(h, "The map has this road {a} m in on the plot, so it is moved out to the boundary.", { a }) : say(h, "This is where the map has the road.")) : over ? say(h, "Set by you. The map has this road {a} m in on the plot.", { a }) : say(h, "Set by you. The map says {a} m.", { a });
    return box(`<label for="rtu-road">${esc(say(h, "Road"))}<select id="rtu-road" data-ute="road:pick">${r.near.map((v) => `<option value="${esc(roadKey(v))}"${v === x ? " selected" : ""}>${esc(v.d == null ? this.outdoorRoadName(v) : say(h, "{a} (set by you)", { a: this.outdoorRoadName(v) }))}</option>`).join("")}</select></label>
      <label for="rtu-roadd">${esc(say(h, "From the plot boundary to the road's edge (m)"))}<input id="rtu-roadd" data-ute="road:dist" inputmode="decimal" value="${esc(number(x.d == null ? Math.max(0, x.gap) : x.d, 2))}" autocomplete="off" aria-describedby="rtu-roadn rtu-roadm"></label>
      ${hint(now, ' id="rtu-roadn"')}${hint(say(h, "Measure where the road is nearest. The road moves along the plot and stays as on the map further away."), ' id="rtu-roadm"')}
      ${x.d == null ? "" : `<button type="button" class="rtk" data-kr="outdoor:roadmap">${esc(say(h, "Back to the map's position"))}</button>`}`);
  },
  outdoorRoadSet(d) {   // null = the map's position
    const x = this.outdoorRoad(), pl = this.plan, h = this.k._hassLive || this.k._hass; if (!x) return;
    const rest = this.outdoorRoads().places.filter((_, i) => i !== x.saved).slice(d == null ? 0 : 1 - this._roadLib.PLACE.count), a = this.outdoorRoadName(x);
    this._roadPick = roadKey(x); this.before();
    const { roads, ...plot } = pl.plot, list = d == null ? rest : [...rest, { name: x.nameLabel, at: x.at, d }];
    pl.plot = list.length ? { ...plot, roads: list } : plot;
    this.outdoorNewItem();
    this.notify(d == null ? say(h, "{a} is back where the map has it. You can undo it.", { a }) : say(h, "{a} now runs {b} m from the plot boundary. You can undo it.", { a, b: number(d, 2) }));
  },
  outdoorRoadShow() {   // the plot and the picked road in view
    const x = this.outdoorRoad(), p = this.plan.plot && this.plan.plot.p; if (!x || !p || !this.view) return;
    const m = this.outdoorRoadMeasure(x), q = [...p, m.from, m.to], xs = q.map((c) => c[0]), zs = q.map((c) => c[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), s = this.size(), edge = 2 * x.width + 2;
    this.view = { s: Math.max(LEAST, Math.min(400, s.w / (x1 - x0 + edge), s.h / (z1 - z0 + edge))), cx: (x0 + x1) / 2, cz: (z0 + z1) / 2 };
  },
  outdoorRoadMeasure(x) { return x.lines.map((l) => this._roadLib.measureLine(l, x.width, this.plan.plot.p)).sort((a, b) => a.d - b.d)[0]; },
  outdoorRoadDraw(x, label) {
    const r = this.outdoorRoads(); if (!r) return;
    const s = this.view.s, path = (p) => { x.beginPath(); p.forEach((q, i) => { const [a, b] = this.toSk(q); i ? x.lineTo(a, b) : x.moveTo(a, b); }); }, now = this.outdoorRoad();
    x.save(); x.lineCap = "butt"; x.lineJoin = "round";
    if (now) for (const l of now.lines) { path(l); x.strokeStyle = RF.current; x.lineWidth = now.width * s + 4; x.stroke(); }
    for (const v of r.roads) { path(v.p); x.strokeStyle = MATERIAL.asphalt.c; x.lineWidth = v.width * s; x.stroke(); }
    if (now && now.moved) { path(now.map); x.strokeStyle = RF.text; x.lineWidth = 1.5; x.setLineDash([6, 6]); x.stroke(); x.setLineDash([]); }
    x.restore();
    for (const v of r.near) {
      const m = this.outdoorRoadMeasure(v), q = v.lines.flatMap((l) => l.slice(1).map((b, i) => { const a = l[i], d = [b[0] - a[0], b[1] - a[1]], k = Math.max(0, Math.min(1, ((m.to[0] - a[0]) * d[0] + (m.to[1] - a[1]) * d[1]) / (d[0] * d[0] + d[1] * d[1] || 1))); return [a[0] + d[0] * k, a[1] + d[1] * k]; })).sort((a, b) => lengthM(a, m.to) - lengthM(b, m.to))[0];
      if (v === now) { const [a, b] = [m.from, m.to].map((c) => this.toSk(c)); x.strokeStyle = RF.current; x.lineWidth = 3; x.beginPath(); x.moveTo(...a); x.lineTo(...b); x.stroke(); }
      if (v === now || v.width * s > 24) label(v === now ? `${this.outdoorRoadName(v)} · ${number(v.d == null ? Math.max(0, v.gap) : v.d, 2)} m` : this.outdoorRoadName(v), [q]);
    }
  },
  async outdoorNeighbourAway() {
    const ja = await ask(this.k, { title: "Remove the neighbourhood?", text: "Neighbouring houses, roads and forest from OpenStreetMap are removed from the model. You can fetch them again later.", ja: "Remove", no: "Cancel" });
    if (!ja) return;
    try { await this.k._writeTo("sg_grannskap", null); this._neighbourAbout = ""; this._neighbourData = null; this.draw(); this._neighbourText = "The neighbourhood was removed. Reload the page to see it."; }
    catch (e) { this._neighbourText = "Could not remove the neighbourhood right now."; }
    this.drawSide();
  },
  async outdoorNeighbour() {
    if (this._neighbourHouse) return;
    const h = this.k._hassLive || this.k._hass;
    if (!h || !h.callWS) return this.notify("The neighbourhood can only be fetched in Home Assistant.", true);
    const ja = await ask(this.k, { title: "Fetch the neighbourhood?", text: "Your home’s approximate location (±100 m) is sent to OpenStreetMap to fetch nearby houses and roads. No name or address is sent. Data © OpenStreetMap contributors (ODbL).", ja: "Fetch", no: "Cancel" });
    if (!ja) return;
    this._neighbourText = "Fetching …"; this.drawSide();
    try { const r = await command(h, "fetch_neighbourhood"); this._neighbourAbout = String(r.fetched); this._neighbourText = tell("Fetched {c}: houses {a}, roads {b}. © OpenStreetMap contributors. Reload the page to see them.", { a: r.buildings ?? r.hus, b: r.roads ?? r.vagar, c: r.fetched }); await this.outdoorNeighbourRead(); }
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
    if (a === "roadmap") { this.outdoorRoadSet(null); const i = this.dlg.querySelector("#rtu-roadd"); if (i) i.focus(); return true; }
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
    if (a === "road") return this.outdoorRoadOther(id, t);
    const pl = this.plan, x = id === "plot" ? pl.plot : [...(pl.mark || []), ...(pl.deck || [])].find((q) => q.id === id); if (!x) return true;
    const error = (s) => { this.notify(s, true); this.drawSide(); return true; };
    if (a === "side") return this.deckSideWrite(x, t);
    if (a === "p") { const p = readLine(t.value, 3); if (!p) return error("Enter at least three corners, one per line, as x; y in metres."); this.before(); x.p = p; if (x.stairs && x.stairs.edge >= p.length) x.stairs = null; }
    else if (a === "h") { const n = num(t.value); if (!(n >= 0 && n <= 3)) return error("The height must be between 0 and 3 metres."); this.before(); x.h = r2(n); }
    else if (a === "area") {
      const h = this.k._hassLive || this.k._hass, other = t.value && linkedPlan(pl, h && h.areas).room.find((r) => r.area_id === t.value);
      if (other) return error(tell("The area is already linked to {a}. Choose one area per room.", { a: other.nameLabel || tell("another room") }));
      this.before(); chooseArea(x, t.value);
    }
    else if (a === "sort") { this.before(); x.sort = t.value; delete x.colour; delete x.h; if (isWet(x.sort)) delete x.snow; }   // the colour and the height were those of the other kind
    else if (a === "snow") { this.before(); if (t.value) x.snow = t.value; else delete x.snow; }
    else if (a === "railing") { this.before(); x.railing = t.value; }
    else if (a === "colour") { this.before(); if (x.sort && t.value === MATERIAL[x.sort].c) delete x.colour; else x.colour = t.value; }
    else if (a === "over") { const n = num(t.value), [low, high] = SURFACE_H; if (!(n >= low && n <= high)) return error(tell("Enter a height between {a} and {b} metres.", { a: low, b: number(high, 1) })); this.before(); if (Math.abs(n - surfaceHeight(x.sort)) < 0.005) delete x.h; else x.h = r2(n); }
    else if (a === "stairs") { this.before(); const k = t.value === "" ? null : Number(t.value); x.stairs = k == null ? null : { edge: k, pos: Math.max(0, r2(lengthM(x.p[k], x.p[(k + 1) % x.p.length]) / 2 - 0.6)), width: 1.2 }; }
    this.outdoorNewItem(); return true;
  },
  outdoorRoadOther(id, el) {
    if (id === "pick") { this._roadPick = el.value; this.outdoorRoadShow(); this.drawSide(); this.draw(); return true; }
    const n = num(el.value), { min, max } = this._roadLib.PLACE;
    if (!(n >= min && n <= max)) { this.notify(say(this.k._hassLive || this.k._hass, "Enter a distance between {a} and {b} metres.", { a: min, b: max }), true); this.drawSide(); return true; }
    this.outdoorRoadSet(r2(n)); return true;
  },
  outdoorSuggest() {
    const pl = this.plan, q = pl.wallList.flatMap((w) => [w.a, w.b]), x = q.length ? q.map((c) => c[0]) : [0, 10], z = q.length ? q.map((c) => c[1]) : [0, 8];
    const h = (v) => Math.round(v * 2) / 2, x0 = h(Math.min(...x) - 8), z0 = h(Math.min(...z) - 8), x1 = h(Math.max(...x) + 8), z1 = h(Math.max(...z) + 8);
    const p = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
    this.before(); pl.plot = { ...pl.plot, p };
    if (!(pl.mark || []).length) pl.mark = [{ id: "m1", sort: "grass", p: p.map((c) => c.slice()), depth: 1.4 }];
    this.outdoorNewItem(); this.notify("The suggestion is in: plot boundary 8 m around the house, and lawn. Everything can be changed.");
  },
  outdoorPoint(p) {
    if (GREENERY_TOOLS.some((x) => x[0] === this.tools)) return this.greeneryPoint(p);
    const pl = this.plan, d = this.tools === "tdack" && !this.roomP ? this.outdoorEdge(p) : null;
    if (d) { this.before(); d.d.stairs = { edge: d.k, pos: Math.max(0, r2(d.s - 0.6)), width: 1.2 }; this.outdoorNewItem(); this.modeKey(tell("Stairs on edge {n}.", { n: d.k + 1 }), true); return true; }
    const corner = [...((pl.plot && pl.plot.p) || []), ...(pl.mark || []).flatMap((m) => m.p), ...(pl.deck || []).flatMap((m) => m.p), ...(this.roomP || [])];
    const n = corner.find((h) => lengthM(h, p) < 0.3), q = n ? n.slice() : p;
    const R = this.roomP;
    if (R && R.length >= 3 && (lengthM(q, R[0]) < 0.01 || lengthM(q, R[R.length - 1]) < 0.01)) return this.outdoorClose(), true;
    if (R && R.some((h) => lengthM(h, q) < 0.01)) { this.modeKey("That corner already exists.", true); return true; }
    if (R && R.length >= 64) { this.modeKey("At most 64 corners.", true); return true; }
    (this.roomP ||= []).push(q); this.drawSide(); this.draw();
    this.modeKey(tell("Corner {n}: {a}.", { n: this.roomP.length, a: `${number(q[0], 2)}; ${number(q[1], 2)}` }) + (this.roomP.length >= 3 ? " " + tell("Tap the first corner to close.") : ""), true);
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
    if (v === "thojd") return this.heightAdd(p || []);
    if (!p || p.length < 3) { this.modeKey("An area needs at least three corners.", true); return; }
    if (Math.abs(surface(p)) < 0.25) { this.modeKey("The area is too small. Put the corners further apart.", true); return; }
    if (v === "tbed") return this.bedAdd(p);
    const itemList = v === "tmark" ? (pl.mark || []) : v === "tdack" ? (pl.deck || []) : null, max = v === "tmark" ? OUTDOOR.mark : OUTDOOR.deck;
    if (itemList && itemList.length >= max) { this.modeKey(tell(v === "tmark" ? "At most {n} ground surfaces." : "At most {n} decks.", { n: max }), true); return; }
    this.before(); this.roomP = null;
    if (v === "tmark") pl.mark = [...itemList, { id: this.newItemId("m", itemList), sort: this.outdoorSort(), p, depth: 1.4 }];
    else if (v === "tdack") pl.deck = [...itemList, { id: this.newItemId("d", itemList), p, h: 0.3, railing: "auto", stairs: null }];
    else pl.plot = { ...pl.plot, p };   // the distances to the roads are kept
    this.outdoorNewItem(); this.modeKey(`${tell(v === "tmark" ? sortName(this.outdoorSort()) : v === "tdack" ? "The deck" : "Plot boundary")}: ${number(Math.abs(surface(p)), 1)} m².`, true);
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
    this.outdoorRoadDraw(x, label);
    for (const m of pl.mark || []) { x.globalAlpha = 0.55; track(m.p); x.fillStyle = m.colour || sortColor(m.sort); x.fill(); x.globalAlpha = 1; pattern(m.sort, m.p); }
    for (const d of pl.deck || []) {
      x.globalAlpha = 0.75; track(d.p); x.fillStyle = d.colour || MATERIAL.wood.c; x.fill(); x.globalAlpha = 1; pattern("trall", d.p); x.strokeStyle = RF.text; x.lineWidth = 1.5; track(d.p); x.stroke();
      const t = d.stairs; if (t && d.p[t.edge]) {
        const a = d.p[t.edge], b = d.p[(t.edge + 1) % d.p.length], L = lengthM(a, b) || 1, pt = (m) => this.toSk([a[0] + (b[0] - a[0]) * m / L, a[1] + (b[1] - a[1]) * m / L]);
        x.strokeStyle = RF.current; x.lineWidth = 7; x.beginPath(); x.moveTo(...pt(Math.min(t.pos, L))); x.lineTo(...pt(Math.min(t.pos + t.width, L))); x.stroke();
      }
    }
    for (const m of pl.mark || []) label(tell(sortName(m.sort)), m.p.slice(0, 2));
    for (const d of pl.deck || []) label(tell("Deck {a} m", { a: number(d.h == null ? 0.3 : d.h, 1) }), d.p);
    this.deckEdgesDraw(label);
    this.greeneryDraw(x, label);
    this.bedDraw(x, label);
    const t = pl.plot && pl.plot.p; if (!t) return;
    x.strokeStyle = RF.text; x.lineWidth = 2; x.setLineDash([10, 4, 2, 4]); track(t); x.stroke(); x.setLineDash([]);
    t.forEach((a, i) => { const b = t[(i + 1) % t.length]; if (lengthM(a, b) * s > 50) label(`${number(lengthM(a, b), 1)} m`, [a, b]); });
  },
};
