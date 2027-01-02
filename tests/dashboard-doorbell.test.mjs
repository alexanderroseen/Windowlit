// Someone rings. The camera comes when the bell is pressed and never otherwise, nothing important is interrupted, and a visit nobody saw is kept with its recording.
import test, { afterEach, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { page, home, later, ticks, clean, count } from './dashboard-page.mjs';
const FN = new URL('../custom_components/windowlit/www/windowlit/fn/', import.meta.url), D = await import(FN.href + 'dashboard-doorbell.js');

// ---------- a browser that remembers, goes back and draws ----------
const store = new Map(); globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => { if (store.full && String(v).length > store.full) throw new Error('full'); store.set(k, String(v)); } };
let stack, at; const put = (s, url) => ({ s, url: url ?? location.pathname + location.hash }), go = (e) => { const [p, h] = e.url.split('#'); location.pathname = p; location.hash = h ? '#' + h : ''; history.state = e.s; };
globalThis.history = { state: null, pushState(s, t, url) { const e = put(s, url); stack.splice(++at, Infinity, e); go(e); }, replaceState(s, t, url) { stack[at] = put(s, url); go(stack[at]); }, back() { if (!at) return; at--; setImmediate(() => { go(stack[at]); dispatchEvent({ type: 'popstate' }); }); } };
const el0 = document.createElement; document.createElement = (n) => { const e = el0.call(document, n); if (n === 'canvas') Object.assign(e, { getContext: () => ({ drawImage() {} }), toDataURL: () => 'data:image/jpeg;base64,AAAA' }); return e; };
const NOW = new Date(2026, 11, 24, 14, 0, 0).getTime(), iso = (t) => new Date(t).toISOString(), CAM = 'camera.entren_sub';
beforeEach(() => { store.clear(); delete store.full; count.images.length = 0; stack = [{ s: null, url: '/board/home' }]; at = 0; history.state = null; mock.timers.enable({ apis: ['Date', 'setInterval', 'setTimeout'], now: NOW }); });
afterEach(() => { clean(); mock.timers.reset(); });

const cam = { [CAM]: ['idle', { friendly_name: 'Entren sub', entity_picture: '/api/camera_proxy/x?token=1' }] }, conf = (entity, more = {}) => ({ doorbell: { entity, camera: { entity: CAM, name: 'Front' }, ...more } });
const E = 'event.bell', B = 'binary_sensor.bell', P = 'button.bell', OLD = iso(NOW - 864e5), CONF = conf(E);
const ev = (t, a = {}, changed = t) => ({ [E]: [typeof t === 'number' ? iso(t) : t, { device_class: 'doorbell', event_types: ['ring'], event_type: 'ring', ...a }, typeof changed === 'number' ? iso(changed) : iso(Date.now())] });
const board = async (over = {}, c = CONF, tab = '', more = {}) => { stack = [{ s: null, url: '/board/home' + tab }]; at = 0; history.state = null; const k = await page(home({ ...cam, ...ev(NOW - 864e5), ...over }, more), c, tab); for (let i = 0; i < 100 && c.doorbell && !k.bell; i++) await ticks(3); await ticks(); return k; };
const ring = async (k, t = Date.now()) => { mock.timers.tick(5); await k.next(later(k.hass, ev(Date.now()))); }, shown = (k) => !!k.$('dialog.live') && k.$('dialog.live').open === true, pass = async (ms) => { mock.timers.tick(ms); await ticks(); };
const photo = async (i = 0) => { const p = count.images.filter((x) => /camera_proxy/.test(x.src || ''))[i]; Object.assign(p, { naturalWidth: 1280, naturalHeight: 720 }); p.onload(); await ticks(); }, kept = () => JSON.parse(store.get('windowlit-visits:' + E) || '[]');
const back = async () => { history.back(); await ticks(); };

