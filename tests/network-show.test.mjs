import test from 'node:test';
import assert from 'node:assert/strict';

// What the Wi-Fi layer shows: every device or only the nodes, and the devices that stay in the picture (NAT-URVAL). Every name and address is invented.
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} };
let saved = null, broken = false;
globalThis.localStorage = { getItem: () => { if (broken) throw new Error('no storage'); return saved; }, setItem: (k, v) => { if (broken) throw new Error('no storage'); saved = v; }, removeItem() {} };
globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {}, removeEventListener() {} }); globalThis.addEventListener ??= () => {}; globalThis.location ??= new URL('http://localhost/');
globalThis.document ??= { createElement: () => ({ style: {}, getContext: () => null }), addEventListener() {}, documentElement: { style: {} } };
const { NetworkShow, parse, showHtml, keepButton } = await import('../custom_components/windowlit/www/windowlit/fn/network-show.js');
const say = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => v[k]), PHONE = '02:00:00:00:00:01', TV = '02:00:00:00:00:02';

test('Everything is shown until somebody chooses otherwise', () => {
  saved = null; const S = new NetworkShow();
  assert.deepEqual([S.nodes, S.keep, S.sees(PHONE)], [false, [], true]);
});
test('Only the nodes: a kept device and the one that is asked for are still seen', () => {
  saved = null; const S = new NetworkShow(); S.setNodes(true); S.toggle(PHONE.toUpperCase(), 'Phone');
  assert.deepEqual([S.sees(PHONE), S.sees(TV), S.sees(TV, TV)], [true, false, true]);
  const again = new NetworkShow();
  assert.deepEqual([again.nodes, again.keep], [true, [[PHONE, 'Phone']]], 'it is there after the page is loaded again');
  assert.equal(again.toggle(PHONE), false); assert.equal(again.sees(PHONE), false, 'gone only when it is taken away');
});
test('Every change gives a new version, so that the picture is drawn again', () => {
  saved = null; const S = new NetworkShow(), a = S.version; S.setNodes(true); const b = S.version; S.toggle(TV, 'TV'); assert.ok(a < b && b < S.version);
});
test('Damaged data and a browser without storage do not stop the layer', () => {
  for (const t of [null, '', '{', '[]', '3', '{"nodes":"yes","keep":5}', '{"keep":[null,3,[],["",""]]}']) assert.deepEqual(parse(t), { nodes: false, keep: [] }, String(t));
  assert.deepEqual(parse(`{"keep":[["${PHONE}"],["${PHONE}","Twice"]]}`).keep, [[PHONE, PHONE]]);
  broken = true; const S = new NetworkShow(); S.setNodes(true); assert.equal(S.nodes, true); broken = false;
});
test('The panel says what is chosen, and a kept device that has left can be taken away', () => {
  saved = null; const S = new NetworkShow(); assert.match(showHtml(S, [], say), /tap the eye/);
  S.toggle(PHONE, 'Phone <b>'); S.toggle(TV, 'TV');
  const h = showHtml(S, [{ mac: TV, nameLabel: 'Living room TV' }], say);
  assert.match(h, /Phone &lt;b&gt;<span class="kat">Not connected now/); assert.match(h, /data-n="klient" data-i="0">Living room TV/);
  assert.equal((h.match(/data-n="unkeep"/g) || []).length, 2); assert.match(h, /data-n="show-all"[^>]*aria-pressed="true"/);
  assert.match(keepButton(S, { mac: TV, nameLabel: 'TV' }, 0, say), /aria-pressed="true" aria-label="Always show TV in 3D"/);
});
