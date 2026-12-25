import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

// Buttons and fields that do nothing. When a name is changed where a button is drawn but not where it is listened for, nothing breaks: the button is
// just dead. This reads every module, follows the values from the lists and helpers they are drawn from, and compares what is drawn with what is
// listened for: data attributes, form fields, elements that are looked for, Windowlit's own events, and words that are taken out of a text.
// A module also counts as listening for what a module next to it draws (one imports the other), and the card listens for everybody.
// Below the reader every control that was found dead is pressed. Known limits: a value that is only known when it runs is not judged.
const FLAG = '--expose-internals', SELF = fileURLToPath(import.meta.url), ROOT = new URL('../custom_components/windowlit/www/windowlit/', import.meta.url);
const ANY = '\u0001', HOLE = '\u0002', HOST = 'windowlit-card.js', SKIP = /three\.\w+\.min\.js$|GLTF|home-templates|Shader|Pass\.js|field-names|garden-plants/;
const camel = (s) => s.replace(/-([a-z])/g, (_, c) => c.toUpperCase());

// Right as it is, but the reader cannot see it. One that is no longer needed must be taken away.
const KNOWN = {
  'looks for fn/lamps3d.js data-act=lmnr': 'the line picks the heading for lmnr before it comes to this selector',
  'looks for fn/move-mode.js .sgpanel': 'an older name of the sheet, next to .sgark which is the one in use; it can never match and does no harm',
};

