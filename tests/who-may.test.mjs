/* What takes an administrator, and that it is said: the list of every choice (who-may-list.mjs) against the code, and Settings, the colours, the screensaver and Explore
   as an administrator, an ordinary user, an account that only reads, a guest, a child, a panel on the wall and a screen that only shows meet them. The answers of the server are tried in prov/prov_store.py and prov/prov_roles.py. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { El, home, body, ticks } from './dashboard-page.mjs';
import { PANELS as FILES, controls, kept, read } from './who-may-find.mjs';
import * as LIST from './who-may-list.mjs';
const store = {}; let full = false;
globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { if (full) throw new Error('full'); store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
El.prototype.matches ??= El.prototype.fits; globalThis.CSS ??= { escape: (s) => s }; globalThis.screen ??= { width: 1280, height: 800 };
const W = '../custom_components/windowlit/www/windowlit/', load = (f) => import(W + f);
const M = await load('fn/who-may.js'), { Settings } = await load('fn/settings.js'), T = await load('fn/theme-choice.js'), I = await load('fn/idle-choice.js'), LIB = await load('functions.js'), { ExploreSheet, CheckSheet } = await load('fn/mode-sheet.js');
const { partOn } = await load('fn/part-on.js'), TH = await load('fn/themes.js'), ED = await load('fn/editor.js'), P = await load('fn/parts.js');
const rules = [...readFileSync(new URL('../custom_components/windowlit/const.py', import.meta.url), 'utf8').matchAll(/\("(\w+_)", "alla"\)/g)].map((m) => m[1]);
const sorted = (l) => [...new Set(l)].sort(), missing = (code, list) => sorted(code).filter((x) => !list.includes(x)), gone = (code, list) => list.filter((x) => !code.includes(x));

// ---------- the list ----------
const HOLDS = ['screen', 'screen in the home', 'home', 'nothing'], WHO = ['anyone', 'own', 'admin'];
test('every control in Settings, Layers and Customise Check is in the list, and the list has none that is gone', () => {
  assert.deepEqual(Object.keys(LIST.PANELS).sort(), [...FILES].sort());
  for (const f of FILES) {
    const code = controls(read(`fn/${f}.js`)), rows = LIST.PANELS[f], ids = rows.flatMap((r) => r[2]);
    assert.deepEqual(missing(code, ids), [], `fn/${f}.js: a new choice. Write in who-may-list.mjs what it holds for and who may change it`); assert.deepEqual(gone(code, ids), [], `fn/${f}.js`); assert.equal(new Set(ids).size, ids.length, f);
    for (const [holds, who] of rows) { assert.ok(HOLDS.includes(holds) && WHO.includes(who), f); if (holds.includes('home')) assert.equal(who, 'admin', `${f}: what holds for the home takes an administrator`); else assert.notEqual(who, 'admin', f); }
  }
});
test('the check is red for a new choice, however it is written', () => {
  assert.deepEqual(controls('<select id="fnnew"${x ? " disabled" : ""}>'), ['id=fnnew']); assert.deepEqual(controls('<input type="checkbox" ${a ? `b="${c}"` : ""} data-new="${id}">'), ['data-new']);
  assert.deepEqual(controls('<button type="button" class="chip" data-fn="fresh">x</button>'), ['data-fn=fresh']); assert.deepEqual(controls('vxl(`data-other="${id}"`, 1)'), ['data-other']);
});
test('every tool in Explore and every function is in the list', () => {
  const text = read('fn/mode-sheet.js'), from = text.indexOf('const U_TABS'), ids = [...text.slice(from, text.indexOf('export class ExploreSheet')).matchAll(/\{ id: "(\w+)"/g)].map((m) => m[1]);
  assert.deepEqual(sorted(ids), sorted([...LIST.EXPLORE.anyone, ...LIST.EXPLORE.admin]));
  assert.deepEqual(sorted(LIB.FEATURES.filter((f) => f.admin).map((f) => f.id)), sorted(LIST.ADMIN_FUNCTIONS));
});
test('every field of the cards is in the list', () => {
  const names = (s) => s.flatMap((x) => (x.schema ? names(x.schema) : [x.name])), D = read('fn/dashboard-editor.js'), field = D.slice(D.indexOf('  field(k) {'), D.indexOf('\n', D.indexOf('  field(k) {')));
  const block = (name) => { const a = D.indexOf(`const ${name} = {`); return [...D.slice(a, D.indexOf('\n};', a)).matchAll(/^  (\w+):/gm)].map((m) => m[1]); };
  const code = { 'quick card': controls(read('fn/quick-editor.js')), 'quick card form': names(ED.quickCardForm().schema), 'light card': names(ED.adjustForm().schema), '3D card': names(ED.house3dForm().schema), dashboard: [...[...field.matchAll(/k === "(\w+)"/g)].map((m) => m[1]), ...block('LISTS'), ...block('ONES')] };
  assert.deepEqual(Object.keys(LIST.CARDS), Object.keys(code)); for (const [card, l] of Object.entries(code)) { assert.ok(l.length > 2, card); assert.deepEqual([missing(l, LIST.CARDS[card]), gone(l, LIST.CARDS[card])], [[], []], card); }
});
test('every place where something is kept is in the list, and the list agrees with the server about who may write it', () => {
  const K = kept(), known = (kind) => Object.keys(K[kind]).filter((k) => !/: /.test(k)), worked = (kind) => sorted(Object.keys(K[kind]).filter((k) => /: /.test(k)).map((k) => k.split(': ')[0]));
  assert.deepEqual([missing(known('browser'), [...LIST.BROWSER, ...LIST.COMING]), gone(known('browser'), LIST.BROWSER)], [[], []], 'kept in the browser');
  const all = [...LIST.SERVER.anyone, ...LIST.SERVER.admin]; assert.deepEqual([missing(known('server'), all), gone(known('server'), all)], [[], []], 'kept in Home Assistant');
  for (const kind of ['server', 'browser']) assert.deepEqual(worked(kind), sorted(Object.keys(LIST.WORKED_OUT[kind])), kind);
  assert.deepEqual(rules, ['fam_', 'sg_vila_'], 'no new keys are open'); const open = (k) => rules.some((r) => k.startsWith(r));
  assert.deepEqual(LIST.SERVER.anyone.filter((k) => !open(k)), []); assert.deepEqual(LIST.SERVER.admin.filter(open), ['sg_vila_vy'], 'the server is wider than the card for the angle, as before');
});

// ---------- the roles ----------
const ROLES = ['admin', 'user', 'reader', 'guest', 'child', 'only', 'kiosk'];
/** A card on one screen, with the functions of the card as they are and a server with the rules of const.py. */
function card(role, { config = {}, server = {}, features } = {}) {
  const admin = role === 'admin', h = home({}, { language: 'en', locale: { language: 'en' } });
  h.user = { id: 'u1', is_admin: admin }; h.states = { ...h.states, ...(role === 'guest' && { 'input_boolean.guest_mode': { entity_id: 'input_boolean.guest_mode', state: 'on', attributes: { friendly_name: 'Guest mode' } } }) }; h.states['automation.a'] = { state: 'on', attributes: {} }; for (const s of Object.values(h.states)) if (s.attributes?.user_id === 'u1') delete s.attributes.user_id;
  const k = { _hass: h, _config: role === 'kiosk' ? { ...config, panel: 'wall' } : config, _data: { roomGroups: [], room: [] }, _fnLib: LIB, tries: [], writes: [], drawn: 0, isAdmin: () => admin, getAttribute: () => 'isDark', shadowRoot: { activeElement: null, querySelector: () => null, querySelectorAll: () => [] }, _drawNow() {}, _apply() {},
    _readOut: async (key) => JSON.parse(JSON.stringify(server[key] ?? null)), _source: async () => ({ type: 'demo' }),
    _others: async (key, f) => { k.tries.push(key); if (role === 'reader' || (!admin && !rules.some((r) => key.startsWith(r)))) throw Object.assign(new Error('Only administrators can change this'), { code: 'unauthorized' }); const v = JSON.parse(JSON.stringify(server[key] ?? {})), r = f(v); server[key] = r?.write ?? v; k.writes.push(key); } };
  const F = (k._fn = new LIB.Features(k)); F.apply = async () => {}; F.write = async (f) => { k.tries.push('sg_hus_skarmar'); if (!admin) throw new Error('only an administrator can do this'); f(F.data); k.writes.push('sg_hus_skarmar'); };
  F.data = { standard: {}, displays: { [F.display.id]: { nameLabel: 'Hall tablet', type: 'tile', ...(features && { features }), ...(role === 'child' && { profile: 'barn' }), ...(role === 'only' && { read: { only: true } }) } } }; return k;
}
const said = [], settings = (k) => { const s = new Settings(k, { qualityName: { auto: 'Automatic', low: 'Low', medium: 'Medium', high: 'High', ultra: 'Ultra' }, lsQuality: 'sg_hus_kvalitet' }); s.goal = 's:' + k._fn.display.id; s.status = (t) => said.push(t); return s; };
const html = (s) => { const d = new El(); d.tag = 'div'; d.innerHTML = s; return d; }, words = (e) => e.textContent.replace(/\s+/g, ' ');
const tabsOf = (k) => { const s = settings(k); let v; k._sheet = { openUpOver: (b, x) => { v = x; } }; s.openUp(); return v.tabs.map((t) => t.id); };
const TAB = { display: 'displayHtml', idle: 'idleTab', people: 'peopleTab', advanced: 'advancedTab' };
test.beforeEach(() => { for (const k of Object.keys(store)) delete store[k]; full = false; said.length = 0; TH.setScreen(''); TH.setHome(''); });

