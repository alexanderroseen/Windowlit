import test from 'node:test';
import assert from 'node:assert/strict';
process.env.TZ = 'Europe/Stockholm';
globalThis.self ??= globalThis;
const { electricityDay, airDay, airSensors, hoursOf } = await import('../custom_components/windowlit/www/windowlit/fn/system/day.js');
const H = 3600e3, T = (s) => new Date(s).getTime();
const parts = (o) => ({ parts: Object.fromEntries(Object.entries(o).map(([r, l]) => [r, l.map((x) => (typeof x === 'string' ? { e: x, id: x } : { ...x, id: x.e }))])), sources: [] });
// rows(id, start of the hour, field) → value or null
function hass(value, now, more = {}) {
  const h = { states: {}, entities: {}, asked: [], callWS: async (m) => {
    h.asked.push(m); const step = m.period === 'hour' ? H : 5 * 60e3, end = m.period === 'hour' ? Math.floor(now / H) * H : now, out = {};
    for (const id of m.statistic_ids) { const l = []; for (let t = T(m.start_time); t + step <= end; t += step) { const r = { start: t, end: t + step }; for (const f of m.types) { const v = value(id, t, f, step); if (v != null) r[f] = v; } if (Object.keys(r).length > 2) l.push(r); } if (l.length) out[id] = l; }
    return out; }, ...more };
  return h;
}

test('electricity: what was used each hour, with sun and battery, the hour that goes on, and yesterday', async () => {
  const now = T('2026-12-23T10:30:00');
  const h = hass((id, t, f, step) => ({ 'sensor.in': 1, 'sensor.out': 0.25, 'sensor.sun': new Date(t).getHours() >= 9 && new Date(t).getHours() < 15 ? 2 : null, 'sensor.bi': 0.5, 'sensor.bo': 0 })[id] == null ? null : ({ 'sensor.in': 1, 'sensor.out': 0.25, 'sensor.sun': 2, 'sensor.bi': 0.5, 'sensor.bo': 0 })[id] * (step / H), now);
  const raw = hoursOf(now).map((x) => ({ start: new Date(x.t).toISOString(), value: 0.5 }));
  const d = await electricityDay(h, parts({ gridIn: ['sensor.in'], gridOut: ['sensor.out'], sunEnergy: ['sensor.sun'], batteryIn: ['sensor.bi'], batteryOut: ['sensor.bo'] }), { now, price: { state: '0.5', attributes: { unit_of_measurement: 'SEK/kWh', raw_today: raw } } });
  assert.equal(d.state, 'ok'); assert.equal(d.hours.length, 24); assert.equal(d.index, 10);
  assert.equal(d.hours[3].v, 0.25); assert.equal(d.hours[3].parts.sunEnergy, 0);      // 1 + 0 − 0.25 − 0.5: the inverter sleeps, that is 0
  assert.equal(d.hours[9].v, 2.25);
  assert.ok(d.hours[10].partial); assert.ok(Math.abs(d.hours[10].v - 1.125) < 1e-9); assert.equal(d.hours[11].v, null);
  assert.equal(d.hours[3].cost, 0.5); assert.equal(d.costUnit, 'SEK'); assert.ok(Math.abs(d.cost - 5.25) < 1e-9);
  assert.deepEqual(d.soFar, { today: 4.5, yesterday: 4.5, hours: 10 }); assert.equal(d.peak.t, T('2026-12-23T09:00:00')); assert.equal(d.missing, 0);
  assert.deepEqual(h.asked[0].units, { energy: 'kWh' }); assert.deepEqual(h.asked.map((m) => m.period), ['hour', '5minute']);
});

test('a gap is a gap and never 0', async () => {
  const now = T('2026-12-23T10:30:00'), gap = T('2026-12-23T05:00:00');
  const d = await electricityDay(hass((id, t) => (t === gap ? null : 1), now), parts({ gridIn: ['sensor.gap'] }), { now });
  assert.equal(d.hours[5].v, null); assert.equal(d.missing, 1); assert.equal(d.soFar.hours, 9);
  // The inverter stopped at noon today although it worked until three yesterday: that is a gap, not a dark sky.
  const stop = T('2026-12-23T12:00:00'), late = T('2026-12-23T14:30:00');
  const e = await electricityDay(hass((id, t) => (id === 'sensor.in' ? 1 : t >= stop || new Date(t).getHours() < 9 || new Date(t).getHours() > 15 ? null : 2), late), parts({ gridIn: ['sensor.in'], sunEnergy: ['sensor.pv'] }), { now: late });
  assert.equal(e.hours[8].v, 1); assert.equal(e.hours[11].v, 3); assert.equal(e.hours[13].v, null);
});

test('only a power sensor: mean power per hour, said to be an estimate', async () => {
  const now = T('2026-12-23T10:30:00'), h = hass((id) => (id === 'sensor.net' ? 2 : 0.5), now);
  const d = await electricityDay(h, parts({ total: ['sensor.net', { e: 'sensor.back', inv: true }] }), { now });
  assert.ok(d.estimated); assert.equal(d.hours[2].v, 1.5); assert.equal(d.hours[10].v, 0.75); assert.equal(d.cost, null); assert.deepEqual(h.asked[0].units, { power: 'kW' });
});

