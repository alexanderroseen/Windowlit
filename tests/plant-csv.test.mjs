import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

globalThis.self ??= globalThis;
const www = new URL('../custom_components/windowlit/www/windowlit/', import.meta.url);
const { csvText, readPlantCsv } = await import(new URL('fn/plant-csv.js', www)), { csv, itemList } = await import(new URL('plants/plantdata.js', www));
const demo = itemList(null, JSON.parse(await readFile(new URL('plants/plants.json', www), 'utf8')));
const HEAD = 'ID;Category;Type;Name;Latin name;Location;Good to know;Other;Planted;Height (cm);Width (cm);Mode;X (m);Y (m);Changed';
const read = (...rows) => readPlantCsv([HEAD, ...rows].join('\r\n')), said = (r) => r.errors.map((e) => e.text.replace(/\{(\w+)\}/g, (m, k) => { assert.ok(k in e.values, `${m} in ${e.text}`); return e.values[k]; }));

test('the example garden comes back exactly as it was exported, in both forms', () => {
  assert.equal(demo.length, 16);
  for (const english of [true, false]) {
    const r = readPlantCsv(csv(demo, {}, english));
    assert.deepEqual(r.errors, []); assert.deepEqual(r.plants, demo); assert.deepEqual(r.positions, {});
  }
});

test('moved and removed plants, sizes and difficult texts survive the trip', () => {
  const list = [
    { ...demo[0], goodToKnow: 'Prune; "hard", in March, 2 m', heightCm: '250', widthCm: '90', changed: '2026-05-01 10:00' },
    { ...demo[1] }, { ...demo[2] },
  ], positions = { [demo[0].id]: [-12.35, 0], [demo[1].id]: null };
  for (const english of [true, false]) {
    const r = readPlantCsv(csv(list, positions, english));
    assert.deepEqual(r.errors, []); assert.deepEqual(r.positions, { [demo[0].id]: [-12.35, 0] });
    const { guess: a, ...first } = list[0], { guess: b, ...second } = list[1];   // the list has one position per plant: the saved one goes before the guess
    assert.deepEqual(r.plants, [first, second, list[2]]);
    assert.equal(csv(r.plants, r.positions, english), csv(list, positions, english), 'a second export is the same file');
  }
});

test('a file that Excel has changed is still read', () => {
  const rows = 'ID,Name,Type,X (m),Y (m)\nV001,"Two\nlines",Plum,"1,5",-2\n,,,,\n,New,Pear,,';
  const r = readPlantCsv('sep=,\n' + rows);
  assert.deepEqual(r.errors, []); assert.deepEqual(r.plants.map((v) => [v.id, v.nameLabel]), [['V001', 'Two lines'], ['V002', 'New']]); assert.deepEqual(r.positions, { V001: [1.5, -2] });
  assert.equal(readPlantCsv('Name\tType\nA\tPlum').plants[0].type, 'Plum');
  assert.equal(readPlantCsv('ID;Kategori;Typ;Namn;Platsbeskrivning;Läge;X (m);Y (m)\nV003;;Plommon;A;Vid grinden;Gissat;1,25;2,00').plants[0].guess[0], 1.25, 'the older map in Swedish');
  assert.equal(csvText(new Uint8Array([0xc4, 0x70])), 'Äp'); assert.equal(csvText(new TextEncoder().encode('Äp')), 'Äp');
});

test('a new plant gets a number that nothing else has', () => {
  const r = readPlantCsv('ID;Name;Height (cm)\nV007;A;\n;B;\nV020;C;tall\nv009;D;', ['V003', 'V009']);
  assert.deepEqual(r.plants.map((v) => v.id), ['V007', 'V021', 'V009']); assert.deepEqual(r.replaces, ['V009']); assert.equal(r.errors.length, 1);
});

test('every row that cannot be read says what is wrong, and the others are kept', () => {
  const row = (o) => ['id', 'category', 'type', 'name', 'latin', 'place', 'good', 'other', 'planted', 'h', 'w', 'state', 'x', 'y', 'changed'].map((k) => o[k] ?? '').join(';');
  const r = read(row({ id: 'V001', name: 'Good' }), row({ id: '12', name: 'A' }), row({ id: 'V001', name: 'B' }), row({ id: 'V004', latin: 'Only latin' }), row({ id: 'V005', name: 'C', h: '2,5 m' }), row({ id: 'V006', name: 'D', x: '1' }),
    row({ id: 'V007', name: 'E', x: '1', y: 'north' }), row({ id: 'V008', name: 'F', x: '425', y: '100200' }), row({ id: 'V009', name: 'G', state: 'Placed' }), row({ id: 'V010', name: 'H' }) + ';extra', row({ id: 'V011', name: 'x'.repeat(501) }), row({ id: 'V012', name: 'Also good' }));
  assert.deepEqual(r.plants.map((v) => v.id), ['V001', 'V012']); assert.deepEqual(r.errors.map((e) => e.row), [3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  const texts = said(r); texts.forEach((t, i) => assert.ok(t.startsWith(`Row ${i + 3}`), t));
  assert.match(texts[0], /ID 12 must be V/); assert.match(texts[1], /V001 is already used in row 2/); assert.match(texts[2], /a name or a type/); assert.match(texts[3], /Height \(cm\) must be whole centimetres.*not 2,5 m/); assert.match(texts[4], /both X and Y/);
  assert.match(texts[5], /position north is not a number/); assert.match(texts[6], /more than 1000 m/); assert.match(texts[7], /X and Y are empty/); assert.match(texts[8], /more columns/); assert.match(texts[9], /under Name is longer than 500/);
});

test('a file that is not a plant list gives one error and no plants', () => {
  for (const text of ['', 'hello', 'a;b\n1;2', null]) { const r = readPlantCsv(text); assert.deepEqual(r.plants, []); assert.equal(r.errors.length, 1); assert.match(said(r)[0], /^Row 1 must have the headings/); }
  const r = readPlantCsv('Name;Type\nA;Plum\n"B;Pear\nC;Apple'); assert.equal(r.plants.length, 1); assert.match(said(r)[0], /^Row 3 has a quotation mark/);
});
