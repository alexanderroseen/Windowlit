/* How far the floor of the house is above the ground: 0, 45 and 120 cm in every example home, what follows, and a home that nobody has changed. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
globalThis.self ??= globalThis; globalThis.location ??= { search: '' };
const W = new URL('../custom_components/windowlit/www/windowlit/', import.meta.url), F = new URL('fn/', W);
const P = await import(new URL('planbuild.js', F)), { planForm, planToStorage } = await import(new URL('planbuild-format.js', F)), G = await import(new URL('ground-follow.js', F)), K = await import(new URL('kit.js', F)), { groundRise } = await import(new URL('ground-height.js', F));
const { default: planner } = await import(new URL('drawer.js', F)), { readPos } = await import(new URL('placement.js', F)), { check } = await import(new URL('plan-check.js', F));
const json = (p) => JSON.parse(readFileSync(new URL(p, W), 'utf8')), copy = (x) => JSON.parse(JSON.stringify(x)); await K.types(async (p) => JSON.parse(readFileSync(new URL(p, F), 'utf8')));
const HOMES = readdirSync(new URL('demo_homes/', W)).filter((n) => n.endsWith('.json')), LEVELS = [0, -0.45, -1.2];
const home = (name) => { const x = json('demo_homes/' + name); return { x, plan: x.plan || x.sg_planritning || (x.data && (x.data.plan || x.data.sg_planritning)) || x }; };
const build = (plan) => P.buildHouseEverything(planForm(copy(plan)));
const box = (d, test) => { let lo = Infinity, hi = -Infinity; for (const o of d.object) if (test.test(o.n)) for (const q of o.d) for (let i = 1; i < q.p.length; i += 3) { lo = Math.min(lo, q.p[i]); hi = Math.max(hi, q.p[i]); } return [lo / 100, hi / 100]; };
const at = (plan, level) => { const p = planForm(copy(plan)); G.setLevel(p, level); return p; };

/** A building whose floor lies near the ground, as a garage at the drive, goes up and down with it. What belongs to such a building, by the id at the end of a name. */
const follows = (p) => { const low = new Set(p.bodyList.filter((k) => (k.floor || 0) < -0.3).map((k) => k.id)), walls = p.wallList.filter((w) => low.has(w.body)), rooms = p.room.filter((r) => low.has(r.body)); return { rooms, ids: new Set([...low, ...walls.map((w) => w.id), ...rooms.map((r) => r.id), ...p.openings.filter((o) => walls.some((w) => w.id === o.wall)).map((o) => o.id)]) }; };

