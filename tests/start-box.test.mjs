// The three promises: the same words in the box over the example home and first in README.md, and Why? and Time travel named before the rest.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const W = new URL('../custom_components/windowlit/www/windowlit/', import.meta.url), store = {};
globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
class El { constructor(tag) { this.tag = tag; this.kids = []; this.style = {}; this.on = {}; this.own = ''; } set textContent(v) { for (const x of this.kids) if (x instanceof El) x.up = null; this.kids = v ? [v] : []; } get textContent() { return this.kids.map((x) => (x instanceof El ? x.textContent : x)).join(''); }
  append(...x) { for (const e of x) if (e instanceof El) e.up = this; this.kids.push(...x); } prepend(x) { x.up = this; this.kids.unshift(x); } get isConnected() { return this.tag === 'root' || !!this.up?.isConnected; } get firstElementChild() { return this.kids.find((x) => x instanceof El); } querySelector() { return this.x; } addEventListener(n, f) { this.on[n] = f; } }
globalThis.document = { createElement: (t) => new El(t) };
const { promises, PROMISES } = await import(W + 'fn/start-box.js'), readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
const LINE = 'This is an example home with made-up lights.', card = () => { const box = new El('root'), text = new El('span'); box.append(text); box.x = new El('button'); text.textContent = LINE; box.hidden = false; return { _with: box, _withT: LINE, text }; };

test('the README starts with the same three promises', () => {
  const list = [...readme.matchAll(/^- \*\*(\w+ your home\.)\*\*/gm)].map((m) => m[1]); assert.deepEqual(list, PROMISES.map((p) => p[0])); assert.deepEqual(list, ['See your home.', 'Understand your home.', 'Shape your home.']);
  const top = readme.slice(0, readme.indexOf('![')); assert.match(top, /why it came on[\s\S]*as it was yesterday[\s\S]*door is open/); assert.match(PROMISES[1][1], /Why\?[\s\S]*Time travel/);
});
test('the box has the promises and then how to begin; the next message replaces it all', () => {
  const k = card(); assert.equal(promises(k, LINE), true); assert.ok(k.text.textContent.startsWith('See your home. ')); assert.ok(k.text.textContent.endsWith(LINE)); assert.equal(k.text.kids[0].kids.length, 3);
  k.text.textContent = 'Tap a plant'; assert.equal(k.text.textContent, 'Tap a plant'); k._with.x.on.click(); assert.equal(store.sg_start_box, undefined, 'closing another message is not to have read it');
});
test('on a phone each promise is one line, so the house is seen under the box', () => {
  const k = card(); k._with.getBoundingClientRect = () => ({ width: 388 }); promises(k, LINE); const l = k.text.kids[0].kids.map((x) => x.textContent); assert.deepEqual(l, PROMISES.map((p) => p[0] + ' ' + p[2])); assert.ok(l.every((t) => t.length < 46), l.join());
  const w = card(); w._with.getBoundingClientRect = () => ({ width: 613 }); promises(w, LINE); assert.ok(w.text.textContent.includes(PROMISES[1][1]));
});
test('nothing is added when the card says something else or the box is closed, and not again when it has been read', () => {
  const k = card(); k._withT = 'Loading'; assert.equal(promises(k, LINE), false); const h = card(); h._with.hidden = true; assert.equal(promises(h, LINE), false);
  const r = card(); promises(r, LINE); r._with.x.on.click(); assert.equal(store.sg_start_box, '1'); const n = card(); assert.equal(promises(n, LINE), false); assert.equal(n.text.textContent, LINE);
});
test('the card shows it only over the example home, and fetches it only then', () => {
  const s = readFileSync(new URL('windowlit-card.js', W), 'utf8'); assert.doesNotMatch(s, /^import .*start-box/m); assert.match(s, /if \(start\) import\("\.\/fn\/start-box\.js"\)/); assert.doesNotMatch(readFileSync(new URL('fn/motion.js', W), 'utf8'), /^import .*first-lights/m);
});
