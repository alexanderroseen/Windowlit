/* The house planner: one row of steps, and the same things in the same place in each. What it does in a browser is in the assignment's own test. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
globalThis.self ??= globalThis; globalThis.location ??= { search: '' };
const base = new URL('../custom_components/windowlit/www/windowlit/fn/', import.meta.url), src = (n) => readFile(new URL(n, base), 'utf8');
const { greeneryMethods } = await import(new URL('drawer-green.js', base)), { bedMethods } = await import(new URL('drawer-borders.js', base));
const text = await src('drawer.js');

test('there is one row of steps, and no second row of tabs', async () => {
  assert.equal(text.split('role="tablist"').length - 1, 1);
  assert.deepEqual([...text.matchAll(/role="tab" id="(rtf-\w+)"/g)].map((m) => m[1]), ['rtf-rita', 'rtf-tak', 'rtf-tomt', 'rtf-rum']);
  for (const f of ['drawer-body.js', 'drawer-outdoor.js', 'drawer-roof.js']) assert.doesNotMatch(await src(f), /tablist/);
});
test('the drawing and the rooms both end with a foot whose last button saves', () => {
  const feet = [...text.matchAll(/<div class="rtfot">([\s\S]*?)<\/div>`/g)].map((m) => [...m[1].matchAll(/data-rt="(\w+)"/g)].map((x) => x[1]));
  assert.deepEqual(feet.map((f) => f.join()).sort(), ['finish,next,save', 'rumater,rumspara', 'save']);
});
test('messages have a line of their own with a fixed height', () => {
  assert.match(text, /\.rtmed\{flex:none;height:2\.8em/); assert.doesNotMatch(text, /\.rtstatus\{[^}]*min-height/);
});
test('the tools of the plot are put where the tools of the house are', async () => {
  const outdoor = await src('drawer-outdoor.js'), where = /outdoorTools\(\) \{\s*const rad = this\.dlg\.querySelector\("(\.\w+)"\)/.exec(outdoor);
  assert.ok(where, 'found'); assert.match(text, new RegExp(`class="${where[1].slice(1)}"[^>]*aria-label="Drawing tools"`));
});
test('everything that is used now and then is a folded row with a name', () => {
  const start = text.slice(text.indexOf('const start = `'), text.indexOf('p.innerHTML = `<div class="rtrita"')), group = start + text.slice(text.indexOf('<div class="rtgrupp">'), text.indexOf('<div class="rtfot">', text.indexOf('<div class="rtgrupp">')));
  const folds = [...group.matchAll(/<details class="rtlv[^"]*"\$\{this\.fold\("(\w+)"([^)]*)/g)].map((m) => m[1]);
  assert.deepEqual(folds, ['start', 'hela', 'vad', 'hus', 'van', 'grannskap', 'byggnader', 'mat', 'listor', 'andra', 'fil', 'hjalp']);
  for (const x of ['rekt', 'clear', 'vankopia', 'vanny', 'vanbort', 'export', 'import']) assert.match(group, new RegExp(`data-rt="${x}"`));
  for (const x of ['rtul', 'rtvf', 'rtdk', 'rtvi', 'rtkropp', 'rtmg-f', 'rthus-f', 'rtlistor']) assert.match(group, new RegExp(`class="${x}"`));
});
test('Remove on a fence, a tree and a height takes that one away', () => {
  const plan = { lines: [{ id: 'l1', sort: 'fence', p: [[0, 0], [1, 0]], h: 1 }, { id: 'l2', sort: 'hedge', p: [[0, 0], [1, 0]], h: 1 }], tree: [{ species: 'young', x: 1, z: 1, h: 3 }], height: [{ x: 1, z: 1, h: 0.5 }], beds: [{ id: 'b1', nameLabel: '', p: [[0, 0], [2, 0], [2, 2]], plants: [] }] };
  const said = [], me = Object.assign(Object.create({ ...greeneryMethods, ...bedMethods }), { plan, fold: () => '', greeneryHa: () => [], before() {}, outdoorNewItem() {}, notify: (t) => said.push(t) });
  const html = me.greeneryList(''), away = [...html.matchAll(/data-kr="([^"]*gbort[^"]*)"/g)].map((m) => m[1].split(':'));
  assert.equal(away.length, 4); assert.ok(away.every((a) => a[0] === 'outdoor'), 'the drawing only listens to outdoor:');
  assert.equal(me.greeneryClick(away[0][1], away[0][2]), true); assert.deepEqual(plan.lines.map((l) => l.id), ['l2']);
  me.greeneryClick(away[2][1], away[2][2]); me.greeneryClick(away[3][1], away[3][2]); assert.equal(plan.tree.length + plan.height.length, 0); assert.equal(said.length, 3);
  assert.match(me.bedList(''), /<details class="rthorn"/);
});
