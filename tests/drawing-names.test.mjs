/* A drawing under a name (drawing-names.js, drawing-names-view.js), the code of a drawing (drawing-code.js), and whether a paper is old (drawing-paper.js). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { HOMES, Tool } from './drawing-promises.mjs';
import { changed, clone } from './changed-homes.mjs';
const W = '../custom_components/windowlit/www/windowlit/', F = W + 'fn/', N = await import(F + 'drawing-names.js'), C = await import(F + 'drawing-code.js'), P = await import(F + 'drawing-paper.js'), V = await import(F + 'drawing-names-view.js'), { planForm, planToStorage } = await import(F + 'planbuild-format.js'), { difference } = await import(F + 'plan-diff.js'), { bytesOf, KEYS, houseKey } = await import(W + 'datasource.js');
const CHANGES = Number(process.env.NAMES_CHANGES) || 250, SEED = Number(process.env.NAMES_SEED) || 900, part = (T) => clone(T.rt.drawingPart(T.rt.plan)), saved = (p) => JSON.stringify(planToStorage(clone(p))), drawing = (home) => { const T = new Tool(home), p = part(T); T.stop(); return p; };
const CODE = /^[2-9A-HJKMNP-Z]{4}-[2-9A-HJKMNP-Z]{4}$/, when = () => 'a day';

// ---------- the code ----------
test('the same drawing has the same code: saved and read, in a file, in another order, linked, locked and renamed', () => {
  const all = new Set(); for (const home of HOMES) {
    const p = drawing(home), code = C.codeOf(p); assert.match(code, CODE); all.add(code); assert.equal(C.codeOf(clone(p)), code); assert.equal(C.codeOf(planForm(clone(p))), code); assert.equal(C.codeOf(N.kept(p)), code); assert.equal(C.codeOf({ ...clone(p), nameLabel: 'Another name', use: !p.use, underlay: [], kept: { withoutDevice: ['openings/x'] }, measure: { a: 1 } }), code);
    const q = clone(p); q.wallList.reverse(); q.room.reverse(); q.openings.reverse(); for (const r of q.room) { r.area_id = 'x_' + r.id; r.areaByName = true; } for (const o of q.openings) o.ent = 'binary_sensor.' + o.id; for (const w of q.wallList) w.locked = true; assert.equal(C.codeOf(q), code, home); assert.equal(C.codeOf(Object.fromEntries(Object.entries(clone(p)).reverse())), code);
  }
  assert.equal(all.size, HOMES.length); assert.equal(C.codeOf(null), null); assert.equal(C.codeOf({ wallList: [], room: [] }), null);
});
test('one centimetre gives a new code: every wall, both ends, every corner of a room, every door and window, all five homes', () => {
  let n = 0; for (const home of HOMES) { const p = drawing(home), code = C.codeOf(p), other = (f, what) => { const q = clone(p); f(q); const c = C.codeOf(q); n++; assert.notEqual(c, code, `${home}: ${what}`); assert.notEqual(c.slice(0, 4), code.slice(0, 4), `${home}: ${what}`); };
    p.wallList.forEach((w, i) => { for (const e of ['a', 'b']) for (const k of [0, 1]) other((q) => { q.wallList[i][e][k] += 0.01; }, `${w.id} ${e}`); other((q) => { q.wallList[i].t += 0.01; }, w.id); }); p.room.forEach((r, i) => r.p.forEach((_, j) => other((q) => { q.room[i].p[j][0] += 0.01; }, r.id)));
    p.openings.forEach((o, i) => { for (const k of ['pos', 'width', 'height']) other((q) => { q.openings[i][k] -= 0.01; }, `${o.id} ${k}`); }); other((q) => { q.room[0].nameLabel += 'x'; }, 'a name'); }
  assert.ok(n > 400, String(n));
});
test('only the roof, the plot or the colours: the first four characters are the same', () => {
  const p = drawing('show-home'), code = C.codeOf(p); for (const f of [(q) => { q.bodyList[0].roof.slope = 12; q.roofPitch = 12; }, (q) => { q.deck[0].p[0][0] += 0.01; }, (q) => { q.tree.pop(); }, (q) => { q.room[0].floor_colour = '#112233'; }, (q) => { q.wallList[0].facade = 'brick'; }]) { const q = clone(p); f(q); const c = C.codeOf(q); assert.notEqual(c, code); assert.equal(C.compareCodes(c, code), 'inside', String(f)); }
});
test('a character that is misread, or two that change places, is told and not called an old drawing', () => {
  const S = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'; for (const home of HOMES) { const code = C.codeOf(drawing(home)), t = code.replace('-', ''); assert.equal(C.readCode(` ${code.toLowerCase().replace('-', ' ')} `), code); assert.equal(C.readCode(t), code); for (let i = 0; i < 8; i++) { for (const c of S) if (c !== t[i]) assert.equal(C.readCode(t.slice(0, i) + c + t.slice(i + 1)), null); if (i < 7 && t[i] !== t[i + 1]) assert.equal(C.readCode(t.slice(0, i) + t[i + 1] + t[i] + t.slice(i + 2)), null); } }
  for (const s of ['', 'K7F2', 'O0IL-1111', 'K7F2-9QX3-2', null]) assert.equal(C.readCode(s), null);
});
test('a home that came as a finished model has a code out of what it is built of', () => {
  const d = { room: [{ id: 'a', box: [0, 0, 4, 3], p: [[0, 0], [4, 0], [4, 3], [0, 3]], nameLabel: 'Hall', y: 0 }], object: [{ n: 'wall_1', d: [{ p: [0, 0, 0, 400, 0, 0, 400, 240, 0], i: [0, 1, 2] }] }, { n: 'lamp', d: [{ p: [1, 2, 3], i: [] }] }] }, code = C.codeOfModel(d); assert.match(code, CODE); const other = clone(d); other.object[0].d[0].p[3] = 401; assert.notEqual(C.codeOfModel(other), code); const lamp = clone(d); lamp.object[1].d[0].p[0] = 50; assert.equal(C.codeOfModel(lamp), code);
  assert.equal(C.codeOfModel({ room: [] }), null); assert.equal(C.codeOfCard({ _data: d }), code); const p = drawing('flat-2-rooms'); assert.equal(C.codeOfCard({ _data: { ...d, drawn: true }, _plan: p }), C.codeOf(p)); assert.equal(C.codeOfCard({ _data: { ...d, drawn: true, exampleHouse: 'x' }, _plan: p }), code);
});

// ---------- there and back ----------
for (const [i, home] of HOMES.entries()) test(`${CHANGES / HOMES.length} random changes in ${home}: to the kept drawing and back is the same letter for letter, and the code tells what difference() tells`, async (t) => {
  const first = drawing(home); let kept = N.add({}, first, 'First', 1).value, n = 0, told = 0; const as = JSON.stringify(kept), start = Object.values(kept)[0], codes = new Map();
  for await (const { what, was, now } of changed(home, CHANGES / HOMES.length, SEED + i)) {
    n++; const say = `${home}, change ${n} (${what})`, A = N.kept(was), B = N.kept(now), a = C.codeOf(was), b = C.codeOf(now);
    // there and back, by the one of now being kept too
    if (b) { const both = N.add(kept, now, 'Now', 2 + n); assert.ok(both.value, say); const old = N.takenBack(now, start).plan, back = N.takenBack(old, both.value[both.id]).plan; assert.equal(saved(back), saved(now), say); assert.equal(C.codeOf(old), start.code, say); assert.equal(C.codeOf(back), b, say); assert.equal(JSON.stringify(N.kept(old)), JSON.stringify(N.kept({ ...first, room: old.room, openings: old.openings, lines: old.lines, tree: old.tree, nameLabel: old.nameLabel })), say); }
    assert.equal(JSON.stringify(kept), as, say + ': the kept one was changed');
    // the code: the same for the same text, another when something is said that is seen on a paper
    const x = codes.get(b); if (x) assert.equal(difference(...[x, B].map((v) => { const f = planForm(clone(v)); for (const r of f.room) for (const k of ['area_id', 'noArea', 'areaByName', 'measured', 'written', 'accepted', 'size_from']) delete r[k]; for (const o of f.openings) for (const k of ['ent', 'written', 'size_from']) delete o[k]; for (const w of f.wallList) delete w.locked; return { ...f, measure: null }; }))?.text ?? null, null, say + ': two drawings have one code'); else if (b) codes.set(b, B);
    const D = difference(planForm(clone(A)), planForm(clone(B))); if (!D) assert.equal(a, b, say); else if (a !== b) told++; else assert.match(D.text, /linked|unlinked|locked|measures of|the drawing changed|tick in/, `${say}: ${D.text}`);
  }
  assert.equal(n, CHANGES / HOMES.length); assert.ok(told > n / 2); t.diagnostic(`${n} changes, ${codes.size} drawings with a code each`);
});
test('in the tool: taken back is one step, one Undo gives exactly what was, and the furniture stays', async () => {
  for (const home of HOMES) { const T = new Tool(home), { rt } = T; rt.adapt = () => {}; rt.before(); rt.after(''); const kept = N.add({}, rt.plan, 'Before', 1).value, entry = N.listOf(kept)[0], text = JSON.stringify(kept), first = JSON.stringify(N.kept(rt.plan)), items = rt.plan.items, w = rt.plan.wallList[0]; rt.before(); w.b = [w.b[0] + 0.3, w.b[1]]; rt.plan.openings = rt.plan.openings.slice(1); rt.after(''); const was = T.text(), steps = rt.hist.length;
    V.goBack(rt, entry); await null; assert.equal(rt.hist.length, steps + 1); assert.notEqual(T.text(), was); assert.equal(C.codeOf(rt.plan), entry.code); assert.equal(JSON.stringify(N.kept(rt.plan)), first); assert.match(T.said.join(' '), /The drawing is Before again\. Undo brings back/); assert.equal(rt.plan.items, items); rt.undo(); await null; assert.equal(T.text(), was, home); rt.doAbout(); assert.equal(C.codeOf(rt.plan), entry.code); assert.equal(JSON.stringify(kept), text); T.stop(); }
});
test('everything that is drawn goes back, the traced picture and the furniture are not kept, and those of now stay, as the name of the home does', () => {
  const PICTURE = { storey: 0, media: 'media-source://media_source/local/sgytor/underlag_1.jpg', b: 900, h: 600, x: 0, z: 0, mpp: 0.01, rotation: 0, op: 0.5, isVisible: true }, first = drawing('show-home'); assert.match(JSON.stringify(planToStorage({ ...clone(first), underlay: [PICTURE] })), /underlag_1/);
  const entry = Object.values(N.add({}, { ...clone(first), underlay: [PICTURE], items: [{ id: 'sofa' }], nameLabel: 'Our home' }, 'Then', 1).value)[0]; assert.doesNotMatch(JSON.stringify(entry.plan), /underlag_1|sofa/);
  const now = { ...clone(first), underlay: [{ id: 'v', src: 'now' }], items: [{ id: 'chair' }], nameLabel: 'Now' }, change = { north: 77, roof: 'hip', roofPitch: 41, ceilHeight: 2.9, groundLevel: -1.2, plot: null, mark: [], deck: [], lines: [], tree: [], height: [], beds: [{ id: 'bed', p: [[0, 0], [1, 0], [1, 1]] }], room: first.room.slice(1), openings: [] };
  for (const [k, v] of Object.entries(change)) { const back = N.takenBack({ ...now, [k]: v }, entry).plan; assert.equal(JSON.stringify(N.kept({ ...back, nameLabel: 'Our home' })), JSON.stringify(entry.plan), k); assert.equal(back.underlay, now.underlay); assert.equal(back.items, now.items); assert.equal(back.nameLabel, 'Now'); }
});
test('links: what is in both keeps the one it has now, what is only in the old one brings its own if it is free, and what goes is told', () => {
  const old = drawing('flat-2-rooms'); old.openings[0].ent = 'binary_sensor.old'; old.openings[1].ent = 'binary_sensor.moved'; old.openings[2].ent = 'binary_sensor.free'; const entry = Object.values(N.add({}, old, 'Old', 1).value)[0], now = clone(old), [a, b, c] = old.openings.map((o) => o.id);
  now.openings = now.openings.filter((o) => o.id !== b && o.id !== c); now.openings.find((o) => o.id === a).ent = 'binary_sensor.moved'; now.openings.push({ ...now.openings[0], id: 'later', wall: now.wallList[2].id, ent: 'binary_sensor.later', pos: 1 }); now.room[0].area_id = 'today'; const r = N.takenBack(now, entry), ent = (id) => r.plan.openings.find((o) => o.id === id)?.ent;
  assert.equal(ent(a), 'binary_sensor.moved'); assert.equal(ent(b), undefined); assert.equal(ent(c), 'binary_sensor.free'); assert.deepEqual(r.gone.openings.map((o) => o.id), ['later']); assert.equal(r.plan.room[0].area_id, 'today'); assert.equal(entry.plan.rooms[0].area_id === 'today', false);
  const other = clone(old); other.room[0].p = other.room[0].p.map(([x, z]) => [x + 40, z]); other.room[0].area_id = 'elsewhere'; assert.notEqual(N.takenBack(other, entry).plan.room[0].area_id, 'elsewhere', 'an id that was used again for another room');
});

// ---------- what is kept, and how much ----------
test('a name is kept once and never written over, and there is a roof that is told', () => {
  const p = drawing('show-home'), one = N.add({}, p, '  Before\n the renovation ', 5); assert.equal(one.value[one.id].name, 'Before the renovation'); assert.equal(N.add(one.value, p, 'before the RENOVATION').why, 'name'); assert.equal(N.add({}, p, ' ').why, 'empty'); assert.equal(N.add({}, { wallList: [], room: [] }, 'x').why, 'nothing');
  const plan = one.value[one.id].plan; assert.equal(plan.v, 2); for (const k of ['items', 'furniture', 'underlays', 'underlay', 'origin', 'kept', 'full', 'lights', 'yard', 'neighbourhood']) assert.equal(k in plan && plan[k]?.length !== 0, false, k); const text = JSON.stringify(one.value); p.wallList[0].a[0] = 99; assert.equal(JSON.stringify(one.value), text);
  let v = {}; for (let i = 0; i < N.MOST; i++) v = N.add(v, drawing('show-home'), 'n' + i, i).value; assert.equal(N.add(v, drawing('flat-2-rooms'), 'one more').why, 'many'); assert.ok(bytesOf(v) < N.ROOF, 'twelve of the largest example fit'); assert.equal(N.listOf(v)[0].name, 'n11'); assert.equal(N.listOf(N.without(v, N.listOf(v)[0].id)).length, 11);
  const big = drawing('show-home'); big.wallList = Array.from({ length: 400 }, (_, i) => ({ ...big.wallList[i % 21], id: 'w' + i })); big.room = Array.from({ length: 100 }, (_, i) => ({ ...big.room[i % 13], id: 'r' + i })); let n = 0, w = {}, r; while ((r = N.add(w, big, 'big' + n, n)).value) { w = r.value; n++; } assert.equal(r.why, 'full'); assert.ok(n >= 3, `${n} of the largest home there can be`); assert.ok(bytesOf(w) <= N.ROOF && N.ROOF < 512 * 1024);
  assert.deepEqual(N.listOf({ a: null, b: { name: 'x' }, c: 3 }), []); assert.deepEqual(N.listOf(null), []);
});
const store = (value) => { const s = { value, n: 0, writes: 0, async readVersion(k) { assert.equal(k, N.NAMES_KEY); return { value: s.value && clone(s.value), version: 'v' + s.n }; }, async writeTo(k, v, version) { if (s.meanwhile) { s.meanwhile(); s.meanwhile = null; } if (version !== 'v' + s.n) throw Object.assign(new Error('x'), { code: 'conflict' }); s.value = clone(v); s.n++; s.writes++; } }; return s; };
test('two screens that save a name at the same time both keep theirs, and each house has its own', async () => {
  const s = store(null), p = drawing('flat-2-rooms'); s.meanwhile = () => { s.value = N.add({}, p, 'Theirs', 1).value; s.n++; }; const r = await N.change(s, (v) => N.add(v, p, 'Mine', 2)); assert.deepEqual(N.listOf(s.value).map((x) => x.name), ['Mine', 'Theirs']); assert.equal(r.why, undefined); assert.equal((await N.change(s, (v) => N.add(v, p, 'mine', 3))).why, 'name'); assert.equal(s.writes, 1);
  assert.equal(KEYS[N.NAMES_KEY].cls, 'house'); assert.equal(houseKey(N.NAMES_KEY, 'cottage'), 'sg_drawing_names__cottage');
});

// ---------- the box ----------
const names = { nameOf: (_, o) => 'Door ' + o.id, kindOf: () => 'Door' };
test('the box says what is kept, what comes along and what stays before anybody says yes', () => {
  const p = drawing('flat-2-rooms'), { value } = N.add({}, p, '<b>Before</b>', 1), entry = N.listOf(value)[0], list = V.listHtml(value, C.codeOf(p), { when }); assert.doesNotMatch(list, /<b>Before<\/b>/); assert.match(list, /1 of 12 drawings\. They take 3 of 400 kB/); assert.match(list, /the same as now/); assert.match(list, new RegExp(entry.code)); assert.match(V.lookHtml(p, entry, { when, names }).html, /Nothing has been changed since then/);
  const now = clone(p); now.wallList[6].b[1] -= 0.3; now.openings.push({ ...now.openings[0], id: 'later', wall: now.wallList[2].id, ent: 'binary_sensor.later', pos: 1.2 }); const html = V.lookHtml(now, entry, { when, names, first: 'Drawing <i>' }).html; assert.match(html, />\d: 30 cm</); assert.match(html, /furniture, the lamps, the devices and the photos stay where they are now/); assert.match(html, /keep the areas and sensors they have now/); assert.match(html, /without their link if you go back: Door later/); assert.match(html, /Undo brings back/); assert.match(html, /Drawing &lt;i&gt;/); assert.doesNotMatch(html, /<i>|\{a\}|undefined/);
  const links = clone(p); links.room[0].area_id = 'other'; links.openings[0].ent = 'binary_sensor.x'; assert.match(V.lookHtml(links, entry, { when, names }).html, /Nothing has been changed since then/, 'another link is not another drawing');
});

// ---------- a paper ----------
test('a paper: right, old, only the plot, from another home, misread, and what has been changed when the drawing is kept', async () => {
  const old = drawing('show-home'), now = clone(old); now.wallList[4].a[0] += 0.3; now.wallList[4].b[0] += 0.3; const a = C.codeOf(old), b = C.codeOf(now), kept = N.add({}, old, 'Before', 1).value, tell = (code, list = []) => P.aboutPaper(code, b, list, { when });
  assert.equal(tell(b.toLowerCase()).how, 'same'); assert.equal(tell('K7F2').how, 'wrong'); assert.equal(tell(a).how, 'other'); assert.match(tell(a).lines[1], /not saved under a name/); assert.match(tell(a, null).lines[1], /could not be read/); assert.equal(tell(a, N.listOf(kept)).entry.name, 'Before'); assert.match(tell(a, N.listOf(kept)).lines.join(' '), /The paper is old.*drawing Before, saved a day/); const tree = clone(now); tree.tree.pop(); assert.equal(tell(C.codeOf(tree)).how, 'inside');
  const card = { _hass: { language: 'en', config: {} }, _data: { drawn: true }, _plan: now, _source: async () => store(kept) }, box = { innerHTML: '' }; await P._answer(card, box, a); assert.match(box.innerHTML, /<svg/); assert.match(box.innerHTML, />1: 30 cm</); assert.match(box.innerHTML, /<ol class="dfrad"><li>Wall 5 moved 30 cm/); await P._answer(card, box, b); assert.match(box.innerHTML, /The paper is right/); await P._answer(card, box, '<img>'); assert.doesNotMatch(box.innerHTML, /<img/); assert.equal(P.paperHtml(null), '');
});
test('the code is on every paper from the drawing and in the home binder', async () => {
  const { planSheet } = await import(F + 'plan-sheet.js'), { buildHouseEverything } = await import(F + 'planbuild.js'), B = await import(F + 'home-binder-view.js'), S = await import(F + 'plan-sheet-view.js'), T = new Tool('flat-2-rooms'), plan = T.rt.plan; T.stop(); const data = { ...(await buildHouseEverything(planForm(clone(plan)))), drawn: true }, code = C.codeOf(plan), seen = []; let blob = null; const had = [globalThis.URL.createObjectURL, globalThis.URL.revokeObjectURL, globalThis.navigator]; URL.createObjectURL = (b) => { blob = b; return 'blob:x'; }; URL.revokeObjectURL = () => {};
  try { const node = {}, el = { addEventListener() {}, querySelector: (s) => (node[s] ||= { focus() {} }), querySelectorAll: () => [] }; S.open({ _data: data, _plan: plan, _hass: { language: 'en', config: { unit_system: { length: 'km' } }, states: {} }, _fmStorage: {}, _objBox: () => new Map(), _roomAt: () => null, _itemsName: (x) => x }, null, () => ({ el, onClose() {}, content(s) { seen.push(s); return new Promise(() => {}); } })); await new Promise((r) => setTimeout(r, 20)); assert.match(await blob.text(), new RegExp(`Drawing ${code}`)); assert.match(seen[0], /Is a paper old\?/); assert.match(seen[0], new RegExp(code)); } finally { [URL.createObjectURL, URL.revokeObjectURL] = had; }
  assert.ok(planSheet(data, 0, { date: 'x' })); assert.match(B.listHtml({ language: 'en', config: {} }, { records: [], all: [], today: '2026-12-30', admin: false, code }), new RegExp(code));
});
test('a twin file brings the names along, and refuses what is not a drawing', async () => {
  const { verify } = await import(W + 'twin.js'), { value } = N.add({}, drawing('flat-2-rooms'), 'Before', 1), file = (v) => JSON.stringify({ format: 'sg-twin', version: 1, storage: { sg_drawing_names: v } }), r = verify(file(value), {}, {}); assert.equal(r.error, undefined); assert.equal(r.parts[0].freshOnes, 1); assert.equal(verify(file({ x: { name: 'no' } }), {}, {}).parts[0].invalid, 1);
});
