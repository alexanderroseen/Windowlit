// Several houses in one home: what is saved in one house never ends up in another. A home with one house reads and saves under the same names as always.
import test from "node:test";
import assert from "node:assert/strict";
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL("http://localhost/"); globalThis.localStorage ??= {};
let PlantMap; globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define(n, t) { if (n === "windowlit-plant-map") PlantMap = t; } };
globalThis.CustomEvent ??= class extends Event { constructor(t, o) { super(t, o); this.detail = o && o.detail; } };
const W = new URL("../custom_components/windowlit/www/windowlit/", import.meta.url), at = (f) => import(new URL(f, W).href), copy = (v) => (v == null ? null : structuredClone(v));
const { adaptSource } = await at("fn/field-names.js"), H = await at("fn/multi-house.js"), R = await at("fn/restore.js"); await at("plants/windowlit-plant-map.js");
const LAMPS = "sg_lampor_pos", POINTS = "sg_aterstallning", LIST = "sg_hus_lista", TWO = [{ id: "cottage", nameLabel: "The cottage" }];
const refuse = (code) => { throw Object.assign(new Error(code), { code }); };
// The file of the main house: one plant and one place that the mower goes around.
const FILE = { mow_fixed: [[3, 3]], plants: [{ id: "V001", category: "Fruit trees", type: "Plum", nameLabel: "From the file", guess: [1, 1] }] };
globalThis.fetch = async () => ({ ok: true, json: async () => copy(FILE) });

/** Home Assistant. missing: without the integration. file: the home has a plants.json of its own. fails(key): a key that cannot be saved. */
function ha(data = {}, o = {}) {
  const H = { data, asked: [], turns: {}, ...o };
  H.callWS = async (m) => {
    m = structuredClone(m); if (m.key) H.asked.push([/read|get/.test(m.type) ? "read" : "write", m.key]);
    if (m.type === "windowlit/data_info") return { url: "/windowlit_data/", files: H.file ? { "plants.json": 1 } : {} };
    const old = /^frontend\/(get|set)_system_data$/.exec(m.type); if (!old && (H.missing || !/^windowlit\/(read|write)$/.test(m.type))) refuse("unknown_command");
    if (old ? old[1] === "get" : m.type === "windowlit/read") return { value: copy(!old || H.missing ? H.data[m.key] : null), ...(old ? {} : { exists: m.key in H.data, version: "v" + (H.turns[m.key] || 0) }) };
    if ("version" in m && m.version !== "v" + (H.turns[m.key] || 0)) refuse("conflict"); if (H.fails?.(m.key)) refuse("not_saved");
    H.data[m.key] = copy(m.value); H.turns[m.key] = (H.turns[m.key] || 0) + 1; return {};
  };
  return H;
}
let copies = 0;
/** One page that shows a house, with modules of its own as in a browser. */
async function page(H, house = "") {
  if (house) localStorage.sg_hus_id = house; else delete localStorage.sg_hus_id;
  const n = ++copies, S = await at("datasource.js?copy=" + n), D = await at("plants/plantdata.js?copy=" + n), hass = { user: { is_admin: true }, states: {}, connection: {}, callWS: H.callWS }, source = adaptSource(S.haSource(() => hass));
  await D.takenIds(hass, null); if (H.asked) H.asked.length = 0;   // the page is open: it has seen which house it shows
  const k = { _hass: hass, isAdmin: () => true, displayName: () => "Phone", _source: async () => source, _readOut: (key) => source.readOut(key), _writeTo: (key, v) => source.writeTo(key, v), _others: (key, f, form) => S.readAndWrite(source, key, f, form, { display: "Phone" }), _twinRebuild: async () => {}, _twinHelp: () => ({ esc: (s) => String(s).replaceAll("<", "&lt;") }) };
  return { S, D, hass, source, k, move: (id, x) => k._others(LAMPS, (v) => { v[id] = [x, x]; }), remove: (id) => k._others(LAMPS, (v) => { delete v[id]; }), points: () => S.readPoints(source) };
}
const lamps = () => ({ [LIST]: copy(TWO), [LAMPS]: { "light.kitchen": [1, 1] }, [LAMPS + "__cottage"]: { "light.stove": [5, 5], "light.bed": [2, 2] } });

