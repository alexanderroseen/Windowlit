/* Every way out of the drawing tool with something that is not saved. A drawing goes away when it is saved, or when somebody has pressed a button that says so, and never otherwise.
   The tool, its questions, the drafts and the source are the real ones. The page around them is made up here (web-home-file.mjs): no browser is needed, and what is seen is not tried. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { homeAssistant, element, sq, room, load, KEY, planForm, copy, picture, HOMES, web, press, toFile, openFile, open as openFor } from './web-home-file.mjs';

const { default: tool } = await load('drawer.js'), { underlayMethods } = await load('underlay.js'), { krMethods, rvMethods } = await load('drawer-body.js'), { outdoorMethods } = await load('drawer-outdoor.js');
const { haSource, readAndWrite, withStorage } = await import(new URL('../datasource.js', new URL('../custom_components/windowlit/www/windowlit/fn/', import.meta.url)));

// ---- a browser: what it keeps, its questions, and what it tells the page
const LS = (room = Infinity) => { const m = new Map(), s = { m, room, getItem: (k) => m.get(k) ?? null, setItem(k, v) { if (String(v).length > s.room) throw new Error('QuotaExceededError'); m.set(k, String(v)); }, removeItem: (k) => { m.delete(k); }, key: (i) => [...m.keys()][i] ?? null, get length() { return m.size; }, get sg_hus_id() { return m.get('sg_hus_id'); } }; return s; };
let asked = [], answers = [];   // a text is the button that is pressed, null is Escape
document.createElement = (name) => {
  const e = element(name); if (name !== 'dialog') return e;
  e.showModal = () => {
    e.open = true; if (e.className === 'rtdlg') return;
    const text = e.innerHTML.replace(/<style>.*?<\/style>/s, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(), says = answers.length ? answers.shift() : assert.fail('nobody expected the question: ' + text); asked.push(text);
    setTimeout(async () => { if (typeof says === 'function') return says(e); if (says === null) return e.dispatchEvent({ type: 'cancel', preventDefault() {} }); const b = [...e.innerHTML.matchAll(/data-i="(\d)"[^>]*>([^<]+)</g)].find((m) => m[2] === says); assert.ok(b, `${says} is not in: ${text}`); e.dispatchEvent({ type: 'click', target: { closest: () => ({ dataset: { i: b[1] } }) } }); });
  };
  return e;
};
const heard = {}; globalThis.window = { addEventListener: (k, f) => (heard[k] ||= new Set()).add(f), removeEventListener: (k, f) => heard[k]?.delete(f) };
const tell = (type) => { const e = { type, stopped: false, preventDefault() { e.stopped = true; } }; for (const f of heard[type] || []) f(e); return e.stopped; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms)), GO = 'Go on with it', AWAY = 'Throw it away', LOSE = 'Close without saving', STAY = 'Keep drawing';

/** A page with the card in it, over a home. house: which of its houses the page shows. */
function page(ha, box = LS(), { house = '', down = false, wrap = (s) => s } = {}) {
  Object.defineProperty(globalThis, 'localStorage', { value: box, configurable: true }); asked = []; answers = [];
  const p = { ha, box, said: [], built: 0, down }, K = wrap(haSource(() => ha.hass, house, false)), k = { _hass: ha.hass, _hassLive: ha.hass, _data: {}, _fmStorage: {}, shadowRoot: element('root'), isAdmin: () => true, _message(t) { if (t) p.said.push(t); }, _error() {}, _canvas: element('canvas'),
    async _buildAbout() { p.built++; p.t.stop(); }, _source: async () => K, async _readOut(key) { if (p.down) throw new Error('no contact'); return K.readOut(key); }, _others: (key, f, form) => readAndWrite(K, key, f, form) };
  const fresh = () => Object.assign(Object.create(tool), underlayMethods, rvMethods, krMethods, outdoorMethods, { k, admin: true, _mat: {}, _many: {}, _tape: {}, tab(x) { this.activeTab = x; this.view = { s: 40, cx: 0, cz: 0 }; }, adapt() {}, draw() {}, drawSide() {}, updStorey() {}, updHouse() {}, updNorth() {}, modeKey() {}, updTools() { this.keepDraft(); }, r3Upd() {}, r3Close() {}, drawUl() {}, async ulCacha(media, blob) { (this.ulC ||= new Map()).set(media, { blob }); }, ulGroundOnImage() {}, notify(t, wrong) { if (t) p.said.push((wrong ? '! ' : '') + t); } });
  k._ovTakeAway = () => {}; return Object.assign(p, { K, k, t: fresh(), again() { p.t = fresh(); }, async open(...says) { answers.push(...says); await p.t.openUp('draw'); return p.t; } });
}
const draw = (t, name = 'Den', x = 0) => { room(t, sq(x, 0, 4, 3), name); }, names = (t) => t.plan.room.map((r) => r.nameLabel), kept = (box, house = '') => { const d = JSON.parse(box.getItem('windowlit-drawing' + (house && '-' + house))); return d ? [d, ...(d.others || [])].map((x) => JSON.parse(x.plan).room.map((r) => r.nameLabel).join()) : []; }, there = async (p) => planForm(await p.K.readOut(KEY)).room.map((r) => r.nameLabel);
const save = async (p, ...says) => { answers.push(...says); p.t.want = true; p.k._data = { drawn: true }; await p.t.save(element('button')); };
/** A drawing that was left in the middle of it: the page went away. */
async function left(o = {}) { const ha = homeAssistant(), box = LS(), p = page(ha, box, o); draw(await p.open()); tell('pagehide'); p.t.watchPage?.(false); return { ha, box }; }

