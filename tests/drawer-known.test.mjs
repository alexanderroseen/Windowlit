/* In the drawing tool: what is a guess, the three answers when a measure and the drawing differ, and the second measure in the picture. Real code; only the page is made up. */
import test from "node:test";
import assert from "node:assert/strict";
globalThis.self ??= globalThis; globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const F = "../custom_components/windowlit/www/windowlit/fn/";
const T = await import(F + "drawer-measure.js"), K = await import(F + "drawer-known.js"), { default: designer } = await import(F + "drawer.js"), { underlayMethods } = await import(F + "underlay.js"), { normPlan } = await import(F + "planbuild.js"), { planForm, planToStorage } = await import(F + "planbuild-format.js"), { keptNames } = await import(F + "plan-kept.js"), { check } = await import(F + "plan-check.js"), { copy } = await import(F + "wall-many.js"), { inFeetWords, readFeet } = await import(F + "feet.js"), { areaRows, planOf } = await import(F + "plan-from-areas.js");
const box = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], wall = (id, a, b, x = {}) => ({ id, a, b, t: 0.15, storey: 0, ...x });
/** Kitchen, drawn 4.09 m wide, and hall. */
const house = (kitchen = {}, hall = {}, more = {}) => ({ storeys: 1, wallList: [wall("n1", [0, 0], [4.24, 0]), wall("n2", [4.24, 0], [7, 0], more.wall), wall("e", [7, 0], [7, 4]), wall("s", [7, 4], [0, 4]), wall("w", [0, 4], [0, 0]), wall("m", [4.24, 0], [4.24, 4])], openings: [{ id: "d", wall: "m", type: "door", pos: 2, width: 0.9, height: 2, sill: 0 }], room: [{ id: "k", nameLabel: "Kitchen", p: box(0, 0, 4.24, 4), storey: 0, ...kitchen }, { id: "h", nameLabel: "Hall", p: box(4.24, 0, 7, 4), storey: 0, ...hall }], ...more.plan });
const guess = { size_from: "guess" };
function tool(plan) {
  const said = [], fields = {}, rt = Object.assign(Object.create(designer), underlayMethods, { plan: normPlan(plan), _tape: T, storey: 0, folds: {}, hist: [], forward: [], said, fields, selected: { type: "room", id: "k" }, tools: "choose", view: { s: 100, cx: 0, cz: 0 }, mark: [0, 0],
    dlg: { querySelector: (s) => fields[s] || null }, k: { shadowRoot: { activeElement: null } }, after(t) { if (t) said.push(t); }, drawSide() {}, draw() {}, drawUl() {}, updTools() {}, toSelected() {}, modeKey() {}, notify(t) { said.push(t); } });
  rt.r = (id = "k") => rt.plan.room.find((q) => q.id === id); rt.html = () => T.roomHtml(rt, rt.r()); rt.write = (mc, value) => T.others(rt, { id: "x", dataset: { mc }, value, setAttribute() {}, removeAttribute() {} }, rt.r()); rt.press = (mcb, x = {}) => T.click(rt, { dataset: { mcb, what: "width", ...x } }, rt.r()); return rt;
}
test("a guessed room has a sign in the drawing and a word in the list, until somebody writes or measures it", () => {
  const rt = tool(house(guess, guess)); assert.deepEqual([K.mark(rt, rt.r()), K.words(rt, rt.r())], ["≈ ", ", guessed size"]); assert.match(rt.roomText(rt.r()), /^Kitchen, 15\.75 m², guessed size$/); assert.match(K.guessHtml(rt, rt.r()), /Guessed: the width, the depth\./);
  rt.insideTo(rt.r(), "width", 4.05); assert.deepEqual(rt.r().written, [{ what: "width", m: 4.05 }]); assert.match(K.guessHtml(rt, rt.r()), /Guessed: the depth\./); rt.write("depth", "3.85"); assert.deepEqual([K.words(rt, rt.r()), K.mark(rt, rt.r()), K.guessHtml(rt, rt.r())], ["", "", ""]); assert.equal(K.words(rt, rt.r("h")), ", guessed size");
  const s = rt.slideFrom("m"); rt.before(); rt.slideBy(s, 0.3); assert.match(K.guessHtml(rt, rt.r()), /Guessed: the width\./, "to pull a wall is not to measure"); rt.undo(); assert.equal(K.guessHtml(rt, rt.r()), "");
});
test("the length of a wall and the corners are written too, and in a drawing without guesses nothing is noted", () => {
  const rt = tool(house(guess, guess)), type = (dataset, value, selected) => { rt.selected = selected; for (const m of ["ulOthers", "vfOthers", "dkOthers", "viOthers", "krOthers"]) rt[m] = () => false; rt.others({ target: { id: "x", dataset, value, closest: () => null, setAttribute() {}, removeAttribute() {} } }); };
  type({ vv: "lengthM" }, "4.2", { type: "wall", id: "n1" }); assert.deepEqual(rt.r().written, [{ what: "width", m: 4.05 }]); assert.equal(rt.r("h").written, undefined);
  type({ rv: "corner" }, "0; 0\n4.2; 0\n4.2; 4\n0; 4".replace("4.2; 0", "4.2; 0"), { type: "room", id: "k" }); assert.deepEqual(rt.r().written, [{ what: "width", m: 4.05 }], "nothing got another length");
  const old = tool(house()); old.insideTo(old.r(), "width", 4.05); assert.deepEqual(Object.keys(old.r()).filter((k) => /written|size_from|accepted/.test(k)), []); assert.equal(K.words(old, old.r()) + K.mark(old, old.r()) + K.guessHtml(old, old.r()) + K.houseText(old), "");
});
test("4 cm too wide: both walls say what goes along, and one press and one step back", () => {
  const rt = tool(house()), was = JSON.stringify(rt.plan.room[0].p); rt.write("width", "4.05"); const h = rt.html(); assert.match(h, /Move the right wall 4 cm<\/button>.*Goes along: rooms: 1, doors: 1\. Hall: the width becomes 2\.65 m\./s); assert.match(h, /Move the left wall 4 cm<\/button>.*Nothing else changes\./s); assert.match(h, /Keep the difference/); assert.equal(rt.hist.length, 1);
  for (const [, id] of h.matchAll(/aria-describedby="([^"]+)"/g)) assert.ok(h.includes(`id="${id}"`), id); for (const [, id] of h.matchAll(/<input id="([^"]+)"/g)) assert.ok(h.includes(`<label for="${id}">`), id); assert.equal((h.match(/<(details|div|p|label|button|span)\b/g) || []).length, (h.match(/<\/(details|div|p|label|button|span)>/g) || []).length);
  rt.press("move", { way: "after" }); assert.deepEqual(rt.r().p, box(0, 0, 4.2, 4)); assert.equal(rt.said.at(-1), "Kitchen: 4.05 × 3.85 m inside. Goes along: rooms: 1, doors: 1. Hall: the width becomes 2.65 m."); assert.equal(rt.hist.length, 2); rt.undo(); assert.equal(JSON.stringify(rt.r().p), was);
  rt.press("move", { way: "before" }); assert.deepEqual(rt.r().p, box(0.04, 0, 4.24, 4)); assert.match(rt.html(), /The drawing is right\./);
});
test("keep the difference with a note, and choose again", () => {
  const rt = tool(house()); rt.write("width", "4.05"); rt.fields["#rtmn-width"] = { value: "a <pipe> behind the panel" }; rt.press("keep"); assert.deepEqual(rt.r().accepted, [{ what: "width", m: 4.05, drawn: 4.09, note: "a <pipe> behind the panel" }]); assert.deepEqual(rt.r().p, box(0, 0, 4.24, 4));
  assert.match(rt.html(), /Drawn 4 cm too wide\..*The difference is kept\. a &lt;pipe&gt; behind the panel/s); assert.ok(!/Move the/.test(rt.html())); rt.press("unkeep"); assert.equal(rt.r().accepted, undefined); assert.match(rt.html(), /Move the right wall/);
});
test("a wall that cannot be moved says why instead of a button", () => {
  const rt = tool(house({}, {}, { wall: { locked: true } })); rt.write("width", "4.05"); const h = rt.html(); assert.match(h, /The right wall cannot be moved\. The length is locked: wall 2\. Unlock it first\./); assert.ok(!/data-way="after"/.test(h)); assert.ok(!/Nothing is changed/.test(h)); assert.match(h, /data-way="before"/); rt.press("move", { way: "after" }); assert.equal(rt.hist.length, 1); assert.deepEqual(rt.r().p, box(0, 0, 4.24, 4));
  rt.write("width", "4.09"); rt.write("0-2", "5.8"); assert.equal((rt.html().match(/is not decided by one wall/g) || []).length, 1, "said once");
});
test("in feet and inches", () => {
  const rt = tool(house()); rt.write("width", String(Math.round(readFeet("13′ 3½″") * 1e4) / 1e4)); const h = inFeetWords(rt.html()); assert.match(h, /Drawn 1½″ too wide\./); assert.match(h, /Move the right wall 1½″/); assert.match(h, /Hall: the width becomes 8′ 8½″/);
});
test("the measuring guide counts the guesses, and says when a measured room is drawn in another size", () => {
  const rt = tool(house(guess, guess)), f = rt.fields[".rtmch"] = { dataset: {}, innerHTML: "" }; T.drawHouse(rt); assert.match(f.innerHTML, /Guessed measures left: 4 of 4\..*Measure next: /s);
  for (const [w, v] of [["width", "4.05"], ["depth", "3.85"]]) rt.write(w, v); T.click(rt, { dataset: { mcb: "go", id: "h", what: "width" } }, null); T.others(rt, { id: "x", dataset: { mc: "width" }, value: "2.61", setAttribute() {}, removeAttribute() {} }, rt.r("h")); T.drawHouse(rt); assert.match(f.innerHTML, /No measure is a guess any longer\./); assert.match(f.innerHTML, /Do next: the width in Kitchen is measured, but the drawing has another size\./);
  const old = tool(house()), g = old.fields[".rtmch"] = { dataset: {}, innerHTML: "" }; T.drawHouse(old); assert.ok(!/[Gg]uess/.test(g.innerHTML));
});
test("a house out of the areas is a guess, and what is known is kept in the file", () => {
  const h = { areas: { a: { area_id: "a", name: "Kitchen", floor_id: "g" }, b: { area_id: "b", name: "Hall", floor_id: "g" } }, floors: { g: { floor_id: "g", name: "Ground", level: 0 } }, devices: {}, entities: {}, states: {} }, A = areaRows(h), c = check(planOf(A.rows, A), { areas: h.areas, states: {} }); assert.deepEqual(c.fixed, []); assert.deepEqual(c.plan.room.map((r) => r.size_from), ["guess", "guess"]);
  const p = normPlan(house({ ...guess, written: [{ what: "depth", m: 3.85 }], measured: [{ what: "width", m: 4.05 }], accepted: [{ what: "width", m: 4.05, drawn: 4.09, note: "x" }] }, { size_from: "picture" })), back = planForm(JSON.parse(JSON.stringify(planToStorage(p)))); assert.deepEqual(back.room, p.room); assert.equal(back.room[1].size_from, "picture", "a word from a newer Windowlit"); assert.equal(normPlan(house({ size_from: "<b>" })).room[0].size_from, undefined); assert.equal(back.room[0].written.length, 1);
  const old = normPlan(house()); assert.deepEqual(keptNames(planForm(planToStorage(normPlan(house(guess))))), []); assert.ok(!/written|accepted|size_from|measures/.test(JSON.stringify(planToStorage(old)))); assert.equal(planToStorage(old).v, 1, "an old small drawing is saved in its old form");
  const twin = copy({ walls: p.wallList, rooms: p.room, openings: p.openings }, p.wallList.map((w) => w.id), [20, 0]); assert.deepEqual(Object.keys(twin.rooms[2]).filter((k) => /measured|written|accepted/.test(k)), [], "nobody has measured a copy"); assert.equal(twin.rooms[2].size_from, "guess");
});
test("a room that is split forgets its measures, and both parts are guesses", () => {
  for (const from of [guess, {}]) {
    const rt = tool(house({ ...from, written: [{ what: "width", m: 4.09 }], measured: [{ what: "width", m: 4.05 }], accepted: [{ what: "width", m: 4.05, drawn: 4.09 }] })), fresh = {}; rt.addRoom = () => fresh; rt.m2Of = () => 1; rt.cv = null; rt.sharing = [{ r: rt.r(), surfaces: [box(0, 0, 2.5, 4), box(2.5, 0, 4.24, 4)] }]; try { rt.shareRoom(0); } catch { /* the page is not there */ }
    assert.equal(rt.r().p[1][0], 2.5); assert.deepEqual(["written", "measured", "accepted"].filter((k) => k in rt.r()), []); assert.deepEqual([rt.r().size_from, fresh.size_from], [from.size_from, from.size_from]);
  }
});
/** A picture 1200 × 800, with the points tapped as in the tool. */
function picture(u = {}) { const rt = tool({ ...house(), underlay: [{ storey: 0, media: "media-source://media_source/local/sgytor/underlag_a1.jpg", b: 1200, h: 800, x: 0, z: 0, mpp: 0.01, rotation: 0, op: 0.5, ...u }] }); rt.tap = (button, a, b, m) => { rt.ulClick(button); for (const q of [a, b]) rt.ulShellPoint(rt.ulToV(rt.ul(), q)); rt.fields["#rtulm"] = { value: m, focus() {}, setAttribute() {} }; rt.ulClick("ulsatt"); }; return rt; }
test("the first measure sets the scale, the second one tells that the picture is stretched, and nothing in the drawing moves", () => {
  const rt = picture(), house = JSON.stringify([rt.plan.wallList, rt.plan.room]); assert.equal(K.pictureText(rt.ul()), ""); rt.tap("ulskala", [-500, -300], [100, -300], "6"); assert.equal(rt.ul().mpp, 0.01); assert.match(K.pictureText(rt.ul()), /^One measure cannot prove the scale\./);
  rt.tap("ulprov", [-500, -300], [-500, 215], "5"); assert.equal(rt.ul().mpp, 0.01, "the scale stays"); assert.equal(rt.ul().measures.length, 2); assert.equal(rt.said.at(-1), "The picture is stretched. What you draw up and down becomes 3 % too long: 12 cm on 4 m. Enter the measures of the rooms instead of tracing them, or use a picture taken straight from the front. The drawing is not changed."); assert.equal(rt.ulMode, null); assert.equal(rt.ulCheck, false);
  assert.equal(JSON.stringify([rt.plan.wallList, rt.plan.room]), house); assert.match(inFeetWords(K.pictureText(rt.ul(), true)), /3 % too long: 4½″ on 12′\./); rt.undo(); assert.equal(rt.ul().measures.length, 1);
  const back = planForm(JSON.parse(JSON.stringify(planToStorage({ ...rt.plan })))); assert.deepEqual(back.underlay[0].measures, rt.ul().measures);
});
test("the picture: right, slanted, set again, by its width, and the button that is pressed", () => {
  const rt = picture(); rt.tap("ulskala", [-500, -300], [100, -300], "6"); rt.tap("ulprov", [-500, -300], [-500, 200], "5"); assert.match(rt.said.at(-1), /^The picture is right/); rt.tap("ulprov", [-500, -300], [-400, 190], "5"); rt.tap("ulskala", [-500, -300], [100, -300], "6"); assert.equal(rt.ul().measures.length, 1, "the scale begins it again"); rt.tap("ulprov", [-500, -300], [-440, 200], "5"); assert.match(rt.said.at(-1), /^The picture is slanted: walls at a right angle are 6\.9° from it in the picture\. Enter/);
  rt.ulClick("ulprov"); assert.deepEqual([rt.ulMode, rt.ulCheck], ["scale", true]); rt.ulClick("ulskala"); assert.deepEqual([rt.ulMode, rt.ulCheck], ["scale", false], "from the check to the scale"); rt.ulClick("ulskala"); assert.equal(rt.ulMode, null);
  rt.ulOthers({ dataset: { ul: "width" }, value: "12" }); assert.deepEqual(rt.ul().measures, [{ a: [-600, 0], b: [600, 0], m: 12, near: 0 }]); const h = K.pictureHtml(rt.ul(), true); assert.match(h, /data-rt="ulprov" aria-pressed="true">Check with a second measure</);
});
test("a measure there is no room for says what fits, and that measure can be written", () => {
  const ask = (what, v, near) => { const rt = tool(house()); rt.insideFar = near ? "near" : "far"; rt.insideTo(rt.r(), what, v); return [rt, rt.said.at(-1)]; };
  for (const [what, v, word] of [["width", 9, "At most"], ["depth", 0.31, "at least"]]) {
    const [rt, t] = ask(what, v); assert.match(t, new RegExp(`^The wall cannot go further that way\\. .*${word} [\\d.]+ m`)); assert.deepEqual(rt.r().p, tool(house()).r().p, "nothing has moved");
    const fits = Number(t.match(/([\d.]+) m/)[1]); assert.ok(word === "At most" ? fits < v && fits >= 4.09 : fits > v && fits <= 4.09, t); assert.doesNotMatch(ask(what, fits)[1], /cannot/, `${what} ${fits}`);
  }
  const rt = tool(house({}, {}, { wall: { locked: true } })); rt.insideTo(rt.r(), "width", 9); assert.match(rt.said.at(-1), /cannot|locked/);
});
