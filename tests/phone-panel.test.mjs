import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

globalThis.self = globalThis;
const WWW = '../custom_components/windowlit/www/windowlit/';
const { pixelTex, glowTex, fallTex } = await import(WWW + 'overview.js');
const read = (f) => readFileSync(new URL(WWW + f, import.meta.url), 'utf8');

test('light that lies on the ground is finished colours: white stays white however see-through it is', () => {
  for (const t of [glowTex([[0, 'rgba(255,255,255,1)'], [0.4, 'rgba(255,255,255,0.55)'], [1, 'rgba(255,255,255,0)']], 64), fallTex([[0, 'rgba(255,255,255,1)'], [1, 'rgba(255,255,255,0)']], 4, 128)]) {
    const { data, width, height } = t.image; assert.equal(data.length, width * height * 4);
    for (let q = 0; q < data.length; q += 4) assert.deepEqual([data[q], data[q + 1], data[q + 2]], [255, 255, 255]);
  }
  const g = glowTex([[0, 'rgba(255,255,255,1)'], [1, 'rgba(255,255,255,0)']], 64).image.data, at = (i, j) => g[(j * 64 + i) * 4 + 3];
  assert.ok(at(32, 32) > 240); assert.equal(at(0, 0), 0); assert.ok(at(48, 32) > 100 && at(48, 32) < 150);
  assert.ok(pixelTex(new Uint8Array(16), 2, 2).isDataTexture);
});

test('no light patch is drawn on a canvas again', () => {
  for (const f of ['windowlit-card.js', 'overview.js', ...readdirSync(new URL(WWW + 'fn/', import.meta.url)).filter((n) => /^(lamps3d|network-visual|ride-along|wall-glow)\.js$/.test(n)).map((n) => 'fn/' + n)])
    assert.doesNotMatch(read(f), /addColorStop\([^)]*rgba\(255, ?255, ?255, ?0\)/, f);
});

test('on a phone the picture is as high in every tab, and the tab row stays under it', () => {
  const css = read('fn/panel.js');
  assert.match(css, /\[data-ark\]:not\(\.sgrp\)>\.ram,[^{]*\[data-lage=styr\]:not\(\[data-ark\]\)[^{]*>\.ram\{min-height:160px;max-height:50vh!important\}/);
  assert.match(css, />\.sglr\{top:calc\(var\(--sg-topp\) \+ var\(--sg-ramh,0px\)\)\}/);
});

test('the drawing tool begins below the clock of a phone and ends above the line at the bottom', async () => {
  const { readFile } = await import('node:fs/promises'), css = await readFile(new URL('../custom_components/windowlit/www/windowlit/fn/drawer.js', import.meta.url), 'utf8'), rule = css.match(/\.rtdlg\{--rt-t:[^}]*\}/)?.[0] || '';
  for (const side of ['top', 'bottom']) assert.match(rule, new RegExp(`var\\(--safe-area-inset-${side},env\\(safe-area-inset-${side},0px\\)\\)`)); assert.match(rule, /height:calc\(100dvh - var\(--rt-t\) - var\(--rt-b\)\)/); assert.match(rule, /margin:var\(--rt-t\) auto var\(--rt-b\)/);
});
