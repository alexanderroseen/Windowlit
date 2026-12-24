// The colour rules of the dashboard, tab by tab: an icon is neutral, amber (lit) is on or worth seeing, coral (alert) has to be done, green (ok) is fine. A colour is never alone.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} }; globalThis.localStorage ??= { getItem: () => null, setItem() {} }; globalThis.location ??= { href: 'http://x/', hash: '', pathname: '/home/0' };
const F = '../custom_components/windowlit/www/windowlit/fn/', DIR = new URL(F, import.meta.url);
const [S, H, D, M, C, E, A, R, L] = await Promise.all(['state', 'home', 'card', 'more', 'care', 'evening', 'away', 'rooms', 'lighting'].map((n) => import(`${F}dashboard-${n}.js`)));
const NOW = new Date(2026, 11, 23, 22, 3).getTime(), AT = new Date(2026, 11, 23, 21, 40).toISOString(), DAY = 864e5;
const home = (list) => ({ connected: true, language: 'en', locale: { language: 'en', time_format: '24' }, user: {}, entities: {}, devices: {}, areas: {}, states: Object.fromEntries(Object.entries(list).map(([e, v]) => { const [state, attributes = {}] = [].concat(v); return [e, { entity_id: e, state, attributes, last_changed: AT }]; })) });
const CALM = { 'lock.front': ['locked', { friendly_name: 'Front door' }], 'binary_sensor.d': ['off', { device_class: 'door', friendly_name: 'Terrace door' }] };
const lamps = (on) => ({ on, out: 0, other: 0, quiet: 0, silent: 0 });
/** The rows of a piece of markup: the class of the first icon, whether there is a tick, and the words. */
const rows = (html, cut) => html.split(cut).slice(1).map((x) => { const svg = x.match(/<svg[^>]*class="([^"]*)"/); return { icon: svg ? svg[1].split(' ').filter((c) => c !== 'sg-i').join(' ') : null, tick: /sg-i ok"/.test(x) || /class="v fine"/.test(x), words: x.replace(/^[^>]*>/, '').replace(/<[^>]*>/g, ' ').trim() }; });

// Coloured text only lies on a card. On the background itself there are signs, which need 3:1.
test('the colours: text and signs can be read in both themes', () => {
  const lum = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)).reduce((a, x, i) => a + x * [0.2126, 0.7152, 0.0722][i], 0);
  const k = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  for (const [n, T] of [['dark', D.DARK], ['light', D.LIGHT]]) for (const c of ['lit', 'alert', 'ok']) for (const [b, min] of [['card', 4.5], ['inset', 4.5], ['bg', 3]]) assert.ok(k(T[c], T[b]) >= min, `${n} ${c} on ${b}: ${k(T[c], T[b]).toFixed(2)}`);
  assert.deepEqual(Object.keys(D.DARK), Object.keys(D.LIGHT)); for (const T of [D.DARK, D.LIGHT]) assert.equal(new Set([T.lit, T.alert, T.ok, T.dim, T.text]).size, 5);
});

