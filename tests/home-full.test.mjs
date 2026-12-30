/* Home as a full picture: the house over the whole page, one menu, and cards that can be put away. */
import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { page, home, later, ticks, clean } from './dashboard-page.mjs';
const store = {}; globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
const F = '../custom_components/windowlit/www/windowlit/fn/', L = await import(F + 'home-layout.js');
afterEach(() => { clean(); for (const k of Object.keys(store)) delete store[k]; location.hash = ''; });
const PICTURE = { home_layout: 'picture' }, names = (k) => [...k.shadowRoot.querySelectorAll('.modes button')].map((b) => b.textContent), dash = (k) => k.$('.dash').classList, at = (k) => k.$('.home').classList;
const open = async (h = home(), c = PICTURE) => { const k = await page(h, c); for (let i = 0; i < 40 && !(k._views.home.full || !c.home_layout); i++) await ticks(2); await ticks(); return k; };
const press = async (k, s) => { k.$(s).click(); await ticks(); };

test('without the choice Home is the overview, and nothing of the full picture is fetched', async () => {
  const k = await open(home(), {}); assert.equal(k._views.home.full, undefined); assert.ok(!at(k).contains('full') && !dash(k).contains('one-menu')); assert.ok(!names(k).includes('More'));
});
test('the choice of the home is for every screen, and a screen goes before it', async () => {
  assert.equal(L.layoutOf({}), 'overview'); assert.equal(L.layoutOf(PICTURE), 'picture'); assert.equal(L.layoutOf({ home_layout: 'nonsense' }), 'overview');
  L.setLayout('overview'); assert.equal(L.layoutOf(PICTURE), 'overview'); const k = await open(home(), { ...PICTURE }); assert.ok(!at(k).contains('full')); L.setLayout(''); k.redraw(); for (let i = 0; i < 40 && !k._views.home.full; i++) await ticks(2); await ticks(); assert.ok(at(k).contains('wide'));
});
test('one menu, which ends with the cards and More', async () => {
  const k = await open(); assert.ok(at(k).contains('wide') && dash(k).contains('one-menu')); assert.deepEqual(names(k).slice(-2), ['Hide cards', 'More']); assert.ok(k.$('.right .agenda') && k.$('.right .tiles'));
  await press(k, '.modes [data-go=more]'); assert.equal(k.tab, 'more'); assert.ok(!dash(k).contains('one-menu'), 'the other pages have the menu');
});
test('the cards are put away and one line says how the home is; this screen remembers it', async () => {
  const k = await open(); await press(k, '.modes [data-cards]'); assert.ok(k.$('.right').hidden); assert.equal(store['windowlit-cards'], 'no'); assert.match(k.text('.chip'), new RegExp(k._now.title)); assert.equal(k.$('.modes [data-cards]').getAttribute('aria-expanded'), 'false');
  await press(k, '.chip'); assert.ok(!k.$('.right').hidden && !k.$('.chip')); assert.equal(k.shadowRoot.activeElement, k.$('.modes [data-cards]')); assert.equal(store['windowlit-cards'], undefined);
});
test('an alarm and a lost connection bring the cards back, and they cannot be put away then', async () => {
  const h = home(), k = await open(h); await press(k, '.modes [data-cards]'); await k.next(later(h, { 'binary_sensor.smoke': ['on', { device_class: 'smoke', friendly_name: 'Smoke alarm' }] }));
  assert.ok(!k.$('.right').hidden && !k.$('.chip') && !k.$('.modes [data-cards]')); await k.next(later(h, {})); assert.ok(k.$('.right').hidden);
  k.hass = { ...h, connected: false }; await ticks(); assert.ok(!k.$('.right').hidden && !k.$('.modes [data-cards]'));
});
test('a phone keeps the menu and gets the cards below the house; lying down it keeps the overview', async () => {
  const k = await open(), d = k.$('.dash'); d.classList.add('narrow'); k.redraw(); assert.ok(at(k).contains('full') && !at(k).contains('wide') && !dash(k).contains('one-menu')); assert.ok(k.$('.left .agenda') && k.$('.left .tiles')); assert.ok(!names(k).includes('Hide cards'));
  d.classList.remove('narrow'); d.classList.add('low'); k.redraw(); assert.ok(!at(k).contains('full')); d.classList.remove('low'); k.redraw(); assert.ok(at(k).contains('wide') && k.$('.right .agenda'));
});
test('a home without a picture keeps the overview and its menu', async () => {
  const k = await open(); k._views.home.house.empty = true; k.redraw(); assert.ok(k._views.home.bare); assert.ok(!at(k).contains('full') && !dash(k).contains('one-menu'));
});
test('the signs rest while nobody is there, only in the full picture, and a touch brings them back', async (t) => {
  const k = await open(), v = k._views.home, calm = () => v.house.hasAttribute('calm'); assert.ok(!calm(), 'they are there to begin with');
  t.mock.timers.enable({ apis: ['setTimeout'] }); const touch = () => v.el.dispatchEvent({ type: 'pointerdown', target: v.el });
  touch(); t.mock.timers.tick(7900); assert.ok(!calm()); touch(); t.mock.timers.tick(7900); assert.ok(!calm(), 'counted from the last touch'); t.mock.timers.tick(200); assert.ok(calm());
  touch(); assert.ok(!calm()); t.mock.timers.tick(8100); assert.ok(calm()); v.full.leave(v); assert.ok(!calm()); touch(); t.mock.timers.tick(9000); assert.ok(!calm(), 'the overview keeps its signs'); t.mock.timers.reset();
});
test('from the row to the room and back, and by itself after two minutes', async (t) => {
  const h = home(), k = await open(h), v = k._views.home, house = v.house, went = []; let at = '';
  Object.defineProperty(house, 'rooms', { configurable: true, value: [{ id: 'g', nameLabel: 'Garage', area_id: 'garage', lights: [], box: [0, 0, 0.5, 0.5] }] });
  Object.defineProperty(house, 'lookingAt', { configurable: true, get: () => at }); house.lookAt = (id) => { at = id; went.push(id); return true; };
  await k.next({ ...later(h, { 'binary_sensor.smoke': ['on', { device_class: 'smoke', friendly_name: 'Smoke alarm' }] }), areas: { ...h.areas, garage: { area_id: 'garage', name: 'Garage' } }, entities: { ...h.entities, 'binary_sensor.smoke': { entity_id: 'binary_sensor.smoke', area_id: 'garage' } } });
  const b = () => k.$('.state [data-look]'); assert.ok(b()); assert.match(b().getAttribute('aria-label'), /^Show in the house: .*Smoke alarm/); assert.equal(b().getAttribute('aria-pressed'), 'false');
  t.mock.timers.enable({ apis: ['setTimeout'] }); b().click(); assert.equal(at, 'g'); k.redraw(); assert.equal(b().getAttribute('aria-pressed'), 'true'); b().click(); assert.equal(at, ''); b().click(); assert.equal(at, 'g'); t.mock.timers.tick(121e3); assert.equal(at, ''); assert.deepEqual(went, ['g', '', 'g', '']); t.mock.timers.reset();
});
/** Two hours either side of now, over midnight too: a day written as 00:00 to 23:59 leaves out its last minute. */
const aroundNow = () => [-2, 2].map((n) => { const d = new Date(Date.now() + n * 36e5); return [d.getHours(), d.getMinutes()].map((v) => String(v).padStart(2, '0')).join(':'); });
test('Good night shows in the house which rooms go dark, only in the full picture and only while the sheet is open', async () => {
  const lamp = (state) => [state, { friendly_name: 'Lamp', supported_color_modes: ['onoff'], color_mode: 'onoff' }], ON = { 'light.k1': lamp('on'), 'light.k2': lamp('off'), 'light.b1': lamp('on') }, OFF = { 'light.k1': lamp('off'), 'light.k2': lamp('off'), 'light.b1': lamp('off') };
  const c = { ...PICTURE, evening: { night: aroundNow(), leaving: false } }, h = home(ON), k = await open(h, c), house = k._views.home.house; let marks = []; Object.defineProperty(house, 'marks', { configurable: true, get: () => marks, set: (l) => { marks = l; } });
  const off = () => marks.filter(([, l]) => l.some((m) => m.off)).map(([id]) => id).sort(), n = house.rooms.filter((r) => r.lights.some((e) => ['light.k1', 'light.b1'].includes(e))).map((r) => r.id).sort(); assert.equal(n.length, 2);
  await press(k, '.modes [data-mode=lights]'); assert.equal(house.houseMode, 'lights'); await press(k, '.state [data-eve]'); assert.ok(!house.houseMode, 'the counts make room'); assert.deepEqual(off(), n);
  await k.next(later(h, { 'light.b1': lamp('off') })); assert.equal(off().length, 1, 'it follows the lamps'); await k.next(later(h, OFF)); assert.deepEqual(off(), []);
  await k.next(later(h, ON)); assert.deepEqual(off(), n); k.$('.eve [data-close]').click(); await ticks(); assert.deepEqual(off(), [], 'closed');
  k.$('.dash').classList.add('narrow'); k.redraw(); await press(k, '.state [data-eve]'); assert.deepEqual(off(), [], 'a phone has the sheet over the house');
});
