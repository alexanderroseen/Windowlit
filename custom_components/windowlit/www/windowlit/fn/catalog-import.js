/* Load catalogue: a file with own items is checked, shown with pictures, and added only after a yes. Nothing that is in the catalogue is ever written over.
   The rules for one item are those of the twin file (validCatalogEntry), so what one of them refuses the other refuses too. */
import { CATALOG_FORMAT, CATALOG_VERSION, normCatalog, validCatalogEntry } from "./catalog-file.js";
import { CAT_ID, CAT_KEY, TYPES, buildObject, newItemId } from "./kit.js";
import { translateData } from "./field-names.js";
import { say } from "./lang.js";
import { block } from "./quick-morph.js";

const MAX_BYTES = 1024 * 1024, MAX_ITEMS = 500, MAX_NAME = 60, SHOWN = 60;
const FIELDS = ["type", "nameLabel", "m", "f", "link", "glb", "nr", "seg", "level", "height", "corner"];
const object = (x) => !!x && typeof x === "object" && !Array.isArray(x);
const same = (x) => JSON.stringify(FIELDS.map((k) => (k === "f" ? x.f.map((c) => c.toLowerCase()) : x[k] ?? null)));
const plain = (s) => s.trim().toLowerCase();

/** The first free name: Sofa, Sofa (2), Sofa (3) … never longer than a name may be. */
export function freeName(name, taken) {
  if (!taken.has(plain(name))) return name;
  for (let n = 2; ; n++) { const end = ` (${n})`, s = name.slice(0, MAX_NAME - end.length).trimEnd() + end; if (!taken.has(plain(s))) return s; }
}

/** What a file would do to the catalogue present ({ id: item }): { error } or { items: [{ id, entry, was }], equal: [name], skipped: [{ name, reason, type }] }.
 *  was: the name in the file when another item has it already. Nothing is changed here. */
export function verifyCatalog(text, present = {}) {
  let t; try { t = JSON.parse(text); } catch (e) { return { error: "The file is not valid JSON." }; }
  if (!object(t)) return { error: "The file is not a catalogue file (format sg-katalog)." };
  const raw = Array.isArray(t.items) ? t.items : null; t = translateData(t);
  if (t.format !== CATALOG_FORMAT) return { error: "The file is not a catalogue file (format sg-katalog)." };
  if (!Number.isInteger(t.version) || t.version < 1 || t.version > CATALOG_VERSION) return { error: "The catalogue file has a version the card does not understand." };
  if (!Array.isArray(t.items)) return { error: "The catalogue file has no items list." };
  const ids = new Set(Object.keys(present)), names = new Set(), known = new Set(), out = { items: [], equal: [], skipped: [] };
  for (const x of Object.values(present)) { names.add(plain(x.nameLabel)); known.add(same(x)); }
  t.items.forEach((p, i) => {
    const name = object(p) && typeof p.nameLabel === "string" ? p.nameLabel.trim().slice(0, MAX_NAME) : "", skip = (reason, type) => out.skipped.push({ name, reason, type });
    if (i >= MAX_ITEMS) return skip("the file has more than 500 items");
    if (!object(p)) return skip("the item is not an object");
    if (raw && object(raw[i]) && Object.hasOwn(raw[i], "__proto__")) return skip("unknown field");
    const { id, ...x } = p; if (typeof x.nameLabel === "string") x.nameLabel = x.nameLabel.trim();
    const free = typeof id === "string" && CAT_ID.test(id) && !ids.has(id) ? id : newItemId("kat_"), ok = validCatalogEntry(free, x);
    if (ok !== true) return skip(ok, ok === "unknown type" && typeof x.type === "string" ? x.type.slice(0, 40) : undefined);
    if (known.has(same(x))) return out.equal.push(x.nameLabel);
    known.add(same(x)); const nameLabel = freeName(x.nameLabel, names), entry = { ...x, nameLabel }; names.add(plain(nameLabel)); known.add(same(entry)); ids.add(free);
    out.items.push({ id: free, entry, ...(nameLabel === x.nameLabel ? {} : { was: x.nameLabel }) });
  });
  return out;
}

/* A small picture in the item's own size and colours. fn/thumbnail.js keeps one picture per shape, and here two sofas are two sofas. */
export function picture(x) {
  const { o, material } = buildObject("mini", { ...x, x: 0, y: 0, z: 0, aimDir: 0 }), all = [], C = Math.cos(Math.PI / 6);
  for (const { m, p, i } of o.d) for (let t = 0; t + 2 < i.length; t += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => p.slice(i[t + k] * 3, i[t + k] * 3 + 3)), u = b.map((v, k) => v - a[k]), w = c.map((v, k) => v - a[k]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n); if (!l) continue;
    const light = 0.62 + 0.38 * Math.abs(n[1] / l) + 0.14 * Math.abs(n[2] / l), hex = material[m].c;
    all.push({ depth: [a, b, c].reduce((s, q) => s + q[0] + q[1] + q[2], 0), color: "#" + [1, 3, 5].map((k) => Math.round(Math.min(255, parseInt(hex.slice(k, k + 2), 16) * light)).toString(16).padStart(2, "0")).join(""), q: [a, b, c].map((q) => [(q[0] - q[2]) * C, (q[0] + q[2]) / 2 - q[1]]) });
  }
  if (!all.length) return "";
  const step = Math.ceil(all.length / 400), list = all.filter((t, k) => k % step === 0).sort((a, b) => a.depth - b.depth), X = list.flatMap((t) => t.q.map((q) => q[0])), Y = list.flatMap((t) => t.q.map((q) => q[1])), x1 = Math.min(...X), y1 = Math.min(...Y), w = Math.max(...X) - x1, h = Math.max(...Y) - y1, span = Math.max(w, h) || 1, f = (v) => Math.round((v / span) * 100);
  return `<svg class="ciminature" viewBox="${f((w - span) / 2) - 3} ${f((h - span) / 2) - 3} 106 106" aria-hidden="true" focusable="false">${list.map((t) => `<path fill="${t.color}" d="M${t.q.map(([a, b]) => `${f(a - x1)} ${f(b - y1)}`).join("L")}Z"/>`).join("")}</svg>`;
}

