// The one way out to Home Assistant for the views without the 3D card: the quick card, the whole dashboard and the light card. The 3D card has its own (control.js), with the same rules from here.
// It keeps to what this screen may do, chosen under Settings in the 3D card ("only shows", Child, Babysitter), and in guest and babysitter mode it leaves locks, gates and alarms alone.
// This is no lock: whoever has the account can open Home Assistant itself. What an account may do is decided there (docs/SECURITY.md).
// tests/control-places.test.mjs is red when a view calls Home Assistant in another way.
//   send(h, domain, service, data, target, o)   as hass.callService; a no from the screen comes back as a rejected promise, with the reason as its message
//   mayNot(h, ents, o)                          "" or the reason; a promise of it the first time on a screen with settings of its own
//   modeNo(h, ents, c, hides)                   what guest and babysitter mode says about these, "" when nothing
// o: { hides: "", "guest" or "sitter" when the view already knows; config; rooms: [{ id, nameLabel, lights }] for a child's screen }
import { guestOn, sitterOn, livePeople } from "./home-state.js";
import { read } from "./ha-storage.js";
import { asNew } from "./old-words.js";
import { t } from "./lang.js";

const KEY = "sg_hus_skarmar", ID = "sg_hus_skarm_id", CACHE = "sg_hus_skarmar_cache", AGAIN = 30e3, WAIT = 2e3;
export const SITTER_DOMAINS = ["light", "media_player", "fan"], CHILD_DOMAINS = ["light"];   // as in functions.js
const BODILY = new Set(["lock", "valve", "siren", "alarm_control_panel"]), BLINDS = new Set(["awning", "blind", "curtain", "shade", "shutter"]);
const dom = (e) => String(e).split(".")[0], list = (x) => [].concat(x || []).filter((e) => typeof e === "string");

/** A lock, a gate or an alarm, or a scene or a group with one in it. A cover that does not say what it is counts as a gate. */
export function guarded(h, e, deep = 0) {
  const d = dom(e), a = h?.states?.[e]?.attributes || {}; if (BODILY.has(d)) return true; if (d === "cover") return !BLINDS.has(a.device_class);
  return deep < 3 && ["scene", "group"].includes(d) && list(a.entity_id).some((x) => guarded(h, x, deep + 1));
}
export function modeNo(h, ents, c, hides) {
  if (!ents.some((e) => guarded(h, e))) return "";
  let kind = hides;
  if (kind === undefined) {
    const { resident, ids } = livePeople(h, c || {});
    kind = resident ? "" : sitterOn(h.states, c, ids) ? "sitter" : guestOn(h.states, c, ids) ? "guest" : "";
  }
  return kind ? t(h, kind === "sitter" ? "Babysitter mode is on" : "Guest mode is on") : "";
}

// ---------- what is chosen for this screen ----------
const kept = new WeakMap();
const saved = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
/** The settings of this screen, or null. Only a screen that has shown the 3D card has any: all others are answered at once and ask nothing. */
function screenOf(h) {
  const id = saved(ID); if (!id || !h) return null;
  const by = h.connection || h, had = kept.get(by), of = (all) => all?.displays?.[id] || null; if (had && Date.now() - had.at < AGAIN) return had.now ? of(had.all) : had.wait.then(of);
  let timer; const copy = async () => { try { return await asNew(JSON.parse(saved(CACHE))); } catch (e) { return null; } };   // what the 3D card last read on this screen
  const asked = h.callWS ? Promise.race([read(h, KEY), new Promise((_, no) => { timer = setTimeout(() => no(new Error("timeout")), WAIT); })]).then((x) => x || copy(), copy) : copy();
  const k = { at: Date.now(), now: false }; k.wait = asked.then((all) => { clearTimeout(timer); k.all = all; k.now = true; return all; }); kept.set(by, k); return k.wait.then(of);
}
// A switch among the lamps of a room is connected to a drawn lamp (room-lights.js), so it is a lamp here too.
function screenNo(h, ents, s, rooms) {
  if (s?.read?.only) return "This screen only shows the house. It controls nothing.";
  if (s?.profile === "barn") {
    const mine = Array.isArray(s.room) ? s.room : [], own = (rooms || []).filter((r) => (mine.length ? mine.includes(r.id) : /s rum$/i.test(r.nameLabel || "")));
    return ents.length && ents.every((e) => (CHILD_DOMAINS.includes(dom(e)) || dom(e) === "switch") && own.some((r) => (r.lights || []).includes(e))) ? "" : "An adult controls this. You can turn the lights on and off in your room.";
  }
  return s?.profile === "barnvakt" && !(ents.length && ents.every((e) => SITTER_DOMAINS.includes(dom(e)) || (dom(e) === "switch" && (rooms || []).some((r) => (r.lights || []).includes(e))))) ? "Locks, cameras and gates are not controlled in babysitter mode." : "";
}

export function mayNot(h, ents, o = {}) {
  const answer = (s) => { const x = screenNo(h, ents, s, o.rooms); return x ? t(h, x).replace(/\.$/, "") : modeNo(h, ents, o.config, o.hides); }, s = screenOf(h);
  return s && s.then ? s.then(answer) : answer(s);
}
// An unanswered physical command is never repeated. The device may have moved.
export function onceConnected(h, act) {
  const c = h?.connection;
  const lost = () => h?.connected === false || c?.connected === false;
  const problem = () => new Error(t(h, "Connection lost. Reconnect to Home Assistant to use the controls."));
  if (lost()) return Promise.reject(problem());
  let active = true, timer, drop;
  const interrupted = new Promise((_, no) => {
    drop = () => { active = false; no(problem()); };
    c?.addEventListener?.("disconnected", drop);
    timer = setTimeout(() => {
      active = false;
      no(new Error(t(h, "Home Assistant is not responding")));
    }, 15000);
  });
  const clean = () => {
    active = false;
    clearTimeout(timer);
    c?.removeEventListener?.("disconnected", drop);
  };
  try {
    return Promise.race([act(() => {
      if (!active || lost()) throw problem();
    }), interrupted]).finally(clean);
  } catch (e) { clean(); return Promise.reject(e); }
}

export function send(h, domain, service, data, target, o) {
  const go = () => h.callService(domain, service, data, target, false);   // false: Home Assistant shows no message of its own on top of the view's
  if (service === "update_entity") return go();   // asks how it is, moves nothing
  const ids = [...list(data?.entity_id), ...list(target?.entity_id)];
  function attempt(check) {
    const then = no => {
      if (no) return Promise.reject(Object.assign(new Error(no), { code: "this_screen" }));
      check?.();
      return go();
    };
    const no = mayNot(h, ids, o);
    return no && no.then ? no.then(then) : then(no);
  }
  return BODILY.has(domain) || domain === "cover" || ids.some(e => guarded(h, e)) ? onceConnected(h, attempt) : attempt();
}
/** Home Assistant answers yes to script.turn_on also when the account may do nothing of what the script does. The script's own service says no: it is waited for a while, and a long script is started all the same. */
export function runScript(h, e, o, ms = 3e3) {
  const name = String(e).slice(7), own = h.services?.script?.[name]; if (!own) return send(h, "script", "turn_on", { entity_id: e }, undefined, o);
  const no = mayNot(h, [e], o), go = (x) => (x ? Promise.reject(new Error(x)) : new Promise((ok, bad) => { setTimeout(ok, ms); Promise.resolve(h.callService("script", name, {}, undefined, false)).then(ok, bad); }));
  return no && no.then ? no.then(go) : go(no);
}
