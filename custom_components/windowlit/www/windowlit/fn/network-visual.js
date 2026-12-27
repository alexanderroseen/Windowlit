import { THREE } from "../overview.js";

// What the network draws: every link in one mesh, every glow in one, every pulse in one. Three draw calls, however many nodes there are.
export const FLOW_MS = 30000;
const HALO = 3.5;

export function arcPoint(a, b, t) {
  const p = new THREE.Vector3().lerpVectors(a, b, t), h = Math.min(1.8, 0.18 * a.distanceTo(b) + 0.15);
  p.y += 4 * h * t * (1 - t); return p;
}

/** What a drawing draws with, or null. It makes paper of everything dark, white and grey except its own ink; on a weak screen a line is not drawn anew, and on paper it needs a dark edge. */
export function penOf(k) {
  const L = k && k._lookIs; if (!L) return null;
  return L.ink != null ? [L.ink, L.ink, L.ink] : L.paper ? [0.012, 0.011, 0.009] : null;
}

const LINE_V = `attribute vec3 next; attribute vec4 info; attribute vec3 dash; attribute vec4 tint; uniform vec2 size; uniform vec4 pen;
varying vec4 vTint; varying vec4 vAt; varying vec2 vDash;
void main(){
  vec4 a = projectionMatrix * modelViewMatrix * vec4(position, 1.0), b = projectionMatrix * modelViewMatrix * vec4(next, 1.0);
  vec2 way = (b.xy / b.w - a.xy / a.w) * size * info.w; float far = length(way); way = far > 0.0001 ? way / far : vec2(1.0, 0.0);
  float half_ = max(info.y, dash.z * projectionMatrix[1][1] * size.y / a.w) * 0.5, reach = tint.a > 0.5 ? half_ * ${HALO.toFixed(1)} : half_ + 1.0;
  if (pen.w > 0.5) reach = half_ + 3.0;
  a.xy += vec2(-way.y, way.x) * info.x * reach * 2.0 / size * a.w;
  vTint = tint; vAt = vec4(info.x * reach, half_, info.z, reach); vDash = dash.xy; gl_Position = a;
}`;
// In a drawing on paper (pen.w 1) a colour gets an edge of ink. On blue (2) it shines by itself, and a pale edge would only wash it out. In both, white and grey are ink themselves: the light ones all of it, the grey of a cable half.
const LINE_F = `uniform vec4 pen; varying vec4 vTint; varying vec4 vAt; varying vec2 vDash;
void main(){
  if (vDash.x > 0.0 && fract(vAt.z / vDash.x) > vDash.y) discard;
  float edge = abs(vAt.x);
  if (pen.w > 0.5) {
    float hi = max(vTint.r, max(vTint.g, vTint.b)), lo = min(vTint.r, min(vTint.g, vTint.b)), own = step(0.35, (hi - lo) / max(hi, 0.001)), body = 1.0 - smoothstep(vAt.y - 0.5, vAt.y + 0.5, edge);
    vec3 plain = mix(pen.r < 0.0 ? pen.rgb * 0.5 : vec3(0.15), pen.rgb, smoothstep(0.73, 0.85, hi));
    float rim = own * step(pen.w, 1.5), all_ = mix(body, 1.0 - smoothstep(vAt.y + 1.5, vAt.y + 2.5, edge), rim);
    gl_FragColor = vec4(mix(plain, mix(pen.rgb, vTint.rgb, max(body, 1.0 - rim)), own), 1.0);
    #include <colorspace_fragment>
    gl_FragColor = vec4(gl_FragColor.rgb * all_, all_); return;
  }
  float core = (1.0 - smoothstep(vAt.y - 0.5, vAt.y + 0.5, edge)) * 0.88, halo = vTint.a > 0.5 ? 0.2 * (1.0 - smoothstep(vAt.y, vAt.w, edge)) : 0.0;
  gl_FragColor = vec4(vTint.rgb, 1.0);
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * (core + halo * (1.0 - core)), core);
}`;

/** One line of the network. p: points; px: width on the screen; base: least width in metres; dash: [length in metres, share that is drawn] or null; halo: with a glow. */
export function linkLine(a, b, { color, px, base = 0, dash = null, halo = true, straight = false }) {
  const n = straight ? 1 : Math.max(8, Math.min(20, Math.ceil(a.distanceTo(b) / 0.4))), p = [];
  for (let i = 0; i <= n; i++) p.push(straight ? new THREE.Vector3().lerpVectors(a, b, i / n) : arcPoint(a, b, i / n));
  return { p, color, px, base, dash, halo };
}

