/* A main button in a sheet is one of the shared ones. The sheets give every other button their own background, and a colour of its own on top of that was almost black on black (Save placement). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const at = (f) => readFileSync(new URL('../custom_components/windowlit/www/windowlit/' + f, import.meta.url), 'utf8');
test('Save placement under Plant string lights is a shared main button, which the sheets leave alone', () => {
  const src = at('fn/plant-strings.js'), css = src.slice(src.indexOf('const css = `'), src.indexOf('`;', src.indexOf('const css = `')));
  const cls = /this\.save\.className = "([^"]+)"/.exec(src)[1]; assert.equal(cls, 'sg-knapp primar'); assert.doesNotMatch(css, /sg-aktiv-text/, 'no colour of its own');
  assert.match(at('fn/ui/ui.js'), /\.sg-knapp\.primar\{background:var\(--sg-knapp-primar-bg\);color:var\(--sg-knapp-primar-text\)\}/);
});
test('a device that is on in the list has the background its dark text is meant for, also where the design gives the rows one of their own', () => {
  const ui = at('fn/ui/ui.js'), rows = ui.indexOf('.entlista li button){border:1px solid'), on = ui.indexOf('${X} .entlista li button.aktiv{background:var(--sg-aktiv)');
  assert.ok(rows > 0 && on > rows); assert.match(ui, /:is\(\.sgark,\.sgber,\.rtdlg,\.panel\) button:not\([^{]*\.entlista \.aktiv[^{]*\)\{background/, 'nor the rule for every button in a sheet'); assert.match(at('fn/style.js'), /\.entlista li button\.aktiv\{background:var\(--sg-aktiv\);color:var\(--sg-aktiv-text\)/);
});
