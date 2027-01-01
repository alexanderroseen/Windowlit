// Run: node --test tests/room-edges.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
const W = new URL('../custom_components/windowlit/www/windowlit/', import.meta.url), { RoomEdges, topEdges } = await import(W + 'fn/room-edges.js'), { THREE } = await import(W + 'overview.js');
const at = (y) => new THREE.Matrix4().makeTranslation(0, y, 0), ys = (g) => { const p = g.getAttribute('position'); return new Set([...Array(p.count).keys()].map((i) => +p.getY(i).toFixed(2))); };
const home = () => { const scen = new THREE.Scene(), wall = new THREE.Mesh(new THREE.BoxGeometry(4, 2.4, 0.2), new THREE.MeshLambertMaterial()), sofa = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshLambertMaterial()); wall.name = 'samling_v|wall'; wall.position.y = 1.2; sofa.name = 'fm_sofa'; scen.add(wall, sofa); return { wall, sofa, k: { _scen: scen, _q: 'high', _night: 0, _data: { room: [{ y: 0 }] } } }; };
test('only the outline of the top: four lines on a wall, none on a sill or on what is below it', () => {
  const g = topEdges(new THREE.BoxGeometry(4, 2.4, 0.2), at(1.2), [0]); assert.equal(g.getAttribute('position').count, 8); assert.deepEqual([...ys(g)], [2.4]);
  const back = new THREE.BoxGeometry(4, 2.4, 0.2), i = back.getIndex().array; for (let j = 0; j < i.length; j += 3) [i[j], i[j + 1]] = [i[j + 1], i[j]]; assert.deepEqual([...ys(topEdges(back, at(1.2), [0]))], [2.4], 'inside out, as the walls of many homes');
  assert.equal(topEdges(new THREE.BoxGeometry(1, 0.9, 0.2), at(0.45), [0]).getAttribute('position').count, 0, 'the wall under a window');
  assert.equal(topEdges(new THREE.BoxGeometry(1, 0.9, 0.2), at(3.15), [0, 2.7]).getAttribute('position').count, 0, 'the same upstairs'); assert.equal(topEdges(new THREE.BoxGeometry(1, 2.4, 0.2), at(3.9), [0, 2.7]).getAttribute('position').count, 8);
});
test('dark by day, pale at night, and nothing in between', () => {
  const { k, wall, sofa } = home(), e = new RoomEdges(k); e.frame(); assert.equal(wall.children.length, 1); assert.equal(sofa.children.length, 0); assert.ok(e.m.visible && e.m.color.r < 0.1); const by = e.m.opacity;
  k._night = 1; e.frame(); assert.ok(e.m.visible && e.m.color.r > 0.7 && e.m.opacity < by); k._night = 0.5; e.frame(); assert.equal(e.m.visible, false); assert.equal(wall.children.length, 1, 'made once');
});
test('not in another theme, in the pictures of the quick card, on Low or while walking around; a new house gets its own', () => {
  for (const x of [{ _lookOn: 'neon' }, { _lookPause: '' }, { _gaOn: true }, { _q: 'low' }]) { const { k, wall } = home(), e = new RoomEdges(k); e.frame(); assert.ok(e.m.visible); Object.assign(k, x); e.frame(); assert.equal(e.m.visible, false, Object.keys(x)[0]); assert.equal(wall.children.length, 1); }
  const { k, wall } = home(), e = new RoomEdges(k), other = home(); e.frame(); k._scen = other.k._scen; e.frame(); assert.equal(wall.children.length, 0); assert.equal(other.wall.children.length, 1); e.off(); assert.equal(other.wall.children.length, 0);
});
/* A wall opens in its own shader for whoever comes close. A line that does not know hangs in the air: two threads where the wall was (F31-B5). */
const shaderOf = (m) => { const sh = { uniforms: {}, vertexShader: THREE.ShaderLib.basic.vertexShader, fragmentShader: THREE.ShaderLib.basic.fragmentShader }; m.onBeforeCompile(sh); return sh; };
const opensToo = (k, m) => { const sh = shaderOf(m); assert.match(sh.fragmentShader, /uSgTone > 0\.0\) \{[^}]*discard/); assert.match(sh.vertexShader, /vSgV = \(modelMatrix/); assert.equal(sh.uniforms.uSgTone, k._throughWalls.uSgTone); };
test('the lines go when the wall opens, also when they were made before the walls could open', async () => {
  const { k } = home(), e = new RoomEdges(k); e.frame(); opensToo(k, e.m); const was = k._throughWalls, { default: walls } = await import(W + 'fn/see-through-walls.js');
  k._wall = new THREE.Group(); k._allMat = []; k._drawNow = () => {}; walls.start({ card: k }); assert.equal(k._throughWalls, was, 'one opening for the whole card'); walls.stop();
});
test('the same in the other themes, for the walls only', async () => {
  const { readFileSync } = await import('node:fs'), look = readFileSync(new URL(W + 'fn/scene-look.js'), 'utf8'); assert.match(look, /k\._wall\?\.traverse\?\.\(\(o\) => opens\.add\(o\)\)/); assert.match(look, /wall \? openWithWalls\(k, m\) : m/);
});
