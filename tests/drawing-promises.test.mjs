/* Four promises of the drawing tool, checked after each of 1 000 random changes in the five example homes, and the drawings that older versions saved.
   The numbers are the same every time. More of them: PROMISES_CHANGES=5000 PROMISES_SEED=7 node --test tests/drawing-promises.test.mjs */
import test from 'node:test';
import assert from 'node:assert/strict';
import { CHANGE_NAMES, HOMES, PROMISES, Tool, play, report, steps } from './drawing-promises.mjs';
import { SAVED } from './drawing-saved-files.mjs';
const F = '../custom_components/windowlit/www/windowlit/fn/', { planForm } = await import(F + 'planbuild-format.js'), { PLAN_KEY } = await import(F + 'planbuild.js'), { asNew } = await import(F + 'old-words.js');
const CHANGES = Number(process.env.PROMISES_CHANGES) || 1000, SEED = Number(process.env.PROMISES_SEED) || 1, RUN = 25;

/* What is known to be wrong and not mended yet: [what, the step it is seen after, how it is told, the steps that show it]. A fault that is not here is red, and so is one here that is mended: take it out then. */
const KNOWN = [
];
/* The same for fields of older drawings. */
const KNOWN_LOST = [
];
const allow = (f, list) => KNOWN.some(([, step, told]) => told.test(f.text) && (step.test(f.step) || (step.source.includes('ceiling') && list.some(([s]) => step.test(s)))));

test(`${CHANGES} random changes in five homes: ${Object.values(PROMISES).join(', ')}`, async (t) => {
  const kinds = new Set(); let all = 0;
  for (const [i, home] of HOMES.entries()) for (let n = 0, seed = SEED * 1000 + i * 100000; n < CHANGES / HOMES.length; seed++) {
    const list = steps(seed, RUN), r = await play(home, list, { allow }); n += r.changes; all += r.changes; r.kinds.forEach((k) => kinds.add(k));
    if (r.fault) assert.fail((await report(home, list, r.fault.promise, { allow })).text);
    assert.ok(r.changes || n, `${home}: nothing was changed`);
  }
  assert.ok(all >= CHANGES); t.diagnostic(`${all} changes of ${kinds.size} kinds`);
  assert.ok(kinds.size > CHANGE_NAMES.length * 0.8, 'these never changed anything: ' + CHANGE_NAMES.filter((k) => !kinds.has(k)).join(', '));
});

