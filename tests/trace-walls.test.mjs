/* Drawing on a picture: a wall or a room that is dragged goes to the middle of the filled wall in the picture, and a room is right within a centimetre at any zoom. Where it is not certain, nothing happens. */
import test from "node:test";
import assert from "node:assert/strict";
import { Tool } from "./drawing-promises.mjs";
import { PLANS, paint } from "./trace-plans.mjs";
const F = "../custom_components/windowlit/www/windowlit/fn/", { default: designer } = await import(F + "drawer.js"), { normPlan } = await import(F + "planbuild.js"), { insideSize } = await import(F + "room-inside.js"), { planForm, planToStorage } = await import(F + "planbuild-format.js");
const MEDIA = "media-source://media_source/local/sgytor/underlag_abc123.jpg", PICTURE = new Map(), copy = (v) => JSON.parse(JSON.stringify(v));
const units = (feet) => { try { designer.buildDialog.call({ k: { _hass: { config: feet ? { unit_system: { length: "mi" } } : {} } } }); } catch (e) {} };
/** The picture as a canvas gives it. */
function pixels(p) { if (!PICTURE.has(p)) { const { u, grey } = paint(p), data = new Uint8ClampedArray(u.b * u.h * 4).fill(255); for (let y = 0; y < u.h; y++) for (let x = 0; x < u.b; x++) data.fill(grey(x, y), 4 * (y * u.b + x), 4 * (y * u.b + x) + 3); PICTURE.set(p, { u, data, img: {} }); } return PICTURE.get(p); }
/** Every question is answered with what is in its field already, or with the next answer. */
function page(answers, data) {
  const node = () => ({ value: "", dataset: {}, style: {}, setAttribute() {}, getAttribute: () => null, focus() {}, on: {}, addEventListener(k, f) { this.on[k] = f; }, classList: { add() {}, remove() {}, toggle() {} }, querySelector: () => null, querySelectorAll: () => [] });
  return { activeElement: null, body: null, addEventListener() {}, removeEventListener() {}, createElement(tag) {
    if (tag === "canvas") return { getContext: () => ({ fillRect() {}, drawImage() {}, getImageData: () => ({ data }) }) };
    const on = {}, parts = {}; return Object.assign(node(), { open: false, innerHTML: "", querySelector(s) { const o = parts[s] ||= node(); if (s === "#rtask" && !o.value) o.value = /id="rtask"[^>]*value="([^"]*)"/.exec(this.innerHTML)?.[1] ?? ""; return o; }, addEventListener(k, f) { (on[k] ||= []).push(f); }, dispatchEvent(e) { for (const f of on[e.type] || []) f(e); }, remove() {}, close() { this.open = false; },
      showModal() { this.open = true; setImmediate(() => { this.querySelector("#rtask"); const a = answers.shift(); if (typeof a === "string") parts["#rtask"].value = a; on.click.forEach((f) => f({ target: { closest: () => ({ dataset: { i: "0" } }) } })); }); } });
  } };
}
async function trace(p, { feet = false, scale = 60, answers = [], tilt = 0, plan = {}, u: more = {} } = {}, f) {
  const { u, data, img } = pixels(p); units(feet); const T = new Tool("show-home"), { rt } = T, had = globalThis.document; globalThis.document = page(answers, data); rt.k._hass.config = feet ? { unit_system: { length: "mi" } } : {};
  Object.assign(rt, { plan: normPlan({ v: 1, use: true, underlay: [{ ...u, rotation: (u.rotation || 0) + tilt, storey: 0, media: MEDIA, op: 0.5, ...more }], ...plan }), kr: "k1", hist: [], forward: [], view: { s: scale, cx: 3, cz: 3 }, ulImage: () => img, ulCorner: () => [], tools: "room" }); T.said.length = 0; rt.tallySuggestion();
  T.px = (q) => rt.toSk(q).map(Math.round); const wait = async () => { for (let i = 0; i < 6; i++) await new Promise((r) => setImmediate(r)); };
  T.down = (q) => T.page.send("pointerdown", T.px(q)); T.move = (q) => T.page.send("pointermove", T.px(q)); T.up = async (q) => { T.page.send("pointerup", T.px(q)); await wait(); };
  T.drag = async (a, b) => { T.down(a); T.move([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]); T.move(b); await T.up(b); };
  try { await f(T, rt); } finally { T.stop(); globalThis.document = had; units(false); }
}
const near = (a, b, e, why) => assert.ok(Math.abs(a - b) <= e + 1e-9, `${why}: ${a} is not ${b}`), plain = PLANS[0], line = (x0, z0, x1, z1) => [x0, z0, x1, z1, 20];
/** How thick the wall in the picture is along a side of a room. */
const thick = (p, k, v) => p.walls.find((w) => (k ? w[1] === w[3] && w[1] === v : w[0] === w[2] && w[0] === v))[4];

