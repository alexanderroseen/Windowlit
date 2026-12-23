/* Checks the furniture catalogue. The rules are explained in CATALOGUE.md.
     node tests/check-catalogue.mjs               every type
     node tests/check-catalogue.mjs loftBed sofa  only these, with size and triangles
   Silent with exit code 0 = everything is fine. */
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

globalThis.self = globalThis;
const base = new URL('../custom_components/windowlit/www/windowlit/fn/', import.meta.url);
const read = async (path) => JSON.parse(await readFile(new URL(path, base), 'utf8'));
const HEX = /^#[0-9a-f]{6}$/;
const REQUIRED = ['nameLabel', 'group', 'm', 'f', 'modeKey'];
const OPTIONAL = ['template', 'form', 'pal', 'pfx', 'search', 'place', 'turn', 'mount', 'linking', 'seasons'];
export const MAX_TRIANGLES = 1500;
/* Drawn before these rules: they may miss their size or have more triangles. Take a name away when the model is fixed, never add one. */
const OLDER = new Set("yardOutdoorKitchen workBench".split(" "));

/* Hangs on the wall: how many centimetres above the floor it starts when it is placed on the floor. */
const HANGS = { towelRail: 80, mirror: 110 };
/* The height is the height of the stove. The flue above it reaches the ceiling of the room, so the stove is measured in a room that is no higher than itself. */
const FLUE = new Set(['fireplace']);

/* Older models too. Their drawings are corrected in a change of their own, which takes this line away. */
for (const id of "returnStairs tv flowerbed stairs stairPost trampoline playhouse powerRack weightBench legPress treadmill gymRings roundTub stoneGrill paellaGrill foldingChair octagonTable cantileverParasol stoneGrill2 slatFence deckStairs".split(" ")) OLDER.add(id);

/* The kit in this module has the whole catalogue; the types a home needs from the start are read before it is loaded. */
export async function loadCatalogue() {
  const kit = await import(new URL('kit.js', base)), fresh = await import(new URL('kit.js?start', base));
  const start = new Set(Object.keys(fresh.TYPES)), catalogue = await read('catalog.json'), types = await kit.types(read);
  const list = /const extended = new Set\(\[(.*?)\]\)/s.exec(await readFile(new URL('kit.js', base), 'utf8'));
  const known = new Set([...start, ...list[1].matchAll(/"(\w+)"/g)].map((x) => (Array.isArray(x) ? x[1] : x)));
  return { catalogue, types, known, groups: kit.GROUPS, buildObject: kit.buildObject };
}

/* What is wrong with one row, as text. An empty list = fine. */
export function rowErrors(id, row, { known, groups }) {
  const out = [], say = (ok, text) => { if (!ok) out.push(text); };
  if (!row || typeof row !== 'object' || Array.isArray(row)) return ['the row is not an object'];
  say(/^[a-z][A-Za-z0-9]{1,39}$/.test(id), 'the id is camelCase, starts with a small letter and has at most 40 characters');
  for (const key of REQUIRED) say(key in row, `${key} is missing`);
  for (const key of Object.keys(row)) say(REQUIRED.includes(key) || OPTIONAL.includes(key), `unknown field ${key}`);
  say(typeof row.nameLabel === 'string' && /^\S.{0,58}\S$/.test(row.nameLabel), 'nameLabel is 2 to 60 characters');
  say(groups.includes(row.group), `group is one of ${groups.join(', ')}`);
  say(Array.isArray(row.m) && row.m.length === 3 && row.m.every((v) => Number.isFinite(v) && v >= 0.5 && v <= 2000), 'm is [width, depth, height] in centimetres, 0.5 to 2000');
  say(Array.isArray(row.f) && row.f.length === 2 && row.f.every((c) => HEX.test(c)), 'f is two colours, #rrggbb in small letters');
  say(['floor', 'surface', 'roof', 'height'].includes(row.modeKey), 'modeKey is floor, surface, roof or height');
  say(typeof row.template === 'string' || (row.form && typeof row.form === 'object'), 'template or form is missing');
  const pal = Object.entries(row.pal || {});
  say(pal.length <= 12 && pal.every(([name, c]) => /^[a-z]\w{1,15}$/.test(name) && HEX.test(c)), 'pal has at most 12 names with #rrggbb');
  const words = row.search ?? [];
  say(Array.isArray(words) && words.every((w) => typeof w === 'string' && w && w === w.trim().toLocaleLowerCase()) && new Set(words).size === words.length, 'search is a list of different words in small letters');
  say(known.has(id), 'the type is missing in the list "extended" in fn/kit.js, so it is not drawn for people who only look');
  return out;
}

