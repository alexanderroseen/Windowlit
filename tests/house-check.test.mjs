import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

globalThis.self = globalThis;
const WWW = '../custom_components/windowlit/www/windowlit/';
const { StatusRow } = await import(WWW + 'fn/mode-bar.js');
const { ControlPanel } = await import(WWW + 'fn/ui/styrpanel.js');

// The real room choice and panel closing, cut out of the card: the card itself needs a browser.
const card = readFileSync(new URL(WWW + 'windowlit-card.js', import.meta.url), 'utf8');
const method = (name) => { const m = new RegExp(`\\n  ${name}\\([^\\n]*\\{\\r?\\n[\\s\\S]*?\\n  \\}`).exec(card); assert.ok(m, name); return m[0]; };
class V3 { constructor(x, y, z) { Object.assign(this, { x, y, z }); } clone() { return new V3(this.x, this.y, this.z); } sub() { return this; } normalize() { return this; } addScaledVector() { return this; } }
const CardPart = new Function('THREE', 'focusBack', `return class {${method('_chooseGroup')}${method('_flyGroup')}\n  _thingOpen() { return !this._panel.hidden; }${method('_closePanel')}\n  _renderPanel(focusOn) { this._statusRow.show(focusOn); }}`)({ Vector3: V3 }, () => {});

const tick = () => new Promise((r) => setTimeout(r, 20));
const ROOMS = ['kitchen', 'office'].map((id) => ({ id, nameLabel: id, room: [id], light: ['light.' + id] }));
const LIST = { poster: [], isLit: ROOMS.map((g) => ({ g, p: g.light })) };

