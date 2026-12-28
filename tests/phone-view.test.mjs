import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// The house on a phone: what lies over the picture, and the panel that is folded away. How it looks is seen in a browser.
globalThis.self ??= globalThis; const store = {};
globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
const WWW = '../custom_components/windowlit/www/windowlit/', read = (f) => readFileSync(new URL(WWW + f, import.meta.url), 'utf8');
const { PhoneView, ROWS, angleFor, offHome, tall } = await import(WWW + 'fn/phone-view.js'), { duskAt } = await import(WWW + 'fn/demo-dusk.js');
const at = ([x, y, z]) => ({ x, y, z }), start = { pos: [10, 12, 20], goal: [0, 1, 0] };

test('the compass and Reset view come when the view has been turned or moved, and only then', () => {
  assert.deepEqual(offHome(at(start.pos), at(start.goal), start), { turned: false, moved: false });
  assert.deepEqual(offHome(at([15, 12, 20]), at([5, 1, 0]), start), { turned: false, moved: true }, 'moved along the ground: north is where it was');
  assert.deepEqual(offHome(at([5, 6.5, 10]), at(start.goal), start), { turned: false, moved: true }, 'zoomed');
  assert.deepEqual(offHome(at([-10, 12, 20]), at(start.goal), start), { turned: true, moved: true });
  const back = { pos: [0.1, 5, -10], goal: [0, 0, 0] }; assert.equal(offHome(at([-0.1, 5, -10]), at(back.goal), back).turned, false, 'on both sides of due north is hardly a turn');
});

test('a folded panel leaves the tabs at the edge of the window, also under a heading and far down a page', () => {
  assert.equal(tall({ top: 60, bar: 0, high: 844, under: 56 }), 728); assert.equal(tall({ top: 56, bar: 56, high: 844, under: 56 }), 732);
  assert.equal(tall({ top: 2000, bar: 56, high: 844, under: 56 }), 732); assert.equal(tall({ top: 0, bar: 0, high: 240, under: 104 }), 200);
});

test('a high picture shows as much of the house from side to side as before', () => {
  const wide = (aspect, angle) => Math.tan(angle * Math.PI / 360) * aspect;
  assert.equal(angleFor(1.2, 30), 30); assert.equal(angleFor(0.92, 40), 40);
  for (const a of [0.45, 0.54, 0.7, 0.9]) assert.ok(Math.abs(wide(a, angleFor(a, 40)) - wide(0.92, 40)) < 1e-9);
});

function view({ touch = true, narrow = true } = {}) {
  const names = new Set(narrow ? ['smal'] : []), attr = {}, line = { hidden: true, innerHTML: '' };
  const card = { classList: { contains: (c) => names.has(c), toggle: (c, on) => (on ? names.add(c) : names.delete(c), on) } };
  const tab = { setAttribute: (k, v) => { attr[k] = v; }, removeAttribute: (k) => { delete attr[k]; } };
  const k = { _card: card, _statusRow: { lr: { querySelector: () => tab }, roomSheet: () => null } }, v = new PhoneView(k); v.touch = { matches: touch }; v.line = line; v.fit = () => {};
  return { k, v, names, attr, line };
}

test('the panel is folded away from the start, and what somebody chose is remembered', () => {
  delete store.sg_panel_shut; const a = view(); a.v.fold(a.v.shut, true); assert.ok(a.names.has('sgshut')); assert.equal(a.attr['aria-expanded'], 'false'); assert.equal(store.sg_panel_shut, undefined, 'nobody has chosen yet');
  assert.equal(a.v.press(), true); assert.ok(!a.names.has('sgshut')); assert.equal(a.attr['aria-expanded'], 'true'); assert.equal(store.sg_panel_shut, '0');
  assert.equal(view().v.shut, false); a.v.press(); assert.equal(view().v.shut, true);
});

test('a computer and a wall tablet are as they were', () => {
  delete store.sg_panel_shut;
  for (const o of [{ touch: false }, { narrow: false }]) { const a = view(o); a.v.fold(true, true); assert.equal(a.v.on(), false); assert.ok(!a.names.has('sgshut')); assert.deepEqual(a.attr, {}); assert.equal(a.v.press(), false); }
  for (const rule of read('fn/phone-view.js').match(/const CSS = `([^`]*)`/)[1].split('\n').filter((l) => /display:none!important|--sg-shut/.test(l))) assert.match(rule, /sgenkel|\$\{SHUT\}/, rule);
});

test('what needs somebody is told when the panel is folded away, in the singular too', () => {
  const { v, line } = view(); v.need(2, true); assert.equal(line.hidden, false); assert.match(line.innerHTML, /2 things need you/);
  v.need(1, true); assert.match(line.innerHTML, /1 thing needs you/); v.need(0, false); assert.equal(line.hidden, true);
  assert.match(read('fn/phone-view.js'), /:not\(\.ram,\.sglarm,\.sglr,\.sgshline\)/, 'an alarm is never folded away');
});

test('every choice in More presses the button it stands for, and each of those is in the card', () => {
  const all = read('windowlit-card.js') + read('fn/touch-camera.js') + read('fn/area-gate.js'); assert.deepEqual(ROWS.map((r) => r[0]), ['.sgk', '.lgk', '.fnk', '.v2d', '.kartk', '.sgtck', '.angk']);
  for (const [q] of ROWS) assert.match(all, new RegExp(`class(?:Name = |=)"[^"]*\\b${q.slice(1)}\\b`), q);
});

test('a room is let go when it has been moved out of the picture by hand, and not before', () => {
  const { k, v } = view(); let closed = 0, x = 0;
  Object.assign(k, { _selected: 'bed', _data: { roomGroups: [{ id: 'bed', room: ['r1'] }] }, _cam: { updateMatrixWorld() {} }, _roomMiddle: () => { const p = { x: 0, y: 0, z: 0, project() { p.x = x; } }; return p; }, _closePanel: () => { closed++; } });
  v.leftRoom(); assert.equal(closed, 0, 'no room is open'); k._statusRow.roomSheet = () => ({ id: 'room' });
  x = 0.9; v.leftRoom(); assert.equal(closed, 0); x = 1.4; k._cctv = {}; v.leftRoom(); assert.equal(closed, 0, 'the card itself is flying'); k._cctv = null; v.leftRoom(); assert.equal(closed, 1);
});

test('the example begins at dusk where the home is, and by the clock where the sun does not set', () => {
  const now = new Date(2026, 11, 26, 12), t = duskAt({ latitude: 59, longitude: -now.getTimezoneOffset() / 4 }, now), h = new Date(t).getHours() + new Date(t).getMinutes() / 60;
  assert.ok(h > 14.5 && h < 17, String(h)); assert.equal(duskAt({ latitude: 78, longitude: 15 }, new Date(2026, 5, 21, 12)), null);
});
