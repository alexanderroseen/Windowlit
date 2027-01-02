/* Try an extension (UTB-1): the proposals beside the home, the tool on every kind of home, and the home itself the same before and after. No browser: a stand-in for the sheet. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
// Local hours in these solar fixtures are those at the chosen coordinates.
process.env.TZ = 'Europe/Stockholm';
const mem = new Map(); let full = false;
const W = '../custom_components/windowlit/www/windowlit/', { THREE, drawn } = await import('./lamp-home.mjs');
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => { if (full) throw new Error('QuotaExceeded'); mem.set(k, String(v)); }, removeItem: (k) => mem.delete(k), key: (i) => [...mem.keys()][i], get length() { return mem.size; } };
const ctx = new Proxy({}, { get: (t, k) => (k === 'measureText' ? () => ({ width: 10 }) : k in t ? t[k] : () => ({ addColorStop() {} })), set: (t, k, v) => ((t[k] = v), true) });
// an element that remembers what is written to it; the same selector gives the same stand-in
function El() {
  const m = new Map(), a = {};
  return { dataset: {}, style: {}, hidden: false, textContent: '', value: '', innerHTML: '', setAttribute: (k, v) => (a[k] = v), getAttribute: (k) => a[k] ?? null, removeAttribute: (k) => delete a[k], focus() {}, append() {}, appendChild() {}, remove() {}, addEventListener() {},
    getBoundingClientRect: () => ({ left: 0, top: 0, bottom: 0, width: 100, height: 100 }), querySelector(q) { if (!m.has(q)) m.set(q, El()); return m.get(q); }, querySelectorAll: () => [], getContext: () => ctx, get firstElementChild() { return this.querySelector(':first'); }, get lastElementChild() { return this.querySelector(':last'); } };
}
globalThis.document = { documentElement: { lang: 'en' }, createElement: El, head: El(), body: El() }; globalThis.addEventListener ??= () => {}; globalThis.removeEventListener ??= () => {};
const X = await import(W + 'fn/extension.js'), DEMO = await import(W + 'datasource/demo.js'), DS = await import(W + 'datasource.js'), { groundAt } = await import(W + 'fn/ground-height.js'), { sunOnTheFloor } = await import(W + 'fn/sun-in.js');
const home = (n) => JSON.parse(fs.readFileSync(new URL(W + 'demo_homes/' + n + '.json', import.meta.url), 'utf8')), VILLA = home('villa-1-storey');
const source = () => DEMO.demoSource({ plan: VILLA, planName: 'utb', language: 'en' });   // a new source = the page is loaded again
const cardOf = async () => { const S = await source(); return { S, _readOut: (k) => S.readOut(k), _others: (k, f, form) => DS.readAndWrite(S, k, f, form), _error() {} }; };
const deck = (o = {}) => ({ type: 'deck', x: 3, z: 8, angle: 90, width: 4, depth: 3, height: 0.4, rail: { height: 0.9, sides: ['front', 'left', 'right'] }, stairs: { side: 'front', pos: 0.5, width: 1.2 }, ...o });
const P = (id, nameLabel, o, house = '#') => ({ id, nameLabel, house, parts: [deck(o)] });
const round1 = (v) => Math.round(v * 10) / 10, J = JSON.stringify, base = (p) => J(X.normProposal(p)), others = () => J([...mem].filter(([k]) => !k.includes(X.STORE)).sort());
const it = (name, f) => test(name, async () => { mem.clear(); full = false; await f(); });

// ---------- the proposals beside the home ----------
it('a saved proposal is there after a reload, exactly the same', async () => {
  const p = P('a1', 'house'), r = await X.saveProposal(await cardOf(), p, null); assert.equal(r.copy, false);
  assert.deepEqual((await X.readProposals(await cardOf())).list, [p]);
});
it('what the older card has saved is opened, and is written back in the same form', async () => {
  // the form is what the older card wrote to its storage, with another place
  const old = { v: 1, list: [{ id: 'fmjh2k1abc', nameLabel: 'Tvättstugan', house: '#', parts: [{ type: 'deck', x: 6.4, z: 4.79, angle: 90, width: 4, depth: 3, height: 0.42, rail: { height: 0.9, sides: ['front', 'left', 'right'] }, stairs: { side: 'front', pos: 0.5, width: 1.2 } }] },
    { id: 'hem1', nameLabel: 'Hos mamma', house: '#hem', parts: [{ type: 'deck', x: 6.4, z: 4.79, angle: 90, width: 4, depth: 3, height: 0.42, rail: { height: 1, sides: [] }, stairs: null }] }],
  gone: [{ id: 'g1', nameLabel: 'Borta', house: '#', parts: [{ type: 'deck', x: 6.4, z: 4.79, angle: 90, width: 2.5, depth: 3, height: 0.42, rail: { height: 0.9, sides: ['front', 'left', 'right'] }, stairs: { side: 'left', pos: 1, width: 0.9 } }] }] };
  const k = await cardOf(); await k.S.writeTo('sg_utkast__forslag', old); assert.equal(X.STORE, 'sg_utkast__forslag');
  const { list, gone } = await X.readProposals(await cardOf()); assert.deepEqual(list, [old.list[0]]); assert.deepEqual(gone, old.gone);
  await X.saveProposal(k, list[0], base(list[0])); assert.deepEqual(await (await cardOf())._readOut(X.STORE), old, 'saved again without a change: byte for byte the same');
});
it('renamed after a reload: one row, the new name', async () => {
  const p = P('a1', 'Deck'); await X.saveProposal(await cardOf(), p, null); await X.saveProposal(await cardOf(), { ...p, nameLabel: '  Large   deck ' }, base(p));
  assert.deepEqual((await X.readProposals(await cardOf())).list.map((x) => x.nameLabel), ['Large deck']);
});
it('removing can be undone, also after a reload, and only the last five are kept', async () => {
  const p = P('a1', 'A'), q = P('b1', 'B', { width: 5 }); await X.saveProposal(await cardOf(), p, null); await X.saveProposal(await cardOf(), q, null);
  const r = await X.removeProposal(await cardOf(), 'a1'); assert.deepEqual(r.list, [q]); assert.deepEqual(r.gone, [p]);
  const u = await X.restoreProposal(await cardOf(), 'a1'); assert.deepEqual(u.gone, []); assert.deepEqual(new Set(u.list.map(J)), new Set([p, q].map(J)));
  const k = await cardOf(); for (let i = 0; i < 7; i++) { await X.saveProposal(k, P('p' + i, 'P' + i), null); await X.removeProposal(k, 'p' + i); }
  assert.deepEqual((await X.readProposals(k)).gone.map((x) => x.id), ['p6', 'p5', 'p4', 'p3', 'p2']);
});
it('the data of the home is the same byte for byte, and no restore point is made', async () => {
  const k = await cardOf(); await k.S.writeTo('sg_planritning', { v: 2, wallList: [[0, 0, 5, 0]] }); await k.S.writeTo('sg_foremal', { x: { x: 1 } }); await k.S.writeTo('sg_utkast', { v: 1, active: 'u1', draft: [{ id: 'u1', nameLabel: 'The sofa', move: {}, freshOnes: [] }] });
  const before = others(); assert.ok(before.includes('The sofa'));
  await X.saveProposal(k, P('a1', 'A'), null); await X.removeProposal(k, 'a1'); await X.restoreProposal(k, 'a1');
  assert.equal(others(), before); assert.ok(!DS.HOUSE_KEYS.includes(X.STORE));
});
it('changed on another screen: both versions are kept, and two saves at the same time do not overwrite each other', async () => {
  const p = P('a1', 'A'), k = await cardOf(); await X.saveProposal(k, p, null); await X.saveProposal(k, P('a1', 'A', { width: 6 }), base(p));
  const r = await X.saveProposal(k, P('a1', 'A', { width: 7 }), base(p)); assert.equal(r.copy, true); assert.notEqual(r.row.id, 'a1'); assert.deepEqual(r.list.map((x) => x.parts[0].width), [6, 7]);
  mem.clear(); const q = await cardOf(); await Promise.all([X.saveProposal(q, P('a1', 'A'), null), X.saveProposal(q, P('b1', 'B'), null), X.saveProposal(q, P('a1', 'A'), null)]);
  assert.deepEqual((await X.readProposals(q)).list.map((x) => x.id), ['a1', 'b1']);
});
it('at most 20 per home; another home has its own', async () => {
  const k = await cardOf(); for (let i = 0; i < X.MAX; i++) await X.saveProposal(k, P('p' + i, 'P' + i), null);
  await assert.rejects(X.saveProposal(k, P('extra', 'X'), null), (e) => e.full === true);
  await X.saveProposal(k, P('p3', 'New name'), base(P('p3', 'P3')));   // a saved one can still be changed
  await X.saveProposal(k, P('hem1', 'H', {}, '#hem'), null); assert.equal((await X.readProposals(k)).list.length, 20);
  assert.deepEqual((await X.readProposals(await cardOf(), '#hem')).list.map((x) => x.id), ['hem1']);
});
it('a row that is not understood is not shown and not lost; wrong numbers are held within the limits', async () => {
  const k = await cardOf(), roof = { id: 'tak1', nameLabel: 'Tak', parts: [{ type: 'roof', pitch: 12 }], extra: { a: [1, 2] } }; await k.S.writeTo(X.STORE, { v: 1, later: 7, list: [roof, null, P('a1', 'x'.repeat(90), { width: 900, height: -4, stairs: { side: 'house' }, rail: null })] });
  const { list } = await X.readProposals(k); assert.equal(list.length, 1); assert.equal(list[0].nameLabel.length, 40); assert.deepEqual([list[0].parts[0].width, list[0].parts[0].height], [20, 0.05]);
  await X.saveProposal(k, P('b1', 'B'), null); await X.removeProposal(k, 'b1'); const now = await k._readOut(X.STORE); assert.deepEqual(now.list[0], roof); assert.equal(now.later, 7);
  for (const x of [null, {}, P('<b>', 'A'), P('a', 'A', { x: NaN }), { id: 'a', parts: [] }]) assert.equal(X.normProposal(x), null);
});
it('a save that fails says so and changes nothing', async () => {
  const k = await cardOf(); await X.saveProposal(k, P('a1', 'A'), null); full = true;
  await assert.rejects(X.saveProposal(k, P('b1', 'B'), null)); full = false; assert.deepEqual((await X.readProposals(await cardOf())).list.map((x) => x.id), ['a1']);
});

// ---------- every kind of home ----------
const lgh = (d) => d.type === 'apartment', kOf = (d) => ({ _data: d, _room: d.room, _isLgh: () => lgh(d) });
const wall = (id, a, b, storey = 0) => ({ id, a, b, t: 0.2, storey }), ring = (p, s, storey) => p.map((a, i) => wall(s + i, a, p[(i + 1) % p.length], storey));
const HOUSE = (more = {}, storeys = 1, p = [[0, 0], [8, 0], [8, 6], [0, 6]]) => ({ v: 1, use: true, ceilHeight: 2.4, building: { type: 'villa' }, roof: 'flat', bodyList: [{ id: 'k1', storeys, ceilHeight: 2.4, roof: { form: 'flat' } }],
  wallList: Array.from({ length: storeys }, (_, s) => ring(p, 'v' + s + '_', s)).flat(), room: Array.from({ length: storeys }, (_, s) => ({ id: 'r' + s, nameLabel: s ? 'Upstairs' : 'Hall', p, storey: s })), openings: [], ...more });
const door = (id, w, s) => ({ id, wall: w, type: 'door', s, width: 0.9, height: 2.1, sill: 0 });
const corners = (q) => [[-0.5, 0], [0.5, 0], [0.5, 1], [-0.5, 1]].map(([u, v]) => X.pointAt(q, u * q.width, v * q.depth));

it('a drawn villa: only the doors that lead out, and a deck at each of them stands outside, below the floor', async () => {
  const d = await drawn(VILLA), k = kOf(d), before = J(d), D = X.outerDoors(k); assert.ok(D.length >= 2, J(D.map((x) => x.n)));
  assert.ok(D.every((o) => o.n.startsWith('dorr_'))); assert.ok(D.length < d.object.filter((o) => o.n.startsWith('dorr_')).length, 'the doors between rooms are left out');
  for (const o of D) { const q = X.deckByDoor(k, o); assert.ok(!X.goesIn(k, q), o.n); assert.ok(q.width >= 1 && q.width <= 4); assert.ok(Math.abs(groundAt(d, q.x, q.z) + q.height - ((o.room.y || 0) - 0.03)) < 0.011, o.n); }
  assert.equal(J(d), before, 'the home is only read');
});
it('two storeys: a door upstairs is no place for a deck, and a balcony above it shades it', async () => {
  const d = await drawn(HOUSE({ openings: [door('d1', 'v0_0', 4), door('d2', 'v1_2', 4)] }, 2)), k = kOf(d), D = X.outerDoors(k); assert.deepEqual(D.map((o) => o.n), ['dorr_d1']);
  const q = X.deckByDoor(k, D[0]), top = Math.min(...corners(q).map((c) => c[1])), box = d.room[0].box; assert.ok(top < box[1], 'outside, on the side of the door'); assert.ok(!X.goesIn(k, q));
  const noon = new Date(2026, 5, 21, 12), geo = { lat: 59.3, lon: 18 }, sun = async (room) => { const [f] = await sunOnTheFloor(X.deckAsRoom({ ...k, _data: { ...d, room, object: [] } }, q), noon, geo, async () => true); return f ? f.surface : 0; };
  const Q = corners(q), over = { id: 'b', type: 'balcony', outdoor: true, y: 2.6, box: [Math.min(...Q.map((c) => c[0])) - 9, Math.min(...Q.map((c) => c[1])) - 9, Math.max(...Q.map((c) => c[0])) + 9, Math.max(...Q.map((c) => c[1])) + 9] };
  assert.ok(await sun(d.room.filter((r) => !r.storey)) > q.width * q.depth * 0.95); assert.equal(await sun([...d.room, over]), 0);
});
it('a home without a door: two corners follow the nearest wall and close the gap to it, on every side', async () => {
  const d = await drawn(HOUSE()), k = kOf(d), [x0, z0, x1, z1] = d.room[0].box; assert.deepEqual(X.outerDoors(k), []);
  for (const [a, b, angle] of [[[x0 + 1, z1 + 0.4], [x0 + 5, z1 + 3.4], 90], [[x0 + 1, z0 - 0.4], [x0 + 5, z0 - 3.4], 270], [[x1 + 0.4, z0 + 1], [x1 + 3.4, z0 + 5], 0], [[x0 - 0.4, z0 + 1], [x0 - 3.4, z0 + 5], 180]]) {
    const q = X.deckByCorners(k, a, b); assert.equal(q.angle, angle); assert.ok(Math.abs(q.width - 4) < 0.01 && q.depth >= 3 && q.depth < 3.6, J(q)); assert.ok(!X.goesIn(k, q)); assert.ok(X.nearestWall(k, q.x, q.z)); assert.ok(Math.abs(q.height - 0.42) < 0.02);
  }
  assert.equal(X.deckByCorners(k, [x0, z1 + 2], [x0 + 0.2, z1 + 2.2]), null);
});
it('an L-shaped home: the inner corner is outside, a slanting wall gives a slanting deck', async () => {
  const L = kOf(await drawn(HOUSE({}, 1, [[0, 0], [8, 0], [8, 4], [4, 4], [4, 8], [0, 8]]))), [x0, z0] = L._data.room[0].box, q = X.deckByCorners(L, [x0 + 4.4, z0 + 4.4], [x0 + 7.5, z0 + 7]); assert.ok(q); assert.ok(!X.goesIn(L, q));
  const S = kOf(await drawn(HOUSE({ openings: [door('d1', 'v0_1', 2)] }, 1, [[0, 0], [8, 0], [5, 5], [0, 5]]))), [o] = X.outerDoors(S); assert.ok(o); assert.ok(o.angle % 90 > 5, String(o.angle)); const s = X.deckByDoor(S, o); assert.ok(!X.goesIn(S, s));
});
it('a model from a file with the names of the older card and rooms without an outline', async () => {
  const d = structuredClone(await drawn(HOUSE({ openings: [door('d1', 'v0_0', 4)] }))); for (const r of d.room) { delete r.poly; delete r.storey; } d.object.find((o) => o.n === 'dorr_d1').n = 'ytterdorr';
  const k = kOf(d), [o] = X.outerDoors(k); assert.equal(o.n, 'ytterdorr'); assert.ok(!X.goesIn(k, X.deckByDoor(k, o)));
});
it('on a slope the posts reach the lowest ground, and higher ground than the deck is found', async () => {
  const d = await drawn(HOUSE({ openings: [door('d1', 'v0_2', 4)] })), k = kOf(d), q = X.deckByDoor(k, X.outerDoors(k)[0]); assert.deepEqual(X.slopeUnder(k, q), [0, 0]);
  const [a, b] = [X.pointAt(q, -9, q.depth), X.pointAt(q, 9, q.depth)], tilt = (h) => ({ ...k, _data: { ...d, mark: { ...d.mark, heights: [{ h: 0, p: [[X.pointAt(q, -9, 0), X.pointAt(q, 9, 0)]] }, { h, p: [[a, b]] }] } } });
  const [low] = X.slopeUnder(tilt(-1), q); assert.ok(low < -0.9); const g = X.buildDeck(q, 0, false, low), box = new THREE.Box3().setFromObject(g); assert.ok(Math.abs(box.min.y - low) < 0.01);
  assert.ok(X.slopeUnder(tilt(1), q)[1] > q.height);
});

// ---------- the panel, with stand-ins for the sheet and the scene ----------
async function open(d, old) {
  const k = await cardOf(), H = { locale: { language: 'en' }, states: {}, config: { latitude: 59.3, longitude: 18 } }; let v = null;
  const E = El(); Object.assign(k, { _data: d, _room: d.room, _hass: H, _scen: new THREE.Scene(), _level: {}, _displayMode: 1, _displayModeNr: 0, shown: [], _isLgh: () => lgh(d), _drawNow() {}, _fly() {}, _apply() {}, show(m) { this.shown.push(m); this._displayModeNr++; }, _canvas: El(), _groundPoint: () => null, shadowRoot: Object.assign(El(), { activeElement: null }), _extensionLast: old && old._extensionLast });
  k._sheet = { v: null, async openUp(x) { v = this.v = { ...x, saveFn: undefined }; x.draw(E); return true; }, close() { v.close(); } }; const t = await X.tryExtension(k, null); t.sun = async () => {}; clearTimeout(t.sunT);
  return { k, t, v, data: J(d), body: () => t.el.querySelector('.body').innerHTML, says: () => t.el.querySelector('.say').textContent, list: () => t.el.querySelector('.saved').innerHTML, state: () => t.el.querySelector('.state').textContent };
}
const click = (o, u, d = {}) => o.t.click(u, { dataset: d, getAttribute: () => null });
const groups = (o) => o.k._scen.children.filter((c) => c.name === 'extension').length;

it('the panel: by a door, before and after, name, save, reload, show, change, remove, undo; the home is untouched', async () => {
  const d = await drawn(VILLA); let o = await open(d); assert.deepEqual(o.k.shown, ['utomhus']); assert.match(o.list(), /No saved proposals/); assert.match(o.body(), /By the door, /); assert.equal(o.v.unsaved(), false);
  await click(o, 'door', { i: 0 }); assert.equal(o.v.unsaved(), true); assert.equal(o.state(), 'Not saved yet.'); assert.equal(groups(o), 1); click(o, 'before'); assert.equal(groups(o), 0); assert.equal(o.says(), 'The house as it is now.'); click(o, 'after'); assert.equal(groups(o), 1);
  o.t.change({ dataset: { field: 'name' }, value: 'Laundry <b>' }); await click(o, 'save'); assert.equal(o.v.unsaved(), false); assert.equal(o.state(), 'Saved.'); assert.equal(o.says(), 'Laundry <b> is saved.'); assert.match(o.list(), /Laundry &lt;b&gt;/);
  o.k._sheet.close(); assert.equal(groups(o), 0); assert.deepEqual(o.k.shown, ['utomhus', 'inomhus']); assert.equal(o.k._extension, null); assert.equal(J(o.k._data), o.data);
  o = await open(d); assert.ok(!o.t.q); const id = o.t.store.list[0].id; await click(o, 'show', { id }); assert.ok(o.t.q); assert.equal(o.v.unsaved(), false); assert.match(o.list(), /shown now/);
  o.t.set('depth', 2.5); assert.equal(o.state(), 'The changes are not saved.'); await o.v.saveFn(); assert.equal(o.v.unsaved(), false);
  await click(o, 'savenew'); assert.equal(o.t.store.list.length, 2); assert.notEqual(o.t.p.id, id); await click(o, 'delete', { id }); assert.ok(o.t.q); assert.match(o.list(), /Undo: bring back Laundry/); o.k._sheet.close();
  o = await open(d); await click(o, 'undo'); assert.equal(o.t.store.list.length, 2); assert.equal(o.t.q.depth, 2.5); await click(o, 'delete', { id }); assert.equal(o.t.q, null); o.k._sheet.close(); assert.equal(J(d), o.data);
});
it('the panel: a deck that was never saved comes back with Undo, and is there when the panel is opened again', async () => {
  const d = await drawn(VILLA); let o = await open(d); o.t.put(deck()); await click(o, 'remove'); assert.equal(o.t.q, null); assert.match(o.list(), /bring back the deck/); await click(o, 'undo'); assert.equal(o.t.q.width, 4); await click(o, 'save'); o.k._sheet.close();
  o = await open(d, o.k); assert.equal(o.v.unsaved(), false); assert.equal(o.t.p.nameLabel, 'Proposal 1'); o.k._sheet.close();
  localStorage.setItem('sg_hus_id', 'cabin'); globalThis.localStorage.sg_hus_id = 'cabin'; const c = await open(d, o.k); assert.equal(c.t.q, null, 'not in another home'); c.k._sheet.close(); delete globalThis.localStorage.sg_hus_id;
});
it('the panel: a failed save keeps the changes and the panel stays', async () => {
  const o = await open(await drawn(VILLA)); o.t.put(deck()); full = true; await assert.rejects(o.v.saveFn()); assert.equal(o.says(), 'Could not save. Try again.'); assert.equal(o.v.unsaved(), true); full = false; o.k._sheet.close();
});
it('the panel: no outer door says why and leaves two corners, an apartment says why it does not work', async () => {
  let o = await open(await drawn(HOUSE())); assert.match(o.body(), /has no outer door/); assert.doesNotMatch(o.body(), /data-u="door"/); const [x0, , , z1] = o.k._data.room[0].box;
  click(o, 'draw'); assert.ok(o.k._pressHook); assert.match(o.body(), /Place point in the middle/); o.t.press({ x: x0 + 1, z: z1 - 1 }); assert.equal(o.says(), 'Tap the ground outside the house.'); o.t.press({ x: x0 + 1, z: z1 + 0.3 }); assert.equal(o.says(), 'Tap the opposite corner.');
  o.t.press({ x: x0 + 5, z: z1 + 3 }); assert.equal(o.t.q.width, 4); assert.equal(o.k._pressHook, null); assert.equal(groups(o), 1); o.k._sheet.close();
  for (const n of ['flat-2-rooms', 'flat-two-levels']) { o = await open(await drawn(home(n))); assert.match(o.body(), /This home is an apartment/); assert.doesNotMatch(o.body(), /<button/); assert.deepEqual(o.k.shown, []); o.k._sheet.close(); }
});
it('at most three draw calls for the deck and four for the sizes, and everything is released', async () => {
  const d = await drawn(VILLA), o = await open(d); o.t.put(deck()); let n = 0; o.k._scen.traverse((x) => { if (x.isMesh || x.isLine || x.isSprite) n++; }); assert.equal(n, 7);
  o.t.change({ dataset: { field: 'sizes' }, checked: false }); n = 0; o.k._scen.traverse((x) => { if (x.isMesh || x.isLine || x.isSprite) n++; }); assert.equal(n, 3); o.k._sheet.close(); assert.equal(o.k._scen.children.length, 0);
});

// ---------- an angle, a roof and the edge of the plot ----------
const near = (a, b, m, e = 0.02) => assert.ok(Math.abs(a - b) <= e, `${m}: ${a} and ${b}`), RECT = [[0, 0], [8, 0], [8, 6], [0, 6]];
const WING = { back: { form: 'back', side: 'right', width: 2, reach: 2.5 }, out: { form: 'out', side: 'left', width: 1.5, reach: 5 } }, ROOF = { height: 2.3, depth: 3, slope: 3 };
it('an angle: both kinds on both sides, measured, with a railing only where one can fall, and read back as it was made', async () => {
  for (const angle of [90, 0, 270, 37.4]) for (const side of ['left', 'right']) for (const form of ['back', 'out']) {
    const q = deck({ angle }), w = { ...WING[form], side }, parts = X.arrange(q, w, ROOF), m = X.measureAll(parts); assert.deepEqual(X.wingOf(parts), w); assert.deepEqual(X.roofOf(parts), ROOF);
    near(m.area, 12 + w.width * (form === 'back' ? 5.5 : 5), 'area');
    // front 4 − 1.2 for the stairs, the free side 3; back: front 2, outer side 5.5, the end 2; out: front 1.5, outer side 5, the inner side past the deck 2
    near(m.rail, form === 'back' ? 2.8 + 3 + 2 + 5.5 + 2 : 2.8 + 3 + 1.5 + 5 + 2, 'railing ' + [angle, side, form], 0.06); assert.equal(m.steps, 3);
    const p = { ...P('a1', 'A'), parts }, k = await cardOf(); mem.clear(); await X.saveProposal(k, p, null); assert.equal(J((await X.readProposals(await cardOf())).list), J([X.normProposal(p)])); assert.equal(J(X.normProposal(JSON.parse(base(p)))), base(p), 'the same byte for byte'); assert.deepEqual(X.wingOf(X.normProposal(p).parts), w);
  }
});
it('a second deck that is neither, and a roof that lacks a size: the first is drawn and kept, the row with the other is left alone', async () => {
  const free = deck({ x: 20, z: 3, angle: 12, stairs: null }), q = deck(); assert.equal(X.wingOf([q, free]), null); const o = await open(await drawn(VILLA)); o.t.put(q); o.t.p.parts.push(free); o.t.set('depth', 4); assert.deepEqual(o.t.parts[1], free); o.t.setWing('out-left'); assert.equal(o.t.parts.length, 3); assert.deepEqual(o.t.parts[2], free); o.t.move(0, 1); assert.ok(Math.hypot(o.t.parts[2].x - 20, o.t.parts[2].z - 3) > 0.9, 'moves along'); o.k._sheet.close();
  const row = { id: 'n1', nameLabel: 'Later', house: '#', parts: [deck(), { type: 'roof', x: 1, z: 1, angle: 90, width: 4, depth: 3 }] }, k = await cardOf(); await k.S.writeTo(X.STORE, { v: 1, list: [row], gone: [] }); await X.saveProposal(k, P('b1', 'B'), null); assert.deepEqual((await k._readOut(X.STORE)).list[0], row); assert.equal((await X.readProposals(k)).list.length, 1);
});
it('round the corner: the deck reaches the corner, the second part lies along the side wall and nothing is in the house', async () => {
  const d = await drawn(HOUSE({ openings: [door('d1', 'v0_2', 4)] })), k = kOf(d), q = X.deckByDoor(k, X.outerDoors(k)[0]);
  for (const side of ['left', 'right']) {
    const n = X.toCorner(k, q, side); assert.ok(n, side); assert.ok(n.width > q.width); const s = side === 'left' ? -1 : 1, a = X.pointAt(q, -s * q.width / 2, 0), b = X.pointAt(n, -s * n.width / 2, 0); near(a[0], b[0], 'the other end stays'); near(a[1], b[1], 'the other end stays');
    const parts = X.arrange(n, { ...WING.back, side }, null); assert.ok(parts.every((w) => !X.goesIn(k, w)), side); const wrong = X.arrange(q, { ...WING.back, side }, null); assert.ok(X.goesIn(k, wrong[1]), 'without reaching the corner it would be in the house');
  }
});
it('a roof shades: at noon the deck is dark under it, a low sun comes in under the front, and a smaller or steeper roof is counted as it is', async () => {
  const q = deck({ x: 0, z: 0, angle: 90, height: 0.4 }), k = { _data: { room: [], object: [], mark: { level: 0 } }, _isLgh: () => false }, geo = { lat: 59.3, lon: 18 };
  const lit = async (parts, h, m = 5) => (await sunOnTheFloor(X.deckAsRoom(k, q, parts), new Date(2026, m, 21, h), geo, async () => true)).reduce((n, f) => n + f.surface, 0);
  const open_ = await lit([q], 12), roof = (r) => X.arrange(q, null, { ...ROOF, ...r }); near(open_, 12, 'all of it without a roof', 0.4);
  const noon = await lit(roof({}), 12), small = await lit(roof({ depth: 1 }), 12), evening = await lit(roof({}), 19), low = await lit(roof({ slope: 12 }), 12, 2), flat = await lit(roof({ slope: 0 }), 12, 2);
  assert.ok(noon < open_ * 0.75, `noon ${noon}`); assert.ok(small > noon, `a smaller roof ${small}`); assert.ok(evening > 0, `the evening ${evening}`); assert.ok(low <= flat, `steeper ${low} ${flat}`);
  const wing = X.arrange(q, WING.out, null); near(await lit(wing, 12), X.measureAll(wing).area, 'both parts are counted', 0.6);
});
it('the distance to the edge of the plot: only with a drawn one, with the stairs and the roof, and what is outside is said', async () => {
  const L = (p) => ({ plot: { p } }), far = await drawn(HOUSE(L([[-10, -10], [20, -10], [20, 20], [-10, 20]]))), k = kOf(far), [x0, , , z1] = far.room[0].box, q = deck({ x: x0 + 4, z: z1 + 0.2, stairs: null }), edge = Math.max(...far.plotBoundary.map((p) => p[1]));
  near(X.toBoundary(k, [q]), edge - q.z - 3, 'the front'); near(X.toBoundary(k, [{ ...q, stairs: { side: 'front', pos: 0.5, width: 1.2 } }]), edge - q.z - 3 - 0.56, 'the stairs'); near(X.toBoundary(k, X.arrange(q, null, { ...ROOF, depth: 4 })), edge - q.z - 4, 'the roof'); near(X.toBoundary(k, [{ ...q, depth: 12 }, { ...q, z: edge - 1, depth: 2.5 }]), -1.5, 'outside');
  const none = await drawn(HOUSE()); assert.ok(none.mark.plot, 'the frame round the home is there'); assert.equal(X.toBoundary(kOf(none), [q]), null); assert.equal(X.toBoundary(kOf({ ...far, plotBoundary: [[90, 90], [99, 90], [99, 99]] }), [q]), null, 'the house is not on that plot');
  for (const d of [far, none]) { const o = await open(d); o.t.put(q); const says = o.t.el.querySelector('.about').textContent; if (d === far) assert.match(says, /m to the edge of the plot/); else assert.doesNotMatch(says, /plot/); assert.doesNotMatch(o.body(), /permit/i); o.t.set('depth', 12); o.t.move(0, 5); if (d === far) assert.match(o.t.el.querySelector('.warn').textContent, /outside the edge of the plot/); o.k._sheet.close(); }
});
it('the panel: an angle and a roof follow the deck, are saved and opened again, and go away again', async () => {
  const d = await drawn(HOUSE({ openings: [door('d1', 'v0_2', 4)] })); let o = await open(d); await click(o, 'door', { i: 0 }); const one = J(o.t.parts); const pick = (field, value, checked) => o.t.change({ dataset: { field }, value, checked });
  pick('wing', 'out-left'); pick('wing', ''); assert.equal(J(o.t.parts), one, 'taken away: as before'); pick('roof', '', true); pick('roof', '', false); assert.equal(J(o.t.parts), one);
  o.t.set('width', 3); pick('stairSide', 'right'); pick('wing', 'back-right'); assert.match(o.says(), /ends at the corner of the house: [\d.]+ m wide/); assert.equal(o.t.q.stairs.side, 'front', 'the side is taken'); assert.equal(o.t.inHouse, false); pick('roof', '', true); assert.equal(o.t.parts.length, 3);
  for (const [f, v] of [['depth', 4], ['height', 0.6], ['wingWidth', 1.4], ['wingBack', 3], ['roofSlope', 5], ['roofHeight', 2.5]]) o.t.set(f, v); assert.deepEqual(X.wingOf(o.t.parts), { form: 'back', side: 'right', width: 1.4, reach: 3 }); assert.deepEqual(X.roofOf(o.t.parts), { height: 2.5, depth: 4, slope: 5 }, 'a roof as deep as the deck follows it'); assert.equal(o.t.parts.length, 3);
  o.t.set('width', round1(o.t.q.width - 1)); assert.equal(o.t.parts.length, 3); assert.equal(X.wingOf(o.t.parts).width, 1.4); o.t.move(0, 0.1); assert.ok(X.wingOf(o.t.parts)); o.t.set('depth', 11.5); assert.equal(X.wingOf(o.t.parts).reach, 0.5); assert.deepEqual(o.t.limit('depth'), [0.5, 11.5, 0.1]);
  o.t.set('depth', 3); o.t.set('roofSlope', 20); assert.match(o.t.el.querySelector('.warn').textContent, /roof is only|goes into the house/); const before = J(X.normProposal(o.t.p).parts); await click(o, 'save'); o.k._sheet.close();
  o = await open(d); await click(o, 'show', { id: o.t.store.list[0].id }); assert.equal(J(o.t.parts), before); assert.equal(o.v.unsaved(), false); assert.match(o.list(), new RegExp(String(X.measureAll(o.t.parts).area).split('.')[0])); assert.equal(J(d), o.data); o.k._sheet.close();
});
it('four draw calls with a roof and an angle, every surface faces outwards, and the posts stand on the deck', async () => {
  const q = deck(), g = X.buildDeck(q, 0, false, 0, X.arrange(q, WING.back, ROOF)); assert.equal(g.children.length, 4);
  for (const m of g.children) { const p = m.geometry.attributes.position, n = m.geometry.attributes.normal, i = m.geometry.index.array, v = (a, j) => new THREE.Vector3().fromBufferAttribute(a, j); for (let j = 0; j < i.length; j += 3) { const a = v(p, i[j]), f = v(p, i[j + 1]).sub(a).cross(v(p, i[j + 2]).sub(a)); assert.ok(f.dot(v(n, i[j])) > 0); } }
  g.updateMatrixWorld(true); const box = new THREE.Box3().setFromObject(g), [x, z] = X.pointAt(q, 4, 0); near(box.max.y, 0.4 + 2.3 + 0.06, 'the top of the roof'); assert.ok(box.containsPoint(new THREE.Vector3(x, 0.2, z)), 'the second part is where the numbers say'); near(X.roofAt({ height: 2.7, slope: 3 }, 3), 2.543, 'the front of it');
});
it('the panel: the sun is told for both parts together, and less of it with a roof', async () => {
  const d = await drawn(HOUSE({ openings: [door('d1', 'v0_2', 4)] })), o = await open(d); await click(o, 'door', { i: 0 }); o.t.change({ dataset: { field: 'wing' }, value: 'out-left' }); o.t.day = '6-21'; o.t.min = 750;
  const sun = async () => { clearTimeout(o.t.sunT); await Object.getPrototypeOf(o.t).sun.call(o.t); const m = /Sun on ([\d.]+) of ([\d.]+)/.exec(o.t.el.querySelector('.sun').firstElementChild.textContent); return m.slice(1).map(Number); };
  const [a, all] = await sun(); near(all, X.measureAll(o.t.parts).area, 'both parts', 0.06); assert.ok(a > all * 0.9, `${a} of ${all}`); o.t.change({ dataset: { field: 'roof' }, checked: true }); const [b] = await sun(); assert.ok(b < a - 4 && b > 3, `${b} with a roof`); o.k._sheet.close();
});
