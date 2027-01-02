/* Two proposals of the same house. The tool, the page with the proposals, the drafts, the questions and the source are the real ones, and the home is made up here (web-home-file.mjs). What it looks like is not tried. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { homeAssistant, element, load } from './web-home-file.mjs';

const W = '../custom_components/windowlit/www/windowlit/', F = W + 'fn/', at = (p) => new URL(p, import.meta.url), copy = (x) => JSON.parse(JSON.stringify(x));
const { default: tool } = await load('drawer.js'), { underlayMethods } = await load('underlay.js'), { krMethods, rvMethods } = await load('drawer-body.js'), { outdoorMethods } = await load('drawer-outdoor.js');
const H = await load('house-proposals.js'), V = await load('house-proposals-view.js'), P = await load('drawer-proposal.js'), T = await load('proposal-things.js'), G = await load('ground-follow.js'), { planForm, planToStorage } = await load('planbuild-format.js'), { shiftOf } = await load('house-place.js'), { difference } = await load('plan-diff.js'), K = await load('kit.js'), { axes } = await load('wall-surfaces.js');
const D = await import(at(W + 'datasource.js')), { haSource, readAndWrite, KEYS } = D; await K.types(); await K.templates();
const home = (name) => JSON.parse(readFileSync(at('../demo_homes/' + name + '.json')));

// ---- a page: buttons are pressed by what stands on them
const LS = () => { const m = new Map(); return { m, getItem: (k) => m.get(k) ?? null, setItem: (k, v) => { m.set(k, String(v)); }, removeItem: (k) => { m.delete(k); }, key: (i) => [...m.keys()][i] ?? null, get length() { return m.size; } }; };
const strip = (s) => s.replace(/<style>.*?<\/style>/gs, '').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
let asked = [], answers = [], box = null;   // box: the page with the proposals when it is open
document.createElement = (name) => {
  const e = element(name); if (name !== 'dialog') return e; e.focus = () => {}; const fields = {};
  e.querySelector = (s) => { const id = /^#([\w-]+)$/.exec(s)?.[1]; if (s === '[data-hp-first]') return /data-hp-first/.test(e.innerHTML) ? (fields.first ||= Object.assign(element('x'), { checked: true })) : null; if (id) return new RegExp(`id="${id}"`).test(e.innerHTML || '') ? (fields[id] ||= Object.assign(element('x'), { id, value: new RegExp(`id="${id}"[^>]*value="([^"]*)"`).exec(e.innerHTML)?.[1] || '' })) : null; return e.className !== 'ppruta' ? element('x') : /status/.test(s) ? (fields.status ||= element('p')) : null; };
  e.showModal = () => {
    e.open = true; if (e.className === 'rtdlg') return; if (e.className === 'ppruta') { box = e; e.fields = fields; return; }
    const text = strip(e.innerHTML), says = answers.length ? answers.shift() : assert.fail('nobody expected the question: ' + text); asked.push(text);
    setTimeout(() => { if (says === null) return e.dispatchEvent({ type: 'cancel', preventDefault() {} }); const b = [...e.innerHTML.matchAll(/data-i="(\d)"[^>]*>([^<]+)</g)].find((m) => m[2] === says); assert.ok(b, `${says} is not in: ${text}`); e.dispatchEvent({ type: 'click', target: { closest: () => ({ dataset: { i: b[1] } }) } }); });
  };
  const shut = e.close; e.close = () => { shut(); if (box === e) box = null; e.dispatchEvent({ type: 'close' }); }; return e;
};
globalThis.window = { addEventListener() {}, removeEventListener() {} };
let open0 = null;   // the page before this one: its timers write in the browser that is there now
const DRAFT = /^windowlit-(drawing|proposal)/;
/** A page with the card over a home that has a drawing, furniture and lamps. */
function page(ha, store = LS(), { house = '' } = {}) {
  open0?.t.dlg && open0.t.stop(); Object.defineProperty(globalThis, 'localStorage', { value: store, configurable: true }); asked = []; answers = []; box = null;
  const p = { ha, store, said: [], built: 0, errors: [] }, S = haSource(() => ha.hass, house, false), k = { _hass: ha.hass, _hassLive: ha.hass, _data: { drawn: true }, _fmStorage: {}, _lampPos: {}, shadowRoot: element('root'), isAdmin: () => true, _message() {}, _error(w, e) { p.errors.push([w, e]); }, _canvas: element('canvas'), _ovTakeAway() {},
    async _buildAbout() { p.built++; }, _source: async () => S, _readOut: (key) => S.readOut(key), _others: (key, f, form) => readAndWrite(S, key, f, form) };
  const fresh = () => Object.assign(Object.create(tool), underlayMethods, rvMethods, krMethods, outdoorMethods, { k, admin: true, _mat: {}, _many: {}, _tape: {}, tab(x) { this.activeTab = x; this.view = { s: 40, cx: 0, cz: 0 }; }, adapt() {}, draw() {}, drawSide() {}, updStorey() {}, updHouse() {}, updNorth() {}, modeKey() {}, r3Upd() {}, r3Close() {}, drawUl() {}, updHint() {}, updSteps() {}, ulCancel() {}, ulAtClose() {}, r3Aside() {}, notify(t, wrong) { if (t) p.said.push((wrong ? '! ' : '') + t); } });
  open0 = p; return Object.assign(p, { S, k, t: fresh(), again() { p.t.dlg = null; p.t = fresh(); }, async open(...says) { answers.push(...says); await p.t.openUp('draw'); return p.t; } });
}
const pressed = async (what, data = {}) => { const d = box, e = { type: 'click', stopPropagation() {}, target: { closest: () => ({ dataset: { hp: what, ...data } }), dataset: {} } }; assert.ok(d, 'the page is not open'); d.dispatchEvent(e); for (let i = 0; i < 400; i++) { await new Promise((r) => setTimeout(r, 5)); if (!busy(d)) return; } };
const quiet = { n: 0 }, busy = () => (quiet.n++ % 6) !== 5;   // the page works for some turns
async function until(f, what) { for (let i = 0; i < 1500; i++) { if (f()) return; await new Promise((r) => setTimeout(r, 4)); } assert.fail('never: ' + what + '. ' + (box ? strip(box.innerHTML).slice(0, 400) : 'no page')); }
const proposals = async (p) => { await V.open(p.t); assert.ok(box); };
const make = async (p, name, from) => { await proposals(p); box.querySelector('#hp-n').value = name; if (from) box.querySelector('#hp-f').value = from; await pressed('make'); await until(() => p.t.proposal?.name === name && !box, 'the proposal ' + name); return p.t.proposal.id; };
/** Everything in the home but the proposals, as text. */
const homeText = (ha) => JSON.stringify(Object.entries(ha.kept).filter(([k]) => k !== H.PROPOSALS_KEY).sort(([a], [b]) => (a < b ? -1 : 1)));
const values = (ha) => JSON.stringify(Object.entries(ha.kept).filter(([k, v]) => ![H.PROPOSALS_KEY, 'sg_aterstallning', 'sg_drawing_names'].includes(k) && v.value != null).map(([k, v]) => [k, v.value]).sort(([a], [b]) => (a < b ? -1 : 1)));
const kitchen = (plan) => plan.room.find((r) => /kitchen/i.test(r.nameLabel)) || plan.room[0], midOf = (P) => [0, 1].map((k) => (Math.min(...P.map((p) => p[k])) + Math.max(...P.map((p) => p[k]))) / 2);
/** A home with a kitchen: cabinets that belong to the drawing, others beside it, and a lamp. */
function kitchenHome(name = 'villa-1-storey') {
  const ha = homeAssistant(), raw = home(name), plan = planForm(copy(raw)), [dx, dz] = shiftOf(plan), [x, z] = midOf(kitchen(plan).p), type = 'baseCabinet';
  const put = (key, value) => { ha.kept[key] = { value: copy(value), version: 1 }; };
  put('sg_planritning', { ...raw, use: true }); put('sg_foremal', { fm_fridge01: { type, nameLabel: 'Fridge', x: x + dx, y: 0.04, z: z + dz, aimDir: 0, m: [60, 60, 200], f: ['#ffffff', '#cccccc'] }, fm_sink0001: { type, nameLabel: 'Sink', x: x + dx + 0.9, y: 0.04, z: z + dz, aimDir: 90, m: [80, 60, 90], f: ['#ffffff', '#cccccc'] } });
  put('sg_lampor_pos', { 'light.kitchen': [x + dx, z + dz, { h: 2.3, modeKey: 'roof' }] }); ha.hass.states['light.kitchen'] = { entity_id: 'light.kitchen', state: 'on', attributes: { friendly_name: 'Kitchen lamp' } }; ha.type = type; return ha;
}
const thing = (t, id) => T.pieces(t).find((q) => q.id === id);
const pull = (t, id, dx, dz) => { t.selected = { type: 'thing', id }; const q = T.begin(t, id); T.drag(t, q, dx, dz); T.drop(t, q); };

