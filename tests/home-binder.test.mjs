import test from 'node:test';
import assert from 'node:assert/strict';
import { BINDER_KEY, nextService, readBinder } from '../custom_components/windowlit/www/windowlit/fn/home-binder.js';

// An isolated revisioned store. No live HA and no browser storage.
function home(value) {
  let revision = 0;
  const writes = [], user = { is_admin: true };
  return { user, writes, connection: {}, async callWS(message) {
    assert.equal(message.key, BINDER_KEY);
    if (message.type === 'windowlit/read') return { version: String(revision), exists: value !== undefined, value: structuredClone(value) };
    assert.equal(message.type, 'windowlit/write');
    if (message.version !== String(revision)) throw Object.assign(new Error('Conflict'), { code: 'conflict' });
    writes.push(message);
    revision++; value = structuredClone(message.value);
  } };
}

test('the same stable ID is independent on a room and an item, and survives partial updates', async () => {
  const h = home(), initial = await readBinder(h);
  const fields = { paintCode: 'RAL 9010', filter: 'F7', manual: 'Shelf 2, page 6', warrantyUntil: '2030-07-14', lastService: '2024-01-31', serviceMonths: 1 };
  assert.equal(await initial.save('room', 'r1', fields), true);
  assert.equal(initial.get('room', 'r1'), null);
  await (await readBinder(h)).save('item', 'r1', { ...fields, filter: 'M5' });
  await (await readBinder(h)).save('room', 'r1', { filter: null, manual: '  Drawer 1  ' });
  const result = await readBinder(h), { filter, ...rest } = fields;
  assert.deepEqual(result.get('room', 'r1'), { kind: 'room', id: 'r1', ...rest, manual: 'Drawer 1' });
  assert.equal(result.get('item', 'r1').filter, 'M5');
  assert.equal(nextService(result.get('item', 'r1')), '2024-02-29');
  assert.throws(() => { result.records[0].manual = 'new'; });
  assert.throws(() => result.records.pop());
  assert.equal(await result.save('item', 'r1', { filter: 'M5' }), false);
  assert.equal(h.writes.length, 3);
  assert.equal(JSON.stringify(h.writes).includes('2024-02-29'), false);
});

test('service dates follow calendar months without timezone or rollover errors', () => {
  for (const [lastService, serviceMonths, due] of [['2024-02-29', 12, '2025-02-28'], ['2026-12-31', 2, '2027-02-28'], ['2026-03-31', 1, '2026-04-30'], ['2099-12-31', 2, '2100-02-28']]) {
    assert.equal(nextService({ lastService, serviceMonths }), due);
  }
  assert.equal(nextService({ serviceMonths: 6 }), null);
  assert.equal(nextService({ lastService: '2026-01-01' }), null);
});

test('two writers cannot overwrite each other, even on first save, or resurrect a deletion', async () => {
  const h = home(), a = await readBinder(h), b = await readBinder(h);
  await a.save('item', 'x', { manual: 'Box B' });
  await assert.rejects(b.save('item', 'y', { serviceMonths: 2 }), { code: 'conflict' });
  const c = await readBinder(h);
  await c.save('item', 'x', { manual: null });
  await assert.rejects(c.save('item', 'x', { paintCode: 'RAL 9001' }), { code: 'conflict' });
  assert.deepEqual((await readBinder(h)).records, []);
});

test('readers cannot write, demo and MQTT never open a binder, and changing homes blocks a stale save', async () => {
  const h = home();
  h.user.is_admin = false;
  const reader = await readBinder(h);
  await assert.rejects(reader.save('room', 'a', { filter: 'F7' }), /administrator/);
  const admin = home(), snapshot = await readBinder(admin);
  admin.connection = {};
  await assert.rejects(snapshot.save('item', 'b', { filter: 'M5' }), /administrator/);
  for (const key of ['demo', 'mqtt']) await assert.rejects(readBinder({ ...h, [key]: true, callWS: assert.fail }), /connected/);
  assert.deepEqual(h.writes, []);
});

test('malformed dates, references and unknown fields never reach storage', async () => {
  const h = home(), r = await readBinder(h);
  for (const patch of [{ filter: '' }, { paintCode: 'a'.repeat(81) }, { manual: 'https://example.invalid' }, { manual: '//example.invalid' },
    { warrantyUntil: '2026-02-29' }, { lastService: '2026-13-01' }, { lastService: '2026-04-31' }, { serviceMonths: 0 }, { serviceMonths: 1.5 },
    { serviceMonths: '3' }, { id: 'b' }, { secret: true }, JSON.parse('{"__proto__":{}}')]) await assert.rejects(r.save('room', 'a', patch), TypeError);
  await assert.rejects(r.save('entity', 'a', {}), TypeError);
  await assert.rejects(r.save('item', '', {}), TypeError);
  assert.deepEqual(h.writes, []);
});

test('reject unreadable, newer, unversioned or duplicate data before editing', async () => {
  const row = { kind: 'room', id: 'x', filter: 'F7' };
  for (const bad of [null, {}, { schema: 2, records: [] }, { schema: 1, records: [row, row] }, { schema: 1, records: [{ ...row, unknown: true }] }]) {
    const h = home(bad);
    await assert.rejects(readBinder(h), TypeError);
    assert.deepEqual(h.writes, []);
  }
  await assert.rejects(readBinder({ user: {}, callWS: async () => ({ exists: false }) }), TypeError);
});

test('a failed write does not change the snapshot or attempt another storage path', async () => {
  const h = home(), r = await readBinder(h);
  let attempts = 0;
  h.callWS = async () => { attempts++; throw new Error('Storage unavailable'); };
  await assert.rejects(r.save('item', 'x', { manual: 'Binder A' }), /unavailable/);
  assert.equal(attempts, 1);
  assert.deepEqual(r.records, []);
});

test('the name is only a note: it follows a save, never decides the entry, and does not keep an empty one', async () => {
  const h = home();
  await (await readBinder(h)).save('room', 'r1', { filter: 'F7' }, ' Old\nkitchen ');
  assert.deepEqual((await readBinder(h)).get('room', 'r1'), { kind: 'room', id: 'r1', name: 'Old kitchen', filter: 'F7' });
  await (await readBinder(h)).save('room', 'r1', { manual: 'Shelf' }, 'Kitchen');
  assert.equal((await readBinder(h)).get('room', 'r1').name, 'Kitchen');
  await (await readBinder(h)).save('room', 'r1', { manual: null, filter: null }, 'Kitchen');
  assert.deepEqual((await readBinder(h)).records, []);
  await assert.rejects(readBinder(home({ schema: 1, records: [{ kind: 'room', id: 'a', name: 'Only a name' }] })), TypeError);
});

test('each house has a binder of its own under the key it is given', async () => {
  const asked = [], h = { user: { is_admin: true }, connection: {}, async callWS(m) { asked.push([m.type, m.key]); return { version: '1', exists: false }; } };
  await (await readBinder(h, 'sg_home_binder__cottage')).save('room', 'a', { filter: 'F7' });
  assert.deepEqual(asked, [['windowlit/read', 'sg_home_binder__cottage'], ['windowlit/write', 'sg_home_binder__cottage']]);
  const { houseKey } = await import('../custom_components/windowlit/www/windowlit/datasource.js');
  assert.equal(houseKey(BINDER_KEY, 'cottage'), 'sg_home_binder__cottage'); assert.equal(houseKey(BINDER_KEY, ''), BINDER_KEY);
});
