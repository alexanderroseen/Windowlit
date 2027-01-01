/* Checks the furniture catalogue. The rules are explained in CATALOGUE.md.
     node tests/check-catalogue.mjs               every type
     node tests/check-catalogue.mjs loftBed sofa  only these, with size and triangles
     node tests/check-catalogue.mjs --write       copies the rows of catalog.json to the parts, home-templates-<part>.js
     node tests/check-catalogue.mjs --sources     lists the types that do not say where their size comes from
   Silent with exit code 0 = everything is fine. */
import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

globalThis.self = globalThis;
const base = new URL('../custom_components/windowlit/www/windowlit/fn/', import.meta.url);
const read = async (path) => JSON.parse(await readFile(new URL(path, base), 'utf8'));
const HEX = /^#[0-9a-f]{6}$/;
const REQUIRED = ['nameLabel', 'group', 'shelf', 'm', 'f', 'modeKey'];
const OPTIONAL = ['template', 'form', 'pal', 'pfx', 'search', 'place', 'turn', 'mount', 'edge', 'up', 'upDrawn', 'carries', 'lit', 'shines', 'linking', 'seasons', 'source', 'noSource'];
export const MAX_TRIANGLES = 1500;
/* More than this on one shelf is too much to look through: divide the shelf. */
export const MAX_ON_SHELF = 25;
/* Drawn before these rules: they may miss their size or have more triangles. Take a name away when the model is fixed, never add one. */
const OLDER = new Set("yardOutdoorKitchen workBench".split(" "));

/* Drawn with the height above the floor in the drawing itself, before the field up. Take a name away when the drawing starts at 0, never add one. */
const DRAWN_UP = new Set(['towelRail', 'mirror']);
/* The height is the height of the stove. The flue above it reaches the ceiling of the room, so the stove is measured in a room that is no higher than itself. */
const FLUE = new Set(['fireplace']);
/* The height of the room that a drawing gets when nobody says anything else, in centimetres. */
const CEILING = 250;

/* The kit in this module has the whole catalogue; the types a home needs from the start are read before it is loaded. */
export async function loadCatalogue() {
  const kit = await import(new URL('kit.js', base)), fresh = await import(new URL('kit.js?start', base));
  const start = new Set(Object.keys(fresh.TYPES)), catalogue = await read('catalog.json'), types = await kit.types(read);
  const { PARTS, partOf } = await import(new URL('home-templates-parts.js', base)), known = new Set([...start, ...partOf.keys()]);
  return { catalogue, types, known, PARTS, groups: kit.GROUPS, shelves: catalogue.shelves, buildObject: kit.buildObject };
}

