import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Clouds take the blue out of the sky and fog hides what is far away, in the ordinary look of the 3D view.
globalThis.self ??= globalThis; globalThis.window ??= globalThis;
const W = new URL('../custom_components/windowlit/www/windowlit/', import.meta.url), { fogRange, greySky, mistRange } = await import(W + 'fn/scene.js'), { THREE } = await import(W + 'overview.js');
const blue = (c) => c.b - c.r, sky = () => [new THREE.Color(0x9ccaf0), new THREE.Color(0xdcefff)];

test('a clear or half clear sky is left alone, and rain makes it grey by day and dark by night', () => {
  for (const cloud of [0, 0.4, undefined]) { const [a, b] = sky(); greySky({ _cloud: cloud }, a, b, 1); assert.equal(a.getHexString(), '9ccaf0'); assert.equal(b.getHexString(), 'dcefff'); }
  const [a, b] = sky(), was = blue(a); greySky({ _cloud: 0.9 }, a, b, 1); assert.ok(blue(a) < was / 2 && a.r > 0.2); const [n, m] = sky(); greySky({ _cloud: 0.9 }, n, m, 0); assert.ok(n.r < 0.1);
});
test('the pictures of the home and the themes with a look of their own keep their sky', () => {
  for (const k of [{ _cloud: 1, _pictureMoon: {} }, { _cloud: 1, _lookIs: {} }]) { const [a, b] = sky(); greySky(k, a, b, 1); assert.equal(a.getHexString(), '9ccaf0'); }
});
test('in fog the home is seen, and what is far behind it is not', () => {
  for (const d of [12, 25, 45]) { const [near, far] = mistRange(d), hidden = (x) => (x - near) / (far - near); assert.ok(hidden(d) > 0.2 && hidden(d) < 0.5, `${d}: ${hidden(d)}`); assert.ok(hidden(d + 40) > 0.75); assert.ok(fogRange(d)[0] > d, 'without fog the home is quite clear'); }
});

