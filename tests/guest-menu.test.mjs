import test from 'node:test';
import assert from 'node:assert/strict';
import { page, home, clean } from './dashboard-page.mjs';

async function guest(t) {
  t.after(clean);
  const k = await page(home({ 'input_boolean.guest_mode': ['on', { friendly_name: 'Guest mode' }] }, { user: { id: 'guest' } }));
  assert.equal(k.hides, 'guest');
  assert.equal(k.tab, 'home');
  return k;
}

// Model the outer dashboard separately from the card. No browser or layout.
function header(k) {
  const menu = {
    closest: () => null, contains: () => false, checkVisibility: () => true,
    getBoundingClientRect: () => ({ top: 8, bottom: 56, left: 8, right: 56, width: 48, height: 48 })
  };
  const bar = { querySelector: s => s.includes('ha-menu-button') ? menu : null };
  const root = { host: { localName: 'hui-root' }, querySelector: s => s.includes('.header') ? bar : null,
    elementFromPoint: (x, y) => x === 32 && y === 32 ? menu : null };
  root.host.shadowRoot = root;
  k.getRootNode = () => root;
  k.ownerDocument = { elementFromPoint: () => root.host };
  return { bar, menu, root };
}

test('A visible and reachable header menu replaces the guest exit on Home', async t => {
  const k = await guest(t);
  const { bar } = header(k);
  k.redraw();
  assert.equal(k.$('.ham').hidden, true);
  bar.hidden = true;
  k._size();
  assert.equal(k.$('.ham').hidden, false);
  bar.hidden = false;
  k._size();
  assert.equal(k.$('.ham').hidden, true);
});

test('Kiosk styles, an overlay or a header scrolled out of view leave the exit available', async t => {
  const k = await guest(t);
  const { menu, root } = header(k);
  menu.checkVisibility = () => false;
  k.redraw();
  assert.equal(k.$('.ham').hidden, false);
  menu.checkVisibility = () => true;
  root.elementFromPoint = () => ({});
  k.redraw();
  assert.equal(k.$('.ham').hidden, false);
  root.elementFromPoint = () => menu;
  menu.getBoundingClientRect = () => ({ top: -50, bottom: -2, left: 8, right: 56, width: 48, height: 48 });
  k.redraw();
  assert.equal(k.$('.ham').hidden, false);
});

test('Unknown or inaccessible headers keep a working exit, including on the phone', async t => {
  const k = await guest(t);
  const w = innerWidth;
  t.after(() => { globalThis.innerWidth = w; });
  globalThis.innerWidth = 375;
  k._size();
  assert.equal(k.$('.ham').hidden, false);
  const { menu } = header(k);
  delete menu.checkVisibility;
  k.redraw();
  assert.equal(k.$('.ham').hidden, false);
  k.getRootNode = () => { throw Error('closed'); };
  k.redraw();
  assert.equal(k.$('.ham').hidden, false);
  let presses = 0;
  k.addEventListener('hass-toggle-menu', () => presses++);
  k.$('.ham button').click();
  assert.equal(presses, 1);
});

test('More keeps its menu when the header is visible', async t => {
  t.after(clean);
  const k = await page(home({}), {}, '#more');
  header(k);
  k.redraw();
  assert.equal(k.$('.ham').hidden, false);
});
