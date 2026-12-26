import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
// Saved data with the names of before (fn/field-names.js) is read as it always was, and the large file with those names is fetched only then (fn/old-words.js).
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL('http://localhost/');
const box = new Map(); globalThis.localStorage = { getItem: (k) => box.get(k) ?? null, setItem: (k, v) => { box.set(k, v); }, removeItem: (k) => { box.delete(k); } };
const W = new URL('../custom_components/windowlit/www/windowlit/', import.meta.url), json = (f) => JSON.parse(readFileSync(new URL(f, W), 'utf8'));
const O = await import(new URL('fn/old-words.js', W)), { adaptSource } = await import(new URL('fn/new-source.js', W)), { mirrorParts } = await import(new URL('fn/idle-names.js', W));
const known = () => O.asNow({ hus: 1 }).house === 1;   // are the old names here?
const freeze = (v) => { if (v && typeof v === 'object') { Object.values(v).forEach(freeze); Object.freeze(v); } return v; };

// ---------- before anybody has needed the old names: the order of these matters ----------
test('data with the names of now is copied, and the old names are not fetched', async () => {
  const plan = freeze({ nameLabel: 'Kök', room: [{ id: 'kok', box: [0, 0, 4, 3], material: { hall: '#ffffff' } }, { id: 'hall' }], roomGroups: [{ id: 'g', room: ['kok', 'bastu'], light: ['light.kok'] }], n: null, on: true });
  const got = await O.asNew(plan); assert.deepEqual(got, plan); assert.notEqual(got, plan); assert.notEqual(got.room[0], plan.room[0]);
  for (const f of readdirSync(new URL('demo_homes/', W)).filter((x) => x.endsWith('.json'))) { const h = json('demo_homes/' + f); assert.deepEqual(await O.asNew(h), h, f); }
  for (const v of [null, undefined, 0, 'light.hus', 'Kök', '#d9d0c0', '', []]) assert.deepEqual(await O.asNew(v), v);
  const c = O.settings(freeze({ type: 'custom:windowlit-card', model_url: '/x/house.json', features: { sun: true }, vila_weather: true, idle_text: 'large' }), () => assert.fail('nothing to wait for')); assert.equal(c.features.sun, true); assert.equal(Object.isFrozen(c), false);
  assert.equal(known(), false);
});
test('what this display has saved: the names of now need nothing', async () => {
  box.set('sg_hus_skarm_typ', 'tile'); box.set('sg_hus_skarmar_cache', JSON.stringify({ standard: { tile: { sun: true } }, displays: { s123456: { type: 'tile', nameLabel: 'Hall', features: { bus: false } } } })); box.set('sg_hus_skarm_vy', 'not json');
  const { savedReady } = await import(new URL('functions.js', W)); await savedReady(); assert.equal(known(), false);
});
test('who follows a value gets every one, in order, also while the old names are on their way', async () => {
  let tell, stopped = 0; const seen = [], late = [], source = adaptSource({ follow: (n, cb) => { tell = cb; return () => { stopped++; }; }, readOut: async () => ({ hus: 'a' }) });
  const stop = source.follow('x', (v) => { seen.push(v); }); tell({ house: 0 }); assert.deepEqual(seen, [{ house: 0 }], 'at once');
  tell({ hus: 1 }); tell({ house: 2 }); tell({ hus: 3 }); assert.equal(seen.length, 1); const told = tell;
  source.follow('y', (v) => { late.push(v); })(); tell({ hus: 9 });   // stopped before the old names were here
  for (let i = 0; i < 200 && seen.length < 4; i++) await new Promise((r) => setTimeout(r, 5));
  assert.deepEqual(seen, [{ house: 0 }, { house: 1 }, { house: 2 }, { house: 3 }]); assert.deepEqual(late, []); assert.equal(known(), true);
  told({ hus: 4 }); assert.deepEqual(seen.at(-1), { house: 4 }, 'at once again'); assert.deepEqual(await source.readOut('x'), { house: 'a' }); stop(); told({ house: 5 }); assert.equal(seen.length, 5); assert.equal(stopped, 2);
});

