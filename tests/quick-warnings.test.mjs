import test from 'node:test';
import assert from 'node:assert/strict';
import { calm } from '../custom_components/windowlit/www/windowlit/fn/quick-model.js';

const battery = { id: 'needs', level: 'warning', minor: true }, door = { id: 'secure', level: 'warning' };
test('a flat battery gets the calm strip', () => assert.equal(calm([battery]), true));
test('an open door or an alarm stays red, also next to a battery', () => {
  assert.equal(calm([door]), false); assert.equal(calm([door, battery]), false); assert.equal(calm([{ ...battery, level: 'alarm' }]), false); assert.equal(calm([]), false);
});
