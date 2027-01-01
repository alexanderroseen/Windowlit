/* The box in the drawing tool where a drawing is saved under a name, compared with the one of now, and taken back. What is kept and what comes along: drawing-names.js, the picture: plan-diff-picture.js.
   rt = the drawing tool. Taking one back is one step of Undo, and nothing in the home is changed until the drawing is saved there. A name is saved at once. */
import { ask, atClose, closeDialog } from "./style.js";
import { swipeAway } from "./sheet-swipe.js";
import { CSS } from "./plan-paste.js";
import { codeOf } from "./drawing-code.js";
import { LENGTH, add, change, listOf, pair, read, room, sameAs, takenBack, without } from "./drawing-names.js";
import { changePicture, numbered } from "./plan-diff-picture.js";
import { filMethods } from "./drawer-file.js";
import { groundStorey } from "./storey-name.js";
import { dateLoc, say, why } from "./lang.js";
import { esc } from "../overview.js";

const WHY = { empty: "Enter a name first.", name: "There is a drawing with that name already. Choose another name: one that is saved is never changed.", nothing: "There is nothing drawn to save.", many: "There is no room for more drawings. Remove one of them first.", full: "There is no room for this drawing. Remove one of the others first." };
const OWN = `<style>.ppruta .dnl{list-style:none;margin:0 0 12px;padding:0}.ppruta .dnl li{margin:0 0 8px;padding:8px 12px;border:1px solid var(--sg-kant);border-radius:var(--sg-r)}.dnl b{display:block;overflow-wrap:anywhere}.dnl small{display:block;color:var(--sg-text-2);margin:0 0 8px}.dnl .pprad{margin:0}.ppruta input[type=text]{box-sizing:border-box;width:100%;min-height:44px;margin:0 0 8px;padding:0 10px;font:inherit;color:var(--sg-text);background:var(--sg-kontroll);border:1px solid var(--sg-kant);border-radius:var(--sg-r)}.ppruta input[type=text]:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px}</style>`;
const button = (what, text, more = "") => `<button type="button" data-dn="${what}"${more}>${esc(text)}</button>`, field = (id, label, value = "", hint = "") => `<label for="${id}">${esc(label)}</label><input type="text" id="${id}" maxlength="${LENGTH}" autocomplete="off" value="${esc(value)}"${hint ? ` placeholder="${esc(hint)}"` : ""}>`, kB = (n) => String(Math.ceil(n / 1000));

