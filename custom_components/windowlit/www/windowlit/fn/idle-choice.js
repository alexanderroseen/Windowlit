

import { esc } from "../overview.js";
import { partOn } from "./part-on.js";
import { guestNote } from "./home-state.js";
import { partField, CHOICE } from "./parts.js";
import { limitWords } from "./home-units.js";
import { isSv, byName } from "./lang.js";
import { flagNote, landOf } from "./flag-days.js";
import { FLAGS } from "./flag-drawings.js";

import { mirrorParts, readName } from "./idle-names.js";

export const KEY = "sg_skarmslackare";
const BASE = Symbol("kortets egna val");
const GROUPS = [["Clock and date", ["vecka", "flaggdag", "advent", "dygn"]], ["Weather and sky", ["weather", "wind", "warning", "nederbord", "sun", "moon", "skyDome", "norrsken", "frost"]],
  ["Alarms, locks and events", ["behover", "larmvad", "ring", "isOpen", "lugn", "press", "battery", "atHome", "guest", "since", "camera", "kameraljus"]], ["Bus, bins, power and to-do", ["bus", "bussbild", "bussljus", "done", "waste", "karl", "todo", "robot", "mower", "own", "entry", "el", "elgraf"]],
  ["The house in the picture", ["windowPane", "night", "tradfram", "tradgard", "flaggstang"]]];
const clear = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : {});
const base = (k) => (k._config && k._config[BASE]) || k._config || {};
// "Only function" on this screen (night-mode.js): these parts are left out here. What is saved for all wall panels is not touched, so they are back when it is turned off.
const only = () => { try { return !!localStorage.getItem("sg_only_function"); } catch (e) { return false; } };
const QUIET = mirrorParts({ vila_nederbord: false, vila_skyDome: false, vila_norrsken: false, vila_frost: false });
const add = (k, v) => { const b = base(k); k._idleHome = clear(v); k._config = { ...b, ...mirrorParts(k._idleHome), ...(only() ? QUIET : {}), [BASE]: b }; };

export async function apply(k) {
  try { add(k, await k._readOut(KEY)); } catch (e) { if (only() || k._idleHome) add(k, k._idleHome); return; }
  if (k._idleFollow || !k.follow) return;
  k._idleFollow = k.follow(KEY, (v) => { add(k, v); const s = k._rest; if (s && s.idling) { if (k._fn) k._fn.apply(); s.thePicture(); s.update(); } });
}

async function show(I) {
  const k = I.k; await I.close(true);
  if (k._rest) return k._rest.fallAsleep(false);
  const { IdleCard } = await import("./idle-card.js");
  const p = (k._rest = new IdleCard(k)), wakeUp = p.wakeUp.bind(p);
  p.wakeUp = () => { p.wakeUp = wakeUp; p.tidy(); if (k._rest === p) k._rest = null; k._restoreView(true); };
  p.start();
}

