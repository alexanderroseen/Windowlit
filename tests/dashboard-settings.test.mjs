// Settings under More on the dashboard (HEM-INST): the colours, light or dark, the large text and the screensaver, for the own screen.
import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { El, page, home as house, ticks, clean } from './dashboard-page.mjs';
const store = {}; let full = false;
globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { if (full) throw new Error('full'); store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
El.prototype.matches ??= El.prototype.fits; CustomEvent.prototype.stopPropagation ??= () => {};
const push = history.pushState; let steps = []; history.pushState = (s, t, url) => { steps.push([s, url || '']); history.state = s; if (url) push(s, t, url); }; history.replaceState = (s, t, url) => { history.state = s; if (url) push(s, t, url); }; history.back = () => { steps.push('back'); };
const F = '../custom_components/windowlit/www/windowlit/fn/', T = await import(F + 'themes.js'), S = await import(F + 'style.js'), D = await import(F + 'dashboard-card.js');
afterEach(() => { full = false; clean(); steps = []; history.state = null; location.hash = ''; for (const k of Object.keys(store)) delete store[k]; T.setScreen(''); T.setHome(''); T.setMode('auto'); S.saveTheme('auto'); D.setFar(''); globalThis.innerWidth = 1024; });

const words = (e) => e.textContent.replace(/\s+/g, ' ').trim(), row = (k) => [...k.shadowRoot.querySelectorAll('.r')].find((b) => /^Settings/.test(words(b)));
/** The dashboard on More with Settings open. kept: what the home has, and who may write it. */
async function open({ conf = {}, admin = false, kept = {}, more = {} } = {}) {
  const writes = [], h = house({}, { user: { id: 'u', is_admin: admin }, themes: { darkMode: true }, ...more, callWS: async (m) => {
    if (m.type === 'frontend/get_system_data') return { value: kept[m.key] ?? null }; if (m.type === 'frontend/set_system_data') { if (!admin) throw { code: 'unauthorized' }; writes.push(m.key); kept[m.key] = m.value; return null; } throw { code: 'unknown_command' }; } });
  const k = await page(h, conf, '#more'), b = row(k); b.click(); for (let i = 0; i < 40 && !k._views.more.settings.open; i++) await new Promise((r) => setTimeout(r, 10)); await ticks(); return Object.assign(k, { writes, el: k._views.more.settings.el, v: k._views.more });
}
const change = async (k, sel, o) => { const s = k.el.querySelector(sel); assert.ok(s, sel); Object.assign(s, o); s.focus(); s.dispatchEvent({ type: 'change', target: s, stopPropagation() {} }); await ticks(); };
const pick = (k, id) => change(k, `[value=${id}]`, { checked: true, name: 'tema', value: id }), told = (k) => k.text('.say'), chosen = (k, id) => k.el.querySelector(id).querySelector('[selected]').getAttribute('value');

test('the row stands last under More, with the colours in words, also below the groups of the home, on a tablet and a phone', async () => {
  for (const conf of [{}, { groups: [{ title: 'Mine', rows: [{ name: 'Plants', path: 'plants' }] }, { rows: [{ name: 'Car', path: 'car' }] }] }]) for (const w of [1024, 390]) {
    globalThis.innerWidth = w; const k = await page(house({}), conf, '#more'), all = [...k.shadowRoot.querySelectorAll('.r')]; assert.equal(all.at(-1), row(k)); assert.match(words(row(k)), /^Settings Graphite/); T.setScreen('birch'); assert.match(words(row(k)), /^Settings Birch/); T.setScreen(''); clean();
  }
});
test('the start fetches nothing for it: not before the row is opened', () => {
  const seen = new Set(), go = (f) => { if (seen.has(f)) return; seen.add(f); for (const [, from] of readFileSync(new URL(F + f, import.meta.url), 'utf8').matchAll(/^(?:import|export)\s[^;]*?from\s*"\.\/([\w-]+\.js)"/gm)) go(from); };
  go('dashboard-card.js'); const start = seen.size; assert.ok(start > 5); go('dashboard-more.js'); for (const f of ['dashboard-settings.js', 'theme-choice.js', 'who-may.js', 'style.js']) assert.ok(!seen.has(f), f);
  const text = readFileSync(new URL(F + 'dashboard-more.js', import.meta.url), 'utf8'); assert.match(text, /import\("\.\/dashboard-settings\.js"\)/);
});
test('it opens with the focus on Back, tells the card so that Back closes it, and the row has the focus again', async () => {
  const k = await open(); assert.ok(k.v.box.hidden && !k.el.hidden); assert.equal(k.shadowRoot.activeElement, k.el.querySelector('[data-back]')); assert.ok(k._sheet()); assert.ok(steps.some((s) => s[0]?.windowlitSheet));
  assert.match(words(k.el), /Settings.*for this screen.*Colours.*Appearance on this screen.*Light or dark:.*Screensaver.*When nobody is near/); k.el.querySelector('[data-back]').click(); assert.ok(k.el.hidden && !k.v.box.hidden); assert.equal(k.shadowRoot.activeElement, row(k));
});
test('the colours: chosen here they are on the dashboard and on every other card at once, and following the home undoes it', async () => {
  T.setHome('birch'); const k = await open(), other = { a: {}, getAttribute(n) { return this.a[n] ?? null; }, setAttribute(n, v) { this.a[n] = v; }, _lookChanged() { T.wear(this, null, {}, 'dark'); } }; T.wear(other, null, {}, 'dark');
  await pick(k, 'terracotta'); assert.equal(store.sg_look, 'terracotta'); assert.equal(k.dataset.look, 'terracotta'); assert.equal(other.a['data-look'], 'terracotta'); assert.match(told(k), /Terracotta on this screen/); assert.match(words(k.el), /Only this screen has Terracotta\. The rest of the home has Birch/);
  const b = k.el.querySelector('[data-tema-folj]'); b.click(); await ticks(); assert.equal(store.sg_look, undefined); assert.equal(k.dataset.look, 'birch'); assert.equal(other.a['data-look'], 'birch'); assert.ok(k.v.settings.open, 'the press stays in the page');
});
test('somebody who is no administrator gets no switch for the home, is told so in the words of the 3D card, and nothing is asked of the server', async () => {
  const k = await open(); assert.equal(k.el.querySelector('[data-tema-alla]'), null); assert.match(words(k.el.querySelector('.whor')), /For every screen in the home.*Administrator Only an administrator can change this\..*Graphite/); await pick(k, 'neon'); assert.equal(store.sg_look, 'neon'); assert.deepEqual(k.writes, []);
});
test('an administrator starts with the own screen, and chooses for the whole home with the switch that wears the mark', async () => {
  const kept = {}, k = await open({ admin: true, kept }), all = () => k.el.querySelector('[data-tema-alla]'); assert.ok(!all().hasAttribute('checked')); assert.equal(k.el.querySelectorAll('.whom').length, 1); assert.equal(told(k), '', 'nothing is said before a choice');
  await pick(k, 'birch'); assert.equal(store.sg_look, 'birch'); assert.deepEqual(k.writes, []);
  await change(k, '[data-tema-alla]', { checked: true }); for (let i = 0; i < 20 && !k.writes.length; i++) await new Promise((r) => setTimeout(r, 10)); await ticks(); assert.deepEqual(k.writes, ['sg_look']); assert.equal(kept.sg_look.look, 'birch'); assert.equal(store.sg_look, undefined, 'the screen follows the home');
});
test('light or dark: at once on the dashboard, the quick card and the 3D card; Auto follows Home Assistant again', async () => {
  const k = await open(), three = { _hass: { themes: { darkMode: true } }, _config: {}, a: {}, getAttribute(n) { return this.a[n] ?? null; }, setAttribute(n, v) { this.a[n] = v; } }; S.assignTheme(three, three._hass, {});
  const quick = { a: {}, getAttribute: () => null, setAttribute() {}, _lookChanged() { this.mode = T.wear(this, null, {}, 'dark'); } }; quick._lookChanged(); assert.deepEqual([k.dataset.theme, three.a['data-tema'], quick.mode], ['dark', 'isDark', 'dark']);
  await change(k, '#mer-mode', { value: 'bright' }); assert.equal(store.sg_hus_tema, 'bright', 'where the 3D card keeps it'); assert.deepEqual([k.dataset.theme, three.a['data-tema'], quick.mode], ['light', 'bright', 'light']); assert.match(told(k), /Theme: Light\./);
  await change(k, '#mer-mode', { value: 'auto' }); assert.equal(store.sg_hus_tema, undefined); assert.deepEqual([k.dataset.theme, three.a['data-tema'], quick.mode], ['dark', 'isDark', 'dark']);
  T.setScreen('neon'); await change(k, '#mer-mode', { value: 'bright' }); assert.equal(k.dataset.theme, 'dark'); assert.match(words(k.el), /Neon: Always dark/);
});
test('a card with a theme of its own and the night of the screensaver keep theirs', () => {
  T.setMode('bright'); const el = () => ({ getAttribute: () => null, setAttribute() {} }); assert.equal(T.wear(el(), null, {}, 'dark'), 'light'); assert.equal(T.wear(el(), null, { theme: 'auto' }, 'dark'), 'light'); assert.equal(T.wear(el(), null, { theme: 'dark' }, 'dark'), 'dark'); assert.equal(T.wear({ ...el(), _themeForce: 'night' }, null, {}, 'dark'), 'dark');
});
test('what is written in the card goes first, is said in words, and cannot be changed here', async () => {
  store.sg_hus_tema = 'bright'; store['windowlit-far'] = 'yes'; const k = await open({ conf: { look: 'birch', theme: 'dark', far: false } }), t = words(k.el); assert.equal(k.dataset.theme, 'dark'); assert.equal(k.dataset.look, 'birch'); assert.equal(k.farOn, false);
  assert.match(t, /The colours are locked in the card settings \(YAML\)\./); assert.match(t, /The theme is locked in the card settings \(YAML\)\./); assert.match(t, /Locked in the card settings \(YAML\)\./); assert.equal(k.el.querySelector('[data-tema-alla]'), null);
  for (const s of [...k.el.querySelectorAll('select').filter((x) => !['wl-saver', 'mer-layout'].includes(x.id)), ...k.el.querySelectorAll('[name=tema]')]) assert.ok(s.hasAttribute('disabled')); assert.deepEqual([chosen(k, '#mer-mode'), chosen(k, '#mer-far')], ['isDark', 'no'], 'as it is now');
});
test('the large text: this screen may have it or not, else as the home has it', async () => {
  const k = await open(); assert.match(words(k.el), /Now: Nothing changes\./, 'no touch screen'); assert.equal(k.farOn, false); await change(k, '#mer-far', { value: 'yes' }); assert.equal(store['windowlit-far'], 'yes'); assert.equal(k.farOn, true); assert.match(told(k), /Saved on this screen/); assert.equal(chosen(k, '#mer-far'), 'yes');
  const was = globalThis.matchMedia; globalThis.matchMedia = () => ({ matches: true, addEventListener() {} }); try { await change(k, '#mer-far', { value: 'no' }); assert.equal(k.farOn, false); await change(k, '#mer-far', { value: '' }); assert.equal(store['windowlit-far'], undefined); assert.equal(k.farOn, true); assert.match(words(k.el), /Now: Large text after a minute\./); } finally { globalThis.matchMedia = was; }
  store['windowlit-far'] = 'rubbish'; assert.equal(D.farChoice(), '');
});
test('the choice is what starts the text after a minute', async (c) => {
  D.setFar('yes'); const k = await page(house({}), {}); c.mock.timers.enable({ apis: ['setInterval', 'setTimeout', 'Date'], now: Date.now() }); k.touched = k.woke = 0; k.born = Date.now(); k._look(); c.mock.timers.tick(61e3); assert.equal(k.asleep, true); k.wake(); D.setFar('no'); k._look(); c.mock.timers.tick(200e3); assert.ok(!k.asleep); c.mock.timers.reset();
});
test('the screensaver can be seen at once, stays though the screen has none, and a press leads back to Settings', async () => {
  const k = await open(); D.setFar('no'); k.el.querySelector('[data-rest]').click(); assert.ok(k.asleep && k.far.open); k._look(); assert.ok(k.asleep, 'the clock of the page does not close it'); k.far.querySelector('button').click(); assert.ok(!k.asleep && !k.far.open && !k.asked); assert.ok(k.v.settings.open);
});
test('on a phone the large text is never shown: the page says so and has no control for it', async () => {
  globalThis.innerWidth = 390; const k = await open(); assert.ok(k.phone); assert.ok(k.el.querySelector('#mer-mode')); assert.equal(k.el.querySelector('#mer-far'), null); assert.equal(k.el.querySelector('[data-rest]'), null); assert.match(words(k.el), /Never on a phone\./);
});
test('a browser that cannot save says so, and the choice lasts as long as the page', async () => {
  const k = await open(); full = true;
  await pick(k, 'birch'); assert.match(told(k), /Cannot be saved in this browser\./); assert.equal(k.dataset.look, 'birch');
  await change(k, '#mer-mode', { value: 'bright' }); assert.match(told(k), /Cannot be saved in this browser\./); assert.equal(k.dataset.theme, 'light'); assert.equal(chosen(k, '#mer-mode'), 'bright');
  await change(k, '#mer-far', { value: 'yes' }); assert.match(told(k), /Cannot be saved in this browser\./); assert.equal(k.farOn, true); assert.deepEqual(store, {});
  full = false; await change(k, '#mer-mode', { value: 'isDark' }); assert.equal(store.sg_hus_tema, 'isDark'); assert.match(told(k), /Theme: Dark\./);
});
test('a choice made on another screen for the whole home reaches the page, but not under a finger', async () => {
  const k = await open(); T.setHome('birch'); await ticks(); assert.ok(k.el.querySelector('[value=birch]').hasAttribute('checked')); const tile = k.el.querySelector('[value=neon]'); tile.focus(); T.setHome('terracotta'); await ticks(); assert.equal(k.el.querySelector('[value=neon]'), tile); k.el.querySelector('[data-back]').focus(); k.redraw(); assert.ok(k.el.querySelector('[value=terracotta]').hasAttribute('checked'));
});
test('the row of the colours stays open while somebody chooses, and is closed the next time', async () => {
  const k = await open(), row = () => k.el.querySelector('[data-grp=colours]'), look = k.v.settings.look; assert.ok(!row().hasAttribute('open'));
  look.dispatchEvent({ type: 'toggle', target: { open: true, dataset: { grp: 'colours' } }, stopPropagation() {} }); await pick(k, 'neon'); assert.ok(row().hasAttribute('open')); k.v.settings.close(); k.v.settings.show(); assert.equal(k.v.settings.isOpen.size, 0);
});
test('the layout of Home: as the home has it, said in words, or chosen for this screen', async () => {
  const k = await open({ conf: { home_layout: 'picture' } }); assert.match(words(k.el), /Layout of Home.*Now: Full picture\./); await change(k, '#mer-layout', { value: 'overview' }); assert.equal(store['windowlit-layout'], 'overview'); assert.equal(chosen(k, '#mer-layout'), 'overview'); assert.match(told(k), /Saved on this screen/);
  await change(k, '#mer-layout', { value: '' }); assert.equal(store['windowlit-layout'], undefined);
});
