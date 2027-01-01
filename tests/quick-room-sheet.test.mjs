import test from 'node:test';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} }; globalThis.localStorage ??= { getItem: () => null, setItem() {} };
const S = await import('../custom_components/windowlit/www/windowlit/fn/quick-room-sheet.js');
const T = await import('../custom_components/windowlit/www/windowlit/fn/quick-lamp-sheet.js'), C = await import('../custom_components/windowlit/www/windowlit/fn/quick-room-list.js');
const { nameOnce } = await import('../custom_components/windowlit/www/windowlit/fn/text.js');
const { normalize, toYaml } = await import('../custom_components/windowlit/www/windowlit/fn/quick-model.js');

function home(more = {}) {
  const dim = { supported_color_modes: ['brightness'] }, list = { 'light.a': ['on', { friendly_name: 'Kitchen Window', brightness: 102, ...dim }], 'light.b': ['off', { friendly_name: 'Kitchen Island', ...dim }], 'light.c': ['on', { friendly_name: 'Kitchen Fridge', supported_color_modes: ['onoff'] }],
    'light.d': ['unavailable', { friendly_name: 'Kitchen Ceiling' }], 'sensor.t': ['21.44', { device_class: 'temperature', unit_of_measurement: '\u00b0C' }], 'sensor.h': ['38', { device_class: 'humidity', unit_of_measurement: '%' }], ...more };
  return { connected: true, states: Object.fromEntries(Object.entries(list).map(([e, [state, attributes]]) => [e, { entity_id: e, state, attributes }])), entities: Object.fromEntries(Object.keys(list).map((e) => [e, { entity_id: e, area_id: 'k' }])), devices: {}, areas: { k: { name: 'Kitchen' } } };
}
const room = (o = {}) => ({ id: 'k', nameLabel: 'Kitchen', lights: ['light.a', 'light.b', 'light.c', 'light.d'], raw: '0.2,0.2 0.5,0.2 0.5,0.5 0.2,0.5', lamps: [{ entity: 'light.a', xy: [0.25, 0.25] }, { entity: 'light.b', xy: [0.45, 0.45] }, { entity: 'light.c', xy: [0.452, 0.452] }], ...o });
const pic = { fa: 1.5, img: (css) => `<img style="${css}">` }, draw = (h, r = room(), st = {}, view = [390, 844], p = pic) => S.sheet(h, r, st, p, view).html;

test('an upright phone: the picture is at most a third of the height, also on a small or a very tall one', () => {
  for (const [w, h] of [[320, 480], [390, 844], [430, 932], [768, 1024], [600, 400]]) { const s = S.size(w, h); assert.equal(s.wide, false); assert.ok(s.H <= Math.ceil(h / 3), `${w} x ${h}: ${s.H}`); }
  const wide = S.size(1280, 800); assert.ok(wide.wide && wide.W < wide.w && wide.h <= 800); assert.equal(S.size(1280, 800, false).wide, false, 'without a picture there is nothing to stand beside the list');
});

test('the crop has the shape of the picture area, holds the room and stays inside the house picture', () => {
  for (const [W, H] of [[390, 281], [672, 760], [320, 160]]) for (const p of ['0.2,0.2 0.5,0.2 0.5,0.5 0.2,0.5', '0.0,0.8 0.12,0.8 0.12,1 0,1', '0.7,0.1 1,0.1 1,0.4 0.7,0.4']) {
    const c = S.crop(p, 1.5, W, H), P = p.split(' ').map((q) => q.split(',').map(Number));
    assert.ok(c.own && Math.abs((c.w * 1.5) / c.h - W / H) < 1e-9); assert.ok(c.x >= 0 && c.y >= 0 && c.x + c.w <= 1 + 1e-9 && c.y + c.h <= 1 + 1e-9);
    for (const [x, y] of P) assert.ok(x >= c.x - 1e-9 && x <= c.x + c.w + 1e-9 && y >= c.y - 1e-9 && y <= c.y + c.h + 1e-9, p);
  }
  for (const p of ['', undefined, '0.1,0.1 0.12,0.1 0.12,0.2']) { const c = S.crop(p, 1.5, 390, 281); assert.equal(c.own, false); assert.ok(c.x <= 0 && c.y <= 0 && c.x + c.w >= 1 && c.y + c.h >= 1 - 1e-9, 'the whole house is seen'); }
});

