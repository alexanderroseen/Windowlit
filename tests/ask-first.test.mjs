import test from 'node:test';
import assert from 'node:assert/strict';
// "Switch off Freezer?": the same question in the 3D card, the quick card and the dashboard, before what does harm when it is off (assignment 117).
const { El, home, kinds, body } = await import('./dashboard-page.mjs');
const F = '../custom_components/windowlit/www/windowlit/fn/', A = await import(F + 'ask-first.js'), { Control } = await import(F + 'control.js'), RM = await import(F + 'dashboard-rooms.js'), { LightList } = await import(F + 'dashboard-lighting.js');
delete kinds['windowlit-quick-card']; await import(F + 'quick-card.js'); const Card = kinds['windowlit-quick-card'];
// what the small page lacks: styles read back, the first element, and :not() in a selector
Object.defineProperty(Object.prototype, 'getPropertyValue', { value(k) { return (this.v || {})[k] || ''; }, configurable: true }); Object.defineProperty(El.prototype, 'firstElementChild', { configurable: true, get() { return this.childNodes.find((c) => c.nodeType === 1) || null; } });
El.prototype.insertAdjacentHTML ??= function (w, html) { const e = document.createElement('div'); e.innerHTML = html; for (const c of [...e.childNodes]) this.appendChild(c); }; El.prototype.clientHeight = 500;
const fits = El.prototype.fits; El.prototype.fits = function (sel) { return sel.split(',').some((q) => { const no = /:not\((.+)\)$/.exec(q); return fits.call(this, no ? q.slice(0, no.index) : q) && !(no && fits.call(this, no[1])); }); };
window.CSS ??= { escape: (s) => s }; globalThis.getComputedStyle ??= () => ({ fontSize: '16px' });
const wait = (ms = 5) => new Promise((r) => setTimeout(r, ms)); test.after(() => body.replaceChildren());

const THINGS = { 'switch.plug_1': 'Freezer', 'switch.plug_2': 'Frys', 'switch.plug_3': 'Router', 'switch.plug_4': 'Christmas star', 'input_boolean.guests': 'Guests', 'fan.hall': 'Ventilation', 'light.k': 'Freezer lamp', 'light.k2': 'Ceiling' };
const ASKED = ['switch.plug_1', 'switch.plug_2', 'switch.plug_3', 'fan.hall'];
/** saved: what is stored under "Ask first"; null = it cannot be read, undefined = nothing stored. */
function hass(state = 'on', saved, over = {}) {
  const h = home(Object.fromEntries(Object.entries(THINGS).map(([e, n]) => [e, [state, { friendly_name: n, supported_color_modes: ['onoff'] }]])), { areas: { k: { area_id: 'k', name: 'Kitchen' } }, entities: Object.fromEntries(Object.keys(THINGS).map((e) => [e, { entity_id: e, area_id: 'k' }])) });
  const c = { sent: 0, addEventListener() {}, removeEventListener() {}, subscribeMessage: async (cb, m) => { if (m.key !== 'sg_fraga_forst') return () => {}; c.sent++; if (saved === null) throw Object.assign(new Error('no'), { code: 'unauthorized' }); c.tell = (v) => cb({ exists: true, value: v }); c.tell(saved || {}); return () => {}; } };
  h.connection = c; h.callWS = async (m) => (/read/.test(m.type) ? { exists: false, value: null } : null); return Object.assign(h, over);
}
const change = (h, e, state) => { const n = { ...h, states: { ...h.states, [e]: { ...h.states[e], state } } }; n.calls = h.calls; return n; };
const threeD = (h, saved) => Object.assign(Object.create(Control.prototype), { k: { _hass: h, _data: {}, _name: (e) => h.states[e].attributes.friendly_name, _stat: (e) => h.states[e], _common: { ask: saved || {} } } });
const warm = async (h) => { await A.ready(h); return h; };

