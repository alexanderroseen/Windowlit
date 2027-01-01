// The twin file has room for the whole home: everything that can be saved comes out in it and goes in again, and a fault in the file never touches anything else.
import test from "node:test";
import assert from "node:assert/strict";
import { ALL, EVENTS, P, PLANTS, S, T, at, copy, full, home } from "./twin-home.mjs";
const same = (t) => { const { created, ...rest } = t; return JSON.stringify(rest); }, file = (storage, more = {}) => JSON.stringify({ format: "sg-twin", version: 3, storage, ...more });
const parts = (storage, present = {}, card = { _isItems: () => true }) => Object.fromEntries(T.verify(file(storage), present, card).parts.map((p) => [p.keyName, p]));

test("every part of a home has a rule for the twin file: a new key needs a row in fn/home-parts.js", () => {
  for (const key of S.HOUSE_KEYS) assert.ok(P.PARTS[key]?.read && P.PARTS[key]?.put, `${key} is kept for the house but has no row in PARTS in fn/home-parts.js, so a twin file with it could not be loaded again`);
  assert.deepEqual(Object.keys(P.PARTS).filter((k) => !ALL.includes(k)), []); const h = full();
  for (const key of ALL) assert.ok(h[key] && Object.keys(h[key]).length, `${key} has nothing in it in tests/twin-home.mjs, so the way out and in is not tried`);
});
for (const which of [0, 1]) test(`a home with something in every part goes out, into an empty home and out again, letter for letter (${which + 1})`, async () => {
  const start = full(which), a = home(start), first = await a.out(); for (const k of ALL) assert.deepEqual(first.storage[k], start[k], k + " in the file");
  const b = home(), said = await b.load(JSON.stringify(first)); assert.doesNotMatch(said, /skipped|Not loaded|in part|Could not/, said);
  for (const k of ALL) assert.equal(JSON.stringify(b.data[k]), JSON.stringify(start[k]), k); assert.equal(same(await b.out()), same(first)); assert.ok(b.built);
  const again = await b.load(JSON.stringify(first)); assert.match(again, /Nothing to change/);
});
test("a file goes into a home that has its own things: what both have comes from the file, and the rest stays", async () => {
  const A = full(0), B = full(1), h = home(B, { items: () => true }); await h.load(JSON.stringify(await home(A).out())); const D = h.data;
  assert.deepEqual(D.sg_lampor_pos, { "light.kitchen": [1, 1], "light.own2": [3, 4], "light.own1": [3, 4] }); assert.deepEqual(Object.keys(D.sg_ytor.surfaces).sort(), ["facade", "golv:r1", "golv:r2"]); assert.deepEqual(Object.keys(D.sg_kameror.cameras).sort(), ["own1", "own2", "porch"]); assert.deepEqual(D.sg_kameror.hiddenOnes, ["old2", "old1"]);
  assert.deepEqual(Object.keys(D.sg_omraden.room).sort(), ["hall", "r1", "r2"]); assert.equal(D.sg_omraden.room.hall.nameLabel, "Hall 1"); assert.deepEqual(D.sg_varme.log.map((x) => x.text), ["Turned down 1", "Turned down 2"]); assert.deepEqual(D.sg_varme.heat, { kitchen: "floor", r2: "element", r1: "element" });
  assert.deepEqual(D.sg_nat_pos._manual.map((x) => x.nameLabel), ["Switch 1", "Box", "Box"]); assert.deepEqual(D.sg_home_binder.records.map((r) => [r.id, r.paintCode]), [["kitchen", "NCS S 0501"], ["own2", undefined], ["own1", undefined]]); assert.deepEqual(Object.keys(D[PLANTS].plants).sort(), ["V001", "V002", "V011", "V012"]);
  assert.deepEqual(D.sg_planritning, A.sg_planritning); assert.deepEqual(D.sg_buss, A.sg_buss); assert.deepEqual(Object.keys(D.sg_drawing_names).sort(), ["d1", "d2"]);
});
test("nothing is changed before somebody has said yes, and an empty part says nothing", async () => {
  const B = full(1), h = home(B); await h.load(JSON.stringify(await home(full(0)).out()), { answer: "cancel" }); assert.deepEqual(h.data, B);
  const empty = Object.fromEntries(ALL.map((k) => [k, {}])); assert.match(await h.load(file(empty)), /no parts the card recognises/); assert.deepEqual(h.data, B, "an empty drawing never takes the place of a drawing");
});

