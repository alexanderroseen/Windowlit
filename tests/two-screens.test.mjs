// Two screens that save the same thing at the same moment: both changes are kept, or whoever lost is told.
import test from "node:test";
import assert from "node:assert/strict";
globalThis.self ??= globalThis; globalThis.location ??= { search: "", hash: "", pathname: "/" };
globalThis.localStorage ??= {};
// The queue and the lock only work inside one browser. Each screen here is a browser of its own: its own copy of the module and no shared locks.
Object.defineProperty(globalThis, "navigator", { value: { userAgent: "test" }, configurable: true });
const W = new URL("../custom_components/windowlit/www/windowlit/", import.meta.url);
const { adaptSource } = await import(new URL("fn/field-names.js", W).href);
const pause = (ms) => ms === 0 ? new Promise(resolve => setImmediate(resolve)) : new Promise((r) => setTimeout(r, ms)), copy = (v) => (v === undefined ? null : structuredClone(v));
const refuse = (code) => { throw Object.assign(new Error(code), { code }); };

/** Home Assistant with Windowlit, as store.py answers. old: an integration without versions. */
class Ha {
  constructor(data = {}, o = {}) { Object.assign(this, { data, turns: {}, run: 1, system: {}, conflicts: 0, writes: 0, asked: [] }, o); }
  version(k) { return `${this.run}-${this.turns[k] || 0}`; }
  put(k, v) { this.data[k] = copy(v); this.turns[k] = (this.turns[k] || 0) + 1; this.writes++; }
  restart() { this.run++; this.turns = {}; }
  answer(m, admin) {
    this.asked.push(m);
    if (m.type === "frontend/get_system_data") return { value: copy(this.system[m.key]) };
    if (m.type === "frontend/set_system_data") { this.system[m.key] = copy(m.value); return {}; }
    if (this.missing || !/^windowlit\/(read|write)$/.test(m.type)) refuse("unknown_command");
    if (m.type === "windowlit/read") { const exists = m.key in this.data; return { value: copy(this.data[m.key]), exists, ...(this.old ? {} : { version: this.version(m.key) }) }; }
    if (this.old && "version" in m) refuse("invalid_format");   // an older integration does not know the word
    if (!admin) refuse("denied");
    if ("version" in m && m.version !== this.version(m.key)) { this.conflicts++; refuse("conflict"); }
    if (this.full) refuse("not_saved");
    this.put(m.key, m.value); return {};
  }
}
let copies = 0;
/** One screen: ms is the time to Home Assistant, each way. before(message) and after(message) can disturb it. */
async function screen(ha, { ms = 2, admin = true, name = "Screen", before, after } = {}) {
  const L = await import(new URL("datasource.js?copy=" + ++copies, W).href);
  const hass = { user: { is_admin: admin }, connection: {}, callWS: async (m) => { m = structuredClone(m); await pause(ms); await before?.(m); const r = ha.answer(m, admin); await after?.(m); await pause(ms); return r; } };
  const source = adaptSource(L.haSource(() => hass));   // as the card does
  return { L, hass, source, change: (key, f, form) => L.readAndWrite(source, key, f, form, { display: name }) };
}
const LAMPS = "sg_lampor_pos", moved = (id, x) => (v) => { v[id] = [x, 0]; };
const points = async (s) => (await s.L.readPoints(s.source)).points;

