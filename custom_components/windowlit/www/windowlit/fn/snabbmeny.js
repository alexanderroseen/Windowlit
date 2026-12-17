// U5b Snabbmenyn (UX-DJUP U5 p1, p2, p6; REGISTER UG-V4, NP-1, U6b-2): det man gör med EN sak, i det gemensamma arket (fn/panel.js).
// Öppnas med håll i 3D, håll på raden, knappen ⋯, högerklick och Kontextmeny/Shift+F10 – varje gest har alltså en väg utan gest.
// Att öppna menyn styr aldrig något. Lås och portar frågar i fn/styr.js (tjanst) innan något händer; Stopp går direkt.
// Barnvakten får menyn som dialog (hennes sidoyta är upptagen av TV och Hitta). I Planera öppnas HA:s ruta som förut.
import { cleanEnt } from "./styr.js";

import { esc, styleEl } from "../oversikt.js";
const dom = (e) => String(e).split(".")[0];
const TONES = [["Varmt", 2700], ["Neutralt", 3500], ["Kallt", 5000]];
const COLORS = [["Röd", [255, 40, 30]], ["Orange", [255, 130, 20]], ["Gul", [255, 210, 60]], ["Grön", [60, 220, 80]], ["Blå", [50, 90, 255]], ["Lila", [150, 60, 255]], ["Rosa", [255, 90, 170]]];
const SEND_MS = 350, IDLE_MS = 2500;

const CSS = `
  .sgmeny{display:flex;flex-direction:column;gap:10px;padding-top:6px}
  .sgmeny .sg-rad{border-top:0}
  .sgmeny h3{margin:2px 0 4px;font-size:var(--sg-fs);color:var(--sg-text-2)}
  .sgmeny p{margin:0;color:var(--sg-text-2)}
  .sgmeny .sgm-kn{display:flex;flex-wrap:wrap;gap:6px}
  .sgmeny .sgm-kn button{display:inline-flex;align-items:center;gap:8px;padding:0 14px}
  .sgmeny .sgm-kn button[aria-pressed=true]{background:var(--sg-aktiv);color:var(--sg-aktiv-text);border-color:var(--sg-aktiv)}
  .sgmeny .sgm-prov{width:18px;height:18px;border-radius:50%;border:2px solid var(--sg-kant);box-sizing:border-box}
  .sgmeny .sgm-prov.vald{border-color:var(--sg-aktiv-text)}
  .sgmeny label{display:flex;justify-content:space-between;gap:8px;font-weight:600;color:var(--sg-text-2)}
  .sgmeny input[type=range]{display:block;width:100%;height:44px;margin:0;accent-color:var(--sg-aktiv);cursor:pointer}
  .sgmeny input[type=range]:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:-2px;border-radius:var(--sg-r)}
  .sgark .lamp{-webkit-touch-callout:none;-webkit-user-select:none;user-select:none}
`;

export class QuickMenu {
  constructor(k) { this.k = k; this.ent = null; this.ents = []; this.html_ = ""; this.own = 0; }

  mount(rotation) {
    const k = this.k, st = styleEl(CSS); rotation.appendChild(st);
    const rad = (e) => { const r = e.target.closest && e.target.closest(".sgark .lamp[data-e]"); return r && r.dataset.e; };
    rotation.addEventListener("contextmenu", (e) => {
      const ent = rad(e); if (!ent) return;
      e.preventDefault(); if (e.pointerType === "touch" || e.pointerType === "pen") return;   // håll med finger sköts av hålltimern
      this.openUp(ent);
    });
    // högerklick i 3D; högerdrag flyttar vyn och räknas inte
    const c = k._canvas; let h = null;
    c.addEventListener("pointerdown", (e) => { h = e.button === 2 ? { x: e.clientX, y: e.clientY } : null; }, true);
    c.addEventListener("contextmenu", (e) => {
      const n = h; h = null; if (!n || e.pointerType !== "mouse" || Math.hypot(e.clientX - n.x, e.clientY - n.y) >= 8) return;
      e.preventDefault(); k._hold(e);
    });
  }

