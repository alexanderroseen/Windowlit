// The shade behind the weather lay over the clock on a narrow screen: every shade is under all the words.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const src = (f) => readFileSync(new URL("../custom_components/windowlit/www/windowlit/fn/" + f, import.meta.url), "utf8");
for (const [file, box] of [["idle-info.js", "vilo-info"], ["idle-row.js", "vilo-vader"]]) test(`${box}: its shade is under the words of both`, () => {
  const s = src(file), own = s.split("\n").filter((l) => new RegExp(`^  \\.${box}\\{`).test(l)).join("\n");
  assert.ok(own); assert.doesNotMatch(own, /z-index|isolation|opacity|transform/, "a layer of its own puts its shade over the other");
  assert.match(s, new RegExp(`\\.${box}>\\*\\{position:relative;z-index:2\\}`));
  assert.match(s, new RegExp(`\\.${box}[^{]*::before\\{content:"";position:absolute;z-index:1;`));
});
test("the clock fades in its parts, so that it gets no layer while it moves", () => { assert.match(src("idle-info.js"), /\.vilo-info\.byter>\*,\.vilo-info\.byter::before\{opacity:0\}/); });
