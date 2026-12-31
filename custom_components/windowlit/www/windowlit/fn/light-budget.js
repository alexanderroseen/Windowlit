





import * as THREE from "../three.module.min.js";
import { candela, REF_LM } from "./light-data.js";
import { lampDecay } from "./roof-light.js";

export const BUDGET = { high: { point: 6, spot: 2 }, ultra: { point: 8, spot: 4 } };
const INERTIA = 0.75, TONE_MS = 300, MAX_CONC = 4, CLOSE = 14, MOVED = 1.5, REST_MS = 350;
export const reduced = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;


export function createPool(scen, q, design, maxOld) {
  const b = design && BUDGET[q], point = [], spot = [];
  const np = b ? b.point : maxOld;
  for (let i = 0; i < np; i++) { const p = new THREE.PointLight(0xffc070, 0, 6, 2); scen.add(p); point.push(p); }
  for (let i = 0; b && i < b.spot; i++) {
    const s = new THREE.SpotLight(0xffc070, 0, 7, 0.5, 0.6, 2);
    s.castShadow = false; scen.add(s, s.target); spot.push(s);
  }
  return { point, spot };
}


/** A picture that is saved is drawn once and has time: every room gets a light of its own, and not only the six that a moving view can keep up with.
    Gives a function that takes the extra lights away again. */
export const PICTURE_POINTS = 16;   // a home with more lamps than this is drawn in turns (inTurns), so no number is too small for it
export function morePoints(k) {
  const scene = k._scen, caps = k._renderer && k._renderer.capabilities, room = caps && caps.maxFragmentUniforms >= 1024;
  if (!scene || !k._lightFord || !k._point || !room) return () => {};
  const own = k._point, extra = Array.from({ length: Math.max(0, PICTURE_POINTS - own.length) }, () => new THREE.PointLight(0xffc070, 0, 6, 2));
  scene.add(...extra); k._point = [...own, ...extra];
  return () => { for (const l of extra) { l.removeFromParent(); if (k._lightFord) k._lightFord.place.delete(l); l.dispose(); } if (k._scen === scene) k._point = own; };
}

/** The graphics card gets to know what is about to be drawn before it is drawn. More lights are other programs for every surface, and drawn at once each of them is waited for in turn:
 *  45 seconds in a home of 16 lights, with the whole page standing still. Asked for together they are made beside us, and those that are there already cost nothing.
 *  A theme gives a surface its look when the surface is drawn (scene-look.js), so each is asked first: otherwise they are made for the look before, and once more in the middle of the picture.
 *  hold: nothing is drawn meanwhile. Without it the view goes on, for whoever takes the new lights away again until it is ready. True when everything was made in time. */
export async function surfacesReady(k, { signal, hold = true, most = 9e4, every = 30 } = {}) {
  const r = k._renderer, scene = k._scen, into = k._composer ? k._composer.readBuffer : null; if (!r?.compile || !scene || into === undefined) return false;
  const list = []; scene.traverseVisible((o) => { if (o.material && (o.isMesh || o.isPoints || o.isLine || o.isSprite)) list.push(o); });
  const held = hold && !k._paused, known = new Set(r.info?.programs), was = r.getRenderTarget(), t0 = performance.now(); if (held) k._paused = true; if (held && k._raf) { cancelAnimationFrame(k._raf); k._raf = 0; }
  try {
    r.setRenderTarget(into); try { list.forEach((o) => [].concat(o.material).forEach((m) => m?.onBeforeRender?.(r, scene, k._cam, o.geometry, o, null))); r.compile({ traverse: (f) => list.forEach(f), traverseVisible() {} }, k._cam, scene); } finally { r.setRenderTarget(was); }
    let wait = (r.info?.programs || []).filter((p) => !known.has(p));
    while ((wait = wait.filter((p) => p.isReady?.() === false)).length && k._scen === scene && !signal?.aborted && performance.now() - t0 < most) await new Promise((ok) => setTimeout(ok, every));
    return !wait.length;
  } catch (e) { return false; }   // then they are made as they are drawn
  finally { if (held) { k._paused = false; k._drawNow?.(); } }
}

