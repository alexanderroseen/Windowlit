/* Which signs are shown in the 3D picture: one switch for each sort, and one for each thing in it. The only place where this is chosen; opened from Settings, Appearance.
   What is hidden is kept in this browser (signHidden in overview.js). A sort that is hidden hides all of it, and the choices for each thing are there again when it is shown. */
import { SIGNS, esc, setSign, showSigns, signHidden, signOn } from "../overview.js";
import { linked } from "./inred-ha.js";
import { workOf } from "./item-state.js";
import { say, byName as order } from "./lang.js";
import { foldRow } from "./fold-row.js";

const NO_SIGN = /^(show|gauge|leak)$/;   // a lamp of its own, a value in words, or a warning that is never hidden
const TEXT = { work: "A leak or a fault is always shown.", sun: "Shown when the path of the sun is on." };
const byName = (a, b) => order(a.name, b.name);

/** The solar panels and the home battery, when they have a place in the drawing: their signs stand on the lines of where the power goes. */
const giversOf = (energy) => { const g = energy?.c && energy.meterPlace() && energy.givers ? energy.givers() : {}; return [["sun", "Solar panels"], ["battery", "Home battery"]].filter(([n]) => g[n] && energy.place(g[n])).map(([n, name]) => ({ id: g[n], name: say(name) })); };

/** The sorts that this home has, each with its things: [{ sort, name, one: [{ id, name }] }]. The three oldest sorts are always there. */
export function signsOf(k, hidden = signHidden()) {
  const on = (id) => k._fn?.activeOnes?.get(id), energy = on("energy"), climate = on("climate"), robots = on("robots"), pets = on("pets"), cameras = on("cameras");
  const one = {
    power: [...(energy?.c && energy.meterPlace() ? [{ id: "meter", name: say("The electricity meter") }] : []), ...giversOf(energy), ...(energy?.appliances || []).filter((x) => energy.place(x.id)).map((x) => ({ id: x.id, name: x.nameLabel })).sort(byName)],
    indoor: (climate?.room || []).filter((r) => r.finns).map((r) => ({ id: r.gr.id, name: r.gr.nameLabel })).sort(byName),
    work: Object.entries({ ...k._data?.planItems, ...k._fmStorage }).map(([id, raw]) => [id, linked(raw)]).filter(([, f]) => f.ent && workOf(f.type, f.ent) && !NO_SIGN.test(workOf(f.type))).map(([id, f]) => ({ id, name: f.nameLabel || k._name(f.ent) })).sort(byName),
    pets: (pets?.pets || []).map((p) => ({ id: p.id, name: pets.name(p) })).sort(byName),
    cameras: (cameras?.custom || []).map((c) => ({ id: c.id, name: c.nameLabel || k._name(c.id) })).sort(byName),
    robots: (robots?.itemList || []).map((r) => ({ id: r.id, name: r.nameLabel })).sort(byName),
  };
  const has = { power: true, indoor: true, outdoor: true, work: one.work.length, robots: one.robots.length, pets: one.pets.length, cameras: one.cameras.length, bus: on("bus")?.o, sun: on("sun") };
  return SIGNS.filter(([sort]) => has[sort] || hidden.some((x) => x === sort || x.startsWith(sort + ":"))).map(([sort, name]) => {
    const l = one[sort] || [], known = new Set(l.map((x) => x.id));
    // hidden, but its function is off or its sensor is away right now: it can still be shown again
    const away = hidden.filter((x) => x.startsWith(sort + ":")).map((x) => x.slice(sort.length + 1)).filter((id) => !known.has(id));
    return { sort, name, one: [...l, ...away.map((id) => ({ id, name: k._hass?.states?.[id]?.attributes?.friendly_name || (k._data?.roomGroups || []).find((g) => g.id === id)?.nameLabel || id }))] };
  });
}

const row = (key, name, on, text = "") => `<label class="fnrad"><input type="checkbox" role="switch" data-skylt="${esc(key)}"${on ? " checked" : ""}><span><span class="fnn">${name}</span><span class="fnpa" aria-hidden="true">${on ? "SHOWN" : "HIDDEN"}</span><span class="fnb">${text}</span></span></label>`;
/** The part of Settings. setting: k and status(text), and isOpen, which remembers what is folded out. */
export function mount(setting, el) {
  const k = setting.k;
  const draw = (focus) => {
    const h = signHidden(), sorts = signsOf(k, h), seen = sorts.filter((s) => signOn(s.sort, null, h)).length;
    el.innerHTML = foldRow(setting.isOpen, "signs", "<span>3D labels</span>", esc(say("{n} of {m} shown", { n: seen, m: sorts.length })), `${sorts.map(({ sort, name, one }) => {
      const on = signOn(sort, null, h), shown = one.filter((x) => signOn(sort, x.id, h)).length, grp = "skylt-" + sort;
      return row(sort, esc(name), on, TEXT[sort] || "") + (on && (one.length > 1 || shown < one.length) ? `<details data-grp="${grp}"${setting.isOpen.has(grp) ? " open" : ""}><summary><span>${esc(say("Choose which: {n} of {m} shown", { n: shown, m: one.length }))}</span></summary><div role="group" style="padding-inline-start:20px" aria-label="${esc(say(name))}">${one.map((x) => row(`${sort}:${x.id}`, esc(x.name), signOn(sort, x.id, h))).join("")}</div></details>` : "");
    }).join("")}<p class="fnom">Applies to this browser. The glow and floor colours stay visible.</p>`);
    if (focus) [...el.querySelectorAll("[data-skylt]")].find((i) => i.dataset.skylt === focus)?.focus({ preventScroll: true });
  };
  el.addEventListener("change", (e) => {
    const key = e.target.dataset.skylt, on = e.target.checked; if (!key) return; e.stopPropagation();
    if (!setSign(key, on)) { e.target.checked = !on; return setting.status("Cannot be saved in this browser."); }
    showSigns(k._scen); k._drawNow(); draw(key); setting.status(on ? "The sign is shown." : "The sign is hidden.");
  });
  draw();
}
