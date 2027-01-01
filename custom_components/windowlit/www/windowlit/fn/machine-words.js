// What washing machines, dryers, dishwashers, ovens and car chargers say about themselves, in the words of their integrations. This is the only list of those words:
// the sign and the card (item-state.js, thing-card.js), the time left (time-left.js) and what is done (done.js) all ask here, so that they cannot say different things.
// Where every word is written is in tests/machine-words.test.mjs. A word that is not here gives no answer, and is never guessed at.
//   machineSays(state, platform)   "run", "pause", "rest", "off", "on", "done", "stop" (it ended before it was done), "wait" (for its start), "hold" (with water in it), "after" (it is done and keeps the clothes smooth),
//                                  "wrong" (somebody is needed), "door" (it only says that its door is open), "gone" (it has no contact), or "" when nobody knows
//   chargerSays(state)             "charge", "done", "car" (it waits for the car), "plugged", "idle", "wrong", "gone" or ""
//   doneBy(S, E, id)               the state object that says that the machine is done, its own or that of its job, or null. Never after a programme that was broken off.
//   whyWrong(S, E, id)             what it is about, in English for t(), or ""
const each = (says, words) => words.trim().split(/\s+/).map((w) => [w, says]);
const MACHINE = new Map([
  ...each("run", `run running in_use in_progress active working smart_grid_run wash washing main_wash main_washing mainwash mainwashing pre_wash pre_washing prewash prewashing rinse rinsing spin spinning dry drying night_dry soak soaking softening
    steam steam_softening presteam detecting weight_sensing checking_turbidity detergent_amount display_loadsize dispensing refreshing cooling cool_down sterilize sanitizing add_drain end_cooling shoes_module
    cycle_filling cycle_rinsing cycle_sensing cycle_soaking cycle_spinning cycle_washing running_maincycle running_postcycle air_wash ai_wash ai_rinse ai_spin ai_drying pre_drain dehumidifying
    cook cooking cooking_in_progress preheat preheating fast_preheat heating baking proofing stone_heating searing warming`),
  ...each("pause", "pause paused smart_grid_pause"), ...each("off", "off power_off"), ...each("rest", "idle ready inactive standby stop stopped not_running ready_to_start programmed initial setting settings"), ["initializing", "rest"],
  ...each("wait", "delayedstart delayed_start waiting_to_start waiting_for_start reserved delay_countdown delay_paused smart_delay time_delay_active time_delay_paused time_delay_enabled time_delay_started delay_wash scheduled_start"),
  ...each("done", "finished finish ended end complete completed done program_ended programme_ended programended programmeended end_of_cycle running_end cook_complete program_finished program_sanitized remove_laundry good_appetite operation_completed"),
  ...each("stop", "program_interrupted cancel cancelled canceled aborting cancelling"), ...each("hold", "rinse_hold"), ...each("after", "wrinkle_prevent anticrease anti_creasing"),
  ...each("wrong", "error failure actionrequired action_required alarm service exception hard_stop_or_error power_failure powerfailure power_fail as_pop_up"), ...each("door", "door_open"), ...each("gone", "not_connected"),
]);
/* The same word in one integration can mean something else: Miele's "on" and that of HomeWhiz is a machine that is switched on and does nothing, and Miele's "reserved" is a number without a meaning. */
const OWN = { miele: { on: "on", reserved: "" }, homewhiz: { on: "on" } };
const LG = "device_state_", PARTS = "washer_substate_|(?:washer|dryer|dishwasher|oven)_message_";   // what LG and HomeWhiz put before their words
const START = new RegExp(`^(?:${LG}|${PARTS})`), plain = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();
/** A state as a word of the list. */
export const word = (s) => plain(s).replace(/[\s-]+/g, "_").replace(START, "");
export function machineSays(state, platform = "") {
  const w = word(state); return OWN[platform]?.[w] ?? MACHINE.get(w) ?? (/^running_\w+$/.test(w) ? "run" : "");
}
/** Is the job over, or not begun? Then no time is left. An integration that nobody has read can put words of its own first: "cycle_finished". "Preheating completed" is not the end of anything. */
export function jobOver(state) { let w = word(state); for (;;) { if (/^(done|after|pause|wait|hold|stop)$/.test(MACHINE.get(w))) return true; const at = w.indexOf("_"); if (at < 0) return false; w = w.slice(at + 1); if (/^completed?$/.test(w)) return false; } }
/* As one pattern, for lists that ask about every sensor in the home. */
const pattern = (says) => new RegExp(`^(?:${LG}|${PARTS})?(?:${[...MACHINE].filter(([, x]) => says.includes(x)).map(([w]) => w.replace(/_/g, "[\\s_-]*")).join("|")})$`, "i");
export const DONE = pattern(["done"]), AMISS = pattern(["wrong", "door"]);

