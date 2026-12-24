import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

/* The list under Add object. No browser: the markup is read as text, and a button is the few things the list uses of it. */
globalThis.self = globalThis; globalThis.location ||= { search: '', hash: '', pathname: '/' };
const kept = new Map(); globalThis.localStorage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v) };
const base = new URL('../custom_components/windowlit/www/windowlit/fn/', import.meta.url), kit = await import(new URL('kit.js', base));
await kit.types(async (path) => JSON.parse(await readFile(new URL(path, base), 'utf8')));
const { WHAT, groups, remember, usedLast, slug, SHELF_CSS } = await import(new URL('furnish-catalogue.js', base));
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
  const m = list(), r = m.hits('lamp'), n = parseInt(r.text, 10); assert.equal(r.text, `${n} hits`); assert.ok(n > 24 && n <= 48, r.text); assert.equal(count(r.html, '<svg'), 24); assert.ok(r.more); assert.match(r.html, /data-fm="morehits"/); assert.match(r.html, /data-fm="lampItem"/);
  const all = m.hits('lamp', 48); assert.equal(ids(all.html).length, n); assert.ok(!all.more); assert.equal(m.hits('piano').text, '1 hit');
});
test('what is not there is answered in words, with the closest things and a box to start from', () => {
  const m = list(), near = m.hits('poolrobot'), none = m.hits('zzz'); assert.match(near.text, /^Nothing is called “poolrobot”\. This is closest:$/); assert.ok(ids(near.html).includes('robotVacuum')); assert.equal(ids(near.html).at(-1), 'drawer');
  assert.match(none.text, /nothing is close to it/); assert.deepEqual(ids(none.html), ['drawer']); assert.ok(!m.hits('<b>zzz').html.includes('<b>'));   // what is written is only put in the page as text
});
test('a garage door is a part of the wall: the search leads to the house planner, in both languages, and nothing else does', async () => {
  const m = list(); for (const text of ['garageport', 'garageportar', 'garageporten', 'garage door', 'Garage doors']) { const r = m.hits(text); assert.match(r.text, /part of the wall/, text); assert.match(r.html, /data-fm="house" data-v="garageDoor"/, text); assert.deepEqual(ids(r.html), [], text); }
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
