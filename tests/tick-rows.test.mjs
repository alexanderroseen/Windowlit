import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
/* A tick box and its text are one row: the text stands beside the box and never under it, on a phone too. The sheets are read as they are and worked out for
   every place that has a box, with the narrow rules on. */
const root = new URL('../custom_components/windowlit/www/windowlit/', import.meta.url), read = (f) => readFileSync(new URL(f, root), 'utf8');
const BOX = /<label([^>]*)>\s*<input type="checkbox"/g;

const seen = {};
const rules = (file) => seen[file] ||= sheet(file);
const sheet = (file) => {
  const text = read(file).replace(/\/\*[\s\S]*?\*\//g, '').replace(/\$\{[^{}`]*\}/g, '').replace(/@(?:media|container|supports)[^{};`]*\{/g, ''), out = [];
  for (const m of text.matchAll(/([^{}`;]+)\{([^{}`]*)\}/g)) {
    const body = Object.fromEntries(m[2].split(';').map((d) => d.split(':')).filter((d) => d.length === 2).map(([k, v]) => [k.trim(), v.trim()]));
    if (['display', 'flex-direction', 'flex-wrap', 'flex-flow'].some((k) => k in body)) for (const s of m[1].replace(/^[\s\S]*<style>/, '').split(',')) out.push({ s: s.trim(), body });
  }
  return out;
};
/* One simple part of a selector against one element {tag, cls}; null = something this small reader does not know, which never counts as a hit. */
const part = (p, el) => {
  let rest = p, n = [0, 0];
  if (rest.includes(':ticks')) { if (el.tag !== 'label') return null; rest = rest.replace(':ticks', ''); n = [1, 1]; }
  const m = /^([a-z][\w-]*)?((?:\.[\w-]+)*)$/.exec(rest); if (!m || (m[1] && m[1] !== el.tag)) return null;
  const classes = m[2].split('.').filter(Boolean); if (!classes.every((c) => el.cls.includes(c))) return null;
  return [n[0] + classes.length, n[1] + (m[1] ? 1 : 0)];
};
const weight = (selector, chain) => {
  let host = 0, parts = selector.replace(':has(>input[type=checkbox])', ':ticks').replace(/\s*>\s*/g, ' > ').split(/\s+/); if (parts[0] === ':host') { host = 1; parts = parts.slice(1); } if (!parts.length) return null;
  let at = chain.length - 1; const w = part(parts.at(-1), chain[at]); if (!w) return null;
  for (let i = parts.length - 2; i >= 0; i--) {
    const direct = parts[i] === '>'; if (direct) i--; let hit = null;
    while (--at >= 0) { hit = part(parts[i], chain[at]); if (hit || direct) break; }
    if (!hit) return null; w[0] += hit[0]; w[1] += hit[1];
  }
  return (w[0] + host) * 100 + w[1];
};
const element = (t) => { const [tag, ...cls] = t.split('.'); return { tag, cls }; };
const worked = (sheets, path, own = '') => {
  const chain = path.split(' ').map(element), got = {}, by = {};
  for (const f of sheets) for (const { s, body } of rules(f)) { const w = weight(s, chain); if (w != null) for (const [k, v] of Object.entries(body)) if (w >= (by[k] ?? -1)) { by[k] = w; got[k] = v; } }
  for (const d of own.split(';')) { const [k, v] = d.split(':'); if (v) got[k.trim()] = v.trim(); }
  return got;
};
const beside = (g) => (g.display == null || g.display === 'inline' || g.display === 'block') || (/^(inline-)?flex$/.test(g.display) && !/column/.test(g['flex-direction'] || '') && !/^wrap/.test(g['flex-wrap'] || ''));