// ---- the reader: what a module draws, and what it listens for
function readModules(parse, sources) {
  const kids = (n) => Object.keys(n).filter((k) => !/^(up|scope|f)$/.test(k)).flatMap((k) => n[k]).filter((x) => x && x.type);
  const isFn = (n) => /Function/.test(n.type), prop = (n) => (n.computed ? (n.property.type === 'Literal' ? n.property.value : null) : n.property.name);
  const text = (n) => (n.type === 'TemplateElement' ? n.value.cooked ?? '' : n.type === 'Literal' && typeof n.value === 'string' ? n.value : null);
  const find = (n) => { for (let s = n.scope; s; s = s.up) if (s.m.has(n.name)) return s.m.get(n.name); return []; };
  const bind = (p, scope, def, at = []) => {
    if (!p) return;
    if (p.type === 'Identifier') scope.m.set(p.name, [...(scope.m.get(p.name) || []), { ...def, at }]);
    else if (p.type === 'AssignmentPattern') { bind(p.left, scope, def, at); bind(p.left, scope, { expr: p.right }); }
    else if (p.type === 'ObjectPattern') p.properties.forEach((q) => bind(q.value || q.argument, scope, def, q.key ? [...at, q.key.name ?? String(q.key.value)] : at));
    else if (p.type === 'ArrayPattern') p.elements.forEach((q, i) => bind(q, scope, def, [...at, i]));
    else if (p.type === 'RestElement') bind(p.argument, scope, def, at);
  };
  const all = Object.entries(sources).map(([f, src]) => {
    const m = { f, nodes: [], methods: new Map(), links: new Set([f]) };
    (function go(n, up, scope) {
      n.up = up; n.f = f; m.nodes.push(n);
      const s = isFn(n) || /^(BlockStatement|For|Program|CatchClause|SwitchStatement)/.test(n.type) ? { up: scope, m: new Map() } : scope; n.scope = s;
      if (isFn(n)) { n.params.forEach((p, i) => bind(p, s, { param: n, i })); if (n.id) bind(n.id, n.type === 'FunctionDeclaration' ? scope : s, { fn: n }); }
      if (n.type === 'VariableDeclarator') { const loop = up.up; if (/^For(Of|In)/.test(loop.type) && loop.left === up) bind(n.id, s, { expr: loop.right }, loop.type === 'ForOfStatement' ? ['*'] : ['#key']); else bind(n.id, s, n.init ? { expr: n.init } : {}); }
      if (/^(Property|MethodDefinition|PropertyDefinition)$/.test(n.type) && !n.computed && n.value && isFn(n.value)) { const k = n.key.name ?? n.key.value; m.methods.set(k, [...(m.methods.get(k) || []), n.value]); }
      if (n.type === 'ImportDeclaration') n.specifiers.forEach((q) => q.imported && bind(q.local, s, { from: path.posix.join(path.posix.dirname(f), n.source.value), name: q.imported.name }));
      kids(n).forEach((c) => go(c, n, s));
    })(parse(src, { ecmaVersion: 'latest', sourceType: 'module', locations: true }), null, null);
    return m;
  });
  const byName = new Map(all.map((m) => [m.f, m]));
  const link = (a, b) => { if (byName.has(b)) { byName.get(a).links.add(b); byName.get(b).links.add(a); } };
  for (const m of all) for (const n of m.nodes) if (n.source) { let v = n.source; while (v.type === 'BinaryExpression') v = v.left; const s = v.value ?? v.quasis?.[0].value.cooked; if (typeof s === 'string') link(m.f, path.posix.join(path.posix.dirname(m.f), s)); }

  const out = [], memory = new Map(), open = new Set(), calls = new Map();
  const top = (f, name) => { const p = byName.get(f)?.nodes[0]; return p ? p.scope.m.get(name) || [] : []; };
  const passes = all.map((m) => {
    const fns = (c) => { if (isFn(c)) return [c]; if (c.type === 'Identifier') return find(c).flatMap((d) => (d.fn ? [d.fn] : d.expr && isFn(d.expr) && !d.at.length ? [d.expr] : [])); return c.type === 'MemberExpression' && c.object.type === 'ThisExpression' ? m.methods.get(prop(c)) || [] : []; };
    const returned = (fn) => { if (fn.body.type !== 'BlockStatement') return [fn.body]; const l = []; (function go(n) { if (n.type === 'ReturnStatement' && n.argument) l.push(n.argument); kids(n).forEach((c) => !isFn(c) && go(c)); })(fn.body); return l; };
    for (const n of m.nodes) {
      if (n.type === 'AssignmentExpression' && n.left.type === 'Identifier') find(n.left).push({ expr: n.right, at: [] });
      if (n.type !== 'CallExpression') continue;
      for (const fn of fns(n.callee)) calls.set(fn, [...(calls.get(fn) || []), (i) => n.arguments[i] && [n.arguments[i], []]]);
      if (n.callee.type === 'MemberExpression' && /^(map|flatMap|forEach|filter|some|every|find)$/.test(prop(n.callee)) && n.arguments[0]) for (const fn of fns(n.arguments[0])) calls.set(fn, [...(calls.get(fn) || []), (i) => (i === 0 ? [n.callee.object, ['*']] : null)]);
    }
    return () => {
    // the strings an expression can be; ANY stands for what is only known when it runs
    const values = (e, at = [], depth = 0) => {
      if (!e || depth > 10) return [ANY];
      const id = `${e.f}:${e.start}:${e.end}:${at.join('/')}`; if (memory.has(id)) return memory.get(id); if (open.has(id)) return []; open.add(id);
      const r = [...new Set(value(e, at, (x, q = at) => values(x, q, depth + 1)))].slice(0, 80); open.delete(id); memory.set(id, r); return r;
    };
    const value = (e, at, v) => {
      if (e.type === 'Literal') return at.length || e.value == null || typeof e.value === 'boolean' ? [] : [String(e.value)];
      if (e.type === 'TemplateLiteral' && !at.length) return e.expressions.reduce((acc, x, i) => { const l = v(x, []); return acc.flatMap((a) => (l.length ? l : ['']).map((b) => a + b + e.quasis[i + 1].value.cooked)).slice(0, 80); }, [e.quasis[0].value.cooked]);
      if (e.type === 'BinaryExpression' && e.operator === '+') { const b = v(e.right, []); return v(e.left, []).flatMap((x) => (b.length ? b : ['']).map((y) => x + y)); }
      if (e.type === 'ConditionalExpression') return [...v(e.consequent), ...v(e.alternate)];
      if (e.type === 'LogicalExpression') return [...(e.operator === '&&' ? [] : v(e.left)), ...v(e.right)];
      if (e.type === 'ArrayExpression' && at.length) return e.elements.filter((x, i) => x && (typeof at[0] !== 'number' || at[0] === i)).flatMap((x) => (x.type === 'SpreadElement' ? v(x.argument, ['*', ...at.slice(1)]) : v(x, at.slice(1))));
      if (e.type === 'ObjectExpression' && at.length) return e.properties.flatMap((q) => { if (q.type === 'SpreadElement') return v(q.argument); const k = q.computed ? null : q.key.name ?? String(q.key.value); if (at[0] === '#key' || (at[0] === '#pair' && at[1] === 0)) return k == null ? [ANY] : [k]; return at[0] === '#pair' ? v(q.value, at.slice(2)) : at[0] === '*' || k == null || k === String(at[0]) ? v(q.value, at.slice(1)) : []; });
      if (e.type === 'MemberExpression') return prop(e) === 'dataset' || e.object.type === 'ThisExpression' ? [ANY] : v(e.object, [prop(e) ?? '*', ...at]);
      if (e.type === 'Identifier') { const l = find(e).flatMap((d) => (d.from ? top(d.from, d.name) : [d])).flatMap((d) => { const q = [...d.at, ...at]; if (d.expr) return v(d.expr, q); if (!d.param) return [ANY]; const c = calls.get(d.param), more = /^(Property|MethodDefinition)$/.test(d.param.up?.type) ? [ANY] : []; return c ? more.concat(c.flatMap((arg) => { const a = arg(d.i); return a === null ? [ANY] : a ? v(a[0], [...a[1], ...q]) : []; })) : [ANY]; }); return l.length ? l : [ANY]; }
      if (e.type === 'CallExpression') {
        const c = e.callee, name = c.type === 'MemberExpression' ? prop(c) : c.name, a = e.arguments;
        if (c.object?.name === 'Object' && a[0] && /^(keys|entries|values)$/.test(name)) return v(a[0], [{ keys: '#key', entries: '#pair', values: '*' }[name], ...at.slice(1)]);
        if (/^(esc|String)$/.test(name) && a[0]) return v(a[0]);
        if (c.type === 'MemberExpression' && /^(filter|slice|sort|reverse|concat)$/.test(name)) return [...v(c.object), ...(name === 'concat' ? a.flatMap((x) => v(x)) : [])];
        if (c.type === 'MemberExpression' && /^(map|flatMap)$/.test(name) && a[0]) { const l = fns(a[0]).flatMap(returned); return l.length ? l.flatMap((x) => v(x, at.slice(1))) : [ANY]; }
        const l = fns(c); return l.length ? l.flatMap(returned).flatMap((x) => v(x)) : [ANY];
      }
      return [ANY];
    };
    // the data attribute an expression is read from
    const from = (e, d = 0) => {
      if (!e || d > 5) return [];
      if (e.type === 'ChainExpression') return from(e.expression, d); if (e.type === 'LogicalExpression') return [...from(e.left, d + 1), ...from(e.right, d + 1)];
      if (e.type === 'MemberExpression') { const o = e.object.type === 'ChainExpression' ? e.object.expression : e.object; if (e.computed) return o.type === 'CallExpression' || (o.type === 'Identifier' && !find(o).some((x) => x.at.length)) ? from(o, d + 1) : []; if (o.type === 'MemberExpression' && prop(o) === 'dataset') return [prop(e)]; return o.type === 'Identifier' && find(o).some((x) => x.expr?.type === 'MemberExpression' && prop(x.expr) === 'dataset' && !x.at.length) ? [prop(e)] : []; }
      if (e.type === 'CallExpression' && e.callee.type === 'MemberExpression' && /^(split|slice)$/.test(prop(e.callee))) return from(e.callee.object, d + 1);
      if (e.type === 'CallExpression' && e.callee.property?.name === 'getAttribute' && /^data-/.test(e.arguments[0]?.value)) return [camel(e.arguments[0].value.slice(5))];
      if (e.type === 'Identifier') return find(e).flatMap((x) => (!x.expr ? [] : x.expr.type === 'MemberExpression' && prop(x.expr) === 'dataset' && x.at.length ? [x.at[0]] : from(x.expr, d + 1)));
      return [];
    };
    const o = { f: m.f, links: m.links, drawn: [], names: [], compared: [], selectors: [], fields: [], sent: [], heard: [], reads: [], words: new Set(), replaced: [] }; out.push(o);
    const line = (n) => n.loc.start.line, inSelector = new Set();
    const mark = (n, whole, parts) => { for (const a of whole.matchAll(/(?<![\w[-])(data-[\w-]+|name|id)=(["'])([^"']*)\2/g)) {
      const inside = parts.filter((p) => p.at > a.index && p.at < a.index + a[0].length).map((p) => p.e); let acc = [''];
      for (const c of a[3]) { const l = c === HOLE ? values(inside.shift()) : [c]; acc = acc.flatMap((x) => (l.length ? l : ['']).map((y) => x + y)).slice(0, 80); }
      for (const v of acc) (a[1] === 'name' ? o.names : a[1] === 'id' ? [] : o.drawn).push({ k: camel(a[1].slice(5)), v, line: line(n) });
    } };
    const compare = (n, e, vs, how = '=') => { const k = [...new Set(from(e))]; for (const v of vs) if (v && v !== ANY) o.compared.push({ k, v, how, line: line(n) }); };
    for (const n of m.nodes) {
      const c = n.type === 'CallExpression' && n.callee.type === 'MemberExpression' ? prop(n.callee) : '', a = n.arguments || [];
      if (/^(querySelector(All)?|closest|matches|getElementById)$/.test(c) && a[0]) { o.selectors.push({ v: values(a[0]), byId: c === 'getElementById', line: line(n) }); (function go(x) { inSelector.add(x); kids(x).forEach(go); })(a[0]); }
      if (n.type === 'TemplateLiteral') { let whole = ''; const parts = []; n.quasis.forEach((q, i) => { whole += q.value.cooked ?? ''; if (n.expressions[i]) { parts.push({ at: whole.length, e: n.expressions[i] }); whole += HOLE; } }); mark(n, whole, parts); }
      const s = text(n);
      if (s != null) {
        if (n.type === 'Literal') mark(n, s, []);
        for (const x of s.matchAll(/\[data-([\w-]+)([\^$*~]?)=\\?["']?([^"'\]\\]+)/g)) o.compared.push({ k: [], v: x[3], how: x[2] === '^' ? 'start' : '=', line: line(n) });
        if (!inSelector.has(n)) for (const w of s.matchAll(/(?<![.#\w-])[A-Za-z_][\w-]*/g)) o.words.add(w[0]);
      }
      if (n.type === 'Property' && !n.computed) o.words.add(n.key.name ?? String(n.key.value));
      if (n.type === 'AssignmentExpression' && n.left.type === 'MemberExpression' && from(n.left).length && !n.left.computed) for (const v of values(n.right)) o.drawn.push({ k: prop(n.left), v, line: line(n) });
      if (n.type === 'AssignmentExpression' && n.left.type === 'MemberExpression' && prop(n.left) === 'name') for (const v of values(n.right)) o.names.push({ v, line: line(n) });
      if (c === 'setAttribute' && /^data-/.test(a[0]?.value)) for (const v of values(a[1])) o.drawn.push({ k: camel(a[0].value.slice(5)), v, line: line(n) });
      if (n.type === 'BinaryExpression' && /^[!=]==?$/.test(n.operator)) for (const [x, y] of [[n.left, n.right], [n.right, n.left]]) if (/^(Literal|ConditionalExpression)$/.test(y.type)) compare(n, x, values(y));
      if (n.type === 'SwitchStatement') compare(n, n.discriminant, n.cases.flatMap((q) => (q.test ? values(q.test) : [])));
      if (n.type === 'BinaryExpression' && n.operator === 'in') compare(n, n.left, values(n.right, ['#key']));
      if (n.type === 'MemberExpression' && n.computed && n.property.type !== 'Literal') compare(n, n.property, values(n.object, ['#key']), 'key');
      if (/^(includes|has)$/.test(c) && a[0]) compare(n, a[0], n.callee.object.type === 'NewExpression' ? values(n.callee.object.arguments[0], ['*']) : n.callee.object.type === 'Identifier' && find(n.callee.object)[0]?.expr?.type === 'NewExpression' ? values(find(n.callee.object)[0].expr.arguments[0], ['*']) : values(n.callee.object, ['*']));
      if (c === 'startsWith') compare(n, n.callee.object, values(a[0]), 'start');
      if (c === 'test' && n.callee.object.regex) compare(n, a[0], [n.callee.object.regex.pattern], 'pattern');
      if (c === 'replace' && typeof a[0]?.value === 'string') o.replaced.push({ v: a[0].value, line: line(n) });
      if (n.type === 'MemberExpression' && n.object.type === 'MemberExpression' && prop(n.object) === 'elements' && !/^(length|namedItem|item)$/.test(prop(n))) for (const v of n.computed ? values(n.property) : [prop(n)]) o.fields.push({ v, line: line(n) });
      if (c === 'get' && a[0]?.type === 'Literal' && (n.callee.object.type === 'NewExpression' ? n.callee.object : n.callee.object.type === 'Identifier' && find(n.callee.object)[0]?.expr)?.callee?.name === 'FormData') o.fields.push({ v: a[0].value, line: line(n) });
      if (n.type === 'NewExpression' && n.callee.name === 'CustomEvent') { const d = a[1]?.properties?.find((q) => q.key?.name === 'detail')?.value; for (const v of values(a[0])) o.sent.push({ v, line: line(n), keys: !d ? [] : d.type === 'ObjectExpression' && d.properties.every((q) => q.key) ? d.properties.map((q) => q.key.name ?? q.key.value) : null }); }
      if (c === 'addEventListener' && a[0]) for (const v of values(a[0])) o.heard.push({ v, line: line(n) });
      if (c === 'addEventListener' && a[1]) for (const fn of fns(a[1])) for (const v of values(a[0])) (function go(x) { if (x.type === 'MemberExpression' && !x.computed && x.object.type === 'MemberExpression' && prop(x.object) === 'detail') o.reads.push({ v, key: prop(x), line: line(x) }); kids(x).forEach(go); })(fn);
    }
    };
  });
  passes.forEach((read) => read());
  return out;
}

// ---- the rules
function faults(all) {
  const by = new Map(all.map((m) => [m.f, m])), bad = [], seen = new Set(), show = (v) => v.replaceAll(ANY, '…');
  const say = (rule, m, line, v, why) => { const id = `${rule} ${m.f} ${v}`; if (!seen.has(id)) { seen.add(id); bad.push({ id, text: `${m.f}:${line} ${rule} ${v}: ${why}` }); } };
  const near = (m) => [...new Set([...m.links, HOST])].map((f) => by.get(f)).filter(Boolean);
  const meets = (drawn, c) => { const d = drawn.split(ANY)[0], w = c.v.split(ANY)[0]; if (c.how === 'pattern') { try { return new RegExp(c.v).test(show(drawn)); } catch { return true; } }
    if (c.how === 'start') return d.startsWith(w) || (drawn !== d && w.startsWith(d)); if (c.v !== w) return d.startsWith(w); return drawn === c.v || drawn.split(/[:.]/).includes(c.v) || (drawn !== d && d !== '' && c.v.startsWith(d)); };
  const plain = /^[A-Za-z][\w:.-]*$/, everything = all.flatMap((m) => m.drawn), names = all.flatMap((m) => m.names), words = new Set(all.flatMap((m) => [...m.words]));
  for (const m of all) {
    const around = near(m), compared = around.flatMap((x) => x.compared);
    // 1. A button that says something nobody listens for. Only attributes whose value chooses what happens: compared with three words or more.
    for (const d of m.drawn) {
      if (!plain.test(show(d.v).replace(/…/g, '')) || d.v[0] === ANY) continue;
      const own = new Set(m.compared.filter((c) => c.k.includes(d.k)).map((c) => c.v)), routes = own.size ? own : new Set(compared.filter((c) => c.k.includes(d.k)).map((c) => c.v));
      if (routes.size >= 3 && !compared.some((c) => meets(d.v, c))) say('drawn', m, d.line, `${d.k}=${show(d.v)}`, 'no module near it listens for this');
    }
    // 2. A listener for something nobody draws.
    for (const c of m.compared) for (const k of c.k) {
      if (!plain.test(c.v) || /^(pattern|key)$/.test(c.how)) continue; const here = m.drawn.filter((d) => d.k === k);
      if (here.some((d) => d.v[0] === ANY) || everything.some((d) => d.k === k && (d.v[0] === ANY ? around.some((x) => x.drawn.includes(d)) : meets(d.v, c)))) continue;
      say('listens', m, c.line, `${k}=${c.v}`, 'nothing draws this');
    }
    // 3. A form field that has another name.
    for (const x of m.fields) if (x.v !== ANY && !around.flatMap((y) => y.names).some((q) => q.v === x.v || (q.v.includes(ANY) && q.v !== ANY && x.v.startsWith(q.v.split(ANY)[0])))) say('field', m, x.line, x.v, 'no field has this name');
    // 4. A search for an element that is never drawn: class, id, name or data attribute with a value.
    for (const s of m.selectors) for (const v of s.v) {
      const q = show(v), bare = s.byId ? `#${q}` : q.replace(/\[[^\]]*\]/g, '');
      for (const x of bare.matchAll(/([.#])([A-Za-z_][\w-]*)(…?)/g)) if (!words.has(x[2]) && ![...words].some((w) => /-$/.test(w) && x[2].startsWith(w)) && !x[3]) say('looks for', m, s.line, x[1] + x[2], 'nothing has this name');
      for (const x of q.matchAll(/\[(data-([\w-]+)|name)([\^$*~]?)=\\?["']?([A-Za-z][\w:.…-]*)(?=["'\]])/g)) { const k = x[2] && camel(x[2]), l = k ? everything.filter((d) => d.k === k) : names, w = x[4].split('…')[0];
        if (!l.some((d) => { const p = d.v.split(ANY)[0]; return x[3] || w !== x[4] ? p.startsWith(w) || (d.v !== p && p && w.startsWith(p)) : d.v === w || (d.v !== p && p && w.startsWith(p)); }) && !near(m).some((y) => (k ? y.drawn.filter((d) => d.k === k) : y.names).some((d) => d.v[0] === ANY))) say('looks for', m, s.line, `${x[1]}=${x[4]}`, 'nothing is drawn with this value'); }
    }
    // 5. Windowlit's own events: heard but never sent, or a detail with another name.
    for (const e of m.heard) if (/^(sg|windowlit)-/.test(e.v) && !all.some((x) => x.sent.some((s) => s.v === e.v))) say('hears', m, e.line, e.v, 'nothing sends this event');
    for (const r of m.reads) { const s = all.flatMap((x) => x.sent.filter((y) => y.v === r.v)); if (s.length && s.every((x) => x.keys && !x.keys.includes(r.key))) say('detail', m, r.line, `${r.v}.${r.key}`, 'the event does not carry this'); }
    // 6. A word that is taken out of a text, but is in no text.
    for (const r of m.replaced) if (/^\p{L}{4,}$/u.test(r.v) && !all.some((x) => [...x.words].filter((w) => w === r.v).length && (x !== m || x.count?.(r.v) > 1))) say('replaces', m, r.line, r.v, 'no text has this word');
  }
  return bad;
}

if (process.execArgv.includes(FLAG)) {
  const { parse } = createRequire(import.meta.url)('internal/deps/acorn/acorn/dist/acorn');
  const sources = process.argv[2] ? JSON.parse(readFileSync(0, 'utf8')) : Object.fromEntries(readdirSync(ROOT, { recursive: true }).map((f) => f.replace(/\\/g, '/')).filter((f) => f.endsWith('.js') && !SKIP.test(f)).sort()
    .map((f) => [f, readFileSync(new URL(f, ROOT), 'utf8').replace(/\r/g, '')]));
  console.log(JSON.stringify(faults(readModules(parse, sources))));
} else {
  const look = (sources) => { const r = spawnSync(process.execPath, [FLAG, SELF, ...(sources ? ['given'] : [])], { encoding: 'utf8', input: sources ? JSON.stringify(sources) : '', env: { ...process.env, NODE_TEST_CONTEXT: '' }, maxBuffer: 1e8 }); assert.equal(r.status, 0, r.stderr); return JSON.parse(r.stdout); };

  test('every button, field and event has the same name where it is drawn and where it is listened for', () => {
    const found = look();
    assert.deepEqual(found.filter((b) => !KNOWN[b.id]).map((b) => b.text), []);
    assert.deepEqual(Object.keys(KNOWN).filter((id) => !found.some((b) => b.id === id)), [], 'no longer needed in KNOWN');
  });

  test('the reader finds each kind of fault, and sees that another module listens', () => {
    const draw = 'export const row = (id) => `<button data-act="${id}">x</button>`; export const html = () => ["open", "shut", "gone"].map((x) => row(x)).join("");';
    const hear = (gone) => `import { html } from "./a.js"; el.innerHTML = html(); el.addEventListener("click", (e) => { const a = e.target.dataset.act; if (a === "open") f(); else if (a === "shut") g(); else if (a === "${gone}") h(); });`;
    const ids = (s) => look({ 'windowlit-card.js': '', ...s }).map((b) => b.id);
    assert.deepEqual(ids({ 'a.js': draw, 'b.js': hear('gone') }), [], 'the module next to it listens');
    assert.deepEqual(ids({ 'a.js': draw, 'b.js': hear('away') }), ['drawn a.js act=gone', 'listens b.js act=away']);
    assert.deepEqual(ids({ 'a.js': 'const h = `<form><input name="room"></form>`; const save = (f) => f.elements.rum.value + f.elements.room.value;' }), ['field a.js rum']);
    assert.deepEqual(ids({ 'a.js': 'const h = `<i data-key="play" class="big"></i>`; p.querySelector(`[data-key="${x ? "play" : "spela"}"]`); p.querySelector(".stor"); p.querySelector(".big");' }), ['looks for a.js data-key=spela', 'looks for a.js .stor']);
    assert.deepEqual(ids({ 'a.js': 'window.dispatchEvent(new CustomEvent("sg-a", { detail: { room: 1 } }));', 'b.js': 'window.addEventListener("sg-a", (e) => go(e.detail.rum, e.detail.room)); window.addEventListener("sg-b", go);' }), ['hears b.js sg-b', 'detail b.js sg-a.rum']);
    assert.deepEqual(ids({ 'a.js': 'const s = "updated now".replace("uppdaterad", "x");' }), ['replaces a.js uppdaterad']);
  });

  // ---- every control that was dead, pressed on a small page
  await import('./dashboard-page.mjs'); const at = (f) => import(new URL(f, ROOT).href), tick = () => new Promise((r) => setTimeout(r, 5));
  const made = (html, tag = 'div') => { const root = document.createElement(tag); root.innerHTML = html; return root; };
  const hass = (states = {}) => ({ language: 'en', locale: { language: 'en' }, states });

  test('Heat: an adjustment is saved with its room', async () => {
    const { Balans } = await at('fn/heat.js'), said = [], store = { log: [] };
    const k = { _hass: hass(), isAdmin: () => true, _room: [{ id: 'kitchen', nameLabel: 'Kitchen', box: [0, 0, 4, 4] }], _others: async (key, change) => { change(store); return store; } };
    const b = new Balans({ k, notify: (t) => said.push(t) }); b.tally = b.show = () => {}; b.el.innerHTML = b.logHtml(true);
    const form = b.el.querySelector('form'); form.elements = Object.fromEntries([...form.querySelectorAll('input'), ...form.querySelectorAll('select')].map((x) => [x.getAttribute('name'), x]));
    form.querySelector('input').value = 'Turned it down'; form.querySelector('select').value = 'kitchen';
    form.dispatchEvent({ type: 'submit', target: form, preventDefault() {} }); await tick();
    assert.deepEqual(store.log.map(({ text, room }) => [text, room]), [['Turned it down', 'kitchen']]); assert.deepEqual(said, ['The adjustment is saved.']);
  });

  test('The lawn: Remove in the list takes the exception away, Restore brings it back', async () => {
    const lawn = Object.create((await at('fn/lawn.js')).default), stored = {}, rad = document.createElement('div');
    Object.assign(lawn, { k: { _hass: hass(), _others: async (key, change) => change(stored) }, rad, away: {}, edit: true, showUnder: true, notify: '', show() {}, d: { surface_m2: 100, source: 'x', obstacle: [{ id: 'bed', outline: [[0, 0], [2, 0], [2, 2]], middle: [1, 1], r: 1 }] } });
    rad.addEventListener('click', (e) => lawn.click(e)); lawn.draw();
    const press = async (word) => { rad.querySelectorAll('button').find((b) => b.textContent === word).click(); await tick(); };
    await press('Remove'); assert.deepEqual(Object.keys(stored), ['bed']); assert.match(lawn.notify, /removed\.$/);
    await press('Restore'); assert.deepEqual(stored, {});
  });

  test('Robots: after a replay the focus is back on the button that started it', async () => {
    const R = Object.create((await at('fn/robots.js')).default), id = 'vacuum.a', from = Date.now() - 9e5, panel = document.createElement('div'), S = hass({ [id]: { state: 'docked', attributes: {} } });
    panel.attachShadow(); panel.innerHTML = `<div class="ph" data-robot="${id}"></div>`; document.body.appendChild(panel);
    Object.assign(R, { h: S, selected: id, itemList: [{ id, nameLabel: 'Robo', o: {} }], robot: new Map([[id, {}]]), insp: new Map([[id, { reply: { st: 'ok', missing: 0, from, to: from + 6e5, newest: true } }]]), savedChoice: new Map(), displayMode() {}, putAt() {}, seekRecording() {}, roomNow: () => '', inspText: () => '', sensor: () => null, age: () => '',
      k: { _hass: S, _panel: panel, _robotCondition: () => ({ desc: 'In the dock' }), profileAllows: () => false, _canvas: { focus() {} }, shadowRoot: {} } });
    R.afterAk(id, false, true); const now = panel.getRootNode().activeElement; panel.remove();
    assert.equal(now?.dataset.key, 'robot-play'); assert.match(now.textContent, /^Replay/);
  });

  test('Customize Check: the arrow keeps the focus, so that a row can be moved several steps with the keyboard', async () => {
    const { CheckSheet } = await at('fn/mode-sheet.js'), koll = { order: [], hiddenOnes: [] }, inner = document.createElement('div'); document.body.appendChild(inner);
    const s = new CheckSheet({ _hass: hass(), _fn: { view: () => ({ koll }), assignView: async (f) => f({ koll }) } }), ids = new Set(['everythingOk', 'atHome', 'bus', 'cameras']);
    s.nameLabel = (x) => x; s.inner = inner; s.redraw = () => inner.replaceChildren(s.adapt(ids)); s.redraw();
    const order = () => inner.querySelectorAll('[data-kact="hide"]').map((b) => b.dataset.kid), first = order()[0];
    inner.querySelectorAll('button').find((b) => b.textContent === '↓').click(); await tick();
    assert.equal(order()[1], first); let now = inner.getRootNode().activeElement; assert.deepEqual([now?.textContent, now?.dataset.kid], ['↓', first]);
    now.click(); await tick(); assert.equal(order()[2], first);
    now = inner.querySelectorAll('button').find((b) => b.textContent === '↑' && b.dataset.kid === first); now.click(); await tick(); inner.remove();
    assert.equal(order()[1], first); assert.deepEqual([document.body.activeElement ?? inner.getRootNode().activeElement].map((b) => [b.textContent, b.dataset.kid]), [['↑', first]]);
  });

  test('Move several: the list has only what can come along, and what is locked cannot be ticked', async () => {
    const { WITH } = await at('fn/furniture-multi.js'), item = (more) => ({ type: 'sofa', nameLabel: 'Sofa', x: 1, z: 1, y: 0, aimDir: 0, ...more });
    const [held, free, gone, locked] = ['fm_held', 'fm_free', 'fm_gone', 'fm_lock'], L = { [held]: item(), [free]: item({ nameLabel: 'Chair' }), [gone]: item({ nameLabel: 'Hidden', hidden: true }), [locked]: item({ nameLabel: 'Locked' }) };
    const m = { ...WITH, draft: { id: held, type: 'sofa', nameLabel: 'Sofa', x: 0, z: 0 }, including: [], withOn: true, layer: () => L, place: () => ({ x: 1, z: 1 }), k: { _data: { furnishings: { stove: {} } }, _isLast: (t, id) => id === locked, _itemsName: (id) => id } };
    const boxes = made(m.withHtml()).querySelectorAll('input');
    assert.deepEqual(boxes.map((b) => [b.dataset.med, b.hasAttribute('disabled')]).sort(), [[free, false], [locked, true]].sort());
  });

  test('The drawer: choosing a roof part says where to tap, in English that reads well', async () => {
    const B = Object.values(await at('fn/drawer-body.js')).find((x) => x?.krClick), said = [], me = Object.assign(Object.create(B), { krActive: () => ({ id: 'b1' }), krPart: null, drawSide() {}, notify: (t) => said.push(t) });
    made(['chimney', 'skylight', 'dormer'].map((p) => `<button data-kr="part:${p}">x</button>`).join('')).querySelectorAll('button').forEach((b) => me.krClick(b)); assert.deepEqual(said, ['Tap the roof where the chimney should be placed.', 'Tap the roof where the roof window should be placed.', 'Tap the roof where the dormer should be placed.']);
  });

  test('Own cameras without an id, as in the guide, are kept apart', async () => {
    const C = await at('fn/camera-data.js'); C.useOwnCameras([{ image: 'camera.front_door', name: 'Front door', position: [5, 8], aim: [5, 14] }, { image: 'camera.garden', name: 'Garden' }]);
    assert.deepEqual(C.CAMERAS.map((c) => [c.id, c.nameLabel]), [['front_door', 'Front door'], ['garden', 'Garden']]);
  });

  test('Source and time says when a value was read, also in Swedish', async () => {
    const O = await at('overview.js'), L = await at('fn/lang.js'), at0 = (min) => new Date(Date.now() - min * 6e4).toISOString(), h = hass({ 'sensor.a': { state: '21', last_updated: at0(1), attributes: {} }, 'sensor.b': { state: '20', last_updated: at0(300), attributes: {} }, 'sensor.c': { state: 'unavailable', last_updated: at0(300), attributes: {} } });
    const rows = (x) => { const el = O.coldCell(); el.assign(x, [...'abcd'].map((c) => ({ what: c, id: `sensor.${c}` })).concat({ what: 'e' })); return el.querySelectorAll('li').map((l) => l.textContent.replace(/\d+ \p{L}+\.? (?=\d)/u, '').replace(/\d\d[:.]\d\d/, 'T').replace(/^.*?· |^.*: /, '')); };
    assert.deepEqual(rows(h), ['updated T', 'updated T – old value', 'not responding (latest T)', 'does not exist in HA', 'no sensor']);
    const pack = { 'updated {k}': 'uppdaterad {k}', 'updated {k} – old value': 'uppdaterad {k} – gammalt värde', 'not responding (latest {k})': 'svarar inte (senast {k})', 'does not exist in HA': 'finns inte i HA', 'no sensor': 'ingen givare' }, was = globalThis.fetch;
    const sv = { ...h, language: 'sv', locale: { language: 'sv' }, connection: {}, callWS: async (m) => (/options/.test(m.type) ? { language: 'sv' } : { version: '1', url: '/w/', files: { 'lang/sv.json': 1 } }) };
    globalThis.fetch = async () => ({ ok: true, json: async () => pack }); try { await L.loadLanguage(sv); assert.deepEqual(rows(sv), ['uppdaterad T', 'uppdaterad T – gammalt värde', 'svarar inte (senast T)', 'finns inte i HA', 'ingen givare']); } finally { globalThis.fetch = was; }
  });

  test('A home in English is judged like one in Swedish: guide values for light, heights of devices, low batteries, directions', async () => {
    const { targetValue } = await at('fn/light-level.js'), lx = (n, type) => targetValue(n, 'r', {}, type).lx;
    for (const [en, sv] of [['Kitchen', 'Kök'], ['Bathroom', 'Badrum'], ['Laundry', 'Tvättstuga'], ['Bedroom', 'Sovrum'], ['Office', 'Kontor'], ['Walk-in closet', 'Klädkammare'], ['Living room', 'Vardagsrum'], ['Stairs', 'Trappa'], ['Sauna', 'Bastu'], ['Hallway', 'Hall']]) assert.equal(lx(en), lx(sv), en);
    assert.deepEqual([lx('Upstairs 1', 'bathroom'), lx('X', 'study'), lx('X', 'hall'), lx('X', 'kitchen')], [200, 300, 100, 150]); assert.equal(targetValue('Kitchen', 'r', { kitchen: 80 }).lx, 80, 'a saved value still counts');
    const { zbHeight } = await at('fn/zigbee3d.js');
    for (const [type, en, sv] of [['e27', 'Floor lamp', 'Golvlampa'], ['e27', 'Wall lamp', 'Vägglampa'], ['e27', 'Window sill', 'Fönsterbänk'], ['ledStrip', 'Under the bed', 'Under sängen'], ['ledStrip', 'Behind the sofa', 'Bakom soffan'], ['magnet_large', 'Mailbox', 'Postlåda'], ['magnet_large', 'Freezer', 'Frysen']]) assert.equal(zbHeight(type, en), zbHeight(type, sv), en);
    assert.equal(zbHeight('plug_circular', 'Coffee'), 0.3, 'a plug sits by the floor');
    const { story } = await at('fn/summary.js'), low = (text) => story({ poster: [{ keyName: 'b', order: 5, text }], h: hass() }).under;
    assert.equal(low('Low battery: Front door'), low('Lågt batteri: Front door')); assert.equal(low('Battery 9 %: Front door'), low('Batteri 9 %: Front door')); assert.doesNotMatch(low('Low battery: Front door'), /battery/i);
    const { weather8 } = await at('fn/camera-coverage.js'), O = await at('overview.js'), k = { _data: { surroundings: {} } }, { N, O: E } = O.axes(k), word = (n, e) => weather8(k, N[0] * n + E[0] * e, N[1] * n + E[1] * e);
    assert.deepEqual([[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]].map((x) => word(...x)), ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest']);
  });

  test('The garden map: the lists have the class that the style is written for', async () => {
    let Map0; const was = customElements.define; customElements.define = (n, c) => { Map0 = c; }; try { await at('plants/windowlit-plant-map.js'); } finally { customElements.define = was; }
    const v = new Map0(), page = made('<div class="listor"></div><div class="traff"></div>'); Object.defineProperty(v, 'shadowRoot', { value: page, configurable: true });
    Object.assign(v, { _data: [{ id: 'a', nameLabel: 'Apple', category: 'Fruit trees' }], _pos: {}, _sok: '', _plats: () => null }); const lists = (draw = "_listor") => { page.querySelectorAll('.lista').forEach((x) => x.remove()); v[draw](); return page.querySelectorAll('.lista').length; };
    assert.equal(lists(), 2, 'without a place, and its category'); v._sok = 'app'; assert.equal(lists('_hits'), 1, 'the answer to a search'); assert.match(readFileSync(new URL('plants/windowlit-plant-map.js', ROOT), 'utf8'), /\.lista\{display:flex;flex-direction:column/);
  });
}