/** k: the card, for lines that follow its look. Without it they keep their colours. */
export function linkMesh(lines, order, k = null) {
  const pos = [], next = [], info = [], dash = [], tint = [], index = [], c = new THREE.Color();
  for (const l of lines) {
    let along = 0; c.set(l.color);
    // a whole number of dashes, so that a line begins and ends with one
    const far = l.p.reduce((s, q, i) => (i ? s + q.distanceTo(l.p[i - 1]) : 0), 0), share = l.dash ? l.dash[1] : 1, period = l.dash ? far / (Math.max(1, Math.round(far / l.dash[0] - share)) + share) : 0;
    l.p.forEach((q, i) => {
      if (i) along += q.distanceTo(l.p[i - 1]);
      const last = i === l.p.length - 1, o = l.p[last ? i - 1 : i + 1], n = pos.length / 3;
      for (const side of [-1, 1]) { pos.push(q.x, q.y, q.z); next.push(o.x, o.y, o.z); info.push(side, l.px, along, last ? -1 : 1); dash.push(period, share, l.base); tint.push(c.r, c.g, c.b, l.halo ? 1 : 0); }
      if (!last) index.push(n, n + 1, n + 2, n + 2, n + 1, n + 3);
    });
  }
  const g = new THREE.BufferGeometry(), at = (name, v, n) => g.setAttribute(name, new THREE.Float32BufferAttribute(v, n));
  at("position", pos, 3); at("next", next, 3); at("info", info, 4); at("dash", dash, 3); at("tint", tint, 4); g.setIndex(index);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: LINE_V, fragmentShader: LINE_F, uniforms: { size: { value: new THREE.Vector2(1, 1) }, pen: { value: new THREE.Vector4() } }, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }));
  m.name = "network_links"; m.frustumCulled = false; m.renderOrder = order; m.raycast = () => {};
  m.onBeforeRender = (r) => { const u = m.material.uniforms, p = penOf(k); r.getSize(u.size.value); if (p) u.pen.value.set(...p, k._lookIs.paper ? 1 : 2); else u.pen.value.set(0, 0, 0, 0); };
  return m;
}

const POINT_V = "attribute float px; uniform float ratio; void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_PointSize = px * ratio; }";
const GLOW_F = "void main(){ float r = min(1.0, length(gl_PointCoord - 0.5) * 2.0), k = (1.0 - r) * (1.0 - r); gl_FragColor = vec4(k, 0.43 + 0.57 * k, 1.0, k); }";
const DOT_EDGE = [0.09, 0.08, 0.07], DOT_F = "uniform vec3 edge; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; gl_FragColor = vec4(mix(vec3(1.0), edge, smoothstep(0.62, 0.72, r)), 1.0 - smoothstep(0.88, 1.0, r)); }";
/** Points of light, or white dots with a dark edge. list: [{p, px}] */
export function points(k, list, order, dots) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(list.flatMap((q) => [q.p.x, q.p.y, q.p.z]), 3)); g.setAttribute("px", new THREE.Float32BufferAttribute(list.map((q) => q.px), 1));
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ vertexShader: POINT_V, fragmentShader: dots ? DOT_F : GLOW_F, uniforms: { ratio: { value: 1 }, edge: { value: new THREE.Vector3(...DOT_EDGE) } }, transparent: true, depthTest: false, depthWrite: false, blending: dots ? THREE.NormalBlending : THREE.AdditiveBlending }));
  m.frustumCulled = false; m.renderOrder = order; m.raycast = () => {};
  m.onBeforeRender = (r) => { m.material.uniforms.ratio.value = r.getPixelRatio() * (k._frame_el && k._frame_el.clientWidth < 600 ? 0.8 : 1); m.material.uniforms.edge.value.set(...(penOf(k) || DOT_EDGE)); };
  return m;
}

/** The dark veil, the glow under each node and the pulses along the links. `since`: when the network was opened; the pulses stop half a minute after that, whatever is drawn anew meanwhile. */
export function networkScen(k, group, noder, pulses, since = performance.now()) {
  const veil = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false,
    vertexShader: "varying vec2 v; void main(){ v = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader: "varying vec2 v; void main(){ float m = clamp(length(v * vec2(0.8, 1.0)), 0.0, 1.0); gl_FragColor = vec4(mix(vec3(0.015, 0.07, 0.17), vec3(0.0, 0.015, 0.05), m), 0.7); }" }));
  veil.frustumCulled = false; veil.renderOrder = 19.2; group.add(veil);
  if (noder.length) group.add(points(k, noder.map((n) => ({ p: n.p, px: n.large ? 90 : 44 })), 19.8));
  const runs = () => !k._withoutMotion() && performance.now() - since < FLOW_MS;
  if (!pulses.length || !runs()) return;
  const dots = points(k, pulses.map((f) => ({ p: f(0), px: 18 })), 22.7), at = dots.geometry.getAttribute("position");
  dots.name = "network_pulses"; group.add(dots);
  let waiting = false;
  veil.onBeforeRender = () => {
    dots.visible = runs(); if (!dots.visible) return;
    const now = performance.now() / 2600;
    pulses.forEach((f, i) => { const p = f((now + i * 0.37) % 1); at.setXYZ(i, p.x, p.y, p.z); }); at.needsUpdate = true;
    if (waiting) return; waiting = true;
    setTimeout(() => { waiting = false; if (group.parent && k.isConnected) k._drawNow(); }, 45);
  };
}
