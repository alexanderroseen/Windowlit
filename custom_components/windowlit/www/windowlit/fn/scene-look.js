// The house in 3D in the themes that have a look of their own, Focus, Neon and Sketch (TEMA-VAL d, TEMA-SKISS). Fetched when one of them is chosen, never on Low.
// The same model, materials and lamps: only the last step, from light to the colours of the screen, is another one. What is dark or grey takes the colours of the theme;
// what has a strong colour of its own, above all the light of a lamp, but also a flag, keeps it, so what is on is still the first thing that is seen. Nothing in the scene is changed, so going back is exact.
import { THREE } from "../overview.js";
import { THEMES, measuresOn } from "./themes.js";
import { viewRoom } from "./room-at.js";
import { pictureMoon } from "./astro.js";
import { startView } from "./house-frame.js";

/* Four of the steps that three.js has and that nothing here uses are given a new content. A look has to have one of its own: programs are kept by which step they have. */
export const LOOKS = {
  focus: { step: "CustomToneMapping", low: "0.0018,0.0022,0.0022", high: "0.170,0.195,0.188", line: "#dfe9e6", strength: 0.42 },
  neon: { step: "CineonToneMapping", low: "0.0018,0.0018,0.0044", high: "0.075,0.062,0.235", line: "#56e1ff", strength: 0.8 },
  sketch: { step: "ReinhardToneMapping", theme: "sketch", mode: "light", low: "0.50,0.46,0.38", high: "0.913,0.871,0.753", ink: "0.030,0.028,0.024", strength: 0.7, pencil: 0.3 },
  "sketch-dark": { step: "ACESFilmicToneMapping", theme: "sketch", mode: "dark", low: "0.0052,0.0170,0.0390", high: "0.034,0.082,0.150", ink: "0.50,0.68,0.84", strength: 0.6, pencil: 0 },
};
const colours = (look) => THEMES[LOOKS[look].theme || look][LOOKS[look].mode || "dark"];
const three = (f) => `vec3( ${f} )`;
/** A warm lamp on a wall that the moon shines on: orange and blue make pink. The blue goes, but a lamp that is pink or violet by choice is much stronger in its colour and stays so. */
const WARM = "vec3( o.rg, o.r > o.g ? min( o.b, mix( o.g - 0.5 * ( o.r - o.g ), o.b, smoothstep( 0.45, 0.6, ( hi - lo ) / max( hi, 0.001 ) ) ) ) : o.b )";
/** Light that is laid over a surface is added to colours that have already been through the step, so it may not go through it once more: it would get an edge where the step begins to keep a colour,
    and orange on a blue wall would be pink. It comes softly, and what is warm brings no blue. On paper there is nothing to add to: a lit wall is coloured in by its own light. */
export const LAYER = "LIGHT_LAYER";
const laid = (L) => `\n#ifdef ${LAYER}\n  return ${L.mode === "light" ? "vec3( 0.0 )" : "vec3( o.rg * 0.8, o.b * ( 0.8 - 0.7 * smoothstep( 0.0, 0.4, ( o.r - o.b ) / max( hi, 0.001 ) ) ) )"};\n#endif\n`;
/** From light to colour: o is what Graphite shows. keep: how much of its own colour it has. tone: snow in the sun is not much lighter than a wall at night, but what is quite white can still be read. */
export const gradeOf = (L) => (L.pencil != null ? drawnOf(L) : `vec3 ${L.step}( vec3 color ) { vec3 o = NeutralToneMapping( color ); float hi = max( o.r, max( o.g, o.b ) ), lo = min( o.r, min( o.g, o.b ) ), l = dot( o, vec3( 0.2126, 0.7152, 0.0722 ) );${laid(L)}
  float keep = max( max( smoothstep( 0.55, 0.65, hi - lo ), smoothstep( 0.3, 0.45, hi - lo ) * ( 1.0 - smoothstep( 0.02, 0.12, lo ) ) ), smoothstep( 0.06, 0.4, hi - lo ) * smoothstep( 0.0, 0.16, o.r - o.b + max( 0.0, o.g - o.b ) ) );
  vec3 tone = ${three(L.low)} + ${three(L.high)} * ( 0.9 * pow( max( l, 0.0 ), 1.1 ) / ( l + 0.22 ) ) + vec3( 0.6 * pow( clamp( l, 0.0, 1.0 ), 24.0 ) );
  return mix( tone, ${WARM} * 0.95, keep ); }`);
/** A drawing: from the shade of the pencil to the bare paper, with strokes where it is darkest. What is lit is coloured in, as with a crayon: on paper it takes light away, on blue it shines.
    A line of the pencil is less than no light (INK), which nothing else in the scene is: that is how it is told from a dark wall. */