test('only a new press counts, whatever kind of entity the bell is', () => {
  const s = (e, state, changed = NOW, a = {}) => ({ entity_id: e, state, attributes: a, last_changed: iso(changed) }), t1 = iso(NOW - 6e4), t2 = iso(NOW);
  for (const e of [E, P, 'input_button.b']) {
    assert.equal(D.pressed(s(e, t1), s(e, t2)), NOW, e); assert.equal(D.pressed(undefined, s(e, t2)), 0, 'the page has just been opened'); assert.equal(D.pressed(s(e, t2), s(e, t2, NOW + 5)), 0, 'the same press, told again');
    assert.equal(D.pressed(s(e, 'unavailable'), s(e, t2)), 0, 'back from silence'); assert.equal(D.pressed(s(e, t1), s(e, 'unavailable')), 0); assert.equal(D.pressed(s(e, t2), s(e, t1)), 0, 'an older time');
    assert.equal(D.pressed(s(e, 'unknown'), s(e, t2, NOW + 40)), NOW, 'the very first press ever'); assert.equal(D.pressed(s(e, 'unknown'), s(e, t1, NOW)), 0, 'an old time that is restored');
  }
  assert.equal(D.pressed(s(B, 'off'), s(B, 'on')), NOW); assert.equal(D.pressed(s(B, 'off'), s(B, 'on'), true), 0, 'after a gap nobody knows when');
  for (const was of ['unavailable', 'unknown', 'on']) assert.equal(D.pressed(s(B, was), s(B, 'on', NOW + 1)), 0, was); assert.equal(D.pressed(s(B, 'on'), s(B, 'off')), 0);
  const type = (event_type, a = {}) => D.pressed(s(E, t1), s(E, t2, NOW, { event_type, ...a })); assert.equal(type('initial_press'), NOW); assert.equal(type('short_release'), 0, 'one press is told as two'); assert.equal(type('motion', { device_class: 'doorbell', event_types: ['ring', 'motion'] }), 0);
  assert.equal(D.pressed(s('switch.x', 'off'), s('switch.x', 'on')), 0);
});

test('a doorbell with a camera of its own shows that one when none is chosen', async () => {
  const on = (device_id) => ({ device_id }), entities = { [E]: on('d1'), 'camera.door_sub': on('d1'), 'camera.door_main': on('d1'), 'camera.yard': on('d2') }, pic = (n) => ['idle', { friendly_name: n, entity_picture: '/api/camera_proxy/' + n }];
  const states = { 'camera.door_sub': pic('Small'), 'camera.door_main': pic('Door'), 'camera.yard': pic('Yard') }, which = async (c, more = {}, over = {}) => { const k = await board({ ...states, ...over }, c, '', more); return k.bell.cam?.entity; };
  assert.equal(await which({ doorbell: E, camera: 'camera.yard' }, { entities }), 'camera.door_main', 'before the camera on Home, and the large picture');
  assert.equal(await which({ doorbell: { entity: E, camera: 'camera.yard' } }, { entities }), 'camera.yard', 'what is chosen goes first');
  assert.equal(await which({ doorbell: E, camera: 'camera.yard' }, { entities: { [E]: on('d9') } }), 'camera.yard', 'a button without a camera');
  assert.equal(await which({ doorbell: E }, { entities }, { 'camera.door_main': ['unavailable', {}] }), 'camera.door_sub', 'the one that answers');
  assert.equal(await which({ doorbell: E }, {}), undefined);
  const k = await board(states, { doorbell: E }); await k.next({ ...k.hass, entities }); await ring(k); assert.equal(shown(k), true); assert.match(k.$('dialog.live .under').textContent, /^Door ·/, 'the devices came after the page');
});

test('without the setting nothing is fetched and nothing happens', async () => {
  const k = await board({}, {}); assert.equal(k.bell, null); await ring(k); assert.equal(k.$('dialog.live'), null); assert.equal(count.images.length, 0); assert.equal(k.$('.missed'), null);
});