test('two proposals of a kitchen: made, changed, compared, one chosen, and taken back', async () => {
  const ha = kitchenHome(), store = LS(), p = page(ha, store), before = homeText(ha), was = values(ha); let t = await p.open();
  // one: the wall of the kitchen moves, the fridge goes, a new thing comes, and the lamp moves
  const one = await make(p, 'Kitchen with an island'); assert.equal(t.changed(), false); assert.equal(homeText(ha), before, 'making a proposal touched the home');
  assert.equal(thing(t, 'fm_fridge01').name, 'Fridge'); t.tools = 'choose'; const r = kitchen(t.plan); t.before(); t.plan.room.find((x) => x.id === r.id).floor_mat = Object.keys((await load('planbuild-materials.js')).FLOOR_MAT)[1]; t.after('');
  t.selected = { type: 'thing', id: 'fm_fridge01' }; t.takeAway(); assert.equal(thing(t, 'fm_fridge01'), undefined); t.undo(); assert.ok(thing(t, 'fm_fridge01'), 'Undo brings the fridge back'); t.doAbout(); assert.equal(thing(t, 'fm_fridge01'), undefined);
  t.selected = { type: 'room', id: r.id }; await T.add(t, 'kitchenIsland'); const island = t.selected.id; assert.equal(t.selected.type, 'thing'); assert.ok(thing(t, island)); T.change(t, { dataset: { prp: 'w' }, value: '180' }); assert.equal(Math.round(thing(t, island).w * 100), 180);
  const lamp = thing(t, 'lamp:light.kitchen'); assert.equal(lamp.name, 'Kitchen lamp'); pull(t, lamp.id, 0.7, 0.2); assert.ok(Math.abs(thing(t, lamp.id).x - lamp.x - 0.7) < 0.011);
  assert.equal(t.changed(), true); await t.save(element('button')); assert.match(p.said.at(-1), /Kitchen with an island is saved\. The house is not changed/); assert.equal(t.changed(), false); assert.equal(homeText(ha), before);
  // it is closed, and gone on with another day
  await t.close(); assert.equal(t.dlg.open, false); assert.equal(p.built, 0); p.again(); t = await p.open(); assert.equal(t.proposal ?? null, null); await P.enter(t, one); assert.ok(thing(t, island)); assert.equal(thing(t, 'fm_fridge01'), undefined);
  // two: another one, beginning as the first, where the sink moves and a door is wider
  const two = await make(p, 'Kitchen along the wall', one); assert.ok(thing(t, island)); const sink = thing(t, 'fm_sink0001'); pull(t, 'fm_sink0001', -0.6, 0.3); assert.ok(Math.hypot(thing(t, 'fm_sink0001').x - sink.x, thing(t, 'fm_sink0001').z - sink.z) > 0.1); t.before(); t.plan.wallList[0].t = 0.3; t.after(''); await t.save(element('button')); assert.equal(homeText(ha), before);
  // compared
  await proposals(p); await pressed('compare', { id: two }); await until(() => /Areas, paint and sockets/.test(box.innerHTML), 'the comparison'); box.querySelector('#hp-a').value = one; box.querySelector('#hp-b').value = two; box.dispatchEvent({ type: 'change', stopPropagation() {}, target: { id: 'hp-a', dataset: { hpSide: '' } } });
  await until(() => /From Kitchen with an island to Kitchen along the wall/.test(box.innerHTML), 'three of them'); const text = strip(box.innerHTML); for (const s of ['From Kitchen with an island to Kitchen along the wall', 'From The house to Kitchen with an island', 'Moved: Sink', 'Not there: Fridge', 'New: Kitchen island', 'Moved: Kitchen lamp', 'All rooms', 'Paint for the walls', 'Floor area']) assert.ok(text.includes(s), s + ' is not in: ' + text.slice(0, 1500)); assert.doesNotMatch(text, /undefined|NaN|\bnull\b|price|\bkr\b|€|\$/i); assert.equal(homeText(ha), before);
  // one is chosen
  await pressed('list'); await until(() => /What is in a proposal/.test(box.innerHTML), 'the list'); await pressed('choose', { id: two }); await until(() => /What is changed in the house/.test(box.innerHTML), 'the question'); assert.match(strip(box.innerHTML), /The house has not been changed since the proposal was made\./); assert.equal(homeText(ha), before, 'looking changed the home');
  await pressed('yes'); await until(() => p.t.chosen, 'the choice'); assert.deepEqual(p.errors, []); assert.equal(t.proposal, null); const now = planForm((await p.S.readOut('sg_planritning'))), F1 = await p.S.readOut('sg_foremal'), L1 = await p.S.readOut('sg_lampor_pos');
  assert.equal(now.wallList[0].t, 0.3); assert.equal(now.use, true); assert.equal(F1.fm_fridge01, undefined); assert.ok(F1[island]); assert.notDeepEqual(L1, ha.kept.sg_lampor_pos === undefined ? {} : JSON.parse(was).find(([k]) => k === 'sg_lampor_pos')[1]); assert.ok(H.listOf(ha.kept[H.PROPOSALS_KEY].value).some((x) => x.id === two), 'the proposal is still there');
  assert.equal(Object.values(ha.kept.sg_drawing_names.value).length, 1, 'the house of before has a name'); assert.equal((await D.readPoints(p.S)).points.length, 1); assert.equal(t.changed(), false);
  // and Undo takes it back
  assert.equal(t.canUndo(), true); await t.undo(); assert.equal(values(ha), was, 'the home is not the same text as before'); assert.equal(t.canUndo(), false); assert.match(p.said.at(-1), /The house is as it was before\./); assert.equal(t.changed(), false); await t.close(); assert.equal(p.built, 1, 'the home is built again when the tool is closed');
});