const same = (e, where) => { const p = e.querySelectorAll('.whon'); assert.ok(p.length, where); for (const x of p) { assert.equal(words(x).trim(), 'Administrator Only an administrator can change this.', where); assert.ok(x.querySelector('.whom svg'), where + ': an icon and words'); } };
test('what only an administrator can change is shown in Settings with one mark and one sentence, and nobody else gets a control for it', () => {
  const adminOnly = ['fnmal', 'fnnamn', 'fntyp', 'fnprof'];
  for (const role of ROLES.slice(1)) for (const [tab, draw] of Object.entries(TAB)) {
    const e = html(settings(card(role))[draw]()), where = `${role}, ${tab}`; same(e, where);
    assert.deepEqual(adminOnly.filter((id) => e.querySelector('#' + id)), [], where); assert.deepEqual(['data-las', 'data-rum', 'data-fn'].filter((a) => e.querySelector(`[${a}]`)), [], where);
    for (const c of e.querySelectorAll('.whor')) assert.equal(c.querySelectorAll('input,select,button').length, 0, where + ': words, never a grey control');
  }
  const e = html(settings(card('user')).displayHtml()), t = words(e); for (const x of ['Hall tablet', 'Tablet', 'All features', 'View only', 'Lock the angle', 'Quick card picture', 'Other screens']) assert.ok(t.includes(x), x);
});
test('an administrator has every control as before, and sees which of them the others do not have', () => {
  const k = card('admin'), e = html(settings(k).displayHtml()); for (const id of ['fnmal', 'fnnamn', 'fntyp', 'fnprof']) assert.ok(e.querySelector('#' + id), id);
  assert.equal(e.querySelectorAll('[data-las]').length, 2); assert.equal(e.querySelectorAll('.whon').length, 0); assert.ok(e.querySelectorAll('.whom').length >= 5);
  assert.deepEqual(tabsOf(k), ['itemList', 'display', 'appearance', 'idle', 'home', 'people', 'advanced']); assert.deepEqual(tabsOf(card('user')), ['itemList', 'display', 'appearance', 'idle', 'home', 'people', 'advanced', 'fil']);
});
test('a function that an administrator has locked on a screen says the same sentence', () => {
  const k = card('user', { features: { tips: false } }), s = settings(k); s.inner = html(s.breakerField('x', s.tabFn('appearance'))); s.update(); const i = s.inner.querySelector('[data-id=tips]');
  assert.ok(i.disabled); assert.match(words(s.inner), /Only an administrator can change this\./); assert.doesNotMatch(words(s.inner), /Locked by admin/);
});
test('a function, a tool, the language and light or dark take no administrator and are kept on the screen', async () => {
  for (const role of ['user', 'reader', 'guest', 'only']) { const k = card(role), F = k._fn, id = 'tips', was = F.varde(id); assert.equal(await F.assign(id, !was), 'lokalt'); assert.equal(F.varde(id), !was); await F.assignView((v) => { v.hide.push('time'); }); assert.deepEqual(k.tries, [], role); assert.ok(store.sg_hus_skarm_egna && store.sg_hus_skarm_vy); delete store.sg_hus_skarm_egna; delete store.sg_hus_skarm_vy; }
  const e = html(settings(card('user')).appearanceHtml()); for (const id of ['fntema', 'fnsprak', 'fnkval']) assert.ok(e.querySelector('#' + id) && !e.querySelector('#' + id).hasAttribute('disabled'), id);
});
test('rights that were taken away while Settings was open: the same sentence, and nothing is changed', async () => {
  const k = card('user'), s = settings(k); s.redraw = (f, t) => said.push(t); s.inner = html('<select id="fnprof"></select>');
  await s.others({ target: { dataset: { las: 'only' }, checked: true } }); assert.equal(said.at(-1), M.ONLY); assert.deepEqual(k.writes, []);
});

