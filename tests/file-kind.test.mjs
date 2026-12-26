/* One way in for a file: what is in it decides which tool opens, not its name, and what cannot be read says what to do instead. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileKind, kindOf, INSTEAD } from "../custom_components/windowlit/www/windowlit/fn/file-kind.js";

test("each kind of file finds its tool", () => {
  for (const [name, head, want] of [
    ["plan.png", "\u0089PNG\r\n", "picture"], ["IMG_1.HEIC", "\0\0\0\u0018ftypheic", "picture"], ["plan.jpg", "", "picture"],
    ["plan.svg", '<?xml version="1.0"?>\n<!-- x --><svg xmlns="a">', "lines"], ["plan.dxf", "  0\r\nSECTION\r\n  2\r\nHEADER", "lines"], ["plan.dxf", "999\nMade by a program\n0\nSECTION", "lines"],
    ["house.glb", "glTF\u0002", "model"], ["plan.pdf", "%PDF-1.7", "pdf"], ["home.sh3d", "PK\u0003\u0004", "sh3d"], ["home.sh3x", "PK\u0003\u0004", "sh3d"], ["house.obj", "", "obj"], ["house.txt", "# Blender v4.2\n# www.blender.org\nmtllib house.mtl\no Walls\n", "obj"], ["house.obj", "v 0.1 -2 3e-2\nv 1 2 3\n", "obj"], ["my-house.json", '{"type":"sg-husritning"', "drawing"], ["answer.txt", "Here is the house:\n```json\n{", "drawing"],
  ]) assert.equal(fileKind(name, "", head), want, name);
});
test("the content goes before the name", () => {
  assert.equal(fileKind("house", "", "glTF\u0002"), "model");
  assert.equal(fileKind("plan.jpg", "image/jpeg", "%PDF-1.7"), "pdf");
  assert.equal(fileKind("download.txt", "text/plain", "0\nSECTION\n"), "lines");
  assert.equal(fileKind("house.json", "", '{ "asset": { "version": "2.0" }'), "gltf");
  assert.equal(fileKind("home.sh3d", "", "PK\u0003\u0004"), "sh3d");
  assert.equal(fileKind("scan.usdz", "", "PK\u0003\u0004"), "mesh");
  assert.equal(fileKind("photos.zip", "", "PK\u0003\u0004"), "zip");
});
test("what cannot be read says what to do instead, and the unknown is unknown", () => {
  for (const n of ["a.dwg", "a.stl", "a.ifc", "a.gltf", "a.zip"]) assert.ok(INSTEAD[fileKind(n)], n);
  assert.equal(fileKind("letter.docx"), null);
  assert.equal(fileKind("photo", "image/x-new"), "picture");
});
test("it reads only the start of a file", async () => {
  assert.equal(await kindOf(new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47]), new Uint8Array(5000)], "x")), "picture");
});
