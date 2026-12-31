/* What the drawing tool tells and shows, tried with the tool itself: what Undo and Redo changed, in English and Swedish, the marks where a door hits something, and which measures are guesses. */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { Tool } from "./drawing-promises.mjs";
const W = new URL("../custom_components/windowlit/www/windowlit/", import.meta.url), F = (n) => import(new URL("fn/" + n, W)), L = await F("lang.js"), V = await F("plan-review-view.js"), told = await F("drawer-told.js"), { planForm } = await F("planbuild-format.js"), { normPlan } = await F("planbuild.js"), { default: designer } = await F("drawer.js");
const SV = JSON.parse(fs.readFileSync([new URL("../custom_components/windowlit/lang/sv.json", import.meta.url), new URL("../../lang/sv.json", import.meta.url)].find((f) => fs.existsSync(f)), "utf8")), until = async (f) => { for (let i = 0; i < 1000 && !f(); i++) await new Promise((r) => setTimeout(r, 5)); assert.ok(f(), String(f)); };
/** The catalogue of furniture comes from the files, and the language from sv.json. */
globalThis.fetch = async (u) => { const t = fs.readFileSync(new URL(u), "utf8"); return { ok: true, json: async () => JSON.parse(t), text: async () => t }; };
const blank = () => ({ style: {}, dataset: {}, setAttribute() {}, append() {}, addEventListener() {}, querySelector: () => null, querySelectorAll: () => [], classList: { add() {}, remove() {}, toggle() {} } }); globalThis.document = { createElement: blank, activeElement: null, body: null, addEventListener() {}, removeEventListener() {} };
async function speak(language) {
  const old = globalThis.fetch, h = { language, states: {}, areas: {}, config: {}, connection: {}, callWS: async (m) => (/data_info/.test(m.type) ? { url: "/d/", files: { "lang/sv.json": 1 } } : { language: "auto" }) };
  globalThis.fetch = async () => ({ ok: true, json: async () => SV }); try { await L.options(h); await L.loadLanguage(h); } finally { globalThis.fetch = old; } assert.equal(L.say("Undone."), language === "sv" ? SV["Undone."] : "Undone.");
}