test("older files: what was skipped before is read, with the names of then", async () => {
  const p = parts({ sg_vrid: { "vaxt:V001": 45, "nat:ap1": 90 }, sg_las: { "vaxt:V001": { t: 1 } }, sg_namn: { "rum:g1": "Upstairs", "rumdel:r1": "The nook" }, sg_enheter_koppling: { "sensor.a": "fm_mine1" }, sg_foremal: { fm_mine1: full().sg_foremal.fm_shared1 } }, {}, { _isItems: () => false });
  assert.deepEqual({ ...p.sg_vrid.validOnes }, { "plantItem:V001": 45, "network:ap1": 90 }); for (const k in p) assert.equal(p[k].invalid, 0, k + [...p[k].reasons]);
  // Before 15 December 2026 the parts were saved with Swedish words. The file is read the same way as the home itself is.
  const { translateData } = await at("fn/field-names.js"), old = { format: "sg-twin", version: 2, lagring: { sg_dolda: { "lamp:light.a": { namn: "Lampan" } }, sg_omraden: { rum: { hall: { namn: "Hallen" } }, enheter: { "0x1": "hall" } }, sg_varme: { varme: { hall: "golv" } }, sg_kameror: { kameror: { porch: { hojd: 2.5 } } } } };
  const now = translateData(copy(old)), r = T.verify(JSON.stringify(old), {}, null); assert.ok(!r.error, r.error); for (const q of r.parts) { assert.equal(q.invalid, 0, q.keyName + " " + [...q.reasons]); assert.ok(q.freshOnes, q.keyName); assert.deepEqual({ ...q.validOnes }, now.storage[q.keyName]); }
  // A turn and a lock that were saved under the name of then do not come back beside the new one.
  const h = home({ sg_vrid: { "vaxt:V001": 10, "zb:0x1": 5 } }); await h.load(file({ sg_vrid: { "plantItem:V001": 45 } })); assert.deepEqual(h.data.sg_vrid, { "zb:0x1": 5, "plantItem:V001": 45 });
});