const INK = -4;
const drawnOf = (L) => `vec3 ${L.step}( vec3 color ) { float ink = clamp( max( color.r, max( color.g, color.b ) ) / ${INK.toFixed(1)}, 0.0, 1.0 ); vec3 o = NeutralToneMapping( max( color, vec3( 0.0 ) ) ); float hi = max( o.r, max( o.g, o.b ) ), lo = min( o.r, min( o.g, o.b ) ), l = dot( o, vec3( 0.2126, 0.7152, 0.0722 ) );${laid(L)}
  float keep = max( max( smoothstep( 0.55, 0.65, hi - lo ), smoothstep( 0.3, 0.45, hi - lo ) * ( 1.0 - smoothstep( 0.02, 0.12, lo ) ) ), smoothstep( 0.06, 0.4, hi - lo ) * smoothstep( 0.0, 0.16, o.r - o.b + max( 0.0, o.g - o.b ) ) );
  float s = clamp( 1.12 * l / ( l + ${L.mode === "light" ? "0.028" : "0.045"} ), 0.0, 1.0 ), stroke = smoothstep( 0.28, 0.5, abs( fract( ( gl_FragCoord.x + gl_FragCoord.y ) / 7.0 ) - 0.5 ) );
  vec3 tone = mix( ${three(L.low)}, ${three(L.high)}, s ) * ( 1.0 - ${L.pencil.toFixed(2)} * stroke * ( 1.0 - smoothstep( 0.08, 0.32, s ) ) );
  return mix( mix( tone, ${L.mode === "light" ? `${three(L.high)} * mix( vec3( 1.0 ), pow( o / max( hi, 0.001 ), vec3( 1.0, 0.6, 1.6 ) ), 0.8 )` : `${WARM} * 0.95`}, keep ), ${three(L.ink)}, ink ); }`;
