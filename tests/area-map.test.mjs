import test from 'node:test';
import assert from 'node:assert/strict';

// The map of the area: where things are, how far one can go, which names have room, and the way through the clouds. How it looks is seen in pictures, not here.
const WWW = process.env.CARD_WWW || new URL('../custom_components/windowlit/www/windowlit/', import.meta.url).href;
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL('http://localhost/'); globalThis.HTMLElement ??= class {};
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} }; globalThis.document ??= { createElement: () => ({ style: {}, setAttribute() {} }), addEventListener() {}, documentElement: {} };
const M = await import(WWW + 'fn/area-math.js'), D = await import(WWW + 'fn/area-draw.js'), { AreaGate } = await import(WWW + 'fn/area-gate.js');
const near = (a, b, d) => assert.ok(Math.abs(a - b) <= d, `${a} is not ${b}`), HOME = M.worldOf(59, 15);
const tile = (z, x, y, places = []) => ({ z, x, y, water: [], borders: [], roads: [], places });
function around(p) { const all = []; for (const z of [3, 5, 7]) { const n = 2 ** z, x = Math.floor(p.x * n), y = Math.floor(p.y * n); for (const dx of [-1, 0, 1]) for (const dy of [-1, 0, 1]) all.push(tile(z, x + dx, y + dy)); } return all; }

