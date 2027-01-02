// The solar observations below use Central European local time.
process.env.TZ = 'Europe/Stockholm';
import test from 'node:test'; import assert from 'node:assert/strict';
globalThis.self??=globalThis; globalThis.localStorage??={getItem:()=>null}; globalThis.document??={createElement:()=>({getContext:()=>new Proxy({},{get:()=>()=>({addColorStop(){}}),set:()=>true}),style:{}})};
const M=await import('../custom_components/windowlit/www/windowlit/fn/sun.js'); const {kl}=await import('../custom_components/windowlit/www/windowlit/overview.js');
test('the panel says the same minute as Home Assistant, and works out other days by itself',()=>{
  const S=M.default, noon=new Date(); noon.setHours(12,0,0,0);
  const mk=(attr)=>{const k={_scen:{add(){}},_apply(){},_drawNow(){},_sunPoint:()=>({}),_seasonDate:null,_sunTime:+noon,_hassLive:{states:{'sun.sun':{attributes:attr}}}};return Object.assign(Object.create(S),{k,g:{lat:57,lon:12,north:0},txt:{},scen:k._scen,slab(){},drawTrack(){},sunIn(){}})};
  const a=mk({}); a.tick(); const down=a.fullDay.down; assert.ok(down);
  const ha=new Date(+down+61000), b=mk({next_setting:ha.toISOString()}); b.tick(); assert.equal(+b.fullDay.down,+ha); assert.match(b.txt.innerHTML,new RegExp(kl(ha)));
  const c=mk({next_setting:new Date(+down+3*864e5).toISOString()}); c.tick(); assert.equal(+c.fullDay.down,+down);
});
