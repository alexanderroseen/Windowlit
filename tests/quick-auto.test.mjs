import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.self ??= globalThis;
globalThis.document ??= { hidden: false, documentElement: {}, querySelector: () => null, addEventListener() {} };
const P = '../custom_components/windowlit/www/windowlit/fn/';
const A = await import(P + 'quick-auto.js'), F = await import(P + 'quick-files.js');

const SETS = [['house', 'landscape'], ['house', 'portrait'], ['plan', 'landscape'], ['plan', 'portrait'], ['plot', 'landscape']];
const copy = (v) => (v == null ? null : JSON.parse(JSON.stringify(v)));
function home() {
  const store = {}, files = new Set(), log = { renders: 0, uploads: 0 };
  let clock = 1e12, failKey = null, failUpload = 0, published = null, onRender = null;
  const H = { store, files, log, now: () => clock, pass: (ms) => { clock += ms; }, set failKey(v) { failKey = v; }, set failUpload(v) { failUpload = v; }, set published(v) { published = v; }, set onRender(v) { onRender = v; } };
  const render = {
    SETS, published: async () => published,
    renderAll: async (k, o) => {
      log.renders++; if (onRender) await onRender(o);
      if (o.signal?.aborted) throw new DOMException('Cancelled', 'AbortError');
      return SETS.map(([set, orient]) => ({ set, orient, room: { format: 2, created: 'x', modelRef: null, room: [] }, filer: new Map([['a.webp', log.renders], ['b.png', log.renders]]) }));
    },
  };
  const media = {
    loadUp: async (h, folder, blob, name) => { log.uploads++; if (failUpload && log.uploads === failUpload) throw new Error('full'); const id = 'media-source://media_source/local/' + folder + '/' + name; files.add(id); return id; },
    takeAway: async (h, id) => { files.delete(id); },
  };
  H.screen = (o = {}) => {
    const k = {
      _data: { room: [{ id: 'hall', nameLabel: 'Hall', box: [0, 0, 3, 3] }], roomGroups: [{ id: 'hall', room: ['hall'], light: ['light.hall'] }], lamps: [{ entity: 'light.hall', x: 1, y: 2, z: 1 }] },
      _q: 'high', _fn: { display: { type: 'computer' } }, _config: {}, _scen: {}, isConnected: true, isAdmin: () => true, _hass: { states: {} },
      _readOut: async (n) => copy(store[n]),
      _others: async (n, f) => { const v = copy(store[n]) || {}, r = f(v), out = r && 'write' in r ? r.write : v; if (out && n === failKey) { failKey = null; throw new Error('HA is down'); } if (out) store[n] = copy(out); return out || v; },
      ...o,
    };
    const w = A.watch(k, { now: H.now, render, media, settle: 5, noTimer: true, noGuard: true, cover: false, atRest: async () => true, rebuild: async () => { k._scen = {}; } });
    w.touched = 0; return { k, w };
  };
  // everything a resting screen does during a while
  H.rest = async (screens, ticks = 8) => { const out = []; for (let i = 0; i < ticks; i++) { H.pass(A.CALM_MS + 1); out.push(...await Promise.all(screens.map((s) => s.w.tick()))); } return out; };
  H.pictures = () => Object.fromEntries(SETS.map(([s, o]) => [F.setKey(s, o), copy(store[F.setKey(s, o)])]));
  H.whole = () => Object.values(H.pictures()).every((v) => v && Object.values(v.filer).every((f) => files.has(f)));
  return H;
}
const moveLamp = (H, x) => { H.store.sg_lampor_pos = { 'light.hall': { x, y: 2, z: 1 } }; };