const CHARGER = new Map([
  ...each("charge", "charging connected_charging charging_reduced boosting laden"), ...each("done", "completed complete connected_finished charging_finished finished ev_is_full charging_finished_vehicle_still_connected abgeschlossen"),
  ...each("car", "waiting_car waiting_for_car_demand waiting_for_vehicle wait_for_car waiting_for_car suspended_ev suspendedev waiting_for_ev ev_is_preventing_charging warte_auf_fahrzeug"),
  ...each("plugged", `awaiting_start start_charging awaiting_authorization ready_to_charge preparing suspended_evse suspendedevse connected plugged_in cable_connected connected_requesting awaiting_load_balancing awaiting_smart_start awaiting_scheduled_start
    authenticating paused_due_to_equalizer pending_approval ev_connected ev_ready_to_charge locked_car_connected finishing negotiating vehicle_detected waiting_for_surplus surplus_available`),
  ...each("idle", `disconnected not_connected no_ev_connected ev_disconnected unplugged available idle inaktiv_frei charger_ready_no_vehicle ready paused paused_by_scheduler waiting scheduled locked need_auth reserved suspended stopped stop_charging charge_stopping charging_stopped session_stopped
    de_authorizing searching_for_master booting updating updating_firmware disabled sleeping standby discharging waiting_in_queue_by_power_sharing waiting_in_queue_by_power_boost waiting_in_queue_by_eco_smart waiting_for_schedule smart_charge_delay`),
  ...each("wrong", `error faulted fault fehler invalid vehicle_error erratic_ev vent_required diode_check_failed gfci_fault gfci_self_test_failure no_ground stuck_relay over_temperature waiting_mid_failed waiting_mid_safety_margin_exceeded
    wrong_cable charging_error_pilot_signal lock_fault charging_error_output pe_fault communications_error self_test_failed contactor_fault rcd_tripped overload voltage_fault voltage_error wrong_phase_rotation wrong_hardware_detected charging_blocked master_lost grid_ct_lost`),
  ...each("gone", "offline unavailable"),
]);
export function chargerSays(state) { const w = plain(state).replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, ""); return CHARGER.get(w) || (/^error_[a-z_]+$/.test(w) ? "wrong" : ""); }
export const CHARGER_WRONG = new RegExp(`^(?:error_\\w+|${[...CHARGER].filter(([, x]) => x === "wrong").map(([w]) => w.replace(/_/g, "[^a-z0-9]*")).join("|")})[^a-z0-9]*$`, "i");

/* The keys of the integrations, which are the same in every language. */
/* The entity that says which programme it is, by its key: Home Connect, Miele, LG (a dishwasher), HomeWhiz, SmartThings (a dishwasher) and Electrolux (an oven). It is only read. */
export const PROGRAM = ["active_program", "selected_program", "program_id", "current_dish_washing_course", "washer_program", "dryer_program", "dishwasher_program", "oven_program", "program", "dishwasher_washing_course", "upperoven_oven_program", "bottomoven_oven_program"];
export const STATE_KEY = /^(operation_state|status|state|current_state(_for_location)?|(dishwasher|dryer|washer|washer_sub|oven)_machine_state|oven_machine_state_cavity_01|((upperoven|bottomoven)_)?appliance_state|(washer|dryer)_state)$/;
export const STEP_KEY = /^((dishwasher|dryer|washer|washer_sub|oven)_job_state|oven_job_state_cavity_01|sub_state|cycle_phase)$/;   // what it does right now: some say here that they are done, while the machine still runs
/** A double oven and a washing machine with two drums say everything twice. */
export const partOf = (key) => (/_cavity_01$/.test(key) ? "cavity" : /^washer_sub_/.test(key) ? "sub" : (/^(upperoven|bottomoven)_/.exec(key) || ["", ""])[1]);

