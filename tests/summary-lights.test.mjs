import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.location ??= { origin: 'https://example.test', href: 'https://example.test/' };
globalThis.self ??= globalThis;
globalThis.localStorage ??= { getItem: () => null, setItem() {} };
const { story: summary } = await import('../custom_components/windowlit/www/windowlit/fn/summary.js');
const story = (input) => summary({ ...input, includeLights: true });
const give = { tot: 2, responding: 2, read: 1, opened: 1, latest: 0 }, h = { language: 'en', states: {} };

test('a home whose lights answer is locked, closed and off', () => {
  assert.match(story({ poster: [], give, h }).sentence, /locked, closed and <em>off/);
});
test('without lights, or with a silent one, nothing is said to be off', () => {
  const s = story({ poster: [], give, lampsAnswer: false, h });
  assert.equal(s.sentence, 'Everything is locked and closed.');
  assert.doesNotMatch(story({ poster: [], lampsAnswer: false, h }).under, /no lights on/i);
});
test('lamps lit outside are told, and nothing is said to be off while they shine', () => {
  const s = story({ poster: [], give, out: 3, h });
  assert.equal(s.sentence, 'Everything is locked and closed.');
  assert.match(s.under, /^Off indoors · 3 outdoors/);
  const calm = story({ poster: [], out: 1, h }); assert.match(calm.under, /^Off indoors · 1 outdoors/); assert.doesNotMatch(calm.under, /no lights on/i);
  assert.match(story({ poster: [], give, lampsAnswer: false, out: 2, h }).under, /^2 outdoors/);
});
test('the lamps in the rooms and the ones outside stand beside each other', () => {
  const lit = { poster: [], give, isLit: [{ nameLabel: 'Kitchen', n: 2 }], lit: 2, h };
  assert.match(story({ ...lit, out: 14 }).under, /^2 lights on indoors · 14 outdoors · /);
  assert.doesNotMatch(story(lit).under, /outdoors/);
});

test('Control reserves both lines for security and attention, in English and Swedish', async () => {
  const { readFileSync, existsSync } = await import('node:fs');
  const { loadLanguage, lang } = await import('../custom_components/windowlit/www/windowlit/fn/lang.js');
  const { plain } = await import('../custom_components/windowlit/www/windowlit/fn/announce.js');
  const file = new URL('../../lang/sv.json', import.meta.url), old = globalThis.fetch;
  try {
    for (const language of existsSync(file) ? ['en', 'sv'] : ['en']) {
      const home = { ...h, language, connection: {}, callWS: async ({ type }) => type.includes('data_info')
        ? { url: '/d/', files: { 'lang/sv.json': 1 } } : { language: 'auto' } };
      if (language === 'sv') {
        globalThis.fetch = async () => ({ ok: true, json: async () => JSON.parse(readFileSync(file, 'utf8')) });
        await loadLanguage(home);
      }
      assert.equal(lang(home), language);
      const check = (args, expected) => {
        const input = { h: home, give, poster: [], ...args };
        const result = summary(input), title = plain(result.sentence);
        assert.ok(title.length <= 60, title);
        assert.match(title, expected);
        assert.deepEqual(summary({ ...input, isLit: [{ nameLabel: 'Kitchen' }], lit: 1, out: 2 }), result);
        assert.doesNotMatch(result.under, /Kitchen|light|outdoors|lampor|utomhus/i);
      };
      check({}, /locked and closed|låst och stängt/);
      check({ poster: [{ type: 'door', nameLabel: '<Hall>'.repeat(20) }] }, /… (stands open|står öppen|står öppet)/);
      check({ poster: [{ order: 5, text: 'Battery A' }] }, /battery|batteri/);
      check({ alarm: [{ type: 'Smoke', nameLabel: 'A'.repeat(90) }] }, /Smoke.*…/);
      // What is missing is said, and never that all is well.
      for (const args of [{ poster: null }, { give: null }, { give: { tot: 0, responding: 0 } }]) check(args, /not measured|mäts inte/);
      check({ give: { ...give, responding: 0 } }, /No sensor answers|Ingen sensor svarar/); check({ give: { ...give, responding: 1 } }, /sensors that answer|sensorerna som svarar/); check({ h: { ...home, connected: false } }, /No connection|Ingen kontakt|Ingen anslutning/);
      check({ hiddenOnes: [{ type: 'read' }] }, /Nothing|Inget/);
    }
  } finally { globalThis.fetch = old; }
});
