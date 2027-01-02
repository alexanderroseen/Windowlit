import { INSET, PANEL_ROWS } from "../row-layout.js";





import { waiting } from "../lamps-waiting.js";
import { outsideLamps } from "../house-lamps.js";
import { esc, styleEl, nameOn } from "../../overview.js";
import { story, litNote } from "../summary.js";
import { kinds, silentWords } from "../silent-words.js";
import { t as T } from "../lang.js";
import { tempHome } from "../home-units.js";
import { Announcer, levelKey, plain } from "../announce.js";
import { alarmList } from "../alarm.js";
import { needsYou } from "../entity-names.js";
import { button, section, row } from "./ui.js";
import { icon } from "../icons.js";
import { CARD, lampRow, lampSwitch, roomWord, rowCss } from "../lamp-row.js";
import { KOL_CSS } from "./tema-kol.js";
import { lampImage, itemsIcon, needRoom } from "../item-names.js";
import { statusMode, statusChipsHtml } from "./statusrad.js";

const MAX_NEED = 3, MAX_IS_LIT = 4, REMIND = "sg_paminn", PATIENCE = 5000;   // ms that "Loading status …" may stand before it says what is missing


const represent = (h, ids) => { const st = (e) => (h && h.states && h.states[e]) || {}, br = (e) => Number((st(e).attributes || {}).brightness) || 0, t = (e) => Date.parse(st(e).last_changed) || 0; return ids.map((e, i) => [e, i]).sort((a, b) => br(b[0]) - br(a[0]) || t(b[0]) - t(a[0]) || a[1] - b[1]).map((x) => x[0]); };
const CSS = `
  .sgber{display:none}
  :host([data-design="2"]) .kort[data-lage=styr] .sgber:not([hidden]){display:block;padding:12px ${INSET} 4px;background:var(--sg-bakgrund)}
  :host([data-design="2"]) .kort[data-lage=styr].sgmedark:not(.sgdator):not(.sgsida) :is(.sgber,.chips.rum,.sgvan){display:none!important}   
  :host([data-design="2"]) .kort[data-lage=styr] .sgvan .hela{display:none}   
  .sgber .mening{margin:0;font-family:var(--sg-typ-text);font-size:var(--sg-fs-xl);font-weight:var(--sg-vikt-fet);line-height:1.2;color:var(--sg-text);letter-spacing:-.01em}
  :host([data-design="2"]) .sgber .mening button{display:block;width:100%;min-height:44px;margin:0 0 6px;padding:6px 12px;border:0;border-radius:var(--sg-r-data);background:none;color:inherit;font:inherit;letter-spacing:inherit;text-align:left;cursor:pointer}
  .sgber .mening button:hover{text-decoration:underline;text-underline-offset:.2em}
  .sgber .mening .chev{--sg-ikon-storlek:1rem;margin-left:6px;vertical-align:-.05em;color:var(--sg-text-3)}
  .sgber .mening em{font-style:normal;color:var(--sg-ljus-text)}
  .sgber .mening:is([data-niva=alarm],[data-niva=isOpen],[data-niva=battery]) em{color:var(--sg-varning)}   
  .sgber .under{margin:4px 0 0;min-height:1lh;color:var(--sg-text-2);font-size:var(--sg-fs-s)}
  .sgber .mening[data-niva=lugnt] em{color:inherit}
  .sgber ul{list-style:none;margin:6px 0 0;padding:0 ${INSET};border-radius:16px;background:var(--sg-yta-2)}
  .sgber li{display:grid;grid-template-columns:1.75rem minmax(0,1fr);column-gap:12px;border-top:1px solid var(--sg-harlinje)}
  .sgber li:first-child{border-top:0}
  .sgber .bilder{display:grid;place-items:center;height:3.5rem;color:var(--sg-text-2);--sg-ikon-storlek:1.5rem}
  .sgber .bilder.viktig{color:var(--sg-varning)}
  .sgber .bilder.tand{color:var(--sg-tand-kant)}
  .sgber .bilder img{width:1.75rem;height:1.75rem;object-fit:contain}
  .sgber .sgrw{display:flex;flex-wrap:wrap;align-items:center;column-gap:12px;min-width:0}
  .sgber .knappar{display:flex;flex-wrap:wrap;gap:0 16px}
  :host([data-design="2"]) .sgber .knappar .sg-knapp.spok{padding:0}
  .sgber li .txt{box-sizing:border-box;flex:1 1 8.75rem;min-width:0;min-height:3.5rem;padding:6px 0;display:flex;flex-direction:column;align-items:flex-start;justify-content:center;gap:1px;text-align:left;font-size:var(--sg-fs);font-weight:var(--sg-vikt-halv);line-height:1.35;overflow-wrap:anywhere;border-radius:var(--sg-r-data)}
  .sgber li{position:relative}.sgber li button.txt::after{content:"";position:absolute;inset:0}.sgber li .knappar{position:relative;z-index:1}
  .sgber li button.txt:hover>span:first-child{text-decoration:underline;text-underline-offset:.2em}
  .sgber li .txt small{font-size:var(--sg-fs-s);font-weight:400;color:var(--sg-text-2)}
  .sgber li .txt .chev{margin-inline-start:4px;vertical-align:-.1em;color:var(--sg-text-3)}
  .sgber li .lage{font-weight:var(--sg-vikt-fet)}
  .sgber li .lage.viktig{color:var(--sg-varning)}
  .sgber li.lampor{display:block}${rowCss(".sgber .lampor", CARD)}
  .sgber .lampor .ln{gap:0 12px;flex-wrap:nowrap}.sgber .lampor .ln .to{min-width:0;min-height:3.5rem;font-size:var(--sg-fs);line-height:1.35}.sgber .lampor .bilder{flex:none;width:1.75rem}.sgber .lampor .ln .n{min-width:min-content}.sgber .lampor .ln b{font-weight:var(--sg-vikt-halv)}.sgber .lampor .chev{--sg-ikon-storlek:1.125em;margin-inline-start:4px;vertical-align:-.2em;color:var(--sg-text-3)}
  @media (hover:hover){.sgber .lampor .to:hover b{text-decoration:underline;text-underline-offset:.2em}}.sgber .lampor :is(.to,.sw):focus-visible{outline:3px solid var(--sg-fokus);outline-offset:-2px}
  .sgber .fler{margin:2px 0 0;color:var(--sg-text-3);font-size:var(--sg-fs-s)}
  .sgber .genv{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,15rem),1fr));gap:8px;margin-top:8px}
  .sgber ul+.genv{margin-top:12px}.sgber .genv.ensam{margin-top:16px}
  .sgber .genv .sg-knapp{justify-content:flex-start;text-align:left}
  .sgber .rumrubrik{margin-bottom:0}
  :host([data-design="2"]) .chips.rum{gap:0 16px;margin:6px ${INSET} 14px;padding:0 12px;overflow:hidden;border-radius:16px;background:var(--sg-yta-2)}
  :host([data-design="2"]) .chips.rum .chip{min-height:3.5rem}
  :host([data-design="2"]) .kort .chips.rum .chip.chip.chip{flex:1 1 9.5em;min-width:min-content;max-width:22em;overflow-wrap:break-word;padding:6px 0;gap:10px;justify-content:flex-start;text-align:left;white-space:normal;background:none;border:0;border-top:1px solid var(--sg-harlinje);border-radius:0;position:relative;top:-1px;color:var(--sg-text);line-height:1.3}
  :host([data-design="2"]) .chips.rum .chip:hover .nm{text-decoration:underline;text-underline-offset:.2em}
  :host([data-design="2"]) .kort .chips.rum .chip.chip.chip[aria-pressed=true]{background:var(--sg-aktiv);color:var(--sg-aktiv-text);border-radius:var(--sg-r-data);padding:6px 10px}
  :host([data-design="2"]) .kort .chips.rum .chip.chip.fler{flex:1 1 100%;max-width:none;min-height:44px;justify-content:center;color:var(--sg-text-2)}
  .chip .chiptxt{display:flex;flex-direction:column;min-width:0;overflow-wrap:break-word}
  .chip .rs{display:flex;align-items:flex-start;gap:4px;font-size:var(--sg-fs-s);font-weight:400;color:var(--sg-text-2);--sg-ikon-storlek:1rem}
  .chip .rs.tand{color:var(--sg-ljus-text)}
  .chip .rs.viktig{color:var(--sg-varning)}
  .chip[aria-pressed=true] .rs{color:inherit}
  .sgstatus{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 10px}   
  .kort.smal :is(.sgstatus,.sglager){flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none}.kort.smal :is(.sglager>*,.sgsc){flex:none}
  .sgsc{display:inline-flex;align-items:center;min-height:44px;padding:0 14px;border-radius:var(--sg-r-pill,999px);border:1px solid var(--sg-kant);background:var(--sg-yta-svag);color:var(--sg-text);font:inherit;font-size:var(--sg-fs-s);font-weight:var(--sg-vikt-halv);cursor:pointer}
  .sgsc.varn{border-color:var(--sg-varning);box-shadow:inset 0 0 0 1px var(--sg-varning)}   
  .sgsc.tyst{background:transparent;border-color:transparent;color:var(--sg-text-2);font-weight:400;cursor:default;padding:0 8px}
  @media (hover:hover){button.sgsc:hover{background:var(--sg-kontroll)}}
  .kort.smal .sgber .mening{font-size:var(--sg-fs-xl)}   
${KOL_CSS}
  ${PANEL_ROWS}
`;
let H;
const turnOnTxt = (n) => T(H, "{n} on", { n });

