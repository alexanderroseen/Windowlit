// The sun in the rooms, and a season chosen in the menu, by the clock at home when Home Assistant's profile says so. With home-clock.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
process.env.TZ = 'Europe/Stockholm';
import './dashboard-page.mjs';
const base = new URL('../custom_components/windowlit/www/windowlit/fn/', import.meta.url), load = (f) => import(new URL(f, base));
const L = await load('lang.js'), X = await load('home-date.js'), HOME = 'Europe/Stockholm', T = (s) => Date.parse(s);
const home = (time_zone) => { const h = { language: 'en-GB', locale: { language: 'en-GB', time_format: '24', ...(time_zone ? { time_zone } : {}) }, config: { country: 'SE', time_zone: HOME }, states: {} }; L.lang(h); return h; };
const on = async (screen, fn) => { process.env.TZ = screen; try { return await fn(); } finally { process.env.TZ = HOME; } }, SCREENS = [HOME, 'America/New_York', 'Pacific/Auckland'];
const TIMES = ['2026-12-26T00:02:07.250+01:00', '2026-12-26T21:30+01:00', '2026-03-29T03:01+02:00', '2026-10-25T02:30+01:00', '2027-01-01T00:02+01:00', '2026-07-01T00:02+02:00'].map(T);

test('a season keeps the time of day at home, and is what setMonth() gives on a screen there', async () => {
  for (const t of TIMES) for (const [m, d] of [[4, 15], [5, 21], [8, 15], [11, 21]]) { const want = await on(HOME, () => new Date(t).setMonth(m, d));
    for (const s of SCREENS) assert.equal(await on(s, () => X.inSeason(t, m, d, HOME)), want, `${s} ${new Date(t).toISOString()}`); assert.equal(X.inSeason(t, m, d, ''), want); }
  assert.match(readFileSync(new URL('../windowlit-card.js', base), 'utf8'), /inSeason\(d, /);
});
test('the sun in the rooms is that of the day at home', async () => {
  const { sunITheRooms, sunHtml } = await load('sun-in.js'), k = { _data: { ceilHeight: 2.4 }, _room: [{ id: 'r', nameLabel: 'R', box: [0, 0, 4, 4] }], _allMeshes: [], _meshPerName: {}, _sunDirection: () => null };
  for (const t of TIMES) { const ask = async (zone) => { home(zone); const res = await sunITheRooms(k, new Date(t), { lat: 59.33, lon: 18.07 }, async () => true); return [res.map((r) => r.per.map((p) => [+p.start, +p.end])), sunHtml(res, new Date(t))]; };
    const want = await on(HOME, () => ask('')); assert.ok(want[0][0].length, 'there is sun'); for (const s of SCREENS) assert.deepEqual(await on(s, () => ask('server')), want, `${s} ${new Date(t).toISOString()}`); }
});
