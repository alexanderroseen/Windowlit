/* What washing machines, dryers, dishwashers and car chargers say, every state of seven integrations and of thirteen for chargers: the sign, the card, Check, the quick card, Home and what is done.
   Each word has its source: the link and the line where the integration has it, at one commit, read on 31 December 2026. Every home here is made up. */
import test from 'node:test';
import assert from 'node:assert/strict';
process.env.TZ = 'UTC'; globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL('http://localhost/'); globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} };
const fn = '../custom_components/windowlit/www/windowlit/fn/', { chargerSays, machineSays } = await import(fn + 'machine-words.js'), { amissList, machineList, timeLeftList } = await import(fn + 'time-left.js'), { itemState, workState, workText } = await import(fn + 'item-state.js');
const { doneList, doneText } = await import(fn + 'done.js'), { cardFor } = await import(fn + 'thing-card.js'), { homeStatus } = await import(fn + 'home-status.js'), { Few, homeNow } = await import(fn + 'dashboard-state.js'), { default: ok, STANDARD } = await import(fn + 'all-ok.js'), { machineSay, machinesNow } = await import(fn + 'room-machines.js');

/* integration: [the file, "state@line", what it says about its job]. A space in a state is written ~. */
const SOURCES = {
  miele: ["https://github.com/home-assistant/core/blob/9f3b4b25ce4b/homeassistant/components/miele/const.py", "autocleaning@128 default@125 failure@117 idle@119 in_use@114 locked@126 not_connected@129 off@110 on@111 pause@115 program_ended@116 program_interrupted@118 programmed@112 reserved@109 rinse_hold@120 service@121 supercooling@123 supercooling_superfreezing@127 superfreezing@122 superheating@124 waiting_to_start@113"],
  home_connect: ["https://github.com/home-assistant/core/blob/9f3b4b25ce4b/homeassistant/components/home_connect/sensor.py", "aborting@121 actionrequired@118 delayedstart@115 error@120 finished@119 inactive@113 pause@117 ready@114 run@116"],
  smartthings: ["https://github.com/home-assistant/core/blob/9f3b4b25ce4b/homeassistant/components/smartthings/sensor.py", "pause@137 run@137 stop@137", "ai_drying@61 ai_rinse@58 ai_spin@59 ai_wash@60 air_wash@56 cleaning@647 continuous_dehumidifying@63 cooking@648 cooling@376 defrosting@617 dehumidifying@431 delay_wash@65 draining@650 drying@377 fast_preheat@77 finish@378 finished@426 freeze_protection@67 internal_care@62 none@427 pre_drain@68 pre_wash@69 preheat@651 ready@130 refreshing@428 rinse@117 rinsing@653 sanitizing@433 scheduled_end@78 scheduled_start@76 searing@659 sensing@658 spin@382 stone_heating@79 thawing_frozen_inside@64 time_hold_preheat@80 warming@618 wash@383 weight_sensing@66 wrinkle_prevent@71"],
  electrolux: ["https://github.com/home-assistant/core/blob/9f3b4b25ce4b/homeassistant/components/electrolux/strings.json", "alarm@3 delayed_start@4 end_of_cycle@5 idle@652 off@71 paused@654 ready_to_start@6 running@7", "ado_drying@690 anticrease@691 coldrinse@692 cool@693 drain@332 dry@695 drying@237 extrarinse@697 hotrinse@698 mainwash@699 prewash@700 rinse@378 spin@386 steam@390 wash@704"],
  lg_thinq: ["https://github.com/home-assistant/core/blob/9f3b4b25ce4b/homeassistant/components/lg_thinq/strings.json", "add_drain@610 as_pop_up@611 cancel@612 carbonation@613 change_condition@614 charging@615 charging_complete@616 checking_turbidity@617 cleaning@618 cleaning_is_done@619 complete@620 cook@621 cook_complete@622 cooking_in_progress@623 cool_down@624 cooling@625 detecting@626 detergent_amount@627 diagnosis@628 dispensing@629 display_loadsize@630 done@631 drying@632 during_aging@633 during_fermentation@634 end@635 end_cooling@636 error@637 extracting_capsule@638 extraction_mode@639 firmware@640 fota@641 frozen_prevent_initial@642 frozen_prevent_pause@643 frozen_prevent_running@644 homing@645 initial@646 initializing@647 lock@648 macrosector@649 melting@650 monitoring_detecting@651 monitoring_moving@652 monitoring_positioning@653 night_dry@654 oven_setting@655 pause@656 paused@657 power_fail@658 power_off@659 power_on@660 preference@661 preheat@662 preheat_complete@663 preheating@664 preheating_is_done@665 prepareing_fermentation@666 presteam@667 prewash@668 proofing@669 refreshing@670 reservation@671 reserved@672 rinse_hold@673 rinsing@674 running@675 running_end@676 setdate@677 shoes_module@678 sleep@679 smart_grid_run@680 soaking@681 softening@682 spinning@683 standby@684 stay@685 steam@686 steam_softening@687 sterilize@688 temperature_stabilization@689 working@690 wrinkle_care@691"],
  whirlpool: ["https://github.com/home-assistant/core/blob/9f3b4b25ce4b/homeassistant/components/whirlpool/sensor.py", "cancelled@91 complete@60 customer_focus_mode@65 cycle_filling@94 cycle_rinsing@95 cycle_sensing@96 cycle_soaking@97 cycle_spinning@98 cycle_washing@99 delay_countdown@52 delay_paused@53 demo_mode@66 exception@59 factory_diagnostic_mode@63 hard_stop_or_error@67 life_test@64 pause@56 power_failure@61 running_maincycle@57 running_postcycle@58 service_diagnostic_mode@62 setting@51 smart_delay@54 smart_grid_pause@55 standby@50 system_initialize@68"],
  homewhiz: ["https://github.com/home-assistant-HomeWhiz/home-assistant-HomeWhiz/blob/35b9823b7a8e/custom_components/homewhiz/translations/en.json", "device_state_cancelling@65 device_state_door_open@66 device_state_off@60 device_state_on@59 device_state_paused@62 device_state_running@61 device_state_settings@67 device_state_time_delay_active@63 device_state_time_delay_paused@64", "dishwasher_message_cancelling@824 dishwasher_message_drying@829 dishwasher_message_paused@821 dishwasher_message_program_finished@822 dishwasher_message_program_sanitized@823 dishwasher_message_program_started@826 dishwasher_message_rinsing@828 dishwasher_message_time_delay_cancelled@825 dishwasher_message_time_delay_started@820 dishwasher_message_washing@827 dryer_message_anti_creasing@839 dryer_message_closing@832 dryer_message_cooling@837 dryer_message_drum_empty@840 dryer_message_drying@834 dryer_message_hello@831 dryer_message_paused@836 dryer_message_program_finished@830 dryer_message_program_started@833 dryer_message_refreshing@838 dryer_message_time_delay_active@835 operation_completed@815 oven_message_cleaning@818 oven_message_cleaning_completed@819 oven_message_cooking@811 oven_message_defrosting@814 oven_message_good_appetite@810 oven_message_paused@812 oven_message_preheating@816 oven_message_preheating_completed@817 oven_message_waiting@813 washer_substate_add_laundry@806 washer_substate_analysing@801 washer_substate_door_locked@802 washer_substate_drying@809 washer_substate_locking_door@804 washer_substate_opening_door@803 washer_substate_paused@800 washer_substate_prewash@795 washer_substate_program_started@798 washer_substate_remote_anticrease@808 washer_substate_remove_laundry@805 washer_substate_rinse_hold@807 washer_substate_rinsing@796 washer_substate_softener@797 washer_substate_spin@793 washer_substate_time_delay_enabled@799 washer_substate_time_delay_paused@841 washer_substate_washing@792 washer_water_intake@794"],
  easee: ["https://github.com/nordicopen/easee_hass/blob/b2551b37e3ef/custom_components/easee/const.py", "authenticating@1058 awaiting_authorization@1049 awaiting_load_balancing@1054 awaiting_scheduled_start@1057 awaiting_smart_start@1056 awaiting_start@1044 charging@1045 completed@1046 de_authorizing@1050 disconnected@1043 erratic_ev@1061 error@1047 error_dead_powerboard@1063 error_overcurrent@1064 error_pen_fault@1065 error_temperature_too_high@1062 offline@1053 paused_due_to_equalizer@1059 ready_to_charge@1048 searching_for_master@1060 start_charging@1051 stop_charging@1052"],
  zaptec: ["https://github.com/custom-components/zaptec/blob/24269a52b549/custom_components/zaptec/translations/en.json", "connected_charging@133 connected_finished@134 connected_requesting@135 disconnected@136 unknown@11"],
  wallbox: ["https://github.com/home-assistant/core/blob/9f3b4b25ce4b/homeassistant/components/wallbox/const.py", "Charging@62 Discharging@63 Paused@64 Scheduled@65 Waiting~for~car~demand@66 Waiting@67 Disconnected@68 Error@69 Ready@70 Locked@71 Locked,~car~connected@72 Updating@73 Waiting~in~queue~by~Power~Sharing@74 Waiting~in~queue~by~Power~Boost@75 Waiting~MID~failed@76 Waiting~MID~safety~margin~exceeded@77 Waiting~in~queue~by~Eco-Smart@78 Unknown@79"],
  ocpp: ["https://github.com/mobilityhouse/ocpp/blob/636562e6be5f/ocpp/v16/enums.py", "Available@161 Preparing@162 Charging@163 SuspendedEVSE@164 SuspendedEV@165 Finishing@166 Reserved@167 Unavailable@168 Faulted@169"],
  tesla_wall_connector: ["https://github.com/home-assistant/core/blob/9f3b4b25ce4b/homeassistant/components/tesla_wall_connector/sensor.py", "booting@38 charging@47 charging_finished@44 charging_reduced@46 connected@40 error@43 negotiating@42 not_connected@39 ready@41 waiting_car@45"],
  openevse: ["https://github.com/home-assistant/core/blob/9f3b4b25ce4b/homeassistant/components/openevse/sensor.py", "charging@44 connected@45 diode_check_failed@46 disabled@47 gfci_fault@48 gfci_self_test_failure@49 no_ground@50 not_connected@51 over_temperature@52 sleeping@53 stuck_relay@54 vent_required@55"],
  peblar: ["https://github.com/home-assistant/core/blob/9f3b4b25ce4b/homeassistant/components/peblar/strings.json", "charging@157 error@158 fault@159 invalid@160 no_ev_connected@161 suspended@162"],
  ohme: ["https://github.com/home-assistant/core/blob/9f3b4b25ce4b/homeassistant/components/ohme/strings.json", "charging@84 finished@85 paused@86 pending_approval@87 plugged_in@88 unplugged@89"],
  lektrico: ["https://github.com/home-assistant/core/blob/9f3b4b25ce4b/homeassistant/components/lektrico/strings.json", "available@146 charging@147 connected@148 error@149 locked@150 need_auth@151 paused@152 paused_by_scheduler@153 updating_firmware@154"],
  blue_current: ["https://github.com/home-assistant/core/blob/9f3b4b25ce4b/homeassistant/components/blue_current/strings.json", "available@40 charging@41 error@42 offline@43 unavailable@44"],
  goecharger: ["https://github.com/cathiele/goecharger/blob/60033284025d/goecharger/goecharger.py", "Charger~ready,~no~vehicle@169 charging@170 Waiting~for~vehicle@171 charging~finished,~vehicle~still~connected@172"],
  goecharger_api2: ["https://github.com/marq24/ha-goecharger-api2/blob/e70bdc403a47/custom_components/goecharger_api2/pygoecharger_ha/const.py", "Unknown/Error@330 Idle@331 Charging@332 Wait~for~car@333 Complete@334 Error@335"],
  myenergi: ["https://github.com/CJNE/ha-myenergi/blob/a5c68bff8b35/custom_components/myenergi/sensor.py", "Disconnected@242 Paused@242 Charging@242 Completed@242 Fault@242"],
  myenergi_detailed: ["https://github.com/CJNE/pymyenergi/blob/76c599c89599/pymyenergi/zappi.py", "EV~disconnected@36 Waiting~for~surplus@38 Surplus~available@39 Waiting~for~temperature@40 Waiting~for~EV@41 EV~is~preventing~charging@42 EV~is~full@43 Check~RCD@44 Charging@45 Importing@46 Charge~stopping@47 Waiting~for~limit@48 EV~vent@49 Restarting@50 Wrong~cable@51 Charging~error~(pilot~signal)@52 Lock~fault@53 Charging~error~(output)@54 PE~fault@55 Communications~error@56 Self~test~failed@57 Contactor~fault@58 RCD~tripped@59 Overload@60 Voltage~fault@61 Voltage~error@62 Wrong~phase~rotation@63 Wrong~hardware~detected@64 Charging~blocked@65 EV~preconditioning@66 Phase~switching~in~progress@67 Charging~stopped@68 Waiting@69 Finishing@70 Smart~charge~delay@71 Master~lost@72 Grid~CT~lost@73 Not~operative@74 Waiting~for~schedule@75 Session~stopped@76"],
};
const words = (l) => (l || '').split(' ').filter(Boolean).map((x) => { const at = x.lastIndexOf('@'); return [x.slice(0, at).replace(/~/g, ' '), Number(x.slice(at + 1))]; });
const MACHINES = ['miele', 'home_connect', 'smartthings', 'electrolux', 'lg_thinq', 'whirlpool', 'homewhiz'], CHARGERS = Object.keys(SOURCES).filter((p) => !MACHINES.includes(p));

