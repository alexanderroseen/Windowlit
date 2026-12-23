import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

/* The messages say that the card tries again by itself, and it does. */
globalThis.self = globalThis; globalThis.HTMLElement ||= class {}; globalThis.customElements ||= { get: () => null, define() {}, whenDefined: async () => {} };
globalThis.location ||= { search: '', hash: '', pathname: '/' }; globalThis.window ||= globalThis; globalThis.matchMedia ||= () => ({ matches: false, addEventListener() {} });
globalThis.document ||= { documentElement: { lang: 'en', getAttribute: () => null }, addEventListener() {}, createElement: () => ({ style: {}, setAttribute() {}, append() {}, getContext: () => null }), querySelector: () => null, querySelectorAll: () => [] };
const W = '../custom_components/windowlit/www/windowlit/', dir = new URL(W, import.meta.url);
const { tryAgain } = await import(W + 'fn/try-again.js').catch(() => ({}));

const quiet = async (f) => { const w = console.warn, e = console.error; console.warn = console.error = () => {}; try { return await f(); } finally { console.warn = w; console.error = e; } };
test('a file that cannot be fetched is asked for again under a new address, and it is said once', () => quiet(async () => {
  const asked = [], waited = []; let said = 0;
  const m = await tryAgain('a', async (x) => { asked.push(x); if (asked.length < 3) throw new TypeError('offline'); return 'here'; }, { say: () => said++, wait: async (ms) => waited.push(ms) });
  assert.equal(m, 'here'); assert.deepEqual(asked, ['', '#1', '#2']); assert.deepEqual(waited, [2e3, 5e3]); assert.equal(said, 1);
}));
test('a press gives up in the end, and the next press asks under a new address', () => quiet(async () => {
  let n = 0; await assert.rejects(tryAgain('b', async () => { n++; throw new Error('gone'); }, { wait: async () => {} })); assert.equal(n, 5);
  assert.equal(await tryAgain('b', async (x) => x), '#5');
}));
test('nobody is waiting any more: nothing is asked for', () => quiet(async () => {
  let n = 0, there = true; await assert.rejects(tryAgain('c', async () => { n++; throw 1; }, { forever: true, alive: () => there, wait: async () => { there = false; } })); assert.equal(n, 1);
}));

test('a feature whose file could not be fetched starts by itself later', () => quiet(async () => {
  const { Features } = await import(W + 'functions.js'), F = Object.assign(Object.create(Features.prototype), { failed: new Map(), error: new Set(), toFetch: new Set(), activeOnes: new Map(), loading: new Map(), card: { _scen: {} } });
  let works = false, applied = 0; F.active = (id) => !F.error.has(id); F.apply = async () => { applied++; await F._startUp('compass'); }; F._fetch = async () => { if (!works) throw new TypeError('offline'); return { default: {} }; };
  await F._startUp('compass'); assert.ok(F.error.has('compass')); assert.ok(F.toFetch.has('compass')); assert.ok(F._againT);
  works = true; await F._tryNow(); assert.equal(applied, 1); assert.ok(F.activeOnes.has('compass')); assert.equal(F.error.size, 0); F.haltAll();
  F.failed.clear(); F._fetch = async () => ({ default: { start() { throw new Error('broken'); } } }); await F._startUp('grid'); assert.ok(F.error.has('grid')); assert.ok(!F.toFetch.has('grid'), 'code that breaks is not started over and over');
}));
test('the demo home and the MQTT source are started again by themselves', () => quiet(async () => {
  const { readFile } = await import('node:fs/promises'), text = await readFile(new URL('windowlit-card.js', dir), 'utf8');
  for (const what of ['the demo source', 'the MQTT source']) assert.match(text, new RegExp(`Could not start ${what}\\. Trying again by itself\\.`));
  const at = text.indexOf('  _sourceStart() {'), end = text.indexOf('  async _source()'); assert.ok(at > 0 && end > at);
  const body = text.slice(at, end), K = new Function(`return class { ${body} }`)(), k = new K(), said = []; let run, starts = 0;
  Object.assign(k, { _config: { dataSource: 'mqtt' }, isConnected: true, _with: {}, _message: (x) => said.push(x), _mqttStart() { starts++; return Promise.resolve(); } });
  const T = globalThis.setTimeout; globalThis.setTimeout = (f, ms) => { run = [f, ms]; return 1; };
  try { k._sourceFailed('failed'); assert.equal(run[1], 15e3); run[0](); assert.equal(starts, 1); k._demoLoading = null; k._sourceFailed('failed'); assert.equal(run[1], 30e3); assert.equal(k._sourceTail(), '#2'); k._sourceHere(); assert.equal(said.at(-1), ''); assert.equal(k._sourceTail(), ''); }
  finally { globalThis.setTimeout = T; }
}));

test('nothing that the card tries again asks for the page to be reloaded', () => {
  const files = [...readdirSync(new URL('fn/', dir)).filter((f) => f.endsWith('.js')).map((f) => 'fn/' + f), 'windowlit-card.js', 'functions.js', 'twin.js'];
  const left = files.flatMap((f) => readFileSync(new URL(f, dir), 'utf8').split('\n').filter((l) => /(could not|cannot)[^"`]*reload the page/i.test(l)).map((l) => f + ': ' + l.match(/(could not|cannot)[^"`]*reload the page/i)[0]));
  assert.deepEqual(left.sort(), [   // both are code that breaks, not a file that is missing: starting it again gives the same error
    'fn/glb-view.js: cannot be saved in the browser and will disappear when you reload the page',   // a warning about something else
    'fn/mode-sheet.js: could not be loaded. Reload the page', 'fn/settings.js: Could not be loaded – reload the page', 'windowlit-card.js: Could not draw the house. Reload the page'].sort());
});
