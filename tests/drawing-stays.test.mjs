/* What is not changed in the drawing stays where it stands in 3D: the drawing tool itself, saved and read again, with something in every store by every wall. And the links of the list Unlinked: saved, in the file, in Undo, and never over
   those of another screen. More changes: STAYS_CHANGES=5000 STAYS_SEED=7 node --test tests/drawing-stays.test.mjs */
import test from "node:test";
import assert from "node:assert/strict";
import { CHANGES, HOMES, Tool, steps } from "./drawing-promises.mjs";
const F = "../custom_components/windowlit/www/windowlit/fn/", load = (n) => import(F + n), { planForm, planToStorage } = await load("planbuild-format.js"), { PLAN_KEY, DRAWN_CENTRE, buildHouse, buildHouseEverything, normPlan, planMode } = await load("planbuild.js"), H = await load("house-place.js");
const { asNew } = await load("old-words.js"), stays = await load("drawer-stays.js"), { still } = await load("left-behind.js"), { showLinks } = await load("unlinked-view.js"), { roadsOf } = await load("planbuild-neighbors.js"), { zbRecalc, frameIPlan } = await load("planbuild-ground.js"), { gpsPlace } = await load("pet-place.js"), { houseDegrees } = await load("mower.js");
const copy = (v) => JSON.parse(JSON.stringify(v)), N = Number(process.env.STAYS_CHANGES) || 1000, SEED = Number(process.env.STAYS_SEED) || 1, BUTTON = () => ({ dataset: {}, style: {}, classList: { toggle() {}, add() {}, remove() {} }, setAttribute() {}, removeAttribute() {}, getAttribute: () => null });
const at = (plan, w) => { const { m } = planMode(plan); return [...m(w.a), ...m(w.b)]; }, inScene = (plan) => {
  const { m } = planMode(plan);
  return new Map(plan.wallList.map(w => [w.id, { w, at: [...m(w.a), ...m(w.b)] }]));
}, apart = (a, b) => Math.max(...a.map((v, i) => Math.abs(v - b[i])));

/** Home Assistant with every store, and the tool on top of it as it is when somebody opens it. The stores are only changed by the tool. */
async function home(name, stores = {}, change = (p) => p) {
  const T = new Tool(name), S = T.S = { ...stores, [PLAN_KEY]: copy(planToStorage(normPlan({ ...copy(change(T.rt.plan)), use: true }))) }, { rt } = T;
  T.read = async () => planForm(await asNew(copy(S[PLAN_KEY]))); T.errors = [];
  Object.assign(rt.k, { _source: async () => ({}), _buildAbout: async () => {}, _readOut: async (key) => copy(S[key] ?? null), _error: (...a) => T.errors.push(a), _fmStorage: copy(S.sg_foremal || {}), _lampPos: S.sg_lampor_pos, _entPos: S.sg_enheter_pos,
    async _others(key, f, form) { let v = copy(S[key] ?? {}); if (key === PLAN_KEY) v = await asNew(v); if (form) v = form(v); const r = f(v); if (r && r.write === null) return v; v = (r && r.write) || v; S[key] = copy(form?.persist ? form.persist(v) : v); return v; } });
  rt.ulAfterSave = () => {}; rt.dlg.close = () => {}; rt.collisionShow = (now) => { rt.other = now; };
  T.open = async () => { rt.plan = await T.read(); rt.saved = JSON.stringify(rt.drawingPart(rt.plan)); rt.base = rt.cannon(rt.plan); rt.want = true; rt.hist = []; rt.forward = []; rt.other = null; rt.selected = null; rt.storey = Math.min(rt.storey, (rt.plan.storeys || 1) - 1); rt.k._plan = rt.plan; rt.tallySuggestion(); return T; };
  T.save = async (tail) => { const said = T.said.length; await rt.save(BUTTON(), tail); T.stop(); assert.deepEqual(T.errors.map((e) => String(e[1]?.stack || e)), []); return T.said.slice(said).join(" "); };
  return T.open();
}
/** Something by every wall, in every store that has places in the metres of the scene. */
function furnished(plan) {
  const S = { sg_foremal: {}, sg_lampor_pos: {}, sg_utelampor_pos: {}, sg_enheter_pos: {}, sg_nat_pos: {}, sg_kameror: { cameras: {} } }, KEYS = Object.keys(S);
  plan.wallList.forEach((w, i) => {
    const [x1, z1, x2, z2] = at(plan, w), L = Math.hypot(x2 - x1, z2 - z1); if (L < 0.5) return; const s = 0.3 + 0.4 * ((i * 7) % 10) / 10, x = x1 + (x2 - x1) * s - (z2 - z1) / L * 0.3, z = z1 + (z2 - z1) * s + (x2 - x1) / L * 0.3, id = "t" + i;
    S.sg_foremal["fm_" + id] = { type: "dresser", nameLabel: "Dresser " + i, x, z, y: 0.02, aimDir: Math.atan2(z2 - z1, x2 - x1) * -180 / Math.PI, m: [40, 40, 80], f: ["#ffffff", "#ffffff"] };
    S.sg_lampor_pos["light." + id] = [x, z, { modeKey: "own", h: 1.2 }]; S.sg_enheter_pos["sensor." + id] = [x, z, { modeKey: "own", h: 1.4 }]; S.sg_nat_pos["net_" + id] = [x, 1.1, z]; S.sg_utelampor_pos["light.s" + id] = [x, z, { p: [[x, 2, z]] }]; S.sg_kameror.cameras["camera." + id] = { modeKey: [x, z], height: 2 };
  });
  return { S, KEYS };
}
const flat = (S) => JSON.stringify([Object.values(S.sg_foremal).map((f) => [f.x, f.z]), Object.values(S.sg_lampor_pos).map((p) => p.slice(0, 2)), Object.values(S.sg_enheter_pos).map((p) => p.slice(0, 2)), Object.values(S.sg_nat_pos).map((p) => [p[0], p[2]]), Object.values(S.sg_utelampor_pos).map((p) => [p[0], p[1], p[2].p.map((q) => [q[0], q[2]])]), Object.values(S.sg_kameror.cameras).map((c) => c.modeKey)]);
/** The wall in 3D, as it is built: the box round it, in cm. */
function solid(plan) { const out = new Map(); for (const o of buildHouse(plan).object) { const m = /^vagg_(.+)$/.exec(o.n); if (!m) continue; const b = [Infinity, Infinity, -Infinity, -Infinity]; for (const { p } of o.d) for (let i = 0; i < p.length; i += 3) { b[0] = Math.min(b[0], p[i]); b[1] = Math.min(b[1], p[i + 2]); b[2] = Math.max(b[2], p[i]); b[3] = Math.max(b[3], p[i + 2]); } out.set(m[1], b); } return out; }

