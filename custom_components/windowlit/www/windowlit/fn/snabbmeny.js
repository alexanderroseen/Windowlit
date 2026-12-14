// U5b Snabbmenyn (UX-DJUP U5 p1, p2, p6; REGISTER UG-V4, NP-1, U6b-2): det man gör med EN sak, i det gemensamma arket (fn/panel.js).
// Öppnas med håll i 3D, håll på raden, knappen ⋯, högerklick och Kontextmeny/Shift+F10 – varje gest har alltså en väg utan gest.
// Att öppna menyn styr aldrig något. Lås och portar frågar i fn/styr.js (tjanst) innan något händer; Stopp går direkt.
// Barnvakten får menyn som dialog (hennes sidoyta är upptagen av TV och Hitta). I Planera öppnas HA:s ruta som förut.
import { renEnt } from "./styr.js";

import { esc, stilEl } from "../oversikt.js";
const dom = (e) => String(e).split(".")[0];
const TONER = [["Varmt", 2700], ["Neutralt", 3500], ["Kallt", 5000]];
const FARGER = [["Röd", [255, 40, 30]], ["Orange", [255, 130, 20]], ["Gul", [255, 210, 60]], ["Grön", [60, 220, 80]], ["Blå", [50, 90, 255]], ["Lila", [150, 60, 255]], ["Rosa", [255, 90, 170]]];
const SKICKA_MS = 350, VILA_MS = 2500;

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

export class Snabbmeny {
  constructor(k) { this.k = k; this.ent = null; this.ents = []; this.html_ = ""; this.egen = 0; }

  montera(rot) {
    const k = this.k, st = stilEl(CSS); rot.appendChild(st);
    const rad = (e) => { const r = e.target.closest && e.target.closest(".sgark .lamp[data-e]"); return r && r.dataset.e; };
    rot.addEventListener("contextmenu", (e) => {
      const ent = rad(e); if (!ent) return;
      e.preventDefault(); if (e.pointerType === "touch" || e.pointerType === "pen") return;   // håll med finger sköts av hålltimern
      this.oppna(ent);
    });
    // högerklick i 3D; högerdrag flyttar vyn och räknas inte
    const c = k._canvas; let h = null;
    c.addEventListener("pointerdown", (e) => { h = e.button === 2 ? { x: e.clientX, y: e.clientY } : null; }, true);
    c.addEventListener("contextmenu", (e) => {
      const n = h; h = null; if (!n || e.pointerType !== "mouse" || Math.hypot(e.clientX - n.x, e.clientY - n.y) >= 8) return;
      e.preventDefault(); k._hall(e);
    });
  }

  har(ent) { return !!this.k._styr.styrbar(ent) || ["lock", "cover"].includes(dom(ent)); }
  aktiv() { const v = this.k._ark && this.k._ark.v; return !!v && v.id === "meny"; }

  async oppna(ent) {
    const k = this.k, S = k._styr, L = k._lagesrad; ent = renEnt(ent);
    if (k._fn && k._fn.bara()) return k._sparrMedd();
    if (!this.har(ent) || S.tidsresa() || (L && L.aktiv && k._lage.lage === "planera")) return k._moreInfo(ent);
    if (!k.profilTillater(ent)) return k._sparrMedd();
    if (L && L.aktiv && k._lage.lage !== "styr" && !(await k._lage.byt("styr"))) return;
    const ute = (k._ute || []).find((u) => u.ent.length > 1 && u.ent.includes(ent));
    const hela = k._vanliga && k._vanliga.aktiv(), fran = L && L.rumArk() ? L.rumArk().g : null, rum = k._data.rumgrupper.find((g) => g.ljus.includes(ent));
    this.ent = ent; this.ents = ute ? ute.ent.filter((e) => k.profilTillater(e)) : [ent]; this.egen = 0; this.html_ = this.html();
    const v = { id: "meny", ent, titel: k._namn(ent), andrar: rum ? `Rum: ${rum.namn}` : "", dialog: !!(k._fn && k._fn.profil() === "barnvakt"),
      rita: (el) => { el.innerHTML = this.html_; this.koppla(el); }, stang: () => { clearTimeout(this.skT); clearTimeout(this.vilaT); this.ent = null; k._hoverObj = null; k._markera("hover", null); } };
    if (fran) v.tillbaka = () => this.tillRum(fran, ent); else if (hela) v.tillbaka = () => k._vanliga.oppna();
    if (!(await k._ark.oppna(v))) return;
    if (ent.startsWith("light.")) k._markeraLampa(ent);
  }
  tillRum(g, ent) {
    const k = this.k; k._valjGrupp(g, false);
    setTimeout(() => { const b = k._ark.el.querySelector(`[data-key="i-${CSS_esc(ent)}"]`) || k._ark.el.querySelector("h2"); if (b) b.focus(); }, 60);   // fokus tillbaka på ⋯ där man var
  }

