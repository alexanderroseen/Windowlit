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
    if (m.type === "media_source/local_source/remove") { if (H.keepsMedia) refuse("unknown_error"); (H.dropped ||= []).push(m.media_content_id.split("/").pop()); return {}; }
    if (m.type === "windowlit/data_info") return { url: "/windowlit_data/", files: H.file ? { "plants.json": 1 } : {} };
    const old = /^frontend\/(get|set)_system_data$/.exec(m.type); if (!old && (H.missing || !/^windowlit\/(read|write)$/.test(m.type))) refuse("unknown_command");
    if (old ? old[1] === "get" : m.type === "windowlit/read") return { value: copy(!old || H.missing ? H.data[m.key] : null), ...(old ? {} : { exists: m.key in H.data, version: "v" + (H.turns[m.key] || 0) }) };
    if ("version" in m && m.version !== "v" + (H.turns[m.key] || 0)) refuse("conflict"); if (H.fails?.(m.key)) refuse("not_saved");
    H.data[m.key] = copy(m.value); H.turns[m.key] = (H.turns[m.key] || 0) + 1; for (const [key, cb] of H.followers || []) if (key === m.key) cb({ value: copy(m.value), exists: true }); return {};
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

const { default: Plan, strayDrafts, moveDraft } = await at("fn/planning.js"), { outdoorMethods } = await at("fn/drawer-outdoor.js"), DRAFTS = "sg_utkast";
const PL = await at("fn/planbuild-format.js"), row = (trunk) => ({ move: trunk ? { [trunk]: { dx: 1, dz: 0, rotation: 0, away: false } } : {}, freshOnes: [] }), draft = (id, trunk, o = {}) => ({ id, nameLabel: "Draft " + id, ...row(trunk), ...o });
const box = (id) => ({ id, type: "sofa", nameLabel: "Box", x: 1, z: 1, y: 0, b: 1, d: 1, h: 1, rotation: 0 });
/** The page with what the card knows of the house it shows: names are the things in it. */
const showing = (p, names) => Object.assign(p.k, { _data: { object: names.map((n) => ({ n })) }, _fmStorage: {}, _retrieveHouse: async () => ({ object: [{ n: "mobel_sofa" }, { n: "mobel_table_top" }] }) });
const drafts = () => ({ [LIST]: copy(TWO), sg_planritning__cottage: PL.planToStorage(H.startPlan("The cottage")), sg_foremal__cottage: { fm_stove1: { type: "sofa", x: 1, z: 1 } }, sg_foremal: { fm_lamp1: { type: "sofa", x: 1, z: 1 } },
  [DRAFTS]: { v: 1, active: "a", draft: [draft("a", "mobel_table"), draft("b", "fm_stove1", { freshOnes: [box("n1")] }), draft("c", null, { freshOnes: [box("n2")] }), draft("d", "fm_gone1"), draft("e", "fm_lamp1"), draft("f", "fm_stove1", { move: { fm_stove1: { dx: 1, dz: 0, rotation: 0, away: false }, mobel_sofa: { dx: 0, dz: 2, rotation: 0, away: false } } })] } });
