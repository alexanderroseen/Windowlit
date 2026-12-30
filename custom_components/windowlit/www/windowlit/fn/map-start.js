/* The box where a drawing begins with the home's own building on the map: what is sent and where, which building it is, and what the walls become. Everything is counted in map-outline.js.
   Nothing is fetched before the button that says so is pressed, and nothing in the drawing is changed here. */
import { esc, number } from "../overview.js";
import { closeDialog, atClose } from "./style.js";
import { swipeAway } from "./sheet-swipe.js";
import { check } from "./plan-check.js";
import { CSS, picture } from "./plan-paste.js";
import { say } from "./lang.js";
import { num } from "./opening-type.js";
import { SOURCE, buildingsNear, fit, outlineOf, planFrom, shareOf, sidesOf, wingsOf, withWing } from "./map-outline.js";

const m1 = (v) => number(v, 1), cm = (v) => Math.max(1, Math.round(v * 100)), WAY = ["to the north", "to the northeast", "to the east", "to the southeast", "to the south", "to the southwest", "to the west", "to the northwest"], FACES = ["the north side", "the northeast side", "the east side", "the southeast side", "the south side", "the southwest side", "the west side", "the northwest side"], eighth = (g) => Math.round(g / 45) % 8;
const OWN = `
  .ppkarta svg{display:block;width:100%;max-height:260px;background:var(--sg-kontroll);border-radius:var(--sg-r)} .ppkarta polygon{fill:var(--sg-text);fill-opacity:.15;stroke:var(--sg-text-2);stroke-width:.3;cursor:pointer} .ppkarta polygon:focus{outline:none} .ppkarta polygon.vald{fill:var(--sg-aktiv);fill-opacity:.9;stroke:var(--sg-text)} .ppkarta circle{fill:var(--sg-yta-panel);stroke:var(--sg-text);stroke-width:.5;pointer-events:none}
  .ppruta .ppfalt{display:flex;flex-wrap:wrap;gap:8px 12px;margin:0 0 12px}.ppfalt label{flex:1 1 12rem;min-width:0;margin:0}.ppruta :is(.ppfalt,.ppval) :is(select,input){box-sizing:border-box;display:block;width:100%;min-height:44px;margin-top:4px;padding:0 8px;border:1px solid var(--sg-kant);border-radius:var(--sg-r);background:var(--sg-kontroll);color:var(--sg-text);font:inherit}
  .ppruta :is(select,input,summary,a):focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px} .ppruta summary{min-height:44px;display:flex;align-items:center;cursor:pointer} .ppruta .ppkalla{font-size:var(--sg-fs-s)} .ppkalla a{color:inherit} .ppkarta{margin:0 0 8px}`;
export const WHY = {
  unfetched: "Nothing is fetched from the map yet.", none: "The map has no building within 80 m of your home. Check the home’s place in Home Assistant, or start another way.",
  outside: "No building on the map is where Home Assistant says that your home is. Choose the right one.", other: "Home Assistant says that your home is in a garage or a shed. Choose the right building.", several: "Two buildings on the map cover each other here. Choose the right one.",
  shape: "The outline on the map is broken and cannot be used.", small: "The building on the map is too small to be a house.", large: "The building on the map is larger than 120 m and cannot be used.", thin: "The outline is too narrow for its walls.",
  split: "The building cannot be shared that way.", hole: "A building round a courtyard cannot be shared here.", range: "Enter a length between 1 and 120 metres.", far: "That is too far from the map: {a} m there. Check which side you measured, or which building it is.",
};
/** What is said before anything is sent. */
export const SENT = ["A square of about 300 m round your home is sent to overpass-api.de, a service that reads OpenStreetMap. It is rounded to about 100 m, so it does not say exactly where your home is.", "Your name, your address and your drawing are not sent. The service sees your internet address, as every website does.", "Buildings, roads and forest nearby come back. They are saved in your Home Assistant and shown as the neighbourhood in 3D, where you can remove them."];

