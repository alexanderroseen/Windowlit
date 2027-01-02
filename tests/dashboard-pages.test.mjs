// The home's own pages under More, with cards from Home Assistant or another integration (EGNA-KORT), and their part of the card editor.
import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { El, page, home, later, ticks, clean, kinds, body } from './dashboard-page.mjs';
El.prototype.matches ??= El.prototype.fits; CustomEvent.prototype.stopPropagation ??= () => {};
const F = '../custom_components/windowlit/www/windowlit/fn/', P = await import(F + 'dashboard-pages.js'), M = await import(F + 'dashboard-more.js'), E = await import(F + 'dashboard-editor.js');
const words = (e) => e.textContent.replace(/\s+/g, ' ').trim(), wait = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- Home Assistant as a card sees it ----------
const made = []; let helpersFail = false;
/** A card of another integration. o: what it does when it is given the home, and what it says about its size. */
function kind(tag, o = {}) { kinds[tag] = class extends El { setConfig(c) { if (c.bad) throw new Error('You need to define an entity'); this.c = c; } set hass(h) { this.got = (this.got || 0) + 1; this.h = h; o.hass?.(h, this); } get hass() { return this.h; } }; if (o.size) kinds[tag].prototype.getGridOptions = () => o.size; if (o.on) kinds[tag].prototype.connectedCallback = o.on; if (o.stub) kinds[tag].getStubConfig = o.stub; return kinds[tag]; }
const BUILT = new Set(['tile', 'markdown', 'conditional', 'entities', 'gauge']);
const errorCard = (error) => { const e = document.createElement('hui-error-card'); e._config = { type: 'error', error }; return e; };
globalThis.loadCardHelpers = async () => { if (helpersFail) throw new Error('offline'); return { createCardElement(c) {   // it never throws: it gives a card that tells the error
  const tag = c.type.startsWith('custom:') ? c.type.slice(7) : ''; let e; if (tag && !kinds[tag]) e = errorCard("Custom element doesn't exist: " + tag); else if (!tag && !BUILT.has(c.type)) e = errorCard('Unknown type encountered: ' + c.type);
  else { e = document.createElement(tag || 'div'); try { if (tag) e.setConfig(c); else e.c = c; } catch (x) { e = errorCard(x.message); } } made.push(e); e.asked = c; return e; } }; };
kind('good-card', { size: { columns: 6, rows: 2 } }); kind('wide-card', { size: { columns: 'full' } });
afterEach(() => { clean(); made.length = 0; helpersFail = false; location.hash = ''; globalThis.innerWidth = 1024; delete kinds['late-card']; globalThis.customCards = undefined; });

const TWO = [{ name: 'Pool', icon: 'mdi:pool', cards: [{ type: 'custom:good-card', title: 'Water' }, { type: 'tile', entity: 'light.x' }] }, { cards: [{ type: 'custom:wide-card' }] }];
const rows = (k) => [...k.shadowRoot.querySelectorAll('.r')], row = (k, name) => rows(k).find((b) => words(b).startsWith(name)), own = (k) => k._views.more.pages, cells = (k) => own(k).el.querySelectorAll('.cell');
async function open(pages, name = 'Page 1', { h = home(), conf = {} } = {}) { const k = await page(h, { ...conf, pages }, '#more'); row(k, name).click(); for (let i = 0; i < 50 && !own(k).open; i++) await wait(5); await ticks(); return k; }

