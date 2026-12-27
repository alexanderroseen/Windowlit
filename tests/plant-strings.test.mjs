import test from "node:test";
import assert from "node:assert/strict";
import * as T from "../custom_components/windowlit/www/windowlit/three.module.min.js";
import { plantModelRef } from "../custom_components/windowlit/www/windowlit/plant3d.js";
import { treeGeo } from "../custom_components/windowlit/www/windowlit/fn/tree-shapes.js";
import { bindings, targets, strand, StringBatch, PlantStrings, STRING_KEY } from "../custom_components/windowlit/www/windowlit/fn/plant-strings.js";

const lamp = "light.garden";
const shrub = { id: "lilac", type: "Shrub", guess: [1, 2] };
const key = "plant:" + shrub.id;
const makeModel = () => plantModelRef(T, shrub, { month: 12, isIt: 2026 });
const light = (brightness, rgb_color) => ({ state: "on", attributes: { brightness, rgb_color } });
function color(states, [id], fallback) {
  const s = states[id];
  return s?.state === "on" ? { c: s.attributes.rgb_color || fallback, br: s.attributes.brightness / 255 } : null;
}

function fixture(initial = {}) {
  let saved = initial, notify, stopped = false;
  const source = {
    async readOut(name) { assert.equal(name, STRING_KEY); return saved; },
    follow(name, fn) { assert.equal(name, STRING_KEY); notify = fn; return () => { stopped = true; }; },
  };
  const model = makeModel();
  model.position.set(1, 0, 2);
  const card = {
    _data: { tree: [{ n: 1, height: 4, x: -1, z: 5 }] },
    _scen: new T.Scene(), _plantOn: true, _plantFil: { plants: [shrub] },
    _plantMesh: new Map([[shrub.id, model]]), _hass: { states: { [lamp]: light(255) } },
    _alwaysMode: () => [model.position.x, model.position.z],
    _source: async () => source, isAdmin: () => true, profileAllows: () => true,
    _control: { timeTravel: () => false }, _drawNow() {}, _withoutMotion: () => true,
    _others: async (name, mutate, normalize) => {
      assert.equal(name, STRING_KEY);
      const current = normalize(saved);
      mutate(current);
      saved = current;
      notify(current);
      return current;
    },
  };
  return { card, model, strings: new PlantStrings(card, color), saved: () => saved,
    remote: value => notify(value), stopped: () => stopped };
}

test("house storage is isolated and only lamps and switches survive", async () => {
  globalThis.self = globalThis;
  const { houseKey } = await import("../custom_components/windowlit/www/windowlit/datasource.js");
  assert.equal(houseKey(STRING_KEY, "second"), STRING_KEY + "__second");
  assert.deepEqual(bindings({ [key]: lamp, "tree:1": "switch.plug", "tree:2": "sensor.other", typo: lamp, "plant:x": ["light.bad"] }), { [key]: lamp, "tree:1": "switch.plug" });
});

test("a deterministic winding follows the crown, ignoring the transparent pick volume", () => {
  const model = makeModel(), first = strand(model);
  assert.ok(first.bulbs.length >= 24 && first.bulbs.length <= 221);
  assert.ok(first.wire.every(p => p.toArray().every(Number.isFinite)));
  const turn = first.wire.slice(1).reduce((sum, p, i) => {
    const q = first.wire[i];
    return sum + Math.atan2(q.x * p.z - q.z * p.x, q.x * p.x + q.z * p.z);
  }, 0);
  assert.ok(turn > Math.PI * 5.9);
  assert.ok(first.wire.at(-1).y > first.wire[0].y);
  model.children.at(-1).scale.setScalar(100);
  assert.deepEqual(strand(model).bulbs, first.bulbs);
  model.scale.setScalar(2);
  assert.ok(Math.abs(strand(model).radius - first.radius * 2) < 1e-6);
});

test("tree model overrides a matching registry marker and bed plants stay distinct", () => {
  const { card } = fixture();
  card._data.tree.push({ n: 2, plantItem: shrub.id, x: 8, z: 9, height: 5 });
  card._data.beds = ["a", "b"].map(id => ({ id, plants: [{ v: shrub, x: 0, y: 1, z: 3 }] }));
  const found = targets(card);
  assert.equal(found.size, 4);
  assert.equal(found.get(key).tree.n, 2);
  assert.equal(found.get(key).x, 1);
  assert.equal(found.get("tree:1").z, 5);
});