const inPlan = (p) => Object.assign(Object.create(Plan), { k: p.k, admin: true, U: { v: 1, active: null, draft: [] }, deleted: new Set(), base: new Map(), last: false, modeKey: "draft", draftDraw() {}, draw() {}, notify(t) { this.said = t; } });
test("each house has its own drafts, and those that were saved stay with the main house", async () => {
  for (const missing of [false, true]) {
    const h = ha(drafts(), { missing }), start = copy(h.data), main = await page(h), cottage = await page(h, "cottage"), m = inPlan(main), c = inPlan(cottage);
    await m.retrieve(); await c.retrieve(); assert.deepEqual([m.U.draft.map((u) => u.id), c.U.draft], [["a", "b", "c", "d", "e", "f"], []], "nothing is gone, and nothing is in the wrong house");
    c.U.draft.push(draft("x", null, { freshOnes: [box("n3")] })); await c.writeDraft(cottage.k); assert.deepEqual(h.data[DRAFTS], start[DRAFTS]); assert.deepEqual(h.data[DRAFTS + "__cottage"].draft.map((u) => u.id), ["x"]);
    m.U.draft[0].nameLabel = "New name"; await m.writeDraft(main.k); assert.equal(h.data[DRAFTS].draft[0].nameLabel, "New name"); assert.equal(h.data[DRAFTS].draft.length, 6); assert.equal(h.data[DRAFTS + "__cottage"].draft.length, 1);
  }
});
test("a saved draft whose things are only in another house is listed in both houses, and is only moved after a yes", async () => {
  for (const house of ["", "cottage"]) {
    const h = ha(drafts()), p = await page(h, house); showing(p, house ? ["fm_stove1", "vagg_a"] : ["mobel_sofa", "mobel_table_top", "fm_lamp1"]); const start = copy(h.data);
    assert.deepEqual((await strayDrafts(p.k)).map((s) => [s.draft.id, s.id, s.nameLabel]), [["b", "cottage", "The cottage"]], "not one with something in the main house, with nothing but new things, or with a thing that is gone everywhere");
    const m = inPlan(p); await m.openUpDraft(); assert.match(m.strayList(), /unknown house \(1\).*Draft b · unknown house.*Move to The cottage/s); assert.deepEqual(h.data, start, "to look changes nothing");
    if (!house) assert.equal(m.mainHere, true);
    const pages = dialogs(); p.k.shadowRoot = pages.root; let asked = m.moveStray(m.strays[0]); await pages.next(); pages.press(1); await asked; assert.deepEqual(h.data, start, "no is no");
    asked = m.moveStray(m.strays[0]); assert.match((await pages.next()).html, /Draft b to The cottage/); pages.press(0); await asked;
    assert.deepEqual(h.data[DRAFTS].draft.map((u) => u.id), ["a", "c", "d", "e", "f"]); assert.deepEqual(JSON.parse(JSON.stringify(h.data[DRAFTS + "__cottage"].draft)), [start[DRAFTS].draft[1]]); assert.deepEqual([m.strays, m.strayList()], [[], ""]); assert.match(m.said, /is now in The cottage/);
    assert.equal(m.U.draft.some((u) => u.id === "b"), !!house); await m.writeDraft(p.k); assert.equal(h.data[DRAFTS].draft.length, 5); assert.equal(h.data[DRAFTS + "__cottage"].draft.filter((u) => u.id === "b").length, 1, "a page that is open does not put it back");
  }
});
test("a draft removed on one screen does not come back from another that has it open, but one that was changed there is kept", async () => {
  const h = ha(drafts()), [p, q] = [await page(h), await page(h)], a = inPlan(p), b = inPlan(q), ids = () => h.data[DRAFTS].draft.map((u) => u.id); await a.retrieve(); await b.retrieve();
  b.U.active = "c"; b.U.draft.find((u) => u.id === "d").nameLabel = "Changed here";
  for (const id of ["c", "d"]) { a.deleted.add(id); a.U.draft = a.U.draft.filter((u) => u.id !== id); } await a.writeDraft(p.k); assert.deepEqual(ids(), ["a", "b", "e", "f"]);
  await b.writeDraft(q.k); assert.deepEqual(ids(), ["a", "b", "d", "e", "f"]); assert.equal(h.data[DRAFTS].draft[2].nameLabel, "Changed here"); assert.equal(b.U.active, "a", "the one that was shown is gone"); assert.equal(b.swapped, true);
  a.U.draft = []; h.data[DRAFTS].draft = []; h.turns[DRAFTS]++; await b.retrieve(); assert.equal(b.U.draft.length, 1, "always one to work in"); assert.match(b.U.draft[0].nameLabel, /^Draft 1/);
});
test("a picture on a surface is only deleted when no house and no restore point has it", async () => {
  const { default: Surfaces } = await at("fn/surfaces.js"), pic = (n) => `media-source://media_source/local/sgytor/${n}.jpg`, on = (n) => ({ surfaces: { "floor:r1": { type: "photo", media: pic(n), scale: 1 } } });
  const h = ha({ [LIST]: copy(TWO), sg_ytor: { surfaces: {} }, sg_ytor__cottage: on("shared"), [POINTS]: { points: [{ id: "p", values: { sg_planritning: { underlay: pic("point") } } }] } }), p = await page(h);
  const s = Object.assign(Object.create(Surfaces), { k: Object.assign(p.k, { _hassLive: p.hass }), data: { surfaces: {} }, texC: new Map() });
  for (const n of ["shared", "point", "alone"]) await s.clearMedia(pic(n)); assert.deepEqual(h.dropped, ["alone.jpg"]);
  const ask = p.hass.callWS; p.hass.callWS = async (m) => (m.key === "sg_ytor__cottage" ? refuse("unknown_error") : ask(m)); await s.clearMedia(pic("other")); assert.deepEqual(h.dropped, ["alone.jpg"], "not when a house cannot be read");
});
test("moving a draft never loses one: not when a save fails, and not when somebody changes it meanwhile", async () => {
  const h = ha(drafts()), p = await page(h); showing(p, ["mobel_sofa"]); const start = copy(h.data);
  h.fails = (k) => k === DRAFTS + "__cottage"; await assert.rejects(moveDraft(p.k, "b", "cottage")); assert.deepEqual(h.data[DRAFTS], start[DRAFTS]);
  h.fails = (k) => k === DRAFTS; await assert.rejects(moveDraft(p.k, "b", "cottage")); assert.deepEqual(h.data[DRAFTS], start[DRAFTS]); h.fails = null;
  assert.equal(await moveDraft(p.k, "b", "cottage"), true); assert.equal(h.data[DRAFTS + "__cottage"].draft.length, 1, "not twice after a try that failed");
  const g = ha({ ...drafts(), [DRAFTS + "__cottage"]: { v: 1, active: "b", draft: [draft("b", null, { nameLabel: "Another b" })] } }), q = await page(g), ask = q.hass.callWS; showing(q, ["mobel_sofa"]);
  q.hass.callWS = async (m) => { const r = await ask(m); if (m.type === "windowlit/write" && m.key === DRAFTS + "__cottage") g.data[DRAFTS].draft[1].nameLabel = "Changed"; return r; };
  assert.equal(await moveDraft(q.k, "b", "cottage"), false); assert.equal(g.data[DRAFTS].draft[1].nameLabel, "Changed"); assert.deepEqual(g.data[DRAFTS + "__cottage"].draft.map((u) => [u.id, u.nameLabel]), [["b", "Another b"], ["b_2", "Draft b"]]);
  const unread = ha(drafts()), r = await page(unread, "cottage"); showing(r, ["fm_stove1"]); r.k._retrieveHouse = async () => { throw new Error("No connection"); }; const quiet = console.warn; console.warn = () => {}; const v = inPlan(r); await v.openUpDraft(); console.warn = quiet; assert.deepEqual(v.strays, [], "the main house cannot be read: nothing is said about whose it is");
});
test("a house called Förslag never shares its drafts with the proposals", async () => {
  const S = await at("datasource.js"), h = ha({ [LIST]: [] }), p = await page(h); assert.equal(await H.create(p.k, "Förslag"), "forslag2"); assert.equal(S.houseKey(DRAFTS, "forslag"), "sg_utkast__forslag__house");
  const g = ha({ [LIST]: [{ id: "forslag", nameLabel: "Förslag" }], sg_utkast__forslag: { v: 1, list: [{ id: "b", house: "#" }], gone: [] }, sg_utkast__forslag__house: { v: 1, active: null, draft: [draft("x")] } }), q = await page(g);
  assert.equal(await H.takeAway(q.k, "forslag"), 0); assert.equal(g.data.sg_utkast__forslag.list.length, 1); assert.equal(g.data.sg_utkast__forslag__house, null);
});

