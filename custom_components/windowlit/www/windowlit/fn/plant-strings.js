import * as T from "../three.module.min.js";
import { plantModelRef } from "../plant3d.js";
import { STRING_KEY, bedKey, treeKey } from "./string-keys.js";
import { groundUnder, slopes } from "./ground-height.js";
import { crownRadius } from "./tree-shapes.js";
import { say } from "./lang.js";
import { plantMonth } from "./plant-climate.js";
import { isLamp, lampChoices } from "./lamp-choices.js";
import { itemsOf } from "./plant-place.js";
import { placedKind } from "./plant-heights.js";
import { partOf } from "./home-templates-parts.js";

export { STRING_KEY, treeKey };
const clamp = T.MathUtils.clamp;
const tau = Math.PI * 2;
const warm = [255, 183, 99];

export function bindings(value) {
  return Object.fromEntries(Object.entries(value || {}).filter(([key, id]) =>
    /^(plant|tree|bed|item):.+/.test(key) && isLamp(id)));
}

const label = v => [v.type, v.nameLabel].filter(Boolean).join(" ") || String(v.id);

/** A plant from the catalogue: a tree, a bush or a flower outdoors, or one in a pot indoors. A hedge is as long as a wall, and one that hangs from the ceiling has nothing to stand beside. */
export const plantType = (type) => !/hedge$/i.test(type) && (!!placedKind(type) || (partOf.get(type) === "potted" && type !== "goldenPothos"));
/** The meshes of a thing lie where they are in the house: gathered round its own foot, as the models of the other plants. */
function itemModel(k, id, x, y, z) {
  const parts = (k._meshPerName || {})[id] || []; if (!parts.length) return null;
  const g = new T.Group(); for (const m of parts) { const c = new T.Mesh(m.geometry, m.material); c.position.copy(m.position); c.position.x -= x; c.position.y -= y; c.position.z -= z; g.add(c); }
  g.position.set(x, y, z); return g;
}

export function targets(k) {
  const data = k._data, ground = data.mark?.level || 0, out = new Map();
  const add = (key, name, x, y, z, model, plant, tree) => {
    if (![x, y, z].every(Number.isFinite)) return;
    if (key.startsWith("bed:") && out.has(key)) key += ":" + x + ":" + z;
    out.set(key, { key, name, x, y, z, model, plant, tree });
  };
  const registry = k._plantOn ? k._plantFil : k._alwaysReg;
  const positions = k._plantOn ? k._plantPos : k._alwaysPos;
  for (const v of registry?.plants || []) {
    if (positions?.[v.id] === null) continue;
    const [x, z] = k._alwaysMode(v.id, v.guess?.[0], v.guess?.[1]);
    add("plant:" + v.id, label(v), x, groundUnder(data, x, z), z, k._plantOn ? k._plantMesh?.get(v.id) : null, v);
  }
  for (const [id, v] of Object.entries(data.always || {})) {
    const [x, z] = k._alwaysMode(id, v.x0, v.z0);
    add("plant:" + id, v.nameLabel || id, x, groundUnder(data, x, z), z, k._plantOn && k._plantMesh?.get(id) || k._alwaysMesh?.[id]);
  }
  const trees = new Map((k._scen?.getObjectByName("trad_former")?.children || []).map(o => [o.name, o]));
  for (const tree of data.tree || []) {
    const [x, z] = tree.plantItem ? k._alwaysMode(tree.plantItem, tree.x, tree.z) : [tree.x, tree.z];
    const model = trees.get("trad_" + tree.n + "_grp");
    add(treeKey(tree), tree.nameLabel || say("Tree {n}", { n: tree.n }), x, slopes(data) ? groundUnder(data, x, z) : ground + (tree.y || 0), z, model, null, tree);
  }
  for (const bed of data.beds || []) for (const q of bed.plants || []) {
    add(bedKey(bed, q), label(q.v) + " · " + (bed.nameLabel || say("Planting bed")), q.x, q.y, q.z, null, q.v);
  }
  for (const [id, f] of Object.entries(itemsOf(k))) if (f && !f.hidden && plantType(f.type)) {
    add("item:" + id, f.nameLabel || id, f.x, f.y || 0, f.z, itemModel(k, id, f.x, f.y || 0, f.z));
    const t = out.get("item:" + id); if (t) t.item = f;
  }
  return out;
}

