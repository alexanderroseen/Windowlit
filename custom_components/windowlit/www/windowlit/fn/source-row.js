

import { say } from "./lang.js";
import { styleEl } from "../overview.js";
import { ask } from "./style.js";

const CSS = `
  .sgkr{display:flex;align-items:flex-start;gap:8px;padding:6px 12px;min-height:32px;box-sizing:border-box;
    background:var(--sg-bakgrund);border-bottom:1px solid var(--sg-linje);color:var(--sg-text-2);font-size:var(--sg-fs-s)}
  .sgkr[hidden]{display:none}
  .sgkr .ik{flex:0 0 auto;width:10px;height:10px;margin-top:.35em;box-sizing:border-box;border-radius:50%;border:2px solid var(--sg-text-2)}
  .sgkr[data-lage="ok"] .ik{background:var(--sg-aktiv);border-color:var(--sg-aktiv)}
  .sgkr[data-lage="error"]{color:var(--sg-text);background:var(--sg-fara-yta);border-bottom-color:var(--sg-fara-kant)}
  .sgkr[data-lage="error"] .ik{border-radius:var(--sg-r-xxs,2px);transform:rotate(45deg);border-color:var(--sg-fara-kant)}
  .sgkr .txt{flex:1 1 0;min-width:0;align-self:center}
  .sgkr .sty{flex:0 0 auto;min-height:44px;min-width:44px;margin:-6px -6px -6px 0;padding:0 12px;border:1px solid var(--sg-linje);border-radius:var(--sg-r-m,8px);
    background:transparent;color:var(--sg-text);font:inherit;cursor:pointer}
  .sgkr .sty[aria-checked="true"]{border-color:var(--sg-aktiv);font-weight:600}
  .sgkr .sty:focus-visible{outline:2px solid var(--sg-fokus,var(--sg-aktiv));outline-offset:2px}
  .sgkr .sty[hidden]{display:none}
  @media (prefers-reduced-motion:no-preference){.sgkr[data-lage="waiting"] .ik{animation:sgkrp 1.2s ease-in-out infinite}}
  @keyframes sgkrp{50%{opacity:.35}}
`;
const time = (t) => new Date(t).toLocaleTimeString("sv-SE", { hour: "2-digit", minute: "2-digit" });
const NAME = { mqtt: "MQTT" };

export function text(l, swap) {
  const nameLabel = NAME[l.type] || String(l.type || say("The source")).toUpperCase();
  if (l.contact) return { modeKey: "ok", text: `${nameLabel} · ${say(l.control ? "control from this screen" : "view only")} · ${say(l.deviceList === 1 ? "{n} device" : "{n} devices", { n: l.deviceList })}` };
  if (l.error) return { modeKey: "error", text: `${say(l.error)} ${say(l.again ? "Retrying." : swap ? "Correct the details with Change source." : "Change the setting and reload the page.")}` };
  if (l.since) return { modeKey: "error", text: say('No contact with {a} since {b} – retrying. The devices are shown as "not responding".', { a: nameLabel, b: time(l.since) }) };
  return { modeKey: "waiting", text: say(l.url ? "Connecting to {a} ({b}) …" : "Connecting to {a} …", { a: nameLabel, b: l.url }) };
}

export class SourceRow {
  constructor(k) { this.k = k; this.el = null; this.latest = ""; }
  mount() {
    const s = this.k.shadowRoot, card = s && s.querySelector(".kort");
    if (!card || this.el) return;
    if (!s.querySelector("#sgkr-stil")) { const st = styleEl(CSS); st.id = "sgkr-stil"; s.append(st); }
    this.el = document.createElement("div");
    this.el.className = "sgkr"; this.el.setAttribute("role", "status");
    const ik = document.createElement("span"); ik.className = "ik"; ik.setAttribute("aria-hidden", "true");
    const t = document.createElement("span"); t.className = "txt";
    const b = document.createElement("button"); b.type = "button"; b.className = "sty"; b.hidden = true;
    b.setAttribute("role", "switch"); b.textContent = "Control from here";
    b.addEventListener("click", () => this.toggle());

    const by = document.createElement("button"); by.type = "button"; by.className = "sty byt"; by.hidden = true; by.textContent = "Change source";
    by.addEventListener("click", () => { if (typeof this.k.swapSource === "function") this.k.swapSource(); });
    this.el.append(ik, t, b, by);
    card.prepend(this.el);
  }
  update(l) {
    if (!l) { if (this.el) this.el.hidden = true; return; }
    this.mount();
    if (!this.el) return;
    const swap = typeof this.k.swapSource === "function", x = text(l, swap), keyName = x.modeKey + x.text;
    this.el.querySelector(".byt").hidden = !(swap && l.error && !l.again);
    this.el.hidden = false;
    const b = this.el.querySelector(".sty");
    b.hidden = !(l.contact && l.canControl); b.setAttribute("aria-checked", l.control ? "true" : "false");
    b.setAttribute("aria-label", l.control ? "Control from this screen: on. Tap for view only." : "Control from this screen: off (view only).");
    if (keyName === this.latest) return;
    this.latest = keyName;
    this.el.dataset.lage = x.modeKey;
    this.el.querySelector(".txt").textContent = x.text;
  }
  async toggle() {
    const K = this.k._sourceObj; if (!K || !K.assignControl) return;
    const turnedOn = !(K.modeKey && K.modeKey().control);
    if (turnedOn && !(await ask(this.k, { title: "Control from this screen?", text: "Lights and switches can be turned on and off from here. Locks and gates always ask first. Applies only to this screen and browser.", ja: "Control from here", no: "Cancel" }))) return;
    K.assignControl(turnedOn);
  }
}
