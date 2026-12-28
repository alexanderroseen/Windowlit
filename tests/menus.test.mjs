// The menus of the 3D card: one list, one place per thing, and nothing out of reach.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const web = '../custom_components/windowlit/www/windowlit/';
const source = (name) => readFile(new URL(web + name, import.meta.url), 'utf8');
globalThis.self = globalThis;
const heading = {focus() {}};
const element = () => ({attrs: {}, on: {}, className: '', innerHTML: '', dataset: {}, kids: [],
  setAttribute(k, v) { this.attrs[k] = v; }, addEventListener(t, f) { this.on[t] = f; }, appendChild(x) { this.kids.push(x); }});
globalThis.document ??= {createElement: element};
const {drawList} = await import(web + 'fn/tool-list.js');
const {LayerPanel} = await import(web + 'fn/layers.js');

const TABS = [
  {id: 'ga', g: 'Discover', nameLabel: 'Walk around', m: 'See the home at eye level.', start: '.go'},
  {id: 'time', g: 'Discover', nameLabel: 'Time travel', m: ['Rooms', 'Lights']},
  {id: 'look', g: 'Screen', nameLabel: 'Appearance', v: () => '<Light>'},
];
function list(tool) {
  const inner = element(), said = [];
  drawList({v: {id: 'x'}, chooseTab: (id) => said.push(id), surface: {querySelector: (s) => (s === 'h2' ? heading : tool)}}, null, TABS, inner, 'Tools');
  const nav = inner.kids[0];
  return {html: nav.innerHTML, said, tap: (id) => nav.on.click({target: {closest: () => ({dataset: {flik: id}})}})};
}
const tool = (attrs = {}, o = {}) => ({n: 0, disabled: false, getClientRects: () => [1], getAttribute: (k) => attrs[k] ?? null, click() { this.n++; }, ...o});

