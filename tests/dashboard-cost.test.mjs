// "What it has cost" on the page: the period, the contract that an administrator writes, and what everybody else sees. And the line of the screensaver.
import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
process.env.TZ = 'Europe/Stockholm';
import { page, home as house, ticks, clean } from './dashboard-page.mjs';
const F = '../custom_components/windowlit/www/windowlit/fn/', H = 3600e3;
afterEach(() => { clean(); history.state = null; location.hash = ''; });
const wait = async () => { for (let i = 0; i < 14; i++) { await new Promise((r) => setTimeout(r, 10)); await ticks(5); } };
const raw = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return Array.from({ length: 24 }, (_, i) => ({ start: new Date(d.getTime() + i * H).toISOString(), value: i === 23 ? 0.1 : 1 })); };
function homeOf(contract, admin = true, over = {}) {
  const store = { sg_electricity_contract: contract }, state = { refuse: false }, E = (n) => ['100', { device_class: 'energy', state_class: 'total_increasing', unit_of_measurement: 'kWh', friendly_name: n }], use = { 'sensor.in': 2, 'sensor.spa': 0.5 }; for (let i = 0; i < 9; i++) use['sensor.thing' + i] = 0.01 + i / 100;
  const callWS = async (m) => { if (m.type === 'windowlit/read') return m.key in store ? { exists: true, value: store[m.key] } : { exists: false, value: null }; if (m.type === 'windowlit/write') { if (state.refuse) throw { code: 'unauthorized' }; store[m.key] = m.value; return {}; } if (m.type === 'frontend/get_system_data') return { value: null };
    if (m.type === 'energy/get_prefs') return { energy_sources: [{ type: 'grid', flow_from: [{ stat_energy_from: 'sensor.in' }], flow_to: [] }], device_consumption: Object.keys(use).slice(1).map((e) => ({ stat_consumption: e, name: e.slice(7) })) }; if (m.type !== 'recorder/statistics_during_period') throw { code: 'unknown_command' };
    const step = m.period === 'hour' ? H : 3e5, end = Math.min(Date.parse(m.end_time) || Infinity, m.period === 'hour' ? Math.floor(Date.now() / H) * H : Date.now()), out = {}; for (const id of m.statistic_ids) if (use[id]) { out[id] = []; let q = 1000; for (let t = Date.parse(m.start_time); t + step <= end; t += step) out[id].push({ start: t, change: use[id] * step / H, state: (q += use[id] * step / H) }); } return out; };
  const h = house({ ...Object.fromEntries(Object.keys(use).map((e) => [e, E(e.slice(7))])), ...over }, { callWS, connection: {}, config: { currency: 'SEK' }, user: { is_admin: admin } }); return Object.assign(h, { store, refuse: state });
}
async function open(h) { const k = await page(h, {}, '#more'); await wait(); [...k.shadowRoot.querySelectorAll('.r')].find((x) => /Electricity/.test(x.textContent)).click(); await wait(); await wait(); const el = k._views.more.power.el; return { k, el, box: () => el.querySelector('.kost'), q: (s) => el.querySelector('.kost').querySelector(s), all: (s) => el.querySelector('.kost').querySelectorAll(s), said: () => el.querySelector('.kost').textContent.replace(/\s+/g, ' ') }; }
/** A press that stops where a listener says so, as in a browser: the page of rows must not take it for one of its own. */
const press = (b) => { let stop = false; const ev = { type: 'click', target: b, detail: 0, stopPropagation() { stop = true; }, preventDefault() {} }; for (let n = b; n && !stop; n = n.parentNode || n.host) for (const f of [...(n.on?.click || [])]) f(ev); return stop; };
const type = (v, f, x) => { const i = v.q(`[data-field=${f}]`); i.value = x; v.el.dispatchEvent({ type: 'input', target: i }); };