function home() {
  const k = new CardPart(), log = (k.log = { flights: [], opened: [], focus: [], scrolled: 0 });
  Object.assign(k, {
    _data: { roomGroups: ROOMS }, _room: ROOMS.map((g) => ({ id: g.id, box: [0, 0, 4, 4] })), _displayMode: 1, _selected: null,
    _cam: { position: new V3(1, 1, 1) }, _controls: { target: new V3(0, 0, 0) }, _panel: { hidden: true }, _canvas: {},
    _groupData: (id) => ROOMS.find((g) => g.id === id), _fly: () => log.flights.push(k._selected), getAttribute: () => '2',
    _floorColor() {}, _updateChips() {}, _drawNow() {}, _multiSync() {}, _highlight() {},
  });
  k._sheet = {
    v: null, stay: false,
    async openUp(v) { this.v = v; log.opened.push(v.g || v.id); return true; },
    async close() { const v = this.v; if (!v) return true; if (this.stay) return false; this.v = null; if (v.close) v.close(); return true; },
  };
  k._mode = { modeKey: 'styr' };
  k._statusRow = Object.assign(Object.create(StatusRow.prototype), { k, active: true, latest: [], html: () => '' });
  const p = (k._controlPanel = new ControlPanel(k));
  p.L = LIST; p.update = function () { this.html_ = this.hk && this.hk.active() ? this.hk.html() : ''; };
  // a phone: the picture stays put at the top (425 px) and the page runs under it; the step starts 900 px down and is 180 px high
  const page = (k.page = { y: 0, picture: 425, height: 844, top: () => 900 - page.y, bottom: () => 1080 - page.y });
  globalThis.innerHeight = page.height; globalThis.getComputedStyle = () => ({ position: 'sticky', top: '0px' }); k._frame_el = { offsetHeight: page.picture };
  const head = { style: {}, getBoundingClientRect: () => ({ top: page.top() }), scrollIntoView(o) { log.scrolled++; assert.equal(o.block, 'start'); page.y = 900 - parseFloat(this.style.scrollMarginTop); } };
  p.el = {
    querySelector: (q) => { if (q === '[data-say]') return head; if (q === '.genv') return { getBoundingClientRect: () => ({ bottom: page.bottom() }) };
      const key = [...q.matchAll(/data-key="([^"]+)"/g)].map((m) => m[1]).find((x) => p.html_.includes(`data-key="${x}"`)); return key ? { focus: () => log.focus.push(key) } : null; },
  };
  k.press = async (b) => { p.click({ target: { closest: () => ({ dataset: { b } }) } }); await tick(); };
  return { k, p, log };
}

test('the house check flies to each room without opening its sheet', async () => {
  const { k, p, log } = home();
  await k.press('huskoll');
  await tick();
  assert.match(p.html_, /House check · 1 of 2/); assert.match(p.html_, />Next</);
  assert.deepEqual(log.flights, ['kitchen']);
  await k.press('hk-nasta');
  assert.match(p.html_, /House check · 2 of 2/);
  assert.deepEqual(log.flights, ['kitchen', 'office']);
  assert.deepEqual(log.opened, []);
  assert.equal(k._sheet.v, null);
});

test('focus and scroll go to the house check when it starts', async () => {
  const { k, log } = home();
  await k.press('huskoll');
  await tick();
  assert.deepEqual(log.focus, ['hk-gor']); assert.equal(log.scrolled, 1);
  const seen = () => k.page.top() >= k.page.picture && k.page.bottom() <= k.page.height;
  assert.ok(seen(), 'the whole step lies between the picture and the edge of the screen');
  await k.press('hk-nasta'); assert.equal(log.scrolled, 1, 'a step already in view does not jump');
});

test('Next brings a step that has slid under the picture back into view', async () => {
  const { k } = home();
  await k.press('huskoll'); await tick(); k.page.y = 700;
  await k.press('hk-nasta');
  assert.ok(k.page.top() >= k.page.picture && k.page.bottom() <= k.page.height);
});

test('beside the picture, where the panel scrolls by itself, a step above what is shown comes into view', async () => {
  const { k, p, log } = home();
  const was = globalThis.getComputedStyle, column = { scrollHeight: 2000, clientHeight: 650, getBoundingClientRect: () => ({ top: 101, bottom: 753 }) };
  globalThis.getComputedStyle = (e) => (e === column ? { overflowY: 'auto' } : { position: 'relative' });
  try {
    p.el.querySelector('[data-say]').parentElement = column;
    k.page.y = 889;   // the step is 11 px down on the screen, under the tabs
    await k.press('huskoll'); await tick();
    assert.equal(log.scrolled, 1);
  } finally { globalThis.getComputedStyle = was; }
});

test('an open sheet, for a room or anything else, closes when the house check starts', async () => {
  for (const open of [(k) => k._chooseGroup('office', true), (k) => k._sheet.openUp({ id: 'menu' })]) {
    const { k, p } = home();
    open(k); await tick(); assert.ok(k._sheet.v);
    await k.press('huskoll'); await tick();
    assert.equal(k._sheet.v, null); assert.match(p.html_, /1 of 2/);
  }
});

test('a sheet the user keeps because of unsaved changes stops the start', async () => {
  const { k, p, log } = home();
  await k._sheet.openUp({ id: 'menu' }); k._sheet.stay = true;
  await k.press('huskoll'); await tick();
  assert.equal(p.hk.active(), false); assert.deepEqual(log.flights, []); assert.deepEqual(log.focus, []);
});

test('a room press during the check keeps the step in view; before and after it opens the sheet as usual', async () => {
  const { k, log } = home();
  k._chooseGroup('office', true); await tick();
  assert.deepEqual(log.opened, ['office']);
  await k.press('huskoll'); await tick();
  k._chooseGroup('office', true); await tick();
  assert.equal(k._sheet.v, null);
  await k.press('hk-slut');
  assert.equal(k._selected, null);
  k._chooseGroup('office', true); await tick();
  assert.equal(k._sheet.v.g, 'office');
});

test('Escape in the house check does not reach the card, which would move focus to the picture', async () => {
  const { k, p } = home(); let stopped = 0;
  const e = { key: 'Escape', stopPropagation: () => stopped++ };
  assert.equal(typeof p.keydown, 'function');
  p.keydown(e); assert.equal(stopped, 0);
  await k.press('huskoll'); await tick();
  p.keydown(e); assert.equal(stopped, 1);
});
