/* The layer "Aircraft": the aircraft that fly past, drawn round the house in the direction and at the height above the horizon where they are seen from the home, with the course they have and a thin line where they were.
   They come from a sensor that Home Assistant already has (fn/aircraft-data.js). Nothing is fetched from the internet and nothing about the home is sent. The file is fetched when the layer is chosen.
   All of them are one mesh and one draw call. Between two reports they go on along their course. With reduced motion they only move when the sensor says something new, and with low picture quality there are none.
   The signs are buttons in the page, in the 3D view and in the screensaver, so they cost no draw call and are the same list in words for a screen reader. */
import { THREE, direction, esc, release, styleEl } from "../overview.js";
import { offline } from "./control.js";
import { listsOf } from "./home-lists.js";
import { t } from "./lang.js";
import { penOf } from "./network-visual.js";
import { Aircraft, MOST, SOURCES, facts, homeAt, madeUp, numbers, route, sentence, title } from "./aircraft-data.js";

const PARTS = 12, QUICK_MS = 250, SMALL_MS = 500, SLOW_MS = 2000, CALM_MS = 5000, WORDS_MS = 10e3, EXAMPLE_MS = 20e3, STEP_PX = 1.5, TOUCH = 48;
const LIGHT = [0.97, 0.95, 0.9], DARK = [0.09, 0.08, 0.07];   // a light body with a dark edge is seen in front of a light and a dark sky

// ---------- the figure ----------
/* Seen from above and from the side, 1 long: [forward, out]. The two stand crosswise, so that it is an aircraft from every angle. */
const BODY = [[0.5, 0], [0.4, 0.045], [-0.36, 0.045], [-0.5, 0.012], [-0.5, -0.012], [-0.36, -0.045], [0.4, -0.045]];
const WING = [[0.15, 0.03], [-0.07, 0.03], [-0.2, 0.48], [-0.12, 0.48]], TAIL = [[-0.35, 0.02], [-0.46, 0.02], [-0.53, 0.19], [-0.47, 0.19]], FIN = [[-0.3, 0.02], [-0.47, 0.02], [-0.55, 0.21], [-0.48, 0.21]];
const across = (l) => l.map(([a, b]) => [a, -b]).reverse();
/** The same corners pushed out by g, for the edge. */
function wider(l, g) {
  const c = l.reduce((s, p) => [s[0] + p[0] / l.length, s[1] + p[1] / l.length], [0, 0]), side = (a, b) => { const x = b[1] - a[1], y = a[0] - b[0], n = Math.hypot(x, y) || 1, s = (a[0] - c[0]) * x + (a[1] - c[1]) * y < 0 ? -1 : 1; return [s * x / n, s * y / n]; };
  return l.map((p, i) => { const a = side(l[(i || l.length) - 1], p), b = side(p, l[(i + 1) % l.length]), x = a[0] + b[0], y = a[1] + b[1], n = Math.max(0.5, (x * x + y * y) / 2); return [p[0] + g * x / n, p[1] + g * y / n]; });
}
const fan = (l, flat) => l.slice(2).flatMap((_, i) => [l[0], l[i + 1], l[i + 2]]).map(([a, b]) => (flat ? [a, b, 0] : [a, 0, b]));
const figure = (g) => [[BODY, 1], [WING, 1], [across(WING), 1], [TAIL, 1], [across(TAIL), 1], [BODY, 0], [FIN, 0]].flatMap(([l, flat]) => fan(g ? wider(l, g) : l, flat));
const EDGE = figure(0.028), FILL = figure(0), ROOM = MOST * (EDGE.length + FILL.length + PARTS * 24);

