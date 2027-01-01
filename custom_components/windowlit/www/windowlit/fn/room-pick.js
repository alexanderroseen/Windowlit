/* The chosen room in Focus and Focus green. Every surface knows by itself whether it is in that room, so the floor, the walls and the furniture change together and nothing more has to be drawn, except one line round the room.
   Focus: the chosen room is as its lamps light it, and the others step back but keep a trace of the colour of theirs. Focus green: the chosen room is green, and the others are grey.
   Signs and the dots of the lamps are not touched: they tell which other rooms are lit. */
import { THREE } from "../overview.js";
import { shownStorey, floorOf, wallFit } from "./wall-light.js";
import { loopsOf } from "./floor-holes.js";

const MOST = 24, SIZE = (MOST + 2) * 4, HIGH = 2.6, BESIDE = 0.3;   // corners of the chosen rooms; metres: the part of a room that counts, and how far outside its rooms the house goes
const NAMES = "defined( LOOK_FOCUS ) || defined( LOOK_FOCUSGREEN )", IN_USE = `( ${NAMES} ) && ( ! defined( NOT_LIT ) || defined( LIGHT_LAYER ) )`;
const DECLARED = `
#if ${NAMES}
varying vec3 vPickAt; uniform vec4 pickRoom[ ${MOST + 2} ];
#endif
`, PLACED = `
#if ${NAMES}
vPickAt = cameraPosition + transpose( mat3( viewMatrix ) ) * mvPosition.xyz;
#endif
`;
/** pickRoom: how much, how many sides, from which height, to which height; the box round the house; then the sides of the chosen rooms, x z x z. */
export const pickStyles = `#if ${IN_USE}
if ( pickRoom[ 0 ].x > 0.0 && vPickAt.y > pickRoom[ 0 ].z && vPickAt.y < pickRoom[ 0 ].w ) { vec2 at = vPickAt.xz; vec4 house = pickRoom[ 1 ]; bool within = false;
  if ( at.x > house.x && at.x < house.z && at.y > house.y && at.y < house.w ) {
    int sides = int( pickRoom[ 0 ].y + 0.5 ); for ( int i = 0; i < ${MOST}; i ++ ) { if ( i >= sides ) break; vec4 s = pickRoom[ i + 2 ]; if ( ( s.y > at.y ) != ( s.w > at.y ) && at.x < ( s.z - s.x ) * ( at.y - s.y ) / ( s.w - s.y ) + s.x ) within = ! within; }
    float light = dot( outgoingLight, vec3( 0.2126, 0.7152, 0.0722 ) );
    #ifdef LIGHT_LAYER
      float least = 0.0;   // it is added to a surface that has it already
    #else
      float least = 1.0;
    #endif
    if ( within ) {
      #ifdef LOOK_FOCUSGREEN
        #ifdef LIGHT_LAYER
          vec3 green = vec3( -0.40, 0.80, 0.50 ) * light;
        #else
          vec3 green = mix( vec3( -0.0375, 0.075, 0.045 ), vec3( -0.40, 0.80, 0.50 ), light / ( light + 0.30 ) );   // less than no red: scene-look.js knows it by that
        #endif
        outgoingLight = mix( outgoingLight, green, pickRoom[ 0 ].x );
      #endif
    } else {
      #if ! defined( ON_GROUND ) && ! defined( ON_DECK )
        #ifdef LOOK_FOCUSGREEN
          vec3 aside = vec3( light * 0.42 + 0.008 * least );
        #else
          vec3 aside = mix( vec3( light ), outgoingLight, 0.75 ) * 0.38 + 0.006 * least;
        #endif
        outgoingLight = mix( outgoingLight, aside, pickRoom[ 0 ].x );
      #endif
    }
  } }
#endif
`;
/** What a look with a chosen room needs in the shaders of three.js, once. The numbers lie in one list that every material reads; it is filled in for the home that is drawn. */
const NOW = new Float32Array(SIZE), OF = new WeakMap(); let given = null, ready = false;
export function preparePicks() {
  if (ready) return; ready = true; const C = THREE.ShaderChunk; C.common += DECLARED; C.project_vertex += PLACED;
  for (const n of ["basic", "lambert", "phong", "standard", "physical"]) THREE.ShaderLib[n].uniforms.pickRoom = { value: NOW };
}
/** Asked by every surface as it is drawn: two homes on one page have a chosen room each. */
export function givePick(scene) { const p = OF.get(scene); if (p && p !== given) { NOW.set(p); given = p; } }

