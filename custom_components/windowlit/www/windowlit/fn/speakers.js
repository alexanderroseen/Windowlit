// The speakers of the home, and which of them can play the same. Only rules, no pictures: used by the player, Home, the quick card and "Music between the rooms".
//   speakerList(h, o)       every speaker once, however many integrations know it
//   isGroup, inTime         an entity that is a whole group, and whether its speakers play in time: true, false or null (Home Assistant does not say)
//   saidBy(h, ent, idOf)    what the list of an entity says: who plays together and who leads
//   roomsNow(h, ent, o)     everything the sheet "Play in more rooms" shows (play-rooms.js)
//   manyRooms(h, ent, o)    is there anything to choose? Then the button is there
//   wayTo(h, from, to)      how the music gets to another player: moves, starts over, only from the app, or nothing plays
// Read in the source of Home Assistant and Music Assistant 2026-12-28: a Cast speaker cannot be joined, a group made in the Google Home app is a player of its own (model "Google Cast Group").
import { areaOf } from "./area-of.js";
import { nameLabel } from "./entity-names.js";
import { byName } from "./lang.js";

const PLAY = 16384, PLAY_MEDIA = 512, VOLUME = 4, GROUPING = 524288, MA = "music_assistant";
const DEAD = new Set(["unavailable", "unknown"]), ACTIVE = new Set(["playing", "buffering"]);
/** What Music Assistant calls a player that makes no sound of its own. */
const SILENT_KINDS = new Set(["display", "visualizer", "light", "source", "controller"]);
const list = (v) => (Array.isArray(v) ? v.filter((x) => typeof x === "string") : null);
const attr = (h, e) => (h.states[e] || {}).attributes || {}, state = (h, e) => (h.states[e] || {}).state, can = (h, e, f) => ((Number(attr(h, e).supported_features) || 0) & f) === f;
const deviceOf = (h, ent) => { const e = (h.entities || {})[ent]; return (e && e.device_id && (h.devices || {})[e.device_id]) || null; };
export const platformOf = (h, ent) => ((h.entities || {})[ent] || {}).platform || "";
export const responds = (h, ent) => !!h.states[ent] && !DEAD.has(state(h, ent));
export const plays = (h, ent) => ACTIVE.has(state(h, ent));

/** An entity that is a whole group and no speaker of its own: a Google Cast group, a group in Music Assistant, a group helper in Home Assistant, or a group player that lists others and not itself. */
export function isGroup(h, ent) {
  const a = attr(h, ent), of = list(a.group_members);
  return /cast group|dashboard display/i.test(String((deviceOf(h, ent) || {}).model || "")) || a.mass_player_type === "group" || platformOf(h, ent) === "group" || !!list(a.entity_id) || !!(of && of.length && !of.includes(ent));
}
/** Do the speakers of a group play in time? A Cast group and a sync group do. A universal group and a group helper send the music to each speaker by itself. */
export function inTime(h, ents) {
  const m = ents.map((e) => String((deviceOf(h, e) || {}).model || "")); if (m.some((x) => /cast group|sync ?group/i.test(x))) return true;
  return m.some((x) => /universal/i.test(x)) || ents.every((e) => platformOf(h, e) === "group" || list(attr(h, e).entity_id)) ? false : null;
}

/** Every speaker and TV this person may see, each one once: { id, ents, thing, group }. Two entities are one speaker when they are the same thing in the drawing, or when their devices have the same name, as in fn/devices3d.js: a speaker is often there both by itself and through Music Assistant.
    o: { things: { entity: name in the drawing }, hidden(ent), allowed(ent) } */
