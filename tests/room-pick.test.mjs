import test from 'node:test';
import assert from 'node:assert/strict';
const W = '../custom_components/windowlit/www/windowlit/', { THREE } = await import(W + 'overview.js'), { RoomLine, RoomPick, edgeOf, givePick, inside, pickNumbers, pickStyles } = await import(W + 'fn/room-pick.js'), { SceneLook } = await import(W + 'fn/scene-look.js'), { PICTURE_LOOKS, SCENE_LOOKS, pictureLooks } = await import(W + 'fn/themes.js');
const L = { id: 'l', poly: [[0, 0], [4, 0], [4, 2], [2, 2], [2, 4], [0, 4]] }, box = (id, x, z = 0, more = {}) => ({ id, box: [x, z, x + 4, z + 4], ...more });
const home = (over = {}) => ({ _scen: new THREE.Scene(), _renderer: {}, _displayMode: 1, _selected: null, _data: { room: [box('a', 0), box('b', 4), box('c', 8), box('up', 0, 0, { storey: 1, y: 2.6 }), box('deck', 0, 4, { outdoor: true })], object: [] }, _groupData: (id) => ({ ab: { id, room: ['a', 'b'] }, c: { id, room: ['c'] }, up: { id, room: ['up'] } })[id], _scen5: { focusGrad: (on) => (on ? 1 : 0) }, _canvas: { clientHeight: 600 }, _cam: { position: new THREE.Vector3(6, 20, 2), fov: 45 }, _controls: { target: new THREE.Vector3(6, 0, 2) }, ...over });
const line = (k) => k._scen.children.filter((o) => o.name === 'look_room');

