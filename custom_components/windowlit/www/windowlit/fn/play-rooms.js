// "Play in more rooms": one row for each room with a tick and a volume of its own. The same sheet from the player in 3D, from Home and from the quick card; fetched when somebody opens it.
// Which speakers there are and what they can do together is worked out in speakers.js. A tick shows what Home Assistant says, not what was hoped for: until it has answered the row says that it is on its way.
//   openRooms(host, ent)   the sheet, or the one that is open already
//   openFrom(root, ent, o)  the same for a view without the 3D card: everything goes out through send.js
// host: { root, hass(), call(domain, service, entity, data) -> promise that says no by failing, options() for speakerList, lost(), gone() closes it, swipes: the page closes sheets that are pulled down itself, opened(sheet), closed() }
import { roomsNow, groupOf, wayTo, leaderOut, plays } from "./speakers.js";
import { send, mayNot } from "./send.js";
import { swipeAway, grip, rise } from "./sheet-swipe.js";
import { morph } from "./quick-morph.js";
import { icon } from "./icons.js";
import { esc } from "./text.js";
import { t, listCard, itemList, why } from "./lang.js";

export const T = { answer: 10e3, call: 20e3, music: 15e3, send: 300, hold: 2500, after: 4e3 };   // so long is waited: for a tick, for a service that never answers, for music that moves, between two volumes, before a slider follows Home Assistant again, before it is said that the music stopped
let nr = 0;

