import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Fingers on the 3D view, with the real OrbitControls, the card's own limits and the card's own line that sets the fingers up. The page is played.
// CARD_WWW: run the same cases against another build of the card. How a real screen reports fingers is not tried here.
const WWW = process.env.CARD_WWW || new URL('../custom_components/windowlit/www/windowlit/', import.meta.url).href, elements = {}, store = {};
class Node {
  constructor(tag = 'div', parent = null) { this.tag = tag; this.parent = parent; this.on = []; this.attr = {}; this.children = []; this.classList = { toggle() {} }; this.style = {}; this.dataset = {}; this.className = ''; this.clientWidth = 390; this.clientHeight = 480; }
  addEventListener(n, f, o) { const e = { n, f, capture: !!(o === true || (o && o.capture)) }; this.on.push(e); if (o && o.signal) o.signal.addEventListener('abort', () => { this.on = this.on.filter((x) => x !== e); }); }
  removeEventListener(n, f) { this.on = this.on.filter((x) => !(x.n === n && x.f === f)); }
  append(...x) { for (const e of x) { e.parent = this; this.children.push(e); } } appendChild(e) { this.append(e); return e; } remove() { if (this.parent) this.parent.children = this.parent.children.filter((x) => x !== this); }
  setAttribute(k, v) { this.attr[k] = v; } getAttribute(k) { return this.attr[k] ?? null; } setPointerCapture() {} releasePointerCapture() {} focus() {} getRootNode() { return doc; }
  get ownerDocument() { return doc; } get firstChild() { return this.children[0]; } get lastChild() { return this.children.at(-1); }
  set innerHTML(x) { if (!x.includes('data-tc')) return; const g = new Node('div', this), b = new Node('button', this); this.children = [g, b]; for (const m of x.matchAll(/data-tc="(\w+)"/g)) { const e = new Node('button'); e.dataset.tc = m[1]; g.append(e); } }
  querySelector(q) { const id = q.match(/data-tc=(\w+)/)?.[1]; return id ? this.children.find((c) => c.dataset.tc === id) : null; }
  querySelectorAll(q) { return q.includes('.inrbar') ? this.children.filter((c) => c.className === 'inrbar') : []; }
  closest(q) { return (q === '.sgnl .nl' && this.className === 'nl') || (q === '[data-tc]' && this.dataset.tc) ? this : null; }
  getBoundingClientRect() { return this.rect || { left: 0, top: 0, right: this.clientWidth, bottom: this.clientHeight, width: this.clientWidth, height: this.clientHeight }; }
}
const doc = new Node('document'), context = new Proxy({}, { get: () => () => ({ data: new Uint8ClampedArray(4e5) }), set: () => true });
doc.createElement = (t) => Object.assign(new Node(t), t === 'canvas' ? { getContext: () => context } : {}); doc.body = new Node('body', doc);
globalThis.document = doc; globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL('http://localhost/'); globalThis.screen ??= { width: 390, height: 844 };
globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get: (n) => elements[n], define: (n, t) => { elements[n] = t; }, whenDefined: () => Promise.resolve() };
globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
let coarse = true; globalThis.matchMedia = (q) => ({ matches: q.includes('coarse') ? coarse : false, addEventListener() {} });
globalThis.addEventListener ??= () => {}; globalThis.removeEventListener ??= () => {}; globalThis.ResizeObserver = globalThis.MutationObserver = globalThis.IntersectionObserver = class { observe() {} disconnect() {} };
await import(WWW + 'windowlit-card.js');
const THREE = await import(WWW + 'three.module.min.js'), { OrbitControls } = await import(WWW + 'OrbitControls.js'), Card = elements['windowlit-card'].prototype;
const card = readFileSync(new URL(WWW + 'windowlit-card.js'), 'utf8'), line = card.match(/^\s*c\.touches = .*$/m)[0], G = 180 / Math.PI;