// Sample the local canopy before the renderer merges plants by material.
// Ignore invisible picking cylinders, labels and selection rings.
function canopy(model) {
  const points = [], point = new T.Vector3();
  if (!model) return points;
  model.updateWorldMatrix(true, true);
  const local = model.matrixWorld.clone().invert();
  model.traverse(o => {
    if ((!o.isMesh && !o.isLineSegments) || o.userData.ring || o.material.opacity === 0) return;
    const pos = o.geometry.attributes.position, matrix = local.clone().multiply(o.matrixWorld);
    for (let i = 0; i < pos.count; i += Math.ceil(pos.count / 2400)) {
      point.fromBufferAttribute(pos, i).applyMatrix4(matrix).multiply(model.scale);
      if (point.y >= -1e-6) points.push(point.clone());
    }
  });
  return points;
}

// Use a height and azimuth grid so the strand dips between uneven branches.
// The branches (or leaves) near the bulbs catch their light: the same triangles once more, added on top, brightest close to a bulb.
export function glow(model, bulbs, reach) {
  const pos = [], power = [], p = new T.Vector3(), parts = [];
  if (!model) return { pos, power };
  model.updateWorldMatrix(true, true);
  const local = model.matrixWorld.clone().invert();
  model.traverse(o => { if (o.isMesh && !o.isInstancedMesh && !o.userData.ring && o.material.opacity !== 0) parts.push(o); });
  const count = parts.reduce((n, o) => n + (o.geometry.index || o.geometry.attributes.position).count, 0);
  if (count > 24000) return { pos, power };
  const cells = new Map(), cell = v => Math.floor(v / reach), key = (x, y, z) => ((x + 2048) * 4096 + y + 2048) * 4096 + z + 2048;   // a number: this is asked for every corner of a crown
  const around = new Map(), about = (x, y, z) => {
    const own = key(x, y, z); let l = around.get(own);
    if (!l) { l = []; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (let n = -1; n < 2; n++) l.push(...cells.get(key(x + i, y + j, z + n)) || []); around.set(own, l); }
    return l;
  };
  for (const b of bulbs) { const k = key(cell(b.x), cell(b.y), cell(b.z)); (cells.get(k) || cells.set(k, []).get(k)).push(b); }
  for (const o of parts) {
    const at = o.geometry.attributes.position, index = o.geometry.index, matrix = local.clone().multiply(o.matrixWorld);
    for (let i = 0; i < (index || at).count; i++) {
      p.fromBufferAttribute(at, index ? index.getX(i) : i).applyMatrix4(matrix).multiply(model.scale);
      let near = reach * reach;
      for (const b of about(cell(p.x), cell(p.y), cell(p.z))) near = Math.min(near, b.distanceToSquared(p));
      pos.push(p.x, p.y, p.z);
      power.push((1 - Math.sqrt(near) / reach) ** 2);
    }
  }
  return { pos, power };
}

/** What goes round a plant: { target, shape }, or null when nothing of it is drawn. cache is shared between the plants and thrown away by the one who asks. */
export function shapeFor(k, target, cache) {
  let model = target.model;
  if (!model && target.plant) {
    const date = k._seasonDate();
    model = plantModelRef(T, target.plant, { isIt: date.getFullYear(), month: plantMonth(k, date), cache });
  }
  if (!model && !target.tree) return null;
  target.angle = model?.rotation.y || 0;
  if (!target.model && target.key.startsWith("plant:")) target.angle = k._turnOf("plantItem", target.plant.id) * Math.PI / 180;
  return { target, shape: strand(model, target.tree) };
}