test("two screens move one lamp each at the same moment: both stay moved", async () => {
  const ha = new Ha({ [LAMPS]: { "light.a": [0, 0], "light.b": [0, 0] } }), phone = await screen(ha), tablet = await screen(ha);
  await Promise.all([phone.change(LAMPS, moved("light.a", 1)), tablet.change(LAMPS, moved("light.b", 2))]);
  assert.deepEqual(ha.data[LAMPS], { "light.a": [1, 0], "light.b": [2, 0] });
});
test("the first two things ever saved under a key are both kept", async () => {
  const ha = new Ha(), a = await screen(ha), b = await screen(ha);
  await Promise.all([a.change(LAMPS, moved("light.a", 1)), b.change(LAMPS, moved("light.b", 2))]);
  assert.deepEqual(ha.data[LAMPS], { "light.a": [1, 0], "light.b": [2, 0] });
});
test("ten screens on the same key, near and far away: all ten changes are kept", async () => {
  const ha = new Ha(), all = await Promise.all(Array.from({ length: 10 }, (_, i) => screen(ha, { ms: 1 + i * 3 })));
  await Promise.all(all.map((s, i) => s.change(LAMPS, moved("light." + i, i))));
  assert.equal(Object.keys(ha.data[LAMPS]).length, 10); assert.ok(ha.conflicts > 0, "they did meet");
});
test("a restore point shows what the change that was saved began from, not the first try", async () => {
  const ha = new Ha({ [LAMPS]: { "light.a": [0, 0], "light.b": [0, 0] } }), other = await screen(ha); let once = true;
  const s = await screen(ha, { name: "Phone", before: (m) => { if (once && m.type === "windowlit/write" && m.key === LAMPS) { once = false; ha.put(LAMPS, { "light.a": [0, 0], "light.b": [9, 0] }); } } });
  await s.change(LAMPS, moved("light.a", 1));
  const [p, ...more] = await points(other);
  assert.equal(more.length, 0, "one change, one point"); assert.deepEqual(p.before, { "light.a": [0, 0], "light.b": [9, 0] });
  assert.deepEqual(p.desc, { freshOnes: 0, edited: 1, gone: 0, poster: ["light.a"] });
  await other.L.restorePoint(other.source, p); assert.deepEqual(ha.data[LAMPS], { "light.a": [0, 0], "light.b": [9, 0] }, "only this change is taken back");
});
test("the points of two screens are both kept", async () => {
  const ha = new Ha({ [LAMPS]: {}, sg_namn: {} }), a = await screen(ha), b = await screen(ha);
  await Promise.all([a.change(LAMPS, moved("light.a", 1)), b.change("sg_namn", (v) => { v.x = "X"; })]);
  assert.deepEqual((await points(a)).map((p) => p.keyName).sort(), [LAMPS, "sg_namn"].sort());
});
test("the drawing tool's question: what the other screen saved in between is shown, and nothing is written", async () => {
  const ha = new Ha({ sg_planritning: { rev: 1 } }); let once = true;
  const s = await screen(ha, { before: (m) => { if (once && m.type === "windowlit/write") { once = false; ha.put("sg_planritning", { rev: 2 }); } } });
  await assert.rejects(s.change("sg_planritning", (v) => { if (v.rev !== 1) throw new s.L.Collision(v); return { write: { rev: 3 } }; }), (e) => e.collision === true && e.now.rev === 2);
  assert.deepEqual(ha.data, { sg_planritning: { rev: 2 } }, "no restore point either");
});
test("somebody saves between every try: a clear error after five new tries, and nothing is written", async () => {
  const ha = new Ha({ [LAMPS]: {} }); let n = 0;
  const s = await screen(ha, { ms: 0, before: (m) => { if (m.type === "windowlit/write") ha.put(LAMPS, { n: ++n }); } });
  await assert.rejects(s.change(LAMPS, moved("light.a", 1)), /other screens.*nothing was saved/i);
  assert.equal(n, 6); assert.deepEqual(ha.data, { [LAMPS]: { n: 6 } });
});
test("a restart between reading and saving: read again, nothing is lost", async () => {
  const ha = new Ha({ [LAMPS]: { "light.b": [0, 0] } }); let once = true;
  const s = await screen(ha, { before: (m) => { if (once && m.type === "windowlit/write") { once = false; ha.restart(); ha.put(LAMPS, { "light.b": [5, 0] }); ha.run++; ha.turns = {}; } } });
  await s.change(LAMPS, moved("light.a", 1)); assert.deepEqual(ha.data[LAMPS], { "light.b": [5, 0], "light.a": [1, 0] });
});
test("full disk, no permission and lost contact are told at once and never tried again", async () => {
  const start = { [LAMPS]: { "light.a": [0, 0] } };
  const full = new Ha(structuredClone(start), { full: true }), a = await screen(full); await assert.rejects(a.change(LAMPS, moved("light.a", 1)), { code: "not_saved" });
  const guest = new Ha(structuredClone(start)), b = await screen(guest, { admin: false }); await assert.rejects(b.change(LAMPS, moved("light.a", 1)), { code: "denied" });
  const gone = new Ha(structuredClone(start)), c = await screen(gone, { before: (m) => { if (m.type === "windowlit/write") throw 3; } }); await assert.rejects(c.change(LAMPS, moved("light.a", 1)), (e) => e === 3);
  for (const ha of [full, guest, gone]) { assert.deepEqual(ha.data, start); assert.ok(ha.asked.filter((m) => m.type === "windowlit/write").length <= 1); }
});
test("contact is lost after the save but before the answer: the next try starts from what is there", async () => {
  const ha = new Ha({ [LAMPS]: {} }), other = await screen(ha); let once = true;
  const s = await screen(ha, { after: (m) => { if (once && m.type === "windowlit/write") { once = false; throw 3; } } });
  await assert.rejects(s.change(LAMPS, moved("light.a", 1)), (e) => e === 3);
  await other.change(LAMPS, moved("light.b", 2)); await s.change(LAMPS, moved("light.a", 1));
  assert.deepEqual(ha.data[LAMPS], { "light.a": [1, 0], "light.b": [2, 0] });
});
test("an older integration, and a home without it, are asked exactly as before", async () => {
  for (const o of [{ old: true }, { missing: true }]) {
    const ha = new Ha({}, o), s = await screen(ha); await s.change(LAMPS, moved("light.a", 1));
    assert.deepEqual((o.old ? ha.data : ha.system)[LAMPS], { "light.a": [1, 0] }); assert.ok(ha.asked.every((m) => !("version" in m)));
  }
});
test("an open page from before the update saves without a version, and a new page notices it", async () => {
  const ha = new Ha({ [LAMPS]: {} }); let once = true;
  const s = await screen(ha, { before: (m) => { if (once && m.type === "windowlit/write") { once = false; ha.answer({ type: "windowlit/write", key: LAMPS, value: { "light.old": [7, 0] } }, true); } } });
  await s.change(LAMPS, moved("light.a", 1)); assert.deepEqual(ha.data[LAMPS], { "light.old": [7, 0], "light.a": [1, 0] });
});
test("a change that only answers once is still saved, but never over what the other screen touched", async () => {
  // Things that follow a piece of furniture are ticked off as they are moved: asked again, the function says there is nothing left to move.
  const ha = new Ha({ [LAMPS]: { "light.a": [0, 0], "light.b": [0, 0], "light.c": [0, 0] } }), done = new Set(); let once = true;
  const s = await screen(ha, { before: (m) => { if (once && m.type === "windowlit/write") { once = false; ha.put(LAMPS, { "light.a": [0, 0], "light.b": [8, 0], "light.d": [4, 0] }); } } });
  await s.change(LAMPS, (v) => { let n = 0; for (const id of ["light.a", "light.b"]) if (!done.has(id)) { done.add(id); v[id] = [1, 0]; n++; } return n ? null : { write: null }; });
  assert.deepEqual(ha.data[LAMPS], { "light.a": [1, 0], "light.b": [8, 0], "light.d": [4, 0] });
});
test("a home that saves in the browser never asks Home Assistant for a version", async () => {
  const ha = new Ha(), s = await screen(ha), own = {}; let n = 0;
  const local = s.L.withStorage(s.source, { readOut: async (k) => own[k] ?? null, writeTo: async (k, v) => { n++; own[k] = v; }, follow() {}, canWriteTo: () => true });
  await s.L.readAndWrite(local, "sg_oversikt", (v) => { v.a = 1; }); assert.deepEqual(own, { sg_oversikt: { a: 1 } }); assert.equal(n, 1); assert.equal(ha.asked.length, 0);
});
test("two screens silence one sensor each, and three that answer again are tidied away together", async () => {
  const [{ Quiet, QUIET_KEY }, { Quiet: Theirs }] = await Promise.all([1, 2].map((n) => import(new URL("fn/quiet-sensors.js?screen=" + n, W).href)));
  const at = "2026-12-25T10:00:00Z", states = Object.fromEntries("abcde".split("").map((x) => ["binary_sensor." + x, { state: "unavailable", last_changed: at }]));
  const ha = new Ha(), a = await screen(ha), b = await screen(ha), T = Date.parse(at); for (const s of [a, b]) s.hass.states = states;
  const mine = new Quiet(), theirs = new Theirs();
  await Promise.all([mine.set(a.hass, "binary_sensor.a", true), theirs.set(b.hass, "binary_sensor.b", true)]);
  assert.deepEqual(ha.data[QUIET_KEY], { "binary_sensor.a": T, "binary_sensor.b": T });
  ha.put(QUIET_KEY, Object.fromEntries(Object.keys(states).map((e) => [e, T]))); mine.map = structuredClone(ha.data[QUIET_KEY]);
  for (const x of "abc") states["binary_sensor." + x] = { state: "off", last_changed: at };
  mine.tidy(a.hass); for (const end = Date.now() + 10e3; Object.keys(ha.data[QUIET_KEY]).length > 2 && Date.now() < end;) await pause(20);   // three writes in a row take longer on a busy computer
  await pause(400); assert.deepEqual(Object.keys(ha.data[QUIET_KEY]), ["binary_sensor.d", "binary_sensor.e"]);
});
test("two screens choose a picture for one person each", async () => {
  const [P, R] = await Promise.all([1, 2].map((n) => import(new URL("fn/person-picture.js?screen=" + n, W).href))), ha = new Ha(), a = await screen(ha), b = await screen(ha);
  await Promise.all([P.setUse(a.hass, "person.one", "icon"), R.setUse(b.hass, "person.two", "icon")]);
  assert.deepEqual(ha.data[P.KEY], { format: 1, entities: { "person.one": { use: "icon" }, "person.two": { use: "icon" } } });
});
test("a bus route drawn on two screens: the second one is told, and can then replace it. A restart alone is no change", async () => {
  const B = await import(new URL("fn/bus-draw.js", W).href); globalThis.document ??= { addEventListener() {}, removeEventListener() {} };
  const ha = new Ha({ sg_buss: { route: [[0, 0], [1, 0]], hold: 0 } }), KEYS = "sg_buss";
  const draw = async (x) => {
    const s = await screen(ha), mod = { k: { _hass: s.hass, _scen: { add() {} }, _data: {}, _drawNow() {} }, text() {}, assign(v) { this.got = v; } };
    B.begin(mod); await mod.drawing.seen; mod.drawing.p = [[0, 0], [x, 0]]; mod.drawing.hold = 1; return mod;
  };
  const a = await draw(5), b = await draw(9), route = (x) => ({ route: [[0, 0], [x, 0]], hold: 1 });
  await B.click(a, "rit-spara"); assert.deepEqual(ha.data[KEYS], route(5)); assert.equal(a.drawing, null);
  await B.click(b, "rit-spara"); assert.deepEqual(ha.data[KEYS], route(5)); assert.match(b.drawing.text, /changed on another screen/); assert.equal(b.got, undefined);
  await B.click(b, "rit-spara"); assert.deepEqual(ha.data[KEYS], route(9)); assert.equal(b.drawing, null);
  const c = await draw(3); ha.restart(); await B.click(c, "rit-spara"); assert.deepEqual(ha.data[KEYS], route(3));
  const d = await draw(4); await B.click(d, "rit-bort"); assert.equal(ha.data[KEYS], null);
});