/* Everything on the same device, looked for once for each registry. */
const homes = new WeakMap();
export function rowsBeside(E, id) {
  const d = E?.[id]?.device_id; if (!d) return [];
  let by = homes.get(E); if (!by) { by = new Map(); for (const e in E) { const r = E[e], l = r?.device_id && by.get(r.device_id); if (l) l.push({ ...r, entity_id: e }); else if (r?.device_id) by.set(r.device_id, [{ ...r, entity_id: e }]); } homes.set(E, by); }
  return by.get(d) || [];
}
const time = (s) => Date.parse(s?.last_changed || ""), NEAR = 10 * 60e3, near = (a, b) => Math.abs(time(a) - time(b)) <= NEAR;
/** What the machine says about its job, in the entity beside its own: { s, says }, or null. */
export function jobOf(S, E, id) {
  const part = partOf(plain(E?.[id]?.translation_key)); if (STEP_KEY.test(plain(E?.[id]?.translation_key))) return null;
  const r = rowsBeside(E, id).find((x) => STEP_KEY.test(plain(x.translation_key)) && partOf(plain(x.translation_key)) === part && S[x.entity_id]);
  return r ? { s: S[r.entity_id], says: machineSays(S[r.entity_id].state) } : null;
}
/* Was the programme that ended just now broken off? Home Connect says so in an event of its own, Miele in the phase of the programme. */
const brokenOff = (S, E, id, s) => rowsBeside(E, id).some((r) => { const x = S[r.entity_id], key = r.translation_key; return !!x && ((key === "program_aborted" && x.state === "present" && near(x, s)) || (key === "program_phase" && machineSays(x.state) === "stop")); });
export function doneBy(S, E, id, own = S[id]) {
  if (!own) return null; const says = machineSays(own.state, E?.[id]?.platform), job = says === "done" ? null : /^(run|rest|off|on)$/.test(says) ? jobOf(S, E, id) : null, s = says === "done" ? own : job?.says === "done" ? job.s : null;
  return s && !brokenOff(S, E, id, s) ? s : null;
}

/* What it is about. LG has an event for it, HomeWhiz a sensor for each warning, and Home Connect one for the salt. */
const DOOR = "The door is open", WATER = "No water comes in", DRAIN = "The water does not drain", FILTER = "The filter needs cleaning", UNEVEN = "The load is uneven", LEAKS = "Water is leaking", POWER = "There has been a power cut", LOCK = "The door does not lock", SALT = "The salt has run out", SERVICE = "Service", TANK = "The water tank is full";
const LG_SAYS = { door_open_error: DOOR, door_lock_error: LOCK, unable_to_lock_error: LOCK, water_supply_error: WATER, water_drain_error: DRAIN, drainmotor_error: DRAIN, filter_clogging_error: FILTER, out_of_balance_error: UNEVEN, unbalanced_load_error: UNEVEN, water_leakage_error: LEAKS, water_leaks_error: LEAKS, power_fail_error: POWER };
const WARNS = { washer_warning_no_water: WATER, dishwasher_warning_no_water: WATER, dryer_warning_tankfull: TANK, dishwasher_warning_check_the_filter: FILTER, dryer_warning_check_the_filter: FILTER, dryer_warning_check_the_condenser_filter: FILTER, dishwasher_warning_call_service: SERVICE,
  oven_warning_error: "", washer_warning_pop_up: "", washer_warning_door_is_open: DOOR, dryer_warning_door_is_open: DOOR, dishwasher_warning_door_is_open: DOOR, oven_warning_door_is_open: DOOR };
/** A warning of HomeWhiz, whose machine never says in its state that something is wrong: { why }, or null. */
export const warningOf = (S, E, id) => { if (E?.[id]?.platform !== "homewhiz") return null; const r = rowsBeside(E, id).find((x) => x.translation_key in WARNS && S[x.entity_id]?.state === "on"); return r ? { why: WARNS[r.translation_key] } : null; };
/** The rows beside a machine that whyWrong() reads. An open door it finds by its device class. */
export const tellsWhy = (r) => (r.entity_id.startsWith("event.") && r.translation_key === "error") || /^(program_blocked_)?salt_lack$/.test(r.translation_key) || r.translation_key in WARNS || r.translation_key === "door";
export function whyWrong(S, E, id, own = S[id]) {
  const w = word(own?.state), l = rowsBeside(E, id); if (/^power_?fail(ure)?$/.test(w)) return POWER; if (w === "service") return SERVICE; if (w === "door_open") return DOOR;
  for (const r of l) {
    const s = S[r.entity_id]; if (!s) continue; const kind = r.entity_id.split(".")[0], key = r.translation_key;
    if (kind === "event" && key === "error" && Date.parse(s.state) >= time(own) - NEAR && LG_SAYS[s.attributes?.event_type]) return LG_SAYS[s.attributes.event_type];
    if (/^(program_blocked_)?salt_lack$/.test(key) && s.state === "present") return SALT;
  }
  const open = (r) => { const s = S[r.entity_id]; return !!s && (r.entity_id.startsWith("binary_sensor.") ? s.state === "on" && /^(door|opening)$/.test(s.attributes?.device_class) : r.translation_key === "door" && s.state === "open"); };
  return warningOf(S, E, id)?.why || (l.some(open) ? DOOR : "");
}
