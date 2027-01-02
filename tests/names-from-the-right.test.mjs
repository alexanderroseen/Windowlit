// Homes in Hebrew, Arabic and Persian. Home Assistant turns its page there (direction: rtl on the page, which is inherited into every card). Windowlit's words are English in them, so its cards go from the left, and a name that is written
// from the right stays in one piece with its own number: "סלון 2 · 40 %" and never 40, 2 and the name. Nothing of this is there in a home without such names.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { seen, whole } from './text-order.mjs';
const loaded = []; registerHooks({ load(url, c, next) { if (url.endsWith('/names-in-line.js')) loaded.push(url); return next(url, c); } });
const { home, page, clean, ticks, kinds, body, ROOMS, El } = await import('./dashboard-page.mjs');
const WWW = new URL('../custom_components/windowlit/www/windowlit/', import.meta.url), at = (f) => import(new URL('fn/' + f, WWW)), L = { ...await at('lang.js'), ...await at('text.js') };
const EYES = []; globalThis.MutationObserver = class { constructor(f) { this.f = f; EYES.push(this); } observe(root) { this.root = root; } disconnect() {} takeRecords() { return []; } };
const House = kinds['windowlit-quick-card']; delete kinds['windowlit-quick-card']; await at('quick-card.js'); const Quick = kinds['windowlit-quick-card']; kinds['windowlit-quick-card'] = House; test.after(() => { clean(); body.replaceChildren(); });
/** What a browser does by itself: the eyes on root see everything that has been written. */
const written = (root) => { const e = EYES.filter((x) => x.root === root); assert.equal(e.length, 1, 'one pair of eyes on each card'); e[0].f([{ type: 'childList', addedNodes: [root] }]); };
const WORDS = {
  he: { land: 'IL', rooms: ['סלון 2', 'חדר אמבטיה'], lamps: ['מנורה 3', 'מנורת קיר', 'נברשת 12'], door: 'דלת כניסה 1', meter: 'מד חום', washer: 'מכונת כביסה 2' },
  ar: { land: 'EG', rooms: ['غرفة المعيشة 2', 'الحمام'], lamps: ['مصباح 3', 'مصباح الحائط', 'ثريا ١٢'], door: 'الباب الأمامي 1', meter: 'مقياس', washer: 'غسالة 2' },
  fa: { land: 'IR', rooms: ['اتاق نشیمن 2', 'حمام'], lamps: ['چراغ 3', 'چراغ دیواری', 'لوستر ۱۲'], door: 'در ورودی 1', meter: 'دماسنج', washer: 'ماشین لباسشویی 2' },
};
function homeOf(l) {
  const W = WORDS[l], dim = { supported_color_modes: ['brightness'], color_mode: 'brightness' };
  const h = home({ 'lock.front': ['unlocked', { friendly_name: W.door }], 'light.k1': ['on', { friendly_name: W.lamps[0], brightness: 102, ...dim }], 'light.k2': ['off', { friendly_name: W.lamps[1], ...dim }], 'light.b1': ['on', { friendly_name: W.lamps[2], brightness: 200, ...dim }],
    'sensor.t': ['21.5', { friendly_name: W.meter, device_class: 'temperature', unit_of_measurement: '°C' }], 'binary_sensor.d': ['on', { device_class: 'door', friendly_name: W.door }], 'binary_sensor.smoke': ['unavailable', { device_class: 'smoke', friendly_name: W.washer }] },
  { language: l, locale: { language: l, time_format: '24', number_format: 'language' }, config: { country: W.land, time_zone: 'Asia/Jerusalem', unit_system: {} }, connection: {}, callWS: async () => null });
  h.areas = { kitchen: { area_id: 'kitchen', name: W.rooms[0] }, bath: { area_id: 'bath', name: W.rooms[1] } }; const area = { 'light.b1': 'bath' }; h.entities = Object.fromEntries(Object.keys(h.states).map((e) => [e, { entity_id: e, area_id: area[e] || 'kitchen' }])); return h;
}
const names = (l) => [...WORDS[l].rooms, ...WORDS[l].lamps, WORDS[l].door, WORDS[l].meter, WORDS[l].washer];
/** Every line of the page with a name in it. The whole of an element with text of its own counts as one line, which asks for more than a browser does. */
function lines(root) { const out = []; const go = (n) => { if (/^(STYLE|SCRIPT)$/.test(n.nodeName)) return; if (n.childNodes.some((c) => c.nodeType === 3 && c.data.trim())) out.push(n.textContent); for (const c of n.childNodes) if (c.nodeType === 1) go(c); }; go(root); return out; }
function readsRight(root, l, where, least = 1) {
  written(root); const all = lines(root), with_ = all.filter((s) => names(l).some((n) => s.replace(/[\u2068\u2069]/g, '').includes(n))); assert.ok(with_.length >= least, `${where}: ${with_.length} lines with a name`);
  for (const s of with_) for (const n of names(l)) assert.ok(whole(s, n), `${where}: ${JSON.stringify(s)} is seen as ${JSON.stringify(seen(s))}`);
  for (const s of all) assert.doesNotMatch(names(l).reduce((r, n) => r.replaceAll(n, ''), s.replace(/[\u2068\u2069]/g, '')), /[٠-٩۰-۹]/, `${where}: the digits are those of the card`);
}
/** Wrapped again, and nothing more happens: the eyes never answer themselves. */
const still = (root) => { const s = root.textContent; written(root); assert.equal(root.textContent, s); };

