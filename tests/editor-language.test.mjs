import test from 'node:test';
import assert from 'node:assert/strict';
import { home, kinds, body } from './dashboard-page.mjs';
// The editor of the quick card in Swedish: also the names that are only read out, which are put together with the name of the part.
const FN = '../custom_components/windowlit/www/windowlit/fn/';
const PACK = { Status: 'Läge', Layout: 'Utseende', Weather: 'Väder', 'Move {a} up': 'Flytta {a} upp', 'Move {a} down': 'Flytta {a} ned', 'Needs you': 'Behöver dig' };
globalThis.fetch = async () => ({ ok: true, json: async () => PACK }); globalThis.MutationObserver = class { observe() {} takeRecords() {} }; globalThis.CSS ??= { escape: (s) => s };
const text = Object.getPrototypeOf(Object.assign(document.createElement('b'), { textContent: 'x' }).firstChild); Object.defineProperty(text, 'nodeValue', { get() { return this.data; }, set(v) { this.data = v; } });
await import(FN + 'quick-editor.js'); const Editor = Object.values(kinds).find((K) => K.prototype._emit);
const connection = {}, hass = (language) => home({}, { language, locale: { language }, connection, callWS: async (m) => (/options$/.test(m.type) ? {} : /data_info$/.test(m.type) ? { version: '1', url: '/w/', files: { 'lang/sv.json': 1 } } : null) });
const wait = () => new Promise((r) => setTimeout(r, 20)), said = (e, sel) => e.shadowRoot.querySelectorAll(sel).map((b) => b.getAttribute('aria-label'));
function make() { const e = Object.assign(new Editor(), { tag: 'editor' }); e.setConfig({ type: 'custom:windowlit-quick-card' }); return e; }
const swedish = (e) => { assert.ok(said(e, '[data-up]').includes('Flytta Läge upp'), said(e, '[data-up]').join()); assert.ok(said(e, '[data-down]').includes('Flytta Väder ned')); assert.ok(said(e, '[data-askup]').includes('Flytta Behöver dig upp')); assert.ok(said(e, '[data-askdown]').includes('Flytta Behöver dig ned')); };

test('the arrows are read out in the language of the home, whether the home comes before or after the editor is put on the page', async () => {
  const a = make(); a.hass = hass('sv'); body.appendChild(a); await wait(); swedish(a);
  const b = make(); body.appendChild(b); b.hass = hass('sv'); await wait(); swedish(b);
});
test('and follow when the language is changed', async () => {
  const e = make(); body.appendChild(e); e.hass = hass('en'); await wait(); assert.ok(said(e, '[data-up]').includes('Move Status up')); e.hass = hass('sv'); await wait(); swedish(e);
  e.hass = hass('en'); await wait(); assert.ok(said(e, '[data-up]').includes('Move Status up'));
});