test('1. Escape on the question, and then Close: the drawing is left, and the question comes again', async () => {
  const { ha, box } = await left(), p = page(ha, box); await p.open(null); assert.match(asked[0], /^Go on with your drawing\?/); assert.deepEqual(names(p.t), []); await p.t.close(); assert.equal(p.t.dlg.open, false); assert.deepEqual(kept(box), ['Den']);
  await p.open(GO); assert.equal(asked.length, 2); assert.deepEqual(names(p.t), ['Den']); answers = [LOSE]; await p.t.close(); assert.deepEqual(kept(box), [], 'now somebody has said yes');
});
test('1b. Go on with it: the drawing is shown at once, on its ground floor, and the page says that it is back', async () => {
  const { ha, box } = await left(), p = page(ha, box); let drawn = 0; const draw0 = p.t.draw; p.t.draw = function (...a) { if (names(this).includes('Den')) drawn++; return draw0?.apply(this, a); }; const said = [], after = p.t.after; p.t.after = function (x, ...a) { said.push(x); return after.call(this, x, ...a); };
  await p.open(GO); assert.deepEqual(names(p.t), ['Den']); assert.ok(said.some((x) => /^Your drawing is back/.test(x)), 'nothing was said'); assert.ok(drawn > 0, 'the drawing that came back was never drawn'); answers = [LOSE]; await p.t.close();
});
test('2. Escape, and another drawing is begun: the first one is not written over, also when the other one is thrown away', async () => {
  const { ha, box } = await left(), p = page(ha, box); draw(await p.open(null), 'Shed'); await wait(450); assert.deepEqual(kept(box), ['Shed', 'Den']); answers = [LOSE]; await p.t.close(); assert.deepEqual(kept(box), ['Den']);
});
test('3. Escape, and another drawing is saved: the first one is still asked about, with what has happened since', async () => {
  const { ha, box } = await left(), p = page(ha, box); draw(await p.open(null), 'Shed'); await save(p); assert.deepEqual(await there(p), ['Shed']); assert.deepEqual(kept(box), ['Den']); p.again();
  await p.open(AWAY); assert.match(asked.at(-1), /The saved drawing has been changed since then\./); assert.deepEqual(kept(box), []); assert.deepEqual(names(p.t), ['Shed']); await p.t.close();
});
test('4. The page is loaded again, or the screen goes dark, right after a wall', async () => {
  for (const goes of [() => tell('pagehide'), () => document.dispatchEvent({ type: 'visibilitychange' })]) { const box = LS(), p = page(homeAssistant(), box); draw(await p.open()); assert.deepEqual(kept(box), []); goes(); assert.deepEqual(kept(box), ['Den']); p.t.watchPage?.(false); assert.equal(heard.pagehide?.size, 0, 'nothing listens afterwards'); }
});
test('5. The card is built again, or the page shows another view, right after a wall', async () => {
  const box = LS(), p = page(homeAssistant(), box); draw(await p.open()); p.t.stop(); assert.deepEqual(kept(box), ['Den']); p.again(); await p.open(GO); assert.deepEqual(names(p.t), ['Den']); p.t.stop();
});
test('6. Close with something that is not saved: Escape and Keep drawing go on, and only the red button throws it away', async () => {
  const box = LS(), p = page(homeAssistant(), box); draw(await p.open()); for (const says of [null, STAY]) { answers = [says]; await p.t.close(); assert.equal(p.t.dlg.open, true); tell('pagehide'); assert.deepEqual(kept(box), ['Den']); }
  answers = [LOSE]; await p.t.close(); assert.equal(p.t.dlg.open, false); assert.deepEqual(kept(box), []);
});
test('7. A full browser: it is said once, the page keeps the drawing, and asks before it is left', async () => {
  const box = LS(40), p = page(homeAssistant(), box); draw(await p.open()); await wait(450); draw(p.t, 'Shed', 6); await wait(450); assert.equal(p.said.filter((t) => /no room to keep what is not saved/.test(t)).length, 1); assert.equal(tell('beforeunload'), true);
  p.t.stop(); p.again(); await p.open(GO); assert.deepEqual(names(p.t), ['Den', 'Shed']); await save(p); assert.deepEqual(await there(p), ['Den', 'Shed']); assert.equal(tell('beforeunload'), false); assert.deepEqual(kept(box), []);
  const old = page(homeAssistant(), LS()); draw(await old.open()); tell('pagehide'); old.box.room = 40; draw(old.t, 'Shed', 6); await wait(450); assert.equal(old.box.m.size, 1, 'what the browser has already is left'); assert.equal(kept(old.box).length, 1); old.box.room = Infinity; answers = [LOSE]; await old.t.close(); assert.deepEqual(kept(old.box), []); assert.equal(tell('beforeunload'), false, 'a browser with room never asks');
});
test('8. Two tabs draw at the same time: neither writes over the other, nor takes it along when it is saved or closed', async () => {
  const ha = homeAssistant(), box = LS(), a = page(ha, box), b = page(ha, box); draw(await a.open()); draw(await b.open(), 'Shed'); await wait(450); assert.deepEqual(kept(box).sort(), ['Den', 'Shed']);
  await save(b); assert.deepEqual(kept(box), ['Den']); a.t.undo(); await wait(450); assert.deepEqual(kept(box), [], 'undone by the one who drew it');
  a.t.doAbout(); await save(a); assert.match(a.t.collisionEl.innerHTML, /changed on another screen/); assert.deepEqual(await there(a), ['Shed']); assert.equal(a.t.dlg.open, true); a.t.stop(); assert.deepEqual(kept(box), ['Den']);
});
test('9. Another tab changes house: the drawing belongs to the house it was drawn in', async () => {
  const box = LS(), p = page(homeAssistant(), box); await p.open(); box.setItem('sg_hus_id', 'cabin'); draw(p.t); await wait(450); assert.deepEqual([kept(box), kept(box, 'cabin')], [['Den'], []]); p.t.stop();
  const q = page(p.ha, box, { house: 'cabin' }); await q.open(); assert.deepEqual(asked, [], 'nothing of the main house is offered here'); await q.t.close(); assert.deepEqual(kept(box), ['Den']);
});
test('10. Home Assistant starts again: what cannot be read is no reason to throw anything away, and nothing is written over', async () => {
  const ha = homeAssistant(), box = LS(), a = page(ha, box); draw(await a.open(), 'Saved'); await save(a); a.again(); draw(await a.open(), 'New', 6); tell('pagehide'); a.t.watchPage?.(false);
  const p = page(ha, box, { down: true }); await p.open(null); assert.doesNotMatch(asked[0], /has been changed/); await p.t.close(); assert.deepEqual(kept(box), ['Saved,New']);
  await p.open(GO); p.down = false; await save(p); assert.deepEqual(await there(p), ['Saved', 'New'], 'it began from what is saved, so there is nothing to ask'); assert.deepEqual(kept(box), []);
});
test('11. Somebody else has saved meanwhile: the drawing is still there, and saving it asks first', async () => {
  const { ha, box } = await left(), other = page(ha, LS()); draw(await other.open(), 'Theirs'); await save(other);
  const p = page(ha, box); await p.open(GO); assert.match(asked[0], /The saved drawing has been changed since then\./); await save(p); assert.deepEqual(await there(p), ['Theirs']); assert.match(p.t.collisionEl.innerHTML, /Save mine anyway/); assert.deepEqual(kept(box), ['Den']);
  await p.t.save(element('button'), true); assert.deepEqual(await there(p), ['Den']); assert.deepEqual(kept(box), []);
});
test('12. The other screen\'s drawing is shown, and the tool is closed: mine is left. After Undo there is one of it', async () => {
  const { ha, box } = await left(), other = page(ha, LS()); draw(await other.open(), 'Theirs'); await save(other); const p = page(ha, box); await p.open(GO); await save(p); p.t.collisionRetrieve(); assert.deepEqual(names(p.t), ['Theirs']); await p.t.close(); assert.equal(asked.length, 1); assert.deepEqual(kept(box), ['Den']);
  await p.open(GO); await save(p); p.t.collisionRetrieve(); p.t.undo(); assert.deepEqual(names(p.t), ['Den']); await wait(450); assert.deepEqual(kept(box), ['Den']); await save(p); assert.deepEqual(await there(p), ['Den']); assert.deepEqual(kept(box), []);
});
test('13. Something is drawn while Save is on its way: it is not taken for saved', async () => {
  const ha = homeAssistant(), box = LS(), p = page(ha, box), call = ha.hass.callWS; draw(await p.open()); let once = true;
  ha.hass.callWS = async (m) => { const r = await call(m); if (once && m.type === 'windowlit/write' && m.key === KEY) { once = false; draw(p.t, 'Late', 6); } return r; };
  await save(p); assert.deepEqual(await there(p), ['Den']); assert.match(p.said.at(-1), /^! Saved, but not what you changed while it was being saved/); assert.equal(p.t.dlg.open, true); assert.deepEqual(kept(box), ['Den,Late']);
  await save(p); assert.deepEqual(await there(p), ['Den', 'Late']); assert.equal(p.t.dlg?.open ?? false, false); assert.deepEqual(kept(box), []); assert.equal(p.built, 1);
});
test('14. Save fails: the drawing is in the tool and in the browser, and can be saved again', async () => {
  const ha = homeAssistant(), box = LS(), p = page(ha, box), call = ha.hass.callWS; draw(await p.open()); await wait(450); ha.hass.callWS = async (m) => { if (m.type === 'windowlit/write') throw Object.assign(new Error('full'), { code: 'not_saved' }); return call(m); };
  await save(p); assert.match(p.said.at(-1), /^! Could not save/); assert.deepEqual(kept(box), ['Den']); assert.equal(p.t.dlg.open, true); ha.hass.callWS = call; await save(p); assert.deepEqual(await there(p), ['Den']); assert.deepEqual(kept(box), []);
});
test('15. Go on with it, Undo, and Close: that is no yes, so it is asked about again', async () => {
  const { ha, box } = await left(), p = page(ha, box); await p.open(GO); p.t.undo(); assert.deepEqual(names(p.t), []); await p.t.close(); assert.equal(asked.length, 1); assert.deepEqual(kept(box), ['Den']);
});
test('16. A drawing that has been left for a year is still there', async () => {
  const { ha, box } = await left(), k = [...box.m.keys()][0], d = JSON.parse(box.getItem(k)); d.at -= 365 * 864e5; delete d.id; box.setItem(k, JSON.stringify(d)); const p = page(ha, box); await p.open(GO); assert.deepEqual(names(p.t), ['Den'], 'also one from before the drafts had names'); await save(p); assert.deepEqual(kept(box), []);
});
test('17. The question is taken away by the page itself: the drawing is left', async () => {
  const { ha, box } = await left(), p = page(ha, box), { closeDialog } = await load('style.js'); await p.open((d) => { p.t.stop(); closeDialog(d); }); assert.deepEqual(kept(box), ['Den']);
});