// ---------- Undo and Redo ----------
/** [name, what is told in English, in Swedish, what is done, what is there before] */
const STEPS = [
  ["drag a wall", "wall 5 moved 30 cm", "vägg 5 flyttad 30 cm", (T, w) => { const a = [5, 5], l = T.rt.slideFrom("i1").line; T.finger("choose", a, [a[0] + l.n[0] * 0.15, 5], [5.3, 5]); }],
  ["draw a wall", "wall 8 added", "vägg 8 tillagd", (T) => { T.finger("wall", [1, 2], [3, 2]); }],
  ["write a length", "wall 8 50 cm longer", "vägg 8 50 cm längre", (T) => { T.select("wall", { id: "vx" }); T.field({ vv: "lengthM" }, 2.5); }, (T) => T.rt.plan.wallList.push({ id: "vx", a: [1, 2], b: [3, 2], t: 0.15, storey: 0 })],
  ["remove a wall with its door", "wall 6 removed with a door or window", "vägg 6 borttagen med en dörr eller ett fönster", async (T) => { T.select("wall", { id: "i2" }); await T.press("tabort"); }],
  ["remove a wall with many windows", "wall 3 removed with 2 doors and windows", "vägg 3 borttagen med 2 dörrar och fönster", async (T) => { T.select("wall", { id: "vs" }); await T.press("tabort"); }],
  ["thickness", "the thickness of wall 5 from 10 cm to 15 cm", "tjockleken på vägg 5 från 10 cm till 15 cm", (T) => { T.select("wall", { id: "i1" }); T.field({ vv: "t" }, 15); }],
  ["what it faces", "what wall 5 faces changed", "vad vägg 5 vetter mot ändrat", (T) => { T.select("wall", { id: "i1" }); T.field({ vv: "side" }, "outdoor"); }],
  ["lock", "the length of wall 1 locked", "längden på vägg 1 låst", async (T) => { T.rt.before(); T.rt.plan.wallList[0].locked = true; T.rt.after(""); }],
  ["turn a wall", "the end of wall 8 moved 2.83 m", "änden av vägg 8 flyttad 2,83 m", (T) => { T.select("wall", { id: "vx" }); T.field({ vv: "angle" }, 90); }, (T) => T.rt.plan.wallList.push({ id: "vx", a: [1, 2], b: [3, 2], t: 0.15, storey: 0 })],
  ["drag a corner", "the corner of walls 2 and 3 moved 40 cm", "hörnet mellan vägg 2 och 3 flyttat 40 cm", (T) => { T.finger("choose", [9, 6.4], [9.1, 6.4], [9.4, 6.4]); }],
  ["draw a room", "the room Room 1 added", "rummet Rum 1 tillagt", (T) => { T.finger("room", [11, 1], [14, 4]); }],
  ["name a room", "the room Hall named Library", "rummet Hall döpt till Library", (T) => { T.select("room", { id: "hall" }); T.field({ rv: "nameLabel" }, "Library"); }],
  ["link a room", "the room Hall linked to the area Library", "rummet Hall kopplat till området Library", (T) => { T.select("room", { id: "hall" }); T.field({ rv: "area" }, "a_L"); }],
  ["unlink a room", "the room Bedroom no longer linked to an area", "rummet Bedroom inte längre kopplat till ett område", (T) => { T.select("room", { id: "bedroom" }); T.field({ rv: "area" }, ""); }],
  ["a balcony", "the room Hall made a balcony", "rummet Hall gjort till balkong", (T) => { T.select("room", { id: "hall" }); T.field({ rv: "type" }, "balcony"); }],
  ["remove a room", "the room Hall removed", "rummet Hall borttaget", async (T) => { T.select("room", { id: "hall" }); await T.press("tabort"); }],
  ["ceiling in a room", "the ceiling height in Hall from the building's to 2.20 m", "takhöjden i Hall från husets till 2,20 m", (T) => { T.select("room", { id: "hall" }); T.field({ rv: "ceilHeight" }, 2.2); }],
  ["level of a floor", "the floor level in Hall from 0.00 m to 0.15 m", "golvnivån i Hall från 0,00 m till 0,15 m", (T) => { T.select("room", { id: "hall" }); T.field({ rv: "floor" }, 0.15); }],
  ["corners", "the room Balcony from 5.60 m² to 7.00 m²", "rummet Balcony från 5,60 m² till 7,00 m²", (T) => { T.select("room", { id: "balcony" }); T.field({ rv: "corner" }, "-2; 1\n0; 1\n0; 4,5\n-2; 4,5"); }],
  ["size inside", "wall 2 moved 32 cm", "vägg 2 flyttad 32 cm", (T) => { T.rt.insideFar = "far"; T.select("room", { id: "bedroom" }); T.field({ rv: "width" }, 3.5, "rtib"); }],
  ["add a door", "door to Living room and kitchen was added", "dörr till Vardagsrum och kök lades till", (T) => { T.finger("door", [2, 0]); }],
  ["add a window", "window 3 in Living room and kitchen was added", "fönster 3 i Vardagsrum och kök lades till", (T) => { T.finger("windowPane", [2, 0]); }],
  ["drag a door", "door between Living room and kitchen and Hall was moved 80 cm", "dörr mellan Vardagsrum och kök och Hall flyttades 80 cm", (T) => { T.finger("choose", [5, 1.7], [5, 2], [5, 2.5]); }],
  ["width of a door", "the width of door between Living room and kitchen and Hall from 0.80 m to 0.90 m", "bredden på dörr mellan Vardagsrum och kök och Hall från 0,80 m till 0,90 m", (T) => { T.select("opening", { id: "d1" }); T.field({ ov: "width" }, 0.9); }],
  ["height of a window", "the height of window 1 in Living room and kitchen from 1.20 m to 1.00 m", "höjden på fönster 1 i Vardagsrum och kök från 1,20 m till 1,00 m", (T) => { T.select("opening", { id: "f1" }); T.field({ ov: "height" }, 1); }],
  ["sill of a window", "the sill of window 1 in Living room and kitchen from 0.90 m to 0.60 m", "bröstningen på fönster 1 i Vardagsrum och kök från 0,90 m till 0,60 m", (T) => { T.select("opening", { id: "f1" }); T.field({ ov: "sill" }, 0.6); }],
  ["type of a door", "door between Living room and kitchen and Hall became sliding door", "dörr mellan Vardagsrum och kök och Hall blev skjutdörr", (T) => { T.select("opening", { id: "d1" }); T.field({ ov: "type" }, "slidingDoor"); }],
  ["no door in the hole", "door between Living room and kitchen and Hall became passage", "dörr mellan Vardagsrum och kök och Hall blev öppning", (T) => { T.select("opening", { id: "d1" }); T.field({ ov: "passage" }, "wall"); }],
  ["which way a door opens", "door between Living room and kitchen and Hall opens the other way", "dörr mellan Vardagsrum och kök och Hall öppnas åt andra hållet", (T) => { T.select("opening", { id: "d1" }); T.field({ ov: "out" }, -1); }],
  ["a sensor", "door between Living room and kitchen and Hall was linked to binary_sensor.three", "dörr mellan Vardagsrum och kök och Hall kopplades till binary_sensor.three", (T) => { T.select("opening", { id: "d1" }); T.field({ ov: "ent" }, "binary_sensor.three"); }],
  ["remove a window", "window 1 in Living room and kitchen was removed", "fönster 1 i Vardagsrum och kök togs bort", async (T) => { T.select("opening", { id: "f1" }); await T.press("tabort"); }],
  ["ceiling of the house", "the ceiling height from 2.50 m to 2.60 m", "takhöjden från 2,50 m till 2,60 m", (T) => { T.field({ hus: "ceilHeight" }, 2.6); }],
  ["north", "the direction of north from 0° to 45°", "norrs riktning från 0° till 45°", (T) => { T.field({ hus: "north" }, 45); }],
  ["add a floor", "a floor added", "en våning tillagd", (T) => { T.rt.newStorey(true); }],
  ["house or apartment", "the home made a house", "hemmet gjort till hus", (T) => { T.field({ hus: "building" }, T.rt.plan.building.type === "villa" ? "apartment" : "villa"); }],
  ["add a garage", "a building added", "en byggnad tillagd", (T) => { T.rt.krNew = { type: "garage" }; T.rt.krPutAt([14, 3]); T.rt.krNew = null; }],
  ["the name of the home", "the home named Cottage", "hemmet döpt till Cottage", (T) => { T.field({ hus: "nameLabel" }, "Cottage"); }],
  ["several walls", "walls 6 and 7 moved 20 cm", "vägg 6 och 7 flyttade 20 cm", (T) => { const { rt } = T; rt.before(); for (const id of ["i2", "i3"]) { const w = rt.plan.wallList.find((x) => x.id === id); w.a = [w.a[0], w.a[1] + 0.2]; w.b = [w.b[0], w.b[1] + 0.2]; } rt.after(""); }],
  ["split a wall", "wall 5 split in two", "vägg 5 delad i två", (T) => { const { rt } = T, w = rt.plan.wallList.find((x) => x.id === "i1"); rt.before(); const b = w.b; w.b = [5, 5]; rt.plan.wallList.push({ ...w, id: "v9", a: [5, 5], b }); rt.after(""); }],
  ["a tree", "a tree added", "ett träd tillagt", (T) => { T.rt.before(); T.rt.plan.tree = [{ id: "t1", x: 12, z: 3, h: 6 }]; T.rt.after(""); }],
  ["the plot", "the plot boundary drawn", "tomtgränsen ritad", (T) => { T.rt.before(); T.rt.plan.plot = { p: [[-5, -5], [15, -5], [15, 15], [-5, 15]] }; T.rt.after(""); }],
  ["the roof", "the roof changed", "taket ändrat", (T) => { T.rt.before(); T.rt.plan.roof = "gableRoof"; T.rt.after(""); }],
  ["clear", "the drawing cleared", "ritningen tömd", (T) => { T.rt.before(); Object.assign(T.rt.plan, { wallList: [], room: [], openings: [] }); T.rt.after(""); }],
];
for (const [language, col, undone, again] of [["en", 1, "Undone", "Redone"], ["sv", 2, "Ångrat", "Gjort om"]]) test(`${STEPS.length} kinds of changes: Undo and Redo say what it was in ${language}, choose it, and give the same drawing`, async () => {
  await speak(language); for (const row of STEPS) {
    const [name, , , act, first] = row, T = new Tool("flat-2-rooms"), { rt } = T, text = row[col]; first?.(T); const was = T.text(); await act(T); const now = T.text(); assert.notEqual(now, was, name); assert.equal(rt.hist.length, 1, name); rt.selected = null;
    const chosen = () => { const s = rt.selected; if (s) assert.ok({ wall: rt.plan.wallList, room: rt.plan.room, opening: rt.plan.openings }[s.type].some((x) => x.id === s.id), `${name}: ${s.id} is not there`); return !!s; };
    T.said.length = 0; rt.undo(); assert.deepEqual(T.said, [`${undone}: ${text}.`], name); assert.equal(T.text(), was, name); const a = chosen();
    T.said.length = 0; rt.doAbout(); assert.deepEqual(T.said, [`${again}: ${text}.`], name); assert.equal(T.text(), now, name); const b = chosen(); if (/wall|room|door|window/.test(name) && !/clear|link|apartment/.test(name)) assert.ok(a || b, `${name}: nothing was chosen`); T.stop();
  }
  await speak("en");
});

