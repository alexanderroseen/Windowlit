import test from 'node:test';
import assert from 'node:assert/strict';
// TIME_MODULE: run the same cases against another build of the card
globalThis.self ??= globalThis;
const { default: time } = await import(process.env.TIME_MODULE || '../custom_components/windowlit/www/windowlit/fn/time.js');

const H = 3600e3, NOW = Date.now(), at = (h) => NOW - h * H, iso = (ms) => new Date(ms).toISOString();
const el = () => ({ innerHTML: '', textContent: '', hidden: false, value: '', contains: () => false, querySelectorAll: () => [], querySelector: () => null });
function travel(admin) {
  const st = (id, state, a = {}) => ({ entity_id: id, state, attributes: { friendly_name: id.split('.')[1], ...a }, last_changed: iso(at(2)), last_updated: iso(at(2)) });
  const states = Object.fromEntries([st('person.Robin', 'home'), st('person.Sam', 'School'), st('binary_sensor.Hatch', 'off', { device_class: 'door' }), st('sun.sun', 'x')].map((s) => [s.entity_id, s]));
  const h = { user: { is_admin: admin }, language: 'en', states };
  const k = { _hass: h, _hassLive: h, _config: {}, _data: { roomGroups: [], surroundings: {} }, isAdmin: () => admin, _entRoom: () => null, shadowRoot: { activeElement: null } };
  const t = Object.assign(Object.create(time), { k, modeKey: '24h', from: at(24), to: NOW, histFrom: at(24), histTo: NOW, follows: true, t: null, bus: [], attr: new Map(), just: [], ver: 1, filter: '', show: 20,
    el: { saver: el(), blanket: el(), sum: el(), ul: el(), multi: el(), itemList: el() },
    hist: new Map([['person.Robin', [{ t: at(24), s: 'home', start: true }, { t: at(9), s: 'not_home' }, { t: at(2), s: 'home' }]], ['person.Sam', [{ t: at(24), s: 'home', start: true }, { t: at(6), s: 'School' }]],
      ['binary_sensor.Hatch', [{ t: at(24), s: 'off', start: true }, { t: at(5), s: 'on' }, { t: at(4), s: 'off' }]]]) });
  t.tallyEvents(); t.drawSaver(); t.drawList();
  return { t, h, seen: Object.values(t.el).map((e) => e.innerHTML + '|' + e.textContent).join('\n') };
}

test('administrator: the list, the track, the filter and the count include who came and went', () => {
  const { t, seen } = travel(true);
  assert.equal(t.events.filter((e) => e.saver === 'atHome').length, 3); assert.equal(t.events.length, 4);
  assert.match(t.el.ul.innerHTML, /Robin/); assert.match(t.el.ul.innerHTML, /\(School\)/); assert.match(t.el.sum.textContent, /4/);
  assert.match(t.el.blanket.innerHTML, /value="atHome"/); assert.match(seen, /Home\/away|Hemma\/borta/);
});
test('not an administrator: nothing of it, in no text and no count, and everything else stays', () => {
  const { t, seen } = travel(false);
  assert.deepEqual(t.events.map((e) => e.saver), ['opening']);
  assert.doesNotMatch(seen, /Robin|Sam|School|atHome|Home\/away|Hemma\/borta|person\./);
  assert.match(t.el.sum.textContent, /1/); assert.match(t.el.ul.innerHTML, /Hatch/);
});
test('the house at a chosen time: people as they were for administrators, unknown for everyone else', () => {
  const a = travel(true), b = travel(false), T = at(4.5);
  const past = (x) => x.t.view(x.h, T).states;
  assert.deepEqual([past(a)['person.Robin'].state, past(a)['person.Sam'].state], ['not_home', 'School']);
  for (const h of [8, 4.5, 1]) for (const p of ['person.Robin', 'person.Sam']) { const s = b.t.view(b.h, at(h)).states[p]; assert.equal(s.state, 'unknown'); assert.equal(Date.parse(s.last_changed), Math.floor(at(h))); }
  for (const x of [a, b]) { assert.equal(past(x)['binary_sensor.Hatch'].state, 'on'); assert.equal(x.h.states['person.Robin'].state, 'home'); }   // the live state is untouched
});