test('whoever only draws and saves is asked nothing, and nothing is left in the browser', async () => {
  const box = LS(), p = page(homeAssistant(), box); for (const [i, n] of ['One', 'Two', 'Three'].entries()) { draw(await p.open(), n, i * 6); if (i) { p.t.undo(); p.t.doAbout(); await wait(450); } await save(p); p.again(); }
  await p.open(); await p.t.close(); assert.deepEqual(asked, []); assert.equal(box.m.size, 0); assert.deepEqual(await there(p), ['One', 'Two', 'Three']);
});

test('the furniture and the lamps of a file that is not saved come back with the drawing', async () => {
  const box = LS(), p = page(homeAssistant(), box); await p.open(); draw(p.t); p.t.newFurniture = { own: { furniture: { fm_a: { type: 'sofa' } }, surfaces: {} }, walls: new Set(['w']) }; p.t.newLamps = { list: [{ ent: 'light.a', x: 1, z: 1, y: 2 }], walls: new Set(['w']) }; const { newFurniture, newLamps } = p.t; p.t.stop(); p.again(); await p.open(GO); assert.deepEqual([p.t.newFurniture, p.t.newLamps], [newFurniture, newLamps]); p.t.stop();
});

test('a picture under a drawing that is not saved is left in the folder with it, and goes when the drawing is thrown away', async () => {
  const start = async () => { const ha = homeAssistant(), box = LS(), p = page(ha, box); draw(await p.open()); await picture(p.t, '900x900', 'plan', 0, {}).catch((e) => assert.fail(`${e} ${p.said.join()}`)); return { ha, box, p, name: [...ha.media.keys()][0] }; }, has = async (x) => { await wait(60); return x.ha.media.has(x.name); };
  const a = await start(); a.p.t.stop(); a.p.t.ulAtClose(); assert.equal(await has(a), true, 'the card was built again'); a.p.again(); await a.p.open(GO); assert.equal(a.p.t.plan.underlay.length, 1); a.p.t.stop();
  const b = await start(); tell('pagehide'); b.p.t.stop(); const q = page(b.ha, b.box); draw(await q.open(null), 'Shed'); await save(q); assert.equal(await has(b), true, 'another drawing was saved'); q.again(); await q.open(GO); await q.t.save(element('button'), true); q.t.stop();
  const c = await start(); answers = [LOSE]; await c.p.t.close(); assert.equal(await has(c), false, 'somebody said yes');
});
test('the picture under a drawing that can still be restored is left, and one that nothing has goes', async () => {
  const ha = homeAssistant(), p = page(ha); draw(await p.open()); await picture(p.t, '900x900', 'plan', 0, {}); await save(p); const [name] = ha.media.keys(); p.again(); await p.open(); await picture(p.t, '800x800', 'second', 0, {}); const [, second] = ha.media.keys(); await picture(p.t, '700x700', 'third', 0, {}); await save(p); await wait(60);
  assert.deepEqual([...ha.media.keys()].map((k) => k === name || k !== second), [true, true], 'the first is in a restore point, the second was only tried');
  const { readPoints, restorePoint } = await import(new URL('../datasource.js', new URL('../custom_components/windowlit/www/windowlit/fn/', import.meta.url))), [point] = (await readPoints(p.K)).points; await restorePoint(p.K, point); assert.equal(planForm(await p.K.readOut(KEY)).underlay[0].media.split('/').pop(), name); assert.ok(ha.media.has(name));
});

