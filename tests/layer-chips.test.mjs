import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.self ??= globalThis; globalThis.localStorage ??= { getItem: () => null, setItem() {} };
globalThis.document ??= { createElement: () => ({ style: {}, classList: { toggle() {} }, setAttribute() {}, append() {} }), head: { append() {} } };
const { LayerChips } = await import(new URL('../custom_components/windowlit/www/windowlit/fn/mode-sheet.js', import.meta.url));

function chips(names) {
  const cls = new Set(), el = { innerHTML: '', hidden: true, classList: { toggle: (c, on) => (on ? cls.add(c) : cls.delete(c)) } };
  const k = { _hass: { language: 'en' }, _mode: { layer: new Map(names.map((n) => [n, { id: n, nameLabel: n }])) }, shadowRoot: { querySelector: () => null, querySelectorAll: () => [] } };
  const c = new LayerChips(k); c.el = el; c.draw(); return { html: el.innerHTML, hidden: el.hidden, many: cls.has('many') };
}

test('one layer has its own chip, and two or more also have one that says how many', () => {
  assert.equal(chips([]).hidden, true);
  const one = chips(['Weather']); assert.match(one.html, /data-lager="Weather"/); assert.ok(!one.many && !/class="chip sum"/.test(one.html));
  const two = chips(['Weather', 'Plants']); assert.ok(two.many); assert.match(two.html, /class="chip sum" aria-haspopup="dialog">Layers · 2</); assert.equal(two.html.match(/data-lager=/g).length, 2);
});
