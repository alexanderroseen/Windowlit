/* The receipt of a home. What it says is compared with the drawing itself, counted here in another way: from the corners and the thickness of the walls, not from the model. */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL("http://localhost/"); globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} }; globalThis.sgD = ".";
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {}, key: () => null, length: 0 };
const W = "../custom_components/windowlit/www/windowlit/", F = W + "fn/", { receiptOf, receiptOfCard, receiptTable, receiptSheets, receiptHtml, percent } = await import(F + "plan-receipt.js"), { planForm } = await import(F + "planbuild-format.js"), { buildHouse } = await import(F + "planbuild.js"), { insideArea, insideSize, corners } = await import(F + "room-inside.js"), { withMeasure, drawnLength, checkHouse } = await import(F + "measure-check.js"), { planSheet, floorsOf } = await import(F + "plan-sheet.js"), { areaText, lengthText } = await import(F + "dimensions.js"), { demoSource, houseOutOfPlan } = await import(W + "datasource/demo.js");
const HOMES = ["show-home", "villa-1-storey", "flat-2-rooms", "flat-two-levels", "studio-stairs"], MI = { config: { unit_system: { length: "mi" } } }, near = (a, b, by, what) => assert.ok(Math.abs(a - b) <= by, `${what}: ${a} and ${b}`), level = (x) => x.storey || 0;
async function home(name) { const raw = JSON.parse(fs.readFileSync(new URL(`../demo_homes/${name}.json`, import.meta.url))), { hass } = await demoSource({ plan: raw, planName: name, language: "en", permanent: false }), plan = planForm(houseOutOfPlan(raw, "en").plan); return { plan, hass, data: await buildHouse(plan) }; }
const all = Object.fromEntries(await Promise.all(HOMES.map(async (n) => [n, await home(n)]))), rowsOf = (T) => T.rows.map((r) => (r.heading ? `# ${r.heading}` : [r.name, r.size || r.text, r.area].filter(Boolean).join(" | ")));