test(`${N} random changes in five homes: the walls that nobody touched stand where they stood, saved and read again, and so does everything by them`, async (t) => {
  let changes = 0, saves = 0, walls = 0, worst = 0, locked = 0, before = 0, built = 0; const had = globalThis.document; globalThis.document = { createElement: () => { throw new Error("nobody asks"); }, activeElement: null, addEventListener() {}, removeEventListener() {} };
  try {
    for (const [i, name] of HOMES.entries()) {
      const { S } = furnished((await home(name)).rt.plan), T = await home(name, S), { rt } = T; let done = 0, was = await T.read(), wasSolid = solid(was); const first = flat(T.S);
      for (const [n, [what, ...r]] of steps(SEED * 1000 + i * 77, N).entries()) {
        if (done >= N / HOMES.length) break; if (/^(remove the top floor|remove a building|house or apartment)$/.test(what)) continue;   // these ask first
        const text = T.text(); T.said.length = 0; await CHANGES[what][1](T, r); await new Promise((ok) => setImmediate(ok)); if (T.text() !== text) { changes++; done++; }
        if (n % 4 !== 3 && done < N / HOMES.length) continue;
        await T.save(); saves++; const now = await T.read(), A = inScene(was), B = inScene(now), nowSolid = solid(now), old = planMode({ ...was, origin: undefined }), auto = planMode({ ...now, origin: undefined }); if (now.origin) locked++; if (Math.hypot(auto.dx - old.dx, auto.dz - old.dz) > 0.01) before++;
        const alike = JSON.stringify([was.room.map((v) => [v.p, v.storey, v.type]), was.bodyList]) === JSON.stringify([now.room.map((v) => [v.p, v.storey, v.type]), now.bodyList]);
        for (const [id, { w, at: p }] of A) {
          const q = B.get(id); if (!q || apart([...w.a, ...w.b], [...q.w.a, ...q.w.b]) > 1e-9) continue; walls++; const by = apart(p, q.at); worst = Math.max(worst, by); assert.ok(by < 0.01, `${name}, change ${n} (${what}): ${id} is ${(by * 100).toFixed(1)} cm from where it was`);
          const a = wasSolid.get(id), b = nowSolid.get(id), k = Math.abs(w.a[0] - w.b[0]) < 1e-6 ? 0 : Math.abs(w.a[1] - w.b[1]) < 1e-6 ? 1 : null; if (!a || !b || !alike || k == null || w.t !== q.w.t) continue;   // its two faces: how long it is built depends on the corners it shares, and how thick on what is on its other side
          built++; const off = Math.max(Math.abs(a[k] - b[k]), Math.abs(a[k + 2] - b[k + 2])); assert.ok(off <= 1, `${name}, change ${n} (${what}): ${id} is built ${off} cm from where it was`);
        }
        assert.equal(flat(T.S), first, "nothing that is saved was moved"); was = now; wasSolid = nowSolid; if (!now.wallList.length) break; await T.open();
      }
    }
  } finally { if (had === undefined) delete globalThis.document; else globalThis.document = had; }
  assert.ok(changes >= N * 0.95 && walls > N && built > N / 20 && before > N / 50, `${changes} changes, ${walls} walls`); t.diagnostic(`${changes} changes, ${saves} times saved, ${walls} untouched walls looked at (${built} as they are built), at most ${(worst * 100).toFixed(3)} cm; ${before} times they would have gone without a place; ${locked} times the drawing had one`);
});