test("a point and the trash of the cottage are only shown there, and are put back there whichever house is shown", async () => {
  for (const missing of [false, true]) {
    const h = ha(lamps(), { missing }), main = await page(h), cottage = await page(h, "cottage"), before = copy(h.data);
    await cottage.move("light.stove", 6); await cottage.remove("light.bed"); await main.move("light.kitchen", 9);
    const c = await cottage.points(), m = await main.points();
    assert.deepEqual([c.points.length, c.basket.map((x) => x.entry)], [2, ["light.bed"]]); assert.deepEqual([m.points.map((p) => p.before), m.basket], [[before[LAMPS]], []]);
    await main.S.restoreBasket(main.source, c.basket[0].id); assert.deepEqual(h.data[LAMPS], { "light.kitchen": [9, 9] }); assert.deepEqual(h.data[LAMPS + "__cottage"], { "light.stove": [6, 6], "light.bed": [2, 2] });
    await main.S.restorePoint(main.source, c.points[1]); assert.deepEqual(h.data[LAMPS + "__cottage"], before[LAMPS + "__cottage"]); assert.deepEqual(h.data[LAMPS], { "light.kitchen": [9, 9] });
    assert.equal((await main.points()).points.length, 1, "the restore is a point of the cottage too"); assert.equal((await cottage.points()).points[0].reason, "restore"); assert.equal((await cottage.points()).basket.length, 0);
    await main.S.restorePoint(main.source, m.points[0]); assert.deepEqual(h.data[LAMPS], before[LAMPS]);
  }
});
test("another tab that changes house does not move the page that is open", async () => {
  const h = ha(lamps()), main = await page(h); localStorage.sg_hus_id = "cottage";
  await main.move("light.kitchen", 3); await main.D.sparaPos(main.hass, "V001", [4, 4]);
  assert.deepEqual([h.data[LAMPS], h.data.sg_vaxt_pos], [{ "light.kitchen": [3, 3] }, { V001: [4, 4] }]); assert.deepEqual(h.data[LAMPS + "__cottage"], lamps()[LAMPS + "__cottage"]); assert.equal(h.data.sg_vaxt_pos__cottage, undefined);
});
const old = () => ({ points: [{ id: "p1", t: Date.now(), display: "Tablet", keyName: LAMPS, before: { "light.old": [0, 0] }, desc: { edited: 1 } }], basket: [{ id: "b1", t: Date.now(), display: "Tablet", keyName: LAMPS, entry: "light.gone", varde: [7, 7] }] });
test("a point without a house belongs to the only house there is", async () => {
  for (const list of [undefined, null, []]) {
    const h = ha({ [LAMPS]: { "light.kitchen": [1, 1] }, [POINTS]: old(), ...(list === undefined ? {} : { [LIST]: list }) }), main = await page(h), v = await main.points();
    assert.ok(![...v.points, ...v.basket].some((x) => x.unknownHouse)); await main.S.restoreBasket(main.source, "b1"); assert.deepEqual(h.data[LAMPS]["light.gone"], [7, 7]);
    await main.S.restorePoint(main.source, v.points[0]); assert.deepEqual(h.data[LAMPS], { "light.old": [0, 0] });
  }
});
test("with several houses a point without a house is never restored until somebody has said yes", async () => {
  for (const house of ["", "cottage"]) {
    const h = ha({ ...lamps(), [POINTS]: old() }), p = await page(h, house), v = await p.points(), start = copy(h.data); assert.ok([...v.points, ...v.basket].every((x) => x.unknownHouse));
    await assert.rejects(p.S.restorePoint(p.source, v.points[0]), /not known which house/); await assert.rejects(p.S.restoreBasket(p.source, "b1"), /not known which house/); assert.deepEqual(h.data, start);
    const unread = { ...h, callWS: async (m) => (m.key === LIST ? refuse("timeout") : h.callWS(m)) }; p.hass.callWS = unread.callWS; await assert.rejects(p.S.restorePoint(p.source, v.points[0]), /not known/); p.hass.callWS = h.callWS;
    const ask = async (answers) => { const pages = []; await R.show(Object.assign(new EventTarget(), p.k), null, { PART_NAME: { [LAMPS]: "Lights" }, openUpDialog: () => ({ content: (html, b) => { if (!b.length) return; pages.push(html); return Promise.resolve(answers.shift()); } }) }); return pages; };
    for (const what of ["p:p1", "k:b1"]) { const said = await ask([what, "cancel", "close"]); assert.match(said[0], /unknown house/); assert.match(said[1], house ? /not known which house.*: The cottage\./ : /not known which house.*: The main house\./); assert.deepEqual(h.data, start, "no is no"); }
    await ask(["k:b1", "read", "p:p1", "read", "close"]); const here = LAMPS + (house && "__" + house), other = house ? LAMPS : LAMPS + "__cottage";
    assert.deepEqual(h.data[here], { "light.old": [0, 0] }); assert.deepEqual(h.data[other], start[other]);
  }
});
test("older points stay with the main house when a second one is made, and are never taken for its own when a house has been removed", async () => {
  const h = ha({ [LAMPS]: {}, [POINTS]: old() }), p = await page(h), id = await H.create(p.k, "Cottage"), v = await p.points(); assert.equal(v.points[0].unknownHouse, undefined); assert.deepEqual([v.points[0].house, v.basket[0].house], ["#", "#"]);
  assert.deepEqual((await (await page(h, id)).points()).points, []);
  const g = ha({ ...lamps(), [POINTS]: old() }), q = await page(g); assert.equal(await H.takeAway(q.k, "cottage"), 0); assert.deepEqual(g.data[LIST], []);
  const w = await q.points(); assert.ok(w.points[0].unknownHouse && w.basket[0].unknownHouse); await assert.rejects(q.S.restorePoint(q.source, w.points[0]), /not known which house/); await assert.rejects(q.S.restoreBasket(q.source, "b1"), /not known which house/);
  await q.S.restoreBasket(q.source, "b1", { unknownHouse: true }); assert.deepEqual([g.data[LAMPS]["light.gone"], g.data[POINTS].basket], [[7, 7], []]);
});
test("much work in one house does not push out the points of the other", async () => {
  const h = ha(lamps()), main = await page(h), cottage = await page(h, "cottage"); await cottage.move("light.stove", 6);
  for (let i = 0; i < 24; i++) await main.move("light.kitchen", 10 + i); assert.equal((await main.points()).points.length, main.S.MAX_POINTS); assert.equal((await cottage.points()).points.length, 1);
});

