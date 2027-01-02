/* The sun on the drawing: where it stands right now, so that a wrong north is seen (SEN-SOLKOLL). */
import test from 'node:test';
import assert from 'node:assert/strict';
const W = '../custom_components/windowlit/www/windowlit/fn/', { compass, pageStep, sunOnPlan, sunWords } = await import(W + 'sun-on-plan.js');
const H = { config: { latitude: 59.33, longitude: 18.07 } }, NOON = new Date('2026-06-21T10:50:00Z'), NIGHT = new Date('2026-12-21T23:00:00Z');

test('at noon the sun is in the south, and where that is on the drawing follows north', () => {
  const s = sunOnPlan(null, H, 0, NOON); assert.ok(Math.abs(s.az - 180) < 4 && s.elev > 50); assert.match(sunWords(s), /in the south, at the bottom of the drawing/);
  assert.match(sunWords(sunOnPlan(null, H, 90, NOON)), /south, on the left of/, 'north to the right: south is on the left'); assert.match(sunWords(sunOnPlan(null, H, 180, NOON)), /at the top of/); assert.match(sunWords(sunOnPlan(null, H, 45, NOON)), /at the bottom left of/);
});
test('a home in the south has the sun in the north at noon', () => assert.match(sunWords(sunOnPlan(null, { config: { latitude: -34, longitude: 151 } }, 0, new Date('2026-06-21T02:00:00Z'))), /in the north, at the top of/));
test('at night it says what will be seen, and without a place nothing at all', () => {
  assert.match(sunWords(sunOnPlan(null, H, 0, NIGHT)), /^When the sun is up/); assert.equal(sunOnPlan(null, {}, 0, NOON), null); assert.equal(sunWords(null), '');
});
test('the letter N stands at the point of the arrow, whichever way north is', () => {
  for (const north of [0, 45, 90, 200, 270]) {
    const suns = [], said = []; let dots = 0; const x = new Proxy({}, { get: (o, k) => (k in o ? o[k] : (...a) => { if (k === 'arc') { dots++; suns.push(a); } }), set: (o, k, v) => { o[k] = v; return true; } });
    compass(x, [100, 50], north, { elev: 20, page: north + 180 }, (t, a, b) => said.push([t, a - 100, b - 50])); const [[t, a, b]] = said, [u, v] = pageStep(north);
    assert.equal(t, 'N'); assert.ok(a * u + b * v > 25, `${north}`); assert.equal(dots, 2); assert.ok((suns[1][0] - 100) * u + (suns[1][1] - 50) * v < -20, 'the sun in the south, on the other side');
  }
});
