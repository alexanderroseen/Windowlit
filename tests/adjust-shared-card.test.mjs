import test from 'node:test';
import assert from 'node:assert/strict';
// The light level card and the sheet of a room in a home without the helper input_text.sg_justera: what another screen chose is drawn without waiting for a lamp to change. The rules are in adjust-shared.test.mjs.
const { El, home, kinds, body, clean } = await import('./dashboard-page.mjs');
const F = '../custom_components/windowlit/www/windowlit/fn/'; delete kinds['windowlit-quick-card']; await import(F + 'adjust-card.js'); const { StatusRow } = await import(F + 'mode-bar.js');
Object.defineProperty(El.prototype, 'firstElementChild', { configurable: true, get() { return this.childNodes.find((c) => c.nodeType === 1) || null; } });
const KEY = 'fam_adjusted_light', T = '2026-12-26T10:00:00';
// Advance both the store's debounce clock and its timers. Let pending imports
// and promise continuations finish before the next timer becomes eligible.
await import('../custom_components/windowlit/www/windowlit/datasource.js');
let timers;
test.beforeEach(t => {
  timers = t.mock.timers;
  timers.enable({ apis: ['Date', 'setTimeout'], now: Date.UTC(2026, 11, 26, 12) });
});
const turn = () => new Promise(resolve => setImmediate(resolve));
async function wait(ms) {
  await turn();
  for (let left = ms; left > 0; left -= 5) { timers.tick(Math.min(5, left)); await turn(); }
}
async function until(f, what) {
  for (let n = 0; n < 500; n++) { if (f()) return; await wait(5); }
  assert.fail('never: ' + what);
}
test.after(() => { clean(); body.replaceChildren(); });

const store = { value: null, n: 0, full: false, follows: new Set() };
const answer = () => ({ value: structuredClone(store.value), exists: store.value !== null, version: String(store.n) });
function hass() {
  const L = { brightness: 100 }, h = home({ 'light.a': ['on', L], 'light.g': ['on', { ...L, entity_id: ['light.a'] }], 'scene.x': [T] });
  h.callWS = async (m) => { if (m.type === 'windowlit/read') return m.key === KEY ? answer() : { value: null, exists: false, version: '0' }; if (m.type !== 'windowlit/write') return { value: null };
    if (store.full) throw Object.assign(new Error('full'), { code: 'not_saved' }); store.value = structuredClone(m.value); store.n++; for (const cb of store.follows) setTimeout(() => cb(answer()), 0); return {}; };
  h.connection = { addEventListener() {}, removeEventListener() {}, subscribeMessage: async (cb, m) => { if (m.key !== KEY) return () => {}; store.follows.add(cb); setTimeout(() => cb(answer()), 0); return () => store.follows.delete(cb); } }; return h;
}
const card = () => { const k = Object.assign(new kinds['windowlit-adjust-card'](), { tag: 'x' }); k.setConfig({ type: 'x' }); body.append(k); k.hass = hass(); return k; };
const says = (k) => k.shadowRoot.querySelector('.s').textContent, press = (k, v) => k._click({ type: 'click', target: k.shadowRoot.querySelector(`[data-v="${v}"]`) });

test('the light level card: a press on one screen is seen on the other, a failure is said, and it stops listening when it is taken away', async () => {
  const phone = card(), tablet = card(); await until(() => store.follows.size === 2, 'both listen'); press(phone, 10);
  await until(() => /10 %/.test(says(tablet)), 'the tablet says 10 %'); assert.deepEqual(store.value, { t: T, v: { 'light.a': 10 } });
  const { warn } = console; console.warn = () => {}; try { store.full = true; await wait(260); press(phone, 20); await until(() => /Could not save in HA/.test(says(phone)), 'said'); store.full = false; press(phone, 30); await until(() => store.value.v['light.a'] === 30, 'saved'); await until(() => /30 %/.test(says(phone)), 'and the text is gone'); } finally { console.warn = warn; store.full = false; }
  phone.disconnectedCallback(); tablet.disconnectedCallback(); assert.equal(store.follows.size, 0); phone.connectedCallback(); await until(() => store.follows.size === 1, 'shown again'); phone.disconnectedCallback(); phone.remove(); tablet.remove();
});
test('the sheet of a room in the 3D view is drawn again when another screen has adjusted the light, and only while it is open', async () => {
  store.value = null; let open = true; const said = [], h = hass(), g = { id: 'r', light: ['light.a'] }, k = { _hass: h, _data: { roomGroups: [g] }, _groupData: () => g, _message: (x) => said.push(x), getAttribute: () => null };
  const row = new StatusRow(k), src = String(row.mount), made = /this\.just = (new Adjust\([\s\S]*?\}\s*\}\));/.exec(src); assert.ok(made, 'mount() makes it with changed and failed');
  let drawn = 0; row.roomSheet = () => open; row.show = () => { drawn++; }; const { Adjust } = await import(F + 'adjust.js'); row.just = new Function('Adjust', 'k', `return ${made[1]};`).call(row, Adjust, k);
  row.just.koll(); await until(() => drawn > 0, 'read'); const other = card(); await wait(10); drawn = 0; press(other, 10); await until(() => row.just.of(g) === 0 && drawn > 0, 'drawn'); row.just.koll(); assert.equal(row.just.of(g), 10);
  open = false; drawn = 0; await wait(260); press(other, 20); await until(() => store.value.v['light.a'] === 20, 'saved'); await wait(20); assert.equal(drawn, 0); row.just.stop(); other.disconnectedCallback(); other.remove(); assert.equal(store.follows.size, 0);
});
