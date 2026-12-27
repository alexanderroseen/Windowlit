import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

globalThis.self = globalThis;
const {UI_CSS} = await import('../custom_components/windowlit/www/windowlit/fn/ui/ui.js');

function luminance(rgb) {
  return rgb.reduce((sum, channel, index) => {
    const s = channel / 255;
    return sum + [0.2126,0.7152,0.0722][index] * (s < 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4);
  }, 0);
}

// The text sits on a soft shading instead of a box: every stop that carries text must be dark enough on its own over pure white.
// That the text stays inside those stops is measured in the browser (luft-dag, luft-ljus: 4.5:1 or better over sunlit snow).
test('dim idle text keeps AA contrast even over a white scene', async () => {
  const {readFile} = await import('node:fs/promises');
  const source = name => readFile(new URL(`../custom_components/windowlit/www/windowlit/fn/${name}`, import.meta.url),'utf8');
  const dim = UI_CSS.match(/--sg-vila-dampad:#([a-f0-9]{6})/);
  assert.ok(dim);
  const text = dim[1].match(/../g).map(pair => parseInt(pair,16));
  const css = await source('idle-info.js') + await source('idle-row.js');
  const stops = [...css.matchAll(/--sg-vila-(toning|toning-mitt|bas1|bas2),rgba\(([^)]+)\)/g)];
  assert.deepEqual([...new Set(stops.map(stop => stop[1]))].sort(),['bas1','bas2','toning','toning-mitt']);
  for (const [, name, value] of stops) {
    const color = value.split(',').map(Number), alpha = color.pop();
    const background = color.map(channel => channel * alpha + 255 * (1 - alpha));
    assert.ok((luminance(text) + 0.05) / (luminance(background) + 0.05) >= 4.5,name);
  }
});

// Keyboard and screen reader paths. A tiny stand-in for the DOM: attributes, listeners and who has focus.
const web = '../custom_components/windowlit/www/windowlit/';
const page = {active: null};
class El {
  constructor(tagName = 'BUTTON', o = {}) {
    Object.assign(this, {tagName, isConnected: true, dataset: {}, style: {}, tabIndex: 0, shown: true, attrs: new Map(), on: new Map(), kids: [], classList: {add(){}, remove(){}, toggle(){}, contains(){ return false; }}}, o);
  }
  setAttribute(k, v) { this.attrs.set(k, String(v)); }
  getAttribute(k) { return this.attrs.has(k) ? this.attrs.get(k) : null; }
  removeAttribute(k) { this.attrs.delete(k); }
  hasAttribute(k) { return this.attrs.has(k); }
  addEventListener(k, fn) { this.on.set(k, [...(this.on.get(k) || []), fn]); }
  fire(type, o = {}) {
    const ev = {type, target: this, prevented: false, preventDefault() { this.prevented = this.defaultPrevented = true; }, stopPropagation() {}, ...o};
    for (const fn of this.on.get(type) || []) fn(ev);
    return ev;
  }
  closest() { return null; }
  getClientRects() { return this.shown ? [1] : []; }
  contains(x) { return x === this || this.kids.some(k => k.contains(x)); }
  querySelectorAll() { return this.kids; }
  querySelector() { return this.kids[0] || null; }
  focus() { page.active = this; }
}

test('focus goes back to the opener, or to the next thing that can take it', async () => {
  const {focusBack, canFocus} = await import(web + 'fn/quick-morph.js');
  const opener = new El(), canvas = new El('CANVAS');
  assert.equal(focusBack(opener, canvas), opener);
  for (const gone of [{isConnected: false}, {disabled: true}, {shown: false}]) assert.equal(focusBack(new El('BUTTON', gone), null, canvas), canvas);
  assert.equal(page.active, canvas);
  assert.equal(canFocus(new El('polygon')), true);   // SVG has no offsetParent
});

test('Escape belongs to text fields and lists, not to sliders and checkboxes', async () => {
  const {ownsEscape} = await import(web + 'fn/quick-morph.js');
  for (const type of ['text', 'number', 'search', '']) assert.equal(ownsEscape({tagName: 'INPUT', type}), true, type);
  for (const type of ['range', 'checkbox', 'radio']) assert.equal(ownsEscape({tagName: 'INPUT', type}), false, type);
  assert.equal(ownsEscape({tagName: 'SELECT'}), true);
  assert.equal(ownsEscape({tagName: 'BUTTON'}), false);
});

test('Tab stays inside a modal sheet in both directions', async () => {
  const {trapTab} = await import(web + 'fn/quick-morph.js');
  const first = new El(), middle = new El(), hidden = new El('BUTTON', {shown: false}), skipped = new El('BUTTON', {tabIndex: -1}), last = new El();
  const sheet = new El('DIV', {kids: [first, middle, hidden, last, skipped]});
  const press = (from, shiftKey = false) => { const ev = {key: 'Tab', shiftKey, preventDefault() { this.stopped = true; }}; page.active = from; return trapTab(sheet, ev, from) && ev.stopped; };
  assert.ok(press(last)); assert.equal(page.active, first);
  assert.ok(press(first, true)); assert.equal(page.active, last);
  assert.ok(press(null)); assert.equal(page.active, first);
  assert.equal(press(middle), false);
});