const garden = () => ({ [LIST]: copy(TWO), sg_vaxter: { version: 1, plants: { V001: { type: "Apple", nameLabel: "At home" } } }, sg_vaxt_pos: { V001: [1, 1] }, sg_plant_months: { earlier: 1 } });
test("each house has its own plants, places and care months, and what was saved stays with the main house", async () => {
  const start = garden(), h = ha(garden(), { file: true }), main = await page(h), cottage = await page(h, "cottage"), { D, hass } = cottage;
  const r = await D.ladda(hass, "/x/plants.json"); assert.deepEqual([r.plants, r.pos, r.fil], [[], {}, { plants: [] }]); assert.equal(r.regFel, null);
  assert.deepEqual([(await main.D.ladda(main.hass, "/x")).plants.map((v) => v.nameLabel), (await main.D.ladda(main.hass, "/x")).pos], [["At home"], { V001: [1, 1] }]);
  assert.equal(await D.sparaVaxt(hass, { type: "Birch", nameLabel: "By the lake" }, FILE), "V001"); await D.sparaPos(hass, "V001", [8, 8]); await D.saveKey(hass, "sg_plant_months", { earlier: -1 });
  assert.deepEqual(Object.values(h.data.sg_vaxter__cottage.plants).map((v) => v.nameLabel), ["By the lake"], "nothing from the file of the main house"); assert.deepEqual(h.data.sg_vaxt_pos__cottage, { V001: [8, 8] });
  const before = await D.saveList(hass, { plants: [{ id: "V001", nameLabel: "List" }], positions: {}, replaces: ["V001"] }); await D.undoList(hass, before); await D.taBortVaxt(hass, "V001");
  for (const k in start) assert.deepEqual(h.data[k], start[k], k);
  const heard = []; hass.connection = { subscribeMessage: async (cb, m) => { heard.push(m.key); return () => {}; } }; for (const k of [D.KEY_VAXTER, D.KEY_POS, "sg_klipp_bort", "sg_plant_months"]) D.folj(hass, k, () => {});
  for (let i = 0; i < 200 && heard.length < 4; i++) await new Promise((ok) => setTimeout(ok, 5)); assert.deepEqual(heard.sort(), ["sg_klipp_bort__cottage", "sg_plant_months__cottage", "sg_vaxt_pos__cottage", "sg_vaxter__cottage"]);
});
test("a new plant does not get a place that a twin file left in the house, and the twin file and the plant map use the same name", async () => {
  const h = ha({ ...garden(), sg_vaxt_pos__cottage: { V001: [9, 9], V002: [8, 8] } }), c = await page(h, "cottage");
  assert.deepEqual(await c.source.readOut("sg_vaxt_pos"), (await c.D.ladda(c.hass, "/x")).pos); assert.equal(await c.D.sparaVaxt(c.hass, { type: "Oak" }), "V003");
});

