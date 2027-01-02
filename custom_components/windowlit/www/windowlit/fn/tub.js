/* The bubbles of a hot tub: foam that moves on the water and steam above it, only while the switch for the bubbles is on. Which switch that is, is in bubblesOf (item-state.js).
   Two or three draw calls while they are on, and none otherwise. Drawn a few times a second and only when the tub is in the picture; with reduced motion they lie still. */
import { THREE, cloth, character } from "../overview.js";
import { bubblesOf, itemState, lidChoice } from "./item-state.js";

const { PI, sin, cos, sqrt } = Math, FOAM = 90, STEAM = 26, PACE = 90;
/* Where the water is, in metres, from the size: how high, and how far it goes from the middle. cover: the model has its lid on, and the water is drawn on top of it. */
const WATER = {
  hotTub: (b, d, h) => ({ y: h - 0.13, x: b / 2 - 0.13, z: d / 2 - 0.13 }),
  yardSpa: (b, d, h) => ({ y: h + 0.005, x: b / 2 - 0.15, z: d / 2 - 0.15 }),
  roundTub: (b, d, h, lid) => ({ y: lid ? h + 0.008 : h - 0.045, r: (Math.min(b, d) / 2 - 0.02) * 0.86, cover: lid }),
};
const reduced = () => { try { return matchMedia("(prefers-reduced-motion: reduce)").matches; } catch { return false; } };
/* The same numbers every time, so that the picture does not jump when it is built again. */
const rnd = (k) => { const v = sin(k * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };
/** A place on the water: k is the number of the bubble. */
export function placeOn(w, k) { const u = rnd(k), v = rnd(k + 500); if (w.r) { const r = w.r * 0.95 * sqrt(u), a = 2 * PI * v; return [r * cos(a), r * sin(a)]; } return [(2 * u - 1) * w.x * 0.95, (2 * v - 1) * w.z * 0.95]; }

let puff;
export function soft() {
  if (puff) return puff; const c = cloth(64), x = c.getContext("2d"), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.5, "rgba(255,255,255,.45)"); g.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return (puff = character(c));
}
/** Something that moves slowly in the scene: drawn a few times a second while it is in the picture, and never when nobody sees it. The bubbles here and the steam of a bathroom (bath-steam.js). */
export class Moving {
  constructor(k, name, pace = PACE) { this.k = k; this.pace = pace; this.group = new THREE.Group(); this.group.name = name; }
  add(m) { this.group.add(m); return m; }
  begin() { for (const m of this.group.children) { m.raycast = () => {}; m.frustumCulled = false; } this.at(0); this.still = reduced(); if (!this.still) this.tick(); }
  /* Is it in the scene that is shown, and in the picture? A scene that is built again leaves the old one behind. */
  inScene() { let o = this.group; while (o.parent) o = o.parent; return o === this.k._scen; }
  seen() {
    const k = this.k, cam = k._cam; if (k._visible === false || globalThis.document?.hidden) return false; for (let o = this.group; o; o = o.parent) if (!o.visible) return false;
    if (!cam) return true; const q = this.group.getWorldPosition(new THREE.Vector3()).project(cam); return Math.abs(q.x) < 1.25 && Math.abs(q.y) < 1.25 && q.z < 1;
  }
  tick() {
    clearTimeout(this.timer); if (!this.inScene()) return this.stop(); const see = this.seen();
    if (see) { this.at(performance.now() / 1000); if (!this.k._rest?.drawing?.()) this.k._drawNow(); }
    this.timer = setTimeout(() => this.tick(), see ? this.pace : 1000);
  }
  stop() { clearTimeout(this.timer); this.group.removeFromParent(); for (const m of this.group.children) { m.geometry.dispose(); m.material.dispose(); m.dispose?.(); } }
}
class Bubbles extends Moving {
  constructor(k, on, f, w) {
    super(k, "tub_bubbles"); this.w = w; const g = this.group;
    g.position.set(f.x, f.y + w.y, f.z); g.rotation.y = (f.aimDir || 0) * PI / 180;
    if (w.cover) this.add(new THREE.Mesh(new THREE.CircleGeometry(w.r, 40).rotateX(-PI / 2), new THREE.MeshStandardMaterial({ color: 0x6fb2cc, roughness: 0.25 })));
    this.foam = this.add(new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 5, 0, 2 * PI, 0, PI / 2), new THREE.MeshStandardMaterial({ color: 0xf4fafc, roughness: 0.5 }), FOAM));
    const s = new THREE.BufferGeometry(); s.setAttribute("position", new THREE.BufferAttribute(new Float32Array(3 * STEAM), 3)); s.setAttribute("color", new THREE.BufferAttribute(new Float32Array(4 * STEAM), 4));
    this.steam = this.add(new THREE.Points(s, new THREE.PointsMaterial({ map: soft(), size: 0.62, vertexColors: true, transparent: true, depthWrite: false })));
    on.add(g); this.begin();
  }
  /** How it looks after s seconds. */
  at(s) {
    const { w, foam, steam } = this, m = new THREE.Matrix4(), p = steam.geometry.attributes.position, c = steam.geometry.attributes.color;
    for (let k = 0; k < FOAM; k++) {   // every bubble grows, bursts and comes back somewhere else
      const life = 0.9 + 1.3 * rnd(k + 900), n = s / life + rnd(k + 1300), turn = Math.floor(n), age = n - turn, [x, z] = placeOn(w, k + 37 * (turn % 9)), r = (0.02 + 0.045 * rnd(k + 1700)) * sin(PI * Math.min(1, 0.15 + age * 0.85));
      foam.setMatrixAt(k, m.makeScale(r, r * 0.7, r).setPosition(x, 0.004, z));
    }
    foam.instanceMatrix.needsUpdate = true;
    for (let k = 0; k < STEAM; k++) {
      const n = s / 4.5 + rnd(k + 2100), turn = Math.floor(n), age = n - turn, [x, z] = placeOn(w, k + 61 * (turn % 7) + 3000), a = 0.17 * sin(PI * age);
      p.setXYZ(k, x * (1 - 0.25 * age) + 0.12 * sin(3 * age + k), 0.15 + 1.05 * age, z * (1 - 0.25 * age)); c.setXYZW(k, 1, 1, 1, a);
    }
    p.needsUpdate = c.needsUpdate = true;
  }
}

/** Starts or stops the bubbles of a tub. on: the mesh that they belong to. Returns true when something changed. */
export function updateTub(k, on, f) {
  const water = WATER[f.type], shut = !!water && !!itemState(f.type, k._stat(f.ent), { open: lidChoice(f, k._snow_on) }).v, unsaid = shut && f.open === undefined && f.type === "roundTub", id = water && (!shut || unsaid) && bubblesOf(k._hass, f.ent), run = !!id && k._stat(id)?.state === "on", old = on.userData.bubbles;
  if (run === !!old) return false;
  if (old) { old.stop(); delete on.userData.bubbles; } else on.userData.bubbles = new Bubbles(k, on, f, water(...f.m.map((v) => v / 100), unsaid));
  return true;
}