test('a page that opens, a restart and a bell that comes back show nothing', async () => {
  const k = await board(ev(NOW - 1000)); assert.equal(shown(k), false, 'the bell was pressed a second before the page opened'); assert.equal(count.images.length, 0);
  await k.next(later(k.hass, { [E]: ['unavailable'] })); await k.next(later(k.hass, ev(NOW + 1))); assert.equal(shown(k), false);
  await k.next(later(k.hass, ev(NOW + 2), { config: { state: 'STARTING' } })); assert.equal(shown(k), false, 'Home Assistant is starting'); await k.next(later(k.hass, {}, { config: { state: 'RUNNING' } })); assert.equal(shown(k), false); assert.deepEqual(kept(), []);
});

test('a press shows the camera for the time in the setting, over the tab that was open, and then all is as it was', async () => {
  const k = await board({}, CONF, '#rooms'), b = k.$('nav [data-tab="lighting"]'); b.focus(); await ring(k); assert.equal(shown(k), true); assert.equal(k.tab, 'rooms');
  assert.equal(k.text('.live h2'), 'Someone is at the door'); assert.match(k.text('.live .under'), /^Front · 14:00$/); assert.equal(k.text('.live .told-sr'), 'Front is shown for 60 seconds'); assert.equal(k.$('.live .told-sr').getAttribute('role'), 'status'); assert.equal(k.shadowRoot.activeElement, k.$('.live .btn'));
  await photo(); assert.equal(k.$('.live img').hidden, false); assert.match(k.$('.live img').src, /camera_proxy/);
  await pass(58e3); assert.equal(shown(k), true); await pass(3e3); assert.equal(shown(k), false); assert.equal(k.tab, 'rooms'); assert.equal(k.shadowRoot.activeElement, b, 'the focus is back where it was');
  k.go('home'); await ticks(); assert.match(k.text('.missed'), /Missed visit14:00See the recording/); assert.equal(k.$('.missed img').getAttribute('src'), 'data:image/jpeg;base64,AAAA');
  clean(); const q = await board({}, conf(E, { seconds: 10 })); await ring(q); await pass(8e3); assert.equal(shown(q), true); await pass(3e3); assert.equal(shown(q), false);
});

test('a binary sensor and a button work the same, and ringing again keeps the camera and the one visit', async () => {
  const k = await board({ [B]: ['off'] }, conf(B)); await k.next(later(k.hass, { [B]: ['on', {}, iso(NOW)] })); assert.equal(shown(k), true); await pass(40e3);
  await k.next(later(k.hass, { [B]: ['off'] })); await k.next(later(k.hass, { [B]: ['on', {}, iso(NOW + 40e3)] })); await pass(50e3); assert.equal(shown(k), true, 'a minute from the last press'); await pass(11e3); assert.equal(shown(k), false); assert.equal(k.bell.list.length, 1); clean();
  const q = await board({ [P]: ['unknown'] }, conf(P)); await q.next(later(q.hass, { [P]: [iso(Date.now()), {}, iso(Date.now())] })); assert.equal(shown(q), true);
});

test('a press, a swipe, a key or Back closes it at once, and then the visit is not missed', async () => {
  const ways = { press: (d) => d.click(), key: (d) => d.dispatchEvent({ type: 'keydown', key: 'Escape' }), swipe: (d) => { d.dispatchEvent({ type: 'pointerdown', clientX: 100, clientY: 100 }); d.dispatchEvent({ type: 'pointerup', clientX: 160, clientY: 100 }); }, wheel: (d) => d.dispatchEvent({ type: 'wheel' }), browser: (d) => d.close(), Back: () => history.back() };
  for (const [n, f] of Object.entries(ways)) {
    const k = await board({}, CONF, '#more'); await ring(k); const d = k.$('dialog.live'); await pass(500); f(d); await ticks(); assert.equal(shown(k), false, n); assert.equal(k.tab, 'more', n); assert.deepEqual(kept(), [], n); await pass(120e3); assert.equal(shown(k), false, n); clean(); await ticks();
  }
  const k = await board(); await ring(k); const d = k.$('dialog.live'); d.click(); assert.equal(shown(k), true, 'a press that was on its way to something else'); await pass(500); d.dispatchEvent({ type: 'keydown', key: 'Tab' }); assert.equal(shown(k), true); d.dispatchEvent({ type: 'keydown', key: 'a' }); assert.equal(shown(k), false);
  await ring(k); assert.equal(shown(k), true, 'rings again: shown again');
});

