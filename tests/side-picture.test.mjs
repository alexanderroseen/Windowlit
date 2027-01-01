// A page that opens beside the picture of the house (sgsida) takes of its width. The picture keeps its height, and its buttons are slim where there is little room.
import test from "node:test"; import assert from "node:assert/strict"; import { readFileSync } from "node:fs";
const read = (f) => readFileSync(new URL(`../custom_components/windowlit/www/windowlit/fn/${f}`, import.meta.url), "utf8"), panel = read("panel.js"), floors = read("floors.js");

test("the picture is as tall as the window lets it be when a page stands beside it", () => {
  const rule = panel.match(/\.kort\.sgsida:not\(\.sgfokus\)>\.ram\.ram\{([^}]*)\}/)?.[1] || "";
  assert.match(rule, /min-height:calc\(100vh - var\(--header-height,56px\) - 76px\)/); assert.match(rule, /max-height:none/);
});
test("a low picture has the slim buttons for the floors and a narrow one only symbols at the top, never together with the layouts that have their own", () => {
  const [, free] = panel.match(/free = !card\.matches\("([^"]*)"\)/); assert.deepEqual(free.split(","), [".smal", ".sgdator"]);
  assert.match(panel, /toggle\("sglag", free && frame\.offsetHeight < 440\)/); assert.match(panel, /toggle\("sgsmalt", free && frame\.offsetWidth < 600\)/);
  const css = floors.slice(0, floors.indexOf("const WINDOW"));
  assert.ok(!/\.kort\.smal /.test(css), "every slim rule for the floors is for a low picture too"); assert.ok(css.includes(".kort:is(.smal,.sglag) .sgvn .nr{display:block"));
  assert.match(panel, /\.kort\.sgsmalt>\.ram>\.hoger>button\{width:44px;min-width:44px/);   // as large as a finger still
});