const cornersOf = (r) => { const p = r.poly && r.poly.length > 2 ? r.poly : null, [a, b, c, d] = r.box || []; return p || [[a, b], [c, b], [c, d], [a, d]]; };
export function inside(P, x, z) { let is = false; P.forEach(([a, b], i) => { const [c, d] = P[(i + 1) % P.length]; if (b > z !== d > z && x < (c - a) * (z - b) / (d - b) + a) is = !is; }); return is; }
/** The numbers for the shader. More corners than there is place for: the rooms are taken as boxes, and what still does not fit is left out. */
export function pickNumbers(rooms, house, much, to = new Float32Array(SIZE)) {
  let shapes = rooms.map(cornersOf); if (shapes.reduce((n, p) => n + p.length, 0) > MOST) shapes = rooms.map((r) => cornersOf({ box: r.box || [Math.min(...r.poly.map((p) => p[0])), Math.min(...r.poly.map((p) => p[1])), Math.max(...r.poly.map((p) => p[0])), Math.max(...r.poly.map((p) => p[1]))] }));
  const sides = []; for (const P of shapes) if (sides.length + P.length <= MOST) P.forEach((p, i) => sides.push([...p, ...P[(i + 1) % P.length]]));
  const y = rooms.map(floorOf); to.fill(0); to.set([much, sides.length, Math.min(...y) - 0.25, Math.max(...y) + HIGH]);
  to.set([0, 1, 2, 3].map((i) => { const all = [...house, ...shapes].flat().map((p) => p[i % 2]); return i < 2 ? Math.min(...all) - BESIDE : Math.max(...all) + BESIDE; }), 4); sides.forEach((s, i) => to.set(s, 8 + i * 4)); return to;
}
/** The line round the chosen rooms, along the top of their walls, where nothing hides it from any side: green, and a dark one inside it, so that it is seen on a lit floor too. Not between two parts of the same room. */
export function edgeOf(rooms, wide, colour, dark, high = 2.4) {
  const shapes = rooms.map((r) => ({ P: cornersOf(r), y: floorOf(r) + high + 0.02 })), pos = [], col = [];
  for (const { P: whole, y } of shapes) for (const raw of loopsOf(whole)) {   // the outline, and a line round each hole in the floor
    const P = raw.filter(([a, b], i) => { const [c, d] = raw[(i + 1) % raw.length]; return Math.hypot(c - a, d - b) > 0.02; }); if (P.length < 3) continue;
    const turn = Math.sign(whole.reduce((q, [a, b], i) => { const [c, d] = whole[(i + 1) % whole.length]; return q + a * d - c * b; }, 0)) || 1, n = P.map(([a, b], i) => { const [c, d] = P[(i + 1) % P.length], l = Math.hypot(c - a, d - b); return [-(d - b) / l * turn, (c - a) / l * turn]; });
    const at = (t) => P.map(([x, z], i) => { const u = n[(i + P.length - 1) % P.length], v = n[i], s = t / Math.max(0.3, 1 + u[0] * v[0] + u[1] * v[1]); return [x + (u[0] + v[0]) * s, z + (u[1] + v[1]) * s]; }), rings = [0, wide, wide * 1.7].map(at);
    P.forEach(([a, b], i) => {
      const j = (i + 1) % P.length, [c, d] = P[j]; if ([0.2, 0.5, 0.8].every((t) => shapes.some((s) => s.P !== whole && inside(s.P, a + (c - a) * t - n[i][0] * 0.25, b + (d - b) * t - n[i][1] * 0.25)))) return;
      [colour, dark].forEach((k, r) => { for (const [ring, q] of [[r, i], [r, j], [r + 1, j], [r, i], [r + 1, j], [r + 1, i]]) { pos.push(rings[ring][q][0], y, rings[ring][q][1]); col.push(k.r, k.g, k.b); } });
    });
  }
  return pos.length ? new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)).setAttribute("color", new THREE.Float32BufferAttribute(col, 3)) : null;
}