test('every example home is there', () => { assert.ok(HOMES.length >= 5); for (const n of HOMES) assert.ok(planForm(home(n).plan).wallList.length, n); });
for (const name of HOMES) test(`${name}: 0, 45 and 120 cm above the ground`, async () => {
  const { plan } = home(name), flat = P.isApartment(planForm(plan)), usual = await build(plan), low0 = follows(planForm(copy(plan))), its = (n) => [...low0.ids].some((id) => (n + '_').includes('_' + id + '_')), indoor = (d) => d.object.filter((o) => !its(o.n) && /^(vagg_|golv_|tak_|dorr|ytterdorr|altandorr|fonster|glas|garageport)/.test(o.n));
  assert.deepEqual(copy(await build({ ...copy(plan), groundLevel: -0.45 })), copy(usual), 'the usual height said out loud is the usual home');
  for (const level of LEVELS) {
    const p = at(plan, level), d = await P.buildHouseEverything(p); assert.deepEqual(copy(indoor(d)), copy(indoor(usual)), `${level}: the house itself stays, with its doors`);
    if (flat) { assert.equal(d.mark.level, 0); assert.deepEqual(copy(d), copy(usual), 'a flat has no ground'); continue; }
    assert.equal(d.mark.level, level); const [low, high] = box(d, /^ground_plot$/); if (d.mark.heights) assert.deepEqual(copy(d.mark.heights), copy(usual.mark.heights), 'the slope is as steep as before'); else assert.ok(Math.abs(high - level) < 0.011 && low < high, `the ground is at ${high}`);
    const [foot, top] = box(d, /^sockel_/); if (level === 0 && low0.ids.size) assert.ok(Math.abs(foot) < 0.011 && top < 0.06, `only the building at the ground has a low plinth, from ${foot} to ${top}`); else if (level === 0) assert.equal(foot, Infinity, 'no plinth on a floor that lies on the ground'); else assert.ok(Math.abs(foot - level) < 0.011 && Math.abs(top) < 0.011, `the plinth is from ${foot} to ${top}`);
    const was = new Map((planForm(plan).deck || []).map((q) => [q.id, q])), kinds = G.deckKinds(planForm(plan));
    for (const q of p.deck || []) {
      const before = Math.max(0.05, was.get(q.id).h) - 0.45, now = level + Math.max(0.05, q.h), kind = kinds.get(q.id), [, drawn] = box(d, new RegExp(`^dack_${q.id}$`)); assert.ok(Math.abs(drawn - now) < 0.02, `${q.id} is drawn at ${drawn}`);
      if (kind === 'house') assert.ok(Math.abs(now - Math.max(level + 0.05, before)) < 0.011, `${q.id} by the house: ${before} to ${now}`); else if (kind === 'free') assert.ok(Math.abs(q.h - was.get(q.id).h) < 1e-9, `${q.id} by itself`); else assert.ok(now >= level + 0.05 && now <= 0.06, `${q.id} is a step: ${now}`);
      if (q.stairs && q.h > 0.2) { const [s0, s1] = box(d, new RegExp(`^trappa_${q.id}$`)); assert.ok(Math.abs(s0 - level) < 0.02 && s1 < now && s1 > now - 0.2, `the stairs of ${q.id} go from ${s0} to ${s1}`); }
    }
    for (const o of d.object) if (/^mark_/.test(o.n)) { const [, h] = box(d, new RegExp(`^${o.n}$`)); if (!d.mark.heights) assert.ok(h >= level && h <= level + 0.6, `${o.n} at ${h}`); }
    if (level === 0 && !d.mark.heights) for (const m of p.mark || []) if (m.h == null && !/pool|water/.test(m.sort)) { const [, h] = box(d, new RegExp(`^mark_${m.sort}_${m.id}$`)); assert.ok(h < 0.04, `${m.sort} does not come up through the floor`); }
  }
});
test('the things of the example homes stand on what they stood on', async () => {
  for (const name of HOMES) {
    const { x, plan } = home(name), layer = Object.fromEntries((Array.isArray(x.furniture) ? x.furniture : Object.values(x.items || {})).map((f, i) => ['fm_thing' + i, { y: 0, ...f }])), before = planForm(copy(plan)); if (P.isApartment(before)) { assert.equal(G.shifter(before, at(plan, -1.2)), null); continue; }
    const d0 = await build(plan); assert.ok(Object.keys(layer).length > 5, `${name}: ${Object.keys(x)}`);
    const lowRooms = follows(planForm(copy(plan))).rooms.map((r) => r.p.map(P.planMode(before).m));
    for (const level of [0, -1.2]) {
      const after = at(plan, level), go = G.shifter(before, after, (a, b) => groundRise(d0, a, b)), moved = G.shiftItems(layer, go, K.TYPES), { m } = P.planMode(before), rooms = before.room.filter((r) => r.type !== 'balcony').map((r) => r.p.map(m)); let ground = 0, indoors = 0;
      for (const [id, f] of Object.entries(layer)) if (Number.isFinite(f.x)) {
        const q = moved[id] || f; if (lowRooms.some((p) => P.inside([f.x, f.z], p))) { indoors++; assert.ok(Math.abs(q.y - f.y - level - 0.45) < 0.002, `${name} ${id} goes with the floor of its building: ${f.y} to ${q.y}`); continue; } if (rooms.some((p) => P.inside([f.x, f.z], p))) { indoors++; assert.equal(q, f, `${name} ${id} is indoors`); continue; }
        if (Math.abs(f.y + 0.45) < 0.02) { ground++; assert.ok(Math.abs(q.y - f.y - level - 0.45) < 0.002, `${name} ${id} on the ground: ${f.y} to ${q.y}`); }
        assert.ok(q.y >= level - 0.05, `${name} ${id} is under the ground at ${q.y}`);
      }
      assert.ok(indoors > 0); if (/show|villa/.test(name)) assert.ok(ground > 0, name);
      // back again: what is not cut off by the ground is where it was
      if (level === -1.2) { const b2 = G.shifter(after, before), again = G.shiftItems({ ...layer, ...moved }, b2, K.TYPES); for (const [id, f] of Object.entries(layer)) if (Number.isFinite(f.y)) assert.ok(Math.abs((again[id] || moved[id] || f).y - f.y) < 0.03, `${name} ${id}: ${f.y}, ${(moved[id] || f).y}, ${(again[id] || moved[id] || f).y}`); }
    }
  }
});

