// The layer "Watering zones": where each irrigation valve waters, as a surface on the plot, and what it does now. Only for a home with such a valve. It shows and never controls.
// What a valve waters is chosen in the drawing tool, on a ground surface (Watered by, drawer-outdoor.js), or told by the attribute zone_polygon: [[x, z], …] in metres, as the drawing tool writes them. Without either nobody knows where the zone lies. Then the plot is shared out in
// as many strips as there are such valves, and a strip looks like a guess: dashed, hardly coloured, with "Guessed place" on its sign and in the row under the house.
import { THREE, esc, heedSign, textSign, release } from "../overview.js";
import { along, drape, within } from "./ground-height.js";
import { say } from "./lang.js";
import { planMode } from "./planbuild.js";
import { irrigation, valveAreas, zoneShapes } from "./water-day.js";

const BLUE = "#4aa8ff", QUIET = "#9fb4c7", noneHit = () => {};
const middle = (p) => { let s = 0, x = 0, z = 0; p.forEach(([a, b], i) => { const [c, d] = p[(i + 1) % p.length], k = a * d - c * b; s += k; x += (a + c) * k; z += (b + d) * k; }); return Math.abs(s) < 1e-6 ? p[0] : [x / 3 / s, z / 3 / s]; };
const size = (p) => Math.abs(p.reduce((s, [a, b], i) => { const [c, d] = p[(i + 1) % p.length]; return s + a * d - c * b; }, 0)) / 2;

/** The zones as they lie in the model: those that say where they are, and the rest as strips of the plot. */
export function zonesOn(k, h, now = Date.now()) {
  const d = k._data || {}, drawn = d.drawn ? valveAreas(k._plan) : {}, all = irrigation(h?.states, now, drawn); if (!all.length) return [];
  const plot = Array.isArray(d.plotBoundary) && d.plotBoundary.length > 2 ? d.plotBoundary : null, { dx, dz } = d.drawn && k._plan?.wallList && k._plan.room ? planMode(k._plan) : { dx: 0, dz: 0 };
  const sure = all.filter((z) => z.polygon).flatMap((z) => (drawn[z.id]?.all || [z.polygon]).map((p) => ({ ...z, approximate: false, polygon: p.map(([x, y]) => [x + dx, y + dz]) }))), rest = all.filter((z) => !z.polygon);
  return [...sure, ...(plot && rest.length ? zoneShapes(rest, plot) : [])].filter((z) => z.polygon.length > 2 && size(z.polygon) >= 0.25);
}
/** Where the sign of a zone stands: in the middle, and when the house stands there on the widest piece of ground left. boxes: the rooms, [x0, z0, x1, z1]. */
export function signPlace(p, boxes = []) {
  const m = middle(p), house = (x, z) => boxes.reduce((s, [a, b, c, d]) => Math.min(s, Math.hypot(Math.max(a - x, 0, x - c), Math.max(b - z, 0, z - d))), Infinity);
  const edge = (x, z) => Math.min(...p.map(([a, b], i) => { const [c, d] = p[(i + 1) % p.length], l = (c - a) ** 2 + (d - b) ** 2, u = l ? Math.max(0, Math.min(1, ((x - a) * (c - a) + (z - b) * (d - b)) / l)) : 0; return Math.hypot(x - a - u * (c - a), z - b - u * (d - b)); }));
  if (within(m[0], m[1], p) && house(...m) >= 1) return m;
  const xs = p.map((q) => q[0]), zs = p.map((q) => q[1]), x0 = Math.min(...xs), z0 = Math.min(...zs), w = Math.max(...xs) - x0, h = Math.max(...zs) - z0, N = 24; let best = m, most = 0;
  for (let i = 1; i < N; i++) for (let j = 1; j < N; j++) { const x = x0 + w * i / N, z = z0 + h * j / N; if (!within(x, z, p)) continue; const free = Math.min(edge(x, z), house(x, z)); if (free > most + 1e-6) { most = free; best = [x, z]; } }
  return best;
}
/** What a zone does now: ["Running", "Time left: 12 min"]. */
export function zoneWords(z) {
  const out = [say(z.running ? "Running" : z.closed ? "Closed" : "Valve status unknown")]; if (z.pause) out.push(say("Rain pause"));
  if (z.running && z.remaining != null) out.push(say(z.estimated ? "Estimated time left: {n} min" : "Time left: {n} min", { n: Math.ceil(z.remaining / 60) })); return out;
}

