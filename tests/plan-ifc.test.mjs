import test from "node:test";
import assert from "node:assert/strict";
import { house } from "./plan-ifc-house.mjs";
globalThis.self ??= globalThis;
globalThis.window ??= globalThis;
globalThis.location ??= new URL("http://localhost/");
const F = "../custom_components/windowlit/www/windowlit/fn/";
const { read } = await import(F + "plan-import-ifc.js");
const { check } = await import(F + "plan-check.js");
const near = (x, y) => assert.ok(Math.abs(x-y) < .01, x + " vs " + y);
const file = text => new File([text], "test.ifc");

for (const schema of ["IFC2X3","IFC4"]) for (const unit of ["m","mm","ft"]) {
  test(schema + " in " + unit + " with nested placements and linked openings", async () => {
    const home = { areas: { room: { name: "åäö's; room", area_id: "room" } } };
    const { drawing: d, names } = await read(file(house(schema,unit)),home);
    assert.deepEqual(names,["Ground","Upper"]);
    assert.equal(d.north,90);
    assert.equal(d.bodies[0].floors,2);
    assert.deepEqual(d.bodies[0].ceilings,[2.7,2.7]);
    assert.equal(d.rooms[0].area_id,"room");
    for (let i=0; i<2; i++) {
      const walls = d.walls.filter(w => w.floor === i);
      assert.equal(walls.length,5);
      const room = d.rooms[i];
      assert.equal(room.name,"åäö's; room");
      assert.equal(room.floor,i);
      near(room.p[0][0],13.9); near(room.p[0][1],-9.1);
      walls.forEach(({ a,b,t },j) => {
        near(Math.hypot(a[0]-b[0], a[1]-b[1]),j < 2 ? 8 : 6);
        near(t,.2);
      });
      assert.deepEqual(walls[0].a,[14,-9]);
      assert.deepEqual(walls[0].b,[14,-17]);
      for (const [j,kind,pos,w,h] of [[0,"door",1.45,.9,2.1],[2,"window",2.7,1.4,1.3]]) {
        const o = d.openings.find(o => o.wall === walls[j].id);
        assert.equal(o.type,kind);
        near(Math.min(o.pos,(j ? 6 : 8)-o.pos),pos);
        near(o.width,w); near(o.height,h);
        if (j) near(o.sill,.85);
      }
    }
    const r = check(d,home);
    assert.equal(r.count.walls,10);
    assert.equal(r.plan.openings.length,4);
  });
}

test("pitched roof, catalogue dimensions, stair types and omitted objects", async () => {
  const data = house("IFC4","mm",({ add, rep, shape, box, product, level, rel, frame, dir }) => {
    const roof = product("ROOF","Roof",level,null,null,".GABLE_ROOF.");
    const slab = product("SLAB","Roof side",level,shape(rep(box(4,6,.25,0,0,frame(0,0,0)))));
    rel("AGGREGATES",roof,"(" + slab + ")");
    const rad = add("SIUNIT","*",".PLANEANGLEUNIT.",null,".RADIAN.");
    const angle = add("PROPERTYSINGLEVALUE","'Slope'",null,"IFCPLANEANGLEMEASURE(0.52359878)",rad);
    rel("DEFINESBYPROPERTIES","(" + roof + ")",add("PROPERTYSET","'id'",null,"'Pset_RoofCommon'",null,"(" + angle + ")"));
    for (const kind of ["FURNITURE","FURNISHINGELEMENT","SANITARYTERMINAL"]) {
      product(kind,"Chair",level,shape(rep(box(.45,.5,.85))));
    }
    product("STAIR","S1",level,shape(rep(box(.9,2.6,2.5))),null,".STRAIGHT_RUN_STAIR.");
    product("FURNITURE","Unmatched",level,shape(rep(box(.1,.1,.1))));
    product("FURNITURE","Missing geometry",level,null);
  });
  const entry = (nameLabel,m) => ({ nameLabel,m,f:true,shelf:"building" });
  const kinds = { types: { chair: entry("Chair",[45,50,85]), stairs: entry("Staircase",[90,260,250]) } };
  const { drawing, left } = await read(file(data),{ kinds });
  assert.deepEqual(drawing.bodies[0].roof,{ shape:"gable",pitch:30 });
  assert.deepEqual(drawing.furniture.map(x => x.type),["chair","chair","chair","stairs"]);
  assert.equal(drawing.furniture[0].facing,90);
  assert.equal(left[0][1].n,2);
  assert.match(left[0][1].a,/Unmatched, Missing geometry/);
});
test("unsupported roof form is reported, not inferred", async () => {
  const data = house("IFC4","m",({product,level}) => product("ROOF","Unknown roof",level,null,null,".USERDEFINED."));
  const { drawing, left } = await read(file(data));
  assert.equal(drawing.bodies[0].roof,undefined);
  assert.equal(left[0][1].a,"Unknown roof");
});