test('an alarm is never covered: it closes the camera, and the visit is kept', async () => {
  const smoke = (s) => ({ 'binary_sensor.smoke': [s, { device_class: 'smoke', friendly_name: 'Smoke alarm' }] });
  const k = await board(smoke('on')); await ring(k); assert.equal(shown(k), false); assert.match(k.text('.say'), /Someone is at the door/); assert.match(k.text('.missed'), /Missed visit/); await pass(61e3); assert.equal(shown(k), false); assert.equal(kept().length, 1); clean(); store.clear();
  for (const tab of ['', '#lighting']) { const q = await board({}, CONF, tab), b = q.$('nav [data-tab="more"]'); b.focus(); await ring(q); assert.equal(shown(q), true); await q.next(later(q.hass, smoke('on'))); assert.equal(shown(q), false, tab); assert.equal(q.shadowRoot.activeElement, b); assert.equal(q.tab, 'home'); assert.equal(kept().length, 1); clean(); store.clear(); }
  const both = await board(); mock.timers.tick(5); await both.next(later(both.hass, { ...smoke('on'), ...ev(Date.now()) })); assert.equal(shown(both), false, 'both at the same moment');
});

test('a question that waits for an answer is left alone, and the camera comes after it', async () => {
  const k = await board(), house = k._views.home.house; house._pend = { q: 'Unlock?' }; await ring(k); assert.equal(shown(k), false); await pass(5e3); assert.equal(shown(k), false); house._pend = null; await pass(1e3); assert.equal(shown(k), true); k.$('dialog.live').click(); await pass(500); k.$('dialog.live').click();
  k.say('Removed', { label: 'Undo', ms: 7e3, run() {} }); await ring(k); assert.equal(shown(k), false, 'Undo can still be pressed'); assert.ok(k.$('.say .btn')); await pass(8e3); assert.equal(shown(k), true); clean(); store.clear();
  const q = await board(), box = Object.assign(el0.call(document, 'div'), { tag: 'dialog-box' }), ha = el0.call(document, 'div'); ha.children = [box]; ha.attachShadow().children = [box]; let on = true; box.shadowRoot = { querySelector: () => (on ? {} : null) }; document.querySelector = (s) => (s === 'home-assistant' ? ha : null);
  try { await ring(q); await pass(3e3); assert.equal(shown(q), false, "Home Assistant's own question"); await pass(58e3); on = false; await pass(2e3); assert.equal(shown(q), false, 'too late'); assert.equal(q.bell.list.length, 1, 'but not forgotten'); } finally { document.querySelector = () => null; }
});

test('what lay open below is still open, and Back still closes it', async () => {
  const k = await board(); await ring(k); await pass(61e3); k.bell.act('show', k.bell.list[0].at); await ticks(); const film = k.$('dialog.clip'); assert.equal(film.open, true);
  await ring(k); assert.equal(shown(k), true); assert.equal(film.open, true); await back(); assert.equal(shown(k), false); assert.equal(film.open, true, 'one step back closes one thing'); await back(); assert.equal(film.open, false); assert.equal(k.tab, 'home');
});

test('a hidden page keeps the visit and shows the camera only while there is time left', async () => {
  const k = await board(); document.hidden = true; await ring(k); assert.equal(shown(k), false); document.hidden = false; await pass(20e3); assert.equal(shown(k), true); await pass(500); k.$('dialog.live').click(); document.hidden = true; await ring(k); await pass(62e3); document.hidden = false; await pass(2e3); assert.equal(shown(k), false); assert.equal(kept().length, 1);
});

test('a press while the contact was lost: recent ones are shown, older ones are only kept', async () => {
  const k = await board(); const gap = async (t) => { k.hass = { ...k.hass, connected: false }; await ticks(); await k.next({ ...later(k._h, ev(t)), connected: true }); };
  mock.timers.tick(10 * 60e3); await gap(Date.now() - 5 * 60e3); assert.equal(shown(k), false); assert.equal(kept().length, 1); assert.equal(count.images.length, 0, 'a picture from now would not be of the visit'); assert.match(k.text('.missed'), /14:05/);
  await gap(Date.now() - 20e3); assert.equal(shown(k), true); await pass(41e3); assert.equal(shown(k), false, 'a minute from the press');
});

