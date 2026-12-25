import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

// 5.4 kW in English, 5,4 kW in Swedish: the separator follows the language, wherever a number is written.
const FN = new URL('../custom_components/windowlit/www/windowlit/fn/', import.meta.url);
globalThis.self = globalThis;
const { number } = await import(new URL('ui/kurva.js', FN)), { powerText } = await import(new URL('system/units.js', FN));

test('numbers have the decimal separator of the language', () => {
  const before = globalThis.sgD;
  try { globalThis.sgD = '.'; assert.equal(powerText(5400), '5.4 kW'); assert.equal(number(-0.5), '−0.5'); globalThis.sgD = ','; assert.equal(powerText(5400), '5,4 kW'); } finally { globalThis.sgD = before; }
});

test('no file writes a comma of its own', () => {
  const files = ['', 'ui/', 'system/'].flatMap((d) => readdirSync(new URL(d || '.', FN)).filter((f) => f.endsWith('.js')).map((f) => d + f));
  const wrong = files.filter((f) => /\.replace\((?:"\."|'\.'), ?(?:","|',')\)/.test(readFileSync(new URL(f, FN), 'utf8')));
  assert.deepEqual(wrong, []);
});