export function speakerList(h, { things = {}, hidden = () => false, allowed = () => true } = {}) {
  const names = new Map(), out = new Map();
  for (const ent of Object.keys(h.states)) {
    if (!ent.startsWith("media_player.") || !h.states[ent]) continue; const e = (h.entities || {})[ent] || {};
    if (e.hidden || e.entity_category || hidden(ent) || !allowed(ent) || SILENT_KINDS.has(attr(h, ent).mass_player_type)) continue;
    const dev = deviceOf(h, ent), n = String((dev && (dev.name_by_user || dev.name)) || ent).trim().toLowerCase(); if (!names.has(n)) names.set(n, []); names.get(n).push(ent);
  }
  for (const [n, ents] of names) {
    const own = [...new Set(ents.map((e) => things[e]).filter(Boolean))];   // two things in the drawing are two speakers, also when their devices have the same name
    for (const ent of ents) {
      const thing = things[ent] || (own.length === 1 ? own[0] : null), id = thing ? "thing|" + thing : own.length ? ent : "name|" + n;
      if (!out.has(id)) out.set(id, { id, ents: [], thing }); out.get(id).ents.push(ent);
    }
  }
  const order = Object.keys(things), rank = (e) => (things[e] ? order.indexOf(e) : 1e6) + (platformOf(h, e) === MA ? 1e5 : 0);
  for (const x of out.values()) { x.ents.sort((a, b) => rank(a) - rank(b) || (a < b ? -1 : 1)); x.group = x.ents.every((e) => isGroup(h, e)); if (!x.group) x.ents = x.ents.filter((e) => !isGroup(h, e)); }
  return [...out.values()];
}

/** What a list says: which speakers, and which of them leads. In Home Assistant the first one leads: Sonos, HEOS, LinkPlay, MusicCast, Bluesound and Music Assistant put it there. Squeezebox puts it last, and in Snapcast the server leads and no speaker. Google Cast has no list. */
export function saidBy(h, ent, idOf) {
  const l = list(attr(h, ent).group_members); if (!l) return null;
  const ids = [...new Set(l.map((e) => idOf.get(e) || e))], by = platformOf(h, ent); if (ids.length < 2) return { set: "", ids: [], lead: null };
  return { set: [...ids].sort().join("|"), ids, lead: by === "snapcast" ? null : by === "squeezebox" ? ids[ids.length - 1] : ids[0] };
}

// ---------- what the sheet shows ----------
/** What happens to the others when the one that leads is taken out. "on": they play on. "new": only from Music Assistant 2.10, and Home Assistant does not say which version it is. "stop": the group is gone, and only the one that was taken out plays on. LinkPlay and Bluesound do not say what they do with a leader. */
const LEAVES = { sonos: "on", squeezebox: "on", music_assistant: "new", heos: "stop", yamaha_musiccast: "stop" };
export const leaderOut = (platform) => LEAVES[platform] || "maybe";
const BRAND = { cast: "Google Cast", sonos: "Sonos", music_assistant: "Music Assistant", squeezebox: "Squeezebox", heos: "HEOS", linkplay: "LinkPlay", yamaha_musiccast: "MusicCast", bluesound: "Bluesound", snapcast: "Snapcast", apple_tv: "Apple TV", dlna_dmr: "DLNA", alexa_media: "Alexa", webostv: "LG webOS", samsungtv: "Samsung TV" };
export const brandOf = (platform) => BRAND[platform] || String(platform || "").replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
/** Is the music one that Music Assistant plays? What another app sends to the same speaker it can neither move nor share. An entity that does not say counts as yes. */
const queued = (h, ent) => !("active_queue" in attr(h, ent)) || !!attr(h, ent).active_queue;
const isTv = (h, x) => x.ents.some((e) => ["tv", "receiver"].includes(attr(h, e).device_class));
const isCast = (h, x) => x.ents.some((e) => platformOf(h, e) === "cast");
const joins = (h, e) => can(h, e, GROUPING) && responds(h, e);

