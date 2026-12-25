import test from 'node:test';
import assert from 'node:assert/strict';
// The quick card with one of every kind of quick action: a light among them once stopped the whole card (SNABB-KRASCH).
const { home, kinds, body } = await import('./dashboard-page.mjs');
delete kinds['windowlit-quick-card'];   // the page has a stand-in for the card
await import('../custom_components/windowlit/www/windowlit/fn/quick-card.js');
const wait = (ms = 5) => new Promise((r) => setTimeout(r, ms));
globalThis.fetch = async () => ({ ok: false, json: async () => null });
const THINGS = {
  'light.tile': ['on', 'Turn off Tile'], 'light.dark': ['off', 'Turn on Dark'], 'switch.tile': ['off', 'Switch on Tile'], 'input_boolean.guests': ['on', 'Switch off Guests'], 'fan.attic': ['off', 'Switch on Attic'],
  'lock.tile': ['locked', 'Show Tile'], 'script.tile': ['off', 'Run Tile'], 'scene.tile': ['2026-08-20T20:00:00', 'Run Tile'], 'cover.tile': ['open', 'Show Tile'], 'vacuum.tile': ['docked', 'Show Tile'], 'climate.tile': ['heat', 'Show Tile'], 'media_player.tile': ['idle', 'Show Tile'], 'sensor.tile': ['4', 'Show Tile'],
};
const cap = (e) => { const s = e.split('.')[1]; return s[0].toUpperCase() + s.slice(1); };
const states = Object.fromEntries(Object.entries(THINGS).map(([e, [s]]) => [e, [s, { friendly_name: cap(e) }]]));
async function draw(config) {
  body.replaceChildren(); const card = Object.assign(new kinds['windowlit-quick-card'](), { tag: 'quick' });
  card.setConfig({ type: 'x', image: { photo: 'none' }, ...config }); body.appendChild(card); card.hass = home(states, { language: 'en', locale: { language: 'en', time_format: '24' } }); clearInterval(card._tick); await wait(); card._about(); return card;
}
const tiles = (card, zone) => [...card.shadowRoot.querySelectorAll('button')].filter((b) => b.dataset.z === zone);
test.after(() => body.replaceChildren());

for (const [e, [, title]] of Object.entries(THINGS)) test(`a quick action for ${e} is drawn`, async () => {
  const card = await draw({ actions: [{ entity: e }] }), [b, ...more] = tiles(card, 'ac'); assert.ok(b && !more.length); assert.equal(b.getAttribute('title'), title); assert.match(b.getAttribute('aria-label'), new RegExp(`^${cap(e)}: `));
  assert.equal(b.getAttribute('aria-pressed'), /^(light|switch|input_boolean|fan)\./.test(e) ? String(THINGS[e][0] === 'on') : null);
});
test('a light, a switch, a lock, a script and one that is gone, side by side, and the status under them', async () => {
  const list = ['light.tile', 'switch.tile', 'lock.tile', 'script.tile', 'light.gone', 'switch.gone'], card = await draw({ actions: list.map((entity) => ({ entity })) }), l = tiles(card, 'ac');
  assert.equal(l.length, list.length); assert.match(l[4].getAttribute('aria-label'), /Not in Home Assistant/); assert.match(l[5].getAttribute('aria-label'), /Not in Home Assistant/);
  assert.ok(card.shadowRoot.querySelector('ul.status').childNodes.length, 'the rest of the card is drawn');
});
test('scenes may be lights and switches too', async () => { assert.deepEqual(tiles(await draw({ scenes: { entities: [{ entity: 'light.tile' }, { entity: 'switch.tile' }, { entity: 'scene.tile' }] } }), 'sc').map((b) => b.getAttribute('title')), ['Turn off Tile', 'Switch on Tile', 'Run Tile']); });
test('a change in the light is drawn in its tile', async () => {
  const card = await draw({ actions: [{ entity: 'light.tile' }] }); card.hass = home({ ...states, 'light.tile': ['off', { friendly_name: 'Tile' }] }, { language: 'en', locale: { language: 'en', time_format: '24' } });
  const [b] = tiles(card, 'ac'); assert.equal(b.getAttribute('aria-pressed'), 'false'); assert.equal(b.getAttribute('title'), 'Turn on Tile');
});
