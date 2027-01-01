/* The pages of a wall in the home binder: what it is made of, what is hidden in it, and photos from before it was closed. Fetched by home-binder-view.js, only for a home that is drawn and only
   where privateView says yes: a guest, a child, a babysitter and a panel on the wall see nothing of it. The rules: wall-record.js, the picture and the words: wall-record-face.js.
   A page is a draft until Save. Everything that is saved goes through readAndWrite, so it has a restore point, and what is taken away is in the recycle bin. */
import { HOWS, KINDS, LAYERS, MOST, SIDES, WALLS_KEY, faceOf, fitsDate, fitsMedia, fitsText, follow, isEmpty, longest, misfit, newMarkId, outsideOf, placed, readWalls, since, tidy, toLeft } from "./wall-record.js";
import { CARE, WARNING, faceSvg, inch, kindOf, layerOf, long, markText, sideName, sumText, tapped, thick, whyText } from "./wall-record-face.js";
import { wallRows, wallSheets } from "./wall-record-sheet.js";
import { inFeet } from "./dimensions.js";
import { privateView } from "./private-view.js";
import { storeyNames } from "./storey-name.js";
import { dateLoc, say } from "./lang.js";
import { esc } from "../overview.js";

const ROOT = "media-source://media_source", copy = (v) => JSON.parse(JSON.stringify(v)), same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null), level = (w) => w.storey || 0;
const dayText = (h, iso) => new Date(iso + "T00:00:00Z").toLocaleDateString(dateLoc(h), { timeZone: "UTC", year: "numeric", month: "short", day: "numeric" });

/** The drawing that the walls are in, or null: an example, a finished 3D model, or somebody who may not see it. */
export const planFor = (card) => (privateView(card) && card._data?.drawn && !card._data.exampleHouse && card._plan?.wallList?.length ? card._plan : null);
/** Wall 3: Kitchen / Hall, with the floor in a home that has several. The number is that of the drawing tool. */
export function wallName(h, plan, w, data = null) {
  const n = plan.wallList.indexOf(w) + 1, levels = new Set(plan.wallList.map(level)), [a, b] = SIDES.map((s) => sideName(faceOf(plan, w, s))), text = say("Wall {n}: {a} / {b}", { n, a, b }); return levels.size > 1 && data ? `${text} · ${storeyNames(data, h)(level(w))}` : text;
}
/** What a wall that is gone is called: the rooms it stood between. */
const goneName = (e) => say("A wall between {a} and {b}", Object.fromEntries(["a", "b"].map((k, i) => [k, e.sides?.[SIDES[i]] ? e.sides[SIDES[i]].split(", ").map((x) => say(x)).join(", ") : say("outdoors")])));

/** What the home has about its walls, where the walls are now. S: datasource.js. */
export class Walls {
  constructor(card, S, source, plan) { Object.assign(this, { card, S, source, plan, walls: {}, bad: [], gone: [], news: [] }); }
  async read() { const { walls, bad } = readWalls(await this.source.readOut(WALLS_KEY)), r = follow(walls, this.plan); Object.assign(this, { walls: r.entries, bad, gone: r.gone, news: r.news }); return this; }
  wall(id) { return this.plan.wallList.find((w) => w.id === id) || null; }
  name(id) { const w = this.wall(id); return w ? wallName(this.card._hassLive || this.card._hass, this.plan, w, this.card._data) : this.walls[id] ? goneName(this.walls[id]) : say("Unknown wall"); }
  /** Saves one wall, null takes it away. seen: how it was when the page was opened. Another screen that has saved the same wall is never written over: an error with conflict. to: the wall that takes over what was written about one that is gone. */
  async save(id, next, seen, to = id) {
    let done;
    await this.S.readAndWrite(this.source, WALLS_KEY, (v) => {
      const { walls, bad } = readWalls(v), r = follow(walls, this.plan), now = r.entries[id] || null;
      if (bad.includes(id) || bad.includes(to)) throw Object.assign(new Error(), { newer: true });
      if (!same(now, seen) || (to !== id && r.entries[to])) throw Object.assign(new Error("changed on another screen"), { otherScreen: true });
      const out = {}; for (const [k, x] of Object.entries(v)) if (bad.includes(k)) out[k] = x; Object.assign(out, r.entries); delete out[id]; if (next) out[to] = next; done = r.entries; delete done[id]; if (next) done[to] = next; return { write: out };
    }, undefined, { display: this.card.displayName?.() });
    try { await this.read(); } catch { this.walls = done; }   // it is saved, and that is what is said
  }
}

