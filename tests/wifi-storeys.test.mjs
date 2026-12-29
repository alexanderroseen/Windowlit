/* The Wi-Fi coverage in a home on several storeys: every storey is measured over its own floor and painted on it, the floor between them dampens, the lists say which floor a room is on,
   and in a flat only the home counts. All five example homes. No browser: the canvas is a stand-in that counts what is painted. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
const W = '../custom_components/windowlit/www/windowlit/', { THREE, drawn } = await import('./lamp-home.mjs'), load = (f) => import(W + f);
const WT = await load('fn/wifi-coverage.js'), NET = (await load('fn/network.js')).default, { roomAt } = await load('fn/room-at.js'), { obstacle } = await load('fn/rays.js');
const { translateData } = await load('fn/field-names.js'), { check } = await load('fn/plan-check.js');
const paint = () => { const c = { squares: [] }; return new Proxy(c, { get: (o, k) => (k in o ? o[k] : k === 'fillRect' ? (x, y) => o.squares.push([x / 12, y / 12]) : k === 'measureText' ? () => ({ width: 10 }) : () => ({ addColorStop() {} })), set: (o, k, v) => ((o[k] = v), true) }); };
globalThis.document.createElement = () => { const ctx = paint(); return { style: {}, getContext: () => ctx }; };
globalThis.CSS ??= { escape: String };

const HOMES = { flat: 'flat-2-rooms', split: 'flat-two-levels', show: 'show-home', studio: 'studio-stairs', villa: 'villa-1-storey' };
const model = async (n, change = (x) => x) => { const x = change(translateData(JSON.parse(fs.readFileSync(new URL(`${W}demo_homes/${HOMES[n]}.json`, import.meta.url), 'utf8')))); return drawn(Array.isArray(x.wallList) ? x : check(x).plan); };
const data = {}; for (const n of Object.keys(HOMES)) data[n] = await model(n);
const card = (d) => ({ _data: d, _room: d.room, _storey: null, _roomAt: (x, z, y) => roomAt(d.room, x, z, { y }) });
const V = (x, y, z) => new THREE.Vector3(x, y, z), storeyOf = (r) => r.storey || 0;
const middle = (r, up = 1) => V((r.box[0] + r.box[2]) / 2, (r.y || 0) + up, (r.box[1] + r.box[3]) / 2);
const largest = (d, storey) => d.room.filter((r) => !r.outdoor && storeyOf(r) === storey).sort((a, b) => (b.box[2] - b.box[0]) * (b.box[3] - b.box[1]) - (a.box[2] - a.box[0]) * (a.box[3] - a.box[1]))[0];
const measured = async (d, p) => { const k = card(d), G = WT.gridLines(k); return { k, G, R: await WT.nodCover(k, G, p) }; };
const mean = (G, v, storey) => { let s = 0, n = 0; for (let i = 0; i < G.n; i++) if (G.room[i] && storeyOf(G.room[i]) === storey) { s += v[i]; n++; } return s / n; };

// ---------- the calculation ----------
test('all five example homes: every point is one metre over the floor of its own room, and no room is missing', () => {
  for (const [n, d] of Object.entries(data)) {
    const G = WT.gridLines(card(d)); assert.ok(G.n > 0, n);
    for (let i = 0; i < G.n; i++) if (G.room[i]) assert.ok(Math.abs(G.pkt[i * 3 + 1] - (G.room[i].y || 0) - 1.04) < 1e-5, `${n}: ${G.room[i].id}`);
    const seen = new Set(G.room); for (const r of d.room) assert.ok(seen.has(r), `${n}: ${r.id} is in the calculation`);
  }
});
test('a home on several storeys: a router upstairs is better upstairs than down, and one downstairs the other way round', async () => {
  for (const n of ['split', 'show', 'studio']) {
    const d = data[n]; assert.equal(WT.storeys(d).length, 2, n);
    const down = await measured(d, middle(largest(d, 0))), up = await measured(d, middle(largest(d, 1)));
    for (const band of ['r24', 'r5']) {
      assert.ok(mean(up.G, up.R[band], 1) > mean(up.G, up.R[band], 0) + 3, `${n} ${band}: upstairs`); assert.ok(mean(down.G, down.R[band], 0) > mean(down.G, down.R[band], 1) + 3, `${n} ${band}: downstairs`);
      assert.ok(mean(up.G, up.R[band], 1) > mean(down.G, down.R[band], 1), `${n} ${band}: the bedrooms gain by the router upstairs`);
    }
  }
});
test('the floor between two storeys dampens once, by ITU-R P.1238: wood in a house, concrete in a flat', () => {
  for (const [n, want] of [['show', [5, 7]], ['split', [10, 13]]]) {
    const d = data[n], k = card(d), r = largest(d, 1), at = middle(r), below = roomAt(d.room, at.x, at.z, { storey: 0 }); assert.ok(below, n);
    const s = WT.link(k, V(at.x, 1.5, at.z), V(at.x + 0.05, 3.8, at.z)); assert.deepEqual([s[3], s[4]], want, n);
    const slant = WT.link(k, V(at.x, 2.4, at.z), V(at.x + 0.6, 3.2, at.z + 0.6)); assert.deepEqual([slant[3], slant[4]], want, n + ' at a slant');
    assert.deepEqual(WT.link(k, V(at.x, 3.8, at.z), V(at.x + 0.5, 4.2, at.z)).slice(3), [0, 0], n + ' within the storey');
  }
});
test('the roof dampens', () => {
  const d = data.villa, r = d.room.find((q) => q.id === 'living_room') || d.room[0], at = middle(r), s = WT.link(card(d), at, V(at.x + 0.3, 9, at.z + 0.3)); assert.ok(s[3] >= 3 && s[4] >= 5, JSON.stringify(s));
});
test('cameras and the sun still see no floor in the list they share', () => { const k = card(data.show); WT.link(k, V(0, 1, 0), V(1, 1, 1)); assert.ok(!obstacle(k).some((o) => /^(golv_|storey_)/.test(o.n))); });
test('homes on one storey have the very same values as before (taken again in assignment 137: two walls that meet in a corner count as one, 657 squares are better and none is worse)', async () => {
  const plain = await model('villa', (x) => ({ ...x, wallList: x.wallList.map(({ facade, colour, ...w }) => w) }));   // the villa got its facades later (assignment 130); the values were taken with plain walls
  const hash = async (n) => { const d = n === 'villa' ? plain : data[n], r = d.room.find((q) => !q.outdoor), { R } = await measured(d, middle(r)); return createHash('sha1').update(Buffer.from(R.r24.buffer)).update(Buffer.from(R.r5.buffer)).digest('hex').slice(0, 10); };
  assert.equal(await hash('villa'), 'f19dc0d9b5'); assert.equal(await hash('flat'), 'f09129d144', 'the rooms of the flat');
});
test('a flat: nothing outside the home is counted, on one storey or two; a house has its plot', () => {
  for (const n of ['flat', 'split']) { const G = WT.gridLines(card(data[n])); assert.ok(G.flat && G.room.every(Boolean), n); assert.deepEqual(WT.sumUp(G, new Float32Array(G.n)).outdoor, [0, 0, 0]); }
  for (const n of ['show', 'studio', 'villa']) assert.ok(WT.gridLines(card(data[n])).room.includes(null), n);
});
test('a cellar: over it is the house and not the garden, and under a storey that juts out it is outdoors', () => {
  const box = (id, storey, y, b) => ({ id, nameLabel: id, storey, y, box: b }), d = { mark: { plot: [0, 0, 10, 10], level: 0 }, object: [], material: {}, room: [box('cellar', 0, -2.5, [2, 2, 4, 4]), box('hall', 1, 0, [2, 2, 8, 8]), box('attic', 2, 2.8, [2, 2, 9, 8])] };
  const G = WT.gridLines(card(d)), out = [...G.room.keys()].filter((i) => !G.room[i]).map((i) => [G.pkt[i * 3], G.pkt[i * 3 + 2]]), has = (x, z) => out.some((p) => p[0] === x && p[1] === z);
  assert.equal(has(6.25, 6.25), false); assert.equal(has(8.25, 6.25), true); assert.equal(has(1.25, 1.25), true);
  assert.deepEqual(WT.link(card(d), V(3, -1.5, 3), V(3.01, 3.8, 3)).slice(3), [10, 14], 'two floors, though none of them is drawn');
});

// ---------- the layer ----------
/** The network layer on a card, with nodes at given places: { id: [x, y, z] }. */
function layer(d, places) {
  const k = { ...card(d), _scen: new THREE.Scene(), _hass: { states: {}, user: { is_admin: true } }, _drawNow() {}, _panel: null, _multiIds: () => null, _isLast: () => false, _readStop: () => false, _controls: { target: V(0, 0, 0) } };
  const N = Object.assign(Object.create(NET), { k, turnedOn: true, cover: true, band: 1, test: null, coverNr: 0, coverCache: new Map(), coverRes: null, coverGrp: null, counts: null, mesh: new Map(), pos: {}, selected: null, el: { cover: { setAttribute() {}, removeAttribute() {} } }, drawLinks() {} });
  N.network = { source: 'manual', clients: [], noder: Object.keys(places).map((id, i) => ({ id, nameLabel: id, roll: i ? 'nod' : 'main', online: true })) };
  for (const [id, p] of Object.entries(places)) { const g = new THREE.Group(); g.position.set(...p); g.userData.type = 'saved'; N.mesh.set(id, g); }
  k._networkLayer = N; return N;
}
const at = (r) => middle(r).toArray(), planes = (N) => N.coverGrp.children.map((m) => ({ y: +m.position.y.toFixed(3), squares: m.material.map.image.getContext().squares.length }));
test('another floor is chosen: its own map on its own floor, and nothing is calculated again', async () => {
  const d = data.show, N = layer(d, { Down: at(largest(d, 0)), Up: at(largest(d, 1)) }); await N.coverTally();
  const G = N.coverGrid, count = (f) => G.room.filter(f).length, per = N.coverRes.per, first = planes(N);
  assert.deepEqual(first.map((p) => p.y), [0.06, -0.34, -0.41], 'the whole house: the ground floor, which is what is seen, and the garage floor that lies lower'); assert.equal(first[0].squares, count((r) => r && !storeyOf(r) && r.id !== 'garage'));
  N.group = null; N.k._storey = 1; N.coverShow(); const up = planes(N); assert.deepEqual(up.map((p) => p.y).sort(), [-0.34, -0.41, 2.86]);
  assert.equal(up.find((p) => p.y === 2.86).squares, count((r) => r && storeyOf(r) === 1)); assert.equal(up.find((p) => p.y === -0.34).squares, count((r) => r && r.id === 'garage'), 'the garage beside the house is still seen');
  await N.coverTally(); assert.equal(N.coverRes.per, per, 'the same calculation'); N.k._storey = 0; N.coverShow(); assert.deepEqual(planes(N), first); assert.equal(N.coverRes.per, per);
});
test('a node that is moved straight up is calculated again', async () => {
  const d = data.show, N = layer(d, { Node: at(largest(d, 0)) }); await N.coverTally(); const was = N.coverRes; N.mesh.get('Node').position.y += 2.8; await N.coverTally(); assert.notEqual(N.coverRes, was);
  assert.ok(mean(N.coverGrid, N.coverRes.now, 1) > mean(N.coverGrid, was.now, 1));
});
test('the weakest rooms are looked for on all floors and say which one they are on; a home on one floor says nothing about floors', async () => {
  const rows = (h) => [...h.matchAll(/data-n="room"[^>]*>([^<]*)</g)].map((m) => m[1]);
  const show = layer(data.show, { Node: at(data.show.room.find((r) => r.id === 'kitchen')) }); await show.coverTally(); const h = show.coverSection(); assert.ok(rows(h).length && rows(h).every((t) => / · (Ground floor|Floor 2)$/.test(t)), rows(h).join()); assert.ok(rows(h).some((t) => /Floor 2$/.test(t)));
  assert.match(h, /The figures count all floors\. The picture shows Ground floor\./); assert.match(h, /walls and floors dampen/); assert.match(h, /The plot:/);
  const villa = layer(data.villa, { Node: at(data.villa.room[0]) }); await villa.coverTally(); const v = villa.coverSection(); assert.ok(rows(v).length); assert.doesNotMatch(v, /Floor \d|all floors|floors dampen/); assert.match(v, /The house at 5 GHz/);
});
test('a flat speaks of the home and not of a plot', async () => {
  for (const n of ['flat', 'split']) { const N = layer(data[n], { Node: at(largest(data[n], 0)) }); await N.coverTally(); const h = N.coverSection(); assert.match(h, /The home at 5 GHz/); assert.doesNotMatch(h, /The plot|The house/); assert.ok(N.coverGrp.children.every((m) => m.position.y > 0), n + ': no map on the ground'); }
});
test('Try a node: it stands on the floor that is shown, counts every floor, and can be put on another one', async () => {
  const d = data.show, N = layer(d, { Node: at(d.room.find((r) => r.id === 'garage')) }), bed = largest(d, 1), shown = []; N.draw = N.sync = N.showTest = () => {}; N.k._undoNote = () => {}; N.k._undoPos = () => ({}); N.k._controls.target.copy(middle(bed, 0)); N.k._storey = 1;
  N.k._storeys = { choose(s) { shown.push(s); N.k._storey = s; } };
  N.testStart(null); assert.ok(Math.abs(N.test.p.y - 3.8) < 1e-9, 'one metre over the floor upstairs');
  const g = new THREE.Group(); g.position.copy(N.test.p); g.userData.type = 'saved'; N.mesh.set('test', g); N.selected = 'test'; await N.coverTally();
  const html = N.testResult(); assert.match(html, / · Floor 2: /); assert.match(html, /Good outdoor coverage/);
  const both = N.coverRes, choice = N.floorChoice('test'); assert.equal((choice.match(/<button/g) || []).length, 2); assert.match(choice, /data-s="1"[^>]*aria-pressed="true"/);
  await N.toFloor(0); assert.ok(Math.abs(g.position.y - 1) < 1e-9); assert.deepEqual(shown, [0]); await N.coverTally(); assert.notEqual(N.coverRes, both); assert.ok(mean(N.coverGrid, N.coverRes.including, 1) < mean(N.coverGrid, both.including, 1), 'worse upstairs from below');
  assert.equal(layer(data.villa, { Node: [0, 1, 0] }).floorChoice('Node'), '', 'nothing to choose on one storey');
});
test('a router whose room is upstairs starts upstairs, and one downstairs a metre over the floor as before', () => {
  const d = data.show, bed = largest(d, 1), hall = d.room.find((r) => r.id === 'hall'), N = layer(d, {}), room = { 'device_tracker.up': bed, 'device_tracker.down': hall };
  N.k._entRoom = (id) => room[id].id; N.k._entPoint = (id) => middle(room[id], 0).setY(1.3);
  assert.ok(Math.abs(N.start3d({ id: 'a', ent: 'device_tracker.up' }, 0).p.y - 3.8) < 1e-9); assert.equal(N.start3d({ id: 'b', ent: 'device_tracker.down' }, 0).p.y, 1);
});
