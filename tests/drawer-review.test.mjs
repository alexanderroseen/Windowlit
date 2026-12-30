import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { Tool, HOMES } from "./drawing-promises.mjs";
const F = "../custom_components/windowlit/www/windowlit/fn/", V = await import(F + "plan-review-view.js"), { review } = await import(F + "plan-review.js"), { normPlan } = await import(F + "planbuild.js"), { lengthOf, openingAt, pointAt } = await import(F + "round-wall.js"), { keptText } = await import(F + "plan-kept.js");

/* An L of 10 × 8 m under a gable roof, which the tool splits at x = 5, through the wall along the top. */
const L = (pos, arc) => normPlan({ v: 1, use: true, roof: "gableRoof", wallList: [["v1", [0, 0], [10, 0]], ["v2", [10, 0], [10, 8]], ["v3", [10, 8], [5, 8]], ["v4", [5, 8], [5, 4]], ["v5", [5, 4], [0, 4]], ["v6", [0, 4], [0, 0]]].map(([id, a, b]) => ({ id, a, b, t: 0.2, storey: 0, ...(arc && id === "v1" ? { arc } : {}) })),
  room: [{ id: "r1", nameLabel: "Hall", p: [[0, 0], [5, 0], [5, 4], [0, 4]] }, { id: "r2", nameLabel: "Kitchen", p: [[5, 0], [10, 0], [10, 8], [5, 8]] }], openings: [{ id: "o1", wall: "v1", pos, type: "door", width: 0.9, height: 2.1, ent: "binary_sensor.one" }] });
function tool(plan) { const T = new Tool("show-home"); T.rt.plan = plan; T.rt.kr = "k1"; T.rt.hist = []; T.rt.linksWere = null; T.said.length = 0; return T; }
const outside = (p) => review(p).filter((r) => r.sort === "outside").map((r) => r.text);

test("a house is split beside a door, and never through one: it is said which door, and how far it has to go", () => {
  for (const pos of [4, 4.5, 5.5, 6.2]) {
    const T = tool(L(pos)), was = T.text(); T.rt.krShare(T.rt.plan.bodyList[0]); const p = T.rt.plan, o = p.openings[0], w = p.wallList.find((x) => x.id === o.wall), e = openingAt(w, o); assert.equal(p.bodyList.length, 2, String(pos)); assert.ok(Math.abs(pointAt(w, o.pos).p[0] - pos) < 0.006); assert.ok(e.s0 > 0.045 && e.s1 < lengthOf(w) - 0.045); assert.deepEqual(outside(p), []); assert.equal(o.ent, "binary_sensor.one");
    T.rt.undo(); assert.equal(T.text(), was); T.stop();
  }
  for (const [pos, n] of [[4.7, 20], [5, 50], [5.2, 30]]) {
    const T = tool(L(pos)), was = T.text(); T.rt.krShare(T.rt.plan.bodyList[0]); assert.equal(T.text(), was); assert.equal(T.rt.hist.length, 0); assert.equal(T.said.at(-1), `Not split: Door to ${pos < 5 ? "Hall" : pos > 5 ? "Kitchen" : T.said.at(-1).includes("Hall") ? "Hall" : "Kitchen"} is where the house would be divided. Move it at least ${n} cm along the wall and try again.`); T.stop();
  }
});

/** As much of a page as the list needs. */
class El { constructor(tag, doc) { this.tag = tag; this.ownerDocument = doc; this.children = []; this.attributes = {}; this.dataset = {}; this.style = {}; this.textContent = ""; } append(...l) { this.children.push(...l); } replaceChildren(...l) { this.children = l; } setAttribute(k, v) { this.attributes[k] = v; } contains(x) { return this === x || this.children.some((c) => c.contains(x)); } focus() { this.ownerDocument.focused = this; } all(tag) { return this.children.flatMap((c) => [...(c.tag === tag ? [c] : []), ...c.all(tag)]); } }
function page(T) { const doc = { createElement: (t) => new El(t, doc) }, host = new El("div", doc); T.box[".rtreview"] = T.rt.reviewBox = host; T.rt.dlg.querySelector = (s) => T.box[s] || null; return host; }
const press = (host, text) => { const b = host.all("button").find((x) => x.textContent === text); assert.ok(b, `${text}: ${host.all("button").map((x) => x.textContent).join(" | ")}`); b.onclick({ stopPropagation() {} }); };

