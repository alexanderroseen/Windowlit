import test from 'node:test';
import assert from 'node:assert/strict';
// Windowlit's own language setting is answered after the first drawing. Each case needs its own copy of the module.
globalThis.self ??= globalThis; globalThis.localStorage ??= { getItem: () => null }; globalThis.location ??= { href: "http://home.example/" };
const PACKS = { sv: { Close: 'Stäng' }, de: { Close: 'Schließen' } };
globalThis.fetch = async (u) => ({ ok: true, json: async () => PACKS[/lang\/(\w+)\.json/.exec(String(u))[1]] });
let n = 0;
async function shown(own, ha) {
  const L = await import(`../custom_components/windowlit/www/windowlit/fn/lang.js?late=${n++}`);
  const h = { language: ha, locale: { language: ha }, connection: {}, callWS: async (m) => { await new Promise((r) => setTimeout(r, 5)); return /options/.test(m.type) ? { language: own } : { version: '1', url: '/w/', files: { 'lang/sv.json': 1, 'lang/de.json': 1 } }; } };
  const changed = await L.loadLanguage(h); return [L.t(h, 'Close'), changed];
}
for (const [own, ha, word] of [['auto', 'sv', 'Stäng'], ['auto', 'en', 'Close'], ['sv', 'sv', 'Stäng'], ['sv', 'en', 'Stäng'], ['en', 'sv', 'Close'], ['en', 'en', 'Close'], ['de', 'sv', 'Schließen']])
  test(`Windowlit says ${own}, Home Assistant ${ha}: ${word}`, async () => assert.equal((await shown(own, ha))[0], word));

/* The page's own texts. A translation that is an English text too must stay: "Lid" is "Lock" in Swedish, and "Lock" is "Lås". */
test('a text in the page is translated once, also when it is seen again', async () => {
  const L = await import(`../custom_components/windowlit/www/windowlit/fn/lang.js?once`), text = (s) => ({ nodeType: 3, nodeValue: s });
  PACKS.sv = { Close: 'Stäng', Lid: 'Lock', Lock: 'Lås' }; let seen; globalThis.MutationObserver = class { constructor(f) { seen = f; } observe() {} takeRecords() {} };
  const lid = text(' Lid '), lock = text('Lock'), attr = { title: 'Lid' }, el = { nodeType: 1, tagName: 'B', childNodes: [lid, lock], getAttribute: (a) => attr[a] ?? null, setAttribute: (a, s) => { attr[a] = s; } };
  const h = { language: 'sv', connection: {}, callWS: async (m) => (/options/.test(m.type) ? {} : { version: '1', url: '/w/', files: { 'lang/sv.json': 1 } }) };
  L.t(h, 'x'); await L.followLanguage(h, { nodeType: 11, childNodes: [el] });
  const now = () => [lid.nodeValue, lock.nodeValue, attr.title]; assert.deepEqual(now(), [' Lock ', 'Lås', 'Lock']);
  seen([{ type: 'childList', addedNodes: [el] }, { type: 'characterData', target: lid }, { type: 'attributes', target: el }]); assert.deepEqual(now(), [' Lock ', 'Lås', 'Lock']);
  lid.nodeValue = 'Close'; seen([{ type: 'characterData', target: lid }]); assert.equal(lid.nodeValue, 'Stäng', 'a new text is translated');
});
test('numbers have the decimal mark of the language', async () => {
  const L = await import(`../custom_components/windowlit/www/windowlit/fn/lang.js?mark`), { number } = await import('../custom_components/windowlit/www/windowlit/overview.js'), files = { version: '1', url: '/w/', files: { 'lang/sv.json': 1 } };
  assert.equal(number(1.25, 2), '1.25'); const h = { language: 'sv', connection: {}, callWS: async (m) => (/options/.test(m.type) ? {} : files) }; await L.loadLanguage(h);
  assert.equal(number(1.25, 2), '1,25'); assert.equal(number(-3, 1), '−3'); globalThis.sgD = '.'; globalThis.sgLoc = 'en-GB';
});

