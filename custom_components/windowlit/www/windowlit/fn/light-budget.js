





import * as THREE from "../three.module.min.js";
import { candela, REF_LM } from "./light-data.js";

export const BUDGET = { high: { point: 6, spot: 2 }, ultra: { point: 8, spot: 4 } };
const INERTIA = 0.75, TONE_MS = 300, MAX_CONC = 4;
const reduced = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;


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


export function concentration(angle) {
  return Math.min(MAX_CONC, Math.sqrt(candela(REF_LM, angle) / candela(REF_LM, 360)));
}

const keyName = (k) => (k.ent || "room") + "|" + (k.spotAimDir ? (k.spotAimDir.y > 0 ? "u" : "n") : "") + "|" + k.pos.x.toFixed(1) + "," + k.pos.z.toFixed(1);
const want = (k) => !!(k.spotAimDir);

export class LightDistribution {
  constructor(card) { this.k = card; this.place = new Map(); this.time = 0; }


  distribute(known, weight, goal) {
    const card = this.k, spot = card._spot || [], point = card._point || [], including = new Set(), direct = card._withoutMotion ? card._withoutMotion() : reduced();
    const sp = known.filter(want), other = known.filter((k) => !want(k));
    const allot = (light, itemList, rest) => {
      const freeOnes = new Map(itemList.map((k) => [keyName(k), k])), remaining = [];

      const sauna = itemList.length > light.length ? weight(itemList[light.length]) : 0;
      for (const l of light) {
        const p = this.place.get(l), k = p && freeOnes.get(p.key);
        if (k && weight(k) >= INERTIA * sauna) { freeOnes.delete(p.key); this._assign(l, k, goal(k, l.isSpotLight), direct); including.add(k); }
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
    const over = [];
    allot(spot, sp, over);
    allot(point, other.concat(over).sort((a, b) => weight(b) - weight(a)), null);
    if (!direct) card._drawNow && card._drawNow();
    return including;
  }

  _assign(l, k, m, direct) {
    const key = keyName(k), p = this.place.get(l) || { key: null, now: 0, goal: 0, wait: null };
    const assign = () => {
      l.position.copy(l.isSpotLight && k.spotPos || k.pos); l.color.copy(k.colour); l.distance = m.dist;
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
