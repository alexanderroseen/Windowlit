import test from 'node:test';
import assert from 'node:assert/strict';
// A quick card whose settings have the names of before: it waits for fn/field-names.js and is then the same as one with the names of now.
const { El, home, kinds, body, clean, ticks } = await import('./dashboard-page.mjs'); const F = '../custom_components/windowlit/www/windowlit/fn/';
delete kinds['windowlit-quick-card']; await import(F + 'quick-card.js'); await import(F + 'adjust-card.js');
Object.defineProperty(Object.prototype, 'getPropertyValue', { value(k) { return (this.v || {})[k] || ''; }, configurable: true }); Object.defineProperty(El.prototype, 'firstElementChild', { configurable: true, get() { return this.childNodes.find((c) => c.nodeType === 1) || null; } });
El.prototype.insertAdjacentHTML ??= function (w, html) { const e = document.createElement('div'); e.innerHTML = html; for (const c of [...e.childNodes]) this.appendChild(c); }; globalThis.getComputedStyle ??= () => ({ fontSize: '16px' }); window.CSS ??= { escape: (s) => s }; globalThis.fetch = async () => ({ ok: false, json: async () => null });
const { OLD } = await import(F + 'field-names.js'), oldName = (now) => [...OLD].find(([, n]) => n === now)[0], make = (tag) => Object.assign(new kinds[tag](), { tag: 'x' }), until = async (f) => { for (let i = 0; i < 200 && !f(); i++) await new Promise((r) => setTimeout(r, 5)); };
test.after(() => { clean(); body.replaceChildren(); });
const NOW = { type: 'x', image: false, title: 'Hemma', actions: [{ entity: 'light.a' }] };

test('the quick card waits, keeps the home it is given, and shows the same as with the names of now', async () => {
  const was = { ...NOW, [oldName('actions')]: NOW.actions }; delete was.actions; const h = home({ 'light.a': ['on'] });
  const k = make('windowlit-quick-card'), wrong = make('windowlit-quick-card'), swapped = make('windowlit-quick-card'), told = [];
  wrong.dispatchEvent = (e) => { told.push(e.type); }; const many = { ...was, [oldName('actions')]: Array.from({ length: 40 }, (_, i) => ({ entity: 'light.a' + i })) };
  k.setConfig(was); wrong.setConfig(many); swapped.setConfig(was); swapped.setConfig(NOW); assert.equal(k._c, undefined, 'the old names are not here yet'); assert.ok(swapped._c, 'the names of now do not wait');
  body.append(k); k.hass = h; swapped.hass = h; assert.equal(k._h, undefined); const first = swapped._c; k.getCardSize(); k.getGridOptions();
  await until(() => k._c && told.length); await ticks(); assert.equal(k._h, h); assert.deepEqual(k._c.actions, swapped._c.actions); assert.equal(k.shadowRoot.querySelector('.ac .h')?.getAttribute('aria-pressed'), 'true'); assert.equal(swapped._c, first, 'settings that somebody has left do not come back');
  assert.deepEqual(told, ['ll-rebuild'], 'Home Assistant shows what is wrong'); assert.throws(() => make('windowlit-quick-card').setConfig(many)); assert.throws(() => make('windowlit-quick-card').setConfig(null)); k.remove();
});
test('the card for the light level: without settings, and with a room', () => { for (const [c, want] of [[undefined, true], [{}, true], [{ room: 'light.a' }, undefined]]) { const k = make('windowlit-adjust-card'); k.setConfig(c); assert.equal(k._c.whole_theHouse, want); } });