test('two pages: a group of their own with a name and an icon each, above this screen, and each shows its own cards', async () => {
  const k = await open(TWO, 'Pool'), heads = k.shadowRoot.querySelectorAll('h2').map(words); assert.deepEqual(heads.slice(-2), ['Your own pages', 'This screen']); assert.equal(row(k, 'Pool').querySelector('ha-icon').getAttribute('icon'), 'mdi:pool'); assert.ok(row(k, 'Page 2').querySelector('svg'));
  assert.equal(words(own(k).el.querySelector('h1')), 'Pool'); assert.ok(k._views.more.box.hidden); assert.equal(cells(k).length, 2); assert.deepEqual(made.map((e) => e.asked.type), ['custom:good-card', 'tile']); assert.ok(made.every((e) => e.isConnected && e.hass === k.hass && e.layout === 'grid'));
  assert.ok(k._sheet(), 'Back closes it'); assert.equal(k.shadowRoot.activeElement, own(k).el.querySelector('[data-back]')); own(k).el.querySelector('[data-back]').click(); assert.ok(!own(k).open && !k._views.more.box.hidden); assert.ok(made.every((e) => !e.isConnected), 'the cards are gone with the page'); assert.equal(k.shadowRoot.activeElement, row(k, 'Pool'));
  made.length = 0; row(k, 'Page 2').click(); await ticks(); assert.equal(words(own(k).el.querySelector('h1')), 'Page 2'); assert.deepEqual(made.map((e) => e.asked.type), ['custom:wide-card']);
});
test('the cards get the home when it changes, also when no row under More has, and none when it is closed', async () => {
  const k = await open(TWO, 'Pool'), c = made[0], n = c.got, h = later(k._h, { 'sensor.new': ['1'] }); await k.next(h); assert.equal(c.hass, k.hass); assert.ok(c.got > n); const m = c.got; k.redraw(); assert.equal(c.got, m, 'the same home is not given twice');
  own(k).close(); await k.next(later(h, { 'sensor.new': ['2'] })); assert.equal(c.got, m);
});
test('the sizes: what the settings say, then the card, then the whole section; a lone card fills the page', async () => {
  assert.deepEqual(P.sizeOf({}, null), { columns: 12, rows: 'auto' }); assert.deepEqual(P.sizeOf({}, { getGridOptions: () => ({ columns: 6, rows: 2 }) }), { columns: 6, rows: 2 }); assert.deepEqual(P.sizeOf({ grid_options: { columns: 'full', rows: 'auto' } }, { getGridOptions: () => ({ columns: 6, rows: 2 }) }), { columns: 'full', rows: 'auto' });
  assert.deepEqual(P.sizeOf({}, { getLayoutOptions: () => ({ grid_columns: 2, grid_rows: 1 }) }), { columns: 6, rows: 1 }); assert.deepEqual(P.sizeOf({}, { getGridOptions() { throw new Error('x'); } }), { columns: 12, rows: 'auto' }); assert.equal(P.sizeOf({ grid_options: { columns: 48 } }).columns, 12); assert.deepEqual(P.sizeOf({ grid_options: { columns: 2, rows: 9 } }, { getGridOptions: () => ({ columns: 6, min_columns: 4, rows: 2, max_rows: 5 }) }), { columns: 4, rows: 5 });
  const k = await open(TWO, 'Pool'), [a, b] = cells(k); assert.equal(a.style.v['--w'], '6'); assert.equal(a.style.v['--t'], '120px'); assert.equal(b.style.v['--w'], '12'); assert.ok(!a.classList.contains('full')); clean(); made.length = 0;
  const one = await open([{ cards: [{ type: 'custom:good-card' }] }]); assert.ok(cells(one)[0].classList.contains('full')); clean(); const small = await open([{ cards: [{ type: 'custom:good-card', grid_options: { columns: 4 } }] }]); assert.equal(cells(small)[0].style.v['--w'], '4');
});
test('a wide and a narrow view: twice as many columns on a tablet, one section on a phone, and nothing wider than the page', async () => {
  assert.match(P.CSS, /\.grid\{[^}]*repeat\(24,minmax\(0,1fr\)\)/); assert.match(P.CSS, /\.narrow \.mer \.pages \.grid\{grid-template-columns:repeat\(12,minmax\(0,1fr\)\)\}/); assert.match(P.CSS, /\.cell\{[^}]*min-width:0/);
  for (const w of [1280, 390]) { globalThis.innerWidth = w; const k = await page(home(), { pages: TWO }, '#more'); k.clientWidth = w; k._fits = ''; k._size(); assert.equal(k.$('.dash').classList.contains('narrow'), w === 390); row(k, 'Pool').click(); await wait(20); await ticks(); assert.equal(cells(k).length, 2, String(w)); assert.ok(made.every((e) => e.isConnected)); clean(); made.length = 0; }
});
test('an unknown card is a line with its name and the reason, and the others are there', async () => {
  const k = await open([{ cards: [{ type: 'nonsense', title: 'Mine' }, { type: 'custom:good-card' }, { type: 'custom:good-card', bad: true }, { title: 'x' }, 'text', null] }]), l = cells(k).map(words);
  assert.match(l[0], /^Nonsense: Mine ?Unknown type encountered: nonsense/); assert.equal(l[1], ''); assert.ok(made[1].isConnected); assert.match(l[2], /good-card ?You need to define an entity/); for (const i of [3, 4, 5]) assert.match(l[i], /Card without a type.*This is not a card\. Start with type:/); assert.ok(cells(k)[0].querySelector('button'));
});
test('a card that is not installed: loading, then its name, and it comes by itself when it has been fetched', async () => {
  const k = await open([{ cards: [{ type: 'custom:late-card' }, { type: 'tile' }] }]); assert.match(words(cells(k)[0]), /Loading/); await wait(2100); assert.match(words(cells(k)[0]), /late-card ?There is no card called late-card in Home Assistant\. Is it installed\?/);
  const old = made[0]; kind('late-card'); old.dispatchEvent({ type: 'll-rebuild', stopPropagation() {} }); await ticks(); assert.equal(words(cells(k)[0]), ''); assert.equal(made.at(-1).asked.type, 'custom:late-card'); assert.ok(made.at(-1).isConnected && made.at(-1).hass);
});
test('a card that throws, on the home, on the page or while it draws, is a line, and the rest of the dashboard goes on', async () => {
  let on = false; kind('hass-card', { hass() { if (on) throw new Error('no such sensor'); } }); kind('page-card', { on() { throw new Error('no page'); } }); kind('told-card', { on() { dispatchEvent({ type: 'error', message: 'told to the window' }); } });
  let broken = null; kind('draw-card', { hass(h, e) { e.updateComplete = broken ? Promise.reject(broken) : Promise.resolve(true); } });
  const k = await open([{ cards: ['hass', 'page', 'told', 'draw', 'good'].map((x) => ({ type: `custom:${x}-card` })) }]), l = () => cells(k).map(words); assert.deepEqual(l().map((x) => !!x), [false, true, true, false, false]); assert.match(l()[1], /page-card ?no page/); assert.match(l()[2], /told-card ?told to the window/);
  on = true; broken = new Error('cannot draw'); await k.next(later(k._h, { 'sensor.a': ['1'] })); assert.match(l()[0], /hass-card ?no such sensor/); assert.match(l()[3], /draw-card ?cannot draw/); assert.equal(l()[4], ''); const good = made.at(-1), n = good.got; await k.next(later(k._h, { 'sensor.a': ['2'] })); assert.ok(good.got > n);
  on = false; broken = null; cells(k)[0].querySelector('button').click(); await ticks(); assert.equal(l()[0], '', 'Try again'); own(k).el.querySelector('[data-back]').click(); assert.ok(row(k, 'Settings')); k.go('home'); await ticks(50); assert.equal(k.tab, 'home'); assert.ok(k.text('.home .state'));
});
test('a card that asks to be made anew is, with the home; one that never stops is stopped', async () => {
  const k = await open([{ cards: [{ type: 'custom:good-card' }, { type: 'tile' }] }]), a = made[0], b = made[1]; let up = 0; a.dispatchEvent({ type: 'll-rebuild', stopPropagation() { up++; } }); await ticks(); assert.equal(up, 1, 'nobody else hears of it'); assert.ok(!a.isConnected && b.isConnected); const c = made.at(-1); assert.ok(c !== a && c.isConnected && c.hass === k.hass);
  a.dispatchEvent({ type: 'll-rebuild', stopPropagation() {} }); await ticks(); assert.equal(made.at(-1), c, 'an old one is not heard'); b.hass = null; b.dispatchEvent({ type: 'll-upgrade', stopPropagation() {} }); assert.equal(b.hass, k.hass);
  for (let i = 0; i < 20; i++) { const e = made.at(-1); if (!e.isConnected) break; e.dispatchEvent({ type: 'll-rebuild', stopPropagation() {} }); await ticks(); } assert.match(words(cells(k)[0]), /starts over again and again/); assert.ok(made.length < 14);
});
test('Home Assistant without its helpers, and the dashboard inside itself, are told in words', async () => {
  helpersFail = true; let k = await open([{ cards: [{ type: 'tile' }] }]); assert.match(words(cells(k)[0]), /Tile ?offline/); clean(); helpersFail = false;
  k = await open([{ cards: [{ type: 'custom:windowlit-dashboard-card' }] }]); assert.match(words(cells(k)[0]), /cannot be shown inside itself/); assert.equal(made.length, 0); clean(); k = await open([{ name: 'Empty' }], 'Empty'); assert.match(words(cells(k)[0]), /nothing to show here yet/);
});
test('the reason that Home Assistant fetches late is waited for, a card that is turned off is not there, and a card filled in late gets its size then', async () => {
  const H = globalThis.loadCardHelpers; try {
    globalThis.loadCardHelpers = async () => ({ createCardElement(c) { const e = document.createElement(c.type === 'nonsense' ? 'hui-error-card' : 'div'); if (c.type === 'nonsense') setImmediate(() => { e._config = { type: 'error', message: 'Told late' }; }); made.push(e); return e; } }); const was = customElements.whenDefined; customElements.whenDefined = () => wait(20);
    try { const k = await open([{ cards: [{ type: 'nonsense' }, { type: 'tile', disabled: true }, { type: 'gauge' }] }]); await wait(40); assert.equal(cells(k).length, 2); assert.match(words(cells(k)[0]), /Told late/);
      const g = made.at(-1); g.dispatchEvent({ type: 'll-upgrade', stopPropagation() {} }); g.getGridOptions = () => ({ columns: 3 }); await ticks(); assert.equal(cells(k)[1].style.v['--w'], '3');
    } finally { customElements.whenDefined = was; }
  } finally { globalThis.loadCardHelpers = H; }
});
test('visibility is followed through Home Assistant\'s own conditional card, and a card may change its settings without harm', async () => {
  const conf = Object.freeze({ type: 'tile', visibility: Object.freeze([{ condition: 'screen' }]) }); await open([{ cards: [conf] }]); assert.deepEqual(made[0].asked, { type: 'conditional', conditions: [{ condition: 'screen' }], card: { type: 'tile' } }); made[0].asked.card.type = 'x'; assert.equal(conf.type, 'tile');
});
test('a press in a card is its own: it neither closes the page nor opens a row', async () => {
  const k = await open(TWO, 'Pool'), b = document.createElement('button'); b.setAttribute('data-back', ''); made[0].append(b); b.click(); assert.ok(own(k).open); b.removeAttribute('data-back'); b.click(); assert.ok(own(k).open);
});
test('without contact the cards stay but cannot be pressed, and the time is told', async () => {
  const k = await open(TWO, 'Pool'); k.hass = { ...k._h, connected: false }; await ticks(); assert.ok(own(k).grid.hasAttribute('inert')); assert.match(words(own(k).top), /No connection. Last known/); k.hass = { ...k._h, connected: true }; k.redraw(); assert.ok(!own(k).grid.hasAttribute('inert')); clearTimeout(k._t);
});
test('guest and babysitter mode: no page of the home\'s own, an open one is closed at once, and only an administrator\'s own word lets one through', async () => {
  const h = { 'input_boolean.guest_mode': ['off', { friendly_name: 'Guest mode' }] }, conf = { guest: 'input_boolean.guest_mode', childGuard_entity: 'input_boolean.sitter' }, k = await open(TWO, 'Pool', { h: home({ ...h, 'input_boolean.sitter': ['off'] }), conf }), c = made[0];
  for (const e of ['input_boolean.guest_mode', 'input_boolean.sitter']) { const on = later(k._raw, { [e]: ['on', {}] }); k.hass = on; clearTimeout(k._t); k._t = 0; await ticks(50); assert.ok(k.hides); assert.equal(k.tab, 'home'); assert.ok(!c.isConnected); assert.equal(row(k, 'Pool'), undefined); k.hass = later(on, { [e]: ['off', {}] }); clearTimeout(k._t); k._t = 0; await ticks(50); assert.equal(k.hides, ''); }
  const c2 = { pages: [{ name: 'A' }, { name: 'B', guests: true }, { name: 'C', guests: 'yes' }] }; for (const hides of ['guest', 'sitter']) assert.deepEqual(M.pagesOf(home(), c2, hides).map((r) => r.name), ['B']); assert.equal(M.pagesOf(home(), c2).length, 3);
});
test('a home without own pages gets the answer it had, and fetches nothing for it', async () => {
  const html = async (conf) => { const k = await page(home(), conf, '#more'), x = k._views.more.html; clean(); return x; }, plain = await html({}); assert.doesNotMatch(plain, /Your own pages|ha-icon/); for (const pages of [[], null, 'x', [null, 'y']]) assert.equal(await html({ pages }), plain);
  const k = await page(home(), {}, '#more'); assert.deepEqual(k._views.more.groups.map((g) => g.title), [...M.groupsOf(home(), {}).map((g) => g.title), 'This screen']); const text = readFileSync(new URL(F + 'dashboard-more.js', import.meta.url), 'utf8'); assert.match(text, /import\("\.\/dashboard-pages\.js"\)/); assert.doesNotMatch(text, /from "\.\/dashboard-pages\.js"/);
  const e = await editor({}); assert.deepEqual(e.out, []);
});