// ---- the first page of the binder
const line = (h, e) => [e.layers?.length && say(e.layers.length === 1 ? "1 layer" : "{n} layers", { n: e.layers.length }), e.marks?.length && say(e.marks.length === 1 ? "1 thing hidden in it" : "{n} things hidden in it", { n: e.marks.length }), e.photos?.length && say(e.photos.length === 1 ? "1 photo" : "{n} photos", { n: e.photos.length }), ...SIDES.map((s) => e.paint?.[s]), e.date && dayText(h, e.date)].filter(Boolean).join(" · ") || e.note || "";
/** How much of a wall does not fit the drawing now. */
export const misfits = (plan, w, e) => (e.marks || []).filter((m) => misfit(faceOf(plan, w, m.side), m)).length;
/** { options: for the list of rooms and things, html: the walls that something is written about }. */
export function listParts(h, B, { chosen = "" } = {}) {
  const key = (id) => "wall:" + id, W = B.plan.wallList, row = (id, text) => `<li><button type="button" data-tv="open:${esc(key(id))}">${esc(B.name(id))}<small>${esc(text)}</small></button></li>`, section = (title, l) => (l.length ? `<h3>${esc(title)}</h3><ul class="hbl">${l.join("")}</ul>` : "");
  const here = W.filter((w) => B.walls[w.id]), wrong = (w) => { const n = misfits(B.plan, w, B.walls[w.id]); return n ? say(n === 1 ? "One thing does not fit the wall any longer" : "{n} things do not fit the wall any longer", { n }) : ""; };
  return { options: `<optgroup label="${esc(say("Walls"))}">${W.map((w) => `<option value="${esc(key(w.id))}"${key(w.id) === chosen ? " selected" : ""}>${esc(B.name(w.id))}</option>`).join("")}</optgroup>`,
    html: section(say("Inside the walls"), here.map((w) => row(w.id, [wrong(w), line(h, B.walls[w.id])].filter(Boolean).join(" · ")))) + section(say("Walls that are no longer in the drawing"), B.gone.map((id) => row(id, line(h, B.walls[id])))) + (B.bad.length ? `<p class="sam">${esc(say(B.bad.length === 1 ? "What is written about one wall cannot be read by this version. It is left as it is." : "What is written about {n} walls cannot be read by this version. It is left as it is.", { n: B.bad.length }))}</p>` : "") };
}

// ---- the page of a wall
export const CSS = `<style>.wrface{display:block;width:100%;height:auto;max-height:60vh;color:var(--sg-text);background:var(--sg-yta);border:1px solid var(--sg-kant);border-radius:var(--sg-r);margin:0 0 10px}.wrface[data-wr-tap]{cursor:crosshair}.wrlager{margin:0 0 10px;padding:8px 10px;border:1px solid var(--sg-kant);border-radius:var(--sg-r)}.wrlager legend{padding:0 4px}.wrlager .hbf{margin-bottom:6px}.wrvarn{font-weight:600}
.wrfoto{display:block;max-width:100%;max-height:50vh;border-radius:var(--sg-r)}.hbl .wrfoto{max-height:9em}.tvinne .hbk[disabled]{opacity:.55;cursor:default}</style>`;
const feet = (h) => inFeet(h), TV = (act, text, more = "") => `<button type="button" class="hbk" data-tv="${esc(act)}"${more}>${esc(text)}</button>`, P = (t, more = "sam") => (t ? `<p class="${more}">${esc(t)}</p>` : "");
const field = (name, label, value, { bad = "", hint = "", type = "text", most = 0, mode = "" } = {}) => { const lines = [hint && [name + "-h", hint, ""], bad && [name + "-e", bad, ' class="tvfel"']].filter(Boolean), id = (x) => "wr-" + x.replace(/\W/g, "-");
  return `<label class="hbf">${esc(label)}<input data-wr="${esc(name)}" type="${type}"${most ? ` maxlength="${most}" autocomplete="off"` : ""}${mode ? ` inputmode="${mode}" autocomplete="off"` : ""}${type === "date" ? ' min="1000-01-01" max="9999-12-31"' : ""} value="${esc(String(value ?? ""))}"${bad ? ' aria-invalid="true"' : ""}${lines.length ? ` aria-describedby="${lines.map(([x]) => id(x)).join(" ")}"` : ""}>${lines.map(([x, t, c]) => `<small id="${id(x)}"${c}>${esc(t)}</small>`).join("")}</label>`; };
const pick = (name, label, list, value) => `<label class="hbf">${esc(label)}<select data-wr="${esc(name)}">${list.map(([v, t]) => `<option value="${esc(v)}"${v === value ? " selected" : ""}>${esc(t)}</option>`).join("")}</select></label>`;
const words = (table, value) => [...Object.entries(table).map(([k, t]) => [k, say(t)]), ...(value && !Object.hasOwn(table, value) ? [[value, say("Something else")]] : [])];
const cm = (m) => String(Math.round(m * 1000) / 10), BAD = { number: "This is not a valid value.", text: "Shorter text without links, please." };

