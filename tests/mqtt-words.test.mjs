import test from 'node:test';
import assert from 'node:assert/strict';
// The words on the MQTT wire are English, and what was saved with the Swedish ones is still there. Tried against a small broker in memory:
// it keeps retained messages and sends them on like a real one. A real broker is not tried here.
globalThis.self ??= globalThis; globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const D = new TextDecoder(), E = new TextEncoder(), retained = new Map(), sockets = new Set(), sent = [];
const hits = (f, t) => { const a = f.split('/'), b = t.split('/'); return a.length === b.length && a.every((x, i) => x === '+' || x === b[i]); };
const pack = (first, body) => { const len = []; let n = body.length; do { let x = n % 128; n = Math.floor(n / 128); if (n) x |= 128; len.push(x); } while (n); return new Uint8Array([first, ...len, ...body]); };
const message = (t, d) => { const a = E.encode(t); return pack(0x30, [a.length >> 8, a.length & 255, ...a, ...d]); };
globalThis.WebSocket = class {
  constructor() { this.readyState = 0; this.filters = []; sockets.add(this); setTimeout(() => { this.readyState = 1; this.onopen(); }, 0); }
  out(b) { setTimeout(() => this.readyState === 1 && this.onmessage({ data: b.buffer.slice(b.byteOffset, b.byteOffset + b.length) }), 0); }
  close() { this.readyState = 3; sockets.delete(this); }
  send(b) {
    let i = 1, n = 0, m = 1, x; do { x = b[i++]; n += (x & 127) * m; m *= 128; } while (x & 128); const type = b[0] >> 4, p = b.subarray(i, i + n);
    if (type === 1) this.out(new Uint8Array([0x20, 2, 0, 0]));
    if (type === 8) { const f = []; for (let j = 2; j < p.length;) { const l = (p[j] << 8) | p[j + 1]; f.push(D.decode(p.subarray(j + 2, j + 2 + l))); j += l + 3; } this.filters.push(...f); this.out(pack(0x90, [p[0], p[1], ...f.map(() => 0)])); for (const q of f) for (const [t, d] of retained) if (hits(q, t)) this.out(message(t, d)); }
    if (type === 3) { const l = (p[0] << 8) | p[1]; put(D.decode(p.subarray(2, 2 + l)), p.slice(2 + l), !!(b[0] & 1)); }
  }
};
function put(t, d, keep = true) { if (typeof d === 'string') d = E.encode(d); sent.push([t, D.decode(d)]); if (keep) { if (d.length) retained.set(t, d); else retained.delete(t); } for (const s of sockets) if (s.filters.some((f) => hits(f, t))) s.out(message(t, d)); }
const { mqttSource } = await import('../custom_components/windowlit/www/windowlit/datasource/mqtt.js');
const wait = (ms = 25) => new Promise((r) => setTimeout(r, ms)), open = [];
const until = async (ok) => { for (let i = 0; i < 120 && !ok(); i++) await wait(); await wait(); };   // waits for what is to happen, not for the clock; then a moment more, so that one message too many is seen
const card = (o = {}) => { const s = mqttSource({ url: 'ws://broker', house: 'home', display: 'wall', ...o }); open.push(s); return s; };
const OLD = 'sg-hus/home/lagring/', NEW = 'sg-hus/home/storage/', json = (t) => (retained.has(t) ? JSON.parse(D.decode(retained.get(t))) : null);
const clean = () => { for (const s of open.splice(0)) s.close(); retained.clear(); sent.length = 0; };

