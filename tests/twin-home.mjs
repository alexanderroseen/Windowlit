/* A home with something in every part that a twin file carries, and a page that is not there, so that the real loading in twin.js can be run without a browser. For twin-whole-home.test.mjs. */
import fs from "node:fs";
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL("http://localhost/"); globalThis.localStorage ??= {}; globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} };
const W = new URL("../custom_components/windowlit/www/windowlit/", import.meta.url); export const at = (f) => import(new URL(f, W).href), copy = (v) => (v == null ? v : structuredClone(v));
export const S = await at("datasource.js"), T = await at("twin.js"), P = await at("fn/home-parts.js"), { planForm, planToStorage } = await at("fn/planbuild-format.js"), N = await at("fn/drawing-names.js"), HP = await at("fn/house-proposals.js"), F = await at("fn/string-shape.js"), { newItemId } = await at("fn/kit.js"); await at("plants/plantdata.js");
export const PLANTS = "sg_vaxter", EVENTS = "sg_hus_skarmar", ALL = [...S.HOUSE_KEYS, PLANTS, EVENTS];
const plan = (n) => planToStorage(planForm(JSON.parse(fs.readFileSync(new URL(`../demo_homes/${n}.json`, import.meta.url), "utf8"))));
const picture = (n) => `media-source://media_source/local/sgytor/${n}.jpg`, line = (z) => F.writeForm({ d: [[[0, 2, z], [3, 2, z]]], cc: 0.5, s: 0, f: "own" }, 1, z);