  html() {
    const k = this.k, S = k._styr, e = this.ent, s = k._stat(e) || { state: "unavailable", attributes: {} }, a = s.attributes || {}, d = dom(e), ok = S.svarar(e);
    const ut = [], kn = (act, t, extra = "", x = "") => `<button type="button" data-m="${act}" data-key="m-${act}${extra.replace(/\W/g, "")}" ${x} ${extra}>${t}</button>`;
    if (S.styrbar(e)) ut.push(`<div class="sg-rad">${S.brytare(e)}</div>`);
    else ut.push(`<p>Läge: <b>${esc(S.lageText(e))}</b></p>`);
    if (!ok) ut.push(`<p>Svarar inte just nu. Kontrollera att den har ström.</p>`);
    else if (d === "light") {
      const M = a.supported_color_modes || (a.brightness != null ? ["brightness"] : []), dim = M.some((m) => m !== "onoff"), fargad = M.some((m) => /^(hs|rgb|rgbw|rgbww|xy)$/.test(m));
      const pct = s.state === "on" && a.brightness != null ? Math.max(1, Math.round(a.brightness / 2.55)) : 0;
      if (dim) ut.push(`<div><label for="sgm-ljus"><span>Ljusstyrka</span><span class="sgm-v">${pct ? pct + " %" : "Släckt"}</span></label>
        <input type="range" id="sgm-ljus" data-key="m-ljus" min="1" max="100" step="1" value="${pct || 1}" aria-valuetext="${pct ? pct + " procent" : "släckt"}"></div>`);
      if (M.includes("color_temp")) {
        const lo = a.min_color_temp_kelvin || 2200, hi = a.max_color_temp_kelvin || 6500, nu = s.state === "on" && a.color_mode === "color_temp" ? a.color_temp_kelvin : 0;
        const nara = nu ? TONER.reduce((b, t) => (Math.abs(t[1] - nu) < Math.abs(b[1] - nu) ? t : b)) : null;
        ut.push(`<div role="group" aria-labelledby="sgm-ton"><h3 id="sgm-ton">Vitt ljus</h3><div class="sgm-kn">${TONER.map((t) => kn("ton", t[0], `data-v="${Math.min(hi, Math.max(lo, t[1]))}"`, `aria-pressed="${t === nara}"`)).join("")}</div></div>`);
      }
      if (fargad) {
        const r = s.state === "on" && a.color_mode !== "color_temp" && Array.isArray(a.rgb_color) ? a.rgb_color : null, av = (f) => Math.hypot(f[1][0] - r[0], f[1][1] - r[1], f[1][2] - r[2]);
        const n = r ? FARGER.reduce((b, f) => (av(f) < av(b) ? f : b)) : null, vald = n && av(n) < 60 ? n : null;
        ut.push(`<div role="group" aria-labelledby="sgm-farg"><h3 id="sgm-farg">Färg</h3><div class="sgm-kn">${FARGER.map((f) => kn("farg", `<span class="sgm-prov${f === vald ? " vald" : ""}" style="background:rgb(${f[1]})" aria-hidden="true"></span>${f[0]}`, `data-v="${f[1]}"`, `aria-pressed="${f === vald}"`)).join("")}</div></div>`);
      }
    } else if (d === "media_player") ut.push(`<div role="group" aria-labelledby="sgm-vol"><h3 id="sgm-vol">Volym</h3><div class="sgm-kn">${kn("vol", "Sänk", 'data-v="volume_down"', S.pa(e) ? "" : "disabled")}${kn("vol", "Höj", 'data-v="volume_up"', S.pa(e) ? "" : "disabled")}</div></div>`);
    else if (d === "lock" && !a.code_format) ut.push(`<div class="sgm-kn">${s.state === "locked" ? kn("fys", "Lås upp …", 'data-v="unlock"') : kn("fys", "Lås …", 'data-v="lock"')}</div>`);
    else if (d === "cover") ut.push(`<div class="sgm-kn">${s.state !== "open" ? kn("fys", "Öppna …", 'data-v="open_cover"') : ""}${s.state !== "closed" ? kn("fys", "Stäng …", 'data-v="close_cover"') : ""}${/ing$/.test(s.state) ? kn("fys", "Stopp", 'data-v="stop_cover"') : ""}</div>`);
    const V = k._vanliga;
    if (V && V.syns() && S.styrbar(e)) ut.push(`<div class="sgm-kn">${kn("van", V.har(e) ? "Ta bort ur Mina vanliga" : "Lägg till i Mina vanliga")}</div>`);
    if (V && k.arAdmin() && S.styrbar(e)) { const f = S.fragaForst(e, false); ut.push(`<div class="sg-rad"><button type="button" class="sg-brytare" role="switch" aria-checked="${f}" data-m="fraga" data-key="m-fraga" aria-label="Fråga först"><span class="sg-br-namn">Fråga först</span><span class="sg-br-lage">${f ? "På" : "Av"}</span><span class="sg-br-spar" aria-hidden="true"></span></button></div>`); }
    // N4 (DESIGN-NAV §2d): ingen ny gest. N4c: även symbolen för en sensor/enhet som har en i 3D (fn/enheter3d.js)
    const kanF = (sort) => k.arAdmin() && k._flytt && k._flytt.sorter().includes(sort) && !(k._fn && k._fn.begransad());
    const flytta = d === "light" ? kanF("lampor") && "lampor" : k._entMesh && k._entMesh.has(e) && kanF("symboler") && "symboler";
    ut.push(`<div class="sgm-kn">${flytta ? kn("flytta", flytta === "lampor" ? "Flytta lampan" : "Flytta symbolen", `data-v="${flytta}"`) : ""}${kn("mer", d === "light" ? "Mer om lampan" : "Mer information")}</div>`);
    return `<div class="sgmeny">${ut.join("")}</div>`;
  }

