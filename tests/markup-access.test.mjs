import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { DYN, literals, lineOf, tags } from './markup-reader.mjs';

// Reads the markup and the style rules of every panel and stops new faults against WCAG 2.1 AA that can be seen in the code:
// names, labels, roles with their states, headings, keyboard for everything that can be pressed, and 44 px targets.
// What it looks like, what a screen reader says and where the focus goes is not tried here: projekt/KONTO2-WCAG.md lists that.
const W = new URL('../custom_components/windowlit/www/windowlit/', import.meta.url);
const FILES = ['', 'fn/', 'fn/ui/', 'fn/system/', 'plants/'].flatMap((d) => readdirSync(new URL(d || '.', W)).filter((f) => f.endsWith('.js') && !/^(three|GLTF|pdf\.(worker\.)?min\.js$)/.test(f)).map((f) => d + f));

// Right today, but the reader cannot see it: the name or the state is set by a later line. Each is "file rule" and a piece of the tag.
const SET_LATER = [
  ['fn/panel.js name', 'sgark-hojd', 'height() writes the text and the name'], ['fn/panel.js name', 'sgark-x', 'openUp() names it after the panel'],
  ['fn/panel.js group', 'sgark-flikar', 'drawTabs() names it after the panel'],
  ['fn/goodnight.js name', 'data-gn="huskoll"', 'hidden until draw() writes how many are left'], ['fn/time.js name', 'tidfler', 'hidden until there is more to show'],
  ['fn/energy.js name', 'summary', 'the total is written by update()'], ['fn/light-level.js name', 'summary', 'hidden until there is something to tell'],
  ['fn/string-lights.js name', 'data-sling="choose"', 'the row after the markup gives each segment its length'],
  ['fn/image-mode.js name', 'class="blp', 'the variable aria holds the name'],
  ['fn/quick-card.js group', 'bekrafta', 'named after the question when there is one'], ['fn/quick-card.js dialog', 'class="ark"', '_drawSheet() names it before it is shown'],
  ['fn/quick-card.js state', 'data-sheet="toggle"', 'the text says Turn the room on or off'], ['fn/quick-room-list.js state', 'data-sheet="list"', 'opens a list; the name says how many are on'],
  ['fn/icons.js picture', 'class="…" viewBox', 'the variable a holds the name or aria-hidden'],
  ['fn/collapse.js name', 'createElement', 'assign() writes Show more or Show less and the row'], ['fn/mode-bar.js name', 'this.multi', 'limit() writes how many more rooms'],
  ['fn/drawer.js name', 'data-rt="toolchoose"', 'hidden until a tool is still on, and then the text says Done with doors or windows'],
  ['fn/walk.js name', 'sightline', 'hidden until a lamp is in view and names it'],
  ['fn/devices3d.js state', 'data-e="', 'opens information; the text says on or off'],
];
const PRESSABLE = new Set(['button', 'a', 'input', 'select', 'textarea', 'summary', 'label', 'option']);
const HOLDS = new Set(['details', 'dialog', 'form', 'ha-form', 'fieldset', 'article']);
const LETTER = /[\p{L}\p{N}\u0001]/u;
const has = (t, ...k) => k.some((x) => x in t.attr);

