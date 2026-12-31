// "Play in more rooms" (fn/speakers.js and fn/play-rooms.js), with a Home Assistant that is made up here: no real speaker is ever called.
// How each integration answers is read in its source (2026-12-28): Sonos and Music Assistant put the leader first, Squeezebox last, Google Cast has no list and cannot be joined.
import test from 'node:test';
import assert from 'node:assert/strict';
const { El, body } = await import('./dashboard-page.mjs');
// The clock of these tests goes only when a test waits, so that a computer that is busy gives the same answers. Everything that is ready is done before the next timer rings.
const ready = setImmediate, timers = new Map(); let clock = Date.parse('2026-12-28T12:00:00Z'), last = 0;
globalThis.setTimeout = (f, ms = 0, ...a) => { timers.set(++last, { at: clock + Math.max(1, +ms || 0), f: () => f(...a) }); return last; }; globalThis.clearTimeout = (id) => { timers.delete(id); }; Date.now = () => clock;
const settled = async () => { for (let i = 0; i < 3; i++) await new Promise((r) => ready(r)); };
const wait = async (ms = 0) => { const to = clock + ms; await settled(); for (;;) { const [id, t] = [...timers].filter(([, x]) => x.at <= to).sort((a, b) => a[1].at - b[1].at || a[0] - b[0])[0] || []; if (!t) break; timers.delete(id); clock = t.at; t.f(); await settled(); } clock = to; };
const F = new URL('../custom_components/windowlit/www/windowlit/fn/', import.meta.url).href;
const S = await import(F + 'speakers.js'), { openRooms, openFrom, T, CSS } = await import(F + 'play-rooms.js'), H = await import(F + 'dashboard-home.js');
Object.assign(T, { answer: 60, call: 80, music: 60, send: 5, hold: 40, after: 20 });
const GROUPING = 524288, SOUND = 1 | 4 | 512 | 16384, until = async (ready) => { for (let i = 0; i < 1000 && !ready(); i++) await wait(5); }, P = 'media_player.';