export const CSS = `
  .pr{--pr-bg:var(--d-card,var(--sg-yta-panel,var(--sg-yta-1)));--pr-text:var(--d-text,var(--sg-text));--pr-dim:var(--d-dim,var(--sg-text-2));--pr-line:var(--d-line,var(--sg-kant));--pr-edge:var(--d-edge,var(--sg-text-2));--pr-main:var(--d-main,var(--sg-aktiv));--pr-on:var(--d-main-text,var(--sg-aktiv-text));--pr-ring:var(--d-main,var(--sg-fokus));
    box-sizing:border-box;width:min(560px,calc(100vw - 32px));max-width:none;max-height:min(760px,calc(100vh - 48px));max-height:min(760px,calc(100dvh - 48px));padding:0;border:1px solid var(--pr-line);border-radius:20px;background:var(--pr-bg);color:var(--pr-text);font:inherit;font-size:var(--sg-fs,1rem);line-height:1.35;color-scheme:var(--sg-schema,inherit);overflow:hidden;overscroll-behavior:contain}
  .pr[open]{display:flex;flex-direction:column}.pr::backdrop{background:rgba(0,0,0,.6)}
  .pr *{box-sizing:border-box}.pr p,.pr h2,.pr h3,.pr ul,.pr ol{margin:0}
  .pr .top{flex:none;display:flex;align-items:center;gap:12px;padding:12px 12px 4px 16px}.pr h2{flex:1;min-width:0;font-size:1.3em;font-weight:600;overflow-wrap:break-word}.pr h2:focus{outline:none}
  .pr .in{flex:1 1 auto;min-height:0;overflow:auto;overscroll-behavior:contain;padding:0 16px calc(16px + var(--safe-area-inset-bottom,env(safe-area-inset-bottom,0px)))}
  .pr h3{padding:12px 0 4px;font-size:1em;font-weight:600}.pr small,.pr .pr-s{display:block;font-size:.9375em;font-weight:400;color:var(--pr-dim);overflow-wrap:break-word}
  .pr button{min-height:44px;min-width:44px;margin:0;padding:8px 14px;border:1px solid var(--pr-edge);border-radius:12px;background:transparent;color:inherit;font:inherit;text-align:left;cursor:pointer;overflow-wrap:break-word}
  .pr :is(button,input):focus-visible{outline:3px solid var(--pr-ring);outline-offset:2px}
  .pr .pr-x{flex:none;display:grid;place-items:center;width:44px;padding:0;border-radius:50%}
  .pr .pr-g{display:flex;flex-direction:column;gap:8px}.pr .pr-g button{width:100%;display:flex;align-items:center;gap:12px}.pr .pr-g button>span{flex:1;min-width:0}.pr .pr-g b,.pr .pr-c b{font-weight:600}
  .pr .pr-r{list-style:none;padding:0}.pr .pr-r>li{padding:4px 0;border-top:1px solid var(--pr-line)}.pr .pr-r>li:first-child{border-top:0}
  .pr button.pr-c{width:100%;display:flex;align-items:center;gap:12px;padding:4px 0;border:0;border-radius:8px}.pr .pr-c>span{flex:1;min-width:0}
  .pr .pr-c>i{flex:none;display:grid;place-items:center;width:26px;height:26px;border:2px solid var(--pr-text);border-radius:7px;color:var(--pr-on)}.pr .pr-c>i svg{width:20px;height:20px;visibility:hidden}
  .pr .pr-c[aria-checked=true]>i{background:var(--pr-main);border-color:var(--pr-main)}.pr .pr-c[aria-checked=true]>i svg{visibility:visible}.pr .pr-c[aria-checked=mixed]>i::after{content:"";grid-area:1/1;width:12px;height:3px;background:var(--pr-text)}.pr .pr-c>i svg{grid-area:1/1}
  .pr [aria-disabled=true]{cursor:default}.pr .pr-c[aria-disabled=true] b{color:var(--pr-dim)}.pr .pr-c[aria-disabled=true]>i{border-style:dashed;border-color:var(--pr-dim)}
  .pr .pr-v{display:flex;flex-wrap:wrap;align-items:center;gap:0 12px;padding-left:38px}.pr .pr-v input{flex:1 1 8rem;min-width:0;height:44px;margin:0;accent-color:var(--pr-main);cursor:pointer}.pr .pr-v output{flex:none;min-width:3.5em;text-align:right;font-variant-numeric:tabular-nums}
  .pr .pr-n{padding:8px 0 0 38px}.pr .pr-f{padding-top:12px;border-top:1px solid var(--pr-line)}.pr .pr-f:empty{display:none}.pr .pr-f ol{padding:8px 0 0 1.4em}.pr .pr-f li{padding:3px 0}
  .pr button.pr-m{background:var(--pr-main);border-color:var(--pr-main);color:var(--pr-on);font-weight:600;width:100%;text-align:center}.pr button.pr-m+.pr-s{padding-top:6px}
  .pr .pr-t{flex:none;padding:10px 16px;border-top:1px solid var(--pr-line);font-weight:500;overflow-wrap:anywhere}.pr .pr-t:empty{display:none}.pr .pr-t.bad{border-top:3px solid currentColor}
  @media (max-width:640px){.pr{width:100%;max-width:100%;max-height:calc(100% - max(48px,var(--safe-area-inset-top,env(safe-area-inset-top,0px)) + 16px));margin:auto 0 0;border-width:1px 0 0;border-radius:20px 20px 0 0}${rise(".pr[open]")}}
  ${grip(".pr", "var(--pr-dim)")}
`;

const clamp = (x) => Math.max(0, Math.min(100, Math.round(x)));

export class PlayRooms {
  constructor(host, ent) { this.host = host; this.at = ent; this.pending = new Map(); this.bad = new Map(); this.held = new Map(); this.out = new Map(); this.pick = null; this.moving = null; this.msg = null; this.html = {}; this.chain = Promise.resolve(); this.n = ++nr; }
  get open() { return !!(this.d && this.d.open); }
  get h() { return this.host.hass(); }
  t(s, v) { return t(this.h, s, v); }

