

import { esc, number } from "../overview.js";
import { startSize } from "./land-sizes.js";
import { OPENING_STD } from "./opening-type.js";
import { ink, sample } from "./photo-sample.js";
import { say } from "./lang.js";
import { bodyIn, ceilingOf } from "./storey-heights.js";
import { isBroken, usualSlope } from "./roof-form.js";

const TYPE = { door: "Door", windowPane: "Window", garageDoor: "Garage door", slidingDoor: "Sliding door", glazing: "Glazed section", free: "Opening" };

export function rows(pl, h) {
  const r = [], vn = (w) => { const i = pl.wallList.indexOf(w); return say("Wall {n}", { n: i + 1 }); };
  if (!pl.plot) r.push(["plot", "The plot boundary is missing: measure the corners of the plot (or take them from the plot map)."]);
  else r.push(["plot:drawn", "The plot boundary is drawn: check its sides against a tape measure or the plot map. Until then its measures say about."]);
  if (pl.underlay.length) r.push(["underlay", "The walls are traced over an underlay: measure a few walls for real and check the scale."]);
  for (const x of pl.room) if (x.type !== "balcony" && x.ceilHeight == null) r.push(["rum:" + x.id, say("Ceiling height in {a}: measure floor to ceiling (default {b} m).", { a: x.nameLabel || say("a room without a name"), b: number(ceilingOf(bodyIn(pl, x), x.storey), 2) })]);
  for (const o of pl.openings) { const s = OPENING_STD[o.type], w = pl.wallList.find((q) => q.id === o.wall); if (s && w && startSize(h, o.type, s, o)) r.push(["opp:" + o.id, say("{a} in {b}: default dimensions ({c} × {d} m). Measure width and height.", { a: say(TYPE[o.type] || "Opening"), b: vn(w), c: number(o.width, 2), d: number(o.height, 2) })]); }
  for (const k of pl.bodyList || []) if (k.roof && /^(gableRoof|hipRoof|monoPitch)$/.test(k.roof.form) && k.roof.slope === 27) r.push(["tak:" + k.id, (pl.bodyList.length > 1 ? say("Roof pitch on {a}: default 27°. Measure the slope (or take it from an image).", { a: k.nameLabel || k.id }) : say("Roof pitch: default 27°. Measure the slope (or take it from an image)."))]);
    else if (k.roof && isBroken(k.roof.form) && !k.roof.panels && k.roof.slope === usualSlope(k.roof.form) && [k.roof.lower, k.roof.hip, k.roof.breakAt].every((v) => v == null)) r.push(["tak:" + k.id, pl.bodyList.length > 1 ? say("The roof of {a} has the usual measures for its shape. Measure both slopes and how high up they meet.", { a: k.nameLabel || k.id }) : say("The roof has the usual measures for its shape. Measure both slopes and how high up they meet.")]);
  return r;
}
export const remaining = (pl) => rows(pl).filter(([id]) => !(pl.measure || {})[id]);

export function html(pl, h) {
  const R = rows(pl, h), m = pl.measure || {}, remainingN = R.filter(([id]) => !m[id]).length;
  return `<legend>Measuring guide</legend>${R.length ? `<p class="rthj" role="status">${remainingN ? esc(say("{a} of {b} left to measure.", { a: remainingN, b: R.length })) : "Everything is measured."}</p><ul class="rtmg">${R.map(([id, t]) => `<li><label><input type="checkbox" data-mg="${esc(id)}"${m[id] ? " checked" : ""}> ${esc(t)}</label></li>`).join("")}</ul>` : `<p class="rthj">Nothing to measure right now.</p>`}
    <details><summary>Facade colour from a photo</summary><p class="rthj">Choose a wall and a photo, then tap the facade in the photo. The photo stays on this device. To use the keyboard, select a facade for the wall, then choose Custom colour.</p>
    <label for="rtmgv">Wall<select id="rtmgv">${pl.wallList.map((w, i) => `<option value="${esc(w.id)}">${esc(say("Wall {n}", { n: i + 1 }))}</option>`).join("")}</select></label>
    <label for="rtmgf">Choose a photo<input id="rtmgf" type="file" accept="image/*"></label><canvas id="rtmgc" hidden style="max-width:100%;touch-action:manipulation" role="img" aria-label="Photo: tap the facade to pick a colour"></canvas></details>`;
}

export function average(data) {
  let r = 0, g = 0, b = 0, n = data.length / 4;
  for (let i = 0; i < data.length; i += 4) { r += data[i]; g += data[i + 1]; b += data[i + 2]; }
  return "#" + [r, g, b].map((x) => Math.round(x / n).toString(16).padStart(2, "0")).join("");
}

export function draw(rt) {
  const f = rt.dlg.querySelector(".rtmg-f"); if (!f) return;
  const h = html(rt.plan, rt.k._hassLive || rt.k._hass); if (f.dataset.h === h) return; f.dataset.h = h;
  if (f.contains(rt.k.shadowRoot.activeElement)) return;
  f.innerHTML = h;
  f.onchange = (e) => {
    const t = e.target, pl = rt.plan;
    if (t.dataset.mg) { rt.before(); (pl.measure ||= {})[t.dataset.mg] = t.checked || undefined; if (!t.checked) delete pl.measure[t.dataset.mg]; if (!Object.keys(pl.measure).length) delete pl.measure; rt.after(""); rt.notify(t.checked ? "Marked as measured." : "Mark removed."); draw(rt); }
    if (t.id === "rtmgf" && t.files[0]) photo(rt, f, t.files[0]);
  };
}
function photo(rt, f, fil) {
  const image = new Image(), url = URL.createObjectURL(fil), c = f.querySelector("#rtmgc");
  image.onload = () => {
    const k = Math.min(1, 640 / image.width); c.width = Math.max(1, Math.round(image.width * k)); c.height = Math.max(1, Math.round(image.height * k)); c.hidden = false;
    const label = f.querySelector("#rtmg-sample") || document.createElement("output");
    label.id = "rtmg-sample";
    label.style.display = "none";
    label.hidden = true;
    c.after(label);
    c.getContext("2d").drawImage(image, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
    c.onclick = (e) => {
      const b = c.getBoundingClientRect(), x = Math.round((e.clientX - b.left) * c.width / b.width), y = Math.round((e.clientY - b.top) * c.height / b.height);
      const w = rt.plan.wallList.find((q) => q.id === f.querySelector("#rtmgv").value); if (!w) return;
      const colour = sample(c, x, y, average);
      label.style.cssText = "display:block;padding:.5em;font-weight:600";
      label.style.backgroundColor = colour;
      label.style.color = ink(colour);
      label.textContent = colour;
      label.hidden = false;
      rt.before(); w.facade ||= "puts"; w.colour = colour; rt.after(""); rt.drawSide(); rt.draw(); rt.notify(say("The facade colour {a} is set on the wall.", { a: colour }));
    };
    rt.notify("Tap the facade in the photo.");
  };
  image.onerror = () => { URL.revokeObjectURL(url); rt.notify("The photo could not be read.", true); };
  image.src = url;
}