/** Two homes with something in every part. They share some lamps and rooms, and each has some of its own. */
export function full(which = 0) {
  const n = which + 1, sofa = (x) => ({ type: "sofa", nameLabel: "Sofa " + n, x, z: n, y: 0, aimDir: 0, m: [200, 90, 80], f: ["#ffffff", "#ffffff"] }), house = plan(which ? "studio-stairs" : "flat-2-rooms"), older = plan(which ? "flat-2-rooms" : "studio-stairs");
  return {
    sg_plant_strings: { "plant:V001": "light.string_" + n, ["tree:oak#" + n]: "switch.oak" }, sg_namn: { "trad:Oak": "The old oak " + n, "rum:g1": "Upstairs", ["rumdel:r" + n]: "The nook" },
    sg_enheter_koppling: { "sensor.sofa": "fm_shared1", ["sensor.own" + n]: "fm_ownsofa" + n }, sg_enheter_pos: { "sensor.hall": [n, 2], ["sensor.attic" + n]: [1, 2, { modeKey: "own", h: 1.5 }] }, sg_lampor_pos: { "light.kitchen": [n, 1], ["light.own" + n]: [3, 4] },
    sg_utelampor_pos: { "light.garden": [n, 9], ["light.line" + n]: line(n) }, sg_lampfolj: { "light.spot": { v: "plant:V001", d: [0.5, n] }, "light.wound": { w: "tree:oak#1" }, ["light.free" + n]: { loose: true } }, sg_zigbee_pos: { "0x1": [10 * n, 20], ["0x2" + n]: [5, 5, 1] },
    sg_vaxt_pos: { V001: [n, 1], V002: null, ["V01" + n]: [3, 3] }, sg_plant_months: { earlier: which ? -1 : 1 }, sg_buss: { route: [[0, n], [10, 1], [20, 2]], hold: 1 }, sg_vrid: { "plantItem:V001": 45 * n, "zb:0x1": 10, ["network:ap" + n]: 90 },
    sg_nat_pos: { router: [n, 1, 2], _manual: [{ id: "m1", nameLabel: "Switch " + n }, { id: "own" + n, nameLabel: "Box" }] }, sg_klipp_bort: { "3,3": { t: 1767000000000 + n }, ["own" + n]: { t: 1767000000000 } }, sg_dolda: { "lamp:light.old": { nameLabel: "Old " + n }, ["zb:0x9" + n]: { nameLabel: "Plug" } },
    sg_ytor: { v: 1, surfaces: { facade: { type: "photo", media: picture("wall" + n), scale: 1.5, t: "2026-12-01" }, ["golv:r" + n]: { type: "bib", bib: "ek", scale: n, t: "" } } }, sg_planritning: house,
    sg_foremal: { fm_shared1: sofa(1), ["fm_ownsofa" + n]: sofa(4) }, sg_katalog: { kat_shared: { type: "sofa", nameLabel: "Mine " + n, m: [200, 90, 80], f: ["#ffffff", "#ffffff"] }, ["kat_own" + n]: { type: "sofa", nameLabel: "Other", m: [200, 90, 80], f: ["#ffffff", "#ffffff"] } },
    sg_mobelblock: { ["blk_a" + n]: { nameLabel: "Corner " + n, aimDir: 0, parts: [{ dx: 0, dz: 0, over: 0, drikt: 0, entry: { type: "sofa", nameLabel: "Sofa", m: [200, 90, 80], f: ["#ffffff", "#ffffff"] } }] } }, sg_regler: { fm_shared1: { show: { entity: "binary_sensor.guest", state: n > 1 ? "on" : "off" } }, ["sofa_" + n]: { parts: ["leg"] } },
    sg_lampmodell: { "light.kitchen": { nr: "LED17" + n + "0", aimDir: 90 }, ["light.own" + n]: { fam: "strip", len: 2.5 } }, sg_lamp_ljus: { "light.kitchen": { lm: 800 * n }, ["light.own" + n]: { lm: 400, angle: 36, aimDir: 180 } }, sg_riktvarden: { kitchen: 300 * n, ["r" + n]: 150 },
    sg_las: { "lamp:light.kitchen": { nameLabel: "Kitchen", t: 1767000000000 + n }, "plantItem:V001": { nameLabel: "Plum", t: 1 }, ["network:ap" + n]: { t: 2 } }, sg_kameror: { cameras: { porch: { modeKey: [n, 2], goal: [3, 4], height: 2.5, fov: 90, range: 12, heading: [{ pan: 0, dir: 10 }], presets: [{ name: "Gate", pan: 10 }] }, ["own" + n]: { fov: 80 } }, hiddenOnes: ["old" + n] },
    sg_varme: { heat: { kitchen: "floor", ["r" + n]: "element" }, notIsOpened: ["w" + n], log: [{ t: 1767000000000 + n, text: "Turned down " + n, room: "kitchen" }], sensor: [{ nameLabel: "Hall", modeKey: [n, 2] }], source: n > 1 ? "boiler" : "district", goal: 20 + n },
    sg_skarmslackare: { vila_weather: n > 1, vila_nightFrom: String(20 + n), idle_amount: "2", bus_ent: "sensor.bus" + n, camera_ent: ["camera.porch"], camera_control: "automation.film", busColor: [n, 20, 30], busText: "BUS" + n }, sg_vila_vy: { views: [{ a: n, e: 0.5, z: 1, t: [0, 1, 0] }], toggle: n > 1, flag: [n, 3] }, sg_dorrtyp: { "binary_sensor.door": n > 1 ? "indoor" : "outdoor", ["binary_sensor.w" + n]: "windowPane" },
    sg_rorstyr: { mapData: { "light.kitchen": ["binary_sensor.move" + n], ["light.own" + n]: ["binary_sensor.a"] }, by: { "light.kitchen": ["Automation " + n] }, always: ["light.always" + n] }, sg_omraden: { room: { hall: { nameLabel: "Hall " + n }, ["r" + n]: { nameLabel: "A room with a name that is longer than sixty characters, as device rooms allow" } }, deviceList: { "0x1": "hall", ["0x5" + n]: "r" + n }, away: { ["device:x" + n]: true } },
    sg_system: { ver: 1, modules: { energy: { reply: "no", when: "2026-12-0" + n, of: "Someone", bindings: {} }, heat: { reply: "ja", when: "2026-12-01", of: "Someone", bindings: { thermostats: [{ e: "climate.hall" + n, d: null, dc: null }] }, sources: ["ground"] } } },
    sg_drawing_names: { ["d" + n]: { name: "Before " + n, at: 1767000000000 + n, code: "x", plan: N.kept(older) } }, sg_house_proposals: HP.make({}, "Kitchen " + n, { plan: planForm(older), things: { ["fm_ownsofa" + n]: sofa(5) }, lamps: { "light.kitchen": [n, 3] } }, { plan: planForm(house), things: {}, lamps: {} }, { now: 1767000000000 + n }).value, sg_home_binder: { schema: 1, records: [{ kind: "room", id: "kitchen", name: "Kitchen", paintCode: "NCS S 050" + n, filter: "exhaust" }, { kind: "item", id: "own" + n, warrantyUntil: "2027-01-01", lastService: "2026-05-31", serviceMonths: 6 }] },
    sg_home_walls: { w1: { sides: { plus: "Kitchen", minus: "" }, from: "minus", layers: [{ kind: "panel", mm: 22 }, { kind: "filled", mm: 145 * n }], paint: { plus: "NCS S 050" + n }, marks: [{ id: "m1", side: "plus", kind: "wire", how: "photo", from: "a", p: [[0.4, n], [1.2, n]] }], photos: [{ media: `media-source://media_source/local/build/wall${n}.jpg` }] }, ["own" + n]: { note: "Open in the spring" } },
    [EVENTS]: { events: [{ kind: "gate", id: "cover.garage", camera: "camera.porch" + n }, { kind: "parcel", id: "binary_sensor.parcel" + n, camera: null }] },
    [PLANTS]: { version: 1, plants: { V001: { category: "Fruit trees", type: "Plum", nameLabel: "Plum " + n, latin: "Prunus", heightCm: "200", changed: "2026-12-01 10:00" }, V002: { type: "Rose", nameLabel: "", removed: "2026-11-01 10:00" }, ["V01" + n]: { type: "Apple", nameLabel: "Åkerö", guess: [1, 2] } } },
  };
}

