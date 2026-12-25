// A room as computed light: one picture per lamp, in white light. They are added here in the lamps' own colours and strengths.
const VERT = "attribute vec2 p;varying vec2 u;void main(){u=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}";
const frag = (n) => `precision highp float;varying vec2 u;uniform float ex;${Array.from({ length: n }, (_, i) => `uniform sampler2D t${i};uniform vec3 c${i};`).join("")}
vec3 q(vec3 v){v*=v;return v*v;}
vec3 curve(vec3 x){vec3 a=x*x,b=a*a;return 15.5*b*a-40.14*b*x+31.96*b-6.868*a*x+.4298*a+.1191*x-.00232;}
void main(){vec3 s=vec3(0.);${Array.from({ length: n }, (_, i) => `s+=q(texture2D(t${i},u).rgb)*c${i};`).join("")}
s*=ex*vec3(.86,1.,1.3);
s=mat3(.842479,.0423283,.0423756,.0784336,.878469,.0784336,.0792237,.0791661,.879143)*s;
s=clamp((log2(max(s,1e-10))+12.47393)/16.5,0.,1.);s=curve(s);
float l=dot(s,vec3(.2126,.7152,.0722));s=pow(max(s,0.),vec3(1.18));s=l+(s-l)*1.12;
s=mat3(1.19688,-.0528968,-.0529716,-.0980209,1.1519,-.0980434,-.0990297,-.0989612,1.15107)*s;gl_FragColor=vec4(clamp(s,0.,1.),1.);}`;
const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
/** The colour and strength of a lamp from its state in Home Assistant, as linear numbers. */
export function lampLight(s) {
  if (!s || s.state !== "on") return [0, 0, 0];
  const a = s.attributes || {}, b = Math.pow((a.brightness ?? 255) / 255, 1.5);   // the eye reads half as more than half the light
  const c = (a.rgb_color || [255, 190, 130]).map((v) => lin(v / 255)), l = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  const k = b * Math.min(1, 0.55 / Math.max(l, 0.12)); return c.map((v) => v * k);
}
/** What a lamp gives when it is off: a trace of night, so that a dark room without windows is a room and not a black sheet. */
export const REST = [0.007, 0.011, 0.018];
/** The eye gets used to a small lamp that shines alone: a strip under a workbench lights the room it is in, and the picture was black. How much brighter the lit
    lamps are drawn, 1 to 4: nothing with a ceiling lamp on. list: the lamps with their mean light, light: what each one gives now. */
const ENOUGH = 0.05, SEEN = 0.0005;
export function eye(list, light, ex = 2.3) {
  const m = list.reduce((sum, x, i) => sum + (x.entity ? (x.mean || 0) * (0.2126 * light[i][0] + 0.7152 * light[i][1] + 0.0722 * light[i][2]) / 0.55 : 0), 0) * ex / 2.3;
  return m < SEEN || m >= ENOUGH ? 1 : Math.min(4, (ENOUGH / m) ** 0.7);
}
export class RoomPicture {
  /** list: the pictures with their addresses (OwnRooms), or left out: the folder has a rum.json. */
  constructor(canvas, base, list = null) { this.cv = canvas; this.own = list; this.base = base.replace(/\/$/, ""); this.now = null; this.ex = 2.3; }
  async load() {
    if (this.own) this.list = this.own;
    else { const r = await fetch(this.base + "/rum.json"); if (!r.ok) throw Error("rum.json " + r.status); this.list = await r.json(); }
    const pics = await Promise.all(this.list.map((x) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = x.url || `${this.base}/${x.id}.jpg`; })));
    this.cv.width = pics[0].width; this.cv.height = pics[0].height;
    const g = (this.gl = this.cv.getContext("webgl", { alpha: false, preserveDrawingBuffer: true })); if (!g) throw Error("no WebGL");
    const sh = (t, s) => { const o = g.createShader(t); g.shaderSource(o, s); g.compileShader(o); if (!g.getShaderParameter(o, g.COMPILE_STATUS)) throw Error(g.getShaderInfoLog(o)); return o; };
    if (pics.length > g.getParameter(g.MAX_TEXTURE_IMAGE_UNITS)) throw Error("too many lamps for this screen");
    const P = (this.P = g.createProgram()); g.attachShader(P, sh(g.VERTEX_SHADER, VERT)); g.attachShader(P, sh(g.FRAGMENT_SHADER, frag(pics.length))); g.linkProgram(P); g.useProgram(P);
    g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.bindAttribLocation(P, 0, "p"); const at = g.getAttribLocation(P, "p"); g.enableVertexAttribArray(at); g.vertexAttribPointer(at, 2, g.FLOAT, false, 0, 0);
    pics.forEach((im, i) => { g.activeTexture(g.TEXTURE0 + i); g.bindTexture(g.TEXTURE_2D, g.createTexture()); g.texImage2D(g.TEXTURE_2D, 0, g.RGB, g.RGB, g.UNSIGNED_BYTE, im); for (const [k, v] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, v); g.uniform1i(g.getUniformLocation(P, "t" + i), i); });
    g.viewport(0, 0, this.cv.width, this.cv.height); return this;
  }
  /** Shows the states, softly: a lamp that is turned on fades up as it does at home. */
  show(states, ms = 400) {
    const dim = Math.min(1, Math.sqrt(2.3 / this.ex)), light = this.list.map((x) => (x.entity ? lampLight(states[x.entity]) : [0, 0, 0])), used = eye(this.list, light, this.ex), goal = this.list.map((x, i) => (x.entity ? light[i].map((v, k) => v * used + REST[k] * dim) : [2.5, 2.5, 2.5]).map((v) => v * x.scale));
    if (!this.now || !ms || matchMedia("(prefers-reduced-motion: reduce)").matches) { this.now = goal.map((c) => [...c]); return this.draw(); }
    const from = this.now.map((c) => [...c]), t0 = performance.now(); cancelAnimationFrame(this.raf);
    const step = (t) => { const u = Math.min(1, Math.max(0, (t - t0) / ms)); this.now = from.map((c, i) => c.map((v, k) => v + (goal[i][k] - v) * u)); this.draw(); if (u < 1) this.raf = requestAnimationFrame(step); }; this.raf = requestAnimationFrame(step);
  }
  draw() { const g = this.gl; this.now.forEach((c, i) => g.uniform3fv(g.getUniformLocation(this.P, "c" + i), c)); g.uniform1f(g.getUniformLocation(this.P, "ex"), this.ex); g.drawArrays(g.TRIANGLES, 0, 3); }
  /** The screen gets its graphics memory back at once: a wall tablet has little of it. */
  stop() { cancelAnimationFrame(this.raf); if (this.gl) this.gl.getExtension("WEBGL_lose_context")?.loseContext(); this.gl = null; }
}

