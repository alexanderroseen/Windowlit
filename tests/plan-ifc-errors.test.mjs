import test from "node:test";
import assert from "node:assert/strict";
import { house } from "./plan-ifc-house.mjs";
globalThis.self ??= globalThis;
globalThis.window ??= globalThis;
globalThis.location ??= new URL("http://localhost/");
const F = "../custom_components/windowlit/www/windowlit/fn/";
const { read } = await import(F + "plan-import-ifc.js");
const { MAX_BYTES } = await import(F + "plan-import-ifc-step.js");
const file = (text, name = "test.ifc") => new File([text], name);
const data = house(), noWalls = data.replaceAll("IFCWALL", "IFCPROXY");
const noRooms = data.replaceAll("IFCSPACE(", "IFCPROXY(");
const insert = rows => data.replace("DATA;", "DATA;\n" + rows);

test("IFC archive, XML, truncation and size have actionable errors", async () => {
  await assert.rejects(read(file("PK", "a.IFCZIP")), /Unzip.*\.ifc/);
  await assert.rejects(read(file("<xml>", "a.ifcXML")), /Export as IFC STEP/);
  for (const n of [0, 100, data.length - 1, data.length - 25])
    await assert.rejects(read(file(data.slice(0,n))), /incomplete.*Export/);
  await assert.rejects(read({ size: MAX_BYTES + 1 }), /64 MB.*Export/);
  await assert.rejects(read(file(insert("#8000=IFCBUILDING();#8001=IFCBUILDING();"))), /one building/);
});

test("IFC empty, spaces alone, tessellation and missing units", async () => {
  await assert.rejects(read(file(noRooms.replaceAll("IFCWALL","IFCPROXY"))), /Include walls/);
  const { drawing, left } = await read(file(noWalls));
  assert.equal(drawing.rooms.length,2);
  assert.match(left[0][0], /Draw the walls/);
  const mesh = noRooms.replaceAll("IFCEXTRUDEDAREASOLID","IFCTRIANGULATEDFACESET").replaceAll("'Axis'","'Box'");
  await assert.rejects(read(file(mesh)), /axes.*triangles/);
  await assert.rejects(read(file(data.replace("IFCUNITASSIGNMENT","IFCPROXY"))), /Export in metres/);
});

test("IFC broken references and cyclic placements, clips and units terminate", async () => {
  for (const ref of ["#999999", "$1"]) {
    const broken = noRooms.replace(/(#\d+)=IFCLOCALPLACEMENT\(\$/g, "$1=IFCLOCALPLACEMENT(" + ref);
    await assert.rejects(read(file(broken)), /wall geometry/);
  }
  const cycle = data.replace(/(#\d+)=IFCBOOLEANCLIPPINGRESULT\(.DIFFERENCE.,#\d+/g, "$1=IFCBOOLEANCLIPPINGRESULT(.DIFFERENCE.,$1");
  assert.equal((await read(file(cycle))).drawing.walls.length, 8);
  const unit = house("IFC4","ft").replace(/(#\d+)=IFCMEASUREWITHUNIT\(([^,]+),#\d+/, "$1=IFCMEASUREWITHUNIT($2,$1");
  await assert.rejects(read(file(unit)), /length unit/);
});

test("50 MB IFC with quoted semicolons and comments yields while indexing", async t => {
  const parts = [], size = 50_000_000;
  for (let i = 0; i < 400; i++) {
    let block = "";
    for (let j = 0; j < 1000; j++)
      block += "#" + (100000 + i*1000 + j) + "=IFCPROPERTYSINGLEVALUE('Label; /* name */',$,IFCTEXT('A detailed description of an object in the model'),$);\n";
    parts.push(block);
  }
  const extra = size - new Blob([data, ...parts]).size;
  const [head,tail] = data.split("DATA;");
  const large = new File([head, "DATA;", ...parts, "/*", "#1=IFCWALL();".padEnd(extra-4), "*/", tail], "large.ifc");
  assert.equal(large.size, size);
  let ticks = 0;
  const timer = setInterval(() => ticks++, 5), start = performance.now();
  try {
    const { drawing } = await read(large);
    t.diagnostic("50 MB: " + Math.round(performance.now()-start) + " ms, timer ticks: " + ticks);
    assert.equal(drawing.walls.length, 10);
    assert.ok(ticks >= 2);
  } finally { clearInterval(timer); }
});