function fire(target, type, o) {
  const path = []; for (let n = target; n; n = n.parent) path.unshift(n); let halt = 0; const ran = [];
  const e = { type, target, button: 0, pointerType: 'touch', isPrimary: true, ...o, pageX: o.clientX, pageY: o.clientY, preventDefault() {}, stopPropagation() { halt ||= 1; }, stopImmediatePropagation() { halt = 2; }, composedPath: () => path };
  const run = (n, capture) => { for (const l of [...n.on]) if (l.n === type && l.capture === capture && n.on.includes(l) && halt < 2) { ran.push(l); l.f(e); } };
  for (const n of path) { if (halt) return e; run(n, true); } for (const n of path.reverse()) { if (halt) return e; run(n, false); } return e;
}
async function rig(o = {}) {
  doc.on = []; for (const k in store) delete store[k]; Object.assign(store, o.store);
  const frame = new Node('div', doc), canvas = new Node('canvas', frame), k = Object.create(Card), cam = new THREE.PerspectiveCamera(40, 390 / 480, 0.5, 320), p = o.polar ?? 60, r = o.dist ?? 24, a = 0.6;
  const at = new THREE.Vector3(5, 1.2, 4); cam.position.set(Math.sin(p / G) * Math.sin(a), Math.cos(p / G), Math.sin(p / G) * Math.cos(a)).multiplyScalar(r).add(at); cam.lookAt(at); cam.updateMatrixWorld();
  const c = new OrbitControls(cam, canvas), wait = [];
  Object.assign(c, { enableDamping: true, dampingFactor: 0.12, minDistance: 1.5, maxDistance: 120, minPolarAngle: 0.08, maxPolarAngle: Math.PI / 2 - 0.06, screenSpacePanning: false, zoomToCursor: true, mouseButtons: { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE } }); c.target.copy(at);
  Object.assign(k, { _cam: cam, _controls: c, _canvas: canvas, _frame_el: frame, _data: { type: 'apartment', room: [] }, _panLimit: o.limit || [-60, -60, 60, 60], _drawNow() {}, _withoutMotion: () => !!o.still, _pickUp: () => (o.height ? { point: new THREE.Vector3(at.x, o.height, at.z) } : null), _letGo: () => { k.let = 1; }, _fn: o.locked ? { read_: () => true } : null });
  k._lat = (f, name) => wait.push(import(`${WWW}fn/${f}.js`).then((m) => m[name](k)));
  c.addEventListener('change', () => k._limit()); c.addEventListener('start', () => { k._touch = true; k._cctv = null; k.starts = (k.starts || 0) + 1; }); c.addEventListener('end', () => { k._touch = false; });
  new Function('c', 'THREE', line).call(k, c, THREE); await Promise.all(wait); c.update(); cam.updateMatrixWorld();
  const down = new Map(); let now = performance.now();
  const tick = (ms = 16) => { now += ms; const v = k._cctv; if (v) { const q = Math.min(1, Math.max(0, (now - v.t0) / v.dur)); v.step(v.ease ? v.ease(q) : q); if (q >= 1) k._cctv = null; } c.update(); cam.updateMatrixWorld(); };
  const send = (type, id, x, y, target) => { fire(target || down.get(id)?.target || canvas, type, { pointerId: id, clientX: x, clientY: y, isPrimary: type === 'pointerdown' ? !down.size : [...down.keys()][0] === id, timeStamp: now }); if (type === 'pointerdown') down.set(id, { x, y, target: target || canvas }); else if (type === 'pointermove') Object.assign(down.get(id), { x, y }); else down.delete(id); };
  const api = {
    k, c, cam, frame, canvas, send, tick, down,
    see: () => { const v = cam.position.clone().sub(c.target), l = v.length(); return { dir: Math.atan2(v.x, v.z) * G, polar: Math.acos(v.y / l) * G, dist: l, target: c.target.clone(), pos: cam.position.clone() }; },
    under: (x, y, level = 0) => { const s = new THREE.Raycaster(); s.setFromCamera(new THREE.Vector2((x / 390) * 2 - 1, 1 - (y / 480) * 2), cam); return s.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -level), new THREE.Vector3()); },
    screen: (w) => { const v = w.clone().project(cam); return [((v.x + 1) / 2) * 390, ((1 - v.y) / 2) * 480]; },
    /** paths: { id: (part) => [x, y] }. The browser tells about one finger at a time; shake is what a hand adds, in px. */
    play(paths, { steps = 30, shake = 0, up = true, each } = {}) {
      let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 2 * shake, ids = Object.keys(paths).map(Number);
      for (const id of ids) if (!down.has(id)) send('pointerdown', id, ...paths[id](0));
      for (let i = 1; i <= steps; i++) { for (const id of ids) { const [x, y] = paths[id](i / steps), last = i === steps; send('pointermove', id, x + (last ? 0 : rnd()), y + (last ? 0 : rnd())); } tick(); if (each) each(i); }
      for (let i = 0; i < 6; i++) tick(30);   // the hand lies still before it lets go
      if (up) { for (const id of ids) { const f = down.get(id); send('pointerup', id, f.x, f.y); } for (let i = 0; i < 90; i++) tick(); }
      return api.see();
    },
  };
  return api;
}
const turned = (a, b) => ((((b.dir - a.dir) % 360) + 540) % 360) - 180, near = (a, b, d, m = '') => assert.ok(Math.abs(a - b) <= d, `${m} ${a} is not within ${d} of ${b}`);
const off = (g, w, x, y) => { const s = g.screen(w); return Math.hypot(s[0] - x, s[1] - y); };
// two fingers around (x, y): distance, angle in degrees and place, each from its first to its last value
const two = ({ span = [200, 200], ang = [20, 20], x = [195, 195], y = [260, 260], slip = 0 }) => { const v = ([a, b], s) => a + (b - a) * s, at = (sign) => (s) => { const r = (v(span, s) / 2) * sign, d = v(ang, s) / G; return [v(x, s) + r * Math.cos(d) - (sign > 0 ? slip * s * Math.sin(d) : 0), v(y, s) + r * Math.sin(d) + (sign > 0 ? slip * s * Math.cos(d) : 0)]; }; return { 1: at(-1), 2: at(1) }; };