const DRAW = ['fn/drawer.js', 'fn/vector-import.js', 'fn/wall-suggest.js', 'fn/vacuum-map.js', 'fn/ui/ui.js'], SIDE = 'dialog.rtdlg div.rtpan div.rtrita div.rtsida', FURNISH = ['fn/furnish-module.js', 'fn/fine-tune.js'];
const PLACES = {
  'fn/drawer.js': [[DRAW, `${SIDE} details.rtlv fieldset label.rtrad`], [DRAW, 'dialog.rtdlg div.rtpan div.rtfot label.rtrad']],
  'fn/drawer-many.js': [[DRAW, `${SIDE} fieldset label.rtrad`]],
  'fn/underlay.js': [[DRAW, `${SIDE} fieldset label.rtrad`]],
  'fn/vector-import.js': [[DRAW, `${SIDE} fieldset.rtvi label.rtrad`]],
  'fn/wall-suggest.js': [[DRAW, `${SIDE} fieldset.rtvf label.rtrad`], [DRAW, `${SIDE} fieldset.rtvf div.rtvfl label.av`]],
  'fn/vacuum-map.js': [[DRAW, `${SIDE} fieldset.rtdk div.rtdkl label.av`]],
  'fn/measure-guide.js': [[DRAW, `${SIDE} details.rtlv fieldset.rtmg-f ul.rtmg li label`]],
  'fn/furnish-module.js': [[FURNISH, 'div.fmpanel fieldset label.rad']],
  'fn/item-season.js': [[FURNISH, 'div.fmpanel fieldset label.rad']],
  'fn/furniture-multi.js': [[FURNISH, 'div.fmpanel fieldset.fllista div label']],
  'fn/multi.js': [[['fn/fine-tune.js'], 'div fieldset.fllista div label']],
  'fn/photo.js': [[['fn/photo.js'], 'div.fotopanel label']],
  'fn/surfaces.js': [[['fn/surfaces.js'], 'div.ytpanel label']],
  'fn/walk.js': [[['fn/walk.js'], 'div.gatips div.gainst label']],
  'fn/sun-day.js': [[['fn/surfaces.js', 'fn/sun-day.js'], 'div.ytpanel div.sunday label']],
  'fn/lamp-view.js': [[['fn/lamp-view.js'], 'div.lv label.in']],
  'fn/extension.js': [[['fn/extension.js'], 'div fieldset div.sgext-ticks label']],
  'fn/camera-selection.js': [[[], 'label']],
  'fn/system-list.js': [[['fn/system-list.js'], 'div.syslista label.sysent']],
  'fn/plan-import.js': [[['fn/plan-paste.js', 'fn/plan-import.js'], 'dialog.ppruta label.ppmed'], [['fn/plan-paste.js', 'fn/plan-import.js'], 'dialog.ppruta label.ppguess']],
  'fn/plan-paste.js': [[['fn/plan-paste.js'], 'dialog.ppruta label.ppmed']],
  'fn/house-proposals-view.js': [[['fn/plan-paste.js', 'fn/house-proposals-view.js'], 'dialog.ppruta label.ppmed']],
  'fn/drawing-names-view.js': [[['fn/plan-paste.js', 'fn/drawing-names-view.js'], 'dialog.ppruta label.ppmed']],
  ...Object.fromEntries(['idle-board', 'idle-choice', 'night-mode', 'settings', 'sign-choice', 'theme-choice'].map((n) => [`fn/${n}.js`, [[['fn/style.js'], 'div.sgin fieldset label.fnrad'], [['fn/style.js', 'fn/dashboard-settings.js'], 'div.mer div.inst label.fnrad']]])),
};
/* The card's editor lets its rows wrap on purpose (a row can end with buttons): there the text has a width it may shrink to, so it goes under only on a screen narrower than any phone. */
const SHRINKS = ['fn/quick-editor.js'];

test('every place with a tick box is looked at', () => {
  const files = ['', 'fn/', 'fn/ui/'].flatMap((d) => readdirSync(new URL(d || '.', root)).filter((f) => /\.js$/.test(f) && !/\.min\.js$/.test(f)).map((f) => d + f));
  const with_ = files.filter((f) => [...read(f).matchAll(BOX)].length);
  assert.ok(with_.length > 20); assert.deepEqual(with_.filter((f) => !PLACES[f] && !SHRINKS.includes(f)), []);
  assert.match(read('fn/quick-editor.js'), /\.rad>span\{flex:1 1 7em\}/);
});
test('the text of a tick box stands beside the box, on a phone too', () => {
  const under = [];
  for (const [file, places] of Object.entries(PLACES)) for (const [sheets, path] of places) { const g = worked(sheets, path); if (!beside(g)) under.push(`${file}: ${path} ${JSON.stringify(g)}`); }
  assert.deepEqual(under, []);
});
test('what the drawing tool wraps on a phone is still its rows of buttons, and a label over a field stays over it', () => {
  assert.equal(worked(DRAW, `${SIDE} div.rtrad`)['flex-wrap'], 'wrap');
  assert.equal(worked(DRAW, `${SIDE} fieldset label`).display, 'grid');
  assert.equal(worked(FURNISH, 'div.fmpanel fieldset label')['flex-direction'], 'column');
});