/** speakers: { id: { platform, state, group, lead, volume, area, device, model, type, queue, title, content, tv, silent (never answers), no (says no) } } */
function home(speakers) {
  const h = { language: 'en', user: { is_admin: true }, states: {}, entities: {}, devices: {}, areas: {}, sent: [], config: {} };
  for (const [id, x] of Object.entries(speakers)) {
    const e = P + id, dev = x.device || id[0].toUpperCase() + id.slice(1), platform = x.platform || 'sonos', group = x.group || (['cast', 'dlna_dmr', 'webostv'].includes(platform) ? undefined : platform === 'squeezebox' ? [] : [id]);
    h.entities[e] = { entity_id: e, platform, device_id: 'd_' + id, area_id: x.area === undefined ? 'a_' + (x.room || id) : x.area }; h.devices['d_' + id] = { id: 'd_' + id, name: dev, model: x.model || 'One' }; const room = x.room || id; if (x.area === undefined) h.areas['a_' + room] = { name: room[0].toUpperCase() + room.slice(1) };
    h.states[e] = { entity_id: e, state: x.state || 'idle', attributes: { friendly_name: dev, supported_features: SOUND | (x.joins ?? !['cast', 'dlna_dmr', 'webostv'].includes(platform) ? GROUPING : 0), device_class: x.tv ? 'tv' : 'speaker', ...(x.volume === null ? {} : { volume_level: x.volume ?? 0.3 }), ...(group ? { group_members: group.map((g) => P + g) } : {}), ...(x.type ? { mass_player_type: x.type } : {}), ...(x.queue !== undefined ? { active_queue: x.queue } : {}), ...(x.title ? { media_title: x.title } : {}), ...(x.content ? { media_content_id: x.content, media_content_type: 'music' } : {}), ...(x.app ? { app_name: x.app } : {}) } };
  }
  const put = (e, state, attributes = {}) => { const s = h.states[e]; h.states = { ...h.states, [e]: { ...s, state: state || s.state, attributes: { ...s.attributes, ...attributes } } }; }; h.put = (id, state, a) => put(P + id, state, a);
  const mem = (e) => h.states[e].attributes.group_members || [], by = (e) => h.entities[e].platform, order = (e, l) => (by(e) === 'squeezebox' ? [...l.slice(1), l[0]] : l), leadOf = (e) => (by(e) === 'squeezebox' ? mem(e).at(-1) : mem(e)[0]) || e;
  const group = (l) => { for (const e of l) put(e, null, { group_members: l.length > 1 || by(e) !== 'squeezebox' ? order(e, l) : [] }); };
  h.callService = async (domain, service, data) => {
    const e = data.entity_id, x = speakers[e.slice(13)] || {}; h.sent.push([domain, service, e.slice(13), ...Object.entries(data).filter(([k]) => k !== 'entity_id').map(([, v]) => (Array.isArray(v) ? v.map((y) => y.slice(13)).join() : typeof v === 'string' && v.startsWith(P) ? v.slice(13) : v))]);
    if (x.no) throw new Error(x.no);
    if (service === 'join') {
      for (const m of data.group_members) { const y = speakers[m.slice(13)]; if (y.no) throw new Error(y.no); if (y.silent) continue; assert.equal(by(m), by(e), 'joined over two integrations'); const l0 = leadOf(e), from = [l0, ...(mem(e).length ? mem(e).filter((q) => q !== l0) : e === l0 ? [] : [e])], old = mem(m).filter((q) => q !== m); if (old.length) group([leadOf(m) === m ? old[0] : leadOf(m), ...old.filter((q) => q !== (leadOf(m) === m ? old[0] : leadOf(m)))]); group([...from.filter((q) => q !== m), m]); put(m, h.states[l0].state); }
    } else if (service === 'unjoin') {
      if (x.silent) return; const lead = leadOf(e), rest = mem(e).filter((q) => q !== e), goes = ['sonos', 'squeezebox'].includes(by(e)) || (by(e) === 'music_assistant' && !h.old), was = h.states[e].state; group([e]);
      if (e !== lead) { group([lead, ...rest.filter((q) => q !== lead)]); put(e, 'idle'); } else if (goes) { group(rest); put(e, 'idle'); for (const q of rest) put(q, was); } else for (const q of rest) { group([q]); put(q, 'idle'); }
    } else if (service === 'volume_set') put(e, null, { volume_level: data.volume_level });
    else if (service === 'transfer_queue') { if (!x.silent) { put(e, h.states[data.source_player].state, { media_title: h.states[data.source_player].attributes.media_title }); put(data.source_player, 'idle'); } }
    else if (service === 'play_media') put(e, 'playing'); else if (service === 'media_stop') put(e, 'idle'); else if (service === 'media_play') put(e, 'playing');
  };
  return h;
}
/** The sheet for one speaker, and what can be seen and pressed in it. */
async function sheet(speakers, ent, o = {}) {
  const h = home(speakers), root = document.createElement('div'); body.append(root); const seen = { no: '' };
  const s = o.sheet === false ? null : await openFrom(root, P + ent, { hass: () => h, rules: () => ({}), lost: () => !!h.lost, no: (x) => { seen.no = x; }, closed: () => { seen.closed = true; } });
  const all = () => root.querySelectorAll('button'), text = (n) => n.textContent.trim(), room = (n) => root.querySelectorAll('.pr-c').find((b) => text(b.querySelector('b')) === n);
  const v = { h, s, root, seen, update: () => s.update(), room, row: (n) => { const b = room(n); return b && [b.getAttribute('aria-checked'), b.getAttribute('aria-disabled') === 'true' ? 'gray' : 'free', b.querySelector('small') ? b.querySelector('small').textContent : '']; },
    names: () => root.querySelectorAll('.pr-c').map((b) => text(b.querySelector('b'))), on: () => root.querySelectorAll('.pr-c').filter((b) => b.getAttribute('aria-checked') === 'true').map((b) => text(b.querySelector('b'))), groups: () => root.querySelectorAll('.pr-g button').map(text), said: () => text(root.querySelector('.pr-t')), foot: () => text(root.querySelector('.pr-f')), top: () => text(root.querySelector('.pr-w')),
    press: async (n, ms = 3) => { const b = typeof n === 'string' ? room(n) || all().find((x) => text(x).startsWith(n)) : n; assert.ok(b, 'no button ' + n); b.click(); await wait(ms); s.update(); }, slide: async (label, pct) => { const i = root.querySelectorAll('input').find((x) => x.getAttribute('aria-label') === label); assert.ok(i, label); i.value = String(pct); i.dispatchEvent({ type: 'change', target: i }); await wait(3); },
    volumes: () => Object.fromEntries(Object.entries(h.states).map(([e, x]) => [e.slice(13), Math.round(x.attributes.volume_level * 100)])), playing: () => Object.keys(h.states).filter((e) => h.states[e].state === 'playing').map((e) => e.slice(13)) };
  return v;
}

