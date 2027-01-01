// The box where the home binder is read and filled in: the paint of a room, the filter of the heat pump, where the manual lies, until when the
// warranty lasts, and when a service is due. What is saved, and who may: home-binder.js. Opened from File and export (export.js).
import { BINDER_KEY, backTo, fits, nextService, readBinder } from "./home-binder.js";
import { everyThing } from "./water-points.js";
import { isoDay } from "./home-date.js";
import { conflict } from "./ha-storage.js";
import { byName, byNumber, dateLoc, say } from "./lang.js";
import { esc } from "../overview.js";
import { codeOfCard } from "./drawing-code.js";
import { listen, paperHtml } from "./drawing-paper.js";
import { privateView } from "./private-view.js";

const SOURCE = () => import(new URL("../datasource.js" + new URL(import.meta.url).search, import.meta.url).href);
export const SOON = { service: 30, warranty: 60 };   // days ahead it is told
const DAY = 86400e3, at = (iso) => Date.parse(iso + "T00:00:00Z");
export const daysTo = (iso, today) => Math.round((at(iso) - at(today)) / DAY);
const dayText = (h, iso) => new Date(at(iso)).toLocaleDateString(dateLoc(h), { timeZone: "UTC", year: "numeric", month: "short", day: "numeric" });

const FIELDS = [
  { id: "paintCode", label: "Paint code", hint: "For example NCS S 0502-Y or RAL 9010", max: 80 },
  { id: "filter", label: "Filter", hint: "Name or size", max: 160 },
  { id: "manual", label: "Manual", hint: "Where it is kept, for example a folder in the hall. No links.", max: 240 },
  { id: "warrantyUntil", label: "Warranty until", type: "date" },
  { id: "lastService", label: "Latest service", type: "date" },
  { id: "serviceMonths", label: "Months between services", type: "number" },
];

/** Every room, and every thing by the room it stands in: { kind, id, name, room, label }. room: the name of the room, "" outdoors. label: the name as it is in the drawing,
 *  which is what is saved; name and room are in the language of the screen. */
export function places(card) {
  const groups = card._data?.roomGroups || [], out = groups.map((g) => { const label = g.nameLabel || g.id, name = say(label); return { kind: "room", id: g.id, name, room: name, label }; });
  const roomOf = (r) => { const label = r && (groups.find((g) => (g.room || []).includes(r.id))?.nameLabel || r.nameLabel); return label ? say(label) : ""; };
  for (const x of everyThing(card)) if (x.nameLabel) out.push({ kind: "item", id: x.id, name: say(x.nameLabel), room: roomOf(x.room), label: x.nameLabel });
  return out;
}
const keyOf = (x) => x.kind + ":" + x.id;

/** What needs somebody soon, the most urgent first: { record, what: "service" | "warranty", day, days }. A service that was missed stays until it is done; a warranty that has ended is over. */
export function comingUp(records, today) {
  const out = [];
  for (const record of records) {
    const service = nextService(record), end = record.warrantyUntil;
    if (service && daysTo(service, today) <= SOON.service) out.push({ record, what: "service", day: service, days: daysTo(service, today) });
    if (end && daysTo(end, today) >= 0 && daysTo(end, today) <= SOON.warranty) out.push({ record, what: "warranty", day: end, days: daysTo(end, today) });
  }
  return out.sort((a, b) => a.days - b.days);
}
/** One entry in a line of words. */
export function summary(h, r, today) {
  const next = nextService(r), a = (iso) => ({ a: dayText(h, iso) });
  return [r.paintCode, r.filter && say("Filter: {a}", { a: r.filter }), r.manual && say("Manual: {a}", { a: r.manual }),
    r.warrantyUntil && say(daysTo(r.warrantyUntil, today) < 0 ? "Warranty ended {a}" : "Warranty until {a}", a(r.warrantyUntil)),
    next ? say(daysTo(next, today) < 0 ? "Service was due {a}" : "Service due {a}", a(next)) : r.lastService && say("Serviced {a}", a(r.lastService))].filter(Boolean).join(" · ");
}