test('dots: no two closer than a finger, and no lamp is lost when they are put together', () => {
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let k = 0; k < 60; k++) { const pts = Array.from({ length: 14 }, (_, i) => ({ x: rnd() * 300, y: rnd() * 200, ids: ['l' + i] })), c = S.cluster(pts);
    for (let i = 0; i < c.length; i++) for (let j = i + 1; j < c.length; j++) assert.ok(Math.hypot(c[i].x - c[j].x, c[i].y - c[j].y) >= S.TOUCH);
    assert.deepEqual(c.flatMap((p) => p.ids).sort(), pts.flatMap((p) => p.ids).sort()); }
  const html = draw(home()); assert.equal((html.match(/data-sheet="dot"/g) || []).length, 2); assert.match(html, /data-ids="light.b,light.c"[^>]*aria-label="2 lights, 1 on: show in the list"/);
});

test('the list holds every lamp of the room, also those the picture cannot show', () => {
  const html = draw(home(), room({ lamps: [] })); assert.ok(!html.includes('data-sheet="dot"')); for (const e of ['a', 'b', 'c', 'd']) assert.ok(html.includes(`data-lamp="light.${e}"`), e);
  assert.match(html, /2 of 3 on/); assert.match(html, /<h3>Kitchen<\/h3><p>21\.4 \u00b0C \u00b7 humidity 38\u00a0%<\/p>/);
  const gone = html.slice(html.indexOf('data-lamp="light.d"')); assert.ok(gone.includes('Not responding') && !gone.slice(0, gone.indexOf('</li>')).includes('role="switch"'));
});

test('a chosen lamp is marked in both places, and its slider opens in the row', () => {
  const html = draw(home(), room(), { sel: ['light.a'], dim: 'light.a' }); assert.equal((html.match(/ vald/g) || []).length, 2);
  assert.match(html, /aria-expanded="true"/); assert.match(html, /type="range"[^>]*value="40" data-dim="light.a"/);
  assert.ok(!draw(home(), room(), { dim: 'light.c' }).includes('type="range"'), 'a lamp that cannot be dimmed has no slider');
});

test('the order of the lamps stays while the sheet is open', () => {
  const st = {}, h = home(); draw(h, room(), st); const before = st.order; h.states['light.b'].state = 'on'; h.states['light.a'].state = 'off'; draw(h, room(), st); assert.equal(st.order, before);
});

test('the other things of the room: only what it has, and nothing that lets someone in', () => {
  assert.ok(!draw(home()).includes('Also in the room'));
  const h = home({ 'cover.blind': ['open', { friendly_name: 'Blind', device_class: 'blind', supported_features: 15 }], 'cover.gate': ['closed', { friendly_name: 'Garage', device_class: 'garage', supported_features: 3 }], 'fan.f': ['on', { friendly_name: 'Fan' }], 'binary_sensor.w': ['off', { friendly_name: 'Window', device_class: 'window' }], 'sensor.power': ['12', { friendly_name: 'Power' }] }), html = draw(h);
  assert.ok(html.includes('data-s="close_cover"') && !html.includes('data-s="open_cover"') && !html.includes('Power')); assert.match(html, /role="switch" data-sheet="sw" data-e="fan.f" aria-checked="true"/);
  assert.deepEqual(S.command(h, 'cover.blind', 'close_cover'), ['cover', 'close_cover', { entity_id: 'cover.blind' }]); assert.equal(S.command(h, 'cover.gate', 'open_cover'), null); assert.equal(S.command(h, 'cover.blind', 'toggle'), null);
  assert.deepEqual(S.command(h, 'fan.f'), ['fan', 'turn_off', { entity_id: 'fan.f' }]); assert.equal(S.command(h, 'binary_sensor.w'), null);
});