export class RoomPick {
  constructor(k, colour) { this.k = k; this.scen = k._scen; this.colour = new THREE.Color(colour); this.dark = new THREE.Color("#04110c"); this.list = new Float32Array(SIZE); this.key = ""; this.edge = null; this.rooms = null; OF.set(this.scen, this.list); preparePicks(); }
  /** Rooms with a map of their own on the floor (heat, light level) keep its colours: there only the line shows which one is chosen. */
  mapped() { const k = this.k; return !!(k._lightLevel && k._lightLevel.turnedOn) || Object.values(k._floorExtra || {}).some((x) => x && x.over); }
  /** So wide that it is about three points on the screen, whether the whole home is seen or one room. */
  wide() { const k = this.k, c = k._cam, far = c && k._controls ? c.position.distanceTo(k._controls.target) : 15, high = k._canvas?.clientHeight || 600, m = c?.isOrthographicCamera ? (c.top - c.bottom) / (c.zoom || 1) : 2 * far * Math.tan((c?.fov || 45) * Math.PI / 360); return Math.min(0.18, Math.max(0.06, Math.round(3 * m / high / 0.03) * 0.03)); }
  frame() {
    this.update(); if (!this.edge) return; const f = wallFit(this.k, this.storey), e = this.edge;   // the walls are lowered and raised
    if (e.scale.y !== f.s || e.position.y !== f.y) { e.scale.y = f.s; e.position.y = f.y; e.updateMatrixWorld(true); }
  }
  update() {
    const k = this.k, g = k._selected && k._groupData ? k._groupData(k._selected) : null, data = k._data, own = g && data && k._storeys?.apart && !k._storeys.apart.storeyOnly ? (data.room || []).find((r) => g.room?.includes(r.id)) : null;   // with all floors apart every one of them is seen
    const storey = own ? own.storey || 0 : data ? (g || !this.rooms ? shownStorey(k) : this.rooms[0].storey || 0) : 0; this.storey = storey;
    const much = k._displayMode === 1 && !k._gaOn && k._lookPause == null && !k._rest?.idling ? k._scen5?.focusGrad?.(!!k._selected) || 0 : 0;
    if (g && data) { const l = (data.room || []).filter((r) => g.room?.includes(r.id) && (r.box || r.poly) && (r.storey || 0) === storey); this.rooms = l.length ? l : null; }
    const show = much > 0.01 && !!this.rooms, wide = show ? this.wide() : 0, key = show ? [this.rooms.map((r) => r.id).join(), storey, much.toFixed(3), this.mapped(), wide].join("|") : "";
    if (key === this.key && this.data === data) return; const shape = show ? [this.rooms.map((r) => r.id).join(), storey, wide].join("|") : ""; this.key = key;
    if (!show) { this.list.fill(0); given = null; this.clear(); this.data = data; return; }
    pickNumbers(this.rooms, (data.room || []).filter((r) => !r.outdoor && (r.box || r.poly) && (r.storey || 0) === storey).map(cornersOf), this.mapped() ? 0 : much, this.list); given = null;
    if (shape !== this.shape || this.data !== data) { this.clear(); this.shape = shape; const e = edgeOf(this.rooms, wide, this.colour, this.dark, data.ceilHeight || 2.4); if (e) { this.edge = new THREE.Mesh(e, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, depthTest: false, toneMapped: false, side: THREE.DoubleSide }));   // a picture on the wall or a lamp above it does not break the line
      this.edge.name = "look_room"; this.edge.raycast = () => {}; this.edge.renderOrder = 5; this.scen.add(this.edge); } }
    this.data = data; if (this.edge) this.edge.material.opacity = much;
  }
  clear() { this.shape = ""; if (!this.edge) return; this.edge.removeFromParent(); this.edge.geometry.dispose(); this.edge.material.dispose(); this.edge = null; }
  off() { this.clear(); OF.delete(this.scen); if (given === this.list) given = null; }
}

/** The same line in every other look, on the floor itself: in an open plan nothing else shows where a room ends, and a floor that is painted bright is taken for a lit one. No surface changes. */
export class RoomLine {
  constructor(k) { this.k = k; this.scen = k._scen; this.key = ""; this.edge = null; }
  update() {
    const k = this.k, id = k._selected, g = id && k._groupData ? k._groupData(id) : null, data = k._data, storey = g && data ? shownStorey(k) : 0;
    const rooms = g && data && k._displayMode === 1 && !k._gaOn && !k._lookIs?.pick && !k._rest?.idling ? (data.room || []).filter((r) => g.room?.includes(r.id) && (r.box || r.poly) && ((r.storey || 0) === storey || k._storeys?.apart && !k._storeys.apart.storeyOnly)) : [], wide = rooms.length ? RoomPick.prototype.wide.call({ k }) : 0;
    const key = rooms.length ? [id, storey, wide, rooms.map((r) => r.id)].join("|") : ""; if (key === this.key && this.data === data && this.scen === k._scen) return; this.off(); this.key = key; this.data = data; this.scen = k._scen; if (!key) return;
    const shape = edgeOf(rooms, wide, new THREE.Color("#f4efe4"), new THREE.Color("#0c0d10"), 0.02); if (!shape) return;
    const m = (this.edge = new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, depthTest: false, toneMapped: false, side: THREE.DoubleSide }))); m.name = "room_line"; m.raycast = () => {}; m.renderOrder = 5; this.scen.add(m);
  }
  off() { this.key = ""; if (!this.edge) return; this.edge.removeFromParent(); this.edge.geometry.dispose(); this.edge.material.dispose(); this.edge = null; }
}