for (const name of HOMES) test(`${name}: every size and area is that of the drawing, in metres and in feet`, () => {
  const { plan, data, hass } = all[name], R = receiptOf(data, plan, { hass }); assert.equal(R.floors.flatMap((f) => f.rooms).length, plan.room.length); let sum = 0;
  for (const f of R.floors) {
    const walls = plan.wallList.filter((w) => level(w) === f.storey), first = plan.bodyList?.[0]?.id || "k1";
    for (const q of f.rooms) {
      const r = plan.room.find((x) => x.id === q.id), a = insideArea(r.p, walls), s = insideSize(r.p, walls); near(q.area, a, 0.02 + a * 0.002, `${r.id}, area`); assert.equal(q.outdoors, r.type === "balcony"); if (!q.outdoors) sum += a;
      if (s) { const d = [[q.w, q.d], [q.d, q.w]].map(([w, e]) => Math.max(Math.abs(w - s.width), Math.abs(e - s.depth))); near(Math.min(...d), 0, 0.011, `${r.id}, ${q.w} × ${q.d} and ${s.width} × ${s.depth}`); }
    }
    for (const b of f.buildings) {   // the walls with half their thickness, and a balcony as far as it is drawn
      const own = (x) => (x.body || first) === (b.id || first), sides = plan.room.filter((r) => level(r) === f.storey && own(r)).flatMap((r) => r.p.map((p, i) => [p, r.p[(i + 1) % r.p.length]])), to = (w, p) => Math.abs((w.b[0] - w.a[0]) * (p[1] - w.a[1]) - (w.b[1] - w.a[1]) * (p[0] - w.a[0])) / Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]);
      const beside = (w) => sides.some((s) => s.every((p) => to(w, p) < 0.02) && [0, 1].some((k) => Math.min(Math.max(s[0][k], s[1][k]), Math.max(w.a[k], w.b[k])) - Math.max(Math.min(s[0][k], s[1][k]), Math.min(w.a[k], w.b[k])) > 0.3)), shared = walls.filter((w) => !own(w) && beside(w)); assert.equal(b.shares, shared.length > 0 || walls.filter(own).some((w) => plan.room.some((r) => level(r) === f.storey && !own(r) && r.p.filter((p) => to(w, p) < 0.02).length > 1 && r.p.some((p, i) => { const q = r.p[(i + 1) % r.p.length]; return to(w, p) < 0.02 && to(w, q) < 0.02 && [0, 1].some((k) => Math.min(Math.max(p[k], q[k]), Math.max(w.a[k], w.b[k])) - Math.max(Math.min(p[k], q[k]), Math.min(w.a[k], w.b[k])) > 0.3); }))), `${b.name} shares a wall`);
      const P = [...[...walls.filter(own), ...shared].flatMap((w) => { const L = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]), n = [-(w.b[1] - w.a[1]) / L * w.t / 2, (w.b[0] - w.a[0]) / L * w.t / 2]; return (own(w) ? [w.a, w.b] : [sides.find((s) => s.every((p) => to(w, p) < 0.02))[0]]).flatMap((p) => [[p[0] + n[0], p[1] + n[1]], [p[0] - n[0], p[1] - n[1]]]); }), ...plan.room.filter((r) => level(r) === f.storey && own(r)).flatMap((r) => r.p)], span = (k) => Math.max(...P.map((p) => p[k])) - Math.min(...P.map((p) => p[k]));
      const d = [[b.w, b.d], [b.d, b.w]].map(([w, e]) => Math.max(Math.abs(w - span(0)), Math.abs(e - span(1)))); near(Math.min(...d), 0, 0.011, `${b.name || "the building"}, ${b.w} × ${b.d} and ${span(0)} × ${span(1)}`);
    }
  }
  near(R.area, sum, 0.1 + sum * 0.002, "all rooms");
  for (const h of [null, MI]) {
    const T = receiptTable(h, R), text = rowsOf(T).join("\n"); assert.doesNotMatch(text, /NaN|undefined|null|Infinity|\{/); assert.equal(/ft²/.test(text), h === MI); assert.equal(/\d m²|\d m\b/.test(text), h !== MI);
    // The same numbers as on the drawing with measures.
    for (const s of floorsOf(data)) for (const b of R.floors.find((f) => f.storey === s).buildings) { const svg = planSheet(data, s, { h }).svg; assert.ok(svg.includes(`>${lengthText(h, b.w)}<`) || svg.includes(`>${lengthText(h, b.d)}<`)); }
    const back = (t) => { const m = /^(\d+)′ (\d+)″$/.exec(t); return m ? (m[1] * 12 + +m[2]) * 0.0254 : parseFloat(t); }, unit = h ? 0.0127 : 0.005, rooms = R.floors.flatMap((f) => f.rooms);
    for (const q of rooms) { const row = T.rows.find((r) => r.name?.startsWith(q.name) && r.size === `${lengthText(h, q.w)} × ${lengthText(h, q.d)}` && r.area === areaText(h, q.area)); assert.ok(row, q.name); const [w, d] = row.size.split(" × ").map(back); near(w, q.w, unit + 1e-9, q.name); near(d, q.d, unit + 1e-9, q.name); near(parseFloat(row.area.replace(/,/g, "")) * (h ? 0.09290304 : 1), q.area, h ? 0.047 : 0.051, q.name); }
  }
});
test("a home that is measured room by room: the share goes up, what is next is never something known, and at the end nothing is left", () => {
  for (const name of HOMES) {
    let { plan, data, hass } = all[name], share = -1, n = 0, R = receiptOf(data, plan, { hass }); plan = structuredClone(plan); const first = JSON.stringify(plan); assert.equal(R.measured.share, 0); assert.equal(R.measured.known, 0);
    for (; R.measured.next; n++) {
      assert.ok(n < 80, name); const next = R.measured.next, r = plan.room.find((x) => x.id === next.id), walls = plan.wallList.filter((w) => level(w) === level(r)), what = checkHouse(plan).next.what, m = drawnLength(r, walls, what); near(next.m, m, 0.006, name); assert.ok(next.why === "square" || R.measured.share < 1);
      if (Array.isArray(what)) assert.equal(next.corners.length, 2); r.measured = withMeasure(r, what, m); R = receiptOf(data, plan, { hass }); assert.ok(R.measured.share >= share); share = R.measured.share;
    }
    assert.equal(percent(share), 100); assert.equal(R.measured.known, R.measured.all); assert.ok(rowsOf(receiptTable(null, R)).includes("To measure next | Nothing: all is measured, also from corner to corner.")); assert.notEqual(JSON.stringify(plan), first);
  }
  assert.deepEqual([0, 0.0001, 0.5, 0.9998, 1].map(percent), [0, 1, 50, 99, 100]);
});
test("two measures that do not agree come before all others, and a guess is counted as one", () => {
  const { plan, data } = all["flat-2-rooms"], p = structuredClone(plan), r = p.room.find((x) => x.nameLabel === "Bathroom"), W = p.wallList; for (const [w, by] of [["width", 0], ["depth", 0], [[0, 2], 0.3]]) r.measured = withMeasure(r, w, drawnLength(r, W, w) + by); assert.equal(corners(r.p).length, 4);
  const R = receiptOf(data, p); assert.equal(R.measured.next.why, "disagree"); assert.match(rowsOf(receiptTable(null, R)).find((t) => t.startsWith("To measure next")), /^To measure next \| Bathroom: .* The measures in that room do not agree\.$/);
  const q = structuredClone(plan); for (const x of q.room) x.size_from = "guess"; assert.match(rowsOf(receiptTable(null, receiptOf(data, q))).join("\n"), /Still a guess \| \d+/); assert.doesNotMatch(rowsOf(receiptTable(null, receiptOf(data, plan))).join("\n"), /Still a guess/);
});
test("the links: rooms, sensors and things are counted, and what Home Assistant no longer has is named", () => {
  const { plan, data, hass } = all["show-home"], base = receiptOf(data, plan, { hass }).links; assert.deepEqual(base.rooms, [13, 13]); assert.deepEqual(base.openings, [plan.openings.filter((o) => o.ent && !o.passage).length, plan.openings.filter((o) => !o.passage).length]); assert.deepEqual(base.gone, []);
  const p = structuredClone(plan), o = p.openings.find((x) => !x.ent && !x.passage); o.ent = "binary_sensor.not_there"; p.room[0].area_id = "an_area_that_is_gone"; const L = receiptOf(data, p, { hass }).links; assert.deepEqual(L.gone, ["binary_sensor.not_there"]); assert.equal(L.openings[0], base.openings[0] + 1); assert.ok(L.rooms[0] <= 13);
  assert.equal(receiptOf(data, plan, {}).links.gone, null, "nothing is said to be gone before Home Assistant has answered"); assert.deepEqual(receiptOf(all["villa-1-storey"].data, all["villa-1-storey"].plan, { hass: all["villa-1-storey"].hass }).links.gone.filter((e) => e !== "cover.garageport"), []);
});
test("a home from a 3D file has its sizes and says nothing of what it does not know", async () => {
  const { data, plan, hass } = all["villa-1-storey"], T = rowsOf(receiptTable(null, receiptOf(data))); assert.ok(T.includes("# Outer measures")); assert.ok(!T.some((t) => /tape|Linked/.test(t)));
  assert.equal((await receiptOfCard({ _data: { ...data, drawn: false }, _plan: plan, _hass: hass })).measured, null); assert.ok((await receiptOfCard({ _data: data, _plan: plan, _hass: hass })).links); assert.equal((await receiptOfCard({ _data: data, _plan: null, _hass: hass })).links, null);
  const names = receiptOf(data, plan).floors[0].buildings.map((b) => b.name); assert.deepEqual(names, plan.bodyList.map((b) => b.nameLabel));
});
test("on paper: everything is on the sheets, inside the edges, no row on another, and names are escaped", () => {
  const { data, plan, hass } = all["show-home"], R = receiptOf(data, plan, { hass }); R.floors[0].rooms[0].name = "<b>A & B</b>"; R.links.gone = Array.from({ length: 30 }, (_, i) => `binary_sensor.a_very_long_name_of_a_sensor_that_is_not_there_${i}`); R.floors[1].rooms = Array.from({ length: 60 }, (_, i) => ({ ...R.floors[1].rooms[0], name: `Room ${i} with a name that is much too long to stand on one row of the receipt` }));
  for (const [h, paper, W, H] of [[null, "a4", 210, 297], [MI, "letter", 215.9, 279.4], [null, "a3", 297, 420]]) {
    const o = { paper, name: "My <home>", date: "30 December 2026", floorName: (s) => `Floor ${s + 1}` }, S = receiptSheets(h, R, o); assert.ok(S.length > 1); const T = receiptTable(h, R, o), text = S.map((s) => s.svg).join(""), found = [...text.matchAll(/<text[^>]*>([^<]*)</g)].map((m) => m[1]).join(" "); assert.ok(!text.includes("<b>")); for (const r of T.rows) for (const w of String(r.heading || r.name).split(" ")) assert.ok(found.includes(w.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")), w);
    for (const { svg, page } of S) { assert.deepEqual(page, [W, H]); let last = 0; for (const [, x, y, size, more] of svg.matchAll(/<text x="([\d.]+)" y="([\d.]+)" font-size="([\d.]+)" ([^>]*)>/g)) { assert.ok(+y <= H - 9.9 && +y >= 10 && +x >= 10 && +x <= W - 9.9, `${x} ${y}`); if (!more.includes("end") && +x === 10) { assert.ok(+y - last >= size - 0.01 || last === 0, `${y} after ${last}`); last = +y; } } }
  }
  assert.ok(receiptHtml(receiptTable(null, R)).includes("&lt;b&gt;A &amp; B")); assert.equal(receiptSheets(null, receiptOf(data, plan, { hass })).length, 1);
});