/** The first page. */
export function listHtml(value, code, { when, said = "", typed = "" }) {
  const all = listOf(value), r = room(value);
  return `<h2 id="dn-h" tabindex="-1">${esc(say("Drawings with a name"))}</h2><p class="pps" role="status">${esc(said)}</p>
    <p>${esc(say("Save the drawing as it is now, for example before you rebuild. It stays as it is however much the house is changed, and you can see what is different or go back to it."))}</p>
    ${code ? `${field("dn-n", say("Name"), typed, say("Before the renovation"))}<div class="pprad">${button("save", say("Save under this name"), ' class="ppja sg-knapp primar" data-pp')}</div><p>${esc(say("The drawing has the code {a} now. The code stands beside the date on every paper.", { a: code }))}</p>` : `<p>${esc(say(WHY.nothing))}</p>`}
    ${all.length ? `<ul class="dnl">${all.map((x) => `<li><b>${esc(x.name)}</b><small>${esc([when(x.at), x.code, x.code === code ? say("the same as now") : ""].filter(Boolean).join(" · "))}</small><div class="pprad">${button("look", say("Compare with now"), ` data-id="${esc(x.id)}" aria-label="${esc(say("Compare {a} with now", { a: x.name }))}"`)}${button("remove", say("Remove"), ` data-id="${esc(x.id)}" aria-label="${esc(say("Remove {a}", { a: x.name }))}"`)}</div></li>`).join("")}</ul>` : ""}
    <p>${esc(say("{n} of {m} drawings. They take {a} of {b} kB.", { n: r.n, m: r.most, a: kB(r.bytes), b: kB(r.of) }))}</p><div class="pprad ppslut">${button("close", say("Close"))}</div>`;
}
/** What a link that goes away is called. */
const goneText = (now, gone, names) => [...gone.room.map((r) => r.nameLabel || say("a room without a name")), ...gone.openings.map((o) => names.nameOf(now, o)), ...[...gone.lines, ...gone.tree].map((x) => x.ent)].join(", ");
/** One of them beside the drawing of now, and what happens if it is taken back. first: the name that the drawing of now gets, or null when it is kept already. */
export function lookHtml(plan, entry, { when, names, areaOf, first = null, said = "" }) {
  const [was, is] = pair(plan, entry), P = changePicture(was, is, { ...names, areaOf, before: entry.name, after: say("Now") }), { gone } = takenBack(plan, entry), lost = goneText(plan, gone, names), n = P.parts.length;
  const back = [say("The walls, rooms, doors, windows, floors, roof and plot become as they were then."), say("The furniture, the lamps, the devices and the photos stay where they are now, and so does the picture you trace."), say("Rooms, doors and windows that are in both drawings keep the areas and sensors they have now."), lost ? say("Not in that drawing, and without their link if you go back: {a}.", { a: lost }) : "", say("Undo brings back the drawing you have now. The home is changed only when you save the drawing.")].filter(Boolean);
  return { P, html: `<h2 id="dn-h" tabindex="-1">${esc(entry.name)}</h2><p>${esc(`${when(entry.at)} · ${entry.code}`)}</p><p class="pps" role="status">${esc(said)}</p>${n ? `${P.html}<h3>${esc(say("Changed since then ({n})", { n }))}</h3>${numbered(P.parts.map((p) => p.t))}<h3>${esc(say("If you go back to it"))}</h3><ul>${back.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>${first == null ? "" : `<label class="ppmed"><input type="checkbox" data-dn-first checked>${esc(say("First save the drawing of now under a name"))}</label>${field("dn-f", say("Name"), first)}`}` : `<p>${esc(say("Nothing has been changed since then."))}</p>`}
    <div class="pprad ppslut">${button("list", say("Back"))}${n ? button("back", say("Go back to this drawing"), ' class="ppja sg-knapp primar" data-pp') : ""}</div>` };
}
/** Puts a drawing that was kept in the place of the one that is drawn: one step of Undo. */
export function goBack(rt, entry) {
  const { plan } = takenBack(rt.drawingPart(rt.plan), entry); rt.before(); rt.restore(JSON.stringify(plan)); rt.groundWas = null; rt.comparing = null; rt.departure = new Set(); rt.storey = Math.min(rt.storey, (rt.plan.storeys || 1) - 1); if (rt.storey < 0) rt.storey = groundStorey(rt.plan);
  rt.adapt(); rt.after(say("The drawing is {a} again. Undo brings back the one you had. Save the drawing to use it.", { a: entry.name }));
}

export async function open(rt) {
  const k = rt.k, source = await k._source(), h = k._hassLive || k._hass, when = (t) => new Date(t).toLocaleDateString(dateLoc(h), { year: "numeric", month: "long", day: "numeric" }), names = filMethods.namesFor.call(rt), areaOf = (id) => h?.areas?.[id]?.name;
  let value = (await read(source)).value, at = null, busy = false; if (!rt.dlg?.open || !rt.plan) return;
  const d = document.createElement("dialog"), q = (s) => d.querySelector(s), before = rt.k.shadowRoot?.activeElement; d.className = "ppruta"; d.setAttribute("aria-labelledby", "dn-h");
  const write = (html, focus = "#dn-h") => { d.innerHTML = `<style>${CSS}</style>${OWN}${html}`; q(focus)?.focus(); }, entry = () => listOf(value).find((x) => x.id === at);
  const list = (said = "", typed = "", focus) => { at = null; write(listHtml(value, codeOf(rt.plan), { when, said, typed }), focus); };
  const free = (n) => { const used = new Set(listOf(value).map((x) => x.name.toLowerCase())); let s = n; for (let i = 2; used.has(s.toLowerCase()); i++) s = `${n} (${i})`; return s; };
  const look = (id, said = "", first = null, focus) => { at = id; const x = entry(); if (!x) return list(say("That drawing has been removed on another screen.")); write(lookHtml(rt.plan, x, { when, names, areaOf, said, first: sameAs(value, rt.plan) ? null : first ?? free(say("Drawing {a}", { a: when(Date.now()) })) }).html, focus); };
  const keep = async (name) => { const r = await change(source, (v) => add(v, rt.plan, name)); value = r.now; return r.why ? say(WHY[r.why]) : ""; };
  const press = async (what, id) => {
    if (what === "close") return closeDialog(d); if (what === "list") return list(); if (what === "look") return look(id);
    if (what === "save") { const typed = q("#dn-n").value, no = await keep(typed); return no ? list(no, typed, "#dn-n") : list(say("Saved.")); }
    if (what === "remove") { const x = listOf(value).find((y) => y.id === id); if (!x || !(await ask(k, { title: say("Remove {a}?", { a: x.name }), text: "The house is not changed. The drawing that was saved under this name cannot be brought back.", ja: "Remove", dangerous: true }))) return; value = (await change(source, (v) => ({ value: without(v, id) }))).now; return list(say("Removed.")); }
    if (what === "back") {
      const x = entry(); if (!x) return look(at); if (q("[data-dn-first]")?.checked) { const typed = q("#dn-f").value, no = await keep(typed); if (no) return look(at, no, typed, "#dn-f"); }
      closeDialog(d); goBack(rt, x);
    }
  };
  d.addEventListener("click", async (e) => { const b = e.target.closest?.("button[data-dn]"); if (!b || busy) return; busy = true; try { await press(b.dataset.dn, b.dataset.id); } catch (err) { k._error("the drawings with a name", err); const s = d.open && q("[role=status]"); if (s) s.textContent = say("Could not save ({a}). Nothing was changed. Try again.", { a: why(err) }); } finally { busy = false; } });
  d.addEventListener("cancel", (e) => { if (e.target !== d) return; e.preventDefault(); at ? list() : closeDialog(d); });
  d.addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Enter" && e.target.id === "dn-n") { e.preventDefault(); q("[data-dn=save]")?.click(); } });
  for (const t of ["input", "change", "click"]) d.addEventListener(t, (e) => e.stopPropagation());   // the drawing tool under it listens to the same things
  swipeAway(d, { box: () => d, shut: () => closeDialog(d), head: "h2" }); atClose(d, () => { if (!d.isConnected) return; d.remove(); if (before?.isConnected) before.focus?.({ preventScroll: true }); });
  rt.dlg.appendChild(d); d.showModal(); list();
}
