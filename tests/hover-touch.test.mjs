// A finger leaves :hover behind on what it pressed. A tab, a chip or a button then looks chosen though it is not (F31-C8):
// a background that follows the pointer is only for a screen that has one.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const FN = new URL("../custom_components/windowlit/www/windowlit/fn/", import.meta.url);
for (const f of ["style.js", "ui/ui.js", "ui/styrpanel.js", "ui/tema-kol.js"]) test(`${f}: no background stays behind after a tap`, () => {
  const s = readFileSync(new URL(f, FN), "utf8").replace(/\$\{\w+\}/g, "x"); let seen = 0;
  for (let i = s.indexOf(":hover"); i >= 0; i = s.indexOf(":hover", i + 1)) {
    if (s.slice(0, i).endsWith("(hover")) continue;   // the condition itself
    const rule = s.slice(i, s.indexOf("}", i)); if (!/background:|box-shadow:/.test(rule)) continue; seen++;
    const line = s.slice(s.lastIndexOf("\n", i) + 1, i); assert.match(line, /@media \(hover:hover\)\{[^{}]*$/, line.slice(-90));
  }
  assert.ok(seen > 0);
});
