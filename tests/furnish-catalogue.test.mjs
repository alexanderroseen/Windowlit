import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

/* The list under Add object. No browser: the markup is read as text, and a button is the few things the list uses of it. */
globalThis.self = globalThis; globalThis.location ||= { search: '', hash: '', pathname: '/' };
const kept = new Map(); globalThis.localStorage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v) };
const base = new URL('../custom_components/windowlit/www/windowlit/fn/', import.meta.url), kit = await import(new URL('kit.js', base));
await kit.types(async (path) => JSON.parse(await readFile(new URL(path, base), 'utf8')));
const { WHAT, groups, remember, usedLast, slug, SHELF_CSS, readSearch } = await import(new URL('furnish-catalogue.js', base)); await readSearch();   // it comes when the list is opened
const shown = Object.entries(kit.TYPES).filter(([, t]) => t.shelf).map(([id]) => id);
const count = (html, what) => html.split(what).length - 1, ids = (html) => [...html.matchAll(/data-fm="type" data-v="(\w+)"/g)].map((m) => m[1]);
const list = (own = {}, room = {}) => Object.assign(Object.create(WHAT), { draft: { id: 'fm_1', type: null, x: 0, z: 0 }, catalog: own, k: { _roomAt: () => room } });
const button = (v) => { const a = { 'aria-expanded': 'false' }, box = { hidden: true, innerHTML: '' }; return { dataset: { v }, nextElementSibling: box, box, getAttribute: (k) => a[k], setAttribute: (k, x) => { a[k] = x; } }; };

