import test from 'node:test';
import assert from 'node:assert/strict';

// Home Assistant goes away, answers with errors or takes back the administrator's right while the 3D card is running.
const elements = {}, store = {};
globalThis.self ??= globalThis;
globalThis.window ??= globalThis;
globalThis.location ??= new URL('http://localhost/');
globalThis.HTMLElement ??= class {};
globalThis.customElements ??= { get: (n) => elements[n], define: (n, t) => { elements[n] = t; } };
globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
globalThis.screen ??= { width: 1280, height: 800 };
globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {} });
const W = '../custom_components/windowlit/www/windowlit/';
await import(W + 'windowlit-card.js');
const Card = elements['windowlit-card'].prototype;
const { Control, REPLY_MS } = await import(W + 'fn/control.js');
const { Features } = await import(W + 'functions.js');
const { statusMode } = await import(W + 'fn/ui/statusrad.js');
const { info } = await import(W + 'fn/datadir.js');
const { read, write } = await import(W + 'fn/ha-storage.js');
const { readScene, sceneIds } = await import(W + 'fn/scene-preview.js');

const wait = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const states = () => ({ 'light.a': { state: 'off', attributes: {} }, 'light.b': { state: 'on', attributes: { brightness: 100 } }, 'lock.a': { state: 'locked', attributes: {} } });
const quiet = (t) => { for (const n of ['warn', 'error']) t.mock.method(console, n, () => {}); };

test('losing the connection redraws the status, although no light has changed', () => {
  const k = { _data: { entityList: {} }, _entities: () => ['light.a', 'light.b'], _hass: { states: states(), connected: true } };
  const on = Card._signatur.call(k);
  k._hass = { ...k._hass, connected: false };
  const off = Card._signatur.call(k);
  assert.notEqual(on, off);
  assert.deepEqual(statusMode({ _data: {} }, k._hass, 0), []);
  k._hass = { ...k._hass, connected: true };
  assert.equal(Card._signatur.call(k), on);
});

function control(callService, extra = {}) {
  const said = [], k = { _hass: { states: states(), connected: true, callService, ...extra }, isConnected: true, _name: (e) => e, _stat(e) { return this._hass.states[e]; }, profileAllows: () => true, getAttribute: () => null, _moreInfo() {} };
  const S = (k._control = new Control(k));
  Object.defineProperty(k, 'hass', { set(h) { this._hass = S.over(h); } });
  k._hassLive = k._hass;
  S.receipt = (txt, o = {}) => said.push([txt, !!o.error]);
  return { k, S, said };
}

test('a light that answers with an error goes back to its real state and says so', async (t) => {
  quiet(t);
  const { k, S, said } = control(async () => { throw Object.assign(new Error('boom'), { code: 'home_assistant_error' }); });
  await S.toggle('light.a', { receipt: true });
  assert.equal(k._stat('light.a').state, 'off');
  assert.equal(S.waiting.size, 0);
  assert.match(said.at(-1)[0], /^light\.a could not be controlled: boom\.$/); assert.equal(said.at(-1)[1], true);
});

test('a light that is never confirmed goes back when the time is up', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { k, S, said } = control(async () => {});
  await S.toggle('light.a', { receipt: true });
  assert.equal(k._stat('light.a').state, 'on');   // shown at once
  t.mock.timers.tick(REPLY_MS + 1);
  assert.equal(k._stat('light.a').state, 'off');
  assert.equal(said.at(-1)[1], true);
});

test('nothing is sent and nothing is said to be lit while the connection is gone', async () => {
  let calls = 0;
  const { k, S, said } = control(async () => { calls++; });
  k._hass = k._hassLive = { ...k._hass, connected: false };
  assert.equal(await S.toggle('light.a', { receipt: true }), false);
  assert.equal(await S.service('scene', 'turn_on', 'scene.never'), false);
  assert.equal(calls, 0);
  assert.equal(S.waiting.size, 0);
  assert.ok(said.length && said.every(([txt, error]) => error && /Connection lost/.test(txt)), JSON.stringify(said));
});

test('a scene that has never been run can be shown; a missing one says why', async (t) => {
  quiet(t);
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-01-05T00:00Z') });
  const old = '2026-01-01T00:00:00Z', h = { connected: true, config: { state: 'RUNNING' }, states: { 'scene.never': { state: 'unknown', last_changed: old, attributes: { id: '17', entity_id: ['light.a'] } }, 'light.a': { state: 'off', last_changed: old, attributes: {} } } };
  h.callApi = async () => ({ entities: { 'light.a': { state: 'on', brightness: 80 } } });
  assert.deepEqual(await readScene(h, 'scene.never', true), { entities: { 'light.a': { state: 'on', brightness: 80 } } });
  assert.deepEqual([...sceneIds(h)], ['17']);
  assert.equal((await readScene(h, 'scene.never', false)).why, 'admin');
  h.callApi = async () => { throw { status_code: 403 }; };
  assert.equal((await readScene(h, 'scene.never', true)).why, 'admin');
  h.callApi = async () => { throw new Error('offline'); };
  assert.equal((await readScene(h, 'scene.never', true)).why, 'error');
  assert.equal((await readScene(h, 'scene.gone', true)).why, 'closed');
  assert.equal(sceneIds({ ...h, connected: false }), null);   // no saved scene is thrown away while disconnected
  const { S } = control(async () => {}, { states: h.states });
  assert.equal(S.blocked('scene.never'), false);
});

