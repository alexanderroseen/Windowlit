// The house in 3D in the themes that have a look of their own, Focus, Neon and Sketch (TEMA-VAL d, TEMA-SKISS). Fetched when one of them is chosen.
// On Low the colours are the same but the lines fewer: each mesh with lines is one more thing to draw, and a weak screen feels that more than the last step.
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
  "sketch-dark": { step: "ACESFilmicToneMapping", theme: "sketch", mode: "dark", low: "0.0052,0.0170,0.0390", high: "0.034,0.082,0.150", ink: "0.50,0.68,0.84", glaze: "0.34,0.16,0.068", strength: 0.6, pencil: 0 },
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
/** What a lamp only just reaches is too dark to keep its colour, and a dark floor would stay blue in a lit room. There the paper is glazed: warmer the more light it has, softly, and what no lamp shines on is as blue as before. */
const glazed = (L) => `
  float dim = smoothstep( 0.25, 0.5, ( hi - lo ) / max( hi, 0.001 ) ) * smoothstep( 0.06, 0.2, hi ) * step( o.b, o.r );
  tone = mix( tone, mix( ${three(L.low)}, ${three(L.glaze)}, s ), dim );`;
const drawnOf = (L) => `vec3 ${L.step}( vec3 color ) { float ink = clamp( max( color.r, max( color.g, color.b ) ) / ${INK.toFixed(1)}, 0.0, 1.0 ); vec3 o = NeutralToneMapping( max( color, vec3( 0.0 ) ) ); float hi = max( o.r, max( o.g, o.b ) ), lo = min( o.r, min( o.g, o.b ) ), l = dot( o, vec3( 0.2126, 0.7152, 0.0722 ) );${laid(L)}
  float keep = max( max( smoothstep( 0.55, 0.65, hi - lo ), smoothstep( 0.3, 0.45, hi - lo ) * ( 1.0 - smoothstep( 0.02, 0.12, lo ) ) ), smoothstep( 0.06, 0.4, hi - lo ) * smoothstep( 0.0, 0.16, o.r - o.b + max( 0.0, o.g - o.b ) ) );
  float s = clamp( 1.12 * l / ( l + ${L.mode === "light" ? "0.028" : "0.045"} ), 0.0, 1.0 ), stroke = smoothstep( 0.28, 0.5, abs( fract( ( gl_FragCoord.x + gl_FragCoord.y ) / 7.0 ) - 0.5 ) );
  vec3 tone = mix( ${three(L.low)}, ${three(L.high)}, s ) * ( 1.0 - ${L.pencil.toFixed(2)} * stroke * ( 1.0 - smoothstep( 0.08, 0.32, s ) ) );${L.glaze ? glazed(L) : ""}
  return mix( mix( tone, ${L.mode === "light" ? `${three(L.high)} * mix( vec3( 1.0 ), pow( o / max( hi, 0.001 ), vec3( 1.0, 0.6, 1.6 ) ), 0.8 )` : `${WARM} * 0.95`}, keep ), ${three(L.ink)}, ink ); }`;