test('the days that are not 24 hours, midnight, and a clock half an hour off', async () => {
  assert.equal(hoursOf(T('2026-03-29T12:00:00')).length, 23); assert.equal(hoursOf(T('2026-10-25T12:00:00')).length, 25); assert.equal(hoursOf(T('2026-12-23T12:00:00'), -1)[0].t, T('2026-12-22T00:00:00'));
  const now = T('2026-10-25T23:30:00'), d = await electricityDay(hass(() => 1, now), parts({ gridIn: ['sensor.in'] }), { now });
  assert.equal(d.index, 24); assert.equal(d.hours.filter((x) => x.v != null).length, 25);
  const m = T('2026-12-23T00:00:00'), z = await electricityDay(hass(() => 1, m), parts({ gridIn: ['sensor.in'] }), { now: m });
  assert.equal(z.index, 0); assert.equal(z.soFar, null); assert.equal(z.yesterdayTotal, 24);
  const tz = process.env.TZ; process.env.TZ = 'Asia/Kolkata';
  try { const l = hoursOf(Date.UTC(2026, 11, 23, 12)); assert.equal(l.length, 24); assert.ok(l.every((x) => x.t % H === 0)); } finally { process.env.TZ = tz; }
});

test('nothing linked, no history, no statistics, and an error are four different answers', async () => {
  const now = T('2026-12-23T10:30:00'), b = parts({ gridIn: ['sensor.in'] });
  assert.equal((await electricityDay(hass(() => 1, now), null, { now })).state, 'empty');
  assert.equal((await electricityDay(hass(() => 1, now), parts({ gridOut: ['sensor.out'] }), { now })).state, 'empty');
  assert.equal((await electricityDay(hass(() => null, now), b, { now })).state, 'nodata');
  assert.equal((await electricityDay(hass(() => 1, now, { mqtt: true }), b, { now })).state, 'unsupported');
  assert.equal((await electricityDay({ states: {}, callWS: async () => { throw new Error('x'); } }, b, { now })).state, 'error');
  assert.equal((await airDay(hass(() => 1, now), 'co2', [], { now })).state, 'empty');
});

test('asks once for the same day, keeps the last good answer, and tries again after a while', async () => {
  const now = T('2026-12-23T10:30:00'), h = hass(() => 1, now), b = parts({ gridIn: ['sensor.in'] });
  await Promise.all([electricityDay(h, b, { now }), electricityDay(h, b, { now })]); assert.equal(h.asked.length, 2);
  await electricityDay(h, b, { now: now + 60e3 }); assert.equal(h.asked.length, 2);
  const good = h.callWS; h.callWS = async () => { throw new Error('gone'); };
  const d = await electricityDay(h, b, { now: now + 6 * 60e3 }); assert.equal(d.state, 'ok'); assert.ok(d.stale); assert.equal(d.hours[3].v, 1);
  h.callWS = good; assert.equal((await electricityDay(h, b, { now: now + 8 * 60e3 })).stale, false);
});

test('humidity and carbon dioxide per room: levels, lowest, highest, and rooms without history', async () => {
  const now = T('2026-12-23T10:30:00'), night = (t) => new Date(t).getHours() < 6;
  const h = hass((id, t, f) => (id === 'sensor.none' ? null : ({ mean: 0, min: -50, max: 60 })[f] + (night(t) ? 1450 : 700)), now);
  h.states['sensor.bed'] = { state: '650', attributes: {} };
  const d = await airDay(h, 'co2', [{ id: 'bed', nameLabel: 'Bedroom', e: 'sensor.bed' }, { id: 'hall', nameLabel: 'Hall', e: 'sensor.none' }], { now }), [bed, hall] = d.rooms;
  assert.equal(d.state, 'ok'); assert.equal(bed.hours[2].level, 'poor'); assert.equal(bed.hours[8].level, 'good'); assert.equal(bed.over, 6); assert.equal(bed.level, 'good');
  assert.deepEqual([bed.low.v, bed.high.v], [650, 1510]); assert.ok(bed.hours[10].partial); assert.equal(bed.hours[10].v, 700); assert.equal(bed.hours[12].v, null);
  assert.equal(hall.state, 'nodata'); assert.equal(hall.now, null);
  const w = await airDay(hass(() => 25, now), 'humidity', [{ id: 'a', nameLabel: 'A', e: 'sensor.a' }], { now }); assert.equal(w.rooms[0].hours[1].level, 'dry');
});

test('one sensor per room, and the one that answers', () => {
  const co2 = (state) => ({ state, attributes: { device_class: 'carbon_dioxide' } });
  const h = { states: { 'sensor.a': co2('unavailable'), 'sensor.b': co2('600'), 'sensor.garden': co2('420'), 'sensor.hidden': co2('500') }, entities: { 'sensor.hidden': { hidden: true } } };
  assert.deepEqual(airSensors(h, 'co2', (e) => (e === 'sensor.garden' ? null : { id: e === 'sensor.hidden' ? 'x' : 'bed', nameLabel: 'Bedroom' })), [{ id: 'bed', nameLabel: 'Bedroom', e: 'sensor.b' }]);
});
