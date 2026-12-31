// Shared home maintenance records, independent of the drawing and of HA entity names.
// name: what the room or the thing was called when it was saved. It never decides which entry is shown, it only tells what an entry
// is about when its room or thing is no longer in the drawing.
// Load on demand only. The integration checks write permission and the revision on the server.
import { type } from "./commands.js";

export const BINDER_KEY = "sg_home_binder";
const lengths = { paintCode: 80, filter: 160, manual: 240 };
const fields = [...Object.keys(lengths), "warrantyUntil", "lastService", "serviceMonths"];
const invalid = () => { throw new TypeError("Invalid home binder data"); };
const object = value => value && typeof value === "object" && !Array.isArray(value) && Object.getPrototypeOf(value) === Object.prototype;
function only(value, keys) {
  if (!object(value) || Object.keys(value).some(key => !keys.includes(key))) invalid();
}
function text(value, limit) {
  if (typeof value !== "string" || !value.trim() || value.length > limit || /[\u0000-\u001f\u007f]/.test(value)) invalid();
  return value.trim();
}
function target(kind, id) {
  if (!["room", "item"].includes(kind) || text(id, 160) !== id) invalid();
  return { kind, id };
}
function days(y, m) {
  return [31, y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
}
function date(value) {
  if (typeof value !== "string" || !/^[1-9]\d{3}-\d{2}-\d{2}$/.test(value)) invalid();
  const [y, m, d] = value.split("-").map(Number);
  if (!days(y, m) || !d || d > days(y, m)) invalid();
  return value;
}
function clean(field, value) {
  if (field === "serviceMonths") {
    if (!Number.isInteger(value) || value < 1 || value > 1200) invalid();
    return value;
  }
  if (field in lengths) {
    const s = text(value, lengths[field]);
    if (/(?:[a-z][a-z0-9+.-]*:\/\/|www\.|^\/\/|^\\\\|^(?:data|javascript|mailto|file):)/i.test(s)) invalid();
    return s;
  }
  return date(value);
}
/** Can this be saved in the field? The same rules as when it is saved. */
export function fits(field, value) {
  try { clean(field, value); return true; } catch { return false; }
}
const plain = (value) => String(value ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, 160).trim();

export function nextService(record) {
  if (!record?.lastService || record.serviceMonths == null) return null;
  const [y, m, d] = date(record.lastService).split("-").map(Number);
  const index = m - 1 + clean("serviceMonths", record.serviceMonths);
  const year = y + Math.floor(index / 12), month = index % 12 + 1;
  if (year > 9999) invalid();
  const two = n => String(n).padStart(2, "0");
  return year + "-" + two(month) + "-" + two(Math.min(d, days(year, month)));
}

function parseRow(row) {
  only(row, ["kind", "id", "name", ...fields]);
  const entry = target(row.kind, row.id);
  if (!fields.some(field => Object.hasOwn(row, field))) invalid();
  if (Object.hasOwn(row, "name")) entry.name = text(row.name, 160);
  for (const field of fields) if (Object.hasOwn(row, field)) entry[field] = clean(field, row[field]);
  nextService(entry);
  return Object.freeze(entry);
}
const frame = (value) => { only(value, ["schema", "records"]); if (value.schema !== 1 || !Array.isArray(value.records)) invalid(); return value.records; };
function parse(value) {
  const seen = new Set();
  return { schema: 1, records: frame(value).map(row => {
    const entry = parseRow(row), key = entry.kind + ":" + entry.id;
    if (seen.has(key)) invalid();
    seen.add(key);
    return entry;
  }) };
}
/** Row by row, for a file where one of them can be faulty: [{ id: "room:kitchen", row }] with row null for one that cannot be used. Null when it is not a binder of this kind. */
export function binderRows(value) {
  let rows; try { rows = frame(value); } catch { return null; }
  const seen = new Set();
  return rows.map((row, i) => { try { const { kind, id } = parseRow(row), key = kind + ":" + id; if (seen.has(key)) invalid(); seen.add(key); return { id: key, row }; } catch { return { id: "#" + i, row: null }; } });
}

/** What takes an entry back to how it was: before and after are the entry on both sides of a change, null for none. */
export const backTo = (before, after) => Object.fromEntries(fields.filter((f) => before?.[f] !== after?.[f]).map((f) => [f, before?.[f] ?? null]));
/** A null field clears just that field. Removing the last field removes the entry. */
function change(value, kind, id, patch, name) {
  const identity = target(kind, id);
  only(patch, fields);
  const records = value.records.slice(), i = records.findIndex(r => r.kind === kind && r.id === id);
  const entry = { ...identity, ...(plain(name) && { name: "" }), ...records[i], ...(plain(name) && { name: plain(name) }) };
  for (const [field, v] of Object.entries(patch)) {
    if (v === null) delete entry[field];
    else entry[field] = clean(field, v);
  }
  nextService(entry);
  if (!fields.some(field => Object.hasOwn(entry, field))) {
    if (i !== -1) records.splice(i, 1);
  } else records[i < 0 ? records.length : i] = entry;
  return { schema: 1, records };
}

/** One read snapshot. Read again after saving. No unversioned fallback or automatic retry. */
export async function readBinder(home, key = BINDER_KEY) {
  if (!home?.user || home.demo || home.mqtt || typeof home.callWS !== "function") throw new Error("A connected Windowlit home is required");
  const user = home.user, connection = home.connection;
  const response = await home.callWS({ type: type("read"), key });
  if (typeof response?.version !== "string" || !response.version || typeof response.exists !== "boolean") invalid();
  const value = response.exists ? parse(response.value) : { schema: 1, records: [] };
  return Object.freeze({
    records: Object.freeze(value.records),
    get(kind, id) {
      target(kind, id);
      return value.records.find(r => r.kind === kind && r.id === id) ?? null;
    },
    /** saved(before, after): the whole binder on both sides of what was written, for a restore point. */
    async save(kind, id, patch, name, saved) {
      if (!user.is_admin || home.user !== user || home.connection !== connection || home.demo || home.mqtt) throw new Error("A home administrator is required");
      const next = change(value, kind, id, patch, name);
      if (JSON.stringify(value) === JSON.stringify(next)) return false;
      await home.callWS({ type: type("write"), key, version: response.version, value: next });
      saved?.(value, next); return true;
    },
  });
}
