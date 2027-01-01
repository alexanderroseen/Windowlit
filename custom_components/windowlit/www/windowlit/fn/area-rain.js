import { rainPixels, compactWeather } from "./radar-edge.js";
// The rain on the map of the area: pictures that Home Assistant has fetched, drawn over the ground, and the list of times under it.
// The times are always about the home, also when the map has been moved.
import { command } from "./commands.js";
import { hhmm, say } from "./lang.js";
import { ask } from "./style.js";
import { icon } from "./icons.js";
import { AreaSky } from "./area-sky.js";
import { snowing, thunder, farAndWay, flashSaid } from "./rain-now.js";
import { strength, words } from "./rain-words.js";
import { needText } from "./feature-needs.js";

const EVERY = 5 * 60e3, NONE = 4, STEP = 300, BACK = 30 * 60, AHEAD = 60 * 60, LEVELS = [7, 5, 3];
export const NIGHT = ["#5596c0", "#8fcdf0", "#e8f6ff"], DAY = ["#4a8fc0", "#1f5f98", "#0b2c57"];
export const CSS = `
  .sgam .amrain .amfold{position:static;min-height:44px;max-width:100%;padding:4px 8px;white-space:normal;overflow-wrap:anywhere;line-height:1.35;background:none;color:var(--sg-text);border:1px solid currentColor}
  .sgam .amrain.compact,.sgam.narrow .amrain.compact:not(.bare){padding:2px 6px}
  .sgam .amrain.compact,.sgam.narrow .amrain.compact:not(.bare){width:auto}
  .sgam .amrain.compact .amtop{display:none}
  .sgam .amrain{--am-clock:max(16px,1.3 * var(--sg-fs-s));max-height:70%;overflow:hidden auto}.sgam.narrow .amrain{max-height:60%}
  .sgam.narrow:has(.flight-info:not([hidden])) .amrain{visibility:hidden}
  .sgam .amrain .amfold[hidden]{display:none}.sgam .amrain:not(.compact) .amfold{margin-bottom:8px}

  .sgam .amrain{position:absolute;left:10px;bottom:10px;width:min(620px,calc(100% - 84px));box-sizing:border-box;padding:10px 12px 6px;border-radius:var(--sg-r-l);background:var(--sg-yta-panel);color:var(--sg-text)}.sgam .amrain[hidden]{display:none}
  .sgam .amtop{display:flex;flex-wrap:wrap;align-items:flex-start;justify-content:space-between;gap:0 12px}.sgam .amrain .amsource{position:static;min-height:44px;margin:-6px -6px 0 auto;padding:0 10px;border:0;background:none;color:var(--sg-text-2,var(--sg-text));font:inherit;font-size:var(--sg-fs-s);text-decoration:underline;text-underline-offset:3px;text-align:right}.sgam .amrain .amsource[hidden],.sgam .amsource svg{display:none}
  .sgam.narrow .amrain:not(.bare){left:6px;bottom:6px;width:calc(100% - 12px);padding:8px 10px 6px}
  .sgam.narrow .amtop{flex-wrap:nowrap}.sgam.narrow .amsaid{flex:1 1 0;margin-bottom:2px}.sgam.narrow .amsaid b{font-size:max(16px,var(--sg-fs))}.sgam:is(.narrow,.short) .amrain:not(.bare) .amsource{flex:none;width:44px;padding:0;margin:-6px -6px 0 0}.sgam:is(.narrow,.short) .amrain:not(.bare) .amsource span{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}.sgam:is(.narrow,.short) .amrain:not(.bare) .amsource svg{display:block}.sgam.narrow .amtimes{height:calc(38px + var(--am-clock))}.sgam.narrow .ambars{bottom:calc(4px + var(--am-clock))}.sgam.narrow .ambars .l3{height:32px}.sgam.narrow .ambars .l2{height:22px}.sgam.narrow .ambars .l1{height:12px}
  .sgam.short .amrain{width:min(620px,calc(100% - 230px))}.sgam.short .amtop{flex-wrap:nowrap}
  .sgam .amrain.bare{width:auto;padding:4px 8px}.sgam .amrain.bare .amsaid{display:none}.sgam .amrain.bare .amsource{margin:0}
  .sgam .amsaid{margin:0 0 6px;flex:1 1 180px;line-height:1.3}.sgam .amsaid b{display:block;font-size:var(--sg-fs-l,18px);font-weight:600}.sgam .amsaid span{font-size:var(--sg-fs-s);color:var(--sg-text-2,var(--sg-text))}
  .sgam .amtimes{position:relative;height:calc(46px + var(--am-clock));touch-action:none;cursor:pointer;border-radius:8px}.sgam .amtimes[hidden]{display:none}.sgam .amtimes:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:3px}
  .sgam .ambars{position:absolute;inset:0 0 calc(6px + var(--am-clock));display:flex;align-items:flex-end;gap:2px}.sgam .ambars i{flex:1;height:3px;border-radius:2px;box-sizing:border-box;background:var(--sg-text-3)}
  .sgam .ambars .l1{height:14px;background:var(--am1)}.sgam .ambars .l2{height:26px;background:var(--am2)}.sgam .ambars .l3{height:40px;background:var(--am3)}.sgam .ambars .lx{background:none}
  .sgam .ambars .maybe{background:none;border:1.5px dashed var(--sg-text-3);border-bottom-style:solid}.sgam .ambars .l0.maybe{border-width:0 0 1.5px;border-bottom-style:dashed}.sgam .ambars .l1.maybe,.sgam .ambars .l2.maybe,.sgam .ambars .l3.maybe{border-color:var(--am2)}
  .sgam .amhand{position:absolute;top:0;bottom:calc(4px + var(--am-clock));width:3px;margin-left:-1.5px;border-radius:2px;background:var(--sg-text);pointer-events:none}.sgam .amhand::after{content:"";position:absolute;left:-5px;bottom:-6px;width:13px;height:13px;border-radius:50%;background:var(--sg-text)}
  .sgam .amclock{position:absolute;inset:auto 0 0;height:var(--am-clock);font-size:var(--sg-fs-s);line-height:var(--am-clock);color:var(--sg-text-3);pointer-events:none}.sgam .amclock span{position:absolute;transform:translateX(-50%);white-space:nowrap}.sgam .amclock .chosen{color:var(--sg-text);font-weight:600}
`;
const rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));

