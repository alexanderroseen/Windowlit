import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

globalThis.self = globalThis;
const ROOT = new URL("../custom_components/windowlit/www/windowlit/fn/", import.meta.url);
const { adaptConfig, mirrorParts, readName, translateData } = await import(new URL("field-names.js", ROOT));
const { PARTS } = await import(new URL("parts.js", ROOT)), { partOn } = await import(new URL("part-on.js", ROOT));
const panel = readFileSync(new URL("idle-choice.js", ROOT), "utf8");

test("the screensaver panel only reads data attributes that it draws", () => {
  const drawn = new Set([...panel.matchAll(/data-([a-z]+)/g)].map((m) => m[1]));
  const change = panel.slice(panel.indexOf('addEventListener("change"'), panel.indexOf('addEventListener("click"'));
  const read = [...change.matchAll(/\bd\.(\w+)/g)].map((m) => m[1]);
  assert.ok(read.length >= 4);
  assert.deepEqual(read.filter((x) => !drawn.has(x)), []);
});

test("every switch works both from the card configuration and from the saved choices", () => {
  for (const { id } of PARTS) for (const v of [true, false]) {
    assert.equal(partOn(adaptConfig({ ["vila_" + id]: v }), id), v, id);
    assert.equal(partOn(mirrorParts(translateData({ ["vila_" + id]: v })), id), v, id);
  }
});

test("a switch reaches the code that reads the idle_ name", () => {
  const saved = mirrorParts(translateData({ vila_nederbord: false, vila_night: false, vila_kameraljus: false, vila_bussljus: false }));
  for (const name of ["idle_precipitation", "idle_night", "idle_cameraLight", "idle_busLight"]) assert.equal(saved[name], false, name);
});

test("a new choice wins over the old name in the saved data", () => assert.equal(mirrorParts({ idle_night: true, vila_night: false }).idle_night, false));

test("every screensaver setting is offered once, and every source has something to choose from", async () => {
  const { partField } = await import("../custom_components/windowlit/www/windowlit/fn/parts.js");
  const { turnedOn, ent } = partField();
  for (const list of [turnedOn, ent]) assert.equal(new Set(list.map(([id]) => id)).size, list.length);
  for (const [id, selector] of ent) if (selector.entity) assert.ok(selector.entity.domain.length, id);
});

test("every choice with several options reaches the code that draws the screensaver and is shown again in the panel", async () => {
  const { CHOICE } = await import(new URL("parts.js", ROOT));
  const code = ["idle-card.js", "idle-row.js", "idle-still.js", "idle-board.js"].flatMap((f) => { try { return [readFileSync(new URL(f, ROOT), "utf8")]; } catch { return []; } }).join("\n");
  for (const [key, , , , , options] of CHOICE) {
    const name = readName(key), value = options.at(-1)[0], fresh = mirrorParts({ [key]: value }), again = mirrorParts(translateData({ [key]: value }));
    assert.ok(name && name.startsWith("idle_"), key);
    assert.equal(fresh[name], value, key + " applies at once");
    assert.equal(again[key], value, key + " is shown after a reload");
    assert.ok(code.includes(name) || name === "idle_quality", name + " is read by the screensaver");
  }
});
