/* A home whose published pictures have no night: the evening is shown instead, then the plan, and never an empty frame. Whether a published picture is there is only known when it is asked for. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { home, kinds, body, ticks } from './dashboard-page.mjs';
delete kinds['windowlit-quick-card'];   // the page has a stand-in for the card
const ROOM = { format: 1, modelRef: 'a', image: { width: 1920, height: 1080 }, room: [{ id: 'kitchen', nameLabel: 'Kitchen', light: ['light.k'], lamps: [], poly: [[.1, .1], [.5, .1], [.5, .5], [.1, .5]], box: [.1, .1, .5, .5], surface: .16, mask: 'm.webp' }] };
const PLAN = { format: 1, modelRef: 'a', box: [0, 0, 10, 8], groups: [{ id: 'kitchen', nameLabel: 'Kitchen', light: ['light.k'], room: [[0, 0, 10, 8]] }] };
const gone = new Set(); globalThis.fetch = async (url) => { const d = /plan\.json/.test(url) ? PLAN : /rooms\.json/.test(url) && !/portrait/.test(url) ? ROOM : null; return { ok: !!d && ![...gone].some((g) => url.includes(g)), json: async () => structuredClone(d) }; };
await import('../custom_components/windowlit/www/windowlit/fn/quick-card.js');
const img = (k) => k.shadowRoot.querySelector('img.grund'), frame = (k) => k.shadowRoot.querySelector('.bild'), fails = async (k) => { img(k).dispatchEvent({ type: 'error', target: img(k) }); await ticks(20); };
async function card(image) {
  body.replaceChildren(); const k = Object.assign(new kinds['windowlit-quick-card'](), { tag: 'quick' }); k.setConfig({ type: 'x', image }); body.appendChild(k); clearInterval(k._tick);
  k.hass = home({ 'light.k': ['on', {}] }); await ticks(40); k._about(); await ticks(10); return k;
}
for (const photo of ['auto', 'photo']) test(`${photo}: no night, then no evening either`, async () => {
  const k = await card({ time_of_day: 'night', photo }); assert.match(img(k).src, /hus-natt/); await fails(k);
  assert.ok(!frame(k).classList.contains('utan'), 'the frame is not empty'); assert.match(img(k).src, /hus-kvall-av/);
  await fails(k); assert.ok(frame(k).classList.contains('plan'), 'the plan is what there is'); assert.ok(!frame(k).classList.contains('utan')); assert.equal(frame(k).querySelectorAll('polygon').length, 1);
});
