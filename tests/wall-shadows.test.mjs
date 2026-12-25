// The sun's shadows on the walls: a wall never shades itself, and the eaves shade the walls upstairs, which hide together with the roof.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const W = new URL("../custom_components/windowlit/www/windowlit/", import.meta.url), card = await readFile(new URL("windowlit-card.js", W), "utf8");
globalThis.localStorage ??= { getItem: () => null, setItem() {}, key: () => null, length: 0 };
const { buildHouseEverything } = await import(new URL("fn/planbuild.js", W));

test("the shadow is looked up closer to the wall than half the thinnest outer wall", () => {
  const n = Number(card.match(/s\.normalBias = ([\d.]+);/)[1]); assert.ok(n >= 0.03 && n <= 0.06, String(n));   // under a texel or two it speckles
});

test("of what hides with the roof, the walls and the gables take shadows, and nothing else does", async () => {
  const re = new RegExp(card.match(/g !== grp\.roof \|\| \/(.+?)\/\.test\(o\.n\)/)[1]);
  const plan = JSON.parse(await readFile(new URL("demo_homes/show-home.json", W), "utf8")), d = await buildHouseEverything(plan), upstairs = d.groups.roof;
  for (const n of ["vagg_s1", "vagg_w1", "tak_gavel_k1_1"]) assert.ok(upstairs.includes(n) && re.test(n), n);
  assert.deepEqual(upstairs.filter((n) => re.test(n) && !/^(vagg|tak_gavel)_/.test(n)), []);
  for (const n of ["tak_sadel_k1_1", "tak_pulpet_k2_1", "fonster_cn", "golv_bedroom", "chimney_k1_1"]) assert.ok(upstairs.includes(n) && !re.test(n), n);
});
