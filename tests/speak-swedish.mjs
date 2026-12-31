/* For the tests: the page in Swedish, with the texts that are sent out. Returns what a Home Assistant has to say for that. */
import { existsSync, readFileSync } from 'node:fs';
const SV = JSON.parse(readFileSync(['../custom_components/windowlit/lang/sv.json', '../../lang/sv.json'].map((f) => new URL(f, import.meta.url)).find((f) => existsSync(f))));   // in the published repository, and where it is written
export async function speakSwedish(www) {
  globalThis.fetch = async (u) => ({ ok: /lang\/sv\.json/.test(String(u)), json: async () => SV });
  const h = { states: {}, language: 'sv', locale: { language: 'sv' }, connected: true, config: { state: 'RUNNING' }, callWS: async (m) => (/data_info/.test(m.type) ? { url: '/d/', files: { 'lang/sv.json': 1 } } : {}) };
  const L = await import(new URL('fn/lang.js', www)); await L.loadLanguage(h); if (L.t(h, 'Back') !== 'Tillbaka') throw new Error('Swedish was not loaded'); return h;
}
