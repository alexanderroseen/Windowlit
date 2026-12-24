/* Try an extension (UTB-1): the proposals beside the home, the tool on every kind of home, and the home itself the same before and after. No browser: a stand-in for the sheet. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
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
const J = JSON.stringify, base = (p) => J(X.normProposal(p)), others = () => J([...mem].filter(([k]) => !k.includes(X.STORE)).sort());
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
  click(o, 'draw'); assert.ok(o.k._pressHook); assert.match(o.body(), /Place point in the middle/); o.t.press({ x: x0 + 1, z: z1 - 1 }); assert.equal(o.says(), 'Press the ground outside the house.'); o.t.press({ x: x0 + 1, z: z1 + 0.3 }); assert.equal(o.says(), 'Press the opposite corner.');
  o.t.press({ x: x0 + 5, z: z1 + 3 }); assert.equal(o.t.q.width, 4); assert.equal(o.k._pressHook, null); assert.equal(groups(o), 1); o.k._sheet.close();
  for (const n of ['flat-2-rooms', 'flat-two-levels']) { o = await open(await drawn(home(n))); assert.match(o.body(), /This home is an apartment/); assert.doesNotMatch(o.body(), /<button/); assert.deepEqual(o.k.shown, []); o.k._sheet.close(); }
});
it('at most three draw calls for the deck and four for the sizes, and everything is released', async () => {
  const d = await drawn(VILLA), o = await open(d); o.t.put(deck()); let n = 0; o.k._scen.traverse((x) => { if (x.isMesh || x.isLine || x.isSprite) n++; }); assert.equal(n, 7);
  o.t.change({ dataset: { field: 'sizes' }, checked: false }); n = 0; o.k._scen.traverse((x) => { if (x.isMesh || x.isLine || x.isSprite) n++; }); assert.equal(n, 3); o.k._sheet.close(); assert.equal(o.k._scen.children.length, 0);
});
