// A machine that waits for cheap electricity: when to start it, what the machine lacks, and that one tap sends one start and nothing else ever does. Made-up homes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
process.env.TZ = 'Europe/Stockholm';
import './dashboard-page.mjs';
const F = '../custom_components/windowlit/www/windowlit/fn/', M = await import(F + 'cheap-machines.js'), { pricesFor } = await import(F + 'dashboard-energy.js');
const H = 3600e3, T = (s) => new Date(s).getTime(), NOW = T('2026-12-10T20:20:00'), iso = (t) => new Date(t).toISOString();
const raw = (day, f) => Array.from({ length: 24 }, (_, i) => ({ start: iso(T(day + 'T00:00:00') + i * H), value: f(i) })), night = (i) => (i >= 2 && i <= 4 ? 0.5 : 2);
/** The dishwasher of Home Connect: loaded, closed, on and with a programme chosen. */
function homeOf({ state = 'ready', power = 'on', door = 'closed', remote = 'on', program = 'quick_65', tomorrow = true, runs = [95, 91], service = true, washer = false, f = night } = {}) {
  const rows = [['sensor.dish_state', 'operation_state', state], ['switch.dish_power', 'power', power], ['sensor.dish_door', 'door', door], ['binary_sensor.dish_remote', 'remote_start', remote], ['select.dish_program', 'selected_program', program], ['button.dish_stop', 'stop_program', 'unknown'], ['sensor.dish_left', 'program_finish_time', 'unavailable']].map((x) => [...x, 'd1', 'home_connect']);
  if (washer) rows.push(['sensor.wash_state', 'state', 'device_state_off', 'w1', 'homewhiz'], ['sensor.wash_time', 'washer_duration', '134', 'w1', 'homewhiz', { unit_of_measurement: 'min' }], ['sensor.wash_left', 'washer_remaining', '0', 'w1', 'homewhiz', { unit_of_measurement: 'min' }]);
  const sent = [], asked = [], h = { connected: true, language: 'en', locale: { language: 'en', time_format: '24' }, config: { currency: 'SEK', time_zone: 'Europe/Stockholm' }, user: {}, services: { home_connect: service ? { start_selected_program: {} } : {} }, devices: { d1: { id: 'd1', name: 'Dishwasher' }, w1: { id: 'w1', name: 'Washing machine' } },
    entities: Object.fromEntries(rows.map(([e, k, , d, p]) => [e, { entity_id: e, translation_key: k, device_id: d, platform: p }])), states: Object.fromEntries(rows.map(([e, , s, , , a = {}]) => [e, { entity_id: e, state: s, attributes: a, last_changed: iso(NOW - 40 * H) }])) };
  h.states['sensor.price'] = { entity_id: 'sensor.price', state: '2', attributes: { unit_of_measurement: 'SEK/kWh', raw_today: raw('2026-12-10', f), raw_tomorrow: tomorrow ? raw('2026-12-11', f) : [], tomorrow_valid: tomorrow } };
  let at = NOW - 60 * H; const line = [{ lu: at / 1000, s: 'ready' }]; for (const n of runs) { line.push({ lu: (at += 6 * H) / 1000, s: 'run' }, { lu: (at += n * 6e4) / 1000, s: 'finished' }, { lu: at / 1000 + 1, s: 'ready' }); }
  h.callWS = async (m) => { asked.push(m); return { 'sensor.dish_state': line, 'select.dish_program': [{ lu: (NOW - 99 * H) / 1000, s: 'quick_65' }] }; };
  h.callService = async (...a) => { sent.push(a); if (h.no) throw h.no; }; return Object.assign(h, { sent, asked });
}
const X = (kind = 'hourly') => ({ price: 'sensor.price', contract: { kind, fees: 0.5, unit: 'SEK' }, day: { yesterday: [] } }), wait = () => new Promise((r) => setTimeout(r, 5));
async function part(h, { now = NOW, x = X() } = {}) {
  const told = [], p = new M.CheapMachines({ hass: () => h, redraw() {}, said: (s) => told.push(s), rates: pricesFor }), draw = (at = now) => p.html(h, x, { now: at }); draw(); await wait();
  return { p, told, draw, text: (at) => draw(at).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(), at: () => /data-cm="start" data-at="(\w+)"/.exec(draw())?.[1] };
}