/** The outer wall furthest to the right, pulled by m metres as with a finger, with what hangs on it. Gives its id. */
function pull(T, m = 1) {
  const { rt } = T, X = Math.max(...rt.vg().flatMap((w) => [w.a[0], w.b[0]])), w = rt.vg().filter((v) => v.a[0] === X && v.b[0] === X && !v.arc).sort((a, b) => Math.abs(b.a[1] - b.b[1]) - Math.abs(a.a[1] - a.b[1]))[0], y = (w.a[1] + w.b[1]) / 2;
  T.finger("choose", [X, y + 0.013], [X + m / 2, y + 0.013], [X + m, y + 0.013]); return w.id;
}
const rows = async (T) => { const { review } = await load("plan-review.js"), { rt } = T; return review({ ...rt.plan, items: stays.itemsOf(rt) }, { hass: {}, things: stays.thingsIn(rt) }, { all: true }).filter((r) => r.sort === "left"); };

test("an outer wall 1 m further out: the other walls, their neighbours on the map and the picture of the furniture stay, before and after Save, and the list says what stood by it", async () => {
  for (const name of HOMES) {
    const { S } = furnished((await home(name)).rt.plan), w0 = (await home(name)).rt.plan.wallList[0].id, REST = { sg_ytor: { ["vagg:" + w0]: { colour: "#aa3300" } }, sg_vila_vy: { views: [{ eye: [3, 6, 9], target: [10, 1, 0] }] }, sg_vaxt_pos: { plant_1: [4, 0, 11] }, sg_klipp_bort: { a: [[1, 12], [2, 12], [2, 13]] } }, rest = copy(REST);
    const T = await home(name, { ...S, ...REST }), { rt } = T, was = await T.read(), { dx, dz } = planMode(was), id = pull(T), w = was.wallList.find((x) => x.id === id), now = rt.plan.wallList.find((x) => x.id === id);
    assert.ok(Math.abs(now.a[0] - w.a[0]) > 0.5, `${name}: ${id} is moved`); assert.deepEqual([planMode(rt.plan).dx, planMode(rt.plan).dz], [dx, dz], "in the tool before it is saved: doors and furniture are looked at there");
    const key = "fm_t" + was.wallList.findIndex((x) => x.id === id), before = await rows(T), row = before.find((r) => r.items.includes(key)); assert.ok(row, `${name}: ${JSON.stringify(before.map((r) => r.text))}`); assert.match(row.text, /cm further away since the wall was moved|goes through .* since the wall was moved/);
    const said = await T.save(), saved = await T.read(); assert.deepEqual([planMode(saved).dx, planMode(saved).dz], [dx, dz]); assert.deepEqual(saved.kept.home, { x: DRAWN_CENTRE[0], z: DRAWN_CENTRE[1] }); assert.equal(typeof said, "string"); assert.deepEqual(Object.fromEntries(Object.keys(rest).map((k) => [k, T.S[k]])), rest, "painted walls, plants, the no-go areas of the mower and the views of the screensaver are not written"); assert.ok(saved.wallList.some((x) => x.id === w0), "and the painted wall has its name");
    await T.open(); assert.equal(rt.changed(), false, "only opened"); assert.ok((await rows(T)).some((r) => r.items.includes(key)), "the list still says it when the drawing is opened again");
    rt.k._fmStorage[key].x += 1; assert.ok(!(await rows(T)).some((r) => r.items.includes(key)), "not when it has been moved"); rt.k._fmStorage[key].x -= 1;
    pull(T, -1); const back = rt.plan.wallList.find((x) => x.id === id); if (Math.abs(back.a[0] - w.a[0]) < 0.001) { assert.ok(!(await rows(T)).some((r) => r.items.includes(key)), "not when the wall is back"); }
  }
});

