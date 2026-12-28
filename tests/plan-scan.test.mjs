import test from 'node:test';
import assert from 'node:assert/strict';
import { glb, usdz } from './plan-scan-files.mjs';
import { readFile } from 'node:fs/promises';

globalThis.self = globalThis.window = globalThis;
globalThis.location = new URL('http://localhost/');
globalThis.HTMLElement = class {};
globalThis.customElements = { get() {}, define() {} };
const fn = '../custom_components/windowlit/www/windowlit/fn/';
const I = await import(fn + 'plan-import.js'), { kindOf } = await import(fn + 'file-kind.js');
const { filMethods } = await import(fn + 'drawer-file.js');
const near = (a, b) => assert.ok(Math.abs(a - b) <= 0.050001, a + ' expected near ' + b);
const scans = [['room.glb', glb()], ['room.usdz', usdz()]];
if (process.env.WINDOWLIT_TEST_USDC) scans.push(['binary.usdz', usdz(await readFile(process.env.WINDOWLIT_TEST_USDC))]);
for (const [name, data] of scans) {
  test(name + ' brings over the walls, both rooms and openings within 5 cm', async () => {
    const file = new File([data], name);
    assert.equal(await kindOf(file, true), 'scan');
    const { plan: p } = await I.readHome(file);
    assert.equal(p.wallList.length, 5);
    assert.equal(p.room.length, 2);
    assert.equal(p.openings.length, 2);
    for (const [x, y, a, b] of [[1,2,7,2], [7,2,7,6], [1,6,7,6], [1,2,1,6], [4,2,4,6]]) {
      const match = (u, v) => Math.hypot(u[0]-x,u[1]-y) <= 0.05 && Math.hypot(v[0]-a,v[1]-b) <= 0.05;
      assert.ok(p.wallList.some(w => match(w.a,w.b) || match(w.b,w.a)));
    }
    const bounds = p.room.map(r => [0,1].flatMap(j => {
      const dims = r.p.map(q => q[j]); return [Math.min(...dims), Math.max(...dims)];
    })).sort((a,b) => a[0]-b[0]);
    [1.05,3.95,2.05,5.95,4.05,6.95,2.05,5.95].forEach((v,i) => near(bounds.flat()[i],v));
    for (const [type,x,y,width,height,sill] of [['door',4,3.45,0.9,2.1,0],['windowPane',5.6,2,1.2,1.2,0.8]]) {
      const o = p.openings.find(q => q.type === type), w = p.wallList.find(q => q.id === o.wall);
      const n = Math.hypot(w.b[0]-w.a[0],w.b[1]-w.a[1]);
      [x,y].forEach((v,i) => near(w.a[i] + (w.b[i]-w.a[i])*o.pos/n,v));
      near(o.width,width); near(o.height,height); near(o.sill,sill);
    }
  });
  test(name + ' damage leaves the existing drawing untouched', async () => {
    const plan = { wallList: [{ id: 'existing' }], items: {}, room: [] }, before = structuredClone(plan);
    const tool = { plan, k: {}, notify() { assert.fail(); }, before() { assert.fail(); } };
    const broken = new File([data.subarray(0, data.length - 8)], name);
    await assert.rejects(filMethods.importHome.call(tool, broken, I, {}), /damaged|could not be read/);
    assert.deepEqual(plan, before);
  });
}
test('a standard GLB still opens as a model', async () => {
  assert.equal(await kindOf(new File([glb('model')], 'building.glb'), true), 'model');
  assert.equal(await kindOf(new File([glb('model')], 'Polycam export.glb'), true), 'scan');
  assert.equal(await kindOf(new File([glb()], 'building.glb')), 'model');
  const bad = usdz(); bad[100] ^= 1;
  await assert.rejects(I.readHome(new File([bad], 'bad.usdz')), /damaged/);
});