  koppla(el) {
    const m = el.querySelector(".sgmeny"), k = this.k, S = k._styr; if (!m) return;
    m.addEventListener("click", (ev) => {
      const b = ev.target.closest("button"); if (!b || !this.ent) return;
      const e = this.ent, d = dom(e), v = b.dataset.v;
      if (b.dataset.act === "toggle") {
        const tv = (k._data.tv || []).find((t) => (t.spelare || []).includes(e));
        if (tv) S.tvVaxla(tv); else S.satt(this.ents, !this.ents.some((x) => S.pa(x)));
      } else if (b.dataset.m === "ton") this.ljus({ color_temp_kelvin: Number(v) });
      else if (b.dataset.m === "farg") this.ljus({ rgb_color: v.split(",").map(Number) });
      else if (b.dataset.m === "vol") k._anrop("media_player", v, e);
      else if (b.dataset.m === "fys") k._anrop(d, v, e);
      else if (b.dataset.m === "mer") k._moreInfo(e);
      else if (b.dataset.m === "fraga") k._vanliga.sattFraga(e, !S.fragaForst(e, false));
      else if (b.dataset.m === "flytta") k._flytt.starta(v || "lampor", e).catch((err) => console.error("sg-hus-3d: flytta", err));
      else if (b.dataset.m === "van") {
        const V = k._vanliga, pa = !V.har(e);
        S.kvitto(V.satt(e, pa) ? (pa ? `${k._namn(e)} finns nu i Mina vanliga` : "Borttagen ur Mina vanliga") : "Mina vanliga är full. Ta bort en under Hela huset först."); this.uppdatera();
      }
    });
    const r = m.querySelector("#sgm-ljus"); if (!r) return;
    const visa = () => { m.querySelector(".sgm-v").textContent = r.value + " %"; r.setAttribute("aria-valuetext", r.value + " procent"); };
    r.addEventListener("input", () => {   // skickas glest medan man drar, och alltid det sista värdet
      visa(); this.egen = performance.now();
      if (!this.skT) this.skT = setTimeout(() => { this.skT = 0; this.ljus({ brightness_pct: Number(r.value) }); }, SKICKA_MS);
    });
    r.addEventListener("change", () => { clearTimeout(this.skT); this.skT = 0; visa(); this.ljus({ brightness_pct: Number(r.value) }); });
  }
  ljus(data) { this.egen = performance.now(); for (const e of this.ents) if (this.k._styr.svarar(e)) this.k._anrop("light", "turn_on", e, data); this.vila(); }
  // lampans mellanlägen får inte rycka i reglaget: menyn ritas om först när den varit ifred en stund
  vila() { clearTimeout(this.vilaT); this.vilaT = setTimeout(() => this.uppdatera(), VILA_MS + 50); }

  uppdatera() {   // efter varje hass-ändring (Styr.efterHass)
    if (!this.aktiv() || !this.ent) return;
    const k = this.k, inre = k._ark.yta.querySelector(".sgark-inre");
    if (!inre) return;   // G2-4: arket är omritat
    if (k._styr.tidsresa()) { k._ark.stang({ tyst: true }); return; }
    const reglage = performance.now() - this.egen < VILA_MS, html = this.html(); if (html === this.html_) return;
    if (reglage) { this.vila(); return; }
    const a = k.shadowRoot.activeElement, key = a && inre.contains(a) ? a.dataset.key : null;
    this.html_ = html; inre.innerHTML = html; this.koppla(inre);
    const t = key && inre.querySelector(`[data-key="${CSS_esc(key)}"]`); if (t) t.focus({ preventScroll: true });
    else if (key) k._ark.yta.querySelector("h2").focus({ preventScroll: true });   // knappen försvann (t.ex. Lås upp → Lås)
  }
}
const CSS_esc = (s) => window.CSS.escape(s);
