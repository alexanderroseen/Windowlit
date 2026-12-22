import test from 'node:test';
import assert from 'node:assert/strict';

test('unrelated state changes leave the sidebar menu untouched', async () => {
  let Panel, writes = 0;
  globalThis.HTMLElement = class {};
  globalThis.customElements = {get(){}, define(_, type){Panel = type;}};
  await import('../custom_components/windowlit/www/windowlit/panel.js');
  const panel = new Panel();
  panel._menu = { setAttribute(){writes++;} };
  panel._bar = { style:{set display(value){writes++;}} };
  panel.hass = {language:'en'};
  writes = 0;
  for (let i=0; i<100; i++) panel.hass = {language:'en',states:{count:i}};
  assert.equal(writes,0);
  panel.hass = {language:'sv',dockedSidebar:'always_hidden'};
  assert.equal(writes,2);
});