/** Where the home is in the picture and how far out the aircraft are drawn, in metres: near enough to be in the same picture as the house. */
export function dome(k) {
  const l = ((k._data && k._data.room) || []).filter((r) => r.box), at = new THREE.Vector3(); if (!l.length) return { at, r: 16 };
  const x0 = Math.min(...l.map((r) => r.box[0])), z0 = Math.min(...l.map((r) => r.box[1])), x1 = Math.max(...l.map((r) => r.box[2])), z1 = Math.max(...l.map((r) => r.box[3])), top = Math.max(...l.map((r) => r.y || 0)) + 3;
  return { at: at.set((x0 + x1) / 2, top / 2, (z0 + z1) / 2), r: Math.max(13, 1.7 * Math.hypot(x1 - x0, z1 - z0, top) / 2) };
}
/** The point in the picture for a direction in the sky: az from north, elev above the horizon. */
export function point(k, D, v) { const [x, z] = direction(k, v.az), c = Math.cos(v.elev * Math.PI / 180); return new THREE.Vector3(x * c, Math.sin(v.elev * Math.PI / 180), z * c).multiplyScalar(D.r).add(D.at); }

/** Every aircraft in one mesh. */
class Fleet {
  constructor(k) { this.k = k; this.mesh = null; }
  build() {
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(ROOM * 3), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(ROOM * 4), 4).setUsage(THREE.DynamicDrawUsage));
    const m = (this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, fog: false, toneMapped: false, side: THREE.DoubleSide, forceSinglePass: true })));
    m.name = "vilo_aircraft"; m.frustumCulled = false; m.renderOrder = 21; m.raycast = () => {};   // vilo_: the screensaver neither fades nor hides it as a part of the neighbourhood
    this.k._scen.add(m);
  }
  /** list: from sky(), each with at (the point in the picture). */
  draw(list, D) {
    if (!list.length) return this.clear();
    if (this.mesh && this.mesh.parent !== this.k._scen) this.clear(); if (!this.mesh) this.build();
    const k = this.k, P = this.mesh.geometry.getAttribute("position"), C = this.mesh.geometry.getAttribute("color"), pen = penOf(k), dim = 1 - 0.3 * Math.max(0, Math.min(1, k._night || 0)), body = pen || LIGHT.map((v) => v * dim), up = new THREE.Vector3(0, 1, 0); let n = 0;
    const put = (p, c, a) => { P.setXYZ(n, p.x, p.y, p.z); C.setXYZW(n++, c[0], c[1], c[2], a); };
    const all = list.map((x) => ({ x, line: [x.at, ...x.trail.map((v) => point(k, D, v))] }));
    const band = (color, wide, part) => { for (const { x, line } of all) for (let i = 1; i < line.length; i++) {
      const a = line[i - 1], b = line[i], way = b.clone().sub(a); if (way.lengthSq() < 1e-8) continue;
      const s = way.clone().cross(up); if (s.lengthSq() < 1e-8) s.set(1, 0, 0); s.normalize(); const q = s.clone().cross(way).normalize(), A = x.strength * part * (1 - (i - 1) / PARTS), B = x.strength * part * (1 - i / PARTS);
      for (const w of [s, q]) { const o = w.clone().multiplyScalar(wide), p = [a.clone().add(o), a.clone().sub(o), b.clone().add(o), b.clone().sub(o)]; for (const j of [0, 1, 2, 2, 1, 3]) put(p[j], color, j < 2 ? A : B); }
    } };
    const shape = (l, color) => { for (const { x } of all) {
      const [fx, fz] = direction(k, x.o.course), size = D.r * 0.16 * (1.15 - 0.45 * Math.min(1, x.far / 60e3));   // a little smaller far away
      for (const [f, o, u] of l) put(new THREE.Vector3(x.at.x + size * (f * fx - o * fz), x.at.y + size * u, x.at.z + size * (f * fz + o * fx)), color, x.strength);
    } };
    if (!pen) band(DARK, D.r * 0.0045, 0.6); band(body, D.r * 0.002, 0.9); if (!pen) shape(EDGE, DARK); shape(FILL, body);
    this.mesh.geometry.setDrawRange(0, n); P.needsUpdate = C.needsUpdate = true;
  }
  clear() { if (this.mesh) release(this.mesh); this.mesh = null; }
}

