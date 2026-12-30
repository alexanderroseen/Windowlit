// Lightning and aircraft on the map of the area. Lightning comes from the Blitzortung integration when the home has it, else from DMI's open data in the Nordic countries.
// Aircraft only from sensors that Home Assistant already has: nothing is asked for.
import { command } from "./commands.js";
import { Aircraft, listIn, title } from "./aircraft-data.js";
import { say } from "./lang.js";
import { hidden } from "./entity-names.js";
import { worldOf } from "./area-math.js";
import { strikes } from "./rain-now.js";

const BADGE = 13, DARK = "#14202c";   // an aircraft is a white badge on any map, light or dark: its radius in pixels
const EVERY = 2 * 60e3, OLD_S = 30 * 60, TICK = 10e3;
const BOLT = [[2, -9], [-6, 2], [-0.5, 2], [-2, 9], [6, -2], [0.5, -2]], PLANE = [[0, -10], [1.6, -3], [10, 3], [10, 5], [1.6, 2.5], [1.2, 7], [4, 9], [4, 10.4], [0, 9.4], [-4, 10.4], [-4, 9], [-1.2, 7], [-1.6, 2.5], [-10, 5], [-10, 3], [-1.6, -3]];
const shape = (points) => { const p = new window.Path2D(); points.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y))); p.closePath(); return p; };
/** How clear a flash is: the last five minutes fully, then paler, and gone after half an hour. */
export const age = (now, t) => { const s = now - t; return s < 0 || s > OLD_S ? (s < 0 && s > -120 ? 1 : 0) : s < 300 ? 1 : 1 - 0.65 * (s - 300) / (OLD_S - 300); };

export class AreaSky {
  constructor(k, redraw) { this.k = k; this.redraw = redraw; this.flashes = []; this.source = null; this.planes = new Aircraft(); }
  start() { this.on = true; const ask = () => { if (this.on && !document.hidden) this.fetch(); }; this.timer = setInterval(ask, EVERY); this.tick = setInterval(() => { if (this.on && !document.hidden && (this.planes.known.size || this.look())) this.redraw(); }, TICK); this.look(); this.fetch(); }
  stop() { this.on = false; clearInterval(this.timer); clearInterval(this.tick); this.flashes = []; }
  look() { const h = this.k._hass; return this.planes.read(Object.values(h?.states || {}).filter((s) => s && /^(sensor|switch)\./.test(s.entity_id) && listIn(s) && !hidden(h, s.entity_id))); }
  async fetch() {
    const own = strikes(this.k._hass || {}); if (own.length) { this.source = "Blitzortung.org"; this.flashes = own.map((s) => [s.t, s.lat, s.lon]); return this.redraw(); }
    try { const r = await command(this.k._hass, "area_lightning"); if (!this.on) return; this.source = r.source ? r.credit : null; this.flashes = r.flashes || []; } catch (e) { this.flashes = []; }
    if (this.on) this.redraw();
  }
  /** How many aircraft there are to see, in words, or "" when the home has nothing that tells it. So an empty sky is not taken for a fault. */
  said() {
    if (!this.planes.lists.size) return ""; const now = Date.now(), n = [...this.planes.known.values()].filter((o) => o.course !== null && this.planes.strength(o, now) > 0).length;
    return n ? say(n === 1 ? "{n} aircraft nearby." : "{n} aircraft nearby now.", { n }) : say("No aircraft nearby right now.");
  }
  credit() { return this.flashes.length ? this.source : ""; }
  draw(c, v, w, h, dpr, C, font) {
    const now = Date.now() / 1000, spot = (lat, lon) => { const p = worldOf(lat, lon); return [((p.x + Math.round(v.x - p.x)) - v.x) * v.s + w / 2, (p.y - v.y) * v.s + h / 2]; }, seen = ([x, y]) => x > -12 && y > -12 && x < w + 12 && y < h + 12;
    this.bolt ||= shape(BOLT); this.plane ||= shape(PLANE); c.lineJoin = "round";
    const cells = new Set();   // in a storm the flashes lie on top of each other: one is enough in every ten pixels, and the newest comes first
    for (const [t, lat, lon] of this.flashes) {
      const a = age(now, t), at = spot(lat, lon); if (!a || !seen(at)) continue; const key = `${Math.round(at[0] / 10)},${Math.round(at[1] / 10)}`; if (cells.has(key)) continue; cells.add(key);
      c.setTransform(dpr, 0, 0, dpr, at[0] * dpr, at[1] * dpr); c.globalAlpha = a; c.strokeStyle = "#1a1300"; c.lineWidth = 3; c.stroke(this.bolt); c.fillStyle = "#ffd84d"; c.fill(this.bolt);
    }
    c.globalAlpha = 1; const all = [];
    for (const o of this.planes.known.values()) { const at = spot(o.lat, o.lon), a = this.planes.strength(o, now * 1000); if (a > 0 && o.course !== null && seen(at)) all.push([o, at, a]); }
    for (const [o, [x, y], a] of all.slice(0, 60)) {
      c.setTransform(dpr, 0, 0, dpr, x * dpr, y * dpr); c.globalAlpha = a; c.save(); c.rotate(o.course * Math.PI / 180);
      if (o.speed) for (let i = 0; i < 4; i++) { c.globalAlpha = a * (0.8 - i * 0.2); for (const [colour, wide] of [[DARK, 4], ["#fff", 2]]) { c.strokeStyle = colour; c.lineWidth = wide; c.beginPath(); c.moveTo(0, BADGE + i * 8); c.lineTo(0, BADGE + (i + 1) * 8); c.stroke(); } }   // where it comes from
      c.globalAlpha = a; c.beginPath(); c.arc(0, 0, BADGE, 0, 7); c.fillStyle = "#fff"; c.fill(); c.strokeStyle = DARK; c.lineWidth = 1.5; c.stroke(); c.scale(0.9, 0.9); c.fillStyle = DARK; c.fill(this.plane); c.restore();
      if (all.length > 12) continue; c.font = font.replace("600 14px", "500 12px"); c.textAlign = "left"; c.textBaseline = "middle"; c.strokeStyle = C.halo; c.lineWidth = 3; c.fillStyle = C.text; const s = title(this.k._hass, o); c.strokeText(s, BADGE + 5, 0); c.fillText(s, BADGE + 5, 0);
    }
    c.globalAlpha = 1;
  }
}
