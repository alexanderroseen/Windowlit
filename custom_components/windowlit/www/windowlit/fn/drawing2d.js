

import { THREE } from "../overview.js";
import { PLAN_CUT, PLAN_FOV, WALL, fartherBy, half, planView } from "./plan-camera.js";
import { frame, snitt, snittAv } from "./section-cut.js";
import { reachOf } from "./floors.js";
import { wholeThings } from "./movable.js";
import { allGroups, seenRooms } from "./quick-areas.js";
import { PlanFloor } from "./plan-floor.js";
import { PlanSigns, cutOf, takenOn } from "./plan-signs.js";
import { fitRooms } from "./quick-fit.js";
import { BUDGET, morePoints, surfacesReady } from "./light-budget.js";

const AIR = 0.13;       // of the picture around the house, where it cannot be laid beside the buttons
// Refresh the secondary light layer even if no lamp changed when the plan opened.
function refreshPlanLight(k) {
  if (k._ljk && k._lightSt && k._lightKnown) k._lightMap(k._lightSt, k._lightKnown, k._night || 0);
}

const DOORS = 0.35;     // metres outside the walls: a garage door and a lamp on the wall are a part of the plan
const FAR = 2000;       // metres: the narrow lens looks from far away
const lerp = (a, b, s) => a + (b - a) * s;

// The view from straight above is the plan of the quick card (plan-camera.js): the same lens, the same way up and the same cut through the walls.
// On the way there the lens narrows while the camera backs, so that the home keeps its size.
export class Plan2d {
  constructor(k) {
    const c = k._controls, cam = k._cam; this.k = k; this.cam = cam; this.usual = this.fov = cam.fov; this.settled = false; this.sig = "";
    this.was = { min: c.minDistance, max: c.maxDistance, near: cam.near, far: cam.far };
    c.maxDistance = this.was.max * fartherBy(cam.fov, PLAN_FOV); cam.far = FAR; cam.updateProjectionMatrix();
  }
  /** The angle the card would have in a frame of this size goes in, the one of the plan comes out. */
  lens(usual) { this.usual = usual; return this.fov; }
  /** Another lens from the place where the home is as large as before. */
  through(fov) {
    const { k, cam } = this, t = k._controls.target; cam.position.sub(t).multiplyScalar(fartherBy(cam.fov, fov)).add(t);
    this.fov = cam.fov = fov; cam.updateProjectionMatrix();
  }
  /** Makes the flight that was just started end in the plan. pos and goal: where the usual lens would have to be. */
  fly(flight, pos, goal) {
    const { p, t } = flight, cam = this.cam, c = this.k._controls, from = cam.fov; this.flight = flight;
    flight.step = (s) => { c.target.lerpVectors(t, goal, s); cam.position.lerpVectors(p, pos, s); cam.fov = from; this.through(lerp(from, PLAN_FOV, s)); };
  }
  settle() {
    if (this.settled) return; this.settled = true; this.flight = null; this.through(PLAN_FOV); this.k._controls.minDistance = this.was.min * fartherBy(this.usual, PLAN_FOV);
  }
  /** Every picture: whatever ended the flight, a finger or a key, the plan is reached. The cut follows the floor, the look and inside or outside. */
  frame() {
    const k = this.k; if (this.flight && k._cctv === this.flight || k._cam !== this.cam) return;
    this.settle(); if (k._anim) return;
    const sig = [k._displayMode, k._storeys?.selected, Math.round((k._night || 0) * 4), k._lookOn, !!k._lookIs].join(); if (sig === this.sig && (k._snitt || k._displayMode !== 1)) return; this.sig = sig;
    if (k._displayMode === 1) this.cut(); else snittAv(k);
  }
  near(distance) { return this.settled ? Math.max(2.5, distance / 2) : null; }
  cut() {
    const k = this.k, around = reachOf(k._data.room, WALL); if (!around) return;
    snitt(k, { h: cutOf(k), around, whole: wholeThings(k) });
  }
  /** How many times larger the home is than when the plan was opened. high: metres from the top of the frame to the bottom. */
  zoom(high) { const { cam, k } = this, t = k._controls.target; return this.high / (high || 2 * (cam.position.distanceTo(t) + t.y) * half(cam.fov)); }
  /** Before the picture is drawn: true when it is the saved one with only the layers of the 3D card on top (draw). Else the live plan has the same dots and signs. */
  flat() {
    const { k } = this, on = !!this.floor?.frame(), busy = !this.settled || k._cctv || k._anim || k._displayMode !== 1 || k._gaOn || k._fmUp || k._storeys?.apart || k._mode?.activeOnes?.().length || k._imageModeOn || Object.values(k._floorExtra || {}).some((x) => x && x.over && x.i > 0);
    this.signs?.frame(!on && !busy); if (!on && !busy) this.lights(); return on;
  }
  /** Drawn live, every lit lamp has to shine as in the saved picture: a home with more lit lamps than the card has lights borrows some until the plan is closed. Not on a weak screen, and not until they are needed. */
  lights() {
    const { k } = this; if (this.fewer || !BUDGET[k._q] || !k._lightFord?.short) return;
    this.fewer = () => {};
    setTimeout(async () => {   // the surfaces are made for so many lights first, beside a view that can be moved: drawn at once, the page stood still for as long as that takes
      const gone = () => k._plan2d !== this || !k._scen || k._cam !== this.cam; if (gone()) return;
      const less = morePoints(k), ready = surfacesReady(k, { hold: false }); less(); await ready; if (gone()) return;
      this.fewer = morePoints(k); k._apply();
    }, 0);
  }
  off() {
    const { k, cam, was } = this, c = k._controls; if (this.fewer) { this.fewer(); this.fewer = null; k._apply(); } this.floor?.off(); this.floor = null; this.signs?.off(); this.signs = null; if (k._snitt) snittAv(k); if (k._plan2d === this) k._plan2d = null;
    if (k._cam !== cam || !c) return;   // the house was built anew, with a camera of its own
    if (this.flight && k._cctv === this.flight) k._cctv = null;
    this.through(this.usual); c.minDistance = was.min; c.maxDistance = was.max; cam.near = was.near; cam.far = was.far; cam.updateProjectionMatrix();
  }
}

