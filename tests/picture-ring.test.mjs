// The ring around the 3D picture: inside it, and only for somebody who uses the keyboard. It lay outside, and was seen as a line under the picture.
import test from "node:test";
import assert from "node:assert/strict";
const { UI_CSS, ringForKeys } = await import(new URL("../custom_components/windowlit/www/windowlit/fn/ui/ui.js", import.meta.url));
const weight = (sel) => { const s = sel.replace(/:is\((.*)\)/, "[x]"); return [(s.match(/\[|\.|:(?!host)/g) || []).length, (s.match(/(^| )[a-z]+/g) || []).length]; };
const rules = [...UI_CSS.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]*:focus-visible)\s*\{([^}]*)\}/g)].map((m) => ({ sel: m[1].trim(), css: m[2] }));
test("the ring of the picture weighs more than that of a button, and lies inside", () => {
  const all = rules.find((r) => r.sel.includes(",[tabindex])")), pic = rules.find((r) => / canvas[^ ]*:focus-visible$/.test(r.sel) && !r.sel.includes("byhand"));
  assert.ok(all && pic); assert.match(pic.css, /outline-offset:-3px/); const a = weight(pic.sel), b = weight(all.sel); assert.ok(a[0] > b[0] || (a[0] === b[0] && a[1] >= b[1] && rules.indexOf(pic) > rules.indexOf(all)), `${a} against ${b}`);
});
test("no ring after a tap, and it is back with the first key", () => {
  const on = {}, set = new Set(), root = { addEventListener: (t, f) => (on[t] = f) }; ringForKeys(root, { classList: { add: (c) => set.add(c), remove: (c) => set.delete(c) } });
  on.pointerdown(); assert.ok(set.has("byhand")); on.keyup(); assert.equal(set.size, 0); on.pointerdown(); on.keydown(); assert.equal(set.size, 0);
  assert.match(rules.find((r) => r.sel.includes(".byhand")).css, /outline:none/);
});
