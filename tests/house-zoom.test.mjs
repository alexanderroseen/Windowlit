/* The signs of the rooms follow the zoom: only the icon in a room that is small on the screen, then the number, then the name. */
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.self ??= globalThis;
const W = '../custom_components/windowlit/www/windowlit/fn/';
const { bulbSize, modeSigns } = await import(W + 'house-mode.js');
const { dotList } = await import(W + 'quick-dots.js');
const { render } = await import(W + 'sk-plan.js');
const WIDE = { full: 100, s: 50, xs: 26 }, H = 22;
/** The least of a page that the signs are laid out in: a picture of w px, seen zoom times as large from its corner. */
function picture(w, zoom) {
  const list = [], rect = (l, t, a, b) => ({ left: l, top: t, right: l + a, bottom: t + b, width: a, height: b });
  const b = { getBoundingClientRect: () => rect(0, 0, w, w), querySelector: (q) => (q === 'svg' ? { getBoundingClientRect: () => rect(0, 0, w * zoom, w * zoom) } : null),
    querySelectorAll: (q) => (q === '.hms' ? [...list] : q.includes('.hms.ok') ? list.filter((x) => x.classList.contains('ok')) : []),
    get lastElementChild() { return list.at(-1); },
    insertAdjacentHTML(_, html) {
      const c = new Set(/class="([^"]*)"/.exec(html)[1].split(' ')), x = { id: /data-n="([^"]*)"/.exec(html)[1], style: {}, remove: () => list.splice(list.indexOf(x), 1),
        classList: { add: (k) => c.add(k), contains: (k) => c.has(k), replace: (p, k) => { if (c.delete(p)) c.add(k); } },
        getBoundingClientRect: () => { const a = c.has('xs') ? WIDE.xs : c.has('s') ? WIDE.s : WIDE.full; return rect(parseFloat(x.style.left) - a / 2, parseFloat(x.style.top) - H / 2, a, H); } };
      list.push(x);
    } };
  return { b, says: () => Object.fromEntries(list.map((x) => [x.id, x.classList.contains('xs') ? 'icon' : x.classList.contains('s') ? 'number' : 'name'])) };
}
const h = { states: { 'light.a': { state: 'on', attributes: {} } }, entities: {}, devices: {}, areas: {}, connected: true, language: 'en' };
const room = (id, x0, y0, x1, y1) => ({ id, nameLabel: id, lights: ['light.a'], box: [x0, y0, x1, y1], middle: [(x0 + x1) / 2, (y0 + y1) / 2] });
const ROOMS = [room('large', 0, 0, 0.4, 0.4), room('middle', 0, 0.42, 0.2, 0.54), room('small', 0.25, 0.42, 0.35, 0.52)];

test('each room says as much as it has place for, and more when somebody zooms in', () => {
  const at = (zoom) => { const p = picture(300, zoom); modeSigns(p.b, 'lights', ROOMS, h, zoom >= 2); return p.says(); };
  assert.deepEqual(at(1), { large: 'name', middle: 'number', small: 'icon' });
  assert.equal(at(1.8).middle, 'name'); assert.equal(at(1.8).small, 'number');
});
test('a sign that finds no place for its number is left with the icon before it is taken away', () => {
  const two = [room('one', 0.2, 0.2, 0.37, 0.28), room('two', 0.27, 0.2, 0.44, 0.28)], p = picture(300, 1); modeSigns(p.b, 'lights', two, h);
  assert.deepEqual(p.says(), { one: 'number', two: 'icon' });
});
test('in the plan the button of a lamp has a bulb, filled when it is lit, and elsewhere it is a plain dot', () => {
  const r = { ...ROOMS[0], lamps: [{ entity: 'light.a', xy: [0.1, 0.1] }] }, o = { W: 300, H: 300, s: 3, zoom: 3 };
  assert.match(render(h, [r], { ...o, bulbs: bulbSize(3) }), /aria-pressed="true".*class="pb on"/s); assert.doesNotMatch(render(h, [r], o), /class="pb/);
  const dark = { ...h, states: { 'light.a': { state: 'off', attributes: {} } } }; assert.match(render(dark, [r], { ...o, bulbs: 9 }), /class="pb"/);
});
test('the button grows with the zoom to a size that a finger finds, and has no drawing of its own where the card looks for the rooms', () => {
  assert.equal(bulbSize(2), 9); assert.equal(bulbSize(4), 14);
  const [[, html]] = dotList(h, [{ ...ROOMS[0], lamps: [{ entity: 'light.a', xy: [0.1, 0.1] }] }]); assert.doesNotMatch(html, /<svg/);
});