  hasKey(ent) { return !!this.k._control.controllable(ent) || ["lock", "cover"].includes(dom(ent)); }
  active() { const v = this.k._sheet && this.k._sheet.v; return !!v && v.id === "menu"; }

  async openUp(ent) {
    const k = this.k, S = k._control, L = k._statusRow; ent = cleanEnt(ent);
    if (k._fn && k._fn.only()) return k._interlockMedd();
    if (!this.hasKey(ent) || S.timeTravel() || (L && L.active && k._mode.modeKey === "planera")) return k._moreInfo(ent);
    if (!k.profileAllows(ent)) return k._interlockMedd();
    if (L && L.active && k._mode.modeKey !== "styr" && !(await k._mode.swap("styr"))) return;
    const outdoor = (k._outdoor || []).find((u) => u.ent.length > 1 && u.ent.includes(ent));
    const whole = k._common && k._common.active(), from = L && L.roomSheet() ? L.roomSheet().g : null, room = k._data.roomGroups.find((g) => g.light.includes(ent));
    this.ent = ent; this.ents = outdoor ? outdoor.ent.filter((e) => k.profileAllows(e)) : [ent]; this.own = 0; this.html_ = this.html();
    const v = { id: "menu", ent, title: k._name(ent), changes: room ? `Rum: ${room.nameLabel}` : "", dialog: !!(k._fn && k._fn.profile() === "barnvakt"),
      draw: (el) => { el.innerHTML = this.html_; this.connect(el); }, close: () => { clearTimeout(this.skT); clearTimeout(this.idleT); this.ent = null; k._hoverObj = null; k._highlight("hover", null); } };
    if (from) v.returnTo = () => this.toRoom(from, ent); else if (whole) v.returnTo = () => k._common.openUp();
    if (!(await k._sheet.openUp(v))) return;
    if (ent.startsWith("light.")) k._highlightLampItem(ent);
  }
  toRoom(g, ent) {
    const k = this.k; k._chooseGroup(g, false);
    setTimeout(() => { const b = k._sheet.el.querySelector(`[data-key="i-${CSS_esc(ent)}"]`) || k._sheet.el.querySelector("h2"); if (b) b.focus(); }, 60);   // fokus tillbaka på ⋯ där man var
  }

