import test from 'node:test';
import assert from 'node:assert/strict';
import { disposeComposer } from '../custom_components/windowlit/www/windowlit/fn/composer-cleanup.js';

test('release owned passes exactly once before the composer', () => {
  const calls = [];
  const resource = id => ({ dispose: () => calls.push(id) });
  const composer = { ...resource('composer'), passes: [resource('external')] };
  disposeComposer(composer, resource('bloom'), resource('output'));
  assert.deepEqual(calls, ['bloom', 'output', 'composer']);
});