/* What a part says about its types: the rows of catalog.json without what is only read in the catalogue itself. */
const ONLY_IN_CATALOGUE = ['nameLabel', 'shelf', 'search', 'source', 'noSource'], ROWS = /export const rows = (?:\{|Object\.fromEntries\()[\s\S]*;\n$/;
export const partRows = (list, types) => Object.fromEntries(list.split(' ').filter((id) => types[id]).map((id) => [id, Object.fromEntries(Object.entries(types[id]).filter(([key]) => !ONLY_IN_CATALOGUE.includes(key)))]));
/* Preserve insertion order (including the keys on either side of template).
   A part is self-contained, so loading its rows never needs another request. */
const rowsText = (rows) => {
  const entries = Object.entries(rows), json = JSON.stringify;
  const common = (key) => {
    const counts = new Map();
    for (const [, row] of entries) counts.set(row[key], (counts.get(row[key]) || 0) + 1);
    return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0];
  };
  const group = common('group'), modeKey = common('modeKey');
  const lines = entries.map(([id, row]) => {
    const keys = Object.keys(row), at = keys.indexOf('template');
    if (at < 4 || row.template !== id || keys.slice(0, 4).join() !== 'group,m,f,modeKey') return [id, row];
    const fields = (names) => Object.fromEntries(names.map((key) => [key, row[key]]));
    const before = fields(keys.slice(4, at)), after = fields(keys.slice(at + 1));
    if (row.group !== group) before.group = row.group;
    if (row.modeKey !== modeKey) before.modeKey = row.modeKey;
    const args = [id, row.m, row.f];
    if (Object.keys(before).length || Object.keys(after).length) args.push(before);
    if (Object.keys(after).length) args.push(after);
    return args;
  });
  const plain = 'export const rows = {\n' + entries.map(([id, row]) => '  ' + id + ': ' + json(row) + ',\n').join('') + '};\n';
  const compact = 'export const rows = Object.fromEntries([\n' + lines.map((args) => '  ' + json(args) + ',\n').join('') +
    '].map(([template, m, f, before, after]) => [template, f ? { group: ' + json(group) + ', m, f, modeKey: ' + json(modeKey) + ', ...before, template, ...after } : m]));\n';
  return compact.length < plain.length ? compact : plain;
};
const partFile = (part) => new URL(`home-templates-${part}.js`, base);
export async function writeParts({ PARTS, catalogue }) {
  for (const [part, list] of Object.entries(PARTS)) {
    const before = (await readFile(partFile(part), 'utf8')).replaceAll('\r\n', '\n'), after = before.replace(ROWS, () => rowsText(partRows(list, catalogue.types)));
    if (after !== before) await writeFile(partFile(part), after);
  }
}
/* What is wrong with the parts, as text: a type in the wrong place, or rows that are not the same as in catalog.json. */
export async function partErrors({ PARTS, catalogue: { types }, groups }) {
  const out = [], seen = new Set(), own = new Set(groups.map((group) => group.toLowerCase()));
  for (const [part, list] of Object.entries(PARTS)) {
    const { rows, drawings } = await import(partFile(part)), drawn = drawings({});
    for (const id of list.split(' ')) {
      if (seen.has(id)) out.push(`${id}: is in two parts in fn/home-templates-parts.js`); seen.add(id);
      if (!types[id]) { out.push(`${id}: is in fn/home-templates-parts.js but not in catalog.json`); continue; }
      if (own.has(part) && types[id].group.toLowerCase() !== part) out.push(`${id}: is in the part ${part}, but its group is ${types[id].group}`);
      if (Object.keys(drawn).length && !drawn[types[id].template]) out.push(`${id}: the drawing ${types[id].template} is not in fn/home-templates-${part}.js`);
    }
    if (JSON.stringify(rows) !== JSON.stringify(partRows(list, types))) out.push(`fn/home-templates-${part}.js: the rows are not the same as in catalog.json. Run: node tests/check-catalogue.mjs --write`);
  }
  return out;
}

/* Where the shape comes from: your own photo, your own measurements, or a page with the measurements. Own drawing is for older models that were drawn from our own photos. */
const isSource = (s) => s === 'photo' || s === 'own drawing' || s === 'measurements' || (typeof s === 'string' && s.length <= 300 && /^https:\/\/[^\s"<>]+$/.test(s) && URL.canParse(s));

/* Why a type needs no source: it grows, or its size is decided by the house, the garden or the person who places it. */
export const NO_SOURCE = ['plant', 'fitted'];
/* The types that say neither where the size comes from nor why it needs no source. */
export const withoutSource = (types) => Object.keys(types).filter((id) => !types[id].source && !types[id].noSource);

/* What somebody wrote, short enough for a line. */
const written = (value) => { const text = JSON.stringify(value) ?? 'nothing'; return text.length > 80 ? `${text.slice(0, 77)}...` : text; };
/* The word that is most like the one that was written, or nothing. */
export function closest(word, list) {
  const far = (a, b) => { let row = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { const next = [i]; for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] !== b[j - 1])); row = next; } return row[b.length]; };
  if (typeof word !== 'string') return undefined;
  const [best] = list.map((w) => [far(word.toLowerCase(), w.toLowerCase()), w]).sort((a, b) => a[0] - b[0]);
  return best && best[0] <= Math.max(2, word.length * 0.34) ? best[1] : undefined;
}
const meant = (word, list) => { const w = closest(word, list); return w ? ` Did you mean "${w}"?` : ''; };