  html() {
    const k = this.k, S = k._control, e = this.ent, s = k._stat(e) || { state: "unavailable", attributes: {} }, a = s.attributes || {}, d = dom(e), ok = S.responding(e);
    const out = [], kn = (act, t, extra = "", x = "") => `<button type="button" data-m="${act}" data-key="m-${act}${extra.replace(/\W/g, "")}" ${x} ${extra}>${t}</button>`;
    if (S.controllable(e)) out.push(`<div class="sg-rad">${S.breaker(e)}</div>`);
    else out.push(`<p>Läge: <b>${esc(S.modeText(e))}</b></p>`);
    if (!ok) out.push(`<p>Svarar inte just nu. Kontrollera att den har ström.</p>`);
    else if (d === "light") {
      const M = a.supported_color_modes || (a.brightness != null ? ["brightness"] : []), dim = M.some((m) => m !== "onoff"), colored = M.some((m) => /^(hs|rgb|rgbw|rgbww|xy)$/.test(m));
      const pct = s.state === "on" && a.brightness != null ? Math.max(1, Math.round(a.brightness / 2.55)) : 0;
      if (dim) out.push(`<div><label for="sgm-ljus"><span>Ljusstyrka</span><span class="sgm-v">${pct ? pct + " %" : "Släckt"}</span></label>
        <input type="range" id="sgm-ljus" data-key="m-ljus" min="1" max="100" step="1" value="${pct || 1}" aria-valuetext="${pct ? pct + " procent" : "släckt"}"></div>`);
      if (M.includes("color_temp")) {
        const lo = a.min_color_temp_kelvin || 2200, hi = a.max_color_temp_kelvin || 6500, now = s.state === "on" && a.color_mode === "color_temp" ? a.color_temp_kelvin : 0;
        const near = now ? TONES.reduce((b, t) => (Math.abs(t[1] - now) < Math.abs(b[1] - now) ? t : b)) : null;
        out.push(`<div role="group" aria-labelledby="sgm-ton"><h3 id="sgm-ton">Vitt ljus</h3><div class="sgm-kn">${TONES.map((t) => kn("ton", t[0], `data-v="${Math.min(hi, Math.max(lo, t[1]))}"`, `aria-pressed="${t === near}"`)).join("")}</div></div>`);
      }
      if (colored) {
        const r = s.state === "on" && a.color_mode !== "color_temp" && Array.isArray(a.rgb_color) ? a.rgb_color : null, of = (f) => Math.hypot(f[1][0] - r[0], f[1][1] - r[1], f[1][2] - r[2]);
        const n = r ? COLORS.reduce((b, f) => (of(f) < of(b) ? f : b)) : null, selected = n && of(n) < 60 ? n : null;
        out.push(`<div role="group" aria-labelledby="sgm-farg"><h3 id="sgm-farg">Färg</h3><div class="sgm-kn">${COLORS.map((f) => kn("colour", `<span class="sgm-prov${f === selected ? " vald" : ""}" style="background:rgb(${f[1]})" aria-hidden="true"></span>${f[0]}`, `data-v="${f[1]}"`, `aria-pressed="${f === selected}"`)).join("")}</div></div>`);
      }
    } else if (d === "media_player") out.push(`<div role="group" aria-labelledby="sgm-vol"><h3 id="sgm-vol">Volym</h3><div class="sgm-kn">${kn("vol", "Sänk", 'data-v="volume_down"', S.turnedOn(e) ? "" : "disabled")}${kn("vol", "Höj", 'data-v="volume_up"', S.turnedOn(e) ? "" : "disabled")}</div></div>`);
    else if (d === "lock" && !a.code_format) out.push(`<div class="sgm-kn">${s.state === "locked" ? kn("fys", "Lås upp …", 'data-v="unlock"') : kn("fys", "Lås …", 'data-v="lock"')}</div>`);
    else if (d === "cover") out.push(`<div class="sgm-kn">${s.state !== "open" ? kn("fys", "Öppna …", 'data-v="open_cover"') : ""}${s.state !== "closed" ? kn("fys", "Stäng …", 'data-v="close_cover"') : ""}${/ing$/.test(s.state) ? kn("fys", "Stopp", 'data-v="stop_cover"') : ""}</div>`);
    const V = k._common;
    if (V && V.isVisible() && S.controllable(e)) out.push(`<div class="sgm-kn">${kn("storey", V.hasKey(e) ? "Ta bort ur Mina vanliga" : "Lägg till i Mina vanliga")}</div>`);
    if (V && k.isAdmin() && S.controllable(e)) { const f = S.askFirst(e, false); out.push(`<div class="sg-rad"><button type="button" class="sg-brytare" role="switch" aria-checked="${f}" data-m="ask" data-key="m-fraga" aria-label="Fråga först"><span class="sg-br-namn">Fråga först</span><span class="sg-br-lage">${f ? "På" : "Av"}</span><span class="sg-br-spar" aria-hidden="true"></span></button></div>`); }
    // N4 (DESIGN-NAV §2d): ingen ny gest. N4c: även symbolen för en sensor/enhet som har en i 3D (fn/enheter3d.js)
    const canF = (sort) => k.isAdmin() && k._move && k._move.sorter().includes(sort) && !(k._fn && k._fn.limited());
    const relocate = d === "light" ? canF("lamps") && "lamps" : k._entMesh && k._entMesh.has(e) && canF("symboler") && "symboler";
    out.push(`<div class="sgm-kn">${relocate ? kn("relocate", relocate === "lamps" ? "Flytta lampan" : "Flytta symbolen", `data-v="${relocate}"`) : ""}${kn("more", d === "light" ? "Mer om lampan" : "Mer information")}</div>`);
    return `<div class="sgmeny">${out.join("")}</div>`;
  }

