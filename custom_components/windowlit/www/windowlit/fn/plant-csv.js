/** Reads a plant list from a CSV file: the file the plant map exports (csv in plants/plantdata.js), also after it has been edited and saved in Excel.
 *  Nothing is saved here. A row that cannot be read is left out and gets one error that says what to change; the other rows are still read. */
const FIELDS = { category: ["category", "kategori"], type: ["type", "typ"], nameLabel: ["name", "namn"], latin: ["latin name", "latinskt namn"], place: ["location", "platsbeskrivning", "plats"],
  goodToKnow: ["good to know", "bra att veta"], other: ["other", "övrigt"], planted: ["planted", "planterad"], heightCm: ["height (cm)", "höjd (cm)"], widthCm: ["width (cm)", "bredd (cm)"] };
const COLUMNS = { id: ["id"], ...FIELDS, state: ["position", "mode", "läge"], x: ["x (m)"], y: ["y (m)"], changed: ["changed", "ändrad"] };
const STATES = { placed: "placed", utsatt: "placed", guessed: "guessed", gissat: "guessed" };
const ID = /^V\d{3,}$/, LONGEST = 500, FARTHEST = 1000;
const tidy = (s) => String(s ?? "").replace(/\s+/g, " ").trim();
const number = (s) => { const t = s.replace(/^[−–]/, "-"); return /^[-+]?\d+([.,]\d+)?$/.test(t) ? Number(t.replace(",", ".")) : NaN; };

/** The text of a file. Excel often saves CSV in the Windows alphabet instead of UTF-8. */
export function csvText(bytes) {
  try { return new TextDecoder("utf-8", { fatal: true }).decode(bytes); } catch (e) { return new TextDecoder("windows-1252").decode(bytes); }
}

/** Rows of cells. row = the row number Excel shows: a line break inside quotation marks does not start a new row. open = the row with a quotation mark that never ends. */
function cells(text, sep, first) {
  const rows = []; let row = [], cell = "", quoted = false, n = first;
  const end = () => { row.push(cell); cell = ""; }, line = () => { end(); rows.push({ row: n++, cells: row }); row = []; };
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) { if (c !== '"') cell += c; else if (text[i + 1] === '"') { cell += c; i++; } else quoted = false; }
    else if (c === '"' && !cell) quoted = true;
    else if (c === sep) end();
    else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; line(); }
    else cell += c;
  }
  if (quoted) return { rows, open: n };
  if (cell || row.length) line();
  return { rows, open: 0 };
}

/** { plants, positions, replaces, errors }
 *  plants = as itemList in plantdata.js gives them; guess is set for a guessed position. positions = { id: [x, y] } for those placed on the map.
 *  replaces = the ids that are already in the home (taken). A row without an ID is a new plant and gets the next free one.
 *  errors = [{ row, text, values }]: text is English with {places}, so that the card can translate it. */
export function readPlantCsv(text, taken = []) {
  const out = { plants: [], positions: {}, replaces: [], errors: [] }, wrong = (row, message, values = {}) => { out.errors.push({ row, text: message, values: { n: row, ...values } }); };
  let body = String(text ?? "").replace(/^\ufeff/, ""), first = 1, sep = "";
  const told = /^"?sep=(.)"?\r?\n/i.exec(body);   // a line some programs add for Excel
  if (told) { sep = told[1]; body = body.slice(told[0].length); first = 2; }
  const top = body.split(/\r?\n|\r/, 1)[0];
  sep ||= [";", ",", "\t"].reduce((a, b) => (top.split(b).length > top.split(a).length ? b : a));
  const { rows, open } = cells(body, sep, first), head = rows.shift(), at = {};
  if (head) head.cells.forEach((name, i) => { const key = Object.keys(COLUMNS).find((k) => COLUMNS[k].includes(tidy(name).toLowerCase())); if (key && !(key in at)) at[key] = i; });
  if (!("nameLabel" in at) && !("type" in at)) { wrong(first, "Row {n} must have the headings, for example ID, Category, Type and Name. Export a list from the map to see how the file should look."); return out; }

  const seen = new Map(), fresh = [], used = new Set(taken);   // used: also the numbers of rows with an error, so that a new plant never gets them
  for (const { row, cells: c } of rows) {
    if (!c.some((v) => tidy(v))) continue;
    const get = (key) => tidy(c[at[key]]), id = get("id").toUpperCase(), plant = { id };
    for (const f of Object.keys(FIELDS)) plant[f] = get(f);
    if (c.slice(head.cells.length).some((v) => tidy(v))) { wrong(row, 'Row {n} has more columns than the headings. Put quotation marks (") around a text that contains {s}.', { s: sep === "\t" ? "a tab" : sep }); continue; }
    if (id && !ID.test(id)) { wrong(row, "Row {n}: the ID {v} must be V and at least three digits, for example V012. Leave it empty for a new plant.", { v: get("id") }); continue; }
    if (id) used.add(id);
    if (seen.has(id)) { wrong(row, "Row {n}: the ID {v} is already used in row {m}. Every plant needs its own, or leave it empty for a new plant.", { v: id, m: seen.get(id) }); continue; }
    if (!plant.nameLabel && !plant.type) { wrong(row, "Row {n}: enter a name or a type."); continue; }
    const long = Object.keys(FIELDS).find((f) => plant[f].length > LONGEST);
    if (long) { wrong(row, "Row {n}: the text under {h} is longer than {m} characters.", { h: tidy(head.cells[at[long]]), m: LONGEST }); continue; }
    const size = ["heightCm", "widthCm"].find((f) => { const s = plant[f].replace(/\s*cm$/i, ""), v = number(s); if (!s) return false; plant[f] = String(v); return !(Number.isInteger(v) && v >= 1 && v <= 4000); });
    if (size) { wrong(row, "Row {n}: {h} must be whole centimetres from 1 to 4000, not {v}.", { h: tidy(head.cells[at[size]]), v: get(size) }); continue; }
    const x = get("x"), y = get("y"), p = [number(x), number(y)], state = STATES[get("state").toLowerCase()];
    if (!x !== !y) { wrong(row, "Row {n}: a position needs both X and Y. Fill in both, or leave both empty."); continue; }
    if (x && !p.every(Number.isFinite)) { wrong(row, "Row {n}: the position {v} is not a number in metres, for example 4.25.", { v: Number.isFinite(p[0]) ? y : x }); continue; }
    if (x && p.some((v) => Math.abs(v) > FARTHEST)) { wrong(row, "Row {n}: the position is more than {m} m from the house. Has a decimal sign been lost?", { m: FARTHEST }); continue; }
    if (!x && state) { wrong(row, "Row {n}: the plant has a position but X and Y are empty. Fill in both, or write Not placed."); continue; }
    if (id) seen.set(id, row); else fresh.push(plant);
    if (get("changed")) plant.changed = get("changed");
    if (x && state === "guessed") plant.guess = p; else if (x) plant.at = p;   // coordinates count even if the word before them was not changed
    out.plants.push(plant);
  }
  if (open) wrong(open, 'Row {n} has a quotation mark (") that never ends. That row and everything after it was left out.');
  let last = Math.max(0, ...[...used].filter((v) => ID.test(v)).map((v) => parseInt(v.slice(1), 10)));
  for (const plant of fresh) plant.id = "V" + String(++last).padStart(3, "0");
  for (const plant of out.plants) if (plant.at) { out.positions[plant.id] = plant.at; delete plant.at; }
  const home = new Set(taken); out.replaces = out.plants.map((v) => v.id).filter((v) => home.has(v));
  return out;
}