/* The test is only worth something if it sees a promise that is broken. Each one is broken here on purpose, in the tool's own functions. */
const BROKEN = {
  door: (rt) => { rt.openingsFit = () => ''; },   // a wall gets shorter and nobody looks at its doors
  id: (rt) => { const fit = rt.openingsFit; rt.openingsFit = function () { fit.call(this); return ''; }; },   // a door that does not fit goes away and nothing is said
  link: (rt) => { rt.linksSaid = () => ''; },   // a room gets an area and nothing is said
  undo: (rt) => { const { before } = rt; rt.before = function () { before.call(this); const x = JSON.parse(this.hist.pop()); for (const o of x.openings) delete o.ent; this.hist.push(JSON.stringify(x)); }; },   // a field that Undo forgets
};
for (const [promise, sabotage] of Object.entries(BROKEN)) test(`it is seen when a promise is broken on purpose, and told in a few steps: ${PROMISES[promise]}`, async () => {
  const opt = { sabotage, allow };
  for (let seed = 1; seed < 200; seed++) {
    const home = HOMES[seed % HOMES.length], list = steps(seed, RUN), { fault } = await play(home, list, opt); if (fault?.promise !== promise) continue;
    const r = await report(home, list, promise, opt); assert.ok(r.steps.length <= 6, r.text); assert.match(r.text, /\n {2}1\. .+\n[^]*Then: .+\n {2}Again: play\("/); assert.equal((await play(home, r.steps, opt)).fault.promise, promise, 'played again');
    for (let i = 0; i < r.steps.length; i++) assert.notEqual((await play(home, r.steps.filter((_, j) => j !== i), opt)).fault?.promise, promise, 'every step is needed'); return;
  }
  assert.fail('nobody saw it');
});

for (const [what, , , home, list] of KNOWN) test(`known, not mended yet: ${what}`, async () => { assert.ok((await play(home, list)).fault, 'this does not happen any more (mended, or the example home is another one): take it out of KNOWN'); });

/* ---------- drawings from older versions ---------- */
const seen = new Set();
/** Every value in a that b does not have in the same place. */
function lost(a, b, path = '') {
  if (a && typeof a === 'object') return Object.keys(a).flatMap((k) => (b && typeof b === 'object' && k in b ? lost(a[k], b[k], `${path}.${k}`) : a[k] == null || (Array.isArray(a[k]) && !a[k].length) ? [] : [`${path}.${k}`]));
  const x = a === b ? [] : [`${path}: ${JSON.stringify(a)} is ${JSON.stringify(b)}`]; if (KNOWN_LOST.some(([what, told]) => told.test(x[0]) && seen.add(what))) return []; return x;
}
/* The other tests see all that was written. Here it is what is left on the screen when the finger is up: "Corner moved." once took the place of the rest. */
test('what went away when two corners met is still on the screen after the drag, and Undo brings it back', async () => {
  const T = new Tool('studio-stairs'), { rt } = T, line = () => ({ classList: { toggle() {} }, textContent: '' }), w = rt.vg().find((x) => rt.plan.openings.some((o) => o.wall === x.id)), walls = rt.plan.wallList.length, was = T.text();
  rt.statusEl = line(); rt.modeEl = line(); T.finger('choose', w.a, w.b); await null; T.stop();
  assert.ok(rt.plan.wallList.length < walls, 'the wall is gone'); assert.match(rt.statusEl.textContent, /Too small after the change and removed: walls: 1.*doors and windows: \d.*Undo brings it back/); assert.equal(rt.modeEl.textContent, 'Corner moved.');
  rt.undo(); T.stop(); assert.equal(T.text(), was);
});
/** The tool on top of a saved text, as Home Assistant has it. */
async function opened(text) {
  const S = { text, async read() { return asNew(JSON.parse(this.text)); } }, T = new Tool('studio-stairs'), { rt } = T, saved = await S.read();
  rt.k._readOut = () => S.read(); rt.k._buildAbout = async () => {}; rt.k._source = async () => ({});
  rt.k._others = async (key, f, form) => { if (key !== PLAN_KEY) return {}; const v = form(await S.read()), r = f(v); if (r?.write !== null) S.text = JSON.stringify(form.persist(form(r?.write || v))); return S.read(); };
  rt.plan = planForm(saved); rt.saved = JSON.stringify(rt.drawingPart(rt.plan)); rt.base = rt.cannon(rt.plan); rt.want = rt.plan.use; rt.ulAfterSave = () => {}; rt.dlg.close = () => { rt.dlg.open = false; };
  return { S, T, rt, save: async () => { const b = { dataset: {}, style: {}, classList: { toggle() {}, add() {}, remove() {} }, setAttribute() {}, removeAttribute() {}, getAttribute: () => null }; await rt.save(b); T.stop(); assert.ok(!T.said.some((s) => /Could not/.test(s)), T.said.join(' ')); } };
}
for (const [version, homes] of Object.entries(SAVED)) for (const [name, { stored, exported }] of Object.entries(homes)) {
  test(`a drawing that ${version} saved (${name}) is opened and saved without a field being lost`, async () => {
    const h = await opened(stored); assert.equal(h.rt.changed(), false); await h.save(); assert.deepEqual(lost(JSON.parse(stored), JSON.parse(h.S.text)), [], 'only opened and saved');
    const g = await opened(stored); g.rt.nameRoom(g.rt.plan.room[0], 'Another name'); await g.save(); const now = JSON.parse(g.S.text); assert.ok(g.S.text.includes('Another name'));
    assert.deepEqual(lost(JSON.parse(stored), now).filter((x) => !x.includes('"Another name"')), [], 'changed and saved');
  });
  test(`a file from ${version} (${name}) is opened in an empty home and saved without a field being lost`, async () => {
    const h = await opened(JSON.stringify({ v: 1, use: true, wallList: [] })), { rt } = h, file = JSON.parse(exported), media = (i) => `media-source://media_source/local/sgytor/underlag_new${i}.jpg`;
    rt.ulImport = async (l) => ({ error: 0, out: l.map(({ data, ...u }, i) => ({ ...u, media: media(i) })) }); rt.k._data.drawn = false; rt.want = false;   // a picture goes to Home Assistant, which is not here
    await rt.importAll({ files: [{ name: name + '.json', size: exported.length, text: async () => exported }] }); assert.ok(!h.T.said.some((s) => /Could not/.test(s)), h.T.said.join(' ')); await h.save();
    const { type, version: v, created, ...want } = file; want.underlay = want.underlay.map(({ data, ...u }, i) => ({ ...u, media: media(i) }));
    const p = planForm(await h.S.read()), { kept, ...rest } = want; assert.deepEqual(lost(rest, rt.drawingPart(p)), []); assert.deepEqual(lost(kept || {}, { ...p, ...p.kept }), [], 'what that version did not know');
  });
}
for (const [what] of KNOWN_LOST) test(`known, not mended yet: ${what}`, () => assert.ok(seen.has(what), 'this is mended: take it out of KNOWN_LOST'));