export class ControlPanel {
  constructor(k) { this.k = k; this.born = Date.now(); this.html_ = ""; this.hk = null; }

  mount(rotation) {
    const k = this.k; if (!k._chipsEl) return;
    rotation.appendChild(styleEl(CSS));
    const el = (this.el = document.createElement("section")); el.className = "sgber"; el.setAttribute("aria-label", T(k._hass, "At home now"));
    k._chipsEl.before(el); this.teller = new Announcer(rotation);
    el.addEventListener("click", (e) => this.click(e)); el.addEventListener("keydown", (e) => this.keydown(e));
    import("./kommande.js").then((m) => { this.came = m; this.html_ = ""; this.update(); }).catch((e) => { this.cameErr = true; this.html_ = ""; this.update(); console.error(e); });
  }


  // The buttons for locking, closing and reminding are fetched with the first row that needs them. Until they are here a stored reminder counts; if they never come everything is shown.
  resting(poster) {
    if (this.hand) return this.hand.resting(poster);
    if (!this.handAsked && poster && poster.length) {
      this.handAsked = true; const again = () => { this.html_ = ""; this.update(); };
      import("./hand-rows.js").then((m) => { this.hand = new m.HandRows(this.k, (key) => this.redraw(key)); again(); }).catch((e) => { this.handErr = true; again(); console.error("sg-hus-3d: hand-rows", e); });
    }
    try { return new Set(this.handErr ? [] : Object.keys(JSON.parse(localStorage.getItem(REMIND) || "{}"))); } catch (e) { return new Set(); }
  }
  // The card draws the panel again only when some of the entities change. The list in Is everything OK? changes by others too, up to two seconds later: the panel follows what is written there.
  follow(ok) {
    const el = ok && ok.indoor; if (!el || el === this.followed || typeof MutationObserver !== "function") return;
    this.followed = el; if (this.eye) this.eye.disconnect(); this.eye = new MutationObserver(() => this.update()); this.eye.observe(el, { childList: true });
  }
  redraw(key) {
    this.html_ = ""; this.update(); const r = this.k.shadowRoot, b = !(r && r.activeElement) && this.el.querySelector(`[data-key="${globalThis.CSS.escape(key)}"]`);   // the question has closed, and its button was drawn anew behind it
    if (b) b.focus({ preventScroll: true });
  }

