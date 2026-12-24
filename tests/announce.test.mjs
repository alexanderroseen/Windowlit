import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.self = globalThis;
globalThis.document ||= {};
document.createElement = () => ({ textContent: '', setAttribute() {}, className: '' });
const WWW = '../custom_components/windowlit/www/windowlit/';
const { Announcer, levelKey, plain } = await import(WWW + 'fn/announce.js');
const { ControlPanel } = await import(WWW + 'fn/ui/styrpanel.js');

const make = () => new Announcer({ appendChild() {} });

test('the panel is silent when it opens, and lamps are not read one by one', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const p = Object.assign(Object.create(ControlPanel.prototype), { teller: make(), hk: null });
  const at = (level, sentence) => { p.speak({ B: { level, sentence } }); t.mock.timers.tick(1000); return p.teller.el.textContent; };
  assert.equal(at('lamps', 'The light is <em>lit</em> in kitchen.'), '');
  assert.equal(at('lamps', 'The light is <em>lit</em> in kitchen and hall.'), '');
  assert.equal(at('lugnt', 'All is calm.'), 'All is calm.');
  assert.equal(at('isOpen', 'The <em>back door</em> is open.'), 'The back door is open.');
  assert.equal(at('isOpen', 'The back door and the garage are open.'), 'The back door and the garage are open.');
});

test('a change that is taken back at once leaves only the last message', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const a = make(), told = [];
  Object.defineProperty(a.el, 'textContent', { set: (v) => told.push(v) });
  a.tell('a', 'A'); a.tell('b', 'B'); t.mock.timers.tick(100); a.tell('c', 'C'); t.mock.timers.tick(1000); a.tell('c', 'C'); t.mock.timers.tick(1000);
  assert.deepEqual(told, ['C']);
});

test('each step of the house check is told, also the first', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const p = Object.assign(Object.create(ControlPanel.prototype), { teller: make() });
  p.hk = { active: () => true, html: () => '<div data-say><p class="under">1 of 2</p>\n <p class="mening">Kitchen &amp; hall</p></div><div class="genv"></div>' };
  p.speak({ B: { level: 'lugnt', sentence: '' } }); t.mock.timers.tick(1000);
  assert.equal(p.teller.el.textContent, '1 of 2 Kitchen & hall');
});

test('markup becomes text, and only open doors and alarms are keyed by their sentence', () => {
  assert.equal(plain('Light is <em>on</em> .'), 'Light is on.');
  assert.equal(levelKey({ level: 'battery', sentence: 'x' }), 'battery');
  assert.notEqual(levelKey({ level: 'isOpen', sentence: 'x' }), levelKey({ level: 'isOpen', sentence: 'y' }));
});

test('the panel wakes when the next thing in Coming up has passed', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1000 });
  const p = Object.assign(Object.create(ControlPanel.prototype), { wakeT_: 0 }); let drawn = 0; p.update = () => { drawn++; };
  p.wake([61000, 400000]); t.mock.timers.tick(59000); assert.equal(drawn, 0);
  t.mock.timers.tick(2000); assert.equal(drawn, 1);
});
