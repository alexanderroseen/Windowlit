// The colour names live in one place (fn/design2.js). When the names were translated once and the styles were not, the whole card
// silently fell back to the old navy, cyan and yellow. These tests turn red when that happens again.
// CARD_ROOT points the same tests at another copy of the card.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync, existsSync} from 'node:fs';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {join, relative} from 'node:path';

const ROOT = process.env.CARD_ROOT || fileURLToPath(new URL('../custom_components/windowlit/www/windowlit', import.meta.url));
globalThis.self ??= globalThis;
const load = file => import(pathToFileURL(join(ROOT, file)).href);
const {DESIGN2_CSS, tokensJson} = await load('fn/design2.js');
const styleFile = ['fn/style.js', 'fn/stil.js'].find(file => existsSync(join(ROOT, file)));
const walk = dir => readdirSync(dir, {withFileTypes: true}).flatMap(entry => entry.isDirectory() ? walk(join(dir, entry.name)) : entry.name.endsWith('.js') ? [join(dir, entry.name)] : []);
const files = [...walk(join(ROOT, 'fn')), ...readdirSync(ROOT).filter(name => /^(sg-hus-3d|oversikt|windowlit-card|overview)\.js$/.test(name)).map(name => join(ROOT, name))]
  .map(path => ({name: relative(ROOT, path).replaceAll('\\', '/'), text: readFileSync(path, 'utf8')}));
const base = readFileSync(join(ROOT, styleFile), 'utf8');

// Names a style may read without the card setting them: each has a fallback in the same place and is there for card_mod.
const OPTIONAL = /^--sg-(vila|himmel|wx)-/;