/** The buildings, north up. The chosen one is filled, the dot is the home's place in Home Assistant. */
export function mapPicture(list, chosen) {
  const near = list.slice(0, 40), own = near.find((x) => x.key === chosen) || near[0], all = [[0, 0], ...own.ring, ...near.filter((x) => x.away < 40).flatMap((x) => x.ring)], xs = all.map((p) => p[0]), ys = all.map((p) => p[1]), x0 = Math.max(-90, Math.min(...xs)) - 4, y0 = Math.max(-90, Math.min(...ys)) - 4, w = Math.min(90, Math.max(...xs)) + 4 - x0, h = Math.min(90, Math.max(...ys)) + 4 - y0, r1 = (v) => Math.round(v * 10) / 10;
  return `<svg viewBox="${[x0, y0, w, h].map(r1).join(" ")}" role="img" aria-label="${esc(say("The buildings near your home, north up"))}">${near.map((x) => `<polygon tabindex="-1" data-key="${esc(x.key)}"${x.key === chosen ? ' class="vald"' : ""} points="${x.ring.map((p) => p.map(r1).join(",")).join(" ")}"/>`).join("")}<circle r="1.2"/></svg>`;
}
export const nameOf = (x) => { const size = say("{a} × {b} m", { a: number(x.long, 1), b: number(x.wide, 1) }); return x.own ? say("{a}, where your home is", { a: size }) : say("{a}, {b} m {c}", { a: size, b: Math.round(x.away), c: say(WAY[eighth(x.towards)]) }); };
/** The outline with what somebody has chosen: { key, wing: "" | "0" | "0-out", homes, mine, side, m }. The answer is as in map-outline.js. */
export function chosenOutline(osm, at, c) {
  const b = c.key === "own" ? osm.own : (osm.buildings || [])[c.key], whole = outlineOf(b, at, { fetched: osm.fetched }); if (!whole.ok) return { o: whole, whole: null, wings: [], sides: [] };
  let o = c.homes > 1 ? shareOf(whole, c.homes, c.mine) : whole; const shared = o, wings = o.ok ? wingsOf(o).slice(0, 4) : [], [i, out] = (c.wing || "").split("-"), w = wings[i]; if (o.ok && out && w) o = withWing(o, w, true);
  const sides = o.ok ? sidesOf(o) : []; let measured = null; if (o.ok && c.m != null) { const side = sides.find((s) => String(s.side) === String(c.side)) || sides[0]; measured = fit(o, side.side, c.m); o = measured.ok ? measured.outline : measured; }
  if (o.ok && w && !out) o = withWing(o, w);
  return { o, whole, wings: shared.ok ? wings : [], sides, measured };
}
/** What the walls become, as sentences. */
export function resultText(o, x) {
  const f = x.measured, B = [0, 1].map((k) => Math.max(...o.p.map((q) => q[k])) - Math.min(...o.p.map((q) => q[k])));
  return [say("{a} × {b} m on the outside.", { a: m1(B[0]), b: m1(B[1]) }), x.whole.off.most < 0.015 ? say("The walls are where the map has them.") : say("The walls are at most {n} cm from the map.", { n: cm(x.whole.off.most) }), x.whole.straightened ? say("Corners made square: {n}.", { n: x.whole.straightened }) : "", x.whole.left && !x.whole.round ? say("Corners that are not square: {n}.", { n: x.whole.left }) : "", x.whole.round ? say("The round wall is drawn as {n} straight ones.", { n: x.whole.p.length }) : "",
    f?.way === "eaves" ? say("The map seems to show the edge of the roof: every outside wall is moved in {n} cm.", { n: cm(f.by) }) : f?.way === "scale" ? say(f.by > 1 ? "The whole outline is made {n} % larger." : "The whole outline is made {n} % smaller.", { n: number(Math.abs(f.by - 1) * 100, 1) }) : "",
    o.holes.length ? say("There is a courtyard, with walls round it.") : "", x.whole.coarse ? say("It was fetched before Windowlit read the map to the centimetre, and can be 6 cm off. Fetch it again.") : "",
    f?.ok ? say("The other measures follow it and are still guesses.") : say("Every size is a guess (≈). The map is often some decimetres off and can show the roof instead of the wall: measure one side.")].filter(Boolean).join(" ");
}

