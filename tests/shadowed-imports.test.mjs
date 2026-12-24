import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

// A name that is imported and declared again inside the same module: the inner one is used without a word of warning. A module had a const
// with the name of the helper it was meant to call, and called itself until the browser gave up. Such a name is given another name.
const FLAG = '--expose-internals', SELF = fileURLToPath(import.meta.url), WEB = fileURLToPath(new URL('../custom_components/windowlit/www/windowlit/', import.meta.url));
// The ones there are, looked through one by one. "module name": why it is harmless. A new one is given another name instead of a line here.
const NUMBER = 'a number or a point in a calculation', TEXT = 'the text that is made safe or put in order; the function has no texts of its own', ITEM = 'one of a list, in a short function without texts', EVENT = 'what was pressed; the function has no texts of its own', VALUE = 'a value that is read, never called';
const HARMLESS = {
  'fn/all-ok-extra.js t': 'the label in a table of limits', 'fn/compass.js t': NUMBER, 'fn/devices3d.js linked': VALUE, 'fn/favorites.js t': EVENT, 'fn/home-status.js t': TEXT, 'fn/idle-bin.js t': TEXT, 'fn/idle-camera.js t': VALUE,
  'fn/idle-card.js t': 'the kind of touch, and the time of a drawing', 'fn/network-adapter-base.js t': TEXT, 'fn/network.js kl': 'a list of clients', 'fn/network.js icon': VALUE, 'fn/quick-card.js t': 'the hour, and the text of a receipt that is ready to show', 'fn/quick-card.js large': VALUE, 'fn/quick-card.js any': VALUE,
  'fn/sitter.js t': 'one of the televisions', 'fn/sk-plan.js t': 'the text of a label, measured', 'fn/text.js t': TEXT, 'fn/ui/nalar.js t': NUMBER, 'windowlit-card.js pointAt': VALUE, 'windowlit-card.js tr': 'what was hit in the picture, never called', 'windowlit-card.js read': VALUE,
  // These three are called, and are meant to be: the function stands beside the calls.
  'fn/home-templates-furniture.js disc': 'a disc of its own for the round table, and does not call the imported one', 'fn/walk.js say': 'the caller hands over how a name is said', 'windowlit-card.js assign': 'opens and closes one fold, and does not call the imported one',
};
const CALLED = ['fn/home-templates-furniture.js disc', 'fn/walk.js say', 'windowlit-card.js assign'];

const look = (dir) => { const r = spawnSync(process.execPath, [FLAG, SELF, dir], { encoding: 'utf8', maxBuffer: 1 << 26, env: { ...process.env, NODE_TEST_CONTEXT: '' } }); assert.equal(r.status, 0, r.stderr); return JSON.parse(r.stdout); };
const wrong = (list) => list.filter((x) => x.itself.length || !Object.hasOwn(HARMLESS, x.at) || (x.called.length && !CALLED.includes(x.at))).map((x) => `${x.at}: declared again on line ${x.lines}${x.itself.length ? ', and calls itself on line ' + x.itself : x.called.length ? ', and called on line ' + x.called : ''}`);

