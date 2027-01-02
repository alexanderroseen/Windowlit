// The house sways on the screensaver also while snow or rain falls (SNO-SVANG). A whole picture of it keeps the graphics chip of a tablet busy for a fifth of a second, and what falls
// waits meanwhile (SNO-HACK). So the next picture is drawn a few things at a time over some seconds, for the place where the camera will be then, and in between the latest one
// is turned to where the camera is now: each point is moved by its depth, which is a single cheap picture.
import * as THREE from "./../three.module.min.js";

export const PARTS = 24, PART_MS = 150, SHOW_MS = 95, FADE_MS = 1200;
/** From the start of one picture to the start of the next, and how far ahead its camera stands: in the middle of the time it is shown. */
export const TURN_MS = PARTS * PART_MS + FADE_MS, AHEAD_MS = PARTS * PART_MS + TURN_MS / 2 + FADE_MS / 2;

const VERTEX = "varying vec2 at; void main(){ at = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }";
// near: the nearest depth around each point, so that an edge and a thin line take their soft rim along
const COPY = `precision highp float; precision highp sampler2D; varying vec2 at; uniform sampler2D colour, depth; uniform float near;
void main(){ gl_FragColor = vec4(texture2D(colour, at).rgb, 1.); ivec2 p = ivec2(gl_FragCoord.xy), last = textureSize(depth, 0) - 1; float d = texelFetch(depth, p, 0).r;
if (near > 0.) for (int i = 0; i < 9; i++) d = min(d, texelFetch(depth, clamp(p + ivec2(i % 3 - 1, i / 3 - 1), ivec2(0), last), 0).r); gl_FragDepth = d; }`;
// from: where this point of the screen was in the picture. Found by guessing, looking where the guess would land, and moving it by the miss
const SHOW = `precision highp float; precision highp sampler2D; varying vec2 at; uniform sampler2D colourA, depthA, colourB, depthB; uniform mat4 toA, toB; uniform float part;
vec2 from(sampler2D depth, mat4 to){ vec2 p = at; for (int i = 0; i < 4; i++) { vec4 q = to * vec4(vec3(p, texture2D(depth, p).r) * 2. - 1., 1.); p += at - (q.xy / q.w * .5 + .5); } return p; }
void main(){ vec3 c = texture2D(colourA, from(depthA, toA)).rgb; if (part > 0.) c = mix(c, texture2D(colourB, from(depthB, toB)).rgb, part); gl_FragColor = vec4(c, 1.); }`;

const EDGES = /^(look|room)_edges?$/;   // the lines of the walls in the looks that have them (scene-look.js, room-edges.js)

/** Lets only some of what the renderer is about to draw through: what has not been drawn yet, until the work is used up. Its own order is kept, so glass still comes after what is behind it. */
export class Parts {
  constructor() { this.done = new Set(); this.total = 0; }
  static work(geometry, object, group) {
    const n = group ? group.count : geometry.index ? geometry.index.count : geometry.attributes?.position?.count || 0;
    return 1 + (Math.min(n, geometry.drawRange?.count ?? Infinity) * (object.isInstancedMesh ? object.count : 1)) / 6000;
  }
  /** Runs draw() with room for this much work. True when nothing was left over. */
  run(renderer, room, draw) {
    const own = renderer.renderBufferDirect; let left = room, over = false;
    renderer.renderBufferDirect = (camera, scene, geometry, material, object, group) => {
      if (scene === null) { if (room === 0) own.call(renderer, camera, scene, geometry, material, object, group); return; }   // a shadow: only in the round that is for them
      const key = `${object.id}:${material.id}:${material.side}:${group ? group.start : ""}`; if (this.done.has(key)) return;
      if (left <= 0) { over = true; return; }
      const w = Parts.work(geometry, object, group); left -= w; this.total += w; this.done.add(key);
      const thin = EDGES.test(object.name) && material.depthTest && !material.depthWrite; if (thin) material.depthWrite = true;   // an edge without a depth would move with what is behind it
      own.call(renderer, camera, scene, geometry, material, object, group); if (thin) material.depthWrite = false;
    };
    try { draw(); } finally { renderer.renderBufferDirect = own; }
    return !over;
  }
}