const CSS = `<style>.hbl{list-style:none;margin:0 0 12px;padding:0}.hbl button{width:100%;min-height:52px;padding:8px 12px;margin:0 0 6px;text-align:start;font:inherit;color:inherit;background:var(--sg-kontroll);border:1px solid var(--sg-kant);border-radius:var(--sg-r);cursor:pointer;overflow-wrap:anywhere}.hbl small{display:block;color:var(--sg-text-2)}.tvinne h3{margin:14px 0 6px;font-size:1em}
.hbf{display:block;margin:0 0 12px}.hbf small{display:block;color:var(--sg-text-2)}.hbf input,.hbf select{display:block;width:100%;min-height:44px;margin-top:4px;padding:0 10px;box-sizing:border-box;font:inherit;color:var(--sg-text);background:var(--sg-kontroll);border:1px solid var(--sg-kant);border-radius:var(--sg-r)}.hbf small.tvfel{color:var(--sg-text)}.hbf input[aria-invalid=true]{border:2px solid var(--sg-fara-kant)}.hbrad{display:flex;flex-wrap:wrap;gap:0 12px}.hbrad>*{flex:1 1 11em;min-width:0}
.tvinne .hbk{min-height:44px;padding:0 14px;margin:0 8px 12px 0;font:inherit;color:inherit;background:var(--sg-kontroll);border:1px solid var(--sg-kant);border-radius:var(--sg-r);cursor:pointer}.hbl button:focus-visible,.hbf input:focus-visible,.hbf select:focus-visible,.tvinne .hbk:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px}.hbv{margin:0}.hbv dt{color:var(--sg-text-2)}.hbv dd{margin:0 0 10px;overflow-wrap:anywhere}</style>`;