/* The rule for the double Wi-Fi/Zigbee choice looked for its English label, so in Swedish both were shown. Words in a style sheet are never translated. */
test('no style rule holds words that are translated', async () => {
  const { readdirSync, readFileSync } = await import('node:fs'), root = new URL('../custom_components/windowlit/www/windowlit/', import.meta.url);
  const wrong = readdirSync(root, { recursive: true }).filter((f) => f.endsWith('.js')).flatMap((f) => [...readFileSync(new URL(f.replaceAll('\\', '/'), root), 'utf8')
    .matchAll(/\[(?:aria-label|title)[~^*$|]?="[^"$]*"\][^`\n;'"]*\{|content:"[A-Za-z][^"]{2,}"/g)].map((m) => `${f}: ${m[0]}`));
  assert.deepEqual(wrong, []);
});

/* The clock of the screensaver while it loads was 15:20, and 15.20 when the pack had come, one on top of the other. */
test('a Swedish clock has its point before the language pack has come too', async () => {
  const L = await import(`../custom_components/windowlit/www/windowlit/fn/lang.js?clock`), at = new Date(2026, 11, 24, 15, 20);
  assert.equal(L.hhmm({ language: 'sv', locale: { language: 'sv', time_format: '24' } }, at), '15.20'); assert.equal(L.hhmm({ language: 'en', locale: { language: 'en', time_format: '24' } }, at), '15:20');
});
test('what is open is one whole sentence, not a sentence with the word "open" put into it', async () => {
  const { readFileSync } = await import('node:fs'), root = new URL('../custom_components/windowlit/www/windowlit/fn/', import.meta.url);
  for (const f of ['idle-row.js']) assert.match(readFileSync(new URL(f, root), 'utf8'), /"Open"\)? \? t\(h, "\{a\} is open"/, f);
});

for (const state of ['late', 'missing', 'closed', 'change']) test('drawing controls: ' + state, async () => {
  const L = await import('../custom_components/windowlit/www/windowlit/fn/lang.js?drawing=' + state);
  const h = { language: 'sv', connection: {}, callWS: async m => /options/.test(m.type) ? {} :
    { version: '1', url: '/w/', files: { 'lang/sv.json': 1, 'lang/de.json': 1 } } };
  globalThis.MutationObserver = class { observe() {} takeRecords() {} };
  const button = { nodeType: 3, nodeValue: 'Close' }, label = { title: 'Close', 'aria-label': 'Close' };
  const input = { nodeType: 1, tagName: 'INPUT', value: 'Close', selectionStart: 2, childNodes: [], getAttribute: () => null };
  const dlg = { nodeType: 1, tagName: 'DIALOG', childNodes: [button, input],
    getAttribute: a => label[a], setAttribute: (a, v) => { label[a] = v; } };
  const draft = { points: [[1,2]], selected: 3 }, root = { nodeType: 11, activeElement: input, childNodes: [dlg], draft };
  const old = globalThis.fetch;
  try {
    let finish, ready;
    const request = new Promise(resolve => { ready = resolve; });
    globalThis.fetch = () => new Promise(resolve => { finish = resolve; ready(); });
    let unblock;
    L.withLanguage(() => new Promise(resolve => { unblock = resolve; }));
    const wait = L.followLanguage(h, root); await request;
    assert.equal(button.nodeValue, 'Close'); input.value += ' 2'; draft.points.push([3,4]);
    if (state === 'closed') root.childNodes = [];
    finish({ ok: state !== 'missing', json: async () => ({ Close: 'Stäng' }) });
    await new Promise(resolve => setImmediate(resolve));
    const expected = state === 'missing' || state === 'closed' ? 'Close' : 'Stäng';
    assert.deepEqual([button.nodeValue, label.title, label['aria-label']], Array(3).fill(expected));
    if (state !== 'closed') assert.equal(L.t(h, 'Close'), expected);
    if (state === 'change') {
      globalThis.fetch = old;
      L.lang({ ...h, language: 'de' });
      await new Promise(resolve => setImmediate(resolve));
      assert.equal(button.nodeValue, 'Schließen');
      L.lang({ ...h, language: 'en' });
      assert.equal(button.nodeValue, 'Close');
    }
    unblock(); await wait;
    assert.equal(root.activeElement, input); assert.equal(input.value, 'Close 2'); assert.equal(input.selectionStart, 2);
    assert.deepEqual(root.draft, { points: [[1,2],[3,4]], selected: 3 });
    assert.equal(root.childNodes.length, state === 'closed' ? 0 : 1);
  } finally { globalThis.fetch = old; }
});
