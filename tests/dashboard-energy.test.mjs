// The electricity view inside the dashboard: opened from More and from Home, closed with Back, read with the keyboard.
import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
process.env.TZ = 'Europe/Stockholm';
import { page, home as house, ticks, clean } from './dashboard-page.mjs';
const push = history.pushState; let steps = []; history.pushState = (s, t, url) => { steps.push([s, url || '']); history.state = s; if (url) push(s, t, url); }; history.replaceState = (s, t, url) => { history.state = s; if (url) push(s, t, url); }; history.back = () => { steps.push('back'); };
afterEach(() => { clean(); steps = []; history.state = null; location.hash = ''; });
const H = 3600e3, W = (w, n) => [String(w), { device_class: 'power', unit_of_measurement: 'W', friendly_name: n }];
const callWS = async (m) => { if (m.type === 'energy/get_prefs') return { energy_sources: [{ type: 'grid', flow_from: [{ stat_energy_from: 'sensor.in' }], flow_to: [] }], device_consumption: [] }; if (m.type !== 'recorder/statistics_during_period') throw { code: 'unknown_command' };
  const step = m.period === 'hour' ? H : 3e5, end = Math.min(Date.parse(m.end_time) || Infinity, m.period === 'hour' ? Math.floor(Date.now() / H) * H : Date.now()), out = {}; for (const id of m.statistic_ids) { out[id] = []; for (let t = Date.parse(m.start_time); t + step <= end; t += step) out[id].push({ start: t, end: t + step, change: step / H, mean: 1 }); } return out; };
const homeOf = () => house({ 'sensor.p': W(2797, 'Meter'), 'sensor.in': ['5', { device_class: 'energy', unit_of_measurement: 'kWh' }], 'sensor.kettle': W(2000, 'Kettle') }, { callWS, connection: {} });
const wait = async () => { for (let i = 0; i < 12; i++) { await new Promise((r) => setTimeout(r, 10)); await ticks(5); } };
const config = { energy: { power: 'sensor.p' } };

test('More: the row Electricity opens the view, the keys choose an hour, and Back returns to the row', async () => {
  const k = await page(homeOf(), config, '#more'); await wait(); const b = [...k.shadowRoot.querySelectorAll('.r')].find((x) => /Electricity/.test(x.textContent)); assert.match(b.textContent, /2,797/); b.click(); await wait();
  const v = k._views.more, el = v.power.el; assert.ok(v.power.open && v.box.hidden && !el.hidden); assert.match(el.textContent, /Today/); assert.match(el.textContent, /so far/); assert.match(el.textContent, /Kettle/); assert.match(el.textContent, /No electricity price/);
  const plot = () => el.querySelector('[role=slider]'), was = Number(plot().getAttribute('aria-valuenow')), key = (n) => { el.dispatchEvent({ type: 'keydown', key: n, target: plot(), preventDefault() {}, stopPropagation() {} }); }; assert.equal(was, new Date().getHours());
  key('Home'); await ticks(); assert.equal(plot().getAttribute('aria-valuenow'), '0'); assert.match(plot().getAttribute('aria-valuetext'), /^00:00–01:00/); key('ArrowRight'); await ticks(); assert.equal(plot().getAttribute('aria-valuenow'), '1');
  assert.equal(v.dialog, v.power); el.querySelector('[data-back]').click(); await ticks(); assert.ok(!v.power.open && el.hidden && !v.box.hidden); assert.equal(k.shadowRoot.activeElement.dataset.r, b.dataset.r);
});

test('Home: the tile opens the same view, and closing it goes back to Home', async () => {
  const k = await page(homeOf(), config); await wait(); k.$('[data-act=electricity]').click(); await wait();
  const v = k._views.more; assert.equal(k.tab, 'more'); assert.ok(v.power.open); v.dialog.close(); assert.ok(steps.includes('back')); location.hash = ''; k._open(); await wait(); assert.equal(k.tab, 'home'); assert.equal(k.shadowRoot.activeElement.dataset.act, 'electricity');
});

test('a row with a path of its own still goes there, and a home without the setting has the row', async () => {
  const k = await page(homeOf(), { groups: [{ title: 'g', rows: [{ name: 'El', path: 'el', entity: 'sensor.p' }, { name: 'Now', entity: 'sensor.p' }] }] }, '#more'); await wait(); const g = k._views.more.groups[0].rows; assert.deepEqual(g.map((r) => [r.kind, r.path]), [['power', 'el'], ['power', '']]); clean();
  const n = await page(homeOf(), {}, '#more'); await wait(); assert.ok(n._views.more.groups.some((x) => x.rows.some((r) => r.name === 'Electricity')));
});

test('without contact the tile on Home is locked, as the row in More is', async () => {
  const h = homeOf(), k = await page(h, config); await wait(); k.hass = { ...h, connected: false }; await wait(); const b = k.$('[data-act=electricity]'); assert.equal(b.getAttribute('aria-disabled'), 'true'); b.click(); await wait(); assert.equal(k.tab, 'home');
});
