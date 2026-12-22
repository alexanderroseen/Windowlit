import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = name => readFileSync(new URL('../custom_components/windowlit/www/windowlit/fn/' + name + '.js', import.meta.url), 'utf8');
const contracts = {
  "ride-floor": [
    "mapData",
    "count",
    "strength"
  ],
  "ride-replay": [
    "mapData",
    "now",
    "sharp",
    "strength"
  ],
  "photo": [
    "tDepth",
    "uFocus"
  ],
  "see-through-walls": [
    "uSgTone"
  ],
  "lamp-mark": [
    "surface",
    "width",
    "colour"
  ],
  "realism": [
    "uSgScale",
    "tDepth",
    "uKernel",
    "uStrength",
    "uOn"
  ],
  "ultra-light": [
    "uColor",
    "uStrength"
  ],
  "idle-board": [
    "sgViewH"
  ]
};

for (const [file, names] of Object.entries(contracts)) {
  test(file + ' supplies each shader uniform under its declared name', () => {
    const shader = source(file);
    const bindings = shader + (file === 'ride-replay' ? source('ride-floor') : '');
    const declarations = [...shader.matchAll(/uniform\s+\w+\s+([^;]+);/g)].flatMap(match =>
      match[1].split(',').map(part => part.trim().split('[')[0]));
    for (const name of names) {
      assert.ok(declarations.includes(name), 'missing GLSL uniform ' + name);
      assert.match(bindings, new RegExp('\\b' + name + '\\s*:\\s*\\{\\s*value\\s*:'));
    }
  });
}