export async function panel(I, el) {
  const k = I.k; let v;
  try { v = clear(await k._readOut(KEY)); } catch (e) { el.innerHTML = `<p class="fnom">Could not read the screensaver settings.</p>`; return; }
  const sv = isSv(k._hassLive || k._hass), T = (s, e) => esc(sv ? s : e), { turnedOn, ent } = partField({ mower: Object.keys((k._hassLive || k._hass)?.states || {}).some((x) => x.startsWith("lawn_mower.")) });
  const parts = Object.fromEntries(turnedOn.map((f) => [f[0].slice(5), f]));
  const st = () => ((k._hassLive || k._hass) || {}).states || {};
  const nameLabel = (id) => (((st()[id] || {}).attributes) || {}).friendly_name || id;
  const c = () => ({ ...base(k), ...mirrorParts(v) });

  const help = (f) => { const x = f[5].replace(/ Default: (on|off)\.$/, ""); return x.includes("°C") ? limitWords(k._hassLive || k._hass, x) : x; };
  const note = (id) => { const h = k._hassLive || k._hass, s = /^flagg(dag|stang)$/.test(id) ? flagNote(h, c(), id, !!FLAGS[landOf(h)]) : ""; return s && `<span class="fnb">${esc(s)}</span>`; };
  const breaker = (id) => {
    const f = parts[id]; if (!f) return ""; const p = partOn(c(), id, k._hassLive || k._hass);
    return `<label class="fnrad"><input type="checkbox" role="switch" data-del="${id}"${p ? " checked" : ""}><span><span class="fnn">${T(f[2], f[3])}</span><span class="fnpa" aria-hidden="true">${p ? "ON" : "OFF"}</span><span class="fnb">${T(f[4].replace(/ Standard: (på|av)\.$/, ""), help(f))}</span>${note(id)}</span></label>`;
  };
  const rad = (id, label, inner, help) => `<div class="fnval"><label for="${id}">${label}</label>${inner}</div>${help ? `<p class="fnom">${help}</p>` : ""}`;
  const choice = (now, itemList) => itemList.map(([x, n]) => `<option value="${esc(x)}"${x === now ? " selected" : ""}>${esc(n)}</option>`).join("");
  const source = ([key, sel, s, e, hs, he]) => {
    const id = "sk-" + key, now = c()[key];
    if (sel.color_rgb) {
      const hex = Array.isArray(now) ? "#" + now.map((x) => x.toString(16).padStart(2, "0")).join("") : "#1565c0";
      return rad(id, T(s, e), `<input type="color" id="${id}" data-color="${key}" value="${hex}">${Array.isArray(now) ? `<button type="button" data-sk="nollfarg">Automatic colour</button>` : ""}`, T(hs, he));
    }
    if (!sel.entity) return rad(id, T(s, e), `<input type="text" id="${id}" data-key="${key}" maxlength="12" value="${esc(now || "")}" autocomplete="off">`, T(hs, he));
    const dom = [].concat(sel.entity.domain), alla = Object.keys(st()).filter((x) => dom.includes(x.split(".")[0])).map((x) => [x, nameLabel(x)]).sort((a, b) => byName(a[1], b[1]));
    if (sel.entity.multiple) {
      const chosen = [].concat(now || []);
      return `<div role="group" aria-label="${T(s, e)}">${chosen.map((x, i) => `<div class="fnval"><span class="fnn">${esc(nameLabel(x))}</span><button type="button" data-sk="away" data-key="${key}" data-i="${i}" aria-label="${T("Remove", "Remove")} ${esc(nameLabel(x))}">${T("Remove", "Remove")}</button></div>`).join("")}
        ${rad(id, T(s, e), `<select id="${id}" data-lagg="${key}">${choice("", [["", sv ? (chosen.length ? "Add …" : "Automatic") : (chosen.length ? "Add …" : "Automatic")], ...alla.filter((a) => !chosen.includes(a[0]))])}</select>`)}</div>`;
    }
    if (now && !alla.some((a) => a[0] === now)) alla.push([now, nameLabel(now)]);
    return rad(id, T(s, e), `<select id="${id}" data-key="${key}">${choice(now || "", [["", sv ? "Automatic" : "Automatic"], ...alla])}</select>`, key === "guest_ent" ? esc(guestNote(k._hassLive || k._hass, c())) : "");
  };

  const draw = (focus) => {
    const held = focus && I.panel && I.panel.hold && I.panel.hold();
    el.innerHTML = `<fieldset><legend>The screensaver</legend>
      <p class="fnom">This is what you see on the wall tablet when nobody is touching it. The choices apply to all wall tablets in the house and are saved immediately.</p>
      <div class="fnval"><button type="button" data-sk="show">Show the screensaver now</button></div>
      <p class="fnom">Tap the picture to come back.</p>
      ${only() ? `<p class="fnom">Only function is on for this screen, under Appearance. Rain and snow, the sky, northern lights and frost are left out here, whatever is chosen below.</p>` : ""}
      ${GROUPS.map(([g, ids]) => I.slopeDir("sk-" + g, esc(g), ids.map(breaker).join(""))).join("")}
      ${I.slopeDir("sk-bild", "Text, picture and camera", CHOICE.map(([key, s, e, hs, he, itemList]) => rad("sk-" + key, T(s, e), `<select id="sk-${key}" data-key="${key}">${choice(c()[key] || itemList[0][0], itemList.map(([x, a, b]) => [x, sv ? a : b]))}</select>`, T(hs, he))).join(""))}
      ${I.slopeDir("sk-kallor", "Where the information comes from", `<p class="fnom">Automatic is usually enough. Choose yourself if the wrong thing is shown.</p>${ent.map(source).join("")}`)}
      ${Object.keys(v).length ? `<div class="fnval"><button type="button" data-sk="noll">Reset to default</button></div>` : ""}</fieldset>`;
    const f = focus && el.querySelector(focus); if (f) f.focus({ preventScroll: true });
    if (held) held();
  };
  const save = async (others, focus) => {
    try { let fresh; await k._others(KEY, (x) => ({ write: (fresh = others({ ...clear(x) })) })); v = fresh; add(k, v); draw(focus); I.status(sv ? "Sparat." : "Saved."); }
    catch (e) { console.error("sg-hus-3d: the screensaver's choice", e); draw(focus); I.status(sv ? "Could not save. Only an administrator can change this." : "Could not save. Only administrators can change this."); }
  };
  const assign = (key, varde, focus) => save((x) => { delete x[readName(key)]; if (varde === "" || (Array.isArray(varde) && !varde.length)) delete x[key]; else x[key] = varde; return x; }, focus);
  el.addEventListener("change", (e) => {
    const t = e.target, d = t.dataset; e.stopPropagation();
    if (d.del) assign("vila_" + d.del, t.checked, `[data-del="${d.del}"]`);
    else if (d.lagg && t.value) assign(d.lagg, [...[].concat(c()[d.lagg] || []), t.value], "#" + t.id);
    else if (d.color) assign(d.color, [1, 3, 5].map((i) => parseInt(t.value.slice(i, i + 2), 16)), "#" + t.id);
    else if (d.key) assign(d.key, t.value.trim(), "#" + t.id);
  });
  el.addEventListener("click", (e) => {
    const b = e.target.closest("button[data-sk]"); if (!b) return; e.stopPropagation();
    const what = b.dataset.sk;
    if (what === "show") show(I).catch((x) => console.error("sg-hus-3d: provvisningen", x));
    else if (what === "noll") save(() => ({}), '[data-sk="show"]');
    else if (what === "nollfarg") assign("bussfarg", "", "#sk-bussfarg");
    else if (what === "away") { const keyName = b.dataset.key; assign(keyName, [].concat(c()[keyName] || []).filter((_, i) => i !== Number(b.dataset.i)), "#sk-" + keyName); }
  });
  draw();
}