  /** The locks and the doors are on their way: the list in Is everything OK? has not been read yet. Nothing is said about them until it has. */
  waits(ok, poster) { const fn = this.k._fn; if (poster) return false; return fn?.active ? !!ok || fn.active("everythingOk") || !!fn.error?.has?.("everythingOk") : Date.now() - this.born < 20000; }

  /** What the locks, the doors and the batteries wait for, once it has taken a while: "" before that. */
  missing(ok) {
    const now = Date.now(), k = this.k, F = k._fn; this.waitFrom ??= now;
    if (now - this.waitFrom < PATIENCE) { this.waitT ??= setTimeout(() => { this.waitT = null; this.update(); }, PATIENCE - (now - this.waitFrom) + 50); return ""; }
    return !k._scen ? "Locks, doors and batteries are shown when the house has been drawn."
      : F?.error?.has?.("everythingOk") ? (F.toFetch?.has("everythingOk") ? "The part that watches locks, doors and batteries could not be loaded. Trying again by itself." : "The part that watches locks, doors and batteries could not be loaded. Reload the page.")
      : ok ? "Home Assistant has not told how the locks, doors and batteries are yet." : "The part that watches locks, doors and batteries has not been loaded yet.";
  }

  modeKey() {
    const k = this.k, d = k._data; if (!d) return null;
    const isLit = [];
    for (const g of d.roomGroups) { const p = g.light.filter((e) => k._on(e)); if (p.length) isLit.push({ g, p }); }
    const ok = k._fn && k._fn.activeOnes && k._fn.activeOnes.get("everythingOk");
    this.follow(ok);
    const told = ok && Array.isArray(ok.poster) ? [...ok.poster].sort((a, b) => (a.order ?? 9) - (b.order ?? 9)) : null, poster = this.hand ? this.hand.keep(told) : told;
    const rest = this.resting(poster), allNeed = poster ? poster.filter(needsYou) : [];
    const need = allNeed.filter((p) => p.order === 0 || !rest.has(p.keyName)), idling = allNeed.filter((p) => !need.includes(p));
    const gn = k._fn && k._fn.activeOnes && k._fn.activeOnes.get("goodnight");
    const lit = isLit.reduce((s, x) => s + x.p.length, 0), h = H = k._hass;
    const alarm = h ? alarmList(h).map((x) => ({ type: x.type, nameLabel: nameOn(h, x.id), t: x.t })) : [];
    const outside = new Set(outsideLamps(k)), out = [...outside].filter((e) => k._on(e) && !isLit.some((x) => x.p.includes(e))).length;   // the same lamps as beside Control, each told once
    const lamps = [...new Set(d.roomGroups.flatMap((g) => g.light))], silent = lamps.filter((e) => this.silent(e)).length;
    const input = { alarm, poster, idling: new Set(idling.map((p) => p.keyName)), hiddenOnes: (ok && ok.hiddenOnes) || [], isLit: isLit.map((x) => ({ nameLabel: x.g.nameLabel, n: x.p.length })), lit, out, give: ok && ok.give, lampsAnswer: lamps.length > 0 && !silent, waits: this.waits(ok, poster), h };
    const B = story(input), spoken = isLit.length ? story({ ...input, includeLights: true }) : B;
    const en = k._fn && k._fn.activeOnes && k._fn.activeOnes.get("energy"), came = h && this.came ? this.came.upcoming(h, en && en.c && en.c.price, Date.now(), ((k._fn && k._fn.activeOnes && k._fn.activeOnes.get("bus")) || {}).itemList) : [];
    this.wake([...(this.hand ? this.hand.times() : []), ...(came || []).map((x) => (x.t > Date.now() ? x.t : x.to)).filter(Boolean)]);   // what has passed leaves the list by itself
    const all = (ok && ok.give && (ok.give.all || ok.give)) || { tot: 0 };
    if (poster && all.tot && !all.responding && B.level === "lugnt") Object.assign(B, { sentence: T(h, "No sensor <em>answers</em>."), under: silentWords(h, ok.give.silent) });
    if (!this.waits(ok, poster)) { this.waitFrom = null; clearTimeout(this.waitT); this.waitT = null; }
    else if (B.level === "lugnt") { const why = this.missing(ok); if (why) Object.assign(B, { sentence: esc(T(h, why)), under: B.under }); }
    return { loading: this.waits(ok, poster), lamps: lamps.length, waits: waiting(k).filter((x) => !x.garden).length, outside: outside.size, out, silent, give: ok && ok.give, isLit, need, idling, gn, poster, lit, B, spoken, not: ((ok && ok.give && ok.give.silent) || []).length, dead: (ok && ok.give && ok.give.silent) || [], status: statusMode(k, h, lit), came };
  }
  silent(e) { const h = this.k._hass, s = h && h.states && h.states[e]; return !s || s.state === "unavailable" || s.state === "unknown"; }
  rooms(L) {
    const k = this.k, needs = new Map(); if (!k._chips) return;
    for (const p of L.need) { const g = needRoom(k, p); if (g && !(p.turnOff && !p.important)) (needs.get(g) || needs.set(g, []).get(g)).push(p); }
    for (const g of k._data.roomGroups) {
      const b = k._chips[g.id]; if (!b) continue;
      const v = needs.get(g.id), n = g.light.filter((e) => k._on(e)).length, t = g.temp && k._hass && k._hass.states[g.temp] ? tempHome(k._hass, k._hass.states[g.temp]) : NaN;
      const [tone, ik, text] = v ? ["viktig", v.length === 1 ? itemsIcon(k, v[0]) || "warning" : "warning", v.length === 1 ? (v[0].order === 5 && v[0].modeKey) || v[0].text : T(H, "{n} things need you", { n: v.length })]
        : n ? ["tand", "", turnOnTxt(n) + T(H, " of {n}", { n: g.light.length })]
        : g.light.length && g.light.every((e) => this.silent(e)) ? ["", "noSignal", T(H, "Not responding")]
        : ["", "", g.light.length ? T(H, "Off (light)") : Number.isFinite(t) ? `${String(Math.round(t * 10) / 10).replace(".", globalThis.sgD || ",")}°` : ""];
      const sig = tone + "|" + ik + "|" + text; if (b._rs === sig) continue; b._rs = sig;
      let e = b.querySelector(".rs"); if (!e) { const w = document.createElement("span"), nm = b.querySelector(".nm"); w.className = "chiptxt"; nm.before(w); e = document.createElement("span"); w.append(nm, e); }
      e.className = "rs " + tone; e.innerHTML = (ik ? icon(ik) : "") + `<span>${esc(text)}</span>`; e.setAttribute("aria-hidden", String(!v && !ik));
    }
  }