  show() {
    if (this.open) return this; const d = (this.d = document.createElement("dialog")); d.className = "pr"; d.setAttribute("aria-labelledby", `pr-h${this.n}`);
    d.innerHTML = `<style>${CSS}</style><div class="top"><h2 id="pr-h${this.n}" tabindex="-1">${esc(this.t("Play in more rooms"))}</h2><button type="button" class="pr-x" data-p="close" aria-label="${esc(this.t("Close"))}">${icon("x")}</button></div><div class="in"><p class="pr-s pr-w"></p><div class="pr-gs"></div><div class="pr-rs"></div><div class="pr-f"></div></div><div class="pr-t" role="status"></div>`;
    this.$ = (s) => d.querySelector(s);
    d.addEventListener("click", (ev) => { if (ev.target === d) return d.close(); const b = ev.target.closest("button"); ev.stopPropagation(); if (b) this.act(b.dataset.p, b.dataset.i); });
    d.addEventListener("keydown", (ev) => ev.stopPropagation());   // the keys of the view behind are not for this sheet
    d.addEventListener("input", (ev) => { if (ev.target.dataset.v) this.slide(ev.target.dataset.v, Number(ev.target.value)); }); d.addEventListener("change", (ev) => { if (ev.target.dataset.v) { this.slide(ev.target.dataset.v, Number(ev.target.value)); this.flush(); } });
    d.addEventListener("close", () => { if (this.gone) return; this.gone = true; this.flush(); clearTimeout(this.holdT); d.remove(); if (this.host.closed) this.host.closed(); const f = this.from; if (f && f.isConnected && f.focus) f.focus({ preventScroll: true }); });
    if (!this.host.swipes) swipeAway(d, { box: () => d, shut: () => d.close(), head: ".top" });
    const root = this.host.root, top = root.getRootNode ? root.getRootNode() : document; this.from = top.activeElement || null; root.appendChild(d); this.update(); d.showModal(); this.$("h2").focus({ preventScroll: true }); if (this.host.opened) this.host.opened(this);
    d.dispatchEvent(new CustomEvent("windowlit-sheet", { bubbles: true, composed: true }));   // Back closes it
    return this;
  }
  close() { if (this.open) this.d.close(); }

  tell(text, bad = false) { this.msg = text ? { text, bad } : null; if (!this.gone) this.draw(); }

  // ---------- what Home Assistant says ----------
  update() {
    if (!this.d || this.gone) return; if (this.host.gone && this.host.gone()) return this.close();
    const h = this.h, n = h && h.states ? roomsNow(h, this.at, this.host.options ? this.host.options() : {}) : null; if (!n) return this.close(); this.now = n;
    for (const [id, p] of this.pending) { const r = n.rows.find((x) => x.id === id); if (r && r.on === p.want) { this.pending.delete(id); clearTimeout(p.timer); this.msg = { text: this.t(p.want ? "{a} plays along" : "{a} no longer plays along", { a: r.name }) }; p.done(true); } }
    if (this.moving && this.moving.met(h)) { const m = this.moving; this.moving = null; clearTimeout(m.timer); this.at = m.to; this.pick = null; this.msg = { text: this.t("Plays in {a}", { a: m.name }) }; m.done(true); return this.update(); }
    this.draw();
  }

  // ---------- the picture ----------
  put(sel, html) { if (this.html[sel] === html) return; this.html[sel] = html; morph(this.$(sel), html); for (const x of this.$(sel).querySelectorAll("input")) if (x.value !== x.getAttribute("value")) x.value = x.getAttribute("value"); }
  /** The rooms that are chosen: in "ready" what somebody has ticked here, otherwise those that play together. */
  chosen() { return this.pick || new Set(this.now.rows.filter((r) => r.on).map((r) => r.id)); }
  level(r) { const x = this.held.get(r.id); return x === undefined ? r.vol.level : x; }
  /** Those that the volume for all moves. A ready group whose speakers are not known has one volume. */
  loud() { const n = this.now, g = n.active; if (g && !g.ids) { const e = g.ents.find((x) => typeof (this.h.states[x].attributes || {}).volume_level === "number"); return e ? [{ id: g.id, name: g.name, vol: { ent: e, level: Math.round(this.h.states[e].attributes.volume_level * 100) } }] : []; } return n.rows.filter((r) => r.on && r.vol); }
  slider(id, level, label, muted) { const text = muted ? this.t("muted, {n} percent", { n: level }) : this.t("{n} percent", { n: level }); return `<div class="pr-v"><input type="range" min="0" max="100" step="1" value="${level}" data-v="${esc(id)}" aria-label="${esc(label)}" aria-valuetext="${esc(text)}"${this.host.lost && this.host.lost() ? " disabled" : ""}><output aria-hidden="true">${muted ? esc(this.t("Muted")) : `${level} %`}</output></div>`; }

