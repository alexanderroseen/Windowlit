// UX-1215-SL: skärmsläckarens val i kortet (⚙ Inställningar → Skärmsläckare), i stället för HA:s kortredigerare.
// Valen gäller alla väggplattor i huset, sparas i sg_skarmslackare (bara admin skriver) och går före kortets YAML.
// Lat: laddas av fn/vilotavla.js (vilan) och fn/installningar.js.
import { esc } from "../oversikt.js";
import { partField, partOn, CHOICE } from "./delar.js";
import { isSv } from "./sprak.js";

export const KEY = "sg_skarmslackare";
const BASE = Symbol("kortets egna val");
const GROUPS = [["Klocka och datum", ["vecka", "flaggdag", "advent", "dygn"]], ["Väder och himmel", ["weather", "wind", "warning", "nederbord", "sun", "moon", "skyDome", "norrsken", "frost"]],
  ["Larm, lås och det som händer", ["behover", "larmvad", "ring", "isOpen", "lugn", "press", "battery", "atHome", "guest", "since", "camera", "kameraljus"]], ["Buss, sopor, el och att göra", ["bus", "bussbild", "bussljus", "done", "waste", "karl", "todo", "robot", "own", "entry", "el", "elgraf"]],
  ["Huset i bilden", ["windowPane", "night", "tradfram", "tradgard", "flaggstang"]]];
const clear = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : {});
const base = (k) => (k._config && k._config[BASE]) || k._config || {};
const add = (k, v) => { const b = base(k); k._config = { ...b, ...clear(v), [BASE]: b }; };

/** lägger de sparade valen över kortets och följer ändringar från andra skärmar */
export async function apply(k) {
  try { add(k, await k._readOut(KEY)); } catch (e) { return; }
  if (k._idleFollow || !k.follow) return;
  k._idleFollow = k.follow(KEY, (v) => { add(k, v); const s = k._rest; if (s && s.idling) { if (k._fn) k._fn.apply(); s.thePicture(); s.update(); } });
}

async function show(I) {
  const k = I.k; await I.close(true);
  if (k._rest) return k._rest.fallAsleep(false);
  const { IdleCard } = await import("./vilokort.js");
  const p = (k._rest = new IdleCard(k)), wakeUp = p.wakeUp.bind(p);
  p.wakeUp = () => { p.wakeUp = wakeUp; p.tidy(); if (k._rest === p) k._rest = null; k._restoreView(true); };   // trycket avslutar provvisningen och huset står som förut
  p.start();
}

