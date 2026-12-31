/* A house with round walls, from the file to the finished house: fn/wall-arc.js, fn/round-build.js and those who read the walls. The numbers of the arc itself are checked in round-wall.test.mjs. */
import test from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
globalThis.self ??= globalThis;
const F = "../custom_components/windowlit/www/windowlit/fn/", load = (f) => import(F + f + ".js");
const { bendWall, lengthOf, nearest, openingAt, pointAt, curveOf } = await load("round-wall"), { flat, sideOf } = await load("wall-arc"), { roundView } = await load("round-build");
const { buildHouse, buildHouseEverything, inside, normPlan, planMode, readPlan } = await load("planbuild"), { outerWalls } = await load("planbuild-materials"), { planToStorage } = await load("planbuild-format"), { check, told, english } = await load("plan-check");
const far = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]), near = (a, b, by, s = "") => assert.ok(Math.abs(a - b) <= by, `${a} is not ${b} ${s}`), byId = (l, id) => l.find((q) => q.id === id);
const wall = (id, a, b, x = {}) => ({ id, a, b, t: 0.2, storey: 0, ...x }), box = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const HOUSE = { ceilHeight: 2.4, storeys: 1, roof: "flat", wallList: [wall("n", [0, 0], [6, 0]), wall("e", [6, 0], [6, 4]), wall("s", [6, 4], [0, 4]), wall("v", [0, 4], [0, 0]), wall("m", [3, 0], [3, 4], { t: 0.1 })], room: [{ id: "left", nameLabel: "Left", p: box(0, 0, 3, 4) }, { id: "right", nameLabel: "Right", p: box(3, 0, 6, 4) }],
  openings: [{ id: "d", wall: "n", type: "door", pos: 1.5, width: 0.9, height: 2 }, { id: "f", wall: "n", type: "windowPane", pos: 4.5, width: 1.2, height: 1.2, sill: 0.9 }, { id: "i", wall: "m", type: "door", pos: 2, width: 0.8, height: 2 }] };
/** The drawing with one wall round. */
const bent = (p, id, arc) => { const n = normPlan(p), s = bendWall({ walls: n.wallList, rooms: n.room, openings: n.openings }, id, arc); return s.ok ? normPlan({ ...n, wallList: s.walls, room: s.rooms, openings: s.openings }) : null; };
const HOMES = []; for (const f of (await readdir(new URL("../demo_homes/", import.meta.url))).filter((n) => n.endsWith(".json")).sort()) { const raw = JSON.parse(await readFile(new URL("../demo_homes/" + f, import.meta.url))), v = raw.plan ?? raw.drawing ?? (raw.walls || raw.wallList ? raw : Object.values(raw).find((x) => x && (x.walls || x.wallList))); if (v) HOMES.push([f, await readPlan(v)]); }
const names = (d, re) => new Set(d.object.map((o) => o.n).filter((n) => re.test(n))).size, KINDS = [/^golv_/, /^vagg_(?!foder|glas)/, /^vagg_glas_/, /^fonster_/, /^dorr/, /^glas_karm/];
/** The corners that two pieces, or a round wall and the wall in its corner, are cut in, in cm in the finished house: where w ends at i, to the side k of its middle. */
const cutPoint = (w, i, k, m) => { const L = far(w.a, w.b), u = [(w.b[0] - w.a[0]) / L, (w.b[1] - w.a[1]) / L], p = i ? w.b : w.a, s = w.cut[i][0] + w.cut[i][1] * k; return m([p[0] + u[0] * s - u[1] * k, p[1] + u[1] * s + u[0] * k]).map((v) => v * 100); };
const has = (o, [x, z], by) => [o.d, o.core || []].flat().some((q) => { for (let i = 0; i < q.p.length; i += 3) if (Math.abs(q.p[i] - x) <= by && Math.abs(q.p[i + 2] - z) <= by) return true; return false; });

