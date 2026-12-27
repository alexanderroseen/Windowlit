/* The layer "Music between the rooms": soft waves round a speaker or a TV that plays, where it stands, and a trail from the one that leads a group to the others in it. The panel says the same in words.
   How strong the waves are follows the volume and not the beat, which Home Assistant does not know. What plays, its title, is never told here. The file is fetched when the layer is chosen; it follows the states the card already has and changes nothing. */
import { esc, nameOn, strypt, THREE } from "../overview.js";
import { offline } from "./control.js";
import { ENT_HEIGHT } from "./devices3d.js";
import { itemOf } from "./house-frame.js";
import { icon } from "./icons.js";
import { linked } from "./inred-ha.js";
import { byName, t as tr } from "./lang.js";
import { arcPoint, linkLine, penOf } from "./network-visual.js";
import { readPos } from "./placement.js";
import { roomAt } from "./room-at.js";
import { putAt } from "./sensor-places.js";
import { groundStorey } from "./storey-name.js";
import { EDGE, MOST, tipLines, TrailLayer, Trails } from "./trail-picture.js";

/** The strength when a player does not say its volume: low, and always the same. */
export const UNTOLD = 0.2;
const SOUND = "#cdbcff";   // not yellow, which is lit, not coral, which needs you, and not the colours of the arrows for warmth and air
const POSITIONS = "sg_enheter_pos", DEAD = new Set(["unavailable", "unknown"]), NEAR = 0.3;

// ---------- which speakers there are ----------
const list = (v) => (Array.isArray(v) ? v.filter((x) => typeof x === "string") : null);
const deviceOf = (h, ent) => { const e = (h.entities || {})[ent]; return (e && e.device_id && (h.devices || {})[e.device_id]) || null; };
/** An entity that is a whole group and no speaker of its own: a Google Cast group, a group helper in Home Assistant, or a group player that lists others and not itself. */
export function isGroup(h, ent) {
  const a = (h.states[ent] || {}).attributes || {}, of = list(a.group_members), own = (h.entities || {})[ent] || {};
  return /cast group|dashboard display/i.test(String((deviceOf(h, ent) || {}).model || "")) || own.platform === "group" || !!list(a.entity_id) || !!(of && of.length && !of.includes(ent));
}
/** The thing in the drawing that each entity is connected to: { entity: name in the model }. */
function thingsOf(k) {
  const d = k._data, out = {}, put = (ent, id) => { if (typeof ent === "string" && id && !out[ent]) out[ent] = id; };
  for (const [ent, id] of Object.entries(k._entConn || {})) if (!k._isItems || k._isItems(id)) put(ent, id);
  for (const t of d.tv || []) for (const ent of [].concat(t.player || [])) put(ent, [].concat(t.obj || [])[0]);
  for (const [ent, id] of Object.entries(itemOf(d))) put(ent, id);
  for (const [id, raw] of Object.entries({ ...d.planItems, ...k._fmStorage })) if (raw && !raw.hidden) put(linked(raw).ent, id);
  return out;
}
/** Where a speaker stands, or null: at its thing in the drawing, otherwise where somebody has put its symbol. That Home Assistant knows its room is not a place. */
function placeOf(k, h, x, saved) {
  const d = k._data, own = x.thing && ((k._fmStorage || {})[x.thing] || (d.planItems || {})[x.thing]), box = x.thing && (k._itemsBox ? k._itemsBox(x.thing) : k._objBox ? k._objBox().get(x.thing) : null);
  if (box) return box.getCenter(new THREE.Vector3());
  if (own && [own.x, own.z].every(Number.isFinite)) return new THREE.Vector3(own.x, (own.y || 0) + ((own.m || [])[2] || 0) / 200, own.z);
  for (const ent of x.ents) {
    const p = readPos((saved || {})[ent]); if (!p) continue;
    if (Number.isFinite(p.h)) return new THREE.Vector3(p.x, p.h, p.z);   // the height is saved with it
    const r = putAt(k, "speaker", { ...p, modeKey: p.modeKey || "own" }, p.x, p.z, false, ENT_HEIGHT[h.states[ent].attributes.device_class === "tv" ? "tv" : "speaker"]); return new THREE.Vector3(r.x, r.y, r.z);
  }
  return null;
}
/** Every speaker and TV this person may see, each one once: { id, ents: [the one in the drawing first], thing, group }. Two entities are one speaker when they are the same thing in the drawing, or when their devices have the same name, as in fn/devices3d.js: a speaker is often there both by itself and through Music Assistant. */
export function speakersOf(k, h) {
  const things = thingsOf(k), names = new Map(), out = new Map();
  for (const ent of Object.keys(h.states)) {
    if (!ent.startsWith("media_player.") || !h.states[ent]) continue; const e = (h.entities || {})[ent] || {};
    if (e.hidden || e.entity_category || (k._isHidden && k._isHidden("ent", ent)) || (k.profileAllows && !k.profileAllows(ent))) continue;
    const dev = deviceOf(h, ent), n = String((dev && (dev.name_by_user || dev.name)) || ent).trim().toLowerCase(); if (!names.has(n)) names.set(n, []); names.get(n).push(ent);
  }
  for (const [n, ents] of names) {
    const own = [...new Set(ents.map((e) => things[e]).filter(Boolean))];   // two things in the drawing are two speakers, also when their devices have the same name
    for (const ent of ents) {
      const thing = things[ent] || (own.length === 1 ? own[0] : null), id = thing ? "thing|" + thing : own.length ? ent : "name|" + n;
      if (!out.has(id)) out.set(id, { id, ents: [], thing }); out.get(id).ents.push(ent);
    }
  }
  const order = Object.keys(things), rank = (e) => (things[e] ? order.indexOf(e) : 1e6) + (((h.entities || {})[e] || {}).platform === "music_assistant" ? 1e5 : 0);
  for (const x of out.values()) { x.ents.sort((a, b) => rank(a) - rank(b) || (a < b ? -1 : 1)); x.group = x.ents.every((e) => isGroup(h, e)); if (!x.group) x.ents = x.ents.filter((e) => !isGroup(h, e)); }
  return [...out.values()];
}