// ---------- joining ----------
test('Sonos: the music goes on where it plays when a room is added, and a tick shows what Home Assistant says', async () => {
  const v = await sheet({ kitchen: { state: 'playing', title: 'Song' }, living: {}, hall: {} }, 'kitchen'); assert.deepEqual(v.names(), ['Everywhere', 'Hall', 'Kitchen', 'Living']); assert.deepEqual(v.on(), ['Kitchen']); assert.match(v.top(), /Playing now: Song/);
  v.room('Living').click(); assert.deepEqual([v.row('Living')[0], v.room('Living').getAttribute('aria-busy')], ['false', 'true']); assert.match(v.row('Living')[2], /On its way/);   // not yet, and it says so
  await wait(3); v.update(); assert.deepEqual(v.on(), ['Kitchen', 'Living']); assert.deepEqual(v.h.sent, [['media_player', 'join', 'kitchen', 'living']]); assert.deepEqual(v.playing(), ['kitchen', 'living']); assert.equal(v.said(), 'Living plays along');
  await v.press('Living'); assert.deepEqual(v.h.sent.at(-1), ['media_player', 'unjoin', 'living']); assert.deepEqual([v.on(), v.playing()], [['Kitchen'], ['kitchen']]);
  await v.press('Kitchen'); assert.equal(v.h.sent.length, 2); assert.match(v.said(), /Only Kitchen is left. Press Pause/);
});
test('the room that leads is taken out: Sonos plays on in the others, and the sheet says so before the press and follows the music', async () => {
  const g = ['kitchen', 'living', 'hall'], v = await sheet({ kitchen: { state: 'playing', group: g }, living: { state: 'playing', group: g }, hall: { state: 'playing', group: g } }, 'kitchen'); assert.match(v.row('Kitchen')[2], /Leads the group\. Without it the others play on\./); assert.equal(v.room('Everywhere').getAttribute('aria-checked'), 'true');
  await v.press('Kitchen'); assert.deepEqual([v.on(), v.playing()], [['Hall', 'Living'], ['living', 'hall']]); assert.match(v.row('Living')[2], /Leads/); assert.deepEqual(v.h.sent, [['media_player', 'unjoin', 'kitchen']]);
});
test('an integration that ends the group with its leader says it before the press, and afterwards what happened', async () => {
  for (const p of ['linkplay', 'bluesound']) assert.equal(S.leaderOut(p), 'maybe'); for (const platform of ['heos', 'yamaha_musiccast']) { const g = ['kitchen', 'living'], v = await sheet({ kitchen: { platform, state: 'playing', group: g }, living: { platform, state: 'playing', group: g } }, 'kitchen'); assert.match(v.row('Kitchen')[2], /the music stops in the others and goes on only here/); await v.press('Kitchen'); await wait(30); assert.match(v.said(), /The music stopped in the others\. It goes on in Kitchen\./); assert.deepEqual([v.playing(), v.on()], [['kitchen'], ['Kitchen']]); }
  const g = ['kitchen', 'living'], x = { platform: 'strange_box', state: 'playing', group: g }, v = await sheet({ kitchen: x, living: x }, 'kitchen'); assert.match(v.row('Kitchen')[2], /may stop in the others/); const q = await sheet({ kitchen: { ...x, platform: 'heos', state: 'idle' }, living: { ...x, platform: 'heos', state: 'idle' } }, 'kitchen'); assert.match(q.row('Kitchen')[2], /Leads the group$/);
});
test('Squeezebox puts its leader last', async () => {
  const g = ['living', 'hall', 'kitchen'], x = { platform: 'squeezebox', state: 'playing', group: g }, v = await sheet({ kitchen: x, living: x, hall: x, attic: { platform: 'squeezebox' } }, 'living'); assert.match(v.row('Kitchen')[2], /Leads the group\. Without it the others play on/); assert.ok(!/Leads/.test(v.row('Living')[2]));
  await v.press('Attic'); assert.deepEqual(v.h.sent, [['media_player', 'join', 'kitchen', 'attic']]); assert.deepEqual(v.on(), ['Everywhere', 'Attic', 'Hall', 'Kitchen', 'Living']);
  await v.press('Kitchen'); assert.equal(v.on().includes('Kitchen'), false); assert.equal(v.playing().length, 3);
});
test('Music Assistant: joined there, and with an older version the music that stopped is told', async () => {
  const ma = { platform: 'music_assistant', type: 'player', queue: 'q' }, two = { kitchen: { ...ma, state: 'playing' }, living: ma }, v = await sheet(two, 'kitchen'); await v.press('Living'); assert.deepEqual(v.on(), ['Everywhere', 'Kitchen', 'Living']); assert.match(v.row('Kitchen')[2], /older than 2\.10/);
  await v.press('Kitchen'); await until(() => (v.update(), v.playing().join() === 'living')); assert.deepEqual(v.playing(), ['living']); assert.ok(!/stopped/.test(v.said()));
  const o = await sheet(two, 'kitchen'); o.h.old = true; await o.press('Living'); await until(() => (o.update(), o.on().includes('Living'))); await o.press('Kitchen'); await until(() => (o.update(), /stopped/.test(o.said()))); assert.match(o.said(), /The music stopped in the others/);
  const f = await sheet({ kitchen: { ...ma, queue: null, state: 'playing' }, living: ma }, 'kitchen'); assert.match(f.top(), /does not come from Music Assistant/);
});
test('Snapcast has no leader', async () => { const g = ['kitchen', 'living'], x = { platform: 'snapcast', state: 'playing', group: g }, v = await sheet({ kitchen: x, living: x }, 'kitchen'); assert.ok(!/Leads/.test(v.row('Kitchen')[2] + v.row('Living')[2])); });
test('nothing plays here but in the room that is ticked: the music stays there, and this room is added to it', async () => {
  const v = await sheet({ kitchen: {}, living: { state: 'playing' } }, 'kitchen'); assert.match(v.top(), /The rooms you tick play the same/); await v.press('Living'); assert.deepEqual(v.h.sent, [['media_player', 'join', 'living', 'kitchen']]); assert.deepEqual([v.on(), v.playing()], [['Everywhere', 'Kitchen', 'Living'], ['kitchen', 'living']]);
  const o = await sheet({ kitchen: { state: 'playing' }, living: { state: 'playing' } }, 'kitchen'); assert.match(o.row('Living')[2], /Plays something else now\. That stops\./);
  const q = await sheet({ kitchen: {}, living: {} }, 'kitchen'); await q.press('Living'); assert.deepEqual(q.on(), ['Everywhere', 'Kitchen', 'Living']);   // also while nothing plays
});
test('Everywhere adds each by itself, is half ticked in between, and pressed again leaves the room that leads', async () => {
  const v = await sheet({ kitchen: { state: 'playing' }, living: {}, hall: {} }, 'kitchen'); await v.press('Hall'); assert.equal(v.room('Everywhere').getAttribute('aria-checked'), 'mixed'); await v.press('Everywhere', 8); assert.deepEqual(v.on(), ['Everywhere', 'Hall', 'Kitchen', 'Living']);
  assert.deepEqual(v.h.sent.map((x) => x.slice(1).join(' ')), ['join kitchen hall', 'join kitchen living']); await v.press('Everywhere', 8); assert.deepEqual([v.on(), v.playing()], [['Kitchen'], ['kitchen']]);
});