test("the list shows what is found, puts it right in one step that Undo takes back, and remembers what is meant", () => {
  const plan = L(2); plan.wallList[4].b = [0.05, 4]; plan.wallList.push({ id: "x", a: [2, 1], b: [2, 3.8], t: 0.15, storey: 0 }); const T = tool(plan), { rt } = T, host = page(T); rt.k._hass.areas = {}; const was = T.text(); V.check(rt); assert.equal(host.hidden, false);
  assert.equal(host.all("summary")[0].textContent, "Check the drawing"); assert.equal(host.all("small")[0].textContent, "2"); assert.deepEqual(host.all("button").map((b) => b.textContent), ["There is a gap of 5 cm between wall 5 and wall 6.", "Let them meet", "It is meant to be so", "There is a gap of 20 cm between wall 7 and wall 5.", "Let them meet", "It is meant to be so"]);
  press(host, "There is a gap of 5 cm between wall 5 and wall 6."); assert.equal(rt.reviewAt.walls[0], "v5"); const lines = []; V.mark(rt.reviewAt, new Proxy({}, { get: (_, k) => (...a) => lines.push([k, ...a]), set: () => true }), (p) => p); assert.ok(lines.some(([k]) => k === "arc"));
  press(host, "Let them meet"); assert.deepEqual(rt.plan.wallList[4].b, [0, 4]); assert.equal(rt.hist.length, 1); assert.match(T.said.at(-1), /^Done\. Undo brings it back\./); rt.undo(); assert.equal(T.text(), was);
  V.check(rt); press(host, "It is meant to be so"); V.check(rt); assert.equal(host.all("small")[0].textContent, "1"); assert.equal(keptText(rt.plan, (t) => t), ""); press(host, "Ask again about the one that is meant"); V.check(rt); assert.equal(host.all("small")[0].textContent, "2"); assert.equal(rt.plan.kept, null); rt.undo(); rt.undo(); assert.equal(T.text(), was); T.stop();
});

test("each heading stands once, and many areas and devices are folded away below what is wrong in the drawing", () => {
  const plan = L(2); plan.wallList[4].b = [0.05, 4]; const T = tool(plan), { rt } = T, host = page(T); rt.k._hass.areas = Object.fromEntries(["Attic", "Cellar", "Garage", "Study"].map((name, i) => ["a" + i, { area_id: "a" + i, name }])); rt.folds = {}; V.check(rt);
  const legends = host.all("legend").map((x) => x.textContent), inside = host.all("details").find((d) => d.dataset.fall === "reviewHome"); assert.equal(legends[0], "Has to be put right"); assert.ok(inside); assert.equal(inside.open, false); assert.equal(inside.all("summary")[0].textContent, "Areas and devices");
  assert.equal(Number(inside.all("small")[0].textContent) + 1, Number(host.all("small")[0].textContent)); const own = inside.all("legend").map((x) => x.textContent); assert.equal(new Set(own).size, own.length); assert.equal(inside.all("button").some((b) => b.textContent === "Let them meet"), false);
  rt.view = { s: 20, cx: 0, cz: 0 }; press(host, "There is a gap of 5 cm between wall 5 and wall 6."); assert.equal(rt.view.s, 60); rt.folds.reviewHome = true; V.check(rt); assert.equal(host.all("details").find((d) => d.dataset.fall === "reviewHome").open, true); T.stop();
});