test('a line that goes from the left breaks such a name today, and the signs keep it together', () => {
  for (const [s, name, wrong] of [['סלון 2 · 40 %', 'סלון 2', '40 · 2 ןולס %'], ['غرفة 2 · 40 %', 'غرفة 2', '40 · 2 ةفرغ %']]) { assert.equal(whole(s, name), false); assert.equal(seen(s), wrong); assert.equal(whole(L.inLine(s), name), true); }
  assert.equal(seen(L.inLine('סלון 2 · 40 %')), '2 ןולס · 40 %');
  const of = (s) => L.inLine(s).replace(/\u2068/g, '[').replace(/\u2069/g, ']');
  for (const [s, want] of [['סלון 40 %', '[סלון] 40 %'], ['סלון 2 40 %', '[סלון 2] 40 %'], ['סלון 2: 21.5 °C', '[סלון 2]: 21.5 °C'], ['Turn off סלון 2?', 'Turn off [סלון 2]?'], ['סלון, מטבח and 3 more', '[סלון], [מטבח] and 3 more'], ["חדר ג' 21:40", "[חדר ג'] 21:40"], ['3 חדרים', '[3 חדרים]'],
    ['סלון (קומה 2)', '[סלון (קומה 2)]'], ['Lamp (סלון)', 'Lamp ([סלון])'], ['سالن ۱۲ · 40 %', '[سالن ۱۲] · 40 %'], ['מנורת Hue של דני 2', '[מנורת Hue של דני 2]'], ['۴۰ %', '۴۰ %'], ['Kitchen 2 · 40 %', 'Kitchen 2 · 40 %'], ['Köket · 40 %', 'Köket · 40 %'], ['', '']]) assert.equal(of(s), want);
  assert.equal(L.inLine(L.inLine('סלון 2 · 40 %')), L.inLine('סלון 2 · 40 %')); assert.equal(L.inLine(null), null); assert.equal(L.inLine(7), 7);
});

