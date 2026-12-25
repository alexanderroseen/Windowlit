import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.self = globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL('http://localhost/'); globalThis.localStorage ??= { getItem: () => null, setItem() {} };
const W = '../custom_components/windowlit/www/windowlit/fn/';
const { IdleCard } = await import(W + 'idle-card.js');

test('while the camera sways other movements go along with its pictures, and ask for their own as soon as it stops', () => {
  const at = (o) => IdleCard.prototype.drawing.call({ idling: true, calm: false, beat: performance.now(), ...o });
  assert.equal(at({}), true);
  assert.equal(at({ calm: true }), false, 'standing still'); assert.equal(at({ idling: false }), false, 'awake');
  assert.equal(at({ beat: performance.now() - 400 }), false, 'a camera picture is shown, or the sway has stopped'); assert.equal(at({ beat: undefined }), false);
});
test('the light strings twinkle again when the camera stops', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { PlantStrings } = await import(W + 'plant-strings.js'); assert.ok(PlantStrings);
  let sway = true, drawn = 0; const k = { _rest: { drawing: () => sway }, _drawNow() { drawn++; }, _withoutMotion: () => false };
  const s = Object.assign(Object.create(PlantStrings.prototype), { k, batch: { uniforms: { snow: {}, seconds: {} }, lights: { visible: true } } });
  s.frame(0); for (let i = 0; i < 10; i++) t.mock.timers.tick(80); assert.equal(drawn, 0, 'the camera draws');
  sway = false; t.mock.timers.tick(80); assert.equal(drawn, 1); s.frame(1); t.mock.timers.tick(80); assert.equal(drawn, 2);
});
