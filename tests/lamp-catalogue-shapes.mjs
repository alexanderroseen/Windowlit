// lamp-catalog.json is the only source for the lamp catalogue. The card fetches it when somebody searches for a lamp or opens its details.
// To draw the lamps of the home it is enough to know their shapes, and those are in lamp-catalog-shapes.json, which this script writes:
//   node lamp-catalogue-shapes.mjs            says whether the shapes are up to date
//   node lamp-catalogue-shapes.mjs --write    writes them again. Do this after every change in lamp-catalog.json.
// Each row in the file: [family, source code, length, shape, number of lights, numbers]. Numbers that share all five share a row.
// The numbers of a row are in order, and each is written as a small letter and the rest: the letter says how many characters it shares with the number
// before (a = none, b = one ... z = 25). A number never has a small letter of its own, so the next letter is where the next number begins:
// LWA001, LWA004 and LWB010 become aLWA001f4cB010. The key is "rows"; the older file had "shapes" with | between whole numbers.
import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

export const FN = new URL('../custom_components/windowlit/www/windowlit/fn/', import.meta.url);
export const WHOLE = 'lamp-catalog.json', SHAPES = 'lamp-catalog-shapes.json';

const MOST = 25;
export function packed(numbers) {
  let before = '', out = '';
  for (const nr of [...numbers].sort()) {
    let same = 0; while (same < MOST && same < before.length && before[same] === nr[same]) same++;
    out += String.fromCharCode(97 + same) + nr.slice(same); before = nr;
  }
  return out;
}
export function unpacked(text) {
  const out = []; let nr = '';
  for (const [, same, rest] of text.matchAll(/([a-z])([^a-z]*)/g)) out.push(nr = nr.slice(0, same.charCodeAt(0) - 97) + rest);
  return out;
}

export function shapesOf(catalogue) {
  const rows = new Map();
  for (const [nr, [fam, code, , len, body, count]] of Object.entries(catalogue.k)) {
    if (!nr || /[a-z]/.test(nr)) throw new Error('a model number cannot be empty or have small letters: ' + nr);
    const key = JSON.stringify([fam, code, len ?? null, body ?? null, count ?? null]);
    if (rows.has(key)) rows.get(key).push(nr); else rows.set(key, [nr]);
  }
  return `{"v":2,"rows":[\n${[...rows].map(([key, numbers]) => key.slice(0, -1) + ',' + JSON.stringify(packed(numbers)) + ']').join(',\n')}\n]}\n`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const text = shapesOf(JSON.parse(await readFile(new URL(WHOLE, FN), 'utf8'))), now = await readFile(new URL(SHAPES, FN), 'utf8').catch(() => '');
  if (process.argv.includes('--write')) { await writeFile(new URL(SHAPES, FN), text); console.log(`${SHAPES}: ${(text.length / 1000).toFixed(1)} kB`); }
  else if (now.replace(/\r\n/g, '\n') === text) console.log('up to date');
  else { console.error(`${SHAPES} is older than ${WHOLE}. Run: node lamp-catalogue-shapes.mjs --write`); process.exitCode = 1; }
}
