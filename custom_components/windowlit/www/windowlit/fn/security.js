




import { privateView } from "./private-view.js";
import { esc } from "./text.js";
import { say } from "./lang.js";
import { sinceTxt } from "./summary.js";
import { sinceWhen } from "./last-move.js";
import { notHouse } from "./house-openings.js";
import { styleEl, axes } from "../overview.js";
import { offline } from "./control.js";
import { camera, customCameras, TYPE_NAME, TYPE_ORDER } from "./camera-data.js";
import { canSe } from "./camera-live.js";
import { itemsName } from "./item-names.js";

const READ = { locked: "Locked", unlocked: "Unlocked", open: "Open", jammed: "Jammed", locking: "Locking …", unlocking: "Unlocking …", unavailable: "Not responding", unknown: "Unknown state" };
const GATE = { open: "Open", closed: "Closed", opening: "Opening …", closing: "Closing …", unavailable: "Not responding", unknown: "Unknown state" };
const DEAD_ONES = ["unavailable", "unknown"];

const CSS = `
  .sgsak{display:flex;flex-direction:column;gap:14px;padding-top:6px}
  .sgsak .sgk-sam{margin:0;font-weight:650;color:var(--sg-text)}
  .sgsak .sgk-sam[data-niva=ser]{color:var(--sg-varning)}
  .sgsak svg.sgk-plan{box-sizing:border-box;display:block;width:100%;height:auto;max-height:52vh;border-radius:var(--sg-r);background:var(--sg-yta-2,var(--sg-yta-rad));border:1px solid var(--sg-kant-svag)}
  .sgsak .sgk-rum{fill:var(--sg-kontroll);stroke:var(--sg-kant);stroke-width:.06}
  .sgsak .sgk-kon{fill:var(--sg-text-3);opacity:.14}
  .sgsak .sgk-kon.ser{fill:var(--sg-varning);opacity:.32}
  .sgsak .sgk-lin{stroke:var(--sg-varning);stroke-width:.32;stroke-linecap:round}
  .sgsak .sgk-kam{fill:var(--sg-yta-panel);stroke:var(--sg-text-2);stroke-width:.14}
  .sgsak .sgk-kam.ser{fill:var(--sg-varning);stroke:var(--sg-text)}
  .sgsak .sgk-kam.dod{stroke-dasharray:.25 .2}
  .sgsak .sgk-opp{fill:var(--sg-yta-panel);stroke:var(--sg-text-2);stroke-width:.1}
  .sgsak .sgk-opp.oppen{fill:var(--sg-fara-kant);stroke:var(--sg-text)}
  .sgsak .sgk-norr{stroke:var(--sg-text);stroke-width:.16;fill:var(--sg-text);stroke-linejoin:round}
  .sgsak text{font:600 .9px system-ui,sans-serif;fill:var(--sg-text);paint-order:stroke;stroke:var(--sg-yta-2,var(--sg-yta-rad));stroke-width:.22}
  .sgsak h3{margin:6px 0 0;font-size:var(--sg-fs);color:var(--sg-text-2)}
  .sgsak ul{list-style:none;margin:0;padding:0;display:flex;flex-direction:column}
  .sgsak li{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:4px 10px;min-height:44px;padding:6px 0;border-top:1px solid var(--sg-linje)}
  .sgsak .sgk-n{font-weight:600;color:var(--sg-text)}
  .sgsak .sgk-l{color:var(--sg-text-2);font-size:calc(var(--sg-fs) * .94)}
  .sgsak .sgk-l b{color:var(--sg-text)}
  .sgsak li[data-niva=ser] .sgk-l b{color:var(--sg-varning)}
  .sgsak button{min-height:44px;min-width:44px;padding:0 14px;border-radius:var(--sg-r);color:var(--sg-text);background:var(--sg-kontroll);border:1px solid var(--sg-kant);cursor:pointer;font:inherit}
  .sgsak button:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px}
  .sgsak .sgk-not{margin:0;color:var(--sg-text-2);font-size:calc(var(--sg-fs) * .92)}
`;

const ms = (s) => (s && s.last_changed ? Date.parse(s.last_changed) : 0);

