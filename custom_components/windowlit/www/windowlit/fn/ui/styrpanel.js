




import { esc, styleEl, nameOn, kl } from "../../overview.js";
import { story, litNote } from "../summary.js";
import { t as T } from "../lang.js";
import { alarmList } from "../alarm.js";
import { button, section, needle } from "./ui.js";
import { icon } from "../icons.js";
import { KOL_CSS } from "./tema-kol.js";
import { lampImage, itemsIcon } from "../item-names.js";
import { statusMode, statusChipsHtml } from "./statusrad.js";

const MAX_NEED = 3, MAX_IS_LIT = 4, REMIND = "sg_paminn", HOUR = 3600e3;


const represent = (h, ids) => { const st = (e) => (h && h.states && h.states[e]) || {}, br = (e) => Number((st(e).attributes || {}).brightness) || 0, t = (e) => Date.parse(st(e).last_changed) || 0; return ids.map((e, i) => [e, i]).sort((a, b) => br(b[0]) - br(a[0]) || t(b[0]) - t(a[0]) || a[1] - b[1]).map((x) => x[0]); };
function readRemind() { try { const o = JSON.parse(localStorage.getItem(REMIND) || "{}"), now = Date.now(); for (const k of Object.keys(o)) if (!(o[k] > now)) delete o[k]; return o; } catch (e) { return {}; } }
function saveRemind(o) { try { localStorage.setItem(REMIND, JSON.stringify(o)); } catch (e) {   } }
const CSS = `
  .sgber{display:none}
  :host([data-design="2"]) .kort[data-lage=styr] .sgber:not([hidden]){display:block;padding:12px 14px 4px;background:var(--sg-bakgrund)}
  :host([data-design="2"]) .kort[data-lage=styr].sgmedark:not(.sgdator):not(.sgsida) :is(.sgber,.chips.rum,.sgvan){display:none!important}   
  :host([data-design="2"]) .kort[data-lage=styr] .sgvan .hela{display:none}   
  .sgber .mening{margin:0;font-family:var(--sg-typ-text);font-size:var(--sg-fs-xl);font-weight:var(--sg-vikt-fet);line-height:1.2;color:var(--sg-text);letter-spacing:-.01em}
  .sgber .mening em{font-style:normal;color:var(--sg-ljus-text)}
  .sgber .mening:is([data-niva=alarm],[data-niva=isOpen],[data-niva=battery]) em{color:var(--sg-varning)}   
  .sgber .under{margin:4px 0 0;color:var(--sg-text-2);font-size:var(--sg-fs-s)}
  .sgber ul{list-style:none;margin:0;padding:0}
  .sgber li{display:flex;flex-wrap:wrap;align-items:center;gap:4px 8px;min-height:52px;border-top:1px solid var(--sg-harlinje)}
  .sgber li .knappar{display:flex;gap:6px;margin-left:auto}
  .sgber ul.behov li{display:grid;grid-template-columns:auto minmax(0,1fr);align-items:start;gap:0 10px;padding:10px 0}   
  .sgber ul.behov li>:first-child{margin-top:4px}
  .sgber ul.behov .txt{padding:0;min-height:0;gap:2px}
  .sgber ul.behov .txt .lage{font-size:var(--sg-fs-s);font-weight:var(--sg-vikt-halv);color:var(--sg-text-2)}
  .sgber ul.behov .txt .lage.viktig{color:var(--sg-varning)}
  .sgber ul.behov .knappar{grid-column:2;margin:8px 0 0;flex-wrap:wrap;justify-content:flex-start}
  .sgber li:first-child{border-top:0}
  .sgber li .txt{flex:1 1 14ch;font-size:var(--sg-fs);min-width:0;display:flex;flex-direction:column;justify-content:center;text-align:left;padding:4px 6px;min-height:48px;font-weight:var(--sg-vikt-halv);overflow-wrap:anywhere;border-radius:var(--sg-r-data)}
  .sgber li button.txt:hover{background:var(--sg-yta-svag)}
  .sgber li .txt small{font-size:var(--sg-fs-s);font-weight:400;color:var(--sg-text-3)}
  .sgber li .txt .tand{color:var(--sg-ljus-text);font-weight:var(--sg-vikt-halv)}
  .sgber .bilder{display:flex;justify-content:center;flex:none;width:40px}   
  .sgber .bilder img:nth-child(n+2){display:none}
  .sgber .lamp0{display:grid;place-items:center;width:32px;height:24px;border-radius:var(--sg-r);background:var(--sg-yta-svag);border:1px solid var(--sg-kant-svag);color:var(--sg-tand-kant);--sg-ikon-storlek:16px}
  .sgber .bilder img{width:32px;height:24px;margin-left:-10px;border-radius:var(--sg-r-s,6px);background:var(--sg-yta-svag);border:1px solid var(--sg-kant-svag);object-fit:contain}
  .sgber .bilder img:first-child{margin-left:0}
  .sgber ul.behov li>:first-child{width:40px;justify-self:center}.sgber ul.behov li{column-gap:6px}
  .sgber .fler{margin:2px 0 0;color:var(--sg-text-3);font-size:var(--sg-fs-s)}
  .sgber .genv{display:grid;gap:8px}
  .sgber .genv .sg-knapp{justify-content:flex-start;text-align:left}
  .sgber .rumrubrik{margin-bottom:0}
  :host([data-design="2"]) .chips.tonad .chip:not([aria-pressed=true]){background:transparent;border-color:var(--sg-kant-svag);color:var(--sg-text-2)}   
  .sgstatus{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 10px}   
  .kort.smal :is(.sgstatus,.sglager){flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none}.kort.smal :is(.sglager>*,.sgsc){flex:none}
  .sgsc{display:inline-flex;align-items:center;min-height:44px;padding:0 14px;border-radius:var(--sg-r-pill,999px);border:1px solid var(--sg-kant);background:var(--sg-yta-svag);color:var(--sg-text);font:inherit;font-size:var(--sg-fs-s);font-weight:var(--sg-vikt-halv);cursor:pointer}
  .sgsc.varn{border-color:var(--sg-varning);box-shadow:inset 0 0 0 1px var(--sg-varning)}   
  .sgsc.tyst{background:transparent;border-color:transparent;color:var(--sg-text-2);font-weight:400;cursor:default;padding:0 8px}
  button.sgsc:hover{background:var(--sg-kontroll)}
  .sgber .sgkom li{min-height:48px}.sgber .sgkom .tid{flex:none;width:40px;text-align:center;font-variant-numeric:tabular-nums;color:var(--sg-text-2);font-size:var(--sg-fs-s)}   
  .kort.smal .sgber .mening{font-size:var(--sg-fs-xl)}   
${KOL_CSS}
`;
let H;
const turnOnTxt = (n) => T(H, n === 1 ? "{n} on" : "{n} on", { n });

