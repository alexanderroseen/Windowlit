/* The picture of what is different between two drawings (plan-diff-picture.js): everything that difference() says is marked there, at its place, and 30 cm is seen on a phone. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { HOMES, Tool } from './drawing-promises.mjs';
import { changed, clone } from './changed-homes.mjs';
const F = '../custom_components/windowlit/www/windowlit/fn/', { changePicture, shapeOf, WIDE, HIGH, SEEN } = await import(F + 'plan-diff-picture.js'), { difference } = await import(F + 'plan-diff.js');
const CHANGES = Number(process.env.PICTURE_CHANGES) || 250, SEED = Number(process.env.PICTURE_SEED) || 233;

/** Every picture in the text: its window, how many pixels a metre is on a phone, what is drawn in it, and its labels. */
function read(html) {
  return [...html.matchAll(/<svg viewBox="([^"]+)" role="img" aria-label="([^"]*)">(.*?)<\/svg>/g)].map(([, box, label, body]) => {
    const [x, z, w, h] = box.split(' ').map(Number), px = 1 / Math.max(w / WIDE, h / HIGH), things = [...body.matchAll(/<(polygon|polyline|circle)([^>]*data-df="(\w+)" data-type="(\w+)" data-id="([^"]*)"[^>]*)>/g)].map(([, , at, df, type, id]) => ({ df, type, id, at, p: (at.match(/points="([^"]*)"/)?.[1] || at.match(/cx="([^"]*)" cy="([^"]*)"/)?.slice(1).join()).split(' ').map((q) => q.split(',').map(Number)) }));
    return { x, z, w, h, px, label, body, things, labels: [...body.matchAll(/<g class="dft-(\w+)" data-n="(\d+)"><rect class="dfb" x="([^"]+)" y="([^"]+)" width="([^"]+)" height="([^"]+)"[^>]*><text[^>]*>([^<]*)/g)].map((m) => ({ kind: m[1], n: Number(m[2]), box: m.slice(3, 7).map(Number), text: m[7] })), has: (p) => p[0] >= x - 1e-6 && p[1] >= z - 1e-6 && p[0] <= x + w + 1e-6 && p[1] <= z + h + 1e-6 };
  });
}
const far = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
/** What is not right with the picture of a change, or "". */
function wrong(was, now) {
  const A = JSON.stringify([was, now]), D = difference(was, now), P = changePicture(was, now), S = read(P.html); if (JSON.stringify([was, now]) !== A) return 'a drawing was changed'; if (!D) return P.parts.length || P.html ? 'nothing is different, and there is a picture' : '';
  if (/NaN|undefined|Infinity/.test(P.html)) return 'a number is missing'; if (D.parts.length !== P.parts.length) return 'the rows are others';
  for (const [i, { t, at }] of D.parts.entries()) for (const { type, id } of at) {
    const a = shapeOf(was, type, id), b = shapeOf(now, type, id), what = `${t}: ${type} ${id}`; if (!a && !b) return what + ' is in neither drawing';
    const m = P.marks.find((x) => x.n === i + 1 && x.type === type && x.id === id); if (!m) return what + ' has no mark'; if ((m.kind === 'new') !== !a || (m.kind === 'gone') !== !b) return `${what} is told as ${m.kind}`; if (m.storey !== (b || a).storey) return what + ' is on another floor';
    const there = S.filter((s) => s.has(m.at) && s.labels.some((l) => l.n === i + 1) && s.things.some((x) => x.type === type && x.id === id)); if (!there.length) return what + ' is in no picture with its number'; const drawn = there.flatMap((s) => s.things).filter((x) => x.type === type && x.id === id);
    for (const x of drawn) if (/was|gone/.test(x.df) !== /stroke-dasharray/.test(x.at)) return what + ' is dashed when it should not be, or the other way'; if (!a && !drawn.some((x) => x.df === 'new')) return what + ' is new and not drawn so'; if (!b && !drawn.some((x) => x.df === 'gone')) return what + ' is gone and not drawn so';
    // as many metres as it really is, and so large that it is seen
    if (m.kind === 'moved') { const real = Math.max(...a.p.map((p, k) => (a.p.length === b.p.length ? far(p, b.p[k]) : 0))); if (a.p.length === b.p.length && m.by > real + 0.01) return `${what} moved ${real} and is marked ${m.by}`; const seen = Math.max(...there.map((s) => m.by * s.px)); if (seen < Math.min(SEEN, m.by * WIDE) - 0.1 && !/more small changes/.test(P.html) && P.marks.find((x) => x.n === i + 1) === m) return `${what} is ${seen} px`; }
  }
  for (const s of S) for (const [i, l] of s.labels.entries()) if (!l.text.startsWith(String(l.n))) return 'a label without its number';
  return '';
}
for (const [i, home] of HOMES.entries()) test(`${CHANGES / HOMES.length} random changes in ${home}: everything that is said is marked in the picture`, async (t) => {
  let n = 0, marks = 0, kinds = {}, none = 0; for await (const { what, was, now } of changed(home, CHANGES / HOMES.length, SEED + i)) { n++; const no = wrong(was, now), back = wrong(now, was); assert.equal(no || back, '', `${home}, change ${n} (${what})`); const P = changePicture(was, now); marks += P.marks.length; if (!P.marks.length) none++; for (const m of P.marks) kinds[m.kind] = (kinds[m.kind] || 0) + 1; }
  assert.equal(n, CHANGES / HOMES.length); assert.ok(marks > n / 2); t.diagnostic(`${n} changes, ${marks} marks: ${JSON.stringify(kinds)}. Without a place: ${none}`);
});

