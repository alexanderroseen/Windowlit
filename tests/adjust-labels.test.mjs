import test from 'node:test';
import assert from 'node:assert/strict';
import { Adjust } from '../custom_components/windowlit/www/windowlit/fn/adjust.js';

test('room controls identify the room and announce the scene offset', () => {
  const adjust = new Adjust({_hass:{states:{'light.test':{state:'on',attributes:{brightness:120}}}}});
  adjust.eo['light.test'] = 20;
  const html = adjust.html({id:'r',light:['light.test']}, 'Desk & bed');
  for (const label of ['Dimmer Desk &amp; bed', 'Brighter Desk &amp; bed', 'Reset to the scene, Desk &amp; bed'])
    assert.ok(html.includes('aria-label="' + label + '"'));
  assert.ok(html.includes('aria-valuetext="+20 % from the scene"'));
});