// ---------- with the old names here ----------
const F = await import(new URL('fn/field-names.js', W)), OLD = [...F.OLD.keys()];
test('every old name is seen, as a field, as a value and in the settings of a card', () => {
  const missed = OLD.filter((w) => !O.hasOld({ [w]: 1 }) || (w !== 'hall' && !O.hasOld([w])) || !O.hasOld({ x: { [w]: 'y' } }, true)); assert.deepEqual(missed, [], 'run: node produkt/old_words.mjs'); assert.ok(OLD.length > 2000);
});
test('what is not seen as old is not changed by the old names: 20 000 made-up pieces of data', () => {
  let x = 7; const rnd = (n) => (x = Math.imul(x ^ x >>> 13, 1103515245) + 12345 >>> 0) % n, pick = (l) => l[rnd(l.length)];
  const NOW = [...new Set(F.OLD.values())], KEYS = ['id', 'room', 'rooms', 'rum', 'material', 'furnishings', 'regions', 'clickable', 'klickbara', 'snow', 'sno', 'text', 'nameLabel', 'namn', 'hall', 'language', 'photo', 'idle_text', 'vila_weather', 'modeKey', 'storage'], VALUES = ['hall', 'light.kok', 'Kök', 'foto', 'vagg', 'stor', '', 1, null, true];
  const word = () => (rnd(12) ? pick(NOW) : pick(OLD)), make = (d) => { const t = rnd(d ? 6 : 2); if (t < 1) return pick(VALUES); if (t < 2) return word(); if (t < 3) return Array.from({ length: rnd(3) }, () => make(d - 1)); return Object.fromEntries(Array.from({ length: rnd(4) }, () => [rnd(3) ? word() : pick(KEYS), make(d - 1)])); };
  let clean = 0, old = 0; for (let i = 0; i < 20000; i++) { const v = make(3); if (O.hasOld(v)) old++; else { clean++; assert.deepEqual(F.translateData(v), v, JSON.stringify(v)); } if (v && typeof v === 'object' && !Array.isArray(v) && !O.hasOld(v, true)) assert.deepEqual(F.adaptConfig(v), mirrorParts(v), JSON.stringify(v)); }
  assert.ok(clean > 3000 && old > 3000, `${clean} ${old}`);
});
test('old homes, pictures and plants are read as before', async () => {
  const old = { namn: 'Villa', rum: [{ id: 'kok', namn: 'Kök', lampor: ['light.kok'] }], klickbara: { hus: 'light.x' }, sno: { hus: 1 }, hall: 3, vaxter: [{ id: 'a', namn: 'Äpple' }] };
  assert.deepEqual(await O.asNew(old), F.translateData(old)); assert.equal((await O.asNew(old)).room[0].id, 'kok'); assert.equal((await O.asNew(old)).nameLabel, 'Villa');
  assert.deepEqual(O.settings({ funktioner: { sol: true }, foto: 'foto' }), F.adaptConfig({ funktioner: { sol: true }, foto: 'foto' }));
});
test('the lamp catalogue has only the names of now, so it is read as it is', () => { for (const f of ['fn/lamp-catalog.json', 'fn/lamp-catalog-shapes.json']) { const j = json(f); assert.deepEqual(F.translateData(j), j, f); } });
test('few of our own names are taken for old ones', () => {
  const words = new Set(); const go = (v) => { if (typeof v === 'string') words.add(v); else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) { if (!Array.isArray(v)) words.add(k); go(x); } }; go(json('demo_homes/show-home.json')); go(json('datasource/demo-devices.json'));
  const now = [...new Set(F.OLD.values()), ...words].filter((w) => !F.OLD.has(w)), hit = now.filter((w) => O.hasOld({ [w]: 1 })); assert.ok(hit.length <= now.length / 200, hit.join(' '));
});

// ---------- what a page starts with ----------
test('no card starts with the old names, and the 3D card not with the map of the automations', () => {
  const bare = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, ''), starts = (f, got = new Set()) => { if (got.has(f)) return got; got.add(f); for (const m of bare(readFileSync(new URL(f, W), 'utf8')).matchAll(/(?:^|[;\n}])\s*(?:import|export)\s*(?:[\w$*{}\s,]+?\s*from\s*)?["'](\.[^"']+)["']/g)) starts(new URL(m[1], new URL(f, W)).href.slice(W.href.length), got); return got; };
  for (const f of ['windowlit-card.js', 'functions.js', 'fn/quick-card.js', 'fn/dashboard-card.js', 'fn/adjust-card.js', 'windowlit-zigbee-map.js', 'plants/windowlit-plant-map.js', 'fn/plant-registry.js', 'fn/robots.js', 'fn/mower.js', 'fn/zigbee3d.js', 'fn/idle-board.js', 'fn/image-mode.js', 'datasource.js', 'datasource/demo.js']) {
    const got = starts(f); assert.ok(got.size > 1, f); for (const heavy of ['fn/field-names.js', 'fn/automation-map.js']) assert.ok(!got.has(heavy), `${f} starts with ${heavy}`);
  }
});
