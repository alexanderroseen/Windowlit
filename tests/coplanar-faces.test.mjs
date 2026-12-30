import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

// Two parts of different colours whose upright sides lie in the same plane take turns at being seen: the side blinks when the camera turns.
globalThis.self = globalThis;
const base = new URL("../custom_components/windowlit/www/windowlit/fn/", import.meta.url);
const { types, buildObject } = await import(new URL("kit.js", base));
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

// Models that had it when the check was made, some of them where nobody can see it. The list only gets shorter.
const KNOWN = new Set("amplifier arcadeMachine backupPower barrelSauna basketballHoop boardedSlopedCeiling boatOnTrailer chickenCoop chives climbingTrellis cloudWallLights coatHookRail cornerBrickFireplace crossBracedDoor dartboard dialThermostat dollhouse doubleGate drillPress eavesShedLeft eavesShedRight entrancePorch extensionLadder floorMirror floorSpeaker garageDoorOpener gardenGate grassPlanter guitar gymequip heatPumpOutdoorUnit heather hedgeTrimmer irrigationValve juniorBed ladderBackChair ladderShelf lightBar mosquitoNet motorhome movingBoxes nasBox nestBox ovenBaseCabinet panelCurtainTrack partyCooler patioDoor pinballMachine pitchedShed playKitchen playhouse poolHeater porchPlayhouse portableAirConditioner portableGenerator rolledBlind roofBox roofLadder rowingMachine saunaHeater saunabench sewingMachine skiRack slidingPanel slopedWoodStore snowBlower stairLiftLeft subwoofer threePaneDoor toolBoard utilityTrailer vanityUnit wallSocket washerDryerStack windowShutter woodCooker".split(" "));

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