/** What has happened to the wall since somebody saved this page, in sentences. */
export function sinceText(h, plan, w, e) {
  const s = since(plan, w, e), out = []; for (const [k, v] of Object.entries(s.longer || {})) out.push(say(v > 0 ? "The wall is {a} longer, seen from {b}, than when this was written. The measures are still from the same corners." : "The wall is {a} shorter, seen from {b}, than when this was written. The measures are still from the same corners.", { a: long(h, Math.abs(v)), b: sideName(faceOf(plan, w, k)) }));
  if (s.bent) out.push(say("The wall has been bent or straightened since this was written. The measures go along the wall.")); if (s.thicker) out.push(say(s.thicker > 0 ? "The wall is drawn {a} thicker than when this was written." : "The wall is drawn {a} thinner than when this was written.", { a: thick(h, Math.abs(s.thicker) * 1000) })); return out;
}
const photoRow = (p, i, admin) => `<li>${admin ? `<button type="button" data-tv="photo:${i}">` : ""}<img class="wrfoto" data-wr-img="${esc(p.media)}" alt="${esc(p.text || say("A photo of the wall"))}" hidden><span>${esc(p.text || p.media.split("/").pop())}</span><small>${esc(p.media.slice(ROOT.length + 1))}</small>${admin ? "</button>" : ""}</li>`;
/** The page to fill in. d: the draft, wrong: { field: "number" | "text" }. */
export function pageHtml(h, B, id, d, { wrong = {}, note = "" } = {}) {
  const { plan } = B, w = B.wall(id), F = SIDES.map((s) => faceOf(plan, w, s)), bad = (k) => (wrong[k] ? say(BAD[wrong[k]]) : ""), IN = feet(h), n = (d.layers || []).length;
  const layers = (d.layers || []).map((l, i) => `<fieldset class="wrlager"><legend>${esc(say("Layer {n}", { n: i + 1 }))}</legend><div class="hbrad">${pick(`layer.${i}.kind`, say("What it is"), words(LAYERS, l.kind), l.kind)}${field(`layer.${i}.mm`, say(IN ? "Thickness (inches)" : "Thickness (mm)"), l.typed ?? (l.mm ? (IN ? inch(l.mm) : l.mm) : ""), { mode: IN ? "text" : "decimal", bad: bad(`layer.${i}.mm`) })}</div>${field(`layer.${i}.text`, say("Name or size, if you know"), l.text, { most: longest("layer"), bad: bad(`layer.${i}.text`) })}${TV(`up:${i}`, say("Move out"), ` aria-label="${esc(say("Move layer {n} out", { n: i + 1 }))}"${i ? "" : " disabled"}`)}${TV(`down:${i}`, say("Move in"), ` aria-label="${esc(say("Move layer {n} in", { n: i + 1 }))}"${i < n - 1 ? "" : " disabled"}`)}${TV(`drop:${i}`, say("Remove"), ` aria-label="${esc(say("Remove layer {n}", { n: i + 1 }))}"`)}</fieldset>`).join("");
  const hidden = F.map((f) => { const l = (d.marks || []).filter((m) => m.side === f.side); return `<h3>${esc(say("Hidden in the wall, seen from {a}", { a: sideName(f) }))}</h3>${faceSvg(h, f, l, { tap: true })}<ul class="hbl">${l.map((m, i) => `<li><button type="button" data-tv="mark:${esc(m.id)}">${i + 1}. ${esc(markText(h, f, m))}${whyText(f, m) ? `<small>⚠ ${esc(whyText(f, m))}</small>` : ""}</button></li>`).join("")}</ul>${TV("mark-new:" + f.side, say("Add a wire, a pipe or something else"), ` aria-label="${esc(say("Add something hidden, seen from {a}", { a: sideName(f) }))}"`)}`; }).join("");
  return `${CSS}${note ? `<p class="tvfel" role="alert">${esc(note)}</p>` : ""}${sinceText(h, plan, w, d).map((t) => P(t)).join("")}<p class="sam">${esc(say("Nothing has to be filled in. Write what you know."))}</p>
<h3>${esc(say("What the wall is made of"))}</h3>${n ? pick("from", say("The first layer is on the side towards"), F.map((f) => [f.side, sideName(f)]), d.from || outsideOf(plan, w)) : ""}${layers}${n < MOST.layers ? TV("layer-new", say("Add a layer")) : ""}<p class="sam" data-wr-sum role="status">${esc(sumText(h, d.layers, w.t))}</p>
${field("studs", say("Between the studs, from centre to centre (cm)"), d.studsTyped ?? (d.studs ? cm(d.studs) : ""), { mode: "decimal", bad: bad("studs") })}<div class="hbrad">${F.map((f) => field("paint." + f.side, say("Paint code towards {a}", { a: sideName(f) }), d.paint?.[f.side], { most: longest("paint"), bad: bad("paint." + f.side) })).join("")}</div><div class="hbrad">${field("date", say("Date"), d.date, { type: "date", bad: bad("date"), hint: say("When the wall was built, closed or measured.") })}${field("note", say("A line of your own"), d.note, { most: longest("note"), bad: bad("note") })}</div>
${P(say(CARE), "wrvarn")}<p class="sam">${esc(say("Tap a picture to say where something is, or use the button under it."))}</p>${hidden}
<h3>${esc(say("Photos from before the wall was closed"))}</h3><ul class="hbl">${(d.photos || []).map((p, i) => photoRow(p, i, true)).join("")}</ul>${(d.photos || []).length < MOST.photos ? TV("photo-new", say("Choose a photo")) : ""}<p class="sam">${esc(say("A photo is only pointed at. It stays in the media folder of Home Assistant, and is not in the twin file."))}</p>`;
}
/** The same for somebody who only may read, and for a wall that is no longer in the drawing. */
export function readHtml(h, B, id, { admin = false } = {}) {
  const e = B.walls[id] || {}, w = B.wall(id), day = (d) => dayText(h, d);
  if (!w) return `${CSS}${P(say("This wall is no longer in the drawing. What was written about it is kept until you move it to another wall or remove it."))}<ul>${[...(e.layers || []).map((l) => [l.text ? `${layerOf(l)}, ${l.text}` : layerOf(l), l.mm && thick(h, l.mm)].filter(Boolean).join(" · ")), ...SIDES.map((s) => e.paint?.[s]), e.date && day(e.date), e.note, ...(e.marks || []).map((m) => [kindOf(m), m.text].filter(Boolean).join(", "))].filter(Boolean).map((t) => `<li>${esc(t)}</li>`).join("")}</ul>${(e.photos || []).length ? `<ul class="hbl">${e.photos.map((p, i) => photoRow(p, i, false)).join("")}</ul>` : ""}`
    + (admin ? `${pick("to", say("Move it to"), B.plan.wallList.filter((x) => !B.walls[x.id]).map((x) => [x.id, B.name(x.id)]), "")}${TV("move", say("Move it to this wall"))}${TV("away", say("Remove from the binder"))}` : "");
  const rows = wallRows(h, B.plan, w, e, { day }), F = SIDES.map((s) => faceOf(B.plan, w, s)).filter((f) => (e.marks || []).some((m) => m.side === f.side)); let html = "", open = false;
  for (const r of rows) { if (r.head) { html += `${open ? "</ul>" : ""}<h3>${esc(r.head)}</h3><ul>`; open = true; } else html += `<li>${esc(r.text)}</li>`; }
  return `${CSS}${isEmpty(e) ? P(say("Nothing is written about this wall.")) : ""}${sinceText(h, B.plan, w, e).map((t) => P(t)).join("")}${F.length ? P(say(CARE), "wrvarn") : ""}${F.map((f) => faceSvg(h, f, e.marks.filter((m) => m.side === f.side))).join("")}${html}${open ? "</ul>" : ""}${(e.photos || []).length ? `<ul class="hbl">${e.photos.map((p, i) => photoRow(p, i, false)).join("")}</ul>` : ""}`;
}
/** The page of one hidden thing. m: the draft of it, f: the side it is seen from. */
export function markHtml(h, f, m, { wrong = {}, fresh = false } = {}) {
  const bad = (k) => (wrong[k] ? say(BAD[wrong[k]]) : ""), ends = [f.left, f.left === "a" ? "b" : "a"], name = (e, i) => say(f.corner[e] ? (i ? "The right corner" : "The left corner") : i ? "The right end of the wall" : "The left end of the wall"), l = m.p.length;
  return `${CSS}${P(say(WARNING), "wrvarn")}${faceSvg(h, f, l ? [m] : [], { chosen: m.id, tap: true })}${P(say(l ? "Tap the picture to go on with the line. One place is a thing by itself, such as a junction box." : "Tap the picture where it is, or press Add a place and write the measures."))}
<div class="hbrad">${pick("kind", say("What it is"), words(KINDS, m.kind), m.kind)}${pick("how", say("How you know"), words(HOWS, m.how), m.how)}</div>${pick("end", say("Measured from"), ends.map((e, i) => [e, name(e, i)]), m.from)}
${m.p.map(([x, y], i) => `<fieldset class="wrlager"><legend>${esc(say("Place {n}", { n: i + 1 }))}</legend><div class="hbrad">${field(`p.${i}.0`, say("From the corner (cm)"), m.typed?.[`p.${i}.0`] ?? (x == null ? "" : cm(x)), { mode: "decimal", bad: bad(`p.${i}.0`) })}${field(`p.${i}.1`, say("Above the floor (cm)"), m.typed?.[`p.${i}.1`] ?? (y == null ? "" : cm(y)), { mode: "decimal", bad: bad(`p.${i}.1`) })}</div>${TV(`place-drop:${i}`, say("Remove"), ` aria-label="${esc(say("Remove place {n}", { n: i + 1 }))}"`)}</fieldset>`).join("")}${l < MOST.points ? TV("place-new", say("Add a place")) : ""}
${field("text", say("What it goes to, or its size"), m.text, { most: longest("mark"), bad: bad("text") })}${fresh ? "" : TV("mark-drop", say("Remove from the wall"))}`;
}