for (const l of ['he', 'ar', 'fa']) {
  const own = () => { const was = ROOMS.map((r) => r.nameLabel); ROOMS.forEach((r, i) => { r.nameLabel = WORDS[l].rooms[i]; }); return () => ROOMS.forEach((r, i) => { r.nameLabel = was[i]; }); };
  for (const [view, hash, least] of [['Home', '', 1], ['Control', '#lighting', 3], ['Rooms', '#rooms', 2]]) test(`${l}: ${view} reads right`, async () => {
    const back = own(); try { const k = await page(homeOf(l), {}, hash); await ticks(40); assert.equal(L.lang(k._h), 'en'); readsRight(k.shadowRoot, l, view, least); still(k.shadowRoot); k.redraw(); readsRight(k.shadowRoot, l, view, least); } finally { clean(); back(); }
  });
  test(`${l}: the quick card and the room that is opened from it read right`, async () => {
    const h = homeOf(l), k = Object.assign(new Quick(), { tag: 'quick' }), S = await at('quick-room-sheet.js'), R = await at('quick-room-list.js'); k.setConfig({ type: 'x' }); body.appendChild(k); k.hass = h; await ticks(40); k.hass = { ...h }; await ticks(20);
    const room = { id: 'kitchen', nameLabel: WORDS[l].rooms[0], area_id: 'kitchen', lights: ['light.k1', 'light.k2'], raw: '0.2,0.2 0.5,0.2 0.5,0.5 0.2,0.5', lamps: [] }, box = Object.assign(new El(), { tag: 'div' }); assert.ok(R);
    box.innerHTML = S.sheet(h, room, {}, { fa: 1.5, img: () => '<img>' }, [390, 844]).html; k.shadowRoot.appendChild(box); readsRight(k.shadowRoot, l, 'quick card', 2); still(k.shadowRoot); k.remove();
  });
  test(`${l}: the panels of the 3D card read right`, async () => {
    await import(new URL('windowlit-card.js', WWW)); const h = homeOf(l), W = WORDS[l], k = Object.assign(new El(), { tag: 'windowlit-card' }); Object.setPrototypeOf(k, kinds['windowlit-card'].prototype); k._config = {}; k._verOf = 1; k.attachShadow().innerHTML = '<div class="p"></div>'; k.hass = h; await ticks(40);
    const M = await at('house-mode.js'), G = await at('measure-guide.js'), C = await at('camera-live.js'), D = await at('room-day-view.js'), I = await at('item-state.js'), T = await at('lamps-in-file.js'), { esc } = await at('text.js'), { normPlan } = await at('planbuild.js'), now = Date.now();
    const plan = normPlan({ use: true, wallList: [{ id: 'a', a: [0, 0], b: [4, 0], t: 0.15, storey: 0 }, { id: 'b', a: [4, 0], b: [4, 4], t: 0.15, storey: 0 }, { id: 'c', a: [4, 4], b: [0, 4], t: 0.15, storey: 0 }, { id: 'd', a: [0, 4], b: [0, 0], t: 0.15, storey: 0 }], room: [{ id: 'r1', nameLabel: W.rooms[0], p: [[0, 0], [4, 0], [4, 4], [0, 4]], storey: 0 }], openings: [{ id: 'o1', wall: 'a', type: 'door', pos: 2, width: 0.9, height: 2.1 }] });
    const parts = { sign: M.signHtml(h, { id: 'kitchen', nameLabel: W.rooms[0], lights: ['light.k1', 'light.k2'] }), guide: G.html(plan, h), camera: `<p>${esc(C.deadText(W.door, { last_changed: new Date(now - 7e6).toISOString() }, new Date(now), h))}</p>`, value: `<p>${esc(`${W.meter} · ${I.reading(h, h.states['sensor.t'])}`)}</p>`,
      told: `<p>${esc(L.t(h, 'Turn off {a}?', { a: W.lamps[0] }))}</p><p>${esc(L.listCard(h, W.lamps))}</p><p title="${esc(`${W.rooms[0]} · 40 %`)}">${esc(W.rooms[0])} <b>40 %</b></p>` }; assert.ok(D && T);
    const box = k.shadowRoot.querySelector('.p'); for (const [name, html] of Object.entries(parts)) { box.innerHTML = html; readsRight(k.shadowRoot, l, '3D card, ' + name); } assert.ok(whole(box.querySelectorAll('p')[2].getAttribute('title'), W.rooms[0])); still(k.shadowRoot);
  });
}