test("a house that is removed takes everything of its own with it, and one with the same name begins empty", async () => {
  const h = ha({ [LIST]: [], [LAMPS]: { "light.kitchen": [1, 1] }, sg_vaxter: garden().sg_vaxter }), main = await page(h), id = await H.create(main.k, "Cottage"); assert.equal(id, "cottage");
  const c = await page(h, id), kept = copy({ a: h.data[LAMPS], b: h.data.sg_vaxter });
  await c.move("light.stove", 1); await c.k._others("sg_buss", (v) => { v.route = [[0, 0], [1, 1]]; }); await c.D.sparaVaxt(c.hass, { type: "Oak", nameLabel: "Lake" }); await c.D.sparaPos(c.hass, "V001", [2, 2]); await main.move("light.kitchen", 2); await c.remove("light.stove"); await c.move("light.stove", 4);
  h.data.sg_oversikt = { coolRooms: { cottage: { r1: 12 }, "-": { r2: 10 } } }; h.data.sg_utkast__forslag = { v: 1, list: [{ id: "a", house: "#cottage" }, { id: "b", house: "#" }], gone: [{ id: "c", house: "#cottage" }] };
  const text = await H.removeText(c.k, id, "Cottage"); for (const w of ["Cottage and everything", "Drawn house", "Lights", "Bus route", "Plants", "Plant positions", "main house is not touched"]) assert.ok(text.includes(w), w); assert.ok(!text.includes("Camera"), "only what there is");
  assert.equal(await H.takeAway(c.k, id), 0);
  for (const k of Object.keys(h.data)) if (k.endsWith("__cottage")) assert.equal(h.data[k], null, k);
  assert.deepEqual(h.data.sg_oversikt, { coolRooms: { "-": { r2: 10 } } }); assert.deepEqual(h.data.sg_utkast__forslag, { v: 1, list: [{ id: "b", house: "#" }], gone: [] }); assert.ok(h.data[POINTS].points.length && h.data[POINTS].points.every((p) => p.house === "#")); assert.deepEqual(h.data[POINTS].basket, []);
  assert.deepEqual(h.data[LAMPS], { "light.kitchen": [2, 2] }); assert.deepEqual(h.data.sg_vaxter, kept.b);
  assert.equal(await H.create(main.k, "Cottage"), "cottage"); const again = await page(h, "cottage"); assert.equal(await again.source.readOut(LAMPS), null); assert.deepEqual((await again.D.ladda(again.hass, "/x")).plants, []); assert.deepEqual((await again.points()).points, []);
});
test("what an earlier version or a failed removal left is never given to a new house", async () => {
  const h = ha({ [LIST]: [], [LAMPS + "__cottage"]: { "light.stove": [5, 5] }, [POINTS]: { points: [], basket: [{ id: "x", t: Date.now(), house: "#cottage2", keyName: LAMPS, entry: "light.a", varde: 1 }] } }), p = await page(h);
  assert.equal(await H.create(p.k, "Cottage"), "cottage3", "something was left under the first two"); const c = await page(h, "cottage3"); await c.move("light.stove", 1);
  h.fails = (k) => k === LAMPS + "__cottage3"; const warn = console.warn; console.warn = () => {}; try { assert.equal(await H.takeAway(p.k, "cottage3"), 1); } finally { console.warn = warn; h.fails = null; }
  assert.deepEqual(h.data[LIST], []); assert.equal(await H.create(p.k, "Cottage"), "cottage4");
});
test("the main house can never be removed, and a list that cannot be saved removes nothing", async () => {
  const h = ha(lamps()), p = await page(h), start = copy(h.data); for (const id of ["", undefined, "-", "../x"]) await assert.rejects(H.takeAway(p.k, id), /main house cannot be removed/);
  h.fails = (k) => k === LIST; await assert.rejects(H.takeAway(p.k, "cottage")); assert.deepEqual(h.data, start);
});