test('no style reads a colour name that nobody sets', () => {
  const set = new Set([...DESIGN2_CSS.matchAll(/(--sg-[\w-]+)\s*:/g)].map(match => match[1]));
  for (const {text} of files) {
    for (const match of text.matchAll(/(?<!var\(\s*)(--sg-[\w-]+)\s*:/g)) set.add(match[1]);
    for (const match of text.matchAll(/setProperty\(\s*["'`](--sg-[\w-]+)/g)) set.add(match[1]);
  }
  const missing = [];
  for (const {name, text} of files) for (const match of text.matchAll(/var\(\s*(--sg-[\w-]+)(?!\$\{|[\w-])/g)) {
    if (match[0].endsWith('-') || set.has(match[1]) || OPTIONAL.test(match[1])) continue;
    missing.push(`${name}:${text.slice(0, match.index).split('\n').length} ${match[1]}`);
  }
  assert.deepEqual(missing, []);
});

test('the design sets every colour the older look has, so none of the old colours shine through', () => {
  const block = selector => { const start = DESIGN2_CSS.indexOf(selector + '{'); assert.ok(start >= 0, selector); return DESIGN2_CSS.slice(start, DESIGN2_CSS.indexOf('}', start)); };
  const all = new Set([...block(':host([data-design="2"])').matchAll(/(--sg-[\w-]+)\s*:/g)].map(match => match[1]));
  const bright = new Set([...block(':host([data-design="2"][data-tema=bright])').matchAll(/(--sg-[\w-]+)\s*:/g)].map(match => match[1]));
  const colours = text => [...text.matchAll(/(--sg-[\w-]+):(#[0-9a-f]{3,8}|rgba?\()/gi)].map(match => match[1]);
  const split = base.indexOf(':host([data-tema=bright])');
  assert.ok(split > 0);
  const end = base.indexOf('--sg-schema:light');
  assert.ok(colours(base.slice(0, split)).length > 20);
  assert.deepEqual(colours(base.slice(0, split)).filter(name => !all.has(name)), []);
  assert.deepEqual(colours(base.slice(split, end)).filter(name => !bright.has(name)), []);
});

// ---------- contrast, WCAG 2.1 AA ----------
const rgba = value => {
  const hex = /^#([0-9a-f]{6})$/i.exec(value);
  if (hex) return [...hex[1].match(/../g).map(pair => parseInt(pair, 16)), 1];
  const parts = value.match(/[\d.]+/g).map(Number);
  return [parts[0], parts[1], parts[2], parts[3] ?? 1];
};
const over = (front, back) => [0, 1, 2].map(i => front[i] * front[3] + back[i] * (1 - front[3])).concat(1);
const light = colour => colour.slice(0, 3).map(c => (c /= 255) <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4).reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0);
const contrast = (a, b) => { const [x, y] = [light(a), light(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

test('text has 4.5:1 and icons, edges and focus have 3:1 in every theme', () => {
  const surfaces = ['bakgrund', 'yta', 'yta-panel', 'yta-rad', 'kontroll', 'yta-1', 'yta-2', 'yta-3'];
  const pairs = [
    ...['text', 'text-2', 'text-3', 'text-gra', 'varning', 'info', 'ok', 'ljus-text'].map(name => [name, surfaces, 4.5]),
    ['aktiv-text', ['aktiv'], 4.5], ['handling-text', ['handling'], 4.5], ['fara-text', ['fara-yta'], 4.5], ['ljus-ink', ['ljus-pa'], 4.5],
    ...['kant', 'kant-yta', 'fokus', 'aktiv', 'varning', 'tand-kant'].map(name => [name, ['bakgrund', 'yta-panel', 'yta-rad', 'kontroll'], 3]),
    ['fokus-inre', ['fokus'], 3], ['fara-kant', ['yta-panel'], 3],
  ];
  const low = [];
  for (const [theme, tokens] of Object.entries(tokensJson().theme)) for (const [front, backs, least] of pairs) for (const back of backs) {
    for (const name of [front, back]) assert.ok(tokens[name], `${theme}: ${name} is missing`);
    const under = over(rgba(tokens[back]), rgba(tokens.bakgrund)), ratio = contrast(over(rgba(tokens[front]), under), under);
    if (ratio < least) low.push(`${theme}: ${front} on ${back} ${ratio.toFixed(2)}`);
  }
  assert.deepEqual(low, []);
});

// ---------- navy, cyan and yellow ----------
const family = value => {
  const [r, g, b] = rgba(value).map(c => c / 255), max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  if (d < 0.05) return '';
  const hue = 60 * (max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4), strength = d / (1 - Math.abs(max + min - 1));
  return hue >= 165 && hue < 200 && strength > 0.3 ? 'cyan' : hue >= 200 && hue < 262 && strength > 0.2 ? 'blue' : hue >= 36 && hue < 62 && strength > 0.75 ? 'yellow' : '';
};
test('styles take blue, cyan and yellow from the colour names only', () => {
  // Left on purpose, as they show something real or a measured scale: the weather and the sky, and the heat scale (from cold blue to warm red).
  const KEEP = {'fn/idle-sky.js': 1, 'fn/vilosky.js': 1, 'fn/idle-snow.js': 1, 'fn/vilosno.js': 1, 'fn/snabbvader.js': 1, 'fn/quick-weather.js': 1, 'fn/design2.js': 1};
  const left = [];
  for (const {name, text} of files) {
    if (KEEP[name]) continue;
    text.split('\n').forEach((line, index) => {
      if (name === styleFile && (/^\s*--sg-/.test(line) || /\.ovskala/.test(line))) return;   // the older look and the heat scale
      if (/^\.sgln-for \./.test(line)) return;   // the key to the light levels, same colours as the floors in the house
      for (const match of line.matchAll(/(?:color|background|border[\w-]*|outline|shadow|fill|stroke)\s*:[^;{}"`]*?(#[0-9a-f]{6}\b|rgba?\([\d., ]+\))/gi)) {
        if (/--sg-(wx|vila|himmel)-/.test(match[0])) continue;
        if (match[1].startsWith('rgba') && Math.max(...rgba(match[1]).slice(0, 3)) < 12) continue;   // black in practice
        const found = family(match[1]);
        if (found) left.push(`${name}:${index + 1} ${found} ${match[1]}`);
      }
    });
  }
  assert.deepEqual(left, []);
});