// ---------- the list and the check ----------
test('the list has the cards this home has something for, and those that integrations have told about, never the dashboard itself', async () => {
  globalThis.customCards = [{ type: 'good-card', name: 'Good card' }, { type: 'windowlit-dashboard-card', name: 'x' }, { type: 'no-name' }, null]; kind('good-card', { size: { columns: 6, rows: 2 }, stub: async (h, l) => ({ type: 'wrong', entity: l[0] }) });
  const h = home({ 'light.a': ['on'], 'sensor.t': ['20', { unit_of_measurement: '°C' }] }, { localize: (k) => (/card\.tile\.name$/.test(k) ? 'Panel' : '') }), l = P.choices(h); assert.ok(l.find((x) => x.name === 'Panel')); assert.ok(!l.some((x) => ['thermostat', 'calendar', 'map', 'custom:windowlit-dashboard-card'].includes(x.id))); assert.deepEqual(l.filter((x) => x.own).map((x) => x.name), ['Good card', 'no-name']);
  assert.deepEqual(await l.find((x) => x.id === 'gauge').make(), { type: 'gauge', entity: 'sensor.t' }); assert.deepEqual(await l.find((x) => x.id === 'custom:good-card').make(), { type: 'custom:good-card', entity: 'lock.front' }); assert.deepEqual(await l.find((x) => x.id === 'custom:no-name').make(), { type: 'custom:no-name' }); assert.deepEqual(P.choices({ states: {} }).map((x) => x.id).slice(0, 1), ['markdown']);
});
test('the check says what is wrong, and nothing when Home Assistant takes the card', async () => {
  const h = home(); assert.equal(await P.check(h, { type: 'tile' }), ''); assert.equal(await P.check(h, { type: 'custom:good-card' }), ''); assert.match(await P.check(h, { type: 'custom:good-card', bad: 1 }), /define an entity/); assert.match(await P.check(h, {}), /Start with type:/); assert.match(await P.check(h, { type: 'nonsense' }), /Unknown type/);
});

