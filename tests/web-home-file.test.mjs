/* A home that is drawn on the demo page, saved as a file and opened in Home Assistant is the same home, field by field, and a file that cannot be used, an older one
   and a newer one are told, and take nothing away. The drawing tool and both sources are the real ones (web-home-file.mjs); what is seen is not tried here. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { web, open, homeAssistant, press, toFile, openFile, HOMES, differs, copy, asked, answer, planForm, sq, room, load } from './web-home-file.mjs';

const { feet } = await load('feet.js'), { check, read } = await load('plan-check.js');
/** What may differ: a picture gets a name of its own in the folder of the home it comes to. */
const MAY = /^underlay\.\d+\.media$/;
/** An opening is saved in whole centimetres, its place in millimetres, in both homes: in feet that is less than half an inch. */
const ROUNDED = { 'openings.0.pos': 0.0005, 'openings.0.width': 0.005, 'openings.0.height': 0.005 };

for (const [name, draw] of Object.entries(HOMES)) test(`${name}: the file from the page is the same home in Home Assistant, field by field`, async () => {
  const m = await web(); await draw(m); const drawn = copy(m.drawingPart(m.plan)), there = await press(m), text = await toFile(m), ha = homeAssistant(), n = await open(ha.hass);
  for (const [k, [a, b]] of Object.entries(differs(drawn, copy(m.drawingPart(there))))) assert.ok(name === 'drawn in feet and inches' && Math.abs(a - b) <= ROUNDED[k] + 1e-9, `${k}: ${a} was saved as ${b} on the page`);
  await openFile(n, text); assert.match(n.said.at(-1), /^home\.json has been loaded/); const here = await press(n), other = differs(copy(there), copy(here));
  assert.deepEqual(Object.keys(other).filter((k) => !MAY.test(k)), []); assert.equal(Object.keys(other).length, there.underlay.length, 'only the names of the pictures');
  assert.equal(ha.media.size, there.underlay.length); for (const u of here.underlay) assert.ok(ha.media.get(u.media.split('/').pop())?.startsWith(`${u.b}x${u.h} `), 'the picture itself lies in Home Assistant');
  const again = await toFile(n), wrap = (t) => { const { created, ...x } = JSON.parse(t); return x; }; assert.deepEqual(wrap(again), wrap(await toFile(await open(m.k._hass))), 'and a file from there is the same file');
});

test('the homes hold what the comparison is about', async () => {
  const p = {}; for (const [name, draw] of Object.entries(HOMES)) { const m = await web(); await draw(m); p[name] = await press(m); }
  const cabin = p['one room'], l = p['an L on two floors'], s = p['slanting walls'], roof = p['a roof with a dormer'], plot = p['a plot with a deck, a fence and trees'], f = p['drawn in feet and inches'];
  assert.equal(cabin.openings[0].pos, 1.234, 'to the millimetre'); assert.equal(cabin.room[0].area_id, 'kitchen'); assert.deepEqual(cabin.openings[1].muntins, [1, 2]);
  assert.deepEqual([l.storeys, l.north, l.groundLevel, l.room.length, l.underlay.length, l.openings[1].ent, l.openings[1].grip], [2, 212.5, -0.3, 4, 2, 'binary_sensor.front_door', 'bar']); assert.equal(l.underlay.find((u) => u.storey === 1).b, 2000, 'a large picture is made smaller once');
  assert.ok(s.wallList.every((w) => w.a[0] !== w.b[0] && w.a[1] !== w.b[1])); assert.deepEqual([s.wallList[0].facade, s.wallList[1].side, s.wallList[2].glass.posts, s.room[0].floor_mat, s.openings[1].passage], ['lap', 'neighbour', 3, 'tile', 'wall']);
  assert.deepEqual([roof.bodyList.length, roof.bodyList[0].roof.cover, roof.bodyList[0].roof.knee, roof.bodyList[0].roof.parts.map((q) => q.type), roof.openings[0].type], [2, 'sheet', 0.8, ['dormer', 'chimney', 'skylight'], 'garageDoor']);
  assert.deepEqual([plot.plot.p.length, plot.mark.length, plot.deck[0].stairs.pos, plot.lines[0].sort, plot.tree.length, plot.height.length, plot.beds.length], [4, 2, 1.25, 'fence', 2, 1, 1]);
  assert.deepEqual([feet(f.wallList[0].b[0]), feet(f.wallList[1].b[1]), feet(f.openings[0].pos), feet(f.openings[0].width), feet(f.openings[0].height)], ['14′ 7½″', '11′ 3″', '5′ 1″', '2′ 8″', '6′ 8″'], 'it still says what was written');
});