  draw() {
    if (!this.d || this.gone || !this.now) return; const h = this.h, n = this.now, lost = !!(this.host.lost && this.host.lost()), ready = n.mode === "ready", set = this.chosen(), title = this.playing();
    this.put(".pr-w", esc(lost ? this.t("No connection to Home Assistant") : title ? this.t("Playing now: {a}", { a: title }) : n.plays ? this.t("Playing") : this.t(ready ? "Nothing is playing now." : "Nothing is playing now. The rooms you tick play the same when the music starts.")) + (n.foreign ? " " + esc(this.t("The music does not come from Music Assistant. Rooms that are added may stay silent.")) : ""));
    this.put(".pr-gs", n.groups.length ? `<h3 id="pr-g${this.n}">${esc(this.t("Ready groups"))}</h3><div class="pr-g" role="group" aria-labelledby="pr-g${this.n}">${n.groups.map((g) => this.groupHtml(g, lost)).join("")}</div>` : "");
    const free = n.rows.filter((r) => !r.why), on = free.filter((r) => set.has(r.id)).length, all = free.length > 1 ? `<button type="button" class="pr-c" role="checkbox" data-p="all" aria-checked="${on === free.length ? "true" : on > 1 ? "mixed" : "false"}"${lost ? ' aria-disabled="true"' : ""}><i>${icon("tick")}</i><span><b>${esc(this.t("Everywhere"))}</b></span></button>` : "", loud = this.loud(), master = loud.length > 1 || (loud.length && n.active && !n.active.ids) ? this.slider("*", Math.max(...loud.map((r) => this.level(r))), this.t("Volume, all rooms")) + `<p class="pr-s pr-n" style="padding-top:0">${esc(this.t(loud.length > 1 ? "Volume for all rooms. The difference between them stays." : "Volume for the whole group."))}</p>` : "";
    this.put(".pr-rs", `<h3 id="pr-r${this.n}">${esc(this.t("Rooms"))}</h3><ul class="pr-r" aria-labelledby="pr-r${this.n}">${all || master ? `<li>${all}${master}</li>` : ""}${n.rows.map((r, i) => this.rowHtml(r, i, set, lost)).join("")}</ul>`);
    this.put(".pr-f", ready ? this.readyHtml(set, lost) : n.rows.length < 2 && !n.groups.length ? `<p>${esc(this.t("There is only one speaker in the home."))}</p>` : n.mode === "alone" ? `<p>${esc(this.t("{a} plays only by itself.", { a: (n.rows.find((r) => r.id === n.me) || { name: "" }).name }))}</p>` : "");
    const s = this.$(".pr-t"), text = this.msg ? this.msg.text : ""; if (s.textContent !== text) s.textContent = text; s.className = "pr-t" + (this.msg && this.msg.bad ? " bad" : "");
  }
  playing() { const h = this.h, n = this.now, l = [this.at, ...((n.active && n.active.ents) || []), ...((n.rows.find((r) => r.id === (n.lead || n.me)) || { ents: [] }).ents)], e = l.find((x) => plays(h, x) && (h.states[x].attributes || {}).media_title); return e ? String(h.states[e].attributes.media_title) : ""; }
  leadText(r) {
    const n = this.now; if (n.mode !== "join" || !r.lead || n.rows.filter((x) => x.on).length < 2) return ""; if (!n.plays) return this.t("Leads the group");
    return this.t({ on: "Leads the group. Without it the others play on.", new: "Leads the group. Without it the others play on, but with a Music Assistant older than 2.10 the music stops in them.", stop: "Leads the group. If it is taken out, the music stops in the others and goes on only here.", maybe: "Leads the group. Without it the music may stop in the others." }[leaderOut(n.platform)]);
  }
  rowHtml(r, i, set, lost) {
    const p = this.pending.get(r.id), ready = this.now.mode === "ready", gray = !!r.why, name = r.own && r.own.toLowerCase() !== r.name.toLowerCase() ? r.own : "", id = `pr-${this.n}-${i}`;
    const said = [p ? this.t(p.want ? "On its way …" : "Being taken out …") : "", this.bad.get(r.id) || "", gray ? this.t(...r.why) : "", this.leadText(r), !p && !gray && !r.on && r.busy && !ready ? this.t("Plays something else now. That stops.") : "", ready && r.on && this.now.active ? this.t("Plays now") : "", name].filter(Boolean);
    return `<li><button type="button" class="pr-c" role="checkbox" data-p="room" data-i="${esc(r.id)}" aria-checked="${ready ? set.has(r.id) : r.on}"${said.length ? ` aria-describedby="${id}"` : ""}${gray || lost ? ' aria-disabled="true"' : ""}${p ? ' aria-busy="true"' : ""}><i>${icon("tick")}</i><span><b>${esc(r.name)}</b>${said.length ? `<small id="${id}">${said.map(esc).join("<br>")}</small>` : ""}</span></button>${r.vol && (r.on || !gray) ? this.slider(r.id, this.level(r), this.t("Volume, {a}", { a: r.name }), r.vol.muted) : ""}</li>`;
  }
  source() { const n = this.now, me = n.rows.find((r) => r.id === n.me), g = n.active; return { id: g ? g.id : n.me, ents: g ? g.ents : me ? me.ents : [this.at] }; }
  /** What happens to the music, said before the press. */
  wayText(w, name) { return { moves: () => this.t("The music goes on there."), over: () => this.t("The music starts over from the beginning."), resume: () => this.t("Goes on with what was paused there."), none: () => this.t("Nothing is playing now."), app: () => (w.app ? this.t("{a} has to send the music there: choose {b} in the app.", { a: w.app, b: name }) : this.t("The app that plays has to send the music there: choose {b} in it.", { b: name })) }[w.how](); }
  timeText(g) { return g.time === true ? "" : this.t(g.time === false ? "The speakers do not play in time with each other." : "The speakers may not play in time with each other."); }
  groupHtml(g, lost) {
    const n = this.now, here = !!n.active && n.active.id === g.id && n.active.on, m = this.moving && this.moving.id === g.id, who = g.ids ? itemList(this.h, g.ids.map((id) => n.rows.find((r) => r.id === id)).filter(Boolean).map((r) => r.name)) : this.t("Home Assistant does not say which speakers are in it.");
    const say = [who, this.timeText(g), here ? this.t("Plays now") : m ? this.t("On its way …") : this.wayText(wayTo(this.h, this.source().ents, g.ents), g.name)].filter(Boolean);
    return `<button type="button" data-p="group" data-i="${esc(g.id)}" aria-pressed="${here}"${m ? ' aria-busy="true"' : ""}${lost ? ' aria-disabled="true"' : ""}>${icon(here ? "tick" : "sound")}<span><b>${esc(g.name)}</b>${say.map((x) => `<small>${esc(x)}</small>`).join("")}</span></button>`;
  }
  /** Google Cast: what the ticked rooms lead to. */
  goal(set = this.chosen()) {
    const n = this.now, ids = [...set]; if (!ids.length) return null; const g = ids.length > 1 ? groupOf(n, ids) : null, r = ids.length === 1 ? n.rows.find((x) => x.id === ids[0]) : null;
    return g ? { id: g.id, ents: g.ents, ids: g.ids, name: g.name, time: g.time } : r ? { id: r.id, ents: r.ents, ids: [r.id], name: r.name, time: true } : null;
  }
  readyHtml(set, lost) {
    const n = this.now, rows = n.rows.filter((r) => set.has(r.id)), on = n.rows.filter((r) => r.on), same = rows.length === on.length && rows.every((r) => r.on); if (!rows.length) return `<p>${esc(this.t("Tick the rooms where the music should play."))}</p>`;
    if (same) return n.rows.filter((r) => !r.why).length > 1 ? `<p>${esc(this.t("Tick the rooms where the music should play."))}</p>` : `<p>${esc(this.t("There is only one speaker in the home."))}</p>`;
    const g = this.goal(set), names = itemList(this.h, rows.map((r) => r.name));
    if (g) { const w = wayTo(this.h, this.source().ents, g.ents), m = this.moving; return `<button type="button" class="pr-m" data-p="go"${m ? ' aria-busy="true"' : ""}${lost ? ' aria-disabled="true"' : ""}>${esc(m ? this.t("On its way …") : this.t("Play in {a}", { a: names }))}</button>${[rows.length > 1 ? this.t("Uses the group {a}.", { a: g.name }) : "", this.timeText(g), this.wayText(w, g.name)].filter(Boolean).map((x) => `<p class="pr-s">${esc(x)}</p>`).join("")}`; }
    const dark = n.groups.filter((x) => !x.ids).map((x) => x.name), cast = rows.every((r) => r.cast), out = [`<p>${esc(this.t("There is no ready group with {a}.", { a: names }))}</p>`];
    if (dark.length) out.push(`<p class="pr-s">${esc(this.t("Home Assistant does not say which speakers are in {a}. If it is these, press it above.", { a: listCard(this.h, dark) }))}</p>`);
    if (!cast) { out.push(`<p class="pr-s">${esc(this.t("Make one in the app where the speakers are set up. Then it is shown here."))}</p>`); return out.join(""); }
    const own = rows.map((r) => r.own || r.name);
    out.push(`<p class="pr-s">${esc(this.t("Google Cast speakers play in time only in a group from the Google Home app. This is how it is made:"))}</p><ol>${[this.t("Open the Google Home app on a phone or tablet."), this.t("Tap Add and then Speaker group."), this.t("Choose {a}, and tap Next.", { a: itemList(this.h, own) }), this.t("Give the group a name, for example {a}, and tap Save.", { a: names }), this.t("The group is then shown here by itself, usually within a minute.")].map((x) => `<li>${esc(x)}</li>`).join("")}</ol>`);
    return out.join("");
  }