// ---------- plants ----------
/** One screen with the plant map: a copy of plantdata.js of its own. */
async function garden(ha, o) { const s = await screen(ha, o), D = await import(new URL("plants/plantdata.js?copy=" + ++copies, W).href); return { ...s, D }; }
const PLANTS = () => ({ sg_vaxter: { version: 1, plants: { V001: { type: "Plum", nameLabel: "One" }, V002: { type: "Pear", nameLabel: "Two" }, V003: { type: "Apple", nameLabel: "Three" } } }, sg_vaxt_pos: { V001: [1, 1], V002: [2, 2] } });
const names = (ha) => Object.values(ha.data.sg_vaxter.plants).filter((v) => !v.removed).map((v) => v.nameLabel).sort();

test("two screens save a plant, a place and a removal at the same moment: all of it is kept", async () => {
  const ha = new Ha(PLANTS()), a = await garden(ha), b = await garden(ha);
  const [x, y] = await Promise.all([a.D.sparaVaxt(a.hass, { type: "Rowan", nameLabel: "New A" }), b.D.sparaVaxt(b.hass, { type: "Birch", nameLabel: "New B" }),
    a.D.sparaPos(a.hass, "V001", [5, 5]), b.D.sparaPos(b.hass, "V002", null), a.D.taBortVaxt(a.hass, "V003"), b.D.sparaVaxt(b.hass, { id: "V001", nameLabel: "One B" })]);
  assert.notEqual(x, y, "a number each"); assert.deepEqual(names(ha), ["New A", "New B", "One B", "Two"]); assert.ok(ha.data.sg_vaxter.plants.V003.removed);
  assert.deepEqual(ha.data.sg_vaxt_pos, { V001: [5, 5], V002: null });
  await Promise.all([a.D.taBortVaxt(a.hass, "V003", true), b.D.taBortVaxt(b.hass, "V002")]); assert.deepEqual(names(ha), ["New A", "New B", "One B", "Three"]);
  assert.ok(ha.conflicts > 0, "they did meet"); assert.deepEqual(Object.keys(ha.data).sort(), ["sg_vaxt_pos", "sg_vaxter"], "the map has its own Undo: no restore points");
});
test("a list from a file, and its Undo, only touch the plants in the list", async () => {
  const ha = new Ha(PLANTS()), a = await garden(ha), b = await garden(ha), list = { plants: [{ id: "V001", type: "Plum", nameLabel: "List" }, { id: "V004", type: "Lilac", nameLabel: "List new" }], positions: { V001: [7, 7] }, replaces: ["V001"] };
  const [before] = await Promise.all([a.D.saveList(a.hass, list), b.D.sparaVaxt(b.hass, { id: "V002", nameLabel: "Two B" }), b.D.sparaPos(b.hass, "V003", [3, 3])]);
  assert.deepEqual(names(ha), ["List", "List new", "Three", "Two B"]); assert.deepEqual(ha.data.sg_vaxt_pos, { V001: [7, 7], V002: [2, 2], V003: [3, 3] });
  await Promise.all([a.D.undoList(a.hass, before), b.D.sparaVaxt(b.hass, { type: "Oak", nameLabel: "Later" }), b.D.sparaPos(b.hass, "V002", [9, 9])]);
  assert.deepEqual(names(ha), ["Later", "One", "Three", "Two B"]); assert.deepEqual(ha.data.sg_vaxt_pos, { V001: [1, 1], V002: [9, 9], V003: [3, 3] });
});
test("a new plant in a list never takes the place of one that another screen has added since the file was read", async () => {
  const ha = new Ha(PLANTS()), a = await garden(ha), b = await garden(ha), list = { plants: [{ id: "V004", type: "Lilac", nameLabel: "From the list" }, { id: "V005", type: "Oak", nameLabel: "From the list too" }], positions: { V004: [4, 4] }, replaces: [] };
  assert.equal(await b.D.sparaVaxt(b.hass, { type: "Ash", nameLabel: "Theirs" }), "V004"); await b.D.sparaPos(b.hass, "V004", [8, 8]);
  const before = await a.D.saveList(a.hass, list), P = ha.data.sg_vaxter.plants;
  assert.deepEqual([P.V004.nameLabel, P.V005.nameLabel, P.V006.nameLabel], ["Theirs", "From the list too", "From the list"]); assert.deepEqual([ha.data.sg_vaxt_pos.V004, ha.data.sg_vaxt_pos.V006], [[8, 8], [4, 4]]);
  await a.D.saveList(a.hass, list); assert.equal(Object.keys(P).length, Object.keys(ha.data.sg_vaxter.plants).length, "pressed again after a failure: no doubles");
  await a.D.undoList(a.hass, before); assert.deepEqual(names(ha), ["One", "Theirs", "Three", "Two"]); assert.deepEqual(ha.data.sg_vaxt_pos.V004, [8, 8]);
});
test("Undo of a list leaves a plant that another screen has changed since", async () => {
  const ha = new Ha(PLANTS()), a = await garden(ha), b = await garden(ha);
  const before = await a.D.saveList(a.hass, { plants: [{ id: "V001", nameLabel: "List" }, { id: "V002", nameLabel: "List" }], positions: {}, replaces: ["V001", "V002"] });
  await b.D.sparaVaxt(b.hass, { id: "V001", place: "By the gate" }); await b.D.sparaPos(b.hass, "V002", [6, 6]);
  assert.deepEqual(await a.D.undoList(a.hass, before), ["V001", "V002"], "told which ones"); const P = ha.data.sg_vaxter.plants;
  assert.deepEqual([P.V001.nameLabel, P.V001.place, P.V002.nameLabel], ["List", "By the gate", "Two"]); assert.deepEqual(ha.data.sg_vaxt_pos, { V001: [1, 1], V002: [6, 6] });
});
test("plants in a home with an older integration, or without it, are saved as before", async () => {
  for (const o of [{ old: true }, { missing: true }]) {
    const ha = new Ha({}, o), s = await garden(ha), at = o.old ? ha.data : ha.system;
    assert.equal(await s.D.sparaVaxt(s.hass, { type: "Plum", nameLabel: "Mine" }), "V001"); assert.deepEqual(await s.D.sparaPos(s.hass, "V001", [1, 2]), { V001: [1, 2] });
    const before = await s.D.saveList(s.hass, { plants: [{ id: "V002", nameLabel: "L" }], positions: {}, replaces: [] }); await s.D.undoList(s.hass, before); await s.D.taBortVaxt(s.hass, "V001");
    assert.deepEqual(Object.keys(at.sg_vaxter.plants), ["V001"]); assert.ok(at.sg_vaxter.plants.V001.removed); assert.ok(ha.asked.every((m) => !("version" in m)));
  }
});