test('a list has one surface per group, with every tool, its text or its state', () => {
  const {html} = list(null);
  assert.equal(html.split('<section').length - 1, 2);
  assert.equal(html.split('<li>').length - 1, TABS.length);
  assert.match(html, /See the home at eye level</);
  assert.match(html, /Rooms · Lights/);
  assert.match(html, /sgpl-v">&lt;Light&gt;</, 'the state is text, never markup');
});

test('a row whose tool has one thing to do does it at once', () => {
  const go = tool(), a = list(go);
  a.tap('ga'); assert.deepEqual(a.said, ['ga']); assert.equal(go.n, 1);
  a.tap('time'); assert.equal(go.n, 1, 'a tool with choices only opens');
  for (const still of [tool({'aria-pressed': 'true'}), tool({'aria-disabled': 'true'}), tool({}, {disabled: true}), tool({}, {getClientRects: () => []})]) {
    list(still).tap('ga'); assert.equal(still.n, 0, 'a tool that is on, off limits or hidden is left alone');
  }
  assert.doesNotThrow(() => list(null).tap('ga'), 'the tool has not come yet');
});

function layers(on, {admin = true} = {}) {
  const FEATURES = [['show', 'hemmet'], ['names', 'hemmet'], ['weather', 'time'], ['season', 'time'], ['grid', 'planera']].map(([id, layerGroup]) => ({id, layerGroup, kind: 'layer', nameLabel: id}));
  const set = [], F = {admin, activeOnes: new Map(), finns: () => true, varde: (id) => on.has(id), last: () => '', active: () => false,
    assignSeveral: async (m) => { set.push(m); for (const [id, v] of Object.entries(m)) on[v ? 'add' : 'delete'](id); }};
  const k = {_fn: F, _fnLib: {FEATURES, BASE_VIEW: [], LAYER_TEXT: {}, LAYER_GROUPS: [{id: 'hemmet', nameLabel: 'The home'}, {id: 'time', nameLabel: 'Time and weather'}, {id: 'planera', nameLabel: 'Design', admin: true}]},
    shadowRoot: {activeElement: null, querySelector: () => null}, getAttribute: () => '1'};
  const el = {innerHTML: '', on: {}, contains: () => true, querySelector: () => null, addEventListener(t, f) { this.on[t] = f; }};
  const p = new LayerPanel(k); p.draw(el); return {p, el, set, on};
}

test('every layer is in Layers, and a folded group says what is on in it', () => {
  const {el} = layers(new Set(['names', 'weather']));
  assert.deepEqual([...el.innerHTML.matchAll(/data-lager="(\w+)"/g)].map((m) => m[1]), ['show', 'names', 'weather', 'season', 'grid']);
  assert.match(el.innerHTML, /<section data-grupp="hemmet"/);
  assert.match(el.innerHTML, /<details[^>]*data-grupp="time"[^>]*><summary>.*?<small>weather<\/small>/);
  assert.match(el.innerHTML, /<details[^>]*data-grupp="planera"[^>]*><summary>(?!.*<small>.*planera)/);
  assert.doesNotMatch(layers(new Set(), {admin: false}).el.innerHTML, /data-lager="grid"/, 'planning is for the administrator');
});

test('a group that was opened stays open, and Undo takes the start view back', async () => {
  const {p, el, set, on} = layers(new Set(['names']));
  el.on.toggle({target: {dataset: {fall: 'time'}, open: true}}); p.draw(el);
  assert.match(el.innerHTML, /data-fall="time"[^>]* open>/);
  el.on.toggle({target: {dataset: {fall: 'time'}, open: false}}); p.draw(el);
  assert.doesNotMatch(el.innerHTML, /data-fall="time"[^>]* open>/);
  await p.others({names: false}, 'Start position Simple selected.'); assert.equal(on.has('names'), false);
  const undo = {dataset: {angra: ''}, getAttribute: () => null};
  await p.click({target: {closest: () => undo}}, el);
  assert.deepEqual(set.at(-1), {names: true}); assert.equal(on.has('names'), true);
});

test('a room starts with its lights and ends with the curve', async () => {
  const bar = await source('fn/mode-bar.js'), row = bar.slice(bar.indexOf('${lamps ? '), bar.indexOf('</div>`;', bar.indexOf('${lamps ? ')) + 400);
  assert.ok(row.indexOf('${lamps}') < row.indexOf('${climate}') && row.indexOf('${more}') < row.indexOf('curveRoom('));
  const home = await source('fn/ui/styrpanel.js');
  assert.ok(home.indexOf('"sgber-lyser"') < home.indexOf('"sgber-genv"') && home.indexOf('"sgber-genv"') < home.indexOf('"sgber-kom"'), 'Turn all off comes right after what is on');
});

test('the lists of the house planner are in the side panel, never above the drawing', async () => {
  const text = await source('fn/drawer.js'), from = text.indexOf('<div class="rtyta">'), side = text.indexOf('<div class="rtsida"');
  assert.ok(from > 0 && side > from); assert.doesNotMatch(text.slice(from, side), /<select/);
  assert.match(text.slice(side, side + 260), /id="rtvan"/);
});

test('a thing has one place: the grid under Measure, light at night under Appearance', async () => {
  const settings = await source('fn/settings.js'), idle = settings.slice(settings.indexOf('  idleTab() {'), settings.indexOf('\n  }', settings.indexOf('  idleTab() {')));
  assert.doesNotMatch(idle, /inljus/); assert.equal(settings.split('class="inljus"').length - 1, 1);
  assert.match(await source('fn/mode-sheet.js'), /\[data-flik=rethink\][^{]*\[data-act=rutnat\]\{display:none\}/);
  // the row with Measure, Grid and Rethink is borrowed by those tools only: Add has none of them, and Rethink is hidden nowhere but under Measure
  const list = await source('fn/planning-sheet.js'), rowsOf = (id) => list.match(new RegExp(`id: "${id}"[^\\n]*rows: (\\[[^\\]]*\\])`))[1];
  assert.deepEqual(['mat', 'rethink', 'furnish'].map(rowsOf), ['["planera"]', '["planera"]', '["items"]']);
});

test('a tool without a place of its own stands in the list under its own name, never behind "More"', async () => {
  const {ExploreSheet} = await import(web + 'fn/mode-sheet.js'), rows = ['roomName', 'bildlage', 'ga', 'goodnight', 'unknown'].map((fn) => ({dataset: {fn}, hidden: false}));
  const k = {isAdmin: () => false, _fnLib: {FEATURES: [{id: 'roomName', nameLabel: 'Room names in the view'}]}, shadowRoot: {querySelector: () => null, querySelectorAll: () => rows}};
  const sheet = new ExploreSheet(k), got = sheet.tabs().filter((t) => t.id.startsWith('rest-'));
  assert.deepEqual(got.map((t) => [t.id, t.g, t.nameLabel]), [['rest-roomName', 'Other', 'Room names in the view'], ['rest-unknown', 'Other', 'More']]);
  const lent = []; sheet.borrowRow = (r) => lent.push(r.dataset.fn); sheet.fill({}, 'rest-roomName'); assert.deepEqual(lent, ['roomName']);
  k.isAdmin = () => true; assert.deepEqual(sheet.tabs().filter((t) => t.id.startsWith('rest-')), [], 'an admin has them in Design');
});

test('the open tool stays while a saved thing is built into the house, and the list comes only when its row does not come back', async (t) => {
  t.mock.timers.enable({apis: ['setTimeout']}); let now = 0; t.mock.method(performance, 'now', () => now);
  const {ScheduleSheet} = await import(web + 'fn/planning-sheet.js'), k = {isAdmin: () => true, _sheet: {v: {id: 'planera', tab: 'furnish'}}}, sheet = new ScheduleSheet(k); let row = false, again = 0;
  sheet.tabs = () => (row ? [{id: 'itemList'}, {id: 'furnish'}] : [{id: 'itemList'}]); sheet.redraw = () => { again++; };
  assert.equal(sheet.rebuilding('furnish'), false, 'nothing is being built: the list, as before');
  k._fmBuilding = true; assert.equal(sheet.rebuilding('furnish'), true); t.mock.timers.tick(200); assert.equal(again, 1, 'it looks again');
  k._fmBuilding = false; k._fmAfter = {}; assert.equal(sheet.rebuilding('furnish'), true, 'built, but the tool has not started yet');
  row = true; assert.equal(sheet.rebuilding('furnish'), false, 'the row is there');
  row = false; assert.equal(sheet.rebuilding('furnish'), true); now = 10001; assert.equal(sheet.rebuilding('furnish'), false, 'never empty for ever');
});
