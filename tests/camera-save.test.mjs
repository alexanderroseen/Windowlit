// "Save what just happened": what is asked of Home Assistant, where the file goes, and what is said when it did not work. Home Assistant is made here, from what its own code says about camera.record; it has not been tried in a real one.
import test from 'node:test';
import assert from 'node:assert/strict';
import { El } from './dashboard-page.mjs';
El.prototype.matches ??= El.prototype.fits;
const W = '../custom_components/windowlit/www/windowlit/', load = (f) => import(W + f);
const S = await load('fn/camera-save.js'), { CctvLive } = await load('fn/camera-live.js'), { Control } = await load('fn/control.js');
const make = document.createElement; let film = 38; document.createElement = (n) => { const e = make.call(document, n); if (n === 'video') Object.defineProperty(e, 'src', { set(v) { e.at.set('src', v); if (film) { e.duration = film; queueMicrotask(() => e.onloadedmetadata()); } else queueMicrotask(() => e.onerror()); }, get: () => e.at.get('src') || '' }); return e; };
const CAM = { id: 'garage', nameLabel: 'Garage', image: 'camera.garage' }, MEDIA = { config_dir: '/config', time_zone: 'Europe/Stockholm', allowlist_external_dirs: ['/config/www', '/media'] };
/** record(call): what Home Assistant does. It returns true when the file is written. */
function home({ config = MEDIA, record = () => true, dirs = ['local'], features = 2, only = false, profile = 'alla', browse } = {}) {
  const files = [], calls = [], asked = [], ROOT = 'media-source://media_source';
  const h = { language: 'en', config, services: { camera: { record: {} } }, user: { is_admin: true }, states: { 'camera.garage': { entity_id: 'camera.garage', state: 'idle', attributes: { supported_features: features, friendly_name: 'Garage' }, last_changed: '2027-01-04T12:00:00Z' } },
    callService: async (d, s, data, target, toast) => { calls.push({ d, s, data, toast }); if (await record(data, h)) files.push(data.filename.split(/[\\/]/).at(-1)); },
    callWS: async (m) => { asked.push(m.media_content_id); if (browse) return browse(m); if (m.type === 'media_source/resolve_media') return { url: '/media/x' }; const id = m.media_content_id, folder = { title: 'windowlit', media_content_id: ROOT + '/local/windowlit', can_expand: true };
      if (id.endsWith('/windowlit')) return { children: files.map((f) => ({ title: f, media_content_id: id + '/' + f })) }; if (id === ROOT) return { children: dirs.length > 1 ? dirs.map((d) => ({ title: d, media_content_id: `${ROOT}/${d}`, can_expand: true })) : files.length ? [folder] : [folder] }; return { children: id.endsWith('/local') ? [folder] : [] }; } };
  const k = { _hass: h, _hassLive: h, _config: {}, _timeT: null, _fn: { profile: () => profile, only: () => only, limited: () => profile !== 'alla' }, isAdmin: () => true, profileAllows: () => true, _childMode: () => false, _sitterMode: () => false, _name: () => 'Garage', _interlockMedd() { k.locked = true; }, _sheet: { v: null, status: (t) => said.push(t) } }, said = [];
  k._control = new Control(k); k._control.receipt = (t, o) => said.push([t, !!o?.error]); k._control.timeTravel = () => k._timeT != null; k._control.noContact = () => false; return { k, h, calls, asked, said };
}
const run = async (o) => { const x = home(o), told = []; const r = await S.save(x.k, CAM, (t) => told.push(t)); return { ...x, r, told }; };

test('it is saved in the private media folder, and the answer says where and how long', async () => {
  film = 38; const { r, calls, told } = await run(); assert.equal(calls.length, 1); const { d, s, data, toast } = calls[0]; assert.deepEqual([d, s, data.entity_id, data.duration, data.lookback, toast], ['camera', 'record', 'camera.garage', 30, 60, false]);
  assert.match(data.filename, /^\/media\/windowlit\/garage-\d{8}-\d{6}\.mp4$/); assert.deepEqual(told, ['Saving from Garage. It takes half a minute.']); assert.deepEqual(r, { ok: true, text: `Saved, 38 seconds: ${data.filename}.` });
  film = 30; assert.match((await run()).r.text, /^Saved, 30 seconds: .* It starts when you pressed\. To get what was before, turn on Preload stream/); film = 0; assert.match((await run()).r.text, /^Saved: \/media/, 'a length that cannot be read is not made up'); film = 38;
  assert.match((await run({ dirs: ['nas', 'local'] })).r.text, /^Saved, 38 seconds/, 'several media folders');
});

test('never in the public folder, and without a private one it says which setting is needed', async () => {
  const F = (dirs, config_dir = '/config') => S.folderFor({ config_dir, allowlist_external_dirs: dirs });
  assert.equal(F(['/config/www', '/share', '/media']), '/media'); assert.equal(F(['/config/www', '/config/www/film']), null); assert.equal(F(['/config']), null, 'the folder of the configuration itself'); assert.equal(F(['/share/']), '/share'); assert.equal(F(['C:\\ha\\www', 'C:\\ha\\media'], 'C:\\ha'), 'C:\\ha\\media');
  assert.equal(F(['/a{{ x }}', 'relative', '', null, '/']), null, 'the name is a template in Home Assistant'); assert.equal(S.folderFor(undefined), null);
  const { r, calls } = await run({ config: { ...MEDIA, allowlist_external_dirs: ['/config/www'] } }); assert.equal(calls.length, 0); assert.equal(r.ok, false); assert.match(r.text, /no private folder.*media_dirs in configuration\.yaml.*www is never used/);
  assert.equal(S.fileFor({ config: { ...MEDIA, allowlist_external_dirs: ['C:\\ha\\media'] } }, 'camera.garage', Date.UTC(2027, 0, 4, 12, 5, 9)).path, 'C:\\ha\\media\\windowlit\\garage-20270104-130509.mp4', 'the clock of the home');
});