test("two screens change different fields of the same plant: both are kept, also in the one that was slower", async () => {
  const seen = { id: "V001", type: "Apple", nameLabel: "At home", place: "", planted: "2020" }, form = { type: "Apple", nameLabel: "At home", place: "", planted: "2020", heightCm: "" };
  const h = ha({ sg_vaxter: { version: 1, plants: { V001: { type: "Apple", nameLabel: "At home", planted: "2020" } } } }), a = await page(h), b = await page(h), P = () => h.data.sg_vaxter.plants;
  await Promise.all([a.D.sparaVaxt(a.hass, { ...form, id: "V001", heightCm: "250" }, null, seen), b.D.sparaVaxt(b.hass, { ...form, id: "V001", place: "By the gate" }, null, seen)]); assert.deepEqual([P().V001.heightCm, P().V001.place, P().V001.nameLabel], ["250", "By the gate", "At home"]);
  await a.D.sparaVaxt(a.hass, { ...form, id: "V001", planted: "" }, null, seen); assert.deepEqual([P().V001.planted, P().V001.place], ["", "By the gate"], "a field can be emptied");
  const writes = h.asked.filter((x) => x[0] === "write").length; assert.equal(await a.D.sparaVaxt(a.hass, { ...form, id: "V001" }, null, seen), "V001"); assert.equal(h.asked.filter((x) => x[0] === "write").length, writes, "nothing changed, nothing saved");
  delete P().V001; await a.D.sparaVaxt(a.hass, { ...form, id: "V001", place: "New" }, null, seen); assert.equal(P().V001.nameLabel, "At home", "gone in the meantime: the whole plant is saved");
});
test("the map sends what the form began from, and shows the field that the other screen changed", async () => {
  const E = {}, el = (id) => (E[id] ??= { value: "", hidden: true, setAttribute() {}, removeAttribute() {}, getAttribute: () => null, close() {}, focus() {} }), sent = [], v = { id: "V001", type: "Apple", nameLabel: "Old", category: "Fruit trees" };
  for (const [k, x] of Object.entries({ type: "Apple", nameLabel: "New", category: "Fruit trees" })) el("f-" + k).value = x;
  const view = Object.assign(Object.create(PlantMap.prototype), { shadowRoot: { getElementById: el, querySelector: () => null }, _hass: { user: { is_admin: true } }, _fil: null, _formV: v, _data: [{ ...v, place: "From the other screen" }], _rita() {}, _valj() {}, _D: { sparaVaxt: async (...a) => { sent.push(a); return "V001"; } } });
  await view._sparaForm(); assert.deepEqual(sent[0][3], v); assert.equal(sent[0][1].nameLabel, "New"); assert.deepEqual([view._data[0].nameLabel, view._data[0].place], ["New", "From the other screen"]);
});
test("Undo of a list tells which plants were left, by name", () => {
  let said = null; const view = Object.assign(Object.create(PlantMap.prototype), { _data: [{ id: "V001", type: "Plum", nameLabel: "Ive" }], _status: (t) => { said = t; } }), before = { V002: { saved: { type: "Oak" } } };
  view._tellLeft([], before); assert.equal(said, null); view._tellLeft(["V001", "V002"], before); assert.equal(said, "Undone, except for Plum Ive, Oak: changed since, so left as it is now.");
  view._tellLeft(["V001", ...Array(6).fill("V002")], before); assert.match(said, /Plum Ive, Oak, Oak, Oak, Oak and 2 more/);
});