test('a blocked button keeps its focus and says that it is blocked', async () => {
  const {block, blocked} = await import(web + 'fn/quick-morph.js');
  const b = new El();
  block(b, true, true);
  assert.deepEqual([blocked(b), b.disabled, b.getAttribute('aria-busy')], [true, undefined, 'true']);
  block(b, false);
  assert.deepEqual([blocked(b), b.getAttribute('aria-disabled'), b.getAttribute('aria-busy')], [false, null, null]);
});

test('a lamp is dimmed with the keyboard, and the value that is read aloud follows', async () => {
  const {bind, tile} = await import(web + 'fn/quick-lamp-sheet.js');
  const h = {states: {'light.a': {state: 'on', attributes: {friendly_name: 'Lamp', brightness: 128, supported_color_modes: ['brightness']}}}};
  assert.match(tile(h, 'light.a', ''), /role="slider"[^>]*aria-valuenow="50" aria-valuetext="50 %"/);
  const parts = {'.lb-f': new El('SPAN'), small: new El('SMALL'), '.lb-p': new El('SPAN')};
  const el = new El('DIV', {dataset: {e: 'light.a'}, parentElement: new El('LI')});
  el.querySelector = sel => parts[sel]; el.setAttribute('data-dim', 'light.a'); el.setAttribute('aria-valuenow', 50);
  const calls = [];
  bind({querySelectorAll: () => [el]}, () => h, {toggle: (e, want) => calls.push(['toggle', want]), dim: (e, p) => calls.push(p), busy() {}});
  const press = key => { assert.equal(el.fire('keydown', {key}).prevented, true, key); return el.getAttribute('aria-valuetext'); };
  assert.equal(press('ArrowUp'), '60 %');
  assert.equal(parts.small.textContent, '60 %');
  assert.equal(press('PageDown'), '40 %');
  assert.equal(press('End'), '100 %');
  assert.equal(press('Home'), 'Off');
  assert.equal(press('ArrowRight'), '10 %');
  press('ArrowLeft');
  assert.equal(press('ArrowRight'), '10 %');   // the same level as last time is sent again after the lamp has been off
  assert.deepEqual(calls, [60, 40, 100, ['toggle', false], 10, ['toggle', false], 10]);
});

test('a room in the quick card is a button that says the room and its state', async () => {
  globalThis.HTMLElement ||= class {}; globalThis.window ||= globalThis; globalThis.customElements ||= {define() {}, get() {}};
  const {roomAria} = await import(web + 'fn/quick-card.js');
  assert.equal(roomAria({}, {nameLabel: 'Kitchen', turnedOn: true, active: true}), 'Kitchen, lit, motion');
  assert.equal(roomAria({}, {nameLabel: 'Hall', turnedOn: false}), 'Hall, off');
});

test('the drawing asks before Escape can close it, and Undo keeps its focus when nothing is left', async () => {
  const {default: designer} = await import(web + 'fn/drawer.js');
  const {blocked} = await import(web + 'fn/quick-morph.js');
  const dlg = new El('DIALOG'), status = new El('P');
  dlg.querySelector = sel => (sel === '.rtstatus' ? status : null);
  status.after = () => {};
  globalThis.document = {createElement: tag => (tag === 'dialog' ? dlg : new El(tag))};
  let closed = 0;
  const d = Object.assign(Object.create(designer), {k: {shadowRoot: {appendChild() {}}}, close() { closed++; }});
  d.buildDialog();
  assert.equal(dlg.fire('keydown', {key: 'Escape', target: new El()}).prevented, true);
  assert.equal(closed, 1);
  dlg.fire('keydown', {key: 'Escape', target: new El(), defaultPrevented: true});   // the canvas has already used it to finish the wall
  dlg.fire('keydown', {key: 'Escape', target: new El('SELECT')});
  assert.equal(closed, 1);
  const undo = new El(), redo = new El();
  d.dlg = {querySelectorAll: () => [], querySelector: sel => (sel.includes('undo') ? undo : redo)};
  Object.assign(d, {hist: [], forward: ['x']}); d.updTools();
  assert.deepEqual([blocked(undo), undo.disabled, blocked(redo)], [true, undefined, false]);
});