test("a change on another floor is shown on that floor, and what is outside the screen is brought into it", () => {
  const T = new Tool("flat-two-levels"), { rt } = T; rt.size = () => ({ w: 390, h: 420 }); const up = rt.plan.room.find((r) => r.storey === 1); rt.storey = 1; rt.before(); up.floor = 0.1; rt.after(""); rt.storey = 0; rt.adapt(); rt.view.cx += 500; rt.undo(); assert.equal(rt.storey, 1); assert.deepEqual(rt.selected, { type: "room", id: up.id });
  const [x, y] = rt.toSk(up.p[0]); assert.ok(x > 0 && x < 390 && y > 0 && y < 420, `${x}, ${y}`); const view = { ...rt.view }; rt.doAbout(); assert.deepEqual({ ...rt.view }, view, "it was in sight, so nothing moved"); T.stop();
});
test("what was chosen still is when the change is about something that cannot be chosen", () => {
  const T = new Tool("flat-2-rooms"), { rt } = T; T.field({ hus: "ceilHeight" }, 2.6); T.select("wall", { id: "i1" }); rt.undo(); assert.deepEqual(rt.selected, { type: "wall", id: "i1" }); T.stop();
});
test("the keyboard stays with the same field, and goes to the drawing when the field is about something else now", () => {
  const T = new Tool("flat-2-rooms"), { rt } = T, field = (id, more = {}) => ({ tagName: "INPUT", id, dataset: { ov: id }, isConnected: true, closest: (s) => (s === ".rtval" ? {} : null), focus() { rt.k.shadowRoot.activeElement = this; }, ...more });
  rt.cv.focus = () => { rt.k.shadowRoot.activeElement = rt.cv; }; T.select("opening", { id: "d1" }); T.field({ ov: "width" }, 0.9); const old = field("rtob"), fresh = field("rtob"); old.focus(); rt.drawSide = () => { old.isConnected = false; }; rt.dlg.querySelectorAll = () => [field("other"), fresh];
  rt.undo(); assert.equal(rt.k.shadowRoot.activeElement, fresh, "the same door: the same field, in the panel that was written anew"); T.select("wall", { id: "i1" }); rt.doAbout(); assert.deepEqual(rt.selected, { type: "opening", id: "d1" }); assert.equal(rt.k.shadowRoot.activeElement, rt.cv); T.stop();
});