/** What somebody has typed, put in the draft. fields: [[name, value, the browser could not read it]]. Gives { field: "number" | "text" } for what cannot be saved. readIn: from feet.js, in a home with feet. */
export function take(h, d, fields, readIn = null) {
  const wrong = {}, number = (v) => { const s = String(v).trim().replace(",", ".").replace("−", "-"); return s === "" ? null : /^-?\d*\.?\d+$|^-?\d+\.$/.test(s) ? Number(s) : NaN; }, r3 = (v) => Math.round(v * 1000) / 1000;
  const words1 = (o, k, v, what, name) => { const s = v.trim(); if (!s) delete o[k]; else { o[k] = s; if (!fitsText(s, what)) wrong[name] = "text"; } };
  for (const [name, value, unread] of fields) {
    const [a, b, c] = name.split(".");
    if (a === "from") d.from = value; else if (a === "layer") {
      const l = d.layers[b]; if (c === "kind") l.kind = value; else if (c === "text") words1(l, "text", value, "layer", name);
      else { delete l.typed; const n = !value.trim() ? null : feet(h) ? (readIn ? Math.round(readIn(value, "in") * 1e4) / 10 : NaN) : number(value); if (n === null) delete l.mm; else if (n >= 0.1 && n <= 2000) { if (!(feet(h) && l.mm && inch(l.mm) === value.trim())) l.mm = Math.round(n * 10) / 10; } else { l.typed = value; wrong[name] = "number"; } }
    } else if (a === "studs") { delete d.studsTyped; const n = unread ? NaN : number(value); if (n === null) delete d.studs; else if (n >= 5 && n <= 500) { if (!d.studs || cm(d.studs) !== value) d.studs = r3(n / 100); } else { d.studsTyped = value; wrong[name] = "number"; } }
    else if (a === "paint") { d.paint ||= {}; words1(d.paint, b, value, "paint", name); } else if (a === "note") words1(d, "note", value, "note", name);
    else if (a === "date") { if (unread) wrong.date = "number"; else if (!value) delete d.date; else { d.date = value; if (!fitsDate(value)) wrong.date = "number"; } }
    else if (a === "kind" || a === "how") d[a] = value; else if (a === "text") words1(d, "text", value, "mark", name);
    else if (a === "p") { const n = number(value), k = `p.${b}.${c}`; delete d.typed?.[k]; if (n !== null && n >= -1000 && n <= 100000) { if (d.p[b][c] == null || cm(d.p[b][c]) !== value) d.p[b][c] = r3(n / 100); } else { (d.typed ||= {})[k] = value; d.p[b][c] ??= 0; wrong[k] = "number"; } }
  }
  return wrong;
}
/** The draft of a thing measured from the other corner: it stays where it is on the wall. */
export function fromEnd(f, m, end) { if (m.from !== end) { m.p = m.p.map(([x, y]) => [Math.round((f.length - x) * 1000) / 1000, y]); m.from = end; delete m.typed; } return m; }

