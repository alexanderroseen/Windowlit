// A room says the same temperature everywhere, and a state is told in the language of the card, also to a person whose Home Assistant speaks another.
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.self ??= globalThis; globalThis.location ??= { href: 'http://home.invalid/' };
const W = '../custom_components/windowlit/www/windowlit/fn/', { cardWord, stateWord } = await import(W + 'text.js'), L = await import(W + 'lang.js'), { roomTemp } = await import(W + 'quick-badges.js'),
  { roomFacts } = await import(W + 'room-facts.js'), { roomTempFromHA } = await import(W + 'planbuild.js'), { roomStates } = await import(W + 'quick-room-state.js');

const thermo = (state, more = {}) => ({ state, attributes: { device_class: 'temperature', unit_of_measurement: '°C', ...more } });
const garage = (over = {}) => ({ language: 'en', areas: { g: { area_id: 'g', name: 'Garage', ...over } }, devices: { door: { area_id: 'g' }, th: { area_id: 'g' }, far: { area_id: 'x' } },
  entities: Object.fromEntries([['sensor.a_door_device_temperature', 'door'], ['binary_sensor.a_door', 'door'], ['sensor.thermometer_temperature', 'th'], ['sensor.thermometer_humidity', 'th'], ['sensor.far', 'far']].map(([e, d]) => [e, { entity_id: e, device_id: d }])),
  states: { 'sensor.a_door_device_temperature': thermo('16'), 'binary_sensor.a_door': { state: 'off', attributes: { device_class: 'door' } }, 'sensor.thermometer_temperature': thermo('14.8'), 'sensor.thermometer_humidity': { state: '60', attributes: { device_class: 'humidity' } }, 'sensor.far': thermo('9') } });

test('the thermometer of the room goes before the one inside a door sensor, in every view', () => {
  const h = garage(), d = { drawn: true, regions: { g: 'r1' }, roomGroups: [{ id: 'r1' }] };
  assert.equal(roomFacts(h, 'g').temperature.value, 14.8); assert.equal(roomTemp(h, 'g'), 14.8);
  assert.equal(roomStates(h, [{ id: 'r1', area_id: 'g', light: [], poly: [[0, 0], [1, 0], [1, 1], [0, 1]] }], { width: 900, height: 600 }).rooms[0].temperature.value, 14.8);
  roomTempFromHA(d, h); assert.equal(d.roomGroups[0].temp, 'sensor.thermometer_temperature');
});
test('the sensor chosen for the area wins, also from another area, and a room without a thermometer says nothing', () => {
  assert.equal(roomTemp(garage({ temperature_entity_id: 'sensor.far' }), 'g'), 9); assert.equal(roomTemp(garage(), 'nowhere'), null); assert.equal(roomTemp(garage(), null), null);
  const h = garage(); h.states['sensor.thermometer_temperature'].state = 'unavailable'; assert.equal(roomTemp(h, 'g'), 16, 'the next best while it is silent');
});

const S = (entity_id, state, device_class) => ({ entity_id, state, attributes: { device_class } });
test('Home Assistant in English and the card in Swedish: the words are Swedish', async () => {
  const old = globalThis.fetch, pack = { Closed: 'Stängd', Idle: 'Väntar', Off: 'Av', Paused: 'Pausad', 'Opening (state)': 'Öppnar', 'Clear (sensor)': 'Inget upptäckt', Open: 'Öppen' };
  const h = { callWS: async (m) => (/data_info/.test(m.type) ? { url: '/d/', files: { 'lang/sv.json': 1 } } : { language: 'auto' }), connection: {}, language: 'en', locale: { language: 'en' }, formatEntityState: (s) => 'HA ' + s.state, states: {} };
  globalThis.fetch = async () => ({ ok: true, json: async () => pack }); L.setLanguage('sv');
  try {
    await L.loadLanguage(h); assert.equal(L.lang(h), 'sv');
    for (const [s, w] of [[S('cover.a', 'closed'), 'Stängd'], [S('media_player.a', 'idle'), 'Väntar'], [S('switch.a', 'off'), 'Av'], [S('media_player.a', 'paused'), 'Pausad'], [S('cover.a', 'opening'), 'Öppnar'], [S('binary_sensor.a', 'on', 'door'), 'Öppen'], [S('binary_sensor.a', 'off', 'motion'), 'Inget upptäckt']]) assert.equal(stateWord(h, s), w);
    assert.equal(stateWord(h, S('sensor.t', '12.5')), 'HA 12.5', 'a number is written by Home Assistant'); assert.equal(stateWord(h, S('input_select.a', 'off')), 'HA off', 'what someone has written is left alone');
    const sv = { ...h, locale: { language: 'sv' } }; assert.equal(cardWord(sv, S('cover.a', 'closed')), ''); assert.equal(stateWord(sv, S('cover.a', 'closed')), 'HA closed', 'the same language: Home Assistant has the better word');
  } finally { L.setLanguage(''); globalThis.fetch = old; }
  assert.equal(stateWord(null, S('cover.a', 'opening')), 'Opening'); assert.equal(stateWord(null, S('sensor.a', 'constructor')), 'constructor');
});