/* What every state means. "" is a word that says nothing about a programme, or that nobody can be sure of: then nothing is said, as before. */
const MEANS = {
  miele: { off: 'off', on: 'on', rest: 'idle programmed', wait: 'waiting_to_start', run: 'in_use', pause: 'pause', done: 'program_ended', stop: 'program_interrupted', hold: 'rinse_hold', wrong: 'failure service', gone: 'not_connected', '': 'reserved autocleaning default locked supercooling superfreezing supercooling_superfreezing superheating' },
  home_connect: { rest: 'inactive ready', wait: 'delayedstart', run: 'run', pause: 'pause', wrong: 'actionrequired error', done: 'finished', stop: 'aborting' }, smartthings: { run: 'run', pause: 'pause', rest: 'stop' },
  electrolux: { off: 'off', rest: 'idle ready_to_start', wait: 'delayed_start', run: 'running', pause: 'paused', done: 'end_of_cycle', wrong: 'alarm' },
  lg_thinq: { off: 'power_off', rest: 'initial initializing standby', wait: 'reserved', pause: 'pause paused', done: 'complete cook_complete done end running_end', stop: 'cancel', hold: 'rinse_hold', wrong: 'error as_pop_up power_fail',
    run: 'running rinsing spinning drying cooling cool_down end_cooling steam steam_softening softening soaking prewash presteam refreshing detecting checking_turbidity detergent_amount display_loadsize dispensing add_drain night_dry shoes_module sterilize smart_grid_run working cook cooking_in_progress preheat preheating proofing',
    '': 'carbonation change_condition charging charging_complete cleaning cleaning_is_done diagnosis during_aging during_fermentation extracting_capsule extraction_mode firmware fota frozen_prevent_initial frozen_prevent_pause frozen_prevent_running homing lock macrosector melting monitoring_detecting monitoring_moving monitoring_positioning oven_setting power_on preference preheat_complete preheating_is_done prepareing_fermentation reservation setdate sleep stay temperature_stabilization wrinkle_care' },
  whirlpool: { rest: 'standby setting', wait: 'delay_countdown delay_paused smart_delay', run: 'running_maincycle running_postcycle cycle_filling cycle_rinsing cycle_sensing cycle_soaking cycle_spinning cycle_washing', pause: 'pause smart_grid_pause', done: 'complete', stop: 'cancelled', wrong: 'exception hard_stop_or_error power_failure', '': 'customer_focus_mode demo_mode factory_diagnostic_mode life_test service_diagnostic_mode system_initialize' },
  homewhiz: { off: 'device_state_off', on: 'device_state_on', rest: 'device_state_settings', wait: 'device_state_time_delay_active device_state_time_delay_paused', run: 'device_state_running', pause: 'device_state_paused', stop: 'device_state_cancelling', door: 'device_state_door_open' },
};
const CHARGES = {
  easee: { charge: 'charging', done: 'completed', plugged: 'awaiting_start ready_to_charge awaiting_authorization awaiting_load_balancing awaiting_smart_start awaiting_scheduled_start authenticating paused_due_to_equalizer start_charging', idle: 'disconnected de_authorizing stop_charging searching_for_master', gone: 'offline', wrong: 'error erratic_ev error_temperature_too_high error_dead_powerboard error_overcurrent error_pen_fault' },
  zaptec: { charge: 'connected_charging', done: 'connected_finished', plugged: 'connected_requesting', idle: 'disconnected', '': 'unknown' },
  wallbox: { charge: 'Charging', car: 'Waiting for car demand', plugged: 'Locked, car connected', idle: 'Discharging|Paused|Scheduled|Waiting|Disconnected|Ready|Locked|Updating|Waiting in queue by Power Sharing|Waiting in queue by Power Boost|Waiting in queue by Eco-Smart', wrong: 'Error|Waiting MID failed|Waiting MID safety margin exceeded', '': 'Unknown' },
  ocpp: { charge: 'Charging', car: 'SuspendedEV', plugged: 'Preparing SuspendedEVSE Finishing', idle: 'Available Reserved', gone: 'Unavailable', wrong: 'Faulted' },
  tesla_wall_connector: { charge: 'charging charging_reduced', done: 'charging_finished', car: 'waiting_car', plugged: 'connected negotiating', idle: 'booting not_connected ready', wrong: 'error' },
  openevse: { charge: 'charging', plugged: 'connected', idle: 'not_connected sleeping disabled', wrong: 'vent_required diode_check_failed gfci_fault no_ground stuck_relay gfci_self_test_failure over_temperature' },
  peblar: { charge: 'charging', idle: 'no_ev_connected suspended', wrong: 'error fault invalid' }, ohme: { charge: 'charging', done: 'finished', plugged: 'plugged_in pending_approval', idle: 'unplugged paused' },
  lektrico: { charge: 'charging', plugged: 'connected', idle: 'available locked need_auth paused paused_by_scheduler updating_firmware', wrong: 'error' }, blue_current: { charge: 'charging', idle: 'available', gone: 'offline unavailable', wrong: 'error' },
  goecharger: { charge: 'charging|', car: 'Waiting for vehicle|', done: 'charging finished, vehicle still connected|', idle: 'Charger ready, no vehicle|' }, goecharger_api2: { charge: 'Charging|', car: 'Wait for car|', done: 'Complete|', idle: 'Idle|', wrong: 'Error|', '': 'Unknown/Error|' },
  myenergi: { charge: 'Charging', done: 'Completed', idle: 'Disconnected Paused', wrong: 'Fault' },
  myenergi_detailed: { charge: 'Charging|', done: 'EV is full|', car: 'Waiting for EV|EV is preventing charging', plugged: 'Waiting for surplus|Surplus available|Finishing', idle: 'EV disconnected|Charge stopping|Charging stopped|Waiting|Smart charge delay|Waiting for schedule|Session stopped',
    wrong: 'Wrong cable|Charging error (pilot signal)|Lock fault|Charging error (output)|PE fault|Communications error|Self test failed|Contactor fault|RCD tripped|Overload|Voltage fault|Voltage error|Wrong phase rotation|Wrong hardware detected|Charging blocked|Master lost|Grid CT lost',
    '': 'Waiting for temperature|Check RCD|Importing|Waiting for limit|EV vent|Restarting|EV preconditioning|Phase switching in progress|Not operative' },
};
const split = (l) => l.split(/[|]/.test(l) || /,/.test(l) ? '|' : ' ').filter(Boolean), flat = (m) => Object.fromEntries(Object.entries(m).flatMap(([says, l]) => (says === 'car' && !l.includes('|') && / /.test(l) ? [l] : split(l)).map((w) => [w, says])));
/** Home gets only a few of the entities in the home (Few), and has to say the same: also when everything was well when the page was opened. */
const same = (h, at) => {
  const calm = { ...h, states: Object.fromEntries(Object.entries(h.states).map(([e, s]) => [e, { ...s, state: 'was' }])) }, few = new Few({}); few.take(calm, NOW); const f = few.take(h, NOW + 1000);
  assert.deepEqual(amissList(f.h, NOW), amissList(h, NOW), `${at}: what Home is given`); assert.ok(f.own, `${at}: Home is drawn again`);
};