  html(L) {
    const k = this.k, info = `title="${esc(T(H, "More info"))}"`;
    const idling = L.idling.length && this.hand ? this.hand.note(L.idling.map((p) => p.keyName)) : "";
    const heading = esc(T(k._hass, k._needles ? "All rooms as a list" : "Rooms"));
    const roomTitle = `<section class="sg-avsnitt rumrubrik" aria-label="${heading}"><h3 aria-hidden="true">${heading}</h3></section>`;
    if (this.hk && this.hk.active()) return this.hk.html() + roomTitle;
    const says = (...type) => L.need.filter((p) => type.includes(p.type)).length;
    const chips = (L.status || []).filter((c) => c.id !== "isLit" && !(c.id === "incomplete" && L.not) && !(c.id === "read" && says("read") >= c.n) && !(c.id === "isOpen" && says("door", "windowPane") >= c.n));
    const under = L.B.under;   // one subject: since when, and how many sensors it rests on. What is coming up and the temperature have places of their own
    let out = statusChipsHtml(chips) + `<p class="mening" data-niva="${L.B.level}">${L.B.parts ? L.B.parts.map((p, i) => `<button type="button" data-b="place" data-i="${i}" data-key="place-${i}">${p.html}${icon("pil-h", { cls: "chev" })}</button>`).join("") : L.B.sentence}</p><p class="under">${esc(under + idling)}</p>`;
    let rows = L.need.slice(0, MAX_NEED).map((p) => {
      const n = esc(p.keyName);
      const action = p.turnOff ? button(T(H, "Turn off"), { small: true, attr: `data-b="turnOff" data-n="${n}" data-key="b-${n}"`, label: T(H, "Turn off {a}", { a: p.nameLabel || "" }).trim() }) : "";
      const always = k.isAdmin() && p.always ? p.always.map(([e, m]) => button(p.always.length > 1 ? T(H, "{m} always on", { m }) : T(H, "Always on"), { small: true, type: "spok", attr: `data-b="always" data-e="${esc(e)}"` })).join("") : "";
      const mode = p.modeKey ? `<span class="lage${p.important ? " viktig" : ""}">${esc(p.modeKey)}</span>` : "", name = String(p.heading || p.text);
      return row({ icon: itemsIcon(k, p) || "warning", tone: p.important ? "viktig" : p.turnOff ? "tand" : "", title: name.charAt(0).toUpperCase() + name.slice(1), sub: [mode, esc(p.cat || "")].filter(Boolean).join(" · "),
        attr: p.ent ? `data-b="show" data-e="${esc(p.ent)}" data-key="v-${n}" ${info}` : "", id: p.keyName, label: T(H, "More info about {a}", { a: p.text }), action: action + always + (this.hand ? this.hand.html(p) : "") });
    }).join("");
    if (L.not) {
      const dead = L.dead || [], h = H && H.states ? H : { ...H, states: {} };
      rows += row({ icon: "noSignal", title: dead.length === 1 ? silentWords(h, dead) : T(H, "{n} sensors not responding", { n: L.not }), sub: `<span class="lage">${esc(T(H, "Unknown state"))}</span>${dead.length ? " · " + esc(kinds(h, dead)) : ""}`, attr: 'data-b="silent" data-key="not"' });
    }
    const count = L.need.length + (L.not ? 1 : 0);
    const multi = L.poster && (L.need.length > MAX_NEED || L.poster.length > L.need.length) ? button(L.need.length ? T(H, "All in Check ({n})", { n: L.poster.length }) : T(H, "{n} can wait, in Check", { n: L.poster.length }), { type: "sekundar", icon: "trestle", attr: 'data-b="koll" data-key="koll"' }) : "";
    const thing = (L.poster || []).some((p) => p.type === "read" || p.type === "port") || says("door", "windowPane") ? button(T(H, "Security overview"), { type: "sekundar", icon: "read", label: T(H, "Security overview: doors, windows, locks and cameras"), attr: 'data-b="sakerhet" data-key="sakerhet"' }) : "";
    const ways = multi || thing ? `<div class="genv${rows ? "" : " ensam"}">${multi}${thing}</div>` : "";
    out += rows ? section("sgber-behov", T(H, "Needs you"), `<ul class="behov">${rows}</ul>${ways}`, { note: String(count) }) : ways;   // no heading over nothing: that all is well stands in the sentence at the top
    const en = k._fn && k._fn.activeOnes && k._fn.activeOnes.get("energy"), per = L.isLit.length && en && en.h && en.perRoom ? en.perRoom() : null;
    const litRows = L.isLit.slice(0, MAX_IS_LIT).map(({ g, p }) => {
      const note = litNote(H, p.map((e) => k._stat(e)), per && per.get(g.id) ? per.get(g.id).w : 0), id = esc(g.id);
      const img = represent(H, p).map((e) => lampImage(k, e)).find(Boolean), stat = { ...H, states: Object.fromEntries(p.map((e) => [e, k._stat(e)])) };
      return `<li class="lampor">${lampRow({ on: true, lead: `<span class="bilder tand" aria-hidden="true">${img ? `<img src="${img}" alt="">` : icon("lampa-pa")}</span>`, name: esc(g.nameLabel) + icon("pil-h", { cls: "chev" }),
        note: `${esc(turnOnTxt(p.length))}${esc(T(H, " of {n}", { n: g.light.length }))}${note ? " · " + esc(note) : ""}`, level: roomWord(stat, p, true), open: `data-b="room" data-g="${id}" data-key="r-${id}"`,
        sw: lampSwitch(true, `data-b="slackrum" data-g="${id}" data-key="s-${id}"`, T(H, "Lights in {a}", { a: g.nameLabel })) })}</li>`;
    }).join("");
    const more = L.isLit.length > MAX_IS_LIT ? `<p class="fler">${T(H, "+ {n} more rooms with lights on", { n: L.isLit.length - MAX_IS_LIT })}</p>` : "";
    const dead = L.silent ? T(H, "{n} not responding", { n: L.silent }) : "", lampNote = L.lamps && L.silent === L.lamps ? T(H, "The lights are not responding") : [L.lit ? L.out ? T(H, "{n} indoors", { n: L.lit }) : T(H, L.lit === 1 ? "1 light" : "{n} lights", { n: L.lit }) : L.lamps ? T(H, L.out ? "Off indoors" : "All off") : L.waits || L.outside ? "" : T(H, "No lights connected"), L.out ? T(H, "{n} outdoors", { n: L.out }) : "", L.waits ? T(H, "{n} lights without a room", { n: L.waits }) : "", dead].filter(Boolean).join(" · ");
    out += section("sgber-lyser", T(H, "On now"), litRows ? `<ul>${litRows}</ul>${more}` : "", { note: lampNote });
    const g = [];
    if (L.isLit.length) g.push(button(T(H, "Turn all off · {n} rooms", { n: L.isLit.length }), { type: "sekundar", icon: "lampItem", attr: 'data-b="slackallt" data-key="slackallt"' }));
    const open = L.gn && L.gn.unlocked ? L.gn.unlocked().length : 0;
    if (L.gn && (L.isLit.length || open) && !L.gn.running) g.push(button("Good night", { type: "sekundar", icon: "moon", label: open ? "Good night – asks about locking the door, then turns off the lit rooms, one at a time" : "Good night – turns off the lit rooms, one at a time", attr: 'data-b="goodnight" data-key="goodnight"' }));
    const tr = new Set(L.poster ? L.poster.map((p) => String(p.keyName)).filter((n) => n.startsWith("tant:")).map((n) => n.slice(5)) : []), hkN = (L.poster || []).length + L.isLit.filter((x) => !tr.has(x.g.id)).length;
    g.push(button(hkN ? T(H, hkN === 1 ? "House check · {n} item" : "House check · {n} items", { n: hkN }) : "House check", { type: "sekundar", icon: "trestle", label: hkN ? T(H, hkN === 1 ? "House check: go through {n} item that is open, unlocked or on" : "House check: go through {n} items that are open, unlocked or on", { n: hkN }) : "House check: everything is closed, locked and off", attr: 'data-b="huskoll" data-key="huskoll"' }));
    if (k._common) g.push(button("All switches in the house", { type: "sekundar", icon: "slider", attr: 'data-b="hela" data-key="hela"' }));
    if (g.length) out += section("sgber-genv", T(k._hass, "Shortcuts"), `<div class="genv">${g.join("")}</div>`);
    const came = L.came || [];
    out += section("sgber-kom", T(H, "Coming up"), came.length ? this.came.upcomingHtml(came, H) : "", { note: came.length ? "" : this.cameErr ? T(H, "Unknown") : this.came ? T(H, "Nothing in the next 24 hours") : "…" });
    out += roomTitle;
    return out;
  }

