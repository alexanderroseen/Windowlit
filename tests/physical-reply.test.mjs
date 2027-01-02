import test from "node:test";
import assert from "node:assert/strict";
import { send } from "../custom_components/windowlit/www/windowlit/fn/send.js";

for (const [domain, action] of [["lock", "lock"], ["alarm_control_panel", "alarm_arm_home"], ["cover", "open_cover"]]) {
  test(domain + " refuses a disconnected socket, gives up once, and never replays", async t => {
    t.mock.timers.enable({ apis: ["setTimeout"] });
    const connection = new EventTarget(), id = domain + ".test";
    let calls = 0;
    const h = { connection, states: { [id]: { state: "off", attributes: {} } },
      callService() { ++calls; return new Promise(() => {}); } };
    const go = () => send(h, domain, action, { entity_id: id }, undefined, { hides: "" });
    connection.connected = false;
    const refused = go();
    assert.equal(calls, 0);
    await assert.rejects(refused, /Connection lost/);
    connection.connected = true;
    const first = go();
    connection.dispatchEvent(new Event("disconnected"));
    await assert.rejects(first, /Connection lost/);
    connection.dispatchEvent(new Event("ready"));
    assert.equal(calls, 1);
    const second = go();
    t.mock.timers.tick(15001);
    await assert.rejects(second, /not responding/);
    assert.equal(calls, 2);
    h.callService = async () => { ++calls; };
    await go();
    assert.equal(calls, 3);
  });
}