// ---------- marks ----------
class El { constructor(tag, doc) { this.tag = tag; this.ownerDocument = doc; this.children = []; this.attributes = {}; this.dataset = {}; this.style = {}; this.textContent = ""; } append(...l) { this.children.push(...l.map((x) => (typeof x === "string" ? Object.assign(new El("#text", this.ownerDocument), { textContent: x }) : x))); } replaceChildren(...l) { this.children = l; } setAttribute(k, v) { this.attributes[k] = v; } contains(x) { return this === x || this.children.some((c) => c.contains(x)); } focus() {} all(tag) { return this.children.flatMap((c) => [...(c.tag === tag ? [c] : []), ...c.all(tag)]); } }
async function furnished(name) {
  const raw = JSON.parse(fs.readFileSync(new URL(`demo_homes/${name}.json`, W))), T = new Tool(name), { rt } = T, doc = { createElement: (t) => new El(t, doc) }, host = new El("div", doc); rt.plan = planForm(raw); rt.storey = 0; rt.newFurniture = { list: raw.furniture, walls: new Set(rt.plan.wallList.map((w) => JSON.stringify([w.a, w.b]))) }; rt.size = () => ({ w: 390, h: 420 }); T.box[".rtreview"] = rt.reviewBox = host; delete rt.adapt; rt.adapt();
  V.check(rt); await until(() => !rt.waitsForKit); V.check(rt); return { T, rt, host, buttons: () => host.all("button").map((b) => b.textContent), press: (t) => { const b = host.all("button").find((x) => x.textContent.startsWith(t)); assert.ok(b, t); b.onclick({ stopPropagation() {} }); } };
}
test("furniture that came with a file is counted before it is saved, and no more after Undo", async () => {
  const { T, rt } = await furnished("show-home"), list = rt.newFurniture.list, n = rt.marks.length, walls = new Set(rt.plan.wallList.map((w) => JSON.stringify([w.a, w.b]))); assert.equal(n, 2);
  rt.newFurniture = { own: { furniture: Object.fromEntries(list.map((f, i) => ["fm_" + i, { ...f, nameLabel: f.name }])), surfaces: {} }, walls }; rt.marks = []; V.check(rt); assert.equal(rt.marks.length, n);
  rt.newFurniture.walls = new Set(["another house"]); V.check(rt); assert.equal(rt.marks.length, 0); T.stop();
});
/** Draws only the marks, as drawer.js does after everything else, and gives where they came to stand. */
async function markUp(rt) { const { gather } = await F("label-order.js"), label = gather((t) => t.length * 8), ink = new Proxy({}, { get: (_, k) => (k === "measureText" ? () => ({ width: 40 }) : () => {}), set: () => true }); told.marks(rt, label); const { shown } = label.place({ w: 390, h: 420 }); for (const t of shown) t.draw(ink, ...t.at); return rt.markSpots; }
const place = (rt) => JSON.stringify([rt.view, rt.storey, rt.selected]);

