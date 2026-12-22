import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const read = (path) => readFileSync(new URL(`../custom_components/windowlit/www/windowlit/datasource/${path}`, import.meta.url), "utf8");

// The demo buses vanished when the code read a new name for a value that the data still stored under the old one.
test("every computed value in the demo data is read by the demo source", () => {
  const source = read("demo.js");
  const keys = new Set(read("demo-devices.json").match(/"\$[a-z_]+"(?=\s*:)/g).map((key) => key.slice(1, -1)));
  assert.ok(keys.size > 0);
  for (const key of keys) assert.ok(source.includes(`a.${key}`), key);
});

test("every device in a demo home belongs to a room in that home, or outdoors", () => {
  const folder = new URL("../custom_components/windowlit/www/windowlit/demo_homes/", import.meta.url);
  for (const file of readdirSync(folder)) {
    const home = JSON.parse(readFileSync(new URL(file, folder), "utf8"));
    const areas = new Set([...(home.room || home.rooms).map((r) => r.area_id || r.id), "outdoor"]);
    for (const d of home.devices || []) assert.ok(areas.has(d[4]), `${file}: ${d[0]} is in ${d[4]}`);
  }
});

test("the ground is found under both its names", () => {
  // The plot is called ground_plot, other ground surfaces mark_...: snow drifts and lamp light disappeared when only one was looked for.
  for (const file of ["windowlit-card.js", "fn/cameras.js", "fn/light-map.js", "fn/weather-layer.js"]) {
    const text = readFileSync(new URL(`../custom_components/windowlit/www/windowlit/${file}`, import.meta.url), "utf8");
    assert.match(text, /\(\?:mark_\|ground_plot\)/, file);
  }
});