test("a wall that is pulled back 6 cm in an example home is put back with one press, and Undo gives exactly the drawing that was", () => {
  let n = 0; for (const home of HOMES) {
    const T = new Tool(home), { rt } = T; page(T); for (const w of [...rt.plan.wallList]) {
      if (rt.plan.openings.some((o) => o.wall === w.id)) continue; const now = rt.plan.wallList.find((v) => v.id === w.id), b = now.b, u = [0, 1].map((k) => (b[k] - now.a[k]) / lengthOf(now)); rt.before(); now.b = b.map((v, k) => Math.round((v - u[k] * 0.06) * 100) / 100); rt.after("");
      const row = review(rt.plan).find((r) => r.sort === "gap" && r.walls.includes(w.id)); if (row) { const was = T.text(); assert.ok(V.answer(rt, row, row.fix.id), row.text); n++; assert.deepEqual(rt.plan.wallList.find((v) => v.id === w.id).b, b); rt.undo(); assert.equal(T.text(), was, row.text); } rt.undo();
    } T.stop();
  }
  assert.ok(n > 10, `${n} walls`);
});

test("no example home is linked to a device that it does not have", () => {
  for (const home of HOMES) { const p = JSON.parse(fs.readFileSync(new URL(`../demo_homes/${home}.json`, import.meta.url))), has = new Set((p.devices || []).map((d) => d[0])); assert.deepEqual((p.openings || []).filter((o) => o.ent && !has.has(o.ent)).map((o) => o.ent), [], home); }
});

test("the list says what goes along, and leaves a wall alone whose length is locked", () => {
  const T = new Tool("show-home"), { rt } = T; page(T); let held = 0; for (const w of [...rt.plan.wallList]) {
    if (rt.plan.openings.some((o) => o.wall === w.id)) continue; const now = rt.plan.wallList.find((v) => v.id === w.id), u = [0, 1].map((k) => (now.b[k] - now.a[k]) / lengthOf(now)); rt.before(); now.b = now.b.map((v, k) => Math.round((v - u[k] * 0.06) * 100) / 100); rt.after("");
    const row = review(rt.plan).find((r) => r.sort === "gap" && r.walls.includes(w.id)); if (row?.fix) {
      rt.plan.wallList = rt.plan.wallList.map((v) => (v.id === w.id ? { ...v, locked: true } : v)); const was = JSON.stringify(rt.plan); T.said.length = 0;
      if (!V.answer(rt, row, row.fix.id)) { held++; assert.equal(JSON.stringify(rt.plan), was); assert.match(T.said.at(-1), /Nothing is changed\. The length is locked: wall \d+\. Unlock it first\./); }
      rt.plan.wallList = rt.plan.wallList.map(({ locked, ...v }) => v); const next = review(rt.plan).find((r) => r.key === row.key);
      if (next) { T.said.length = 0; assert.ok(V.answer(rt, next, next.fix.id)); assert.match(T.said.at(-1), /^Done\. Undo brings it back\./); rt.undo(); }
    } rt.undo();
  } T.stop(); assert.ok(held > 2, `${held} held`);
});

test("a room that goes along when a row is put right is told", () => {
  const box = (x, z, w, d) => [[x, z], [x + w, z], [x + w, z + d], [x, z + d]], walls = [["n", [0, 0], [8, 0]], ["e", [8, 0], [8, 5]], ["s", [8, 5], [0, 5]], ["w", [0, 5], [0, 0]], ["m", [4, 0], [4, 5]]];
  const T = tool(normPlan({ v: 1, use: true, wallList: walls.map(([id, a, b]) => ({ id, a, b, t: 0.15, storey: 0 })), room: [{ id: "r1", nameLabel: "Hall", p: box(0, 0, 4.1, 5) }, { id: "r2", nameLabel: "Kitchen", p: box(4, 0, 4, 5) }], openings: [] })), row = review(T.rt.plan).find((r) => r.sort === "overlap");
  assert.ok(row?.fix, review(T.rt.plan).map((r) => r.text).join(" | ")); assert.ok(V.answer(T.rt, row, row.fix.id)); assert.match(T.said.at(-1), /^Done\. Undo brings it back\. Goes along: rooms: 1\./); T.stop();
});