test("every home shows the right number of marks, as rows in the list and not in a list of their own", async () => {
  for (const [name, n] of [["show-home", 2], ["villa-1-storey", 0], ["flat-2-rooms", 0], ["flat-two-levels", 0], ["studio-stairs", 0]]) {
    const { T, rt, buttons } = await furnished(name); assert.equal(rt.marks.length, n, name); assert.equal(buttons().filter((t) => /^The door to .* hits |^Only \d+ cm between /.test(t)).length, n, name); assert.equal((await markUp(rt)).length, rt.marks.filter((m) => (m.storey || 0) === 0).length, name); T.stop();
  }
  assert.ok(!/rtclearance|checkClearance/.test(designer.build?.toString() || "") && !designer.checkClearance);
});
test("a tap on a mark shows the advice, and once more gives the same zoom and the same choice back", async () => {
  const { T, rt, host, buttons } = await furnished("show-home"), M = await markUp(rt); T.select("room", rt.plan.room[0]); const was = place(rt); for (const m of [...M]) {
    T.said.length = 0; assert.ok(told.tap(rt, m.x, m.y)); await until(() => T.said.length); assert.equal(rt.reviewAt.key, m.row.key); assert.notEqual(place(rt), was); assert.ok(T.said.at(-1).startsWith(m.row.text), T.said.at(-1)); assert.equal(host.all("button").find((b) => b.attributes["aria-pressed"] === "true").textContent, m.row.text); assert.ok(buttons().includes("Back where I was"));
    const [again] = (await markUp(rt)).filter((x) => x.row.key === m.row.key); assert.ok(told.tap(rt, again.x, again.y)); await until(() => !rt.reviewAt); assert.equal(rt.reviewAt, null); assert.equal(place(rt), was); await markUp(rt);
  }
  // From one mark to another in the list, and back with the button: still where one was at first.
  const [a, b] = rt.marks; V.show(rt, a); V.check(rt); V.show(rt, b); V.check(rt); const back = host.all("button").find((x) => x.textContent === "Back where I was"); back.onclick({ stopPropagation() {} }); assert.equal(place(rt), was); assert.equal(told.tap(rt, -500, -500), false); T.stop();
});
test("Escape in the drawing goes back from the advice before it lets go of what is chosen", async () => {
  const { T, rt } = await furnished("show-home"); T.select("room", rt.plan.room[0]); const was = place(rt); V.show(rt, rt.marks[0]); let kept = 0; rt.tangent({ key: "Escape", preventDefault() { kept++; }, stopPropagation() { kept++; } }); assert.equal(kept, 2); assert.equal(place(rt), was); T.stop();
});
test("the row puts it right in one step, the mark goes away, and Undo brings both back", async () => {
  const { T, rt, buttons, press } = await furnished("show-home"), was = T.text(), row = rt.marks.find((m) => m.sort === "swing"), way = row.choices.find((c) => ["turn", "rehang"].includes(c.id)); assert.ok(way, JSON.stringify(row.choices)); assert.ok(V.answer(rt, row, way.id)); V.check(rt); assert.equal(rt.marks.length, 1, buttons().join(" | ")); rt.undo(); V.check(rt); assert.equal(T.text(), was); assert.equal(rt.marks.length, 2);
  press("The door to"); assert.ok(V.answer(rt, rt.marks.find((m) => m.sort === "swing"), "fine")); V.check(rt); assert.equal(rt.marks.length, 1, "what is meant has no mark"); T.stop();
});
test("a mark is gone while its door is dragged, and a home without furniture asks for no catalogue", async () => {
  const { T, rt } = await furnished("show-home"), row = rt.marks.find((m) => m.sort === "swing"), o = rt.plan.openings.find((x) => x.id === row.openings[0]); assert.ok(told.stands(rt, row)); o.pos += 0.3; assert.equal(told.stands(rt, row), false); assert.equal((await markUp(rt)).length, rt.marks.filter((m) => (m.storey || 0) === 0).length - 1); T.stop();
  const E = new Tool("flat-2-rooms"); delete E.rt.k._data.planItems; E.rt.plan.items = null; assert.equal(told.clashOf(E.rt, () => assert.fail("asked")), null); E.stop();
});
test("a room with three doors shows every place that is too narrow, and not only the narrowest", async () => {
  const { roomToMove } = await F("room-to-move.js"), P = [[0, 0], [9, 0], [9, 3], [0, 3]], wallList = P.map((a, i) => ({ id: "w" + i, a, b: P[(i + 1) % 4], t: 0.1, storey: 0 })), door = (id, pos) => ({ id, wall: "w0", type: "slidingDoor", pos, width: 0.9, height: 2.1, sill: 0, out: 1 }), box = (id, x, deep) => ({ id, type: "dresser", x, z: 3 - deep / 200, m: [60, deep, 80], storey: 0, y: 0 });
  const hits = (deep) => roomToMove({ storeys: 1, bodyList: [{ id: "k1" }], wallList, room: [{ id: "r", p: P }], openings: [door("a", 1), door("b", 4.5), door("c", 8)], furniture: [box("m", 3, deep[0]), box("n", 6, deep[1])] }).filter((h) => h.kind === "passage").map((h) => Math.round(h.width * 100)); assert.deepEqual(hits([240, 230]), [55, 65]); assert.deepEqual(hits([240, 100]), [55]); assert.deepEqual(hits([100, 100]), []);
});

