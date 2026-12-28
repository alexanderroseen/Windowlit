/* Which weather entity the views read when a home has none, one or several: one answer for every view, and no jumping between them.
   WEATHER_FROM: run it against another build of the card, as a file URL ending in fn/. "one source" says the same there as here. */
import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { El } from './dashboard-page.mjs';
El.prototype.insertAdjacentHTML ||= function (where, html) { const e = document.createElement('div'); e.innerHTML = html; const l = [...e.childNodes]; if (where === 'afterend') this.after(...l); else if (where === 'afterbegin') this.prepend(...l); else this.append(...l); };
const F = process.env.WEATHER_FROM || '../custom_components/windowlit/www/windowlit/fn/', load = (f) => import(F + f);
const [{ info }, { wall }, { default: house }, { default: I }, { draw }, { default: time }, W] = await Promise.all(['quick-weather.js', 'wall-panel.js', 'weather.js', 'idle-info.js', 'idle-row.js', 'time.js', 'weather-state.js'].map(load));
const MIN = 6e4, realNow = Date.now, T0 = Date.parse('2026-06-10T12:00:00Z'); let now = T0;
const at = (minutes) => { now = T0 + minutes * MIN; Date.now = () => now; }; afterEach(() => { Date.now = realNow; });
const A = 'weather.accuweather', B = 'weather.forecast_home', C = 'weather.third', SILENT = 'unavailable';
/** states: { id: state } in the order of the home, or [state, minutes since T0 when it changed]. The temperature tells them apart: 11, 12, 13. */
const home = (states, { connection, entities = {}, asked } = {}) => ({ language: 'en', locale: { language: 'en', time_format: '24' }, config: { unit_system: { temperature: '°C' } }, devices: {}, areas: {}, entities, ...(connection ? { connection } : {}),
  ...(asked ? { callWS: async (m) => { asked.push(m.target.entity_id); return {}; } } : {}),
  states: Object.fromEntries(Object.entries(states).map(([id, s]) => { const [state, changed = 0] = [].concat(s); return [id, { entity_id: id, state, last_changed: new Date(T0 + changed * MIN).toISOString(), attributes: state === SILENT ? {} : { temperature: { [A]: 11, [B]: 12, [C]: 13 }[id], temperature_unit: '°C' } }]; })) });

/** What each of the views says, with the card's choice and the one the model names. */
function views(h, { weather, model } = {}) {
  const out = {}, k = { _hass: h, _hassLive: h, _config: { weather }, _data: { surroundings: { weather: model }, roomGroups: [], entityList: {} }, _room: [], _scen: {}, _fn: null, isConnected: true, isAdmin: () => true, _entRoom: () => null, dataset: {} };
  const q = info(h, weather); out.quick = q && `${q.entity} ${q.temp} ${q.cond}`;
  k.shadowRoot = document.createElement('div'); k._frame_el = document.createElement('div'); wall(k); const vu = k._frame_el.querySelector('.vu'); out.wall = vu.hidden ? null : vu.textContent; k._removeWall();
  let v3 = null, layer = null; house.update.call({ k, said() {}, entity: house.entity, indoor: {}, source: { assign() {} }, assign: (v) => { v3 = v; }, vl: { update: (_, id) => { layer = id; } } }, h); out.house = v3 && `${v3.temp} ${v3.criterion}`; out.layer = layer;
  const own = { frost: I.frost, skyDome: I.skyDome }; let sky; I.frost = () => {}; I.skyDome = (_, v) => { sky = v; }; try { I.rows.call({ k, el: document.createElement('div') }); } finally { Object.assign(I, own); } out.sky = sky ? `${sky.entity_id} ${sky.state}` : null;
  const el = document.createElement('div'); el.innerHTML = '<button class="vk" aria-describedby="x"></button><div class="vilo-kol"></div>'; draw.call({ k, el, idling: true }, () => null, false, false); out.row = el.querySelector('.vilo-vader').textContent || null;
  const hist = new Map(Object.keys(h.states).map((id) => [id, [{ t: Date.now() - 5 * 36e5, s: 'rainy' }, { t: Date.now() - (Object.keys(h.states).indexOf(id) + 1) * 36e5, s: 'sunny' }]]));
  const t = Object.assign(Object.create(time), { k, hist, histFrom: Date.now() - 6 * 36e5, histTo: Date.now(), attr: new Map(), bus: [], el: {} }); for (const n of ['drawSaver', 'drawList', 'drawStatus']) t[n] = () => {}; t.tallyEvents(); out.time = t.events.filter((e) => e.saver === 'weather').map((e) => (Date.now() - e.end) / 36e5).join() || null;
  return out;
}
const says = (id, n, state, words) => ({ quick: `${id} ${n} ${state}`, wall: `Outside ${n} °C · ${words}`, house: `${n} ${state}`, layer: id, sky: `${id} ${state}`, row: `Outside ${n} °C${n}°${words}` });
const NONE = { quick: null, wall: null, house: null, layer: null, sky: null, row: null, time: null };

