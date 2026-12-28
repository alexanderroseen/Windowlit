// The quick card opens the same sheet "Play in more rooms" as the player in 3D and Home (fn/play-rooms.js).
import test from 'node:test';
import assert from 'node:assert/strict';
const { home, kinds, body } = await import('./dashboard-page.mjs');
const F = new URL('../custom_components/windowlit/www/windowlit/fn/', import.meta.url).href;
delete kinds['windowlit-quick-card']; await import(F + 'quick-card.js'); const Quick = kinds['windowlit-quick-card'], RS = await import(F + 'quick-room-sheet.js');
const wait = (ms = 3) => new Promise((r) => setTimeout(r, ms)), SOUND = 1 | 4 | 16384 | 524288, at = (d, p) => ({ device_id: d, area_id: 'kitchen', platform: p || 'sonos' });
function make(more = {}) {
  const h = home({ 'light.k': ['on', {}], 'media_player.a': ['playing', { friendly_name: 'Speaker', supported_features: SOUND, volume_level: 0.3, group_members: ['media_player.a'] }], ...more }); h.areas = { kitchen: { name: 'Kitchen' }, hall: { name: 'Hall' } };
  h.entities = { 'light.k': at('l', 'hue'), 'media_player.a': at('a'), 'media_player.b': { ...at('b'), area_id: 'hall' } }; h.devices = { l: { id: 'l', name: 'L' }, a: { id: 'a', name: 'Speaker' }, b: { id: 'b', name: 'Hall speaker' } }; return h;
}
const B = { 'media_player.b': ['idle', { friendly_name: 'Hall speaker', supported_features: SOUND, volume_level: 0.2, group_members: ['media_player.b'] }] }, ROOM = { id: 'k', nameLabel: 'Kitchen', lights: ['light.k'] };
test('a speaker that plays has the button in the room sheet, and a lonely one has not', () => {
  const html = (h) => RS.sheet(h, ROOM, {}, null, [390, 844]).html; assert.match(html(make(B)), /data-sheet="rooms" data-e="media_player\.a"[^>]*aria-label="Play in more rooms: Speaker"/); assert.ok(/media_player\.a/.test(html(make()))); assert.ok(!/data-sheet="rooms"/.test(html(make())));
});
test('it opens over the card, the room sheet gives way, Back closes it, and the calls go through the guard of the card', async () => {
  const h = make(B), root = document.createElement('div'), said = [], k = Object.create(Quick.prototype); body.append(root); Object.defineProperty(k, 'shadowRoot', { value: root }); Object.assign(k, { _h: h, _c: {}, _sheet: { id: 'k' }, _L: { room: [ROOM] }, _draw() {}, _giveBack() {}, _receipt: (x) => said.push(x) });
  await k._sheetAct('rooms', { e: 'media_player.a' }); assert.equal(root.querySelectorAll('.pr').length, 1); assert.deepEqual([k._sheet, k.sheetOpen], [null, true]); root.querySelectorAll('.pr-c').find((b) => /Hall/.test(b.textContent)).click(); await wait(); assert.deepEqual(h.calls[0].slice(0, 3), ['media_player', 'join', { entity_id: 'media_player.a', group_members: ['media_player.b'] }]);
  k._sheetAct('close'); assert.deepEqual([root.querySelectorAll('.pr').length, k.sheetOpen], [0, false]);
});
