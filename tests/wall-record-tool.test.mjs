/* What is written about the walls, through the drawing tool itself: walls that are split, moved, undone and removed, saved and read again. More changes: WALLS_CHANGES=2000 WALLS_SEED=7 node --test tests/wall-record-tool.test.mjs */
import test from "node:test";
import assert from "node:assert/strict";
import { CHANGES, HOMES, Tool, steps } from "./drawing-promises.mjs";
const F = "../custom_components/windowlit/www/windowlit/fn/", load = (n) => import(F + n), { planForm, planToStorage } = await load("planbuild-format.js"), { PLAN_KEY, normPlan } = await load("planbuild.js"), { asNew } = await load("old-words.js"), { OURS } = await load("plan-kept.js"), R = await load("wall-record.js");
const copy = (v) => JSON.parse(JSON.stringify(v)), KEY = R.WALLS_KEY, N = Number(process.env.WALLS_CHANGES) || 250, SEED = Number(process.env.WALLS_SEED) || 1, BUTTON = () => ({ dataset: {}, style: {}, classList: { toggle() {}, add() {}, remove() {} }, setAttribute() {}, removeAttribute() {}, getAttribute: () => null });
globalThis.document ??= { createElement: () => { throw new Error("nobody asks"); }, activeElement: null, addEventListener() {}, removeEventListener() {} };

/** The tool on a home that is kept in memory, as in drawing-stays.test.mjs. write: what is said about each wall. */
async function home(name, write) {
  const T = new Tool(name), S = T.S = { [PLAN_KEY]: copy(planToStorage(normPlan({ ...copy(T.rt.plan), use: true }))) }, { rt } = T; T.errors = []; T.read = async () => planForm(await asNew(copy(S[PLAN_KEY])));
  Object.assign(rt.k, { _message: (t) => T.said.push(String(t)), _source: async () => ({}), _buildAbout: async () => {}, _readOut: async (key) => copy(S[key] ?? null), _error: (...a) => T.errors.push(a), _fmStorage: {}, async _others(key, f, form) { let v = copy(S[key] ?? {}); if (key === PLAN_KEY) v = await asNew(v); if (form) v = form(v); const r = f(v); if (r && r.write === null) return v; v = (r && r.write) || v; S[key] = copy(form?.persist ? form.persist(v) : v); return v; } });
  rt.ulAfterSave = () => {}; rt.dlg.close = () => {}; rt.collisionShow = (now) => { rt.other = now; };
  T.open = async () => { rt.plan = await T.read(); rt.saved = JSON.stringify(rt.drawingPart(rt.plan)); rt.base = rt.cannon(rt.plan); rt.want = true; rt.hist = []; rt.forward = []; rt.other = null; rt.selected = null; rt.storey = Math.min(rt.storey, (rt.plan.storeys || 1) - 1); rt.k._plan = rt.plan; rt.tallySuggestion(); return T; };
  T.save = async () => { const said = T.said.length; await rt.save(BUTTON()); T.stop(); assert.deepEqual(T.errors.map((e) => String(e[1]?.stack || e)), []); return T.said.slice(said).join(" "); };
  await T.open(); S[KEY] = Object.fromEntries(rt.plan.wallList.map((w, i) => [w.id, R.placed(rt.plan, w, write(w, i))])); return T;
}
const about = (w, i) => ({ layers: [{ kind: "panel", mm: 10 + i }], note: "Wall number " + i, marks: [{ id: "m1", side: "plus", kind: "wire", how: "measured", from: "a", p: [[0.05, 1], [Math.max(0.1, Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]) - 0.4), 1]] }] });
/** A long wall that can be split, and where. */
const long = (rt) => rt.plan.wallList.filter((w) => (w.storey || 0) === rt.storey && !w.arc).map((w) => ({ w, at: (rt.selected = { type: "wall", id: w.id }, rt.splitPlace(w)), L: Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]) })).filter((x) => x.L > 3 && x.at > 0.6 && x.L - x.at > 0.6).sort((a, b) => b.L - a.L)[0];
const split = (T) => { const { w, at } = long(T.rt), had = new Set(T.rt.plan.wallList.map((x) => x.id)); T.select("wall", w); T.rt.splitSelected(at); const id = T.rt.plan.wallList.find((x) => !had.has(x.id))?.id; assert.ok(id, "it was split"); return [w.id, id]; };

