/* Values where the things stand in the plan of the quick card: the time a machine has left, the meter, lines to what uses the most, and the sheet behind them. */
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
process.env.TZ = 'Europe/Stockholm';
const { El, ticks } = await import('./dashboard-page.mjs');
const F = '../custom_components/windowlit/www/windowlit/fn/', load = (f) => import(F + f);
const START = Date.parse('2026-12-24T18:15:00+01:00'), MIN = 60e3, H = 3600e3, iso = (ms) => new Date(ms).toISOString();
mock.timers.enable({ apis: ['Date', 'setInterval'], now: START });
const V = await load('quick-values.js'), { timeLeftList, leftText } = await load('time-left.js'), M = await load('quick-model.js');

// ---------- a home: a kitchen and a laundry room, a washing machine that runs, a meter and three appliances ----------
const W = (w, device_id) => [device_id, { device_class: 'power', state_class: 'measurement', unit_of_measurement: 'W', friendly_name: device_id }, String(w)];
function home({ state = 'run', meter = '1840', saved = {}, more = {}, calls = null, energy = true } = {}) {
  const all = { 'sensor.wm_end': ['wm', { device_class: 'timestamp' }, iso(START + 85 * MIN), 'program_finish_time'], 'sensor.wm_state': ['wm', { device_class: 'enum' }, state, 'operation_state'],
    ...(meter === null ? {} : { 'sensor.grid': W(meter, 'meter'), 'sensor.grid_kwh': ['meter', { device_class: 'energy', state_class: 'total_increasing', unit_of_measurement: 'kWh' }, '100'] }),
    'sensor.kettle': W(1200, 'kettle'), 'sensor.pump': W(300, 'pump'), 'sensor.lamp': W(2, 'lamp'), 'sensor.wm_power': W(410, 'wm'), ...more };
  const entities = {}, states = {}, devices = {}; for (const [id, [d, attributes, s, translation_key]] of Object.entries(all)) { entities[id] = { entity_id: id, device_id: d, translation_key, platform: d === 'wm' ? 'home_connect' : 'x' }; devices[d] = { name: { wm: 'Washing machine', kettle: 'Kettle', pump: 'Pump', lamp: 'Lamp', meter: 'Meter' }[d] || d }; states[id] = { entity_id: id, state: s, attributes, last_changed: iso(START - H), last_updated: iso(START - H) }; }
  const callWS = async (m) => {
    if (calls) calls.push(m); if (/read$|las$/.test(m.type) && m.key) return { exists: m.key in saved || m.key === 'sg_version', value: saved[m.key] ?? null };
    if (m.type === 'energy/get_prefs') return { energy_sources: meter === null || !energy ? [] : [{ type: 'grid', flow_from: [{ stat_energy_from: 'sensor.grid_kwh', stat_rate: 'sensor.grid' }], flow_to: [] }], device_consumption: [] };
    if (m.type === 'recorder/statistics_during_period') { const step = m.period === 'hour' ? H : 3e5, out = {}; for (const id of m.statistic_ids) { out[id] = []; for (let x = Date.parse(m.start_time); x + step <= Date.now(); x += step) out[id].push({ start: x, change: step === H ? 0.5 : 0.04, mean: 0.3 }); } return out; }
    throw { code: 'unknown_command' };
  };
  return { connected: true, language: 'en', locale: { language: 'en', time_format: '24' }, config: { currency: 'SEK' }, user: {}, areas: {}, entities, devices, states, callWS, connection: {} };
}
const item = (type, x, z, ent, y = 0) => ({ type, nameLabel: type, x, y, z, aimDir: 0, m: [60, 60, 85], f: ['#ffffff'], ...(ent ? { ent } : {}) });
const LAYER = { fm_wash: item('washer', 7, 1, 'sensor.wm_state'), fm_meter: item('electricityMeterCabinet', 0.2, 3, 'sensor.grid', 1.2), fm_kettle: item('coffeeMaker', 2, 1, 'sensor.kettle', 0.9) };
const P = (o = {}, h = home()) => V.placesFrom({ layer: LAYER, ...o }, h), BOUND = { parts: { total: [{ e: 'sensor.grid', id: 'sensor.grid' }], gridIn: [{ e: 'sensor.grid_kwh', id: 'sensor.grid_kwh' }] } };
const keys = (v) => v.list.map((x) => x.key), all = ['machines', 'meter', 'power_lines'];

