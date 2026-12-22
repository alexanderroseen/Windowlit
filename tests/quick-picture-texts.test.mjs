import test from 'node:test';
import assert from 'node:assert/strict';
import { normalize, toYaml, onlyHouse, ON_PICTURE } from '../custom_components/windowlit/www/windowlit/fn/quick-model.js';

const im = (image) => normalize({ type: 'custom:windowlit-quick-card', image }).image;
test('everything on the picture shows until it is hidden', () => {
  assert.deepEqual(im({}).hide, []);
  assert.deepEqual(im({ hide: ['climate', 'people', 'nothing-like-this'] }).hide, ['people', 'climate']);
  assert.deepEqual(im({ hide: 'all' }).hide, ON_PICTURE);
});
test('only the house: nothing is left on the picture, and the choice is written', () => {
  const m = normalize({ type: 'custom:windowlit-quick-card' }); onlyHouse(m.image);
  assert.deepEqual([m.image.hide.length, m.image.names, m.image.chip, m.image.weather], [ON_PICTURE.length, false, false, false]);
  const text = JSON.stringify(toYaml(m)); for (const k of [...ON_PICTURE, 'names', 'weather_chip']) assert.ok(text.includes(k), k);
});