test("a damaged file, a file from a newer version and one above 5 MB change nothing and say why", async () => {
  const B = full(1), text = JSON.stringify(await home(full(0)).out()), h = home(B), tries = [[text.slice(0, -40), /not a JSON file/], ["[]", /not a twin file/], ["null", /not a twin file/], [text.replace('"sg-twin"', '"other"'), /format/], [text.replace(/"version":3/, '"version":4'), /version 4.*Refresh the card first/],
    [text.replace(/"version":3/, '"version":"3"'), /no valid version/], [JSON.stringify({ format: "sg-twin", version: 3 }), /nothing to load/], [JSON.stringify({ format: "sg-twin", version: 3, storage: [] }), /nothing to load/]];
  for (const [t, why] of tries) { assert.match(await h.load(t), why); assert.deepEqual(h.data, B); }
  assert.match(await h.load(text, { size: T.MAX_SWAP + 1 }), /too large/); assert.deepEqual(h.data, B); assert.match(await h.load(text, { size: T.MAX_SWAP }), /Loaded:/, "5 MB exactly can be loaded");
});
test("a part from a newer Windowlit, and a part that is something else, are named and leave the rest alone", async () => {
  const h = home(full(1), { items: () => true }), said = await h.load(file({ sg_new_thing: { a: 1 }, sg_buss: [], sg_home_binder: { schema: 2, records: [] }, sg_lampor_pos: { "light.kitchen": [7, 7], "light.bad": "x" }, sg_riktvarden: null })); const want = full(1); want.sg_lampor_pos["light.kitchen"] = [7, 7];
  assert.match(said, /Unknown parts are skipped: sg_new_thing/); assert.match(said, /Not loaded:[^]*light\.bad/); assert.match(said, /kind that is not known here\)</); const { sg_aterstallning, ...now } = h.data; assert.deepEqual(now, want);
});
test("the home's own binder from a newer Windowlit is never written over", async () => {
  const newer = { schema: 2, records: [], more: 1 }, h = home({ sg_home_binder: newer }); assert.match(await h.load(file({ sg_home_binder: full().sg_home_binder })), /left as it is/); assert.deepEqual(h.data, { sg_home_binder: newer });
});
test("devices that are not here any more: their places are kept, they are named, and nothing else is changed", async () => {
  const states = { "light.kitchen": { state: "on", attributes: {} } }, h = home({ sg_lampor_pos: { "light.hall": [5, 5] } }, { states }); h.card._data.zigbee = null;
  const said = await h.load(file({ sg_lampor_pos: { "light.kitchen": [1, 1], "light.gone": [2, 2] }, sg_enheter_koppling: { "sensor.x": "not_a_thing" } })); assert.match(said, /not in this home now: 1 \(light\.gone\)/); assert.match(said, /the item does not exist in the model[^<]*sensor\.x/);
  assert.deepEqual(h.data.sg_lampor_pos, { "light.hall": [5, 5], "light.kitchen": [1, 1], "light.gone": [2, 2] }); assert.equal(h.data.sg_enheter_koppling, undefined);
});
test("a drawing that has lost something never takes the place of a whole one, and an empty home gets what could be read", async () => {
  const bad = copy(full(0).sg_planritning), B = full(1); (bad.walls || bad.vaggar || bad.wallList)[0].a = "x"; const h = home(B); assert.match(await h.load(file({ sg_planritning: bad })), /damaged in the file/); assert.deepEqual(h.data, B);
  const e = home(); assert.match(await e.load(file({ sg_planritning: bad })), /could only be read in part/); assert.ok(e.data.sg_planritning);
});
test("one damaged entry among whole ones: the home keeps its own, and the whole ones are loaded", async () => {
  const B = full(1), bad = copy(full(0).sg_ytor), cams = copy(full(0).sg_kameror); bad.surfaces.facade.scale = "junk"; cams.cameras.porch.fov = "wide"; const h = home(B), said = await h.load(file({ sg_ytor: bad, sg_kameror: cams }));
  assert.deepEqual(h.data.sg_ytor.surfaces, { ...B.sg_ytor.surfaces, "golv:r1": bad.surfaces["golv:r1"] }); assert.deepEqual(h.data.sg_kameror.cameras, { ...B.sg_kameror.cameras, own1: cams.cameras.own1 }); assert.match(said, /Not loaded:[^]*damaged in the file, so the one here stays\): facade/);
});
test("a part that cannot be saved is said, and the others are loaded", async () => {
  const h = home(full(1), { fails: (k) => k === "sg_buss" }), said = await h.load(JSON.stringify(await home(full(0)).out())); assert.match(said, /Could not write: Bus route/); assert.deepEqual(h.data.sg_buss, full(1).sg_buss); assert.deepEqual(h.data.sg_plant_months, { earlier: 1 });
});