/** Is the camera where the sway could have taken it since a picture was drawn? Then that picture can be turned a little longer. a, b: poses, goal: what the camera looks at. */
export function near(a, b, goal) {
  const v = a.v?.enabled ? a.v : null, w = b.v?.enabled ? b.v : null, off = (p, i) => (p ? p[i ? "offsetY" : "offsetX"] / p[i ? "fullHeight" : "fullWidth"] : 0);
  return a.p.distanceTo(b.p) < 0.12 * b.p.distanceTo(goal) && [0, 1].every((i) => Math.abs(off(v, i) - off(w, i)) < 0.05);
}
/** What changes while a picture is being drawn: it is begun again, but not for ever. A home where something changes every second would never get a new picture. */
export const LATE_MS = 12e3;
const pose = (c) => ({ p: c.position.clone(), q: c.quaternion.clone(), v: c.view && { ...c.view } });
function stand(c, s) {
  c.position.copy(s.p); c.quaternion.copy(s.q); const v = s.v;
  if (v?.enabled) c.setViewOffset(v.fullWidth, v.fullHeight, v.offsetX, v.offsetY, v.width, v.height); else if (c.view?.enabled) c.clearViewOffset();
  c.updateMatrixWorld(true);
}
const seenBy = (c) => { c.updateMatrixWorld(true); return new THREE.Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); };

