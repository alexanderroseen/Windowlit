import test from 'node:test';
import assert from 'node:assert/strict';

test('wall clock has one active timer, pauses, resumes and removes its nodes', async t => {
  globalThis.self = globalThis;
  const { wall } = await import('../custom_components/windowlit/www/windowlit/fn/wall-panel.js');
  const timers = new Set(), nodes = new Set();
  t.mock.method(globalThis, 'setInterval', callback => { timers.add(callback); return callback; });
  t.mock.method(globalThis, 'clearInterval', callback => timers.delete(callback));
  globalThis.document = { createElement: () => ({ setAttribute(){}, querySelector(){return {};}, remove(){nodes.delete(this);} }) };
  const host = {append(node){nodes.add(node);}};
  const k = {isConnected:true, _frame_el:host, shadowRoot:host, _config:{}, _hass:{states:{}}};
  wall(k);
  wall(k);
  assert.equal(timers.size,1);
  k._stopWall();
  assert.equal(timers.size,0);
  k._resumeWall();
  assert.equal(timers.size,1);
  k._removeWall();
  assert.equal(timers.size,0);
  assert.equal(nodes.size,0);
});