test('a place goes to the map and back, and a distance is the one on the ground', () => {
  for (const [lat, lon] of [[59, 15], [-33.9, 151.2], [0, 0], [64.1, -21.9]]) { const p = M.placeOf(M.worldOf(lat, lon)); near(p.lat, lat, 1e-9); near(p.lon, lon, 1e-9); }
  near(M.kmBetween(M.worldOf(59.3293, 18.0686), M.worldOf(57.7089, 11.9746)), 397, 3);
});
test('the scale is a round number that fits, in km and in miles', () => {
  for (const unit of ['km', 'mi']) for (const s of [2048, 9000, 65000, 179200]) {
    const b = M.scaleBar({ ...HOME, s }, 90, unit); assert.ok([1, 2, 5].includes(Number(String(b.n).replace(/0+$/, '').replace(/^0\.?0*/, ''))), String(b.n)); assert.ok(b.px <= 90.1 && b.px >= 35, `${b.px}`);
    near(b.n * M.LONG[unit], b.px * M.kmAcross(HOME.y) / s, 1e-6);
  }
});
test('zooming keeps what is under the fingers, and the map stops at its edge', () => {
  const v = { ...HOME, s: 60000 }, z = M.zoomAt(v, 1.7, 80, -40); near(v.x + 80 / v.s, z.x + 80 / z.s, 1e-12); near(v.y - 40 / v.s, z.y - 40 / z.s, 1e-12);
  const b = M.boundsOf(around(HOME)), far = M.hold({ x: 5, y: -3, s: 1 }, b, 390, 760); assert.ok(far.s >= M.SCALE.least && far.x + 195 / far.s <= b.x1 + 1e-9 && far.y - 380 / far.s >= b.y0 - 1e-9);
});
test('a home beside the date line has its neighbours beside it', () => {
  const x = M.worldOf(-17, 179.5).x; assert.equal(M.beside(tile(7, 0, 70), x).x, 128); assert.equal(M.beside(tile(7, 127, 70), M.worldOf(-17, -179.5).x).x, -1); assert.equal(M.beside(tile(7, 126, 70), x).x, 126);
});
test('coarse tiles are drawn under the fine ones, and fine ones only when they are large enough', () => {
  const all = around(HOME), zs = (s) => M.tilesIn(all, { ...HOME, s }, 390, 760).map((t) => t.z); assert.deepEqual([...new Set(zs(65000))], [3, 5, 7]); assert.deepEqual([...new Set(zs(3000))], [3]); assert.deepEqual(zs(65000), zs(65000).slice().sort());
});
test('names never lie on each other or under a button, and the important ones win', () => {
  const [tx, ty] = [Math.floor(HOME.x * 8), Math.floor(HOME.y * 8)], fx = (HOME.x * 8 - tx) * 4096, fy = (HOME.y * 8 - ty) * 4096;
  const t = tile(3, tx, ty, [['Small', 9, fx + 600, fy], ['Large', 1, fx, fy], ['Large', 2, fx, fy + 900], ['Under', 1, fx - 800, fy]]), v = { ...HOME, s: 3000 }, w = 390, h = 760;
  assert.deepEqual(D.namesIn([t], v, w, h, () => 50).map((p) => p.name).sort(), ['Large', 'Under']);
  assert.deepEqual(D.namesIn([t], v, w, h, () => 50, [[0, 0, w / 2 - 20, h]]).map((p) => p.name), ['Small']);
});
test('the names can be read on the land and the sea of every theme', async () => {
  const { THEMES } = await import(WWW + 'fn/themes.js'), lum = (c) => { const [r, g, b] = c.match(/\d+/g).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const hex = (c) => `rgb(${[1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)).join(',')})`, ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  for (const [id, th] of Object.entries(THEMES)) for (const mode of ['dark', 'light']) { const c = th[mode]; if (!c) continue; const C = D.coloursOf(c.bg, c.text); for (const on of ['land', 'sea']) assert.ok(ratio(hex(c.text), C[on]) >= 4.5, `${id} ${mode} ${on} ${ratio(hex(c.text), C[on]).toFixed(1)}`); assert.notEqual(C.land, C.sea); }
});
test('the clouds hide everything when the picture under them is changed', () => {
  for (const p of [0.46, 0.5, 0.54]) near(M.cloudsAt(p).veil, 1, 0.001); for (const p of [0, 1]) near(M.cloudsAt(p).veil, 0, 0.001); near(M.cloudsAt(1).left, 0, 0.001);
});

test('the weather decides how many clouds there are, and each one is passed: near and at the edge first, then smaller and further in', () => {
  const clear = M.cloudsFor(0), some = M.cloudsFor(0.45), full = M.cloudsFor(1); assert.ok(clear.length < some.length && some.length < full.length); assert.ok(clear.every((c) => c.thin) && !some.some((c) => c.thin));
  for (const c of full) { assert.equal(M.cloudAt(c, 0), null); assert.equal(M.cloudAt(c, c.q), null); const a = M.cloudAt(c, c.q + 0.1), b = M.cloudAt(c, c.q + 0.25); assert.ok(a.size > b.size && Math.hypot(a.x, a.y) > Math.hypot(b.x, b.y)); near(M.cloudAt(c, 1).seen, 0, 0.001); }
  assert.ok(M.cloudAt(clear[0], 0.3).seen < M.cloudAt(full[0], 0.3).seen / 2);
});

function played() {
  const cam = { position: { distanceTo: () => cam.d }, d: 60 }, k = { _controls: { enabled: true, maxDistance: 120, target: {} }, _cam: cam }, g = new AreaGate(k), trips = [];
  g.there = true; g.map = { part: 0, home: true, get open() { return this.part >= 0.5; }, homeward() { return this.home; }, through(p) { this.part = p; }, trip(to) { trips.push(to); this.part = to; } }; return { k, g, cam, trips };
}
test('out through the clouds: only from the furthest place, and not by a small slip', () => {
  const { g, cam, trips } = played(); assert.equal(g.out(1.3), false); cam.d = 120; assert.equal(g.out(0.9), false); assert.equal(g.out(1.1), true); assert.ok(g.map.part > 0 && g.map.part < 0.1, 'the first clouds come at once'); g.letGo(); assert.deepEqual(trips, [0]);
  for (let i = 0; i < 6; i++) g.out(1.12); assert.ok(g.map.part > 0.5); g.letGo(); assert.equal(trips.at(-1), 1); assert.equal(g.gate.held, false);
});
test('the map opens 4 km wide and reaches 30 km with the home in the middle, whatever the window is', async () => {
  const { AreaMap } = await import(WWW + 'fn/area-map.js'), b = M.boundsOf(around(HOME)); for (const w of [390, 1024]) { const v = AreaMap.prototype.start.call({ home: HOME, fine: true, w, h: 700 }), at = M.hold(v, b, w, 700); near(M.kmAcross(HOME.y) * w / at.s, 4, 0.01); const region = M.hold(M.zoomAt(at, 4 / 30, 0, 0), b, w, 700); near(M.kmAcross(HOME.y) * w / region.s, 30, 0.01); near(region.x, HOME.x, 1e-9); near(region.y, HOME.y, 1e-9); near(at.x, HOME.x, 1e-9); near(at.y, HOME.y, 1e-9); }
});
test('a map from before the fine tiles opens 30 km wide and goes no closer than it did', async () => {
  const { AreaMap } = await import(WWW + 'fn/area-map.js'), old = { home: HOME, fine: false, w: 390, h: 700, block: () => null }; near(M.kmAcross(HOME.y) * 390 / AreaMap.prototype.start.call(old).s, 30, 0.01); assert.equal(AreaMap.prototype.near.call(old).s, 128 * 5600);
});
test('the map is fetched on the way out, before the furthest place', () => {
  const { g, cam } = played(); let n = 0; g.map = null; g.load = () => { n++; return Promise.resolve(); }; cam.d = 60; g.out(1.1); assert.equal(n, 0); cam.d = 80; g.out(0.9); assert.equal(n, 0); assert.equal(g.out(1.1), false); assert.equal(n, 1);
});
test('one pinch may turn round in the clouds, whichever picture hears it', () => {
  const { g, cam, trips } = played(); cam.d = 120; for (let i = 0; i < 6; i++) g.out(1.12); const far = g.map.part; g.down(1.2); assert.ok(g.map.part < far); g.out(1 / 1.6); g.letGo(); assert.equal(trips.at(-1), 0);
});
test('in through the clouds: only with the home in the middle', () => {
  const { g, trips } = played(); g.map.part = 1; g.map.home = false; assert.equal(g.down(1.5), false); g.map.home = true; for (let i = 0; i < 6; i++) assert.equal(g.down(1.12), true); assert.ok(g.map.part < 0.5); g.letGo(); assert.equal(trips.at(-1), 0);
  g.map.part = 1; g.down(1.3); g.letGo(); assert.equal(trips.at(-1), 1);
});
test('nothing happens without a map, or while something is moved or walked through', () => {
  const { g, k, cam } = played(); cam.d = 120; g.there = false; assert.equal(g.out(1.5), false); g.there = true;
  for (const no of ['_gaOn', '_fmUp', '_rest', '_imageModeOn', '_pressHook']) { k[no] = true; assert.equal(g.out(1.5), false, no); k[no] = false; } assert.equal(g.out(1.5), true);
});
test('one ring around the home says how far it is, as large as can be seen whole', () => {
  const at = (km, w = 390, h = 700, u = 'km') => M.ringOf(HOME, { ...HOME, s: w * M.kmAcross(HOME.y) / km }, w, h, u);
  assert.equal(at(4).n, 1); assert.equal(at(30).n, 10); assert.equal(at(300).n, 100); near(at(30).r, 130, 0.01); assert.equal(at(0.6), null); near(at(30, 390, 700, 'mi').r, 130 * 1.609 / 2, 0.1);
  for (let km = 2.5; km < 800; km *= 1.1) { const r = at(km); assert.ok(r && r.r <= 180 && r.r >= 48, `${km}: ${r?.r}`); }
});
test('the home stands above the box at the bottom, and the distance of the ring is written where it can be read', () => {
  for (const [h, low] of [[310, 40], [310, 188], [768, 210], [620, 400]]) { const y = h / 2 - M.liftOver(h, low); assert.ok(y <= h / 2 && y >= Math.min(90, h / 2), `${h} ${low}: ${y}`); if (h - low > 115) assert.ok(y + 24 <= h - low, `${h} ${low}: ${y}`); }
  const box = [0, 300, 390, 600]; assert.deepEqual(M.ringLabel(195, 200, 120, 390, 600, [box]), [195, 80]); const at = M.ringLabel(195, 120, 130, 390, 600, [box]); assert.ok(at && at[1] > 16 && at[1] < 288);
  assert.equal(M.ringLabel(195, 200, 120, 390, 600, [[0, 0, 390, 600]]), null);
});

test("demo gates stay local through every map level, including across the date line", async t => {
  const { readdirSync, readFileSync } = await import("node:fs");
  const { demoSource } = await import(WWW + "datasource/demo.js");
  const dir = new URL(WWW + "demo_homes/");
  let requests = 0;
  t.mock.method(globalThis,"fetch",async () => { requests++; throw Error("offline"); });
  t.mock.method(document,"createElement",() => ({ dataset:{}, lastChild:{}, setAttribute(){},addEventListener(){} }));
  const files = readdirSync(dir).filter(name => name.endsWith(".json"));
  assert.ok(files.length);
  for (const [i,file] of files.entries()) {
    const plan = JSON.parse(readFileSync(new URL(file,dir),"utf8"));
    const home = [undefined,{latitude:84,longitude:179.9},{latitude:-45,longitude:-179.9}][i%3];
    const src = await demoSource({plan,home,language:"en",permanent:false});
    const h = src.hass, gate = new AreaGate({_hass:h,shadowRoot:{querySelector:()=>({querySelector:()=>({before(){}})})}});
    await gate.start();
    assert.ok(gate.button,file); assert.equal(h.areaFlights(),undefined);
    const ask = key => h.callWS({type:"windowlit/area_"+key});
    const {map} = await ask("map");
    assert.deepEqual([...new Set(map.tiles.map(q => q.z))],[3,5,7,12]);
    assert.equal((await ask("photo")).exists,false);
    assert.equal(h.areaFlights().attributes.flights.length,2);
    assert.equal((await ask("lightning")).flashes.length,3);
    const a = M.worldOf(h.areaPlace.latitude,h.areaPlace.longitude), tiles = map.tiles.map(q => M.beside(q,a.x));
    for (const km of [.6,4,50,400,3500]) {
      const v = {...a,s:800*M.kmAcross(a.y)/km};
      assert.ok(M.tilesIn(tiles,v,800,600).length);
      D.namesIn(tiles,v,800,600,s => 8*s.length);
    }
    for (const state of ["sunny","rainy"]) {
      src.assignWeather(state);
      const rain = await ask("rain_home");
      assert.equal(rain.rain.find(q => q[0] === rain.latest)[1] > 0,state==="rainy");
    }
  }
  assert.equal(requests,0);
});

test("the demo radar agrees with the home forecast across the date line", async t => {
  const { answer } = await import(WWW + "fn/demo-area.js");
  const now = 1760123456000, z = 7;
  for (const [latitude, longitude, state] of [[84, 179.99, "sunny"], [-45, -179.99, "rainy"]]) {
    const p = { latitude, longitude }, a = M.worldOf(latitude, longitude);
    const x = Math.floor((1 + a.x * 2 ** z % 1) * 48), y = Math.floor((1 + a.y * 2 ** z % 1) * 48);
    const levels = [];
    const canvas = () => {
      let red = 0;
      const ctx = { fillRect(i, j) { if (i === x && j === y) red = Number(this.fillStyle.match(/\d+/)[0]); } };
      return { getContext: () => ctx, toDataURL(type) {
        assert.equal(type, "image/png");
        levels.push(red / 50);
        return "data:image/png;base64,AA==";
      } };
    };
    const mock = t.mock.method(document, "createElement", canvas);
    const radar = answer({ type: "windowlit/area_rain", z }, p, state, now);
    mock.mock.restore();
    const forecast = answer({ type: "windowlit/area_rain_home" }, p, state, now);
    assert.equal(radar.frames.length, 19);
    assert.deepEqual(radar.frames.map(([time], i) => [time, levels[i]]), forecast.rain);
    assert.equal(levels[6] > 0, state === "rainy");
    assert.ok(levels.some(level => level > 0));
  }
});