// ---------- the signs ----------
const CSS = `
  .sgfly{position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:1;margin:0;padding:0;list-style:none}
  .vilo>.sgfly{z-index:0}
  .sgfly li{display:contents}
  .sgfly button{position:absolute;left:0;top:0;width:${TOUCH}px;height:${TOUCH}px;margin:0;padding:0;border:0;border-radius:50%;background:none;color:var(--sg-text);font:inherit;cursor:pointer;pointer-events:auto;transition:none}
  .sgfly button.away:not(:focus-visible){opacity:0;pointer-events:none}
  .sgfly button:focus-visible{outline:2px solid var(--sg-fokus);outline-offset:-2px;z-index:2}
  .sgfly button:hover{z-index:2}
  .sgfly button>span{display:none;position:absolute;left:50%;top:${TOUCH - 6}px;transform:translateX(calc(-50% + var(--dx,0px)));width:max-content;max-width:min(20em,70vw);overflow-wrap:anywhere;text-align:center;padding:3px 8px;border-radius:var(--sg-r-stor,14px);background:var(--sg-yta-panel);border:1px solid var(--sg-kant-yta);font-size:max(13px,var(--sg-fs-s));line-height:1.25}
  .sgfly button.over>span{top:auto;bottom:${TOUCH - 6}px}
  .sgfly button.sign>span,.sgfly button:hover>span,.sgfly button:focus-visible>span{display:block}
  .sgfly b{display:block;font-weight:var(--sg-vikt-halv,600)}
  .sgfly small{display:block;font-size:inherit;color:var(--sg-text-2)}
  .sgfly .to{display:none}
  .sgfly button.edge .to{display:block;position:absolute;left:10px;top:10px;width:28px;height:28px;box-sizing:border-box;padding:4px;border-radius:50%;background:var(--sg-yta-panel);border:1px solid var(--sg-kant-yta);transform:rotate(var(--way,0deg))}
  .sgfly button.edge small{display:none}
  .sgfly.narrow small+small,.sgfly small[hidden]{display:none}`;
const write = (e, text) => { if (e.textContent !== text) e.textContent = text; if (e.hidden !== !text) e.hidden = !text; };

const ARROW = '<svg class="to" aria-hidden="true" viewBox="0 0 24 24"><path d="M12 4l7 8h-4v8H9v-8H5z" fill="currentColor"/></svg>', EDGES = 2;   // how many outside the picture that are pointed out