/** The pictures this home has drawn by itself (renderRooms in quick-render.js). They are asked for when a room is opened, never before: a home has more than a hundred.
    read(h): what is saved, url(h, id): the address of a file, which lasts a day, ready(): something has come that can be shown. */
export class OwnRooms {
  constructor(read, url, ready) { Object.assign(this, { read, url, ready, at: 0, v: null, got: new Map() }); }
  forget() { this.at = 0; }
  /** The picture of a room for the room sheet, or null: there is none, it is on its way, or it shows another home than ref. */
  get(h, id, ref, now = Date.now()) {
    if (now - this.at > 72e6) {
      this.at = now; const turn = (this.turn = {});
      this.read(h).catch(() => null).then((v) => { if (this.turn !== turn) return; this.v = v && v.format === 1 && v.filer && v.room && v.room.rooms ? v : null; this.got = new Map(); if (this.v) this.ready(); });
    }
    const v = this.v, r = v && (v.modelRef || null) === (ref || null) && v.room.rooms[id]; if (!r) return null;
    if (!this.got.has(id)) {
      const got = this.got, one = { light: null }; got.set(id, one);
      Promise.all(r.list.map(async (x) => ({ ...x, url: await this.url(h, v.filer[x.file]) }))).then((list) => { one.light = { src: "own:" + v.filer[r.list[0].file], list, aspect: r.aspect, fit: "contain", exposure: r.exposure, points: r.points }; if (this.got === got) this.ready(); }).catch((e) => console.warn("windowlit: the picture of a room", e));
    }
    return this.got.get(id).light;
  }
}

/** Keeps the picture in the room sheet: the sheet is written anew at every change, the canvas moves along. gone(src) is told when it cannot be shown. */
export function roomLight(ark, states, gone, list = null) {
  const spot = ark.querySelector("[data-light]"), src = spot && spot.dataset.light, L = ark._light, ex = Number(spot && spot.dataset.ex) || 0;
  if (L && L.src !== src) { L.pic.stop(); L.cv.remove(); ark._light = null; }
  if (!src) return;
  if (!ark._light) {
    const cv = document.createElement("canvas"); cv.className = "rs-c"; cv.setAttribute("aria-hidden", "true");
    const me = (ark._light = { src, cv, pic: new RoomPicture(cv, src, list), ready: false }); if (ex) me.pic.ex = ex;
    me.pic.load().then(() => { if (ark._light !== me) return me.pic.stop(); me.ready = true; me.pic.show(me.states, 0); cv.classList.add("on"); }, (e) => { console.error("windowlit: the room picture", e); if (ark._light === me) ark._light = null; gone(src); });
  }
  const me = ark._light; me.states = states; if (me.cv.parentNode !== spot) spot.appendChild(me.cv); if (me.ready) me.pic.show(states);
}
export function drop(ark) { const L = ark._light; if (L) { L.pic.stop(); L.cv.remove(); ark._light = null; } }