// ---------- when it goes wrong ----------
test('one that does not answer and one that says no are named, and the others play on', async () => {
  const v = await sheet({ kitchen: { state: 'playing' }, living: { silent: true }, hall: {}, attic: { no: 'Different household.' } }, 'kitchen'); await v.press('Everywhere', 10); assert.match(v.row('Attic')[2], /Could not join: Different household\./); await wait(90); v.update();
  assert.deepEqual(v.on(), ['Hall', 'Kitchen']); assert.match(v.row('Living')[2], /Did not join/); assert.match(v.said(), /^Living: .*The others play on\.$/); assert.deepEqual(v.playing(), ['kitchen', 'hall']); assert.ok(v.root.querySelector('.pr-t').classList.contains('bad'));
  await v.press('Living'); assert.ok(!/Did not join/.test(v.row('Living')[2]));   // it can be tried again
});
test('a service that never answers does not stop the next one', async () => { const v = await sheet({ kitchen: { state: 'playing' }, living: {}, hall: {} }, 'kitchen'), real = v.h.callService; v.h.callService = (d, s, x) => (x.group_members?.[0] === P + 'hall' ? new Promise(() => {}) : real(d, s, x)); await v.press('Everywhere', 100); assert.deepEqual(v.on(), ['Kitchen', 'Living']); await wait(80); v.update(); assert.match(v.row('Hall')[2], /Did not join/); });
test('two presses in a row send one call', async () => {
  const v = await sheet({ kitchen: { state: 'playing' }, living: {} }, 'kitchen'); v.room('Living').click(); v.room('Living').click(); v.room('Everywhere').click(); await wait(5); v.update(); assert.equal(v.h.sent.length, 1);
  const c = await sheet({ kitchen: { platform: 'music_assistant', joins: false, state: 'playing', type: 'player' }, all: { platform: 'music_assistant', joins: false, type: 'group', group: ['kitchen', 'hall'] }, hall: { platform: 'music_assistant', joins: false, type: 'player' } }, 'kitchen'); const b = c.root.querySelector('.pr-g button'); b.click(); c.root.querySelector('.pr-g button').click(); await wait(5); assert.equal(c.h.sent.length, 1);
});
test('a speaker without an answer is gray, and without contact nothing is sent', async () => {
  const v = await sheet({ kitchen: { state: 'playing' }, living: { state: 'unavailable' }, hall: {} }, 'kitchen'); assert.deepEqual(v.row('Living'), ['false', 'gray', 'Not responding']); await v.press('Living'); v.h.lost = true; v.update(); assert.match(v.top(), /No connection/); await v.press('Hall'); assert.equal(v.h.sent.length, 0); assert.match(v.said(), /No connection/);
});