/* Who used a lock, from Home Assistant's logbook, for locks that do not say it themselves. Home Assistant ties a change to an action only when
   the new state comes within 5 seconds, so what is said here is certain or not said at all. rows: logbook/get_events for the lock. */
const ONWAY = { locked: "locking", unlocked: "unlocking", open: "opening" }, ACTION = { locked: ["lock"], unlocked: ["unlock", "open"], open: ["open"] };
export function causeOf(rows, ent, state, t) {
  const list = (rows || []).filter((r) => r.entity_id === ent && r.state).sort((a, b) => a.when - b.when), at = (r) => r.when * 1000;
  const i = list.findIndex((r) => r.state === state && Math.abs(at(r) - t) < 1500); if (i < 0) return null;
  const read = (r) => {
    if (r.context_event_type === "automation_triggered") return r.context_name ? { type: "automation", name: r.context_name } : null;
    if (r.context_event_type === "script_started") return r.context_name ? { type: "script", name: r.context_name } : null;
    return r.context_user_id && r.context_event_type === "call_service" && r.context_domain === "lock" && (ACTION[state] || []).includes(r.context_service) ? { type: "user", id: r.context_user_id } : null;
  };
  const before = list[i - 1], moved = before && before.state === ONWAY[state] && at(list[i]) - at(before) < 60e3, from = moved ? i - 1 : i;
  const c = read(list[i]) || (moved ? read(before) : null); if (!c) return null;   // the motor may take longer than 5 seconds
  const same = JSON.stringify(c), other = list[from - 1];   // turned by hand just after an action: the change would carry the name of the action before it
  return other && at(list[from]) - at(other) < 10e3 && JSON.stringify(read(other)) === same ? null : c;
}

export class Security {
  constructor(k) { this.k = k; this.html_ = ""; this.causes = new Map(); }
  active() { const v = this.k._sheet && this.k._sheet.v; return !!v && v.id === "sakerhet"; }

  async openUp() {
    const k = this.k;
    if (!this.st) { this.st = styleEl(CSS); k.shadowRoot.appendChild(this.st); }
    this.html_ = this.html();
    await k._sheet.openUp({ id: "sakerhet", title: "Security overview", changes: "Cameras, doors and locks",
      draw: (el) => { el.innerHTML = this.html_; this.connect(el); },
      close: () => { this.html_ = ""; if (this.pictures) this.pictures.stop(); } });
    await this.showPictures();
  }

  // Pictures beside the doors: administrators only, never in Time travel or while guests or a babysitter are there. Others never load the module.
  seesPictures() { const k = this.k; return privateView(k) && k._timeT == null && !!k.isAdmin && k.isAdmin() && !k._childMode(); }
  async showPictures() {
    if (!this.pictures) {
      if (!this.active() || !this.seesPictures()) return;
      try { const m = await import("./door-picture.js"); if (!this.pictures) { this.k.shadowRoot.appendChild(styleEl(m.CSS)); this.pictures = new m.DoorPictures(this.k, () => this.active(), () => this.doorList || []); } } catch (e) { return console.error("sg-hus-3d: door pictures", e); }
    }
    this.pictures.paint(this.active() && this.k._sheet.surface && this.k._sheet.surface.querySelector(".sgark-inre .sgsak"));
  }
  /** Which part of the house a lock or a gate is on: chosen by somebody, or the only door sensor in the same device. Never guessed from names. */
  doorOf(ent) {
    const k = this.k, d = k._data || {}, E = d.entityList || {}, reg = (k._hass && k._hass.entities) || {}, dev = (reg[ent] || {}).device_id;
    const own = (E.garageDoor || {})[ent] || (E.read === ent && E.read_object) || (k._entConn || {})[ent]; if (own) return [own];
    const same = dev ? (d.openings || []).filter((o) => o.door && (reg[o.ent] || {}).device_id === dev) : []; return same.length === 1 ? same[0].object || [] : [];
  }