/* ---- the drawing tool ---- */
const sq = (x, z, w, d) => [[x, z], [x + w, z], [x + w, z + d], [x, z + d]], ring = (p, more, n = '') => p.map((a, i) => ({ id: 'w' + n + i, a, b: p[(i + 1) % p.length], t: 0.3, floor: 0, ...more }));
/** A house of 8 x 6 m with a deck, a step to it, a deck by itself, a garage that stands on the ground and a door without steps. */
const HOUSE = (more = {}) => ({ v: 2, name: 'Home', use: true, bodies: [{ id: 'k1', floors: 1, ceiling: 2.4 }, { id: 'k2', type: 'garage', floors: 1, ceiling: 2.4, base: -0.4 }], walls: [...ring(sq(0, 0, 8, 6)), ...ring(sq(14, 0, 4, 6), { body: 'k2' }, 'g')], rooms: [{ id: 'r1', name: 'Room', floor: 0, p: sq(0, 0, 8, 6) }, { id: 'r2', name: 'Garage', floor: 0, body: 'k2', p: sq(14, 0, 4, 6) }],
  openings: [{ id: 'o1', wall: 'w2', type: 'door', pos: 4, width: 0.9 }, { id: 'o2', wall: 'w0', type: 'door', pos: 4, width: 0.9 }], plot: { p: sq(-12, -12, 40, 34) }, decks: [{ id: 'terrace', p: sq(2, 6.15, 4, 3), h: 0.35 }, { id: 'step', p: sq(3, 9.15, 2, 0.4), h: 0.18 }, { id: 'jetty', p: sq(-8, 12, 3, 3), h: 0.3 }], ...more });
