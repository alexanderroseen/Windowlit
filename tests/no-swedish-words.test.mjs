import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const W = new URL('../custom_components/windowlit/www/windowlit/', import.meta.url);
// Small words that a translation forgets most easily: between two values, or next to a value, in a text the user reads.
const WORD = /(?:^|[\s\u00a7>])(?:och|av|p\u00e5|i|\u00e4r|inte|eller|till|fr\u00e5n|ytor|sedan|kl|nu)(?=\s*\u00a7)/;
const files = ['windowlit-card.js', ...fs.readdirSync(new URL('fn/', W), { recursive: true }).filter((f) => f.endsWith('.js')).map((f) => 'fn/' + f.replace(/\\/g, '/'))];
export function leftovers(code) {
  const out = [];
  for (const line of code.split('\n')) for (const m of line.replace(/(^|\s)\/\/.*$/, '').matchAll(/`((?:[^`\\]|\\.){2,1500})`/g)) {
    const s = m[1].replace(/\$\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\}|\{[a-z]\}/g, '\u00a7').replace(/<[^>]*>/g, ' ');
    if (/[A-Za-z]{2,}|\u00a7\s\w+\s\u00a7/.test(s) && !/[;=*+]/.test(s) && WORD.test(s)) out.push(s.slice(0, 120));
  }
  return out;
}
test('the check finds a forgotten word', () => {
  assert.equal(leftovers('x = `${n} av ${m}`').length, 1); assert.equal(leftovers('x = `Lit i ${room}`').length, 1); assert.equal(leftovers('x = `${n} of ${m}`').length, 0);
});
test('no English sentence has a Swedish word left in it', () => {
  const all = files.flatMap((f) => leftovers(fs.readFileSync(new URL(f, W), 'utf8')).map((s) => f + ': ' + s));
  assert.deepEqual(all, []);
});

// Whole words that were found in English texts in December 2026: in a sentence, a label or a list.
const WHOLE = /(?:^|[^\p{L}\w-])(?:ytor|sidor|linjer|rabatter|punkter|byggnader|tillagd|vald|valda|valt|valts|kvar|delar|bilder|upp|mot|inne|ute|volym|entitet|antagen|antaget|skottade|vriden|vred|flyttade|sparat|sparad|ljusslinga|insynsskydd|mur|sten|matta|trappa|kant|norr|nordost|sydost|belysning|lampmodeller|uppdaterad|tomten|huset)(?![\p{L}\w-])/iu;
const ALLOWED = /idle-choice|editor\.js|parts\.js|field-names|lang|move-mode/;   // both languages side by side, old names in saved files, and headings that are cut
test('no Swedish label or word is left in what the card shows', () => {
  const found = [];
  for (const f of files.filter((n) => !ALLOWED.test(n))) for (const line of fs.readFileSync(new URL(f, W), 'utf8').split('\n')) {
    const code = line.replace(/(^|\s)\/\/.*$/, ''), texts = [...code.matchAll(/"([A-Z\u00c5\u00c4\u00d6][^"\\<>{}]{2,200})"/g)].map((m) => m[1]);
    for (const m of code.matchAll(/`((?:[^`\\]|\\.)*)`/g)) texts.push(...m[1].replace(/\$\{(?:[^{}]|\{(?:[^{}]|\{[^{}]*\})*\})*\}/g, '\u00a7').split(/<[^>]*>/).filter((s) => /\s/.test(s.trim()) || /^[A-Z]/.test(s)));
    for (const s of texts) if (!/[;|{}=]|_\u00a7/.test(s) && WHOLE.test(s)) found.push(f + ': ' + s.trim().slice(0, 100));
  }
  assert.deepEqual(found, []);
});