/** The text of three.js with our steps in it. A text without the places leaves everything as it is. */
export function withSteps(chunk) {
  let s = chunk; for (const L of Object.values(LOOKS)) { const at = new RegExp(`vec3 ${L.step}\\( vec3 color \\) \\{[^}]*\\}`); if (!at.test(s) || !/vec3 NeutralToneMapping\(/.test(s)) return null; s = s.replace(at, ""); }
  return s + "\n" + Object.values(LOOKS).map(gradeOf).join("\n");
}
/** A nearly black floor gives nearly nothing back, so the last step cannot see that a lamp shines on it. The surface itself knows how much light it gets, and of which colour:
    under a warm lamp it gives back as much as PAPER does. What only the moon or a white light reaches is not changed. */
const PAPER = 0.16;
export const GLAZED = "WARM_ON_DARK";
export const warmOnDark = `#ifdef ${GLAZED}
{ vec3 got = ( reflectedLight.directDiffuse + reflectedLight.indirectDiffuse ) / max( diffuseColor.rgb, vec3( 0.002 ) ); float most = max( got.r, max( got.g, got.b ) ), least = min( got.r, min( got.g, got.b ) );
  float warm = smoothstep( 0.25, 0.5, ( most - least ) / max( most, 0.001 ) ) * step( got.b, got.r ); outgoingLight += got * warm * max( 0.0, ${PAPER.toFixed(2)} - dot( diffuseColor.rgb, vec3( 0.2126, 0.7152, 0.0722 ) ) ); }
#endif
`;
const DARK = new WeakSet(), LIT = ["MeshStandardMaterial", "MeshPhysicalMaterial", "MeshLambertMaterial", "MeshPhongMaterial"];
/** Asked by every surface as it is drawn, for surfaces come and go. It is made again only when the look is changed. */
export function glazeSurface(scene, m) {
  const on = DARK.has(scene); if (on === !!(m.defines && GLAZED in m.defines)) return;
  const d = { ...m.defines }; if (on) d[GLAZED] = 1; else delete d[GLAZED]; m.defines = d; m.needsUpdate = true;
}
/** On paper what counts is how strong the colour of the light is, and a nearly black floor gives back too little of it: such a room looked unlit. There the floor itself has the colour of its room's lamps,
    as strong as a pale floor shows it. The darker the floor the more: from GREY on it is left alone. A floor in an unlit room, and one with a map of its own on it (heat), are not touched. */
const PAPERS = new WeakMap(), FLOORS = new WeakMap(), BLACK = 0.05, GREY = 0.12, WHITE = new THREE.Color(1, 1, 1), lamp = new THREE.Color();
const floorOf = (k, m) => { const l = k._floor; if (!l) return null; let f = FLOORS.get(l); if (!f || f.n !== l.length) FLOORS.set(l, (f = { n: l.length, of: new Map(l.map((g) => [g.m, g])) })); return f.of.get(m); };
export function colourFloor(k, m) {
  const g = floorOf(k, m), s = g?.room?.strength || 0, base = m.userData.baseColor; if (!(s > 0) || !base) return;
  const dark = 1 - THREE.MathUtils.smoothstep(0.2126 * base.r + 0.7152 * base.g + 0.0722 * base.b, BLACK, GREY), id = g.group?.id; if (!(dark > 0) || (id != null && k._floorExtra?.[id]?.over)) return;
  const chosen = id != null && k._selected === id, near = !!g.group && k._hover === id; lamp.set(g.room.floorColor); if (chosen || near) lamp.lerp(WHITE, chosen ? 0.55 : 0.28);   // as the card marks a pale floor
  const aside = chosen || near || !g.group || k._gaOn ? 0 : k._scen5?.focusGrad?.(!!k._selected) || 0, much = dark * (0.2 + 0.35 * s) * (1 - 0.7 * aside), e = m.emissive, i = m.emissiveIntensity;   // aside: another room is chosen
  const now = [e.r * i, e.g * i, e.b * i], want = [lamp.r, lamp.g, lamp.b].map((v, j) => Math.max(v * much, now[j])); if (want.some((v, j) => v > now[j] + 1e-6)) { e.setRGB(...want); m.emissiveIntensity = 1; }
}
let surfaces = false, asking = false;
const askSurfaces = () => { if (asking) return; asking = true; for (const n of LIT) THREE[n].prototype.onBeforeRender = function (r, scene) { glazeSurface(scene, this); const k = PAPERS.get(scene); if (k) colourFloor(k, this); }; };
const warmSurfaces = () => { askSurfaces(); if (!surfaces) { surfaces = true; THREE.ShaderChunk.opaque_fragment = warmOnDark + THREE.ShaderChunk.opaque_fragment; } };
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

/** THREE.EdgesGeometry, line for line the same, but it knows a corner by whole numbers instead of by a text: a house has a hundred thousand of them. */
export function edgesOf(geometry, angle) {
  const p = geometry.getAttribute("position"), idx = geometry.getIndex(), count = idx ? idx.count : p.count, least = Math.cos(THREE.MathUtils.DEG2RAD * angle), out = [];
  const table = (n) => new Int32Array(2 ** Math.ceil(Math.log2(Math.max(8, n * 2)))).fill(-1), R = (v) => Math.round(v * 1e4);
  const X = new Float64Array(p.count), Y = new Float64Array(p.count), Z = new Float64Array(p.count), id = new Int32Array(p.count), T = table(p.count), tm = T.length - 1;
  for (let i = 0; i < p.count; i++) {
    const x = (X[i] = R(p.getX(i))), y = (Y[i] = R(p.getY(i))), z = (Z[i] = R(p.getZ(i))); let h = (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)); h = (h ^ (h >>> 15)) & tm;
    for (;;) { const j = T[h]; if (j < 0) { T[h] = id[i] = i; break; } if (X[j] === x && Y[j] === y && Z[j] === z) { id[i] = j; break; } h = (h + 1) & tm; }
  }
  // Every side of a triangle in the order it came: its corners, and the way its surface faces until the triangle on the other side has come.
  const A = new Int32Array(count), B = new Int32Array(count), I = new Int32Array(count), J = new Int32Array(count), N = new Float64Array(count * 3), open = new Uint8Array(count), E = table(count), em = E.length - 1; let n = 0;
  const slot = (a, b) => { let h = Math.imul(a, 73856093) ^ Math.imul(b, 19349663); h = (h ^ (h >>> 15)) & em; while (E[h] >= 0 && (A[E[h]] !== a || B[E[h]] !== b)) h = (h + 1) & em; return h; };
  const put = (i) => out.push(p.getX(i), p.getY(i), p.getZ(i)), tri = new THREE.Triangle(), u = new THREE.Vector3(), c = [0, 0, 0];
  for (let i = 0; i + 2 < count; i += 3) {
    for (let j = 0; j < 3; j++) c[j] = idx ? idx.getX(i + j) : i + j; const [q, r, s] = c; if (id[q] === id[r] || id[r] === id[s] || id[s] === id[q]) continue;
    tri.a.fromBufferAttribute(p, q); tri.b.fromBufferAttribute(p, r); tri.c.fromBufferAttribute(p, s); tri.getNormal(u);
    for (let j = 0; j < 3; j++) {
      const v = c[j], w = c[(j + 1) % 3], back = E[slot(id[w], id[v])];
      if (back >= 0 && open[back]) { if (u.x * N[back * 3] + u.y * N[back * 3 + 1] + u.z * N[back * 3 + 2] <= least) { put(v); put(w); } open[back] = 0; continue; }
      const at = slot(id[v], id[w]); if (E[at] < 0) { E[at] = n; A[n] = id[v]; B[n] = id[w]; I[n] = v; J[n] = w; N[n * 3] = u.x; N[n * 3 + 1] = u.y; N[n * 3 + 2] = u.z; open[n++] = 1; }
    }
  }
  for (let i = 0; i < n; i++) if (open[i]) { put(I[i]); put(J[i]); }
  return new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(out, 3));
}