// ---------- the colours ----------
async function mounted(k, m) { const el = document.createElement('div'); body.appendChild(el); const st = { k, status: (t) => said.push(t), slopeDir: (id, name, x) => `<details data-grp="${id}"><summary>${name}</summary>${x}</details>`, close: async () => {} }; await m(st, el); await ticks?.(); return el; }
const change = async (el, sel, o) => { const t = el.querySelector(sel); assert.ok(t, sel); Object.assign(t, o); t.dispatchEvent({ type: 'change', target: t, stopPropagation() {} }); for (let i = 0; i < 20; i++) await null; };
const press = async (el, sel) => { el.querySelector(sel).dispatchEvent({ type: 'click', target: el.querySelector(sel), stopPropagation() {}, preventDefault() {} }); for (let i = 0; i < 20; i++) await null; };
test('the colours: anybody chooses for the own screen, the home has its own and says who may change it', async () => {
  for (const role of ROLES.slice(1)) {
    const k = card(role), el = await mounted(k, T.mount); await change(el, '[value=neon]', { checked: true, name: 'tema', value: 'neon' }); assert.equal(store.sg_look, 'neon', role); assert.deepEqual(k.tries, [], role);
    same(el, role); assert.match(words(el.querySelector('.whor')), /For every screen in the home.*Graphite/); assert.equal(el.querySelector('[data-tema-alla]'), null); TH.setScreen('');
  }
  const k = card('admin'), el = await mounted(k, T.mount); assert.ok(el.querySelector('[data-tema-alla]')); assert.equal(el.querySelectorAll('.whom').length, 1); await change(el, '[value=neon]', { checked: true, name: 'tema', value: 'neon' }); assert.deepEqual(k.writes, ['sg_look']); assert.equal(store.sg_look, undefined);
});