test("saved and read again it is the same drawing, and a drawing without round walls has nothing new in its file", async () => {
  for (const arc of [25, 70, 180, -40]) { const p = bent(HOUSE, "n", arc), kept = JSON.stringify(planToStorage(p)); assert.match(kept, /"arc":/); assert.match(kept, /"along":/); const back = await readPlan(JSON.parse(kept)); assert.deepEqual([back.wallList, back.openings, back.room], [p.wallList, p.openings, p.room]); assert.equal(JSON.stringify(planToStorage(back)), kept); assert.equal(JSON.parse(kept).v, 2); }
  for (const [f, p] of [["made up", normPlan(HOUSE)], ...HOMES]) { const kept = JSON.stringify(planToStorage(p)); assert.doesNotMatch(kept, /"(arc|along)":/, f); if (f !== "made up") assert.equal(JSON.stringify(planToStorage(await readPlan(JSON.parse(kept)))), kept, f); assert.equal(roundView(p), p, f); }
});
test("a door near the end of a round wall stays there", () => {
  const p = bent(HOUSE, "n", 120), L = lengthOf(byId(p.wallList, "n")), q = normPlan({ ...p, openings: p.openings.map((o) => (o.id === "f" ? { ...o, pos: L - 0.8 } : o)) }); assert.ok(L > 7); near(byId(q.openings, "f").pos, L - 0.8, 0.002); assert.ok(byId(normPlan({ ...p, openings: [{ ...byId(p.openings, "f"), pos: 99 }] }).openings, "f").pos < L - 0.6);
});
test("a file by hand: how much a wall turns is looked at, and a door is found by its place", () => {
  const file = (arc, o = {}) => ({ v: 2, bodies: [{ id: "k1", floors: 1, ceiling: 2.4 }], walls: [{ id: "n", a: [0, 0], b: [4, 0], t: 0.15, floor: 0, arc }, { id: "e", a: [4, 0], b: [4, 4], t: 0.15, floor: 0 }, { id: "s", a: [4, 4], b: [0, 4], t: 0.15, floor: 0 }, { id: "v", a: [0, 4], b: [0, 0], t: 0.15, floor: 0 }], openings: [{ id: "f", wall: "n", type: "window", width: 0.6, height: 1, sill: 0.9, ...o }] });
  assert.equal(check(file(90, { pos: 2 })).plan.wallList[0].arc, 90); assert.deepEqual(check(file(90, { pos: 2 })).wrong, []);
  for (const v of [270, "x"]) { const r = check(file(v, { pos: 2 })); assert.ok(told(r.wrong, english).some((s) => /arc.*between -180 and 180 degrees/.test(s)), JSON.stringify(told(r.wrong, english))); assert.ok(!r.plan.wallList[0].arc); }
  const w = { a: [0, 0], b: [4, 0], arc: 90 }, L = lengthOf(w), at = pointAt(w, L * 0.7).p, r = check(file(90, { at })); assert.deepEqual(told(r.wrong, english), []); near(r.plan.openings[0].pos, L * 0.7, 0.01, "where the point is along the wall");
});
test("the example homes with one outer wall at a time round: as many rooms, walls, doors and windows, and no gap in a joint or a corner", async () => {
  let houses = 0, joints = 0;
  for (const [f, home] of HOMES) {
    const was = await buildHouseEverything(home); let turn = 0;
    for (const o of outerWalls(home)) for (const arc of [[25, 70][turn++ % 2]]) {
      const p = bent(home, o.id, arc), tag = `${f} ${o.id} ${arc}`; if (!p) continue; houses++; const d = await buildHouseEverything(p);
      for (const re of KINDS) assert.equal(names(d, re), names(was, re), `${tag} ${re}`); assert.deepEqual([d.room.length, d.openings.length, Object.keys(d.openingRooms).sort()], [was.room.length, was.openings.length, Object.keys(was.openingRooms).sort()], tag); assert.doesNotMatch(JSON.stringify(d), /_r1"/, tag);
      const v = roundView(p), { m } = planMode(p), P = v.wallList.filter((w) => w.of === o.id), own = d.object.find((x) => x.n === "vagg_" + o.id); if (!own || o.glass) continue;
      for (let i = 1; i < P.length; i++) for (const k of [-1, 1]) { const at = k * P[i].t / 2, a = cutPoint(P[i - 1], 1, at, m), b = cutPoint(P[i], 0, at, m); joints++; assert.ok(far(a, b) < 0.01, `${tag}: the pieces ${i} and ${i + 1} are cut in the same plane`); assert.ok(has(own, a, 0.08), `${tag}: the wall reaches the joint ${i}`); }
      for (const [w, i] of [[P[0], 0], [P.at(-1), 1]]) if (w.cut?.[i]) for (const k of [-1, 1]) assert.ok(has(own, cutPoint(w, i, k * w.t / 2, m), 0.08), `${tag}: the wall reaches its corner`);
    }
  }
  assert.ok(houses > 25 && joints > 150, `${houses} houses, ${joints} joints`);
});
test("a round wall is one thing to tap, with one facade, and its door and its window are its own", async () => {
  const p = bent({ ...HOUSE, wallList: HOUSE.wallList.map((w) => (w.id === "n" ? { ...w, facade: "brick", inside: [{ room: "left", colour: "#aabbcc" }, { room: "right", colour: "#ccbbaa" }] } : w)) }, "n", 70), d = await buildHouseEverything(p), mine = d.object.filter((o) => /_n(_|$)/.test(o.n)).map((o) => o.n);
  assert.equal(mine.filter((n) => n === "vagg_n").length, 1); assert.equal(new Set(mine).size, mine.length, mine.join()); assert.ok(!mine.some((n) => /_r\d/.test(n)));
  assert.ok(Object.values(d.groups).flat().every((n) => d.object.some((o) => o.n === n) || !/_r\d/.test(n))); for (const re of [/^dorr/, /^fonster_/]) assert.ok(names(d, re) >= 1, String(re));
});
test("a wall of glass has a post in each joint and is one object", async () => {
  const p = bent({ ...HOUSE, openings: [], wallList: HOUSE.wallList.map((w) => (w.id === "n" ? { ...w, glass: { post: 0.05, header: 0.1, posts: 2 } } : w)) }, "n", 70), d = await buildHouseEverything(p); assert.equal(d.object.filter((o) => o.n === "vagg_glas_n").length, 1); assert.ok(!d.object.some((o) => /_r\d/.test(o.n)));
});
test("a roof that slopes lies over the house, and what stands out has a flat one", async () => {
  for (const form of ["gableRoof", "hipRoof"]) { const home = { ...HOUSE, roof: form, roofPitch: 30, bodyList: [{ id: "k1", roof: { form, slope: 30 } }] }, wide = (d) => { const x = d.object.filter((o) => /^tak_(?!.*_bay)/.test(o.n)).flatMap((o) => o.d.flatMap((q) => q.p.filter((_, i) => i % 3 === 2))); return Math.max(...x) - Math.min(...x); };
    const was = await buildHouseEverything(normPlan(home)), d = await buildHouseEverything(bent(home, "n", 120)); assert.ok(d.object.some((o) => /_bay/.test(o.n)), form + ": the bay has a roof"); assert.ok(!was.object.some((o) => /_bay/.test(o.n))); near(wide(d), wide(was), 5, form + ": the roof is as deep as before"); }
});
test("what is in the way of a door, and what is said of it", async () => {
  const { roomToMove } = await load("room-to-move"), { detail } = await load("drawer-clearance"), p = bent({ ...HOUSE, openings: HOUSE.openings.map((o) => ({ ...o, out: 1 })) }, "n", 120), o = byId(p.openings, "d"), at = openingAt(byId(p.wallList, "n"), o).p, types = (await load("kit").then((K) => K.types?.()).catch(() => null)) || {};
  const flatPlan = normPlan(HOUSE), { m } = planMode(p); const seen = [[p, at], [flatPlan, [1.5, 0]]].map(([q, s]) => { const [x, z] = planMode(q).m(s); const h = roomToMove({ ...q, items: { a: { id: "a", type: "sofa", x, z: z + 0.5, r: 0, storey: 0, w: 2, d: 0.9 }, b: { id: "b", type: "sofa", x, z: z - 0.5, r: 0, storey: 0, w: 2, d: 0.9 } } }, types); return h.filter((k) => k.door?.id === "d" && k.kind === "swing"); });
  assert.equal(seen[0].length, seen[1].length, "as many as in the straight wall"); for (const h of seen[0]) { near(far(h.a, at), 0.45, 0.02, "it swings where the door is"); assert.ok(p.openings.includes(h.door), "the door of the drawing"); assert.ok(detail(h, p, []).split("<line").length > 8, "the wall is round in the picture"); } assert.ok(m);
});
test("doors, walls and corners in the other lists are where the round wall is", async () => {
  const p = bent(HOUSE, "n", 120), n = byId(p.wallList, "n"), out = curveOf(n).height, { picture } = await load("plan-paste"), svg = picture(p), said = [...svg.matchAll(/-?\d+\.\d+|-?\d+/g)].map((x) => +x[0]); assert.ok(out > 1.5); assert.ok(Math.min(...said) < -out + 0.1, "the small picture has room for it");
  const F_ = flat(n); assert.ok(F_.length > 6 && F_.every((w) => w.id === "n" && nearest(n, w.a).d < 1e-6)); assert.equal(flat(byId(p.wallList, "e"))[0], byId(p.wallList, "e")); assert.ok(sideOf(n, pointAt(n, 1).p, pointAt(n, 1.4).p)); assert.ok(!sideOf(n, n.a, n.b));
  const { setLevel, shifter } = await load("ground-follow"); assert.equal(typeof setLevel, "function"); const low = structuredClone(p); low.bodyList[0].floor = 0.5; const move = shifter(p, normPlan({ ...low })); if (move) { const [x, z] = planMode(p).m(pointAt(n, 3).p); assert.equal(typeof move(x, z, 1.2, true), "number"); }
});
test("the measures inside: the floor ends at the face of the round wall, and nobody is asked to measure along it", async () => {
  const { insideArea } = await load("room-inside"), { checkHouse } = await load("measure-check"), { receiptOf } = await load("plan-receipt"), p = bent(HOUSE, "n", 70), left = byId(p.room, "left"), n = byId(p.wallList, "n"), C = curveOf(n);
  // the floor counted in squares of 1 cm, more than half a wall from the middle of every wall
  let count = 0; const top = -C.height; for (let x = 0.005; x < 3; x += 0.01) for (let y = top + 0.005; y < 4; y += 0.01) if (inside([x, y], left.p) && p.wallList.every((w) => nearest(w, [x, y]).d > w.t / 2)) count++;
  near(insideArea(left.p, p.wallList), count / 1e4, 0.05); const { betweenEnds } = await load("room-inside"), S = normPlan(HOUSE); assert.equal(betweenEnds(byId(S.wallList, "n"), S.wallList), 5.8); assert.equal(betweenEnds(n, p.wallList), null); assert.equal(betweenEnds(byId(p.wallList, "e"), p.wallList), null); assert.equal(betweenEnds(byId(p.wallList, "s"), p.wallList), 5.8); const H = checkHouse(p); for (const r of H.rooms) assert.ok(r.spans.every(({ what }) => what.every((i) => i < byId(p.room, r.id).p.length))); assert.ok(H.rooms.every((r) => r.spans.length <= 2), "only the straight walls across from each other"); assert.ok(receiptOf);
});
test("a round wall is one wall in the file for other programs, where it is, with its door and its window in it", async () => {
  const { writeIfc } = await load("plan-export-ifc"), p = bent(HOUSE, "n", 70), a = writeIfc(normPlan(HOUSE)), b = writeIfc(p), n = (t, k) => (t.match(new RegExp("=IFC" + k + "\\(", "g")) || []).length;
  for (const k of ["WALL", "DOOR", "WINDOW", "OPENINGELEMENT", "SPACE"]) assert.equal(n(b, k), n(a, k), k); assert.doesNotMatch(b, /NaN|undefined|Infinity/);
  const rows = new Map([...b.matchAll(/^(#\d+)=IFC(\w+)\((.*)\);$/gm)].map((x) => [x[1], [x[2], x[3]]])), refs = (id) => (rows.get(id)[1].match(/#\d+/g) || []); let most = 0; for (const [id, [k]] of rows) if (k === "POLYLINE") most = Math.max(most, refs(id).length); assert.ok(most > 16, "its outline is round: " + most);
});
test("the text assistant leaves a round wall alone, and one measure of a house from the map does not make it straight", async () => {
  const { planFrom, refit } = await load("map-outline"), made = planFrom({ p: box(0, 0, 8, 6), holes: [], party: [false, false, false, false], t: 0.3, north: 0, cut: null }); assert.ok(made.ok, JSON.stringify(made).slice(0, 200));
  const p = normPlan(made.plan), first = p.wallList[0].id, r = bent(p, first, 40); assert.equal(refit({ ...r, kept: made.plan.kept }, r.room[0].id, "width", 7, "both").ok, false);
});
test("a file from Sweet Home 3D: one switch, off until the drawing tool can draw a round wall", async () => {
  const { ROUND } = await load("plan-import"), src = await readFile(new URL(F + "plan-import.js", import.meta.url), "utf8"); assert.equal(typeof ROUND, "boolean"); assert.equal(src.match(/ROUND \?/g).length, 1);
});
test("the 3D beside the drawing shows the wall round, and a tap on any part of it chooses the wall", async () => {
  const { THREE } = await import("./lamp-home.mjs"), D3 = await load("draw3d"), r3 = D3.r3Methods || Object.values(D3).find((x) => x && x.r3Build), seen = {};
  for (const [k, plan] of [["straight", normPlan(HOUSE)], ["bent", bent(HOUSE, "n", 70)]]) for (const sel of [null, "n"]) {
    const group = new THREE.Group(), mat = new Proxy({}, { get: (o, n) => (o[n] ||= Object.assign(new THREE.MeshBasicMaterial(), { name: String(n) })) }), said = {}, t = Object.assign(Object.create({}), r3, { plan, storey: 0, r3on: true, _mat: { doors: await load("drawer-doors"), surf: await load("drawer-surfaces"), edges: { preview() {} } }, r3Button() {}, r3Option: () => ({ roof: false, plot: false }), notify() {}, selected: sel ? { type: "wall", id: sel } : {}, r3: { group, mat, middle: new THREE.Vector3(), frame: 1, cv: { closest: () => ({ querySelector: () => null }), parentElement: { querySelector: () => null }, setAttribute: (a, v) => { said[a] = v; } } } });
    t.r3Build(); group.updateMatrixWorld(true); const walls = group.children.filter((c) => c.userData.v?.type === "wall"); assert.deepEqual([...new Set(walls.map((c) => c.userData.v.id))].sort(), ["e", "m", "n", "s", "v"], k); seen[k] = said["aria-label"]; const mine = walls.filter((c) => c.userData.v.id === "n"); if (sel) assert.ok(mine.every((c) => c.material.name === "choice"), "all of it is chosen");
    const z = Math.min(...mine.map((c) => new THREE.Box3().setFromObject(c).min.z)); near(z, k === "bent" ? -curveOf(byId(plan.wallList, "n")).height - 0.1 : -0.1, 0.03, k);
    // from outside no light comes through between the parts: a ray straight at each point of the outside of the wall, 1 m up or over the window
    if (k === "bent") { const n = byId(plan.wallList, "n"), L = lengthOf(n); for (let s = 0.1; s < L - 0.1; s += 0.004) { const q = pointAt(n, s), out = [q.u[1], -q.u[0]], ray = new THREE.Raycaster(new THREE.Vector3(q.p[0] + out[0], 2.25, q.p[1] + out[1]), new THREE.Vector3(-out[0], 0, -out[1])), hit = ray.intersectObjects(mine)[0]; assert.ok(hit && Math.abs(hit.distance - 0.9) < 0.042, `at ${s.toFixed(3)}: ${hit?.distance}`); } }
  }
  assert.match(seen.bent, /Walls: 5/); assert.equal(seen.bent, seen.straight);
});
test("without the parts that are fetched the house is built with what roundView gives", () => { const p = bent(HOUSE, "n", 70), d = buildHouse(roundView(p)); assert.ok(d.object.length > 5); });
