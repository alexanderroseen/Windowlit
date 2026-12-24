import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.self ??= globalThis; globalThis.location ??= new URL('http://ha.example:8123/');
const { default: ok, STANDARD } = await import('../custom_components/windowlit/www/windowlit/fn/all-ok.js');
test('Hide until it changes and Show again do what they say', async () => {
  const p = { keyName: 'sensor.b', ent: 'sensor.b', text: 'Battery', order: 5 }, indoor = { innerHTML: '', contains: () => false };
  const m = Object.assign(Object.create(ok), { k: { isAdmin: () => true, _entPoint: () => null, shadowRoot: { activeElement: null, querySelector: () => null } }, h: { states: {} }, g: { ...STANDARD }, poster: [p], hiddenOnes: [], showHiddenOnes: true, indoor, statusEl: {}, rad: { classList: { toggle() {} }, querySelector: () => null, querySelectorAll: () => [], contains: () => true } });
  const saved = []; m.save = async (change) => { const v = structuredClone(m.g); change(v); saved.push(v); m.g = v; };
  const tap = (act, n) => m.click({ target: { closest: () => ({ dataset: { act, n } }) } });
  const press = async (text, row = 'sensor.b') => { m.html = null; m.draw(); if (!indoor.innerHTML.includes(`data-n="${row}" data-ent="sensor.b" aria-expanded="true"`)) { assert.doesNotMatch(indoor.innerHTML, new RegExp(text), 'one row until it is pressed'); await tap('entry', row); } const act = new RegExp(`data-act="(\\w+)" data-n="sensor\\.b" aria-label="${text}`).exec(indoor.innerHTML)[1]; const b = { dataset: { act, n: 'sensor.b' } }; await m.click({ target: { closest: () => b } }); };
  await press('Hide until it changes'); assert.deepEqual(saved.at(-1)?.hiddenOnesTo, { 'sensor.b': 'battery' });
  m.poster = []; m.hiddenOnes = [p]; await press('Show again', 'h:sensor.b'); assert.deepEqual(saved.at(-1).hiddenOnesTo, {}); assert.equal(saved.length, 2);
});
test('a thing to check is one row: turning off stays on it, the rest comes when it is pressed, one row open at a time', async () => {
  const lamp = { keyName: 'tant:a', ent: 'light.a', text: 'Lit without motion: Hall', nameLabel: 'Hall', turnOff: ['light.a'], order: 3 }, door = { keyName: 'lock.b', ent: 'lock.b', text: 'Unlocked: <Door>', important: true, order: 2, cat: 'since 10' }, indoor = { innerHTML: '', contains: () => false }, info = [];
  const m = Object.assign(Object.create(ok), { k: { isAdmin: () => true, _entPoint: (e) => (e === 'light.a' ? {} : null), _moreInfo: (e) => info.push(e), shadowRoot: { activeElement: null, querySelector: () => null } }, h: { states: {} }, g: { ...STANDARD }, poster: [door, lamp], hiddenOnes: [], indoor, statusEl: {}, rad: { classList: { toggle() {} }, querySelector: () => null, querySelectorAll: () => [], contains: () => true } });
  const tap = (act, n) => m.click({ target: { closest: () => ({ dataset: { act, n } }) } }), rows = () => [...indoor.innerHTML.matchAll(/<li>.*?<\/li>/g)].map((x) => x[0]), acts = (i) => [...rows()[i].matchAll(/data-act="(\w+)"/g)].map((x) => x[1]);
  m.draw(); assert.deepEqual([acts(0), acts(1)], [['entry'], ['entry', 'turnOff']]);
  assert.match(rows()[0], /Important<\/span> · since 10/); assert.match(rows()[0], /&lt;Door&gt;/); assert.doesNotMatch(rows()[1], /Important/);
  await tap('entry', 'lock.b'); assert.deepEqual([acts(0), acts(1)], [['entry', 'info', 'hide'], ['entry', 'turnOff']], 'no place in 3D, so no button for it');
  await tap('entry', 'tant:a'); assert.deepEqual([acts(0), acts(1)], [['entry'], ['entry', 'turnOff', 'visa1', 'info', 'hide']]);
  await tap('info', 'tant:a'); assert.deepEqual(info, ['light.a']);
  await tap('entry', 'tant:a'); assert.doesNotMatch(indoor.innerHTML, /aria-expanded="true"/);
});
