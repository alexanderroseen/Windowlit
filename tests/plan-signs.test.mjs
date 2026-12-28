// The plan of the quick card: every lamp has a dot, lit or not, and the sign of a room has its name and its temperature and lies on no dot.
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.self ??= globalThis; globalThis.window ??= globalThis;
const F = '../custom_components/windowlit/www/windowlit/fn/', { layoutLabels, render } = await import(F + 'sk-plan.js'), { hasLitDot } = await import(F + 'quick-lamp-sheet.js');
const S = (state) => ({ state, attributes: {} }), h = { states: { 'light.a': S('on'), 'light.b': S('off'), 'light.c': S('unavailable') }, language: 'en' };
const room = (o = {}) => ({ id: 'k', nameLabel: 'Kitchen', temp: '21,5°', yta: 1, box: [0.1, 0.1, 0.6, 0.6], poly: [[0.1, 0.1], [0.6, 0.1], [0.6, 0.6], [0.1, 0.6]], lights: ['light.a', 'light.b', 'light.c'], lamps: [['a', 0.35, 0.35], ['b', 0.2, 0.2], ['c', 0.5, 0.5]].map(([n, ...xy]) => ({ entity: 'light.' + n, xy })), ...o });
const hits = (a, [x, y], r) => x + r > a.x - a.w / 2 && x - r < a.x + a.w / 2 && y + r > a.y - a.h / 2 && y - r < a.y + a.h / 2;

test('a lit lamp is a filled dot, one that is off or out of reach an empty ring, and only the lit one is large before the zoom', () => {
  const html = render(h, [room()], { W: 400, H: 400 }); assert.equal(html.match(/class="pd-on"/g).length, 1); assert.equal(html.match(/class="pd-off"/g).length, 2);
  assert.match(html, /pd-on" cx="140" cy="140" r="4"/); assert.match(html, /pd-off" cx="80" cy="80" r="2.5"/); assert.match(render(h, [room()], { W: 900, H: 900 }), /pd-on" cx="315" cy="315" r="6"/); assert.ok(html.indexOf('pd-on') > html.lastIndexOf('pd-off'), 'the lit one lies on top');
  assert.match(html, /not responding/); assert.match(render(h, [room()], { W: 400, H: 400, s: 2, zoom: 2 }), /pd-off" cx="80" cy="80" r="3.3"/);
});
test('the sign has the name and the temperature, inside the room and on no dot', () => {
  const r = room(), html = render(h, [r], { W: 400, H: 400 }); assert.match(html, /data-temp="k"/); assert.match(html, />Kitchen<\/text><text class="tp"[^>]*>21,5°</);
  const taken = r.lamps.map((l) => [l.xy[0] * 400 - 8, l.xy[1] * 400 - 8, l.xy[0] * 400 + 8, l.xy[1] * 400 + 8]), [a] = layoutLabels(h, [r], 400, 400, 1, taken);
  for (const l of r.lamps) assert.ok(!hits(a, l.xy.map((v) => v * 400), 8)); assert.ok(a.x - a.w / 2 >= 40 && a.x + a.w / 2 <= 240 && a.y - a.h / 2 >= 40 && a.y + a.h / 2 <= 240);
});
test('a room with an inner corner keeps its sign on its own floor', () => {
  const poly = [[0.1, 0.1], [0.9, 0.1], [0.9, 0.3], [0.3, 0.3], [0.3, 0.9], [0.1, 0.9]], [a] = layoutLabels(h, [room({ poly, lamps: [] })], 400, 400, 1);
  assert.ok(a.y + a.h / 2 <= 120.01 || a.x + a.w / 2 <= 120.01);
});
test('a low room has only its temperature, or its name when there is none, a tiny one has no sign, and a large text shrinks before the temperature goes', () => {
  const low = (y) => ({ box: [0.1, 0.1, 0.6, y], poly: [[0.1, 0.1], [0.6, 0.1], [0.6, y], [0.1, y]], lamps: [] });
  assert.equal(layoutLabels(h, [room(low(0.17))], 400, 400, 1)[0].text, '21,5°'); assert.equal(layoutLabels(h, [room({ ...low(0.17), temp: '' })], 400, 400, 1)[0].text, 'Kitchen'); assert.match(render(h, [room(low(0.17))], { W: 400, H: 400 }), /data-temp="k"/); assert.equal(layoutLabels(h, [room(low(0.12))], 400, 400, 1).length, 0);
  const [a] = layoutLabels(h, [room(low(0.22))], 400, 400, 1, [], 2); assert.equal(a.temp, '21,5°'); assert.ok(a.f < 2);
});
test('hidden dots take no place from the signs', () => { const r = room({ lamps: [{ entity: 'light.a', xy: [0.35, 0.35] }] }); assert.match(render(h, [r], { W: 400, H: 400, dots: false }), /<text x="140"/); assert.doesNotMatch(render(h, [r], { W: 400, H: 400 }), /<text x="140" y="13/); });
test('a line round the room is needed only where no lit lamp has a dot', () => {
  assert.equal(hasLitDot(h, room()), true); assert.equal(hasLitDot(h, room({ lamps: [] })), false); assert.equal(hasLitDot(h, room({ lamps: [{ entity: 'light.b', xy: [0.2, 0.2] }] })), false);
});
test('the dots and the signs are chosen in the settings of the dashboard, and an older list of what to hide still counts', async () => {
  const { houseConfig } = await import(F + 'dashboard-home.js'), { normalize, ON_PICTURE } = await import(F + 'quick-model.js'), hide = (image) => normalize(houseConfig({ house: { image } })).image.hide;
  for (const k of ['lamp_dots', 'room_signs']) {
    assert.ok(ON_PICTURE.includes(k)); assert.ok(!hide(undefined).includes(k), 'shown from the start'); assert.ok(hide({ [k]: false }).includes(k)); assert.ok(hide({ [k]: false }).includes('climate'), 'the rest is as before');
    assert.ok(hide({ hide: [k] }).includes(k)); assert.ok(!hide({ hide: [k], [k]: true }).includes(k)); assert.ok(!hide({ hide: 'all', [k]: true }).includes(k)); assert.ok(hide({ hide: 'all', [k]: true }).includes('climate'));
  }
  assert.doesNotMatch(render(h, [room()], { W: 400, H: 400, signs: false }), /class="lbl"/);
});