// ---------- who plays together ----------
/** What a list says: which speakers, and which of them leads. In Home Assistant the first one leads: Sonos, HEOS, LinkPlay, MusicCast, Bluesound and Music Assistant put it there. Squeezebox puts it last, and in Snapcast the server leads and no speaker. Google Cast has no list. */
function saidBy(h, ent, idOf) {
  const l = list((h.states[ent].attributes || {}).group_members); if (!l) return null;
  const ids = [...new Set(l.map((e) => idOf.get(e) || e))], by = ((h.entities || {})[ent] || {}).platform; if (ids.length < 2) return { set: "", ids: [], lead: null };
  return { set: [...ids].sort().join("|"), ids, lead: by === "snapcast" ? null : by === "squeezebox" ? ids[ids.length - 1] : ids[0] };
}
/** { players: what plays and has a place, groups: those that play the same, trails: from the one that leads to each of the others, homeless: how many play without a place }. */
export function musicNow(k, h, saved) {
  const d = k._data, all = speakersOf(k, h), idOf = new Map(all.flatMap((x) => x.ents.map((e) => [e, x.id]))), past = h.timeTravel != null, says = [], plays = [];   // back in time only the state is known, not the volume and not the group
  for (const x of all) {
    const on = x.ents.filter((e) => h.states[e].state === "playing");
    if (!x.group && !past) {
      const from = on.length ? on : x.ents.filter((e) => !DEAD.has(h.states[e].state)), told = from.map((e) => saidBy(h, e, idOf)).filter(Boolean); if (!told.length && on.length) told.push({ set: "", ids: [], lead: null });
      for (const s of told) says.push({ by: x.id, ...s });
    }
    if (!on.length) continue; const attr = (e) => h.states[e].attributes || {}, loud = on.map((e) => attr(e).volume_level).find((v) => typeof v === "number" && Number.isFinite(v)), volume = past || loud === undefined ? null : Math.max(0, Math.min(1, loud));
    const muted = !past && on.some((e) => attr(e).is_volume_muted === true); plays.push({ ...x, ent: on[0], cast: on.some((e) => ((h.entities || {})[e] || {}).platform === "cast"), volume, muted, strength: muted ? 0 : volume ?? UNTOLD });
  }
  const players = []; let homeless = 0;
  for (const x of plays.sort((a, b) => a.group - b.group)) {   // a group last: it is drawn only where none of its own speakers is
    if (x.group) { const of = new Set(x.ents.flatMap((e) => { const a = h.states[e].attributes || {}; return [...(list(a.group_members) || []), ...(list(a.entity_id) || [])]; }).map((e) => idOf.get(e))); if (players.some((q) => of.has(q.id) || (x.cast && q.cast))) continue; }
    const at = placeOf(k, h, x, saved); if (!at) { if (!x.group || !homeless) homeless++; continue; }
    const room = roomAt(d.room, at.x, at.z, { y: at.y }) || null; players.push({ ...x, at, room, storey: room ? room.storey || 0 : groundStorey(d) });
  }
  players.sort((a, b) => byName(nameOn(h, a.ent), nameOn(h, b.ent)) || (a.id < b.id ? -1 : 1));
  const groups = [], trails = [], here = new Map(players.map((x) => [x.id, x]));
  for (const set of new Set(says.map((s) => s.set).filter(Boolean))) {
    const mine = says.filter((s) => s.set === set), { ids } = mine[0], other = says.some((s) => s.set !== set && (ids.includes(s.by) || s.ids.some((id) => ids.includes(id)))); if (other) continue;   // two lists that say different things: nobody knows
    const members = players.filter((x) => ids.includes(x.id)); if (members.length < 2) continue;
    const leads = new Set(mine.map((s) => s.lead)), lead = leads.size === 1 ? here.get([...leads][0]) || null : null; groups.push({ set, members, lead });
    if (lead) for (const x of members) if (x !== lead && x.at.distanceTo(lead.at) > NEAR) trails.push({ key: lead.id + ">" + x.id, sure: true, from: lead.at, to: x.at, storey: Math.max(lead.storey, x.storey) });
  }
  return { players, groups: groups.sort((a, b) => b.members.length - a.members.length || (a.set < b.set ? -1 : 1)), trails, homeless };
}

