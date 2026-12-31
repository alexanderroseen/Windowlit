/* A change from an assistant in the drawing tool: the box where it is pasted (plan-paste.js, plan-edit-view.js), one step of Undo (drawer-file.js), and the promises of drawing-promises.mjs. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { HOMES, OFTEN, PROMISES, Tool, numbers, play, report } from './drawing-promises.mjs';
const F = '../custom_components/windowlit/www/windowlit/fn/', { look } = await import(F + 'plan-edit-view.js'), { filMethods } = await import(F + 'drawer-file.js'), { paste, INSTRUCTIONS } = await import(F + 'plan-paste.js'), { seen, stamp } = await import(F + 'plan-edit.js'), { homeText } = await import(F + 'plan-home-text.js');
const CHANGES = Number(process.env.PROMISES_CHANGES) || 300, SEED = Number(process.env.PROMISES_SEED) || 7000, NAME = 'a change from an assistant', answer = (plan, ...changes) => JSON.stringify({ drawing: stamp(seen(plan)), changes });
const see = (T, ...c) => look(T.rt.plan, answer(T.rt.plan, ...c), { areas: T.areas, ...filMethods.namesFor.call(T.rt) }, () => '<svg></svg>'), plain = (h) => h.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');

test(`${CHANGES} random changes, every other one from an assistant: ${Object.values(PROMISES).join(', ')}`, async (t) => {
  let all = 0, mine = 0;
  for (const [i, home] of HOMES.entries()) for (let n = 0, seed = SEED + i * 1000; n < CHANGES / HOMES.length; seed++) {
    const next = numbers(seed), list = Array.from({ length: 24 }, (_, k) => [k % 2 ? OFTEN[Math.floor(next() * OFTEN.length)] : NAME, ...Array.from({ length: 6 }, () => Math.round(next() * 1000) / 1000 % 1)]), r = await play(home, list); n += r.changes; all += r.changes; mine += r.done.filter((s) => s.startsWith('[{')).length;
    if (r.fault) assert.fail((await report(home, list, r.fault.promise)).text); assert.ok(r.changes || n, home);
  }
  assert.ok(mine > CHANGES / 8, `only ${mine} were from an assistant`); t.diagnostic(`${all} changes, ${mine} of them from an assistant`);
});
test('several changes are one step back, and what is said names them', async () => {
  const T = new Tool('flat-2-rooms'), { rt } = T, was = T.text(), steps = rt.hist.length, x = see(T, { do: 'size_room', room: 'hall', wider: 0.3, moves: 'right' }, { do: 'remove_opening', opening: 'f3' }, { do: 'name_room', room: 'hall', name: 'Entrance' }); assert.ok(x.edit.ok); assert.equal(T.text(), was, 'nothing is changed before yes');
  filMethods.useEdit.call(rt, x); await null; T.stop(); assert.equal(rt.hist.length, steps + 1); assert.notEqual(T.text(), was); assert.match(T.said.join(' '), /Changed: .*moved 30 cm.*Undo takes back all of it/); const now = T.text(); rt.undo(); assert.equal(T.text(), was); rt.doAbout(); assert.equal(T.text(), now); T.stop();
});
test('the person sees what is changed, what follows and why something cannot be done, in the words of the tool', () => {
  const T = new Tool('flat-2-rooms'), P = T.rt.plan; P.openings.find((o) => o.id === 'f3').ent = 'binary_sensor.window';
  const x = see(T, { do: 'size_room', room: 'Hall', wider: 0.3, moves: 'right' }, { do: 'remove_opening', opening: 'f3' }), s = plain(x.html); assert.match(s, /Before.*After/); assert.match(s, /What is changed \(2\) Wall 7 moved 30 cm/); assert.match(s, /Hall: the width from 1[.,]90 to 2[.,]20 m/); assert.match(s, /What follows Goes along: rooms: 1/); assert.match(s, /Bathroom: the width from 1[.,]83 to 1[.,]53 m/); assert.match(s, /had the sensor binary_sensor\.window/);
  const no = see(T, { do: 'move_wall', wall: 'i3', by: 0.3, towards: 'down' }, { do: 'add_opening', wall: 'i2', type: 'door', pos: 1.2 }); assert.equal(no.edit.ok, false); assert.match(plain(no.html), /Change 1: Other walls hold these walls.*Change 2: Door between Bedroom and Hall is there already/); assert.doesNotMatch(plain(no.html), /undefined|\{/);
  const bad = see(T, { do: 'name_room', room: 'hall', name: '<img src=x onerror=alert(1)>' }); assert.ok(bad.edit.ok); assert.doesNotMatch(bad.html, /<img/); assert.doesNotMatch(see(T, { do: '<img src=x>' }).html, /<img/); T.stop();
});

/** The box without a page: every part that the box asks for is one object, and is the same one each time. */
function box() {
  const part = () => { const on = {}; return { on, dataset: {}, style: {}, value: '', textContent: '', innerHTML: '', hidden: false, attributes: {}, classList: { add() {}, remove() {}, toggle() {} }, setAttribute() {}, removeAttribute() {}, addEventListener(k, f) { (on[k] ||= []).push(f); }, removeEventListener() {}, focus() {}, select() {}, click() {}, matches: () => false, fire(k, e = {}) { for (const f of on[k] || []) f({ target: this, preventDefault() {}, stopPropagation() {}, ...e }); } }; };
  const parts = new Map(), d = Object.assign(part(), { isConnected: true, dispatchEvent(e) { this.fire(e.type); }, open: false, querySelector: (s) => { if (s === '.ppkopia') return null; if (!parts.has(s)) parts.set(s, part()); return parts.get(s); }, querySelectorAll: () => [], showModal() { this.open = true; }, close() { this.open = false; }, remove() { this.isConnected = false; }, animate: () => ({ finished: Promise.resolve(), addEventListener() {} }) });
  return { d, get: d.querySelector, press: (n) => { const b = d.querySelector(`[data-pp="${n}"]`); b.dataset.pp = n; b.closest = () => b; d.fire('click', { target: b }); return b; } };
}
const wait = async (f) => { for (let i = 0; i < 100 && !f(); i++) await new Promise((r) => setTimeout(r, 20)); assert.ok(f(), String(f)); };
async function opened(T, text) {
  const B = box(), had = globalThis.document, copied = []; globalThis.document = { createElement: () => B.d, activeElement: null, addEventListener() {}, removeEventListener() {} }; Object.defineProperty(globalThis, 'navigator', { value: { clipboard: { writeText: async (s) => { copied.push(s); } } }, configurable: true });
  const root = { getRootNode: () => ({ activeElement: null }), appendChild() {} }, answered = paste({ root, home: { areas: T.areas, ...filMethods.namesFor.call(T.rt) }, text, plan: T.rt.plan, replaces: true }); return { B, copied, answered, end: () => { T.stop(); if (had === undefined) delete globalThis.document; else globalThis.document = had; } };
}
test('the box knows a change from a whole drawing, waits for yes, and gives the home and the faults to copy', async () => {
  const T = new Tool('flat-2-rooms'), was = T.text(), { B, copied, answered, end } = await opened(T, 'Here you are:\n' + answer(T.rt.plan, { do: 'size_room', room: 'Hall', wider: 0.3, moves: 'right' })), use = B.get('[data-pp="use"]'), faults = B.get('[data-pp="faults"]');
  await wait(() => use.textContent === 'Make the change'); assert.equal(use.hidden, false); assert.equal(faults.hidden, true); assert.match(B.d.innerHTML, /Copy my home for a change/); assert.match(B.get('.pput').innerHTML, /<svg/); assert.equal(T.text(), was);
  B.press('home'); await wait(() => copied.length === 1); assert.equal(copied[0], homeText(T.rt.plan));
  B.get('textarea').value = answer(T.rt.plan, { do: 'size_room', room: 'Hall', wider: 0.3 }); B.get('textarea').fire('input'); await wait(() => use.hidden); assert.equal(faults.hidden, false); B.press('faults'); await wait(() => copied.length === 2); assert.match(copied[1], /not changed anything[^]*Change 1 \(size_room\): Two walls can move/);
  B.get('textarea').value = JSON.stringify({ v: 2, walls: [{ id: 'a', a: [0, 0], b: [4, 0] }], rooms: [] }); B.get('textarea').fire('input'); await wait(() => use.textContent === 'Replace the drawing' && !use.hidden);
  B.get('textarea').value = answer(T.rt.plan, { do: 'remove_opening', opening: 'f3' }); B.get('textarea').fire('input'); await wait(() => use.textContent === 'Make the change'); B.press('use'); const r = await answered; assert.ok(r.edit.ok); assert.equal(T.text(), was); filMethods.useEdit.call(T.rt, r); assert.equal(T.rt.plan.openings.some((o) => o.id === 'f3'), false); end();
});
test('no is no', async () => { const T = new Tool('flat-2-rooms'), { B, answered, end } = await opened(T, answer(T.rt.plan, { do: 'remove_opening', opening: 'f3' })); await wait(() => B.get('[data-pp="use"]').textContent === 'Make the change'); B.press('no'); assert.equal(await answered, null); end(); });
test('the instructions say what to do when a home is drawn already, and the text they speak of begins that way', () => { const [, begins] = INSTRUCTIONS.match(/a text that begins with "([^"]+)"/); assert.ok(homeText(new Tool('flat-2-rooms').rt.plan).startsWith(begins)); assert.match(INSTRUCTIONS, /Copy my home for a change/); });