test("Undo and Redo take the place with them, and the drawing is the same text", async () => {
  const { S } = furnished((await home("flat-2-rooms")).rt.plan), T = await home("flat-2-rooms", S), { rt } = T, was = T.text(); pull(T); const now = T.text(); assert.ok(rt.plan.origin && rt.plan.kept.left); rt.undo(); assert.equal(T.text(), was); assert.equal(rt.changed(), false); rt.doAbout(); assert.equal(T.text(), now);
  await T.save(); rt.undo(); assert.equal(rt.plan.wallList.length, JSON.parse(was)[0].wallList.length); const at0 = at(JSON.parse(was)[0], rt.plan.wallList[0]); await T.save(); assert.deepEqual(at(await T.read(), rt.plan.wallList[0]), at0); assert.equal((await T.read()).origin, undefined, "the house is as it was, and needs no place");
});

test("a drawing that nobody changes is saved and built as before, and one that has slipped apart is not put right", async () => {
  for (const name of HOMES) {
    const T = await home(name), text = JSON.stringify(T.S[PLAN_KEY]), model = JSON.stringify(buildHouse(await T.read()).object); const plain = await T.read(); assert.deepEqual([plain.origin, plain.kept?.home], [undefined, undefined]); T.rt.nameRoom(T.rt.plan.room[0], "Library"); await T.save(); const now = await T.read(); assert.equal(now.origin, undefined, "a name moves nothing"); assert.equal(JSON.stringify(buildHouse(now).object), model);
  }
  // Slipped 50 cm in an older version: a dresser that stood by the left wall. It stays 50 cm off through the next change, neither more nor less.
  const T = await home("flat-2-rooms"), { rt } = T, w = rt.vg()[0], p = at(rt.plan, w), chest = { type: "dresser", nameLabel: "Dresser", x: (p[0] + p[2]) / 2 + 0.5, z: (p[1] + p[3]) / 2, y: 0, aimDir: 0, m: [80, 40, 80], f: ["#ffffff", "#ffffff"] }; T.S.sg_foremal = { fm_old1: chest }; rt.k._fmStorage = copy(T.S.sg_foremal); pull(T); await T.save();
  assert.deepEqual(T.S.sg_foremal.fm_old1, chest); assert.deepEqual(at(await T.read(), w), p);
});

test("the whole drawing moved on the paper moves nothing in 3D, and the house stands still when it is moved away from its garage", async () => {
  const T = await home("villa-1-storey"), { rt } = T, was = await T.read(), A = inScene(was), go = (list, by) => { const ids = new Set(list); rt.before(); rt.plan.wallList = rt.plan.wallList.map((w) => (ids.has(w.id) ? { ...w, a: [w.a[0] + by[0], w.a[1] + by[1]], b: [w.b[0] + by[0], w.b[1] + by[1]] } : w)); rt.after(""); };
  rt.plan.room = rt.plan.room.map((r) => ({ ...r, p: r.p.map(([x, z]) => [x + 3, z - 2]) })); go(rt.plan.wallList.map((w) => w.id), [3, -2]); assert.equal(rt.plan.origin, undefined, "no place is needed: its middle is where it was"); pull(T); await T.save(); let n = 0;
  for (const [id, { at: p, w }] of inScene(await T.read())) { const b = A.get(id); if (b && apart([...w.a, ...w.b], [b.w.a[0] + 3, b.w.a[1] - 2, b.w.b[0] + 3, b.w.b[1] - 2]) < 1e-6) { n++; assert.ok(apart(p, b.at) < 0.01, id); } } assert.ok(n > 5);
  const box = (id, x, z, w, d) => [[x, z], [x + w, z], [x + w, z + d], [x, z + d]].map((a, i, P) => ({ id: id + i, a, b: P[(i + 1) % 4], t: 0.2, storey: 0 })), two = { wallList: [...box("h", 0, 0, 10, 8), { id: "i", a: [5, 0], b: [5, 8], t: 0.1, storey: 0 }, { id: "j", a: [0, 4], b: [5, 4], t: 0.1, storey: 0 }, { id: "k", a: [5, 4], b: [10, 4], t: 0.1, storey: 0 }, { id: "l", a: [7, 0], b: [7, 4], t: 0.1, storey: 0 }, { id: "m", a: [8, 4], b: [8, 8], t: 0.1, storey: 0 }], room: [] }; two.wallList.push(...box("g", 14, 0, 3, 5));
  const moved = { ...two, wallList: two.wallList.map((w) => (w.id[0] === "g" ? w : { ...w, a: [w.a[0] - 1, w.a[1]], b: [w.b[0] - 1, w.b[1]] })) }; assert.deepEqual(H.movedBy(two, moved), [-1, 0]); H.hold(two, moved); assert.ok(apart(at(two, two.wallList[0]), at(moved, moved.wallList[0])) < 1e-9);
});

