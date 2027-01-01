/* The sun of a day somebody chooses: the hours of sun on the plot, the shadows at any time of that day, and the daylight hours played on a full local day.
   Opened from the row "Real sun" and fetched the first time. The clock is the card's own (k._sunTime), so the light, the shadows, the path of the sun and the sun in the rooms all follow.
   While it is open the sky is clear (k._sunDay, see weather.js): the question is where the sun can reach, not what the weather is today. */
import { THREE, release, kl } from "../overview.js";
import { say, byName, zoneOf } from "./lang.js";
import { isoDay, isoTime } from "./home-date.js";
import { midnight, minutesIn } from "./night-hours.js";
import { esc } from "./text.js";
import { timeSpan, momentAt, minutesAt, stripStyle, bindStrip, lightBands, paintStrip, readStrip, playLabel } from "./time-strip.js";
import { south } from "./home-units.js";
import { groundRise, slopes, within } from "./ground-height.js";
import { plantHeights } from "./plant-heights.js";
import { breather, reaches, shadeMap, solpos } from "../plants/plant-sun.js";

const EVERY = 15, CELL = 0.5, MOST = 6000, EYE = 0.5, LOW = 1.2, WIDE = 4;   // minutes, metres, cells, metres above the ground, and what is a deck: at most so high and at least so many square metres
const COLOURS = ["#27406b", "#5d7fae", "#b5b79a", "#f2b632", "#fff07a"], STEPS = COLOURS.length;   // from dark to light, so that the order is seen without the colours too
const half = (n) => Math.round(n * 2) / 2;

/** How the drawing is turned, for reaches(): the same north as the light of the card. */
export function placeOf(data, g) { const [x, z] = data.surroundings?.geo?.north || [0, -1]; return { lat0: g.lat, lon0: g.lon, rot: Math.atan2(x, -z) }; }

/** The things of the house in three heaps: what gives shade, what one stands on (a deck), and the floors, where nothing is counted. */
export function heaps(data) {
  const level = data.mark?.level || 0, tall = [], decks = [], floors = [];
  for (const o of data.object || []) {
    if (/^(ground|mark)(_|$)/.test(o.n || "")) continue;
    let top = -Infinity; const b = [Infinity, Infinity, -Infinity, -Infinity];
    for (const { p = [] } of o.d || []) for (let i = 0; i + 2 < p.length; i += 3) { top = Math.max(top, p[i + 1] / 100); b[0] = Math.min(b[0], p[i] / 100); b[1] = Math.min(b[1], p[i + 2] / 100); b[2] = Math.max(b[2], p[i] / 100); b[3] = Math.max(b[3], p[i + 2] / 100); }
    if (top === -Infinity) continue;
    if (top - level - groundRise(data, (b[0] + b[2]) / 2, (b[1] + b[3]) / 2) > LOW) tall.push(o);
    else if (/^golv_/.test(o.n)) floors.push(o);
    else if ((b[2] - b[0]) * (b[3] - b[1]) >= WIDE) decks.push({ ...o, box: b });
  }
  return { tall, decks, floors };
}

/** The places the answer is given for in words: those the home has named, and the decks that none of them covers. */
export function placesOf(data, decks) {
  const named = (data.patios || []).filter((u) => u.box?.length === 4).map((u) => ({ name: u.nameLabel || u.id, box: u.box }));
  const own = decks.filter((o) => /^dack_/.test(o.n)).filter(({ box: b }) => !named.some(({ box: n }) => (b[0] + b[2]) / 2 > n[0] && (b[0] + b[2]) / 2 < n[2] && (b[1] + b[3]) / 2 > n[1] && (b[1] + b[3]) / 2 < n[3]));
  return [...named, ...own.map((o, i) => ({ name: o.nameLabel || (own.length > 1 ? say("Deck {n}", { n: i + 1 }) : say("The deck")), box: o.box }))];
}

