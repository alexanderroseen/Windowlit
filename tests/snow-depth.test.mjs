import test from "node:test";
import assert from "node:assert/strict";
globalThis.self ??= globalThis;
const base = process.env.CARD_FN || "../custom_components/windowlit/www/windowlit/fn/";
const load = (name) => import(base + name + ".js");
const { paintGroundSnow, snowDepth, snowField, snowFraction, mergedSnow } = await load("snow-depth");
const T = await load("../three.module.min");
const state = (n, unit="cm") => ({state:String(n), attributes:{unit_of_measurement:unit}});
const home = depth => ({
  _snow_on:true, _hass:{states:{depth:state(depth)}}, _data:{entityList:{snow:"depth"}}
});

test("only measured lengths supply a depth", () => {
  for (const [v,u] of [[2.54,"cm"],[25.4,"mm"],[0.0254,"m"],[1,"in"],[1,'"']])
    assert.ok(Math.abs(snowDepth(state(v,u))-2.54)<1e-8);
  for (const x of [undefined,state(""),state(-1),state("unknown"),state("on"),state(40,"%"),state(3,""),state(1,"mm/h")])
    assert.equal(snowDepth(x),null);
});

test("the same patches grow monotonically and disappear into full cover at five cm", () => {
  const tile = snowField();
  assert.deepEqual(tile,snowField());
  const fractions = [1,2,3,4,5].map(d=>snowFraction(home(d)) ?? 1);
  const hits = fractions.map(f=>tile.filter(v=>v/255<=f).length);
  assert.ok(hits[0]/tile.length>0.08 && hits[0]/tile.length<0.13);
  assert.equal(hits[4],tile.length);
  assert.ok(hits.every((n,i)=>!i || hits[i-1]<n));
  for (const key of ["_season","_snowTest","_pictureSnow"]) assert.equal(snowFraction({...home(1),[key]:true}),null);
  assert.equal(snowFraction({...home(1),_snow_on:false}),null);
});

function material() {
  const m = new T.MeshLambertMaterial();
  m.userData.baseColor = new T.Color(0x5b7532);
  return m;
}
function shader(m,type="lambert") {
  const s = {...T.ShaderLib[type],uniforms:{}};
  m.onBeforeCompile(s);
  return s;
}

test("no extra objects, cleared areas and roofs stay untouched, a depth change updates one uniform", () => {
  const k = home(1), lawn = material(), road = material(), roof = material(), plot = material();
  plot.userData.nameLabel = "mark";
  k._snow = [{m:lawn,lawn:true},{m:road,n:"mark_asphalt_a"},{m:roof},{m:plot}];
  k._scen5 = {soft:{material:material()},far:{material:material()}};
  const before = lawn.onBeforeCompile;
  const paint = () => paintGroundSnow(T,k,new Set(["mark_asphalt_a"]));
  paint();
  assert.equal(road.onBeforeCompile,before);
  assert.equal(roof.onBeforeCompile,before);
  assert.equal(k._snow.length,4);
  const s = shader(lawn,"basic"), { wlCover,wlSnow } = s.uniforms;
  assert.match(s.vertexShader,/wlGround = \(modelMatrix/);
  assert.match(s.fragmentShader,/texture2D\(wlSnow/);
  assert.equal(wlSnow.value,shader(plot).uniforms.wlSnow.value);
  assert.equal(wlSnow.value,shader(k._scen5.far.material).uniforms.wlSnow.value);
  const v = lawn.version, a = wlCover.value;
  k._hass.states.depth = state(3); paint();
  assert.ok(wlCover.value>a);
  assert.equal(lawn.version,v);
  for (const reading of [state(5),state("on"),state(30,"%")]) {
    k._hass.states.depth = reading; paint(); assert.equal(wlCover.value,-1);
  }
});

test("one merged ground mesh can carry bare and snowy parts without splitting", () => {
  const k = home(2), a = material(), b = material();
  k._snow = [{m:a,n:"mark_grass_a"},{m:b,n:"mark_tiles_b"}];
  paintGroundSnow(T,k,new Set(["mark_tiles_b"]));
  const me = new T.Mesh(new T.PlaneGeometry(),material());
  me.userData.ground=true;
  const group = {me,it:[{mat:a,from:0,to:6},{mat:b,from:6,to:12}]};
  const geometry = me.geometry, count = geometry.index.count;
  mergedSnow(T,group,k._snowFraction);
  const attr = geometry.getAttribute("wlSurface");
  assert.deepEqual([0,1,2,3].map(i=>attr.getW(i)),[1,1,0,0]);
  assert.match(shader(me.material).vertexShader,/wlBase = wlSurface/);
  assert.equal(me.geometry,geometry);
  assert.equal(geometry.index.count,count);
  assert.equal(geometry.groups.length,0);
});
