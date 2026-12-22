import { morph } from '../custom_components/windowlit/www/windowlit/fn/quick-morph.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { imageSources } from '../custom_components/windowlit/www/windowlit/fn/quick-files.js';

test('offer only rendered widths for both orientations', () => {
  for (const [stem, width] of [['house-day',1920], ['house-portrait-day',1280], ['plot-night',1920]]) {
    assert.equal(imageSources(file => '/' + file, stem),
      '/' + stem + '-960.webp 960w, /' + stem + '-' + width + '.webp ' + width + 'w');
  }
});

test('an absent image layer needs no DOM', () => morph(null, ''));