// ---------- the picture ----------
/** How far the waves reach, in metres. */
const LEAST = 0.55, MORE = 0.85;
export const reachOf = (strength) => LEAST + MORE * strength;
const WAVE_V = "attribute vec3 wave; varying vec2 vAt; varying float vWave; void main(){ vAt = wave.xy; vWave = wave.z; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }";
const WAVE_F = `uniform float time; uniform vec3 color; uniform vec3 edge; uniform float edged; varying vec2 vAt; varying float vWave;
void main(){
  float reach = ${LEAST} + ${MORE} * vWave, r = length(vAt), px = max(fwidth(r), 0.0005); if (r > reach) discard;
  float off = abs(fract(r / 0.3 - time) - 0.5) * 0.3, half_ = max(0.016, px * 0.9), fade = smoothstep(0.08, 0.2, r) * (1.0 - smoothstep(reach * 0.55, reach, r)) * (0.5 + 0.5 * vWave);
  float core = 1.0 - smoothstep(half_ - px * 0.5, half_ + px * 0.5, off), rim = (1.0 - smoothstep(half_ + px * 1.0, half_ + px * 2.0, off)) * edged;
  float a = max(core, rim * 0.8) * fade; if (a < 0.004) discard;
  gl_FragColor = vec4(mix(edge, color, core), 1.0);
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * a, a);
}`;
/** The rings of every speaker in one mesh, flat round where it stands: one draw call, however many there are. */
function waveMesh(k, players) {
  const pos = [], wave = [], index = [];
  for (const x of players) { const n = pos.length / 3, r = reachOf(x.strength); for (const [u, v] of [[-r, -r], [r, -r], [r, r], [-r, r]]) { pos.push(x.at.x + u, x.at.y, x.at.z + v); wave.push(u, v, x.strength); } index.push(n, n + 1, n + 2, n, n + 2, n + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("wave", new THREE.Float32BufferAttribute(wave, 3)); g.setIndex(index);
  const rgb = (c) => new THREE.Vector3(...new THREE.Color(c).toArray()), color = rgb(SOUND);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: WAVE_V, fragmentShader: WAVE_F, uniforms: { time: { value: 0 }, color: { value: color.clone() }, edge: { value: rgb(EDGE) }, edged: { value: 1 } }, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }));
  m.name = "music_waves"; m.frustumCulled = false; m.renderOrder = 22.4; m.raycast = () => {};
  m.userData.look = () => { const p = penOf(k), u = m.material.uniforms; if (p) u.color.value.set(...p); else u.color.value.copy(color); u.edged.value = p ? 0 : 1; };   // a drawing has one ink and no edges
  return m;
}
class Music extends Trails {
  constructor(k) { super(k, "music"); this.players = []; this.who = ""; }
  /** The speakers lie in the parts too, so that each floor has its own waves. */
  showMusic(r) {
    this.players = r.players.filter((x) => x.strength > 0); const who = [...this.players.map((x) => x.id), ...r.trails.map((x) => x.key)].join("|"); if (who !== this.who) this.since = 0; this.who = who;   // something new plays: it moves again for half a minute
    this.show([...r.trails, ...this.players.map((x) => ({ wave: x, key: x.id, sure: false, storey: x.storey, from: x.at, to: x.at }))]); if (!this.since) this.mode();
  }
  pick(l) { return [...l.filter((x) => !x.wave).slice(0, MOST), ...l.filter((x) => x.wave)]; }
  mark(x) { return super.mark(x) + (x.wave ? "," + x.wave.strength.toFixed(2) : ""); }
  lines(x, edge) {
    if (x.wave) return []; const look = { color: edge ? EDGE : SOUND, px: edge ? 6.5 : 3, halo: false }, tip = { ...look, straight: true };
    return [linkLine(x.from, x.to, look), ...tipLines(arcPoint(x.from, x.to, 0.93), x.to, tip, Math.min(0.35, x.from.distanceTo(x.to) * 0.2))];
  }
  at(x, t) { return arcPoint(x.from, x.to, t); }
  waves(p) { return p ? p.list.filter((x) => x.wave).length : 0; }
  moves(p) { return this.waves(p) > 0; }
  more() {
    const order = this.parts.flatMap((p) => p.list.filter((x) => x.wave).map((x) => x.wave)); this.mesh = null; if (!order.length) return; const m = (this.mesh = waveMesh(this.k, order)), u = m.material.uniforms;
    m.onBeforeRender = () => {
      m.userData.look(); if (this.runs()) u.time.value = (performance.now() / 1500) % 1;   // otherwise the rings stand as they are
      const p = this.part(); let at = 0; for (const q of this.parts) { if (q === p) break; at += this.waves(q); } m.geometry.setDrawRange(at * 6, this.waves(p) * 6);
    };
    this.group.add(m);
  }
}

