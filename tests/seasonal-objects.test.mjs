import test from 'node:test';
import assert from 'node:assert/strict';
import { hiddenNames, inSeason, updateSeasonalObjects } from '../custom_components/windowlit/www/windowlit/fn/seasonal-objects.js';

test('month boundaries include both ends, including across New Year', () => {
  for (let month = 1; month <= 12; month++) {
    assert.equal(inSeason('summer', month), month >= 4 && month <= 10);
    assert.equal(inSeason([11,3], month), inSeason('winter', month));
    assert.equal(inSeason('winter', month), !inSeason('summer', month));
  }
  for (const spec of [null, 'unknown', [13, 14], [0, 0]]) assert.ok(inSeason(spec, 5));
});

test('both seasonal sources hide objects, only changed meshes redraw', () => {
  const data = {object:[{n:'seat',season:'summer'},null],seasonal:{periods:{cold:{man:[11,3],nameLabel:['sled']},broken:null}}};
  assert.deepEqual([...hiddenNames(data, 12)], ['seat']);
  const card = {_data:data,_meshPerName:{seat:[{visible:true}],sled:[{visible:true}],other:[{visible:false}]}};
  assert.ok(updateSeasonalObjects(card, 12));
  assert.equal(card._meshPerName.seat[0].visible,false);
  assert.equal(updateSeasonalObjects(card, 12),false);
  assert.ok(updateSeasonalObjects(card, 6));
  assert.equal(card._meshPerName.seat[0].visible,true);
  assert.equal(card._meshPerName.sled[0].visible,false);
  assert.equal(card._meshPerName.other[0].visible,false);
});