// ---------- the card editor ----------
async function editor(c) {
  const e = Object.assign(new E.DashboardEditor(), { tag: 'editor' }), out = []; e.setConfig(structuredClone(c)); body.appendChild(e); const send = e.dispatchEvent; e.dispatchEvent = (ev) => (ev.type === 'config-changed' ? (out.push(ev.detail.config), true) : send.call(e, ev)); e.hass = home({ 'light.a': ['on'] }); await ticks(5);
  const $ = (k) => e.shadowRoot.querySelectorAll('[data-k]').find((x) => x.dataset.k === k), press = async (k) => { assert.ok($(k), k); $(k).click(); await ticks(); return out.at(-1); }, form = async (k, v) => { e.forms.get(k).dispatchEvent({ type: 'value-changed', detail: { value: { v } }, stopPropagation() {} }); await ticks(); return out.at(-1); };
  return { e, $, out, press, form, focus: () => e.shadowRoot.activeElement?.dataset.k, note: (n = 0) => [...e.shadowRoot.querySelectorAll('.row')][n].querySelectorAll('p').find((p) => p.getAttribute('role') === 'status'), undo: () => e.shadowRoot.querySelector('.undo') };
}
test('the editor: a page with a name and an icon, a card from the list and one as YAML', async () => {
  const k = await editor({ type: 'x' }); assert.deepEqual(await k.press('addpage'), { type: 'x', pages: [{ cards: [] }] }); assert.equal(k.focus(), 'q0'); const n = k.$('q0|name'); n.value = ' Pool '; n.dispatchEvent({ type: 'change', target: n }); assert.equal(k.out.at(-1).pages[0].name, 'Pool'); assert.equal((await k.form('q0|icon', 'mdi:pool')).pages[0].icon, 'mdi:pool');
  k.$('q0|kind').value = 'tile'; assert.deepEqual((await k.press('q0|add')).pages[0].cards, [{ type: 'tile', entity: 'light.a' }]); assert.equal(k.focus(), 'q0r0'); k.$('q0|kind').value = ''; assert.deepEqual((await k.press('q0|add')).pages[0].cards[1], { type: '' }); await wait(550); await ticks(); assert.match(k.note(1).textContent, /Start with type:/); assert.ok(k.note(0).hidden);
  assert.deepEqual(k.e.forms.get('q0r1|yaml').schema, [{ name: 'v', selector: { object: {} } }]); assert.deepEqual((await k.form('q0r1|yaml', { type: 'markdown', content: 'Hi' })).pages[0].cards[1], { type: 'markdown', content: 'Hi' }); await wait(550); await ticks(); assert.ok(k.note(1).hidden);
  await k.form('q0r1|yaml', { type: 'nonsense' }); await wait(550); await ticks(); assert.match(k.note(1).textContent, /Unknown type/); const was = k.out.length; for (const bad of ['text', undefined, [], [{ a: 1 }]]) { await k.form('q0r1|yaml', bad); assert.match(k.note(1).textContent, /This is not a card/); } assert.equal(k.out.length, was, 'what is no card is not written');
  assert.deepEqual((await k.form('q0r1|yaml', [{ type: 'a' }, { type: 'b' }])).pages[0].cards.map((c) => c.type), ['tile', 'a', 'b'], 'a list copied from a page'); assert.equal(k.out.at(-1).type, 'x');
});
test('the editor: order with buttons for pages and cards, and what is removed can be brought back', async () => {
  const k = await editor({ groups: [{ title: 'Mine', rows: [{ path: 'a', name: 'A' }] }], pages: [{ name: 'A', cards: [{ type: 'tile' }, { type: 'markdown' }] }, { name: 'B' }] }), kindsOf = () => k.out.at(-1).pages[0].cards.map((c) => c.type), names = () => k.out.at(-1).pages.map((p) => p.name);
  await k.press('q0r0|down'); assert.deepEqual(kindsOf(), ['markdown', 'tile']); assert.equal(k.focus(), 'q0r1|down'); await k.press('q0r1|up'); assert.deepEqual(kindsOf(), ['tile', 'markdown']); await k.press('q0|down'); assert.deepEqual(names(), ['B', 'A']); await k.press('q1|up'); assert.deepEqual(names(), ['A', 'B']);
  assert.match(k.$('q0r0|away').getAttribute('aria-label'), /^Remove: Tile$/); await k.press('q0r0|away'); assert.deepEqual(kindsOf(), ['markdown']); assert.match(words(k.undo()), /Tile is removed\. ?Undo/); k.undo().querySelector('button').click(); assert.deepEqual(kindsOf(), ['tile', 'markdown']); assert.equal(k.focus(), 'p:Your own cards');
  await k.press('q0r1|away'); await k.press('q0r0|away'); assert.equal(k.focus(), 'q0|add'); await k.press('q1|away'); await k.press('q0|away'); assert.ok(!('pages' in k.out.at(-1)), 'nothing is left behind'); assert.equal(k.focus(), 'addpage'); assert.equal(k.out.at(-1).groups.length, 1); k.undo().querySelector('button').click(); assert.deepEqual(names(), ['A']); clearTimeout(k.e.undoT);
});
test('guests: with a page let through More is there with that page only, and closes again without it', async () => {
  const conf = { guest: 'input_boolean.g' }, on = home({ 'input_boolean.g': ['on'], 'media_player.k': ['playing', { friendly_name: 'Kitchen' }] }), pages = [{ name: 'Private', cards: [{ type: 'tile' }] }, { name: 'Welcome', guests: true, cards: [{ type: 'custom:good-card' }] }], tabs = (k) => k.shadowRoot.querySelectorAll('[data-tab]').map((b) => b.dataset.tab);
  const k = await open(pages, 'Welcome', { h: on, conf }); assert.ok(k.hides); assert.equal(k.tab, 'more'); assert.deepEqual(tabs(k), ['home', 'rooms', 'lighting', 'more']); assert.deepEqual(rows(k).map(words), ['Welcome']); assert.ok(made[0].isConnected); assert.ok(!('lock.front' in made[0].hass.states), 'what the mode hides is not given to the card');
  k.openPower(); assert.ok(!k._views.more.power.open); clean(); const none = await page(on, { ...conf, pages: pages.slice(0, 1) }); none.go('more'); assert.equal(none.tab, 'home'); assert.deepEqual(tabs(none), ['home', 'rooms', 'lighting']);
});
test('the editor: a switch for guests, off until somebody turns it on, and gone from the settings when it is turned off', async () => {
  const k = await editor({ pages: [{ name: 'A', cards: [] }] }), b = k.$('q0|guests'), set = (v) => { b.checked = v; b.dispatchEvent({ type: 'change', target: b }); return k.out.at(-1).pages[0]; }; assert.ok(!b.checked); assert.equal(set(true).guests, true); assert.ok(!('guests' in set(false)));
});
test('the editor: a card nobody has written yet is an empty field, so that what is pasted stands alone', async () => {
  const k = await editor({ pages: [{ name: 'A', cards: [{ type: '' }, { type: 'tile' }] }] }); assert.deepEqual(k.e.forms.get('q0r0|yaml').data, {}); assert.deepEqual(k.e.forms.get('q0r1|yaml').data, { v: { type: 'tile' } });
});
test('a home with an assistant gets a row that opens Home Assistant\'s own box for it, with the microphone off, and guests get none', async () => {
  const h = home(); h.config = { ...h.config, components: ['conversation'] }; h.callWS ||= async () => ({});
  const k = await page(h, {}, '#more'), V = k._views.more, i = V.groups.length - 1, g = V.groups[i]; assert.deepEqual(g.rows.map((r) => r.name), ['Ask Home Assistant', 'Settings']);
  const sent = []; k.addEventListener('hass-action', (e) => sent.push(e.detail)); const b = k.shadowRoot.querySelectorAll('button').find((x) => x.dataset.r === `${i}.0`); b.click(); await ticks();
  assert.deepEqual(sent, [{ action: 'tap', config: { tap_action: { action: 'assist', pipeline_id: 'preferred', start_listening: false } } }]);
});