/** One wall, until it is saved or left. ctx: { h, dlg, q, B, admin, css: the fields and buttons of the binder, closed(), head(text) }. Gives { said, undo: { id, before, after } }. */
export async function edit(ctx, id) {
  const { h, dlg, q, B, admin } = ctx, w = B.wall(id), title = B.name(id), back = ["cancel", say("Back")]; ctx.head(title);
  const fields = () => [...dlg.el.querySelectorAll("[data-wr]")].map((i) => [i.dataset.wr, i.value, !!i.validity?.badInput]), readIn = feet(h) ? (await import("./feet.js")).readFeet : null;
  const show = (html, buttons, focus) => { const answer = dlg.content((ctx.css || "") + html, buttons); pictures(ctx); const to = focus && q(focus); (to || q("h2"))?.focus?.(); return answer; };
  if (!w || !admin) for (;;) {
    const e = B.walls[id], reply = await show(readHtml(h, B, id, { admin }), [back]); if (ctx.closed() || !admin || !e) return { said: "" };
    const to = reply === "move" ? q("[data-wr=to]")?.value : id, x = reply === "move" && to ? B.wall(to) : null; if (reply === "move" ? !x : reply !== "away") { if (reply === "move") continue; return { said: "" }; }
    try { return await write(x ? tidy(placed(B.plan, x, e)) : null, e, to); } catch (err) { if (ctx.closed()) return { said: "" }; console.warn("sg-hus-3d: the walls of the home binder", err); await B.read().catch(() => {}); return { said: say(err?.otherScreen ? "It has been changed on another screen since, so it was left as it is." : "Could not save. Try again.") }; }
  }
  if (B.bad.includes(id)) return { said: say("What is written about one wall cannot be read by this version. It is left as it is.") };
  let seen = B.walls[id] || null, d = seen ? copy(seen) : {}, note = "", wrong = {}, focus = null, start = JSON.stringify(seen || {});
  for (;;) {
    const answer = show(pageHtml(h, B, id, d, { wrong, note }), [back, ["read", say("Save")]], focus || (Object.keys(wrong).length ? `[data-wr="${Object.keys(wrong)[0]}"]` : null)); note = ""; focus = null;
    let from = null; const form = q(".tvinne"); if (form) {
      form.oninput = () => { const x = copy(d); take(h, x, fields(), readIn); const p = q("[data-wr-sum]"), t = sumText(h, x.layers, w.t); if (p && p.textContent !== t) p.textContent = t; };
      form.onclick = (e) => { const svg = e.target.closest?.("svg[data-wr-tap]"); if (!svg) return; const f = faceOf(B.plan, w, svg.dataset.wrFace), at = tapped(f, svg.dataset.wrAt, svg.getBoundingClientRect(), e.clientX, e.clientY); if (at) { from = at; q(`[data-tv="mark-new:${f.side}"]`)?.click(); } };
    }
    const reply = await answer; if (form) form.oninput = form.onclick = null; if (ctx.closed()) return { said: "" };
    wrong = take(h, d, fields(), readIn); const [act, arg] = [reply.split(":")[0], reply.slice(reply.indexOf(":") + 1)], i = Number(arg);
    if (act === "cancel") {
      if (JSON.stringify(tidy(d) || {}) === JSON.stringify(tidy(JSON.parse(start)) || {}) && !Object.keys(wrong).length) return { said: "" };
      if ((await show(P(say("What you have written about this wall is not saved.")), [["cancel", say("Go on writing")], ["leave", say("Leave without saving")]])) === "leave" || ctx.closed()) return { said: "" }; continue;
    }
    if (act === "layer-new") { d.from ||= outsideOf(B.plan, w); (d.layers ||= []).push({ kind: Object.keys(LAYERS)[0] }); focus = `[data-wr="layer.${d.layers.length - 1}.kind"]`; wrong = {}; }
    else if (act === "drop") { d.layers.splice(i, 1); focus = '[data-tv="layer-new"]'; wrong = {}; }
    else if (act === "up" || act === "down") { const j = i + (act === "up" ? -1 : 1); if (d.layers[j]) { [d.layers[i], d.layers[j]] = [d.layers[j], d.layers[i]]; focus = `[data-wr="layer.${j}.kind"]`; } wrong = {}; }
    else if (act === "mark" || act === "mark-new") {
      const old = act === "mark" ? (d.marks || []).find((m) => m.id === arg) : null; if (act === "mark" && !old) continue; if (!old && (d.marks || []).length >= MOST.marks) { note = say("At most {n} things in one wall.", { n: MOST.marks }); continue; }
      const f = faceOf(B.plan, w, old ? old.side : arg), m = await editMark(f, old ? copy(old) : { id: newMarkId(d.marks), side: f.side, kind: "wire", how: "measured", from: f.left, p: from ? [from] : [] }, !old); if (ctx.closed()) return { said: "" }; ctx.head(title); wrong = {};
      if (m === "drop") d.marks = d.marks.filter((x) => x.id !== arg); else if (m) d.marks = old ? d.marks.map((x) => (x.id === arg ? m : x)) : [...(d.marks || []), m]; focus = m && m !== "drop" ? `[data-tv="mark:${m.id}"]` : `[data-tv="mark-new:${f.side}"]`;
    } else if (act === "photo-new") { const media = await choosePhoto(ctx, show); if (ctx.closed()) return { said: "" }; ctx.head(title); wrong = {}; focus = '[data-tv="photo-new"]'; if (media && !(d.photos || []).some((p) => p.media === media)) (d.photos ||= []).push({ media }); }
    else if (act === "photo") { const p = d.photos[i], r = p && (await editPhoto(p)); if (ctx.closed()) return { said: "" }; wrong = {}; focus = '[data-tv="photo-new"]'; if (r === "drop") d.photos.splice(i, 1); }
    else if (act === "read" && !Object.keys(wrong).length) {
      const { studsTyped: _, ...rest } = d, next = tidy({ ...rest, layers: (d.layers || []).map(({ typed: _t, ...l }) => l) }), done = next && tidy(placed(B.plan, w, next)); if (!done && !seen) return { said: "" };
      dlg.content(P(say("Saving…")), []);
      try { return await write(done, seen, id); } catch (e) {
        if (ctx.closed()) return { said: "" }; console.warn("sg-hus-3d: the walls of the home binder", e); if (!e?.otherScreen) { note = say("Could not save. What you wrote is still here. Try again."); continue; }
        try { await B.read(); } catch { note = say("Could not save. What you wrote is still here. Try again."); continue; }
        const now = B.walls[id] || {}, was = seen || {}; for (const k of new Set([...Object.keys(now), ...Object.keys(was)])) if (same(d[k], was[k])) { if (now[k] == null) delete d[k]; else d[k] = copy(now[k]); }   // what nobody has changed here is as the other one wrote it
        seen = B.walls[id] || null; start = JSON.stringify(seen || {}); note = say("Somebody else saved in the binder at the same time. Check what is here and save again.");
      }
    }
  }
  async function write(next, before, to) { await B.save(id, next, before, to); return { said: say(next ? "Saved." : "Removed from the binder."), undo: { id, to, before, after: B.walls[to] || null } }; }

  /** The page of one thing in the wall. Gives it as it is to be, "drop", or null when it was left as it was. */
  async function editMark(f, m, fresh) {
    let bad = {}, to = null; ctx.head(say("Hidden in the wall, seen from {a}", { a: sideName(f) }));
    for (;;) {
      const answer = show(markHtml(h, f, m, { wrong: bad, fresh }), [back, ["read", say("Done")]], to || (Object.keys(bad).length ? `[data-wr="${Object.keys(bad)[0]}"]` : null)), form = q(".tvinne"); to = null; let at = null;
      if (form) form.onclick = (e) => { const svg = e.target.closest?.("svg[data-wr-tap]"); if (!svg) return; at = tapped(f, svg.dataset.wrAt, svg.getBoundingClientRect(), e.clientX, e.clientY); if (at) q('[data-tv="place-new"]')?.click(); };
      const reply = await answer, l = fields(), end = l.find(([k]) => k === "end")?.[1]; if (form) form.onclick = null; if (ctx.closed() || reply === "cancel") return null; if (reply === "mark-drop") return "drop";
      bad = take(h, m, l, readIn); if (end && !Object.keys(bad).length) fromEnd(f, m, end);
      if (reply === "place-new") { const [x, y] = at || (m.p.length ? [toLeft(f, m.p.at(-1)[0], m.from), m.p.at(-1)[1]] : [0, 0]); m.p.push([Math.round(toLeft(f, x, m.from) * 1000) / 1000, y]); to = `[data-wr="p.${m.p.length - 1}.0"]`; bad = {}; }
      else if (reply.startsWith("place-drop:")) { m.p.splice(Number(reply.slice(11)), 1); delete m.typed; bad = {}; to = '[data-tv="place-new"]'; }
      else if (reply === "read" && !Object.keys(bad).length) { if (!m.p.length) { to = '[data-tv="place-new"]'; continue; } const { typed: _, ...done } = m; return done; }
    }
  }
  async function editPhoto(p) {
    for (let bad = "";;) {
      const reply = await show(`${CSS}<img class="wrfoto" data-wr-img="${esc(p.media)}" alt="${esc(p.text || say("A photo of the wall"))}" hidden>${P(p.media.slice(ROOT.length + 1))}${field("text", say("What the photo shows"), p.text, { most: longest("photo"), bad })}${TV("photo-drop", say("Remove from the wall"))}${P(say("The picture itself stays in the media folder."))}`, [back, ["read", say("Done")]]); if (ctx.closed() || reply === "cancel") return null; if (reply === "photo-drop") return "drop";
      const s = (fields().find(([k]) => k === "text")?.[1] || "").trim(); if (s && !fitsText(s, "photo")) { bad = say(BAD.text); continue; } if (s) p.text = s; else delete p.text; return p;
    }
  }
}