function read(k, turnedOn) {
  const c = k._controls; if (!c) return;
  c.enableRotate = !turnedOn; c.minPolarAngle = turnedOn ? 0.001 : 0.08;
  c.mouseButtons.LEFT = THREE.MOUSE.PAN;
}
function button(k, turnedOn) {
  const b = k.shadowRoot && k.shadowRoot.querySelector(".v2d"); if (!b) return;
  b.setAttribute("aria-pressed", String(turnedOn)); b.setAttribute("aria-label", turnedOn ? "Showing the plan. Back to 3D" : "Show as plan");
}
function of(k, silent) {
  if (!k._view2d) return;
  const f = k._v2dBefore; k._view2d = false; k._v2dBefore = null; k._plan2d?.off(); refreshPlanLight(k); read(k, false); button(k, false);
  if (!silent && f) { if (f.shown !== 1) k._assignDisplayMode(f.shown, !k._withoutMotion()); k._fly(f.t, f.p); }
  return f;
}

/** The floor of the plan: the saved picture, whose rooms are found again in the house. */
function floorOf(k) {
  const d = k._modelRefData || k._data, seen = seenRooms(d.room || [], PLAN_CUT), rooms = (d.room || []).filter((r) => r.box && seen.has(r.id)), by = new Map(rooms.map((r) => [r.id, r.box]));
  const up = Object.fromEntries(["landscape", "portrait"].map((o) => [o, planView(rooms.map((r) => r.box), frame(rooms, o).az, null, 1).up]));
  return new PlanFloor(k, Object.fromEntries(allGroups(d).map((g) => [g.id, (g.room || []).map((id) => by.get(id)).filter(Boolean)])), up);
}

/** The camera of the plan with the house as large as it can be beside the buttons. Null when there is no such place. v: planView(), rooms: their boxes. */
export function besideButtons(v, boxes, W, H, taken) {
  const [ux, uz] = v.up, rx = -uz || 0, rz = ux, pad = WALL + DOORS, R = boxes.map(([x0, z0, x1, z1]) => { const r = [x0 * rx + z0 * rz, x1 * rx + z1 * rz], u = [x0 * ux + z0 * uz, x1 * ux + z1 * uz]; return [Math.min(...r) - pad, Math.max(...u) + pad, Math.max(...r) + pad, Math.min(...u) - pad]; });
  const l = Math.min(...R.map((b) => b[0])), t = Math.max(...R.map((b) => b[1])), w = Math.max(...R.map((b) => b[2])) - l, h = t - Math.min(...R.map((b) => b[3]));
  const f = fitRooms(R.map((b) => [[(b[0] - l) / w, (t - b[1]) / h], [(b[2] - l) / w, (t - b[3]) / h]]), w / h, W, H, taken); if (!f) return null;
  const high = h / f.h, r = l + w / 2 - (f.ox + f.w / 2 - 0.5) * high * W / H, u = t - h / 2 + (f.oy + f.h / 2 - 0.5) * high, at = [r * rx + u * ux, r * rz + u * uz], d = high / 2 / half(PLAN_FOV), eps = 0.001;
  return { ...v, high, goal: [at[0], 0, at[1]], pos: [at[0] - ux * Math.sin(eps) * d, Math.cos(eps) * d, at[1] - uz * Math.sin(eps) * d] };
}

export function drawing2d(k) {
  k._view2dOf = (silent) => of(k, silent);
  if (k._view2d) { of(k); return; }
  if (!k._controls) { if (k._running) setTimeout(() => k._view2d || drawing2d(k), 250); return; }
  if (k._gaOn) return;
  const before = { p: k._cam.position.clone(), t: k._controls.target.clone(), shown: k._displayMode }, t = before.t;
  let rooms = (k._data?.room || []).filter((r) => r.box); if (!rooms.length) rooms = [{ id: "", box: [t.x - 10, t.z - 8, t.x + 10, t.z + 8] }];
  const el = k._frame_el, asp = el && el.clientHeight ? el.clientWidth / el.clientHeight : 1.5;
  if (k._displayMode !== 1) k._assignDisplayMode(1, !k._withoutMotion());   // first: inside there are other buttons on the picture
  const boxes = rooms.map((r) => r.box), v0 = planView(boxes, frame(rooms, asp < 1 ? "portrait" : "landscape").az, null, asp, AIR), v = (el && el.querySelectorAll && besideButtons(v0, boxes, el.clientWidth, el.clientHeight, takenOn(k, false).slice(4))) || v0;
  const goal = new THREE.Vector3(...v.goal), pos = new THREE.Vector3(...v.pos).sub(goal).multiplyScalar(fartherBy(PLAN_FOV, k._cam.fov)).add(goal);
  k._controls.minPolarAngle = 0.001;   // without motion the camera is there at once
  k._fly(goal, pos);
  const plan = (k._plan2d = new Plan2d(k)); plan.high = v.high || 2 * v.pos[1] * half(PLAN_FOV); if (k._cctv) plan.fly(k._cctv, pos, goal); else plan.settle();
  if (k._renderer.getClearAlpha) { plan.floor = floorOf(k); plan.signs = new PlanSigns(k); }
  k._v2dBefore = before; k._view2d = true; refreshPlanLight(k); read(k, true); button(k, true); k._drawNow();
}