test('the rule: what does harm when it is off is asked about, an ordinary plug and a lamp are not', async () => {
  const h = await warm(hass()); assert.deepEqual(A.risky(h, Object.keys(THINGS)), ASKED); assert.deepEqual(A.risky(hass('off'), Object.keys(THINGS)), [], 'nothing that is off already');
  assert.equal(A.question(h, ['switch.plug_1']).q, 'Switch off Freezer?'); assert.equal(A.question(h, ['light.k2']).q, 'Turn off Ceiling?'); assert.deepEqual(A.risky(h, ['switch.plug_4'], 'Freezer'), ['switch.plug_4'], 'what the button calls it counts too');
});
test('the choice goes before the name, also when it is made while the card is open; one that cannot be read leaves the name to decide', async () => {
  const saved = { 'switch.plug_1': false, 'switch.plug_4': true, 'light.k2': true }, h = await warm(hass('on', saved)), after = ['switch.plug_2', 'switch.plug_3', 'switch.plug_4', 'fan.hall', 'light.k2'];
  assert.deepEqual(A.risky(h, Object.keys(THINGS)), after); assert.equal(h.connection.sent, 1, 'asked for once'); h.connection.tell({}); assert.deepEqual(A.risky(h, Object.keys(THINGS)), ASKED);
  assert.deepEqual(A.risky(await warm(hass('on', null)), Object.keys(THINGS)), ASKED); assert.deepEqual(A.risky(hass('on', undefined, { connection: undefined }), Object.keys(THINGS)), ASKED);
});
test('the 3D card and the quick card answer the same for the same name', async () => {
  const names = ['Freezer', 'Frys', 'Gefrierschrank', 'Kühltruhe', 'Congélateur', 'Router', 'Reititin', 'Aquarium', 'Ventilation', 'Pumpkin', 'Decoration', 'Kylpyhuone', 'Christmas star', 'Coffee', 'Server', 'Servering', 'CPAP', 'Boiler', 'Boiler room', 'Hot water']; let yes = 0;
  for (const saved of [undefined, true, false]) {
    const all = ['switch', 'light', 'fan', 'input_boolean', 'humidifier'].flatMap((d) => names.map((n, i) => [`${d}.thing_${i}`, n])), k = saved === undefined ? {} : Object.fromEntries(all.map(([e]) => [e, saved]));
    const h = await warm(Object.assign(hass('on', k), { states: Object.fromEntries(all.map(([e, n]) => [e, { entity_id: e, state: 'on', attributes: { friendly_name: n } }])) }));
    for (const [e, n] of all) { const three = threeD(h, k).askFirst(e, false); assert.equal(A.risky(h, [e]).length > 0, three, `${e} ${n} ${saved}`); yes += three; }
  }
  assert.ok(yes > 100 && yes < 300, String(yes)); const on = threeD(hass(), { 'switch.plug_4': true }); assert.equal(on.askFirst('switch.plug_4', true), true, 'as before: a choice made in the 3D card also asks there before it is switched on'); assert.equal(on.askFirst('switch.plug_1', true), false);
});

// ---------- the quick card ----------
const DATA = { format: 2, fitted: true, section: 1, modelRef: null, image: { width: 4, height: 3 }, room: [{ id: 'kitchen', nameLabel: 'Kitchen', area_id: 'k', light: ['light.k', 'light.k2'], lamps: [{ entity: 'light.k', xy: [0.5, 0.5] }], mask: null, area: [[0.1, 0.1], [0.9, 0.1], [0.9, 0.9], [0.1, 0.9]], poly: [[0.1, 0.1], [0.9, 0.1], [0.9, 0.9], [0.1, 0.9]], box: [0.1, 0.1, 0.9, 0.9], middle: [0.5, 0.5], surface: 0.64 }] };
let turn = 0;
async function draw(h, conf = {}) {
  body.replaceChildren(); globalThis.fetch = async (u) => ({ ok: /-rooms\.json/.test(String(u)) && !/portrait/.test(String(u)), json: async () => structuredClone(DATA) });
  const k = Object.assign(new Card(), { tag: 'quick' }); k.setConfig({ type: 'x', model: `/ask${++turn}/house.json`, actions: ['switch.plug_1', 'switch.plug_4', 'light.k'], image: { view: 'section', photo: 'photo', room_sheet: 'picture' }, ...conf });
  body.append(k); k.hass = h; clearInterval(k._tick); for (let i = 0; i < 4; i++) { await wait(); k._about(); } for (const f of [...(k.shadowRoot.on.pointerdown || [])]) f({ target: body }); await wait(30); return k;
}
const $ = (k, s) => k.shadowRoot.querySelector(s), focus = (k) => k.shadowRoot.activeElement?.dataset || {}, press = (k, s) => { const b = $(k, s); assert.ok(b, s); b.focus(); k._click({ target: b }); }, escape = (k) => { const ev = { key: 'Escape', target: k.shadowRoot.activeElement, preventDefault() {} }; for (const f of [...(k.shadowRoot.on.keydown || [])]) f(ev); };
const tile = (i) => `[data-f="ac${i}"]`, end = (k) => { clearTimeout(k._replyT); clearTimeout(k._kvT); clearTimeout(k._msgT); };