/** Hours of direct sun over the plot on one day. { cells: [x, z, y, hours], step, light, places: [{ name, hours, from, to }], trees, houses }, or null when it was stopped.
 *  green = plantHeights(). going() = false stops it. */
export async function sunHours(data, day, g, { green = [], pause = breather(), going = () => true } = {}) {
  const plot = data.plotBoundary; if (!(plot?.length > 2)) return null;
  const { tall, decks, floors } = heaps(data), rise = slopes(data) ? (x, z) => groundRise(data, x, z) : null, bare = { mark: data.mark, plotBoundary: plot, type: "" };
  const map = await shadeMap({ ...data, object: tall }, green, { rise, pause }), stand = await shadeMap({ ...bare, object: decks }, [], { pause }), inside = await shadeMap({ ...bare, object: floors }, [], { pause });
  const top = (m, x, z) => { const i = Math.floor((x - m.x0) / m.step), j = Math.floor((z - m.z0) / m.step); return i < 0 || j < 0 || i >= m.w || j >= m.h ? null : [m.built.lo[j * m.w + i], m.built.hi[j * m.w + i], m.grown.lo[j * m.w + i], m.grown.hi[j * m.w + i]]; };
  const xs = plot.map((q) => q[0]), zs = plot.map((q) => q[1]), x0 = Math.min(...xs), z0 = Math.min(...zs), wide = Math.max(...xs) - x0, deep = Math.max(...zs) - z0, step = Math.max(CELL, Math.sqrt((wide * deep) / MOST));
  const at = placeOf(data, g), start = (m) => new Date(midnight(day, 0, undefined, 0, m));
  const suns = []; for (let m = 0; m < 1440; m += EVERY) { const s = solpos(start(m), g.lat, g.lon); if (s.hojd > 0.5) suns.push({ ...s, m }); }
  const cells = [], places = placesOf(data, decks).map((p) => ({ ...p, n: 0, lit: new Uint16Array(suns.length) }));
  for (let j = 0; j * step < deep; j++) {
    for (let i = 0; i * step < wide; i++) {
      const x = x0 + (i + 0.5) * step, z = z0 + (j + 0.5) * step; if (!within(x, z, plot)) continue;
      const over = top(map, x, z), under = top(stand, x, z), floor = top(inside, x, z), ground = map.ground(x, z);
      if (floor && floor[1] > -Infinity) continue;   // indoors
      if (over && ((over[0] < ground + LOW && over[1] > ground + LOW) || (over[2] < ground + 0.2 && over[3] > ground + 0.8))) continue;   // in a wall, a shed or a hedge
      const y = under && under[1] > ground ? under[1] : ground, here = places.filter(({ box: b }) => x >= b[0] && x <= b[2] && z >= b[1] && z <= b[3]); let n = 0;
      for (const p of here) p.n++;
      suns.forEach((s, k) => { if (reaches(map, at, x, z, s, y + EYE, 0)) { n++; for (const p of here) p.lit[k]++; } });
      cells.push([x, z, y, (n * EVERY) / 60]);
    }
    await pause(); if (!going()) return null;
  }
  const said = places.filter((p) => p.n).map(({ name, n, lit }) => {   // the mean of the place, and when more than half of it has sun
    const most = suns.filter((_, k) => lit[k] * 2 > n);
    return { name, hours: lit.reduce((a, b) => a + b, 0) * EVERY / 60 / n, from: most[0]?.m ?? null, to: most.length ? most[most.length - 1].m + EVERY : null };
  });
  return { cells, step, light: (suns.length * EVERY) / 60, places: said.sort((a, b) => b.hours - a.hours || byName(a.name, b.name)), trees: green.filter((s) => s.kind === "tree").length, houses: (data.surroundings?.neighbours || []).length };
}

/** How many hours each colour stands for: five equal steps of the longest any spot has. */
export const stepOf = (cells) => Math.max(0.5, Math.ceil((cells.reduce((a, c) => Math.max(a, c[3]), 0) / STEPS) * 2) / 2);
const bandOf = (h, s) => Math.min(STEPS - 1, Math.floor(h / s));