/* What is wrong with catalog.json as text, before it is read: JSON itself lets the last of two rows with the same id win without a word. */
export function textErrors(text) {
  try { JSON.parse(text); } catch (e) {
    const at = /position (\d+)/.exec(e.message), line = at && text.slice(0, at[1]).split('\n').length;
    return [`catalog.json cannot be read${line ? `: something is wrong on line ${line} or just before it` : ''}. Often a comma is missing between two rows, or there is one too many after the last. (${e.message})`];
  }
  const out = [], open = []; let line = 1, key;
  for (const [token] of text.matchAll(/"(?:[^"\\]|\\.)*"(?:\s*:)?|[{}[\]]|\n/g)) {
    const top = open.at(-1);
    if (token === '{' || token === '[') open.push({ name: key, seen: token === '{' ? new Map() : null }); else if (token === '}' || token === ']') open.pop();
    else if (token.endsWith(':') && top?.seen) {
      key = JSON.parse(token.slice(0, -1).trimEnd());
      const first = top.seen.get(key), where = open.length === 2 ? { types: 'id', shelves: 'shelf' }[top.name] : undefined;
      if (first === undefined) top.seen.set(key, line);
      else if (where === 'id') out.push(`${key}: the id is in catalog.json twice, on line ${first} and line ${line}. Only the last row would be used. Give the new model an id of its own`);
      else if (where === 'shelf') out.push(`shelf ${key}: is in catalog.json twice, on line ${first} and line ${line}. Take one of them away`);
      else out.push(`${open.length === 3 ? `${top.name}: ` : ''}${key} is written twice, on line ${first} and line ${line} of catalog.json. Take one of them away`);
    }
    line += token.split('\n').length - 1;
  }
  return out;
}

