// Energy: thin lines from the electricity meter to what draws the most, and to it from what gives: solar panels and a home battery. One mesh, one draw call; the width on the screen is the power.
// Loaded by energy.js when a meter with a place and an appliance with a place are found. Nothing here is specific to one home.
import { THREE, textSign, tagSign, heedSign } from "../overview.js";
import { powerText } from "./system/units.js";
import { carsOf, charging, placed } from "./system/ev-find.js";

export const LINES_MAX = 6, LINE_MIN_W = 5, FULL_W = 3000, FLOW_MS = 30000;
const STEPS = 24, NEAR = 0.6, CASING = 1.5;

/** Line width in px: 2 for next to nothing, 7 from three kilowatts. The square root keeps 40 W and 400 W apart. */
export const lineWidth = (w) => 2 + 5 * Math.sqrt(Math.min(Math.max(w, 0), FULL_W) / FULL_W);

/** Appliances that share a place (all that is known is the room) become one line, so that no line hides another. The ones that draw the most come first. */
export function linesFor(appliances, place, meter, max = LINES_MAX) {
  const at = new Map();
  if (!meter) return [];
  for (const x of appliances) {
    if (x.w == null || x.w < LINE_MIN_W) continue;
    const p = place(x.id); if (!p || Math.hypot(p.x - meter.x, p.y - meter.y, p.z - meter.z) < NEAR) continue;
    const key = [p.x, p.y, p.z].map((v) => Math.round(v * 10)).join(","), l = at.get(key) || { key, p, w: 0, itemList: [] };
    l.w += x.w; l.itemList.push(x); at.set(key, l);
  }
  return [...at.values()].sort((a, b) => b.w - a.w).slice(0, max);
}

const GIVES = { sun: 0xffd23d, battery: 0x58d6a6 };
/** What gives power to the home, or is filled by it: the solar panels, and the battery, which goes both ways. view = readEnergy, ids = { sun, battery }. into = towards the meter. */
export function sourcesFor(view, ids, place, meter, names) {
  const out = [];
  if (meter && view) for (const kind of ["sun", "battery"]) {
    const w = view[kind] && view[kind].w, id = ids[kind], p = id && w != null && Math.abs(w) >= LINE_MIN_W && (kind !== "sun" || w > 0) ? place(id) : null;
    if (!p || Math.hypot(p.x - meter.x, p.y - meter.y, p.z - meter.z) < 0.3) continue;
    out.push({ key: kind, kind, p, w: Math.abs(w), into: w > 0, tint: GIVES[kind], itemList: [{ id, nameLabel: names[kind], w: Math.abs(w) }] });
  }
  return out;
}
const CAR = 0x6fb7ff, LIFT = 0.5;
const roof = (b) => b && { x: (b.min.x + b.max.x) / 2, y: b.max.y, z: (b.min.z + b.max.z) / 2 };
/** The car of a house file: the one of the two that stands there now. */
function houseCar(k) { const g = [k._carG, k._carU].find((x) => x && x.visible && x.children.length); return g ? { p: roof(new THREE.Box3().setFromObject(g)), ent: ((k._data || {}).entityList || {}).car_place } : null; }
/** A line of its own from the meter to a charger that charges, whatever else draws more, and one from the charger to the car. The sign stands at the car, or at the charger when no car can be told.
 *  words: { name, level(v), added(kwh) }. */
export function carLines(k, h, appliances, place, meter, words) {
  if (!meter) return [];
  const items = placed(k), cars = carsOf(h, items, (i) => roof(k._itemsBox(i.id)), houseCar(k)), out = [];
  for (const { x, w, p, car, session } of charging(h, appliances, { items, cars, place })) {
    const said = (n, level) => [n, [level && words.level(level.v), powerText(w)].filter(Boolean).join(" · "), ...(session ? [words.added(session.kwh)] : [])], item = { id: x.id, nameLabel: x.nameLabel, w };
    if (Math.hypot(p.x - meter.x, p.y - meter.y, p.z - meter.z) >= NEAR) out.push({ key: "ev:" + x.id, kind: "charger", p, w, lift: LIFT, tint: CAR, itemList: [item], tag: car ? null : said(x.nameLabel) });
    if (car) out.push({ key: `car:${x.id}:${[car.p.x, car.p.z].map((v) => v.toFixed(1))}`, kind: "car", from: p, p: car.p, w, tint: CAR, itemList: [{ ...item, nameLabel: car.nameLabel || words.name }], tag: said(car.nameLabel || words.name, car.level) });
  }
  return out;
}
/** How fast the dots run: whole steps, so that they never jump when the time starts again. */
export const pace = (w) => (w < 500 ? 1 : w < 2000 ? 2 : 3);
const hue = (l, color) => (l.tint != null ? new THREE.Color(l.tint) : color(l.w));