  // ---------- what a press does ----------
  act(what, id) {
    if (what === "close") return this.close(); if (this.host.lost && this.host.lost()) return this.tell(this.t("No connection to Home Assistant"), true);
    this.update(); const n = this.now; if (this.gone || !what) return;
    if (what === "group") { const g = n.groups.find((x) => x.id === id); return g && this.go({ ...g }); }
    if (what === "go") { const g = this.goal(); return g && this.go(g); }
    if (what === "all") return this.everywhere(); if (what === "room") return this.room(n.rows.find((r) => r.id === id));
  }
  room(r) {
    const n = this.now; if (!r) return; if (r.why && !r.on) return this.tell(`${r.name}: ${this.t(...r.why)}`, true);
    if (n.mode === "ready") { if (this.moving) return; const s = new Set(this.chosen()); if (s.has(r.id)) s.delete(r.id); else s.add(r.id); this.pick = s; this.msg = null; return this.draw(); }
    if (this.pending.has(r.id)) return; if (n.mode === "alone") return this.tell(this.t("{a} plays only by itself.", { a: r.name }));
    if (!r.on) return this.join([r]);
    if (n.rows.filter((x) => x.on && !this.pending.has(x.id)).length < 2) return this.tell(this.t("Only {a} is left. Press Pause to stop the music.", { a: r.name }));
    return this.leave([r]);
  }
  everywhere() {
    const n = this.now, free = n.rows.filter((r) => !r.why);
    if (n.mode === "ready") { if (this.moving) return; const s = this.chosen(), full = free.every((r) => s.has(r.id)); this.pick = new Set(full ? [n.rows.some((r) => r.id === n.me) ? n.me : free[0].id] : free.map((r) => r.id)); this.msg = null; return this.draw(); }
    const off = free.filter((r) => !r.on && !this.pending.has(r.id)); if (off.length) return this.join(off); if (this.pending.size) return;
    const stay = n.lead || n.me; return this.leave(n.rows.filter((r) => r.on && r.id !== stay));   // the one that leads keeps the music
  }
  /** One at a time and each by itself, so that a speaker that says no does not take the others with it. */
  join(rows) {
    const n = this.now, busy = !n.plays && rows.find((r) => r.busy); let list = rows;
    if (busy) { list = [...n.rows.filter((r) => r.on), ...rows.filter((r) => r !== busy)]; this.at = busy.ent; }   // the music stays where it plays: then the quiet ones are added to that room
    return Promise.all(list.map((r) => this.ask(r, true, () => { const x = roomsNow(this.h, this.at, this.host.options ? this.host.options() : {}); return ["media_player", "join", (x || n).ent, { group_members: [r.ent] }]; })));
  }
  leave(rows) {
    const n = this.now, out = new Set(rows.map((r) => r.id)), rest = n.rows.filter((r) => r.on && !out.has(r.id)), here = n.rows.find((r) => r.ents.includes(this.at)), sounded = n.plays;
    if (here && out.has(here.id) && rest.length) this.at = (rest.find((r) => r.lead) || rest[0]).ent;   // the sheet follows the music, not the room that was taken out
    const led = rows.some((r) => r.lead);
    return Promise.all(rows.map((r) => this.ask(r, false, () => ["media_player", "unjoin", r.ent, {}]))).then((l) => { if (led && sounded && l.every(Boolean)) setTimeout(() => { if (this.gone) return; this.update(); if (!this.now || this.now.plays) return; const r = rows.find((x) => x.lead), on = r && r.ents.some((e) => plays(this.h, e)); if (on) this.at = r.ent; this.tell(on ? this.t("The music stopped in the others. It goes on in {a}.", { a: r.name }) : this.t("The music stopped in the others."), true); this.update(); }, T.after); return l; });
  }
  /** Sends one tick, and waits until Home Assistant shows it. Gives true when it did. */
  ask(r, want, what) {
    let done; const met = new Promise((ok) => { done = ok; }), p = { want, done }; this.pending.set(r.id, p); this.bad.delete(r.id); this.msg = null;
    const fail = (text) => { if (this.pending.get(r.id) !== p) return; this.pending.delete(r.id); clearTimeout(p.timer); done(false); if (this.gone) return; this.bad.set(r.id, text); this.msg = { text: this.now.plays && this.now.rows.some((x) => x.on && x.id !== r.id) ? `${r.name}: ${text} ${this.t("The others play on.")}` : `${r.name}: ${text}`, bad: true }; this.update(); };
    this.chain = this.chain.then(async () => {
      const c = what(); let late; const slow = new Promise((ok) => { late = setTimeout(ok, T.call); });
      try { await Promise.race([this.host.call(...c), slow]); } catch (e) { return fail(this.t(want ? "Could not join: {m}." : "Could not be taken out: {m}.", { m: why(e) })); } finally { clearTimeout(late); }
      if (this.pending.get(r.id) === p) { p.timer = setTimeout(() => fail(this.t(want ? "Did not join. It did not answer in time." : "Is still in the group. It did not answer in time.")), T.answer); this.update(); }
    });
    this.draw(); return met;
  }
  /** Moves the music to a group or a room that is ready. */
  async go(goal) {
    if (this.moving) return; const h = this.h, src = this.source(), n = this.now; if (goal.id === src.id && goal.ents.some((e) => plays(h, e))) return this.tell(this.t("Plays in {a}", { a: goal.name }));
    const w = wayTo(h, src.ents, goal.ents); if (!w.call) return this.tell(w.how === "none" ? this.t("Nothing is playing now. Start the music and choose {a} there.", { a: goal.name }) : this.wayText(w, goal.name));
    const before = new Map(goal.ents.map((e) => [e, h.states[e]])), quiet = w.how === "moves" && !src.ents.some((e) => plays(h, e)); let done; const met = new Promise((ok) => { done = ok; });
    const m = (this.moving = { id: goal.id, to: w.to, name: goal.name, done, met: () => false }); this.msg = null;
    const fail = (text) => { if (this.moving !== m) return; this.moving = null; clearTimeout(m.timer); done(false); this.tell(text, true); }; this.draw();
    let late; const slow = new Promise((ok) => { late = setTimeout(ok, T.call); });
    try { await Promise.race([this.host.call(...w.call), slow]); } catch (e) { clearTimeout(late); return fail(this.t("The music could not be moved to {a}: {m}.", { a: goal.name, m: why(e) })); } clearTimeout(late); if (this.moving !== m) return;
    m.met = (x) => goal.ents.some((e) => x.states[e] !== before.get(e) && (plays(x, e) || (quiet && (x.states[e] || {}).state === "paused"))); m.timer = setTimeout(() => fail(this.t("{a} did not start. The music is where it was, or has stopped.", { a: goal.name })), T.music); this.update();
    if ((await met) && w.how === "over" && goal.ids && !goal.ids.includes(src.id) && !(n.active && !n.active.ids)) { const e = src.ents.find((x) => plays(this.h, x)); if (e) this.host.call("media_player", "media_stop", e, {}).catch(() => {}); }   // it was started over there, and must not go on here as well
  }