/** The hours as one surface on the ground, and on the decks. */
export function hoursMesh(data, res) {
  const pos = [], colour = [], ind = [], s = stepOf(res.cells), r = res.step / 2, level = data.mark?.level || 0, C = COLOURS.map((c) => new THREE.Color(c)), hilly = slopes(data);
  for (const [x, z, y, h] of res.cells) {
    const c = C[bandOf(h, s)], n = pos.length / 3, deck = y - groundRise(data, x, z) > 0.02;
    for (const [a, b] of [[-r, -r], [-r, r], [r, r], [r, -r]]) { pos.push(x + a, level + (deck || !hilly ? y : groundRise(data, x + a, z + b)) + 0.03, z + b); colour.push(c.r, c.g, c.b); }
    ind.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("color", new THREE.Float32BufferAttribute(colour, 3)); geo.setIndex(ind);
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.62, depthWrite: false, toneMapped: false, fog: false, polygonOffset: true, polygonOffsetFactor: -4 }));
  m.name = "sun_hours"; m.renderOrder = 6; m.raycast = () => {}; return m;
}

const STYLE = `<style>.sunday{flex:1 1 100%;display:flex;flex-direction:column;gap:10px;margin-top:6px}.sunday[hidden]{display:none}.sunday p,.sunday ul{margin:0}.sunday .sdrow{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.sunday label{display:inline-flex;align-items:center;gap:8px;min-height:44px}.sunday input[type=date]{min-height:44px;font:inherit;color:inherit;background:var(--sg-yta-2);border:1px solid currentColor;border-radius:var(--sg-r-xs,4px);padding:0 10px;box-sizing:border-box}
.sunday input[type=range]{flex:1 1 15rem;min-width:0;height:44px;margin:0;accent-color:var(--sg-aktiv)}.sunday input[type=checkbox]{width:22px;height:22px;margin:0}.sunday output{font-weight:700;min-width:3.5em}
.sunday ul{list-style:none;padding:0;display:flex;flex-wrap:wrap;gap:4px 14px}.sunday .sdkey i{display:inline-block;width:18px;height:18px;border:1px solid currentColor;border-radius:4px;margin-right:6px;vertical-align:-4px}.sunday .sdplaces{flex-direction:column}</style>`;

export class SunDay {
  /** sun = the module "sun" of the card, box = where the controls go, closed() is called when it has closed itself. */
  constructor(k, sun, box, closed) {
    this.k = k; this.sun = sun; this.box = box; this.closed = closed; this.time0 = k._sunTime; this.month = k._seasonMonth(); this.hours = true;
    const now = sun.now(); this.zone = zoneOf(k._hass); this.day = isoDay(now, this.zone); this.at = +now; this.nr = 0;
    k._sunDay = this;
    this.build(); this.choose(this.day);
  }

  build() {
    const button = (act, text) => `<button type="button" data-sd="${act}">${esc(say(text))}</button>`;
    this.box.innerHTML = `${STYLE}${stripStyle}<div class="sdrow"><label>${esc(say("Day"))} <input type="date" data-sd="date" required></label>${button("today", "Today")}${button("long", "Longest day")}${button("short", "Shortest day")}</div>
      <div class="sdrow">${button("play", "Play the day")}<input class="daystrip" type="range" min="0" step="1" data-sd="time" aria-label="${esc(say("Time of day"))}"><output aria-live="off"></output><span class="sdphase"></span></div>
      <p class="sdsun"></p><label hidden><input type="checkbox" data-sd="hours" checked> ${esc(say("Hours of sun on the ground"))}</label><p class="sdstate" role="status"></p><ul class="sdkey"></ul><ul class="sdplaces"></ul><p class="ovs sdbase"></p>`;
    this.el = (s) => this.box.querySelector(s);
    this.box.onclick = (e) => { const b = e.target.closest("button[data-sd]"); if (b) this.press(b.dataset.sd); };
    bindStrip(this.el("[data-sd=time]"), min => { this.play(false); this.go(min); });
    this.box.onchange = (e) => {
      const { sd } = e.target.dataset;
      if (sd === "date") { if (/^\d{4}-\d\d-\d\d$/.test(e.target.value) && e.target.validity?.valid !== false) this.choose(e.target.value); }
      else if (sd === "hours") { this.hours = e.target.checked; this.count(); }
    };
    this.play(false);
  }