test('every home of the product: a proposal that nothing is drawn in is the same house, and is chosen without a trace', async () => {
  for (const name of ['show-home', 'villa-1-storey', 'flat-2-rooms', 'flat-two-levels', 'studio-stairs']) {
    const ha = kitchenHome(name), p = page(ha), h = await H.homeOf(p.S), { value, id } = H.make({}, 'Same', h && { plan: h.plan, things: {}, lamps: {} }, h, { now: 5 }), x = H.listOf(value)[0], s = H.since(h, x); assert.equal(x.id, id);
    assert.equal(difference(s.was, s.now), null); assert.deepEqual(s.things, []); assert.equal(V.between(V.sideOf(h, G), V.sideOf(h, G, x)).parts.length, 0, name); assert.equal(JSON.stringify(H.packed(planForm(copy(x.plan)))), JSON.stringify(x.plan), 'what is read is what was written');
    const was = JSON.stringify(planToStorage(planForm(ha.kept.sg_planritning.value))), r = await H.makeHouse(p.k, p.S, x, { seen: H.stamp(h), D, G, types: K.TYPES }); assert.ok(r.parts, r.why); assert.equal(JSON.stringify(planToStorage(planForm(ha.kept.sg_planritning.value))), was, name); assert.deepEqual(r.parts.filter((q) => q.key !== 'sg_planritning'), []);
  }
});

