/* The pictures of a home without a browser: the whole of render() in quick-render.js, with a renderer that paints one box for each car that is seen, in its own colour.
   For car-pictures.test.mjs. W: the folder of the card, so that two versions of it can be compared. */
export const WIDTH = 96;
class Canvas {
  constructor(w = 1, h = 1) { this.width = w; this.height = h; }
  get px() { const n = this.width * this.height * 4; return this._p && this._p.length === n ? this._p : (this._p = new Uint8ClampedArray(n)); }
  getContext() {
    const c = this, own = {
      getImageData: (x, y, w, h) => ({ data: c.px.slice(), width: w, height: h }), putImageData: (im) => { c.px.set(im.data); }, createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }),
      drawImage(s, ...a) {
        const [sx, sy, sw, sh, , , dw, dh] = a.length > 4 ? a : [0, 0, s.width, s.height, 0, 0, a[2] ?? s.width, a[3] ?? s.height];
        const from = s.px, to = c.px, w = Math.min(dw, c.width), h = Math.min(dh, c.height);
        // Keep the same nearest-neighbour sampling, including crop and scaling.
        if (from !== to && !sx && !sy && sw === dw && sh === dh && dw === s.width && dh === s.height && dw === c.width && dh === c.height) {
          to.set(from);
          return;
        }
        for (let y = 0; y < h; y++) {
          const row = (sy + Math.floor(y * sh / dh)) * s.width + sx;
          for (let x = 0; x < w; x++) {
            const q = (row + Math.floor(x * sw / dw)) * 4, p = (y * c.width + x) * 4;
            for (let i = 0; i < 4; i++) to[p + i] = from[q + i];
          }
        }
      },
    };
    return new Proxy(own, { get: (o, k) => (k in o ? o[k] : () => ({ addColorStop() {} })), set: () => true });
  }
  cloneNode() { return new Canvas(this.width, this.height); }
  toBlob(f, type) { let h = 7; for (const v of this.px) h = (Math.imul(h, 31) + v) | 0; f({ type, size: 1, hash: h, px: this.px.slice(), width: this.width, height: this.height }); }
}
globalThis.document = { createElement: (n) => (n === 'canvas' ? new Canvas() : { style: {}, getContext: () => new Canvas().getContext() }), hidden: false, querySelector: () => null };
globalThis.DOMException ??= Error; globalThis.requestAnimationFrame = (f) => setTimeout(() => f(performance.now()), 0); globalThis.cancelAnimationFrame = clearTimeout;

/** cars: [{ name, meshes }] in the scene. sets: 'house', 'plan' or 'plot', also 'house portrait'. Gives { house: { files, room, shown } }: what render() gives, and which cars were seen in each picture that was taken. */
export async function pictures(W, THREE, k, cars, sets = ['house'], more = {}) {
  const { render } = await import(W + 'fn/quick-render.js'), dom = new Canvas(), shown = [], quick = globalThis.setTimeout;
  const renderer = { domElement: dom, getPixelRatio: () => 1, setPixelRatio() {}, getSize: (v) => v.set(dom.width, dom.height), setSize(w, h) { dom.width = w; dom.height = h; },
    render(scene, cam) {
      cam.updateMatrixWorld(true); scene.updateMatrixWorld(true); const p = dom.px, night = /T(19|2)/.test(k._sunTime || '') ? 0.4 : 1, v = new THREE.Vector3(); for (let i = 0; i < p.length; i += 4) { p[i] = p[i + 1] = p[i + 2] = 120 * night; p[i + 3] = 255; }
      const seen = cars.filter((c) => c.meshes().some((m) => { let o = m; while (o && o.visible) o = o.parent; return !o; })); shown.push(seen.map((c) => c.name).join());
      for (const { c, box } of seen.map((c) => { const box = new THREE.Box3(); for (const m of c.meshes()) box.expandByObject(m); return { c, box, far: box.distanceToPoint(cam.position) }; }).sort((a, b) => b.far - a.far)) {
        const q = [box.min, box.max].flatMap((a) => [box.min, box.max].flatMap((b) => [box.min, box.max].map((e) => v.set(a.x, b.y, e.z).project(cam).clone()))), xs = q.map((t) => (t.x + 1) / 2 * dom.width), ys = q.map((t) => (1 - t.y) / 2 * dom.height), col = c.meshes()[0].material.isMeshBasicMaterial ? [200, 0, 200] : c.colour.map((t) => t * night);
        const left = Math.max(0, Math.round(Math.min(...xs))), right = Math.min(dom.width, Math.max(...xs));
        const top = Math.max(0, Math.round(Math.min(...ys))), bottom = Math.min(dom.height, Math.max(...ys));
        for (let y = top; y < bottom; y++) for (let x = left; x < right; x++) p.set(col, (y * dom.width + x) * 4);
      }
    } };
  const cam = new THREE.PerspectiveCamera(30, 1.6, 0.5, 500), goal = new THREE.Vector3(); cam.position.set(10, 40, 40); cam.lookAt(goal);
  Object.assign(k, { _renderer: renderer, _cam: cam, _controls: { target: goal, update() {}, minPolarAngle: 0, minDistance: 1, maxDistance: 500 }, _timeRedraw() {}, _assignDisplayMode() {}, _displayMode: 0, _lamps: k._lamps || [], _pickGoal: [], getAttribute: () => null, _night: 0, _level: { point: 0 }, _point: [], _spot: [], _readOut: k._readOut || (async () => null) });
  globalThis.setTimeout = (f, ms, ...a) => quick(f, Math.min(ms || 0, 1), ...a);
  try { const out = {}; for (const set of sets) { const [what, orient] = set.split(' '), from = shown.length, r = await render(k, what, { orient, width: WIDTH, wait: 0, ...more }); out[set] = { files: Object.fromEntries([...r.filer].map(([n, b]) => [n, b])), room: { ...r.room, created: '' }, shown: shown.slice(from) }; } return out; } finally { globalThis.setTimeout = quick; }
}