// ---------- the screensaver ----------
const shown = (k, id) => partOn(k._config, id, k._hass), PART = 'moon';
test('the screensaver of the own screen takes no administrator: kept in the browser, only what differs, and the home is as it was', async () => {
  for (const role of ['user', 'reader']) {
    const server = { sg_skarmslackare: { vila_moon: true, vila_text: 'large' } }, was = JSON.stringify(server), k = card(role, { server }); await I.apply(k); assert.ok(shown(k, PART));
    const el = await mounted(k, I.panel); assert.equal(el.querySelector('[data-scope]'), null); assert.equal(el.querySelector('[data-lagg]'), null, 'not which sensors are read'); assert.equal(el.querySelector('#sk-vila_text').querySelector('[selected]').getAttribute('value'), 'large');
    await change(el, '[data-del=moon]', { checked: false }); assert.deepEqual(JSON.parse(store[I.OWN]), { vila_moon: false }); assert.equal(shown(k, PART), false); assert.equal(said.at(-1), 'Saved on this screen.'); assert.match(words(el), /Only on this screen/);
    await change(el, '#sk-vila_text', { value: 'largest' }); assert.equal(JSON.parse(store[I.OWN]).vila_text, 'largest'); assert.equal(k._config.idle_text, 'largest');
    const again = card(role, { server }); await I.apply(again); assert.equal(shown(again, PART), false, 'after a reload');
    await change(el, '[data-del=moon]', { checked: true }); assert.deepEqual(JSON.parse(store[I.OWN]), { vila_text: 'largest' }, 'as the home has it: nothing of its own');
    await press(el, '[data-sk=follow]'); assert.equal(store[I.OWN], undefined); assert.equal(k._config.idle_text, 'large'); assert.deepEqual(k.tries, [], 'nothing is asked of the server'); assert.equal(JSON.stringify(server), was);
  }
});
test('an administrator chooses for all wall tablets as before, or for this screen alone', async () => {
  const server = {}, k = card('admin', { server }), el = await mounted(k, I.panel); assert.equal(el.querySelector('#sk-scope').querySelector('[selected]').getAttribute('value'), 'home'); assert.ok(el.querySelector('[data-lagg]')); assert.ok(el.querySelector('legend .whom'));
  await change(el, '[data-del=moon]', { checked: false }); assert.deepEqual(k.writes, ['sg_skarmslackare']); assert.equal(server.sg_skarmslackare.vila_moon, false); assert.equal(store[I.OWN], undefined);
  await change(el, '#sk-scope', { value: 'screen' }); await change(el, '[data-del=moon]', { checked: true }); assert.deepEqual(JSON.parse(store[I.OWN]), { vila_moon: true }); assert.equal(k.writes.length, 1); assert.equal(shown(k, PART), true); assert.equal(server.sg_skarmslackare.vila_moon, false);
  await change(el, '#sk-scope', { value: 'home' }); assert.match(words(el), /This screen has choices of its own, and they go first here\./);
});
test('a guest, a child, a panel on the wall and a screen that only shows get no more than before: no choice, and nothing kept earlier counts', async () => {
  for (const role of ['guest', 'child', 'only', 'kiosk']) {
    store[I.OWN] = '{"vila_moon":false}'; const k = card(role, { server: { sg_skarmslackare: { vila_moon: true } } }); await I.apply(k); assert.ok(shown(k, PART), role); assert.equal(M.ownScreen(k), false, role);
    const el = await mounted(k, I.panel); assert.equal(el.querySelectorAll('input,select,button').length, 0, role); same(el, role);
  }
  assert.ok(M.ownScreen(card('user')) && M.ownScreen(card('reader')) && M.ownScreen(card('admin')));
  const k = card('guest'); k._hass.states['person.me'] = { state: 'home', attributes: { user_id: 'u1' } }; assert.ok(M.ownScreen(k), 'somebody who lives here is no guest');
});
test('a browser that cannot save says so, and a memory that somebody has spoiled does no harm', async () => {
  const k = card('user'), el = await mounted(k, I.panel); full = true; await change(el, '[data-del=moon]', { checked: !shown(k, PART) }); assert.equal(said.at(-1), 'Cannot be saved in this browser.'); full = false;
  for (const bad of ['{', '[]', '7', 'null', '"x"', '{"vila_moon":"no","bus_ent":"sensor.x","vila_text":"huge","__proto__":1}']) { store[I.OWN] = bad; assert.deepEqual(I.ownKept(), {}, bad); await I.apply(card('user')); }
});
test('nothing chosen: the screensaver is exactly as the home has it', async () => {
  const server = { sg_skarmslackare: { vila_moon: false, vila_text: 'large' } }, a = card('user', { server }), b = card('admin', { server }); await I.apply(a); await I.apply(b); assert.equal(JSON.stringify(a._config), JSON.stringify(b._config));
});