const HOME = () => ({ type: 'sg-husritning', version: 1, wallList: sq(0, 0, 6, 4).map((a, i, p) => ({ id: 'v' + (i + 1), a, b: p[(i + 1) % 4], t: 0.15, storey: 0 })), room: [{ id: 'r1', nameLabel: 'Den', p: sq(0, 0, 6, 4), storey: 0 }], openings: [{ id: 'o1', wall: 'v1', type: 'door', pos: 2.345, width: 0.9, height: 2.1 }] });
/** A home with a drawing of its own, that is not saved yet. pasted: what the box for an answer was opened with. */
async function mine() { const ha = homeAssistant(), n = await open(ha.hass); room(n, sq(0, 0, 3, 3), 'Mine'); n.pasted = []; n.importAnswer = async (text) => { n.pasted.push(text); }; asked.length = 0; return { ha, n, before: JSON.stringify(n.drawingPart(n.plan)) }; }

test('a file that is broken says so, and what is drawn stays', async () => {
  for (const [name, text, says] of [['empty', '', /not a valid JSON file|does not know this kind/], ['a web page', '<html>no</html>', /does not know this kind|not a valid JSON/], ['nothing in it', JSON.stringify({ wallList: [], room: [] }), /the drawing is empty/], ['walls that are no walls', JSON.stringify({ wallList: [null, 5, { a: 'x' }], room: [null] }), /the drawing is empty/]]) {
    const { n, before, ha } = await mine(); await openFile(n, text); assert.match(n.said.at(-1), says, name); assert.match(n.said.at(-1), /^! /, name); assert.equal(JSON.stringify(n.drawingPart(n.plan)), before, name); assert.deepEqual(ha.kept, {}, name); assert.deepEqual(asked, [], name);
  }
  // cut off on the way: the box that reads answers opens with the text, and says what is wrong
  const { n, before } = await mine(), text = JSON.stringify(HOME(), null, 1).slice(0, 400); await openFile(n, text); assert.deepEqual(n.pasted, [text]); assert.match(read(text).error[0], /stops before it is finished/); assert.equal(JSON.stringify(n.drawingPart(n.plan)), before);
});

test('a file with a part that cannot be used says which, and a picture that is no picture does not stop the house', async () => {
  const { n } = await mine(), x = HOME(); x.openings.push({ id: 'o2', wall: 'gone', type: 'door', pos: 1 }); x.underlay = [{ storey: 0, data: 'data:image/png;base64,enp6', b: 10, h: 10, mpp: 0.01, x: 0, z: 0, rotation: 0 }];
  await openFile(n, JSON.stringify(x)); assert.match(n.said.at(-1), /Underlay images that could not be loaded: 1\./); assert.match(n.said.at(-1), /Cannot be used and disappears when you save: doors and windows: 1\./); assert.equal(n.plan.wallList.length, 4);
});

test('a drawing is only replaced after a question, and undo gives it back', async () => {
  const { n, before } = await mine(); answer(false); try { await openFile(n, JSON.stringify(HOME())); } finally { answer(true); } assert.equal(asked.length, 1); assert.match(asked[0], /^Replace the drawing with home\.json\?.*4 walls and 1 rooms/); assert.equal(JSON.stringify(n.drawingPart(n.plan)), before);
  await openFile(n, JSON.stringify(HOME())); assert.equal(n.plan.room[0].nameLabel, 'Den'); n.undo(); assert.equal(JSON.stringify(n.drawingPart(n.plan)), before);
});

test('a file from a newer version keeps what is not known here, and says it', async () => {
  const { n } = await mine(), x = { ...HOME(), pools: [1] }; x.wallList[0].curve = 0.4; await openFile(n, JSON.stringify(x)); assert.match(n.said.at(-1), /Not drawn, but kept in the drawing: pools, curve\./); const p = await press(n); assert.deepEqual(p.kept, { pools: [1] }); assert.equal(p.wallList[0].curve, 0.4);
  const y = JSON.parse(await toFile(n)); assert.deepEqual([y.kept, y.wallList[0].curve], [{ pools: [1] }, 0.4], 'and gives it on');
  assert.deepEqual(check({ v: 9, walls: sq(0, 0, 6, 4).map((a, i, p) => ({ id: 'w' + i, a, b: p[(i + 1) % 4] })) }).wrong[0], ['The drawing is of version {n}, which is newer than this Windowlit can read.', { n: 9 }], 'the form that is saved in Home Assistant');
});