  connect(el) {
    const m = el.querySelector(".sgmeny"), k = this.k, S = k._control; if (!m) return;
    m.addEventListener("click", (ev) => {
      const b = ev.target.closest("button"); if (!b || !this.ent) return;
      const e = this.ent, d = dom(e), v = b.dataset.v;
      if (b.dataset.act === "toggle") {
        const tv = (k._data.tv || []).find((t) => (t.player || []).includes(e));
        if (tv) S.tvToggle(tv); else S.assign(this.ents, !this.ents.some((x) => S.turnedOn(x)));
      } else if (b.dataset.m === "ton") this.light({ color_temp_kelvin: Number(v) });
      else if (b.dataset.m === "colour") this.light({ rgb_color: v.split(",").map(Number) });
      else if (b.dataset.m === "vol") k._call("media_player", v, e);
      else if (b.dataset.m === "fys") k._call(d, v, e);
      else if (b.dataset.m === "more") k._moreInfo(e);
      else if (b.dataset.m === "ask") k._common.assignAsk(e, !S.askFirst(e, false));
      else if (b.dataset.m === "relocate") k._move.startUp(v || "lamps", e).catch((err) => console.error("sg-hus-3d: flytta", err));
      else if (b.dataset.m === "storey") {
        const V = k._common, turnedOn = !V.hasKey(e);
        S.receipt(V.assign(e, turnedOn) ? (turnedOn ? `${k._name(e)} finns nu i Mina vanliga` : "Borttagen ur Mina vanliga") : "Mina vanliga är full. Ta bort en under Hela huset först."); this.update();
      }
    });
    const r = m.querySelector("#sgm-ljus"); if (!r) return;
    const show = () => { m.querySelector(".sgm-v").textContent = r.value + " %"; r.setAttribute("aria-valuetext", r.value + " procent"); };
    r.addEventListener("input", () => {   // skickas glest medan man drar, och alltid det sista värdet
      show(); this.own = performance.now();
      if (!this.skT) this.skT = setTimeout(() => { this.skT = 0; this.light({ brightness_pct: Number(r.value) }); }, SEND_MS);
    });
    r.addEventListener("change", () => { clearTimeout(this.skT); this.skT = 0; show(); this.light({ brightness_pct: Number(r.value) }); });
  }
  light(data) { this.own = performance.now(); for (const e of this.ents) if (this.k._control.responding(e)) this.k._call("light", "turn_on", e, data); this.idle(); }
  // lampans mellanlägen får inte rycka i reglaget: menyn ritas om först när den varit ifred en stund
  idle() { clearTimeout(this.idleT); this.idleT = setTimeout(() => this.update(), IDLE_MS + 50); }

  update() {   // efter varje hass-ändring (Styr.efterHass)
    if (!this.active() || !this.ent) return;
    const k = this.k, inner = k._sheet.surface.querySelector(".sgark-inre");
    if (!inner) return;   // G2-4: arket är omritat
    if (k._control.timeTravel()) { k._sheet.close({ silent: true }); return; }
    const slider = performance.now() - this.own < IDLE_MS, html = this.html(); if (html === this.html_) return;
    if (slider) { this.idle(); return; }
    const a = k.shadowRoot.activeElement, key = a && inner.contains(a) ? a.dataset.key : null;
    this.html_ = html; inner.innerHTML = html; this.connect(inner);
    const t = key && inner.querySelector(`[data-key="${CSS_esc(key)}"]`); if (t) t.focus({ preventScroll: true });
    else if (key) k._sheet.surface.querySelector("h2").focus({ preventScroll: true });   // knappen försvann (t.ex. Lås upp → Lås)
  }
}
const CSS_esc = (s) => window.CSS.escape(s);