/** The entity of a speaker that is used for joining: the one that is in a group already, else the one that was opened, else the maker's own before Music Assistant when the music comes from another app. */
function joiner(h, x, ent, idOf) {
  const l = x.ents.filter((e) => joins(h, e)); if (l.length < 2) return l[0] || null;
  const grouped = l.filter((e) => (saidBy(h, e, idOf) || { ids: [] }).ids.length > 1), from = grouped.length ? grouped : l;
  if (from.includes(ent) && !(platformOf(h, ent) === MA && plays(h, ent) && !queued(h, ent))) return ent;
  return from.find((e) => platformOf(h, e) !== MA) || from[0];
}
/** The members of a ready group as ids of speakers, or null when Home Assistant does not say. Never worked out from the name. */
function membersOf(h, g, idOf, single) {
  for (const e of g.ents) { const a = attr(h, e), l = list(a.group_members) || list(a.entity_id); if (!l) continue; const ids = [...new Set(l.filter((m) => m !== e).map((m) => idOf.get(m)))]; if (ids.length > 1 && ids.every((id) => single.has(id))) return ids; }
  return null;
}
/** The name of each speaker as a room: its area when it is alone in it, else its own name. In a Google Home app it has its own name. */
function names(h, speakers) {
  const area = (x) => x.ents.map((e) => areaOf(h, e)).find(Boolean), count = {}; for (const x of speakers) { const a = area(x); if (a) count[a] = (count[a] || 0) + 1; }
  for (const x of speakers) { const a = area(x), d = deviceOf(h, x.ents[0]), room = a && count[a] === 1 && ((h.areas || {})[a] || {}).name; x.own = String((d && (d.name_by_user || d.name)) || nameLabel(h, x.ents[0])); x.name = room || nameLabel(h, x.ents[0]); }
}

/**
 * { me, mode, ent, platform, lead, rows, groups, active }
 *   mode: "join" = speakers are joined one by one; "ready" = Google Cast and Music Assistant: the rooms are chosen, and a group that is ready plays; "alone" = this one can do neither
 *   ent: the player that others join, lead: the id of the speaker that leads (null when nobody does)
 *   rows: [{ id, name, own, ent, on, lead, why, cast, vol: { ent, level, muted } | null, busy: plays something else }]; why: "" or the reason it cannot be chosen, [text, values]
 *   groups: [{ id, name, ents, ids | null, time, on }]
 */