// ---------- Explore and Check ----------
test('Explore says which tools an administrator has, but not to a guest, a child or a screen that only shows', () => {
  const sheet = (role) => { const k = card(role); k._hass.callWS = async () => null; k._hass.areas = { a: {} }; return new ExploreSheet(k); };
  for (const role of ['user', 'reader']) { const e = html(sheet(role).locked()); same(e, role); assert.match(words(e), /Why did it turn on\?.*Things without a room/); }
  for (const role of ['admin', 'guest', 'child', 'only', 'kiosk']) assert.equal(sheet(role).locked(), '', role);
});
test('Check that an administrator has set up says the same sentence', () => {
  const k = card('user'), F = k._fn; F.viewLast = () => 'admin'; F.view = () => ({ koll: { order: [], hiddenOnes: [] }, hide: [] }); const e = CheckSheet.prototype.adapt.call(Object.assign(Object.create(CheckSheet.prototype), { k }), new Set(['weather'])); same(e, 'Check');
});

// ---------- one sentence ----------
test('the files with the mark have no other way of saying it', () => {
  for (const f of ['settings', 'theme-choice', 'idle-choice', 'mode-sheet']) { const text = read(`fn/${f}.js`).replace(/^\s*(\/\/|\/?\*).*$|\/\/ .*$|\/\*[^]*?\*\//gm, ''); assert.deepEqual([...text.matchAll(/"[^"]*\b(administrators?|[Ll]ocked by admin|admin only)\b[^"]*"/g)].map((m) => m[0]), [], f); }
});
test('a no from the server or from the card is told apart from a fault', () => {
  for (const e of [{ code: 'unauthorized' }, new Error('only an administrator can do this'), new Error('Only administrators can change this'), 'Unauthorized']) assert.equal(M.notSaved(e), M.ONLY); for (const e of [null, undefined, new Error('timeout'), { code: 'denied', message: 'Too large' }]) assert.equal(M.notSaved(e), 'Could not save. Try again.');
});