test('when Home Assistant says no, the reason is said and no file is promised', async () => {
  const no = (e) => run({ record: () => { throw e; } }), was = console.warn; console.warn = () => {};
  const say = async (e, re) => { const { r } = await no(e); assert.equal(r.ok, false); assert.match(r.text, re); };
  await say({ code: 'service_validation_error', translation_key: 'path_not_allowed', message: 'x' }, /may not write to \/media\/windowlit\/garage.*allowlist_external_dirs/); await say({ code: 'home_assistant_error', message: 'Can\'t write /media/x, no access to path!' }, /may not write to/);
  await say({ code: 'home_assistant_error', message: 'camera.garage does not support record service' }, /^Garage cannot be recorded/); await say({ code: 'home_assistant_error', translation_key: 'already_recording', message: 'x' }, /already being recorded/);
  await say({ code: 'unauthorized', message: 'Unauthorized' }, /^Your account in Home Assistant may not record Garage/); await say({ code: 'unknown_error', message: 'Disk full' }, /^Nothing was saved: Disk full\.$/); console.warn = was;
});

test('Home Assistant is ready but wrote nothing: that is said, and what cannot be checked is not promised', async () => {
  const none = await run({ record: () => false }); assert.equal(none.r.ok, false); assert.match(none.r.text, /^Nothing was saved: .* there is no file\. Garage probably gave no picture\.$/);
  const blind = await run({ browse: async () => { throw new Error('x'); } }); assert.equal(blind.r.ok, true); assert.match(blind.r.text, /could not be checked from here/); assert.match((await run({ browse: async () => ({ children: [] }) })).r.text, /could not be checked from here/, 'a folder that is not in the media list');
});

test('only for somebody who may control, before and after', async () => {
  for (const o of [{ only: true }, { profile: 'barn' }]) { const { r, calls } = await run(o); assert.equal(r, null); assert.equal(calls.length, 0); }
  const time = home(); time.k._timeT = 1; assert.equal(await S.save(time.k, CAM), null); assert.equal(time.calls.length, 0);
  const guest = home({ record: (d, h) => { h.states['input_boolean.guest_mode'] = { state: 'on', attributes: {} }; return true; } }); assert.equal(await S.save(guest.k, CAM), null, 'a guest came meanwhile: nothing is said about the film'); assert.equal(guest.asked.length, 0);
});

test('one film at a time from a camera, and the next one goes when it is done', async () => {
  let go; const x = home({ record: () => new Promise((r) => { go = () => r(true); }) }), a = S.save(x.k, CAM); await new Promise((r) => setImmediate(r)); assert.deepEqual(await S.save(x.k, CAM), { ok: false, text: 'Already saving from Garage.' }); go(); assert.equal((await a).ok, true); assert.equal(x.calls.length, 1);
  const again = S.save(x.k, CAM); await new Promise((r) => setImmediate(r)); go(); assert.equal((await again).ok, true);
});

test('the button is there only when Home Assistant, the camera and the screen can', () => {
  const can = (o, f = () => {}) => { const { k, h } = home(o); f(k, h); return new CctvLive(k).maySave(h, CAM, h.states['camera.garage']); };
  assert.equal(can(), true); assert.equal(can({}, (k, h) => { h.services = {}; }), false); assert.equal(can({ features: 1 }), false, 'no video stream'); assert.equal(can({ only: true }), false); assert.equal(can({ profile: 'barnvakt' }), false); assert.equal(can({}, (k) => { k._timeT = 1; }), false); assert.equal(can({}, (k) => { k._config.panel = 'wall'; }), false);
  assert.equal(can({}, (k, h) => { h.states['camera.garage'].state = 'unavailable'; }), false); assert.equal(can({}, (k, h) => { h.states['input_boolean.guest_mode'] = { state: 'on', attributes: {} }; }), false); assert.equal(can({}, (k, h) => { h.demo = true; }), false); assert.equal(can({}, (k, h) => { h.can = { control: false }; }), false);
});

test('the answer is in the sheet when it is still open, else over the house', async () => {
  const x = home(), L = new CctvLive(x.k), b = new El(); L.id = 'garage'; x.k._sheet.v = { id: 'camera' }; await L.saveNow(CAM, b); assert.equal(x.said.length, 2); assert.match(x.said[1], /^Saved, 38 seconds/); assert.equal(b.hasAttribute('aria-busy'), false);
  x.said.length = 0; x.k._sheet.v = null; await L.saveNow(CAM, b); assert.equal(x.said.length, 1); assert.match(x.said[0][0], /^Saved, 38 seconds/); assert.equal(x.said[0][1], false);
});