test('a machine that runs says its time where it stands, with the number of time-left.js', () => {
  const h = home(), v = V.signs(h, P(), BOUND, ['machines'], START), [x] = v.list, [own] = timeLeftList(h, null, START);
  assert.deepEqual(keys(v), ['m wm']); assert.equal(own.minutes, 85); assert.equal(x.short, '1 h 25 min'); assert.equal(x.label, 'Washing: ' + leftText(h, own)); assert.deepEqual([x.x, x.z], [7, 1]); assert.equal(v.from, null);
  assert.deepEqual(keys(V.signs(home({ state: 'pause' }), P(), BOUND, ['machines'], START)), [], 'a machine at rest says nothing');
});
test('a machine without a place in the drawing is not shown, also when its room is known', () => {
  const h = home(); h.devices.wm.area_id = 'laundry'; h.areas.laundry = { area_id: 'laundry', name: 'Laundry' }; const { fm_wash, ...rest } = LAYER;
  assert.deepEqual(keys(V.signs(h, P({ layer: rest }), BOUND, all, START)).filter((k) => k !== 'meter'), ['u sensor.kettle']);
  assert.deepEqual(keys(V.signs(h, P({ layer: { ...rest, fm_other: item('washer', 7, 1) } }), BOUND, ['machines'], START)), [], 'a washing machine in the drawing that is linked to nothing can be another one');
});
test('a symbol that somebody has moved into place, and a link to the furniture, count as a place', () => {
  const h = home(), at = (o) => V.signs(h, P(o, h), BOUND, ['machines'], START).list.map((x) => [x.x, x.z]);
  assert.deepEqual(at({ layer: {}, symbols: { 'sensor.wm_power': [6, 2] } }), [[6, 2]]); assert.deepEqual(at({ layer: { fm_a: item('washer', 5, 1) }, links: { 'sensor.wm_state': 'fm_a' } }), [[5, 1]]);
  assert.deepEqual(at({ layer: {}, symbols: { 'sensor.wm_power': ['x', null] } }), []); assert.deepEqual(at({ layer: { fm_wash: item('washer', 7, 1, 'sensor.wm_state', 2.7) } }), [], 'on the floor above');
});
test('what the house was drawn with: moved, hidden and replaced things follow', async () => {
  const h = home(), room = (id, x0, x1) => ({ id, nameLabel: id, p: [[x0, 0], [x1, 0], [x1, 4], [x0, 4]], storey: 0 }), { normPlan } = await load('planbuild.js');
  const plan = normPlan({ use: true, room: [room('kitchen', 0, 5), room('laundry', 5, 8)], wallList: [{ id: 'v1', a: [0, 0], b: [8, 0], t: 0.2 }], items: { fm_w: item('washer', 7, 1, 'sensor.wm_state') } }), at = (layer) => V.signs(h, V.placesFrom({ plan, layer }, h), null, ['machines'], START).list.map((x) => [x.x, x.z]);
  assert.ok(V.placesFrom({ plan }, h).drawing, 'the drawing is used'); assert.deepEqual(at({}), [[7, 1]]); assert.deepEqual(at({ item_w: { x: 6, y: 0, z: 3, aimDir: 90 } }), [[6, 3]]); assert.deepEqual(at({ item_w: { hidden: true } }), []); assert.deepEqual(at({ fm_n: { ...item('dryer', 1, 1), replaces: 'item_w' } }), []);
});
test('a home that sells, with panels whose power is not known, says so in words, and never that it buys', () => {
  const say = (meter) => V.signs(home({ meter }), P(), { parts: { ...BOUND.parts, sunEnergy: [{ e: 'sensor.sun_kwh', id: 'sensor.sun_kwh' }] } }, ['meter'], START).list[0].label;
  assert.match(say('-900'), /900 W sold to the grid$/); assert.doesNotMatch(say('-900'), /-|\u2212|bought/); assert.match(say('900'), /900 W bought from the grid$/);
});
test('a home without a meter: no sign, no lines, and the machines are still told', () => {
  const h = home({ meter: null }); assert.deepEqual(keys(V.signs(h, P(), null, all, START)), ['m wm']); assert.equal(V.signs(h, P(), null, all, START).from, null);
});
test('a value that does not answer is not a sign, and never a zero', () => {
  for (const s of ['unavailable', 'unknown', '']) { const v = V.signs(home({ meter: s }), P(), BOUND, all, START); assert.deepEqual(keys(v), ['m wm'], s); assert.equal(v.from, null); }
  const h = home(); for (const e of ['sensor.wm_end', 'sensor.kettle']) h.states[e] = { ...h.states[e], state: 'unavailable' }; assert.deepEqual(keys(V.signs(h, P(), BOUND, all, START)), ['meter', 'u sensor.wm_power']);
});
test('the meter says what the page Electricity says, and the lines go to what uses the most', () => {
  const v = V.signs(home(), P({ symbols: { 'sensor.pump': [4, 3], 'sensor.lamp': [3, 3] } }), BOUND, all, START); assert.deepEqual(keys(v), ['meter', 'm wm', 'u sensor.kettle', 'u sensor.pump'], 'a lamp of 2 W has no line');
  assert.match(v.list[0].short, /^1[.,]8 kW$/); assert.match(v.list[0].label, /^Power right now: 1[.,]8 kW in the whole home$/); assert.deepEqual(v.from, { x: 0.2, z: 3 }); assert.deepEqual(v.list.map((x) => x.line), [0, 410, 1200, 300]);
  assert.equal(v.list[1].short, '1 h 25 min · 410 W', 'the machine and its power share one sign'); assert.match(v.list[1].label, /Washing: 1 h 25 min left, done 19:40\. Washing machine: 410 W/);
  for (const x of v.list.filter((q) => q.line)) assert.match(x.label, /\d W|kW/, 'the value is there in words');
  assert.deepEqual(keys(V.signs(home(), P(), BOUND, ['meter'], START)), ['meter']); assert.deepEqual(keys(V.signs(home(), P(), BOUND, [], START)), []);
});
test('never more than five lines, and what stands in the same place shares one', () => {
  const more = {}, symbols = {}; for (let i = 0; i < 9; i++) { more['sensor.a' + i] = W(100 + i * 10, 'a' + i); symbols['sensor.a' + i] = [1 + i * 0.7, 2]; } symbols['sensor.a8'] = [1 + 7 * 0.7, 2.1];
  const l = V.signs(home({ more }), P({ layer: { fm_meter: LAYER.fm_meter }, symbols }), BOUND, ['power_lines'], START).list; assert.equal(l.length, V.MOST); assert.equal(l[0].line, 350); assert.match(l[0].name, / \+1$/); assert.deepEqual(l.map((x) => x.line), [350, 160, 150, 140, 130]);
});
test('the lines are as wide as in 3D', async () => { const { lineWidth } = await load('energy-lines.js'); for (const w of [0, 5, 40, 400, 3000, 9000]) assert.equal(V.lineWidth(w), lineWidth(w)); });