// ---------- restore points under the limit of the integration ----------
const { readFile } = await import("node:fs/promises"), LIMIT = 512 * 1024;
/** What json.dumps in store.py makes of it, counted another way than bytesOf does. */
const python = (v) => { const go = (x) => Array.isArray(x) ? "[" + x.map(go).join(", ") + "]" : x && typeof x === "object" ? "{" + Object.entries(x).map(([k, y]) => go(k) + ": " + go(y)).join(", ") + "}" : JSON.stringify(x).replace(/[^ -~]/g, (c) => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0")); return go(v).length; };
class Limited extends Ha { put(k, v) { const n = python(v); this.most = Math.max(this.most || 0, k === "sg_aterstallning" ? n : 0); if (n > LIMIT) { this.refused = (this.refused || 0) + 1; refuse("denied"); } super.put(k, v); } }
test("bytes are counted as the integration counts them", async () => {
  const { L } = await screen(new Ha()); assert.match(await readFile(new URL("../../const.py", W), "utf8"), /^MAX_VARDE_BYTE = 512 \* 1024\b/m); assert.ok(L.POINT_ROOF < LIMIT * 0.95);
  for (const v of [{}, [], { a: [1, 2.5, null, true], "b:,": 'x"\\, : y\n' }, { "åäö": "–🌳\u007f\u0001" }, [[], {}, ""]]) assert.equal(L.bytesOf(v), python(v), JSON.stringify(v));
});
test("forty large changes in a row: each one has a restore point, and it is always under the limit", async () => {
  const big = (n, i) => Object.fromEntries(Array.from({ length: n }, (_, j) => ["light.lamp_" + j, [i, j, "Hörnlampa – köket"]]));
  for (const n of [1300, 4500]) {   // about 76 and 280 kB: several points, and only one
    const ha = new Limited({ [LAMPS]: big(n, 0) }), s = await screen(ha, { ms: 0 });
    for (let i = 1; i <= 40; i++) {
      await s.change(LAMPS, (v) => { v["light.lamp_1"] = [i, 0, "x"]; delete v["light.lamp_" + (i + 1)]; });
      const { points: P, basket } = await s.L.readPoints(s.source); assert.deepEqual([P[0].desc.edited, P[0].desc.gone], [1, 1], "change " + i); assert.ok(P[0].before["light.lamp_" + (i + 1)], "it can be restored"); assert.equal(basket[0].entry, "light.lamp_" + (i + 1));
      assert.ok(P.every((p, j) => !j || p.t <= P[j - 1].t), "the oldest went first");
    }
    assert.equal(ha.refused, undefined); assert.ok(ha.most < LIMIT * 0.95, String(ha.most)); if (n === 1300) assert.ok((await points(s)).length > 3);
  }
});
test("a change that is too large for a point is still told, and does not push out the others", async () => {
  const ha = new Limited({ sg_namn: { a: "A" }, [LAMPS]: { x: "å".repeat(82000) } }), s = await screen(ha, { ms: 0 });
  await s.change("sg_namn", (v) => { v.a = "B"; }); await s.change(LAMPS, (v) => { v.y = 1; }); const P = await points(s);
  assert.deepEqual(P.map((p) => [p.keyName, p.before]), [[LAMPS, null], ["sg_namn", { a: "A" }]]); assert.equal(ha.refused, undefined);
});
test("points saved before the limit can still be read and restored, and make room when the next one comes", async () => {
  const t = Date.now(), old = { points: Array.from({ length: 18 }, (_, i) => ({ id: "p" + i, t: t - i * 1000, display: "Old", keyName: LAMPS, before: { x: "y".repeat(28000), n: i }, desc: { edited: 1 } })), basket: [{ id: "k", t: t - 5000, display: "Old", keyName: LAMPS, entry: "light.z", varde: [1, 1] }] };
  const ha = new Ha({ [LAMPS]: { n: 99 }, sg_aterstallning: old }), s = await screen(ha, { ms: 0 }); assert.equal((await points(s)).length, 18);
  await s.L.restorePoint(s.source, (await points(s))[17]); assert.equal(ha.data[LAMPS].n, 17);
  const now = await s.L.readPoints(s.source); assert.equal(now.points[0].before.n, 99); assert.equal(now.points[1].id, "p0"); assert.ok(now.points.length > 10 && now.points.length < 19); assert.ok(python(ha.data.sg_aterstallning) < LIMIT);
});
test("without the integration there is no such limit: the points stay as many as before", async () => {
  const ha = new Ha({}, { missing: true }), s = await screen(ha, { ms: 0 }); ha.system[LAMPS] = { x: "y".repeat(90000), n: 0 };
  for (let i = 1; i <= 10; i++) await s.change(LAMPS, (v) => { v.n = i; }); assert.equal((await points(s)).length, 10);
});
test("when no point could be saved it is remembered, so that Restore can say it, until one is saved again", async () => {
  const ha = new Ha({ [LAMPS]: {} }), s = await screen(ha, { ms: 0, before: (m) => { if (ha.stop && m.type === "windowlit/write" && m.key === "sg_aterstallning") refuse("not_saved"); } }), warn = console.warn; console.warn = () => {};
  assert.equal(s.L.pointTrouble(), null); ha.stop = true; try { await s.change(LAMPS, moved("light.a", 1)); } finally { console.warn = warn; }
  assert.deepEqual(ha.data[LAMPS], { "light.a": [1, 0] }); const x = s.L.pointTrouble(); assert.ok(Date.now() - x.t < 5000); assert.equal(x.keyName, LAMPS);
  ha.stop = false; await s.change(LAMPS, moved("light.a", 2)); assert.equal(s.L.pointTrouble(), null);
});

/** Waits for what a timer or an unawaited save does. A busy computer takes longer, so there is no fixed time. */
const until = async (f) => { for (let i = 0; i < 1000 && !f(); i++) await pause(10); assert.ok(f(), String(f)); };

// ---------- the bus route of each house ----------
test("two houses have a bus route each, and the one that is already saved belongs to the first house", async () => {
  const { default: Bus } = await import(new URL("fn/bus.js", W).href), B = await import(new URL("fn/bus-draw.js", W).href), first = { route: [[0, 0], [1, 0]], hold: 0 }, ha = new Ha({ sg_buss: first }), was = localStorage.sg_hus_id;
  const open = async (id) => {
    if (id) localStorage.sg_hus_id = id; else delete localStorage.sg_hus_id; const s = await screen(ha), got = [];
    s.hass.connection = { subscribeMessage: async (cb, m) => { cb({ value: copy(ha.data[m.key]), exists: m.key in ha.data }); return () => {}; } };
    const k = { _hass: s.hass, _data: {}, _config: {}, _scen: { add() {} }, _ovRow: () => ({ addEventListener() {}, classList: { toggle() {} } }), _drawNow() {}, isAdmin: () => true, _now: () => 0, _ovTakeAway() {} };
    const mod = Object.assign(Object.create(Bus), { assign(v) { got.push(v); }, text() {}, awake() {}, teardown() {} }); mod.start({ card: k }); await until(() => got.length); clearInterval(mod.t); return { mod, got, L: s.L };
  };
  const draw = async (o, x) => { B.begin(o.mod); await o.mod.drawing.seen; o.mod.drawing.p = [[0, 0], [x, 0]]; o.mod.drawing.hold = 1; await B.click(o.mod, "rit-spara"); assert.equal(o.mod.drawing, null); };
  try {
    const main = await open(""); assert.deepEqual(main.got, [first]);
    const cottage = await open("cottage"); assert.deepEqual(cottage.got, [null]); await draw(cottage, 7);
    assert.deepEqual(ha.data, { sg_buss: first, sg_buss__cottage: { route: [[0, 0], [7, 0]], hold: 1 } }); assert.equal(cottage.L.houseKey("sg_buss"), "sg_buss__cottage");
    localStorage.sg_hus_id = ""; await draw(cottage, 8); assert.deepEqual(ha.data.sg_buss, first, "another tab that changes house does not move the drawing"); assert.equal(ha.data.sg_buss__cottage.route[1][0], 8);
    await draw(main, 3); assert.equal(ha.data.sg_buss.route[1][0], 3); assert.equal(ha.data.sg_buss__cottage.route[1][0], 8);
  } finally { if (was === undefined) delete localStorage.sg_hus_id; else localStorage.sg_hus_id = was; }
});

// ---------- the rest that saved without a version ----------
/** A card with the parts that saving needs. */
const cardOn = (s, o = {}) => Object.assign({ _hass: s.hass, isAdmin: () => true, _readOut: (k) => s.source.readOut(k), _writeTo: (k, v) => s.source.writeTo(k, v), _others: (k, f, form) => s.L.readAndWrite(s.source, k, f, form, { display: "S" }), _error() {} }, o);
test("two screens choose which lamps two rooms show", async () => {
  const [V, U] = await Promise.all([1, 2].map((n) => import(new URL("fn/lamp-view.js?screen=" + n, W).href))), ha = new Ha(), a = await screen(ha), b = await screen(ha); a.hass.states = b.hass.states = {};
  await Promise.all([new V.LampView().set(a.hass, { id: "r1", lights: [] }, "room", "each"), new U.LampView().set(b.hass, { id: "r2", lights: [] }, "room", "groups")]);
  assert.deepEqual(ha.data[V.VIEW_KEY].rooms, { r1: { show: "each" }, r2: { show: "groups" } });
});
test("the electricity contract: one screen changes the fees while another changes the price", async () => {
  const C = await import(new URL("fn/system/contract-price.js", W).href), KEY = C.KEY, ha = new Ha({ [KEY]: { ver: 1, kind: "monthly", price: 0.9, fees: 0.5, unit: "SEK" } }), a = await screen(ha), b = await screen(ha), c = { kind: "monthly", price: 0.9, fees: 0.5, unit: "SEK" };
  await Promise.all([a, b].map((s) => C.contractOf(s.hass)));
  const [x, y] = await Promise.all([C.saveContract(a.hass, { ...c, fees: 0.6 }), C.saveContract(b.hass, { ...c, price: 1.1 })]);
  assert.deepEqual(ha.data[KEY], { ver: 1, ...c, price: 1.1, fees: 0.6 }); assert.ok([x, y].some((v) => v.price === 1.1 && v.fees === 0.6));
  await C.saveContract(a.hass, { ...c, kind: "fixed", price: 2 }); assert.deepEqual([ha.data[KEY].kind, ha.data[KEY].price], ["fixed", 2]);
});
test("two screens create a house each with the same name, and one removes a third", async () => {
  const H = await import(new URL("fn/multi-house.js", W).href), ha = new Ha({ sg_hus_lista: [{ id: "old", nameLabel: "Old" }], sg_planritning__old: { a: 1 } }), [a, b, c] = await Promise.all([1, 2, 3].map(() => screen(ha)));
  const [x, y] = await Promise.all([H.create(cardOn(a), "Cottage"), H.create(cardOn(b), "Cottage"), H.takeAway(cardOn(c), "old")]);
  assert.notEqual(x, y); assert.deepEqual(ha.data.sg_hus_lista.map((h) => h.id).sort(), [x, y].sort()); assert.equal(ha.data.sg_planritning__old, null);
  for (const id of [x, y]) assert.ok(ha.data["sg_planritning__" + id].wallList?.length || Object.keys(ha.data["sg_planritning__" + id]).length > 2, id);
  const off = await screen(ha, { before: (m) => { if (m.type === "windowlit/read" && m.key === "sg_hus_lista") throw 3; } }), list = copy(ha.data.sg_hus_lista);
  await assert.rejects(H.create(cardOn(off), "Third")); assert.deepEqual(ha.data.sg_hus_lista, list, "a list that could not be read is never written over");
  ha.data.sg_hus_lista = Array.from({ length: H.MAX }, (_, i) => ({ id: "h" + i, nameLabel: "H" })); await assert.rejects(H.create(cardOn(a), "Nine"), /At most/);
});
test("two screens set the guide value of a room each", async () => {
  const { LightLevel } = await import(new URL("fn/light-level.js", W).href), ha = new Ha({ sg_riktvarden: { r9: 50 } }), said = [];
  const on = (s, room) => { const m = Object.create(LightLevel.prototype); Object.assign(m, { k: cardOn(s), own: { r9: 50 }, _rvRoom: room, box: { querySelector: () => ({ focus() {} }) }, _pressText: (t) => said.push(t), _rvShow() {}, modified() {}, _cardName: (n) => n }); return m; };
  const a = await screen(ha), b = await screen(ha), kitchen = on(a, { id: "r1", nameLabel: "Kitchen" }), bath = on(b, { id: "r2", nameLabel: "Bathroom" });
  const saves = () => said.filter((t) => /^(Saved|Could not)/.test(t)).length;
  kitchen._rvStep("rv+"); bath._rvStep("rv-"); await until(() => saves() === 2); const v = ha.data.sg_riktvarden;
  assert.deepEqual(Object.keys(v).sort(), ["r1", "r2", "r9"]); assert.equal(v.r9, 50); assert.equal(kitchen.own.r1, v.r1); assert.equal(said.filter((t) => /^Saved/.test(t)).length, 2);
  kitchen._rvStep("rv0"); await until(() => saves() === 3); assert.deepEqual(Object.keys(ha.data.sg_riktvarden).sort(), ["r2", "r9"]);
});
test("two screens give a device each a room", async () => {
  const R = await import(new URL("fn/device-rooms.js", W).href), ha = new Ha({ sg_omraden: { deviceList: { d9: "hall" }, keep: 1 } }), rooms = [{ id: "kitchen", nameLabel: "Kitchen" }];
  const on = (s, pick) => { const said = [], devices = Object.fromEntries(["d1", "d2"].map((id) => [id, { id, name: id }])); s.hass.mqtt = true; s.hass.devices = devices;
    const card = cardOn(s, { _room: rooms, _twinHelp: () => ({ esc: String }), shadowRoot: { querySelectorAll: () => [{ dataset: { nr: String(["d1", "d2"].indexOf(pick)) }, value: "kitchen" }] } }), dlg = { content: async (t) => { said.push(t); return "read"; }, close() {} }; card._tvDialog = dlg; return { said, run: () => R.show(card, null, { openUpDialog: () => dlg }) }; };
  const a = on(await screen(ha), "d1"), b = on(await screen(ha), "d2"); await Promise.all([a.run(), b.run()]);
  assert.deepEqual(ha.data.sg_omraden, { deviceList: { d9: "hall", d1: "kitchen", d2: "kitchen" }, room: { kitchen: { nameLabel: "Kitchen" } }, keep: 1 }); for (const x of [a, b]) assert.match(x.said.at(-1), /saved for all screens/);
});

// ---------- changes that are made again after a conflict ----------
/** Another screen writes once, just before the first save of key. */
const meets = (ha, key, put) => { let once = true; return (m) => { if (once && m.type === "windowlit/write" && m.key === key) { once = false; put(); } }; };
test("a string that goes with a thing is counted right, and goes along, also when another screen saves in between", async () => {
  const { Methods } = await import(new URL("fn/string-lights.js", W).href), at = (x) => [x, 0, { form: { d: [[[x, 2, 0], [x + 0.2, 2, 0]]], cc: 1, s: 0, f: "own" }, p: [[x, 2, 0], [x + 0.2, 2, 0]] }], key = "sg_utelampor_pos";
  const ha = new Ha({ [key]: { "light.s": at(0) } }), s = await screen(ha, { before: meets(ha, key, () => ha.put(key, { "light.s": at(0), "light.t": at(0.1) })) }), k = Object.assign(Object.create(Methods.prototype), cardOn(s), { _slingGoes: () => true });
  const already = new Set(), n = await k._slingCarry({ b: 4, d: 4, h: 3 }, { x: 0, z: 0, y: 0, aimDir: 0 }, { x: 10, z: 0, y: 0, aimDir: 0 }, (id) => !already.has(id) && !!already.add(id));
  assert.equal(n, 2); for (const id of ["light.s", "light.t"]) assert.ok(ha.data[key][id][0] > 9, id); assert.equal(ha.conflicts, 1);
});
test("a proposal that was changed on another screen in between is kept beside ours, and it is told", async () => {
  const X = await import(new URL("fn/extension.js", W).href), deck = (x) => ({ type: "deck", x, z: 8, angle: 90, width: 4, depth: 3, height: 0.4, rail: { height: 0.9, sides: ["front"] }, stairs: null }), P = (x) => ({ id: "a1", nameLabel: "P", house: "#", parts: [deck(x)] });
  const ha = new Ha({ [X.STORE]: { v: 1, list: [P(1)], gone: [] } }), put = (...l) => ha.put(X.STORE, { v: 1, list: l, gone: [] }); let n = 0;
  const s = await screen(ha, { before: (m) => { if (m.type === "windowlit/write" && m.key === X.STORE && ++n < 3) put(P(1 + n)); } });
  const base = JSON.stringify(X.normProposal(P(1))), r = await X.saveProposal(cardOn(s), P(9), base);
  assert.equal(r.copy, true); assert.equal(ha.data[X.STORE].list.length, 2); assert.deepEqual(ha.data[X.STORE].list.map((p) => p.parts[0].x), [3, 9]); assert.equal(ha.data[X.STORE].list[1].id, r.row.id);
  n = 0; ha.put(X.STORE, { v: 1, list: [P(1)], gone: [] }); const t = await screen(ha, { before: (m) => { if (m.type === "windowlit/write" && m.key === X.STORE && ++n < 3) put(P(n === 1 ? 5 : 1)); } });
  const q = await X.saveProposal(cardOn(t), P(9), base); assert.equal(q.copy, false); assert.equal(q.row.id, "a1"); assert.deepEqual(ha.data[X.STORE].list.map((p) => p.parts[0].x), [9], "the other screen took its change back: no copy is needed");
});
test("a draft that was changed on another screen is told, also when that was seen in a try that did not count", async () => {
  const { default: Plan } = await import(new URL("fn/planning.js", W).href), draft = (n, id = "u1") => ({ id, nameLabel: "Deck", move: {}, freshOnes: [{ id: "f", type: "sofa", nameLabel: "", x: n, z: 0, y: 0, b: 1, d: 1, h: 1, rotation: 0 }] }), key = "sg_utkast", all = (...d) => ({ v: 1, active: "u1", draft: d });
  const ha = new Ha({ [key]: all(draft(0)) }); let n = 0; const s = await screen(ha, { before: (m) => { if (m.type === "windowlit/write" && m.key === key && ++n < 3) ha.put(key, all(draft(5))); } });
  const m = Object.assign(Object.create(Plan), { U: all(draft(9)), deleted: new Set(), base: new Map() }); m.baseAssign(all(draft(0)));
  assert.match(await m.writeDraft(cardOn(s)), /other screen/); assert.equal(ha.conflicts, 2); assert.deepEqual(ha.data[key].draft.map((u) => u.freshOnes[0].x), [9, 5], "both are saved");
});
test("the things on a piece of furniture are counted and moved right when another screen saves in between, and never twice", async () => {
  const { default: F } = await import(new URL("fn/furnish-module.js", W).href), key = "sg_enheter_pos";
  const data = { object: [{ n: "table", d: [{ m: 0, p: [0, 0, 0, 200, 0, 0, 200, 80, 100, 0, 80, 100], i: [0, 1, 2, 0, 2, 3] }] }], furnishings: { table: ["table"] } };
  const ha = new Ha({ [key]: { "sensor.a": [1, 0.5] } }), s = await screen(ha, { before: meets(ha, key, () => ha.put(key, { "sensor.a": [1, 0.5], "sensor.b": [0.5, 0.5], "sensor.far": [9, 9] })) });
  const m = Object.assign(Object.create(F), { k: cardOn(s, { _data: data }) }), from = { x: 1, z: 0.5, y: 0, aimDir: 0 }, to = { x: 6, z: 0.5, y: 0, aimDir: 0 }, already = new Set();
  const r = await m.followWith("table", from, to, already); assert.deepEqual(r, { count: 2, error: [] }); assert.deepEqual(ha.data[key], { "sensor.a": [6, 0.5], "sensor.b": [5.5, 0.5], "sensor.far": [9, 9] });
  assert.equal((await m.followWith("table", to, { ...to, x: 8 }, already)).count, 0, "a thing on two pieces of furniture goes with the first");
});
test("Undo of a list puts back a plant with an old Swedish word in it, and a list whose places could not be saved goes on when Save is pressed again", async () => {
  const start = PLANTS(), ha = new Ha(copy(start)), list = { plants: [{ id: "V001", nameLabel: "List", place: "ute", other: "hus" }, { id: "V004", nameLabel: "New", place: "ute" }], positions: { V001: [7, 7] }, replaces: ["V001"] };
  let stop = true; const a = await garden(ha, { before: (m) => { if (stop && m.type === "windowlit/write" && m.key === "sg_vaxt_pos") refuse("not_saved"); } });
  await assert.rejects(a.D.saveList(a.hass, list), { code: "not_saved" }); stop = false; const before = await a.D.saveList(a.hass, list);
  assert.equal(Object.keys(ha.data.sg_vaxter.plants).length, 4); assert.deepEqual(await a.D.undoList(a.hass, before), []); assert.deepEqual(ha.data, start);
});

// ---------- the drawing: version A is open on the tablet while B is drawn on the phone ----------
/** A home with a saved drawing, A, where devices are linked in every way a drawing can: a door, a window, a string of lights, a tree and the areas of the rooms. Lamps, symbols and furniture stand in it. */
async function drawnHome() {
  if (!globalThis.document?.createElement) delete globalThis.document;   // an earlier test made one that can only listen
  const { open, planForm } = await import("./web-home-file.mjs"), { planToStorage } = await import(new URL("fn/planbuild-format.js", W).href), sq = (x) => [[x, 0], [x + 4, 0], [x + 4, 3], [x, 3]];
  const A = planToStorage(planForm({ use: true, nameLabel: "A", wallList: sq(0).map((a, i, p) => ({ id: "w" + i, a, b: p[(i + 1) % 4], t: 0.15, storey: 0 })), room: [{ id: "r1", nameLabel: "Kitchen", area_id: "kitchen", p: sq(0), storey: 0 }],
    openings: [{ id: "o1", wall: "w0", type: "door", pos: 2, width: 0.9, height: 2.1, ent: "binary_sensor.front_door" }, { id: "o2", wall: "w2", type: "windowPane", pos: 2, width: 1, height: 1.2, sill: 0.9, ent: "binary_sensor.kitchen_window" }],
    lines: [{ id: "l1", sort: "lightString", p: [[0, 5], [4, 5]], ent: "light.string" }], tree: [{ id: "t1", x: 6, z: 6, species: "birch", ent: "light.tree" }] }));
  const ha = new Ha({ sg_planritning: A, [LAMPS]: { "light.kitchen": [1, 1, 2] }, sg_enheter_pos: { "sensor.kitchen": [2, 1] }, sg_foremal: { fm_lamp00001: { type: "floorLamp", nameLabel: "Lamp", x: 1, z: 1, y: 0.04, aimDir: 0, m: [35, 35, 150], f: ["#888888", "#777777"], light: "light.floor" } } }), start = copy(ha.data);
  const tool = async (name) => { const s = await screen(ha, { name }), t = await open(Object.assign(s.hass, { config: {}, states: {}, areas: { kitchen: { area_id: "kitchen", name: "Kitchen" } }, language: "en" })); t.k._data = { drawn: true }; t.example = () => false; return { s, t }; };
  const button = () => ({ setAttribute() {}, removeAttribute() {}, classList: { add() {}, remove() {}, toggle() {} }, style: {}, dataset: {} });
  const drawB = (t) => { t.before(); t.plan.nameLabel = "B"; t.plan.openings = t.plan.openings.filter((o) => o.id !== "o1"); t.plan.openings[0].ent = "binary_sensor.other"; t.plan.room[0].area_id = "hall"; t.plan.lines = []; t.plan.tree[0].ent = null; t.after(""); };
  const drawing = () => Object.fromEntries(Object.entries(ha.data).filter(([k]) => k in start)), ents = (p) => (JSON.stringify(p).match(/"(?:binary_sensor|light|sensor)\.[a-z_]+"/g) || []).sort();
  return { ha, start, tool, button, drawB, drawing, ents };
}
test("B is drawn on the phone and then closed without saving: A is untouched on the tablet, letter for letter, and there is no point to restore", async () => {
  const { ha, start, tool, drawB, drawing } = await drawnHome(), tablet = await tool("Tablet"), phone = await tool("Phone"), n = ha.writes; drawB(phone.t); assert.equal(phone.t.changed(), true); await phone.t.close(); assert.equal(phone.t.dlg.open, false);
  assert.equal(ha.writes, n); assert.equal(JSON.stringify(drawing()), JSON.stringify(start)); assert.equal((await points(tablet.s)).length, 0); assert.equal(tablet.t.cannon(tablet.t.plan), tablet.t.base);
});
test("B is saved on the phone while A is open on the tablet: A is restored with the same devices, and the tablet goes on with it as if nothing had happened", async () => {
  const { ha, start, tool, button, drawB, drawing, ents } = await drawnHome(), tablet = await tool("Tablet"), phone = await tool("Phone"); assert.equal(ents(start.sg_planritning).length, 4);
  drawB(phone.t); await phone.t.save(button()); assert.equal(ha.data.sg_planritning.nameLabel ?? ha.data.sg_planritning.name, "B"); assert.deepEqual(ents(ha.data.sg_planritning), ['"binary_sensor.other"']);
  const p = (await points(tablet.s)).filter((x) => x.keyName === "sg_planritning"); assert.equal(p.length, 1); await tablet.s.L.restorePoint(tablet.s.source, p[0], { display: "Tablet" });
  assert.equal(JSON.stringify(drawing()), JSON.stringify(start), "the drawing, the lamps, the symbols and the furniture, letter for letter"); assert.deepEqual(ents(ha.data.sg_planritning), ents(start.sg_planritning));
  tablet.t.before(); tablet.t.plan.nameLabel = "A2"; tablet.t.after(""); await tablet.t.save(button()); assert.equal(tablet.t.other, null, "no question about another screen"); assert.deepEqual(ents(ha.data.sg_planritning), ents(start.sg_planritning));
});
test("A is restored on the tablet while B is still being drawn from another version: B is asked about, and A stays when B is closed", async () => {
  const { ha, start, tool, button, drawB, drawing } = await drawnHome(), first = await tool("Phone"); first.t.before(); first.t.plan.wallList[0].t = 0.3; first.t.after(""); await first.t.save(button());
  const phone = await tool("Phone"), tablet = await tool("Tablet"); drawB(phone.t); const [p] = (await points(tablet.s)).filter((x) => x.keyName === "sg_planritning"); await tablet.s.L.restorePoint(tablet.s.source, p, { display: "Tablet" }); assert.equal(JSON.stringify(drawing()), JSON.stringify(start));
  await phone.t.save(button()); assert.ok(phone.t.other, "changed on another screen"); assert.equal(phone.t.dlg.open, true); assert.equal(JSON.stringify(drawing()), JSON.stringify(start), "nothing is written over"); await phone.t.close(); assert.equal(JSON.stringify(drawing()), JSON.stringify(start));
  await tablet.s.L.restorePoint(tablet.s.source, (await points(tablet.s))[0], { display: "Tablet" }); assert.notEqual(JSON.stringify(drawing()), JSON.stringify(start), "and the way back is there too");
});