test('without a picture, without lights and with odd names the sheet still stands', () => {
  const html = draw(home(), room({ lights: [], raw: '', lamps: [], nameLabel: '<b>x' }), {}, [390, 844], null); assert.ok(html.includes('No lights') && !html.includes('rs-b"') && !html.includes('<b>x') && !html.includes('data-sheet="toggle"'));
});

test('the setting: the list is the default, the picture is a choice, and it survives being saved', () => {
  assert.equal(normalize({}).image.sheet, 'list'); const m = normalize({ image: { room_sheet: 'picture' } }); assert.equal(m.image.sheet, 'picture'); assert.equal(toYaml(m).image.room_sheet, 'picture'); assert.equal(toYaml(normalize({})).image, undefined);
});

test('a new card from the picker opens a room with its picture, a card without the setting keeps its list', async () => {
  const src = readFileSync(new URL('../custom_components/windowlit/www/windowlit/fn/quick-card.js', import.meta.url), 'utf8'), stub = src.match(/static getStubConfig\(\) \{ return (\{.*?\}); \}/)[1];
  const c = new Function('t', `return ${stub}`)((h, x) => x); assert.equal(normalize(c).image.sheet, 'picture'); assert.equal(normalize({ ...c, image: undefined }).image.sheet, 'list');
});

test('a real home: a lamp\'s own switches are left out, silent things are folded away, and a shared area is called by its name', () => {
  const h = home({ 'switch.lamp_power': ['on', { friendly_name: 'Fridge Power Switch' }], 'cover.r': ['closed', { friendly_name: 'Left door Left door', device_class: 'garage' }], 'fan.x': ['unavailable', { friendly_name: 'Speaker' }] });
  h.entities['light.c'].device_id = 'd1'; h.entities['switch.lamp_power'].device_id = 'd1';
  const html = draw(h); assert.ok(!html.includes('Power Switch') && html.includes('<b>Left door</b>') && !html.includes('Speaker')); assert.match(html, /aria-expanded="false">1 thing is not responding/); assert.ok(draw(h, room(), { gone: true }).includes('Speaker'));
  h.entities['light.z'] = { entity_id: 'light.z', area_id: 'k' }; const both = S.sheet(h, room(), {}, pic, [390, 844], { rooms: [room(), room({ id: 'g', lights: ['light.z'] })] }).html;
  assert.ok(both.includes('Also in Kitchen') && !both.includes('Also in the room'));
});

test('beside the list a wide room makes the sheet lower, never lower than 560 pixels or higher than the screen', () => {
  assert.equal(S.size(1280, 800, true, 3).h, 560); assert.equal(S.size(1280, 800, true, 0.5).h, 760); assert.equal(S.size(900, 500, true, 3).h, 468);
});
test('the dots sit on their lamps also when the house does not fill its frame, as on a phone', () => {
  const h = home(), c = S.crop(room().raw, 1.5, 390, 280), whole = S.dotsIn(h, room({ poly: room().raw }), c, 390, 280); assert.ok(whole.length);
  for (const f of [{ ox: 0.3, oy: 0, w: 0.4, h: 1 }, { ox: 0, oy: 0.35, w: 1, h: 0.3 }, { ox: -0.2, oy: 0, w: 1.4, h: 1 }]) {
    const put = ([x, y]) => [f.ox + x * f.w, f.oy + y * f.h], moved = { poly: room().raw.split(' ').map((q) => put(q.split(',').map(Number)).map((v) => v.toFixed(4)).join()).join(' '), lamps: room().lamps.map((l) => ({ ...l, xy: put(l.xy) })) };
    const got = S.dotsIn(h, room(moved), c, 390, 280); assert.equal(got.length, whole.length); got.forEach((d, i) => { assert.deepEqual(d.ids, whole[i].ids); assert.ok(Math.hypot(d.x - whole[i].x, d.y - whole[i].y) < 1.5, `${d.x} ${whole[i].x}`); });
  }
});