/** The text of three.js with our steps in it. A text without the places leaves everything as it is. */
export function withSteps(chunk) {
  let s = chunk; for (const L of Object.values(LOOKS)) { const at = new RegExp(`vec3 ${L.step}\\( vec3 color \\) \\{[^}]*\\}`); if (!at.test(s) || !/vec3 NeutralToneMapping\(/.test(s)) return null; s = s.replace(at, ""); }
  return s + "\n" + Object.values(LOOKS).map(gradeOf).join("\n");
}
let ready = null;
const prepare = () => { if (ready === null) { const s = withSteps(THREE.ShaderChunk.tonemapping_pars_fragment); ready = !!s; if (s) THREE.ShaderChunk.tonemapping_pars_fragment = s; } return ready; };

const DRAWN = /^(samling_|samlat_|fm_|mobel_|tak|fonster_|garageport)/, isDrawn = (o) => o.isMesh && !o.isInstancedMesh && DRAWN.test(o.name || "") && ![].concat(o.material)[0]?.transparent;
const SHORT = 0.15;   // metres: what is smaller is only a blot when the whole home is seen
/** Edges as somebody draws them: a long one is drawn twice, not quite the same, and a little past the corner. The same every time, so nothing trembles. */
export function byHand(edges, least = 0) {
  const p = edges.getAttribute("position").array, out = [], r = (i) => { const x = Math.sin(i * 12.9898) * 43758.5453; return x - Math.floor(x) - 0.5; };
  for (let i = 0; i < p.length; i += 6) {
    const a = [p[i], p[i + 1], p[i + 2]], b = [p[i + 3], p[i + 4], p[i + 5]], d = b.map((v, j) => v - a[j]), l = Math.hypot(...d); if (l < least) continue; if (l < 0.5) { out.push(...a, ...b); continue; }
    for (const s of [0, 1]) { const o = Math.min(0.07, l * 0.03) * (s ? 0.6 : 1) / l, w = s ? 0.035 : 0.008; a.forEach((v, j) => out.push(v - d[j] * o + r(i + j + 31 * s) * w)); b.forEach((v, j) => out.push(v + d[j] * o + r(i + j + 57 + 31 * s) * w)); }
  }
  edges.setAttribute("position", new THREE.Float32BufferAttribute(out, 3)); return edges;
}

/* The signs in the scene are white words on a dark plate, and the last step would make both of them paper. In a drawing the words are ink. Asked by every sign as it is drawn, for signs come and go. */
const DRAWINGS = new WeakSet(), SIGNS = new WeakMap(); let asked = false;
export function inkSign(r, scene, m) {
  if (m.depthTest || m.blending !== THREE.NormalBlending) return;   // the glow of a lamp, the sun and the moon
  const was = SIGNS.get(m), on = DRAWINGS.has(scene) && (m.toneMapped || !!r.getRenderTarget());   // drawn straight on the screen without the last step it can be read as it is
  if (on && !was) { SIGNS.set(m, m.color.clone()); m.color.setScalar(INK); } else if (!on && was) { m.color.copy(was); SIGNS.delete(m); }
}
const askSigns = () => { if (!asked) { asked = true; THREE.SpriteMaterial.prototype.onBeforeRender = function (r, scene) { inkSign(r, scene, this); }; } };

const isWall = (o) => o.isMesh && !o.isInstancedMesh && /^(vagg_|samling_v\|(vagg|wall)$|samlat_(vagg|wall))/.test(o.name || "");

const NEAR = 11, WIDE = 0.05, MOST = 60000;   // metres from the eye to what it looks at; metres; corners: a room with more than that gets its outline only
/** The corners of a floor, moved in from the walls. */
function inset(P, d) {
  const s = Math.sign(P.reduce((q, [a, b], i) => { const [c, e] = P[(i + 1) % P.length]; return q + a * e - c * b; }, 0)) || 1;
  const n = P.map(([a, b], i) => { const [c, e] = P[(i + 1) % P.length], l = Math.hypot(c - a, e - b) || 1; return [-(e - b) / l * s, (c - a) / l * s]; });
  return P.map(([x, z], i) => { const u = n[(i + P.length - 1) % P.length], v = n[i], t = d / Math.max(0.3, 1 + u[0] * v[0] + u[1] * v[1]); return [x + (u[0] + v[0]) * t, z + (u[1] + v[1]) * t]; });
}
/** The outline of a floor as a flat band inside the walls. */
export function band(poly, y, w = WIDE) {
  const P = poly.filter(([a, b], i) => { const [c, d] = poly[(i + 1) % poly.length]; return Math.hypot(c - a, d - b) > 0.02; }); if (P.length < 3) return null;
  const o = inset(P, 0.09), q = inset(P, 0.09 + w), v = []; P.forEach((_, i) => { const j = (i + 1) % P.length, at = ([x, z]) => v.push(x, y, z); at(o[i]); at(o[j]); at(q[j]); at(o[i]); at(q[j]); at(q[i]); });
  return new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(v, 3));
}
/** The edges of what stands in the room, in one set of lines. Furniture lies in the big shared meshes, each with its own place in them, or has a mesh of its own. */
export function furnitureEdges(k, r) {
  const parts = [], v = new THREE.Vector3(), out = [], b = r.box, y0 = (r.y || 0) - 0.1, y1 = (r.y || 0) + (r.ceilHeight || 2.6), names = new Set((k._data.object || []).filter((o) => o.fm).map((o) => o.n));
  const take = (mesh, s, len) => { const p = mesh.geometry.getAttribute("position"); if (!p || mesh.geometry.index && s != null) return; const g = mesh.geometry.index ? mesh.geometry.toNonIndexed().getAttribute("position") : p, from = (s || 0) / 3, n = len != null ? len / 3 : g.count, w = []; mesh.updateWorldMatrix(true, false);
    for (let i = from; i < from + n; i++) { v.fromBufferAttribute(g, i).applyMatrix4(mesh.matrixWorld); w.push(v.x, v.y, v.z); } return w; };
  const inside = (w) => { let x = 0, y = 0, z = 0; const n = w.length / 3; for (let i = 0; i < w.length; i += 3) { x += w[i]; y += w[i + 1]; z += w[i + 2]; } x /= n; y /= n; z /= n; return n > 2 && x > b[0] && x < b[2] && z > b[1] && z < b[3] && y > y0 && y < y1; };
  for (const l of Object.values(k._mobPart || {})) { const w = l.filter((p) => p.mesh.visible).map((p) => take(p.mesh, p.s, p.len)).filter(Boolean); if (inside(w.flat())) parts.push(...w); }
  for (const n of names) { const w = ((k._meshPerName || {})[n] || []).filter((m) => m.visible && !m.isInstancedMesh).map((m) => take(m)).filter(Boolean); if (inside(w.flat())) parts.push(...w); }
  if (!parts.length || parts.reduce((s, w) => s + w.length / 3, 0) > MOST) return null;
  for (const w of parts) { const g = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(w, 3)), e = new THREE.EdgesGeometry(g, 40); for (const q of e.getAttribute("position").array) out.push(q); g.dispose(); e.dispose(); }
  const g = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(out, 3)); g.isLines = true; return g;
}

