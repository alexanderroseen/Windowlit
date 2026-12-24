import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
/* The language of the three cards, loaded the way a page loads them: the files first, the home afterwards. The quick card's file asked for
   the language before there was a home. On a screen with a language of its own (Settings in the 3D house, sg_hus_sprak) that question was
   answered with "no pack" and the answer was kept: every card on the page stayed in English ("Open in 3D" in a Swedish home, SK-SPRAK-PROV). */
// Each case is a page of its own, because the language is kept in lang.js. The 3D card is large: of its files only lang.js is new for each case (&own).
registerHooks({ resolve(s, c, next) { const r = next(s, c), q = /\?page=\d+(&own)?$/.exec(c.parentURL || ''); return q && r.url.startsWith('file:') && !r.url.includes('?') && (!q[1] || r.url.endsWith('/fn/lang.js')) ? { ...r, url: r.url + q[0] } : r; } });
const { home, kinds, body, ticks, clean, El } = await import('./dashboard-page.mjs');
const WWW = new URL('../custom_components/windowlit/www/windowlit/', import.meta.url).href, House = kinds['windowlit-quick-card'];
const marked = new Proxy({}, { getOwnPropertyDescriptor: (o, k) => ({ value: '«' + String(k) + '»', configurable: true, enumerable: true }), get: (o, k) => (typeof k === 'string' && k !== 'then' ? '«' + k + '»' : undefined) });
const fetched = {};   // for each page: an earlier page can still have a timer going
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let n = 0, screenChoice = ''; test.after(() => { clean(); body.replaceChildren(); });
globalThis.MutationObserver ??= class { observe() {} disconnect() {} takeRecords() { return []; } };
globalThis.localStorage = { getItem: (k) => (k === 'sg_hus_sprak' && screenChoice ? screenChoice : null), setItem() {}, removeItem() {} };
globalThis.fetch = async (u) => { const sv = /lang\/sv\.json/.test(String(u)); if (sv) { const p = /\/w(\d+)\//.exec(String(u))[1]; fetched[p] = (fetched[p] || 0) + 1; await wait(3); } return { ok: sv, status: sv ? 200 : 404, json: async () => (sv ? marked : null) }; };

/** A page with nothing loaded. own: Windowlit's setting, ha: Home Assistant's language, screen: the choice on this screen. */
function fresh({ own = 'auto', ha = 'sv', screen = '', info = () => true, only = false } = {}) {
  const at = '?page=' + ++n + (only ? '&own' : ''), connection = {}; clean(); body.replaceChildren(); for (const k in kinds) delete kinds[k]; screenChoice = screen; const id = n;
  const hass = (l = ha) => home({}, { language: l, locale: { language: l, time_format: '24' }, connection, callWS: async (m) => {
    if (/options$/.test(m.type)) { await wait(8); return { language: own }; }   // after the first drawing
    if (/data_info$/.test(m.type)) { if (!info()) throw { code: 3, message: 'Connection lost' }; return { version: '1', url: `/w${id}/`, files: { 'lang/sv.json': 1 } }; }
    return null; } });
  return { hass, packs: () => fetched[id] || 0, load: (f) => import(WWW + f + at), lang: () => import(WWW + 'fn/lang.js' + at) };
}
const CARDS = {
  'quick card': { file: 'fn/quick-card.js', make(h) { const k = Object.assign(new kinds['windowlit-quick-card'](), { tag: 'quick' }); k.setConfig({ type: 'x' }); body.appendChild(k); k.hass = h; return k; }, text: (k) => k.shadowRoot.textContent, words: ['Open in 3D', 'Section'] },
  'dashboard card': { file: 'fn/dashboard-card.js', make(h) { kinds['windowlit-quick-card'] = House; location.pathname = '/board/home'; location.hash = ''; const k = Object.assign(new kinds['windowlit-dashboard-card'](), { tag: 'windowlit-dashboard-card' }); k.setConfig({}); k.hass = h; body.appendChild(k); return k; }, text: (k) => k.shadowRoot.textContent, words: ['Lights', 'Everything is calm', 'Doors and windows'] },
  // The 3D card's own setter and texts, without the drawing: there is no graphics card here.
  '3D card': { file: 'windowlit-card.js', only: true, make(h) { const k = Object.assign(new El(), { tag: 'windowlit-card' }); Object.setPrototypeOf(k, kinds['windowlit-card'].prototype); k._config = {}; k._verOf = 1; k.attachShadow().innerHTML = '<button title="Settings">Settings</button>'; k.hass = h; return k; }, text: (k) => k.shadowRoot.textContent + k.shadowRoot.querySelector('button').getAttribute('title') + ' lang=' + k.getAttribute('lang'), words: ['Settings'] },
};
async function speaks(c, k, want, about = '') {
  const right = () => { const s = c.text(k); return c.words.every((w) => s.includes(w) && s.includes('«' + w + '»') === (want === 'sv')) && (want === 'sv' || !s.includes('«')) && (!/ lang=/.test(s) || s.endsWith('lang=' + want)); };
  await wait(30); for (let i = 0; i < 100 && !right(); i++) await wait(20);
  assert.ok(right(), `${about} wanted ${want}, shows: ${c.text(k).slice(-300)}`);
}
for (const [name, c] of Object.entries(CARDS)) {
  for (const own of ['auto', 'sv', 'en']) for (const ha of ['sv', 'en']) for (const screen of ['', 'sv', 'en']) {
    const want = screen || (own === 'auto' ? ha : own);
    test(`${name}: Windowlit ${own}, Home Assistant ${ha}, this screen ${screen || 'no choice'}: ${want}`, async () => {
      const p = fresh({ own, ha, screen, only: c.only }); await p.load('fn/quick-card.js'); await ticks(3); await p.load(c.file);   // Windowlit loads the quick card on every page
      const k = c.make(p.hass()); await speaks(c, k, want);
      k.hass = p.hass(); await speaks(c, k, want, 'after the next change:'); assert.ok(p.packs() <= 1, 'the pack is fetched once');
    });
  }
  test(`${name}: a card file that is loaded later does not take the language away`, async () => {
    const p = fresh({ only: c.only }); await p.load(c.file); const k = c.make(p.hass()); await speaks(c, k, 'sv');
    const L = await p.lang(); L.loadLanguage(); await ticks(3); assert.equal(L.lang(p.hass()), 'sv'); await speaks(c, k, 'sv');
  });
}
for (const [name, c] of Object.entries(CARDS)) test(`${name}: Home Assistant says another language after the first drawing, and changes back`, async () => {
  const p = fresh({ ha: 'en', only: c.only }); await p.load(c.file); const k = c.make(p.hass()); await speaks(c, k, 'en');   // first the browser's language, then the one saved for the user
  for (const l of ['sv', 'en', 'sv']) { k.hass = p.hass(l); await wait(20); k.hass = p.hass(l); await speaks(c, k, l, 'changed to ' + l + ':'); }
  assert.equal(p.packs(), 1, 'the pack is fetched once');
});
test('the list of files did not come: the language is asked for again, and not given up', async () => {
  let there = false; const p = fresh({ info: () => there }), L = await p.lang(), h = p.hass();
  await L.loadLanguage(h); assert.equal(L.t(h, 'Close'), 'Close'); there = true; await L.loadLanguage(h); assert.equal(L.t(h, 'Close'), '«Close»');
});
