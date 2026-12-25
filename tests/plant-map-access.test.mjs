import test from 'node:test';
import assert from 'node:assert/strict';

let PlantMap;
globalThis.window = {};
globalThis.HTMLElement = class { getAttribute(k) { return this.at?.[k] ?? null; } setAttribute(k, v) { (this.at ??= {})[k] = v; } };
globalThis.customElements = {get(){}, define(name, type){ PlantMap = type; }};
await import('../custom_components/windowlit/www/windowlit/plants/windowlit-plant-map.js');

test('offline and non-admin users cannot write a plant position', async () => {
  const view = new PlantMap();
  let writes = 0, refreshes = 0;
  Object.assign(view,{_hass:{user:{is_admin:true}},_E:{},_syncAccess(){refreshes++;},_ladda(){},_status(){},
    _D:{sparaPos(){writes++;}}});
  view.hass = null;
  view.hass = {connected:false};
  assert.equal(view._admin(),false);
  await view._sparaPos('a',[1,2]);
  view.hass = {states:{},user:{is_admin:false}};
  await view._sparaPos('a',[1,2]);
  assert.equal(refreshes,2);
  assert.equal(writes,0);
  view.hass = {states:{},user:{is_admin:true}};
  assert.equal(view._admin(),true);
  assert.equal(refreshes,3);
});

test('failed plant moves restore the saved position', async () => {
  const view = new PlantMap();
  Object.assign(view,{_hass:{user:{is_admin:true}}, _pos:{a:[1,2]}, _rita(){}, _visaInfo(){}, _status(text){this.message=text;},
    _D:{async sparaPos(){throw Error('offline');}}});
  await view._sparaPos('a',[4,5]);
  assert.deepEqual(view._pos.a,[1,2]);
  assert.match(view.message,/Could not save/);
});

test('plant map stops observing and resumes once after remount', () => {
  const view = new PlantMap();
  let active=0,stops=0;
  Object.assign(view, {shadowRoot:{getElementById(){},querySelector(){return {};}},
    _resize:{observe(){active++;},disconnect(){active--;}},
    _folj:[()=>stops++], _gpsStopp(){}});
  for(let i=0;i<3;i++) {
    view.connectedCallback();
    assert.equal(active,1);
    view.disconnectedCallback();
    assert.equal(active,0);
  }
  assert.equal(stops,1);
});

test('a plant is moved with the keyboard: short and long steps, said aloud, and Escape puts it back', t => {
  t.mock.timers.enable({apis: ['setTimeout']});
  const view = new PlantMap(), heard = {}, saved = [], focused = [];
  const marker = {style: {}, classList: {remove(){}}, addEventListener(type, fn){ heard[type] = fn; }, scrollIntoView(){ focused.push('in view'); }};
  Object.assign(view, {_hass: {user: {is_admin: true}}, _E: {x0: 0, x1: 20, y0: 0, y1: 10}, _pos: {a: [5, 5]}, _data: [{id: 'a', nameLabel: 'Apple'}],
    _en: x => x, _rita(){}, _status(text){ this.said = text; }, _sparaPos(id, p){ saved.push(p); }});
  view._handtag(marker, view._data[0]);
  const press = (key, shiftKey = false) => heard.keydown({key, shiftKey, preventDefault(){}, stopPropagation(){}});
  press('ArrowRight'); press('ArrowDown', true);
  assert.deepEqual(view._pos.a, [5.1, 6]);
  assert.match(view.said, /Apple: 5\.1 m from the left edge, 6 m from the top edge/);
  assert.equal(focused.length, 2);
  press('Escape'); t.mock.timers.tick(1000);
  assert.deepEqual([view._pos.a, saved], [[5, 5], []]);
  press('ArrowLeft'); t.mock.timers.tick(1000);
  assert.deepEqual(saved, [[4.9, 5]]);
});

test('error text on the plant map is readable in light and dark Home Assistant themes', () => {
  const mix = (a, b) => a.map((x, i) => x * 0.6 + b[i] * 0.4);
  const lum = rgb => rgb.reduce((sum, x, i) => { const s = x / 255; return sum + [0.2126, 0.7152, 0.0722][i] * (s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4); }, 0);
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  const red = [219, 68, 55];
  for (const [text, card] of [[[33, 33, 33], [255, 255, 255]], [[225, 225, 225], [28, 28, 28]]]) {
    assert.ok(ratio(red, card) < 4.5);
    assert.ok(ratio(mix(red, text), card) >= 4.5);
  }
});
