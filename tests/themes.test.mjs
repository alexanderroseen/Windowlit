import test from 'node:test';
import assert from 'node:assert/strict';

// The colour themes (TEMA-VAL): the same names in all, readable in every mode, and one choice that reaches every card.
let store = {}, broken = false; globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} };
globalThis.localStorage = { getItem: (k) => { if (broken) throw new Error('none'); return store[k] ?? null; }, setItem: (k, v) => { if (broken) throw new Error('none'); store[k] = v; }, removeItem: (k) => { delete store[k]; } };
const T = await import('../custom_components/windowlit/www/windowlit/fn/themes.js'), { THEMES } = T;
const lum = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)).reduce((a, x, i) => a + x * [0.2126, 0.7152, 0.0722][i], 0);
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const all = Object.entries(THEMES).flatMap(([id, t]) => ['dark', 'light'].filter((m) => t[m]).map((m) => [`${id} ${m}`, t[m], m]));
const card = () => ({ a: {}, getAttribute(k) { return this.a[k] ?? null; }, setAttribute(k, v) { this.a[k] = v; }, n: 0, _lookChanged() { this.n++; } });

test('Every theme has the same thirteen colours, and they can be read', () => {
  const names = Object.keys(THEMES.graphite.dark); assert.equal(names.length, 13); assert.equal(all.length, 21);
  for (const [n, c, m] of all) {
    assert.deepEqual(Object.keys(c), names, n); for (const v of Object.values(c)) assert.match(v, /^#[0-9a-f]{6}$/, n);
    const need = (f, b, min) => assert.ok(ratio(c[f], c[b]) >= min, `${n}: ${f} on ${b} is ${ratio(c[f], c[b]).toFixed(2)}`);
    for (const f of ['text', 'dim', 'lit', 'alert', 'ok']) { for (const b of ['card', 'inset']) need(f, b, 4.5); need(f, 'bg', f === 'text' || f === 'dim' ? 4.5 : 3); }
    need('main-text', 'main', 4.5); need('edge', 'card', 3); need('edge', 'bg', 3); need('main', 'card', 3); need('main', 'bg', 3); need('text', 'chosen', 4.5);
    assert.equal(lum(c.bg) < lum(c.text), m === 'dark', n); assert.equal(new Set([c.lit, c.alert, c.ok, c.dim, c.text, c.main]).size, 6, `${n}: what is chosen is not the colour of a lamp`);
  }
});
test('Sketch has a drawing on paper and one on blue, the night is on blue, and a theme without a look of its own has none', () => {
  const at = (look, tema) => T.sceneLookOf({ getAttribute: (k) => (k === 'data-look' ? look : tema) ?? null }); assert.deepEqual([at('sketch', 'bright'), at('sketch', 'isDark'), at('sketch', 'night'), at('neon', 'isDark'), at('birch', 'bright'), at('birch', 'isDark'), at('terracotta', 'night'), at('graphite', 'bright'), at(null, null)], ['sketch', 'sketch-dark', 'sketch-dark', 'neon', 'birch', 'birch-dark', 'terracotta-dark', '', '']);
});
test('A theme that is only dark stays dark in a light home', () => {
  assert.deepEqual([T.modeOf('neon', 'light'), T.modeOf('focus', 'light'), T.modeOf('birch', 'light'), T.modeOf('birch', 'dark'), T.modeOf('nonsense', 'light')], ['dark', 'dark', 'light', 'dark', 'light']);
});
test('The card, then this screen, then the home, then the usual one; and every card is told', () => {
  const a = card(), b = card(); assert.equal(T.wear(a, null, {}, 'light'), 'light'); T.wear(b, null, { look: 'neon' }, 'light'); assert.deepEqual([a.a['data-look'], b.a['data-look']], ['graphite', 'neon']);
  T.setHome('birch'); assert.equal(a.n, 1); T.wear(a, null, {}, 'dark'); assert.equal(a.a['data-look'], 'birch');
  assert.equal(T.setScreen('terracotta'), true); assert.equal(T.lookFor({}), 'terracotta'); assert.equal(store.sg_look, 'terracotta'); assert.equal(T.lookFor({ look: 'constructor' }), 'terracotta', 'rubbish in the card is passed over');
  T.setScreen(''); assert.equal(T.lookFor({}), 'birch'); assert.equal('sg_look' in store, false); T.setHome({}); assert.equal(T.lookFor({}), 'graphite');
  broken = true; assert.equal(T.setScreen('neon'), false); assert.equal(T.lookFor({}), 'neon', 'it holds as long as the page'); broken = false; T.setScreen('');
});
test('Graphite is left to the cards as it was, the others have rules in each mode', () => {
  assert.ok(!T.CARD_THEMES.includes('graphite')); for (const [id, m] of [['birch', 'bright'], ['birch', 'isDark'], ['neon', 'isDark'], ['terracotta', 'bright']]) assert.ok(T.CARD_THEMES.includes(`[data-look=${id}][data-tema=${m}]`));
  assert.ok(!T.CARD_THEMES.includes('[data-look=neon][data-tema=bright]') && !T.CARD_THEMES.includes('night')); assert.match(T.DASH_THEMES, /\[data-look=birch\]\[data-theme=light\]\)\{--d-bg:#e8edec/);
});
test('What is chosen on a picture of the home is seen on its dark signs, also in a light theme', () => {
  for (const [id, m] of [['birch', 'bright'], ['birch', 'isDark'], ['neon', 'isDark'], ['focus', 'isDark'], ['terracotta', 'bright'], ['terracotta', 'isDark']]) {
    const rule = T.CARD_THEMES.split('\n').find((x) => x.includes(`[data-look=${id}][data-tema=${m}]`)), of = (k) => rule.match(new RegExp(`--sg-${k}:(#[0-9a-f]{6})`))[1];
    assert.ok(ratio(of('p-ben'), '#121212') >= 4.5, `${id} ${m}`); assert.ok(ratio(of('p-ben'), of('p-ben-ink')) >= 4.5, `${id} ${m}`); assert.ok(!rule.includes('--sg-p-grafit-a92'), 'the signs are the same dark in every theme');
  }
});
test('The plant map and the Zigbee map: in the colours of Home Assistant until a theme is chosen', () => {
  assert.ok(!T.HOME_THEMES.includes('graphite')); assert.match(T.HOME_THEMES, /\[data-look=birch\]\[data-mode=light\]\)\{--primary-text-color:#15201e/);
  const el = card(), at = (config, darkMode) => T.wearHome(el, { themes: { darkMode } }, config); assert.deepEqual([at({}, true), at({}, false), at({ theme: 'dark' }, false), at({ look: 'neon' }, false)], ['dark', 'light', 'dark', 'dark']); assert.deepEqual(el.a, { 'data-look': 'neon', 'data-mode': 'dark' });
  T.setScreen('birch'); assert.equal(el.n, 1, 'and it is told when somebody chooses'); T.setScreen('');
});
test('The choice: fifteen pictures, the chosen one marked in words too, and who it is for', async () => {
  const { themeHtml } = await import('../custom_components/windowlit/www/windowlit/fn/theme-choice.js'), at = (o) => themeHtml({ look: 'birch', mode: 'light', admin: true, all: true, locked: false, screen: '', home: 'birch', ...o });
  const h = at(); assert.equal((h.match(/type="radio"/g) || []).length, 15); assert.match(h, /value="birch" checked/); assert.equal((h.match(/Always dark/g) || []).length, 8); assert.equal((h.match(/Always light/g) || []).length, 1); assert.match(h, /data-tema-alla checked/); assert.equal((h.match(/Only the menus/g) || []).length, 2); assert.equal((h.match(/The house and the menus/g) || []).length, 13); assert.doesNotMatch(at({ slow: 'neon' }), /its ordinary look/); assert.match(at({ slow: 'neon', look: 'neon' }), /has its ordinary look: this screen is too slow/); assert.ok(h.includes('#e8edec'), 'shown as it looks in this mode');
  assert.ok(!at({ admin: false }).includes('data-tema-alla')); assert.match(at({ screen: 'neon', look: 'neon' }), /Only this screen has Neon\. The rest of the home has Birch\.[^]*Use Birch here too/); assert.equal((at({ slow: 'neon' }).match(/Only the menus here: this screen is too slow/g) || []).length, 1, 'said on the theme that was too slow'); assert.ok(!at({ slow: '' }).includes('too slow')); assert.ok(!at({ screen: 'birch', look: 'birch' }).includes('data-tema-folj'), 'nothing to follow when it is the same'); const l = at({ locked: true }); assert.equal((l.match(/ disabled/g) || []).length, 15); assert.match(l, /locked/);
});