  /** " · changed by the automation Night", or "" while it is not known. */
  who(l) {
    const k = this.k, h = k._hassLive || k._hass, S = h.states; if (k._timeT != null || !l.t || !ACTION[l.state] || typeof h.callWS !== "function") return "";
    const id = `${l.ent}|${l.state}|${l.t}`; let x = this.causes.get(id); if (!x) this.causes.set(id, (x = { tries: 0, until: 0 }));
    if (!x.done && Date.now() >= x.until) { x.until = Infinity; this.askWho(h, l, x); }
    const c = x.cause; if (!c) return "";
    if (c.type !== "user") return ` · ${say(c.type === "script" ? "changed by the script {a}" : "changed by the automation {a}", { a: c.name })}`;
    const p = Object.keys(S).filter((e) => e.startsWith("person.") && (S[e].attributes || {}).user_id === c.id && k.profileAllows(e));
    return p.length === 1 ? ` · ${say("changed from Home Assistant, signed in as {a}", { a: k._name(p[0]) })}` : "";
  }
  async askWho(h, l, x) {
    try {
      const rows = await h.callWS({ type: "logbook/get_events", start_time: new Date(l.t - 70e3).toISOString(), end_time: new Date(l.t + 5e3).toISOString(), entity_ids: [l.ent] });
      x.cause = causeOf(rows, l.ent, l.state, l.t); x.done = !!x.cause || Date.now() - l.t > 60e3 || ++x.tries > 3;
      x.until = Date.now() + 7e3; if (!x.done) setTimeout(() => this.update(), 7100);   // the recorder writes a few seconds later
      if (x.cause) this.update();
    } catch (e) { x.until = Date.now() + 5 * 60e3; }   // no logbook, or no answer: nothing is claimed
  }


  modeKey() {
    const k = this.k, h = k._hass, S = (h && h.states) || {}, now = Date.now();
    const again = (this.again ||= () => this.update()), moved = (id) => (DEAD_ONES.includes(S[id].state) ? ms(S[id]) : sinceWhen(h, id, again, now));
    const cctv = customCameras(k._hassLive || h, k._config?.camera).map((c0) => {
      const c = camera(k, c0.id), finns = [c.image, ...Object.values(c.sensors)].filter((e) => S[e]);
      const responding = finns.some((e) => !DEAD_ONES.includes(S[e].state));
      const activeOnes = TYPE_ORDER.filter((t) => c.sensors[t] && S[c.sensors[t]] && S[c.sensors[t]].state === "on");
      let latest = null;
      for (const t of TYPE_ORDER) { const s = S[c.sensors[t]]; if (s && s.state === "off" && ms(s) && (!latest || ms(s) > latest.t + 60e3)) latest = { type: t, t: ms(s) }; }
      const ser = activeOnes.filter((t) => t !== "motion" || activeOnes.length === 1);
      return { c, responding, ser, latest };
    });
    const opening = [];
    for (const o of (k._data && k._data.openings) || []) {
      const s = S[o.ent]; if (!s) continue;
      const p = ((k._opening || []).find((x) => x.ent === o.ent) || {}).pivot;
      opening.push({ ent: o.ent, nameLabel: itemsName(k._name(o.ent)), door: !!o.door, names: o.door ? o.object || [] : [], state: s.state, open: s.state === "on", dead: DEAD_ONES.includes(s.state), t: moved(o.ent), xz: p && p.position ? [p.position.x, p.position.z] : null });
    }
    const read = [], gates = [];
    for (const [ent, s] of Object.entries(S)) {
      if (!k.profileAllows(ent)) continue;
      if (ent.startsWith("lock.")) read.push({ ent, nameLabel: k._name(ent), state: s.state, names: this.doorOf(ent), of: s.attributes && s.attributes.changed_by, t: moved(ent) });
      else if (ent.startsWith("cover.") && ["garage", "gate", "door"].includes(s.attributes && s.attributes.device_class)) gates.push({ ent, nameLabel: k._name(ent), state: s.state, names: this.doorOf(ent), t: moved(ent) });
    }
    const other = notHouse(h); for (const x of [...opening, ...read, ...gates]) x.other = other.has(x.ent);   // the lock of the car is listed, but it is not the house that is unlocked
    return { cctv, opening, read, gates, now };
  }

