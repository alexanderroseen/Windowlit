import test from 'node:test';
import assert from 'node:assert/strict';
/* The drawing tool says what is there: a drawing that is cleared is empty, a door is called by its room, and a tool that is still on says so. */
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL('http://localhost/'); globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} };
const F = '../custom_components/windowlit/www/windowlit/fn/';
const { default: designer } = await import(F + 'drawer.js'), { openingMethods } = await import(F + 'drawer-openings.js'), { normPlan } = await import(F + 'planbuild.js'), { INSTRUCTIONS } = await import(F + 'plan-paste.js'), { read } = await import(F + 'plan-check.js');
const box = (x, z, w = 4, d = 3) => [[x, z], [x + w, z], [x + w, z + d], [x, z + d]];
const HOUSE = { v: 1, use: true, nameLabel: 'Home', north: 90, storeys: 2, roof: 'gableRoof', trim: { casing: 0.09 }, groundLevel: -0.9, future: 7,
  bodyList: [{ id: 'k1', storeys: 2, roof: { form: 'gableRoof', parts: [{ type: 'chimney', x: 2, z: 1 }] } }, { id: 'k2', type: 'garage', storeys: 1 }],
  wallList: [['v1', [0, 0], [8, 0]], ['v2', [8, 0], [8, 3]], ['v3', [8, 3], [0, 3]], ['v4', [0, 3], [0, 0]], ['v5', [4, 0], [4, 3]]].map(([id, a, b]) => ({ id, a, b, t: 0.1 })),
  room: [{ id: 'r1', nameLabel: 'Hall', p: box(0, 0) }, { id: 'r2', nameLabel: 'Kitchen: east', p: box(4, 0) }], tree: [{ x: 1, z: 9 }],
  openings: [{ id: 'o1', wall: 'v5', type: 'door', pos: 1.5, width: 0.9, out: 1 }, { id: 'o2', wall: 'v3', type: 'door', pos: 6, width: 0.9, out: 1 }, { id: 'o3', wall: 'v1', type: 'windowPane', pos: 6, width: 1.2 }],
  underlay: [{ storey: 0, media: 'u0', b: 100, h: 100 }] };
const tool = (v = HOUSE) => { const said = [], rt = Object.assign(Object.create(designer), openingMethods, { k: { _hass: { areas: {}, states: {} } }, plan: normPlan(v), hist: [], forward: [], storey: 1, folds: {}, cameWith: {}, said, modeEl: {}, dlg: { querySelector: () => null, querySelectorAll: () => [] } });
  for (const f of ['draw', 'drawSide', 'updTools', 'updStorey', 'updHouse', 'ulCancel', 'modeKey', 'toSelected', 'tallySuggestion', 'keepDraft']) rt[f] = () => {}; rt.notify = (t) => said.push(t); return rt; };