  update() {
    const k = this.k; if (!this.el) return;
    const turnedOn = k.getAttribute("data-design") === "2" && !(k._statusRow && k._statusRow.lr && k._statusRow.lr.hidden);
    if (this.el.hidden !== !turnedOn) this.el.hidden = !turnedOn;
    const dim = turnedOn && !!k._needles;
    if (k._chipsEl.classList.contains("tonad") !== dim) k._chipsEl.classList.toggle("tonad", dim);
    if (!turnedOn) return;
    const offline = k._hass?.connected === false || k._hass?.connection?.connected === false;
    const loading = !offline && (!k._data || !k._hass?.states);
    const groups = k._data?.roomGroups;
    const invalid = !Array.isArray(groups) || groups.some(group => !Array.isArray(group?.light));
    if (offline || loading || invalid) {
      this.L = null;
      this.wake([]);
      const message = offline ? "Connection lost. Reconnect to Home Assistant to use the controls."
        : loading ? "Loading the house. Reload the dashboard if this continues."
        : "Room data is incomplete. Check the saved drawing and reload the dashboard.";
      const html = `<p role="status">${esc(T(k._hass, message))}</p>`;
      if (this.html_ !== html) {
        this.el.setAttribute("aria-busy", String(loading));
        this.el.innerHTML = this.html_ = html;
      }
      return;
    }
    if (this.el.hasAttribute("aria-busy")) this.el.removeAttribute("aria-busy");
    const L = this.modeKey();
    this.L = L; this.tellPhone();
    // Locks, alarm and other warnings matter even before any room is drawn.
    const hint = groups.length ? "" : `<p role="status">${esc(T(k._hass, k._hass.user?.is_admin
      ? "No rooms yet. Open Design and choose Draw the house." : "No rooms yet. Ask an administrator to draw the house."))}</p>`;
    const html = hint + this.html(L); this.rooms(L); this.speak(L); if (html === this.html_) return;
    const a = k.shadowRoot.activeElement, keyName = a && this.el.contains(a) && a.dataset ? a.dataset.key : null;
    this.html_ = html; this.el.innerHTML = html;
    if (keyName) { const t = this.el.querySelector(`[data-key="${globalThis.CSS.escape(keyName)}"]`); (t || this.el.querySelector("button") || k._chipsEl).focus({ preventScroll: true }); }
  }