test('a draft of a proposal is never a draft of the house, nor the other way round', async () => {
  const ha = kitchenHome(), store = LS(), p = page(ha, store), t = await p.open(), before = homeText(ha); const id = await make(p, 'A'); t.before(); t.plan.nameLabel = 'only in A'; t.after(''); t.draftNow();
  const keys = [...store.m.keys()].filter((k) => DRAFT.test(k)); assert.deepEqual(keys, ['windowlit-proposal.' + id]); assert.match(store.m.get(keys[0]), /only in A/);
  t.stop(); p.again(); answers = []; const t2 = await p.open('Go on with it'); assert.match(asked.at(-1), /^Go on with the proposal A\?.*The house is not changed by it/); assert.equal(t2.proposal.name, 'A'); assert.equal(t2.plan.nameLabel, 'only in A'); assert.notEqual(t2.house.plan.nameLabel, 'only in A');
  answers = ['Leave without saving']; await P.toHouse(t2); assert.match(asked.at(-1), /^The proposal A is not saved/); assert.equal(t2.proposal, null); assert.notEqual(t2.plan.nameLabel, 'only in A'); assert.equal([...store.m.keys()].filter((k) => DRAFT.test(k)).length, 0);
  // both at once: each asks for itself
  t2.before(); t2.plan.nameLabel = 'only in the house'; t2.after(''); await P.enter(t2, id); assert.notEqual(t2.plan.nameLabel, 'only in the house'); t2.before(); t2.plan.nameLabel = 'again in A'; t2.after(''); t2.draftNow(); assert.match(store.m.get('windowlit-drawing'), /only in the house/); assert.doesNotMatch(store.m.get('windowlit-drawing'), /again in A/); assert.doesNotMatch(store.m.get('windowlit-proposal.' + id), /only in the house/);
  asked = []; answers = ['Close without saving', 'Keep drawing']; await t2.close(); assert.match(asked[0], /^The proposal A is not saved/); assert.match(asked[1], /^The drawing of the house is not saved/); assert.equal(t2.dlg.open, true); assert.equal(t2.plan.nameLabel, 'only in the house'); assert.equal(homeText(ha), before);
});

test('what is drawn is said in the heading, on Save and under it', async () => {
  const p = page(kitchenHome()), t = await p.open(), node = {}; t.dlg.querySelector = (s) => (node[s] ||= element('x')); t.dlg.querySelectorAll = (s) => (s === '[data-rt=save]' ? [node.save ||= element('b')] : []);
  P.show(t); assert.equal(node['#rth'].textContent, 'Drawing tool'); assert.equal(node.save.textContent, 'Save the drawing'); assert.equal(node['.rtprop'].hidden, true); await make(p, 'A'); P.show(t);
  assert.equal(node['#rth'].textContent, 'Proposal: A'); assert.equal(node.save.textContent, 'Save the proposal'); assert.equal(node['.rtprop'].hidden, false); assert.match(strip(node['.rtprop'].innerHTML), /^Proposal: A The house is not changed\. Proposals … Back to the house Rooms ↔$/); await P.toHouse(t); assert.equal(node['#rth'].textContent, 'Draw in the house'); assert.equal(node.save.textContent, 'Save the house'); assert.match(strip(node['.rtprop'].innerHTML), /^You draw in the house, not in a proposal\. Proposals …$/);
});

test('the help under the 3D picture names the button that saves as it is called now', async () => {
  const p = page(kitchenHome()), t = await p.open(), { r3Methods } = await import(at(W + 'fn/draw3d.js')), help = (rt) => r3Methods.r3Help.call(rt, '3D is not saved – "Save the drawing" does that.'), rt = (proposal, proposals) => ({ _prop: P, proposal, proposals });
  assert.match(help(rt(null, t.proposals)), /"Save the drawing" does/); await make(p, 'A'); assert.match(help(rt(t.proposal, t.proposals)), /"Save the proposal" does/); assert.match(help(rt(null, t.proposals)), /"Save the house" does/);
});

test('a drawing that was begun in the house goes into the proposal, and the house is the saved one again', async () => {
  const ha = kitchenHome(), store = LS(), p = page(ha, store), t = await p.open(), saved = t.saved; t.before(); t.plan.wallList[0].t = 0.31; t.after(''); await make(p, 'A'); assert.equal(t.plan.wallList[0].t, 0.31); await P.toHouse(t); assert.equal(t.saved, saved); assert.equal(t.changed(), false); assert.equal(t.canUndo(), false); assert.equal(store.m.has('windowlit-drawing'), false);
});

