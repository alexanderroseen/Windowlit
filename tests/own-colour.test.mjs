import test from 'node:test';
import assert from 'node:assert/strict';
import { ownColour } from '../custom_components/windowlit/www/windowlit/fn/own-colour.js';
import { THEMES } from '../custom_components/windowlit/www/windowlit/fn/themes.js';

const linear = v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
const rgb = hex => hex.slice(1).match(/../g).map(s => linear(parseInt(s, 16) / 255));
function lum(hex) {
  const [r, g, b] = rgb(hex);
  return .2126*r + .7152*g + .0722*b;
}
function lab(hex) {
  const v = rgb(hex);
  const dot = row => row.reduce((sum, n, i) => sum + n*v[i], 0);
  const [l, m, s] = [[.41222147,.53633254,.05144599],[.21190350,.68069955,.10739696],
    [.08830246,.28171884,.62997870]].map(row => Math.cbrt(dot(row)));
  return [.21045426*l+.79361779*m-.00407205*s, 1.9779985*l-2.4285922*m+.45059371*s,
    .02590404*l+.78277177*m-.80867577*s];
}
function distance(a, b) {
  const other = lab(b);
  return Math.hypot(...lab(a).map((x, i) => x - other[i]));
}

test('Both rows meet the theme contract for 1,000 sRGB colours and the six signals', () => {
  const inputs = new Set();
  for (const r of '02468acdef') {
    for (const g of '02468acdef') for (const b of '02468acdef') inputs.add('#'+r+r+g+g+b+b);
  }
  for (const row of [THEMES.graphite.dark, THEMES.graphite.light]) {
    for (const key of ['lit', 'alert', 'ok']) inputs.add(row[key]);
  }
  assert.equal(inputs.size, 1006);
  for (const input of inputs) {
    const result = ownColour(input);
    for (const mode of ['dark', 'light']) {
      const row = result[mode], label = input + ' ' + mode;
      assert.deepEqual(Object.keys(row), Object.keys(THEMES.graphite.dark));
      for (const hex of Object.values(row)) assert.match(hex, /^#[0-9a-f]{6}$/);
      function need(f, b, min) {
        const a = lum(row[f]) + .05, c = lum(row[b]) + .05;
        assert.ok(Math.max(a/c, c/a) >= min, label + ' ' + f + ' on ' + b);
      }
      for (const b of ['card', 'inset', 'bg']) {
        for (const f of ['text', 'dim', 'lit', 'alert', 'ok']) need(f, b, 4.5);
        need('main', b, 3);
        need('edge', b, 3);
      }
      need('main-text', 'main', 4.5);
      need('text', 'chosen', 4.5);
      assert.equal(lum(row.bg) < lum(row.text), mode === 'dark');
      assert.equal(new Set([row.lit, row.alert, row.ok, row.text, row.dim, row.main]).size, 6);
      for (const key of ['lit', 'alert', 'ok']) {
        assert.equal(row[key], THEMES.graphite[mode][key]);
        assert.ok(distance(row.main, row[key]) >= .079999, label + ' too close to ' + key);
      }
      assert.ok(Math.abs(distance(row.main, input) - result.distance[mode]) < .000001);
    }
  }
});

test('Readable choices stay exact and only chromatic choices tint the surfaces', () => {
  for (const [mode, input] of [['light', '#000000'], ['dark', '#ffffff'], ['light', '#0000FF'], ['dark', '#00ffff']]) {
    const theme = ownColour(input);
    assert.equal(theme.distance[mode], 0);
    assert.equal(theme[mode].main, input.toLowerCase());
  }
  for (const key of ['bg', 'card', 'line']) {
    assert.equal(new Set(rgb(ownColour('#888888').dark[key])).size, 1);
    assert.notEqual(ownColour('#ff0000').dark[key], ownColour('#0000ff').dark[key]);
  }
  for (const value of ['#fff', null, '123456', '#abcdeg']) assert.throws(() => ownColour(value), TypeError);
});