test('a wall can be drawn with the keyboard alone, and Escape ends it before it closes anything', async () => {
  const {default: designer} = await import(web + 'fn/drawer.js');
  const {normPlan} = await import(web + 'fn/planbuild.js');
  const said = [];
  const d = Object.assign(Object.create(designer), {plan: normPlan(null), storey: 0, tools: 'wall', mark: [0, 0], hist: [], forward: [], view: {s: 40, cx: 0, cz: 0},
    size: () => ({w: 800, h: 600, d: 1}), draw() {}, drawSide() {}, after() {}, krPoint: () => false, ul: () => null, modeKey(text) { said.push(text); }, dlg: {querySelector: () => null}});
  const press = (key, o = {}) => { const ev = {key, stopped: false, preventDefault() { this.defaultPrevented = true; }, stopPropagation() { this.stopped = true; }, ...o}; d.tangent(ev); return ev; };
  press('Enter'); for (let i = 0; i < 3; i++) press('ArrowRight', {shiftKey: true}); press('ArrowRight');
  assert.match(said.at(-1), /Cursor: x 3[.,]1.*from the previous point/);
  press('Enter');
  assert.equal(d.plan.wallList.length, 1);
  assert.deepEqual(d.plan.wallList[0].b, [3.1, 0]);
  const esc = press('Escape');
  assert.deepEqual([esc.defaultPrevented, esc.stopped, d.chain], [true, true, null]);
  assert.equal(press('Escape').stopped, false);
});

test('text, edges and focus keep AA contrast in both themes', async () => {
  const {THEMES, PRIMITIVE} = await import(web + 'fn/design2.js');
  const parse = value => { const c = String(value).replace(/@([a-z0-9-]+)/g, (_, n) => PRIMITIVE[n]).trim();
    return c[0] === '#' ? [...c.slice(1).match(/../g).map(x => parseInt(x, 16)), 1] : c.match(/[\d.]+/g).map(Number); };
  const over = (top, under) => [0, 1, 2].map(i => top[i] * top[3] + under[i] * (1 - top[3]));
  const ratio = (a, b) => { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  assert.ok(ratio([119, 119, 119], [255, 255, 255]) < 4.5);   // the measure itself can fail
  let pairs = 0;
  for (const [name, own] of Object.entries(THEMES)) {
    const theme = {...THEMES.isDark, ...own}, c = key => parse(theme[key]);
    for (const surface of ['yta', 'yta-panel', 'yta-rad', 'kontroll', 'yta-1', 'yta-2', 'yta-3', 'bakgrund']) for (const picture of [[255, 255, 255], [0, 0, 0]]) {
      const base = over(c(surface), picture), check = (key, min, bg = base) => { pairs++; const r = ratio(over(c(key), bg), bg); assert.ok(r >= min, `${name}: ${key} on ${surface} ${r.toFixed(2)}`); };
      for (const key of ['text', 'text-2', 'text-3', 'text-gra', 'varning', 'ljus-text']) check(key, 4.5);
      for (const key of ['kant', 'fokus', 'aktiv', 'tand-kant', 'fara-kant']) check(key, 3);
      check('text', 4.5, over([...c('tand').slice(0, 3), 0.28], base));   // the lamp row, filled to its level
    }
    for (const [text, bg] of [['aktiv-text', 'aktiv'], ['handling-text', 'handling'], ['fara-text', 'fara-yta']]) assert.ok(ratio(c(text).slice(0, 3), c(bg).slice(0, 3)) >= 4.5, `${name}: ${text}`);
  }
  assert.ok(pairs > 500);
});

test('a row of choices that is hidden is not seen: Move had an empty ring under the picture for a child and a babysitter', async () => {
  const at = (f) => new URL('../custom_components/windowlit/www/windowlit/' + f, import.meta.url), text = (f) => readFileSync(at(f), 'utf8'), move = text('fn/move-mode.js'), ui = text('fn/ui/ui.js');
  const X = /const X = (["'`])(.*?)\1/.exec(ui)[2], own = /className = "(plval [^"]*)"/.exec(move)[1].split(' ');   // the classes the row has, as it is made
  const css = [...move.matchAll(/([^{};`]+)\{([^{}`]*)\}/g), ...ui.replaceAll('${X}', X).matchAll(/([^{};`]+)\{([^{}`]*)\}/g)];
  // Only rules for the row itself, wherever it stands. The one that asks for most decides, and the last of two alike.
  const shown = (hidden) => { let best = -1, says = 'block'; for (const [, sel, body] of css) { const d = /(?:^|;)\s*display:\s*([^;]+)/.exec(body); if (d) for (const one of sel.split(',')) { const m = /^(:host\(\[data-design="2"\]\)\s+)?((?:\.[\w-]+)+)(\[hidden\])?$/.exec(one.trim()); if (!m || !m[2].slice(1).split('.').every((c) => own.includes(c)) || (m[3] && !hidden)) continue; const n = (m[1] ? 2 : 0) + m[2].split('.').length - 1 + (m[3] ? 1 : 0); if (n >= best) { best = n; says = d[1].trim(); } } } return says; };
  assert.match(shown(false), /flex/, 'the row is seen when it is used'); assert.equal(shown(true), 'none');
});
