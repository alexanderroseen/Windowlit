import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
const root = new URL("../custom_components/windowlit/www/windowlit/", import.meta.url), read = (f) => readFileSync(new URL(f, root), "utf8");
const files = ["windowlit-card.js", ...["fn/", "fn/ui/"].flatMap((d) => readdirSync(new URL(d, root)).filter((f) => f.endsWith(".js")).map((f) => d + f))];

test("no page draws an arrow of its own for a row that opens", () => {
  for (const f of files) { if (f === "fn/fold-arrow.js") continue; const s = read(f);
    assert.doesNotMatch(s, /summary::(before|after)\{[^}]*content:/, f); assert.doesNotMatch(s, /[▸▾]"\s*:\s*"[▸▾]|content:"[▸▾]"/, f); }
});
test("the card, the dashboard and both editors have the shared arrow", () => {
  for (const f of ["fn/style.js", "fn/dashboard-card.js", "fn/dashboard-editor.js", "fn/quick-editor.js"]) assert.match(read(f), /= `\$\{FOLD_ARROW\}/, f);
});
test("the arrow turns when the row is open, for a summary and for a button", () => {
  const s = read("fn/fold-arrow.js"); assert.match(s, /details\[open\]>summary::after/); assert.match(s, /\[aria-expanded=true\]::after/); assert.match(s, /min-height:44px/);
});
test("what a screen always shows is not listed as shown, and a phone has the number on the button", () => {
  const s = read("fn/mode-sheet.js"); assert.match(s, /F\.active\(id\) && \(!F\.standardOn\?\.\(id\)/); assert.match(s, /\.lgk\[data-count\]::after\{content:attr\(data-count\)/); assert.match(s, /Layers, \{n\} shown/);
});
test("a deck is told from the ground in Focus, also when its parts are drawn as one", () => {
  assert.match(read("fn/merged-meshes.js"), /userData\.deck = l\.every/); const s = read("fn/scene-look.js"); assert.match(s, /userData\?\.deck \|\| DECK\.test\(n\)/); assert.match(s, /\( defined\( LOOK_FOCUS \) \|\| defined\( LOOK_FOCUSGREEN \) \) && defined\( ON_DECK \)/);
});