test('the cheapest time that is done in time, how much less it is, and how long the programme really takes', async () => {
  const a = await part(homeOf()), s = a.text(); assert.match(s, /Cheapest to start at 02:00, 60 % less than now\. Done about 03:35\. Start at 02:00/); assert.match(s, /has taken up to 1 h 35 min/); assert.equal(Number(a.at()), T('2026-12-11T02:00:00'));
  a.p.by = '23:00'; assert.match(a.text(), /Now is the cheapest time\. Done about 21:55\. Start now/, 'the same price now and later: no reason to wait'); a.p.by = '21:00'; assert.match(a.text(), /It is not done by 21:00/); assert.equal(a.at(), undefined);
});
test('one tap sends one start with the time to wait in seconds, and a second tap sends nothing', async () => {
  const h = homeOf(), a = await part(h), at = a.at(); await Promise.all([a.p.go('d1', 'start', at, NOW), a.p.go('d1', 'start', at, NOW)]); await a.p.go('d1', 'start', at, NOW);
  assert.deepEqual(h.sent, [['home_connect', 'start_selected_program', { device_id: 'd1', b_s_h_common_option_start_in_relative: (T('2026-12-11T02:00:00') - NOW) / 1000 }, undefined, false]]); assert.deepEqual(a.told, ['Set to start at 02:00.']); assert.equal(a.at(), undefined);
  const b = homeOf({ f: () => 1 }), c = await part(b); assert.equal(c.at(), 'now'); await c.p.go('d1', 'start', 'now', NOW); assert.deepEqual(b.sent[0][2], { device_id: 'd1' }, 'now has no time to wait');
});
test('drawing it, however often, sends nothing; a button that is out of date sends nothing either', async () => {
  const h = homeOf(), a = await part(h); for (let i = 0; i < 50; i++) a.draw(NOW + i * H); assert.deepEqual(h.sent, []);
  const at = a.at(); await a.p.go('d1', 'start', at, T('2026-12-11T02:10:00')); assert.deepEqual(h.sent, []); await a.p.go('d1', 'start', 'now', NOW); assert.deepEqual(h.sent, []); await a.p.go('d1', 'stop', '', NOW); assert.deepEqual(h.sent, [], 'nothing waits, nothing is stopped');
});
test('what the machine lacks is said, and there is no button until it is there', async () => {
  for (const [o, s] of [[{ power: 'off' }, /Turn the machine on first/], [{ door: 'open' }, /Close the door of the machine first/], [{ remote: 'off' }, /Turn on remote start/], [{ program: 'unknown', runs: [] }, /How long does the programme take/]]) { const h = homeOf(o), a = await part(h); assert.match(a.text(), s); assert.equal(a.at(), undefined); await a.p.go('d1', 'start', String(T('2026-12-11T02:00:00')), NOW); assert.deepEqual(h.sent, []); }
  const a = await part(homeOf({ runs: [] })); assert.match(a.text(), /How long does the programme take\? 1 h 2 h 3 h 4 h/); a.p.hours.d1 = 2; assert.match(a.text(), /Cheapest to start at 02:00/); assert.ok(a.at());
});
test('a machine that waits can be taken back, one that runs is not here, and a no is told', async () => {
  const h = homeOf({ state: 'delayedstart' }), a = await part(h); assert.match(a.text(), /Waiting to start Cancel the start/); await a.p.go('d1', 'stop', '', NOW); assert.deepEqual(h.sent[0].slice(0, 3), ['button', 'press', { entity_id: 'button.dish_stop' }]);
  for (const state of ['run', 'pause', 'error', 'unavailable']) assert.equal((await part(homeOf({ state }))).draw(), '', state);
  const n = homeOf(); n.no = new Error('SDK.Error'); const b = await part(n), warn = console.warn; console.warn = () => {}; await b.p.go('d1', 'start', b.at(), NOW); console.warn = warn; assert.match(b.text(), /No answer that it worked\. Look at the machine/); assert.deepEqual(b.told, []);
});
test('a machine that takes no start from here: the time and how long to wait, without a button', async () => {
  const a = await part(homeOf({ state: 'run', washer: true })), s = a.text(); assert.match(s, /Washing machine Cheapest to start at 02:00/); assert.match(s, /Set the start on the machine: in about 5 h 40 min/); assert.match(s, /The programme takes 2 h 14 min/); assert.equal(a.at(), undefined);
  assert.equal((await part(homeOf({ service: false }))).at(), undefined);
});
test("only with a contract by the hour; tomorrow's prices are never guessed", async () => {
  for (const k of ['fixed', 'monthly', 'unknown']) assert.equal((await part(homeOf(), { x: X(k) })).draw(), '', k);
  const a = await part(homeOf({ tomorrow: false })); assert.match(a.text(), /Tomorrow's prices have not come yet.*Start by 05:25 at the latest/); assert.equal(a.at(), undefined);
});
test('how long: a run that was broken off, one whose start nobody saw and a silent hour count for nothing', () => {
  const at = (m, s) => ({ at: m * 6e4, s }), L = (l, p) => M.lengthsOf(l, p, 'home_connect');
  assert.deepEqual(L([at(0, 'run'), at(50, 'finished')]), {}, 'it ran already when the history began'); assert.deepEqual(L([at(0, 'ready'), at(1, 'run'), at(40, 'aborting'), at(41, 'ready')]), {});
  assert.deepEqual(L([at(0, 'ready'), at(10, 'run'), at(30, 'unavailable'), at(40, 'run'), at(50, 'pause'), at(60, 'run'), at(100, 'finished')]), { '': 90 * 6e4 });
  assert.deepEqual(L([at(0, 'ready'), at(10, 'run'), at(100, 'finished'), at(101, 'ready'), at(200, 'run'), at(400, 'finished')], [at(0, 'quick'), at(150, 'eco')]), { quick: 90 * 6e4, eco: 200 * 6e4 });
});
test('only go() sends, and only a tap calls it', () => {
  const s = readFileSync(new URL(F + 'cheap-machines.js', import.meta.url), 'utf8'); assert.equal(s.match(/\bsend\(h/g).length, 2); assert.equal(s.match(/this\.go\(/g).length, 1); assert.match(s, /addEventListener\("click"[\s\S]*?this\.go\(/); assert.doesNotMatch(s, /setInterval|callService/);
});
test('no sentence of the page has the class of the message at the bottom of the dashboard, which has no height: the next line was written on top of it', async () => {
  const css = readFileSync(new URL(F + 'dashboard-card.js', import.meta.url), 'utf8'), flat = [...css.matchAll(/[\s,}]\.([a-z]+)\{[^}]*height:0[;}]/g)].map((x) => x[1]); assert.ok(flat.includes('say'), 'the message is still made so');
  for (const f of ['dashboard-energy.js', 'cheap-machines.js', 'energy-cost-view.js']) { const s = readFileSync(new URL(F + f, import.meta.url), 'utf8'); for (const c of flat) assert.ok(!new RegExp(`class="([^"]* )?${c}[ "]`).test(s), `${f}: ${c}`); }
});