export function strand(model, tree) {
  const samples = canopy(model);
  let height = 0, radius = 0;
  for (const p of samples) {
    height = Math.max(height, p.y);
    radius = Math.max(radius, Math.hypot(p.x, p.z));
  }
  if (!height || !radius) {
    height = tree?.height || 6;
    radius = tree?.r || crownRadius(tree?.species, height);
  }
  const rows = 18, sectors = 32, grid = new Float32Array(rows * sectors);
  for (const p of samples) {
    const row = Math.round(p.y / height * (rows - 1));
    const col = Math.round(Math.atan2(p.z, p.x) / tau * sectors) + sectors;
    const r = Math.hypot(p.x, p.z);
    for (let dy = -2; dy <= 2; dy++) for (let dx = -3; dx <= 3; dx++) {
      if (row + dy < 0 || row + dy >= rows) continue;
      const i = (row + dy) * sectors + (col + dx) % sectors;
      grid[i] = Math.max(grid[i], r * (1 - 0.055 * dy * dy - 0.03 * dx * dx));
    }
  }
  const turns = clamp(Math.round(height * 2.4), 3, 8), path = [];
  const crown = samples.filter(p => Math.hypot(p.x, p.z) >= radius * 0.35);
  const bottom = crown.reduce((min, p) => Math.min(min, p.y / height), 1);
  const base = crown.length ? clamp(bottom + 0.05, 0.14, 0.68) : 0.38;
  for (let i = 0; i <= turns * sectors; i++) {
    const u = i / (turns * sectors), a = tau * i / sectors;
    const y = base + ((model?.userData.airy ? 0.74 : 0.92) - base) * u + 0.012 * Math.sin(3 * a + u);
    const row = Math.round(y * (rows - 1)), col = i % sectors;
    const at = dx => grid[row * sectors + (col + sectors + dx) % sectors];
    const edge = (at(-1) + 2 * at(0) + at(1)) / 4;
    const fallback = radius * (tree?.species === "spruce" ? 1 - y : Math.sqrt(1 - (u * 1.8 - 0.85) ** 2));
    const r = (edge || fallback) * ((model?.userData.airy ? 0.86 : 1.01) + 0.04 * Math.sin(5 * a + u)) + 0.008;   // among open branches the strand lies inside the crown
    path.push(new T.Vector3(r * Math.cos(a), y * height, r * Math.sin(a)));
  }
  const curve = new T.CatmullRomCurve3(path);
  const bulbs = curve.getSpacedPoints(clamp(Math.round(curve.getLength() / 0.15), 24, 220));
  return { radius, wire: curve.getPoints(path.length * 2), bulbs, glow: glow(model, bulbs, clamp(radius * 0.5, 0.2, 0.6)) };
}

// One instanced quad batch for all bulbs and snow pools. Negative size marks a ground plane.
const vertexShader = `
  attribute vec3 anchor;
  attribute vec3 tint;
  attribute float size;
  attribute float phase;
  uniform float seconds;
  varying vec2 coord;
  varying vec3 lightColor;
  varying float ground;
  void main() {
    coord = position.xy;
    ground = step(size, 0.0);
    vec4 eye = modelViewMatrix * vec4(anchor, 1.0);
    if (size < 0.0) {
      eye += modelViewMatrix * vec4(position.x * size, 0.0, position.y * size, 0.0);
      lightColor = tint;
    } else {
      float pulse = 0.5 + 0.5 * sin(seconds * (1.2 + fract(phase)) + phase);
      float sparkle = pow(pulse, 8.0);
      eye.xy += position.xy * max(size, -eye.z * 0.003) * (1.0 + 0.22 * sparkle);
      lightColor = tint * (0.77 + 0.6 * sparkle);
    }
    gl_Position = projectionMatrix * eye;
  }`;