export function roomsNow(h, ent, o = {}) {
  const all = speakerList(h, o), idOf = new Map(all.flatMap((x) => x.ents.map((e) => [e, x.id]))), me = all.find((x) => x.ents.includes(ent)); if (!me) return null;
  const single = new Map(all.filter((x) => !x.group).map((x) => [x.id, x])), speakers = [...single.values()]; names(h, all);
  const groups = all.filter((x) => x.group && x.ents.some((e) => responds(h, e))).map((g) => ({ id: g.id, name: nameLabel(h, g.ents[0]), ents: g.ents.filter((e) => responds(h, e)), ids: membersOf(h, g, idOf, single), time: inTime(h, g.ents), on: g.ents.some((e) => plays(h, e)) })).sort((a, b) => byName(a.name, b.name));
  const own = me.group ? null : joiner(h, me, ent, idOf), chooses = me.group || me.ents.some((e) => ["cast", MA].includes(platformOf(h, e))), mode = own ? "join" : chooses ? "ready" : "alone";
  const platform = platformOf(h, own || ent), told = own ? saidBy(h, own, idOf) : null, ids = new Set(told && told.ids.length ? told.ids : me.group ? [] : [me.id]), lead = (told && told.lead) || null;
  const active = mode === "ready" ? groups.find((g) => g.id === me.id) || groups.find((g) => g.on && g.ids && g.ids.includes(me.id)) || null : null; if (active && active.ids) for (const id of active.ids) ids.add(id);
  const rows = [];
  for (const x of speakers) {
    const live = x.ents.filter((e) => responds(h, e)), with_ = mode === "join" ? live.find((e) => joins(h, e) && platformOf(h, e) === platform) : mode === "ready" ? live.find((e) => ["cast", MA].includes(platformOf(h, e))) : null;
    if (x !== me && isTv(h, x) && !with_) continue;   // a TV that cannot play along is no speaker somebody misses
    const loud = [with_, ...live].find((e) => e && can(h, e, VOLUME) && typeof attr(h, e).volume_level === "number"), on = ids.has(x.id);
    let why = ""; const kinds = [...new Set(x.ents.map((e) => platformOf(h, e)))];
    if (!on && !with_) {
      const other = live.find((e) => joins(h, e)), here = brandOf(platform);
      why = !live.length ? ["Not responding", {}] : mode === "alone" ? ["Cannot be joined with this speaker", {}] : mode === "join" && isCast(h, x) ? ["Google Cast plays along only in a group from the Google Home app", {}]
        : other || !kinds.includes(platform) ? ["Plays through {a}, not {b}. They cannot play together", { a: brandOf(platformOf(h, other || live[0])) || nameLabel(h, live[0]), b: here }] : ["This speaker cannot be joined with others", {}];
    }
    rows.push({ id: x.id, name: x.name, own: x.own, ent: with_ || live[0] || x.ents[0], ents: x.ents, on, lead: lead === x.id, why, cast: isCast(h, x), busy: !on && live.some((e) => plays(h, e)), vol: loud ? { ent: loud, level: Math.round(attr(h, loud).volume_level * 100), muted: attr(h, loud).is_volume_muted === true } : null });
  }
  rows.sort((a, b) => byName(a.name, b.name) || (a.id < b.id ? -1 : 1));
  const at = lead && rows.find((r) => r.id === lead); return { me: me.id, mode, ent: (at && at.ent) || own || ent, platform, lead, rows, groups, active, plays: me.ents.some((e) => plays(h, e)) || rows.some((r) => r.on && r.ents.some((e) => plays(h, e))) || !!(active && active.on), foreign: mode === "join" && platform === MA && plays(h, own) && !queued(h, own) };
}
/** Is there anything to choose for this player? Not for a TV that only plays by itself, nor when it is the only speaker and there is no group. */
export function manyRooms(h, ent, o = {}) {
  if (!h || !h.states || !h.states[ent]) return false; const n = roomsNow(h, ent, o); if (!n) return false;
  const me = n.rows.find((r) => r.id === n.me); if (me && n.mode === "alone" && me.ents.some((e) => ["tv", "receiver"].includes(attr(h, e).device_class))) return false;
  return n.rows.length > 1 || n.groups.length > 0;
}
/** The ready group with exactly these speakers. One that plays in time goes first. */
export const groupOf = (n, ids) => n.groups.filter((g) => g.ids && g.ids.length === ids.length && ids.every((id) => g.ids.includes(id))).sort((a, b) => (b.time === true) - (a.time === true))[0] || null;

/** How the music gets from the player(s) `from` to the player(s) `to`, entities of one speaker or group each.
    { how: "moves" | "over" | "resume" | "app" | "none", call: [domain, service, entity, data] | null, to: the entity that will play, app } */
export function wayTo(h, from, to) {
  const at = from.find((e) => plays(h, e)) || from.find((e) => state(h, e) === "paused"), ma = (l) => l.find((e) => platformOf(h, e) === MA && responds(h, e)), src = ma(from), goal = ma(to), first = to.find((e) => responds(h, e)) || to[0];
  if (!at) { const p = to.find((e) => state(h, e) === "paused" && can(h, e, PLAY)); return p ? { how: "resume", call: ["media_player", "media_play", p, {}], to: p } : { how: "none", call: null, to: first }; }
  if (src && goal && ["playing", "buffering", "paused"].includes(state(h, src)) && queued(h, src)) return { how: "moves", call: [MA, "transfer_queue", goal, { source_player: src }], to: goal };
  const a = from.map((e) => attr(h, e)).find((x) => /^https?:\/\//.test(x.media_content_id || "")) || {}, p = to.find((e) => platformOf(h, e) !== MA && responds(h, e) && can(h, e, PLAY_MEDIA)) || to.find((e) => responds(h, e) && can(h, e, PLAY_MEDIA));
  if (p && a.media_content_id) return { how: "over", call: ["media_player", "play_media", p, { media_content_id: a.media_content_id, media_content_type: a.media_content_type || "music" }], to: p };
  return { how: "app", call: null, to: first, app: attr(h, at).app_name || "" };   // what an app such as Spotify plays has no address that another player can fetch
}
