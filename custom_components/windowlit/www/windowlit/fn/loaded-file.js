// What a twin file or a restored point has written is shown at once, without loading the page again.
// Most parts are read when the house is built, so the house is built again, as after a change of its furniture. A few are only read once for each page, and are read again here.
import { doorRead } from "./door-type.js";
import { touchRead } from "./motion-control.js";
import { only, validLampLight } from "./saved-parts.js";

/** Shown by the card as it is: names, places and what is read below. */
const LIGHT = new Set(["sg_namn", "sg_enheter_koppling", "sg_enheter_pos", "sg_lampor_pos", "sg_utelampor_pos", "sg_zigbee_pos", "sg_vaxt_pos", "sg_lamp_ljus", "sg_dorrtyp", "sg_rorstyr", "sg_buss", "sg_hus_skarmar"]);
/** Nothing to do: the card follows them, or reads them each time they are opened. */
const FOLLOWED = new Set(["sg_plant_strings", "sg_dolda", "sg_las", "sg_skarmslackare", "sg_vaxter", "sg_plant_months", "sg_drawing_names", "sg_house_proposals", "sg_home_binder", "sg_home_walls"]);

/** Something that is not saved would be lost if the house was built again. */
function held(k) {
  const L = k._mode, m = k._fmActive;
  return !!(k._drawingNow || m?.draft || m?.base || L?.activeOnes?.().some((v) => L.unsaved(v)));
}
/** Read once for each page, by whoever needs them first. */
const AGAIN = {
  async sg_lamp_ljus(k) { k._lightOwn = only(await k._readOut("sg_lamp_ljus"), validLampLight); k._lightOwnP = Promise.resolve(); },
  async sg_dorrtyp(k) { k._doorType = null; await doorRead(k); },
  async sg_rorstyr(k) { k._touchControl = null; await touchRead(k); },
};

/** keys: what was written. True when it can only be seen after the page has been loaded again. */
export async function show(k, keys) {
  const has = (key) => keys.includes(key); if (!keys.length) return false;
  for (const key of Object.keys(AGAIN)) if (has(key)) await AGAIN[key](k);
  if (k._data?.exampleHouse || !keys.every((key) => LIGHT.has(key) || FOLLOWED.has(key))) {   // the example gives way to the home that was loaded
    if (held(k)) return true;
    const at = !k._data?.exampleHouse && !has("sg_planritning") && k._cam && k._controls && { p: k._cam.position.clone(), t: k._controls.target.clone() };
    await k._buildAbout(); if (!k._scen) return true;
    if (at) { k._cam.position.copy(at.p); k._controls.target.copy(at.t); k._controls.update(); k._drawNow(); }
    return false;
  }
  if (!keys.every((key) => FOLLOWED.has(key))) await k._twinRebuild();
  if (has("sg_buss")) k._fn?.activeOnes?.get("bus")?.assign?.(await k._readOut("sg_buss"));
  if (has("sg_hus_skarmar")) await k._fn?.retrieve?.();
  if (has("sg_hus_skarmar")) k._setting?.changed?.(true);   // Settings may be open behind the box, and would show the choice that was undone
  if (has("sg_lamp_ljus") || has("sg_dorrtyp") || has("sg_rorstyr")) { k._apply?.(); k._fn?.update?.(k._hass); k._statusRow?.active && k._statusRow.show(); }
  return false;
}
