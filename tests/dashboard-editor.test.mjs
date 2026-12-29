// The settings of the dashboard card: what is written, what is left alone, and that a home without settings and without a picture still says something.
import test from 'node:test';
import assert from 'node:assert/strict';
import { page, home, clean, ticks, kinds } from './dashboard-page.mjs';
const F = '../custom_components/windowlit/www/windowlit/fn/';
const E = await import(F + 'dashboard-editor.js'), { KINDS } = await import(F + 'dashboard-more.js'), { lampsAll, lampWords } = await import(F + 'dashboard-lamps.js'), { player } = await import(F + 'dashboard-state.js');

test('a choice keeps the name and everything else that stands beside an entity', () => {
  const was = [{ entity: 'lock.a', name: 'Gate', icon: 'x' }, 'lock.b']; assert.deepEqual(E.pick(was, ['lock.c', 'lock.a']), ['lock.c', was[0]]); assert.deepEqual(E.pick(undefined, ['lock.a', 'lock.a', '']), ['lock.a']); assert.deepEqual(E.pick('lock.a', ['lock.a', 'lock.b']), ['lock.a', 'lock.b']);
});
test('a name of its own comes and goes without leaving anything behind', () => {
  assert.deepEqual(E.rename(['lock.a', 'lock.b'], 'lock.a', ' Gate '), [{ entity: 'lock.a', name: 'Gate' }, 'lock.b']); assert.deepEqual(E.rename([{ entity: 'lock.a', name: 'Gate' }], 'lock.a', ''), ['lock.a']); assert.deepEqual(E.rename([{ entity: 'lock.a', name: 'Gate', icon: 'x' }], 'lock.a', ' '), [{ entity: 'lock.a', icon: 'x' }]);
});
test('nothing chosen takes the setting away, and the settings it was given are never changed', () => {
  const c = Object.freeze({ type: 'x', bins: 'calendar.b', locks: ['lock.a'] }); assert.deepEqual(E.put(c, 'locks', []), { type: 'x', bins: 'calendar.b' }); assert.deepEqual(E.put(c, 'theme', 'light'), { ...c, theme: 'light' }); assert.ok(!('theme' in E.put({ theme: 'x' }, 'theme', '')));
});
test('the bins and the parcels are chosen in the settings', () => {
  assert.deepEqual(E.LISTS.bins.filter, [{ domain: 'calendar' }]); assert.deepEqual(E.put({}, 'bins', E.pick([], ['calendar.b'])), { bins: ['calendar.b'] });
});
test('every list has a picker and says what empty means', () => {
  for (const [k, L] of Object.entries(E.LISTS)) { assert.ok(L.filter.length && L.filter.every((f) => f.domain), k); assert.match(L.none, /^Empty = /, k); }
});
test('the rows of More become the home\'s own, as they are now', () => {
  const g = E.ownGroups(home(), {}); assert.ok(g.length); for (const x of g) for (const r of x.rows) assert.ok(r.state ? KINDS[r.state] : r.name, JSON.stringify(r)); assert.ok(g.some((x) => x.rows.some((r) => r.state === 'security')));
});
test('the card has an editor of its own and says how large it wants to be', async () => {
  await import(F + 'dashboard-card.js'); const K = kinds['windowlit-dashboard-card']; assert.equal(typeof K.getConfigElement, 'function'); assert.equal((await K.getConfigElement()).tag, 'windowlit-dashboard-editor'); const k = await page(home()); assert.ok(k.getGridOptions().columns); clean();
});
test('beside the settings the tabs change without touching the address, and on the page they follow it again', async () => {
  const k = await page(home()); k.preview = true; const was = location.pathname + location.hash; k.go('more'); await ticks(200); assert.equal(k.tab, 'more'); assert.equal(location.pathname + location.hash, was); k.preview = false; await ticks(50); assert.equal(k.tab, 'home'); clean();
});

const House = kinds['windowlit-quick-card'];
async function bare(h, f, config = {}) { Object.defineProperties(House.prototype, { empty: { configurable: true, get: () => true }, rooms: { configurable: true, get: () => null } }); try { const k = await page(h, config); await k.next({ ...h }); await f(k); } finally { delete House.prototype.empty; Object.defineProperty(House.prototype, 'rooms', { configurable: true, get() { return this._L.room; } }); clean(); } }
test('a home without a picture says so, and leads an administrator to where it is made', async () => {
  await bare({ ...home(), user: { is_admin: true } }, async (k) => { assert.match(k.text('.home .none'), /There is no picture of your home yet/); assert.ok(k.$('.home .house').querySelector('[data-make]')); assert.match(k.text('.home .state'), /Front door/, 'the rest of Home is there'); k.$('[data-make]').click(); assert.equal(location.pathname, '/windowlit'); });
  await bare({ ...home(), user: { is_admin: true } }, async (k) => { k.$('[data-make]').click(); assert.equal(location.pathname, '/my/3d'); }, { view3d: '/my/3d' });
  await bare({ ...home(), user: { is_admin: false } }, async (k) => { assert.match(k.text('.home .none'), /An administrator can make it/); assert.equal(k.$('[data-make]'), null); });
});
test('rooms that are a guess out of the areas say so, and an administrator is led to where the home is drawn', async () => {
  Object.defineProperty(House.prototype, 'guess', { configurable: true, get: () => true });
  try { for (const is_admin of [true, false]) { const h = { ...home(), user: { is_admin } }, k = await page(h); await k.next({ ...h }); assert.match(k.text('.home .hint'), /from your areas, not to scale/); assert.equal(k.$('.home .none'), null); assert.equal(!!k.$('[data-make]'), is_admin); if (is_admin) { k.$('[data-make]').click(); assert.equal(location.pathname, '/windowlit'); } clean(); } } finally { delete House.prototype.guess; }
  const k = await page(home()); assert.equal(k.$('.home .hint'), null); clean();
});
test('Rooms and Lighting say the same at once instead of loading for ever', async () => {
  for (const id of ['rooms', 'lighting']) await bare({ ...home(), user: { is_admin: true } }, async (k) => { k.go(id); await ticks(300); const el = k._views[id].el; await k.next({ ...k._h }); assert.match(el.querySelector('.rooms-l').textContent, /There is no picture of your home yet/, id); assert.doesNotMatch(el.textContent, /Loading/, id); el.querySelector('.rooms-l').querySelector('[data-make]').click(); assert.equal(location.pathname, '/windowlit', id); });
});
test('without rooms every lamp is only a lamp', () => {
  const on = (s) => [s, { friendly_name: 'L' }], h = home({ 'light.x': on('on'), 'light.y': on('off'), 'light.z': on('unavailable') }), s = lampsAll(h); assert.equal(s.on >= 1, true); assert.equal(s.other, 0); assert.equal(s.none, false);
  const none = { ...h, states: Object.fromEntries(Object.entries(h.states).filter(([e]) => !e.startsWith('light.'))) }; assert.equal(lampWords(none, lampsAll(none)), 'No lights');
});
test('without a setting the speaker that plays is shown, never a television and never a quiet one', () => {
  const m = (state, more = {}) => [state, { friendly_name: 'Kitchen', supported_features: 21301, ...more }]; assert.equal(player(home({ 'media_player.k': m('idle') }), {}), null); assert.equal(player(home({ 'media_player.tv': m('playing', { device_class: 'tv' }) }), {}), null); assert.ok(player(home({ 'media_player.k': m('playing', { media_title: 'Song' }) }), {}));
});
