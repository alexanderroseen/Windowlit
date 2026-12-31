// Finds every choice in the code: the controls of the settings, the tools of Explore, the fields of the cards, and every place where something is kept.
// who-may.test.mjs compares it with the list in who-may-list.mjs.
import { readFileSync, readdirSync } from 'node:fs';
const W = new URL('../custom_components/windowlit/www/windowlit/', import.meta.url);
export const read = (f) => readFileSync(new URL(f, W), 'utf8').replace(/\r\n/g, '\n');
const all = (s, re) => [...s.matchAll(re)];
export const PANELS = ['settings', 'theme-choice', 'night-mode', 'light-mode', 'sign-choice', 'idle-choice', 'idle-board', 'quick-render', 'system-list', 'event-choice', 'person-picture-panel', 'screen-measure-list', 'layers', 'mode-sheet', 'dashboard-settings', 'idle-anywhere', 'screen-actions'];

/** The controls that a file draws, by the attribute that says which one it is. */
export function controls(text) {
  const out = new Set();
  for (const [, attrs] of all(text, /<(?:select|input|button)\b((?:\$\{(?:[^{}]|\{[^{}]*\})*\}|[^>$]|\$(?!\{))*)/g)) {
    const own = all(attrs, /(?<![\w-])(data-[a-z-]+|id|name)(?:="([^"$]*)(\$\{)?|(?=[\s>$]|$))/g).filter(([, n]) => !/^data-(key|m|e|i|n|p|kid)$/.test(n));
    const at = own.find(([, n]) => n.startsWith('data-')) || own[0]; if (at) out.add(at[1] + (at[2] ? '=' + at[2] : ''));
  }
  for (const [, id] of all(text, /\bbreaker\(this\.F\)|vxl\(`(data-[a-z]+)/g)) if (id) out.add(id);
  for (const [, act] of all(text, /(?:\bbutton\([^;]*?, "(up|downward|hide)",|dataset\.kact = "(restore)")/g)) if (act) out.add('act=' + act);
  if (/dataset\.kact = "restore"/.test(text)) out.add('act=restore'); if (/data-key="/.test(text)) out.add('data-key');
  return [...out].filter((x) => x !== 'id' && x !== 'id=sk-').sort();
}
const files = () => [...readdirSync(new URL('.', W)).filter((f) => f.endsWith('.js')), ...readdirSync(new URL('fn/', W), { recursive: true }).map((f) => 'fn/' + String(f).replaceAll('\\', '/')).filter((f) => f.endsWith('.js'))];
/** A name in the code to the text it stands for: a literal, a constant of the file, or one that is imported. */
function textOf(file, word, deep = 0) {
  const lit = /^["'`]([^"'`$]+)/.exec(word); if (lit) return lit[1]; const name = /^(?:\w+\.)?([A-Za-z_]\w*)$/.exec(word)?.[1]; if (!name || deep > 3) return null;
  const s = read(file), own = new RegExp(`(?:const|let|,)\\s*${name}\\s*=\\s*["'\`]([^"'\`$]+)["'\`](?!\\s*\\+)`).exec(s); if (own) return own[1];
  for (const [, names, from] of all(s, /import\s*\{([^}]*)\}\s*from\s*["']([^"']+)["']/g)) { const m = names.split(',').map((x) => x.trim().split(/\s+as\s+/)).find((x) => (x[1] || x[0]) === name); if (m) return textOf(new URL(from, new URL(file, W)).href.slice(W.href.length), m[0], deep + 1); }
  return null;
}
/** The second argument of a call, whatever stands in the first. */
function second(s, i) { for (let deep = 0; i < s.length; i++) { const c = s[i]; if ('([{'.includes(c)) deep++; else if (')]}'.includes(c)) { if (!deep--) return ''; } else if (c === ',' && !deep) return s.slice(i + 1, i + 80); } return ''; }
/** Where something is kept: { server: { key → files }, browser: { key → files } }. A name that is worked out while running stands as "file: word". */
export function kept() {
  const out = { server: {}, browser: {} }, put = (kind, f, word) => { const k = textOf(f, word) || `${f}: ${word}`; (out[kind][k] ||= new Set()).add(f); };
  for (const f of files()) { const s = read(f);
    for (const [, w] of all(s, /(?:\b_others|\b_writeTo|\.writeTo)\(\s*([\w.]+|"[^"]*"|'[^']*')/g)) put('server', f, w);
    if (/type\("write"\)/.test(s)) for (const [, w] of all(s, /export const \w+_KEY = ("sg_[^"]*")/g)) put('server', f, w);   // a file that asks the server itself, with its own key
    for (const m of all(s, /(?<!function )\breadAndWrite\(/g)) { const w = /^\s*([\w.]+|"[^"]*")/.exec(second(s, m.index + m[0].length)); if (w) put('server', f, w[1]); }
    for (const [, w] of all(s, /(?:localStorage\.setItem|\bls\.set)\(\s*([\w.]+(?:\(\))?|"[^"]*"|'[^']*'|`[^`]*`)/g)) put('browser', f, w);
  }
  return out;
}
