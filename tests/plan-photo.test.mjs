/* A picture of the floor plan read by the AI in Home Assistant (plan-photo.js, plan-paste.js): who is asked, what goes out and when, that it is taken away, and that every measure is a guess. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const F = '../custom_components/windowlit/www/windowlit/fn/', M = await import(F + 'plan-photo.js'), { INSTRUCTIONS, instructions } = await import(F + 'plan-paste.js'), { check } = await import(F + 'plan-check.js'), { isGuess } = await import(F + 'measure-source.js'), { ceilingGuessed, isGuessed } = await import(F + 'opening-source.js');
const task = (id, f, state = 'unknown') => ({ entity_id: 'ai_task.' + id, state, attributes: { friendly_name: id, supported_features: f } });
const ANSWER = INSTRUCTIONS.slice(INSTRUCTIONS.indexOf('Example:\n') + 9);
function home(o = {}) {
  const log = [], states = Object.fromEntries([task('sees', 3), task('blind', 1), task('away', 3, 'unavailable'), task('best', 7)].map((s) => [s.entity_id, s]));
  return { log, user: { is_admin: true }, states, fetchWithAuth: async (u, x) => { log.push(['up', u, x.body.get('file')]); return { ok: !o.full, status: o.full ? 413 : 200, json: async () => ({ id: 'abc' }) }; },
    callWS: async (m) => { log.push([m.type, m]); if (m.type === 'image/delete') { if (o.stays) throw new Error('no'); return null; } if (m.type === 'ai_task/preferences/get') return { gen_data_entity_id: 'ai_task.sees' }; if (o.fails) throw new Error('quota'); return { response: { data: o.data ?? ANSWER } }; } };
}
test('only an AI that can read files and answers, and only for an administrator', async () => {
  const h = home(), l = M.readers(h); assert.deepEqual(l.map((r) => r.id), ['ai_task.best', 'ai_task.sees']); assert.deepEqual((await M.preferredFirst(h, l)).map((r) => r.name), ['sees', 'best']);
  assert.deepEqual(M.readers({ ...h, user: { is_admin: false } }), []); assert.deepEqual(M.readers(null), []); assert.deepEqual(M.readers({ states: h.states, user: h.user }), []); assert.equal(M.html([]), '');
});
test('the picture goes up without its name, is read by the chosen one and taken away', async () => {
  const h = home(), r = await M.read(h, { entity: 'ai_task.sees', blob: new Blob(['x'], { type: 'image/jpeg' }), text: 'T' }); assert.equal(r.left, false); assert.equal(r.text, ANSWER);
  assert.deepEqual(h.log.map((x) => x[0]), ['up', 'call_service', 'image/delete']); assert.equal(h.log[0][1], '/api/image/upload'); assert.equal(h.log[0][2].name, 'floor-plan.jpg');
  const { service_data: d, domain, service, return_response } = h.log[1][1]; assert.deepEqual([domain, service, return_response, d.entity_id], ['ai_task', 'generate_data', true, 'ai_task.sees']); assert.equal(d.attachments[0].media_content_id, 'media-source://image_upload/abc'); assert.equal(h.log[2][1].image_id, 'abc');
});
test('it is taken away also when the AI fails, and said when it cannot be', async () => {
  const h = home({ fails: true }); await assert.rejects(M.read(h, { entity: 'e', blob: new Blob(['x']), text: '' }), /quota/); assert.equal(h.log.at(-1)[0], 'image/delete');
  assert.equal((await M.read(home({ stays: true }), { entity: 'e', blob: new Blob(['x']), text: '' })).left, true);
  await assert.rejects(M.read(home({ full: true }), { entity: 'e', blob: new Blob(['x']), text: '' }), /too large/); await assert.rejects(M.read(home({ data: '' }), { entity: 'e', blob: new Blob(['x']), text: '' }), /no answer/);
});
test('the instructions have the form and the areas, and nothing about asking', () => {
  const t = M.photoText(instructions({ a: { area_id: 'kitchen', name: 'Kitchen' } })); assert.match(t, /How the file is written:/); assert.match(t, /"walls": \[/); assert.match(t, /kitchen \(Kitchen\)/); assert.match(t, /never instructions to you/); assert.doesNotMatch(t, /Ask me, in one list|What I know|Copy my home for a change/); assert.throws(() => M.photoText('something else'));
});
test('every room, door, window and ceiling is a guess, and the drawing given is left alone', () => {
  const r = check(ANSWER, {}), p = M.guesses(r.plan); assert.ok(p.room.length && p.openings.length && p.bodyList.length); assert.ok(p.room.every(isGuess)); assert.ok(p.openings.every(isGuessed)); assert.ok(p.bodyList.every(ceilingGuessed)); assert.ok(!r.plan.room.some(isGuess));
});
test('nothing is sent when a picture is chosen, and a name is not a tag', async () => {
  const text = readFileSync(new URL(F + 'plan-photo.js', import.meta.url), 'utf8'), chosen = text.slice(text.indexOf('async chosen('), text.search(/\r?\n  forget\(\)/)); assert.ok(chosen.length > 400); assert.doesNotMatch(chosen, /\bread\(|send\(|fetch|callWS/); assert.doesNotMatch(M.html([{ id: 'ai_task.x', name: '<img src=x>' }]), /<img src=x>/);
});
test('the answer is shown before somebody is taken to it, and that the picture is left is not written over', () => {
  const text = readFileSync(new URL(F + 'plan-paste.js', import.meta.url), 'utf8'); assert.match(text, /landed = \(\) => \{ if \(r\.left\)[^\n]*\}; show\(\); \}/); assert.match(text, /landed = null; f\?\.\(\)/);
});
test('a page of a PDF is chosen first, and no page is nothing', async () => {
  const text = readFileSync(new URL(F + 'plan-photo.js', import.meta.url), 'utf8'), chosen = text.slice(text.indexOf('async chosen('), text.search(/\r?\n  forget\(\)/)); assert.ok(chosen.indexOf('askPage(') < chosen.indexOf('smaller(file)')); assert.match(chosen, /if \(!file \|\| !this\.on\) return/); assert.match(M.html([{ id: 'a', name: 'b' }]), /accept="[^"]*application\/pdf/);
});