test('a moved light gives exactly one job, for section, plan and plot', async () => {
  const H = home(), s = H.screen(); await H.rest([s]);
  assert.equal(H.log.renders, 1); assert.ok(H.whole());
  moveLamp(H, 2); const r = await H.rest([s], 12);
  assert.equal(H.log.renders, 2); assert.equal(r.filter((x) => x === 'done').length, 1);
  for (const key of ['sg_snabbkort_hus', 'sg_snabbkort_hus_portrait', 'sg_snabbkort_plan', 'sg_snabbkort_plan_portrait', 'sg_snabbkort_tomt']) assert.ok(H.store[key], key);
});
test('several changes in a row give one job when they have stopped', async () => {
  const H = home(), s = H.screen(); await H.rest([s]);
  for (const x of [2, 3, 4]) { moveLamp(H, x); await H.rest([s], 1); }
  assert.equal(H.log.renders, 1); await H.rest([s], 8); assert.equal(H.log.renders, 2);
});
test('lit lights, names of devices and moved sensors are not changes; a renamed room is', async () => {
  const H = home(), s = H.screen(); await H.rest([s]); const a = await A.signature(s.k);
  s.k._hass.states['light.hall'] = { state: 'on' }; H.store.sg_enheter_pos = { x: 1 }; H.store.sg_kameror = { c: 1 }; H.store.sg_namn = { 'light.hall': 'Roof' }; H.store.sg_dolda = { 'zb:1': {} };
  assert.equal(await A.signature(s.k), a);
  s.k._fmStorage = { fm_car: { type: 'suvCar', entity: 'device_tracker.car' } }; s.k._meshPerName = { fm_car: [{}] }; assert.notEqual(await A.signature(s.k), a, 'a connected car has a picture of its own: drawn once more'); s.k._fmStorage.fm_car.entity = undefined; assert.equal(await A.signature(s.k), a, 'one that is not connected is part of the house as before'); delete s.k._fmStorage;
  H.store.sg_look = { look: 'graphite', colour: '#3f86c6' }; assert.equal(await A.signature(s.k), a, 'the ordinary colours'); H.store.sg_look = { look: 'glass' }; const glass = await A.signature(s.k); assert.notEqual(glass, a, 'the theme of the home is drawn in pieces'); H.store.sg_look = { look: 'glass', colour: '#aabbcc' }; assert.equal(await A.signature(s.k), glass, 'only the theme counts'); delete H.store.sg_look; assert.equal(await A.signature(s.k), a);
  H.store.sg_namn = { 'rum:hall': 'Entrance' }; assert.notEqual(await A.signature(s.k), a);
});
test('two resting screens do the work once', async () => {
  const H = home(), a = H.screen(), b = H.screen(); await H.rest([a, b], 10);
  assert.equal(H.log.renders, 1); moveLamp(H, 5); await H.rest([a, b], 10); assert.equal(H.log.renders, 2); assert.ok(H.whole());
});
test('a touch while the pictures are drawn keeps the old ones, and the job is done later', async () => {
  const H = home(), s = H.screen(); await H.rest([s]); const before = H.pictures(), files = [...H.files];
  moveLamp(H, 3); H.onRender = () => s.w.touch(); const r = await H.rest([s], 4);
  assert.ok(r.includes('stopped')); assert.deepEqual(H.pictures(), before); assert.deepEqual([...H.files], files);
  assert.equal(H.store[A.JOB_KEY].by, null); assert.deepEqual(H.store[A.JOB_KEY].pending, []);
  H.onRender = null; await H.rest([s], 8); assert.notDeepEqual(H.pictures(), before); assert.ok(H.whole());
});
test('a failed upload leaves nothing behind and is not tried again at once', async () => {
  const H = home(), s = H.screen(); await H.rest([s]); const before = H.pictures(), files = [...H.files].sort();
  moveLamp(H, 3); H.failUpload = H.log.uploads + 4; const r = await H.rest([s], 6);
  assert.ok(r.includes('error')); assert.deepEqual(H.pictures(), before); assert.deepEqual([...H.files].sort(), files); assert.equal(H.log.renders, 2);
  H.pass(2 * 3600e3); await H.rest([s], 6); assert.equal(H.log.renders, 3); assert.ok(H.whole());
});
test('a set that cannot be written puts the earlier sets back', async () => {
  const H = home(), s = H.screen(); await H.rest([s]); const before = H.pictures();
  moveLamp(H, 3); H.failKey = 'sg_snabbkort_plan'; await H.rest([s], 5);
  assert.deepEqual(H.pictures(), before); assert.ok(H.whole());
});
test('a screen that vanished is taken over, and its files are removed', async () => {
  const H = home(), s = H.screen(); await H.rest([s]);
  const lost = 'media-source://media_source/local/sgbild/lost.png'; H.files.add(lost); const used = Object.values(H.store.sg_snabbkort_hus.filer)[0];
  Object.assign(H.store[A.JOB_KEY], { by: 'gone', until: H.now() + 6e5, pending: [lost, used] });
  moveLamp(H, 9); assert.equal((await H.rest([s], 3)).includes('done'), false);
  await H.rest([s], 8); assert.equal(H.log.renders, 2); assert.equal(H.files.has(lost), false); assert.ok(H.whole());
});
test('a job that draws for longer than the claim lasts keeps its claim', async () => {
  const H = home(), s = H.screen(), other = H.screen(); await H.rest([s]); moveLamp(H, 2); let tries = 0;
  H.onRender = async (o) => { if (tries) return; for (let i = 0; i < 10; i++) { H.pass(3 * 60e3); o.step('one more'); await new Promise((ok) => setTimeout(ok, 1)); const j = H.store.sg_snabbkort_jobb; tries++; assert.ok(j.by && j.until > H.now(), `free after ${3 * (i + 1)} minutes`); } };
  const r = await H.rest([s, other], 12); assert.equal(tries, 10); assert.equal(r.filter((x) => x === 'done').length, 1); assert.equal(H.log.renders, 2); assert.ok(H.whole());
  assert.equal(H.store.sg_snabbkort_jobb.by, null);
});