export class ControlPanel {
  constructor(k) { this.k = k; this.html_ = ""; this.hk = null; }

  mount(rotation) {
    const k = this.k; if (!k._chipsEl) return;
    rotation.appendChild(styleEl(CSS));
    const el = (this.el = document.createElement("section")); el.className = "sgber"; el.setAttribute("aria-label", "At home now");
    k._chipsEl.before(el);
    el.addEventListener("click", (e) => this.click(e));
    import("./kommande.js").then((m) => { this.came = m; this.html_ = ""; this.update(); }).catch((e) => console.error(e));
  }


  modeKey() {
    const k = this.k, d = k._data; if (!d) return null;
    const isLit = [];
    for (const g of d.roomGroups) { const p = g.light.filter((e) => k._on(e)); if (p.length) isLit.push({ g, p }); }
    const ok = k._fn && k._fn.activeOnes && k._fn.activeOnes.get("everythingOk");
    const poster = ok && Array.isArray(ok.poster) ? [...ok.poster].sort((a, b) => (a.order || 9) - (b.order || 9)) : null;
    const pam = (this.pam = readRemind()), allNeed = poster ? poster.filter((p) => p.important || (p.order != null && p.order <= 3) || p.turnOff) : [];
    const need = allNeed.filter((p) => !pam[p.keyName]), idling = allNeed.filter((p) => pam[p.keyName]);
    this.wake(idling.map((p) => pam[p.keyName]));
    const gn = k._fn && k._fn.activeOnes && k._fn.activeOnes.get("goodnight");
    const lit = isLit.reduce((s, x) => s + x.p.length, 0), h = H = k._hass;
    const alarm = h ? alarmList(h).map((x) => ({ type: x.type, nameLabel: nameOn(h, x.id), t: x.t })) : [];
    const B = story({ alarm, poster, idling: new Set(idling.map((p) => p.keyName)), hiddenOnes: (ok && ok.hiddenOnes) || [], isLit: isLit.map((x) => ({ nameLabel: x.g.nameLabel, n: x.p.length })), lit, give: ok && ok.give, h });
    const en = k._fn && k._fn.activeOnes && k._fn.activeOnes.get("energy"), came = h && this.came ? this.came.upcoming(h, en && en.c && en.c.price, Date.now(), ((k._fn && k._fn.activeOnes && k._fn.activeOnes.get("bus")) || {}).itemList) : [];
    return { isLit, need, idling, gn, poster, lit, B, not: !!(ok && ok.give && ok.give.tot > ok.give.responding), status: statusMode(k, h, lit), came };
  }