const measure = (parts) => [0, 1, 2].map((k) => { let a = Infinity, b = -Infinity; for (const { p } of parts) for (let i = k; i < p.length; i += 3) { a = Math.min(a, p[i]); b = Math.max(b, p[i]); } return [a, b]; });
/* Draws the row in one size: errors, triangles and the size that came out. */
export function shape(id, row, buildObject, m = row.m) {
  const errors = []; let model;
  try { model = buildObject('fm_check', { type: id, m, f: row.f, x: 0, y: 0, z: 0 }, FLUE.has(id) ? m[2] / 100 : undefined); } catch (e) { return { errors: [`cannot be drawn: ${e.message}`], triangles: 0, size: [0, 0, 0] }; }
  const { o: { d: parts }, material } = model, triangles = parts.reduce((n, part) => n + part.i.length / 3, 0);
  if (!triangles) return { errors: ['draws nothing'], triangles, size: [0, 0, 0] };
  for (const { m: name, p, i } of parts) if (!material[name] || !p.every(Number.isFinite) || !i.every((k) => Number.isInteger(k) && k >= 0 && k < p.length / 3)) errors.push('has a point, a triangle or a colour that does not exist');
  const [x, y, z] = measure(parts), size = [x, z, y].map(([a, b]) => b - a);
  if (triangles > MAX_TRIANGLES) errors.push(`${triangles} triangles, at most ${MAX_TRIANGLES}`);
  size.forEach((have, k) => { if (Math.abs(have - m[k]) > Math.max(4, m[k] * 0.05)) errors.push(`${['width', 'depth', 'height'][k]} becomes ${have.toFixed(1)} cm instead of ${m[k]}`); });
  if (row.modeKey === 'floor' && Math.abs(y[0] - (HANGS[id] || 0)) > 1) errors.push(`starts ${y[0].toFixed(1)} cm above the floor${HANGS[id] ? `, not ${HANGS[id]}` : ''}`);
  return { errors, triangles, size };
}

export async function check(only = []) {
  const all = await loadCatalogue(), { catalogue, buildObject } = all, errors = [], notes = [];
  if (catalogue.format !== 'sg-katalog-bas' || catalogue.version !== 1) errors.push('catalog.json: format sg-katalog-bas and version 1');
  for (const id of only) if (!catalogue.types[id]) errors.push(`${id}: not in catalog.json`);
  for (const [id, row] of Object.entries(catalogue.types)) {
    if (only.length && !only.includes(id)) continue;
    const wrong = rowErrors(id, row, all); errors.push(...wrong.map((text) => `${id}: ${text}`)); if (wrong.length) continue;
    const s = shape(id, row, buildObject);
    if (only.length || !OLDER.has(id)) errors.push(...s.errors.map((text) => `${id}: ${text}`));
    if (!s.errors.length) notes.push(`${id}: ${s.size.map((v) => Math.round(v)).join(' x ')} cm, ${s.triangles} triangles, fine`);
  }
  return { errors, notes };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { errors, notes } = await check(process.argv.slice(2));
  if (process.argv.length > 2) for (const text of notes) console.log(text);
  for (const text of errors) console.error(text);
  process.exitCode = errors.length ? 1 : 0;
}