if (!process.execArgv.includes(FLAG)) {
  test('no imported name is declared again in the same module', () => {
    const list = look(WEB); assert.deepEqual(wrong(list), [], 'give the inner one another name');
    assert.deepEqual([...Object.keys(HARMLESS), ...CALLED].filter((k) => !list.some((x) => x.at === k)), [], 'no longer there: take the line away');
  });
  test('the look finds the ways a name can be declared again, and leaves the rest alone', () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'shadowed-'));
    try {
      const put = (f, s) => writeFileSync(path.join(dir, f), 'import { cloth, icon as pic, t } from "./x.js";\n' + s);
      put('itself.js', 'function build() { const cloth = (w) => cloth(w, 2); return cloth(1); }'); put('named.js', 'const o = () => { function pic() { return pic(); } return pic; };');
      put('parameter.js', 'const f = ({ a: [t = 1] }) => t;'); put('loop.js', 'for (const t of []) t.x();'); put('caught.js', 'try { f(); } catch (t) { g(t); }'); put('called.js', 'const f = (t) => t("x");');
      put('fine.js', 'const f = (icon) => icon(1); const o = { t: 1, cloth() { return cloth(1); } }; export const say = () => t("x") + pic(1) + o.t;');
      const l = Object.fromEntries(look(dir).map((x) => [x.at, [x.called.length > 0, x.itself.length > 0]]));
      assert.deepEqual(l, { 'called.js t': [true, false], 'caught.js t': [false, false], 'itself.js cloth': [true, true], 'loop.js t': [false, false], 'named.js pic': [true, true], 'parameter.js t': [false, false] });
      assert.equal(wrong(look(dir)).length, 6);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
} else {
  const { parse } = createRequire(import.meta.url)('internal/deps/acorn/acorn/dist/acorn'), root = process.argv[2], out = [], files = [];
  const gather = (d) => { for (const f of readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name); if (f.isDirectory()) gather(p); else if (p.endsWith('.js') && !/three\.\w+\.min\.js$|GLTF\w+\.js$/.test(p)) files.push(p); } }; gather(root);
  const kids = (n) => Object.keys(n).filter((k) => k !== 'loc' && n[k] && typeof n[k] === 'object').flatMap((k) => (Array.isArray(n[k]) ? n[k] : [n[k]])).filter((x) => x && x.type);
  const walk = (n, f, up = []) => { f(n, up); for (const c of kids(n)) walk(c, f, [n, ...up]); };
  const names = (p) => (!p ? [] : p.type === 'Identifier' ? [p] : p.type === 'ObjectPattern' ? p.properties.flatMap((q) => names(q.value || q.argument)) : p.type === 'ArrayPattern' ? p.elements.flatMap(names) : p.type === 'AssignmentPattern' ? names(p.left) : p.type === 'RestElement' ? names(p.argument) : []);
  const isFunction = (n) => /Function/.test(n.type), isBlock = (n) => isFunction(n) || /^(BlockStatement|For\w*Statement|SwitchStatement|StaticBlock|Program)$/.test(n.type);
  const calls = (n, name) => { const l = []; if (n) walk(n, (c) => { if (c.type === 'CallExpression' && c.callee.type === 'Identifier' && c.callee.name === name) l.push(c.loc.start.line); }); return l; };
  for (const file of files) {
    const ast = parse(readFileSync(file, 'utf8'), { ecmaVersion: 'latest', sourceType: 'module', locations: true, allowHashBang: true }), found = new Map();
    const imported = new Set(ast.body.flatMap((s) => (s.type === 'ImportDeclaration' ? s.specifiers.map((x) => x.local.name) : []))); if (!imported.size) continue;
    walk(ast, (n, up) => {
      const own = [];   // [the name, where it holds, the function it is]
      if (n.type === 'VariableDeclaration') { const at = up.find(n.kind === 'var' ? (x) => isFunction(x) || x.type === 'Program' : isBlock); for (const d of n.declarations) for (const i of names(d.id)) own.push([i, at, d.id === i && d.init && isFunction(d.init) ? d.init : null]); }
      if (isFunction(n)) { for (const p of n.params) for (const i of names(p)) own.push([i, n, null]); if (n.id) own.push([n.id, n.type === 'FunctionDeclaration' ? up.find(isBlock) : n, n]); }
      if (/^Class/.test(n.type) && n.id) own.push([n.id, n.type === 'ClassDeclaration' ? up.find(isBlock) : n, null]);
      if (n.type === 'CatchClause') for (const i of names(n.param)) own.push([i, n, null]);
      for (const [i, scope, fn] of own) if (imported.has(i.name)) { const o = found.get(i.name) || { lines: [], called: [], itself: [] }; found.set(i.name, o); o.lines.push(i.loc.start.line); o.called.push(...calls(scope, i.name)); o.itself.push(...calls(fn, i.name)); }
    });
    for (const [name, o] of found) out.push({ at: `${path.relative(root, file).replaceAll('\\', '/')} ${name}`, ...o });
  }
  process.stdout.write(JSON.stringify(out));
}
