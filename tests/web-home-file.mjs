/* What web-home-file.test.mjs draws with: the demo page and Home Assistant without a screen. A home is drawn with the drawing tool's own hands over the demo
   source, and opened with them over a Home Assistant that answers as Windowlit's integration does. The screen is not here: no browser is needed. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// ---- as much of a browser as the tool asks for. A picture is the text "WIDTHxHEIGHT name".
const store = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => { m.set(k, String(v)); }, removeItem: (k) => { m.delete(k); }, key: (i) => [...m.keys()][i] ?? null, get length() { return m.size; } }; };
globalThis.self ??= globalThis; globalThis.location ??= new URL('http://localhost/'); globalThis.HTMLElement ??= class {};
Object.defineProperty(globalThis, 'localStorage', { value: store(), configurable: true });
globalThis.createImageBitmap = async (b) => { const m = /^(\d+)x(\d+)/.exec(await b.text()); if (!m) throw new Error('not a picture'); return { width: +m[1], height: +m[2], text: await b.text() }; };
globalThis.FileReader = class { async readAsDataURL(b) { this.result = `data:${b.type};base64,${Buffer.from(await b.arrayBuffer()).toString('base64')}`; this.onload(); } };
globalThis.Image = class { naturalWidth = 1; set src(v) { queueMicrotask(() => (this.onerror || this.onload)?.()); } };
const fetched = globalThis.fetch; globalThis.fetch = async (u, o) => (String(u).startsWith('file:') ? new Response(readFileSync(new URL(String(u).replace(/[?#].*$/, '')))) : fetched(u, o));
let saved = null, reply = true; const asked = [];   // the file that was handed over, and what a question is answered with
const make = URL.createObjectURL; URL.createObjectURL = (b) => { saved = b; return make.call(URL, b); };
function element(name) {
  const heard = {}, e = { nodeName: name, style: {}, dataset: {}, classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, setAttribute() {}, removeAttribute() {}, getAttribute: () => null, appendChild() {}, append() {}, remove() {}, focus() {}, click() {}, querySelectorAll: () => [], contains: () => false, closest: () => null,
    addEventListener: (k, f) => (heard[k] ||= []).push(f), removeEventListener() {}, dispatchEvent(x) { for (const f of heard[x.type] || []) f(x); return true; }, close() { e.open = false; } };
  e.querySelector = () => element('x');
  if (name === 'dialog') e.showModal = () => { e.open = true; asked.push(e.innerHTML.replace(/<style>.*?<\/style>/s, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()); setTimeout(() => { const i = [...e.innerHTML.matchAll(/data-i="(\d)"/g)].map((m) => m[1])[reply ? 0 : 1], b = { dataset: { i } }; for (const f of heard.click || []) f({ target: { closest: () => b } }); }); };
  if (name === 'canvas') Object.assign(e, { getContext: () => ({ fillRect() {}, drawImage: (src) => { e.text = src.text; } }), toBlob: (f, type) => f(new Blob([e.text.replace(/^\d+x\d+/, `${e.width}x${e.height}`)], { type })) });
  return e;
}
globalThis.document ??= Object.assign(element('document'), { createElement: element, body: element('body'), documentElement: element('html') });

const W = new URL('../custom_components/windowlit/www/windowlit/', import.meta.url), F = new URL('fn/', W), load = (f) => import(new URL(f, F));
const tool = (await load('drawer.js')).default, { ulMethods, rvMethods, krMethods, outdoorMethods } = { ...(await load('underlay.js')), ...(await load('drawer-body.js')), ...(await load('drawer-outdoor.js')) };
const { planForm } = await load('planbuild-format.js'), { haSource, readAndWrite } = await import(new URL('datasource.js', W)), { demoSource } = await import(new URL('datasource/demo.js', W)), { readFeet } = await load('feet.js');
const KEY = 'sg_planritning', copy = (x) => JSON.parse(JSON.stringify(x)), sq = (x, z, w, d) => [[x, z], [x + w, z], [x + w, z + d], [x, z + d]];

/** Home Assistant with Windowlit in it: a store that counts versions, and a folder for pictures. */
function homeAssistant() {
  const kept = {}, media = new Map(), hass = { user: { is_admin: true }, config: { state: 'RUNNING' }, states: {}, areas: { kitchen: { area_id: 'kitchen', name: 'Kitchen' } }, language: 'en',
    async callWS(m) {
      if (m.type === 'windowlit/read') return m.key in kept ? { exists: true, value: copy(kept[m.key].value), version: kept[m.key].version } : { exists: false, version: 0 };
      if (m.type === 'windowlit/write') { if (m.version != null && m.version !== (kept[m.key]?.version ?? 0)) throw Object.assign(new Error('conflict'), { code: 'conflict' }); kept[m.key] = { value: copy(m.value), version: (kept[m.key]?.version ?? 0) + 1 }; return null; }
      if (m.type === 'media_source/local_source/remove') { media.delete(m.media_content_id.split('/').pop()); return null; }
      if (m.type === 'auth/sign_path') return { path: m.path };
      if (m.type === 'frontend/get_system_data') return { value: null };
      throw Object.assign(new Error(m.type), { code: 'unknown_command' });
    },
    async fetchWithAuth(u, o) { const f = o.body.get('file'); media.set(f.name, await f.text()); return new Response(JSON.stringify({ media_content_id: o.body.get('media_content_id') + '/' + f.name })); } };
  return { hass, kept, media };
}
/** The drawing tool, open over a source. */
async function open(hass) {
  const K = haSource(() => hass, '', false), said = [], k = { _hass: hass, _hassLive: hass, _data: { exampleHouse: true }, _fmStorage: {}, shadowRoot: element('root'), isAdmin: () => true, _message() {}, _error(where, e) { throw e; }, async _buildAbout() {}, _readOut: (key) => K.readOut(key), _others: (key, f, form) => readAndWrite(K, key, f, form) };
  const plan = planForm(await K.readOut(KEY)), dlg = element('box'); dlg.open = true;
  const m = Object.assign(Object.create(tool), ulMethods, krMethods, outdoorMethods, { k, plan, said, K, hist: [], forward: [], fieldBack: [], fieldAgain: [], departure: new Set(), cameWith: {}, folds: {}, storey: 0, dlg, modeEl: element('p'), collisionEl: element('p'), krMode: '', want: true, wantPicked: true, view: { s: 40, cx: 0, cz: 0 },
    draw() {}, drawSide() {}, updTools() {}, updStorey() {}, updHouse() {}, updNorth() {}, ulCacha: async (media, blob) => { (m.ulC ||= new Map()).set(media, { blob }); }, ulGroundOnImage() {}, drawUl() {}, onwards() {}, keepDraft() {}, shellHtml: () => '', notify(t, wrong) { if (t) said.push((wrong ? '! ' : '') + t); }, modeKey() {}, example: () => true, swapStorey(n) { this.storey = n; } });
  m.base = m.cannon(plan); m.saved = JSON.stringify(m.drawingPart(plan)); return m;
}
const EMPTY = { use: true, wallList: [], room: [], openings: [] };
async function web() { globalThis.localStorage.setItem('x', ''); for (let i; (i = localStorage.key(0)) !== null;) localStorage.removeItem(i); return open((await demoSource({ plan: copy(EMPTY), planName: 'own', language: 'en', permanent: true })).hass); }
async function press(m) { m.dlg.open = true; await m.save(element('button')); const last = m.said.at(-1) || ''; assert.doesNotMatch(last, /^!/, last); return planForm(await m.K.readOut(KEY)); }
async function toFile(m) { saved = null; await m.exportAll(); return saved.text(); }
/** Chosen in Home Assistant with Open what you have … */
const openFile = (m, text, name = 'home.json') => m.openAny({ files: [new File([text], name)] });