export const NAMES = { smhi: "SMHI", opera: "EUMETNET OPERA", mrms: "NOAA MRMS", rainviewer: "RainViewer" }, KEY = "sg_area_map";
/** Where the rain comes from, in a few words. */
export const sourceSaid = (s) => (s?.choice === "off" ? say("Rain radar: off") : !s?.source ? say("Rain radar: none here") : s.choice === "auto" || !s.choice ? say("Source: automatic, {a}", { a: NAMES[s.source] }) : say("Source: {a}", { a: NAMES[s.source] }));

/** The square of three by three tiles around the home on one level, in world numbers. */
export function squareOf(home, z) { const n = 2 ** z; return { x: (Math.floor(((home.x % 1) + 1) % 1 * n) - 1) / n + Math.floor(home.x), y: (Math.floor(home.y * n) - 1) / n, size: 3 / n }; }
/** The finest level whose square covers what is seen. Its edge is never in sight. */
export function levelFor(home, v, w, h) {
  const l = v.x - w / 2 / v.s, r = v.x + w / 2 / v.s, t = v.y - h / 2 / v.s, b = v.y + h / 2 / v.s;
  return LEVELS.find((z) => { const q = squareOf(home, z); return l >= q.x && t >= q.y && r <= q.x + q.size && b <= q.y + q.size; }) ?? 3;
}
/** Which picture shows a time, and how many minutes it has to be moved on. frames: [[seconds, …]] with the oldest first. */
export function pictureAt(frames, t) {
  if (!frames.length) return null; const last = frames.at(-1); if (t > last[0]) return { i: frames.length - 1, on: (t - last[0]) / 60 };
  let i = 0; for (let j = 1; j < frames.length; j++) if (Math.abs(frames[j][0] - t) <= Math.abs(frames[i][0] - t)) i = j;
  return { i, on: 0 };
}
/** How much of its colour the rain has when one square of the radar is so many pixels wide. Near home one square can fill the screen: the streets are seen through it. */
export const rainOver = (px) => 1 - 0.55 * Math.min(1, Math.max(0, Math.log2(px / 8) / 3));
/** The bars: every five minutes from half an hour back to an hour ahead, [{ t, level, sure }]. level null: not known. */
export function barsOf(said, now) {
  const mid = Math.floor(now / STEP) * STEP, all = said?.rain || [], found = [];
  for (let t = mid - BACK; t <= mid + AHEAD; t += STEP) {
    const near = all.reduce((a, p) => (Math.abs(p[0] - t) < Math.abs((a?.[0] ?? -1e12) - t) ? p : a), null);
    found.push({ t, level: near && Math.abs(near[0] - t) <= STEP * 1.5 ? near[1] : null, sure: t <= now + (said?.sure_minutes || 30) * 60 });
  }
  return found;
}

