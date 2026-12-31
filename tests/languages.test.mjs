import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
/* Which languages there are, and what each home reads: Swedish that comes with Windowlit, English that is built in, a language without a file,
   and a file somebody has put in the data area. The integration lists the files (data_area.py), and nothing else says which languages there are. */
const C = new URL('../custom_components/windowlit/', import.meta.url), WWW = new URL('www/windowlit/', C), read = (f) => fs.readFileSync(f, 'utf8');
const SV = [new URL('lang/sv.json', C), new URL('../../lang/sv.json', import.meta.url)].find((f) => fs.existsSync(f));   // in the published repository, and where it is written
const wait = (ms = 5) => new Promise((r) => setTimeout(r, ms));
globalThis.self ??= globalThis; globalThis.location ??= { href: 'https://ha.example.com/house/0' };
let screen = '', fetched = [], packs = {}; globalThis.localStorage = { getItem: (k) => (k === 'sg_hus_sprak' && screen ? screen : null), setItem() {}, removeItem() {} };
globalThis.fetch = async (u) => { fetched.push(String(u)); const f = /lang\/(\w+)\.json/.exec(u)[1]; return { ok: !!packs[f], json: async () => packs[f] }; };
/** A page of its own: ha is Home Assistant's language, own Windowlit's setting, files the languages the integration lists. */
let page = 0;
async function open({ ha = 'en', own = 'auto', files = {}, on = '' }) {
  screen = on; fetched = []; packs = files; const { registerHooks } = await import('node:module'), q = '?languages=' + ++page;
  const hooks = registerHooks({ resolve(s, c, next) { const r = next(s, c); return (c.parentURL || '').endsWith(q) && r.url.startsWith('file:') && !r.url.includes('?') ? { ...r, url: r.url + q } : r; } });
  const L = await import(new URL('fn/lang.js' + q, WWW)); hooks.deregister();
  const h = { language: ha, locale: { language: ha }, connection: {}, callWS: async (m) => (/options$/.test(m.type) ? { language: own } : { url: '/windowlit_data/key/', files: Object.fromEntries(Object.keys(files).map((c) => [`lang/${c}.json`, 7])) }) };
  await L.loadLanguage(h); await wait(); return { L, h, says: (s, v) => L.t(h, s, v), codes: () => L.languageChoices().map(([c]) => c) };
}
const sv = SV ? JSON.parse(read(SV)) : null;

