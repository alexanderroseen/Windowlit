/* Locks and alarms that want a code: Home Assistant's own dialog opens and the button says so, in every view. Without a code everything is as before. No call here ever carries a code. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { home, kinds, body, ticks } from './dashboard-page.mjs';
delete kinds['windowlit-quick-card'];   // the page has a stand-in for the card
const F = '../custom_components/windowlit/www/windowlit/fn/';
const { wantsCode, codeWord } = await import(F + 'code-rule.js'), { actionFor, callFor } = await import(F + 'house-feed.js'), { statusMode, statusChipsHtml } = await import(F + 'ui/statusrad.js');
const S = await import(F + 'dashboard-state.js'), H = await import(F + 'dashboard-home.js'), { QuickMenu } = await import(F + 'quick-menu.js'), goodnight = (await import(F + 'goodnight.js')).default, { unlockedNow } = await import(F + 'goodnight.js');
const Q = await import(F + 'quick-card.js');
const CODE = { code_format: '^\\d{4}$' }, NUM = { code_format: 'number' }, DISARM_ONLY = { ...NUM, code_arm_required: false }, BOTH = { ...NUM, code_arm_required: true }, NONE = { code_format: null, code_arm_required: false };
const STATES = ['disarmed', 'armed_home', 'armed_away', 'armed_night', 'armed_vacation', 'armed_custom_bypass', 'arming', 'pending', 'disarming', 'triggered'];
const noCode = (calls) => calls.forEach((c) => assert.ok(!/code|\d{4}/.test(JSON.stringify(c)), 'a code was sent: ' + JSON.stringify(c)));

test('one rule: a lock for everything, an alarm to disarm, and to arm only when it says so', () => {
  const h = home({ 'lock.a': ['unlocked', CODE], 'lock.b': ['unlocked', { code_format: null }], 'lock.c': ['unlocked', {}], 'alarm_control_panel.only': ['disarmed', DISARM_ONLY], 'alarm_control_panel.both': ['disarmed', BOTH], 'alarm_control_panel.none': ['disarmed', NONE], 'alarm_control_panel.old': ['disarmed', NUM], 'alarm_control_panel.bare': ['disarmed', {}], 'alarm_control_panel.arm': ['disarmed', { code_format: null, code_arm_required: true }], 'cover.x': ['open', CODE] });
  const all = (e) => (e.startsWith('lock.') ? ['lock', 'unlock', 'open'] : ['alarm_arm_away', 'alarm_disarm']).map((s) => +wantsCode(h, e, s)).join('');
  assert.equal(all('lock.a'), '111'); assert.equal(all('lock.b'), '000'); assert.equal(all('lock.c'), '000');
  assert.equal(all('alarm_control_panel.only'), '01'); assert.equal(all('alarm_control_panel.both'), '11'); assert.equal(all('alarm_control_panel.none'), '00'); assert.equal(all('alarm_control_panel.bare'), '00');
  assert.equal(all('alarm_control_panel.old'), '11', 'an alarm that does not say is taken to want it, as Home Assistant does'); assert.equal(all('alarm_control_panel.arm'), '10', 'Home Assistant refuses to arm it without one');
  assert.equal(wantsCode(h, 'cover.x', 'open_cover'), false); assert.equal(wantsCode(h, 'lock.gone', 'lock'), false); assert.equal(wantsCode(null, 'lock.a', 'lock'), false);
  assert.equal(codeWord(h, 'lock.a', 'lock'), 'Lock with code'); assert.equal(codeWord(h, 'lock.a', 'unlock'), 'Unlock with code'); assert.equal(codeWord(h, 'alarm_control_panel.both', 'alarm_arm_away'), 'Arm with code'); assert.equal(codeWord(h, 'alarm_control_panel.only', 'alarm_disarm'), 'Disarm with code'); assert.equal(codeWord(h, 'lock.b', 'lock'), '');
});
test('Control: a lock with a code has no button that cannot work, one without locks as before', () => {
  const h = home({ 'lock.a': ['unlocked', CODE], 'lock.b': ['unlocked', {}] }); assert.equal(actionFor(h, 'lock.a'), null);
  const c = callFor(h, actionFor(h, 'lock.b'), true).call; assert.deepEqual(c, { domain: 'lock', service: 'lock', data: { entity_id: 'lock.b' } }); noCode([c]);
});
test('the menu in the 3D view opens Home Assistant for a lock with a code', () => {
  const html = (state, a, child = false) => { const h = home({ 'lock.a': [state, a] }), k = { _hass: h, _stat: (e) => h.states[e], _childMode: () => child, isAdmin: () => false, _control: { controllable: () => false, responding: () => true, modeText: () => state, turnedOn: () => false, waiting: new Set() } }; return Object.assign(Object.create(QuickMenu.prototype), { k, ent: 'lock.a', ents: ['lock.a'], own: 0 }).html(); };
  assert.match(html('unlocked', CODE), /<button[^>]*data-m="more"[^>]*aria-haspopup="dialog"[^>]*>Lock with code</); assert.match(html('locked', CODE), />Unlock with code</); assert.doesNotMatch(html('locked', CODE), /data-m="fys"/); assert.doesNotMatch(html('locked', CODE, true), /with code/);
  assert.match(html('unlocked', {}), /data-m="fys"[^>]*data-v="lock"/); assert.match(html('locked', {}), /data-m="fys"[^>]*data-v="unlock"/); assert.doesNotMatch(html('locked', {}), /with code/);
});
test('Home in the dashboard: "Lock with code" leads to Home Assistant, "Lock" locks', () => {
  const h = home({ 'lock.a': ['unlocked', { ...CODE, friendly_name: 'Front door' }], 'lock.b': ['unlocked', { friendly_name: 'Back door' }] }), s = S.homeNow(h, {}), of = (e) => s.urgent.find((r) => r.ent === e).button;
  assert.deepEqual(of('lock.a'), { act: 'code', label: 'Lock with code', primary: true }); assert.deepEqual(of('lock.b'), { act: 'lock', label: 'Lock', primary: true });
  const html = H.stateHtml(h, s, 0); assert.match(html, /data-act="code" aria-haspopup="dialog" data-e="lock\.a" aria-label="Lock with code: Front door"/); assert.match(html, /data-act="lock" data-e="lock\.b"/);
  const moving = S.homeNow(home({ 'lock.a': ['locking', CODE] }), {}).urgent[0]; assert.equal(moving.button.label, 'Locking …'); assert.equal(moving.busy, true);
  for (const hides of ['guest', 'sitter']) for (const r of S.homeNow(h, { hides }).urgent) assert.ok(!r.button || !/lock|code/.test(r.button.act), hides);
  const did = [], view = Object.assign(Object.create(H.HomeView.prototype), { $: () => ({ contains: () => false }), state: s, pending: new Map(), evening: { open: true, dialog: { close: () => did.push('sheet closed') } }, card: { hass: { ...h, callService: async (...a) => { did.push(a); } }, more: (e) => did.push('more ' + e), redraw() {} } });
  const press = (d) => { const b = { dataset: d, getAttribute: () => null }; view.click({ target: { closest: () => b } }); };
  press({ act: 'code', e: 'lock.a' }); assert.deepEqual(did, ['sheet closed', 'more lock.a']); did.length = 0;
  press({ act: 'lock', e: 'lock.b' }); clearTimeout(view.pending.get('lock.b').timer); assert.equal(did.length, 1); assert.deepEqual(did[0].slice(0, 3), ['lock', 'lock', { entity_id: 'lock.b' }]); noCode(did);
});
test('Home in the dashboard: only an alarm that sounds is an alarm, whatever code it wants', () => {
  for (const a of [NONE, DISARM_ONLY, BOTH]) for (const st of STATES) { const s = S.homeNow(home({ 'alarm_control_panel.x': ['disarmed', a], 'alarm_control_panel.y': [st, { ...a, friendly_name: 'Garage' }] }), {}), r = s.urgent.filter((x) => x.id === 'alarm'); assert.equal(r.length, st === 'triggered' ? 1 : 0, st); if (r[0]) assert.equal(r[0].ent, 'alarm_control_panel.y'); }
});

const chip = (list) => statusMode({ _data: {}, _doorType: {} }, home(list), 0).find((c) => c.id === 'alarm');
test('the status row: every state of the alarm, and pending is an alarm that is on and waits for the code', () => {
  const want = { disarmed: 'Alarm off', arming: 'Arming', pending: 'The alarm waits for the code', disarming: 'Armed', triggered: 'Alarm sounding' };
  for (const st of STATES) { const c = chip({ 'alarm_control_panel.x': [st, BOTH] }); assert.equal(c.text, want[st] || 'Armed', st); assert.equal(c.label, c.text); assert.equal(c.warn, st === 'pending' || st === 'triggered', st); assert.equal(c.of, st === 'disarmed', st); assert.equal(/data-e="alarm_control_panel\.x"/.test(statusChipsHtml([c])), st !== 'disarmed'); }
  for (const st of ['unavailable', 'unknown']) assert.equal(chip({ 'alarm_control_panel.x': [st, {}] }), undefined);
});
test('the status row with two panels: the one that matters most, with its name', () => {
  const two = (a, b) => chip({ 'alarm_control_panel.a': [a, { friendly_name: 'House' }], 'alarm_control_panel.b': [b, { friendly_name: 'Garage <1>' }] });
  const rank = (s) => ['triggered', 'pending', 'armed', 'arming', 'disarmed'].indexOf(/^armed|^disarming/.test(s) ? 'armed' : s);
  for (const a of STATES) for (const b of STATES) { const c = two(a, b), same = rank(a) === rank(b); assert.equal(c.ent, 'alarm_control_panel.' + (rank(b) < rank(a) ? 'b' : 'a'), `${a} and ${b}`); assert.equal(/: (House|Garage <1>)$/.test(c.text), !same, `${a} and ${b}`); }
  assert.equal(two('disarmed', 'triggered').text, 'Alarm sounding: Garage <1>'); assert.match(statusChipsHtml([two('disarmed', 'triggered')]), /Garage &lt;1&gt;/); assert.equal(two('disarmed', 'disarmed').text, 'Alarm off'); assert.equal(two('unavailable', 'armed_away').text, 'Armed');
  const h = home({ 'alarm_control_panel.a': ['triggered', {}], 'alarm_control_panel.b': ['armed_away', {}] }); h.entities = { 'alarm_control_panel.a': { hidden: true } }; assert.equal(statusMode({ _data: {} }, h, 0)[0].ent, 'alarm_control_panel.b', 'one that is hidden is left alone');
});

// ---------- Good night ----------
function night(states, { lit = false, yes = true } = {}) {
  const asked = [], said = [], calls = [], signs = [], h = home({ ...states, ...(lit ? { 'light.k': ['on', {}] } : {}) }), k = { _hass: h, _config: {}, _data: { roomGroups: lit ? [{ id: 'g', nameLabel: 'Kitchen', light: ['light.k'] }] : [] }, _name: (e) => h.states[e].attributes.friendly_name, profileAllows: () => true, _on: (e) => h.states[e].state === 'on', _fn: null, _withoutMotion: () => true, _displayMode: 1, _controls: { target: { clone() {} } }, _cam: { position: { clone() {} } }, _fly() {}, _drawNow() {}, _call: (...a) => { calls.push(a); },
    _control: { timeTravel: () => false, sourceInterlock: () => false, service: async (...a) => { calls.push(a); h.states[a[2]] = { ...h.states[a[2]], state: 'locked' }; return true; } } };
  const g = Object.assign(Object.create(goodnight), { k, run: 0, running: false, sign: {}, askLock(e) { asked.push(e); return yes; }, draw(x) { if (x) said.push(x); }, showSign(x) { signs.push(x); } }); return { g, asked, said, calls, signs };
}
const FRONT = { 'lock.a': ['unlocked', { ...CODE, friendly_name: 'Front door' }] }, BACK = { 'lock.b': ['unlocked', { friendly_name: 'Back door' }] };
test('Good night offers what it can lock and names the door that wants a code', async () => {
  const h = home({ ...FRONT, ...BACK }); assert.deepEqual(unlockedNow(h), ['lock.b']); assert.deepEqual(unlockedNow(h, { code: true }), ['lock.a']);
  const x = night({ ...FRONT, ...BACK }); await x.g.startUp(); assert.deepEqual(x.asked, [['lock.b']]); assert.deepEqual(x.calls.map((c) => c.slice(0, 3)), [['lock', 'lock', 'lock.b']]); noCode(x.calls); assert.equal(x.said.at(-1), 'Locked. Front door is unlocked and wants a code. Lock it in Home Assistant.');
  const only = night(FRONT); await only.g.startUp(); assert.deepEqual(only.asked, []); assert.deepEqual(only.calls, []); assert.equal(only.said.at(-1), 'Everything is already off. Front door is unlocked and wants a code. Lock it in Home Assistant.');
  const lamps = night(FRONT, { lit: true }); await lamps.g.startUp(); assert.equal(lamps.said.at(-1), 'Done. Front door is unlocked and wants a code. Lock it in Home Assistant.'); assert.doesNotMatch([...lamps.said, ...lamps.signs].join(' '), /Sleep well|did not answer/); noCode(lamps.calls);
  const two = night({ ...FRONT, 'lock.c': ['unlocked', { ...CODE, friendly_name: 'Garage' }] }); await two.g.startUp(); assert.match(two.said.at(-1), /Front door and Garage are unlocked and want a code\. Lock them/);
  const none = night(BACK); await none.g.startUp(); assert.equal(none.said.at(-1), 'Locked. Sleep well!');
});

// ---------- the quick card ----------
async function card(e, state, a, more = {}) {
  body.replaceChildren(); const k = Object.assign(new kinds['windowlit-quick-card'](), { tag: 'quick' }), calls = [], opened = [];
  k.setConfig({ type: 'x', image: false, actions: [{ entity: e, direct: true, ...more }] }); body.appendChild(k); clearInterval(k._tick); k.addEventListener('hass-more-info', (ev) => opened.push(ev.detail.entityId));
  const h = home({ [e]: [state, { friendly_name: 'The thing', ...a }] }); h.callService = async (...x) => { calls.push(x); }; k.hass = h; await ticks(20); k._about(); await ticks(5);
  const tile = () => k.shadowRoot.querySelector('[data-f="ac0"]'); return { k, h, calls, opened, tile, press: async () => { const b = tile(); k._click({ target: b }); await ticks(5); }, asks: () => !!k._pend, yes: async () => { k._answer(true); await ticks(5); } };
}
test('the quick card: with a code a press opens Home Assistant at once, and the tile says so', async () => {
  for (const [e, state, a, word] of [['lock.a', 'unlocked', CODE, 'Lock with code'], ['lock.a', 'locked', CODE, 'Unlock with code'], ['alarm_control_panel.x', 'disarmed', BOTH, 'Arm with code'], ...STATES.slice(1).flatMap((s) => [BOTH, DISARM_ONLY].map((x) => ['alarm_control_panel.x', s, x, 'Disarm with code']))]) for (const more of [{}, { confirm: true }, { confirm: false }]) {
    const x = await card(e, state, a, more); assert.ok(x.tile().querySelector('.l').textContent.endsWith(' · ' + word), x.tile().querySelector('.l').textContent); assert.equal(x.tile().getAttribute('aria-haspopup'), 'dialog');
    await x.press(); assert.equal(x.asks(), false); assert.deepEqual(x.opened, [e], `${e} ${state}`); assert.deepEqual(x.calls, []);
  }
});
test('the quick card: without a code the question comes before the call, both ways', async () => {
  for (const [e, state, a, service, asks] of [['lock.a', 'unlocked', {}, 'lock', true], ['lock.a', 'locked', {}, 'unlock', true], ['alarm_control_panel.x', 'disarmed', DISARM_ONLY, 'alarm_arm_away', true], ['alarm_control_panel.x', 'disarmed', NONE, 'alarm_arm_away', true], ...STATES.slice(1).map((s) => ['alarm_control_panel.x', s, NONE, 'alarm_disarm', true]), ['cover.g', 'closed', {}, 'open_cover', true], ['cover.g', 'open', {}, 'close_cover', true], ['cover.b', 'open', { device_class: 'blind' }, 'close_cover', false], ['cover.b', 'closed', { device_class: 'blind' }, 'open_cover', true]]) {
    const x = await card(e, state, a); assert.doesNotMatch(x.tile().textContent, /with code/); assert.equal(x.tile().getAttribute('aria-haspopup'), null); await x.press(); assert.equal(x.asks(), asks, `${e} ${state}`); if (asks) { assert.deepEqual(x.calls, []); await x.yes(); }
    assert.deepEqual(x.calls.map((c) => c.slice(0, 3)), [[e.split('.')[0], service, { entity_id: e }]]); assert.deepEqual(x.opened, []); noCode(x.calls);
  }
});
test('the quick card: a code that is wanted by the time of the answer opens Home Assistant', async () => {
  const x = await card('lock.a', 'locked', {}); await x.press(); assert.equal(x.asks(), true); x.k._h = { ...x.h, states: { 'lock.a': { ...x.h.states['lock.a'], attributes: CODE } } }; await x.yes(); assert.deepEqual(x.opened, ['lock.a']); assert.deepEqual(x.calls, []);
});
test('an action that is not direct shows Home Assistant as before', async () => { const x = await card('lock.a', 'unlocked', CODE, { direct: false }); assert.doesNotMatch(x.tile().textContent, /with code/); await x.press(); assert.deepEqual(x.opened, ['lock.a']); assert.ok(Q.actionMode(x.h, 'lock.a').show); });

// ---------- a yes is an answer to the question that was asked (G-001, G-002, G-014) ----------
const WORDS = [['lock.a', 'locked', 'Unlock The thing?', 'unlock', 'unlocked'], ['lock.a', 'unlocked', 'Lock The thing?', 'lock', 'locked'], ['cover.g', 'closed', 'Open The thing?', 'open_cover', 'open'], ['cover.g', 'open', 'Close The thing? Check that the way is clear.', 'close_cover', 'closed'], ['cover.g', 'open', 'Close The thing? Check that the way is clear.', 'close_cover', 'opening'],
  ['alarm_control_panel.x', 'disarmed', 'Arm The thing?', 'alarm_arm_away', 'armed_away'], ['alarm_control_panel.x', 'armed_away', 'Disarm The thing?', 'alarm_disarm', 'disarmed']];
test('the quick card says what it will do, both ways, and does that', async () => {
  for (const [e, state, words, service] of WORDS) for (const more of [{}, { confirm: true }, { confirm: false }]) {
    const x = await card(e, state, {}, more); await x.press(); assert.equal(x.asks(), true, `${e} ${state} ${JSON.stringify(more)}: asked, whatever the card says`); assert.equal(x.k._pend.q, words); assert.deepEqual(x.calls, []); await x.yes(); assert.deepEqual(x.calls.map((c) => c.slice(0, 2)), [[e.split('.')[0], service]]);
  }
});
test('something changes while the question stands: a yes sends nothing, also before the page has been drawn again', async () => {
  for (const [e, state, , , then] of WORDS) for (const drawn of [true, false]) {
    const x = await card(e, state, {}), next = { ...x.h, states: { [e]: { ...x.h.states[e], state: then } } }; await x.press(); assert.equal(x.asks(), true);
    if (drawn) { x.k.hass = next; await ticks(5); } else x.k._h = next;
    await x.yes(); assert.deepEqual(x.calls, [], `${e}: ${state} -> ${then}`); assert.equal(x.asks(), false);
    x.k._act({ entity: e, direct: true }, {}, 'The thing', true, undefined, 'unlock_everything'); x.k._act({ entity: e, direct: true, confirm: false }, {}, 'The thing', false); await ticks(3); assert.deepEqual(x.calls, [], 'the last gate');
  }
});
test('a blind that is told not to ask does not, a gate always does', async () => {
  const b = await card('cover.b', 'closed', { device_class: 'blind' }, { confirm: false }); await b.press(); assert.equal(b.asks(), false); assert.deepEqual(b.calls.map((c) => c[1]), ['open_cover']);
  const g = await card('cover.g', 'closed', { device_class: 'garage' }, { confirm: false }); await g.press(); assert.equal(g.asks(), true); assert.deepEqual(g.calls, []);
});