/** One picture as two canvases: the rain, and stripes where no radar sees. Heavy rain has dots too, so that it is not only a colour. */
function paint(cells, n, colours, stripe, near) {
  const make = size => { const canvas = document.createElement("canvas"); canvas.width = canvas.height = size; return canvas; };
  let rain = null;
  if (cells.includes(1) || cells.includes(2) || cells.includes(3)) {
    rain = make(2*n); const a = rain.getContext("2d"), image = a.createImageData(2*n, 2*n);
    rainPixels(cells, n, colours.map(rgb), image.data, near);
    a.putImageData(image, 0, 0);
  }
  if (!cells.includes(NONE)) return { rain, none: null };
  const none = make(n), b = none.getContext("2d"), missing = b.createImageData(n,n), S = rgb(stripe);
  for (let i=0; i<n*n; i++) if (cells[i]===NONE && (i%n + Math.floor(i/n))%9 < 2) {
    const o = 4*i;
    missing.data[o]=S[0]; missing.data[o+1]=S[1]; missing.data[o+2]=S[2]; missing.data[o+3]=150;
  }
  b.putImageData(missing,0,0);
  return { rain, none };
}
async function cellsOf(text) {
  const bytes = Uint8Array.from(atob(text), (c) => c.charCodeAt(0)), im = await createImageBitmap(new Blob([bytes], { type: "image/png" }), { colorSpaceConversion: "none" }), c = document.createElement("canvas"); c.width = c.height = im.width;
  const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(im, 0, 0); im.close(); const d = g.getImageData(0, 0, c.width, c.width).data, out = new Uint8Array(c.width * c.width);
  for (let i = 0; i < out.length; i++) out[i] = Math.round(d[i * 4] / 50); return { cells: out, n: c.width };
}