const heat = (climates) => ({ language: 'en', areas: { hall: { area_id: 'hall', name: 'Hall' }, shed: { area_id: 'shed', name: 'Shed' }, yard: { area_id: 'yard', name: 'Garden' } }, devices: { tub: { name: 'Bestway Spa' } },
  states: { 'light.h': { state: 'on', attributes: {} }, ...Object.fromEntries(Object.entries(climates).map(([e, [, now, name, goal = 21]]) => [e, { state: 'heat', attributes: { friendly_name: name, current_temperature: now, temperature: goal } }])) },
  entities: { 'light.h': { area_id: 'hall' }, ...Object.fromEntries(Object.entries(climates).map(([e, [area, , , , more]]) => [e, { area_id: area, ...more }])) } });
test('a name written twice is said once by the same rule as everywhere else', () => {
  const name = (n) => draw(home({ 'cover.r': ['closed', { friendly_name: n, device_class: 'garage' }] })).match(/data-e="cover\.r"[^]*?<b>(.*?)<\/b>/)[1];
  for (const n of ['Left door Left door', 'TV TV', 'Lamp 1 Lamp 2']) assert.equal(name(n), nameOnce(n), n);
  assert.doesNotMatch(readFileSync(new URL('../custom_components/windowlit/www/windowlit/fn/quick-room-sheet.js', import.meta.url), 'utf8'), /\\1\$/, 'no rule of its own');
});

const HALL = [{ id: 'hall', nameLabel: 'Hall', lights: ['light.h'] }, { id: 'outdoor', nameLabel: 'Garden', lights: [] }];
test('the climate badge is the thermostat of a room in the picture, never the hot tub', () => {
  const tub = { 'climate.spa_thermostat': ['yard', 39, 'Spa Thermostat', 39] };
  assert.equal(C.climateText(heat(tub), HALL), ''); assert.equal(C.climateText(heat(tub)), '', 'also before the rooms are known');
  assert.equal(C.climateText(heat({ ...tub, 'climate.hall': ['hall', 20.5, 'Hall'] }), HALL), '20.5° · target 21°');
  for (const n of ['Spabad', 'Pool heater', 'Frysskåp', 'Badtunna', 'Varmvattenberedare', 'Water heater']) assert.equal(C.climateText(heat({ 'climate.x': ['hall', 39, n] }), HALL), '', n);
  assert.equal(C.climateText(heat({ 'climate.x': ['hall', 39, 'Heater', 39, { device_id: 'tub' }] }), HALL), '', 'the device says what it is');
  assert.match(C.climateText(heat({ 'climate.x': ['hall', 24, 'Pool room'] }), HALL), /^24°/);
  for (const a of ['shed', 'yard', null]) assert.equal(C.climateText(heat({ 'climate.x': [a, 20, 'Heater'] }), HALL), '', String(a));
  assert.equal(C.climateText(heat({ 'climate.x': ['hall', null, 'Heater'] }), HALL), '', 'no reading is not 0°'); assert.equal(C.climateText(heat({ 'climate.x': ['hall', 20, 'Heater', null] }), HALL), '20°');
  const both = heat({ ...tub, 'climate.hall': ['hall', 20.5, 'Hall'] }); assert.match(C.climateText(both, HALL, 'climate.spa_thermostat'), /^39°/, 'the own setting goes first'); assert.equal(C.climateText(both, HALL, 'climate.gone'), '');
});