// ---------- metres to the picture ----------
const GROUPS = [{ id: 'kitchen', room: [[0, 0, 5, 4]] }, { id: 'laundry', room: [[5, 0, 8, 2]] }, { id: 'hall', room: [[5, 2, 8, 4]] }];
const seen = (turn, sx = 0.1, sy = 0.2) => GROUPS.map((g) => { const [a, b, c, d] = g.room[0], p = turn(a, b), q = turn(c, d), X = (v) => 0.5 + v * sx * 0.5, Y = (v) => 0.5 + v * sy * 0.5; return { id: g.id, box: [X(Math.min(p[0], q[0])), Y(Math.min(p[1], q[1])), X(Math.max(p[0], q[0])), Y(Math.max(p[1], q[1]))] }; });
test('the rooms say how the plan lies, whichever way the house is turned', () => {
  for (const turn of [(x, z) => [x, z], (x, z) => [-z, x], (x, z) => [-x, -z], (x, z) => [z, -x]]) { const f = V.planFit(GROUPS, seen(turn)); assert.ok(f); const [a, b] = turn(7, 1), [x, y] = f(7, 1); assert.ok(Math.abs(x - (0.5 + a * 0.05)) < 1e-9 && Math.abs(y - (0.5 + b * 0.1)) < 1e-9); }
});
test('rooms that do not agree, or could lie in two ways, give no place at all', () => {
  assert.equal(V.planFit([GROUPS[0]], [seen((x, z) => [x, z])[0]]), null, 'one room says nothing about which way is up'); assert.equal(V.planFit(GROUPS, []), null); assert.equal(V.planFit(undefined, undefined), null);
  const s = seen((x, z) => [x, z]); assert.equal(V.planFit(GROUPS, [{ ...s[0], box: s[1].box }, { ...s[1], box: s[2].box }, { ...s[2], box: s[0].box }]), null, 'another home');
});