test('the dearest first, the period is chosen with a button, and the rest is shown when asked for', async context => {
  context.mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-10T11:00:00Z') });
  const v = await open(homeOf({ kind: 'fixed', price: 1, fees: 1 })); assert.match(v.said(), /What it has cost/); assert.match(v.said(), /spa About SEK 168 84 kWh, 25 % of the house/); assert.equal(v.all('.use .r').length, 7, '5, show more, and what is not measured');
  press(v.q('[data-period=day]')); await ticks(); assert.equal(v.q('[data-period=day]').getAttribute('aria-pressed'), 'true'); assert.match(v.said(), /spa About SEK 24 12 kWh/); assert.ok(v.k._views.more.power.open, 'the press stays on the page');
  press(v.q('[data-all]')); await ticks(); assert.equal(v.all('.use .r').length, 11); assert.equal(v.q('[data-all]'), null);
});
test('an administrator chooses the contract, a wrong number is told at its field, and the cost comes at once', async context => {
  context.mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-10T11:00:00Z') });
  const h = homeOf(null), v = await open(h); assert.match(v.said(), /What the appliances have used/); assert.match(v.said(), /Electricity contract: not chosen/); assert.equal(v.q('[data-save]'), null);
  press(v.q('[data-kind=monthly]')); await ticks(); assert.equal(v.all('input').length, 2); type(v, 'price', '85'); await ticks(); type(v, 'fees', 'x'); press(v.q('[data-save]')); await wait(); assert.match(v.q('[role=alert]').textContent, /not in hundredths/); assert.equal(v.q('[data-field=price]').getAttribute('aria-invalid'), 'true'); assert.equal(h.store.sg_electricity_contract, null);
  type(v, 'price', '0,85'); v.k.redraw(false); await ticks(); assert.equal(v.q('[data-field=price]').value, '0,85', 'what is written stays when the page is drawn again'); press(v.q('[data-save]')); await wait(); assert.match(v.q('[role=alert]').textContent, /Enter a number/);
  type(v, 'fees', '1.15'); press(v.q('[data-save]')); await wait(); await wait(); assert.deepEqual(h.store.sg_electricity_contract, { ver: 1, kind: 'monthly', price: 0.85, fees: 1.15, unit: 'SEK' }); assert.match(v.said(), /spa About SEK 168/); assert.match(v.said(), /Electricity contract: monthly price/); assert.equal(v.q('[data-save]'), null);
});
test('when Home Assistant says no, it is told and what was written stays', async () => {
  const h = homeOf(null), v = await open(h); h.refuse.refuse = true; press(v.q('[data-kind=hourly]')); await ticks(); assert.equal(v.all('input').length, 1); type(v, 'fees', '1'); press(v.q('[data-save]')); await wait(); assert.match(v.q('[role=alert]').textContent, /Only an administrator/); assert.equal(v.q('[data-field=fees]').value, '1'); assert.ok(v.q('[data-save]'));
});
test('others read the contract and cannot change it', async () => { const v = await open(homeOf({ kind: 'fixed', price: 1, fees: 1 }, false)); assert.match(v.said(), /Electricity contract: fixed price/); assert.match(v.said(), /Only an administrator can change/); assert.equal(v.q('form'), null); });
test('Home has no line about the cheapest electricity', async () => { const k = await page(homeOf({ kind: 'hourly', fees: 1 }), {}); await wait(); assert.ok(!/[Cc]heapest/.test(k.shadowRoot.textContent)); });
test('the screensaver tells the cheapest hour only with a contract by the hour', async context => {
  context.mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-10T11:00:00Z') });
  const { current } = await import(F + 'idle-row.js'), at = new Date(); for (const [kind, said] of [['hourly', true], ['monthly', false], [undefined, false]]) {
    const h = homeOf({ kind, price: 1, fees: 0 }, true, { 'sensor.price': ['1', { unit_of_measurement: 'SEK/kWh', raw_today: raw() }] }), V = { k: { _hass: h, _config: { energy: { price: 'sensor.price' }, idle_first: 'el' }, _fn: { activeOnes: new Map() } } }; current(V, () => null, at); await wait();
    const l = current(V, () => null, at).find((x) => /Electricity/.test(x.t)); assert.ok(l, 'the price now is still told'); assert.equal(/cheapest/.test(l.t), said, String(kind)); if (said) assert.match(l.t, at.getHours() === 23 ? /cheapest now/ : /cheapest 23–00/);
  }
});

test('no page of the dashboard, and not the recording of a missed visit, brings in the 3D engine: on a phone it is 750 kB for nothing', async () => {
  const { readFile } = await import('node:fs/promises'), root = new URL('../custom_components/windowlit/www/windowlit/', import.meta.url);
  const seen = new Map(), walk = async (url, from) => {
    if (seen.has(url.href)) return; seen.set(url.href, from); const s = await readFile(url, 'utf8');
    for (const m of s.matchAll(/(?:^|[;\n])\s*(?:import|export)\s[^;"']*?from\s*["'](\.[^"']+)["']|(?:^|[;\n])\s*import\s*["'](\.[^"']+)["']/g)) await walk(new URL((m[1] || m[2]).split('?')[0], url), url.href);
  };
  for (const f of ['card', 'home', 'rooms', 'air', 'lighting', 'more', 'evening', 'doorbell']) await walk(new URL(`fn/dashboard-${f}.js`, root), '');
  for (const f of ['quick-card', 'clip', 'camera-data', 'room-use']) await walk(new URL(`fn/${f}.js`, root), '');
  const name = (u) => u.split('/').pop(), bad = [...seen.keys()].find((u) => /three\.|overview\.js/.test(u)), way = []; for (let u = bad; u; u = seen.get(u)) way.unshift(name(u));
  assert.deepEqual(way, []); assert.ok(seen.size > 60, String(seen.size));
});
