import test from 'node:test';
import assert from 'node:assert/strict';

// The owner, 12-25: choosing Humidity in the sheet of a room threw the list back to its top while the curve was being fetched.
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} }; globalThis.localStorage ??= { getItem: () => null, setItem() {} };
const { rewrite } = await import('../custom_components/windowlit/www/windowlit/fn/mode-bar.js');

const figure = (o) => { const a = o.busy ? { 'aria-busy': 'true' } : {}, table = o.busy ? null : { a: o.open ? { open: '' } : {}, setAttribute(k, v) { this.a[k] = v; } }; return { style: {}, tall: o.tall, get offsetHeight() { return Math.max(this.tall, parseFloat(this.style.minHeight) || 0); }, getAttribute: (k) => a[k] ?? null, querySelector: (s) => (s === 'details' ? table : s === 'details[open]' && table && 'open' in table.a ? table : null), table }; };
/** A sheet that is 300 high, with 500 of rows over the curve. A browser that is asked where it is scrolled first moves up when there is not enough under it. */
const sheet = (now, next) => ({ now, top: 0, get most() { return Math.max(0, 500 + this.now.offsetHeight - 300); }, get scrollTop() { this.top = Math.min(this.top, this.most); return this.top; }, set scrollTop(v) { this.top = Math.min(v, this.most); }, querySelector() { return this.now; }, set innerHTML(v) { this.now = next; } });

test('the list stays where it is while another curve is fetched, and when it has come', () => {
  const wait = figure({ busy: true, tall: 84 }), a = sheet(figure({ tall: 230 }), wait); a.scrollTop = 1e4; const at = a.top; assert.equal(at, 430);
  rewrite(a, 'x'); assert.equal(a.scrollTop, at); assert.equal(wait.style.minHeight, '230px', 'the wait takes the place of the curve before it');
  const come = sheet(wait, figure({ tall: 230 })); come.scrollTop = at; rewrite(come, 'y'); assert.equal(come.scrollTop, at); assert.equal(come.now.style.minHeight, undefined, 'the curve itself has its own height');
});
test('an open table stays open when the values are new, and a closed one closed', () => {
  for (const open of [true, false]) { const n = figure({ tall: 230 }), s = sheet(figure({ tall: 230, open }), n); rewrite(s, 'x'); assert.equal('open' in n.table.a, open); }
});
test('a sheet without a curve is written as before', () => { const s = { scrollTop: 0, querySelector: () => null, innerHTML: '' }; rewrite(s, 'z'); assert.equal(s.innerHTML, 'z'); });
