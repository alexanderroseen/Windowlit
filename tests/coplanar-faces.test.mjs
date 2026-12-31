import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

// Two parts of different colours whose upright sides lie in the same plane take turns at being seen: the side blinks when the camera turns.
globalThis.self = globalThis;
const base = new URL("../custom_components/windowlit/www/windowlit/fn/", import.meta.url);
const { types, buildObject } = await import(new URL("kit.js", base));
const { sharedPlaces } = await import("./coplanar-look.mjs");
const registry = await types(async (path) => JSON.parse(await readFile(new URL(path, base), "utf8")));

/** The sides of a model by plane and the way they look: axis, sign and place in half millimetres, each with its colour and its rectangle in centimetres. */
function sides(o) {
  const out = new Map();
  for (const { p, i, m } of o.d) for (let t = 0; t < i.length; t += 3) {
    const [a, b, c] = [0, 1, 2].map((j) => [0, 1, 2].map((x) => p[i[t + j] * 3 + x])), e = b.map((v, x) => v - a[x]), f = c.map((v, x) => v - a[x]);
    const n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], l = Math.hypot(...n); if (l < 1e-6) continue;
    const axis = n.findIndex((v) => Math.abs(v) / l > 0.9999); if (axis < 0 || axis === 1) continue;
    const [u, v] = [0, 1, 2].filter((x) => x !== axis), key = axis + (n[axis] > 0 ? "+" : "-") + Math.round(a[axis] * 20), all = (x) => [a[x], b[x], c[x]];
    (out.get(key) || out.set(key, []).get(key)).push({ m, r: [Math.min(...all(u)), Math.min(...all(v)), Math.max(...all(u)), Math.max(...all(v))] });
  }
  return out;
}
/** The largest place two colours share, in square centimetres. */
function shared(o) {
  let most = 0;
  for (const l of sides(o).values()) if (l.some((q) => q.m !== l[0].m)) for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) {
    if (l[i].m === l[j].m) continue; const a = l[i].r, b = l[j].r, w = Math.min(a[2], b[2]) - Math.max(a[0], b[0]), h = Math.min(a[3], b[3]) - Math.max(a[1], b[1]);
    if (w > 0.5 && h > 0.5) most = Math.max(most, w * h);
  }
  return most;
}
const COLOURS = ["#ff0000", "#00ff00", "#0000ff", "#ffff00"];   // told apart: parts of the same colour are one part in the model
const built = (type, m) => buildObject("fm_test", { type, m, f: COLOURS.slice(0, Math.max(2, registry[type].f?.length || 0)), x: 0, y: 0, z: 0 }).o;

// Models that have it where nobody can see it, with the reason. The last test shows with rays that it is true; a model that can be seen from any side does not belong here. The list only gets shorter.
const APART = "barrelSauna boardedSlopedCeiling chives floorMirror skiRack".split(" ");   // the rectangles around the two sides meet, the sides themselves do not
const COVERED = "amplifier arcadeMachine basketballHoop cloudWallLights crossBracedDoor dartboard dialThermostat dollhouse doubleGate drillPress eavesShedLeft eavesShedRight floorSpeaker gardenGate guitar heatPumpOutdoorUnit hedgeTrimmer irrigationValve juniorBed ladderShelf ovenBaseCabinet pinballMachine pitchedShed playKitchen playhouse poolHeater portableAirConditioner portableGenerator roofLadder saunaHeater sewingMachine snowBlower stairLiftLeft subwoofer threePaneDoor toolBoard wallSocket washerDryerStack woodCooker".split(" ");   // another part of the model lies close over the place: boards over a wall, a panel over a carcass, a foot under a post
const INSIDE = "chickenCoop coatHookRail motorhome movingBoxes nasBox nestBox porchPlayhouse rolledBlind roofBox rowingMachine windowShutter".split(" ");   // the place is inside a closed body, or where two parts stand against each other
const KNOWN = new Set([...APART, ...COVERED, ...INSIDE]);

test("no model has two colours in the same upright plane", () => {
  const bad = [], well = [];
  for (const [type, model] of Object.entries(registry)) {
    const cm2 = shared(built(type, model.m));
    if (cm2 > 4 && !KNOWN.has(type)) bad.push(`${type} ${Math.round(cm2)} cm2`); if (cm2 <= 4 && KNOWN.has(type)) well.push(type);
  }
  assert.equal(bad.join(", "), ""); assert.deepEqual(well, [], "mended: take them out of KNOWN");
});

test("the handrail of a railing is narrower than its posts, in every size", () => {
  for (const m of [[100, 8, 90], [200, 8, 95], [290, 8, 95], [600, 8, 110]]) assert.ok(shared(built("deckRail", m)) <= 4, m.join());
});

const total = (l, key) => l.reduce((sum, q) => sum + q[key], 0);
/* A device on the model marks the parts that move, so an open door, a lifted lid or a raised roof hides nothing. */
const looked = (type) => { const { o, material } = buildObject("fm_test", { type, m: registry[type].m, f: COLOURS.slice(0, Math.max(2, registry[type].f?.length || 0)), x: 0, y: 0, z: 0, ent: "binary_sensor.test" }); return sharedPlaces(o, material); };

test("every model in KNOWN is hidden: from no direction can the shared place be seen", () => {
  const seen = [...KNOWN].map((type) => [type, looked(type)]).filter(([, l]) => total(l, "seen") > 0).map(([type, l]) => `${type} ${total(l, "seen").toFixed(1)} cm2`);
  assert.deepEqual(seen, []);
  for (const type of APART) assert.equal(looked(type).length, 0, type + " shares a place after all: say where it is hidden instead");
});

test("the rays find a place that is seen, and one that a part covers", () => {
  const slab = (m, x1, x2, z1, z2) => { const p = [], i = []; for (const y of [0, 20]) p.push(x1, y, z1, x2, y, z1, x2, y, z2, x1, y, z2); for (const [a, b, c, d] of [[0, 1, 2, 3], [4, 7, 6, 5], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]]) i.push(a, b, c, a, c, d); return { m, p, i }; };
  const two = [slab("a", 0, 20, 0, 5), slab("b", 5, 15, 1, 5)], seen = (d) => total(sharedPlaces({ d }), "seen");
  assert.ok(seen(two) > 100, "two boards with their fronts in one plane"); assert.equal(seen([...two, slab("c", -1, 21, 5, 6)]) > 0, false, "a board over them");
  assert.ok(seen([...two, slab("c", -1, 12, 5, 6)]) > 0, "a board over a part of them"); assert.ok(seen([...two, { ...slab("c", -1, 21, 5, 6), r: "door" }]) > 100, "a door that opens");
});
test("what blinked in small places, or in a small size, does not any more", () => {
  const small = "computer tvAntenna wallCabinetRow fireBlanket showerGlassStay rotaryDryer wineRack trolleyJack", size = "insectHotel parcelBox exitSign allInOnePrinter", mine = "topLoadWasher doubleWallOven ovenMicroHousing topHandleBaseCabinet wallBedClosed wallBedOpen kotatsu";
  const at = (type, k) => shared(built(type, registry[type].m.map((v) => v * k)));
  for (const type of `${small} ${mine}`.split(" ")) assert.equal(at(type, 1), 0, type);
  for (const type of `${size} ${mine}`.split(" ")) for (const k of [0.6, 0.7, 0.8, 0.9, 1, 1.4]) assert.ok(at(type, k) <= 4, `${type} in ${k} of its size: ${at(type, k)} cm2`);
});