for (const feet of [false, true]) test(`the rooms in ten pictures are right within a centimetre at every zoom, though the finger is three pixels beside the wall${feet ? ", in feet and inches" : ""}`, async () => {
  let rooms = 0, worst = 0;
  for (const p of PLANS) for (const scale of [30, 60, 120, 300]) for (const [i, j] of [[0, 0], [3, -3], [-3, 2]]) await trace(p, { feet, scale }, async (T, rt) => {
    for (const [x0, z0, x1, z1] of p.rooms) {
      const why = `${p.name}, ${scale} pixels to a metre, ${i} and ${j} beside`, n = rt.plan.room.length, was = T.text(); rt.tools = "room"; await T.drag([x0 + i / scale, z0 + j / scale], [x1 + j / scale, z1 + i / scale]); assert.equal(rt.plan.room.length, n + 1, why);
      const r = rt.plan.room[n], xs = r.p.map((q) => q[0]), zs = r.p.map((q) => q[1]); near(Math.min(...xs), x0, 0.0055, why); near(Math.max(...xs), x1, 0.0055, why); near(Math.min(...zs), z0, 0.0055, why); near(Math.max(...zs), z1, 0.0055, why);
      if (n === 0) { rt.undo(); const less = JSON.parse(T.text()), had = JSON.parse(was); assert.deepEqual([less[0].wallList, less[0].room], [had[0].wallList, had[0].room], why); rt.doAbout(); }
    }
    for (const plan of [rt.plan, planForm(copy(planToStorage({ ...rt.plan, north: 1, bodyList: [{ ...rt.plan.bodyList[0], nameLabel: "House" }] })))]) p.rooms.forEach(([x0, z0, x1, z1], k) => {
      const s = insideSize(plan.room[k].p, plan.wallList, true), why = `${p.name}, room ${k + 1}, ${scale}, ${i}`, w = x1 - x0 - (thick(p, 0, x0) + thick(p, 0, x1)) / 2, d = z1 - z0 - (thick(p, 1, z0) + thick(p, 1, z1)) / 2;
      near(s.width, w, 0.01, why + " width"); near(s.depth, d, 0.01, why + " depth"); rooms++; worst = Math.max(worst, Math.abs(s.width - w), Math.abs(s.depth - d));
    });
  });
  assert.ok(rooms >= 240, `${rooms}`); console.log(`# ${rooms} rooms, at worst ${(worst * 100).toFixed(2)} cm`);
});
test("a wall that is dragged stands in the middle of the one in the picture, also where that has a door or a window", async () => {
  for (const p of [PLANS[1], PLANS[2]]) for (const scale of [30, 60, 120]) for (const beside of [-3, 0, 3]) for (const [x0, z0, x1, z1] of p.walls) await trace(p, { scale }, async (T, rt) => {
    rt.tools = "wall"; await T.drag([x0 + beside / scale, z0 + beside / scale], [x1 + beside / scale, z1 + beside / scale]); assert.equal(rt.plan.wallList.length, 1); const w = rt.plan.wallList[0], k = x0 === x1 ? 0 : 1; near(w.a[k], [x0, z0][k], 0.0055, `${p.name} ${scale} ${beside}`); assert.equal(w.a[k], w.b[k], "and is straight");
  });
});
test("it is shown and said while the finger is on the wall, and the finger can go on past it", async () => {
  await trace(plain, { scale: 100 }, async (T, rt) => {
    const strokes = []; const x = { save() {}, restore() {}, setLineDash() {}, beginPath() {}, moveTo(...q) { strokes.push(q); }, lineTo(...q) { strokes.push(q); }, stroke() {} }, shown = () => { strokes.length = 0; rt.pictureWallDraw(x, "red"); return strokes.length; };
    T.down([1.02, 1.03]); T.move([3, 3]); assert.equal(shown(), 0, "nothing in the middle of the floor"); T.move([5.26, 3]); assert.ok(shown() > 0); assert.match(rt.middleSaid(), /In the middle of the wall in the picture/); assert.equal(rt.mark[0], 5.3);
    const upright = strokes.map((q) => q[0]); near(Math.min(...upright), rt.toSk([5.25, 0])[0], 0.6, "its left side"); near(Math.max(...upright), rt.toSk([5.35, 0])[0], 0.6, "its right side");
    const free = []; for (let v = 4.9; v < 5.75; v += 0.01) { T.move([v, 3]); if (rt.mark[0] === 5.3 && shown()) free.push(v); else assert.ok(Math.abs(rt.mark[0] - v) <= 0.051, `at ${v} it is ${rt.mark[0]}`); } assert.ok(free[0] >= 5.16 && free.at(-1) <= 5.44, `held from ${free[0]} to ${free.at(-1)}`); T.move([5.6, 3]); assert.equal(shown(), 0); assert.equal(rt.middleSaid(), "");
    await T.up([5.6, 3.4]); near(Math.max(...rt.plan.room[0].p.map((q) => q[0])), 5.6, 0.011, "it is drawn past the wall");
  });
});
test("a wall and a corner that are there already are dragged to the middle too, and Undo gives exactly the same drawing", async () => {
  const P = [[1, 1], [4.9, 1], [4.9, 4.7], [1, 4.7]], plan = { wallList: P.map((a, i) => ({ id: "v" + i, a, b: P[(i + 1) % 4], t: 0.1 })), room: [{ id: "r1", nameLabel: "One", p: P }] };
  for (const scale of [30, 60, 120]) for (const beside of [-3, 0, 3]) await trace(plain, { scale, plan }, async (T, rt) => {
    const was = T.text(), to = 5.3 + beside / scale; rt.tools = "choose"; rt.selected = { type: "wall", id: "v1" }; await T.drag([4.9, 2.6], [to, 2.6]); assert.deepEqual([rt.plan.wallList[1].a[0], rt.plan.wallList[1].b[0], rt.plan.room[0].p[1][0]], [5.3, 5.3, 5.3], `${scale} ${beside}`); assert.equal(rt.hist.length, 1); rt.undo(); assert.equal(T.text(), was);
    rt.selected = null; await T.drag([4.9, 2.6], [5.75, 2.6]); assert.ok(Math.abs(rt.plan.wallList[1].a[0] - 5.3) > 0.1 || rt.plan.wallList[1].a[0] === 4.9, "past the wall"); while (rt.hist.length) rt.undo(); assert.equal(T.text(), was);
  });
});
const W = [[1, 1, 7, 1, 0.12], [1, 5, 7, 5, 0.12]], base = { mpp: 0.01, rooms: [[1, 1, 7, 5]] };
test("where it is not certain the point stays where it would have been without the picture's walls", async () => {
  const HARD = { "two thin lines": { ...base, walls: [W[1]], extra: [line(1, 0.94, 7, 0.955), line(1, 1.045, 7, 1.06)] }, "two leaves": { ...base, walls: [W[1]], extra: [line(1, 0.85, 7, 0.95), line(1, 1.05, 7, 1.15)] }, "a leaf and a thin line": { ...base, walls: W, extra: [line(1, 0.78, 7, 0.795)] }, "black and grey": { ...base, walls: W, extra: [[1, 1.06, 7, 1.2, 140]] },
    pale: { ...base, black: 200, walls: W }, hatched: { ...base, walls: [W[1]], extra: Array.from({ length: 150 }, (_, i) => line(1 + i * 0.04, 0.94, 1.012 + i * 0.04, 1.06)) }, "big letters": { ...base, walls: [W[1]], extra: Array.from({ length: 8 }, (_, i) => line(2 + i * 0.4, 0.9, 2.3 + i * 0.4, 0.97)) }, "askew by half a degree": { ...base, walls: W, tilt: 0.5 }, "askew by 2 degrees": { ...base, walls: W, tilt: 2 }, "turned 45 degrees": { ...base, walls: W, tilt: 45 }, empty: { ...base, walls: W, black: 250 } };
  for (const [name, p] of Object.entries(HARD)) for (const scale of [30, 60, 120]) await trace(p, { scale, tilt: p.tilt }, async (T, rt) => {
    for (const x of [2, 3.3, 4.7, 6]) for (const o of [-0.12, -0.04, 0, 0.07]) { const [sx, sy] = T.px([x, 1 + o]), q = rt.snap(sx, sy).p; assert.ok(!rt.onWall, `${name} ${scale} ${x} ${o}`); const none = rt.ulImage; rt.ulImage = () => null; assert.deepEqual(q, rt.snap(sx, sy).p); rt.ulImage = none; }
  });
});
test("shelves, a bed and a counter against a wall do not move its middle", async () => {
  for (const extra of [[line(1, 1.06, 2.5, 1.36), line(4, 1.06, 7, 1.36)], [line(1, 1.06, 5.5, 1.66)], [line(3, 1.06, 5, 1.16)]]) await trace({ ...base, walls: W, extra }, { scale: 60 }, async (T, rt) => { let on = 0; for (let x = 1.2; x < 7; x += 0.2) for (const o of [-0.1, 0, 0.05]) { const [sx, sy] = T.px([x, 1 + o]); rt.snap(sx, sy); const w = rt.onWall?.walls.find((q) => q.k === 1); if (w) { on++; near(w.v, 1, 0.0055, `${x}`); } } if (extra.length === 1 && extra[0][2] === 5) assert.ok(on > 0); });
});
test("a picture that is hidden, without a scale, or cannot be read changes nothing", async () => {
  const at = async (opt, f) => { let q; await trace(plain, { scale: 60, ...opt }, async (T, rt) => { f?.(rt); q = rt.snap(...T.px([5.27, 3])).p; assert.ok(!rt.onWall); }); return q; };
  await at({ u: { isVisible: false } }); const fine = await at({}, (rt) => { rt.ulImage = () => null; }); assert.deepEqual(await at({}, (rt) => { rt.unscaledPictures = new Set([MEDIA]); }), fine); assert.deepEqual(await at({}, (rt) => { globalThis.document.createElement = () => { throw new Error("no canvas"); }; }), fine);
});
test("a thin wall between two rooms with thick outside walls gets its own thickness, and it is said, but not when another thickness was answered", async () => {
  const p = PLANS[2]; await trace(p, { scale: 60 }, async (T, rt) => { for (const [x0, z0, x1, z1] of p.rooms) await T.drag([x0, z0], [x1, z1]); const t = new Set(rt.plan.wallList.map((w) => w.t)); assert.deepEqual([...t].sort(), [0.12, 0.3]); assert.ok(T.said.some((s) => /Thickness from the picture: (12|30) cm/.test(s)), T.said.join("|")); });
  await trace(p, { scale: 60, answers: ["20"] }, async (T, rt) => { for (const [x0, z0, x1, z1] of p.rooms) await T.drag([x0, z0], [x1, z1]); assert.ok(rt.plan.wallList.every((w) => w.t === 0.2)); });
});
test("the look in a picture is quick enough for every move of a finger", async () => { await trace(PLANS[7], { scale: 60 }, async (T, rt) => {
  // The work is counted, not the time: a computer that is busy with something else gives the same numbers. shades: pixels that are looked at. places: where the shade is worked out, two sums for each. sums: comparisons between the edges that are found.
  let shades = 0, places = 0, sums = 0, pictures = 0; const page = globalThis.document, make = page.createElement; page.createElement = (tag) => { if (tag === "canvas") pictures++; return make.call(page, tag); };
  rt.snap(...T.px([1, 1])); assert.equal(pictures, 1); const { grey } = rt.shade, { abs, floor } = Math; rt.shade.grey = (x, y) => { shades++; return grey(x, y); }; Math.abs = (v) => { sums++; return abs(v); }; Math.floor = (v) => { places += 0.5; return floor(v); };
  try { for (let i = 0; i < 200; i++) rt.snap(...T.px([1 + (i % 20) * 0.35, 3.8])); } finally { Math.abs = abs; Math.floor = floor; }
  console.log(`# each move: ${shades / 200} pixels, ${places / 200} places, ${sums / 200} comparisons`); assert.equal(pictures, 1, "the picture is read once, not for every move"); assert.ok(shades > 0 && shades / 200 < 125000, `${shades / 200} pixels`); assert.ok(places > 0 && places / 200 < 125000, `${places / 200} places`); assert.ok(sums > 0 && sums / 200 < 700, `${sums / 200} comparisons`);
}); });