test('a pinch zooms, and neither turns nor tilts: clean, shaky, and with 20 px of slip either way', async () => {
  for (const span of [[110, 220], [240, 120], [250, 80]]) for (const shake of [0, 2]) for (const slip of [0, 20, -20]) for (const ang of [[20, 20], [75, 75], [-50, -50]]) {
    const g = await rig(), a = g.see(), b = g.play(two({ span, ang, slip }), { shake }), m = JSON.stringify({ span, shake, slip, ang });
    near(turned(a, b), 0, 1e-6, m); near(b.polar, a.polar, 0.001, m); near(b.dist / a.dist, span[0] / Math.hypot(span[1], slip), 0.02, m);
  }
});
test('the point between the fingers stays between them, within 4 px, whatever they do', async () => {
  for (const [name, o] of Object.entries({ pinch: { span: [110, 220] }, out: { span: [240, 120] }, turn: { ang: [10, 60] }, drag: { x: [120, 250], y: [300, 220] }, all: { span: [120, 210], ang: [10, 65], x: [150, 230], y: [300, 240] } })) for (const shake of [0, 2]) {
    const g = await rig(), p = two(o), w = g.under((p[1](0)[0] + p[2](0)[0]) / 2, (p[1](0)[1] + p[2](0)[1]) / 2); let worst = 0;
    g.play(p, { shake, each: () => { const [a, b] = [...g.down.values()]; worst = Math.max(worst, off(g, w, (a.x + b.x) / 2, (a.y + b.y) / 2)); } });
    assert.ok(worst <= 4, `${name}, shake ${shake}: ${worst.toFixed(1)} px`);
  }
});
test('turning the fingers 30 degrees turns the house 30 degrees, both ways, clean and shaky, without a jump', async () => {
  for (const by of [30, -30, 75]) for (const shake of [0, 2]) for (const span of [[200, 200], [110, 110]]) {
    const g = await rig(), a = g.see(); let last = a, most = 0; const b = g.play(two({ span, ang: [15, 15 + by] }), { shake, each: () => { const n = g.see(); most = Math.max(most, Math.abs(turned(last, n))); last = n; } });
    near(turned(a, b), by, 0.5, `${by}, shake ${shake}`); near(b.polar, a.polar, 0.001); near(b.dist, a.dist, 0.3); assert.ok(most < (Math.abs(by) / 30) * 2.5 + (600 * shake) / span[0] + 0.5, `a jump of ${most}`);
  }
  const g = await rig(), a = g.see(), b = g.play(two({ ang: [15, 21] }), { shake: 1 }); near(turned(a, b), 0, 1e-6, 'six degrees are a slip');
});
test('zoom, turn and drag at once', async () => {
  const g = await rig(), a = g.see(), b = g.play(two({ span: [140, 210], ang: [10, 60], x: [170, 220], y: [280, 240] })); near(turned(a, b), 50, 0.5); near(b.dist / a.dist, 140 / 210, 0.01); near(b.polar, a.polar, 0.001);
});
test('one finger moves, and what it took hold of follows, on the ground and up on a roof', async () => {
  for (const height of [0, 3]) { const g = await rig({ height }), a = g.see(), w = g.under(150, 300, height); let worst = 0; const b = g.play({ 1: (s) => [150 + 90 * s, 300 - 70 * s] }, { shake: 1, each: () => { const f = g.down.get(1); worst = Math.max(worst, off(g, w, f.x, f.y)); } });
    assert.ok(worst <= 4, `${worst} px`); near(turned(a, b), 0, 1e-6); near(b.dist, a.dist, 1e-6); near(b.polar, a.polar, 0.001); }
});
test('one finger is lifted: nothing jumps, and the other one goes on moving', async () => {
  for (const gone of [1, 2]) {
    const g = await rig(), stay = 3 - gone, a = two({ span: [120, 200], ang: [10, 50] }); g.play(a, { up: false, shake: 1 }); const f = g.down.get(gone), before = g.see(); g.send('pointerup', gone, f.x, f.y); g.tick();
    const s = { ...g.down.get(stay) }; near(g.see().pos.distanceTo(before.pos), 0, 1e-6, 'lifted'); let last = g.see(), most = 0;
    g.play({ [stay]: (q) => [s.x + 60 * q, s.y + 30 * q] }, { up: false, each: () => { const n = g.see(); most = Math.max(most, n.pos.distanceTo(last.pos)); last = n; } });
    const end = g.see(); assert.ok(end.pos.distanceTo(before.pos) > 1, 'goes on'); assert.ok(most < 0.4, `a jump of ${most} m`); near(turned(before, end), 0, 1e-6); near(end.dist, before.dist, 1e-6);
  }
});
test('two fingers side by side straight up or down tilt, and it stays a tilt until they are lifted', async () => {
  for (const shake of [0, 1, 2]) {
    const g = await rig(), a = g.see(), p = (x) => (s) => [x + 3 * s, 300 - 60 * s], b = g.play({ 1: p(110), 2: p(270) }, { shake, up: false }); assert.ok(b.polar > a.polar + 12, `${b.polar}`); near(turned(a, b), 0, 1e-6); near(b.dist, a.dist, 1e-6); near(b.target.distanceTo(a.target), 0, 1e-6);
    const c = g.play({ 1: (s) => [113 + 50 * s, 240], 2: (s) => [273 - 50 * s, 240 + 80 * s] }); near(turned(a, c), 0, 1e-6, 'held on to'); near(c.dist, a.dist, 1e-6);
  }
  const g = await rig(), a = g.see(), b = g.play({ 1: (s) => [150, 200 - 60 * s], 2: (s) => [200, 340 - 60 * s] }); near(b.polar, a.polar, 0.001, 'one above the other is a drag'); assert.ok(b.target.distanceTo(a.target) > 1);
  const h = await rig(), c = h.see(), d = h.play({ 1: (s) => [110, 100 + 370 * s], 2: (s) => [270, 100 + 370 * s] }); assert.ok(d.polar >= 0.08 * G - 0.01 && d.polar < c.polar, 'the limit holds');
});
test('more than two fingers do nothing, and the view goes on from where it is', async () => {
  const g = await rig(); g.play(two({ span: [150, 180] }), { up: false }); g.send('pointerdown', 3, 60, 60); const a = g.see();
  const s = [...g.down.entries()].map(([id, f]) => [id, { ...f }]); g.play(Object.fromEntries(s.map(([id, f]) => [id, (q) => [f.x + 70 * q * (id - 2), f.y - 50 * q]])), { up: false }); near(g.see().pos.distanceTo(a.pos), 0, 1e-6);
  const f = g.down.get(3); g.send('pointerup', 3, f.x, f.y); g.tick(); near(g.see().pos.distanceTo(a.pos), 0, 1e-6);
});
test('2D never tilts but can be turned; a locked angle does neither', async () => {
  const up = { 1: (s) => [110, 300 - 80 * s], 2: (s) => [270, 300 - 80 * s] };
  for (const o of [{ polar: 0.0688 }, { locked: true }]) {
    const flat = async () => { const g = await rig(o); g.c.enableRotate = false; if (!o.locked) { g.k._view2d = true; g.c.minPolarAngle = 0.001; } return g; };
    let g = await flat(), a = g.see(), b = g.play(up); near(b.polar, a.polar, 0.01); assert.ok(b.target.distanceTo(a.target) > 1, 'a drag moves');
    g = await flat(); a = g.see(); b = g.play(two({ ang: [10, 50], span: [150, 200] })); near(turned(a, b), o.locked ? 0 : 40, 0.5); near(b.polar, a.polar, 0.01); near(b.dist / a.dist, 0.75, 0.01);
  }
});
test('the view stops at the limits instead of swinging round, and comes back at once', async () => {
  const g = await rig({ limit: [3, 2, 7, 6] }), a = g.see(); g.play({ 1: (s) => [60 + 300 * s, 400 - 300 * s] }, { up: false }); const b = g.see();
  assert.ok(b.target.x >= 3 - 1e-9 && b.target.x <= 7 + 1e-9 && b.target.z >= 2 - 1e-9 && b.target.z <= 6 + 1e-9); near(turned(a, b), 0, 1e-6); near(b.polar, a.polar, 0.001); near(b.dist, a.dist, 1e-6);
  g.play({ 1: (s) => [360 - 30 * s, 100 + 30 * s] }); assert.ok(g.see().target.distanceTo(b.target) > 0.3, 'back at once');
  const h = await rig({ dist: 3 }), w = h.see(); h.play(two({ span: [60, 300] })); near(h.see().dist, 1.5, 1e-6); near(turned(w, h.see()), 0, 1e-6);
});
test('a view along the ground does not run away', async () => {
  for (const y of [60, 200, 260]) { const g = await rig({ polar: 86 }), a = g.see(), b = g.play({ 1: (s) => [195, y + 80 * s] }), m = b.target.distanceTo(a.target); assert.ok(m > 0.5 && m < 15, `from ${y}: ${m} m`); }
});
test('a short roll-out after the finger has let go; none after a rest, and none when motion is reduced', async () => {
  const flick = async (o, rest) => { const g = await rig(o); for (let i = 0; i <= 8; i++) { if (!i) g.send('pointerdown', 1, 100, 300); else g.send('pointermove', 1, 100 + 12 * i, 300 - 6 * i); g.tick(); } if (rest) g.tick(120); g.k._cctv = null; const f = g.down.get(1), a = g.see(); g.send('pointerup', 1, f.x, f.y); g.t0 = g.k._cctv && g.k._cctv.t0; let time = 0; for (let i = 0; i < 60; i++) { const p = g.see(); g.tick(); if (g.see().pos.distanceTo(p.pos) > 1e-4) time = (i + 1) * 16; } return { m: g.see().pos.distanceTo(a.pos), time }; };
  const a = await flick({}); assert.ok(a.m > 0.2 && a.m < 6, `${a.m} m`); assert.ok(a.time <= 420, `${a.time} ms`);
  near((await flick({}, true)).m, 0, 1e-6); near((await flick({ still: true })).m, 0, 1e-6);
});
test('a selected thing: turning turns the thing, while zoom and drag are the same as without one', async () => {
  const pick = async () => { const g = await rig(), said = []; Object.assign(g.k, { _multiIds: () => null, _handGoal: () => ({ type: 'fm', id: 'a', turn: true, aimDir: 90 }), _undoPos: () => null, _saverWait: () => () => {}, _snapNow: () => false, _finSaid() {}, _handTurnTo: (_, id, v) => said.push(v), _handEnd() { this._handDrag = null; said.push('end'); } }); return { g, said }; };
  const act = (g, p, o) => { const [x1, y1] = p[1](0), [x2, y2] = p[2](0); g.down.set(1, { x: x1, y: y1, target: g.canvas }); g.down.set(2, { x: x2, y: y2, target: g.canvas }); let done = 0; g.k._pointAtTwo({ id: 1, x: x1, y: y1 }, { id: 2, x: x2, y: y2 }, 0, () => { done++; }); const b = g.play(p, o); assert.equal(done, 1); return b; };
  for (const o of [{ span: [110, 220] }, { span: [240, 120], slip: 20 }, { x: [120, 250], y: [300, 220] }]) for (const shake of [0, 2]) {
    const { g, said } = await pick(), free = await rig(), a = act(g, two(o), { shake }), b = free.play(two(o), { shake }); assert.deepEqual(said, []); near(a.dist, b.dist, 0.01, JSON.stringify(o)); near(a.target.distanceTo(b.target), 0, 0.05, JSON.stringify(o)); near(turned(a, b), 0, 1e-6);
  }
  const { g, said } = await pick(), a = g.see(), b = act(g, two({ ang: [10, 50] })); assert.deepEqual(said.slice(-2), [50, 'end']); near(b.pos.distanceTo(a.pos), 0, 1e-6, 'the house stands still');
  const q = await pick(); q.g.k._handGoal = () => ({ turn: false }); const c = q.g.see(); near(turned(c, act(q.g, two({ ang: [10, 50] }))), 40, 0.5, 'a thing that cannot be turned');
});
test('the second finger belongs to the view also when it lands on a ring, and a finger lost by the browser is forgotten', async () => {
  const g = await rig(), ring = new Node('button', g.frame); ring.className = 'nl'; const p = two({ span: [110, 220] }), a = g.see(); g.send('pointerdown', 1, ...p[1](0)); g.send('pointerdown', 2, ...p[2](0), ring); near(g.play(p).dist / a.dist, 0.5, 0.01); assert.equal(g.k._touch, false); assert.ok(g.k.let, 'no press and no hold');
  g.send('pointerdown', 7, 100, 100); g.down.clear(); g.k._touchCam.many = 0; const b = g.see(), w = g.under(150, 300); g.play({ 8: (s) => [150 + 50 * s, 300] }, { up: false }); assert.ok(off(g, w, 200, 300) < 4); near(g.see().dist, b.dist, 1e-6);
});
test('the mouse is as before', async () => {
  const g = await rig(), drag = (button) => { const a = g.see(), o = { pointerId: 1, pointerType: 'mouse', button }; fire(g.canvas, 'pointerdown', { ...o, clientX: 100, clientY: 200 }); fire(g.canvas, 'pointermove', { ...o, clientX: 180, clientY: 200 }); fire(g.canvas, 'pointerup', { ...o, clientX: 180, clientY: 200 }); for (let i = 0; i < 120; i++) g.tick(); return [a, g.see()]; };
  const [a, b] = drag(2); near(turned(a, b), -60, 0.5); const [c, d] = drag(0); near(turned(c, d), 0, 0.001); assert.ok(d.target.distanceTo(c.target) > 1);
});
test('everything can be done with buttons, and a button that cannot act says so', async () => {
  const g = await rig(), T = g.k._touchCam, click = (id) => { const a = g.see(); fire(T.group.querySelector(`[data-tc=${id}]`), 'click', {}); for (let i = 0; i < 40; i++) g.tick(); return [a, g.see()]; };
  T.opener.parent = T.group.parent = g.frame; assert.equal(T.group.hidden, true); fire(T.opener, 'click', {}); assert.equal(T.group.hidden, false); assert.equal(T.opener.attr['aria-expanded'], 'true'); for (const b of [T.opener, ...T.group.children]) assert.ok(b.attr['aria-label']);
  let [a, b] = click('zin'); near(b.dist / a.dist, 0.8, 0.001); [a, b] = click('zout'); near(b.dist / a.dist, 1.25, 0.001); [a, b] = click('tright'); near(turned(a, b), 30, 0.01); [a, b] = click('tleft'); near(turned(a, b), -30, 0.01); [a, b] = click('up'); near(b.polar, a.polar - 15, 0.01); [a, b] = click('low'); near(b.polar, a.polar + 15, 0.01);
  g.k._view2d = true; T.show(); [a, b] = click('low'); near(b.polar, a.polar, 1e-6); assert.equal(T.group.querySelector('[data-tc=low]').attr['aria-disabled'], 'true'); assert.equal(T.group.querySelector('[data-tc=zin]').attr['aria-disabled'], 'false');
  const bar = new Node('div', g.frame); bar.className = 'inrbar'; bar.rect = { left: 8, right: 382, top: 330, bottom: 470, height: 140 }; g.frame.append(bar); T.lift(); assert.equal(T.box.style.bottom, '158px', 'on top of the bar for a selected thing');
  bar.rect = { left: 0, right: 0, top: 0, bottom: 0, height: 0 }; T.lift(); assert.equal(T.box.style.bottom, '');
  assert.ok(readFileSync(new URL(WWW + 'fn/touch-camera.js'), 'utf8').match(/\.sgtc button\{[^}]*width:48px[^}]*height:48px/));
});
test('the line about the fingers is shown once, only on a touch screen, and goes with the first gesture', async () => {
  let g = await rig(); assert.ok(g.k._touchCam.line); g.send('pointerdown', 1, 100, 100); g.send('pointerup', 1, 100, 100); assert.ok(g.k._touchCam.line, 'a press is no gesture'); g.play(two({ span: [110, 160] })); assert.equal(g.k._touchCam.line, null);
  g = await rig({ store: { sg_fingertips: '1' } }); assert.equal(g.k._touchCam.line, undefined); coarse = false; g = await rig(); assert.equal(g.k._touchCam.line, undefined); coarse = true;
});