  html(L) {
    const k = this.k;
    const idling = L.idling.length ? ` · ${L.idling.length} remind${L.idling.length === 1 ? "else" : "elser"} kl ${kl(Math.min(...L.idling.map((p) => this.pam[p.keyName])))}` : "";
    const heading = k._needles ? "All rooms as a list" : "Rooms";
    const roomTitle = `<section class="sg-avsnitt rumrubrik" aria-label="${heading}"><h3 aria-hidden="true">${heading}</h3></section>`;
    if (this.hk && this.hk.active()) return this.hk.html() + roomTitle;
    let out = statusChipsHtml(L.status) + `<p class="mening" data-niva="${L.B.level}" aria-live="polite">${L.B.sentence}</p><p class="under">${esc(L.B.under + idling + ((L.status.find((c) => c.id === "climate") || {}).text ? " · " + L.status.find((c) => c.id === "climate").text : ""))}</p>${L.not ? button(T(H, "See which ›"), { type: "spok", small: true, label: T(H, "See which sensors are not responding"), attr: 'data-b="koll" data-key="not"' }) : ""}`;
    if (L.need.length) {
      const rows = L.need.slice(0, MAX_NEED).map((p) => {
        const n = esc(p.keyName);
        const action = p.turnOff ? button(T(H, "Turn off"), { small: true, attr: `data-b="turnOff" data-n="${n}" data-key="b-${n}"`, label: T(H, "Turn off {a}", { a: p.nameLabel || "" }).trim() })
          : button(T(H, "More info"), { small: true, attr: `data-b="show" data-e="${esc(p.ent || "")}" data-key="v-${n}"`, label: T(H, "More info about {a}", { a: p.text }) });
        const remind = button(T(H, "Remind in 1 h"), { small: true, type: "spok", attr: `data-b="paminn" data-n="${n}" data-key="p-${n}"`, label: T(H, "Remind in one hour: {a}", { a: p.text }) });
        const always = k.isAdmin() && p.always ? p.always.map(([e, m]) => button(p.always.length > 1 ? T(H, "{m} always on", { m }) : T(H, "Always on"), { small: true, type: "spok", attr: `data-b="always" data-e="${esc(e)}"` })).join("") : "";

        const under = p.modeKey ? `<small><span class="lage${p.important ? " viktig" : ""}">${esc(p.modeKey)}</span>${p.cat ? " · " + esc(p.cat) : ""}</small>` : p.cat ? `<small>${esc(p.cat)}</small>` : "";
        return `<li>${needle("", itemsIcon(k, p))}<span class="txt">${esc(p.heading || p.text)}${under}</span><span class="knappar">${action}${always}${remind}</span></li>`;
      }).join("");
      const multi = L.need.length > MAX_NEED || L.poster.length > L.need.length ? button(T(H, "All in Check ({n})", { n: L.poster.length }), { type: "spok", small: true, attr: 'data-b="koll" data-key="koll"' }) : "";

      const thing = L.poster.some((p) => p.type === "read" || p.type === "port") || L.need.some((p) => p.type === "door" || p.type === "windowPane") ? button("Security overview", { type: "spok", small: true, label: "Security overview: doors, windows, locks and cameras", attr: 'data-b="sakerhet" data-key="sakerhet"' }) : "";
      out += section("sgber-behov", "Needs you", `<ul class="behov">${rows}</ul>${multi}${thing}`);
    }
    if (L.isLit.length) {
      const en = k._fn && k._fn.activeOnes && k._fn.activeOnes.get("energy"), per = en && en.h && en.perRoom ? en.perRoom() : null;
      const rows = L.isLit.slice(0, MAX_IS_LIT).map(({ g, p }) => {
        const note = litNote(H, p.map((e) => k._stat(e)), per && per.get(g.id) ? per.get(g.id).w : 0);
        const id = esc(g.id);
        const b = [represent(H, p).map((e) => lampImage(k, e)).find(Boolean)].filter(Boolean);
        const before = b.length ? `<span class="bilder" aria-hidden="true">${b.map((u) => `<img src="${u}" alt="">`).join("")}</span>` : `<span class="bilder" aria-hidden="true"><span class="lamp0">${icon("lampItem")}</span></span>`;
        return `<li>${before}<button type="button" class="txt" data-b="room" data-g="${id}" data-key="r-${id}">${esc(g.nameLabel)}<small><span class="tand">${turnOnTxt(p.length)}</span>${T(H, " of {n}", { n: g.light.length })}${note ? " · " + esc(note) : ""}</small></button>${button("Turn off", { small: true, attr: `data-b="slackrum" data-g="${id}" data-key="s-${id}"`, label: T(H, "Turn off {a}", { a: g.nameLabel }) })}</li>`;
      }).join("");
      const multi = L.isLit.length > MAX_IS_LIT ? `<p class="fler">${T(H, "+ {n} more rooms with lights on", { n: L.isLit.length - MAX_IS_LIT })}</p>` : "";
      out += section("sgber-lyser", "On now", `<ul>${rows}</ul>${multi}`);
    }
    if (L.came.length) out += section("sgber-kom", "Coming up", this.came.upcomingHtml(L.came));
    const g = [];
    if (L.isLit.length) g.push(button(T(H, "Turn all off · {n} rooms", { n: L.isLit.length }), { type: "primar", icon: "lampItem", attr: 'data-b="slackallt" data-key="slackallt"' }));
    if (L.gn && L.isLit.length && !L.gn.running) g.push(button("Good night", { type: "sekundar", icon: "moon", label: "Good night – turns off the lit rooms, one at a time", attr: 'data-b="goodnight" data-key="goodnight"' }));
    const tr = new Set(L.poster ? L.poster.map((p) => String(p.keyName)).filter((n) => n.startsWith("tant:")).map((n) => n.slice(5)) : []), hkN = (L.poster || []).length + L.isLit.filter((x) => !tr.has(x.g.id)).length;
    g.push(button(hkN ? T(H, hkN === 1 ? "House check · {n} item" : "House check · {n} items", { n: hkN }) : "House check", { type: "sekundar", icon: "trestle", label: hkN ? T(H, hkN === 1 ? "House check: go through {n} item that is open, unlocked or on" : "House check: go through {n} items that are open, unlocked or on", { n: hkN }) : "House check: everything is closed, locked and off", attr: 'data-b="huskoll" data-key="huskoll"' }));
    if (k._common) g.push(button("All switches in the house", { type: "sekundar", icon: "slider", attr: 'data-b="hela" data-key="hela"' }));
    if (g.length) out += section("sgber-genv", "Shortcuts", `<div class="genv">${g.join("")}</div>`);
    out += roomTitle;
    return out;
  }

