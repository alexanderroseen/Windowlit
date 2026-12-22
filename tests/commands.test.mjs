import test from "node:test";
import assert from "node:assert/strict";
globalThis.self = globalThis;
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const root = "../custom_components/windowlit/www/windowlit/fn/";
const S = await import(root + "ha-storage.js"), C = await import(root + "commands.js");
// A Home Assistant that knows the commands in `known`; storage answers with the field `field`.
const home = (known, field, data = {}) => {
  const asked = [], system = {};
  return { asked, system, data, connection: { subscribeMessage: async (cb, m) => { asked.push(m.type); cb({ value: data[m.key], [field]: m.key in data }); return () => {}; } },
    callWS: async (m) => {
      asked.push(m.type);
      if (m.type === "frontend/get_system_data") return { value: system[m.key] };
      if (m.type === "frontend/set_system_data") { system[m.key] = m.value; return {}; }
      if (!known.includes(m.type)) throw Object.assign(new Error("Unknown command."), { code: "unknown_command" });
      if (/write|skriv/.test(m.type)) { data[m.key] = m.value; return {}; }
      return { value: data[m.key] ?? null, [field]: m.key in data };
    } };
};
for (const [what, known, field, read, write, follow] of [
  ["new integration", ["windowlit/read", "windowlit/write"], "exists", "windowlit/read", "windowlit/write", "windowlit/subscribe"],
  ["integration not restarted since 0.2.5", ["windowlit/las", "windowlit/skriv"], "finns", "windowlit/las", "windowlit/skriv", "windowlit/folj"]]) {
  test(`${what}: reads, saves and follows in Windowlit's storage`, async () => {
    const h = home(known, field, { sg_a: 1 });
    assert.equal(await S.read(h, "sg_a"), 1);
    await S.write(h, "sg_b", 2);
    assert.equal(h.data.sg_b, 2); assert.deepEqual(h.system, {}, "nothing may land in the system data");
    let got; S.follow(h, "sg_a", (v) => { got = v; }); await new Promise((r) => setTimeout(r, 5));
    assert.equal(got, 1); assert.ok([read, write, follow].every((t) => h.asked.includes(t)), h.asked.join(" "));
  });
  test(`${what}: a key that was never saved is looked up in the system data`, async () => {
    const h = home(known, field); h.system.sg_old = "kept";
    assert.equal(await S.read(h, "sg_old"), "kept");
    let got; S.follow(h, "sg_old", (v) => { got = v; }); await new Promise((r) => setTimeout(r, 5)); assert.equal(got, "kept");
  });
}
test("without the integration everything stays in the system data", async () => {
  const h = home([], "exists"); await S.write(h, "sg_a", 3); assert.equal(h.system.sg_a, 3); assert.equal(await S.read(h, "sg_a"), 3);
});
test("a refused command is not repeated under its old name", async () => {
  const asked = []; await assert.rejects(C.command({ callWS: async (m) => { asked.push(m.type); throw { code: "denied" }; } }, "options"));
  assert.deepEqual(asked, ["windowlit/options"]);
});
test("model files are fetched from the old address when the new one is missing", async () => {
  const asked = []; const r = await C.modelFile({ fetchWithAuth: async (u) => { asked.push(u); return { status: u.includes("/files") ? 404 : 200 }; } }, "/glb_abcdef.glb");
  assert.equal(r.status, 200); assert.deepEqual(asked, ["/api/windowlit/files/glb_abcdef.glb", "/api/windowlit/fil/glb_abcdef.glb"]);
});