// ---------- guesses ----------
const areas = async () => {
  const { areaRows, planOf } = await F("plan-from-areas.js"), { check } = await F("plan-check.js"), h = { areas: {}, floors: {}, devices: {}, entities: {}, states: {} }; for (const n of ["Hall", "Kitchen", "Bedroom"]) { const id = n.toLowerCase(); h.areas[id] = { area_id: id, name: n }; h.entities["light." + id] = { entity_id: "light." + id, area_id: id }; h.states["light." + id] = { state: "off", attributes: {} }; }
  const A = areaRows(h), c = check(structuredClone(planOf(A.rows, A)), { areas: h.areas, states: h.states }); assert.deepEqual([c.error, c.wrong], [undefined, []]); const T = new Tool("flat-2-rooms"); T.rt.plan = c.plan; T.rt.kr = "k1"; T.rt.hist = []; return { T, rt: T.rt };
};
test("doors, windows and the ceiling out of the areas are guesses, also after they were saved and read again", async () => {
  const { guessed, ceilingGuessed } = await F("opening-source.js"), { T, rt } = await areas(), O = rt.plan.openings; assert.ok(O.length > 3); assert.ok(O.every((o) => guessed(o).length)); assert.ok(ceilingGuessed(rt.plan.bodyList[0]));
  const again = normPlan(JSON.parse(JSON.stringify(rt.plan))); assert.deepEqual(again.openings, O); assert.ok(ceilingGuessed(again.bodyList[0])); assert.match(told.leftText(rt.plan), /^Doors with a guessed measure: \d+\. Windows with a guessed measure: \d+\. The ceiling height is a guess\.$/); assert.equal(told.allKnown(rt.plan), false);
  assert.match(rt.openingText(O[0]), /, guessed size$/); assert.match(told.openingHtml(O[0]), /≈ .*Guessed: the width, the height/); assert.match(told.ceilingHtml(rt.plan.bodyList[0]), /ceiling height is a guess/); T.stop();
});
test("a measure that is written is no guess, and It is right says so of all of them, each in one step", async () => {
  const { guessed } = await F("opening-source.js"), { T, rt } = await areas(), id = rt.plan.openings.find((o) => o.type === "door").id, O = () => rt.plan.openings.find((o) => o.id === id), was = T.text(); T.select("opening", { id }); T.field({ ov: "width" }, 0.8); assert.deepEqual(guessed(O()), ["height", "pos"]); rt.undo(); assert.equal(T.text(), was); assert.ok(guessed(O()).includes("width"));
  await T.press("sureopening", {}, { id }); assert.deepEqual(guessed(O()), []); assert.equal(T.said.at(-1), "Noted. It is no longer a guess."); T.said.length = 0; rt.undo(); assert.match(T.said[0], /^Undone: the measures of (the )?door.* are known\.$/); assert.equal(T.text(), was);
  await T.press("sureceiling", {}, { id: "k1" }); assert.equal(rt.plan.bodyList[0].ceiling_from, undefined); rt.undo(); assert.equal(T.text(), was); T.field({ hus: "ceilHeight" }, 2.6); assert.equal(rt.plan.bodyList[0].ceiling_from, undefined); assert.equal(rt.plan.ceilHeight, 2.6);
  const before = rt.plan.openings.length; T.stop(); assert.ok(before);
});
test("a door that somebody has drawn is saved as before, without a word about guesses", () => {
  const T = new Tool("flat-2-rooms"), { rt } = T; T.select("opening", { id: "d1" }); T.field({ ov: "width" }, 0.9); assert.ok(!/size_from|written|ceiling_from/.test(T.text())); assert.equal(told.leftText(rt.plan), ""); assert.equal(told.allKnown(rt.plan), true); assert.equal(told.openingHtml(rt.plan.openings[0]), ""); assert.doesNotMatch(rt.openingText(rt.plan.openings[0]), /guess/); T.stop();
});

