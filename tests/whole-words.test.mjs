/* The large text that is read from across the room is made smaller until its longest word has room on a line, instead of breaking the word. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import './dashboard-page.mjs';
const { wholeWords } = await import('../custom_components/windowlit/www/windowlit/fn/dashboard-card.js');

const headline = (text, wide, high) => { const e = { n: 160, style: {}, clientWidth: wide, clientHeight: high,
  get scrollWidth() { return this.style.overflowWrap === 'normal' ? Math.max(wide, ...text.split(' ').map((w) => w.length * this.n * 0.58)) : wide; },   // a word that may be broken is never too wide
  get scrollHeight() { return high; } }; return e; };
test('a long word gets smaller letters and is not broken, a short one keeps its size', () => {
  const long = headline('Brandvarnare garaget svarar inte', 920, 600); wholeWords(long, () => long.n > 44 && ((long.n -= 4), true));
  assert.ok(12 * long.n * 0.58 <= 921, `${long.n}`); assert.ok(long.n > 100); assert.equal(long.style.overflowWrap, '', 'the style sheet decides again');
  const short = headline('All is well', 920, 600); wholeWords(short, () => short.n > 44 && ((short.n -= 4), true)); assert.equal(short.n, 160);
  const endless = headline('x'.repeat(80), 920, 600); wholeWords(endless, () => endless.n > 44 && ((endless.n -= 4), true)); assert.equal(endless.n, 44);
});

test('light that is added to a surface is marked for the drawing, where it would be a white patch', () => {
  const W = new URL('../custom_components/windowlit/www/windowlit/fn/', import.meta.url), text = (f) => readFileSync(new URL(f, W), 'utf8');
  for (const f of ['plant-strings.js', 'surroundings.js', 'light-map.js', 'wall-glow.js']) assert.match(text(f), /LIGHT_LAYER: 1/, f);
  assert.match(text('tree-light.js'), /shows\.value = k\._lookIs\?\.paper \? 0 : 1/);
});
