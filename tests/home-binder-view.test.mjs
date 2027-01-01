// The box of the home binder: what is told soon, what is a change, and that nothing somebody typed is lost when two people save.
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL('http://ha.example/'); globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const V = await import('../custom_components/windowlit/www/windowlit/fn/home-binder-view.js');
const today = '2026-12-28', en = { language: 'en', states: {} };

test('a missed service stays, a warranty that has ended does not, and what is far away waits', () => {
  const r = [
    { kind: 'item', id: 'late', lastService: '2025-01-10', serviceMonths: 12 }, { kind: 'item', id: 'soon', lastService: '2026-01-20', serviceMonths: 12 }, { kind: 'item', id: 'far', lastService: '2026-12-01', serviceMonths: 12 },
    { kind: 'item', id: 'ended', warrantyUntil: '2026-12-27' }, { kind: 'item', id: 'today', warrantyUntil: '2026-12-28' }, { kind: 'item', id: 'spring', warrantyUntil: '2027-04-01' }, { kind: 'room', id: 'paint', paintCode: 'RAL 9010' },
  ];
  assert.deepEqual(V.comingUp(r, today).map((x) => [x.record.id, x.what, x.days]), [['late', 'service', -352], ['today', 'warranty', 0], ['soon', 'service', 23]]);
  assert.match(V.summary(en, r[0], today), /^Service was due Jan 10, 2026$/); assert.match(V.summary(en, r[3], today), /^Warranty ended Dec 27, 2026$/);
});
test('only what was changed is saved, an emptied field is null, and what cannot be saved is pointed out', () => {
  const rec = { kind: 'room', id: 'a', paintCode: 'RAL 9010', serviceMonths: 12 };
  assert.deepEqual(V.changes(rec, { paintCode: ' RAL 9010 ', serviceMonths: '12', filter: '' }), { patch: {}, wrong: [] });
  assert.deepEqual(V.changes(rec, { paintCode: '', serviceMonths: '6', filter: 'F7' }), { patch: { paintCode: null, filter: 'F7', serviceMonths: 6 }, wrong: [] });
  assert.deepEqual(V.changes({}, { manual: 'https://example.com', serviceMonths: '1.5', warrantyUntil: '0026-01-01' }).wrong.sort(), ['manual', 'serviceMonths', 'warrantyUntil']);
  assert.deepEqual(V.changes({}, { lastService: '9999-12-01', serviceMonths: '2' }).wrong, ['serviceMonths']);
  assert.deepEqual(V.changes({ lastService: '2026-01-01' }, { lastService: '' }, ['lastService']), { patch: {}, wrong: ['lastService'] }, 'a half typed date is not an emptied one');
});
test('names are text and never markup, a room comes before its things, and what left the drawing is kept with its old name', () => {
  const all = [{ kind: 'item', id: 'fm_1', name: 'Fridge <b>', room: 'Kitchen' }, { kind: 'room', id: 'kitchen', name: 'Kitchen', room: 'Kitchen' }], records = [{ kind: 'item', id: 'fm_1', filter: '<img>' }, { kind: 'room', id: 'kitchen', paintCode: 'RAL 9010' }, { kind: 'item', id: 'fm_gone', name: 'Old boiler', manual: 'Box' }];
  const html = V.listHtml(en, { records, all, today, admin: true, chosen: 'room:kitchen' });
  assert.doesNotMatch(html, /<img>|Fridge <b>/); assert.match(html, /value="room:kitchen" selected>Kitchen \(the room\)<\/option><option value="item:fm_1"/);
  assert.ok(html.indexOf('data-tv="open:room:kitchen"') < html.indexOf('data-tv="open:item:fm_1"')); assert.match(html, /No longer in the drawing<\/h3><ul class="hbl"><li><button type="button" data-tv="open:item:fm_gone">Old boiler/);
  const reader = V.listHtml(en, { records, all, today, admin: false }); assert.doesNotMatch(reader, /<select/); assert.match(V.formHtml({ manual: '"><i>' }), /value="&quot;&gt;&lt;i&gt;"/);
});

