




import { esc } from "./text.js";
import { say } from "./lang.js";
import { sinceTxt } from "./summary.js";
import { sinceWhen } from "./last-move.js";
import { notHouse } from "./house-openings.js";
import { styleEl, axes } from "../overview.js";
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
  .sgsak svg.sgk-plan{display:block;width:100%;height:auto;max-height:52vh;border-radius:var(--sg-r);background:var(--sg-yta-rad);border:1px solid var(--sg-kant-svag)}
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
  .sgsak text{font:600 .9px system-ui,sans-serif;fill:var(--sg-text);paint-order:stroke;stroke:var(--sg-yta-rad);stroke-width:.22}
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

export class Security {
  constructor(k) { this.k = k; this.html_ = ""; }
  active() { const v = this.k._sheet && this.k._sheet.v; return !!v && v.id === "sakerhet"; }

  async openUp() {
    const k = this.k;
    if (!this.st) { this.st = styleEl(CSS); k.shadowRoot.appendChild(this.st); }
    this.html_ = this.html();
    await k._sheet.openUp({ id: "sakerhet", title: "Security overview", changes: "Cameras, doors and locks",
      draw: (el) => { el.innerHTML = this.html_; this.connect(el); },
      close: () => { this.html_ = ""; } });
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
      opening.push({ ent: o.ent, nameLabel: itemsName(k._name(o.ent)), door: !!o.door, open: s.state === "on", dead: DEAD_ONES.includes(s.state), t: moved(o.ent), xz: p && p.position ? [p.position.x, p.position.z] : null });
    }
    const read = [], gates = [];
    for (const [ent, s] of Object.entries(S)) {
      if (!k.profileAllows(ent)) continue;
      if (ent.startsWith("lock.")) read.push({ ent, nameLabel: k._name(ent), state: s.state, of: s.attributes && s.attributes.changed_by, t: moved(ent) });
      else if (ent.startsWith("cover.") && ["garage", "gate", "door"].includes(s.attributes && s.attributes.device_class)) gates.push({ ent, nameLabel: k._name(ent), state: s.state, t: moved(ent) });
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
      silent = [...L.opening, ...L.gates, ...L.read].filter((x) => !x.other && (x.dead || DEAD_ONES.includes(x.state)));
    const parts = [];
    if (ser.length) parts.push(ser.map((x) => say("{a} sees {b}", { a: x.c.nameLabel, b: x.ser.map((t) => say(TYPE_NAME[t])).join(", ") })).join(" · "));
    if (openUp.length) parts.push(`${openUp.length > 1 ? say("{n} open", { n: openUp.length }) : say("open")}: ${openUp.map((o) => o.nameLabel).join(", ")}`);
    if (unlocked.length) parts.push(`${say("unlocked")}: ${unlocked.map((l) => l.nameLabel).join(", ")}`);
    if (silent.length) parts.push(`${say("not responding")}: ${silent.map((x) => x.nameLabel).join(", ")}`);   // silence is never calm
    const sam = parts.length ? parts.join(" · ") : (L.cctv.length || L.opening.length || L.read.length ? say("All quiet {a} – nothing open, no cameras see anything", { a: nowWord }) : say("No cameras, door sensors or locks connected"));
    out.push(`<p class="sgk-sam" role="status" data-niva="${parts.length ? "ser" : "lugnt"}">${esc(sam)}</p>`);
    out.push(this.plan(L));
    if (L.cctv.length) {
      out.push(`<h3>${say("Cameras")}</h3><ul>`);
      for (const x of L.cctv) {
        const what = !x.responding ? say("not responding") : x.ser.length ? say("sees {a} {k}", { a: x.ser.map((t) => say(TYPE_NAME[t])).join(", "), k: nowWord }) : say("calm");
        const later = !x.ser.length && x.latest ? ` · ${say("last {a}", { a: say(TYPE_NAME[x.latest.type]) })} ${sinceTxt(x.latest.t, L.now).replace(/^(sedan|since) /, "")}` : "";
        const kn = canSe(k, x.c) && !time ? `<button type="button" data-act="live" data-id="${esc(x.c.id)}" aria-label="${esc(say("Live image from {a}", { a: x.c.nameLabel }))}">${say("Live")}</button>` : "";
        out.push(`<li data-niva="${x.ser.length ? "ser" : "lugnt"}"><span><span class="sgk-n">${esc(x.c.nameLabel)}</span><br><span class="sgk-l"><b>${esc(what)}</b>${esc(later)}</span></span>${kn}</li>`);
      }
      out.push(`</ul>`);
    }
    const doors = [...L.opening.map((o) => ({ nameLabel: o.nameLabel, modeKey: say(o.dead ? "not responding" : o.open ? "open" : "closed"), t: o.t, warn: o.open && !o.other })),
      ...L.gates.map((p) => ({ nameLabel: p.nameLabel, modeKey: say(GATE[p.state] || GATE.unknown).toLowerCase(), t: p.t, warn: p.state !== "closed" && !p.other })),
      ...L.read.map((l) => ({ nameLabel: l.nameLabel, modeKey: say(READ[l.state] || READ.unknown).toLowerCase(), t: l.t, warn: l.state !== "locked" && !l.other, of: l.of }))];
    if (doors.length) {
      out.push(`<h3>${say("Doors, windows and locks")}</h3><ul>`);
      for (const d of doors) {
        const of = d.of ? ` · ${say("last changed by {a}", { a: d.of })}` : "";
        out.push(`<li data-niva="${d.warn ? "ser" : "lugnt"}"><span><span class="sgk-n">${esc(d.nameLabel)}</span><br><span class="sgk-l"><b>${esc(d.modeKey)}</b> ${esc(sinceTxt(d.t, L.now) + of)}</span></span></li>`);
      }
      out.push(`</ul>`);
    }
    if (!L.read.length) out.push(`<p class="sgk-not">No locks exist in Home Assistant – "last locked by" is shown when a lock is connected.</p>`);
    out.push(`<p class="sgk-not">The image is the house from above; the N arrow points north. The cone shows roughly what each camera sees; a line when it sees something. The panel controls nothing.</p>`);
    return `<div class="sgsak">${out.join("")}</div>`;
  }

  connect(el) {
    if (el._sgsak) return; el._sgsak = 1;
    el.addEventListener("click", (e) => {
      const b = e.target.closest("button[data-act=live]"); if (!b) return;
      const kl = this.k._cctvLayer; if (kl && kl.live) kl.live.openUp(b.dataset.id);
    });
  }


  update() {
    if (!this.active()) return;
    const fresh = this.html(); if (fresh === this.html_) return;
    this.html_ = fresh;
    const inner = this.k._sheet.surface && this.k._sheet.surface.querySelector(".sgark-inre .sgsak"); if (!inner) return;
    const current = this.k.shadowRoot.activeElement, id = current && inner.contains(current) ? current.dataset.id : null;
    inner.outerHTML = fresh;
    if (id) { const b = this.k._sheet.surface.querySelector(`.sgsak button[data-id="${id}"]`); if (b) b.focus({ preventScroll: true }); }
  }
}


export function security(k) { return (k._security ||= new Security(k)); }
