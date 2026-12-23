import test from 'node:test';
import assert from 'node:assert/strict';
import { normalize, legacy, toYaml } from '../custom_components/windowlit/www/windowlit/fn/quick-model.js';

const type = 'custom:windowlit-quick-card', page = (c) => legacy(normalize({ type, ...c })).view3d;
test('the 3D button opens the sidebar page unless a page is set', () => {
  assert.equal(page({}), '/windowlit');
  assert.equal(page({ image: { view: 'plan' } }), '/windowlit');
  assert.equal(page({ view3d: '/my-dashboard/home' }), '/my-dashboard/home');
  assert.equal(page({ footer: { view3d: '/my-dashboard/home' } }), '/my-dashboard/home');
});
test('the editor writes the page only when it differs from the default', () => {
  assert.equal(toYaml(normalize({ type })).footer?.view3d, undefined);
  assert.equal(toYaml(normalize({ type, view3d: '/my-dashboard/home' })).footer.view3d, '/my-dashboard/home');
});