/** Numbers that look random and are the same every time for the same seed. */
const numbers = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const JUNK = [null, "junk", "", -1e9, 1e300, true, [], {}, [1, 2, 3], { a: 1 }, "__proto__", "<b>x</b>", "x".repeat(500)];
/** Does something wrong at one place in the storage of the file. Gives back the part it is in. */
function fault(storage, r) {
  const pick = (l) => l[Math.floor(r() * l.length)], key = pick(ALL); let box = storage, k = key;
  while (r() < 0.85 && box[k] && typeof box[k] === "object" && Object.keys(box[k]).length) { box = box[k]; k = pick(Object.keys(box)); }
  const how = r(); if (how < 0.6) box[k] = copy(pick(JUNK)); else if (how < 0.8) { if (Array.isArray(box)) box.splice(+k, 1); else delete box[k]; } else if (box !== storage && !Array.isArray(box)) { const x = box[k]; delete box[k]; Object.defineProperty(box, pick(["x", "__proto__", k + "x", ""]), { value: x, enumerable: true, configurable: true, writable: true }); } else box[k] = copy(pick(JUNK));
  return key;
}
const units = (key, v) => new Map(v && Object.keys(v).length ? P.PARTS[key].read(v, { items: () => true, now: {} }).map((u) => [u.at.join("|"), JSON.stringify(u.x)]) : []);
test("500 random faults in the file: only the entry with the fault can be different, and the home is never left with something that cannot be read", async () => {
  // Every fault goes through the reading and the merging that the loading uses, and every 25th through the whole loading with its box, its saves and its restore point.
  const B = full(1), good = JSON.parse(JSON.stringify(await home(full(0)).out())), card = { _isItems: () => true }, clean = {}, before = {}, want = {}; let skipped = 0, alike = 0, pages = 0; const hit = new Set();
  for (const p of T.verify(JSON.stringify(good), B, card).parts) clean[p.keyName] = JSON.stringify(P.merged(p, copy(B[p.keyName]))); for (const k of ALL) { before[k] = units(k, B[k]); want[k] = units(k, JSON.parse(clean[k])); }
  for (let seed = 1; seed <= 500; seed++) {
    const t = copy(good), key = fault(t.storage, numbers(seed)), why = `seed ${seed}, ${key}`, text = JSON.stringify(t); hit.add(key); const res = T.verify(text, B, card); assert.ok(!res.error, why); let mine = B[key];
    for (const p of res.parts) { const x = P.merged(p, copy(B[p.keyName])); if (p.keyName === key) { mine = x; if (p.invalid) skipped++; } else assert.equal(JSON.stringify(x), clean[p.keyName], `${why}: ${p.keyName} is another part`); }
    const now = units(key, mine); let other = 0; for (const [at, x] of now) { assert.notEqual(x, undefined, `${why}: ${at} cannot be read`); if (x !== want[key].get(at) && x !== before[key].get(at)) other++; }
    for (const at of before[key].keys()) assert.ok(now.has(at), `${why}: ${at} of the home is gone`); assert.ok(other <= 1, `${why}: ${other} entries are neither as in the file nor as in the home`); if (JSON.stringify(mine) === clean[key]) alike++;
    if (seed % 25) continue; pages++; const h = home(B, { items: () => true }), said = await h.load(text); assert.match(said, /Loaded:/, why);
    for (const k of ALL) assert.equal(JSON.stringify(h.data[k]), k === key ? JSON.stringify(mine) : clean[k], `${why}: ${k} after the whole loading`); if (res.parts.some((p) => p.invalid)) assert.match(said, /Not loaded:/, why);
  }
  assert.equal(pages, 20); assert.equal(hit.size, ALL.length, "every part has had a fault"); assert.ok(skipped > 150, `${skipped} were skipped and told`); assert.ok(alike < 100, `${alike} faults made no difference`);
});
test("500 random faults in the text of the file: it is refused, or what the home has is still there", async () => {
  const B = full(1), text = JSON.stringify(await home(full(0)).out()), from = text.indexOf('"storage"'), r = numbers(7); let refused = 0;
  for (let i = 0; i < 500; i++) {
    const p = from + Math.floor(r() * (text.length - from)), how = r(), t = how < 0.4 ? text.slice(0, p) + String.fromCharCode(33 + Math.floor(r() * 90)) + text.slice(p + 1) : how < 0.7 ? text.slice(0, p) + text.slice(p + 1 + Math.floor(r() * 30)) : text.slice(0, p);
    const res = T.verify(t, B, { _isItems: () => true }); if (res.error) { refused++; continue; }
    for (const part of res.parts) { const now = units(part.keyName, P.merged(part, copy(B[part.keyName]))); for (const at of units(part.keyName, B[part.keyName]).keys()) assert.ok(now.has(at) && now.get(at) !== undefined, `${i}: ${part.keyName} ${at}`); }
  }
  assert.ok(refused > 250 && refused < 500, String(refused));
});