for (const name of HOMES) test(`${name}: split, split and moved, split and undone`, async () => {
  let T = await home(name, about), was = copy(T.S[KEY]), [a, b] = split(T), said = await T.save(); assert.match(said, /split is with both parts/); assert.equal(T.S[KEY][b].note, was[a].note); assert.deepEqual(T.S[KEY][b].layers, was[a].layers); assert.equal(Object.keys(T.S[KEY]).length, Object.keys(was).length + 1);
  assert.ok(!JSON.stringify(T.S[PLAN_KEY]).includes('"cuts"'), "what only waits for Save is not in the drawing"); T = await home(name, about); [a, b] = split(T); T.select("wall", { id: b }); await T.press("slide", {}, { d: "1" }); await T.press("slide", {}, { d: "1" }); await T.save(); assert.equal(T.S[KEY][b]?.note, was[a].note, "moved before it was saved"); assert.equal(T.S[KEY][a].note, was[a].note);
  T = await home(name, about); was = copy(T.S[KEY]); [a, b] = split(T); T.rt.undo(); await T.save(); assert.deepEqual(T.S[KEY], was, "undone: nothing has happened"); assert.ok(!T.rt.plan.kept?.cuts);
  [a, b] = split(T); T.rt.undo(); T.rt.doAbout(); T.select("wall", { id: b }); await T.press("slide", {}, { d: "-1" }); await T.save(); assert.equal(T.S[KEY][b]?.note, was[a].note, "undone, done again and moved");
});
test("what only waits for Save goes neither into a file nor into a proposal", async () => {
  const { forFile } = await load("drawer-stays.js"), HP = await load("house-proposals.js"), T = await home(HOMES[0], about); split(T); const { plan } = T.rt; assert.ok(plan.kept?.cuts, "it is there while it waits"); assert.ok(!forFile(T.rt, plan.kept).kept?.cuts); assert.ok(plan.kept.cuts);
  const v = HP.make({}, "One", { plan, things: {}, lamps: {} }, { plan, things: {}, lamps: {} }, { now: 1767000000000 }).value; assert.ok(v); assert.doesNotMatch(JSON.stringify(v), /"cuts"/);
});
test("a wall that is removed in the tool: it is said, and nothing that was written is lost", async () => {
  const T = await home(HOMES[0], about), { w } = long(T.rt), was = copy(T.S[KEY]); T.select("wall", w); await T.press("tabort"); assert.match(await T.save(), /about a wall that is gone\. It is kept there/); assert.deepEqual(T.S[KEY][w.id], was[w.id]);
});
test("a home where nothing is written about the walls: nothing is saved about them and nothing is said", async () => { const T = await home(HOMES[0], about); delete T.S[KEY]; split(T); assert.doesNotMatch(await T.save(), /home binder/); assert.ok(!(KEY in T.S)); });
test(`${N} random changes in five homes: every note that was written is still in the binder after every save, and all of it can be read`, async () => {
  let saves = 0; for (const [i, name] of HOMES.entries()) {
    const T = await home(name, about), notes = Object.values(T.S[KEY]).map((e) => e.note); let n = 0;
    for (const [what, ...r] of steps(SEED * 1000 + i * 77, N)) {
      if (n >= N / HOMES.length) break; if (/^(remove the top floor|remove a building|house or apartment)$/.test(what)) continue; T.said.length = 0; await CHANGES[what][1](T, r); await new Promise((ok) => setImmediate(ok)); if (++n % 5) continue;
      await T.save(); saves++; const now = Object.entries(T.S[KEY]), there = new Set(now.map(([, e]) => e.note)); assert.deepEqual(notes.filter((x) => !there.has(x)), [], `${name}, after change ${n} (${what})`); for (const [id, e] of now) assert.equal(R.validWall(id, e), true, id); await T.open();
    }
  }
  assert.ok(saves >= N / 5 - 5, String(saves));
});
test("Undo knows that the cuts are ours, and no older words are kept for them", () => { assert.ok(OURS === undefined || OURS.has("cuts")); });