// ---------- Google Cast ----------
const cast = (x = {}) => ({ platform: 'cast', ...x }), castGroup = (x = {}) => cast({ model: 'Google Cast Group', area: null, ...x }), RADIO = 'https://radio.example/stream';
test('only Cast, without a ready group: it is said, with the steps and the names as in the Google Home app, and nothing is sent', async () => {
  const v = await sheet({ kitchen: cast({ state: 'playing', content: RADIO, device: 'Nest Mini' }), living: cast({ device: 'Nest Audio' }), hall: cast() }, 'kitchen'); assert.equal(v.row('Living')[1], 'free'); await v.press('Living'); assert.deepEqual(v.on(), ['Kitchen', 'Living']);
  assert.match(v.foot(), /There is no ready group with Kitchen and Living\./); assert.match(v.foot(), /Open the Google Home app/); assert.match(v.foot(), /Choose Nest Mini and Nest Audio, and tap Next/); assert.equal(v.root.querySelectorAll('.pr-f li').length, 5); assert.equal(v.root.querySelectorAll('.pr-m').length, 0); assert.deepEqual(v.h.sent, []);
});
test('only Cast, with a ready group: one press, also when it is off, and it says that the music starts over', async () => {
  const v = await sheet({ kitchen: cast({ state: 'playing', content: RADIO }), living: cast(), whole: castGroup({ state: 'off', device: 'Whole house' }), gone: castGroup({ state: 'unavailable', device: 'Old group' }) }, 'kitchen');
  assert.equal(v.groups().length, 1); assert.match(v.groups()[0], /^Whole house.*does not say which speakers.*starts over from the beginning/); assert.deepEqual(v.names(), ['Everywhere', 'Kitchen', 'Living']);   // a group is no room
  await v.press('Living'); assert.match(v.foot(), /does not say which speakers are in Whole house\. If it is these, press it above/);
  await v.press('Whole house', 8); assert.deepEqual(v.h.sent, [['media_player', 'play_media', 'whole', RADIO, 'music']]); assert.equal(v.said(), 'Plays in Whole house'); assert.match(v.groups()[0], /Plays now/);
});
test('what an app plays cannot be fetched by another speaker: it is said, and nothing is sent', async () => {
  const v = await sheet({ kitchen: cast({ state: 'playing', content: 'spotify:track:1', app: 'Spotify' }), living: cast(), whole: castGroup({ device: 'Whole house' }) }, 'kitchen'); assert.match(v.groups()[0], /Spotify has to send the music there: choose Whole house in the app/); await v.press('Whole house'); assert.deepEqual(v.h.sent, []); assert.match(v.said(), /Spotify has to send/);
  const q = await sheet({ kitchen: cast(), whole: castGroup({ device: 'Whole house' }) }, 'kitchen'); await q.press('Whole house'); assert.match(q.said(), /Start the music and choose Whole house there/); assert.deepEqual(q.h.sent, []);
});
const MA = { platform: 'music_assistant', joins: false, type: 'player', queue: 'q' }, both = (id, x = {}) => ({ [id]: cast({ ...x, queue: undefined }), ['ma_' + id]: { ...MA, ...x, device: id[0].toUpperCase() + id.slice(1), room: id } });
test('Cast through Music Assistant as well: the group with the ticked rooms is found by its members, and the music moves', async () => {
  const v = await sheet({ ...both('kitchen', { state: 'playing', title: 'Song' }), ...both('living'), ...both('hall'), down: castGroup({ device: 'Downstairs' }), ma_down: { ...MA, type: 'group', device: 'Downstairs', area: null, group: ['ma_kitchen', 'ma_living'] } }, 'kitchen');
  assert.deepEqual(v.names(), ['Everywhere', 'Hall', 'Kitchen', 'Living']); assert.equal(v.groups().length, 1); assert.match(v.groups()[0], /Kitchen and Living.*The music goes on there/);
  await v.press('Living'); assert.match(v.foot(), /Play in Kitchen and Living.*Uses the group Downstairs/); await v.press('Play in Kitchen and Living', 8); assert.deepEqual(v.h.sent, [['music_assistant', 'transfer_queue', 'ma_down', 'ma_kitchen']]); assert.equal(v.said(), 'Plays in Downstairs'); assert.deepEqual(v.on(), ['Kitchen', 'Living']);
  await v.press('Hall'); assert.match(v.foot(), /no ready group with Hall, Kitchen and Living/); await v.press('Hall'); await v.press('Living'); await v.press('Play in Kitchen', 8); assert.deepEqual(v.h.sent.at(-1), ['music_assistant', 'transfer_queue', 'ma_kitchen', 'ma_down']);   // and back to one room
});
test('what another app plays is not moved by Music Assistant, which would move its own old queue', async () => { const v = await sheet({ ...both('kitchen', { state: 'playing', queue: null, app: 'Spotify' }), ma_down: { ...MA, type: 'group', device: 'Downstairs', group: ['ma_kitchen', 'ma_living'] }, ...both('living') }, 'kitchen'); await v.press('Downstairs'); assert.deepEqual(v.h.sent, []); assert.match(v.said(), /Spotify has to send/); });
test('a group that does not start says so, and a no from Home Assistant is told', async () => {
  const x = { ...both('kitchen', { state: 'playing' }), ...both('living') }, g = { ...MA, type: 'group', device: 'Downstairs', group: ['ma_kitchen', 'ma_living'] }, v = await sheet({ ...x, ma_down: { ...g, silent: true } }, 'kitchen'); await v.press('Downstairs', 90); assert.match(v.said(), /Downstairs did not start/); assert.deepEqual(v.playing(), ['kitchen', 'ma_kitchen']);
  const n = await sheet({ ...x, ma_down: { ...g, no: 'Queue is empty.' } }, 'kitchen'); await n.press('Downstairs', 5); assert.match(n.said(), /could not be moved to Downstairs: Queue is empty\.$/);
});
test('a group whose speakers do not play in time is never offered without saying it', async () => {
  const g = (model) => ({ ...MA, type: 'group', device: 'Group', group: ['ma_kitchen', 'ma_living'], model }), text = async (x) => (await sheet({ ...both('kitchen', { state: 'playing' }), ...both('living'), ma_group: x }, 'kitchen')).groups()[0];
  assert.match(await text(g('Universal Group')), /do not play in time/); assert.match(await text({ platform: 'group', device: 'Group', group: ['kitchen', 'living'] }), /do not play in time/); assert.match(await text(g('Something')), /may not play in time/); assert.ok(!/in time/.test(await text(g('Sync Group'))));
});
test('a Cast speaker with Sendspin or AirPlay switched on in Music Assistant is joined directly', async () => {
  const v = await sheet({ ...both('kitchen', { state: 'playing' }), ...both('living'), ...both('hall') }, 'kitchen'), on = { supported_features: SOUND | GROUPING }; for (const id of ['ma_kitchen', 'ma_living']) v.h.put(id, null, on); v.update(); assert.deepEqual([v.row('Living')[1], v.row('Hall')[1]], ['free', 'gray']); assert.match(v.row('Hall')[2], /only in a group from the Google Home app/);
  await v.press('Living'); assert.deepEqual(v.h.sent, [['media_player', 'join', 'ma_kitchen', 'ma_living']]);
});

