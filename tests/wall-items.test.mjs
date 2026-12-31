/* What hangs on a wall says how high it starts, and no drawing adds a height of its own on top of that. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadCatalogue, rowErrors, shape } from './check-catalogue.mjs';

const all = await loadCatalogue(), { types } = all.catalogue;
const wall = Object.entries(types).filter(([, row]) => row.mount === 'wall');
const lowest = (id, m) => { const { o } = all.buildObject('fm_test', { type: id, m, x: 0, y: 0, z: 0 }); return Math.min(...o.d.flatMap(({ p }) => p.filter((_, i) => i % 3 === 1))); };

test('the common wall things are marked', () => {
  const ids = new Set(wall.map(([id]) => id));
  for (const id of ['wallart', 'mirror', 'wallCabinet', 'wallshelf', 'digitalWallClock', 'wallSocket', 'evCharger', 'airHeatPumpIndoorUnit', 'awningOpen', 'awningClosed', 'tvWall', 'hooks', 'towelRail']) assert.ok(ids.has(id), id);
  for (const id of ['sofa', 'radiator', 'patioDoor', 'entryDoor', 'leaningArt', 'tableLamp']) assert.ok(!ids.has(id), id);
});

test('a type whose name says wall is marked, or is known to reach the floor', () => {
  const FROM_THE_FLOOR = new Set(['builtInWardrobe', 'glazedWallPanel', 'groovedWallPanel', 'lyingBoardCladding', 'triangleWallInfill', 'pipedWallBoiler', 'utilitySink', 'floorMirror', 'wallBars', 'gardenWall', 'wallBedClosed', 'wallBedOpen', 'doubleWallOven']);
  const missed = Object.entries(types).filter(([id, row]) => /\bwall\b|\bpicture\b.*ledge|\bmirror\b|\bsocket\b|\bsconce\b/i.test(row.nameLabel) && row.mount !== 'wall' && !FROM_THE_FLOOR.has(id)).map(([id]) => id);
  assert.deepEqual(missed, []);
});

for (const [id, row] of wall) test('hangs on the wall once: ' + id, () => {
  assert.ok(Number.isInteger(row.up) && row.up >= 5 && row.up <= 300, 'has a start height');
  if (row.group !== 'Outdoor' && !id.startsWith('awning')) assert.ok(row.up + row.m[2] <= 240, 'fits under a ceiling of 240 cm');
  for (const scale of [1, 0.75, 1.3]) {
    const lift = row.up - (row.upDrawn || 0), y = lowest(id, row.m.map((v) => v * scale)) + lift;
    assert.ok(Math.abs(y - row.up) <= 1, `starts ${y} cm above the floor instead of ${row.up} at ${scale}`);
  }
});

test('what sits on the outer roof is marked', () => {
  assert.deepEqual(Object.keys(types).filter((id) => types[id].mount === 'roof').sort(), ['coveredChimney', 'roofHatch', 'roofLadder', 'roofVentPipe', 'snowGuard', 'solarRoofPanels']);
});

test('an awning has the same upper edge in and out', () => {
  const top = ({ up, m }) => up + m[2];
  assert.ok(Math.abs(top(types.awningOpen) - top(types.awningClosed)) <= 1);
});

test('the check says what is wrong', () => {
  const says = (change, text) => assert.match(rowErrors('wallart', { ...types.wallart, ...change }, all).join('\n'), text);
  assert.deepEqual(rowErrors('wallart', types.wallart, all), []);
  says({ up: undefined }, /up is missing/); says({ up: 2 }, /up is missing/); says({ up: '120' }, /up is missing/);
  says({ mount: 'floor' }, /up is only for/); says({ mount: 'side' }, /mount is floor/); says({ mount: 'roof' }, /up is only for/); says({ upDrawn: 120 }, /upDrawn is only for older/); says({ modeKey: 'roof' }, /does not go with modeKey roof/);
  const roof = (change) => rowErrors('roofHatch', { ...types.roofHatch, ...change }, all).join('\n'); assert.equal(roof({}), ''); assert.match(roof({ modeKey: 'roof' }), /mount roof goes with modeKey floor/); assert.match(roof({ up: 40 }), /up is only for/);
  const ceiling = (change) => rowErrors('goldenPothos', { ...types.goldenPothos, ...change }, all).join('\n'); assert.equal(ceiling({ upDrawn: 0 }), ''); assert.match(ceiling({ upDrawn: 5 }), /upDrawn is 0/);
  // a drawing that starts higher than the row says would be raised twice
  assert.match(shape('mirror', { ...types.mirror, upDrawn: undefined }, all.buildObject).errors.join('\n'), /the drawing starts 110\.0 cm up, not 0/);
});