test("two houses each have a place of their own, and another drawing in the same house begins in the middle", async () => {
  const A = await home("flat-2-rooms"), B = await home("villa-1-storey"), b = JSON.stringify(B.S); pull(A); await A.save(); assert.equal(JSON.stringify(B.S), b); assert.ok((await A.read()).origin); pull(B, 0.6); await B.save(); assert.notDeepEqual((await A.read()).origin, (await B.read()).origin);
  await A.open(); const { rt } = A; rt.before(); Object.assign(rt.plan, { wallList: [["x1", [20, 20], [26, 20]], ["x2", [26, 20], [26, 25]], ["x3", [26, 25], [20, 25]], ["x4", [20, 25], [20, 20]]].map(([id, a, b]) => ({ id, a, b, t: 0.2, storey: 0 })), room: [{ id: "x", nameLabel: "New", area_id: "", storey: 0, p: [[20, 20], [26, 20], [26, 25], [20, 25]] }], openings: [] }); rt.after(""); assert.equal(rt.plan.origin, undefined); assert.equal(rt.plan.kept?.home, undefined); rt.undo(); assert.ok(rt.plan.origin);
  rt.before(); Object.assign(rt.plan, rt.emptied()); rt.after(""); assert.equal(rt.plan.origin, undefined, "an empty drawing has no place"); rt.want = false; await A.save(); assert.equal((await A.read()).origin, undefined);
});

test("what is changed on another screen: the place is counted from the drawing that is saved there", async () => {
  const { S } = furnished((await home("show-home")).rt.plan), T = await home("show-home", S), { rt } = T, was = await T.read(), P = planMode(was); pull(T, 0.8);
  const other = planForm(copy(T.S[PLAN_KEY])); for (const w of other.wallList) for (const k of ["a", "b"]) w[k] = [w[k][0], w[k][1]]; other.wallList.push({ id: "far", a: [30, 0], b: [33, 0], t: 0.2, storey: 0, body: "k1" }); H.hold(was, other); T.S[PLAN_KEY] = copy(planToStorage(normPlan(other))); assert.ok(T.S[PLAN_KEY].origin);
  await T.save(); assert.ok(rt.other, "it is said first"); await T.save(true); const now = await T.read(); assert.ok(!now.wallList.some((w) => w.id === "far")); assert.deepEqual([planMode(now).dx, planMode(now).dz], [P.dx, P.dz]);
});

test("the places in the Zigbee map stand still in the house when the plot gets wider", () => {
  const plan = planForm({ wallList: [["a", [0, 0], [8, 0]], ["b", [8, 0], [8, 6]], ["c", [8, 6], [0, 6]], ["d", [0, 6], [0, 0]]].map(([id, a, b]) => ({ id, a, b, t: 0.2, storey: 0 })), room: [{ id: "r", nameLabel: "R", storey: 0, p: [[0, 0], [8, 0], [8, 6], [0, 6]] }] }), wide = planForm(copy(plan)); wide.wallList[1].a[0] = wide.wallList[1].b[0] = wide.wallList[0].b[0] = wide.wallList[2].a[0] = 10; wide.room[0].p[1][0] = wide.room[0].p[2][0] = 10; H.hold(plan, wide);
  const spot = (p, q) => { const f = stays.frame(frameIPlan, p); return [f[0] + q[0] / 100 * (f[2] - f[0]), f[1] + q[1] / 100 * (f[3] - f[1])]; }, Z = { x: [40, 60] }, was = spot(plan, Z.x); assert.ok(zbRecalc(Z, stays.frame(frameIPlan, plan), stays.frame(frameIPlan, wide))); assert.ok(apart(was, spot(wide, Z.x)) < 0.01);
});