// ---------- on the picture: a page with sizes ----------
const rect = (l, t, w, h) => ({ left: l, top: t, right: l + w, bottom: t + h, width: w, height: h });
Object.defineProperty(El.prototype, 'firstElementChild', { configurable: true, get() { return this.childNodes.find((c) => c.nodeType === 1) || null; } });
Object.defineProperty(Object.prototype, 'getPropertyValue', { value(k) { return (this.v || {})[k] || ''; }, configurable: true });
globalThis.getComputedStyle ??= () => ({ fontSize: '16px' });
window.CSS ??= { escape: (s) => s };
const fits = El.prototype.fits; El.prototype.fits = function (sel) { return sel.split(',').some((q) => { const no = /:not\((.+)\)$/.exec(q); return fits.call(this, no ? q.slice(0, no.index) : q) && !(no && fits.call(this, no[1])); }); };   // the page knows no :not()
El.prototype.getBoundingClientRect = function () { if (this._rect) return this._rect; if (this.hidden) return rect(0, 0, 0, 0); if (this.className === 'vt') { const w = Math.max(44, 14 + this.textContent.length * 7), x = parseFloat(this.style.left), y = parseFloat(this.style.top); return rect(x - w / 2, y - 22, w, 44); } return rect(0, 0, 0, 0); };
function picture(w = 400, h = 200, things = []) {
  const b = document.createElement('div'); b.className = 'bild'; b._rect = rect(0, 0, w, h); const svg = document.createElement('svg'); svg._rect = rect(0, 0, w, h); b.appendChild(svg);
  for (const [cls, ...r] of things) { const e = document.createElement('span'); e.className = cls; e._rect = rect(...r); b.appendChild(e); } return b;
}
const fit = V.boxFit([0, 0, 8, 4]), shown = (b) => b.querySelectorAll('.vt').filter((x) => !x.hidden), over = (a, c) => a.left < c.right && c.left < a.right && a.top < c.bottom && c.top < a.bottom;
const sign = (key, x, z, line = 0) => ({ key, icon: 'clock', short: '25 min', name: '', label: key, x, z, line, sheet: {} });