test('the visit is there after a reload, one at a time, until someone takes it away; Undo brings it back', async () => {
  let k = await board(); await ring(k); await photo(); await pass(70e3); await ring(k); await pass(61e3); clean(); await ticks(); assert.equal(kept().length, 2); assert.deepEqual(Object.keys(kept()[1]), ['at', 'img'], 'no address with a key in it is kept');
  k = await board(ev(Date.now() - 6e4)); assert.equal(shown(k), false); assert.match(k.text('.missed'), /14:01 · 1 more/); k.$('[data-visit="gone"]').click(); await ticks(); assert.match(k.text('.missed'), /14:00/); assert.doesNotMatch(k.text('.missed'), /more/); k.$('[data-visit="gone"]').click(); await ticks(); assert.equal(k.$('.missed'), null); assert.deepEqual(kept(), []);
  k.$('.say .btn').click(); await ticks(); assert.match(k.text('.missed'), /14:00/); assert.equal(kept().length, 1);
});

test('without room for the picture the time is kept', async () => { const k = await board(); store.full = 50; await ring(k); await photo(); assert.equal(kept().length, 1); assert.ok(!kept()[0].img); });

test('a camera that is silent says so, and there is nothing to unlock', async () => {
  const k = await board({ [CAM]: ['unavailable', {}] }); await ring(k); assert.equal(shown(k), true); assert.match(k.text('.live .pic'), /The camera is not responding/); assert.equal(k.$('.live [data-act]'), null); assert.equal(k.shadowRoot.querySelectorAll('.live button').length, 1); await pass(61e3); assert.equal(k.$('.missed img'), null); assert.match(k.text('.missed'), /Missed visit/); assert.deepEqual(k.hass.calls, []);
});

test('which clip shows the visit', () => {
  const c = (a, b) => ({ id: a, start: NOW + a * 1e3, end: NOW + b * 1e3 }), r = (covered, ...mow) => ({ covered, mow }), on = c(-20, 30), just = c(-40, -10), far = c(-900, -850);
  assert.deepEqual(D.pick(r(on, far, on), NOW, NOW + 6e4), { clip: on }); assert.deepEqual(D.pick(r(just, just), NOW, NOW + 6e4), { wait: true }, 'the one from before the bell may be followed by the right one'); assert.deepEqual(D.pick(r(just, just, on), NOW, NOW + 6e4), { clip: on });
  assert.deepEqual(D.pick(r(just, just), NOW, NOW + D.READY_MS), { clip: just }); assert.deepEqual(D.pick(r(null, far), NOW, NOW + 6e4), { wait: true }); assert.deepEqual(D.pick(r(null, far), NOW, NOW + D.READY_MS), { none: true }); assert.deepEqual(D.pick({ missing: true }, NOW, NOW), { none: true });
});

// ---------- the recording ----------
const two = (n) => String(n).padStart(2, '0'), stamp = (t) => { const d = new Date(t); return `${d.getFullYear()}${two(d.getMonth() + 1)}${two(d.getDate())}${two(d.getHours())}${two(d.getMinutes())}${two(d.getSeconds())}`; };
let files = [], asked = [], broken = false, resolved = '/api/reolink/clip.mp4', title = 'Entren';
const media = async (m) => {
  if (!/^media_source/.test(m.type)) return null; asked.push(m); if (broken) throw new Error('no'); if (m.type === 'media_source/resolve_media') return { url: resolved };
  if (m.media_content_id === 'media-source://reolink') return { children: [{ title, media_content_id: 'media-source://reolink/CAM|abc|0' }] };
  return { children: files.map(([a, b]) => ({ title: `${new Date(a).toTimeString().slice(0, 8)} 0:00:59 Motion Person`, media_content_id: `media-source://reolink/FILE|abc|0|sub|x|${stamp(a)}|${stamp(b)}` })) };
};
const missed = async (more = {}) => { files = []; asked = []; broken = false; const k = await board({}, more.conf || CONF, '', { callWS: media, devices: { d: { id: 'd', name: 'Entren' } }, entities: { [CAM]: { entity_id: CAM, device_id: 'd' } } }); await ring(k); await photo(); await pass(61e3); return k; };
const wait = async (f) => { for (let i = 0; i < 100 && !f(); i++) await ticks(5); }, how = (k) => k.text('.clip .how'), see = async (k) => { k.$('.missed [data-visit="clip"]').click(); await wait(() => how(k) && !/Looking/.test(how(k))); };