test('a lamp tile: the level once, the name broken between words, and a fill as high as the tile', () => {
  const h = { language: 'en', states: { 'light.a': { state: 'on', attributes: { friendly_name: 'TV vardagsrum <Loungebelysning>', brightness: 138, supported_color_modes: ['brightness'] } } } };
  const html = T.tile(h, 'light.a', ''), seen = html.replace(/<[^>]*>/g, ''); assert.equal(seen.match(/%/g).length, 1); assert.ok(seen.replaceAll('\u00ad', '').includes('TV vardagsrum &lt;Loungebelysning&gt;'));
  assert.equal(T.words('Hall lamp'), 'Hall lamp'); assert.equal(T.words('vardagsrum'), '<span class="wd">var\u00addags\u00adrum</span>'); assert.ok(!T.words('kitchenette').includes('c\u00adh'));
  assert.ok(!/anywhere/.test(T.CSS)); assert.match(T.CSS, /li\.lb\{display:grid/, 'the tile fills its place in the row'); assert.match(T.CSS, /grid-auto-rows:max-content/);
  const row = draw(home()).match(/data-lamp="light\.a".*?<\/li>/s)[0].replace(/<[^>]*>/g, ''); assert.equal(row.match(/%/g).length, 1, 'the room sheet says it once as well');
});

test('besides the lamps a room lists each thing once, and no settings', async () => {
  const { thingsOf } = await import('../custom_components/windowlit/www/windowlit/fn/quick-room-sheet.js'), states = {}, entities = {};
  const add = (id, state, name, device, x = {}) => { states[id] = { entity_id: id, state, attributes: { friendly_name: name, ...x } }; entities[id] = { entity_id: id, device_id: device }; return { entity: id, available: state !== 'unavailable' }; };
  const media = [add('media_player.tv', 'off', 'TV', 'd1', { device_class: 'tv' }), add('media_player.tv_cast', 'idle', ' TV', 'd2'), add('media_player.a', 'idle', 'Speaker', 'd3'), add('media_player.b', 'paused', 'Speaker', 'd4'), add('media_player.c', 'playing', 'speaker', 'd5'), add('media_player.quiet', 'idle', 'Kitchen', 'd6'), add('media_player.gone', 'unavailable', 'Old one', 'd7')];
  const wash = ['power', 'soak', 'steam', 'night', 'extra_water', 'ironing'].map((n) => add('switch.washer_' + n, 'off', n, 'd8')), others = [...wash, add('switch.router_polling', 'on', 'Polling', 'd9'), add('switch.pump', 'on', 'Pump', 'd10'), add('switch.fan', 'unavailable', 'Fan', 'd12'), add('camera.clear', 'idle', 'Yard clear', 'd11'), add('camera.fluent', 'idle', 'Yard fluent', 'd11')];
  const r = thingsOf({ states, entities, devices: {} }, { covers: [], climate: [], openings: [], media, others });
  assert.deepEqual(r.here.map((x) => x.entity), ['media_player.tv', 'media_player.c', 'switch.washer_power', 'switch.pump', 'camera.clear']); assert.deepEqual(r.gone.map((x) => x.entity), ['switch.fan']);
});

test('a speaker with two buttons keeps its name and state on one line: the buttons go below on a phone', () => {
  assert.match(S.CSS, /\.ln:has\(>\[data-sheet=rooms\]\)>\.to\{flex-basis:14rem\}/);
});

test('the picture in the list sheet has the whole room inside its box, also when it is higher than the box', () => {
  const kitchen = '0.6759,0.254 0.6899,0.4117 0.519,0.4117 0.5176,0.254', hall = '0.1,0.5 0.9,0.5 0.9,0.56 0.1,0.56', tower = '0.4,0.1 0.5,0.1 0.5,0.9 0.4,0.9';
  for (const fa of [0.75, 1.5]) for (const W of [300, 358, 900]) for (const H of [110, 260]) for (const p of [kitchen, hall, tower]) {
    const { a, css } = S.framed(p, fa, W, H), wide = Math.min(W, H * a), [w, left, top] = css.match(/-?[\d.]+(?=%)/g).map((v) => v / 100), h = wide / a, high = (wide * w) / fa; assert.ok(h <= H + 0.5, `${h} in ${H}`);
    for (const [x, y] of p.split(' ').map((q) => q.split(',').map(Number))) { const X = left * wide + x * wide * w, Y = top * h + y * high; assert.ok(X >= -1 && X <= wide + 1 && (Y >= -1 && Y <= h + 1), JSON.stringify([fa, W, H, p, X, Y, h])); }
  }
});