export class SceneLook {
  constructor(k, look) {
    this.k = k; this.look = look; this.room = null; this.mark = []; this.lines = []; if (!prepare()) return;
    // paper: light that is added to it is only white (tree-light.js)
    const L = LOOKS[look], r = k._renderer, scen = k._scen; this.paper = L.pencil != null && L.mode === "light"; this.was = [r.toneMapping, scen.background];
    if (k._data && !k._pictureMoon) k._pictureMoon = this.moon = { ...pictureMoon(startView(k._data)), strength: 0.28 };   // the same soft light on the front at noon as at night: the real moon is often down by day, and the house would be black
    r.toneMapping = THREE[L.step]; scen.background = this.ground = new THREE.Color(colours(look).bg); const drawn = L.pencil != null; if (drawn) { askSigns(); DRAWINGS.add(scen); this.scen = scen; }
    this.mat = new Map(); const walls = []; scen.traverse((o) => { if (isWall(o) || drawn && isDrawn(o)) walls.push(o); });
    for (const o of walls) {
      const m0 = [].concat(o.material)[0]; if (!m0) continue;
      let m = this.mat.get(m0); if (!m) this.mat.set(m0, m = new THREE.LineBasicMaterial({ color: drawn ? new THREE.Color(INK, INK, INK) : L.line, fog: !drawn, transparent: true, opacity: isWall(o) ? L.strength : L.strength * 0.7, depthWrite: false, toneMapped: drawn, clippingPlanes: m0.clippingPlanes, clipIntersection: m0.clipIntersection }));
      const e = new THREE.EdgesGeometry(o.geometry, 40), g = drawn ? byHand(e, isWall(o) ? 0 : SHORT) : e; if (drawn && !g.getAttribute("position").count) { g.dispose(); continue; }
      const l = new THREE.LineSegments(g, m); l.name = "look_edge"; l.raycast = () => {}; l.renderOrder = 3; o.add(l); this.lines.push(l);
    }
  }
  /** The room somebody has gone close to: its floor gets an outline in the colour of what is chosen, and its furniture fine edges. The whole home has neither, that would only be noise. Asked every picture, worked out when the room changes. */
  near() {
    const k = this.k; if (!this.was) return; const c = k._controls, close = !!c && !k._rest && !k._gaOn && k._lookPause == null && k._cam.position.distanceTo(c.target) < (this.room ? NEAR + 2 : NEAR), r = close ? viewRoom(k) : null;
    if (r === this.room) return; this.room = r; this.unmark(); if (!r) return;
    const y = (r.y || 0) + 0.07, P = r.poly && r.poly.length > 2 ? r.poly : [[r.box[0], r.box[1]], [r.box[2], r.box[1]], [r.box[2], r.box[3]], [r.box[0], r.box[3]]], main = colours(this.look).main;
    this.mark = [[band(P, y), new THREE.MeshBasicMaterial({ color: main, transparent: true, opacity: 0.85, depthWrite: false, toneMapped: false, side: THREE.DoubleSide })], [furnitureEdges(k, r), new THREE.LineBasicMaterial({ color: main, transparent: true, opacity: this.look === "neon" ? 0.9 : 0.4, depthWrite: false, toneMapped: false })]]
      .filter(([g]) => g).map(([g, m]) => { const o = g.isLines ? new THREE.LineSegments(g, m) : new THREE.Mesh(g, m); o.name = "look_room"; o.raycast = () => {}; o.renderOrder = 4; k._scen.add(o); return o; });
  }
  /** The measures of a drawing, over the picture that was just drawn. Their file is fetched the first time they are wanted. */
  measure() {
    if (!this.scen || !this.was) return; if (!measuresOn()) { this.sizes?.off(); this.sizes = null; return; } if (this.sizes) { this.sizes.frame(this.room?.id); return; } if (this.asked) return; this.asked = true;
    import("./scene-measures.js").then((m) => { this.asked = false; if (!this.was || !measuresOn() || this.sizes) return; this.sizes = new m.SceneMeasures(this.k, colours(this.look)); this.sizes.frame(this.room?.id); }).catch(() => {});   // without the file it is a drawing without measures
  }
  unmark() { for (const o of this.mark || []) { o.parent?.remove(o); o.geometry.dispose(); o.material.dispose(); } this.mark = []; }
  off() {
    this.unmark(); this.room = null; this.sizes?.off(); this.sizes = null;
    for (const l of this.lines) { l.parent?.remove(l); l.geometry.dispose(); } this.lines = []; for (const m of this.mat?.values() || []) m.dispose();
    const { k, was } = this; if (this.scen) DRAWINGS.delete(this.scen); if (!was) return; this.was = null; if (this.moon && k._pictureMoon === this.moon) k._pictureMoon = null; if (k._renderer) k._renderer.toneMapping = was[0]; if (k._scen && k._scen.background === this.ground) k._scen.background = was[1];
  }
}
