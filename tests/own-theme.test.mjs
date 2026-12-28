// Own colour among the themes (fn/themes.js, fn/theme-choice.js): one colour for the home, perhaps another for a screen, and every card is painted anew.
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { El, body } from './dashboard-page.mjs';
El.prototype.matches ??= El.prototype.fits;
let store = {}; globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
const sheets = []; globalThis.CSSStyleSheet = class { constructor() { sheets.push(this); } replaceSync(s) { this.text = s; } };
const F = '../custom_components/windowlit/www/windowlit/fn/', T = await import(F + 'themes.js'), C = await import(F + 'theme-choice.js'), { ownColour } = await import(F + 'own-colour.js');
const RED = '#c02040', BLUE = '#2040c0', ticks = async () => { for (let i = 0; i < 20; i++) await new Promise((r) => setImmediate(r)); };
beforeEach(() => { T.showTheme(''); T.setScreen(''); T.setHome(''); store = {}; });
const card = (config = {}) => ({ a: {}, shadowRoot: { adoptedStyleSheets: [] }, getAttribute(k) { return this.a[k] ?? null; }, hasAttribute(k) { return k in this.a; }, setAttribute(k, v) { this.a[k] = v; }, removeAttribute(k) { delete this.a[k]; }, _lookChanged() { T.wear(this, null, config, 'dark'); } });
async function settings({ admin = false, refuse = false, value = {} } = {}) {
  const said = [], el = document.createElement('div'); body.appendChild(el);
  C.mount({ status: (s) => said.push(s), k: { _config: {}, isAdmin: () => admin, getAttribute: () => null, _others: async (key, f) => { if (refuse) throw { code: 'unauthorized' }; f(value); } } }, el); await ticks();
  const change = async (sel, o) => { const t = el.querySelector(sel); assert.ok(t, sel); Object.assign(t, o); t.dispatchEvent({ type: 'change', target: t, stopPropagation() {} }); await ticks(); };
  return { el, said, value, change, pick: (id) => change(`[value=${id}]`, { checked: true, name: 'tema', value: id }), words: () => el.textContent.replace(/\s+/g, ' ') };
}

test('a card that wears it gets the colours of the choice, once, and lets go of them with another theme', () => {
  const a = card(); T.wear(a, null, {}, 'dark'); assert.equal('data-own' in a.a, false);
  T.setHome('own', null, RED); assert.deepEqual([a.a['data-look'], a.a['data-own']], ['own', RED]); a._lookChanged(); assert.equal(a.shadowRoot.adoptedStyleSheets.length, 1);
  const main = ownColour(RED).dark.main, text = () => a.shadowRoot.adoptedStyleSheets[0].text; assert.ok(text().includes(`--d-main:${main}`)); assert.ok(text().includes(`--sg-aktiv:${main}`)); assert.ok(text().includes(`--gron:${main}`));
  T.setHome('own', null, BLUE); assert.equal(a.a['data-own'], BLUE); assert.ok(text().includes(`--sg-aktiv:${ownColour(BLUE).dark.main}`)); assert.equal(sheets.length, 1, 'one sheet for all');
  T.setHome('neon', null, BLUE); assert.equal('data-own' in a.a, false);
});
test('the screen before the home, and rubbish is passed over', () => {
  T.setHome('own', null, RED); assert.equal(T.chosen().colour, RED); T.setScreen('own', undefined, BLUE); assert.deepEqual([T.chosen().colour, store.sg_look_colour], [BLUE, BLUE]);
  T.setScreen(''); assert.equal(T.chosen().colour, RED); assert.deepEqual(store, {}); for (const v of ['red', '#12', '#12345g', 'url(x)', null, 7]) { T.setHome('own', null, v); assert.equal(T.chosen().colour, T.OWN_START); }
});
test('an administrator chooses the colour for the home; it is kept when another theme is chosen, and a refusal puts it back', async () => {
  const s = await settings({ admin: true }); assert.equal(s.el.querySelector('#tema-egen'), null); await s.pick('own'); assert.deepEqual(s.value, { look: 'own', colour: T.OWN_START });
  const field = s.el.querySelector('#tema-egen'); await s.change('#tema-egen', { value: RED }); assert.deepEqual(s.value, { look: 'own', colour: RED }); assert.equal(s.el.querySelector('#tema-egen'), field, 'not drawn anew while the colours are open'); assert.deepEqual(store, {});
  await s.pick('birch'); assert.deepEqual(s.value, { look: 'birch', colour: RED }); await s.pick('own'); assert.equal(T.chosen().colour, RED);
  const no = await settings({ admin: true, refuse: true }); await no.change('#tema-egen', { value: BLUE }); assert.equal(T.chosen().colour, RED); assert.equal(no.said.at(-1), 'Only an administrator can change this.');
});
test('a screen with a colour of its own says so and can follow the home again, also when it is only the evening', async () => {
  T.setHome('own', null, RED); const s = await settings(); await s.change('#tema-egen', { value: BLUE }); assert.deepEqual(store, { sg_look: 'own', sg_look_colour: BLUE }); const again = await settings(); assert.match(again.words(), /Only this screen has this colour\. ?As the rest of the home/);
  again.el.querySelector('[data-tema-folj]').click(); await ticks(); assert.deepEqual(store, {}); assert.equal(T.chosen().colour, RED);
  const night = { look: 'own', when: 'sun', from: '21:00', to: '07:00' }; T.setHome('birch', night, RED); const e = await settings(); await e.change('#tema-egen', { value: BLUE }); assert.equal(T.chosen().colour, BLUE); assert.deepEqual(JSON.parse(store.sg_look_evening), night); assert.equal(store.sg_look, undefined);
});