export function markupFaults(src) {
  const all = literals(src).flatMap((l) => (/<[a-z]/i.test(l.text) ? tags(l) : [])), out = [];
  const labelled = new Set(all.filter((t) => t.name === 'label' && t.attr.for).map((t) => t.attr.for));
  const press = new Set([...src.matchAll(/closest\((["'`])(.*?)\1\)/g)].flatMap((m) => [...m[2].matchAll(/\[(data-[\w-]+)/g)].map((x) => x[1])));
  for (const t of all) {
    const a = t.attr, fault = (rule) => out.push({ rule, line: lineOf(src, t.at), tag: `<${t.name}${t.raw}>`.replaceAll(DYN, '…').replace(/\s+/g, ' ') });
    const named = !!(a['aria-label'] || a['aria-labelledby']), gone = [t, ...t.up].some((u) => u.attr['aria-hidden'] === 'true');
    if (['button', 'a', 'summary'].includes(t.name) && t.closed && !named) {
      const letters = (s) => [...s].filter((c) => LETTER.test(c)).length;
      const silent = t.kids.filter((k) => k.attr['aria-hidden'] === 'true' && !k.up.some((u) => t.kids.includes(u) && u.attr['aria-hidden'] === 'true')).reduce((n, k) => n + letters(k.inner), 0);
      if (letters(t.inner) - silent <= 0 && !t.kids.some((k) => k.attr['aria-label'] || k.attr.alt)) fault('name');
    }
    if (['input', 'select', 'textarea'].includes(t.name) && !gone && !has(t, 'hidden') && a.type !== 'hidden' && !named && !t.up.some((u) => u.name === 'label') && !labelled.has(a.id) && !/^\s*id="[^"]*\u0001/.test(t.raw)) fault('label');
    if (t.name === 'img' && !('alt' in a)) fault('alt');
    if (t.name === 'svg' && !gone && !(a.role && named) && !/xmlns=/.test(t.raw) && !t.up.some((u) => ['button', 'a'].includes(u.name))) fault('picture');
    if (['canvas', 'video', 'iframe'].includes(t.name) && !gone && !named && !a.title) fault('picture');
    if (/dialog$/.test(a.role || t.name) && !named) fault('dialog');
    if (/^(tablist|radiogroup|group|region|menu|listbox)$/.test(a.role || '') && !named) fault('group');
    if (a.role === 'tab' && !has(t, 'aria-selected')) fault('state');
    if (/^(switch|radio|checkbox)$/.test(a.role || '') && t.name !== 'input' && !has(t, 'aria-checked')) fault('state');
    if (a.role === 'slider' && !has(t, 'aria-valuenow')) fault('state');
    if (t.name === 'button' && (a.class || '').includes(DYN) && /(^|[\s\u0001])(pa|val|vald|aktiv|selected|chosen)(?=$|[\s\u0001])/.test(a.class) && !has(t, 'aria-pressed', 'aria-selected', 'aria-checked', 'aria-current', 'aria-expanded')) fault('state');
    if (Number(a.tabindex) > 0) fault('keyboard');
    if (/^(button|link|switch|slider|tab|menuitem|radio|checkbox)$/.test(a.role || '') && !PRESSABLE.has(t.name) && !has(t, 'tabindex')) fault('keyboard');
    if (!PRESSABLE.has(t.name) && !HOLDS.has(t.name) && !gone && !has(t, 'tabindex') && Object.keys(a).some((k) => press.has(k) || /^on[a-z]+$/.test(k))
      && !t.kids.some((k) => PRESSABLE.has(k.name)) && !/\u0001/.test(t.inner)) fault('keyboard');
    if (t.name === 'th' && !a.scope) fault('heading');
    if (t.name === 'h4' && a['aria-level'] !== '3' && !all.some((x) => x.name === 'h3')) fault('heading');
  }
  return out;
}

// createElement("button") must get words or a name from the same variable.
export function madeFaults(src) {
  const out = [];
  for (const m of src.matchAll(/([\w.$]+)\s*=\s*(?:\([\w.$]+\s*=\s*)?document\.createElement\(["']button["']\)/g)) {
    const v = m[1].replace(/[$.]/g, '\\$&'), near = src.slice(m.index, m.index + 2500);
    if (!new RegExp(`(?<![\\w.])${v}(?:\\.(?:textContent|innerHTML)\\s*=|\\.append\\(|\\.setAttribute\\(["']aria-label)`).test(near)) out.push({ rule: 'name', line: lineOf(src, m.index), tag: m[0] });
  }
  return out;
}

const small = (b) => [...b.matchAll(/(?:^|[;\s])(min-height|max-height|height|min-width|width)\s*:\s*(\d*\.?\d+)(px|r?em)?(?=\s*(?:;|!|$))/g)]
  .filter(([, k, n, u]) => !(k === 'min-width' && Number(n) === 0) && n * (u?.endsWith('em') ? 16 : 1) < 44);
export function styleFaults(src, classes) {
  const out = [];
  for (const l of literals(src)) for (const m of l.text.matchAll(/([^{};]+)\{([^{}]*)\}/g)) {
    const fault = (rule) => out.push({ rule, line: lineOf(src, l.at[m.index]), tag: `${sel.replaceAll(DYN, '…')}{${m[2].slice(0, 80)}}` });
    const sel = m[1].replace(/\/\*[^]*?\*\//g, '').trim(), last = sel.split(',').map((s) => s.trim().split(/[\s>+~]+/).pop());
    const target = last.some((s) => !/::/.test(s) && (/^(button|select|summary)\b/.test(s) || /\[role=.?(tab|switch|button)/.test(s) || (!/^(svg|span|i|b|small)\b/.test(s) && [...s.matchAll(/\.([\w-]+)/g)].some((c) => classes.has(c[1])))));
    if (target && small(m[2]).length) fault('size');
    // A removed outline needs its own mark; a heading that only receives the focus when a panel opens needs none.
    if (/(?:^|[;\s])outline\s*:\s*(none|0)\b/.test(m[2]) && !last.every((s) => /^h2:focus$/.test(s)) && !/:focus-visible[^{]*\{[^}]*(stroke|outline|box-shadow)/.test(src)) fault('focus');
  }
  return out;
}

const SOURCE = Object.fromEntries(FILES.map((f) => [f, readFileSync(new URL(f, W), 'utf8')]));
// Classes that sit on buttons in the same file. A class name can mean something else in another file.
const buttonClasses = (src) => new Set(literals(src).flatMap((l) => tags(l)).filter((t) => t.name === 'button' && t.attr.class).flatMap((t) => t.attr.class.split(/[\s\u0001]+/)).filter(Boolean));
const show = (f, x) => `${f}:${x.line} ${x.rule}: ${x.tag.slice(0, 200)}`;

test('the reader sees faults: one sample per rule', () => {
  const rules = (s) => [...markupFaults(s), ...madeFaults(s)].map((x) => x.rule);
  for (const [rule, s] of [
    ['name', '`<button type="button">${icon("x")}</button>`'], ['name', '`<button><span aria-hidden="true">×</span></button>`'], ['name', '`<button>←</button>`'], ['name', 'const b = document.createElement("button"); b.className = "x";'],
    ['label', '`<input type="text">`'], ['label', '`<select>${x}</select>`'], ['alt', '`<img src="a">`'], ['picture', '`<svg><path/></svg>`'], ['dialog', '`<div role="dialog"></div>`'],
    ['group', '`<div role="tablist"></div>`'], ['state', '`<button role="tab">A</button>`'], ['state', '`<span role="switch" tabindex="0">A</span>`'], ['state', '`<button class="k${a ? " vald" : ""}">A</button>`'],
    ['keyboard', '`<div tabindex="2"></div>`'], ['keyboard', '`<g role="button" aria-label="a"></g>`'], ['keyboard', 'e.target.closest("[data-go]"); `<div data-go="1">Go</div>`'], ['heading', '`<h4>A</h4>`'],
  ]) assert.deepEqual(rules(s), [rule], s);
  for (const s of ['`<button aria-label="${n}">${icon("x")}</button>`', '`<button>${t(h, "Close")}</button>`', '`<label>${n}<input></label>`', '`<label for="a">A</label><input id="a">`', '`<button class="k${a ? " vald" : ""}" aria-pressed="${a}">A</button>`',
    '`${rows.map((r) => `<button ${r.on ? \'aria-label="On"\' : \'aria-label="Off"\'}>${icon("x")}</button>`).join("")}`', '/<button>/.test(x); // `<img>`']) assert.deepEqual(rules(s), [], s);
  const css = (s) => styleFaults(s, new Set(['k'])).map((x) => x.rule);
  assert.deepEqual(css('`.a button{min-height:36px}`'), ['size']); assert.deepEqual(css('`.k{height:2.5rem}`'), ['size']); assert.deepEqual(css('`button{min-height:0}`'), ['size']);
  assert.deepEqual(css('`.a button{min-height:44px;min-width:0}`'), []); assert.deepEqual(css('`.a button svg{width:20px}`'), []);
  assert.deepEqual(css('`.a:focus{outline:none}`'), ['focus']); assert.deepEqual(css('`.a:focus{outline:none}.a:focus-visible{outline:3px solid}`'), []);
});

test('the reader finds the same buttons and fields as a plain search', () => {
  let n = 0;
  for (const [f, src] of Object.entries(SOURCE)) {
    const plain = (src.match(/<(button|input|select|summary)\b/g) || []).length, read = literals(src).flatMap((l) => tags(l)).filter((t) => /^(button|input|select|summary)$/.test(t.name)).length;
    n += read; assert.ok(read >= plain * 0.9, `${f}: ${read} of ${plain} read`);
  }
  assert.ok(n > 800, `only ${n} read`);
});

test('every button, field, picture, dialog, group and tab has its name, label and state, and can be reached with the keyboard', () => {
  const used = new Set(), left = [];
  for (const [f, src] of Object.entries(SOURCE)) for (const x of [...markupFaults(src), ...madeFaults(src)]) {
    const i = SET_LATER.findIndex(([k, part]) => k === `${f} ${x.rule}` && x.tag.includes(part)); if (i >= 0) used.add(i); else left.push(show(f, x));
  }
  assert.deepEqual(left, []);
  assert.deepEqual(SET_LATER.filter((_, i) => !used.has(i)).map((x) => x.join(' · ')), [], 'an exception that is no longer needed must be removed');
});

test('no style rule makes a target smaller than 44 px or takes the focus mark away', () => {
  assert.deepEqual(Object.entries(SOURCE).flatMap(([f, src]) => styleFaults(src, buttonClasses(src)).map((x) => show(f, x))), []);
  // The base rules that every button without its own size leans on, one per shadow root.
  for (const [f, rule] of [['fn/style.js', /\n\s*button\{[^}]*min-height:44px;min-width:44px/], ['fn/quick-card.js', /\.ark button\{min-height:44px;min-width:44px/], ['fn/quick-editor.js', /\.rad button,\.knapp\{min-width:44px;min-height:44px/],
    ['plants/windowlit-plant-map.js', /button\.k\{[^}]*min-height:44px;min-width:44px/], ['windowlit-zigbee-map.js', /button\s*\{[^}]*min-height:\s*44px/], ['fn/adjust-card.js', /button\{[^}]*min-height:48px/]]) assert.match(SOURCE[f], rule, f);
});
