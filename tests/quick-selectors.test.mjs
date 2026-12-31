import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const FN = new URL('../custom_components/windowlit/www/windowlit/fn/', import.meta.url);
const files = fs.readdirSync(FN).filter((f) => /^(quick|sk)-.*\.js$/.test(f)), code = Object.fromEntries(files.map((f) => [f, fs.readFileSync(new URL(f, FN), 'utf8').replace(/\r/g, '')]));
const card = code['quick-card.js'];

test('the quick card only looks for classes that something draws', () => {
  const all = Object.values(code).join('\n');
  const row = fs.readFileSync(new URL('lamp-row.js', FN), 'utf8');   // the row of a lamp is drawn there for all of them
  const made = new Set([...[...(all + row).matchAll(/class(?:Name)?\s*=\s*\\?["'`]([^"'`]*)/g)].flatMap((m) => m[1].match(/[\w-]+/g) || []), ...[...all.matchAll(/classList\.(?:add|toggle)\("([\w-]+)"/g)].map((m) => m[1])]);
  const lost = [];
  for (const [f, c] of Object.entries(code)) { if (f === 'quick-menu.js') continue;   // it draws inside the 3D card's sheet
    for (const m of c.matchAll(/(?:querySelector(?:All)?|closest)\(\s*["`]([^"`]*)["`]/g)) for (const k of m[1].replace(/\[[^\]]*\]/g, '').matchAll(/\.([A-Za-z][\w-]*)/g)) if (!made.has(k[1])) lost.push(f + ': ' + m[1]); }
  assert.deepEqual(lost, []);
});

const from = card.indexOf('  _hits(ev, rid) {'), body = card.slice(from, card.indexOf('\n  }\n', from) + 4);
const pip = (pts, x, y) => { const p = pts.split(' ').map((q) => q.split(',').map(Number)); let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < ((p[j][0] - p[i][0]) * (y - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };
const Tap = new Function('zone', 'pip', `return class {\n${body}\n}`)((r) => r.points, pip);
const room = (id, x0, x1, o = {}) => ({ id, surface: 0.2, middle: [(x0 + x1) / 2, 0.5], points: `${x0},0 ${x1},0 ${x1},1 ${x0},1`, st: [], ...o });
function tap(rooms, x, first) {
  const k = new Tap(); k._L = { room: rooms };
  k.shadowRoot = { querySelector: (q) => (q === '.bild > svg' ? { getBoundingClientRect: () => ({ left: 100, top: 50, width: 400, height: 200 }) } : null) };
  return k._hits({ clientX: 100 + x * 400, clientY: 150 }, first).map((r) => r.id);
}
test('a tap close to a tiny room also offers it; a tap in the middle of a large one does not', () => {
  const rooms = [room('hall', 0, 0.5), room('wc', 0.5, 0.52, { tight: true }), room('office', 0.52, 1)];
  assert.deepEqual(tap(rooms, 0.48, 'hall'), ['hall', 'wc']);
  assert.deepEqual(tap(rooms, 0.2, 'hall'), ['hall']);
});
test('the garden around the house is never offered together with a room', () => {
  const rooms = [room('outdoor', 0, 1), room('hall', 0, 0.5)];
  assert.deepEqual(tap(rooms, 0.2, 'hall'), ['hall']); assert.deepEqual(tap(rooms, 0.9, 'outdoor'), ['outdoor']);
});
test('zoomed in, the lamp dots lie above the rooms, so that a tap reaches the lamp', () => {
  assert.match(code['quick-dots.js'], /\.bild\.z2 \.prick\{z-index:1\}/);
});