function tool(plan, k = {}) {
  const said = []; return Object.assign(Object.create(planner), { plan, said, modeEl: {}, modeKey() {}, k: { _hass: { states: {} }, _fmStorage: {}, ...k }, dlg: { open: true, dispatchEvent() {}, close() { this.open = false; }, querySelector: () => null, querySelectorAll: () => [] }, hist: [], forward: [], fieldBack: [], fieldAgain: [], groundWas: null,
    draw() {}, drawSide() {}, updTools() {}, updStorey() {}, updHouse() {}, updFinish() {}, r3Upd() {}, tallySuggestion() {}, ulCancel() {}, ulAfterSave() {}, collisionAway() {}, example: () => false, ul: () => true, notify(t) { if (t) said.push(t); } });
}
const to = async (m, v) => { const t = { value: String(v) }; m.before(); await m.groundTo(t); return t; }, hs = (p) => p.deck.map((d) => d.h);
test('the decks by the house and their steps follow the floor, one by itself follows the ground, and a garage on the ground does too', async () => {
  const m = tool(planForm(HOUSE())); assert.deepEqual([...G.deckKinds(m.plan)], [['terrace', 'house'], ['step', 'step:terrace'], ['jetty', 'free']]);
  await to(m, 120); assert.equal(m.plan.groundLevel, -1.2); assert.deepEqual(hs(m.plan), [1.1, 0.57, 0.3]); assert.equal(m.plan.bodyList[1].floor, -1.15); assert.match(m.said.at(-1), /120 cm above the ground.*Doors without a deck or steps outside: 1\./);
  await to(m, 0); assert.deepEqual(hs(m.plan), [0, 0.05, 0.3]); assert.equal(m.plan.bodyList[1].floor, 0.05); await to(m, 45); assert.deepEqual(hs(m.plan), [0.35, 0.18, 0.3], 'tried and taken back: the heights they had'); assert.equal(m.plan.bodyList[1].floor, -0.4);
  for (let i = 0; i < 3; i++) m.undo(); assert.deepEqual([m.plan.groundLevel ?? null, hs(m.plan)], [null, [0.35, 0.18, 0.3]], 'undone'); await to(m, 60); assert.deepEqual(hs(m.plan), [0.5, 0.26, 0.3]);
  m.plan.deck[0].h = 0.2; await to(m, 80); assert.equal(m.plan.deck[0].h, 0.2, 'a height that somebody has set since is left alone');
  const n = m.hist.length; for (const v of ['', 'x', -1, 151, 80]) { const t = await to(m, v); assert.equal(t.value, '80', String(v)); } assert.equal(m.hist.length, n); assert.equal(m.plan.groundLevel, -0.8);
});
test('the height is saved in the file, read again, and never written for a home that has not chosen one', () => {
  for (const level of [0, -0.45, -1.2]) { const s = copy(planToStorage(planForm(HOUSE({ groundLevel: level })))); assert.equal(s.groundLevel, level); assert.equal(planForm(s).groundLevel, level); assert.equal(planForm(s).kept, undefined); }
  assert.ok(!('groundLevel' in planToStorage(planForm(HOUSE())))); const small = { wallList: [{ id: 'a', a: [0, 0], b: [4, 0], t: 0.15, storey: 0 }] }; assert.equal(planToStorage(P.normPlan(small)).v, 1); assert.equal(planToStorage(P.normPlan({ ...small, groundLevel: -0.6 })).groundLevel, -0.6);
  for (const [v, want] of [[-9, -1.5], [2, 0], ['x', undefined], [null, undefined], ['', undefined]]) assert.equal(planForm(HOUSE({ groundLevel: v })).groundLevel, want, String(v)); assert.equal(P.groundLevel(planForm(HOUSE({ groundLevel: -1, building: { type: 'apartment' } }))), 0);
});
test('a lamp on the wall stays, a post in the garden follows, and so do strings, symbols, network devices and cameras', () => {
  const before = planForm(HOUSE()), after = at(HOUSE(), -1.2), { m } = P.planMode(before), go = G.shifter(before, after), p = (x, z) => m([x, z]), D = -0.75, near = (a, b, t) => assert.ok(Math.abs(a - b) < 0.011, `${t}: ${a}, not ${b}`);
  const point = (x, z, y, mounted) => go(...p(x, z), y, mounted);
  near(point(4, 3, 0.7), 0, 'indoors'); near(point(8.2, 3, 1.7), 0, 'on the wall'); near(point(8.2, 3, -0.45), D, 'on the ground by the wall'); near(point(8.9, 3, 2.3), 0, 'under the eaves'); near(point(11, 3, 1.5), D, 'a post in the garden'); near(point(4, 8, -0.1), 0, 'on the deck'); near(point(4, 8, 0.6), 0, 'on a table on the deck'); near(point(4, 8, -0.45), D, 'under the deck'); near(point(4, 9.35, -0.27), D + 0.39, 'on the step'); near(point(-7, 13, -0.15), D, 'on the deck by itself'); near(point(16, 3, -0.4), D, 'in the garage'); near(point(18.2, 3, 1.4), D, 'on the wall of the garage');
  const L = { a: [...p(8.2, 3), { modeKey: 'wall', h: 1.7 }], b: [...p(11, 3), { modeKey: 'own', h: 1.5 }], c: p(11, 4), d: { x: p(11, 5)[0], z: p(11, 5)[1], modeKey: 'own', h: 0.55 } }; assert.equal(G.FOLLOWS.sg_lampor_pos(L, go), 2); near(readPos(L.a).h, 1.7, 'wall'); near(readPos(L.b).h, 0.75, 'post'); assert.deepEqual(L.c, p(11, 4)); near(L.d.h, -0.2, 'the older form');
  const [x1, z1] = p(8.2, 3), [x2, z2] = p(11, 3), string = { s: [x1, z1, { form: { d: [[[x1, 2.2, z1], [x2, 1.6, z2]]], cc: 0.3, s: 0, f: 'own' }, p: [[x1, 2.2, z1], [x2, 1.6, z2]] }], old: [1, 2] }; assert.ok(G.FOLLOWS.sg_utelampor_pos(string, go)); const q = string.s[2]; near(q.form.d[0][0][1], 2.2, 'the end on the house'); near(q.form.d[0][1][1], 0.85, 'the end in the garden'); near(q.p[1][1], 0.85, 'its lamps'); assert.deepEqual(string.old, [1, 2]);
  const net = { _manual: { a: 1 }, x: [x2, 1, z2], y: [x1, 1.5, z1] }; assert.equal(G.FOLLOWS.sg_nat_pos(net, go), 1); near(net.x[1], 0.25, 'an access point on a post'); const cams = { cameras: { a: { modeKey: [x2, z2], height: 2.5 }, b: { modeKey: [x1, z1], height: 2.5 }, c: { modeKey: [x2, z2] } } }; assert.equal(G.FOLLOWS.sg_kameror(cams, go), 1); assert.deepEqual([cams.cameras.a.height, cams.cameras.b.height, 'height' in cams.cameras.c], [1.75, 2.5, false]);
  assert.equal(G.shifter(before, copy(before)), null); assert.equal(G.shifter(before, { ...copy(after), building: { type: 'apartment' } }), null);
});
test('stairs from the catalogue get as high as the way up, and a second place follows the ground it stands on', () => {
  const before = planForm(HOUSE()), after = at(HOUSE(), -1.2), { m } = P.planMode(before), go = G.shifter(before, after), [x, z] = m([4, -0.75]), [gx, gz] = m([16, 3]), [cx, cz] = m([11, 3]);
  const items = { stairs: { type: 'deckStairs', nameLabel: 'Stairs', x, z, y: -0.45, aimDir: 180, m: [120, 100, 45], f: ['#888888'] }, car: { type: 'car', nameLabel: 'Car', x: cx, z: cz, y: -0.45, aimDir: 0, m: [463, 190, 171], f: ['#888888'], second: { x: gx, z: gz, y: -0.4, aimDir: 0 } }, lamp: { type: 'wallLantern', x: m([8.2, 3])[0], z: m([8.2, 3])[1], y: 1.6, aimDir: 90, m: [20, 20, 30], f: ['#888888'] }, gone: { hidden: true } };
  assert.ok(K.TYPES.deckStairs && K.TYPES.wallLantern); const r = G.shiftItems(items, go, K.TYPES); assert.deepEqual(Object.keys(r).sort(), ['car', 'stairs']); assert.deepEqual([r.stairs.y, r.stairs.m], [-1.2, [120, 100, 120]]); assert.deepEqual([r.car.y, r.car.second.y], [-1.2, -1.15]); assert.equal(items.car.y, -0.45, 'what was given is not touched');
  assert.equal(G.doorsWithoutSteps(after), 1); assert.equal(G.doorsWithoutSteps(after, { a: items.stairs }), 0); assert.equal(G.doorsWithoutSteps(at(HOUSE(), 0)), 0);
});
test('saved: the drawing, its own things and everything outdoors in one go, and what could not be written is said', async () => {
  for (const broken of [false, true]) {
    const x = HOUSE(), { m } = P.planMode(planForm(x)), [cx, cz] = m([11, 3]), car = { type: 'car', nameLabel: 'Car', x: cx, z: cz, y: -0.45, aimDir: 0, m: [463, 190, 171], f: ['#888888', '#777777'] }; x.items = { fm_filecar: car };
    const store = { sg_planritning: x, sg_foremal: { fm_mycar001: { ...car } }, sg_lampor_pos: { 'light.post': [cx, cz, { modeKey: 'own', h: 1.5 }] } }, said = [], wrote = [], errors = [];
    const k = { _data: await P.buildHouseEverything(planForm(x)), _plan: planForm(x), shadowRoot: { querySelector: () => null }, _message: (t) => { if (t) said.push(t); }, _error: (...a) => errors.push(a), async _buildAbout() { this.built = true; },
      async _others(key, change, form) { if (broken && key === 'sg_lampor_pos') throw new Error('no contact'); let v = copy(store[key] || {}); if (form) v = form(v); const r = change(v); if (r && r.write === null) return v; v = (r && r.write) || v; store[key] = copy(form?.persist ? form.persist(v) : v); wrote.push(key); return store[key]; } };
    const t = tool(planForm(copy(x))); t.k = k; t.want = true; t.saved = JSON.stringify(t.drawingPart(t.plan)); t.base = t.cannon(t.plan); await to(t, 120); await t.save({ setAttribute() {}, removeAttribute() {}, classList: { add() {}, remove() {}, toggle() {} }, dataset: {} });
    assert.deepEqual(errors.map((e) => e[0]), broken ? ['the ground (sg_lampor_pos)'] : [], String(errors[0]?.[1]?.stack)); assert.ok(k.built); assert.equal(store.sg_planritning.groundLevel, -1.2); assert.equal(store.sg_planritning.items.fm_filecar.y, -1.2); assert.equal(store.sg_foremal.fm_mycar001.y, -1.2); assert.equal(k._fmStorage.fm_mycar001.y, -1.2);
    assert.equal(store.sg_lampor_pos['light.post'][2].h, broken ? 1.5 : 0.75); assert.equal(/Did not follow the ground: the lights/.test(said.join()), broken, said.join()); assert.ok(!wrote.includes('sg_kameror'), 'nothing is written where nothing changed');
    const d = await P.buildHouseEverything(planForm(copy(store.sg_planritning))); assert.equal(d.planItems.fm_filecar.y, -1.2);
  }
});
test('an answer from an assistant with the height the wrong way round, or one that cannot be', () => {
  const file = (groundLevel) => ({ ...HOUSE(), groundLevel }); let r = check(file(0.6)); assert.equal(r.plan.groundLevel, -0.6); assert.match(JSON.stringify(r.fixed), /groundLevel/); r = check(file(-0.6)); assert.equal(r.plan.groundLevel, -0.6); assert.ok(!/groundLevel/.test(JSON.stringify([r.fixed, r.wrong])));
  for (const v of [-4, 3, 'low']) { r = check(file(v)); assert.equal(r.plan.groundLevel, undefined, String(v)); assert.match(JSON.stringify(r.wrong), /groundLevel/); } assert.equal(check(HOUSE()).plan.groundLevel, undefined);
});
test('a balcony is of the house: what stands on it stays, and what is under it follows the ground', () => {
  const x = planForm(HOUSE()); x.room = [...x.room, { id: 'balcony', nameLabel: 'Balcony', type: 'balcony', storey: 0, p: [[8.1, 0], [10, 0], [10, 2], [8.1, 2]] }]; const before = planForm(x), after = at(x, -1.2), p = P.planMode(before).m([9.5, 1]), go = G.shifter(before, after);
  assert.equal(go(...p, 0.02, false), 0, 'a chair on it'); assert.equal(go(...p, 1.1, undefined), 0, 'a symbol above it'); assert.ok(Math.abs(go(...p, -0.45, false) + 0.75) < 0.011, 'a pot on the ground under it');
  const up = copy(x); up.storeys = 2; up.bodyList[0].storeys = 2; up.room.at(-1).storey = 1; const b2 = planForm(up); assert.equal(b2.room.at(-1).storey, 1); const go2 = G.shifter(b2, at(up, -1.2)), high = b2.bodyList[0].ceilHeight + 0.3; assert.equal(go2(...p, high + 0.02, false), 0); assert.ok(go2(...p, -0.45, false) < -0.7);
});
test('a deck that is drawn after the height was changed follows the next change', async () => {
  const m = tool(planForm(HOUSE())); await to(m, 100); m.plan.deck.push({ ...copy(m.plan.deck[0]), id: 'late', h: 0.9 }); await to(m, 60); assert.equal(m.plan.deck.find((d) => d.id === 'late').h, 0.5);
});
/* A store like the one of Home Assistant, and the tool with a drawing opened from it. */
async function opened(x, store) {
  const errors = [], k = { _data: await P.buildHouseEverything(planForm(copy(x))), _plan: planForm(copy(x)), shadowRoot: { querySelector: () => null }, _message() {}, _error: (...a) => errors.push(a), async _buildAbout() {},
    async _others(key, change, form) { let v = copy(store[key] || {}); if (form) v = form(v); const r = change(v); if (r && r.write === null) return v; v = (r && r.write) || v; store[key] = copy(form?.persist ? form.persist(v) : v); return store[key]; } };
  const t = tool(planForm(copy(x))); t.k = k; t.want = true; t.saved = JSON.stringify(t.drawingPart(t.plan)); t.base = t.cannon(t.plan); t.collisionShow = (now) => { t.other = now; }; t.errors = errors; return t;
}
const BUTTON = () => ({ setAttribute() {}, removeAttribute() {}, classList: { add() {}, remove() {}, toggle() {} }, dataset: {} }), CAR = (y) => { const [x, z] = P.planMode(planForm(HOUSE())).m([11, 3]); return { type: 'car', nameLabel: 'Car', x, z, y, aimDir: 0, m: [463, 190, 171], f: ['#888888', '#777777'] }; };
test('Save mine anyway over a drawing with another height takes what stands outdoors with it', async () => {
  const x = HOUSE(), store = { sg_planritning: x, sg_foremal: { fm_mycar001: CAR(-0.45) } }, a = await opened(x, store), b = await opened(x, store); await to(a, 100); await a.save(BUTTON()); assert.equal(store.sg_foremal.fm_mycar001.y, -1);
  b.plan.nameLabel = 'Another name'; await b.save(BUTTON()); assert.ok(b.other, 'the other screen has saved'); assert.equal(store.sg_foremal.fm_mycar001.y, -1); await b.save(BUTTON(), true); assert.deepEqual([...a.errors, ...b.errors], []);
  assert.equal(P.groundLevel(planForm(store.sg_planritning)), -0.45); assert.equal(store.sg_foremal.fm_mycar001.y, -0.45);
});
test('a chair that comes with a pasted drawing stands at the height it was put at', async () => {
  const x = HOUSE(), store = { sg_planritning: x }, t = await opened(x, store); t.plan.room.push({ id: 'new', nameLabel: 'New', storey: 0, p: [[22, 0], [26, 0], [26, 4], [22, 4]] }); (await import(new URL('drawer-file.js', F))).filMethods.furnitureFrom.call(t, [{ type: 'armchair', x: 24, z: 2, aimDir: 0, m: [80, 80, 90], storey: 0 }]); await to(t, 100); await t.save(BUTTON());
  const l = Object.values(store.sg_foremal); assert.deepEqual(t.errors, []); assert.equal(l.length, 1); assert.ok(l[0].y >= 0 && l[0].y < 0.1, `on the floor, not at ${l[0].y}`);
});
test('a height that is typed just before Save is pressed is saved, with everything that follows', async () => {
  const x = HOUSE(), store = { sg_planritning: x, sg_foremal: { fm_mycar001: CAR(-0.45) } }, t = await opened(x, store); t.before(); t.grounding = new Promise((ok) => setTimeout(ok, 30)).then(() => t.groundTo({ value: '120' })); await t.save(BUTTON()); assert.equal(store.sg_planritning.groundLevel, -1.2); assert.equal(store.sg_foremal.fm_mycar001.y, -1.2);
});

test('every example garage has an approach at all three driveway levels', async () => {
  let count = 0;
  for (const name of HOMES) for (const level of [0, -.1, -.4]) {
    const d = await P.buildHouseEverything(at(home(name).plan, level)), low = follows(planForm(copy(home(name).plan))).ids;   // its floor is always a little above the drive
    for (const gate of d.object.filter(o => o.n.startsWith('garageport_'))) {
      count++;
      const approach = d.object.find(o => o.n === (level || low.has(gate.n.slice('garageport_'.length)) ? 'sockel_ramp_' : 'golv_threshold_') + gate.n.slice('garageport_'.length));
      assert.ok(approach, name);
      assert.equal(Math.min(...approach.d.flatMap(q => q.p.filter((_, i) => i % 3 === 1))), Math.round(level * 100));
    }
  }
  assert.ok(count >= 6);
});