test('30 cm on a wall is seen on a phone in all five homes, whichever wall it is', () => {
  for (const home of HOMES) { const T = new Tool(home), was = clone(T.rt.drawingPart(T.rt.plan)); T.stop(); for (const w of was.wallList) { const now = clone(was), v = now.wallList.find((x) => x.id === w.id), L = far(w.a, w.b); if (L < 0.7) continue; v.b = v.b.map((c, k) => c + (w.a[k] - c) * 0.3 / L); const P = changePicture(was, now), S = read(P.html); assert.ok(Math.max(...S.filter((s) => s.has(P.marks[0].at)).map((s) => 0.3 * s.px)) >= SEEN, `${home} ${w.id}`); assert.match(P.html, />1: 30 cm</); assert.equal(wrong(was, now), ''); } }
});
test('told with lines and words and not with colour alone, and the legend has only what is in the picture', () => {
  const T = new Tool('flat-2-rooms'), was = clone(T.rt.drawingPart(T.rt.plan)), now = clone(was); T.stop(); now.wallList.push({ ...now.wallList[0], id: 'fresh', a: [1, 1], b: [1, 4] }); let P = changePicture(was, now, { before: 'Before <b>', after: 'Now' }); assert.match(P.html, /fill="url\(#dfh\d+\)"/); assert.match(P.html, />1: new</); assert.doesNotMatch(P.html, /Before|Gone/);
  now.openings = now.openings.slice(1); now.wallList[6].b[1] -= 0.3; P = changePicture(was, now, { before: 'Before <b>', after: 'Now' }); assert.match(P.html, /class="dfg"/); assert.match(P.html, /: gone</); assert.match(P.html, /Before &lt;b&gt;/); assert.match(P.html, /Now/); assert.doesNotMatch(P.html, /Before <b>/);
  now.room[0].nameLabel = '"><img src=x>'; assert.doesNotMatch(changePicture(was, now).html, /<img/); const ids = [...changePicture(was, now).html.matchAll(/id="(dfh\d+)"/g)].map((m) => m[1]); assert.equal(new Set(ids).size, ids.length);
});
test('a wall, a door and a thing on the plot that are gone have a cross each, and what has moved has a line from where it was to where it is', () => {
  const T = new Tool('show-home'), was = clone(T.rt.drawingPart(T.rt.plan)); T.stop(); const crosses = (P) => (P.html.split('<ul class="dfkod">')[0].match(/class="dfg"/g) || []).length, lines = (P) => (P.html.match(/class="dfm"/g) || []).length, whole = (P) => 1 + P.closer;
  const bare = was.wallList.find((w) => !was.openings.some((o) => o.wall === w.id)), wall = clone(was); wall.wallList = wall.wallList.filter((w) => w.id !== bare.id); let P = changePicture(was, wall); assert.ok(crosses(P) >= 1, 'a wall'); assert.equal(lines(P), 0);
  const door = clone(was); door.openings = door.openings.slice(1); P = changePicture(was, door); assert.ok(crosses(P) >= 1, 'a door'); const tree = clone(was); tree.tree.pop(); P = changePicture(was, tree); assert.equal(crosses(P), 1, 'a tree');
  const moved = clone(was); moved.openings[0].pos += 0.3; P = changePicture(was, moved); assert.equal(crosses(P), 0); assert.equal(lines(P), whole(P), 'a line in the whole and in each that is closer up'); assert.equal(lines(changePicture(was, clone(was))), 0);
});
test('the plot has a picture of its own, and what is not seen from above only has words', () => {
  const T = new Tool('show-home'), was = clone(T.rt.drawingPart(T.rt.plan)), now = clone(was); T.stop(); now.deck[0].p = now.deck[0].p.map(([x, z]) => [x, z > 9 ? z + 1 : z]); now.tree.push({ species: 'birch', x: 2, z: 15, h: 5 }); let P = changePicture(was, now); assert.deepEqual(P.marks.map((m) => [m.type, m.kind]), [['deck', 'moved'], ['tree', 'new']]); assert.equal(read(P.html).length, 1); assert.match(P.html, /The plot/); assert.equal(Math.round(P.marks[0].by * 100), 100);
  const roof = clone(was); roof.roofPitch = 12; P = changePicture(was, roof); assert.equal(P.html, ''); assert.equal(P.parts.length, 1); const plot = clone(was); plot.plot = null; P = changePicture(was, plot); assert.equal(P.marks[0].kind, 'gone'); assert.match(P.html, /data-df="gone" data-type="plot"/);
});
test('many small changes: six are drawn closer up on a floor, and the rest are said to be only marked', () => {
  const T = new Tool('show-home'), was = clone(T.rt.drawingPart(T.rt.plan)), now = clone(was); T.stop(); const parts = now.openings.slice(0, 9).map((o, i) => { o.pos += 0.05; return { t: `row ${i}`, at: [{ type: 'opening', id: o.id }] }; }), P = changePicture(was, now, { parts }); assert.ok(P.closer >= 6 && P.closer <= 12); assert.match(P.html, /closer up/); assert.equal(P.parts, parts);
});