test('a drawing that is cleared is as a new one, but for its name, north and what it is', () => {
  const rt = tool(), fresh = rt.emptied(), empty = rt.drawingPart(normPlan({ use: true, nameLabel: 'Home', north: 90, underlay: rt.plan.underlay }));
  assert.deepEqual(fresh, empty); assert.equal(fresh.storeys, 1); assert.equal(fresh.bodyList.length, 1); assert.ok(!(fresh.bodyList[0].roof.parts || []).length); assert.deepEqual([fresh.trim, fresh.shell, fresh.kept, fresh.groundLevel], [null, null, null, null]);
  const was = JSON.stringify(rt.drawingPart(rt.plan)); rt.before(); Object.assign(rt.plan, fresh); rt.after(''); assert.equal(rt.plan.wallList.length, 0); assert.deepEqual(rt.emptied(), rt.drawingPart(rt.plan), 'cleared twice is the same');
  rt.undo(); assert.equal(JSON.stringify(rt.drawingPart(rt.plan)), was);
});
test('a door is called by the room it opens into, a window by the room it is in, and more of them have a number', () => {
  const rt = tool(), P = rt.plan, [a, , w] = P.openings; const name = (o) => rt.openingName(o);
  assert.equal(name(w), 'Window in Kitchen: east');
  a.out = 1; const one = rt.openingRoom(a, P.wallList[4]).nameLabel; a.out = -1; const two = rt.openingRoom(a, P.wallList[4]).nameLabel; assert.deepEqual([one, two].sort(), ['Hall', 'Kitchen: east']);
  const hall = tool(); for (const o of hall.plan.openings.slice(0, 2)) { o.out = 1; if (hall.openingRoom(o, hall.plan.wallList.find((q) => q.id === o.wall)).nameLabel !== 'Hall') o.out = -1; }
  const [inside, outside] = hall.plan.openings;
  assert.equal(hall.openingName(outside), 'Door to Hall');
  assert.equal(hall.openingName(inside), 'Door between Hall and Kitchen: east');
  assert.match(hall.openingText(inside), /^Door between Hall and Kitchen: east: 0\.9\d* × 2\.1\d* m$/);
  const other = { ...inside, id: 'another', out: -inside.out };
  hall.plan.openings.push(other);
  assert.equal(hall.openingName(inside), 'Door 1 between Hall and Kitchen: east');
  assert.equal(hall.openingName(other), 'Door 2 between Hall and Kitchen: east');
  other.nameLabel = 'Sliding screen';
  assert.equal(hall.openingName(other), 'Sliding screen');
  assert.equal(hall.openingName(inside), 'Door between Hall and Kitchen: east');
  hall.plan.room = []; assert.equal(hall.openingName(hall.plan.openings[1]), 'Door 2 in wall 3');
});
test('the measures from the corners are marked in the drawing at both ends, on the side of the room, and a wall without a room says why there are none', () => {
  const rt = Object.assign(tool(), { storey: 0 }), o = rt.plan.openings[0], w = rt.plan.wallList[4], put = [], lines = []; let from; rt.toSk = (p) => [p[0] * 100, p[1] * 100];
  const x = { save() {}, restore() {}, beginPath() {}, stroke() {}, setLineDash() {}, moveTo: (a, b) => { from = [a, b]; }, lineTo: (a, b) => lines.push([from, [a, b]]), measureText: () => ({ width: 40 }) };
  for (const out of [1, -1]) { o.out = out; put.length = lines.length = 0; rt.openingMeasures(x, o, '#fff', (t, s) => put.push([t, s[0]]));
    assert.deepEqual(put.map((q) => q[0]), ['1.00 m', '1.00 m']); assert.equal(lines.length, 6); const right = rt.openingRoom(o, w).nameLabel !== 'Hall'; for (const [, p] of put) assert.equal(p[0] > 400, right); }
  assert.match(rt.cornerFields(o, w), /rtoc-start/); rt.plan.room = []; assert.match(rt.cornerFields(o, w), /no corner to measure from/); put.length = 0; rt.openingMeasures(x, o, '#fff', (t) => put.push(t)); assert.equal(put.length, 0);
});
test('a door tool that is still on when a door is chosen says so, with the way out', () => {
  const rt = tool(), h = { dataset: {} }, b = {}; rt.dlg.querySelector = (q) => (q === '#rtverkh' ? h : b);
  rt.tools = 'door'; rt.updHint(); assert.match(h.textContent, /^Door: tap/); assert.equal(b.hidden, true);
  rt.selected = { type: 'opening', id: 'o1' }; rt.updHint(); assert.match(h.textContent, /still on/); assert.equal(b.hidden, false); assert.equal(b.textContent, 'Done with doors');
  rt.tools = 'choose'; rt.updHint(); assert.match(h.textContent, /^Select and move/); assert.equal(b.hidden, true);
});
test('an assistant is asked to list, to ask and then to draw, and questions from it are not called a broken drawing', () => {
  const at = ['1. List what you see', '2. Ask me', 'wait for my answers', '3. When I have answered', 'What I know', '"walls"'].map((s) => INSTRUCTIONS.indexOf(s)); assert.ok(at.every((n, i) => n > (at[i - 1] ?? 0)), at.join());
  assert.match(read('Which way is north, and how high is the ceiling?').error[0], /answer it there first/);
});

test('a sensor that gets into another room is called by the room it came from', () => {
  const rooms = [{ id: 'k', nameLabel: 'Kitchen' }, { id: 'g', nameLabel: 'Closet' }], plan = (at) => ({ room: rooms, openings: [{ id: 'o1', ent: 'binary_sensor.w', at }] });
  const rt = Object.assign(Object.create(designer), { plan: plan('g'), hist: [JSON.stringify(plan('k'))], roomsWere: ['k', 'g'], sensorsWere: new Map([['o1', rooms[0]]]), sensorRooms: () => new Map([['o1', rooms[1]]]), openingName(o) { return `Window in ${this.plan.room.find((r) => r.id === o.at).nameLabel}`; } });
  assert.equal(rt.sensorsSaid(), 'The sensor of Window in Kitchen is now in Closet.'); assert.equal(rt.sensorsSaid(), '');
});