const heading = (p) => (p.kind === "room" || !p.room ? p.name : p.name + " · " + p.room);
/** The first page. chosen: the key of the room that is shown in the home, offered first. */
export function listHtml(h, { records, all, today, admin, chosen = "", said = "", code = null, walls = null, undo = false }) {
  const known = new Map(all.map((p) => [keyOf(p), p])), place = (r) => known.get(keyOf(r)) || { kind: r.kind, id: r.id, name: r.name ? say(r.name) : say(r.kind === "room" ? "Unknown room" : "Unknown thing"), room: "", gone: true };
  const row = (r, line) => `<li><button type="button" data-tv="open:${esc(keyOf(r))}">${esc(heading(place(r)))}<small>${esc(line)}</small></button></li>`;
  const list = (l) => `<ul class="hbl">${l.join("")}</ul>`, section = (title, l) => (l.length ? `<h3>${esc(title)}</h3>${list(l)}` : "");
  const soon = comingUp(records, today).map(({ record, what, day, days }) => row(record, say(what === "service" ? (days < 0 ? "Service was due {a}" : "Service due {a}") : "Warranty until {a}", { a: dayText(h, day) })));
  const order = (a, b) => byName(place(a).room, place(b).room) || (a.kind === "item") - (b.kind === "item") || byNumber(place(a).name, place(b).name);
  const here = records.filter((r) => known.has(keyOf(r))).sort(order), gone = records.filter((r) => !known.has(keyOf(r))).sort(order);
  const rooms = [...new Set(all.map((p) => p.room))].sort((a, b) => !a - !b || byName(a, b));
  const options = rooms.map((room) => `<optgroup label="${esc(room || say("Outdoors and other"))}">${all.filter((p) => p.room === room).sort((a, b) => (a.kind === "item") - (b.kind === "item") || byNumber(a.name, b.name)).map((p) => `<option value="${esc(keyOf(p))}"${keyOf(p) === chosen ? " selected" : ""}>${esc(p.kind === "room" ? say("{a} (the room)", { a: p.name }) : p.name)}</option>`).join("")}</optgroup>`).join("");
  return `${CSS}${said ? `<p class="sam"><b>${esc(said)}</b></p>` : ""}${undo ? `<button type="button" class="hbk" data-tv="undo">${esc(say("Undo"))}</button>` : ""}${records.length || walls?.html ? "" : `<p>${esc(say(admin ? "Nothing is saved yet. Choose a room or a thing and write down its paint, filter, manual, warranty or service." : "Nothing is saved yet. An administrator can fill in the binder."))}</p>`}`
    + (admin && all.length ? `<label class="hbf">${esc(say(walls ? "Room, wall or thing" : "Room or thing"))}<select data-hb="place">${options}${walls?.options || ""}</select></label><button type="button" class="hbk" data-tv="pick">${esc(say("Read and fill in"))}</button>` : "")
    + section(say("Coming up"), soon) + section(say("In the binder"), here.map((r) => row(r, summary(h, r, today)))) + (walls?.html || "") + section(say("No longer in the drawing"), gone.map((r) => row(r, summary(h, r, today))))
    + (code ? `<h3>${esc(say("The drawing"))}</h3>${paperHtml(code)}` : "")
    + `<p class="sam">${esc(say("Everyone who can log in to this Home Assistant can read the binder. Do not write passwords or codes here."))}</p>`;
}
/** The page of one room or thing, to fill in. values: what is in the fields now. */
export function formHtml(values, { note = "", wrong = [] } = {}) {
  const field = (f) => { const bad = wrong.includes(f.id), lines = [f.hint && [f.id + "-h", say(f.hint)], bad && [f.id + "-e", say(f.type ? "This is not a valid value." : "Shorter text without links, please.")]].filter(Boolean);
    return `<label class="hbf">${esc(say(f.label))}<input data-hb="${f.id}" type="${f.type || "text"}"${f.type === "number" ? ' min="1" max="1200" step="1" inputmode="numeric"' : f.type === "date" ? ' min="1000-01-01" max="9999-12-31"' : ` maxlength="${f.max}" autocomplete="off"`} value="${esc(String(values[f.id] ?? ""))}"${bad ? ' aria-invalid="true"' : ""}${lines.length ? ` aria-describedby="${lines.map(([id]) => "hb-" + id).join(" ")}"` : ""}>${lines.map(([id, s]) => `<small id="hb-${id}"${id.endsWith("-e") ? ' class="tvfel"' : ""}>${esc(s)}</small>`).join("")}</label>`; };
  const [paint, filter, manual, warranty, last, months] = FIELDS.map(field);
  return `${CSS}${note ? `<p class="tvfel" role="alert">${esc(note)}</p>` : ""}${paint}${filter}${manual}${warranty}<div class="hbrad">${last}${months}</div><button type="button" class="hbk" data-hb-do="today">${esc(say("Serviced today"))}</button><button type="button" class="hbk" data-hb-do="empty">${esc(say("Empty all fields"))}</button><p class="sam" data-hb-next></p>`;
}
/** The same page for somebody who only may read. */
export function readHtml(h, record) {
  const rows = FIELDS.filter((f) => record[f.id] !== undefined).map((f) => [say(f.label), f.type === "date" ? dayText(h, record[f.id]) : record[f.id]]), next = nextService(record);
  if (next) rows.push([say("Next service"), dayText(h, next)]);
  return `${CSS}<dl class="hbv">${rows.map(([a, b]) => `<dt>${esc(a)}</dt><dd>${esc(String(b))}</dd>`).join("")}</dl>`;
}
/** What was changed on the page: null empties a field. wrong: the fields that cannot be saved as they are. bad: the date and number fields where the browser could not read what was typed. */
export function changes(record, values, bad = []) {
  const patch = {}, wrong = [...bad];
  for (const { id, type } of FIELDS) {
    if (wrong.includes(id)) continue; const raw = String(values[id] ?? "").trim(), v = raw === "" ? null : type === "number" ? Number(raw) : raw;
    if (v === (record?.[id] ?? null)) continue;
    if (v !== null && !fits(id, v)) wrong.push(id); else patch[id] = v;
  }
  const { lastService, serviceMonths } = { ...record, ...patch };
  if (!wrong.length && lastService && serviceMonths) try { nextService({ lastService, serviceMonths }); } catch { wrong.push("serviceMonths"); }   // beyond the last year a date can have
  return { patch, wrong };
}