test('the list opens closed: a button per group with how many there are, and no pictures', () => {
  const html = list().whatHtml({ x: 0, z: 0 });
  assert.equal(count(html, '<svg'), 0); assert.equal(count(html, '<button'), groups().length); assert.ok(groups().length <= 15); assert.equal(count(html, 'aria-expanded="false"'), groups().length);
  const n = [...html.matchAll(/class="fmn">(\d+)</g)].reduce((sum, m) => sum + Number(m[1]), 0); assert.equal(n, shown.length);
  assert.ok(html.indexOf('type="search"') < html.indexOf('data-fm="shelf"'));
});
test('every type is behind exactly one shelf, and a shelf draws only its own pictures', () => {
  const m = list(), found = []; m.whatHtml({ x: 0, z: 0 });
  for (const [name, shelves] of groups()) {
    const b = button(slug(name)); m.shelfTurn(b); assert.equal(b.getAttribute('aria-expanded'), 'true'); assert.equal(b.box.hidden, false);
    if (shelves.length === 1) { found.push(...ids(b.box.innerHTML)); assert.equal(count(b.box.innerHTML, '<svg'), shelves[0][1].length); continue; }
    assert.equal(count(b.box.innerHTML, '<svg'), 0, name); assert.equal(count(b.box.innerHTML, 'data-fm="shelf"'), shelves.length);
    for (const [id, types] of shelves) { const s = button(id); m.shelfTurn(s); assert.deepEqual(ids(s.box.innerHTML), types); assert.equal(count(s.box.innerHTML, '<svg'), types.length); assert.ok(types.length <= 25, id); found.push(...types); }
  }
  assert.deepEqual(found.sort(), [...shown].sort());
});
test('a group that is closed and opened again is not drawn twice', () => {
  const m = list(), b = button(slug('Fitness')); m.whatHtml({ x: 0, z: 0 }); m.shelfTurn(b); b.box.innerHTML = 'drawn'; m.shelfTurn(b); assert.equal(b.box.hidden, true); assert.equal(b.getAttribute('aria-expanded'), 'false'); m.shelfTurn(b); assert.equal(b.box.innerHTML, 'drawn');
});
test('outdoors the garden comes first', () => {
  const order = (room) => [...list({}, room).whatHtml({ x: 0, z: 0 }).matchAll(/data-v="group-([a-z-]+)"/g)].map((x) => x[1]);
  assert.deepEqual(order(null).slice(0, 3).sort(), ['outdoor', 'plants', 'vehicles']); assert.equal(order({})[0], 'furniture'); assert.deepEqual([...order(null)].sort(), [...order({})].sort());
});
test('what was used last is on top, once each, at most six, and only what is there', () => {
  kept.clear(); assert.deepEqual(usedLast(), []); for (const t of ['bed', 'sofa', 'rug', 'chair', 'desk', 'lamp', 'tv', 'bed', 'pool', 'gone']) remember(t);
  assert.deepEqual(usedLast(), ['pool', 'bed', 'tv', 'desk', 'chair', 'rug']); const html = list().whatHtml({ x: 0, z: 0 }); assert.deepEqual(ids(html), usedLast()); assert.equal(count(html, '<svg'), 6); assert.ok(html.indexOf('Used last') < html.indexOf('data-fm="shelf"'));
  for (const bad of ['{', 'null', '{"a":1}', '[1,null,"gone","__proto__"]']) { kept.set('sg_fm_used', bad); assert.deepEqual(usedLast(), [], bad); }
  kept.clear(); const before = globalThis.localStorage; globalThis.localStorage = { getItem() { throw new Error('closed'); }, setItem() { throw new Error('closed'); } }; remember('bed'); assert.deepEqual(usedLast(), []); globalThis.localStorage = before;
});
test('a search draws at most 24 pictures, says how many there are and shows the rest on request', () => {
  const m = list(), r = m.hits('lamp'), n = parseInt(r.text, 10); assert.equal(r.text, `${n} hits`); assert.ok(n > 24 && n <= 72, r.text); assert.equal(count(r.html, '<svg'), 24); assert.ok(r.more); assert.match(r.html, /data-fm="morehits"/); assert.match(r.html, /data-fm="lampItem"/);
  const all = m.hits('lamp', 72); assert.equal(ids(all.html).length, n); assert.ok(!all.more); assert.equal(m.hits('grand piano').text, '1 hit');
});
test('what is not there is answered in words, with the closest things and a box to start from', () => {
  const m = list(), near = m.hits('kattvagn'), none = m.hits('zzz'); assert.match(near.text, /^Nothing is called “kattvagn”\. This is closest:$/); assert.ok(ids(near.html).includes('pram')); assert.equal(ids(near.html).at(-1), 'drawer');
  assert.match(none.text, /nothing is close to it/); assert.deepEqual(ids(none.html), ['drawer']); assert.ok(!m.hits('<b>zzz').html.includes('<b>'));   // what is written is only put in the page as text
});
test('a garage door is a part of the wall: the search leads to the house planner, in both languages, and nothing else does', async () => {
  const m = list(); for (const text of ['garageport', 'garageportar', 'garageporten', 'garage door', 'Garage doors']) { const r = m.hits(text); assert.match(r.text, /part of the wall/, text); assert.match(r.html, /data-fm="house" data-v="garageDoor"/, text); assert.deepEqual(ids(r.html), [], text); }
  const motor = m.hits('garage door opener'); assert.doesNotMatch(motor.html, /data-fm="house"/); assert.equal(ids(motor.html)[0], 'garageDoorOpener');
  for (const text of ['garage', 'carport', 'port', 'dörr', 'door', 'grind', 'poolrobot', 'zzz']) assert.doesNotMatch(m.hits(text).html, /data-fm="house"/, text);
  const { openPlanner } = await import(new URL('lamps-waiting.js', base)), opened = [], planner = { openUp: (...a) => opened.push(a) }, on = new Map(), card = { _message() {}, _fn: { activeOnes: on, assignSeveral: async (o) => { assert.deepEqual(o, { designer: true }); on.set('designer', planner); } } };
  await openPlanner(card, 'draw', 'button'); await openPlanner(card, 'draw', 'button'); assert.deepEqual(opened, [['draw', 'button'], ['draw', 'button']]);
});
test('own things have a group of their own and are found', () => {
  const m = list({ kat_abcd: { nameLabel: 'Grandma <i>clock' } }), html = m.whatHtml({ x: 0, z: 0 }); assert.match(html, /My catalogue<\/span> <span class="fmn">1</); assert.ok(!html.includes('<i>'));
  const b = button('mine'); m.shelfTurn(b); assert.match(b.box.innerHTML, /data-fm="cat" data-v="kat_abcd"/); assert.match(m.hits('grandma').html, /data-fm="cat" data-v="kat_abcd"/);
  m.catalog = {}; assert.doesNotMatch(m.hits('grandma').html, /kat_abcd/);
});
/* The page after it is written: what the search field and the list do with keys. */
const page = (m) => {
  const el = (more = {}) => ({ hidden: false, innerHTML: '', textContent: '', focused: 0, focus() { this.focused++; }, ...more }), first = el(), keys = [], inp = el({ value: '', addEventListener: (k, f) => keys.push(f) }), all = el(), out = el(), stat = el(), folds = {};
  m.panel = { querySelector: (s) => (s === '.fmfind' ? inp : s === '.fmall' ? all : s === '.fmhits' ? out : s === '.fmstat' ? stat : s === '.fmhits button' ? first : (folds[/data-v="([\w-]+)"/.exec(s)[1]] ||= button(/data-v="([\w-]+)"/.exec(s)[1]))), querySelectorAll: () => Array.from({ length: 38 }, (_, k) => (k === 24 ? first : el())) };
  const press = (key) => { const e = { key, stopped: 0, preventDefault() {}, stopPropagation() { e.stopped++; } }; keys[0](e); return e; };
  return { inp, all, out, stat, first, folds, press };
};
test('keys: Enter and arrow down go to the first answer, Escape empties the field and closes nothing', async () => {
  const m = list(); m.whatHtml({ x: 0, z: 0 }); const p = page(m); m.whatReady();
  p.press('Enter'); assert.equal(p.first.focused, 0); p.inp.value = 'cykel'; p.press('Enter'); assert.equal(p.first.focused, 1); assert.ok(p.all.hidden && !p.out.hidden); assert.equal(ids(p.out.innerHTML)[0], 'bicycle'); p.press('ArrowDown'); assert.equal(p.first.focused, 2);
  assert.equal(p.press('Escape').stopped, 1); await new Promise((r) => setTimeout(r, 20)); assert.equal(p.inp.value, ''); assert.ok(!p.all.hidden && p.out.hidden); assert.equal(p.press('Escape').stopped, 0);   // the second one leaves Add object, as before
  m.whatSearch('lamp'); m.whatMore(); assert.equal(p.first.focused, 3);
});
test('the panel can be written again: what was open and written is still there, and the next new thing starts closed', () => {
  const m = list(); m.whatHtml({ x: 0, z: 0 }); page(m); m.shelfTurn(button('group-outdoor')); m.shelfTurn(button('grills')); m.whatNow().text = 'grill';
  assert.match(m.whatHtml({ x: 0, z: 0 }), /value="grill"/); const p = page(m); m.whatReady(); assert.equal(p.folds['group-outdoor'].box.hidden, false); assert.match(p.folds.grills.box.innerHTML, /kettleGrill/); assert.match(p.out.innerHTML, /kettleGrill/);
  m.draft = { id: 'fm_2', type: null }; const fresh = m.whatHtml({ x: 0, z: 0 }); assert.match(fresh, /value=""/); assert.equal(m.what.open.size, 0);
});
test('the list fits a narrow screen: nothing has a fixed width, and every button can be hit', () => {
  assert.doesNotMatch(SHELF_CSS, /(?:^|[;{])(?:min-)?width:\s*[1-9]\d{2,}px/); assert.match(SHELF_CSS, /minmax\(min\(100%,/); assert.match(SHELF_CSS, /overflow-wrap:anywhere/);
});
/* Lamps by maker, number and socket in the same field. The lamp catalogue is fetched here the way a page does it, and every fetch is counted. */
globalThis.document ||= { createElement: () => ({ getContext: () => null }) };
let fetched = [], lost = false; globalThis.fetch = async (url) => { const name = new URL(url).pathname.split('/').pop(); fetched.push(name); return lost ? { ok: false, status: 404 } : { ok: true, json: async () => JSON.parse(await readFile(new URL(name, base), 'utf8')) }; };
const models = (html) => [...html.matchAll(/data-lmnr="([^"]+)"/g)].map((m) => m[1]), guessed = (html) => ids(html).filter((id) => id !== 'drawer'), settled = () => new Promise((r) => setTimeout(r, 0));
const until = async (done) => { for (let i = 0; i < 2000 && !done(); i++) await new Promise((r) => setTimeout(r, 5)); assert.ok(done(), 'nothing came'); };
const MAKERS = 'hue philips tradfri trådfri ikea govee innr ledvance osram lidl livarno aqara müller paulmann tuya sengled gledopto sylvania eglo awox airam nanoleaf shelly calex trust'.split(' ');
const NUMBERS = 'H6159 h6159 LCA001 LWA001 LED1623G12 LED2003G10 9290012573A TS0505B HG07834C IM-Z3.0-DIM|BY 165|7146060PH'.split('|').flatMap((s, k) => (k ? [s] : s.split(' ')));
const SOCKETS = ['gu10', 'GU 10', 'gu-10', 'e27', 'E 27', 'e14', 'b22', 'gu5.3', 'g9', 'gx53', 'mr16', 'par16'];
test('nothing of the lamp catalogue is fetched until a search needs it, and the furniture does not wait for it', async () => {
  const m = list(); m.whatHtml({ x: 0, z: 0 }); const p = page(m); m.whatReady(); m.shelfTurn(button(slug('Lighting')));
  for (const text of ['soffa', 'lamp', 'cykel', 'säng 140']) { m.whatSearch(text); assert.ok(ids(p.out.innerHTML).length, text); } await settled(); assert.deepEqual(fetched, []);
});
test('when the lamp catalogue cannot be fetched the common models are still found, it is said, and the next search tries again', async () => {
  const m = list(); m.whatHtml({ x: 0, z: 0 }); const p = page(m); lost = true; m.whatSearch('hue'); assert.equal(p.stat.textContent, 'Fetching the model list …'); await until(() => models(p.out.innerHTML).length);
  assert.match(p.stat.textContent, /could not be fetched/); assert.ok(models(p.out.innerHTML).includes('7146060PH')); await settled(); assert.equal(fetched.length, 1);   // one try per search, not one after another
  m.whatSearch('hue g'); await settled(); await until(() => /could not/.test(p.stat.textContent)); assert.equal(fetched.length, 2); lost = false; fetched = [];
});
test('while the lamps are fetched a maker, a number or a socket never shows a guess', () => {
  for (const text of [...MAKERS, ...NUMBERS, ...SOCKETS]) { const r = list().hits(text); assert.ok(r.wait, text); assert.deepEqual(guessed(r.html), [], text); assert.equal(r.text, 'Fetching the model list …', text); }
});
test('Enter before the lamps are here goes to the first of them when they come, and an older answer never replaces a newer one', async () => {
  const m = list(); m.whatHtml({ x: 0, z: 0 }); const p = page(m), all = m.panel.querySelector; let here = false; m.panel.querySelector = (s) => (s === '.fmhits button' && !here ? null : all(s)); m.whatReady();
  m.whatSearch('hive'); assert.ok(ids(p.out.innerHTML).includes('beehive')); assert.deepEqual(models(p.out.innerHTML), []);   // a word that is a thing too shows the thing at once
  p.inp.value = 'gu10'; p.press('Enter'); assert.equal(p.first.focused, 0); here = true; await until(() => models(p.out.innerHTML).length); assert.equal(p.first.focused, 1); assert.deepEqual(fetched, ['lamp-catalog.json']);
  m.whatSearch('piano'); await settled(); assert.deepEqual(models(p.out.innerHTML), []); assert.equal(ids(p.out.innerHTML)[0], 'piano');
});
test('a maker, a number and a socket find lamps and no furniture', () => {
  assert.ok(MAKERS.length + NUMBERS.length + SOCKETS.length >= 40);
  for (const text of [...MAKERS, ...NUMBERS, ...SOCKETS]) { const r = list().hits(text); assert.ok(models(r.html).length, text); assert.deepEqual(ids(r.html), [], text); assert.match(r.text, /^\d+ hits?$/, text); assert.match(r.html, /<legend><span>Lamp models</, text); }
  const first = (text) => models(list().hits(text).html)[0]; for (const nr of ['H6159', 'LCA001', 'LED2003G10', '9290012573A', 'TS0505B', 'BY 165']) assert.equal(first(nr), nr);
  for (const [text, same] of [['GU 10', 'gu10'], ['gu-10', 'gu10'], ['trådfri', 'tradfri'], ['phillips', 'philips'], ['hue lampa', 'hue']]) assert.deepEqual(models(list().hits(text, 999).html), models(list().hits(same, 999).html), text);
  for (const [text, word] of [['g9', /g9/i], ['ikea gu10', /ikea[^]*gu10/i]]) for (const row of list().hits(text, 999).html.split('<li>').slice(1)) assert.match(row, word, text);   // G9 is not G95
});
test('every number in the lamp catalogue is found, and none of them gives furniture as the closest', async () => {
  const { k } = JSON.parse(await readFile(new URL('lamp-catalog.json', base), 'utf8')), { maker } = await import(new URL('catalogue-search.js', base)), m = list(), all = Object.keys(k).filter((nr) => /^[\x20-\x7e]+$/.test(nr) && !/\\U/i.test(nr)); assert.ok(all.length > 3390);
  for (const nr of all.filter((_, i) => i % 12 === 0)) { const r = m.hits(nr); assert.ok(models(r.html).length, nr); assert.doesNotMatch(r.text, /closest/, nr); }
  const words = new Set('Commercial Third Light Smart Custom Mycket The teelicht UR'.split(' ')); assert.deepEqual([...new Set(Object.values(k).map((row) => row[2].split(' ')[0]))].filter((w) => !words.has(w) && !maker(w)), [], 'a new maker: add it to MAKERS in catalogue-search.js');
});
test('furniture comes first and in the same order, and lamps lie under it only when a maker or a number is written', async () => {
  const { makeFinder } = await import(new URL('catalogue-search.js', base)), find = makeFinder(kit.TYPES, kit.SHELVES), m = list();
  for (const text of ['soffa', 'bord', 'lampa', 'bordslampa', 'spis', 'säng 140', 'poolrobot', 'ps5', 'ur', 'moln', 'ring', '3sits', 'ikea soffa', 'kökslampa']) { const r = m.hits(text, 999), want = find(text).hits; assert.deepEqual(ids(r.html).slice(0, want.length), want, text); assert.deepEqual(models(r.html), [], text); }
  const both = m.hits('hive'); assert.deepEqual(ids(both.html), find('hive').hits); assert.ok(both.html.lastIndexOf('data-fm="type"') < both.html.indexOf('data-lmnr=')); assert.equal(parseInt(both.text, 10), ids(both.html).length + models(both.html).length);
  m.catalog = { kat_abcd: { nameLabel: 'Govee clock' } }; const own = m.hits('govee').html; assert.match(own, /data-v="kat_abcd"/); assert.deepEqual(ids(own), []); assert.ok(models(own).length);
});
test('what no lamp has is said, also for makers of other things, and nothing is called the closest', () => {
  for (const text of ['XK9999', 'bosch', 'samsung', 'miele', 'electrolux', 'siemens', 'sony']) { const r = list().hits(text); assert.match(r.text, /nothing is close to it/, text); assert.deepEqual(guessed(r.html), [], text); assert.match(r.html, /data-fm="lampItem"/, text); }
});
test('twenty-four lamps at a time, and a press on one gives its number to the same code as before', async () => {
  const m = list(), r = m.hits('hue'), n = parseInt(r.text, 10); assert.ok(n > 400); assert.equal(models(r.html).length, 24); assert.ok(r.more); assert.match(r.html, /data-fm="morehits"/); assert.equal(models(m.hits('hue', 48).html).length, 48);
  const { findModelRef } = await import(new URL('lamp-search.js', base)); for (const nr of models(r.html)) assert.equal(findModelRef(nr).nr, nr);
  assert.match(await readFile(new URL('furnish-module.js', base), 'utf8'), /if \(b\.dataset\.lmnr\) \{\s+e\.stopPropagation\(\); if \(!this\.chooseLampItem\(b\.dataset\.lmnr\)\) return;/);
  const { LAMP } = await import(new URL('lamp-items.js', base)), chosen = [], u = { id: 'fm_1', type: null, fresh: true }; assert.ok(Object.assign(Object.create(LAMP), { draft: u, chooseType: (...a) => chosen.push(a) }).chooseLampItem('H6159')); assert.deepEqual(chosen, [['lm_list', true]]); assert.equal(u.nr, 'H6159');
});
test('when something new is added the search is brought into view, after the page has gone to the picture, and never once a thing is chosen', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] }); const m = list(), seen = []; m.panel = {}; m.furnish = { scrollToTo: (el) => seen.push(el) };
  m.toPanel(); m.toPanel(); assert.deepEqual(seen, []); t.mock.timers.tick(100); assert.deepEqual(seen, [m.panel]);
  m.toPanel(); m.draft = { id: 'fm_1', type: 'sofa' }; t.mock.timers.tick(100); m.toPanel(); m.draft = null; t.mock.timers.tick(100); assert.equal(seen.length, 1);
  const { readFile: read } = await import('node:fs/promises'), code = await read(new URL('furnish-module.js', base), 'utf8'); assert.equal(code.match(/this\.toPanel\(\)/g).length, 2);   // Add object and Add lamp
});
