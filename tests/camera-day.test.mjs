import test from "node:test";
import assert from "node:assert/strict";
globalThis.self ??= globalThis;
globalThis.window ??= globalThis;
globalThis.location ??= new URL("http://localhost/");
const F = "../custom_components/windowlit/www/windowlit/fn/";
const {cameraDay}=await import(F+"camera-day.js");
const {Clips,clipsAllowed,cameraDayHtml}=await import(F+"clip.js");
const options={at:0,zone:"UTC",now:100000};
test("nearby motion events merge without hiding a recording gap or an outage",()=>{
  const d=cameraDay({...options,recordings:[{start:-5,end:10000,types:["motion"]},{start:30000,end:40000,types:["vehicle"]}],
    availability:[{t:-1,s:"idle"},{t:15000,s:"unavailable"},{t:35000,s:"idle"}],
    sensors:{person:[{t:500,s:"on"},{t:5000,s:"off"}]}});
  assert.equal(d.events.length,1);assert.deepEqual(d.events[0].types,["motion","person","vehicle"]);
  assert.deepEqual(d.gaps.map(q=>[q.start,q.end,q.reason]),[[10000,15000,"unrecorded"],[15000,35000,"offline"],[40000,100000,"unrecorded"]]);
  const html=cameraDayHtml({language:"en"},d);
  assert.match(html,/Camera not responding/);assert.match(html,/No recording/);
});
test("missing history, empty library, no implied coverage beyond now and both clock changes",()=>{
  assert.equal(cameraDay(options).gaps[0].reason,"unknown");
  assert.equal(cameraDay({...options,recordings:[]}).gaps[0].reason,"unrecorded");
  assert.equal(cameraDay({...options,recordings:[{start:-50,end:200000}]}).gaps.length,0);
  for(const [date,hours] of [["2026-03-29",23],["2026-10-25",25]]){
    const d=cameraDay({at:Date.parse(date+"T10:00Z"),zone:"Europe/Stockholm",now:Infinity});
    assert.equal(d.end-d.start,hours*3600000);
  }
});
test("history is only read on expansion and reused after closing",async()=>{
  const calls=[],h={language:"en",states:{},callWS:async q=>{calls.push(q.type);return {};}};
  const k={_hass:h,isAdmin:()=>true,profileAllows:()=>true,_childMode:()=>false};
  const c={id:"door",image:"camera.door",nameLabel:"Door"};
  const clips=new Clips(k,()=>{},()=>{});
  clips.v={id:c.id,t:Date.now()-86400000,mow:[],recordings:[]};
  const panel={open:false,lastElementChild:{setAttribute(){},removeAttribute(){}}};
  assert.match(clips.html(c),/Camera day/);
  clips.wireDay(panel);assert.equal(calls.length,0);
  panel.open=true;await panel.ontoggle();
  assert.match(panel.lastElementChild.innerHTML,/No recording/);
  panel.open=false;await panel.ontoggle();panel.open=true;await panel.ontoggle();
  assert.deepEqual(calls,["history/history_during_period"]);
  clips.clear();
});
test("guest and sitter modes never request, expose or play media, even for an administrator",async()=>{
  let calls=0;
  const h={states:{},callWS(){calls++;}},k={_hass:h,isAdmin:()=>true,profileAllows:()=>true,_childMode:()=>false};
  const c={id:"door",image:"camera.door"};
  const clips=new Clips(k,()=>{},()=>{});
  assert.equal(clipsAllowed(k,c),true);
  for(const id of ["input_boolean.guest_mode","input_boolean.babysitter"]){
    h.states={[id]:{state:"on",attributes:{}}};
    assert.equal(clipsAllowed(k,c),false,id);
    await clips.find(c,0);
    clips.v={id:c.id,t:0,mow:[{id:"private"}]};assert.equal(clips.html(c),"");
    await clips.play(c,0);clips.clear();
  }
  h.states={};k._fn={profile:()=>"barnvakt"};await clips.find(c,0);assert.equal(calls,0);
});

test("a day strip stops offering its clip if access changes while the sheet is open", () => {
  const h = { language: "en", states: {} }, k = { _hass: h, isAdmin: () => true, profileAllows: () => true };
  const c = { id: "door", image: "camera.door", nameLabel: "Door" };
  const clips = new Clips(k, () => {}, () => {});
  const range = { setAttribute() {}, max: 90000, step: 1 }, button = {}, output = {};
  const controls = { ".daystrip": range, ".dayplay": button, output };
  const day = { start: 0, end: 90000, events: [], gaps: [] };
  clips.pending = clips.sourceCamera = c;
  clips.v = { id: c.id, t: 0, mow: [], day, recordings: [{ start: 10000, end: 20000 }] };
  clips.wireDay({ querySelector: key => controls[key] });
  for (const [at, hidden] of [[4999, true], [5000, false], [50000, false], [50001, true], [15000, false]]) {
    range.value = at;
    range.oninput();
    assert.equal(button.hidden, hidden);
  }
  let plays = 0;
  clips.play = () => { plays++; };
  h.states["input_boolean.guest_mode"] = { state: "on", attributes: {} };
  button.onclick();
  assert.equal(plays, 0);
  clips.check();
  assert.equal(clips.v, null);
  assert.equal(clips.pending, null);
});
