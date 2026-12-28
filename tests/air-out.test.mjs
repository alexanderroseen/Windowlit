import test from "node:test";
import assert from "node:assert/strict";
globalThis.self ??= globalThis;
const { waterContent, airOut } = await import("../custom_components/windowlit/www/windowlit/fn/air-out.js");
const { rowsHtml, airRooms } = await import("../custom_components/windowlit/www/windowlit/fn/dashboard-air.js");
const now = Date.now(), at = new Date(now-60000).toISOString();
const reading = (value,attributes) => ({state:String(value),attributes,last_updated:at});
function house() {
  const states = {"weather.garden":reading("cloudy",{temperature:8,temperature_unit:"°C",humidity:90,friendly_name:"Garden"})};
  const entities = {}, rooms = [];
  for (const [area,temp,rh] of [["bedroom",22,76],["bath",17,80]]) {
    rooms.push({id:area,nameLabel:area,area_id:area});
    for (const [kind,value,unit] of [["temperature",temp,"°C"],["humidity",rh,"%"],["window","off",null]]) {
      const id = (kind==="window"?"binary_sensor.":"sensor.")+area+"_"+kind;
      entities[id]={area_id:area,entity_id:id};
      states[id]=reading(value,{device_class:kind,unit_of_measurement:unit,friendly_name:area+" "+kind});
    }
  }
  const h={states,entities,areas:{},config:{unit_system:{temperature:"°C"}}};
  return {h,list:airRooms(h,rooms),w:states["weather.garden"],s:states};
}
test("g/m³, not the percentage outside, determines the best single room",()=>{
  assert.ok(Math.abs(waterContent(20,50)-8.64)<.03);
  const {h,list,w,s}=house();
  assert.equal(airOut(h,list,now).room.id,"bedroom");
  const html=rowsHtml(h,list);
  assert.equal(html.match(/Open a window/g)?.length,1);
  assert.match(html,/bedroom humidity, bedroom temperature/); assert.match(html,/Garden/);
  assert.doesNotMatch(rowsHtml(h,list,1),/Open a window/);
  s["binary_sensor.bedroom_window"].state="on";
  assert.equal(airOut(h,list,now).room.id,"bath");
  w.attributes.temperature=29; w.attributes.humidity=55;
  assert.equal(airOut(h,list,now),null);
  assert.doesNotMatch(rowsHtml(h,list),/Open a window/);
});
test("no advice for rain, a headwind, extreme cold or a room that is no longer damp",()=>{
  const {h,list,w,s}=house(), one=list.filter(r=>r.id==="bedroom"), ask=()=>airOut(h,one,now);
  s["binary_sensor.rain"]=reading("on",{device_class:"precipitation"});
  assert.equal(ask(),null);
  delete s["binary_sensor.rain"];
  w.state="rainy"; assert.equal(ask(),null);
  w.state="sunny"; Object.assign(w.attributes,{wind_speed:24,wind_speed_unit:"km/h",wind_bearing:355});
  s["binary_sensor.bedroom_window"].attributes.azimuth=10;
  assert.equal(ask(),null);
  w.attributes.wind_bearing=180; assert.ok(ask());
  w.attributes.temperature=-8; assert.equal(ask().brief,true);
  w.attributes.temperature=-20; assert.equal(ask(),null);
  w.attributes.temperature=8; s["sensor.bedroom_humidity"].state="60"; assert.equal(ask(),null);
});
test("missing, stale, future, unavailable and implausible readings stay silent",()=>{
  for (const id of ["weather.garden","sensor.bedroom_humidity","sensor.bedroom_temperature"]) {
    for (const update of [{last_updated:null},{last_updated:new Date(now-31*60000).toISOString()},{last_updated:new Date(now+10000).toISOString()},{state:"unknown"},{state:"unavailable"}]) {
      const {h,list,s}=house(); Object.assign(s[id],update);
      assert.equal(airOut(h,list.filter(r=>r.id==="bedroom"),now),null);
    }
    const {h,list,s}=house(); delete s[id];
    assert.equal(airOut(h,list.filter(r=>r.id==="bedroom"),now),null);
  }
  const {h,list,w}=house();
  for(const humidity of [null,0,125,NaN]) {
    w.attributes.humidity=humidity; assert.equal(airOut(h,list,now),null);
  }
});
test("Fahrenheit readings agree with Celsius and a small difference is ignored",()=>{
  const {h,list,w,s}=house(), before=airOut(h,list,now);
  s["sensor.bedroom_temperature"].state="71.6"; s["sensor.bedroom_temperature"].attributes.unit_of_measurement="°F";
  Object.assign(w.attributes,{temperature:46.4,temperature_unit:"°F"});
  assert.ok(Math.abs(before.gain-airOut(h,list,now).gain)<.01);
  Object.assign(w.attributes,{temperature:71.6,humidity:73});
  assert.equal(airOut(h,list,now),null);
});