test('the card of a proposal refuses everything that is about the home', async () => {
  const ha = kitchenHome(), p = page(ha), t = await p.open(), calls = []; ha.hass.callService = (...a) => calls.push(a); await make(p, 'A'); const k = t.k, h = k._hassLive;
  assert.throws(() => h.callService('light', 'turn_off', {}), /never changes the home/); assert.throws(() => h.callWS({ type: 'windowlit/write', key: 'sg_foremal', value: {} }), /never changes/); assert.throws(() => h.callWS({ type: 'call_service' }), /never changes/); await assert.rejects(k._others('sg_planritning', () => null), /never changes/); await assert.rejects((await k._source()).writeTo('sg_foremal', {}), /never changes/); assert.equal(calls.length, 0);
  assert.equal(h.states['light.kitchen'].state, 'on', 'what the home says can be read'); assert.equal((await h.callWS({ type: 'windowlit/read', key: 'sg_foremal' })).exists, true); for (const a of ['names', 'unlinked', 'map', 'have', 'answer']) assert.equal(P.refuses(t, a), true); assert.equal(P.refuses(t, 'export'), false);
});

test('the house has been changed since: it is said, with what, and links that were changed in the house are kept', async () => {
  const ha = kitchenHome(), p = page(ha), t = await p.open(), id = await make(p, 'A'); t.before(); t.plan.wallList[1].t = 0.33; t.after(''); pull(t, 'fm_sink0001', 0.5, 0.5); await t.save(element('button')); await P.toHouse(t);
  const v = planForm(copy(ha.kept.sg_planritning.value)); v.wallList[0].t = 0.44; v.room[0].area_id = 'the_new_area'; delete v.room[0].noArea; ha.kept.sg_planritning = { value: planToStorage(v), version: 9 }; ha.kept.sg_foremal.value.fm_sink0001.x += 1; ha.kept.sg_foremal.value.fm_table001 = { ...ha.kept.sg_foremal.value.fm_fridge01, nameLabel: 'Table' }; ha.kept.sg_foremal.version = 9;
  const h = await H.homeOf(p.S), x = H.listOf(ha.kept[H.PROPOSALS_KEY].value)[0], c = V.chooseHtml(h, x, G, { when: () => 'then' }), s = strip(c.html); assert.match(s, /The house has been changed since the proposal was made \(then\)/); assert.match(s, /so it goes away: .*Wall 1/i); assert.match(s, /Sink has been moved or changed in the home/); assert.doesNotMatch(s, /Table/);
  const r = await H.makeHouse(p.k, p.S, x, { seen: H.stamp(h), D, G, types: K.TYPES }); assert.ok(r.parts); const now = planForm(ha.kept.sg_planritning.value); assert.equal(now.room[0].area_id, 'the_new_area'); assert.equal(now.wallList[1].t, 0.33); assert.notEqual(now.wallList[0].t, 0.44); assert.ok(ha.kept.sg_foremal.value.fm_table001, 'what came to the home since then is left'); assert.equal(id, x.id);
});

test('the house changes between the look and the button, or a store refuses: nothing is half done', async () => {
  const ha = kitchenHome(), p = page(ha), t = await p.open(); await make(p, 'A'); t.before(); t.plan.wallList[1].t = 0.33; t.after(''); pull(t, 'fm_sink0001', 0.5, 0.5); pull(t, 'lamp:light.kitchen', 0.5, 0); await t.save(element('button')); const h = await H.homeOf(p.S), x = H.listOf(ha.kept[H.PROPOSALS_KEY].value)[0], was = values(ha), o = { seen: H.stamp(h), D, G, types: K.TYPES };
  ha.kept.sg_foremal.value.fm_sink0001.x += 0.01; assert.deepEqual(await H.makeHouse(p.k, p.S, x, o), { why: 'house' }); ha.kept.sg_foremal.value.fm_sink0001.x = JSON.parse(was).find(([k]) => k === 'sg_foremal')[1].fm_sink0001.x; assert.equal(values(ha), was);
  const real = p.S.writeTo; p.S.writeTo = function (key, ...a) { if (key === 'sg_lampor_pos') throw new Error('no room'); return real.call(this, key, ...a); }; await assert.rejects(H.makeHouse(p.k, p.S, x, o), /no room/); p.S.writeTo = real; assert.equal(values(ha), was, 'the drawing and the furniture are put back');
  const r = await H.makeHouse(p.k, p.S, x, o); assert.ok(r.parts.length >= 3); ha.kept.sg_foremal.value.fm_sink0001.y = 0.5; const now = values(ha); assert.deepEqual(await H.takeBack(p.S, r.parts), { other: ['sg_foremal'] }); assert.equal(values(ha), now, 'what somebody did after it is not undone');
});

