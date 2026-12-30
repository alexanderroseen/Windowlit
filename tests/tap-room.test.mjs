import test from "node:test"; import assert from "node:assert/strict";
const W = new URL("../custom_components/windowlit/www/windowlit/fn/", import.meta.url), { roomFirst, ROOM_FIRST } = await import(new URL("room-at.js", W)), { sceneShort } = await import(new URL("scene-lights.js", W)), { AreaSky } = await import(new URL("area-sky.js", W));
test("a lamp in a room that is small on the screen gives way to the room, and not when it is near", () => {
  const room = [{ id: "a", box: [0, 0, 4, 3], y: 0 }], at = (scale) => (x, y, z) => [x * scale, z * scale];
  assert.equal(roomFirst(room, at(30)), true); assert.equal(roomFirst(room, at(ROOM_FIRST / 4 + 1)), false); assert.equal(roomFirst([], at(1)), false);
  assert.equal(roomFirst([...room, { id: "b", box: [4, 0, 9, 3], y: 0 }], at(30)), false, "two rooms in one group are measured together");
});
test("a scene is called without the name of its room", () => {
  for (const [name, room, want] of [["Bastun (mys)", "Bastu", "Mys"], ["Sovrummet - läsa", "Sovrum", "Läsa"], ["Kitchen: dinner", "Kitchen", "Dinner"], ["Badrum", "Badrum", "Badrum"], ["Hallway lamp", "Hall", "Lamp"], ["Kitchenette warm", "Kitchen", "Kitchenette warm"], ["Movie", "Living room", "Movie"], ["Natt", "", "Natt"]]) assert.equal(sceneShort(name, room), want, name);
});
test("an empty sky is said, and a home without a source says nothing", () => {
  const s = new AreaSky({ _hass: { states: {} } }, () => {}); assert.equal(s.said(), "");
  s.planes.lists.set("sensor.x", {}); assert.equal(s.said(), "No aircraft nearby right now."); s.planes.known.set("a", { course: 10, at: Date.now() }); assert.equal(s.said(), "1 aircraft nearby.");
});
