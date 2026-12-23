import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.self = globalThis;
const { onGround } = await import('../custom_components/windowlit/www/windowlit/fn/idle-board.js');

test('the plot, its edge, the drifts and the light on the ground fade gradually in the screensaver', () => {
  for (const n of ['ground_plot', 'mark_uppfart', 'omgivning_mark', 'omgivning_vag_1', 'scen_mjukkant', 'vader_drivor', 'ljuskarta_outdoor']) assert.ok(onGround(n), n);
  for (const n of ['granne_vagg', 'trad_1', 'roof_k1', 'marker']) assert.ok(!onGround(n), n);
});
