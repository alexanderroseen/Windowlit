import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
// The quick card in the language of the home. Each case is a page of its own: its modules are loaded anew, because the language is kept in them.
registerHooks({ resolve(s, c, next) { const r = next(s, c), q = /\?page=\d+$/.exec(c.parentURL || ''); return q && r.url.startsWith('file:') && !r.url.includes('?') ? { ...r, url: r.url + q[0] } : r; } });
const { home, kinds, body, base } = await import('./dashboard-page.mjs');
const FN = new URL('../custom_components/windowlit/www/windowlit/fn/', import.meta.url).href;
// A pack that has every text, so that what is not marked was never given to the language function.
const marked = (a, b) => new Proxy({}, { getOwnPropertyDescriptor: (o, k) => ({ value: a + String(k) + b, configurable: true, enumerable: true }), get: (o, k) => (typeof k === 'string' && k !== 'then' ? a + k + b : undefined) });
const PACKS = { sv: marked('«', '»'), de: marked('‹', '›') };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let n = 0; test.after(() => body.replaceChildren());   // a card on the page keeps its clock going
/** own: Windowlit's setting. ha: Home Assistant's language. options, pack: how long the answers take (ms). */
async function page({ own = 'auto', ha = 'sv', options = 0, pack = 0, config = {}, before = null, states = {} } = {}) {
  const at = '?page=' + ++n; for (const k in kinds) delete kinds[k]; body.replaceChildren();
  globalThis.fetch = async (u) => { const c = (/lang\/(\w+)\.json/.exec(String(u)) || [])[1]; await wait(pack); return { ok: !!c, json: async () => PACKS[c] || null }; };
  const hass = (l) => home(states, { language: l, locale: { language: l, time_format: '24' }, connection, callWS: async (m) => {
    if (/options$/.test(m.type)) { await wait(options); return { language: own }; }
    return /data_info$/.test(m.type) ? { version: '1', url: '/w/', files: { 'lang/sv.json': 1, 'lang/de.json': 1 } } : null; } }), connection = {};
  if (before) await before(at, hass(ha));
  await import(FN + 'quick-card.js' + at);
  const make = () => { const card = Object.assign(new kinds['windowlit-quick-card'](), { tag: 'quick' }); card.setConfig({ type: 'x', ...config }); body.appendChild(card); return card; };
  const card = make(); card.hass = hass(ha);
  return { card, make, hass, at };
}
// The names are the home's own. "Plan" is written straight into the button in sk-vy.js, and is the same word in Swedish.
const NAMES = new Set([...Object.values(base).map(([, a]) => a.friendly_name), 'Plan']);
/** Every word on the card, also those that are only read out. */
function words(card) {
  const out = [], go = (e) => { for (const c of e.childNodes) if (c.nodeType === 3) out.push(c.data); else if (c.tag !== 'style') { for (const a of ['aria-label', 'title', 'placeholder']) if (c.getAttribute(a)) out.push(c.getAttribute(a)); go(c); } };
  go(card.shadowRoot); return out.map((s) => s.trim()).filter((s) => /\p{L}{2}/u.test(s) && !NAMES.has(s));
}
const LANGUAGE = { sv: /«/, de: /‹/ };
function speaks(card, l, about = '') {
  const w = words(card), wrong = l === 'en' ? w.filter((s) => /[«‹]/.test(s)) : w.filter((s) => !LANGUAGE[l].test(s));
  assert.ok(w.some((s) => s.includes('Open in 3D')), 'the card is drawn'); assert.ok(w.length > 8); assert.deepEqual(wrong, [], about);
}

/** Waits as before and then, on a busy computer, at most two seconds more for the words to come. What is asked of them is the same. */
async function heard(ms, card, l, about) {
  await wait(ms); for (let i = 0; i < 100; i++) { try { speaks(card, l, about); break; } catch { await wait(20); } }
  speaks(card, l, about);
}

for (const [own, ha, want] of [['auto', 'sv', 'sv'], ['auto', 'en', 'en'], ['sv', 'sv', 'sv'], ['sv', 'en', 'sv'], ['en', 'sv', 'en'], ['en', 'en', 'en']])
  for (const [when, options, pack] of [['at once', 0, 0], ['after the first drawing, before the language', 5, 30], ['after the language', 30, 5]])
    test(`Windowlit says ${own}, Home Assistant ${ha}, the setting comes ${when}: all of the card is in ${want}`, async () => {
      const { card, hass } = await page({ own, ha, options, pack }); await heard(60, card, want);
      card.hass = hass(ha); await heard(10, card, want, 'and after the next change');
    });

test('a change in the home while the language is on its way', async () => {
  for (const own of ['auto', 'sv', 'en']) { const { card, hass } = await page({ own, options: 25, pack: 10 }); for (let i = 0; i < 12; i++) { await wait(5); card.hass = hass('sv'); } await heard(30, card, own === 'en' ? 'en' : 'sv', own); }
});

/* Home Assistant sets the configuration first and hands over the home afterwards. When another card had already fetched the language, the
   first drawing was in English and nothing drew it again: "Open in 3D" stayed in a Swedish home. */
test('the language is already there when the card is made: a second card, and a card put back by Home Assistant', async () => {
  const { card, make, hass } = await page(); await heard(30, card, 'sv');
  const second = make(); second.hass = hass('sv'); await heard(10, second, 'sv');
  second.setConfig({ type: 'x', title: '' }); await heard(10, second, 'sv', 'a new setting');
});
test('another card on the page has fetched the language first', async () => {
  const { card } = await page({ before: async (at, h) => { const L = await import(FN + 'lang.js' + at); await L.loadLanguage(h); } }); await heard(10, card, 'sv');
});
test('Home Assistant changes language while the card is open, there and back', async () => {
  const { card, hass } = await page(); await wait(30); for (const l of ['en', 'sv', 'de', 'sv', 'de', 'en']) { card.hass = hass(l); await wait(20); card.hass = hass(l); await heard(10, card, l, l); }
});
/* The weather had two words side by side and a switch that always gave the English one: "1 °C · Cloudy" in a Swedish home. */
test('the weather is in the language of the home', async () => {
  for (const state of ['cloudy', 'clear-night', 'partlycloudy', 'snowy-rainy']) {
    const { card } = await page({ config: { weather: { show: true }, image: { chip: true } }, states: { 'weather.home': [state, { temperature: 1, friendly_name: 'Home' }] } });
    const all = () => words(card).filter((s) => s.includes('°C ·')); await wait(60); for (let n = 0; n < 100 && !all().some((s) => /«/.test(s)); n++) await wait(20); const said = all(); assert.ok(said.length, state + ': the weather is shown'); for (const s of said) assert.match(s, /°C · «[^»]+»/, state);
  }
});
