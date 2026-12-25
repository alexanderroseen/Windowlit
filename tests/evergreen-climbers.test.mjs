/* Climbers in the plant list that keep their leaves in winter, and those that do not. */
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.self ??= globalThis;
const W = '../custom_components/windowlit/www/windowlit/', THREE = await import(W + 'three.module.min.js'), { plantModelRef, plantType } = await import(W + 'plant3d.js');
const SNOW = 'eef3fb';
const parts = (v, month, snow = false) => { const g = plantModelRef(THREE, { id: 'k1', planted: '2020', ...v }, { isIt: 2026, month, snow }); g.updateMatrixWorld(true); return g.children.filter((o) => o.material.opacity).map((o) => ({ c: o.material.color.getHexString(), p: [...o.geometry.attributes.position.array], box: new THREE.Box3().setFromObject(o) })); };
const of = (list, colours) => list.filter((q) => colours.includes(q.c));

const green = parts({ type: 'Murgröna' }, 7).filter((q) => q.p.length).map((q) => q.c);
const KEEP = [{ type: 'Murgröna' }, { type: 'Ivy' }, { type: 'Klätterväxt', nameLabel: 'Murgröna' }, { type: 'Climber', nameLabel: 'Hedera helix' }, { nameLabel: 'Ivy' }, { type: 'Kaprifol', nameLabel: 'Vintergrön kaprifol' }, { type: 'Evergreen honeysuckle' }];
const DROP = [{ type: 'Kaprifol' }, { type: 'Kaprifol', nameLabel: 'vid murgrönan' }, { type: 'Vildvin' }, { type: 'Climber', nameLabel: 'Boston ivy' }, { type: 'Virginia creeper' }, { type: 'Blåregn' }, { type: 'Klätterhortensia' }, { type: 'Humle' }, { type: 'Vindruva' }];

test('an evergreen climber has the same leaves in every month', () => {
  for (const v of KEEP) {
    assert.equal(plantType(v), 'climber', JSON.stringify(v)); const summer = of(parts(v, 7), green.slice(1));
    assert.ok(summer.length >= 2);
    for (const month of [1, 2, 3, 4, 5, 10, 11, 12]) assert.deepEqual(of(parts(v, month), green.slice(1)).map((q) => q.p), summer.map((q) => q.p), `${JSON.stringify(v)} ${month}`);
  }
});
test('its snow lies on it only when there is snow, and stays within the plant', () => {
  for (const month of [1, 12]) {
    const bare = parts({ type: 'Murgröna' }, month), white = of(parts({ type: 'Murgröna' }, month, true), [SNOW]); assert.equal(of(bare, [SNOW]).length, 0); assert.equal(white.length, 1);
    const all = bare.reduce((b, q) => b.union(q.box), new THREE.Box3()).expandByScalar(0.1); assert.ok(all.containsBox(white[0].box)); assert.ok(white[0].p.length / 9 < 500, 'light to draw');
  }
});
test('every other climber is bare in winter and has its leaves in summer', () => {
  for (const v of DROP) { const count = (month) => parts(v, month).filter((q) => q.c !== parts(v, 1)[0].c).length; assert.equal(count(1), 0, JSON.stringify(v)); assert.ok(count(7) >= 2, JSON.stringify(v)); }
});