const drawerOf = async (p) => { const d = Object.assign(Object.create(outdoorMethods), { plan: { plot: { p: [[0, 0], [9, 0], [9, 9]] } }, k: p.k, drawSide() {}, draw() {}, fold: () => "", regions: () => [], tools: "tgrans", notify() {} }); await d.outdoorNeighbourRead(); const el = { innerHTML: "", querySelector: () => null }; for (const f of ["greeneryPanel", "bedPanel", "greeneryList", "bedList", "outdoorAreaPanel", "outdoorRoadPanel"]) d[f] = () => ""; d.outdoorPanel(el); clearTimeout(0); return { d, html: el.innerHTML }; };
test("the neighbours are only around the house they were fetched for, and the other house says why there are none", async () => {
  for (const mark of [{}, { house: "#" }]) {
    const h = ha({ [LIST]: copy(TWO), sg_grannskap: { v: 1, ...mark, fetched: "2026-12-20", buildings: [], roads: [{ type: "residential", p: [[59, 18], [59.001, 18]] }], woods: [] } }), m = await drawerOf(await page(h)), c = await drawerOf(await page(h, "cottage"));
    assert.ok(m.d._neighbourData); assert.match(m.html, /outdoor:neighbour"/); assert.match(m.html, /2026-12-20/); assert.doesNotMatch(m.html, /only shown around/);
    assert.equal(c.d._neighbourData, null); assert.doesNotMatch(c.html, /outdoor:neighbour"|outdoor:grannbort|2026-12-20/); assert.match(c.html, /only shown around the main house.*no place of its own/); await c.d.outdoorNeighbour(); assert.ok(!h.asked.some((x) => x[0] === "write"));
  }
  const card = (await import("node:fs")).readFileSync(new URL("windowlit-card.js", W), "utf8").match(/const g = await this\._readOut\("sg_grannskap"\); if \((.*?)\) neighbourhood = g;/)[1], { houseId } = await import(new URL("fn/planbuild.js", W)), rule = new Function("g", "house", "houseId", `return (async function () { return ${card}; }).call({ _source: async () => ({ house }) })`), draws = (g, house) => rule(g, house, houseId);
  assert.deepEqual([await draws({ v: 1 }, ""), await draws({ v: 1 }, undefined), await draws({ v: 1, house: "#" }, ""), await draws({ v: 1 }, "cottage"), await draws({ v: 1, house: "#" }, "cottage"), await draws({ v: 1 }, { roomGroups: [] })], [true, true, true, false, false, true], "the card itself has the same rule, also for the demo and MQTT");
});

const PIC = (n) => `media-source://media_source/local/sgytor/${n}.jpg`, photo = (n) => ({ type: "photo", media: PIC(n), scale: 1, t: "" });
const pictures = () => ({ [LIST]: [...TWO, { id: "barn", nameLabel: "The barn" }], sg_ytor: { v: 1, surfaces: { "golv:r1": photo("yta_main") } }, sg_ytor__barn: { v: 1, surfaces: { fasad: photo("yta_barn") } },
  sg_ytor__cottage: { v: 1, surfaces: { "golv:r1": photo("yta_own"), "vagg:r1": photo("yta_main"), fasad: photo("yta_barn"), tak: photo("yta_point") } }, sg_planritning__cottage: { underlay: [{ media: PIC("underlag_own") }] },
  [POINTS]: { points: [{ id: "p", t: Date.now(), house: "#", keyName: "sg_ytor", before: { v: 1, surfaces: { tak: photo("yta_point") } } }, { id: "q", t: Date.now(), house: "#cottage", keyName: "sg_ytor", before: { v: 1, surfaces: { tak: photo("yta_older") } } }], basket: [] } });
test("the pictures of a removed house go with it, but never one that another house or a restore point uses", async () => {
  const h = ha(pictures()), p = await page(h, "cottage"), out = {}; assert.match(await H.removeText(p.k, "cottage", "The cottage"), /Custom surfaces and their pictures/);
  assert.equal(await H.takeAway(p.k, "cottage", out), 0); assert.deepEqual(h.dropped.sort(), ["underlag_own.jpg", "yta_older.jpg", "yta_own.jpg"]); assert.equal(out.pictures, 0); assert.equal(H.leftText(0, out.pictures), "");
});
test("a picture is left, and that is said, when it is not certain that nothing uses it", async () => {
  const quiet = console.warn; console.warn = () => {};
  try {
    const h = ha(pictures()), p = await page(h), read = h.callWS, out = {}; p.hass.callWS = async (m) => (m.type === "windowlit/read" && m.key === "sg_ytor__barn" ? refuse("timeout") : read(m));
    await H.takeAway(p.k, "cottage", out); assert.deepEqual([h.dropped, out.pictures], [undefined, 6 - 0]); assert.match(H.leftText(0, out.pictures), /media folder \(sgytor\): 6\./);
    const g = ha(pictures()), q = await page(g); g.fails = (k) => k === "sg_ytor__cottage"; assert.equal(await H.takeAway(q.k, "cottage", out), 1); assert.equal(g.dropped, undefined); assert.ok(out.pictures);
    const f = ha(pictures(), { keepsMedia: true }), r = await page(f); await H.takeAway(r.k, "cottage", out); assert.equal(out.pictures, 3, "Home Assistant did not delete them");
    const l = ha(pictures()), s = await page(l); s.source.storage = {}; await H.takeAway(s.k, "cottage", out); assert.deepEqual([l.dropped, out.pictures], [undefined, 6], "saved in the browser: other browsers cannot be seen");
  } finally { console.warn = quiet; }
});

/** Just enough of a page for a question: the card on it, the open dialogs and their buttons. */
function dialogs() {
  const root = { nodeType: 11, list: [], appendChild(d) { this.list.push(d); }, querySelectorAll: () => [] }, tick = () => new Promise((ok) => setTimeout(ok, 2));
  class Dialog extends EventTarget {
    open = false; setAttribute() {} getRootNode() { return root; } remove() { root.list = root.list.filter((d) => d !== this); } showModal() { this.open = true; } close() { this.open = false; }
    set innerHTML(x) { this.html = x; this.buttons = [...x.matchAll(/data-i="(\d+)"/g)].map((m) => ({ dataset: { i: m[1] }, closest() { return this; }, focus() {} })); } querySelector(q) { return this.buttons[Number(q.match(/data-i="(\d+)"/)?.[1])]; }
  }
  const card = { shadowRoot: root, _sourceRaw() {} }; globalThis.document = { hidden: false, body: root, addEventListener() {}, removeEventListener() {}, createElement: () => new Dialog(), querySelectorAll: () => [{ shadowRoot: null }, { shadowRoot: { querySelectorAll: () => [card] } }] };
  return { root, card, tick, next: async () => { for (let i = 0; i < 500 && !root.list.length; i++) await tick(); assert.equal(root.list.length, 1, "one question"); return root.list[0]; }, press(i) { const e = new Event("click"), d = root.list[0]; Object.defineProperty(e, "target", { value: d.buttons[i] }); d.dispatchEvent(e); } };
}
const live = (h, p) => { h.followers ||= []; p.hass.connection = { subscribeMessage: async (cb, m) => { const f = [m.key, cb]; h.followers.push(f); cb({ value: copy(h.data[m.key]), exists: m.key in h.data }); return () => {}; } }; };
test("a house that is removed on another screen says so, offers the main house and saves nothing more", async () => {
  const h = ha(lamps()), c = await page(h, "cottage"), main = await page(h), d = dialogs(); live(h, c); await c.source.readOut(LAMPS); for (let i = 0; i < 100 && !h.followers.length; i++) await d.tick();
  await c.move("light.stove", 6); assert.equal(d.root.list.length, 0); await H.takeAway(main.k, "cottage"); const q = await d.next(); assert.match(q.html, /The cottage was removed on another screen/); assert.match(q.html, /Show the main house/); d.press(1); await d.tick();
  const start = copy(h.data); for (const f of [() => c.move("light.stove", 7), () => c.k._writeTo("sg_buss__cottage", { route: [] }), () => c.k._others("sg_utkast__forslag", (v) => { v.list = [1]; })]) await assert.rejects(f(), /removed on another screen\. Nothing was saved/);
  assert.deepEqual(h.data, start); await d.next(); d.press(1); await d.tick(); const nav = Object.getOwnPropertyDescriptor(globalThis, "navigator"); Object.defineProperty(globalThis, "navigator", { value: { userActivity: { isActive: false } }, configurable: true });
  await assert.rejects(c.move("light.stove", 8)); for (let i = 0; i < 20; i++) await d.tick(); assert.equal(d.root.list.length, 0, "no new question when the page saves by itself"); if (nav) Object.defineProperty(globalThis, "navigator", nav); else delete globalThis.navigator;
  await assert.rejects(c.move("light.stove", 8)); await d.next(); let loaded = 0; localStorage.sg_hus_id = "cottage"; localStorage.removeItem = (k) => { delete localStorage[k]; }; globalThis.location.reload = () => { loaded++; }; d.press(0); for (let i = 0; i < 300 && !loaded; i++) await d.tick();
  assert.deepEqual([loaded, localStorage.sg_hus_id], [1, undefined]); await main.move("light.kitchen", 4); assert.deepEqual(h.data[LAMPS], { "light.kitchen": [4, 4] }); delete localStorage.removeItem;
});
test("the plant map saves nothing more in a house that was removed on another screen", async () => {
  delete globalThis.document; const h = ha(garden()), c = await page(h, "cottage"), main = await page(h); await c.D.sparaPos(c.hass, "V001", [2, 2]); await H.takeAway(main.k, "cottage"); const start = copy(h.data);
  for (const f of [() => c.D.sparaPos(c.hass, "V001", [3, 3]), () => c.D.sparaVaxt(c.hass, { type: "Oak" }), () => c.D.saveKey(c.hass, "sg_plant_months", { earlier: 1 })]) await assert.rejects(f(), /removed on another screen/);
  assert.deepEqual(h.data, start); await main.D.sparaPos(main.hass, "V001", [4, 4]); assert.deepEqual(h.data.sg_vaxt_pos, { V001: [4, 4] });
});
test("the page that removes its own house gets no question, and a list that is missing or cannot be read says nothing", async () => {
  const h = ha(lamps()), c = await page(h, "cottage"), d = dialogs(); live(h, c); await c.source.readOut(LAMPS); for (let i = 0; i < 100 && !h.followers.length; i++) await d.tick();
  assert.equal(await H.takeAway(c.k, "cottage"), 0); for (let i = 0; i < 20; i++) await d.tick(); assert.equal(d.root.list.length, 0);
  const g = ha({ [LAMPS + "__cottage"]: {} }), p = await page(g, "cottage"); live(g, p); await p.move("light.stove", 1); assert.deepEqual(g.data[LAMPS + "__cottage"], { "light.stove": [1, 1] }); for (let i = 0; i < 20; i++) await d.tick(); assert.equal(d.root.list.length, 0);
  g.data[LIST] = copy(TWO); const read = g.callWS; p.hass.callWS = async (m) => (m.key === LIST ? refuse("timeout") : read(m)); await assert.rejects(p.move("light.stove", 2), { code: "timeout" });
  const S = await at("datasource.js?copy=" + ++copies), db = { [LIST]: [] }, store = { readOut: async (k) => copy(db[k]), writeTo: async (k, v) => { db[k] = copy(v); }, follow: (k, cb) => { cb(copy(db[k])); }, canWriteTo: () => true };
  await assert.rejects(S.withStorage(S.haSource(() => ({}), "cottage"), store).writeTo(LAMPS, {}), /removed on another screen/, "a home that saves in the browser too"); await d.next(); d.press(1); await d.tick(); delete globalThis.document;
});

test("over MQTT and in the demo no house can be chosen or made, and it says why", async () => {
  const fieldset = async (source) => { const f = { dataset: {}, innerHTML: "" }; await H.draw({ dlg: { querySelector: () => f }, k: { _source: async () => source, _readOut: async () => copy(TWO) }, notify() {} }); return f; };
  delete localStorage.sg_hus_id; const { mqttSource } = await at("datasource/mqtt.js"), mqtt = mqttSource({}), m = await fieldset(mqtt); assert.match(m.innerHTML, /Over MQTT there is only one house/); assert.doesNotMatch(m.innerHTML, /<select|<input|data-hus-ny|data-hus-main/);
  assert.match((await fieldset({ type: "demo" })).innerHTML, /The demo has only one house/); localStorage.sg_hus_id = "cottage"; assert.match((await fieldset(mqtt)).innerHTML, /data-hus-main/); delete localStorage.sg_hus_id;
  const h = await fieldset((await page(ha(lamps()))).source); assert.match(h.innerHTML, /<select id="rthus"/); assert.match(h.innerHTML, /data-hus-ny/); mqtt.close?.();
});

test("a home with one house reads and saves under the same names as before, with and without the integration", async () => {
  for (const missing of [false, true]) {
    const h = ha({ [LAMPS]: { "light.a": [1, 1] }, ...garden(), [LIST]: null }, { missing }), p = await page(h), seen = () => { const l = [...new Set(h.asked.map((x) => x.join(" ")))].filter((x) => !/sg_version/.test(x)).sort(); h.asked.length = 0; return l; };
    await p.move("light.a", 2); const [pt] = (await p.points()).points; await p.S.restorePoint(p.source, pt); assert.deepEqual(seen(), ["read sg_aterstallning", "read sg_lampor_pos", "write sg_aterstallning", "write sg_lampor_pos"]);
    await p.D.ladda(p.hass, "/x"); await p.D.sparaVaxt(p.hass, { type: "Oak" }); await p.D.sparaPos(p.hass, "V002", [1, 2]); await p.D.saveKey(p.hass, "sg_plant_months", { earlier: 0 }); assert.deepEqual(seen(), ["read sg_vaxt_pos", "read sg_vaxter", "write sg_plant_months", "write sg_vaxt_pos", "write sg_vaxter"]);
    const d = inPlan(p); showing(p, ["mobel_sofa"]); h.data[DRAFTS] = { v: 1, active: "a", draft: [draft("a", "mobel_sofa")] }; await d.openUpDraft(); await d.writeDraft(p.k); await drawerOf(p); assert.deepEqual(d.U.draft.map((u) => u.id), ["a"]); assert.deepEqual(seen(), ["read sg_grannskap", "read sg_utkast", "write sg_utkast"]);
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
