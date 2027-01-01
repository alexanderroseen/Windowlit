/* A change of the drawing asked of the AI in Home Assistant (plan-ask.js, plan-paste.js): who is asked, what goes out and when, one more try, a question back, and that nothing is changed without a yes. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const F = '../custom_components/windowlit/www/windowlit/fn/', A = await import(F + 'plan-ask.js'), { homeText, replyEdit } = await import(F + 'plan-home-text.js'), { edit, stamp, seen } = await import(F + 'plan-edit.js'), { check } = await import(F + 'plan-check.js'), { INSTRUCTIONS } = await import(F + 'plan-paste.js');
const plan = check(INSTRUCTIONS.slice(INSTRUCTIONS.indexOf('Example:\n') + 9), {}).plan, word = stamp(seen(plan));
const task = (id, f, state = 'unknown') => ({ entity_id: 'ai_task.' + id, state, attributes: { friendly_name: id, supported_features: f } });
function home(answers, admin = true) { const sent = []; return { sent, user: { is_admin: admin }, states: Object.fromEntries([task('thinks', 1), task('draws', 4), task('away', 1, 'unavailable'), task('both', 3)].map((s) => [s.entity_id, s])),
  callWS: async (m) => { sent.push(m); const a = answers.shift(); if (a instanceof Error) throw a; return { response: { data: a } }; } }; }
/** The box without a page: the fields that the asker reads and writes. */
function box(h, wish, more = {}) {
  const el = (o = {}) => ({ value: '', textContent: '', attrs: {}, setAttribute(k, v) { this.attrs[k] = v; }, focus() { this.focused = true; }, ...o }), all = { '#pp-wish': el({ value: wish }), '.ppas': el(), '[data-pp="ask"]': el() }, got = [];
  const a = new A.Asker({ q: (s) => all[s] || null, h, list: A.thinkers(h), text: async () => homeText(plan), look: (s) => { const r = edit(plan, s, {}); return r && { edit: r }; }, reply: (r) => replyEdit(r, plan), got: (s) => got.push(s), ...more }); return { a, all, got };
}
const GOOD = (room = 'living') => JSON.stringify({ drawing: word, changes: [{ do: 'name_room', room, name: 'Lounge' }] });

test('only an AI that can answer, and only for an administrator', () => {
  const h = home([]); assert.deepEqual(A.thinkers(h).map((r) => r.id), ['ai_task.both', 'ai_task.thinks']); assert.deepEqual(A.thinkers(home([], false)), []); assert.deepEqual(A.thinkers(null), []); assert.equal(A.html([]), '');
  assert.match(A.html([{ id: 'ai_task.x', name: 'My <b>AI' }]), /This is sent to My &lt;b&gt;AI/); assert.doesNotMatch(A.html([{ id: 'a', name: 'b' }]), /<select/);
});
test('the wish and the drawing go out, and the AI is told that it cannot ask as in a talk', async () => {
  const h = home([GOOD()]), { a, got } = box(h, '  Call the living room Lounge '); await a.send(); assert.equal(h.sent.length, 1); assert.deepEqual(got, [GOOD()]);
  const d = h.sent[0].service_data; assert.equal(h.sent[0].service, 'generate_data'); assert.equal(d.attachments, undefined); assert.match(d.instructions, /You cannot talk with me/); assert.doesNotMatch(d.instructions, /ask me first/); assert.ok(d.instructions.endsWith('What I want:\n\nCall the living room Lounge')); assert.ok(d.instructions.includes(word));
  assert.throws(() => A.askText('something else', 'x'));
});
test('an answer that cannot be used is asked about once, with what is wrong, and then shown as it is', async () => {
  const h = home([GOOD('attic'), GOOD()]), x = box(h, 'w'); await x.a.send(); assert.equal(h.sent.length, 2); assert.match(h.sent[1].service_data.instructions, /Your last answer:\n\n\{[^]*attic[^]*This is not right yet/); assert.deepEqual(x.got, [GOOD()]);
  const h2 = home([GOOD('attic'), GOOD('cellar'), GOOD()]), y = box(h2, 'w'); await y.a.send(); assert.equal(h2.sent.length, 2); assert.deepEqual(y.got, [GOOD('cellar')]);
  const h3 = home(['I would love to help!', GOOD()]), z = box(h3, 'w'); await z.a.send(); assert.match(h3.sent[1].service_data.instructions, /not the JSON object/); assert.deepEqual(z.got, [GOOD()]);
});
test('a question is shown as words, and the wish is there to be added to', async () => {
  const x = box(home(['```json\n{"question":"Which wall?"}\n```']), 'wider'); await x.a.send(); assert.match(x.all['.ppas'].textContent, /Which wall\?/); assert.ok(x.all['#pp-wish'].focused); assert.deepEqual(x.got, []); assert.equal(x.all['[data-pp="ask"]'].attrs['aria-busy'], 'false');
  assert.equal(A.questionIn(JSON.stringify({ question: 'a', changes: [] })), ''); assert.equal(A.questionIn('{{'), ''); assert.equal(A.questionIn('{"question":7}'), '');
});
test('nothing goes out for an empty wish or twice at once, and a failure is said', async () => {
  const h = home([]), x = box(h, '  '); await x.a.send(); assert.equal(h.sent.length, 0); assert.match(x.all['.ppas'].textContent, /Write what/);
  const h2 = home([GOOD(), GOOD()]), y = box(h2, 'w'); await Promise.all([y.a.send(), y.a.send()]); assert.equal(h2.sent.length, 1);
  const z = box(home([new Error('quota')]), 'w'); await z.a.send(); assert.match(z.all['.ppas'].textContent, /could not be asked: quota/); const e = box(home(['']), 'w'); await e.a.send(); assert.match(e.all['.ppas'].textContent, /no answer/);
});
test('a box that is closed gets nothing, and an answer waits for a yes', async () => {
  const x = box(home([GOOD()]), 'w'), p = x.a.send(); x.a.end(); await p; assert.deepEqual(x.got, []);
  const text = readFileSync(new URL(F + 'plan-paste.js', import.meta.url), 'utf8'), got = text.slice(text.indexOf('got: (s) => {')); assert.match(got.slice(0, 200), /^got: \(s\) => \{ fromPhoto = false; area\.value = s; show\(\); landedIn\(\); \}/); assert.match(text, /A\?\.end\(\)/);
  assert.match(text, /area = q\("#pp-t"\)/, 'the answer goes to its own field, and the wish stays');
});