class Signs {
  constructor(k, root, chosen) {
    this.k = k; this.by = new Map(); this.p = new THREE.Vector3(); this.taken = []; this.takenAt = -Infinity; this.wordsAt = -Infinity;
    this.style = styleEl(CSS); root.appendChild(this.style); this.el = document.createElement("ul"); this.el.className = "sgfly"; this.el.hidden = true; this.el.setAttribute("role", "list");
    this.el.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) chosen(b.dataset.key); });
  }
  stop() { this.el.remove(); this.style.remove(); this.by.clear(); }
  /** The same buttons as long as the same aircraft are there, so that the keyboard keeps its place. fresh: the sensor has said something. */
  show(list, h, fresh, now) {
    const k = this.k, keys = new Set(list.map((x) => x.o.key)), rest = !!k._rest?.idling, host = rest ? k._rest.el : k._frame_el; let lost = false;
    if (host && this.el.parentNode !== host) { if (rest) host.prepend(this.el); else k._canvas.after(this.el); this.takenAt = -Infinity; }   // the screensaver hides what lies beside its own layer, and a tap there wakes the screen
    for (const [key, s] of this.by) if (!keys.has(key)) { lost ||= k.shadowRoot?.activeElement === s.b; s.li.remove(); this.by.delete(key); }
    if (lost) k._canvas?.focus?.({ preventScroll: true });
    const words = fresh || now - this.wordsAt > WORDS_MS; if (words) this.wordsAt = now;
    for (const x of list) {
      let s = this.by.get(x.o.key); const first = !s;
      if (first) { const li = document.createElement("li"), b = document.createElement("button"), box = document.createElement("span"), l = ["b", "small", "small"].map((n) => document.createElement(n)); li.setAttribute("role", "listitem"); b.type = "button"; b.dataset.key = x.o.key; b.className = "away"; box.setAttribute("aria-hidden", "true"); box.append(...l); b.innerHTML = ARROW; b.append(box); li.append(b); this.el.append(li); this.by.set(x.o.key, s = { li, b, box, l }); }
      s.x = x; s.b.tabIndex = rest ? -1 : 0;
      if (first || words) { [title(h, x.o), route(h, x.o), numbers(h, x.o)].forEach((v, i) => write(s.l[i], v)); const all = sentence(h, x); if (s.said !== all) s.b.setAttribute("aria-label", (s.said = all)); s.w = 0; }
    }
    const name = t(h, "Aircraft above the home"); if (this.name !== name) this.el.setAttribute("aria-label", (this.name = name));
  }
  /** An aircraft outside the picture: an arrow at the edge nearest to it, with its name. v: where it is in the picture, projected. False when something else is there. */
  edge(s, v, W, H, taken, free) {
    const back = Math.abs(v.z) > 1 ? -1 : 1, vx = v.x * back * W, vy = -v.y * back * H, top = Math.max(0, ...this.taken.filter((q) => q[1] < 60 && q[3] < H / 3).map((q) => q[3])), half = TOUCH / 2, c = s.b.classList;
    if (!c.contains("edge")) { c.add("edge", "sign"); s.w = 0; } if (!s.w) { s.w = s.box.offsetWidth || 1; s.h = s.box.offsetHeight || 1; }
    const box = [half, top + half, W - half, H - half - s.h], mx = W / 2, my = (box[1] + box[3]) / 2; if (box[3] <= box[1]) return false;
    const k = Math.min(vx ? (vx > 0 ? box[2] - mx : mx - box[0]) / Math.abs(vx) : Infinity, vy ? (vy > 0 ? box[3] - my : my - box[1]) / Math.abs(vy) : Infinity); if (!Number.isFinite(k)) return false;
    const x = mx + vx * k, y = my + vy * k, dx = Math.max(4 + s.w / 2 - x, Math.min(0, W - 4 - s.w / 2 - x)), r = [Math.min(x - half, x + dx - s.w / 2), y - half, Math.max(x + half, x + dx + s.w / 2), y + half - 6 + s.h]; if (!free(r)) return false;
    taken.push(r); c.remove("away", "over"); s.b.style.setProperty("--dx", `${Math.round(dx)}px`); s.b.style.setProperty("--way", `${Math.round(Math.atan2(vx, -vy) * 180 / Math.PI)}deg`); s.b.style.transform = `translate(${Math.round(x - half)}px,${Math.round(y - half)}px)`; return true;
  }
  /** Puts the signs where the aircraft are in the picture. Two never lie over each other, and none over a button or the texts of the screensaver: then only the aircraft is there, and its sign comes when it is pointed at. */
  place(hide) {
    const k = this.k, f = k._frame_el; hide ||= !this.by.size; if (this.el.hidden !== hide) this.el.hidden = hide; if (hide || !f || !k._cam || !this.el.isConnected) return 0;
    const W = f.clientWidth, H = f.clientHeight, now = performance.now(); let most = 0; k._cam.updateMatrixWorld();
    if (now - this.takenAt > 1000) {
      this.takenAt = now; const R = f.getBoundingClientRect(); this.el.classList.toggle("narrow", W < 600);
      this.taken = [...k.shadowRoot.querySelectorAll(".topp button,.hem,.fnk,.tbk,.sgmerk,.sgvn button,.sgev button,.sgev li,.vilo-info,.vilo-kol")].map((q) => q.getBoundingClientRect()).filter((r) => r.width).map((r) => [r.left - R.left, r.top - R.top, r.right - R.left, r.bottom - R.top]);
    }
    const taken = [...this.taken], free = (r) => r[1] >= 0 && r[3] <= H && !taken.some((q) => r[0] < q[2] && r[2] > q[0] && r[1] < q[3] && r[3] > q[1]);
    const out = [];
    for (const s of [...this.by.values()].sort((a, b) => a.x.far - b.x.far)) {
      const v = this.p.copy(s.x.at).project(k._cam), x = (v.x + 1) / 2 * W, y = (1 - v.y) / 2 * H, away = !(Math.abs(v.z) <= 1 && x >= 0 && x <= W && y >= 0 && y <= H), c = s.b.classList;
      if (away) { out.push([s, v.clone()]); s.at = null; continue; } c.remove("away"); if (c.contains("edge")) { c.remove("edge"); s.w = 0; }
      if (s.at) most = Math.max(most, Math.hypot(x - s.at[0], y - s.at[1])); s.at = [x, y];
      if (!s.w) { c.add("sign"); s.w = s.box.offsetWidth || 1; s.h = s.box.offsetHeight || 1; }
      const dx = Math.max(4 + s.w / 2 - x, Math.min(0, W - 4 - s.w / 2 - x)), below = [x + dx - s.w / 2, y + TOUCH / 2 - 6, x + dx + s.w / 2, y + TOUCH / 2 - 6 + s.h], above = [below[0], y - TOUCH / 2 + 6 - s.h, below[2], y - TOUCH / 2 + 6];
      const r = free(below) ? below : free(above) ? above : null; if (r) taken.push(r);
      c.toggle("sign", !!r); c.toggle("over", r === above || (!r && below[3] > H)); s.b.style.setProperty("--dx", `${Math.round(dx)}px`); s.b.style.transform = `translate(${Math.round(x - TOUCH / 2)}px,${Math.round(y - TOUCH / 2)}px)`;
    }
    let left = k._rest?.idling ? 0 : EDGES;   // the screensaver stays calm
    for (const [s, v] of out) {
      if (left && this.edge(s, v, W, H, taken, free)) { left--; continue; }
      const c = s.b.classList; if (c.contains("edge")) { c.remove("edge"); s.w = 0; } c.add("away"); c.remove("sign", "over"); s.b.style.transform = `translate(8px,${Math.max(0, H - TOUCH - 60)}px)`; s.b.style.setProperty("--dx", "0px");   // reached with the keyboard it is shown in the corner
    }
    return most;
  }
}

