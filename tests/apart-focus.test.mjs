import test from 'node:test';
import assert from 'node:assert/strict';
import { THREE } from '../custom_components/windowlit/www/windowlit/overview.js';
import { RoomsApart } from '../custom_components/windowlit/www/windowlit/fn/rooms-apart.js';
import { Apart } from '../custom_components/windowlit/www/windowlit/fn/floors-apart.js';
import { viewRoom } from '../custom_components/windowlit/www/windowlit/fn/room-at.js';

class Levels extends Apart { signs() {} }
for (const n of [1, 2]) for (const kind of n === 1 ? ['rooms'] : ['rooms', 'floors']) {
  test(`${kind} apart, ${n} storeys: focus follows the current centre ray in both directions`, () => {
    const room = Array.from({ length: 5 * n }, (_, i) => {
      const x = i % 5, storey = Math.floor(i / 5);
      return { id: String(i), box: [x, 0, x + 1, 2], y: storey * 3, storey };
    });
    const target = new THREE.Vector3(), cam = new THREE.PerspectiveCamera(30, 1, .2, 900);
    const card = { _cam: cam, _room: room, _data: { room }, _controls: { target }, _storey: n - 1 };
    const mode = new (kind === 'rooms' ? RoomsApart : Levels)({ card, info: { n, h: 3 }, storey: n - 1 });
    const current = () => mode.focusRoom ? mode.focusRoom() : viewRoom(card);
    for (mode.e of [1, .7, .3, 0, .35, .85, 1]) {
      for (const r of room.filter(r => kind === 'floors' || r.storey === n - 1)) {
        const p = mode.put(new THREE.Vector3(r.box[0] + .5, r.y, 1));
        cam.position.copy(p).add(new THREE.Vector3(0, 5, 5));
        target.copy(p).add(new THREE.Vector3(0, .4, .4));
        cam.lookAt(target);
        assert.equal(current()?.id, r.id, 'centre of ' + r.id + ' at ' + mode.e);
      }
      target.set(30, 0, 1); cam.position.set(30, 5, 6); cam.lookAt(target);
      assert.equal(current(), null);
    }
  });
}