test('a quick action: Freezer asks with Cancel in focus, No sends nothing and gives focus back, Yes sends one turn_off', async () => {
  const h = hass(), k = await draw(h); press(k, tile(0)); assert.equal(h.calls.length, 0); assert.match($(k, '.bekrafta').textContent, /^Switch off Freezer\? Is usually on, or is set to ask first\.Switch offCancel$/); assert.equal(focus(k).f, 'ok0');
  press(k, '[data-f="ok0"]'); assert.equal(h.calls.length, 0); assert.equal($(k, '.bekrafta').textContent, ''); assert.equal(focus(k).f, 'ac0');
  press(k, tile(0)); escape(k); assert.equal(h.calls.length, 0); assert.equal(k._pend, null); assert.equal(focus(k).f, 'ac0');
  press(k, tile(0)); press(k, '[data-f="ok1"]'); assert.deepEqual(h.calls, [['homeassistant', 'turn_off', { entity_id: 'switch.plug_1' }]]); assert.equal(focus(k).f, 'ac0'); end(k);
});
test('a quick action: an ordinary plug and a lamp go out at once, and nothing is asked when Freezer is switched on', async () => {
  const h = hass(), k = await draw(h); press(k, tile(1)); assert.deepEqual(h.calls.at(-1), ['homeassistant', 'turn_off', { entity_id: 'switch.plug_4' }]); k._over = null; press(k, tile(2)); assert.deepEqual(h.calls.at(-1), ['light', 'turn_off', { entity_id: 'light.k' }]); end(k);
  const o = hass('off'), l = await draw(o); press(l, tile(0)); assert.deepEqual(o.calls, [['homeassistant', 'turn_on', { entity_id: 'switch.plug_1' }]]); assert.equal(l._pend || null, null);
  l.hass = change(o, 'switch.plug_1', 'on'); assert.ok($(l, '.angra')); press(l, '.angra'); assert.equal(o.calls.length, 1, 'Undo would switch it off: it asks'); assert.equal(focus(l).f, 'ok0'); end(l);
});
test('a quick action: the choice on and off', async () => {
  const h = hass('on', { 'switch.plug_1': false, 'switch.plug_4': true }), k = await draw(h); press(k, tile(0)); assert.equal(h.calls.length, 1); k._over = null; press(k, tile(1)); assert.equal(h.calls.length, 1); assert.match($(k, '.bekrafta').textContent, /Christmas star/); end(k);
});
test('a question about something that has gone out by itself disappears, and focus returns', async () => {
  const h = hass(), k = await draw(h); press(k, tile(0)); k.hass = change(h, 'switch.plug_1', 'off'); assert.equal(k._pend, null); assert.equal($(k, '.bekrafta').textContent, ''); assert.equal(focus(k).f, 'ac0'); end(k);
  const s = await draw(h); s._open({ id: 'kitchen' }); s._sheetAct('sw', { e: 'switch.plug_2' }); assert.ok($(s, '.ark .fr')); s.hass = change(h, 'switch.plug_2', 'unavailable'); assert.equal($(s, '.ark .fr'), null); assert.equal(h.calls.length, 0); end(s);
});
test('a card without quick actions has nowhere to ask: the dialog of Home Assistant opens and nothing is sent', async () => {
  const h = hass('on', { 'light.k': true }), k = await draw(h, { actions: [] }), more = []; k._more = (e) => more.push(e); k._lampAct('light.k'); assert.deepEqual(more, ['light.k']); assert.equal(h.calls.length, 0); assert.equal(k._pend, null); end(k);
});
test('the room sheet: Frys and Router ask, Escape is No and leaves the sheet open, Yes sends; an ordinary plug goes out at once', async () => {
  const h = hass(), k = await draw(h); k._open({ id: 'kitchen' }); const sw = (e) => `.ark [data-sheet=sw][data-e="${e}"]`; assert.ok($(k, sw('switch.plug_2')), 'the plug is in the sheet');
  press(k, sw('switch.plug_2')); assert.equal(h.calls.length, 0); assert.match($(k, '.ark .fr').textContent, /^Switch off Frys\?.*Switch offCancel$/); assert.equal(focus(k).sheet, 'qno');
  escape(k); assert.equal($(k, '.ark .fr'), null); assert.equal($(k, '.ark').hidden, false); assert.equal(focus(k).e, 'switch.plug_2'); assert.equal(h.calls.length, 0);
  press(k, sw('switch.plug_3')); press(k, '[data-sheet=qyes]'); assert.deepEqual(h.calls, [['switch', 'turn_off', { entity_id: 'switch.plug_3' }]]); assert.equal(focus(k).e, 'switch.plug_3');
  press(k, sw('switch.plug_4')); assert.deepEqual(h.calls.at(-1), ['switch', 'turn_off', { entity_id: 'switch.plug_4' }]); escape(k); assert.equal($(k, '.ark').hidden, true, 'without a question Escape closes the sheet'); end(k);
  const o = hass('off'), l = await draw(o); l._open({ id: 'kitchen' }); press(l, sw('switch.plug_2')); assert.deepEqual(o.calls, [['switch', 'turn_on', { entity_id: 'switch.plug_2' }]]); end(l);
});
test('the room and all lamps: only a lamp that is set to ask is asked about, and No leaves every lamp lit', async () => {
  const h = hass('on', { 'light.k': true }), k = await draw(h); k._open({ id: 'kitchen' }); press(k, '.ark [data-sheet=toggle]'); assert.equal(h.calls.length, 0); assert.match($(k, '.ark .fr').textContent, /Turn off Freezer lamp\?/);
  press(k, '[data-sheet=qno]'); assert.equal(h.calls.length, 0); press(k, '.ark [data-sheet=toggle]'); press(k, '[data-sheet=qyes]'); assert.deepEqual(h.calls, [['light', 'turn_off', { entity_id: ['light.k', 'light.k2'] }]]);
  k._lampAct('light.k2'); assert.equal(h.calls.at(-1)[2].entity_id, 'light.k2'); k._lampAct('light.k'); assert.equal(h.calls.length, 2); assert.equal(focus(k).sheet, 'qno'); press(k, '[data-sheet=qyes]'); assert.deepEqual(h.calls.at(-1), ['light', 'turn_off', { entity_id: 'light.k' }]);
  k._sheetAct('close'); k._allOff(); assert.equal(h.calls.length, 3); k._answer(true); assert.equal(h.calls.length, 4); await wait(); end(k);
  const n = hass(), l = await draw(n); l._open({ id: 'kitchen' }); press(l, '.ark [data-sheet=toggle]'); assert.equal(n.calls.length, 1, 'without a choice a room of lamps goes out at once, whatever they are called'); end(l);
});