/* What is wrong with one row, as text that says what to do. An empty list = fine. */
export function rowErrors(id, row, { known, groups, shelves }) {
  const out = [], say = (ok, text) => { if (!ok) out.push(text); };
  if (!row || typeof row !== 'object' || Array.isArray(row)) return ['the row is not an object'];
  say(/^[a-z][A-Za-z0-9]{1,39}$/.test(id), 'the id is camelCase, starts with a small letter and has 2 to 40 characters, such as loftBed');
  for (const key of REQUIRED) say(key in row, `${key} is missing: see the table in CATALOGUE.md`);
  for (const key of Object.keys(row)) say(REQUIRED.includes(key) || OPTIONAL.includes(key), `unknown field ${key}.${meant(key, [...REQUIRED, ...OPTIONAL])} The fields are in the table in CATALOGUE.md`);
  say(typeof row.nameLabel === 'string' && /^\S.{0,58}\S$/.test(row.nameLabel), `nameLabel is the name people see, 2 to 60 characters, not ${written(row.nameLabel)}`);
  say(groups.includes(row.group), `group is one of ${groups.join(', ')}, not ${written(row.group)}.${meant(row.group, groups)}`);
  say(Object.hasOwn(shelves, row.shelf), `shelf: there is no shelf ${written(row.shelf)}.${meant(row.shelf, Object.keys(shelves))} The shelf is one of ${Object.keys(shelves).join(', ')}`);
  say(Array.isArray(row.m) && row.m.length === 3 && row.m.every((v) => Number.isFinite(v) && v >= 0.5 && v <= 2000), `m is three numbers without quotation marks, [width, depth, height] in centimetres, each 0.5 to 2000. Now it is ${written(row.m)}`);
  say(Array.isArray(row.f) && row.f.length === 2 && row.f.every((c) => HEX.test(c)), `f is two colours, #rrggbb in small letters, not ${written(row.f)}`);
  say(['floor', 'surface', 'roof', 'height'].includes(row.modeKey), `modeKey is floor, surface, roof or height, not ${written(row.modeKey)}`);
  say(row.mount === undefined || ['floor', 'surface', 'wall', 'ceiling', 'roof'].includes(row.mount), 'mount is floor, surface, wall, ceiling or roof');
  if (row.mount === 'wall') say(Number.isInteger(row.up) && row.up >= 5 && row.up <= 300, 'up is missing: how high above the floor it starts on the wall, 5 to 300 centimetres');
  else say(!('up' in row) && (!('upDrawn' in row) || row.modeKey === 'roof'), 'up is only for what hangs on a wall: add "mount": "wall"');
  if (row.mount === 'roof') say(row.modeKey === 'floor', 'mount roof goes with modeKey floor: modeKey roof is the ceiling of a room');
  if (row.mount === 'wall') say(row.modeKey !== 'roof', 'mount wall does not go with modeKey roof');
  if (row.mount === 'ceiling') say(row.modeKey === 'roof', 'mount ceiling goes with modeKey roof: otherwise it lands on the floor or on a table');
  if ('lit' in row) say(row.lit === 'a' && row.form && row.group === 'Lighting' && row.form.some(([, part]) => part === 'a') && row.form.some(([, part]) => part === 'b'), 'lit is a, for a lamp with a form where the first colour shines and not the second');
  if ('edge' in row) say(row.edge === 'deck' && row.group === 'Lighting' && row.mount === 'wall', 'edge is deck, for a lamp in the edge of a deck');
  if ('shines' in row) say(['down', 'upDown'].includes(row.shines) && row.group === 'Lighting' && row.mount === 'wall', 'shines is down or upDown, for a lamp on a wall');
  if ('carries' in row) say(row.carries === 'roof' && row.modeKey === 'floor' && row.mount !== 'roof', 'carries is roof, for what stands on the ground and has a roof that solar panels can lie on');
  if ('upDrawn' in row && row.modeKey === 'roof') say(row.upDrawn === 0, 'with modeKey roof, upDrawn is 0: the drawing starts at 0, and it is lifted to the ceiling when it is placed');
  else if ('upDrawn' in row) say(DRAWN_UP.has(id) && row.upDrawn === row.up, 'upDrawn is only for older drawings, and the same as up. Let the drawing start at 0 instead');
  if ('linking' in row) say([].concat(row.linking).length > 0 && [].concat(row.linking).every((d) => /^[a-z_]+$/.test(d)) && new Set([].concat(row.linking)).size === [].concat(row.linking).length, 'linking is a kind of entity, or a list of different kinds with the usual one first');
  say(typeof row.template === 'string' || (row.form && typeof row.form === 'object'), 'template or form is missing');
  const pal = Object.entries(row.pal || {});
  say(pal.length <= 12 && pal.every(([name, c]) => /^[a-z]\w{1,15}$/.test(name) && HEX.test(c)), 'pal has at most 12 names with #rrggbb');
  const words = row.search ?? [];
  say(Array.isArray(words) && words.every((w) => typeof w === 'string' && w && w === w.trim().toLocaleLowerCase()) && new Set(words).size === words.length, 'search is a list of different words in small letters');
  if ('source' in row) {
    const list = Array.isArray(row.source) ? row.source : [], wrong = list.filter((s) => !isSource(s)), http = wrong.find((s) => /^http:/i.test(s));
    say(list.length >= 1 && list.length <= 4 && !wrong.length && new Set(list).size === list.length, `source is a list of "photo", "measurements", "own drawing" or links that start with https://, one to four different ones${http ? `. ${written(http)} starts with http://: open the page with https:// and copy that address` : wrong.length ? `, not ${written(wrong[0])}` : ''}`);
  }
  if ('noSource' in row) {
    say(NO_SOURCE.includes(row.noSource), `noSource is "plant" for what grows, or "fitted" for what is made to fit the house or the garden, not ${written(row.noSource)}. If you do not know where the size comes from, leave the field out`);
    say(!('source' in row), 'has both source and noSource: keep source and take noSource away');
  }
  say(known.has(id), 'the id is missing in fn/home-templates-parts.js, so it is not drawn for people who only look. Add it to the list of the part that has the drawing');
  return out;
}

/* What is wrong with the shelves, as text: a shelf without a name, an empty one or one with too much on it. */
export function shelfErrors({ shelves, types }) {
  const out = [], count = {}, names = new Set(); for (const row of Object.values(types)) count[row.shelf] = (count[row.shelf] || 0) + 1;
  for (const [id, shelf] of Object.entries(shelves || {})) {
    const say = (ok, text) => { if (!ok) out.push(`shelf ${id}: ${text}`); }, { name, heading, search, ...more } = shelf;
    say([name, heading].every((s) => typeof s === 'string' && /^[A-Z].{1,38}\S$/.test(s)) && !Object.keys(more).length, 'has a name and a heading, 3 to 40 characters, and search');
    say(Array.isArray(search) && search.length && search.every((w) => typeof w === 'string' && w && w === w.trim().toLocaleLowerCase()) && new Set(search).size === search.length, 'search is a list of different words in small letters');
    say(!names.has(name), 'has the same name as another shelf'); names.add(name);
    say(count[id], 'is empty'); say(!(count[id] > MAX_ON_SHELF), `has ${count[id]} types, at most ${MAX_ON_SHELF}: divide it`);
  }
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
  if (triangles > MAX_TRIANGLES) errors.push(`${triangles} triangles, at most ${MAX_TRIANGLES}: give round shapes fewer corners, and leave out what nobody sees`);
  size.forEach((have, k) => { if (Math.abs(have - m[k]) > Math.max(4, m[k] * 0.05)) errors.push(`${['width', 'depth', 'height'][k]} becomes ${have.toFixed(1)} cm instead of ${m[k]}: the drawing does not fill the size in m. Draw with b, d and h, or correct m`); });
  const start = row.upDrawn || 0;
  if (row.modeKey === 'roof' && !('upDrawn' in row) && Math.abs(y[1] - CEILING) > 1) errors.push(`the drawing reaches ${y[1].toFixed(1)} cm, not the ceiling: draw it from the fifth argument of the model, or let it start at 0 and add "upDrawn": 0`);
  if ((row.modeKey === 'floor' || row.mount === 'wall' || 'upDrawn' in row) && Math.abs(y[0] - start) > 1) errors.push(row.mount === 'wall' ? `the drawing starts ${y[0].toFixed(1)} cm up, not ${start}: up is added when it is placed` : `starts ${y[0].toFixed(1)} cm above the floor`);
  return { errors, triangles, size };
}

export async function check(only = []) {
  const text = textErrors(await readFile(new URL('catalog.json', base), 'utf8'));
  if (text.some((t) => t.startsWith('catalog.json cannot be read'))) return { errors: text, notes: [] };
  const all = await loadCatalogue(), { catalogue, buildObject } = all, errors = [...text], notes = [];
  if (catalogue.format !== 'sg-katalog-bas' || catalogue.version !== 1) errors.push('catalog.json: format sg-katalog-bas and version 1');
  for (const id of only) if (!catalogue.types[id]) errors.push(`${id}: not in catalog.json.${meant(id, Object.keys(catalogue.types))}`);
  for (const [id, row] of Object.entries(catalogue.types)) {
    if (only.length && !only.includes(id)) continue;
    const wrong = rowErrors(id, row, all); errors.push(...wrong.map((text) => `${id}: ${text}`)); if (wrong.length) continue;
    const s = shape(id, row, buildObject);
    if (only.length || !OLDER.has(id)) errors.push(...s.errors.map((text) => `${id}: ${text}`));
    if (!s.errors.length) notes.push(`${id}: ${s.size.map((v) => Math.round(v)).join(' x ')} cm, ${s.triangles} triangles, fine`);
    if (only.length && withoutSource({ [id]: row }).length) notes.push(`${id}: does not say where the size comes from. Add source if you know, see CATALOGUE.md`);
  }
  if (!only.length) errors.push(...shelfErrors(catalogue), ...await partErrors(all));
  return { errors, notes };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const words = process.argv.slice(2), write = words.includes('--write');
  if (words.includes('--sources')) { const { types } = await read('catalog.json'), list = withoutSource(types); console.log(`${list.length} of ${Object.keys(types).length} types do not say where their size comes from${list.length ? `: ${list.join(', ')}` : ''}`); process.exit(); }
  if (write) await writeParts(await loadCatalogue());
  const { errors, notes } = write ? { errors: [], notes: [] } : await check(words);
  if (process.argv.length > 2) for (const text of notes) console.log(text);
  for (const text of errors) console.error(text);
  if (errors.length) console.error(`${errors.length === 1 ? 'One thing' : `${errors.length} things`} to correct. The rules are in CATALOGUE.md.`);
  process.exitCode = errors.length ? 1 : 0;
}
