/* Furniture in a room does not take the sun from it. A fence, a pavilion or a carport outside still does. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { TYPES, drawn } from './lamp-home.mjs';
const W = '../custom_components/windowlit/www/windowlit/fn/', { obstacle } = await import(W + 'rays.js'), { sunITheRooms } = await import(W + 'sun-in.js'), { layerOn } = await import(W + 'kit.js');
const wall = (id, a, b) => ({ id, a, b, t: 0.2, storey: 0 }), P = [[0, 0], [8, 0], [8, 4], [4, 4], [4, 8], [0, 8]];
const plan = (items) => ({ v: 1, use: true, ceilHeight: 2.4, building: { type: 'villa' }, roof: 'flat', bodyList: [{ id: 'k1', storeys: 1, ceilHeight: 2.4, roof: { form: 'flat' } }], openings: [{ id: 'w1', wall: 'v5', type: 'windowPane', s: 4, width: 3, height: 1.8, sill: 0.4 }],
  wallList: P.map((a, i) => wall('v' + i, a, P[(i + 1) % 6])), room: [{ id: 'hall', nameLabel: 'Hall', p: P, storey: 0 }], items });
const empty = await drawn(plan(undefined)), [r] = empty.room, [x0, z0] = r.box, item = (type, x, z, m = TYPES[type].m) => ({ type, nameLabel: type, x: x0 + x, z: z0 + z, y: r.y, aimDir: 0, m, f: TYPES[type].f });
const ITEMS = { fm_shelf01: { ...item('bookcase', 0.4, 4, [380, 30, 230]), aimDir: 90 }, fm_shelf02: item('bookcase', 1, 6, [300, 30, 220]), fm_lampa01: item('floorLamp', 3, 1), fm_fence01: item('bookcase', 6, 6, [200, 30, 180]), fm_fence02: item('bookcase', -3, 4, [200, 30, 180]) };
const names = (k) => obstacle(k).map((o) => o.n).filter((n) => n.startsWith('fm_')).sort(), OUT = ['fm_fence01', 'fm_fence02'];

test('only what stands outside is an obstacle, in a drawing and on the card, also in the corner of an L', async () => {
  const d = await drawn(plan(ITEMS)); assert.deepEqual(names({ _data: d }), OUT);
  assert.deepEqual(names({ _data: layerOn(empty, ITEMS).d, _fmStorage: ITEMS }), OUT);
  const walls = (d) => obstacle({ _data: d }).filter((o) => !o.n.startsWith('fm_')).map((o) => o.n); assert.ok(walls(d).length); assert.deepEqual(walls(d), walls(empty), 'the house itself is as before');
});
test('a room has as much sun with furniture as without', async () => {
  const hours = async (items) => { const d = await drawn(plan(items)); return JSON.stringify(await sunITheRooms({ _data: d, _room: d.room }, new Date(2026, 5, 21), { lat: 59.3, lon: 18 }, async () => true), (k, v) => (k === 'room' || k === 'r' ? v.id : v)); };
  const bare = await hours(undefined), { fm_shelf01, fm_shelf02 } = ITEMS; assert.ok(bare.length > 40, bare); assert.equal(await hours({ fm_shelf01, fm_shelf02 }), bare);
});

test("panel apertures at three elevations and two slat axes",async()=>{
  const {shades,panels}=await import(W+"sun-in.js");
  const c={x:0,z:0,y:0,w:2,h:2,depth:2,sin:0,cos:1,open:.5,tilt:null};
  for(const slope of [.25,.5,1.5]){
    const ray=(kind,u,v,tilt=null)=>shades({...c,kind,tilt},{x:2*u-1,z:-.2,y:2*v-.2*slope},{x:0,y:slope,z:1});
    assert.equal(ray("roller",.5,.3),false); assert.equal(ray("roller",.5,.8),true);
    assert.equal(ray("pleated",.5,.3),true); assert.equal(ray("pleated",.5,.8),false);
    assert.equal(ray("curtain",.1,.4),true); assert.equal(ray("curtain",.5,.4),false);
    assert.equal(ray("side",.7,.3),true); assert.equal(ray("side",.3,.3),false);
    assert.equal(ray("slats",.5,.76,1),slope>.4);
    assert.equal(ray("vertical",.51,.76,1),false); assert.equal(ray("vertical",.51,.76,0),true);
    assert.equal(ray("awning",.5,.8),slope>=.5);
  }
  const f={type:"openCurtain",ent:"cover.c",m:[200,10,200],x:0,z:0};
  for(const [state,open] of [["closed",0],["open",1],["unavailable",null]]) assert.equal(panels({_data:{planItems:{f}},_hass:{states:{"cover.c":{state}}}})[0].open,open);
});
test("a missing cover leaves the bare floor and times intact and says unknown", async()=>{
  const {sunOnTheFloor,floorHtml,sunHtml}=await import(W+"sun-in.js");
  const day=new Date("2026-06-21T12:00Z"), geo={lat:50,lon:0}, k={_data:empty,_room:empty.room};
  for(const [calc,html] of [[sunOnTheFloor,floorHtml],[sunITheRooms,sunHtml]]){
    const bare=await calc(k,day,geo,async()=>true);
    const unknown=await calc({...k,_fmStorage:{c:{type:"curtain",ent:"cover.c",m:[300,10,240],x:0,z:0}}},day,geo,async()=>true);
    assert.deepEqual(unknown,bare);assert.match(html(unknown,day),/unknown state/);
    assert.doesNotMatch(html(bare,day),/Curtain/);
  }
});

test("a lowered blind cuts the real rays in the room and on its floor",async()=>{
  const {sunOnTheFloor,panelKey}=await import(W+"sun-in.js");
  const day=new Date("2026-03-21T16:00Z"),geo={lat:50,lon:0}, wait=async()=>true;
  const k={_data:empty,_room:empty.room,_fmStorage:{f:{type:"curtain",x:x0+.1,z:z0+4,aimDir:90,m:[750,10,250],ent:"cover.b"}},
    _hass:{states:{"cover.b":{state:"open",attributes:{device_class:"blind",current_position:100}}}}};
  const key=panelKey(k), floor=await sunOnTheFloor(k,day,geo,wait), rooms=await sunITheRooms(k,day,geo,wait);
  k._hass.states["cover.b"].attributes.current_position=0;
  assert.notEqual(key,panelKey(k));
  assert.ok(floor[0]?.surface>( (await sunOnTheFloor(k,day,geo,wait))[0]?.surface||0));
  assert.notDeepEqual(await sunITheRooms(k,day,geo,wait),rooms);
});