test('the recording is asked for by a press, waits until the camera has finished it, and never leaves an empty box', async () => {
  const k = await missed(); assert.equal(asked.length, 0, 'nothing is fetched before the press'); k.$('.missed [data-visit="clip"]').click(); assert.equal(how(k), 'Looking for the recording …'); await wait(() => /not ready/.test(how(k)));
  assert.equal(how(k), 'The recording is not ready yet. Trying again.'); assert.equal(k.$('.clip [data-clip]').hidden, true); assert.equal(k.$('.clip img').hidden, false, 'the picture is there meanwhile'); assert.equal(k.$('.clip .film').childNodes.length, 0);
  files = [[NOW - 20e3, NOW + 40e3]]; await pass(D.AGAIN_MS + 10); await wait(() => k.$('.clip video')); const v = k.$('.clip video'); assert.equal(v.src, resolved); v.dispatchEvent({ type: 'playing' }); assert.equal(k.$('.clip img').hidden, true, 'the film covers it, whatever its shape'); assert.equal(v.poster, 'data:image/jpeg;base64,AAAA'); assert.equal(how(k), 'The recording is playing');
  assert.equal(k.$('.clip').getAttribute('aria-labelledby'), 'clip-h'); assert.equal(k.shadowRoot.activeElement, k.$('.clip [data-shut]')); k.$('.clip [data-shut]').click(); assert.equal(k.$('.clip').open, false); assert.equal(k.$('.clip video'), null, 'closed: nothing plays on'); assert.equal(k.$('.clip img').hidden, false, 'the picture is back'); assert.equal(kept().length, 1, 'seeing it does not take it away');
  const n = asked.length; await pass(60e3); assert.equal(asked.length, n, 'nothing is asked after it is closed');
});

test('closed while it waits: it stops asking', async () => { const k = await missed(); await see(k); const n = asked.length; await back(); assert.equal(k.$('.clip').open, false); await pass(60e3); assert.equal(asked.length, n); });

test('no recording: the picture stays, without the button', async () => {
  const k = await missed(); await pass(D.READY_MS); files = [[NOW - 36e5, NOW - 35e5]]; await see(k); assert.equal(how(k), 'There is no recording of this visit'); assert.equal(k.$('.clip [data-clip]').hidden, true); assert.equal(k.$('.clip img').hidden, false); assert.equal(k.$('.missed .btn'), null); assert.ok(k.$('.missed img')); assert.equal(kept()[0].none, true);
});

test('media that cannot be fetched or played says so, with a way to try again', async () => {
  const k = await missed(); broken = true; await see(k); assert.equal(how(k), 'The recording could not be fetched. Trying again.'); await pass(D.READY_MS); await wait(() => k.$('.clip [data-clip]').hidden === false); assert.equal(how(k), 'The recording could not be fetched'); assert.equal(k.text('.clip [data-clip]'), 'Try again'); assert.ok(k.$('.missed .btn'), 'it may well exist');
  broken = false; files = [[NOW - 20e3, NOW + 40e3]]; k.$('.clip [data-clip]').click(); await wait(() => k.$('.clip video')); k.$('.clip video').dispatchEvent({ type: 'error' }); assert.equal(how(k), 'The recording could not be played'); assert.equal(k.$('.clip video'), null); assert.equal(k.$('.clip [data-clip]').hidden, false);
});
