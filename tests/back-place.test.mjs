/* "Back" is the first button in the row at the top, in every view, and never lies loose in the picture: over the floors, the picture of a camera, Save or the buttons that move the view. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
globalThis.self ??= globalThis; globalThis.location ??= { search: '' };
const W = new URL('../custom_components/windowlit/www/windowlit/', import.meta.url), src = (f) => readFileSync(new URL(f, W), 'utf8');
class El {
  constructor(tag) { this.tag = tag; this.children = []; this.attrs = {}; this.dataset = {}; this.parentNode = null; this.className = ''; this.textContent = ''; this.on = {}; }
  set innerHTML(v) { this.html = v; this.children = /<span><\/span>$/.test(v) ? [new El('span')] : []; } get lastChild() { return this.children.at(-1); }
  setAttribute(k, v) { this.attrs[k] = v; } addEventListener(n, f) { this.on[n] = f; }
  prepend(e) { e.parentNode?.children.splice(e.parentNode.children.indexOf(e), 1); this.children.unshift(e); e.parentNode = this; } append(e) { this.children.push(e); e.parentNode = this; }
}
globalThis.document ??= {}; document.createElement = (t) => new El(t);
const { returnTo } = await import(new URL('fn/back.js', W));

function house() {
  const row = new El('div'), menu = new El('button'), tbk = new El('button'), frame = new El('div'), root = new El('root'); row.append(menu); frame.append(tbk); tbk.className = 'tbk';
  root.querySelector = (q) => ({ '.ram>.topp': row, '.tbk': tbk })[q] || null; return { k: { shadowRoot: root, _config: {} }, row, menu, tbk, root };
}
test('both ways back are first in the row at the top, with a name, and only one is seen at a time', () => {
  const { k, row, menu, tbk, root } = house(); returnTo(k); returnTo(k);
  assert.deepEqual(row.children.map((e) => e.className || 'menu'), ['tillbaka', 'tbk', 'menu']); assert.equal(row.children.at(-1), menu);
  for (const b of [tbk, k._skBack]) { assert.ok(b.attrs['aria-label'].length > 6); assert.ok(b.lastChild.textContent); }
  const css = root.children.map((e) => e.textContent).join(''); assert.match(css, /:has\(>\.tbk:not\(\[hidden\]\)\)>\.tillbaka\{display:none\}/); assert.match(css, /min-width:44px;min-height:44px/); assert.match(css, /\.inred>\.ram>\.topp>\.tillbaka,[^{]*\{display:none\}/, 'nobody leaves with a thing in the hand'); assert.doesNotMatch(css, /position:(absolute|fixed);(?!width:1px)/);
});
test('nothing places it in the picture any longer', () => {
  assert.doesNotMatch(src('fn/touch-camera.js'), /_skBack|backPlace/); assert.doesNotMatch(src('fn/back.js'), /bottom:|right:/);
  assert.doesNotMatch(src('fn/style.js'), /\.tbk\{[^}]*(position|bottom|top|left)/);
});
test('it leaves the house also when a panel is open, and stays when somebody wants to keep editing', async () => {
  const { k } = house(); returnTo(k); let gone = 0, closed = 0, ok = true; globalThis.history = { length: 3, back: () => gone++ };
  k._sheet = { v: {}, close: async () => { closed++; return ok; } }; await k._skBack.on.click(); assert.deepEqual([closed, gone], [1, 1]);
  ok = false; await k._skBack.on.click(); assert.deepEqual([closed, gone], [2, 1]); k._sheet.v = null; await k._skBack.on.click(); assert.deepEqual([closed, gone], [2, 2]);
});