/** Opens the box. o: { root, at: { lat, lon }, osm: what is saved from the map or null, fetch: async () => osm, replaces, apartment, other: this is not the main house }. Resolves to { plan, replace }, or null. */
export function start({ root, at, osm = null, fetch, replaces = false, apartment = false, other = false }) {
  if (root.querySelector?.("#pk-h")) return Promise.resolve(null);   // two quick taps: the box is open already
  const before = root.getRootNode().activeElement, d = document.createElement("dialog"), c = { key: null, wing: "", homes: 1, mine: 1, side: "", m: null }; let used = null, made = null, near = null, busy = false, failed = "";
  const stop = apartment ? "The map has the whole building and not your flat. Start another way." : other ? "The map is read round the place that is set in Home Assistant, and this house has no place of its own. Start another way." : !(Number.isFinite(at?.lat) && Number.isFinite(at?.lon)) ? "Your home has no place in Home Assistant yet. Set it under Settings → System → General." : "";
  d.className = "ppruta"; d.setAttribute("aria-labelledby", "pk-h");
  d.innerHTML = `<style>${CSS}${OWN}</style><h2 id="pk-h" tabindex="-1">${esc(say("Start from the map"))}</h2>
    <p>${esc(say("The outline of your house on OpenStreetMap becomes its outside walls, with their size, their place and north."))}</p>
    <div class="ppsand"><h3>${esc(say("This is sent"))}</h3>${SENT.map((s) => `<p>${esc(say(s))}</p>`).join("")}</div>
    <div class="ppval" hidden><div class="ppkarta"></div><label>${esc(say("Which building is yours?"))}<select data-pk="key"></select></label>
      <details class="ppflera"><summary>${esc(say("The building has several homes, or a garage"))}</summary><div class="ppfalt"><label>${esc(say("Homes beside each other"))}<input data-pk="homes" inputmode="numeric" value="1" autocomplete="off"></label><label>${esc(say("Yours, from the left or from the top"))}<input data-pk="mine" inputmode="numeric" value="1" autocomplete="off"></label><label>${esc(say("Garage in the same building"))}<select data-pk="wing"></select></label></div></details>
      <div class="ppfalt"><label>${esc(say("If you have measured a side on the outside"))}<select data-pk="side"></select></label><label>${esc(say("Its length (m)"))}<input data-pk="m" data-unit="m" inputmode="decimal" autocomplete="off"></label></div></div>
    <p class="pps" role="status"></p><div class="ppbild"></div>
    <p class="ppkalla"><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">${esc(SOURCE)}</a><span class="ppnar"></span></p>
    <div class="pprad ppslut"><button type="button" data-pp="no">${esc(say("Cancel"))}</button><button type="button" data-pp="fetch">${esc(say("Yes, fetch from the map"))}</button><button type="button" class="ppja sg-knapp primar" data-pp="use">${esc(say(replaces ? "Replace the drawing" : "Draw the walls"))}</button></div>`;
  const q = (s) => d.querySelector(s), field = (n) => q(`[data-pk="${n}"]`), options = (l, now) => l.map(([v, t]) => `<option value="${esc(v)}"${String(v) === String(now) ? " selected" : ""}>${esc(t)}</option>`).join("");
  const show = () => {
    const status = q(".pps"), use = q('[data-pp="use"]'), get = q('[data-pp="fetch"]'), say_ = (s) => { status.textContent = s; }; near = stop || !osm ? null : buildingsNear(osm, at); made = null; use.hidden = true; q(".ppbild").innerHTML = "";
    get.hidden = !!stop; get.disabled = busy; get.textContent = say(busy ? "Fetching …" : osm ? "Fetch again" : "Yes, fetch from the map"); q(".ppsand").hidden = !!stop || (!!osm && !failed); q(".ppval").hidden = !near?.ok; q(".ppnar").textContent = osm?.fetched ? " · " + say("Fetched {a}.", { a: osm.fetched }) : "";
    if (stop || failed) return say_(say(stop || failed)); if (!osm) return say_(say("Nothing is fetched until you say yes.")); if (!near.ok) return say_(say(WHY[near.why]));
    if (!near.list.some((x) => x.key === c.key)) { c.key = near.sure ? near.list[0].key : null; }
    const own = near.list.find((x) => x.key === c.key); q(".ppkarta").innerHTML = mapPicture(near.list, c.key); field("key").innerHTML = options([...(own ? [] : [["", say("Choose a building")]]), ...near.list.slice(0, 40).map((x) => [x.key, nameOf(x)])], c.key ?? "");
    q(".ppflera").hidden = !own; field("side").innerHTML = ""; if (!own) return say_(say(WHY[near.why]));
    const x = chosenOutline(osm, at, c), hint = own.homes != null && !(c.homes > 1) ? " " + say("It looks as if the building has several homes. Say how many, or your home gets all of it.") : "", levels = own.levels > 1 ? " " + say("The map says {n} floors. This draws the ground floor.", { n: own.levels }) : ""; if (own.homes != null) q(".ppflera").open = true;
    field("wing").innerHTML = options([["", say("No, or I draw it myself")], ...x.wings.flatMap((w, i) => { const v = { a: number(w.long, 1), b: number(w.wide, 1) }; return [[String(i), say("The part of {a} × {b} m is my garage", v)], [i + "-out", say("Leave out the part of {a} × {b} m", v)]]; })], c.wing);
    field("side").innerHTML = options(x.sides.slice(0, 12).map((s) => [s.side, say("{a}, {b} m on the map", { a: say(FACES[eighth(s.faces)]), b: m1(s.long) })]), c.side);
    const P = x.o.ok ? planFrom(x.o, { garage: say("Garage"), around: say("House") }) : x.o; if (!P.ok) return say_(say(WHY[P.why] || WHY.shape, { a: m1(P.was || 0) }));
    made = P; const seen = check(P.plan); q(".ppbild").innerHTML = picture(seen.plan); use.hidden = false; say_(resultText(x.o, x) + hint + levels);
  };
  root.appendChild(d);
  return new Promise((done) => {
    const pick = (key) => { failed = ""; Object.assign(c, { key: key || null, wing: "", homes: 1, mine: 1, side: "", m: null }); for (const [n, v] of [["homes", "1"], ["mine", "1"], ["m", ""]]) field(n).value = v; show(); };
    d.addEventListener("change", (e) => {
      const n = e.target.dataset?.pk, v = e.target.value; if (!n) return; failed = ""; if (n === "key") return pick(v);
      if (n === "homes" || n === "mine") { const k = Math.round(num(v)); c[n] = k >= 1 && k <= 30 ? k : 1; c.mine = Math.min(c.mine, c.homes); c.wing = ""; c.side = ""; field("homes").value = String(c.homes); field("mine").value = String(c.mine); }
      else if (n === "m") c.m = String(v).trim() ? num(v) : null; else { c[n] = v; if (n === "wing") c.side = ""; } show();
    });
    d.addEventListener("click", async (e) => {
      const shape = e.target.closest("polygon[data-key]"); if (shape) { pick(shape.dataset.key); return field("key").focus(); }   // the list beside it does the same with the keyboard
      const b = e.target.closest("button[data-pp]"); if (!b) return;
      if (b.dataset.pp === "fetch") {
        if (busy || stop) return; if (osm && q(".ppsand").hidden) { failed = "This is sent once more if you say yes."; show(); q('[data-pp="fetch"]').textContent = say("Yes, fetch from the map"); return; }
        busy = true; failed = ""; show(); try { osm = await fetch(); c.key = null; } catch (x) { failed = /too_early|for_tidigt/.test(x?.code) ? "Wait a few minutes before fetching again." : x?.code === "unauthorized" ? "Only an administrator can fetch from the map." : "Could not read the map right now. Nothing in the drawing is changed."; } busy = false; if (d.isConnected) show(); return;
      }
      if (b.dataset.pp === "use") { if (!made) return; used = { plan: made.plan, replace: replaces }; } closeDialog(d);
    });
    d.addEventListener("cancel", (e) => { if (e.target !== d) return; e.preventDefault(); closeDialog(d); });
    for (const t of ["keydown", "input", "change", "click"]) d.addEventListener(t, (e) => e.stopPropagation());   // the drawing tool under it listens to the same things
    swipeAway(d, { box: () => d, shut: () => closeDialog(d), head: "h2" });
    atClose(d, () => { if (!d.isConnected) return; d.remove(); if (before && before.isConnected && before.focus) before.focus({ preventScroll: true }); done(used); });
    show(); d.showModal(); q("h2").focus();
  });
}