test('the signs keep clear of names, lamps, buttons and each other, and show which thing they are for', () => {
  const things = [['nm', 170, 90, 60, 20], ['oppna', 12, 150, 120, 44], ['tb', 180, 112, 40, 18], ['zk', 344, 60, 44, 130]], b = picture(400, 200, things); V.lay(b, { from: null, list: [sign('a', 4, 2), sign('b', 4.2, 2)] }, fit);
  const l = shown(b); assert.equal(l.length, 2); const boxes = [...l.map((x) => x.getBoundingClientRect()), ...things.map(([, ...r]) => rect(...r))];
  boxes.forEach((p, i) => boxes.slice(i + 1).forEach((q) => { if (boxes.indexOf(p) < l.length) assert.ok(!over(p, q)); })); assert.ok(b.querySelector('.vll circle'), 'moved aside: a thin line back to the thing');
  for (const x of l) { const r = x.getBoundingClientRect(); assert.ok(r.width >= 44 && r.height >= 44); assert.ok(r.left >= 0 && r.right <= 400 && r.top >= 0 && r.bottom <= 200); }
});
test('many things in a small room: some signs are left out, none lies on another, and a line never stands without its value', () => {
  const b = picture(160, 100, [['nm', 60, 40, 40, 20]]), list = Array.from({ length: 12 }, (_, i) => sign('u' + i, 4 + (i % 4) * 0.2, 2 + Math.floor(i / 4) * 0.2, 100)); V.lay(b, { from: { x: 0.2, z: 0.2 }, list }, fit);
  const l = shown(b), r = l.map((x) => x.getBoundingClientRect()); assert.ok(l.length > 0 && l.length < 12, String(l.length)); r.forEach((p, i) => r.slice(i + 1).forEach((q) => assert.ok(!over(p, q))));
  assert.equal(b.querySelectorAll('.c').length, l.length); assert.equal(b.querySelectorAll('.k').filter((x) => x.tag === 'path').length, l.length);
});
test('outside the frame, without places or without a plan there is nothing, and a sign is the same element when its number changes', () => {
  const b = picture(); V.lay(b, { from: null, list: [sign('a', 12, 2), sign('b', 2, 2)] }, fit); assert.deepEqual(shown(b).map((x) => x.dataset.value), ['b']);
  const el = shown(b)[0]; V.lay(b, { from: null, list: [sign('a', 12, 2), { ...sign('b', 2, 2), short: '24 min' }] }, fit); assert.equal(shown(b)[0], el); assert.match(el.textContent, /24 min/); assert.equal(el.getAttribute('aria-label'), 'b');
  for (const v of [null, { from: null, list: [] }]) { V.lay(b, { from: null, list: [sign('b', 2, 2)] }, fit); V.lay(b, v, fit); assert.equal(b.querySelector('.vts'), null); } V.lay(b, { from: null, list: [sign('b', 2, 2)] }, null); assert.equal(b.querySelector('.vts'), null);
});
test('the lines stand still with reduced motion and with calm effects, and are wider for more power', () => {
  const l = [{ from: [0, 0], to: [1, 1], w: 100 }, { from: [0, 0], to: [1, 0], w: 2000 }]; assert.match(V.linesHtml(l, true), /class="vlg still"/); assert.doesNotMatch(V.linesHtml(l, false), /still/); const w = [...V.linesHtml(l, false).matchAll(/class="c"[^>]*stroke-width:([\d.]+)px/g)].map((m) => Number(m[1])); assert.ok(w[1] > w[0]);
  assert.equal([...V.CSS.matchAll(/animation:vl-flow/g)].length, 1); assert.match(V.CSS, /@media \(prefers-reduced-motion:no-preference\)\{\.vlg:not\(\.still\) \.f\{animation:vl-flow/);
});

// ---------- the sheet ----------
const wait = async () => { for (let i = 0; i < 15; i++) await ticks(5); }, text = (html) => html.replace(/<svg.*?<\/svg>/gs, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
async function values(h) { let told = 0; const v = new V.PlanValues(() => { told++; }, () => { told++; }); v.ask(h); await wait(); assert.ok(told, 'the places are read'); return v; }
const open = async (v, h, s) => { v.html(h, s); await wait(); return v.html(h, s); };
test('the sheet of the meter: the day of system/day.js as bars, and what uses the most', async () => {
  const h = home({ saved: { sg_foremal: LAYER } }), v = await values(h); assert.deepEqual(keys(v.signs(h, all)), ['meter', 'm wm', 'u sensor.kettle']);
  const html = await open(v, h, v.signs(h, all).list[0].sheet), { electricityDay } = await load('system/day.js'), { kwh } = await load('dashboard-energy.js'), d = await electricityDay(h, v.b, {}); assert.equal(d.state, 'ok'); assert.ok(text(html).includes(text(kwh(h, d.total))), 'the total is the one of electricityDay()');
  assert.match(html, /role="slider"/); assert.match(text(html), /Today .*Used per hour|Today .*Bought per hour/); assert.match(text(html), /Uses the most right now .*Kettle 1[.,]2 kW, 65 % of the house/);
});
test('the sheet of a machine: its time, its own day when it measures it, else the home and a word about it', async () => {
  const h = home({ saved: { sg_foremal: LAYER } }), v = await values(h), s = { device: 'wm', entity: 'sensor.wm_end', title: 'Washing', key: 'm wm' }, own = text(await open(v, h, s)); assert.match(own, /1 h 25 min left, done 19:40/); assert.match(own, /Worked out from the power/); assert.doesNotMatch(own, /does not measure/);
  const none = home({ saved: { sg_foremal: LAYER } }); delete none.states['sensor.wm_power']; delete none.entities['sensor.wm_power']; const n = await values(none), said = text(await open(n, none, s)); assert.match(said, /It does not measure its own electricity\. This is the whole home\./); assert.match(said, /Uses the most right now/);
  const kwh = home({ more: { 'sensor.wm_kwh': ['wm', { device_class: 'energy', state_class: 'total_increasing', unit_of_measurement: 'kWh' }, '4'] } }); assert.deepEqual(V.ownMeter(kwh, null, s), { parts: { houseEnergy: [{ e: 'sensor.wm_kwh', id: 'sensor.wm_kwh' }] } });
});
test('the sheet without a meter, and one whose meter stopped answering, say so', async () => {
  const h = home({ meter: null, saved: { sg_foremal: LAYER } }); delete h.states['sensor.wm_power']; const v = await values(h), html = text(await open(v, h, { device: 'wm', entity: 'sensor.wm_end', title: 'Washing', key: 'm' })); assert.match(html, /No electricity meter found in Home Assistant/);
  const g = home({ saved: { sg_foremal: LAYER } }), w = await values(g), dead = { ...g, states: { ...g.states, 'sensor.grid': { ...g.states['sensor.grid'], state: 'unavailable' } } }; assert.match(text(await open(w, dead, { meter: true, title: 'Electricity', key: 'meter' })), /The electricity meter is not responding/);
});
test('places that could not be read are asked for again, and an error is no reason to show anything', async () => {
  const h = home(); let n = 0; const was = h.callWS; h.callWS = async (m) => { if (m.key === 'sg_foremal') { n++; throw new Error('gone'); } return was(m); }; const v = await values(h); assert.equal(n, 1); assert.deepEqual(keys(v.signs(h, all)), []); v.ask(h); await wait(); assert.equal(n, 1, 'not at once'); mock.timers.setTime(START + 2 * MIN); v.ask(h); await wait(); assert.equal(n, 2); mock.timers.setTime(START);
});

// ---------- the choice ----------
test('a card that was saved before shows none of it, and keeps its text', () => {
  for (const image of [undefined, {}, { hide: ['people'] }, { hide: 'all' }]) { const m = M.normalize({ type: 'custom:windowlit-quick-card', image }); assert.deepEqual(m.image.also, []); assert.doesNotMatch(JSON.stringify(M.toYaml(m)), /also/); }
  for (const k of M.IN_PLAN) assert.ok(!M.ON_PICTURE.includes(k), 'ON_PICTURE shows until it is hidden');
  const m = M.normalize({ image: { also: ['power_lines', 'machines', 'nonsense'] } }); assert.deepEqual(m.image.also, ['machines', 'power_lines']); assert.deepEqual(M.toYaml(m).image, { also: ['machines', 'power_lines'] }); M.onlyHouse(m.image); assert.deepEqual(m.image.also, []);
});

// ---------- in the card ----------
const own = { ...customElements }; let Card; Object.assign(customElements, { get: () => undefined, define: (n, c) => { if (n === 'windowlit-quick-card') Card = c; } }); await load('quick-card.js?values'); Object.assign(customElements, own);
const PLAN = { format: 1, modelRef: 'm', box: [0, 0, 8, 4], groups: GROUPS.map((g) => ({ ...g, nameLabel: g.id, light: [] })) };
async function card(h, image) {
  globalThis.fetch = async (u) => ({ ok: /quick-plan\.json/.test(String(u)), json: async () => structuredClone(PLAN) }); const k = new Card(); k.setConfig({ type: 'x', image: { photo: 'plan', ...image } }); document.body.append(k); k.hass = h; clearInterval(k._tick); await wait(); return k;
}
const size = (k) => { const b = k.shadowRoot.querySelector('.bild'); b._rect = rect(0, 0, 400, 200); b.querySelector('svg')._rect = rect(0, 0, 400, 200); return b; };
test('in the card: nothing is loaded or read for a card that has not chosen it', async () => {
  const calls = [], k = await card(home({ saved: { sg_foremal: LAYER }, calls })), b = size(k); k._about(); await wait(); assert.ok(b.querySelector('polygon'), 'the plan is drawn'); assert.equal(k._vmP, undefined); assert.equal(b.querySelector('.vts'), null); assert.equal(k.shadowRoot.querySelector('style[data-values]'), null); assert.ok(!calls.some((m) => /sg_foremal|sg_enheter/.test(m.key || ''))); k.remove();
});
test('in the card: the signs come, a tap opens the sheet, a tap on an appliance opens its dialog, and closing gives focus back', async () => {
  const h = home({ saved: { sg_foremal: LAYER } }), k = await card(h, { also: all }); let b = size(k); k._about(); await wait(); b = size(k); k._about(); await wait();
  assert.deepEqual(shown(b).map((x) => x.dataset.value), ['meter', 'm wm', 'u sensor.kettle']); assert.equal(b.querySelectorAll('.c').length, 2);
  const m = shown(b)[0]; m.focus(); k._click({ target: m }); await wait(); const ark = k.shadowRoot.querySelector('.ark'); assert.equal(ark.hidden, false); assert.match(ark.textContent, /Uses the most right now/); assert.ok(ark.querySelector('[role=slider]')); assert.equal(ark.getAttribute('aria-label'), 'Electricity');
  k._click({ target: ark.querySelector('[data-sheet=close]') }); assert.equal(ark.hidden, true); assert.equal(k.shadowRoot.activeElement, m);
  k._click({ target: m }); await wait(); let more = null; k.dispatchEvent = (e) => { more = e.detail.entityId; return true; }; k._click({ target: ark.querySelector('.use .r') }); assert.equal(more, 'sensor.kettle'); assert.equal(ark.hidden, true); k.remove();
});
test('in the card: on the picture of the plan the rooms say where the things are, and the section has none of it', async () => {
  const pic = { format: 2, modelRef: 'm', image: { width: 2, height: 1 }, room: GROUPS.map((g) => { const [a, b, c, d] = g.room[0].map((v, i) => 1 - v / (i % 2 ? 4 : 8)), box = [c, d, a, b]; return { id: g.id, nameLabel: g.id, light: [], lamps: [], box, poly: [[c, d], [a, d], [a, b], [c, b]], surface: 0.2, mask: null }; }) };   // the entrance is on the other side: half a turn
  const h = home({ saved: { sg_foremal: LAYER } }), show = async (view) => { globalThis.fetch = async (u) => { const d = /quick-plan\.json/.test(u) ? PLAN : /-rooms\.json/.test(u) && !/portrait/.test(u) ? pic : null; return { ok: !!d, json: async () => structuredClone(d) }; };
    const k = new Card(); k.setConfig({ type: 'x', image: { view, also: ['machines', 'power_lines'] } }); const go = El.prototype.getBoundingClientRect; El.prototype.getBoundingClientRect = function () { return this.className.startsWith('bild') || (this.tag === 'svg' && this.parentNode?.className.startsWith('bild')) ? rect(0, 0, 400, 200) : go.call(this); };
    try { document.body.append(k); k.hass = h; clearInterval(k._tick); for (let i = 0; i < 4; i++) { await wait(); k._about(); } return [k, k.shadowRoot.querySelector('.bild'), k.shadowRoot.querySelector('.bild img')]; } finally { El.prototype.getBoundingClientRect = go; k.remove(); } };
  const [, b, img] = await show('plan'); assert.ok(img, 'the picture, not the drawing'); const l = shown(b); assert.deepEqual(l.map((x) => x.dataset.value), ['m wm', 'u sensor.kettle']); assert.deepEqual(l[0]._at.map(Math.round), [50, 150], 'x 7 of 8 and z 1 of 4, turned half a turn'); assert.equal(b.querySelectorAll('.c').length, 2);
  const [, s, picture] = await show('section'); assert.ok(picture); assert.equal(s.querySelector('.vts'), null); assert.equal(s.querySelector('.vlw'), null);
});
const gathered = () => new Promise((r) => setTimeout(r, 300));   // a value that is neither an alarm nor an answer comes within 250 ms
test('in the card: a new number is written in the same sign and the picture is not drawn again', async () => {
  const h = home({ saved: { sg_foremal: LAYER } }), k = await card(h, { also: ['meter'] }); size(k); k._about(); await wait(); const b = size(k); k._about(); const el = shown(b)[0]; let drawn = 0; const was = k._drawImage; k._drawImage = function (...a) { drawn++; return was.apply(this, a); };
  k.hass = { ...h, states: { ...h.states, 'sensor.grid': { ...h.states['sensor.grid'], state: '950' } } }; await gathered(); assert.equal(shown(b)[0], el); assert.match(el.textContent, /950 W/); assert.equal(drawn, 0);
  k.hass = { ...k._h, states: { ...k._h.states, 'sensor.grid': { ...h.states['sensor.grid'], state: 'unavailable' } } }; await gathered(); assert.equal(b.querySelector('.vts'), null, 'no answer, no sign'); k.remove();
});