/** A bow over the furniture, higher the further it goes. */
export function bow(a, b, n = STEPS, lift = 0) {
  const far = Math.hypot(b.x - a.x, b.z - a.z), top = 2 * (Math.max(a.y, b.y) + 0.4 + lift + far * 0.16) - (a.y + b.y) / 2, mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, out = [];
  for (let i = 0; i <= n; i++) { const t = i / n, u = 1 - t, q = (p, c, r) => u * u * p + 2 * u * t * c + t * t * r; out.push([q(a.x, mx, b.x), q(a.y, top, b.y), q(a.z, mz, b.z)]); }
  return out;
}

/** The line under a finger: distance in px to the nearest stretch, or null. Points behind the camera are {hidden}. */
export function nearest(lines, x, y, reach = 18) {
  let best = null, d0 = reach;
  for (const l of lines) for (let i = 1; i < l.px.length; i++) {
    const a = l.px[i - 1], b = l.px[i]; if (a.hidden || b.hidden) continue;
    const dx = b.x - a.x, dy = b.y - a.y, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1))), d = Math.hypot(x - a.x - t * dx, y - a.y - t * dy);
    if (d < d0) { d0 = d; best = l; }
  }
  return best;
}

export const VERT = `attribute vec3 next; attribute vec4 info; attribute vec3 tint; uniform vec2 size; varying vec3 vTint; varying vec4 vAt;
void main(){
  vec4 a = projectionMatrix * modelViewMatrix * vec4(position, 1.0), b = projectionMatrix * modelViewMatrix * vec4(next, 1.0);
  vec2 way = (b.xy / b.w - a.xy / a.w) * size * info.w; float far = length(way); way = far > 0.0001 ? way / far : vec2(1.0, 0.0);
  float half_ = info.y * 0.5 + ${CASING.toFixed(1)};
  a.xy += vec2(-way.y, way.x) * info.x * half_ * 2.0 / size * a.w;
  vTint = tint; vAt = vec4(info.x * half_, info.y * 0.5, info.z, abs(info.w)); gl_Position = a;
}`;
export const FRAG = `uniform float time, flow; varying vec3 vTint; varying vec4 vAt;
void main(){
  float edge = abs(vAt.x), core = 1.0 - smoothstep(vAt.y - 0.4, vAt.y + 0.4, edge), wave = fract(vAt.z * 0.45 - time * floor(vAt.w + 0.5));
  float spot = flow * smoothstep(0.62, 0.9, wave) * (1.0 - smoothstep(0.9, 1.0, wave));
  gl_FragColor = vec4(mix(vec3(0.02), mix(vTint, vec3(1.0), spot * 0.75), core), mix(0.7, 1.0, core));
  #include <colorspace_fragment>
}`;

export function geometry(lines, meter, color) {
  const pos = [], next = [], info = [], tint = [], index = [];
  for (const l of lines) {
    const p = (l.path = l.into ? bow(l.p, meter) : bow(l.from || meter, l.p, STEPS, l.lift)), c = hue(l, color), v = pace(l.w), wide = lineWidth(l.w); let along = 0;
    p.forEach((q, i) => {
      if (i) along += Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1], q[2] - p[i - 1][2]);
      const last = i === p.length - 1, o = p[last ? i - 1 : i + 1], n = pos.length / 3;
      for (const side of [-1, 1]) { pos.push(...q); next.push(...o); info.push(side, wide, along, last ? -v : v); tint.push(c.r, c.g, c.b); }
      if (!last) index.push(n, n + 1, n + 2, n + 2, n + 1, n + 3);
    });
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("next", new THREE.Float32BufferAttribute(next, 3));
  g.setAttribute("info", new THREE.Float32BufferAttribute(info, 4)); g.setAttribute("tint", new THREE.Float32BufferAttribute(tint, 3)); g.setIndex(index);
  return g;
}