export async function panel(I, el) {
  const k = I.k; let v;
  try { v = clear(await k._readOut(KEY)); } catch (e) { el.innerHTML = `<p class="fnom">Skärmsläckarens val kunde inte läsas.</p>`; return; }
  const sv = isSv(k._hassLive || k._hass), T = (s, e) => esc(sv ? s : e), { turnedOn, ent } = partField();
  const parts = Object.fromEntries(turnedOn.map((f) => [f[0].slice(5), f]));
  const st = () => ((k._hassLive || k._hass) || {}).states || {};
  const nameLabel = (id) => (((st()[id] || {}).attributes) || {}).friendly_name || id;
  const c = () => ({ ...base(k), ...v });

  const breaker = (id) => {
    const f = parts[id]; if (!f) return ""; const p = partOn(c(), id);
    return `<label class="fnrad"><input type="checkbox" role="switch" data-del="${id}"${p ? " checked" : ""}><span><span class="fnn">${T(f[2], f[3])}</span><span class="fnpa" aria-hidden="true">${p ? "PÅ" : "AV"}</span><span class="fnb">${T(f[4].replace(/ Standard: (på|av)\.$/, ""), f[5].replace(/ Default: (on|off)\.$/, ""))}</span></span></label>`;
  };
  const rad = (id, label, inner, help) => `<div class="fnval"><label for="${id}">${label}</label>${inner}</div>${help ? `<p class="fnom">${help}</p>` : ""}`;
  const choice = (now, itemList) => itemList.map(([x, n]) => `<option value="${esc(x)}"${x === now ? " selected" : ""}>${esc(n)}</option>`).join("");
  const source = ([key, sel, s, e, hs, he]) => {
    const id = "sk-" + key, now = c()[key];
    if (sel.color_rgb) {
      const hex = Array.isArray(now) ? "#" + now.map((x) => x.toString(16).padStart(2, "0")).join("") : "#1565c0";
      return rad(id, T(s, e), `<input type="color" id="${id}" data-farg="${key}" value="${hex}">${Array.isArray(now) ? `<button type="button" data-sk="nollfarg">Automatisk färg</button>` : ""}`, T(hs, he));
    }
    if (!sel.entity) return rad(id, T(s, e), `<input type="text" id="${id}" data-nyckel="${key}" maxlength="12" value="${esc(now || "")}" autocomplete="off">`, T(hs, he));
    const dom = [].concat(sel.entity.domain), alla = Object.keys(st()).filter((x) => dom.includes(x.split(".")[0])).map((x) => [x, nameLabel(x)]).sort((a, b) => a[1].localeCompare(b[1], "sv"));
    if (sel.entity.multiple) {
      const chosen = [].concat(now || []);
      return `<div role="group" aria-label="${T(s, e)}">${chosen.map((x, i) => `<div class="fnval"><span class="fnn">${esc(nameLabel(x))}</span><button type="button" data-sk="away" data-nyckel="${key}" data-i="${i}" aria-label="${T("Ta bort", "Remove")} ${esc(nameLabel(x))}">${T("Ta bort", "Remove")}</button></div>`).join("")}
        ${rad(id, T(s, e), `<select id="${id}" data-lagg="${key}">${choice("", [["", sv ? (chosen.length ? "Lägg till …" : "Automatiskt") : (chosen.length ? "Add …" : "Automatic")], ...alla.filter((a) => !chosen.includes(a[0]))])}</select>`)}</div>`;
    }
    if (now && !alla.some((a) => a[0] === now)) alla.push([now, nameLabel(now)]);
    return rad(id, T(s, e), `<select id="${id}" data-nyckel="${key}">${choice(now || "", [["", sv ? "Automatiskt" : "Automatic"], ...alla])}</select>`);
  };

  const draw = (focus) => {
    el.innerHTML = `<fieldset><legend>Skärmsläckaren</legend>
      <p class="fnom">Det här ser man på väggplattan när ingen rör den. Valen gäller alla väggplattor i huset och sparas direkt.</p>
      <div class="fnval"><button type="button" data-sk="show">Visa skärmsläckaren nu</button></div>
      <p class="fnom">Tryck på bilden för att komma tillbaka.</p>
      ${GROUPS.map(([g, ids]) => I.slopeDir("sk-" + g, esc(g), ids.map(breaker).join(""))).join("")}
      ${I.slopeDir("sk-bild", "Texten, bilden och kameran", CHOICE.map(([key, s, e, hs, he, itemList]) => rad("sk-" + key, T(s, e), `<select id="sk-${key}" data-nyckel="${key}">${choice(c()[key] || itemList[0][0], itemList.map(([x, a, b]) => [x, sv ? a : b]))}</select>`, T(hs, he))).join(""))}
      ${I.slopeDir("sk-kallor", "Varifrån uppgifterna kommer", `<p class="fnom">Automatiskt räcker oftast. Välj själv om fel sak visas.</p>${ent.map(source).join("")}`)}
      ${Object.keys(v).length ? `<div class="fnval"><button type="button" data-sk="noll">Återställ till standard</button></div>` : ""}</fieldset>`;
    const f = focus && el.querySelector(focus); if (f) f.focus({ preventScroll: true });
  };
  const save = async (others, focus) => {
    try { let fresh; await k._others(KEY, (x) => ({ write: (fresh = others({ ...clear(x) })) })); v = fresh; add(k, v); draw(focus); I.status(sv ? "Sparat." : "Saved."); }
    catch (e) { console.error("sg-hus-3d: skärmsläckarens val", e); draw(focus); I.status(sv ? "Det gick inte att spara. Bara admin kan ändra." : "Could not save. Only admins can change this."); }
  };
  const assign = (key, varde, focus) => save((x) => { if (varde === "" || (Array.isArray(varde) && !varde.length)) delete x[key]; else x[key] = varde; return x; }, focus);
  el.addEventListener("change", (e) => {
    const t = e.target, d = t.dataset; e.stopPropagation();
    if (d.part) assign("vila_" + d.part, t.checked, `[data-del="${d.part}"]`);
    else if (d.add && t.value) assign(d.add, [...[].concat(c()[d.add] || []), t.value], "#" + t.id);
    else if (d.colour) assign(d.colour, [1, 3, 5].map((i) => parseInt(t.value.slice(i, i + 2), 16)), "#" + t.id);
    else if (d.keyName) assign(d.keyName, t.value.trim(), "#" + t.id);
  });
  el.addEventListener("click", (e) => {
    const b = e.target.closest("button[data-sk]"); if (!b) return; e.stopPropagation();
    const what = b.dataset.sk;
    if (what === "show") show(I).catch((x) => console.error("sg-hus-3d: provvisningen", x));
    else if (what === "noll") save(() => ({}), '[data-sk="show"]');
    else if (what === "nollfarg") assign("bussfarg", "", "#sk-bussfarg");
    else if (what === "away") { const keyName = b.dataset.nyckel; assign(keyName, [].concat(c()[keyName] || []).filter((_, i) => i !== Number(b.dataset.i)), "#sk-" + keyName); }
  });
  draw();
}