  plan(L) {
    const room = (this.k._data && this.k._data.room) || [];
    const pts = [];
    for (const r of room) pts.push([r.box[0], r.box[1]], [r.box[2], r.box[3]]);
    for (const x of L.cctv) pts.push(x.c.modeKey);
    if (!pts.length) return "";
    const P = 2.2, x0 = Math.min(...pts.map((p) => p[0])) - P, x1 = Math.max(...pts.map((p) => p[0])) + P;
    const z0 = Math.min(...pts.map((p) => p[1])) - P, z1 = Math.max(...pts.map((p) => p[1])) + P;
    const f = (v) => +v.toFixed(2), out = [];
    for (const r of room) out.push(`<rect class="sgk-rum" x="${f(r.box[0])}" y="${f(r.box[1])}" width="${f(r.box[2] - r.box[0])}" height="${f(r.box[3] - r.box[1])}"/>`);
    for (const x of L.cctv) {
      const c = x.c, [cx, cz] = c.modeKey, a = Math.atan2(c.goal[1] - cz, c.goal[0] - cx), v = ((c.fov || 90) * Math.PI) / 360, r = Math.min(c.range || 7, 9);
      const p1 = [cx + r * Math.cos(a - v), cz + r * Math.sin(a - v)], p2 = [cx + r * Math.cos(a + v), cz + r * Math.sin(a + v)];
      out.push(`<path class="sgk-kon${x.ser.length ? " ser" : ""}" d="M${f(cx)} ${f(cz)}L${f(p1[0])} ${f(p1[1])}A${f(r)} ${f(r)} 0 0 1 ${f(p2[0])} ${f(p2[1])}Z"/>`);
      if (x.ser.length) out.push(`<line class="sgk-lin" x1="${f(cx)}" y1="${f(cz)}" x2="${f(cx + r * 0.8 * Math.cos(a))}" y2="${f(cz + r * 0.8 * Math.sin(a))}"/>`);
    }
    for (const o of L.opening) if (o.xz) out.push(`<rect class="sgk-opp${o.open ? " oppen" : ""}" x="${f(o.xz[0] - 0.4)}" y="${f(o.xz[1] - 0.4)}" width=".8" height=".8" rx=".15"/>`);
    const taken = [];
    for (const x of L.cctv) {
      const [cx, cz] = x.c.modeKey, txt = x.c.nameLabel + (x.ser.length ? ": " + x.ser.map((t) => say(TYPE_NAME[t])).join(", ") : "");
      out.push(`<circle class="sgk-kam${x.ser.length ? " ser" : ""}${x.responding ? "" : " dod"}" cx="${f(cx)}" cy="${f(cz)}" r=".6"/>`);
      const edge = (cx - x0) / (x1 - x0), anc = edge > 0.72 ? "end" : edge < 0.28 ? "start" : "middle", tx = anc === "end" ? cx + 0.7 : anc === "start" ? cx - 0.7 : cx;
      const b = txt.length * 0.52, vx = anc === "end" ? tx - b : anc === "start" ? tx : tx - b / 2;
      const ty = [cz - 0.95, cz + 1.75, cz - 1.95, cz + 2.75, cz - 2.95].find((y) => !taken.some((t) => vx < t[0] + t[2] && t[0] < vx + b && y - 0.8 < t[1] && t[1] - 0.8 < y)) ?? cz - 0.95;
      taken.push([vx, ty, b]);
      out.push(`<text x="${f(tx)}" y="${f(ty)}" text-anchor="${anc}">${esc(txt)}</text>`);
    }
    const up = L.cctv.flatMap(({ c }) => { const r = Math.min(c.range || 7, 9) * 0.6, a = Math.atan2(c.goal[1] - c.modeKey[1], c.goal[0] - c.modeKey[0]); return [c.modeKey, [c.modeKey[0] + r * Math.cos(a), c.modeKey[1] + r * Math.sin(a)]]; }).concat(L.opening.filter((o) => o.xz).map((o) => o.xz));
    const spacing = (h) => Math.min(...up.map((q) => Math.hypot(q[0] - h[0], q[1] - h[1])));
    const [mx, mz] = [[x1 - 1.9, z0 + 2.2], [x0 + 1.9, z0 + 2.2], [x1 - 1.9, z1 - 2.2], [x0 + 1.9, z1 - 2.2]].reduce((b, h) => (spacing(h) > spacing(b) ? h : b));
    const [nx, nz] = axes(this.k).N, sp = [mx + nx * 0.9, mz + nz * 0.9], base = [mx - nx * 0.7, mz - nz * 0.7];
    out.push(`<path class="sgk-norr" d="M${f(sp[0])} ${f(sp[1])}L${f(base[0] - nz * 0.4)} ${f(base[1] + nx * 0.4)}L${f(mx)} ${f(mz)}L${f(base[0] + nz * 0.4)} ${f(base[1] - nx * 0.4)}Z"/>`,
      `<text x="${f(mx + nx * 1.6)}" y="${f(mz + nz * 1.6 + 0.32)}" text-anchor="middle">N</text>`);
    return `<svg class="sgk-plan" viewBox="${f(x0)} ${f(z0)} ${f(x1 - x0)} ${f(z1 - z0)}" aria-hidden="true" focusable="false">${out.join("")}</svg>`;
  }