test('where a drawing is saved is said as it is: in this browser, or in Home Assistant', async () => {
  for (const [wrap, here] of [[(s) => s, false], [(s) => withStorage(s, (() => { const m = new Map(); return { readOut: async (k) => m.get(k) ?? null, writeTo: async (k, v) => { m.set(k, v); }, follow() {}, canWriteTo: () => true }; })()), true], [(s) => Object.assign(Object.create(s), { type: 'demo' }), true]]) {
    const p = page(homeAssistant(), LS(), { wrap }), t = await p.open(); draw(t); assert.equal(/all screens/.test(t.useHtml()), !here); await save(p); assert.equal(/in this browser only/.test(p.said.at(-1)), here, p.said.at(-1)); if (here) assert.doesNotMatch(p.said.join(), /in HA|all screens/);
  }
});

// ---- a file: out, in, and out again
const same = (t) => t.replace(/^ "created": .*\n/m, ''), ITEMS = () => ({ fm_cab00001: { type: 'baseCabinet', nameLabel: 'Base cabinet', m: [60, 60, 90], f: ['#e2dbce', '#665443'], x: 9.1, y: 0, z: 0.4, aimDir: 0 } }), YARD = [{ id: 'spa-1', kind: 'spa', x: -3, z: 4, rotation: 30, w: 1.8, d: 1.8, h: 0.9 }];
async function house(more) { const m = await web(); await HOMES['an L on two floors'](m); const p = await press(m), ha = homeAssistant(); p.underlay = []; ha.kept[KEY] = { value: { ...copy(p), ...more }, version: 1 }; return ha; }
for (const [what, more] of [['nothing more', {}], ['its own furniture', { items: ITEMS() }], ['things in its yard', { yard: YARD }], ['a place of its own', { origin: [12.5, -3.25] }], ['all of it', { items: ITEMS(), yard: YARD, origin: [12.5, -3.25] }]]) test(`a house with ${what} is the same out and in, letter for letter`, async () => {
  const a = await openFor((await house(more)).hass), text = await toFile(a), x = JSON.parse(text); for (const k of ['items', 'yard', 'origin']) assert.deepEqual(x[k], more[k], k); assert.equal('brought' in x, false);
  const ha = homeAssistant(), n = await openFor(ha.hass); await openFile(n, text); assert.equal(same(await toFile(n)), same(text), 'before it is saved'); const p = await press(n); for (const k of ['items', 'yard', 'origin']) assert.deepEqual(p[k], more[k], k); assert.equal(JSON.stringify(ha.kept[KEY].value).includes('brought'), false);
  assert.equal(same(await toFile(n)), same(text), 'after it is saved'); assert.equal(same(await toFile(await openFor(ha.hass))), same(text), 'when the tool is opened again');
});
test('things that come with a file: Undo takes them back, another floor takes them along, and a file without any leaves those of the home', async () => {
  const text = await toFile(await openFor((await house({ items: ITEMS(), yard: YARD })).hass)), ha = homeAssistant(), n = await openFor(ha.hass); room(n, sq(0, 0, 3, 3), 'Mine'); answers = ['Replace the drawing']; await openFile(n, text); assert.ok(n.plan.brought); n.undo(); const mine = await press(n); assert.deepEqual([mine.room[0].nameLabel, mine.items, mine.yard], ['Mine', undefined, undefined]);
  const b = homeAssistant(), q = await openFor(b.hass); await openFile(q, text); q.before(); q.plan.bodyList[0].floor = 0.2; q.after(''); const p = await press(q); assert.equal(Math.round(100 * (p.items.fm_cab00001.y - 0)), 20); assert.deepEqual(p.yard, YARD);
  const plain = JSON.parse(text); delete plain.items; delete plain.yard; const o = await openFor(b.hass); answers = ['Replace the drawing']; await openFile(o, JSON.stringify(plain)); assert.deepEqual((await press(o)).yard, YARD);
});
test('a thing in the yard stands turned as it was, under the name its field has when it is read from Home Assistant', async () => {
  const { normYard } = await load('planbygge-yard.js'); for (const field of ['rot', 'rotation']) assert.equal(normYard([{ id: 'a', kind: 'spa', x: 0, z: 0, [field]: 30 }])[0].rot, 30, field);
});