  // ---------- volume ----------
  slide(id, pct) {
    const loud = this.loud(); if (id === "*") {
      const fits = this.mix && this.mix.size === loud.length && loud.every((r) => this.mix.has(r.id) && Math.abs(clamp(this.mix.get(r.id)) - this.level(r)) <= 2); if (!fits) this.mix = new Map(loud.map((r) => [r.id, this.level(r)]));   // kept below zero too: turned up again the rooms are as different as before
      const d = pct - Math.max(...this.mix.values()); for (const r of loud) { const v = this.mix.get(r.id) + d; this.mix.set(r.id, v); this.set(r, clamp(v)); }
    } else { const r = this.now.rows.find((x) => x.id === id); if (r && r.vol) this.set(r, clamp(pct)); }
    clearTimeout(this.holdT); this.holdT = setTimeout(() => { this.held.clear(); this.update(); }, T.hold); this.draw();
  }
  set(r, v) { if (this.level(r) === v && !this.out.has(r.id)) return; this.held.set(r.id, v); this.out.set(r.id, { r, v }); if (!this.sendT) this.sendT = setTimeout(() => this.flush(), T.send); }
  flush() {
    clearTimeout(this.sendT); this.sendT = 0; const l = [...this.out.values()]; this.out.clear();
    for (const { r, v } of l) Promise.resolve(this.host.call("media_player", "volume_set", r.vol.ent, { volume_level: v / 100 })).catch((e) => { this.held.delete(r.id); this.mix = null; if (!this.gone) { this.tell(this.t("The volume in {a} could not be changed: {m}.", { a: r.name, m: why(e) }), true); this.update(); } });
  }
}

const opened = new WeakMap();
/** The sheet for the speaker that was pressed. One at a time in each view. */
export function openRooms(host, ent) { const was = opened.get(host.root); if (was && was.open) return was; const s = new PlayRooms(host, ent); opened.set(host.root, s); return s.show(); }

/** For Home and the quick card. Says no before anything is opened on a screen that may not control the speaker: only shows, a child's, guest and babysitter mode as in send.js.
    o: { hass(), rules() for send.js, lost(), opened(sheet), closed(), swipes, no(text) } */
export async function openFrom(root, ent, o) {
  const no = await mayNot(o.hass(), [ent], o.rules()); if (no) { o.no(no); return null; }
  return openRooms({ root, swipes: o.swipes, hass: o.hass, lost: o.lost, opened: o.opened, closed: o.closed, call: (d, s, e, data) => Promise.resolve(send(o.hass(), d, s, { entity_id: e, ...data }, undefined, o.rules())) }, ent);
}