test('the first press waits for the choices, and without the rule no plug goes out', async () => {
  const src = (await import('node:fs')).readFileSync(new URL(F + 'quick-card.js', import.meta.url), 'utf8'); assert.doesNotMatch(src, /^import .*ask-first/m, 'nobody fetches the words by only looking'); assert.match(src, /\(\) => \{ const e = ents\.find\(\(x\) => dom\(x\) !== "light"\); return e \? this\._more\(e\) : go\(\); \}/);
  const h = hass('on', { 'switch.plug_4': true }), late = h.connection.subscribeMessage; h.connection.subscribeMessage = async (...a) => { await wait(60); return late(...a); };
  assert.deepEqual(A.risky(h, ['switch.plug_4']), []); await A.ready(h); assert.deepEqual(A.risky(h, ['switch.plug_4']), ['switch.plug_4']);
});

// ---------- the dashboard ----------
const ROOM = [{ id: 'kitchen', nameLabel: 'Kitchen', lights: ['light.k2', 'switch.plug_1'], area_id: 'k', lamps: [], box: null }];
for (const [name, List] of [['the Rooms tab', RM.RoomList], ['the Lighting tab', LightList]]) test(`${name}: a room with a Freezer among its lamps asks, for the room and for everything, and is lit without a question`, async () => {
  const o = { h: await warm(hass()), said: [] }, S = new List({ hass: () => o.h, lost: () => false, say: (text, undo) => o.said.push({ text, undo }), redraw() {}, rooms: () => null }); S.read(o.h, ROOM);
  for (const go of [() => S.toggle('kitchen'), () => S.allOff()]) {
    o.h.calls.length = 0; go(); assert.equal(o.h.calls.length, 0); const q = o.said.at(-1); assert.match(q.text, /^Switch off Freezer\?/); assert.equal(q.undo.label, 'Switch off'); assert.equal(S.pending.size, 0);
    q.undo.run(); await wait(); assert.equal(o.h.calls.length, 1); assert.deepEqual(o.h.calls[0].slice(0, 2), ['homeassistant', 'turn_off']); S.settle('kitchen'); S.leave();
  }
  o.h.calls.length = 0; S.toggle('kitchen'); const q = o.said.at(-1); o.h = change(o.h, 'switch.plug_1', 'off'); S.read(o.h, ROOM); await wait(RM.LOOK_MS + 60); assert.equal(o.said.at(-1).text, '', 'the question goes away'); q.undo.run(); assert.equal(o.h.calls.length, 0, 'and its button does nothing');
  o.h = await warm(hass('off')); S.read(o.h, ROOM); S.toggle('kitchen'); await wait(); assert.equal(o.h.calls[0][1], 'turn_on'); S.closed(); S.settle('kitchen'); S.leave(); S.clear?.();
});