test('the data area is asked for again after a lost connection, but not when the integration is missing', async () => {
  let calls = 0, answer = () => Promise.reject(3);   // ERR_CONNECTION_LOST in Home Assistant's own library
  const h = { connection: {}, callWS: () => { calls++; return answer(); } };
  assert.equal(await info(h), null);
  answer = async () => ({ url: '/windowlit_data/', files: { 'house.json': 1 } });
  assert.equal((await info(h)).files['house.json'], 1);
  assert.equal(calls, 2);
  const none = { connection: {}, callWS: () => { calls++; return Promise.reject({ code: 'unknown_command' }); } };
  await info(none); await info(none);
  assert.equal(calls, 3);
});

for (const [form, lost] of [['a number', 3], ['the library form', { type: 'result', success: false, error: { code: 3, message: 'Connection lost' } }], ['an object', { code: 1 }]]) test('storage read during a short break is not read or saved in the wrong place afterwards: ' + form, async () => {
  let gone = true; const asked = [];
  const h = { connection: {}, callWS: async (m) => { asked.push(m.type); if (gone) throw lost; return m.type === 'windowlit/read' ? { exists: true, value: { v: 7 } } : {}; } };
  await assert.rejects(read(h, 'sg_planritning'));
  await assert.rejects(write(h, 'sg_planritning', { v: 8 }));
  gone = false;
  assert.deepEqual(await read(h, 'sg_planritning'), { v: 7 });
  await write(h, 'sg_planritning', { v: 8 });
  assert.equal(asked.filter((x) => x.startsWith('frontend/')).length, 0, asked.join());
  assert.equal(asked.at(-1), 'windowlit/write');
});

test('a drawn home is never replaced by the example home because the drawing could not be read', async (t) => {
  quiet(t);
  let fetched = 0; const real = globalThis.fetch; globalThis.fetch = async () => { fetched++; return { ok: false, status: 500 }; };
  try {
    const k = Object.create(Card); Object.assign(k, { _hass: { states: {}, connected: true }, _withoutHouse: 1, _errorLog: [], shadowRoot: null, _nameRead: async () => {}, _readOut: async () => { throw 3; } });
    await assert.rejects(k._modelRefChoice(null), (e) => e === 3);
    assert.equal(fetched, 0);
  } finally { globalThis.fetch = real; }
});

function starting() {
  const said = [], k = Object.create(Card);
  Object.assign(k, { _config: { quality: 'low' }, said, starts: 0, _message(t) { said.push(t); }, _entHass() {}, shadowRoot: null });
  Object.defineProperty(k, 'isConnected', { value: true });
  Object.defineProperty(k, 'setAttribute', { value() {} }); Object.defineProperty(k, 'getAttribute', { value: () => 'en' });
  k._start = async function () { this.starts++; };
  return k;
}

test('a house that could not be loaded is tried again when Home Assistant is back, without anybody touching the panel', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'] });
  const k = starting();
  k._loadFailed();
  assert.match(k.said.at(-1), /Could not load the house model/);
  t.mock.timers.tick(14e3); assert.equal(k.starts, 0);
  t.mock.timers.tick(2e3); assert.equal(k.starts, 1);
  k._loadFailed(); t.mock.timers.tick(16e3); assert.equal(k.starts, 1, 'the second wait is longer');
  t.mock.timers.tick(20e3); assert.equal(k.starts, 2);
  for (let i = 0; i < 20; i++) { k._loadFailed(); t.mock.timers.tick(5 * 60e3 + 1); }
  assert.equal(k.starts, 22, 'never rarer than every five minutes');
  k._loadFailed(); k._running = true; t.mock.timers.tick(10 * 60e3); assert.equal(k.starts, 22, 'not when it already runs');
});

test('Home Assistant back after a failed load: the house is fetched at once', () => {
  const k = starting(); k._loadFailed();
  const set = Object.getOwnPropertyDescriptor(Card, 'hass').set, h = { states: {}, connected: false, language: 'en' };
  set.call(k, h); assert.equal(k.starts, 0);
  set.call(k, { ...h, connected: true }); assert.equal(k.starts, 1);
  set.call(k, { ...h, connected: true }); assert.equal(k.starts, 1);
  clearTimeout(k._loadT);
});

const feature = (over = {}) => {
  const tools = [], log = [], card = { _scen: {}, _data: {}, _config: {}, _hass: { states: {}, connected: true, user: { is_admin: true } }, isAdmin() { return !!this._hass.user?.is_admin; }, _message: (x) => log.push(x),
    _mode: { activeOnes: () => tools, unsaved: (v) => !!v.dirty, closeOne: (v) => { tools.splice(tools.indexOf(v), 1); log.push('closed ' + v.id); } } };
  const F = new Features(card); F.sysLib = { shows: () => true }; F.sys = {};
  F._startUp = async (id) => { F.activeOnes.set(id, { stop: () => log.push('stopped ' + id) }); };
  return { F, card, tools, log, ...over };
};

