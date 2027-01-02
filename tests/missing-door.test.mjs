import test from "node:test";
import assert from "node:assert/strict";
import { homeStatus } from "../custom_components/windowlit/www/windowlit/fn/home-status.js";

test("a configured door or lock that has disappeared still counts as silent", () => {
  const door = "binary_sensor.door", lock = "lock.front";
  const config = { read: [lock], openings: [door] };
  const h = { language: "en", states: { [lock]: { state: "locked", attributes: {} } } };
  const row = () => homeStatus(h, config)[1];
  assert.equal(row().missing, 1);
  assert.doesNotMatch(row().text, /Everything/);
  h.states[door] = { state: "off", attributes: { device_class: "door" } };
  assert.equal(row().level, "ok");
  delete h.states[lock];
  assert.equal(row().missing, 1);
  assert.doesNotMatch(row().text, /Everything/);
  assert.equal(homeStatus(h, { ...config, indoor: new Set([lock]) })[1].missing, 0);
});
