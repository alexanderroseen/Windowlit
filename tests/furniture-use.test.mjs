// Furniture that stands right on the drawing and still cannot be used: a coffee table nobody reaches from the sofa, a basin with no room for a person before it, a bed without a way in.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const W = new URL('../custom_components/windowlit/www/windowlit/', import.meta.url);
const KINDS = JSON.parse(fs.readFileSync(new URL('fn/catalog.json', W), 'utf8')).types;
/** Known, written down and not put right yet: [home, words in the fault, row in the register]. A row that is no longer true fails too, so the list only gets shorter. */
const KNOWN = [
  ['show-home', 'Corner sofa 1.17;5.9', 'VISN-SOFFA'], ['flat-two-levels', 'Sofa 5.6;5.39', 'MOBEL-NARA'], ['villa-1-storey', 'Sofa 2.6;0.62', 'MOBEL-NARA'],
  ['villa-1-storey', 'Fridge freezer 0.49;5.42', 'MOBEL-NARA'], ['villa-1-storey', 'Wardrobe 13.54;1', 'MOBEL-NARA'],
];
// how much floor a person needs before the thing, in metres
const FRONT = { toilet: 0.5, washbasin: 0.6, washer: 0.7, dryer: 0.7, dishwasher: 0.7, kitchenRow: 0.75, wardrobe: 0.6, fridge: 0.7, desk: 0.6, workbench: 0.6, sofa: 0.25, hallBench: 0.5 };
const SEAT = { sofa: 0, cornerSofaLeft: 0.95, cornerSofaRight: 0.95, loungeSofa: 0 }, MOVES = /chair|stool|robotVacuum|rug|mat$/i, NEAR = 0.6;
const dir = (u) => { const r = u.aimDir * Math.PI / 180; return [Math.round(Math.sin(r)), Math.round(Math.cos(r))]; };
const rect = (u) => { const [w, d] = (u.aimDir % 180 ? [u.m[1], u.m[0]] : [u.m[0], u.m[1]]).map((n) => n / 200); return [u.x - w, u.z - d, u.x + w, u.z + d]; };
const over = (a, b) => Math.min(a[2], b[2]) - Math.max(a[0], b[0]) > 0.02 && Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > 0.02;
/** The floor beside a rectangle: the strip that is deep metres wide on the side n points to. */
const strip = (r, n, deep) => n[0] ? (n[0] > 0 ? [r[2], r[1], r[2] + deep, r[3]] : [r[0] - deep, r[1], r[0], r[3]]) : (n[1] > 0 ? [r[0], r[3], r[2], r[3] + deep] : [r[0], r[1] - deep, r[2], r[1]]);
/** Along a bed: a bedside table stands at the head, one gets in further down. */
const foot = (r, n) => n[0] ? (n[0] > 0 ? [r[0] + 0.8, r[1], r[2], r[3]] : [r[0], r[1], r[2] - 0.8, r[3]]) : (n[1] > 0 ? [r[0], r[1] + 0.8, r[2], r[3]] : [r[0], r[1], r[2], r[3] - 0.8]);
export function unusable(home) {
  const out = [], H = (home.ceilHeight || 2.5) + 0.3, level = (u) => Math.floor(((u.y || 0) + 0.5) / H), F = home.furniture || [], name = (u) => `${u.name} ${u.x};${u.z}`;
  const stands = F.filter((u) => KINDS[u.type]?.mount !== 'roof' && KINDS[u.type]?.mount !== 'wall' && KINDS[u.type]?.modeKey !== 'roof' && !/curtain|pendant|ceiling/i.test(u.type + u.name) && !MOVES.test(u.type) && u.m[2] > 3 && (u.y || 0) - level(u) * H < 0.3);
  const walls = (home.wallList || []).map((w) => ({ s: w.storey || 0, r: [Math.min(w.a[0], w.b[0]) - (w.a[0] === w.b[0] ? w.t / 2 : 0), Math.min(w.a[1], w.b[1]) - (w.a[1] === w.b[1] ? w.t / 2 : 0), Math.max(w.a[0], w.b[0]) + (w.a[0] === w.b[0] ? w.t / 2 : 0), Math.max(w.a[1], w.b[1]) + (w.a[1] === w.b[1] ? w.t / 2 : 0)] }));
  const inTheWay = (u, r) => stands.find((v) => v !== u && level(v) === level(u) && over(r, rect(v))) || walls.find((w) => w.s === level(u) && over(r, w.r));
  const say = (v) => v.name ? name(v) : 'a wall';
  for (const u of F) {
    const r = rect(u), n = dir(u), deep = FRONT[u.type];
    if (deep) { const v = inTheWay(u, strip(r, n, deep)); if (v) out.push(`${name(u)}: ${say(v)} is less than ${deep} m in front of it`); }
    if (/bed$/i.test(u.type) && u.type !== 'raisedBed') { const sides = [[n[1], n[0]], [-n[1], -n[0]]].map((s) => inTheWay(u, foot(strip(r, s, 0.5), n))); if (sides.every(Boolean)) out.push(`${name(u)}: no way in from either side`); }
    if (u.type in SEAT) {
      // from the front of the seat to the table: within an arm's length, and room for the knees
      const tables = F.filter((v) => /coffeeTable|loungeTable/i.test(v.type) && level(v) === level(u) && Math.hypot(v.x - u.x, v.z - u.z) < 3.5); if (!tables.length) continue;
      const gap = Math.min(...tables.map((v) => { const t = rect(v), back = n[0] ? (n[0] > 0 ? r[0] : -r[2]) : (n[1] > 0 ? r[1] : -r[3]), near = n[0] ? (n[0] > 0 ? t[0] : -t[2]) : (n[1] > 0 ? t[1] : -t[3]); return near - back - (SEAT[u.type] || u.m[1] / 100); }));
      if (gap > NEAR) out.push(`${name(u)}: ${gap.toFixed(2)} m to the table, nobody reaches it`);
    }
  }
  return out;
}
/** Every example home that is furnished in the drawing. */
const homes = fs.readdirSync(new URL('demo_homes/', W)).filter((f) => f.endsWith('.json')).map((f) => [f.slice(0, -5), JSON.parse(fs.readFileSync(new URL(`demo_homes/${f}`, W), 'utf8'))]).filter(([, h]) => h.furniture);
for (const [id, home] of homes) test(`${id}: what stands there can be used`, () => {
  const found = unusable(home), known = KNOWN.filter((k) => k[0] === id);
  assert.deepEqual(found.filter((f) => !known.some((k) => f.includes(k[1]))), []);
  assert.deepEqual(known.filter((k) => !found.some((f) => f.includes(k[1]))), [], 'put right: take the row out of KNOWN');
});
test('the check finds a table out of reach, a basin behind a bed and a bed between two cupboards', () => {
  const wall = [{ a: [0, 0], b: [6, 0], t: 0.2 }], u = (type, x, z, m, aimDir = 0) => ({ type, name: type, x, z, m, aimDir });
  assert.equal(unusable({ wallList: wall, furniture: [u('sofa', 2, 0.55, [200, 90, 80]), u('coffeeTable', 2, 2.4, [110, 60, 45])] }).length, 1);
  assert.equal(unusable({ wallList: wall, furniture: [u('sofa', 2, 0.55, [200, 90, 80]), u('coffeeTable', 2, 1.7, [110, 60, 45])] }).length, 0);
  assert.equal(unusable({ wallList: wall, furniture: [u('washbasin', 2, 0.35, [60, 45, 85]), u('wardrobe', 2, 1.3, [100, 60, 200])] }).length, 1);
  assert.equal(unusable({ wallList: wall, furniture: [u('bed', 3, 1.2, [160, 210, 100]), u('wardrobe', 1.8, 1.2, [60, 60, 200]), u('wardrobe', 4.2, 1.2, [60, 60, 200])] }).filter((f) => /way in/.test(f)).length, 1);
});