// ---------- the layer ----------
export default class AircraftLayer {
  start(ctx) {
    const k = (this.k = ctx.card); this.halted = false; this.data = new Aircraft(); this.fleet = new Fleet(k); this.list = []; this.timer = 0; this.exampleAt = -Infinity; this.lastAt = 0; this.shown = null; this.ids = null;
    this.signs = new Signs(k, ctx.rotation || k.shadowRoot, (key) => this.open(key)); this.update();
  }
  stop() { this.halted = true; clearTimeout(this.timer); this.timer = 0; clearTimeout(this.soon); this.soon = 0; if (this.shown && this.panelOpen()) this.k._closePanel(false); this.shown = null; this.fleet.clear(); this.signs.stop(); this.list = []; if (this.k._scen) this.k._drawNow(); }
  get h() { return this.k._hassLive || this.k._hass; }
  /** Not in another time than now, not in a plan drawn flat, and none on a weak screen. */
  may() { const k = this.k; return !!k._scen && k._q !== "low" && !k._view2d && !k._control?.timeTravel?.() && !(k._cam && !k._cam.isPerspectiveCamera); }
  /** Where a sign would be in the way of something else. */
  busy() { const k = this.k; return !!(k._imageModeOn || k._card?.classList?.contains("sgbild") || k._mode?.activeOnes?.().length || (k._symbHiddenOnes && !k._rest?.idling)); }

  update() {
    if (this.halted) return; const h = this.h; if (!h || !h.states) return;
    if (h.demo) this.example();
    let news = false; if (!offline(h)) { const ids = listsOf(h).of(SOURCES), now = ids.map((id) => h.states[id]); if (ids !== this.ids || now.some((s) => this.data.lists.get(s.entity_id) !== s)) { this.ids = ids; news = this.data.read(now.map((s, i) => (s.entity_id ? s : { ...s, entity_id: ids[i] }))); } }
    if (news || this.was !== this.may() || this.h.config !== this.config) { this.was = this.may(); this.config = this.h.config; this.step(true); }
  }
  /** The two of the example home fly for as long as somebody looks at them. */
  example() {
    const s = this.k._sourceObj, now = Date.now(); if (!s?.aircraft || now - this.exampleAt < EXAMPLE_MS || !this.may()) return; const home = homeAt(this.h, this.k._data); if (!home) return;
    this.exampleAt = now; clearTimeout(this.soon); this.soon = setTimeout(() => { if (this.halted) return; s.aircraft((list) => madeUp(list, home)); this.soon = setTimeout(() => this.update(), EXAMPLE_MS + 50); }, 0);   // after this update, not in the middle of it
  }