const CSS = `.ciminature{flex:none;width:56px;height:56px}.tvpunkter .cirow{justify-content:flex-start}.cirow>span{min-width:0;overflow-wrap:anywhere}.tvdialog .tvknappar.tvknappar button.tvprim.tvprim{background:var(--sg-aktiv);color:var(--sg-aktiv-text);border-color:var(--sg-aktiv)}.cirow small{display:block;font-size:.9em;color:var(--sg-text-2)}`;
/** The text of the dialog. esc: the card's own. */
export function previewHtml(r, esc) {
  const size = (x) => say("{a} × {b} × {c} cm", { a: Math.round(x.m[0]), b: Math.round(x.m[1]), c: Math.round(x.m[2]) }), more = (n) => (n > 0 ? `<li>${esc(say("and {n} more", { n }))}</li>` : ""), draw = (x) => { try { return picture(x); } catch (e) { return ""; } };
  const row = ({ entry: x, was }) => `<li class="cirow">${draw(x)}<span><b>${esc(x.nameLabel)}</b><small>${esc([say(TYPES[x.type].nameLabel), size(x)].join(" · "))}</small>${was ? `<small>${esc(say("You already have another “{a}”, so this one gets a new name.", { a: was }))}</small>` : ""}${x.glb ? `<small>${esc(say("Its own 3D model is not in the file. Without it the simple shape is shown."))}</small>` : ""}</span></li>`;
  const away = ({ name, reason, type }) => `<li>${esc(name || say("An item without a name"))}: ${esc(type === undefined ? say(reason) : say("the shape “{a}” does not exist in this version", { a: type }))}</li>`;
  return `<style>${CSS}</style><p>${esc(r.items.length ? say("To be added: {n}. Nothing you already have is changed.", { n: r.items.length }) : say("There is nothing new to add."))}</p>
    ${r.items.length ? `<ul class="tvpunkter">${r.items.slice(0, SHOWN).map(row).join("")}${more(r.items.length - SHOWN)}</ul>` : ""}
    ${r.equal.length ? `<p>${esc(say("Already in your catalogue: {n}.", { n: r.equal.length }))}</p>` : ""}
    ${r.skipped.length ? `<h3 class="tvh3">${esc(say("Cannot be loaded: {n}", { n: r.skipped.length }))}</h3><ul class="tvlista">${r.skipped.slice(0, SHOWN).map(away).join("")}${more(r.skipped.length - SHOWN)}</ul>` : ""}`;
}

/** m: fn/furnish-module.js, file: the chosen file. openUpDialog only for the tests. */
export async function show(m, file, button, openUpDialog) {
  const no = (t) => m.notify(`${say(t)} ${say("No changes were made.")}`); if (!file || m.busy()) return;
  if (file.size > MAX_BYTES) return no("The file is too large (max 1 MB).");
  let text; try { text = await file.text(); } catch (e) { return no("The file could not be read."); }
  const r = verifyCatalog(text, m.catalog); if (r.error) return no(r.error);
  openUpDialog ||= (await import(new URL("../twin.js" + new URL(import.meta.url).search, import.meta.url).href)).openUpDialog;
  if (m.stop_) return;
  const esc = m.k._twinHelp().esc, D = openUpDialog(m.k, button, say("Load catalogue")), n = r.items.length;
  const reply = await D.content(previewHtml(r, esc), n ? [["cancel", say("Cancel")], ["read", say("Add {n}", { n })]] : [["close", say("Close")]]);
  if (reply !== "read") { D.close(); return; }
  const go = m.k.shadowRoot.querySelector(".tvdialog .tvprim"); if (go) block(go, true, true);
  try {
    let added = 0;
    const saved = await m.k._others(CAT_KEY, (v) => {   // another screen may have added something while the question stood here
      added = 0; for (const { id, entry } of verifyCatalog(text, normCatalog(v)).items) { v[Object.hasOwn(v, id) ? newItemId("kat_") : id] = entry; added++; }
    });
    m.catalog = normCatalog(saved); D.close(); m.draw(); m.notify(say("Items loaded into the catalogue: {n}.", { n: added }));
  } catch (e) { D.close(); m.notify("Could not save the catalogue. Nothing has changed."); }
}