test('the numbers for the surfaces: how much, the height of the room, the box of the house and the sides', () => {
  const n = pickNumbers([L], [[[0, 0], [10, 0], [10, 6], [0, 6]]], 0.5); assert.deepEqual([...n.slice(0, 2)], [0.5, 6]); assert.ok(n[2] < 0 && n[3] > 2.4 && n[3] < 3); assert.ok(n[4] < 0 && n[6] > 10 && n[7] > 6); assert.deepEqual([...n.slice(8, 12)], [0, 0, 4, 0]);
  assert.ok(inside(L.poly, 1, 3) && !inside(L.poly, 3, 3), 'a room round a corner');
  const round = { id: 'r', poly: Array.from({ length: 40 }, (_, i) => [3 * Math.cos(i * Math.PI / 20), 3 * Math.sin(i * Math.PI / 20)]) }, m = pickNumbers([round], [], 1); assert.equal(m[1], 4, 'too many corners: as a box'); assert.ok(m.every(Number.isFinite));
});
test('the line goes round the rooms and not between two parts of one', () => {
  const c = new THREE.Color('#86ecc8'), d = new THREE.Color('#04110c'), n = (l) => edgeOf(l, 0.06, c, d).getAttribute('position').count / 12; assert.equal(n([box('a', 0)]), 4); assert.equal(n([box('a', 0), box('b', 4)]), 6); assert.equal(n([L]), 6);
  const g = edgeOf([box('a', 0)], 0.06, c, d); g.computeBoundingBox(); assert.ok(g.boundingBox.min.x === 0 && g.boundingBox.max.x === 4 && g.boundingBox.min.y > 2.4, 'on the inner half of the walls'); const lum = (q) => 0.2126 * q.r + 0.7152 * q.g + 0.0722 * q.b; assert.ok((lum(c) + 0.05) / (lum(d) + 0.05) > 3, 'the line is seen beside the dark one, whatever the floor is');
});
test('chosen, changed and left: one line, numbers of its own for each home, and nothing left', () => {
  const k = home(), p = new RoomPick(k, '#86ecc8'); p.frame(); assert.equal(line(k).length, 0); assert.equal(p.list[0], 0);
  k._selected = 'ab'; p.frame(); assert.equal(line(k).length, 1); assert.deepEqual([p.list[0], p.list[1]], [1, 8]); const was = line(k)[0]; p.frame(); assert.equal(line(k)[0], was, 'nothing new while it is the same'); assert.equal(was.material.depthTest, false, 'walls and furniture do not hide it');
  k._selected = 'c'; p.frame(); assert.equal(p.list[1], 4); assert.equal(line(k).length, 1);
  k._wall = { scale: { y: 0.4 }, position: { y: 0.1 } }; p.frame(); assert.deepEqual([line(k)[0].scale.y, line(k)[0].position.y], [0.4, 0.1], 'it follows the walls down'); k._wall = null;
  k._selected = 'up'; p.frame(); assert.equal(line(k).length, 0, 'a storey that is not shown'); k._storey = 1; p.frame(); assert.equal(line(k).length, 1); k._storey = undefined; k._storeys = { apart: {} }; p.frame(); assert.equal(line(k).length, 1, 'all floors apart: every one is seen'); k._storeys = null; k._selected = 'c'; p.frame();
  const k2 = home({ _selected: 'ab' }), p2 = new RoomPick(k2, '#86ecc8'), now = THREE.ShaderLib.standard.uniforms.pickRoom.value; p2.frame(); givePick(k._scen); assert.equal(now[1], 4); givePick(k2._scen); assert.equal(now[1], 8); assert.equal(THREE.UniformsUtils.clone(THREE.ShaderLib.basic.uniforms).pickRoom.value, now, 'every material reads the same list');
  for (const over of [{ _gaOn: true }, { _displayMode: 0 }, { _lookPause: '' }]) { Object.assign(k, over); p.frame(); assert.equal(line(k).length, 0, Object.keys(over)[0]); Object.assign(k, { _gaOn: false, _displayMode: 1, _lookPause: null }); p.frame(); assert.equal(line(k).length, 1); }
  k._floorExtra = { c: { over: true } }; p.frame(); assert.equal(p.list[0], 0, 'a map of the heat keeps its colours'); assert.equal(line(k).length, 1, 'and the line tells which room it is'); p.off(); p2.off(); assert.equal(line(k).length + line(k2).length, 0);
});
test('both Focus themes have it, no other does, and close to the chosen room there is one line and not two', () => {
  for (const look of SCENE_LOOKS) { const k = home(), s = new SceneLook(k, look); assert.equal(!!s.pick, look.startsWith('focus'), look); s.off(); }
  for (const look of ['focus', 'focus-green']) { const k = home({ _selected: 'c' }); k._cam.position.set(10, 8, 2); k._controls.target.set(10, 0, 2); const s = new SceneLook(k, look); s.near(); assert.equal(line(k).filter((o) => o.isMesh).length, 1, look); k._selected = null; s.near(); assert.ok(line(k).length >= 3, 'nothing chosen: as before'); s.off(); assert.equal(line(k).length, 0); }
  assert.equal((pickStyles.match(/^ *#if/gm) || []).length, (pickStyles.match(/^ *#endif/gm) || []).length); assert.ok(THREE.ShaderChunk.opaque_fragment.includes(pickStyles)); assert.equal(THREE.ShaderChunk.common.split('varying vec3 vPickAt').length, 2, 'once');
});
test('Focus green has the pictures of Focus', () => {
  assert.ok(!PICTURE_LOOKS.includes('focus-green') && PICTURE_LOOKS.length === SCENE_LOOKS.length - 1); assert.deepEqual(pictureLooks({ getAttribute: (n) => (n === 'data-look' ? 'focus-green' : 'isDark') }), ['focus']);
});
test('every other look has the line on the floor: it follows the choice, touches no surface, and is gone with it', () => {
  const k = home(), l = new RoomLine(k), on = () => k._scen.children.filter((o) => o.name === 'room_line'); l.update(); assert.equal(on().length, 0);
  k._selected = 'ab'; l.update(); assert.equal(on().length, 1); const m = on()[0]; l.update(); assert.equal(on()[0], m, 'nothing new while it is the same'); m.geometry.computeBoundingBox(); assert.ok(m.geometry.boundingBox.max.y < 0.1, 'on the floor'); assert.equal(m.material.depthTest, false); assert.equal(OF_NONE(k), true);
  k._selected = 'c'; l.update(); assert.equal(on().length, 1); assert.notEqual(on()[0], m);
  for (const over of [{ _gaOn: true }, { _displayMode: 0 }, { _lookIs: { pick: {} } }]) { const was = Object.fromEntries(Object.keys(over).map((n) => [n, k[n]])); Object.assign(k, over); l.update(); assert.equal(on().length, 0, Object.keys(over)[0]); Object.assign(k, was); l.update(); assert.equal(on().length, 1); }
  k._selected = null; l.update(); assert.equal(on().length, 0);
});
const OF_NONE = (k) => { const was = [...THREE.ShaderLib.standard.uniforms.pickRoom.value]; givePick(k._scen); return was.every((v, i) => v === THREE.ShaderLib.standard.uniforms.pickRoom.value[i]); };