const much = (o) => (o.geometry.index || o.geometry.getAttribute("position")).count;
/** For a weak screen: every wall, the roof (which is hidden when the rooms are seen, and costs nothing then), and what has most to draw. */
const few = (l) => { const must = (o) => isWall(o) || /^tak_/.test(o.name || ""); return [...l.filter(must), ...l.filter((o) => !must(o)).sort((a, b) => much(b) - much(a)).slice(0, 35)]; };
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
  /** weak: a weak screen. The walls and what matters most get lines, and a room somebody goes close to gets its outline only. */
  constructor(k, look, weak = false) {
    this.k = k; this.look = look; this.weak = weak; this.room = null; this.mark = []; this.lines = []; if (!prepare()) return;
    // paper: light that is added to it is only white (tree-light.js)
    const L = LOOKS[look], r = k._renderer, scen = k._scen; this.paper = L.pencil != null && L.mode === "light"; this.was = [r.toneMapping, scen.background];
    if (k._data && !k._pictureMoon) k._pictureMoon = this.moon = { ...pictureMoon(startView(k._data)), strength: 0.28 };   // the same soft light on the front at noon as at night: the real moon is often down by day, and the house would be black
    r.toneMapping = THREE[L.step]; scen.background = this.ground = new THREE.Color(colours(look).bg); const drawn = L.pencil != null; this.ink = drawn && k._composer ? INK : null; if (drawn) { askSigns(); DRAWINGS.add(scen); this.scen = scen; } if (L.glaze) { this.glazes = true; warmSurfaces(); DARK.add(scen); } if (this.paper) { askSurfaces(); PAPERS.set(scen, k); }
    this.mat = new Map(); let walls = []; scen.traverse((o) => { if (isWall(o) || drawn && isDrawn(o)) walls.push(o); });
    if (weak) walls = few(walls);
    for (const o of walls) {
      const m0 = [].concat(o.material)[0]; if (!m0) continue;
      let m = this.mat.get(m0); if (!m) this.mat.set(m0, m = new THREE.LineBasicMaterial({ color: drawn ? new THREE.Color(INK, INK, INK) : L.line, fog: !drawn, transparent: true, opacity: isWall(o) ? L.strength : L.strength * 0.7, depthWrite: false, toneMapped: drawn, clippingPlanes: m0.clippingPlanes, clipIntersection: m0.clipIntersection }));
      const e = edgesOf(o.geometry, 40), g = drawn ? byHand(e, isWall(o) ? 0 : SHORT) : e; if (drawn && !g.getAttribute("position").count) { g.dispose(); continue; }
      const l = new THREE.LineSegments(g, m); l.name = "look_edge"; l.raycast = () => {}; l.renderOrder = 3; o.add(l); this.lines.push(l);
    }
  }
  /** The room somebody has gone close to: its floor gets an outline in the colour of what is chosen, and its furniture fine edges. The whole home has neither, that would only be noise. Asked every picture, worked out when the room changes. */
  near() {
    const k = this.k; if (!this.was) return; const c = k._controls, close = !!c && !k._rest && !k._gaOn && k._lookPause == null && k._cam.position.distanceTo(c.target) < (this.room ? NEAR + 2 : NEAR), r = close ? viewRoom(k) : null;
    if (r === this.room) return; this.room = r; this.unmark(); if (!r) return;
    const y = (r.y || 0) + 0.07, P = r.poly && r.poly.length > 2 ? r.poly : [[r.box[0], r.box[1]], [r.box[2], r.box[1]], [r.box[2], r.box[3]], [r.box[0], r.box[3]]], main = colours(this.look).main;
    this.mark = [[band(P, y), new THREE.MeshBasicMaterial({ color: main, transparent: true, opacity: 0.85, depthWrite: false, toneMapped: false, side: THREE.DoubleSide })], [this.weak ? null : furnitureEdges(k, r), new THREE.LineBasicMaterial({ color: main, transparent: true, opacity: this.look === "neon" ? 0.9 : 0.4, depthWrite: false, toneMapped: false })]]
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
    const { k, was } = this; this.ink = null; if (this.scen) { DRAWINGS.delete(this.scen); DARK.delete(this.scen); if (PAPERS.delete(this.scen) && k._scen === this.scen) k._floorColor?.(); } if (!was) return; this.was = null; if (this.moon && k._pictureMoon === this.moon) k._pictureMoon = null; if (k._renderer) k._renderer.toneMapping = was[0]; if (k._scen && k._scen.background === this.ground) k._scen.background = was[1];
  }
}
