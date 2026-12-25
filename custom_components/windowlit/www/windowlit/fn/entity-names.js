// What an entity is called and which kind it is. Apart from home-status.js, so that asking for a name does not fetch the whole status of the home.
export const DEAD = new Set(["unavailable", "unknown"]);
export const OPENING = new Set(["door", "window", "garage_door", "opening"]);
export const ALARM = new Set(["smoke", "gas", "moisture", "carbon_monoxide", "heat", "safety"]);
export const NOT_PERSON = /mqtt|tablet|platta|surf|kiosk|gast/i;
export const dom = (e) => { const s = String(e), i = s.indexOf("."); return i < 0 ? s : s.slice(0, i); };   // asked for every entity at every change: no list is made
export const nameLabel = (h, e) => { const s = h && h.states[e]; return String((s && s.attributes?.friendly_name) || e.split(".")[1].replace(/_/g, " ")).trim(); };
export const large = (t) => t.charAt(0).toUpperCase() + t.slice(1);

/** Not to be shown: hidden, switched off, or a setting of its device. */
export const hidden = (h, id) => { const r = h.entities && h.entities[id]; return !!(r && (r.hidden || r.hidden_by || r.disabled_by || r.entity_category)); };