// ---- photos
/** Puts the pictures on the page: Home Assistant gives an address that only works for a while, and only for somebody who has signed in. */
async function pictures(ctx) {
  const { h, dlg } = ctx; if (!privateView(ctx.B.card)) return; for (const img of [...(dlg.el.querySelectorAll("img[data-wr-img]") || [])]) {
    const media = img.dataset?.wrImg; if (!fitsMedia(media)) continue;
    try { const r = await h.callWS({ type: "media_source/resolve_media", media_content_id: media, expires: 3600 }); if (img.isConnected === false) return; img.onerror = () => { img.hidden = true; }; img.src = h.hassUrl && r.url.startsWith("/") ? h.hassUrl(r.url) : r.url; img.hidden = false; }
    catch (e) { const p = img.nextElementSibling; if (p?.tagName === "SPAN") p.textContent = say("The picture is not there: {a}", { a: media.split("/").pop() }); }
  }
}
/** The folders and the pictures in the media folder of Home Assistant. Gives the picture, or null. */
async function choosePhoto(ctx, show) {
  const { h } = ctx, way = [{ id: ROOT, title: say("Media folder") }], back = ["cancel", say("Back")]; ctx.head(say("Choose a photo"));
  for (;;) {
    const here = way.at(-1); let l, no = false; show(P(say("Loading…")), [back]); try { l = (await h.callWS({ type: "media_source/browse_media", media_content_id: here.id }))?.children || []; } catch (e) { console.warn("sg-hus-3d: the media folder", e); l = []; no = true; } if (ctx.closed()) return null;
    const folders = l.filter((x) => x?.can_expand && typeof x.media_content_id === "string" && x.media_content_id.startsWith(ROOT)), files = l.filter((x) => fitsMedia(x?.media_content_id)).slice(0, 200), row = (act, i, x) => `<li><button type="button" data-tv="${act}:${i}">${esc(x.title || x.media_content_id.split("/").pop())}${act === "folder" ? `<small>${esc(say("Folder"))}</small>` : ""}</button></li>`;
    const reply = await show(`${CSS}<p class="sam">${esc(way.map((x) => x.title).join(" / "))}</p>${no ? P(say("The media folder could not be read."), "tvfel") : !folders.length && !files.length ? P(say("There are no pictures here.")) : ""}<ul class="hbl">${folders.map((x, i) => row("folder", i, x)).join("")}${files.map((x, i) => row("file", i, x)).join("")}</ul>${P(say("Is the photo not here? Put it in the media folder first: open Media in Home Assistant, My media, and choose Manage. A picture in the folder www is open to everyone and cannot be chosen."))}`, [back]);
    if (ctx.closed()) return null; const [act, i] = reply.split(":"); if (act === "cancel") { if (way.length === 1) return null; way.pop(); } else if (act === "folder" && folders[i]) way.push({ id: folders[i].media_content_id, title: folders[i].title }); else if (act === "file" && files[i]) return files[i].media_content_id;
  }
}

