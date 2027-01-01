// The walls in the home binder through its real pages: written, moved, in a file, in an empty home, taken back, and not there for a guest.
import test from "node:test";
import assert from "node:assert/strict";
import { PHOTO, R, S, WV, copy, drawn, open, plan, rest, write, at } from "./wall-record-box.mjs";
import { home } from "./twin-home.mjs";
const KEY = "sg_home_walls", { splitWall } = await at("fn/wall-split.js"), { planForm, planToStorage } = await at("fn/planbuild-format.js"), { asNew } = await at("fn/old-words.js");
const FULL = { layers: [{ kind: "panel", mm: "22" }, { kind: "air", mm: "28" }, { kind: "filled", mm: "145", text: "Mineral wool" }, { kind: "board", mm: "13" }], photo: "Before the board went up",
  fields: { studs: "60", "paint.plus": "NCS S 0502-Y", date: "2019-05-04", note: "Built by the first owner" },
  marks: [{ side: "plus", kind: "wire", how: "measured", text: "To the stove", p: [["40", "20"], ["40", "110"], ["250", "110"]] }, { side: "plus", kind: "wire", how: "photo", p: [["300", "230"], ["500", "230"]] }] };
/** A home where the wall v1 is written with four layers, two wires and a photo. */
async function written(o) { const H = drawn({}, o), X = open(H); await X.ready; await X.press("open:wall:v1"); await write(X, FULL); await X.press("read"); assert.match(X.say(), /Saved\./); return { H, X }; }
const moved = (p, by) => { const x = copy(p), up = (q) => (q[1] === 0 ? [q[0], -by] : q); for (const w of x.wallList) { w.a = up(w.a); w.b = up(w.b); } for (const r of x.room) r.p = r.p.map(up); return x; };

