

import { esc, styleEl, kl } from "../overview.js";
import { say } from "./lang.js";
const TYPE = { smoke: "Smoke", gas: "Gas", carbon_monoxide: "Carbon monoxide", moisture: "Water leak" };
const FIRE = new Set([TYPE.smoke, TYPE.gas, TYPE.carbon_monoxide]);
const LS = "sg_larm_sett";

const CSS = `
  .sglarm{box-sizing:border-box;display:flex;flex-wrap:wrap;align-items:center;gap:6px 12px;padding:10px 12px;background:var(--sg-fara-yta);color:var(--sg-fara-text);border-bottom:3px solid var(--sg-fara-kant);font-size:var(--sg-fs-l)}
  .sglarm[hidden]{display:none}
  .kort.sgsida>.sglarm{grid-column:1/-1;grid-row:1}
  .kort.sgsida.sgharlarm>.sgark{grid-row:2}
  .sglarm svg{flex:0 0 auto;width:28px;height:28px;fill:currentColor}
  .sglarm .t{flex:1 1 16ch;min-width:0;overflow-wrap:anywhere}
  .sglarm .t p{margin:0}
  .sglarm .ways{order:1;flex:1 1 100%;min-width:0;max-height:38vh;overflow:auto;overflow-wrap:anywhere;font-size:var(--sg-fs)}
  .sglarm .ways:empty{display:none}
  .sglarm .ways p,.sglarm .ways ul{margin:0 0 4px}
  .sglarm .ways summary{min-height:44px;display:flex;align-items:center;cursor:pointer;text-decoration:underline}
  .sglarm .ways summary:focus-visible{outline:3px solid currentColor;outline-offset:-3px}
  .sglarm button{min-height:48px;min-width:48px;padding:0 14px;font:inherit;font-size:var(--sg-fs);color:var(--sg-text);background:var(--sg-kontroll);border:1px solid var(--sg-kant);border-radius:var(--sg-r);cursor:pointer}
  .sglarm button:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px}
`;

export function alarmList(h) {
  const out = [], R = (h && h.entities) || {};
  for (const [id, s] of Object.entries((h && h.states) || {})) {
    if (!(id.startsWith("binary_sensor.") ? s.state === "on" : id.startsWith("alarm_control_panel."))) continue;
    const r = R[id], a = s.attributes || {}; if (r && (r.hidden || r.hidden_by || r.disabled_by)) continue;
    if (id.startsWith("binary_sensor.") && s.state === "on" && TYPE[a.device_class]) out.push({ id, type: TYPE[a.device_class], t: s.last_changed });
    else if (id.startsWith("alarm_control_panel.") && s.state === "triggered") out.push({ id, type: "Burglar alarm", t: s.last_changed });
  }
  return out.sort((a, b) => (Date.parse(b.t) || 0) - (Date.parse(a.t) || 0));
}

export class Alarm {
  constructor(k) { this.k = k; this.sig = ""; this.sett = {}; }
  mount(rotation) {
    const st = styleEl(CSS); rotation.appendChild(st);
    try { this.sett = JSON.parse(localStorage.getItem(LS) || "{}") || {}; } catch (e) { this.sett = {}; }

    const el = (this.el = document.createElement("div")); el.className = "sglarm"; el.hidden = true;
    el.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 1 21h22L12 2m1 16h-2v-2h2v2m0-4h-2V9h2v5z"/></svg><div class="t" role="alert"></div><div class="ways"></div><div class="kn"></div>`;
    this.k._card.prepend(el);
    el.addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b) return;
      if (b.dataset.a === "show") this.k._flyToEnt(b.dataset.e);
      else { for (const x of this.now || []) this.sett[x.id] = x.t; this.save(); this.sig = ""; this.update(); this.k._canvas.focus({ preventScroll: true }); }
    });
  }
  save() { try { localStorage.setItem(LS, JSON.stringify(this.sett)); } catch (e) {   } }
  update() {
    const k = this.k, h = k._hassLive; if (!this.el || !h || !h.states) return;
    const alla = alarmList(h), profile = k._fn ? k._fn.profile() : "alla";
    let cleared = false; for (const id of Object.keys(this.sett)) if (!alla.some((x) => x.id === id)) { const s = h.states[id]; if (s && !["unavailable", "unknown"].includes(s.state)) { delete this.sett[id]; cleared = true; } }
    if (cleared) this.save();
    const now = (this.now = alla.filter((x) => this.sett[x.id] !== x.t)), sig = profile + now.map((x) => x.id + x.t).join("|");
    const leaks = profile === "alla" ? now.filter((x) => x.type === TYPE.moisture) : [];
    const fires = now.filter((x) => FIRE.has(x.type)), read = leaks.length || fires.length;   // the way out is for everybody, guests and children too
    if (sig === this.sig && (!read || (this.data === k._data && this.items === k._fmStorage))) return;
    this.data = read ? k._data : null; this.items = read ? k._fmStorage : null;
    const turn = this.turn = (this.turn || 0) + 1;
    this.sig = sig; this.el.hidden = !now.length; k._card.classList.toggle("sgharlarm", !!now.length);
    const ring = (k._config && k._config.ring) || (profile === "barn" ? say("an adult") : say("whoever lives here"));
    this.el.querySelector(".t").innerHTML = now.map((x) => `<p><b>${say(x.type)}:</b> ${esc(k._name(x.id))} · ${say("since {k}", { k: kl(x.t) })}${leaks.includes(x) ? '<span class="route"></span>' : ""}</p>`).join("") + (now.length && profile !== "alla" ? `<p>${say("Call {a}. In case of danger: get out and call 112.", { a: esc(ring) })}</p>` : "");
    if (leaks.length && k._data?.room) {
      import("./emergency.js").then(({ leakDirections }) => {
        if (turn === this.turn) return leakDirections(k, leaks.map((x) => x.id));
      }).then((lines) => {
        if (lines && turn === this.turn) this.el.querySelectorAll(".route").forEach((el, i) => { el.textContent = " · " + lines[i]; });
      }).catch(() => { /* Keep the original warning even if the plan cannot be read. */ });
    }
    this.waysOut(fires, turn);
    this.el.querySelector(".kn").innerHTML = now.length && profile === "alla" ? `<button type="button" data-a="show" data-e="${esc(now[0].id)}">Show where</button> <button type="button" data-a="sett">I have seen it</button>` : "";
  }
  /** From every room to an outer door, past no room where an alarm sounds. What cannot be read is left out: the alarm itself always stands. */
  waysOut(fires, turn) {
    const box = this.el.querySelector(".ways"), open = !!box?.querySelector?.("details")?.open; if (!box) return; box.innerHTML = "";
    if (!fires.length) return;
    box.textContent = say("No route found.");
    if (!this.k._data?.room) return;
    import("./way-out.js").then(({ wayOutWords }) => {
      const w = turn === this.turn && wayOutWords(this.k, fires.map((x) => x.id)); if (!w) return;
      box.innerHTML = `<p><b>${say("Ways out, by the drawing")}:</b> ${say("Smoke can have spread. Turn back if you meet it.")}</p>` + w.lines.map((l) => `<p>${esc(l).replace(/^[^:.]+:/, "<b>$&</b>")}</p>`).join("") +
        (w.each.length ? `<details${open ? " open" : ""}><summary>${say("The way from each room")}</summary><ul>${w.each.map((x) => `<li>${esc(x.text)}</li>`).join("")}</ul></details>` : "");
    }).catch(() => { /* Keep the original warning even if the plan cannot be read. */ });
  }
}