test('another screen saves or removes the same proposal: nothing is lost without a yes', async () => {
  const ha = kitchenHome(), p = page(ha), t = await p.open(), id = await make(p, 'A'), box0 = ha.kept[H.PROPOSALS_KEY], put = (f) => { const v = copy(box0.value); f(v); ha.kept[H.PROPOSALS_KEY] = { value: v, version: ha.kept[H.PROPOSALS_KEY].version + 1 }; };
  put((v) => { v[id].rev += 7; v[id].plan.name = 'theirs'; }); t.before(); t.plan.nameLabel = 'mine'; t.after(''); answers = ['Save mine as a new proposal']; await t.save(element('button')); assert.deepEqual(p.errors, []); assert.match(asked.at(-1), /changed on another screen/); let l = H.listOf(ha.kept[H.PROPOSALS_KEY].value); assert.deepEqual(l.map((x) => x.name).sort(), ['A', 'A (2)']); assert.equal(t.proposal.name, 'A (2)'); assert.equal(t.changed(), false);
  ha.kept[H.PROPOSALS_KEY] = { value: H.without(ha.kept[H.PROPOSALS_KEY].value, t.proposal.id), version: 99 }; t.before(); t.plan.nameLabel = 'mine again'; t.after(''); answers = ['Keep drawing']; await t.save(element('button')); assert.match(asked.at(-1), /removed on another screen/); assert.equal(t.changed(), true); assert.equal(H.listOf(ha.kept[H.PROPOSALS_KEY].value).length, 1);
});

test('the roof of 400 kB, and names', async () => {
  const p = page(kitchenHome('show-home')), h = await H.homeOf(p.S); let v = {}, n = 0, r; for (; n < 20; n++) { r = H.make(v, 'P' + n, { plan: h.plan, things: {}, lamps: {} }, h, { now: n + 1 }); if (r.why) break; v = r.value; } assert.ok(r.why === 'full' || r.why === 'many', r.why); assert.ok(n >= 4, `${n} of the largest home`); assert.ok(H.room(v).bytes <= 400000);
  const big = Object.fromEntries(Array.from({ length: 4000 }, (_, i) => ['f' + i, { type: 'x', nameLabel: 'y'.repeat(60), x: 1, y: 1, z: 1, m: [1, 1, 1] }])); assert.equal(H.put(v, Object.keys(v)[0], 1, { plan: h.plan, things: big, lamps: {} }, h).why, 'full'); assert.equal(H.make({}, ' ', { plan: h.plan }, h).why, 'empty'); assert.equal(H.make(v, 'p0', { plan: h.plan }, h).why, 'name'); assert.equal(H.make({}, 'x', { plan: planForm({}) }, h).why, 'nothing');
});

test('the furniture follows its floor, and Undo takes both back', async () => {
  const ha = kitchenHome('flat-two-levels'), p = page(ha), t = await p.open(); await make(p, 'A'); const up = t.plan.room.find((r) => r.storey === 1); t.storey = 1; t.selected = { type: 'room', id: up.id }; t.tools = 'choose'; await T.add(t, ha.type); const id = t.selected.id, y = thing(t, id).y, home0 = thing(t, 'fm_sink0001').y; assert.equal(thing(t, id).storey, 1);
  t.before(); const b = t.plan.bodyList[0]; t.plan.bodyList = [{ ...b, ceilings: [((b.ceilings || [])[0] || b.ceilHeight || t.plan.ceilHeight) + 0.3, ...(b.ceilings || []).slice(1)] }, ...t.plan.bodyList.slice(1)]; if (!b.ceilings) t.plan.ceilHeight += 0.3; t.after(''); assert.ok(Math.abs(thing(t, id).y - y - 0.3) < 0.002, `${thing(t, id).y} from ${y}`); assert.equal(thing(t, id).storey, 1); assert.equal(thing(t, 'fm_sink0001').y, home0);
  t.undo(); assert.equal(thing(t, id).y, y); t.doAbout(); assert.ok(Math.abs(thing(t, id).y - y - 0.3) < 0.002);
});

test('what is seen from above is where the thing is in 3D, and by a wall it stands with its back to it', async () => {
  const plan = planForm(home('villa-1-storey')), [dx, dz] = shiftOf(plan), type = 'baseCabinet';
  for (const aimDir of [0, 30, 90, 215]) { const f = { type, x: 3, y: 0, z: 2, aimDir, m: [160, 60, 90], f: ['#ffffff', '#cccccc'] }, [q] = T.piecesOf(plan, { a: f }, {}), F0 = T.footprint(q).map(([x, z]) => [x + dx, z + dz]), at = K.buildObject('a', f, 2.4).o.d.flatMap((s) => Array.from({ length: s.p.length / 3 }, (_, i) => [s.p[i * 3] / 100, s.p[i * 3 + 2] / 100])); for (const k of [0, 1]) for (const m of [Math.min, Math.max]) assert.ok(Math.abs(m(...F0.map((v) => v[k])) - m(...at.map((v) => v[k]))) < 0.06, `${type} ${aimDir}: ${m(...F0.map((v) => v[k]))} and ${m(...at.map((v) => v[k]))}`); }
  const wall = { id: 'w', a: [0, 0], b: [4, 0], t: 0.2, storey: 0 }, P0 = { wallList: [wall], room: [], openings: [] }, q = { id: 'a', x: 2, z: 0.5, y: 0, w: 1, d: 0.6, h: 1, aimDir: 90, storey: 0, f: { type } }, s = T.toWall(P0, q, [], [wall]); assert.ok(Math.abs(s.z - 0.4) < 1e-9); assert.deepEqual(axes(s.aimDir).az.map((v) => Math.round(v)), [0, 1], 'its front is into the room'); assert.equal(T.toWall(P0, { ...q, z: 1.5 }, [], [wall]).z, 1.5);
  const other = { ...s, id: 'b', x: 3.05 }; assert.ok(Math.abs(T.toWall(P0, q, [other], [wall]).x - 2.05) < 1e-9, 'beside the next one, without a gap');
});