test('what an earlier version saved is read, and the start does not wait for anything', async (t) => {
  t.after(clean); put(OLD + 'sg_namn', JSON.stringify({ varde: { a: 'Oak' }, ver: 4, of: 'old', t: 10 })); const from = Date.now(), s = card();
  assert.deepEqual(await s.readOut('sg_namn'), { a: 'Oak' }); assert.deepEqual(await s.version('sg_namn'), { '': 4 }); assert.deepEqual(await s.keys(), ['sg_namn']); assert.ok(Date.now() - from < 2000);
});
test('a change is saved with English words only, on top of the old value, which stays for an earlier version', async (t) => {
  t.after(clean); const before = JSON.stringify({ varde: { a: 1 }, ver: 4, of: 'old', t: 10 }); put(OLD + 'sg_namn', before); const s = card(); await s.readOut('sg_namn'); sent.length = 0;
  await s.writeTo('sg_namn', { a: 1, b: 2 }); await wait(); const e = json(NEW + 'sg_namn'); assert.deepEqual(e.value, { a: 1, b: 2 }); assert.equal(e.ver, 5); assert.ok(!('varde' in e)); assert.equal(JSON.stringify(json(OLD + 'sg_namn')), before);
  assert.ok(!sent.some(([topic, x]) => /lagring|redo|styrbara/.test(topic) || /varde/.test(x))); assert.deepEqual(await card().readOut('sg_namn'), { a: 1, b: 2 });
});
test('the newest of the two is used, whichever comes first', async (t) => {
  t.after(clean); put(OLD + 'sg_a', JSON.stringify({ varde: 'old', ver: 3, t: 30 })); put(NEW + 'sg_a', JSON.stringify({ value: 'new', ver: 4, t: 20 }));
  put(NEW + 'sg_b', JSON.stringify({ value: 'new', ver: 2, t: 20 })); put(OLD + 'sg_b', JSON.stringify({ varde: 'old', ver: 7, t: 10 }));
  put(NEW + 'sg_c', JSON.stringify({ value: 'new', ver: 2, t: 20 })); put(OLD + 'sg_c', JSON.stringify({ varde: 'old', ver: 2, t: 20 }));
  const s = card(); assert.equal(await s.readOut('sg_a'), 'new'); assert.equal(await s.readOut('sg_b'), 'old'); assert.equal(await s.readOut('sg_c'), 'new');
  await s.writeTo('sg_b', 'mine'); assert.equal(json(NEW + 'sg_b').ver, 8); assert.equal(await s.readOut('sg_b'), 'mine');
});
test('a removed key does not come back from the old topic, also on the other screen', async (t) => {
  t.after(clean); put(OLD + 'sg_namn', JSON.stringify({ varde: { a: 1 }, ver: 4, t: 10 })); const a = card(), b = card(); await a.readOut('sg_namn'); await a.writeTo('sg_namn', { a: 2 }); await wait(); assert.deepEqual(await b.readOut('sg_namn'), { a: 2 });
  const seen = []; b.follow('sg_namn', (v) => seen.push(v)); await wait(); await a.writeTo('sg_namn', null); await until(() => seen.length > 1);
  assert.equal(json(OLD + 'sg_namn'), null); assert.equal(json(NEW + 'sg_namn'), null); assert.equal(await b.readOut('sg_namn'), null); assert.deepEqual(seen, [{ a: 2 }, null]); assert.equal(await card().readOut('sg_namn'), null);
});
test('a screen follows changes from a new card and from an earlier version, but not an old message that lost', async (t) => {
  t.after(clean); const s = card(), seen = []; await s.readOut('sg_x'); s.follow('sg_x', (v) => seen.push(v)); await wait();
  put(OLD + 'sg_x', JSON.stringify({ varde: 1, ver: 1, t: 1 })); await wait(); put(NEW + 'sg_x', JSON.stringify({ value: 2, ver: 2, t: 2 })); await wait(); put(OLD + 'sg_x', JSON.stringify({ varde: 9, ver: 1, t: 3 })); await wait();
  put(NEW + 'sg_x', '{"other":1}'); put(NEW + 'sg_x', 'not json'); await wait(); assert.deepEqual(seen, [null, 1, 2]);
});
test('the list of what may be controlled is read from both topics, with the field the broker script sends', async (t) => {
  const Z = (n) => put(`homeassistant/light/${n}/light/config`, JSON.stringify({ unique_id: n, name: n, object_id: n, state_topic: 'zigbee2mqtt/' + n, command_topic: `zigbee2mqtt/${n}/set`, schema: 'json', brightness: true, device: { identifiers: [n], name: n } }));
  const blocked = async (topic, body) => { clean(); Z('lamp'); if (topic) put(topic, JSON.stringify(body)); const s = card({ controlPrefix: 'ctl/' }); await s.readOut('sg_x'); await wait(200); const h = s.hass, id = Object.keys(h.states).find((e) => e.startsWith('light.')); assert.ok(id); return !!h.controlInterlock(id); };
  t.after(clean); assert.equal(await blocked(null), false); assert.equal(await blocked('sg-hus/styrbara', { prefix: 'ctl/', namn: ['other'] }), true); assert.equal(await blocked('sg-hus/styrbara', { prefix: 'ctl/', namn: ['lamp'] }), false);
  assert.equal(await blocked('sg-hus/controllable', { prefix: 'ctl/', names: ['other'] }), true); assert.equal(await blocked('sg-hus/controllable', { prefix: 'ctl/', names: ['lamp'] }), false);
});
test('what everybody in the home may save (fam_) is kept and read by the next screen, other keys are refused', async (t) => {
  t.after(clean); const s = card(); await s.readOut('sg_namn').catch(() => null); await until(() => s.canWriteTo()); await s.writeTo('fam_adjusted_light', { t: '', v: { 'light.desk': 20 } }); await wait();
  assert.deepEqual(json(NEW + 'fam_adjusted_light').value, { t: '', v: { 'light.desk': 20 } }); assert.deepEqual(await card().readOut('fam_adjusted_light'), { t: '', v: { 'light.desk': 20 } });
  for (const key of ['other_x', 'fam/x', 'sg_demo_x']) await assert.rejects(s.writeTo(key, 1), /Invalid key/);
});
test('the guide: retained light, extra topic level, unsafe command names and HA-only count', async (t) => {
  t.after(clean);
  const { onlyWithHA } = await import('../custom_components/windowlit/www/windowlit/fn/home.js');
  const names = ['desk_lamp','study/desk','study+desk','study#desk','bridge'];
  names.forEach((name,i) => {
    const topic = 'zigbee2mqtt/'+name;
    put('homeassistant/light/lamp_'+i+'/config', JSON.stringify({
      unique_id:'lamp_'+i, object_id:'lamp_'+i, schema:'json', state_topic:topic, command_topic:topic+'/set'
    }));
    if (i<2) put(topic,JSON.stringify({state:'ON'}));
  });
  const s=card();
  await s.readOut('sg_x');
  await until(()=>s.hass.states['light.lamp_0']?.state === 'on');
  const h=s.hass;
  assert.equal(h.states['light.lamp_0'].state,'on');
  assert.equal(h.states['light.lamp_1'].state,'unknown');
  const groups=[{light:['light.lamp_0','light.lamp_1','light.extra']},{light:['light.extra']}];
  assert.equal(onlyWithHA(groups,h.states),1);
  assert.equal(onlyWithHA(groups,{...h.states,'light.extra':{state:'unavailable'}}),0);
  s.assignControl(true);
  for (const i of [1,2,3,4]) await assert.rejects(h.callService('light','turn_on',{entity_id:'light.lamp_'+i}),/cannot be controlled from here/);
  await h.callService('light','turn_off',{entity_id:'light.lamp_0'});
  assert.deepEqual(sent.filter(([topic])=>topic.endsWith('/set')), [['zigbee2mqtt/desk_lamp/set','{"state":"OFF"}']]);
});