/** The rooms that did not get all their light in the picture that was just drawn, put together in turns with a light for every lamp. rooms: the lamps of each room, a lamp outside is one by itself.
 *  asked: the lamps that wanted a light, missed: those that got none. A room is drawn whole, or it would have its light from two pictures and be darker than the others. */
export function inTurns(rooms, asked, missed, most = PICTURE_POINTS) {
  const turns = [], ask = asked || new Set(), miss = missed || new Set();
  for (const lamps of (rooms || []).filter((l) => l.some((e) => miss.has(e)))) {
    const size = lamps.filter((e) => ask.has(e)).length, t = turns.find((q) => q.size + size <= most);
    if (t) { t.size += size; t.lamps.push(...lamps); } else turns.push({ size, lamps: [...lamps] });
  }
  return turns.map((t) => [...new Set(t.lamps)]);
}

export function concentration(angle) {
  return Math.min(MAX_CONC, Math.sqrt(candela(REF_LM, angle) / candela(REF_LM, 360)));
}

const keyName = (k) => (k.ent || "room") + "|" + (k.spotAimDir ? (k.spotAimDir.y > 0 ? "u" : "n") : "") + "|" + k.pos.x.toFixed(1) + "," + k.pos.z.toFixed(1);
const want = (k) => !!(k.spotAimDir);

export class LightDistribution {
  constructor(card) { this.k = card; this.place = new Map(); this.time = 0; this.at = null; this.short = false; }

  /** A home has more lamps than there are lights, so the lights go to where you look. From far away the whole home is seen, and then no place comes first (null). */
  looked() {
    const c = this.k._controls, cam = this.k._cam; if (!c || !c.target || !cam || cam.position.distanceTo(c.target) > CLOSE) return null;
    return new THREE.Vector3(c.target.x, c.target.y + 1.5, c.target.z);
  }
  /** Seen from outside, a lamp under the roof is only a lit window: it takes a light when the lamps outdoors do not need it. Null indoors and on a walk. */
  underRoof() {
    const k = this.k; if (k._displayMode === 1 || k._gaNear || !k._roomAt) return null;
    return (q) => !q.outdoor && !!k._roomAt(q.pos.x, q.pos.z, q.pos.y);
  }
  /** Where the lights are given out from now. Asked for each time the lamps are lit, and again when the view has come to rest somewhere else. */
  near() {
    const c = this.k._controls; if (c && c !== this.c && c.addEventListener) { this.c = c; const moved = () => { if (this.short) { clearTimeout(this.rest); this.rest = setTimeout(() => this._rested(), REST_MS); } }; c.addEventListener("change", moved); c.addEventListener("end", moved); }
    return (this.at = this.looked());
  }
  _rested() {
    const k = this.k, was = this.at, now = this.looked(); if (k._lightFord !== this || !k._scen || k._gaOn || k._touch) return;
    if (was && now ? was.distanceTo(now) <= MOVED : was === now) return;
    k._apply(); k._drawNow();
  }


  distribute(known, weight, goal) {
    const card = this.k, spot = card._spot || [], point = card._point || [], including = new Set(), direct = card._withoutMotion ? card._withoutMotion() : reduced();
    const sp = known.filter(want), other = known.filter((k) => !want(k));
    const allot = (light, itemList, rest) => {
      const freeOnes = new Map(itemList.map((k) => [keyName(k), k])), remaining = [];

      // The first in the list get the lights. One that already has a light keeps it when it is nearly as important as the one that would take it: compared one by one,
      // so that the most important lamp of all is never kept out by six that are only a little better than the seventh.
      const all = [...freeOnes.values()], held = new Set(light.map((l) => (this.place.get(l) || {}).key)), has = (k) => held.has(keyName(k));
      const top = all.slice(0, light.length), stay = new Set(top.filter(has)), fresh = top.filter((k) => !has(k));
      for (const k of all.slice(light.length).filter(has)) if (fresh.length && weight(k) >= INERTIA * weight(fresh[fresh.length - 1])) { fresh.pop(); stay.add(k); }
      for (const l of light) {
        const p = this.place.get(l), k = p && freeOnes.get(p.key);
        if (k && stay.has(k)) { freeOnes.delete(p.key); this._assign(l, k, goal(k, l.isSpotLight), direct); including.add(k); }
        else remaining.push(l);
      }
      const ko = [...freeOnes.values()];
      for (const l of remaining) {
        const k = ko.shift();
        if (!k) { this._turnOff(l, direct); continue; }
        this._assign(l, k, goal(k, l.isSpotLight), direct); including.add(k);
      }
      if (rest) rest.push(...ko);
    };
    const over = []; this.short = known.length > spot.length + point.length;
    allot(spot, sp, over);
    allot(point, other.concat(over).sort((a, b) => weight(b) - weight(a)), null);
    if (!direct) card._drawNow && card._drawNow();
    const ents = (l) => new Set(l.flatMap((k) => k.lit || k.ent || [])); this.asked = ents(known); this.missed = ents(known.filter((k) => !including.has(k)));
    return including;
  }