export class AreaRain {
  /** map: the AreaMap it is drawn on. redraw(): asks the map to draw. */
  constructor(k, home, redraw) { this.k = k; this.sky = new AreaSky(k, () => { if (this.on) { this.show(); redraw(); } }); this.home = home; this.redraw = redraw; this.levels = {}; this.said = null; this.t = null; }
  get now() { return Date.now() / 1000; }
  async start() {
    if (this.on) return; this.on = true; this.expanded = false; this.t = null; const again = () => { if (this.on && !document.hidden) this.fetch(); }; this.timer = setInterval(again, EVERY); this.sky.start(); this.show(); this.fetch();
  }
  stop() { this.on = false; this.request = null; this.said = null; this.held = false; this.sky.stop(); clearInterval(this.timer); this.levels = {}; }   // the pictures are large: the map asks again next time
  async fetch() {
    const token = this.request = {};
    try {
      const said = await command(this.k._hass, "area_rain_home");
      if (!this.on || token !== this.request) return;
      this.said = said; this.lost = false;
    } catch (e) { if (token !== this.request) return; this.lost = true; }   // a Home Assistant that has not restarted since the update has no radar
    if (!this.on) return; this.show(); if (this.z) this.need(this.z, true);
  }
  async need(z, again) {
    const l = (this.levels[z] ||= { frames: [], drawn: new Map() }); if (l.busy || (l.asked && !again) || !this.said?.source) return; l.busy = l.asked = true;
    try {
      const r = await command(this.k._hass, "area_rain", { z }); if (!this.on || this.levels[z] !== l) return; const old = new Map(l.frames.map((f) => [f[0], f[1]]));
      const frames = []; for (const [t, text] of r.frames || []) {
        if (!this.on || this.levels[z] !== l) return;
        frames.push([t, old.get(t) || (await cellsOf(text))]);
      }
      if (!this.on || this.levels[z] !== l) return;
      l.frames = frames; l.move = r.move; l.credit = r.credit; for (const t of l.drawn.keys()) if (!frames.some((f) => f[0] === t)) l.drawn.delete(t);
    } catch (e) { l.asked = false; } finally { l.busy = false; }
    if (this.on) { this.redraw(); this.show(); }
  }
  colours(day, stripe) { const key = `${day}${stripe}`; if (key !== this.key) { this.key = key; this.C = day ? DAY : NIGHT; this.stripe = stripe; this.C.forEach((c, i) => this.el?.style.setProperty(`--am${i + 1}`, c)); for (const l of Object.values(this.levels)) l.drawn.clear(); } }
  draw(c, v, w, h, dpr) {
    const z = levelFor(this.home, v, w, h); if (z !== this.z) { this.z = z; this.show(); } this.need(z);
    const l = this.levels[z]?.frames.length ? this.levels[z] : Object.values(this.levels).find((q) => q.frames.length); if (!l) return;
    const own = Number(Object.keys(this.levels).find((q) => this.levels[q] === l)), at = pictureAt(l.frames, this.t ?? this.now), [time, { cells, n }] = l.frames[at.i];
    const size = squareOf(this.home, own).size * v.s * dpr, px = size / n / dpr, near = px > 5; if (near !== l.near) { l.near = near; l.drawn.clear(); }
    let p = l.drawn.get(time); if (!p) {
      if (l.drawn.size >= 2) l.drawn.delete(l.drawn.keys().next().value);
      l.drawn.set(time, (p = paint(cells, n, this.C, this.stripe, near)));
    }
    const q = squareOf(this.home, own), x = ((q.x - v.x) * v.s + w / 2) * dpr, y = ((q.y - v.y) * v.s + h / 2) * dpr, on = this.t === null ? 0 : Math.min(60, at.on), dx = (l.move?.[0] || 0) * on * size / n, dy = (l.move?.[1] || 0) * on * size / n;
    c.setTransform(1, 0, 0, 1, 0, 0); c.imageSmoothingEnabled = true; if (p.none) c.drawImage(p.none, x, y, size, size);
    c.imageSmoothingEnabled = near; c.globalAlpha = (on > 30 ? 0.5 : 1) * rainOver(px); if (p.rain) c.drawImage(p.rain, x + dx, y + dy, size, size); c.globalAlpha = 1; c.imageSmoothingEnabled = true;
  }