// ---------- the words ----------
/** "A, B and C play the same": the rooms when each speaker has a room of its own, otherwise the names of the speakers. */
export function sameText(h, members) {
  const rooms = members.map((x) => x.room && (x.room.nameLabel || x.room.id)), names = (rooms.every(Boolean) && new Set(rooms).size === rooms.length ? rooms : members.map((x) => nameOn(h, x.ent))).sort(byName);
  return tr(h, "{a} and {b} play the same", { a: names.slice(0, -1).join(", "), b: names[names.length - 1] });
}
export const volumeText = (h, x) => (x.muted ? tr(h, "sound off") : x.volume === null ? tr(h, "volume not known") : tr(h, "volume {n} %", { n: Math.round(x.volume * 100) }));

// ---------- the layer ----------
export default class MusicTrails extends TrailLayer {
  start(ctx) {
    this.begin(ctx, "music-trails", new Music(ctx.card)); this.now = { players: [], groups: [], trails: [], homeless: 0 }; const k = this.k;
    const example = k._sourceObj; if (example && example.music) { this.example = example; this.soon = setTimeout(() => example.music(true), 0); }   // two players of the example home play together while somebody looks; after this start, not in the middle of it
    Promise.all([k._readOut ? k._readOut(POSITIONS) : null, k._entConn || !k._entConnRead ? null : k._entConnRead()]).then(([p]) => { this.saved = p || {}; this.update(k._hass, true); }, () => {});
    this.update(k._hass, true);
  }
  stop() { clearTimeout(this.soon); if (this.example && !this.halted) this.example.music(false); super.stop(); }
  update(h, force) {
    if (this.halted || !h || !h.states || !this.k._scen || strypt(this, h, force)) return;
    const k = this.k; this.silent = offline(k._hassLive || h); this.now = this.silent ? { players: [], groups: [], trails: [], homeless: 0 } : musicNow(k, h, k._entPos || this.saved);
    this.arrows.showMusic(k._q === "low" ? { players: [], trails: [] } : this.now); this.write();
  }
  write() {
    const h = this.k._hass, { players: all, groups, trails, homeless } = this.now, low = this.k._q === "low", closed = !low && all.some((x) => x.strength > 0) && this.k._displayMode !== 1, said = groups.map((g) => sameText(h, g.members));
    const first = said[0] || (all.length === 1 ? tr(h, "{a} plays", { a: nameOn(h, all[0].ent) }) : all.length ? tr(h, "{n} speakers play", { n: all.length }) : this.silent ? tr(h, "Home Assistant is not responding") : tr(h, homeless ? "What plays has no place in the house." : "No speaker or TV plays now."));
    const mate = (x) => { const g = groups.find((q) => q.lead && q.members.includes(x)); return !g ? "" : g.lead === x ? tr(h, "leads the group") : tr(h, "follows {a}", { a: nameOn(h, g.lead.ent) }); };
    this.paint(icon("sound") + `<span class="ovt"><b>${esc(first)}</b>${all.length === 1 ? " · " + esc(volumeText(h, all[0])) : ""}</span>` +
      (closed ? `<span class="ovk"><button type="button" data-act="open">${esc(tr(h, "Show the waves indoors"))}</button></span>` : "") + said.slice(1).map((s) => `<p class="ovs">${esc(s)}</p>`).join("") +
      (all.length ? `<details class="ovlista"${this.unfolded ? " open" : ""}><summary>${esc(tr(h, "What plays ({n})", { n: all.length }))}</summary><ul>${all.map((x) => `<li><button type="button" class="ovpost" data-act="player" data-i="${esc(x.ent)}">${esc(nameOn(h, x.ent))}<span class="kat">${esc([volumeText(h, x), mate(x)].filter(Boolean).join(" · "))}</span></button></li>`).join("")}</ul>` +
        (low ? `<p class="ovs">${esc(tr(h, "With low picture quality there are only the words."))}</p>` : trails.length > MOST ? `<p class="ovs">${esc(tr(h, "The picture shows at most {n} trails.", { n: MOST }))}</p>` : "") + `</details>` : "") +
      (homeless ? `<p class="ovs">${esc(tr(h, "Plays without a place in the house: {n}. Connect it to a thing in the drawing, or place its symbol.", { n: homeless }))}</p>` : "") +
      `<p class="ovs ovmer">${esc(tr(h, "The waves follow the volume, not the beat."))}</p>`);
  }
  /** The box for the music, the same as when the speaker itself is tapped. */
  tap(b) {
    const k = this.k, ent = b.dataset.i; if (b.dataset.act === "open") { k.show("inomhus"); return; } if (b.dataset.act !== "player" || !this.now.players.some((x) => x.ent === ent)) return;
    if (k._control.timeTravel() || k.getAttribute("data-design") !== "2") { k._moreInfo(ent); return; }
    return import("./player-panel.js").then((m) => m.playerPanel(k).openUp(ent)).catch((e) => { console.error("sg-hus-3d: music", e); k._moreInfo(ent); });
  }
}