  update() {
    const k = this.k; if (!this.el) return;
    const turnedOn = k.getAttribute("data-design") === "2" && !(k._statusRow && k._statusRow.lr && k._statusRow.lr.hidden);
    this.el.hidden = !turnedOn; k._chipsEl.classList.toggle("tonad", turnedOn && !!k._needles); if (!turnedOn) return;
    const L = this.modeKey(); if (!L) return;
    this.L = L;
    const html = this.html(L); if (html === this.html_) return;
    const a = k.shadowRoot.activeElement, keyName = a && this.el.contains(a) && a.dataset ? a.dataset.key : null;
    this.html_ = html; this.el.innerHTML = html;
    if (keyName) { const t = this.el.querySelector(`[data-key="${globalThis.CSS.escape(keyName)}"]`); (t || this.el.querySelector("button") || k._chipsEl).focus({ preventScroll: true }); }
  }

  hkStart() {
    this.hk.startUp(this.L); this.html_ = ""; this.update(); const t = this.el.querySelector('[data-key="hk-gor"],[data-key="hk-nasta"],[data-key="hk-slut"]'); if (t) t.focus({ preventScroll: true });
  }


  wake(times) {
    const now = Date.now(), next = times.length ? Math.min(...times) : 0;
    if (next === this.wakeT_) return; this.wakeT_ = next; clearTimeout(this.wakeT);
    if (next) this.wakeT = setTimeout(() => { this.wakeT_ = 0; this.html_ = ""; this.update(); }, Math.max(1000, next - now + 500));
  }