const told = console.error; console.error = (...a) => { if (!/restore preview/.test(a[0])) told(...a); };   // the picture of what moves needs a real page
const later = globalThis.setTimeout; globalThis.setTimeout = (f, ms, ...a) => { const t = later(f, ms, ...a); if (ms >= 5000) t.unref?.(); return t; };   // the address of a file is forgotten after a minute: the test does not wait for it
const settled = () => new Promise((ok) => setImmediate(ok));
/** An element of the page. on: what listens to it. */
const element = (x = {}) => ({ on: {}, dataset: {}, style: {}, hidden: false, isConnected: true, textContent: "", innerHTML: "", attributes: {}, setAttribute(k, v) { this.attributes[k] = v; }, getAttribute(k) { return this.attributes[k] ?? null; }, addEventListener(k, f) { this.on[k] = f; }, append() {}, appendChild() {}, classList: { toggle() {}, add() {}, remove() {} }, remove() {}, click() {}, focus() {}, contains: () => true, querySelector: () => element(), querySelectorAll: () => [], ...x });
/** A home that is kept in memory, with the page that shows it. Every write goes through the real data source, with versions, as in Home Assistant. */
export function home(data = {}, { house = "", states = {}, fails = () => false, items = () => false, files = {} } = {}) {
  data = copy(data); const turns = {}, H = { data, files: [], said: [], dialogs: [] };
  const hass = { user: { is_admin: true }, states, connection: {}, callWS: async (m) => {
    m = copy(m); if (m.type === "windowlit/data_info") return { url: "/windowlit_data/", files }; if (m.type === "frontend/get_system_data") return { value: null }; if (!/^windowlit\/(read|write)$/.test(m.type)) throw Object.assign(new Error("unknown_command " + m.type), { code: "unknown_command" });
    if (m.type === "windowlit/read") return { value: copy(data[m.key]) ?? null, exists: m.key in data, version: "v" + (turns[m.key] || 0) };
    if ("version" in m && m.version !== "v" + (turns[m.key] || 0)) throw Object.assign(new Error("conflict"), { code: "conflict" }); if (fails(m.key)) throw Object.assign(new Error("not_saved"), { code: "not_saved" });
    data[m.key] = JSON.parse(JSON.stringify(m.value)); turns[m.key] = (turns[m.key] || 0) + 1; return {};
  } };
  const source = S.haSource(() => hass, house, false), frame = element({ append(el) { H.box = el; } });
  const card = { _hass: hass, _data: { room: [], tree: [], roomGroups: [] }, _config: {}, _scen: { updateMatrixWorld() {} }, _meshPerName: {}, _objBox: () => new Map(), _isItems: items, _lampInit() {}, _entSubset: () => [], _itemsBox: () => null, _name: (id) => id, houseName: () => "Home", fileName: (f) => f, displayName: () => "Phone", dispatchEvent() {}, isAdmin: () => true, _message: (t) => H.said.push(t),
    _source: async () => source, _readOut: (k) => source.readOut(k), _twinHelp: () => ({ esc: (s) => String(s).replaceAll("<", "&lt;"), itemsStd: (n) => n, ENT_HEIGHT: {} }), _twinRebuild: async () => { H.rebuilt = (H.rebuilt || 0) + 1; }, _buildAbout: async () => { H.built = (H.built || 0) + 1; }, shadowRoot: { activeElement: null, append() {}, querySelector: (s) => (s === ".ram" ? frame : null) } };
  Object.assign(H, { hass, source, card,
    out: async () => JSON.parse(T.fileText(await T.build(card)).text),
    /** Presses Download and gives back { text, name, html }: the file and what is said about it. */
    async download() { page(H); const button = element(); await T.exportAll(card, button); return { ...H.files.at(-1), html: H.shown() }; },
    /** Chooses a file and answers yes to everything. Gives back all that was said. */
    async load(text, { size, answer = "read" } = {}) {
      page(H); H.dialogs = []; T.importAll(card, element()); H.input.files = [{ name: "twin.json", size: size ?? Buffer.byteLength(text), text: async () => text }]; H.input.on.change(); let n = 0;
      for (let i = 0; i < 20000; i++) { await settled(); if (!H.buttons || n === H.dialogs.length) continue; const has = (b) => H.buttons.includes(`data-tv="${b}"`); if (has("read")) { n = H.dialogs.length; H.box.on.click({ target: { closest: () => ({ dataset: { tv: answer } }) } }); if (answer !== "read") break; } else if (has("close")) break; }
      return H.dialogs.join("\n"); },
    shown: () => H.dialogs.at(-1) });
  return H;
}
/** The page the home is shown on just now: one element for the box, and the files that are given to the browser. */
function page(H) {
  URL.createObjectURL = (b) => { H.blob = b; return "blob:x"; }; URL.revokeObjectURL = () => {};
  const inside = element(), foot = element(); Object.defineProperty(inside, "innerHTML", { set(v) { H.dialogs.push(v); H.buttons = ""; }, get: () => H.dialogs.at(-1) }); Object.defineProperty(foot, "innerHTML", { set(v) { H.buttons = v; }, get: () => H.buttons });
  globalThis.document = { body: element(), createElement(t) {
    if (t === "input") return (H.input = element()); if (t !== "a") return element({ querySelector: (s) => (s === ".tvinne" ? inside : s === ".tvknappar" ? foot : element()) });
    const a = element({ click() { const n = a.download, b = H.blob; const f = { name: n, blob: b }; H.files.push(f); f.wait = b.text().then((x) => { f.text = x; }); } }); return a;
  } };
}