// ---------- which speakers ----------
test('mixed: those that cannot play along are gray with the reason in words, also for a screen reader', async () => {
  const v = await sheet({ kitchen: { state: 'playing' }, living: {}, hall: cast(), attic: { platform: 'heos' }, shed: { platform: 'dlna_dmr' }, old: { joins: false }, tele: { platform: 'webostv', tv: true } }, 'kitchen'); assert.deepEqual(v.names(), ['Everywhere', 'Attic', 'Hall', 'Kitchen', 'Living', 'Old', 'Shed']);   // a TV that cannot play along is left out
  assert.deepEqual(v.row('Attic'), ['false', 'gray', 'Plays through HEOS, not Sonos. They cannot play together']); assert.match(v.row('Hall')[2], /Google Cast/); assert.match(v.row('Shed')[2], /DLNA/); assert.match(v.row('Old')[2], /cannot be joined/); assert.equal(v.row('Living')[1], 'free');
  const b = v.room('Attic'); assert.equal(v.root.querySelectorAll('small').find((x) => x.id === b.getAttribute('aria-describedby')).textContent, v.row('Attic')[2]); await v.press('Attic'); assert.equal(v.h.sent.length, 0); assert.match(v.said(), /^Attic: Plays through HEOS/); await v.press('Everywhere'); assert.deepEqual(v.on(), ['Everywhere', 'Kitchen', 'Living']);
  const c = await sheet({ kitchen: cast({ state: 'playing' }), living: cast(), attic: {} }, 'kitchen'); assert.match(c.row('Attic')[2], /Plays through Sonos, not Google Cast/);
});
test('the same speaker through two integrations is one row, and is joined within one of them', async () => {
  const two = (id, x = {}) => ({ [id]: x, ['ma_' + id]: { platform: 'music_assistant', type: 'player', queue: 'q', device: id[0].toUpperCase() + id.slice(1), room: id, ...x } }), v = await sheet({ ...two('kitchen', { state: 'playing' }), ...two('living') }, 'kitchen'); assert.deepEqual(v.names(), ['Everywhere', 'Kitchen', 'Living']); await v.press('Living'); assert.deepEqual(v.h.sent, [['media_player', 'join', 'kitchen', 'living']]);
  const m = await sheet({ ...two('kitchen', { state: 'playing' }), ...two('living') }, 'ma_kitchen'); await m.press('Living'); assert.deepEqual(m.h.sent, [['media_player', 'join', 'ma_kitchen', 'ma_living']]);
});
test('a lonely speaker has no button, and one among strangers says why', async () => {
  assert.equal(S.manyRooms(home({ kitchen: { state: 'playing' } }), P + 'kitchen'), false); assert.equal(S.manyRooms(home({ kitchen: {}, living: {} }), P + 'kitchen'), true); assert.equal(S.manyRooms(home({ kitchen: cast(), whole: castGroup() }), P + 'kitchen'), true); assert.equal(S.manyRooms(home({ tele: { platform: 'webostv', tv: true }, a: {}, b: {} }), P + 'tele'), false); assert.equal(S.manyRooms(home({}), P + 'x'), false);
  const v = await sheet({ kitchen: {} }, 'kitchen'); assert.match(v.foot(), /only one speaker/); const d = await sheet({ kitchen: { platform: 'dlna_dmr' }, living: {} }, 'kitchen'); assert.match(d.foot(), /plays only by itself/);
});
test('two speakers in one room go by their own names', async () => { const v = await sheet({ left: { room: 'kitchen' }, right: { room: 'kitchen' }, hall: {} }, 'left'); assert.deepEqual(v.names(), ['Everywhere', 'Hall', 'Left', 'Right']); });
test('markup in a name stays text', async () => { const v = await sheet({ kitchen: { device: '<img src=x>', area: null, state: 'playing', title: '<img src=y>' }, living: {} }, 'kitchen'); assert.equal(v.root.querySelectorAll('img').length, 0); assert.ok(v.names().includes('<img src=x>')); });