test('when the administrator right is taken away the tools close at once and admin features stop', async () => {
  const { F, card, tools, log } = feature();
  await F.apply(); F.update(card._hass);
  const admin = ['designer', 'network', 'sensors'].filter((id) => F.activeOnes.has(id)); assert.ok(admin.length, 'some administrator feature runs');
  tools.push({ id: 'placera-lampor' });
  card._hass = { ...card._hass, user: { is_admin: false } };
  F.update(card._hass); await wait();
  assert.deepEqual(tools, []);
  for (const id of admin) assert.equal(F.activeOnes.has(id), false, id);
  assert.equal(log.filter((x) => x === 'closed placera-lampor').length, 1);
});

test('a drawing that is not saved stays open when the right is taken away, until it is closed', async () => {
  const { F, card, tools, log } = feature();
  await F.apply(); F.update(card._hass);
  const drawing = { id: 'designer', dirty: true }; tools.push(drawing);
  card._hass = { ...card._hass, user: { is_admin: false } };
  F.update(card._hass); await F.apply(); await wait();
  assert.deepEqual(tools, [drawing]); assert.equal(F.activeOnes.has('designer'), true);
  F.update(card._hass); F.update(card._hass);
  assert.equal(log.filter((x) => /administrator/i.test(x)).length, 1, 'said once');
  drawing.dirty = false; F.update(card._hass); await wait();
  assert.deepEqual(tools, []); assert.equal(F.activeOnes.has('designer'), false);
});

test('a feature whose file could not be fetched is tried again when the connection is back', async () => {
  const { F, card } = feature();
  await F.apply(); F.update(card._hass);
  const id = [...F.activeOnes.keys()][0]; F.activeOnes.delete(id); F.error.add(id);
  F.update(card._hass); await wait(); assert.equal(F.activeOnes.has(id), false);
  F.update({ ...card._hass, connected: false }); await wait(); assert.equal(F.activeOnes.has(id), false);
  F.update(card._hass); await wait(); assert.equal(F.activeOnes.has(id), true);
});

test('3D graphics that never come back are started again; graphics that do come back are left alone', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const made = () => {
    const k = Object.create(Card), on = {}, started = [];
    Object.defineProperty(k, 'isConnected', { value: true });
    Object.assign(k, { _canvas: { addEventListener: (n, f) => { (on[n] ||= []).push(f); }, removeEventListener() {} }, _frame_el: {}, _size() {}, _drawNow() {}, _lat: (f, a) => started.push(a), _stop() { started.push('stop'); } });
    k._listen(); return { on, started, fire: (n) => { for (const f of on[n]) f({ preventDefault() {} }); } };
  };
  const doc = globalThis.document, keep = { RO: globalThis.ResizeObserver, IO: globalThis.IntersectionObserver, add: globalThis.addEventListener };
  globalThis.document = { hidden: false, addEventListener() {} }; globalThis.addEventListener = () => {};
  globalThis.ResizeObserver = globalThis.IntersectionObserver = class { observe() {} };
  try {
    const a = made(); a.fire('webglcontextlost'); t.mock.timers.tick(5000); a.fire('webglcontextrestored'); t.mock.timers.tick(60e3); assert.deepEqual(a.started, []);
    const b = made(); b.fire('webglcontextlost'); t.mock.timers.tick(10e3); assert.deepEqual(b.started, ['stop', 'glError']);
    const c = made(); globalThis.document.hidden = true; c.fire('webglcontextlost'); t.mock.timers.tick(60e3); assert.deepEqual(c.started, []);
    globalThis.document.hidden = false; t.mock.timers.tick(10e3); assert.deepEqual(c.started, ['stop', 'glError'], 'waits until somebody looks');
  } finally { globalThis.document = doc; globalThis.ResizeObserver = keep.RO; globalThis.IntersectionObserver = keep.IO; globalThis.addEventListener = keep.add; }
});

test('the overview does not say that everything looks good while the connection is gone', async () => {
  const ok = (await import(W + 'fn/all-ok.js')).default, seen = (h) => {
    const indoor = { innerHTML: '', querySelector: () => null, contains: () => false }, o = Object.assign(Object.create(ok), { k: { isAdmin: () => false, shadowRoot: { activeElement: null, querySelector: () => null } }, h, poster: [], hiddenOnes: [], give: { tot: 3, responding: 3 }, indoor, rad: { classList: { toggle() {} }, querySelector: () => null } });
    o.draw(); return indoor.innerHTML; };
  assert.match(seen({ states: {}, connected: true }), /Everything looks good/);
  assert.doesNotMatch(seen({ states: {}, connected: false }), /Everything looks good/);
  assert.match(seen({ states: {}, connected: false }), /Connection lost/);
});
