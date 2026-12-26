import test from 'node:test';
import assert from 'node:assert/strict';
import { info } from '../custom_components/windowlit/www/windowlit/fn/quick-weather.js';
import { skyDome } from '../custom_components/windowlit/www/windowlit/fn/idle-sky.js';
import { weatherState } from '../custom_components/windowlit/www/windowlit/fn/weather-state.js';

test('weather chip shares precipitation and cloud data with the sky', () => {
  const reading = state => info({states:{'weather.home':{state,attributes:{cloud_coverage:25,temperature:null}}}});
  assert.equal(reading('unavailable'),null);
  assert.equal(reading('hail').cloud,0.25);
  assert.equal(reading('hail').precip,'rain');
  assert.equal(reading('snowy-rainy').precip,'snow');
  assert.equal(reading('snowy').frost,false);
  assert.equal(weatherState('partlycloudy',{}).covered,false);
  assert.equal(weatherState('fog',{cloud_coverage:150}).cloud,1);
});
test('no stars and no northern lights while it snows or rains, however clear the rest of the sky is', () => {
  const night = (state) => skyDome({ state: 'below_horizon', attributes: { elevation: -20 } }, { state, attributes: { cloud_coverage: 25 } }, true).backdrop;
  for (const state of ['snowy', 'pouring', 'lightning-rainy']) assert.doesNotMatch(night(state), /class="v(st|n)"/, state);
  assert.match(night('partlycloudy'), /class="vst"/); assert.match(night('partlycloudy'), /class="vn"/);
});