test('a long name alone in its place is cut at its end, and stands where it stood', async () => {
  const { watch } = await at('names-in-line.js'), root = Object.assign(new El(), { nodeType: 11 }), was = globalThis.getComputedStyle; root.innerHTML = '<b class="e">סלון 2</b><b class="c">סלון 2</b><b class="w">סלון 2</b><b class="e">סלון 2 · 40 %</b><b class="e">Kitchen</b><textarea>סלון 2 · 40 %</textarea>';
  globalThis.getComputedStyle = (e) => ({ textOverflow: e.className === 'w' ? 'clip' : 'ellipsis', textAlign: e.className === 'c' ? 'center' : 'start' });
  try {
    watch(root); const [a, c, w, line, english] = root.childNodes; assert.deepEqual([a.style.direction, a.style.textAlign], ['rtl', 'left']); assert.deepEqual([c.style.direction, c.style.textAlign || ''], ['rtl', '']); for (const e of [w, line, english]) assert.ok(!e.style.direction, e.className);
    assert.equal(root.querySelector('textarea').textContent, 'סלון 2 · 40 %', 'what somebody writes is left alone'); a.firstChild.data = 'Kitchen'; EYES.at(-1).f([{ type: 'characterData', target: a.firstChild }]); assert.equal(a.style.direction, '', 'another name, and it goes from the left again');
  } finally { globalThis.getComputedStyle = was; }
});

test('every root goes from the left, so what is dragged, pointed at and drawn is where the finger is, whatever the page does', () => {
  const F = readdirSync(new URL('fn/', WWW)).filter((f) => f.endsWith('.js')).map((f) => 'fn/' + f).concat(readdirSync(WWW).filter((f) => f.endsWith('.js') && !/three|pdf/.test(f))), src = Object.fromEntries(F.map((f) => [f, readFileSync(new URL(f, WWW), 'utf8')]));
  const STYLE = { 'windowlit-card.js': 'fn/style.js' }, INSIDE = ['fn/plan-signs.js'];   // inside the 3D card, and inherits from it
  const roots = F.filter((f) => /attachShadow\(/.test(src[f])); assert.ok(roots.length >= 9, roots.join()); for (const f of roots) if (!INSIDE.includes(f)) assert.match(src[STYLE[f] || f], /:host\s*\{[^]{0,400}?direction:ltr/, `${f} has a root that would be turned with the page`);
  assert.deepEqual(F.filter((f) => /direction\s*[:=]\s*["']?rtl|dir\s*=\s*["']rtl/.test(src[f])), ['fn/names-in-line.js'], 'nothing else turns anything');
  // A canvas that is not on the page takes the direction of the whole page, and the signs and the saved picture are drawn on such ones. Those of the drawing tool and the map are on the page, inside a root.
  for (const [f, n] of [['overview.js', 1], ['fn/bin-markers.js', 1], ['fn/bus.js', 1], ['fn/bus-model.js', 1], ['fn/devices3d.js', 1], ['fn/lawn.js', 1], ['fn/photo.js', 1]]) assert.equal(src[f].match(/\w\.direction = "ltr"/g)?.length, n, `${f} draws words on a surface of its own`);
  assert.match(src['fn/dashboard-pages.js'], /\.cell\{direction:var\(--direction,ltr\)/, 'the cards of others follow Home Assistant');
});

test('in a home without such names nothing is fetched and nothing is written', async () => {
  const before = loaded.length, eyes = EYES.length; for (const language of ['sv', 'de', 'en']) { const h = home({}, { language, locale: { language, time_format: '24' }, areas: { a: { area_id: 'a', name: 'Kök' } }, connection: {} }), root = new El(); L.keepNames(h, root); await ticks(5); } assert.equal(loaded.length, before); assert.equal(EYES.length, eyes);
  const root = new El(); L.keepNames(home({}, { language: 'en', areas: { a: { area_id: 'a', name: 'סלון' } }, connection: {} }), root); await ticks(5); assert.equal(EYES.length, eyes + 1, 'an English home in Israel has them too');
});