  press(act) {
    if (act === "play") return this.play(!this.timer);
    const y = Number(this.day.slice(0, 4)), upside = south(this.k._hass, this.k._data);
    this.choose(act === "today" ? isoDay(Date.now(), this.zone) : `${y}-${(act === "long") !== !!upside ? "06-21" : "12-21"}`);
  }

  /** Keep the wall clock on another date, the exact occurrence on the same date. */
  choose(day) {
    this.play(false);
    const at = this.day === day ? this.at : isoTime(day, { min: minutesIn(this.at, this.zone) }, this.zone);
    this.day = day; this.el("[data-sd=date]").value = day;
    const span = this.span = timeSpan(day, this.zone), r = this.el("[data-sd=time]");
    r.min = 0; r.max = span.minutes - 1; r.step = 1;
    // Keep the entire day within reach. Play follows the sun when there is a single daylight interval.
    const bands = lightBands(span.from, span.to, this.sun.g), daylight = bands.filter(b => b.phase === "Day");
    this.from = daylight.length === 1 ? minutesAt(span.from, daylight[0].start) : 0;
    this.to = daylight.length === 1 ? Math.min(r.max, minutesAt(span.from, daylight[0].end)) : Number(r.max);
    paintStrip(r, span.from, span.to, this.sun.g, bands);
    this.nearNow = Math.abs(span.noon - Date.now()) < 15 * 864e5;
    this.go(Math.min(r.max, Math.max(0, minutesAt(span.from, Math.floor(at / 60000) * 60000))));
    this.season(); this.count();
  }

  /** The leaves, the grass and the snow are those of the day: no snow on a day in July. */
  season() {
    const k = this.k; k._pictureSnow = this.nearNow && !k._season ? null : false;
    const w = k._fn?.activeOnes.get("weather"); if (w?.update) w.update(k._hass);
    const m = k._seasonMonth(); if (m !== this.month) { this.month = m; k._assignSeason(k._season); } else k._apply();
  }

  go(min) {
    this.min = min; const t = this.at = this.k._sunTime = momentAt(this.span.from, min);
    const r = this.el("[data-sd=time]"); r.value = min;
    readStrip(r, this.el("output"), this.el(".sdphase"), this.k._hass, t, this.sun.g, this.span.minutes > 1440);
    this.sun.tick();
  }

  play(on) {
    clearInterval(this.timer); this.timer = 0; playLabel(this.el("[data-sd=play]"), this.k._hass, on, "Play the day"); if (!on) return;
    const calm = this.k._withoutMotion(), leap = calm ? 60 : 5;   // with reduced motion the day is shown hour by hour
    if (this.min < this.from || this.min >= this.to) this.go(this.from);
    this.timer = setInterval(() => { this.go(Math.min(this.to, this.min + leap)); if (this.min >= this.to) this.play(false); }, calm ? 1500 : 100);
  }

  /** Called by the sun each time it has moved. Somebody else has taken the clock, such as Time travel: then this is over. */
  follow() {
    const k = this.k; if (this.over) return;
    if (k._sunTime !== this.at) return this.close(true);
    if (this.mesh && this.scene !== k._scen) this.draw();
    if (this.data && this.data !== k._data) this.count();
  }

  green() {
    const k = this.k, reg = k._plantOn ? k._plantFil : k._alwaysReg;
    return plantHeights(k._data, { plants: reg?.plants, positions: k._plantPos || k._alwaysPos || {}, items: { ...k._data?.planItems, ...k._fmStorage }, month: Number(this.day.slice(5, 7)), at: k._alwaysMode ? (id, x, z) => k._alwaysMode(id, x, z) : null });
  }