// ---------- the map ----------
const PLACE = { latitude: 52, longitude: 13 }, ML = 111320, on = (x, z) => [PLACE.latitude - z / ML, PLACE.longitude + x / (ML * Math.cos(52 * Math.PI / 180))], ring = (x, z, w, d) => [on(x, z), on(x + w, z), on(x + w, z + d), on(x, z + d), on(x, z)];
const OSM = { v: 1, own: { p: ring(-6, -4, 12, 8) }, buildings: [{ id: 1, type: "house", p: ring(20, -4, 10, 8) }], roads: [{ name: "Main Street", type: "residential", p: [on(-60, 30), on(60, 30)] }], woods: [] }, midOf = (d) => { const b = d.room.map((r) => r.box); return [(Math.min(...b.map((q) => q[0])) + Math.max(...b.map((q) => q[2]))) / 2, (Math.min(...b.map((q) => q[1])) + Math.max(...b.map((q) => q[3]))) / 2]; };
test("neighbours, streets, a pet and the house are counted from the same point, also with a place from the map, and they stand still when a wall is pulled", async () => {
  const build = (p) => buildHouseEverything(p, { lat: 52, lon: 13, neighbourhood: OSM }), gone = (d) => { const [x, z] = midOf(d), n = d.surroundings.neighbours[0].parts[0], r = d.surroundings.roads[0].p[0]; return [n[0] - x, n[1] - z, r[1] - z]; };
  for (const name of ["villa-1-storey", "show-home"]) {
    const T = await home(name), { rt } = T; rt.plan.north = 0; rt.plan.plot = null; await T.save(); const a = await build(await T.read()); assert.ok(apart(gone(a), [25, 0, 30]) < 0.02, `${name}: ${gone(a)}`); rt.k._hass.config = PLACE; rt.k._readOut = async (k) => (k === "sg_grannskap" ? OSM : copy(T.S[k] ?? null));
    const p = gpsPlace({ states: { "device_tracker.cat": { state: "home", attributes: { latitude: on(3, 12)[0], longitude: on(3, 12)[1], gps_accuracy: 3 }, last_updated: new Date().toISOString() } }, config: PLACE }, "device_tracker.cat", a), m = midOf(a); assert.ok(Math.abs(p.x - m[0] - 3) < 0.02 && Math.abs(p.z - m[1] - 12) < 0.02, JSON.stringify([p, m]));
    await T.open(); pull(T); await T.save(); const b = await build(await T.read()); assert.deepEqual(b.surroundings.neighbours[0].parts[0], a.surroundings.neighbours[0].parts[0]); assert.deepEqual(b.surroundings.geo.at, [...DRAWN_CENTRE]); const robot = [a, b].map((d) => houseDegrees({ config: PLACE }, d)); assert.deepEqual(robot[1], robot[0], "the map of the robot, and what a browser has learned about it, holds"); assert.deepEqual(robot[0].at, [...DRAWN_CENTRE]);
  }
  // From the map: 0 in the model is the home's place, and the first corner of the drawing is at origin.
  const box = [[0, 0], [12, 0], [12, 8], [0, 8]], own = planForm({ north: 0, origin: [-6, -4], wallList: box.map((a, i) => ({ id: "v" + i, a, b: box[(i + 1) % 4], t: 0.2, storey: 0 })), room: [{ id: "r1", nameLabel: "Room", storey: 0, p: box }] }), d = await build(own); assert.ok(apart(gone(d), [25, 0, 30]) < 0.02); assert.equal("at" in d.surroundings.geo, false);
  const far = copy(own); for (const w of far.wallList) for (const k of ["a", "b"]) w[k][0] += 5; for (const c of far.room[0].p) c[0] += 5; H.hold(own, far); const e = await build(normPlan(far)); assert.deepEqual(midOf(e), midOf(d), "the house, and what is in it, stands still in the model"); assert.ok(apart(gone(e), [20, 0, 30]) < 0.02, "and is 5 m nearer the neighbour, as it was drawn: " + gone(e)); assert.ok(roadsOf(OSM, { lat: 52, lon: 13 }).length);
});