test("the product spruce narrows towards the top and keeps its local shape after movement", () => {
  const tree = { height: 5, r: 1.4, species: "spruce" };
  const group = new T.Group();
  const geometry = treeGeo(T, tree.species, tree.height, tree.r, 13);
  for (const g of [geometry.trunk, geometry.lov]) group.add(new T.Mesh(g));
  const { wire } = strand(group, tree);
  const radius = points => points.reduce((sum, p) => sum + Math.hypot(p.x, p.z), 0) / points.length;
  assert.ok(radius(wire.slice(0, 50)) > radius(wire.slice(-50)) * 1.5);
  group.position.set(-5, 0.3, 10);
  group.rotation.y = Math.PI / 3;
  const moved = strand(group, tree);
  assert.ok(moved.wire.every((p, i) => p.distanceTo(wire[i]) < 1e-5));
});

test("an explicitly unplaced plant does not leave a floating string at its original guess", () => {
  const { card } = fixture();
  card._plantPos = { [shrub.id]: null };
  assert.equal(targets(card).has(key), false);
});

test("many strings use three render objects (cable, bulbs, lit branches) with one instanced pass, including the snow pools", () => {
  const scene = new T.Scene(), shape = strand(makeModel());
  const batch = new StringBatch(scene, Array.from({ length: 18 }, (_, x) => ({
    target: { x, y: 0, z: 0 }, entity: x ? lamp : "light.off", shape,
  })));
  assert.equal(batch.group.children.length, 3);
  assert.ok(batch.group.children[0].isLineSegments);
  assert.equal(batch.lights.material.forceSinglePass, true);
  assert.equal(batch.lights.geometry.instanceCount, 18 * (shape.bulbs.length + 1));
  assert.equal(batch.lights.geometry.attributes.size.array.filter(s => s < 0).length, 18);
  batch.update({ [lamp]: light(255) }, color);
  const i = batch.ranges[1].first;
  assert.equal(batch.tint.getX(0), 0);
  assert.ok(batch.tint.getX(i) > batch.tint.getY(i) && batch.tint.getY(i) > batch.tint.getZ(i));
  batch.update({ [lamp]: light(64, [0, 0, 255]) }, color);
  assert.equal(batch.tint.getX(i), 0);
  assert.ok(Math.abs(batch.tint.getZ(i) - 64 / 255) < 1e-6);
  for (const state of [light(0), { state: "off" }, { state: "unavailable" }, undefined]) {
    batch.update({ [lamp]: state }, color);
    assert.equal(batch.lights.visible, false);
  }
  batch.dispose();
  assert.equal(scene.children.length, 0);
});

test("placement persists, moves and rotates in place and leaves other strings alone", async () => {
  const { card, strings, model, saved, remote, stopped } = fixture({ "tree:1": lamp });
  await strings.start();
  await strings.save(key, lamp);
  assert.deepEqual(saved(), { [key]: lamp, "tree:1": lamp });
  const batch = strings.batch, range = batch.ranges.find(x => x.entity === lamp && x.target.key === key);
  const i = range.first, x = batch.anchor.getX(i), z = batch.anchor.getZ(i);
  model.position.set(4, 0, 6);
  model.rotation.y = Math.PI / 2;
  strings.move();
  assert.equal(strings.batch, batch);
  assert.ok(Math.abs(batch.anchor.getX(i) - (4 + z - 2)) < 1e-5);
  assert.ok(Math.abs(batch.anchor.getZ(i) - (6 - x + 1)) < 1e-5);
  assert.equal(batch.anchor.getX(range.end - 1), 4);
  assert.equal(batch.anchor.getZ(range.end - 1), 6);
  await strings.save(key, null);
  assert.deepEqual(saved(), { "tree:1": lamp });
  remote({});
  assert.equal(card._scen.children.length, 0);
  strings.dispose();
  assert.ok(stopped());
  remote({ [key]: lamp });
  assert.equal(card._scen.children.length, 0);
});

test("reduced motion and power off stop redraws, snow follows the scene", async () => {
  const { strings, card } = fixture({ [key]: lamp });
  await strings.start();
  card._snow_on = true;
  strings.frame(800);
  assert.equal(strings.batch.uniforms.snow.value, 1);
  assert.equal(strings.batch.uniforms.seconds.value, 0);
  assert.ok(!strings.timer);
  card._withoutMotion = () => false;
  card._snow_on = false;
  strings.frame(1200);
  assert.equal(strings.batch.uniforms.snow.value, 0);
  assert.equal(strings.batch.uniforms.seconds.value, 1.2);
  assert.ok(strings.timer);
  strings.update({ states: {} });
  strings.frame(1400);
  assert.ok(!strings.timer);
  assert.equal(strings.batch.lights.visible, false);
  strings.dispose();
});

test("invalid entities, view-only displays and non-admins cannot edit", async () => {
  const { strings, card, saved } = fixture();
  await strings.start();
  await assert.rejects(strings.save("plant:missing", lamp));
  await assert.rejects(strings.save(key, "switch.other"));
  card._fn = { only: () => true };
  await assert.rejects(strings.save(key, lamp));
  card._fn = null;
  card.isAdmin = () => false;
  await assert.rejects(strings.save(key, lamp));
  assert.deepEqual(saved(), {});
  strings.dispose();
});

