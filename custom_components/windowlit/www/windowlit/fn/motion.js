









import { say } from "./lang.js";
import { PLACES, named } from "./name-words.js";
const HALL = named(PLACES.hall);
const D2 = ':host([data-design="2"])';
export const MOTION_CSS = `
  ${D2} .sgror-skel{position:absolute;inset:0;z-index:4;display:grid;place-items:center;background:var(--sg-yta-0);pointer-events:none;opacity:1;transition:opacity var(--ror-ut,300ms) var(--sg-ease-ut)}
  ${D2} .sgror-skel.ut{opacity:0}
  ${D2} .ram.sgror-laddar .med{z-index:5}   
  ${D2} .sgror-skel svg{width:min(62%,440px);height:auto;max-height:70%;overflow:visible}
  ${D2} .sgror-skel rect,${D2} .sgror-skel path{fill:none;stroke:var(--sg-text-3);stroke-width:1.25;vector-effect:non-scaling-stroke;stroke-linejoin:round;opacity:.7}
  @media (prefers-reduced-motion:no-preference){
    ${D2} .sgror-skel rect,${D2} .sgror-skel path{stroke-dasharray:1;stroke-dashoffset:1;animation:sgror-rita 900ms var(--sg-ease-ut) forwards;animation-delay:calc(var(--i,0) * 35ms)}
    ${D2} .sgkvitto{transition:opacity var(--sg-t-mellan) var(--sg-ease-ut),translate var(--sg-t-mellan) var(--sg-ease-ut),visibility 0s}
    ${D2} .sgkvitto.tom{opacity:0;translate:0 10px;transition:opacity var(--sg-t-snabb) linear,translate var(--sg-t-snabb) linear,visibility 0s var(--sg-t-snabb)}
    ${D2} .panel:not([hidden]){transition:opacity var(--sg-t-mellan) var(--sg-ease-ut),translate var(--sg-t-mellan) var(--sg-ease-ut)}
    @starting-style{${D2} .panel:not([hidden]){opacity:0;translate:0 8px}}
  }
  @keyframes sgror-rita{to{stroke-dashoffset:0}}
  @media (prefers-reduced-motion:reduce){
    ${D2} .sgkvitto{transition:opacity 150ms linear,visibility 0s}
    ${D2} .sgkvitto.tom{opacity:0;transition:opacity 150ms linear,visibility 0s 150ms}
    ${D2} .panel:not([hidden]){transition:opacity 150ms linear}
    @starting-style{${D2} .panel:not([hidden]){opacity:0}}
  }
  ${D2} .sglan-inre>section:not([hidden]){transition:opacity var(--sg-t-snabb) linear}
  @starting-style{${D2} .sglan-inre>section:not([hidden]){opacity:0}}
`;


export const easeOut = (t) => 1 - Math.pow(1 - t, 4);
export const CAMERA_MS = 600;

const KEY = "sg_skelett", DAY = "sg_vaknat", SHOWN = "sg_first_lights";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const today = () => new Date().toISOString().slice(0, 10);
const read = (n) => { try { return localStorage.getItem(n); } catch (e) { return null; } };
const write = (n, v) => { try { localStorage.setItem(n, v); } catch (e) {   } };

const HOUSE = [[10, 40, 80, 50]], ROOF = "M6 42 L50 12 L94 42";

export class Motion {
  constructor(k) { this.k = k; this.isDark = new Set(); this.run = 0; }
  reduced() { return this.k._withoutMotion(); }