// ---------- links ----------
/** So much of a page as the list Unlinked needs. */
function page() {
  const make = (tag) => { const on = {}, e = { tag, children: [], style: {}, textContent: "", isConnected: true, setAttribute(k,v) { e[k] = v; }, append(...l) { e.children.push(...l); }, appendChild(c) { e.children.push(c); return c; }, replaceChildren() { e.children = []; }, addEventListener(k, f) { on[k] = f; }, dispatchEvent() {}, focus() {}, click: () => on.click?.(), all: () => e.children.flatMap((c) => [c, ...c.all()]) }; return e; };
  const host = make("div"), button = { isConnected: true, nextElementSibling: host }, had = globalThis.document; globalThis.document = { createElement: make };
  return { host, button, press: async (text) => { const b = host.all().find((e) => e.tag === "button" && text.test(e.textContent)); assert.ok(b, `${text}: ${host.all().map((e) => e.textContent).join(" | ")}`); b.click(); await new Promise((ok) => setTimeout(ok, 5)); }, texts: () => host.all().map((e) => e.textContent).join(" | "), stop() { if (had === undefined) delete globalThis.document; else globalThis.document = had; } };
}
const LAMP = (x, z, more) => ({ type: "floorLamp", nameLabel: "Reading lamp", x, z, y: 0.02, aimDir: 0, m: [30, 30, 150], f: ["#ffffff", "#ffffff"], ...more });
/** A home with a floor lamp in its first room, and one light in that area. */
async function lit(more = {}, change) {
  const first = (await home("flat-2-rooms")).rt.plan, r = first.room[0], { dx, dz } = planMode(first), c = [0, 1].map((k) => r.p.reduce((s, p) => s + p[k], 0) / r.p.length), T = await home("flat-2-rooms", { sg_foremal: { fm_lamp1: LAMP(c[0] + dx, c[1] + dz, more) } }, change), { rt } = T, area = r.area_id || Object.values(T.areas).find((a) => a.name === r.nameLabel)?.area_id; assert.ok(area);
  Object.assign(rt.k._hass, { states: { "light.reading": { state: "on", attributes: { friendly_name: "Reading lamp" } }, "light.other": { state: "on", attributes: { friendly_name: "Other" } } }, entities: { "light.reading": { area_id: area }, "light.other": { area_id: "elsewhere" } } }); rt.plan.room[0].area_id = area; rt.saved = JSON.stringify(rt.drawingPart(rt.plan)); rt.base = rt.cannon(rt.plan); T.S[PLAN_KEY] = copy(planToStorage(normPlan({ ...copy(rt.plan), use: true }))); await T.open(); return T;
}
const list = async (T) => { const P = page(); await showLinks(T.rt, P.button, () => P.button); return P; };
test("a link to a lamp and Leave without a device are saved, and are there when the drawing is opened again", async () => {
  const T = await lit(), { rt } = T, P = await list(T); try {
    assert.match(P.texts(), /Reading lamp/); await P.press(/^Link device · Reading lamp/); assert.equal(stays.itemsOf(rt).fm_lamp1.ent, "light.reading"); assert.equal(T.S.sg_foremal.fm_lamp1.ent, undefined, "not before Save"); const linked = T.text(); rt.undo(); assert.equal(stays.itemsOf(rt).fm_lamp1.ent, undefined); assert.match(T.said.join(" "), /Undone: a link to a device changed/); rt.doAbout(); assert.equal(T.text(), linked);
    await T.save(); assert.equal(T.S.sg_foremal.fm_lamp1.ent, "light.reading"); assert.equal(rt.k._fmStorage.fm_lamp1.ent, "light.reading"); assert.ok(!JSON.stringify(T.S[PLAN_KEY]).includes("linkEdits"), "a link of the home is not in the drawing"); assert.equal(rt.changed(), false);
    rt.undo(); assert.equal(rt.changed(), true); assert.equal(stays.itemsOf(rt).fm_lamp1.ent, undefined); await T.save(); assert.equal(T.S.sg_foremal.fm_lamp1.ent, undefined, "undone after Save, and saved again");
  } finally { P.stop(); }
  const U = await lit(), Q = await list(U); try {
    const n = Number(/Unlinked \((\d+)\)/.exec(Q.texts())[1]); await Q.press(/^Leave without a device/); const m = Number(/Unlinked \((\d+)\)/.exec(Q.texts())[1]); assert.equal(m, n - 1); const key = U.rt.plan.kept.withoutDevice[0]; U.rt.undo(); assert.equal(U.rt.plan.kept?.withoutDevice, undefined); assert.match(U.said.join(" "), /Undone: what is meant to be without a device changed/); U.rt.doAbout(); await U.save(); await U.open(); assert.deepEqual(U.rt.plan.kept.withoutDevice, [key]);
    await showLinks(U.rt, Q.button, () => Q.button); assert.match(Q.texts(), new RegExp(`Unlinked \\(${m}\\)`)); assert.equal(U.rt.changed(), false);
  } finally { Q.stop(); }
});
test("a link is never written over one that another screen has made meanwhile, and that is said", async () => {
  for (const [other, want] of [[{ ent: "light.other" }, "light.other"], [null, undefined]]) {
    const T = await lit(), P = await list(T); try { await P.press(/^Link device · Reading lamp/); if (other) Object.assign(T.S.sg_foremal.fm_lamp1, other); else delete T.S.sg_foremal.fm_lamp1; const heard = []; T.rt.k._message = (t) => heard.push(t); await T.save(); assert.equal(T.S.sg_foremal.fm_lamp1?.ent, want); assert.match(heard.join(" "), /Not linked, because it was changed on another screen meanwhile: /); assert.equal(T.rt.changed(), false); } finally { P.stop(); }
  }
  // Moved on the other screen, and not linked: both are kept.
  const T = await lit(), P = await list(T); try { await P.press(/^Link device · Reading lamp/); T.S.sg_foremal.fm_lamp1.x += 0.5; const x = T.S.sg_foremal.fm_lamp1.x; await T.save(); assert.deepEqual([T.S.sg_foremal.fm_lamp1.ent, T.S.sg_foremal.fm_lamp1.x], ["light.reading", x]); } finally { P.stop(); }
});
test("a link that could not be written is said, and is not taken for saved", async () => {
  const T = await lit(), { rt } = T, P = await list(T); try {
    await P.press(/^Link device · Reading lamp/); const { _others } = rt.k, heard = []; rt.k._others = async (key, ...a) => { if (key === "sg_foremal") throw new Error("no contact"); return _others(key, ...a); }; rt.k._message = (t) => heard.push(t); await rt.save(BUTTON()); T.stop(); assert.deepEqual(T.errors.map((e) => e[0]), ["the links of the furniture"]); assert.match(heard.join(" "), /The drawing is saved, but not the links/); assert.equal(stays.itemsOf(rt).fm_lamp1.ent, undefined);
  } finally { P.stop(); }
});
test("a thing of the drawing itself is linked in the drawing", async () => {
  const T = await lit(); const { x, z } = T.S.sg_foremal.fm_lamp1; T.S.sg_foremal = {}; T.rt.k._fmStorage = {}; T.S[PLAN_KEY].items = { ...T.S[PLAN_KEY].items, fm_own1: LAMP(x, z) }; await T.open(); const P = await list(T); try { await P.press(/^Link device · Reading lamp/); await T.save(); assert.equal((await T.read()).items.fm_own1.ent, "light.reading"); assert.deepEqual(T.S.sg_foremal, {}); await T.open(); assert.equal(stays.itemsOf(T.rt).fm_own1.ent, "light.reading"); assert.equal(T.rt.changed(), false); } finally { P.stop(); }
});
test("the file has both choices, and the place of the house, and gives them back", async () => {
  const T = await lit(), { rt } = T, P = await list(T); let text = ""; try { await P.press(/^Link device · Reading lamp/); rt.before(); rt.plan.kept = { ...rt.plan.kept, withoutDevice: ["openings/o9"] }; rt.after(""); pull(T); } finally { P.stop(); }
  const had = [globalThis.document, globalThis.Blob, URL.createObjectURL, URL.revokeObjectURL]; globalThis.document = { createElement: () => ({ click() {}, remove() {} }) }; globalThis.Blob = class { constructor([t]) { text = t; } }; URL.createObjectURL = () => "blob:"; URL.revokeObjectURL = () => {}; rt.dlg.appendChild = () => {};
  try { await rt.exportAll(); } finally { if (had[0] === undefined) delete globalThis.document; else globalThis.document = had[0]; [, globalThis.Blob, URL.createObjectURL, URL.revokeObjectURL] = had; }
  const file = JSON.parse(text); assert.equal(file.furniture.fm_lamp1.ent, "light.reading"); assert.deepEqual(file.kept.withoutDevice, ["openings/o9"]); assert.equal(file.kept.linkEdits, undefined); assert.ok(file.origin); assert.equal(rt.k._fmStorage.fm_lamp1.ent, undefined);
  // Into a home with nothing in it: the lamp stands where it stood in the drawing, linked, and the house is in the middle as a new one is.
  const U = await home("flat-2-rooms", {}, (p) => ({ ...p, wallList: [], room: [], openings: [] })); U.rt.dlg.open = true; await U.rt.importAll({ files: [{ name: "home.json", size: text.length, text: async () => text }] }); await U.save(); const now = await U.read(), lamp = Object.values(U.S.sg_foremal)[0], inPlan = (p, f) => { const { dx, dz } = planMode(p); return [f.x - dx, f.z - dz]; };
  assert.equal(lamp.ent, "light.reading"); assert.ok(apart(inPlan(now, lamp), inPlan(rt.plan, T.S.sg_foremal.fm_lamp1)) < 0.01); assert.deepEqual(now.kept.withoutDevice, ["openings/o9"]); assert.equal(now.origin, undefined);
  const old = normPlan({ ...copy(rt.plan), kept: undefined, withoutDevice: ["items/a"] }); assert.deepEqual((await load("link-edits.js")).without(old), ["items/a"], "a file that has the list beside the drawing");
});
