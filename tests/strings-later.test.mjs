import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
// The code of the plants' string lights is fetched when a home has a string or a panel for one is opened, never by every home at the start.
const W = new URL('../custom_components/windowlit/www/windowlit/', import.meta.url), read = (u) => readFileSync(u, 'utf8').replace(/^\s*\/\/.*$/gm, '');
function startFiles(first) {
  const seen = new Map(), go = (u) => {
    if (seen.has(u.pathname) || !/\.js$/.test(u.pathname)) return; const s = read(u); seen.set(u.pathname, s.length);
    for (const m of s.matchAll(/^\s*(?:import|export)\b[^;"'(]*?(?:from\s*)?["'](\.{1,2}\/[^"']+)["']/gm)) go(new URL(m[1], u));
  };
  go(new URL(first, W)); return [...seen.keys()].map((p) => p.split('/windowlit/www/windowlit/')[1]);
}
test('the start does not fetch the string lights', () => {
  const files = startFiles('windowlit-card.js'); assert.ok(files.includes('fn/control.js') && files.length > 40, String(files.length)); assert.ok(!files.includes('fn/plant-strings.js'));
});

globalThis.self ??= globalThis;
const { StringStart } = await import(new URL('fn/string-start.js', W)).catch(() => ({})), { treeKey, STRING_KEY } = await import(new URL('fn/string-keys.js', W)).catch(() => ({}));
const tick = () => new Promise((r) => setTimeout(r, 5));
class El { constructor() { this.children = []; this.isConnected = true; this.textContent = ''; this.at = {}; } append(n) { this.children.push(n); } setAttribute(k, v) { this.at[k] = v; } removeAttribute(k) { delete this.at[k]; } }
globalThis.document = { createElement: () => new El() };
function home(saved, { fails = 0, wait = tick } = {}) {
  const log = { fetched: [], made: 0, calls: [], said: [] }; let notify, off = 0;
  const k = { _hass: { language: 'en' }, _message: (m) => log.said.push(m), _source: async () => ({ readOut: async (key) => (assert.equal(key, STRING_KEY), saved), follow: (key, fn) => { notify = fn; return () => { off++; notify = null; }; } }) };
  class PlantStrings { constructor(card, color) { assert.equal(card, k); assert.equal(color, 'color'); log.made++; this.needsRegistry = false; } start() { log.calls.push('start'); } dispose() { log.calls.push('dispose'); } rebuild() { log.calls.push('rebuild'); } move() {} update() { log.calls.push('update'); } frame() { log.calls.push('frame'); } panel(p, fixed) { const e = new El(); e.nameLabel = 'strings ' + fixed; p.append(e); } }
  const s = new StringStart(k, 'color', async (tail) => { log.fetched.push(tail); if (fails-- > 0) throw new Error('offline'); return { PlantStrings }; }, () => wait());
  return { s, log, k, remote: (v) => notify && notify(v), off: () => off };
}
test('a home without strings never fetches them, and every call is safe', async () => {
  const h = home({}); await h.s.start(); await tick(); h.s.update({}); h.s.frame(1); h.s.rebuild(); h.s.move();
  assert.deepEqual(h.log.fetched, []); assert.equal(h.s.needsRegistry, false); h.s.dispose(); assert.equal(h.off(), 1);
});
test('a home with a string gets it by itself, and the calls go on to it', async () => {
  const h = home({ 'plant:lilac': 'light.garden' }); const p = h.s.start(); await p; assert.equal(h.s.needsRegistry, true); await tick();
  assert.equal(h.log.fetched.length, 1); assert.equal(h.log.made, 1); h.s.update({}); h.s.frame(1); h.s.rebuild(); assert.deepEqual(h.log.calls, ['start', 'update', 'frame', 'rebuild']); h.s.dispose(); assert.ok(h.log.calls.includes('dispose'));
});
test('a string placed on another screen is fetched when it comes', async () => {
  const h = home({}); await h.s.start(); h.remote({ 'tree:1': 'light.garden' }); await tick(); assert.equal(h.log.made, 1); assert.equal(h.off(), 1);
});
test('the panel keeps its place while the code is fetched, and nothing is drawn in a panel that was closed', async () => {
  const h = home({}), panel = new El(), closed = new El(); await h.s.start(); h.s.panel(panel, 'tree:1'); panel.append('after'); h.s.panel(closed, 'tree:2'); closed.children[0].isConnected = false; await tick();
  assert.equal(panel.children[1], 'after'); assert.equal(panel.children[0].children[0].nameLabel, 'strings tree:1'); assert.equal(closed.children[0].children.length, 0); assert.equal(h.log.made, 1);
  h.s.panel(panel, 'tree:3'); assert.equal(panel.children[2].nameLabel, 'strings tree:3');
});
test('a lost connection is said in the panel and tried again by itself', async () => {
  let again; const held = new Promise((r) => { again = r; }), h = home({}, { fails: 1, wait: () => held }), panel = new El(); await h.s.start(); h.s.panel(panel, 'tree:1'); await Promise.resolve(); await new Promise((r) => setTimeout(r, 2));
  assert.match(panel.children[0].textContent, /Trying again by itself/); again(); for (let i = 0; i < 6; i++) await tick();
  assert.equal(panel.children[0].textContent, ''); assert.equal(panel.children[0].children.length, 1); assert.equal(h.log.fetched.length, 2); assert.match(h.log.fetched[1], /^#\d/);
});
test('nothing starts after the card is taken away', async () => {
  const h = home({ 'tree:1': 'light.garden' }); const p = h.s.start(); h.s.dispose(); await p; await tick(); assert.equal(h.log.made, 0);
  const g = home({ 'tree:1': 'light.garden' }); await g.s.start(); g.s.dispose(); await tick(); assert.equal(g.log.made, 0);
});
test('a tree that is in the plant list has one key', () => { assert.equal(treeKey({ n: 1 }), 'tree:1'); assert.equal(treeKey({ n: 1, plantItem: 'a' }), 'plant:a'); });