test('kept in the home as the drawings are, a 3D model that only a proposal uses is left, and a twin file brings them along', async () => {
  assert.equal(KEYS[H.PROPOSALS_KEY].cls, 'house'); const { verify } = await import(at(W + 'twin.js')), p = page(kitchenHome()), h = await H.homeOf(p.S), { value, id } = H.make({}, 'A', { plan: h.plan, things: { fm_fridge01: 0, fm_sink0001: h.things.fm_sink0001 }, lamps: {} }, h), file = (v) => JSON.stringify({ format: 'sg-twin', version: 1, storage: { [H.PROPOSALS_KEY]: v } }), r = verify(file(value), {}, {}); assert.equal(r.error, undefined); assert.equal(r.parts[0].freshOnes, 1, JSON.stringify([...r.parts[0].reasons])); assert.equal(verify(file({ x: { name: 'no' } }), {}, {}).parts[0].invalid, 1);
  assert.equal(verify(file({ [id]: { ...value[id], things: { fm_sink0001: { type: 'no such thing' } } } }), {}, {}).parts[0].invalid, 1);
  const { tidy } = await load('glb-view.js'), gone = [], P0 = copy(value[id]), h0 = { callWS: async (m) => (/list_files/.test(m.type) ? { files: ['glb_aaaaaa1.glb', 'glb_bbbbbb1.glb', 'glb_cccccc1.glb'].map((name) => ({ name, size: 1 })) } : (gone.push(m.name), { deleted: true })), fetchWithAuth() {}, user: { is_admin: true } }; P0.things.fm_sink0001 = { ...P0.things.fm_sink0001, glb: 'glb_aaaaaa1.glb' }; P0.plan.shell = { file: 'glb_bbbbbb1.glb' }; globalThis.confirm = () => true;
  await tidy({ k: { _hass: h0, _hassLive: h0, _fmStorage: {}, _data: {}, _readOut: async (key) => (key === H.PROPOSALS_KEY ? { [id]: P0 } : null) }, notify() {}, catalog: {} }); assert.deepEqual(gone, ['glb_cccccc1.glb']);
});

test('the panel and the drawing of the furniture, and the numbers in feet', async () => {
  const ha = kitchenHome(), p = page(ha), t = await p.open(); await make(p, 'A'); const lines = [], x = new Proxy({}, { get: (o, k) => (k in o ? o[k] : (...a) => lines.push([k, ...a])), set: (o, k, v) => ((o[k] = v), true) }); t.toSk = ([a, b]) => [a * 40, b * 40]; t.selected = { type: 'thing', id: 'fm_sink0001' }; T.draw(t, x, { current: '#fff', text: '#eee' }); assert.ok(lines.filter(([k]) => k === 'stroke').length >= 5);
  const f = { innerHTML: '', insertAdjacentHTML(_, s) { this.innerHTML += s; } }; t.fold = () => ''; T.side(t, f); assert.match(strip(f.innerHTML), /^Selected Sink To the right \(m\) Down \(m\) Width \(cm\)/); assert.match(f.innerHTML, /value="80"/); assert.match(f.innerHTML, /Remove Sink/); T.typed(t, { value: 'island' }); assert.match(T.found(t), /Kitchen island/); T.typed(t, { value: 'qqqq' }); assert.match(T.found(t), /Nothing like that/);
  t.selected = { type: 'thing', id: 'lamp:light.kitchen' }; T.side(t, f); assert.match(strip(f.innerHTML), /never turns it on or off/); assert.doesNotMatch(f.innerHTML, /data-rt="tabort"/); t.takeAway(); assert.ok(thing(t, 'lamp:light.kitchen'), 'a lamp of the home is not removed'); assert.equal(t.changed(), false);
  t.selected = { type: 'thing', id: 'fm_sink0001' }; const n = t.hist.length; T.change(t, { dataset: { prp: 'w' }, value: 'x', setAttribute() {} }); assert.equal(t.hist.length, n); assert.match(p.said.at(-1), /^! Enter a number between 1 and 2,?000\./); T.click(t, { dataset: { prp: 'quarter' } }); assert.equal(thing(t, 'fm_sink0001').aimDir, 180); assert.deepEqual(T.hit(t, [thing(t, 'fm_sink0001').x, thing(t, 'fm_sink0001').z]), { type: 'thing', id: 'fm_sink0001' });
  await T.show(t); const s = T.solids(t); assert.ok(s.find((q) => q.id === 'fm_sink0001').parts.length); assert.equal(s.find((q) => q.lamp).id, 'lamp:light.kitchen'); assert.deepEqual(p.errors, []);
  const h = await H.homeOf(p.S), side = V.sideOf(h, G), N = await V.numbersOf(side), feet = V.table({ language: 'en', config: { unit_system: { length: 'mi' } } }, [side], [N]); assert.ok(feet.rows.some((r) => /ft²/.test(r.cells?.[0][0]))); assert.ok(feet.rows.some((r) => /gal/.test(r.cells?.[0][0]))); assert.doesNotMatch(JSON.stringify(feet), /m²|NaN|undefined/);
});