  html() {
    const k = this.k, L = this.modeKey(), time = k._timeT != null, nowWord = say(time ? "then" : "now"), out = [];
    const ser = L.cctv.filter((x) => x.responding && x.ser.length), openUp = [...L.opening.filter((o) => o.open), ...L.gates.filter((p) => p.state === "open" || p.state === "opening" || p.state === "closing")].filter((o) => !o.other), unlocked = L.read.filter((l) => !l.other && l.state !== "locked" && !DEAD_ONES.includes(l.state)),
      silent = [...[...L.opening, ...L.gates, ...L.read].filter((x) => !x.other && (x.dead || DEAD_ONES.includes(x.state))), ...L.cctv.filter((x) => !x.responding).map((x) => x.c)];   // a camera that is silent sees nothing, which is not the same as nothing to see
    const parts = [];
    if (ser.length) parts.push(ser.map((x) => say("{a} sees {b}", { a: x.c.nameLabel, b: x.ser.map((t) => say(TYPE_NAME[t])).join(", ") })).join(" · "));
    if (openUp.length) parts.push(`${openUp.length > 1 ? say("{n} open", { n: openUp.length }) : say("open")}: ${openUp.map((o) => o.nameLabel).join(", ")}`);
    if (unlocked.length) parts.push(`${say("unlocked")}: ${unlocked.map((l) => l.nameLabel).join(", ")}`);
    if (silent.length) parts.push(`${say("not responding")}: ${silent.map((x) => x.nameLabel).join(", ")}`);   // silence is never calm
    const lost = !time && offline(k._hassLive || k._hass); if (lost) parts.unshift(say("No connection to Home Assistant"));   // nothing is said to be quiet: this is only what was last known
    const sam = parts.length ? parts.join(" · ") : (L.cctv.length || L.opening.length || L.read.length ? say("All quiet {a} – nothing open, no cameras see anything", { a: nowWord }) : say("No cameras, door sensors or locks connected"));
    out.push(`<p class="sgk-sam" role="status" data-niva="${parts.length ? "ser" : "lugnt"}">${esc(sam)}</p>`);
    out.push(this.plan(L));
    if (L.cctv.length) {
      out.push(`<h3>${say("Cameras")}</h3><ul>`);
      for (const x of L.cctv) {
        const what = !x.responding ? say("not responding") : x.ser.length ? say("sees {a} {k}", { a: x.ser.map((t) => say(TYPE_NAME[t])).join(", "), k: nowWord }) : say("calm");
        const later = !x.ser.length && x.latest ? ` · ${say("last {a}", { a: say(TYPE_NAME[x.latest.type]) })} ${sinceTxt(x.latest.t, L.now).replace(/^(sedan|since) /, "")}` : "";
        const kn = canSe(k, x.c) && !time ? `<button type="button" data-act="live" data-id="${esc(x.c.id)}" data-key="live:${esc(x.c.id)}" aria-label="${esc(say("Live image from {a}", { a: x.c.nameLabel }))}">${say("Live")}</button>` : "";
        out.push(`<li data-niva="${x.ser.length ? "ser" : "lugnt"}"><span><span class="sgk-n">${esc(x.c.nameLabel)}</span><br><span class="sgk-l"><b>${esc(what)}</b>${esc(later)}</span></span>${kn}</li>`);
      }
      out.push(`</ul>`);
    }
    const doors = [...L.opening.map((o) => ({ src: o, nameLabel: o.nameLabel, modeKey: say(o.dead ? "not responding" : o.open ? "open" : "closed"), t: o.t, warn: o.open && !o.other })),
      ...L.gates.map((p) => ({ src: p, nameLabel: p.nameLabel, modeKey: say(GATE[p.state] || GATE.unknown).toLowerCase(), t: p.t, warn: p.state !== "closed" && !p.other })),
      ...L.read.map((l) => ({ src: l, lock: true, nameLabel: l.nameLabel, modeKey: say(READ[l.state] || READ.unknown).toLowerCase(), t: l.t, warn: l.state !== "locked" && !l.other, of: l.of }))];
    const seen = new Set(); this.doorList = [];   // one picture per door: a lock on a door that has a sensor is the same door
    if (this.seesPictures() && L.cctv.length) for (const { src: s } of doors) if (!s.other && s.names && s.names.length && !s.names.some((n) => seen.has(n))) { s.names.forEach((n) => seen.add(n)); this.doorList.push({ ent: s.ent, nameLabel: s.nameLabel, names: s.names, t: s.t, state: s.state }); }
    const pictured = new Set(this.doorList.map((d) => d.ent));
    if (doors.length) {
      out.push(`<h3>${say("Doors, windows and locks")}</h3><ul>`);
      for (const d of doors) {
        const of = d.of ? ` · ${say("last changed by {a}", { a: d.of })}` : d.lock ? this.who(d.src) : "", spot = pictured.has(d.src.ent);
        out.push(`<li${spot ? ` data-door="${esc(d.src.ent)}"` : ""} data-niva="${d.warn ? "ser" : "lugnt"}"><span><span class="sgk-n">${esc(d.nameLabel)}</span><br><span class="sgk-l"><b>${esc(d.modeKey)}</b> ${esc(sinceTxt(d.t, L.now) + of)}</span></span>${spot ? `<div class="sgk-dorr"></div>` : ""}</li>`);
      }
      out.push(`</ul>`);
      if (pictured.size) out.push(`<p class="sgk-not sgk-dorrnot">${say("A picture beside a door is from the camera that sees the space in front of it best. “Fetched” is how it looked at that time, not when the door changed.")}</p>`);
    }
    if (!L.read.length) out.push(`<p class="sgk-not">No locks exist in Home Assistant – "last locked by" is shown when a lock is connected.</p>`);
    out.push(`<p class="sgk-not">The image is the house from above; the N arrow points north. The cone shows roughly what each camera sees; a line when it sees something. The panel controls nothing.</p>`);
    return `<div class="sgsak">${out.join("")}</div>`;
  }

  connect(el) {
    if (el._sgsak) return; el._sgsak = 1;
    el.addEventListener("click", (e) => {
      const b = e.target.closest("button[data-act=live]"); if (!b) return;
      const kl = this.k._cctvLayer, c = kl && kl.live ? null : camera(this.k, b.dataset.id); if (kl && kl.live) kl.live.openUp(b.dataset.id); else if (c) this.k._moreInfo(c.image);
    });
  }


  update() {
    if (!this.active()) return;
    if (this.pictures && !this.seesPictures()) this.pictures.stop();
    const fresh = this.html(); if (fresh === this.html_) { if (this.pictures && !this.pictures.on && this.seesPictures()) this.showPictures(); return; }
    this.html_ = fresh;
    const inner = this.k._sheet.surface && this.k._sheet.surface.querySelector(".sgark-inre .sgsak"); if (!inner) return;
    const current = this.k.shadowRoot.activeElement, id = current && inner.contains(current) ? current.dataset.key : null;
    inner.outerHTML = fresh; this.showPictures();
    if (id) { const b = this.k._sheet.surface.querySelector(`.sgsak button[data-key="${id}"]`); if (b) b.focus({ preventScroll: true }); }
  }
}


export function security(k) { return (k._security ||= new Security(k)); }
