// The streets and the ground they lie on. The neighbourhood and the bus both want them: whoever comes first builds them, and they are taken away when nobody is left.
// One mesh for all streets and one for the ground: two draw calls however many streets the map has.
import { geom, THREE, release } from "../overview.js";
import { aroundPlot, slopes } from "./ground-height.js";
import { streetLevel } from "./street-level.js";
import { under } from "./studio.js";

// The same asphalt as on a drawn driveway (planbuild-ground.js); the darker one the bus had was black at dusk.
const GRASS = "#5f7a4a", ASPHALT = 0x55585c, SNOWY = 0x7c818b, MUTED = 0x8b8c8e, drawn = new WeakMap();

export function streetShape(roads, y) {
  const pos = [], idx = [];
  for (const { p, width } of roads) {
    const b = width / 2, first = pos.length / 3;
    for (let i = 0; i < p.length; i++) {
      const a = p[Math.max(0, i - 1)], c = p[Math.min(p.length - 1, i + 1)], dx = c[0] - a[0], dz = c[1] - a[1], l = Math.hypot(dx, dz) || 1, nx = -dz / l * b, nz = dx / l * b;
      pos.push(p[i][0] + nx, y, p[i][1] + nz, p[i][0] - nx, y, p[i][1] - nz);
      if (i) { const j = first + i * 2; idx.push(j - 2, j, j - 1, j - 1, j, j + 1); }   // the top is the front
    }
  }
  return { pos, idx };
}
/** Rings of [x, z] raised from the ground: the first material is the top, the second the walls. */
export function upright(ring, high) {
  const shapes = (Array.isArray(ring[0][0]) ? ring : [ring]).map((p) => new THREE.Shape(p.map(([x, z]) => new THREE.Vector2(x, -z))));
  return new THREE.ExtrudeGeometry(shapes, { depth: high, bevelEnabled: false }).rotateX(-Math.PI / 2);
}
const FIELD = 600;   // half the side of the ground, in metres: it ends far inside the haze, so no edge is seen from any height
/** who: "bus" or "surroundings". Only roads with at least two points are drawn; without any there is nothing to show. */
export function showStreets(k, who, roads) {
  const list = (roads || []).filter((v) => v.p && v.p.length > 1), sig = JSON.stringify(slopes(k._data) ? [list, k._data.mark] : list), now = drawn.get(k);
  if (!list.length || !k._scen) return hideStreets(k, who);
  const users = new Set(now && now.grp.parent === k._scen ? now.users : []).add(who);
  if (now && now.sig === sig && now.grp.parent === k._scen) { now.users = users; return; }
  if (now) release(now.grp);
  const d = k._data || {}, g0 = streetLevel(d), shadows = !!(k._level && k._level.shadows), grp = new THREE.Group(); grp.name = "surroundings";
  const grass = (d.material && d.material.mark && d.material.mark.c) || GRASS, mat = (color) => new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide }), ground = mat(grass), asphalt = mat(ASPHALT);
  const round = aroundPlot(THREE, d, [[5 - FIELD, -5 - FIELD], [5 + FIELD, -5 - FIELD], [5 + FIELD, -5 + FIELD], [5 - FIELD, -5 + FIELD]], g0 - 0.16, { x: 5, z: -5 }), field = round ? geom(round.pos, round.idx) : new THREE.PlaneGeometry(2 * FIELD, 2 * FIELD).rotateX(-Math.PI / 2);
  if (round) field.computeVertexNormals();
  const plane = new THREE.Mesh(field, ground); plane.position.set(5, g0 - 0.16, -5); plane.name = "omgivning_mark";
  const { pos, idx } = streetShape(list, g0 - 0.12), geo = geom(pos, idx); geo.computeVertexNormals();
  const street = new THREE.Mesh(geo, asphalt); street.name = "omgivning_vag"; street.material.transparent = true; street.renderOrder = 1.5;   // after the soft edge of the plot (scene.js), which would fade out over the road
  const own = d.surroundings?.own, high = own ? under(d) - 0.03 - g0 : 0;   // the rest of the building a flat lies in: muted, and only up to its floor, so it never stands before the rooms
  const rest = high > 0.05 ? new THREE.Mesh(upright(own, high), mat(MUTED)) : null; if (rest) { rest.position.y = g0; rest.name = "own_building"; rest.castShadow = shadows; rest.raycast = () => {}; }
  for (const m of [plane, street, rest].filter(Boolean)) { m.receiveShadow = shadows; grp.add(m); }
  k._scen.add(grp); drawn.set(k, { grp, users, sig, grass, ground, asphalt, snow: null }); snowOnStreets(k);
}
export function hideStreets(k, who) {
  const now = drawn.get(k); if (!now) return;
  now.users.delete(who); if (!now.users.size) { release(now.grp); drawn.delete(k); }
}
/** The ground outside the plot has the colour of the plot, also under snow. Gives true when something changed. */
export function snowOnStreets(k) {
  const now = drawn.get(k); if (!now) return false;
  const snow = !!k._snow_on, plot = k._meshPerName && k._meshPerName.ground_plot && k._meshPerName.ground_plot[0];
  const colour = plot ? plot.material.color.getHex() : snow ? 0xdfe7f2 : new THREE.Color(now.grass).getHex(), sig = snow + ":" + colour;
  if (sig === now.snow) return false;
  now.snow = sig; now.ground.color.setHex(colour); now.asphalt.color.set(snow ? SNOWY : ASPHALT); return true;
}