export class EnergyLines {
  constructor(k, group, { color, chosen, say }) {
    this.say = say;   // what a battery does, in words
    this.k = k; this.group = group; this.color = color; this.onChosen = chosen; this.lines = []; this.keyName = ""; this.pick = null; this.now = 0;
    this.mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, uniforms: { size: { value: new THREE.Vector2(1, 1) }, time: { value: 0 }, flow: { value: 0 } } });
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), this.mat); this.mesh.name = "energy_lines"; this.mesh.frustumCulled = false; this.mesh.renderOrder = 21; this.mesh.raycast = () => {}; this.mesh.visible = false;
    this.mesh.onBeforeRender = (r) => this.frame(r); group.add(this.mesh);
    const c = (this.canvas = k._canvas);
    this.down = (e) => { this.at = e.isPrimary && !(e.button > 0) ? { x: e.clientX, y: e.clientY, t: performance.now() } : null; };
    this.up = (e) => this.press(e);
    if (c) { c.addEventListener("pointerdown", this.down, true); c.addEventListener("pointerup", this.up, true); }
  }
  shows(id) { return this.mesh.visible && this.lines.some((l) => l.itemList.some((x) => x.id === id)); }
  /** Returns true when something in the picture changed. rows: what the sign of the meter says below the power. edge: the colour of its frame. */
  update(lines, meter, total, rows = [], edge = "#ffd23d") {
    const was = this.keyName;
    this.keyName = lines.length ? [meter.x, meter.y, meter.z].map((v) => v.toFixed(2)).join() + "|" + lines.map((l) => `${l.key}:${l.into ? "in" : ""}:${pace(l.w)}:${Math.round(lineWidth(l.w) * 4)}:${hue(l, this.color).getHexString()}`).join("|") : "";
    const fresh = this.keyName !== was, paths = new Map(this.lines.map((l) => [l.key, l.path]));
    this.lines = lines; for (const l of lines) l.path = paths.get(l.key);
    if (fresh) {
      this.mesh.geometry.dispose(); this.mesh.geometry = geometry(lines, meter, this.color); this.mesh.visible = !!lines.length;
      if (!was && lines.length) this.start = performance.now();
    }
    const said = lines.length && total != null ? [powerText(total), ...rows] : [], text = said.length ? [...said, edge].join("|") : "", changed = this.drawTags();
    if (text !== this.totalText || (text && fresh)) {
      this.totalText = text; this.away("hub");
      if (text) { this.hub = tagSign(textSign(said, said.length > 1 ? { width: 400, height: said.length > 2 ? 210 : 150, scale: 3.0, frame: edge } : { width: 256, height: 96, scale: 2.0, frame: edge }), "power", "meter"); this.hub.position.set(meter.x, meter.y + 0.35, meter.z); this.hub.renderOrder = 24; this.hub.name = "energy_meter"; this.hub.userData.stays = true; this.group.add(this.hub); }
      return this.drawPick() || true;
    }
    return this.drawPick() || fresh || changed;
  }
  choose(key) { this.pick = key; const l = this.lines.find((x) => x.key === key); this.drawPick(); this.onChosen(l || null); this.k._drawNow(); }
  chooseItem(id) { const l = this.lines.find((x) => x.itemList.some((y) => y.id === id)); if (l) this.choose(l.key); return !!l; }
  drawPick() {
    const l = this.lines.find((x) => x.key === this.pick), rows = l && !l.kind ? (l.itemList.length > 3 ? [...l.itemList.slice(0, 2).map((x) => `${x.nameLabel} ${powerText(x.w)}`), `+${l.itemList.length - 2}: ${powerText(l.itemList.slice(2).reduce((s, x) => s + x.w, 0))}`] : l.itemList.length > 1 ? l.itemList.map((x) => `${x.nameLabel} ${powerText(x.w)}`) : [l.itemList[0].nameLabel, powerText(l.w)]) : null, key = rows ? l.key + rows.join("|") + this.color(l.w).getHexString() : "";
    if (key === (this.pickKey || "")) return false;
    this.pickKey = key; this.away("sign");
    if (rows) { this.sign = textSign(rows, { width: 320, height: 70 + 60 * rows.length, scale: 2.8, frame: "#" + this.color(l.w).getHexString() }); this.sign.position.set(l.p.x, l.p.y + 0.9, l.p.z); this.sign.renderOrder = 25; this.sign.name = "energy_pick"; heedSign(this.sign); this.group.add(this.sign); }
    return true;
  }
  /* What gives has its name and its power in sight without a press: colour alone does not say what it is. */
  drawTags() {
    const l = this.lines.filter((x) => x.kind && x.tag !== null).map((x) => [x, x.tag || [x.itemList[0].nameLabel, (this.say && this.say(x)) || powerText(x.w)]]), key = l.map(([x, rows]) => `${x.key}${rows.join()}${powerText(x.w)}${x.p.x},${x.p.z}`).join("|"); if (key === (this.tagKey || "")) return false;
    this.tagKey = key; for (const s of this.tags || []) { s.material.map.dispose(); s.material.dispose(); s.parent && s.parent.remove(s); }
    this.tags = l.map(([x, rows]) => { const s = textSign(rows, { width: 320, height: rows.length > 2 ? 210 : 150, scale: 2.6, frame: "#" + hue(x, this.color).getHexString() }); s.position.set(x.p.x, x.p.y + 0.7, x.p.z); s.renderOrder = 24; s.name = "energy_source"; tagSign(s, "power", x.itemList[0].id).userData.stays = true; this.group.add(s); return s; });
    return true;
  }
  away(n) { const s = this[n]; if (!s) return; s.material.map.dispose(); s.material.dispose(); s.parent && s.parent.remove(s); this[n] = null; }
  frame(r) {
    const u = this.mat.uniforms, now = performance.now(), k = this.k; r.getSize(u.size.value);
    const on = !k._withoutMotion() && now - this.start < FLOW_MS; u.flow.value = on || k._flowTime != null ? 1 : 0;   // _flowTime: seconds, for a film that is drawn picture by picture
    if (!on && k._flowTime == null) return;
    u.time.value = (k._flowTime != null ? k._flowTime / 2.2 : (now - this.start) / 2200) % 1; if (k._flowTime != null) return;
    if (this.waiting) return; this.waiting = true;
    setTimeout(() => { this.waiting = false; if (this.mesh.parent && this.group.visible && k.isConnected) k._drawNow(); }, 45);
  }
  press(e) {
    const a = this.at, k = this.k; this.at = null;
    if (!a || !this.mesh.visible || !this.group.visible || Math.hypot(e.clientX - a.x, e.clientY - a.y) > 6 || performance.now() - a.t > 600) return;
    if (k._pressHook || k._entChoosing || k._moveAll || k._plantMove || k._zbMove || k._lampMove || k._entMove) return;   // another tool has the finger
    const l = this.under(e.clientX, e.clientY);
    if (!l) { if (this.pick) { this.pick = null; if (this.drawPick()) k._drawNow(); } return; }
    if (k._letGo) k._letGo();   // the card must not also open the room behind the line; the camera still gets its pointerup
    this.choose(this.pick === l.key ? null : l.key);
  }
  under(x, y) {
    const b = this.canvas.getBoundingClientRect(), v = new THREE.Vector3(), cam = this.k._cam;
    return nearest(this.lines.filter((l) => l.path).map((l) => ({ ...l, px: l.path.map((q) => { v.set(q[0], q[1], q[2]).project(cam); return { x: b.left + (v.x + 1) / 2 * b.width, y: b.top + (1 - v.y) / 2 * b.height, hidden: v.z > 1 }; }) })), x, y);
  }
  stop() {
    const c = this.canvas; if (c) { c.removeEventListener("pointerdown", this.down, true); c.removeEventListener("pointerup", this.up, true); }
    this.lines = []; this.drawTags(); this.away("hub"); this.away("sign"); this.mesh.geometry.dispose(); this.mat.dispose(); this.mesh.parent && this.mesh.parent.remove(this.mesh); this.lines = [];
  }
}
