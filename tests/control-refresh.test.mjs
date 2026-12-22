import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.self = globalThis;
const {mountSegment} = await import('../custom_components/windowlit/www/windowlit/fn/ui/ui.js');
const {ControlPanel} = await import('../custom_components/windowlit/www/windowlit/fn/ui/styrpanel.js');

test('unchanged controls do not write hidden or dimmed state again', () => {
  let writes = 0, hidden = false, dim = false;
  const classList = {contains:()=>dim, toggle(_,value){writes++; dim=value;}};
  const k = {getAttribute:()=> '2', _chipsEl:{classList}, _needles:true};
  const panel = new ControlPanel(k);
  panel.el = {setAttribute(){},get hidden(){return hidden;},set hidden(v){writes++;hidden=v;}};
  panel.update();
  writes = 0;
  for(let i=0;i<100;i++) panel.update();
  assert.equal(writes,0);
  k._needles = false;
  panel.update();
  assert.equal(dim,false);
});

test('segment marker writes only when geometry changes', () => {
  let refresh, writes = 0;
  const tab = {offsetWidth:100,offsetLeft:20,offsetTop:10,offsetHeight:44};
  const style = {setProperty(){writes++;},set top(v){writes++;},set bottom(v){writes++;}};
  globalThis.document = {createElement:()=>({style,setAttribute(){},remove(){}})};
  globalThis.MutationObserver = class {constructor(fn){refresh=fn;} observe(){} disconnect(){}};
  const stop = mountSegment({querySelector:s=>s.includes('aria-selected') ? tab : null, append(){},setAttribute(){},hasAttribute:()=>false});
  writes = 0;
  for(let i=0;i<100;i++) refresh();
  assert.equal(writes,0);
  tab.offsetLeft += 20;
  refresh();
  assert.ok(writes>0);
  stop();
});
