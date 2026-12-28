/* The card with fn/wall-follow.js: fetched the first time the walls go down, asked before every picture, and a tap finds a thing where it is drawn. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { lampHome, drawn, THREE, TYPES } from './lamp-home.mjs';
import { readFileSync } from 'node:fs';

const W = '../custom_components/windowlit/www/windowlit/', { WallFollow } = await import(W + 'fn/wall-follow.js'), { collect } = await import(W + 'fn/merged-meshes.js');
const plan = JSON.parse(readFileSync(new URL(W + 'demo_homes/flat-2-rooms.json', import.meta.url), 'utf8'));
const item = (type, y, x, z, ent) => ({ type, nameLabel: type, x, z, y, aimDir: 0, m: TYPES[type].m.slice(), f: TYPES[type].f.slice(), ent });
async function flat() {
  const d = await drawn(plan), r = d.room.find((q) => q.box[2] - q.box[0] > 2), x = (r.box[0] + r.box[2]) / 2, z = r.box[1] + 0.08, k = await lampHome(d, { items: { fm_sens0001: item('roundWallSensor', 1.9, x, z, 'sensor.a'), fm_lamp0001: item('wallLamp', 1.7, x + 0.6, z, 'light.wall') } });
  const g = new THREE.Group(); k._scen.add(g); g.scale.y = 0.5; Object.assign(k, { _wall: g, _e: 1, _canvas: { getBoundingClientRect: () => ({ left: 0, top: 0, width: 1000, height: 1000 }) } });
  k._cam = new THREE.PerspectiveCamera(40, 1, 0.1, 100); k._cam.position.set(x, 1.4, z + 4); k._cam.lookAt(x, 1.2, z); k._cam.updateMatrixWorld(true); k._ray = new THREE.Raycaster(); k._scen.updateMatrixWorld(true); return { k, x, z };
}
const at = (k, x, y, z) => { const p = new THREE.Vector3(x, y, z).project(k._cam); return { clientX: (p.x + 1) * 500, clientY: (1 - p.y) * 500 }; };

test('a tap close to a thing finds it where it is drawn, and not where it was', async () => {
  const { k, x, z } = await flat(); k._pickUp = () => null; const mid = () => { const b = new THREE.Box3(); for (const m of k._meshPerName.fm_lamp0001) b.expandByObject(m); return b.getCenter(new THREE.Vector3()).y; }, high = mid(), tap = (y) => k._pickUpEntity(at(k, x + 0.6, y, z)); assert.equal(tap(high), 'light.wall');
  k._wallFollow = new WallFollow(k); k._scen.updateMatrixWorld(true); const low = mid(); assert.ok(low < high - 0.5); assert.equal(tap(low), 'light.wall'); assert.equal(tap(high), null);
});
test('the box of a thing is that of the home, and its light starts where it does today', async () => {
  const { k } = await flat(), b = k._itemsBox('fm_sens0001'), L = k._lampFm?.find(([e]) => e === 'light.wall')?.[1].c0.y; k._wallFollow = new WallFollow(k); k._scen.updateMatrixWorld(true);
  assert.deepEqual(k._itemsBox('fm_sens0001'), b); assert.ok(new THREE.Box3().setFromObject(k._meshPerName.fm_sens0001[0]).max.y < 1.26); k._lampInit(); assert.equal(k._lampFm.find(([e]) => e === 'light.wall')[1].c0.y, L ?? k._lampFm.find(([e]) => e === 'light.wall')[1].c0.y); assert.ok(k._lampFm.find(([e]) => e === 'light.wall')[1].c0.y > 1.7);
});
test('it is fetched when the walls go down and not before, and draws again when it is there', async () => {
  const { k } = await flat(); let drawn = 0; k._drawNow = () => { drawn++; }; k._e = 0; k._onWalls(); assert.equal(k._wallFollow, undefined); k._e = 0.1; k._onWalls(); assert.equal(k._wallFollow.drop('x'), 0); assert.equal(k._itemsBox('fm_sens0001').max.y > 1.9, true);
  for (let i = 0; i < 100 && !k._wallFollow.list; i++) await new Promise((ok) => setTimeout(ok, 20)); assert.equal(k._wallFollow.list.length, 2); assert.ok(drawn > 0); let asked = 0; k._wallFollow.frame = () => { asked++; }; k._e = 0; k._onWalls(); assert.equal(asked, 1, 'also on the way up');
});
test('a thing leaves what is drawn as one while the walls move', async () => {
  const { k } = await flat(); k._mobPart = {}; k._wallFollow = new WallFollow(k); k._wall.scale.y = 1; collect(k); const S = k._pSam, mine = () => S.it.filter((q) => /^fm_/.test(q.m.name) && !S.resolve.has(q)).length, n = mine(); assert.ok(n > 0, 'it is drawn with others'); k._drawNow(); assert.equal(mine(), n);
  k._wall.scale.y = 0.8; k._drawNow(); assert.ok(mine() < n); collect(k); assert.equal(mine(), n); clearTimeout(S.t);
});