test('no tab has colours of its own: only the names, and what lies on a picture or behind a dialog', () => {
  const free = new Set(['#000', '#ecebe8', 'rgba(18,18,18,.86)', 'rgba(0,0,0,.6)', '#8886', '#8882', '#888']);   // a caption on a photo, a backdrop, and what Electricity falls back on outside the dashboard
  for (const f of readdirSync(DIR).filter((x) => /^dashboard-.*\.js$/.test(x) && x !== 'dashboard-card.js')) {
    const css = (readFileSync(new URL(f, DIR), 'utf8').match(/export const CSS = [^;]*?`[\s\S]*?`;/g) || []).join('');
    assert.deepEqual([...css.matchAll(/#[0-9a-f]{3,8}\b(?=[^{}]*\})|(?:rgba?|hsla?)\([^)]*\)/gi)].map((m) => m[0]).filter((c) => !free.has(c)), [], f);
    for (const [, sel, body] of css.matchAll(/([^{}]*)\{([^{}]*)\}/g)) for (const [, c] of body.matchAll(/var\(--d-(lit|alert|ok)\)/g)) assert.match(sel, { lit: /\.lit|\.on\b|\.see|aria-checked=true|\.dim i::before|\.missed/, alert: /alert|\.mark|\.guard/, ok: /\.ok|\.fine/ }[c], `${f}: ${sel.trim()} has ${c}`);
  }
});

test('Home: what is fine has a green tick, what is on is amber, what has to be done is coral, all else is neutral', () => {
  const at = (list, c = {}, on = 0) => { const h = home({ ...CALM, ...list }); return rows(H.stateHtml(h, S.homeNow(h, c, { now: NOW }), lamps(on)), /<(?=(?:button|div)[^>]*class="(?:row|act)[ "])/); }, by = (l, w) => l.find((r) => r.words.includes(w));
  const c = { parcels: 'sensor.p', bins: 'calendar.b', chores: [{ entity: 'input_boolean.x', name: 'Empty the washer' }] }, bin = (d) => ({ 'calendar.b': ['off', { message: 'Bin B', start_time: new Date(NOW + d * DAY).toISOString() }] });
  const calm = at({ 'sensor.p': '0', ...bin(4), 'input_boolean.x': 'off' }, c); for (const w of ['Front door', 'Doors and windows']) { assert.equal(by(calm, w).icon, ''); assert.ok(by(calm, w).tick, w); }
  assert.equal(by(calm, 'Lights').icon, ''); assert.equal(by(calm, 'Bin B').icon, ''); assert.ok(calm.every((r) => r.icon === ''), 'calm: no icon has a colour');
  const seen = at({ 'sensor.p': '2', ...bin(1), 'input_boolean.x': 'off' }, c, 3); for (const w of ['Lights', 'Parcels', 'Bin B']) { assert.equal(by(seen, w).icon, 'lit', w); assert.ok(!by(seen, w).tick); }
  const html = (list, conf = {}) => { const h = home({ ...CALM, ...list }); return H.stateHtml(h, S.homeNow(h, conf, { now: NOW }), lamps(0)); };
  assert.match(html({ 'lock.front': 'unlocked' }), /class="act alert"/); assert.match(html({ 'lock.front': 'unavailable' }), /class="act alert"/); assert.match(html({ 'input_boolean.x': 'on' }, c), /class="act see"/); assert.ok(!/class="act alert"/.test(html({ 'input_boolean.x': 'on' }, c)));
  assert.match(html({ 'input_boolean.x': 'on' }, c), /sg-i fine[\s\S]*The rest is calm/);
  const h = home(CALM); assert.ok(!/sg-i ok"/.test(H.stateHtml(h, S.homeNow(h, {}, { now: NOW }), 0, '21:40')), 'nothing is promised without contact');
  const play = (s) => H.tilesHtml(home({ 'media_player.k': [s, { friendly_name: 'Kitchen', media_title: 'Song' }] }), { media: 'media_player.k' }, NOW); assert.match(play('playing'), /sg-i lit[^>]*><path d="M9 18V6/, 'a note, and not the sign for an icon that is missing'); assert.ok(!/sg-i lit/.test(play('paused')));
});

test('Home: the sheets follow the same rules', () => {
  const w = { answer: 'x', lines: [], rows: [['alarm', 0, 'Ongoing'], ['alarm', 1, ''], ['lock', 2, 'Unlocked now'], ['door', 3, ''], ['robot', 6, 'Stuck now'], ['lit', 8, 'Lit now'], ['done', 10, '']].map(([key, order, word]) => ({ row: { key, order, word }, icon: 'notice', text: key, word, sub: '21:40' })) };
  const l = rows(A.sheetHtml(home({}), w), /<(?=div class="act")/); assert.deepEqual(l.map((r) => r.icon), ['alert', '', 'alert', '', 'lit', 'lit', '']); for (const [i, r] of l.entries()) if (r.icon) assert.ok(r.words.includes(w.rows[i].word), 'the colour has its word');
  assert.equal(E.eveningRow(home({}), 'night', { n: 2 }).lit, true); assert.ok(!E.eveningRow(home({}), 'night', { n: 0 }).lit);
  const css = H.CSS + E.CSS + A.CSS; for (const s of ['.home .eve.away .act .more>.sg-i.alert{color:var(--d-alert)}', '.home .eve.away .act .more>.sg-i.lit{color:var(--d-lit)}']) assert.ok(css.includes(s), s);
});

test('Rooms and Lighting: amber is a lamp that is lit, and the switch says so too', () => {
  const l = [{ id: 'a', name: 'Kitchen', on: 2, off: 0, quiet: 0, total: 2, usable: ['light.a'], temperature: null, dim: [], dims: false, raw: {} }, { id: 'b', name: 'Hall', on: 0, off: 1, quiet: 0, total: 1, usable: ['light.b'], temperature: null, dim: [], dims: false, raw: {} }];
  const St = { yard: [], list: l, order: { lit: ['a'], off: ['b'], other: [] }, pending: new Map(), dims: new Map(), shown: (x) => x.on > 0, level: () => 100, open: true }, h = home({ 'light.a': 'on', 'light.b': 'off' });
  const r = R.listHtml(h, St, () => null); assert.ok(!/sg-i (lit|alert|ok)/.test(r)); assert.match(r, /aria-checked="true" aria-label="Lights in Kitchen"/); assert.match(r, /aria-checked="false" aria-label="Lights in Hall"/); assert.match(R.CSS, /\.sw\[aria-checked=true\] i\{background:var\(--d-lit\)/); assert.match(r, /2 lights on/);
  const x = L.listHtml(h, St).split('<li').slice(1); assert.match(x[0], /class="ln on"/); assert.ok(x.slice(1).every((y) => !/class="ln on"/.test(y))); assert.match(L.CSS, /\.lights \.ln>\.sg-i\{color:var\(--d-dim\)\}\.lights \.ln\.on>\.sg-i\{color:var\(--d-lit\)\}/);
});

const kind = (state, list, entity = Object.keys(list)) => { const h = home(list), g = M.groupsOf(h, { groups: [{ title: 'g', rows: [{ name: 'r', state, entity }] }] }), s = M.stateOf(h, g[0].rows[0], NOW); return { tone: s.alert ? 'alert' : s.lit ? 'lit' : s.ok ? 'ok' : '', value: s.value, html: M.moreHtml(h, g, 0, NOW) }; };
test('More: every kind of row has the colour of its state, and never two', () => {
  const pm = (v) => ({ 'sensor.a': [v, { device_class: 'pm25', unit_of_measurement: 'µg/m³' }] }), bin = (d) => ({ 'calendar.a': ['off', { message: 'Bin', start_time: new Date(NOW + d * DAY).toISOString() }] });
  const want = [['security', CALM, 'ok'], ['security', { ...CALM, 'lock.front': 'unlocked' }, 'alert'], ['security', { ...CALM, 'lock.front': 'unavailable' }, 'alert'], ['cameras', { 'camera.a': 'idle' }, ''],
    ['cleaning', { 'vacuum.a': 'docked' }, ''], ['cleaning', { 'vacuum.a': 'cleaning' }, 'lit'], ['cleaning', { 'vacuum.a': 'error' }, 'alert'], ['garden', { 'lawn_mower.a': 'mowing' }, 'lit'], ['garden', { 'lawn_mower.a': 'docked' }, ''],
    ['air', pm('6'), 'ok'], ['air', pm('40'), 'lit'], ['todo', { 'todo.a': '2' }, 'lit'], ['todo', { 'todo.a': '0' }, ''], ['appliances', { 'sensor.a': 'run' }, 'lit'], ['appliances', { 'sensor.a': 'ready' }, ''],
    ['music', { 'media_player.a': ['playing', { friendly_name: 'Kitchen' }] }, 'lit'], ['music', { 'media_player.a': 'off' }, ''], ['parcels', { 'sensor.a': '1' }, 'lit'], ['parcels', { 'sensor.a': '0' }, ''], ['bins', bin(1), 'lit'], ['bins', bin(5), ''],
    ['car', { 'sensor.a': '300' }, ''], ['outdoor', { 'light.a': 'on' }, 'lit'], ['outdoor', { 'light.a': 'off' }, ''], ['bath', { 'climate.a': ['heat', { current_temperature: 38, hvac_action: 'heating' }] }, 'lit'], ['bath', { 'climate.a': ['heat', { current_temperature: 38, hvac_action: 'idle' }] }, ''],
    ['plants', { 'plant.a': 'ok' }, 'ok'], ['plants', { 'plant.a': 'problem' }, 'alert'], ['plants', { 'plant.a': 'ok', 'plant.b': 'unavailable' }, ''], ['power', { 'sensor.a': '500' }, ''], ['lights', { 'light.a': 'on' }, 'lit'], ['lights', { 'light.a': 'off' }, ''],
    [undefined, { 'switch.a': 'on' }, 'lit'], [undefined, { 'switch.a': 'off' }, ''], [undefined, { 'update.a': 'on' }, 'lit'], [undefined, { 'update.a': 'off' }, ''], [undefined, { 'sensor.a': '7' }, '']];
  for (const [k, list, tone] of want) {
    const r = kind(k, list), n = `${k} ${JSON.stringify(list)}`; assert.equal(r.tone, tone, n); assert.ok(r.value, n + ' has words');
    assert.equal(/sg-i lit"/.test(r.html), tone === 'lit', n + ': amber icon'); assert.equal(/class="v mark"/.test(r.html), tone === 'alert', n + ': framed, with a warning sign'); assert.equal(/class="v fine"><svg/.test(r.html), tone === 'ok', n + ': tick');
  }
  for (const k of Object.keys(M.KINDS)) if (!want.some((w) => w[0] === k)) assert.ok(['events', 'care', 'devices', 'plain'].includes(k), `${k} has no rule here`);
  for (const [, list] of want) for (const e of Object.keys(list)) { const r = kind(undefined, { [e]: 'unavailable' }); assert.ok(r.tone === '' || r.tone === 'alert', `${e} without an answer is never fine and never on`); }
});

test('More, Care: a guard that falls silent is coral, nothing to do is green with a tick, the rest is neutral', () => {
  const n = { silent: [{ id: 'a', entity: 'lock.a', name: 'Lock', guard: true, facts: '', when: '' }, { id: 'b', entity: 'sensor.b', name: 'Sensor', facts: '', when: '' }], battery: [], parts: [], long: [], unknown: [], count: 2 };
  const html = C.careHtml(home({}), n, 0, NOW); assert.equal((html.match(/class="r guard"/g) || []).length, 1); assert.ok(!/sg-i (lit|ok|alert)/.test(html)); assert.match(C.careHtml(home({}), { ...n, silent: [], count: 0 }, 0, NOW), /class="card fine"><svg[\s\S]*Nothing needs doing/);
  assert.match(C.CSS, /\.guard>\.sg-i:first-child\{color:var\(--d-alert\)\}/); assert.match(C.CSS, /\.fine>\.sg-i\{color:var\(--d-ok\)\}/);
});