// ---- the homes, drawn by hand
const room = (m, p, name) => { m.before(); const r = m.addRoom(p, name); m.wallsRound(r); m.after(''); return r; };
const near = (m, x, z) => m.plan.wallList.filter((w) => w.storey === m.storey).sort((a, b) => far(a, x, z) - far(b, x, z))[0];
const far = (w, x, z) => { const [ax, az] = w.a, dx = w.b[0] - ax, dz = w.b[1] - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); return Math.hypot(ax + t * dx - x, az + t * dz - z); };
const opening = (m, type, x, z, more = {}) => { const n = m.plan.openings.length, w = near(m, x, z); m.addOpening(type, w, Math.hypot(x - w.a[0], z - w.a[1])); assert.equal(m.plan.openings.length, n + 1, type); return Object.assign(m.plan.openings.at(-1), more); };
/** A picture is chosen under the floor that is drawn, and then put in its place. */
async function picture(m, size, name, storey, place) { m.storey = storey; await m.ulLoadUp({ files: [new File([`${size} ${name}`], name + '.png', { type: 'image/png' })] }); Object.assign(m.plan.underlay.find((u) => u.storey === storey), place); }

const HOMES = {
  'one room'(m) {
    m.plan.nameLabel = 'The cabin'; room(m, sq(0, 0, 5, 4), 'Kitchen'); opening(m, 'door', 1.2345, 0, { pos: 1.234, out: -1, hingeSide: 'side' }); opening(m, 'windowPane', 3.5, 4, { muntins: [1, 2] });
    m.plan.room[0].area_id = 'kitchen';
  },
  async 'an L on two floors'(m) {
    Object.assign(m.plan, { nameLabel: 'Åsa & "L"', north: 212.5, storeys: 2, groundLevel: -0.3 }); m.plan.bodyList[0].storeys = 2; m.plan.bodyList[0].ceilings = [2.5, 2.3];
    room(m, sq(0, 0, 8, 5), 'Living room'); room(m, sq(0, 5, 4, 5), 'Hall'); opening(m, 'slidingDoor', 4, 0, { pos: 3.333 }); opening(m, 'door', 2, 10, { ent: 'binary_sensor.front_door', look: 'half', colour: '#224433', handle: 'start', grip: 'bar', trim: { color: '#ffffff' } });
    m.storey = 1; room(m, sq(0, 0, 8, 5), 'Bedroom'); const b = room(m, sq(0, 5, 4, 3), 'Balcony'); b.type = 'balcony'; m.plan.room[2].ceilHeight = 2.2; m.plan.trim = { casing: 0.09, color: '#fafafa', sides: 'both', ledge: true, board: 0.12, boardMaterial: 'wood' };
    await picture(m, '3000x1500', 'upper', 1, { x: 4, z: 2.5, mpp: 0.005, isVisible: false }); await picture(m, '900x900', 'lower', 0, { x: 4, z: 5, mpp: 0.012 });
  },
  'slanting walls'(m) {
    m.before(); const r = m.addRoom([[0, 0], [6.13, 0.87], [7.02, 5.41], [2.2, 6.66], [-0.71, 3.3]], 'Studio'); m.wallsRound(r); m.after(''); opening(m, 'windowPane', 3, 0.42, { pos: 2.718, frame_colour: '#111111' }); opening(m, 'door', 6.6, 3.2, { passage: 'wall' });
    const [a, b, c] = m.plan.wallList; Object.assign(a, { t: 0.22, facade: 'lap', colour: '#aa3322' }); b.side = 'neighbour'; c.glass = { post: 0.1, header: 0.2, posts: 3, colour: '#b98a5a', header_colour: '#fdfbf6' };
    Object.assign(r, { floor_mat: 'tile', floor_colour: '#ddccbb', floor: 0.15 });
  },
  'a roof with a dormer'(m) {
    room(m, sq(0, 0, 10, 7), 'All of it'); const t = m.plan.bodyList[0].roof; Object.assign(m.plan, { roof: 'gableRoof', roofPitch: 38, ridge: 'x' }); Object.assign(t, { form: 'gableRoof', slope: 38, ridge: 'x', eaves: 0.45, colour: '#7a3b2e', cover: 'sheet', knee: 0.8, parts: [{ id: 'p1', type: 'dormer', x: 3, z: 2, b: 1.8, d: 1.4 }, { id: 'p2', type: 'chimney', x: 7, z: 3.5, b: 0.7, d: 0.7 }, { id: 'p3', type: 'skylight', x: 7, z: 5, b: 0.8, d: 1.2 }] });
    m.plan.bodyList.push({ ...copy(m.plan.bodyList[0]), id: 'k2', nameLabel: 'Garage', type: 'garage', roof: { form: 'monoPitch', slope: 12, ridge: 'auto', slopeDir: 90, eaves: 0.2 } }); m.kr = 'k2'; room(m, sq(12, 0, 4, 6), 'Garage'); opening(m, 'garageDoor', 14, 6, { panels: 5, flush: true, lock: 'end' }); m.kr = 'k1';
  },
  'a plot with a deck, a fence and trees'(m) {
    room(m, sq(0, 0, 9, 6), 'House'); m.outdoorSuggest(); m.tools = 'tdack'; for (const p of [...sq(9, 0, 4, 5), [9, 0]]) m.outdoorPoint(p); Object.assign(m.plan.deck[0], { h: 0.45, railing: 'alla', colour: '#8a6f52', stairs: { edge: 1, pos: 1.25, width: 1.4 } });
    m._outdoorSort = 'gravel'; m.tools = 'tmark'; for (const p of [...sq(-6, 0, 4, 9), [-6, 0]]) m.outdoorPoint(p);
    m.tools = 'tlinje'; for (const p of [[-8, -8], [17, -8], [17, 14]]) m.outdoorPoint(p); m.greeneryClose(); m.tools = 'ttrad'; m.outdoorPoint([-4, 12]); m.outdoorPoint([14, 11]); m.plan.tree[1].species = 'birch';
    m.plan.height = [{ x: -4, z: -4, h: 0.6 }]; m.plan.beds = [{ id: 'b1', p: sq(1, 7, 3, 1) }];
  },
  'drawn in feet and inches'(m) {
    const f = (s) => { const v = readFeet(s); assert.ok(Number.isFinite(v), s); return Math.round(v * 1e4) / 1e4; }, w = f('14′ 7½″'), d = f("11' 3\""); room(m, sq(0, 0, w, d), 'Den'); m.plan.ceilHeight = m.plan.bodyList[0].ceilHeight = f('8′'); m.plan.wallList[0].t = f('6½ in');
    opening(m, 'door', f('5′ 1″'), 0, { pos: f('5′ 1″'), width: f('2′ 8″'), height: f('6′ 8″') });
  },
};

/** Every field in which two drawings differ: { path: [there, here] }. */
function differs(a, b, at = '', out = {}) {
  if (a && b && typeof a === 'object' && typeof b === 'object') for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) differs(a[k], b[k], at ? `${at}.${k}` : k, out);
  else if (a !== b) out[at] = [a, b];
  return out;
}
export { picture, element, web, open, homeAssistant, press, toFile, openFile, HOMES, differs, copy, asked, KEY, planForm, sq, room, load, readFeet };
export const answer = (yes) => { reply = yes; };