  /** A phone tells how much needs somebody also when this panel is folded away: the same number as in the heading. */
  tellPhone() { const L = this.L; if (L && this.k._phoneView) this.k._phoneView.need(L.need.length + (L.not ? 1 : 0), L.need.some((p) => p.important)); }

  speak(L) {
    if (!this.teller) return;
    const step = this.hk && this.hk.active() && /<(div|p)[^>]* data-say>([\s\S]*?)<\/\1>/.exec(this.hk.html());
    if (step) { const text = plain(step[2]); this.teller.tell(`check:${text}`, text, true); } else { const message = L.spoken?.level === "lamps" ? L.spoken : L.B; this.teller.tell(levelKey(message), plain(message.sentence)); }
  }

  // Beside the picture the panel scrolls by itself; the step can lie above what is shown of it.
  scroller(e) {
    for (e = e.parentElement; e; e = e.parentElement) if (/auto|scroll/.test(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight + 1) return e.getBoundingClientRect();
    return null;
  }

  // On a phone the picture stays put at the top and the page runs under it: the whole step has to lie between it and the edge of the screen.
  hkView() {
    const head = this.el.querySelector("[data-say]"), last = this.el.querySelector(".genv"), f = this.k._frame_el; if (!head || !last) return;
    const s = f && getComputedStyle(f), covered = s && s.position === "sticky" ? (parseFloat(s.top) || 0) + f.offsetHeight + (this.k._card?.querySelector?.(":scope>.sglr")?.offsetHeight || 0) : 0;
    const box = this.scroller(head), above = Math.max(covered, box ? box.top : 0), below = Math.min(innerHeight, box ? box.bottom : Infinity);
    if (head.getBoundingClientRect().top >= above && last.getBoundingClientRect().bottom <= below) return;
    head.style.scrollMarginTop = covered + 8 + "px"; head.scrollIntoView({ block: "start" });
  }

  async hkStart() {
    if (!(await this.hk.clear())) return;
    this.hk.startUp(this.L); this.html_ = ""; this.update(); this.hkView(); const t = this.el.querySelector('[data-key="hk-gor"],[data-key="hk-nasta"],[data-key="hk-slut"]'); if (t) t.focus({ preventScroll: true });
  }


  wake(times) {
    const now = Date.now(), next = times.length ? Math.min(...times) : 0;
    if (next === this.wakeT_) return; this.wakeT_ = next; clearTimeout(this.wakeT);
    if (next) this.wakeT = setTimeout(() => { this.wakeT_ = 0; this.html_ = ""; this.update(); }, Math.max(1000, next - now + 500));
  }

  // Escape would deselect the room and move focus to the picture behind the house check.
  keydown(e) { if (e.key === "Escape" && this.hk && this.hk.active()) e.stopPropagation(); }

  security() { return import("../security.js").then((m) => m.security(this.k).openUp()).catch(console.error); }
  /** Exactly the sensors that the row counts. A lock without an answer that is not among them is in the security overview. */
  openSilent(L) { const ids = (L.give && L.give.silent) || []; return ids.length ? import("../silent-list.js").then((m) => m.openSilent(this.k, ids)).catch(console.error) : this.security(); }

  click(e) {
    const b = e.target.closest("button[data-b]"); if (!b || !this.L) return;
    const k = this.k, L = this.L, s = k._control;
    if (b.dataset.b.startsWith("hk-")) { if (this.hk && this.hk.click(b, L)) { this.html_ = ""; this.update(); if (this.hk.active()) this.hkView(); else { const t = this.el.querySelector('[data-key="huskoll"]'); if (t) t.focus({ preventScroll: true }); } } return; }
    switch (b.dataset.b) {
      case "huskoll": { if (!this.hk) { import("../house-check.js").then((m) => { this.hk = new m.HouseCheck(k); this.hkStart(); }).catch((x) => console.error("sg-hus-3d: Huskoll", x)); return; }
        return this.hkStart(); }
      case "status": switch (b.dataset.mal) {
        case "alarm": if (b.dataset.e) k._moreInfo(b.dataset.e); return;
        case "silent": return this.openSilent(L);
        case "security": return this.security();
        default: if (k._mode) Promise.resolve(k._mode.swap("koll")).catch(console.error); return;
      }
      case "sakerhet": return this.security();
      case "silent": return this.openSilent(L);
      case "room": return k._chooseGroup(b.dataset.g, true);
      case "slackrum": { const x = L.isLit.find((y) => y.g.id === b.dataset.g); if (x && s) s.assign(x.p, false, { nameLabel: x.g.nameLabel, undo: true }); return; }
      case "slackallt": { if (k._touch6) { k._touch6.turnOffEverything(L.isLit, s); return; }
        const alla = L.isLit.flatMap((x) => x.p); if (alla.length && s) s.assign(alla, false, { nameLabel: "Whole house", undo: true }); return; }
      case "turnOff": { const p = L.need.find((x) => x.keyName === b.dataset.n); if (p && p.turnOff && s) s.assign(p.turnOff, false, { nameLabel: p.nameLabel, undo: true }); return; }
      // One thing: the picture goes to it. Several: the list they stand in, where each has a button of its own.
      case "place": { const p = L.B.parts?.[b.dataset.i]; if (!p) return; if (p.ents.length > 1 && k._mode) return void k._mode.swap("koll"); if (!k._flyToEnt(p.ents[0])) k._moreInfo(p.ents[0]); return; }
      case "show": if (b.dataset.e) k._moreInfo(b.dataset.e); return;
      case "koll": if (k._mode) k._mode.swap("koll"); return;
      case "hela": if (k._common) k._common.openUp(); return;
      case "goodnight": if (L.gn) { L.gn.startUp(); if (L.gn.button && L.gn.running) L.gn.button.focus({ preventScroll: true }); } return;
      case "always": return import("../motion-control.js").then((m) => m.controlAlways(k, b.dataset.e, s, () => { this.html_ = ""; this.update(); }));
      case "hand": case "paminn": { const p = L.need.find((x) => x.keyName === b.dataset.n); if (p && this.hand) (b.dataset.b === "hand" ? this.hand.press(p) : this.hand.remind(p)).catch(console.error); return; }
    }
  }
}