export default class Drift {
  constructor(rest) {
    this.rest = rest; this.k = rest.k; this.now = this.next = this.work = null; this.shownAt = this.partAt = 0; this.perPart = 0; this.flat = new THREE.Camera(); this.scene = new THREE.Scene();
    const quad = (fragmentShader, uniforms, depth) => new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader, uniforms, depthTest: depth, depthWrite: depth, depthFunc: THREE.AlwaysDepth, toneMapped: false });
    this.copyOf = quad(COPY, { colour: { value: null }, depth: { value: null }, near: { value: 0 } }, true);
    this.view = quad(SHOW, { colourA: { value: null }, depthA: { value: null }, colourB: { value: null }, depthB: { value: null }, toA: { value: new THREE.Matrix4() }, toB: { value: new THREE.Matrix4() }, part: { value: 0 } }, false);
    this.sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.copyOf); this.sheet.frustumCulled = false; this.scene.add(this.sheet);
  }

  static can(k) { return !!k._renderer?.capabilities && !k._glIsLost && !k._plan2d?.flat?.(); }

  /** The pictures: one to draw in, as the screen or as what the effects begin with, and two that are finished. Made again when the size is another. */
  rooms() {
    const r = this.k._renderer, s = r.getDrawingBufferSize(new THREE.Vector2()), key = `${s.x}x${s.y}${this.k._composer ? "+" : ""}`; if (this.key === key) return;
    this.empty(); this.key = key; const fx = !!this.k._composer, depth = () => new THREE.DepthTexture(s.x, s.y);
    this.own = new THREE.WebGLRenderTarget(s.x, s.y, { samples: 4, depthTexture: depth(), ...(fx ? { type: THREE.HalfFloatType } : {}) });
    if (!fx) { this.own.isXRRenderTarget = true; this.own.texture.colorSpace = r.outputColorSpace; this.own.texture.internalFormat = "RGBA8"; }   // the colours of the screen, with the shaders that are there already
    this.kept = [0, 1].map(() => new THREE.WebGLRenderTarget(s.x, s.y, { depthTexture: depth() }));
  }
  empty() { this.own?.dispose(); this.kept?.forEach((x) => x.dispose()); this.own = this.kept = this.key = this.now = this.next = this.work = null; }
  of() { this.empty(); this.copyOf.dispose(); this.view.dispose(); this.sheet.geometry.dispose(); }

  sheetTo(material, target) { const r = this.k._renderer, a = r.autoClear; r.autoClear = false; this.sheet.material = material; r.setRenderTarget(target); r.render(this.scene, this.flat); r.autoClear = a; }
  copy(colour, depth, target, near = 0) { const u = this.copyOf.uniforms; u.near.value = near; u.colour.value = colour; u.depth.value = depth; this.sheetTo(this.copyOf, target); }

  /** Draws as much of the house as there is room for. first: the picture is empty before. True when all of it is there. */
  some(work, room) {
    const k = this.k, r = k._renderer, T = this.own, sh = r.shadowMap, was = { auto: sh.autoUpdate, c: r.autoClear, cc: r.autoClearColor, cd: r.autoClearDepth, cs: r.autoClearStencil }, before = r.getRenderTarget();
    const draw = () => r.render(k._scen, k._cam); let all = false;
    try {
      if (!work.begun && sh.enabled && (sh.autoUpdate || sh.needsUpdate)) { r.setRenderTarget(T); work.parts.run(r, 0, draw); }
      sh.autoUpdate = false; r.setRenderTarget(T); T.samples = 0;   // without samples nothing is gathered from the picture yet, which would throw away what the next part is drawn on
      r.autoClear = r.autoClearColor = r.autoClearDepth = r.autoClearStencil = !work.begun; work.begun = true;
      all = work.parts.run(r, room, draw);
    } finally {
      T.samples = 4; sh.autoUpdate = was.auto; r.autoClear = was.c; r.autoClearColor = was.cc; r.autoClearDepth = was.cd; r.autoClearStencil = was.cs; r.setRenderTarget(before);
    }
    return all;
  }
  /** All of it is drawn: gathered, with the effects on top, and kept. */
  finish(work) {
    const k = this.k, r = k._renderer, T = this.own, c = k._composer, into = this.kept.find((x) => x !== this.now?.at);
    const a = r.autoClear, sh = r.shadowMap.autoUpdate; r.autoClear = r.shadowMap.autoUpdate = false; r.setRenderTarget(T); r.render(this.nothing ||= new THREE.Scene(), this.flat); r.autoClear = a; r.shadowMap.autoUpdate = sh;
    let colour = T.texture;
    if (c) {
      const first = c.passes[0], on = c.renderToScreen; first.render = (q, write, read) => this.copy(T.texture, T.depthTexture, read); c.renderToScreen = false;
      try { c.render(); } finally { delete first.render; c.renderToScreen = on; } colour = c.readBuffer.texture;
    }
    this.copy(colour, T.depthTexture, into, 1); r.setRenderTarget(null); this.perPart = work.parts.total / PARTS;
    return { at: into, back: work.seen.clone().invert(), pose: work.pose, scene: k._scen };
  }

  /** The card is about to draw the house. Somebody else has asked for it: something has changed. Drawn whole it would hold the flakes up (SNO-RYCK), so the change comes with the next picture, a few things at a time.
      Whole only when there is nothing to turn meanwhile: the first one, another size, another house, or a camera that stands somewhere else. */
  frame() {
    if (!Drift.can(this.k)) { this.empty(); return false; }
    this.rooms(); const at = performance.now(), here = pose(this.k._cam), work = { parts: new Parts(), seen: seenBy(this.k._cam), pose: here };
    if (this.starting) { this.work = work; this.since ||= at; return true; }
    const last = this.next || this.now;
    if (last && last.scene === this.k._scen && near(last.pose, here, this.k._controls.target)) {
      if (this.work && at - this.since < LATE_MS) this.work = null;   // what is half drawn shows the home as it was
      this.show(at); return true;
    }
    this.work = this.next = null; this.since = 0; this.some(work, Infinity); this.now = this.finish(work); this.show(); return true;
  }

  show(at = performance.now()) {
    const u = this.view.uniforms, seen = seenBy(this.k._cam), put = (s, x) => { u["colour" + s].value = x.at.texture; u["depth" + s].value = x.at.depthTexture; u["to" + s].value.multiplyMatrices(seen, x.back); };
    let part = this.next ? Math.min(1, (at - this.next.t) / FADE_MS) : 0; if (part >= 1) { this.now = this.next; this.next = null; part = 0; }
    put("A", this.now); put("B", this.next || this.now); u.part.value = part * part * (3 - 2 * part); this.sheetTo(this.view, null); this.shownAt = at;
  }

  /** The camera is moved without anybody being asked for a picture: its controls do that as soon as it is somewhere else. */
  quietly(f) { const k = this.k, asked = k._raf; try { f(); } finally { if (!asked && k._raf) { cancelAnimationFrame(k._raf); k._raf = 0; } } }

  /** Once per picture of the screen. move(ms): the camera goes on by so much of the sway. False when this screen cannot. */
  step(at, move) {
    const k = this.k, c = k._cam; if (!Drift.can(k)) { this.empty(); return false; }
    const s = k._renderer.getDrawingBufferSize(this.size ||= new THREE.Vector2());
    if (!this.now || this.key !== `${s.x}x${s.y}${k._composer ? "+" : ""}`) { k._drawNow(); return true; }   // the first one, and after another size
    if (at - this.shownAt >= SHOW_MS) { this.quietly(() => move(Math.min(200, at - this.shownAt))); this.show(at); return true; }
    if (this.next || k._raf || at - this.partAt < PART_MS) return true; this.partAt = at;
    const here = pose(c), phase = this.rest.phase, begins = !this.work;
    try {
      if (!this.work) { this.quietly(() => move(AHEAD_MS)); this.starting = true; k._frame(0); }
      else { stand(c, this.work.pose); const w = this.work; if (this.some(w, this.perPart)) { this.next = { ...this.finish(w), t: at }; this.work = null; this.since = 0; } }
    } finally { this.starting = false; this.rest.phase = phase; stand(c, here); if (begins) this.quietly(() => k._controls.update()); }
    return true;
  }
}