// ---------- volume ----------
test('each room has a volume of its own, and the one for all keeps the difference, also after the bottom', async () => {
  const g = ['kitchen', 'living'], v = await sheet({ kitchen: { state: 'playing', group: g, volume: 0.5 }, living: { state: 'playing', group: g, volume: 0.2 }, hall: { volume: 0.4 } }, 'kitchen'); await v.slide('Volume, all rooms', 60); assert.deepEqual(v.volumes(), { kitchen: 60, living: 30, hall: 40 });
  await v.slide('Volume, all rooms', 10); assert.deepEqual(v.volumes(), { kitchen: 10, living: 0, hall: 40 }); await v.slide('Volume, all rooms', 50); assert.deepEqual(v.volumes(), { kitchen: 50, living: 20, hall: 40 });
  await v.slide('Volume, Living', 45); assert.deepEqual(v.volumes(), { kitchen: 50, living: 45, hall: 40 }); await v.slide('Volume, all rooms', 55); assert.deepEqual(v.volumes(), { kitchen: 55, living: 50, hall: 40 }); assert.ok(v.h.sent.every((x) => x[1] === 'volume_set'));
});
test('a slider that is dragged sends seldom, and a no puts it back', async () => {
  const v = await sheet({ kitchen: { state: 'playing' }, living: {} }, 'kitchen'), i = v.root.querySelectorAll('input').find((x) => x.getAttribute('aria-label') === 'Volume, Kitchen'); for (const x of [31, 32, 33, 34]) { i.value = String(x); i.dispatchEvent({ type: 'input', target: i }); } assert.equal(v.h.sent.length, 0); await wait(12); assert.deepEqual(v.h.sent, [['media_player', 'volume_set', 'kitchen', 0.34]]);
  const n = await sheet({ kitchen: { state: 'playing', no: 'Not now' }, living: {} }, 'kitchen'); await n.slide('Volume, Kitchen', 80); await wait(5); assert.match(n.said(), /volume in Kitchen could not be changed: Not now/); assert.equal(n.root.querySelectorAll('input').find((x) => x.getAttribute('aria-label') === 'Volume, Kitchen').value, '30');
});

