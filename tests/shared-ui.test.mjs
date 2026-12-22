import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.self = globalThis;
const {UI_CSS} = await import('../custom_components/windowlit/www/windowlit/fn/ui/ui.js');

function luminance(rgb) {
  return rgb.reduce((sum, channel, index) => {
    const s = channel / 255;
    return sum + [0.2126,0.7152,0.0722][index] * (s < 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4);
  }, 0);
}

// The text sits on a soft shading instead of a box: every stop that carries text must be dark enough on its own over pure white.
// That the text stays inside those stops is measured in the browser (luft-dag, luft-ljus: 4.5:1 or better over sunlit snow).
test('dim idle text keeps AA contrast even over a white scene', async () => {
  const {readFile} = await import('node:fs/promises');
  const source = name => readFile(new URL(`../custom_components/windowlit/www/windowlit/fn/${name}`, import.meta.url),'utf8');
  const dim = UI_CSS.match(/--sg-vila-dampad:#([a-f0-9]{6})/);
  assert.ok(dim);
  const text = dim[1].match(/../g).map(pair => parseInt(pair,16));
  const css = await source('idle-info.js') + await source('idle-row.js');
  const stops = [...css.matchAll(/--sg-vila-(toning|toning-mitt|bas1|bas2),rgba\(([^)]+)\)/g)];
  assert.deepEqual([...new Set(stops.map(stop => stop[1]))].sort(),['bas1','bas2','toning','toning-mitt']);
  for (const [, name, value] of stops) {
    const color = value.split(',').map(Number), alpha = color.pop();
    const background = color.map(channel => channel * alpha + 255 * (1 - alpha));
    assert.ok((luminance(text) + 0.05) / (luminance(background) + 0.05) >= 4.5,name);
  }
});
