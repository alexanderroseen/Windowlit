import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
globalThis.self ||= globalThis;
const W = new URL('../custom_components/windowlit/www/windowlit/', import.meta.url);
const HOMES = ['flat-2-rooms', 'flat-two-levels', 'villa-1-storey', 'show-home'], BACK = new Set(['bed', 'sofa', 'tvBench', 'kitchenRow', 'fridge', 'wardrobe', 'toilet', 'washbasin', 'desk', 'hallBench', 'nightstand', 'bookcase', 'dresser', 'sideboard', 'washer', 'dryer', 'mirrorCabinet', 'wallCabinet', 'wallart', 'mirror', 'hooks', 'towelRail', 'flapShoeCabinet', 'slottedSteelShelving']);
const KINDS = JSON.parse(fs.readFileSync(new URL('fn/catalog.json', W), 'utf8')).types;
// what hangs from the ceiling has the floor as its y, and a thing drawn at its own height on the wall (upDrawn) has that height left out
const HANGS = { has: (t) => KINDS[t]?.modeKey === 'roof' && KINDS[t].upDrawn === undefined }, low = (u) => (u.y || 0) + (KINDS[u.type]?.mount === 'wall' ? (KINDS[u.type].upDrawn || 0) / 100 : 0);
const FLAT = new Set(['rug', 'roundRug', 'ribbedDoorMat', 'tiles']), DEEP = 0.7;
const box = (x, z, w, d) => [x - w / 2, z - d / 2, x + w / 2, z + d / 2], hit = (a, b, s = 0.005) => a[0] < b[2] - s && b[0] < a[2] - s && a[1] < b[3] - s && b[1] < a[3] - s;
const area = (u) => box(u.x, u.z, ...(u.aimDir % 180 ? [u.m[1], u.m[0]] : [u.m[0], u.m[1]]).map((n) => n / 100));
/** A corner sofa is an L: 0.95 m deep along its back and 1.1 m wide at the end where one lies. A table may stand in the angle. */
const parts = (u) => {
  const a = area(u), left = u.type === 'cornerSofaLeft'; if (!left && u.type !== 'cornerSofaRight') return [a];
  const r = u.aimDir * Math.PI / 180, f = [Math.round(Math.sin(r)), Math.round(Math.cos(r))], s = left ? [-f[1], f[0]] : [f[1], -f[0]], [b, d] = u.m.map((n) => n / 100);
  const part = (along, out, w, h) => { const c = [0, 1].map((i) => [u.x, u.z][i] + s[i] * along + f[i] * out), side = f[0] ? [h, w] : [w, h]; return box(...c, ...side); };
  return [part(0, 0.475 - d / 2, b, 0.95), part(b / 2 - 0.55, 0, 1.1, d)];
};
const wallBox = (w) => [Math.min(w.a[0], w.b[0]) - (w.a[0] === w.b[0] ? w.t / 2 : 0), Math.min(w.a[1], w.b[1]) - (w.a[1] === w.b[1] ? w.t / 2 : 0), Math.max(w.a[0], w.b[0]) + (w.a[0] === w.b[0] ? w.t / 2 : 0), Math.max(w.a[1], w.b[1]) + (w.a[1] === w.b[1] ? w.t / 2 : 0)];
/** What a person would find wrong with how the home is furnished. */
export function faults(home) {
  const out = [], H = (home.ceilHeight || 2.5) + 0.3, level = (u) => Math.floor(((u.y || 0) + 0.05) / H), beside = (u, v) => low(u) < low(v) + v.m[2] / 100 - 0.005 && low(v) < low(u) + u.m[2] / 100 - 0.005, F = home.furniture.filter((u) => !FLAT.has(u.type) && KINDS[u.type]?.mount !== 'roof'), name = (u) => `${u.name} ${u.x};${u.z}`;
  const walls = home.wallList.map((w) => ({ ...w, box: wallBox(w) })), on = (s) => walls.filter((w) => (w.storey || 0) === s);
  for (const [i, u] of F.entries()) {
    const a = area(u), s = level(u);
    for (const v of F.slice(i + 1)) if (level(v) === s && !HANGS.has(u.type) && !HANGS.has(v.type) && beside(u, v) && parts(u).some((p) => parts(v).some((q) => hit(p, q))) && !(/chair/i.test(u.type + v.type))) out.push(`${name(u)} stands in ${name(v)}`);
    for (const w of on(s)) if (hit(a, w.box)) out.push(`${name(u)} stands in wall ${w.id}`);
    if (BACK.has(u.type)) {   // the back: opposite to where the piece faces
      const r = u.aimDir * Math.PI / 180, n = [-Math.round(Math.sin(r)), -Math.round(Math.cos(r))], p = [u.x + n[0] * (u.m[1] / 200 + 0.05), u.z + n[1] * (u.m[1] / 200 + 0.05)];
      if (!on(s).some((w) => hit(box(...p, 0.02, 0.02), w.box, 0))) out.push(`${name(u)} does not stand with its back against a wall`);
    }
    for (const o of home.openings) if (/door|glazing/i.test(o.type)) {
      const w = walls.find((q) => q.id === o.wall); if ((w.storey || 0) !== s) continue;
      const L = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]), c = [0, 1].map((k) => w.a[k] + (w.b[k] - w.a[k]) * o.pos / L), across = w.a[0] === w.b[0], b = o.width || 0.9, deep = 2 * DEEP + w.t;
      if (o.type !== 'garageDoor' && o.type !== 'glazing' ? hit(a, box(...c, across ? deep : b, across ? b : deep)) : BACK.has(u.type) && hit(a, box(...c, across ? deep : b, across ? b : deep))) out.push(`${name(u)} blocks ${o.id}`);
    }
  }
  for (const o of home.openings) for (const q of home.openings) if (o.id < q.id && o.wall === q.wall && Math.abs(o.pos - q.pos) < ((o.width || 0.9) + (q.width || 0.9)) / 2) out.push(`${o.id} and ${q.id} overlap`);
  return out;
}
for (const id of HOMES) test(`${id} is furnished the way people live: backs against walls, nothing in the way of a door`, () => {
  assert.deepEqual(faults(JSON.parse(fs.readFileSync(new URL(`demo_homes/${id}.json`, W), 'utf8'))), []);
});
test('the check finds a bed with its headboard out in the room and a bench in front of the kitchen', () => {
  const home = { wallList: [{ id: 'n', a: [0, 0], b: [5, 0], t: 0.2 }], openings: [], furniture: [{ type: 'bed', name: 'Bed', x: 3, z: 3, aimDir: 0, m: [90, 200, 90] }, { type: 'kitchenRow', name: 'Kitchen', x: 1.3, z: 0.41, aimDir: 0, m: [240, 60, 90] }, { type: 'tvBench', name: 'Bench', x: 1.5, z: 0.6, aimDir: 0, m: [180, 40, 45] }] };
  assert.equal(faults(home).length, 3);
});
