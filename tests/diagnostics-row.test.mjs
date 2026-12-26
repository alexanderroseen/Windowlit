import test from 'node:test';
import assert from 'node:assert/strict';

// The row about what could not be loaded says where the diagnostics file is, to an administrator and only where the integration is there to give it.
const elements = {}, store = {};
globalThis.self ??= globalThis;
globalThis.window ??= globalThis;
globalThis.location ??= new URL('http://localhost/');
globalThis.HTMLElement ??= class {};
globalThis.customElements ??= { get: (n) => elements[n], define: (n, t) => { elements[n] = t; } };
globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
globalThis.screen ??= { width: 1280, height: 800 };
globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {} });
await import('../custom_components/windowlit/www/windowlit/windowlit-card.js');
const Card = elements['windowlit-card'].prototype;

function card({ admin = true, components = ['windowlit'] } = {}) {
  const parts = {}, row = { classList: { add() {} }, firstChild: null, addEventListener() {}, set innerHTML(v) { this.html = v; this.firstChild = {}; },
    querySelector: (s) => (parts[s] ||= { innerHTML: '', textContent: '', hidden: true }) };
  const k = Object.create(Card);
  let rows = 0;
  Object.assign(k, { _hass: { user: { is_admin: admin }, config: { components } }, shadowRoot: { querySelector: () => ({}) }, _ovRow: () => { rows++; return row; } });
  k._error('the furniture', new Error('gone'));
  return { row, where: parts['[data-diagnostics]'], rows: () => rows };
}

test('an administrator is told where the diagnostics file is', (t) => {
  t.mock.method(console, 'warn', () => {});
  const { row, where } = card();
  assert.match(row.html, /data-diagnostics/);
  assert.equal(where.hidden, false);
  assert.match(where.textContent, /Settings → Devices & services → Windowlit → Download diagnostics/);
});

test('without the integration there is no file, so nothing is said about one', (t) => {
  t.mock.method(console, 'warn', () => {});
  const { where } = card({ components: ['mqtt'] });
  assert.equal(where.hidden, true);
  assert.equal(where.textContent, '');
});

test('nobody else sees the row', (t) => {
  t.mock.method(console, 'warn', () => {});
  assert.equal(card({ admin: false }).rows(), 0);
});
