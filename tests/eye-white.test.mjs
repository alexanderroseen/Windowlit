import { test } from "node:test";
import assert from "node:assert/strict";
import * as THREE from "../custom_components/windowlit/www/windowlit/three.module.min.js";
import { eyeWhite, shareRoom } from "../custom_components/windowlit/www/windowlit/fn/light-budget.js";

const warm = () => new THREE.Color(0xffa050), on = (attributes = {}) => ({ state: "on", attributes });

test("warm white light on a white wall is seen as nearly white, and still as warm", () => {
  for (const s of [on(), on({ color_mode: "brightness" }), on({ color_mode: "color_temp", rgb_color: [255, 167, 87] })]) {
    const c = eyeWhite(warm(), s);
    assert.ok(c.b > 0.3 && c.g > 0.5, c.getHexString()); assert.ok(c.r > c.g && c.g > c.b);
  }
});

test("a chosen colour is not washed out, and one that is off does not count", () => {
  assert.equal(eyeWhite(new THREE.Color(0xff0000), on({ color_mode: "rgb" })).getHex(), 0xff0000);
  assert.equal(eyeWhite(new THREE.Color(0x00ff00), on(), on({ color_mode: "hs" })).getHex(), 0x00ff00);
  assert.notEqual(eyeWhite(warm(), { state: "off", attributes: { color_mode: "rgb" } }).getHex(), warm().getHex());
});

test("ceiling lamps in the same room share the light; other rooms, small lamps and lamps outdoors are not touched", () => {
  const a = { roof: true, r: 1 }, b = { roof: true, r: 1 }, c = { roof: true, r: 2 }, d = { roof: false, r: 1 }, e = { roof: true, outdoor: true, r: 1 }, f = { roof: true, r: 0 };
  shareRoom([a, b, c, d, e, f], (q) => q.r || null);
  assert.ok(Math.abs(a.share - Math.SQRT1_2) < 1e-12); assert.equal(b.share, a.share); assert.equal(c.share, 1);
  for (const q of [d, e, f]) assert.equal(q.share, undefined);
  assert.ok(2 * a.share > 1, "two lamps are brighter than one");
});