const fragmentShader = `
  varying vec2 coord;
  varying vec3 lightColor;
  varying float ground;
  uniform float snow;
  void main() {
    float r2 = dot(coord, coord);
    if (r2 >= 1.0) discard;
    float falloff = exp(-4.5 * r2) * (1.0 - r2);
    float power = ground > 0.5 ? snow * 0.18 * falloff :
      0.16 * falloff + 1.1 * (1.0 - smoothstep(0.005, 0.045, r2));
    gl_FragColor = vec4(lightColor * power, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

export class StringBatch {
  constructor(scene, placements) {
    this.group = new T.Group();
    this.group.name = "plant-strings";
    const wire = [], anchors = [], sizes = [], phases = [], shine = [], power = [];
    this.ranges = [];
    for (const { target, entity, shape } of placements) {
      const first = sizes.length, start = wire.length / 3, from = power.length;
      for (const v of shape.glow?.pos || []) shine.push(v);
      for (const v of shape.glow?.power || []) power.push(v);
      for (let i = 1; i < shape.wire.length; i++) wire.push(...shape.wire[i - 1], ...shape.wire[i]);
      for (const p of shape.bulbs) {
        anchors.push(...p);
        sizes.push(clamp(shape.radius * 0.07, 0.04, 0.08));
        phases.push(sizes.length * 2.39996);
      }
      anchors.push(0, 0.025, 0);
      sizes.push(-Math.max(0.55, shape.radius * 1.85));
      phases.push(0);
      this.ranges.push({ target, entity, first, end: sizes.length, start, stop: wire.length / 3, from, to: power.length });
    }
    const cable = new T.BufferGeometry();
    this.wire = new T.Float32BufferAttribute(wire, 3);
    cable.setAttribute("position", this.wire);
    const lines = new T.LineSegments(cable, new T.LineBasicMaterial({ color: 0x384135, transparent: true, opacity: 0.68, depthWrite: false }));
    const g = new T.InstancedBufferGeometry();
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute("position", new T.Float32BufferAttribute([-1,-1,0, 1,-1,0, 1,1,0, -1,1,0], 3));
    this.anchor = new T.InstancedBufferAttribute(new Float32Array(anchors), 3);
    this.tint = new T.InstancedBufferAttribute(new Float32Array(anchors.length), 3);
    g.setAttribute("anchor", this.anchor);
    g.setAttribute("tint", this.tint);
    g.setAttribute("size", new T.InstancedBufferAttribute(new Float32Array(sizes), 1));
    g.setAttribute("phase", new T.InstancedBufferAttribute(new Float32Array(phases), 1));
    g.instanceCount = sizes.length;
    this.uniforms = { seconds: { value: 0 }, snow: { value: 0 } };
    this.lights = new T.Mesh(g, new T.ShaderMaterial({ vertexShader, fragmentShader, uniforms: this.uniforms,
      transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, forceSinglePass: true }));
    this.lights.renderOrder = 4;
    const lit = new T.BufferGeometry();
    this.shine = new T.Float32BufferAttribute(shine, 3);
    this.shineTint = new T.Float32BufferAttribute(new Float32Array(shine.length), 3);
    this.power = power;
    lit.setAttribute("position", this.shine);
    lit.setAttribute("color", this.shineTint);
    this.lit = new T.Mesh(lit, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: T.AdditiveBlending,
      depthWrite: false, side: T.DoubleSide, forceSinglePass: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }));
    for (const o of [this.lights, this.lit]) o.material.defines = { ...o.material.defines, LIGHT_LAYER: 1 };   // scene-look.js: on paper there is nothing to add to
    this.lit.renderOrder = 3;
    this.group.add(lines, this.lights, this.lit);
    for (const o of this.group.children) { o.frustumCulled = false; o.raycast = () => {}; }
    this.localWire = this.wire.array.slice();
    this.localAnchors = this.anchor.array.slice();
    this.localShine = this.shine.array.slice();
    this.move();
    scene.add(this.group);
  }

  move() {
    for (const { target, first, end, start, stop, from, to } of this.ranges) {
      const { x, y, z, angle = 0 } = target, c = Math.cos(angle), s = Math.sin(angle);
      const put = (attr, local, from, to) => {
        for (let i = from; i < to; i++) {
          const j = i * 3, a = local[j], b = local[j + 2];
          attr.setXYZ(i, x + a * c + b * s, y + local[j + 1], z + b * c - a * s);
        }
        attr.needsUpdate = true;
      };
      put(this.wire, this.localWire, start, stop);
      put(this.anchor, this.localAnchors, first, end);
      put(this.shine, this.localShine, from, to);
    }
    const [lines, lights] = this.group.children;
    lines.geometry.computeBoundingBox();
    lines.geometry.computeBoundingSphere();
    lights.geometry.boundingBox = lines.geometry.boundingBox.clone();
    lights.geometry.boundingSphere = lines.geometry.boundingSphere.clone();
  }

  update(states, lampColor) {
    let lit = false;
    let changed = false;
    for (const range of this.ranges) {
      const { entity, first, end, from, to } = range;
      const f = lampColor(states, [entity], warm);
      const color = new T.Color();
      if (f && states[entity].attributes?.brightness !== 0 && f.c.every(Number.isFinite) && Number.isFinite(f.br)) {
        color.setRGB(...f.c.map(v => v / 255), T.SRGBColorSpace).multiplyScalar(f.br);
        lit = true;
      } else color.setRGB(0, 0, 0);
      if (range.color?.equals(color)) continue;
      range.color = color;
      changed = true;
      for (let i = first; i < end; i++) this.tint.setXYZ(i, color.r, color.g, color.b);
      for (let i = from; i < to; i++) { const f = 0.24 * this.power[i]; this.shineTint.setXYZ(i, color.r * f, color.g * f, color.b * f); }
    }
    if (changed) this.tint.needsUpdate = this.shineTint.needsUpdate = true;
    this.lights.visible = this.lit.visible = lit;
    return changed;
  }

  dispose() {
    this.group.removeFromParent();
    for (const child of this.group.children) { child.geometry.dispose(); child.material.dispose(); }
  }
}

const css = `
.plant-string { display:grid; gap:.7rem; min-width:0; margin:.8rem 0; padding:12px; color:var(--sg-text); background:var(--sg-yta-2,var(--sg-yta)); border-radius:16px; font:inherit; line-height:1.5; overflow-wrap:anywhere; text-align:start }
.plant-string label { display:grid; gap:4px; font-weight:600 }
.plant-string summary { padding:10px 0; font-weight:600 }
.plant-string details[open] summary { margin-bottom:.25rem }
.plant-string button:disabled { cursor:default; border-style:dashed }
.plant-string :is(button,select,summary):focus-visible { outline:3px solid var(--sg-fokus); outline-offset:2px }
.plant-string .actions { display:flex; flex-wrap:wrap; gap:.65rem }
.plant-string .actions > * { flex:1 1 8rem }
.plant-string [hidden] { display:none!important }
.sglan-inre[data-flik=strings] .plant-string>strong { display:none }
`;

function element(parent, tag, text) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  parent.append(node);
  return node;
}
function button(parent, text, action) {
  const b = element(parent, "button", text);
  b.type = "button";
  b.onclick = action;
  return b;
}

class StringPanel {
  constructor(owner, parent, fixed) {
    this.owner = owner;
    this.fixed = fixed;
    const root = this.root = element(parent, "section");
    root.className = "plant-string";
    root.setAttribute("aria-label", "Plant string lights");
    element(root, "style", css);
    element(root, "strong", "Plant string lights");
    this.place = element(element(root, "label", "Plant or tree"), "select");
    this.place.onchange = () => this.refresh();
    this.place.parentElement.hidden = !!fixed;
    this.description = element(root, "span");
    this.actions = element(root, "div");
    this.actions.className = "actions";
    const k = owner.k;
    this.toggle = button(this.actions, "Power", async () => {
      const id = this.entity;
      if (!id || k._control.blocked(id)) return;
      this.toggle.disabled = true;
      this.toggle.setAttribute("aria-busy", "true");
      try { await k._control.assign([id], k._hass.states[id]?.state !== "on"); }
      finally { this.toggle.removeAttribute("aria-busy"); this.update(); }
    });
    this.info = button(this.actions, "Light controls", () => {
      if (this.entity && !k._control.blocked(this.entity)) k._moreInfo(this.entity);
    });
    this.editor = element(root, "details");
    element(this.editor, "summary", "Place or change a string");
    this.light = element(element(this.editor, "label", "Light entity"), "select");
    this.light.onchange = () => this.save.disabled = !this.light.value;
    const buttons = element(this.editor, "div");
    buttons.className = "actions";
    buttons.style.marginTop = ".75rem";
    this.save = button(buttons, "Save placement", () => this.write(this.light.value));
    this.save.className = "sg-knapp primar";
    this.remove = button(buttons, "Remove string", () => this.write(null));
    this.status = element(root, "span");
    this.status.setAttribute("role", "status");
    this.refresh();
  }

  get key() { return this.fixed || this.place.value; }
  get entity() { return this.owner.links[this.key]; }

  refresh() {
    const { k, links, available } = this.owner, previous = this.key;
    this.wasEditable = this.owner.editable;
    const choices = new Map(available);
    for (const key of Object.keys(links)) if (!choices.has(key)) choices.set(key, { name: say("Missing plant · {a}", { a: key }) });
    this.place.replaceChildren();
    const names = new Set(), duplicates = new Set();
    for (const { name } of choices.values()) { if (names.has(name)) duplicates.add(name); names.add(name); }
    for (const [key, target] of choices) {
      if (!this.owner.editable && !k.profileAllows(links[key])) continue;
      if (!this.owner.editable && !links[key]) continue;
      const location = duplicates.has(target.name) ? " · " + target.x.toFixed(1) + ", " + target.z.toFixed(1) + " m" : "";
      this.place.add(new Option(links[key] ? say("{a} · linked", { a: target.name + location }) : target.name + location, key));
    }
    if (choices.has(previous)) this.place.value = previous;
    this.light.replaceChildren(new Option("Choose a light", ""));
    if (this.owner.editable) {
      for (const [id, name] of lampChoices(k._hass)) if (k.profileAllows(id)) this.light.add(new Option(name + " · " + id, id));
    }
    this.light.value = this.entity || "";
    if (this.light.selectedIndex < 0) this.light.selectedIndex = 0;
    this.save.disabled = !this.light.value;
    this.status.textContent = "";
    this.update();
  }

  update() {
    const { k, available, editable } = this.owner, id = this.entity;
    const state = id && k.profileAllows(id) && k._hass?.states?.[id];
    const on = state?.state === "on", ready = on || state?.state === "off";
    const missing = !available.has(this.key);
    this.root.hidden = !editable && !state && (!!this.fixed || !this.place.length);
    this.editor.hidden = !editable || (!id && missing);
    this.remove.hidden = !id;
    this.light.disabled = missing || !!this.busy;
    if (!editable && this.editor.open) this.editor.open = false;
    this.save.disabled = !!this.busy || missing || !this.light.value;
    this.actions.hidden = !state;
    const locked = !ready || !!k._fn?.only() || k._control.timeTravel() || k._hass?.can?.control === false || !!k._control.sourceInterlock(id);
    this.toggle.disabled = locked || this.toggle.hasAttribute("aria-busy");
    this.info.disabled = locked;
    this.toggle.setAttribute("aria-pressed", String(on));
    this.toggle.textContent = say(ready ? (on ? "On (light)" : "Off (light)") : "Unavailable");
    const name = state?.attributes?.friendly_name || id;
    this.toggle.setAttribute("aria-label", say("{a} · Light string {b}", { a: this.toggle.textContent, b: state ? name : "" }).trim());
    const brightness = state?.attributes?.brightness;
    const level = on && Number.isFinite(brightness) ? " · " + Math.round(brightness / 2.55) + "%" : "";
    this.description.textContent = !this.key ? "Turn on the Plants layer or add a tree to your plan." :
      missing ? "Plant missing. Remove the link or restore the plant." :
      !id ? "No string placed." : !state ? "Light unavailable." : name + level + (ready && locked ? " · " + say("View only") : "");
  }

  async write(id) {
    if (this.busy) return;
    this.busy = true;
    const key = this.key;
    this.editor.setAttribute("aria-busy", "true");
    this.place.disabled = this.light.disabled = this.save.disabled = this.remove.disabled = true;
    this.status.textContent = "Saving…";
    try {
      await this.owner.save(key, id);
      this.status.textContent = id ? "String saved." : "String removed. The light was left unchanged.";
      if (this.key === key) this.editor.querySelector("summary").focus();
    } catch {
      this.status.textContent = "Could not save this placement. Check permissions and the connection.";
    } finally {
      this.busy = false;
      this.place.disabled = this.remove.disabled = false;
      this.editor.removeAttribute("aria-busy");
      this.update();
    }
  }
}

export class PlantStrings {
  constructor(k, lampColor) {
    this.k = k;
    this.lampColor = lampColor;
    this.links = {};
    this.available = new Map();
    this.panels = new Set();
    this.motion = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");
    this.changed = () => k._drawNow();
    this.motion?.addEventListener?.("change", this.changed);
  }

  get needsRegistry() { return Object.keys(this.links).some(key => key.startsWith("plant:")); }

  get editable() {
    const k = this.k;
    return !this.stopped && !!this.source && k.isAdmin() && !k._fn?.only() && !k._fn?.limited() &&
      !k._control.timeTravel() && (this.source.canWriteTo?.(STRING_KEY) ?? true);
  }

  async start() {
    try {
      const source = await this.k._source();
      if (this.stopped) return;
      this.source = source;
      const value = await source.readOut(STRING_KEY);
      if (this.stopped) return;
      this.accept(value);
      this.unsubscribe = source.follow?.(STRING_KEY, next => this.accept(next));
    } catch {
      if (!this.stopped) this.k._message("Could not load plant string lights.");
    }
  }

  accept(value) {
    if (this.stopped) return;
    const links = bindings(value);
    if (this.ready && JSON.stringify(links) === JSON.stringify(this.links)) return;
    this.ready = true;
    this.links = links;
    this.rebuild();
    const k = this.k;
    if (!k._plantOn && !this.requested && Object.keys(this.links).some(key => key.startsWith("plant:") && !this.available.has(key))) {
      this.requested = true;
      k._alwaysStart(true);
    }
  }

  followRegistry() {
    const k = this.k;
    if (this.stopRegistry || !this.needsRegistry || !k._D?.follow) return;
    this.stopRegistry = k._D.follow(k._hass, k._D.KEY_PLANTS, value => {
      if (this.stopped || k._plantOn || !k._alwaysReg || !this.needsRegistry) return;
      k._alwaysReg.plants = k._D.itemList(value, k._alwaysReg.fil);
      k._alwaysBuildModels();
      k._alwaysUpdate();
      k._staticsBuild();
      k._drawNow();
    });
  }

  async save(key, id) {
    if (!this.editable || !key || (id !== null && (!this.available.has(key) || !isLamp(id) ||
        !this.k._hass.states[id] || !this.k.profileAllows(id)))) throw new Error("Invalid placement");
    const result = await this.k._others(STRING_KEY, links => {
      if (id === null) delete links[key];
      else links[key] = id;
    }, bindings);
    this.accept(result);
  }

  /** The lamps of some plants at once: change = { plant: lamp or null }. Gives what they had, to go back to. */
  async change(change) {
    await this.begun;
    if (!this.editable) throw new Error("Could not save. Try again.");
    let before = {};
    const result = await this.k._others(STRING_KEY, links => {
      before = {};
      for (const [key, id] of Object.entries(change)) {
        before[key] = links[key] ?? null;
        if (id) links[key] = id; else delete links[key];
      }
    }, bindings);
    this.accept(result);
    return before;
  }

  panel(parent, fixed) {
    this.available = targets(this.k);
    for (const panel of this.panels) if (!panel.root.isConnected) this.panels.delete(panel);
    this.panels.add(new StringPanel(this, parent, fixed));
  }

  visit(fn) {
    for (const panel of this.panels) {
      if (panel.root.isConnected) fn(panel);
      else this.panels.delete(panel);
    }
  }

  rebuild() {
    if (this.stopped) return;
    const k = this.k;
    clearTimeout(this.timer); this.timer = null;
    const removed = !!this.batch;
    this.batch?.dispose();
    this.batch = null;
    if (!Object.keys(this.links).length && !this.panels.size) {
      this.available.clear();
      if (removed) { k._lfL?.stand(k); k._drawNow(); }
      return;
    }
    this.available = targets(k);
    this.followRegistry();
    const placements = [], cache = {};
    for (const [key, entity] of Object.entries(this.links)) {
      const target = this.available.get(key);
      if (!target) continue;
      const round = shapeFor(k, target, cache);
      if (round) placements.push({ ...round, entity });
    }
    for (const resource of Object.values(cache)) resource.dispose();
    if (placements.length) {
      this.batch = new StringBatch(k._scen, placements);
      this.batch.update(k._hass?.states || {}, this.lampColor);
    }
    this.visit(p => p.refresh());
    k._lfL?.stand(k);   // a string that was wound round a plant by hand comes back, or goes
    k._drawNow();
  }

  move() {
    if (!this.batch) return;
    let changed = false;
    for (const { target } of this.batch.ranges) {
      if (!target.key.startsWith("plant:")) continue;
      const id = target.tree?.plantItem ?? target.plant?.id ?? target.key.slice(6);
      const [x, z] = this.k._alwaysMode(id, target.x, target.z);
      const angle = target.model?.rotation.y ?? target.angle;
      if (x !== target.x || z !== target.z || angle !== target.angle) {
        Object.assign(target, { x, z, angle });
        changed = true;
      }
    }
    if (changed) this.batch.move();
  }

  update(h) {
    const states = h?.states || {};
    this.visit(panel => {
      if (panel.wasEditable !== this.editable) panel.refresh();
      else panel.update();
    });
    if (this.batch?.update(states, this.lampColor)) this.k._drawNow();
  }

  frame(now) {
    if (!this.batch) return;
    const { uniforms, lights } = this.batch;
    uniforms.snow.value = this.k._snow_on ? 1 : 0;
    const animate = lights.visible && !this.k._withoutMotion();
    uniforms.seconds.value = animate ? now * 0.001 : 0;
    if (!animate && this.timer) { clearTimeout(this.timer); this.timer = null; }
    if (animate && !this.timer) this.timer = setTimeout(this.twinkle ||= () => {
      this.timer = null;
      if (this.stopped) return;
      if (this.k._rest?.drawing?.()) this.timer = setTimeout(this.twinkle, 80); else this.k._drawNow();
    }, 80);
  }

  dispose() {
    this.stopped = true;
    clearTimeout(this.timer);
    this.unsubscribe?.();
    this.stopRegistry?.();
    this.motion?.removeEventListener?.("change", this.changed);
    this.batch?.dispose();
    this.panels.clear();
  }
}
