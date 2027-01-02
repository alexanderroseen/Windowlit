// When it is cheapest to charge the car: the hours, the words, the choices an administrator saves, and that nothing is ever started or stopped. Made-up homes.
import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
process.env.TZ = 'Europe/Stockholm';
import { page, home as house, ticks, clean } from './dashboard-page.mjs';
const W = new URL('../custom_components/windowlit/www/windowlit/', import.meta.url), F = '../custom_components/windowlit/www/windowlit/fn/';
const P = await import(F + 'system/ev-plan.js'), E = await import(F + 'system/ev-find.js'), V = await import(F + 'dashboard-energy.js');
const H = 3600e3, T = (s) => new Date(s).getTime(), near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} is not ${b}`), clock = (t) => new Date(t).toTimeString().slice(0, 5);
/** Every hour from one time to another; cheap: clock hour → price, else 2. */
const hours = (from, to, cheap = {}) => { const l = []; for (let t = T(from); t < T(to); t += H) l.push({ t, to: t + H, v: cheap[new Date(t).getHours()] ?? 2 }); return l; };
const night = { 1: 0.3, 2: 0.3, 3: 0.3, 4: 0.3 }, eve = T('2026-12-10T19:20:00'), two = (c = night) => hours('2026-12-10T00:00:00', '2026-12-12T00:00:00', c);
const C = (o = {}) => P.normChoice({ by: '07:00', mode: 'hours', hours: 4, power: 11, ...o }), plan = (c, o = {}) => P.planCharge(c, { prices: two(), now: eve, w: 0, ...o }), when = (p) => `${clock(p.from)}-${clock(p.to)}`;

test('a night over midnight: the cheapest hours in a row, and what they cost', () => {
  const p = plan(C()); assert.equal(p.state, 'ok'); assert.equal(when(p), '01:00-05:00'); near(p.cost, 4 * 11 * 0.3); assert.equal(clock(p.end), '07:00'); assert.equal(p.end, T('2026-12-11T07:00:00'));
  const over = plan(C({ hours: 3 }), { prices: two({ 23: 0.1, 0: 0.1, 1: 0.1 }) }); assert.equal(when(over), '23:00-02:00'); near(over.cost, 3.3);
  const part = plan(C({ mode: 'kwh', kwh: 38.5 })); near(part.cost, 38.5 * 0.3); assert.equal(when(part), '01:00-05:00', 'three and a half hours are told as whole hours');
  assert.equal(plan(C({ hours: 2 }), { now: T('2026-12-11T03:30:00') }).from, T('2026-12-11T03:30:00'), 'now is a start as well'); assert.equal(plan(C({ power: null })).cost, null, 'no power, no cost'); assert.equal(plan(C(), { paid: false }).cost, null);
});
test('in a row also when split hours would be cheaper: one time to start', () => {
  const p = plan(C({ hours: 2 }), { prices: two({ 21: 0.1, 22: 1.5, 2: 0.1, 3: 1.4 }) }); assert.equal(when(p), '02:00-04:00'); assert.equal(p.to - p.from, 2 * H);
});
test('both nights when the clocks change: the hours and the time it is ready are right', () => {
  const spring = plan(C({ hours: 4 }), { now: T('2026-03-28T20:00:00'), prices: hours('2026-03-28T00:00:00', '2026-03-30T00:00:00', { 0: 0.1, 1: 0.1, 3: 0.1, 4: 0.1 }) }); assert.equal(when(spring), '00:00-05:00'); assert.equal(spring.to - spring.from, 4 * H); near(spring.cost, 4.4); assert.equal(spring.end - T('2026-03-28T20:00:00'), 10 * H);
  const autumn = plan(C({ hours: 4 }), { now: T('2026-10-24T20:00:00'), prices: hours('2026-10-24T00:00:00', '2026-10-26T00:00:00', { 1: 0.1, 2: 0.1, 3: 0.1 }) }); assert.equal(when(autumn), '01:00-04:00'); assert.equal(autumn.to - autumn.from, 4 * H); assert.equal(autumn.end - T('2026-10-24T20:00:00'), 12 * H);
  assert.equal(clock(P.nextClock('07:00', T('2026-03-28T07:00:00'))), '07:00'); assert.equal(P.nextClock('07:00', T('2026-03-28T07:00:00')), T('2026-03-29T07:00:00'));
});
test("tomorrow's prices are missing: that is said, with the last time to start, and nothing is guessed", () => {
  const now = T('2026-12-10T10:10:00'), prices = hours('2026-12-10T00:00:00', '2026-12-11T00:00:00', { 13: 0.5, 14: 0.5, 15: 0.5, 16: 0.5 }), p = plan(C(), { now, prices });
  assert.equal(p.state, 'wait'); assert.equal(p.missing, 'tomorrow'); assert.equal(when(p), '13:00-17:00'); assert.equal(p.latest, T('2026-12-11T03:00:00'));
  const late = plan(C(), { now: T('2026-12-10T21:30:00'), prices }); assert.equal(late.state, 'wait'); assert.equal(late.from, null, 'no stretch of four hours has a price'); assert.equal(late.cost, null);
  assert.equal(plan(C({ by: '18:00' }), { now, prices }).state, 'ok', 'a car that is to be ready today does not wait for tomorrow');
  const hole = plan(C(), { prices: two().filter((x) => x.t !== T('2026-12-11T02:00:00')) }); assert.equal(hole.state, 'wait'); assert.equal(hole.missing, 'some'); assert.ok(hole.from >= T('2026-12-11T03:00:00') || hole.to <= T('2026-12-11T02:00:00')); assert.equal(plan(C(), { prices: [] }).from, null);
  assert.equal(plan(C(), { now, prices: [...prices, { t: T('2026-12-11T00:00:00'), v: 1 }] }).missing, 'tomorrow', 'one hour of tomorrow is there already in Finland');
});
test('a negative price is the cheapest, and the cost is then below zero', () => { const p = plan(C({ hours: 2 }), { prices: two({ 2: -0.5, 3: -0.2, 5: 0 }) }); assert.equal(when(p), '02:00-04:00'); near(p.cost, -7.7); });
test('the level decides how much, a full car needs nothing, and an unknown level is asked about', () => {
  const c = C({ mode: 'level', level: 80, battery: 55 }); const p = plan(c, { level: 40 }); near(p.kwh, 22); assert.equal(p.to - p.from, 2 * H); near(p.cost, 22 * 0.3);
  for (const level of [80, 93]) assert.equal(plan(c, { level }).state, 'full'); assert.deepEqual(plan(c), { state: 'ask', what: 'level' }); assert.equal(plan(c, { level: 0 }).state, 'ok', '0 % is a level');
  for (const o of [{ battery: null }, { power: null }, { level: null }, { by: null }, { mode: null }]) assert.deepEqual(plan(P.normChoice({ ...c, ...o }), { level: 40 }), { state: 'ask', what: 'choice' }, JSON.stringify(o)); assert.equal(plan(null).what, 'choice');
});
test('a car that is away gets no hours', () => assert.deepEqual(plan(C({ mode: 'level', level: 80, battery: 55 }), { level: 20, away: true }), { state: 'away' }));
test('the car comes before the price, and that is said', () => {
  const prices = two({ 22: 1, 23: 1, 0: 0.1, 1: 0.1, 2: 1.8, 3: 0.1, 4: 0.7, 5: 0.7, 6: 0.7 }), cheap = plan(C(), { prices }); assert.equal(when(cheap), '00:00-04:00', 'the cheapest in all has a dear hour in it'); assert.equal(cheap.over, false, 'no highest price, nothing to say');
  const under = plan(C({ max: 1.2 }), { prices }); assert.equal(when(under), '22:00-02:00', 'first the hours that are all below the highest price'); assert.equal(under.over, false);
  const none = plan(C({ max: 0.6 }), { prices }); assert.equal(none.state, 'ok'); assert.equal(none.over, true); assert.equal(when(none), '00:00-04:00'); assert.equal(plan(C({ max: 0.6 }), { prices, paid: false }).over, false, 'without the fees nobody knows what is paid');
  const c = C({ mode: 'level', level: 80, battery: 110, max: 0.5 }), short = plan(c, { level: 10, now: T('2026-12-11T05:00:00') }); assert.equal(short.state, 'short'); assert.equal(short.reach, 30); assert.equal(short.over, true); assert.equal(when(short), '05:00-07:00'); near(short.cost, 44);
});
test('charging that has begun at the cheapest hour keeps its hours all night, also past midnight', () => {
  const cheap = two({ 23: 0.1, 0: 0.2, 1: 0.3, 2: 0.4, 3: 0.35, 4: 0.3 }); for (const at of ['2026-12-10T23:10:00', '2026-12-11T00:40:00', '2026-12-11T02:50:00']) { const p = plan(C(), { prices: cheap, now: T(at), w: 11000 }); assert.equal(when(p), '23:00-03:00', at); assert.equal(p.going, true); }
  const c = C({ mode: 'level', level: 80, battery: 110 }), p = plan(c, { prices: cheap, now: T('2026-12-11T01:00:00'), level: 60, w: 11000 }); assert.equal(when(p), '23:00-03:00'); assert.equal(p.going, true);
  const missed = plan(C(), { prices: cheap, now: T('2026-12-11T00:40:00'), w: 3 }); assert.equal(missed.going, false); assert.ok(missed.from >= T('2026-12-11T00:40:00'), 'a charger that waits has not begun');
  assert.equal(plan(C(), { now: T('2026-12-11T05:30:00') }).state, 'short');
});
test('what cannot be true is not a choice', () => {
  const c = P.normChoice({ by: '25:00', mode: 'start', hours: 99, kwh: -1, power: '11', level: 101, battery: 0, max: NaN, car: 7 }); assert.deepEqual(Object.values(c).filter((v) => v != null), []); assert.equal(P.normChoice(null).by, null); assert.equal(P.isClock('07:00'), true);
});

// --- the home -------------------------------------------------------------------------------------------------------------
const PCT = { device_class: 'battery', unit_of_measurement: '%' }, KW = (n) => ({ device_class: 'power', unit_of_measurement: 'kW', friendly_name: n });
const carRows = (d, v, at) => [[`sensor.${d}_battery`, d, v, PCT, 'volvo'], [`device_tracker.${d}`, d, at, {}, 'volvo']];
const base = (rows) => ({ states: Object.fromEntries(rows.map(([e, , state, attributes = {}]) => [e, { entity_id: e, state, attributes }])), entities: Object.fromEntries(rows.map(([e, d, , , platform = 'x']) => [e, { entity_id: e, device_id: d, platform }])), devices: Object.fromEntries(rows.map(([, d]) => [d, { id: d, name: d.toUpperCase() }])) });
const raw = (day, f) => Array.from({ length: 24 }, (_, i) => { const t = T(day + 'T00:00:00') + i * H; return { start: new Date(t).toISOString(), value: f(i) }; });
/** A home with a contract by the hour, one or two chargers and cars. The page uses the clock of the test, so the prices follow today. */
function homeOf({ contract = { kind: 'hourly', fees: 0.5, unit: 'SEK' }, cars = [], chargers = ['wallbox'], saved, admin = true, w = '0', refuse = false, morning = true } = {}) {
  const d = new Date(), day = (n) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; }, f = (i) => (i >= 1 && i <= 4 ? 0.3 : 2);
  const b = base([...chargers.map((c) => [`sensor.${c}`, c, w, KW(c)]), ...cars.flatMap((c) => carRows(...c))]), sent = [], store = { sg_electricity_contract: contract, ...(saved ? { sg_ev_plan: { ver: 1, chargers: saved } } : {}) }, turn = {}, state = { refuse, before: null };
  const callWS = async (m) => { sent.push(m); if (m.type === 'windowlit/read') return { exists: m.key in store, value: store[m.key] ?? null, version: 'r-' + (turn[m.key] || 0) };
    if (m.type === 'windowlit/write') { if (state.before) { const g = state.before; state.before = null; g(); } if (state.refuse) throw { code: 'unauthorized' }; if (m.version !== 'r-' + (turn[m.key] || 0)) throw { code: 'conflict' }; store[m.key] = m.value; turn[m.key] = (turn[m.key] || 0) + 1; return {}; }
    if (m.type === 'energy/get_prefs') return { energy_sources: [{ type: 'grid', flow_from: [{ stat_energy_from: 'sensor.in', entity_energy_price: 'sensor.price' }], flow_to: [] }], device_consumption: [] }; if (m.type === 'recorder/statistics_during_period') return {}; if (m.type === 'frontend/get_system_data') return { value: null }; throw { code: 'unknown_command' }; };
  const h = house({}, { callWS, connection: {}, config: { currency: 'SEK' }, user: { is_admin: admin } });
  Object.assign(h.states, b.states, { 'sensor.in': { entity_id: 'sensor.in', state: '5', attributes: { device_class: 'energy', unit_of_measurement: 'kWh' } }, 'sensor.price': { entity_id: 'sensor.price', state: '2', attributes: { unit_of_measurement: 'SEK/kWh', raw_today: raw(day(0), f), raw_tomorrow: morning ? raw(day(1), f) : [], tomorrow_valid: morning } } });
  h.entities = { ...h.entities, ...b.entities }; h.devices = { ...h.devices, ...b.devices }; h.callService = async (...a) => { sent.push({ type: 'call_service', a }); }; return Object.assign(h, { store, sent, state, bump: (k) => { turn[k] = (turn[k] || 0) + 1; } });
}
/** The part on its own at a chosen time, as both cards use it. */
async function said(h, { now = Date.now(), price = {}, uses } = {}) {
  const { electricityNow, usesNow } = await import(F + 'system/day.js'), x = await electricityNow(h, { now }); let part; const draw = () => part.html(h, x, uses || usesNow(h, x.b), { now, ...price });
  part = new V.ChargePart({ hass: () => h, redraw() {}, said() {} }); let html = draw(); for (let i = 0; i < 6; i++) { await new Promise((r) => setTimeout(r, 5)); html = draw(); } return Object.assign(html.replace(/<details[\s\S]*?<\/details>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().split('\n'), { html });
}
const today = (hh) => { const d = new Date(); d.setHours(hh, 0, 0, 0); return d.getTime(); }, CH = { by: '07:00', mode: 'hours', hours: 4, power: 11 };
test('the sentence, the same for both cards, with the contract and its fees', async context => {
  context.mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-10T11:00:00Z') });
  assert.match((await said(homeOf({ saved: { wallbox: CH } }), { now: today(20) }))[0], /^Charge the car Cheapest 01–05, about SEK 35\. Ready by 07\.$/);
  assert.match((await said(homeOf({ saved: { wallbox: { ...CH, power: null } } }), { now: today(20) }))[0], /Cheapest 01–05\. Ready by 07\. Enter the power of the charger/); assert.match((await said(homeOf({ contract: { kind: 'hourly' }, saved: { wallbox: { ...CH, max: 1 } } }), { now: today(20) }))[0], /Cheapest 01–05\. Ready by 07\. Enter the fees per kWh to see what it costs\. Your highest price counts when/);
  assert.match((await said(homeOf({ saved: { wallbox: { ...CH, max: 0.5 } } }), { now: today(20) }))[0], /Some of the hours cost more than your highest price/);
  assert.match((await said(homeOf({ morning: false, saved: { wallbox: CH } }), { now: today(10) }))[0], /Tomorrow's prices have not come yet\. They usually come in the early afternoon\. Start by 03:00 at the latest to be ready by 07\. Of the hours that have a price, now–14 is cheapest/);
});
test('nothing new without a charger, or with another contract', async () => {
  assert.equal((await said(homeOf({ chargers: ['washer'] }), { now: today(20) })).html, ''); for (const kind of ['monthly', 'fixed', 'unknown', null]) assert.equal((await said(homeOf({ contract: { kind, price: 1, fees: 1 } }), { now: today(20) })).html, '', String(kind));
});
test('nothing chosen: it asks and shows no number; somebody who is not an administrator is told who can choose', async () => {
  const a = await said(homeOf(), { now: today(20) }); assert.match(a[0], /Choose when the car is to be ready and how much it needs/); assert.doesNotMatch(a[0], /\d/); assert.match(a.html, /data-evmode="hours"/); assert.doesNotMatch(a.html, /data-evmode="level"/, 'no car says how full it is');
  const b = await said(homeOf({ admin: false }), { now: today(20) }); assert.match(b[0], /Only an administrator can change this/); assert.doesNotMatch(b.html, /<input|<button/);
});
test('full, away and silent cars, and a price that does not exist', async context => {
  context.mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-10T11:00:00Z') });
  const L = (car) => ({ wallbox: { by: '07:00', mode: 'level', level: 80, battery: 55, power: 11, car } }), at = { now: today(20) };
  assert.match((await said(homeOf({ cars: [['ex', '91', 'home']], saved: L('ex') }), at))[0], /The car has 91 % and does not need/); assert.match((await said(homeOf({ cars: [['ex', '20', 'not_home']], saved: L('ex') }), at))[0], /The car is away/); assert.match((await said(homeOf({ cars: [['ex', 'unavailable', 'home']], saved: L('ex') }), at))[0], /does not say how full it is/);
  assert.match((await said(homeOf({ cars: [['ex', '40', 'home']], saved: L('ex') }), at))[0], /Cheapest 01–03, about SEK 18\. Ready by 07/); assert.match((await said(homeOf({ cars: [['ex', '40', 'not_home']], saved: { wallbox: CH } }), at))[0], /The car is away/);
  const h = homeOf({ saved: { wallbox: CH } }); h.states['sensor.price'].attributes = { unit_of_measurement: 'SEK/kWh' }; assert.match((await said(h, at))[0], /There is no price per hour/);
});
test('two cars at two chargers: each with its own hours, and never the other car', async context => {
  context.mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-10T11:00:00Z') });
  const cars = [['ex', '40', 'home'], ['xc', '90', 'home']], one = (car, o = {}) => ({ by: '07:00', mode: 'level', level: 80, battery: 55, power: 11, car, ...o }), r = await said(homeOf({ cars, chargers: ['wallbox', 'wallbox_2'], saved: { wallbox: one('ex'), wallbox_2: one('xc') } }), { now: today(20) });
  assert.match(r[0], /WALLBOX Cheapest 01–03.*WALLBOX 2 The car has 90 %|Cheapest 01–03.*The car has 90 %/i); assert.equal(r.html.match(/data-ev="/g).length, 2);
  const away = await said(homeOf({ cars: [['ex', '40', 'home'], ['xc', '10', 'not_home']], saved: { wallbox: CH } }), { now: today(20) }); assert.match(away[0], /Cheapest 01–05/, 'which of two cars stands there is not known, so none is said to be away'); assert.match(away.html, /data-evmode="level"/);
});
test('a charger that measures each phase is one charger, and a chosen one is known by its device', () => {
  const h = base([['sensor.a1', 'a', '1', KW('Wallbox')], ['sensor.a2', 'a', '2', KW('Wallbox')], ['sensor.o', 'o', '3', KW('Outlet')]]), l = ['a1', 'a2', 'o'].map((x, i) => ({ id: 'sensor.' + x, w: i * 1000, nameLabel: x === 'o' ? 'Outlet' : 'Wallbox' }));
  assert.deepEqual(E.chargersOf(h, l).map((x) => [x.key, x.w]), [['a', 1000]]); assert.deepEqual(E.chargersOf(h, l, [], ['o']).map((x) => x.key), ['a', 'o']);
});

test('too little time: how far it gets, never a level that nobody has measured; and only an administrator can save', async context => {
  context.mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-10T11:00:00Z') });
  const c = { by: '07:00', mode: 'level', level: 80, battery: 110, power: 11, car: 'ex' }, at = { now: today(5) }; assert.match((await said(homeOf({ cars: [['ex', '10', 'home']], saved: { wallbox: c } }), at))[0], /There is not time to reach 80 % by 07\. Charging from now gives about 30 %\. About SEK 55\./);
  assert.match((await said(homeOf({ saved: { wallbox: { ...CH, hours: 4.5 } } }), at))[0], /There is time for 2 of the 4\.5 hours before 07\. If the car has been charged already, nothing is needed/);
  const h = homeOf({ admin: false }), part = new V.ChargePart({ hass: () => h, redraw() {}, said() {} }); part.F = E; part.P = P; part.drafts.wallbox = { by: '07:00', mode: 'hours', hours: '4', power: '', max: '' }; await part.save({ querySelectorAll: () => [] }, 'wallbox'); assert.equal(h.store.sg_ev_plan, undefined);
});

// --- the page ---------------------------------------------------------------------------------------------------------------
afterEach(() => { clean(); history.state = null; location.hash = ''; });
const wait = async () => { for (let i = 0; i < 14; i++) { await new Promise((r) => setTimeout(r, 10)); await ticks(5); } };
async function open(h) { const k = await page(h, {}, '#more'); await wait(); [...k.shadowRoot.querySelectorAll('.r')].find((x) => /Electricity/.test(x.textContent)).click(); await wait(); await wait(); const el = k._views.more.power.el, box = () => el.querySelector('[data-ev]'); return { k, el, box, q: (s) => box().querySelector(s) }; }
const press = (b) => { let stop = false; const ev = { type: 'click', target: b, detail: 0, stopPropagation() { stop = true; }, preventDefault() {} }; for (let n = b; n && !stop; n = n.parentNode || n.host) for (const f of [...(n.on?.click || [])]) f(ev); return stop; };
const type = (v, f, x) => { const i = v.q(`[data-evf=${f}]`); i.value = x; v.el.dispatchEvent({ type: 'input', target: i }); };
const steers = (h) => h.sent.filter((m) => !/^(windowlit\/(read|write|options|val|subscribe)|get_config$|energy\/|recorder\/|frontend\/|config\/)/.test(m.type || '') && m.type !== 'windowlit/data_info');
test('an administrator writes the choice, a wrong number is told at its field, and only the choice is saved', async () => {
  const h = homeOf(), v = await open(h); assert.equal(v.q('[data-evsave]'), null); assert.equal(press(v.q('[data-evmode=kwh]')), true); await ticks(); assert.equal(v.q('[data-evmode=kwh]').getAttribute('aria-pressed'), 'true');
  press(v.q('[data-evsave]')); await wait(); assert.match(v.q('[role=alert]').textContent, /when the car is to be ready/); assert.equal(v.q('[data-evf=by]').getAttribute('aria-invalid'), 'true');
  type(v, 'by', '07:00'); await ticks(); type(v, 'kwh', '22'); type(v, 'power', '900'); press(v.q('[data-evsave]')); await wait(); assert.match(v.q('[role=alert]').textContent, /between 1 and 50/); type(v, 'power', '11'); type(v, 'max', '85'); press(v.q('[data-evsave]')); await wait(); assert.match(v.q('[role=alert]').textContent, /not in hundredths/);
  type(v, 'max', '1,25'); press(v.q('[data-evsave]')); await wait(); await wait(); const s = h.store.sg_ev_plan.chargers.wallbox; assert.deepEqual([s.by, s.mode, s.kwh, s.power, s.max, s.unit, s.hours], ['07:00', 'kwh', 22, 11, 1.25, 'SEK', null]); assert.equal(v.q('[data-evsave]'), null); assert.doesNotMatch(v.box().textContent, /Choose when/);
  assert.deepEqual(h.sent.filter((m) => m.type === 'windowlit/write').map((m) => m.key).filter((k) => !/aterstallning/.test(k)), ['sg_ev_plan']); assert.deepEqual(steers(h), []);
});
test('another screen saved in between: its change stays, and so does the other charger', async () => {
  const h = homeOf({ saved: { wallbox: CH } }); E.choicesNow(h); await wait(); h.state.before = () => { h.store.sg_ev_plan = { ver: 1, chargers: { wallbox: { ...CH, max: 1 }, garage: CH } }; h.bump('sg_ev_plan'); };
  await E.saveChoice(h, 'wallbox', { ...CH, hours: 6 }); const s = h.store.sg_ev_plan.chargers; assert.equal(s.wallbox.hours, 6); assert.equal(s.wallbox.max, 1); assert.equal(s.garage.hours, 4); assert.equal(E.choicesNow(h).v.wallbox.hours, 6);
});
test('Home Assistant says no: nothing is lost of what is written, and it is told', async () => {
  const h = homeOf({ saved: { wallbox: CH }, refuse: true }), v = await open(h); type(v, 'hours', '6'); await ticks(); press(v.q('[data-evsave]')); await wait(); await wait(); assert.match(v.q('[role=alert]').textContent, /Only an administrator/); assert.equal(v.q('[data-evf=hours]').value, '6'); assert.equal(h.store.sg_ev_plan.chargers.wallbox.hours, 4);
});
test('the 3D card shows the same words, and nothing in time travel', async () => {
  globalThis.document.createElementNS ??= () => ({}); const src = readFileSync(new URL('fn/energy.js', W), 'utf8'), m = /\n  drawCar\(\) \{([\s\S]*?)\n  \},/.exec(src); assert.ok(m); const run = new Function('morph', m[1]);
  const el = { hidden: true, querySelectorAll: () => [] }, put = [], me = { curves: { x: {} }, appliances: [], h: {}, k: { _timeT: null }, evEl: el, car: { html: (h, x, u, o) => (assert.equal(o.card, me.k), 'words'), after() {} }, cheap: { html: (h, x) => (assert.equal(x, me.curves.x), ' and machines'), after() {} } }; run.call(me, (e, s) => put.push(s)); assert.equal(el.hidden, false); assert.deepEqual(put, ['words and machines']); me.k._timeT = 1; run.call(me, (e, s) => put.push(s)); assert.equal(el.hidden, true);
});
test('advice only: no code here can start or stop anything', () => {
  const s = ['fn/system/ev-plan.js', 'fn/system/ev-find.js', 'fn/energy-lines.js', 'fn/energy.js', 'fn/dashboard-energy.js'].map((f) => [f, readFileSync(new URL(f, W), 'utf8')]); for (const [f, x] of s) assert.doesNotMatch(x, /callService|call_service|callApi|fireEvent|turn_o(n|ff)|execute_script|config\/automation/, f); assert.doesNotMatch(s[0][1], /import|callWS|fetch\(/, 'the counting reads and saves nothing');
});
