import test from 'node:test';
import assert from 'node:assert/strict';
import { load, CAR, GATE, TWO, box, GARAGE, LANE, pair } from './car-drive-home.mjs';

// Transition table: every ordered pair of the nine two-tracker readings,
// for each gate reading and layout. Follow each edge once, including no change.
const readings = ['home', 'not_home', 'unavailable'];
const pairs = readings.flatMap(a => readings.map(b => [a,b]));
function transitions() {
  const edges = pairs.map(() => pairs.map((_, i) => i)), stack = [0], path = [];
  while (stack.length) {
    const next = edges[stack.at(-1)].pop();
    if (next === undefined) path.push(pairs[stack.pop()]);
    else stack.push(next);
  }
  return path.reverse();
}

test('two trackers, the gate and Check agree throughout the transition table', async () => {
  const { default: check } = await load('home.js');
  const path = transitions();
  assert.equal(new Set(path.slice(1).map((p,i) => [...path[i], ...p].join())).size, 81);
  for (const [layout, cars] of [['garage', GARAGE], ['drive', LANE]]) {
    for (const gate of ['open', 'closed', 'unavailable']) {
      const walls = [box(7.9,0,8.1,6), box(13.9,0,14.1,6), box(8,-.1,14,.1),
        box(8,5.9,8.5,6.1), box(13.5,5.9,14,6.1)];
      if (gate !== 'open') walls.push(box(8.5,5.9,13.5,6.1));
      const h = await pair(...cars.map((c,i) => ({...c,nameLabel:'Vehicle '+i})));
      // Simulate the last open frame remaining on screen after the sensor stops.
      h.k._hass.states[GATE].state = gate;
      if (gate === 'closed') h.port[0].goal = h.port[0].k = 0;
      for (const [index, next] of path.slice(1).entries()) {
        const label = [layout, gate, path[index], next].join(' / ');
        await h.say({[CAR]: next[0], [TWO]: next[1]});
        const hits = h.go(20000, list => {
          for (const c of list) {
            if (!c.moves || c.sees <= 0) continue;
            // Project the actual rotated outline and the wall onto both
            // sets of axes. A corner past the post may already be outside.
            const corners = c.r.p.map(([x,z]) => [x-h.o[0], z-h.o[1]]);
            const overlaps = wall => [[1,0],[0,1],[c.r.c,c.r.s],[-c.r.s,c.r.c]].every(([u,v]) => {
              const project = p => p.map(([x,z]) => u*x + v*z);
              const a = project(corners), b = project(wall);
              return Math.min(...a) < Math.max(...b) && Math.max(...a) > Math.min(...b);
            });
            assert.ok(!walls.some(overlaps), 'wall or gate '+label+' '+JSON.stringify(corners));
          }
        });
        assert.equal(hits,0,'car overlap '+label);
        // Existing convention: on loss of contact the drawn vehicle stays
        // parked and Check reports silence, never a confirmed arrival.
        h.still(next.map(s => s !== 'not_home'),label);
        const info = check.drawnCars.call({k:h.k}, h.k._hass);
        assert.deepEqual(info.map(c => [c.e,c.name,c.state]), next.map((s,i) => [[CAR,TWO][i],'Vehicle '+i,s]),label);
      }
    }
  }
});
