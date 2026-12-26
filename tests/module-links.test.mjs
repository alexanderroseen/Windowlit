import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

// Code that is moved between modules must take its imports with it. A forgotten one shows only when that very line runs, often
// long after the start. This reads every module and finds names that nobody declares and imports that nobody exports.
const FLAG = '--expose-internals', SELF = fileURLToPath(import.meta.url);
const W = fileURLToPath(new URL('../custom_components/windowlit/www/windowlit/', import.meta.url));

if (!process.execArgv.includes(FLAG)) test('every module finds the names it uses', () => {
  const r = spawnSync(process.execPath, [FLAG, SELF], { encoding: 'utf8', env: { ...process.env, NODE_TEST_CONTEXT: '' } });
  assert.equal(r.stdout.trim(), 'ok', r.stdout + r.stderr);
});
else {
  const { parse } = createRequire(import.meta.url)('internal/deps/acorn/acorn/dist/acorn');
  const BROWSER = new Set(`CSS DOMParser FileReader HTMLCanvasElement HTMLElement Image IntersectionObserver MediaRecorder MutationObserver Option ResizeObserver
    WheelEvent Worker XMLHttpRequest addEventListener cancelAnimationFrame confirm createImageBitmap customElements document getComputedStyle history indexedDB
    innerHeight innerWidth localStorage location matchMedia navigator removeEventListener requestAnimationFrame screen self sessionStorage window`.split(/\s+/));
  const files = [], walk = (d) => { for (const f of readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name); if (f.isDirectory()) walk(p); else if (p.endsWith('.js') && !/(three\.\w+|pdf|pdf\.worker)\.min\.js$|GLTF\w+\.js$/.test(p)) files.push(p); } };
  walk(W);
  const bad = [], cache = new Map();
  const tree = (f) => cache.get(f) || cache.set(f, parse(readFileSync(f, 'utf8'), { ecmaVersion: 'latest', sourceType: 'module' })).get(f);
  const names = (p, out) => {
    if (!p) return;
    if (p.type === 'Identifier') out.add(p.name);
    else if (p.type === 'ObjectPattern') p.properties.forEach((q) => names(q.value || q.argument, out));
    else if (p.type === 'ArrayPattern') p.elements.forEach((q) => names(q, out));
    else if (p.type === 'AssignmentPattern') names(p.left, out);
    else if (p.type === 'RestElement') names(p.argument, out);
  };
  const declared = (n, out) => {
    if (!n || typeof n !== 'object') return;
    if (Array.isArray(n)) { n.forEach((x) => declared(x, out)); return; }
    if (!n.type) return;
    if (n.type === 'VariableDeclaration') n.declarations.forEach((d) => names(d.id, out));
    if (n.type === 'FunctionDeclaration' || n.type === 'ClassDeclaration') { out.add(n.id.name); return; }
    if (n.type === 'ImportDeclaration') n.specifiers.forEach((s) => out.add(s.local.name));
    if (/Function|Class/.test(n.type)) return;
    for (const k in n) declared(n[k], out);
  };
  const exported = (f, seen = new Set()) => {
    const out = new Set(); if (seen.has(f)) return out; seen.add(f);
    for (const b of tree(f).body) {
      if (b.type === 'ExportAllDeclaration') exported(path.resolve(path.dirname(f), b.source.value), seen).forEach((n) => out.add(n));
      if (b.type === 'ExportDefaultDeclaration') out.add('default');
      if (b.type !== 'ExportNamedDeclaration') continue;
      b.specifiers.forEach((s) => out.add(s.exported.name));
      if (b.declaration) declared([b.declaration], out);
    }
    return out;
  };
  const free = (n, scopes, out) => {
    if (!n || typeof n !== 'object') return;
    if (Array.isArray(n)) { n.forEach((x) => free(x, scopes, out)); return; }
    if (!n.type || n.type === 'ImportDeclaration' || n.type === 'MetaProperty' || (/^Export/.test(n.type) && n.source)) return;
    if (n.type === 'Identifier') { if (!scopes.some((s) => s.has(n.name))) out.add(n.name); return; }
    if (/Function/.test(n.type)) {
      const s = new Set(['arguments']); n.params.forEach((p) => names(p, s)); if (n.id) s.add(n.id.name); declared(n.body.type === 'BlockStatement' ? n.body.body : n.body, s);
      free(n.params, [...scopes, s], out); free(n.body, [...scopes, s], out); return;
    }
    if (n.type === 'CatchClause') { const s = new Set(); names(n.param, s); free(n.body, [...scopes, s], out); return; }
    if (/^Class/.test(n.type) && n.id) scopes = [...scopes, new Set([n.id.name])];
    for (const k in n) {
      if (k === 'label' || (!n.computed && ((n.type === 'MemberExpression' && k === 'property') || (/Property|Method/.test(n.type) && k === 'key'))) || (n.type === 'ExportSpecifier' && k === 'exported')) continue;
      free(n[k], scopes, out);
    }
  };
  for (const f of files) {
    const here = path.relative(W, f).replace(/\\/g, '/'), top = new Set(), out = new Set();
    declared(tree(f).body.map((b) => (/^Export/.test(b.type) && b.declaration) || b), top);
    free(tree(f).body, [top], out);
    for (const n of out) if (!(n in globalThis) && !BROWSER.has(n)) bad.push(`${here}: ${n} is not declared`);
    for (const b of tree(f).body) {
      if (!b.source) continue;
      const to = path.resolve(path.dirname(f), b.source.value);
      if (!existsSync(to)) { bad.push(`${here}: ${b.source.value} is missing`); continue; }
      if (/\.min\.js$|GLTF/.test(to)) continue;
      const has = exported(to);
      for (const s of b.specifiers || []) { const n = s.type === 'ImportSpecifier' ? s.imported.name : s.type === 'ExportSpecifier' ? s.local.name : null; if (n && !has.has(n)) bad.push(`${here}: ${n} is not exported by ${b.source.value}`); }
    }
  }
  console.log(bad.length ? bad.join('\n') : 'ok');
}