test('no source: no view says anything', () => { at(0); assert.deepEqual(views(home({})), NONE); assert.deepEqual(views(home({ 'sun.sun': 'above_horizon' })), NONE); });
test('one source: every view says what it has always said, chosen or not, also when it is silent', () => {
  at(0); const one = { ...says(B, 12, 'sunny', 'sun'), time: '1' }, quiet = { ...NONE, sky: `${B} unavailable`, time: '1' };
  for (const c of [{}, { weather: B }, { model: B }, { weather: 'weather.gone' }, { model: 'weather.gone' }, { weather: 'weather.gone', model: B }]) for (const connection of [undefined, {}]) {
    assert.deepEqual(views(home({ [B]: 'sunny' }, { connection }), c), one, JSON.stringify(c)); assert.deepEqual(views(home({ [B]: SILENT }, { connection }), c), quiet, JSON.stringify(c)); }
});
test('two sources, both answer: the first, as before', () => { at(0); assert.deepEqual(views(home({ [A]: 'cloudy', [B]: 'sunny' })), { ...says(A, 11, 'cloudy', 'overcast'), time: '1' }); });
test('two sources and the first is silent: every view takes the second', () => {
  at(0); for (const s of [SILENT, 'unknown']) assert.deepEqual(views(home({ [A]: s, [B]: 'sunny' })), { ...says(B, 12, 'sunny', 'sun'), time: '2' }, s);
  assert.equal(W.weatherSource(home({ [A]: SILENT, [B]: 'unknown' })), A, 'none answers: the first, as before');
});
test('a chosen source is never exchanged, however silent it is', () => {
  at(0); const h = home({ [A]: 'cloudy', [B]: SILENT }, { connection: {} }); assert.deepEqual(views(h, { weather: B }), { ...NONE, sky: `${B} unavailable`, time: '2' });
  const m = views(h, { model: B }); assert.deepEqual([m.house, m.wall, m.row, m.sky], [null, null, null, `${B} unavailable`], 'the one the model names is a choice too');
  assert.equal(W.weatherSource(home({ [A]: 'cloudy', [B]: 'sunny' }), B, A), B); assert.equal(W.weatherSource(home({ [A]: 'cloudy', [B]: 'sunny' }), undefined, B), B);
});
test('hidden and switched off entities are not taken by themselves, but can be chosen', () => {
  at(0); for (const how of [{ hidden: true }, { hidden_by: 'user' }, { disabled_by: 'user' }]) {
    const entities = { [A]: how }, h = home({ [A]: 'cloudy', [B]: 'sunny' }, { entities }); assert.deepEqual(views(h), { ...says(B, 12, 'sunny', 'sun'), time: '2' }); assert.deepEqual(views(h, { weather: A }), { ...says(A, 11, 'cloudy', 'overcast'), time: '1' });
    assert.equal(W.weatherSource(home({ [A]: 'cloudy' }, { entities })), null); assert.equal(W.weatherSource(home({ [A]: 'cloudy', [B]: SILENT }, { entities })), B, 'a hidden one does not step in for a silent one'); }
});
test('a source that comes back is used again when it has answered for half an hour, in every view at once', () => {
  const connection = {}, see = (states) => { const v = views(home(states, { connection })); return [v.quick, v.house, v.layer, v.sky, v.wall, v.row].map((x) => (/accuweather|11/.test(x) ? 'A' : 'B')).join(''); };
  at(0); assert.equal(see({ [A]: 'cloudy', [B]: 'sunny' }), 'AAAAAA'); at(1); assert.equal(see({ [A]: [SILENT, 1], [B]: 'sunny' }), 'BBBBBB');
  at(5); assert.equal(see({ [A]: ['cloudy', 5], [B]: 'sunny' }), 'BBBBBB'); at(34); assert.equal(see({ [A]: ['rainy', 20], [B]: 'sunny' }), 'BBBBBB', 'other weather is not a new return');
  at(35); assert.equal(see({ [A]: ['rainy', 20], [B]: 'sunny' }), 'AAAAAA');
});
test('one that comes and goes is left alone, and one in use that falls silent is left at once', () => {
  const connection = {}, use = (states) => W.weatherSource(home(states, { connection })); at(0); use({ [A]: SILENT, [B]: 'sunny' });
  for (let m = 1; m < 240; m++) { at(m); const up = Math.floor(m / 20) % 2; assert.equal(use({ [A]: up ? ['cloudy', Math.floor(m / 20) * 20] : SILENT, [B]: 'sunny' }), B, m + ' min'); }
  at(241); assert.equal(use({ [A]: ['cloudy', 241], [B]: SILENT }), A); at(242); assert.equal(use({ [A]: ['cloudy', 241], [B]: ['sunny', 242] }), A, 'and it stays with the first');
});
test('a page that has slept knows from Home Assistant when the source came back, and three sources go back to the best one', () => {
  let connection = {}; const use = (states) => W.weatherSource(home(states, { connection })); at(0); use({ [A]: SILENT, [B]: 'sunny' }); at(300); assert.equal(use({ [A]: ['cloudy', 100], [B]: 'sunny' }), A);
  connection = {}; at(0); assert.equal(use({ [A]: SILENT, [B]: SILENT, [C]: 'sunny' }), C); at(10); assert.equal(use({ [A]: SILENT, [B]: ['sunny', 10], [C]: 'sunny' }), C); at(40); assert.equal(use({ [A]: SILENT, [B]: ['sunny', 10], [C]: 'sunny' }), B);
  at(41); assert.equal(use({ [A]: SILENT, [C]: 'sunny' }), C, 'the one in use was removed'); at(42); assert.equal(W.weatherSource(home({ [A]: 'cloudy', [B]: 'sunny' }, { connection: {} })), A, 'another home has its own memory');
});
test('the forecast is asked for from the source that gives the weather now', () => {
  at(0); const asked = [], connection = {}, see = (states) => views(home(states, { connection, asked })); see({ [A]: SILENT, [B]: 'sunny' }); see({ [A]: ['cloudy', 0], [B]: 'sunny' }); assert.deepEqual([...new Set(asked)], [B]); at(31); see({ [A]: ['cloudy', 0], [B]: 'sunny' }); assert.equal(asked.at(-1), A);
});
test('the past is told by the source in use now, and does not disturb the choice', () => {
  at(0); const live = home({ [A]: SILENT, [B]: 'sunny' }, { connection: {} }); assert.equal(W.weatherSource(live), B);
  const t = Object.assign(Object.create(time), { k: { isAdmin: () => true, _config: {}, _data: {}, _fn: null }, hist: new Map([[A, [{ t: T0 - 9e6, s: 'rainy' }]], [B, [{ t: T0 - 9e6, s: SILENT }]]]), attr: new Map(), bus: [], ver: 1 });
  const past = t.view(live, T0 - 6e6); assert.equal(past.states[A].state, 'rainy'); assert.equal(past.states[B].state, SILENT); assert.equal(W.weatherSource(past), B); assert.equal(W.weatherSource(live), B);
});
test('the quick card notices that the half hour has gone, also when no weather has changed since', async () => {
  let K; const own = { ...customElements }; Object.assign(customElements, { get: () => undefined, define: (n, c) => { if (/quick-card$/.test(n)) K = c; } }); await load('quick-card.js?source'); Object.assign(customElements, own);
  const { Changes } = await load('quick-changes.js'), card = { _wxM: { info }, _m: { weather: {} }, _chg: new Changes() }, connection = {}, see = (h) => { card._chg.take(h); return K.prototype._wxInfo.call(card, h).entity; };
  at(0); assert.equal(see(home({ [A]: SILENT, [B]: 'sunny' }, { connection })), B); const back = home({ [A]: ['cloudy', 1], [B]: 'sunny' }, { connection }); at(1); assert.equal(see(back), B); at(30); assert.equal(see(back), B); at(31); assert.equal(see(back), A);
});