  step(fresh = false) {
    clearTimeout(this.timer); this.timer = 0; if (this.halted) return;
    const k = this.k, h = this.h, home = this.may() && homeAt(h, k._data), before = this.list.length, still = !!k._withoutMotion(), D = home && dome(k);
    this.list = home ? this.data.sky(home, Date.now(), { still, points: PARTS }) : []; for (const x of this.list) x.at = point(k, D, x);
    const look = [penOf(k), k._night, k._scen?.uuid, ...this.list.map((x) => [x.o.key, x.strength.toFixed(2), x.o.course, ...x.at.toArray().map((v) => v.toFixed(3))])].join(), other = look !== this.look; this.look = look;   // standing still it is not drawn again
    if (k._scen && other) this.fleet.draw(this.list, D); this.signs.show(this.list, h, fresh, performance.now()); const px = this.signs.place(this.busy()); this.tell();
    const asleep = k._visible === false, rest = (this.rest = !!k._rest?.idling), along = rest && !!k._rest.drawing?.();   // the screensaver draws again by itself while its camera moves
    if (other && (this.list.length || before) && !asleep && !along && k._scen) k._drawNow();
    if (!this.list.length) return;   // the next report starts it again
    const now = performance.now(), v = px && this.lastAt ? px / Math.max(1, now - this.lastAt) : 0, least = this.quick() ? QUICK_MS : SMALL_MS; this.lastAt = now;
    this.timer = setTimeout(() => this.step(), still || asleep || (rest && !along) ? CALM_MS : v ? Math.max(least, Math.min(SLOW_MS, STEP_PX / v)) : this.inView() ? least * 2 : SLOW_MS);
  }
  quick() { return this.k._fn?.type?.() === "computer"; }
  inView() { for (const s of this.signs.by.values()) if (s.at) return true; return false; }
  /** After every picture: the signs follow the camera. */
  instant() { if (this.halted) return; if (this.was !== this.may() || this.rest !== !!this.k._rest?.idling) { this.was = this.may(); if (this.h?.demo) this.example(); this.step(); } else if (this.list.length) this.signs.place(this.busy()); }

  // ---------- what a tap tells ----------
  find(key) { const o = this.data.known.get(key), home = homeAt(this.h, this.k._data); return (o && home && this.data.sky(home, Date.now(), { most: Infinity, points: 0 }).find((x) => x.o.key === key)) || null; }
  panelOpen() { const p = this.k._panel; return !!p && !p.hidden && !!p.querySelector("[data-fly]"); }
  async open(key) {
    const { panelHtml } = await import("./thing-signs.js"), k = this.k, x = this.find(key); if (this.halted || !x || !k._panel) return;
    k._closePanel(false); this.shown = key; this.html = panelHtml; this.draw(x); k._panel.hidden = false; k._panel.querySelector(".x")?.focus({ preventScroll: true });
  }
  draw(x) {
    const k = this.k, h = this.h, rows = facts(h, x); this.rows = rows.map(([a]) => a).join("|"); k._panel.setAttribute("aria-label", title(h, x.o));
    k._panel.innerHTML = this.html(h, { name: title(h, x.o), ent: x.o.source, state: t(h, "In the air"), rows: rows.map(([a, b]) => `<dt>${esc(a)}</dt><dd data-fly>${esc(b)}</dd>`).join(""), info: !h.demo });
  }
  /** Keeps the box up to date while it is open. */
  tell() {
    if (!this.shown) return; if (!this.panelOpen()) { this.shown = null; return; }
    const x = this.find(this.shown), p = this.k._panel; if (!x) { const dd = p.querySelector("[data-thing]"), gone = t(this.h, "No longer seen"); if (dd && dd.textContent !== gone) dd.textContent = gone; return; }
    const rows = facts(this.h, x), all = p.querySelectorAll("[data-fly]"); if (rows.map(([a]) => a).join("|") !== this.rows || all.length !== rows.length) return;   // something became known meanwhile: the next tap shows it
    rows.forEach(([, v], i) => { if (all[i].textContent !== v) all[i].textContent = v; });
  }
}