test('a finger on the drawing takes a thing before the wall and the room under it, and never in the house', async () => {
  const { Tool } = await import('./drawing-promises.mjs'), { Drafts } = await load('draw-draft.js'), N = new Tool('villa-1-storey'), { rt } = N, ha = kitchenHome(), S = haSource(() => ha.hass, '', false); Object.assign(rt.k, { _source: async () => S, _readOut: (key) => S.readOut(key), _fmStorage: {}, _lampPos: {} }); rt.drafts = new Drafts(); rt.ulCancel = () => {}; rt.collisionAway = () => {}; rt.tab = () => {}; rt._prop = P; rt.adapt();
  const spot = midOf(kitchen(rt.plan).p); N.finger('choose', spot); assert.equal(rt.selected.type, 'room', 'in the house the furniture is not in the drawing'); assert.equal(await P.create(rt, 'A'), ''); const q = T.pieces(rt).find((x) => x.id === 'fm_fridge01'); rt.adapt(); N.finger('choose', [q.x, q.z]); assert.match(rt.selected.id, /fm_fridge01|lamp:light\.kitchen/);
  rt.plan.proposal = { ...rt.plan.proposal, lamps: { 'light.kitchen': 0 } }; N.finger('choose', [q.x, q.z]); assert.deepEqual(rt.selected, { type: 'thing', id: 'fm_fridge01' }); const n = rt.hist.length; N.finger('choose', [q.x, q.z], [q.x + 0.3, q.z + 0.3], [q.x + 0.6, q.z + 0.4]); const now = T.pieces(rt).find((x) => x.id === 'fm_fridge01'); assert.ok(Math.abs(now.x - q.x - 0.6) < 0.02 && Math.abs(now.z - q.z - 0.4) < 0.02, `${now.x - q.x} ${now.z - q.z}`); assert.equal(rt.hist.length, n + 1); await N.press('undo'); assert.equal(T.pieces(rt).find((x) => x.id === 'fm_fridge01').x, q.x); N.stop();
});

test('a table on a rug in a proposal: the small one is taken, and the rug, the other table and the room under it are buttons', async () => {
  const { Tool } = await import('./drawing-promises.mjs'), { Drafts } = await load('draw-draft.js'), U = await load('drawer-under.js'), N = new Tool('villa-1-storey'), { rt } = N, ha = kitchenHome(), S = haSource(() => ha.hass, '', false); Object.assign(rt.k, { _source: async () => S, _readOut: (key) => S.readOut(key), _fmStorage: {}, _lampPos: {} }); rt.drafts = new Drafts(); rt.ulCancel = () => {}; rt.collisionAway = () => {}; rt.tab = () => {}; rt._prop = P; rt.adapt();
  const room = kitchen(rt.plan), spot = midOf(room.p), names = () => [...U.html(rt).matchAll(/aria-pressed="(\w+)">([^<]*)</g)].map(([, on, t]) => (on === 'true' ? '*' : '') + t); N.finger('choose', spot); assert.deepEqual(names(), [], 'in the house the furniture is not in the drawing');
  assert.equal(await P.create(rt, 'A'), ''); const q = T.pieces(rt).find((x) => x.id === 'fm_sink0001'), [dx, dz] = shiftOf(rt.plan), put = (w, d, nameLabel) => ({ ...q.f, x: spot[0] + dx, z: spot[1] + dz, m: [w, d, 5], nameLabel });
  rt.plan.proposal = { things: { ...Object.fromEntries(T.pieces(rt).filter((x) => !x.lamp).map((x) => [x.id, 0])), rug: put(240, 170, 'Rug <b>'), big: put(140, 80, 'Table'), small: put(60, 60, 'Table') }, lamps: { 'light.kitchen': 0 } }; rt.adapt(); N.finger('choose', spot);
  assert.deepEqual(rt.selected, { type: 'thing', id: 'small' }); assert.deepEqual(names(), ['*Table, 60 × 60 cm', 'Table, 140 × 80 cm', 'Rug &lt;b&gt;', room.nameLabel]);
  const f = { innerHTML: '', insertAdjacentHTML(_, s) { this.innerHTML += s; } }; rt.fold = () => ''; T.side(rt, f); assert.match(f.innerHTML, /data-under="thing:rug" aria-pressed="false"/, 'the buttons are in the panel of a thing too');
  U.choose(rt, 'thing:rug'); assert.deepEqual(rt.selected, { type: 'thing', id: 'rug' }); assert.equal(names()[2], '*Rug &lt;b&gt;'); U.choose(rt, 'room:' + room.id); assert.equal(rt.selected.id, room.id); assert.equal(names()[3], '*' + room.nameLabel);
  U.choose(rt, 'thing:small'); pull(rt, 'small', 0, 0); delete rt.plan.proposal.things.small; rt.plan.proposal = { ...rt.plan.proposal }; assert.deepEqual(names(), [], 'what is gone has no buttons'); N.stop();
});