// ---------- the sheet ----------
test('the sheet closes, gives the focus back and is one at a time', async () => {
  const h = home({ kitchen: {}, living: {} }), root = document.createElement('div'), b = document.createElement('button'); body.append(root); root.append(b); b.focus(); let closed = 0; const host = { root, hass: () => h, call: async () => {}, closed: () => closed++ }, s = openRooms(host, P + 'kitchen'); assert.equal(openRooms(host, P + 'living'), s); assert.equal(root.querySelectorAll('dialog').length, 1);
  root.querySelectorAll('button').find((x) => x.getAttribute('data-p') === 'close').click(); assert.deepEqual([closed, s.open, root.querySelectorAll('dialog').length, root.getRootNode().activeElement === b], [1, false, 0, true]); const t = openRooms(host, P + 'kitchen'); assert.notEqual(t, s); delete h.states[P + 'kitchen']; t.update(); assert.equal(t.open, false);
});
test('a screen that only shows, and a child\'s, open nothing', async () => {
  const kept = globalThis.localStorage; for (const [screen, word] of [[{ read: { only: true } }, /only shows the house/], [{ profile: 'barn', room: [] }, /An adult controls this/]]) {
    globalThis.localStorage = { getItem: (k) => (k === 'sg_hus_skarm_id' ? 's1' : null), setItem() {}, removeItem() {} }; const h = home({ kitchen: {}, living: {} }); h.connection = {}; h.callWS = async () => ({ exists: true, value: { displays: { s1: screen } } }); let no = ''; const root = document.createElement('div'); body.append(root);
    assert.equal(await openFrom(root, P + 'kitchen', { hass: () => h, rules: () => ({}), no: (x) => { no = x; } }), null); assert.match(no, word); assert.equal(root.querySelectorAll('dialog').length, 0); }
  globalThis.localStorage = kept;
});
test('everything that can be pressed is at least 44 px, sizes follow the text, and nothing moves for those who asked for less motion', () => {
  assert.match(CSS, /\.pr button\{min-height:44px;min-width:44px/); assert.match(CSS, /\.pr \.pr-v input\{[^}]*height:44px/); assert.ok(!/font-size:[\d.]+px/.test(CSS)); assert.ok(!/(?<!min-|max-)height:\d{3,}px/.test(CSS)); assert.match(CSS, /:focus-visible\{outline:3px solid/); assert.ok(!/white-space:nowrap/.test(CSS)); assert.match(CSS, /prefers-reduced-motion:no-preference\)\{\.pr\[open\]/);
});

// ---------- Home ----------
test('Home has the button while something plays and while it is quiet, but not for a lonely speaker', () => {
  const h = home({ kitchen: { state: 'playing', title: 'Song' }, living: {} }), html = H.tilesHtml(h, { media: [P + 'kitchen'] }, Date.now()); assert.match(html, /data-act="rooms" data-e="media_player\.kitchen"[^>]*aria-label="Play in more rooms"/); h.put('kitchen', 'idle'); assert.match(H.tilesHtml(h, { media: [P + 'kitchen'] }, Date.now()), /Nothing is playing.*data-act="rooms"/);
  assert.ok(!/data-act="rooms"/.test(H.tilesHtml(home({ kitchen: { state: 'playing' } }), {}, Date.now()))); assert.match(H.tilesHtml(h, { media: [P + 'kitchen'] }, Date.now(), 1), /data-act="rooms"[^>]*aria-disabled="true"/);
});

// ---------- the player in 3D ----------
test('the player in 3D: the button lies under Play and Pause, also while nothing plays, and a screen that may not is as before', async () => {
  const { PlayerPanel } = await import(F + 'player-panel.js'), h = home({ kitchen: { state: 'playing', title: 'Song' }, living: {} }), root = document.createElement('div'); body.append(root); const said = []; let only = false, travel = false;
  const k = { _hass: h, _name: (e) => e, _stat: (e) => h.states[e], shadowRoot: root, profileAllows: () => !only, _isHidden: () => false, _fn: { only: () => only, profile: () => '' }, _interlockMedd: () => said.push('no'), _moreInfo() {}, _data: {}, _fmStorage: {}, _sheet: { v: { id: 'player' } },
    _control: { responding: (e) => !['unavailable', 'unknown'].includes(h.states[e].state), controllable: () => 'speaker', timeTravel: () => travel, blocked: () => only, breaker: () => '', service: async (d, s, e, data, o) => { try { await h.callService(d, s, { entity_id: e, ...data }); return true; } catch (x) { o.refused(x); return false; } } } };
  const p = new PlayerPanel(k); p.ent = P + 'kitchen'; let html = p.html(); assert.ok(html.indexOf('data-m="pause"') < html.indexOf('data-m="rooms"') && html.indexOf('data-m="rooms"') < html.indexOf('id="sgs-vol"')); assert.ok(!/data-g=/.test(html)); for (const s of ['idle', 'off']) { h.put('kitchen', s); assert.match(p.html(), /data-m="rooms"/, s); } h.put('kitchen', 'unavailable'); assert.ok(!/data-m="rooms"/.test(p.html())); h.put('kitchen', 'playing');
  await p.openRooms(P + 'kitchen'); const box = () => root.querySelectorAll('dialog').length; assert.equal(box(), 1); root.querySelectorAll('.pr-c').find((b) => /Living/.test(b.textContent)).click(); await wait(3); assert.deepEqual(h.sent, [['media_player', 'join', 'kitchen', 'living']]); travel = true; p.rooms.update(); assert.equal(box(), 0); travel = false;   // back in time nothing is controlled
  only = true; await p.openRooms(P + 'kitchen'); assert.equal(box(), 0); await p.openUp(P + 'kitchen'); assert.deepEqual(said, ['no']);
});
test('two entities at the same thing in the drawing are one speaker, also when their devices have different names', () => { const h = home({ kitchen: {}, box: { platform: 'music_assistant', device: 'Player 7' } }), things = { [P + 'kitchen']: 'fm_1', [P + 'box']: 'fm_1' }; assert.equal(S.speakerList(h).length, 2); assert.equal(S.speakerList(h, { things }).length, 1); });
test('Home: the sheet opens there, Back closes it, an alarm and another tab too, and guest mode still plays music', async () => {
  const h = home({ kitchen: { state: 'playing' }, living: {} }), card = { hass: h, config: {}, seen: new Map(), hides: 'guest', lost: 0, redraw() {}, say: (x) => { card.said = x; } }, v = new H.HomeView(card); body.append(v.el); const before = (v.dialog = { open: false }), box = () => v.el.querySelectorAll('.pr').length;
  await v.openRooms(P + 'kitchen'); assert.deepEqual([box(), v.dialog.open, v.dialog.className], [1, true, 'pr']); v.el.querySelectorAll('.pr-c').find((b) => /Living/.test(b.textContent)).click(); await wait(3); assert.equal(h.sent.length, 1); v.followRooms(false); assert.equal(v.el.querySelectorAll('.pr-c').filter((b) => b.getAttribute('aria-checked') === 'true').length, 3);
  v.dialog.close(); assert.deepEqual([box(), v.many, v.dialog === before], [0, null, true]); await v.openRooms(P + 'kitchen'); v.followRooms(true); assert.equal(box(), 0); await v.openRooms(P + 'kitchen'); v.hide(); assert.equal(box(), 0);
});