test("a wall with four layers, two wires and a photo is written, moved, saved as a file and read into an empty home with nothing missing", async () => {
  const { H, X } = await written(), e = H.data[KEY].v1;
  assert.deepEqual(e.layers, [{ kind: "panel", mm: 22 }, { kind: "air", mm: 28 }, { kind: "filled", mm: 145, text: "Mineral wool" }, { kind: "board", mm: 13 }]); assert.equal(e.studs, 0.6); assert.deepEqual(e.paint, { plus: "NCS S 0502-Y" }); assert.equal(e.date, "2019-05-04"); assert.equal(e.note, "Built by the first owner");
  assert.deepEqual(e.marks.map((m) => [m.kind, m.how, m.text, m.p.length]), [["wire", "measured", "To the stove", 3], ["wire", "photo", undefined, 2]]); assert.deepEqual(e.photos, [{ media: PHOTO, text: "Before the board went up" }]);
  assert.match(X.say(), /Inside the walls Wall 1: .*4 layers · 2 things hidden in it · 1 photo/); X.close();
  const p = moved(plan(), 1); H.card._plan = p; H.data.sg_planritning = planToStorage(p); const Y = open(H); await Y.ready; await Y.press("open:wall:v1"); assert.match(Y.say(), /To the stove/); assert.doesNotMatch(Y.say(), /does not fit/); Y.close();
  const text = JSON.stringify(await H.out()), away = await H.download(); assert.match(away.html, /inside of the walls is in the file: 1\. The photos are not/);
  const E = home({}, { items: () => true }), said = await E.load(text); assert.doesNotMatch(said, /Not loaded|Unknown/); assert.deepEqual(E.data[KEY], H.data[KEY]); assert.deepEqual(planForm(await asNew(E.data.sg_planritning)), planForm(await asNew(H.data.sg_planritning)));
  const Z = open(drawn(E.data, { p })); await Z.ready; await Z.press("open:wall:v1"); for (const t of [/Mineral wool/, /value="22"/, /value="28"/, /value="145"/, /value="13"/, /To the stove/, /Before the board went up/, /value="60"/, /NCS S 0502-Y/, /2019-05-04/]) assert.match(Z.html, t);
});
test("the sum is said beside the drawn thickness, and the drawing is never changed by it", async () => {
  const H = drawn(), before = JSON.stringify(H.data.sg_planritning), X = open(H); await X.ready; await X.press("open:wall:v1"); await write(X, { layers: FULL.layers }); await X.press("layer-new");
  assert.match(X.say(), /208 mm/); assert.match(X.say(), /200 mm/); await X.press("drop:4"); await X.press("read"); assert.equal(JSON.stringify(H.data.sg_planritning), before); assert.equal(H.card._plan.wallList[0].t, 0.2);
});
test("every page of a wall has the fields and the buttons of the binder: as high as a finger, with the name above", async () => {
  const H = drawn(), X = open(H); await X.ready; await X.press("open:wall:v1"); await write(X, FULL);
  const pages = X.pages.filter((p) => /class="hb[fk]"/.test(p)); assert.ok(pages.length > 8, String(pages.length));
  for (const p of pages) assert.match(p, /\.hbf input,\.hbf select\{display:block;width:100%;min-height:44px/, p.replace(/<style>[^]*?<\/style>/g, "").slice(0, 200));
});
test("nothing has to be filled in, one line is enough, and an empty page saves nothing", async () => {
  const H = drawn(), X = open(H); await X.ready; await X.press("open:wall:v5"); await X.press("read"); assert.equal(H.data[KEY], undefined); await X.press("open:wall:v5"); X.fill({ note: "Moved in 1974" }); await X.press("read"); assert.equal(H.data[KEY].v5.note, "Moved in 1974"); assert.match(X.say(), /Moved in 1974/);
});
test("Undo in the binder: a row that was emptied comes back, a wall and a room alike, and never over what somebody else has written", async () => {
  const { H, X } = await written(), was = copy(H.data[KEY]); await X.press("open:wall:v1"); for (let i = 0; i < 4; i++) await X.press("drop:0"); X.fill({ studs: "", "paint.plus": "", date: "", note: "" }); for (let i = 0; i < 2; i++) { const m = X.els.find((e) => /^mark:/.test(e.dataset.tv || "")); await X.press(m.dataset.tv); await X.press("mark-drop"); }
  await X.press("photo:0"); await X.press("photo-drop"); await X.press("read"); assert.match(X.say(), /Removed from the binder\./); assert.deepEqual(H.data[KEY], {}); await X.press("undo"); assert.match(X.say(), /Undone\./); assert.deepEqual(H.data[KEY], was); assert.ok(!X.els.some((e) => e.dataset.tv === "undo"));
  await X.press("open:room:k"); X.fill({ paintCode: "RAL 9010" }); await X.press("read"); const room = copy(H.data.sg_home_binder); await X.press("open:room:k"); X.fill({ paintCode: "" }); await X.press("read"); assert.match(X.say(), /Removed from the binder/); await X.press("undo"); assert.deepEqual(H.data.sg_home_binder, room);
  await X.press("open:room:k"); X.fill({ paintCode: "" }); await X.press("read"); const h2 = await H.source.readOut("sg_home_binder"); assert.deepEqual(h2.records, []); await S.readAndWrite(H.source, "sg_home_binder", () => ({ write: { schema: 1, records: [{ kind: "room", id: "k", name: "Kitchen", filter: "F7" }] } })); await X.press("undo"); assert.match(X.say(), /changed on another screen/); assert.equal(H.data.sg_home_binder.records[0].filter, "F7");
});
test("every change in the binder is a restore point, and a wall that was taken away is in the recycle bin", async () => {
  const { H, X } = await written(), was = copy(H.data[KEY]); await X.press("open:room:k"); X.fill({ filter: "F7" }); await X.press("read"); await rest(); let p = (await S.readPoints(H.source)).points; assert.deepEqual([...new Set(p.map((x) => x.keyName))].sort(), ["sg_home_binder", KEY]);
  await S.restorePoint(H.source, p.find((x) => x.keyName === "sg_home_binder"), {}); assert.deepEqual(H.data.sg_home_binder, { schema: 1, records: [] }, "before the first row the binder was empty");
  await S.readAndWrite(H.source, KEY, () => ({ write: {} })); const gone = (await S.readPoints(H.source)).basket.find((x) => x.keyName === KEY && x.entry === "v1"); assert.ok(gone); const pages = [], replies = [], other = { focus() {}, textContent: "", querySelector: () => null, querySelectorAll: () => [], addEventListener() {} };
  const { show } = await at("fn/restore.js"); show(H.card, null, { PART_NAME: {}, openUpDialog: () => ({ el: { ...other, querySelector: () => other }, onClose() {}, content: (s) => { pages.push(s); return new Promise((ok) => replies.push(ok)); } }) }); for (let i = 0; i < 40 && !/Put back/.test(pages.at(-1) || ""); i++) await rest(); const said = pages.at(-1); assert.match(said, /A wall between (Kitchen, Hall|Hall, Kitchen) and outdoors/); assert.doesNotMatch(said, /<span class="tvtid">v1<|\(records\)/);
  await S.restoreBasket(H.source, gone.id, {}); assert.deepEqual(H.data[KEY], was);
});
test("the same wall on two screens: nobody's words are lost, and what differs is asked about", async () => {
  const { H, X } = await written(); await X.press("open:wall:v1"); X.fill({ note: "Mine" }); const other = copy(H.data[KEY].v1); other.studs = 0.45; await S.readAndWrite(H.source, KEY, (v) => ({ write: { ...v, v1: other } }));
  await X.press("read"); assert.match(X.say(), /Somebody else saved/); assert.match(X.html, /value="45"/); assert.match(X.html, /value="Mine"/); assert.equal(H.data[KEY].v1.note, "Built by the first owner"); await X.press("read"); assert.equal(H.data[KEY].v1.note, "Mine"); assert.equal(H.data[KEY].v1.studs, 0.45);
});
test("only a file in the media folder can be a photo: not www, not an address, and the picture gets a short-lived address", async () => {
  const H = drawn(), X = open(H); await X.ready; await X.press("open:wall:v1"); await X.press("photo-new"); await X.press("folder:0"); await X.press("folder:0"); assert.match(X.say(), /kitchen wall\.jpg/); assert.doesNotMatch(X.say(), /notes\.txt|tts/); await X.press("file:0"); const img = X.els.find((e) => e.dataset.wrImg); for (let i = 0; i < 50 && !img.src; i++) await rest(); assert.equal(img.src, "http://ha.example/media/local/x.jpg?authSig=1"); assert.equal(img.hidden, false);
  for (const bad of ["/local/wall.jpg", "/config/www/wall.jpg", "https://example.com/wall.jpg", "media-source://tts/a.jpg", "media-source://media_source/local/../www/a.jpg", "media-source://media_source/local/www/a.jpg", "media-source://media_source/www/a.jpg", "media-source://media_source/local/a.html"]) assert.notEqual(R.validWall("v1", { photos: [{ media: bad }] }), true, bad);
});
test("the picture warns, and a screen reader gets every row as text", async () => {
  const { X } = await written(); await X.press("open:wall:v1"); const svg = /<svg[^>]*data-wr-face="plus"[^]*?<\/svg>/.exec(X.html)[0]; assert.match(svg, /role="img" aria-label="[^"]*with 2 things in it[^"]*free to drill in[^"]*"/); assert.match(svg.replace(/<[^>]+>/g, " ").replace(/\s+/g, " "), /not mean/i); assert.match(X.say(), /1\. .*Wire.*To the stove/i);
});
test("what a newer Windowlit wrote about a wall is left alone when another wall is saved, and is not opened here", async () => {
  const newer = { shape: { of: "tomorrow" }, layers: "all" }, H = drawn({ [KEY]: { v2: newer } }), X = open(H); await X.ready; assert.match(X.say(), /one wall cannot be read by this version/); await X.press("open:wall:v2"); assert.match(X.say(), /left as it is/); assert.ok(!X.field("note")); await X.press("open:wall:v1"); X.fill({ note: "Mine" }); await X.press("read"); assert.deepEqual(H.data[KEY].v2, newer); assert.equal(H.data[KEY].v1.note, "Mine");
  const p = plan(), x = splitWall({ walls: p.wallList, openings: p.openings, rooms: p.room }, "v1", 3, "v9"), q = { ...copy(p), wallList: x.walls }; await WV.followSaved(Object.assign(H.card, { _others: (key, f) => S.readAndWrite(H.source, key, f) }), q, R.cutsOf(p, q)); assert.deepEqual(H.data[KEY].v2, newer); assert.equal(H.data[KEY].v9.note, "Mine");
});
test("a tap on the picture is a place on the wall, measured from the corner and the floor", async () => {
  const H = drawn(), X = open(H); await X.ready; await X.press("open:wall:v1"); await X.press("mark-new:plus"); const svg = X.els.find((e) => e.tagName === "SVG"), [x0, floor, W, tall] = svg.dataset.wrAt.split(" ").map(Number); svg.getBoundingClientRect = () => ({ left: 0, top: 0, width: W, height: tall });
  X.box(".tvinne").onclick({ clientX: x0 + 120, clientY: floor - 90, target: { closest: () => svg } }); await rest(); assert.equal(X.field("p.0.0").value, "120"); assert.equal(X.field("p.0.1").value, "90");
});
test("a home with feet and inches: layers in inches, and what is typed comes back as it was", async () => {
  const H = drawn({}, { feet: true }), X = open(H); await X.ready; await X.press("open:wall:v1"); await X.press("layer-new"); X.fill({ "layer.0.mm": "5 1/2" }); await X.press("read"); assert.equal(H.data[KEY].v1.layers[0].mm, 139.7); await X.press("open:wall:v1"); assert.match(X.say(), /Thickness \(inches\)/); assert.doesNotMatch(X.say(), /\d mm\b/); const was = copy(H.data[KEY]); await X.press("read"); assert.deepEqual(H.data[KEY], was);
});
test("a guest, a child, a babysitter and a panel on the wall see nothing of it, and get nothing of it in a file", async () => {
  const { H } = await written(), { privateView } = await at("fn/private-view.js"), as = { guest: { _hass: { ...H.hass, states: { "input_boolean.guest_mode": { state: "on", attributes: {} } } }, _config: { guest: "input_boolean.guest_mode" } }, child: { _childMode: () => true }, sitter: { _sitterMode: () => true }, panel: { _config: { panel: "wall" } } }; let n = 0;
  for (const [who, more] of Object.entries(as)) {
    const G = drawn(H.data); Object.assign(G.card, more); if (who === "guest") G.card._hass.callWS = G.hass.callWS; assert.equal(privateView(G.card), false, who); G.calls.length = 0;
    const X = open(G); await X.ready; assert.doesNotMatch(X.html, /wall:v1|Inside the walls|layers/, who); assert.ok(!G.calls.some((m) => m.key === KEY), who + ": it is not even asked for"); assert.equal(WV.planFor(G.card), null); assert.deepEqual((await WV.papers(G.card)).sheets({}), []); assert.ok(!JSON.stringify(await G.out()).includes("Mineral wool"), who); n++;
  }
  assert.equal(n, 4); assert.ok(JSON.stringify(await H.out()).includes("Mineral wool"));
});
test("somebody who is not an administrator reads all of it and changes nothing", async () => {
  const { H } = await written(), G = drawn(H.data, { admin: false }), X = open(G); await X.ready; assert.ok(!X.field("place")); await X.press("open:wall:v1"); assert.match(X.say(), /To the stove/); assert.match(X.say(), /Mineral wool/); assert.ok(!X.els.some((e) => e.dataset.wr)); assert.deepEqual(X.buttons, ["cancel"]);
});
test("a wall that is gone keeps what was written, can be moved to another wall, and that can be undone", async () => {
  const { H, X } = await written(); X.close(); const p = plan(); p.wallList = p.wallList.filter((w) => w.id !== "v1"); H.card._plan = p; const was = copy(H.data[KEY]), Y = open(H); await Y.ready; assert.match(Y.say(), /no longer in the drawing/); await Y.press("open:wall:v1"); Y.fill({ to: "v3" }); await Y.press("move"); assert.match(Y.say(), /Saved/); assert.deepEqual(Object.keys(H.data[KEY]), ["v3"]); assert.equal(H.data[KEY].v3.layers.length, 4); await Y.press("undo"); assert.deepEqual(H.data[KEY], was);
});
test("on paper: a page for each wall that has something, with the date and the code of the drawing", async () => {
  const { H } = await written(), P = await WV.papers(H.card), o = { paper: "a4", date: "31 Dec 2026 · Drawing AB12", name: "Home" }, l = P.sheets(o); assert.equal(l.length, 1); assert.match(l[0].svg, /Drawing AB12/); const t = l[0].svg.replace(/<[^>]+>/g, " "); for (const x of [/Mineral wool/, /To the stove/, /NCS S 0502-Y/, /4 May 2019|May 4, 2019/, /kitchen wall\.jpg/]) assert.match(t, x); assert.match(P.html(), /To the stove/);
  assert.deepEqual((await WV.papers(drawn().card)).sheets(o), []);
});
test("a split wall that is saved in the tool: both parts have what is theirs, and it is said", async () => {
  const { H } = await written(), p = plan(), x = splitWall({ walls: p.wallList, openings: p.openings, rooms: p.room }, "v1", 3.5, "v9"), q = { ...copy(p), wallList: x.walls }, k = Object.assign(H.card, { _others: (key, f) => S.readAndWrite(H.source, key, f) });
  const said = await WV.followSaved(k, q, R.cutsOf(p, q)); assert.match(said, /split is with both parts/); assert.deepEqual(Object.keys(H.data[KEY]).sort(), ["v1", "v9"]); assert.equal(H.data[KEY].v9.layers.length, 4); assert.equal(await WV.followSaved(k, q, {}), "", "the second time there is nothing to follow");
});
/** The box with measures: its lists and what is given to the browser. */
function paper() {
  const parts = {}, listen = {}, part = (q) => (parts[q] ??= { hidden: false, dataset: {}, innerHTML: "", textContent: "", focus() {} }); let html = "", reply; part("d").dataset.psIn = "drawing"; part("t").dataset.psIn = "table walls";
  const el = { querySelector: (q) => (q.startsWith(".") && !html.includes(`class="${q.slice(1)}`) ? null : part(q)), querySelectorAll: (q) => (q === "[data-ps-in]" ? [part("d"), part("t")] : []), addEventListener: (n, g) => { listen[n] = g; } };
  return { part, html: () => html, press: async (v) => { reply(v); await rest(); }, set: async (ps, value) => { const target = Object.assign(part(`[data-ps=${ps}]`), { dataset: { ps }, value }), event = { target }, done = listen.change(event); event.target = null; await done; return target.value; }, dlg: { el, onClose() {}, content: (s) => { html = s; return new Promise((ok) => { reply = ok; }); } } };
}
test("the box with measures has the walls as a list and saves their pages, and a guest has no such choice", async () => {
  const { H } = await written(), { buildHouse } = await at("fn/planbuild.js"), { open: measures } = await at("fn/plan-sheet-view.js"), files = [], was = [URL.createObjectURL, URL.revokeObjectURL, globalThis.document]; H.card._data = { ...H.card._data, ...buildHouse(plan()), drawn: true };
  URL.createObjectURL = (v) => { files.push(v); return "blob:x"; }; URL.revokeObjectURL = () => {}; globalThis.document = { createElement: () => ({ click() {}, style: {}, remove() {} }), body: { append() {}, appendChild() {} } };
  try {
    const b = paper(); measures(H.card, null, () => b.dlg); await rest(); assert.match(b.html(), /value="walls">Inside the walls/); await b.set("view", "walls"); assert.match(b.part(".pstabell").innerHTML, /To the stove/); assert.match(b.part(".pstabell").innerHTML, /free to drill/); files.length = 0; await b.press("save"); assert.equal(files.length, 1); const svg = await files[0].text(); assert.match(svg, /^<svg/); assert.match(svg, /Drawing [0-9A-Z]{4}-/); assert.match(svg.replace(/<[^>]+>/g, " "), /Mineral wool/);
    const empty = drawn(); empty.card._data = H.card._data; const c = paper(); measures(empty.card, null, () => c.dlg); await rest(); await c.set("view", "walls"); assert.match(c.part(".pstabell").innerHTML, /Nothing is written about the walls yet/); await c.press("read");   // nothing to print is no empty paper
    const guest = drawn(H.data); guest.card._data = H.card._data; guest.card._childMode = () => true; const g = paper(); measures(guest.card, null, () => g.dlg); await rest(); assert.doesNotMatch(g.html(), /value="walls"/);
  } finally { [URL.createObjectURL, URL.revokeObjectURL, globalThis.document] = was; }
});
