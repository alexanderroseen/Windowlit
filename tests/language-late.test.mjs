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