// ---- on paper
/** For the box with measures (plan-sheet-view.js): { html(): the list on the screen, sheets(o): the pages, one for each wall that has something }. */
export async function papers(card) {
  const h = card._hassLive || card._hass, plan = planFor(card); if (!plan) return { html: () => P(say("Nothing is written about the walls yet. Open the home binder to write it.")), sheets: () => [] };
  const B = await new Walls(card, null, await card._source(), plan).read(), day = (d) => dayText(h, d), list = plan.wallList.filter((w) => B.walls[w.id]).map((w) => ({ w, e: B.walls[w.id], name: B.name(w.id) }));
  return { sheets: (o) => (privateView(card) ? wallSheets(h, plan, list, { ...o, day }) : []),
    html: () => (list.length && privateView(card) ? P(`${say(WARNING)} ${say(CARE)}`, "wrvarn") + list.map(({ w, e, name }) => `<h3>${esc(name)}</h3><ul>${wallRows(h, plan, w, e, { day }).map((r) => `<li>${r.head ? `<b>${esc(r.head)}</b>` : esc(r.text)}</li>`).join("")}</ul>`).join("") : P(say("Nothing is written about the walls yet. Open the home binder to write it."))) };
}

// ---- when the drawing is saved
/** What is written follows the walls when a drawing is saved in the tool. cuts: the walls that were cut off from others since it was opened (cutsOf). Gives what to say, or "". */
export async function followSaved(k, plan, cuts = {}) {
  const { walls } = readWalls(await k._readOut?.(WALLS_KEY)); if (!Object.keys(walls).length || !plan?.wallList) return ""; const r = follow(walls, plan, cuts), said = [];
  if (r.changed) await k._others(WALLS_KEY, (v) => { const x = readWalls(v), y = follow(x.walls, plan, cuts); return y.changed ? { write: { ...Object.fromEntries(x.bad.map((id) => [id, v[id]])), ...y.entries } } : { write: null }; });
  const before = new Set(Object.keys(walls).filter((id) => !plan.wallList.some((w) => w.id === id))), split = r.news.filter((x) => x.how === "split").length, gone = r.gone.filter((id) => before.has(id)).length, n = plan.wallList.reduce((s, w) => s + (r.entries[w.id] ? misfits(plan, w, r.entries[w.id]) : 0), 0);
  if (split) said.push(say(split === 1 ? "What the home binder says about a wall that was split is with both parts." : "What the home binder says about {n} walls that were split is with their parts.", { n: split }));
  if (gone) said.push(say(gone === 1 ? "The home binder has something about a wall that is gone. It is kept there." : "The home binder has something about {n} walls that are gone. It is kept there.", { n: gone })); if (n) said.push(say(n === 1 ? "One thing hidden in a wall does not fit the wall any longer. See the home binder." : "{n} things hidden in the walls do not fit any longer. See the home binder.", { n }));
  return said.join(" ");
}