test("the static plant list follows moves and recovers after deletion and replanting", async () => {
  const { card, strings } = fixture({ [key]: lamp });
  card._plantOn = false;
  card._alwaysReg = { plants: [shrub] };
  card._seasonDate = () => new Date(2026, 11, 20);
  card._turnOf = () => 90;
  let pos = [0, 3];
  card._alwaysMode = () => pos;
  await strings.start();
  assert.equal(strings.batch.ranges[0].target.angle, Math.PI / 2);
  pos = [-3, 5];
  strings.move();
  assert.equal(strings.batch.anchor.getX(strings.batch.anchor.count - 1), -3);
  card._alwaysReg.plants = [];
  strings.rebuild();
  assert.equal(strings.batch, null);
  assert.equal(strings.links[key], lamp);
  card._alwaysReg.plants = [shrub];
  strings.rebuild();
  assert.equal(strings.batch.ranges.length, 1);
  strings.dispose();
});

test("in-place light changes reach the shader without rebuilding or uploading unchanged colors", async () => {
  const { card, strings } = fixture({ [key]: lamp });
  await strings.start();
  const batch = strings.batch, version = batch.tint.version;
  strings.update(card._hass);
  assert.equal(batch.tint.version, version);
  card._hass.states[lamp].attributes.rgb_color = [0, 255, 0];
  strings.update(card._hass);
  assert.equal(batch.tint.version, version + 1);
  assert.equal(batch.tint.getY(0), 1);
  card._hass.states[lamp].state = "off";
  strings.update(card._hass);
  assert.equal(batch.lights.visible, false);
  assert.equal(batch, strings.batch);
  strings.dispose();
});

test("a late source read cannot add objects or subscribe after disposal", async () => {
  const { card, strings } = fixture();
  let release;
  const pending = new Promise(resolve => { release = resolve; });
  let subscriptions = 0;
  card._source = async () => ({ readOut: () => pending, follow: () => subscriptions++ });
  const started = strings.start();
  await Promise.resolve();
  strings.dispose();
  release({ [key]: lamp });
  await started;
  assert.equal(subscriptions, 0);
  assert.equal(card._scen.children.length, 0);
});

test("plant and settings controls use the same guarded light actions", async t => {
  // Only the small element interface used by the panel, no layout or browser.
  class Element {
    children = [];
    style = {};
    isConnected = true;
    attributes = new Map();
    constructor(tag) { this.tag = tag; }
    append(node) { node.parentElement = this; this.children.push(node); }
    add(option) { this.append(option); if (this.children.length === 1) this.value = option.value; }
    replaceChildren() { this.children = []; this.value = ""; }
    setAttribute(k, v) { this.attributes.set(k, v); }
    hasAttribute(k) { return this.attributes.has(k); }
    removeAttribute(k) { this.attributes.delete(k); }
    querySelector(tag) { return this.children.find(n => n.tag === tag); }
    focus() { this.focused = true; }
    get length() { return this.children.length; }
  }
  globalThis.document = { createElement: tag => new Element(tag) };
  globalThis.Option = class { constructor(text, value) { this.text = text; this.value = value; } };
  t.after(() => { delete globalThis.document; delete globalThis.Option; });
  const { card, strings, saved } = fixture();
  const actions = [];
  card._control.blocked = () => false;
  card._control.sourceInterlock = () => "";
  card._control.assign = async (ids, on) => actions.push([ids, on]);
  card._moreInfo = id => actions.push(id);
  await strings.start();
  strings.panel(new Element("div"), key);
  strings.panel(new Element("div"));
  const [fixed, dashboard] = strings.panels;
  assert.equal(fixed.place.parentElement.hidden, true);
  assert.equal(dashboard.place.parentElement.hidden, false);
  fixed.light.value = lamp;
  fixed.light.onchange();
  await fixed.save.onclick();
  assert.equal(saved()[key], lamp);
  assert.equal(dashboard.entity, lamp);
  assert.equal(dashboard.toggle.attributes.get("aria-pressed"), "true");
  assert.equal(fixed.editor.querySelector("summary").focused, true);
  await dashboard.toggle.onclick();
  dashboard.info.onclick();
  assert.deepEqual(actions, [[[lamp], false], lamp]);
  card._control.blocked = () => true;
  await fixed.toggle.onclick();
  fixed.info.onclick();
  assert.equal(actions.length, 2);
  await fixed.remove.onclick();
  assert.deepEqual(saved(), {});
  assert.equal(actions.length, 2);
  strings.dispose();
});