test("a home with one house reads and saves under the same names as before, with and without the integration", async () => {
  for (const missing of [false, true]) {
    const h = ha({ [LAMPS]: { "light.a": [1, 1] }, ...garden(), [LIST]: null }, { missing }), p = await page(h), seen = () => { const l = [...new Set(h.asked.map((x) => x.join(" ")))].filter((x) => !/sg_version/.test(x)).sort(); h.asked.length = 0; return l; };
    await p.move("light.a", 2); const [pt] = (await p.points()).points; await p.S.restorePoint(p.source, pt); assert.deepEqual(seen(), ["read sg_aterstallning", "read sg_lampor_pos", "write sg_aterstallning", "write sg_lampor_pos"]);
    await p.D.ladda(p.hass, "/x"); await p.D.sparaVaxt(p.hass, { type: "Oak" }); await p.D.sparaPos(p.hass, "V002", [1, 2]); await p.D.saveKey(p.hass, "sg_plant_months", { earlier: 0 }); assert.deepEqual(seen(), ["read sg_vaxt_pos", "read sg_vaxter", "write sg_plant_months", "write sg_vaxt_pos", "write sg_vaxter"]);
    assert.ok(Object.keys(h.data).every((k) => !k.includes("__")));
  }
});
test("a home that saves in the browser keeps its houses apart too, and the demo and MQTT know only one", async () => {
  const S = await at("datasource.js?copy=" + ++copies), db = {}, store = { readOut: async (k) => copy(db[k]), writeTo: async (k, v) => { db[k] = copy(v); }, canWriteTo: () => true }, hass = () => ({});
  const main = S.withStorage(S.haSource(hass, ""), store), c = S.withStorage(S.haSource(hass, "cottage"), store), demo = S.withStorage({ type: "demo" }, store); db[LIST] = copy(TWO);
  await S.readAndWrite(main, LAMPS, (v) => { v.a = 1; }); await S.readAndWrite(c, LAMPS, (v) => { v.b = 2; }); await S.restorePoint(main, (await S.readPoints(c)).points[0]);
  assert.deepEqual([db[LAMPS], db[LAMPS + "__cottage"]], [{ a: 1 }, {}]); await demo.writeTo(LAMPS, { d: 1 }); assert.deepEqual(db[LAMPS], { d: 1 });
  localStorage.sg_hus_id = "cottage"; const D = await at("plants/plantdata.js?copy=" + ++copies), h = ha(garden()); for (const o of [{ demo: true }, { mqtt: true }]) assert.equal((await D.ladda({ callWS: h.callWS, ...o }, "/x")).plants[0].nameLabel, "At home");
});