test("200 walls with rooms, doors and furniture, and what is different after a change: under 100 ms", async () => {
  const { clashes, source, texts } = await F("clash-marks.js"), { place } = await F("label-order.js"), { difference } = await F("plan-diff.js"), TYPES = JSON.parse(fs.readFileSync(new URL("fn/catalog.json", W))).types, box = (id, x, z, w, d) => ({ id, type: "dresser", name: "Dresser", x, z, m: [w, d, 80], storey: 0, y: 0 });
  const wallList = [], room = [], openings = [], items = []; for (let k = 0; k < 50; k++) { const x = (k % 10) * 5, z = Math.floor(k / 10) * 5, P = [[x, z], [x + 4, z], [x + 4, z + 4], [x, z + 4]]; P.forEach((a, i) => wallList.push({ id: `w${k}_${i}`, a, b: P[(i + 1) % 4], t: 0.1, storey: 0 })); room.push({ id: `r${k}`, nameLabel: `Room ${k}`, p: P });
    openings.push({ id: `d${k}`, wall: `w${k}_0`, type: "door", pos: 2, width: 0.9, height: 2.1, sill: 0, out: 1 }, { id: `e${k}`, wall: `w${k}_2`, type: "door", pos: 2, width: 0.9, height: 2.1, sill: 0, out: -1 }); for (let j = 0; j < 4; j++) items.push(box(`i${k}_${j}`, x + 0.4 + j, z + 2 + (j % 2), 50, 40)); }
  const p = { storeys: 1, bodyList: [{ id: "k1" }], wallList, room, openings, lines: [], tree: [] }, now = { ...p, wallList: wallList.map((w, i) => (i === 3 ? { ...w, a: [w.a[0] - 0.3, w.a[1]], b: [w.b[0] - 0.3, w.b[1]] } : w)) }; assert.equal(wallList.length, 200);
  let rows, d, best = Infinity; for (let i = 0; i < 5; i++) { const t = performance.now(); rows = []; clashes({ p, home: { clash: source(() => items, TYPES) }, room: (r) => r.nameLabel, add: (sort, sure, id, more, acts = {}) => rows.push({ key: `${sort}:${id}`, sort, sure, ...more, acts }) }); d = difference(p, now); const L = texts(rows, p, 0, ([x, z]) => [195 + (x - 25) * 8, 210 + (z - 12) * 8]); place(L, { w: 390, h: 420 }); best = Math.min(best, performance.now() - t); }
  assert.equal(d.text, "wall 4 moved 30 cm"); assert.ok(best < 100, `${best.toFixed(1)} ms`); console.log(`200 walls, ${items.length} pieces of furniture, ${rows.length} rows: ${best.toFixed(1)} ms`);
});