  skeleton() {
    const frame = this.k._frame_el; if (!frame || this.el) return;
    let cells = null;
    try { cells = JSON.parse(read(KEY) || "null"); } catch (e) { cells = null; }
    const r = Array.isArray(cells) && cells.length ? cells.slice(0, 60) : HOUSE;
    const ns = "http://www.w3.org/2000/svg", svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 100 100"); svg.setAttribute("preserveAspectRatio", "xMidYMid meet");
    r.forEach((q, i) => {
      const e = document.createElementNS(ns, "rect");
      e.setAttribute("x", q[0]); e.setAttribute("y", q[1]); e.setAttribute("width", Math.max(0.5, q[2])); e.setAttribute("height", Math.max(0.5, q[3]));
      e.setAttribute("pathLength", "1"); e.style.setProperty("--i", Math.min(i, 20)); svg.appendChild(e);
    });
    if (r === HOUSE) { const p = document.createElementNS(ns, "path"); p.setAttribute("d", ROOF); p.setAttribute("pathLength", "1"); svg.appendChild(p); }
    const el = (this.el = document.createElement("div")); el.className = "sgror-skel"; el.setAttribute("aria-hidden", "true");
    el.appendChild(svg); frame.appendChild(el); frame.classList.add("sgror-laddar");
    setTimeout(() => { if (this.el === el) this.takeAway(); }, 15000);
  }


  async wakeUp() {
    const k = this.k, id = ++this.run;
    this.remembersPlan();
    const first = read(DAY) !== today(), calm = this.reduced(); write(DAY, today());
    const show = !calm && this.isExample() && !read(SHOWN) ? await this.example() : null; if (id !== this.run) return;
    const order = show ? show.order : !first || calm ? [] : this.turnOnOrder().map((e) => [e]);
    for (const l of order) for (const e of l) this.isDark.add(e);
    if (order.length) { try { k._apply(); } catch (e) {   } }
    const el = this.el;
    if (el) {
      el.style.setProperty("--ror-ut", (calm ? 150 : first ? 500 : 300) + "ms");
      el.classList.add("ut"); k._drawNow();
      setTimeout(() => { if (this.el === el) this.takeAway(); else el.remove(); }, (calm ? 150 : 500) + 80);
    }
    if (!order.length) return;
    const all = () => { if (id === this.run) this.run++; if (this.isDark.size) { this.isDark.clear(); try { k._apply(); k._drawNow(); } catch (x) { console.warn("sg-hus-3d: the lights at the start", x); } } };
    k.addEventListener("pointerdown", all, { once: true, capture: true });   // nobody waits for the lights
    try { await this.light(order, id, show ? show.before : 350, show ? show.step : Math.max(45, Math.min(140, 700 / order.length))); } finally { k.removeEventListener("pointerdown", all, { capture: true }); }
  }
  async light(order, id, before, step) {
    const k = this.k, start = performance.now(); await wait(before);
    for (let n = 0; n < order.length;) {
      if (id !== this.run) return;
      const due = Math.floor((performance.now() - start - before) / step) + 1;   // a slow screen takes several at a time and is done as soon as a quick one
      do for (const e of order[n]) this.isDark.delete(e); while (++n < Math.min(due, order.length));
      try { k._apply(); k._drawNow(); } catch (x) { this.isDark.clear(); return; }
      if (n < order.length) await wait(step);
    }
  }
  isExample() { return !!(this.k._data?.exampleHouse || this.k._demohus?.()); }
  /** The lights of an example home the first time it is seen on this screen, or null: fn/first-lights.js. */
  async example() {
    const m = await Promise.race([import("./first-lights.js"), wait(600)]).catch(() => null); if (!m) return null;   // nobody waits for it
    write(SHOWN, "1"); const show = m.firstLights(this.k); return show.order.length ? show : null;
  }
  turnOnOrder() {
    const k = this.k, st = (k._hass && k._hass.states) || {}, G = k._glowL || [];
    const ents = [...new Set([...G.map((g) => g.ent), ...(k._data?.roomGroups || []).flatMap((g) => g.light || [])])].filter((e) => k._on(e));
    const time = (e) => Date.parse((st[e] || {}).last_changed || "") || 0;
    return ents.sort((a, b) => time(a) - time(b)).slice(0, 40);
  }
  remembersPlan() {
    const R = (this.k._room || []).filter((r) => r.box); if (!R.length) return;
    let x1 = 1e9, z1 = 1e9, x2 = -1e9, z2 = -1e9;
    for (const r of R) { x1 = Math.min(x1, r.box[0]); z1 = Math.min(z1, r.box[1]); x2 = Math.max(x2, r.box[2]); z2 = Math.max(z2, r.box[3]); }
    const s = 100 / Math.max(x2 - x1, z2 - z1, 0.1), dx = (100 - (x2 - x1) * s) / 2, dz = (100 - (z2 - z1) * s) / 2, avr = (v) => Math.round(v * 10) / 10;
    const cells = R.slice(0, 60).map((r) => [avr(dx + (r.box[0] - x1) * s), avr(dz + (r.box[1] - z1) * s), avr((r.box[2] - r.box[0]) * s), avr((r.box[3] - r.box[1]) * s)]);
    write(KEY, JSON.stringify(cells));
  }