export default {
  start(ctx) { this.k = ctx.card; this.sig = this.html = ""; this.draw(ctx.hass || this.k._hass); },
  update(h) { this.draw(h); },
  draw(h) {
    const k = this.k; if (!k || !k._scen) return; const Z = zonesOn(k, h, k._timeT ?? Date.now()); this.zones = Z;
    const sig = JSON.stringify(Z.map((z) => [z.id, z.name, z.running, z.approximate, z.polygon, zoneWords(z)])); if (sig === this.sig) return; this.sig = sig;
    this.build(); this.row();
  },
  build() {
    const k = this.k, d = k._data, g0 = d.mark?.level || 0; if (this.grp) release(this.grp); this.grp = null; if (!this.zones.length) return k._drawNow();
    const grp = new THREE.Group(); grp.name = "watering"; const rooms = (d.room || []).filter((r) => r.box?.length === 4).map((r) => r.box);
    for (const z of this.zones) {
      const colour = z.running ? BLUE : QUIET, shape = new THREE.Shape(z.polygon.map(([x, y]) => new THREE.Vector2(x, -y)));
      const field = new THREE.Mesh(drape(THREE, new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2), d), new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity: z.approximate ? (z.running ? 0.16 : 0.06) : z.running ? 0.45 : 0.25, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, toneMapped: false }));
      field.position.y = g0 + 0.04; field.renderOrder = 3; field.raycast = noneHit; field.name = "watering_" + z.id; grp.add(field);
      const edge = new THREE.BufferGeometry().setFromPoints(along(d, z.polygon.concat([z.polygon[0]])).map(([x, y, up]) => new THREE.Vector3(x, g0 + 0.08 + up, y)));
      const line = new THREE.Line(edge, z.approximate ? new THREE.LineDashedMaterial({ color: colour, dashSize: 0.35, gapSize: 0.35, toneMapped: false }) : new THREE.LineBasicMaterial({ color: colour, toneMapped: false }));
      if (z.approximate) line.computeLineDistances(); line.renderOrder = 4; line.raycast = noneHit; line.name = "watering_edge"; grp.add(line);
      const [x, y] = signPlace(z.polygon, rooms), sign = heedSign(textSign(() => [z.name, z.approximate ? say("Guessed place") : zoneWords(z)[0]], { width: 320, height: 150, frame: colour, scale: 2.6 })); sign.position.set(x, g0 + 1.4, y); sign.name = "watering_sign"; grp.add(sign);
    }
    k._scen.add(grp); this.grp = grp; k._drawNow();
  },
  row() {
    const k = this.k; if (!this.zones.length) { this.html = ""; return k._ovTakeAway("watering"); }
    const guess = this.zones.some((z) => z.approximate), html = `<span class="ovt"><b>${esc(say("Watering zones"))}</b></span><ul>${this.zones.filter((z, i, l) => l.findIndex((q) => q.id === z.id) === i).map((z) => `<li class="ovs">${esc([z.name, ...zoneWords(z), ...(z.approximate ? [say("Guessed place")] : [])].join(" · "))}</li>`).join("")}</ul>
      ${guess ? `<p class="ovs">${esc(say("Where a zone with a dashed edge lies is not known: the plot is only shared out between the valves. Choose the valve on the surface it waters, in the drawing tool under Everything on the plot."))}</p>` : ""}`;
    if (html !== this.html) { this.html = html; k._ovRow("watering").innerHTML = html; }
  },
  stop() { const k = this.k; if (!k) return; if (this.grp) release(this.grp); this.grp = null; this.sig = ""; k._ovTakeAway("watering"); k._drawNow(); },
};