/** The box without a browser. fill: what is typed in the page that is open now. */
function box(store, admin = true) {
  let reply, html = '', fields = {}; const shown = [], nodes = {}, closers = [];
  const node = (s) => (nodes[s] ??= { textContent: '', value: '', focus() {}, click() {} });
  const el = { querySelector: node, querySelectorAll: () => Object.entries(fields).map(([id, value]) => ({ dataset: { hb: id }, value, validity: {} })) };
  const dlg = { el, onClose: (f) => closers.push(f), content(s, buttons) { html = s; shown.push(s); fields = Object.fromEntries([...s.matchAll(/<input data-hb="(\w+)"[^>]* value="([^"]*)"/g)].map((m) => [m[1], m[2]])); dlg.buttons = buttons.map(([v]) => v); return new Promise((ok) => { reply = ok; }); } };
  const h = { language: 'en', states: {}, user: { is_admin: admin }, connection: {}, callWS: async (m) => store.answer(m, admin) };
  const card = { _hass: h, _data: { room: [{ id: 'kitchen', nameLabel: 'Kitchen' }], roomGroups: [{ id: 'kitchen', nameLabel: 'Kitchen', room: ['kitchen'] }] }, _fmStorage: {}, _objBox: () => new Map(), _roomAt: () => null, _itemsName: (n) => n, _source: async () => ({ house: '', readOut: async () => null }) };
  const rest = () => new Promise((r) => setTimeout(r, 5));
  V.open(card, null, () => dlg);
  return { shown, dlg, node, rest, html: () => html, fill: (o) => Object.assign(fields, o), async press(what) { reply(what); await rest(); } };
}
class Store { constructor(v) { this.v = v; this.n = 0; } answer(m, admin) { if (m.type === 'windowlit/read') return { exists: this.v !== undefined, value: structuredClone(this.v), version: String(this.n) }; if (!admin) throw new Error('denied'); if (m.version !== String(this.n)) throw Object.assign(new Error('x'), { code: 'conflict' }); this.v = m.value; this.n++; return {}; } }

test('fill in a room, save, and see it in the list; when somebody else was first both changes are kept', async () => {
  const s = new Store(), b = box(s); await b.rest(); assert.match(b.html(), /Nothing is saved yet/);
  await b.press('open:room:kitchen'); b.fill({ paintCode: 'NCS S 0502-Y' });
  s.v = { schema: 1, records: [{ kind: 'room', id: 'kitchen', filter: 'F7' }] }; s.n++;   // the other screen
  await b.press('read'); assert.match(b.html(), /Somebody else saved/); assert.match(b.html(), /value="NCS S 0502-Y"/); assert.match(b.html(), /value="F7"/);
  await b.press('read'); assert.match(b.html(), /<b>Saved\.<\/b>/); assert.deepEqual(s.v.records, [{ kind: 'room', id: 'kitchen', name: 'Kitchen', filter: 'F7', paintCode: 'NCS S 0502-Y' }]);
});
test('a link is refused where it was typed, going back saves nothing, and a reader gets no fields', async () => {
  const s = new Store({ schema: 1, records: [{ kind: 'room', id: 'kitchen', filter: 'F7' }] }), b = box(s); await b.rest(); await b.press('open:room:kitchen'); b.fill({ manual: 'www.example.com' });
  await b.press('read'); assert.match(b.html(), /value="www\.example\.com" aria-invalid="true"/); await b.press('cancel'); assert.equal(s.n, 0); assert.match(b.html(), /In the binder/);
  const r = box(s, false); await r.rest(); assert.doesNotMatch(r.html(), /<select/); await r.press('open:room:kitchen'); assert.doesNotMatch(r.html(), /<input/); assert.match(r.html(), /<dt>Filter<\/dt><dd>F7<\/dd>/); assert.deepEqual(r.dlg.buttons, ['cancel']);
});
test('a binder from a newer version is left alone', async () => {
  const s = new Store({ schema: 2, records: [] }), b = box(s); await b.rest(); assert.match(b.html(), /cannot read/); assert.deepEqual(b.dlg.buttons, ['close', 'read']); assert.equal(s.n, 0);
});