test("what is not in the file is said when it is downloaded, and that the binder is in it", async () => {
  const h = home({ ...full(), sg_hus_lista: [{ id: "cottage", nameLabel: "The cottage" }] }), { html, name } = await h.download(); assert.match(name, /^twin-.*\.json$/);
  for (const w of [/Pictures in the media folder of Home Assistant: 2\./, /inside of the walls is in the file: 2\./, /each screen/, /Drafts in Design/, /other houses/, /plant list is in the file: 2\./, /home binder is in the file[^<]*: 2\./, /people you trust/]) assert.match(html, w); assert.doesNotMatch(html, /3D models|larger than/);
  const bare = (await home().download()).html; assert.doesNotMatch(bare, /Pictures|binder|other houses|plant list|walls/); assert.match(bare, /Not in the file:/);
});
test("the plant list of the home's own file comes along, and is not lost when another list is loaded", async () => {
  const own = { plants: [{ id: "V001", type: "Plum", nameLabel: "From the file" }] }, was = globalThis.fetch; globalThis.fetch = async () => ({ ok: true, json: async () => copy(own) });
  try {
    const h = home({}, { files: { "plants.json": "k" } }), t = await h.out(); assert.deepEqual(t.storage[PLANTS], { version: 1, plants: { V001: { type: "Plum", nameLabel: "From the file" } } });
    await h.load(file({ [PLANTS]: { version: 1, plants: { V005: { type: "Oak" } } } })); assert.deepEqual(Object.keys(h.data[PLANTS].plants), ["V001", "V005"]);
    globalThis.fetch = async () => ({ ok: false }); await assert.rejects(home({}, { files: { "plants.json": "k" } }).out(), /could not read plants/);
  } finally { globalThis.fetch = was; }
});
test("the plant list has room in the file, and a file above 5 MB is made smaller before anything is left out", () => {
  const plant = (i) => ({ category: "Perennials", type: "Peony", nameLabel: "Peony by the wall " + i, latin: "Paeonia lactiflora", place: "South wall", goodToKnow: "Leave the stems until spring. ".repeat(3), other: "", planted: "2019", heightCm: "80", widthCm: "60", changed: "2026-05-01 10:00" }), plants = (n) => Object.fromEntries(Array.from({ length: n }, (_, i) => ["V" + String(i + 1).padStart(3, "0"), plant(i)]));
  const t = (n, more = {}) => ({ format: "sg-twin", version: 3, room: [], items: [], tree: [], entityList: Array(more.n || 0).fill({ entity_id: "light.kitchen", nameLabel: "Kitchen" }), storage: { ...full(), sg_namn: more.names || {}, [PLANTS]: { version: 1, plants: plants(n) } } });
  const many = T.fileText(t(1200)); assert.deepEqual([many.left, many.large], [[], undefined]); assert.ok(many.text.length < T.MAX_SWAP / 5, "1 200 plants, about what one key can hold, take " + many.text.length);
  const derived = T.fileText(t(1200, { n: 100000 })); assert.deepEqual(derived.left, []); assert.ok(!("entityList" in JSON.parse(derived.text))); assert.equal(Object.keys(JSON.parse(derived.text).storage[PLANTS].plants).length, 1200);
  const names = { "trad:x": "y".repeat(T.MAX_SWAP - 300000) }, less = T.fileText(t(1200, { names })); assert.deepEqual([less.left, less.large], [[PLANTS], false]); assert.ok(new Blob([less.text]).size <= T.MAX_SWAP); assert.equal(T.fileText(t(1, { names: { "trad:x": "y".repeat(T.MAX_SWAP) } })).large, true);
});
test("all that is written from a file can be undone, except the plant list, and that is said", async () => {
  const B = full(1), h = home(B, { items: () => true }), said = await h.load(JSON.stringify(await home(full(0)).out())); assert.match(said, /plant list is not in Undo changes/);
  const v = await S.readPoints(h.source); assert.equal(v.points.length, 1); assert.deepEqual(v.points[0].parts.map((p) => p.keyName).sort(), [...S.HOUSE_KEYS, EVENTS].sort()); await S.restorePoint(h.source, v.points[0]); for (const k of [...S.HOUSE_KEYS, EVENTS]) assert.deepEqual(h.data[k], B[k], k);
});
test("a bus route that is drawn or removed can be undone, as every other part", async () => {
  const B = await at("fn/bus-draw.js"), h = home({ sg_buss: full().sg_buss }), press = async (act, p) => { globalThis.document = { addEventListener() {}, removeEventListener() {} }; const mod = { k: Object.assign(h.card, { _scen: { add() {} }, _drawNow() {} }), text() {}, assign() {} }; B.begin(mod); await mod.drawing.seen; if (p) { mod.drawing.p = p; mod.drawing.hold = 1; } await B.click(mod, act); };
  await press("rit-bort"); assert.equal(h.data.sg_buss, null); let v = await S.readPoints(h.source); assert.deepEqual(v.points.map((p) => p.keyName), ["sg_buss"]); await S.restorePoint(h.source, v.points[0]); assert.deepEqual(h.data.sg_buss, full().sg_buss);
  await press("rit-spara", [[0, 0], [5, 5]]); assert.deepEqual(h.data.sg_buss.route, [[0, 0], [5, 5]]); v = await S.readPoints(h.source); await S.restorePoint(h.source, v.points[0]); assert.deepEqual(h.data.sg_buss, full().sg_buss);
});
test("each part of its own: every change can be undone to the letter", async () => {
  const A = full(0), B = full(1); for (const k of S.HOUSE_KEYS) { const h = home({ [k]: B[k] }); await S.readAndWrite(h.source, k, () => ({ write: copy(A[k]) })); assert.deepEqual(h.data[k], A[k], k); const [p] = (await S.readPoints(h.source)).points; assert.ok(p, k); await S.restorePoint(h.source, p); assert.equal(JSON.stringify(h.data[k]), JSON.stringify(B[k]), k); }
});
test("what is locked and turned holds for plants and network devices, with the names of then too", async () => {
  const L = await at("fn/lock.js"), R = await at("fn/saved-parts.js"); for (const id of ["plantItem:V001", "network:ap1", "vaxt:V001", "nat:ap1", "lamp:light.a", "zb:0x1", "fm:fm_abcd"]) assert.equal(L.validRead(id, { t: 1 }), true, id); assert.notEqual(L.validRead("cat:x", {}), true);
  assert.deepEqual(R.kindsNow({ "vaxt:V001": 1, "plantItem:V001": 2, "nat:a": 3 }), { "plantItem:V001": 2, "network:a": 3 }); for (const id of ["vaxt:V001", "network:ap1", "zb:0x1"]) assert.equal(R.validTurn(id, 90), true); assert.notEqual(R.validTurn("zb:0x1", 400), true);
});
test("the choices of the screensaver that have two names: both are the same, and one that is taken away is gone", async () => {
  const { mirrorParts, otherName } = await at("fn/idle-names.js"), { validIdle } = await at("fn/parts.js"), read = await home({ sg_skarmslackare: { bussfarg: [1, 2, 3], busstext: "BUS", kamera_styr: "automation.film", vila_mangd: "2" } }).source.readOut("sg_skarmslackare"), c = mirrorParts(read);
  assert.deepEqual([c.bussfarg, c.busColor, c.busstext, c.kamera_styr, c.vila_mangd, c.idle_amount], [[1, 2, 3], [1, 2, 3], "BUS", "automation.film", "2", "2"], "the panel asks for the first name, the picture for the other"); for (const [own, other] of [["bussfarg", "busColor"], ["kamera_styr", "camera_control"], ["vila_mangd", "idle_amount"]]) assert.deepEqual([otherName(own), otherName(other)], [other, own]);
  for (const [k, x] of [["vila_weather", "yes"], ["idle_amount", "9"], ["busColor", [1, 2]], ["camera_ent", ["x"]], ["sg", true]]) assert.notEqual(validIdle(k, x), true, k); for (const [k, x] of [["vila_nightFrom", "22"], ["idle_image", "auto"], ["camera_ent", ["camera.a"]], ["vila_gone", true]]) assert.equal(validIdle(k, x), true, k);
});
test("in a home with several houses the file is of the house that is shown, and goes into that one only", async () => {
  const main = full(0), h = home(main), text = JSON.stringify(await h.out()), c = home({ ...main, sg_hus_lista: [{ id: "cottage", nameLabel: "Cottage" }] }, { house: "cottage" }); for (const [k, v] of Object.entries((await c.out()).storage)) assert.deepEqual(v, k === EVENTS ? main[k] : {}, k + ": what shows the camera is chosen once, for all the houses");
  await c.load(text); for (const k of ALL) { assert.deepEqual(c.data[k + "__cottage"], k === EVENTS ? undefined : main[k], k); assert.deepEqual(c.data[k], main[k], k); }
});
