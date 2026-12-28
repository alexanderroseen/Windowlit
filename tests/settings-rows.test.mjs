/* Settings: a part that is folded away says in its row what is chosen, and stays open while somebody works in it. */
import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL('http://localhost/'); globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} };
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const FN = '../custom_components/windowlit/www/windowlit/fn/', { foldRow } = await import(FN + 'fold-row.js'), { themeHtml } = await import(FN + 'theme-choice.js'), { SystemList } = await import(FN + 'system-list.js');
const summary = (html) => /<summary>(.*?)<\/summary>/s.exec(html)[1].replace(/<svg.*?<\/svg>/gs, '').replace(/<[^>]+>/g, '|').replace(/\|+/g, '|');

test('a row is closed until it is opened, and remembers it', () => {
  assert.doesNotMatch(foldRow(new Set(), 'a', 'A', 'b', 'c'), / open/); assert.match(foldRow(new Set(['a']), 'a', 'A', 'b', 'c'), /data-grp="a" open/);
  assert.doesNotMatch(foldRow(undefined, 'a', 'A', '', 'c'), / open|<small>/);
});
test('the colours say which theme is chosen, by day and in the evening', () => {
  const at = { look: 'graphite', mode: 'dark', admin: true, home: 'graphite', screen: '' };
  assert.equal(summary(themeHtml(at)), '|Colours|Graphite|');
  assert.equal(summary(themeHtml({ ...at, evening: { look: 'focus', when: 'sun', from: '18:00', to: '07:00' } })), '|Colours|Graphite, Focus in the evening|');
});
test('each system says how it stands, and one that waits for an answer stands out', () => {
  const modes = { a: 'ja', b: 'no', c: 'fresh', d: 'fresh', e: 'requiresHA', f: 'fresh' }, part = { role: 'r', nameLabel: 'Part', why: 'x', items: [{ e: 'sensor.x', on: true }] };
  const L = { MODULES: Object.keys(modes).map((id) => ({ id, icon: 'home', nameLabel: id.toUpperCase(), desc: '' })), modeKey: (k, s, id) => modes[id], choices: (h, M, f) => ({ parts: f?.parts || [], sources: [] }) };
  const l = new SystemList({ _hass: { states: {} }, _data: {}, _fn: { admin: true, sysLib: L, sys: { modules: {} } } }, { isOpen: new Set(['sys-c']) });
  l.el = { innerHTML: '' }; l.findings = { c: { parts: [part] }, f: { parts: [], error: true } }; l.draw();
  const rows = l.el.innerHTML.split('<details').slice(1);
  assert.deepEqual(rows.map((r) => summary(r).split('|').filter(Boolean)), [['A', 'Shown'], ['B', 'Not here'], ['C', 'Found: check it'], ['D', 'Nothing found'], ['E', 'Requires Home Assistant'], ['F', 'Not connected yet']]);
  assert.deepEqual(rows.map((r) => /class="sysny"/.test(r)), [false, false, true, false, false, false]);
  assert.deepEqual(rows.map((r) => /^[^>]* open>/.test(r)), [false, false, true, false, false, false]);
});
test('the screensaver comes first, and each of its rows says how much is shown', async () => {
  const { panel } = await import(FN + 'idle-choice.js'), draw = async (saved) => { const el = { innerHTML: '', addEventListener() {}, querySelector: () => null }; await panel({ k: { isAdmin: () => true, _hass: { states: {} }, _config: {}, _readOut: async () => saved }, isOpen: new Set(), slopeDir(id, title, inner, now = '') { return foldRow(this.isOpen, id, title, now, inner); } }, el); return el.innerHTML; };
  const row = (html, name) => summary(html.split('<details').find((x) => x.includes(`<span>${name}</span>`))), html = await draw({}), [, on, all] = /\|(\d+) of (\d+) shown\|/.exec(row(html, 'Clock and date'));
  assert.equal(+all, 4); assert.equal(row(await draw({ vila_vecka: true, vila_flaggdag: false, vila_advent: false, vila_dygn: false }), 'Clock and date'), '|Clock and date|1 of 4 shown|'); assert.ok(+on <= 4);
  assert.match(row(html, 'Where the information comes from'), /Automatic/); assert.ok(html.indexOf('The screensaver') < html.indexOf('Clock and date'));
  const settings = await (await import('node:fs/promises')).readFile(new URL(FN + 'settings.js', import.meta.url), 'utf8'), idle = settings.slice(settings.indexOf('  idleTab() {')); assert.ok(idle.indexOf('invy') < idle.indexOf('displayChoice()'), 'what the 3D card does on a wall tablet comes after');
});