test('old pictures stay for open cards and are removed after a day', async () => {
  const H = home(), s = H.screen(); await H.rest([s]); const old = Object.values(H.store.sg_snabbkort_hus.filer);
  moveLamp(H, 4); await H.rest([s]); assert.ok(old.every((f) => H.files.has(f)));
  H.pass(26 * 3600e3); await H.rest([s], 2); assert.ok(old.every((f) => !H.files.has(f))); assert.ok(H.whole()); assert.equal(H.log.renders, 2);
});
test('published pictures count until the first change', async () => {
  const H = home(); H.published = { modelRef: 'abc' }; const s = H.screen(); await H.rest([s]);
  assert.equal(H.log.renders, 0); moveLamp(H, 2); await H.rest([s]); assert.equal(H.log.renders, 1);
});
test('tablets, phones, Low, other users, demo and second houses never draw', async () => {
  for (const o of [{ _fn: { display: { type: 'tile' } } }, { _fn: { display: { type: 'telefon' } } }, { _q: 'low' }, { isAdmin: () => false }, { _sourceObj: {} }, { _demohus: () => true }, { _config: { model: '/x.json' } }, { _data: { exampleHouse: true } }]) {
    const H = home(), s = H.screen(o); await H.rest([s], 5); assert.equal(H.log.renders, 0, JSON.stringify(o)); assert.equal(H.store[A.JOB_KEY], undefined);
  }
});
test('at most six jobs a day', async () => {
  const H = home(), s = H.screen(); for (let i = 0; i < 12; i++) { moveLamp(H, i); await H.rest([s], 4); }
  assert.equal(H.log.renders, 6); H.pass(25 * 3600e3); await H.rest([s], 5); assert.equal(H.log.renders, 7);
});
test('a home that cannot be read is not a changed home', async () => {
  const H = home(), s = H.screen(); await H.rest([s]); s.k._readOut = async () => { throw new Error('offline'); };
  assert.ok((await H.rest([s], 3)).every((x) => x === 'error')); assert.equal(H.log.renders, 1);
});
test('the 3D card is found through shadow roots, only for an administrator', async () => {
  const card = { localName: 'windowlit-card' }, inner = { querySelectorAll: () => [card] }, root = { querySelectorAll: () => [{ localName: 'div' }, { localName: 'hui-view', shadowRoot: inner }] };
  assert.deepEqual(F.findCards(root), [card]);
  globalThis.customElements ??= { get: () => true }; const seen = [], load = async () => ({ watch: (c) => seen.push(c) });
  const doc = (admin) => ({ hidden: false, querySelector: () => ({ hass: { user: { is_admin: admin } }, shadowRoot: root }) });
  assert.equal(F.lookForCards(doc(false), load), null); await F.lookForCards(doc(true), load); assert.deepEqual(seen, [card]);
});
test('the pictures of the rooms are never tidied away while they are in use', async () => {
  const H = home(), s = H.screen(), id = 'media-source://media_source/local/sgbild/room.jpg'; await H.rest([s]);
  H.files.add(id); H.store.sg_snabbkort_rum = { format: 1, filer: { 'rum-tv-W.jpg': id } }; H.store.sg_snabbkort_jobb.trash.push({ t: 0, files: [id] });
  moveLamp(H, 5); await H.rest([s]); assert.ok(H.files.has(id));
});