test('every state of every integration has a source and a meaning, and none is left out', () => {
  for (const [table, list] of [[MEANS, MACHINES], [CHARGES, CHARGERS]]) for (const p of list) {
    const [url, l, steps] = SOURCES[p], own = words(l), means = flat(table[p]); assert.match(url, /^https:\/\/github\.com\/[^/]+\/[^/]+\/blob\/[0-9a-f]{12}\//, p);
    for (const [w, line] of [...own, ...words(steps)]) assert.ok(line > 0, `${p} ${w} has no line`);
    assert.deepEqual(Object.keys(means).sort(), own.map(([w]) => w).sort(), p);
    for (const [w, says] of Object.entries(means)) assert.equal(table === MEANS ? machineSays(w, p) : chargerSays(w), says, `${p}: ${w}, ${url}`);
  }
  for (const w of ['', 'garbled', 'preheating_completed', undefined, null, '42']) { assert.equal(machineSays(w), '', String(w)); assert.equal(chargerSays(w), '', String(w)); }
});

const NOW = Date.now(), MIN = 60e3, iso = (ms) => new Date(ms).toISOString(), ENUM = { device_class: 'enum' }, TIME = { device_class: 'timestamp' }, DOOR = { device_class: 'door' };
const KEY = { miele: 'status', home_connect: 'operation_state', smartthings: 'washer_machine_state', electrolux: 'appliance_state', lg_thinq: 'current_state', whirlpool: 'washer_state', homewhiz: 'state' };
/* rows: { entity: [key, state, attributes, minutes since] } */
function home(platform, state, rows = {}, { type = 'washer', name = 'Washing machine', key = KEY[platform], ago = 10, attributes = ENUM } = {}) {
  const h = { language: 'en', locale: { language: 'en', time_format: '24' }, config: { time_zone: 'UTC', unit_system: { temperature: '°C' } }, connected: true, user: {}, devices: { d: { id: 'd', name } }, entities: {}, states: {} };
  for (const [e, [k, s, a = {}, since = ago]] of Object.entries({ 'sensor.m_state': [key, state, attributes], ...rows })) { h.entities[e] = { entity_id: e, device_id: 'd', platform, translation_key: k }; h.states[e] = { entity_id: e, state: String(s), attributes: { friendly_name: `${name} ${e.split('.')[1].slice(2)}`, ...a }, last_changed: iso(NOW - since * MIN), last_updated: iso(NOW - since * MIN) }; }
  h.type = type; return h;
}
const own = (h) => h.states['sensor.m_state'], sign = (h) => workState(h.type, own(h), NOW, h).sign, text = (h) => workText(h, h.type, own(h), NOW);
const cardOf = (h, control = null) => { const k = { _hass: h, _hassLive: h, _config: {}, _data: { planItems: { a: { type: h.type, ent: 'sensor.m_state', nameLabel: 'Thing' } } }, _fmStorage: {}, _stat: (e) => h.states[e] }; return cardFor(k, 'sensor.m_state', control); };
const check = (h) => { const k = { isAdmin: () => false, getAttribute: () => null, _config: {}, _data: { entityList: { garageDoor: {} }, roomGroups: [], room: [], surroundings: {} }, _entRoom: () => null, _roomGroup: {}, _hass: h, _scen: {}, _readOut: async () => null }; return Object.assign(Object.create(ok), { k, h, g: { ...STANDARD } }).verification(h).filter((p) => p.keyName.startsWith('machine:')); };
const need = (h) => homeStatus(h, {}, NOW).find((x) => x.id === 'need');

const SHOWS = { off: ['', 'Turned off'], on: ['', 'On'], rest: ['', 'Idle'], wait: ['', 'Waiting to start'], run: ['run', 'Running'], pause: ['', 'Paused'], done: ['done', 'The washing is done'], stop: ['', 'The programme was stopped'], hold: ['', 'Rinse hold'], wrong: ['error', /^Needs attention/], door: ['', 'The door is open'], gone: ['', 'Not responding'], '': ['', 'Unknown'] };
test('the thing, its card, Check, the quick card and Home say the same about every state', () => {
  let n = 0;
  for (const p of MACHINES) for (const [w, says] of Object.entries(flat(MEANS[p]))) {
    const h = home(p, w), [s, t] = SHOWS[says], at = `${p} ${w}`; n++; assert.equal(sign(h), s, at); if (t instanceof RegExp) assert.match(text(h), t, at); else assert.equal(text(h), t, at);
    const wrong = says === 'wrong'; assert.equal(amissList(h, NOW).length, +wrong, at); assert.equal(check(h).length, +wrong, at); assert.equal((need(h).machines || []).length, +wrong, at); assert.equal(homeNow(h, {}, { now: NOW }).urgent.filter((x) => x.id.startsWith('machine:')).length, +wrong, at); same(h, at);
    assert.equal(doneText(h, h.states, ['sensor.m_state'], NOW) !== '', says === 'done', `${at} done`); if (says !== 'done') assert.equal(doneText(h, h.states, null, NOW), '', at);
  }
  assert.ok(n > 150, String(n));
});
test('what was right before is the same: the words that already worked', () => {
  const BEFORE = { run: 'running in_use run rinsing spinning drying running_maincycle running_postcycle', done: 'finished program_ended complete end', pause: 'pause paused', rest: 'idle ready inactive standby stop', off: 'off power_off' };
  for (const [says, l] of Object.entries(BEFORE)) for (const w of l.split(' ')) { const x = { entity_id: 'sensor.x', state: w, attributes: ENUM, last_changed: iso(NOW - MIN) }; assert.deepEqual([workState('washer', x, NOW).sign, workText(null, 'washer', x, NOW)], SHOWS[says], w); }
  const x = { entity_id: 'sensor.x', state: 'on', attributes: ENUM, last_changed: iso(NOW) }; assert.equal(workText(null, 'washer', x, NOW), 'Running', 'a sensor of somebody\'s own that says on still runs');
});

test('what it is about is said when the machine says it, and only then', () => {
  const WATER = 'No water comes in', cases = [
    ['miele', 'failure', { 'binary_sensor.m_door': [undefined, 'on', DOOR] }, 'The door is open'], ['miele', 'failure', { 'binary_sensor.m_door': [undefined, 'off', DOOR] }, ''], ['miele', 'service', {}, 'Service'],
    ['home_connect', 'actionrequired', { 'sensor.m_door': ['door', 'open', ENUM] }, 'The door is open'], ['home_connect', 'actionrequired', { 'sensor.m_door': ['door', 'locked', ENUM] }, ''], ['home_connect', 'error', { 'sensor.m_salt': ['program_blocked_salt_lack', 'present', ENUM] }, 'The salt has run out'], ['home_connect', 'error', { 'sensor.m_salt': ['program_blocked_salt_lack', 'off', ENUM] }, ''],
    ...Object.entries({ water_supply_error: WATER, water_drain_error: 'The water does not drain', out_of_balance_error: 'The load is uneven', door_open_error: 'The door is open', water_leakage_error: 'Water is leaking', vibration_sensor_error: '' }).map(([event_type, why]) => ['lg_thinq', 'error', { 'event.m_error': ['error', iso(NOW - 10 * MIN), { event_type }] }, why]),
    ['lg_thinq', 'error', { 'event.m_error': ['error', iso(NOW - 600 * MIN), { event_type: 'water_supply_error' }] }, ''], ['whirlpool', 'power_failure', {}, 'There has been a power cut'],
    ['homewhiz', 'device_state_running', { 'binary_sensor.m_w': ['washer_warning_no_water', 'on'] }, WATER], ['homewhiz', 'device_state_paused', { 'binary_sensor.m_w': ['dryer_warning_tankfull', 'on'] }, 'The water tank is full'],
  ];
  for (const [p, w, rows, why] of cases) {
    const h = home(p, w, rows), said = why ? `Needs attention · ${why}` : 'Needs attention', at = `${p} ${w} ${JSON.stringify(rows)}`; assert.equal(text(h), said, at); assert.equal(sign(h), 'error', at); assert.equal(amissList(h, NOW)[0].why, why, at); same(h, at);
    const [row] = check(h); assert.equal(row.text, 'Washing machine needs help', at); assert.equal(row.modeKey, why || 'Needs attention', at); assert.equal(need(h).text, why ? `Washing machine needs help: ${why}` : 'Washing machine needs help', at); assert.equal(need(h).level, 'warning');
    assert.equal(machineList({ ...h, states: { ...h.states } }, NOW).length, 0, 'no time, no row under the picture'); if (cardOf(h)) assert.equal(cardOf(h).state, said, at);
  }
  for (const [p, w, rows] of [['homewhiz', 'device_state_off', { 'binary_sensor.m_w': ['washer_warning_no_water', 'on'] }], ['homewhiz', 'device_state_running', { 'binary_sensor.m_w': ['washer_warning_no_water', 'off'] }], ['homewhiz', 'device_state_running', { 'binary_sensor.m_w': ['washer_warning_low_detergent', 'on'] }], ['miele', 'in_use', { 'binary_sensor.m_door': [undefined, 'on', DOOR] }]]) assert.deepEqual(amissList(home(p, w, rows), NOW), [], `${p} ${w}`);
});
test('an open door is wrong while a programme is under way, and nothing to be told about on a machine at rest', () => {
  const left = (n) => ({ 'sensor.m_left': ['washer_remaining', n, { device_class: 'duration', unit_of_measurement: 'min' }] }), at = (n, more = {}) => home('homewhiz', 'device_state_door_open', { ...left(n), ...more });
  assert.equal(text(at(25)), 'Needs attention · The door is open'); assert.equal(check(at(25)).length, 1); assert.equal(text(at(0)), 'The door is open'); assert.equal(sign(at(0)), ''); assert.deepEqual(check(at(0)), []);
  assert.deepEqual(check(at(25, { 'sensor.m_sub': ['sub_state', 'washer_substate_remove_laundry', ENUM] })), [], 'it is done, and somebody has opened it');
});
test('Home is told about a machine that is in no registry, and reads nothing of what cannot say that something is wrong', () => {
  const s = (e, state, a = {}) => ({ entity_id: e, state, attributes: a, last_changed: iso(NOW - MIN), last_updated: iso(NOW - MIN) }), h = { ...home('miele', 'in_use'), entities: {}, states: { 'sensor.washing_machine_state': s('sensor.washing_machine_state', 'error'), 'sensor.power': s('sensor.power', '12', { device_class: 'power' }) } };
  assert.equal(amissList(h, NOW).length, 1); same(h, 'yaml'); const few = new Few({}); assert.deepEqual(Object.keys(few.take(h, NOW).h.states), ['sensor.washing_machine_state']);
});
test('hidden machines, printers, robots and other things that say error have no line here, and one machine has one line', () => {
  const h = home('miele', 'failure', { 'sensor.m_second': ['status', 'failure', ENUM] }); assert.equal(amissList(h, NOW).length, 1); h.entities = { ...h.entities, 'sensor.m_state': { ...h.entities['sensor.m_state'], hidden: true }, 'sensor.m_second': { ...h.entities['sensor.m_second'], hidden: true } }; assert.deepEqual(amissList(h, NOW), []);
  for (const [p, key, name] of [['ipp', 'printer', 'Printer'], ['octoprint', 'status', 'OctoPrint'], ['roborock', 'status', 'Vacuum'], ['mqtt', undefined, 'Pump'], ['easee', 'cable_locked', 'Box']]) assert.deepEqual(amissList({ ...home(p, 'error', {}, { name, key }), type: '' }, NOW).filter((x) => p !== 'easee' || !x.id.endsWith('state')), [], name);
  const own2 = home('template', 'error', {}, { name: 'Laundry room', key: undefined }); own2.entities = { 'sensor.washer_machine_state': { entity_id: 'sensor.washer_machine_state', platform: 'template' } }; own2.states = { 'sensor.washer_machine_state': { ...own(own2), entity_id: 'sensor.washer_machine_state' } }; assert.equal(amissList(own2, NOW).length, 1, 'a sensor of somebody\'s own for the washing machine counts');
  assert.deepEqual(amissList({}, NOW), []); assert.deepEqual(amissList(null, NOW), []);
});

test('waiting for its start is nothing wrong, and says when it starts when that is known', () => {
  const at = iso(NOW + 90 * MIN), k = at.slice(11, 16);
  for (const [p, w, rows] of [['miele', 'waiting_to_start', { 'sensor.m_start': ['start', at, TIME] }], ['miele', 'waiting_to_start', { 'sensor.m_in': ['start_time', 90, { unit_of_measurement: 'min' }, 0] }], ['electrolux', 'delayed_start', { 'sensor.m_start': ['start_at', at, TIME] }], ['lg_thinq', 'reserved', { 'sensor.m_start': ['relative_to_start_wm', at, TIME] }], ['homewhiz', 'device_state_time_delay_active', { 'sensor.m_start': ['delay_start_time', at, TIME] }]]) { const h = home(p, w, rows); assert.equal(text(h), `Waiting to start · starts ${k}`, p); assert.equal(sign(h), '', p); assert.deepEqual(check(h), []); }
  for (const past of [iso(NOW - MIN), 'unknown', 'unavailable', '', iso(NOW + 30 * 60 * MIN)]) assert.equal(text(home('miele', 'waiting_to_start', { 'sensor.m_start': ['start', past, TIME] })), 'Waiting to start', past);
  assert.equal(text(home('smartthings', 'run', { 'sensor.m_job': ['washer_job_state', 'delay_wash', ENUM] })), 'Waiting to start'); assert.equal(text(home('home_connect', 'delayedstart')), 'Waiting to start');
});

test('done: Electrolux in its state, SmartThings and HomeWhiz in the job, and never after a programme that was broken off', () => {
  const job = (state, w, ago = 5, p = 'smartthings', key = 'washer_job_state') => home(p, state, { 'sensor.m_job': [key, w, ENUM, ago] }), done = (h) => [sign(h) === 'done', doneText(h, h.states, ['sensor.m_state'], NOW) !== ''];
  assert.deepEqual(done(home('electrolux', 'end_of_cycle')), [true, true]);
  for (const s of ['stop', 'run']) { assert.deepEqual(done(job(s, 'finish')), [true, true], s); assert.equal(text(job(s, 'finish')), 'The washing is done'); assert.equal(doneList(job(s, 'finish').states, ['sensor.m_state'], NOW, job(s, 'finish').entities)[0].at, Date.parse(iso(NOW - 5 * MIN)), 'from when the job ended'); }
  for (const w of ['none', 'rinse', 'wrinkle_prevent', 'unknown', 'unavailable']) assert.deepEqual(done(job('stop', w)), [false, false], `stop, ${w}: nobody knows that it was finished`);
  assert.equal(text(job('stop', 'finish', 13 * 60)), 'Idle', 'no news any more'); assert.deepEqual(done(job('pause', 'finish')), [false, false]);
  for (const w of ['washer_substate_remove_laundry', 'dryer_message_program_finished', 'dishwasher_message_program_finished']) for (const s of ['device_state_running', 'device_state_on']) { const h = job(s, w, 5, 'homewhiz', 'sub_state'); assert.deepEqual(done(h), [true, true], `${s} ${w}`); assert.notEqual(doneText(h, h.states, null, NOW), '', w); }
  for (const w of ['oven_message_preheating_completed', 'dishwasher_message_cancelling', 'washer_substate_spin']) assert.deepEqual(done(job('device_state_running', w, 5, 'homewhiz', 'sub_state')), [false, false], w);
  const hc = (event, ago) => home('home_connect', 'finished', { 'sensor.m_aborted': ['program_aborted', event, ENUM, ago] }), miele = (phase) => home('miele', 'program_ended', { 'sensor.m_phase': ['program_phase', phase, ENUM] });
  assert.deepEqual(done(hc('present', 11)), [false, false]); assert.equal(text(hc('present', 11)), 'The programme was stopped'); assert.deepEqual(done(hc('off', 11)), [true, true]); assert.deepEqual(done(hc('present', 600)), [true, true], 'that was another programme');
  assert.deepEqual(done(miele('cancelled')), [false, false]); assert.deepEqual(done(miele('finished')), [true, true]); assert.equal(doneText(miele('cancelled'), miele('cancelled').states, null, NOW), '');
  for (const [p, w] of [['miele', 'program_interrupted'], ['home_connect', 'aborting'], ['lg_thinq', 'cancel'], ['whirlpool', 'cancelled'], ['homewhiz', 'device_state_cancelling']]) assert.deepEqual(done(home(p, w)), [false, false], `${p} ${w}`);
  assert.equal(doneText(home('miele', 'on'), home('miele', 'on').states, ['sensor.m_state'], NOW), '', 'Miele on is not a helper that says that it is done');
});
test('every step of a machine that runs has both the sign and the time left', () => {
  for (const p of MACHINES) for (const [w, says] of Object.entries(flat(MEANS[p]))) {
    const key = { miele: 'finish', home_connect: 'program_finish_time', smartthings: 'completion_time', electrolux: 'end_at', lg_thinq: 'remain', whirlpool: 'end_time', homewhiz: 'delay_end_time' }[p], h = home(p, w, { 'sensor.m_end': [key, iso(NOW + 25 * MIN), TIME] }), runs = says === 'run';
    assert.equal(timeLeftList(h, null, NOW, new Map()).length, +runs, `${p} ${w}`); assert.equal(/^Running · 2\d min left/.test(text(h)), runs, `${p} ${w}: ${text(h)}`);
    const [m] = machinesNow(h, NOW); assert.equal(m.does, { run: 'left', pause: 'paused', wrong: 'wrong', door: 'wrong', wait: 'waits', done: 'done', gone: 'gone' }[says] || (w === 'frozen_prevent_pause' ? 'paused' : 'off'), `${p} ${w}`); // the room has always called that one paused
    if (m.does === 'wrong') assert.equal(machineSay(h, m), 'Needs attention');
  }
});

test('the programme is on the card while it runs, waits or has just ended, and nothing on the card starts anything', () => {
  const P = { miele: ['sensor.m_p', 'program_id', 'in_use', 'cottons', 'off'], home_connect: ['select.m_p', 'active_program', 'run', 'dishcare_dishwasher_program_eco_50', 'inactive'], lg_thinq: ['sensor.m_p', 'current_dish_washing_course', 'running', 'heavy', 'power_off'], homewhiz: ['sensor.m_p', 'washer_program', 'device_state_running', 'cotton_eco', 'device_state_off'], smartthings: ['select.m_p', 'dishwasher_washing_course', 'run', 'eco', 'stop'] };
  const row = (h) => cardOf(h)?.rows.find((r) => r.key === 'program');
  for (const [p, [e, key, runs, w, rests]] of Object.entries(P)) {
    const h = home(p, runs, { [e]: [key, w] }), r = row(h); assert.equal(r.label, 'Programme', p); assert.equal(r.text.toLowerCase(), w.replace(/_/g, ' '), p); assert.deepEqual(cardOf(h, { controllable: () => 'turnedOn', breaker: () => '' }).buttons.filter((b) => b.ent !== 'sensor.m_state'), [], `${p}: no button for the programme`);
    assert.equal(row({ ...h, formatEntityState: (s) => `<${s.state}>` }).text, `<${w}>`, 'in the words of Home Assistant'); assert.equal(row(home(p, rests, { [e]: [key, w] })), undefined, `${p} at rest`);
    for (const none of ['unknown', 'unavailable', 'no_program', '']) assert.equal(row(home(p, runs, { [e]: [key, none] })), undefined, `${p} ${none}`);
  }
  const both = home('home_connect', 'run', { 'select.m_a': ['active_program', 'eco'], 'select.m_s': ['selected_program', 'quick'] }); assert.equal(row(both).text, 'Eco'); assert.equal(row(home('home_connect', 'delayedstart', { 'select.m_a': ['active_program', 'unknown'], 'select.m_s': ['selected_program', 'quick'] })).text, 'Quick');
});
test('an oven that is connected by its door says that it needs somebody', () => {
  const h = home('miele', 'failure', { 'binary_sensor.m_door': [undefined, 'off', DOOR] }, { name: 'Oven', type: 'ugn' }), k = { _hass: h, _hassLive: { ...h, demo: true }, _config: {}, _data: { planItems: { a: { type: 'ugn', ent: 'binary_sensor.m_door', nameLabel: 'Oven' } } }, _fmStorage: {}, _stat: (e) => h.states[e] };
  assert.equal(cardFor(k, 'binary_sensor.m_door', null).state, 'Needs attention');
});

const LAMP = { charge: 1, wrong: 'shut' }, CARD = { charge: 'Charging', done: 'The charging is done', car: 'Waiting for the car', plugged: 'Plugged in', idle: 'Not charging', wrong: 'Needs attention' };
test('a car charger: charging, done, waiting for the car and a fault are told apart, on the lamp, in the card and in Check', () => {
  let n = 0;
  for (const p of CHARGERS) for (const [w, says] of Object.entries(flat(CHARGES[p]))) {
    const h = home(p.replace('_detailed', ''), w, { 'sensor.m_power': ['power', 0, { device_class: 'power', unit_of_measurement: 'W' }] }, { type: 'evCharger', name: 'Box', key: 'status' }), at = `${p} ${w}`; n++;
    assert.equal(itemState('evCharger', own(h)).v, LAMP[says] ?? 0, at); if (CARD[says]) assert.equal(cardOf(h).state, CARD[says], at); else assert.match(cardOf(h).state, /^(Unknown|Not responding)$/, at);
    const l = check(h); assert.equal(l.length, +(says === 'wrong'), at); if (l.length) assert.equal(l[0].icon, 'car'); assert.deepEqual(amissList(h, NOW).map((x) => x.kind), says === 'wrong' ? ['charger'] : [], at); same(h, at);
  }
  assert.ok(n > 120, String(n));
});