  _assign(l, k, m, direct) {
    const key = keyName(k), p = this.place.get(l) || { key: null, now: 0, goal: 0, wait: null };
    const assign = () => {
      l.position.copy(l.isSpotLight && k.spotPos || k.pos); l.color.copy(k.colour); l.distance = m.dist;
      if (l.isPointLight) { l.decay = lampDecay(k, this.k._data); this.k._roomMask?.(l, k); }
      if (l.isSpotLight) {
        l.angle = Math.min(1.2, Math.max(0.12, (m.angle * Math.PI) / 360)); l.penumbra = 0.6;
        l.target.position.copy(l.position).add(k.spotAimDir); l.target.updateMatrixWorld();
      }
    };
    if (direct || p.key === key || p.now <= 0.001) { assign(); p.key = key; p.wait = null; p.goal = m.I; if (direct) p.now = m.I; }
    else { p.wait = { key, assign, I: m.I }; p.goal = 0; }
    this.place.set(l, p);
    if (direct) l.intensity = p.now;
  }

  _turnOff(l, direct) {
    const p = this.place.get(l); if (!p) { l.intensity = 0; return; }
    p.goal = 0; p.wait = null; p.key = direct ? null : p.key;
    if (direct) { p.now = 0; l.intensity = 0; }
  }


  step(dt) {
    let again = false;
    for (const [l, p] of this.place) {
      const speed = Math.max(p.goal, p.now, 0.001) * dt / (TONE_MS / 2);
      if (p.now !== p.goal) { p.now = p.goal > p.now ? Math.min(p.goal, p.now + speed) : Math.max(p.goal, p.now - speed); again = true; }
      else if (p.wait) { p.wait.assign(); p.key = p.wait.key; p.goal = p.wait.I; p.wait = null; again = true; }
      l.intensity = p.now;
    }
    return again;
  }
}



const ls = () => { try { return localStorage.getItem("sg_ljuslage"); } catch (e) { return null; } };
export function lightLift(modeKey, night) { const n = Math.max(0, Math.min(1, night || 0)), v = modeKey || ls(), t = v === "verkligt" ? 0 : v === "extra" ? 2 * n : n; return { hemi: 1 + 1.3 * t, expo: 1 + 0.3 * t }; }
export function exposure(night) { return 1 + 0.1 * Math.max(0, Math.min(1, night || 0)); }

const EYE = 0.32, PAPER = new THREE.Color(1, 1, 1), CHOSEN = new Set(["rgb", "rgbw", "rgbww", "hs", "xy"]);
/** Indoors the eye gets used to warm white light, and a white wall is seen as white and not as orange: the light on the room is drawn part of the way to white.
 *  A colour that somebody has chosen for the lamp is left as it is. The lamp itself and its glow keep their own colour. */
export function eyeWhite(colour, ...states) {
  return states.some((s) => s && s.state === "on" && s.attributes && CHOSEN.has(s.attributes.color_mode)) ? colour : colour.lerp(PAPER, EYE);
}
/** Several ceiling lamps in one room: each new one makes the room brighter, but the eye adapts, so two do not burn out the walls. */
export function shareRoom(known, roomOf) {
  const n = new Map(), at = new Map();
  for (const q of known) if (q.roof && !q.outdoor && !q.small && !q.wall) { const r = roomOf(q); if (r) { at.set(q, r); n.set(r, (n.get(r) || 0) + 1); } }
  for (const [q, r] of at) q.share = 1 / Math.sqrt(n.get(r));
}