  async count() {
    const k = this.k, nr = ++this.nr, state = this.el(".sdstate"), plot = k._data?.type !== "apartment" && k._data?.plotBoundary?.length > 2; this.data = k._data;
    this.el("label:has([data-sd=hours])").hidden = !plot;
    this.res = null; this.draw(); this.words(); state.textContent = ""; if (!plot || !this.hours) return;
    state.textContent = say("Counting the hours of sun …"); this.box.setAttribute("aria-busy", "true");
    try {
      const res = await sunHours(k._data, new Date(this.span.noon), this.sun.g, { green: this.green(), going: () => nr === this.nr });
      if (nr !== this.nr) return; this.res = res; state.textContent = ""; this.draw(); this.words();
    } catch (e) { if (nr !== this.nr) return; k._error("the hours of sun", e); state.textContent = say("Could not count the hours of sun."); }
    this.box.setAttribute("aria-busy", "false");
  }

  draw() {
    const k = this.k; release(this.mesh); this.mesh = null; this.scene = k._scen;
    if (this.res && k._scen) { this.mesh = hoursMesh(k._data, this.res); k._scen.add(this.mesh); }
    k._drawNow();
  }

  words() {
    const r = this.res, key = this.el(".sdkey"), places = this.el(".sdplaces"), base = this.el(".sdbase"), num = (n) => half(n).toLocaleString(globalThis.sgLoc || "en-GB"), at = (m) => kl(new Date(2026, 0, 1, 0, m));
    if (!r) { key.innerHTML = places.innerHTML = base.textContent = ""; return; }
    const s = stepOf(r.cells), used = Math.min(STEPS, Math.max(...r.cells.map((c) => bandOf(c[3], s))) + 1);
    key.innerHTML = COLOURS.slice(0, used).map((c, i) => `<li><i style="background:${c}"></i>${esc(i === STEPS - 1 ? say("more than {a} h", { a: num(i * s) }) : say("{a}–{b} h", { a: num(i * s), b: num((i + 1) * s) }))}</li>`).join("");
    places.innerHTML = r.places.map((p) => `<li><b>${esc(p.name)}</b>: ${esc(p.hours < 0.25 ? say("no direct sun") : p.from == null ? say("about {n} h of sun, never on more than half of it", { n: num(p.hours) }) : say("about {n} h of sun, mostly between {a} and {b}", { n: num(p.hours), a: at(p.from), b: at(p.to) }))}</li>`).join("");
    const month = Number(this.day.slice(5, 7)), cold = south(this.k._hass, this.k._data) ? month >= 5 && month <= 10 : month >= 11 || month <= 4;
    base.textContent = [say("In clear weather. Shade from the house, {a} trees and {b} neighbouring houses is counted. What is not drawn gives no shade: add trees and sheds from the catalogue.", { a: r.trees, b: r.houses }), cold && r.trees ? say("Trees count as if they had leaves.") : ""].filter(Boolean).join(" ");
  }

  /** taken = the clock belongs to somebody else now, and is left as it is. */
  close(taken = false) {
    if (this.over) return; this.over = true; this.nr++; clearInterval(this.timer); this.timer = 0; const k = this.k;
    const range = this.el("[data-sd=time]"); range.oninput = range.onkeydown = null;
    release(this.mesh); this.mesh = null; this.box.innerHTML = ""; this.box.onclick = this.box.oninput = this.box.onchange = null; this.box.setAttribute("aria-busy", "false");
    if (k._sunDay === this) k._sunDay = null; k._pictureSnow = null; if (!taken) k._sunTime = this.time0;
    if (k._scen) { const w = k._fn?.activeOnes.get("weather"); if (w?.update) w.update(k._hass); if (k._seasonMonth() !== this.month) k._assignSeason(k._season); else k._apply(); }
    this.closed?.();
  }
}