test('the Swedish texts are there', () => { assert.ok(SV, 'lang/sv.json'); assert.ok(Object.keys(sv).length > 9000); });
test('one of something is said as one: what has two forms in English has two in Swedish, or a word that is the same for both', async () => {
  const p = await open({ ha: 'sv', files: { sv } }), two = [...read(new URL('fn/lang.js', WWW)).split('const PLURAL = ')[1].split('};')[0].matchAll(/"([^"]+)": \["/g)].map((m) => m[1]), SAME = /\brum\b|är hemma$|borta$/;
  assert.ok(two.length > 10); assert.deepEqual(two.filter((k) => typeof sv[k] === 'string' && !SAME.test(sv[k])), []);
  assert.equal(p.says('{n} sensors not responding', { n: 1 }), '1 sensor svarar inte'); assert.equal(p.says('{n} sensors not responding', { n: 3 }), '3 sensorer svarar inte');
});
test('a Swedish home reads Swedish, and the file is fetched once', async () => {
  const p = await open({ ha: 'sv', files: { sv } });
  assert.equal(p.says('Settings'), 'Inställningar'); assert.equal(p.says('{n} lights', { n: 1 }), '1 lampa'); assert.equal(p.L.lang(p.h), 'sv');
  await p.L.loadLanguage(p.h); assert.deepEqual(fetched, ['https://ha.example.com/windowlit_data/key/lang/sv.json?v=7']);
});
test('an English home fetches no language file, and can choose Swedish', async () => {
  const p = await open({ files: { sv } }); await p.L.loadLanguage(p.h);
  assert.equal(p.says('Settings'), 'Settings'); assert.deepEqual(fetched, []);
  const D = await import(new URL('fn/datadir.js?languages=' + page, WWW)); await D.info(p.h);   // the 3D card asks for its house here
  assert.deepEqual(p.L.languageChoices(), [['en', 'English'], ['sv', 'Svenska']]); assert.deepEqual(fetched, []);
});
test('a language without a file: English texts, no request, and it is not offered', async () => {
  const p = await open({ ha: 'fr', files: { sv } });
  assert.equal(p.says('Settings'), 'Settings'); assert.deepEqual(fetched, []); assert.deepEqual(p.codes(), ['en', 'sv']);
});
test('a choice whose file is gone is no choice: the home decides again', async () => {
  for (const c of [{ on: 'de' }, { own: 'de' }]) {
    const p = await open({ ha: 'sv', files: { sv }, ...c });
    assert.equal(p.L.wanted(p.h), 'sv', JSON.stringify(c)); assert.equal(p.says('Settings'), 'Inställningar', JSON.stringify(c)); assert.deepEqual(p.codes(), ['en', 'sv']);
  }
});
test('a file somebody has put in the data area is a language like the others', async () => {
  const p = await open({ ha: 'en', on: 'de', files: { sv, de: { Settings: 'Einstellungen' } } });
  assert.equal(p.says('Settings'), 'Einstellungen'); assert.equal(p.says('Kitchen'), 'Kitchen'); assert.deepEqual(p.L.languageChoices(), [['en', 'English'], ['de', 'Deutsch'], ['sv', 'Svenska']]);
  assert.equal(fetched.length, 1);
});
test('names are sorted as in the language of the home', async () => {
  const names = ['Öster', 'Zon', 'Ärla', 'Åke', 'Anna'], sorted = async (o) => { const { L } = await open(o); return names.slice().sort(L.byName).join(' '); };
  assert.equal(await sorted({ ha: 'sv', files: { sv } }), 'Anna Zon Åke Ärla Öster');
  assert.equal(await sorted({ ha: 'en', files: { sv } }), 'Åke Anna Ärla Öster Zon');
  assert.equal(await sorted({ ha: 'de', files: { sv } }), 'Åke Anna Ärla Öster Zon', 'German order, also without German texts');
  assert.equal(await sorted({ ha: 'en', on: 'sv', files: { sv } }), 'Anna Zon Åke Ärla Öster', 'the language chosen on the screen');
  const { L } = await open({ ha: 'sv', files: { sv } }); assert.deepEqual(['Lampa 10', 'Lampa 2'].sort(L.byNumber), ['Lampa 2', 'Lampa 10']);
  L.setLanguage('en'); assert.equal(names.slice().sort(L.byName).at(-1), 'Zon', 'at once when the language is changed'); L.setLanguage('');
});
test('no list has a language of its own', () => {
  const files = ['fn', 'fn/system', 'plants'].flatMap((d) => fs.readdirSync(new URL(d + '/', WWW)).filter((f) => f.endsWith('.js')).map((f) => d + '/' + f)), bad = [];
  for (const f of files) for (const m of read(new URL(f, WWW)).matchAll(/([\w.()\[\]]+)\.localeCompare\(([^;]{0,60})|new Intl\.Collator\(/g)) {
    if (f === 'fn/lang.js' || (m[1] && !/["'`](?:\w\w|\w\w-\w\w)["'`]|sgLoc|undefined|[nN]ame|label|title|text\)|\[1\]/.test(m[0].split('||')[0]))) continue;   // ids and kinds are not read by anybody
    bad.push(`${f}: ${m[0]}`);
  }
  assert.deepEqual(bad, [], 'use byName or byNumber in fn/lang.js');
});
test('which languages there are is written in one place', () => {
  assert.doesNotMatch(read(new URL('fn/settings.js', WWW)), /"sv"\s*,\s*"/); assert.doesNotMatch(read(new URL('fn/lang.js', WWW)).split('export function displayLanguage')[1].split('\n').slice(0, 3).join(), /"sv"/);
  for (const f of ['options.py', 'config_flow.py']) assert.doesNotMatch(read(new URL(f, C)), /LANGUAGES\b/);
  for (const f of ['strings.json', 'translations/en.json', 'translations/sv.json']) assert.deepEqual(Object.keys(JSON.parse(read(new URL(f, C))).selector.language.options), ['auto'], f);
});