  click(e) {
    const b = e.target.closest("button[data-b]"); if (!b || !this.L) return;
    const k = this.k, L = this.L, s = k._control;
    if (b.dataset.b.startsWith("hk-")) { if (this.hk && this.hk.click(b, L)) { this.html_ = ""; this.update(); if (!this.hk.active()) { const t = this.el.querySelector('[data-key="huskoll"]'); if (t) t.focus({ preventScroll: true }); } } return; }
    switch (b.dataset.b) {
      case "huskoll": { if (!this.hk) { import("../house-check.js").then((m) => { this.hk = new m.HouseCheck(k); this.hkStart(); }).catch((x) => console.error("sg-hus-3d: Huskoll", x)); return; }
        return this.hkStart(); }
      case "status": switch (b.dataset.mal) {
        case "alarm": if (b.dataset.e) k._moreInfo(b.dataset.e); return;
        case "isLit": { const t = this.el.querySelector("#sgber-lyser"); const f = t && t.closest("section").querySelector("button"); if (f) { f.scrollIntoView({ block: "nearest" }); f.focus({ preventScroll: true }); } return; }
        default: if (k._mode) Promise.resolve(k._mode.swap("koll")).catch(console.error); return;
      }
      case "sakerhet": return import("../security.js").then((m) => m.security(k).openUp()).catch(console.error);
      case "room": return k._chooseGroup(b.dataset.g, true);
      case "slackrum": { const x = L.isLit.find((y) => y.g.id === b.dataset.g); if (x && s) s.assign(x.p, false, { nameLabel: x.g.nameLabel, undo: true }); return; }
      case "slackallt": { if (k._touch6) { k._touch6.turnOffEverything(L.isLit, s); return; }
        const alla = L.isLit.flatMap((x) => x.p); if (alla.length && s) s.assign(alla, false, { nameLabel: "Whole house", undo: true }); return; }
      case "turnOff": { const p = L.need.find((x) => x.keyName === b.dataset.n); if (p && p.turnOff && s) s.assign(p.turnOff, false, { nameLabel: p.nameLabel, undo: true }); return; }
      case "show": if (b.dataset.e) k._moreInfo(b.dataset.e); return;
      case "koll": if (k._mode) k._mode.swap("koll"); return;
      case "hela": if (k._common) k._common.openUp(); return;
      case "goodnight": if (L.gn) { L.gn.startUp(); if (L.gn.button && L.gn.running) L.gn.button.focus({ preventScroll: true }); } return;
      case "always": return import("../motion-control.js").then((m) => m.controlAlways(k, b.dataset.e, s, () => { this.html_ = ""; this.update(); }));
      case "paminn": {
        const p = L.need.find((x) => x.keyName === b.dataset.n); if (!p) return;
        const o = readRemind(), t = Date.now() + HOUR; o[p.keyName] = t; saveRemind(o);
        const undo = () => { const o2 = readRemind(); delete o2[p.keyName]; saveRemind(o2); this.html_ = ""; this.update(); };
        if (s) s.receipt(`Reminds at ${kl(t)}: ${p.text}`, { undo });
        this.html_ = ""; this.update(); return;
      }
    }
  }
}
