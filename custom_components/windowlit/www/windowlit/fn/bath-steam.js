/* Steam in a bathroom while its air is very damp, as after a shower: soft puffs that rise from the floor to the ceiling. One draw call for each such room and none otherwise, a few times a second and only when the room is in the picture.
   Steam comes at the limit where the air view says "Very damp" and goes a little below it, so that it does not come and go. A sensor that does not answer, or a room that nobody can tell is a bathroom, has none.
   The fan of the room has its own sign when it runs (thing-signs.js). Nothing is controlled here. */
import { strypt, THREE } from "../overview.js";
import { ceilOf } from "./room-at.js";
import { roomUses } from "./room-use.js";
import { Moving, soft } from "./tub.js";

const { PI, sin } = Math, PUFFS = 22, PACE = 140, UNDER = 5, MARGIN = 0.25;
export const FROM = 70;   // %: LIMITS.humidity.wet in system/day.js, which is not fetched for one number. The test holds them together
const kept = new WeakMap(), usesOf = (k) => { const x = kept.get(k._data), now = Date.now(); if (x && now - x.at < 6e4) return x.v; const v = roomUses(k); kept.set(k._data, { at: now, v }); return v; };   // what a room is used for seldom changes, and the states do all the time
const rnd = (k) => { const v = sin(k * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };
/** How much steam there is at this humidity: 0 is none, 1 the most. had: there is steam already. */
export const steamAt = (v, had = false) => (!Number.isFinite(v) || v < (had ? FROM - UNDER : FROM) || v > 100 ? 0 : Math.min(1, 0.35 + (0.65 * Math.max(0, v - FROM)) / 20));
/** The bathrooms where it is damp enough to matter: { room id: the highest humidity now }. */
export function dampBaths(k, h) {
  const d = k._data, out = {};
  for (const [id, s] of Object.entries(h.states)) {
    if (!id.startsWith("sensor.") || s.attributes?.device_class !== "humidity" || !(Number.parseFloat(s.state) >= FROM - UNDER) || (k._isHidden && k._isHidden("ent", id))) continue;
    const reg = h.entities?.[id]; if (reg && (reg.hidden || reg.hidden_by || reg.disabled_by || reg.entity_category)) continue;
    const room = k._entRoom(id), v = Number.parseFloat(s.state); if (!room || usesOf(k)[room]?.use !== "bath" || !(d.room || []).some((r) => r.id === room && r.box)) continue;
    out[room] = Math.max(v, out[room] ?? -Infinity);
  }
  return out;
}

class Steam extends Moving {
  constructor(k, r) {
    super(k, "bath_steam", PACE); this.room = r; const [x0, z0, x1, z1] = r.box, low = r.y || 0; this.b = { x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: Math.max(0.1, (x1 - x0) / 2 - MARGIN), d: Math.max(0.1, (z1 - z0) / 2 - MARGIN), h: Math.max(1, ceilOf(k._data, r) - 0.45) };
    this.group.position.set(this.b.x, low + 0.2, this.b.z); const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(3 * PUFFS), 3)); g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(4 * PUFFS), 4));
    this.puffs = this.add(new THREE.Points(g, new THREE.PointsMaterial({ map: soft(), size: 1.7, vertexColors: true, transparent: true, depthWrite: false }))); k._scen.add(this.group);
  }
  much(n) { if (this.n === n) return false; this.n = n; this.at(this.still ? 0 : performance.now() / 1000); return true; }
  at(s) {
    const { b } = this, p = this.puffs.geometry.attributes.position, c = this.puffs.geometry.attributes.color;
    for (let k = 0; k < PUFFS; k++) {   // every puff rises, thins out and comes back somewhere else
      const n = s / 9 + rnd(k + 2100), turn = Math.floor(n), age = n - turn, q = k + 61 * (turn % 7);
      p.setXYZ(k, (2 * rnd(q) - 1) * b.w + 0.08 * sin(3 * age + k), b.h * age, (2 * rnd(q + 500) - 1) * b.d); c.setXYZW(k, 1, 1, 1, 0.34 * (this.n || 0) * sin(PI * age));
    }
    p.needsUpdate = c.needsUpdate = true;
  }
  /* A floor that is not shown has no steam in the air. */
  seen() { const i = this.k._storey; this.group.visible = i == null || (this.room.storey || 0) === i; return super.seen(); }
}

export default {
  start(ctx) { this.k = ctx.card; this.on = new Map(); this.update(this.k._hass, true); },
  update(h, force) {
    const k = this.k; if (!h?.states || !k._scen || !k._data || strypt(this, h, force)) return;
    const now = dampBaths(k, h); let changed = false;
    for (const [id, x] of this.on) if (!x.inScene() || !steamAt(now[id], true)) { x.stop(); this.on.delete(id); changed = true; }
    for (const x of this.on.values()) { const was = x.group.visible; x.seen(); changed ||= was !== x.group.visible; }
    for (const id in now) {
      const had = this.on.get(id), n = steamAt(now[id], !!had); if (!n) continue;
      if (had) { changed = had.much(n) || changed; continue; }
      const x = new Steam(k, k._data.room.find((r) => r.id === id)); x.n = n; this.on.set(id, x); x.begin(); changed = true;
    }
    if (changed) k._drawNow();
  },
  stop() { for (const x of this.on?.values() || []) x.stop(); if (this.on?.size) this.k._drawNow?.(); this.on = null; this.k = null; },
};