// ---------- lightning ----------
const { BOLT_GAP, BOLT_MS, Lightning, bolt, mayFlash } = await import(W + 'fn/weather-layer.js');
const stormy = (more) => ({ _weatherCriterion: 'lightning', _scen: {}, _q: 'high', _night: 1, _config: { idle_night: false }, _withoutMotion: () => false, drawn: 0, _drawNow() { this.drawn++; }, ...more });
test('an hour of thunder: the sky lights up softly, seldom, and never more than once a second', (T) => {
  T.mock.timers.enable({ apis: ['setTimeout'] });
  for (const fps of [30, 10]) for (const chance of [Math.random, () => 0, () => 0.999]) {
    const L = new Lightning(stormy(), chance), starts = []; let was = 1, top = 1, step = 0;
    for (let i = 0; i <= 3600 * fps; i++) { const now = (i * 1000) / fps, v = L.level(now); if (was === 1 && v !== 1 || (L.from === now)) starts.push(now); step = Math.max(step, Math.abs(v - was)); top = Math.max(top, v); was = v; }
    const begun = [...new Set(starts.map((x) => Math.round(x / 1000)))].filter((x, i, l) => !i || x - l[i - 1] > 1);
    assert.ok(begun.length >= 70 && begun.length <= 240, `${begun.length}`); for (let i = 1; i < begun.length; i++) assert.ok(begun[i] - begun[i - 1] >= 15); assert.ok(top <= 6); if (fps === 30) assert.ok(step < 1.2, 'soft: ' + step);
  }
  assert.ok(BOLT_GAP[0] > 1000 * 10); let turns = 0; for (let t = 10; t < BOLT_MS - 10; t += 10) if ((bolt(t) - bolt(t - 10)) * (bolt(t + 10) - bolt(t)) < 0) turns++; assert.ok(turns <= 1, 'one wave, no flicker'); assert.equal(bolt(0) + bolt(BOLT_MS), 0);
});
test('no lightning with reduced motion, on Low, at night, in another weather, in a picture or a look, or when nobody sees it', () => {
  assert.ok(mayFlash(stormy())); assert.ok(mayFlash(stormy({ _weatherCriterion: 'lightning-rainy' }))); const rest = (o) => ({ _rest: { idling: true, drawing: () => true, ...o } }); assert.ok(mayFlash(stormy(rest())));
  const idle = (hidden) => ({ _fn: { activeOnes: new Map([['idle', { night: { hidden } }]]) } }); assert.ok(mayFlash(stormy(idle(true))));
  for (const [n, o] of Object.entries({ motion: { _withoutMotion: () => true }, low: { _q: 'low' }, house: { _nightOn: true }, saver: { _themeForce: 'night' }, cover: idle(false), child: { _fn: { limited: () => true } }, rain: { _weatherCriterion: 'pouring' }, silent: { _weatherCriterion: null }, look: { _lookIs: {} }, picture: { _pictureMoon: {} }, unseen: { _visible: false }, still: rest({ drawing: () => false }),
    hours: { ...rest(), _config: { idle_nightFrom: (new Date().getHours() + 23) % 24, idle_nightTo: (new Date().getHours() + 2) % 24 } } })) assert.equal(mayFlash(stormy(o)), false, n);
  const k = stormy(), L = new Lightning(k, () => 0); L.level(0); L.level(15000); assert.ok(L.level(15300) > 4); k._withoutMotion = () => true; assert.equal(L.level(15333), 1, 'it goes out at once'); L.stop();
});
test('a dry thunderstorm asks for a picture only when it is time, and the sky is never left bright', (T) => {
  T.mock.timers.enable({ apis: ['setTimeout'] }); let ms = 0; T.mock.method(performance, 'now', () => ms); const go = (n) => { ms += n; T.mock.timers.tick(n); };
  const k = stormy(), L = new Lightning(k, () => 0); L.after(); go(14000); assert.equal(k.drawn, 0); go(1010); assert.equal(k.drawn, 1); k._scen.onBeforeRender(); go(300); k._scen.onBeforeRender(); assert.ok(k._scen.backgroundIntensity > 4);
  go(1300); assert.equal(k.drawn, 2, 'the pictures stopped: one more'); k._scen.onBeforeRender(); assert.equal(k._scen.backgroundIntensity, 1);
  k._weatherCriterion = 'cloudy'; L.after(); go(60000); assert.equal(k.drawn, 2); const own = k._scen.onBeforeRender; L.stop(); own(); assert.equal(k._scen.backgroundIntensity, 1);
  const r = stormy({ _rest: { idling: true, drawing: () => true } }), S = new Lightning(r, () => 0); S.after(); go(120000); assert.equal(r.drawn, 0, 'the screensaver has its own pace');
});
test('the haze at the horizon lights up with the sky, and has its own colour back afterwards', () => {
  const fog = new THREE.Fog(0x28252b, 70, 150), L = new Lightning(stormy()), hex = () => fog.color.getHexString(), before = fog.color.clone();
  L.haze(fog, 1); assert.equal(hex(), '28252b'); L.haze(fog, 6); assert.ok(Math.abs(fog.color.r / before.r - 6) < 0.01); L.haze(fog, 3); assert.ok(Math.abs(fog.color.r / before.r - 3) < 0.01, 'from its own colour, not from the last picture'); L.haze(fog, 1); assert.ok(fog.color.equals(before));
  L.haze(fog, 6); fog.color.set(0xb0c0d0); L.haze(fog, 4); L.haze(fog, 1); assert.equal(hex(), 'b0c0d0', 'the weather changed in the middle: the new colour stays');
  const other = new THREE.Fog(0x102030, 1, 9); L.haze(fog, 5); L.haze(other, 5); assert.equal(hex(), 'b0c0d0', 'the haze that was taken away is not left bright'); L.stop(); assert.equal(other.color.getHexString(), '102030');
  L.haze(null, 5); L.haze(undefined, 1);
});
test('a picture in the middle of the lightning has both a brighter sky and a brighter haze', (T) => {
  T.mock.timers.enable({ apis: ['setTimeout'] }); let ms = 0; T.mock.method(performance, 'now', () => ms);
  const fog = new THREE.Fog(0x28252b, 70, 150), was = fog.color.r, k = stormy({ _scen: { fog } }), L = new Lightning(k, () => 0); L.after(); const draw = (t) => { ms = t; k._scen.onBeforeRender(); };
  draw(100); assert.equal(fog.color.r, was); draw(15010); draw(15310); assert.ok(k._scen.backgroundIntensity > 4 && fog.color.r > was * 4); draw(16400); assert.equal(fog.color.r, was);
});