export async function open(card, button, openUpDialog) {
  const title = say("Home binder"), h = card._hassLive || card._hass, dlg = openUpDialog(card, button, title, true), q = (s) => dlg.el.querySelector(s), today = isoDay(Date.now());
  let closed = false, book = null, key, guard = null, S = null, source = null, walls = null, W = null, undo = null; dlg.onClose(() => { closed = true; });
  const head = (s) => { q("h2").textContent = s; }, shut = [["close", say("Close")]];
  const read = async () => {
    if (!key) { [S, source] = await Promise.all([SOURCE(), card._source()]); const house = source.house || ""; key = S.houseKey("sg_home_binder", house); guard = S.houseWatch(house, false, (k) => source.readOut(k)); }
    book = await readBinder(h, key);
  };
  /** What is inside the walls: only in a home that is drawn, and never for a guest, a child or a babysitter. The rest of the binder is there also when this cannot be read. */
  const readWalls = async () => {
    walls = null; if (!card._data?.drawn || !privateView(card)) return;
    try { W ||= await import("./wall-record-view.js"); const plan = W.planFor(card); if (plan) walls = await new W.Walls(card, S, source, plan).read(); } catch (e) { console.warn("sg-hus-3d: the walls of the home binder", e); }
  };
  /** The change can be taken back here, and it is a restore point under Undo changes as every other change to the home. */
  const remember = (before, after) => { void S.saveCollected(source, [{ keyName: BINDER_KEY, before, after }], { display: card.displayName?.() }); };
  dlg.content(`<p>${esc(say("Loading…"))}</p>`, shut);
  for (;;) {
    try { await read(); break; } catch (e) {
      if (closed) return; console.warn("sg-hus-3d: the home binder", e);
      if (await dlg.content(`<p class="tvfel">${esc(say(e instanceof TypeError ? "The binder is saved in a way this version cannot read. Nothing has been changed. Update Windowlit and try again." : "The binder could not be loaded."))}</p>`, [...shut, ["read", say("Try again")]]) !== "read") return;
    }
  }
  await readWalls(); if (closed) return;
  const admin = !!h.user?.is_admin, all = places(card), code = codeOfCard(card); listen(dlg.el, card); let said = "", chosen = card._selected ? "room:" + card._selected : "";
  for (;;) {
    if (walls && !privateView(card)) walls = null;
    head(title); const answer = dlg.content(listHtml(h, { records: book.records, all, today, admin, chosen, said, code, undo: !!undo, walls: walls && W.listParts(h, walls, { chosen }) }), shut); q("h2").focus(); said = "";
    const reply = await answer; if (reply === "undo") { said = await takeBack(); if (closed) return; continue; } const want = reply === "pick" ? q("[data-hb=place]").value : reply.slice(5), [kind] = want.split(":"), id = want.slice(kind.length + 1); chosen = want;
    if (kind === "wall" && id && walls) { const r = await W.edit({ h, dlg, q, B: walls, admin, css: CSS, closed: () => closed, head }, id); if (closed) return; said = r.said; if (r.undo) undo = { wall: r.undo }; continue; }
    if (!["room", "item"].includes(kind) || !id) continue;
    const place = all.find((p) => keyOf(p) === want), name = place ? place.label : book.get(kind, id)?.name; head(place ? heading(place) : name ? say(name) : say(kind === "room" ? "Unknown room" : "Unknown thing"));
    if (!admin) { const back = dlg.content(readHtml(h, book.get(kind, id) || {}), [["cancel", say("Back")]]); q("h2").focus(); await back; continue; }
    said = await edit(kind, id, name); if (closed) return;
  }

  /** Undo on the first page: the latest change that was made here. What somebody else has changed since is left as it is. */
  async function takeBack() {
    const u = undo, other = say("It has been changed on another screen since, so it was left as it is."); undo = null; dlg.content(`<p>${esc(say("Saving…"))}</p>`, []);
    try {
      if (u.wall) { const { id, to, before, after } = u.wall; await walls.save(to, before, after, id); return say("Undone."); }
      await read(); if (JSON.stringify(book.get(u.kind, u.id)) !== JSON.stringify(u.after)) return other;
      await guard?.check(key); await book.save(u.kind, u.id, backTo(u.before, u.after), u.before?.name ?? u.after?.name, remember); await read(); return say("Undone.");
    } catch (e) { if (closed) return ""; console.warn("sg-hus-3d: the home binder, undo", e); if (e?.otherScreen || conflict(e)) { await walls?.read().catch(() => {}); await read().catch(() => {}); return other; } undo = u; return say("Could not save. Try again."); }
  }
  /** One page until it is saved or left. Returns what the first page says. */
  async function edit(kind, id, name) {
    let record = book.get(kind, id) || {}, values = { ...record }, note = "", wrong = [];
    const inputs = () => [...dlg.el.querySelectorAll("input[data-hb]")], typed = () => Object.fromEntries(inputs().map((i) => [i.dataset.hb, i.value]));
    const next = () => { const v = typed(), months = Number(v.serviceMonths); let day = null; try { day = v.lastService && v.serviceMonths ? nextService({ lastService: v.lastService, serviceMonths: months }) : null; } catch { /* half typed */ } const s = day ? say("Next service: {a}", { a: dayText(h, day) }) : "", p = q("[data-hb-next]"); if (p && p.textContent !== s) p.textContent = s; };
    for (;;) {
      const answer = dlg.content(formHtml(values, { note, wrong }), [["cancel", say("Back")], ["read", say("Save")]]), form = q(".tvinne");
      form.oninput = next; form.onclick = (e) => { const what = e.target.closest?.("[data-hb-do]")?.dataset.hbDo; if (!what) return; for (const i of inputs()) if (what === "empty") i.value = ""; else if (i.dataset.hb === "lastService") i.value = today; next(); };
      form.onkeydown = (e) => { if (e.key === "Enter" && e.target.matches?.("input")) { e.preventDefault(); q(".tvprim").click(); } };
      next(); (wrong.length ? q(`[data-hb="${wrong[0]}"]`) : q("h2")).focus();
      const reply = await answer; form.oninput = form.onclick = form.onkeydown = null; if (reply !== "read") return "";
      values = typed(); const seen = inputs().filter((i) => i.validity?.badInput).map((i) => i.dataset.hb), r = changes(record, values, seen); wrong = r.wrong; note = "";
      if (wrong.length) continue;
      if (!Object.keys(r.patch).length) return "";
      dlg.content(`<p>${esc(say("Saving…"))}</p>`, []);
      try {
        await guard?.check(key); await book.save(kind, id, r.patch, name, remember);
      } catch (e) {
        if (closed) return ""; console.warn("sg-hus-3d: the home binder", e);
        if (conflict(e)) {   // what was typed is kept, and what the other one wrote in the other fields is shown
          try { await read(); } catch { note = say("Could not save. What you wrote is still here. Try again."); continue; }
          record = book.get(kind, id) || {}; values = { ...record, ...r.patch }; note = say("Somebody else saved in the binder at the same time. Check what is here and save again.");
        } else note = say("Could not save. What you wrote is still here. Try again.");
        continue;
      }
      const before = book.get(kind, id); try { await read(); } catch { undo = null; return say("Saved."); }
      const after = book.get(kind, id); undo = { kind, id, before, after }; return say(after ? "Saved." : "Removed from the binder.");
    }
  }
}