  middle(g) {
    let x1 = 1e9, z1 = 1e9, x2 = -1e9, z2 = -1e9;
    for (const r of this.k._room || []) if ((g.room || []).includes(r.id)) { x1 = Math.min(x1, r.box[0]); z1 = Math.min(z1, r.box[1]); x2 = Math.max(x2, r.box[2]); z2 = Math.max(z2, r.box[3]); }
    return x1 > x2 ? null : [(x1 + x2) / 2, (z1 + z2) / 2];
  }
  door(isLit) {
    const k = this.k, alla = [...((k._data && k._data.roomGroups) || []), ...isLit.map((x) => x.g)];
    const h = alla.find((g) => /hall|entr[eé]|farstu|vindfång/i.test(g.nameLabel || "")) || alla.find((g) => HALL(g.nameLabel)), m = h && this.middle(h);
    if (m) return m;
    const ps = isLit.map((x) => this.middle(x.g)).filter(Boolean);
    return ps.length ? [ps.reduce((a, p) => a + p[0], 0) / ps.length, ps.reduce((a, p) => a + p[1], 0) / ps.length] : [0, 0];
  }
  async turnOffEverything(isLit, s) {
    const k = this.k, alla = isLit.flatMap((x) => x.p);
    if (!alla.length || !s) return;
    if (this.reduced() || isLit.length < 2 || s.timeTravel() || (k._fn && k._fn.only())) return s.assign(alla, false, { nameLabel: "Whole house", undo: true });
    const d = this.door(isLit), spacing = (g) => { const m = this.middle(g); return m ? Math.hypot(m[0] - d[0], m[1] - d[1]) : 0; };
    const word = [...isLit].sort((a, b) => spacing(b.g) - spacing(a.g));
    const before = new Map(alla.filter((e) => s.turnedOn(e)).map((e) => [e, s.remembers(e)]));
    const id = ++this.run, step = Math.min(420, 1600 / (word.length - 1));
    let remaining = before.size;
    for (let i = 0; i < word.length; i++) {
      if (i) await wait(step);
      if (id !== this.run || !k.isConnected) return;
      const x = word[i], n = x.p.filter((e) => before.has(e)).length;
      s.assign(x.p, false, {});
      remaining = Math.max(0, remaining - n);
      if (i < word.length - 1) s.receipt(say("Turning off {a} · {n} still on", { a: x.g.nameLabel, n: remaining }), { silent: true });
    }
    const undo = () => s.assign([...before.keys()], true, { nameLabel: "The whole house (undone)", receipt: true, extra: Object.fromEntries(before) });
    s.receipt("All off", { undo });
  }

  takeAway() { if (this.el) { this.el.remove(); this.el = null; } if (this.k._frame_el) this.k._frame_el.classList.remove("sgror-laddar"); }
  tidy() { this.run++; this.isDark.clear(); this.takeAway(); }
}
