import test from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';

const fn = new URL('../custom_components/windowlit/www/windowlit/fn/', import.meta.url);
/* What stands on a sign in the picture is drawn, so nothing translates it afterwards. English words in the call itself must go through say. */
test('no sign in the picture is given English words that are not translated', async () => {
  const found = [];
  for (const name of (await readdir(fn)).filter((f) => f.endsWith('.js'))) for (const line of (await readFile(new URL(name, fn), 'utf8')).split('\n')) {
    const at = line.search(/textSign\((?:\(\) => )?\[/); if (at < 0) continue;
    const rest = line.slice(line.indexOf('[', at) + 1), end = rest.search(/\],\s*\{/), rows = rest.slice(0, end < 0 ? undefined : end).replace(/\b(?:this\.)?(?:say|tr)\([^)]*\)/g, '');
    if ((rows.match(/"[^"]*"/g) || []).some((x) => /[A-Za-z]{3,}/.test(x)) || /\$\{\w+\.word\}/.test(rows) || /\}[^$`{}]*[A-Za-z]{3,}[^$`{}]*(?:`|\$\{)/.test(rows)) found.push(`${name}: ${rows}`);
  }
  assert.deepEqual(found, []);
});
/* The language comes after the first picture. A sign that says a translated word, or a number with a decimal mark, and is not drawn again by itself gives its rows as a function. */
test('the signs that stand still are drawn again when the language has come', async () => {
  for (const [f, what] of [['open-surface.js', /textSign\(\(\) => \[openWord\(/], ['weather.js', /userData\.draw\(\(\) => \[`\$\{number\(t\)\}°`\]\)/], ['watering.js', /textSign\(\(\) => \[z\.name/], ['plot-boundary.js', /textSign\(\(\) => \[f\.nameLabel/]])
    assert.match(await readFile(new URL(f, fn), 'utf8'), what, f);
  assert.match(await readFile(new URL('../windowlit-card.js', fn), 'utf8'), /followLanguage\(h, this\.shadowRoot\)\.then\(\(ok\) => \{[^}]*signsAgain\(\)/);
});
test('the box of Light level is one row in a small picture', async () => {
  const text = await readFile(new URL('light-level.js', fn), 'utf8');
  assert.match(text, /_fold\(k\._frame_el\.clientWidth < 700\)/); assert.match(text, /aria-expanded="true" aria-controls="sgln-in"/);
});
