import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
globalThis.self ??= globalThis;
const { groundSnow } = await import('../custom_components/windowlit/www/windowlit/fn/quick-render.js');
const read = (f) => fs.readFileSync(new URL('../custom_components/windowlit/www/windowlit/' + f, import.meta.url), 'utf8');
// Drawing a picture needs a browser. What must not come back is read out of the code: the snow and the car of today in a picture that is kept all year.
test('a saved picture has the snow of its own kind, not of today, and the card gets its own snow back', () => {
  const r = read('fn/quick-render.js'), c = read('windowlit-card.js');
  const set = r.indexOf('k._pictureSnow = groundSnow('), drawn = r.indexOf('k._timeRedraw();', set); assert.ok(set > 0 && drawn > set, 'chosen before the house is drawn again');
  assert.ok(r.indexOf('k._pictureSnow = null', r.indexOf('} finally {', set)) > 0); assert.match(c, /_snow_on = this\._pictureSnow != null \? this\._pictureSnow :/);
});
test('the day is green whatever lies outside now, the snow picture is white, and the dark ones are pale only where it snows', () => {
  const north = { lat: 65 }, south = { lat: 20 };
  assert.deepEqual([groundSnow(undefined, true, north), groundSnow({ snow: 1 }, false, north), groundSnow(undefined, false, north), groundSnow(undefined, false, south), groundSnow({}, false, null)], [false, true, true, false, false]);
});
test('the car is not part of a saved picture, only of the one that is its own', () => {
  const r = read('fn/quick-render.js'); assert.ok(r.indexOf('for (const c of [k._carU, k._carG]) if (c) c.visible = c === car') < r.indexOf('const cv = capture(k, R)')); assert.match(r, /modeKey = async \(turnedOn, t, text, car = null\)/); assert.match(r, /modeKey\(\[\], TIME\[set\], "day picture"\)/); assert.match(r, /modeKey\(\[\], TIME\.evening, "evening picture without lights"\)/);
});