  // ---- the sentence and the times ----
  build(el, changed) {
    this.changed = changed; this.el = el; el.className = "amrain"; el.innerHTML = `<div class="amtop"><p class="amsaid" role="status"><b></b><span></span></p><button type="button" class="amsource" aria-haspopup="dialog" hidden>${icon("slider")}<span>${say("Rain radar: off")}</span></button></div><div class="amtimes" role="slider" tabindex="0" aria-label="${say("Rain at home. Choose a time")}" aria-valuemin="0" aria-valuemax="0" aria-valuenow="0"><div class="ambars"></div><i class="amhand"></i><div class="amclock" aria-hidden="true"></div></div>`; el.hidden = true;
    this.fold = document.createElement("button");
    this.fold.type = "button"; this.fold.setAttribute("aria-label", say("Show details")); this.fold.className = "amfold"; this.fold.hidden = true;
    el.prepend(this.fold);
    this.fold.addEventListener("click", () => { this.expanded = !this.expanded; this.show(); });
    this.pickEl = el.querySelector(".amsource"); this.pickEl.addEventListener("click", () => this.pick());
    const s = (this.strip = el.querySelector(".amtimes"));
    const pick = (e) => { const r = s.getBoundingClientRect(), n = this.bars.length; this.choose(Math.max(0, Math.min(n - 1, Math.floor((e.clientX - r.left) / r.width * n)))); };
    s.addEventListener("pointerdown", (e) => { if (e.button) return; try { s.setPointerCapture(e.pointerId); } catch (x) { /* the finger is already gone */ } this.held = true; pick(e); }); s.addEventListener("pointermove", (e) => this.held && pick(e));
    for (const n of ["pointerup", "pointercancel"]) s.addEventListener(n, () => (this.held = false));
    s.addEventListener("keydown", (e) => { const n = this.bars?.length; if (!n) return; const i = this.index(), to = { ArrowLeft: i - 1, ArrowDown: i - 1, ArrowRight: i + 1, ArrowUp: i + 1, PageDown: i - 3, PageUp: i + 3, Home: 0, End: n - 1 }[e.key]; if (to === undefined) return; e.preventDefault(); e.stopPropagation(); this.choose(Math.max(0, Math.min(n - 1, to))); });
  }
  /** Another source. RainViewer is told which map tiles are looked at and is for private use only, so nobody gets it without having said yes to that. */
  async pick() {
    const k = this.k, now = this.said?.choice || "auto", mark = (id, text) => ({ id, text: id === now ? say("{a} (chosen)", { a: text }) : text });
    const id = await ask(k, { title: say("Where should the rain come from?"), text: say("Automatic takes SMHI in Sweden, EUMETNET OPERA in the rest of Europe and NOAA MRMS in the United States. They are not told where you live. In the Nordic countries MET Norway says when it will rain, and is told where you live to about a kilometre. RainViewer covers most of the world, but only for private use, and it is told roughly where the home is.") + `\n\n${say("Aircraft")}: ${needText(k._hass, "aircraft")}\n${say("Lightning")}: ${needText(k._hass, "lightning")}`,
      choice: [mark("auto", say("Automatic")), ...Object.entries(NAMES).map(([i, n]) => mark(i, n)), mark("off", say("No rain radar")), { id: "", text: say("Cancel") }], standard: "" });
    if (!id || id === now) return;
    try { const D = await import("../datasource.js"); await D.readAndWrite(D.haSource(() => k._hass, ""), KEY, (v) => ({ ...v, radar: id })); }
    catch (e) { k._message?.(say("The choice could not be saved. Try again.")); return; }
    this.levels = {}; this.z = 0; this.t = null; await this.fetch(); this.redraw();
  }
  index() { const t = this.t ?? this.now; return this.bars.reduce((a, b, i) => (b.t <= t ? i : a), 0); }
  choose(i) { const b = this.bars[i]; this.t = this.now - b.t >= 0 && this.now - b.t < STEP ? null : b.t; this.mark(); this.redraw(); }
  show() {
    if (!this.el) return; const s = this.said, h = this.k._hass, may = !h.demo && !!this.k.isAdmin?.(), none = !s?.source, waits = !s && this.on && !this.lost; this.el.hidden = !waits && (!s || (none && !may)); if (this.el.hidden) return this.changed?.();
    this.fold.hidden = true; this.el.classList.remove("compact");
    if (waits) { this.pickEl.hidden = this.strip.hidden = true; this.el.classList.remove("bare"); this.el.querySelector("b").textContent = say("Fetching the rain radar …"); this.el.querySelector("span").textContent = ""; return this.changed?.(); }
    this.pickEl.hidden = !may; if (may && this.pickEl.title !== sourceSaid(s)) this.pickEl.lastChild.textContent = this.pickEl.title = sourceSaid(s); this.el.classList.toggle("bare", none);
    if (none) { this.strip.hidden = true; for (const e of this.el.querySelectorAll(".amsaid>*")) e.textContent = ""; return this.changed?.(); }
    const w = words(h, s, this.now, this.kind());
    const near = thunder(h, s, this.now) || this.sky.flashes.some(([t,lat,lon]) =>
      this.now-t >= 0 && this.now-t <= 1200 && farAndWay({lat:(h.areaPlace || h.config).latitude,lon:(h.areaPlace || h.config).longitude},{lat,lon}).far <= 30000);
    const air = this.sky?.said?.(), flash = flashSaid(h, this.sky?.flashes || [], this.now);
    const compact = compactWeather(w,near,this.expanded,this.t != null || this.held || this.strip.matches(":focus"));
    this.fold.hidden = !compactWeather(w,near,false,this.t != null || this.held);
    this.fold.setAttribute("aria-expanded", String(!compact));
    this.el.classList.toggle("compact",compact);
    const summary = [say("Dry at home"),flash.replace(/\.$/, ""),air].filter(Boolean).join(" · ");
    this.fold.textContent = compact ? summary + " ▾" : say("Hide details");
    this.fold.setAttribute("aria-label",compact ? summary + ". " + say("Show details") : say("Hide details"));
    this.el.querySelector("b").textContent = [near && say("Thunder close by"),w?.head].filter(Boolean).join(" · ");
    this.el.querySelector("span").textContent = [flash,w?.more,air].filter(Boolean).join(" ");
    this.strip.hidden = compact || !!w?.down;
    if (this.strip.hidden) return this.changed?.();
    this.bars = barsOf(s, this.now); const box = this.el.querySelector(".ambars");
    box.replaceChildren(...this.bars.map((b) => { const e = document.createElement("i"); e.className = `l${b.level ?? "x"}${b.sure ? "" : " maybe"}`; return e; }));
    this.strip.setAttribute("aria-valuemin", "0"); this.strip.setAttribute("aria-valuemax", String(this.bars.length - 1)); this.mark(); this.changed?.();
  }
  mark() {
    if (!this.bars?.length) return; const i = this.index(), b = this.bars[i], n = this.bars.length, h = this.k._hass, time = this.t === null ? say("Now") : hhmm(h, b.t * 1000);
    this.el.querySelector(".amhand").style.left = `${(i + 0.5) / n * 100}%`;
    const c = this.el.querySelector(".amclock"); c.replaceChildren(...[[0, hhmm(h, this.bars[0].t * 1000)], [i, time], [n - 1, hhmm(h, this.bars[n - 1].t * 1000)]].filter(([j], q) => q === 1 || Math.abs(j - i) > n * 0.2).map(([j, s]) => { const e = document.createElement("span"); e.textContent = s; e.style.left = `${(j + 0.5) / n * 100}%`; e.style.transform = `translateX(${-Math.round((j + 0.5) / n * 100)}%)`; if (j === i) e.className = "chosen"; return e; }));
    const what = b.level === null ? say("Not known") : strength(b.level, this.kind()); this.strip.setAttribute("aria-valuenow", String(i)); this.strip.setAttribute("aria-valuetext", `${time}, ${what}${b.sure ? "" : `, ${say("uncertain")}`}`);
  }
  kind() { return snowing(this.k._hass) ? "snow" : "rain"; }
  credit() { return [...new Set([this.levels[this.z]?.credit || this.said?.credit, this.said?.ahead === "met" ? "MET Norway" : "", this.sky.credit()].filter(Boolean))].join(", "); }
}
